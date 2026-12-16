// Task T4: page metadata and JSON-LD extraction from raw HTML. Pure functions, no network.
import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeEntities, extractPageMeta, MAX_JSONLD_BLOCKS, MAX_VALUE_CHARS, PAGE_META_MAX_HTML } from '../lib/seo/page-meta';

const PRODUCT_PAGE = `<!doctype html>
<html lang="en-US"><head>
<meta charset="utf-8">
<title>First Care Activating Serum &amp; Ginseng | Glowwell</title>
<meta name="description" content="A first-step serum with ginseng.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="First Care Activating Serum">
<meta property="og:type" content="product">
<link rel="canonical" href="/products/first-care">
<!-- <link rel="canonical" href="https://wrong.example/commented-out"> -->
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"Product","name":"First Care Activating Serum","brand":{"@type":"Brand","name":"Glowwell"},
 "sku":"FC-90","gtin13":"8801234567890","image":["https://cdn.example/fc.jpg"],"description":"Serum",
 "offers":{"@type":"Offer","price":"98.00","priceCurrency":"USD","availability":"https://schema.org/InStock"},
 "aggregateRating":{"@type":"AggregateRating","ratingValue":"4.7","reviewCount":"312"}}
</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Glowwell","url":"https://glowwell.example","logo":"https://glowwell.example/logo.png","sameAs":["https://instagram.com/glowwell","https://youtube.com/@glowwell"]},{"@type":"WebSite","name":"Glowwell"}]}
</script>
<script>window.__APP__ = {"@type":"Product","name":"should not be read"}</script>
</head><body>
<h1>First Care <em>Activating</em> Serum</h1>
<h2>How to use</h2><h2>Ingredients</h2><h3>Ginseng</h3>
<img src="a.jpg" alt="Serum bottle"><img src="b.jpg"><img src="c.jpg" alt="">
<p>Apply after cleansing. Suitable for dry and normal skin.</p>
</body></html>`;

test('reads title, description, canonical, lang, viewport and Open Graph', () => {
  const m = extractPageMeta(PRODUCT_PAGE, 'https://glowwell.example/products/first-care?variant=1');
  assert.equal(m.title, 'First Care Activating Serum & Ginseng | Glowwell');
  assert.equal(m.description, 'A first-step serum with ginseng.');
  assert.equal(m.canonical, 'https://glowwell.example/products/first-care');
  assert.equal(m.lang, 'en-US');
  assert.equal(m.viewport, true);
  assert.deepEqual(m.openGraph, { 'og:title': 'First Care Activating Serum', 'og:type': 'product' });
  assert.equal(m.robots.noindex, false);
  assert.equal(m.truncated, false);
});

test('reads headings and image alt text', () => {
  const m = extractPageMeta(PRODUCT_PAGE, 'https://glowwell.example/');
  assert.deepEqual(m.headings.h1, ['First Care Activating Serum']);
  assert.deepEqual(m.headings.counts, { h1: 1, h2: 2, h3: 1, h4: 0, h5: 0, h6: 0 });
  assert.deepEqual(m.images, { total: 3, missingAlt: 1, emptyAlt: 1 });
  assert.ok(m.textChars > 40);
});

test('reads Product and Organization JSON-LD, including @graph, and ignores ordinary scripts', () => {
  const m = extractPageMeta(PRODUCT_PAGE, 'https://glowwell.example/');
  assert.equal(m.jsonLd.blocks, 2);
  assert.equal(m.jsonLd.parseErrors, 0);
  assert.deepEqual(m.jsonLd.types.sort(), ['AggregateRating', 'Brand', 'Offer', 'Organization', 'Product', 'WebSite']);
  assert.equal(m.jsonLd.products.length, 1);
  assert.deepEqual(m.jsonLd.products[0], {
    name: 'First Care Activating Serum', brand: 'Glowwell', sku: 'FC-90', gtin: '8801234567890', price: '98.00',
    priceCurrency: 'USD', availability: 'InStock', ratingValue: '4.7', ratingCount: '312', hasImage: true, hasDescription: true,
  });
  const org = m.jsonLd.organizations.find((o) => o.type === 'Organization');
  assert.deepEqual(org, { type: 'Organization', name: 'Glowwell', url: 'https://glowwell.example', logo: 'https://glowwell.example/logo.png', sameAs: ['https://instagram.com/glowwell', 'https://youtube.com/@glowwell'] });
});

test('malformed JSON-LD is counted, not thrown', () => {
  const html = '<script type="application/ld+json">{"@type": "Product", "name": </script><script type="application/ld+json">[{"@type":"Product","name":"OK"}]</script>';
  const m = extractPageMeta(html, 'https://x.example/');
  assert.equal(m.jsonLd.blocks, 2);
  assert.equal(m.jsonLd.parseErrors, 1);
  assert.equal(m.jsonLd.products[0].name, 'OK');
});

test('a product with missing fields reports nulls, not zeros or guesses', () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"Bare"}</script>';
  const p = extractPageMeta(html, 'https://x.example/').jsonLd.products[0];
  assert.deepEqual(p, { name: 'Bare', brand: null, sku: null, gtin: null, price: null, priceCurrency: null, availability: null, ratingValue: null, ratingCount: null, hasImage: false, hasDescription: false });
});

test('offers as an array and AggregateOffer lowPrice', () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"A","offers":[{"@type":"AggregateOffer","lowPrice":12,"priceCurrency":"GBP"}]}</script>';
  const p = extractPageMeta(html, 'https://x.example/').jsonLd.products[0];
  assert.equal(p.price, '12');
  assert.equal(p.priceCurrency, 'GBP');
});

test('noindex in robots meta, including "none"', () => {
  assert.equal(extractPageMeta('<meta name="robots" content="NOINDEX, follow">', 'https://x.example/').robots.noindex, true);
  const none = extractPageMeta("<meta name='robots' content='none'>", 'https://x.example/').robots;
  assert.equal(none.noindex, true);
  assert.equal(none.nofollow, true);
});

test('a canonical with an unsafe scheme is dropped', () => {
  assert.equal(extractPageMeta('<link rel="canonical" href="javascript:alert(1)">', 'https://x.example/').canonical, null);
  assert.equal(extractPageMeta('<link href="https://x.example/a" rel="alternate canonical">', 'https://x.example/').canonical, 'https://x.example/a');
});

test('values are plain text: markup in content stays inert, control characters removed, length capped', () => {
  const long = 'x'.repeat(MAX_VALUE_CHARS + 50);
  const html = `<title>${long}</title><meta name="description" content="&lt;script&gt;alert(1)&lt;/script&gt;\u0007">`;
  const m = extractPageMeta(html, 'https://x.example/');
  assert.equal(m.title?.length, MAX_VALUE_CHARS + 1);
  assert.equal(m.description, '<script>alert(1)</script>');
});

test('entities decode, including numeric ones; unknown ones are left as written', () => {
  assert.equal(decodeEntities('Caf&eacute; &#233; &#xE9; &amp; &bogus;'), 'Caf&eacute; é é & &bogus;');
});

test('text only added by JavaScript does not count as visible text', () => {
  const shell = extractPageMeta('<html><body><div id="root"></div><script>document.body.innerHTML="<p>Lots of text</p>"</script></body></html>', 'https://x.example/');
  assert.equal(shell.textChars, 0);
});

test('limits: oversized HTML is cut and flagged; JSON-LD block count is capped', () => {
  const big = extractPageMeta('<title>Big</title>' + 'a'.repeat(PAGE_META_MAX_HTML + 10), 'https://x.example/');
  assert.equal(big.truncated, true);
  assert.equal(big.title, 'Big');
  const many = '<script type="application/ld+json">{"@type":"Thing"}</script>'.repeat(MAX_JSONLD_BLOCKS + 5);
  const m = extractPageMeta(many, 'https://x.example/');
  assert.equal(m.jsonLd.blocks, MAX_JSONLD_BLOCKS);
  assert.equal(m.jsonLd.skippedBlocks, 5);
});

test('deeply nested JSON-LD stops at the depth limit without failing', () => {
  let nested = '{"@type":"Product","name":"Deep"}';
  for (let i = 0; i < 40; i++) nested = `{"@type":"Thing","child":${nested}}`;
  const m = extractPageMeta(`<script type="application/ld+json">${nested}</script>`, 'https://x.example/');
  assert.equal(m.jsonLd.parseErrors, 0);
  assert.equal(m.jsonLd.products.length, 0); // beyond the depth limit: not read, and not reported as absent data elsewhere
});

test('a page of 1 MB of unclosed tags is processed quickly', () => {
  const started = Date.now();
  extractPageMeta('<h1>'.repeat(PAGE_META_MAX_HTML / 4), 'https://x.example/');
  extractPageMeta('<title>' + '<img>'.repeat(PAGE_META_MAX_HTML / 5), 'https://x.example/');
  assert.ok(Date.now() - started < 5000, `took ${Date.now() - started} ms`);
});

test('never throws on hostile or broken HTML', () => {
  for (const html of ['', '<', '<<<>>>', '<title>', '<script type="application/ld+json">', '<img alt=">', '\u0000'.repeat(100), '<h1>'.repeat(5000)]) {
    assert.doesNotThrow(() => extractPageMeta(html, 'https://x.example/'));
  }
});

test('the extractor is not imported by any route or stage yet', async () => {
  const { execSync } = await import('node:child_process');
  const users = execSync('git grep -l "seo/page-meta" -- app lib components || true', { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !f.startsWith('lib/seo/'));
  assert.deepEqual(users, []);
});
