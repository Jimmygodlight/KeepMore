<p align="center"><img src="assets/banners/hero.svg" alt="KeepMore: know your runway, keep more of your pay" width="100%"></p>

<p align="center">
  <a href="https://jimmygodlight.github.io/KeepMore/"><img src="https://img.shields.io/badge/Live_demo-Open_KeepMore-0F7B6C?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live demo"></a>
  <a href="https://github.com/Jimmygodlight/KeepMore/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-Node_Tests-1E293B?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI Tests"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=111827" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML%2FCSS-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML/CSS">
  <img src="https://img.shields.io/badge/AU_tax-2026--27-0F7B6C?style=flat-square" alt="Australian tax 2026-27">
  <img src="https://img.shields.io/badge/WCAG_2.1-AA_audited-0F7B6C?style=flat-square" alt="WCAG 2.1 AA audited">
  <img src="https://img.shields.io/badge/Backend-none-4F46E5?style=flat-square" alt="Zero backend">
  <img src="https://img.shields.io/badge/Privacy-local--first-E11D48?style=flat-square" alt="Local-first">
  <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="MIT License">
</p>

<p align="center">
  <b>👉 Try KeepMore live in your browser: <a href="https://jimmygodlight.github.io/KeepMore/">https://jimmygodlight.github.io/KeepMore/</a></b><br>
  <sub>No sign-up, no install — 100% local in your browser. Drag a slider and watch your runway, tax bracket, and take-home pay update instantly.</sub>
</p>

---

## 🧠 What KeepMore does

**KeepMore** is a local-first money, runway, and tax dashboard for Australians. Every slider updates every number, so you can test a pay rise, a new rent or a job loss before it happens. The controls sit cleanly on the left in a single unified page scroll (and collapse neatly on mobile) while four tabs (**Overview**, **Tax**, **Plan**, **News**) keep the results short and easy to scan.

| You move | The tracker updates |
| --- | --- |
| **Gross salary** | take-home pay, tax bracket, surplus, runway and the 36-month projection chart |
| **Salary sacrifice** | taxable income, tax saved (net of 15% super tax), $32,500 cap headroom, retirement balance |
| **Deductions and donations** | tax payable and the exact saving from each extra $1,000 |
| **Rent, bills and spending** | surplus, savings rate, emergency-fund months, and lean job-loss runway |

- **Live runway.** How long your savings last if income continues, and if it stops today (both full spend and lean essentials-only spend), with savings interest APY compounding.
- **Australian tax engine (2026–27).** Resident brackets (nil / 15% / 30% / 37% / 45%), 2% Medicare levy with low-income phase-in, optional Medicare Levy Surcharge (MLS) above $105,000, and the Low Income Tax Offset (LITO). Shows the exact rate your *next dollar* is taxed at and how far you are from the next bracket.
- **Legal ways to pay less tax.** Salary sacrifice, deductions, DGR donations, 30 June timing, carry-forward super caps, MLS cover check, and offset/interest drag — each estimated live from your own numbers. A separate guide flags **grey areas** with risk labels, and states plainly what is illegal.
- **Where your pay goes.** Tax, salary sacrifice, every expense group, and what is left to save, plus an emergency-fund meter.
- **Pay rise check.** How much of a raise you actually keep after tax, Medicare, and extra 12% employer super.
- **Super projection.** What salary sacrifice or maxing the $32,500 cap could add by retirement in today's dollars.
- **Scenarios & local backup.** Save named situations, compare them side by side with live deltas, and export/import local JSON backups.
- **Weekly auto-updated money news briefing.** Automatically refreshed every Monday from official & major Australian finance feeds (RBA, ABC Business, Guardian AU Money/Business, Google News AU) via GitHub Actions — delivered statically so the app stays offline-ready with zero browser tracking, complete with source links and a live "why it matters" line personalised to your budget.

---

## 🎯 Why it matters

Most budgeting tools treat income as one number. In Australia, what you keep depends on which bracket your next dollar lands in, and on whether you have used the legal levers already available to you, like super. Runway is the number that matters when conditions tighten: as of December 2026 the RBA cash rate sits at 4.85% after five rises this year, and Treasury forecasts unemployment of 5%.

**Production & design principles**

- **Transparent.** The tax rates live in one readable, zero-dependency file, [js/tax.js](js/tax.js), so every figure can be traced and updated each financial year.
- **Local-first & hardened.** No accounts, no servers, no tracking, strict Content Security Policy (`connect-src 'none'`), schema-validated `localStorage` with a React `ErrorBoundary`, and local JSON export/import.
- **Honest about limits.** It is an estimate, not tax advice, and it never coaches anyone toward evasion.
- **Verifiable.** Tax maths and README/asset integrity are covered by automated tests ([tests/tax.test.js](tests/tax.test.js), [tests/repo.test.js](tests/repo.test.js)) via `npm test` and [GitHub Actions CI](.github/workflows/ci.yml), and the live interface passes Playwright checks and an `axe-core` WCAG 2.1 AA audit with 0 violations in light and dark mode.

---

## 📸 Demo screenshots and GIF

<p align="center"><img src="screenshots/bracket-demo.gif" alt="Dragging the salary slider and watching the tax bracket and rate update" width="86%"></p>
<p align="center"><sub>Dragging the salary slider from $3,000 to $17,000 a month. The tax bracket, slice bars, and rate on your next dollar update live.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="screenshots/dashboard.png" alt="Dashboard with sliders, runway headline and projection chart"><br><sub><b>Dashboard.</b> Runway headline, key numbers and the 36-month savings projection.</sub></td>
    <td width="50%"><img src="screenshots/tax.png" alt="Tax section with marginal rate, bracket table and legal tax-saving ideas"><br><sub><b>Tax and savings ideas.</b> FY 2026–27 bracket breakdown and estimated savings.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/dashboard-dark.png" alt="Dashboard in dark mode"><br><sub><b>Dark mode.</b> Follows your device setting or manual theme switcher.</sub></td>
    <td width="50%"><img src="screenshots/mobile.png" alt="Mobile layout" width="48%"><br><sub><b>Mobile.</b> Single column, collapsible slider drawer, zero sideways scrolling.</sub></td>
  </tr>
</table>

---

## 🛠️ Tech used

| Category | Stack |
| --- | --- |
| **Front end** | React 18 (bundled locally, zero build step), vanilla CSS with light/dark design tokens, interactive inline SVG charts, self-hosted Manrope variable font |
| **Data & privacy** | Browser `localStorage` (schema-sanitised) for settings and scenarios, JSON export/import, strict CSP (`connect-src 'none'`). No database, no API |
| **Tax logic** | Pure JavaScript module ([js/tax.js](js/tax.js)): marginal brackets, Medicare levy + low-income shading, MLS, LITO, 12% SG, $32,500 super cap |
| **Quality & CI** | Node built-in test runner (`npm test`), repo/link integrity tests, GitHub Actions CI, Playwright E2E checks, `axe-core` WCAG 2.1 AA accessibility audit |
| **Hosting** | GitHub Pages (static, offline-capable) |

```text
KeepMore/
├── index.html                  page shell with strict CSP
├── package.json                zero-dependency test & dev server scripts
├── .github/workflows/
│   ├── ci.yml                  automated CI checks on push & pull request
│   └── weekly-news.yml         scheduled weekly Australian finance news refresh
├── css/styles.css              layout, light and dark design tokens, responsive styles
├── js/
│   ├── tax.js                  2026–27 AU tax & runway engine (unit tested)
│   ├── news.js                 auto-refreshed weekly Australian money news bundle
│   ├── ui.js                   accessible sliders, SVG charts, ErrorBoundary and tabs
│   └── app.js                  state, presets, localStorage, JSON export/import and mount
├── scripts/
│   ├── serve.js                cross-platform zero-dependency local HTTP server
│   └── update-news.js          zero-dependency weekly RSS fetcher & classifier
├── vendor/                     React 18.3.1 production bundles (offline-ready)
├── assets/
│   ├── fonts/                  self-hosted Manrope variable font
│   └── banners/                README hero and footer SVGs
├── screenshots/                live-rendered README screenshots and bracket demo GIF
└── tests/
    ├── tax.test.js             tax engine, runway, super and news unit tests
    ├── news-updater.test.js    RSS parser, classifier & deduplication unit tests
    └── repo.test.js            HTML, CSS and README asset & link integrity tests
```

---

## 📦 How to try or run it

**Try it live (zero install):** open **[https://jimmygodlight.github.io/KeepMore/](https://jimmygodlight.github.io/KeepMore/)** directly in any desktop or mobile browser.

To run it locally instead, there is still nothing to install or build:

**Option 1: open the file directly**

```bash
git clone https://github.com/Jimmygodlight/KeepMore.git
cd KeepMore
open index.html        # macOS (Windows: start index.html, Linux: xdg-open index.html)
```

**Option 2: serve it locally**

```bash
npm start
# or: python3 -m http.server 8000
# then visit http://127.0.0.1:8000
```

**Run tests**

```bash
npm test
```

**Option 3: host it on GitHub Pages**

1. Push the repository to GitHub (`Jimmygodlight/KeepMore`).
2. Go to **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. KeepMore goes live at [https://jimmygodlight.github.io/KeepMore/](https://jimmygodlight.github.io/KeepMore/) *(note: public GitHub Pages requires the repository to be public unless on GitHub Pro/Team/Enterprise)*.

**Keeping it current**

- Each 1 July, update the `BR`, `CAP`, and `SG` constants in [js/tax.js](js/tax.js), then run `npm test`.
- News refreshes automatically every Monday morning (AEST/AEDT) via [weekly-news.yml](.github/workflows/weekly-news.yml). You can also trigger a refresh manually anytime from GitHub **Actions → Weekly Australian Money News Refresh → Run workflow**, or locally with `npm run update-news`.
- Everything it needs (React 18 and Manrope) is bundled in the repo, so it also works completely offline.

---

## 🗺️ Roadmap

- [x] Automatic weekly Australian money news refresh via GitHub Actions
- [ ] Household mode with two incomes and separate tax
- [ ] Study loan (HELP) repayments
- [ ] Debt payoff tracker

> **Disclaimer.** General estimates for a full-year Australian resident, not financial or tax advice. Check figures with the ATO or a registered tax agent before acting.

---

## 📄 License

Released under the [MIT License](LICENSE). Free to use, copy and modify.

---

<p align="center">
  <a href="https://github.com/Jimmygodlight"><img src="https://img.shields.io/badge/GitHub-Jimmygodlight-4F46E5?style=for-the-badge&logo=github&logoColor=white&labelColor=1E293B" alt="GitHub: Jimmygodlight"></a>
</p>

<p align="center"><img src="assets/banners/footer.svg" alt="Thanks for stopping by. Let's build something practical." width="100%"></p>
