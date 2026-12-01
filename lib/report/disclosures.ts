// Fixed wording shown in reports. Plain constants (no server-only code) so pages, components and the report builder
// can all import the same text.

/**
 * Market disclosure (V1.2 M2, E8). Audits do not specify a country or market: the eight shopper questions are put to
 * Gemini without one, so the model answers from its own default frame. Shown beside the visibility score, in the
 * "What Gemini says" section and in the report's limitations. It describes the method only; scoring is unchanged.
 */
export const MARKET_DISCLOSURE =
  "No market was specified for this audit. AI-generated responses may therefore reflect the models' default market assumptions.";
