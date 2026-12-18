# Decisions

Newest first. One entry per milestone or notable choice.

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
