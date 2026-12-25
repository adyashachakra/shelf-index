// The one counting rule for sources (lib/report/sources.ts), from the Aesop report fix brief (16 Dec 2026):
// an independent source is a separate author or site; a video and a comment on that same video are one source.
import assert from 'node:assert/strict';
import test from 'node:test';
import { independentSourceKey, sourceTally, tallyText } from '../lib/report/sources';
import type { EvidenceItem } from '../lib/types';

const item = (id: string, kind: EvidenceItem['kind'], url: string, extra: Partial<EvidenceItem> = {}): EvidenceItem => ({
  id,
  kind,
  url,
  domain: new URL(url).hostname,
  title: id,
  text: id,
  sourceUrl: url,
  ...extra,
});

const VIDEO = 'https://www.youtube.com/watch?v=abc123';
const video = item('Y1', 'youtube_video', VIDEO, { channel: 'Soap Talk' });
const comment = item('C1', 'youtube_comment', `${VIDEO}&lc=xyz`, { sourceUrl: VIDEO });
const comment2 = item('C2', 'youtube_comment', `${VIDEO}&lc=uvw`, { sourceUrl: VIDEO });
const otherVideoSameChannel = item('Y2', 'youtube_video', 'https://www.youtube.com/watch?v=def456', { channel: 'Soap Talk' });
const otherChannel = item('Y3', 'youtube_video', 'https://www.youtube.com/watch?v=ghi789', { channel: 'Another Channel' });
const reviewA = item('R1', 'review', 'https://www.clothedup.com/aesop-review');
const reviewA2 = item('R2', 'review', 'https://clothedup.com/aesop-hand-wash');
const reviewB = item('R3', 'review', 'https://exposingskincare.com/aesop-reviews');
const thread = item('D1', 'discussion', 'https://www.reddit.com/r/x/comments/1/a/', { sourceUrl: 'https://www.reddit.com/r/x/comments/1/a/' });
const reply = item('D2', 'discussion', 'https://www.reddit.com/r/x/comments/1/a/c9', { sourceUrl: 'https://www.reddit.com/r/x/comments/1/a/' });
const ALL = [video, comment, comment2, otherVideoSameChannel, otherChannel, reviewA, reviewA2, reviewB, thread, reply];

test('a video and the comments on it are one source', () => {
  assert.deepEqual(sourceTally(['Y1', 'C1', 'C2'], ALL), { excerpts: 3, sources: 1 });
  // The comment joins its video's channel even though the comment does not carry the channel itself.
  assert.equal(independentSourceKey(comment, new Map([['abc123', 'Soap Talk']])), independentSourceKey(video));
});

test('a comment alone, without its video in the set, still counts once', () => {
  assert.deepEqual(sourceTally(['C1', 'C2'], ALL), { excerpts: 2, sources: 1 });
});

test('two videos by one channel are one author; two channels are two', () => {
  assert.equal(sourceTally(['Y1', 'Y2'], ALL).sources, 1);
  assert.equal(sourceTally(['Y1', 'Y3'], ALL).sources, 2);
});

test('two pages of one site are one source; two sites are two', () => {
  assert.equal(sourceTally(['R1', 'R2'], ALL).sources, 1);
  assert.equal(sourceTally(['R1', 'R3'], ALL).sources, 2);
});

test('a Reddit thread and a reply in it are one source', () => {
  assert.equal(sourceTally(['D1', 'D2'], ALL).sources, 1);
});

test('the same id listed twice is counted once', () => {
  assert.deepEqual(sourceTally(['R1', 'R1', 'R3'], ALL), { excerpts: 2, sources: 2 });
});

test('ids that are not evidence items (Gemini answers) are not counted as sources', () => {
  assert.deepEqual(sourceTally(['G1', 'GP', 'R1'], ALL), { excerpts: 1, sources: 1 });
});

test('the wording: excerpts shown only when they outnumber sources', () => {
  assert.equal(tallyText({ excerpts: 2, sources: 1 }), '2 excerpts from 1 independent source');
  assert.equal(tallyText({ excerpts: 3, sources: 3 }), '3 independent sources');
  assert.equal(tallyText({ excerpts: 1, sources: 1 }), '1 independent source');
});
