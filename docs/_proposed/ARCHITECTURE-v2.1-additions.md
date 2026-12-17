# Proposed additions to `docs/portfolio/ARCHITECTURE.md` for V2.1

To be added as a new dated section. Existing text is not changed. Facts checked against `v1.2-development` at `94ad82e` on 15 Dec 2026. Diagrams: `docs/diagrams/03-evidence-pipeline.mmd`, `05-technical-architecture.mmd`, `06-recommendation-overclaim.mmd`.

## V2.1 front end (15 Dec 2026)

| Area | Files | Responsibility |
| --- | --- | --- |
| Report module app | `components/report/ReportView.tsx` | Tabs: Overview, AI visibility, Product discoverability, Audience, Competitors, Opportunities, Actions, Search and SEO (planned), History (planned), Method |
| 12-page report | `lib/report/pages.ts`, `components/report/ReportPages.tsx`, `ReportReader.tsx`, `ReportDocument.tsx` | Builds 12 pages from report data with numbered citations; reader with thumbnails and print |
| Evidence appendix | `components/report/AppendixPages.tsx` | Measures entries off-screen and places each whole on fixed A4 sheets; signals print readiness |
| Visuals | `lib/report/visuals.ts`, `components/report/visuals.tsx`, `NamedByAi.tsx` | Share of voice, opinion units, perceptual map, discoverability |
| Landing | `app/page.tsx`, `components/site/*` | Card swap, question explorer, image trail, mobile menu (portal) |
| My audits | `lib/history.ts`, `components/site/HistoryList.tsx`, `app/history` | Browser-local list; checks each id through the existing status route |
| Categories | `lib/categories.ts` | 12 categories; coverage fixed, written or custom; themes and examples |

## Data flow change in V2.1

Gemini-written question sets for the 7 "written" categories now receive the category's themes and example questions as style guidance (`lib/audit/stages/questions.ts`, `lib/audit/prompts.ts`). No extra call. The question cache key version moved to `2026-12-15`, so the first audit per written category after release writes a new set (one Gemini call, as before).

## Storage and retention (unchanged)

Reports 7 days (`CACHE_DAYS`, default 7); jobs 26 hours; question sets 30 days; counters as before. Owner decision 6 (15 Dec) retains 7 days.

## Print path

Download PDF calls `window.print()` after fonts and the appendix layout are ready. A one-click file download would need server-side rendering, a separate architecture decision (not approved).

## Security headers (VERIFIED on a local build, 15 Dec)

X-Content-Type-Options nosniff; X-Frame-Options DENY; Referrer-Policy strict-origin-when-cross-origin; Permissions-Policy without camera, microphone or geolocation; Content-Security-Policy in Report-Only mode.
