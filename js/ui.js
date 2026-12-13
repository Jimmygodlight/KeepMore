/**
 * Budget & Runway Tracker — Reusable React 18 UI Components
 * Zero-build React.createElement components with full WCAG accessibility & inline SVG charts.
 */
(function (root) {
  'use strict';

  const React = root.React;
  const h = React.createElement;
  const T = root.TaxEngine;

  function fmtMonths(months) {
    if (!Number.isFinite(months)) return 'Sustainable';
    if (months <= 0) return '0 months';
    if (months >= 120) return '10+ years';
    if (months >= 24) {
      const yrs = (months / 12).toFixed(1).replace(/\.0$/, '');
      return yrs + ' yrs (' + Math.round(months) + ' mo)';
    }
    return months.toFixed(1).replace(/\.0$/, '') + ' months';
  }

  function fmtCompact(n) {
    const num = Number(n) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '−' : '';
    if (abs >= 1000000) return sign + '$' + (abs / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
    if (abs >= 1000) return sign + '$' + (abs / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k';
    return sign + '$' + Math.round(abs);
  }

  /**
   * Production React ErrorBoundary so corrupted browser state never crashes the UI.
   */
  class ErrorBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { hasError: false, message: '' };
    }
    static getDerivedStateFromError(error) {
      return { hasError: true, message: error ? String(error.message || error) : 'Unexpected render error' };
    }
    render() {
      if (this.state.hasError) {
        return h('div', { className: 'error-boundary', role: 'alert' },
          h('h2', null, 'Something went wrong rendering the tracker'),
          h('p', { className: 'card-subtitle' }, this.state.message),
          h('div', { style: { marginTop: '16px' } },
            h('button', {
              type: 'button',
              className: 'btn btn-primary',
              onClick: () => {
                if (this.props.onRecover) this.props.onRecover();
                this.setState({ hasError: false, message: '' });
              }
            }, 'Reset saved state & reload')
          )
        );
      }
      return this.props.children;
    }
  }

  /**
   * Accessible SliderControl combining range slider + direct numeric input.
   */
  function SliderControl(props) {
    const {
      id, label, value, min, max, step, prefix, suffix,
      hintLeft, hintRight, onChange, formatValueText
    } = props;
    const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

    function handleNumberChange(e) {
      const raw = e.target.value;
      if (raw === '') {
        onChange(min);
        return;
      }
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        onChange(T.clampNumber(parsed, min, max, value));
      }
    }

    return h('div', { className: 'slider-control' },
      h('div', { className: 'slider-header' },
        h('label', { htmlFor: id, className: 'slider-label' }, label),
        h('div', { className: 'slider-value-wrap' },
          prefix ? h('span', { className: 'slider-affix', 'aria-hidden': 'true' }, prefix) : null,
          h('input', {
            type: 'number',
            className: 'slider-input',
            value: value,
            min: min,
            max: max,
            step: step,
            'aria-label': label + ' exact value',
            onChange: handleNumberChange
          }),
          suffix ? h('span', { className: 'slider-affix', 'aria-hidden': 'true' }, suffix) : null
        )
      ),
      h('input', {
        id: id,
        type: 'range',
        className: 'range-slider',
        min: min,
        max: max,
        step: step,
        value: value,
        style: { '--fill': pct + '%' },
        'aria-valuetext': formatValueText ? formatValueText(value) : undefined,
        onChange: function (e) { onChange(Number(e.target.value)); }
      }),
      (hintLeft || hintRight)
        ? h('div', { className: 'slider-hint' },
            h('span', null, hintLeft || ''),
            h('span', { className: 'num' }, hintRight || '')
          )
        : null
    );
  }

  /**
   * Interactive 36-month Runway & Savings Projection SVG Chart.
   */
  function RunwayChart(props) {
    const { series, emergencyTarget } = props;
    const [hoverIdx, setHoverIdx] = React.useState(null);

    const W = 680;
    const H = 250;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxVal = Math.max(
      10000,
      emergencyTarget || 0,
      ...series.map(function (p) { return Math.max(p.balanceContinue, p.balanceJobLoss, p.balanceLeanJobLoss); })
    ) * 1.1;

    function xFor(i) {
      return padL + (i / (series.length - 1)) * plotW;
    }
    function yFor(v) {
      return padT + plotH - (Math.max(0, v) / maxVal) * plotH;
    }

    function buildPath(key) {
      return series.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + xFor(i).toFixed(1) + ',' + yFor(p[key]).toFixed(1);
      }).join(' ');
    }

    const continueLine = buildPath('balanceContinue');
    const continueArea = continueLine + ' L' + xFor(series.length - 1).toFixed(1) + ',' + (padT + plotH) + ' L' + xFor(0).toFixed(1) + ',' + (padT + plotH) + ' Z';
    const stopLine = buildPath('balanceJobLoss');
    const leanLine = buildPath('balanceLeanJobLoss');

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(function (f) {
      return { val: maxVal * f, y: yFor(maxVal * f) };
    });
    const xTicks = [0, 6, 12, 18, 24, 30, 36];

    const activeIdx = hoverIdx !== null ? hoverIdx : 12;
    const activePoint = series[activeIdx] || series[0];

    function handleMove(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * W;
      const clamped = Math.max(padL, Math.min(W - padR, relX));
      const idx = Math.round(((clamped - padL) / plotW) * (series.length - 1));
      setHoverIdx(Math.max(0, Math.min(series.length - 1, idx)));
    }

    return h('div', { className: 'chart-wrap' },
      h('svg', {
        className: 'chart-svg',
        viewBox: '0 0 ' + W + ' ' + H,
        role: 'img',
        'aria-label': '36-month savings projection chart comparing current income continuing versus job loss at full and lean spend',
        onMouseMove: handleMove,
        onMouseLeave: function () { setHoverIdx(null); }
      },
        h('defs', null,
          h('linearGradient', { id: 'runwayGrad', x1: '0', y1: '0', x2: '0', y2: '1' },
            h('stop', { offset: '0%', stopColor: 'var(--chart-savings)', stopOpacity: '0.24' }),
            h('stop', { offset: '100%', stopColor: 'var(--chart-savings)', stopOpacity: '0.01' })
          )
        ),
        // Horizontal gridlines & Y labels
        yTicks.map(function (t, i) {
          return h('g', { key: 'y' + i },
            h('line', {
              x1: padL, y1: t.y, x2: W - padR, y2: t.y,
              stroke: 'var(--chart-grid)', strokeWidth: '1'
            }),
            h('text', {
              x: padL - 8, y: t.y + 4,
              textAnchor: 'end',
              fontSize: '11',
              fill: 'var(--ink-muted)'
            }, fmtCompact(t.val))
          );
        }),
        // Emergency target reference line
        emergencyTarget > 0 && emergencyTarget < maxVal
          ? h('g', null,
              h('line', {
                x1: padL, y1: yFor(emergencyTarget),
                x2: W - padR, y2: yFor(emergencyTarget),
                stroke: 'var(--indigo)', strokeWidth: '1.25', strokeDasharray: '4 4', opacity: '0.75'
              }),
              h('text', {
                x: W - padR - 4, y: yFor(emergencyTarget) - 5,
                textAnchor: 'end', fontSize: '10.5', fontWeight: '700', fill: 'var(--indigo)'
              }, 'Emergency goal ' + fmtCompact(emergencyTarget))
            )
          : null,
        // X-axis month labels
        xTicks.map(function (m) {
          return h('text', {
            key: 'x' + m,
            x: xFor(m), y: H - 10,
            textAnchor: 'middle', fontSize: '11', fill: 'var(--ink-muted)'
          }, m === 0 ? 'Now' : m + 'm');
        }),
        // Curves
        h('path', { d: continueArea, fill: 'url(#runwayGrad)' }),
        h('path', { d: leanLine, fill: 'none', stroke: 'var(--chart-lean)', strokeWidth: '2', strokeDasharray: '3 4', strokeLinecap: 'round' }),
        h('path', { d: stopLine, fill: 'none', stroke: 'var(--chart-jobloss)', strokeWidth: '2.25', strokeDasharray: '6 4', strokeLinecap: 'round' }),
        h('path', { d: continueLine, fill: 'none', stroke: 'var(--chart-savings)', strokeWidth: '3', strokeLinecap: 'round', strokeLinejoin: 'round' }),
        // Interactive guide line & dots
        h('line', {
          x1: xFor(activeIdx), y1: padT,
          x2: xFor(activeIdx), y2: padT + plotH,
          stroke: 'var(--border-strong)', strokeWidth: '1.25', strokeDasharray: '3 3'
        }),
        h('circle', { cx: xFor(activeIdx), cy: yFor(activePoint.balanceContinue), r: '5', fill: 'var(--chart-savings)', stroke: 'var(--surface)', strokeWidth: '2' }),
        h('circle', { cx: xFor(activeIdx), cy: yFor(activePoint.balanceJobLoss), r: '4.2', fill: 'var(--chart-jobloss)', stroke: 'var(--surface)', strokeWidth: '2' }),
        h('circle', { cx: xFor(activeIdx), cy: yFor(activePoint.balanceLeanJobLoss), r: '4.2', fill: 'var(--chart-lean)', stroke: 'var(--surface)', strokeWidth: '2' })
      ),
      h('div', { className: 'chart-readout', 'aria-live': 'polite' },
        h('strong', null, activePoint.month === 0 ? 'Today (Month 0)' : 'Month ' + activePoint.month + ' projection'),
        h('span', { className: 'num' }, 'Income continues: ', h('strong', { style: { color: 'var(--positive)' } }, T.formatCurrency(activePoint.balanceContinue))),
        h('span', { className: 'num' }, 'Income stops: ', h('strong', { style: { color: 'var(--danger)' } }, T.formatCurrency(activePoint.balanceJobLoss))),
        h('span', { className: 'num' }, 'Lean spend: ', h('strong', { style: { color: 'var(--warn)' } }, T.formatCurrency(activePoint.balanceLeanJobLoss)))
      )
    );
  }

  /**
   * Superannuation Growth Projection Inline SVG Chart.
   */
  function SuperChart(props) {
    const { projection } = props;
    const pts = projection.points;
    const W = 680;
    const H = 225;
    const padL = 62;
    const padR = 20;
    const padT = 16;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxVal = Math.max(
      100000,
      ...pts.map(function (p) { return Math.max(p.baseline, p.withSacrifice, p.maxedCap); })
    ) * 1.08;

    function xFor(i) {
      return padL + (i / Math.max(1, pts.length - 1)) * plotW;
    }
    function yFor(v) {
      return padT + plotH - (Math.max(0, v) / maxVal) * plotH;
    }
    function pathFor(key) {
      return pts.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + xFor(i).toFixed(1) + ',' + yFor(p[key]).toFixed(1);
      }).join(' ');
    }

    const yTicks = [0, 0.33, 0.66, 1].map(function (f) {
      return { val: maxVal * f, y: yFor(maxVal * f) };
    });

    const step = Math.max(1, Math.ceil((pts.length - 1) / 6));
    const xIndices = [];
    for (let i = 0; i < pts.length; i += step) xIndices.push(i);
    if (xIndices[xIndices.length - 1] !== pts.length - 1) xIndices.push(pts.length - 1);

    return h('div', { className: 'chart-wrap' },
      h('svg', {
        className: 'chart-svg',
        viewBox: '0 0 ' + W + ' ' + H,
        role: 'img',
        'aria-label': 'Superannuation retirement projection from age ' + projection.age + ' to age ' + projection.retirementAge
      },
        yTicks.map(function (t, i) {
          return h('g', { key: 'sy' + i },
            h('line', { x1: padL, y1: t.y, x2: W - padR, y2: t.y, stroke: 'var(--chart-grid)', strokeWidth: '1' }),
            h('text', { x: padL - 8, y: t.y + 4, textAnchor: 'end', fontSize: '11', fill: 'var(--ink-muted)' }, fmtCompact(t.val))
          );
        }),
        xIndices.map(function (idx) {
          return h('text', {
            key: 'sx' + idx,
            x: xFor(idx), y: H - 8,
            textAnchor: 'middle', fontSize: '11', fill: 'var(--ink-muted)'
          }, 'Age ' + pts[idx].age);
        }),
        h('path', { d: pathFor('maxedCap'), fill: 'none', stroke: 'var(--chart-super)', strokeWidth: '2', strokeDasharray: '5 4' }),
        h('path', { d: pathFor('baseline'), fill: 'none', stroke: 'var(--ink-muted)', strokeWidth: '2' }),
        h('path', { d: pathFor('withSacrifice'), fill: 'none', stroke: 'var(--chart-savings)', strokeWidth: '3' })
      )
    );
  }

  /**
   * Overview Tab
   */
  function OverviewTab(props) {
    const { budget } = props;
    const tax = budget.tax;
    const statusMap = {
      strong: { label: 'Strong buffer', cls: 'strong', heroCls: 'status-strong' },
      building: { label: 'Building buffer', cls: 'building', heroCls: 'status-building' },
      fragile: { label: 'Fragile runway', cls: 'fragile', heroCls: 'status-fragile' },
      burning: { label: 'Burning savings', cls: 'burning', heroCls: 'status-burning' }
    };
    const st = statusMap[budget.runway.status] || statusMap.building;

    const totalAlloc = budget.allocation.reduce(function (s, a) { return s + a.monthly; }, 0) || 1;
    const efFillPct = Math.min(100, Math.round(budget.emergency.coverageRatio * 100));
    const efMeterClass = budget.emergency.currentMonths < 3 ? 'danger' : (budget.emergency.currentMonths < budget.emergency.targetMonths ? 'warn' : '');

    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
      // Runway Headline Banner
      h('section', { className: 'runway-hero ' + st.heroCls, 'aria-label': 'Live runway summary' },
        h('div', null,
          h('span', { className: 'status-badge ' + st.cls }, st.label),
          h('h2', { className: 'hero-headline' },
            budget.monthlySurplus >= 0
              ? 'Runway if income stops: ' + fmtMonths(budget.runway.jobLossMonths)
              : 'Cash runs out in ' + fmtMonths(budget.runway.continueMonths)
          ),
          h('p', { className: 'hero-copy' },
            budget.monthlySurplus >= 0
              ? 'With current income continuing, your budget is cash-flow positive by ' + T.formatCurrency(budget.monthlySurplus) + '/mo (projected ' + T.formatCurrency(budget.runway.projected36m) + ' in 3 years). Cutting discretionary spend stretches job-loss runway to ' + fmtMonths(budget.runway.leanJobLossMonths) + '.'
              : 'Your expenses exceed take-home pay by ' + T.formatCurrency(Math.abs(budget.monthlySurplus)) + '/mo. Trim expenses or boost net pay to stop drawing down your ' + T.formatCurrency(budget.savingsBalance) + ' cash buffer.'
          )
        ),
        h('div', { className: 'hero-metrics' },
          h('div', { className: 'hero-stat' },
            h('div', { className: 'hero-stat-label' }, 'If income continues'),
            h('div', { className: 'hero-stat-val num', style: { color: budget.monthlySurplus >= 0 ? 'var(--positive)' : 'var(--danger)' } },
              fmtMonths(budget.runway.continueMonths)
            ),
            h('div', { className: 'hero-stat-sub num' },
              budget.monthlySurplus >= 0
                ? '12m balance: ' + T.formatCurrency(budget.runway.projected12m)
                : 'Shortfall: ' + T.formatCurrency(budget.monthlySurplus) + '/mo'
            )
          ),
          h('div', { className: 'hero-stat' },
            h('div', { className: 'hero-stat-label' }, 'If income stops today'),
            h('div', { className: 'hero-stat-val num' }, fmtMonths(budget.runway.jobLossMonths)),
            h('div', { className: 'hero-stat-sub num' }, 'Lean essentials: ' + fmtMonths(budget.runway.leanJobLossMonths))
          )
        )
      ),

      // 4 KPI Cards
      h('section', { className: 'kpi-grid', 'aria-label': 'Key pay and tax metrics' },
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Take-home pay'),
          h('span', { className: 'kpi-value' }, T.formatCurrency(tax.netMonthly), h('small', { style: { fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)' } }, '/mo')),
          h('span', { className: 'kpi-sub num' }, T.formatCurrency(tax.netAnnual) + '/yr · ' + T.formatCurrency(tax.netFortnightly) + '/fn')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Monthly surplus'),
          h('span', { className: 'kpi-value ' + (budget.monthlySurplus >= 0 ? 'positive' : 'danger') },
            T.formatCurrency(budget.monthlySurplus, true)
          ),
          h('span', { className: 'kpi-sub num' },
            'Savings rate: ' + T.formatPct(budget.savingsRate) + ' of net pay'
          )
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Rate on next dollar'),
          h('span', { className: 'kpi-value warn' }, T.formatPct(tax.marginal.effectiveMarginalRate)),
          h('span', { className: 'kpi-sub num' },
            tax.marginal.nextBracket
              ? tax.marginal.currentBracket.short + ' · ' + T.formatCurrency(tax.marginal.dollarsToNextBracket) + ' to ' + tax.marginal.nextBracket.short
              : 'Top 45% bracket + Medicare'
          )
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Super this year'),
          h('span', { className: 'kpi-value indigo' }, T.formatCurrency(tax.totalConcessionalSuper)),
          h('span', { className: 'kpi-sub num' },
            tax.superCapExceededBy > 0
              ? 'Over $32.5k cap by ' + T.formatCurrency(tax.superCapExceededBy)
              : T.formatCurrency(tax.superCapRemaining) + ' cap room left'
          )
        )
      ),

      // 36-Month Projection Chart Card
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, '36-month savings & runway projection'),
            h('p', { className: 'card-subtitle' }, 'Hover the chart to inspect balances at any month (includes ' + T.formatPct(budget.savingsApy, 2) + ' savings yield).')
          ),
          h('div', { className: 'chart-legend' },
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch', style: { background: 'var(--chart-savings)' } }), 'Income continues'),
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch dashed', style: { color: 'var(--chart-jobloss)' } }), 'Job loss (full spend)'),
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch dashed', style: { color: 'var(--chart-lean)' } }), 'Job loss (lean)')
          )
        ),
        h(RunwayChart, { series: budget.series, emergencyTarget: budget.emergency.targetAmount })
      ),

      // Where Your Pay Goes + Emergency Fund Meter
      h('div', { className: 'two-col' },
        h('section', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div', null,
              h('h3', { className: 'card-title' }, 'Where your gross pay goes'),
              h('p', { className: 'card-subtitle num' }, 'Monthly gross: ' + T.formatCurrency(tax.grossMonthly) + ' (+ ' + T.formatCurrency(tax.employerSuperAnnual / 12) + ' employer super)')
            )
          ),
          h('div', { className: 'stacked-bar', role: 'img', 'aria-label': 'Stacked bar showing monthly allocation of gross pay' },
            budget.allocation.filter(function (a) { return a.monthly > 0; }).map(function (a) {
              return h('div', {
                key: a.key,
                className: 'stacked-seg',
                style: { width: ((a.monthly / totalAlloc) * 100).toFixed(2) + '%', background: a.color },
                title: a.label + ': ' + T.formatCurrency(a.monthly) + '/mo'
              });
            })
          ),
          h('div', { className: 'allocation-list' },
            budget.allocation.map(function (a) {
              const pct = tax.grossMonthly > 0 ? a.monthly / tax.grossMonthly : 0;
              return h('div', { key: a.key, className: 'allocation-row' },
                h('span', { className: 'swatch-dot', style: { background: a.color } }),
                h('span', null, a.label),
                h('span', { className: 'allocation-amt num' }, T.formatCurrency(a.monthly) + '/mo'),
                h('span', { className: 'allocation-pct num' }, T.formatPct(pct))
              );
            })
          )
        ),

        h('section', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div', null,
              h('h3', { className: 'card-title' }, 'Emergency-fund meter'),
              h('p', { className: 'card-subtitle' }, 'Target: ' + budget.emergency.targetMonths + ' months of full expenses (' + T.formatCurrency(budget.emergency.targetAmount) + ').')
            ),
            h('span', { className: 'tag ' + (efFillPct >= 100 ? 'tag-brand' : (efFillPct >= 50 ? 'tag-warn' : 'tag-danger')) },
              efFillPct + '% funded'
            )
          ),
          h('div', {
            className: 'meter-track',
            role: 'progressbar',
            'aria-label': 'Emergency fund completion',
            'aria-valuenow': efFillPct,
            'aria-valuemin': 0,
            'aria-valuemax': 100
          },
            h('div', { className: 'meter-fill ' + efMeterClass, style: { width: efFillPct + '%' } })
          ),
          h('p', { className: 'card-subtitle', style: { marginTop: '6px' } },
            budget.emergency.shortfall <= 0
              ? 'Target reached! You hold ' + T.formatCurrency(budget.savingsBalance - budget.emergency.targetAmount) + ' above your ' + budget.emergency.targetMonths + '-month goal.'
              : (budget.emergency.monthsToTarget !== null
                  ? 'You need ' + T.formatCurrency(budget.emergency.shortfall) + ' more — roughly ' + budget.emergency.monthsToTarget + ' months at your current ' + T.formatCurrency(budget.monthlySurplus) + '/mo surplus.'
                  : 'Shortfall of ' + T.formatCurrency(budget.emergency.shortfall) + '. Currently cash-flow negative, so savings are not growing toward the target.')
          ),
          h('div', { className: 'meter-stats' },
            h('div', { className: 'mini-stat' },
              h('div', { className: 'mini-stat-label' }, 'Current buffer'),
              h('div', { className: 'mini-stat-val num' }, Number.isFinite(budget.emergency.currentMonths) ? budget.emergency.currentMonths.toFixed(1) + ' mo' : '∞')
            ),
            h('div', { className: 'mini-stat' },
              h('div', { className: 'mini-stat-label' }, 'Monthly burn'),
              h('div', { className: 'mini-stat-val num' }, T.formatCurrency(budget.expenses.total))
            ),
            h('div', { className: 'mini-stat' },
              h('div', { className: 'mini-stat-label' }, 'Housing share'),
              h('div', { className: 'mini-stat-val num' }, T.formatPct(budget.housingToNetRatio))
            )
          )
        )
      )
    );
  }

  /**
   * Tax Tab
   */
  function TaxTab(props) {
    const { budget } = props;
    const tax = budget.tax;
    const strategies = T.calcTaxStrategies(tax, budget);
    const cur = tax.marginal.currentBracket;
    const next = tax.marginal.nextBracket;
    const bracketSpan = cur.max === Infinity ? 1 : (cur.max - cur.min);
    const bracketPct = cur.max === Infinity ? 100 : Math.min(100, Math.max(0, ((tax.taxableIncome - cur.min) / bracketSpan) * 100));

    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
      // Tax Headline KPIs
      h('section', { className: 'kpi-grid', 'aria-label': '2026-27 tax summary metrics' },
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Taxable income'),
          h('span', { className: 'kpi-value' }, T.formatCurrency(tax.taxableIncome)),
          h('span', { className: 'kpi-sub num' }, 'From ' + T.formatCurrency(tax.grossAnnual) + ' gross')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Next-dollar tax rate'),
          h('span', { className: 'kpi-value warn' }, T.formatPct(tax.marginal.effectiveMarginalRate)),
          h('span', { className: 'kpi-sub' }, cur.short + ' + Medicare')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Total annual tax'),
          h('span', { className: 'kpi-value' }, T.formatCurrency(tax.totalTax)),
          h('span', { className: 'kpi-sub num' }, 'Effective rate: ' + T.formatPct(tax.effectiveTaxRate))
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Saved per $1k deduction'),
          h('span', { className: 'kpi-value positive' }, T.formatCurrency(tax.savingPerExtra1000)),
          h('span', { className: 'kpi-sub num' },
            tax.personalTaxSavedTotal > 0
              ? 'Current levers save ' + T.formatCurrency(tax.personalTaxSavedTotal) + '/yr'
              : 'Move sliders left to test levers'
          )
        )
      ),

      // Bracket Position & Breakdown Table
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, 'Australian resident tax brackets (FY ' + tax.fy + ')'),
            h('p', { className: 'card-subtitle' },
              next
                ? 'You are ' + T.formatCurrency(tax.marginal.dollarsToNextBracket) + ' below the ' + next.short + ' (' + T.formatCurrency(next.min) + ').'
                : 'You are in the top 45% resident tax bracket.'
            )
          ),
          h('span', { className: 'tag tag-brand' }, cur.short)
        ),
        tax.marginal.phaseZoneNote
          ? h('p', { className: 'why-matters', style: { marginBottom: '14px' } },
              h('strong', null, 'Phase-in / offset note'),
              tax.marginal.phaseZoneNote
            )
          : null,
        // Current bracket progress bar
        next
          ? h('div', { style: { marginBottom: '16px' } },
              h('div', { className: 'slider-hint', style: { marginBottom: '4px' } },
                h('span', null, 'Position inside ' + cur.label),
                h('span', { className: 'num' }, Math.round(bracketPct) + '% through bracket')
              ),
              h('div', { className: 'mini-meter', style: { height: '8px' } },
                h('div', { className: 'mini-meter-fill', style: { width: bracketPct + '%', background: 'var(--brand)' } })
              )
            )
          : null,

        h('div', { className: 'table-scroll' },
          h('table', { className: 'data-table' },
            h('thead', null,
              h('tr', null,
                h('th', null, 'Taxable income bracket'),
                h('th', { className: 'num' }, 'Rate'),
                h('th', null, 'Your slice'),
                h('th', { className: 'num' }, 'Income in band'),
                h('th', { className: 'num' }, 'Tax in band')
              )
            ),
            h('tbody', null,
              tax.brackets.map(function (b, idx) {
                return h('tr', { key: 'br' + idx, className: b.isCurrent ? 'active-row' : '' },
                  h('td', null,
                    h('strong', null, b.label),
                    b.isCurrent ? h('span', { className: 'tag tag-brand', style: { marginLeft: '8px' } }, 'Current') : null
                  ),
                  h('td', { className: 'num' }, T.formatPct(b.rate, 0)),
                  h('td', { className: 'bracket-bar-cell' },
                    h('div', { className: 'bracket-bar', 'aria-hidden': 'true' },
                      h('div', { className: 'bracket-bar-fill', style: { width: Math.round(b.fillRatio * 100) + '%' } })
                    )
                  ),
                  h('td', { className: 'num' }, T.formatCurrency(b.amountInBracket)),
                  h('td', { className: 'num' }, T.formatCurrency(b.taxInBracket))
                );
              }),
              // Summary rows: LITO, Medicare, MLS, Total
              tax.lito > 0
                ? h('tr', null,
                    h('td', { colSpan: 4 }, 'Low Income Tax Offset (LITO)'),
                    h('td', { className: 'num', style: { color: 'var(--positive)', fontWeight: 700 } }, '−' + T.formatCurrency(tax.lito))
                  )
                : null,
              h('tr', null,
                h('td', { colSpan: 4 }, 'Medicare levy (2%, with low-income phase-in below $35,014)'),
                h('td', { className: 'num' }, T.formatCurrency(tax.medicareLevy))
              ),
              tax.mls > 0
                ? h('tr', null,
                    h('td', { colSpan: 4 }, 'Medicare Levy Surcharge (' + tax.mlsTierLabel + ' — no hospital cover)'),
                    h('td', { className: 'num', style: { color: 'var(--danger)', fontWeight: 700 } }, T.formatCurrency(tax.mls))
                  )
                : null,
              h('tr', null,
                h('td', { colSpan: 4 }, h('strong', null, 'Total estimated personal tax')),
                h('td', { className: 'num' }, h('strong', null, T.formatCurrency(tax.totalTax)))
              )
            )
          )
        )
      ),

      // Legal Ways to Pay Less Tax
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, 'Legal ways to keep more of your pay'),
            h('p', { className: 'card-subtitle' }, 'Estimates calculated live from your current ' + T.formatCurrency(tax.taxableIncome) + ' taxable income.')
          ),
          h('span', { className: 'tag tag-brand' }, '100% legal ATO levers')
        ),
        h('div', { className: 'strategy-grid' },
          strategies.legal.map(function (item) {
            return h('article', {
              key: item.id,
              className: 'strategy-card' + (item.applicable ? ' highlight' : '')
            },
              h('div', { className: 'strategy-top' },
                h('h4', { className: 'strategy-title' }, item.title),
                h('span', { className: 'tag ' + (item.applicable ? 'tag-brand' : 'tag-neutral') }, item.tag)
              ),
              h('p', { className: 'strategy-headline num' }, item.headline),
              h('p', { className: 'strategy-detail' }, item.detail)
            );
          })
        )
      ),

      // Grey Areas & Plainly Illegal Red Lines
      h('section', { className: 'compliance-grid', 'aria-label': 'Tax compliance risks and illegal red lines' },
        h('div', { className: 'compliance-box grey-zone' },
          h('div', { className: 'strategy-top' },
            h('h3', { className: 'card-title' }, 'Grey areas — proceed with records'),
            h('span', { className: 'tag tag-warn' }, 'ATO audit focus')
          ),
          h('p', { className: 'card-subtitle' }, 'Common claims that get disallowed without watertight apportionment and logs.'),
          h('ul', { className: 'compliance-list' },
            strategies.greyAreas.map(function (g, i) {
              return h('li', { key: 'g' + i, className: 'compliance-item' },
                h('div', { className: 'compliance-item-head' },
                  h('strong', null, g.title),
                  h('span', { className: 'tag ' + (g.riskLevel === 'high' ? 'tag-danger' : 'tag-warn') }, g.risk)
                ),
                h('p', null, g.explanation)
              );
            })
          )
        ),
        h('div', { className: 'compliance-box red-line' },
          h('div', { className: 'strategy-top' },
            h('h3', { className: 'card-title' }, 'Plainly illegal — never do this'),
            h('span', { className: 'tag tag-danger' }, 'Tax evasion')
          ),
          h('p', { className: 'card-subtitle' }, 'This tool helps you plan legally and never coaches evasion. Avoid these outright.'),
          h('ul', { className: 'compliance-list' },
            strategies.illegalLines.map(function (item, i) {
              return h('li', { key: 'il' + i, className: 'compliance-item' },
                h('div', { className: 'compliance-item-head' },
                  h('strong', null, item.title)
                ),
                h('p', null, item.detail)
              );
            })
          )
        )
      )
    );
  }

  /**
   * Plan Tab: Pay Rise Check, Super Projection, Saved Scenarios Compare
   */
  function PlanTab(props) {
    const {
      budget, state, updateState,
      scenarios, onSaveScenario, onLoadScenario, onDeleteScenario
    } = props;

    const [scenarioName, setScenarioName] = React.useState('');

    const taxInput = {
      grossAnnual: state.grossMonthly * 12,
      salarySacrificeAnnual: state.salarySacrificeMonthly * 12,
      deductionsAnnual: state.deductionsAnnual,
      donationsAnnual: state.donationsAnnual,
      hasPrivateHospitalCover: state.hasPrivateHospitalCover
    };

    const payRise = T.calcPayRiseImpact(taxInput, state.payRiseAnnual);
    const superProj = T.calcSuperProjection({
      currentSuperBalance: state.currentSuperBalance,
      age: state.age,
      retirementAge: state.retirementAge,
      grossAnnual: state.grossMonthly * 12,
      salarySacrificeAnnual: state.salarySacrificeMonthly * 12,
      realReturnRate: state.superRealReturn
    });

    function handleSaveSubmit(e) {
      e.preventDefault();
      const trimmed = scenarioName.trim() || ('Scenario ' + (scenarios.length + 1));
      onSaveScenario(trimmed);
      setScenarioName('');
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
      // Pay Rise Reality Check
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, 'Pay rise reality check'),
            h('p', { className: 'card-subtitle' }, 'See how much of a gross raise you actually keep after 2026–27 tax, Medicare, and LITO phase-out.')
          ),
          h('span', { className: 'tag ' + (payRise.crossedBracket ? 'tag-warn' : 'tag-brand') },
            payRise.crossedBracket ? 'Crosses into ' + payRise.newBracketLabel : 'Stays in ' + payRise.newBracketLabel
          )
        ),
        h('div', { className: 'chip-row', role: 'group', 'aria-label': 'Quick pay rise presets' },
          [5000, 10000, 15000, 25000, 40000].map(function (amt) {
            return h('button', {
              key: 'pr' + amt,
              type: 'button',
              className: 'preset-pill',
              'aria-pressed': state.payRiseAnnual === amt ? 'true' : 'false',
              onClick: function () { updateState({ payRiseAnnual: amt }); }
            }, '+' + T.formatCurrency(amt) + '/yr');
          })
        ),
        h(SliderControl, {
          id: 'slider-pay-rise',
          label: 'Proposed annual pay rise (gross)',
          value: state.payRiseAnnual,
          min: 1000,
          max: 60000,
          step: 1000,
          prefix: '$',
          suffix: '/yr',
          hintLeft: 'New gross: ' + T.formatCurrency(payRise.newGrossAnnual) + '/yr',
          hintRight: 'You keep ' + T.formatPct(payRise.keepRate) + ' in hand',
          onChange: function (v) { updateState({ payRiseAnnual: v }); }
        }),
        h('div', { className: 'kpi-grid', style: { marginTop: '14px' } },
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'Extra take-home / yr'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--positive)' } }, '+' + T.formatCurrency(payRise.extraNetAnnual))
          ),
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'Extra take-home / mo'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--positive)' } }, '+' + T.formatCurrency(payRise.extraNetMonthly))
          ),
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'Tax & Medicare taken'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--warn)' } }, T.formatCurrency(payRise.extraTaxAnnual) + ' (' + T.formatPct(payRise.effectiveRateOnRaise) + ')')
          ),
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'Extra 12% employer super'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--indigo)' } }, '+' + T.formatCurrency(payRise.extraEmployerSuperAnnual) + '/yr')
          )
        )
      ),

      // Superannuation Projection
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, 'Superannuation projection to retirement'),
            h('p', { className: 'card-subtitle' }, 'Shown in today’s dollars after 15% contributions tax at ' + T.formatPct(state.superRealReturn) + ' real return.')
          ),
          h('div', { className: 'chart-legend' },
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch', style: { background: 'var(--chart-savings)' } }), 'Current plan'),
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch', style: { background: 'var(--ink-muted)' } }), '12% SG only'),
            h('span', { className: 'legend-item' }, h('span', { className: 'legend-swatch dashed', style: { color: 'var(--chart-super)' } }), 'Max $32.5k cap')
          )
        ),
        h('div', { className: 'two-col', style: { marginBottom: '14px' } },
          h(SliderControl, {
            id: 'slider-super-bal',
            label: 'Current super balance',
            value: state.currentSuperBalance,
            min: 0,
            max: 600000,
            step: 5000,
            prefix: '$',
            onChange: function (v) { updateState({ currentSuperBalance: v }); }
          }),
          h(SliderControl, {
            id: 'slider-age',
            label: 'Your current age',
            value: state.age,
            min: 18,
            max: 64,
            step: 1,
            suffix: 'yrs',
            hintLeft: 'Retiring at age ' + state.retirementAge,
            hintRight: (state.retirementAge - state.age) + ' yrs compounding',
            onChange: function (v) { updateState({ age: v, retirementAge: Math.max(state.retirementAge, v + 1) }); }
          })
        ),
        h(SuperChart, { projection: superProj }),
        h('div', { className: 'meter-stats', style: { marginTop: '14px' } },
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, '12% SG only (age ' + superProj.retirementAge + ')'),
            h('div', { className: 'mini-stat-val num' }, T.formatCurrency(superProj.baselineAtRetirement))
          ),
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'With your salary sacrifice'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--positive)' } }, T.formatCurrency(superProj.withSacrificeAtRetirement)),
            h('div', { className: 'kpi-sub num' },
              superProj.sacrificeBoost > 0
                ? '+' + T.formatCurrency(superProj.sacrificeBoost) + ' extra by retirement'
                : 'Drag Salary sacrifice left to see boost'
            )
          ),
          h('div', { className: 'mini-stat' },
            h('div', { className: 'mini-stat-label' }, 'If maxing $32,500 cap'),
            h('div', { className: 'mini-stat-val num', style: { color: 'var(--indigo)' } }, T.formatCurrency(superProj.maxedCapAtRetirement))
          )
        )
      ),

      // Saved Scenarios Side-by-Side Comparison
      h('section', { className: 'card' },
        h('div', { className: 'card-header' },
          h('div', null,
            h('h3', { className: 'card-title' }, 'Saved scenarios — compare side by side'),
            h('p', { className: 'card-subtitle' }, 'Snapshot your current sliders (e.g. a pay rise, moving suburbs, or job-loss budget) and compare every metric.')
          ),
          h('span', { className: 'tag tag-neutral' }, scenarios.length + ' saved')
        ),
        h('form', { className: 'scenario-form', onSubmit: handleSaveSubmit },
          h('label', { htmlFor: 'scenario-name-input', className: 'sr-only' }, 'Scenario name'),
          h('input', {
            id: 'scenario-name-input',
            type: 'text',
            className: 'text-input',
            maxLength: 42,
            placeholder: 'Name this scenario (e.g. "Current Sydney rent" or "New $125k role")',
            value: scenarioName,
            onChange: function (e) { setScenarioName(e.target.value); }
          }),
          h('button', { type: 'submit', className: 'btn btn-primary' }, 'Save current snapshot')
        ),
        scenarios.length === 0
          ? h('p', { className: 'card-subtitle' }, 'No scenarios saved yet. Save your current baseline, tweak sliders, and save a second scenario to compare.')
          : h('div', { className: 'table-scroll' },
              h('table', { className: 'data-table' },
                h('thead', null,
                  h('tr', null,
                    h('th', null, 'Scenario'),
                    h('th', { className: 'num' }, 'Gross / yr'),
                    h('th', { className: 'num' }, 'Net / mo'),
                    h('th', { className: 'num' }, 'Expenses / mo'),
                    h('th', { className: 'num' }, 'Surplus / mo'),
                    h('th', { className: 'num' }, 'Job-loss runway'),
                    h('th', { className: 'num' }, 'Actions')
                  )
                ),
                h('tbody', null,
                  // Current live row for instant comparison
                  h('tr', { className: 'active-row' },
                    h('td', null, h('strong', null, 'Current (live)')),
                    h('td', { className: 'num' }, T.formatCurrency(budget.tax.grossAnnual)),
                    h('td', { className: 'num' }, T.formatCurrency(budget.tax.netMonthly)),
                    h('td', { className: 'num' }, T.formatCurrency(budget.expenses.total)),
                    h('td', { className: 'num', style: { fontWeight: 700, color: budget.monthlySurplus >= 0 ? 'var(--positive)' : 'var(--danger)' } }, T.formatCurrency(budget.monthlySurplus, true)),
                    h('td', { className: 'num' }, fmtMonths(budget.runway.jobLossMonths)),
                    h('td', { className: 'num' }, h('span', { className: 'tag tag-brand' }, 'Active'))
                  ),
                  scenarios.map(function (sc) {
                    const b = T.calcBudgetAndRunway(sc.state);
                    const surplusDelta = b.monthlySurplus - budget.monthlySurplus;
                    return h('tr', { key: sc.id },
                      h('td', null, h('strong', null, sc.name)),
                      h('td', { className: 'num' }, T.formatCurrency(b.tax.grossAnnual)),
                      h('td', { className: 'num' }, T.formatCurrency(b.tax.netMonthly)),
                      h('td', { className: 'num' }, T.formatCurrency(b.expenses.total)),
                      h('td', { className: 'num' },
                        T.formatCurrency(b.monthlySurplus, true),
                        surplusDelta !== 0
                          ? h('div', { className: surplusDelta > 0 ? 'delta-pos' : 'delta-neg' },
                              T.formatCurrency(surplusDelta, true) + ' vs live'
                            )
                          : null
                      ),
                      h('td', { className: 'num' }, fmtMonths(b.runway.jobLossMonths)),
                      h('td', { className: 'num' },
                        h('div', { style: { display: 'inline-flex', gap: '6px' } },
                          h('button', { type: 'button', className: 'btn btn-sm', onClick: function () { onLoadScenario(sc); } }, 'Load'),
                          h('button', { type: 'button', className: 'btn btn-sm btn-danger-soft', onClick: function () { onDeleteScenario(sc.id); }, 'aria-label': 'Delete scenario ' + sc.name }, 'Delete')
                        )
                      )
                    );
                  })
                )
              )
            )
      )
    );
  }

  /**
   * News Tab
   */
  function NewsTab(props) {
    const { budget } = props;
    const [category, setCategory] = React.useState('All');
    const meta = root.NewsData.SNAPSHOT_META;
    const items = root.NewsData.ITEMS;

    const categories = ['All'].concat(
      items.map(function (i) { return i.category; }).filter(function (v, idx, arr) { return arr.indexOf(v) === idx; })
    );
    const visible = category === 'All' ? items : items.filter(function (i) { return i.category === category; });

    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
      // Macro Snapshot Strip
      h('section', { className: 'macro-strip', 'aria-label': 'December 2026 Australian macro indicators' },
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'RBA cash rate'),
          h('span', { className: 'kpi-value warn' }, meta.rbaCashRate.toFixed(2) + '%'),
          h('span', { className: 'kpi-sub' }, 'After ' + meta.rbaHikesThisYear + ' rises in 2026')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Unemployment forecast'),
          h('span', { className: 'kpi-value danger' }, meta.unemploymentForecast.toFixed(1) + '%'),
          h('span', { className: 'kpi-sub' }, 'Treasury mid-year outlook')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'FY 2026–27 lower rate'),
          h('span', { className: 'kpi-value positive' }, '15%'),
          h('span', { className: 'kpi-sub' }, '$18,201–$45,000 (was 16%)')
        ),
        h('div', { className: 'kpi-card' },
          h('span', { className: 'kpi-label' }, 'Concessional super cap'),
          h('span', { className: 'kpi-value indigo' }, '$32,500'),
          h('span', { className: 'kpi-sub' }, meta.sgRate + '% SG + Payday Super')
        )
      ),

      // Category Filter Bar + Weekly Auto-Refresh Stamp
      h('div', { className: 'news-toolbar' },
        h('div', { className: 'filter-row', role: 'group', 'aria-label': 'Filter news by topic' },
          categories.map(function (cat) {
            return h('button', {
              key: cat,
              type: 'button',
              className: 'preset-pill',
              'aria-pressed': category === cat ? 'true' : 'false',
              onClick: function () { setCategory(cat); }
            }, cat);
          })
        ),
        h('span', { className: 'tag tag-brand' }, 'Auto-updated weekly · ' + meta.asOf)
      ),

      // News Cards with Live Personalised "Why it matters" & Verified Source Link
      h('section', { className: 'news-grid', 'aria-label': 'Australian money news briefing' },
        visible.map(function (item) {
          const tagCls = item.tone === 'alert' ? 'tag-danger' : (item.tone === 'warn' ? 'tag-warn' : (item.tone === 'positive' ? 'tag-brand' : 'tag-neutral'));
          return h('article', { key: item.id, className: 'news-card' },
            h('div', { className: 'news-meta' },
              h('span', { className: 'tag ' + tagCls }, item.category),
              h('span', null, item.date + ' · ' + item.source)
            ),
            h('h3', { className: 'news-headline' }, item.headline),
            h('p', { className: 'news-summary' }, item.summary),
            h('div', { className: 'why-matters' },
              h('strong', null, 'Why it matters for your budget'),
              item.whyItMatters(budget, budget.tax)
            ),
            item.url
              ? h('div', { className: 'news-footer' },
                  h('a', {
                    className: 'news-link',
                    href: item.url,
                    target: '_blank',
                    rel: 'noopener noreferrer'
                  }, 'Read full article (' + item.source + ') ↗')
                )
              : null
          );
        })
      ),

      h('p', { className: 'card-subtitle' },
        'Last refreshed: ' + meta.asOf + (meta.schedule ? ' (' + meta.schedule + '). ' : '. ') + meta.note
      )
    );
  }

  root.TrackerUI = {
    ErrorBoundary: ErrorBoundary,
    SliderControl: SliderControl,
    RunwayChart: RunwayChart,
    SuperChart: SuperChart,
    OverviewTab: OverviewTab,
    TaxTab: TaxTab,
    PlanTab: PlanTab,
    NewsTab: NewsTab,
    fmtMonths: fmtMonths
  };
})(window);
