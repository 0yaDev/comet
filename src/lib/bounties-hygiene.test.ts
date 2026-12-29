import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const BOUNTIES_PATH = join(process.cwd(), "src/data/bounties.json");
const bounties: Array<{
  source: string;
  external_id: string;
  title: string;
  deadline: string | null;
  tracks: Array<{ prize_usd_value: number | null; prize_asset: string }>;
}> = JSON.parse(readFileSync(BOUNTIES_PATH, "utf-8"));

const NOW = new Date();

describe("bounties.json hygiene (post scraper fix)", () => {
  it("contains no GitHub-repo junk rows (GitHub search is not a hackathon source)", () => {
    const githubRows = bounties.filter((b) => b.source === "github");
    expect(githubRows).toEqual([]);
  });

  it("every row has a real, future deadline (no null/expired junk)", () => {
    for (const b of bounties) {
      expect(b.deadline).not.toBeNull();
      const deadline = new Date(b.deadline!);
      expect(Number.isNaN(deadline.getTime())).toBe(false);
      expect(deadline.getTime()).toBeGreaterThan(NOW.getTime());
    }
  });

  it("keeps the two real manual Stellar entries", () => {
    const titles = bounties.map((b) => b.title);
    expect(titles).toContain("Stellar Community Fund (SCF) Round");
    expect(titles).toContain("Stellar Hacks: Full Orbit");
  });

  it("no row is a $0 prize with no deadline", () => {
    for (const b of bounties) {
      const hasCash =
        b.tracks.some(
          (t) =>
            ["usd", "usdc", "usdt"].includes(t.prize_asset) &&
            (t.prize_usd_value ?? 0) > 0,
        ) || false;
      expect(hasCash || b.deadline != null).toBe(true);
    }
  });
});
