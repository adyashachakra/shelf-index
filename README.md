# Shelf Index

**What do people say about your brand, what does AI say about it, and where is the gap?**

Shelf Index is a free, public brand audit. Type a brand, pick a category, and it produces a
report that compares three things: how Google's Gemini model recommends the brand, what real
people say about it, and whether the brand's own website answers what shoppers ask. Every
finding links to the evidence behind it.

Built by [Adyasha Chakra](https://www.linkedin.com/in/adyashachakra).

> **Status: V1, live.** The site is deployed and has completed a real audit end to end.
> See [What was tested](#what-was-tested) for exactly what is proven live and what is only simulated.
> The whole project runs on free tiers with no credit card on any account.

---

## What a report contains

| Section | What it shows |
|---|---|
| Three scores | Gemini API recommendation visibility, audience perception, content gap severity. Each has a confidence level, or says "insufficient data" and why. There is no blended overall score. |
| The disconnect | Where what people say and what Gemini says part ways. |
| Competitor comparison | The three brands Gemini recommended most across the same questions, with a chart and a table. |
| What Gemini says | The eight shopper questions, Gemini's actual answers, and its claims about the brand checked against sources. |
| What people say | Praise themes, complaint themes (each with the number of sources reporting it and whether it concerns one product or the brand), a table separating what was read, what was about the brand and what was counted, advocacy, customer voice vs creator voice, disclosed sponsorship. |
| Content gaps | Which shopper questions the brand's own pages answer clearly, partly, or not at all. |
| Between the lines | Seven patterns a strategist would look for. Each is reported as observed, possible on limited evidence, checked and not observed, or could not be assessed. |
| Prioritised fix list | Up to five actions, each with priority, effort, the evidence it rests on, and a hypothesis to test. No expected result is presented as a measured outcome. |
| Sources and methodology | Every source used, every search run, what was unavailable, and the limitations. |

The metric is deliberately named **Gemini API recommendation visibility**. It measures one Gemini
model through the developer API, without web search. It does not measure every AI assistant and
it does not reproduce the consumer Gemini app.

---

## How it works

```mermaid
flowchart TD
    V[Visitor's browser] -->|brand + category| S[POST /api/audits]
    S --> C{Report from the last 7 days?}
    C -->|yes| R[Open saved report: zero API cost]
    C -->|no| Q[One atomic step in Redis: claim a daily slot,<br/>a visitor slot and the search credits]
    Q -->|refused| L[Plain message: limit reached]
    Q -->|granted| A[POST /api/audits/id/advance<br/>called once per stage]
    A --> G[Gemini API<br/>answers, labels, synthesis]
    A --> T[Tavily<br/>Reddit threads, reviews, brand site]
    A --> Y[YouTube Data API<br/>videos, top comments]
    A --> K[(Upstash Redis<br/>progress saved after every stage)]
    K --> A
    A -->|11 stages done| F[Scores calculated in code<br/>report saved for 7 days]
    F --> R
```

An audit is **eleven small stages**, not one long request. The browser asks the server to run
one stage, the server saves the result, and the browser asks for the next. That gives a real
progress display, keeps every request short, and means a refresh or a closed tab only pauses
an audit: nothing is lost and nothing is paid for twice.

1. Prepare the eight shopper questions for the category
2. Ask Gemini what it knows about the brand in that category, and check who the brand is (see
   "Who the brand is, and what happens when it is not recognised" below)
3. Find customer discussions and independent reviews (Tavily); when Gemini did not recognise the
   brand, the reviews search runs first because it is the only source of a verified website
4. Ask Gemini each question, one at a time, without naming the brand
5. Sample YouTube videos and top comments (official API)
6. Label the evidence: who is speaking, what sentiment, which themes
7. Read the brand's own website (pages a search surfaces)
8. Check Gemini's claims against sources
9. Compare with the top three competitors
10. Find the disconnect and draft the fix list
11. Calculate the scores and assemble the report

### Who the brand is, and what happens when it is not recognised

Before any expensive work, the audit settles which brand it is looking at, in the category the
visitor chose. The form has no preselected category; the visitor picks one, sees a confirmation
panel showing the brand and category, and only the separate "Start audit" button begins the audit.
Correcting the category at that point uses no slot and no API request.

- **Gemini recognises the brand** and the evidence agrees: the audit runs as before.
- **Gemini does not recognise it, but a strictly verified official website exists:** the audit
  goes on with a warning. The visibility metric is shown as "Brand not recognised in this
  category." (never as 0/100), Gemini's answers are kept out of the evidence and the fix list,
  confidence is capped at low, and the competitors table is relabelled "Brands Gemini recommended"
  with no competitor sentiment searches and no brand-specific competitive advice.
- **Neither:** the audit stops as "identity verification failed". It is not a completed audit,
  it has no report, it cannot be resumed by reopening it, and the unused reservation is settled
  with the existing mechanism. Search credits already spent are not given back; the daily and
  visitor slots are returned only if no search credit was spent (the existing quota policy).
- **A genuine zero** (Gemini knows the brand and never names it) is still a scored 0.

"Strictly verified" means a domain equals the brand's name, or the name with one plain word such
as `shop`, `store`, `us` or `official`. A name that merely contains the brand does not count:
for COS, `cosrx.com`, `cosgramusa.com` and `cos-iq.com` are other businesses. Short names
(four characters or fewer) get the strictest rules. Results found to use a look-alike name are
set aside, never scored, and listed in the report under "Found but not counted".

**Mixed-brand pages (Patch 8).** A page, video or comment that names the brand AND a look-alike in
the same title or excerpt ("COS to COSRX", "COSRX vs COS", "COS & Cos De Baha") is *mixed*. Even if it
also contains genuine content about the brand, what it says cannot be attributed to the brand, so it is
unverified and is never evidence: it is not counted in opinions, themes, the synthesis input,
recommendations, claim checks, YouTube comments or competitor sentiment, and it is listed under
"Found but not counted" with the reason. Two layers apply it independently:

1. **A plain string rule**, for short ambiguous names (four characters or fewer): the name stands
   alone AND a look-alike appears in the same title or excerpt. A look-alike is a spaced or hyphenated
   name (`COS RX`, `cos-IQ`, `Cos De Baha`) or a name run together with a capitalised or numeric
   ending (`COSRX`, `CosRX`). The rule does not apply to longer names, and ordinary words ("cost",
   "cosy", "cosmetics", "THE COST OF COS") never trigger it. It runs even when the labeller says "yes".
2. **The reader's own answer.** The evidence labeller may answer `same_business: "mixed"` for any
   brand, and that answer excludes the item even when the string rule did not fire.

The brand's own verified pages are not examined by this rule. Scoring formulas and quotas are unchanged;
saved reports are not rewritten.

**Evidence-quality refinements (report format 9).** A live audit of COS showed the string rule setting aside
pages that were not about a different business, so it was tightened without removing protection against genuine
look-alikes (`COS RX`, `COS IQ`, `cos-IQ`, `Cos De Baha`, `COSRX`, `COS to COSRX` are all still caught, for COS
and for the other short names the tests cover):

- A short capitalised word after the name is a look-alike only when it is **two or three** capital letters, is
  **not** on a list of plain followers, and is **not** the brand's own name written again ("Image © COS" then a line
  starting "COS designer…"). A one-letter follower ("COS A/W", "I think COS I love") is never a look-alike.
- The plain-followers list is 81 words: the earlier 51 (`and`, `the`, `uk`, `usa`…) plus season and collection
  codes (`aw ss fw pf cr`), country and region codes (`es jp ie ch dk se nl sg hk be pt pl mx br ae za kr cn`),
  `men`, `hq` and size or product codes (`xs xl xxl spf uv`). `de` and `id` are deliberately **not** on it.
- The title and the snippet (or a video's title and description) are each examined **on their own**, so the last
  word of one never joins the first word of the next. A look-alike in one field and the brand alone in another is
  still mixed.
- **Matched context.** A "Found but not counted" entry that was set aside because of a look-alike also records the
  exact occurrence that fired (not the brand's first mention): up to 160 characters of the original text with its
  capitals and accents, the span to highlight, the field it came from (`title`, `snippet`, `description`,
  `comment`) and which of five signals fired (a short capitalised word after the name, a name particle, a hyphen
  after the name, a hyphen before it, letters written straight on). The report page shows it under the reason as
  "Text that triggered this", with the triggering part highlighted. Entries set aside by the reader's "mixed"
  answer, by a different business or by a web address that resembles the name carry none. Older reports have no
  such field and show exactly as before.
- **Durability** ("How long do they last?", "Which brands last the longest?") is a claim kind of its own. A
  brand's own sentence about it is its claim, so a clear answer from the brand's page is shown as "Touched on,
  brand claim". Questions are judged clause by clause: a clause that only asks for a policy the brand controls
  (a warranty, a return window, "does the brand offer repairs") stays a question of fact and never cancels a
  separate clause that asks about durability. "Does the brand offer a repair service?" is a fact; "Which
  moisturisers repair the skin barrier?" remains an effectiveness claim.
- Scores are not recalculated by a new formula; the content gap score can still be higher for a durability
  question answered only by the brand's own page (such an item counts as touched on, not clear).

---

## The three scores

All three are calculated in code from labelled evidence. The AI model labels and summarises;
it never produces a score.

### 1. Gemini API recommendation visibility (0 to 100, higher is better)

For each counted question the brand earns a credit by where Gemini placed it:

| Placement | 1st | 2nd | 3rd | 4th | 5th | 6th or later | Named, not recommended | Absent or cautioned against |
|---|---|---|---|---|---|---|---|---|
| Credit | 1.00 | 0.85 | 0.70 | 0.55 | 0.45 | 0.35 | 0.20 | 0 |

`score = round(100 × total credit ÷ counted questions)`

- A question is **excluded** as outside the brand's range in two cases only, the same in every category:
  1. **Kind of product.** A page on the brand's own website **explicitly states** that the brand does
     not offer that kind of product, and the report quotes it (since report format 11). The statement
     must be on a page whose address is on the identified brand domain, be at least four words, appear
     word for word on that page, name the kind of product the question asks about, and say in words
     that the brand does not offer it ("do not / does not / don't / doesn't / no longer / never" + sell,
     offer, make, carry, stock, produce, provide or manufacture, or "… is / are not available, offered,
     sold, stocked, carried or made"). Past tense ("did not"), hedged statements ("currently",
     "temporarily", "out of stock", "yet"), statements of an exclusive range ("we make only cookware"),
     descriptions of other products and reasons that argue from absence ("the pages do not mention it")
     never exclude a question. Gemini's verdict alone is not enough; when it is not used, the question
     is counted and the report says so. The earlier conditions still apply (at least three readable
     pages, at least one product line confirmed by a quote found on the page).
  2. **Price tier.** The question asks about one price tier ("luxury brands", "affordable
     brands") and at least **two independent sources** say in words that the brand sits in the
     other one. The words must be found in the source and must be about the brand. Pages count by
     website: several pages of one domain are one source, and a subdomain of the brand's own domain
     is the brand's own site. The brand's own site can be one of the two, but a second, different
     domain is needed, and **at least one of the sources must be independent of the brand**: a
     press release, a corporate announcement or other company material (including a parent
     company's) never counts. If independence cannot be shown, the price position stays
     unestablished and the question counts. A YouTube viewer comment never counts. Gemini's own opinion of the brand's
     price level is never used. With one source the question counts, and the report says the price
     tier is insufficiently supported. If the sources disagree, or none states it, the question counts.

  A question about a price tier is decided by the price rule alone. The model's own opinion
  that a brand "is not positioned as luxury" excludes nothing, and a kind-of-product verdict
  whose reason talks about price is ignored.

  In both cases Gemini must also not have named the brand in that answer: if it did, the
  question counts. At most three exclusions per audit. An excluded question is listed in the
  report with its reason and its source.
- A question Gemini failed to answer is **missing data**. It is never counted as zero.
- Fewer than five counted questions: no score.
- Confidence: high = 8 counted, medium = 6 or 7, low = 5.

### 2. Audience perception (0 to 100, higher is better)

Counted opinions are relevant, not written by the brand, and not neutral. Customers count 1.0;
creators, publications and unclear voices count 0.5.

`score = round(100 × (positive + 0.5 × mixed) ÷ (positive + mixed + negative))`, using those weights.

- Raw counts and weighted counts are reported separately.
- Unique source domains are reported separately from source types (customer, creator, publication).
- Sponsored content is flagged where it is disclosed (YouTube's paid-promotion flag, or disclosure wording).
- Fewer than 8 counted opinions, or fewer than 3 distinct sources: no score.
- Confidence: high = 25+ opinions, 4+ domains and 2+ source types; medium = 12+ opinions and 2+ domains; otherwise low.

### 3. Content gap severity (0 to 100, **higher is worse**)

The checklist is the in-range shopper questions plus up to four recurring customer concerns.
Not found in the pages read = 1 point, partly = 0.5, clearly = 0. (The label says what is known: a search of the
brand's site did not surface an answer, which is not proof that the brand has no such content. The points are
unchanged.)

`score = round(100 × points ÷ checklist size)`

- "Clearly" or "partly" must cite a retrieved page and a quote found on that page. If the quote
  cannot be found, the item is downgraded one level.
- **The quote must be about what the item asks.** Each verdict is checked for the product or
  category it concerns. A reader sees one of four classes: *answered clearly* (the same product, or
  a fact about the whole brand), *touched on* (related but incomplete), *not found in the pages read*
  (no page read answers it, for example because the page is about a different product: a lotion quote does not answer a cleanser question, even from the
  same brand) and *uncertain* (the link cannot be confirmed). Only direct and brand-wide evidence
  can earn "clearly". For a question about what experts recommend ("which brands do dermatologists
  recommend?"), the quote must show experts *recommending or endorsing* the brand **and name who does**
  (a named person such as "Dr. ..." or an organisation such as an academy, association or foundation).
  The brand's own "dermatologist recommended" with nobody named is the brand's *claim*: it is shown as
  that, never as an independently verified endorsement, and counts as "touched on". Even a named
  expert is quoted from the brand's own page, and the report says the audit did not check it against
  an independent source. A quote saying experts helped make or test the products (*collaboration*)
  is also only "touched on", and a quote that does not mention experts at all is uncertain. Two more
  quote checks work the same way (word lists applied to the quote the analysis already returned, no
  extra request): for a "which is best for ..." question, a quote that only says the product *suits a
  range of types* is "touched on", not a clear answer; for an availability question ("available
  outside the United States or in Europe?"), a quote must say where products are available, and a
  notice about the visitor's location does not count as an answer. Evidence about another product is "not found in the pages read" (1 point), so it never lowers the
  gap. An *uncertain* item, and an item for which the analysis returned no verdict at all, is **left out of
  the content gap score** and the score's confidence is lowered one level, with a warning in the report: a
  missing or incomplete model answer is not proof that the site fails to address the question. The formula is
  unchanged; it simply runs on the items that could be assessed (and still needs at least 4 of them). The check uses two things the code can
  verify (the product the model names appears in the quoted words or the page title, and a short
  word list of common product types) plus the model's own statement of how the evidence relates to
  the question. The word list is not comprehensive: for products it does not list, the model's
  statement decides, and a missing statement makes the item uncertain.
- **Product range** is reported in three states: *products identified in the pages read* (at least
  one product line confirmed by a quote from a page), *partially assessed* (product information was
  found, none could be confirmed) and *could not be assessed*. The report shows the real number of
  pages read and products identified, and says these are not a verified inventory of the brand's
  complete range.
- No score if the site could not be identified, fewer than 3 pages were readable, or the
  checklist has fewer than 4 items.
- Confidence: high = 8+ pages across 3+ site sections; medium = 5+ pages across 2+ sections; otherwise low.

**No overall score.** Overall confidence is the lowest of the three and is stated only when all
three were scored.

---

## Evidence rules

- Every theme, insight and recommendation the model proposes must cite evidence ids that exist
  in this audit. Anything citing nothing real is dropped.
- Every quote is checked against the text that was actually retrieved. A quote that cannot be
  found is removed.
- A claim about the brand is marked supported or contradicted only when a quote from a source
  backs the verdict **and that quote is about the brand**: it comes from the brand's own site,
  from a page whose title names the brand, or from a passage that names the brand. A sentence
  that could be about any brand leaves the claim "unverified". A claim about the brand's price
  level ("affordable", "luxury") also needs that price level in the quoted words: a comparison
  such as "slightly cheaper" does not support it.
- Every count of sources shown in a report is made in code from the evidence cited. The model
  is told not to count, and any "across N sources" it writes anyway is removed, because in live
  runs its counts disagreed with the evidence it cited.
- If the analysis of the brand's site returns no verdict for a checklist item, the item is
  left out of the content gap score and its confidence is lowered (see above), and the report says how
  many items that happened to, because a missing verdict is not the same as a page that fails to answer.
- A complaint or praise theme states how many separate sources report it and whether it is
  about one named product or the brand in general. A theme is a count of this sample. It is
  never presented as how common an experience is, or as a safety or quality finding.
- **Causes and business outcomes are screened, not guaranteed absent.** The audit measures no
  sales, conversion, loyalty or trust. The model is told not to state causes, generalise from a
  few reports or promise results. Its sentences about complaints, implications and
  recommendations then pass through a wording screen: text matching a known overclaiming
  phrasing is replaced by a plain statement, a recommendation whose action matches is dropped,
  and a cause is kept only where the sentence attributes it to the customers who said it
  ("two customers attribute this to..."). **The screen is a list of words and phrases. It is
  not a detector of every unsupported causal claim**: a cause worded in a way the list does not
  know will pass, and the attribution test is a word match. Every report says this in its
  stated limits, and every interpretation sits beside the evidence it rests on so a reader can check it.
- Every expected result in the fix list is shown as a **hypothesis to test**, with a count of
  the evidence it rests on.
- **Between the lines is graded by evidence.** A pattern that depends on customer complaints is
  called observed only with five or more separate sources; with fewer it reads "possible
  pattern" or "potential tension, limited evidence". Whether Gemini knows the brand for a single
  product is counted from **two separate lists that are never merged**: Gemini's list (what the
  model says the brand sells when asked; its own account, not checked against the site) and
  the site's range (product lines found on the brand's own pages, each confirmed by a quote; a
  sample of the site). The report names both lists and shows them side by side. Which sources
  Gemini relies on **cannot be assessed** by this audit (its answers carry no citations), so
  that check always says so and shows only what was measured.
- When a pattern cannot be established, the report says "not observed" or "could not be
  assessed". It does not invent an explanation.
- Reports label what is calculated and what is an AI model's interpretation.

---

## Staying at $0

| Guard | How |
|---|---|
| New audits per day | `DAILY_SCAN_LIMIT` (default 2), enforced atomically |
| Per visitor per day | `PER_VISITOR_DAILY_LIMIT` (default 1), counted under a keyed hash (HMAC-SHA-256) of the IP address and the day, using the server-side secret `SI_VISITOR_HASH_KEY` (see below) |
| Tavily credits per month | `TAVILY_MONTHLY_CREDIT_CEILING` (default 800 of the 1,000 free). Credits are **reserved** before an audit starts and unused ones are returned when it ends |
| Simultaneous visitors | One Lua script claims the daily slot, the visitor slot and the credits together. A refused request writes nothing |
| Repeat requests | Same brand + category within 7 days opens the saved report. A second request for a brand already running joins that audit |
| Research depth | Full = 9 searches, reduced = 5, minimal = 3. The depth drops automatically if the month's budget is running low |
| Search cost | Always Tavily "basic" depth (1 credit). Never "advanced" |
| Gemini pacing | `GEMINI_RPM` and `GEMINI_RPD` come from your own AI Studio rate-limit page. Nothing is assumed |
| Exhausted quota | The audit stops or pauses with a plain message. No paid request is ever made, and no account has billing enabled |
| Paid features | No Search grounding. No paid APIs. No SDKs that could switch plans |

If a quota runs out, the worst case is that new audits pause until it resets. Saved reports
and the example report keep working.

---

## Project map

```
app/                      Pages and API routes (Next.js App Router)
  page.tsx                Landing page with the audit form
  audit/[id]/page.tsx     Live progress while an audit runs
  report/[id]/page.tsx    A finished report
  example/page.tsx        A fictional, clearly labelled example report
  privacy/page.tsx        Privacy and data: what each service receives and keeps
  api/audits/route.ts               Start an audit (or return a saved/running one)
  api/audits/[id]/advance/route.ts  Run the next stage
  api/audits/[id]/route.ts          Read progress or the finished report as JSON
  api/health/route.ts               Setup self-check (never returns a secret)

components/               What you see
  AuditForm.tsx           The form on the landing page
  AuditProgress.tsx       The stage-by-stage progress display
  report/                 One file per report section, plus the Recharts chart

lib/                      The engine (server only; none of this reaches the browser)
  config.ts               Every tunable number and all user-facing limit messages
  types.ts                The shape of a report and everything in it
  categories.ts           The category list
  audit/pipeline.ts       Starts audits and runs one stage per request
  audit/context.ts        Shared tools for stages: paced Gemini calls, budgeted searches
  audit/stages/           The eleven stages, one file each
  audit/questions.ts      The fixed eight questions per category (edit these freely)
  audit/prompts.ts        Every instruction sent to Gemini, with its expected output shape
  scoring/                The three formulas, confidence levels, competitor ranking
  evidence/               Brand-name matching, quote verification, sponsorship detection,
                          price-tier evidence (price.ts), the check on overclaiming wording (overclaim.ts)
  report/                 Turns stored evidence into the final report; the example report
  quota/scripts.ts        The Lua scripts that make limits atomic
  quota/reservations.ts   Reserve, spend, return and sweep search credits
  quota/gemini-limiter.ts Paces Gemini to the limits you configure
  clients/                Small fetch-based clients for Gemini, Tavily, YouTube, Upstash
  cache/                  Saved reports and in-progress audits
  validation/             Checks on user input and on everything the model returns
  log.ts                  Logging that redacts keys and never logs API content
  throttle.ts             A speed bump against scripts hammering the start endpoint

tests/                    See "What was tested"
```

---

## Environment variables

Set these in Vercel (Project > Settings > Environment Variables). Never put values in GitHub.

| Name | Required | What it is |
|---|---|---|
| `GEMINI_API_KEY` | yes | Google AI Studio key (free tier) |
| `TAVILY_API_KEY` | yes | Tavily key (free plan) |
| `UPSTASH_REDIS_REST_URL` | yes | From the Upstash database page |
| `UPSTASH_REDIS_REST_TOKEN` | yes | From the Upstash database page |
| `YOUTUBE_API_KEY` | recommended | Without it, audits run without YouTube |
| `GEMINI_RPM` | recommended | Requests per minute for your model, from your AI Studio rate-limit page |
| `GEMINI_RPD` | recommended | Requests per day for your model, from the same page |
| `GEMINI_MODEL` | optional | Default `gemini-3.5-flash-lite` (see [Which Gemini model, and why](#which-gemini-model-and-why)) |
| `DAILY_SCAN_LIMIT` | optional | Default 2 |
| `PER_VISITOR_DAILY_LIMIT` | optional | Default 1 |
| `TAVILY_MONTHLY_CREDIT_CEILING` | optional | Default 800 |
| `CACHE_DAYS` | optional | Default 7 |
| `QUOTA_TIMEZONE` | optional | Default `America/Los_Angeles` (when Google's daily quotas reset) |
| `SI_VISITOR_HASH_KEY` | **yes, on Production and on any Preview that runs audits** | Server-side secret for the per-visitor identifier, type Secret in Vercel. Give Production and Preview different values. 32 to 256 printable characters without spaces, randomly generated (for example 64 random letters and digits from a password generator). Without a usable value no new audit starts, while saved reports still open. See below and DEPLOY.md |
| `SI_VISITOR_HASH_KEY_PREVIOUS` | only while rotating | Optional. The previous `SI_VISITOR_HASH_KEY`, set only during a rotation and removed after the next daily quota reset, so nobody's daily allowance resets. Leave it unset otherwise; if set but not usable, new audits are refused |
| `SI_KEY_NAMESPACE` | **Preview: set it. Production: leave it unset** | Keeps a Preview's audit state apart from Production's in the shared database. Recommended value on Vercel **Preview**: `preview`. See below |

### The visitor identifier (`SI_VISITOR_HASH_KEY`)

The per-visitor daily limit needs to recognise the same visitor on the same day without storing their IP address.
The identifier is `HMAC-SHA-256(SI_VISITOR_HASH_KEY, "shelf-index|visitor|v1|<quota day>|<IP>")`, shortened and
prefixed `h1` (lib/quota/visitor-id.ts). It changes every day. Without the secret it cannot practically be reversed;
with the secret, a known IP address can be checked against it, so it is pseudonymous, not anonymous. The secret is
stored only as a server-side environment variable in Vercel (type Secret). The app never writes the secret or the IP
address to its logs, Redis, API responses or anything the browser receives; the health check shows only a status
for each of the two variables (`set`, `missing` or `invalid`; `unset` is normal for the optional previous key), never a
value. Setup and rotation steps for non-developers are in DEPLOY.md.

Where the identifier is stored, all with automatic expiry: the visitor's daily counter (3 days), the audit's progress
record (about 26 hours) and the audit's credit reservation record (45 days, because abandoned audits are settled
from it).

- **Missing or invalid secret:** no new audit starts (the page shows the "not fully set up" message and the log names
  the variable, never its value). Saved reports, joining a running audit and running audits are unaffected.
- **The V1.0 identifier:** V1.0 used an unkeyed SHA-256 of the day and IP. V1.1 still counted it on the switch-over
  day; since V1.2 it is neither created nor read.
- **Rotating the secret:** set `SI_VISITOR_HASH_KEY_PREVIOUS` to the current value, set a new `SI_VISITOR_HASH_KEY`,
  redeploy, and remove `SI_VISITOR_HASH_KEY_PREVIOUS` after the next daily quota reset (identifiers include the
  day, so the previous secret matters only for the day of the rotation). Replacing the secret without that
  step would let a visitor who already ran an audit today start one more (still within `DAILY_SCAN_LIMIT`).
- Preview and Production may use different secrets: their visitor counters are already kept apart by `SI_KEY_NAMESPACE`.

### Preview and Production in one database (`SI_KEY_NAMESPACE`)

Preview and Production normally use the same Upstash database. `SI_KEY_NAMESPACE` decides which of its keys a
deployment uses for **audit state**: saved reports, the brand-and-category cache pointers, audits in progress and
their locks, the per-brand "audit already running" lock, cached custom-category questions, search-credit
reservations (and the sweep of abandoned ones), and the daily and per-visitor audit slots.

| Environment | Setting | Effect |
|---|---|---|
| Vercel **Preview** | `SI_KEY_NAMESPACE=preview` (recommended value) | Audit state is stored under `si:preview:…`. A Preview test audit is never served to the live site, never joins or resumes a live audit, and does not use the live site's daily audit slots (Preview's daily and per-visitor audits are counted separately, against the Preview's own `DAILY_SCAN_LIMIT` and `PER_VISITOR_DAILY_LIMIT`) |
| Vercel **Production** | **leave it unset** | Audit state keeps exactly the key names the site has always used, so nothing moves. **Any non-empty value on Production is rejected**: audits cannot start, reports cannot be opened and no audit state is read or written until it is removed (the page says the storage setting is not valid; the value itself is never shown) |
| Local development | unset, or any valid namespace | Unset: the shared key names. Set: that namespace. Production's rule applies only when `VERCEL_ENV=production` |

A valid namespace is 1 to 24 lower-case letters, digits or hyphens, starting with a letter, and not a word the app
already uses in its key names (such as `report`, `cache`, `job`, `gemini` or `tavily`). An invalid value is treated the
same way as a Production misconfiguration: the deployment refuses to read or write audit state rather than falling back
to the shared keys.

What stays shared on purpose:

- **Gemini and Tavily quota counters** (requests today and this minute, the rate-limit cooldown, Tavily credits this
  month, the "quota used up" flags) are never namespaced. Both environments use the same API keys, so they really do
  share Google's per-minute and daily allowance and Tavily's monthly credits; a Preview audit counts against them and
  can be refused, or slowed, because of what the live site has used, and the other way round.
- **The database itself**: Preview traffic counts against the same Upstash free allowance (commands and storage).

Older report links on a Preview: a Preview with a namespace can still **open** a report saved before the namespace
was set (or saved by Production) when given its id. This is a read-only fallback for the report itself. It never
uses another environment's cache pointer, never reads or resumes another environment's audit, and never writes. The
live site (no namespace) has no such fallback and never reads a Preview report.

`/api/health` shows the setting under `keyNamespace`: the namespace in use, `none` (shared key names), or `invalid`
(with the reason, never the value). On a Preview deployment without a namespace it adds a warning note. These rules
are covered by automated tests against a local Redis; they have not yet been exercised on a real Vercel deployment.

Step-by-step deployment for a first-timer is in [DEPLOY.md](./DEPLOY.md).

---

## Which Gemini model, and why

V1 was planned around `gemini-3.8-flash`. The live site runs `gemini-3.5-flash-lite` instead,
for one reason: the free allowance.

| Model | Free requests per minute | Free requests per day | Audits per day (about 18 requests each) |
|---|---|---|---|
| Gemini 3.8 Flash | 5 | 20 | 1 at most, with nothing to spare for a retry |
| Gemini 3.5 Flash-Lite | 15 | 500 | far more than the site's own daily cap |

These numbers were read from the AI Studio rate-limit page of the Google project behind this
site on 14 November 2026. Limits belong to a project and Google changes them, so check your own
page before deploying a copy. The project has no billing account, and the first real audit
completed on it, which is the practical proof that the model is served on the free tier.

What this costs: Flash-Lite is a smaller model than 3.8 Flash. The visibility score describes
**the model named in the report and no other**. Every report shows the model name the API
itself reported, the name the site asked for, and a one-line note on why.

To use a different model, set `GEMINI_MODEL` together with that model's own `GEMINI_RPM` and
`GEMINI_RPD`. Nothing else changes.

---

## What was tested

"Simulated" means canned responses shaped like each API's documentation. It proves the engine's
logic, not that the live service behaves the same way.

### Proven live (14 and 15 November 2026)

- `next build` on Vercel passed on the first deployment of V1.0, and again for V1.1 on a
  Preview deployment built from a separate branch. The V1.1 build log has three warnings, all
  npm notices and none from this project's code. The V1.0 build shows the same number.
- `/api/health` returned `ok: true` on both: every key present, Redis reachable, the Lua
  scripts running, and the configured Gemini model available. (It does not call Tavily or
  YouTube. Those were proven by the audits themselves.)
- V1.0, one real audit (Cetaphil, skincare): start to finish in about a minute, 16 Gemini
  requests, 9 search credits, 14 pages of the brand's site, 4 YouTube videos and 32 comments,
  no warnings.
- V1.1, one real audit of the same brand on the Preview: about 75 seconds, 18 Gemini requests,
  9 search credits, no warnings. Every Gemini call was accepted in the first structured-output
  format. Two transient failures from Gemini (one "unavailable", one per-minute rate limit)
  were retried and recovered without failing the audit: the first live proof of those two paths.
- That run confirmed, on real output: the brand name's capitalisation, the read / about the
  brand / counted table, the two-list product-range check, "could not be assessed" for the
  sources Gemini relies on, the "potential tension, limited evidence" grading, hypotheses in
  the fix list, and the model line in the methodology.

### What the first live V1.1 run got wrong, and what was changed

- The luxury question was left out, but for the wrong stated reason: the model called it "out
  of range" because of how the brand is positioned, and the code accepted that under "kind of
  product". Price-tier questions are now decided by the price rule alone.
- Two recommendations stated a number of sources that disagreed with the count made in code.
  The model is no longer asked to count, and its counts are removed.
- A price claim ("affordable") was marked supported on a comparison ("slightly cheaper"). Price
  claims now need the price level in the quoted words.

These three corrections pass the simulated tests. Their own live run is the next audit on the Preview.

### Not yet proven live

- Patch 3 (two-source price rule, the four evidence classes, product-range states, single-audit
  wording). Tested with simulated services only. The product-relevance check in particular depends
  on the model filling in three new fields in the existing site-analysis request; if it does not,
  items are reported as uncertain, left out of the score and the confidence is lowered, with a warning.
- The three corrections listed just above.
- Patch 4 (independent-source rule for price tiers, expert collaboration vs endorsement vs
  recommendation, reading of format 2 reports). Tested with simulated services and with real
  saved reports of formats 2, 3 and 4; the live Cetaphil result under these rules has not been run.
- Patch 5 (best-for questions answered only by general suitability, availability questions answered
  by a location notice, a brand's own "dermatologist recommended" claim versus a named expert, source
  counts in recommendations, the corrected builder credit). Tested with the real quotes from the first
  V1.1 report and with simulated services; no live audit has run under these rules. Known limits: the
  rules are word lists, so a phrasing they do not know is left as the analysis judged it (for example a
  named expert organisation whose name contains no expert word is read as no expert reference and left
  out of the score, the safe direction). A denied recommendation ("doctors do not recommend this
  brand", "not recommended by dermatologists", "no dermatologist endorses it") is read as a denial and
  does not count as an answer, never as a recommendation; denials worded in ways the list does not know
  are not caught. Reports already saved are shown as they were and are not rewritten.
- Patch 6 (a brand's own statement is a claim, not independent evidence). For a question about
  effectiveness, suitability ("best for", "safe for"), clinical performance or what experts recommend, a
  quote from the brand's own website shows what the brand claims and does not independently establish it,
  so the item is at most "touched on" and is labelled "Touched on, brand claim" with a note saying so. This
  includes a named dermatologist or organisation quoted on the brand's page: patch 5 let that count as a
  clear answer, patch 6 does not (the name is still recognised and shown). Questions of fact (where
  products are sold, shipping, returns, ingredients) can still be answered clearly from the brand's own
  pages. The rule is a word list over the question, applied to the quote the existing site-analysis request
  already returned: no new request, no new service, and the content gap formula is unchanged. Trade-offs:
  an item on a claim question can score at best half a point of gap, so a brand cannot bring such an item to
  zero by publishing more of its own content, and the content gap score is higher than under patch 5 for the
  same pages (in the simulated audit used in the tests, from 58 to 75; in the latest real Cetaphil audit the
  one affected item would move the score from 65 to 70). Scores from before and after patch 6 are therefore
  not directly comparable. The labelling does not say the claim is false, only that this audit did not
  check it. Known limits: a question the word list does not recognise as a claim question keeps the verdict the
  analysis gave (for example "does it dry out my skin?"); and the rule does not look for independent
  evidence, it only stops the brand's own page from being counted as if it were. Reports saved before
  patch 6 are shown as they were, with the earlier-version notice.
- Whether content gap severity is stable from run to run. The two Cetaphil audits, about two
  hours apart on the same model, gave 55 and 78. The formula, the instruction for this step and
  the code that fetches the brand's pages were the same in both. The search returned different
  pages (5 of the 14 were the same), but that does not explain the change: for at least one
  question, the page and the sentence that earned "partly answered" in the first run were read
  again in the second, which still came back "not addressed". All seven counted shopper
  questions came back that way in the second run. A saved report cannot show whether the model
  judged them so or left them out of its answer (both versions count a missing verdict as "not
  addressed"), nor whether what V1.1 changed elsewhere in the same request played a part (one
  task reworded, one added). Three things were changed in response. None touches the formula
  or adds a request: the instruction now names every checklist item, the report flags any item
  for which no verdict came back, and the runtime log records how many verdicts were asked for
  and how many were returned (counts and item ids only).
- Failure paths other than the two above: an exhausted daily quota, YouTube being down.
  These are covered by simulation only.

### Automated checks

| Area | How it was checked | Real or simulated |
|---|---|---|
| Scoring formulas, confidence levels, insufficient-data states | 17 unit tests | Real code, no services needed |
| Atomic limits: simultaneous visitors, rollback, credit return, overcharge, stale sweep | 9 tests running the project's Lua scripts | **Real Redis server**, through a local stand-in for Upstash's HTTP layer |
| A whole audit start to finish, including failures (format rejected, rate limit, missing answer, YouTube down, comments disabled, Tavily quota hit), caching, duplicates, limits, key redaction in logs, and model answers that overclaim on purpose | 12 tests | Real Redis; Gemini, Tavily and YouTube **simulated** |
| The four API routes as HTTP handlers | 6 tests | Real handlers, real Redis, simulated APIs |
| Evidence rules: price-tier relevance in every category, quotes about the brand, brand capitalisation, graded patterns, wording that overclaims | 12 tests | Real code, no services needed |
| Patch 3: two independent price sources and registrable domains, the four evidence classes (including a different-product quote), items left out of the score, the three product-range states | 19 + 5 tests | Real code, no services needed |
| Patch 4: independence of price sources (press releases, parent-company material, brand site plus one independent source), expert collaboration vs endorsement vs recommendation | 13 tests | Real code, no services needed |
| Patch 5: the cleanser, availability and dermatologist cases with the real quotes, source counts (unique sources versus excerpts), the builder credit spelling | 19 tests (including denied recommendations), plus a footer check on every rendered page | Real code, no services needed |
| Patch 6: the brand-claim rule for the effectiveness, suitability, clinical and expert cases, questions of fact unaffected, earlier rules unchanged, scoring formula unchanged, no network in the rule | 15 tests (8 of them fail if the rule is switched off) | Real code, no services needed |
| Brand identity: COS against COSRX, Cos De Baha, cos-IQ and cosgramusa.com; the original COS/Skincare failure replayed; stop, refund and no-resume behaviour; recognised and unrecognised-with-domain paths; genuine zero versus non-recognition; confidence; competitor labelling; unrelated evidence kept out of recommendations; form confirmation rules | 22 tests (the key ones fail if the rules are removed) | Real Redis; Gemini, Tavily and YouTube **simulated**, with invented reconstructions of the failing pages |
| Mixed-brand evidence: the real Lemon8 title and 139-character excerpt, "COS to COSRX" and other mixed titles, ordinary COS pages and ordinary words ("cost") unaffected, longer names unaffected, the reader's "mixed" answer, YouTube videos and comments, competitor sentiment, one-item-moved control runs with scores unchanged | 15 tests (each of the five rules fails a test when switched off) | Real Redis; Gemini, Tavily and YouTube **simulated**; the Lemon8 text is copied from the saved COS report |
| Evidence-quality rules (format 9): look-alikes caught and ordinary text clear across 12 short brands and 3 longer controls, wording modelled on the COS audit, title and snippet judged separately, matched context (offsets, accents, ligatures, long text), the durability claim kind with the clause-level policy guard, format 9 cache keys, pipeline and UI checks | about 500 tests | Real code and real Redis; Gemini, Tavily and YouTube **simulated**; all text invented |
| Visitor identifier and privacy: HMAC against an independent computation, missing and invalid secrets (named, never echoed), refusal to start without a secret while saved reports still open, rotation keeping the day's allowance, the V1.0 identifier no longer created, counted or stored, nothing written under earlier identifiers, no secret, IP or identifier in responses, the health check or logs, retention of every key holding the identifier, the 30-day "Other" questions cache (expiry, contents, reuse does not extend it), Preview namespacing | 17 tests (the rotation and fail-closed ones fail if those safeguards are removed) | Real Redis; Gemini, Tavily and YouTube **simulated** |
| Gemini output validation on zod 4: 200,000 malformed list entries, valid entries among malformed ones, parsing stops at the item cap, non-arrays become empty, text caps | 5 tests (3 fail if the item cap is removed) | Real code, no services needed |
| Saved reports across format changes: real format 2, 3, 4, 5 and 6 reports open and the API returns exactly what was saved; nothing missing is invented; format 1 is not read; old cached reports are not reused | 10 tests | Real Redis, real route handler |
| TypeScript, engine and API routes | Strict compile, zero errors | Real compiler |
| TypeScript, pages and components | Strict compile with stand-in typings for React, Next.js and Recharts | Partial locally; the real check is the Vercel build |
| Every page renders: the example, an all-"insufficient data" report, a report produced by the engine in the tests, and real saved reports of formats 2 to 6, and a report for a brand that was not recognised | Server-rendered to HTML and screenshotted at desktop and phone widths | Stand-ins for Next.js and Recharts |

To run the tests yourself (optional, needs Node.js and a local Redis server on port 6399):
`npm install`, then `npm test`.

---

## Known limitations

- Scores are estimates from a sample of public information at one moment. They are not a census.
- Each question is put to Gemini once. AI answers vary between runs.
- One Gemini model, through the API, without web search. Not the Gemini app, not other assistants.
- Reddit content comes only from threads a web search service surfaced. Reddit, Instagram and
  TikTok are never accessed directly.
- YouTube comments are a small sample of top comments on a few videos.
- The content gap is judged from pages a search surfaced, not a full crawl of the brand's site.
- Sponsorship is flagged only where disclosed. Undisclosed sponsorship cannot be detected.
- A complaint theme shows that some customers reported something. It does not show how common
  that is, and it is not evidence of a safety or quality problem.
- No sales, conversion, loyalty or trust data is measured. Implications and expected results
  are hypotheses.
- Two sources are independent only if they are on different registrable domains: `brand.com`,
  `shop.brand.com` and `www.brand.com` are one, and so is any other domain the audit found to belong to
  the brand. The rule is plain string handling with a short built-in list of common endings such as
  `co.uk` and of shared hosts such as `blogspot.com`; it is not a full public-suffix list.
- **What counts as an independent price source, and what this rule cannot know.** The brand's own
  site may be one source. Any other source must not be the brand's, and must not be company
  material. A source is set aside as company material when: it is on a press-release wire service
  (`prnewswire.com`, `businesswire.com` and similar); its address is under a press or newsroom path,
  or under a news path with an announcement headline ("... Unveils ...", "... Launches ..."); or the
  brand's own pages name that company as owner, publisher or copyright holder ("(c) Galderma", "a
  brand of ..."). The rule is plain string checks: no lookup, no search, no extra request, no package.
  It **cannot** discover a parent company or subsidiary the brand's pages do not name, and it cannot
  recognise an advertorial or sponsored article that looks like an ordinary one. Such a source is
  treated as independent. In the other direction, a genuine news article with an announcement-style
  headline under a news path is set aside, so the price position stays unestablished (the safe
  direction). Set-aside sources are listed in the report with the reason.
- A question is left out on price only when two websites state the brand's price tier in words,
  at least one of them independent of the brand. With one source, a budget brand is still counted on the "luxury" question and the
  report says the tier is insufficiently supported. This audit does not retrieve prices or retailer
  listings, so it cannot confirm a price tier from numbers.
- Scores are single-audit estimates. Running the same audit again can give different scores,
  because the sources found and the model's reading of them change. No margin is given: the
  variation has not been measured well enough to state one.
- The audit cannot see which sources Gemini draws on. It can only count where the brand is discussed.
- The wording screen is a list of words and phrases. It removes the overclaims it recognises and
  misses those it does not. It is not comprehensive detection of unsupported causal claims,
  which is why every report states these limits and shows the evidence beside each interpretation.
- The product-range check compares two lists of different kinds: product types in Gemini's own
  words, and line names found on a sample of the brand's pages. It can show that Gemini named
  one product or several. It cannot show that every line on the site is recognised.
- Competitor sentiment comes from one search per competitor. Competitor content coverage is not measured.
- The per-visitor limit uses the IP address, so people sharing a network share one allowance.
- The visitor identifier is pseudonymous, not anonymous: whoever holds `SI_VISITOR_HASH_KEY` can test whether it matches a
  given IP address and day. It is kept for up to 45 days in the audit's credit reservation record, linked to that audit.
  Stored data expires on schedule; there is no self-service deletion.
- The request speed bump lives in server memory. A determined script could still use up the
  free Redis command allowance; the result would be a pause until the monthly reset, never a charge.
- **Identity checks are heuristics.** The look-alike and domain rules are plain string checks with a short
  built-in word list; they can wrongly reject a brand whose real site uses an unusual name, and they
  will not recognise every look-alike (for example lowercase "cos rx" is left to the evidence
  labeller, and a mixed page is only caught by the model's own answer when the title and excerpt do not
  show it). The mixed-brand string rule uses a short list of ordinary words, so an unusual ordinary word
  that begins with a short brand name and has a capital or digit after it could wrongly set a page aside
  (it removes that one item from the evidence, which can move a sentiment figure slightly; the formulas themselves are unchanged). Mixedness that appears only deep in a page's full text
  is not seen, because only the title and excerpt are checked. Whether a result is about the same business
  is a model judgement. Gemini not recognising
  a brand can be a false negative, in which case the report says the brand was identified only from its
  website address.
- An audit stopped for identity still keeps its daily and visitor slot when the one website-check search
  was paid for. That is the existing quota policy, not a new rule.
- Reports saved before format 7 open as they were saved and say they predate the identity check.
- **Report format 9.** New reports are saved as format 9 under their own cache keys (`si:report:v9:`, `si:cache:v9:`), so
  a repeat audit after these rules run again instead of being handed a format 8 report. Format 8 and earlier
  reports are not migrated, rewritten or deleted; they open as saved until they expire. Preview and Production
  share one Redis, so the first request for a brand on a format 9 Preview spends a fresh audit.
- **Report format 10.** The company-profile "ID:" fix changes which evidence is counted, so new reports are saved as
  format 10 under `si:report:v10:` and `si:cache:v10:`. A cached format 9 report (for example the Nov 23 COS one) is
  not handed to a repeat audit; it stays openable by its link, unchanged, until it expires. The report shape is the
  same as format 9, and nothing is migrated, rewritten or deleted.
- **Report format 11 (V1.2 M3).** The range-exclusion rule above (an explicit statement on the brand's own site),
  "complaint as fact" excerpts taken only from the matching complaint theme, and "drugstores" read as budget wording
  change which questions and excerpts count, so new reports are saved as format 11 under `si:report:v11:` and
  `si:cache:v11:`, and a cached format 10 report is not handed to a repeat audit. Format 11 adds optional fields: the
  exclusion quote, a mark on counted questions whose "out of range" verdict was not used, and the **audit notice**
  near the top of the report. The notice keeps four things apart: research steps that failed or were unavailable
  (including the Gemini request limit and questions with no usable answer; a valid answer that simply does not name
  the brand is never listed), optional sources skipped for a reason that is not a failure (YouTube without a key),
  reduced or minimal research depth with what it actually changed (never called a failure), and informational notes
  (the standard question set). Identity problems are shown only by the identity banner. Formats 2 to 10 open as
  saved; when their "What was missing" list is not empty they show one generic line instead of the notice. Nothing is
  migrated, rewritten or deleted. If V1.2 were rolled back to V1.1, links to format 11 reports would not open there
  until a roll-forward or until they expire.
- **Known limits of the format 9 rules.** A real different business whose name is exactly an allow-listed code
  ("COS SS") is no longer caught; a genuine one-letter name ("COS X") is no longer caught; sub-brand lines such
  as "Nike SB" or "Zara TRF" are still treated as look-alikes (not on the list); "COS DE <word>" and "COS ID" are
  still flagged (`de` and `id` stay off the list, and the name-particle rule runs first). One exception, for any brand: a company-profile field
  label such as "# COS ID: IrthV3LEdVhE" (seen on the live format 9 COS audit, Nov 23) is not a different name. It
  applies only when the name opens the field (leading spaces and a "#" heading marker allowed), "ID" follows it, and
  then a colon and one code-like value with letters and at least one digit. "COS ID" anywhere else, "COS ID" without a
  colon, "Nike ID: design your own shoes" and "COS IQ:" are still flagged. Remaining limitation: a genuinely different
  business named "<brand> ID" written at the very start of a field with a colon and a code after it would be missed. A short name written with a final dot ("e.l.f.") is not examined for spaced or hyphenated look-alikes, only for run-together forms such as "ELFRX"; this is how it behaved before, and a test pins it so any future change shows up. Durability is judged by a
  word list over the question: "How long does the event last?" is read as durability (a note on a fact, not a
  wrong score), "Do the zippers break easily?" is not recognised, and one clause that is both a policy question and
  a durability question ("What is the warranty on durability?") is read as the policy. Compound questions are
  split at commas and at "and, but, plus, also, while, though". A repair question about a
  product ("Does retinol repair the skin?") stays an effectiveness claim only because a lower-case product word is
  not taken for a brand name; a single capitalised word ("Does Retinol repair…") would be read as a brand acting
  on a policy.
- Usage is small by design: a couple of new audits a day. This is a portfolio tool on free quotas.

## Roadmap (not in V1)

Instagram via Meta Business Discovery, TikTok Research API, bring-your-own-key for ChatGPT,
Claude and Perplexity, shareable report links, category leaderboards, history over time.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Recharts · Gemini API · Tavily API ·
YouTube Data API · Upstash Redis · Vercel Hobby
