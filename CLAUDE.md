# CLAUDE.md — Comet (Stellar Hacks: Full Orbit MVP)

## Mission
Comet is a terminal that scrapes Stellar hackathons, ranks them by Expected Value, and analyzes any developer's CLAUDE.md against a bounty with an AI fit score, credit, and build-time estimate.

## Hackathon
Stellar Hacks: Full Orbit (DoraHacks) — $10,000 XLM, deadline Jan 1, 2027 (17:00 UTC).

## v1 Scope (build now)
1. Scraper + helper → curated Stellar bounty feed
2. Paste CLAUDE.md → analysis + estimate of AI credits / build time for a specific bounty

## v2 (deferred)
Pay 5 XLM → download zip with Soroban contract + tx hash on Stellar Expert.

## Tech Stack
Next.js 15 (App Router), TypeScript, Tailwind CSS, Shadcn UI. Vercel AI SDK (Anthropic). Supabase (optional, fallback to static JSON). cheerio for scraping.

## EV Engine
EV = prize × odds. Only cash/stablecoin prizes count. No per-hour math. Time = deadline.
See src/lib/ev-engine.ts (stub — founder implements, tests are contract).

## Coding Rules
- UI in src/components/; DB access only in src/lib/db.ts; EV math only in src/lib/ev-engine.ts.
- Validate scraped data with zod; log and skip bad rows.
- Run npm test and npm run lint before every commit.
- Leave ev-engine.ts as stub with test.todo until founder implements.
- One feature per commit, plain-English messages.
- Explain each non-trivial change in 2-4 plain sentences.
- Never silently change scope. If ambiguous, ask one question.

## Mascot
Comet — a stellar comet creature. Idle animation: breathe, blink, glance, glow, press, busy. Respects prefers-reduced-motion.
