/**
 * Example source adapter.
 *
 * Per CLAUDE.md rules:
 * - One adapter per file in scripts/sources/
 * - Check robots.txt and terms before scraping a real site
 * - Never scrape Devpost without written permission
 * - Polite fetch: handled by ingest.ts (1 req/2s per host, 20hr cache)
 * - Validate with zod; log and skip bad rows; never crash ingest run
 *
 * This adapter is a template. Replace the fetch logic with a real permitted
 * Stellar hackathon/bounty source (RSS, sitemap, public API).
 */

import { politeFetch } from "../ingest";

export const exampleAdapter = {
  name: "example",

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
    // TODO: Replace with a real permitted source URL
    // const html = await politeFetch("https://example-stellar-source.com/bounties");
    // parse html → return bounty rows matching the shape above

    return [];
  },
};
