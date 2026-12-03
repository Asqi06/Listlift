import { useEffect, useRef, useState } from 'preact/hooks';
import NumberTicker from '../magic/NumberTicker';
import SpotlightSurface from '../magic/SpotlightSurface';
import { trackEvent } from '../../lib/analytics';

type TheaterTab = 'autofill' | 'doctor' | 'csv';

const PORTAL_FIELDS = [
  { id: 'title', label: 'Product Title', value: 'KalaVastra Pure Cotton Kurta — Indigo Block Print', safe: true },
  { id: 'sku', label: 'Seller SKU', value: 'KV-IND-KRT-M', safe: true },
  { id: 'hsn', label: 'HSN & GST Slab', value: '6205 · 5% GST', safe: true },
  { id: 'price', label: 'Selling Price', value: '₹899 (MRP ₹1,499)', safe: true },
  { id: 'bullets', label: 'Key Highlights (3)', value: '100% Jaipur cotton · Mandarin collar · Pre-shrunk', safe: true },
  { id: 'pwd', label: 'Seller Portal Password', value: 'Automatically skipped by safety guard', safe: false },
] as const;

const CSV_ROWS = [
  { sku: 'KV-KRT-IND-M', source: 'Shopify (218c)', target: 'Flipkart (184c) + Meesho (142c)', hsn: '6205', status: 'Ready' },
  { sku: 'AP-CND-LAV-200', source: 'Shopify (164c)', target: 'Flipkart (152c) + Amazon (238B)', hsn: '3406', status: 'Ready' },
  { sku: 'CC-STW-MUG-320', source: 'Shopify (192c)', target: 'Meesho (146c trimmed) + Etsy (13t)', hsn: '6912', status: 'Trimmed' },
  { sku: 'BR-BTL-COP-950', source: 'Shopify (175c)', target: 'Amazon (170c · 2 claims stripped)', hsn: '7418', status: 'Healed' },
] as const;

export default function FunnelProofTheater() {
  const [tab, setTab] = useState<TheaterTab>('autofill');
  const [filledCount, setFilledCount] = useState(0);
  const [filling, setFilling] = useState(false);
  const [healed, setHealed] = useState(false);
  const timerRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timerRef.current) window.clearTimeout(id);
    timerRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const runAutoFill = () => {
    clearTimers();
    setFilling(true);
    setFilledCount(0);
    trackEvent('autofill_click', { source: 'proof_theater' });

    PORTAL_FIELDS.forEach((_, idx) => {
      const id = window.setTimeout(() => {
        setFilledCount(idx + 1);
        if (idx === PORTAL_FIELDS.length - 1) {
          setFilling(false);
        }
      }, 140 * (idx + 1));
      timerRef.current.push(id);
    });
  };

  const undoAutoFill = () => {
    clearTimers();
    setFilling(false);
    setFilledCount(0);
  };

  return (
    <SpotlightSurface className="fpt-shell">
      {/* 3-Tab Theater Selector */}
      <div class="fpt-tabs" role="tablist" aria-label="Interactive product capabilities">
        <button
          type="button"
          role="tab"
          id="fpt-tab-autofill"
          aria-selected={tab === 'autofill'}
          class="fpt-tab"
          onClick={() => setTab('autofill')}
        >
          <span>1-Click Auto-Fill</span>
          <span class="mono fpt-tab-note">8 KB · Undo</span>
        </button>
        <button
          type="button"
          role="tab"
          id="fpt-tab-doctor"
          aria-selected={tab === 'doctor'}
          class="fpt-tab"
          onClick={() => setTab('doctor')}
        >
          <span>Listing Doctor</span>
          <span class="mono fpt-tab-note">Score 58 → 94</span>
        </button>
        <button
          type="button"
          role="tab"
          id="fpt-tab-csv"
          aria-selected={tab === 'csv'}
          class="fpt-tab"
          onClick={() => setTab('csv')}
        >
          <span>Cross-List CSV</span>
          <span class="mono fpt-tab-note">Up to 500 SKUs</span>
        </button>
      </div>

      {/* TAB 1: LIVE AUTO-FILL SIMULATOR (AnimatedList sequential feed) */}
      {tab === 'autofill' && (
        <div class="fpt-body" role="tabpanel" aria-labelledby="fpt-tab-autofill">
          <div class="fpt-split">
            <div class="fpt-copy">
              <h3>Fills your live seller portal — without storing a single password</h3>
              <p>
                Competitors dump text into a box and leave you switching tabs 14 times per product.
                Our 8 KB Manifest V3 extension maps labels, ARIA attributes, and Shadow DOM fields
                directly inside your open Flipkart, Meesho, Amazon, or Shopify tab.
              </p>
              <ul class="fpt-list">
                <li>Runs only when you click the toolbar icon</li>
                <li>Automatically skips password, OTP, and bank fields</li>
                <li>Reverts every filled box with instant 1-click Undo</li>
              </ul>
              <div class="fpt-actions">
                {filledCount === PORTAL_FIELDS.length ? (
                  <button type="button" class="btn btn-secondary" onClick={undoAutoFill}>
                    Undo all 5 fields
                  </button>
                ) : (
                  <button
                    type="button"
                    class="btn btn-primary"
                    disabled={filling}
                    onClick={runAutoFill}
                  >
                    {filling ? 'Filling portal fields…' : 'Run 1-Click Auto-Fill demo'}
                  </button>
                )}
                <a href="/autofill" class="fpt-link">
                  Get 8 KB extension →
                </a>
              </div>
            </div>

            <div class="fpt-stage">
              <div class="fpt-bar">
                <span class="mono">seller.flipkart.com/add-listing</span>
                <span class={`badge ${filledCount > 0 ? 'badge-pass' : 'badge-neutral'}`}>
                  <NumberTicker value={Math.min(5, filledCount)} /> / 5 filled
                </span>
              </div>
              <div class="fpt-fields">
                {PORTAL_FIELDS.map((field, idx) => {
                  const active = idx < filledCount;
                  return (
                    <div
                      key={field.id}
                      class={`fpt-field-row ${active ? (field.safe ? 'is-filled' : 'is-skipped') : ''}`}
                    >
                      <div class="fpt-field-head">
                        <span>{field.label}</span>
                        {active && (
                          <span class={`mono fpt-field-tag ${field.safe ? 'ok' : 'guard'}`}>
                            {field.safe ? 'Filled' : 'Skipped'}
                          </span>
                        )}
                      </div>
                      <div class={`fpt-field-val ${active ? 'is-populated' : 'is-empty'}`}>
                        {active
                          ? field.value
                          : field.safe
                            ? 'Empty portal input — click Run Auto-Fill'
                            : '•••••••••••• (Protected — never touched)'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LISTING DOCTOR LIVE HEAL */}
      {tab === 'doctor' && (
        <div class="fpt-body" role="tabpanel" aria-labelledby="fpt-tab-doctor">
          <div class="fpt-split">
            <div class="fpt-copy">
              <h3>Catch suppression words before Amazon or Flipkart hides your SKU</h3>
              <p>
                Paste any live product URL. Listing Doctor scores it 0–100 against channel policy
                rules, strips unverified medical or superlative claims, and adds concrete buyer
                facts built for Amazon Rufus AI shopping.
              </p>
              <ul class="fpt-list">
                <li>Flags unverified health claims &amp; banned superlatives</li>
                <li>Checks exact 250-byte UTF-8 backend term limits</li>
                <li>Backed by our Score 85+ or credit back guarantee</li>
              </ul>
              <div class="fpt-actions">
                <button
                  type="button"
                  class={healed ? 'btn btn-secondary' : 'btn btn-primary'}
                  onClick={() => setHealed((v) => !v)}
                >
                  {healed ? 'Show original suppressed draft' : 'Apply 1-click Doctor heal'}
                </button>
                <a href="/doctor" class="fpt-link">
                  Audit your live URL →
                </a>
              </div>
            </div>

            <div class="fpt-stage">
              <div class="fpt-bar">
                <strong>Copper Water Bottle 950ml · Amazon.in</strong>
                <span class={`badge ${healed ? 'badge-pass' : 'badge-warn'}`}>
                  Score <NumberTicker value={healed ? 94 : 58} /> / 100
                </span>
              </div>

              <div class="fpt-doctor-box">
                <div class="fpt-doctor-line">
                  <span class="meta">Title copy</span>
                  {healed ? (
                    <p class="fpt-doc-text is-ok">
                      VedaCraft 99.8% Food-Grade Pure Copper Water Bottle, 950ml, Leak-Proof
                      Silicone Seal Cap, Seamless Hand-Hammered Finish for Office &amp; Yoga
                    </p>
                  ) : (
                    <p class="fpt-doc-text is-risk">
                      #1 BEST MIRACLE Copper Bottle 950ml —{' '}
                      <mark class="fpt-strike">Cures Acidity &amp; Boosts Immunity 100% Guaranteed</mark>
                    </p>
                  )}
                </div>

                <div class="fpt-doctor-checks">
                  <div class="fpt-check-item">
                    <span>Policy claim check</span>
                    <strong class={`mono ${healed ? 'ok' : 'warn'}`}>
                      {healed ? '0 risks (Pass)' : '3 banned claims'}
                    </strong>
                  </div>
                  <div class="fpt-check-item">
                    <span>Amazon Rufus buyer facts</span>
                    <strong class={`mono ${healed ? 'ok' : 'warn'}`}>
                      {healed ? 'Material, seal & care present' : 'Missing care & grade'}
                    </strong>
                  </div>
                  <div class="fpt-check-item">
                    <span>Search visibility status</span>
                    <strong class={`mono ${healed ? 'ok' : 'warn'}`}>
                      {healed ? 'Ready for indexing' : 'High suppression risk'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CROSS-LIST CSV (500 SKUS) */}
      {tab === 'csv' && (
        <div class="fpt-body" role="tabpanel" aria-labelledby="fpt-tab-csv">
          <div class="fpt-split">
            <div class="fpt-copy">
              <h3>Migrate up to 500 SKUs between portals without spreadsheet surgery</h3>
              <p>
                Already live on Shopify, Amazon, or Flipkart? Upload your catalog CSV once.
                ListLift maps every column automatically, trims titles to each target channel's
                exact cap, preserves HSN/GST codes, and outputs ready-to-upload flat files.
              </p>
              <ul class="fpt-list">
                <li>Supports Shopify, Amazon, Flipkart, Meesho, Etsy &amp; Walmart sheets</li>
                <li>Auto-enforces channel length caps &amp; claim-safety per row</li>
                <li>Drops unit cost to ₹0.42–₹0.53 per listing on Growth &amp; Agency</li>
              </ul>
              <div class="fpt-actions">
                <a href="/cross-list" class="btn btn-primary">
                  Open Cross-List CSV
                </a>
                <a href="/pricing" class="fpt-link">
                  See Growth &amp; Agency limits →
                </a>
              </div>
            </div>

            <div class="fpt-stage">
              <div class="fpt-bar">
                <span class="mono">shopify-export-140skus.csv</span>
                <span class="badge badge-pass">140 / 140 mapped</span>
              </div>
              <div class="fpt-csv-list">
                {CSV_ROWS.map((r) => (
                  <div key={r.sku} class="fpt-csv-row">
                    <div>
                      <strong class="mono">{r.sku}</strong>
                      <div class="meta">{r.source} → {r.target}</div>
                    </div>
                    <div class="fpt-csv-right">
                      <span class="mono meta">HSN {r.hsn}</span>
                      <span class="badge badge-pass">{r.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .fpt-shell {
          background: var(--elevated);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
          overflow: hidden;
        }
        .fpt-tabs {
          display: flex;
          overflow-x: auto;
          scroll-snap-type: inline proximity;
          scrollbar-width: none;
          border-bottom: 1px solid var(--border);
          background: var(--surface);
        }
        .fpt-tabs::-webkit-scrollbar {
          display: none;
        }
        .fpt-tab {
          position: relative;
          flex: 1 0 auto;
          scroll-snap-align: start;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          min-height: 52px;
          padding: 0 20px;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          font-family: var(--font-ui);
          font-size: 15px;
          font-weight: 500;
          cursor: pointer;
          white-space: nowrap;
        }
        .fpt-tab[aria-selected='true'] {
          background: var(--elevated);
          color: var(--text);
        }
        .fpt-tab[aria-selected='true']::after {
          content: '';
          position: absolute;
          inset: auto 0 0;
          border-block-end: 2px solid var(--primary);
        }
        .fpt-tab-note {
          font-size: 12px;
          color: var(--muted);
        }
        .fpt-tab[aria-selected='true'] .fpt-tab-note {
          color: var(--primary-text);
        }
        .fpt-body {
          padding: 24px;
        }
        @media (min-width: 900px) {
          .fpt-body {
            padding: 32px;
          }
        }
        .fpt-split {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 28px;
          align-items: start;
        }
        @media (min-width: 900px) {
          .fpt-split {
            grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
            gap: 40px;
            align-items: center;
          }
        }
        .fpt-copy h3 {
          margin: 0 0 12px;
          font-size: clamp(22px, 2.5vw, 28px);
          line-height: 1.18;
          font-weight: 600;
        }
        .fpt-copy p {
          margin: 0 0 16px;
          font-size: 15.5px;
          line-height: 1.6;
          color: var(--text-secondary);
        }
        .fpt-list {
          margin: 0 0 24px;
          padding-left: 18px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 14.5px;
          color: var(--text);
        }
        .fpt-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px;
        }
        .fpt-link {
          font-size: 14.5px;
          font-weight: 500;
          color: var(--text);
        }
        .fpt-stage {
          border: 1px solid var(--border);
          border-radius: 12px;
          background: var(--surface);
          overflow: hidden;
        }
        .fpt-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 12px 16px;
          border-bottom: 1px solid var(--border);
          background: var(--elevated);
          font-size: 13px;
        }
        .fpt-fields {
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .fpt-field-row {
          padding: 10px 12px;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: var(--elevated);
          transition: border-color 180ms var(--ease-out), background-color 180ms var(--ease-out);
        }
        .fpt-field-row.is-filled {
          border-color: var(--primary);
          background: var(--primary-soft);
        }
        .fpt-field-row.is-skipped {
          border-style: dashed;
          border-color: var(--border-strong);
          background: var(--surface);
        }
        .fpt-field-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
          color: var(--muted);
          margin-bottom: 3px;
        }
        .fpt-field-tag.ok {
          color: var(--primary-text);
          font-weight: 600;
        }
        .fpt-field-tag.guard {
          color: var(--text-secondary);
          font-weight: 500;
        }
        .fpt-field-val {
          font-size: 13.5px;
          font-weight: 500;
          color: var(--text);
        }
        .fpt-field-val.is-empty {
          font-weight: 400;
          color: var(--muted);
        }
        .fpt-doctor-box {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .fpt-doc-text {
          margin: 6px 0 0;
          padding: 14px;
          border-radius: 8px;
          font-size: 14.5px;
          line-height: 1.5;
          border: 1px solid var(--border);
          background: var(--elevated);
        }
        .fpt-doc-text.is-ok {
          border-color: var(--primary);
          background: var(--primary-soft);
        }
        .fpt-doc-text.is-risk {
          border-color: var(--danger);
          background: var(--danger-soft);
        }
        .fpt-strike {
          background: transparent;
          color: var(--danger);
          text-decoration: line-through;
          font-weight: 600;
        }
        .fpt-doctor-checks {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .fpt-check-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          border-radius: 8px;
          background: var(--elevated);
          border: 1px solid var(--border);
          font-size: 13.5px;
        }
        .fpt-check-item .ok {
          color: var(--primary-text);
        }
        .fpt-check-item .warn {
          color: var(--danger);
        }
        .fpt-csv-list {
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .fpt-csv-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px 16px;
          padding: 10px 12px;
          border-radius: 8px;
          background: var(--elevated);
          border: 1px solid var(--border);
          font-size: 13.5px;
        }
        .fpt-csv-right {
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }
      `}</style>
    </SpotlightSurface>
  );
}
