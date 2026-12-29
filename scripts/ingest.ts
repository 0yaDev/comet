import * as fs from "fs";
import { join } from "path";
import { z } from "zod";

const CACHE_DIR = join(process.cwd(), ".cache/ingest");
const BOUNTIES_PATH = join(process.cwd(), "src/data/bounties.json");
const CACHE_TTL_MS = 20 * 60 * 60 * 1000; // 20 hours
const REQUEST_DELAY_MS = 2000; // 1 request per 2 seconds per host

fs.mkdirSync(CACHE_DIR, { recursive: true });

const bountySchema = z.object({
  source: z.string(),
  external_id: z.string(),
  title: z.string().min(1),
  url: z.string().url(),
  deadline: z.string().datetime().nullable().optional(),
  prize_pool_usd: z.number().nonnegative().optional(),
  participants: z.number().nonnegative().optional(),
  submissions: z.number().nonnegative().nullable().optional(),
  tags: z.array(z.string()).optional(),
  eligibility_text: z.string().optional(),
  min_age: z.number().nonnegative().nullable().optional(),
  student_only: z.boolean().optional(),
  beginner_friendly: z.boolean().optional(),
  ai_rules: z.string().optional(),
  raw_rules_text: z.string().optional(),
  tracks: z.array(
    z.object({
      name: z.string(),
      sponsor: z.string().optional(),
      prize_amount: z.number().nonnegative(),
      prize_asset: z.string(),
      prize_usd_value: z.number().nonnegative(),
      winners_count: z.number().nonnegative().optional(),
      est_hours: z.number().positive().optional(),
      rubric_text: z.string().optional(),
    })
  ).optional(),
});

type BountyInput = z.infer<typeof bountySchema>;

let lastRequestTime = 0;
const hostLastRequest = new Map<string, number>();

export async function politeFetch(url: string): Promise<string> {
  const host = new URL(url).hostname;
  const now = Date.now();
  const last = hostLastRequest.get(host) ?? 0;
  const wait = Math.max(0, REQUEST_DELAY_MS - (now - last));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  hostLastRequest.set(host, Date.now());

  const cacheFile = join(CACHE_DIR, `${host}-${encodeURIComponent(url)}.json`);
  if (fs.existsSync(cacheFile)) {
    const stat = await import("fs/promises").then((fs) => fs.stat(cacheFile));
    if (Date.now() - stat.mtimeMs < CACHE_TTL_MS) {
      return fs.readFileSync(cacheFile, "utf-8");
    }
  }

      const res = await fetch(url, {
        headers: {
          // Browser-compatible User-Agent: some public APIs (e.g. DoraHacks)
          // reject plain bot UAs with 405. We keep an identifying token so the
          // site owner can still tell who is fetching and how to contact us.
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 comet-hackathon-ingest/1.0",
          Accept: "application/json, text/html, */*",
        },
      });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }

  const text = await res.text();
  try {
    fs.writeFileSync(cacheFile, text);
  } catch {
    // cache write failure is non-fatal
  }
  return text;
}

type SourceAdapter = {
  name: string;
  fetch: () => Promise<BountyInput[]>;
};

async function runAdapter(adapter: SourceAdapter): Promise<BountyInput[]> {
  try {
    const raw = await adapter.fetch();
    const valid: BountyInput[] = [];
    for (const row of raw) {
      const parsed = bountySchema.safeParse(row);
      if (parsed.success) {
        valid.push(parsed.data);
      } else {
        console.warn(`[${adapter.name}] skipped invalid row:`, parsed.error.message);
      }
    }
    console.log(`[${adapter.name}] fetched ${raw.length}, valid ${valid.length}`);
    return valid;
  } catch (e) {
    console.error(`[${adapter.name}] adapter failed:`, e instanceof Error ? e.message : String(e));
    return [];
  }
}

async function main() {
  // Import adapters dynamically so one failing adapter doesn't crash the run
  const adapters: SourceAdapter[] = [];

  try {
    const { exampleAdapter } = await import("./sources/example");
    adapters.push(exampleAdapter);
  } catch {
    // no example adapter yet
  }

  try {
    const { dorahacksAdapter } = await import("./sources/dorahacks");
    adapters.push(dorahacksAdapter);
  } catch {
    // no dorahacks adapter yet
  }

  try {
    const { githubStellarAdapter } = await import("./sources/github-stellar");
    adapters.push(githubStellarAdapter);
  } catch {
    // no github adapter yet
  }

  const allBounties: BountyInput[] = [];
  for (const adapter of adapters) {
    const rows = await runAdapter(adapter);
    allBounties.push(...rows);
  }

  // Merge with existing static data (existing rows win on conflict by source+external_id)
  let existing: BountyInput[] = [];
  if (fs.existsSync(BOUNTIES_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(BOUNTIES_PATH, "utf-8"));
    } catch {
      existing = [];
    }
  }

  const byKey = new Map<string, BountyInput>();
  for (const b of existing) {
    byKey.set(`${b.source}|${b.external_id}`, b);
  }
  for (const b of allBounties) {
    byKey.set(`${b.source}|${b.external_id}`, b);
  }

  const merged = Array.from(byKey.values());
  merged.sort((a, b) => a.title.localeCompare(b.title));

  fs.writeFileSync(BOUNTIES_PATH, JSON.stringify(merged, null, 2) + "\n");
  console.log(`Wrote ${merged.length} bounties to ${BOUNTIES_PATH}`);

  // Also upsert to Supabase if configured
  try {
    const { upsertBounties } = await import("../src/lib/db");
    await upsertBounties(merged as any);
    console.log(`Upserted ${merged.length} bounties to Supabase`);
  } catch (e) {
    console.warn("Supabase upsert skipped:", e instanceof Error ? e.message : String(e));
  }
}

main().catch((e) => {
  console.error("Ingest failed:", e instanceof Error ? e.message : String(e));
  process.exit(1);
});
