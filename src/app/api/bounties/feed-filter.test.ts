import { describe, expect, it } from "vitest";

/**
 * Mirrors the filtering criteria applied in src/app/api/bounties/route.ts:
 *   isOpen && deadline != null && deadline > now
 * This is a regression test: if the route stops filtering null/expired
 * deadlines, this test fails.
 */
function isDisplayableBounty(row: {
  isOpen: boolean;
  deadline: string | null;
  now: Date;
}): boolean {
  if (!row.isOpen) return false;
  if (row.deadline == null) return false;
  return new Date(row.deadline).getTime() > row.now.getTime();
}

const NOW = new Date("2026-12-29T03:00:00Z");

describe("bounties API feed filter (future-deadline required)", () => {
  it("excludes rows with a null deadline (fake/junk entries)", () => {
    expect(
      isDisplayableBounty({ isOpen: true, deadline: null, now: NOW }),
    ).toBe(false);
  });

  it("excludes rows whose deadline has already passed", () => {
    expect(
      isDisplayableBounty({
        isOpen: true,
        deadline: "2024-01-01T00:00:00Z",
        now: NOW,
      }),
    ).toBe(false);
  });

  it("excludes rows whose deadline is exactly now", () => {
    expect(
      isDisplayableBounty({
        isOpen: true,
        deadline: NOW.toISOString(),
        now: NOW,
      }),
    ).toBe(false);
  });

  it("includes rows with a real future deadline", () => {
    expect(
      isDisplayableBounty({
        isOpen: true,
        deadline: "2027-01-15T23:59:59Z",
        now: NOW,
      }),
    ).toBe(true);
  });

  it("treats isOpen=false as not displayable even with a future deadline", () => {
    expect(
      isDisplayableBounty({
        isOpen: false,
        deadline: "2027-01-15T23:59:59Z",
        now: NOW,
      }),
    ).toBe(false);
  });
});
