# A lighter audit option: plan only (25 Dec 2026)

Status: PROPOSED by Claude for Adyasha Chakra. Not built. She asked for a plan only, on 25 Dec 2026 (PD-29).

## What exists today (DOCUMENTED, from the code)

The engine already has three research depths. It picks one automatically when an audit starts, from how much of the
month's Tavily budget is left (`allowedTiers` in `lib/quota/reservations.ts`). Visitors cannot choose a depth today.

| Depth | Tavily credits | Searches |
| --- | --- | --- |
| Full | 10 | Reddit, independent reviews, brand site products, brand site FAQ and guides, 2 checks of Gemini's statements, sentiment for 3 rivals, 1 "best of" list search |
| Reduced | 5 | Reddit, independent reviews, brand site products, brand site FAQ and guides, 1 check of a Gemini statement |
| Minimal | 3 | Reddit, independent reviews, brand site products |

Gemini (8 questions plus the profile and analysis) and YouTube cost no Tavily credits and run at every depth.

## The proposal

Offer a "Quick audit" next to the full audit, using the reduced depth (5 credits, half a full audit). The visitor
chooses it, and it counts toward the daily limit like any audit.

**What a quick audit would leave out:**
1. **Rival sentiment (page 9):** rivals keep their Gemini visibility, but their sentiment is shown as "not searched".
   As a result, the positioning map places only the brand, or nothing.
2. **The "best of" list search:** the visibility diagnosis (page 10) loses its third-party list evidence, so it rests
   on Gemini's answers alone. It will more often say "not enough evidence".
3. **One of the two checks of Gemini's statements:** more of Gemini's statements show as "could not be checked".

**What it keeps:** all 8 Gemini questions, the three scores, customer opinions from Reddit, reviews and YouTube, the
brand-site check, the content gaps and the measured fixes on page 11.

The minimal depth (3 credits) would also drop the brand-site FAQ search and every statement check. The content gap
score would then rest on product pages only. Claude does not recommend offering it as a choice.

## What it would take (ESTIMATED: 1 to 2 days, plus her review)
- A depth choice in the audit form, with plain wording on what is left out (her wording approval needed).
- The start route passes the chosen depth to the reservation as a maximum; the pacing rule can still lower it.
- The report already says when a step was skipped for budget, so no report format change is needed.
- Tests: the reservation honours the cap, the report states what was left out, and a quick audit is never cached as
  the full report for that brand. Quick and full audits would need separate cache entries, or a full audit would be
  offered the quick report.

## Capacity (ESTIMATED)
At 5 credits, the 800-credit month covers about 160 quick audits, against 80 full ones. Raising the daily limit
further would also need the Gemini allowance checked: about 18 requests an audit, against 500 a day.

## Open for her
- Whether to offer it at all, and its name and wording.
- Whether quick audits get their own daily limit or share the main one.
