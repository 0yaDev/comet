import { createClient } from "@supabase/supabase-js";
import bounties from "@/data/bounties.json";

export type PublicBounty = {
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

function fromStatic(): PublicBounty[] {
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

/**
 * Public bounty list. Uses the anon key when it is set, because hackathons
 * and tracks are world-readable. Never uses the service-role key.
 */
export async function listPublicBounties(): Promise<PublicBounty[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return fromStatic();

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: hackathons, error } = await supabase
    .from("hackathons")
    .select(
      `
      id, source, external_id, title, url, deadline, prize_pool_usd,
      participants, submissions, tags, eligibility_text, min_age,
      student_only, beginner_friendly, ai_rules, last_verified_at,
      raw_rules_text,
      tracks (
        id, name, sponsor, prize_amount, prize_asset, prize_usd_value,
        winners_count, est_hours, rubric_text, url
      )
    `,
    )
    .order("title");

  if (error || !hackathons) {
    console.warn("Public bounty read failed, using static JSON:", error?.message ?? "empty");
    return fromStatic();
  }

  return hackathons.map((h) => ({
    id: h.external_id,
    source: h.source,
    external_id: h.external_id,
    title: h.title,
    url: h.url,
    deadline: h.deadline,
    prize_pool_usd: h.prize_pool_usd ?? null,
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
    tracks: ((h.tracks as Array<Record<string, unknown>> | null) ?? []).map((t) => ({
      id: String(t.id ?? t.name),
      name: String(t.name),
      sponsor: (t.sponsor as string | null) ?? null,
      prize_amount: (t.prize_amount as number | null) ?? null,
      prize_asset: (t.prize_asset as string | null) ?? null,
      prize_usd_value: (t.prize_usd_value as number | null) ?? null,
      winners_count: (t.winners_count as number | null) ?? null,
      est_hours: (t.est_hours as number | null) ?? null,
      rubric_text: (t.rubric_text as string | null) ?? null,
      url: (t.url as string | null) ?? null,
    })),
  }));
}
