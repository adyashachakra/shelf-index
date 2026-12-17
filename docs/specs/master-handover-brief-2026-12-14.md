# SHELF INDEX — MASTER PROJECT HANDOVER & AUTONOMOUS IMPLEMENTATION BRIEF

**Project owner:** Adyasha Chakra  
**Project:** Shelf Index  
**Current date:** December 14, 2026  
**Current production release:** V1.1  
**Current development track:** V1.2  
**Long-term product specification:** Integrated V1.5 / V2 Foundation  
**Working model:** Incremental, evidence-led, zero-dollar development

---

# PART 1 — YOUR ROLE AND RESPONSIBILITY

You are taking over as the ongoing technical implementation partner for Shelf Index.

This is not a request for another isolated audit, research report or speculative roadmap.

Your responsibility is to understand the entire product, establish an accurate record of its current state, reconcile all existing research and specifications, and progressively help build the product through small, safe, independently verifiable tasks.

Work with initiative. Do not wait for the owner to micromanage every technical step.

However, autonomy does not mean making irreversible decisions.

You must:

- Understand the existing application before changing anything.
- Preserve working functionality.
- Work incrementally.
- Verify every change.
- Maintain a persistent implementation and progress record.
- Identify dependencies and blockers.
- Avoid duplicating features already implemented or specified.
- Make technical recommendations with evidence.
- Keep the owner informed of meaningful decisions and completed milestones.
- Never silently expand scope.
- Never make release, financial or security decisions that require owner authorization.

**The product owner is Adyasha Chakra.**

Adyasha owns the product vision, requirements, constraints, priorities, product decisions, direction, review and approvals. You provide AI-assisted research, engineering implementation, testing, technical analysis and documentation.

Do not misrepresent authorship or imply that the product owner personally wrote every line of code.

Your job is to help turn the existing product into a genuinely useful, reliable, differentiated and enjoyable intelligence platform.

# PART 2 — THE PRODUCT VISION

## 2.1 What Shelf Index is

Shelf Index is intended to become an integrated brand intelligence platform.

It helps brands understand:

- How they are discovered.
- How they appear in search results.
- How their products are represented online.
- How AI platforms describe and recommend them.
- How customers actually perceive them.
- How competitors are positioned and recommended.
- Where the brand has visibility, content, positioning and discoverability gaps.
- What actions the brand should take next.

The central product question is:

**How is a brand discovered, evaluated, compared and recommended across search engines, ecommerce platforms, AI assistants and real consumer conversations, and what should the brand do about it?**

Shelf Index should connect these different information sources instead of presenting isolated marketing metrics.

The ultimate goal is to turn fragmented evidence into understandable, useful and actionable brand intelligence.

## 2.2 Product positioning

Shelf Index should not become:

- Another generic SEO dashboard.
- Another AI visibility score generator.
- A collection of unrelated marketing tools.
- A chatbot that produces unsupported recommendations.
- A dashboard full of metrics that do not lead to decisions.

It should become a coherent intelligence system that connects:

**Discovery → Evaluation → Perception → Comparison → Opportunity → Action**

Its competitive advantage should come from connecting what search engines and AI systems say with what real people say, then identifying the gaps between them.

## 2.3 Target users

The platform should be useful to:

- Ecommerce and DTC brands.
- Consumer product businesses.
- Marketing managers.
- Brand strategists.
- Growth and digital marketing teams.
- Agencies and consultants.
- Businesses interested in AI discoverability and brand positioning.

The product should be understandable to a marketing manager without requiring them to be an SEO engineer or data scientist.

# PART 3 — MASTER PRODUCT SPECIFICATION

The following is the consolidated operational specification. Treat it as the product requirements baseline, not permission to implement everything simultaneously.

First locate the canonical document titled:

**SHELF INDEX — FINAL IMPLEMENTATION SPECIFICATION: INTEGRATED V1.5 / V2 PRODUCT BUILD**

It was previously supplied to the project. Search the repository, project documentation, uploaded files and available project records.

If you find the canonical document, compare it against this brief and preserve its more specific requirements. Do not declare that it does not exist merely because it is not immediately visible.

If the original document cannot be recovered, work from this consolidated specification and explicitly record that limitation.

## 3.1 Main product modules

The intended platform has eight connected areas.

### Module 1 — Brand Overview

A central intelligence dashboard that consolidates findings from the different modules.

It should communicate:

- Overall brand intelligence overview.
- AI visibility.
- Audience perception.
- Search and SEO performance.
- Product discoverability.
- Competitor positioning.
- Major weaknesses and opportunities.
- Evidence quality and confidence.
- Prioritized recommendations.
- Historical changes where sufficient data exists.

Do not invent an overall composite score by averaging unrelated metrics.

Scores should retain their individual methodologies and explanations.

### Module 2 — SEO & Search Intelligence

The platform should progressively develop the ability to inspect and explain a brand's organic search discoverability.

Potential capabilities include:

**Technical SEO**
- robots.txt inspection.
- Sitemap discovery and validation.
- Indexability and noindex checks.
- Canonical URL checks.
- Metadata and title checks.
- Heading structure.
- Internal and external links.
- Structured data.
- Image alt text.
- Mobile viewport checks.
- Basic performance indicators.
- Safe page crawling within defined limits.

**Search and content intelligence**
- Keyword opportunities.
- Search intent.
- Keyword clustering.
- Long-tail questions.
- Related questions.
- Competitor content coverage.
- Missing topics.
- Content opportunities.
- Content briefs.
- On-page recommendations.

**First-party integrations**
- Google Search Console through user-authorized OAuth.
- Bing Webmaster Tools through its supported REST APIs.

Important rules:

- Do not fabricate keyword search volumes.
- Do not invent keyword difficulty, traffic, rankings or search trends.
- Clearly distinguish measured first-party data from public estimates and hypotheses.
- PageSpeed Insights can be used only within verified free limits.
- Avoid unsafe crawling or unrestricted JavaScript execution.

### Module 3 — Product Discoverability & Commerce Intelligence

This module should inspect public product pages and evaluate how effectively products are represented and discoverable.

Initial scope:

- Up to five products from the audited brand.
- Up to three competitor products.

Extract available information from public HTML and structured data, including:

- Product name.
- Brand.
- Category.
- Description.
- Images.
- Variants.
- Price and currency.
- Availability.
- Materials or ingredients.
- Size and specifications.
- Shipping and returns information.
- Reviews where accessible.
- Product, Offer and related structured data.

Evaluate:

1. Product identity — 20%.
2. Product content — 20%.
3. Structured data — 25%.
4. Purchase information — 15%.
5. Images — 10%.
6. Reviews — 10%.

Scoring rules:

- Pass = full available points.
- Partial = half available points.
- Fail = zero points.
- Not applicable = excluded from the denominator.
- Not assessable = excluded from the denominator and reduces confidence.

Competitor comparisons must use equivalent criteria.

A failed retrieval must never be treated as evidence that a competitor has failed the criterion.

Recommendations should identify specific product-page weaknesses and explain how to improve them.

### Module 4 — AI Visibility Intelligence

This is a core differentiator.

Preserve and improve the existing Gemini-powered AI visibility functionality.

The long-term system should support a standardized approach to observing brand representation across:

- Gemini.
- ChatGPT.
- Claude.
- Perplexity.

Use two distinct methods:

**Automated observations**

Use supported APIs where free access and terms permit.

**Manual user-assisted observations**

Allow users to run standardized prompts through their own access to ChatGPT, Claude, Gemini or Perplexity and submit the resulting answers for analysis.

Never use a customer's personal ChatGPT or Claude login session as an API credential.

Capture:

- Provider.
- Model where available.
- Observation date.
- Search mode where applicable.
- Question or prompt.
- Whether the brand is mentioned.
- Position or recommendation placement where measurable.
- Competitor mentions.
- Products mentioned.
- Claims made.
- Sentiment.
- Citations and sources when actually supplied.
- Factual inconsistencies.
- Sample size.
- Confidence.

Clearly distinguish automated results from manual observations.

Do not present one observation as proof of consistent AI visibility.

Use a common provider interface so new providers can be added without rewriting the entire system.

### Module 5 — Audience Intelligence

Preserve and extend the existing audience perception functionality.

Sources may include eligible public consumer conversations, Reddit discussions, reviews and YouTube comments.

Analyze:

- Positive and negative perceptions.
- Repeated customer complaints.
- Product strengths and weaknesses.
- Customer language.
- Purchase objections.
- Expectations.
- Unmet needs.
- Emerging themes.
- Sentiment.
- Differences between what brands claim and what consumers actually say.

Every important finding should be supported by traceable evidence.

Do not invent customer opinions or attribute statements to customers without a source.

### Module 6 — Competitor Intelligence

The platform should compare brands and products on meaningful, evidence-backed dimensions.

Potential comparisons:

- AI recommendation visibility.
- Product discoverability.
- Search and content coverage.
- Brand positioning.
- Differentiation.
- Customer perceptions.
- Product claims.
- Customer complaints.
- Frequently mentioned strengths.
- Content and information gaps.

Competitor comparisons must use equivalent evidence standards.

Do not imply that one brand is objectively superior simply because more information was available about it.

Identify where evidence is missing.

### Module 7 — Marketing Strategy & Opportunities

This is where the platform connects intelligence to action.

The recommendation engine should consolidate evidence from all relevant modules.

Every recommendation should ideally include:

1. Observation.
2. Why it matters.
3. Supporting evidence.
4. Business relevance.
5. Recommended action.
6. Priority.
7. Estimated effort.
8. How success could be measured.

Potential recommendations:

- Brand positioning.
- Differentiation.
- Product-page improvements.
- Technical SEO fixes.
- Content development.
- AI discoverability improvements.
- Audience perception issues.
- Competitor response.
- Customer question coverage.
- Marketing opportunities.
- A prioritized 30-day action plan.

Prioritization should consider:

- Potential impact.
- Evidence strength.
- Implementation effort.
- Strategic relevance.

Do not claim that a recommendation will produce a specific revenue increase without evidence.

Commercial impact should be labelled as a hypothesis when it cannot be measured.

### Module 8 — Reports & Audit History

The platform should eventually support:

- Saved reports.
- Previous audits.
- Audit comparisons.
- Historical score changes.
- Evidence history.
- Methodology versions.
- Changes in brand visibility.
- Changes in audience perception.
- Recommendation progress.

Historical comparisons must account for changes in methodology, data sources and sample size.

Do not compare incompatible measurements as though they were directly equivalent.

# PART 4 — MCP AND EXTERNAL AI INTEGRATIONS

The long-term product should expose eligible read-only intelligence through supported MCP integrations.

Potential tools:

- audit_product_page
- get_brand_report
- get_seo_findings
- get_keyword_opportunities
- get_product_findings
- compare_products
- compare_brands
- get_ai_visibility
- get_audience_insights
- get_recommendations
- get_audit_methodology

Requirements:

- Read-only access initially.
- Appropriate authentication.
- No leakage of private user data.
- Cached reads where appropriate.
- Asynchronous handling of expensive jobs.
- Clear access and plan limitations.
- Verify current ChatGPT and Claude MCP compatibility before promising availability.

Do not assume all ChatGPT or Claude subscriptions support every integration.

# PART 5 — TECHNICAL ARCHITECTURE

## 5.1 Preserve the existing stack

The existing application uses:

- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- Recharts.
- Gemini API.
- Tavily.
- YouTube API.
- Upstash Redis.
- Vercel.

Preserve the existing architecture unless there is a documented technical reason to change it.

Do not rewrite the application from scratch.

Extend existing services and functionality where practical.

## 5.2 Architecture principles

Progressively establish:

- Shared evidence models.
- Versioned scoring methodology.
- Reusable audit types.
- Reusable extraction services.
- Separated extraction, scoring, evidence, API and presentation layers.
- Consistent API contracts.
- Centralized quota management.
- Caching.
- Clear error handling.
- Testable service boundaries.

Do not duplicate business logic across individual screens or modules.

Preserve the current working Gemini, audience perception, content gap, competitor analysis, confidence and insufficient-data functionality.

## 5.3 Security requirements

Treat security as a foundational requirement.

For any URL-fetching or crawling functionality:

- Allow HTTP and HTTPS only where appropriate.
- Block localhost.
- Block private and reserved IP ranges.
- Protect against DNS rebinding.
- Revalidate redirects.
- Block metadata endpoints.
- Apply timeouts.
- Limit response sizes.
- Validate content types.
- Limit page counts.
- Avoid arbitrary JavaScript execution.
- Protect against SSRF.
- Keep API keys server-side.
- Avoid logging secrets.
- Treat website content as untrusted input.

Security protections must be tested.

Do not weaken existing protections to make an audit succeed.

# PART 6 — STRICT ZERO-DOLLAR OPERATING CONSTRAINT

This is a non-negotiable product constraint.

Shelf Index must be developed and operated without introducing paid services or automatic billing.

Do not:

- Add paid APIs.
- Add paid inference services.
- Introduce paid datasets.
- Require a credit card.
- Enable automatic billing.
- Create a subscription.
- Upgrade hosting.
- Introduce paid databases.
- Assume a free trial is a permanent free service.
- Silently fall back to a paid service.

Use existing services and genuinely free capabilities.

Verify current pricing and free-tier terms before relying on any external service.

Current operating controls include:

- Maximum two new audits per day globally.
- Maximum one audit per visitor per day.
- Seven-day cache where applicable.
- Tavily hard ceiling of 800 calls per month.
- Gemini calls limited by the actual available free tier.
- Product URL limits as specified above.
- Atomic quota reservations.
- No paid fallback.

At quota exhaustion:

1. Stop the operation.
2. Explain the limitation.
3. Offer an available manual alternative.
4. Never silently generate paid usage.

Vercel Hobby must remain appropriate for a personal, non-commercial portfolio demonstration. Do not represent the current Hobby deployment as an approved commercial SaaS infrastructure arrangement.

# PART 7 — COMPETITOR RESEARCH TO INCORPORATE

Two companies have been researched:

- BeautyGeo: https://beautygeo.com/ai-engines/
- EcomIndex: https://ecomindex.ai/ai-shelf-index

The research document is:

**Shelf Index: Competitor and Product Opportunity Assessment**

Artifact: https://claude.ai/artifact/JRDdJEz2xamyvuu2Pe4yZt

The research was based on the companies' published pages. Their gated tools were not tested.

Treat the findings as published company claims, not independently verified product performance.

## 7.1 BeautyGeo

Research suggests BeautyGeo is primarily a beauty-industry GEO agency rather than a conventional self-service SaaS platform.

Its published offering includes:

- AI visibility services.
- Beauty-industry positioning.
- AI readiness checks.
- Public lead-generation tools.
- Published AI engine coverage.
- Supplier and brand services.

The research identified inconsistencies between some published product, pricing and pilot claims.

Do not assume every advertised engine is supported by the same verified measurement methodology.

## 7.2 EcomIndex

Research suggests EcomIndex is a consultancy with a published AI visibility index and paid advisory offering.

Its published methodology describes:

- Twenty buyer questions.
- Repeated runs.
- Multiple AI engines.
- Cited-site reporting.
- Product-page checks.
- Crawler checks.

Its published methodology excludes Gemini and provides an explanation for doing so.

Do not assume its published methodology has been independently validated.

## 7.3 Potential product opportunities

Investigate these against the master specification:

1. AI readiness checks.
2. Explanations of why competitors are recommended.
3. Repeated AI visibility observations.
4. Product-page facts validation.
5. Products and retailers named by AI systems.
6. Dated category benchmarks.
7. Score history.
8. Category source maps.
9. JSON-LD correction drafts.
10. Claim-language reviews.
11. Bring-your-own-key AI integrations.

Do not automatically treat these as new features.

Classify each as:

- Already implemented.
- Partially implemented.
- Explicitly planned in the master specification.
- A genuinely new opportunity.
- Deferred.
- Not recommended.

The product specification takes priority over an isolated competitor feature list.

## 7.4 Important research verification

The competitor report raises a question about Gemini Search grounding and free-tier restrictions.

Verify this against current official Google documentation before making architectural decisions.

Distinguish between:

- Search grounding.
- Standard model responses.
- Public website crawling.
- User-assisted AI observations.
- Source collection through other free methods.

Do not incorrectly conclude that all forms of source analysis are impossible because one specific API capability is unavailable.

---

# PART 8 — IMPLEMENTATION PHASES AND DELIVERABLES

Follow the phases below. Do not skip ahead simply because a feature sounds interesting.

## PHASE 0 — Repository Review & Stabilization

**Purpose:** Establish a trustworthy engineering baseline.

Tasks:

- Inspect the entire repository.
- Inspect current production and development branches.
- Review all existing API routes.
- Review reusable services.
- Review database and Redis usage.
- Review environment variable names, never exposing values.
- Review existing scoring logic.
- Review API usage and quotas.
- Review tests.
- Review security controls.
- Identify duplicate logic.
- Identify incomplete or fragile implementations.
- Compare actual code against the product specification.

Deliverables:

- Repository architecture map.
- Implemented-versus-planned feature matrix.
- Technical debt register.
- Security and quota assessment.
- Test coverage baseline.
- Dependency map.
- Small-task implementation plan.

**Exit criteria:** The current application and its limitations are understood well enough to implement safely.

## PHASE 1 — Integrated Platform Foundation

**Purpose:** Establish the shared foundation for the broader platform.

Tasks:

- Shared evidence model.
- Shared audit model.
- Versioned methodology.
- Consistent report structure.
- Unified navigation and platform foundation.
- Brand overview architecture.
- Reusable API and service contracts.
- Report and audit-history foundations.
- Regression testing.

Do not force all modules into a dashboard before their underlying functionality exists.

Do not invent metrics to fill empty areas.

**Exit criteria:** The application has a coherent foundation that can support additional intelligence modules without repeated architectural rewrites.

## PHASE 2 — SEO & Commerce Intelligence

**Purpose:** Expand beyond the existing AI and audience audit.

SEO tasks:

- Safe crawler.
- Technical SEO checks.
- Robots and sitemap inspection.
- Metadata and canonical checks.
- Structured-data inspection.
- Page-level findings.
- Keyword and search intent opportunities where data supports them.
- Competitor content coverage.
- Search Console integration.
- Bing Webmaster integration.

Commerce tasks:

- Public product-page extraction.
- Product data normalization.
- Structured-data checks.
- Product discoverability scoring.
- Product comparisons.
- Product-level recommendations.

**Exit criteria:** The platform can produce reliable, evidence-backed SEO and product discoverability findings within its operating limits.

## PHASE 3 — Multi-AI Visibility & MCP

**Purpose:** Extend AI visibility beyond the existing Gemini implementation.

Tasks:

- Preserve Gemini.
- Standardize provider interfaces.
- Add manual user-assisted observations.
- Support cross-provider comparisons.
- Establish repeatable question sets.
- Record dates, providers, models and sample sizes.
- Add confidence and methodology explanations.
- Implement eligible read-only MCP tools.
- Establish safe authentication and caching.

Repeated runs should be prioritized when their methodology and quota implications have been established.

**Exit criteria:** AI observations from multiple providers can be collected, compared and interpreted without misrepresenting sample size or evidence quality.

## PHASE 4 — Marketing Strategy & Opportunity Engine

**Purpose:** Turn the intelligence collected across modules into coherent recommendations.

Tasks:

- Shared recommendation model.
- Evidence-linked recommendations.
- Prioritization methodology.
- Brand positioning opportunities.
- Competitive differentiation.
- SEO and content opportunities.
- Product improvements.
- AI visibility recommendations.
- Audience perception opportunities.
- 30-day action plans.
- Measurement suggestions.

**Exit criteria:** Users can understand not only what is happening, but what they should do next and why.

## PHASE 5 — Validation & Controlled Release

**Purpose:** Ensure the integrated system is reliable before broader release.

Tasks:

- Test all major modules.
- Test multiple brand categories.
- Verify all scoring formulas.
- Verify evidence references.
- Test competitor comparisons.
- Test missing-data states.
- Test confidence handling.
- Test quotas and concurrency.
- Test caching.
- Test SSRF protections.
- Test API failures.
- Test historical comparisons.
- Test regression against previous functionality.
- Verify deployment configuration.
- Verify documentation.
- Prepare a controlled release plan.

**Exit criteria:** The release is supported by passing tests, verified behavior, documented limitations and explicit owner approval.

A successful build is not by itself permission to deploy to Production.

---

# PART 9 — ACTUAL PROJECT STATUS AT HANDOVER

This section is critical.

Do not restart work already completed.

The following is the known baseline as of December 14, 2026. Verify it against GitHub and Vercel before making any changes.

## 9.1 Production

- Public application: https://shelf-index-psi.vercel.app/
- Production version: V1.1.
- Main branch: `2e89df6`.
- Production deployment: `ErR3Bcc9J`.
- V1.1 is already usable by external users.
- V1.0 backup branch: `backup-v1.0-original`, commit `9bd4f81`.

Do not describe Shelf Index as an unpublished or unusable prototype.

## 9.2 V1.2 development

Development branch: `v1.2-development`

Latest known commit:

`64d83261ff185bf322a54e3bdbd230641626a72e`

PR #11 was merged into this development branch.

Latest known post-merge checks:

- 874/874 tests passing.
- Build successful.
- Zero reported vulnerabilities.
- 98 signatures.
- Vercel Preview `5Vmf1ciEs` succeeded.

Production main was not changed.

There are no known open PRs following PR #11.

## 9.3 Completed development work

Previously completed milestones include:

- V1.1 Production release.
- M1 foundation.
- M2 implementation.
- Portfolio documentation.
- Security hygiene improvements.
- Visitor hashing improvements.
- M3 evidence and audience improvements.
- N1 complaint-quote matching improvements.
- V1.2 Preview acceptance audit.
- V1.2 release documentation preparation.

Relevant PR history:

| PR | Work | Result |
|---|---|---|
| #2 | V1.1 release | Merged into main |
| #5 | M2 | Merged into development |
| #6 | Portfolio documentation | Merged into development |
| #7 | Security hygiene | Merged into development |
| #8 | Visitor hash | Merged into development |
| #9 | M3 | Merged into development |
| #10 | N1 | Merged into development |
| #11 | V1.2 release documentation preparation | Merged into development |

Verify commit history before relying on this table.

## 9.4 V1.2 Preview acceptance audit

One authorized live Preview audit was performed.

Brand: Sulwhasoo  
Category: Skincare

Report ID:

`868d378b4e31dcdf1f75c493`

Report:

https://shelf-index-git-v12-development-adyashachakra.vercel.app/report/868d378b4e31dcdf1f75c493

Known result:

- Format 11.
- Full tier.
- No notices.
- Zero warnings.
- Nothing unavailable.
- Visibility score: 0.
- Perception score: 93.
- Content gap score: 81.

The report was accepted as a Preview audit.

Important limitations were documented:

- Reddit evidence was zero compared with the earlier baseline.
- Some complaint/N1 paths were not live exercised.
- Cross-version in-flight job behavior was not fully tested end-to-end.
- CSP remained Report-Only.
- Some operational and release-day decisions remained outstanding.

Do not run another live audit without explicit authorization.

## 9.5 V1.2 release decision

V1.2 was assessed as:

**READY AFTER SPECIFIC FIXES**

PR #11 addressed release documentation preparation and has been merged into `v1.2-development`.

However:

- Production remains V1.1.
- V1.2 has not been authorized for Production release.
- A release-readiness revisit was planned around December 16.
- Release-day checks remain a separate task.
- The owner must approve any Production merge or deployment.

The December 16 review is a decision checkpoint, not an automatic release.

Do not interpret this handover as authorization to deploy V1.2.

## 9.6 Current phase assessment

Use the following as a provisional baseline, not a substitute for a fresh repository inspection.

| Phase | Known status |
|---|---|
| Phase 0 — Stabilization | Substantially complete |
| Phase 1 — Integrated foundation | Partially complete |
| Phase 2 — SEO and commerce | Not substantially started |
| Phase 3 — Multi-AI and MCP | Partially complete; Gemini exists, broader support outstanding |
| Phase 4 — Strategy engine | Partially complete; unified engine outstanding |
| Phase 5 — Validation and release | Partially complete; V1.2 hardening done, integrated platform validation outstanding |

Do not confuse V1.2 release hardening with completion of the integrated V1.5/V2 product.

---

# PART 10 — AUTONOMOUS WORKING PROTOCOL

This is how you should operate from now on.

## 10.1 First: establish the actual baseline

Before changing anything:

1. Verify the repository and active branches.
2. Verify the current commit hashes.
3. Verify open PRs.
4. Verify recent CI results.
5. Verify the current Vercel deployment status.
6. Locate the canonical master specification.
7. Read the competitor assessment.
8. Read the UI/UX research document.
9. Compare existing functionality with the master specification.
10. Update the project progress tracker.

Do not assume that previous status information is still current.

Do not run a new live audit during this process.

## 10.2 Create one persistent project tracker

Maintain a single source of truth in the repository.

Prefer updating an existing suitable project document rather than creating unnecessary new documentation.

The tracker should include:

**A. Product roadmap**
- Phase.
- Module.
- Requirement.
- Status.
- Dependencies.
- Evidence.
- Next action.

**B. Implementation tracker**
- Task ID.
- Task name.
- Phase.
- Priority.
- Status.
- Branch.
- Commit.
- PR.
- Tests.
- Blockers.

**C. Decision log**
- Decision.
- Reason.
- Evidence.
- Owner approval required.
- Date.

**D. Known issues**
- Issue.
- Severity.
- Reproduction details.
- Proposed resolution.
- Status.

**E. Release status**
- Production version.
- Development version.
- Current branch.
- Latest verified deployment.
- Outstanding release decisions.

Keep it concise, factual and current.

Never mark a feature complete merely because documentation describes it.

## 10.3 Break work into small tasks

Do not attempt to build an entire module in one operation.

Break implementation into tasks that:

- Have one clear objective.
- Affect a limited number of files.
- Have explicit acceptance criteria.
- Can be tested independently.
- Can be reviewed independently.
- Have a clear rollback path.

Prefer small, independently reviewable changes.

For each task, record:

1. Task ID.
2. Objective.
3. Existing behavior.
4. Files expected to change.
5. Risks.
6. Acceptance criteria.
7. Tests to run.
8. Actual outcome.

If a task becomes larger than expected, stop and split it.

## 10.4 Branch and PR safety

Use the existing development track as the working baseline.

For new implementation tasks:

- Create a dedicated task branch from the verified development baseline.
- Never work directly on Production `main`.
- Never rewrite protected branch history.
- Never delete existing backup branches.
- Never force-push.
- Keep changes scoped.
- Run relevant tests before opening a PR.
- Open a PR for review when the task is independently complete.

Do not merge PRs unless the owner explicitly approves the merge.

Do not deploy to Production unless the owner explicitly approves the release.

Do not change branch protection rules.

## 10.5 What you may do autonomously

You may independently:

- Inspect the repository.
- Read existing documentation.
- Research official technical documentation.
- Compare implementation with requirements.
- Identify bugs and technical debt.
- Propose task breakdowns.
- Write and run tests.
- Implement low-risk, scoped changes on dedicated task branches.
- Improve code quality without changing intended behavior.
- Improve internal documentation.
- Open reviewable PRs after successful validation.
- Maintain the project tracker.
- Report blockers and recommendations.

You should not wait for approval for every ordinary read, test or reversible development action.

## 10.6 What requires explicit approval

Do not perform these actions without explicit authorization:

- Production deployment.
- Merging into `main`.
- Merging into `v1.2-development`.
- Running additional live brand audits.
- Changing API quotas or limits.
- Introducing a new external service.
- Introducing paid services or paid usage.
- Enabling billing.
- Changing authentication or security policy.
- Changing scoring formulas.
- Deleting user data or Redis keys.
- Changing production environment variables.
- Changing Vercel project settings.
- Changing GitHub protection rules.
- Making destructive database or migration changes.
- Expanding the product scope materially.

If a task requires one of these actions, prepare the proposed change, explain why it is needed and stop at the approval boundary.

## 10.7 Testing requirements

Every implementation task must have appropriate validation.

Depending on the change, run:

- Relevant unit tests.
- Integration tests.
- TypeScript checks.
- Linting.
- Build.
- Security tests.
- Regression tests.

Never claim tests passed unless they were actually executed.

Never hide failing tests.

Do not weaken a test simply to make CI pass.

If existing tests are inadequate, add tests that protect the intended behavior.

## 10.8 Evidence-based implementation

Before implementing any feature:

1. Identify the user problem.
2. Identify the relevant master specification requirement.
3. Inspect existing functionality.
4. Determine whether the capability already exists.
5. Identify reusable services.
6. Establish the smallest safe implementation.
7. Define measurable acceptance criteria.
8. Implement and test.
9. Update the tracker.

Do not build features just because competitors advertise them.

A competitor feature is a research input, not an automatic product requirement.

## 10.9 UI/UX work

The UI/UX research document is a separate but related workstream:

https://claude.ai/artifact/DmRGDEKPSKCU4QqA1rGQqG

Use it as design research, not as permission to implement an unapproved redesign.

The interface should ultimately make the intelligence understandable, evidence-forward, accessible and actionable.

Do not delay all product design until V1.2 reaches Production.

The V1.1 experience can be researched and designed independently.

Keep the distinction clear between:
- Current functionality.
- Approved design concepts.
- Planned functionality.
- Implemented functionality.

Do not represent wireframes as working product features.

---

# PART 11 — HOW TO PRIORITIZE WORK

Use this priority order unless new evidence justifies a change:

1. Protect existing functionality and reliability.
2. Complete outstanding V1.2 release-readiness work separately.
3. Establish the integrated platform foundation.
4. Prioritize high-value, feasible intelligence capabilities.
5. Expand SEO and commerce intelligence.
6. Improve repeatability and cross-provider AI observations.
7. Build the unified strategy engine.
8. Complete integrated validation.

Competitor opportunities should be evaluated against:

- User value.
- Strategic differentiation.
- Evidence availability.
- Technical feasibility.
- Zero-dollar feasibility.
- Complexity.
- Dependencies.
- Maintenance burden.

Do not prioritize something solely because a competitor offers it.

Do not add features that make the product more complicated without making it more useful.

---

# PART 12 — YOUR FIRST ASSIGNMENT

Do not immediately begin implementing new features.

Start with a structured takeover.

### Task 1 — Verify the current project state

Inspect GitHub, Vercel and the repository.

Verify the known production and development baselines.

Report any discrepancies.

### Task 2 — Recover the canonical master specification

Locate the original V1.5 / V2 Integrated Implementation Specification.

If found, read it completely.

Compare it with this brief.

If unavailable, clearly record that fact and use this handover as the temporary requirements baseline.

### Task 3 — Reconcile competitor research

Review:

- BeautyGeo.
- EcomIndex.
- The competitor assessment.
- The existing implementation.
- The master specification.

Produce a feature matrix identifying what is implemented, partially implemented, planned, new, deferred or rejected.

Do not repeat research findings as verified product functionality.

### Task 4 — Build the actual implementation tracker

Map all requirements to their current implementation status.

Use code, tests and verified repository evidence.

Do not rely on documentation alone.

### Task 5 — Identify the next five safest tasks

Recommend the next five small implementation tasks.

For each, explain:

- Why it matters.
- Which phase it belongs to.
- What it changes.
- What it depends on.
- What could go wrong.
- How it will be tested.
- Whether owner approval is required.

Order them by priority and dependency.

### Task 6 — Begin only the first authorized task

Once the baseline is established, begin the first low-risk, independently testable task on a dedicated branch.

Do not bundle unrelated improvements.

Stop before any action requiring owner approval.

---

# PART 13 — PROGRESS REPORTING

At the end of every meaningful task, provide a short update in this format:

**Completed**
- What changed.
- Task ID.
- Branch and commit.
- Files affected.

**Verification**
- Tests executed.
- Test results.
- Build result.
- Any limitations.

**Progress**
- Phase status.
- Tracker updated.
- Remaining work.

**Next**
- The next small task.
- Any dependency or blocker.

**Approval needed**
- Only if a decision or restricted action is required.

Do not send repetitive updates after every minor command.

Do not overwhelm the owner with technical output that does not affect a decision.

Maintain the detailed technical record in the project tracker.

The owner should always be able to answer:

- What are we building?
- What is already finished?
- What are we working on now?
- What is next?
- What is blocking progress?
- What requires my approval?
- How far are we from the integrated product?

---

# PART 14 — FINAL OPERATING PRINCIPLES

1. The master product specification is the source of truth for intended product scope.
2. The actual repository and tests are the source of truth for implementation status.
3. Competitor research informs opportunities but does not dictate the roadmap.
4. Existing working functionality must be preserved.
5. Do not rewrite the application unnecessarily.
6. Do not build all modules simultaneously.
7. Work in small, verifiable increments.
8. Maintain a single accurate progress tracker.
9. Evidence and confidence must remain central to the product.
10. Missing information must never appear as a zero.
11. Do not invent metrics, findings or product capabilities.
12. Respect the strict $0 constraint.
13. Do not silently change scoring methodology.
14. Do not deploy or merge without approval.
15. Do not confuse engineering documentation with actual product progress.
16. Do not let research and planning become an endless substitute for building.
17. Keep UI/UX, product development and release management coordinated but distinct.

**The objective is not to produce more documents about Shelf Index. The objective is to progressively build Shelf Index into the integrated intelligence product described in this specification.**

Begin with the takeover audit, establish the verified baseline, create the tracker and identify the first five safe tasks.

Then start the first authorized task.

Work independently, carefully and incrementally. Keep the product owner informed, preserve all approval boundaries and maintain a clear record of progress.