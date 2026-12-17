import 'server-only';
import { envKeys } from '../../cache/keys';
import { getJson, setJson } from '../../clients/redis';
import { QUESTIONS_PER_AUDIT } from '../../config';
import { brandKey, mentionsBrand } from '../../evidence/brand-match';
import type { CategoryQuestion } from '../../types';
import { planQuestions } from '../brand-plan';
import type { StageContext } from '../context';
import { generateQuestionsPrompt } from '../prompts';
import { CATEGORIES } from '../../categories';
import { QUESTION_BANK, QUESTION_BANK_VERSION, templateQuestions } from '../questions';
import { runBrandProfile } from './brand-profile';

/** What shoppers weigh in a listed category, so written questions fit it. Typed-in categories get none. */
function hintsFor(label: string) {
  const c = CATEGORIES.find((x) => x.coverage === 'written' && x.label.toLowerCase() === label.toLowerCase());
  return c ? { themes: c.themes, examples: c.examples } : undefined;
}

/** The category's generic questions: the fixed bank, or (once, cached) a written set for a typed-in category. */
async function categoryBank(ctx: StageContext): Promise<CategoryQuestion[]> {
  const { meta } = ctx;
  if (meta.categoryId !== 'other') return QUESTION_BANK[meta.categoryId];
  const cacheKey = envKeys.questions(QUESTION_BANK_VERSION, brandKey(meta.categoryLabel));
  const cached = await getJson<CategoryQuestion[]>(cacheKey);
  if (cached && cached.length >= 6) return cached.map((q) => ({ ...q, origin: 'generated' }));
  const result = await ctx.gemini(generateQuestionsPrompt(meta.categoryLabel, hintsFor(meta.categoryLabel)), 'questions');
  const seen = new Set<string>();
  const generated: CategoryQuestion[] = [];
  for (const entry of result?.data.questions ?? []) {
    const key = entry.text.toLowerCase();
    if (seen.has(key) || mentionsBrand(entry.text, meta.brand)) continue;
    seen.add(key);
    generated.push({ id: `q${generated.length + 1}`, intent: entry.intent.toLowerCase(), text: entry.text });
    if (generated.length >= QUESTIONS_PER_AUDIT) break;
  }
  if (generated.length >= 6) {
    // The cache holds only the questions (id, intent, text): nothing about the brand or the visitor.
    await setJson(cacheKey, generated, 30 * 24 * 60 * 60);
    return generated.map((q) => ({ ...q, origin: 'generated' as const }));
  }
  ctx.warn('Gemini could not write questions for this category, so a standard set of questions was used.', 'questions_fallback');
  return templateQuestions(meta.categoryNoun);
}

/**
 * Stage 2: the 8 shopper questions. 3 generic questions come from the category bank, picked to fit the brand's tier
 * and range; 5 brand-specific questions come from Gemini's profile answer (no extra request), each checked in code,
 * with a template from the profile for any that fails. Without a usable profile the whole bank is asked, as before.
 */
export async function runQuestions(ctx: StageContext): Promise<'done' | 'continue'> {
  const { meta } = ctx;
  if (ctx.data.questions) return 'done';
  // An audit started before the profile moved ahead of the questions may reach this stage without a profile.
  if (ctx.data.profile === undefined) {
    const outcome = await runBrandProfile(ctx);
    if (outcome !== 'done') return outcome;
  }
  const bank = await categoryBank(ctx);
  const plan = planQuestions(bank, {
    brand: meta.brand,
    categoryId: meta.categoryId,
    categoryNoun: meta.categoryNoun,
    categoryPlural: meta.categoryPlural,
    profile: ctx.data.profile ?? null,
  });
  await ctx.save('questionPlan', { notAsked: plan.notAsked, rejected: plan.rejected });
  await ctx.save('questions', plan.questions);
  const specific = plan.questions.filter((q) => q.kind === 'brand_specific').length;
  ctx.note('questions', specific ? `${plan.questions.length - specific} generic and ${specific} brand-specific questions ready` : `${plan.questions.length} questions ready`);
  return 'done';
}
