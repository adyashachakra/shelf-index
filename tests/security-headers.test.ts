// Security headers and repository hygiene (V1.2 PR B1).
// The Content Security Policy is REPORT-ONLY: it must never be sent as an enforcing header, and it must not
// send reports anywhere (no endpoint, no extra service). The existing headers must stay unchanged.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import nextConfig from '../next.config';

const APPROVED_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

async function headersForAllPages(): Promise<Map<string, string>> {
  assert.ok(nextConfig.headers, 'next.config.ts defines headers()');
  const rules = await nextConfig.headers();
  const all = rules.filter((rule) => rule.source === '/(.*)');
  assert.equal(all.length, 1, 'exactly one header rule applies to every page');
  return new Map(all[0].headers.map((h) => [h.key, h.value]));
}

test('B1: every page sends the approved Content-Security-Policy-Report-Only header', async () => {
  const headers = await headersForAllPages();
  assert.equal(headers.get('Content-Security-Policy-Report-Only'), APPROVED_POLICY);
});

test('B1: no enforcing Content-Security-Policy header is sent on any route', async () => {
  const rules = await nextConfig.headers!();
  for (const rule of rules) {
    for (const header of rule.headers) {
      assert.notEqual(header.key.toLowerCase(), 'content-security-policy', `route ${rule.source} must not enforce a CSP`);
    }
  }
});

test('B1: the policy has no reporting endpoint', async () => {
  const policy = (await headersForAllPages()).get('Content-Security-Policy-Report-Only') ?? '';
  assert.doesNotMatch(policy, /report-uri|report-to/i);
  const rules = await nextConfig.headers!();
  for (const rule of rules) {
    for (const header of rule.headers) {
      assert.notEqual(header.key.toLowerCase(), 'reporting-endpoints', 'no Reporting-Endpoints header');
      assert.notEqual(header.key.toLowerCase(), 'report-to', 'no Report-To header');
    }
  }
});

test('B1: the policy forbids framing and plugins, and limits scripts and connections to this site', async () => {
  const directives = new Map(
    ((await headersForAllPages()).get('Content-Security-Policy-Report-Only') ?? '')
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values.join(' ')] as [string, string]),
  );
  assert.equal(directives.get('frame-ancestors'), "'none'");
  assert.equal(directives.get('object-src'), "'none'");
  assert.equal(directives.get('connect-src'), "'self'");
  assert.equal(directives.get('script-src'), "'self' 'unsafe-inline'");
  assert.ok(!(directives.get('script-src') ?? '').includes('unsafe-eval'), 'no eval allowance');
});

test('B1: the existing security headers are unchanged', async () => {
  const headers = await headersForAllPages();
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('X-Frame-Options'), 'DENY');
  assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()');
  assert.equal(nextConfig.poweredByHeader, false);
});

test('B1: .gitignore keeps installed packages, build output, local environment files and Redis snapshots out of Git', () => {
  const lines = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'));
  for (const entry of ['node_modules/', '.next/', '.env', '.env.*', '.vercel/', 'dump.rdb', '/AGENTS.md']) {
    assert.ok(lines.includes(entry), `.gitignore lists ${entry}`);
  }
  // The only re-include rule is the shareable example file, and it comes after the patterns it overrides.
  assert.deepEqual(lines.filter((l) => l.startsWith('!')), ['!.env.example']);
  assert.ok(lines.indexOf('!.env.example') > lines.indexOf('.env.*'), '!.env.example follows .env.*');
});
