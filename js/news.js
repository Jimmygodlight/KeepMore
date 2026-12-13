/**
 * Australian Money News Briefing Snapshot (December 2026)
 *
 * Offline-first, zero-API editorial snapshot aligned with the FY 2026–27 budget tracker.
 * To refresh the snapshot, update SNAPSHOT_META and ITEMS below.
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
    asOf: 'December 2026',
    rbaCashRate: 4.85,
    rbaHikesThisYear: 5,
    unemploymentForecast: 5.0,
    concessionalCap: 32500,
    sgRate: 12,
    note: 'Bundled offline snapshot — zero external requests, zero tracking. Refresh by editing js/news.js.'
  });

  function fmt(n) {
    const abs = Math.abs(Math.round(Number(n) || 0));
    return (n < 0 ? '−$' : '$') + abs.toLocaleString('en-AU');
  }

  function pct(r) {
    return ((Number(r) || 0) * 100).toFixed(1).replace(/\.0$/, '') + '%';
  }

  const ITEMS = [
    {
      id: 'rba-cash-rate-dec-2026',
      date: '10 Dec 2026',
      category: 'RBA & Rates',
      tone: 'warn',
      headline: 'RBA holds cash rate at 4.85% after five rate rises in 2026',
      source: 'Reserve Bank of Australia',
      summary: 'Sticky services inflation pushed the cash rate up five times across 2026 to 4.85%. Variable mortgage and rent pass-through remain elevated, while high-interest savings accounts pay around 4.8%–5.3% before tax.',
      metricLabel: 'Cash rate',
      metricValue: '4.85%',
      whyItMatters: function (budget, tax) {
        const grossInterest = Math.round(budget.savingsBalance * budget.savingsApy);
        const afterTaxInterest = Math.round(grossInterest * (1 - tax.marginal.effectiveMarginalRate));
        if (budget.housingToNetRatio > 0.35) {
          return 'Housing already takes ' + pct(budget.housingToNetRatio) + ' of your take-home pay — stress-test a +$250/mo rent or mortgage rise before committing to extra fixed costs.';
        }
        return 'Your ' + fmt(budget.savingsBalance) + ' cash buffer earns ~' + fmt(grossInterest) + '/yr (~' + fmt(afterTaxInterest) + '/yr after your ' + pct(tax.marginal.effectiveMarginalRate) + ' marginal rate).';
      }
    },
    {
      id: 'treasury-unemployment-5pct',
      date: '04 Dec 2026',
      category: 'Jobs & Runway',
      tone: 'alert',
      headline: 'Treasury mid-year outlook forecasts unemployment rising toward 5.0%',
      source: 'Australian Treasury MYEFO',
      summary: 'Tighter financial conditions are cooling private hiring, with job-search durations lengthening in tech, consulting, and discretionary retail. A 6-month cash runway provides breathing room without forced asset sales.',
      metricLabel: 'Jobs forecast',
      metricValue: '5.0% unemp.',
      whyItMatters: function (budget) {
        const stop = budget.runway.jobLossMonths;
        const lean = budget.runway.leanJobLossMonths;
        if (!Number.isFinite(stop)) {
          return 'With zero recorded monthly expenses, add your true rent and bills on the left to see your realistic job-loss runway.';
        }
        if (stop < 6) {
          return 'If income stopped today, your savings last ' + stop.toFixed(1) + ' months at current spend (' + lean.toFixed(1) + ' months lean). Aim to close the ' + fmt(budget.emergency.shortfall) + ' gap to your ' + budget.emergency.targetMonths + '-month target.';
        }
        return 'Your ' + stop.toFixed(1) + '-month job-loss runway (' + lean.toFixed(1) + ' months lean) puts you ahead of a 5% unemployment hiring slowdown.';
      }
    },
    {
      id: 'fy2627-15pct-tax-bracket',
      date: '01 Jul 2026',
      category: 'Tax & Policy',
      tone: 'positive',
      headline: 'FY 2026–27 tax cuts: the $18,201–$45,000 bracket dropped from 16% to 15%',
      source: 'Australian Taxation Office',
      summary: 'From 1 July 2026, every Australian resident taxpayer earning over $45,000 keeps an extra $268/yr from the 1 percentage point cut in the lower bracket, with the $45k–$135k band steady at 30%.',
      metricLabel: 'Lower rate',
      metricValue: '15% (was 16%)',
      whyItMatters: function (budget, tax) {
        const toNext = tax.marginal.dollarsToNextBracket;
        if (toNext !== null && toNext <= 10000) {
          return 'Your next dollar is taxed at ' + pct(tax.marginal.effectiveMarginalRate) + ' and you are only ' + fmt(toNext) + ' below the ' + tax.marginal.nextBracket.short + ' — check the Tax tab before any bonus or pay rise.';
        }
        return 'Your effective tax rate is ' + pct(tax.effectiveTaxRate) + ' (' + fmt(tax.totalTax) + '/yr total), and your next dollar is taxed at ' + pct(tax.marginal.effectiveMarginalRate) + '.';
      }
    },
    {
      id: 'payday-super-and-cap-32500',
      date: '15 Nov 2026',
      category: 'Super',
      tone: 'positive',
      headline: 'Payday Super & $32,500 concessional cap reshape pre-tax retirement planning',
      source: 'ATO & Superannuation Updates',
      summary: 'Employer 12% SG contributions now land alongside pay cycles, compounding earlier and making real-time cap tracking easier. The annual pre-tax cap sits at $32,500 for 2026–27.',
      metricLabel: 'Pre-tax cap',
      metricValue: '$32,500 / yr',
      whyItMatters: function (budget, tax) {
        if (tax.superCapExceededBy > 0) {
          return 'Watch out: your employer SG plus salary sacrifice exceeds the $32,500 cap by ' + fmt(tax.superCapExceededBy) + '. Trim salary sacrifice unless you have unused carry-forward cap.';
        }
        return 'You have ' + fmt(tax.superCapRemaining) + ' of unused concessional cap headroom this financial year after ' + fmt(tax.employerSuperAnnual) + ' in 12% employer SG.';
      }
    },
    {
      id: 'rental-and-utilities-cpi',
      date: '27 Nov 2026',
      category: 'Cost of Living',
      tone: 'neutral',
      headline: 'Capital-city rents and electricity bills stay sticky as rebates taper',
      source: 'ABS Monthly CPI Indicator',
      summary: 'Housing and household energy remain the stickiest components of household budgets across Sydney, Melbourne, and Brisbane, keeping essential living costs well above pre-2024 norms.',
      metricLabel: 'Focus area',
      metricValue: 'Fixed bills',
      whyItMatters: function (budget) {
        const essentialShare = budget.expenses.total > 0 ? budget.expenses.essentialTotal / budget.expenses.total : 0;
        return 'Essentials (rent, bills, groceries, transport) make up ' + pct(essentialShare) + ' of your ' + fmt(budget.expenses.total) + '/mo spend. Renegotiating energy/insurance or trimming discretionary spend directly extends your job-loss runway.';
      }
    },
    {
      id: 'mls-threshold-2026-27',
      date: '22 Oct 2026',
      category: 'Tax & Policy',
      tone: 'neutral',
      headline: 'Medicare Levy Surcharge threshold sits at $105,000 for singles in 2026–27',
      source: 'Australian Taxation Office',
      summary: 'Singles whose income for MLS purposes (taxable income plus salary sacrifice) crosses $105,000 without private hospital cover face a 1.0%–1.5% surcharge — and salary sacrifice does NOT reduce MLS income.',
      metricLabel: 'Single MLS',
      metricValue: '$105,000',
      whyItMatters: function (budget, tax) {
        if (tax.mlsIncome > 105000) {
          return 'Your MLS income (' + fmt(tax.mlsIncome) + ') is above $105,000. ' + (tax.hasPrivateHospitalCover ? 'Holding eligible hospital cover is currently avoiding the surcharge.' : 'Without private hospital cover, MLS adds ' + fmt(tax.mls) + '/yr to your tax bill.');
        }
        const gap = Math.round(105000 - tax.mlsIncome);
        return 'You are ' + fmt(gap) + ' below the $105,000 single MLS cliff — keep this threshold in mind if you negotiate a pay rise or bonus.';
      }
    }
  ];

  return {
    SNAPSHOT_META: SNAPSHOT_META,
    ITEMS: ITEMS
  };
});
