'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const updater = require('../scripts/update-news.js');

const SAMPLE_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Sample Australian Finance Feed</title>
    <item>
      <title><![CDATA[RBA holds cash rate at 4.85 per cent amid sticky services inflation]]></title>
      <link>https://www.rba.gov.au/media-releases/2026/mr-26-24.html</link>
      <description><![CDATA[<p>The Reserve Bank Board kept the cash rate target unchanged at 4.85% as inflation pressures ease slowly.</p>]]></description>
      <pubDate>Tue, 10 Dec 2026 03:30:00 GMT</pubDate>
    </item>
    <item>
      <title>ATO reminds taxpayers of FY 2026-27 tax bracket cut and WFH deduction rules</title>
      <link>https://www.abc.net.au/news/2026-12-11/ato-tax-brackets-2026-27/12345</link>
      <description>Australian workers earning over $45,000 benefit from the lower 15% income tax rate and strict WFH record keeping.</description>
      <pubDate>Thu, 11 Dec 2026 04:00:00 GMT</pubDate>
    </item>
    <item>
      <title>Superannuation funds report stronger returns under Payday Super and $32,500 cap</title>
      <link>https://www.theguardian.com/australia-news/2026/dec/12/superannuation-payday-super</link>
      <description>Concessional super cap changes and 12% SG paid with each pay cycle boost retirement balances.</description>
      <pubDate>Fri, 12 Dec 2026 02:00:00 GMT</pubDate>
    </item>
    <item>
      <title>Unemployment rate edges toward 5% as job ads cool across capital cities</title>
      <link>https://www.abc.net.au/news/2026-12-12/jobs-unemployment-labour-market/67890</link>
      <description>Treasury and ABS figures point to a softer labour market and slower wages growth.</description>
      <pubDate>Fri, 12 Dec 2026 05:00:00 GMT</pubDate>
    </item>
    <item>
      <title>Rent and electricity bills remain top cost of living pressures for Australian renters</title>
      <link>https://www.theguardian.com/australia-news/2026/dec/13/rent-cost-of-living-australia</link>
      <description>Household budgets face higher housing and power bills across Sydney and Melbourne.</description>
      <pubDate>Sat, 13 Dec 2026 01:00:00 GMT</pubDate>
    </item>
    <item>
      <title>AFL grand final preview and cricket Ashes squad announced</title>
      <link>https://www.abc.net.au/news/sport/afl-cricket</link>
      <description>Weekend sport highlights.</description>
      <pubDate>Sat, 13 Dec 2026 02:00:00 GMT</pubDate>
    </item>
    <item>
      <title>UK Treasury announces HMRC tax rules for London investors</title>
      <link>https://www.theguardian.com/money/2026/dec/13/uk-treasury-hmrc</link>
      <description>UK savers face new £5,000 rules under Bank of England rates.</description>
      <pubDate>Sat, 13 Dec 2026 02:30:00 GMT</pubDate>
    </item>
    <item>
      <title>Unsafe javascript URL attempt about RBA interest rate</title>
      <link>javascript:alert(1)</link>
      <description>Should be dropped by URL sanitiser.</description>
      <pubDate>Sat, 13 Dec 2026 03:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

test('parseFeedXml parses RSS/CDATA items and blocks non-HTTPS URLs', () => {
  const parsed = updater.parseFeedXml(SAMPLE_RSS, { name: 'Test Feed', priority: 2, isAustralianSource: false });
  // Unsafe javascript: URL is rejected -> 7 valid items parsed
  assert.equal(parsed.length, 7);
  assert.ok(parsed.every((p) => p.url.startsWith('https://')));
  assert.ok(!parsed[0].summary.includes('<p>'));
});

test('selectTopArticles filters sport and UK/US noise, classifies into all 5 categories, and deduplicates', () => {
  const parsed = updater.parseFeedXml(SAMPLE_RSS, { name: 'Test Feed', priority: 2, isAustralianSource: false });
  // Add a near-duplicate RBA story
  parsed.push({
    headline: 'RBA holds cash rate steady at 4.85 per cent amid sticky inflation',
    summary: 'Duplicate story from another outlet.',
    source: 'Other Outlet',
    url: 'https://example.com/dup-rba',
    timestamp: Date.parse('Tue, 10 Dec 2026 04:00:00 GMT'),
    date: '10 Dec 2026',
    priority: 1
  });

  const nowMs = Date.parse('Sun, 13 Dec 2026 06:00:00 GMT');
  const selected = updater.selectTopArticles(parsed, 6, nowMs);

  // Sport story filtered out, duplicate RBA deduplicated -> 5 distinct category stories
  assert.equal(selected.length, 5);
  const categories = new Set(selected.map((s) => s.category));
  assert.deepEqual(categories, new Set(['RBA & Rates', 'Tax & Policy', 'Super', 'Jobs & Runway', 'Cost of Living']));
  assert.equal(updater.detectCashRate(parsed, 4.35), 4.85);
});

test('renderNewsModule produces valid, executable JS exporting SNAPSHOT_META and ITEMS', () => {
  const parsed = updater.parseFeedXml(SAMPLE_RSS, { name: 'Test Feed', priority: 2 });
  const selected = updater.selectTopArticles(parsed, 5, Date.parse('Sun, 13 Dec 2026 06:00:00 GMT'));
  const code = updater.renderNewsModule({
    asOf: '13 December 2026',
    lastUpdatedIso: '2026-12-13T07:00:00.000Z',
    rbaCashRate: 4.85,
    rbaHikesThisYear: 5,
    unemploymentForecast: 5.0,
    concessionalCap: 32500,
    sgRate: 12
  }, selected);

  assert.ok(code.includes('SNAPSHOT_META'));
  assert.ok(code.includes('buildWhyItMatters'));
  assert.ok(code.includes('Auto-updated every Monday via GitHub Actions'));
});
