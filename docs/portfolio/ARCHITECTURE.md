# Shelf Index: architecture

How Shelf Index is built, as implemented on `v1.2-development` at `b654027`, with M1, M2, B1, B2, M3 and N1 merged
(PRs #3, #5, #7, #8, #9 and #10). These are not yet released: Production runs V1.1 (`main` @ `2e89df6`).

**Scope:**
- Every component named here exists in the repository. File paths are given so each statement can be checked.
- Work not implemented, including M4 and M5 (deferred beyond V1.2), is listed separately at the end and is **not**
  described as implemented.

## 1. Overview

```
 Visitor's browser                      Vercel (Hobby)                                External services
 ─────────────────                      ──────────────                                ─────────────────
 Home page form  ──POST /api/audits──▶  Validate input, check limits,        ──────▶  Upstash Redis (REST)
 (brand+category)                       reserve quota, create job                     jobs, reports, counters,
                                                                                      Lua scripts for limits
 Audit progress  ──POST …/advance──▶    Run the next stage(s) for ≤60 s,     ──────▶  Gemini API (free tier)
 page (polls)    ◀── progress ──────    save progress, return snapshot       ──────▶  Tavily search
                                                                             ──────▶  YouTube Data API
 Report page     ──GET /report/{id}─▶   Load saved report (server render)
```

**How a report comes together.** A visitor names a brand and a category.
- **Gemini** (Google's AI model) is asked eight shopper questions without being told the brand, so the answers show
  whether the brand is recommended on its own. Gemini is also asked to describe the brand and, later, to label the
  evidence that was found.
- **Tavily** (a web search service) and the **YouTube Data API** gather what customers, reviewers and creators say,
  plus pages from the brand's own website.
- **AI generates the inputs; code controls the calculations.** Gemini produces structured answers and analysis, which
  the application validates. Evidence is checked against retrieved sources, and the three scores are calculated using
  fixed formulas.
- **Redis** stores the audit's progress between steps, the finished report (kept 7 days), and the counters that keep
  the free tool within its daily and monthly limits.

- **Framework:** Next.js App Router (Next.js 16, React 19), TypeScript, Tailwind CSS 4, Recharts for charts. Node 26
  is pinned in `.nvmrc` for CI.
- **Hosting:** Vercel Hobby plan. `main` deploys to Production; every other branch gets a Preview deployment.
- **State:** Upstash Redis through its REST API (`lib/clients/redis.ts`). There is no other database.
- **Validation:** every structured Gemini response the pipeline uses is parsed with a Zod 4 schema before any other
  code reads it. There are nine response types: shopper answers, brand profile, generated questions, evidence labels,
  site analysis, claim verdicts, competitor labels, synthesis, and fixes (`lib/audit/prompts.ts`,
  `lib/validation/model-output.ts`).
  - Malformed list entries are dropped and text is trimmed and capped.
  - The schemas check shape, not truth: quotes and cited evidence are verified separately (section 5).
  - Not Zod-validated: Tavily and YouTube API responses, which are read with explicit type checks in
    `lib/clients/tavily.ts` and `lib/clients/youtube.ts`, and the health check's model-availability request, which
    uses only the HTTP status.

## 2. Frontend

| Path | Role |
|---|---|
| `app/page.tsx`, `components/AuditForm.tsx` | Landing page and form: brand, category (or a typed "Other" category), and a review step before anything is spent |
| `app/audit/[id]/page.tsx`, `components/AuditProgress.tsx` | Progress page. It calls `POST /api/audits/{id}/advance` repeatedly and shows the eleven stages |
| `app/report/[id]/page.tsx`, `components/report/*` | The report: score cards, "What Gemini says", audience perception, content gaps, disconnect, between the lines, competitors, fix list, sources and methodology |
| `app/example/page.tsx`, `lib/report/example-report.ts` | A clearly labelled, invented example report, so visitors can see a report without spending quota |
| `app/privacy/page.tsx` | What is stored, for how long, and which providers receive what |

The report is rendered on the server from the saved report object. All text is escaped by React; no raw HTML is
injected.

## 3. Backend (API routes)

| Route | What it does |
|---|---|
| `POST /api/audits` (`app/api/audits/route.ts`, 30 s) | A per-instance courtesy throttle, then input validation, then `startAudit` (cache check, quota reservation, job creation) |
| `POST /api/audits/{id}/advance` (60 s) | `advanceJob`: takes a per-audit lock and runs stages until about 60 s are used, then saves and returns a progress snapshot |
| `GET /api/audits/{id}` | Progress snapshot |
| `GET /api/health` | Configuration status (names, never values), Redis reachability, quota counters, one cached model-information call |

An audit runs as many short requests rather than one long one, which fits within Vercel Hobby's function time limits.
The job ID holds 96 random bits.

## 4. The audit pipeline

`lib/audit/job.ts` (`STAGE_ORDER`) and `lib/audit/stages/*`. Each stage saves its output to the job record in Redis, so
an interrupted audit resumes where it stopped.

| # | Stage | External calls | Output |
|---|---|---|---|
| 1 | questions | Gemini only for a typed-in "Other" category (cached 30 days) | The 8 shopper questions (`lib/audit/questions.ts`) |
| 2 | profile | 1 Gemini call | Gemini's description of the brand, whether it recognises the brand, the official domain, checkable claims |
| 3 | audience | Tavily: Reddit-restricted search and an open-web reviews search | Discussion and review evidence, then the identity decision (stop early if the brand can't be identified) |
| 4 | ask | 8 Gemini calls, brand-blind, no web search | Answers, recommended brands, positions |
| 5 | youtube | YouTube Data API | Video titles and descriptions, top comments |
| 6 | perception | 1 Gemini call | Per-item labels (relevant, voice, sentiment, same business) and praise and complaint themes |
| 7 | website | Tavily, restricted to the brand's domain | Brand pages; product lines; checklist verdicts with quotes; the signature-claim question to Gemini |
| 8 | claims | Tavily, open web; 1 Gemini call | Each claim: supported, contradicted or unverified, with a quote |
| 9 | competitors | Tavily, one search per competitor; 1 Gemini call | Competitor visibility and light sentiment |
| 10 | synthesis | Gemini | Disconnect, positioning tensions, recommendations (each must cite evidence) |
| 11 | finalize | none | Scores in code; the report assembled and saved |

A typical audit sends about 16–18 Gemini requests and spends 9 Tavily credits (observed in live audits).

## 5. Evidence retrieval and validation

**Search (Tavily)** (`lib/clients/tavily.ts`): basic depth (1 credit per search), no automatic parameters.
- Open-web searches exclude social platforms (`SOCIAL_DOMAINS`) and, from M2, low-quality document-sharing sites
  (`LOW_QUALITY_DOMAINS`). Both are in `lib/evidence/normalize.ts`.
- Results from excluded domains or their subdomains are also dropped after the search
  (`lib/audit/evidence-builders.ts`).

**Brand matching** (`lib/evidence/brand-match.ts`, `identity.ts`):
- names are compared after Unicode folding;
- short names follow strict look-alike rules;
- a result naming the brand together with a look-alike ("COS to COSRX") is set aside, never counted, and shown under
  "Found but not counted" with the text that triggered it.

**Quote verification** (`lib/evidence/quotes.ts`): a quote counts only if it appears in the retrieved text of the
source it is attributed to.

**Themes** (`lib/evidence/themes.ts`, V1.2 M1): a complaint or praise theme keeps only items whose own sentiment fits
it, needs at least two supporting items, and keeps a quote only from a supporting item.

**Complaint passages** (`complaintPassagesFor` in `lib/evidence/themes.ts`, V1.2 M3 and N1): the "complaint as fact"
and "positioning contradicts experience" checks show, as an excerpt, only the verified quote of the complaint theme
that shares the most evidence with the finding. A tie or no shared evidence shows no excerpt; other cited items are
listed without one.

**Product-range exclusions** (`lib/evidence/range-exclusion.ts`, V1.2 M3): a shopper question is left out as outside
the brand's product range only on an explicit statement, quoted in full (at least 4 words), from a page on the brand's
own domain: a negated offer verb ("we do not sell…", "no longer offer…") or "… is not available" within 8 words of
the category term, which must also appear in the question, with no hedge and no reasoning from absence. If Gemini
judged a question out of range but no such statement was found, the question is counted and marked "range verdict
not used". Price-tier exclusions keep their separate rule (below).

**Price rules** (`lib/evidence/price.ts`):
- price tier needs a source independent of the brand;
- a claim about price level needs that level in the quoted words;
- retailer phrases ("high-end department stores") don't trigger the price gate unless the claim is about pricing (M1).

**Other rules:**
- disclosed sponsorship is flagged (`lib/evidence/sponsorship.ts`);
- a wording screen replaces known overclaiming phrases in model-written text (`lib/evidence/overclaim.ts`).

## 6. Scoring (in code, `lib/scoring/*`)

| Score | Formula | Insufficient data when |
|---|---|---|
| Gemini API recommendation visibility (`visibility.ts`) | 100 × Σ credit ÷ counted questions. Credit by position: 1.00, 0.85, 0.70, 0.55, 0.45; lower 0.35; named, not recommended 0.20; absent or cautioned 0. A failed answer is missing data, not zero; a question is excluded as outside the brand's range only on a quoted explicit statement from the brand's site (product range) or independent price-tier evidence | Fewer than 5 counted questions |
| Audience perception (`perception.ts`) | round(100 × (positive + 0.5 × mixed) ÷ (positive + mixed + negative)) on weighted counts: customer 1.0; creator, publication, unclear 0.5 | Fewer than 8 counted opinions or 3 distinct sources |
| Content gap severity (`content-gap.ts`) | round(100 × points ÷ checklist size); not found in the pages read 1.0, touched on 0.5, clear 0 | Site not identified, fewer than 3 readable pages, or fewer than 4 checklist items |

- Each score carries a confidence level based on sample size and diversity (`confidence.ts`).
- The three scores are never averaged.
- Model output never writes counts; code computes them.

## 7. Reports, caching and Redis

**Report format:**
- reports carry a format number (`REPORT_FORMAT_VERSION`, currently 11 on `v1.2-development`, from V1.2 M3; V1.1 in
  Production writes 10);
- formats 2–11 stay readable (`lib/cache/reports.ts`); nothing is migrated;
- a format change also changes the cache namespace, so an older report is never reused after a methodology change;
- format 11 adds optional fields (the quoted explicit exclusion, "range verdict not used" flags, and a typed audit
  notice); V1.1 reads formats 2–10 only, so after a rollback to V1.1 format-11 reports are hidden, not deleted.

**Audit notice** (`lib/report/audit-notice.ts`, `components/report/AuditNotice.tsx`, V1.2 M3): each warning carries a
code. The notice is headed "This audit is incomplete" when a stage failed or was cut short, and otherwise "About this
audit's coverage" (an optional source skipped, reduced research depth, or an informational note such as fallback
questions). A clean audit shows no notice.

**Variance disclosure** (`lib/report/disclosures.ts`, V1.2 M3): the score cards and the methodology section state that
each score comes from a single audit and can differ from run to run.

**Keys** (`lib/cache/keys.ts`):

| Key | Purpose |
|---|---|
| `si:report:v{format}:{id}` | The saved report, kept for `CACHE_DAYS` (default 7) |
| `si:cache:v{format}:{category}:{brandKey}` | Pointer to the latest good report for a brand and category |
| `si:job:{id}`, `si:lock:{id}`, `si:inflight:{cacheKey}` | Job record (about 26 h), per-audit lock, one audit per brand at a time |
| `si:resv:{id}`, `si:resv-active` | Tavily credit reservations and their sweep |
| `si:day:{day}`, `si:visitor:{day}:{hash}` | Daily audit count and per-visitor count |
| `si:gemini:*`, `si:tavily:*` | Provider quota counters (shared across environments on purpose) |

**Preview isolation:** with `SI_KEY_NAMESPACE` set (Preview only), all audit-state keys gain a prefix such as
`si:preview:`. Production must leave it unset.

**Cache safety:** a degraded report (for example one that hit the Gemini ceiling) is saved under its ID but never
replaces the brand's cache pointer.

## 8. Quotas and provider controls

| Control | Where | Behaviour |
|---|---|---|
| Daily audits and per-visitor limit | `lib/quota/reservations.ts`, `scripts.ts` (Lua) | Defaults 2 and 1 a day; reserved atomically at start |
| Tavily monthly ceiling | same | Default 800 credits; 9 credits reserved per full-depth audit (5 reduced, 3 minimal), settled to actual spend |
| Gemini pacing | `lib/quota/gemini-limiter.ts` | `GEMINI_RPM` / `GEMINI_RPD` from the owner's AI Studio limits |
| Gemini per-audit ceiling | `lib/audit/context.ts`, `lib/config.ts` | 18 reserved per audit, hard ceiling 60; each request is counted before it is sent |
| Quota day | `lib/quota/dates.ts` | Days and months follow `QUOTA_TIMEZONE` (default `America/Los_Angeles`, when Google's free quotas reset) |
| Courtesy throttle | `lib/throttle.ts` | In-memory, per instance: 6 starts a minute per IP, 60 overall |

## 9. Privacy and visitor identification

- **Visitor identifier:** `HMAC-SHA-256(SI_VISITOR_HASH_KEY, "shelf-index|visitor|v1|<quota day>|<IP>")`
  (`lib/quota/visitor-id.ts`). The IP address isn't stored, and the identifier changes every day.
- **Fails closed:** a missing or invalid secret refuses new audits; saved reports still open.
- **Legacy identifier removed** (V1.2 B2): V1.1 also read the old unkeyed identifier for the switch-over day; V1.2
  neither writes nor reads it. Releasing V1.2 needs the release-day visitor-identifier check in DEPLOY.md.
- **Headers** (`next.config.ts`, V1.2 B1): a `Content-Security-Policy-Report-Only` header: browsers log, in their
  console, what the policy would block; nothing is blocked and nothing is sent anywhere (no reporting address).
  Enforcing it is a separate, later decision.
- **Application responses and logs:**
  - The application doesn't include IP addresses, visitor identifiers or secrets in its API responses, progress
    snapshots or health check, or in the logs it writes. Privacy tests P9–P11 cover this.
  - The application logs only through `logEvent` (`lib/log.ts`): event names, status codes, counts and timings, with
    secret values redacted from strings.
  - The courtesy throttle keeps recent request times keyed by IP address in the server's memory only. It is never
    written to Redis, responses or logs.
- **Platform logs are separate.** Vercel processes every request and keeps its own traffic logs, which can include
  visitors' IP addresses. Those logs are outside the application's control, and their retention follows Vercel's
  policies for the plan. The privacy page says so.
- **Client side:** no `NEXT_PUBLIC_` variables; no server code is imported by client components.

## 10. GitHub workflow and CI

- **Branches:**
  - `main` is Production;
  - `v1.2-development` is the V1.2 integration branch;
  - one short-lived branch per milestone;
  - `backup-v1.0-original` keeps V1.0.
- **Rulesets:** "Protect main" and "Protect v1.2-development". Both require a pull request and the checks
  "Verify on Node 26" (GitHub Actions) and "Vercel", and block force pushes and deletion, with no bypass.
- **CI** (`.github/workflows/ci.yml`) runs on pushes to `main` and `v1.*` and on pull requests into `main` and
  `v1.2-development`. On Node 26 against a real Redis service, it runs:
  1. `npm ci`;
  2. `npm ls --all`;
  3. two TypeScript checks;
  4. the full test suite;
  5. a server-side render of every page;
  6. `next build`;
  7. a clean-tree check;
  8. `npm audit signatures`;
  9. a vulnerability gate (high and critical findings block, with no exceptions).
- **Pinning:** actions are pinned to commit SHAs and the Redis image by digest. Permissions are read-only.
- **Tests** (`tests/*.test.ts`): provider calls are simulated (`tests/helpers/mock-apis.ts`). Redis and the Lua scripts
  are real, behind an Upstash REST shim.

## 11. Vercel deployments

| Environment | Source | Data |
|---|---|---|
| Production | `main` (currently `2e89df6`, V1.1) | Unprefixed Redis keys |
| Preview | Every other branch, including `v1.2-development` and milestone branches | `SI_KEY_NAMESPACE=preview`, with its own `SI_VISITOR_HASH_KEY` |

- **Rollback:** on the Hobby plan, Instant Rollback reaches only the immediately previous Ready Production deployment.
  - The V1.0 deployment (`3iP66wUZ9`) is that target. The route was checked on 30 Nov 2026, when it showed as
    "Previous".
  - The next successful Ready Production deployment, whether triggered by a merge to `main` or a redeploy, ends that
    immediate rollback route.
  - Retention is separate: 30-day retention would allow deletion from about 15–16 Dec 2026, and on 30 Nov the deployment
    was also protected as one of the last three Ready Production deployments. Retention doesn't keep the route open.
  - DEPLOY.md, V1.1 checklist, part E, has the procedure.
  - After the V1.2 release the immediate rollback target becomes the V1.1 deployment (`2e89df6`), and Instant Rollback
    can no longer reach V1.0. The V1.2 checklist in DEPLOY.md has that procedure.

## 12. Not implemented (planned or deferred)
- **Deferred beyond V1.2** (decided by Adyasha Chakra, 5 Dec 2026 (ET); not implemented):
  - **M4:** an optional market selector, a Tavily country boost and per-score limitations. Its original plan included
    a report format change; format 11 has since been used by M3.
  - **M5:** transliteration of ø, æ, ß, ł, œ and similar letters.
- **Not yet decided:** switching the CSP header from report-only to enforcing.
- **Also deferred (no milestone assigned):** market-specific question banks, dual global and local visibility,
  native-script brand names, Instagram and TikTok access.
