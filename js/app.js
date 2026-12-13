/**
 * Budget & Runway Tracker — Application State, Persistence, Tabs & Mount
 * 100% local-first: zero backend, zero telemetry, schema-validated localStorage.
 */
(function (root) {
  'use strict';

  const React = root.React;
  const ReactDOM = root.ReactDOM;
  const h = React.createElement;
  const T = root.TaxEngine;
  const UI = root.TrackerUI;

  const STORAGE_KEY = 'au_budget_runway_v1';
  const SCENARIOS_KEY = 'au_budget_scenarios_v1';
  const THEME_KEY = 'au_budget_theme_v1';

  const DEFAULT_STATE = Object.freeze({
    grossMonthly: 8000,            // $96,000 / yr
    salarySacrificeMonthly: 250,   // $3,000 / yr
    deductionsAnnual: 1200,
    donationsAnnual: 300,
    hasPrivateHospitalCover: true,
    savingsBalance: 28000,
    savingsApy: 0.0485,            // 4.85% matching Dec 2026 RBA environment
    emergencyTargetMonths: 6,
    rentMonthly: 2200,
    billsMonthly: 650,
    groceriesMonthly: 750,
    transportMonthly: 320,
    discretionaryMonthly: 880,
    payRiseAnnual: 10000,
    currentSuperBalance: 48000,
    age: 29,
    retirementAge: 67,
    superRealReturn: 0.055
  });

  const PRESETS = [
    {
      id: 'grad',
      label: 'Graduate ($72k)',
      patch: {
        grossMonthly: 6000, salarySacrificeMonthly: 0, deductionsAnnual: 600, donationsAnnual: 100,
        hasPrivateHospitalCover: false, savingsBalance: 12000, rentMonthly: 1500, billsMonthly: 420,
        groceriesMonthly: 550, transportMonthly: 240, discretionaryMonthly: 650, currentSuperBalance: 16000, age: 23
      }
    },
    {
      id: 'mid',
      label: 'Mid-career ($96k)',
      patch: DEFAULT_STATE
    },
    {
      id: 'senior',
      label: 'Senior ($156k)',
      patch: {
        grossMonthly: 13000, salarySacrificeMonthly: 800, deductionsAnnual: 2400, donationsAnnual: 600,
        hasPrivateHospitalCover: true, savingsBalance: 62000, rentMonthly: 3100, billsMonthly: 820,
        groceriesMonthly: 950, transportMonthly: 420, discretionaryMonthly: 1350, currentSuperBalance: 145000, age: 35
      }
    },
    {
      id: 'tight',
      label: 'Tight budget test',
      patch: {
        grossMonthly: 6500, salarySacrificeMonthly: 0, deductionsAnnual: 400, donationsAnnual: 0,
        hasPrivateHospitalCover: false, savingsBalance: 7500, rentMonthly: 2650, billsMonthly: 780,
        groceriesMonthly: 820, transportMonthly: 380, discretionaryMonthly: 950, currentSuperBalance: 28000, age: 28
      }
    }
  ];

  const TABS = [
    { id: 'overview', label: 'Overview', shortcut: '1' },
    { id: 'tax',      label: 'Tax',      shortcut: '2' },
    { id: 'plan',     label: 'Plan',     shortcut: '3' },
    { id: 'news',     label: 'News',     shortcut: '4' }
  ];

  function sanitizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const grossMonthly = T.clampNumber(src.grossMonthly, 0, 25000, DEFAULT_STATE.grossMonthly);
    const age = Math.round(T.clampNumber(src.age, 18, 64, DEFAULT_STATE.age));
    return {
      grossMonthly: grossMonthly,
      salarySacrificeMonthly: T.clampNumber(src.salarySacrificeMonthly, 0, Math.min(3000, grossMonthly), DEFAULT_STATE.salarySacrificeMonthly),
      deductionsAnnual: T.clampNumber(src.deductionsAnnual, 0, 30000, DEFAULT_STATE.deductionsAnnual),
      donationsAnnual: T.clampNumber(src.donationsAnnual, 0, 25000, DEFAULT_STATE.donationsAnnual),
      hasPrivateHospitalCover: typeof src.hasPrivateHospitalCover === 'boolean' ? src.hasPrivateHospitalCover : DEFAULT_STATE.hasPrivateHospitalCover,
      savingsBalance: T.clampNumber(src.savingsBalance, 0, 1000000, DEFAULT_STATE.savingsBalance),
      savingsApy: T.clampNumber(src.savingsApy, 0, 0.12, DEFAULT_STATE.savingsApy),
      emergencyTargetMonths: Math.round(T.clampNumber(src.emergencyTargetMonths, 1, 24, DEFAULT_STATE.emergencyTargetMonths)),
      rentMonthly: T.clampNumber(src.rentMonthly, 0, 12000, DEFAULT_STATE.rentMonthly),
      billsMonthly: T.clampNumber(src.billsMonthly, 0, 5000, DEFAULT_STATE.billsMonthly),
      groceriesMonthly: T.clampNumber(src.groceriesMonthly, 0, 4000, DEFAULT_STATE.groceriesMonthly),
      transportMonthly: T.clampNumber(src.transportMonthly, 0, 3000, DEFAULT_STATE.transportMonthly),
      discretionaryMonthly: T.clampNumber(src.discretionaryMonthly, 0, 8000, DEFAULT_STATE.discretionaryMonthly),
      payRiseAnnual: T.clampNumber(src.payRiseAnnual, 1000, 60000, DEFAULT_STATE.payRiseAnnual),
      currentSuperBalance: T.clampNumber(src.currentSuperBalance, 0, 1000000, DEFAULT_STATE.currentSuperBalance),
      age: age,
      retirementAge: Math.round(T.clampNumber(src.retirementAge, age + 1, 75, DEFAULT_STATE.retirementAge)),
      superRealReturn: T.clampNumber(src.superRealReturn, 0.01, 0.10, DEFAULT_STATE.superRealReturn)
    };
  }

  function safeReadStorage(key, fallback) {
    try {
      const raw = root.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function safeWriteStorage(key, val) {
    try {
      root.localStorage.setItem(key, JSON.stringify(val));
    } catch (_err) {
      // Ignore storage quota or private-mode restriction cleanly
    }
  }

  function loadInitialScenarios() {
    const saved = safeReadStorage(SCENARIOS_KEY, null);
    if (Array.isArray(saved)) {
      return saved.filter(function (s) { return s && s.id && s.name && s.state; }).map(function (s) {
        return { id: String(s.id), name: String(s.name).slice(0, 42), state: sanitizeState(s.state) };
      });
    }
    return [
      {
        id: 'starter-raise',
        name: '+$15k pay rise',
        state: sanitizeState(Object.assign({}, DEFAULT_STATE, { grossMonthly: 9250 }))
      },
      {
        id: 'starter-rent',
        name: 'Higher rent (+$400/mo)',
        state: sanitizeState(Object.assign({}, DEFAULT_STATE, { rentMonthly: 2600 }))
      }
    ];
  }

  function applyTheme(mode) {
    const el = root.document.documentElement;
    if (mode === 'light' || mode === 'dark') {
      el.setAttribute('data-theme', mode);
    } else {
      el.removeAttribute('data-theme');
    }
  }

  function App() {
    const [state, setState] = React.useState(function () {
      return sanitizeState(safeReadStorage(STORAGE_KEY, DEFAULT_STATE));
    });
    const [scenarios, setScenarios] = React.useState(loadInitialScenarios);
    const [activeTab, setActiveTab] = React.useState('overview');
    const [themeMode, setThemeMode] = React.useState(function () {
      const saved = safeReadStorage(THEME_KEY, 'auto');
      return (saved === 'light' || saved === 'dark') ? saved : 'auto';
    });
    const [activePreset, setActivePreset] = React.useState('mid');
    const [mobileControlsOpen, setMobileControlsOpen] = React.useState(false);
    const [toast, setToast] = React.useState('');
    const fileInputRef = React.useRef(null);
    const toastTimerRef = React.useRef(null);

    function notify(message) {
      setToast(message);
      if (toastTimerRef.current) root.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = root.setTimeout(function () { setToast(''); }, 2800);
    }

    React.useEffect(function () {
      safeWriteStorage(STORAGE_KEY, state);
    }, [state]);

    React.useEffect(function () {
      safeWriteStorage(SCENARIOS_KEY, scenarios);
    }, [scenarios]);

    React.useEffect(function () {
      applyTheme(themeMode);
      safeWriteStorage(THEME_KEY, themeMode);
    }, [themeMode]);

    // Global keyboard shortcuts (1-4 switch tabs when not typing in an input)
    React.useEffect(function () {
      function onKey(e) {
        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
        const match = TABS.find(function (t) { return t.shortcut === e.key; });
        if (match) setActiveTab(match.id);
      }
      root.addEventListener('keydown', onKey);
      return function () { root.removeEventListener('keydown', onKey); };
    }, []);

    const budget = React.useMemo(function () {
      return T.calcBudgetAndRunway(state);
    }, [state]);

    function updateState(patch) {
      setActivePreset('');
      setState(function (prev) {
        return sanitizeState(Object.assign({}, prev, patch));
      });
    }

    function handlePreset(preset) {
      setActivePreset(preset.id);
      setState(sanitizeState(Object.assign({}, DEFAULT_STATE, preset.patch)));
      notify('Loaded "' + preset.label + '" preset');
    }

    function handleReset() {
      setActivePreset('mid');
      setState(sanitizeState(DEFAULT_STATE));
      notify('Reset to FY 2026–27 defaults');
    }

    function handleCycleTheme() {
      const next = themeMode === 'auto' ? 'dark' : (themeMode === 'dark' ? 'light' : 'auto');
      setThemeMode(next);
      notify('Theme: ' + (next === 'auto' ? 'System' : (next === 'dark' ? 'Dark' : 'Light')));
    }

    function handleSaveScenario(name) {
      const entry = {
        id: 'sc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name: name,
        state: Object.assign({}, state)
      };
      setScenarios(function (prev) { return [entry].concat(prev).slice(0, 12); });
      notify('Saved scenario "' + name + '"');
    }

    function handleLoadScenario(sc) {
      setActivePreset('');
      setState(sanitizeState(sc.state));
      notify('Loaded "' + sc.name + '"');
    }

    function handleDeleteScenario(id) {
      setScenarios(function (prev) { return prev.filter(function (s) { return s.id !== id; }); });
      notify('Removed scenario');
    }

    function handleExportJson() {
      const payload = {
        schema: 'au-budget-runway-v1',
        exportedAt: new Date().toISOString(),
        state: state,
        scenarios: scenarios
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = root.document.createElement('a');
      a.href = url;
      a.download = 'budget-runway-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      notify('Exported local backup JSON');
    }

    function handleImportJson(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (parsed && parsed.state) {
            setState(sanitizeState(parsed.state));
            if (Array.isArray(parsed.scenarios)) {
              setScenarios(parsed.scenarios.filter(function (s) { return s && s.id && s.name && s.state; }).map(function (s) {
                return { id: String(s.id), name: String(s.name).slice(0, 42), state: sanitizeState(s.state) };
              }));
            }
            notify('Imported backup successfully');
          } else {
            notify('Invalid backup file format');
          }
        } catch (_err) {
          notify('Could not parse JSON file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    }

    function handleTabKeyDown(e, idx) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveTab(TABS[(idx + 1) % TABS.length].id);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setActiveTab(TABS[0].id);
      } else if (e.key === 'End') {
        e.preventDefault();
        setActiveTab(TABS[TABS.length - 1].id);
      }
    }

    const tax = budget.tax;
    const capPct = Math.min(100, Math.round((tax.totalConcessionalSuper / T.CAP) * 100));
    const themeLabel = themeMode === 'auto' ? 'Theme: Auto' : (themeMode === 'dark' ? 'Theme: Dark' : 'Theme: Light');

    return h(UI.ErrorBoundary, {
      onRecover: function () {
        try {
          root.localStorage.removeItem(STORAGE_KEY);
          root.localStorage.removeItem(SCENARIOS_KEY);
        } catch (_e) {}
        setState(sanitizeState(DEFAULT_STATE));
      }
    },
      // Top Navigation Bar
      h('header', { className: 'topbar' },
        h('div', { className: 'topbar-inner' },
          h('div', { className: 'brand-block' },
            h('div', { className: 'brand-mark', 'aria-hidden': 'true' },
              h('svg', { width: '20', height: '20', viewBox: '0 0 24 24', fill: 'none', stroke: '#ffffff', strokeWidth: '2.5', strokeLinecap: 'round', strokeLinejoin: 'round' },
                h('polyline', { points: '3 17 9 11 13 15 21 7' }),
                h('polyline', { points: '15 7 21 7 21 13' })
              )
            ),
            h('div', null,
              h('h1', { className: 'brand-title' }, 'Budget & Runway Tracker'),
              h('p', { className: 'brand-sub' },
                h('span', { className: 'fy-chip' }, 'AU FY ' + tax.fy),
                h('span', null, 'Local-first · Zero backend · Instant tax & runway math')
              )
            )
          ),
          h('div', { className: 'topbar-actions' },
            h('button', { type: 'button', className: 'btn', onClick: handleCycleTheme, 'aria-label': themeLabel + ', switch color theme' }, themeLabel),
            h('button', { type: 'button', className: 'btn', onClick: handleExportJson }, 'Export JSON'),
            h('button', { type: 'button', className: 'btn', onClick: function () { if (fileInputRef.current) fileInputRef.current.click(); } }, 'Import'),
            h('input', { ref: fileInputRef, type: 'file', accept: 'application/json', className: 'sr-only', 'aria-label': 'Import backup JSON file', onChange: handleImportJson }),
            h('button', { type: 'button', className: 'btn btn-ghost', onClick: handleReset }, 'Reset')
          )
        )
      ),

      // Quick Presets Strip
      h('div', { className: 'preset-strip', role: 'group', 'aria-label': 'Example salary presets' },
        h('span', { className: 'preset-label' }, 'Presets:'),
        PRESETS.map(function (p) {
          return h('button', {
            key: p.id,
            type: 'button',
            className: 'preset-pill',
            'aria-pressed': activePreset === p.id ? 'true' : 'false',
            onClick: function () { handlePreset(p); }
          }, p.label);
        })
      ),

      // Main 2-Column Workspace
      h('div', { className: 'workspace' },
        // Mobile-only collapsible trigger so mobile opens cleanly to the dashboard
        h('button', {
          type: 'button',
          className: 'mobile-controls-toggle',
          'aria-expanded': mobileControlsOpen ? 'true' : 'false',
          'aria-controls': 'controls-sidebar',
          onClick: function () { setMobileControlsOpen(function (v) { return !v; }); }
        },
          h('span', null, mobileControlsOpen ? 'Hide salary & budget sliders' : 'Adjust salary, tax & spending sliders'),
          h('span', { className: 'mobile-controls-summary num' },
            T.formatCurrency(state.grossMonthly) + ' gross · ' + T.formatCurrency(budget.expenses.total) + ' spend'
          )
        ),

        // Left Pinned Controls Sidebar
        h('aside', {
          id: 'controls-sidebar',
          className: 'sidebar' + (mobileControlsOpen ? '' : ' mobile-collapsed'),
          'aria-label': 'Income, tax, and expense controls'
        },
          // Section 1: Income & Tax Levers
          h('div', { className: 'sidebar-section' },
            h('div', { className: 'section-heading' },
              h('h2', null, 'Income & Tax Levers'),
              h('span', { className: 'section-meta num' }, T.formatCurrency(tax.grossAnnual) + '/yr')
            ),
            h(UI.SliderControl, {
              id: 'slider-gross',
              label: 'Gross monthly salary',
              value: state.grossMonthly,
              min: 0,
              max: 25000,
              step: 250,
              prefix: '$',
              suffix: '/mo',
              hintLeft: tax.marginal.currentBracket.short,
              hintRight: T.formatPct(tax.marginal.effectiveMarginalRate) + ' next $',
              formatValueText: function (v) { return T.formatCurrency(v) + ' per month (' + T.formatCurrency(v * 12) + ' per year)'; },
              onChange: function (v) { updateState({ grossMonthly: v }); }
            }),
            h('div', null,
              h(UI.SliderControl, {
                id: 'slider-sacrifice',
                label: 'Salary sacrifice (pre-tax)',
                value: state.salarySacrificeMonthly,
                min: 0,
                max: Math.min(2500, state.grossMonthly),
                step: 50,
                prefix: '$',
                suffix: '/mo',
                hintLeft: 'Total super: ' + T.formatCurrency(tax.totalConcessionalSuper) + ' / $32.5k',
                hintRight: tax.superCapExceededBy > 0 ? 'Over cap!' : capPct + '% of cap',
                onChange: function (v) { updateState({ salarySacrificeMonthly: v }); }
              }),
              h('div', { className: 'mini-meter', 'aria-hidden': 'true' },
                h('div', { className: 'mini-meter-fill' + (tax.superCapExceededBy > 0 ? ' over' : ''), style: { width: capPct + '%' } })
              )
            ),
            h(UI.SliderControl, {
              id: 'slider-deductions',
              label: 'Work deductions (annual)',
              value: state.deductionsAnnual,
              min: 0,
              max: 15000,
              step: 100,
              prefix: '$',
              suffix: '/yr',
              hintLeft: 'WFH, tools, training',
              hintRight: 'Saves ' + T.formatCurrency(tax.savingPerExtra1000) + ' / $1k',
              onChange: function (v) { updateState({ deductionsAnnual: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-donations',
              label: 'DGR donations (annual)',
              value: state.donationsAnnual,
              min: 0,
              max: 10000,
              step: 100,
              prefix: '$',
              suffix: '/yr',
              onChange: function (v) { updateState({ donationsAnnual: v }); }
            }),
            h('div', { className: 'toggle-row' },
              h('div', { className: 'toggle-text' },
                h('span', { className: 'toggle-title', id: 'mls-toggle-label' }, 'Private hospital cover'),
                h('span', { className: 'toggle-desc' }, 'Avoids 1%–1.5% MLS above $105k')
              ),
              h('button', {
                type: 'button',
                role: 'switch',
                className: 'switch-btn',
                'aria-checked': state.hasPrivateHospitalCover ? 'true' : 'false',
                'aria-labelledby': 'mls-toggle-label',
                onClick: function () { updateState({ hasPrivateHospitalCover: !state.hasPrivateHospitalCover }); }
              }, h('span', { className: 'switch-knob', 'aria-hidden': 'true' }))
            )
          ),

          // Section 2: Savings & Emergency Target
          h('div', { className: 'sidebar-section' },
            h('div', { className: 'section-heading' },
              h('h2', null, 'Cash Buffer'),
              h('span', { className: 'section-meta num' }, T.formatCurrency(state.savingsBalance))
            ),
            h(UI.SliderControl, {
              id: 'slider-savings',
              label: 'Liquid savings balance',
              value: state.savingsBalance,
              min: 0,
              max: 250000,
              step: 1000,
              prefix: '$',
              onChange: function (v) { updateState({ savingsBalance: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-apy',
              label: 'Savings interest rate (APY)',
              value: Number((state.savingsApy * 100).toFixed(2)),
              min: 0,
              max: 8,
              step: 0.25,
              suffix: '%',
              onChange: function (v) { updateState({ savingsApy: v / 100 }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-ef-target',
              label: 'Emergency fund goal',
              value: state.emergencyTargetMonths,
              min: 3,
              max: 12,
              step: 1,
              suffix: 'mo',
              onChange: function (v) { updateState({ emergencyTargetMonths: v }); }
            })
          ),

          // Section 3: Monthly Expenses
          h('div', { className: 'sidebar-section' },
            h('div', { className: 'section-heading' },
              h('h2', null, 'Monthly Spending'),
              h('span', { className: 'section-meta num' }, T.formatCurrency(budget.expenses.total) + '/mo')
            ),
            h(UI.SliderControl, {
              id: 'slider-rent',
              label: 'Rent / mortgage',
              value: state.rentMonthly,
              min: 0,
              max: 8000,
              step: 50,
              prefix: '$',
              suffix: '/mo',
              onChange: function (v) { updateState({ rentMonthly: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-bills',
              label: 'Bills, utilities & insurance',
              value: state.billsMonthly,
              min: 0,
              max: 2500,
              step: 25,
              prefix: '$',
              suffix: '/mo',
              onChange: function (v) { updateState({ billsMonthly: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-groceries',
              label: 'Groceries & household',
              value: state.groceriesMonthly,
              min: 0,
              max: 2500,
              step: 25,
              prefix: '$',
              suffix: '/mo',
              onChange: function (v) { updateState({ groceriesMonthly: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-transport',
              label: 'Transport & fuel',
              value: state.transportMonthly,
              min: 0,
              max: 1500,
              step: 20,
              prefix: '$',
              suffix: '/mo',
              onChange: function (v) { updateState({ transportMonthly: v }); }
            }),
            h(UI.SliderControl, {
              id: 'slider-discretionary',
              label: 'Dining, fun & discretionary',
              value: state.discretionaryMonthly,
              min: 0,
              max: 4000,
              step: 25,
              prefix: '$',
              suffix: '/mo',
              hintLeft: 'Cut first in lean job-loss mode',
              onChange: function (v) { updateState({ discretionaryMonthly: v }); }
            })
          )
        ),

        // Right Main Panel with 4 Tabs
        h('main', { id: 'dashboard-main', className: 'main-content' },
          h('div', { className: 'tabs-bar' },
            h('div', { className: 'tablist', role: 'tablist', 'aria-label': 'Dashboard sections' },
              TABS.map(function (tab, idx) {
                const selected = activeTab === tab.id;
                return h('button', {
                  key: tab.id,
                  id: 'tab-' + tab.id,
                  type: 'button',
                  role: 'tab',
                  className: 'tab-btn',
                  'aria-selected': selected ? 'true' : 'false',
                  'aria-controls': 'panel-' + tab.id,
                  tabIndex: selected ? 0 : -1,
                  onKeyDown: function (e) { handleTabKeyDown(e, idx); },
                  onClick: function () { setActiveTab(tab.id); }
                },
                  tab.label,
                  tab.id === 'plan' && scenarios.length > 0
                    ? h('span', { className: 'tab-badge' }, String(scenarios.length))
                    : null
                );
              })
            ),
            h('div', { className: 'live-pill' },
              h('span', { className: 'live-dot', 'aria-hidden': 'true' }),
              'Saved locally · Keys 1–4 switch tabs'
            )
          ),

          h('div', {
            id: 'panel-' + activeTab,
            role: 'tabpanel',
            'aria-labelledby': 'tab-' + activeTab
          },
            activeTab === 'overview' ? h(UI.OverviewTab, { budget: budget }) : null,
            activeTab === 'tax' ? h(UI.TaxTab, { budget: budget }) : null,
            activeTab === 'plan' ? h(UI.PlanTab, {
              budget: budget,
              state: state,
              updateState: updateState,
              scenarios: scenarios,
              onSaveScenario: handleSaveScenario,
              onLoadScenario: handleLoadScenario,
              onDeleteScenario: handleDeleteScenario
            }) : null,
            activeTab === 'news' ? h(UI.NewsTab, { budget: budget }) : null
          )
        )
      ),

      // Footer & Honest Disclaimer
      h('footer', { className: 'app-footer' },
        h('div', null,
          h('strong', null, 'Disclaimer: '),
          'General estimates for a full-year Australian resident (FY ' + tax.fy + '), not personal financial or tax advice. Check figures with the ATO or a registered tax agent before acting.'
        ),
        h('div', null, '100% client-side · Zero servers · Zero tracking')
      ),

      // Live Toast Feedback
      toast ? h('div', { className: 'toast', role: 'status', 'aria-live': 'polite' }, toast) : null
    );
  }

  // Mount cleanly
  const container = root.document.getElementById('root');
  if (container && ReactDOM) {
    if (typeof ReactDOM.createRoot === 'function') {
      ReactDOM.createRoot(container).render(h(App));
    } else {
      ReactDOM.render(h(App), container);
    }
  }
})(window);
