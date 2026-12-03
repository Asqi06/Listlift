import { useState } from 'preact/hooks';
import type { CurrencyCode } from '../../data/catalog';

interface SimplePlan {
  id: string;
  name: string;
  badge?: string;
  priceInr: string;
  priceUsd: string;
  cadence: string;
  summary: string;
  points: string[];
  ctaLabel: string;
  ctaHref: string;
  primary?: boolean;
}

const SIMPLE_PLANS: readonly SimplePlan[] = [
  {
    id: 'trial',
    name: '14-Day Free Trial',
    badge: 'Start here',
    priceInr: '₹0',
    priceUsd: '$0',
    cadence: '14 days · No card required',
    summary: 'Try Listing Studio, Auto-Fill, and every browser utility on your real products.',
    points: [
      '3 generations per day for free users',
      '2 marketplaces per photo run',
      '8 KB 1-Click Auto-Fill Chrome/Edge extension',
      'All 12 browser seller tools included',
    ],
    ctaLabel: 'Start 14-day free trial',
    ctaHref: '/studio',
  },
  {
    id: 'pro',
    name: 'Pro',
    badge: 'Most popular',
    priceInr: '₹299',
    priceUsd: '$9',
    cadence: 'per month (mock pricing)',
    summary: 'For active sellers publishing weekly stock across India and global stores.',
    points: [
      '400 listing generations per month',
      'All 9 marketplaces from a single photo',
      'All 9 Indian and global languages',
      'Unlimited Listing Doctor URL heals & 50-row CSV',
      '10 AI studio product shots every month',
    ],
    ctaLabel: 'Start with 14-day free trial',
    ctaHref: '/studio?plan=pro',
    primary: true,
  },
  {
    id: 'scale',
    name: 'Scale',
    priceInr: '₹999',
    priceUsd: '$29',
    cadence: 'per month (mock pricing)',
    summary: 'For growing brands and catalog agencies managing multi-channel stores.',
    points: [
      '2,000 listing generations per month',
      '500-SKU Cross-List CSV conversion jobs',
      'Saved Brand Voice presets & 3 team seats',
      '50 AI studio product shots every month',
      'Priority support & white-label CSV exports',
    ],
    ctaLabel: 'Start with 14-day free trial',
    ctaHref: '/studio?plan=scale',
  },
];

export default function SimplePricingPlans() {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  return (
    <div class="ll-plans-wrap">
      <div class="ll-currency-toggle-wrap">
        <div class="ll-seg-rail ll-seg-compact" role="group" aria-label="Select currency">
          <span
            class="ll-seg-indicator"
            aria-hidden="true"
            style={{
              width: 'calc((100% - 8px) / 2)',
              transform: `translate3d(${currency === 'INR' ? 0 : 100}%, 0, 0)`,
            }}
          />
          <button
            type="button"
            class={`ll-seg-btn ${currency === 'INR' ? 'is-active' : ''}`}
            onPointerDown={() => setCurrency('INR')}
            onClick={() => setCurrency('INR')}
          >
            India (₹ INR)
          </button>
          <button
            type="button"
            class={`ll-seg-btn ${currency === 'USD' ? 'is-active' : ''}`}
            onPointerDown={() => setCurrency('USD')}
            onClick={() => setCurrency('USD')}
          >
            Global ($ USD)
          </button>
        </div>
      </div>

      <div class="ll-plans-grid">
        {SIMPLE_PLANS.map((plan) => (
          <article key={plan.id} class={`ll-plan-card ll-surface ${plan.primary ? 'is-featured' : ''}`}>
            <div class="ll-plan-top">
              <div class="ll-plan-head">
                <h3>{plan.name}</h3>
                {plan.badge && <span class={`chip ${plan.primary ? 'badge-primary' : ''}`}>{plan.badge}</span>}
              </div>

              <div class="ll-plan-price">
                <strong class="tnum">{currency === 'INR' ? plan.priceInr : plan.priceUsd}</strong>
                <span>{plan.cadence}</span>
              </div>

              <p class="ll-plan-summary">{plan.summary}</p>
            </div>

            <ul class="ll-plan-list">
              {plan.points.map((pt) => (
                <li key={pt}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <a
              href={plan.ctaHref}
              class={`btn ${plan.primary ? 'btn-primary' : 'btn-secondary'} ll-plan-cta`}
            >
              {plan.ctaLabel}
            </a>
          </article>
        ))}
      </div>

      <p class="ll-plans-note">
        Free trial includes 3 generations per day for 14 days with no card required. Paid tier numbers above are preliminary mock plans while final tiers are finalized.
      </p>
    </div>
  );
}
