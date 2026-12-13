/**
 * KeepMore — Australian Money News Briefing
 *
 * Automatically refreshed every week via GitHub Actions (.github/workflows/weekly-news.yml)
 * running scripts/update-news.js, then committed as a static offline bundle so end users
 * get fresh Australian finance news with zero runtime API calls and zero tracking.
 *
 * Last automated refresh: 2026-12-13T07:22:57.662Z
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewsData = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SNAPSHOT_META = Object.freeze({
    "asOf": "13 December 2026",
    "lastUpdatedIso": "2026-12-13T07:22:57.662Z",
    "schedule": "Auto-updated every Monday via GitHub Actions",
    "rbaCashRate": 4.85,
    "rbaHikesThisYear": 5,
    "unemploymentForecast": 5,
    "concessionalCap": 32500,
    "sgRate": 12,
    "note": "Refreshed automatically every week from official Australian finance feeds (RBA, ABC News, Guardian AU & Google News AU) — bundled statically so KeepMore stays offline-ready with zero browser tracking."
});

  function fmt(n) {
    const abs = Math.abs(Math.round(Number(n) || 0));
    return (n < 0 ? '−$' : '$') + abs.toLocaleString('en-AU');
  }

  function pct(r) {
    return ((Number(r) || 0) * 100).toFixed(1).replace(/\.0$/, '') + '%';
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

  const RAW_ITEMS = [
    {
        "id": "low-income-aussies-to-retire-with-extra-49-000-1",
        "date": "13 Dec 2026",
        "category": "Super",
        "tone": "positive",
        "headline": "Low income Aussies to retire with extra $49,000 thanks superannuation rule change in 2027",
        "source": "Yahoo Finance Australia",
        "url": "https://news.google.com/rss/articles/CBMi0gFBVV95cUxNWUc3THNxRzM1YmlJMWIzZWlJSnFreGxTdTdLeHFhWklBNXpiTG8wSzB3SkNGWlhXaXFySmtoeXJ2emVyMjhYQmU0RXBRQVVzMWR6cUhpWWZmNnNNQUEyaFRsdF9SU0tZeHJ6dXhrWFc4QVo1NTM5ekJScFVIYzhDN2dHcUc1TnhsaVBydllReVBPUkFhbTZNcXh5bHJTQ1V4RmJGOUYzOV9SbjV2eVdsRlVlX2xVNHM0R014dmlmTnBEZlRBWUwtbVhvX1FlNTVkY3c?oc=5",
        "summary": "Latest Australian finance coverage from Yahoo Finance Australia. Click \"Read source\" for the full report and check the personalised budget impact below."
    },
    {
        "id": "myefo-was-long-on-politics-and-short-on-steps--2",
        "date": "11 Dec 2026",
        "category": "Tax & Policy",
        "tone": "positive",
        "headline": "Myefo was long on politics and short on steps to repair the budget. A gas tax would be a good place to start | Tom McIlroy",
        "source": "Guardian Australia Business",
        "url": "https://www.theguardian.com/australia-news/commentisfree/2026/dec/12/mid-year-budget-myefo-jim-chalmers-albanese-labor-budget-cost-of-living-inflation-savings-tax",
        "summary": "Jim Chalmers’ mid-year budget is unlikely to move the needle on inflation anytime soon as economists and MPs point to ‘obvious and easy’ savings that were missed Sign up for Guardian Australia’s Politics, really newsletter here Jim…"
    },
    {
        "id": "the-missing-link-that-led-to-400pc-hikes-in-ho-3",
        "date": "10 Dec 2026",
        "category": "Cost of Living",
        "tone": "neutral",
        "headline": "The 'missing link' that led to 400pc hikes in home insurance premiums",
        "source": "ABC News Business",
        "url": "https://www.abc.net.au/news/2026-12-11/insurance-charleville-flood-mapping-suncorp-premiums/107484586",
        "summary": "Suncorp has pledged to lower home insurance premiums by $1,500 in one western Queensland town in a partnership with the local council and state government."
    },
    {
        "id": "the-rba-s-road-to-relief-what-s-next-for-inter-4",
        "date": "09 Dec 2026",
        "category": "RBA & Rates",
        "tone": "positive",
        "headline": "The RBA’s road to relief: What’s next for interest rates as 2026 wraps up",
        "source": "Real Estate",
        "url": "https://news.google.com/rss/articles/CBMiqgFBVV95cUxPVTRDeXdROUYtWTJsb211dDNRN2JDTnJYMlFtODJTWm1yX3JINDJTa29KR19DMHRrT25SVV9sM0ZFTFFUcDVzWHJRV1FCQjRGcWRfbmJBV2JwUkxhTWdPNWE3TVM1bUd1UTFFeC1RdDJPRDFTUXdOWlR3WDVLenBYN0RHXzJWRmhKa2FlbTJILXFsZ2tWLUFVckZsMERUY1hVWkpvYmVUdjdrdw?oc=5",
        "summary": "Latest Australian finance coverage from Real Estate. Click \"Read source\" for the full report and check the personalised budget impact below."
    },
    {
        "id": "rba-holds-rate-at-4-85-as-unanimous-vote-confi-5",
        "date": "08 Dec 2026",
        "category": "RBA & Rates",
        "tone": "warn",
        "headline": "RBA Holds Rate At 4.85% As Unanimous Vote Confirms Fears Over Inflation And Growth",
        "source": "Forbes",
        "url": "https://news.google.com/rss/articles/CBMiekFVX3lxTE9YLS15VHFYT2l6S2JOYXc0cVR5WkhOdDBSS0JVeXMzMF9rWHd5MmNET3NfQ19rNmUyQk93S0Z0SFVPdTRya1VmMkkwVHkteTVkeDZ4TlJIcVpmbVRKb1QySkdlZ2l5UzU4cERIMVpQNjdNeVZfdDNtdk9B?oc=5",
        "summary": "Latest Australian finance coverage from Forbes. Click \"Read source\" for the full report and check the personalised budget impact below."
    },
    {
        "id": "enjoy-christmas-because-next-year-you-might-be-6",
        "date": "02 Dec 2026",
        "category": "Jobs & Runway",
        "tone": "alert",
        "headline": "Enjoy Christmas, because next year you might be unemployed – for the good of the country | Greg Jericho",
        "source": "Guardian Australia Business",
        "url": "https://www.theguardian.com/business/grogonomics/2026/dec/03/australia-is-not-in-a-recession-but-there-truly-is-no-reason-to-wish-for-things-to-be-any-worse",
        "summary": "A slower economy with higher unemployment will only lead to more pain for no gain Get our breaking news email , free app or daily news podcast The September quarter GDP figures released on Wednesday showed the Australian economy…"
    }
];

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
