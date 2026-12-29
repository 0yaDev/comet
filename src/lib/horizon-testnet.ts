import { StrKey } from "@stellar/stellar-sdk";
import type { HorizonOp, HorizonTx } from "@/lib/verify-payment";

export const HORIZON = "https://horizon-testnet.stellar.org";

export function treasuryAddress(): string | null {
  const value = process.env.NEXT_PUBLIC_TREASURY_ADDRESS?.trim() ?? "";
  if (!StrKey.isValidEd25519PublicKey(value)) return null;
  return value;
}

export function analyzeReady(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && treasuryAddress());
}

export async function loadTestnetPayment(
  hash: string,
): Promise<{ tx: HorizonTx; operations: HorizonOp[] } | null> {
  if (!/^[a-f0-9]{64}$/.test(hash)) return null;
  const txRes = await fetch(`${HORIZON}/transactions/${hash}`, { cache: "no-store" });
  if (!txRes.ok) return null;
  const tx = (await txRes.json()) as HorizonTx;
  const opRes = await fetch(`${HORIZON}/transactions/${hash}/operations?limit=20`, {
    cache: "no-store",
  });
  if (!opRes.ok) return null;
  const body = (await opRes.json()) as { _embedded?: { records?: HorizonOp[] } };
  return { tx, operations: body._embedded?.records ?? [] };
}
