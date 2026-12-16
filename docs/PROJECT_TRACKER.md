# Shelf Index project tracker

The single record of what Shelf Index is building, what is finished, what is in progress and what needs approval.
Product owner: Adyasha Chakra (vision, requirements, decisions, review and approvals). Implementation, testing,
analysis and documentation are AI-assisted (Claude).

Status words: **Done** (in code with tests), **Partial** (some of it in code), **Not started**, **Blocked**.
Nothing is marked Done because a document describes it; the evidence column points at code or tests.

Last verified: 14 Dec 2026 (afternoon ET), against GitHub and the repository at `v1.2-development` = `64d8326`.

---

## E. Release status

| Item | Value | Evidence |
|---|---|---|
| Production | V1.1, `main` = `2e89df6`, Vercel deployment `ErR3Bcc9J` | GitHub commit status on `2e89df6`; `/api/health` on 14 Dec: ok, model `gemini-3.5-flash-lite` |
| Development | V1.2, `v1.2-development` = `64d8326` (PR #11 merge) | GitHub branches API |
| Latest CI on development | Run 49220793989: success; 874/874 tests, build compiled, 0 vulnerabilities, 98 signatures | Actions log |
| Latest Preview | Vercel `5Vmf1ciEs` on `64d8326`: success | GitHub commit status |
| Local check | 874/874 tests, both typechecks clean (Node 22, local Redis on 6399) | Run on 14 Dec |
| Open PRs | #12 (this tracker), #13 (T2), #14 (T3), #15 (T4); none merged | GitHub pulls API |
| Fallback | `backup-v1.0-original` = `9bd4f81` (kept) | GitHub branches API |
| Outstanding release decisions | D-A revisit around 16 Dec (V1.2 to Production); release-day checks in `DEPLOY.md`; release PR into `main` | Owner approval required for each |

---

## A. Product roadmap

Requirements baseline: the owner's "Master project handover" brief of 14 Dec 2026. The canonical document
"Final implementation specification: integrated V1.5 / V2 product build" was searched for in the repository (all
branches), the project records, uploaded files, published artifacts and email, and was **not found**. The brief is
the temporary baseline until the original is supplied (decision DL-1).

### Module 1: Brand overview
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Three separate scores, never averaged | Done | `lib/scoring/*`, `components/report/ScoreCards.tsx`, `tests/scoring.test.ts` | Keep |
| Confidence and insufficient-data states | Done | `lib/scoring/confidence.ts`, `Metric` types in `lib/types.ts` | Keep |
| Single overview page with evidence quality and top actions | Not started | Report is one long page (`ReportView.tsx`) | Design direction awaits approval |
| SEO, product, history panels | Not started | Modules 2, 3, 8 not built | After those modules exist |

### Module 2: SEO and search intelligence
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Safe URL fetching (SSRF protection) | In review (PR #13) | `lib/net/safe-fetch.ts`, `tests/safe-fetch.test.ts`; not used by any route | Owner review |
| robots.txt rules per crawler | In review (PR #14) | `lib/seo/robots.ts`, `lib/seo/crawlers.ts`, `tests/robots.test.ts`; not used by any route | Owner review |
| noindex, canonical, metadata, headings, alt text, viewport | In review (PR #15) | `lib/seo/page-meta.ts`, `tests/page-meta.test.ts`; not used by any route | Owner review |
| Sitemap discovery and validation | Not started | Sitemap URLs are collected by the robots parser only | Later task |
| Structured data inspection | In review (PR #15) | Product and Organization JSON-LD summaries in `lib/seo/page-meta.ts` | Owner review |
| Customer-question coverage on the brand's site | Done (via search, not crawl) | Content gap score, `lib/scoring/content-gap.ts` | Keep |
| Keyword opportunities, intent, clustering | Not started | No free verified volume source; must not invent volumes | Research a $0 source first |
| Competitor content coverage | Not started | `CompetitorRow.contentCoverage` is a `NotMeasuredMetric` placeholder | Later |
| Search Console and Bing Webmaster (OAuth) | Not started | Needs accounts and OAuth | Long term; owner approval |

### Module 3: Product discoverability
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Product-page extraction (5 brand, 3 competitor) | Not started | None in code | After T2 and T4 |
| Six-part weighted scoring (20/20/25/15/10/10, N/A and not-assessable excluded) | Not started | Specified in the brief only | Needs owner approval as a new score |
| Product range seen on the brand's pages | Partial | `ProductRangeAssessment` in `lib/types.ts` | Keep |

### Module 4: AI visibility
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Gemini, unbranded shopper questions, placement credit | Done | `lib/audit/stages/ask-gemini.ts`, `lib/scoring/visibility.ts` | Keep |
| Competitors named, cautioned-against mentions | Done | `GeminiAnswer.alsoMentioned`, placement `cautioned` | Keep |
| Claims checked against sources | Done | `lib/audit/stages/claim-check.ts` | Keep |
| Model, date, sample size, confidence recorded | Done | `Methodology`, `GeminiAnswer.askedAt` | Keep |
| Repeated runs | Not started | Each question asked once (README limitations) | Design note before code; scoring change needs approval |
| Citations and search queries | Blocked at $0 | Gemini Search grounding is "Not available" on the free tier for 3.5 Flash-Lite (AI Studio pricing page, 14 Dec) | Only via user-supplied keys or manual observations |
| ChatGPT, Claude, Perplexity (automated) | Not started | Single client `lib/clients/gemini.ts` | Provider interface first |
| Manual user-assisted observations | Not started | None | Phase 3 |

### Module 5: Audience intelligence
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Reddit, reviews, YouTube comments with voices | Done | `audience-search.ts`, `youtube.ts`, `perception.ts` | Keep |
| Praise and complaint themes with sources | Done | `lib/evidence/themes.ts`, M1 and M3 tests | Keep |
| Brand claims vs what people say | Done | Positioning tension, `tests/v1-2-n1-positioning.test.ts` | Keep |
| Objections, expectations, unmet needs | Partial | Recurring customer concerns feed the content checklist | Later |

### Module 6: Competitor intelligence
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| AI visibility and sentiment of top three competitors | Done | `lib/scoring/competitors.ts` | Keep |
| Product, content, positioning comparisons | Not started | Placeholder only | After Modules 2 and 3 |

### Module 7: Strategy and opportunities
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Evidence-linked fixes with priority, effort, hypothesis | Done | `FixItem` in `lib/types.ts`, overclaim screen `lib/evidence/overclaim.ts` | Keep |
| "How success could be measured", 30-day plan | Not started | Not in `FixItem` | Phase 4 |

### Module 8: Reports and history
| Requirement | Status | Evidence | Next action |
|---|---|---|---|
| Saved, shareable reports | Partial | Kept 7 days (`lib/cache/reports.ts`) | Retention decision first |
| Methodology versions | Partial | `REPORT_FORMAT_VERSION` = 11, readable 2 to 11 (`lib/config.ts`) | Keep |
| History, comparisons, progress | Not started | None | Needs storage and privacy decision |

### MCP integrations
Not started. Read-only tools need report storage beyond 7 days and authentication first.

### Competitor research items (BeautyGeo, EcomIndex; published claims, not verified performance)
| Item | Classification | Note |
|---|---|---|
| AI readiness checks | Planned (Module 2) | Same building blocks as technical SEO |
| Why competitors are recommended | New opportunity | Uses answers already collected |
| Repeated AI observations | Planned (Phase 3) | Quota and scoring impact to be measured first |
| Product-page facts validation | Planned (Module 3) | |
| Products and retailers named by AI | Partial / new | Products partly in brand profile; retailers new |
| Dated category benchmarks | New opportunity, deferred | Needs a Gemini budget and publishing policy |
| Score history | Planned (Module 8) | |
| Category source maps | New opportunity, deferred | Only as "sites web search surfaced", never "sites AI cited" |
| JSON-LD correction drafts | New opportunity, deferred | After structured-data inspection exists |
| Claim-language reviews | Deferred | Narrow category value |
| Bring-your-own-key AI | Planned (Module 4) | Keys never stored or logged |

---

## B. Implementation tracker

| ID | Task | Phase | Priority | Status | Branch | Commit | PR | Tests | Blockers |
|---|---|---|---|---|---|---|---|---|---|
| T1 | Project tracker (this file) | 0 | 1 | In review | `t1-project-tracker` | `bb67bbf` | #12 | Docs only | Merge approval |
| T2 | Safe URL fetcher with SSRF protection, not wired to any route | 2 (prerequisite) | 2 | In review; security review done | `t2-safe-fetch` | `de4e1cf` | #13 | 18 tests in file; CI on `005b362` 890/890 | Merge approval; wiring needs separate approval |
| T3 | robots.txt parser (RFC 9309) and crawler table, pure | 2 | 3 | In review | `t3-robots-parser` | `3e50402` | #14 | 891/891 locally (17 new) | Merge approval |
| T4 | HTML metadata and JSON-LD extractor, pure | 2 | 4 | In review | `t4-page-meta` | `9e8ce72` | #15 | 890/890 locally (16 new) | Merge approval |
| T6 | AI readiness check combining T2 to T4, switched off | 2 | 6 | Not started | | | | | Needs T2 to T4 merged |
| T7 | Connect T6 to audits (new outbound fetches, report format) | 2 | 7 | Not started | | | | | Owner approval required |
| T5 | Repeated-runs design note: quota, scoring and format impact | 3 | 5 | Not started | | | | None (document) | Scoring change needs approval |

---

## C. Decision log

| ID | Decision | Reason | Evidence | Owner approval | Date |
|---|---|---|---|---|---|
| DL-1 | Use the handover brief as the requirements baseline | Canonical specification not found | Searches listed in section A | Requested: supply the original if it exists | 14 Dec 2026 |
| DL-2 | Treat AI citations as unavailable at $0 through Gemini | Search grounding not on the free tier for the current model | AI Studio pricing page, 14 Dec 2026 | No (constraint) | 14 Dec 2026 |
| DL-4 | Show four design directions as mockups before any UI work | Owner asked to see and choose | Design canvas (see section F) | Yes: choose a direction | 14 Dec 2026 |
| DL-3 | Build fetching, robots and structured-data pieces as unwired modules first | Lets security be tested before any route can fetch a brand's site | Tasks T2 to T4 | Wiring into audits: yes | 14 Dec 2026 |
| D-A | V1.2 Production release timing | First V1.2 merge ends rollback to V1.0 | `DEPLOY.md` | Yes, revisit around 16 Dec | Open |

---

## D. Known issues

| Issue | Severity | Details | Proposed resolution | Status |
|---|---|---|---|---|
| Reddit evidence was 0 in the V1.2 acceptance audit | Medium | Sulwhasoo report `868d378b…`; earlier baseline had Reddit items | Investigate search results before the next audit | Open |
| Some complaint and N1 paths not exercised live | Low | Covered by unit tests only | Observe in the next approved audit | Open |
| In-flight V1.1 to V1.2 jobs not tested end to end | Medium | Partly covered by unit tests | Release-day check in `DEPLOY.md` | Open |
| CSP is Report-Only | Low | `next.config.ts` | Decide enforcement after a report period | Open |
| Single Gemini run per question | Medium | Scores can change between runs (README) | T5 | Open |
| `package.json` version reads 1.1.0 | Low | | Bump at release | Open |

---

## F. Design workstream (separate from engineering)

| Item | Status | Where |
|---|---|---|
| UI/UX research and four directions | Done (research) | Doc: https://claude.ai/artifact/DmRGDEKPSKCU4QqA1rGQqG |
| Four directions as clickable mockups (overview, report, evidence detail) | Ready for review | Canvas: https://claude.ai/artifact/RM9R1q7guj3mAn2kDKEm2K |
| Chosen direction | Awaiting owner decision | |
| Implementation plan for the chosen direction | Not started | After the choice |

Mockups are design exploration only. No UI code has changed.
