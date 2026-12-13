'use strict';

/**
 * KeepMore — Automated Weekly Australian Money News Updater
 *
 * Fetches fresh Australian personal-finance, RBA, tax, super, jobs, and cost-of-living
 * articles from official/major Australian RSS feeds (zero npm dependencies, zero API keys),
 * classifies and deduplicates them, and regenerates js/news.js so KeepMore stays 100%
 * local-first, offline-capable, and strict-CSP compliant while refreshing automatically
 * every week via GitHub Actions.
 *
 * Usage:
 *   node scripts/update-news.js            # live update js/news.js
 *   node scripts/update-news.js --dry-run  # preview selected items without writing
 */

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const NEWS_JS_PATH = path.join(REPO_ROOT, 'js', 'news.js');

const FEEDS = [
  {
    name: 'Reserve Bank of Australia',
    url: 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml',
    defaultCategory: 'RBA & Rates',
    priority: 3,
    isAustralianSource: true
  },
  {
    name: 'ABC News Business',
    url: 'https://www.abc.net.au/news/feed/51892/rss.xml',
    defaultCategory: null,
    priority: 3,
    isAustralianSource: true
  },
  {
    name: 'Guardian Australia Business',
    url: 'https://www.theguardian.com/au/business/rss',
    defaultCategory: null,
    priority: 2,
    isAustralianSource: false
  },
  {
    name: 'Google News Australia',
    url: 'https://news.google.com/rss/search?q=(RBA+cash+rate+OR+Australia+cost+of+living+OR+Australia+rent+mortgage)+when:21d&hl=en-AU&gl=AU&ceid=AU:en',
    defaultCategory: null,
    priority: 2,
    isAggregator: true,
    isAustralianSource: true
  },
  {
    name: 'Google News Australia',
    url: 'https://news.google.com/rss/search?q=Australian+superannuation+OR+ATO+tax+bracket+when:30d&hl=en-AU&gl=AU&ceid=AU:en',
    defaultCategory: null,
    priority: 2,
    isAggregator: true,
    isAustralianSource: true
  }
];

const CATEGORY_RULES = [
  {
    category: 'RBA & Rates',
    tone: 'warn',
    keywords: [
      /\brba\b/i, /\breserve bank\b/i, /\bcash rate\b/i, /\binterest rate/i,
      /\bmortgage/i, /\bhome loan/i, /\binflation\b/i, /\bcpi\b/i,
      /\bsavings rate/i, /\bmonetary policy\b/i, /\brate hike/i, /\brate cut/i
    ]
  },
  {
    category: 'Tax & Policy',
    tone: 'positive',
    keywords: [
      /\bato\b/i, /\btax office\b/i, /\bincome tax\b/i, /\btax cut/i, /\btax bracket/i,
      /\bmedicare levy\b/i, /\bdeduction/i, /\bcapital gains\b/i, /\bnegative gearing\b/i,
      /\bfederal budget\b/i, /\bmyefo\b/i, /\btreasury\b/i, /\bhecs\b/i, /\bhelp debt\b/i
    ]
  },
  {
    category: 'Super',
    tone: 'positive',
    keywords: [
      /\bsuperannuation\b/i, /\bsuper fund/i, /\bsuper balance/i, /\bpayday super\b/i,
      /\bconcessional cap\b/i, /\bretirement\b/i, /\bsalary sacrifice\b/i, /\bsuper guarantee\b/i
    ]
  },
  {
    category: 'Jobs & Runway',
    tone: 'alert',
    keywords: [
      /\bunemployment\b/i, /\bjobless\b/i, /\bjobs?\b/i, /\blabour market\b/i, /\blabor market\b/i,
      /\bwages?\b/i, /\bpay rise\b/i, /\blayoff/i, /\bredundanc/i, /\bhiring\b/i, /\bemployment\b/i
    ]
  },
  {
    category: 'Cost of Living',
    tone: 'neutral',
    keywords: [
      /\bcost of living\b/i, /\brent(?:s|al|ers)?\b/i, /\bhousing\b/i, /\bproperty prices?\b/i,
      /\bgrocer(?:y|ies)\b/i, /\bsupermarket/i, /\belectricity\b/i, /\benergy bill/i,
      /\bpower bill/i, /\bpetrol\b/i, /\bfuel price/i, /\binsurance premium/i, /\bhousehold budget/i
    ]
  }
];

const EXCLUDE_PATTERNS = [
  /\bcricket\b/i, /\bafl\b/i, /\bnrl\b/i, /\btennis\b/i, /\bpremier league\b/i,
  /\bolympics\b/i, /\bcelebrity\b/i, /\bmovie\b/i, /\bbox office\b/i, /\brecipe\b/i,
  /\bhoroscope\b/i, /\bcrossword\b/i, /\bquiz\b/i, /\bfashion\b/i, /\blive blog\b/i,
  /\bcyber[-\s]?attack/i, /\bransomware\b/i, /\bhack(?:ed|ers?)\b/i, /\bdata breach\b/i,
  /\b(?:uk|britain|british|england|london|hmrc|bank of england|ftse|nhs|sterling|chancellor)\b/i,
  /\b(?:federal reserve|wall street|irs|401k|s&p 500|nasdaq|dow jones|us treasury|white house|fed chair)\b/i,
  /£/
];

const AU_SIGNAL_PATTERN = /\b(?:australia|australian|aussie|rba|reserve bank|ato|asx|abs|apra|asic|myefo|superannuation|payday super|medicare levy|hecs|sydney|melbourne|brisbane|perth|adelaide|canberra|treasurer|chalmers|bullock)\b|\/australia-news\//i;

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"');
}

function stripHtml(str) {
  return decodeHtmlEntities(str)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const cleaned = decodeHtmlEntities(rawUrl).trim();
  try {
    const u = new URL(cleaned);
    if (u.protocol !== 'https:') return '';
    return u.toString();
  } catch (_e) {
    return '';
  }
}

function extractTag(block, tagName) {
  const re = new RegExp('<' + tagName + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + tagName + '>', 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}

function extractAtomLink(block) {
  const alt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (alt) return alt[1];
  const any = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  return any ? any[1] : '';
}

/**
 * Parse RSS 2.0, RDF 1.0, or Atom XML feeds cleanly with zero external packages.
 */
function parseFeedXml(xmlText, feedMeta) {
  const meta = feedMeta || { name: 'Australian News', defaultCategory: null, priority: 1 };
  const xml = String(xmlText || '');
  const items = [];

  const blocks = xml.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)>/gi) || [];

  for (const block of blocks) {
    let headline = stripHtml(extractTag(block, 'title'));
    if (!headline || headline.length < 16) continue;

    // Extract publisher suffix from Google News headlines ("Headline - ABC News")
    let source = meta.name;
    const rssSource = stripHtml(extractTag(block, 'source'));
    if (rssSource) {
      source = rssSource;
    }
    if (meta.isAggregator && headline.includes(' - ')) {
      const parts = headline.split(' - ');
      const tail = parts[parts.length - 1].trim();
      if (tail.length >= 2 && tail.length <= 42) {
        source = rssSource || tail;
        headline = parts.slice(0, -1).join(' - ').trim();
      }
    }

    const rawLink = extractTag(block, 'link') || extractAtomLink(block) || extractTag(block, 'guid');
    const url = sanitizeHttpsUrl(rawLink);
    if (!url) continue;

    const rawDesc = extractTag(block, 'description') || extractTag(block, 'summary') || extractTag(block, 'content');
    let summary = stripHtml(rawDesc);
    // Clean Google News boilerplate descriptions that just repeat the headline + publisher
    if (meta.isAggregator && (summary.length < 40 || summary.startsWith(headline.slice(0, 30)))) {
      summary = 'Latest Australian finance coverage from ' + source + '. Click "Read source" for the full report and check the personalised budget impact below.';
    }
    summary = truncateClean(summary, 235);

    const rawDate = extractTag(block, 'pubDate') || extractTag(block, 'dc:date') || extractTag(block, 'published') || extractTag(block, 'updated');
    const parsedTime = Date.parse(rawDate);
    const timestamp = Number.isFinite(parsedTime) ? parsedTime : Date.now();

    items.push({
      headline,
      summary,
      source,
      url,
      timestamp,
      date: formatShortAuDate(new Date(timestamp)),
      defaultCategory: meta.defaultCategory || null,
      priority: meta.priority || 1,
      isAustralianSource: Boolean(meta.isAustralianSource)
    });
  }

  return items;
}

function truncateClean(text, maxLen) {
  const s = String(text || '').trim();
  if (s.length <= maxLen) return s;
  const sliced = s.slice(0, maxLen);
  const lastPeriod = sliced.lastIndexOf('. ');
  if (lastPeriod > maxLen * 0.55) {
    return sliced.slice(0, lastPeriod + 1);
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\-–—]+$/, '') + '…';
}

function formatShortAuDate(dateObj) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = dateObj instanceof Date && Number.isFinite(dateObj.getTime()) ? dateObj : new Date();
  const day = String(d.getUTCDate()).padStart(2, '0');
  return day + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
}

function formatLongAuDate(dateObj) {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const d = dateObj instanceof Date && Number.isFinite(dateObj.getTime()) ? dateObj : new Date();
  return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
}

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['australia', 'australian', 'says', 'amid', 'over', 'with', 'from', 'that', 'this', 'have', 'will', 'after', 'into', 'more'].includes(w))
  );
}

function similarity(aTokens, bTokens) {
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  let inter = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) inter++;
  }
  return inter / Math.min(aTokens.size, bTokens.size);
}

/**
 * Score & classify an article into KeepMore's 5 personal-finance categories.
 * Returns null if the article is not relevant to Australian personal finance / macro.
 */
function classifyArticle(article, nowMs) {
  const haystack = article.headline + ' ' + article.summary;
  for (const rx of EXCLUDE_PATTERNS) {
    if (rx.test(article.headline) || rx.test(article.summary)) return null;
  }

  // Ensure non-AU-exclusive feeds only pass through stories with explicit Australian relevance
  if (!article.isAustralianSource && !AU_SIGNAL_PATTERN.test(haystack + ' ' + article.url)) {
    return null;
  }

  let bestCategory = null;
  let bestTone = 'neutral';
  let bestHits = 0;

  for (const rule of CATEGORY_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (kw.test(article.headline)) hits += 2;
      else if (kw.test(article.summary)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCategory = rule.category;
      bestTone = rule.tone;
    }
  }

  if (bestHits === 0) {
    if (article.defaultCategory) {
      bestCategory = article.defaultCategory;
      bestTone = 'warn';
      bestHits = 1;
    } else {
      return null;
    }
  }

  // Refine tone from headline cues
  if (/\bcut(?:s|ting)?\b|\brelief\b|\bsave\b|\bdrop(?:s|ped)?\b|\bboost\b|\bbonus\b/i.test(article.headline)) {
    bestTone = 'positive';
  } else if (/\bsurge\b|\bhike\b|\bwarn(?:s|ing)?\b|\bfear\b|\bcrisis\b|\blayoff\b|\bjobless\b|\bstress\b/i.test(article.headline)) {
    bestTone = bestCategory === 'Jobs & Runway' ? 'alert' : 'warn';
  }

  // Recency score (favor articles from the last 21 days)
  const ageDays = Math.max(0, ((nowMs || Date.now()) - article.timestamp) / 86400000);
  const recencyBonus = ageDays <= 7 ? 5 : (ageDays <= 14 ? 3 : (ageDays <= 30 ? 1 : -3));
  const score = bestHits * 2 + (article.priority || 1) + recencyBonus;

  return Object.assign({}, article, {
    category: bestCategory,
    tone: bestTone,
    score: score,
    tokens: tokenize(article.headline)
  });
}

function slugifyId(headline, idx) {
  const base = String(headline || 'news')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 46);
  return (base || 'item') + '-' + (idx + 1);
}

/**
 * Deduplicate and select up to `limit` diverse, highest-signal Australian finance stories.
 */
function selectTopArticles(rawArticles, limit, nowMs) {
  const target = limit || 6;
  const now = nowMs || Date.now();

  // Classify and drop irrelevant or >90-day stale stories
  const scored = [];
  for (const a of rawArticles) {
    const ageDays = (now - a.timestamp) / 86400000;
    if (ageDays > 90) continue;
    const c = classifyArticle(a, now);
    if (c) scored.push(c);
  }

  scored.sort((a, b) => (b.score - a.score) || (b.timestamp - a.timestamp));

  // Deduplicate similar headlines
  const unique = [];
  for (const item of scored) {
    const isDup = unique.some((existing) =>
      existing.url === item.url || similarity(existing.tokens, item.tokens) >= 0.55
    );
    if (!isDup) unique.push(item);
  }

  // Pass 1: pick the strongest story from each distinct category for balanced dashboard coverage
  const selected = [];
  const usedUrls = new Set();
  const catCounts = {};
  for (const rule of CATEGORY_RULES) {
    const match = unique.find((u) => u.category === rule.category && !usedUrls.has(u.url));
    if (match && selected.length < target) {
      selected.push(match);
      usedUrls.add(match.url);
      catCounts[match.category] = (catCounts[match.category] || 0) + 1;
    }
  }

  // Pass 2: fill remaining slots (max 2 per category so one headline event never crowds out others)
  for (const item of unique) {
    if (selected.length >= target) break;
    if (!usedUrls.has(item.url) && (catCounts[item.category] || 0) < 2) {
      selected.push(item);
      usedUrls.add(item.url);
      catCounts[item.category] = (catCounts[item.category] || 0) + 1;
    }
  }

  // Sort final list newest-first for crisp reading
  selected.sort((a, b) => b.timestamp - a.timestamp);

  return selected.map((item, idx) => ({
    id: slugifyId(item.headline, idx),
    date: item.date,
    category: item.category,
    tone: item.tone,
    headline: item.headline,
    source: item.source,
    url: item.url,
    summary: item.summary
  }));
}

/**
 * Optionally extract an updated RBA cash rate from recent RBA headlines if explicitly stated.
 */
function detectCashRate(articles, fallbackRate) {
  for (const a of articles) {
    const text = a.headline + ' ' + a.summary;
    if (!/\brba\b|\bcash rate\b|\breserve bank\b/i.test(text)) continue;
    const m = text.match(/cash rate(?:\s+target)?(?:\s+(?:at|to|steady at|unchanged at|of|rises to|falls to|cut to|lifted to))?\s+(\d\.\d{1,2})\s*(?:%|per\s*cent)/i);
    if (m) {
      const rate = Number(m[1]);
      if (Number.isFinite(rate) && rate >= 0.1 && rate <= 15) {
        return rate;
      }
    }
  }
  return fallbackRate;
}

/**
 * Read existing macro indicators from js/news.js so fallback numbers stay accurate
 * when feeds don't explicitly mention a cash rate or forecast change.
 */
function readExistingMeta() {
  try {
    delete require.cache[require.resolve(NEWS_JS_PATH)];
    const current = require(NEWS_JS_PATH);
    if (current && current.SNAPSHOT_META) {
      return current.SNAPSHOT_META;
    }
  } catch (_e) {}
  return {
    rbaCashRate: 4.85,
    rbaHikesThisYear: 5,
    unemploymentForecast: 5.0,
    concessionalCap: 32500,
    sgRate: 12
  };
}

/**
 * Generate the complete, zero-dependency, offline-ready js/news.js module.
 */
function renderNewsModule(meta, rawItems) {
  const cleanMeta = {
    asOf: meta.asOf,
    lastUpdatedIso: meta.lastUpdatedIso,
    schedule: 'Auto-updated every Monday via GitHub Actions',
    rbaCashRate: meta.rbaCashRate,
    rbaHikesThisYear: meta.rbaHikesThisYear,
    unemploymentForecast: meta.unemploymentForecast,
    concessionalCap: meta.concessionalCap,
    sgRate: meta.sgRate,
    note: 'Refreshed automatically every week from official Australian finance feeds (RBA, ABC News, Guardian AU & Google News AU) — bundled statically so KeepMore stays offline-ready with zero browser tracking.'
  };

  return `/**
 * KeepMore — Australian Money News Briefing
 *
 * Automatically refreshed every week via GitHub Actions (.github/workflows/weekly-news.yml)
 * running scripts/update-news.js, then committed as a static offline bundle so end users
 * get fresh Australian finance news with zero runtime API calls and zero tracking.
 *
 * Last automated refresh: ${cleanMeta.lastUpdatedIso}
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewsData = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SNAPSHOT_META = Object.freeze(${JSON.stringify(cleanMeta, null, 4)});

  function fmt(n) {
    const abs = Math.abs(Math.round(Number(n) || 0));
    return (n < 0 ? '−$' : '$') + abs.toLocaleString('en-AU');
  }

  function pct(r) {
    return ((Number(r) || 0) * 100).toFixed(1).replace(/\\.0$/, '') + '%';
  }

  function buildWhyItMatters(category) {
    if (category === 'RBA & Rates') {
      return function (budget, tax) {
        const grossInterest = Math.round(budget.savingsBalance * budget.savingsApy);
        const afterTaxInterest = Math.round(grossInterest * (1 - tax.marginal.effectiveMarginalRate));
        if (budget.housingToNetRatio > 0.35) {
          return 'Housing takes ' + pct(budget.housingToNetRatio) + ' of your take-home pay — stress-test a +$250/mo rate or rent move on the left before locking in extra fixed costs.';
        }
        return 'Your ' + fmt(budget.savingsBalance) + ' cash buffer earns ~' + fmt(grossInterest) + '/yr (~' + fmt(afterTaxInterest) + '/yr after your ' + pct(tax.marginal.effectiveMarginalRate) + ' marginal rate).';
      };
    }
    if (category === 'Jobs & Runway') {
      return function (budget) {
        const stop = budget.runway.jobLossMonths;
        const lean = budget.runway.leanJobLossMonths;
        if (!Number.isFinite(stop)) {
          return 'Add your monthly rent and living expenses on the left to measure your realistic job-loss cash runway.';
        }
        if (stop < 6) {
          return 'If income stopped today, your savings last ' + stop.toFixed(1) + ' months at current spend (' + lean.toFixed(1) + ' months lean). Focus on closing the ' + fmt(budget.emergency.shortfall) + ' gap to your ' + budget.emergency.targetMonths + '-month goal.';
        }
        return 'Your ' + stop.toFixed(1) + '-month job-loss runway (' + lean.toFixed(1) + ' months lean) gives you strong breathing room in a softer hiring market.';
      };
    }
    if (category === 'Tax & Policy') {
      return function (budget, tax) {
        const toNext = tax.marginal.dollarsToNextBracket;
        if (toNext !== null && toNext <= 10000) {
          return 'Your next dollar is taxed at ' + pct(tax.marginal.effectiveMarginalRate) + ' and you sit only ' + fmt(toNext) + ' below the ' + tax.marginal.nextBracket.short + ' — check the Tax tab before a raise or bonus.';
        }
        return 'Your effective tax rate is ' + pct(tax.effectiveTaxRate) + ' (' + fmt(tax.totalTax) + '/yr total), and each extra $1,000 in eligible deductions saves ' + fmt(tax.savingPerExtra1000) + '.';
      };
    }
    if (category === 'Super') {
      return function (budget, tax) {
        if (tax.superCapExceededBy > 0) {
          return 'Heads up: your employer SG plus salary sacrifice exceeds the $32,500 concessional cap by ' + fmt(tax.superCapExceededBy) + '. Trim pre-tax super unless you have unused carry-forward cap.';
        }
        return 'You have ' + fmt(tax.superCapRemaining) + ' left under the $32,500 pre-tax super cap this year after ' + fmt(tax.employerSuperAnnual) + ' in 12% employer SG.';
      };
    }
    return function (budget) {
      const essentialShare = budget.expenses.total > 0 ? budget.expenses.essentialTotal / budget.expenses.total : 0;
      return 'Essentials (rent, bills, groceries, transport) make up ' + pct(essentialShare) + ' of your ' + fmt(budget.expenses.total) + '/mo spend — trimming recurring bills directly extends your cash runway.';
    };
  }

  const RAW_ITEMS = ${JSON.stringify(rawItems, null, 4)};

  const ITEMS = RAW_ITEMS.map(function (item) {
    return Object.assign({}, item, {
      whyItMatters: buildWhyItMatters(item.category)
    });
  });

  return {
    SNAPSHOT_META: SNAPSHOT_META,
    ITEMS: ITEMS
  };
});
`;
}

async function fetchFeed(feed) {
  try {
    const res = await fetch(feed.url, {
      headers: {
        'User-Agent': 'KeepMore-WeeklyNewsBot/1.0 (+https://github.com/Jimmygodlight/KeepMore)',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) {
      console.warn(`[warn] ${feed.name}: HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const parsed = parseFeedXml(xml, feed);
    console.log(`[feed] ${feed.name}: parsed ${parsed.length} items`);
    return parsed;
  } catch (err) {
    console.warn(`[warn] ${feed.name}: ${err.message}`);
    return [];
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const existingMeta = readExistingMeta();

  const results = await Promise.all(FEEDS.map(fetchFeed));
  const combined = results.flat();
  const now = new Date();
  const selected = selectTopArticles(combined, 6, now.getTime());

  console.log(`[select] Selected ${selected.length} curated Australian finance stories from ${combined.length} candidates.`);

  if (selected.length < 4) {
    console.warn('[keep] Fewer than 4 relevant stories fetched; preserving existing js/news.js unchanged.');
    return;
  }

  const detectedCashRate = detectCashRate(combined, existingMeta.rbaCashRate || 4.85);
  const nextMeta = {
    asOf: formatLongAuDate(now),
    lastUpdatedIso: now.toISOString(),
    rbaCashRate: detectedCashRate,
    rbaHikesThisYear: existingMeta.rbaHikesThisYear !== undefined ? existingMeta.rbaHikesThisYear : 5,
    unemploymentForecast: existingMeta.unemploymentForecast !== undefined ? existingMeta.unemploymentForecast : 5.0,
    concessionalCap: existingMeta.concessionalCap || 32500,
    sgRate: existingMeta.sgRate || 12
  };

  for (const s of selected) {
    console.log(`  - [${s.category}] (${s.date}) ${s.headline} — ${s.source}`);
  }

  if (dryRun) {
    console.log('[dry-run] Skipping write to js/news.js');
    return;
  }

  const output = renderNewsModule(nextMeta, selected);
  fs.writeFileSync(NEWS_JS_PATH, output, 'utf8');
  console.log(`[done] Updated ${NEWS_JS_PATH} (as of ${nextMeta.asOf}, cash rate ${nextMeta.rbaCashRate}%)`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[error] News update failed:', err);
    process.exit(1);
  });
}

module.exports = {
  FEEDS,
  decodeHtmlEntities,
  stripHtml,
  sanitizeHttpsUrl,
  parseFeedXml,
  classifyArticle,
  selectTopArticles,
  detectCashRate,
  renderNewsModule
};
