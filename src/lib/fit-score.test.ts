import { describe, expect, it } from "vitest";
import { parseFitScore } from "./fit-score";

describe("parseFitScore", () => {
  it("parses plain JSON", () => {
    expect(parseFitScore('{"score":4,"reason":"Good fit"}')).toEqual({ score: 4, reason: "Good fit" });
  });

  it("parses fenced JSON", () => {
    expect(parseFitScore('```json\n{"score":5,"reason":"Perfect"}\n```')).toEqual({
      score: 5,
      reason: "Perfect",
    });
  });

  it("finds JSON inside prose", () => {
    expect(parseFitScore("Here is the score: {\"score\":3,\"reason\":\"Okay\"}")!.score).toBe(3);
  });

  it("coerces string scores", () => {
    expect(parseFitScore('{"score":"4","reason":"String score"}')!.score).toBe(4);
  });

  it("clamps out-of-range scores", () => {
    expect(parseFitScore('{"score":9,"reason":"High"}')!.score).toBe(5);
    expect(parseFitScore('{"score":-2,"reason":"Low"}')!.score).toBe(0);
  });

  it("rejects missing score or reason", () => {
    expect(parseFitScore('{"reason":"No score"}')).toBeNull();
    expect(parseFitScore('{"score":4,"reason":"   "}')).toBeNull();
  });

  it("rejects non-JSON", () => {
    expect(parseFitScore("The model did not return a fit score.")).toBeNull();
  });

  it("truncates long reasons", () => {
    const result = parseFitScore(`{"score":2,"reason":"${"x".repeat(800)}"}`);
    expect(result?.reason).toHaveLength(500);
  });
});