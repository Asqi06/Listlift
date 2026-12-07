import { useEffect, useState } from 'preact/hooks';
import { PLANS, formatMoney, type CurrencyCode } from '../../data/catalog';
import { isIndiaGeo } from '../../lib/analytics';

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

const FREE = PLANS[0]!;
const PRO = PLANS[2]!;
const GROWTH = PLANS[3]!;

const SIMPLE_PLANS: readonly SimplePlan[] = [
  {
    id: 'free',
    name: FREE.name,
    badge: 'No card needed',
    priceInr: formatMoney(0, 'INR'),
    priceUsd: formatMoney(0, 'USD'),
    cadence: 'No login · No card required',
    summary: 'Try Listing Studio, Auto-Fill, and every browser utility on your real products.',
    points: [...FREE.outcomes],
    ctaLabel: 'Create free listing',
    ctaHref: '/studio',
  },
  {
    id: 'pro',
    name: PRO.name,
    badge: 'Most picked',
    priceInr: formatMoney(PRO.priceInr.annual, 'INR'),
    priceUsd: formatMoney(PRO.priceUsd.annual, 'USD'),
    cadence: 'per month billed yearly · 7-day refund',
    summary: PRO.tagline,
    points: [...PRO.outcomes],
    ctaLabel: 'Get Pro',
    ctaHref: '/account?plan=pro_annual',
    primary: true,
  },
  {
    id: 'growth',
    name: GROWTH.name,
    priceInr: formatMoney(GROWTH.priceInr.annual, 'INR'),
    priceUsd: formatMoney(GROWTH.priceUsd.annual, 'USD'),
    cadence: 'per month billed yearly · 7-day refund',
    summary: GROWTH.tagline,
    points: [...GROWTH.outcomes],
    ctaLabel: 'Get Growth',
    ctaHref: '/account?plan=growth_annual',
  },
];

export default function SimplePricingPlans() {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  useEffect(() => {
    if (!isIndiaGeo()) setCurrency('USD');
  }, []);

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
        Free tier includes 3 generations per day with no login or card required. Upgrade or cancel anytime from your Account dashboard.
      </p>
    </div>
  );
}
