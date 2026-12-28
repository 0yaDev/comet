/** Testnet XLM the user pays to unlock one analysis. Play money, not US dollars. */
export const ANALYSIS_FEE_XLM = "5";
export const ANALYSIS_FEE_STROOPS = BigInt(50000000);

/** SHA-256 memo that binds a 5 XLM payment to one specific bounty + CLAUDE.md. */
export async function analysisMemoBytes(bountyId: string, claudeMd: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(`${bountyId}\n${claudeMd}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}

/** Convert a human-readable XLM amount string to stroops (1 XLM = 10^7 stroops). */
export function stroops(amount: string): bigint | null {
  if (!/^\d+(\.\d+)?$/.test(amount)) return null;
  const [whole, frac = ""] = amount.split(".");
  const frac7 = (frac + "0000000").slice(0, 7);
  return BigInt(whole) * BigInt(10000000) + BigInt(frac7);
}
