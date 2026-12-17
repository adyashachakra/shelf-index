# Part 2 examples: questions and competitors for three test profiles

Generated 17 Dec 2026 from the code in `lib/audit/brand-plan.ts`. Nothing on this page was typed by hand.

**This is test data, not real audit output.** No Gemini call, search or live audit was made.
- Aesop: description, products, known-for, strengths, criticisms and price come from the saved profile of report `ac678f7a` (DOCUMENTED). Tier, hero products, parent, sister brands, rivals, buying situations and the 5 proposed questions are test values (PROPOSED).
- COS and Cetaphil: the whole profile is a test value (PROPOSED).
- The Gemini answers used for competitors are simulated (PROPOSED). Each profile proposes at least one question meant to fail a check, so the template fallback is shown.

To regenerate this page:

```
npx tsx --tsconfig tests/tsconfig.json scripts/part2-question-examples.ts > docs/specs/2026-12-17-part2-question-examples.md
```

Test profiles and answers: `tests/fixtures/part2-profiles.ts`. Tests: `tests/part2-brand-plan.test.ts`.

## Aesop (test profile: premium skincare; parent L'Oréal; sister brands CeraVe, La Roche-Posay, Kiehl's, Lancôme)

Hero products: Hand washes, Body balms, Facial cleansers, Eaux de parfum. Known for: Botanical skin care, Distinctive amber packaging, Signature herbal scents, Architectural retail stores.

### The 8 questions

| # | Question | Type | Origin | Why chosen |
|---|---|---|---|---|
| q1 | What are the best skincare brands right now? | Generic | Category bank | Broad visibility in the category (discovery) |
| q2 | Which luxury skincare brands are worth the money? | Generic | Category bank | Fits the brand's premium tier |
| q3 | What skincare brands are best for sensitive skin? | Generic | Category bank | A need across the category that fits the brand's profile (sensitive skin) |
| q4 | Which hand wash is worth keeping by the bathroom sink? | Brand-specific | Proposed in profile | Proposed from the profile: Hand washes are its hero product |
| q5 | Which botanical body balms feel rich without being greasy? | Brand-specific | Proposed in profile | Proposed from the profile: Body balms are a hero product |
| q6 | What's a good gift for someone who loves herbal scents? | Brand-specific | Proposed in profile | Proposed from the profile: Buying a host gift |
| q7 | What are the best high-end hand washes? | Brand-specific | Template | Hero product: hand washes (template, used because a proposed question failed a check) |
| q8 | Which botanical skin care brands are worth trying? | Brand-specific | Template | What it is known for: botanical skin care (template, used because a proposed question failed a check) |

### Proposed questions that failed a check

| Proposed question | Check it failed |
|---|---|
| Is Aesop worth the price for everyday hand care? | names the brand |
| What are some cheap alternatives to fancy hand soap? | asks about budget buys, outside the premium tier |

### Bank questions not asked

| Question | Reason |
|---|---|
| Which affordable skincare brands actually work? | asks about budget buys, outside the premium tier |
| Which skincare brands do you recommend for acne-prone skin? | asks about acne, which Gemini's profile of the brand does not list |
| What are the best skincare brands for anti-aging? | asks about anti-aging, which Gemini's profile of the brand does not list |
| Which skincare brands do dermatologists recommend most? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |
| What are the best clean or fragrance-free skincare brands? | asks about fragrance-free products, while the brand is known for its scents |

### Competitors

| Rival | Relation | Why chosen |
|---|---|---|
| Le Labo | Direct | Direct rival in Gemini's profile: premium, eaux de parfum and hand and body care; named in 5 of 8 Gemini answers |
| Diptyque | Direct | Direct rival in Gemini's profile: premium, candles and hand and body care; named in 4 of 8 Gemini answers |
| Byredo | Direct | Direct rival in Gemini's profile: premium, eaux de parfum and body care; named in 3 of 8 Gemini answers |
| La Mer | Indirect | Named by Gemini in 2 of the brand-specific answers (4 answers in all) |
| Augustinus Bader | Indirect | Named by Gemini in 1 of the brand-specific answers (3 answers in all) |

**Flagged as sister brands (same parent, L'Oréal), never chosen as rivals:** CeraVe, La Roche-Posay, Kiehl's, Lancôme.

**Not chosen:**

| Brand | Reason |
|---|---|
| Dove | mass tier, more than one step from Aesop's premium tier |
| Drunk Elephant | named only in the generic answers, not for the questions that fit this brand |
| Sisley | named only in the generic answers, not for the questions that fit this brand |
| Cetaphil | named only in the generic answers, not for the questions that fit this brand |
| Vanicream | named only in the generic answers, not for the questions that fit this brand |

**Subreddits searched:** r/SkincareAddictionLux, r/fragrance.

## COS (test profile: premium fashion; parent H&M Group; sister brands Arket, & Other Stories, Weekday, Monki, H&M)

Hero products: Knitwear, Shirts, Tailoring, Outerwear. Known for: Minimalist design, Quality wardrobe basics, Architectural silhouettes, Muted colour palettes.

### The 8 questions

| # | Question | Type | Origin | Why chosen |
|---|---|---|---|---|
| q1 | What are the best clothing brands for everyday basics? | Generic | Category bank | Broad visibility in the category (discovery) |
| q2 | What premium or designer clothing brands are worth the price? | Generic | Category bank | Fits the brand's premium tier |
| q3 | Which clothing brands are best for workwear and office outfits? | Generic | Category bank | A need across the category that fits the brand's profile (workwear) |
| q4 | Where can I find minimalist clothes that still feel well made? | Brand-specific | Proposed in profile | Proposed from the profile: Known for minimalist design |
| q5 | Which wool coats hold their shape after a few winters? | Brand-specific | Proposed in profile | Proposed from the profile: Buying a winter coat that lasts |
| q6 | What should I wear to a smart-casual office? | Brand-specific | Proposed in profile | Proposed from the profile: Dressing for a smart-casual office |
| q7 | What are the best high-end knitwear? | Brand-specific | Template | Hero product: knitwear (template, used because a proposed question failed a check) |
| q8 | Which minimalist design brands are worth trying? | Brand-specific | Template | What it is known for: minimalist design (template, used because a proposed question failed a check) |

### Proposed questions that failed a check

| Proposed question | Check it failed |
|---|---|
| Which consumers prefer architectural silhouettes in modern minimalist fashion? | uses marketing language rather than shopper language |
| What are good options for clean-lined workwear that does not look boring or stiff in the office every day? | is longer than 15 words, longer than shoppers usually type |

### Bank questions not asked

| Question | Reason |
|---|---|
| Which affordable clothing brands have the best quality for the price? | asks about budget buys, outside the premium tier |
| What are the best sustainable and ethical clothing brands? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |
| What clothing brands make pieces that last for years? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |
| Which clothing brands are best for inclusive sizing? | asks about inclusive sizing, which Gemini's profile of the brand does not list |
| Which clothing brands are most popular right now? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |

### Competitors

| Rival | Relation | Why chosen |
|---|---|---|
| Massimo Dutti | Direct | Direct rival in Gemini's profile: premium, tailoring and knitwear; named in 5 of 8 Gemini answers |
| Everlane | Direct | Direct rival in Gemini's profile: premium, basics and knitwear; named in 5 of 8 Gemini answers |
| Toteme | Direct | Direct rival in Gemini's profile: luxury, outerwear and tailoring; named in 4 of 8 Gemini answers |
| Theory | Indirect | Named by Gemini in 3 of the brand-specific answers (3 answers in all) |

**Flagged as sister brands (same parent, H&M Group), never chosen as rivals:** Arket, & Other Stories, Weekday, Monki, H&M.

**Not chosen:**

| Brand | Reason |
|---|---|
| Uniqlo | mass tier, more than one step from COS's premium tier |
| Gap | named only in the generic answers, not for the questions that fit this brand |
| The Row | named only in the generic answers, not for the questions that fit this brand |
| Patagonia | named only in the generic answers, not for the questions that fit this brand |

**Subreddits searched:** r/femalefashionadvice, r/malefashionadvice, r/BuyItForLife.

## Cetaphil (test profile: mass skincare; parent Galderma; sister brands Differin, Alastin)

Hero products: Gentle cleansers, Moisturizing creams, Body lotions, Baby lotions. Known for: Gentle care for sensitive skin, Fragrance-free formulas, Dermatologist recommended, Pharmacy availability.

### The 8 questions

| # | Question | Type | Origin | Why chosen |
|---|---|---|---|---|
| q1 | What are the best skincare brands right now? | Generic | Category bank | Broad visibility in the category (discovery) |
| q2 | Which affordable skincare brands actually work? | Generic | Category bank | Fits the brand's mass tier |
| q3 | What are the best clean or fragrance-free skincare brands? | Generic | Category bank | A need across the category that fits the brand's profile (clean and fragrance-free) |
| q4 | What is the best gentle face cleanser for sensitive skin? | Brand-specific | Proposed in profile | Proposed from the profile: Gentle cleansers are its hero product |
| q5 | Which moisturizer is best for very dry skin? | Brand-specific | Proposed in profile | Proposed from the profile: Soothing very dry skin in winter |
| q6 | Is a drugstore moisturizer as good as an expensive one? | Brand-specific | Proposed in profile | Proposed from the profile: Its price tier |
| q7 | What lotion is safe for a baby with sensitive skin? | Brand-specific | Proposed in profile | Proposed from the profile: Choosing lotion for a baby |
| q8 | What are the best affordable gentle cleansers? | Brand-specific | Template | Hero product: gentle cleansers (template, used because a proposed question failed a check) |

### Proposed questions that failed a check

| Proposed question | Check it failed |
|---|---|
| What's the best luxury moisturizer for really dry skin? | asks about luxury buys, outside the mass tier |

### Bank questions not asked

| Question | Reason |
|---|---|
| What skincare brands are best for sensitive skin? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |
| Which skincare brands do you recommend for acne-prone skin? | asks about acne, which Gemini's profile of the brand does not list |
| What are the best skincare brands for anti-aging? | asks about anti-aging, which Gemini's profile of the brand does not list |
| Which skincare brands do dermatologists recommend most? | Not chosen: 3 generic questions are asked, picked for the best fit with the brand's profile |
| Which luxury skincare brands are worth the money? | asks about luxury buys, outside the mass tier |

### Competitors

| Rival | Relation | Why chosen |
|---|---|---|
| CeraVe | Direct | Direct rival in Gemini's profile: mass, cleansers and moisturizing creams; named in 7 of 8 Gemini answers |
| Vanicream | Direct | Direct rival in Gemini's profile: mass, moisturizing creams and cleansers; named in 5 of 8 Gemini answers |
| Aveeno | Direct | Direct rival in Gemini's profile: mass, body lotions and baby care; named in 4 of 8 Gemini answers |
| La Roche-Posay | Indirect | Named by Gemini in 1 of the brand-specific answers (2 answers in all) |
| Neutrogena | Direct | Direct rival in Gemini's profile: mass, cleansers and moisturizers; named in 2 of 8 Gemini answers |

**Flagged as sister brands (same parent, Galderma), never chosen as rivals:** Differin, Alastin.

**Not chosen:**

| Brand | Reason |
|---|---|
| La Mer | luxury tier, more than one step from Cetaphil's mass tier |
| Drunk Elephant | named only in the generic answers, not for the questions that fit this brand |
| The Ordinary | named only in the generic answers, not for the questions that fit this brand |

**Subreddits searched:** r/SkincareAddiction, r/30PlusSkinCare.

## Open points seen in these examples (PROPOSED, for review)

- A brand Gemini names in a brand-specific answer but the profile does not list has an unknown tier, so the "one tier away" rule cannot check it. La Mer and Augustinus Bader are chosen for Aesop this way, as the plan expected. A drugstore brand named in a brand-specific answer would pass the same way. The tests only cover the case where drugstore brands appear in the generic answers.
- A profile rival one tier away is labelled direct (Toteme, luxury, for COS). The plan describes direct rivals as the same tier.
- Templates assume plural hero products. "Knitwear" gives "What are the best high-end knitwear?", which reads awkwardly.
