// Task T3: robots.txt parsing and matching (RFC 9309). Pure functions, no network.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_AND_SEARCH_CRAWLERS } from '../lib/seo/crawlers';
import {
  interpretRobotsResponse,
  isAllowed,
  parseRobots,
  patternMatches,
  productToken,
  ROBOTS_MAX_BYTES,
} from '../lib/seo/robots';

test('groups, multiple user-agents per group, comments and sitemaps', () => {
  const r = parseRobots(
    [
      '# shop rules',
      'User-agent: GPTBot',
      'User-agent: ClaudeBot   # training crawlers',
      'Disallow: /',
      '',
      'Sitemap: https://shop.example/sitemap.xml',
      'User-agent: *',
      'Disallow: /checkout',
      'Allow: /checkout/help',
      'Crawl-delay: 5',
      'nonsense line',
    ].join('\n'),
  );
  assert.equal(r.groups.length, 2);
  assert.deepEqual(r.groups[0].agents, ['gptbot', 'claudebot']);
  assert.equal(r.groups[1].rules.length, 2);
  assert.deepEqual(r.sitemaps, ['https://shop.example/sitemap.xml']);
  assert.equal(r.ignoredLines, 2);
  assert.equal(r.truncated, false);
});

test('a crawler obeys its own group, not "*"', () => {
  const r = parseRobots('User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n');
  const search = isAllowed(r, 'OAI-SearchBot', '/products/serum');
  assert.equal(search.allowed, true);
  assert.equal(search.matchedGroup, 'specific');
  const other = isAllowed(r, 'GPTBot', '/products/serum');
  assert.equal(other.allowed, false);
  assert.equal(other.matchedGroup, 'wildcard');
  assert.equal(other.rule?.line, 2);
  assert.match(other.reason, /Line 2/);
});

test('user-agent matching is case-insensitive and uses the product token', () => {
  const r = parseRobots('User-agent: claudebot\nDisallow: /private\n');
  assert.equal(isAllowed(r, 'ClaudeBot', '/private/a').allowed, false);
  assert.equal(isAllowed(r, 'ClaudeBot/1.0 (+https://anthropic.com)', '/private/a').allowed, false);
  assert.equal(productToken('Mozilla/5.0 compatible'), 'mozilla');
  assert.equal(productToken('  Claude-SearchBot/1.0'), 'claude-searchbot');
});

test('groups naming the same crawler are combined', () => {
  const r = parseRobots('User-agent: Googlebot\nDisallow: /a\n\nUser-agent: Googlebot\nDisallow: /b\n');
  assert.equal(isAllowed(r, 'Googlebot', '/a/x').allowed, false);
  assert.equal(isAllowed(r, 'Googlebot', '/b/x').allowed, false);
  assert.equal(isAllowed(r, 'Googlebot', '/c').allowed, true);
});

test('no matching group and no "*" group means allowed', () => {
  const r = parseRobots('User-agent: GPTBot\nDisallow: /\n');
  const d = isAllowed(r, 'Googlebot', '/');
  assert.equal(d.allowed, true);
  assert.equal(d.matchedGroup, 'none');
});

test('longest match wins; on a tie allow wins (RFC 9309 2.2.2)', () => {
  const r = parseRobots('User-agent: *\nDisallow: /shop\nAllow: /shop/help\nAllow: /x\nDisallow: /x\n');
  assert.equal(isAllowed(r, 'Bot', '/shop/item').allowed, false);
  assert.equal(isAllowed(r, 'Bot', '/shop/help/faq').allowed, true);
  assert.equal(isAllowed(r, 'Bot', '/x').allowed, true);
});

test('wildcards and end anchors (RFC 9309 examples)', () => {
  assert.equal(patternMatches('/fish', '/fish.html'), true);
  assert.equal(patternMatches('/fish', '/Fish.asp'), false); // paths are case-sensitive
  assert.equal(patternMatches('/fish*', '/fishheads/yummy.html'), true);
  assert.equal(patternMatches('/fish/', '/fish'), false);
  assert.equal(patternMatches('/*.php', '/folder/filename.php?parameters'), true);
  assert.equal(patternMatches('/*.php', '/windows.PHP'), false);
  assert.equal(patternMatches('/*.php$', '/filename.php'), true);
  assert.equal(patternMatches('/*.php$', '/filename.php?parameters'), false);
  assert.equal(patternMatches('/fish*.php', '/fishheads/catfish.php?parameters'), true);
  assert.equal(patternMatches('/fish$', '/fish'), true);
  assert.equal(patternMatches('/fish$', '/fishy'), false);
  assert.equal(patternMatches('/fish*$', '/fishy'), true);
  assert.equal(patternMatches('/', '/anything'), true);
});

test('empty Disallow allows everything; a rule before any user-agent is ignored', () => {
  const r = parseRobots('Disallow: /\nUser-agent: *\nDisallow:\n');
  assert.equal(r.ignoredLines, 1);
  assert.equal(isAllowed(r, 'Bot', '/anything').allowed, true);
});

test('/robots.txt itself is always allowed', () => {
  const r = parseRobots('User-agent: *\nDisallow: /\n');
  assert.equal(isAllowed(r, 'Bot', '/robots.txt').allowed, true);
  assert.equal(isAllowed(r, 'Bot', '/').allowed, false);
});

test('percent-encoding is normalised for comparison', () => {
  const r = parseRobots('User-agent: *\nDisallow: /caf%c3%a9\n');
  assert.equal(isAllowed(r, 'Bot', '/café/menu').allowed, false);
  assert.equal(isAllowed(r, 'Bot', '/caf%C3%A9/menu').allowed, false);
});

test('Windows and old-Mac line endings, BOM', () => {
  const r = parseRobots('﻿User-agent: *\r\nDisallow: /a\rDisallow: /b\n');
  assert.equal(r.groups[0].rules.length, 2);
  assert.equal(isAllowed(r, 'Bot', '/b').allowed, false);
});

test('files over 500 KiB are cut and flagged', () => {
  const big = 'User-agent: *\n' + 'Disallow: /x\n'.repeat(Math.ceil(ROBOTS_MAX_BYTES / 13) + 100);
  const r = parseRobots(big);
  assert.equal(r.truncated, true);
  assert.ok(r.groups[0].rules.length < 41000);
});

test('fetch outcomes follow RFC 9309 2.3.1', () => {
  assert.equal(interpretRobotsResponse(200, 'User-agent: *\nDisallow: /\n').kind, 'rules');
  assert.equal(interpretRobotsResponse(404, null).kind, 'allow-all');
  assert.equal(interpretRobotsResponse(403, null).kind, 'allow-all');
  assert.equal(interpretRobotsResponse(503, null).kind, 'disallow-all');
  assert.equal(interpretRobotsResponse(null, null).kind, 'disallow-all');
});

test('parser never throws on hostile input', () => {
  for (const input of ['', ':::', 'User-agent:\nDisallow: /', '\u0000\u0001', 'Allow', 'x'.repeat(10000)]) {
    assert.doesNotThrow(() => isAllowed(parseRobots(input), 'Bot', '/'));
  }
});

test('crawler table: unique tokens, three purposes, user fetchers flagged honestly', () => {
  const tokens = AI_AND_SEARCH_CRAWLERS.map((c) => c.token.toLowerCase());
  assert.equal(new Set(tokens).size, tokens.length);
  for (const c of AI_AND_SEARCH_CRAWLERS) {
    assert.match(c.token, /^[A-Za-z0-9_-]+$/);
    assert.match(c.source, /^https:\/\//);
  }
  const notGuaranteed = AI_AND_SEARCH_CRAWLERS.filter((c) => c.honoursRobots === 'not-guaranteed').map((c) => c.token);
  assert.deepEqual(notGuaranteed.sort(), ['ChatGPT-User', 'Perplexity-User']);
});

test('a typical shop robots.txt that blocks training but allows search', () => {
  const r = parseRobots('User-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n');
  const verdicts = Object.fromEntries(AI_AND_SEARCH_CRAWLERS.map((c) => [c.token, isAllowed(r, c.token, '/products/first-care').allowed]));
  assert.equal(verdicts.GPTBot, false);
  assert.equal(verdicts.ClaudeBot, false);
  assert.equal(verdicts['OAI-SearchBot'], true);
  assert.equal(verdicts['Claude-SearchBot'], true);
  assert.equal(verdicts.Googlebot, true);
});

test('the robots modules are not imported by any route or stage yet', async () => {
  const { execSync } = await import('node:child_process');
  const users = execSync('git grep -l -e "seo/robots" -e "seo/crawlers" -- app lib components || true', { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !f.startsWith('lib/seo/'));
  assert.deepEqual(users, []);
});
