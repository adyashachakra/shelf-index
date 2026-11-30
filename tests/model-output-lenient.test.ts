// Regression tests for lenientArray in lib/validation/model-output.ts (reached through the exported
// schemas, because the helper itself is private). Background: GHSA-mrhx-c7xc-m3w5 concerned memory
// exhaustion when Zod validated oversized collections. These tests pin the behaviour Shelf Index relies
// on: malformed entries are dropped one by one, the item cap stops parsing early, and non-arrays become [].
// No network, no storage.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeneratedQuestionsSchema, ProfileSchema } from '../lib/validation/model-output';

const BIG = 200_000;

test('lenientArray: a very large array of malformed entries parses to an empty list without throwing', () => {
  const junk: unknown[] = [];
  for (let i = 0; i < BIG; i++) {
    // Rotate through shapes that must all be rejected by { intent: required, text: required }.
    junk.push([null, 42, 'loose string', [], { intent: '' , text: '' }, { intent: '   ', text: 'x' }, { nested: { deep: [1, 2, 3] } }][i % 7]);
  }
  const parsed = GeneratedQuestionsSchema.safeParse({ questions: junk });
  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.success && parsed.data.questions, []);
});

test('lenientArray: valid entries hidden among malformed ones are kept, in order, up to the cap', () => {
  const input: unknown[] = [];
  for (let i = 0; i < 50; i++) {
    input.push(null, { intent: `  intent ${i}  `, text: `question\n${i}?` }, 'junk');
  }
  const parsed = GeneratedQuestionsSchema.parse({ questions: input });
  assert.equal(parsed.questions.length, 10);
  assert.deepEqual(parsed.questions[0], { intent: 'intent 0', text: 'question 0?' });
  assert.deepEqual(parsed.questions[9], { intent: 'intent 9', text: 'question 9?' });
});

test('lenientArray: once the cap is reached, the remaining entries are never inspected', () => {
  let inspectedAfterCap = 0;
  const input: unknown[] = [];
  for (let i = 0; i < 10; i++) input.push({ intent: `i${i}`, text: `t${i}` });
  for (let i = 0; i < BIG; i++) {
    input.push({
      get intent() { inspectedAfterCap++; return 'late'; },
      get text() { inspectedAfterCap++; return 'late'; },
    });
  }
  const parsed = GeneratedQuestionsSchema.parse({ questions: input });
  assert.equal(parsed.questions.length, 10);
  assert.equal(inspectedAfterCap, 0);
});

test('lenientArray: non-array values, including array-like objects with a huge length, become []', () => {
  for (const value of [undefined, null, 'x'.repeat(1_000_000), 12345, { length: 1e9 }, { 0: { intent: 'a', text: 'b' }, length: 1 }]) {
    const parsed = GeneratedQuestionsSchema.parse({ questions: value });
    assert.deepEqual(parsed.questions, [], `value: ${typeof value}`);
  }
});

test('lenientArray: string caps and per-field limits still apply on the zod 4 upgrade', () => {
  const parsed = ProfileSchema.parse({ known_for: ['a'.repeat(500), '', '  b  ', 7, null, 'c', 'd', 'e', 'f', 'g'] });
  // requiredText(120) trims, caps at 120 chars, coerces numbers, drops empties; list capped at 6.
  assert.deepEqual(parsed.known_for, ['a'.repeat(120), 'b', '7', 'c', 'd', 'e']);
});
