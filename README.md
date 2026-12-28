# Comet — Stellar Bounty Terminal

A terminal that scrapes Stellar hackathons, ranks them by Expected Value, and mutates any developer's CLAUDE.md into a Stellar-targeted spec with an AI credit/time estimate.

**Hackathon:** Stellar Hacks: Full Orbit (DoraHacks) — $10,000 XLM pool, deadline Dec 29, 2026.

## What it does

1. **Bounty feed** — ranks Stellar hackathons/bounties by Expected Value (prize × odds). Only cash/stablecoin prizes count in EV. Credits, swag, volatile tokens are shown but not counted.
2. **CLAUDE.md analysis** — paste your CLAUDE.md → get an AI fit score (0-5) against a specific bounty, plus an estimate of AI credits and build time.
3. **Stellar wallet** — connect Freighter (testnet) for future v2 features (pay 5 XLM → download zip with Soroban contract).

## Who it's for

Solo founders and builders with a business/admin background who are learning to code and want to find the highest-EV Stellar hackathon to enter.

## Tech stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Stellar:** `@stellar/freighter-api`, `@stellar/stellar-sdk` (testnet)
- **AI / Backend:** Next.js Route Handlers + Anthropic SDK (Claude Haiku for fit scoring)
- **Data:** Supabase (Postgres + RLS) with fallback to static JSON
- **Ingest:** `fetch` + zod validation; `npm run ingest` populates the DB

## How to run

### Prerequisites
- Node.js 18+
- npm

### Setup
```bash
cd comet
npm install
cp .env.example .env
```

Fill in `.env`:
```
ANTHROPIC_API_KEY=sk-ant-...          # Required for CLAUDE.md analysis
HACKTY_FIT_MODEL=claude-haiku-4-5-20251001
HACKTY_MUTATE_MODEL=claude-sonnet-4-5-20250929

# Supabase (optional — falls back to static JSON)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Database setup (optional)
If using Supabase, run `supabase/schema.sql` in the SQL Editor to create tables.

### Run
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Test
```bash
npm test          # 17 unit tests (EV engine)
npm run lint      # ESLint
npx tsc --noEmit # TypeScript check
npm run ingest    # Populate DB with bounty data
```

## What's working
- Bounty feed with EV ranking (market odds × prize)
- CLAUDE.md analysis (fit score 0-5 + reason + AI credit estimate + build time estimate)
- Stellar wallet connect (Freighter, testnet) + Friendbot funding
- Supabase auth (email/password) + project saving
- Ingest pipeline with live GitHub source adapter

## What's not finished
- Live source adapters are limited to GitHub repos (SCF/DoraHacks adapters not yet written)
- Mutator (v2: pay 5 XLM → download zip with Soroban contract) is deferred
- Soroban contract not yet deployed
- User auth flows in the main UI (login button works but no project picker integration)
- RLS cross-user tests are `test.todo` (not yet implemented)

## Scoring
- Working product: 30pts (demo runs end-to-end)
- Innovation: 25pts (new for Stellar ecosystem)
- Market fit: 25pts (real developer tool)
- Code quality: 20pts (TypeScript, tests, RLS, zod validation)

## License
MIT
