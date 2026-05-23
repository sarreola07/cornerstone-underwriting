# Cornerstone — Affordable Housing Underwriting Calculator

A full-featured real estate development investment calculator focused on **Section 8 and affordable apartment housing projects**. Cornerstone lets developers and investors model, analyze, and stress-test affordable housing deals in real time, with institutional-grade underwriting metrics and a scenario comparison engine.

Built as a single-page React application with a dark, dashboard-style UI inspired by commercial real estate underwriting terminals.

---

## Features

### Project Modeling
- **Project overview** — name, location, acreage, building count, unit count, unit mix (1BR/2BR/3BR), average square footage
- **Land acquisition** — land cost, earnest money, closing, legal, survey, environmental, rezoning, demolition, utility connections
- **Construction & development** — hard costs, soft costs, GC fees, materials, labor, infrastructure, contingency, CapEx reserve
- **Financing** — down payment, permanent and construction loan rates, term, amortization, DSCR target, refinance assumptions
- **Rental income** — per-unit rents by bedroom count, Section 8 premium, vacancy, rent growth, ancillary income (parking, laundry, pet fees, storage, vending)
- **Operating expenses** — property taxes, insurance, utilities, maintenance, repairs, management fees, security, landscaping, admin, marketing

### Live Calculations
All metrics recalculate instantly as inputs change:
- Total acquisition cost, cost per acre, cost per unit
- Total hard / soft / development costs, cost per unit, cost per square foot
- Monthly and annual debt service, LTV, DSCR
- Gross monthly/annual income, effective gross income
- Total operating expenses, expense ratio, **Net Operating Income (NOI)**
- Cap rate, ROI, cash-on-cash return, **IRR (Newton's method)**, equity multiple
- Break-even occupancy, monthly/annual cash flow, payback period
- Exit sale valuation, price per door, price per square foot

### Scenario & Sensitivity Analysis
- Create and compare multiple named scenarios side-by-side
- Sliders for rent adjustment, interest rate, occupancy, construction overruns, inflation
- One-click presets: **Recession**, **Reset Base**, **Bull Case**
- DSCR heatmap across occupancy × rent change matrix

### Visualizations
- 10-year NOI / debt service / cash flow composed chart
- Sources & uses capital stack donut
- Income composition bars
- Loan amortization area chart (principal vs. interest)
- 20-year property value & cash flow trajectory
- Full year-by-year pro forma table

### AI-Powered Deal Analysis
- Rule-based scoring engine produces 0–100 underwriting score
- Strengths, risk flags, and final recommendation (Strong Buy / Conditional / Caution / Pass)
- Color-coded verdict ring on the project hero banner

### Investor Report
- Print-ready memorandum tab with executive summary, operating performance, return metrics, risk assessment
- One-click export via browser's print-to-PDF

---

## Tech Stack

- **React 19** with hooks (`useState`, `useMemo`)
- **Vite** for build tooling and dev server
- **Tailwind CSS** for styling
- **Recharts** for all data visualizations
- **Lucide React** for icons

Typography: Fraunces (display serif), JetBrains Mono (figures), Manrope (UI).

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm

### Install and run

```bash
git clone https://github.com/sarreola07/cornerstone-underwriting.git
cd cornerstone-underwriting
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Build for production

```bash
npm run build
npm run preview
```

---

## Project Structure
The entire application — calculation engine, UI components, scenario logic, and report generation — lives in `src/App.jsx`. This is intentional for portability; in a production deployment the file would be split into modules for `compute()`, `analyzeDeal()`, individual tab components, and chart helpers.

---

## Calculation Notes

- **IRR** is computed via Newton's method on a series of annual cash flows including the exit sale proceeds. Falls back gracefully for edge cases.
- **Loan amortization** uses the standard fixed-rate formula with monthly compounding.
- **DSCR** is computed against year-one NOI; the projections tab grows NOI by the rent growth rate and inflates opex by the inflation assumption.
- **Exit value** is `NOI / exit cap rate` at the hold year, with remaining loan balance subtracted from sale proceeds.

---

## License

MIT — feel free to fork and adapt for your own underwriting workflows.

---

## Author

Built by Sergio Arreola.
