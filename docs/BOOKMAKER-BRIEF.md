# Oddsense: bookmaker integration brief

**Product:** Oddsense (oddsense.app) is a slip analytics service for football bettors in Nigeria. A user pastes a booking code, we score every leg, and we cut the slip to a target odds level. We do not accept bets, hold stakes, pay winnings or act as a bookmaker.

**What we are asking for**
1. An affiliate partnership with a tracking link.
2. Permission and technical access to create booking codes through your API, or a documented integration for the same.
3. A technical contact who can whitelist our server IPs and confirm approved endpoints and rate limits.

**Why it helps you**
- Users arrive with a ready-made slip and a single click to book, which is a warmer referral than a banner.
- Our audience is already actively betting on accumulators and looking for a bookmaker to place them with.
- We send the customer to you, never the other way round. We do not display competitor offers as the destination.

**What the integration does**
- Read a shared slip by booking code (the same request your own site makes when a customer opens a shared slip).
- Read event, market and outcome ids for a chosen date.
- Create a new booking code from a set of selections.

**How we handle your systems**
- Server side only, with ordinary user agents and per-bookmaker concurrency limits.
- A circuit breaker, a feature flag to disable an adapter instantly, and 10 minute caching by code.
- No scraping of logged-in areas, no storage of credentials, no resale of your data.
- IP addresses stored only as salted hashes.
- We can run entirely against a sandbox or a test code if you prefer.

**Compliance posture**
- Mandatory 18+ gate before any analysis.
- No guarantees, no "sure odds" language, a copy linter that blocks such words.
- Joint win probability shown next to every odds figure, including when it is small.
- A public track record page, a methodology page, and responsible gambling links with cool off and self limits.
- Nigeria Data Protection Act 2023 practices: consent, export and deletion.

**Current status**
Live: slip import for three bookmakers, per-leg analysis, cut optimizer, code creation on two bookmakers. Roadmap: more bookmakers, settlement and tracking, official affiliate reporting.

**Contact:** [name], [role], [email], [phone]. Entity: [company], [country].
