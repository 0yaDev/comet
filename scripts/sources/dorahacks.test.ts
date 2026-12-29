import { describe, expect, it, vi, beforeEach } from "vitest";

let now = 1700000000000;
vi.spyOn(Date, "now").mockImplementation(() => now);

const cache = new Map<string, string>();

vi.mock("fs", () => {
  const mod = {
    default: {
      existsSync: (p: string) => cache.has(p),
      stat: () => ({ mtimeMs: Date.now() - 1000 }),
      readFileSync: (p: string) => cache.get(p)!,
      writeFileSync: (p: string, data: string) => {
        cache.set(p, data);
      },
      mkdirSync: () => {},
    },
    existsSync: (p: string) => cache.has(p),
    stat: () => ({ mtimeMs: Date.now() - 1000 }),
    readFileSync: (p: string) => cache.get(p)!,
    writeFileSync: (p: string, data: string) => {
      cache.set(p, data);
    },
    mkdirSync: () => {},
  };
  return mod;
});

vi.mock("fs/promises", () => {
  const mod = {
    default: { stat: async () => ({ mtimeMs: Date.now() - 1000 }) },
    stat: async () => ({ mtimeMs: Date.now() - 1000 }),
  };
  return mod;
});

vi.mock("path", () => {
  const mod = { default: { join: (...a: string[]) => a.join("/") }, join: (...a: string[]) => a.join("/") };
  return mod;
});

const fetchMock = vi.fn();
(globalThis as any).fetch = fetchMock;

import { dorahacksAdapter } from "./dorahacks";

const stellarHackathon = {
  id: "123",
  title: "Stellar Soroban Hackathon",
  uname: "stellar-soroban-hackathon",
  ecosystem: "stellar",
  tags: "blockchain,crypto",
  timeline_end: 1735689600,
  bonus_price: 10000,
  bonus_token: "usd",
  hackers_count: 500,
  buidls_count: 50,
  visibility: 0,
  owner: { name: "DoraHacks" },
};

const nonStellar = {
  id: "456",
  title: "Non-Stellar Event",
  uname: "non-stellar",
  ecosystem: "ethereum",
  tags: "ethereum",
  timeline_end: 1735689600,
  bonus_price: 5000,
  bonus_token: "usd",
  hackers_count: 100,
  buidls_count: 10,
  visibility: 0,
  owner: { name: "Gitcoin" },
};

describe("dorahacksAdapter", () => {
  beforeEach(() => {
    cache.clear();
    fetchMock.mockClear();
    now = 1700000000000;
  });

  it("returns only Stellar-relevant open hackathons with future deadlines", async () => {
    fetchMock.mockImplementation(() =>
      new Response(
        JSON.stringify({ results: [stellarHackathon, nonStellar], next: null }),
        { status: 200 },
      ),
    );
    const results = await dorahacksAdapter.fetch();
    expect(results.length).toBe(1);
    const b = results[0];
    expect(b.source).toBe("dorahacks");
    expect(b.external_id).toBe("dorahacks-123");
    expect(b.title).toBe("Stellar Soroban Hackathon");
    expect(b.deadline).toBe(new Date(1735689600 * 1000).toISOString());
    expect(b.tracks![0].prize_usd_value).toBe(10000);
    expect(b.tracks![0].prize_asset).toBe("usd");
    expect(b.tags).toContain("stellar");
  });

  it("skips non-public hackathons (visibility !== 0)", async () => {
    const privateOne = { ...stellarHackathon, id: "789", visibility: 1 };
    fetchMock.mockImplementation(() =>
      new Response(JSON.stringify({ results: [privateOne], next: null }), {
        status: 200,
      }),
    );
    const results = await dorahacksAdapter.fetch();
    expect(results.length).toBe(0);
  });

  it("skips hackathons with past or missing deadlines", async () => {
    const past = { ...stellarHackathon, id: "789", timeline_end: 1000000 };
    const noDeadline = { ...stellarHackathon, id: "788", timeline_end: null };
    fetchMock.mockImplementation(() =>
      new Response(JSON.stringify({ results: [past, noDeadline], next: null }), {
        status: 200,
      }),
    );
    const results = await dorahacksAdapter.fetch();
    expect(results.length).toBe(0);
  });

  it("paginates through multiple pages", async () => {
    fetchMock
      .mockImplementationOnce(() =>
        new Response(
          JSON.stringify({ results: [stellarHackathon], next: "page2" }),
          { status: 200 },
        ),
      )
      .mockImplementationOnce(() =>
        new Response(JSON.stringify({ results: [], next: null }), {
          status: 200,
        }),
      );
    const results = await dorahacksAdapter.fetch();
    expect(results.length).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not crash on malformed rows", async () => {
    fetchMock.mockImplementation(() =>
      new Response(
        JSON.stringify({ results: [null, stellarHackathon], next: null }),
        { status: 200 },
      ),
    );
    const results = await dorahacksAdapter.fetch();
    expect(results.length).toBe(1);
    expect(results[0].external_id).toBe("dorahacks-123");
  });
});