<p align="center">
  <img src="public/brand/spindlegrid-logo.png" alt="SpindleGrid Logo" height="64" />
</p>

<h3 align="center">Hyperlocal Spare-Part Dispatch for Vidarbha Industry</h3>

<p align="center">
  Built for <strong>Junction 2027 (Advantage Vidarbha)</strong> — Problem Statement 2: <em>The Missing Spare Part</em>
</p>

<p align="center">
  <a href="https://advantage-vidarbha-byzn.vercel.app/"><strong>Live Demo (Vercel)</strong></a> ·
  <a href="https://github.com/KartikRaut09/AdvantageVidarbha"><strong>GitHub Repository</strong></a> ·
  <a href="#core-flow"><strong>How It Works</strong></a> ·
  <a href="#local-setup"><strong>Local Setup</strong></a>
</p>

---

> **Core Principle:** *AI reads and suggests. Code matches. Humans confirm.*

When a factory production line stops because of one missing bearing, sensor, belt, valve, or seal, every hour costs money. **SpindleGrid** turns a 30-second breakdown request into ranked nearby matches across **Hingna MIDC, Butibori MIDC, Kalmeshwar, and MIHAN**, alerts the closest suppliers, and locks the first *"I Have It"* confirmation atomically.

## Live Deployment

- **Production App:** https://advantage-vidarbha-byzn.vercel.app/
- **Key Journeys:**
  - `/` — Overview & live match preview
  - `/supplier/onboard` — **Hero Moment:** handwritten stock register photo → confidence-reviewed inventory
  - `/buyer` — 30-second breakdown post, voice/nameplate lookup, deterministic ranking & Nagpur cluster map
  - `/supplier` — Live alert feed with one-tap *"I Have It — Confirm"* & stock freshness confirmation
  - `/dashboard` — Median time to match, match success rate, downtime ₹ saved & association demand heatmap
  - `/login` — Google sign-in & work email verification flow

## Core Flow

1. **Request (30s):** Maintenance engineer types, speaks (Web Speech API), or snaps a nameplate photo (`/buyer`).
2. **Understand:** Groq LLM (`openai/gpt-oss-20b`) extracts canonical part code, category, quantity, urgency, and cluster into a Zod schema. The engineer confirms before dispatch.
3. **Hero Onboarding:** Small factories and dealers upload photos of handwritten paper stock registers, WhatsApp lists, or CSVs (`/supplier/onboard`). Groq Vision (`qwen/qwen3.8-27b`) digitizes rows and highlights uncertain items (`confidence < 0.80`) in amber for mandatory human review, with per-item cluster opt-in sharing.
4. **Deterministic Match & Rank:** Pure TypeScript domain logic (`src/domain/`) scores exact matches, verified substitutes (with *"Verify before installing"* safety caveats), and fuzzy matches:
   - **45%** Match Quality (`exact = 100`, `substitute = 70`, `fuzzy = 40–60`)
   - **25%** Distance (Haversine decay across urgency radius)
   - **15%** Supplier Trust Score
   - **15%** Stock Freshness (`last_confirmed_at` decay)
5. **Atomic First-Yes-Wins:** Nearby suppliers receive live alerts via Supabase Realtime (`/supplier`). The first *"I Have It — Confirm"* triggers the `claim_request_alert` Postgres RPC row lock and expires competing alerts.
6. **Resolve & Measure:** Closing the request logs time-to-match and estimated downtime hours & ₹ saved on `/dashboard`.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, React 19) |
| Language & Validation | TypeScript (strict), Zod |
| UI & Motion | Tailwind CSS, Framer Motion, React Bits, Lucide Icons |
| Maps & Charts | Leaflet + OpenStreetMap, Recharts |
| Database & Realtime | Supabase (Postgres, `pg_trgm`, Row-Level Security, Realtime, Atomic RPC) |
| AI Inference | Groq (`openai/gpt-oss-20b` text, `qwen/qwen3.8-27b` vision) + deterministic demo fallback |
| Quality & Testing | ESLint, Prettier, Knip, Vitest, Playwright (Desktop + 390px Mobile) |
| Hosting | Vercel |

## Architecture

```text
src/
  app/          Next.js App Router pages & Zod-validated API routes
  components/   Feature UI, React Bits text/counters, Leaflet map, SpindleLoader
  domain/       Pure TypeScript logic: normalize, distance, match, rank, metrics
  ai/           Groq REST client, prompts, Zod schemas, deterministic fallback & eval
  server/       Supabase SSR/server clients, repository with demo fallback, matching service
  config/       Named constants (ranking weights, urgency radii, cluster coords) & env schema
supabase/
  migrations/   0001_init.sql (pg_trgm, RLS policies, claim_request_alert RPC, Realtime)
  seed/         seed.sql & demo fixtures across Hingna, Butibori, Kalmeshwar, MIHAN
tests/
  unit/         Vitest domain, seed, AI schema, and atomic-claim tests
  e2e/          Playwright desktop & 390px mobile end-to-end suite
```

## Measured AI Evaluation & Honest Disclosures

- **Simulated Cluster Data:** Seeded suppliers, inventory counts, and baseline requests across Hingna MIDC, Butibori MIDC, Kalmeshwar, and MIHAN are simulated for Round 1 prototype demonstration and labelled in the UI.
- **Simulated Alerts & Rider:** WhatsApp notifications and rider dispatch are simulated and labelled; self-pickup is the default fulfilment mode.
- **Downtime Cost Assumption:** ₹ savings use an explicit configurable assumption (default `₹15,000/hr` vs an `18h` traditional sourcing baseline).
- **Measured Deterministic Baseline (`pnpm exec tsx src/ai/eval/run-eval.ts`):**
  - Request parsing field accuracy: **100%** (6 cases)
  - Catalog part-code normalization: **100%** (8 rows)
  - Human-review flag precision: **88%**

## Rollout Strategy (Start Small, Scale Across Vidarbha)

1. **Cluster Pilot:** Start with ~10 factories and ~5 local dealers in **Hingna MIDC**, onboarded via mobile photos of existing paper stock registers.
2. **MIDC Belt Expansion:** Expand across **Butibori MIDC** and **Kalmeshwar** alongside local industry associations for supplier verification.
3. **MIHAN & Shared Critical Spares:** Use the **Cluster Demand Heatmap** (`/dashboard`) to guide shared critical-spare buffer inventory across Vidarbha.

## Local Setup

```bash
pnpm install
cp .env.example .env.local   # Add Supabase URL/keys and GROQ_API_KEY
pnpm dev
```

Apply [0001_init.sql](supabase/migrations/0001_init.sql) and [seed.sql](supabase/seed/seed.sql) in the Supabase SQL Editor for live Postgres persistence and Realtime sync.

### Verification Commands

```bash
pnpm lint        # ESLint (--max-warnings=0)
pnpm typecheck   # TypeScript strict check
pnpm test        # Vitest unit tests (17 tests)
pnpm knip        # Dead-code & unused-export check
pnpm build       # Production Next.js build
pnpm test:e2e    # Playwright Desktop + 390px Mobile E2E suite
```
