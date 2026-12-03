import { useEffect, useState } from 'preact/hooks';
import {
  PRODUCT_COUNTS,
  formatMoney,
  recommendPlanForVolume,
  type CurrencyCode,
} from '../../data/catalog';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';

const PRESETS = [
  { label: 'Solo seller', skus: 25, channels: 2 },
  { label: 'Growing brand', skus: 80, channels: 4 },
  { label: 'Agency or VA', skus: 220, channels: 6 },
] as const;

export default function RoiCalculator() {
  const [skus, setSkus] = useState(60);
  const [channels, setChannels] = useState(3);
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  useEffect(() => {
    if (!isIndiaGeo()) setCurrency('USD');
  }, []);

  const totalVariants = skus * channels;
  const manualHours = Math.round((totalVariants * PRODUCT_COUNTS.manualMinutesPerListing) / 60);
  const listliftHours = Math.max(
    1,
    Math.round((totalVariants * PRODUCT_COUNTS.listliftMinutesPerListing) / 60),
  );
  const hoursSaved = Math.max(1, manualHours - listliftHours);
  const hourlyRate = currency === 'USD' ? 15 : 400;
  const labourSaved = hoursSaved * hourlyRate;

  const plan = recommendPlanForVolume(totalVariants);
  const priceObj = currency === 'INR' ? plan.priceInr : plan.priceUsd;
  const planMonthlyCost = priceObj.annual;
  const annualSavings = formatMoney(priceObj.annualSavings, currency);
  const costPerListing = planMonthlyCost / Math.max(1, totalVariants);
  const listliftBarPct = Math.max(
    8,
    Math.round((listliftHours / Math.max(1, manualHours)) * 100),
  );

  const fmtUnit = (val: number) =>
    currency === 'USD' ? `$${val.toFixed(3)}` : `₹${val.toFixed(2)}`;

  return (
    <div class="roi-grid" id="roi-calculator">
      {/* Left: Inputs */}
      <div class="card roi-panel">
        <div class="roi-head">
          <h3>Your monthly catalog volume</h3>
          <div class="ll-segmented" role="group" aria-label="Calculator currency">
            <span
              class="ll-segmented-thumb"
              data-pos={currency === 'INR' ? '0' : '1'}
              aria-hidden="true"
            />
            {(['INR', 'USD'] as const).map((c) => (
              <button
                key={c}
                type="button"
                class="ll-segmented-btn"
                onClick={() => setCurrency(c)}
                aria-pressed={currency === c}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div class="chip-group" role="group" aria-label="Seller presets">
          {PRESETS.map((preset) => {
            const active = skus === preset.skus && channels === preset.channels;
            return (
              <button
                key={preset.label}
                type="button"
                class="chip"
                aria-pressed={active}
                onClick={() => {
                  setSkus(preset.skus);
                  setChannels(preset.channels);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div class="field">
          <div class="roi-slider-top">
            <label for="roi-skus">New or updated SKUs per month</label>
            <span class="mono">{skus} SKUs</span>
          </div>
          <input
            id="roi-skus"
            type="range"
            min={10}
            max={400}
            step={10}
            value={skus}
            onInput={(e) => setSkus(Number((e.target as HTMLInputElement).value))}
            style={{ width: '100%', cursor: 'pointer' }}
          />
          <div class="meta mono roi-slider-scale">
            <span>10</span>
            <span>200</span>
            <span>400</span>
          </div>
        </div>

        <div class="field">
          <div class="roi-slider-top">
            <label for="roi-channels">Marketplaces you sell on</label>
            <span class="mono">
              {channels} of {PRODUCT_COUNTS.marketplaces} channels
            </span>
          </div>
          <input
            id="roi-channels"
            type="range"
            min={1}
            max={PRODUCT_COUNTS.marketplaces}
            step={1}
            value={channels}
            onInput={(e) => setChannels(Number((e.target as HTMLInputElement).value))}
            style={{ width: '100%', cursor: 'pointer' }}
          />
          <div class="meta mono roi-slider-scale">
            <span>1</span>
            <span>5</span>
            <span>{PRODUCT_COUNTS.marketplaces}</span>
          </div>
        </div>

        <p class="meta roi-note">
          Our estimate: {PRODUCT_COUNTS.manualMinutesPerListing} min manual writing &amp; pasting vs{' '}
          {PRODUCT_COUNTS.listliftMinutesPerListing} min review &amp; 1-click Auto-Fill per channel
          listing (at {formatMoney(hourlyRate, currency)}/hr catalog time).
        </p>
      </div>

      {/* Right: Payback output */}
      <div class="card-elevated roi-panel" aria-live="polite">
        <div class="roi-stats">
          <div>
            <span class="meta">Time saved (est.)</span>
            <strong class="mono roi-big">{hoursSaved} hrs</strong>
            <span class="meta mono">per month</span>
          </div>
          <div>
            <span class="meta">Catalog time value</span>
            <strong class="mono roi-big roi-accent">{formatMoney(labourSaved, currency)}</strong>
            <span class="meta mono">vs {formatMoney(planMonthlyCost, currency)}/mo</span>
          </div>
          <div>
            <span class="meta">Effective cost</span>
            <strong class="mono roi-big">{fmtUnit(costPerListing)}</strong>
            <span class="meta mono">{totalVariants} listings/mo</span>
          </div>
        </div>

        <div class="roi-bars">
          <div class="roi-bar-row">
            <div class="roi-slider-top">
              <span class="muted">Manual writing &amp; pasting</span>
              <span class="mono muted">{manualHours} hrs</span>
            </div>
            <div class="roi-track">
              <div class="roi-fill-muted" style={{ width: '100%' }} />
            </div>
          </div>

          <div class="roi-bar-row">
            <div class="roi-slider-top">
              <strong>ListLift {plan.name} + Auto-Fill</strong>
              <span class="mono roi-accent">{listliftHours} hrs</span>
            </div>
            <div class="roi-track">
              <div
                class="roi-fill-active"
                style={{
                  transform: `scaleX(${listliftBarPct / 100})`,
                }}
              />
            </div>
          </div>
        </div>

        <div class="roi-rec">
          <div>
            <strong>Recommended: ListLift {plan.name} (annual)</strong>
            <p class="meta">
              {plan.monthlyListings.toLocaleString('en-IN')} listings/mo · up to {plan.channelsPerPhoto} channels/photo · saves {annualSavings}/yr vs monthly
            </p>
          </div>
          <a
            href={`/pricing?plan=${plan.id}`}
            class="btn btn-primary btn-sm"
            onClick={() =>
              trackEvent('upgrade_click', {
                source: 'roi_calculator',
                plan: plan.id,
                skus,
                channels,
              })
            }
          >
            See {plan.name} ({formatMoney(planMonthlyCost, currency)}/mo)
          </a>
        </div>
      </div>

      <style>{`
        .roi-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
          align-items: stretch;
        }
        @media (min-width: 900px) {
          .roi-grid {
            grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
          }
        }
        .roi-panel {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
        }
        .roi-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .roi-head h3 {
          margin: 0;
          font-size: 18px;
        }
        .roi-slider-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          font-size: 14px;
        }
        .roi-slider-scale {
          display: flex;
          justify-content: space-between;
        }
        .roi-note {
          margin: 0;
          line-height: 1.5;
        }
        .roi-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        @media (max-width: 480px) {
          .roi-stats {
            grid-template-columns: 1fr;
          }
        }
        .roi-stats > div {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .roi-big {
          font-size: 26px;
          font-weight: 600;
          line-height: 1.1;
          color: var(--text);
        }
        .roi-accent {
          color: var(--primary-text);
        }
        .roi-bars {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 16px;
          border-radius: var(--radius-sm);
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .roi-bar-row {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .roi-track {
          width: 100%;
          height: 10px;
          border-radius: 4px;
          background: var(--subtle);
          overflow: hidden;
        }
        .roi-fill-muted {
          height: 100%;
          background: var(--border-strong);
          border-radius: 4px;
        }
        .roi-fill-active {
          width: 100%;
          height: 100%;
          background: var(--primary);
          border-radius: 4px;
          transform-origin: left center;
          transition: transform var(--dur-mid) var(--ease-out);
        }
        .roi-rec {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-top: 14px;
          border-top: 1px solid var(--border);
        }
        .roi-rec p {
          margin: 4px 0 0;
        }
      `}</style>
    </div>
  );
}
