<p align="center"><img src="assets/banners/hero.svg" alt="Budget and Runway Tracker: know your runway, keep more of your pay" width="100%"></p>

<p align="center">
  <a href="https://jimmygodlight.github.io/budget-runway-tracker/"><img src="https://img.shields.io/badge/Live_demo-Open_the_tracker-0F7B6C?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Live demo"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=111827" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML%2FCSS-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML/CSS">
  <img src="https://img.shields.io/badge/AU_tax-2026--27-0F7B6C?style=flat-square" alt="Australian tax 2026-27">
  <img src="https://img.shields.io/badge/Backend-none-4F46E5?style=flat-square" alt="Zero backend">
  <img src="https://img.shields.io/badge/Privacy-local--first-E11D48?style=flat-square" alt="Local-first">
  <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="MIT License">
</p>

<p align="center"><b>Drag a slider. See your runway, your tax bracket and your take-home pay change instantly.</b></p>

---

## 🧠 What it does

A single-page money dashboard for Australians. Every slider updates every number, so you can test a pay rise, a new rent or a job loss before it happens. The controls stay pinned on the left while four tabs (Overview, Tax, Plan, News) keep the results short and easy to scan.

| You move | The tracker updates |
| --- | --- |
| **Gross salary** | take-home pay, tax bracket, surplus, runway and the projection chart |
| **Salary sacrifice** | taxable income, tax saved, super cap headroom, retirement balance |
| **Deductions and donations** | tax payable and the saving from each extra $1,000 |
| **Rent, bills and spending** | surplus, savings rate, emergency-fund months |

- **Live runway.** How long your savings last if income continues, and if it stops today.
- **Australian tax engine (2026-27).** Resident brackets (nil / 15% / 30% / 37% / 45%), 2% Medicare levy and the low income tax offset. It shows the rate your *next dollar* is taxed at and how far you are from the next bracket.
- **Legal ways to pay less tax.** Salary sacrifice, deductions, 30 June timing and more, each with an estimated saving from your own numbers. A separate guide flags **grey areas** with risk labels, and says plainly what is illegal.
- **Where your pay goes.** Tax, super, every expense group and what is left to save, plus an emergency-fund meter.
- **Pay rise check.** How much of a raise you actually keep after tax.
- **Super projection.** What salary sacrifice could add by retirement.
- **Scenarios.** Save named situations and compare them side by side.
- **Money news briefing.** A saved snapshot of RBA, budget and market news with a "why it matters" line for your budget.

---

## 🎯 Why it matters

Most budgeting tools treat income as one number. In Australia, what you keep depends on which bracket your next dollar lands in, and on whether you have used the legal levers already available to you, like super. Runway is the number that matters when conditions tighten: as of December 2026 the RBA cash rate sits at 4.85% after five rises this year, and Treasury forecasts unemployment of 5%.

**Design principles**

- **Transparent.** The tax rates live in one readable file, `js/tax.js`, so every figure can be traced and updated each financial year.
- **Local-first.** No accounts, no servers, no tracking. Your numbers are stored only in your browser.
- **Honest about limits.** It is an estimate, not tax advice, and it does not coach anyone toward evasion.
- **Verifiable.** Tax maths is covered by unit tests, and the interface was checked with browser tests (Playwright) and an accessibility audit (axe-core) in light and dark mode.

---

## 📸 Demo screenshots or GIFs

<p align="center"><img src="screenshots/bracket-demo.gif" alt="Dragging the salary slider and watching the tax bracket and rate update" width="86%"></p>
<p align="center"><sub>Dragging the salary slider from $3,000 to $17,000 a month. The tax bracket and the rate on your next dollar update live.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="screenshots/dashboard.png" alt="Dashboard with sliders, runway headline and projection chart"><br><sub><b>Dashboard.</b> Runway headline, key numbers and the savings projection.</sub></td>
    <td width="50%"><img src="screenshots/tax.png" alt="Tax section with marginal rate, bracket table and legal tax-saving ideas"><br><sub><b>Tax and savings ideas.</b> Bracket breakdown and estimated savings.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="screenshots/dashboard-dark.png" alt="Dashboard in dark mode"><br><sub><b>Dark mode.</b> Follows your device setting.</sub></td>
    <td width="50%"><img src="screenshots/mobile.png" alt="Mobile layout" width="45%"><br><sub><b>Mobile.</b> Single column, no sideways scrolling.</sub></td>
  </tr>
</table>

---

## 🛠️ Tech used

| Category | Stack |
| --- | --- |
| **Front end** | React 18 (bundled locally, no build step), vanilla CSS with light and dark design tokens, inline SVG charts, self-hosted Manrope font |
| **Data and storage** | Browser `localStorage` for settings and scenarios. No database, no API |
| **Tax logic** | Plain JavaScript functions: marginal brackets, Medicare levy, low income tax offset, super caps |
| **Quality** | Unit tests for the tax engine (`npm test`), Playwright browser checks, axe-core accessibility audit, responsive checks |
| **Hosting** | GitHub Pages (static) |

```text
budget-runway-tracker/
├── index.html           page shell
├── css/styles.css       layout, light and dark themes
├── js/
│   ├── tax.js           2026-27 tax engine (unit tested)
│   ├── news.js          saved news snapshot
│   ├── ui.js            sliders, chart and panels
│   └── app.js           state, tabs and render
├── vendor/              React 18, bundled locally
├── assets/              fonts and README banners
├── screenshots/         README images and GIF
└── tests/tax.test.js    tax engine unit tests
```

---

## 📦 How to install/run

There is nothing to install or build.

**Option 1: open the file**

```bash
git clone https://github.com/Jimmygodlight/budget-runway-tracker.git
cd budget-runway-tracker
open index.html        # macOS. On Windows: start index.html
```

**Option 2: serve it locally**

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

**Option 3: host it on GitHub Pages**

1. Push the repository to GitHub.
2. Go to **Settings, Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Your tracker goes live at `https://<username>.github.io/<repo>/`.

**Keeping it current**

- Each 1 July, update the `BR`, `CAP` and `SG` constants in `js/tax.js`, then run `npm test`.
- To refresh the news snapshot, edit `js/news.js`.
- Everything it needs (React and the font) is included in the repo, so it also works offline.

---

## 🗺️ Roadmap

- [ ] Household mode with two incomes and separate tax
- [ ] Study loan (HELP) repayments
- [ ] Debt payoff tracker
- [ ] Automatic daily news refresh

> **Disclaimer.** General estimates for a full-year Australian resident, not financial or tax advice. Check figures with the ATO or a registered tax agent before acting.

---

## 📄 License

Released under the [MIT License](LICENSE). Free to use, copy and modify.

---

<p align="center">
  <a href="https://github.com/Jimmygodlight"><img src="https://img.shields.io/badge/GitHub-Jimmygodlight-4F46E5?style=for-the-badge&logo=github&logoColor=white&labelColor=1E293B" alt="GitHub: Jimmygodlight"></a>
</p>

<p align="center"><img src="assets/banners/footer.svg" alt="Thanks for stopping by. Let's build something practical." width="100%"></p>
