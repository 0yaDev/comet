import { timingSafeEqual } from "crypto";
import { ANALYSIS_FEE_STROOPS, stroops } from "./analysis-memo";

export type HorizonTx = {
  successful?: boolean;
  memo_type?: string;
  memo?: string | null;
  source_account?: string;
};

export type HorizonOp = {
  type?: string;
  asset_type?: string;
  to?: string;
  amount?: string;
};

export type PaymentCheck =
  | { ok: true }
  | { ok: false; reason: string };

function decodeMemo(memo: string): Uint8Array | null {
  const trimmed = memo.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    const hex = new Uint8Array(32);
    for (let i = 0; i < 32; i++) hex[i] = Number.parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
    return hex;
  }
  try {
    const raw = Buffer.from(trimmed, "base64");
    if (raw.length === 32) return new Uint8Array(raw);
  } catch {
    return null;
  }
  return null;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Pure check. The caller has already loaded the transaction from Horizon testnet. */
export function paymentMatches(args: {
  tx: HorizonTx;
  operations: HorizonOp[];
  treasury: string;
  expectedMemo: Uint8Array;
}): PaymentCheck {
  if (args.tx.successful !== true) return { ok: false, reason: "Payment was not successful." };
  if (args.tx.memo_type !== "hash" || !args.tx.memo) {
    return { ok: false, reason: "Payment memo does not match this file." };
  }
  const memo = decodeMemo(args.tx.memo);
  if (!memo || !sameBytes(memo, args.expectedMemo)) {
    return { ok: false, reason: "Payment memo does not match this file." };
  }
  const paid = args.operations.some((op) => {
    if (op.type !== "payment" || op.asset_type !== "native") return false;
    if (op.to !== args.treasury || !op.amount) return false;
    const value = stroops(op.amount);
    return value != null && value >= ANALYSIS_FEE_STROOPS;
  });
  if (!paid) return { ok: false, reason: "Payment was not 5 testnet XLM to the treasury." };
  return { ok: true };
}
