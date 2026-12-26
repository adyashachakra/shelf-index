# Part 2 plan: make the strategy brand-specific (approved 17 Dec 2026)

Written 17 Dec 2026 for Adyasha Chakra, from Part 2 of the Aesop report fix brief.

## Her decisions (Adyasha Chakra, 17 Dec 2026)
She approved Part 2 with these decisions, which replace the matching recommendations below:
1. **Comparability:** one visibility score plus "named in X of 3 generic, Y of 5 brand-specific", and the report says scores across brands are not comparable.
2. **Questions:** not fixed templates. The existing profile call also proposes the 5 brand-specific questions in the same request (no extra call). Code checks each one: unbranded, in the brand's tier and range, shopper language, no duplicates. Templates are used only for questions that fail.
3. **The "best of" list search:** yes (+1 credit).
4. **Market:** the report states "US English". The picker stays deferred (M4).

She also moved the open items from the Part 1 skeptical review into Part 2:
- stricter confidence rules, so thin samples (for example no Reddit, few independent sources) cannot be "high";
- a plain-words explanation of how each score is calculated;
- page 9: close scores are called "similar" rather than ranked, and quadrant labels do not overclaim;
- until other AIs are added, the cover verdict and headlines say "Gemini", not "AI" (for example "People like it. Gemini doesn't bring it up.");
- the page 9 map label no longer overlaps a bubble on phones; page 3 drops its duplicate row and says which statements were checked; "Disagreement" is styled as a hypothesis, not a finding.
Labels: VERIFIED (checked in code or data), DOCUMENTED (stated in project docs or stored reports), ESTIMATED, PROPOSED (my recommendation).

## The short version
- **Extra Gemini calls per audit: 0** under the recommended design. Today a normal audit sends 16 requests (DOCUMENTED, `lib/config.ts`). The Aesop audit sent 18, including retries (VERIFIED, stored report). The free daily allowance is 500 requests for the model in use (DOCUMENTED, stored method note). The per-audit ceiling of 60 stays unchanged.
- **Extra search credits per audit: +1** (one "best of" list search for the AI visibility diagnosis). That takes a full audit from 9 to 10 Tavily credits, about 80 full audits a month instead of 88 under the 800-credit monthly ceiling (ESTIMATED).
- **Effort:** about 6 to 9 working days of implementation plus her review (ESTIMATED).
- **Report format:** goes to 12, with formats 2 to 11 still readable.

## How it works

### 1. Brand profile first (0 extra calls)
- The profile step moves ahead of the questions. Today the questions are picked first (VERIFIED, `lib/audit/job.ts`).
- The existing profile call asks for more fields in the same request:
  - price tier (mass, masstige, premium, luxury);
  - hero products and categories;
  - who buys it and where it sells;
  - parent company and sister brands;
  - home market;
  - up to 4 buying situations in shopper words;
  - up to 6 direct rivals, each with its tier and parent.
- Every later step reads this profile.
- If the brand is not recognised, the audit still stops early, as today.

### 2. Questions: 3 generic plus 5 brand-specific, never naming the brand (0 extra calls)
- **Generic (3), from the existing category bank:**
  - "best overall";
  - the question that fits the tier ("affordable" for mass, "luxury worth the money" for premium and luxury);
  - one need that applies across the category.
- **Brand-specific (5), built from the profile with fixed templates.** They cover three shopping moments:
  - discovery (a hero product, what it is known for);
  - comparison ("are expensive X worth it");
  - ready to buy (gift, a buying situation).
- One question may use a buying situation phrase from the profile. It must not name the brand and must be under 16 words; otherwise the template is used.
- **Same total of 8**, so the 8 Gemini answer calls stay as they are.
- **Exclusions:**
  - bank questions outside the tier or range are not asked, and the report lists each one with its reason;
  - the existing site-based "outside the range" rule stays.
- **In the report:** each question is labelled generic or brand-specific, with the reason it was chosen.
- **Why templates and not Gemini-written questions (PROPOSED):**
  - templates cost no request, give the same output for the same profile, and can be tested;
  - Gemini-written questions read more naturally, but cost +1 request and can drift.

### 3. Competitors: the brand's real set (0 extra calls)
- **Candidates:** the profile's direct rivals, plus brands Gemini names in the brand-specific answers.
- **Rules:**
  - choose 3 to 5, at least 2 direct (same tier and same hero products);
  - a brand from a tier more than one step away is not chosen, and the report says so;
  - sister brands (same parent) are flagged, not treated as rivals.
- **Cost:** rival visibility comes free from the same answers. The sentiment search stays at 3 rivals (3 credits, as today). Any 4th or 5th rival shows visibility only, marked "sentiment not searched".
- **In the report:** one line per rival on why it was chosen.

### 4. Evidence sources by tier (0 extra credits)
- **Reddit:** the existing Reddit search (it found 0 threads for Aesop) names the subreddits that fit the profile, for example r/SkincareAddictionLux, r/fragrance or r/malefashionadvice. It replaces today's search, so it costs nothing extra.
- **Open-web search:** shaped by tier. Luxury and premium lean to beauty and fashion publications and retailer product pages; mass leans to mass-market review sites.
- **Empty sources** say so plainly, as now.

### 5. Content gap: questions a brand's own site should answer (0 extra calls)
- Replaces "best brands" questions on the site check with a category list:
  - ingredients;
  - sensitive skin;
  - how to use;
  - which product for which need;
  - sizes and refills;
  - value;
  - sustainability;
  - where to buy;
  - gifting.
- Adds the concerns customers raised in this audit, for Aesop: essential oils and sensitive skin, and price.
- The existing site search adds product pages, FAQs and help centres.
- This uses the same single site-reading call as today, with a longer list.

### 6. AI visibility: a diagnosis and a fix (0 extra calls, +1 credit)
- The existing synthesis call writes a diagnosis, labelled as a hypothesis, from evidence the audit already holds:
  - tier mismatch between the questions and the brand;
  - site pages that do not answer shopper questions;
  - few independent reviews;
  - absence from third-party "best of" lists.
- That last one needs one search (+1 credit), for example "best luxury hand wash", to see whether the brand appears in the lists that show up.
- Each reason must cite evidence. The fixes say which question types to answer on the site and which kinds of third-party coverage to pursue.

### 7. The plan, like a strategist writes it
- **Target:** at least 3 fixes, each resting on 2 or more independent sources. If the evidence cannot support 3, the report says so and pads nothing. The "No evidence-backed fix yet" check becomes strict: every headline finding needs a fix or an evidence-based reason.
- **Fields per fix:**
  - what to change;
  - where (page or channel);
  - which finding it answers;
  - the evidence;
  - expected effect, as a hypothesis;
  - effort;
  - the metric to track;
  - how the next audit checks it.
- **Page 2 moves** are the top fixes, and the heading matches the count.

### 8. Market
- The report states the market it assumes: "US English, the market Gemini answers for by default".
- A market picker on the form is M4, which she deferred on 5 Dec 2026 (PD-21), so it is not proposed here.

### 9. Confidence
- Any rival sentiment score under 15 counted opinions is flagged "small sample" beside the positioning map and in the table. (Page 9 already shows the count since Part 1.)

## Example output (no Gemini calls made)
- **Aesop** uses the saved profile from report `ac678f7a` for products, known-for and tier. The new fields (parent, sister brands, rivals, buying situations) are not in the saved profile. I filled them from public knowledge as test values (PROPOSED), and the real profile call would have to confirm them.
- **COS and Cetaphil** use test profiles.

### Aesop (saved profile: tier "premium"; hero products hand washes, body balms, cleansers, eaux de parfum; known for botanical skin care and herbal scents)

| # | Question | Type | Why chosen |
|---|---|---|---|
| 1 | What are the best skincare brands right now? | Generic | Broad visibility (discovery) |
| 2 | Which luxury skincare brands are worth the money? | Generic | Fits the premium tier |
| 3 | What skincare brands are best for sensitive skin? | Generic | Category-wide need; customers raised sensitive skin |
| 4 | What are the best high-end hand washes? | Brand-specific | Hero product (discovery) |
| 5 | Which botanical skincare brands are worth trying? | Brand-specific | What it is known for (discovery) |
| 6 | Are expensive body balms worth it compared with cheaper ones? | Brand-specific | Hero product (comparison) |
| 7 | What's a good high-end skincare gift? | Brand-specific | Gifting (ready to buy) |
| 8 | What are good perfumes with a herbal or woody scent? | Brand-specific | Hero product and signature scents (ready to buy) |

**Not asked, with the reason shown in the report:**
- "affordable skincare" (outside the premium tier);
- "acne-prone skin" and "anti-aging" (not in the profile's range or known-for);
- "dermatologists recommend" (a clinical, mass-channel question);
- "clean or fragrance-free" (its products are fragrance-led).

Today's report asked all eight bank questions, including the budget and acne questions.

**Competitors.** Parents are test values, to be confirmed by the profile call.
- **Direct:**
  - Le Labo: premium, hand and body care plus fragrance.
  - Byredo: premium, body care plus fragrance.
  - Diptyque: premium, hand and body care plus fragrance.
- **Indirect, named by Gemini in brand-specific answers:**
  - La Mer: luxury skincare, different hero products.
  - Augustinus Bader: luxury skincare, different hero products.
- **Flagged as sister brands, not rivals:** CeraVe and La Roche-Posay. Like Aesop, they belong to L'Oréal (DOCUMENTED publicly: L'Oréal bought Aesop in 2023). Today's report treats both as Aesop's main rivals.

### COS (test profile: premium fashion; parent H&M Group; hero products knitwear, shirts, tailoring, outerwear; known for minimalist design and quality basics)

| # | Question | Type | Why chosen |
|---|---|---|---|
| 1 | What are the best clothing brands for everyday basics? | Generic | Broad visibility (discovery) |
| 2 | What premium or designer clothing brands are worth the price? | Generic | Fits the premium tier |
| 3 | What clothing brands make pieces that last for years? | Generic | Category-wide need |
| 4 | Where can I buy good-quality minimalist clothes? | Brand-specific | What it is known for (discovery) |
| 5 | Which brands make the best quality wool sweaters? | Brand-specific | Hero product (discovery) |
| 6 | Are premium shirts worth it compared with fast fashion? | Brand-specific | Hero product (comparison) |
| 7 | What should I wear to a smart-casual office? | Brand-specific | Buying situation (ready to buy) |
| 8 | What's a good clothing gift for someone with a minimalist style? | Brand-specific | Gifting (ready to buy) |

**Not asked:** "affordable clothing" (outside the tier) and "most popular right now" (a trend question, which favours fast fashion).

**Competitors:**
- **Direct:**
  - Massimo Dutti: premium high street, tailoring and knitwear.
  - Everlane: premium basics.
- **Indirect:**
  - Theory: tier above, minimalist tailoring.
  - Toteme: luxury, minimalist.
- **Flagged as sister brands:** Arket, & Other Stories and Weekday (H&M Group).
- **Not chosen if Gemini names it:** Uniqlo (mass tier).

### Cetaphil (test profile: mass skincare; parent Galderma; hero products gentle cleanser, moisturising cream, body lotion, baby range; known for gentle care for sensitive skin)

| # | Question | Type | Why chosen |
|---|---|---|---|
| 1 | What are the best skincare brands right now? | Generic | Broad visibility (discovery) |
| 2 | Which affordable skincare brands actually work? | Generic | Fits the mass tier |
| 3 | What skincare brands are best for sensitive skin? | Generic | Category-wide need |
| 4 | What is the best gentle face cleanser for sensitive skin? | Brand-specific | Hero product and what it is known for (discovery) |
| 5 | Which moisturizer is best for very dry skin? | Brand-specific | Hero product (discovery) |
| 6 | Is a drugstore moisturizer as good as an expensive one? | Brand-specific | Its tier (comparison) |
| 7 | What lotion is safe for a baby with sensitive skin? | Brand-specific | Hero range (ready to buy) |
| 8 | What's the best fragrance-free body lotion? | Brand-specific | What it is known for (ready to buy) |

**Not asked:** "luxury skincare worth the money" (outside the mass tier).

**Competitors.** All are direct (mass, gentle cleansers and moisturisers):
- CeraVe;
- Vanicream;
- Aveeno;
- Neutrogena.

**Flagged as sister brands:** Differin (Galderma).

## Tests (simulated data, no live audit)
- **Profiles:** one each for luxury or premium, premium fashion and mass skincare.
- **Questions:**
  - exactly 3 generic and 5 brand-specific;
  - none names the brand or a sister brand;
  - each carries a type and a reason;
  - a premium or luxury brand never gets the budget question;
  - a mass brand never gets the luxury question;
  - excluded questions are listed with reasons.
- **Competitors:**
  - at least 2 direct;
  - none more than one tier away (so a luxury brand can never again get drugstore rivals);
  - sister brands are flagged, never ranked as rivals;
  - each has a reason.
- **Fixes:**
  - each rests on 2 or more independent sources under the one source rule;
  - fewer than 3 fixes comes with the honest line;
  - the AI visibility finding has a fix or an evidence-based reason.
- **Budget:**
  - the Gemini request count of a simulated audit stays at 16 normally;
  - the worst case stays within the 60 ceiling.

## Decisions for Adyasha Chakra
1. **Visibility comparability.** Today every brand in a category gets the same 8 questions, so visibility can be compared across separate audits. With brand-specific questions it cannot, though rivals are still measured on the same 8 answers inside one report.
   - **PROPOSED:** keep one visibility score, add the breakdown "named in X of 3 generic, Y of 5 brand-specific" (shown side by side, never combined), and state that scores from different brands' audits are not comparable.
2. **Templates (0 calls) or Gemini-written questions (+1 call).**
   - **PROPOSED:** templates.
   - With Gemini-written questions plus a separate diagnosis call (+2), the worst case would exceed the 60 ceiling, and raising it is a cost decision.
3. **The +1 "best of" list search** for the AI visibility diagnosis (9 to 10 credits per full audit).
   - **PROPOSED:** yes.
4. **Market:** state it in the report and keep the picker deferred (M4).
   - **PROPOSED:** yes.
