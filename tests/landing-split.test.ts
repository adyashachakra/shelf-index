// The landing card "What people say" shows the example's counted opinions by class.
// Mixed (both positive and negative) is counted; neutral (neither) is read but not counted.
// The card must show mixed as Mixed, never relabel it as Neutral.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMPLE } from '../components/site/landing-data';
import { EXAMPLE_REPORT } from '../lib/report/example-report';

test('landing split uses the counted classes: positive, mixed, negative', () => {
  assert.deepEqual(Object.keys(EXAMPLE.split).sort(), ['mixed', 'negative', 'positive']);
  const raw = EXAMPLE_REPORT.perception.detail.raw;
  assert.equal(EXAMPLE.split.positive, raw.positive);
  assert.equal(EXAMPLE.split.mixed, raw.mixed);
  assert.equal(EXAMPLE.split.negative, raw.negative);
});

test('landing split total equals the counted opinions, with neutral left out', () => {
  const raw = EXAMPLE_REPORT.perception.detail.raw;
  assert.equal(EXAMPLE.split.positive + EXAMPLE.split.mixed + EXAMPLE.split.negative, raw.counted);
});
