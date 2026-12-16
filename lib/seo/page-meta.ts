// Reads page metadata and JSON-LD structured data out of an HTML string (task T4). Pure: no network, no DOM,
// and nothing in the page is ever executed. Page content is untrusted: every value comes back as plain, trimmed,
// length-capped text, and a malformed page yields partial results, never an exception.
//
// This is a tolerant scanner, not a full HTML parser. It reads what search engines and AI crawlers read from the
// raw HTML (before JavaScript runs), which is the point: text or markup that only appears after scripts run is
// invisible to many crawlers.

export const PAGE_META_MAX_HTML = 1_000_000;
export const MAX_JSONLD_BLOCKS = 50;
export const MAX_JSONLD_BLOCK_CHARS = 200_000;
export const MAX_VALUE_CHARS = 300;
const MAX_NODES = 500;
const MAX_DEPTH = 8;

export interface ProductSummary {
  name: string | null;
  brand: string | null;
  sku: string | null;
  gtin: string | null;
  price: string | null;
  priceCurrency: string | null;
  availability: string | null;
  ratingValue: string | null;
  ratingCount: string | null;
  hasImage: boolean;
  hasDescription: boolean;
}

export interface OrganizationSummary {
  type: string;
  name: string | null;
  url: string | null;
  logo: string | null;
  sameAs: string[];
}

export interface PageMeta {
  title: string | null;
  description: string | null;
  canonical: string | null;
  lang: string | null;
  robots: { raw: string | null; noindex: boolean; nofollow: boolean };
  viewport: boolean;
  openGraph: Record<string, string>;
  headings: { h1: string[]; counts: Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', number> };
  images: { total: number; missingAlt: number; emptyAlt: number };
  /** Characters of visible text in the raw HTML (scripts, styles and tags removed). */
  textChars: number;
  jsonLd: {
    blocks: number;
    parseErrors: number;
    skippedBlocks: number;
    types: string[];
    organizations: OrganizationSummary[];
    products: ProductSummary[];
  };
  truncated: boolean;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z]{2,8});/g, (m, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[body.toLowerCase()] ?? m;
  });
}

function clean(s: string | null | undefined): string | null {
  if (s === null || s === undefined) return null;
  const t = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > MAX_VALUE_CHARS ? t.slice(0, MAX_VALUE_CHARS) + '…' : t;
}

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([^\s=\/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    if (!(name in out)) out[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

interface Tag {
  name: string;
  attrs: Record<string, string>;
  start: number;
  end: number;
}

function* startTags(html: string): Generator<Tag> {
  const re = /<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^<>]*?)?)\s*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    yield { name: m[1].toLowerCase(), attrs: parseAttrs(m[2] ?? ''), start: m.index, end: re.lastIndex };
  }
}

/** The raw text between a start tag and its closing tag, or null. */
function innerUntil(html: string, lower: string, from: number, name: string): string | null {
  const close = lower.indexOf(`</${name}`, from);
  return close === -1 ? null : html.slice(from, close);
}

function stripTags(s: string): string {
  return decodeEntities(s.replace(/<[^>]*>/g, ' '));
}

function safeHttpUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  try {
    const u = new URL(value, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? clean(u.toString()) : null;
  } catch {
    return null;
  }
}

// ---- JSON-LD --------------------------------------------------------------------------------------------------

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

function asText(v: Json | undefined): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return clean(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return asText(v[0]);
  if (typeof v === 'object') return asText(v.name ?? v['@id'] ?? v.url ?? null);
  return null;
}

function typesOf(node: { [k: string]: Json }): string[] {
  const t = node['@type'];
  const list = Array.isArray(t) ? t : t === undefined ? [] : [t];
  return list.filter((x): x is string => typeof x === 'string').map((x) => x.replace(/^https?:\/\/schema\.org\//i, ''));
}

/** Every object node with an @type, walking arrays, @graph and nested values, within fixed limits. */
function collectNodes(root: Json): Array<{ [k: string]: Json }> {
  const out: Array<{ [k: string]: Json }> = [];
  const walk = (v: Json, depth: number) => {
    if (out.length >= MAX_NODES || depth > MAX_DEPTH || v === null || typeof v !== 'object') return;
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1);
      return;
    }
    if (typesOf(v).length) out.push(v);
    for (const key of Object.keys(v)) walk(v[key], depth + 1);
  };
  walk(root, 0);
  return out;
}

const ORG_TYPES = new Set(['Organization', 'Corporation', 'Brand', 'OnlineStore', 'Store', 'LocalBusiness']);

function productSummary(n: { [k: string]: Json }): ProductSummary {
  const offersRaw = n.offers;
  const offer = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as { [k: string]: Json } | undefined;
  const offerObj = offer && typeof offer === 'object' && !Array.isArray(offer) ? offer : undefined;
  const rating = n.aggregateRating && typeof n.aggregateRating === 'object' && !Array.isArray(n.aggregateRating) ? (n.aggregateRating as { [k: string]: Json }) : undefined;
  const gtin = asText(n.gtin ?? n.gtin13 ?? n.gtin12 ?? n.gtin14 ?? n.gtin8 ?? null);
  return {
    name: asText(n.name),
    brand: asText(n.brand),
    sku: asText(n.sku),
    gtin,
    price: offerObj ? asText(offerObj.price ?? offerObj.lowPrice ?? null) : null,
    priceCurrency: offerObj ? asText(offerObj.priceCurrency) : null,
    availability: offerObj ? asText(offerObj.availability)?.replace(/^https?:\/\/schema\.org\//i, '') ?? null : null,
    ratingValue: rating ? asText(rating.ratingValue) : null,
    ratingCount: rating ? asText(rating.reviewCount ?? rating.ratingCount ?? null) : null,
    hasImage: n.image !== undefined && n.image !== null && n.image !== '',
    hasDescription: !!asText(n.description),
  };
}

function orgSummary(n: { [k: string]: Json }, type: string): OrganizationSummary {
  const same = n.sameAs;
  const list = (Array.isArray(same) ? same : same === undefined ? [] : [same]).map((x) => asText(x)).filter((x): x is string => !!x);
  return { type, name: asText(n.name), url: asText(n.url), logo: asText(n.logo), sameAs: list.slice(0, 20) };
}

// ---- Main -----------------------------------------------------------------------------------------------------

/** Extracts metadata from raw HTML. `pageUrl` resolves relative canonical links. Never throws. */
export function extractPageMeta(rawHtml: string, pageUrl: string): PageMeta {
  const truncated = rawHtml.length > PAGE_META_MAX_HTML;
  const html = (truncated ? rawHtml.slice(0, PAGE_META_MAX_HTML) : rawHtml).replace(/<!--[\s\S]*?-->/g, ' ');

  const meta: PageMeta = {
    title: null,
    description: null,
    canonical: null,
    lang: null,
    robots: { raw: null, noindex: false, nofollow: false },
    viewport: false,
    openGraph: {},
    headings: { h1: [], counts: { h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 } },
    images: { total: 0, missingAlt: 0, emptyAlt: 0 },
    textChars: 0,
    jsonLd: { blocks: 0, parseErrors: 0, skippedBlocks: 0, types: [], organizations: [], products: [] },
    truncated,
  };
  const ldNodes: Array<{ [k: string]: Json }> = [];
  // ASCII-only lower-casing keeps every index identical to html (toLowerCase can change length for some letters).
  let h1Reads = 0;
  const lower = html.replace(/[A-Z]+/g, (c) => c.toLowerCase());

  for (const tag of startTags(html)) {
    const a = tag.attrs;
    switch (tag.name) {
      case 'html':
        meta.lang ??= clean(a.lang ?? null);
        break;
      case 'title':
        if (meta.title === null) meta.title = clean(stripTags(innerUntil(html, lower, tag.end, 'title') ?? ''));
        break;
      case 'meta': {
        const key = (a.name ?? a.property ?? '').toLowerCase();
        const content = a.content ?? null;
        if (key === 'description') meta.description ??= clean(content);
        else if (key === 'robots' || key === 'googlebot') {
          const raw = clean(content);
          if (raw) {
            meta.robots.raw = meta.robots.raw ? `${meta.robots.raw}; ${raw}` : raw;
            const low = raw.toLowerCase();
            if (/\b(noindex|none)\b/.test(low)) meta.robots.noindex = true;
            if (/\b(nofollow|none)\b/.test(low)) meta.robots.nofollow = true;
          }
        } else if (key === 'viewport') meta.viewport = true;
        else if (key.startsWith('og:') && Object.keys(meta.openGraph).length < 20) {
          const v = clean(content);
          if (v && !(key in meta.openGraph)) meta.openGraph[key] = v;
        }
        break;
      }
      case 'link': {
        const rel = (a.rel ?? '').toLowerCase().split(/\s+/);
        if (rel.includes('canonical') && meta.canonical === null) meta.canonical = safeHttpUrl(a.href ?? null, pageUrl);
        break;
      }
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        meta.headings.counts[tag.name]++;
        // Read the text of the first 10 <h1> tags only: each read scans forward for "</h1", so an unbounded
        // number of reads on a page of unclosed tags would be quadratic.
        if (tag.name === 'h1' && h1Reads++ < 10) {
          const text = clean(stripTags(innerUntil(html, lower, tag.end, 'h1') ?? ''));
          if (text) meta.headings.h1.push(text);
        }
        break;
      }
      case 'img':
        meta.images.total++;
        if (!('alt' in a)) meta.images.missingAlt++;
        else if (a.alt.trim() === '') meta.images.emptyAlt++;
        break;
      case 'script': {
        const type = (a.type ?? '').toLowerCase().split(';')[0].trim();
        if (type !== 'application/ld+json') break;
        if (meta.jsonLd.blocks >= MAX_JSONLD_BLOCKS) {
          meta.jsonLd.skippedBlocks++;
          break;
        }
        const body = innerUntil(html, lower, tag.end, 'script');
        meta.jsonLd.blocks++;
        if (body === null || body.length > MAX_JSONLD_BLOCK_CHARS) {
          meta.jsonLd.parseErrors++;
          break;
        }
        try {
          const text = body.trim().replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();
          ldNodes.push(...collectNodes(JSON.parse(text) as Json));
        } catch {
          meta.jsonLd.parseErrors++;
        }
        break;
      }
      default:
        break;
    }
  }

  const types = new Set<string>();
  for (const node of ldNodes.slice(0, MAX_NODES)) {
    for (const t of typesOf(node)) {
      types.add(t);
      if (t === 'Product' && meta.jsonLd.products.length < 20) meta.jsonLd.products.push(productSummary(node));
      if (ORG_TYPES.has(t) && meta.jsonLd.organizations.length < 5) meta.jsonLd.organizations.push(orgSummary(node, t));
    }
  }
  meta.jsonLd.types = [...types].slice(0, 50).map((t) => clean(t) ?? '').filter(Boolean);

  const visible = html
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  meta.textChars = decodeEntities(visible).replace(/\s+/g, ' ').trim().length;
  return meta;
}
