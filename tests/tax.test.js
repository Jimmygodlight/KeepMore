'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/tax.js');
const News = require('../js/news.js');

test('exports FY 2026–27 constants BR, CAP, and SG accurately', () => {
  assert.equal(T.FY, '2026–27');
  assert.equal(T.SG, 0.12);
  assert.equal(T.CAP, 32500);
  assert.equal(T.BR.length, 5);
  assert.deepEqual(
    T.BR.map((b) => b.rate),
    [0, 0.15, 0.30, 0.37, 0.45]
  );
  assert.deepEqual(
    T.BR.map((b) => b.min),
    [0, 18200, 45000, 135000, 190000]
  );
});

test('calcIncomeTax matches ATO FY 2026–27 resident brackets at every threshold', () => {
  assert.equal(T.calcIncomeTax(0).tax, 0);
  assert.equal(T.calcIncomeTax(18200).tax, 0);
  assert.equal(T.calcIncomeTax(18201).tax, 0.15);
  // $45,000: (45,000 - 18,200) * 0.15 = 4,020
  assert.equal(T.calcIncomeTax(45000).tax, 4020);
  // $96,000: 4,020 + (96,000 - 45,000) * 0.30 = 4,020 + 15,300 = 19,320
  assert.equal(T.calcIncomeTax(96000).tax, 19320);
  // $135,000: 4,020 + 90,000 * 0.30 = 31,020
  assert.equal(T.calcIncomeTax(135000).tax, 31020);
  // $190,000: 31,020 + 55,000 * 0.37 = 51,370
  assert.equal(T.calcIncomeTax(190000).tax, 51370);
  // $250,000: 51,370 + 60,000 * 0.45 = 78,370
  assert.equal(T.calcIncomeTax(250000).tax, 78370);
});

test('calcLito follows exact ATO phase-out tiers and never goes negative', () => {
  assert.equal(T.calcLito(0), 0);
  assert.equal(T.calcLito(22000), 700);
  assert.equal(T.calcLito(37500), 700);
  // $40,000: 700 - (2500 * 0.05) = 575
  assert.equal(T.calcLito(40000), 575);
  // $45,000: 700 - (7500 * 0.05) = 325
  assert.equal(T.calcLito(45000), 325);
  // $55,000: 325 - (10000 * 0.015) = 175
  assert.equal(T.calcLito(55000), 175);
  assert.equal(T.calcLito(66667), 0);
  assert.equal(T.calcLito(120000), 0);
});

test('LITO effectively makes up to ~$22,866 tax-free without reducing Medicare below 0', () => {
  // At $22,866: raw tax = (22866 - 18200) * 0.15 = 699.90, LITO = 700 -> net income tax = $0
  const low = T.calcTaxSummary({ grossAnnual: 22866 });
  assert.equal(low.incomeTaxNet, 0);
  assert.equal(low.medicareLevy, 0);
  assert.equal(low.totalTax, 0);
  assert.equal(low.netAnnual, 22866);
});

test('calcMedicareLevy applies low-income exemption, 10c/$1 shade-in, and full 2% rate', () => {
  assert.equal(T.calcMedicareLevy(0), 0);
  assert.equal(T.calcMedicareLevy(28011), 0);
  // Inside shade-in: $30,011 -> (30011 - 28011) * 0.10 = $200 (less than 2% = $600.22)
  assert.equal(T.calcMedicareLevy(30011), 200);
  // Above full threshold ($35,013.75): flat 2%
  assert.equal(T.calcMedicareLevy(50000), 1000);
  assert.equal(T.calcMedicareLevy(100000), 2000);
});

test('Medicare Levy Surcharge (MLS) applies only without private hospital cover and adds back salary sacrifice', () => {
  const withCover = T.calcTaxSummary({ grossAnnual: 120000, hasPrivateHospitalCover: true });
  assert.equal(withCover.mls, 0);

  const withoutCover = T.calcTaxSummary({ grossAnnual: 120000, hasPrivateHospitalCover: false });
  assert.equal(withoutCover.mlsRate, 0.01);
  assert.equal(withoutCover.mls, 1200);

  // Salary sacrifice of $20,000 drops taxable income to $100k, but MLS income remains $120k!
  const withSacrifice = T.calcTaxSummary({
    grossAnnual: 120000,
    salarySacrificeAnnual: 20000,
    hasPrivateHospitalCover: false
  });
  assert.equal(withSacrifice.taxableIncome, 100000);
  assert.equal(withSacrifice.mlsIncome, 120000);
  assert.equal(withSacrifice.mls, 1200);

  // Marginal rate near MLS cliff ($104,950) does not explode into a discontinuous cliff spike
  const nearCliff = T.getMarginalInfo(104950, 104950, false);
  assert.ok(nearCliff.effectiveMarginalRate >= 0.30 && nearCliff.effectiveMarginalRate <= 0.35);
  assert.ok(nearCliff.phaseZoneNote && nearCliff.phaseZoneNote.includes('$105,000'));
});

test('salary sacrifice lowers personal tax, tracks $32,500 cap, and computes net benefit after 15% super tax', () => {
  const s = T.calcTaxSummary({
    grossAnnual: 100000,
    salarySacrificeAnnual: 10000
  });
  // Employer SG = 12% of $100k = $12,000; total concessional = $22,000; remaining = $10,500
  assert.equal(s.employerSuperAnnual, 12000);
  assert.equal(s.totalConcessionalSuper, 22000);
  assert.equal(s.superCapRemaining, 10500);
  assert.equal(s.superCapExceededBy, 0);
  // In 30% + 2% Medicare bracket: $10,000 sacrifice saves $3,200 personal tax minus $1,500 super tax = $1,700 net
  assert.equal(s.salarySacrificeIncomeTaxSaved, 3200);
  assert.equal(s.salarySacrificeSuperTax, 1500);
  assert.equal(s.salarySacrificeNetBenefit, 1700);
});

test('excess concessional super cap is flagged cleanly', () => {
  const s = T.calcTaxSummary({
    grossAnnual: 200000, // SG = $24,000
    salarySacrificeAnnual: 12000 // Total = $36,000 -> exceeds $32,500 by $3,500
  });
  assert.equal(s.totalConcessionalSuper, 36000);
  assert.equal(s.superCapRemaining, 0);
  assert.equal(s.superCapExceededBy, 3500);
});

test('savingPerExtra1000 matches marginal rate in standard brackets', () => {
  const s96k = T.calcTaxSummary({ grossAnnual: 96000 });
  // 30% bracket + 2% Medicare = $320 per $1,000
  assert.equal(s96k.savingPerExtra1000, 320);

  const s160k = T.calcTaxSummary({ grossAnnual: 160000 });
  // 37% bracket + 2% Medicare = $390 per $1,000
  assert.equal(s160k.savingPerExtra1000, 390);

  const s220k = T.calcTaxSummary({ grossAnnual: 220000 });
  // 45% bracket + 2% Medicare = $470 per $1,000
  assert.equal(s220k.savingPerExtra1000, 470);
});

test('calcPayRiseImpact accurately splits raise into take-home, tax, and extra 12% super', () => {
  const impact = T.calcPayRiseImpact({ grossAnnual: 130000 }, 10000);
  // First $5,000 taxed at 32% ($1,600), next $5,000 taxed at 39% ($1,950) => $3,550 tax, $6,450 net
  assert.equal(impact.extraTaxAnnual, 3550);
  assert.equal(impact.extraNetAnnual, 6450);
  assert.equal(impact.extraEmployerSuperAnnual, 1200);
  assert.equal(impact.crossedBracket, true);
});

test('calcBudgetAndRunway computes sustainable runway, job-loss runway, and cash-burn runway accurately', () => {
  // Cash-flow positive case (0% APY for exact hand verification)
  const b = T.calcBudgetAndRunway({
    grossMonthly: 8000,
    salarySacrificeMonthly: 0,
    deductionsAnnual: 0,
    donationsAnnual: 0,
    savingsBalance: 24000,
    savingsApy: 0,
    rentMonthly: 2000,
    billsMonthly: 500,
    groceriesMonthly: 500,
    transportMonthly: 200,
    discretionaryMonthly: 800, // total expenses = $4,000/mo, essential = $3,200/mo
    emergencyTargetMonths: 6
  });
  assert.equal(b.expenses.total, 4000);
  assert.equal(b.expenses.essentialTotal, 3200);
  assert.equal(b.runway.continueMonths, Infinity);
  assert.equal(b.runway.jobLossMonths, 6);
  assert.equal(b.runway.leanJobLossMonths, 7.5);
  assert.equal(b.emergency.shortfall, 0);
  assert.equal(b.series.length, 37); // Month 0..36

  // Cash-flow negative case
  const burning = T.calcBudgetAndRunway({
    grossMonthly: 3000,
    savingsBalance: 10000,
    savingsApy: 0,
    rentMonthly: 3500,
    billsMonthly: 500,
    groceriesMonthly: 500,
    transportMonthly: 200,
    discretionaryMonthly: 300
  });
  assert.equal(burning.runway.status, 'burning');
  assert.ok(burning.monthlySurplus < 0);
  assert.ok(Number.isFinite(burning.runway.continueMonths) && burning.runway.continueMonths > 0);
});

test('calcSuperProjection grows monotonically and shows positive boost from salary sacrifice', () => {
  const p = T.calcSuperProjection({
    currentSuperBalance: 50000,
    age: 30,
    retirementAge: 67,
    grossAnnual: 100000,
    salarySacrificeAnnual: 6000,
    realReturnRate: 0.055
  });
  assert.equal(p.years, 37);
  assert.equal(p.points.length, 38);
  assert.ok(p.withSacrificeAtRetirement > p.baselineAtRetirement);
  assert.ok(p.maxedCapAtRetirement >= p.withSacrificeAtRetirement);
  assert.equal(p.sacrificeBoost, T.roundCents(p.withSacrificeAtRetirement - p.baselineAtRetirement));
});

test('engine sanitizes NaN, negative, and extreme inputs safely', () => {
  const safeTax = T.calcTaxSummary({
    grossAnnual: -5000,
    salarySacrificeAnnual: NaN,
    deductionsAnnual: Infinity,
    donationsAnnual: 'invalid'
  });
  assert.equal(safeTax.grossAnnual, 0);
  assert.equal(safeTax.totalTax, 0);
  assert.equal(safeTax.netAnnual, 0);

  const safeBudget = T.calcBudgetAndRunway({
    grossMonthly: NaN,
    savingsBalance: -100,
    rentMonthly: 'nope'
  });
  assert.ok(Number.isFinite(safeBudget.tax.netMonthly));
  assert.ok(Number.isFinite(safeBudget.expenses.total));
});

test('NewsData snapshot renders personalised whyItMatters cleanly across all items and edge budgets', () => {
  assert.ok(typeof News.SNAPSHOT_META.rbaCashRate === 'number' && News.SNAPSHOT_META.rbaCashRate > 0 && News.SNAPSHOT_META.rbaCashRate < 20);
  assert.ok(typeof News.SNAPSHOT_META.unemploymentForecast === 'number' && News.SNAPSHOT_META.unemploymentForecast > 0);
  assert.ok(News.ITEMS.length >= 4);

  const testStates = [
    { grossMonthly: 0, savingsBalance: 0, rentMonthly: 0, billsMonthly: 0, groceriesMonthly: 0, transportMonthly: 0, discretionaryMonthly: 0 },
    { grossMonthly: 8000, savingsBalance: 28000, rentMonthly: 2200, billsMonthly: 650, groceriesMonthly: 750, transportMonthly: 320, discretionaryMonthly: 880 },
    { grossMonthly: 18000, salarySacrificeMonthly: 2000, hasPrivateHospitalCover: false, savingsBalance: 120000, rentMonthly: 4000, billsMonthly: 900, groceriesMonthly: 1000, transportMonthly: 500, discretionaryMonthly: 2000 }
  ];

  for (const st of testStates) {
    const b = T.calcBudgetAndRunway(st);
    for (const item of News.ITEMS) {
      const msg = item.whyItMatters(b, b.tax);
      assert.equal(typeof msg, 'string');
      assert.ok(msg.length > 20, 'whyItMatters too short for ' + item.id);
      assert.ok(!msg.includes('NaN'), 'NaN leaked in ' + item.id);
      assert.ok(!msg.includes('undefined'), 'undefined leaked in ' + item.id);
    }
  }
});
