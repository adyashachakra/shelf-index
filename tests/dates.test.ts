// Dates in the visitor's own time zone, with the zone name (Adyasha Chakra, 16 Dec 2026).
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatLocal, formatUtc, keptUntilIso } from '../lib/report/dates';

const AUDIT = '2026-12-17T03:37:12.000Z';

test('the date and time in the visitor zone, with the zone name', () => {
  assert.equal(formatLocal(AUDIT, 'America/New_York'), '16 Dec 2026, 10:37 PM EST', 'the day changes across zones');
  assert.equal(formatLocal('2026-07-01T14:05:00Z', 'America/New_York'), '1 Jul 2026, 10:05 AM EDT', 'summer time has its own name');
  assert.equal(formatLocal(AUDIT, 'Europe/London'), '17 Dec 2026, 3:37 AM GMT');
  assert.match(formatLocal(AUDIT, 'Asia/Kolkata'), /^17 Dec 2026, 9:07 AM (GMT\+5:30|IST)$/);
  assert.equal(formatUtc(AUDIT), '17 Dec 2026, 3:37 AM UTC');
});

test('a bad date shows nothing, never a made-up date', () => {
  assert.equal(formatLocal('not a date'), '');
  assert.equal(keptUntilIso('not a date'), null);
});

test('a report is kept 7 days from when it was made', () => {
  assert.equal(keptUntilIso(AUDIT), '2026-12-24T03:37:12.000Z');
});
