import {
  Address,
  Contract,
  StrKey,
  TransactionBuilder,
  Networks,
  xdr,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { Keypair } from "@stellar/stellar-sdk";

const SOROBAN_RPC = "https://soroban-testnet.stellar.org";
const HORIZON = "https://horizon-testnet.stellar.org";
const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID ?? "";
const NETWORK_PASSPHRASE = Networks.TESTNET;

const SERVICE_SECRET = process.env.SOROBAN_SERVICE_SECRET_KEY ?? "";

export type UsageReceipt = {
  payment_hash: string;
  timestamp: number;
  analyzer: string;
};

export class SorobanClient {
  private server: rpc.Server;
  private contract: Contract | null;
  private configured: boolean;

  constructor(contractId?: string) {
    this.server = new rpc.Server(SOROBAN_RPC);
    const id = contractId || CONTRACT_ID;
    this.configured = Boolean(id && StrKey.isValidContract(id));
    this.contract = this.configured ? new Contract(id) : null;
  }

  isConfigured(): boolean {
    return this.configured;
  }

  private async rpcCall(method: string, params: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(SOROBAN_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params,
      }),
    });
    const json = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (json.error) {
      throw new Error(json.error.message || "Soroban RPC error");
    }
    return json.result;
  }

  private async getSimulationAccount(): Promise<string | null> {
    const treasury = process.env.NEXT_PUBLIC_TREASURY_ADDRESS?.trim();
    if (treasury) return treasury;
    return null;
  }

  async getFirstAnalyzer(bountyId: string): Promise<string | null> {
    if (!this.configured || !this.contract) return null;
    const account = await this.getSimulationAccount();
    if (!account) return null;
    try {
      const acct = await this.server.getAccount(account);
      const tx = new TransactionBuilder(acct, {
        fee: "100",
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(this.contract.call("get_first_analyzer", xdr.ScVal.scvString(bountyId)))
        .setTimeout(30)
        .build();

      const sim = await this.server.simulateTransaction(tx);
      if (rpc.Api.isSimulationError(sim)) return null;
      const result = sim.result?.retval;
      if (!result) return null;
      const native = scValToNative(result);
      if (typeof native === "string") return native;
      return null;
    } catch {
      return null;
    }
  }

  async verifyUsage(
    userAddress: string,
    bountyId: string,
    claudeMdHash: Uint8Array,
  ): Promise<boolean> {
    if (!this.configured || !this.contract) return false;
    const account = await this.getSimulationAccount();
    if (!account) return false;
    try {
      const acct = await this.server.getAccount(account);
      const tx = new TransactionBuilder(acct, {
        fee: "100",
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(
          this.contract.call(
            "verify_usage",
            new Address(userAddress).toScVal(),
            xdr.ScVal.scvString(bountyId),
            xdr.ScVal.scvBytes(Buffer.from(claudeMdHash)),
          ),
        )
        .setTimeout(30)
        .build();

      const sim = await this.server.simulateTransaction(tx);
      if (rpc.Api.isSimulationError(sim)) return false;
      const result = sim.result?.retval;
      if (!result) return false;
      const native = scValToNative(result);
      return native === true;
    } catch {
      return false;
    }
  }

  async buildRecordUsageTx(
    userAddress: string,
    bountyId: string,
    claudeMdHash: Uint8Array,
    paymentHash: string,
  ): Promise<string> {
    if (!this.configured || !this.contract) {
      throw new Error("Soroban contract not configured");
    }
    const account = await this.server.getAccount(userAddress);
    const tx = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(
        this.contract.call(
          "record_usage",
          new Address(userAddress).toScVal(),
          xdr.ScVal.scvString(bountyId),
          xdr.ScVal.scvBytes(Buffer.from(claudeMdHash)),
          xdr.ScVal.scvBytes(Buffer.from(paymentHash, "hex")),
        ),
      )
      .setTimeout(300)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Simulation failed: ${sim.error}`);
    }
    const assembled = rpc.assembleTransaction(tx, sim) as unknown as { toXDR: () => string };
    return assembled.toXDR();
  }

  async submitTransaction(signedXdr: string): Promise<string> {
    if (!this.configured) {
      throw new Error("Soroban contract not configured");
    }
    try {
      const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
      const result = await this.server.sendTransaction(tx);
      if (result.status === "ERROR") {
        throw new Error(result.errorResult?.toString() ?? "Transaction failed");
      }
      return result.hash;
    } catch (e) {
      throw new Error(`Soroban submit failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async getTransactionStatus(hash: string): Promise<string> {
    if (!this.configured) return "NOT_CONFIGURED";
    try {
      const result = await this.server.getTransaction(hash);
      return result.status;
    } catch {
      return "ERROR";
    }
  }

  async recordUsage(
    userAddress: string,
    bountyId: string,
    claudeMdHash: Uint8Array,
    paymentHash: string,
  ): Promise<{ ok: boolean; txHash?: string; error?: string }> {
    if (!this.configured || !this.contract) {
      return { ok: false, error: "Soroban contract not configured (NEXT_PUBLIC_CONTRACT_ID missing)" };
    }
    try {
      const xdrStr = await this.buildRecordUsageTx(userAddress, bountyId, claudeMdHash, paymentHash);
      if (SERVICE_SECRET) {
        const keypair = Keypair.fromSecret(SERVICE_SECRET);
        const tx = TransactionBuilder.fromXDR(xdrStr, NETWORK_PASSPHRASE);
        tx.sign(keypair);
        const hash = await this.submitTransaction(tx.toXDR());
        return { ok: true, txHash: hash };
      }
      // Return XDR for client-side signing
      return { ok: true, txHash: xdrStr };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
}

export const sorobanClient = new SorobanClient();
