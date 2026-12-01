# Shelf Index: AI-assisted development workflow

How AI is used to build Shelf Index, and how human direction, review and independent checks keep control of the
product.

## Who does what

| Role | Who | Examples |
|---|---|---|
| **1. Product direction and decisions** | Adyasha (Adya) Chakra, founder | The idea, users and proposition; ground rules ($0 cost, honest metric names, evidence for every claim); scoring choices; what each milestone contains; approving or rejecting every proposal; authorising every merge, release, live audit and settings change |
| **2. Technical work assisted or implemented by AI** | Claude (Anthropic), working to Adya's written instructions | Writing and changing code and tests; investigating defects; drafting proposals, review packages and documentation; running local checks; preparing branches and pull requests |
| **3. Independent verification** | Automated checks, plus Adya's review | Unit and integration tests against a real Redis; two TypeScript checks; UI smoke render; the real production build; dependency signature and vulnerability gates in GitHub Actions; Vercel Preview builds; read-only checks of deployments; live audits only when approved |

**The code is AI-generated.** Adya did not write it by hand.
- Commits produced in Claude sessions carry a `Co-Authored-By: Claude …` line and usually a link to the session that
  produced them (for example `a4c71a0`, `e7f81e6` and `ec73a3b`).
- Early versions were generated as ZIP files and uploaded by Adya through GitHub's website ("Add files via upload").

**Adya's contribution is the product:**
- deciding what to build and why;
- reading every report critically;
- setting the rules;
- deciding what ships.

**ChatGPT.** Adya also uses ChatGPT for product reasoning, reviewing decisions and evaluating outputs, as she describes
it. Those conversations are not part of this repository or its project records, so they are *not independently
verified* here. The instructions given to Claude often arrive as structured documents (milestone briefs with
restrictions and acceptance criteria) prepared outside these sessions.

## How work is defined

1. **Observe.** Most work starts from a real report. Adya reads a live audit and flags each place where a sentence
   isn't supported by its cited evidence. Example: the Sulwhasoo audit led to M1's three defects.
2. **Investigate read-only.** Claude traces the cause in the code with file and line references, and labels each item
   as a confirmed defect, an enhancement or an unproven hypothesis.
3. **Propose.** A written proposal gives options, sizes, risks, tests and acceptance criteria. Examples: the V1.2
   development plan and the roadmap review.
4. **Decide.** Adya approves, rejects or changes items, and records decisions (for example D-A to D-E for V1.2).
5. **Authorise one milestone at a time.** Each brief lists exactly what may change and what may not. The standing
   restrictions are:
   - no merge;
   - no Production change;
   - no environment-variable or Redis change;
   - no live audits without separate approval;
   - no scope creep into later milestones.
6. **Implement on a branch.** One short-lived branch per milestone, then one pull request.
7. **Verify** (next section), report, and **stop** for approval.

Acceptance criteria are written before implementation. Example from the V1.2 plan: "No complaint or praise theme cites
an item labelled with the opposite sentiment."

## How generated code is checked rather than trusted

- **Tests for every change.**
  - New behaviour gets focused tests.
  - Defects get a test that reproduces them; M1 replays an anonymised excerpt of the real audit that exposed them.
- **Break-it checks.** Safeguards are deliberately removed in a throwaway copy to show that a test fails. Examples: the
  Gemini ceiling work (15 checks) and the M2 low-quality-domain filter (removing the post-filter or the exclusion fails
  the new tests).
- **Two TypeScript checks:**
  - engine, API routes and tests;
  - pages and components.
- **UI smoke render.** Every page and several saved-report formats are rendered on the server and checked for expected
  text. The check also asserts that content an old report never held isn't invented.
- **CI on the merge result.** GitHub Actions runs the full suite, the production build, `npm audit signatures` and a
  vulnerability gate on Node 26. A PR can't merge without "Verify on Node 26" and the Vercel check passing.
- **Independent reviews before merges.**
  - Release and milestone reviews re-read the diff, compare the tested tree with the merged tree, and list non-blocking
    observations instead of hiding them. Examples: the PR #2 final release audit and the PR #3 final review.
  - **Limitation:** these reviews are also produced with AI assistance. Adya reads and approves them, but they are not
    an independent human code review.
- **Honest reporting of limits.** Reports state what wasn't verified. Examples:
  - the production build can't run in the assistant's sandbox (Google Fonts are blocked), so CI is relied on for it;
  - provider behaviour in tests is simulated.

## Branches, pull requests and approvals

- Nothing goes straight to `main`. Rulesets on `main` and `v1.2-development` require a pull request and passing checks,
  and block force pushes and deletion, with no bypass.
- Merges use merge commits, pinned to the reviewed head commit, so the merged code is exactly what was tested.
- **Merges are approved by Adya in writing:** PR #2 (the V1.1 release), PR #4 and PR #3. Each was carried out on her
  GitHub account only after her written approval for that specific PR. PR #1 (23 Nov, into a V1.1 working branch) was
  also merged on her account; its approval message wasn't re-checked for this document.
- GitHub's password confirmation for creating rulesets was entered by Adya herself. The assistant never sees or types
  passwords or API keys.

## Vercel Preview before Production

- Each branch gets a Vercel Preview with its own data namespace and its own visitor secret.
- Changes are validated there first:
  - page checks;
  - a health check;
  - at most one approved live audit per milestone, because live audits spend shared free quota.
- A merge to `main` is the only path to Production. Its timing is a founder decision: for V1.2, Adya chose to hold
  until about 16 Dec 2026 to keep the V1.0 rollback route (D-A).

## Security, privacy and quality investigations

These follow the same pattern: investigate read-only, report with evidence, propose, decide, implement with tests.
- a dependency advisory (Zod), fixed by upgrading, with the CI gate tightened to no exceptions;
- the visitor identifier, moved from an unkeyed hash to HMAC with a server-side secret, with privacy tests;
- Preview and Production data isolation, with a key namespace and tests;
- a pre-release audit that found a misleading rollback instruction, fixed before the release.

## Human control over consequential actions

**Always need Adya's explicit, specific approval:**
- merging any pull request;
- any Production deployment or rollback;
- creating or changing rulesets;
- changing Vercel environment variables or Redis data;
- running any live audit (Preview or Production);
- spending provider credits.

**Never done by the assistant:**
- typing or viewing API keys or passwords;
- enabling billing or upgrading a plan;
- deleting branches or the V1.0 backup.

Approval is per action. An approval for one merge doesn't carry over to the next.
