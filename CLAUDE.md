# Shelf Index

A free, no-sign-up brand audit. It sets what Gemini recommends against what real people say and what the brand's own site answers, with a source behind every finding. Next.js 16, React 19, Tailwind 4, Upstash Redis, Gemini free tier, Tavily, YouTube Data API, Vercel Hobby.

Adyasha Chakra is the product owner: she sets direction, reviews and approves. Claude implements. When a choice is a product, design or scope decision, present options with a recommendation and wait for her.

## Read on demand (do not load everything)

- `docs/README.md`: map of all documentation and evidence labels.
- `docs/specs/master-handover-brief-2026-12-14.md`: the full original brief. Part 3 is the provisional product specification.
- `docs/portfolio/PRODUCT_DECISION_LOG.md`: check before reopening any decision.
- `DEPLOY.md`: read before anything that touches a release.
- `docs/roadmap/roadmap-dependencies-and-risks.md`: priorities, gates and risks.

## Commands

- Node 26 is required (`.nvmrc`). Under Node 22, many tests report "cancelled". That means the wrong Node version, not real failures.
- Redis for tests: `redis-server --port 6399 --daemonize yes`
- All tests: `npm test`
- One test file: `npx tsx --tsconfig tests/tsconfig.json --test tests/<name>.test.ts`
- Type checks: `npx tsc --noEmit`, `npx tsc -p tests/tsconfig.json --noEmit`, `npx tsc -p tests/ui/tsconfig.check.json --noEmit`
- UI smoke test: `npx tsx --tsconfig tests/ui/tsconfig.json tests/ui/smoke.tsx /tmp/si-ui`
- Build: `npm run build`. Dev server: `npm run dev`.

## When work counts as done

- Run the tests, all three type checks, the smoke test and the build, and show the output.
- For UI changes, also look at the page in a browser at 1440 px and 390 px before saying it works.
- Name the commit any test result came from.

## Git and release (owner-approved rules)

- Branch from `v1.2-development` and open a PR into it. Never merge without Adyasha's explicit approval.
- Never push to `main` and never deploy to Production. Production is on hold pending her release approval.
- Leave PRs #12 to #15 alone unless asked.

## Hard limits

- **Cost:** $0 only. No paid services, dependencies or fallbacks, and never enable billing.
- **Settings:** do not change quotas, environment variables, API keys, Redis, Vercel or GitHub settings.
- **Live audits:** never run one without explicit approval, because each spends free Gemini and Tavily quota. Use the fixtures in `tests/`.
- **Secrets:** never read, print or ask for API keys, passwords or `.env` files.
- **Retention:** reports are kept 7 days. Do not change this.

## Approved and locked

- **Report and PDF:** the 12-page report and PDF are locked at `f7ded59`. Do not change them without approval. This covers `components/report/ReportPages.tsx`, `AppendixPages.tsx`, `ReportReader.tsx` and the print CSS in `app/globals.css`.
- **Design (V2.1):**
  - Palette: #1D1D1D, #FFFFFF, #FFCEEB, #F35627, with fine grain on the pink and orange.
  - Type: Inter Tight, self-hosted through `next/font/local`.
  - The approved prototype is the visual source of truth. No redesigns or new design directions.
- **Phase 2:** engine work is paused. That covers per-opinion attribution, a check per fix, fix dependencies and a written diagnosis.
- **Feature briefs:** F1 to F6 are approved for specification only (see `docs/reviews/2026-12-15-next-stage-deliverables.md`). Build one only when asked.

## Evidence rules (never break)

- Every finding and fix links to evidence from the same audit.
- Missing data is shown as unavailable, never as 0.
- Scores are never averaged into a composite.
- No recommendation claims a cause or a business result.
- Illustrative data is always labelled as illustrative.
- **Opinion classes:**
  - Positive, mixed and negative are counted.
  - Neutral (neither positive nor negative) is read but not counted.
  - Never rename or remap these classes.
- **Report format:** if the stored report shape changes, bump the report format and keep formats 2 to 11 readable.

## Writing (docs, UI copy, PR text)

- Use plain, human words and no em dashes; use hyphens or full stops.
- Spell "Adyasha Chakra" exactly. Credit line: "Product vision and direction: Adyasha Chakra. Implementation: AI-assisted (Claude), directed and reviewed by Adyasha Chakra."
- Label evidence as VERIFIED, DOCUMENTED, ESTIMATED or PROPOSED, and keep her decisions apart from your recommendations.
- Never rewrite historical records. Add dated entries instead.

## Gotchas

- **Preview:** it uses the Redis namespace `preview`. Gemini and Tavily counters are shared with Production.
- **Per-visitor limit:** 1 audit a day, resetting at midnight Pacific.
- **UI tests:** when components use new React or Next APIs, update the stubs in `tests/ui/stubs`.
- **The "Built by Adyasha Chakra" credit:** it must stay, because a test checks for it.

## How to work

- Decide technical details yourself. Only ask me about product, design, wording users see, or anything costing money or quota.
- Before every job, read docs/NORTH-STAR.md and make sure the job fits it. After every job, update its 'what's left' list.
- Use plan mode for anything that touches more than two files.
- Keep updates short.
- After two failed attempts at the same fix, stop and say what you know instead of guessing.
