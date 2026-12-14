// Task T2: the guarded fetcher and the public-address rule. No external network is used: refused cases stop before
// any connection, and allowed cases talk to a local test server through an injected DNS answer.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { expandV6, isPublicAddress } from '../lib/net/address-policy';
import { createSafeFetchForTests, MAX_REDIRECTS, safeFetch } from '../lib/net/safe-fetch';

test('address policy: public IPv4 and IPv6 are allowed', () => {
  for (const ip of ['93.184.216.34', '8.8.8.8', '1.1.1.1', '2606:4700::1111', '2a00:1450:4001::200e']) {
    assert.equal(isPublicAddress(ip), true, ip);
  }
});

test('address policy: private, loopback, metadata and special ranges are refused', () => {
  const refused = [
    '0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '127.255.255.254', '169.254.169.254', '172.16.0.1',
    '172.31.255.255', '192.0.0.1', '192.0.2.1', '192.168.1.1', '198.18.0.1', '198.51.100.1', '203.0.113.1',
    '224.0.0.1', '240.0.0.1', '255.255.255.255',
    '::', '::1', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1',
    '::ffff:7f00:1', '64:ff9b::a00:1', '2001:db8::1', '2001::1', '2002:7f00:1::1', '3fff::1',
    'not-an-ip', '', '1.2.3', '256.1.1.1', 'fe80::1%eth0',
  ];
  for (const ip of refused) assert.equal(isPublicAddress(ip), false, ip);
});

test('address policy: boundaries of private ranges', () => {
  assert.equal(isPublicAddress('172.15.255.255'), true);
  assert.equal(isPublicAddress('172.32.0.0'), true);
  assert.equal(isPublicAddress('100.63.255.255'), true);
  assert.equal(isPublicAddress('100.128.0.0'), true);
  assert.equal(isPublicAddress('::ffff:8.8.8.8'), true);
});

test('expandV6 parses compressed and IPv4-tailed forms', () => {
  assert.deepEqual(expandV6('::1'), [0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(expandV6('::ffff:1.2.3.4'), [0, 0, 0, 0, 0, 0xffff, 0x0102, 0x0304]);
  assert.equal(expandV6('1::2::3'), null);
  assert.equal(expandV6('1:2:3'), null);
});

test('strict safeFetch refuses unsafe URLs before connecting', async () => {
  const cases: Array<[string, string]> = [
    ['http://127.0.0.1/', 'address_not_allowed'],
    ['http://[::1]/', 'address_not_allowed'],
    ['http://169.254.169.254/latest/meta-data/', 'address_not_allowed'],
    ['http://2130706433/', 'address_not_allowed'], // decimal form of 127.0.0.1
    ['http://0x7f.0.0.1/', 'address_not_allowed'], // hex form of 127.0.0.1
    ['http://10.0.0.5/', 'address_not_allowed'],
    ['http://[::ffff:127.0.0.1]/', 'address_not_allowed'],
    ['http://localhost/', 'address_not_allowed'], // resolves locally to loopback
    ['file:///etc/passwd', 'protocol_not_allowed'],
    ['ftp://example.com/', 'protocol_not_allowed'],
    ['gopher://example.com/', 'protocol_not_allowed'],
    ['http://user:secret@example.com/', 'credentials_in_url'],
    ['http://example.com:8080/', 'port_not_allowed'],
    ['https://example.com:22/', 'port_not_allowed'],
    ['not a url', 'invalid_url'],
  ];
  for (const [url, reason] of cases) {
    const r = await safeFetch(url);
    assert.equal(r.ok, false, url);
    if (!r.ok) assert.equal(r.reason, reason, `${url}: ${r.detail}`);
  }
});

// ---- Local server tests -------------------------------------------------------------------------------------

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => void;

async function withServer(handler: Handler, fn: (port: number) => Promise<void>) {
  const server = http.createServer(handler);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  try {
    await fn(port);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
}

/** DNS for the tests: site.test is the local server; the others resolve to refused or mixed answers. */
function testFetcher(port: number, lookups: string[] = []) {
  const table: Record<string, string[]> = {
    'site.test': ['127.0.0.1'],
    'private.test': ['10.0.0.7'],
    'metadata.test': ['169.254.169.254'],
    'mixed.test': ['127.0.0.1', '192.168.0.10'],
  };
  return createSafeFetchForTests({
    lookup: (hostname, cb) => {
      lookups.push(hostname);
      const ips = table[hostname];
      if (!ips) return cb(Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }), []);
      cb(null, ips.map((address) => ({ address, family: 4 })));
    },
    // In tests the local server stands in for "a public site"; everything else uses the real rule.
    isAllowedAddress: (ip) => ip === '127.0.0.1' || isPublicAddress(ip),
    allowedPorts: [port],
  });
}

test('reads an allowed page and records redirects', async () => {
  await withServer(
    (req, res) => {
      if (req.url === '/start') {
        res.writeHead(301, { Location: '/final' }).end();
        return;
      }
      assert.equal(req.headers['accept-encoding'], 'identity');
      assert.match(String(req.headers['user-agent']), /ShelfIndexBot/);
      assert.equal(req.headers.cookie, undefined);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end('<h1>Hello</h1>');
    },
    async (port) => {
      const lookups: string[] = [];
      const r = await testFetcher(port, lookups)(`http://site.test:${port}/start`);
      assert.equal(r.ok, true);
      if (!r.ok) return;
      assert.equal(r.status, 200);
      assert.equal(r.body, '<h1>Hello</h1>');
      assert.equal(r.contentType, 'text/html');
      assert.deepEqual(r.redirects, [`http://site.test:${port}/start`]);
      assert.equal(r.url, `http://site.test:${port}/final`);
      // One DNS answer per connection: the checked answer is the one connected to.
      assert.deepEqual(lookups, ['site.test', 'site.test']);
    },
  );
});

test('a redirect to a private, metadata or literal loopback address is refused', async () => {
  for (const target of ['http://private.test:PORT/', 'http://metadata.test:PORT/', 'http://127.0.0.2:PORT/', 'http://mixed.test:PORT/']) {
    await withServer(
      (_req, res) => {
        res.writeHead(302, { Location: target.replace('PORT', String((_req.socket.localPort))) }).end();
      },
      async (port) => {
        const r = await testFetcher(port)(`http://site.test:${port}/`);
        assert.equal(r.ok, false, target);
        if (!r.ok) {
          assert.equal(r.reason, 'address_not_allowed', `${target}: ${r.detail}`);
          assert.equal(r.redirects.length, 1);
        }
      },
    );
  }
});

test('a redirect to another scheme is refused', async () => {
  await withServer(
    (_req, res) => res.writeHead(302, { Location: 'file:///etc/passwd' }).end(),
    async (port) => {
      const r = await testFetcher(port)(`http://site.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'protocol_not_allowed');
    },
  );
});

test(`more than ${MAX_REDIRECTS} redirects are refused`, async () => {
  let hits = 0;
  await withServer(
    (_req, res) => {
      hits++;
      res.writeHead(302, { Location: `/r${hits}` }).end();
    },
    async (port) => {
      const r = await testFetcher(port)(`http://site.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'too_many_redirects');
      assert.equal(hits, MAX_REDIRECTS + 1);
    },
  );
});

test('a redirect without a Location header is refused', async () => {
  await withServer(
    (_req, res) => res.writeHead(302).end(),
    async (port) => {
      const r = await testFetcher(port)(`http://site.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'redirect_without_location');
    },
  );
});

test('unknown host names fail as dns_failed', async () => {
  await withServer(
    (_req, res) => res.end('x'),
    async (port) => {
      const r = await testFetcher(port)(`http://nowhere.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'dns_failed');
    },
  );
});

test('content types outside the allow-list are not read', async () => {
  await withServer(
    (_req, res) => res.writeHead(200, { 'Content-Type': 'image/png' }).end('PNG'),
    async (port) => {
      const r = await testFetcher(port)(`http://site.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'content_type_not_allowed');
    },
  );
});

test('compressed bodies are not read', async () => {
  await withServer(
    (_req, res) => res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Encoding': 'gzip' }).end('zz'),
    async (port) => {
      const r = await testFetcher(port)(`http://site.test:${port}/`);
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'encoding_not_supported');
    },
  );
});

test('a declared or streamed body over the size cap is cut off', async () => {
  await withServer(
    (req, res) => {
      if (req.url === '/declared') {
        res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Length': '5000' }).end('x'.repeat(5000));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' }); // chunked, no length
      for (let i = 0; i < 10; i++) res.write('y'.repeat(1000));
      res.end();
    },
    async (port) => {
      const fetcher = testFetcher(port);
      for (const path of ['/declared', '/streamed']) {
        const r = await fetcher(`http://site.test:${port}${path}`, { maxBytes: 2000 });
        assert.equal(r.ok, false, path);
        if (!r.ok) assert.equal(r.reason, 'too_large', path);
      }
    },
  );
});

test('a site that does not answer in time fails as timeout', async () => {
  await withServer(
    () => {
      /* never respond */
    },
    async (port) => {
      const started = Date.now();
      const r = await testFetcher(port)(`http://site.test:${port}/`, { timeoutMs: 200 });
      assert.equal(r.ok, false);
      if (!r.ok) assert.equal(r.reason, 'timeout');
      assert.ok(Date.now() - started < 2000);
    },
  );
});

// Security review (14 Dec): the https path must run the same guarded DNS lookup as http. If it did not, an https
// URL whose host resolves to a private address would try to connect instead of being refused.
test('https requests also go through the guarded lookup', async () => {
  const lookups: string[] = [];
  const fetcher = createSafeFetchForTests({
    lookup: (hostname, cb) => {
      lookups.push(hostname);
      cb(null, [{ address: '10.0.0.7', family: 4 }]);
    },
    isAllowedAddress: isPublicAddress,
    allowedPorts: [443],
  });
  const r = await fetcher('https://private-over-tls.test/');
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'address_not_allowed', r.detail);
  assert.deepEqual(lookups, ['private-over-tls.test']);
  const strict = await safeFetch('https://localhost/');
  assert.equal(strict.ok, false);
  if (!strict.ok) assert.equal(strict.reason, 'address_not_allowed');
});

test('a DNS answer mixing IPv6 public and IPv4 private addresses is refused as a whole', async () => {
  const fetcher = createSafeFetchForTests({
    lookup: (_h, cb) => cb(null, [{ address: '2606:4700::1111', family: 6 }, { address: '192.168.1.5', family: 4 }]),
    isAllowedAddress: isPublicAddress,
    allowedPorts: [80],
  });
  const r = await fetcher('http://dual-stack.test/');
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'address_not_allowed');
});

test('the fetcher is not imported by any route or audit stage yet', async () => {
  const { execSync } = await import('node:child_process');
  const users = execSync('git grep -l "net/safe-fetch" -- app lib components || true', { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && f !== 'lib/net/safe-fetch.ts');
  assert.deepEqual(users, []);
});
