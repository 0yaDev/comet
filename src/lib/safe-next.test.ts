import { describe, expect, it } from "vitest";
import { httpsUrl, safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps a normal path", () => {
    expect(safeNext("/")).toBe("/");
    expect(safeNext("/login")).toBe("/login");
  });

  it("drops values that can change the host", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("/@evil.example")).toBe("/");
    expect(safeNext("/\\evil")).toBe("/");
  });
});

describe("httpsUrl", () => {
  it("keeps https and drops other schemes", () => {
    expect(httpsUrl("https://dorahacks.io/hackathon/stellar-full-orbit")).toBe(
      "https://dorahacks.io/hackathon/stellar-full-orbit",
    );
    expect(httpsUrl("javascript:alert(1)")).toBe("");
    expect(httpsUrl("http://example.com")).toBe("");
  });
});
