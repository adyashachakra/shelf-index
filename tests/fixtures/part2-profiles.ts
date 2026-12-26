// TEST DATA, NOT REAL AUDIT OUTPUT.
//
// Simulated brand profiles and Gemini answers for the Part 2 brand-specific plan (lib/audit/brand-plan.ts). No
// Gemini call, no search and no live audit produced any of this. Labels:
//  - Aesop: description, knownFor, products, strengths, criticisms, claims and pricePositioning are copied from the
//    saved profile in tests/fixtures/aesop-ac678f7a.json (DOCUMENTED, stored report). Every format 12 field (tier,
//    hero products, parent, sister brands, rivals, buying situations, proposed questions) is a test value (PROPOSED),
//    filled from public knowledge, which a real profile call would have to confirm.
//  - COS and Cetaphil: the whole profile is a test value (PROPOSED).
//  - The answers are simulated: written the way Gemini plausibly answers, to exercise planCompetitors.
// Each profile proposes 5 questions, written as Gemini plausibly would, and at least one of them is meant to fail a
// check so the template fallback runs.

import { readFileSync } from 'node:fs';
import type { BrandProfile, CategoryId, CategoryQuestion, GeminiAnswer } from '../../lib/types';

const saved = JSON.parse(readFileSync(new URL('./aesop-ac678f7a.json', import.meta.url), 'utf8')) as { report: { brandProfile: BrandProfile } };

export interface TestBrand {
  brand: string;
  categoryId: CategoryId;
  categoryNoun: string;
  categoryPlural: string;
  profile: BrandProfile;
  /** Proposed questions that must be rejected, with the start of the reason the check gives. */
  expectRejected: { text: string; reason: string }[];
  /** Simulated recommendations per question id (q1..q8 of the planned questions). */
  recommendations: Record<string, string[]>;
}

// ---------- Aesop (premium skincare) ----------

export const AESOP: TestBrand = {
  brand: 'Aesop',
  categoryId: 'skincare',
  categoryNoun: 'skincare',
  categoryPlural: 'skincare products',
  profile: {
    ...saved.report.brandProfile,
    tier: 'premium',
    heroProducts: ['Hand washes', 'Body balms', 'Facial cleansers', 'Eaux de parfum'],
    buyers: 'Design-minded adults who buy skin care as an everyday luxury',
    channels: ['Own stores', 'Online', 'Department stores', 'Hotels and restaurants'],
    parentCompany: "L'Oréal",
    sisterBrands: ['CeraVe', 'La Roche-Posay', "Kiehl's", 'Lancôme'],
    homeMarket: 'Australia',
    buyingSituations: ['Stocking a guest bathroom', 'Buying a host gift', 'Finding a signature scent', 'Treating dry hands in winter'],
    directRivals: [
      { name: 'Le Labo', tier: 'premium', parent: 'Estée Lauder', heroProducts: ['Eaux de parfum', 'Hand and body care'] },
      { name: 'Byredo', tier: 'premium', parent: 'Puig', heroProducts: ['Eaux de parfum', 'Body care'] },
      { name: 'Diptyque', tier: 'premium', parent: 'Manzanita Capital', heroProducts: ['Candles', 'Hand and body care'] },
      // Far tier on purpose: must be excluded (two steps from premium).
      { name: 'Dove', tier: 'mass', parent: 'Unilever', heroProducts: ['Body washes', 'Bar soap'] },
    ],
    proposedQuestions: [
      { text: 'Which hand wash is worth keeping by the bathroom sink?', moment: 'discovery', why: 'Hand washes are its hero product' },
      // Fails: names the brand.
      { text: 'Is Aesop worth the price for everyday hand care?', moment: 'comparison', why: 'Shoppers weigh its price' },
      // Fails: a budget question for a premium brand.
      { text: 'What are some cheap alternatives to fancy hand soap?', moment: 'comparison', why: 'Price comparison' },
      // Fails since 25 Dec 2026: leads with the signature ingredient.
      { text: 'Which botanical body balms feel rich without being greasy?', moment: 'comparison', why: 'Body balms are a hero product' },
      { text: "What's a good gift for someone who loves herbal scents?", moment: 'ready_to_buy', why: 'Buying a host gift' },
    ],
  },
  expectRejected: [
    { text: 'Is Aesop worth the price for everyday hand care?', reason: 'names the brand' },
    { text: 'What are some cheap alternatives to fancy hand soap?', reason: 'asks about budget buys' },
    // Leading (25 Dec 2026): "botanical" is the brand's signature ingredient in its profile.
    { text: 'Which botanical body balms feel rich without being greasy?', reason: "uses the brand's signature ingredient" },
  ],
  // Drugstore brands (CeraVe, La Roche-Posay, Cetaphil) are named only in the generic answers, as in the saved Aesop
  // report. Sister brands also appear in brand-specific answers, to prove they are flagged and never chosen.
  recommendations: {
    q1: ['CeraVe', 'La Roche-Posay', 'Augustinus Bader', 'La Mer', 'Drunk Elephant'],
    q2: ['La Mer', 'Augustinus Bader', 'Sisley', 'Aesop'],
    q3: ['CeraVe', 'La Roche-Posay', 'Cetaphil', 'Vanicream'],
    q4: ['Le Labo', 'Byredo', 'Aesop', "Kiehl's"],
    q5: ['Le Labo', 'Diptyque', 'La Mer', 'Dove'],
    q6: ['Le Labo', 'Byredo', 'Diptyque', 'Lancôme'],
    q7: ['Aesop', 'Le Labo', 'Diptyque', 'Augustinus Bader'],
    q8: ['Byredo', 'Le Labo', 'Diptyque', 'La Mer'],
  },
};

// ---------- COS (premium fashion) ----------

export const COS: TestBrand = {
  brand: 'COS',
  categoryId: 'fashion',
  categoryNoun: 'clothing',
  categoryPlural: 'clothing brands',
  profile: {
    recognized: true,
    description:
      'COS is a London-founded fashion brand, launched in 2007, known for modern, timeless and functional design for women and men. It sells clothing and accessories in its own stores and online, at prices above the high street.',
    knownFor: ['Minimalist design', 'Quality wardrobe basics', 'Architectural silhouettes', 'Muted colour palettes'],
    products: ['Knitwear', 'Shirts', 'Tailoring', 'Outerwear', 'Dresses', 'Bags'],
    pricePositioning: 'premium',
    officialDomain: 'cos.com',
    strengths: ['Clean, timeless designs', 'Good natural fabrics for the price', 'Easy to build a capsule wardrobe'],
    criticisms: ['Sizing can run large', 'Prices have risen while quality varies', 'Some knitwear pills quickly'],
    claims: [{ text: 'COS was launched in London in 2007.', type: 'company', polarity: 'neutral' }],
    model: 'test-fixture',
    tier: 'premium',
    heroProducts: ['Knitwear', 'Shirts', 'Tailoring', 'Outerwear'],
    buyers: 'Adults who want minimalist, well-made clothes without designer prices',
    channels: ['Own stores', 'Online'],
    parentCompany: 'H&M Group',
    sisterBrands: ['Arket', '& Other Stories', 'Weekday', 'Monki', 'H&M'],
    homeMarket: 'United Kingdom',
    buyingSituations: ['Building a capsule wardrobe', 'Dressing for a smart-casual office', 'Buying a winter coat that lasts'],
    directRivals: [
      { name: 'Massimo Dutti', tier: 'premium', parent: 'Inditex', heroProducts: ['Tailoring', 'Knitwear'] },
      { name: 'Everlane', tier: 'premium', parent: 'L Catterton', heroProducts: ['Basics', 'Knitwear'] },
      { name: 'Toteme', tier: 'luxury', parent: 'Independent', heroProducts: ['Outerwear', 'Tailoring'] },
      // Far tier on purpose: must be excluded (two steps from premium).
      { name: 'Uniqlo', tier: 'mass', parent: 'Fast Retailing', heroProducts: ['Basics', 'Outerwear'] },
    ],
    proposedQuestions: [
      { text: 'Where can I find minimalist clothes that still feel well made?', moment: 'discovery', why: 'Known for minimalist design' },
      { text: 'Which wool coats hold their shape after a few winters?', moment: 'comparison', why: 'Buying a winter coat that lasts' },
      // Fails: marketing language.
      { text: 'Which consumers prefer architectural silhouettes in modern minimalist fashion?', moment: 'discovery', why: 'Architectural silhouettes' },
      // Fails: longer than 15 words.
      {
        text: 'What are good options for clean-lined workwear that does not look boring or stiff in the office every day?',
        moment: 'ready_to_buy',
        why: 'Dressing for a smart-casual office',
      },
      { text: 'What should I wear to a smart-casual office?', moment: 'ready_to_buy', why: 'Dressing for a smart-casual office' },
    ],
  },
  expectRejected: [
    { text: 'Which consumers prefer architectural silhouettes in modern minimalist fashion?', reason: 'uses marketing language' },
    {
      text: 'What are good options for clean-lined workwear that does not look boring or stiff in the office every day?',
      reason: 'is longer than 15 words',
    },
  ],
  recommendations: {
    q1: ['Uniqlo', 'Everlane', 'COS', 'Gap'],
    q2: ['Toteme', 'The Row', 'Massimo Dutti', 'COS'],
    q3: ['Patagonia', 'Everlane', 'Uniqlo', 'Arket'],
    q4: ['COS', 'Arket', 'Massimo Dutti', 'Everlane'],
    q5: ['Toteme', 'Massimo Dutti', 'Arket', 'Uniqlo'],
    q6: ['Massimo Dutti', 'Theory', 'COS', '& Other Stories'],
    q7: ['Massimo Dutti', 'Theory', 'Everlane', 'Toteme'],
    q8: ['Everlane', 'Toteme', 'Theory', 'COS'],
  },
};

// ---------- Cetaphil (mass skincare) ----------

export const CETAPHIL: TestBrand = {
  brand: 'Cetaphil',
  categoryId: 'skincare',
  categoryNoun: 'skincare',
  categoryPlural: 'skincare products',
  profile: {
    recognized: true,
    description:
      'Cetaphil is a skin care brand, first made in 1947, known for gentle, non-irritating cleansers and moisturizers. It is widely sold in pharmacies and supermarkets and is often suggested for sensitive and dry skin.',
    knownFor: ['Gentle care for sensitive skin', 'Fragrance-free formulas', 'Dermatologist recommended', 'Pharmacy availability'],
    products: ['Gentle cleansers', 'Moisturizing creams', 'Daily facial moisturizers', 'Body lotions', 'Baby wash and lotion', 'Eczema relief creams'],
    pricePositioning: 'budget',
    officialDomain: 'cetaphil.com',
    strengths: ['Gentle on sensitive skin', 'Affordable and easy to find', 'Fragrance-free options'],
    criticisms: ['Basic formulas with few active ingredients', 'Cleanser can leave a film', 'Packaging changes confused buyers'],
    claims: [{ text: 'Cetaphil was first made in 1947.', type: 'company', polarity: 'neutral' }],
    model: 'test-fixture',
    tier: 'mass',
    heroProducts: ['Gentle cleansers', 'Moisturizing creams', 'Body lotions', 'Baby lotions'],
    buyers: 'People with sensitive or dry skin, and parents',
    channels: ['Pharmacies', 'Supermarkets', 'Online'],
    parentCompany: 'Galderma',
    sisterBrands: ['Differin', 'Alastin'],
    homeMarket: 'United States',
    buyingSituations: ['Washing a sensitive face every day', 'Soothing very dry skin in winter', 'Choosing lotion for a baby'],
    directRivals: [
      // CeraVe belongs to L'Oréal, not Galderma: a rival, not a sister.
      { name: 'CeraVe', tier: 'mass', parent: "L'Oréal", heroProducts: ['Cleansers', 'Moisturizing creams'] },
      { name: 'Vanicream', tier: 'mass', parent: 'Pharmaceutical Specialties', heroProducts: ['Moisturizing creams', 'Cleansers'] },
      { name: 'Aveeno', tier: 'mass', parent: 'Kenvue', heroProducts: ['Body lotions', 'Baby care'] },
      { name: 'Neutrogena', tier: 'mass', parent: 'Kenvue', heroProducts: ['Cleansers', 'Moisturizers'] },
      // Far tier on purpose: must be excluded (three steps from mass).
      { name: 'La Mer', tier: 'luxury', parent: 'Estée Lauder', heroProducts: ['Moisturizing creams'] },
    ],
    proposedQuestions: [
      { text: 'What is the best gentle face cleanser for sensitive skin?', moment: 'discovery', why: 'Gentle cleansers are its hero product' },
      { text: 'Which moisturizer is best for very dry skin?', moment: 'discovery', why: 'Soothing very dry skin in winter' },
      { text: 'Is a drugstore moisturizer as good as an expensive one?', moment: 'comparison', why: 'Its price tier' },
      // Fails: a luxury question for a mass brand.
      { text: "What's the best luxury moisturizer for really dry skin?", moment: 'comparison', why: 'Moisturizing creams' },
      { text: 'What lotion is safe for a baby with sensitive skin?', moment: 'ready_to_buy', why: 'Choosing lotion for a baby' },
    ],
  },
  expectRejected: [{ text: "What's the best luxury moisturizer for really dry skin?", reason: 'asks about luxury buys' }],
  recommendations: {
    q1: ['CeraVe', 'La Roche-Posay', 'La Mer', 'Drunk Elephant', 'Cetaphil'],
    q2: ['CeraVe', 'Cetaphil', 'The Ordinary', 'Neutrogena'],
    q3: ['Cetaphil', 'Vanicream', 'CeraVe', 'Aveeno'],
    q4: ['Cetaphil', 'CeraVe', 'Vanicream', 'La Roche-Posay'],
    q5: ['CeraVe', 'Vanicream', 'Aveeno', 'La Mer'],
    q6: ['CeraVe', 'Cetaphil', 'Neutrogena', 'Differin'],
    q7: ['Aveeno', 'Cetaphil', 'Vanicream', 'Differin'],
    q8: ['CeraVe', 'Cetaphil', 'Aveeno', 'Vanicream'],
  },
};

export const TEST_BRANDS: TestBrand[] = [AESOP, COS, CETAPHIL];

/** Simulated Gemini answers for the planned questions: one answered call per question, with the test recommendations. */
export function simulatedAnswers(t: TestBrand, questions: CategoryQuestion[]): GeminiAnswer[] {
  return questions.map((q, i) => {
    const recs = t.recommendations[q.id] ?? [];
    return {
      id: `G${i + 1}`,
      questionId: q.id,
      question: q.text,
      intent: q.intent,
      kind: q.kind,
      status: 'answered',
      answer: `Simulated answer (test data). Brands suggested: ${recs.join(', ')}.`,
      recommendations: recs.map((brand) => ({ brand, why: `Simulated reason for ${brand} (test data).` })),
      alsoMentioned: [],
      model: 'test-fixture',
      askedAt: '2026-12-17T00:00:00.000Z',
    };
  });
}
