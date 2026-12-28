# Shelf Index: north star

Written 16 Dec 2026 from the handover brief (`docs/specs/master-handover-brief-2026-12-14.md`) and Adyasha Chakra's notes. Read it before every job. Update "What's left" after every job.

## The goal
A holistic, secure brand audit that gathers evidence from many websites, not just Gemini, so every audit is fuller and more trustworthy. It sets what AI recommends against what real people say and what the brand's own site answers, with a source behind every finding. A visitor can always get their report back for 7 days, even if they never downloaded the PDF.

## Locked decisions (Adyasha Chakra)
- $0 only: free tiers, no billing, no paid fallbacks. No live audit without her approval.
- Three separate scores, never one blended number. Missing data shows as unavailable, never 0.
- Every finding cites evidence from the same audit. Recommendations never claim a cause or a business result.
- Opinion classes are fixed: positive, mixed and negative are counted; neutral is read but not counted.
- Reports are kept 7 days. No accounts, no sign-up.
- V2.1 design, the 12-page report and the PDF are locked (`f7ded59`).
- Phase 2 engine work is paused. F1 to F6 are approved for specification only.
- Market selector (M4) and name transliteration (M5) are deferred beyond V1.2.
- Production stays on V1.1 until she approves the release. Nothing goes to `main` without her.

## What's done
- V1.1 is live and used by real people (`main` at `2e89df6`).
- V1.2 on `v1.2-development`: integrity, clarity and evidence fixes (M1 to M3, N1), security hygiene, visitor hashing.
- V2.1 design, the 12-page report with an evidence appendix, and the PDF (PR #16). Pre-release fixes (PR #18).
- One approved Preview audit (Sulwhasoo, 13 Dec) passed.
- Report recovery (PR #21, PD-23): a Copy link on the report and progress pages, and the report link printed in the PDF, alongside "My audits" in the browser.

## What's left, in order (times are ESTIMATED, in working days of Claude implementation plus her review)
1. **Release V1.2 / V2.1** (done 26 Dec 2026: #27 and #30; one-click rollback to V1.1 until about 30 Dec) (2 to 4 days): close the readiness must-fix items, one approved Preview audit on the release commit, update DEPLOY.md and run its checks, then her approval. The V1.1 rollback route ends around 30 Dec.
2. **Report recovery for 7 days** (in review): decided 16 Dec 2026 (PD-23): a Copy link on the report and progress pages, and the report link printed in the PDF. Built in PR #21, awaiting her approval.
2a. **Aesop report fixes, Part 1** (in review, 16 Dec 2026, PD-24): one source rule, whole text, plain verdict, citations that fit their claim, local dates, automatic checks on every report. Merged in PR #23 (17 Dec 2026).
2b. **Aesop report fixes, Part 2** (in review, 17 Dec 2026, PD-25): brand profile first, 3 generic and 5 brand-specific questions, tier-matched rivals with sister brands flagged, "best of" list search, site questions, a visibility diagnosis as a hypothesis, fixes on 2+ independent sources, report format 12. Next: her review of the PR, then one approved Preview audit to see it on real data.
2c. **Daily audit counter on the home page** (in review, PR #22, PD-26): shows before typing whether an audit can start today, read from the existing limit counters. Awaiting her approval.
2d. **V1.2 quality pass** (merged in PR #25, 25 Dec 2026, PD-27): report wording that never overstates, checked on luxury, mass, fashion, food, tech and small-brand reports; site questions that fit each kind of business. Next: her review of the PR, then the approved Preview audit and the release steps.
2e. **V1.2 acceptance audit** (Aesop, 25 Dec 2026, PD-28): run and read; its fixes, her release-review fixes of 25 Dec (niche verdict, measured fixes on page 11, small-sample confidence, leading-question check, one citation per source, page 8 and 9 layout) and the V1.2 DEPLOY.md update are in PR #26. #26 merged 25 Dec 2026. Her Safari review fixes (heading space, brand on its own line, PDF that fits A4 and US Letter) and Claude's Firefox and WebKit check are in PR #28 into v1.2-development. #28 merged 25 Dec 2026.
2f. **More people per day at $0** (25 Dec 2026, PD-29, PR #29): an even-pace depth rule so a daily limit of 3 fits the 800-credit month; a saved report offered as a choice, never forced; a kind used-up message with the reset in the visitor's own time; audits left this month in the health check; a lighter-audit plan (`docs/specs/2026-12-25-lighter-audit-plan.md`, not built). Live: V1.2 went out with #27 (26 Dec 2026) and #29 with release PR #30 (26 Dec 2026), with `DAILY_SCAN_LIMIT` 3 on Production; live check passed. The lighter audit is deferred by her. Open for her: why the audit counter did not show on the Preview.
2g. **Our Place audit fixes** (26 Dec 2026, PD-30): the "best of" list reason only when the brand is missing from most list pages, otherwise a strength; no product names or trademarks in questions; criticisms read before excluding a question; rival sentiment for the rivals Gemini names most; like-for-like rival sentiment; one count rule for rivals; the home page question wording; publications against customers on the summary; report format 13. Live 28 Dec 2026 (#32, #33); wording and the 30-point threshold approved by her; live check passed. Follow-up: the example report moved to format 13, in a PR into v1.2-development and a release PR into main, awaiting her approval.
2h. **Brightland audit fixes** (28 Dec 2026, PD-31): the product category always allowed in questions, place names allowed; broad categories ask about the product type; shops shown as where Gemini says to buy, not rivals; rivals must sell the same product type; "publications" when every opinion is from one; review-farm subdomains and marketplaces set aside; counts from the data and a fallback that fills every question. In a PR into v1.2-development. Next: she runs Brightland on the Preview; the release PR into main waits for her word.
3. **Safe evidence-gathering foundation** (2 to 3 days): review and finish PRs #13 (safe fetcher), #14 (robots parser), #15 (page metadata).
4. **Evidence from the brand's own site** (1 to 2 weeks): F1 AI-crawler access check, then F2 product page facts check.
5. **Richer use of AI answers** (1 to 2 weeks): F4 retailers and products named, then F3 why rivals get named, F5 caution mentions, F6 extraction accuracy.
6. **More sources beyond Gemini** (2 to 4 weeks, free-tier feasibility unproven): more AI assistants, repeated runs (after F6), stronger Reddit and review coverage.
7. **Security hardening** (1 to 2 days, after a clean report period): move the content security policy from report-only to enforced.
8. **Paused until she reopens them**: Phase 2 engine work, M4, M5, the strategy engine, MCP.

Total to step 5: about 4 to 7 weeks (ESTIMATED).
