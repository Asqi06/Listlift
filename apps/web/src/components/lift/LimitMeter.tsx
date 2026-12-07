import { trackEvent } from '../../lib/analytics';
import { PLANS, PRODUCT_COUNTS } from '../../data/catalog';

interface Props {
  used: number;
  limit: number;
  label?: string;
}

const PRO_PLAN = PLANS.find((p) => p.id === 'pro')!;

export default function LimitMeter({ used, limit, label = 'free Studio runs' }: Props) {
  const remaining = Math.max(0, limit - used);
  const pct = Math.min(100, Math.round((remaining / Math.max(1, limit)) * 100));
  const isEmpty = remaining === 0;
  const isInr =
    typeof navigator !== 'undefined' &&
    ((navigator.language || '').toLowerCase().includes('en-in') ||
      (Intl.DateTimeFormat().resolvedOptions().timeZone || '').includes('Kolkata'));
  const proAnnualMonthly = isInr
    ? `₹${PRO_PLAN.priceInr.annual}/mo`
    : `$${PRO_PLAN.priceUsd.annual}/mo`;

  if (isEmpty) {
    return (
      <div
        class="card"
        style={{
          borderColor: 'var(--primary)',
          background: 'var(--surface)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 16px',
        }}
      >
        <div style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--text)' }}>
          <strong style={{ fontWeight: 500 }}>Daily free runs reached (0/{limit} left).</strong>{' '}
          <span class="muted">
            Resets at 00:00 UTC. You can still copy your output below, or switch to Pro Annual ({proAnnualMonthly}) for {PRO_PLAN.monthlyListings} listings/mo across all {PRODUCT_COUNTS.marketplaces} channels.
          </span>
        </div>
        <a
          href="/pricing?plan=pro&billing=annual"
          class="btn btn-primary btn-sm"
          onClick={() => trackEvent('upgrade_click', { source: 'limit_meter_soft_paywall' })}
        >
          Start Pro Annual
        </a>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 12px',
        borderRadius: '8px',
        border: '1px solid var(--border)',
        background: 'var(--surface)',
        fontSize: '12px',
      }}
    >
      <span class="mono" style={{ fontWeight: 500, color: remaining === 1 ? 'var(--warning)' : 'var(--text)' }}>
        {remaining}/{limit}
      </span>
      <span class="muted">{label} left</span>
      <span
        aria-hidden="true"
        style={{
          width: '48px',
          height: '4px',
          borderRadius: '4px',
          background: 'var(--subtle)',
          overflow: 'hidden',
          display: 'inline-block',
        }}
      >
        <span
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            borderRadius: '4px',
            background: remaining === 1 ? 'var(--warning)' : 'var(--primary)',
            transformOrigin: 'left center',
            transform: `scaleX(${pct / 100})`,
            transition: 'transform 200ms var(--ease-out)',
          }}
        />
      </span>
      {remaining === 1 && (
        <a
          href="/pricing"
          style={{ color: 'var(--primary-text)', fontWeight: 500 }}
          onClick={() => trackEvent('upgrade_click', { source: 'limit_meter_last_run' })}
        >
          Go Pro
        </a>
      )}
    </div>
  );
}
