import { describe, expect, it, beforeAll } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { GET as getBounties } from "./bounties/route";
import { GET as getAnalyze, POST as postAnalyze } from "./analyze/route";
import { GET as getProjects, POST as postProjects } from "./projects/route";

describe("e2e: full app flow", () => {
  beforeAll(() => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    process.env.NEXT_PUBLIC_TREASURY_ADDRESS = Keypair.random().publicKey();
  });

  it("step 1: browse bounty board returns rows", async () => {
    const res = await getBounties();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.rows)).toBe(true);
    expect(data.rows.length).toBeGreaterThan(0);
    const b = data.rows[0];
    expect(b.bountyId).toBeDefined();
    expect(b.bountyTitle).toBeDefined();
    expect(b.bountyUrl).toBeDefined();
  });

  it("step 2: analyze unknown bounty returns 404", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        claudeMd: "test",
        bountyId: "nonexistent-bounty",
        txHash: "a".repeat(64),
      }),
    });
    // @ts-expect-error NextRequest shim
    const res = await postAnalyze(req);
    expect(res.status).toBe(404);
  });

  it("step 3: analyze valid bounty with fake tx returns 402 (payment not found)", async () => {
    const bountiesRes = await getBounties();
    const bounties = await bountiesRes.json();
    const bountyId = bounties.rows[0].bountyId;

    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        claudeMd: "test CLAUDE.md content",
        bountyId,
        txHash: "a".repeat(64),
      }),
    });
    // @ts-expect-error NextRequest shim
    const res = await postAnalyze(req);
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.error).toContain("Payment");
  });

  it("step 4: projects API requires auth (401)", async () => {
    const getReq = new Request("http://localhost/api/projects");
    // @ts-expect-error NextRequest shim
    const res = await getProjects(getReq);
    expect(res.status).toBe(401);

    const postReq = new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "x", claudeMd: "y" }),
    });
    // @ts-expect-error NextRequest shim
    const postRes = await postProjects(postReq);
    expect(postRes.status).toBe(401);
  });
});