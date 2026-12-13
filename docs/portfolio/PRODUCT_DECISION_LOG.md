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
- **Status:** Implemented. Followed since: Production changed only through PR #2, which Adyasha Chakra approved in writing, and PRs #3, #4 and #5 into `v1.2-development` were also merged only on her written approval.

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
- **Status:** Implemented. Multi-run averaging was deferred beyond V1.2.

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
- **Status:** Implemented (`ec73a3b`).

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

### PD-15. Hold V1.2 releases until about 16 Dec (D-A)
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
  Production. M4 and M5 deferred beyond V1.2 by Adyasha Chakra on 5 Dec 2026; not implemented.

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

---

## Deferred or rejected, on record
- **Deferred beyond V1.2:**
  - the optional market selector and Tavily country boost (M4) and transliteration (M5), by Adyasha Chakra on
    5 Dec 2026;
  - market-specific question banks;
  - global plus local visibility (+8 Gemini requests per audit);
  - native-script brand names and evidence;
  - local social sources;
  - multi-run averaging.
- **Not adopted:** a blended overall score (PD-01), and paid search grounding (PD-03).
- **Not decided:** applying the 700-credit Tavily policy (needs an environment-variable change).
