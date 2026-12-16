// A guarded GET for public web pages (task T2). Not used by any route yet: wiring it into an audit is a separate,
// owner-approved step.
//
// What it guarantees, each covered by tests/safe-fetch.test.ts:
//   - http and https only, default ports only, no user:password@ in the URL;
//   - every address a host name resolves to must be public (lib/net/address-policy.ts). The check runs inside the
//     connection's own DNS lookup, so the address that was checked is the address that is connected to: a second,
//     different DNS answer (DNS rebinding) cannot slip in between the check and the connection;
//   - IP-literal hosts are checked directly;
//   - redirects are followed by hand, at most MAX_REDIRECTS, and every hop is checked again from the start;
//   - one overall deadline, a response size cap (the body is read as a stream and cut off), an allow-list of
//     content types, no compressed bodies (so a small response cannot expand into a huge one), no cookies,
//     GET only, no JavaScript is ever run;
//   - it never throws: every outcome is a SafeFetchResult.
//
// Page content is untrusted input. Callers must treat `body` as data and never as instructions or markup to render.

import 'server-only';
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { isPublicAddress } from './address-policy';

export const SAFE_FETCH_USER_AGENT = 'ShelfIndexBot/1.0 (+https://shelf-index-psi.vercel.app/)';
export const MAX_REDIRECTS = 3;
export const DEFAULT_TIMEOUT_MS = 8_000;
export const DEFAULT_MAX_BYTES = 1_000_000;
export const DEFAULT_CONTENT_TYPES: readonly string[] = [
  'text/html',
  'application/xhtml+xml',
  'text/plain',
  'application/xml',
  'text/xml',
  'application/ld+json',
];

export type SafeFetchFailure =
  | 'invalid_url'
  | 'protocol_not_allowed'
  | 'credentials_in_url'
  | 'port_not_allowed'
  | 'address_not_allowed'
  | 'dns_failed'
  | 'too_many_redirects'
  | 'redirect_without_location'
  | 'timeout'
  | 'too_large'
  | 'content_type_not_allowed'
  | 'encoding_not_supported'
  | 'network_error';

export type SafeFetchResult =
  | {
      ok: true;
      /** The URL the body came from, after redirects. */
      url: string;
      status: number;
      contentType: string;
      body: string;
      bytes: number;
      /** Every URL visited before the final one, in order. */
      redirects: string[];
    }
  | { ok: false; reason: SafeFetchFailure; detail: string; url: string; status?: number; redirects: string[] };

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  /** Lower-case media types (no parameters) the caller accepts. */
  contentTypes?: readonly string[];
}

/** Dependencies that tests replace. Production code uses `safeFetch`, which always runs the strict defaults. */
export interface SafeFetchDeps {
  lookup: (hostname: string, callback: (err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void) => void;
  isAllowedAddress: (ip: string) => boolean;
  allowedPorts: readonly number[];
}

const STRICT_DEPS: SafeFetchDeps = {
  lookup: (hostname, callback) => dnsLookup(hostname, { all: true, verbatim: true }, callback),
  isAllowedAddress: isPublicAddress,
  allowedPorts: [80, 443],
};

class Refused extends Error {
  constructor(readonly reason: SafeFetchFailure, detail: string) {
    super(detail);
  }
}

function defaultPort(protocol: string): number {
  return protocol === 'https:' ? 443 : 80;
}

/** Checks one URL before any connection. Returns the parsed URL or throws Refused. */
function checkUrl(raw: string, deps: SafeFetchDeps): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Refused('invalid_url', 'The address is not a valid URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Refused('protocol_not_allowed', `Only http and https are allowed (got ${url.protocol}).`);
  }
  if (url.username || url.password) {
    throw new Refused('credentials_in_url', 'URLs with a user name or password are not fetched.');
  }
  const port = url.port ? Number(url.port) : defaultPort(url.protocol);
  if (!deps.allowedPorts.includes(port)) {
    throw new Refused('port_not_allowed', `Port ${port} is not allowed.`);
  }
  const host = url.hostname.startsWith('[') ? url.hostname.slice(1, -1) : url.hostname;
  if (isIP(host) && !deps.isAllowedAddress(host)) {
    throw new Refused('address_not_allowed', `The address ${host} is not a public address.`);
  }
  return url;
}

/** The lookup handed to the socket: resolves, refuses if ANY answer is not public, connects to the first answer. */
function guardedLookup(deps: SafeFetchDeps): LookupFunction {
  return ((hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
    deps.lookup(hostname, (err, addresses) => {
      if (err || !addresses || addresses.length === 0) {
        const e = new Refused('dns_failed', `Could not resolve ${hostname}.`);
        callback(e);
        return;
      }
      const blocked = addresses.find((a) => !deps.isAllowedAddress(a.address));
      if (blocked) {
        callback(new Refused('address_not_allowed', `${hostname} resolves to ${blocked.address}, which is not a public address.`));
        return;
      }
      if (options && options.all) callback(null, addresses);
      else callback(null, addresses[0].address, addresses[0].family);
    });
  }) as unknown as LookupFunction;
}

interface Hop {
  status: number;
  location?: string;
  contentType: string;
  body?: string;
  bytes: number;
}

function requestOnce(url: URL, deps: SafeFetchDeps, opts: Required<SafeFetchOptions>, signal: AbortSignal): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(
      url,
      {
        method: 'GET',
        lookup: guardedLookup(deps),
        signal,
        agent: false,
        headers: {
          'User-Agent': SAFE_FETCH_USER_AGENT,
          Accept: opts.contentTypes.join(', '),
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (status >= 300 && status < 400 && status !== 304) {
          res.resume();
          resolve({ status, location: res.headers.location, contentType, bytes: 0 });
          return;
        }
        const encoding = String(res.headers['content-encoding'] ?? 'identity').trim().toLowerCase();
        if (encoding !== '' && encoding !== 'identity') {
          res.destroy();
          reject(new Refused('encoding_not_supported', `Compressed responses (${encoding}) are not read.`));
          return;
        }
        if (!opts.contentTypes.includes(contentType)) {
          res.destroy();
          reject(new Refused('content_type_not_allowed', `Content type "${contentType || 'none'}" is not read.`));
          return;
        }
        const declared = Number(res.headers['content-length']);
        if (Number.isFinite(declared) && declared > opts.maxBytes) {
          res.destroy();
          reject(new Refused('too_large', `The response is larger than ${opts.maxBytes} bytes.`));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > opts.maxBytes) {
            res.destroy();
            reject(new Refused('too_large', `The response is larger than ${opts.maxBytes} bytes.`));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const body = new TextDecoder('utf-8').decode(Buffer.concat(chunks));
          resolve({ status, contentType, body, bytes });
        });
        res.on('error', (e) => reject(e));
      },
    );
    req.on('error', (e) => reject(e));
    req.end();
  });
}

function failure(e: unknown, url: string, redirects: string[], timedOut: boolean): SafeFetchResult {
  if (timedOut) return { ok: false, reason: 'timeout', detail: 'The site did not answer in time.', url, redirects };
  // The lookup's Refused error can arrive wrapped by the socket layer; look one level down too.
  const refused = e instanceof Refused ? e : (e as { cause?: unknown })?.cause instanceof Refused ? ((e as { cause: Refused }).cause) : null;
  if (refused) return { ok: false, reason: refused.reason, detail: refused.message, url, redirects };
  const message = e instanceof Error ? e.message : String(e);
  return { ok: false, reason: 'network_error', detail: message.slice(0, 200), url, redirects };
}

/** Testing seam: the same fetch with replaceable DNS, address rule and ports. Do not call this from app code. */
export function createSafeFetchForTests(deps: SafeFetchDeps) {
  return (raw: string, options: SafeFetchOptions = {}) => run(raw, options, deps);
}

async function run(raw: string, options: SafeFetchOptions, deps: SafeFetchDeps): Promise<SafeFetchResult> {
  const opts: Required<SafeFetchOptions> = {
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    maxBytes: options.maxBytes ?? DEFAULT_MAX_BYTES,
    contentTypes: (options.contentTypes ?? DEFAULT_CONTENT_TYPES).map((t) => t.toLowerCase()),
  };
  const redirects: string[] = [];
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs);
  let current = raw;
  try {
    for (let hop = 0; ; hop++) {
      const url = checkUrl(current, deps);
      const res = await requestOnce(url, deps, opts, controller.signal);
      if (res.status >= 300 && res.status < 400 && res.status !== 304) {
        if (!res.location) throw new Refused('redirect_without_location', 'A redirect gave no new address.');
        if (hop >= MAX_REDIRECTS) throw new Refused('too_many_redirects', `More than ${MAX_REDIRECTS} redirects.`);
        redirects.push(url.toString());
        current = new URL(res.location, url).toString();
        continue;
      }
      return {
        ok: true,
        url: url.toString(),
        status: res.status,
        contentType: res.contentType,
        body: res.body ?? '',
        bytes: res.bytes,
        redirects,
      };
    }
  } catch (e) {
    return failure(e, current, redirects, timedOut);
  } finally {
    clearTimeout(timer);
  }
}

/** Fetches one public web page under the strict rules above. */
export function safeFetch(raw: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  return run(raw, options, STRICT_DEPS);
}
