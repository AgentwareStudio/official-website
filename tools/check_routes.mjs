import { createHash, randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';

// Exercise the deployed server, rather than treating a local 404 file as proof
// that the hosting configuration uses it. No Cloudflare credentials are needed.
const target = process.argv[2];
if (!target || process.argv.length !== 3) {
  console.error('Usage: node tools/check_routes.mjs https://agentware.studio');
  process.exit(2);
}
const base = new URL(target);
if (!['https:', 'http:'].includes(base.protocol) || base.pathname !== '/' || base.search || base.hash || base.username || base.password) {
  throw new Error('Provide an HTTP(S) origin without a path, credentials, query or fragment');
}
const checks = [];
const assets = new Set();
const nonce = `__aw_missing_${randomUUID()}__`;
/** A page's Markdown version (src/markdown.ts). */
const markdownPath = (path) => `${path.replace(/\/?$/, '/')}index.md`;
const fingerprint = (body) => createHash('sha256').update(body).digest('hex');

async function check(path, kind, visit = 'first') {
  const row = { path, kind, visit, pass: false };
  checks.push(row);
  try {
    // Pages and missing paths are requested as a browser opens them: Static Assets treats navigations differently
    // (an unmatched navigation gets the 404 page unless the path goes to the Worker first).
    const navigate = kind === 'page' || kind === 'missing' || kind === 'redirect' || kind === 'confirm';
    const api = kind === 'api';
    const response = await fetch(new URL(path, base), {
      redirect: 'manual', signal: AbortSignal.timeout(15000),
      ...(api && { method: 'POST', body: '{}' }),
      headers: {
        ...(api && { 'Content-Type': 'application/json', Origin: 'https://example.com' }),
        'User-Agent': 'Agentware-Route-Check/1.0',
        ...(navigate && { Accept: 'text/html,application/xhtml+xml', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' }),
      },
    });
    const body = Buffer.from(await response.arrayBuffer());
    const text = body.toString('utf8');
    const type = response.headers.get('content-type') ?? '';
    Object.assign(row, {
      status: response.status, contentType: type, bytes: body.length, sha256: fingerprint(body),
      cacheControl: response.headers.get('cache-control'),
      cfCacheStatus: response.headers.get('cf-cache-status'), age: response.headers.get('age'),
    });
    const problems = [];
    const expect = (condition, message) => { if (!condition) problems.push(message); };
    if (kind !== 'redirect') {
      const csp = response.headers.get('content-security-policy') ?? '';
      expect(/(?:^|;\s*)frame-ancestors 'none'(?:;|$)/.test(csp), 'CSP must disallow framing');
      expect(response.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options must be DENY');
      expect(response.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Wrong Referrer-Policy');
      expect(response.headers.get('permissions-policy')?.includes('camera=(), geolocation=(), microphone=()'), 'Permissions-Policy must disable camera, geolocation and microphone');
      if (type.includes('text/html')) {
        const scripts = csp.match(/(?:^|;\s*)script-src ([^;]+)/)?.[1] ?? '';
        expect(scripts.includes("'sha256-") && !/unsafe-inline|unsafe-eval/.test(scripts), 'HTML CSP must use hashes for inline scripts');
        const styles = csp.match(/(?:^|;\s*)style-src ([^;]+)/)?.[1] ?? '';
        for (const [, tag, attrs, content] of text.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
          if (!content || /\btype="application\/ld\+json"/.test(attrs)) continue;
          // Cloudflare's JavaScript Detection is injected at the edge with per-request content.
          if (tag === 'script' && response.headers.has('cf-ray') && content.includes('window.__CF$cv$params=') && content.includes('/cdn-cgi/challenge-platform/')) {
            row.cloudflareDetectionInjected = true;
            continue;
          }
          const hash = createHash('sha256').update(content).digest('base64');
          expect((tag === 'script' ? scripts : styles).includes(`'sha256-${hash}'`), `CSP must allow the inline ${tag} with hash ${hash}`);
        }
      }
    }
    if (kind === 'confirm') {
      expect(response.status === 200 && type.includes('text/html'), 'Confirmation page must return HTML with HTTP 200');
      expect(text.includes('data-page="confirm"') && text.includes('<meta name="robots" content="noindex">'), 'Confirmation page must be the confirm entry, not indexed');
      expect(!text.includes('rel="canonical"'), 'Confirmation page must not declare a canonical URL');
    } else if (kind === 'api') {
      // The newsletter endpoints answer POSTs from the site's own pages only; nothing here sends email.
      expect(response.status === 403 && /application\/json/.test(type), 'Cross-origin POST must be refused with JSON 403');
      expect((response.headers.get('cache-control') ?? '').includes('no-store'), 'API answers must not be cached');
    } else if (kind === 'redirect') {
      const [, to] = REDIRECTS.find(([from]) => from === path);
      expect(response.status === 301, 'Former course introduction must redirect permanently (301)');
      expect(new URL(response.headers.get('location') ?? '', base).pathname === to, `Must redirect to ${to}`);
    } else if (kind === 'missing') {
      expect(response.status === 404, 'Missing path must return HTTP 404 without a redirect');
      // A missing Markdown version is an empty 404 from the Worker (or the static 404 page outside the blog).
      if (!path.endsWith('.md')) expect(/data-page="notfound"/.test(text), 'Missing path must serve the existing 404 entry');
      expect(!/immutable|max-age\s*=\s*[1-9]\d*/i.test(row.cacheControl ?? ''), 'Missing response must not use long-lived browser caching');
    } else if (kind === 'llms') {
      expect(response.status === 200, 'llms.txt must return HTTP 200');
      expect(/^text\/plain\s*;\s*charset=utf-8$/i.test(type), 'llms.txt must declare UTF-8 for browser navigation');
      expect(text.startsWith('# Agentware Studio'), 'Wrong llms.txt content');
      expect(text.includes('https://agentware.studio/agentware.md'), 'llms.txt must link to agentware.md');
      expect(text.includes('https://agentware.studio/index.md') && text.includes('https://agentware.studio/blog/index.md'), 'llms.txt must link the pages\' Markdown versions');
      expect(!text.includes('\uFFFD'), 'llms.txt contains invalid UTF-8 or replacement characters');
    } else if (kind === 'llms-full') {
      expect(response.status === 200, 'llms-full.txt must return HTTP 200');
      expect(/^text\/plain\s*;\s*charset=utf-8$/i.test(type), 'llms-full.txt must declare UTF-8');
      expect(text.startsWith('# Agentware\n') && text.includes('## The Agentware Manifesto'), 'llms-full.txt must start with the Agentware guide');
      expect(EPISODES.every((e) => text.includes(`Source: https://agentware.studio/learn/ai-gacha/${e}/\n`)), 'llms-full.txt must include every English transcript');
    } else if (kind === 'markdown') {
      expect(response.status === 200, 'Markdown version must return HTTP 200');
      expect(/^text\/markdown\s*;\s*charset=utf-8$/i.test(type), 'Markdown version must declare UTF-8 Markdown');
      expect(text.startsWith('# ') && !/^\s*<!doctype html/i.test(text), 'Markdown version must be Markdown');
      expect(!text.includes('\uFFFD'), 'Markdown contains invalid UTF-8 or replacement characters');
    } else if (kind === 'agentware') {
      expect(response.status === 200, 'agentware.md must return HTTP 200');
      expect(/^text\/markdown\s*;\s*charset=utf-8$/i.test(type), 'agentware.md must declare UTF-8 Markdown for browser navigation');
      expect(text.startsWith('# Agentware'), 'Wrong agentware.md content');
      expect(text.includes('## Deterministic Core, Agentic Control Plane') && text.includes('## The Four Pillars') && text.includes('## The Agentware Manifesto') && text.includes('## AI Courses & Labs'), 'Missing expected agentware.md guide sections');
      expect(!text.includes('\uFFFD'), 'agentware.md contains invalid UTF-8 or replacement characters');
    } else if (kind === 'page') {
      expect(response.status === 200, 'Existing page must return HTTP 200');
      const page = /\/ai-gacha\/$/.test(path) ? 'course' : path.includes('/ai-gacha/') ? 'episode' : /\/products\/$/.test(path) ? 'products' : path.includes('/products/') ? 'product' : path.includes('/learn/') ? 'learn' : path.includes('/start/') ? 'start' : /\/blog\/$/.test(path) ? 'blog' : path.includes('/blog/') ? 'post' : 'home';
      expect(text.includes(`data-page="${page}"`), 'Wrong HTML entry');
      expect(type.includes('text/html'), 'Page must be HTML');
      expect(row.cacheControl === 'public, max-age=0, must-revalidate', 'Page must revalidate on every visit');
      expect(text.includes(`<link rel="alternate" type="text/markdown" href="https://agentware.studio${markdownPath(path)}">`), 'Page must link its Markdown version');
      expect(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org"/.test(text) && (page !== 'post' || text.includes('"@type":"BlogPosting"'))
        && (page !== 'product' || text.includes('"@type":"SoftwareApplication"')) && (page !== 'products' || text.includes('"@type":"CollectionPage"'))
        && (page !== 'episode' || (text.includes('"@type":"LearningResource"') && text.includes('"@type":"VideoObject"'))), 'Page must carry its structured data');
      // Check the URLs actually shipped by this deployment, including older builds.
      // Island scripts are referenced by component-url / renderer-url rather than src.
      for (const [, href] of text.matchAll(/(?:src|href|component-url|renderer-url)="(\/(?:assets|fonts|brand)\/[^"?#]+)"/g)) assets.add(href);
    } else {
      expect(response.status === 200, 'Referenced asset must return HTTP 200');
      expect(body.length > 0 && !type.includes('text/html') && !/^\s*<!doctype html/i.test(text), 'Referenced asset returned HTML or an empty body');
    }
    row.problems = problems;
    row.pass = problems.length === 0;
  } catch (error) {
    row.problems = [error.message];
  }
}

async function batch(items, run) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (next < items.length) await run(items[next++]);
  }));
}

// The pages are the ones the deployed sitemap lists: exactly the localized pages (eight home pages, the course
// introduction and the course transcripts in en, zh and ja, the newsletter sign-up page in all eight, the product list and each product's page
// in en, zh and ja), plus the blog (an index for each blog
// language and the posts, which change with publishing).
const LOCALE_PATHS = ['', 'zh/', 'ja/', 'ko/', 'es/', 'fr/', 'de/', 'pt-br/'];
const LEARN_PATHS = ['', 'zh/', 'ja/'];
// The products (src/products/index.ts PRODUCTS), in the same three languages as the course introduction.
const PRODUCT_SLUGS = ['voxnexus'];
const PRODUCT_PAGES = LEARN_PATHS.flatMap((l) => [`/${l}products/`, ...PRODUCT_SLUGS.map((s) => `/${l}products/${s}/`)]);
// The course transcripts: a list and one page per published episode (src/course/data).
const EPISODES = readdirSync(new URL('../src/course/data/', import.meta.url)).map((f) => f.replace('.json', ''));
const COURSE_LISTS = LEARN_PATHS.map((l) => `/${l}learn/ai-gacha/`);
const COURSE_PAGES = COURSE_LISTS.flatMap((p) => [p, ...EPISODES.map((e) => `${p}${e}/`)]);
const expected = [...LOCALE_PATHS.map((l) => `/${l}`), ...LEARN_PATHS.map((l) => `/${l}learn/`), ...LOCALE_PATHS.map((l) => `/${l}start/`), ...PRODUCT_PAGES, ...COURSE_PAGES].sort();
// The other locales' former course introductions (public/_redirects).
const REDIRECTS = LOCALE_PATHS.filter((l) => !LEARN_PATHS.includes(l)).flatMap((l) => [
  [`/${l}learn`, '/learn/'], [`/${l}learn/`, '/learn/'], [`/${l}learn/index.md`, '/learn/index.md'],
]);
const sitemapResponse = await fetch(new URL('/sitemap.xml', base), { redirect: 'manual', signal: AbortSignal.timeout(15000) });
if (sitemapResponse.status !== 200 || !/xml/.test(sitemapResponse.headers.get('content-type') ?? '')) {
  throw new Error(`/sitemap.xml must return XML with HTTP 200 (got ${sitemapResponse.status} ${sitemapResponse.headers.get('content-type')})`);
}
const locs = [...(await sitemapResponse.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc));
if (locs.some((u) => u.origin !== 'https://agentware.studio')) throw new Error('Sitemap URLs must use the canonical origin');
const pages = locs.map((u) => u.pathname).sort();
const isBlog = (p) => /^\/(?:zh\/|ja\/)?blog\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?$/.test(p);
const site = pages.filter((p) => !isBlog(p));
if (JSON.stringify(site) !== JSON.stringify(expected)) throw new Error(`Sitemap pages differ from the localized pages: ${site.join(' ')}`);
for (const index of ['/blog/', '/zh/blog/', '/ja/blog/']) if (!pages.includes(index)) throw new Error(`Sitemap is missing ${index}`);
if (new Set(pages).size !== pages.length) throw new Error('Duplicate sitemap URLs');
await check('/llms.txt', 'llms');
await check('/llms-full.txt', 'llms-full');
await check('/agentware.md', 'agentware');
await batch(pages, (path) => check(path, 'page'));
await batch(REDIRECTS.map(([from]) => from), (path) => check(path, 'redirect'));
await batch(LOCALE_PATHS.map((l) => `/${l}start/confirm/`), (path) => check(path, 'confirm'));
await batch(['/api/newsletter/subscribe', '/api/newsletter/confirm'], (path) => check(path, 'api'));
await batch([...pages.map(markdownPath), ...COURSE_LISTS.map((p) => `${p}transcripts.md`)], (path) => check(path, 'markdown'));
await batch([...assets].sort(), (path) => check(path, 'asset'));
const missing = [
  '/.bashrc', `/${nonce}`, '/fr/products/', '/ko/products/voxnexus/', `/products/${nonce}/`, `/blog/${nonce}/`, ...pages.filter((path) => !path.endsWith('/learn/')).map((path) => `${path}${nonce}/nested`),
  ...['js', 'css', 'woff2'].map((extension) => `/assets/${nonce}.${extension}`), `/fonts/${nonce}.woff2`,
  // Under the blog font slices' immutable wildcard: the 404 must still revalidate.
  `/fonts/cjk/sc-000.${nonce}.woff2`,
  `/${nonce}/index.md`, `/blog/${nonce}/index.md`, `/zh/blog/${nonce}/index.md`, '/es/blog/index.md',
  // Transcripts of episodes that are not published, and in languages the course does not have.
  '/learn/ai-gacha/ep99/', '/learn/ai-gacha/ep99/index.md', '/zh/learn/ai-gacha/ep99/index.md', '/fr/learn/ai-gacha/', '/fr/learn/ai-gacha/index.md',
];
// A unique path is not proof of a cold cache: retain actual cache headers for
// both requests and leave origin/cache diagnosis to the deployment comparison.
for (const visit of ['first', 'repeat']) await batch(missing, (path) => check(path, 'missing', visit));
const failed = checks.filter((row) => !row.pass).length;
console.log(JSON.stringify({ base: base.origin, checked: checks.length, failed, checks }, null, 2));
if (failed) process.exitCode = 1;
