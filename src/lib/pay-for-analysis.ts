import {
  Asset,
  Horizon,
  Memo,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import {
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/varial-sdk";
import { ANALYSIS_FEE_XLM, analysisMemoBytes } from "@/lib/analysis-memo";

const HORIZON = "https://horizon-testnet.stellar.org";

/**
 * Return a usable testnet account address from Varial.
 *
 * `requestAccess()` is the first call Freighter/Varial expects: it approves this
 * site in the wallet (unlocks the extension for the domain) and returns the
 * public key. `getAddress()` alone can return an empty/invalid key when the site
 * is not yet approved, which previously surfaced as "Varial did not return a
 * usable address." We try `requestAccess()` first and fall back to `getAddress()`.
 */
async function getUsableAddress(): Promise<string> {
  const access = await requestAccess();
  if (!access.error && StrKey.isValidEd25519PublicKey(access.address)) {
    return access.address;
  }
  const address = await getAddress();
  if (address.error || !StrKey.isValidEd25519PublicKey(address.address)) {
    throw new Error(
      "Varial did not return a usable address. Unlock Varial, select an account, and approve this site on Testnet, then retry.",
    );
  }
  return address.address;
}

/** Sign and submit one 5-XLM testnet payment. Returns the transaction hash. */
export async function payForAnalysis(args: {
  treasury: string;
  bountyId: string;
  claudeMd: string;
}): Promise<string> {
  if (!StrKey.isValidEd25519PublicKey(args.treasury)) {
    throw new Error("Treasury address is not configured.");
  }
  const connected = await isConnected();
  if (!connected.isConnected) {
    throw new Error("Install Varial, then connect it on Testnet.");
  }
  const network = await getNetwork();
  if (network.error || network.networkPassphrase !== Networks.TESTNET) {
    throw new Error("Switch Varial to Testnet.");
  }
  const address = await getUsableAddress();

  const server = new Horizon.Server(HORIZON);
  const account = await server.loadAccount(address);
  const memo = await analysisMemoBytes(args.bountyId, args.claudeMd);
  const tx = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: args.treasury,
        asset: Asset.native(),
        amount: ANALYSIS_FEE_XLM,
      }),
    )
    .addMemo(Memo.hash(memo))
    .setTimeout(180)
    .build();

  const signed = await signTransaction(tx.toXDR(), {
    networkPassphrase: Networks.TESTNET,
    address,
  });
  if (signed.error || !signed.signedTxXdr) {
    throw new Error("Varial did not sign the payment.");
  }
  const signedTx = TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET);
  const result = await server.submitTransaction(signedTx);
  if (!result.hash) throw new Error("Testnet did not accept the payment.");
  return result.hash;
}
