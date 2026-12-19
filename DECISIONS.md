# Decisions

Newest first. One entry per milestone or notable choice.

## 19 December 2026 - Name-free Bet9ja matching
- Bet9ja's group endpoint has future events but no team names. Instead of names, a group event is matched by kickoff time (within 15 minutes) and price similarity for the same market key.
- A candidate is accepted only if its implied probability is within 0.12 of the source leg and at least 0.04 better than the runner-up. Otherwise the leg is dropped with a warning.
- This is riskier than name matching, so the thresholds are deliberately strict. League mapping still comes from today's bundle.

## 18 December 2026 - Export investigation
- Sportybet export endpoint verified: `POST https://www.sportybet.com/api/ng/orders/share` with `{ selections: [{ eventId, marketId, specifier, outcomeId }] }` returns `{ data: { shareCode, shareURL } }`. This is the same endpoint that loads a shared slip with GET `.../orders/share/{code}`.
- Bet9ja export endpoint verified: `POST https://apigw.bet9ja.com/sportsbook/placebet/BookABetV2?source=mobile` with `BETSLIP=<urlencoded JSON>&IS_PASSBET=0`. The new code is `data[0].RIS`.
- Our stored `raw` per leg keeps the selection ids both exports need. Bet9ja now stores the full selection entry.
- BetKing export endpoint is not investigated yet.

## 18 December 2026 - OG images
- Share images use `next/og` on the Node runtime with a bundled static TTF (Archivo Black). The variable Bricolage font failed to render in Satori.
- The image is generated from the same share row as the page, so it never shows data the page hides.

## 18 December 2026 - Settlement
- Settlement uses the canonical market key from the leg and the final score from ESPN. Unsupported markets return null and stay pending.
- Quarter-line Asian handicaps are settled as two half stakes.
- The cron route is protected by `CRON_SECRET` and writes a `job_runs` row for every run.
- Tracked slips become WON when every leg is WON, PUSH or VOID, otherwise LOST.

## 18 December 2026 - Shares, tracker, admin
- Shares are public and redacted: no user data, no booking code. The slug is 8 random base62 characters.
- Tracker saves the model probability at save time so later results can be compared against it.
- Admin pages live under `/admin` behind a server-side role check. Every admin mutation writes an `audit_log` row.
- Admin mutations use small client buttons that call the JSON API and refresh the page.

## 18 December 2026 - Half-time markets
- Half-time markets are stored with an `HT:` prefix, for example `HT:OU:2.5:UNDER`, and derived from a half-time matrix at 45% of the full match goal rate (configurable).
- Only plain first-half Over/Under is mapped so far. Enhanced half-time markets (1UP, combos) stay unanalysable.

## 18 December 2026 - Auto matching
- Auto matching runs during import only for legs with a supported market and an upcoming kickoff. Other legs keep their bookmaker market and wait for a market map.
- Provider fixtures are fetched once per kickoff date per import, not once per leg.
- Only the leagues present on the slip are fetched, mapped from bookmaker league labels to ESPN slugs (for example Premiership to sco.1, National League to eng.5).
- Matching never blocks an import. Failures are logged and the legs stay unmatched for manual fixing.

## 18 December 2026 - Ratings sync
- ESPN is the free source for historical results. One league is synced by running `pnpm --filter @oddsense/web sync:ratings <slug>` (for example `eng.1`, `sco.1`).
- Ratings are fitted with the engine's Dixon-Coles implementation and stored per league, team and model version.
- Team provider ids from ESPN are used as `teams.provider_id`, so later syncs update the same rows.
- The analysis grades a leg A at 25+ matches per team, B at 12+, C below that (PRD 7.7). Without provider odds the top grade is B in practice.

## 18 December 2026 - Testing quotas
- Quotas are not enforced during testing. `ENFORCE_QUOTAS=true` turns them back on without code changes.
- Usage is still recorded in `usage_ledger` while quotas are off, so limits can be tested later with real history.

## 18 December 2026 - M6 choices
- The pipeline runs synchronously inside the request until Inngest is added. It is wrapped in one function, so moving it to a job is a small change.
- Without team ratings or provider odds, the market probability is the bookmaker's own implied price (1 / odds), grade C. This is the PRD's market-implied fallback, and the UI says the margin is included.
- Frontiers for all three modes are computed on the server when the results page renders, so the slider needs no round trip.
- Unsupported markets and finished games get verdict NA and are left out of the joint probability.
- If no leg is analysable the joint probability is stored as 0, not 1.

## 18 December 2026 - M3 provider choice
- Free provider: ESPN public endpoints (no key) as the default. football-data.co.uk CSVs will supply history and odds for the backtest.
- API-Football stays supported behind the same interface but is only used when `FOOTBALL_API_KEY` is set. The owner does not want paid services.
- ESPN needs a browser User-Agent header, otherwise it returns 403.
- ESPN fixtures are addressed as `leagueSlug:eventId` so a fixture can be fetched without a separate league lookup.
- ESPN has no H2H, injuries or pre-match odds yet. Those calls raise `UNAVAILABLE` rather than returning fake data.

## 18 December 2026 - M7 choices
- The optimizer keeps immutable selection chains instead of parent pointers, so reconstruction stays correct when the DP table is overwritten.
- Weight buckets are 0.005 in log space. Exact odds are recomputed after reconstruction, and the next feasible bucket is used if rounding falls under the target.
- The leg-count dimension is only allocated when `minLegs` or `maxLegs` is set.
- `maxPerLeague` drops the weakest extra legs and re-solves once.

## 18 December 2026 - M4 choices
- Fitting uses averaged gradients per iteration, because the raw summed gradient at learning rate 0.05 diverged on synthetic data.
- Attack ratings are recentred to sum to zero after every iteration, moving the mean into `mu` so lambdas do not change.
- The rho parameter is picked by a 0.01 grid search over [-0.2, 0.2] after the gradient steps.
- The backtest harness takes a CSV path as an argument and compares the model with the de-vigged B365 market.

## 18 December 2026 - M3 choices
- Matching is a pure function over candidate fixtures, so it can be unit tested without the provider.
- Youth, women and reserve markers must match exactly before names are compared.
- The API-Football adapter reads `FOOTBALL_API_KEY`, `FOOTBALL_API_BASE_URL` and `FOOTBALL_DAILY_BUDGET`, and refuses calls once the daily budget is used.
- Manual match upserts the provider league, teams and fixture into our tables, then writes a pending team alias for admin review.

## 18 December 2026 - M2 choices
- Playwright (dev dependency, headed Chromium) is used only to capture bookmaker network traffic. Headless Chromium is blocked by Bet9ja.
- Bet9ja coupon API: `https://coupon.bet9ja.com/mobile/feapi/CouponAjax/GetBookABetCoupon`, with Referer and Origin set to sports.bet9ja.com.
- BetKing coupon API: `https://www.betking.com/api/sports/v1/bet/Booked/{code}/en`.- Import cache and rate limit use in-memory stores for now (a `Map`), behind small helpers, so Upstash Redis can replace them later without touching routes.
- Sportybet is the only adapter with a live endpoint. Bet9ja and BetKing are registered as unavailable until their real request shapes are verified with owner-supplied codes.
- The Sportybet normaliser refuses unknown response shapes with `UPSTREAM_CHANGED` instead of guessing field names.
- Guest import is allowed after the 18+ confirmation; guest results show the cut preview blurred with a signup prompt.

## 18 December 2026 - M1 choices
- Auth: Better Auth with the Drizzle adapter. Its tables are plural (`users`, `accounts`, `sessions`, `verifications`) with the PRD's fields kept as extra columns where needed. The PRD allows equivalent names per library version.
- User ids are UUIDs (Better Auth `generateId` overridden to `randomUUID`).
- Email verification is on. Until Resend exists, the verification link is printed to the dev console.
- Google sign in is wired but only enabled when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` exist.
- The 18+ gate is authoritative after login: `/app` redirects to `/age-gate` until `age_confirmed_at` is set. The signup checkbox is only an early prompt.
- Bookmaker/league provider ids are seeded as `pending:<slug>` and every league is disabled until API-Football is connected and the real ids are verified.
- Admin bootstrap is a script (`apps/web/scripts/seed-admin.ts`) instead of a hardcoded user.

## 18 December 2026 - M0 choices
- Package manager: pnpm workspaces (PRD 6.1).
- Framework: Next.js 15 App Router, TypeScript strict.
- Styling: Tailwind CSS v4 with the tokens from `BRANDING.md`. The branding doc wins over any generic design suggestion.
- Theme: dark by default, light supported, toggle stored in a cookie.
- Health endpoint reports each service as `not_configured` until its milestone wires it.
- External services are deferred until a milestone truly needs them. Neon Postgres was created early; Redis, Inngest, Paystack, Anthropic, API-Football, Resend and Vercel wait.

## 18 December 2026 - Project start
- Build pack read: `PRD.md`, `BRANDING.md`, `AGENT-CONFIG.md`.
- Working directory: `C:\Users\DELL\Desktop\OddSense`.
- Name Oddsense confirmed by the owner.
- Conflicts between the PRD and `AGENT-CONFIG.md` resolve in favour of `AGENT-CONFIG.md` (ask first, no unapproved changes).
