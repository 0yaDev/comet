import { describe, expect, it } from "vitest";
import { listPublicBounties } from "./public-bounties";

describe("listPublicBounties", () => {
  it("falls back to static JSON when Supabase env is missing", async () => {
    const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const rows = await listPublicBounties();
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(typeof r.external_id).toBe("string");
      expect(Array.isArray(r.tracks)).toBe(true);
    }

    if (originalUrl) process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it("every bounty has a title and external_id", async () => {
    const rows = await listPublicBounties();
    for (const r of rows) {
      expect(r.title).toBeTruthy();
      expect(r.external_id).toBeTruthy();
    }
  });
});