# Proposed additions to `docs/portfolio/PRODUCT_DECISION_LOG.md` (PD-23 to PD-30)

To be appended after PD-22, in the existing format. Existing entries PD-01 to PD-22 are not changed. Times are ET on 15 Dec 2026, from the dated project records.

---

### PD-23. Adopt the V2.1 visual design
- **Context:** seven design rounds (14 to 15 Dec 2026) explored a range of directions; the existing interface did not express the product's evidence-first character.
- **Decision:** charcoal #1D1D1D, white, pink #FFCEEB and orange #F35627 with fine grain; Inter Tight; the star logo with Adyasha Chakra's hand-drawn face; card-swap hero; cursor image-trail footer; share of voice, unit opinion chart and perceptual map.
- **Options considered:** round 2 (SIGNAL, ORBIT, SHELF), round 3 (six directions), round 4 (Taste Labs carbon and bone), round 5 (gallery white with warm grain).
- **Who:** Adyasha Chakra (founder). Prototype signed off for specification in round 7; implementation approved at 19:48 ET.
- **Trade-offs:** dark interface needs care for contrast (see the 15 Dec accessibility findings).
- **Status:** Implemented (`v1.2-development` at `94ad82e`); not live.

### PD-24. Rebuild the report on the prototype: 12 pages plus an evidence appendix
- **Context:** a comparative review scored the prototype report 48/60 and the first website report 40/60 (Claude assessment).
- **Decision (17:39 ET):** keep the prototype's perceptual-map scale (sentiment 40 to 100) with midlines labelled at visibility 50 and sentiment about 72; keep "neutral" exactly as the engine defines it (neither positive nor negative), with mixed views and no opinion treated as different concepts; 12-page core report plus a separate evidence appendix of about 3 to 6 pages, key citations kept inline; defer Phase 2 engine work.
- **Who:** Adyasha Chakra (founder).
- **Status:** Implemented (`3e89aba`).

### PD-25. Frame every printed sheet and keep appendix entries whole; lock the report
- **Context:** the first PDF let the appendix run across sheets and dropped the prototype's frame.
- **Decision:** each A4 sheet carries the charcoal frame; appendix entries move whole to the next sheet; text is never shrunk to fit. The report and PDF were then approved and locked.
- **Who:** Adyasha Chakra (founder) set the requirements (17:58 ET) and approved the result.
- **Status:** Implemented (`f7ded59`); locked.

### PD-26. Merge V2.1 into the development branch, not Production
- **Decision (20:02 ET):** merge PR #16 into `v1.2-development`; nothing into `main`; no Production deployment; Phase 2 paused; one-click PDF kept as a separate architecture decision.
- **Who:** Adyasha Chakra (founder).
- **Status:** Implemented (merge commit `94ad82e`, parents `64d8326` and `07c2e82`).

### PD-27. Use Part 3 of the 14 Dec handover brief as the provisional specification
- **Context:** the original V1.5 / V2 implementation specification could not be recovered from the repository, project docs, uploads, artifacts or Gmail.
- **Decision (about 21:05 ET):** Part 3 of the master handover brief is the provisional official baseline, with the missing original recorded.
- **Who:** Adyasha Chakra approved an AI recommendation.
- **Status:** Approved.

### PD-28. Direction A: evidence-first perception gap audit
- **Context:** competitor research (15 Dec) found paid monitors of AI answers; none, on the pages read, compares AI recommendation with independent customer opinion.
- **Decision:** position Shelf Index as an evidence-first perception gap audit, with AI-readiness as a supporting module. SEO, product commerce, multi-AI and MCP are deferred, not removed.
- **Options considered:** B, a free AI-readiness checker; C, a multi-engine monitor.
- **Who:** Adyasha Chakra approved an AI recommendation.
- **Trade-offs:** narrower than the platform vision in the short term.
- **Status:** Approved.

### PD-29. Specify six zero-extra-AI-call adoptions; defer repeated runs
- **Decision:** specify (not yet build) an AI-crawler access check, a product page facts check, why rivals get named, retailers and products named, caution mentions shown separately, and a measured extraction accuracy figure. Repeated AI runs wait for a separate quota and capacity plan.
- **Sources of the ideas:** EcomIndex and BeautyGeo published practices (15 Dec research).
- **Who:** Adyasha Chakra approved an AI recommendation.
- **Status:** Approved for specification.

### PD-30. Keep 7-day retention, adopt the canonical docs tree, hold Production
- **Decision:** retain seven-day report storage; adopt the `docs/` structure as the single source of truth; keep Production deployment on hold pending release-readiness approval.
- **Who:** Adyasha Chakra (founder).
- **Status:** Approved.
