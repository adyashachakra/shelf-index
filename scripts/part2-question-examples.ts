// Prints the Part 2 question and competitor examples for the three test profiles, as Markdown.
// Test data only: no Gemini call, no search, no network. Run:
//   npx tsx --tsconfig tests/tsconfig.json scripts/part2-question-examples.ts > docs/specs/2026-12-17-part2-question-examples.md

import { planCompetitors, planQuestions, subredditsFor, tierOf } from '../lib/audit/brand-plan';
import { QUESTION_BANK } from '../lib/audit/questions';
import { simulatedAnswers, TEST_BRANDS } from '../tests/fixtures/part2-profiles';

const cell = (s: string) => s.replace(/\|/g, '\\|');
const out: string[] = [];
const say = (s = '') => out.push(s);

say('# Part 2 examples: questions and competitors for three test profiles');
say();
say('Generated 17 Dec 2026 from the code in `lib/audit/brand-plan.ts`. Nothing on this page was typed by hand.');
say();
say('**This is test data, not real audit output.** No Gemini call, search or live audit was made.');
say('- Aesop: description, products, known-for, strengths, criticisms and price come from the saved profile of report `ac678f7a` (DOCUMENTED). Tier, hero products, parent, sister brands, rivals, buying situations and the 5 proposed questions are test values (PROPOSED).');
say('- COS and Cetaphil: the whole profile is a test value (PROPOSED).');
say('- The Gemini answers used for competitors are simulated (PROPOSED). Each profile proposes at least one question meant to fail a check, so the template fallback is shown.');
say();
say('To regenerate this page:');
say();
say('```');
say('npx tsx --tsconfig tests/tsconfig.json scripts/part2-question-examples.ts > docs/specs/2026-12-17-part2-question-examples.md');
say('```');
say();
say('Test profiles and answers: `tests/fixtures/part2-profiles.ts`. Tests: `tests/part2-brand-plan.test.ts`.');

for (const t of TEST_BRANDS) {
  const bank = QUESTION_BANK[t.categoryId as Exclude<typeof t.categoryId, 'other'>];
  const ctx = { brand: t.brand, categoryId: t.categoryId, categoryNoun: t.categoryNoun, categoryPlural: t.categoryPlural, profile: t.profile };
  const plan = planQuestions(bank, ctx);
  const answers = simulatedAnswers(t, plan.questions);
  const comp = planCompetitors({ brand: t.brand, profile: t.profile, questions: plan.questions, answers });
  const tier = tierOf(t.profile.tier ?? t.profile.pricePositioning);
  const p = t.profile;

  say();
  say(`## ${t.brand} (test profile: ${tier} ${t.categoryId}; parent ${p.parentCompany}; sister brands ${(p.sisterBrands ?? []).join(', ')})`);
  say();
  say(`Hero products: ${(p.heroProducts ?? []).join(', ')}. Known for: ${p.knownFor.join(', ')}.`);
  say();
  say('### The 8 questions');
  say();
  say('| # | Question | Type | Origin | Why chosen |');
  say('|---|---|---|---|---|');
  for (const q of plan.questions) {
    const type = q.kind === 'brand_specific' ? 'Brand-specific' : 'Generic';
    const origin = q.origin === 'bank' ? 'Category bank' : q.origin === 'profile' ? 'Proposed in profile' : q.origin === 'template' ? 'Template' : String(q.origin);
    say(`| ${q.id} | ${cell(q.text)} | ${type} | ${origin} | ${cell(q.reason ?? '')} |`);
  }
  say();
  say('### Proposed questions that failed a check');
  say();
  if (plan.rejected.length === 0) say('None.');
  else {
    say('| Proposed question | Check it failed |');
    say('|---|---|');
    for (const r of plan.rejected) say(`| ${cell(r.text)} | ${cell(r.reason)} |`);
  }
  say();
  say('### Bank questions not asked');
  say();
  say('| Question | Reason |');
  say('|---|---|');
  for (const n of plan.notAsked) say(`| ${cell(n.text)} | ${cell(n.reason)} |`);
  say();
  say('### Competitors');
  say();
  if (!comp) say('No competitor plan (no usable profile).');
  else {
    say('| Rival | Relation | Why chosen |');
    say('|---|---|---|');
    for (const c of comp.chosen) say(`| ${cell(c.name)} | ${c.relation === 'direct' ? 'Direct' : 'Indirect'} | ${cell(c.reason)} |`);
    say();
    say(`**Flagged as sister brands (same parent, ${p.parentCompany}), never chosen as rivals:** ${comp.sisters.join(', ')}.`);
    say();
    say('**Not chosen:**');
    say();
    if (comp.notChosen.length === 0) say('None.');
    else {
      say('| Brand | Reason |');
      say('|---|---|');
      for (const n of comp.notChosen) say(`| ${cell(n.name)} | ${cell(n.reason)} |`);
    }
  }
  say();
  say(`**Subreddits searched:** ${subredditsFor(t.categoryId, tier, p).map((s) => `r/${s}`).join(', ')}.`);
}

say();
say('## Open points seen in these examples (PROPOSED, for review)');
say();
say('- A brand Gemini names in a brand-specific answer but the profile does not list has an unknown tier, so the "one tier away" rule cannot check it. La Mer and Augustinus Bader are chosen for Aesop this way, as the plan expected. A drugstore brand named in a brand-specific answer would pass the same way. The tests only cover the case where drugstore brands appear in the generic answers.');
say('- A profile rival one tier away is labelled direct (Toteme, luxury, for COS). The plan describes direct rivals as the same tier.');
say('- Templates assume plural hero products. "Knitwear" gives "What are the best high-end knitwear?", which reads awkwardly.');
process.stdout.write(out.join('\n') + '\n');
