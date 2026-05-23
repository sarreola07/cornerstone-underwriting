import React, { useState, useMemo, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine, ComposedChart
} from 'recharts';
import {
  Building2, MapPin, DollarSign, Hammer, Banknote, TrendingUp, Calculator,
  PieChart as PieIcon, FileBarChart, Sparkles, Plus, Save, Download,
  Printer, AlertTriangle, CheckCircle2, ArrowUpRight, ArrowDownRight,
  Layers, Briefcase, Home, Wallet, LineChart as LineIcon, Activity,
  Settings, Trash2, Copy, Eye, ChevronRight, Target, ShieldCheck, Flame
} from 'lucide-react';

// ============================================================
// COLOR PALETTE — refined "underwriting terminal" aesthetic
// ============================================================
const PALETTE = {
  bg: '#0a0d14',
  surface: '#11151f',
  surface2: '#161b27',
  border: '#222a3a',
  borderHi: '#2e394f',
  ink: '#e8ecf3',
  inkMute: '#8b94a8',
  inkDim: '#5d6478',
  gold: '#d4a574',
  goldBright: '#e8b88a',
  green: '#5fb88a',
  red: '#d96f6f',
  blue: '#6b8fc7',
  amber: '#e0a951',
};

const CHART_COLORS = [PALETTE.gold, PALETTE.blue, PALETTE.green, PALETTE.amber, PALETTE.red, '#9b7bb8'];

// ============================================================
// DEFAULT MODEL — realistic Section 8 / affordable garden-style project
// ============================================================
const defaultModel = () => ({
  // Project
  projectName: 'Magnolia Heights Apartments',
  location: 'Houston, TX',
  acreage: 8.5,
  buildingCount: 6,
  unitCount: 84,
  units1BR: 24,
  units2BR: 42,
  units3BR: 18,
  avgSqft: 925,

  // Acquisition
  landCost: 1_450_000,
  earnestMoney: 50_000,
  closingCosts: 38_000,
  legalFees: 45_000,
  surveyCosts: 12_000,
  envInspection: 18_500,
  rezoningPermits: 65_000,
  demoSiteClear: 95_000,
  utilityConnection: 180_000,

  // Construction
  costPerSqft: 165,
  gcCost: 850_000,
  materialCosts: 4_200_000,
  laborCosts: 3_100_000,
  infrastructure: 720_000,
  parkingLot: 285_000,
  landscaping: 145_000,
  architectFees: 320_000,
  engineeringFees: 240_000,
  softCosts: 380_000,
  contingencyPct: 7,
  capexReserve: 250_000,

  // Financing
  downPaymentPct: 22,
  interestRate: 6.75,
  constructionRate: 8.5,
  permanentRate: 6.5,
  loanTermYears: 30,
  amortYears: 30,
  dscrTarget: 1.25,
  refiYear: 3,
  refiLTV: 75,

  // Rental income (monthly per unit — Section 8 FMR-style)
  rent1BR: 1150,
  rent2BR: 1385,
  rent3BR: 1675,
  section8Premium: 8, // % uplift assumed
  vacancyRate: 5,
  rentGrowthPct: 3,
  parkingIncome: 2400,
  laundryIncome: 1800,
  petFees: 1200,
  storageIncome: 950,
  vendingIncome: 350,

  // Operating expenses (annual)
  propertyTaxes: 142_000,
  insurance: 68_000,
  utilities: 84_000,
  maintenance: 95_000,
  repairs: 55_000,
  mgmtFeePct: 5,
  security: 28_000,
  opLandscaping: 22_000,
  adminExpenses: 35_000,
  marketing: 18_000,

  // Exit assumptions
  exitCapRate: 6.5,
  holdYears: 10,

  // Scenario adjustments (multipliers applied on top of base)
  scenarioRentDelta: 0,        // % change to rents
  scenarioRateDelta: 0,        // bps change to interest rate (in pp)
  scenarioOccDelta: 0,         // % change to occupancy
  scenarioConstrDelta: 0,      // % change to construction costs
  scenarioInflation: 2.5,      // assumed annual expense inflation
});

// ============================================================
// CORE CALCULATION ENGINE
// ============================================================
function compute(m) {
  // ----- Acquisition -----
  const totalAcquisition =
    m.landCost + m.earnestMoney + m.closingCosts + m.legalFees +
    m.surveyCosts + m.envInspection + m.rezoningPermits +
    m.demoSiteClear + m.utilityConnection;
  const costPerAcre = m.acreage > 0 ? m.landCost / m.acreage : 0;
  const acqPerUnit = m.unitCount > 0 ? totalAcquisition / m.unitCount : 0;

  // ----- Construction -----
  const totalSqft = m.unitCount * m.avgSqft;
  const constrMult = 1 + m.scenarioConstrDelta / 100;
  const sqftBuildCost = totalSqft * m.costPerSqft * constrMult;
  const hardCosts = (
    sqftBuildCost +
    m.gcCost + m.materialCosts + m.laborCosts +
    m.infrastructure + m.parkingLot + m.landscaping
  ) * constrMult;
  const softTotal = (m.architectFees + m.engineeringFees + m.softCosts) * constrMult;
  const contingency = (hardCosts + softTotal) * (m.contingencyPct / 100);
  const totalDevCost = hardCosts + softTotal + contingency + m.capexReserve;
  const totalProjectCost = totalDevCost + totalAcquisition;
  const devPerUnit = m.unitCount > 0 ? totalDevCost / m.unitCount : 0;
  const devPerSqft = totalSqft > 0 ? totalDevCost / totalSqft : 0;

  // ----- Financing -----
  const equity = totalProjectCost * (m.downPaymentPct / 100);
  const loanAmount = totalProjectCost - equity;
  const effRate = (m.permanentRate + m.scenarioRateDelta) / 100;
  const monthlyRate = effRate / 12;
  const nPayments = m.amortYears * 12;
  const monthlyDebtService = monthlyRate > 0
    ? (loanAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -nPayments))
    : loanAmount / nPayments;
  const annualDebtService = monthlyDebtService * 12;

  // ----- Rental Income -----
  const rentMult = 1 + m.scenarioRentDelta / 100;
  const s8Mult = 1 + m.section8Premium / 100;
  const mr1 = m.rent1BR * s8Mult * rentMult;
  const mr2 = m.rent2BR * s8Mult * rentMult;
  const mr3 = m.rent3BR * s8Mult * rentMult;
  const grossMonthlyRent = (mr1 * m.units1BR) + (mr2 * m.units2BR) + (mr3 * m.units3BR);
  const otherMonthly = m.parkingIncome + m.laundryIncome + m.petFees + m.storageIncome + m.vendingIncome;
  const grossMonthlyIncome = grossMonthlyRent + otherMonthly;
  const grossAnnualIncome = grossMonthlyIncome * 12;
  const adjVacancy = Math.max(0, Math.min(100, m.vacancyRate - m.scenarioOccDelta));
  const effectiveGrossIncome = grossAnnualIncome * (1 - adjVacancy / 100);

  // ----- Operating Expenses -----
  const mgmtFee = effectiveGrossIncome * (m.mgmtFeePct / 100);
  const totalOpex =
    m.propertyTaxes + m.insurance + m.utilities + m.maintenance + m.repairs +
    mgmtFee + m.security + m.opLandscaping + m.adminExpenses + m.marketing;
  const expenseRatio = effectiveGrossIncome > 0 ? (totalOpex / effectiveGrossIncome) * 100 : 0;
  const noi = effectiveGrossIncome - totalOpex;

  // ----- Investment Metrics -----
  const propertyValue = m.exitCapRate > 0 ? noi / (m.exitCapRate / 100) : 0;
  const capRate = propertyValue > 0 ? (noi / propertyValue) * 100 : 0;
  const ltv = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;
  const dscr = annualDebtService > 0 ? noi / annualDebtService : 0;
  const annualCashFlow = noi - annualDebtService;
  const monthlyCashFlow = annualCashFlow / 12;
  const cashOnCash = equity > 0 ? (annualCashFlow / equity) * 100 : 0;
  const breakEvenOcc = grossAnnualIncome > 0
    ? ((totalOpex + annualDebtService) / grossAnnualIncome) * 100
    : 0;
  const pricePerDoor = m.unitCount > 0 ? propertyValue / m.unitCount : 0;
  const pricePerSqft = totalSqft > 0 ? propertyValue / totalSqft : 0;
  const paybackYears = annualCashFlow > 0 ? equity / annualCashFlow : Infinity;

  // ----- Multi-year projection -----
  const projections = [];
  let curNoi = noi;
  let curRent = grossAnnualIncome;
  let curOpex = totalOpex;
  for (let yr = 1; yr <= 20; yr++) {
    curRent = curRent * (1 + m.rentGrowthPct / 100);
    curOpex = curOpex * (1 + m.scenarioInflation / 100);
    const yrEgi = curRent * (1 - adjVacancy / 100);
    const yrNoi = yrEgi - curOpex;
    const yrCf = yrNoi - annualDebtService;
    const yrValue = m.exitCapRate > 0 ? yrNoi / (m.exitCapRate / 100) : 0;
    projections.push({
      year: yr,
      egi: yrEgi,
      opex: curOpex,
      noi: yrNoi,
      debtService: annualDebtService,
      cashFlow: yrCf,
      cumCashFlow: (projections[yr - 2]?.cumCashFlow || 0) + yrCf,
      value: yrValue,
    });
    curNoi = yrNoi;
  }

  // ----- Exit at hold year -----
  const exitYear = Math.min(m.holdYears, 20);
  const exitProjection = projections[exitYear - 1];
  const exitValue = exitProjection?.value || propertyValue;

  // Approximate remaining loan balance at exit (amortization)
  let remBalance = loanAmount;
  const monthsToExit = exitYear * 12;
  for (let i = 0; i < monthsToExit; i++) {
    const interest = remBalance * monthlyRate;
    const principal = monthlyDebtService - interest;
    remBalance = Math.max(0, remBalance - principal);
  }
  const saleProceeds = exitValue - remBalance;
  const cumCf = exitProjection?.cumCashFlow || 0;
  const totalReturn = cumCf + saleProceeds;
  const profit = totalReturn - equity;
  const roi = equity > 0 ? (profit / equity) * 100 : 0;
  const equityMultiple = equity > 0 ? totalReturn / equity : 0;

  // IRR (Newton's method on cash flows)
  const cashFlows = [-equity];
  for (let yr = 1; yr <= exitYear; yr++) {
    const cf = projections[yr - 1].cashFlow + (yr === exitYear ? saleProceeds : 0);
    cashFlows.push(cf);
  }
  const irr = computeIRR(cashFlows);

  // Amortization schedule (yearly summary)
  const amortSchedule = [];
  let bal = loanAmount;
  for (let yr = 1; yr <= Math.min(m.amortYears, 30); yr++) {
    let yrInterest = 0, yrPrincipal = 0;
    for (let mo = 0; mo < 12; mo++) {
      const interest = bal * monthlyRate;
      const principal = monthlyDebtService - interest;
      yrInterest += interest;
      yrPrincipal += principal;
      bal = Math.max(0, bal - principal);
    }
    amortSchedule.push({ year: yr, interest: yrInterest, principal: yrPrincipal, balance: bal });
  }

  return {
    // acquisition
    totalAcquisition, costPerAcre, acqPerUnit,
    // construction
    totalSqft, hardCosts, softTotal, contingency, totalDevCost, totalProjectCost,
    devPerUnit, devPerSqft,
    // financing
    equity, loanAmount, monthlyDebtService, annualDebtService, ltv, dscr,
    // income
    grossMonthlyRent, otherMonthly, grossMonthlyIncome, grossAnnualIncome, effectiveGrossIncome,
    mr1, mr2, mr3,
    // opex
    mgmtFee, totalOpex, expenseRatio, noi,
    // investment
    propertyValue, capRate, annualCashFlow, monthlyCashFlow, cashOnCash,
    breakEvenOcc, pricePerDoor, pricePerSqft, paybackYears,
    exitValue, saleProceeds, profit, roi, equityMultiple, irr, remBalance,
    // projections
    projections, amortSchedule,
    // pass-through
    adjVacancy,
  };
}

function computeIRR(cashFlows, guess = 0.1) {
  const npv = (rate) => cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);
  let r = guess;
  for (let i = 0; i < 100; i++) {
    const f = npv(r);
    const df = cashFlows.reduce((acc, cf, t) => acc - (t * cf) / Math.pow(1 + r, t + 1), 0);
    if (Math.abs(df) < 1e-10) break;
    const newR = r - f / df;
    if (Math.abs(newR - r) < 1e-7) { r = newR; break; }
    r = newR;
  }
  return isFinite(r) ? r * 100 : 0;
}

// ============================================================
// AI-style deal analysis (rule-based heuristics)
// ============================================================
function analyzeDeal(m, c) {
  const flags = [];
  const positives = [];
  let score = 50;

  if (c.dscr >= 1.35) { positives.push(`Strong DSCR of ${c.dscr.toFixed(2)} — comfortable debt coverage`); score += 12; }
  else if (c.dscr >= 1.20) { positives.push(`DSCR of ${c.dscr.toFixed(2)} meets lender thresholds`); score += 5; }
  else { flags.push(`DSCR of ${c.dscr.toFixed(2)} is below the 1.25 lender minimum`); score -= 18; }

  if (c.cashOnCash >= 10) { positives.push(`Cash-on-cash of ${c.cashOnCash.toFixed(1)}% is investor-grade`); score += 12; }
  else if (c.cashOnCash >= 6) { positives.push(`Cash-on-cash of ${c.cashOnCash.toFixed(1)}% is acceptable`); score += 4; }
  else { flags.push(`Cash-on-cash of ${c.cashOnCash.toFixed(1)}% is thin for the risk profile`); score -= 10; }

  if (c.irr >= 15) { positives.push(`Projected IRR of ${c.irr.toFixed(1)}% exceeds typical hurdle rates`); score += 14; }
  else if (c.irr >= 10) { positives.push(`IRR of ${c.irr.toFixed(1)}% is in line with stabilized affordable assets`); score += 6; }
  else { flags.push(`IRR of ${c.irr.toFixed(1)}% may not justify development risk`); score -= 12; }

  if (c.expenseRatio > 55) flags.push(`Expense ratio of ${c.expenseRatio.toFixed(0)}% is high — review opex assumptions`);
  else if (c.expenseRatio < 35) flags.push(`Expense ratio of ${c.expenseRatio.toFixed(0)}% looks optimistic — stress test it`);
  else positives.push(`Expense ratio of ${c.expenseRatio.toFixed(0)}% is reasonable for the asset class`);

  if (c.ltv > 80) { flags.push(`LTV of ${c.ltv.toFixed(0)}% is aggressive`); score -= 6; }
  if (c.breakEvenOcc > 90) { flags.push(`Break-even occupancy of ${c.breakEvenOcc.toFixed(0)}% leaves little margin`); score -= 8; }
  else if (c.breakEvenOcc < 75) { positives.push(`Break-even occupancy of ${c.breakEvenOcc.toFixed(0)}% provides healthy cushion`); score += 6; }

  if (c.devPerUnit > 250000) flags.push(`Dev cost per unit of $${(c.devPerUnit/1000).toFixed(0)}k is above market — re-bid GC scope`);

  score = Math.max(0, Math.min(100, score));

  let recommendation, recoLevel;
  if (score >= 75) { recommendation = 'STRONG BUY — proceed to LOI and lender term sheets'; recoLevel = 'strong'; }
  else if (score >= 60) { recommendation = 'CONDITIONAL — viable with tightened underwriting'; recoLevel = 'medium'; }
  else if (score >= 45) { recommendation = 'CAUTION — material gaps; renegotiate basis or pass'; recoLevel = 'caution'; }
  else { recommendation = 'PASS — economics do not support the risk profile'; recoLevel = 'pass'; }

  return { score, flags, positives, recommendation, recoLevel };
}

// ============================================================
// FORMATTERS
// ============================================================
const fmt$ = (n, decimals = 0) =>
  isFinite(n) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(n) : '—';
const fmtN = (n, d = 0) => isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n) : '—';
const fmtPct = (n, d = 1) => isFinite(n) ? `${n.toFixed(d)}%` : '—';

// ============================================================
// REUSABLE INPUTS
// ============================================================
const NumInput = ({ label, value, onChange, prefix, suffix, step = 1, sub }) => (
  <label className="block group">
    <div className="flex justify-between items-baseline mb-1.5">
      <span className="text-[11px] uppercase tracking-[0.12em] text-[#8b94a8] font-medium">{label}</span>
      {sub && <span className="text-[10px] text-[#5d6478] font-mono">{sub}</span>}
    </div>
    <div className="relative">
      {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5d6478] text-sm pointer-events-none">{prefix}</span>}
      <input
        type="number"
        value={value}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className={`w-full bg-[#0a0d14] border border-[#222a3a] hover:border-[#2e394f] focus:border-[#d4a574] focus:outline-none rounded-md px-3 py-2 text-sm text-[#e8ecf3] font-mono transition-colors ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-9' : ''}`}
      />
      {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5d6478] text-xs pointer-events-none">{suffix}</span>}
    </div>
  </label>
);

const TextInput = ({ label, value, onChange }) => (
  <label className="block">
    <div className="text-[11px] uppercase tracking-[0.12em] text-[#8b94a8] font-medium mb-1.5">{label}</div>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-[#0a0d14] border border-[#222a3a] hover:border-[#2e394f] focus:border-[#d4a574] focus:outline-none rounded-md px-3 py-2 text-sm text-[#e8ecf3] transition-colors"
    />
  </label>
);

const Slider = ({ label, value, min, max, step, onChange, suffix = '%' }) => (
  <div>
    <div className="flex justify-between items-baseline mb-2">
      <span className="text-[11px] uppercase tracking-[0.12em] text-[#8b94a8] font-medium">{label}</span>
      <span className="text-sm font-mono text-[#d4a574]">{value > 0 ? '+' : ''}{value}{suffix}</span>
    </div>
    <input
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full accent-[#d4a574]"
    />
    <div className="flex justify-between text-[10px] text-[#5d6478] mt-1 font-mono">
      <span>{min}{suffix}</span><span>{max}{suffix}</span>
    </div>
  </div>
);

// ============================================================
// METRIC CARDS
// ============================================================
const Metric = ({ label, value, sub, trend, accent, large }) => (
  <div className={`bg-[#11151f] border border-[#222a3a] rounded-lg p-4 ${large ? 'col-span-2' : ''}`}>
    <div className="text-[10px] uppercase tracking-[0.14em] text-[#8b94a8] font-medium mb-2">{label}</div>
    <div className={`font-serif ${large ? 'text-3xl' : 'text-2xl'} ${accent || 'text-[#e8ecf3]'} tabular-nums`}>{value}</div>
    {sub && <div className="text-xs text-[#5d6478] mt-1 font-mono">{sub}</div>}
    {trend !== undefined && (
      <div className={`text-xs mt-2 flex items-center gap-1 ${trend >= 0 ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}`}>
        {trend >= 0 ? <ArrowUpRight size={12}/> : <ArrowDownRight size={12}/>}
        {fmtPct(Math.abs(trend))} vs benchmark
      </div>
    )}
  </div>
);

const KPI = ({ label, value, sub, accent }) => (
  <div className="border-l-2 border-[#222a3a] pl-3 py-1">
    <div className="text-[10px] uppercase tracking-[0.14em] text-[#5d6478]">{label}</div>
    <div className={`font-serif text-lg ${accent || 'text-[#e8ecf3]'} tabular-nums`}>{value}</div>
    {sub && <div className="text-[10px] text-[#5d6478] font-mono">{sub}</div>}
  </div>
);

// ============================================================
// SECTION SHELL
// ============================================================
const Section = ({ title, eyebrow, icon: Icon, children, right }) => (
  <div className="bg-[#11151f] border border-[#222a3a] rounded-xl overflow-hidden">
    <div className="flex items-center justify-between px-5 py-4 border-b border-[#222a3a] bg-gradient-to-r from-[#11151f] to-[#161b27]">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="w-8 h-8 rounded-md bg-[#0a0d14] border border-[#2e394f] flex items-center justify-center text-[#d4a574]">
            <Icon size={15} strokeWidth={1.5}/>
          </div>
        )}
        <div>
          {eyebrow && <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d6478]">{eyebrow}</div>}
          <div className="font-serif text-lg text-[#e8ecf3]">{title}</div>
        </div>
      </div>
      {right}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

// ============================================================
// TAB BAR
// ============================================================
const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'project', label: 'Project', icon: Building2 },
  { id: 'acquisition', label: 'Acquisition', icon: MapPin },
  { id: 'construction', label: 'Construction', icon: Hammer },
  { id: 'financing', label: 'Financing', icon: Banknote },
  { id: 'income', label: 'Income', icon: DollarSign },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'analysis', label: 'Analysis', icon: TrendingUp },
  { id: 'scenarios', label: 'Scenarios', icon: Layers },
  { id: 'projections', label: 'Projections', icon: LineIcon },
  { id: 'report', label: 'Report', icon: FileBarChart },
];

// ============================================================
// CHART THEME
// ============================================================
const chartAxisStyle = { fill: PALETTE.inkDim, fontSize: 10, fontFamily: 'ui-monospace, monospace' };
const ChartTooltip = ({ active, payload, label, valueFormatter = fmt$ }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-[#0a0d14] border border-[#2e394f] rounded-md px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <div className="text-[#8b94a8] mb-1 font-mono">Year {label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 font-mono">
          <span className="w-2 h-2 rounded-sm" style={{ background: p.color }}/>
          <span className="text-[#8b94a8]">{p.name}:</span>
          <span className="text-[#e8ecf3]">{valueFormatter(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

// ============================================================
// MAIN APP
// ============================================================
export default function App() {
  const [scenarios, setScenarios] = useState([
    { id: 1, name: 'Base Case', model: defaultModel() }
  ]);
  const [activeId, setActiveId] = useState(1);
  const [tab, setTab] = useState('overview');
  const [compareIds, setCompareIds] = useState([1]);

  const active = scenarios.find(s => s.id === activeId) || scenarios[0];
  const m = active.model;
  const c = useMemo(() => compute(m), [m]);
  const analysis = useMemo(() => analyzeDeal(m, c), [m, c]);

  const updateModel = (patch) => {
    setScenarios(prev => prev.map(s =>
      s.id === activeId ? { ...s, model: { ...s.model, ...patch } } : s
    ));
  };

  const addScenario = () => {
    const id = Date.now();
    const name = `Scenario ${scenarios.length + 1}`;
    setScenarios(prev => [...prev, { id, name, model: { ...m } }]);
    setActiveId(id);
  };

  const deleteScenario = (id) => {
    if (scenarios.length <= 1) return;
    setScenarios(prev => prev.filter(s => s.id !== id));
    if (activeId === id) setActiveId(scenarios[0].id);
  };

  const renameScenario = (id, name) => {
    setScenarios(prev => prev.map(s => s.id === id ? { ...s, name } : s));
  };

  const handlePrint = () => window.print();

  // ----- TAB CONTENT -----
  const renderTab = () => {
    switch (tab) {
      case 'overview': return <OverviewTab m={m} c={c} analysis={analysis} updateModel={updateModel} />;
      case 'project': return <ProjectTab m={m} c={c} updateModel={updateModel} />;
      case 'acquisition': return <AcquisitionTab m={m} c={c} updateModel={updateModel} />;
      case 'construction': return <ConstructionTab m={m} c={c} updateModel={updateModel} />;
      case 'financing': return <FinancingTab m={m} c={c} updateModel={updateModel} />;
      case 'income': return <IncomeTab m={m} c={c} updateModel={updateModel} />;
      case 'expenses': return <ExpensesTab m={m} c={c} updateModel={updateModel} />;
      case 'analysis': return <AnalysisTab m={m} c={c} analysis={analysis} updateModel={updateModel} />;
      case 'scenarios': return <ScenariosTab m={m} c={c} updateModel={updateModel} scenarios={scenarios} compareIds={compareIds} setCompareIds={setCompareIds} />;
      case 'projections': return <ProjectionsTab m={m} c={c} />;
      case 'report': return <ReportTab m={m} c={c} analysis={analysis} />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0d14] text-[#e8ecf3]" style={{ fontFamily: '"Söhne", "Inter", system-ui, sans-serif' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@300;400;500;600;700&display=swap');
        body { font-family: 'Manrope', sans-serif; }
        .font-serif { font-family: 'Fraunces', Georgia, serif; font-feature-settings: 'ss01'; letter-spacing: -0.01em; }
        .font-mono, input[type=number] { font-family: 'JetBrains Mono', ui-monospace, monospace; }
        input[type=range]::-webkit-slider-thumb { background: #d4a574; }
        input[type=number]::-webkit-outer-spin-button, input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
        @media print { .no-print { display: none !important; } body { background: white !important; color: black !important; } }
        .scroll-thin::-webkit-scrollbar { height: 6px; }
        .scroll-thin::-webkit-scrollbar-thumb { background: #2e394f; border-radius: 3px; }
      `}</style>

      {/* ============== HEADER ============== */}
      <header className="border-b border-[#222a3a] bg-[#0a0d14] sticky top-0 z-20 no-print">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#d4a574] to-[#a07a4f] flex items-center justify-center">
              <Building2 size={18} className="text-[#0a0d14]" strokeWidth={2}/>
            </div>
            <div>
              <div className="font-serif text-xl text-[#e8ecf3] leading-none">Cornerstone</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#5d6478] mt-1">Affordable Housing Underwriting</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={addScenario} className="flex items-center gap-2 px-3 py-2 text-xs uppercase tracking-wider border border-[#2e394f] hover:border-[#d4a574] hover:text-[#d4a574] rounded-md transition-colors">
              <Plus size={13}/> New Scenario
            </button>
            <button className="flex items-center gap-2 px-3 py-2 text-xs uppercase tracking-wider border border-[#2e394f] hover:border-[#d4a574] hover:text-[#d4a574] rounded-md transition-colors">
              <Save size={13}/> Save
            </button>
            <button onClick={handlePrint} className="flex items-center gap-2 px-3 py-2 text-xs uppercase tracking-wider bg-[#d4a574] text-[#0a0d14] hover:bg-[#e8b88a] rounded-md transition-colors font-medium">
              <Printer size={13}/> Export Report
            </button>
          </div>
        </div>

        {/* SCENARIO BAR */}
        <div className="border-t border-[#222a3a] bg-[#0a0d14]">
          <div className="max-w-[1600px] mx-auto px-6 py-2 flex items-center gap-2 overflow-x-auto scroll-thin">
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#5d6478] mr-2 whitespace-nowrap">Scenarios →</span>
            {scenarios.map(s => (
              <div key={s.id} className={`group flex items-center gap-2 px-3 py-1.5 rounded-md border whitespace-nowrap text-xs transition-colors ${
                s.id === activeId ? 'bg-[#161b27] border-[#d4a574] text-[#e8b88a]' : 'border-[#222a3a] text-[#8b94a8] hover:border-[#2e394f]'
              }`}>
                <button onClick={() => setActiveId(s.id)} className="flex items-center gap-2">
                  {s.id === activeId && <span className="w-1.5 h-1.5 rounded-full bg-[#d4a574]"/>}
                  {s.name}
                </button>
                {scenarios.length > 1 && (
                  <button onClick={() => deleteScenario(s.id)} className="opacity-0 group-hover:opacity-100 text-[#5d6478] hover:text-[#d96f6f]">
                    <Trash2 size={11}/>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* TAB BAR */}
        <div className="border-t border-[#222a3a]">
          <div className="max-w-[1600px] mx-auto px-6 flex items-center gap-1 overflow-x-auto scroll-thin">
            {TABS.map(t => {
              const Icon = t.icon;
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs uppercase tracking-[0.12em] border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-[#d4a574] text-[#e8b88a]'
                      : 'border-transparent text-[#8b94a8] hover:text-[#e8ecf3]'
                  }`}
                >
                  <Icon size={13} strokeWidth={1.5}/>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ============== BODY ============== */}
      <main className="max-w-[1600px] mx-auto px-6 py-6">
        <ProjectHero m={m} c={c} analysis={analysis} updateModel={updateModel}/>
        <div className="mt-6">{renderTab()}</div>
      </main>

      <footer className="border-t border-[#222a3a] mt-12 py-6 text-center text-[10px] uppercase tracking-[0.2em] text-[#5d6478] no-print">
        Cornerstone Underwriting · Section 8 & Affordable Housing Modeling · v1.0
      </footer>
    </div>
  );
}

// ============================================================
// PROJECT HERO BANNER
// ============================================================
function ProjectHero({ m, c, analysis, updateModel }) {
  const scoreColor = analysis.score >= 75 ? PALETTE.green : analysis.score >= 60 ? PALETTE.gold : analysis.score >= 45 ? PALETTE.amber : PALETTE.red;
  return (
    <div className="bg-gradient-to-br from-[#11151f] via-[#161b27] to-[#11151f] border border-[#222a3a] rounded-xl p-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[400px] h-full opacity-[0.04] pointer-events-none"
           style={{ backgroundImage: `radial-gradient(circle at 70% 30%, ${PALETTE.gold} 0%, transparent 60%)` }}/>
      <div className="grid grid-cols-12 gap-6 items-center relative">
        <div className="col-span-12 lg:col-span-5">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#d4a574] mb-2">Active Project</div>
          <input
            value={m.projectName}
            onChange={(e) => updateModel({ projectName: e.target.value })}
            className="font-serif text-3xl lg:text-4xl bg-transparent text-[#e8ecf3] w-full border-none focus:outline-none focus:border-b focus:border-[#d4a574] pb-1"
          />
          <div className="flex items-center gap-2 mt-2 text-sm text-[#8b94a8]">
            <MapPin size={13}/>
            <input
              value={m.location}
              onChange={(e) => updateModel({ location: e.target.value })}
              className="bg-transparent border-none focus:outline-none text-[#8b94a8] focus:text-[#e8ecf3] w-full"
            />
          </div>
          <div className="flex items-center gap-4 mt-4 text-xs font-mono">
            <span className="text-[#5d6478]"><span className="text-[#e8ecf3]">{m.unitCount}</span> units</span>
            <span className="text-[#5d6478]">·</span>
            <span className="text-[#5d6478]"><span className="text-[#e8ecf3]">{m.buildingCount}</span> bldgs</span>
            <span className="text-[#5d6478]">·</span>
            <span className="text-[#5d6478]"><span className="text-[#e8ecf3]">{fmtN(c.totalSqft)}</span> sf</span>
            <span className="text-[#5d6478]">·</span>
            <span className="text-[#5d6478]"><span className="text-[#e8ecf3]">{m.acreage}</span> ac</span>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 grid grid-cols-3 gap-4">
          <KPI label="Total Cost" value={fmt$(c.totalProjectCost / 1_000_000, 2) + 'M'} accent="text-[#e8b88a]"/>
          <KPI label="NOI Y1" value={fmt$(c.noi / 1000, 0) + 'K'} accent="text-[#e8ecf3]"/>
          <KPI label="DSCR" value={c.dscr.toFixed(2)} accent={c.dscr >= 1.25 ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}/>
          <KPI label="Cash/Cash" value={fmtPct(c.cashOnCash)} accent={c.cashOnCash >= 8 ? 'text-[#5fb88a]' : 'text-[#e8ecf3]'}/>
          <KPI label="IRR" value={fmtPct(c.irr)} accent={c.irr >= 12 ? 'text-[#5fb88a]' : 'text-[#e8ecf3]'}/>
          <KPI label="Equity Mult" value={c.equityMultiple.toFixed(2) + 'x'} accent="text-[#e8ecf3]"/>
        </div>

        <div className="col-span-12 lg:col-span-3 flex items-center gap-4">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90">
              <circle cx="48" cy="48" r="38" stroke="#222a3a" strokeWidth="6" fill="none"/>
              <circle cx="48" cy="48" r="38" stroke={scoreColor} strokeWidth="6" fill="none"
                strokeDasharray={`${2 * Math.PI * 38 * analysis.score / 100} ${2 * Math.PI * 38}`}
                strokeLinecap="round"/>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="font-serif text-2xl" style={{ color: scoreColor }}>{analysis.score}</div>
              <div className="text-[8px] uppercase tracking-widest text-[#5d6478]">Score</div>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d6478] mb-1">Recommendation</div>
            <div className="font-serif text-sm" style={{ color: scoreColor }}>{analysis.recommendation}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// OVERVIEW TAB
// ============================================================
function OverviewTab({ m, c, analysis }) {
  const sourcesUsesData = [
    { name: 'Land', value: c.totalAcquisition },
    { name: 'Hard Costs', value: c.hardCosts },
    { name: 'Soft Costs', value: c.softTotal },
    { name: 'Contingency', value: c.contingency },
    { name: 'CapEx Reserve', value: m.capexReserve },
  ];
  const incomeData = [
    { name: '1BR Rent', value: c.mr1 * m.units1BR * 12 },
    { name: '2BR Rent', value: c.mr2 * m.units2BR * 12 },
    { name: '3BR Rent', value: c.mr3 * m.units3BR * 12 },
    { name: 'Other Income', value: c.otherMonthly * 12 },
  ];

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Metric label="Total Project Cost" value={fmt$(c.totalProjectCost)} sub={`${fmt$(c.totalProjectCost/m.unitCount)} / door`} accent="text-[#e8b88a]"/>
        <Metric label="Stabilized NOI" value={fmt$(c.noi)} sub={`${fmtPct(c.expenseRatio)} expense ratio`}/>
        <Metric label="Property Value" value={fmt$(c.propertyValue)} sub={`@ ${m.exitCapRate}% cap rate`} accent="text-[#5fb88a]"/>
        <Metric label="Profit on Exit" value={fmt$(c.profit)} sub={`${fmtPct(c.roi)} ROI`} accent={c.profit > 0 ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}/>
      </div>

      <div className="col-span-12 lg:col-span-7">
        <Section title="10-Year Cash Flow Projection" eyebrow="Multi-Year View" icon={LineIcon}>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={c.projections.slice(0, 10)}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
              <XAxis dataKey="year" tick={chartAxisStyle} stroke={PALETTE.border}/>
              <YAxis tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`}/>
              <Tooltip content={<ChartTooltip/>}/>
              <Legend wrapperStyle={{ fontSize: 11, color: PALETTE.inkMute }}/>
              <Bar dataKey="noi" name="NOI" fill={PALETTE.gold} opacity={0.85}/>
              <Bar dataKey="debtService" name="Debt Service" fill={PALETTE.red} opacity={0.7}/>
              <Line type="monotone" dataKey="cashFlow" name="Cash Flow" stroke={PALETTE.green} strokeWidth={2} dot={{ fill: PALETTE.green, r: 3 }}/>
            </ComposedChart>
          </ResponsiveContainer>
        </Section>
      </div>

      <div className="col-span-12 lg:col-span-5">
        <Section title="Sources & Uses" eyebrow="Capital Stack" icon={PieIcon}>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={sourcesUsesData} dataKey="value" cx="50%" cy="50%" outerRadius={100} innerRadius={60} paddingAngle={2}>
                {sourcesUsesData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]}/>)}
              </Pie>
              <Tooltip content={<ChartTooltip/>}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {sourcesUsesData.map((d, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-2 h-2 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}/>
                <span className="text-[#8b94a8]">{d.name}</span>
                <span className="text-[#e8ecf3] ml-auto font-mono">{fmt$(d.value/1000,0)}K</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="col-span-12 lg:col-span-6">
        <Section title="Deal Health Scoring" eyebrow="AI Analysis" icon={Sparkles}>
          <div className="space-y-3">
            {analysis.positives.map((p, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <CheckCircle2 size={14} className="text-[#5fb88a] mt-0.5 shrink-0"/>
                <span className="text-[#e8ecf3]">{p}</span>
              </div>
            ))}
            {analysis.flags.map((f, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <AlertTriangle size={14} className="text-[#e0a951] mt-0.5 shrink-0"/>
                <span className="text-[#8b94a8]">{f}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="col-span-12 lg:col-span-6">
        <Section title="Income Composition" eyebrow="Annual Revenue Mix" icon={DollarSign}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={incomeData} layout="vertical" margin={{ left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
              <XAxis type="number" tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`}/>
              <YAxis dataKey="name" type="category" tick={chartAxisStyle} stroke={PALETTE.border}/>
              <Tooltip content={<ChartTooltip/>}/>
              <Bar dataKey="value" fill={PALETTE.gold} radius={[0, 4, 4, 0]}/>
            </BarChart>
          </ResponsiveContainer>
        </Section>
      </div>
    </div>
  );
}

// ============================================================
// PROJECT TAB
// ============================================================
function ProjectTab({ m, c, updateModel }) {
  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Project Identity" eyebrow="Basic Information" icon={Building2}>
          <div className="grid grid-cols-2 gap-4">
            <TextInput label="Project Name" value={m.projectName} onChange={(v) => updateModel({ projectName: v })}/>
            <TextInput label="Location" value={m.location} onChange={(v) => updateModel({ location: v })}/>
            <NumInput label="Total Acreage" value={m.acreage} onChange={(v) => updateModel({ acreage: v })} suffix="ac" step={0.1}/>
            <NumInput label="Number of Buildings" value={m.buildingCount} onChange={(v) => updateModel({ buildingCount: v })}/>
            <NumInput label="Total Units" value={m.unitCount} onChange={(v) => updateModel({ unitCount: v })}/>
            <NumInput label="Avg Sqft / Unit" value={m.avgSqft} onChange={(v) => updateModel({ avgSqft: v })} suffix="sf"/>
          </div>
        </Section>

        <div className="mt-6">
          <Section title="Unit Mix" eyebrow="Bedroom Configuration" icon={Home}>
            <div className="grid grid-cols-3 gap-4">
              <NumInput label="1-Bedroom Units" value={m.units1BR} onChange={(v) => updateModel({ units1BR: v })}/>
              <NumInput label="2-Bedroom Units" value={m.units2BR} onChange={(v) => updateModel({ units2BR: v })}/>
              <NumInput label="3-Bedroom Units" value={m.units3BR} onChange={(v) => updateModel({ units3BR: v })}/>
            </div>
            <div className="mt-6">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={[
                  { type: '1BR', units: m.units1BR },
                  { type: '2BR', units: m.units2BR },
                  { type: '3BR', units: m.units3BR },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
                  <XAxis dataKey="type" tick={chartAxisStyle} stroke={PALETTE.border}/>
                  <YAxis tick={chartAxisStyle} stroke={PALETTE.border}/>
                  <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v} units`}/>}/>
                  <Bar dataKey="units" fill={PALETTE.gold} radius={[4, 4, 0, 0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Total Rentable Sqft" value={fmtN(c.totalSqft)} sub="square feet" large/>
        <Metric label="Density" value={`${(m.unitCount / Math.max(m.acreage, 0.01)).toFixed(1)}`} sub="units per acre"/>
        <Metric label="Avg Bldg Size" value={`${Math.round(m.unitCount / Math.max(m.buildingCount, 1))}`} sub="units per building"/>
        <Metric label="Unit Mix Check" value={m.units1BR + m.units2BR + m.units3BR === m.unitCount ? '✓ Balanced' : '⚠ Mismatch'}
          accent={m.units1BR + m.units2BR + m.units3BR === m.unitCount ? 'text-[#5fb88a]' : 'text-[#e0a951]'}
          sub={`${m.units1BR + m.units2BR + m.units3BR} / ${m.unitCount}`}/>
      </div>
    </div>
  );
}

// ============================================================
// ACQUISITION TAB
// ============================================================
function AcquisitionTab({ m, c, updateModel }) {
  const lineItems = [
    ['Land Cost', m.landCost, 'landCost'],
    ['Earnest Money', m.earnestMoney, 'earnestMoney'],
    ['Closing Costs', m.closingCosts, 'closingCosts'],
    ['Legal Fees', m.legalFees, 'legalFees'],
    ['Survey', m.surveyCosts, 'surveyCosts'],
    ['Environmental', m.envInspection, 'envInspection'],
    ['Rezoning / Permits', m.rezoningPermits, 'rezoningPermits'],
    ['Demolition / Site Clearing', m.demoSiteClear, 'demoSiteClear'],
    ['Utility Connections', m.utilityConnection, 'utilityConnection'],
  ];

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Land Acquisition & Pre-Development" eyebrow="Closing Costs" icon={MapPin}>
          <div className="grid grid-cols-2 gap-4">
            {lineItems.map(([label, value, key]) => (
              <NumInput key={key} label={label} value={value} prefix="$" onChange={(v) => updateModel({ [key]: v })}/>
            ))}
          </div>
        </Section>
      </div>
      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Total Acquisition" value={fmt$(c.totalAcquisition)} accent="text-[#e8b88a]" large/>
        <Metric label="Cost / Acre" value={fmt$(c.costPerAcre)}/>
        <Metric label="Cost / Unit" value={fmt$(c.acqPerUnit)}/>
        <Section title="Composition" icon={PieIcon} eyebrow="By Line Item">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={lineItems.map(([name, value]) => ({ name, value }))}
                   dataKey="value" outerRadius={90} innerRadius={50} paddingAngle={1}>
                {lineItems.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]}/>)}
              </Pie>
              <Tooltip content={<ChartTooltip/>}/>
            </PieChart>
          </ResponsiveContainer>
        </Section>
      </div>
    </div>
  );
}

// ============================================================
// CONSTRUCTION TAB
// ============================================================
function ConstructionTab({ m, c, updateModel }) {
  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Hard Costs" eyebrow="Direct Construction" icon={Hammer}>
          <div className="grid grid-cols-2 gap-4">
            <NumInput label="Cost per Sqft" value={m.costPerSqft} prefix="$" onChange={(v) => updateModel({ costPerSqft: v })}/>
            <NumInput label="GC Cost" value={m.gcCost} prefix="$" onChange={(v) => updateModel({ gcCost: v })}/>
            <NumInput label="Material Costs" value={m.materialCosts} prefix="$" onChange={(v) => updateModel({ materialCosts: v })}/>
            <NumInput label="Labor Costs" value={m.laborCosts} prefix="$" onChange={(v) => updateModel({ laborCosts: v })}/>
            <NumInput label="Infrastructure / Site Work" value={m.infrastructure} prefix="$" onChange={(v) => updateModel({ infrastructure: v })}/>
            <NumInput label="Parking Lot" value={m.parkingLot} prefix="$" onChange={(v) => updateModel({ parkingLot: v })}/>
            <NumInput label="Landscaping" value={m.landscaping} prefix="$" onChange={(v) => updateModel({ landscaping: v })}/>
          </div>
        </Section>

        <div className="mt-6">
          <Section title="Soft Costs & Contingency" eyebrow="Professional Services" icon={Briefcase}>
            <div className="grid grid-cols-2 gap-4">
              <NumInput label="Architect Fees" value={m.architectFees} prefix="$" onChange={(v) => updateModel({ architectFees: v })}/>
              <NumInput label="Engineering Fees" value={m.engineeringFees} prefix="$" onChange={(v) => updateModel({ engineeringFees: v })}/>
              <NumInput label="Other Soft Costs" value={m.softCosts} prefix="$" onChange={(v) => updateModel({ softCosts: v })}/>
              <NumInput label="Contingency %" value={m.contingencyPct} suffix="%" step={0.5} onChange={(v) => updateModel({ contingencyPct: v })}/>
              <NumInput label="CapEx Reserve" value={m.capexReserve} prefix="$" onChange={(v) => updateModel({ capexReserve: v })}/>
            </div>
          </Section>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Total Hard Costs" value={fmt$(c.hardCosts)} sub="construction"/>
        <Metric label="Total Soft Costs" value={fmt$(c.softTotal)} sub="professional fees"/>
        <Metric label="Contingency" value={fmt$(c.contingency)} sub={`${m.contingencyPct}% buffer`}/>
        <Metric label="Total Dev Cost" value={fmt$(c.totalDevCost)} accent="text-[#e8b88a]" large/>
        <Metric label="Dev / Unit" value={fmt$(c.devPerUnit)}/>
        <Metric label="Dev / Sqft" value={fmt$(c.devPerSqft, 2)}/>
      </div>
    </div>
  );
}

// ============================================================
// FINANCING TAB
// ============================================================
function FinancingTab({ m, c, updateModel }) {
  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Capital Structure" eyebrow="Debt & Equity" icon={Banknote}>
          <div className="grid grid-cols-2 gap-4">
            <NumInput label="Down Payment %" value={m.downPaymentPct} suffix="%" step={0.5} onChange={(v) => updateModel({ downPaymentPct: v })}/>
            <NumInput label="Permanent Loan Rate" value={m.permanentRate} suffix="%" step={0.05} onChange={(v) => updateModel({ permanentRate: v })}/>
            <NumInput label="Construction Loan Rate" value={m.constructionRate} suffix="%" step={0.05} onChange={(v) => updateModel({ constructionRate: v })}/>
            <NumInput label="Loan Term (years)" value={m.loanTermYears} onChange={(v) => updateModel({ loanTermYears: v })}/>
            <NumInput label="Amortization (years)" value={m.amortYears} onChange={(v) => updateModel({ amortYears: v })}/>
            <NumInput label="Target DSCR" value={m.dscrTarget} step={0.05} onChange={(v) => updateModel({ dscrTarget: v })}/>
            <NumInput label="Refinance Year" value={m.refiYear} onChange={(v) => updateModel({ refiYear: v })}/>
            <NumInput label="Refi LTV %" value={m.refiLTV} suffix="%" onChange={(v) => updateModel({ refiLTV: v })}/>
          </div>
        </Section>

        <div className="mt-6">
          <Section title="Amortization Schedule" eyebrow="Annual Breakdown" icon={LineIcon}>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={c.amortSchedule.slice(0, 30)}>
                <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
                <XAxis dataKey="year" tick={chartAxisStyle} stroke={PALETTE.border}/>
                <YAxis tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`}/>
                <Tooltip content={<ChartTooltip/>}/>
                <Legend wrapperStyle={{ fontSize: 11, color: PALETTE.inkMute }}/>
                <Area type="monotone" dataKey="interest" name="Interest" stackId="1" stroke={PALETTE.red} fill={PALETTE.red} fillOpacity={0.4}/>
                <Area type="monotone" dataKey="principal" name="Principal" stackId="1" stroke={PALETTE.gold} fill={PALETTE.gold} fillOpacity={0.6}/>
              </AreaChart>
            </ResponsiveContainer>
          </Section>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Loan Amount" value={fmt$(c.loanAmount)} accent="text-[#e8b88a]" large/>
        <Metric label="Equity Required" value={fmt$(c.equity)} sub={`${m.downPaymentPct}% of project cost`}/>
        <Metric label="Monthly Debt Service" value={fmt$(c.monthlyDebtService)} sub={`${fmt$(c.annualDebtService)} annual`}/>
        <Metric label="DSCR" value={c.dscr.toFixed(2)}
          accent={c.dscr >= m.dscrTarget ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}
          sub={`Target: ${m.dscrTarget.toFixed(2)}`}/>
        <Metric label="LTV" value={fmtPct(c.ltv)}
          accent={c.ltv < 75 ? 'text-[#5fb88a]' : c.ltv < 80 ? 'text-[#e0a951]' : 'text-[#d96f6f]'}/>
      </div>
    </div>
  );
}

// ============================================================
// INCOME TAB
// ============================================================
function IncomeTab({ m, c, updateModel }) {
  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Rental Rates" eyebrow="Per-Unit Monthly" icon={DollarSign}>
          <div className="grid grid-cols-3 gap-4">
            <NumInput label="1BR Rent" value={m.rent1BR} prefix="$" onChange={(v) => updateModel({ rent1BR: v })} sub={`${m.units1BR} units`}/>
            <NumInput label="2BR Rent" value={m.rent2BR} prefix="$" onChange={(v) => updateModel({ rent2BR: v })} sub={`${m.units2BR} units`}/>
            <NumInput label="3BR Rent" value={m.rent3BR} prefix="$" onChange={(v) => updateModel({ rent3BR: v })} sub={`${m.units3BR} units`}/>
            <NumInput label="Section 8 Premium" value={m.section8Premium} suffix="%" step={0.5} onChange={(v) => updateModel({ section8Premium: v })}/>
            <NumInput label="Vacancy Rate" value={m.vacancyRate} suffix="%" step={0.5} onChange={(v) => updateModel({ vacancyRate: v })}/>
            <NumInput label="Annual Rent Growth" value={m.rentGrowthPct} suffix="%" step={0.25} onChange={(v) => updateModel({ rentGrowthPct: v })}/>
          </div>
        </Section>

        <div className="mt-6">
          <Section title="Ancillary Income" eyebrow="Other Revenue Streams" icon={Plus}>
            <div className="grid grid-cols-3 gap-4">
              <NumInput label="Parking (monthly)" value={m.parkingIncome} prefix="$" onChange={(v) => updateModel({ parkingIncome: v })}/>
              <NumInput label="Laundry (monthly)" value={m.laundryIncome} prefix="$" onChange={(v) => updateModel({ laundryIncome: v })}/>
              <NumInput label="Pet Fees (monthly)" value={m.petFees} prefix="$" onChange={(v) => updateModel({ petFees: v })}/>
              <NumInput label="Storage (monthly)" value={m.storageIncome} prefix="$" onChange={(v) => updateModel({ storageIncome: v })}/>
              <NumInput label="Vending (monthly)" value={m.vendingIncome} prefix="$" onChange={(v) => updateModel({ vendingIncome: v })}/>
            </div>
          </Section>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Gross Monthly Income" value={fmt$(c.grossMonthlyIncome)}/>
        <Metric label="Gross Annual Income" value={fmt$(c.grossAnnualIncome)} large accent="text-[#e8b88a]"/>
        <Metric label="Effective Gross Income" value={fmt$(c.effectiveGrossIncome)} sub={`after ${m.vacancyRate}% vacancy`}/>
        <Metric label="Effective Per Unit" value={fmt$(c.effectiveGrossIncome / Math.max(m.unitCount, 1))} sub="annual"/>
      </div>
    </div>
  );
}

// ============================================================
// EXPENSES TAB
// ============================================================
function ExpensesTab({ m, c, updateModel }) {
  const exData = [
    { name: 'Property Taxes', value: m.propertyTaxes },
    { name: 'Insurance', value: m.insurance },
    { name: 'Utilities', value: m.utilities },
    { name: 'Maintenance', value: m.maintenance },
    { name: 'Repairs', value: m.repairs },
    { name: 'Management', value: c.mgmtFee },
    { name: 'Security', value: m.security },
    { name: 'Landscaping', value: m.opLandscaping },
    { name: 'Admin', value: m.adminExpenses },
    { name: 'Marketing', value: m.marketing },
  ];

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-8">
        <Section title="Operating Expenses" eyebrow="Annual Costs" icon={Wallet}>
          <div className="grid grid-cols-2 gap-4">
            <NumInput label="Property Taxes" value={m.propertyTaxes} prefix="$" onChange={(v) => updateModel({ propertyTaxes: v })}/>
            <NumInput label="Insurance" value={m.insurance} prefix="$" onChange={(v) => updateModel({ insurance: v })}/>
            <NumInput label="Utilities" value={m.utilities} prefix="$" onChange={(v) => updateModel({ utilities: v })}/>
            <NumInput label="Maintenance" value={m.maintenance} prefix="$" onChange={(v) => updateModel({ maintenance: v })}/>
            <NumInput label="Repairs" value={m.repairs} prefix="$" onChange={(v) => updateModel({ repairs: v })}/>
            <NumInput label="Property Mgmt %" value={m.mgmtFeePct} suffix="%" step={0.25} onChange={(v) => updateModel({ mgmtFeePct: v })} sub={fmt$(c.mgmtFee)}/>
            <NumInput label="Security" value={m.security} prefix="$" onChange={(v) => updateModel({ security: v })}/>
            <NumInput label="Landscaping (ops)" value={m.opLandscaping} prefix="$" onChange={(v) => updateModel({ opLandscaping: v })}/>
            <NumInput label="Administrative" value={m.adminExpenses} prefix="$" onChange={(v) => updateModel({ adminExpenses: v })}/>
            <NumInput label="Marketing" value={m.marketing} prefix="$" onChange={(v) => updateModel({ marketing: v })}/>
          </div>
        </Section>

        <div className="mt-6">
          <Section title="Expense Breakdown" eyebrow="Composition" icon={PieIcon}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={exData}>
                <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
                <XAxis dataKey="name" tick={{...chartAxisStyle, fontSize: 9}} stroke={PALETTE.border} angle={-30} textAnchor="end" height={70}/>
                <YAxis tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`}/>
                <Tooltip content={<ChartTooltip/>}/>
                <Bar dataKey="value" fill={PALETTE.gold} radius={[4, 4, 0, 0]}/>
              </BarChart>
            </ResponsiveContainer>
          </Section>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4 space-y-4">
        <Metric label="Total Operating Expenses" value={fmt$(c.totalOpex)} accent="text-[#d96f6f]" large/>
        <Metric label="Expense Ratio" value={fmtPct(c.expenseRatio)}
          accent={c.expenseRatio < 45 ? 'text-[#5fb88a]' : c.expenseRatio < 55 ? 'text-[#e0a951]' : 'text-[#d96f6f]'}
          sub="of effective gross income"/>
        <Metric label="Expenses / Unit" value={fmt$(c.totalOpex / Math.max(m.unitCount, 1))} sub="annual"/>
        <Metric label="Net Operating Income" value={fmt$(c.noi)} accent="text-[#5fb88a]" large/>
      </div>
    </div>
  );
}

// ============================================================
// ANALYSIS TAB
// ============================================================
function AnalysisTab({ m, c, analysis, updateModel }) {
  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Metric label="Cap Rate" value={fmtPct(c.capRate)} sub="@ stabilization" accent="text-[#e8b88a]"/>
        <Metric label="ROI" value={fmtPct(c.roi)} sub={`${m.holdYears}-yr hold`} accent={c.roi > 50 ? 'text-[#5fb88a]' : 'text-[#e8ecf3]'}/>
        <Metric label="Cash-on-Cash" value={fmtPct(c.cashOnCash)} sub="year 1" accent={c.cashOnCash > 8 ? 'text-[#5fb88a]' : 'text-[#e8ecf3]'}/>
        <Metric label="IRR" value={fmtPct(c.irr)} sub="levered" accent={c.irr > 12 ? 'text-[#5fb88a]' : 'text-[#e8ecf3]'}/>
        <Metric label="Equity Multiple" value={`${c.equityMultiple.toFixed(2)}x`} sub="@ exit"/>
        <Metric label="Payback" value={isFinite(c.paybackYears) ? `${c.paybackYears.toFixed(1)} yr` : '—'} sub="equity recovery"/>
      </div>

      <div className="col-span-12 lg:col-span-7">
        <Section title="Exit Sale Analysis" eyebrow={`${m.holdYears}-Year Hold`} icon={Target}>
          <div className="grid grid-cols-2 gap-3">
            <NumInput label="Exit Cap Rate" value={m.exitCapRate} suffix="%" step={0.1} onChange={(v) => updateModel({ exitCapRate: v })}/>
            <NumInput label="Hold Period" value={m.holdYears} suffix="yr" onChange={(v) => updateModel({ holdYears: v })}/>
          </div>
          <div className="mt-5 space-y-3 text-sm">
            <Row label="Sale Price at Exit" value={fmt$(c.exitValue)} accent="text-[#5fb88a]"/>
            <Row label="Remaining Loan Balance" value={fmt$(c.remBalance)}/>
            <Row label="Net Sale Proceeds" value={fmt$(c.saleProceeds)} accent="text-[#e8b88a]"/>
            <Row label="Cumulative Cash Flow" value={fmt$(c.projections[m.holdYears - 1]?.cumCashFlow || 0)}/>
            <div className="border-t border-[#222a3a] pt-3"></div>
            <Row label="Total Investor Return" value={fmt$(c.saleProceeds + (c.projections[m.holdYears - 1]?.cumCashFlow || 0))} accent="text-[#e8b88a]" bold/>
            <Row label="Equity Invested" value={fmt$(c.equity)}/>
            <Row label="Profit" value={fmt$(c.profit)} accent={c.profit > 0 ? 'text-[#5fb88a]' : 'text-[#d96f6f]'} bold/>
          </div>
        </Section>
      </div>

      <div className="col-span-12 lg:col-span-5">
        <Section title="Key Underwriting Metrics" eyebrow="Per-Unit Economics" icon={Calculator}>
          <div className="space-y-3 text-sm">
            <Row label="Price per Door" value={fmt$(c.pricePerDoor)}/>
            <Row label="Price per Sqft" value={fmt$(c.pricePerSqft, 2)}/>
            <Row label="Break-even Occupancy" value={fmtPct(c.breakEvenOcc)} accent={c.breakEvenOcc < 85 ? 'text-[#5fb88a]' : 'text-[#e0a951]'}/>
            <Row label="Monthly Cash Flow" value={fmt$(c.monthlyCashFlow)}/>
            <Row label="Annual Cash Flow" value={fmt$(c.annualCashFlow)}/>
            <Row label="LTV" value={fmtPct(c.ltv)} accent={c.ltv < 75 ? 'text-[#5fb88a]' : 'text-[#e0a951]'}/>
            <Row label="DSCR" value={c.dscr.toFixed(2)} accent={c.dscr >= m.dscrTarget ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}/>
            <Row label="Yield-on-Cost" value={fmtPct(c.noi / c.totalProjectCost * 100)} accent="text-[#e8b88a]"/>
          </div>
        </Section>
      </div>

      <div className="col-span-12">
        <Section title="AI Deal Recommendation" eyebrow="Risk Scoring" icon={Sparkles}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-4 bg-[#0a0d14] border border-[#222a3a] rounded-lg">
              <div className="flex items-center gap-2 mb-3 text-[#5fb88a]">
                <CheckCircle2 size={14}/>
                <span className="text-xs uppercase tracking-wider">Strengths</span>
              </div>
              <ul className="space-y-2 text-sm text-[#e8ecf3]">
                {analysis.positives.map((p, i) => <li key={i} className="flex gap-2"><span className="text-[#5fb88a]">›</span>{p}</li>)}
              </ul>
            </div>
            <div className="p-4 bg-[#0a0d14] border border-[#222a3a] rounded-lg">
              <div className="flex items-center gap-2 mb-3 text-[#e0a951]">
                <AlertTriangle size={14}/>
                <span className="text-xs uppercase tracking-wider">Risks & Watch-Outs</span>
              </div>
              <ul className="space-y-2 text-sm text-[#8b94a8]">
                {analysis.flags.length === 0 && <li className="text-[#5d6478] italic">No material flags detected.</li>}
                {analysis.flags.map((f, i) => <li key={i} className="flex gap-2"><span className="text-[#e0a951]">›</span>{f}</li>)}
              </ul>
            </div>
            <div className="p-4 bg-[#0a0d14] border border-[#222a3a] rounded-lg flex flex-col justify-center items-center text-center">
              <div className="text-xs uppercase tracking-widest text-[#5d6478] mb-2">Final Verdict</div>
              <div className="font-serif text-3xl mb-2"
                style={{ color: analysis.score >= 75 ? PALETTE.green : analysis.score >= 60 ? PALETTE.gold : PALETTE.amber }}>
                {analysis.score}/100
              </div>
              <div className="text-sm text-[#e8ecf3] font-medium">{analysis.recommendation}</div>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

const Row = ({ label, value, accent, bold }) => (
  <div className="flex justify-between items-baseline">
    <span className="text-[#8b94a8] text-sm">{label}</span>
    <span className={`font-mono ${accent || 'text-[#e8ecf3]'} ${bold ? 'font-medium' : ''}`}>{value}</span>
  </div>
);

// ============================================================
// SCENARIOS TAB — sensitivity & comparison
// ============================================================
function ScenariosTab({ m, c, updateModel, scenarios, compareIds, setCompareIds }) {
  const toggleCompare = (id) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  // Occupancy sensitivity heatmap data
  const sensMatrix = [];
  const occRange = [80, 85, 90, 92, 95, 98];
  const rentRange = [-10, -5, 0, 5, 10];
  rentRange.forEach(rentD => {
    occRange.forEach(occ => {
      const adjEgi = c.grossAnnualIncome * (1 + rentD / 100) * (occ / 100);
      const adjNoi = adjEgi - c.totalOpex;
      const adjDscr = adjNoi / c.annualDebtService;
      sensMatrix.push({ rentD, occ, dscr: adjDscr, noi: adjNoi });
    });
  });

  const getCellColor = (dscr) => {
    if (dscr >= 1.4) return '#5fb88a';
    if (dscr >= 1.25) return '#a8c779';
    if (dscr >= 1.1) return '#e0a951';
    if (dscr >= 1.0) return '#d4915d';
    return '#d96f6f';
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-6">
        <Section title="Sensitivity Levers" eyebrow="Stress Test Live" icon={Layers}>
          <div className="space-y-5">
            <Slider label="Rent Adjustment" value={m.scenarioRentDelta} min={-30} max={30} step={1} onChange={(v) => updateModel({ scenarioRentDelta: v })}/>
            <Slider label="Interest Rate Δ (pp)" value={m.scenarioRateDelta} min={-3} max={5} step={0.25} onChange={(v) => updateModel({ scenarioRateDelta: v })} suffix="pp"/>
            <Slider label="Occupancy Improvement" value={m.scenarioOccDelta} min={-15} max={10} step={0.5} onChange={(v) => updateModel({ scenarioOccDelta: v })}/>
            <Slider label="Construction Cost Overrun" value={m.scenarioConstrDelta} min={-10} max={40} step={1} onChange={(v) => updateModel({ scenarioConstrDelta: v })}/>
            <Slider label="Annual Expense Inflation" value={m.scenarioInflation} min={0} max={10} step={0.25} onChange={(v) => updateModel({ scenarioInflation: v })}/>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-[#222a3a]">
            <button onClick={() => updateModel({ scenarioRentDelta: -10, scenarioRateDelta: 1.5, scenarioOccDelta: -5, scenarioInflation: 5 })}
              className="px-3 py-2 text-xs border border-[#d96f6f]/40 text-[#d96f6f] rounded hover:bg-[#d96f6f]/10 transition-colors flex items-center justify-center gap-1.5">
              <Flame size={11}/> Recession
            </button>
            <button onClick={() => updateModel({ scenarioRentDelta: 0, scenarioRateDelta: 0, scenarioOccDelta: 0, scenarioConstrDelta: 0, scenarioInflation: 2.5 })}
              className="px-3 py-2 text-xs border border-[#2e394f] text-[#8b94a8] rounded hover:border-[#d4a574] hover:text-[#d4a574] transition-colors">
              Reset Base
            </button>
            <button onClick={() => updateModel({ scenarioRentDelta: 8, scenarioRateDelta: -0.5, scenarioOccDelta: 3, scenarioInflation: 2 })}
              className="px-3 py-2 text-xs border border-[#5fb88a]/40 text-[#5fb88a] rounded hover:bg-[#5fb88a]/10 transition-colors flex items-center justify-center gap-1.5">
              <ShieldCheck size={11}/> Bull Case
            </button>
          </div>
        </Section>
      </div>

      <div className="col-span-12 lg:col-span-6">
        <Section title="Occupancy × Rent Sensitivity" eyebrow="DSCR Heatmap" icon={Activity}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr>
                  <th className="text-left text-[#5d6478] pb-2 font-normal">Rent Δ →<br/>Occ ↓</th>
                  {rentRange.map(r => <th key={r} className="text-center text-[#5d6478] pb-2 font-normal">{r > 0 ? '+' : ''}{r}%</th>)}
                </tr>
              </thead>
              <tbody>
                {occRange.map(occ => (
                  <tr key={occ}>
                    <td className="text-[#8b94a8] py-1">{occ}%</td>
                    {rentRange.map(rentD => {
                      const cell = sensMatrix.find(x => x.occ === occ && x.rentD === rentD);
                      return (
                        <td key={rentD} className="p-1">
                          <div className="rounded px-2 py-2 text-center text-[#0a0d14] font-medium"
                            style={{ background: getCellColor(cell.dscr) }}>
                            {cell.dscr.toFixed(2)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-end gap-3 text-[10px] text-[#5d6478]">
            <div className="flex items-center gap-1"><span className="w-3 h-3 rounded" style={{background: '#5fb88a'}}/>≥1.40</div>
            <div className="flex items-center gap-1"><span className="w-3 h-3 rounded" style={{background: '#e0a951'}}/>1.1–1.25</div>
            <div className="flex items-center gap-1"><span className="w-3 h-3 rounded" style={{background: '#d96f6f'}}/>&lt;1.0</div>
          </div>
        </Section>
      </div>

      <div className="col-span-12">
        <Section title="Scenario Comparison" eyebrow="Side-by-Side" icon={Eye}
          right={
            <div className="text-[10px] text-[#5d6478] uppercase tracking-wider">Click to toggle</div>
          }>
          <div className="flex flex-wrap gap-2 mb-4">
            {scenarios.map(s => (
              <button key={s.id} onClick={() => toggleCompare(s.id)}
                className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                  compareIds.includes(s.id)
                    ? 'border-[#d4a574] text-[#e8b88a] bg-[#161b27]'
                    : 'border-[#222a3a] text-[#8b94a8] hover:border-[#2e394f]'
                }`}>
                {compareIds.includes(s.id) && '✓ '}{s.name}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#222a3a]">
                  <th className="text-left text-[10px] uppercase tracking-wider text-[#5d6478] py-3 font-normal">Metric</th>
                  {scenarios.filter(s => compareIds.includes(s.id)).map(s => (
                    <th key={s.id} className="text-right text-xs text-[#e8b88a] py-3 px-3 font-medium">{s.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['Total Project Cost', s => fmt$(compute(s.model).totalProjectCost)],
                  ['NOI', s => fmt$(compute(s.model).noi)],
                  ['DSCR', s => compute(s.model).dscr.toFixed(2)],
                  ['Cash-on-Cash', s => fmtPct(compute(s.model).cashOnCash)],
                  ['IRR', s => fmtPct(compute(s.model).irr)],
                  ['Equity Multiple', s => `${compute(s.model).equityMultiple.toFixed(2)}x`],
                  ['Break-even Occ', s => fmtPct(compute(s.model).breakEvenOcc)],
                  ['Exit Value', s => fmt$(compute(s.model).exitValue)],
                  ['Profit', s => fmt$(compute(s.model).profit)],
                ].map(([label, fn], i) => (
                  <tr key={i} className="border-b border-[#222a3a]/60 hover:bg-[#161b27]/50">
                    <td className="py-2.5 text-[#8b94a8]">{label}</td>
                    {scenarios.filter(s => compareIds.includes(s.id)).map(s => (
                      <td key={s.id} className="py-2.5 px-3 text-right font-mono text-[#e8ecf3]">{fn(s)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </div>
  );
}

// ============================================================
// PROJECTIONS TAB
// ============================================================
function ProjectionsTab({ m, c }) {
  const horizons = [5, 10, 20];

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 grid grid-cols-3 gap-4">
        {horizons.map(h => {
          const p = c.projections[h - 1];
          if (!p) return null;
          return (
            <div key={h} className="bg-[#11151f] border border-[#222a3a] rounded-xl p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d6478] mb-2">{h}-Year Outlook</div>
              <div className="font-serif text-2xl text-[#e8b88a] mb-3">{fmt$(p.value)}</div>
              <div className="space-y-1.5 text-xs">
                <Row label="NOI" value={fmt$(p.noi)}/>
                <Row label="Cash Flow" value={fmt$(p.cashFlow)}/>
                <Row label="Cumulative CF" value={fmt$(p.cumCashFlow)}/>
              </div>
            </div>
          );
        })}
      </div>

      <div className="col-span-12">
        <Section title="20-Year Property Value & Cash Flow Trajectory" icon={LineIcon} eyebrow="Long-Term Projection">
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={c.projections}>
              <CartesianGrid strokeDasharray="3 3" stroke={PALETTE.border}/>
              <XAxis dataKey="year" tick={chartAxisStyle} stroke={PALETTE.border}/>
              <YAxis yAxisId="left" tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1_000_000).toFixed(1)}M`}/>
              <YAxis yAxisId="right" orientation="right" tick={chartAxisStyle} stroke={PALETTE.border} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`}/>
              <Tooltip content={<ChartTooltip/>}/>
              <Legend wrapperStyle={{ fontSize: 11, color: PALETTE.inkMute }}/>
              <Area yAxisId="left" type="monotone" dataKey="value" name="Property Value" stroke={PALETTE.gold} fill={PALETTE.gold} fillOpacity={0.15}/>
              <Line yAxisId="right" type="monotone" dataKey="noi" name="NOI" stroke={PALETTE.blue} strokeWidth={2} dot={false}/>
              <Line yAxisId="right" type="monotone" dataKey="cashFlow" name="Cash Flow" stroke={PALETTE.green} strokeWidth={2} dot={false}/>
            </ComposedChart>
          </ResponsiveContainer>
        </Section>
      </div>

      <div className="col-span-12">
        <Section title="Year-by-Year Detail" icon={FileBarChart} eyebrow="Pro Forma">
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-[#222a3a] text-[#5d6478] uppercase tracking-wider">
                  <th className="text-left py-2 font-normal">Year</th>
                  <th className="text-right py-2 font-normal">EGI</th>
                  <th className="text-right py-2 font-normal">OpEx</th>
                  <th className="text-right py-2 font-normal">NOI</th>
                  <th className="text-right py-2 font-normal">Debt Svc</th>
                  <th className="text-right py-2 font-normal">Cash Flow</th>
                  <th className="text-right py-2 font-normal">Cum CF</th>
                  <th className="text-right py-2 font-normal">Property Value</th>
                </tr>
              </thead>
              <tbody>
                {c.projections.slice(0, 20).map(p => (
                  <tr key={p.year} className="border-b border-[#222a3a]/40 hover:bg-[#161b27]/50">
                    <td className="py-2 text-[#e8b88a]">{p.year}</td>
                    <td className="text-right py-2 text-[#e8ecf3]">{fmt$(p.egi)}</td>
                    <td className="text-right py-2 text-[#8b94a8]">{fmt$(p.opex)}</td>
                    <td className="text-right py-2 text-[#e8ecf3]">{fmt$(p.noi)}</td>
                    <td className="text-right py-2 text-[#d96f6f]">{fmt$(p.debtService)}</td>
                    <td className={`text-right py-2 ${p.cashFlow > 0 ? 'text-[#5fb88a]' : 'text-[#d96f6f]'}`}>{fmt$(p.cashFlow)}</td>
                    <td className="text-right py-2 text-[#e8ecf3]">{fmt$(p.cumCashFlow)}</td>
                    <td className="text-right py-2 text-[#e8b88a]">{fmt$(p.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </div>
  );
}

// ============================================================
// REPORT TAB — print-ready investor summary
// ============================================================
function ReportTab({ m, c, analysis }) {
  const handlePrint = () => window.print();
  return (
    <div className="bg-white text-[#11151f] rounded-xl p-10 print:p-0 print:bg-white" style={{ fontFamily: 'Manrope, sans-serif' }}>
      <div className="flex justify-end mb-4 no-print">
        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-[#0a0d14] text-white rounded-md text-sm">
          <Printer size={14}/> Print / Save as PDF
        </button>
      </div>

      <div className="border-b-4 border-[#d4a574] pb-6 mb-8">
        <div className="text-[11px] uppercase tracking-[0.3em] text-[#a07a4f] mb-2">Investor Memorandum · Confidential</div>
        <h1 className="font-serif text-4xl text-[#11151f] mb-1">{m.projectName}</h1>
        <div className="text-[#5d6478]">{m.location} · {m.unitCount} units · {m.buildingCount} buildings · Section 8 / Affordable Housing</div>
      </div>

      <div className="grid grid-cols-4 gap-6 mb-8">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#8b94a8]">Total Investment</div>
          <div className="font-serif text-2xl text-[#11151f]">{fmt$(c.totalProjectCost)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#8b94a8]">Equity Required</div>
          <div className="font-serif text-2xl text-[#11151f]">{fmt$(c.equity)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#8b94a8]">Projected IRR</div>
          <div className="font-serif text-2xl text-[#11151f]">{fmtPct(c.irr)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#8b94a8]">Equity Multiple</div>
          <div className="font-serif text-2xl text-[#11151f]">{c.equityMultiple.toFixed(2)}x</div>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="font-serif text-xl border-b border-[#222a3a]/30 pb-2 mb-4">Executive Summary</h2>
        <p className="text-sm leading-relaxed text-[#11151f]">
          {m.projectName} is a {m.unitCount}-unit affordable housing development in {m.location} comprising {m.buildingCount} apartment
          buildings on {m.acreage} acres ({fmtN(c.totalSqft)} rentable square feet). The project targets Section 8 tenants
          with a unit mix of {m.units1BR} one-bedroom, {m.units2BR} two-bedroom, and {m.units3BR} three-bedroom units.
          Total capitalization of {fmt$(c.totalProjectCost)} is funded with {fmt$(c.equity)} equity ({m.downPaymentPct}%)
          and {fmt$(c.loanAmount)} permanent debt at {m.permanentRate}%. Stabilized NOI of {fmt$(c.noi)} produces a
          year-one cash-on-cash return of {fmtPct(c.cashOnCash)} and a {m.holdYears}-year projected IRR of {fmtPct(c.irr)}.
        </p>
      </section>

      <section className="grid grid-cols-2 gap-8 mb-8">
        <div>
          <h2 className="font-serif text-xl border-b border-[#222a3a]/30 pb-2 mb-4">Operating Performance</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="py-1 text-[#5d6478]">Effective Gross Income</td><td className="text-right font-mono">{fmt$(c.effectiveGrossIncome)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Total Operating Expenses</td><td className="text-right font-mono">{fmt$(c.totalOpex)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Expense Ratio</td><td className="text-right font-mono">{fmtPct(c.expenseRatio)}</td></tr>
              <tr className="border-t border-[#222a3a]/30 font-medium"><td className="py-2">Net Operating Income</td><td className="text-right font-mono">{fmt$(c.noi)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Annual Debt Service</td><td className="text-right font-mono">{fmt$(c.annualDebtService)}</td></tr>
              <tr className="border-t border-[#222a3a]/30 font-medium"><td className="py-2">Annual Cash Flow</td><td className="text-right font-mono">{fmt$(c.annualCashFlow)}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="font-serif text-xl border-b border-[#222a3a]/30 pb-2 mb-4">Return Metrics</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="py-1 text-[#5d6478]">Cap Rate (Year 1)</td><td className="text-right font-mono">{fmtPct(c.capRate)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Cash-on-Cash</td><td className="text-right font-mono">{fmtPct(c.cashOnCash)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">DSCR</td><td className="text-right font-mono">{c.dscr.toFixed(2)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">LTV</td><td className="text-right font-mono">{fmtPct(c.ltv)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Break-even Occupancy</td><td className="text-right font-mono">{fmtPct(c.breakEvenOcc)}</td></tr>
              <tr><td className="py-1 text-[#5d6478]">Exit Value ({m.holdYears} yr)</td><td className="text-right font-mono">{fmt$(c.exitValue)}</td></tr>
              <tr className="border-t border-[#222a3a]/30 font-medium"><td className="py-2">Projected IRR</td><td className="text-right font-mono">{fmtPct(c.irr)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="font-serif text-xl border-b border-[#222a3a]/30 pb-2 mb-4">Risk Assessment</h2>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="text-xs uppercase tracking-wider text-[#5fb88a] mb-2">Strengths</div>
            <ul className="text-sm space-y-1">
              {analysis.positives.map((p, i) => <li key={i}>· {p}</li>)}
            </ul>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[#d96f6f] mb-2">Risk Factors</div>
            <ul className="text-sm space-y-1">
              {analysis.flags.length === 0 && <li className="text-[#5d6478] italic">No material risk flags.</li>}
              {analysis.flags.map((f, i) => <li key={i}>· {f}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-t-2 border-[#d4a574] pt-4">
        <div className="flex justify-between items-baseline">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#5d6478]">Underwriting Score</div>
            <div className="font-serif text-3xl text-[#11151f]">{analysis.score}/100</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#5d6478]">Recommendation</div>
            <div className="font-serif text-xl text-[#11151f]">{analysis.recommendation}</div>
          </div>
        </div>
      </section>

      <div className="text-[10px] text-[#5d6478] mt-8 italic">
        This report is generated from user-provided assumptions and is for illustrative underwriting purposes only.
        Not investment advice. All projections subject to market conditions, financing availability, and execution risk.
      </div>
    </div>
  );
}
