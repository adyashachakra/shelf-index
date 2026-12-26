# Shelf Index: next-stage deliverables

Dec 15, 2026 · @Vik

## Summary

The development build `94ad82e` passes all 891 tests (fresh run, 15 Dec) and every route loads, but it is not yet release-ready: it has never run a live audit, DEPLOY.md's V1.2 checklist predates the V2.1 changes, and an automated accessibility scan found 3 serious issue types. Nothing was changed: no code, commits, branches, PRs, deployments, audits or settings. The docs set and Mermaid diagrams are prepared as files for review, not committed.

Evidence labels: VERIFIED (checked in this session), IMPLEMENTED NOT VERIFIED, DOCUMENTED (in an earlier dated record), ESTIMATED, PROPOSED, NOT VERIFIED, REQUIRES MY APPROVAL.

### Decisions approved by Adyasha Chakra (15 Dec 2026, about 21:05 ET)

| # | Decision |
| --- | --- |
| 1 | Part 3 of the 14 Dec master handover brief is the provisional specification baseline; the original V1.5 / V2 specification is recorded as not recovered |
| 2 | Direction A: evidence-first perception gap audit, with AI-readiness as a supporting module |
| 3 | SEO, product commerce, multi-AI and MCP are deferred, not removed |
| 4 | The six zero-extra-AI-call adoptions are approved for specification |
| 5 | Repeated AI runs deferred until a quota and capacity plan is approved |
| 6 | Seven-day report storage retained |
| 7 | The canonical `docs/` structure approved |
| 8 | Production deployment on hold pending release-readiness approval |

Everything else in this document is a Claude recommendation unless marked as an owner decision.

## Verified baseline

Production still runs V1.1 from `main` at `2e89df6`; the V2.1 work sits on `v1.2-development` at `94ad82e`, green in CI but never exercised by a live audit. All values below were read on 15 Dec 2026 from the GitHub API or a local run unless marked otherwise. Times are UTC.

### Branches, CI and deployments

| Item | Value | Label |
| --- | --- | --- |
| `main` | `2e89df6`, committed 30 Nov 2026 21:15 UTC (merge of PR #2, V1.1); Vercel status "Deployment has completed" 30 Nov 21:15 UTC | VERIFIED |
| `v1.2-development` | `94ad82e`, merge of PR #16, 16 Dec 2026 01:02 UTC (20:02 ET 15 Dec); parents `64d8326` and `07c2e82`; tree identical to `07c2e82` | VERIFIED |
| CI on `94ad82e` | Verify on Node 26: success 01:04 UTC; Vercel Preview Comments: success | VERIFIED |
| Preview on `94ad82e` | Vercel status success 01:03 UTC; behind Vercel Authentication, not opened by Claude | VERIFIED (status only) |
| Tests on `94ad82e` | 891/891 pass, 0 fail, 0 cancelled, 0 skipped; `tsc` clean (Node 26.15, local Redis, fresh run) | VERIFIED |
| Tests on `07c2e82` | 891/891 (earlier run, same tree) | VERIFIED, separate run |
| Live audits | V1.2: one Preview audit, Sulwhasoo, 13 Dec (report `868d378b…`). V2.1: none | DOCUMENTED / VERIFIED none |
| Production health | `/api/health` ok, model `gemini-3.5-flash-lite` on 14 Dec | DOCUMENTED, not re-read |

### Open pull requests

All four are open, not drafts, CI-green on their own heads, and based on `64d8326`, now 9 commits behind `v1.2-development`. Each was trial-merged onto `94ad82e` in a throwaway local worktree (no commit, discarded): all merge cleanly and pass.

| PR | Branch @ head | Files | Trial merge onto `94ad82e` |
| --- | --- | --- | --- |
| #12 | `t1-project-tracker` @ `89811cf` | 1 doc, +171 | Clean; 891 pass; tsc clean |
| #13 | `t2-safe-fetch` @ `de4e1cf` | 3, +687 | Clean; 909 pass; tsc clean |
| #14 | `t3-robots-parser` @ `3e50402` | 3, +411 | Clean; 908 pass; tsc clean |
| #15 | `t4-page-meta` @ `9e8ce72` | 2, +464 | Clean; 907 pass; tsc clean |

### Feature status matrix (`94ad82e`)

| Feature | Implemented | Tested | Live-verified | Status |
| --- | --- | --- | --- | --- |
| Input, review step, quotas | Yes | Yes | V1.2 run 13 Dec; daily-limit message seen 15 Dec | Complete |
| Shopper questions, curated (5 categories) | Yes | Yes | V1.2 run | Complete |
| Shopper questions, written with category hints (7 categories) | Yes | Code test only | No | Implemented, not verified |
| AI recommendation visibility (Gemini) | Yes | Yes | V1.2 run | Complete for Gemini |
| Audience perception | Yes | Yes | V1.2 run (0 Reddit items) | Complete; Reddit weak |
| Brand site content gap | Yes | Yes | V1.2 run | Complete |
| Competitors, map, share of voice | Yes | Yes | Data: V1.2 run; V2.1 views: no | Partial |
| Claim checks, disconnect, fixes | Yes | Yes | V1.2 run | Partial (no measurable check, no order) |
| V2.1 module report | Yes | Smoke + browser on example | No | Implemented, not verified |
| 12-page report, appendix, PDF | Yes | Yes; print checked | Example only | Implemented, not verified on live data |
| My audits (browser list) | Yes | Yes; seeded browser check | No | Partial |
| Safe fetcher, robots, page metadata | PRs #13 to #15 | Yes | No | Proposed (unmerged) |
| SEO, product pages, multi-AI, MCP | No | None | None | Deferred (owner decision 3) |
| Repeated runs | No | None | None | Deferred (owner decision 5) |

## Specification compliance matrix

Against Part 3 of the 14 Dec handover brief (the provisional baseline, owner decision 1): 5 requirements are complete and verified, 10 partial, 2 implemented but not fully verified, and 6 not implemented, of which 5 are deferred by owner decision. The original V1.5 / V2 specification has not been recovered. The full eight-column version, with purpose and relevance per row, is in the [15 Dec assessment](https://claude.ai/artifact/LXDHtWF3zhU3WDo64R7cHU); this table updates its statuses for today's decisions.

| # | Requirement | Status | Evidence | Next action |
| --- | --- | --- | --- | --- |
| 1 | Brand overview, no composite score | IMPLEMENTED, NOT FULLY VERIFIED | V2.1 overview approved 15 Dec; tests | Live check on `94ad82e` |
| 2 | Confidence and evidence quality on every score | COMPLETE AND VERIFIED | Tests; V1.2 live run | Keep |
| 3 | Technical SEO checks | PARTIALLY IMPLEMENTED | PRs #14, #15 unmerged | Brief F1 (AI-readiness); rest deferred |
| 4 | Search and content intelligence | PARTIALLY IMPLEMENTED | Buyer-question coverage | No keyword volumes |
| 5 | Search Console, Bing Webmaster | NOT IMPLEMENTED (deferred, decision 3) | None | Revisit with accounts |
| 6 | Product-page commerce module | NOT IMPLEMENTED (deferred, decision 3) | None | Brief F2 is a narrow, unscored check only |
| 7 | AI visibility across 4 engines | PARTIALLY IMPLEMENTED (Gemini) | V1.2 live run | Multi-AI deferred, decision 3 |
| 8 | Manual user-assisted observations | NOT IMPLEMENTED (deferred, decision 3) | None | Not in the approved six |
| 9 | Provider, model, date, sample, confidence captured | COMPLETE AND VERIFIED | Format 11 reports | Keep |
| 10 | Common provider interface | NOT IMPLEMENTED (deferred, decision 3) | None | With multi-AI |
| 11 | Audience intelligence | IMPLEMENTED, NOT FULLY VERIFIED | Tests; live run | Phase 2 attribution (paused) |
| 12 | Competitor comparison, equal standards | PARTIALLY IMPLEMENTED | Tests; disclosed lighter sample | Brief F3 |
| 13 | Recommendation fields incl. success measure | PARTIALLY IMPLEMENTED | Overclaim screen tests | Phase 2 (paused) |
| 14 | 30-day action plan | PARTIALLY IMPLEMENTED | Report pages 10 to 11 | Phase 2 (paused) |
| 15 | Saved reports, previous audits | PARTIALLY IMPLEMENTED | 7-day store; browser list | Retention kept (decision 6) |
| 16 | Audit comparisons, score history | NOT IMPLEMENTED | None | Not in approved scope yet |
| 17 | Methodology versions | COMPLETE AND VERIFIED | Formats 2 to 11; bank version | Show in methodology page |
| 18 | MCP tools | NOT IMPLEMENTED (deferred, decision 3) | None | None |
| 19 | Preserve stack, no rewrite | COMPLETE AND VERIFIED | Repository | Keep |
| 20 | Shared evidence and audit models | PARTIALLY IMPLEMENTED | Types, versioned formats | With F3, F4 |
| 21 | SSRF-safe fetching, tested | PARTIALLY IMPLEMENTED | PR #13: 18 tests on trial merge | Merge decision (section 8) |
| 22 | $0 operation, stop at quota | COMPLETE AND VERIFIED | Tests; limit message 15 Dec | Keep |
| 23 | Multi-category validation before release | PARTIALLY IMPLEMENTED | One live category on V1.2 | Approved Preview audit(s) |

## Documentation plan and file inventory

The approved `docs/` tree is prepared as 21 files, delivered as a package alongside this doc. It extends the five existing `docs/portfolio/` files through separate "proposed additions" files instead of editing them, so no historical record is rewritten. Nothing is committed: placing the set on `v1.2-development` needs your approval.

| File | Purpose | Status |
| --- | --- | --- |
| `docs/README.md` | Index, evidence labels, rules, map | New |
| `docs/product/01-origin-and-problem.md` | Problem, users, what tools miss, hypothesis | New; your origin story marked OWNER INPUT |
| `docs/product/02-strategy-and-positioning.md` | Vision, mission, Direction A, jobs to be done, principles, anti-principles | New; mission and value proposition marked PROPOSED |
| `docs/product/03-requirements-and-compliance.md` | Functional and non-functional requirements, user stories, constraints, out of scope, compliance summary | New |
| `docs/product/04-journeys-and-information-architecture.md` | Journey, navigation, proposed Learn pages | New |
| `docs/research/competitors-2026-12-15.md` | Eight competitors, facts vs interpretation, decisions taken | New, dated |
| `docs/design/design-system-and-iterations.md` | Approved system, rounds 2 to 7, report decisions | New |
| `docs/quality/test-and-release-evidence.md` | Test results by commit, trial merges, browser checks, untested areas | New |
| `docs/roadmap/roadmap-dependencies-and-risks.md` | Traceability, release gates, dependencies, risk register | New |
| `docs/reviews/2026-12-15-next-stage-deliverables.md` | Export of this doc | New, dated |
| `docs/_proposed/PRODUCT_DECISION_LOG-PD-23-to-PD-30.md` | Eight new decision entries in the existing format | To append after PD-22 |
| `docs/_proposed/ARCHITECTURE-v2.1-additions.md` | V2.1 front end, data-flow change, print path, headers | To add as a dated section |
| `docs/_proposed/PROJECT_TRACKER-update-2026-12-15.md` | Release status and roadmap as of 15 Dec | For PR #12, if merged |
| `docs/diagrams/README.md` + 7 `.mmd` | Editable Mermaid sources | New |
| `docs/diagrams/rendered/*.svg` | Generated previews | New, regenerable |

**Stays authoritative, unchanged:** `README.md`, `DEPLOY.md` (needs a V2.1 update, see release readiness), and the five files in `docs/portfolio/`.

**Decision record convention:** every entry says whether it is an owner decision or an AI recommendation that the owner approved, with the ET time from the project records. PD-23 to PD-30 cover the 15 Dec decisions from the V2.1 design to today's eight approvals.

## Mermaid diagrams

Seven editable diagrams, each validated with the Mermaid 11 parser on 15 Dec 2026 and built from the code at `94ad82e`. The same sources are in `docs/diagrams/*.mmd` in the package. Solid lines are implemented; dashed lines are deferred or proposed.

### 1. Product ecosystem

```mermaid
%% Shelf Index product ecosystem. Source of truth: code at v1.2-development 94ad82e (15 Dec 2026).
%% Solid = implemented; dashed = deferred by owner decision 3 (15 Dec 2026).
flowchart LR
  user["Marketer, strategist or agency<br/>(no account, no sign-up)"]
  subgraph sources["Public evidence sources (free tiers)"]
    gemini["Gemini API<br/>8 shopper questions, brand profile, labelling"]
    tavily["Tavily web search<br/>reviews, Reddit threads, brand pages"]
    youtube["YouTube Data API<br/>videos and comments"]
    site["Brand's own website<br/>pages found by search"]
  end
  subgraph app["Shelf Index (Next.js on Vercel Hobby)"]
    audit["Audit pipeline<br/>11 stages"]
    report["Report<br/>modules + 12-page PDF"]
    store[("Upstash Redis<br/>reports kept 7 days")]
  end
  browser[("This browser<br/>My audits list")]
  user -->|brand + category| audit
  gemini --> audit
  tavily --> audit
  youtube --> audit
  site --> audit
  audit --> store
  store --> report
  report --> user
  report --> browser
  subgraph deferred["Deferred, not removed"]
    seo["SEO and Search Console"]
    commerce["Product commerce module"]
    multi["Other AI engines"]
    mcp["MCP tools"]
  end
  deferred -.-> audit
```

### 2. User journey

```mermaid
%% User journey on the V2.1 development build (94ad82e). Production (main 2e89df6) still serves V1.1.
flowchart TD
  land["Home page<br/>hero, how an audit works, question explorer"] --> form["Start an audit<br/>brand + category"]
  land --> example["Example report<br/>illustrative, labelled"]
  form --> review["Check before starting<br/>nothing spent yet"]
  review -->|change| form
  review -->|Start audit| quota{"Free daily allowance left?"}
  quota -->|no| limit["Limit message<br/>points to example report"]
  quota -->|yes| cached{"Same brand audited<br/>in last 7 days?"}
  cached -->|yes| modules
  cached -->|no| progress["Progress page<br/>stage by stage"]
  progress --> ident{"Brand identified?"}
  ident -->|no| stopped["Stopped early<br/>little quota spent"]
  ident -->|yes| modules["Report modules<br/>Overview, AI visibility, Discoverability,<br/>Audience, Competitors, Opportunities, Actions, Method"]
  modules --> pdf["12-page report + evidence appendix<br/>Download PDF via print dialog"]
  modules --> history["My audits<br/>this browser only"]
  history -->|within 7 days| modules
  history -->|after 7 days| expired["Expired state<br/>cannot be recovered"]
```

### 3. Evidence pipeline

```mermaid
%% The 11 stages in lib/audit/job.ts STAGE_ORDER (v1.2-development 94ad82e).
flowchart TD
  subgraph p1["1 Prepare"]
    q["questions<br/>curated set or Gemini-written (cached 30 days)"]
    pr["profile<br/>Gemini: what it knows about the brand"]
  end
  subgraph p2["2 Collect evidence"]
    au["audience<br/>identity check, then reviews and discussions (Tavily)"]
    ask["ask<br/>8 shopper questions to Gemini, one run each"]
    yt["youtube<br/>videos and comments sample"]
  end
  subgraph p3["3 Analyse"]
    pe["perception<br/>tone, themes, quotes"]
    we["website<br/>brand pages vs buyer questions, quote-verified"]
    cl["claims<br/>Gemini statements checked against sources"]
    co["competitors<br/>top 3 rivals, one search each"]
  end
  subgraph p4["4 Decide and assemble"]
    sy["synthesis<br/>disconnect + fixes, overclaim screen"]
    fi["finalize<br/>scores, confidence, report format 11"]
  end
  q --> pr --> au
  au -->|brand not identified| stop["Audit stops, little spent"]
  au --> ask --> yt --> pe --> we --> cl --> co --> sy --> fi
  fi --> out["Report stored 7 days"]
```

### 4. Module relationships

```mermaid
%% How report modules feed each other (Direction A, owner decision 2, 15 Dec 2026).
flowchart LR
  disc["Discovery<br/>AI visibility, share of voice"]
  eval["Evaluation<br/>brand site vs buyer questions"]
  perc["Perception<br/>what people say"]
  comp["Comparison<br/>rivals, perceptual map"]
  gap{{"Perception gap<br/>AI vs people vs site"}}
  opp["Opportunity<br/>ranked gaps"]
  act["Action<br/>evidence-linked fixes"]
  ready["AI-readiness<br/>supporting module (proposed F1)"]
  disc --> gap
  eval --> gap
  perc --> gap
  comp --> gap
  gap --> opp --> act
  ready -.-> eval
  ready -.-> act
```

### 5. Technical architecture

```mermaid
%% Technical architecture, v1.2-development 94ad82e. All services on free tiers; no paid fallback.
flowchart LR
  subgraph client["Browser"]
    ui["Next.js 16 / React 19 pages<br/>Tailwind 4"]
    ls[("localStorage<br/>My audits")]
  end
  subgraph vercel["Vercel Hobby (Fluid compute)"]
    api["API routes<br/>/api/audits, /api/health"]
    pipe["Audit pipeline<br/>stage runner, quota reservations"]
    render["Server-rendered report + 12-page reader"]
  end
  redis[("Upstash Redis<br/>jobs 26 h, reports 7 days,<br/>counters, question cache 30 days")]
  gem["Gemini API (free tier)"]
  tav["Tavily (Researcher Free,<br/>pay-as-you-go off)"]
  ytb["YouTube Data API (free quota)"]
  ui --> api --> pipe
  pipe --> redis
  render --> redis
  ui --> render
  ui --> ls
  pipe --> gem
  pipe --> tav
  pipe --> ytb
  sf["Safe fetcher (PR #13, unmerged)<br/>SSRF guard, timeouts, size caps"]
  sf -.-> pipe
```

### 6. Recommendation and overclaim screening

```mermaid
%% Recommendation screening in lib/audit/stages/synthesis.ts and lib/evidence/overclaim.ts (94ad82e).
flowchart TD
  draft["Gemini drafts fixes<br/>action, why, priority, effort, expected impact, evidence ids"]
  draft --> ids{"Any cited evidence id<br/>exists in this audit?"}
  ids -->|no| drop1["Dropped: no traceable evidence"]
  ids -->|yes| act{"Action asserts a cause,<br/>brand-wide problem or business result?"}
  act -->|yes| drop2["Dropped whole"]
  act -->|no| why{"'Why' overclaims?"}
  why -->|yes| fallback["'Why' replaced by a notice<br/>sources still listed"]
  why -->|no| keep["'Why' kept, model source counts removed"]
  fallback --> impact
  keep --> impact["Expected impact shown only as a hypothesis"]
  impact --> base["Evidence base counted by code, not the model"]
  base --> shown["Fix shown with its sources"]
  shown --> note["If few pass: note explains why fewer fixes appear"]
```

### 7. Roadmap and dependencies

```mermaid
%% Roadmap and dependencies. Proposed by Claude (15 Dec 2026); owner decisions are cited by number.
flowchart TD
  subgraph s1["Stage 1: release readiness (Production on hold, decision 8)"]
    direction LR
    a11y["Fix accessibility issues"]
    deploy["Update DEPLOY.md for V2.1"]
    live["Approved Preview audit(s)<br/>REQUIRES APPROVAL"]
  end
  rel{{"Owner release decision"}}
  a11y --> rel
  deploy --> rel
  live --> rel
  subgraph prs["Foundations (open PRs, need merge decision)"]
    direction LR
    pr13["PR #13 safe fetcher"]
    pr14["PR #14 robots parser"]
    pr15["PR #15 page metadata"]
  end
  subgraph s2["Stage 2: approved adoptions (decision 4), not yet built"]
    direction LR
    f1["F1 AI-crawler access check"]
    f2["F2 Product page facts check"]
    f4["F4 Retailers and products named"]
    f3["F3 Why rivals get named"]
    f5["F5 Caution mentions"]
    f6["F6 Extraction accuracy figure"]
  end
  rel --> s2
  pr13 --> f1
  pr14 --> f1
  pr13 --> f2
  pr15 --> f2
  f4 --> f3
  subgraph s3["Deferred"]
    direction LR
    p2["Phase 2 evidence work (paused)"]
    rr["Repeated runs<br/>needs quota plan (decision 5)"]
    big["SEO, commerce, multi-AI, MCP<br/>(decision 3)"]
  end
  s2 --> s3
  f6 -. "accuracy baseline before" .-> rr
```

## Implementation briefs for the six approved adoptions

All six can run without an extra AI call; F5 needs no new data at all, because Gemini already marks cautioned brands. None is built. Two constraints apply to every brief: the approved 12-page report and PDF are locked, so additions appear in the module views only unless you approve a report change; and any new stored field means a report format bump to 12, with formats 2 to 11 still readable.

**Suggested build order (PROPOSED):** F5, F3, F4, F6, then F1 and F2 after the PR #13 to #15 decision.

| Brief | Extra AI calls | Other usage | New stored data | Depends on |
| --- | --- | --- | --- | --- |
| F1 AI-crawler access check | 0 | 1 to 2 page fetches | Yes | PRs #13, #14 |
| F2 Product page facts check | 0 | 1 page fetch (robots shared with F1) | Yes | PRs #13, #15; F1 |
| F3 Why rivals get named | 0 (code only) | None | Yes | None; easier after F4 |
| F4 Retailers and products named | 0 (fields added to the existing question call) | Slightly longer Gemini output | Yes | None |
| F5 Caution mentions | 0 | None | No (already stored) | None |
| F6 Extraction accuracy figure | 0 at audit time | Offline test only | No | Approved audits to label |

### F1. AI-crawler access check

- **User problem:** a brand can block AI search crawlers in robots.txt without knowing, so assistants cannot read its pages.
- **Experience:** in the module view, a short table: each crawler, its purpose (search, user-triggered, training), allowed or blocked, and the exact robots.txt line that decides it.
- **Reused:** the official domain found in the website stage; PR #14's parser and crawler table; PR #13's safe fetcher.
- **Scope:** fetch `/robots.txt` for the official domain (and the homepage only if robots allows `ShelfIndexBot` or `*`); evaluate the 11 crawlers in PR #14; show Google-Extended as a robots token covering AI training and grounding outside Search, not as a crawler (correct PR #14's "training" label); mark ChatGPT-User and Perplexity-User as "robots not guaranteed" per their operators.
- **Acceptance:** each crawler shows allowed, blocked or not assessable with the deciding line; a missing robots.txt (404) reads as "all allowed"; a 5xx reads as "crawlers treat the site as blocked" (RFC 9309); no score.
- **Tests:** group precedence, wildcard fallback, 404, 5xx, 429, redirect to another host, oversized file, non-text content type; module renders each state.
- **Security and privacy:** only the domain the audit already identified; SSRF guard, 8 s timeout, 1 MB cap, no JavaScript; the file is shown as text, escaped.
- **Quota and cost:** no Gemini, Tavily or YouTube use; $0.
- **Failure states:** fetch blocked by a firewall or CDN challenge, timeout or DNS failure = "not assessable" with the reason, never "blocked".
- **Out of scope:** firewall and CDN rules, sitemaps, llms.txt, any score, competitor sites.

### F2. Product page facts check (unscored)

- **User problem:** product pages may lack the facts assistants and shoppers look for (price, availability, returns, structured data).
- **Experience:** one of the brand's own product pages, picked from the pages already read; a checklist of pass, partial, fail or not assessable per fact, each with what was found.
- **Reused:** product page URLs already found by the website stage; PR #15 metadata extractor; PR #13 fetcher; F1's robots result.
- **Scope:** one page per audit; checks: indexable (no noindex), canonical points to itself, Product JSON-LD parses, offer has price and availability, rating in markup matches the page, GTIN present, shipping or returns in markup, words in the raw HTML, title and meta description, image alt text, price stated in text, availability stated in text, returns or delivery terms stated.
- **Acceptance:** fetched only if robots allows; every check shows its finding or "not assessable"; no total, grade or weighting until you decide on the handover spec's weighted score.
- **Tests:** fixtures for valid, broken and missing JSON-LD; mismatched rating; JavaScript-only pages (text absent); blocked by robots.
- **Security and privacy:** as F1; JSON-LD values capped at 300 characters; nothing executed.
- **Quota and cost:** 1 fetch; $0.
- **Failure states:** no product page found = "No product page was found in the pages read"; fetch failure = not assessable.
- **Out of scope:** competitor product pages, more than one page, scoring, reviews scraping, the full commerce module (deferred).

### F3. Why rivals get named

- **User problem:** a brand sees rivals recommended instead of it but not what Gemini says about them.
- **Experience:** in Competitors, per rival: the reasons Gemini gave when recommending it, the questions where it happened, and whether the brand's own pages address the same point, labelled "Gemini's stated reasons, not proven drivers".
- **Reused:** the `why` text stored for every recommended brand in each answer; the site checklist from the website stage.
- **Scope:** group stored reasons by rival; link each to its answer; compare with checklist items by question; no new model call.
- **Acceptance:** every reason links to a stored answer id; no reason appears without an answer; site match shown only where the checklist has a verified quote.
- **Tests:** rivals with no reasons, duplicate reasons, the audited brand excluded, older formats render without the section.
- **Security and privacy:** none new.
- **Quota and cost:** none.
- **Failure states:** "Gemini gave no reasons for this rival in the answers counted."
- **Out of scope:** inferring causes; fetching rivals' pages; adding to the 12-page report.

### F4. Retailers and products named

- **User problem:** brands do not know where AI sends shoppers to buy, or which of their products it names.
- **Experience:** in AI visibility: counts of retailers and of products named, out of answers counted, each linked to its answers.
- **Reused:** the existing 8-question Gemini call.
- **Scope:** add `where_to_buy` and `products_named` to that call's output schema; keep a value only if its words appear in the stored answer text (verified in code, like quotes); retailers are never counted as competitors.
- **Acceptance:** no extra call; every value found verbatim in its answer; visibility scoring unchanged and proven by fixture replay.
- **Tests:** values not in the text are dropped; empty lists; scoring unchanged on the format-6 and format-10 fixtures.
- **Security and privacy:** none new.
- **Quota and cost:** slightly longer Gemini output within the same call; free-tier token limits not expected to be reached (ESTIMATED).
- **Failure states:** "No retailers named in these answers."
- **Out of scope:** prices, product cards, shopping engines, product-page links.

### F5. Caution mentions shown separately

- **User problem:** a brand named as something to avoid looks, today, like any other mention.
- **Experience:** a separate line in AI visibility: "Mentioned as a caution in N of M answers", each linked.
- **Reused:** `also_mentioned` entries with stance `cautioned`, already stored in every answer since they were introduced.
- **Scope:** display only.
- **Acceptance:** cautioned mentions never counted as recommendations (already true in scoring); shown with their answers.
- **Tests:** zero, one and many cautions; older formats without the field.
- **Security, quota, cost:** none.
- **Failure states:** line hidden when there are none.
- **Out of scope:** sentiment scoring of AI answers.

### F6. Measured extraction accuracy

- **User problem:** readers cannot tell how reliably Shelf Index reads AI answers.
- **Experience:** on the report's Method tab (or a methodology page, if one is approved): "Brand extraction agreed with hand labels on X of Y answers (date)".
- **Reused:** stored answers from approved audits, before they expire.
- **Scope:** a hand-labelled set (brands recommended, brands only mentioned, cautions) kept in the repo as a test fixture; a test that compares the structured extraction with the labels and reports agreement.
- **Acceptance:** the figure is computed by the test, never typed; the sample size is stated; publish only once Y is at least 60 answers (PROPOSED threshold).
- **Tests:** the comparison itself; a deliberately wrong label fails it.
- **Security and privacy:** answers contain only public brand names; no visitor data.
- **Quota and cost:** none at audit time; gathering labelled answers depends on approved audits (about 8 answers each).
- **Failure states:** "Not yet measured" until the threshold is met.
- **Out of scope:** a release gate on accuracy (EcomIndex uses 95%) until the baseline is known.

## Release-readiness and risk report

`94ad82e` is not ready for Production: one release blocker and six must-fix items stand between it and a release decision. Nothing was changed to find them.

**What was checked (15 Dec, non-invasive):**

- DEPLOY.md's V1.2 release checklist (parts A to E), read in full.
- A local production build of the `94ad82e` tree: routes, response headers, and axe-core 4 (WCAG 2.1 A and AA) on 7 pages at 1440 px and 390 px.
- Code reading for report retrieval, data handling and format compatibility.

No live audit was run and no account, Vercel, Redis or GitHub setting was opened. The deployed Preview sits behind Vercel Authentication, so only its build status was checked.

### Findings

| # | Area | Finding | Evidence | Severity |
| --- | --- | --- | --- | --- |
| 1 | Live verification | V2.1 (new report modules, 12-page report, My audits, category hints) has never run with live data; the only live audit was V1.2 on 13 Dec | Test record | Release blocker |
| 2 | Release procedure | DEPLOY.md's V1.2 checklist predates V2.1. Part A point 7 says no further audit is needed, and part D does not check `/history`, `/example/pdf` or the report reader | DEPLOY.md lines 261 to 455 | Must fix before release |
| 3 | Accessibility | Confidence indicator puts `aria-label` on a plain `span` (`components/report/parts.tsx`), so screen readers may skip each score's confidence; flagged on 3 elements of the example report | axe `aria-prohibited-attr`, serious | Must fix before release |
| 4 | Accessibility | Text contrast below AA on the "Search and SEO" planned tab label (desktop) and the audited brand's share-of-voice label (390 px) | axe `color-contrast`, serious | Must fix before release |
| 5 | Data handling | Privacy page does not mention that My audits stores report links, brands and dates in this browser (the My audits page itself does) | `app/privacy/page.tsx` | Must fix before release |
| 6 | PDF | Print path verified in Chromium only; Safari and Firefox printing untested | Test record | Must fix before release (verification only) |
| 7 | Release timing | Instant Rollback to V1.1 depends on its deployment, which Deployment Retention can delete from about 30 Dec 2026 | DEPLOY.md, "How long the way back lasts" | Must fix before release (decide timing) |
| 8 | Accessibility | Home "Being mentioned..." heading shows unlit words in low contrast until scrolled; the heading carries a full `aria-label` | axe `color-contrast`; `ScrollLit.tsx` | Accepted limitation (approved design) |
| 9 | Accessibility | No manual screen-reader pass of the report, charts or 12-page reader | Not done | Post-release improvement |
| 10 | Report retrieval | An expired or unknown report link shows the generic not-found page, not a dedicated "expired after 7 days" message; My audits does show an expired state | `app/report/[id]/page.tsx` | Post-release improvement |
| 11 | Security | CSP is Report-Only; other headers present (nosniff, frame DENY, referrer, permissions) | Local headers | Accepted limitation (documented) |
| 12 | PDF | Download PDF opens the print dialog, not a file | Owner decision 15 Dec | Accepted limitation |
| 13 | Data quality | Reddit reaches the audit only through web search (0 Reddit items on 13 Dec); single run per question | DOCUMENTED | Accepted limitation (disclosed) |
| 14 | Mobile | No horizontal overflow on any checked page at 390 px; menu verified at 320 to 390 px earlier | axe run; browser checks | Pass |
| 15 | Compatibility | Report format still 11, so V1.2's documented compatibility rules hold; the question-cache version change means the first audit per written category writes a new set (one Gemini call, as before) | `lib/config.ts`; code | Pass, note in DEPLOY.md |
| 16 | Error states | 404, error and "report store not reachable" pages render with no accessibility violations | Local run | Pass |

### Operational safeguards (DOCUMENTED, not re-checked)

- Visitor-identifier waiting period satisfied since 2 Dec.
- Free-tier account states verified by you on 15 Dec.
- Quota limits unchanged.
- The part A checks must still be repeated on release day.

## Pull requests #12 to #15

Recommendation: revise #12, then merge #13 to #15 only after the V2.1 release, because they add code but no behaviour the release needs. All four are additive (new files only), CI-green on their own heads, and merge cleanly onto `94ad82e` with tests passing (trial merges, 15 Dec, discarded). None is merged, closed or changed.

|  | #12 Project tracker | #13 Safe fetcher | #14 Robots parser | #15 Page metadata |
| --- | --- | --- | --- | --- |
| Head | `t1-project-tracker` @ `89811cf` | `t2-safe-fetch` @ `de4e1cf` | `t3-robots-parser` @ `3e50402` | `t4-page-meta` @ `9e8ce72` |
| Purpose | One tracker: roadmap, tasks, decisions, issues, release status | SSRF-guarded HTTP fetcher for future page checks | robots.txt parsing and a table of 11 search, user and training crawlers | Extract title, meta, canonical, robots meta, JSON-LD Organization and Product from raw HTML |
| Files | `docs/PROJECT_TRACKER.md` (+171) | `lib/net/address-policy.ts`, `lib/net/safe-fetch.ts`, `tests/safe-fetch.test.ts` (+687) | `lib/seo/crawlers.ts`, `lib/seo/robots.ts`, `tests/robots.test.ts` (+411) | `lib/seo/page-meta.ts`, `tests/page-meta.test.ts` (+464) |
| Security | None (docs) | Positive: blocks private, loopback, link-local and metadata ranges (IPv4 and IPv6); checks the resolved address the socket actually uses; re-checks every redirect hop (max 3); 8 s timeout; 1 MB cap; content-type allow-list. Not wired to any route | None by itself (pure parsing); becomes outbound only when wired through #13 | Pure parsing; caps HTML at 1 MB, 50 JSON-LD blocks, 300-character values; never throws |
| Tests | No code | 18 new tests (909 on trial merge) | 17 new (908) | 16 new (907) |
| Dependencies | None | None | None to merge; #13 to use | None to merge; #13 to use |
| Content issues | Release status, CI and test counts frozen at 14 Dec (`64d8326`, 874 tests); now out of date | None found | Labels Google-Extended as a "training" crawler; it is a robots token that also governs grounding outside Search (fix before F1 uses it) | None found |
| Recommendation | **Revise**: rebase onto `94ad82e` and apply the 15 Dec tracker update, then merge as the canonical tracker | **Merge after release** (or before, as inert code) | **Revise** the Google-Extended entry, then merge after release | **Merge after release** |
| Changes current release scope? | No (docs) | No while unwired; adds inert code to the release if merged first | Same as #13 | Same as #13 |

Merging #13 to #15 before the release would put about 1,560 lines of unused code into a release that does not need them. Wiring them into audits (F1, F2) is a new outbound behaviour and a report format change, so it needs its own approval after release.

## Portfolio case study (draft)

Draft for Adyasha Chakra to edit in her own voice. Passages in \[brackets\] need her input. It claims no users, adoption or business results, because none have been measured.

**Shelf Index: what AI says about a brand, set against what people say**

Product vision and direction: Adyasha Chakra. Implementation: AI-assisted (Claude), directed and reviewed by Adyasha Chakra.

### Overview

Shelf Index is a free, no-sign-up web audit that shows how Google's Gemini recommends a brand when shoppers ask for advice, what real customers say about that brand, and where the two disagree. Every finding links to its source. V1.1 has been live since 30 Nov 2026. A redesigned V2.1, with a 12-page printable report, is approved and sits on the development branch, not yet released.

### The problem

Shoppers now ask AI assistants which brand to buy. A brand can be loved by its customers and still go unmentioned by AI, or recommended by AI while customers complain. The tools on the market measure what AI engines say, often across many engines, for a monthly fee. In my research, none set that beside independent customer opinion in one report. \[Your own account of why this mattered to you.\]

### Research and the opportunity

I studied eight competitors, from Semrush and Ahrefs to two specialist consultancies, EcomIndex and BeautyGeo. The opportunity was not more engines or more tracking: it was explaining *why* AI and people see a brand differently, with evidence a marketer can check.

### Vision and strategy

The product follows one chain: discovery, evaluation, perception, comparison, opportunity, action. I chose an evidence-first position: an audit that shows the perception gap, rather than a broad platform with thin data. Search, commerce, other AI engines and integrations stay on the roadmap, deferred, not dropped.

### Requirements and constraints

- **$0 to run:** free tiers only, no paid fallback, and a clear stop message at any limit.
- **Three separate scores:** never blended into one number (my decision, 14 Nov 2026).
- **No fabricated zeros:** missing data is shown as missing.
- **No overclaiming:** no recommendation claims a cause or a business result it cannot show.

### Evidence methodology

Gemini answers eight shopper questions without being told the brand. Public opinion comes from reviews, Reddit threads and YouTube comments, labelled positive, mixed or negative, with neutral read but not counted. The brand's own pages are checked against the same questions with quotes verified in code. Recommendations are screened before display: a fix with no traceable evidence, or one that asserts a cause, is dropped; an overstated explanation is replaced by a notice.

### Design

I directed seven design rounds in two days, rejecting six complete directions before choosing a charcoal, pink and orange system with Inter Tight and a logo built from my own hand-drawn face. I then compared the prototype report with the first built version, scored them 48 and 40 out of 60, and set the rules for the rebuild: a labelled perceptual map, the engine's own opinion classes, and 12 pages plus an evidence appendix.

### How it was built

I set requirements, reviewed every change and approved every merge. Claude, an AI assistant, wrote and tested the code under that direction, working in small reviewed pull requests with protected branches and required checks. \[Your view of what directing an AI implementation taught you.\]

### Testing and validation

891 automated tests pass on the current development build (15 Dec 2026). One approved live audit validated V1.2 on 13 Dec. Accessibility checks on 15 Dec found issues that are now on the pre-release list.

### Trade-offs and limitations

- One AI engine, asked once per question, so scores move between runs.
- Reddit reaches the audit only through web search.
- Reports are kept seven days, and history lives in the visitor's browser.

Each is disclosed in the product.

### Status and roadmap

- **Live:** V1.1.
- **Approved, in development:** V2.1.
- **Next:** six evidence features approved for specification, starting with showing when AI cautions against a brand.
- **Deferred:** search, commerce, other AI engines and repeated runs.

### What I learned

&#91;Adyasha Chakra to write.\]

### Artefact checklist

| Artefact | Source | Ready? |
| --- | --- | --- |
| Home hero (V2.1) | Preview or local build screenshot | Capture after release, or label "development build" |
| Report overview, perceptual map, opinion units | Example report (illustrative data, labelled) | Yes, from `/example` |
| 12-page report pages 1, 6, 12 and a framed appendix sheet | `example-report.pdf` delivered 15 Dec | Yes |
| Mobile menu at 390 px | Browser capture, 15 Dec | Yes |
| Design rounds 3, 6, 7 boards | Prototype artifacts | Yes |
| Prototype vs website review (48/60 vs 40/60) | Claude Doc 8wDJGdYvCpsEQpJtx5jfLu | Yes |
| Diagrams: evidence pipeline, overclaim screening, module relationships | `docs/diagrams/*.mmd` | Yes |
| Decision records PD-01, PD-24, PD-28 | Decision log | After PD-23 to PD-30 are appended |
| Test evidence: CI on `94ad82e`, 891 tests | GitHub Actions, local run | Yes |
| Competitor matrix | 15 Dec assessment | Yes |
| Live audit result | V1.2 Sulwhasoo report (expires 20 Dec 2026) | Capture before it expires |

## Decisions still requiring your approval

1. **Live verification:** one Preview audit on `94ad82e` (a curated category), and optionally a second in a written category, to clear the release blocker. Each uses one of the day's free audits.
2. **Pre-release fixes:** approve code fixes for must-fix items 3 to 5 (confidence label, two contrast issues, Privacy page text) and the DEPLOY.md update (item 2); these are small changes on `v1.2-development`.
3. **Release timing:** whether to release before about 30 Dec 2026, while Instant Rollback to V1.1 is still possible.
4. **PRs:** revise and merge #12 now as the canonical tracker; hold #13 to #15 until after the release; correct #14's Google-Extended entry.
5. **Documentation:** approve committing the prepared `docs/` set (21 files, plus the export of this doc) to `v1.2-development`, and appending PD-23 to PD-30.
6. **Report additions:** whether F1 to F6 may ever appear in the locked 12-page report, or stay in the module views.
7. **F2 scoring:** keep the product page check unscored, or later adopt the handover specification's weighted score.
8. **Case study:** your origin story, what you learned, and the mission wording marked PROPOSED.
