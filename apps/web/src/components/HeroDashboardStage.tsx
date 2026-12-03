import { useState } from 'preact/hooks';

type TabId = 'overview' | 'listings' | 'channels' | 'autofill' | 'tools';
type RangeId = 'all' | 'india' | 'global';

interface TabData {
  id: TabId;
  label: string;
  headlinePrimary: string;
  headlineMuted: string;
  bars: Array<{ label: string; pct: string; tone: 'magenta' | 'white' | 'slate' | 'striped'; width: string }>;
  kpis: Array<{ value: string; delta: string; tone: 'up' | 'down'; label: string }>;
  summaryRows: Array<{ dot: string; label: string; count: string }>;
  summaryNote: string;
  blueCardTitle: string;
  blueCardDesc: string;
  tickets: Array<{ label: string; badge: string }>;
}

const TAB_DATA: Record<TabId, TabData> = {
  overview: {
    id: 'overview',
    label: 'Overview',
    headlinePrimary: 'Catalog Studio,',
    headlineMuted: '9 portals live',
    bars: [
      { label: 'Flipkart', pct: '96%', tone: 'magenta', width: '22%' },
      { label: 'Meesho', pct: '94%', tone: 'white', width: '24%' },
      { label: 'Amazon', pct: '91%', tone: 'slate', width: '36%' },
      { label: 'Shopify', pct: '98%', tone: 'striped', width: '18%' },
    ],
    kpis: [
      { value: '9', delta: '+100%', tone: 'up', label: 'Marketplaces' },
      { value: '94', delta: '+18%', tone: 'up', label: 'Avg. audit score' },
      { value: '12', delta: 'Free', tone: 'down', label: 'Seller utilities' },
    ],
    summaryRows: [
      { dot: '#6c72ff', label: 'Rule-checked', count: '9 portals' },
      { dot: '#34d399', label: 'Claim-safe', count: '0 risks' },
      { dot: '#ec2f78', label: 'Auto-Fill', count: '8 KB' },
    ],
    summaryNote: 'Every draft checked against portal byte limits before publishing',
    blueCardTitle: 'Compliance',
    blueCardDesc: 'Rule-checks strip banned claims and trim byte caps before suppression',
    tickets: [
      { label: 'Score 85+', badge: '✓' },
      { label: 'Auto-Fill', badge: '1' },
    ],
  },
  listings: {
    id: 'listings',
    label: 'Listings',
    headlinePrimary: 'Drafts ready,',
    headlineMuted: '3 free daily runs',
    bars: [
      { label: 'Titles', pct: '100%', tone: 'magenta', width: '24%' },
      { label: 'Bullets', pct: '95%', tone: 'white', width: '26%' },
      { label: 'Search terms', pct: '248B', tone: 'slate', width: '32%' },
      { label: 'HSN / GST', pct: '18%', tone: 'striped', width: '18%' },
    ],
    kpis: [
      { value: '3', delta: 'Daily', tone: 'up', label: 'Free photo runs' },
      { value: '9', delta: 'Global', tone: 'up', label: 'Output languages' },
      { value: '85+', delta: 'Refund', tone: 'down', label: 'Score guarantee' },
    ],
    summaryRows: [
      { dot: '#6c72ff', label: 'Flipkart 200c', count: '184/200' },
      { dot: '#34d399', label: 'Meesho 150c', count: '142/150' },
      { dot: '#ec2f78', label: 'Amazon 250B', count: '246/250' },
    ],
    summaryNote: 'UTF-8 byte counters handle Hindi, Tamil, and Bengali accurately',
    blueCardTitle: 'Rufus & SEO',
    blueCardDesc: 'Structured product facts ranked for Amazon Rufus and buyer filters',
    tickets: [
      { label: '5 Bullets', badge: '5' },
      { label: '13 Tags', badge: '13' },
    ],
  },
  channels: {
    id: 'channels',
    label: 'Channels',
    headlinePrimary: 'Cross-List CSV,',
    headlineMuted: 'up to 500 SKUs',
    bars: [
      { label: 'India portals', pct: '3', tone: 'magenta', width: '26%' },
      { label: 'Global stores', pct: '5', tone: 'white', width: '28%' },
      { label: 'Custom CSV', pct: 'Any', tone: 'slate', width: '28%' },
      { label: 'Mapped', pct: '100%', tone: 'striped', width: '18%' },
    ],
    kpis: [
      { value: '500', delta: 'Batch', tone: 'up', label: 'CSV rows / job' },
      { value: '₹0.42', delta: 'Min', tone: 'up', label: 'Per SKU on plans' },
      { value: '0', delta: 'Expiry', tone: 'down', label: 'Credit pack limit' },
    ],
    summaryRows: [
      { dot: '#6c72ff', label: 'Flipkart → Amazon', count: 'Ready' },
      { dot: '#34d399', label: 'Shopify → Etsy', count: 'Ready' },
      { dot: '#ec2f78', label: 'Meesho → eBay', count: 'Ready' },
    ],
    summaryNote: 'Export clean flat-files formatted for each target seller sheet',
    blueCardTitle: 'Migration',
    blueCardDesc: 'Re-map columns, lengths, and GST/VAT pricing between portals cleanly',
    tickets: [
      { label: 'Flat-file', badge: 'CSV' },
      { label: 'Variants', badge: 'OK' },
    ],
  },
  autofill: {
    id: 'autofill',
    label: 'Auto-Fill',
    headlinePrimary: 'Portal Auto-Fill,',
    headlineMuted: 'zero passwords',
    bars: [
      { label: 'Extension', pct: '8 KB', tone: 'magenta', width: '20%' },
      { label: 'Active tab', pct: 'Only', tone: 'white', width: '25%' },
      { label: 'Field fill', pct: '0.8s', tone: 'slate', width: '37%' },
      { label: 'Undo', pct: '1-click', tone: 'striped', width: '18%' },
    ],
    kpis: [
      { value: '8', delta: 'KB', tone: 'up', label: 'Extension size' },
      { value: '0', delta: 'Stored', tone: 'up', label: 'Seller passwords' },
      { value: '1', delta: 'Click', tone: 'down', label: 'Instant Undo' },
    ],
    summaryRows: [
      { dot: '#6c72ff', label: 'Title & SKU', count: 'Filled' },
      { dot: '#34d399', label: 'Bullets & Desc', count: 'Filled' },
      { dot: '#ec2f78', label: 'Auth / Bank', count: 'Skipped' },
    ],
    summaryNote: 'Runs strictly on click in Chrome, Edge, Brave, and Arc',
    blueCardTitle: 'Safe Fill',
    blueCardDesc: 'Automatically skips password, OTP, bank, and payout inputs always',
    tickets: [
      { label: 'Active Tab', badge: '✓' },
      { label: 'Undo Fill', badge: '↩' },
    ],
  },
  tools: {
    id: 'tools',
    label: 'Tools',
    headlinePrimary: 'Seller Utilities,',
    headlineMuted: '12 free in browser',
    bars: [
      { label: 'Profit & Fee', pct: '6 cur', tone: 'magenta', width: '24%' },
      { label: '1600px Pad', pct: 'Local', tone: 'white', width: '26%' },
      { label: 'HSN & GST', pct: '0-28%', tone: 'slate', width: '32%' },
      { label: 'EAN-13', pct: 'SVG', tone: 'striped', width: '18%' },
    ],
    kpis: [
      { value: '12', delta: 'Free', tone: 'up', label: 'Browser tools' },
      { value: '0', delta: 'Signup', tone: 'up', label: 'Account needed' },
      { value: '1600', delta: 'px', tone: 'down', label: 'Zoom-ready crop' },
    ],
    summaryRows: [
      { dot: '#6c72ff', label: 'Margin & Tax', count: '3 tools' },
      { dot: '#34d399', label: 'Images & SKU', count: '3 tools' },
      { dot: '#ec2f78', label: 'Copy & SEO', count: '6 tools' },
    ],
    summaryNote: 'Every utility runs locally in your browser with instant export',
    blueCardTitle: 'Zero Friction',
    blueCardDesc: 'Test margins, HSN slabs, and image borders before creating a draft',
    tickets: [
      { label: 'No Login', badge: '0' },
      { label: 'All Tools', badge: '12' },
    ],
  },
};

const CHART_SERIES: Record<
  RangeId,
  {
    indigo: string;
    magenta: string;
    dotX: number;
    dotY: number;
    tipTitle: string;
    tipSub: string;
    ticks: string[];
  }
> = {
  all: {
    indigo: 'M 8 118 C 38 42, 62 152, 96 108 C 128 66, 152 142, 196 108 C 236 78, 258 46, 296 86 C 328 118, 362 54, 412 64',
    magenta: 'M 8 92 C 42 138, 72 62, 108 116 C 142 156, 166 56, 206 104 C 244 146, 272 94, 316 122 C 352 144, 380 76, 412 96',
    dotX: 196,
    dotY: 108,
    tipTitle: 'Flipkart & Amazon',
    tipSub: '96 / 100 audit score',
    ticks: ['Flipkart', 'Meesho', 'Amazon', 'Shopify', 'Etsy', 'eBay'],
  },
  india: {
    indigo: 'M 8 106 C 50 58, 92 132, 140 84 C 188 46, 230 116, 286 78 C 336 48, 372 72, 412 52',
    magenta: 'M 8 128 C 56 96, 102 68, 154 108 C 202 142, 246 66, 304 94 C 350 116, 384 68, 412 82',
    dotX: 140,
    dotY: 84,
    tipTitle: 'Meesho 150-char',
    tipSub: '94 / 100 · GST ready',
    ticks: ['Flipkart', 'Meesho', 'Amazon.in', 'Myntra', 'Ajio', 'Custom'],
  },
  global: {
    indigo: 'M 8 96 C 48 134, 88 52, 136 92 C 184 128, 224 44, 278 72 C 326 98, 368 48, 412 58',
    magenta: 'M 8 116 C 54 74, 96 136, 150 94 C 198 60, 246 128, 298 84 C 344 50, 378 96, 412 74',
    dotX: 278,
    dotY: 72,
    tipTitle: 'Shopify & Etsy',
    tipSub: '98 / 100 · 13 tags',
    ticks: ['Shopify', 'Etsy', 'Amazon', 'eBay', 'Walmart', 'Shopee'],
  },
};

export default function HeroDashboardStage() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [range, setRange] = useState<RangeId>('all');

  const data = TAB_DATA[activeTab];
  const chart = CHART_SERIES[range];

  return (
    <div class="ll-dash-frame" data-hero-stage>
      {/* Top-left volumetric beam impact flare */}
      <div class="ll-dash-corner-flare" data-hero-flare aria-hidden="true" />
      <div class="ll-dash-top-edge" aria-hidden="true" />

      <div class="ll-dash-inner">
        {/* Inner App Navbar */}
        <div class="ll-dash-topbar">
          <div class="ll-dash-brand">ListLift</div>

          <div class="ll-dash-tabs" role="tablist" aria-label="Workspace preview tabs">
            {(Object.keys(TAB_DATA) as TabId[]).map((tabKey) => {
              const t = TAB_DATA[tabKey];
              const isActive = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  class={`ll-dash-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(tabKey)}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div class="ll-dash-utils" aria-hidden="true">
            <span class="ll-dash-circle-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
            <span class="ll-dash-circle-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <span class="ll-dash-avatar">LL</span>
          </div>
        </div>

        {/* Workspace Greeting + Progress Bars + 3 KPI Counters */}
        <div class="ll-dash-header-row">
          <div class="ll-dash-greeting-col">
            <div class="ll-dash-greeting">
              <span class="ll-dash-greeting-main">{data.headlinePrimary}</span>{' '}
              <span class="ll-dash-greeting-muted">{data.headlineMuted}</span>
            </div>

            <div class="ll-dash-bars">
              {data.bars.map((bar) => (
                <div key={bar.label} class="ll-dash-bar-col" style={{ flexBasis: bar.width }}>
                  <span class="ll-dash-bar-label">{bar.label}</span>
                  <div class={`ll-dash-bar-pill tone-${bar.tone}`}>
                    <span class="tnum">{bar.pct}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div class="ll-dash-kpis">
            {data.kpis.map((kpi) => (
              <div key={kpi.label} class="ll-dash-kpi">
                <div class="ll-dash-kpi-top">
                  <span class={`ll-dash-delta tone-${kpi.tone}`}>
                    <span class="ll-dash-delta-dot" />
                    {kpi.delta}
                  </span>
                  <strong class="ll-dash-kpi-val tnum">{kpi.value}</strong>
                </div>
                <span class="ll-dash-kpi-label">{kpi.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom 3-Column Bento Dashboard Grid */}
        <div class="ll-dash-grid">
          {/* Left: Pipeline Summary */}
          <div class="ll-dash-card ll-dash-summary">
            <div class="ll-dash-card-title">Summary</div>
            <div class="ll-dash-summary-list">
              {data.summaryRows.map((row) => (
                <div key={row.label} class="ll-dash-summary-row">
                  <span class="ll-dash-summary-left">
                    <span class="ll-dash-dot" style={{ background: row.dot }} />
                    {row.label}
                  </span>
                  <span class="ll-dash-summary-count tnum">{row.count}</span>
                </div>
              ))}
            </div>
            <p class="ll-dash-summary-note">{data.summaryNote}</p>
          </div>

          {/* Center: Dual Spline Readiness Chart */}
          <div class="ll-dash-card ll-dash-chart">
            <div class="ll-dash-chart-head">
              <span class="ll-dash-card-title">Listing readiness</span>
              <div class="ll-dash-range-pills" role="group" aria-label="Channel scope">
                {(
                  [
                    ['all', 'All portals'],
                    ['india', 'India'],
                    ['global', 'Global'],
                  ] as Array<[RangeId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    class={`ll-dash-range-btn ${range === id ? 'is-active' : ''}`}
                    onClick={() => setRange(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div class="ll-dash-svg-wrap">
              <svg viewBox="0 0 420 164" class="ll-dash-svg" role="img" aria-label="Marketplace audit score curve">
                <defs>
                  <linearGradient id="llCurveIndigo" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#5d63ff" />
                    <stop offset="50%" stop-color="#8b92ff" />
                    <stop offset="100%" stop-color="#5d63ff" />
                  </linearGradient>
                  <linearGradient id="llCurveMagenta" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#a12966" />
                    <stop offset="55%" stop-color="#ec2f78" />
                    <stop offset="100%" stop-color="#b43778" />
                  </linearGradient>
                  <radialGradient id="llNodeGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
                    <stop offset="35%" stop-color="#7c82ff" stop-opacity="0.85" />
                    <stop offset="100%" stop-color="#5b60ff" stop-opacity="0" />
                  </radialGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[30, 66, 102, 138].map((y) => (
                  <line key={y} x1="8" y1={y} x2="412" y2={y} stroke="rgba(255,255,255,0.06)" stroke-width="1" />
                ))}

                {/* Soft glow duplicate strokes */}
                <path d={chart.magenta} fill="none" stroke="rgba(236,47,120,0.28)" stroke-width="6" stroke-linecap="round" />
                <path d={chart.indigo} fill="none" stroke="rgba(108,114,255,0.3)" stroke-width="6" stroke-linecap="round" />

                {/* Crisp spline curves */}
                <path d={chart.magenta} fill="none" stroke="url(#llCurveMagenta)" stroke-width="2" stroke-linecap="round" />
                <path d={chart.indigo} fill="none" stroke="url(#llCurveIndigo)" stroke-width="2.2" stroke-linecap="round" />

                {/* Active glowing node */}
                <circle cx={chart.dotX} cy={chart.dotY} r="14" fill="url(#llNodeGlow)" />
                <circle cx={chart.dotX} cy={chart.dotY} r="4.5" fill="#ffffff" stroke="#5b60ff" stroke-width="2" />
              </svg>

              {/* Floating glass tooltip anchored over active point */}
              <div
                class="ll-dash-tooltip"
                style={{
                  left: `${(chart.dotX / 420) * 100}%`,
                  top: `${Math.max(12, (chart.dotY / 164) * 100 - 30)}%`,
                }}
              >
                <strong>{chart.tipTitle}</strong>
                <span class="tnum">{chart.tipSub}</span>
              </div>
            </div>

            <div class="ll-dash-ticks">
              {chart.ticks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
          </div>

          {/* Right: Electric Blue Compliance Feature Card */}
          <a href="/studio" class="ll-dash-blue-card" aria-label="Open Listing Studio">
            <div class="ll-dash-blue-head">
              <span>{data.blueCardTitle}</span>
              <span class="ll-dash-blue-arrow" aria-hidden="true">↗</span>
            </div>
            <p class="ll-dash-blue-desc">{data.blueCardDesc}</p>

            <div class="ll-dash-tickets" aria-hidden="true">
              {data.tickets.map((tk, i) => (
                <div key={tk.label} class={`ll-dash-ticket ticket-${i}`}>
                  <span>{tk.label}</span>
                  <span class="ll-dash-ticket-badge tnum">{tk.badge}</span>
                </div>
              ))}
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
