# Shelf Index: product decision log

The important product decisions in Shelf Index, with context, options, rationale and trade-offs.

**Who decided:** every entry says where the decision came from.
- **Adyasha Chakra (founder):** a decision Adyasha Chakra made or directed.
- **Adyasha Chakra approved an AI recommendation:** Claude proposed it; Adyasha Chakra reviewed and approved it.
- **AI technical recommendation:** proposed by Claude; not yet decided, or a purely technical choice inside an approved
  scope.

**Status:** Proposed, Approved, or Implemented (with commit or PR). Sources are the repository history and the written
project records made at the time. Options are listed only where they were documented.

---

### PD-01. Three separate scores, never one blended number
- **Context:** a brand audit could produce one headline score, but visibility, perception and content gaps measure
  different things.
- **Why it mattered:** a blended score would hide which problem a brand actually has, and would imply precision the
  data doesn't have.
- **Decision:** three scores (Gemini API recommendation visibility, audience perception, content gap severity). Each is
  calculated in code, with a confidence level or an explicit "insufficient data". There is no overall average.
- **Who:** Adyasha Chakra (founder), 14 Nov 2026.
- **Trade-offs:** less "shareable" than one number; readers must interpret three.
- **Status:** Implemented (V1.0, `9bd4f81`). The report states the scores are not averaged.

### PD-02. Name the metric for exactly what it measures
- **Context:** the visibility score comes from one Gemini model through the developer API, without web search.
- **Decision:** always call it "Gemini API recommendation visibility". Never claim it covers all AI assistants or the
  consumer Gemini app.
- **Who:** Adyasha Chakra (founder), V1 ground rules.
- **Rationale:** honesty about scope is part of the product's credibility.
- **Trade-offs:** a less marketable label.
- **Status:** Implemented; repeated in the report's limitations.

### PD-03. $0 cost, free tiers only, hard limits
- **Context:** a free public tool can be abused or can run up costs.
- **Decision:**
  - no billing on any account;
  - 2 audits a day globally and 1 per visitor;
  - an 800-credit monthly Tavily ceiling;
  - a 7-day cache per brand and category;
  - stop when free quotas run out, with no paid fallback.
- **Who:** Adyasha Chakra (founder).
- **Trade-offs:** very low capacity. Popular use would hit the daily limit quickly.
- **Status:** Implemented (atomic Redis/Lua limits). A 700-credit policy was adopted on 17 Nov but not applied; the
  ceiling is still the 800 default.

### PD-04. Every finding must cite evidence, or say "cannot be assessed"
- **Decision:** insights and recommendations that don't cite evidence from the audit are dropped or reported as
  "cannot be assessed".
- **Who:** Adyasha Chakra (founder), 14 Nov.
- **Trade-offs:** reports sometimes show fewer insights.
- **Status:** Implemented. Extended in V1.1 (claims need a quote about the brand) and V1.2 M1 (quotes must be the
  verified supporting passage).

### PD-05. Preserve V1.0, build V1.1 separately, release only with explicit approval
- **Context:** V1.0 was live and working.
- **Decision:**
  - the original stays recoverable (`backup-v1.0-original`);
  - new versions are built on their own branch and Vercel Preview;
  - no merge to `main` and no Production change without Adyasha Chakra's explicit approval.
- **Who:** Adyasha Chakra (founder), 15 Nov.
- **Trade-offs:** slower releases; more process.
- **Status:** Implemented. Followed since: Production changed only through PR #2, which Adyasha Chakra approved in writing, and PRs #3 to #10 into `v1.2-development` were also merged only on her written approval.

### PD-06. Recommendations are hypotheses, not results
- **Context:** the first live report's recommendations implied business outcomes the data couldn't support.
- **Decision:** label each recommendation "Hypothesis to test, not a measured result", with a count of its evidence.
  A wording screen replaces known overclaiming phrases, and the report says the screen isn't comprehensive.
- **Who:** Adyasha Chakra (founder), from her review of the first Cetaphil report; implementation built with AI.
- **Status:** Implemented (V1.1, `0569b43` onward).

### PD-07. Accept run-to-run variation, and say so
- **Context:** three runs of Cetaphil gave content gap 55 / 78 / 33 with unchanged formulas.
- **Options documented:**
  - accept the variance and label scores;
  - add wording only;
  - change or average the model (a scope change).
- **Decision:** keep the formulas, and label every score "Single-audit estimate", with a note that a few points'
  difference doesn't show change.
- **Who:** Adyasha Chakra approved; wording proposed by AI.
- **Trade-offs:** no averaging, so a single run can mislead a careless reader.
- **Status:** Implemented. Multi-run averaging was deferred beyond V1.2. In V1.2 M3 (PR #9) the note was replaced by the
  variance disclosure whose wording Adyasha Chakra chose: a difference between two audits, even a large one, does not
  on its own show that the brand has changed. Not yet in Production.

### PD-08. Identify the brand before spending research
- **Context:** a COS audit in the wrong category produced a confident zero from look-alike evidence.
- **Decision:**
  - check that Gemini recognises the brand in the chosen category, or that a matching website exists, before research
    stages;
  - stop early with a refund under the existing policy;
  - never count mixed-brand evidence.
- **Who:** Adyasha Chakra approved an AI recommendation, 16 Nov, with conditions.
- **Status:** Implemented (patches 7 and 8, `552b8af` and `6e66a65`).

### PD-09. A hard 60-request Gemini ceiling per audit, with accurate counting
- **Context:** retries could, in theory, consume a day's free Gemini quota.
- **Decision:**
  - count every request atomically before it is sent;
  - cap one audit at 60 requests;
  - an audit that hits the ceiling degrades gracefully, isn't cached and keeps its slots.
- **Who:** Adyasha Chakra decided the ceiling, caching and slot behaviour; the design was an AI technical recommendation.
- **Trade-offs:** a rare audit may end partial.
- **Status:** Implemented (`392d3eb`, `2521d7a`).

### PD-10. Keep real audit data out of the public repository
- **Decision:** test fixtures are synthetic, or anonymised excerpts. The real 17 Nov COS report stays in private project
  records.
- **Who:** Adyasha Chakra (founder), option (iv), 19 Nov.
- **Note:** in V1.2 M1 a short, anonymised excerpt of the Sulwhasoo audit was used, with user-post URLs replaced. This
  deliberate exception is documented in the fixture's README.
- **Status:** Implemented.

### PD-11. Privacy: a keyed visitor identifier
- **Context:** the per-visitor limit needs to recognise a visitor on the same day without storing their IP address.
- **Decision:** HMAC-SHA-256 of the quota day and the IP, keyed with a server-side secret (`SI_VISITOR_HASH_KEY`). If
  the secret is missing, new audits are refused.
- **Who:** Adyasha Chakra approved an AI recommendation (release hardening).
- **Trade-offs:** an extra secret to manage and rotate (rotation steps are in DEPLOY.md).
- **Status:** Implemented (`ec73a3b`). The transitional read of the old unkeyed identifier was removed in V1.2 B2
  (PR #8, `1ab65ee`), with a release-day safeguard in DEPLOY.md; not yet in Production.

### PD-12. Separate Preview data from Production data
- **Decision:** an optional `SI_KEY_NAMESPACE` (Preview only) isolates audit state. Provider quota counters stay shared
  on purpose, so testing can't exceed the real free quotas.
- **Who:** Adyasha Chakra approved an AI recommendation.
- **Status:** Implemented (`22bb3fe`).

### PD-13. Required checks and protected branches
- **Decision:**
  - rulesets on `main` and on `v1.2-development`: pull request required;
  - CI ("Verify on Node 26") and Vercel checks required;
  - no force pushes, no deletion, no bypass.
- **Who:** Adyasha Chakra approved an AI recommendation (30 Nov for `main`, 1 Dec for `v1.2-development`). She completed GitHub's
  password confirmation herself.
- **Status:** Implemented.

### PD-14. Release V1.1 on 30 Nov
- **Context:** the final pre-merge audit found an ambiguous redeploy instruction (H1) and a cut-over risk for in-flight
  audits (H2).
- **Decision:** fix H1 in the documentation first, verify read-only that no Production audit was in flight, then merge.
- **Who:** Adyasha Chakra (founder) authorised the merge in writing.
- **Status:** Implemented (PR #2, `2e89df6`).

### PD-15. Hold the V1.2 release; revisit around 16 Dec (D-A)
- **Context:** on Vercel's Hobby plan, Instant Rollback reaches only the immediately previous Production deployment.
  The V1.0 rollback route remains available only while deployment `3iP66wUZ9` is the immediately previous Ready
  Production deployment. The next successful Ready Production deployment, whether triggered by a merge to `main` or a
  redeploy, ends that immediate rollback route. Deployment retention is separate and does not preserve the rollback
  route.
- **Decision:** keep the V1.0 rollback option for now; no merge to `main` before revisiting around 16 Dec.
- **Who:** Adyasha Chakra (founder), 1 Dec.
- **Status:** Approved, in force.

### PD-16. Fix integrity before features (V1.2 sequence)
- **Options documented:** market disclosure only; an optional market selector; market-specific question banks; or
  global plus local visibility (+8 Gemini requests per audit).
- **Decision:**
  - integrity fixes first (M1);
  - then clarity, including disclosure (M2);
  - then follow-ups (M3);
  - then the market selector (M4) and transliteration (M5).
  - Question banks and dual visibility are deferred.
- **Who:** an AI recommendation, approved by Adyasha Chakra through milestone-by-milestone authorisations.
- **Trade-offs:** international brands wait longer for market-aware scores.
- **Status:** M1, M2 and M3 implemented and merged into `v1.2-development` (M2 via PR #5, merge commit `8b3dbb8`,
  1 Dec 2026; M3 via PR #9, `d7eef70`, and its follow-up N1 via PR #10, `b654027`, 5 Dec 2026); not yet released to
  Production. M4 and M5 deferred beyond V1.2 by Adyasha Chakra on 5 Dec 2026 (ET); not implemented (PD-21).

### PD-17. Disclose the missing market (E8)
- **Context:** the Sulwhasoo audit scored visibility 0 while Gemini recommended only Western brands, yet Gemini named
  Sulwhasoo first for its signature claim. Nothing told the reader that no market was specified.
- **Decision:** show the line *"No market was specified for this audit. AI-generated responses may therefore reflect
  the models' default market assumptions."* beside the visibility score and in the limitations. No scoring change.
- **Who:** Adyasha Chakra (founder) set the exact wording.
- **Status:** Implemented in M2; merged into `v1.2-development` via PR #5 (`8b3dbb8`, 1 Dec 2026). Not yet in
  Production.

### PD-18. Exclude low-quality document-sharing sites (E4, D-C)
- **Decision:** exclude scribd.com, slideshare.net, issuu.com, studocu.com, coursehero.com, yumpu.com, pdfcoffee.com and
  dokumen.pub from evidence searches, and drop them if returned. `.edu` is deliberately not excluded (too broad).
- **Who:** Adyasha Chakra approved the list (D-C).
- **Trade-offs:** slightly fewer results. No extra cost.
- **Status:** Implemented in M2; merged into `v1.2-development` via PR #5 (`8b3dbb8`, 1 Dec 2026). Not yet in
  Production.

### PD-19. Document the product-building process as portfolio evidence
- **Decision:** keep five documents in `docs/portfolio/` (build journal, decision log, architecture, AI workflow,
  release history), updated as the product develops. Clearly separate founder decisions, AI-assisted implementation and
  independent verification.
- **Who:** Adyasha Chakra (founder), 1 Dec.
- **Status:** Documentation created on the M2 development branch and merged into `v1.2-development` via PR #5
  (`8b3dbb8`, 1 Dec 2026); maintained as the product develops.

### PD-20. Leave a question out of the brand's range only on an explicit brand-site statement (M3 D1)
- **Context:** a shopper question could be excluded from the visibility score as outside the brand's product range on
  Gemini's verdict alone, without a quote showing the brand does not offer that kind of product.
- **Decision:** a product-range exclusion needs an explicit statement, quoted in full, from a page on the brand's own
  domain, saying the brand does not offer that kind of product. Past tense ("did not") and hedged wording do not count.
  Otherwise the question is counted and marked "range verdict not used". Price-tier exclusions keep their own rule.
- **Who:** Adyasha Chakra approved an AI recommendation, with her refinements (the page must be on the brand's own
  domain; "did not" removed), 1 Dec 2026 (ET).
- **Trade-offs:** genuine exclusions are applied less often, so visibility can only stay the same or fall.
- **Status:** Implemented in M3 (PR #9, `d7eef70`, 5 Dec 2026). Not yet in Production.

### PD-21. Defer M4 (market selector) and M5 (names) beyond V1.2
- **Context:** acceptance preparation for V1.2. Neither milestone had been started.
- **Decision:** defer M4 (optional market selector, Tavily country boost, per-score limitations) and M5
  (transliteration of letters such as ø and ß) beyond V1.2. The market stays disclosed, not selectable (PD-17).
- **Who:** Adyasha Chakra approved an AI recommendation, 5 Dec 2026 (ET).
- **Trade-offs:** international brands still get market-agnostic visibility questions; some Nordic, German and Polish
  names may still not match.
- **Status:** Approved. Not implemented.

### PD-22. Verify billing protections, then run exactly one acceptance audit (criterion 8)
- **Context:** V1.2 acceptance criterion 8 needed one approved live audit on the Preview.
- **Decision:** before approving the audit, verify read-only that no provider could charge: the Google Cloud project
  behind the Gemini and YouTube keys had no billing account, and Tavily was on its free plan with pay-as-you-go off
  and no payment method. Then run exactly one audit (Sulwhasoo, Skincare) on the `v1.2-development` Preview, with no
  re-runs.
- **Who:** Adyasha Chakra (founder). She asked for the billing verification on 7 Dec and approved the audit on 13 Dec
  2026 (ET), after the verification was completed that day.
- **Trade-offs:** one run cannot exercise every path; the complaint-related checks and the N1 correction were not
  exercised live and rely on automated tests.
- **Status:** Approved and carried out, 13 Dec 2026: criterion 8 passed (see `RELEASE_HISTORY.md`).

### PD-23. Let visitors get a report back for 7 days without an account
- **Context:** a report stays at its own link for 7 days, but "My audits" lives only in the visitor's browser and the
  PDF printed only a short report number. A visitor who lost the tab, cleared browser data or changed device had no
  way back to a report that was still stored.
- **Decision:** a "Copy link" button with "Save this link to reopen your report until [date]." on the report and
  progress pages (A), and the full report link in the PDF footer (B). The illustrative example shows neither. The
  privacy page says anyone with a report's link can open it until it is deleted. Emailing the link was ruled out
  ($0 and no sign-up).
- **Who:** Adyasha Chakra chose A plus B on 16 Dec 2026, approving the change to the locked PDF. The link prints in
  the appendix footer (text from `ReportDocument.tsx`) and, also approved by her on 16 Dec 2026, on the cover
  (one line in the locked `ReportPages.tsx`). She approved the progress-page wording "Save this link to reopen your
  report. It is kept for 7 days after it is ready.", since the expiry date is not known until the report is ready.
- **Trade-offs:** the PDF link is plain text, so some PDF viewers may not make it clickable. A visitor who loses both
  the link and the PDF still cannot get the report back.
- **Status:** Implemented on branch `report-link-recovery`, awaiting review. Not in Production.

### PD-24. Fix the Aesop report: one source rule, whole text, plain verdict, local dates
- **Context:** the Aesop audit (report `ac678f7a`, 17 Dec 2026 UTC, Preview) showed an impossible count on page 2
  ("5 of 8 ... 7 of them"), a "Three moves" heading over 2 items, cut-off text, source counts that disagreed between
  pages, a fix that rested on one source while its theme had four, citations that did not support their sentence, a
  plan that told the reader to re-audit after the report would be deleted, and UTC dates. Adyasha Chakra wrote a fix
  brief on 16 Dec 2026 (Part 1, with Part 2 to be planned only).
- **Decisions (Adyasha Chakra, 16 Dec 2026):**
  - She approved changing the locked report files (`ReportPages.tsx`, `AppendixPages.tsx`, `ReportReader.tsx`, the
    print CSS) for the brief's items only.
  - **One source rule** everywhere: an independent source is a separate author or site, and a video and its comments
    count as one. Shown as "X excerpts from Y independent sources". She approved keeping this stricter rule for the
    "established" grading of new audits too.
  - **Findings without a fix** say "No evidence-backed fix yet" with the reason. The check accepts a fix or that line
    until Part 2 lands, then becomes strict.
  - **Page 7** uses "weakest step", never "drop-off".
  - **Dates** are shown in the visitor's own time zone with the zone name (for example "16 Dec 2026, 10:37 PM EST"),
    in the report header, save-link line, My audits and the PDF. Exact UTC only in the method section.
  - After the mockup: the plan ends "Once the fixes are live, run a new audit" (not tied to the 7-day expiry); a fix
    cites every source behind its theme and shows the same count as the theme; fix order is "1 of 2" out of the fixes
    shown; every citation must support the claim it sits on, checked automatically; the verdict is one plain line per
    situation ("People like it. AI recommends it too.", "People like it. AI doesn't bring it up.", "AI recommends it.
    People have doubts.", "Few people talk about it, and AI doesn't either."), never overstated, the same on the cover
    and page 2; back-card labels "AI 0%" and "People 86 · Site gap 81 (higher = worse)".
- **Automatic checks** run on every saved report fixture, including the Aesop report.
- **From the skeptical review (Claude, 16 Dec 2026):** the page 4 share-of-voice table cut off at 9 rows, so its rows
  summed to 16 against a stated 17 and the audited brand's own row could drop out; it now shows every brand and the
  counting rule. Page 8 says "not found on the N site pages read" instead of "go unanswered on the site". Page 9 shows
  how many opinions each sentiment score rests on. The web perception card no longer shows an old source count beside
  the new one, and the share tiles wrap on phones instead of cutting names off. Each has an automatic check where text
  can show it.
- **Trade-offs:** older stored reports keep their stored sentences, restated at render time; where an old sentence
  has no evidence ids it says "threads, pages or videos" rather than guess a source count. Thresholds behind the
  verdict (people like it from perception 60, AI recommends it from visibility 50, few people under 15 counted
  opinions) are Claude's implementation choices (PROPOSED), open to her review.
- **Status:** Implemented on branch `aesop-report-fixes`, awaiting review. Not in Production. No report format change.

---

## PD-25: Part 2, a brand-specific audit (17 Dec 2026)
- **Decided by Adyasha Chakra, 17 Dec 2026 (DOCUMENTED, in `docs/specs/2026-12-17-part2-brand-specific-plan.md`):**
  - Comparability: one visibility score, shown with "named in X of 3 generic, Y of 5 brand-specific", and a line
    saying visibility from different brands' audits is not comparable.
  - Questions: the existing profile request also proposes the 5 brand-specific questions (no extra request). Code
    checks each one (unbranded, in the brand's tier and range, shopper words, no repeats); templates fill only the
    ones that fail.
  - The "best of" list search is added (+1 Tavily credit, full depth now reserves 10).
  - Market: the report states "US English". The market picker (M4) stays deferred.
  - The skeptical review items from Part 1 are part of Part 2. Her approval of Part 2 covers the diagnosis and the
    per-fix next-audit check, which were otherwise paused with Phase 2.
- **Context:** PD-24 (Part 1) was merged into `v1.2-development` in PR #23 on 17 Dec 2026.
- **Claude's implementation choices (PROPOSED, open to her review):**
  - "Direct" rival means the same price tier; a profile rival one tier away is listed as indirect. A rival whose
    tier Gemini did not give needs two brand-specific answers to be chosen and says "tier not checked".
  - The visibility diagnosis is worked out in code (no Gemini request) and is shown only when visibility is measured
    and below 50. "Few reviews" uses fewer than 8 independent sources, the same bar as high perception confidence.
  - A fix needs 2 or more independent sources; Gemini answers do not count and the brand's own site counts once.
  - Page 9 states position against the map midlines ("above", "below", "close to"), not "liked", so it cannot
    contradict the cover verdict's thresholds. Scores within 5 points are "similar".
- **Status:** Implemented on branch `part2-brand-specific`, awaiting her review. Report format 12; formats 2 to 11
  stay readable. Not in Production.

### PD-26. Show the daily audit limits above the audit form
- **Context:** visitors learned that an audit could not start only after filling in the form.
- **Decision:** a counter above the audit form: audits left today for the whole site, whether this visitor has
  used their audit, and when the limits reset (midnight in QUOTA_TIMEZONE, Pacific by default, also shown in the
  visitor's own time). When none are left it says so and links to the sample report and My audits. It reads the
  existing limit counters only; the limits are unchanged and the start route remains the real check.
- **Who:** Adyasha Chakra reviewed the mockup in three states on 16 Dec 2026 and approved building it with that
  wording. Claude recommendations included in the build, for her review: the form stays visible when none are
  left (a brand audited in the last 7 days still opens); when Gemini's daily quota or the monthly research budget
  blocks audits, the counter shows the start route's existing message; when the counters cannot be read, the
  counter is not shown, so nothing is displayed as 0.
- **Trade-offs:** each home page view reads a few counters from Redis's free allowance (throttled per visitor).
- **Status:** Built, in review. Not in Production.
- **Numbering note (25 Dec 2026):** first written as PD-24 on branch `audit-counter`; renumbered PD-26 when
  `v1.2-development` was merged in, because PD-24 is the Aesop Part 1 decision and PD-25 is Part 2 (PR #24).

### PD-27. V1.2 quality pass: report wording that never overstates, for every kind of brand (25 Dec 2026)
- **Asked by Adyasha Chakra, 25 Dec 2026:** read the saved and simulated reports as a senior brand strategist, a CMO
  and a marketing professor; fix anything inconsistent, overclaimed, empty or generic, for every kind of brand, with
  general fixes only and a check for each class of mistake. Time-boxed to 2.5 hours, before the V1.2 release.
- **What was read (DOCUMENTED):** the Aesop report (`ac678f7a`), the format 7 to 10 fixtures, the illustrative
  example, and five new simulated reports (TEST DATA in `tests/ui/simulated-reports.ts`): a luxury fashion brand, a
  mass homeware brand, a food brand, a tech brand and a small skincare brand with too few opinions for a score.
- **Changes (Claude, PROPOSED, for her review in the PR):**
  - Page 2 no longer subtracts perception from visibility ("Perception is 86 points higher than visibility"). The two
    scores measure different things, and the sentence repeated the line below it. The web report's headline and its
    disconnect section show one plain line built from the scores: "Perception 55, visibility 86: the people who
    discuss the brand are divided on it, and Gemini recommends it often." This replaces stored lines such as "than
    customer sentiment supports" in older reports too.
  - The diagnosis said "Gemini's answers rarely put it forward" whatever the count, including 4 of 7. How often
    Gemini names the brand now comes from the one frequency rule everywhere.
  - Page 6's lead word ("Mostly positive", "Divided", "Mostly critical") follows the perception score bands (60 and
    40) used by the verdict. Before, 9 positive, 7 mixed and 7 negative read "Mostly critical". With too few opinions
    for a score, page 6 says so instead of giving a lead word.
  - A small brand with too few opinions for a score gets the approved line "Few people talk about it, and Gemini ..."
    instead of only "Not enough evidence yet", so the verdict still says what Gemini did.
  - Page 7: when neither step is weaker, the headline names both measures; the site measure reads "answers or touches
    on 5 of 9", the same words as its table row.
  - "With little independent coverage" is said only on fewer than 8 independent sources; with more sources and no
    discussion thread, the reason says exactly that. The example report no longer shows a reason its own rule would
    not give.
  - Singular counts ("1 video", not "1 videos"); "No Reddit threads found." instead of "Reddit silent."; the fixes
    note no longer says "only those are shown" when one more is in the appendix.
  - Site questions fit the kind of business: new lists for home and living, cookware, agencies, food and beverage,
    restaurants, cars, consumer electronics, health and wellness, and travel. Before, every category on the
    written-questions path was checked against a product shop's list (a restaurant was asked for its returns policy,
    and an agency which "product" to choose). Typed-in categories keep the generic list.
- **Checks added:** 9 new report checks (18 to 26 in `tests/ui/report-integrity.test.tsx`), run on every saved and
  simulated report, and one site-question check per form category (`tests/part2-brand-plan.test.ts`).
- **Not changed:** design, layout, scores, thresholds, opinion classes, report format (still 12), the engine's
  requests or quota use.
- **Locked files:** the wording changes touch `components/report/ReportPages.tsx`, locked at `f7ded59`. Claude read
  her 25 Dec 2026 request (fix anything inconsistent or overclaimed in the reports) as covering wording only; no
  layout, design or print CSS changed. Her approval of the PR confirms this; if she does not want the locked file
  changed, the page 2 and page 7 wording changes come out and the rest stands.
- **Status:** in review on branch `quality-pass-v1.2`. Not in Production.

### PD-28. Fixes from the V1.2 acceptance audit (Aesop, 25 Dec 2026)
- **The audit:** approved by Adyasha Chakra for 25 Dec 2026 and run by her on the `v1.2-development` Preview: Aesop,
  Skincare & Beauty, report `052e770aab28dfad25d00305` (format 12). 19 Gemini requests, 10 search credits
  (DOCUMENTED, page 12 of the report). Claude read the PDF she saved, all 12 pages and the appendix.
- **What it showed (DOCUMENTED):** perception 100 (17 of 17 counted opinions positive, no Reddit thread found),
  visibility 63 (named in 5 of 8: 0 of 3 generic, 5 of 5 brand-specific), content gap 55, no fix passed the
  two-source rule.
- **Fixed (Claude, PROPOSED, for her review in the PR):**
  - The cover said "Gemini recommends it often" and page 4 "Aesop leads the recommendations", although Gemini named
    Aesop in none of the generic questions; every mention came from the brand-specific questions, which are built from
    Aesop's own profile. When that happens the verdict now says "Gemini only names it in its niche" (Adyasha Chakra, 25 Dec 2026; first drafted as "Gemini names it only for questions about its
    specialties"; the same words follow "Few people talk about it, and" and "People have doubts, and"), page 4 says the mentions are all in the brand-specific questions, page 3 says "all in
    brand-specific questions, none in the generic ones", and page 9 adds "(niche only)" when it
    ranks the brand first for visibility. The verdict words are hers; the page 3, 4 and 9 qualifiers await her review in the PR.
  - Page 5 labelled three brand-specific rows "Discovery" (their shopping moment). Brand-specific rows now show the
    question itself; page 9's "Owns" counts them ("5 brand-specific questions"); page 3 names a situation only when
    there is one.
  - "1 sponsored or affiliate items", "(1 answers in all)" and "Not placed: Not searched:" corrected, including in
    stored reports at render time.
- **Checks added:** a simulated report with the Aesop shape (TEST DATA), a check that brand-specific-only naming is
  never called "often" or "leads", a check that page 5 repeats no brand-specific label, and wider plural checks.
- **Seen, not changed (for her decision):** perception 100 on 17 opinions with no Reddit thread is shown with medium
  confidence (the score and confidence rules are hers); page 11 has no recommendation because none rests on two
  independent sources, although two customer questions raised by two sources each are unanswered on the site (a
  code-written fix for that case would be new engine work).
- **Status:** in review on branch `acceptance-fixes-v1.2`. Not in Production.
- **Her release review, 25 Dec 2026 (Adyasha Chakra's decisions; Claude implemented):**
  1. Verdict wording: "People like it. Gemini only names it in its niche." The same words follow the other openings.
  2. An empty page 11 blocks release. Unanswered questions customers raise, and being named only in brand-specific
     questions, are measured findings: fixes for them are written at render time from the stored report, like the
     diagnosis, marked "Measured in this audit". Fixes resting on the brand's own site or Gemini's answers do not need
     two outside sources. Each states that the audit cannot show the change will work.
  3. Perception on fewer than 20 counted opinions is shown as a small sample, with low confidence (for stored reports
     at render time, and in the engine for new audits; medium previously needed 12).
  4. A brand-specific question may use at most one brand trait, and never the brand's home country, packaging or
     signature ingredient (a new check for future audits; Claude chose the word lists, PROPOSED).
  5. A video and its own comments are one source everywhere: citations list one number per independent source, and
     a page 10 card resting on one source says "from one source". The page 10 wording names Gemini, not "AI".
  6. Page 9: brands not placed share one row per reason (the reasons move to the appendix) and a midline label moves
     off a bubble. Page 8: the same buyer question asked twice is one row, with the customers' wording and the weaker
     site reading.
  7. From 25 Dec 2026, commits and pull requests carry no AI attribution lines; the website's credit line is unchanged.
- **The critical video (checked 25 Dec 2026 from the stored report, DOCUMENTED):** the report keeps the counts (17
  positive, 0 mixed, 0 negative; 2 of 4 videos counted) but not each item's label, so whether "4 Skincare Products I
  Won't Buy" was one of the two counted videos cannot be read back. If it was, it was counted as positive, because no
  counted opinion was mixed or negative. For new audits, an item labelled positive whose own title or text rejects
  products ("won't buy", "not worth it", "overrated" and similar) is now counted as mixed; a comment is judged by its
  own words, never by the title of the video it sits under (Claude, PROPOSED).
- **Also seen on the re-render (Claude):** three of the audit's five brand-specific questions led to Aesop (packaging,
  "Australian", herbal ingredients); the new check rejects all three. The home page scrolled 5 px sideways on a
  390 px phone because of the tilted card stack; the overflow is now clipped (no visual change).
- **Re-rendered report:** saved to her Downloads as "Shelf Index - Aesop - 2026-12-25 (re-rendered).pdf" (A4, 17
  sheets, with a text layer).

**Safari review, 25 Dec 2026 (her decisions):** fix before merging release PR #27:
1. the home page heading "Content gap severity (higher = worse)" keeps a space before the bracket and
   keeps the bracket on one line;
2. on the report page, the brand name sits on its own line above the grey line, in every browser;
3. the PDF must not come out wrong on US Letter: either A4 in every browser, or pages that fit both A4 and
   US Letter;
4. she does not use Firefox, so Claude tests Firefox and WebKit with Playwright.
- **Done (Claude):**
  - 1 and 2 are done.
  - For 3, Claude chose sheets that fit both papers. A web page cannot make Safari print on A4: Safari ignores
    the CSS page size and uses the paper chosen in its print dialog (DOCUMENTED in WebKit's behaviour; seen in
    her test).
  - Each sheet is now as tall as US Letter (279 mm) and as wide as A4's page panel (186 mm), with the charcoal
    frame filling the rest of either paper. Chrome, Edge and Firefox still print on A4.
  - The page design itself is unchanged: only the frame around it is thinner (8 to 12 mm on A4, 8 to 15 mm on
    Letter), and the pages are slightly smaller.
- **Checked (VERIFIED):** 104 Playwright checks pass in Chromium, Firefox and WebKit at 1440 px and 390 px
  (home page, sample report, report page, 12-page reader, print layout, Copy link). A4 and US Letter PDFs were
  printed and read, with one sheet per page and no content cut off or running into a footer.

### PD-29. More people per day at $0, and the V1.2 release night (25 Dec 2026)
- **Her request (25 Dec 2026), for tonight's V1.2 release:**
  - the Safari and browser fixes (done in PR #28, see PD-28);
  - the highest safe daily audit limit on the free Tavily budget, with a safety margin;
  - a saved report for the same brand and category offered as a choice, never forced;
  - a kind message when audits are used up;
  - audits left this month in the health check;
  - a plan only for a lighter audit.
- **Daily limit (Claude, VERIFIED by simulation in the tests):** a full audit reserves 10 credits. The old pacing rule
  assumed every daily slot is used every day, so raising `DAILY_SCAN_LIMIT` alone would have given early-month audits
  the lighter depth even in a quiet month.
  - Claude added an even-pace rule: a depth is also allowed when spending stays at or below an even share of the
    month's budget up to the end of today. The old rule and the atomic 800-credit ceiling are unchanged.
  - With 3 a day and every slot used every day, a 31-day month spends at most 800 credits, refuses no audit, and runs
    at least 2 a day at full depth (the third at the reduced depth).
  - With 4 a day, the month runs short: late audits drop to the lightest depth or are refused.
  - Recommendation: set `DAILY_SCAN_LIMIT` to 3 on Production. If the 700-credit policy in PD-03 is ever applied,
    keep it at 2.
  - The safety margin comes from two things: the even pace, and real use far below capacity (45 of 800 credits used
    by 25 Dec). The month counter is shared with Preview.
- **Saved report as a choice (Claude):** pressing Start audit for a brand and category audited in the last 7 days now
  offers "See the report from [date]" or "Run a fresh audit". Nothing is used until the visitor chooses. A fresh audit
  skips the saved report and counts toward every limit as normal. Before this, the saved report was opened
  automatically.
- **Limits used up (Claude):**
  - the form says so kindly and gives the reset in the visitor's own time;
  - it links to the sample report, and to the recent report for that brand when there is one;
  - the counter's "Used today" state also links to the sample report.
  The wording is listed in PR #29 for her review.
- **Health check:** `quota.auditsLeftThisMonth` (full depth), `quota.auditsLeftThisMonthAtLightestDepth` and
  `quota.tavilyCreditsLeftThisMonth`.
- **Lighter audit:** planned in `docs/specs/2026-12-25-lighter-audit-plan.md` (PROPOSED, not built).
- **Release record (added 26 Dec 2026):**
  - V1.2 went live with release PR #27 (merged 26 Dec 2026, 02:49 UTC, `52369e2`). It included #28 but not #29.
  - #29 went live with release PR #30 (merged 26 Dec 2026, `f1bc8d1`). She set `DAILY_SCAN_LIMIT` to 3 on Production
    before merging it.
  - She deferred the lighter audit ("skip it for now").
- **Live check (26 Dec 2026, VERIFIED, read-only, no audit started):**
  - the health check is OK, with a daily limit of 3, 755 credits left and 75 full audits left this month;
  - `/api/limits` reports 3 of 3 left;
  - 66 Playwright checks on the live site pass in Chromium, Firefox and WebKit at 1440 px and 390 px (home page and
    counter, report page and tabs, 12-page reader, print sheets).
  - The saved-report choice was not tried live: pressing Start for a brand that turned out not to be saved would
    start a live audit. It was verified on a local production build (PR #29).

### PD-30. Fixes from the Our Place audit (26 Dec 2026)
- **Her request (26 Dec 2026), after a live Production audit of Our Place (Cookware & Kitchen, report
  `d05b41cdbe9c51a5ef638ea4`), general fixes for every brand, each with a check:**
  1. "Why Gemini may not name it" must not contradict its data ("appears in 6 of 8 best-of pages ... so few mentions
     may be one reason"): the list reason only when the brand is missing from most list pages, and a strength when it
     is on most of them;
  2. brand-specific questions never use the brand's own product names or trademarks ("always Pans", "perfect Pots"),
     and their capitalisation is normal;
  3. no wrong exclusion: check products, known-for and criticisms before excluding a question ("best nonstick pans"
     was skipped, but the profile criticises the non-stick coating);
  4. rival sentiment for the rivals Gemini names most often first;
  5. compare like with like: score rivals from the same kinds of sources, or compare on matching sources only, and
     never rank "least liked" across different evidence types;
  6. every count of a rival agrees (All-Clad showed "named in 5 answers", "4 of 8" and "4 answers in all");
  7. the home page line "Every brand in this category is asked the same eight curated questions, so scores compare
     across brands" reworded to match how questions work now;
  8. a strong disagreement between publications and customers (79 against 19) said on the summary page, and made a
     fix when two independent sources back it;
  9. check whether the two YouTube comments behind "Food sticking to pans" are on the same video.
  No live audits.
- **Done (Claude), in PR into `v1.2-development`:**
  1. The list check is a possible reason only when fewer than half the list pages name the brand. When more than half
     do, page 10 and the web report say "A strength: ... appears in 6 of the 8 ..." beside the reasons. Saved reports
     follow the rule when shown. The "best of" search now uses the kind of product ("best high-end pans"), not the
     brand's own product name ("best high-end always pans"), which found pages about the brand's own pan.
  2. The brand's product names are read from Gemini's profile (title-case product entries with a word that is not a
     kind of product or material, such as "Always Pan"). A question that uses one is refused, whatever its case. A
     question with a capital mid-sentence (other than countries, holidays, months, "I" and short abbreviations) is
     refused. Templates use the kind of product in normal case ("What are the best high-end pans?").
  3. The range check reads the profile's strengths, criticisms and claims too.
  4. Sentiment is searched for the 3 rivals Gemini named most often (Our Place: Caraway, All-Clad, Le Creuset).
  5. Claude chose "compare on matching sources" (no extra quota). Each rival's search now uses the same words and
     the same shared list of left-out sites as the brand's own review search (the brand's own site is also left out
     of its search; a rival's own site is not known, so it cannot be). In the competitor table the audited brand is scored
     from its own review pages only; its full score stays on page 6. Saved reports where the brand's score also read
     YouTube or discussions no longer rank liking: "Liking not ranked: different kinds of sources".
  6. One count rule for every place: named means recommended or named without a warning, as visibility counts it.
     Rival reasons give "named in 5 of 8 counted Gemini answers (recommended in 4), 3 of them brand-specific", worked
     out from the answers, also for saved reports. Page 4's share of voice counts only recommendations the answer
     text really contains. An automatic check (`rivalCountProblems`) compares them.
  7. New home page wording (PROPOSED, for her approval): "Each audit asks eight questions: three from a curated set for
     this category, picked to fit the brand's price tier and range, and five built from Gemini's profile of the brand.
     Because those five differ from brand to brand, scores from different brands' audits do not compare directly. If
     Gemini does not recognise the brand, all eight come from the set." The label "Fixed question set" became "Curated questions", and the written and typed-in category notes were
     corrected the same way.
  8. When the publication and customer scores are 30 or more points apart (threshold PROPOSED, not tuned), page 2
     and the web overview say "Publications and customers disagree strongly: publications score Our Place 79 and
     customers 19, 60 points apart." A new audit adds a fix in code when the opinions behind both voices rest on two
     or more independent sources (wording PROPOSED).
  9. Checked (VERIFIED): the two comments are under two different videos from two different channels, so 2
     independent sources is right. A test keeps it so.
- **Report format 13.** New optional fields (`competitors.sentimentBasis`, `perception.detail.voiceIds`); formats 2
  to 12 stay readable. As with earlier bumps, a saved format 12 report is not offered to a repeat audit of the same
  brand.
- **Open for her:** the new home page wording, the voice-gap line and fix wording, the 30-point threshold, and
  whether the illustrative example report should be moved to format 13 (today its rival headline reads "Liking not
  ranked", because its brand score mixes kinds of source).
- **Her decisions (28 Dec 2026):** she merged #32 and release PR #33, so PD-30 is live. She approved all of
  Claude's proposed wording (the home page category notes and "Curated questions" label, the voice-gap line and fix,
  "Liking not ranked: different kinds of sources", the page 9 notes) and the 30-point voice-gap threshold. She asked
  for the illustrative example report to move to format 13 so it no longer shows "Liking not ranked".
- **Done (Claude, 28 Dec 2026), follow-up PR:** the example report is format 13. Its rival-table row for Northmere
  Skin is scored from its 6 counted review-page opinions (73, small sample), its full perception score stays 72 on
  the perception page, and Sollune is scored from its 5 opinions (62, small sample), as a new audit does. All
  numbers stay invented and labelled illustrative. Its rival headline is now "Second most liked, among the least
  named by Gemini, of 4 brands placed". Also fixed: the content checklist label "Touched on, brand claim" was
  shown with an em dash (written as an escape, so text checks missed it); a test now checks the rendered sample.
- **Live check (28 Dec 2026, VERIFIED, read-only, no audit):** `/api/health` showed `"ok": true` and `"notes": []`,
  daily limit 3, 74 audits left this month. Home, privacy, example, example PDF, and the Our Place report and PDF
  opened with status 200, no script errors and no sideways scroll in Chromium, Firefox and WebKit at 1440 and
  390 px, and showed the PD-30 changes (180 of 192 checks; the 12 misses were the em dash above).

### PD-31. Fixes from the Brightland audit (28 Dec 2026)
- **Her request (28 Dec 2026), after a live Production audit of Brightland (Food & Beverage, report
  `eef92de465d2a089b1a8eaa2`), general fixes for every brand, each with a check:**
  1. the leading-question rule overcorrected: the brand's own product category (olive oil for Brightland) is always
     allowed; only signature traits (packaging, home country, trademarked product names, a unique ingredient that is
     not the category) are banned; normal place names such as "California" are not refused for capitals;
  2. in a broad category, generic questions use the brand's product type ("best olive oil brands"), not the category;
  3. retailers (Trader Joe's, Whole Foods, Harrods, Dean & DeLuca) are not competitors or share of voice, and are shown
     as "where Gemini says to buy"; rivals sell the same product type (not Giusti vinegar for olive oil); profile rivals
     such as Graza and Kosterina are placed; names such as "O" are fixed;
  4. when every counted opinion is from a publication, the verdict and headlines say "publications", not "people";
  5. brand-name subdomains on review-farm sites and marketplace pages are not independent reviews;
  6. every count in the text comes from the data ("Eight shopper questions" was shown when 6 were asked), and the
     fallback fills all 5 brand-specific questions.
  Test with simulated profiles (a small food brand, a broad-category brand, a brand with only publication reviews),
  re-render the report where possible, PR into v1.2-development, then the Preview link; no release PR until she says
  the Preview audit looks right. No live audits.
- **Done (Claude), in a PR into `v1.2-development`:**
  1. What the brand sells is read from the last word of each product in its profile ("oil", "honey"), and an
     ingredient that is what it sells is never called a signature. Packaging, home country, product names and an
     ingredient that is not the category stay banned. Place names (US states, regions and cities shoppers name)
     pass the capital check. On Brightland's real profile, 4 of its 5 proposed questions now pass; the fifth is refused
     for packaging ("bottled").
  2. Food & Beverage, Consumer Electronics, Health & Wellness, Automotive and typed-in categories ask about the brand's
     product type, read from its profile ("olive oil"; "honey" for a brand that lists "Raw honey"): "What are the best
     olive oil brands?", "Which olive oil brands are worth paying more for?", and curated questions reworded where they
     say "... brands". Restaurants, hospitality and travel keep their own words. The review searches use the same type.
  3. Shops are read from the answers: a list of shops that mainly sell other brands (PROPOSED), or an answer sentence
     that makes the name its subject and calls it a shop. They are left out of rivals and share of voice and listed
     as "Where Gemini says to buy, not counted as brands: ...". In a broad category, a rival named by Gemini must be
     named for the product type. A name under 2 letters is not compared. Gemini really wrote only "O" (VERIFIED in the
     stored answer), so the audit did not cut it short. On Brightland's answers the rivals are now Kosterina and Graza,
     both given a sentiment search. Saved reports are shown with shops, other products and "O" moved to the brands not
     compared, with reasons, and an unsearched rival says its search went to a brand now set aside.
  4. When every counted opinion is from a publication, the cover and page 2 labels, the verdict, the summary, the
     contrast line, the Gemini-against-opinions headline and the audience section say "publications".
  5. A page whose first label is the brand's name on another site (brightland.myprosandcons.com), and wholesale
     marketplaces (alibaba.com and similar, PROPOSED list; Amazon, Etsy and eBay are not on it), are set aside with
     the reason when results come in, and marketplaces are left out of the searches. A saved report's score cannot be
     worked out again (labels are not kept), so its audience section names the counted sources a new audit sets aside.
  6. The web report says "Six shopper questions were put to ..." from the data, and the progress step names no number.
     More fallback templates (what to look for when buying, expert picks, reviews, choosing) fill every slot; on the
     test profiles all 5 brand-specific questions are filled even when every proposal fails.
- **Locked report file:** `components/report/ReportPages.tsx` changed only for the cover and page 2 score label
  ("People" or "Publications"). The where-to-buy line on page 4 comes from the shared share-of-voice figure.
- **Report format:** unchanged (13). Everything new is read from data the report already stores.
- **Open for her:** the new wording users see (the where-to-buy line, the not-a-rival reasons, the set-aside reasons
  and note, the "publications" wording, the reworded written-category note), the shop and marketplace lists, and the
  rule that a rival in a broad category must be named for the product type.

---
## Deferred or rejected, on record
- **Deferred beyond V1.2:**
  - the optional market selector and Tavily country boost (M4) and transliteration (M5), by Adyasha Chakra on
    5 Dec 2026 (ET) (PD-21);
  - market-specific question banks;
  - global plus local visibility (+8 Gemini requests per audit);
  - native-script brand names and evidence;
  - local social sources;
  - multi-run averaging.
- **Not adopted:** a blended overall score (PD-01), and paid search grounding (PD-03).
- **Not decided:** applying the 700-credit Tavily policy (needs an environment-variable change).
