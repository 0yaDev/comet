import { describe, expect, it, beforeAll } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { GET, POST } from "./route";

describe("/api/analyze", () => {
  beforeAll(() => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    process.env.NEXT_PUBLIC_TREASURY_ADDRESS = Keypair.random().publicKey();
  });

  it("GET returns ready/feeXlm/treasury/network shape", async () => {
    const res = await GET();
    const data = await res.json();
    expect(data).toHaveProperty("ready");
    expect(data.feeXlm).toBe("5");
    expect(data.network).toBe("testnet");
  });

  it("POST with invalid JSON returns 400", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("POST with empty body returns 400", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("POST with unknown bounty returns 404", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claudeMd: "test", bountyId: "nonexistent-bounty", txHash: "a".repeat(64) }),
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(404);
  });

  it("POST with valid bounty + fake tx returns 402", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claudeMd: "test", bountyId: "scf-round-2026-q4", txHash: "a".repeat(64) }),
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(402);
  });
});