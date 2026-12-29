/**
 * GitHub source adapter — RETIRED.
 *
 * This adapter previously searched GitHub repositories for "stellar hackathon",
 * which returned random open-source repos (many old, most with $0 prize and no
 * deadline) rather than real hackathons. GitHub repo search is not a hackathon
 * source and does not satisfy the project's data rules:
 *
 *   - Prefer official hackathon/bounty sources (DoraHacks, SCF, etc.)
 *   - Always show an official source link users can apply on
 *   - Focus: crypto, AI, web3 primary sources
 *
 * It is kept as a file only so imports in ingest.ts do not break; it returns
 * an empty list. Real ingestion now comes from scripts/sources/dorahacks.ts.
 */

import { politeFetch } from "../ingest";

export const githubStellarAdapter = {
  name: "github-stellar",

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
    // Intentionally empty: GitHub repository search is not a hackathon source.
    // Do not reinstate without a verified primary Stellar hackathon feed.
    return [];
  },
};
