# Comet — Stellar Bounty Terminal

A terminal that scrapes Stellar hackathons, ranks them by Expected Value, and analyzes any developer's CLAUDE.md against a bounty with an AI fit score, credit, and build-time estimate.

**Hackathon:** Stellar Hacks: Full Orbit (DoraHacks) — $10,000 XLM pool, deadline Jan 1, 2027 (17:00 UTC).

## What it does

1. **Bounty feed** — ranks Stellar hackathons/bounties by Expected Value (prize × odds). Only cash/stablecoin prizes count in EV. Credits, swag, volatile tokens are shown but not counted.
2. **CLAUDE.md analysis** — paste your CLAUDE.md → get an AI fit score (0-5) against a specific bounty, plus an estimate of AI credits and build time. Requires a 5 testnet XLM payment.
3. **Stellar wallet** — connect Varial (testnet) to pay for analysis. Each payment is verified on-chain via Horizon.
4. **Soroban contract** — records every analysis on-chain with an immutable timestamp and a "first analyzer" badge per bounty.

## Who it's for

Solo founders and builders with a business/admin background who are learning to code and want to find the highest-EV Stellar hackathon to enter.

## Tech stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Stellar:** `@stellar/varial-sdk`, `@stellar/stellar-sdk` (testnet), Soroban smart contract
- **AI / Backend:** Next.js Route Handlers + Anthropic SDK (Claude Haiku for fit scoring)
- **Data:** Supabase (Postgres + RLS) with fallback to static JSON
- **Ingest:** `fetch` + zod validation; `npm run ingest` populates the DB

## How to run

### Prerequisites
- Node.js 18+
- npm
- Varial browser extension (for testnet payments)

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

# Stellar testnet (required for analysis)
NEXT_PUBLIC_TREASURY_ADDRESS=G...     # Varial testnet address to receive 5 XLM
NEXT_PUBLIC_CONTRACT_ID=C...           # Soroban contract ID (after deployment)
SOROBAN_SERVICE_SECRET_KEY=S...        # Optional: server-side Soroban signing key
```

### Database setup (optional)
If using Supabase, run `supabase/schema.sql` in the SQL Editor to create tables.

### Soroban contract setup (optional)
```bash
cd contracts/claude_usage
cargo build --target wasm32-unknown-unknown --release
# Deploy to testnet using stellar-cli
```

### Run
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Test
```bash
npm test          # 66 unit tests
npm run lint      # ESLint
npx tsc --noEmit # TypeScript check
npm run ingest    # Populate DB with bounty data
```

## What's working
- Bounty feed with EV ranking (market odds × prize)
- Cash-only EV: XLM, credits, and volatile tokens are shown but not counted in EV
- Unknown fields (no participants/submissions) are unranked, not treated as sure wins
- CLAUDE.md analysis (fit score 0-5 + reason + AI credit estimate + build time estimate)
- Payment gate: 5 testnet XLM via Varial required before analysis
- Payment verification: transaction verified on Horizon before Anthropic call
- Receipt tracking: prevents payment replay
- Stellar wallet connect (Varial, testnet) + Friendbot funding + network detection
- Supabase auth (email/password) + project saving
- Ingest pipeline with live DoraHacks source adapter (GitHub adapter retired)
- Soroban contract: immutable timestamp + first-analyzer badge per bounty

## Security
- Service role key is server-side only (never in client bundle)
- Public bounty route uses anon key or static JSON (never service role)
- Auth redirect uses `safeNext()` to prevent open redirect attacks
- Bounty URLs are validated as HTTPS-only
- Payment memo binds transaction to specific bounty + CLAUDE.md hash
- Receipts stored in Supabase (server-only RLS, no anon access)
- No `dangerouslySetInnerHTML` in app code
- No external network calls during render

## Soroban contract (`contracts/claude_usage/`)
Records every CLAUDE.md analysis on Stellar testnet:
- **Idea 1 (timestamp):** Each receipt stores `env.ledger().timestamp()` — immutable proof of when analysis happened
- **Idea 3 (badge):** First user to analyze a given bounty gets a permanent on-chain "first analyzer" badge

Functions:
- `record_usage(user, bounty_id, claude_md_hash, payment_hash)` — records usage
- `get_first_analyzer(bounty_id)` — returns badge owner
- `verify_usage(user, bounty_id, claude_md_hash)` — checks if receipt exists

## What's not finished
- Ingest pipeline uses a live DoraHacks adapter (GitHub adapter retired)
- Soroban contract not yet deployed to testnet
- Soroban service account not configured (server-side signing requires `SOROBAN_SERVICE_SECRET_KEY`)
- RLS cross-user tests are `test.todo` (not yet implemented)
- Mutator (v2: pay 5 XLM → download zip with Soroban contract) is deferred

## Scoring
- Working product: 30pts (demo runs end-to-end)
- Innovation: 25pts (new for Stellar ecosystem)
- Market fit: 25pts (real developer tool)
- Code quality: 20pts (TypeScript, tests, RLS, zod validation)

## License
MIT
