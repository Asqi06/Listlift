import { useEffect, useState } from 'preact/hooks';
import {
  ADDONS,
  CREDIT_PACKS,
  FREE_PLAN,
  GUARANTEES,
  PAID_PLANS,
  PRODUCT_COUNTS,
  formatMoney,
  type CurrencyCode,
} from '../../data/catalog';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';
import AuthModal, { type CheckoutTarget } from './AuthModal';

type VolumeBracket = 'none' | 'starter' | 'pro' | 'growth' | 'agency';

const VOLUME_OPTIONS: readonly { id: VolumeBracket; label: string }[] = [
  { id: 'starter', label: 'Under 100 / mo' },
  { id: 'pro', label: '100 – 400 / mo' },
  { id: 'growth', label: '400 – 1,500 / mo' },
  { id: 'agency', label: '1,500+ / mo' },
];

function CheckMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        marginTop: '3px',
        color: inverted ? '#ff9478' : 'var(--primary-text)',
      }}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function PricingSection() {
  const [billing, setBilling] = useState<'annual' | 'monthly'>('annual');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [volume, setVolume] = useState<VolumeBracket>('none');
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const isIn = isIndiaGeo();
    let activeCur: CurrencyCode = isIn ? 'INR' : 'USD';
    let activeBilling: 'annual' | 'monthly' = 'annual';
    try {
      const params = new URLSearchParams(window.location.search);
      const curParam = params.get('currency')?.toUpperCase();
      if (curParam === 'INR' || curParam === 'USD') {
        activeCur = curParam;
      }
      const billParam = params.get('billing')?.toLowerCase();
      if (billParam === 'monthly' || billParam === 'annual') {
        activeBilling = billParam;
        setBilling(billParam);
      }
      const planParam = params.get('plan')?.toLowerCase() as VolumeBracket | undefined;
      if (planParam && ['starter', 'pro', 'growth', 'agency'].includes(planParam)) {
        setVolume(planParam);
      }
      const checkoutParam = params.get('checkout')?.trim();
      if (checkoutParam) {
        const matchedPlan = PAID_PLANS.find(
          (p) => `${p.id}_annual` === checkoutParam || `${p.id}_monthly` === checkoutParam,
        );
        const matchedPack = CREDIT_PACKS.find((p) => p.id === checkoutParam);
        const matchedAddon = ADDONS.find((a) => a.id === checkoutParam);
        if (matchedPlan) {
          const isAnn = checkoutParam.endsWith('_annual');
          const po = activeCur === 'INR' ? matchedPlan.priceInr : matchedPlan.priceUsd;
          const display = isAnn
            ? `${formatMoney(po.annualTotal, activeCur)}/yr (${formatMoney(po.annual, activeCur)}/mo)`
            : `${formatMoney(po.monthly, activeCur)}/mo`;
          setCheckoutTarget({
            itemId: checkoutParam,
            label: `${matchedPlan.name} (${isAnn ? 'annual' : 'monthly'})`,
            priceDisplay: display,
            currency: activeCur,
          });
          setModalOpen(true);
        } else if (matchedPack) {
          const display = formatMoney(activeCur === 'INR' ? matchedPack.priceInr : matchedPack.priceUsd, activeCur);
          setCheckoutTarget({ itemId: matchedPack.id, label: matchedPack.name, priceDisplay: display, currency: activeCur });
          setModalOpen(true);
        } else if (matchedAddon) {
          const display = activeCur === 'INR' ? matchedAddon.priceInr : matchedAddon.priceUsd;
          setCheckoutTarget({ itemId: matchedAddon.id, label: matchedAddon.name, priceDisplay: display, currency: activeCur });
          setModalOpen(true);
        }
      }
    } catch {}
    setCurrency(activeCur);
    void activeBilling;
  }, []);

  const openCheckout = (itemId: string, label: string, priceDisplay: string) => {
    setCheckoutTarget({ itemId, label, priceDisplay, currency });
    setModalOpen(true);
    trackEvent('upgrade_click', { plan: itemId, currency });
  };

  const isInr = currency === 'INR';

  return (
    <div class="ps-root">
      {/* Top controls: Billing + Currency + Volume selector */}
      <div class="ps-controls">
        <div class="ps-control-left">
          <div class="ll-segmented" role="group" aria-label="Billing period">
            <span
              class="ll-segmented-thumb"
              data-pos={billing === 'annual' ? '0' : '1'}
              aria-hidden="true"
            />
            <button
              type="button"
              class="ll-segmented-btn"
              aria-pressed={billing === 'annual'}
              onClick={() => setBilling('annual')}
            >
              Annual (save up to 25%)
            </button>
            <button
              type="button"
              class="ll-segmented-btn"
              aria-pressed={billing === 'monthly'}
              onClick={() => setBilling('monthly')}
            >
              Monthly
            </button>
          </div>

          <div class="ll-segmented" role="group" aria-label="Currency">
            <span
              class="ll-segmented-thumb"
              data-pos={currency === 'INR' ? '0' : '1'}
              aria-hidden="true"
            />
            <button
              type="button"
              class="ll-segmented-btn"
              aria-pressed={currency === 'INR'}
              onClick={() => setCurrency('INR')}
            >
              INR (₹)
            </button>
            <button
              type="button"
              class="ll-segmented-btn"
              aria-pressed={currency === 'USD'}
              onClick={() => setCurrency('USD')}
            >
              USD ($)
            </button>
          </div>
        </div>

        <div class="ps-volume" role="group" aria-label="How many listings a month">
          <span class="meta">How many listings a month?</span>
          <div class="ps-volume-pills">
            {VOLUME_OPTIONS.map((opt) => {
              const active = volume === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  class={`ps-vol-btn ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setVolume(active ? 'none' : opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Paid Plan Cards */}
      <div class="ps-grid">
        {PAID_PLANS.map((plan) => {
          const isMatch = volume !== 'none' ? volume === plan.id : Boolean(plan.recommended);
          const isDark = Boolean(plan.recommended);
          const priceObj = isInr ? plan.priceInr : plan.priceUsd;
          const displayMonthly = billing === 'annual' ? priceObj.annual : priceObj.monthly;
          const priceStr = formatMoney(displayMonthly, currency);
          const itemId = `${plan.id}_${billing}`;
          const unitCost = isInr ? plan.perListingInr : plan.perListingUsd;
          const billedNote =
            billing === 'annual'
              ? `Billed ${formatMoney(priceObj.annualTotal, currency)}/yr · saves ${formatMoney(priceObj.annualSavings, currency)} vs monthly`
              : 'Billed monthly · cancel anytime';

          return (
            <div
              key={plan.id}
              class={`${isDark ? 'card-ink' : 'card-elevated'} ps-card ${isMatch && volume !== 'none' ? 'is-recommended-match' : ''}`}
            >
              <div class="ps-card-head">
                <div>
                  <h3>{plan.name}</h3>
                  <p class="meta">{plan.tagline}</p>
                </div>
                {volume === plan.id ? (
                  <span class="ps-badge-match">Fits your volume</span>
                ) : plan.recommended ? (
                  <span class="ps-badge-pro">Most picked</span>
                ) : null}
              </div>

              <div class="ps-price-block">
                <div class="ps-price-row">
                  <span class="mono ps-price-num">{priceStr}</span>
                  <span class="meta">/mo</span>
                </div>
                <div class="meta ps-billed">{billedNote}</div>
                <div class={`mono ps-unit ${isDark ? 'is-dark' : ''}`}>
                  {unitCost} · {plan.monthlyListings.toLocaleString('en-IN')}/mo
                </div>
              </div>

              <ul class="ps-features">
                {plan.outcomes.map((item) => (
                  <li key={item}>
                    <CheckMark inverted={isDark} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                class={isDark ? 'btn btn-primary ps-cta' : 'btn btn-secondary ps-cta'}
                onClick={() => {
                  const chargeLabel =
                    billing === 'annual'
                      ? `${formatMoney(priceObj.annualTotal, currency)}/yr (${priceStr}/mo)`
                      : `${priceStr}/mo`;
                  openCheckout(itemId, `${plan.name} (${billing})`, chargeLabel);
                }}
              >
                {plan.cta}
              </button>
            </div>
          );
        })}
      </div>

      {/* Free tier: quiet row right beneath the 4 paid cards */}
      <div class="ps-free-row">
        <div class="ps-free-copy">
          <div class="ps-free-title">
            <strong>{FREE_PLAN.name}: {formatMoney(0, currency)}</strong>
            <span class="badge badge-pass">No signup · no card</span>
          </div>
          <p class="muted">
            {PRODUCT_COUNTS.freeDailyRuns} photo-to-listing runs every day ({PRODUCT_COUNTS.freeChannelsPerRun} marketplaces per run), the {PRODUCT_COUNTS.extensionSizeKb} KB Chrome/Edge Auto-Fill extension, and all {PRODUCT_COUNTS.freeBrowserTools} free browser tools.
          </p>
        </div>
        <a href="/studio" class="btn btn-ink">
          {FREE_PLAN.cta}
        </a>
      </div>

      {/* Dedicated Guarantee Band */}
      <div class="ps-guarantee">
        <div class="ps-guarantee-item">
          <strong>{GUARANTEES.scoreBack}</strong>
          <p>
            Every generated listing is audited 0–100 against channel rules. If a paid run scores
            under 85, that credit is returned to your balance automatically.
          </p>
        </div>
        <div class="ps-guarantee-item">
          <strong>{GUARANTEES.refundWindow}</strong>
          <p>
            Not happy with a paid plan? Write to us within 7 days of checkout for a full refund, with no
            retention hoops. Razorpay UPI, cards, and international cards supported.
          </p>
        </div>
      </div>

      {/* Never-Expiring Credit Packs */}
      <section class="ps-packs" id="credit-packs">
        <div class="ps-section-head">
          <div>
            <h2 class="display-serif">Prefer not to subscribe? Buy credits once.</h2>
            <p class="muted">
              Pay once via Razorpay UPI or cards. Unused credits stay in your account forever with
              no monthly reset.
            </p>
          </div>
        </div>

        <div class="ps-pack-grid">
          {CREDIT_PACKS.map((pack, idx) => {
            const price = formatMoney(isInr ? pack.priceInr : pack.priceUsd, currency);
            const unit = isInr ? pack.perListingInr : pack.perListingUsd;
            const isPrimaryPack = idx === 1;
            return (
              <div key={pack.id} class="card-elevated ps-pack-card">
                <div class="ps-card-head">
                  <div>
                    <h3>{pack.name}</h3>
                    <p class="meta">{pack.summary}</p>
                  </div>
                  <span class="badge badge-neutral">Never expires</span>
                </div>

                <div class="ps-price-row">
                  <span class="mono ps-price-num">{price}</span>
                  <span class="meta">one-time · {unit}</span>
                </div>

                <ul class="ps-features">
                  {pack.features.map((f) => (
                    <li key={f}>
                      <CheckMark />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  class={isPrimaryPack ? 'btn btn-ink ps-cta' : 'btn btn-secondary ps-cta'}
                  onClick={() => openCheckout(pack.id, pack.name, price)}
                >
                  Buy {pack.name} ({price})
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Collapsed Add-Ons */}
      <details class="ps-addons">
        <summary>
          <span>Optional add-ons (extra AI product shots &amp; team seats)</span>
          <span class="mono meta">Expand +</span>
        </summary>
        <div class="ps-addons-body">
          {ADDONS.map((addon) => {
            const priceText = isInr ? addon.priceInr : addon.priceUsd;
            return (
              <div key={addon.id} class="ps-addon-row">
                <div>
                  <strong>{addon.name}</strong>
                  <p class="meta">{addon.detail}</p>
                </div>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  onClick={() => openCheckout(addon.id, addon.name, priceText)}
                >
                  Add ({priceText})
                </button>
              </div>
            );
          })}
        </div>
      </details>

      <AuthModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        checkoutTarget={checkoutTarget}
        resumePath={
          checkoutTarget
            ? `/pricing?checkout=${encodeURIComponent(checkoutTarget.itemId)}&currency=${checkoutTarget.currency}`
            : '/pricing'
        }
        onSuccess={(msg) => {
          setToast(msg);
          setTimeout(() => setToast(null), 3500);
        }}
      />

      {toast && (
        <div class="ll-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <style>{`
        .ps-root {
          display: flex;
          flex-direction: column;
          gap: 28px;
        }
        .ps-controls {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .ps-control-left {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .ps-volume {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px 14px;
          padding-top: 12px;
          border-top: 1px solid var(--border);
        }
        .ps-volume-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .ps-vol-btn {
          min-height: 36px;
          padding: 0 12px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--elevated);
          color: var(--text-secondary);
          font-family: var(--font-ui);
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
        }
        .ps-vol-btn:hover {
          border-color: var(--text);
          color: var(--text);
        }
        .ps-vol-btn.is-active {
          background: var(--ink-btn);
          border-color: var(--ink-btn);
          color: var(--ink-btn-text);
        }
        .ps-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
          align-items: stretch;
        }
        @media (min-width: 720px) {
          .ps-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1120px) {
          .ps-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .ps-card {
          display: flex;
          flex-direction: column;
          gap: 16px;
          transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
        }
        .ps-card.is-recommended-match {
          box-shadow: 0 0 0 2px var(--primary);
        }
        .ps-card-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px;
        }
        .ps-card-head h3 {
          margin: 0 0 4px;
          font-size: 20px;
        }
        .ps-card-head p {
          margin: 0;
        }
        .ps-badge-pro {
          padding: 3px 8px;
          border-radius: 6px;
          background: var(--volt);
          color: var(--volt-ink);
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }
        .ps-badge-match {
          padding: 3px 8px;
          border-radius: 6px;
          background: var(--primary-soft);
          color: var(--primary-text);
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }
        .card-ink .ps-badge-match {
          background: var(--volt);
          color: var(--volt-ink);
        }
        .ps-price-block {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .ps-price-row {
          display: flex;
          align-items: baseline;
          gap: 6px;
          flex-wrap: wrap;
        }
        .ps-price-num {
          font-size: 34px;
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1;
        }
        .ps-billed {
          margin-top: 2px;
        }
        .ps-unit {
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text);
        }
        .ps-unit.is-dark {
          color: var(--volt);
        }
        .ps-features {
          list-style: none;
          margin: 0;
          padding: 16px 0;
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          gap: 10px;
          font-size: 14px;
          line-height: 1.45;
          flex: 1;
        }
        .card-ink .ps-features {
          border-color: var(--obsidian-border);
        }
        .ps-features li {
          display: flex;
          align-items: flex-start;
          gap: 8px;
        }
        .ps-cta {
          width: 100%;
        }

        .ps-free-row {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding: 20px 24px;
          border-radius: var(--radius-md);
          background: var(--surface);
          border: 1px solid var(--border);
        }
        @media (min-width: 820px) {
          .ps-free-row {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
          }
        }
        .ps-free-title {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .ps-free-copy p {
          margin: 6px 0 0;
          font-size: 15px;
          max-width: 62ch;
        }

        .ps-guarantee {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
          padding: 24px 0;
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
        }
        @media (min-width: 768px) {
          .ps-guarantee {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 40px;
          }
        }
        .ps-guarantee-item strong {
          display: block;
          font-size: 16px;
          margin-bottom: 6px;
        }
        .ps-guarantee-item p {
          margin: 0;
          font-size: 14px;
          line-height: 1.55;
          color: var(--text-secondary);
        }

        .ps-packs {
          padding-top: 16px;
        }
        .ps-section-head h2 {
          margin: 0 0 8px;
          font-size: clamp(28px, 3.8vw, 40px);
        }
        .ps-section-head p {
          margin: 0 0 20px;
          font-size: 16px;
          max-width: 56ch;
        }
        .ps-pack-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
        }
        @media (min-width: 760px) {
          .ps-pack-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        .ps-pack-card {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .ps-addons {
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
        }
        .ps-addons summary {
          list-style: none;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 18px 0;
          cursor: pointer;
          font-weight: 500;
          font-size: 15px;
        }
        .ps-addons summary::-webkit-details-marker {
          display: none;
        }
        .ps-addons-body {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding-bottom: 20px;
        }
        .ps-addon-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 16px;
          border-radius: var(--radius-sm);
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .ps-addon-row p {
          margin: 4px 0 0;
        }
      `}</style>
    </div>
  );
}
