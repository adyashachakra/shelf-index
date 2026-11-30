// Privacy tests: the keyed visitor identifier, how it fails when its secret is missing, that neither the secret
// nor the IP address reaches a response or a log, how long each piece is kept, and the 30-day cache of questions
// written for an "Other" category. Redis is REAL (local); Gemini, Tavily and YouTube are SIMULATED.
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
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
  legacyVisitorHash,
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

test('P2: the legacy identifier is exactly the old unkeyed SHA-256 and differs from the keyed one', async () => {
  const old = createHash('sha256').update(`shelf-index|${DAY}|${IP}`).digest('hex').slice(0, 24);
  assert.equal(await legacyVisitorHash(DAY, IP), old);
  const ids = await visitorIds(DAY, IP);
  assert.deepEqual(ids.alsoCounts, [old], 'without a previous secret, only the legacy identifier is also counted');
  assert.notEqual(ids.current, old);
});

test('P3: a previous secret adds its identifier to those counted; the same value twice is not counted twice', async () => {
  process.env.SI_VISITOR_HASH_KEY = KEY_B;
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_A;
  const ids = await visitorIds(DAY, IP);
  process.env.SI_VISITOR_HASH_KEY = KEY_A;
  delete process.env.SI_VISITOR_HASH_KEY_PREVIOUS;
  const underA = (await visitorIds(DAY, IP)).current;
  assert.deepEqual(ids.alsoCounts, [underA, await legacyVisitorHash(DAY, IP)]);
  process.env.SI_VISITOR_HASH_KEY_PREVIOUS = KEY_A;
  assert.equal((await visitorIds(DAY, IP)).alsoCounts.length, 1, 'a previous secret equal to the current one is ignored');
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
  assert.deepEqual(again.body, { status: 'cached', id: 'abcdefghij0123456789' }, 'saved reports do not need the secret');
});

test('P6: on the switch-over day, an audit already counted under the legacy identifier still uses up the allowance', async () => {
  const legacyKey = envKeys.visitor(today(), await legacyVisitorHash(today(), IP));
  await shim.raw('SET', legacyKey, '1', 'EX', '259200');
  const refused = await startAudit(input('Glowwell'), IP);
  assert.equal(refused.body.status, 'error');
  assert.equal(refused.body.status === 'error' && refused.body.code, 'visitor_limit');
  const keyed = envKeys.visitor(today(), (await visitorIds(today(), IP)).current);
  assert.equal(await shim.raw('EXISTS', keyed), 0, 'a refused start writes nothing under the new identifier');
  assert.equal(await shim.raw('GET', legacyKey), '1', 'the legacy counter is read, not changed');
  // Another visitor is unaffected.
  assert.equal((await startAudit(input('Glowwell'), '198.51.100.99')).body.status, 'started');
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
  const visitorKeys = (await allKeys()).filter((key) => key.startsWith('si:visitor:'));
  assert.deepEqual(visitorKeys, [envKeys.visitor(day, (await visitorIds(day, IP)).current)]);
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
  const legacy = await legacyVisitorHash(today(), IP);
  for (const [name, text] of [['start', startedText], ['refused', refusedText], ['status', statusText], ['health', healthText]]) {
    for (const secret of [KEY_A, IP, identifier, legacy]) assert.ok(!text.includes(secret), `${name} response leaks ${secret.slice(0, 6)}…`);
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
  for (const secret of [IP, KEY_A, (await visitorIds2(KEY_A)).current, await legacyVisitorHash(today(), IP)]) {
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
  const after = Number(await shim.raw('TTL', key));
  assert.ok(after > 0 && after <= 1000, `ttl after reuse ${after}`);
});

test('P14: on Preview, the visitor counter and the "Other" questions are kept under the Preview namespace', async () => {
  process.env.SI_KEY_NAMESPACE = 'preview';
  const started = await startAudit(input('Glowwell', 'other', 'Pet Hammocks'), IP);
  await advanceJob(started.body.status === 'started' ? started.body.id : '');
  const keys = await allKeys();
  assert.ok(keys.some((key) => key.startsWith('si:preview:visitor:')));
  assert.ok(keys.some((key) => key.startsWith('si:preview:questions:')));
  assert.ok(!keys.some((key) => key.startsWith('si:visitor:') || key.startsWith('si:questions:')), 'nothing under the Production names');
});
