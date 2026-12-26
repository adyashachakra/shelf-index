// Privacy tests: the keyed visitor identifier, how it fails when its secret is missing, that neither the secret
// nor the IP address reaches a response or a log, how long each piece is kept, and the 30-day cache of questions
// written for an "Other" category. Redis is REAL (local); Gemini, Tavily and YouTube are SIMULATED.
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test, { after, before, beforeEach } from 'node:test';
import { GET as status } from '../app/api/audits/[id]/route';
import { POST as start } from '../app/api/audits/route';
import { GET as health } from '../app/api/health/route';
import { advanceJob, startAudit } from '../lib/audit/pipeline';
import { QUESTION_BANK_VERSION } from '../lib/audit/questions';
import { envKeys } from '../lib/cache/keys';
import { saveReport } from '../lib/cache/reports';
import { config } from '../lib/config';
import { brandKey } from '../lib/evidence/brand-match';
import { dayKey } from '../lib/quota/dates';
import {
  VisitorKeyError,
  visitorIds,
  visitorKeyProblem,
  visitorKeyStatus,
  visitorPreviousKeyStatus,
} from '../lib/quota/visitor-id';
import { EXAMPLE_REPORT } from '../lib/report/example-report';
import { resetThrottle } from '../lib/throttle';
import { validateAuditInput } from '../lib/validation/input';
import { installMockFetch, newMockState } from './helpers/mock-apis';
import { startShim, type Shim } from './helpers/upstash-shim';

const KEY_A = 'made-up-visitor-hash-key-for-tests-0001-a1b2c3';
const KEY_B = 'another-made-up-visitor-hash-key-0002-z9y8x7';
const IP = '198.51.100.23';
const DAY = '2026-11-28';

let shim: Shim;
let restoreFetch: () => void;
const realLog = console.log;
let logged: string[] = [];

before(async () => {
  shim = await startShim(6399, 14);
  process.env.UPSTASH_REDIS_REST_URL = shim.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = shim.token;
  process.env.GEMINI_API_KEY = 'made-up-gemini-value-for-tests-0001';
  process.env.TAVILY_API_KEY = 'made-up-tavily-value-for-tests-0002';
  process.env.YOUTUBE_API_KEY = 'made-up-youtube-value-for-tests-0003';
  restoreFetch = installMockFetch(newMockState(), shim.url);
  console.log = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
});
after(async () => {
  console.log = realLog;
  restoreFetch();
  await shim.close();
});
beforeEach(async () => {
  await shim.flush();
  resetThrottle();
  logged = [];
  process.env.SI_VISITOR_HASH_KEY = KEY_A;
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  delete process.env.SI_KEY_NAMESPACE;
  delete process.env.VERCEL_ENV;
  delete process.env.GEMINI_RPM;
  delete process.env.GEMINI_RPD;
  process.env.DAILY_SCAN_LIMIT = '5';
  process.env.PER_VISITOR_DAILY_LIMIT = '1';
});

function input(brand: string, category = 'skincare', customCategory?: string) {
  const parsed = validateAuditInput({ brand, category, customCategory });
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.value;
}
function startRequest(body: unknown, ip: string): Request {
  return new Request('https://shelf-index.test/api/audits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` },
    body: JSON.stringify(body),
  });
}
const today = (): string => dayKey(config.quotaTimezone());
const allKeys = async (): Promise<string[]> => ((await shim.raw('KEYS', '*')) as string[]).sort();
/**
 * The unkeyed identifier V1.0 used (SHA-256 of "shelf-index|day|ip", first 24 hex characters), computed here
 * independently of the application. Since V1.2 the application neither creates nor reads it.
 */
const oldUnkeyedId = (day: string, ip: string): string =>
  createHash('sha256').update(`shelf-index|${day}|${ip}`).digest('hex').slice(0, 24);

// ---------------------------------------------------------------------------------------------------------------
// The identifier itself
// ---------------------------------------------------------------------------------------------------------------

test('P1: the identifier is an HMAC-SHA-256 of the day and IP under the secret; stable within a day, different across days, IPs and secrets', async () => {
  const { current } = await visitorIds(DAY, IP);
  const expected = `h1${createHmac('sha256', KEY_A).update(`shelf-index|visitor|v1|${DAY}|${IP}`).digest('hex').slice(0, 32)}`;
  assert.equal(current, expected, 'matches an independent HMAC computation');
  assert.match(current, /^h1[0-9a-f]{32}$/);
  assert.equal((await visitorIds(DAY, IP)).current, current, 'same visitor, same day: same identifier');
  assert.notEqual((await visitorIds('2026-11-29', IP)).current, current, 'next day: a different identifier');
  assert.notEqual((await visitorIds(DAY, '198.51.100.24')).current, current, 'another IP: a different identifier');
  process.env.SI_VISITOR_HASH_KEY = KEY_B;
  assert.notEqual((await visitorIds(DAY, IP)).current, current, 'another secret: a different identifier');
  for (const leak of [IP, KEY_A, KEY_B]) assert.ok(!current.includes(leak), `identifier contains ${leak}`);
});

test('P2: the V1.0 unkeyed identifier is neither created nor counted', async () => {
  const old = oldUnkeyedId(DAY, IP);
  const ids = await visitorIds(DAY, IP);
  assert.ok(!ids.alsoCounts.includes(old), 'the V1.0 identifier is not among those counted');
  assert.deepEqual(ids.alsoCounts, [], 'without a previous secret, no other identifier is counted');
  assert.notEqual(ids.current, old, 'the keyed identifier is not the V1.0 one');
});

test('P3: a previous secret adds its identifier to those counted; the same value twice is not counted twice', async () => {
  process.env.SI_VISITOR_HASH_KEY = KEY_B;
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_A;
  const ids = await visitorIds(DAY, IP);
  process.env.SI_VISITOR_HASH_KEY = KEY_A;
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  const underA = (await visitorIds(DAY, IP)).current;
  assert.deepEqual(ids.alsoCounts, [underA], 'exactly the identifier made with the previous secret');
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_A;
  assert.deepEqual((await visitorIds(DAY, IP)).alsoCounts, [], 'a previous secret equal to the current one is ignored');
});

test('P4: a missing or invalid secret is reported by name, never by value, and no identifier is produced', async () => {
  const cases: [string | undefined, string | undefined, RegExp][] = [
    [undefined, undefined, /SI_VISITOR_HASH_KEY is not set/],
    ['   ', undefined, /SI_VISITOR_HASH_KEY is not set/],
    ['too-short-value-1234', undefined, /at least 32 characters/],
    ['has spaces in it so it is not a usable secret value', undefined, /printable characters without spaces/],
    ['abababababababababababababababababababab', undefined, /repetitive/],
    ['x'.repeat(20) + 'Q'.repeat(300), undefined, /at most 256/],
    [KEY_A, 'short-previous', /SI_VISITOR_HASH_KEY_PREVIOUS is not usable/],
  ];
  for (const [current, previous, message] of cases) {
    if (current === undefined) delete process.env.SI_VISITOR_HASH_KEY;
    else process.env.SI_VISITOR_HASH_KEY = current;
    if (previous === undefined) delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
    else process.env.SI_VISITOR_HASH_KEY_PREVIOUS = previous;
    const problem = visitorKeyProblem();
    assert.ok(problem && message.test(problem), `${problem}`);
    for (const value of [current, previous]) if (value && value.trim()) assert.ok(!problem.includes(value), 'the value is never echoed');
    // Each variable's own status names the one that is wrong (see P15 for the health response).
    if (previous === undefined) assert.notEqual(visitorKeyStatus(), 'set');
    else {
      assert.equal(visitorKeyStatus(), 'set', 'a valid current key is not labelled invalid because of the previous key');
      assert.equal(visitorPreviousKeyStatus(), 'invalid');
    }
    await assert.rejects(visitorIds(DAY, IP), VisitorKeyError);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// Fail-safe behaviour and quota continuity
// ---------------------------------------------------------------------------------------------------------------

test('P5: without the secret no new audit starts and nothing is written, while a saved report is still served', async () => {
  delete process.env.SI_VISITOR_HASH_KEY;
  const response = await start(startRequest({ brand: 'Glowwell', category: 'skincare' }, IP));
  assert.equal(response.status, 503);
  const body = (await response.json()) as { code: string };
  assert.equal(body.code, 'setup');
  assert.deepEqual(await allKeys(), [], 'no slot, counter, lock or reservation was written');
  assert.ok(logged.some((line) => line.includes('start_blocked_setup') && line.includes('SI_VISITOR_HASH_KEY')));

  const cached = input('Glowwell');
  await saveReport({ ...EXAMPLE_REPORT, id: 'abcdefghij0123456789' }, cached.cacheKey);
  const again = await startAudit(cached, IP);
  assert.deepEqual(again.body, { status: 'cached', id: 'abcdefghij0123456789', createdAt: EXAMPLE_REPORT.createdAt }, 'saved reports do not need the secret');
});

test('P6: a counter under the V1.0 unkeyed identifier no longer limits the visitor', async () => {
  // PER_VISITOR_DAILY_LIMIT is 1 here, so this V1.0-style counter is at the limit. V1.1 counted it; V1.2 does not.
  const oldKey = envKeys.visitor(today(), oldUnkeyedId(today(), IP));
  await shim.raw('SET', oldKey, '1', 'EX', '259200');
  const started = await startAudit(input('Glowwell'), IP);
  assert.equal(started.body.status, 'started', 'the V1.0 counter does not use up the allowance');
  const keyed = envKeys.visitor(today(), (await visitorIds(today(), IP)).current);
  assert.equal(await shim.raw('GET', keyed), '1', 'the audit is counted under the keyed identifier');
  assert.equal(await shim.raw('GET', oldKey), '1', 'the V1.0 counter is not changed');
  assert.ok(Number(await shim.raw('TTL', oldKey)) > 259200 - 60, 'the V1.0 counter keeps its own expiry (not touched)');
  // The keyed counter now enforces the limit as usual, and another visitor is unaffected.
  const refused = await startAudit(input('Another Brand'), IP);
  assert.equal(refused.body.status === 'error' && refused.body.code, 'visitor_limit');
  // A different brand, because a second request for a brand already being audited joins that audit instead.
  assert.equal((await startAudit(input('Third Brand'), '198.51.100.99')).body.status, 'started');
});

test('P7: rotating the secret with SI_VISITOR_HASH_KEY_PREVIOUS keeps the day\'s allowance; replacing it outright would not', async () => {
  assert.equal((await startAudit(input('Glowwell'), IP)).body.status, 'started');
  // Rotation done as documented: the old secret moves to PREVIOUS.
  process.env.SI_VISITOR_HASH_KEY = KEY_B;
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_A;
  const refused = await startAudit(input('Another Brand'), IP);
  assert.equal(refused.body.status === 'error' && refused.body.code, 'visitor_limit');
  // Why the runbook needs PREVIOUS: without it the visitor would get one more audit that day (bounded by the daily limit).
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  assert.equal((await startAudit(input('Third Brand'), IP)).body.status, 'started');
});

test('P8: only the keyed identifier is written; earlier identifiers are never written', async () => {
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_B;
  assert.equal((await startAudit(input('Glowwell'), IP)).body.status, 'started');
  const day = today();
  const keys = await allKeys();
  const visitorKeys = keys.filter((key) => key.startsWith('si:visitor:'));
  assert.deepEqual(visitorKeys, [envKeys.visitor(day, (await visitorIds(day, IP)).current)]);
  // Neither the previous-secret identifier nor the V1.0 identifier appears in any key name.
  process.env.SI_VISITOR_HASH_KEY = KEY_B;
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  const underPrevious = (await visitorIds(day, IP)).current;
  for (const earlier of [underPrevious, oldUnkeyedId(day, IP)]) {
    assert.ok(!keys.some((key) => key.includes(earlier)), `no key is named after ${earlier.slice(0, 6)}…`);
  }
});

test('B2-1: the V1.0 identifier function is gone and the module computes no unkeyed hash', async () => {
  const visitorModule: Record<string, unknown> = await import('../lib/quota/visitor-id');
  assert.ok(!('legacyVisitorHash' in visitorModule), 'legacyVisitorHash is no longer exported');
  const source = readFileSync(new URL('../lib/quota/visitor-id.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /legacyVisitorHash/, 'no reference to the removed function remains');
  assert.doesNotMatch(source, /\.digest\(\s*['"]SHA-256['"]/, 'no unkeyed SHA-256 digest is computed');
  assert.match(source, /crypto\.subtle\.sign\(\s*'HMAC'/, 'the keyed HMAC is still used');
});

test('B2-2: nothing stored in Redis holds the V1.0 identifier', async () => {
  // This scans every key, so it must only ever run against the isolated local test database
  // (local Redis on port 6399, database 14 for this file, emptied before each test).
  assert.match(shim.url, /^http:\/\/127\.0\.0\.1:\d+$/, 'the Redis REST shim is local');
  assert.equal(process.env.UPSTASH_REDIS_REST_URL, shim.url, 'the application talks to the local shim only');

  const started = await startAudit(input('Glowwell'), IP);
  assert.equal(started.body.status, 'started');
  if (started.body.status === 'started') for (let i = 0; i < 3; i += 1) await advanceJob(started.body.id);

  const oldId = oldUnkeyedId(today(), IP);
  // The application uses exactly these Redis data types (lib/clients/redis.ts and lib/quota/scripts.ts):
  // strings (SET, INCR…), hashes (HSET, HINCRBY) and one sorted set (ZADD). Any other type fails this test so that
  // a new type cannot be skipped silently; extend the reader below if one is added.
  const readers: Record<string, (key: string) => Promise<unknown>> = {
    string: (key) => shim.raw('GET', key),
    hash: (key) => shim.raw('HGETALL', key),
    zset: (key) => shim.raw('ZRANGE', key, '0', '-1', 'WITHSCORES'),
  };
  const inspected = new Map<string, number>();
  for (const key of await allKeys()) {
    assert.ok(!key.includes(oldId), `key name ${key} contains the V1.0 identifier`);
    const type = String(await shim.raw('TYPE', key));
    const read = readers[type];
    assert.ok(read, `key ${key} has Redis type "${type}", which this test does not inspect yet`);
    const content = JSON.stringify(await read(key));
    assert.ok(!content.includes(oldId), `the ${type} stored at ${key} contains the V1.0 identifier`);
    inspected.set(type, (inspected.get(type) ?? 0) + 1);
  }
  for (const type of Object.keys(readers)) {
    assert.ok((inspected.get(type) ?? 0) > 0, `at least one ${type} key was inspected (coverage is real)`);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// No secret or raw identifier in responses or logs
// ---------------------------------------------------------------------------------------------------------------

test('P9: responses, the progress snapshot and the health check never contain the secret, the IP or the identifier', async () => {
  const startedResponse = await start(startRequest({ brand: 'Glowwell', category: 'skincare' }, IP));
  const startedText = await startedResponse.text();
  const id = (JSON.parse(startedText) as { id: string }).id;
  const refusedText = await (await start(startRequest({ brand: 'Other Brand', category: 'skincare' }, IP))).text();
  await advanceJob(id);
  const statusText = await (await status(new Request('https://shelf-index.test/'), { params: Promise.resolve({ id }) })).text();
  const healthText = await (await health()).text();
  const identifier = (await visitorIds(today(), IP)).current;
  const oldId = oldUnkeyedId(today(), IP);
  for (const [name, text] of [['start', startedText], ['refused', refusedText], ['status', statusText], ['health', healthText]]) {
    for (const secret of [KEY_A, IP, identifier, oldId]) assert.ok(!text.includes(secret), `${name} response leaks ${secret.slice(0, 6)}…`);
  }
  assert.equal((JSON.parse(healthText) as { environment: Record<string, string> }).environment.SI_VISITOR_HASH_KEY, 'set');
});

test('P10: the health check reports a missing secret as not ready, without echoing anything', async () => {
  process.env.SI_VISITOR_HASH_KEY = 'short';
  const realNow = Date.now;
  Date.now = () => realNow() + 3_600_000; // past the health check's one-minute reuse
  try {
    const text = await (await health()).text();
    const body = JSON.parse(text) as { ok: boolean; environment: Record<string, string>; notes: string[] };
    assert.equal(body.ok, false);
    assert.equal(body.environment.SI_VISITOR_HASH_KEY, 'invalid');
    assert.equal(body.environment.SI_VISITOR_HASH_KEY_PREVIOUS, 'unset');
    assert.ok(body.notes.some((note) => note.includes('SI_VISITOR_HASH_KEY is not usable')));
    assert.ok(!text.includes('"short"'));
  } finally {
    Date.now = realNow;
  }
});

test('P15: the health check reports the current and previous keys separately; an unusable previous key still blocks new audits', async () => {
  type Health = { ok: boolean; environment: Record<string, string>; notes: string[] };
  const realNow = Date.now;
  let hours = 10; // each call jumps past the health check's one-minute reuse and past P10's call
  const check = async (): Promise<{ text: string; body: Health }> => {
    hours += 2;
    const offset = hours * 3_600_000;
    Date.now = () => realNow() + offset;
    try {
      const text = await (await health()).text();
      return { text, body: JSON.parse(text) as Health };
    } finally {
      Date.now = realNow;
    }
  };
  const visitorNotes = (body: Health) => body.notes.filter((note) => note.includes('SI_VISITOR_HASH_KEY'));
  const BAD_PREVIOUS = 'previous-but-too-short-0123';

  // Current valid, previous invalid: only the previous key is labelled invalid, and the deployment is not ready.
  process.env.SI_VISITOR_HASH_KEY = KEY_A;
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = BAD_PREVIOUS;
  let { text, body } = await check();
  assert.equal(body.environment.SI_VISITOR_HASH_KEY, 'set');
  assert.equal(body.environment.SI_VISITOR_HASH_KEY_PREVIOUS, 'invalid');
  assert.equal(body.ok, false);
  assert.equal(visitorNotes(body).length, 1);
  assert.match(visitorNotes(body)[0], /^SI_VISITOR_HASH_KEY_PREVIOUS is not usable/);
  for (const secret of [KEY_A, BAD_PREVIOUS]) assert.ok(!text.includes(secret), 'no key value in the health response');
  // Fail-closed is unchanged: no new audit starts and nothing is written.
  const blocked = await start(startRequest({ brand: 'Glowwell', category: 'skincare' }, IP));
  assert.equal(blocked.status, 503);
  assert.equal(((await blocked.json()) as { code: string }).code, 'setup');
  assert.deepEqual(await allKeys(), []);

  // Both valid (during a rotation): both "set", ready, no visitor-key note.
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_B;
  ({ text, body } = await check());
  assert.equal(body.environment.SI_VISITOR_HASH_KEY, 'set');
  assert.equal(body.environment.SI_VISITOR_HASH_KEY_PREVIOUS, 'set');
  assert.equal(body.ok, true);
  assert.deepEqual(visitorNotes(body), []);
  for (const secret of [KEY_A, KEY_B]) assert.ok(!text.includes(secret));

  // Normal operation: previous unset.
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  ({ body } = await check());
  assert.equal(body.environment.SI_VISITOR_HASH_KEY, 'set');
  assert.equal(body.environment.SI_VISITOR_HASH_KEY_PREVIOUS, 'unset');
  assert.equal(body.ok, true);

  // Current missing, previous valid: the current key is the one reported.
  delete process.env.SI_VISITOR_HASH_KEY;
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_B;
  ({ text, body } = await check());
  assert.equal(body.environment.SI_VISITOR_HASH_KEY, 'missing');
  assert.equal(body.environment.SI_VISITOR_HASH_KEY_PREVIOUS, 'set');
  assert.equal(body.ok, false);
  assert.match(visitorNotes(body)[0], /^SI_VISITOR_HASH_KEY is not set/);
  assert.ok(!text.includes(KEY_B));
});

test('P11: logs from starting, refusing and running an audit never contain the IP, the secret or the identifier', async () => {
  const started = await startAudit(input('Glowwell'), IP);
  assert.equal(started.body.status, 'started');
  await startAudit(input('Other Brand'), IP);
  if (started.body.status === 'started') for (let i = 0; i < 4; i += 1) await advanceJob(started.body.id);
  delete process.env.SI_VISITOR_HASH_KEY;
  await start(startRequest({ brand: 'Third Brand', category: 'skincare' }, IP));
  const all = logged.join('\n');
  assert.ok(logged.length > 3, 'the flow produced log lines to inspect');
  for (const secret of [IP, KEY_A, (await visitorIds2(KEY_A)).current, oldUnkeyedId(today(), IP)]) {
    assert.ok(!all.includes(secret), `a log line contains ${secret.slice(0, 6)}…`);
  }
});
async function visitorIds2(secret: string) {
  const saved = process.env.SI_VISITOR_HASH_KEY;
  process.env.SI_VISITOR_HASH_KEY = secret;
  try {
    return await visitorIds(today(), IP);
  } finally {
    if (saved === undefined) delete process.env.SI_VISITOR_HASH_KEY;
    else process.env.SI_VISITOR_HASH_KEY = saved;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Retention
// ---------------------------------------------------------------------------------------------------------------

test('P12: retention of the identifier: visitor counter up to 3 days, audit progress about 26 hours, reservation record 45 days', async () => {
  const started = await startAudit(input('Glowwell'), IP);
  assert.equal(started.body.status, 'started');
  const id = started.body.status === 'started' ? started.body.id : '';
  const identifier = (await visitorIds(today(), IP)).current;
  const ttl = async (key: string) => Number(await shim.raw('TTL', key));
  const visitorKey = envKeys.visitor(today(), identifier);
  assert.ok((await ttl(visitorKey)) > 3 * 86400 - 60 && (await ttl(visitorKey)) <= 3 * 86400);
  const reservation = envKeys.reservation(id);
  assert.equal(await shim.raw('HGET', reservation, 'k_visitor'), visitorKey, 'the reservation record holds the identifier');
  assert.ok((await ttl(reservation)) > 45 * 86400 - 60 && (await ttl(reservation)) <= 45 * 86400);
  const job = envKeys.job(id);
  assert.ok(String(await shim.raw('HGET', job, 'meta')).includes(identifier), 'the audit progress record holds it too');
  assert.ok((await ttl(job)) > 26 * 3600 - 60 && (await ttl(job)) <= 26 * 3600);
  // Every key containing the identifier expires automatically.
  for (const key of await allKeys()) {
    const value = String((await shim.raw('TYPE', key)) === 'string' ? await shim.raw('GET', key) : JSON.stringify(await shim.raw('HGETALL', key)));
    if (key.includes(identifier) || value.includes(identifier)) assert.ok((await ttl(key)) > 0, `${key} has no expiry`);
  }
});

test('P13: "Other" category questions: cached for 30 days with an automatic expiry, holding only the questions, and reads do not extend it', async () => {
  const started = await startAudit(input('Glowwell', 'other', 'Pet Hammocks'), IP);
  assert.equal(started.body.status, 'started');
  // Since format 12 the brand profile runs first and the questions second, so two steps reach the questions.
  await advanceJob(started.body.status === 'started' ? started.body.id : '');
  await advanceJob(started.body.status === 'started' ? started.body.id : '');
  const key = envKeys.questions(QUESTION_BANK_VERSION, brandKey('Pet Hammocks'));
  assert.equal(key, `si:questions:${QUESTION_BANK_VERSION}:pet-hammocks`, 'the key holds the normalised category text');
  const ttl = Number(await shim.raw('TTL', key));
  assert.ok(ttl > 30 * 86400 - 60 && ttl <= 30 * 86400, `ttl ${ttl}`);
  const stored = JSON.parse(String(await shim.raw('GET', key))) as Record<string, unknown>[];
  assert.ok(stored.length >= 6);
  for (const entry of stored) assert.deepEqual(Object.keys(entry).sort(), ['id', 'intent', 'text']);
  const text = JSON.stringify(stored);
  for (const absent of ['Glowwell', IP, (await visitorIds(today(), IP)).current]) assert.ok(!text.includes(absent), `cached questions contain ${absent}`);

  // A later audit in the same category reuses the questions and does not reset the clock.
  await shim.raw('EXPIRE', key, '1000');
  const second = await startAudit(input('Another Brand', 'other', 'pet hammocks'), '198.51.100.77');
  await advanceJob(second.body.status === 'started' ? second.body.id : '');
  await advanceJob(second.body.status === 'started' ? second.body.id : '');
  const after = Number(await shim.raw('TTL', key));
  assert.ok(after > 0 && after <= 1000, `ttl after reuse ${after}`);
});

test('P14: on Preview, the visitor counter and the "Other" questions are kept under the Preview namespace', async () => {
  process.env.SI_KEY_NAMESPACE = 'preview';
  const started = await startAudit(input('Glowwell', 'other', 'Pet Hammocks'), IP);
  // The profile step, then the questions step (format 12 order).
  await advanceJob(started.body.status === 'started' ? started.body.id : '');
  await advanceJob(started.body.status === 'started' ? started.body.id : '');
  const keys = await allKeys();
  assert.ok(keys.some((key) => key.startsWith('si:preview:visitor:')));
  assert.ok(keys.some((key) => key.startsWith('si:preview:questions:')));
  assert.ok(!keys.some((key) => key.startsWith('si:visitor:') || key.startsWith('si:questions:')), 'nothing under the Production names');
});
