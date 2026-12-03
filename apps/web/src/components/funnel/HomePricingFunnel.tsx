import { useEffect, useState } from 'preact/hooks';
import {
  FREE_PLAN,
  GUARANTEES,
  PLANS,
  PRODUCT_COUNTS,
  formatMoney,
  type CurrencyCode,
} from '../../data/catalog';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';
import SpotlightSurface from '../magic/SpotlightSurface';

const TEASER_PLANS = PLANS.filter((p) => p.id === 'starter' || p.id === 'pro' || p.id === 'growth');

export default function HomePricingFunnel() {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  useEffect(() => {
    if (!isIndiaGeo()) setCurrency('USD');
  }, []);

  const isInr = currency === 'INR';

  return (
    <div class="hpf-root">
      {/* Free-First Acquisition Banner (Zero Signup Entry) */}
      <div class="hpf-free-banner">
        <div class="hpf-free-copy">
          <div class="hpf-free-head">
            <h3>Start free forever — zero signup</h3>
            <span class="mono hpf-free-price">{isInr ? '₹0' : '$0'}</span>
          </div>
          <p>
            {FREE_PLAN.outcomes[0]} · {FREE_PLAN.outcomes[1]} · All {PRODUCT_COUNTS.freeBrowserTools}{' '}
            browser seller utilities included.
          </p>
        </div>
        <div class="hpf-free-actions">
          <a
            href="/studio"
            class="btn btn-primary"
            onClick={() => trackEvent('upgrade_click', { plan: 'free', source: 'home_free_banner' })}
          >
            Try free — no signup
          </a>
        </div>
      </div>

      {/* Controls Bar: Currency Toggle + Full Pricing Link */}
      <div class="hpf-bar">
        <div class="ll-segmented" role="group" aria-label="Display currency">
          <span
            class="ll-segmented-thumb"
            data-pos={isInr ? '0' : '1'}
            aria-hidden="true"
          />
          <button
            type="button"
            class="ll-segmented-btn"
            aria-pressed={isInr}
            onClick={() => setCurrency('INR')}
          >
            INR (₹ · UPI)
          </button>
          <button
            type="button"
            class="ll-segmented-btn"
            aria-pressed={!isInr}
            onClick={() => setCurrency('USD')}
          >
            USD ($ · Global)
          </button>
        </div>

        <a href="/pricing" class="hpf-compare-link">
          Compare all 5 tiers &amp; Agency →
        </a>
      </div>

      {/* 3 Clean Paid Tiers (Pro elevated in warm Obsidian + Spotlight hairline) */}
      <div class="hpf-grid">
        {TEASER_PLANS.map((plan) => {
          const priceObj = isInr ? plan.priceInr : plan.priceUsd;
          const unitCost = isInr ? plan.perListingInr : plan.perListingUsd;
          const isPro = Boolean(plan.recommended);

          const cardInner = (
            <>
              <div class="hpf-top">
                <div>
                  <h3>{plan.name}</h3>
                  <p class="meta">{plan.tagline}</p>
                </div>
                {isPro && <span class="hpf-pill">Most picked</span>}
              </div>

              <div class="hpf-price-row">
                <strong class="mono hpf-num">{formatMoney(priceObj.annual, currency)}</strong>
                <span class="meta">/mo billed yearly</span>
              </div>
              <p class={`mono hpf-unit ${isPro ? 'is-dark' : ''}`}>
                {unitCost} · saves {formatMoney(priceObj.annualSavings, currency)}/yr
              </p>

              <ul class="hpf-list">
                {plan.outcomes.slice(0, 3).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <a
                href={`/pricing?plan=${plan.id}`}
                class={isPro ? 'btn btn-primary hpf-btn' : 'btn btn-secondary hpf-btn'}
                onClick={() => trackEvent('upgrade_click', { plan: plan.id, source: 'home_pricing' })}
              >
                {plan.cta}
              </a>
            </>
          );

          return isPro ? (
            <SpotlightSurface key={plan.id} className="card-ink hpf-card">
              {cardInner}
            </SpotlightSurface>
          ) : (
            <div key={plan.id} class="card-elevated hpf-card">
              {cardInner}
            </div>
          );
        })}
      </div>

      {/* Risk Reversal & Never-Expiring Credit Packs Strip */}
      <div class="hpf-guarantee">
        <div>
          <strong>{GUARANTEES.combined}</strong>
          <span class="meta">
            Pay via Razorpay UPI, Indian cards, or international cards. Prefer pay-as-you-go? Buy a
            150-credit pack ({isInr ? '₹299' : '$5'}) that never expires.
          </span>
        </div>
        <a href="/pricing#credit-packs" class="hpf-compare-link">
          View Credit Packs →
        </a>
      </div>

      {/* Quiet Curated Utility Line (No 12-card clutter on Home) */}
      <div class="hpf-utilities">
        <span class="meta">
          Also free with no signup: Profit &amp; Fee Calc · 1600px Image Resizer · HSN/GST Finder ·
          EAN-13 Barcode · Volumetric Weight
        </span>
        <a href="/tools/" class="hpf-compare-link">
          Browse all {PRODUCT_COUNTS.freeBrowserTools} free tools →
        </a>
      </div>

      <style>{`
        .hpf-root {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .hpf-free-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 16px 28px;
          padding: 20px 24px;
          border-radius: var(--radius-md);
          background: var(--elevated);
          border: 1.5px solid var(--primary);
          box-shadow: var(--shadow-sm);
        }
        .hpf-free-copy {
          max-width: 64ch;
        }
        .hpf-free-head {
          display: flex;
          align-items: baseline;
          gap: 12px;
          margin-bottom: 6px;
        }
        .hpf-free-head h3 {
          margin: 0;
          font-size: 20px;
          font-weight: 600;
        }
        .hpf-free-price {
          font-size: 16px;
          font-weight: 600;
          color: var(--primary-text);
        }
        .hpf-free-copy p {
          margin: 0;
          font-size: 14.5px;
          line-height: 1.5;
          color: var(--text-secondary);
        }
        .hpf-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px 20px;
        }
        .hpf-compare-link {
          font-size: 14.5px;
          font-weight: 600;
          color: var(--primary-text);
        }
        .hpf-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
        }
        @media (min-width: 860px) {
          .hpf-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 20px;
          }
        }
        .hpf-card {
          display: flex;
          flex-direction: column;
        }
        .hpf-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          margin-bottom: 16px;
        }
        .hpf-top h3 {
          margin: 0 0 4px;
          font-size: 20px;
          font-weight: 600;
        }
        .hpf-top p {
          margin: 0;
        }
        .hpf-pill {
          padding: 3px 10px;
          border-radius: 6px;
          background: var(--volt);
          color: var(--volt-ink);
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }
        .hpf-price-row {
          display: flex;
          align-items: baseline;
          gap: 8px;
        }
        .hpf-num {
          font-size: 36px;
          font-weight: 600;
          line-height: 1;
          letter-spacing: -0.02em;
        }
        .hpf-unit {
          margin: 6px 0 18px;
          font-size: 12.5px;
          color: var(--primary-text);
        }
        .hpf-unit.is-dark {
          color: var(--volt);
        }
        .hpf-list {
          margin: 0 0 24px;
          padding-left: 18px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 14px;
          line-height: 1.45;
          flex: 1;
        }
        .hpf-btn {
          width: 100%;
        }
        .hpf-guarantee,
        .hpf-utilities {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px 24px;
          padding-top: 18px;
          border-top: 1px solid var(--border);
        }
        .hpf-guarantee strong {
          display: block;
          font-size: 15px;
          margin-bottom: 2px;
        }
      `}</style>
    </div>
  );
}
