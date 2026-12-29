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

import { politeFetch } from "./ingest";

describe("politeFetch", () => {
  beforeEach(() => {
    cache.clear();
    fetchMock.mockClear();
    now = 1700000000000;
  });

  it("fetches and caches when no cache exists", async () => {
    fetchMock.mockImplementation(() => new Response('{"ok":true}', { status: 200 }));
    const result = await politeFetch("https://host1.com/api/a");
    expect(result).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns cached data without refetching", async () => {
    fetchMock.mockImplementation(() => new Response('{"ok":true}', { status: 200 }));
    await politeFetch("https://host2.com/api/a");
    now += 5000;
    await politeFetch("https://host2.com/api/a");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws on non-ok response", async () => {
    fetchMock.mockImplementation(() => new Response("not found", { status: 404 }));
    await expect(politeFetch("https://host3.com/api/b")).rejects.toThrow("HTTP 404");
  });

  it("respects rate limit for the same host", async () => {
    fetchMock.mockImplementation(() => new Response("ok", { status: 200 }));
    await politeFetch("https://host4.com/api/a");
    now += 1000;
    const start = process.hrtime.bigint();
    await politeFetch("https://host4.com/api/b");
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    expect(elapsedMs).toBeGreaterThanOrEqual(900);
  });
});