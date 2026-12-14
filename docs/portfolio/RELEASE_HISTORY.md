# Shelf Index: release history

A record of what was built, merged and released, with links to verify each entry.
- Repository: <https://github.com/adyashachakra/shelf-index>
- CI runs: <https://github.com/adyashachakra/shelf-index/actions/runs/RUN_ID> (replace `RUN_ID`)

**Attribution.** Shelf Index was conceived and is led by **Adyasha Chakra**, founder and product lead.
- **Product leadership:** she defined the product vision, requirements, constraints and priorities. She made the
  product and release decisions recorded here, and explicitly approved the merges and Production actions identified in
  the release entries below.
- **AI-assisted implementation:** primarily Claude, working to her direction. Claude wrote the code, tests and
  documents and made technical recommendations. Adyasha Chakra evaluated them and decided what was accepted.
- **No claim of hand-written code:** the Git history doesn't establish that she hand-wrote the code, and this record
  doesn't claim it.
- See `BUILD_JOURNAL.md` and `AI_WORKFLOW.md` for how the work is divided.

**Two kinds of entry:**
- **Production release:** reached `main` and the live site.
- **Merged development work:** merged into a development branch. It is built as a Vercel **Preview** only and isn't
  live.
- A successful Vercel Preview *check* means the build deployed. It is not a live audit. Live audits are listed
  separately, and each one needed Adyasha Chakra's approval.

Test counts are those reported by the CI run named. GitHub Actions CI exists from 26 Nov 2026 (ET); earlier work was
tested locally and on Vercel Previews.

---

## Production releases

### V1.0: first live version
| Field | Value |
|---|---|
| Date | 15 Nov 2026 (first deployment); redeployed 16 Nov 2026 with Production limits restored |
| Branch / commit | `main` @ `9bd4f81` ("Add files via upload", 82 files). Preserved on `backup-v1.0-original`, which has not moved |
| Pull request | None (uploaded through GitHub's website before branch protection existed) |
| Decisions and approvals | Adyasha Chakra uploaded the first version, deployed it on Vercel and ran its first live audit. On 15 Nov she set the release rule: V1.0 stays untouched and recoverable; new work goes on its own branch and Vercel Preview; nothing reaches `main` or Production without her explicit approval |
| Tests / CI | No test folder on `main` and no CI at the time. Verified by a live audit (Cetaphil, Skincare: 16 Gemini requests, 9 Tavily credits) |
| Production deployments | `HxCyx6Kkb` and `9UQ4staFu` (15 Nov); `3iP66wUZ9` (16 Nov redeploy, the V1.0 rollback target) |
| Rollback conditions | See "V1.0 rollback route" below |
| Known limitations at release | Fixed in V1.1: price-tier and claim evidence too loose; model-written counts. The look-alike identity gap was found during V1.1 Preview testing, not on V1.0 itself |

#### V1.0 rollback route
- **The target:** deployment `3iP66wUZ9` is the retained V1.0 rollback target.
- **Checked on 30 Nov 2026:** the route Deployments › `3iP66wUZ9` › ⋯ › Instant Rollback showed it as "Previous". The
  dialog opened from the Production tile showed a blank target instead (see DEPLOY.md, V1.1 checklist, part E).
- **Why it works only now:** on the Hobby plan, Instant Rollback reaches only the immediately previous Ready Production
  deployment. The route to V1.0 lasts only while `3iP66wUZ9` holds that position.
- **What ends it:** the next successful Ready Production deployment, whether triggered by a merge to `main` or a
  redeploy, ends that immediate rollback route.
- **Retention is separate:** Vercel's 30-day retention would allow deletion from about 15–16 Dec 2026. On 30 Nov the
  deployment was also protected as one of the last three Ready Production deployments, which the Hobby plan keeps.
  Retention keeps the deployment in existence; it does not keep the rollback route open.
- **Decision D-A** (Adyasha Chakra, 1 Dec): keep this route by not merging to `main` until a revisit around 16 Dec.

### V1.1: evidence quality, identity checks, cost accounting, security hardening
| Field | Value |
|---|---|
| Release date | **30 Nov 2026**, 21:15 UTC |
| Pull request | [#2](https://github.com/adyashachakra/shelf-index/pull/2), `v1.1-release-hardening` → `main`; 24 commits, 112 files, +16,963 / −540 |
| Merge commit | `2e89df6` (parents `9bd4f81` V1.0 and `259ca40`) |
| Decisions and approvals | Adyasha Chakra approved the security and privacy changes and the `main` branch protection. She reviewed the final pre-merge audit, approved the PR #2 merge and Production release in writing, then approved one `/api/health` call and one controlled Production audit |
| Major components changed | Evidence rules and look-alike handling (`lib/evidence/*`); identity and category checks; Gemini request accounting and the 60-request ceiling; cache safety for degraded reports; Preview key namespace; HMAC visitor identifier; Zod 4.6.7; CI workflow; release and rollback runbook (DEPLOY.md); report formats 2–10 readable |
| Tests | 785 / 785 in pull_request run [46502367639](https://github.com/adyashachakra/shelf-index/actions/runs/46502367639) on `6ae4b0b`, and in pull_request run [46508600083](https://github.com/adyashachakra/shelf-index/actions/runs/46508600083) on the final head `259ca40` |
| CI after merge | push run [46514789209](https://github.com/adyashachakra/shelf-index/actions/runs/46514789209) on `main` @ `2e89df6`: success, 785 / 785 |
| Security | `npm audit`: 0 vulnerabilities, no gate exceptions. `npm audit signatures`: 98 registry signatures and 60 attestations verified (run 46502367639). Advisory GHSA-mrhx-c7xc-m3w5 resolved by the Zod upgrade |
| Pre-release review | Final audit of PR #2: no critical findings; operational items H1 (fixed in `259ca40`) and H2 (verified: no audit in flight at merge) |
| Production deployment | `ErR3Bcc9J`, Ready, current. V1.0 deployment `3iP66wUZ9` became the immediate rollback target |
| Post-release verification | Live pages; one approved `/api/health` call (`ok: true`); one approved Production audit (Sulwhasoo, Skincare): 11 of 11 stages, 18 Gemini requests, 9 Tavily credits, no warnings |
| Known limitations | No Content-Security-Policy header; no `.gitignore`; transitional legacy visitor-identifier read; out-of-range exclusions can rest on the model's verdict without a quote; no market stated in visibility questions; document-sharing sites could be used as evidence. Each was addressed in V1.2 development, except that the market is now disclosed rather than selectable (the selector, M4, was deferred beyond V1.2) |

**V1.1 working branches.** Earlier V1.1 work reached `main` only through PR #2. Round numbers match
`BUILD_JOURNAL.md`.
- `v1.1-cetaphil-fixes`: Round 1, `0569b43`, `d35ca16` and `a4c71a0` (the first fixes and patch 2), 15 Nov.
- `v1.1-patch-3`: patch 3, `7c18acb`, 15 Nov (start of Rounds 2–4).
- `v1.1-patch-4`, which continued from patch 3:
  - patches 4 to 6b (`6ae0f48` to `8ed95d6`, 15 Nov; Rounds 2–4);
  - patches 7 and 8 (`552b8af`, `6e66a65`, 16–17 Nov; Round 5).
- `v1.1-gemini-request-accounting`: Round 6, `392d3eb` and `2521d7a`, 19 Nov.
- `v1.1-evidence-quality-format9`: Round 7, report format 9 (`e7f81e6`, 23 Nov), already on this branch before PR #1.
  - Then PR [#1](https://github.com/adyashachakra/shelf-index/pull/1) merged `v1.1-format9-cos-id-fix` into it, with
    commits `8885362` and `96d5e4e` (the "ID:" fix and report format 10), on 23 Nov 2026 at 21:07 UTC.
  - GitHub records the merge commit as `96d5e4e`.
- `v1.1-release-hardening`: release hardening, 24–30 Nov, merged to `main` by PR #2.

**Live Preview audits during V1.1**, each approved by Adyasha Chakra unless noted:
- Cetaphil runs 2–6 (15–16 Nov);
- an accidental COS-in-Skincare run (16 Nov), which she chose to keep as a documented experiment;
- COS, Clothing and fashion (17 Nov);
- COS on report format 8 (19 Nov);
- COS on format 10 at `d827ff3` (29 Nov ET).

---

## Merged development work (not in Production)

### V1.2 M0: integration branch and protection
| Field | Value |
|---|---|
| Date | 1 Dec 2026 |
| Branch | `v1.2-development`, created from `main` @ `2e89df6` |
| Protection | Ruleset "Protect v1.2-development": pull request required; "Verify on Node 26" and "Vercel" checks; no force push or deletion; no bypass. Approved by Adyasha Chakra, who completed GitHub's password confirmation herself |
| Decisions | Adyasha Chakra decided D-A (V1.2 release hold, above), D-C (low-quality domain list) and D-E (Preview audit budget, each audit approved separately) |
| Deployment | Vercel Preview build only. **No live Preview audit** |

### V1.2 CI trigger for development pull requests (PR #4)
A separately authorised workflow change, not part of the original M0 scope.

| Field | Value |
|---|---|
| Pull request | [#4](https://github.com/adyashachakra/shelf-index/pull/4), `v1.2-ci-pr-trigger` → `v1.2-development`: `.github/workflows/ci.yml` +1 / −1 (pull requests into `v1.2-development` now run CI) |
| Approval | Merge approved by Adyasha Chakra in writing |
| Merge commit | `cc4897c` (1 Dec 2026, 04:49 UTC) |
| CI | pull_request run [46577905113](https://github.com/adyashachakra/shelf-index/actions/runs/46577905113): success, 785 / 785; push run [46578480961](https://github.com/adyashachakra/shelf-index/actions/runs/46578480961): success, 785 / 785 |
| Deployment | Vercel Preview build only. **No live Preview audit** |

### V1.2 M1: evidence integrity
| Field | Value |
|---|---|
| Merge date | 1 Dec 2026, 05:32 UTC |
| Pull request | [#3](https://github.com/adyashachakra/shelf-index/pull/3), `v1.2-m1-integrity` @ `8ddab71` → `v1.2-development`; 1 commit, 9 files, +635 / −57 |
| Approval | Scope authorised and merge approved by Adyasha Chakra in writing, after a final review |
| Merge commit | `61aa9af` (tree identical to the tested merge result) |
| Changes | D1: theme evidence must match the theme's sentiment (`lib/evidence/themes.ts`, `perception.ts`). D2: insight quotes only from the verified supporting passage (`lib/report/digest.ts`, `build.ts`). D3: the price gate isn't triggered by retailer phrases in non-pricing claims (`lib/evidence/price.ts`, `claim-check.ts`) |
| Tests | 15 new, including an anonymised fixture replay; 800 / 800 (pull_request run [46582760375](https://github.com/adyashachakra/shelf-index/actions/runs/46582760375); push run [46583715212](https://github.com/adyashachakra/shelf-index/actions/runs/46583715212)) |
| Security | `npm audit`: 0 vulnerabilities; gate 0 allowlisted, 0 blocking |
| Deployment | Vercel Preview build only. **No live Preview audit.** The V1.2 acceptance criterion requiring an approved Preview audit remained outstanding at the time (criterion 8 passed on 13 Dec 2026; see below). Production unchanged (V1.1) |
| Known follow-ups | "Complaint as fact" can show another complaint theme's quote; retailer-brand claims can escape the price gate; two untested paths. Planned for M3 (done in M3, PR #9) |

### V1.2 M2: clarity, plus the portfolio documentation
| Field | Value |
|---|---|
| Merge date | 1 Dec 2026, 18:07 UTC |
| Pull request | [#5](https://github.com/adyashachakra/shelf-index/pull/5), `v1.2-m2-clarity` @ `a6892fa` → `v1.2-development`; opened and merged 1 Dec 2026; 4 commits, 30 files, +1,528 / −34 |
| Approval | Scope set and merge approved by Adyasha Chakra in writing, after a final pre-merge review of all 30 files |
| Merge commit | `8b3dbb8` (parents `61aa9af` and `a6892fa`; tree identical to the tested merge result `bacf3ea`) |
| Branch | `v1.2-m2-clarity`, from `v1.2-development` @ `61aa9af` |
| Scope | Set by Adyasha Chakra, including the exact market-disclosure wording |
| Changes | E4: low-quality document-sharing domains excluded from claim, review and competitor searches, and filtered after the search, subdomains included. E8: market disclosure beside the visibility score, in "What Gemini says" and in the limitations. E3: YouTube videos labelled `YouTube video: "<title>" (<channel>)`. E9: limit messages name the reset time from `QUOTA_TIMEZONE` (midnight Pacific by default). E6: a clear message for brand names in non-Latin script. C1–C3: DEPLOY.md. Plus `docs/portfolio/`. Test-only: quota tests made independent of the calendar date (8 test files) |
| Not changed | Report format (still 10), scoring formulas, number of Gemini or Tavily requests, quota ceilings and accounting |
| Tests (local, Node 22, at the first PR commits) | 817 / 817 (17 new); both TypeScript checks; UI smoke render; `npm audit`: 0 vulnerabilities. The production build couldn't run in the assistant's sandbox (Google Fonts download blocked); CI runs it |
| PR history: commits and CI before the merge | `74fa5d4` (M2 and documentation): CI failed one test, the project's name-spelling check. `bf9eebf` (spelling fix): pull_request run [46587627952](https://github.com/adyashachakra/shelf-index/actions/runs/46587627952) on merge result `d67cf0e` succeeded (817 / 817 tests, production build compiled, 98 registry signatures and 60 attestations verified, 0 vulnerabilities); push run [46587619971](https://github.com/adyashachakra/shelf-index/actions/runs/46587619971) succeeded. `dd339b3` (documentation finalised): runs [46686638888](https://github.com/adyashachakra/shelf-index/actions/runs/46686638888) and [46686627533](https://github.com/adyashachakra/shelf-index/actions/runs/46686627533) failed 25 tests because of a date-dependent test setup that pre-dated M2. `a6892fa` (test-only date fix): pull_request run [46697386479](https://github.com/adyashachakra/shelf-index/actions/runs/46697386479) on merge result `bacf3ea` succeeded (817 / 817 tests, production build compiled, 98 registry signatures and 60 attestations verified, 0 vulnerabilities); push run [46697369610](https://github.com/adyashachakra/shelf-index/actions/runs/46697369610) succeeded; Vercel check succeeded |
| CI after merge, on `8b3dbb8` | push run [46711090034](https://github.com/adyashachakra/shelf-index/actions/runs/46711090034): success, 817 / 817 tests, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Deployment | Vercel Preview of `8b3dbb8`: Ready. **No live Preview audit was performed.** Production unchanged: V1.1, `main` @ `2e89df6` |
| Known follow-ups | One M2 test (the format-10 check in `tests/v1-2-m2-clarity.test.ts`) only checks an object it builds itself; a test-quality follow-up (replaced in M3, PR #9) |

### V1.2 documentation reconcile (PR #6)
| Field | Value |
|---|---|
| Merge date | 1 Dec 2026, 23:58 UTC |
| Pull request | [#6](https://github.com/adyashachakra/shelf-index/pull/6), `v1.2-docs-m2-reconcile` @ `1654b9d` → `v1.2-development`; 1 commit, 5 files, +107 / −29 (documentation only) |
| Approval | Merge approved by Adyasha Chakra in writing |
| Merge commit | `f1a2e8e` |
| CI | pull_request run [46719455447](https://github.com/adyashachakra/shelf-index/actions/runs/46719455447): success; push run on the merge commit [46774758483](https://github.com/adyashachakra/shelf-index/actions/runs/46774758483): success, 817 / 817, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Deployment | Vercel Preview build only. **No live Preview audit** |

### V1.2 B1: repository hygiene and Content-Security-Policy in report-only mode
| Field | Value |
|---|---|
| Merge date | 2 Dec 2026, 01:06 UTC |
| Pull request | [#7](https://github.com/adyashachakra/shelf-index/pull/7), `v1.2-b1-security-hygiene` @ `aea15fb` → `v1.2-development`; 1 commit, 4 files, +145 / −0 |
| Approval | Scope (report-only header; no enforcing policy, no reporting address, no Production change) set and merge approved by Adyasha Chakra in writing |
| Merge commit | `22a44c8` |
| Changes | `.gitignore` (local secrets and build output stay out of Git; `.env.example` kept; the `AGENTS.md` file that `next dev` writes is ignored). A `Content-Security-Policy-Report-Only` header on every page (`next.config.ts`), which reports and blocks nothing. Header tests (`tests/security-headers.test.ts`). DEPLOY.md note |
| CI | pull_request run [46783547931](https://github.com/adyashachakra/shelf-index/actions/runs/46783547931): success; push run on the merge commit [46784476969](https://github.com/adyashachakra/shelf-index/actions/runs/46784476969): success, 823 / 823, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Deployment | Vercel Preview build only. Its browser console showed report-only policy messages, including ones caused by Vercel's own toolbar on Previews; they were recorded and left as they are (the policy was not changed to silence them). **No live Preview audit** |

### V1.2 B2: removal of the V1.0 legacy visitor identifier
| Field | Value |
|---|---|
| Merge date | 5 Dec 2026, 03:32 UTC |
| Pull request | [#8](https://github.com/adyashachakra/shelf-index/pull/8), `v1.2-b2-legacy-visitor-hash` @ `3955619` → `v1.2-development`; 1 commit, 4 files, +119 / −48 |
| Approval | Adyasha Chakra authorised a read-only check of the live deployment history first, approved the plan with a release safeguard, and approved the merge in writing |
| Merge commit | `1ab65ee` |
| Changes | V1.1 still read the old, unkeyed visitor counter that V1.0 wrote, for the switch-over day. V1.2 neither writes nor reads it (`lib/quota/visitor-id.ts`). The keyed HMAC identifier is unchanged. README.md updated. DEPLOY.md gained a mandatory, version-based release-day check: V1.2 may be released only when no V1.0 code has served Production during the current Pacific quota day, after at least one complete quota day on V1.1 or later |
| Tests | `tests/visitor-privacy.test.ts`: 17 tests, including the removal (B2-1) and a check, on an isolated test database, that the app's Redis keys are only of the expected types (B2-2) |
| CI | pull_request run [47244639091](https://github.com/adyashachakra/shelf-index/actions/runs/47244639091): success; push run on the merge commit [47473793799](https://github.com/adyashachakra/shelf-index/actions/runs/47473793799): success, 825 / 825, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Deployment | Vercel Preview build only. **No live Preview audit.** Reaches Production only with the V1.2 release |

### V1.2 M3: evidence-backed range exclusions, honest gap wording, audit notice (report format 11)
| Field | Value |
|---|---|
| Merge date | 5 Dec 2026, 06:46 UTC |
| Pull request | [#9](https://github.com/adyashachakra/shelf-index/pull/9), `v1.2-m3-product` @ `8338347` → `v1.2-development`; 1 commit, 48 files, +1,380 / −130 |
| Approval | Adyasha Chakra set the final scope (D1–D4, report format 11, the exact variance-disclosure wording), reviewed the implementation, asked for a visual check of the Vercel Preview, and approved the merge in writing |
| Merge commit | `d7eef70` (tree identical to the reviewed head) |
| Changes | D1: a question is left out as outside the brand's product range only on an explicit statement quoted from the brand's own site (`lib/evidence/range-exclusion.ts`); otherwise it is counted and marked "range verdict not used". D2: "Not addressed" became "Not found in the pages read", with the number of pages read. D3: typed warning codes and an audit notice that separates an incomplete audit from reduced coverage (`lib/report/audit-notice.ts`). D4: follow-ups from M1, including "complaint as fact" quoting only the best-matching complaint theme. A variance disclosure on the score cards and in the methodology. Report format 11 (formats 2–11 readable; no migration) |
| Tests | 39 new in `tests/v1-2-m3-product.test.ts`, plus a real format-10 report fixture generated from the code before the change; 865 / 865 |
| CI | pull_request run [47489008063](https://github.com/adyashachakra/shelf-index/actions/runs/47489008063): success; push run on the merge commit [47490691682](https://github.com/adyashachakra/shelf-index/actions/runs/47490691682): success, 865 / 865, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Preview check | The example report and a format-10 Production report opened on the Preview with the new wording (read-only, no audit) |
| Known follow-up | The positioning check still took excerpts from every complaint theme (N1, below) |

### V1.2 N1: positioning excerpts from the matching complaint theme only
| Field | Value |
|---|---|
| Merge date | 5 Dec 2026, 17:54 UTC |
| Pull request | [#10](https://github.com/adyashachakra/shelf-index/pull/10), `v1.2-n1-positioning-passages` @ `614b7e9` → `v1.2-development`; 1 commit, 2 files, +250 / −9 |
| Approval | Adyasha Chakra approved the investigation, chose the smallest correction (Option 1), and approved the commit, PR and merge in writing |
| Merge commit | `b654027` (tree identical to the reviewed head) |
| Changes | "Positioning contradicts experience" now uses the same rule as "complaint as fact": only the quote of the complaint theme sharing the most evidence with the finding; a tie or no shared evidence shows no excerpt (`lib/report/build.ts`). No report format change |
| Tests | 9 new in `tests/v1-2-n1-positioning.test.ts` (6 of them fail on the previous code); 874 / 874 |
| CI | pull_request run [47548403366](https://github.com/adyashachakra/shelf-index/actions/runs/47548403366): success; push run on the merge commit [47550543268](https://github.com/adyashachakra/shelf-index/actions/runs/47550543268): success, 874 / 874, production build compiled, 98 registry signatures verified, 0 vulnerabilities |
| Deployment | Vercel Preview build only |

---

## Acceptance audits (not in Production)

### V1.2 acceptance audit (criterion 8)
| Field | Value |
|---|---|
| Date | 13 Dec 2026, 18:10 UTC |
| Where | The `v1.2-development` Vercel Preview at `b654027`, with Preview data kept apart from Production |
| Approvals | Adyasha Chakra deferred M4 and M5 beyond V1.2 (5 Dec 2026, ET), approved a read-only pre-flight, asked for billing and usage protections to be verified first, then approved exactly one audit (Sulwhasoo, Skincare) with no re-runs |
| Billing check (read-only) | The Google Cloud project behind the Gemini and YouTube keys had no billing account (AI Studio: Free tier). Tavily: free Researcher plan, pay-as-you-go off, no payment method |
| Result | Completed (all stages), report format 11, full research depth, no warnings. 16 Gemini requests, 9 Tavily credits, 4 YouTube videos and 18 comments |
| Criterion 8 | **Passed.** Live: the market disclosure, the excluded document-sharing sites, "Not found in the pages read", the D1 rule correctly not excluding a question without an explicit statement, the price-tier exclusion, only verified passages under "Between the lines", claim checks, request limits |
| Not exercised live | No complaint theme reached two sources, so "complaint as fact", the positioning check and the N1 correction did not run; nor did an accepted explicit exclusion, reduced depth or the 'incomplete' audit notice. These are covered by automated tests only. Item-level sentiment labels are not stored in the report, so theme filtering is verified by automated tests |
| Observation | The Reddit search returned no threads, so the audience sample was smaller than in the 1 Dec Production audit |

---

## Planned or deferred (not implemented)
- **V1.2 Production release:** a pull request `v1.2-development` → `main`. Acceptance criterion 8 passed on 13 Dec
  2026. It still requires:
  - Adyasha Chakra's explicit approval, under decision D-A (revisit around 16 Dec 2026);
  - the release-day checks in DEPLOY.md ("Releasing V1.2 to the live site"), including the visitor-identifier check.
- **Deferred beyond V1.2** (decided by Adyasha Chakra, 5 Dec 2026 (ET); not implemented):
  - **M4:** an optional market selector, a Tavily country boost and per-score limitations;
  - **M5:** transliteration of letters such as ø, æ, ß, ł and œ.
- **Not yet decided:** an enforcing Content-Security-Policy header.
