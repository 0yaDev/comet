import { describe, expect, it } from "vitest";
import { analysisMemoBytes } from "./analysis-memo";
import { paymentMatches } from "./verify-payment";

const treasury = "G".padEnd(56, "A");

describe("paymentMatches", () => {
  it("accepts a successful 5 XLM hash-memo payment", async () => {
    const memo = await analysisMemoBytes("bounty-1", "# hello");
    const tx = {
      successful: true,
      memo_type: "hash",
      memo: Buffer.from(memo).toString("base64"),
    };
    const result = paymentMatches({
      tx,
      operations: [{ type: "payment", asset_type: "native", to: treasury, amount: "5.0000000" }],
      treasury,
      expectedMemo: memo,
    });
    expect(result).toEqual({ ok: true });
  });

  it("rejects a payment that was already for a different file", async () => {
    const memo = await analysisMemoBytes("bounty-1", "# hello");
    const other = await analysisMemoBytes("bounty-1", "# other");
    const result = paymentMatches({
      tx: { successful: true, memo_type: "hash", memo: Buffer.from(other).toString("base64") },
      operations: [{ type: "payment", asset_type: "native", to: treasury, amount: "5" }],
      treasury,
      expectedMemo: memo,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a short payment", async () => {
    const memo = await analysisMemoBytes("bounty-1", "# hello");
    const result = paymentMatches({
      tx: { successful: true, memo_type: "hash", memo: Buffer.from(memo).toString("base64") },
      operations: [{ type: "payment", asset_type: "native", to: treasury, amount: "1" }],
      treasury,
      expectedMemo: memo,
    });
    expect(result.ok).toBe(false);
  });
});
