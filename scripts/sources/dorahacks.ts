/**
 * DoraHacks source adapter — fetches live, open Stellar/Soroban hackathons.
 *
 * Per CLAUDE.md rules:
 * - Prefer official APIs (DoraHacks public hub API is the source dorahacks.io itself calls)
 * - Check robots.txt / terms before scraping; this is a public JSON listing API
 * - One adapter per file in scripts/sources/
 * - Polite fetch handled by ingest.ts (1 req/2s per host, 20-hr cache)
 * - Validate with zod; log and skip bad rows; never crash ingest run
 * - Focus: crypto, AI, web3 — here we narrow to Stellar / Soroban ecosystem events
 *
 * Notes:
 * - `timeline_end` / `timeline_start` are Unix seconds (UTC).
 * - `bonus_price` + `bonus_token` describe the prize pool. Only USD/USDC/USDT
 *   count as cash in the EV engine; other assets are shown with prize_usd_value = 0.
 * - `visibility === 0` means public/listable.
 */

import { politeFetch } from "../ingest";

const DORAHACKS_API = "https://dorahacks.io/api/v1/hub/hackathons";
// Cap pages per run so a single ingest stays bounded and polite.
const MAX_PAGES = 5;
const PAGE_SIZE = 50;

const CASH_TOKENS = new Set(["usd", "usdc", "usdt", "stablecoin"]);

function isStellarRelevant(h: Record<string, unknown>): boolean {
  const ecosystem = String(h.ecosystem ?? "").toLowerCase();
  const tags = String(h.tags ?? "").toLowerCase();
  return (
    ecosystem.includes("stellar") ||
    ecosystem.includes("soroban") ||
    tags.includes("stellar") ||
    tags.includes("soroban")
  );
}

function cashUsdValue(h: Record<string, unknown>): number {
  const token = String(h.bonus_token ?? "").toLowerCase();
  if (CASH_TOKENS.has(token)) {
    return Number(h.bonus_price ?? 0);
  }
  return 0;
}

function unixSecondsToIso(seconds: unknown): string | null {
  if (seconds == null) return null;
  const ms = Number(seconds) * 1000;
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export const dorahacksAdapter = {
  name: "dorahacks",

  async fetch(): Promise<Array<{
    source: string;
    external_id: string;
    title: string;
    url: string;
    deadline?: string | null;
    prize_pool_usd?: number;
    participants?: number;
    submissions?: number | null;
    tags?: string[];
    eligibility_text?: string;
    min_age?: number | null;
    student_only?: boolean;
    beginner_friendly?: boolean;
    ai_rules?: string;
    raw_rules_text?: string;
    last_verified_at?: string | null;
    tracks?: Array<{
      name: string;
      sponsor?: string;
      prize_amount: number;
      prize_asset: string;
      prize_usd_value: number;
      winners_count?: number;
      est_hours?: number;
      rubric_text?: string;
    }>;
  }>> {
    const results: Array<{
      source: string;
      external_id: string;
      title: string;
      url: string;
      deadline?: string | null;
      prize_pool_usd?: number;
      participants?: number;
      submissions?: number | null;
      tags?: string[];
      eligibility_text?: string;
      min_age?: number | null;
      student_only?: boolean;
      beginner_friendly?: boolean;
      ai_rules?: string;
      raw_rules_text?: string;
      last_verified_at?: string | null;
      tracks?: Array<{
        name: string;
        sponsor?: string;
        prize_amount: number;
        prize_asset: string;
        prize_usd_value: number;
        winners_count?: number;
        est_hours?: number;
        rubric_text?: string;
      }>;
    }> = [];

    const now = Date.now();
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= MAX_PAGES) {
      const url = `${DORAHACKS_API}?status=open&page=${page}&page_size=${PAGE_SIZE}`;
      let raw: string;
      try {
        raw = await politeFetch(url);
      } catch (e) {
        console.warn(`[dorahacks] page ${page} fetch failed:`, e instanceof Error ? e.message : String(e));
        break;
      }

      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        console.warn(`[dorahacks] page ${page} returned non-JSON`);
        break;
      }

      const items = data?.results ?? [];
      if (!Array.isArray(items) || items.length === 0) break;

      for (const h of items) {
        try {
          if (h.visibility !== 0) continue; // public/listable only
          if (!isStellarRelevant(h)) continue;

          const deadline = unixSecondsToIso(h.timeline_end);
          // Only surface hackathons with a real, future deadline.
          if (!deadline || new Date(deadline).getTime() <= now) continue;

          const tags = [
            ...new Set(
              [
                ...(String(h.ecosystem ?? "").split(",")),
                ...(String(h.tags ?? "").split(",")),
              ]
                .map((t) => t.trim())
                .filter(Boolean),
            ),
          ];

          results.push({
            source: "dorahacks",
            external_id: `dorahacks-${h.id}`,
            title: h.title ?? "Untitled hackathon",
            url: `https://dorahacks.io/hackathon/${h.uname ?? h.id}`,
            deadline,
            prize_pool_usd: Number(h.bonus_price ?? 0),
            participants: h.hackers_count ?? null,
            submissions: h.buidls_count ?? null,
            tags,
            eligibility_text: undefined,
            min_age: null,
            student_only: false,
            beginner_friendly: true,
            ai_rules: undefined,
            raw_rules_text: undefined,
            last_verified_at: new Date().toISOString(),
            tracks: [
              {
                name: "Overall",
                sponsor: h.owner?.name ?? "DoraHacks",
                prize_amount: Number(h.bonus_price ?? 0),
                prize_asset: String(h.bonus_token ?? "usd"),
                prize_usd_value: cashUsdValue(h),
                winners_count: 1,
                est_hours: 40,
                rubric_text: "",
              },
            ],
          });
        } catch (e) {
          console.warn("[dorahacks] skipped malformed row:", e instanceof Error ? e.message : String(e));
        }
      }

      hasMore = !!data.next;
      page += 1;
    }

    console.log(`[dorahacks] fetched ${results.length} Stellar-relevant open hackathons`);
    return results;
  },
};
