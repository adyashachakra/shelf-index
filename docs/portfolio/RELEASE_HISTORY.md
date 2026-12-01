# Shelf Index: release history

A record of what was built, merged and released, with links to verify each entry.
- Repository: <https://github.com/adyashachakra/shelf-index>
- CI runs: <https://github.com/adyashachakra/shelf-index/actions/runs/RUN_ID> (replace `RUN_ID`)

**Two kinds of entry:**
- **Production release:** reached `main` and the live site.
- **Merged development work:** merged into a development branch. It is built as a Vercel **Preview** only and isn't live.

Test counts are those reported by the CI run named. GitHub Actions CI exists from 26 Nov 2026; earlier work was tested
locally and on Vercel Previews.

---

## Production releases

### V1.0: first live version
| Field | Value |
|---|---|
| Date | 15 Nov 2026 (first deployment); redeployed 16 Nov 2026 with Production limits restored |
| Branch / commit | `main` @ `9bd4f81` ("Add files via upload", 82 files). Preserved on `backup-v1.0-original` |
| Pull request | None (uploaded through GitHub's website before branch protection existed) |
| Tests / CI | No test folder on `main` and no CI at the time. Verified by a live audit (Cetaphil, Skincare: 16 Gemini requests, 9 Tavily credits) |
| Production deployments | `HxCyx6Kkb` and `9UQ4staFu` (15 Nov); `3iP66wUZ9` (16 Nov, the current rollback target, retained until about 15–16 Dec 2026) |
| Known limitations at release | Fixed in V1.1: price-tier and claim evidence too loose; model-written counts; brand-identity mistakes for short or look-alike names |

### V1.1: evidence quality, identity checks, cost accounting, security hardening
| Field | Value |
|---|---|
| Release date | **30 Nov 2026**, 21:15 UTC |
| Pull request | [#2](https://github.com/adyashachakra/shelf-index/pull/2), `v1.1-release-hardening` → `main`; 24 commits, 112 files, +16,963 / −540 |
| Merge commit | `2e89df6` (parents `9bd4f81` V1.0 and `259ca40`) |
| Major components changed | Evidence rules and look-alike handling (`lib/evidence/*`); identity and category checks; Gemini request accounting and the 60-request ceiling; cache safety for degraded reports; Preview key namespace; HMAC visitor identifier; Zod 4.6.7; CI workflow; release and rollback runbook (DEPLOY.md); report formats 2–10 readable |
| Tests | 785 / 785 (pull_request run [46502367639](https://github.com/adyashachakra/shelf-index/actions/runs/46502367639) on `6ae4b0b`; pull_request run [46508600083](https://github.com/adyashachakra/shelf-index/actions/runs/46508600083) on the final head `259ca40`, success) |
| CI after merge | push run [46514789209](https://github.com/adyashachakra/shelf-index/actions/runs/46514789209) on `main` @ `2e89df6`: success |
| Security | `npm audit`: 0 vulnerabilities, no gate exceptions. `npm audit signatures`: 98 registry signatures and 60 attestations verified (run 46502367639). Advisory GHSA-mrhx-c7xc-m3w5 resolved by the Zod upgrade |
| Pre-release review | Final audit of PR #2: no critical findings; operational items H1 (fixed in `259ca40`) and H2 (verified: no audit in flight at merge) |
| Production deployment | `ErR3Bcc9J`, Ready, current |
| Post-release verification | Live pages; one approved `/api/health` call (`ok: true`); one approved Production audit (Sulwhasoo, Skincare): 11 of 11 stages, 18 Gemini requests, 9 Tavily credits, no warnings |
| Known limitations | No Content-Security-Policy header; no `.gitignore`; transitional legacy visitor-identifier read; out-of-range exclusions can rest on the model's verdict without a quote; no market stated in visibility questions; document-sharing sites could be used as evidence. Each is addressed or planned in V1.2 |

Earlier V1.1 work reached `main` only through PR #2. Its intermediate branches and Preview validations were:
- `v1.1-cetaphil-fixes`: rounds 1–2;
- `v1.1-patch-3` and `v1.1-patch-4`: patches 3–8;
- `v1.1-gemini-request-accounting`: request accounting and ceiling;
- `v1.1-evidence-quality-format9` with PR [#1](https://github.com/adyashachakra/shelf-index/pull/1), merged 23 Nov as
  `96d5e4e`: formats 9 and 10.

---

## Merged development work (not in Production)

### V1.2 M0: integration branch, protection and CI trigger
| Field | Value |
|---|---|
| Dates | 1 Dec 2026 |
| Branch | `v1.2-development`, created from `main` @ `2e89df6` |
| Protection | Ruleset "Protect v1.2-development" (pull request required; "Verify on Node 26" and "Vercel" checks; no force push or deletion; no bypass) |
| Pull request | [#4](https://github.com/adyashachakra/shelf-index/pull/4), `v1.2-ci-pr-trigger` → `v1.2-development`: `.github/workflows/ci.yml` +1 / −1 (pull requests into `v1.2-development` now run CI) |
| Merge commit | `cc4897c` |
| CI | pull_request run [46577905113](https://github.com/adyashachakra/shelf-index/actions/runs/46577905113): success; push run [46578480961](https://github.com/adyashachakra/shelf-index/actions/runs/46578480961): success, 785 / 785 |
| Deployment | Preview only |

### V1.2 M1: evidence integrity
| Field | Value |
|---|---|
| Merge date | 1 Dec 2026, 05:32 UTC |
| Pull request | [#3](https://github.com/adyashachakra/shelf-index/pull/3), `v1.2-m1-integrity` @ `8ddab71` → `v1.2-development`; 9 files, +635 / −57 |
| Merge commit | `61aa9af` (tree identical to the tested merge result) |
| Changes | D1: theme evidence must match the theme's sentiment (`lib/evidence/themes.ts`, `perception.ts`). D2: insight quotes only from the verified supporting passage (`lib/report/digest.ts`, `build.ts`). D3: the price gate isn't triggered by retailer phrases in non-pricing claims (`lib/evidence/price.ts`, `claim-check.ts`) |
| Tests | 15 new, including an anonymised fixture replay; 800 / 800 (pull_request run [46582760375](https://github.com/adyashachakra/shelf-index/actions/runs/46582760375); push run [46583715212](https://github.com/adyashachakra/shelf-index/actions/runs/46583715212)) |
| Security | `npm audit`: 0 vulnerabilities; gate 0 allowlisted, 0 blocking |
| Deployment | Preview only. Production unchanged (V1.1) |
| Known follow-ups | "Complaint as fact" can show another complaint theme's quote; retailer-brand claims can escape the price gate; two untested paths. Planned for M3 |

---

## In review

### V1.2 M2: clarity, plus this portfolio documentation
| Field | Value |
|---|---|
| Branch | `v1.2-m2-clarity`, from `v1.2-development` @ `61aa9af` |
| Pull request | Opened 1 Dec 2026 into `v1.2-development`; **not merged** |
| Changes | E4: low-quality document-sharing domains excluded from claim, review and competitor searches, and filtered after the search, subdomains included. E8: market disclosure beside the visibility score, in "What Gemini says" and in the limitations. E3: YouTube videos labelled `YouTube video: "<title>" (<channel>)`. E9: limit messages name the reset time from `QUOTA_TIMEZONE` (midnight Pacific by default). E6: a clear message for brand names in non-Latin script. C1–C3: DEPLOY.md. Plus `docs/portfolio/` |
| Not changed | Report format (still 10), scoring formulas, number of Gemini or Tavily requests, quota ceilings and accounting |
| Tests (local, Node 22) | 817 / 817 (17 new); both TypeScript checks; UI smoke render; `npm audit`: 0 vulnerabilities. The production build couldn't run in the assistant's sandbox (Google Fonts download blocked); CI runs it |
| CI / Vercel | Recorded on the pull request; see the PR's checks |
| Deployment | Preview only after merge; no Production release planned before about 16 Dec 2026 (decision D-A) |

---

## Planned (not started)
- **M3:**
  - legacy visitor-identifier removal;
  - a quote requirement for out-of-range exclusions;
  - M1 follow-ups;
  - signature-question grammar;
  - count wording;
  - a CSP header (report-only first);
  - `.gitignore`.
- **M4:** an optional market selector, a Tavily country boost and per-score limitations (report format 11).
- **M5:** transliteration of letters such as ø, æ, ß, ł and œ.
- **V1.2 Production release:** a pull request `v1.2-development` → `main`, after acceptance criteria, an approved
  Preview audit and Adya's explicit approval.
