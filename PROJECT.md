# Oddsense

> Read this file first. It describes the whole project and where work stopped.

## 1. Overview
Oddsense is a football betting slip analytics web app for Nigerian bettors. A user pastes a booking code from Sportybet, Bet9ja or BetKing. Oddsense fetches the legs, matches each game to a real fixture, estimates the true probability of every leg with a statistical model, and cuts the slip down to a target total odds using the legs most likely to win. It is an information and analytics service. It does not accept bets or handle money for betting.

Source documents: `PRD.md` and `BRANDING.md` from the Oddsense Build Pack (stored outside the project for now), plus `AGENT-CONFIG.md` (the owner's working rules).

## 2. Current Status
- Stage: Building
- Last updated: 18 December 2026
- Last completed step: Ratings synced for 3 more leagues (Conference League, Liga MX, J1 League), 19 leagues total. Admin operations page is live.
- Currently working on: nothing, waiting for the next direction. Dev server is running on http://localhost:3000.

## 3. Next Steps
1. M2 Bookmaker adapters and import (needs verified request shapes from the bookmaker sites).
2. M3 Football data and matching (needs the football data provider choice).
3. M4 Probability engine and backtest.

## 4. Tech Stack
| Part | Choice | Notes |
|------|--------|-------|
| Framework | Next.js 15 (App Router), TypeScript strict | One deployable, API under `/api/v1` |
| UI | Tailwind CSS v4, shadcn/ui, Lucide icons | Tokens from BRANDING.md |
| Database | PostgreSQL on Neon | `pg_trgm`, `pgcrypto` |
| ORM | Drizzle ORM plus drizzle-kit | Schema from PRD section 10 |
| Cache and jobs | Upstash Redis, Inngest | Import cache, rate limits, pipeline |
| Auth | Better Auth | Email, Google, optional phone OTP |
| Payments | Paystack | Webhooks are the source of truth |
| LLM | Anthropic Claude API behind `LlmClient` | Bounded adjustments only |
| Football data | API-Football (API-Sports) | Sportmonks as alternative |
| Tests | Vitest, Playwright | Engine coverage above 90% |
| Package manager | pnpm workspaces | |

## 5. Folder Structure
```
OddSense/
  .github/workflows/ci.yml   CI: install, typecheck, lint, test
  .opencode/                 agent and skill config (local)
  apps/
    web/                     Next.js 15 app
      app/                   layout, landing page, globals.css, fonts.ts
      app/(auth)/            signup, login, password reset, verify email
      app/app/               protected shell, home, settings
      app/age-gate/          18+ gate
      app/admin/             admin guard page
      app/api/               auth, health, v1 routes
      components/            logo mark, theme toggle, import box shell, sign out
      lib/                   auth, auth client, db, guest, session, env, utils
      scripts/seed-admin.ts  first admin
  packages/
    shared/                  enums and constants (bookmakers, verdicts, risk flags)
    engine/                  probability engine (stub, M4)
    bookmakers/              adapter interface (M2)
    football-data/           provider interface (M3)
    llm/                     LlmClient interface (M5)
    db/                      Drizzle schema (6 files), migrations, seed, client
  DECISIONS.md               choices per milestone
  PROJECT.md                 this file
  .env.example               env var names only
  pnpm-workspace.yaml
  tsconfig.base.json
```

## 6. Features
| Feature | Status (Not started / In progress / Done) | Where it lives |
|---------|------------------------------------------|----------------|
| Slip import (3 bookmakers) | Not started | M2 |
| Fixture matching | Not started | M3 |
| Probability engine | Not started | M4 |
| AI reasoning layer | Not started | M5 |
| Analysis pipeline and results UI | Not started | M6 |
| Cut optimizer | Not started | M7 |
| Billing and entitlements | Not started | M8 |
| Tracker and track record | Not started | M9 |
| Admin and compliance | Not started | M10 |

## 7. Database
Neon Postgres project created on 18 December 2026.
- Neon project: `Oddsense`, id `billowing-queen-48994163`, region `aws-eu-west-2` (London), Postgres 17.
- Default database: `neondb`. Connection string lives in `.env.local` (gitignored).
- Extensions enabled: `pg_trgm`, `pgcrypto`, `citext`.
- 44 tables migrated from `packages/db/migrations/0000_busy_tusk.sql` (Drizzle). Schema source: `packages/db/src/schema/` (auth, football, slips, tracking, billing, ops, enums).
- Seed data loaded by `pnpm --filter @oddsense/db seed`: 5 plans, 20 leagues (disabled until the provider is connected), model version `dc-2026.12.0`, bookmaker health rows and feature flags.
- Admin user created by `pnpm --filter @oddsense/web seed:admin` from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env.local`.

## 8. API / Routes
- `/api/auth/*`: Better Auth routes (sign up, sign in, sign out, verify email, password reset, session).
- `POST /api/v1/auth/guest`: creates a guest session and signed cookie.
- `POST /api/v1/auth/age-confirm`: sets the 18+ confirmation for a user or guest.
- `GET /api/v1/me`: profile, role, plan, entitlements and today's usage.
- `GET /api/health`: service status.
- Pages: `/`, `/signup`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `/age-gate`, `/app`, `/app/settings`, `/admin`, `/suspended`.

## 9. Environment Variables
Names only. Full list is in PRD section 6.4.
- `DATABASE_URL`: Postgres connection
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: Redis
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`: auth
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google sign in
- `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`: payments
- `ANTHROPIC_API_KEY`, `LLM_MODEL`: AI layer
- `FOOTBALL_API_KEY`, `FOOTBALL_API_BASE_URL`, `FOOTBALL_DAILY_BUDGET`: football data
- `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`: background jobs
- `RESEND_API_KEY`: email
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`: object storage
- `SENTRY_DSN`, `NEXT_PUBLIC_POSTHOG_KEY`: monitoring
- `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`: app identity
- `CRON_SECRET`, `IP_HASH_SALT`: cron and privacy

## 10. How to Run
Requires Node 20 or newer and pnpm (installed globally on this machine with `npm install -g pnpm`; corepack is not bundled with Node 26).

```
pnpm install
pnpm dev        # http://localhost:3000
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

Deployed on Vercel: project `oddsense`, production URL `https://oddsense-olive.vercel.app`.

Email is sent through Gmail SMTP (`SMTP_USER` and `SMTP_PASS`), with Resend as a fallback when `RESEND_API_KEY` is set.

## 11. Decisions
- 18 December 2026: Build in `C:\Users\DELL\Desktop\OddSense` (owner confirmed).
- 18 December 2026: Name is Oddsense (owner confirmed).
- 18 December 2026: Follow `AGENT-CONFIG.md` rules, which take priority over PRD wording when they conflict.

## 12. Open Questions
1. Owner needs to create accounts and keys for: Upstash, Inngest, Paystack, Anthropic, API-Football, Resend, Vercel (and optionally R2, Sentry, PostHog, Google OAuth).
2. Need one real (unexpired) booking code per bookmaker, plus 10 per bookmaker for the M2 contract fixtures, to verify the response shapes.
3. Exact start date and pace for the milestones.

## 13. Known Issues
- Bet9ja conversion only searches today's daily events bundle. Verified: even at LIMIT 5000 the bundle returns 615 events, all dated today (19 Dec 2026, max 22:30). The endpoint ignores date parameters, so games on other days cannot be found yet.
- Sportybet reports `displayTotalOdds` 1425.91 for WRBLUE, but multiplying the leg odds gives 1280.89. We store the computed product and keep the raw payload. Needs a decision later.
- Most bookmaker markets on real slips are enhanced or combination types (1UP, Early Goals, half-time, combos). They are marked unanalysable until the engine supports them.
- BetKing and Sportybet real slips mostly carry enhanced markets, so a big share of legs will be unanalysable at launch.
- Bet9ja codes expire at the first kickoff, so the 6665BRS fixture expires 18 Dec 2026 19:30 UTC.
- M2 acceptance wants 10 real codes per bookmaker. We have one each so far.
- Fixture matching is not built yet (M3), so every imported leg is unmatched.
- Automatic matching, provider sync and the manual match flow need a real API-Football key. Without it the endpoints return UPSTREAM_UNAVAILABLE.
- ESPN is the free provider. It has no head to head, injuries or pre-match odds yet, so those steps degrade to grade C or unanalysable.
- Automatic fixture matching on import is not wired yet, so imported legs still start unmatched.
- Import cache and rate limiting are in-memory until Upstash Redis is added.

## 14. Change Log

## 14. Change Log

### [22 December 2026] Bet9ja market baseline
- What changed: Added `bet9jaImplied`, which loads the full market for an event from Bet9ja's `GetEvent` (cached 5 minutes), de-vigs it with the power method, and returns the probability for the requested selection (1X2, Over/Under, BTTS, Double Chance, Draw No Bet). Analysis now stores that as `p_market` and blends it with the model for Bet9ja slips.
- Files touched: `packages/bookmakers/src/bet9ja/imply.ts`, `packages/bookmakers/src/index.ts`, `apps/web/lib/analysis.ts`.
- Verified: for a live event, 1X2 home/draw/away returned 0.6774 / 0.1751 / 0.1475 (summing to 1), Over 2.5 0.7008 and BTTS yes 0.6411. Typecheck and lint pass.
- Not done yet: Sportybet and BetKing market baselines, and no stored Bet9ja slip currently has a matched, supported leg to show the blend on screen.
- Approved by owner: yes

### [22 December 2026] Smarter matching backfill
- What changed: `espnSlugForLeague` now takes the country into account and refuses to treat a non-English "Premier League" as England's. The backfill fetches per date and league pair with 5 parallel workers, covers up to 14 dates and 12 leagues, and skips non-football legs. The import route passes the country too.
- Files touched: `packages/football-data/src/espn.ts`, `apps/web/scripts/rematch.ts`, `apps/web/app/api/v1/slips/import/route.ts`.
- Verified: a second backfill run matched 7 more of the remaining 24 legs, with no wrong-league matches. Typecheck passes.
- Not done yet: leagues with no static mapping (Jamaica, Uganda, Azerbaijan, Vietnam, Iran, Algeria and similar) still need a dynamic ESPN league lookup.
- Approved by owner: yes

### [22 December 2026] Matching backfill
- What changed: Added `apps/web/scripts/rematch.ts`, which re-runs fixture matching over stored upcoming unmatched legs using the current rules (aliases, 10 leagues, 7 dates, parallel date fetches) and updates the legs. Run over the database: 24 unmatched upcoming legs, 13 matched.
- Files touched: `apps/web/scripts/rematch.ts`.
- Verified: `matched 13 of 24`. Older legs whose kickoff has passed are left alone, which is correct.
- Approved by owner: yes

### [21 December 2026] Streaming analysis progress
- What changed: `POST /api/v1/slips/:id/analyze` now creates the analysis, returns 202 with the analysis id and stream URL, and runs the work in Next's `after()` so it continues after the response. The Analyse button subscribes to the SSE stream and shows a live progress bar with the current step, then navigates to the results on complete.
- Files touched: `apps/web/app/api/v1/slips/[id]/analyze/route.ts`, `apps/web/components/analyse-button.tsx`.
- Verified: a manual slip returned `{status: "queued", streamUrl: ...}`, and the stream delivered progress 10/30/50/75/100 plus `complete`. Typecheck and lint pass.
- Not done yet: the durable job runner (Inngest) is still deferred; `after()` is what keeps it alive on Vercel.
- Approved by owner: yes

### [21 December 2026] Merge slips
- What changed: Added `POST /api/v1/slips/merge` (2 to 5 owned slips, union by fixture, market and pick, keeping the higher odds and counting conflicts) and `/app/merge`, a picker that merges the chosen slips into a new slip. Shortcut added on the app home.
- Files touched: `apps/web/app/api/v1/slips/merge/route.ts`, `apps/web/components/merge-slips.tsx`, `apps/web/app/app/merge/page.tsx`, `apps/web/app/app/page.tsx`.
- Verified: merged two slips into a 5-leg slip (79.62 odds) and the slip page returned 200. Typecheck and lint pass.
- Approved by owner: yes

### [21 December 2026] Manual slip entry
- What changed: Added `/app/manual` with a builder that searches ESPN fixtures, lets the user pick a market and enter odds, then creates a manual slip. Added `POST /api/v1/slips/manual`, which upserts each chosen fixture, stores legs with manual match confidence and creates the slip. A "Build slip" shortcut sits on the app home.
- Files touched: `apps/web/app/api/v1/slips/manual/route.ts`, `apps/web/components/manual-builder.tsx`, `apps/web/app/app/manual/page.tsx`, `apps/web/app/app/page.tsx`.
- Verified: created a manual slip from Crystal Palace vs Arsenal and the slip page returned 200. Typecheck and lint pass.
- Approved by owner: yes

### [21 December 2026] Admin operations page
- What changed: Added `/admin/operations` with league enable and analysis mode controls, feature flag toggles, model version activation and the audit log. Backed by `PATCH /api/v1/admin/operations` (discriminated union per type, admin only, every change audited). Added a reusable `ActionButton` client component.
- Files touched: `apps/web/app/admin/operations/page.tsx`, `apps/web/app/api/v1/admin/operations/route.ts`, `apps/web/components/admin-actions.tsx`, `apps/web/app/admin/layout.tsx`.
- Verified: typecheck and lint pass.
- Approved by owner: yes

### [21 December 2026] BetKing enhanced 1X2 markets
- What changed: BetKing "1X2 - Half-Time UP", "1X2 - 1UP" and "1X2 - 2UP" now map to `HTUP:1X2:*`, `1UP:*` and `2UP:*`, so the simulation analyses them instead of dropping them.
- Files touched: `packages/bookmakers/src/betking/market-map{,.test}.ts`.
- Verified: new tests for the three enhanced markets. 20 bookmaker tests pass, typecheck and lint clean.
- Approved by owner: yes

### [21 December 2026] Security headers and PWA shell
- What changed: Added security headers (CSP, nosniff, frame deny, referrer policy, permissions policy, HSTS in production) in `next.config.ts`. Added a service worker with an offline shell and a production-only registration component.
- Files touched: `apps/web/next.config.ts`, `apps/web/public/sw.js`, `apps/web/components/service-worker.tsx`, `apps/web/app/layout.tsx`.
- Verified: typecheck and lint pass.
- Approved by owner: yes

### [21 December 2026] Matrix-based simulation and safe settlement
- What changed: The path simulation can now sample the final score from the Dixon-Coles scoreline matrix (so rho and the low-score correction are respected) before drawing goal times. Analysis passes the adjusted matrix in. Settlement for 1UP, 2UP, Half-Time UP and Early Goals now only returns what can be proven from the final score: a winner is WON for 1UP, a 2+ goal margin is WON for 2UP, half-time markets use the half-time score when present and fall back to the full-time 1X2, and Early Goals is VOID because goal times are unknown.
- Files touched: `packages/engine/src/{simulate,settle}.ts` and their tests, `apps/web/lib/analysis.ts`.
- Verified: 7 simulation tests and 11 settlement tests pass (64 engine tests total), typecheck and lint clean.
- Not done yet: real goal timelines would let Early Goals and 1UP settle exactly instead of VOID.
- Approved by owner: yes

### [21 December 2026] Goal-time simulation for enhanced markets
- What changed: Added `simulate.ts` to the engine. It samples goals as a Poisson process over 90 minutes with a seeded RNG, then evaluates path-dependent events: 1UP (team ever led), 2UP (led by 2), Half-Time UP (led at half time) and Early Goals (goals by minute versus a line). Sportybet 1UP, 2UP, Half-Time UP and Early Goals labels now map to those keys, and analysis derives them by simulation (20,000 runs, deterministic seed).
- Files touched: `packages/engine/src/{simulate,simulate.test,index}.ts`, `packages/bookmakers/src/sportybet/{market-map,market-map.test}.ts`, `apps/web/lib/analysis.ts`.
- Verified: 6 new simulation tests (determinism, 1UP above win chance, 2UP rarer than 1UP, ordered early-goal lines, path awareness). 62 engine tests and 19 bookmaker tests pass, typecheck and lint clean.
- Not done yet: settlement for path-dependent markets, since it needs the in-play history, and lower-score correlation is not simulated (rho ignored).
- Approved by owner: yes

### [21 December 2026] Team totals
- What changed: Bet9ja team-total labels like "FC Uta Arad Over/Under" now map to `TT:HOME:{line}:{side}` or `TT:AWAY:...` using the home and away team names as context. The adapter passes the team names from the event. Plain match Over/Under still maps as before.
- Files touched: `packages/bookmakers/src/bet9ja/{market-map,market-map.test,adapter}.ts`.
- Verified: new tests for home and away team totals. 18 bookmaker tests pass, typecheck and lint clean.
- Approved by owner: yes

### [21 December 2026] Combo markets
- What changed: The spec engine understands `COMBO:` keys by AND-ing two predicates. Bet9ja combo labels like "Double Chance & Over/Under 1.5" and "Double Chance + Goal/No Goal" now map to combo keys, with the line read from the pick, the market label or the specifier. Combo settlement was added (LOST if any part loses, WON if all win, otherwise PUSH). Analysis falls back to spec probabilities when the standard market derivation returns nothing.
- Files touched: `packages/engine/src/{specs,settle}.ts` and their tests, `packages/bookmakers/src/bet9ja/market-map{,.test}.ts`, `apps/web/lib/analysis.ts`.
- Verified: new tests for combo mapping, combo specs and combo settlement. 56 engine tests and 17 bookmaker tests pass, typecheck and lint clean.
- Approved by owner: yes

### [21 December 2026] Market inventory from real slips
- What changed: Added `apps/web/scripts/market-inventory.ts`, which groups stored slip legs by raw market label and shows how many are modelled. First run over 575 legs: 85 modelled, 32 distinct labels.
- Files touched: `apps/web/scripts/market-inventory.ts`.
- Findings: the biggest unmodelled groups are combo markets (Double Chance & Over/Under, 1X2 & Over/Under, Double Chance + BTTS), enhanced markets (1UP, 2UP, Half-Time UP, Early Goals) and team totals. Plain Over/Under, 1X2 and Double Chance are already modelled.
- Next: combos can be expressed as compound predicates in the spec engine; 1UP and Early Goals need goal-time simulation (step 4); team totals need the team name passed into the market map.
- Approved by owner: yes

### [21 December 2026] Declarative market spec engine
- What changed: Added `specs.ts` to the engine. A market is now a predicate over the final score, so new markets can be registered without new model code. Built-in parametric specs: odd/even goals, win margin, exact total goals, goal ranges, home and away clean sheets, team to score, both teams to score and exact scoreline. `deriveSpecProbability` sums the scoreline matrix over a spec, and `registerMarket` extends the set at runtime.
- Files touched: `packages/engine/src/{specs,specs.test}.ts`, `packages/engine/src/index.ts`.
- Verified: 7 new tests (partitions sum to 1, brute-force agreement for win margin, unknown specs return null, registered specs work). All 54 engine tests pass, lint clean.
- Approved by owner: yes

### [21 December 2026] Every leg gets a probability
- What changed: Legs whose market has no model now get the bookmaker's implied probability (1 / odds), a grade C, a verdict and a clearly labelled reason instead of verdict NA. Supported markets still use the full Dixon-Coles model. Finished games stay NA.
- Files touched: `apps/web/lib/analysis.ts`.
- Verified: a 4-leg public slip analysed with `{KEEP:0, MAYBE:0, CUT:4, NA:0}` and a 2.26% joint chance. Typecheck and lint pass.
- Approved by owner: yes

### [21 December 2026] Broader automatic matching
- What changed: Auto-matching now runs on every upcoming leg, not only supported markets, so unsupported legs still get their fixture attached and are only marked unanalysable for the maths. Leagues and dates were raised to 10 and 5, date fetches run in parallel, and auto-matches at 0.9 confidence or higher write pending team aliases for admin review.
- Files touched: `apps/web/app/api/v1/slips/import/route.ts`.
- Verified: a public Bet9ja slip auto-matched 3 of 4 legs exactly (previously only supported-market legs were considered). Typecheck and lint pass.
- Not done yet: leagues still come from a label map, so unknown leagues stay unmatched.
- Approved by owner: yes

### [20 December 2026] Brand pack, legal pages, responsible use, copy lint
- What changed: Integrated the Oddsense brand pack into `apps/web/public` (favicons, PWA and maskable icons, Apple touch icon, manifest, browserconfig, OG and Twitter cards, logo SVGs) and wired the metadata (icons, manifest, OG, Twitter, theme colour). Added `/legal/terms`, `/legal/privacy`, `/legal/responsible-use` with a shared legal layout, plus footer links. Added `PATCH /api/v1/me` (name, daily analysis limit) and `POST /api/v1/me/cooloff` (24, 72 or 168 hours, cannot be shortened), with a Responsible use panel on the settings page. Added the banned-phrase copy linter and a CI step.
- Files touched: `apps/web/public/*`, `apps/web/app/layout.tsx`, `apps/web/app/legal/*`, `apps/web/app/page.tsx`, `apps/web/app/app/settings/page.tsx`, `apps/web/app/api/v1/me/{route,cooloff/route}.ts`, `apps/web/components/responsible-tools.tsx`, `scripts/copy-lint.mjs`, `package.json`, `.github/workflows/ci.yml`.
- Verified: copy lint passes, typecheck and lint pass.
- Not done yet: legal copy still needs a lawyer's review, and the support contacts on the responsible use page are owner-supplied.
- Approved by owner: yes

### [19 December 2026] Fix cut frontier capped at a single leg
- What changed: The frontier's upper bound used the highest single-leg odds instead of the full slip product, so the slider never reached the whole slip, the default point picked one leg, and presets or modes above that cap did nothing. It now samples up to the full slip odds and clamps to the reachable weight bucket.
- Files touched: `packages/engine/src/{optimizer,optimizer.test}.ts`.
- Verified: new test confirms the frontier reaches the full slip. All 47 engine tests pass.
- Approved by owner: yes

### [19 December 2026] Odds based event matching and bookmaker brief
- What changed: Bet9ja group events are now matched without team names, using kickoff within 15 minutes plus the implied probability of the same market (best candidate must be within 0.12 and at least 0.04 clear of the next). Added `docs/BOOKMAKER-BRIEF.md`, a one-page integration brief for affiliate and API conversations.
- Files touched: `packages/bookmakers/src/bet9ja/adapter.ts`, `docs/BOOKMAKER-BRIEF.md`.
- Verified: WRBLUE converted to Bet9ja code 66DKZ6T with 10 legs (was 8). Typecheck, lint and all tests pass.
- Approved by owner: yes

### [18 December 2026] Sportybet target resolver
- What changed: The Sportybet adapter can resolve a leg at Sportybet. It reads the live/prematch events feed (5 minute cache), matches by teams and kickoff, maps the canonical market through the same market map used on import, and returns Sportybet's market and outcome ids with its own odds. The convert route uses it automatically.
- Files touched: `packages/bookmakers/src/sportybet/adapter.ts`.
- Verified: typecheck and lint pass. Live verification was not possible because the feed had no upcoming events at test time, only started ones.
- Not done yet: a date-aware Sportybet catalog, so conversion covers more than the current window.
- Approved by owner: yes

### [18 December 2026] Fix app pages crashing without a session
- What changed: Added `requireSession()` and switched every `/app` page from `getSession()` plus non-null assertions to it. Pages can render in parallel with the layout, so the previous code could read a null session and throw.
- Files touched: `apps/web/lib/session.ts` and 7 pages under `apps/web/app/app/`.
- Verified: logged-out `/app` now renders the login page with no error. Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Convert enhanced markets to their base market
- What changed: When a leg has no canonical market key, the Bet9ja resolver now falls back to the base market implied by the label (1X2, Double Chance, full-time Over/Under) and reports a warning for each such leg. Team-total and combo markets are still dropped.
- Files touched: `packages/bookmakers/src/{bet9ja/adapter,types}.ts`, `apps/web/app/api/v1/convert/route.ts`.
- Verified: WRBLUE converted to Bet9ja code 66BVVBZ with 8 legs (previously 4). Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Real code conversion to Bet9ja
- What changed: The Bet9ja adapter can now resolve legs at Bet9ja. It loads the daily events bundle (cached 5 minutes), matches each game by team names and kickoff, finds the equivalent selection key for 1X2, Double Chance, Over/Under, BTTS, Draw No Bet and half-time markets, and swaps in Bet9ja's own odds and selection ids. The convert route then creates a real Bet9ja code from the resolved legs and reports every dropped leg with a reason. The converting screen now uses a distinct merging-ticket animation (two halves sliding together) instead of the scan line.
- Files touched: `packages/bookmakers/src/{bet9ja/adapter,types}.ts`, `apps/web/app/api/v1/convert/route.ts`, `apps/web/components/{convert-box,merging-ticket}.tsx`.
- Verified: Sportybet WRBLUE converted to Bet9ja code 66BVC3M with 4 legs. Typecheck and lint pass.
- Not done yet: converting to Sportybet or BetKing, and more exotic Bet9ja market keys.
- Approved by owner: yes

### [18 December 2026] Converting animation
- What changed: Clicking Convert now shows the ticket scanning animation while the request runs, for at least 1.3 seconds.
- Files touched: `apps/web/components/convert-box.tsx`.
- Verified: typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Converter foundation
- What changed: Added `/convert` (public page, linked from the landing header) and `POST /api/v1/convert`. Guests are allowed after the 18+ confirmation. Same-bookmaker conversions return the original code. Cross-bookmaker conversions return a per-leg warning list and no code, because the target bookmaker's event search is not built yet.
- Files touched: `apps/web/app/convert/page.tsx`, `apps/web/components/convert-box.tsx`, `apps/web/app/api/v1/convert/route.ts`, `apps/web/app/page.tsx`.
- Verified: Sportybet to Sportybet returned WRBLUE with 29 legs. Sportybet to Bet9ja returned "Nothing was converted" with 29 leg warnings plus the phase note. Typecheck and lint pass.
- Not done yet: Phase B event search per bookmaker and Phase C more markets and bookmakers.
- Approved by owner: yes

### [18 December 2026] Export selector and text fallback
- What changed: The results screen now has bookmaker pills (Sportybet, Bet9ja, BetKing), a Get code button, and a Copy slip text button. Added `GET /api/v1/cuts/:id/text`, which returns the kept legs as formatted text with total odds and joint chance. BetKing code creation stays disabled with an explanation.
- Files touched: `apps/web/components/results-view.tsx`, `apps/web/app/api/v1/cuts/[id]/text/route.ts`.
- Verified: text export returned the kept leg (Carlisle United vs Aldershot Town FC, Home or Away, 1.11) with 90.09% chance. Typecheck and lint pass.
- Not done yet: converting a slip from one bookmaker to another bookmaker's code.
- Approved by owner: yes

### [18 December 2026] BetKing export capture attempt
- What changed: Added a Playwright capture script for the BetKing book flow (navigates to the sportsbook, adds a selection, clicks Book).
- Files touched: `scripts/capture-betking-export.mjs` (new).
- Verified: 54 requests captured, none to the bet API. BetKing did not create a code, probably because booking requires a signed-in betslip.
- Not done yet: BetKing export.
- Approved by owner: yes

### [18 December 2026] Bet9ja code export
- What changed: The Bet9ja adapter stores the full selection entry at import (event code, market code, names, kickoff, odds) and now implements `exportSlip`. It rebuilds the `BETSLIP` payload (`BETS` plus `EVS`) for the kept legs and posts it to `https://apigw.bet9ja.com/sportsbook/placebet/BookABetV2?source=mobile`. The new booking code is `data[0].RIS` in the response. The generic `/api/v1/cuts/:id/export` route works for it unchanged.
- Files touched: `packages/bookmakers/src/{bet9ja/adapter,http}.ts`, `packages/bookmakers/package.json`.
- Verified: through the adapter, public code 66BN9GK imported 2 legs and exported new code 66BPGKC. Typecheck, lint and 16 bookmaker tests pass.
- Not done yet: BetKing export.
- Approved by owner: yes

### [18 December 2026] Bet9ja export capture
- What changed: Pulled a public booking code from Bet9ja's tipster feed, loaded it in the betslip and captured the Book A Bet request.
- Files touched: `scripts/capture-bet9ja-export.mjs`.
- Verified: the request is `POST https://apigw.bet9ja.com/sportsbook/placebet/BookABetV2?source=mobile&v_cache_version=...` with `BETSLIP=<urlencoded JSON>&IS_PASSBET=0`. The JSON has `BETS` (stake, odds map, combinations) and `EVS` (per-selection event id, market, sid, league, kickoff, odds).
- Not done yet: the export adapter. Our Bet9ja import raw only stores `selectionKey`, `marketId` and `oddsCustomTransKey`, so we must store the full selection entry first.
- Approved by owner: yes

### [18 December 2026] Bet9ja export capture attempt
- What changed: Added a Playwright capture script for the Bet9ja Book Bet flow. Static bundle analysis showed the booking code is produced inside the place-bet flow (`BookingCodeFromPlacebet`), not a separate endpoint.
- Files touched: `scripts/capture-bet9ja-export.mjs` (new).
- Verified: the script loaded the site but could not click a live selection, so no place-bet request was captured. No adapter changes.
- Not done yet: Bet9ja export, BetKing export.
- Approved by owner: yes

### [18 December 2026] Sportybet code export
- What changed: Captured the live Sportybet share request with Playwright. It is `POST https://www.sportybet.com/api/ng/orders/share` with `{ selections: [{ eventId, marketId, specifier, outcomeId }] }`, returning `data.shareCode` and `data.shareURL`. Implemented `exportSlip` in the Sportybet adapter and `POST /api/v1/cuts/:id/export`, which checks ownership, loads the kept legs, calls the adapter, stores the exported code on the cut and returns the code, URL, bookmaker and expiry. Added an "Export new code" button to the results screen.
- Files touched: `packages/bookmakers/src/sportybet/adapter.ts`, `apps/web/app/api/v1/cuts/[id]/export/route.ts`, `apps/web/components/results-view.tsx`, `scripts/capture-sportybet-export.mjs` (new).
- Verified: a direct POST created code GHYMRB, then the API created code NHNSFX from cut 9f30d751 with expiry 20 Dec 2026. Typecheck and lint pass.
- Not done yet: Bet9ja and BetKing export (their share endpoints still need capturing).
- Approved by owner: yes

### [18 December 2026] Rest day adjustment
- What changed: For rated legs, the analysis computes each team's days since their last match from the cached ESPN results and applies the engine context rule (a team with under 3 rest days against an opponent with over 5 gets a 2% scoring penalty). The rest days are stored in the leg evidence.
- Files touched: `apps/web/lib/analysis.ts`.
- Verified: typecheck and lint pass.
- Not done yet: motivation, travel and altitude, which the free provider does not expose.
- Approved by owner: yes

### [18 December 2026] Head to head enrichment
- What changed: When a leg is matched and rated, the analysis fetches both teams' past results from ESPN (cached per analysis), finds their meetings, normalises home/away orientation, computes home wins, draws and away wins, and applies the engine's shrunk H2H adjustment to 1X2 before rescaling the scoreline matrix. The record is stored in the leg evidence. It is skipped when there are fewer than 3 meetings.
- Files touched: `apps/web/lib/analysis.ts`, `packages/football-data/src/provider.ts`.
- Verified: a fresh WRBLUE analysis ran, and the Aberdeen vs Celtic leg stored `h2h: null` because the current-season schedules have fewer than 3 meetings. Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Prediction log settlement and track record aggregation
- What changed: Analyses now write a `prediction_log` row for every analysable matched leg whose kickoff is in the future (model or market-implied probability, grade and verdict). The settlement cron settles those rows alongside tracked legs, sharing one provider call per fixture. Added `POST /api/v1/internal/cron/track-record`, which computes Brier, log loss, 10 bucket calibration and hit rate per verdict from settled predictions and upserts the day into `track_record_daily`, plus a GET for the latest.
- Files touched: `apps/web/lib/analysis.ts`, `apps/web/app/api/v1/internal/cron/{settle,track-record}/route.ts`.
- Verified: a new analysis wrote 1 prediction row. The track-record cron returned `{day: 2026-12-18, settled: 0}` and stored the row. Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Analysis history
- What changed: `GET /api/v1/analyses` (cursor paginated, owner only) and the `/app/history` page listing analyses with odds, chance, leg count and date, plus an app home shortcut.
- Files touched: `apps/web/app/api/v1/analyses/route.ts`, `apps/web/app/app/history/page.tsx`, `apps/web/app/app/page.tsx`.
- Verified: API returned 3 items, history page 200. Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Methodology page and cut API
- What changed: `/how-it-works` and `/api/v1/public/methodology` explain the method in plain language. `POST /api/v1/analyses/:id/cut` runs the optimizer on stored leg probabilities, stores a `cuts` row, records a CUT usage entry and returns the enriched result. `GET /api/v1/analyses/:id/cut?mode=` returns the frontier. The results screen now has per-leg Lock and Out toggles plus a Run cut button showing kept legs, odds, chance and lift.
- Files touched: `apps/web/app/how-it-works/page.tsx`, `apps/web/app/api/v1/public/methodology/route.ts`, `apps/web/app/api/v1/analyses/[id]/cut/route.ts`, `apps/web/components/results-view.tsx`.
- Verified: frontier returned 7 points and a cut to 2.0 odds kept 3 legs at 2.067 odds with 51.9% chance. Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] OG images, track record page, admin payments and jobs
- What changed: Share links now generate a 1200x630 Open Graph image with the brand mark, joint chance, total odds, leg count and disclaimer (`/api/v1/public/s/[slug]/og`, `next/og`, bundled Archivo Black font). Added the public `/track-record` page and `/api/v1/public/track-record` (honest empty state until predictions settle). Added read-only admin Payments and Jobs panels plus nav entries.
- Files touched: `apps/web/app/api/v1/public/s/[slug]/og/route.tsx`, `apps/web/app/s/[slug]/page.tsx`, `apps/web/app/api/v1/public/track-record/route.ts`, `apps/web/app/track-record/page.tsx`, `apps/web/app/admin/{payments,jobs}/page.tsx`, `apps/web/app/admin/layout.tsx`, `apps/web/assets/ArchivoBlack.ttf`.
- Verified: the OG route returned 200 `image/png` (37 KB) and the rendered card was checked by eye. `/track-record` renders. Typecheck, lint and all tests pass.
- Approved by owner: yes

### [18 December 2026] Tracked slip settlement
- What changed: Added `settleMarket` to the engine with push handling for whole lines, draw no bet and Asian handicaps (including quarter lines), half-time markets when a half-time score exists, and null for unsupported markets. Added the settlement cron route: it checks `CRON_SECRET`, groups pending tracked legs by fixture, fetches each result from the provider, settles legs and closes tracked slips as WON or LOST, and records a `job_runs` row.
- Files touched: `packages/engine/src/{settle,settle.test,index}.ts`, `apps/web/app/api/v1/internal/cron/settle/route.ts`, `.env.local` (CRON_SECRET, local only).
- Verified: 9 settlement unit tests. Live run: `{checked: 3, settled: 0, slips: 0}` and the job row was ok. Nothing settled yet because no tracked fixture has finished.
- Not done yet: `prediction_log` settlement, alerts, and a cron scheduler (Inngest or Vercel Cron).
- Approved by owner: yes

### [18 December 2026] Shares, tracker and admin screens
- What changed: Public share links for analyses (`POST /api/v1/analyses/:id/share`, `GET /api/v1/public/s/:slug`, the `/s/[slug]` page with redacted data). Tracker (`POST/GET /api/v1/tracked-slips`, detail and delete, `/app/tracker` list and detail pages, Track this slip button on results). Admin area with a guarded layout and audited APIs for overview counts, user search plus suspend/role changes, alias review and bookmaker enable/circuit reset, with four admin pages.
- Files touched: `apps/web/lib/admin.ts`, `apps/web/app/api/v1/{analyses/[id]/share,public/s/[slug],tracked-slips,tracked-slips/[id],admin/*}`, `apps/web/app/s/[slug]/page.tsx`, `apps/web/app/app/tracker/*`, `apps/web/app/admin/*`, `apps/web/components/{admin-actions,results-view}.tsx`, `apps/web/app/app/page.tsx`.
- Verified: share link created and public page returned 200, tracked slip saved with 3 legs and tracker page 200, all four admin pages 200, alias approved through the API. Typecheck and lint pass.
- Not done yet: tracked slip settlement, OG share images, payments and quota admin panels.
- Approved by owner: yes

### [18 December 2026] More market maps and SSE stream
- What changed: Draw No Bet mapped for Sportybet, BetKing and Bet9ja. Sportybet Asian handicap mapped when the specifier carries `hcp=`. Added `GET /api/v1/analyses/:id/stream` (SSE progress, heartbeat, complete and error events, 60 second cap, owner or guest check). Added tests for the new market mappings.
- Files touched: `packages/bookmakers/src/{sportybet,betking,bet9ja}/market-map{,.test}.ts`, `apps/web/app/api/v1/analyses/[id]/stream/route.ts`.
- Verified: typecheck, lint and all tests pass (37 engine, 16 bookmaker).
- Not done yet: the UI does not consume the stream yet, since analysis runs synchronously.
- Approved by owner: yes

### [18 December 2026] More leagues and half-time markets
- What changed: Synced ratings for esp.1, ita.1, ger.1, fra.1, ned.1 and por.1 (on top of eng.1 and sco.1). Sportybet first-half Over/Under now maps to `HT:OU:{line}:{side}`, and the engine derives it from the half-time matrix (`deriveHalfTimeMarket`). Added engine and bookmaker tests.
- Files touched: `packages/engine/src/{matrix,matrix.test}.ts`, `packages/bookmakers/src/sportybet/{market-map,market-map.test}.ts`, `apps/web/lib/analysis.ts`.
- Verified: 8 leagues with stored ratings. Typecheck, lint and all tests pass (37 engine, 13 bookmaker).
- Approved by owner: yes

### [18 December 2026] Automatic fixture matching on import
- What changed: After a slip is stored, the import route matches supported-market upcoming legs against ESPN fixtures for the same date. It maps bookmaker league labels to ESPN slugs, fetches each needed date once, loads approved team aliases, scores candidates with the matching algorithm and, on a hit, upserts the fixture, updates the leg (confidence, method, swapped flag, analysable) and returns the final leg state. Matching is best effort and never fails the import.
- Files touched: `packages/football-data/src/espn.ts` (league slug mapping), `apps/web/app/api/v1/slips/import/route.ts`.
- Verified: a real Sportybet slip matched 3 of 3 supported-market legs with exact confidence 1.0. Import took about 10 seconds.
- Not done yet: matching runs only for supported markets, and the extra provider calls make import slower than the 4 second target.
- Approved by owner: yes

### [18 December 2026] Team ratings from free ESPN results
- What changed: `EspnProvider` can list a league's teams and pull each team's finished matches. `apps/web/scripts/sync-ratings.ts` dedupes those matches, fits the Dixon-Coles model, upserts the league, teams and `team_ratings`. The analysis pipeline now builds the scoreline matrix from stored ratings when a leg is matched, derives the exact market probability and grades the data (A/B/C by matches used). Market-only implied price stays as the fallback.
- Files touched: `packages/football-data/src/espn.ts`, `apps/web/scripts/sync-ratings.ts`, `apps/web/lib/analysis.ts`, `apps/web/package.json`.
- Verified: synced eng.1 (150 matches) and sco.1 (105 matches). A matched Aberdeen vs Celtic leg analysed at p 0.7201, grade B, KEEP. Typecheck, lint and all tests pass.
- Not done yet: automatic matching on import, more leagues, and odds blending.
- Approved by owner: yes

### [18 December 2026] Compact Analyse button animation
- What changed: Removed the full-screen snip overlay and deleted `analysing-slip.tsx`. The Analyse button now changes to "Analysing" with the Lucide scissors rocking open and closed every 260ms, keeps a fixed minimum width so the layout does not jump, and navigates after at least 1.2 seconds.
- Files touched: `apps/web/components/analyse-button.tsx`, `apps/web/components/analysing-slip.tsx` (deleted).
- Verified: typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Quotas off and analysis animation
- What changed: Daily analysis and guest limits are only enforced when `ENFORCE_QUOTAS=true`. Usage is still written to the ledger. The Analyse button now shows a full-screen "snip" animation: a ticket with five leg rows, a dashed Sense Blue cut line with scissors moving down row by row, rows turning dashed and struck through, kept/cut counters and rotating messages. It stays visible for at least 1.5 seconds.
- Files touched: `apps/web/lib/flags.ts`, `apps/web/app/api/v1/slips/[id]/analyze/route.ts`, `apps/web/components/{analysing-slip,analyse-button}.tsx`, `.env.example`.
- Verified: an admin over the free limit analysed a slip (201). Typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] Sign in entry on the landing page
- What changed: The landing header now shows "Sign in" and "Get started" (or "Open app" when signed in), next to the theme toggle.
- Files touched: `apps/web/app/page.tsx`.
- Verified: page renders with both links, typecheck and lint pass.
- Approved by owner: yes

### [18 December 2026] M6 part 1: analysis pipeline and results screen
- What changed: `runAnalysis` loads a slip, derives per-leg probabilities, writes `leg_analyses` and progress events, and completes the analysis row with joint probability, total odds and expected legs lost. Without team ratings it uses the bookmaker's implied price (1 / odds) with grade C and a THIN_DATA flag, which the PRD allows as the market-implied fallback. Added `POST /api/v1/slips/:id/analyze` (ownership, age, cool off, daily quota, guest limit, 30 minute reuse) and `GET /api/v1/analyses/:id`. Added the results view with summary card, verdict chips, probability meters, grade badges and a live cut slider over precomputed frontiers for all three modes. The slip review page now has a working Analyse button.
- Files touched: `apps/web/lib/analysis.ts`, `apps/web/app/api/v1/slips/[id]/analyze/route.ts`, `apps/web/app/api/v1/analyses/[id]/route.ts`, `apps/web/app/app/analyses/[id]/page.tsx`, `apps/web/components/{results-view,verdict,analyse-button}.tsx`, `apps/web/app/app/slips/[id]/page.tsx`, `apps/web/package.json`.
- Verified: live analysis of a Sportybet slip produced 3 analysable legs, joint probability 0.4837 at 2.067 odds, and the results page returned 200. Typecheck, lint and all tests pass.
- Not done yet: SSE progress stream, Inngest durable pipeline, prediction logging, and real team ratings.
- Approved by owner: yes

### [18 December 2026] M3 part 2: free ESPN provider
- What changed: Added `EspnProvider` (no key) implementing the shared `FootballProvider` interface: fixtures by date across 9 default leagues, team search plus a 10-day scoreboard scan for upcoming games, and fixture lookup by `league:eventId`. The web provider factory now uses ESPN unless `FOOTBALL_API_KEY` is set. The fixture search and manual match endpoints therefore work without any paid service.
- Files touched: `packages/football-data/src/{espn,provider,index}.ts`, `packages/football-data/package.json`, `apps/web/lib/football.ts`, `apps/web/app/api/v1/fixtures/search/route.ts`, `apps/web/app/api/v1/slips/[id]/legs/[legId]/match/route.ts`.
- Verified: live search for Arsenal returned 2 upcoming fixtures. Manual match of a Sportybet leg stored the fixture, teams and alias and returned `matchMethod: manual`.
- Not done yet: automatic matching during import, league sync jobs, and admin alias review.
- Approved by owner: yes

### [18 December 2026] M7 part 1: cut optimizer
- What changed: `optimizeCut` in `packages/engine`: log-space knapsack with 0.005 weight buckets, immutable selection chains for reconstruction, optional leg-count dimension, locked and excluded legs, three cost modes, target ceiling, `maxPerLeague` repair, frontier sampling and the full `CutResult` contract. Edge cases: target above slip odds, no reachable subset, fewer legs than the minimum, finished and unanalysable legs.
- Files touched: `packages/engine/src/optimizer.ts`, `packages/engine/src/optimizer.test.ts`, `packages/engine/src/index.ts`.
- Verified: 8 optimizer tests pass (brute-force equality on 5 random 12-leg slips, ceiling, determinism, locks, count limits, target-above-slip, statuses, frontier). Total 36 engine tests.
- Not done yet: cut endpoints and the cut panel slider UI, which depend on M6 analyses.
- Approved by owner: yes

### [18 December 2026] M4 part 1: probability engine
- What changed: `packages/engine` now has the Dixon-Coles model (time-decayed weighted fit, L2 regularisation, rho grid search, zero-sum attacks), the scoreline matrix with the low-score correction, market derivations (1X2, DC, DNB, OU, BTTS, AH with quarter lines, EH, TT, HT, CS), matrix rescaling by iterative proportional fitting, form and context adjustments, shrunk H2H adjustments, power-method de-vigging, log-odds blending by grade, slip metrics and verdict thresholds. Added `scripts/backtest.ts`, which reads a football-data.co.uk CSV and prints Brier, log loss, RPS and a calibration table against the market baseline.
- Files touched: `packages/engine/src/{config,matrix,ratings,adjust,market,metrics,index}.ts` and 4 test files, `packages/engine/scripts/backtest.ts`, `packages/engine/package.json`.
- Verified: typecheck, lint and 28 engine tests pass.
- Not done yet: running the backtest on real data, persisting fitted ratings to `team_ratings`, and calibration maps after 1,000 settled legs.
- Approved by owner: yes

### [18 December 2026] M3 part 1: matching engine and provider adapter
- What changed: Team-name normalisation (diacritics, suffixes, expansions, youth/women/reserve markers kept apart), trigram and token-set similarity, and the fixture matching algorithm from PRD 9.4 (kickoff window, swapped teams, alias hits, confidence bands). API-Football provider adapter with fixtures, search, H2H, injuries and odds calls plus a daily call budget guard. Web: fixture search and manual match endpoints, fixture upsert helper, and a Fix match panel on the slip review page.
- Files touched: `packages/football-data/src/{normalise,match,provider,api-football,index}.ts` and tests, `apps/web/lib/{football,fixtures}.ts`, `apps/web/app/api/v1/fixtures/search/route.ts`, `apps/web/app/api/v1/slips/[id]/legs/[legId]/match/route.ts`, `apps/web/components/fix-match.tsx`, `apps/web/app/app/slips/[id]/page.tsx`.
- Verified: typecheck, lint and tests pass (11 new football-data tests).
- Not done yet: provider calls, league sync, automatic matching on import and admin alias review need a real API-Football key.
- Approved by owner: yes

### [18 December 2026] Scan only after 18+ confirmation
- What changed: The 18+ check now happens before the busy state starts, so clicking "Analyse my slip" without the checkbox shows only the error "Confirm the 18+ box first." and never the ticket animation.
- Files touched: `apps/web/components/slip-import.tsx`, `scripts/check-age-gate.mjs`.
- Verified: browser test shows 0 scan lines unchecked (error shown) and 1 scan line checked.
- Approved by owner: yes

### [18 December 2026] Scan line in brand blue
- What changed: The scan line and its glow now use Sense Blue (`var(--primary)`) instead of Volt.
- Files touched: `apps/web/components/scanning-ticket.tsx`, `apps/web/app/globals.css`.
- Approved by owner: yes

### [18 December 2026] Scan animation moved to JavaScript
- What changed: The scan line is now moved frame by frame with requestAnimationFrame instead of a CSS animation, so OS or browser reduced-motion settings cannot freeze it. Verified with reduced motion emulated: the line still travels 0 to 85 units in 1.2 seconds.
- Files touched: `apps/web/components/scanning-ticket.tsx`, `apps/web/app/globals.css`, `scripts/check-scan.mjs`.
- Approved by owner: yes

### [18 December 2026] Scan line made more visible
- What changed: Thicker Volt scan line with a soft glow and trail, 2.2s per direction, and the scanning panel now stays on screen for at least 1.6 seconds so a fast response cannot hide it.
- Files touched: `apps/web/components/scanning-ticket.tsx`, `apps/web/components/slip-import.tsx`, `apps/web/app/globals.css`.
- Verified: Playwright sampling shows the line moving (translateY 6 to 105 within 1.2s). Screenshots confirm it crosses the ticket.
- Approved by owner: yes

### [18 December 2026] Ticket scan animation, top to bottom and back
- What changed: The scanning animation is now a proper ticket silhouette (rounded outline with side notches, dashed tear line and stub) drawn in SVG. The Volt scan line sweeps from top to bottom, then back up on alternate cycles. Reduced motion still disables it.
- Files touched: `apps/web/components/scanning-ticket.tsx`, `apps/web/app/globals.css`.
- Approved by owner: yes

### [18 December 2026] M2 part 4: Bet9ja verified
- What changed: Captured the live Bet9ja mobile site with Playwright (headed Chromium, since headless is blocked) and found the coupon gateway. Bet9ja adapter implemented against `GET https://coupon.bet9ja.com/mobile/feapi/CouponAjax/GetBookABetCoupon?couponCode=...` with the required Referer and Origin headers. Parses `D.O` selections (event, league, odds, kickoff, market, pick). Error code 333 maps to `CODE_NOT_FOUND`. Market map rejects combo, half-time and enhanced markets. Saved a trimmed fixture and added unit tests.
- Files touched: `packages/bookmakers/src/bet9ja/*`, `packages/bookmakers/src/{http,registry}.ts`, `packages/bookmakers/src/pending.ts` (deleted), `packages/bookmakers/__fixtures__/bet9ja-6665brs.json`, `scripts/capture-bet9ja.mjs` (new), root `package.json` (Playwright dev dependency).
- Verified: import of 6665BRS stored 8 legs. 12 bookmaker unit tests pass.
- Approved by owner: yes

### [18 December 2026] M2 part 3: BetKing verified
- What changed: BetKing adapter implemented against `GET /api/sports/v1/bet/Booked/{code}/en`. Parses `BookedCoupon.Odds` (match, league, kickoff, market, pick, odd), maps plain 1X2, Double Chance, Over/Under and BTTS, and rejects half-time, enhanced (1UP/2UP) and combo markets. Status 405 maps to `CODE_EXPIRED`, a null coupon to `CODE_NOT_FOUND`. Saved a trimmed fixture and added unit tests.
- Files touched: `packages/bookmakers/src/betking/*`, `packages/bookmakers/src/{pending,registry}.ts`, `packages/bookmakers/__fixtures__/betking-412t5v.json`.
- Verified: import of 412T5V stored 6 legs. 8 bookmaker unit tests pass.
- Approved by owner: yes

### [18 December 2026] Scanning ticket animation
- What changed: Clicking "Analyse my slip" now shows a ticket with a sweeping Volt scan line and rotating loading messages while the import request runs. Respects reduced motion.
- Files touched: `apps/web/components/scanning-ticket.tsx` (new), `apps/web/components/slip-import.tsx`, `apps/web/app/globals.css`.
- Approved by owner: yes

### [18 December 2026] M2 part 2: Sportybet verified
- What changed: Parsed the real Sportybet response shape (`data.outcomes[]` with nested markets and outcomes, `deadline`, `displayTotalOdds`). Market mapping now handles plain 1X2, Double Chance, full-time Over/Under, team totals and BTTS, and rejects 1UP, Early Goals, half-time and combo markets. Saved a trimmed contract fixture from WRBLUE. Added unit tests for the market map.
- Files touched: `packages/bookmakers/src/sportybet/{adapter,market-map,market-map.test}.ts`, `packages/bookmakers/__fixtures__/sportybet-wrblue.json`.
- Verified: importing WRBLUE stored 29 legs with real teams, odds and kickoff times. 4 unit tests pass.
- Approved by owner: yes

### [18 December 2026] M2 part 1: adapters and import
- What changed: Bookmaker adapter framework (typed errors, host allowlist, circuit breaker, registry, canonical market helpers). Sportybet share endpoint fetch implemented. Bet9ja and BetKing adapters registered as unavailable until verified. Import API with validation, guest or user actor, age check, in-memory rate limit and cache, slip and leg persistence. Bookmaker status API. Slip list, detail, rename and delete APIs. Import UI on the landing page (guest result with blurred cut preview) and `/app/import`, plus a slip review page.
- Files touched: `packages/bookmakers/src/*`, `apps/web/lib/{actor,api,cache,rate-limit}.ts`, `apps/web/app/api/v1/{bookmakers,slips}/*`, `apps/web/components/{slip-import,import-box}.tsx`, `apps/web/app/app/{import,slips/[id]}/*`, `apps/web/next.config.ts`, `apps/web/package.json`.
- Verified: typecheck, lint and tests pass. Live: `/api/v1/bookmakers` 200, guest age confirm 204, import of an invalid code returns `CODE_NOT_FOUND` from Sportybet.
- Not done yet: leg parsing for Sportybet needs a real code, Bet9ja and BetKing endpoints need verification.
- Approved by owner: yes

### [18 December 2026] M1 database and auth
- What changed: Full Drizzle schema (44 tables) generated and migrated to Neon. Seed data loaded. Better Auth wired into the web app with email/password, email verification (console link until Resend exists), Google ready when keys are added, age gate, guest sessions, `/me`, protected app shell, settings page, admin guard and admin seed.
- Files touched: `packages/db/src/schema/*`, `packages/db/src/client.ts`, `packages/db/src/seed.ts`, `packages/db/drizzle.config.ts`, `packages/db/migrations/*`, `apps/web/lib/{auth,auth-client,db,guest,session,env}.ts`, `apps/web/app/(auth)/*`, `apps/web/app/app/*`, `apps/web/app/age-gate/*`, `apps/web/app/admin/page.tsx`, `apps/web/app/suspended/page.tsx`, `apps/web/app/api/*`, `apps/web/scripts/seed-admin.ts`, `.env.example`, `.env.local` (local only).
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass. Admin sign-in and `/api/v1/me` return 200. Guest creation and age confirmation return 204.
- Approved by owner: yes

### [18 December 2026] M0 scaffold files
- What changed: Created the pnpm monorepo, Next.js 15 web app shell (landing page, dark and light theme, design tokens from BRANDING.md, fonts, health endpoint, env validation), the six workspace packages as stubs, CI workflow, `.env.example`, `.npmrc`, `.gitignore`, `tsconfig.base.json` and `DECISIONS.md`.
- Files touched: see folder structure above.
- Approved by owner: yes

### [18 December 2026] M0 verified
- What changed: Installed pnpm globally (corepack is not available in Node 26), ran `pnpm install`, and confirmed typecheck, lint, tests, production build and the dev server all pass. Landing page and `/api/health` return 200.
- Files touched: `package.json` (added pnpm.onlyBuiltDependencies for esbuild), `pnpm-lock.yaml` (generated).
- Approved by owner: yes

### [18 December 2026] Neon project created
- What changed: Created Neon Postgres project `Oddsense` (id `billowing-queen-48994163`, region aws-eu-west-2, Postgres 17).
- Files touched: `PROJECT.md`
- Approved by owner: yes

### [18 December 2026] Project initialised
- What changed: Created `PROJECT.md` after reading the build pack.
- Files touched: `PROJECT.md`
- Approved by owner: yes
