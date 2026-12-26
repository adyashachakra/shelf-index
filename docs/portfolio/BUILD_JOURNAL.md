# Shelf Index: build journal

The development record of Shelf Index, in order, by version and milestone. Shelf Index is a free, public brand audit
conceived and led by Adyasha Chakra as founder and product lead.

**Roles**
- **Product leadership: Adyasha Chakra.**
  - Conceived the product and identified the problem it addresses.
  - Set its vision, requirements, goals and constraints.
  - Made the product decisions, prioritised improvements and set the development roadmap.
  - Directed testing, quality, security and release-readiness decisions.
  - Kept the authority to accept, defer or reject every proposal.
- **AI-assisted implementation: primarily Claude.** Claude worked to Adyasha Chakra's direction. It wrote code, tests
  and documents, investigated problems and made technical recommendations. Adyasha Chakra evaluated these, challenged
  choices where she disagreed, and decided what was accepted.
- **ChatGPT:** Adyasha Chakra also used ChatGPT for analysis, critique and problem-solving where applicable. Those
  conversations are not in the repository or project records, so this is *not independently verified*.
- **Personal coding:** the Git history doesn't establish that Adyasha Chakra hand-wrote the code, and this journal
  doesn't claim it.

**How to read this journal**
- Every date, commit, pull request and number here comes from the Git history of
  `github.com/adyashachakra/shelf-index`, its pull requests and CI runs, or a written project record made at the time.
- Statements are labelled where the line between people and tools matters:
  - **Decided by Adyasha Chakra:** product direction, rules, priorities and approvals she gave.
  - **AI-assisted implementation:** code and documents produced with Claude, working to Adyasha Chakra's requirements
    and direction, and evaluated by her before acceptance.
  - **Verified:** checked by tests, CI, deployment records or a live audit.
- See `AI_WORKFLOW.md` for how that division of work operates, and `RELEASE_HISTORY.md` for the release table.
- Anything that could not be checked against a record is marked *not independently verified*.

---

## The idea

**The problem.** Shoppers increasingly ask AI assistants which brands to buy. A brand manager therefore has two
questions that are hard to answer cheaply:
- what real customers say about the brand;
- what an AI model says when a shopper asks for a recommendation in the brand's category.

The gap between the two is a strategic signal. Today, answering either question usually needs paid social-listening
tools or manual research.

**The product (Decided by Adyasha Chakra, Nov 14–15 2026).** A free, public web tool. Anyone enters a brand and picks a category
(skincare, clothing, homeware, cookware, marketing agencies, or "Other"). The tool returns an evidence-backed report
with:
- three separate scores: Gemini API recommendation visibility, audience perception, and content gap severity;
- each score with a confidence level, or an explicit "insufficient data";
- competitors, the gaps between perception and positioning, and a prioritised list of fixes;
- every finding citing the evidence it rests on.

Proposition used in the project notes: *"What do people say about your brand, what does AI say about it, and where is
the gap?"*

**Intended users.** Brand and marketing managers, strategists and students who want a quick, honest first read on a
brand without paying for tools. It is also a public portfolio piece showing product, marketing and technical
judgement.

**Ground rules Adyasha Chakra set at the start** (recorded Nov 15, 2026):
- **$0 to build and run.** Free tiers only; no card on any account; never enable billing.
- **Official APIs only.** No scraping of Reddit, Instagram or TikTok.
- **Keys stay in Vercel.** API keys live only in Vercel environment variables, never in chat or on GitHub.
- **Hard limits.** Daily and monthly caps on usage.
- **Honest metric name.** The metric is always called "Gemini API recommendation visibility". It never claims to
  measure all AI assistants or the consumer Gemini app.
- **No unsupported claims.** No causal or commercial claims without data.

**Stack (specified by Adyasha Chakra):**
- Next.js App Router, TypeScript, Tailwind CSS and Recharts;
- Upstash Redis on Vercel Hobby;
- the Gemini API (free tier), Tavily search and the YouTube Data API.

---

## V1.0: first live version (15–16 Nov 2026)

**Product direction and AI-assisted implementation.**
- Shelf Index was developed through AI-assisted implementation, primarily using Claude, working to Adyasha Chakra's
  product vision, requirements and direction.
- Adyasha Chakra defined the product, directed the development process and evaluated the resulting implementation.
- She uploaded the first version to GitHub through the website (commit `9bd4f81`, "Add files via upload", 82 files),
  deployed it on Vercel and ran its first live audit.

**Decided by Adyasha Chakra (Nov 14):**
- a fixed set of 8 shopper questions per category;
- the top three competitors taken from Gemini's answers;
- a fictional, clearly labelled example report ("Northmere Skin");
- three separate scores, never blended;
- visibility placement credits 1.00 / 0.85 / 0.70 / 0.55 / 0.45 / 0.35, and 0.20 for named but not recommended;
- customers weighted 1.0 and creators or publications 0.5 in perception;
- a content-gap checklist where "clear" or "partial" needs a quote from a retrieved page;
- atomic limits: 2 audits a day, 1 per visitor, an 800-credit monthly Tavily ceiling and a 7-day cache;
- every insight must cite real evidence or be reported as "cannot be assessed".

**Verified:**
- The site went live on 15 Nov 2026 (about 12:15am ET).
- The first real audit (Cetaphil, Skincare) completed in about 65 seconds, using 16 Gemini requests and 9 Tavily credits.
- Scores: visibility 11, perception 76, content gap 55.
- On 16 Nov, Production limits were restored from the testing weekend's 4/4 to 2 audits a day and 1 per visitor. A
  redeploy created Production deployment `3iP66wUZ9`, later the V1.0 rollback target.

**The release rule Adyasha Chakra set on 15 Nov.** It governs every later step:
- the original version must stay untouched and recoverable;
- new work goes on its own branch and its own Vercel Preview and is tested there;
- nothing reaches `main` or Production without her explicit approval.

Branch `backup-v1.0-original` was created at `9bd4f81` and has not moved since.

---

## V1.1: from a working prototype to a trustworthy tool (15–30 Nov 2026)

V1.1 was driven by Adyasha Chakra's close reading of live reports. She identified the problems, set the priorities
for each round, and decided which proposals to accept, change or defer. Each round followed the same loop:
1. a live audit on a Preview;
2. her review of what the report claimed against what the evidence showed;
3. a written proposal, and her decision;
4. a patch with tests;
5. Preview validation.

### Round 1: fixes from the Cetaphil review (15 Nov)
Commits `0569b43`, `d35ca16` (adds the first 56 tests) and `a4c71a0`, on branch `v1.1-cetaphil-fixes`.

**Problems Adyasha Chakra found** in the first report:
- price-tier questions decided on thin evidence;
- source counts written by the model;
- claims marked "supported" by quotes that were not about the brand;
- overclaiming recommendations.

**Changes:**
- price-tier questions are decided by a code rule that needs a source's own words;
- counts come from code, never from the model;
- claims need a quote about the brand;
- recommendations are labelled "Hypothesis to test, not a measured result" and pass a wording screen.

**Lesson recorded:** three runs of the same brand gave content gap 55 / 78 / 33 with the same formulas. Scores can vary
between runs because the retrieved evidence and model-generated inputs can change, even when the scoring formulas
remain unchanged. Reports were later changed to label each score a single-audit estimate (patch 3, below).

### Rounds 2–4: evidence quality (patches 3 to 6b, 15–16 Nov)
Commit `7c18acb` (patch 3) on branch `v1.1-patch-3`, then `6ae0f48` and uploads `e6c877a` to `8ed95d6` on branch
`v1.1-patch-4`.
- Evidence relevance classes; uncertain items are left out of the content-gap score rather than counted.
- Each score is labelled a "single-audit estimate" (patch 3).
- Price tier needs a source independent of the brand (press releases are set aside).
- A brand's own statements about effectiveness or expert endorsement count at most as "Touched on, brand claim".
- Older saved-report formats stay readable.

### Round 5: identity and look-alike brands (patches 7 and 8, 16–17 Nov)
Commits `552b8af` and `6e66a65`, on branch `v1.1-patch-4`.

**Trigger:** a COS audit accidentally run in Skincare (an operator mistake). Gemini didn't recognise COS there, and the
evidence was about COSRX and other look-alikes, yet visibility showed 0 with "High confidence". Adyasha Chakra chose to
keep it as a documented category-mismatch experiment.

**Changes:**
- identity and category checks before any research is spent;
- an early stop with a refund under the existing policy;
- strict short-name matching;
- mixed-brand evidence (for example "COS to COSRX") is never counted;
- a form confirmation step.

### Round 6: Gemini request accounting and a hard ceiling (19 Nov)
Commits `392d3eb` and `2521d7a`, branch `v1.1-gemini-request-accounting`.
- Every outbound Gemini request passes one atomic Redis (Lua) step that checks limits and counts it before it is sent.
- One audit may send at most 60 Gemini requests. An audit that hits the ceiling keeps its finished steps, marks the rest
  unavailable (never zero) and is not cached.
- **Decided by Adyasha Chakra:**
  - the ceiling value;
  - not caching ceiling-hit reports;
  - a synthetic test fixture, keeping a real report out of the public repository;
  - two separate commits.
- For the test fixture, she chose a different option from the one first proposed.

### Round 7: evidence-quality refinements, formats 9 and 10 (19–23 Nov)
- Report format 9 (`e7f81e6`, 23 Nov) was committed on branch `v1.1-evidence-quality-format9`.
- Then PR #1 merged `v1.1-format9-cos-id-fix` into that branch on 23 Nov, with commits `8885362` (the "ID:" fix) and
  `96d5e4e` (report format 10). GitHub records `96d5e4e` as the merge commit.

A live COS audit showed false mixed-brand exclusions (for example a company-profile field "COS ID:" read as a
different brand). The look-alike rule was narrowed, and the exact triggering text is now shown under "Found but not
counted". Report format 10 stops a cached format-9 report from being reused after the fix.

### Release hardening (24–30 Nov)
Branch `v1.1-release-hardening`.

| Commit | Change |
|---|---|
| `7d7ea13` | A degraded Gemini report can no longer replace a valid cached report |
| `22bb3fe` | An optional Redis key namespace (`SI_KEY_NAMESPACE`) keeps Preview audit state apart from Production's. Provider quota counters stay shared on purpose |
| `cee9ee5`, `2099937` | A reproducible Node 26 dependency baseline and a GitHub Actions CI workflow (type checks, tests against a real Redis, UI smoke render, production build, signature verification, vulnerability gate) |
| `ec73a3b` | Zod upgraded to 4.6.7, resolving advisory GHSA-mrhx-c7xc-m3w5. The per-visitor identifier changed from an unkeyed SHA-256 to HMAC-SHA-256 with a server-side secret. Privacy page and documentation corrected |
| `d827ff3`, `6ae4b0b`, `259ca40` | Test robustness, the release and rollback runbook, and a fix to a conflicting redeploy instruction found in the final pre-merge audit |

Adyasha Chakra set the release-readiness conditions for this work:
- she approved the security and privacy changes (the Zod upgrade and the keyed visitor identifier);
- she approved branch protection;
- she reviewed a final pre-merge audit before deciding to merge.

Branch protection for `main` (ruleset "Protect main") was created on 30 Nov, with these rules:
- pull request required;
- the CI check "Verify on Node 26" and the Vercel check required;
- no bypass.

### V1.1 release (30 Nov 2026)
- **Before merging:**
  - a final pre-merge audit found two operational issues (H1, H2); H1 was fixed and H2 verified clear;
  - a read-only check confirmed no Production audit was in flight.
- **Decided by Adyasha Chakra:** she approved the merge in writing.
- **The merge:** PR #2 (`v1.1-release-hardening` → `main`) was merged with a merge commit at 21:15 UTC: `2e89df6`, 112
  files.
- **Deployment:** Vercel built Production deployment `ErR3Bcc9J`.
- **Rollback:** V1.0 deployment `3iP66wUZ9` became the immediate rollback target. It stays reachable through Instant
  Rollback only while it is the immediately previous Ready Production deployment. The next successful Ready Production
  deployment, whether triggered by a merge to `main` or a redeploy, ends that immediate rollback route. The route was
  checked on 30 Nov (it showed as "Previous"). See `RELEASE_HISTORY.md`.
- **Verified:**
  - the site, `/api/health` (one approved call) and a controlled Production audit;
  - Sulwhasoo, Skincare, approved by Adyasha Chakra: 11 of 11 stages, 18 Gemini requests, 9 Tavily credits, no warnings;
  - scores: visibility 0, perception 90, content gap 72.

### What the Sulwhasoo audit taught (1 Dec)
The audit worked, but Adyasha Chakra's review found report-quality issues. They became the V1.2 plan:
- a complaint theme citing a source that said the opposite;
- an evidence quote that didn't show the supporting passage;
- a distribution claim rejected with a price-level reason;
- a document-sharing site (scribd) used as evidence;
- no statement that the questions had no market specified, which matters for an international brand.

---

## V1.2: evidence integrity and clarity (1 Dec 2026 onward)

**Plan.** The V1.2 development plan was prepared with Claude, read-only, on 1 Dec, at Adyasha Chakra's request. It has
six workstreams in milestones M1 to M5, with decisions D-A to D-E. Adyasha Chakra authorises milestones one at a time
and sets the scope of each when she authorises it. For M2 that included the exact market-disclosure wording.
**Decided by Adyasha Chakra:**
- **D-A:** keep the V1.0 rollback option and don't release before revisiting around 16 Dec;
- **D-C:** approved the low-quality domain list;
- **D-E:** a budget for Preview validation audits, with each audit approved separately.

**Branch strategy:**
- an integration branch `v1.2-development` with its own ruleset ("Protect v1.2-development", created 1 Dec);
- one short-lived branch and PR per milestone.

### CI for development pull requests (PR #4, 1 Dec)
A one-line workflow change so pull requests into `v1.2-development` run CI. Merged as `cc4897c`.

**Lesson:** GitHub runs `pull_request` workflows from the PR's merge commit. An older merge commit didn't contain the
new trigger, so closing and reopening PR #3 had to wait for GitHub to refresh it. This is documented in the project
records.

### M1: evidence integrity (PR #3, merged 1 Dec)
Commit `8ddab71`; merge `61aa9af`.
- **D1:** complaint and praise themes keep only evidence whose own sentiment fits the theme.
- **D2:** "between the lines" quotes show only the verified supporting passage, never the first 200 characters of an
  item.
- **D3:** the price-level gate no longer fires on retailer phrases such as "high-end department stores" unless the claim
  is about pricing.
- **Tests:** 15 new tests, including a replay of an anonymised excerpt of the Sulwhasoo audit. 800 of 800 passing.

### M2: clarity (PR #5, merged 1 Dec 2026)

**Outcome (verified).**
- PR #5 (`v1.2-m2-clarity` → `v1.2-development`) was merged with a merge commit on 1 Dec 2026 at 18:07 UTC: `8b3dbb8`,
  4 commits, 30 files.
- The merged files are identical to the merge result tested by CI before the merge.
- Post-merge CI on `8b3dbb8`: 817 of 817 tests passed, production build compiled, 0 vulnerabilities.
- Vercel built `8b3dbb8` as a Preview (Ready).
- Production stayed on V1.1 (`main` @ `2e89df6`). No Production deployment and no live audit was run.

**What changed for users of a report.**
- **E4:** document-sharing sites (for example scribd and slideshare) are excluded from evidence searches, and dropped if
  returned, subdomains included.
- **E8:** a market disclosure beside the visibility score, in "What Gemini says" and in the limitations.
- **E3:** YouTube videos shown by title and channel.
- **E9:** limit messages that name the reset time (midnight Pacific).
- **E6:** a clear message for brand names in non-Latin script.
- **C1–C3:** DEPLOY.md clarifications on the rollback route, the planned removal of the old visitor identifier, and
  the quota time zone.
- **Not changed:** scoring, the report format and provider usage.

**1. Product judgment (Adyasha Chakra).**
- **Scope:** she scoped M2 to E4, E8, E3, E9, E6 and the DEPLOY.md items, from the roadmap review of the Sulwhasoo
  audit. The evidence-origin note (E10) was left out of M2.
- **Source quality:** she approved the list of low-quality document-sharing domains (decision D-C), keeping it narrow
  rather than excluding whole domains such as `.edu`.
- **Market disclosure:** she set its exact wording, so a report says plainly that no market was specified rather than
  implying a global measurement.
- **Constraint:** none of this could change scoring, the report format or the number of provider requests.

**2. Evidence quality and honest limits.**
- **Observations that informed the decisions:** these came from the controlled Sulwhasoo Production audit (run on
  30 Nov 2026 US time; the report is dated 1 Dec in UTC) and its review:
  - a marketing plan uploaded to a document-sharing site (scribd) was used as claim evidence;
  - a YouTube channel name could read like a generic label;
  - nothing told the reader that the AI questions carried no market.
- **The response:** M2 addresses each of these in the report: it excludes such sources at the search, labels videos by
  title and channel, and states the missing market as a limitation instead of leaving it implicit.
- **No outcome claim:** at merge, M2 had not been validated by a live audit; the 13 Dec criterion 8 audit later showed
  the market disclosure and domain exclusions working. It makes no claim about improved brand results, report accuracy
  or user outcomes.

**3. Technical oversight (Adyasha Chakra directing; implementation by Claude).**
- **Claude's role:** Claude implemented the changes and tests to a written brief that listed what may and may not
  change.
- **Her review of the portfolio documentation:** she reviewed each of the five portfolio documents in turn. She
  directed corrections to attribution, release status, PR #1 history and the V1.0 rollback conditions before
  approving them.

**4. Test reliability.**
- **The failure:** after a documentation-only commit, CI failed 25 tests that had passed hours earlier.
- **Investigation and technical diagnosis (Claude).** Claude traced the failures to two causes, both pre-existing in
  the test setup rather than in the product:
  - the research depth is paced over the days left in the month, so on 1 December the simulated audits ran at a
    reduced depth;
  - one test's "30 hours ago" crossed a month boundary.
  Claude then implemented the test-only correction:
  - a fixed test budget in seven files;
  - fixed dates in the reservations test.
- **Acceptance conditions and approval (Adyasha Chakra).** She authorised the investigation and set the conditions for
  any fix:
  - test-only changes;
  - deterministic dates where possible;
  - no weakened or deleted assertions;
  - no change to the app's quota logic.

  Before approving the commit, she required a further review confirming that the real 800-credit ceiling and
  quota-exhaustion tests were unaffected. She then approved the commit and push.
- **Result:** after the fix, all 817 tests passed in CI on the same calendar date that had failed.

**5. Release management.**
- **Final review:** before merging, Adyasha Chakra commissioned a final review of all 30 changed files. It covered
  checks tied to the exact PR head, findings labelled verified, inferred or not verified, and a readiness verdict.
- **Merge:** she then authorised the merge into `v1.2-development` only, with a merge commit pinned to the reviewed
  head (`a6892fa`).
- **After the merge:** the merge was checked against the tested result, CI and the Vercel Preview were confirmed, and
  Vercel's Production deployment list was confirmed unchanged.
- **Production timing:** the V1.2 release to Production remains a separate decision, held under D-A.

**Follow-ups noted at merge (non-blocking).**
- **Documentation maintenance:** some portfolio entries written while PR #5 was open still describe it as open, and
  need reconciling with the merge result. This is a documentation task, not a product change (done in PR #6).
- **Test quality:** one M2 test (the format-10 check) only checks an object it builds itself, so it adds no real
  coverage. It is a candidate for a later test-quality change (replaced in M3, PR #9).

See `RELEASE_HISTORY.md` for the earlier CI runs on the PR.

### After M2 (1–13 Dec 2026)
PR #6 (documentation), B1 (PR #7), B2 (PR #8), M3 (PR #9), N1 (PR #10) and the 13 Dec criterion 8 acceptance audit
are recorded in `RELEASE_HISTORY.md`; this journal's narrative for them has not been written yet.

---

## Current status (13 Dec 2026)

| Item | State |
|---|---|
| Production | V1.1 (`main` @ `2e89df6`, deployment `ErR3Bcc9J`) |
| Integration branch | `v1.2-development` @ `b654027`: M1, M2, B1, B2, M3 and N1 merged (PRs #3 to #10); development only, not released to Production |
| V1.2 acceptance | Criterion 8, one approved Preview audit (Sulwhasoo, Skincare, 13 Dec 2026), passed. See `RELEASE_HISTORY.md` |
| Deferred beyond V1.2 | M4 (optional market selector) and M5 (transliteration of letters such as ø and ß), by Adyasha Chakra on 5 Dec 2026 (ET); not implemented |
| V1.2 release | Not scheduled; to be decided around 16 Dec 2026 (D-A), with the release-day checks in DEPLOY.md |

## Lessons that changed direction
- **Read the report like a sceptic.** Most V1.1 work came from checking each sentence of a live report against its
  cited evidence, not from crashes.
- **Single runs vary.** Scores are labelled as estimates. Methodology changes are judged on evidence, not on one run's
  score movement.
- **Identity first.** An audit should stop cheaply when the brand cannot be identified, rather than produce a confident
  zero.
- **Cost controls need accounting.** A request ceiling only works if every request is counted before it is sent.
- **Recovery is a feature.** V1.0 stayed recoverable through the V1.1 release, and the release runbook was corrected
  before the merge, not after.
