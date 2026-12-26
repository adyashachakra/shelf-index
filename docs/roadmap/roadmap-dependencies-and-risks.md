# Roadmap, dependencies and risks

Revision 1, 15 Dec 2026. Owner decisions are cited by number (15 Dec 2026). Everything else is a Claude recommendation awaiting approval. Diagram: `docs/diagrams/07-roadmap-dependencies.mmd`.

## Traceability from the original scope

| Scope item (handover Part 3) | Delivered | Approved change | Deferred | Remaining |
| --- | --- | --- | --- | --- |
| AI visibility | Gemini, one run per question | Direction A (decision 2) | Multi-AI (3); repeated runs (5) | F3 to F6 |
| Audience | Implemented | Neutral kept as defined (report decision 2) | Phase 2 attribution (paused) | |
| Content and SEO | Buyer-question coverage | AI-readiness as supporting module (2) | SEO, Search Console (3) | F1 |
| Product commerce | Question-level discoverability | | Commerce module (3) | F2 (narrow, unscored) |
| Competitors | Implemented | Map axis 40 to 100, labelled midlines | | F3 |
| Strategy and actions | Evidence-linked fixes | | Phase 2 (paused) | |
| Reports and history | 7-day store, browser list, 12-page report | Retention kept (6) | Comparisons | |
| MCP | None | | Deferred (3) | |

## Release gates

1. Release-readiness items marked "release blocker" and "must fix" closed (see the readiness report).
2. One or more approved Preview audits on the release commit.
3. DEPLOY.md updated for V2.1 and its part A checks done on the day.
4. Adyasha Chakra approves the release (decision 8 holds Production until then).

## Dependencies

- F1 needs PR #13 (safe fetcher) and PR #14 (robots parser).
- F2 needs PR #13 and PR #15 (page metadata).
- F3 is easier after F4 (both read stored Gemini answers).
- Repeated runs should follow F6, so variance is measured with a known extraction accuracy.

## Risk register

| Risk | Likelihood | Impact | Mitigation | Owner |
| --- | --- | --- | --- | --- |
| Scores move between runs (single run per question) | High (DOCUMENTED: content gap 33 to 78 over six runs) | Trust | Variance disclosed; repeated runs deferred | Adyasha Chakra |
| Reddit evidence thin through web search | High (0 Reddit items, 13 Dec) | Audience coverage | Shown as unavailable, not zero | Accepted |
| V2.1 never run live | Certain today | Release | Approved Preview audit | Adyasha Chakra |
| V1.1 rollback window closes when its deployment ages out | Likely from about 30 Dec 2026 (DEPLOY.md) | Rollback | Release before then or accept a slower rebuild | Adyasha Chakra |
| Free-tier change by a provider | Possible | Service | Stop and explain; no paid fallback | Monitor |
| Accessibility gaps | Found 15 Dec | Some users excluded | Must-fix list | Implementation |
| CSP only in Report-Only mode | Certain | Defence in depth | Documented; enforce after a clean report period | Later |
| Documentation drift | Medium | Credibility | One canonical tree; dated revisions | Process |
