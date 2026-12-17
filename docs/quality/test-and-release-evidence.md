# Testing, QA and release evidence

Revision 1, 15 Dec 2026. Every result names the commit it ran on. "Fresh" means run in this session; "historical" means from an earlier dated record.

## Test results

| Date (ET) | Commit | Result | Kind |
| --- | --- | --- | --- |
| 15 Dec, about 21:10 | `94ad82e` (merge of PR #16) | 891/891 pass, 0 fail, 0 cancelled, 0 skipped; `tsc` clean | Fresh, local, Node 26.15, Redis 6399 |
| 15 Dec | `94ad82e` | CI "Verify on Node 26" success (01:04 UTC 16 Dec); Vercel Preview success | GitHub API |
| 15 Dec, about 19:55 | `07c2e82` (same tree) | 891/891 pass | Fresh at the time; separate run |
| 15 Dec | `f7ded59` | 890/890; PDF checked at A4 (example 14 sheets, stress report 17 sheets) | Historical, this session |
| 14 Dec | `64d8326` | 874/874; build; 0 vulnerabilities; 98 signatures | Historical (takeover baseline) |

## Trial merges of open PRs onto `94ad82e` (15 Dec, throwaway worktree, nothing committed)

| PR | Result |
| --- | --- |
| #12 | Clean merge; 891 pass; tsc clean |
| #13 | Clean merge; 909 pass; tsc clean |
| #14 | Clean merge; 908 pass; tsc clean |
| #15 | Clean merge; 907 pass; tsc clean |

## Browser and device checks

| Date | Build | What | Result |
| --- | --- | --- | --- |
| 15 Dec | Local build, tree of `07c2e82` / `94ad82e` | Routes /, /example, /example/pdf, /history, /privacy, unknown report id, 404 | All load; unknown report id without a store shows "report store not reachable" (local build has no Redis credentials) |
| 15 Dec | Same | axe-core 4, WCAG 2.1 A/AA, at 1440 and 390 px | 3 serious issue types (see release readiness) |
| 15 Dec | Same | Security headers | nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy; CSP Report-Only |
| 15 Dec | Earlier builds | Mobile menu at 390, 360, 320 px; cursor trail; My audits states; header | Pass (see V2.1 status record) |

## Live audits

| Date | Version | Brand | Result |
| --- | --- | --- | --- |
| 13 Dec | V1.2 Preview | Sulwhasoo, Skincare | Accepted; format 11; 0 / 93 / 81; 0 Reddit items |
| None | V2.1 | None | Not run (needs approval) |

## Known untested areas

V2.1 interface with live data; the "available" state in My audits; Gemini-written questions with category hints; a V1.1-started audit finished by V1.2 end to end; a V1.2 audit finished after a rollback to V1.1; screen-reader use of the report and charts.

## Outstanding risks

See `docs/roadmap/roadmap-dependencies-and-risks.md`.
