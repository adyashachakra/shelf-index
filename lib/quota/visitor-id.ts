import 'server-only';

// The per-visitor daily limit needs to recognise "the same visitor today" without storing who the visitor is.
//
// The identifier is a keyed hash (HMAC-SHA-256) of the quota day and the visitor's IP address, using a secret
// that exists only in the server's environment (SI_VISITOR_HASH_KEY). Without that secret, a stored identifier
// cannot be turned back into an IP address by trying every possible address, which an unkeyed hash allows
// (there are only about 4.3 billion IPv4 addresses). Because the day is part of the input, the same visitor gets
// a different identifier each day.
//
// The secret is stored only as a server-side environment variable. The application does not write the secret or
// the IP address to logs, Redis, API responses or anything the browser receives. Only the identifier is written to
// Redis: in the visitor counter's key name and in the audit's progress and reservation records (retention periods
// in lib/quota/reservations.ts and lib/config.ts; the privacy page lists them).
//
// Changing the identifier must not hand anyone a fresh allowance. Two kinds of earlier identifier are therefore
// still COUNTED (read, never written) when checking today's limit:
//   - SI_VISITOR_HASH_KEY_PREVIOUS, optional: the secret in use before a rotation. Keep it until the next daily
//     quota reset after rotating, then remove it.
//   - The legacy unkeyed identifier used before this change. TRANSITIONAL: it only matters on the day this code is
//     first deployed (identifiers include the day, and nothing writes legacy counters any more). Remove
//     legacyVisitorHash and its use once one full quota day has passed after the Production rollout.

export const VISITOR_KEY_ENV = 'SI_VISITOR_HASH_KEY';
export const VISITOR_KEY_PREVIOUS_ENV = 'SI_VISITOR_HASH_KEY_PREVIOUS';

const MIN_LENGTH = 32;
const MAX_LENGTH = 256;
const MIN_DISTINCT_CHARACTERS = 8;
/** Printable ASCII without spaces: hex, base64, base64url and generated passwords all fit. */
const ALLOWED_CHARACTERS = /^[\x21-\x7E]+$/;

/** A visitor-hash secret is missing or unusable. New audits are refused while this is the case. */
export class VisitorKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VisitorKeyError';
  }
}

type KeyState = { state: 'missing' } | { state: 'invalid'; why: string } | { state: 'ok'; value: string };

function readKey(name: string): KeyState {
  const value = (process.env[name] ?? '').trim();
  if (value === '') return { state: 'missing' };
  if (value.length < MIN_LENGTH) return { state: 'invalid', why: `it must be at least ${MIN_LENGTH} characters long` };
  if (value.length > MAX_LENGTH) return { state: 'invalid', why: `it must be at most ${MAX_LENGTH} characters long` };
  if (!ALLOWED_CHARACTERS.test(value)) return { state: 'invalid', why: 'it may only contain printable characters without spaces' };
  if (new Set(value).size < MIN_DISTINCT_CHARACTERS) return { state: 'invalid', why: 'it looks repetitive; use a randomly generated value' };
  return { state: 'ok', value };
}

/** "set", "missing" or "invalid" for SI_VISITOR_HASH_KEY alone. Never the value. For the health check. */
export function visitorKeyStatus(): 'set' | 'missing' | 'invalid' {
  const current = readKey(VISITOR_KEY_ENV).state;
  return current === 'ok' ? 'set' : current;
}

/**
 * "unset", "set" or "invalid" for SI_VISITOR_HASH_KEY_PREVIOUS alone (it is optional, so unset is normal). Never the
 * value. For the health check. Whether new audits may start is decided by visitorKeyProblem, which covers both.
 */
export function visitorPreviousKeyStatus(): 'unset' | 'set' | 'invalid' {
  const previous = readKey(VISITOR_KEY_PREVIOUS_ENV).state;
  return previous === 'ok' ? 'set' : previous === 'missing' ? 'unset' : 'invalid';
}

/** Why the visitor-hash secrets cannot be used, or null when they can. Names the variable, never its value. */
export function visitorKeyProblem(): string | null {
  const current = readKey(VISITOR_KEY_ENV);
  if (current.state === 'missing') return `${VISITOR_KEY_ENV} is not set.`;
  if (current.state === 'invalid') return `${VISITOR_KEY_ENV} is not usable: ${current.why}.`;
  const previous = readKey(VISITOR_KEY_PREVIOUS_ENV);
  if (previous.state === 'invalid') return `${VISITOR_KEY_PREVIOUS_ENV} is not usable: ${previous.why}.`;
  return null;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacId(secret: string, day: string, ip: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`shelf-index|visitor|v1|${day}|${ip}`));
  // "h1" marks the keyed format, so a keyed identifier can never equal a legacy one.
  return `h1${toHex(signature).slice(0, 32)}`;
}

/** TRANSITIONAL. Exactly the identifier used before this change (an unkeyed SHA-256). Read-only use; see the top. */
export async function legacyVisitorHash(day: string, ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`shelf-index|${day}|${ip}`));
  return toHex(digest).slice(0, 24);
}

export interface VisitorIds {
  /** The identifier this audit is counted under. */
  current: string;
  /** Earlier identifiers for the same visitor and day, counted against the limit but never written. */
  alsoCounts: string[];
}

/** The identifiers for this visitor on this quota day. Throws VisitorKeyError if the secrets are not usable. */
export async function visitorIds(day: string, ip: string): Promise<VisitorIds> {
  const problem = visitorKeyProblem();
  if (problem) throw new VisitorKeyError(problem);
  const current = readKey(VISITOR_KEY_ENV) as { state: 'ok'; value: string };
  const previous = readKey(VISITOR_KEY_PREVIOUS_ENV);
  const currentId = await hmacId(current.value, day, ip);
  const alsoCounts: string[] = [];
  if (previous.state === 'ok' && previous.value !== current.value) alsoCounts.push(await hmacId(previous.value, day, ip));
  alsoCounts.push(await legacyVisitorHash(day, ip));
  return { current: currentId, alsoCounts };
}
