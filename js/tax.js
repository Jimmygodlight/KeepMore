/**
 * Australian Personal Income Tax & Runway Engine (FY 2026–27)
 *
 * Pure, deterministic, zero-dependency calculation module.
 * Works both in the browser (attaches to window.TaxEngine) and in Node.js (module.exports)
 * so every calculation is directly covered by `npm test`.
 *
 * Keeping it current:
 * Each 1 July, update the BR, CAP, SG, LITO, MEDICARE, and MLS_TIERS constants below,
 * then run `npm test`.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TaxEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FY = '2026–27';

  /**
   * 2026–27 Australian resident income tax brackets (excludes 2% Medicare levy).
   * Source: ATO individual income tax rates from 1 July 2026 (16% tier reduced to 15%).
   */
  const BR = Object.freeze([
    Object.freeze({ min: 0,      max: 18200,    rate: 0.00, base: 0,     label: '$0 – $18,200',        short: 'Nil (0%)' }),
    Object.freeze({ min: 18200,  max: 45000,    rate: 0.15, base: 0,     label: '$18,201 – $45,000',   short: '15% bracket' }),
    Object.freeze({ min: 45000,  max: 135000,   rate: 0.30, base: 4020,  label: '$45,001 – $135,000',  short: '30% bracket' }),
    Object.freeze({ min: 135000, max: 190000,   rate: 0.37, base: 31020, label: '$135,001 – $190,000', short: '37% bracket' }),
    Object.freeze({ min: 190000, max: Infinity, rate: 0.45, base: 51370, label: '$190,001 and over',   short: '45% bracket' })
  ]);

  /** Superannuation Guarantee (SG) rate for FY 2026–27. */
  const SG = 0.12;

  /** Annual concessional (pre-tax) super contributions cap for FY 2026–27. */
  const CAP = 32500;

  /** Additional FY 2026–27 super thresholds. */
  const SUPER_RULES = Object.freeze({
    sgRate: SG,
    concessionalCap: CAP,
    nonConcessionalCap: 130000,
    maxSgBase: 270830,
    contribTaxRate: 0.15,
    div293Threshold: 250000,
    div293Rate: 0.15,
    carryForwardBalanceCap: 500000
  });

  /** Low Income Tax Offset (LITO) parameters for Australian residents. */
  const LITO = Object.freeze({
    maxOffset: 700,
    tier1Limit: 37500,
    tier1Rate: 0.05,
    tier2Limit: 45000,
    tier2Start: 325,
    tier2Rate: 0.015,
    cutoff: 66667
  });

  /** Medicare levy parameters for singles (standard 2% with 10c/$1 low-income shade-in). */
  const MEDICARE = Object.freeze({
    rate: 0.02,
    lowThreshold: 28011,
    shadeInRate: 0.10,
    fullThreshold: 35013.75 // lowThreshold * (shadeInRate / (shadeInRate - rate))
  });

  /** Medicare Levy Surcharge (MLS) thresholds for singles without private hospital cover (FY 2026–27). */
  const MLS_TIERS = Object.freeze([
    Object.freeze({ min: 0,      max: 105000,   rate: 0.00,   label: 'Base tier (0%)' }),
    Object.freeze({ min: 105000, max: 123000,   rate: 0.01,   label: 'Tier 1 (1.0%)' }),
    Object.freeze({ min: 123000, max: 164000,   rate: 0.0125, label: 'Tier 2 (1.25%)' }),
    Object.freeze({ min: 164000, max: Infinity, rate: 0.015,  label: 'Tier 3 (1.5%)' })
  ]);

  /** Sanitize any numeric input against NaN, Infinity, null, or out-of-range values. */
  function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return fallback !== undefined ? fallback : min;
    }
    if (num < min) return min;
    if (num > max) return max;
    return num;
  }

  function roundCents(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /**
   * Calculate gross resident income tax (before LITO and Medicare) and per-bracket breakdown.
   */
  function calcIncomeTax(taxableIncome) {
    const income = clampNumber(taxableIncome, 0, 1e9, 0);
    let total = 0;
    const brackets = BR.map(function (b) {
      const span = b.max === Infinity ? Infinity : b.max - b.min;
      const amountInBracket = income > b.min
        ? (b.max === Infinity ? income - b.min : Math.min(income, b.max) - b.min)
        : 0;
      const taxInBracket = amountInBracket * b.rate;
      total += taxInBracket;
      const isCurrent = income > b.min && income <= b.max || (income === 0 && b.min === 0);
      const fillRatio = span === Infinity
        ? (amountInBracket > 0 ? 1 : 0)
        : Math.min(1, amountInBracket / span);
      return {
        min: b.min,
        max: b.max,
        rate: b.rate,
        label: b.label,
        short: b.short,
        amountInBracket: roundCents(amountInBracket),
        taxInBracket: roundCents(taxInBracket),
        fillRatio: fillRatio,
        isCurrent: isCurrent
      };
    });

    return {
      tax: roundCents(total),
      brackets: brackets
    };
  }

  /**
   * Calculate Low Income Tax Offset (LITO).
   * LITO can reduce income tax to $0, never below $0, and cannot reduce Medicare levy.
   */
  function calcLito(taxableIncome) {
    const income = clampNumber(taxableIncome, 0, 1e9, 0);
    if (income <= 0) return 0;
    if (income <= LITO.tier1Limit) return LITO.maxOffset;
    if (income <= LITO.tier2Limit) {
      return roundCents(Math.max(0, LITO.maxOffset - (income - LITO.tier1Limit) * LITO.tier1Rate));
    }
    if (income < LITO.cutoff) {
      return roundCents(Math.max(0, LITO.tier2Start - (income - LITO.tier2Limit) * LITO.tier2Rate));
    }
    return 0;
  }

  /**
   * Calculate standard 2% Medicare levy with single low-income exemption and 10c/$1 shade-in.
   */
  function calcMedicareLevy(taxableIncome) {
    const income = clampNumber(taxableIncome, 0, 1e9, 0);
    if (income <= MEDICARE.lowThreshold) return 0;
    const fullLevy = income * MEDICARE.rate;
    const shadedLevy = (income - MEDICARE.lowThreshold) * MEDICARE.shadeInRate;
    return roundCents(Math.min(fullLevy, shadedLevy));
  }

  /**
   * Calculate Medicare Levy Surcharge (MLS) when the taxpayer does not hold private hospital cover.
   * Note: MLS income includes taxable income + reportable super contributions (salary sacrifice).
   */
  function calcMls(mlsIncome, hasPrivateHospitalCover) {
    if (hasPrivateHospitalCover !== false) {
      return { amount: 0, rate: 0, tierLabel: 'Exempt (private cover)' };
    }
    const income = clampNumber(mlsIncome, 0, 1e9, 0);
    for (let i = MLS_TIERS.length - 1; i >= 0; i--) {
      if (income > MLS_TIERS[i].min) {
        return {
          amount: roundCents(income * MLS_TIERS[i].rate),
          rate: MLS_TIERS[i].rate,
          tierLabel: MLS_TIERS[i].label
        };
      }
    }
    return { amount: 0, rate: 0, tierLabel: MLS_TIERS[0].label };
  }

  /**
   * Calculate total resident tax (income tax net of LITO + Medicare levy + optional MLS).
   */
  function calcTotalTaxAtIncome(taxableIncome, mlsIncome, hasPrivateHospitalCover) {
    const inc = clampNumber(taxableIncome, 0, 1e9, 0);
    const rawIncomeTax = calcIncomeTax(inc).tax;
    const rawLito = calcLito(inc);
    const appliedLito = Math.min(rawIncomeTax, rawLito);
    const incomeTaxNet = roundCents(Math.max(0, rawIncomeTax - appliedLito));
    const medicareLevy = calcMedicareLevy(inc);
    const mls = calcMls(mlsIncome !== undefined ? mlsIncome : inc, hasPrivateHospitalCover);
    return {
      rawIncomeTax: rawIncomeTax,
      lito: roundCents(appliedLito),
      incomeTaxNet: incomeTaxNet,
      medicareLevy: medicareLevy,
      mls: mls.amount,
      mlsRate: mls.rate,
      mlsTierLabel: mls.tierLabel,
      totalTax: roundCents(incomeTaxNet + medicareLevy + mls.amount)
    };
  }

  /**
   * Find current statutory bracket, distance to next bracket, and exact marginal tax rate on the next $1.
   */
  function getMarginalInfo(taxableIncome, mlsIncome, hasPrivateHospitalCover) {
    const income = clampNumber(taxableIncome, 0, 1e9, 0);
    const mlsInc = mlsIncome !== undefined ? clampNumber(mlsIncome, 0, 1e9, 0) : income;

    let idx = 0;
    for (let i = 0; i < BR.length; i++) {
      if (income >= BR[i].min) idx = i;
    }
    // Exact boundary rule: at $45,000, the next dollar ($45,001) enters the 30% bracket,
    // while your taxable income itself sat at the top of the 15% bracket.
    // For display clarity, determine current bracket for the income and next-dollar bracket.
    let currentIdx = 0;
    for (let i = 0; i < BR.length; i++) {
      if (income > BR[i].min && income <= BR[i].max) {
        currentIdx = i;
        break;
      }
      if (income === 0) {
        currentIdx = 0;
        break;
      }
    }

    const nextDollarIdx = Math.min(
      BR.length - 1,
      income >= BR[currentIdx].max ? currentIdx + 1 : currentIdx
    );

    const currentBracket = BR[currentIdx];
    const nextDollarBracket = BR[nextDollarIdx];
    const nextBracket = currentIdx < BR.length - 1 ? BR[currentIdx + 1] : null;
    const dollarsToNextBracket = nextBracket ? Math.max(0, roundCents(nextBracket.min - income)) : null;

    // Exact marginal rate on the next $1 via finite difference (captures LITO phase-out & Medicare shade-in)
    // Computed excluding discontinuous MLS cliff jumps, then adding ongoing MLS tier rate when active.
    const nowBaseTax = calcTotalTaxAtIncome(income, mlsInc, true);
    const nextBaseTax = calcTotalTaxAtIncome(income + 100, mlsInc + 100, true);
    const currentMls = calcMls(mlsInc, hasPrivateHospitalCover);
    const nextDollarTotalRate = roundCents((((nextBaseTax.totalTax - nowBaseTax.totalTax) / 100) + currentMls.rate) * 10000) / 10000;

    // Standard headline rate: statutory bracket + standard 2% Medicare (when above low-income threshold) + active MLS
    const medicareComponent = income >= MEDICARE.lowThreshold ? MEDICARE.rate : 0;
    const headlineMarginalRate = roundCents((nextDollarBracket.rate + medicareComponent + currentMls.rate) * 10000) / 10000;

    let phaseZoneNote = null;
    if (income > MEDICARE.lowThreshold && income < MEDICARE.fullThreshold) {
      phaseZoneNote = 'Inside Medicare levy low-income shade-in (10c/$1 until $35,014).';
    } else if (income >= LITO.tier1Limit && income < LITO.tier2Limit) {
      phaseZoneNote = 'Includes 5c/$1 LITO phase-out between $37,500 and $45,000.';
    } else if (income >= LITO.tier2Limit && income < LITO.cutoff) {
      phaseZoneNote = 'Includes 1.5c/$1 LITO phase-out between $45,000 and $66,667.';
    }
    if (!hasPrivateHospitalCover && mlsInc > 95000 && mlsInc <= 105000) {
      phaseZoneNote = 'Approaching $105,000 single MLS cliff (1% surcharge on full income without hospital cover).';
    }

    return {
      bracketIndex: currentIdx,
      currentBracket: currentBracket,
      nextDollarBracket: nextDollarBracket,
      nextBracket: nextBracket,
      statutoryRate: nextDollarBracket.rate,
      medicareRate: medicareComponent,
      headlineMarginalRate: headlineMarginalRate,
      effectiveMarginalRate: nextDollarTotalRate,
      dollarsToNextBracket: dollarsToNextBracket,
      phaseZoneNote: phaseZoneNote
    };
  }

  /**
   * Full FY 2026–27 tax and take-home pay summary for a single Australian resident.
   */
  function calcTaxSummary(input) {
    const opts = input || {};
    const grossAnnual = clampNumber(opts.grossAnnual, 0, 10000000, 0);
    const requestedSacrifice = clampNumber(opts.salarySacrificeAnnual, 0, grossAnnual, 0);
    const deductionsAnnual = clampNumber(opts.deductionsAnnual, 0, grossAnnual, 0);
    const donationsAnnual = clampNumber(opts.donationsAnnual, 0, grossAnnual, 0);
    const hasPrivateHospitalCover = opts.hasPrivateHospitalCover !== false;

    const employerSuperAnnual = roundCents(Math.min(grossAnnual, SUPER_RULES.maxSgBase) * SG);
    const totalConcessionalSuper = roundCents(employerSuperAnnual + requestedSacrifice);
    const superCapRemaining = roundCents(Math.max(0, CAP - totalConcessionalSuper));
    const superCapExceededBy = roundCents(Math.max(0, totalConcessionalSuper - CAP));

    const taxableIncome = roundCents(Math.max(0, grossAnnual - requestedSacrifice - deductionsAnnual - donationsAnnual));
    // MLS income includes taxable income + reportable employer super contributions (salary sacrifice)
    const mlsIncome = roundCents(taxableIncome + requestedSacrifice);

    const incomeTaxBreakdown = calcIncomeTax(taxableIncome);
    const taxDetail = calcTotalTaxAtIncome(taxableIncome, mlsIncome, hasPrivateHospitalCover);
    const marginal = getMarginalInfo(taxableIncome, mlsIncome, hasPrivateHospitalCover);

    // Super contributions tax on salary sacrifice (15%, plus Division 293 extra 15% over $250k combined income)
    const div293Income = taxableIncome + totalConcessionalSuper;
    const div293Excess = Math.max(0, div293Income - SUPER_RULES.div293Threshold);
    const div293TaxableContrib = Math.min(totalConcessionalSuper, div293Excess);
    const div293Tax = roundCents(div293TaxableContrib * SUPER_RULES.div293Rate);
    const salarySacrificeSuperTax = roundCents(requestedSacrifice * SUPER_RULES.contribTaxRate);

    // Cash take-home pay (gross minus salary sacrifice minus total tax)
    const netAnnual = roundCents(Math.max(0, grossAnnual - requestedSacrifice - taxDetail.totalTax));
    const effectiveTaxRate = grossAnnual > 0 ? taxDetail.totalTax / grossAnnual : 0;

    // Baseline comparison with $0 salary sacrifice, $0 deductions, $0 donations
    const baselineTax = calcTotalTaxAtIncome(grossAnnual, grossAnnual, hasPrivateHospitalCover);
    const personalTaxSavedTotal = roundCents(Math.max(0, baselineTax.totalTax - taxDetail.totalTax));

    // Isolate salary sacrifice tax saving (comparing gross - deductions - donations vs taxableIncome)
    const preSacrificeTaxable = Math.max(0, grossAnnual - deductionsAnnual - donationsAnnual);
    const preSacrificeTax = calcTotalTaxAtIncome(preSacrificeTaxable, preSacrificeTaxable, hasPrivateHospitalCover);
    const salarySacrificeIncomeTaxSaved = roundCents(Math.max(0, preSacrificeTax.totalTax - taxDetail.totalTax));
    const salarySacrificeNetBenefit = roundCents(salarySacrificeIncomeTaxSaved - salarySacrificeSuperTax);

    // Isolate deductions + donations saving
    const deductionsTaxSaved = roundCents(Math.max(0, baselineTax.totalTax - preSacrificeTax.totalTax));

    // Exact saving from an additional $1,000 deduction or DGR donation right now
    const afterExtra1000 = calcTotalTaxAtIncome(Math.max(0, taxableIncome - 1000), Math.max(0, mlsIncome - 1000), hasPrivateHospitalCover);
    const savingPerExtra1000 = roundCents(Math.max(0, taxDetail.totalTax - afterExtra1000.totalTax));

    // Exact net tax saving from an additional $1,000 salary sacrifice (net of 15% super contrib tax)
    const afterExtra1000Sac = calcTotalTaxAtIncome(Math.max(0, taxableIncome - 1000), mlsIncome, hasPrivateHospitalCover);
    const sacIncomeTaxSaved1000 = Math.max(0, taxDetail.totalTax - afterExtra1000Sac.totalTax);
    const netSavingPerExtra1000Sacrifice = roundCents(sacIncomeTaxSaved1000 - (taxableIncome >= 1000 ? 1000 * SUPER_RULES.contribTaxRate : taxableIncome * SUPER_RULES.contribTaxRate));

    return {
      fy: FY,
      grossAnnual: grossAnnual,
      grossMonthly: roundCents(grossAnnual / 12),
      grossFortnightly: roundCents(grossAnnual / 26),
      grossWeekly: roundCents(grossAnnual / 52),
      salarySacrificeAnnual: requestedSacrifice,
      deductionsAnnual: deductionsAnnual,
      donationsAnnual: donationsAnnual,
      taxableIncome: taxableIncome,
      mlsIncome: mlsIncome,
      hasPrivateHospitalCover: hasPrivateHospitalCover,
      employerSuperAnnual: employerSuperAnnual,
      totalConcessionalSuper: totalConcessionalSuper,
      superCapRemaining: superCapRemaining,
      superCapExceededBy: superCapExceededBy,
      div293Applies: div293Tax > 0,
      div293Tax: div293Tax,
      salarySacrificeSuperTax: salarySacrificeSuperTax,
      incomeTaxRaw: taxDetail.rawIncomeTax,
      lito: taxDetail.lito,
      incomeTaxNet: taxDetail.incomeTaxNet,
      medicareLevy: taxDetail.medicareLevy,
      mls: taxDetail.mls,
      mlsRate: taxDetail.mlsRate,
      mlsTierLabel: taxDetail.mlsTierLabel,
      totalTax: taxDetail.totalTax,
      netAnnual: netAnnual,
      netMonthly: roundCents(netAnnual / 12),
      netFortnightly: roundCents(netAnnual / 26),
      netWeekly: roundCents(netAnnual / 52),
      effectiveTaxRate: effectiveTaxRate,
      brackets: incomeTaxBreakdown.brackets,
      marginal: marginal,
      baselineTaxTotal: baselineTax.totalTax,
      personalTaxSavedTotal: personalTaxSavedTotal,
      salarySacrificeIncomeTaxSaved: salarySacrificeIncomeTaxSaved,
      salarySacrificeNetBenefit: salarySacrificeNetBenefit,
      deductionsTaxSaved: deductionsTaxSaved,
      savingPerExtra1000: savingPerExtra1000,
      netSavingPerExtra1000Sacrifice: netSavingPerExtra1000Sacrifice
    };
  }

  /**
   * Simulate how many months a starting savings balance lasts given a fixed monthly cashflow delta
   * and annual savings interest rate (APY), compounded monthly.
   * Returns Infinity when cashflow + interest keeps balance non-decreasing.
   */
  function simulateRunwayMonths(startingSavings, monthlyNetChange, annualInterestRate, maxMonths) {
    const cap = maxMonths || 600; // 50 years cap -> treated as Infinity
    let balance = clampNumber(startingSavings, 0, 1e9, 0);
    const delta = Number.isFinite(monthlyNetChange) ? monthlyNetChange : 0;
    const monthlyRate = clampNumber(annualInterestRate, 0, 0.25, 0) / 12;

    if (delta >= 0) return Infinity;
    if (balance <= 0) return 0;

    for (let m = 1; m <= cap; m++) {
      const interest = balance * monthlyRate;
      const next = balance + interest + delta;
      if (next <= 0) {
        const drop = balance - next;
        const frac = drop > 0 ? balance / drop : 0;
        return roundCents((m - 1) + Math.max(0, Math.min(1, frac)));
      }
      if (next >= balance) {
        return Infinity; // Interest covers the shortfall indefinitely
      }
      balance = next;
    }
    return Infinity;
  }

  /**
   * Complete budget, emergency-fund, pay-allocation, and 36-month runway projection.
   */
  function calcBudgetAndRunway(state) {
    const s = state || {};
    const grossMonthly = clampNumber(s.grossMonthly, 0, 100000, 8000);
    const salarySacrificeMonthly = clampNumber(s.salarySacrificeMonthly, 0, grossMonthly, 0);
    const deductionsAnnual = clampNumber(s.deductionsAnnual, 0, grossMonthly * 12, 0);
    const donationsAnnual = clampNumber(s.donationsAnnual, 0, grossMonthly * 12, 0);
    const hasPrivateHospitalCover = s.hasPrivateHospitalCover !== false;

    const savingsBalance = clampNumber(s.savingsBalance, 0, 10000000, 24000);
    const savingsApy = clampNumber(s.savingsApy, 0, 0.15, 0.0485); // Matches Dec 2026 cash-rate environment
    const rentMonthly = clampNumber(s.rentMonthly, 0, 50000, 2200);
    const billsMonthly = clampNumber(s.billsMonthly, 0, 50000, 650);
    const groceriesMonthly = clampNumber(s.groceriesMonthly, 0, 50000, 750);
    const transportMonthly = clampNumber(s.transportMonthly, 0, 50000, 320);
    const discretionaryMonthly = clampNumber(s.discretionaryMonthly, 0, 50000, 880);
    const emergencyTargetMonths = clampNumber(s.emergencyTargetMonths, 1, 24, 6);

    const tax = calcTaxSummary({
      grossAnnual: grossMonthly * 12,
      salarySacrificeAnnual: salarySacrificeMonthly * 12,
      deductionsAnnual: deductionsAnnual,
      donationsAnnual: donationsAnnual,
      hasPrivateHospitalCover: hasPrivateHospitalCover
    });

    const essentialExpensesMonthly = roundCents(rentMonthly + billsMonthly + groceriesMonthly + transportMonthly);
    const totalExpensesMonthly = roundCents(essentialExpensesMonthly + discretionaryMonthly);
    const monthlySurplus = roundCents(tax.netMonthly - totalExpensesMonthly);
    const savingsRate = tax.netMonthly > 0 ? monthlySurplus / tax.netMonthly : 0;

    // Runway if income stops today (full spend vs lean essentials-only spend)
    const jobLossRunwayMonths = totalExpensesMonthly > 0
      ? simulateRunwayMonths(savingsBalance, -totalExpensesMonthly, savingsApy, 600)
      : Infinity;
    const leanJobLossRunwayMonths = essentialExpensesMonthly > 0
      ? simulateRunwayMonths(savingsBalance, -essentialExpensesMonthly, savingsApy, 600)
      : Infinity;

    // Runway if current income continues
    const continueRunwayMonths = monthlySurplus >= 0
      ? Infinity
      : simulateRunwayMonths(savingsBalance, monthlySurplus, savingsApy, 600);

    // Emergency fund progress
    const emergencyFundTarget = roundCents(totalExpensesMonthly * emergencyTargetMonths);
    const emergencyFundMonths = totalExpensesMonthly > 0
      ? roundCents(savingsBalance / totalExpensesMonthly)
      : Infinity;
    const emergencyFundCoverage = emergencyFundTarget > 0
      ? Math.min(1.5, savingsBalance / emergencyFundTarget)
      : 1;
    const emergencyFundShortfall = roundCents(Math.max(0, emergencyFundTarget - savingsBalance));
    const monthsToEmergencyTarget = emergencyFundShortfall <= 0
      ? 0
      : (monthlySurplus > 0 ? Math.ceil(emergencyFundShortfall / monthlySurplus) : null);

    // 36-month projection series for chart
    const horizonMonths = 36;
    const monthlyRate = savingsApy / 12;
    const series = [];
    let balContinue = savingsBalance;
    let balStop = savingsBalance;
    let balLean = savingsBalance;

    for (let m = 0; m <= horizonMonths; m++) {
      series.push({
        month: m,
        balanceContinue: roundCents(Math.max(0, balContinue)),
        balanceJobLoss: roundCents(Math.max(0, balStop)),
        balanceLeanJobLoss: roundCents(Math.max(0, balLean))
      });
      balContinue = Math.max(0, balContinue + balContinue * monthlyRate + monthlySurplus);
      balStop = Math.max(0, balStop + balStop * monthlyRate - totalExpensesMonthly);
      balLean = Math.max(0, balLean + balLean * monthlyRate - essentialExpensesMonthly);
    }

    // Where every dollar of gross monthly pay goes
    const taxMonthly = roundCents(tax.totalTax / 12);
    const housingPct = grossMonthly > 0 ? rentMonthly / grossMonthly : 0;
    const allocation = [
      { key: 'tax',           label: 'Tax & Medicare',     monthly: taxMonthly,             color: 'var(--chart-tax)' },
      { key: 'sacrifice',     label: 'Salary sacrifice',   monthly: salarySacrificeMonthly, color: 'var(--chart-super)' },
      { key: 'rent',          label: 'Rent / mortgage',    monthly: rentMonthly,            color: 'var(--chart-rent)' },
      { key: 'essentials',    label: 'Bills, food & travel', monthly: roundCents(billsMonthly + groceriesMonthly + transportMonthly), color: 'var(--chart-essentials)' },
      { key: 'discretionary', label: 'Discretionary',      monthly: discretionaryMonthly,   color: 'var(--chart-discretionary)' },
      { key: 'surplus',       label: monthlySurplus >= 0 ? 'Left to save' : 'Monthly shortfall', monthly: Math.max(0, monthlySurplus), color: 'var(--chart-savings)' }
    ];

    return {
      tax: tax,
      savingsBalance: savingsBalance,
      savingsApy: savingsApy,
      expenses: {
        rent: rentMonthly,
        bills: billsMonthly,
        groceries: groceriesMonthly,
        transport: transportMonthly,
        discretionary: discretionaryMonthly,
        essentialTotal: essentialExpensesMonthly,
        total: totalExpensesMonthly
      },
      monthlySurplus: monthlySurplus,
      annualSurplus: roundCents(monthlySurplus * 12),
      savingsRate: savingsRate,
      housingToNetRatio: tax.netMonthly > 0 ? rentMonthly / tax.netMonthly : 0,
      housingToGrossRatio: housingPct,
      runway: {
        continueMonths: continueRunwayMonths,
        jobLossMonths: jobLossRunwayMonths,
        leanJobLossMonths: leanJobLossRunwayMonths,
        projected12m: series[12].balanceContinue,
        projected24m: series[24].balanceContinue,
        projected36m: series[36].balanceContinue,
        status: monthlySurplus < 0
          ? 'burning'
          : (jobLossRunwayMonths < 3 ? 'fragile' : (jobLossRunwayMonths < emergencyTargetMonths ? 'building' : 'strong'))
      },
      emergency: {
        targetMonths: emergencyTargetMonths,
        currentMonths: emergencyFundMonths,
        targetAmount: emergencyFundTarget,
        coverageRatio: emergencyFundCoverage,
        shortfall: emergencyFundShortfall,
        monthsToTarget: monthsToEmergencyTarget
      },
      series: series,
      allocation: allocation
    };
  }

  /**
   * Calculate how much of a gross pay rise you actually keep after tax, Medicare, and LITO effects.
   */
  function calcPayRiseImpact(currentInput, raiseAnnual) {
    const raise = clampNumber(raiseAnnual, 0, 1000000, 0);
    const before = calcTaxSummary(currentInput);
    const after = calcTaxSummary(Object.assign({}, currentInput, {
      grossAnnual: before.grossAnnual + raise
    }));

    const extraTax = roundCents(after.totalTax - before.totalTax);
    const extraNetAnnual = roundCents(after.netAnnual - before.netAnnual);
    const extraNetMonthly = roundCents(extraNetAnnual / 12);
    const extraEmployerSuper = roundCents(after.employerSuperAnnual - before.employerSuperAnnual);
    const keepRate = raise > 0 ? extraNetAnnual / raise : 0;
    const effectiveRateOnRaise = raise > 0 ? extraTax / raise : 0;
    const crossedBracket = after.marginal.bracketIndex > before.marginal.bracketIndex;

    return {
      raiseAnnual: raise,
      extraTaxAnnual: extraTax,
      extraNetAnnual: extraNetAnnual,
      extraNetMonthly: extraNetMonthly,
      extraEmployerSuperAnnual: extraEmployerSuper,
      keepRate: keepRate,
      effectiveRateOnRaise: effectiveRateOnRaise,
      crossedBracket: crossedBracket,
      newBracketLabel: after.marginal.currentBracket.short,
      newGrossAnnual: after.grossAnnual
    };
  }

  /**
   * Project superannuation balance to retirement (in today's dollars, after 15% contributions tax).
   * Compares SG-only baseline vs current salary sacrifice vs maxing out the $32,500 concessional cap.
   */
  function calcSuperProjection(opts) {
    const o = opts || {};
    const currentSuper = clampNumber(o.currentSuperBalance, 0, 10000000, 45000);
    const age = Math.round(clampNumber(o.age, 18, 74, 30));
    const retirementAge = Math.round(clampNumber(o.retirementAge, Math.min(75, age + 1), 75, 67));
    const years = Math.max(1, retirementAge - age);
    const grossAnnual = clampNumber(o.grossAnnual, 0, 10000000, 96000);
    const sacrificeAnnual = clampNumber(o.salarySacrificeAnnual, 0, grossAnnual, 0);
    const realReturn = clampNumber(o.realReturnRate, 0, 0.12, 0.055);

    const employerSg = Math.min(grossAnnual, SUPER_RULES.maxSgBase) * SG;
    const baseNetContrib = employerSg * (1 - SUPER_RULES.contribTaxRate);
    const withSacNetContrib = (employerSg + sacrificeAnnual) * (1 - SUPER_RULES.contribTaxRate);
    const maxCapContrib = Math.max(employerSg + sacrificeAnnual, CAP);
    const maxedNetContrib = maxCapContrib * (1 - SUPER_RULES.contribTaxRate);

    const points = [];
    let balBase = currentSuper;
    let balWithSac = currentSuper;
    let balMaxed = currentSuper;

    for (let y = 0; y <= years; y++) {
      points.push({
        age: age + y,
        year: y,
        baseline: roundCents(balBase),
        withSacrifice: roundCents(balWithSac),
        maxedCap: roundCents(balMaxed)
      });
      balBase = balBase * (1 + realReturn) + baseNetContrib;
      balWithSac = balWithSac * (1 + realReturn) + withSacNetContrib;
      balMaxed = balMaxed * (1 + realReturn) + maxedNetContrib;
    }

    const finalPoint = points[points.length - 1];
    return {
      age: age,
      retirementAge: retirementAge,
      years: years,
      realReturnRate: realReturn,
      employerSgAnnual: roundCents(employerSg),
      sacrificeAnnual: roundCents(sacrificeAnnual),
      baselineAtRetirement: finalPoint.baseline,
      withSacrificeAtRetirement: finalPoint.withSacrifice,
      maxedCapAtRetirement: finalPoint.maxedCap,
      sacrificeBoost: roundCents(finalPoint.withSacrifice - finalPoint.baseline),
      points: points
    };
  }

  /**
   * Generate personalised legal tax-saving ideas, grey-area warnings, and clear illegal red lines
   * based on the user's live FY 2026–27 numbers.
   */
  function calcTaxStrategies(taxSummary, budget) {
    const t = taxSummary;
    const headroom = t.superCapRemaining;
    const suggestedExtraSac = Math.min(headroom, Math.max(0, Math.min(6000, Math.floor(t.taxableIncome * 0.08))));
    const marginalRate = t.marginal.effectiveMarginalRate;
    const superSpread = Math.max(0, marginalRate - SUPER_RULES.contribTaxRate - (t.div293Applies ? SUPER_RULES.div293Rate : 0));

    // Exact calculation of suggested extra salary sacrifice
    const extraSacScenario = suggestedExtraSac > 0
      ? calcTaxSummary({
          grossAnnual: t.grossAnnual,
          salarySacrificeAnnual: t.salarySacrificeAnnual + suggestedExtraSac,
          deductionsAnnual: t.deductionsAnnual,
          donationsAnnual: t.donationsAnnual,
          hasPrivateHospitalCover: t.hasPrivateHospitalCover
        })
      : t;
    const extraSacIncomeTaxSaved = roundCents(Math.max(0, t.totalTax - extraSacScenario.totalTax));
    const extraSacNetSaved = roundCents(extraSacIncomeTaxSaved - suggestedExtraSac * SUPER_RULES.contribTaxRate);

    // Distance to drop below current bracket threshold
    const currentMin = t.marginal.currentBracket.min;
    const dollarsAboveFloor = t.taxableIncome > currentMin ? roundCents(t.taxableIncome - currentMin) : 0;

    // MLS potential saving if over $105,000 without private cover
    const mlsPotential = calcMls(t.mlsIncome, false);

    const legal = [
      {
        id: 'salary-sacrifice',
        title: 'Salary sacrifice into super',
        tag: 'High impact',
        estimatedSaving: extraSacNetSaved > 0 ? extraSacNetSaved : Math.max(0, t.salarySacrificeNetBenefit),
        headline: headroom > 0 && extraSacNetSaved > 0
          ? 'Save ~' + formatCurrency(extraSacNetSaved) + '/yr net by sacrificing another ' + formatCurrency(suggestedExtraSac)
          : (t.salarySacrificeAnnual > 0
              ? 'Already saving ' + formatCurrency(Math.max(0, t.salarySacrificeNetBenefit)) + '/yr net'
              : 'Marginal rate is at or below 15% super tax'),
        detail: headroom > 0
          ? 'You have ' + formatCurrency(headroom) + ' left under the $32,500 concessional cap (after ' + formatCurrency(t.employerSuperAnnual) + ' employer SG). Pre-tax super is taxed at 15% instead of your ' + formatPct(marginalRate) + ' marginal rate' + (t.div293Applies ? ' (note: Div 293 adds 15% over $250k).' : '.')
          : 'You have reached the $32,500 concessional cap for 2026–27. Further pre-tax contributions may attract excess concessional charges unless you have unused carry-forward cap.',
        applicable: superSpread > 0 && headroom > 0
      },
      {
        id: 'deductions',
        title: 'Claim eligible work-related deductions',
        tag: 'Every $1,000',
        estimatedSaving: t.savingPerExtra1000,
        headline: 'Each extra $1,000 in valid deductions cuts your tax by ' + formatCurrency(t.savingPerExtra1000),
        detail: 'Includes ATO work-from-home hours (keep a full-year diary), professional memberships, self-education tied to your current role, and work-only tools or software. Keep receipts for 5 years.',
        applicable: t.savingPerExtra1000 > 0
      },
      {
        id: 'dgr-donations',
        title: 'Tax-deductible donations (DGR charities)',
        tag: 'Giving',
        estimatedSaving: t.savingPerExtra1000,
        headline: 'A $1,000 DGR donation returns ' + formatCurrency(t.savingPerExtra1000) + ' at tax time (net cost ' + formatCurrency(1000 - t.savingPerExtra1000) + ')',
        detail: 'Donations of $2 or more to ATO-registered Deductible Gift Recipients reduce taxable income dollar for dollar. Keep the official receipt and verify DGR status on ABN Lookup.',
        applicable: t.savingPerExtra1000 > 0
      },
      {
        id: 'june-30-timing',
        title: '30 June timing & prepayments',
        tag: 'Timing',
        estimatedSaving: dollarsAboveFloor > 0 && dollarsAboveFloor <= 6000
          ? roundCents(dollarsAboveFloor * t.marginal.statutoryRate)
          : roundCents(t.savingPerExtra1000 * 0.5),
        headline: dollarsAboveFloor > 0 && dollarsAboveFloor <= 6000
          ? 'You sit ' + formatCurrency(dollarsAboveFloor) + ' above the ' + formatCurrency(currentMin) + ' bracket floor'
          : 'Prepay deductible annual expenses before 30 June in higher-income years',
        detail: 'If your income is higher this year than expected next year, bringing forward deductible renewals (income protection insurance, professional fees, WFH equipment under $300) before 30 June locks in relief at your ' + formatPct(marginalRate) + ' rate.',
        applicable: t.taxableIncome > 18200
      },
      {
        id: 'carry-forward-super',
        title: 'Carry-forward unused super cap (5-year rule)',
        tag: 'Catch-up',
        estimatedSaving: superSpread > 0 ? roundCents(5000 * superSpread) : 0,
        headline: superSpread > 0
          ? 'Each $5,000 of unused prior cap saves ~' + formatCurrency(roundCents(5000 * superSpread)) + ' net'
          : 'Most useful once your taxable income exceeds $45,000',
        detail: 'If your total super balance was under $500,000 on 30 June 2026, you can use unused concessional cap space from the past 5 financial years — check exact available room in myGov (ATO).',
        applicable: superSpread > 0
      },
      {
        id: 'mls-cover',
        title: 'Private hospital cover vs Medicare Levy Surcharge',
        tag: t.mlsIncome > 105000 ? 'Threshold active' : 'Above $105k',
        estimatedSaving: t.mls > 0 ? t.mls : (t.mlsIncome > 105000 ? mlsPotential.amount : 0),
        headline: t.mls > 0
          ? 'You are paying ' + formatCurrency(t.mls) + '/yr in MLS (' + formatPct(t.mlsRate) + ')'
          : (t.mlsIncome > 105000
              ? 'Private hospital cover is avoiding ' + formatCurrency(mlsPotential.amount) + '/yr in MLS'
              : 'Below the $105,000 single MLS threshold — no surcharge applies'),
        detail: 'Singles earning above $105,000 (including salary sacrifice) without eligible hospital cover pay 1.0%–1.5% MLS. Compare basic hospital policy cost against the surcharge before deciding.',
        applicable: t.mlsIncome > 105000
      },
      {
        id: 'interest-drag',
        title: 'Account for tax on savings interest (or use an offset)',
        tag: 'Cash drag',
        estimatedSaving: budget ? roundCents(budget.savingsBalance * budget.savingsApy * marginalRate) : 0,
        headline: budget && budget.savingsBalance > 0
          ? 'Tax takes ~' + formatCurrency(roundCents(budget.savingsBalance * budget.savingsApy * marginalRate)) + '/yr from your ' + formatPct(budget.savingsApy) + ' savings interest'
          : 'Savings interest is taxed at your full marginal rate',
        detail: 'At a ' + formatPct(marginalRate) + ' marginal rate, a 4.85% savings account yields ' + formatPct(0.0485 * (1 - marginalRate)) + ' after tax. If you have a home loan, money in an offset account saves mortgage interest tax-free.',
        applicable: Boolean(budget && budget.savingsBalance > 0 && marginalRate > 0)
      }
    ];

    const greyAreas = [
      {
        title: 'Claiming 100% of phone, internet, or laptop without a usage log',
        risk: 'High risk',
        riskLevel: 'high',
        explanation: 'Mixed personal and work assets must be apportioned using a representative 4-week diary. Over-claiming work percentages is one of the ATO’s most automated audit triggers.'
      },
      {
        title: 'Wash sales right before 30 June (selling shares/crypto at a loss and rebuying immediately)',
        risk: 'High risk',
        riskLevel: 'high',
        explanation: 'Selling an asset purely to crystallise a capital loss and promptly buying back the same or substantially identical asset attracts ATO Part IVA anti-avoidance action.'
      },
      {
        title: 'Combining personal holidays with a work conference',
        risk: 'Medium risk',
        riskLevel: 'medium',
        explanation: 'Only the strictly work-related portion (conference fees, conference-day accommodation) is deductible. Private days and partner travel are never deductible, and airfares must be apportioned if private travel is a primary purpose.'
      },
      {
        title: 'Switching between WFH fixed-rate and actual-cost methods without records',
        risk: 'Medium risk',
        riskLevel: 'medium',
        explanation: 'You cannot double-dip (for example, claiming phone/internet separately while using the fixed-rate method), and estimates without timesheets or bills are routinely disallowed.'
      }
    ];

    const illegalLines = [
      {
        title: 'Omitting cash jobs, ABN side-hustle, crypto, or gig-platform income',
        detail: 'The ATO receives direct reporting from banks, share registries, crypto exchanges, Uber/Airbnb/Airtasker platforms, and TPAR contractors. Unreported income triggers penalties up to 75% plus interest.'
      },
      {
        title: 'Fabricating receipts or claiming expenses you never paid (or were reimbursed for)',
        detail: 'Claiming fake deductions or reimbursed costs is tax fraud. Standard deductions do not exist without actually incurring the expense.'
      },
      {
        title: 'Claiming everyday commuting or ordinary business clothes',
        detail: 'Home-to-work travel (unless carrying bulky required tools with no safe storage) and conventional suits/black trousers are explicitly private under Australian tax law.'
      },
      {
        title: 'Artificial income splitting or fake family-trust distributions',
        detail: 'Redirecting personal services income (PSI) to a lower-tax family member who did not perform the work breaches PSI and Section 100A integrity rules.'
      }
    ];

    return {
      legal: legal,
      greyAreas: greyAreas,
      illegalLines: illegalLines
    };
  }

  function formatCurrency(value, showSign) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '$0';
    const abs = Math.abs(Math.round(n));
    const formatted = '$' + abs.toLocaleString('en-AU');
    if (n < 0) return '−' + formatted;
    if (showSign && n > 0) return '+' + formatted;
    return formatted;
  }

  function formatPct(ratio, decimals) {
    const n = Number(ratio);
    if (!Number.isFinite(n)) return '0%';
    const d = decimals !== undefined ? decimals : 1;
    const val = (n * 100).toFixed(d).replace(/\.0$/, '');
    return val + '%';
  }

  return {
    FY: FY,
    BR: BR,
    SG: SG,
    CAP: CAP,
    SUPER_RULES: SUPER_RULES,
    LITO: LITO,
    MEDICARE: MEDICARE,
    MLS_TIERS: MLS_TIERS,
    clampNumber: clampNumber,
    roundCents: roundCents,
    calcIncomeTax: calcIncomeTax,
    calcLito: calcLito,
    calcMedicareLevy: calcMedicareLevy,
    calcMls: calcMls,
    calcTotalTaxAtIncome: calcTotalTaxAtIncome,
    getMarginalInfo: getMarginalInfo,
    calcTaxSummary: calcTaxSummary,
    simulateRunwayMonths: simulateRunwayMonths,
    calcBudgetAndRunway: calcBudgetAndRunway,
    calcPayRiseImpact: calcPayRiseImpact,
    calcSuperProjection: calcSuperProjection,
    calcTaxStrategies: calcTaxStrategies,
    formatCurrency: formatCurrency,
    formatPct: formatPct
  };
});
