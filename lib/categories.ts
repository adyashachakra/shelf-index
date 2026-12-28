// Category list shared by the form (browser) and the audit engine (server).
import type { CategoryId } from './types';

/**
 * How well the audit engine covers a category. Shown to users next to the selector, so a category
 * appearing in the list never implies more than the engine actually does.
 *
 * - "fixed": a curated set of eight shopper questions. Every brand in the category is asked the same
 *   questions, so scores are comparable across brands.
 * - "written": no curated set yet. Gemini writes eight questions for the category once and they are
 *   reused for 30 days (the existing typed-in category path), so brands audited in that window are
 *   asked the same questions. The wording is not hand-checked.
 * - "custom": the user describes the category; questions are written the same way as "written".
 */
export type CategoryCoverage = 'fixed' | 'written' | 'custom';

export interface CategoryDef {
  /** The value the form sends. */
  id: string;
  label: string;
  /** How the category reads inside a search query, e.g. "skincare". */
  noun: string;
  /** How its brands are referred to in a question, e.g. "skincare brands". */
  plural: string;
  /** The engine category the audit runs under. "other" uses the written-questions path. */
  engine: CategoryId;
  coverage: CategoryCoverage;
  /** What shoppers in this category tend to ask about. Themes only: never audit results. */
  themes: string[];
  /** Example shopper questions in those themes. For "fixed" categories these are the questions the audit asks. */
  examples: string[];
}

const FIXED_NOTE = 'Curated questions';
const WRITTEN_NOTE = 'Questions written for this category';

export const COVERAGE_TEXT: Record<CategoryCoverage, { label: string; detail: string }> = {
  fixed: {
    label: FIXED_NOTE,
    // Reworded 26 Dec 2026 (Adyasha Chakra): since format 12 only three questions come from the curated set, so
    // scores from different brands' audits no longer compare directly.
    detail:
      "Each audit asks eight questions: three from a curated set for this category, picked to fit the brand's price tier and range, and five built from Gemini's profile of the brand. Because those five differ from brand to brand, scores from different brands' audits do not compare directly. If Gemini does not recognise the brand, all eight come from the set.",
  },
  written: {
    label: WRITTEN_NOTE,
    detail:
      "This category has no curated question set yet. Gemini writes a set of category questions once and reuses it for 30 days. Because the category is broad, each audit asks about what the brand actually sells: three questions from the set, reworded for the brand's product type (for an olive oil brand, \"What are the best olive oil brands?\"), and five built from Gemini's profile of the brand, or eight from the set if Gemini does not recognise the brand. The wording is not hand-checked.",
  },
  custom: {
    label: 'Your own category',
    detail: "Describe the category and Gemini writes a set of questions for it, reused for 30 days for the same category. Each audit asks three of them, reworded for the brand's product type, and five built from Gemini's profile of the brand, or eight of them if Gemini does not recognise the brand.",
  },
};

export const CATEGORIES: readonly CategoryDef[] = [
  {
    id: 'skincare',
    label: 'Skincare & Beauty',
    noun: 'skincare',
    plural: 'skincare brands',
    engine: 'skincare',
    coverage: 'fixed',
    themes: ['Suitability for a skin type', 'Ingredients and formulas', 'Skin concerns', 'Value and premium alternatives', 'Expert trust'],
    examples: [
      'What skincare brands are best for sensitive skin?',
      'What are the best clean or fragrance-free skincare brands?',
      'Which skincare brands do you recommend for acne-prone skin?',
      'Which affordable skincare brands actually work?',
      'Which skincare brands do dermatologists recommend most?',
    ],
  },
  {
    id: 'fashion',
    label: 'Fashion & Apparel',
    noun: 'clothing',
    plural: 'clothing brands',
    engine: 'fashion',
    coverage: 'fixed',
    themes: ['Fit and sizing', 'Quality and materials', 'Styling and occasions', 'Value', 'Durability'],
    examples: [
      'Which clothing brands are best for inclusive sizing?',
      'What clothing brands make pieces that last for years?',
      'Which clothing brands are best for workwear and office outfits?',
      'Which affordable clothing brands have the best quality for the price?',
      'What are the best sustainable and ethical clothing brands?',
    ],
  },
  {
    id: 'homeware',
    label: 'Home & Living',
    noun: 'homeware',
    plural: 'homeware brands',
    engine: 'homeware',
    coverage: 'fixed',
    themes: ['Durability', 'Materials', 'Design and small spaces', 'Value', 'Alternatives and gifting'],
    examples: [
      'Which affordable homeware brands look more expensive than they are?',
      'What are the best brands for bedding and bath linens?',
      'Which homeware brands are best for small apartments?',
      'What are the best sustainable homeware brands?',
      'What premium homeware brands are worth the investment?',
    ],
  },
  {
    id: 'cookware',
    label: 'Cookware & Kitchen',
    noun: 'cookware',
    plural: 'cookware brands',
    engine: 'cookware',
    coverage: 'fixed',
    themes: ['Material', 'Performance', 'Hob and oven compatibility', 'Durability', 'Comparisons and value'],
    examples: [
      'What are the best stainless steel cookware brands?',
      'What are the best non-toxic cookware brands?',
      'Which brands make the best nonstick pans?',
      'Which cookware brands last the longest?',
      'Which affordable cookware brands perform like the expensive ones?',
    ],
  },
  {
    id: 'food-beverage',
    label: 'Food & Beverage',
    noun: 'food and beverage',
    plural: 'food and beverage brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Taste and quality', 'Health and ingredients', 'Dietary needs', 'Value', 'Where to buy'],
    examples: [
      'Which snack brands use the simplest ingredients?',
      'What are the best low-sugar drink brands?',
      'Which food brands are best for a gluten-free diet?',
      'Which grocery brands are worth paying more for?',
    ],
  },
  {
    id: 'restaurants',
    label: 'Restaurants & Hospitality',
    noun: 'restaurant and hospitality',
    plural: 'restaurant and hospitality brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Cuisine', 'Dietary options', 'Location', 'Reputation', 'Recommendations for an occasion'],
    examples: [
      'Which restaurant chains have the best vegetarian options?',
      'What are the best casual dining brands for families?',
      'Which hotel brands are known for the best service?',
      'Where should I book for a special occasion dinner?',
    ],
  },
  {
    id: 'automotive',
    label: 'Automotive',
    noun: 'car',
    plural: 'car brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Reliability', 'Safety', 'Ownership costs', 'Comparisons', 'Recommendations for a need'],
    examples: [
      'Which car brands are the most reliable?',
      'What are the safest car brands for families?',
      'Which car brands are cheapest to own and maintain?',
      'Which electric car brands are worth buying?',
    ],
  },
  {
    id: 'electronics',
    label: 'Consumer Electronics',
    noun: 'consumer electronics',
    plural: 'consumer electronics brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Performance', 'Reliability and support', 'Compatibility', 'Value', 'Comparisons'],
    examples: [
      'Which headphone brands have the best sound for the price?',
      'What laptop brands are the most reliable?',
      'Which smart home brands work best together?',
      'Which TV brands are worth the money?',
    ],
  },
  {
    id: 'health-wellness',
    label: 'Health & Wellness',
    noun: 'health and wellness',
    plural: 'health and wellness brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Evidence and trust', 'Ingredients', 'Suitability', 'Value', 'Alternatives'],
    examples: [
      'Which supplement brands are the most trusted?',
      'What are the best fitness app brands for beginners?',
      'Which wellness brands have third-party tested products?',
      'Which sleep product brands actually work?',
    ],
  },
  {
    id: 'travel',
    label: 'Travel & Leisure',
    noun: 'travel and leisure',
    plural: 'travel and leisure brands',
    engine: 'other',
    coverage: 'written',
    themes: ['Value', 'Reliability', 'Experience', 'Destinations and occasions', 'Recommendations'],
    examples: [
      'Which airlines are the most reliable for long-haul flights?',
      'What are the best luggage brands for frequent travellers?',
      'Which travel booking sites have the best prices?',
      'Which tour companies are best for solo travellers?',
    ],
  },
  {
    id: 'agencies',
    label: 'Marketing & Agencies',
    noun: 'marketing agency',
    plural: 'marketing agencies',
    engine: 'agencies',
    coverage: 'fixed',
    themes: ['Budget fit', 'Specialism', 'Track record', 'Strategy and creative', 'B2B and e-commerce'],
    examples: [
      'Which marketing agencies are best for small businesses with limited budgets?',
      'What are the best agencies for launching a consumer brand?',
      'Which agencies are best for social media and influencer marketing?',
      'What are the best performance marketing agencies for e-commerce?',
      'Which agencies are best for B2B marketing?',
    ],
  },
  {
    id: 'other',
    label: 'Other',
    noun: '',
    plural: '',
    engine: 'other',
    coverage: 'custom',
    themes: ['Best overall', 'Value', 'Premium', 'Trust', 'Quality'],
    examples: ['What are the best [your category] brands?', 'Which [your category] brands offer the best value?', 'What [your category] brands are the most trusted?'],
  },
];

export function getCategory(id: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export const BRAND_MAX_LENGTH = 60;
export const CUSTOM_CATEGORY_MAX_LENGTH = 40;
