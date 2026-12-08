const fs = require('fs');
const http = require('http');
const path = require('path');
const server = require('./server');

const DOMAIN = 'https://size-once-1gqv.vercel.app';
const PAGES = [
  { file: 'index.html', route: '/' },
  { file: 'clothing-size-calculator.html', route: '/clothing-size-calculator' },
  { file: 'international-size-converter.html', route: '/international-size-converter' },
  { file: 'how-it-works.html', route: '/how-it-works' },
  { file: 'for-fashion-brands.html', route: '/for-fashion-brands' },
  { file: 'faq.html', route: '/faq' }
];

let failures = [];
function assert(condition, msg) {
  if (!condition) failures.push(msg);
}

const titles = new Set();
const descriptions = new Set();
const canonicals = new Set();

// Build ID map per file to validate #hash links
const fileIds = {};
for (const { file } of PAGES) {
  const html = fs.readFileSync(path.join(__dirname, file), 'utf8');
  fileIds[file] = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
}

for (const { file, route } of PAGES) {
  const html = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const expectedCanonical = `${DOMAIN}${route}`;

  // 1. Unique title & meta description
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  assert(Boolean(titleMatch), `${file}: missing <title>`);
  if (titleMatch) {
    assert(!titles.has(titleMatch[1]), `${file}: duplicate <title> "${titleMatch[1]}"`);
    titles.add(titleMatch[1]);
  }

  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/);
  assert(Boolean(descMatch), `${file}: missing meta description`);
  if (descMatch) {
    assert(!descriptions.has(descMatch[1]), `${file}: duplicate meta description`);
    descriptions.add(descMatch[1]);
  }

  // 2. Canonical & no noindex
  const canonMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/);
  assert(Boolean(canonMatch) && canonMatch[1] === expectedCanonical, `${file}: canonical mismatch (expected ${expectedCanonical}, got ${canonMatch && canonMatch[1]})`);
  if (canonMatch) {
    assert(!canonicals.has(canonMatch[1]), `${file}: duplicate canonical`);
    canonicals.add(canonMatch[1]);
  }
  assert(!/noindex/i.test(html), `${file}: unexpected noindex directive found`);
  assert(/property="og:title"/.test(html) && /name="twitter:title"/.test(html), `${file}: missing OG or Twitter tags`);

  // 3. Valid H1 single hierarchy
  const h1Matches = [...html.matchAll(/<h1\b/g)];
  assert(h1Matches.length === 1, `${file}: expected 1 <h1>, found ${h1Matches.length}`);

  // 4. Valid JSON-LD parsing
  const jsonLdMatches = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert(jsonLdMatches.length >= 1, `${file}: missing JSON-LD script`);
  for (const jm of jsonLdMatches) {
    try {
      const parsed = JSON.parse(jm[1]);
      assert(Boolean(parsed['@graph'] || parsed['@type']), `${file}: invalid JSON-LD structure`);
      if (file === 'faq.html') {
        const faqNode = (parsed['@graph'] || []).find(n => n['@type'] === 'FAQPage');
        assert(Boolean(faqNode && Array.isArray(faqNode.mainEntity) && faqNode.mainEntity.length >= 5), 'faq.html: missing FAQPage entities');
      } else {
        assert(!jm[1].includes('"FAQPage"'), `${file}: FAQPage schema should only appear on /faq`);
      }
    } catch (e) {
      assert(false, `${file}: JSON-LD parse error: ${e.message}`);
    }
  }

  // 5. Internal links check
  const hrefMatches = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  for (const href of hrefMatches) {
    if (href.startsWith('http') || href.startsWith('mailto:') || href === '#') continue;
    if (href.startsWith('#')) {
      const targetId = href.slice(1);
      assert(fileIds[file].has(targetId), `${file}: broken local hash link #${targetId}`);
    } else if (href.startsWith('/#')) {
      const targetId = href.slice(2);
      assert(fileIds['index.html'].has(targetId), `${file}: broken homepage hash link /#${targetId}`);
    } else if (href.startsWith('/')) {
      const [cleanPath, hash] = href.split('#');
      const targetPage = PAGES.find(p => p.route === cleanPath);
      if (targetPage) {
        if (hash) assert(fileIds[targetPage.file].has(hash), `${file}: broken hash ${href}`);
      } else {
        const diskPath = path.join(__dirname, cleanPath.slice(1));
        const htmlFallback = path.join(__dirname, `${cleanPath.slice(1)}.html`);
        assert(fs.existsSync(diskPath) || fs.existsSync(htmlFallback), `${file}: broken static path ${href}`);
      }
    }
  }
}

// 6. Sitemap, robots, Google verification, secrets scan
const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');
for (const { route } of PAGES) {
  assert(sitemap.includes(`<loc>${DOMAIN}${route}</loc>`), `sitemap.xml missing ${DOMAIN}${route}`);
}
assert(!sitemap.includes('google80eff6b99b6e3e0f.html'), 'sitemap.xml should not list verification file');

const robots = fs.readFileSync(path.join(__dirname, 'robots.txt'), 'utf8');
assert(robots.includes('Allow: /') && robots.includes(`Sitemap: ${DOMAIN}/sitemap.xml`), 'robots.txt invalid');

const gverify = fs.readFileSync(path.join(__dirname, 'google80eff6b99b6e3e0f.html'), 'utf8').trim();
assert(gverify === 'google-site-verification: google80eff6b99b6e3e0f.html', 'google verification file altered');

const jsCombined = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8') + fs.readFileSync(path.join(__dirname, 'pages.js'), 'utf8');
assert(!/service_role/i.test(jsCombined), 'Frontend JS mentions service_role');

// 7. HTTP server probe test
function fetchRoute(port, reqPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path: reqPath }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const routesToProbe = [
    '/',
    '/clothing-size-calculator',
    '/international-size-converter',
    '/how-it-works',
    '/for-fashion-brands',
    '/faq',
    '/sitemap.xml',
    '/robots.txt',
    '/google80eff6b99b6e3e0f.html',
    '/style.css',
    '/app.js',
    '/pages.js'
  ];

  for (const r of routesToProbe) {
    const res = await fetchRoute(port, r);
    assert(res.status === 200, `HTTP probe ${r} returned ${res.status}`);
  }
  server.close();

  if (failures.length > 0) {
    console.error('SEO & ROUTING CHECKS FAILED:');
    failures.forEach(f => console.error(' - ' + f));
    process.exit(1);
  }
  console.log(`ALL SEO, LINK, SCHEMA, SECURITY & HTTP PROBE CHECKS PASSED (${PAGES.length} pages, ${routesToProbe.length} endpoints).`);
})();
