// robots.txt parsing and matching (task T3). Pure functions: no network, no I/O.
//
// Follows RFC 9309 (Robots Exclusion Protocol):
//   - a group starts with one or more `user-agent` lines and holds the `allow` / `disallow` lines after them;
//   - a crawler obeys the group whose user-agent token matches its product token (case-insensitive); several
//     matching groups are combined; with no match it obeys the `*` group; with neither, everything is allowed;
//   - within the group the most specific (longest) matching rule wins; on a tie, `allow` wins;
//   - `*` matches any run of characters and `$` anchors the end of the path;
//   - an empty `disallow:` allows everything; /robots.txt itself is always allowed;
//   - parsers must read at least 500 KiB; we read exactly that much and say when the file was cut;
//   - a 4xx response means "no rules" (allow all); a 5xx or unreachable file means "disallow all".
// `sitemap` lines are collected wherever they appear. Unknown lines (crawl-delay, host…) are kept as counts only.

export const ROBOTS_MAX_BYTES = 500 * 1024;

export interface RobotsRule {
  type: 'allow' | 'disallow';
  /** The path pattern exactly as written. */
  pattern: string;
  /** 1-based line number in the file, so a report can quote the deciding line. */
  line: number;
}

export interface RobotsGroup {
  /** Lower-cased user-agent tokens of this group. */
  agents: string[];
  rules: RobotsRule[];
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
  /** Lines that were not understood (not counted: comments and blank lines). */
  ignoredLines: number;
  /** True when the file was longer than ROBOTS_MAX_BYTES and the rest was not read. */
  truncated: boolean;
}

export type RobotsAvailability =
  | { kind: 'rules'; robots: ParsedRobots }
  | { kind: 'allow-all'; reason: string }
  | { kind: 'disallow-all'; reason: string };

export interface RobotsDecision {
  allowed: boolean;
  /** Which group decided: a named group, the `*` group, or no group at all. */
  matchedGroup: 'specific' | 'wildcard' | 'none';
  /** The rule that decided, or null when no rule matched (allowed by default). */
  rule: RobotsRule | null;
  /** Plain-language reason for a report. */
  reason: string;
}

function cut(text: string): { text: string; truncated: boolean } {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= ROBOTS_MAX_BYTES) return { text, truncated: false };
  return { text: new TextDecoder('utf-8').decode(bytes.slice(0, ROBOTS_MAX_BYTES)), truncated: true };
}

/** Parses a robots.txt body. Never throws. */
export function parseRobots(body: string): ParsedRobots {
  const { text, truncated } = cut(body.replace(/^﻿/, ''));
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let ignoredLines = 0;
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;

  const lines = text.split(/\r\n|\r|\n/);
  lines.forEach((raw, i) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const colon = line.indexOf(':');
    if (colon === -1) {
      ignoredLines++;
      return;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (!lastWasAgent || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      if (value) current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      return;
    }
    if (key === 'sitemap') {
      if (value) sitemaps.push(value);
      return; // a sitemap line does not end a group
    }
    if (key === 'allow' || key === 'disallow') {
      lastWasAgent = false;
      if (!current) {
        ignoredLines++; // a rule before any user-agent belongs to no group
        return;
      }
      if (key === 'disallow' && value === '') return; // "Disallow:" with no path allows everything
      if (key === 'allow' && value === '') return;
      current.rules.push({ type: key, pattern: value, line: i + 1 });
      return;
    }
    lastWasAgent = false;
    ignoredLines++;
  });
  return { groups, sitemaps, ignoredLines, truncated };
}

/** What a robots.txt fetch outcome means for crawling (RFC 9309 section 2.3.1). */
export function interpretRobotsResponse(status: number | null, body: string | null): RobotsAvailability {
  if (status === null) return { kind: 'disallow-all', reason: 'robots.txt could not be reached, which crawlers treat as "do not crawl".' };
  if (status >= 200 && status < 300) return { kind: 'rules', robots: parseRobots(body ?? '') };
  if (status >= 400 && status < 500) return { kind: 'allow-all', reason: `robots.txt returned ${status}, which means no rules: everything is allowed.` };
  if (status >= 500) return { kind: 'disallow-all', reason: `robots.txt returned ${status}, which crawlers treat as "do not crawl".` };
  return { kind: 'disallow-all', reason: `robots.txt returned an unexpected status (${status}).` };
}

/** The product token a crawler matches on: letters, digits, "_" and "-" only (RFC 9309 section 2.2.1). */
export function productToken(userAgent: string): string {
  const m = userAgent.trim().match(/^[A-Za-z0-9_-]+/);
  return (m ? m[0] : '').toLowerCase();
}

/** Percent-encodes characters that robots matching compares as octets, and upper-cases existing escapes. */
function normalisePath(path: string): string {
  let out = '';
  for (let i = 0; i < path.length; i++) {
    const ch = path[i];
    if (ch === '%' && /^[0-9a-fA-F]{2}$/.test(path.slice(i + 1, i + 3))) {
      out += '%' + path.slice(i + 1, i + 3).toUpperCase();
      i += 2;
    } else if (/[\x00-\x20\x7f-￿]/.test(ch)) {
      out += encodeURIComponent(ch);
    } else {
      out += ch;
    }
  }
  return out;
}

/** True when `pattern` (with * and $) matches the start of `path`. */
export function patternMatches(pattern: string, path: string): boolean {
  const p = normalisePath(pattern);
  const anchored = p.endsWith('$');
  const body = anchored ? p.slice(0, -1) : p;
  const parts = body.split('*');
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i === 0) {
      if (!path.startsWith(part)) return false;
      pos = part.length;
      continue;
    }
    if (part === '') continue;
    const isLast = i === parts.length - 1;
    if (isLast && anchored) {
      const at = path.length - part.length;
      return at >= pos && path.endsWith(part);
    }
    const found = path.indexOf(part, pos);
    if (found === -1) return false;
    pos = found + part.length;
  }
  if (!anchored) return true;
  // Anchored with the pattern ending in "*$" or no "*": the whole path must be consumed.
  return body.endsWith('*') || pos === path.length;
}

/** Decides whether a crawler may fetch `path` (path plus query, e.g. "/shop?id=1"). */
export function isAllowed(robots: ParsedRobots, userAgent: string, rawPath: string): RobotsDecision {
  const path = normalisePath(rawPath.startsWith('/') ? rawPath : '/' + rawPath);
  if (path === '/robots.txt') {
    return { allowed: true, matchedGroup: 'none', rule: null, reason: 'robots.txt itself is always allowed.' };
  }
  const token = productToken(userAgent);
  let matchedGroup: RobotsDecision['matchedGroup'] = 'none';
  let rules: RobotsRule[] = [];
  const specific = token ? robots.groups.filter((g) => g.agents.includes(token)) : [];
  if (specific.length) {
    matchedGroup = 'specific';
    rules = specific.flatMap((g) => g.rules);
  } else {
    const wildcard = robots.groups.filter((g) => g.agents.includes('*'));
    if (wildcard.length) {
      matchedGroup = 'wildcard';
      rules = wildcard.flatMap((g) => g.rules);
    }
  }
  let best: RobotsRule | null = null;
  for (const rule of rules) {
    if (!patternMatches(rule.pattern, path)) continue;
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.type === 'allow' && best.type === 'disallow')
    ) {
      best = rule;
    }
  }
  const groupWords = matchedGroup === 'specific' ? `the "${token}" group` : matchedGroup === 'wildcard' ? 'the "*" group' : 'no group';
  if (!best) {
    return { allowed: true, matchedGroup, rule: null, reason: `No rule in ${groupWords} matches, so it is allowed.` };
  }
  return {
    allowed: best.type === 'allow',
    matchedGroup,
    rule: best,
    reason: `Line ${best.line} of ${groupWords}, "${best.type === 'allow' ? 'Allow' : 'Disallow'}: ${best.pattern}", decides.`,
  };
}
