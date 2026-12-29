import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);

const USER_A_EMAIL = "rls-a@comet.test";
const USER_B_EMAIL = "rls-b@comet.test";
const USER_PASSWORD = "CometTest123!";

describe.skipIf(!hasSupabase)("RLS cross-user isolation", () => {
  let service: any;
  let clientA: any;
  let clientB: any;
  let clientPublic: any;
  let userAId = "";
  let userBId = "";
  let projectId = "";
  let trackId = "";

  beforeAll(async () => {
    service = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    clientA = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    clientB = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    clientPublic = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

    await service.auth.admin.createUser({ email: USER_A_EMAIL, password: USER_PASSWORD, email_confirm: true }).catch(() => {});
    await service.auth.admin.createUser({ email: USER_B_EMAIL, password: USER_PASSWORD, email_confirm: true }).catch(() => {});

    const { data: a } = await clientA.auth.signInWithPassword({
      email: USER_A_EMAIL,
      password: USER_PASSWORD,
    });
    const { data: b } = await clientB.auth.signInWithPassword({
      email: USER_B_EMAIL,
      password: USER_PASSWORD,
    });

    if (!a.user || !b.user) {
      throw new Error("RLS tests: could not sign in test users (email confirmation may be required)");
    }

    userAId = a.user.id;
    userBId = b.user.id;

    const { data: hackathon } = await service
      .from("hackathons")
      .insert({ source: "rls", external_id: "rls-h-1", title: "RLS Test" })
      .select("id")
      .single();
    const { data: track } = await service
      .from("tracks")
      .insert({ hackathon_id: hackathon!.id, name: "RLS Track", prize_asset: "usd", prize_usd_value: 1000 })
      .select("id")
      .single();
    trackId = track!.id;

    const { data: project } = await service
      .from("projects")
      .insert({ user_id: userAId, name: "User A Project" })
      .select("id")
      .single();
    projectId = project!.id;
  });

  afterAll(async () => {
    if (projectId) await service.from("projects").delete().eq("id", projectId);
    if (trackId) await service.from("tracks").delete().eq("id", trackId);
  });

  it("user A cannot read user B's projects", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("projects")
      .insert({ user_id: userAId, name: "A's project" })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("projects").select("*").eq("id", inserted!.id);
    expect(data).toEqual([]);

    await clientA.from("projects").delete().eq("id", inserted!.id);
  });

  it("user A cannot update user B's projects", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("projects")
      .insert({ user_id: userAId, name: "A's project" })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    await clientB
      .from("projects")
      .update({ name: "hacked" })
      .eq("id", inserted!.id);

    // Verify the row was NOT actually updated (RLS blocks silently)
    const { data } = await clientA.from("projects").select("name").eq("id", inserted!.id).single();
    expect(data?.name).toBe("A's project");

    await clientA.from("projects").delete().eq("id", inserted!.id);
  });

  it("user A cannot delete user B's projects", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("projects")
      .insert({ user_id: userAId, name: "A's project" })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    await clientB.from("projects").delete().eq("id", inserted!.id);

    // Verify the row still exists (RLS blocks silently)
    const { data } = await clientA.from("projects").select("id").eq("id", inserted!.id).single();
    expect(data).not.toBeNull();

    await clientA.from("projects").delete().eq("id", inserted!.id);
  });

  it("user A cannot read user B's fit_scores", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("fit_scores")
      .insert({ user_id: userAId, project_id: projectId, track_id: trackId, score: 3, reason: "test" })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("fit_scores").select("*").eq("id", inserted!.id);
    expect(data).toEqual([]);

    await clientA.from("fit_scores").delete().eq("id", inserted!.id);
  });

  it("user A cannot read user B's applications", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("applications")
      .insert({ user_id: userAId, track_id: trackId, project_id: projectId, status: "saved" })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("applications").select("*").eq("id", inserted!.id);
    expect(data).toEqual([]);

    await clientA.from("applications").delete().eq("id", inserted!.id);
  });

  it("user A cannot read user B's mutations", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("mutations")
      .insert({
        user_id: userAId,
        project_id: projectId,
        track_id: trackId,
        original_md: "# hi",
        mutated_md: "# hello",
      })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("mutations").select("*").eq("id", inserted!.id);
    expect(data).toEqual([]);

    await clientA.from("mutations").delete().eq("id", inserted!.id);
  });

  it("user A cannot read user B's blob_state", async () => {
    const { data: inserted, error: insErr } = await clientA
      .from("blob_state")
      .insert({ user_id: userAId, xp: 0, level: 1 })
      .select("user_id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("blob_state").select("*").eq("user_id", inserted!.user_id);
    expect(data).toEqual([]);

    await clientA.from("blob_state").delete().eq("user_id", inserted!.user_id);
  });

  it("user A cannot read user B's usage", async () => {
    const { data: inserted, error: insErr } = await service
      .from("usage")
      .insert({ user_id: userAId, day: "2026-01-01", kind: "test", count: 1 })
      .select("id")
      .single();
    expect(insErr).toBeNull();

    const { data } = await clientB.from("usage").select("*").eq("id", inserted!.id);
    expect(data).toEqual([]);

    await service.from("usage").delete().eq("id", inserted!.id);
  });

  it("user A cannot write to user_access", async () => {
    const { error } = await clientA.from("user_access").insert({
      user_id: userAId,
      invited: false,
      plan: "free",
    });
    expect(error).not.toBeNull();
  });

  it("user A cannot write to invites", async () => {
    const { error } = await clientA.from("invites").insert({
      code: "rls-test-code",
      created_by: userAId,
    });
    expect(error).not.toBeNull();
  });

  it("public can read hackathons", async () => {
    const { data, error } = await clientPublic.from("hackathons").select("*");
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it("public can read tracks", async () => {
    const { data, error } = await clientPublic.from("tracks").select("*");
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it("public can read hackathon_snapshots", async () => {
    const { data, error } = await clientPublic.from("hackathon_snapshots").select("*");
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });
});
