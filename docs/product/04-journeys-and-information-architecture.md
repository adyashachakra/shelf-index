# User journeys and information architecture

Revision 1, 15 Dec 2026. Describes the V2.1 development build (`v1.2-development` at `94ad82e`). Production (`main` at `2e89df6`) still serves V1.1. Diagram: `docs/diagrams/02-user-journey.mmd`.

## Primary journey (implemented)

1. Home: hero, card walk-through of one illustrative audit, module rows, category question explorer.
2. Start an audit: brand name and one of 12 categories, with a coverage note (curated or Gemini-written questions).
3. Check before starting: nothing is spent until "Start audit".
4. Quota check: if today's free audits are used, a message points to the example report.
5. Cache check: a brand audited in the last 7 days opens instantly.
6. Progress: stage-by-stage notes; an unidentifiable brand stops early.
7. Report modules: Overview, AI visibility, Product discoverability, Audience, Competitors, Opportunities, Actions, Search and SEO (planned), History (planned), Method.
8. 12-page report and evidence appendix; Download PDF opens the browser's print dialog.
9. My audits: this browser's list; expired after 7 days.

Live verification: steps 1 to 4 and 9 seen in a browser on 15 Dec; steps 5 to 8 verified on V1.2 data (13 Dec) and the example report only. A live V2.1 audit has not been run.

## Navigation (approved V2.1)

Product, Method, Sample report, My audits, Run an audit. Mobile: full-screen opaque menu with the same items plus Privacy and data.

## Proposed additions (PROPOSED, not approved)

| Area | Pages | Where |
| --- | --- | --- |
| Learn | How it works (methodology per score, data sources); Reading a report (legend, glossary, acting on fixes); Limitations and coverage | Public site; "Method" points here |
| Audit experience | Score legend on every score; F1 to F6 additions inside existing modules | Report |

No visual-language change is proposed.
