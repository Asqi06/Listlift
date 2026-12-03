import { useState } from 'preact/hooks';
import NumberTicker from '../magic/NumberTicker';
import { PRODUCT_COUNTS, recommendPlanForVolume } from '../../data/catalog';

const SKU_PRESETS = [15, 40, 120, 300] as const;
const CHANNEL_PRESETS = [2, 4, 9] as const;

export default function FunnelRoiBand() {
  const [skus, setSkus] = useState<number>(40);
  const [channels, setChannels] = useState<number>(2);

  const totalChannelListings = skus * channels;
  const manualHours = Math.max(
    1,
    Math.round((totalChannelListings * PRODUCT_COUNTS.manualMinutesPerListing) / 60),
  );
  const listliftHours = Math.max(
    1,
    Math.round((totalChannelListings * PRODUCT_COUNTS.listliftMinutesPerListing) / 60),
  );
  const hoursSaved = Math.max(1, manualHours - listliftHours);
  const plan = recommendPlanForVolume(totalChannelListings);

  return (
    <div class="frb-card">
      <div class="frb-head">
        <div>
          <h3>Time to publish your monthly stock</h3>
          <p class="meta">Our estimate: 25 min manual writing &amp; pasting vs 5 min ListLift review + 1-click Auto-Fill</p>
        </div>
        <span class="mono frb-tag">Our estimate</span>
      </div>

      {/* Interactive Volume Pickers */}
      <div class="frb-controls">
        <div class="frb-ctrl-group">
          <span class="meta">SKUs / month</span>
          <div class="frb-pills" role="group" aria-label="Monthly SKUs">
            {SKU_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                class={`frb-pill ${skus === n ? 'is-active' : ''}`}
                aria-pressed={skus === n}
                onClick={() => setSkus(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div class="frb-ctrl-group">
          <span class="meta">Channels</span>
          <div class="frb-pills" role="group" aria-label="Marketplace channels">
            {CHANNEL_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                class={`frb-pill ${channels === c ? 'is-active' : ''}`}
                aria-pressed={channels === c}
                onClick={() => setChannels(c)}
              >
                {c} portals
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Comparison Bars */}
      <div class="frb-bars">
        <div class="frb-bar-row">
          <div class="frb-bar-top">
            <span>Manual writing, checking rules &amp; pasting</span>
            <strong>
              <NumberTicker value={manualHours} suffix=" hrs/mo" />
            </strong>
          </div>
          <div class="frb-track">
            <div class="frb-fill-manual" style={{ width: '100%' }} />
          </div>
        </div>

        <div class="frb-bar-row">
          <div class="frb-bar-top">
            <span>ListLift Studio + 1-Click Auto-Fill</span>
            <strong class="frb-fast">
              <NumberTicker value={listliftHours} suffix=" hrs/mo" />
            </strong>
          </div>
          <div class="frb-track">
            <div class="frb-fill-fast" style={{ width: '20%' }} />
          </div>
        </div>
      </div>

      {/* Live Savings Readout */}
      <div class="frb-summary">
        <div class="frb-stat">
          <span class="meta">Catalog time reclaimed</span>
          <strong class="frb-big">
            <NumberTicker value={hoursSaved} suffix=" hrs/mo" />
          </strong>
        </div>
        <div class="frb-stat">
          <span class="meta">Best-fit tier</span>
          <strong class="frb-big">
            {plan.name} · ₹{plan.priceInr.annual}/mo
          </strong>
          <span class="mono meta">{plan.perListingInr}</span>
        </div>
        <a href="/pricing#roi-calculator" class="frb-calc-link">
          Full payback calculator →
        </a>
      </div>

      <style>{`
        .frb-card {
          background: var(--elevated);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-md);
          padding: 24px;
          box-shadow: var(--shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .frb-head {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px 16px;
        }
        .frb-head h3 {
          margin: 0 0 4px;
          font-size: 18px;
          font-weight: 600;
        }
        .frb-head p {
          margin: 0;
        }
        .frb-tag {
          padding: 3px 8px;
          border-radius: 6px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 12px;
          color: var(--muted);
        }
        .frb-controls {
          display: flex;
          flex-wrap: wrap;
          gap: 16px 24px;
          padding: 14px 16px;
          border-radius: 10px;
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .frb-ctrl-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .frb-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .frb-pill {
          min-height: 34px;
          padding: 0 12px;
          border-radius: 6px;
          border: 1px solid var(--border-strong);
          background: var(--elevated);
          color: var(--text);
          font-family: var(--font-mono);
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
        }
        .frb-pill.is-active {
          background: var(--ink-btn);
          border-color: var(--ink-btn);
          color: var(--ink-btn-text);
        }
        .frb-bars {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .frb-bar-row {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .frb-bar-top {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: 12px;
          font-size: 14.5px;
        }
        .frb-fast {
          color: var(--primary-text);
        }
        .frb-track {
          width: 100%;
          height: 10px;
          border-radius: 6px;
          background: var(--subtle);
          overflow: hidden;
        }
        .frb-fill-manual {
          height: 100%;
          border-radius: 6px;
          background: var(--muted);
          opacity: 0.45;
        }
        .frb-fill-fast {
          height: 100%;
          border-radius: 6px;
          background: var(--primary);
        }
        .frb-summary {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px 24px;
          padding-top: 16px;
          border-top: 1px solid var(--border);
        }
        .frb-stat {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .frb-big {
          font-size: 22px;
          font-weight: 600;
          color: var(--text);
          line-height: 1.2;
        }
        .frb-calc-link {
          font-size: 14px;
          font-weight: 600;
          color: var(--primary-text);
        }
      `}</style>
    </div>
  );
}
