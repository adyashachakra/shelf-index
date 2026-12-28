// Text and URL helpers for turning raw search results into evidence items.

/** Social platforms this project never reads content from, directly or through search. */
export const SOCIAL_DOMAINS = [
  'instagram.com',
  'tiktok.com',
  'facebook.com',
  'x.com',
  'twitter.com',
  'pinterest.com',
  'linkedin.com',
  'threads.net',
  'snapchat.com',
];

/**
 * Document-sharing and student-work sites whose pages are uploads by anyone (marketing plans, essays, slide decks),
 * not reviews or reporting. Excluded from the open-web evidence searches (claim check, independent reviews,
 * competitor sentiment) and dropped if a search returns them anyway, including their subdomains (V1.2 M2, E4).
 * The list was approved as decision D-C. It is deliberately narrow: whole top-level domains such as .edu are not listed.
 */
export const LOW_QUALITY_DOMAINS = [
  'scribd.com',
  'slideshare.net',
  'issuu.com',
  'studocu.com',
  'coursehero.com',
  'yumpu.com',
  'pdfcoffee.com',
  'dokumen.pub',
];

/**
 * Wholesale and bulk marketplaces (Brightland audit, 28 Dec 2026: a wellness.alibaba.com page was counted as an
 * independent review). Their pages are listings and seller copy, not independent reviews. The list is PROPOSED by
 * Claude and deliberately leaves out shops whose pages carry real customer reviews (Amazon, Etsy, eBay).
 */
export const MARKETPLACE_DOMAINS = ['alibaba.com', 'aliexpress.com', 'made-in-china.com', 'dhgate.com', 'temu.com', 'globalsources.com', 'indiamart.com', 'tradeindia.com', 'ec21.com'];

/** Domains every open-web evidence search excludes: social platforms, low-quality document-sharing sites and marketplaces. */
export const OPEN_WEB_EXCLUDED_DOMAINS = [...SOCIAL_DOMAINS, ...LOW_QUALITY_DOMAINS, ...MARKETPLACE_DOMAINS];

export function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/** "https://www.Example.com/a/b" -> "example.com" */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Turn "www.Brand.com/shop" or "https://brand.com" into "brand.com". Empty string if not a domain. */
export function cleanDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed === '') return '';
  const withScheme = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  const host = domainOf(withScheme);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : '';
}

export function isSocialDomain(domain: string): boolean {
  return SOCIAL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** True for a low-quality document-sharing domain or any of its subdomains ("de.scribd.com"). */
export function isLowQualityDomain(domain: string): boolean {
  return LOW_QUALITY_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** True for a wholesale marketplace or any of its subdomains ("wellness.alibaba.com"). */
export function isMarketplaceDomain(domain: string): boolean {
  return MARKETPLACE_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/**
 * True for a page under the brand's name on someone else's site ("brightland.myprosandcons.com",
 * "brightland.tenereteam.com", Brightland audit, 28 Dec 2026): review-farm sites make a subdomain per brand out of
 * scraped copy, so the page is not an independent review. The brand's own domain is never matched here.
 */
export function isBrandNamedSubdomain(domain: string, brand: string): boolean {
  const labels = domain.toLowerCase().replace(/^www\./, '').split('.');
  // A two-part ending ("co.uk", "com.au") belongs to the registered name: brightland.co.uk is the brand's own site.
  const twoPart = labels.length >= 3 && /^(co|com|org|net|ac|gov|edu|ltd|plc)$/.test(labels[labels.length - 2]) && labels[labels.length - 1].length === 2;
  const registeredLabels = twoPart ? 3 : 2;
  if (labels.length <= registeredLabels) return false;
  const name = brand.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  if (name.length < 3) return false;
  const first = labels[0].replace(/[^a-z0-9]/g, '');
  const registered = labels.slice(-registeredLabels, labels.length - (twoPart ? 2 : 1)).join('').replace(/[^a-z0-9]/g, '');
  return first === name && !registered.includes(name);
}

/** First path segment, used to tell product pages from blog/FAQ pages. "/" -> "home" */
export function siteSection(url: string): string {
  try {
    const first = new URL(url).pathname.split('/').filter(Boolean)[0];
    return first ? first.toLowerCase().slice(0, 40) : 'home';
  } catch {
    return 'home';
  }
}

export function clean(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).trimEnd()}…`;
}

/** Remove navigation menus, image tags and link-only lines from page markdown; keep readable prose. */
export function stripBoilerplate(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const kept: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (line === '') continue;
    if (/^!\[[^\]]*\]\([^)]*\)$/.test(line)) continue; // image only
    line = line.replace(/!\[[^\]]*\]\([^)]*\)/g, ' '); // inline images
    const withoutLinks = line.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();
    const linkCount = (line.match(/\]\(/g) ?? []).length;
    const textOnly = withoutLinks.replace(/[#*_>|`-]/g, '').trim();
    if (textOnly.length < 3) continue;
    // Menu-like lines: several links and very little other text.
    if (linkCount >= 3 && textOnly.length < 90) continue;
    if (linkCount >= 1 && textOnly.length < 18 && !/[?:]$/.test(textOnly)) continue;
    kept.push(withoutLinks);
  }
  return clean(kept.join(' '));
}

export function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/** Canonical form of a URL for de-duplication (no hash, no tracking parameters, no trailing slash). */
export function canonicalUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    for (const param of [...parsed.searchParams.keys()]) {
      if (/^(utm_|ref$|fbclid$|gclid$)/i.test(param)) parsed.searchParams.delete(param);
    }
    const query = parsed.searchParams.toString();
    return `${parsed.hostname.toLowerCase().replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '')}${query ? `?${query}` : ''}`;
  } catch {
    return url;
  }
}
