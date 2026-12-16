// Which IP addresses a server-side fetch may connect to (task T2).
//
// Shelf Index will read public websites (robots.txt, product pages). A fetch that a visitor can point at a URL must
// never reach the server's own network: localhost, private ranges, link-local cloud metadata (169.254.169.254) or
// any other special-purpose range. The rule is "public unicast only": everything else is refused.
//
// IPv4 ranges follow the IANA special-purpose registry. IPv6 is default-deny: only the global unicast block
// 2000::/3 is allowed, minus documentation, Teredo, 6to4 and NAT64 prefixes (those can carry an IPv4 address that
// would bypass the IPv4 checks). IPv4-mapped IPv6 (::ffff:a.b.c.d) is judged by its IPv4 address.

import { isIP } from 'node:net';

/** [first octets as a 32-bit number, prefix length] */
const BLOCKED_V4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, including cloud metadata 169.254.169.254
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // 6to4 relay anycast
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, including 255.255.255.255
];

function v4ToNumber(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    n = n * 256 + octet;
  }
  return n;
}

function inV4Range(ip: number, base: string, prefix: number): boolean {
  const start = v4ToNumber(base);
  if (start === null) return false;
  const size = 2 ** (32 - prefix);
  return ip >= start && ip < start + size;
}

function isPublicV4(ip: string): boolean {
  const n = v4ToNumber(ip);
  if (n === null) return false;
  return !BLOCKED_V4.some(([base, prefix]) => inV4Range(n, base, prefix));
}

/** Expands an IPv6 address to eight 16-bit groups, or null if it cannot be parsed. Handles an embedded IPv4 tail. */
export function expandV6(ip: string): number[] | null {
  let text = ip.toLowerCase();
  const zone = text.indexOf('%');
  if (zone !== -1) return null; // zone ids only appear on link-local addresses, which are refused anyway
  let tail: number[] = [];
  const lastColon = text.lastIndexOf(':');
  const maybeV4 = text.slice(lastColon + 1);
  if (maybeV4.includes('.')) {
    const n = v4ToNumber(maybeV4);
    if (n === null) return null;
    tail = [Math.floor(n / 65536), n % 65536];
    text = text.slice(0, lastColon + 1) + (tail.length ? '0:0' : '');
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const parse = (s: string) => (s === '' ? [] : s.split(':'));
  const head = parse(halves[0]);
  const rest = halves.length === 2 ? parse(halves[1]) : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...rest];
  if (groups.length !== 8) return null;
  const out: number[] = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    out.push(parseInt(g, 16));
  }
  if (tail.length) {
    out[6] = tail[0];
    out[7] = tail[1];
  }
  return out;
}

function isPublicV6(ip: string): boolean {
  const g = expandV6(ip);
  if (!g) return false;
  // IPv4-mapped ::ffff:a.b.c.d: judge the IPv4 address.
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
    return isPublicV4(`${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`);
  }
  if ((g[0] & 0xe000) !== 0x2000) return false; // only global unicast 2000::/3
  if (g[0] === 0x2001 && g[1] === 0x0db8) return false; // documentation 2001:db8::/32
  if (g[0] === 0x2001 && g[1] === 0x0000) return false; // Teredo 2001::/32 (carries an IPv4 address)
  if (g[0] === 0x2001 && g[1] < 0x0200) return false; // rest of the IETF protocol block 2001::/23
  if (g[0] === 0x2002) return false; // 6to4 2002::/16 (carries an IPv4 address)
  if (g[0] === 0x0064 && g[1] === 0xff9b) return false; // NAT64 (outside 2000::/3 anyway; kept explicit)
  if (g[0] === 0x3fff && g[1] < 0x1000) return false; // documentation 3fff::/20
  return true;
}

/** True only for a public unicast address. Anything unparseable is refused. */
export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPublicV4(ip);
  if (family === 6) return isPublicV6(ip);
  return false;
}
