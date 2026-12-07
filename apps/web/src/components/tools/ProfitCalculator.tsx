import { useEffect, useState } from 'preact/hooks';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';
import MarketplaceLogo from '../lift/MarketplaceLogo';

type CurrencyCode = 'USD' | 'INR' | 'GBP' | 'EUR' | 'CAD' | 'AUD';

interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  defaultPrice: number;
  defaultCogs: number;
  defaultShip: number;
  defaultFixed: number;
  defaultTax: number;
}

const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', defaultPrice: 29.99, defaultCogs: 8.5, defaultShip: 4.75, defaultFixed: 0.3, defaultTax: 0 },
  INR: { code: 'INR', symbol: '₹', defaultPrice: 799, defaultCogs: 240, defaultShip: 68, defaultFixed: 15, defaultTax: 12 },
  GBP: { code: 'GBP', symbol: '£', defaultPrice: 24.99, defaultCogs: 7.0, defaultShip: 3.9, defaultFixed: 0.25, defaultTax: 20 },
  EUR: { code: 'EUR', symbol: '€', defaultPrice: 27.99, defaultCogs: 7.8, defaultShip: 4.5, defaultFixed: 0.25, defaultTax: 19 },
  CAD: { code: 'CAD', symbol: 'CA$', defaultPrice: 39.99, defaultCogs: 11.0, defaultShip: 6.5, defaultFixed: 0.3, defaultTax: 5 },
  AUD: { code: 'AUD', symbol: 'A$', defaultPrice: 44.99, defaultCogs: 12.5, defaultShip: 7.2, defaultFixed: 0.3, defaultTax: 10 },
};

interface MarketPreset {
  id: string;
  name: string;
  referralPct: number;
  paymentPct: number;
  note: string;
}

const MARKET_PRESETS: readonly MarketPreset[] = [
  { id: 'amazon', name: 'Amazon', referralPct: 15, paymentPct: 0, note: 'Typical 15% referral fee (adjust for category & FBA)' },
  { id: 'etsy', name: 'Etsy', referralPct: 6.5, paymentPct: 3.0, note: '6.5% transaction fee + ~3% payment processing + listing fee' },
  { id: 'ebay', name: 'eBay', referralPct: 13.25, paymentPct: 0, note: 'Standard 13.25% final value fee across most categories' },
  { id: 'shopify', name: 'Shopify', referralPct: 0, paymentPct: 2.9, note: '0% marketplace referral; ~2.9% card processing' },
  { id: 'walmart', name: 'Walmart', referralPct: 15, paymentPct: 0, note: 'Standard 15% referral fee across core retail categories' },
  { id: 'flipkart', name: 'Flipkart', referralPct: 14, paymentPct: 2, note: 'Approx. commission + collection fee (varies by tier & vertical)' },
  { id: 'meesho', name: 'Meesho', referralPct: 0, paymentPct: 0, note: '0% seller commission & ₹0 fixed fee; factor shipping & return buffer' },
  { id: 'shopee', name: 'Shopee / Lazada', referralPct: 6, paymentPct: 2, note: 'Approx. 6% commission + 2% transaction fee across SEA' },
  { id: 'custom', name: 'Custom Store', referralPct: 0, paymentPct: 2.5, note: 'Direct D2C website (~2.5% payment gateway fee)' },
];

export default function ProfitCalculator() {
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [marketId, setMarketId] = useState<string>('amazon');
  const [sellingPrice, setSellingPrice] = useState(29.99);
  const [cogs, setCogs] = useState(8.5);
  const [shipping, setShipping] = useState(4.75);
  const [referralPct, setReferralPct] = useState(15);
  const [paymentPct, setPaymentPct] = useState(0);
  const [fixedFee, setFixedFee] = useState(0.3);
  const [adPct, setAdPct] = useState(10);
  const [taxPct, setTaxPct] = useState(0);
  const [copied, setCopied] = useState(false);

  const applyCurrency = (code: CurrencyCode) => {
    const cfg = CURRENCIES[code];
    setCurrency(code);
    setSellingPrice(cfg.defaultPrice);
    setCogs(cfg.defaultCogs);
    setShipping(cfg.defaultShip);
    setFixedFee(marketId === 'meesho' ? 0 : cfg.defaultFixed);
    setTaxPct(cfg.defaultTax);
  };

  const applyMarket = (id: string, curOverride?: CurrencyCode) => {
    const preset = MARKET_PRESETS.find((m) => m.id === id);
    if (!preset) return;
    setMarketId(id);
    setReferralPct(preset.referralPct);
    setPaymentPct(preset.paymentPct);
    const activeCur = curOverride ?? currency;
    setFixedFee(id === 'meesho' ? 0 : CURRENCIES[activeCur].defaultFixed);
  };

  useEffect(() => {
    const india = isIndiaGeo();
    let initialCur: CurrencyCode = 'USD';
    let initialMarket = 'amazon';
    if (india) {
      initialCur = 'INR';
      initialMarket = 'flipkart';
      applyCurrency('INR');
      applyMarket('flipkart', 'INR');
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const mParam = params.get('m');
      if (mParam && MARKET_PRESETS.some((p) => p.id === mParam)) {
        initialMarket = mParam;
        applyMarket(mParam, initialCur);
      }
      const cogsParam = Number(params.get('cogs'));
      if (Number.isFinite(cogsParam) && cogsParam > 0) setCogs(cogsParam);
      const priceParam = Number(params.get('price'));
      if (Number.isFinite(priceParam) && priceParam > 0) setSellingPrice(priceParam);
    } catch {}
    void initialMarket;
  }, []);

  const cfg = CURRENCIES[currency];
  const preset = MARKET_PRESETS.find((m) => m.id === marketId) ?? MARKET_PRESETS[0]!;

  const referralFee = (sellingPrice * referralPct) / 100;
  const paymentFee = (sellingPrice * paymentPct) / 100 + fixedFee;
  const adCost = (sellingPrice * adPct) / 100;
  const taxCost = taxPct > 0 ? sellingPrice - sellingPrice / (1 + taxPct / 100) : 0;
  const totalMarketplaceFees = referralFee + paymentFee;
  const totalCosts = cogs + shipping + totalMarketplaceFees + adCost + taxCost;
  const netProfit = sellingPrice - totalCosts;
  const marginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
  const roiPct = cogs > 0 ? (netProfit / cogs) * 100 : 0;
  const profitBeforeAds = netProfit + adCost;
  const breakEvenRoas = profitBeforeAds > 0 ? sellingPrice / profitBeforeAds : 0;

  const fmt = (val: number) => {
    const abs = Math.abs(val);
    const digits = currency === 'INR' ? 0 : 2;
    const formatted = abs.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return `${val < 0 ? '-' : ''}${cfg.symbol}${formatted}`;
  };

  const safePrice = Math.max(0.01, sellingPrice);
  const cogsShare = Math.min(100, Math.max(0, (cogs / safePrice) * 100));
  const feesShare = Math.min(100 - cogsShare, Math.max(0, ((totalMarketplaceFees + adCost) / safePrice) * 100));
  const shipTaxShare = Math.min(100 - cogsShare - feesShare, Math.max(0, ((shipping + taxCost) / safePrice) * 100));
  const profitShare = Math.max(0, 100 - cogsShare - feesShare - shipTaxShare);

  const resetDefaults = () => {
    applyCurrency(currency);
    applyMarket(marketId);
    setAdPct(10);
  };

  const copySummary = async () => {
    const text = `${preset.name} (${currency}) | Sale: ${fmt(sellingPrice)} | COGS: ${fmt(cogs)} | Fees: ${fmt(totalMarketplaceFees)} | Ship: ${fmt(shipping)} | Ads: ${fmt(adCost)} | Tax: ${fmt(taxCost)} | Net Profit: ${fmt(netProfit)} (${marginPct.toFixed(1)}% margin, Break-even ROAS: ${breakEvenRoas > 0 ? `${breakEvenRoas.toFixed(2)}x` : '–'})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const isHealthy = marginPct >= 20;
  const isThin = marginPct > 0 && marginPct < 20;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '24px', alignItems: 'start' }}>
      {/* Left: Marketplace, Currency & Cost Inputs */}
      <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>Unit pricing inputs</h2>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }} role="group" aria-label="Currency">
            {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                class="chip"
                aria-pressed={currency === code}
                onClick={() => applyCurrency(code)}
                style={{ minHeight: '28px', padding: '0 8px', fontSize: '12px' }}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div class="meta" style={{ marginBottom: '8px' }}>Marketplace fee preset</div>
          <div class="chip-group" role="group" aria-label="Marketplace preset">
            {MARKET_PRESETS.map((m) => (
              <button
                key={m.id}
                type="button"
                class="chip"
                aria-pressed={marketId === m.id}
                aria-label={m.name}
                title={m.name}
                onClick={() => applyMarket(m.id)}
              >
                <MarketplaceLogo id={m.id} height={18} />
              </button>
            ))}
          </div>
          <div class="meta" style={{ marginTop: '8px' }}>{preset.note}</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', alignItems: 'end' }}>
          <div class="field">
            <label for="pc-price">Selling price ({cfg.symbol})</label>
            <input
              id="pc-price"
              type="number"
              min="0"
              step="any"
              class="input mono"
              value={sellingPrice}
              onInput={(e) => setSellingPrice(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-cogs">Product cost / COGS ({cfg.symbol})</label>
            <input
              id="pc-cogs"
              type="number"
              min="0"
              step="any"
              class="input mono"
              value={cogs}
              onInput={(e) => setCogs(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-ship">Shipping / FBA ({cfg.symbol})</label>
            <input
              id="pc-ship"
              type="number"
              min="0"
              step="any"
              class="input mono"
              value={shipping}
              onInput={(e) => setShipping(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-ref">Referral / commission (%)</label>
            <input
              id="pc-ref"
              type="number"
              min="0"
              max="60"
              step="0.25"
              class="input mono"
              value={referralPct}
              onInput={(e) => setReferralPct(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-pay">Payment fee (%)</label>
            <input
              id="pc-pay"
              type="number"
              min="0"
              max="20"
              step="0.1"
              class="input mono"
              value={paymentPct}
              onInput={(e) => setPaymentPct(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-fixed">Fixed fee ({cfg.symbol})</label>
            <input
              id="pc-fixed"
              type="number"
              min="0"
              step="any"
              class="input mono"
              value={fixedFee}
              onInput={(e) => setFixedFee(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-ads">Ad spend / TACOS (%)</label>
            <input
              id="pc-ads"
              type="number"
              min="0"
              max="80"
              step="1"
              class="input mono"
              value={adPct}
              onInput={(e) => setAdPct(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>

          <div class="field">
            <label for="pc-tax">Included GST / VAT (%)</label>
            <input
              id="pc-tax"
              type="number"
              min="0"
              max="40"
              step="1"
              class="input mono"
              value={taxPct}
              onInput={(e) => setTaxPct(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" class="btn btn-secondary btn-sm" onClick={copySummary}>
            {copied ? 'Copied!' : 'Copy summary'}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onClick={resetDefaults}>
            Reset defaults
          </button>
        </div>
      </div>

      {/* Right: Live Net Margin Ledger */}
      <div
        class="card-elevated"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
        aria-live="polite"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>{preset.name} unit profit</h2>
          <span class={isHealthy ? 'badge badge-pass' : isThin ? 'badge badge-warn' : 'badge badge-fail'}>
            {isHealthy ? 'Healthy margin' : isThin ? 'Thin margin' : 'Losing money'}
          </span>
        </div>

        {/* 4 Key Figures */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <div class="meta">Net profit / unit</div>
            <div
              class="mono"
              style={{
                fontSize: '30px',
                fontWeight: 500,
                lineHeight: 1.1,
                marginTop: '6px',
                color: netProfit >= 0 ? 'var(--primary-text)' : 'var(--danger)',
              }}
            >
              {fmt(netProfit)}
            </div>
          </div>

          <div>
            <div class="meta">Net profit margin</div>
            <div class="mono" style={{ fontSize: '30px', fontWeight: 500, lineHeight: 1.1, marginTop: '6px', color: 'var(--text)' }}>
              {marginPct.toFixed(1)}%
            </div>
          </div>

          <div>
            <div class="meta">Return on COGS (ROI)</div>
            <div class="mono" style={{ fontSize: '20px', fontWeight: 500, marginTop: '4px', color: 'var(--text)' }}>
              {roiPct.toFixed(0)}%
            </div>
          </div>

          <div>
            <div class="meta">Break-even Ad ROAS</div>
            <div class="mono" style={{ fontSize: '20px', fontWeight: 500, marginTop: '4px', color: 'var(--text)' }}>
              {breakEvenRoas > 0 ? `${breakEvenRoas.toFixed(2)}x` : '–'}
            </div>
          </div>
        </div>

        {/* Visual Breakdown Bar */}
        <div>
          <div class="meta" style={{ marginBottom: '6px' }}>Revenue split per unit</div>
          <div style={{ display: 'flex', height: '10px', borderRadius: '4px', overflow: 'hidden', background: 'var(--subtle)', gap: '2px' }}>
            <div style={{ width: `${cogsShare}%`, background: 'var(--text-secondary)' }} title="COGS" />
            <div style={{ width: `${feesShare}%`, background: 'var(--warning)' }} title="Fees & Ads" />
            <div style={{ width: `${shipTaxShare}%`, background: 'var(--border-strong)' }} title="Shipping & Tax" />
            <div style={{ width: `${profitShare}%`, background: 'var(--primary)' }} title="Net Profit" />
          </div>
        </div>

        {/* Itemized Cost Ledger */}
        <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', padding: '14px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', fontSize: '13px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <dt class="muted">Product cost (COGS)</dt>
            <dd class="mono" style={{ margin: 0 }}>{fmt(cogs)}</dd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <dt class="muted">Marketplace + payment fees</dt>
            <dd class="mono" style={{ margin: 0 }}>{fmt(totalMarketplaceFees)}</dd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <dt class="muted">Shipping / fulfillment</dt>
            <dd class="mono" style={{ margin: 0 }}>{fmt(shipping)}</dd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <dt class="muted">Ad spend ({adPct}%)</dt>
            <dd class="mono" style={{ margin: 0 }}>{fmt(adCost)}</dd>
          </div>
          {taxPct > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <dt class="muted">Included GST / VAT ({taxPct}%)</dt>
              <dd class="mono" style={{ margin: 0 }}>{fmt(taxCost)}</dd>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--border)', fontWeight: 500 }}>
            <dt>Total deductions</dt>
            <dd class="mono" style={{ margin: 0 }}>{fmt(totalCosts)}</dd>
          </div>
        </dl>

        {/* Compact Next Action into Studio */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <a
            href={`/studio?m=${encodeURIComponent(marketId)}`}
            class="btn btn-primary btn-glow-pill"
            style={{ flex: '1 1 190px', justifyContent: 'space-between', paddingLeft: '16px' }}
            onClick={() => trackEvent('sample_click', { source: 'profit_calculator', market: marketId })}
          >
            <span>Optimize {preset.name} listing</span>
            <span class="btn-disc" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </span>
          </a>
          <a href="/pricing" class="btn btn-secondary btn-sm">
            Plans &amp; packs
          </a>
        </div>
      </div>
    </div>
  );
}
