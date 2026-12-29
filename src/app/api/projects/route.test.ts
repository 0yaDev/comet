import { describe, expect, it } from "vitest";
import { GET, POST } from "./route";

describe("/api/projects", () => {
  it("GET without auth returns 401", async () => {
    const req = new Request("http://localhost/api/projects");
    // @ts-expect-error NextRequest shim
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("POST without auth returns 401", async () => {
    const req = new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "x", claudeMd: "y" }),
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("POST with invalid body (no auth) still 401 before body parse", async () => {
    const req = new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    // @ts-expect-error NextRequest shim
    const res = await POST(req);
    expect(res.status).toBe(401);
  });
});