// The cover verdict in plain words (Adyasha Chakra, 16 Dec 2026): one line per situation, never more than the data.
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXAMPLE_REPORT } from '../lib/report/example-report';
import { executiveHeadline } from '../lib/report/pages';
import type { Report } from '../lib/types';

function at(perception: number | null, visibility: number | null, appearances: number, counted = 30): Report {
  const r = structuredClone(EXAMPLE_REPORT) as Report;
  const set = (m: Report['perception']['metric'], v: number | null) => {
    if (v === null) Object.assign(m, { status: 'insufficient', score: undefined });
    else Object.assign(m, { status: 'scored', score: v });
  };
  set(r.perception.metric, perception);
  set(r.visibility.metric, visibility);
  r.visibility.detail.appearances = appearances;
  r.perception.detail.raw.counted = counted;
  return r;
}

test('the situations, in plain words, by the number of answers that name the brand (18 Dec 2026)', () => {
  assert.equal(executiveHeadline(at(86, 70, 5)), 'People like it. Gemini recommends it often.');
  assert.equal(executiveHeadline(at(86, 0, 0)), "People like it. Gemini doesn't bring it up.");
  assert.equal(executiveHeadline(at(40, 70, 5)), 'Gemini recommends it often. People have doubts.');
  assert.equal(executiveHeadline(at(40, 0, 0, 8)), "Few people talk about it, and Gemini doesn't either.");
  assert.equal(executiveHeadline(at(86, 30, 3)), 'People like it. Gemini sometimes brings it up.');
  assert.equal(executiveHeadline(at(86, 40, 4)), 'People like it. Gemini sometimes brings it up.');
  assert.equal(executiveHeadline(at(40, 60, 6, 8)), 'Few people talk about it, but Gemini recommends it often.');
});

test('it never says more than the numbers', () => {
  assert.equal(executiveHeadline(at(86, 20, 2)), 'People like it. Gemini rarely brings it up.', 'named twice is "rarely"');
  assert.equal(executiveHeadline(at(86, 10, 1)), 'People like it. Gemini rarely brings it up.', 'named once is "rarely"');
  assert.equal(executiveHeadline(at(40, 0, 0, 40)), "People have doubts, and Gemini doesn't bring it up.", 'many opinions is not "few people"');
  assert.equal(executiveHeadline(at(null, 0, 0)), "Few people talk about it, and Gemini doesn't either.", 'too few opinions for a score is "few people"');
  assert.equal(executiveHeadline(at(null, null, 0)), 'Not enough evidence yet to compare people and Gemini', 'neither side measured');
});
