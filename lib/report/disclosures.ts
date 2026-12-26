// Fixed wording shown in reports. Plain constants (no server-only code) so pages, components and the report builder
// can all import the same text.

/**
 * Market disclosure (V1.2 M2, E8). Audits do not specify a country or market: the eight shopper questions are put to
 * Gemini without one, so the model answers from its own default frame. Shown beside the visibility score, in the
 * "What Gemini says" section and in the report's limitations. It describes the method only; scoring is unchanged.
 */
export const MARKET_DISCLOSURE =
  "No market was specified for this audit. AI-generated responses may therefore reflect the models' default market assumptions.";

/**
 * Run-to-run variance (V1.2 M3, approved wording "Option 2"). The same text appears on the score cards and at the top of
 * Sources and methodology. It states no measured range: repeatability has not been measured on fixed code.
 */
export const VARIANCE_DISCLOSURE =
  "Each score is an estimate from a single audit. Each audit retrieves its own sample of web pages and receives fresh AI-generated answers, so the evidence behind a score can differ from one run to the next. Content gap can be especially sensitive, because it depends on which of the brand's pages a search happens to return. A difference between two audits, even a large one, does not on its own show that the brand has changed.";
