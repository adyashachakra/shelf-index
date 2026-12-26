// No text is cut short in the report or the PDF (Aesop report fix brief, 16 Dec 2026). Text an earlier step already
// cut with "…" is shown as whole sentences (quotes) or up to a complete phrase (titles), never ending in "…".
import assert from 'node:assert/strict';
import test from 'node:test';
import { wholeOrNothing, wholeSentences, wholeTitle } from '../lib/report/pages';

test('a cut quote keeps only its whole sentences', () => {
  const q = 'If you are looking for the finest quality, several brands stand out. Aesop is renowned for products that offer a…';
  assert.equal(wholeOrNothing(q), 'If you are looking for the finest quality, several brands stand out.');
  assert.equal(wholeOrNothing('Gentle and lovely.'), 'Gentle and lovely.', 'an uncut quote is unchanged');
  assert.equal(wholeOrNothing('no full sentence here, only a cut…'), '', 'nothing whole remains, so nothing is shown');
});

test('whole sentences up to a length, the first always kept whole', () => {
  const t = 'Aesop is an Australian skin care brand established in Melbourne in 1987. It offers a wide range of skin, hair and body products. It is sold worldwide.';
  assert.equal(wholeSentences(t, 80), 'Aesop is an Australian skin care brand established in Melbourne in 1987.');
  assert.equal(wholeSentences(t, 10), 'Aesop is an Australian skin care brand established in Melbourne in 1987.');
});

test('a cut title ends on a complete phrase', () => {
  assert.equal(
    wholeTitle('Aesop USA Recalls Bathroom Deodorizing Drops and Oil Burner Blends Due to Failure to Meet Child Resistant Packaging Requirements and Violation of FHSA Labeling…'),
    'Aesop USA Recalls Bathroom Deodorizing Drops and Oil Burner Blends Due to Failure to Meet Child Resistant Packaging Requirements',
  );
  assert.equal(wholeTitle('Aesop Skincare Review: Worth The Hype?'), 'Aesop Skincare Review: Worth The Hype?');
  assert.doesNotMatch(wholeTitle('Resurrection Aromatique Hand Wa…'), /…|Wa$/);
});
