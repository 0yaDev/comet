import { describe, expect, it } from "vitest";
import {
  daysLeft,
  effectiveEntries,
  isOpen,
  marketEvUsd,
  marketOdds,
  myEvUsd,
  pWin,
} from "./ev-engine";

const base = { prizeUsd: 1800, winners: 1, participants: 100, submissions: null };

describe("effectiveEntries", () => {
  it("estimates from participants when submissions are unknown", () => {
    // max(0, 100 * 0.15) + 3 = 18
    expect(effectiveEntries({ participants: 100, submissions: null })).toEqual({
      entries: 18,
      estimated: true,
    });
  });

  it("uses real submissions when they are higher than the estimate", () => {
    // max(40, 15) + 3 = 43
    expect(effectiveEntries({ participants: 100, submissions: 40 })).toEqual({
      entries: 43,
      estimated: false,
    });
  });

  it("never returns less than the smoothing term (zero submissions, zero participants)", () => {
    expect(effectiveEntries({ participants: 0, submissions: 0 }).entries).toBe(3);
  });
});

describe("marketOdds and marketEvUsd", () => {
  it("odds are winners divided by effective entries", () => {
    expect(marketOdds(base)).toBeCloseTo(1 / 18);
  });

  it("odds are capped at 1", () => {
    // 10 winners / 3 entries would be 3.33
    expect(marketOdds({ ...base, winners: 10, participants: 0, submissions: 0 })).toBe(1);
  });

  it("treats unknown winners as one paid place", () => {
    expect(marketOdds({ ...base, winners: null })).toBeCloseTo(1 / 18);
  });

  it("EV is prize times odds", () => {
    expect(marketEvUsd(base)).toBeCloseTo(100); // 1800 / 18
  });

  it("EV is zero for a non-cash prize passed as 0", () => {
    expect(marketEvUsd({ ...base, prizeUsd: 0 })).toBe(0);
  });

  it("stays finite for a huge prize pool", () => {
    expect(Number.isFinite(marketEvUsd({ ...base, prizeUsd: 1e9, participants: 0 }))).toBe(true);
  });
});

describe("pWin and personal EV", () => {
  it("is capped at 1", () => {
    expect(pWin({ ...base, winners: 10, participants: 0, submissions: 0, fitScore: 5 })).toBe(1);
  });

  it("is zero when the fit score is 0", () => {
    expect(pWin({ ...base, fitScore: 0 })).toBe(0);
    expect(myEvUsd({ ...base, fitScore: 0 })).toBe(0);
  });

  it("scales with the fit score", () => {
    expect(myEvUsd({ ...base, fitScore: 5 })).toBeCloseTo(100);
    expect(myEvUsd({ ...base, fitScore: 3 })).toBeCloseTo(60); // 3/5 * (1/18) * 1800
  });
});

describe("deadline helpers", () => {
  const now = new Date("2026-12-16T12:00:00Z");

  it("isOpen is false when the deadline has passed", () => {
    expect(isOpen({ deadline: new Date("2026-12-10T12:00:00Z"), now })).toBe(false);
  });

  it("isOpen is false at the exact deadline", () => {
    expect(isOpen({ deadline: now, now })).toBe(false);
  });

  it("isOpen is true before the deadline and when the deadline is unknown", () => {
    expect(isOpen({ deadline: new Date("2026-12-23T12:00:00Z"), now })).toBe(true);
    expect(isOpen({ deadline: null, now })).toBe(true);
  });

  it("daysLeft counts whole days, rounded down", () => {
    expect(daysLeft({ deadline: new Date("2026-12-23T12:00:00Z"), now })).toBe(7);
    expect(daysLeft({ deadline: new Date("2026-12-16T18:00:00Z"), now })).toBe(0);
  });

  it("daysLeft is null when the deadline is unknown", () => {
    expect(daysLeft({ deadline: null, now })).toBeNull();
  });
});
