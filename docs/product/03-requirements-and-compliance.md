# Product requirements and specification compliance

Revision 1, 15 Dec 2026. Baseline: Part 3 of the master handover brief of 14 Dec 2026, adopted as the provisional specification by Adyasha Chakra on 15 Dec 2026. The original "Final implementation specification: integrated V1.5 / V2 product build" was searched for in all 25 repository branches, project docs, uploads, artifacts and Gmail (14 and 15 Dec) and was not recovered.

## Functional requirements (current scope)

| ID | Requirement | Status at `94ad82e` |
| --- | --- | --- |
| FR-1 | Accept a brand and a category, show a review step before any quota is spent | Implemented, tested |
| FR-2 | Ask Gemini 8 shopper questions without naming the brand; curated sets for 5 categories, Gemini-written sets for 7 | Implemented; written-set category hints not live-verified |
| FR-3 | Score AI recommendation visibility with confidence and counted-question detail | Implemented, live-verified on V1.2 |
| FR-4 | Collect and label public opinion (reviews, Reddit via web search, YouTube) into positive, mixed, negative; neutral read but not counted | Implemented, live-verified on V1.2 |
| FR-5 | Check the brand's own pages against buyer questions with verified quotes | Implemented, live-verified on V1.2 |
| FR-6 | Compare top 3 rivals on visibility and sentiment, disclosing the lighter rival sample | Implemented |
| FR-7 | Check Gemini's claims against sources; report the AI-versus-people disconnect | Implemented |
| FR-8 | Produce fixes that cite evidence and pass the overclaim screen | Implemented |
| FR-9 | Present results as modules and as a 12-page report with an evidence appendix and printable PDF | Implemented; not verified on live data |
| FR-10 | Keep reports 7 days; list audits from this browser with available, in progress, stopped and expired states | Implemented; available state not live-verified |
| FR-11 | Stop at quota limits and explain, without paid fallback | Implemented, seen live 15 Dec |

## Non-functional requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-1 | $0 operation on free tiers | Owner-verified 15 Dec (account states) |
| NFR-2 | API keys server-side only; no secrets logged | DOCUMENTED (DEPLOY.md step 8) |
| NFR-3 | Visitor identifiers keyed and hashed, no raw IP stored | Implemented (V1.2 B2) |
| NFR-4 | Security headers; CSP in Report-Only | VERIFIED 15 Dec on a local build |
| NFR-5 | WCAG 2.1 AA | Not met: 3 serious issue types found 15 Dec (see release readiness) |
| NFR-6 | Reports from formats 2 to 11 remain readable | Tested |
| NFR-7 | Any URL fetching is SSRF-safe and tested | Fetcher in PR #13, unmerged |

## User stories with acceptance criteria (current release)

1. As a marketer, I can start an audit without an account and see what it will cost before it starts. Accept: review step shown; no quota reserved until "Start audit".
2. As a marketer, I can see why each score is what it is. Accept: every score shows its sample and confidence, or "insufficient data" with a reason.
3. As a strategist, I can trace any finding to its source. Accept: every finding and fix links to at least one evidence item from the same audit.
4. As a consultant, I can share a printable report. Accept: the 12-page reader prints to A4 with each sheet framed and no entry split across sheets.
5. As a returning user, I can reopen a report within 7 days on the same browser. Accept: My audits lists it as available; after 7 days it shows the expired state.

## Constraints

$0, free tiers only; 2 new audits a day site-wide and 1 per visitor; 7-day retention (owner decision 6); Gemini 3.x search grounding unavailable on the free tier (VERIFIED 15 Dec on Google's pricing page); no live audits without approval.

## Out of scope for the current release

SEO and Search Console, the product-page commerce module, other AI engines and manual observations, MCP (deferred, owner decision 3); repeated runs (deferred, owner decision 5); Phase 2 evidence work (paused); accounts and server-side history; one-click server-side PDF.

## Compliance matrix

23 requirements from Part 3: 5 complete and verified, 2 implemented but not fully verified, 10 partially implemented, 6 not implemented (5 of them deferred by owner decision 3). Row-by-row table: `docs/reviews/2026-12-15-next-stage-deliverables.md`, section "Specification compliance matrix". The fuller eight-column version is in the 15 Dec strategy assessment (Claude Doc).
