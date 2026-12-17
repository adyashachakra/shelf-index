# Shelf Index documentation

The canonical documentation for Shelf Index, versioned with the code. Structure approved by Adyasha Chakra on 15 Dec 2026 (owner decision 7).

**Status of this set:** prepared on 15 Dec 2026 for review. It is not committed and not on any branch. Adding it to `v1.2-development` is a repository change that needs Adyasha Chakra's approval.

**Credit:** Product vision and direction: Adyasha Chakra. Implementation: AI-assisted (Claude), directed and reviewed by Adyasha Chakra.

## Evidence labels used in every file

| Label | Meaning |
| --- | --- |
| VERIFIED | Checked directly, with a date, against code, GitHub, a test run or a browser |
| IMPLEMENTED, NOT VERIFIED | In code, not yet exercised end to end with live data |
| DOCUMENTED | Taken from an earlier dated record, not re-checked |
| ESTIMATED | A calculation or judgement, not a measurement |
| PROPOSED | A recommendation, not approved |
| NOT VERIFIED | Could not be checked |
| REQUIRES MY APPROVAL | Waits for Adyasha Chakra |

## Map

| Area | File | Status |
| --- | --- | --- |
| Index | `docs/README.md` | New |
| Product origin and problem | `docs/product/01-origin-and-problem.md` | New |
| Vision, positioning, users | `docs/product/02-strategy-and-positioning.md` | New |
| Requirements and specification compliance | `docs/product/03-requirements-and-compliance.md` | New |
| User journeys and information architecture | `docs/product/04-journeys-and-information-architecture.md` | New |
| Architecture and data flow | `docs/portfolio/ARCHITECTURE.md` (existing) + `docs/_proposed/ARCHITECTURE-v2.1-additions.md` | Existing, extend |
| Research and competitors | `docs/research/competitors-2026-12-15.md` | New, dated |
| Design system and iterations | `docs/design/design-system-and-iterations.md` | New |
| Decisions | `docs/portfolio/PRODUCT_DECISION_LOG.md` (existing, PD-01 to PD-22) + `docs/_proposed/PRODUCT_DECISION_LOG-PD-23-to-PD-30.md` | Existing, append |
| Testing, QA and release evidence | `docs/quality/test-and-release-evidence.md` | New |
| Roadmap, dependencies, risks | `docs/roadmap/roadmap-dependencies-and-risks.md` | New |
| Project tracker | `docs/PROJECT_TRACKER.md` (PR #12, unmerged) + `docs/_proposed/PROJECT_TRACKER-update-2026-12-15.md` | Pending merge decision |
| Diagrams | `docs/diagrams/*.mmd` (7, Mermaid) | New |
| Release, operations | `DEPLOY.md` (repo root) | Existing, authoritative; needs a V2.1 update |
| Product and method reference | `README.md` (repo root) | Existing, authoritative |
| Build history, releases, AI workflow | `docs/portfolio/BUILD_JOURNAL.md`, `RELEASE_HISTORY.md`, `AI_WORKFLOW.md` | Existing; V2.1 not yet recorded |

## Rules

1. One source of truth: this `docs/` tree. Project notes on claude.ai are the dated working log and feed it.
2. Historical records are never rewritten. A change is a new dated revision or an appended entry.
3. Owner decisions and Claude recommendations are always labelled differently.
4. A feature is never marked complete because a plan describes it.
5. Test results always name the commit they ran on.
