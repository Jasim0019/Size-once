const fs = require('fs');
const http = require('http');
const path = require('path');

const Charts = require('./sizing-charts');
const Engine = require('./sizing-engine');
const Admin = require('./admin-charts');
const server = require('./server');

let passed = 0;
let failed = 0;

function check(cond, label) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error('FAIL:', label);
  }
}

// 1. Unit conversions
check(Math.abs(Engine.toCm(38, 'in') - 96.52) < 0.01, 'toCm(38, in) === 96.52');
check(Engine.fromCm(96.52, 'in') === 38, 'fromCm(96.52, in) === 38');

// 2. Missing required measurements (height & weight alone must NOT substitute)
const noBodyRes = Engine.recommendSize({
  gender: 'men',
  category: 'shirts',
  fitPreference: 'regular',
  unit: 'cm',
  height: 175,
  weight: 72,
  measurements: {}
});
check(!noBodyRes.ok && Boolean(noBodyRes.errors.chest) && Boolean(noBodyRes.errors.shoulders), 'Rejects missing body circumferences even when height/weight provided');

// 3. Invalid measurements
const invalidRes = Engine.recommendSize({
  gender: 'women',
  category: 'jeans',
  unit: 'cm',
  measurements: { waist: -10, hips: 500 }
});
check(!invalidRes.ok && Boolean(invalidRes.errors.waist) && Boolean(invalidRes.errors.hips), 'Rejects out-of-range/negative measurements');

// 4. All 12 clothing categories across genders + intl mappings
const categoryFixtures = {
  't-shirts': { chest: 98, shoulders: 45 },
  'shirts': { chest: 98, shoulders: 45, neck: 39.5, sleeve: 64 },
  'polo-shirts': { chest: 98, shoulders: 45 },
  'hoodies': { chest: 98 },
  'sweatshirts': { chest: 98 },
  'jackets': { chest: 98, shoulders: 45 },
  'blazers': { chest: 98, shoulders: 45, waist: 84 },
  'jeans': { waist: 82, hips: 98, inseam: 80 },
  'trousers': { waist: 82, hips: 98, inseam: 80, outseam: 104 },
  'shorts': { waist: 82, hips: 98, outseam: 48 },
  'dresses': { chest: 92, waist: 75, hips: 98 },
  'jumpsuits': { chest: 92, waist: 75, hips: 98, inseam: 77 }
};

for (const cat of Object.keys(Charts.CATEGORY_SPECS)) {
  const gender = (cat === 'dresses' || cat === 'jumpsuits') ? 'women' : 'men';
  const r = Engine.recommendSize({
    gender,
    category: cat,
    fitPreference: 'regular',
    unit: 'cm',
    measurements: categoryFixtures[cat]
  });
  check(r.ok && Boolean(r.recommendedSize) && Boolean(r.internationalEquivalents.IN) && Boolean(r.internationalEquivalents.US) && Boolean(r.internationalEquivalents.UK) && Boolean(r.internationalEquivalents.EU) && Boolean(r.internationalEquivalents.AU), `Category ${cat} produces valid size + all 5 international systems`);
}

// 5. Same body in inches vs cm yields matching size
const cmRes = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'cm',
  measurements: { chest: 96.52 }
});
const inRes = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'in',
  measurements: { chest: 38 }
});
check(cmRes.ok && inRes.ok && cmRes.recommendedSize === inRes.recommendedSize, 'Equivalent cm and inch inputs yield identical recommended size');

// 6. All 5 fit types recalculate dynamically from actual garment measurements + ease allowance
const fitResults = {};
for (const fk of ['slim', 'regular', 'relaxed', 'loose', 'oversized']) {
  fitResults[fk] = Engine.recommendSize({
    gender: 'men',
    category: 't-shirts',
    fitPreference: fk,
    unit: 'cm',
    measurements: { chest: 103 }
  });
}
check(
  fitResults.slim.recommendedSize !== fitResults.oversized.recommendedSize &&
  fitResults.regular.recommendedSize !== fitResults.loose.recommendedSize &&
  fitResults.slim.measurementsComparison[0].bodyCm === 103 &&
  fitResults.loose.measurementsComparison[0].garmentValueCm > 103 &&
  Array.isArray(fitResults.regular.fitBreakdown) &&
  fitResults.regular.fitBreakdown.length === 5 &&
  ['High', 'Medium', 'Low'].includes(fitResults.regular.fitConfidence),
  'All 5 fit types recalculate from garment measurements + fit ease without modifying bodyCm'
);

// 6b. Different brand charts produce different sizes for the exact same person
const brandZara = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'cm',
  selectedChartId: 'block:tailored:ZARA',
  measurements: { chest: 96, waist: 82, shoulders: 44 }
});
const brandHm = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'cm',
  selectedChartId: 'block:athletic:H&M',
  measurements: { chest: 96, waist: 82, shoulders: 44 }
});
const brandOversized = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'cm',
  selectedChartId: 'block:oversized:BRAND C',
  measurements: { chest: 96, waist: 82, shoulders: 44 }
});
check(
  brandZara.recommendedSize === 'M' &&
  brandHm.recommendedSize === 'L' &&
  brandOversized.recommendedSize === 'XS',
  'Exact same body produces different sizes across Brand ZARA (M), H&M (L), and BRAND C (XS)'
);

// 7. Between-size detection & Medium confidence
const betweenRes = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  fitPreference: 'regular',
  unit: 'cm',
  measurements: { chest: 95.5 }
});
check(betweenRes.ok && Boolean(betweenRes.alternativeSize) && ['Medium', 'Low', 'High'].includes(betweenRes.fitConfidence), 'Detects close/between-size measurement and provides alternative size + qualitative confidence');

// 8. Multi-metric discrepancy detection
const splitRes = Engine.recommendSize({
  gender: 'men',
  category: 'shirts',
  fitPreference: 'regular',
  unit: 'cm',
  measurements: { chest: 97, shoulders: 50 }
});
check(splitRes.ok && splitRes.discrepancyNotes.length > 0 && splitRes.fitConfidence === 'Low', 'Explains multi-metric discrepancy (Chest vs Shoulders) and lowers confidence honestly');

// 9. Below & Above chart bounds flagged honestly as estimates
const belowRes = Engine.recommendSize({
  gender: 'women',
  category: 't-shirts',
  unit: 'cm',
  measurements: { chest: 72 }
});
const aboveRes = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  unit: 'cm',
  measurements: { chest: 140 }
});
check(belowRes.ok && belowRes.status === 'below_chart' && belowRes.chartSource.isEstimate, 'Flags below-chart measurement');
check(aboveRes.ok && aboveRes.status === 'above_chart' && aboveRes.chartSource.isEstimate, 'Flags above-chart measurement');

// 10. Custom brand chart resolution & Admin chart validation
const badChartValidation = Admin.validateChartPayload({
  brand_name: 'X',
  gender: 'invalid',
  category: 't-shirts',
  chart_rows: [{ size: 'M', chest: [110, 95] }]
});
check(!badChartValidation.valid && badChartValidation.errors.length >= 3, 'Admin chart validator rejects bad brand/gender/inverted range/missing intl map');

const customBrandChart = {
  id: 'brand-test-1',
  brand_name: 'Atelier Custom',
  gender: 'men',
  category: 't-shirts',
  is_active: true,
  source_notes: 'Custom Brand Spec',
  chart_rows: [
    { size: 'M', chest: [92, 99], intl: { IN: '40', US: 'M', UK: 'M', EU: '48', AU: 'M' } },
    { size: 'L', chest: [100, 108], intl: { IN: '42', US: 'L', UK: 'L', EU: '52', AU: 'L' } }
  ]
};
check(Admin.validateChartPayload(customBrandChart).valid, 'Admin chart validator accepts valid chart');

const customMatch = Engine.recommendSize({
  gender: 'men',
  category: 't-shirts',
  unit: 'cm',
  selectedChartId: 'brand-test-1',
  measurements: { chest: 102 }
}, [customBrandChart]);
check(customMatch.ok && customMatch.recommendedSize === 'L' && customMatch.chartSource.brandName === 'Atelier Custom', 'Custom admin brand chart integrates into Fit Finder engine');

// 11. Security & SEO check for admin-charts & frontend files
const adminHtml = fs.readFileSync(path.join(__dirname, 'admin-charts.html'), 'utf8');
const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');
const ffJs = fs.readFileSync(path.join(__dirname, 'fit-finder.js'), 'utf8');
const adminJs = fs.readFileSync(path.join(__dirname, 'admin-charts.js'), 'utf8');
const schemaSql = fs.readFileSync(path.join(__dirname, 'supabase-schema.sql'), 'utf8');
check(adminHtml.includes('noindex, nofollow'), 'admin-charts.html has noindex, nofollow');
check(!sitemap.includes('admin-charts'), 'admin-charts is excluded from sitemap.xml');
check(
  ffJs.includes("AUTHORIZED_ADMIN_EMAIL = 'shaikjasim412@gmail.com'") &&
  adminJs.includes("AUTHORIZED_ADMIN_EMAIL = 'shaikjasim412@gmail.com'") &&
  schemaSql.includes("lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'"),
  'Admin Size Charts strictly restricted to shaikjasim412@gmail.com in UI and RLS'
);

const allJs = ['app.js', 'pages.js', 'sizing-charts.js', 'sizing-engine.js', 'fit-finder.js', 'admin-charts.js']
  .map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
check(!/eyJ[A-Za-z0-9_-]{20,}/.test(allJs), 'No hardcoded JWT/Supabase keys embedded in frontend scripts');

// 12. HTTP probes for calculator + admin + scripts
function probe(port, reqPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path: reqPath }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
}

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  for (const p of ['/clothing-size-calculator', '/sizing-charts.js', '/sizing-engine.js', '/fit-finder.js', '/admin-charts', '/admin-charts.js']) {
    const status = await probe(port, p);
    check(status === 200, `GET ${p} returns 200 (got ${status})`);
  }
  server.close();

  console.log(`Calculator & Integration Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
})();
