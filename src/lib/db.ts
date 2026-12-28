import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import bounties from "@/data/bounties.json";

const SUPABASE_READ_ENABLED =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_ENABLED =
  !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

function createReadClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    }
  );
}

export type DbBounty = {
  id: string;
  source: string;
  external_id: string;
  title: string;
  url: string | null;
  deadline: string | null;
  prize_pool_usd: number | null;
  participants: number | null;
  submissions: number | null;
  tags: string[];
  eligibility_text: string | null;
  min_age: number | null;
  student_only: boolean | null;
  beginner_friendly: boolean | null;
  ai_rules: string | null;
  last_verified_at: string | null;
  raw_rules_text: string | null;
  tracks: Array<{
    id: string;
    name: string;
    sponsor: string | null;
    prize_amount: number | null;
    prize_asset: string | null;
    prize_usd_value: number | null;
    winners_count: number | null;
    est_hours: number | null;
    rubric_text: string | null;
    url: string | null;
  }>;
};
type RawTrack = {
  name: string;
  sponsor?: string | null;
  prize_amount?: number | null;
  prize_asset?: string | null;
  prize_usd_value?: number | null;
  winners_count?: number | null;
  est_hours?: number | null;
  rubric_text?: string | null;
  url?: string | null;
};

type RawBounty = {
  source: string;
  external_id: string;
  title: string;
  url?: string | null;
  deadline?: string | null;
  prize_pool_usd?: number | null;
  participants?: number | null;
  submissions?: number | null;
  tags?: string[];
  eligibility_text?: string | null;
  min_age?: number | null;
  student_only?: boolean | null;
  beginner_friendly?: boolean | null;
  ai_rules?: string | null;
  last_verified_at?: string | null;
  raw_rules_text?: string | null;
  tracks?: RawTrack[];
};

/** Single source of truth: map any bounty-shaped input into DbBounty. */
function mapBountyToDbShape(b: RawBounty): DbBounty {
  return {
    id: b.external_id,
    source: b.source,
    external_id: b.external_id,
    title: b.title,
    url: b.url ?? null,
    deadline: b.deadline ?? null,
    prize_pool_usd: b.prize_pool_usd ?? null,
    participants: b.participants ?? null,
    submissions: b.submissions ?? null,
    tags: b.tags ?? [],
    eligibility_text: b.eligibility_text ?? null,
    min_age: b.min_age ?? null,
    student_only: b.student_only ?? null,
    beginner_friendly: b.beginner_friendly ?? null,
    ai_rules: b.ai_rules ?? null,
    last_verified_at: b.last_verified_at ?? null,
    raw_rules_text: b.raw_rules_text ?? null,
    tracks: (b.tracks ?? []).map((t) => ({
      id: t.name,
      name: t.name,
      sponsor: t.sponsor ?? null,
      prize_amount: t.prize_amount ?? null,
      prize_asset: t.prize_asset ?? null,
      prize_usd_value: t.prize_usd_value ?? null,
      winners_count: t.winners_count ?? null,
      est_hours: t.est_hours ?? null,
      rubric_text: t.rubric_text ?? null,
      url: t.url ?? null,
    })),
  };
}

/** List all hackathons with their tracks. Falls back to static JSON. */
export async function listBounties(): Promise<DbBounty[]> {
  if (!SUPABASE_READ_ENABLED) {
    return bounties.map((b) => ({
      id: b.external_id,
      source: b.source,
      external_id: b.external_id,
      title: b.title,
      url: b.url,
      deadline: b.deadline,
      prize_pool_usd: b.prize_pool_usd ?? null,
      participants: b.participants ?? null,
      submissions: b.submissions ?? null,
      tags: b.tags,
      eligibility_text: b.eligibility_text ?? null,
      min_age: b.min_age,
      student_only: b.student_only ?? null,
      beginner_friendly: b.beginner_friendly ?? null,
      ai_rules: b.ai_rules ?? null,
      last_verified_at: b.last_verified_at ?? null,
      raw_rules_text: b.raw_rules_text ?? null,
      tracks: (b.tracks ?? []).map((t) => ({
        id: t.name,
        name: t.name,
        sponsor: t.sponsor ?? null,
        prize_amount: t.prize_amount ?? null,
        prize_asset: t.prize_asset ?? null,
        prize_usd_value: t.prize_usd_value ?? null,
        winners_count: t.winners_count ?? null,
        est_hours: t.est_hours ?? null,
        rubric_text: t.rubric_text ?? null,
        url: null,
      })),
    }));
  }

  const supabase = createReadClient();
  const { data: hackathons, error: hErr } = await supabase
    .from("hackathons")
    .select(
      `
      id, source, external_id, title, url, starts_at, deadline,
      participants, submissions, tags, eligibility_text, min_age,
      student_only, beginner_friendly, ai_rules, last_verified_at,
      raw_rules_text,
      tracks (
        id, name, sponsor, prize_amount, prize_asset, prize_usd_value,
        winners_count, est_hours, rubric_text, url
      )
    `
    )
    .order("title");

  if (hErr) {
    console.warn("Supabase listBounties failed, falling back to static JSON:", hErr.message);
    return bounties.map((b) => ({
      id: b.external_id,
      source: b.source,
      external_id: b.external_id,
      title: b.title,
      url: b.url,
      deadline: b.deadline,
      prize_pool_usd: b.prize_pool_usd ?? null,
      participants: b.participants ?? null,
      submissions: b.submissions ?? null,
      tags: b.tags,
      eligibility_text: b.eligibility_text ?? null,
      min_age: b.min_age,
      student_only: b.student_only ?? null,
      beginner_friendly: b.beginner_friendly ?? null,
      ai_rules: b.ai_rules ?? null,
      last_verified_at: b.last_verified_at ?? null,
      raw_rules_text: b.raw_rules_text ?? null,
      tracks: (b.tracks ?? []).map((t) => ({
        id: t.name,
        name: t.name,
        sponsor: t.sponsor ?? null,
        prize_amount: t.prize_amount ?? null,
        prize_asset: t.prize_asset ?? null,
        prize_usd_value: t.prize_usd_value ?? null,
        winners_count: t.winners_count ?? null,
        est_hours: t.est_hours ?? null,
        rubric_text: t.rubric_text ?? null,
        url: null,
      })),
    }));
  }

  return (hackathons ?? []).map((h: any) => ({
    id: h.external_id,
    source: h.source,
    external_id: h.external_id,
    title: h.title,
    url: h.url,
    deadline: h.deadline,
    prize_pool_usd: h.prize_pool_usd,
    participants: h.participants,
    submissions: h.submissions,
    tags: (h.tags as string[]) ?? [],
    eligibility_text: h.eligibility_text,
    min_age: h.min_age,
    student_only: h.student_only,
    beginner_friendly: h.beginner_friendly,
    ai_rules: h.ai_rules,
    last_verified_at: h.last_verified_at,
    raw_rules_text: h.raw_rules_text,
    tracks: (h.tracks ?? []).map((t: any) => ({
      id: t.id,
      name: t.name,
      sponsor: t.sponsor,
      prize_amount: t.prize_amount,
      prize_asset: t.prize_asset,
      prize_usd_value: t.prize_usd_value,
      winners_count: t.winners_count,
      est_hours: t.est_hours,
      rubric_text: t.rubric_text,
      url: t.url,
    })),
  }));
}

/** Upsert hackathons and tracks (used by ingest). Requires service role. */
export async function upsertBounties(bounties: Array<{
  source: string;
  external_id: string;
  title: string;
  url: string;
  deadline: string | null;
  prize_pool_usd: number | null;
  participants: number | null;
  submissions: number | null;
  tags: string[];
  eligibility_text: string | null;
  min_age: number | null;
  student_only: boolean | null;
  beginner_friendly: boolean | null;
  ai_rules: string | null;
  raw_rules_text: string | null;
  last_verified_at: string | null;
  tracks: Array<{
    name: string;
    sponsor: string | null;
    prize_amount: number;
    prize_asset: string;
    prize_usd_value: number;
    n_prizes: number | null;
    est_hours: number | null;
    rubric_text: string | null;
  }>;
}>): Promise<void> {
  if (!SUPABASE_ENABLED) {
    return;
  }

  const supabase = createServiceClient();

  // Batch upsert all hackathons in a single call (was N sequential calls).
  const hackathonRows = bounties.map((b) => ({
    source: b.source,
    external_id: b.external_id,
    title: b.title,
    url: b.url,
    deadline: b.deadline,
    participants: b.participants,
    submissions: b.submissions,
    tags: b.tags,
    eligibility_text: b.eligibility_text,
    min_age: b.min_age,
    student_only: b.student_only,
    beginner_friendly: b.beginner_friendly,
    ai_rules: b.ai_rules,
    raw_rules_text: b.raw_rules_text,
    last_verified_at: b.last_verified_at ?? null,
  }));

  const { data: hackathons, error: hErr } = await supabase
    .from("hackathons")
    .upsert(hackathonRows, { onConflict: "source,external_id" })
    .select("id, external_id, source");

  if (hErr) {
    console.error("[db] batch upsert hackathons failed:", hErr.message);
    return;
  }

  const hackathonByKey = new Map<string, string>();
  for (const h of hackathons ?? []) {
    hackathonByKey.set(`${h.source}|${h.external_id}`, h.id);
  }

  // Batch upsert all tracks in a single call (was N sequential calls per hackathon).
  const trackRows: Array<{
    hackathon_id: string;
    name: string;
    sponsor: string | null;
    prize_amount: number;
    prize_asset: string;
    prize_usd_value: number;
    n_prizes: number | null;
    est_hours: number | null;
    rubric_text: string | null;
  }> = [];

  for (const b of bounties) {
    const hackathonId = hackathonByKey.get(`${b.source}|${b.external_id}`);
    if (!hackathonId) continue;
    for (const t of b.tracks) {
      trackRows.push({
        hackathon_id: hackathonId,
        name: t.name,
        sponsor: t.sponsor,
        prize_amount: t.prize_amount,
        prize_asset: t.prize_asset,
        prize_usd_value: t.prize_usd_value,
        n_prizes: t.n_prizes,
        est_hours: t.est_hours,
        rubric_text: t.rubric_text,
      });
    }
  }

  if (trackRows.length > 0) {
    const { error: tErr } = await supabase
      .from("tracks")
      .upsert(trackRows, { onConflict: "hackathon_id,name" });
    if (tErr) {
      console.error("[db] batch upsert tracks failed:", tErr.message);
    }
  }
}

 