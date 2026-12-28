// Shared data shapes. Safe to import from both server and browser code (types only).

export type CategoryId =
  | 'skincare'
  | 'fashion'
  | 'homeware'
  | 'cookware'
  | 'beverages'
  | 'agencies'
  | 'other';

export type Tier = 'full' | 'reduced' | 'minimal';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

// ---------- Metrics ----------

export interface ScoredMetric {
  status: 'scored';
  score: number;
  confidence: ConfidenceLevel;
  confidenceReason: string;
}
export interface InsufficientMetric {
  status: 'insufficient';
  reason: string;
}
export interface NotMeasuredMetric {
  status: 'not_measured';
  reason: string;
}
/**
 * The audit could not establish that the brand was recognised in the selected category, so a number
 * would not mean what it appears to mean. This is NOT a zero: a genuine zero is a scored metric
 * for a brand that was recognised and never named.
 */
export interface NotRecognisedMetric {
  status: 'not_recognised';
  reason: string;
}
export type Metric = ScoredMetric | InsufficientMetric | NotRecognisedMetric;
export type MetricOrSkipped = Metric | NotMeasuredMetric;

// ---------- Gemini answers ----------

/** Format 12: where in the shopping journey a brand-specific question sits. */
export type QuestionMoment = 'discovery' | 'comparison' | 'ready_to_buy';

export interface CategoryQuestion {
  id: string;
  intent: string;
  text: string;
  /** Format 12. Generic (from the category bank) or brand-specific (built from the brand's profile). */
  kind?: 'generic' | 'brand_specific';
  /** Format 12. Why this question was chosen, in plain words. */
  reason?: string;
  /** Format 12. bank: the category bank; profile: proposed in Gemini's profile answer; template: built from the profile. */
  origin?: 'bank' | 'profile' | 'template' | 'generated';
  moment?: QuestionMoment;
}

export interface AnswerRecommendation {
  brand: string;
  why: string;
}
export interface AnswerMention {
  brand: string;
  stance: 'neutral' | 'cautioned';
}
export interface GeminiAnswer {
  /** Evidence id: G1..G8 for category questions, GS for the signature-claim question. */
  id: string;
  questionId: string;
  question: string;
  intent: string;
  status: 'answered' | 'failed';
  failureReason?: string;
  answer?: string;
  recommendations?: AnswerRecommendation[];
  alsoMentioned?: AnswerMention[];
  model?: string;
  askedAt?: string;
  /** Format 12. Copied from the question. */
  kind?: 'generic' | 'brand_specific';
  /** Format 12. Why the question was asked, copied from the question plan. */
  reason?: string;
}

export type Placement =
  | { kind: 'recommended'; position: number }
  | { kind: 'mentioned' }
  | { kind: 'cautioned' }
  | { kind: 'absent' };

export interface VisibilityRow {
  answerId: string;
  questionId: string;
  question: string;
  intent: string;
  state: 'counted' | 'excluded' | 'no_answer';
  placement?: Placement;
  credit?: number;
  topBrands: string[];
  why?: string;
  exclusionReason?: string;
  failureReason?: string;
  /**
   * Format 11. Gemini judged the question outside the brand's range, but the brand's own site does not state that it
   * does not offer that kind of product, so the question is counted.
   */
  rangeVerdictNotUsed?: true;
}

export interface VisibilityDetail {
  planned: number;
  answered: number;
  failed: number;
  excluded: number;
  counted: number;
  creditSum: number;
  appearances: number;
  averagePosition: number | null;
  rows: VisibilityRow[];
  /** Format 11. How many "out of range" verdicts were not used because no explicit statement on the brand's site backed them. */
  rangeVerdictsNotUsed?: number;
}

export interface BrandProfile {
  recognized: boolean;
  description: string;
  knownFor: string[];
  products: string[];
  pricePositioning: string;
  officialDomain: string;
  strengths: string[];
  criticisms: string[];
  claims: { text: string; type: string; polarity: 'positive' | 'negative' | 'neutral' }[];
  model?: string;
  // Format 12: what the brand-specific steps read. All from the same profile request; none is a fact the audit checked.
  tier?: PriceTierName;
  heroProducts?: string[];
  buyers?: string;
  channels?: string[];
  parentCompany?: string;
  sisterBrands?: string[];
  homeMarket?: string;
  buyingSituations?: string[];
  directRivals?: RivalHint[];
  proposedQuestions?: { text: string; moment: QuestionMoment; why?: string }[];
}

/** Format 12. The tier names of the fix brief; older profiles said budget and mid. */
export type PriceTierName = 'mass' | 'masstige' | 'premium' | 'luxury' | 'unknown';

export interface RivalHint {
  name: string;
  tier: PriceTierName;
  parent: string;
  heroProducts: string[];
}

// ---------- Evidence ----------

export type EvidenceKind =
  | 'discussion'
  | 'review'
  | 'youtube_video'
  | 'youtube_comment'
  | 'site_page'
  | 'claim_source'
  | 'competitor_source'
  /** Format 12: a page found by the "best of" list search for the brand's hero product. */
  | 'list_source';

export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  url: string;
  domain: string;
  title: string;
  text: string;
  /** The thread, page or video this item belongs to (for a comment: its video). */
  sourceUrl: string;
  /** Sponsorship or affiliate disclosure signals found in the source, if any. */
  sponsored?: string[];
  channel?: string;
  likeCount?: number;
  competitor?: string;
}

export type Voice = 'customer' | 'creator' | 'publication' | 'brand' | 'unclear';
export type Sentiment = 'positive' | 'mixed' | 'negative' | 'neutral';

export interface EvidenceLabel {
  id: string;
  relevant: boolean;
  voice: Voice;
  sentiment: Sentiment;
  /**
   * Whether the item is about the business the audit is about, not another business with a similar name.
   * Only ever recorded as false (an item shown to be about something else); absent means "not in question".
   */
  sameBusiness?: boolean;
  /** Set with sameBusiness false when the item was judged to discuss both this brand and a look-alike, not only the other. */
  mixedBrand?: true;
}

/** What a theme is about: one named product, the brand in general, or not clear from the evidence. */
export type ThemeScope = 'product' | 'brand' | 'unclear';

export interface Theme {
  label: string;
  summary: string;
  evidenceIds: string[];
  quote?: { evidenceId: string; text: string };
  /** Individual excerpts or comments that show the theme. */
  itemCount: number;
  /** Distinct threads, pages or videos those items come from. */
  sourceCount: number;
  scope: ThemeScope;
  /** The product concerned, kept only when its name appears in the cited evidence. */
  product?: string;
}
export interface Concern {
  id: string;
  label: string;
  evidenceIds: string[];
}
export interface AdvocacyNote {
  evidenceId: string;
  note: string;
}

export interface SentimentCounts {
  positive: number;
  mixed: number;
  negative: number;
}

export type CountedVoice = 'customer' | 'creator' | 'publication' | 'unclear';

/** Counts per kind of audience material: thread excerpts, review pages, videos, individual comments. */
export interface SampleCounts {
  discussions: number;
  reviews: number;
  videos: number;
  comments: number;
}

export interface PerceptionDetail {
  itemsRetrieved: number;
  itemsLabeled: number;
  /** Unweighted item counts. */
  raw: SentimentCounts & {
    counted: number;
    neutral: number;
    irrelevant: number;
    brandCreated: number;
  };
  /** Weighted counts used in the score (customer 1.0; creator, publication, unclear 0.5). */
  weighted: SentimentCounts & { total: number };
  /** Distinct threads, pages and videos among counted items. */
  uniqueSources: number;
  /** Distinct threads, pages and videos among every item that is about the brand, counted or not. */
  sourcesAboutBrand: number;
  uniqueDomains: string[];
  /** Voices present among counted items. */
  sourceTypes: CountedVoice[];
  byVoice: Record<CountedVoice, number>;
  /** Same formula on one voice only; null when that voice has fewer than 5 counted items. */
  voiceScores: { customer: number | null; creator: number | null; publication: number | null };
  /**
   * Format 13. The counted opinions behind each voice score, by evidence id, so a gap between two voices can cite them
   * (the summary page and the voice-gap fix, Adyasha Chakra, 26 Dec 2026). Absent in older reports.
   */
  voiceIds?: { customer: string[]; creator: string[]; publication: string[] };
  sponsoredItems: { evidenceId: string; signals: string[] }[];
  /** The path from material read to opinions counted, by kind of material. */
  sample: { read: SampleCounts; aboutBrand: SampleCounts; counted: SampleCounts };
}

export interface PerceptionSection {
  metric: Metric;
  detail: PerceptionDetail;
  praise: Theme[];
  complaints: Theme[];
  concerns: Concern[];
  advocacy: AdvocacyNote[];
  /** AI-written note on creator vs customer differences; empty when it cannot be told. */
  creatorVsCustomer: string;
  themesNote?: string;
}

// ---------- Brand site and content gap ----------

export type CoverageLevel = 'clear' | 'partial' | 'none';

export interface SitePage {
  id: string;
  url: string;
  title: string;
  text: string;
  section: string;
}

/** Why a model's "out of range" verdict was not used (lib/evidence/range-exclusion.ts). */
export type RangeExclusionRejection =
  | 'not_explicit'
  | 'no_quote'
  | 'page_unknown'
  | 'page_off_domain'
  | 'quote_too_short'
  | 'quote_not_found'
  | 'term_not_in_quote'
  | 'term_not_in_question'
  | 'not_a_statement_of_absence'
  | 'hedged'
  | 'absence_reason';

export interface QuoteRef {
  pageId: string;
  url: string;
  quote: string;
}
export interface ProductLine {
  name: string;
  ref: QuoteRef;
}
export interface PositioningStatement {
  statement: string;
  ref: QuoteRef;
}

export interface ChecklistItem {
  id: string;
  /** site_question (format 12): a question a brand's own site should answer, from the category's list. */
  source: 'category_question' | 'customer_concern' | 'site_question';
  text: string;
  level: CoverageLevel;
  url?: string;
  quote?: string;
  /** True when the model's label could not be verified against the page and was lowered one level. */
  downgraded?: boolean;
  /** True when the analysis returned no verdict for this item. It is still counted as "not addressed". */
  unanswered?: boolean;
  /** For category questions: did Gemini name the audited brand when answering it? */
  geminiNamedBrand?: boolean | null;
  /**
   * How the evidence on the page relates to the question. Absent in reports saved before the
   * relevance check; those are read by `level` alone. Only direct, brand-wide and indirect
   * evidence keeps a level above "none".
   */
  relevance?: EvidenceRelevance;
  /** For a different product: the kind of product the page evidence was about. */
  evidenceAbout?: string;
  /** Why the evidence was not accepted, in plain words. */
  relevanceNote?: string;
  /** For a question about what experts recommend: what the quoted evidence shows about the experts. */
  expertEvidence?: ExpertEvidence;
  /**
   * For a question about effectiveness, suitability, clinical performance or what experts recommend: the
   * quoted words are the brand's own statement. They show what the brand claims and do not independently
   * establish it, so the item is at most "touched on" and is shown as "Touched on, brand claim".
   */
  brandClaim?: boolean;
}

/** direct: the same product. brand_wide: a fact about the whole brand. indirect: related but incomplete. */
export type EvidenceRelevance = 'direct' | 'brand_wide' | 'indirect' | 'different_product' | 'uncertain';
/** What a reader is shown for a checklist item. */
/**
 * What a quote shows about experts: a named expert or organisation recommends or endorses the brand,
 * experts only worked with it, or the brand's own page claims experts recommend it without naming
 * anyone (brand_claim, shown as the brand's claim and never as an independently verified endorsement).
 * negated: the words deny it ("doctors do not recommend this brand"); never read as a recommendation.
 */
export type ExpertEvidence = 'recommendation' | 'endorsement' | 'collaboration' | 'brand_claim' | 'negated';
export type EvidenceClass = 'clear' | 'touched_on' | 'not_addressed' | 'uncertain';

export type PriceTier = 'budget' | 'premium';

/** The brand's price position, kept only when a retrieved source says it in words. */
export interface PricePosition {
  tier: PriceTier;
  origin: 'brand_site' | 'independent_source';
  evidenceId: string;
  url: string;
  domain: string;
  quote: string;
}

export interface ExcludedQuestion {
  questionId: string;
  question: string;
  /**
   * product_range: the brand's own site states that it does not offer that kind of product (format 11; earlier
   * formats accepted the model's verdict). price_tier: the question is about a price tier the brand is not in.
   */
  kind: 'product_range' | 'price_tier';
  reason: string;
  sourceUrl?: string;
  /** Format 11, product_range only: the brand's own words, quoted from the page at sourceUrl. */
  quote?: string;
  /** For a price tier: each independent source behind it (at least two). */
  sources?: { domain: string; url: string; quote: string }[];
}

/**
 * How well the brand's price tier is supported. A question is left out on price only when
 * two independent domains state the same tier ("established").
 */
export interface PriceSupport {
  /**
   * established: two sources agree and at least one is genuinely independent of the brand.
   * insufficient: fewer than two usable sources.
   * not_independent: sources were found but none is independent of the brand (press releases and
   * company material are set aside), so the position cannot be established.
   * conflicting: usable sources name different tiers. none: nothing found.
   */
  status: 'established' | 'insufficient' | 'not_independent' | 'conflicting' | 'none';
  tier: PriceTier | null;
  /** The sources that counted: at most one per site, the brand's own site at most once. */
  sources: PricePosition[];
  /** Sources found but not counted as independent evidence (press releases, company material), with the reason. */
  setAside?: { domain: string; url: string; quote: string; tier: PriceTier; reason: string }[];
}

/** What was found about the brand's product range on the pages read. Never an inventory of the full range. */
export interface ProductRangeAssessment {
  status: 'identified' | 'partial' | 'not_assessed';
  pagesRead: number;
  /** Product lines found on the pages, each confirmed by a quote from a page. */
  linesIdentified: number;
  /** Product lines the analysis proposed that could not be confirmed on a page (not shown). */
  unverified: number;
  /** Always states that this is not a verified inventory of the complete range. */
  note: string;
}

export interface ContentGapDetail {
  domain: string | null;
  pagesRead: number;
  sections: string[];
  checklist: ChecklistItem[];
  excluded: ExcludedQuestion[];
  productLines: ProductLine[];
  positioning: PositioningStatement[];
  signatureClaim: { claim: string; ref: QuoteRef } | null;
  /** Null unless two independent sources state the brand's price position in words. */
  pricePosition: PricePosition | null;
  /** How well the price position is supported. Absent in reports saved before version 4. */
  priceSupport?: PriceSupport;
  /** Absent in reports saved before version 4. */
  productRange?: ProductRangeAssessment;
  points: number;
}

export interface ContentGapSection {
  metric: Metric;
  detail: ContentGapDetail;
}

// ---------- Claims ----------

export type ClaimVerdict = 'supported' | 'contradicted' | 'unverified';

export interface ClaimCheck {
  id: string;
  text: string;
  type: string;
  polarity: 'positive' | 'negative' | 'neutral';
  /** Where Gemini said it: an answer id (G1..) or GP for its brand description. */
  origin: string;
  verdict: ClaimVerdict;
  evidenceId?: string;
  url?: string;
  quote?: string;
  note?: string;
}

// ---------- Competitors ----------

export interface CompetitorRow {
  name: string;
  isAuditedBrand: boolean;
  visibility: Metric;
  appearances: number;
  sentiment: MetricOrSkipped;
  sentimentSample: number;
  contentCoverage: NotMeasuredMetric;
  /** Format 12. Direct: same tier and hero products. Indirect: named by Gemini for the brand-specific questions. */
  relation?: 'direct' | 'indirect';
  /** Format 12. One line on why this rival was chosen. */
  reason?: string;
}

export interface CompetitorSection {
  rows: CompetitorRow[];
  note: string;
  /**
   * "recommended_brands": the audited brand was not identified, so these are only the brands Gemini
   * recommended, not verified competitors. Absent in reports saved before format 7 (read as "competitors").
   */
  kind?: 'competitors' | 'recommended_brands';
  /** Format 12. Brands under the same parent company: flagged, never treated as rivals. */
  sisterBrands?: string[];
  parentCompany?: string;
  /** Format 12. Brands Gemini named that were not chosen, with the reason. */
  notChosen?: { name: string; reason: string }[];
  /**
   * Format 13. "review_pages": every sentiment score in this section, the audited brand's included, comes from the
   * same kind of source (one open-web review search per brand, the same words and sites left out), so the scores
   * compare. Absent before format 13: the audited brand's row held its full perception score, which also reads
   * YouTube and discussions, so liking is not ranked across brands (Adyasha Chakra, 26 Dec 2026).
   */
  sentimentBasis?: 'review_pages';
}

// ---------- Synthesis ----------

export interface Disagreement {
  title: string;
  kind: 'disagreement' | 'opportunity' | 'risk';
  audienceSays: string;
  geminiSays: string;
  implication: string;
  audienceEvidenceIds: string[];
  geminiEvidenceIds: string[];
  /** Distinct audience sources behind the "people say" side. */
  audienceSourceCount: number;
}

export interface DisconnectSection {
  status: 'assessed' | 'cannot_assess';
  reason?: string;
  direction?: 'ai_under' | 'ai_over' | 'aligned';
  gap?: number;
  headline?: string;
  disagreements: Disagreement[];
  note?: string;
}

export type CheckStatus = 'observed' | 'not_observed' | 'cannot_assess';

export interface InsightEvidence {
  id: string;
  label: string;
  url?: string;
  quote?: string;
}

export interface BetweenLinesCheck {
  id: string;
  title: string;
  status: CheckStatus;
  /** "computed" = decided by code from counts and positions; "ai_interpretation" = Gemini's reading of verified evidence. */
  basis: 'computed' | 'ai_interpretation';
  /** For an observed pattern: "tentative" when it rests on thin evidence and must not be read as established. */
  strength?: 'established' | 'tentative';
  /** The wording shown for the status, set where "Observed" would overstate the evidence. */
  statusLabel?: string;
  observed?: string;
  evidence: InsightEvidence[];
  whyItMatters?: string;
  implication?: string;
  reason?: string;
}

export interface FixItem {
  action: string;
  why: string;
  priority: number;
  effort: 'Low' | 'Medium' | 'High';
  /** A hypothesis about what might change. Never a measured or promised outcome. */
  expectedImpact: string;
  evidenceIds: string[];
  /** How much evidence the recommendation rests on, counted in code. */
  evidenceBase: string;
  // Format 12: the fields a strategist's plan states for each fix.
  /** Which headline finding it answers. */
  finding?: 'AI visibility' | 'Perception' | 'Content gap' | 'Competitors';
  /** Which page or channel to change. */
  where?: string;
  /** What to track. */
  metric?: string;
  /** How the next audit would check it. */
  nextAuditCheck?: string;
}

/** Format 12. Why Gemini may not name the brand: hypotheses, each resting on evidence from this audit. */
export interface VisibilityDiagnosis {
  reasons: { id: 'best_of_lists' | 'site_answers' | 'few_reviews' | 'question_fit'; text: string; evidenceIds: string[] }[];
  /** The "best of" list search: the query, how many list pages were read, and how many named the brand. */
  listCheck?: { query: string; pages: number; naming: number };
}

/** Format 12. How the 8 questions were chosen, and what was not asked. */
export interface QuestionPlanSection {
  notAsked: { text: string; reason: string }[];
  rejected: { text: string; reason: string }[];
  /** The market the audit assumes ("US English"). */
  market: string;
}

// ---------- Methodology ----------

export interface SearchLogEntry {
  purpose: string;
  query: string;
  scope: string;
  results: number;
  kept: number;
  credits: number;
  ok: boolean;
  note?: string;
}

export interface Methodology {
  auditedAt: string;
  /** The model name the Gemini API reported in its responses. */
  model: string;
  /** The model name this site is configured to request. */
  modelConfigured: string;
  /** Why this model is used, built from the site's own configured limits. */
  modelNote: string;
  questionBankVersion: string;
  tier: Tier;
  questions: { planned: number; answered: number; failed: number; excluded: number; counted: number };
  searches: SearchLogEntry[];
  tavilyCreditsUsed: number;
  /**
   * Format 8 and later: Gemini requests this app actually sent (or tried to send), counted before each request.
   * Earlier formats counted one per logical call and could miss format-negotiation retries.
   */
  geminiRequests: number;
  /** Format 8 and later: how those requests ended. Missing for older reports and for audits started before it existed. */
  geminiRequestOutcomes?: Partial<Record<'ok' | 'unusable' | 'blocked' | 'http_400' | 'http_429' | 'http_5xx' | 'http_other' | 'timeout' | 'network' | 'interrupted', number>>;
  youtube: { status: 'ok' | 'partial' | 'unavailable' | 'skipped'; videos: number; comments: number; note?: string };
  sitePages: number;
  unavailable: string[];
  limitations: string[];
}

export type OverallConfidence =
  | { status: 'stated'; level: ConfidenceLevel; limitedBy: string }
  | { status: 'not_stated'; reason: string };

// ---------- Brand identity ----------

/**
 * How the audit established who the brand is in the selected category.
 *   recognised        Gemini recognised the brand in this category
 *   domain_verified   Gemini did not, but a web domain that strictly matches the name was found
 *   unchecked         Gemini's description could not be retrieved, so identity was not checked
 */
export type IdentityStatus = 'recognised' | 'domain_verified' | 'unchecked';

/**
 * The short stretch of text around the look-alike name that made an item "mixed", so a reader can see why it was set
 * aside. `text` is at most 160 characters in the original capitalisation and accents; `markFrom`/`markTo` index it.
 * Report format 9 onwards; older reports have none, and the page shows nothing extra for them.
 */
export interface MatchedContext {
  text: string;
  markFrom: number;
  markTo: number;
  field: 'title' | 'snippet' | 'description' | 'page text' | 'comment';
  /** Which look-alike signal fired: a short capitalised word after the name, a name particle, a hyphen after or before, letters written straight on. */
  rule: 'follower' | 'particle' | 'joined' | 'prefix' | 'run-together';
}

/** Evidence the audit found but did not use, kept so the person can see what was set aside and why. */
export interface SetAsideEvidence {
  title: string;
  url: string;
  domain: string;
  reason: string;
  /** Only for an item set aside because of a look-alike name found in its text (format 9 onwards). */
  matchedContext?: MatchedContext;
}

export interface IdentityData {
  /** "failed" appears only on an audit that stopped (it never produces a report). */
  status: IdentityStatus | 'failed';
  geminiRecognised: boolean | null;
  /** A domain whose registered name equals the brand name (apart from plain affixes such as "shop"). */
  verifiedDomain: string | null;
  reason: string;
}

export interface IdentitySection {
  status: IdentityStatus;
  geminiRecognised: boolean | null;
  verifiedDomain: string | null;
  /** What this means for the reader, in one or two sentences. */
  summary: string;
  setAside: SetAsideEvidence[];
  /** How many items were set aside in total (the list above is capped). */
  setAsideCount: number;
}

// ---------- The report ----------

export interface Report {
  /** 12 for new reports. Older reports are still read: every field added since is optional. */
  version: 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
  id: string;
  /** True only for the bundled example with a fictional brand. */
  illustrative?: boolean;
  brand: string;
  brandKey: string;
  category: { id: CategoryId; label: string };
  createdAt: string;
  model: string;
  tier: Tier;
  overallConfidence: OverallConfidence;
  visibility: { metric: Metric; detail: VisibilityDetail };
  /** Format 7 and later. Whether the audit could establish who the brand is in this category. */
  identity?: IdentitySection;
  brandProfile: BrandProfile | null;
  signatureAnswer: GeminiAnswer | null;
  answers: GeminiAnswer[];
  perception: PerceptionSection;
  contentGap: ContentGapSection;
  claims: ClaimCheck[];
  claimsNote?: string;
  competitors: CompetitorSection;
  disconnect: DisconnectSection;
  betweenTheLines: BetweenLinesCheck[];
  fixes: FixItem[];
  fixesNote?: string;
  /** Format 12. How the questions were chosen, and the market assumed. */
  questionPlan?: QuestionPlanSection;
  /** Format 12. Why Gemini may not name the brand (hypotheses). */
  visibilityDiagnosis?: VisibilityDiagnosis;
  /** Every piece of evidence the report cites, keyed by id in the UI. */
  evidence: EvidenceItem[];
  methodology: Methodology;
  warnings: string[];
  /**
   * Format 11 and later. What limited this audit, shown at the top of the report. Failed or unavailable research
   * stages, optional sources that were skipped, reduced research depth and informational notes are kept apart, so
   * a reduced-depth audit is never described as failed. Identity problems are not repeated here: they have their
   * own banner.
   */
  auditNotice?: AuditNotice;
}

/**
 * The code attached to every warning an audit stage raises, so the report can tell kinds of limitation apart.
 * Grouping (lib/report/audit-notice.ts):
 *  - incomplete: a research stage failed or was unavailable, the Gemini request limit was reached, or a visibility
 *    question got no usable answer;
 *  - optional_skipped: an optional source was not used for a reason that is not a failure;
 *  - informational: the audit did something worth knowing that does not remove data;
 *  - identity: shown only by the identity banner, never in the audit notice.
 */
export type WarningCode =
  | 'site_unanalysed'
  | 'site_unidentified'
  | 'perception_unanalysed'
  | 'competitors_unanalysed'
  | 'reddit_unavailable'
  | 'reviews_unavailable'
  | 'youtube_incomplete'
  | 'profile_unavailable'
  | 'claims_unchecked'
  | 'comparison_unavailable'
  | 'fixes_unavailable'
  | 'youtube_skipped_no_key'
  | 'questions_fallback'
  | 'identity_domain_verified'
  | 'identity_unchecked';

/** Notice codes that come from structured audit data rather than a stage warning. */
export type DerivedNoticeCode = 'gemini_ceiling' | 'questions_unanswered' | 'unclassified';

export type AuditNoticeGroup = 'incomplete' | 'optional_skipped' | 'informational';

export interface AuditNoticeItem {
  code: WarningCode | DerivedNoticeCode;
  group: AuditNoticeGroup;
  text: string;
}

export interface AuditNotice {
  items: AuditNoticeItem[];
  /** The research depth the audit ran at; "reduced" and "minimal" are shown as a limitation, never as a failure. */
  depth: Tier;
}

// ---------- Progress (what the browser sees while an audit runs) ----------

/**
 * "identity_failed": the audit stopped on purpose because the brand could not be identified in the
 * selected category (an audit that never started its expensive stages). It is final: reopening it
 * never resumes it.
 */
export type JobStatus = 'running' | 'paused' | 'complete' | 'failed' | 'identity_failed';

export interface StageSnapshot {
  id: string;
  label: string;
  state: 'done' | 'active' | 'pending';
  note?: string;
}

export interface JobSnapshot {
  id: string;
  brand: string;
  categoryLabel: string;
  status: JobStatus;
  stages: StageSnapshot[];
  warnings: string[];
  waitSeconds?: number;
  waitReason?: string;
  busy?: boolean;
  error?: string;
}

export type StartErrorCode =
  | 'invalid'
  | 'setup'
  | 'daily_limit'
  | 'visitor_limit'
  | 'monthly_limit'
  | 'gemini_quota'
  | 'storage'
  | 'too_many_requests';

export type StartResponse =
  | { status: 'started' | 'in_progress'; id: string }
  /** A report for the same brand and category from the last 7 days. The visitor chooses: open it, or run a fresh audit. */
  | { status: 'cached'; id: string; createdAt: string | null }
  /** resetAt (ISO): when a refused limit opens again, so the browser can say it in the visitor's own time. */
  | { status: 'error'; code: StartErrorCode; message: string; resetAt?: string };
