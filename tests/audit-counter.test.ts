// The daily audit counter above the audit form (GET /api/limits, lib/quota/availability.ts).
// It must read the existing limit counters only, agree with the real start check, and give the real reset time.
import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { GET as limits } from '../app/api/limits/route';
import { envKeys, sharedKeys } from '../lib/cache/keys';
import { auditAvailability } from '../lib/quota/availability';
import { dayKey, monthKey, nextQuotaReset } from '../lib/quota/dates';
import { reserveAudit } from '../lib/quota/reservations';
import { visitorIds } from '../lib/quota/visitor-id';
import { resetThrottle } from '../lib/throttle';
import { startShim, type Shim } from './helpers/upstash-shim';

let shim: Shim;
const realLog = console.log;
const TZ = 'America/Los_Angeles';
const IP = '203.0.113.7';
const now = new Date('2026-12-17T01:00:00Z'); // 16 Dec, 5 pm Pacific

before(async () => {
  shim = await startShim(6399, 15); // this file's own Redis database; no other test file uses it
  process.env.UPSTASH_REDIS_REST_URL = shim.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = shim.token;
  process.env.SI_VISITOR_HASH_KEY = 'made-up-visitor-hash-key-for-tests-0001-a1b2c3';
  process.env.DAILY_SCAN_LIMIT = '2';
  process.env.PER_VISITOR_DAILY_LIMIT = '1';
  delete process.env.QUOTA_TIMEZONE;
  delete process.env.GEMINI_RPD;
  console.log = () => undefined;
});
beforeEach(async () => {
  await shim.flush();
  resetThrottle();
});
after(async () => {
  console.log = realLog;
  await shim.close();
});

async function visitorKey(): Promise<string> {
  const day = dayKey(TZ, now);
  return envKeys.visitor(day, (await visitorIds(day, IP)).current);
}

test('the reset is the next midnight Pacific, also across a daylight-saving change, and UTC for an unknown zone', () => {
  assert.equal(nextQuotaReset(TZ, now).toISOString(), '2026-12-17T08:00:00.000Z'); // midnight PST
  assert.equal(nextQuotaReset(TZ, new Date('2026-03-08T20:00:00Z')).toISOString(), '2026-03-09T07:00:00.000Z'); // PDT began that day
  assert.equal(nextQuotaReset(TZ, new Date('2026-11-01T20:00:00Z')).toISOString(), '2026-11-02T08:00:00.000Z'); // PST again
  assert.equal(nextQuotaReset('Not/AZone', now).toISOString(), '2026-12-18T00:00:00.000Z');
});

test('a fresh day: all audits left, nothing used, blocked by nothing, reset after midnight Pacific', async () => {
  const a = await auditAvailability(IP, now);
  assert.deepEqual(a, {
    siteLimit: 2,
    siteLeft: 2,
    visitorLimit: 1,
    visitorUsed: 0,
    blocked: null,
    resetAt: '2026-12-17T08:00:00.000Z',
    resetPhrase: 'after midnight Pacific time',
  });
});

test('reading availability writes nothing to Redis', async () => {
  shim.executed.length = 0;
  await auditAvailability(IP, now);
  const writes = shim.executed.filter(([c]) => !['GET', 'MGET', 'EXISTS', 'TTL', 'HGETALL', 'SELECT'].includes(String(c).toUpperCase()));
  assert.deepEqual(writes, []);
});

test('it agrees with the real reservation check: site count, the visitor\'s own audit, and a full day', async () => {
  const day = envKeys.auditDay(dayKey(TZ, now));
  await shim.raw('SET', day, '1');
  let a = await auditAvailability(IP, now);
  assert.equal(a?.siteLeft, 1);
  assert.equal(a?.blocked, null);

  await shim.raw('SET', await visitorKey(), '1');
  a = await auditAvailability(IP, now);
  assert.equal(a?.blocked, 'visitor');
  assert.equal(a?.visitorUsed, 1);
  const visitor = await visitorIds(dayKey(TZ, now), IP);
  assert.deepEqual(await reserveAudit('job-a', visitor.current, now), { ok: false, reason: 'visitor' });

  await shim.raw('SET', day, '2');
  a = await auditAvailability('198.51.100.9', now); // another visitor
  assert.equal(a?.blocked, 'daily');
  assert.equal(a?.siteLeft, 0);
  const other = await visitorIds(dayKey(TZ, now), '198.51.100.9');
  assert.deepEqual(await reserveAudit('job-b', other.current, now), { ok: false, reason: 'daily' });
});

test('a used-up monthly research budget is reported as blocked, with the start route\'s own message', async () => {
  await shim.raw('SET', sharedKeys.tavilyExhausted(monthKey(TZ, new Date())), '1');
  const response = await limits(new Request('https://shelf-index.test/api/limits', { headers: { 'x-forwarded-for': IP } }));
  const body = (await response.json()) as { blocked: string; message: string };
  assert.equal(body.blocked, 'monthly');
  assert.match(body.message, /research budget is used up/);
});

test('the route is read-only, never cached, and says "not available" rather than guessing when it cannot check', async () => {
  const ok = await limits(new Request('https://shelf-index.test/api/limits', { headers: { 'x-forwarded-for': IP } }));
  assert.equal(ok.headers.get('Cache-Control'), 'no-store');
  const body = (await ok.json()) as { available: boolean; siteLeft: number };
  assert.equal(body.available, true);
  assert.equal(body.siteLeft, 2);

  const key = process.env.SI_VISITOR_HASH_KEY;
  delete process.env.SI_VISITOR_HASH_KEY;
  try {
    const unknown = await limits(new Request('https://shelf-index.test/api/limits', { headers: { 'x-forwarded-for': IP } }));
    assert.deepEqual(await unknown.json(), { available: false });
  } finally {
    process.env.SI_VISITOR_HASH_KEY = key;
  }
});

test('the route is throttled per visitor so page views cannot eat the free Redis allowance', async () => {
  const call = () => limits(new Request('https://shelf-index.test/api/limits', { headers: { 'x-forwarded-for': '192.0.2.44' } }));
  for (let i = 0; i < 20; i++) assert.equal((await call()).status, 200);
  assert.equal((await call()).status, 429);
});
