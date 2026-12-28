/**
 * GitHub source adapter — searches for Stellar hackathon/bounty repos.
 *
 * Per CLAUDE.md rules:
 * - Prefer official APIs (GitHub API is public, permitted)
 * - Polite fetch handled by ingest.ts (1 req/2s per host, 20hr cache)
 * - Validate with zod; log and skip bad rows; never crash ingest run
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
    try {
      const url = "https://api.github.com/search/repositories?q=stellar+hackathon&sort=stars&per_page=5";
      const raw = await politeFetch(url);
      const data = JSON.parse(raw);

      if (!data.items || !Array.isArray(data.items)) {
        return [];
      }

      const results = [];
      for (const repo of data.items) {
        const bounty = {
          source: "github",
          external_id: `github-${repo.id}`,
          title: repo.name || repo.full_name,
          url: repo.html_url,
          deadline: null,
          prize_pool_usd: 0,
          participants: repo.stargazers_count ?? 0,
          submissions: null,
          tags: ["stellar", "github", "open-source"],
          eligibility_text: "Open-source repository. Check README for contribution guidelines.",
          min_age: null,
          student_only: false,
          beginner_friendly: true,
          ai_rules: "No restrictions stated.",
          raw_rules_text: repo.description ?? "No description available.",
          tracks: [
            {
              name: "Overall",
              sponsor: repo.owner?.login ?? "Community",
              prize_amount: 0,
              prize_asset: "usd",
              prize_usd_value: 0,
              winners_count: 1,
              est_hours: 20,
              rubric_text: "Code quality, documentation, community engagement.",
            },
          ],
        };
        results.push(bounty);
      }

      return results;
    } catch (e) {
      console.warn("[github-stellar] fetch failed:", e instanceof Error ? e.message : String(e));
      return [];
    }
  },
};
