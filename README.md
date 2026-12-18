# SpindleGrid — Hyperlocal Spare-Part Dispatch for Vidarbha Industry

Built for **Junction 2027 (Advantage Vidarbha)** — Problem Statement 2: *The Missing Spare Part*.

> **Guiding Principle:** AI reads and suggests. Code matches. Humans confirm.

## What It Does
When a factory production line stops because of a missing bearing, sensor, belt, valve, or seal, SpindleGrid turns a 30-second breakdown request into ranked nearby matches across **Hingna MIDC, Butibori MIDC, Kalmeshwar, and MIHAN**, alerts top suppliers, and locks the first *"I Have It"* confirmation atomically.

### Key Capabilities
- **Paper Register to Searchable Stock (`/supplier/onboard`):** Upload a handwritten register photo, WhatsApp stock list, or CSV. Groq Vision/Text extracts rows with confidence scores; rows below `0.80` are highlighted amber for mandatory human confirmation, with per-item cluster opt-in sharing.
- **30-Second Breakdown Request (`/buyer`):** Text, browser voice input (Web Speech API), or nameplate photo lookup → buyer confirms understood canonical part code → deterministic ranking (`45%` match quality, `25%` distance, `15%` supplier trust, `15%` freshness) + interactive OpenStreetMap/Leaflet cluster map.
- **Live Alerts & Atomic First-Yes-Wins (`/supplier` & `/buyer/requests/[id]`):** Realtime alert feed where the first supplier confirmation locks the request (`claim_request_alert` Postgres RPC) and expires competing alerts, with urgency-based radius escalation (`10 km -> 25 km`).
- **Impact & Association Demand Dashboard (`/dashboard`):** Tracks median time to match, match success rate, estimated downtime hours & ₹ saved, and high-frequency spare demand across Nagpur clusters.

## Architecture
- `src/domain/`: Pure TypeScript normalization, haversine distance, match classification (exact / verified substitute / fuzzy), deterministic ranking, and impact metrics (zero DB/network calls).
- `src/ai/`: Zod-validated schemas, Groq prompts & REST client, offline deterministic fallback when `GROQ_API_KEY` is unset, and evaluation runner (`src/ai/eval/run-eval.ts`).
- `src/server/`: Supabase SSR/server clients, repository (live Supabase Postgres + seeded demo fallback), and matching service.
- `supabase/migrations/0001_init.sql` & `supabase/seed/seed.sql`: `pg_trgm` indexes, RLS policies, realtime publication, and `claim_request_alert` atomic RPC.

## Honest Disclosures (Prototype Scope)
- **Simulated Data:** Seeded suppliers, stock counts, and historical requests across Hingna MIDC, Butibori MIDC, Kalmeshwar, and MIHAN are simulated for Round 1 demonstration.
- **Simulated Alerts & Rider:** WhatsApp alerts and rider dispatch are simulated and labelled; self-pickup is the default.
- **Downtime Cost Assumption:** Estimated ₹ saved uses a transparent configurable assumption (default `₹15,000/hr` vs `18h` traditional wait baseline).
- **Measured AI Evaluation Baseline (`pnpm exec tsx src/ai/eval/run-eval.ts`):** `100%` request field extraction (6 cases), `100%` catalog part-code normalization (8 rows), `88%` human-review flag precision.

## Local Setup & Verification
```bash
pnpm install
cp .env.example .env.local   # Add Supabase URL/keys and GROQ_API_KEY (optional in demo mode)
pnpm dev
```

Quality & test commands:
```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm knip
pnpm build
pnpm test:e2e
```
