import { useEffect, useState } from 'preact/hooks';
import { ADDONS, CREDIT_PACKS, PAID_PLANS, PRODUCT_COUNTS, formatMoney, type CurrencyCode } from '../../data/catalog';
import AuthModal, { type CheckoutTarget } from '../funnel/AuthModal';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/apiClient';

interface SubscriptionData {
  status: string;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  itemId?: string | null;
  billingInterval?: string | null;
}

interface UserData {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  plan: string;
  creditsBalance: number;
  aiImagesBalance: number;
  referralCode: string;
  subscription?: SubscriptionData | null;
}

interface BillingOrder {
  orderId: string;
  itemId: string;
  itemName: string;
  itemType: string;
  amountMinor: number;
  currency: string;
  status: string;
  paymentId: string | null;
  createdAt: string;
}

interface LedgerEntry {
  id: string;
  delta: number;
  kind: string;
  note: string | null;
  createdAt?: string;
  created_at?: string;
}

const PACK_150 = CREDIT_PACKS[0]!;
const IMAGE_ADDON = ADDONS[0]!;

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_link: 'That sign-in link is invalid. Request a fresh link below.',
  expired_link: 'That sign-in link has already been used or expired (links last 15 minutes). Request a new one.',
  google_not_configured: 'Google sign-in is not configured on this environment yet. Use the email link below.',
  google_failed: 'Google sign-in was cancelled or could not complete. Please try again.',
  google_token: 'Could not verify your Google sign-in token. Please try again.',
  google_profile: 'Could not read your Google profile. Please try again.',
  google_email: 'Your Google account needs a verified permanent email address to sign in.',
};

function resolveCheckoutTarget(rawId: string, currency: CurrencyCode): CheckoutTarget | null {
  const clean = rawId.trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    starter: 'starter_annual',
    pro: 'pro_annual',
    growth: 'growth_annual',
    scale: 'growth_annual',
    agency: 'agency_annual',
  };
  const resolved = aliasMap[clean] ?? clean;
  const planMatch = PAID_PLANS.find((p) => `${p.id}_annual` === resolved || `${p.id}_monthly` === resolved);
  if (planMatch) {
    const isAnnual = resolved.endsWith('_annual');
    const prices = currency === 'INR' ? planMatch.priceInr : planMatch.priceUsd;
    const display = isAnnual
      ? `${formatMoney(prices.annualTotal, currency)}/yr (${formatMoney(prices.annual, currency)}/mo)`
      : `${formatMoney(prices.monthly, currency)}/mo`;
    return {
      itemId: resolved,
      label: `${planMatch.name} (${isAnnual ? 'annual' : 'monthly'})`,
      priceDisplay: display,
      currency,
    };
  }
  const packMatch = CREDIT_PACKS.find((p) => p.id === resolved);
  if (packMatch) {
    return {
      itemId: packMatch.id,
      label: packMatch.name,
      priceDisplay: formatMoney(currency === 'INR' ? packMatch.priceInr : packMatch.priceUsd, currency),
      currency,
    };
  }
  const addonMatch = ADDONS.find((a) => a.id === resolved);
  if (addonMatch) {
    return {
      itemId: addonMatch.id,
      label: addonMatch.name,
      priceDisplay: currency === 'INR' ? addonMatch.priceInr : addonMatch.priceUsd,
      currency,
    };
  }
  return null;
}

export default function AccountDashboard() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserData | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [authErrorBanner, setAuthErrorBanner] = useState<string | null>(null);
  const [india, setIndia] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [history, setHistory] = useState<
    Array<{ id: string; productName: string; createdAt: string; markets: number }>
  >([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const loadBillingHistory = async () => {
    try {
      const res = await apiFetch('/api/v1/billing/history');
      if (!res.ok) return;
      const data = (await res.json()) as {
        subscription?: SubscriptionData | null;
        orders?: BillingOrder[];
        ledger?: LedgerEntry[];
      };
      setSubscription(data.subscription ?? null);
      setOrders(data.orders ?? []);
      setLedger(data.ledger ?? []);
    } catch {}
  };

  const loadAccount = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/v1/auth/me');
      if (res.ok) {
        const data = (await res.json()) as { authenticated: boolean; user: UserData | null };
        const loadedUser = data.authenticated ? data.user : null;
        setUser(loadedUser);
        setSubscription(loadedUser?.subscription ?? null);
        if (loadedUser) {
          void loadBillingHistory();
        }
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    const isIn = isIndiaGeo();
    setIndia(isIn);
    void loadAccount();
    try {
      const saved = localStorage.getItem('ll_studio_history');
      if (saved) setHistory(JSON.parse(saved));

      const params = new URLSearchParams(window.location.search);
      const authErr = params.get('auth_error');
      if (authErr) {
        setAuthErrorBanner(AUTH_ERROR_MESSAGES[authErr] || 'Sign-in could not complete. Please try again.');
      }
      const refParam = params.get('ref')?.trim();
      if (refParam) {
        sessionStorage.setItem('ll_ref_code', refParam);
      }
      const curParam = params.get('currency')?.toUpperCase();
      const cur: CurrencyCode = curParam === 'USD' || curParam === 'INR' ? curParam : (isIn ? 'INR' : 'USD');
      const targetId = params.get('checkout') || params.get('plan');
      if (targetId) {
        const resolved = resolveCheckoutTarget(targetId, cur);
        if (resolved) {
          setCheckoutTarget(resolved);
          setAuthModalOpen(true);
        }
      }
    } catch {}
  }, []);

  const signOut = async () => {
    await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    setOrders([]);
    setLedger([]);
    setSubscription(null);
    window.dispatchEvent(new CustomEvent('listlift:auth-changed'));
    showToast('Signed out');
  };

  const cancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await apiFetch('/api/v1/billing/cancel-subscription', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; subscription?: SubscriptionData | null; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not cancel subscription.');
      setSubscription(data.subscription ?? null);
      setCancelConfirm(false);
      showToast('Subscription set to cancel at end of current billing period');
      await loadAccount();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  const currency: CurrencyCode = india ? 'INR' : 'USD';
  const packPrice = formatMoney(india ? PACK_150.priceInr : PACK_150.priceUsd, currency);
  const imagePrice = india ? IMAGE_ADDON.priceInr : IMAGE_ADDON.priceUsd;

  const openBuy = (itemId: string, label: string, priceDisplay: string) => {
    setCheckoutTarget({ itemId, label, priceDisplay, currency });
    setAuthModalOpen(true);
  };

  const referralUrl =
    typeof window !== 'undefined' && user
      ? `${window.location.origin}/account?ref=${encodeURIComponent(user.referralCode)}`
      : '';

  if (loading) {
    return (
      <div class="acc-loading">
        <span class="muted">Checking account session…</span>
      </div>
    );
  }

  /* Logged-out state */
  if (!user) {
    return (
      <div class="acc-logged-out-wrap">
        {authErrorBanner && (
          <div class="acc-error-banner" role="alert">
            <span>{authErrorBanner}</span>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setAuthErrorBanner(null)} aria-label="Dismiss error">
              ✕
            </button>
          </div>
        )}

        <div class="acc-logged-out">
          <div class="acc-sign-panel">
            <span class="ll-label">Account access</span>
            <h1 class="display-serif acc-h1">Sign in without a password.</h1>
            <p class="muted acc-lead">
              Free tools and {PRODUCT_COUNTS.freeDailyRuns} daily Studio runs always work without an
              account. Sign in with Google or an email link only when you want paid plans, credit
              packs, or saved runs.
            </p>
            <div class="acc-sign-actions">
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => {
                  setCheckoutTarget(null);
                  setAuthModalOpen(true);
                }}
              >
                Sign in with Google or email link
              </button>
              <a href="/studio" class="btn btn-secondary">
                Continue free without login
              </a>
            </div>
            <p class="meta acc-sign-note">
              No passwords stored · Cancel or switch plans anytime
            </p>
          </div>

          <div class="acc-benefits">
            <h2>What signing in unlocks</h2>
            <ol class="acc-benefit-list">
              <li>
                <strong>Paid plans &amp; never-expiring credit packs</strong>
                <span>Checkout in INR via Razorpay UPI or cards, or USD globally.</span>
              </li>
              <li>
                <strong>AI studio product shots</strong>
                <span>Track monthly shots included with Pro (10/mo) and Growth (50/mo), or top up 50 extra shots for {imagePrice}.</span>
              </li>
              <li>
                <strong>Saved Studio &amp; Doctor runs</strong>
                <span>Re-open past listings and export CSVs across devices.</span>
              </li>
              <li>
                <strong>Invite sellers, earn 50 credits</strong>
                <span>Friends start with 5 welcome credits, and you earn 50 never-expiring credits when they activate a plan or credit pack.</span>
              </li>
            </ol>
          </div>
        </div>

        <AuthModal
          open={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            void loadAccount();
          }}
          checkoutTarget={checkoutTarget}
          onSuccess={(msg) => {
            showToast(msg);
            void loadAccount();
          }}
        />
        {toast && (
          <div class="ll-toast" role="status">
            {toast}
          </div>
        )}

        <style>{`
          .acc-logged-out-wrap {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          .acc-error-banner {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 16px;
            border-radius: 0;
            background: var(--danger-soft);
            color: var(--danger);
            border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent);
            font-size: 14px;
            font-weight: 500;
          }
          .acc-logged-out {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 44px;
            align-items: start;
            padding: 8px 0 48px;
          }
          @media (min-width: 900px) {
            .acc-logged-out {
              grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
              gap: 64px;
              padding: 24px 0 64px;
            }
          }
          .acc-sign-panel {
            display: flex;
            flex-direction: column;
            gap: 18px;
            padding-top: 22px;
            border-top: 1px solid var(--border-strong);
          }
          .acc-h1 {
            margin: 0;
            font-size: clamp(2.7rem, 5.4vw, 4.1rem);
            line-height: 0.99;
            letter-spacing: -0.04em;
          }
          .acc-lead {
            margin: 0;
            max-width: 48ch;
            font-size: 15.5px;
            line-height: 1.58;
          }
          .acc-sign-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 4px;
          }
          .acc-sign-note {
            margin: 0;
            padding-top: 14px;
            border-top: 1px solid var(--border);
          }
          .acc-benefits {
            padding-top: 22px;
            border-top: 1px solid var(--border-strong);
          }
          .acc-benefits h2 {
            margin: 0 0 18px;
            font-family: var(--font-display);
            font-size: clamp(1.6rem, 2.8vw, 2.1rem);
            font-weight: 400;
            letter-spacing: -0.025em;
          }
          .acc-benefit-list {
            list-style: none;
            margin: 0;
            padding: 0;
            border-top: 1px solid var(--border);
            counter-reset: benefit;
          }
          .acc-benefit-list li {
            counter-increment: benefit;
            display: grid;
            grid-template-columns: 34px minmax(0, 1fr);
            gap: 12px;
            padding: 15px 0;
            border-bottom: 1px solid var(--border);
          }
          .acc-benefit-list li::before {
            content: counter(benefit, decimal-leading-zero);
            font-family: var(--font-mono);
            font-size: 9.5px;
            color: var(--muted);
            padding-top: 3px;
          }
          .acc-benefit-list strong {
            font-size: 14.5px;
            font-weight: 500;
            color: var(--text);
          }
          .acc-benefit-list span {
            grid-column: 2;
            margin-top: 3px;
            font-size: 13px;
            color: var(--text-secondary);
            line-height: 1.52;
          }
        `}</style>
      </div>
    );
  }

  const isPaidActive = user.plan !== 'free';
  const periodEndFormatted = subscription?.periodEnd ? subscription.periodEnd.slice(0, 10) : null;

  /* Logged-in dashboard */
  return (
    <div class="acc-dash">
      <header class="operate-head">
        <div>
          <h1>Account &amp; Credits</h1>
          <p class="operate-lead">{user.email}</p>
        </div>
        <div class="operate-head-meta">
          <a href="/pricing" class="btn btn-secondary btn-sm">
            Change plan
          </a>
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </header>

      {/* Top KPI Row */}
      <div class="acc-kpi-grid">
        <div class="card-elevated acc-kpi">
          <span class="meta">Active plan</span>
          <strong class="acc-kpi-val" style={{ textTransform: 'capitalize' }}>
            {user.plan}
          </strong>
          <span class="meta">
            {!isPaidActive
              ? `${PRODUCT_COUNTS.freeDailyRuns} daily runs · upgrades apply immediately`
              : subscription?.cancelAtPeriodEnd || subscription?.status === 'cancelled'
                ? `Cancelled · access active until ${periodEndFormatted || 'period end'}`
                : periodEndFormatted
                  ? `Active until ${periodEndFormatted}`
                  : 'Active plan'}
          </span>
          {isPaidActive && !subscription?.cancelAtPeriodEnd && subscription?.status !== 'cancelled' && (
            <div style={{ marginTop: '4px' }}>
              {!cancelConfirm ? (
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => setCancelConfirm(true)}>
                  Cancel subscription
                </button>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    disabled={cancelling}
                    onClick={() => void cancelSubscription()}
                  >
                    {cancelling ? 'Cancelling…' : 'Confirm cancel'}
                  </button>
                  <button type="button" class="btn btn-ghost btn-sm" onClick={() => setCancelConfirm(false)}>
                    Keep plan
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div class="card acc-kpi">
          <span class="meta">Listing credits (never expire)</span>
          <strong class="mono acc-kpi-val">{user.creditsBalance}</strong>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => openBuy('pack_150', PACK_150.name, packPrice)}
          >
            + Add 150 credits ({packPrice})
          </button>
        </div>

        <div class="card acc-kpi">
          <span class="meta">AI studio product shots</span>
          <strong class="mono acc-kpi-val">{user.aiImagesBalance}</strong>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => openBuy('addon_images_50', IMAGE_ADDON.name, imagePrice)}
          >
            + Add 50 shots ({imagePrice})
          </button>
        </div>
      </div>

      {/* Saved Runs + Referral */}
      <div class="acc-two-col">
        <section class="card acc-section">
          <div class="acc-section-top">
            <h2>Saved Studio runs</h2>
            <a href="/studio" class="btn btn-primary btn-sm">
              New photo run
            </a>
          </div>
          {history.length > 0 ? (
            <ul class="acc-runs-list">
              {history.slice(0, 6).map((h) => (
                <li key={h.id}>
                  <span>{h.productName}</span>
                  <span class="mono meta">{h.markets} channels</span>
                </li>
              ))}
            </ul>
          ) : (
            <p class="muted acc-empty">
              No saved Studio runs in this browser yet. Generate a listing in Studio to keep quick
              access here.
            </p>
          )}
        </section>

        <section class="card acc-section">
          <div class="acc-section-top">
            <h2>Invite sellers, earn 50 credits</h2>
            <span class="badge badge-pass mono">{user.referralCode}</span>
          </div>
          <p class="muted acc-copy">
            Share your invite link with another seller. They receive 5 welcome credits on signup, and
            you receive 50 never-expiring credits when they activate any plan or credit pack.
          </p>
          <div class="acc-ref-row">
            <input class="input mono" readOnly value={referralUrl} style={{ fontSize: '13px' }} />
            <button
              type="button"
              class="btn btn-ink btn-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(referralUrl);
                  trackEvent('referral_sent', { code: user.referralCode });
                  showToast('Referral link copied');
                } catch {}
              }}
            >
              Copy link
            </button>
          </div>
        </section>
      </div>

      {/* Billing History */}
      <section class="acc-billing">
        <div class="acc-section-top" style={{ marginBottom: '12px' }}>
          <h2 style={{ margin: 0 }}>Billing history</h2>
          <a href="/pricing" class="btn btn-secondary btn-sm">
            View plans &amp; credit packs
          </a>
        </div>
        {orders.length > 0 ? (
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Item</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payment ID</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => (
                  <tr key={ord.orderId}>
                    <td class="mono meta" style={{ whiteSpace: 'nowrap' }}>{ord.createdAt.slice(0, 10)}</td>
                    <td style={{ fontWeight: 500, color: 'var(--text)' }}>{ord.itemName}</td>
                    <td class="mono">
                      {formatMoney(Math.round(ord.amountMinor / 100), ord.currency === 'USD' ? 'USD' : 'INR')}
                    </td>
                    <td>
                      <span
                        class={`badge ${
                          ord.status === 'paid'
                            ? 'badge-pass'
                            : ord.status === 'failed' || ord.status === 'refunded'
                              ? 'badge-fail'
                              : 'badge-neutral'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td class="mono meta">{ord.paymentId || ord.orderId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div class="acc-billing-empty">
            <p class="muted">
              No Razorpay invoices recorded yet. Receipts and payment IDs appear here automatically
              after any subscription or credit pack purchase.
            </p>
          </div>
        )}

        {ledger.length > 0 && (
          <details style={{ marginTop: '14px' }}>
            <summary class="meta" style={{ cursor: 'pointer', fontWeight: 500 }}>
              Recent credit ledger ({ledger.length} entries)
            </summary>
            <div class="table-wrap" style={{ marginTop: '10px' }}>
              <table class="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.slice(0, 10).map((entry) => (
                    <tr key={entry.id}>
                      <td class="mono meta">{(entry.createdAt || entry.created_at || '').slice(0, 10)}</td>
                      <td>{entry.note || entry.kind}</td>
                      <td class={`mono ${entry.delta >= 0 ? '' : 'muted'}`} style={{ fontWeight: 600 }}>
                        {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <AuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          void loadAccount();
        }}
        checkoutTarget={checkoutTarget}
        onSuccess={(msg) => {
          showToast(msg);
          void loadAccount();
        }}
      />
      {toast && (
        <div class="ll-toast" role="status">
          {toast}
        </div>
      )}

      <style>{`
        .acc-loading {
          padding: 48px 0;
          text-align: center;
        }
        .acc-dash {
          display: flex;
          flex-direction: column;
          gap: 28px;
        }
        .acc-kpi-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
        }
        @media (min-width: 760px) {
          .acc-kpi-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        .acc-kpi {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .acc-kpi-val {
          font-size: 30px;
          font-weight: 600;
          line-height: 1.1;
          color: var(--text);
        }
        .acc-two-col {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
        }
        @media (min-width: 860px) {
          .acc-two-col {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        .acc-section {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .acc-section-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .acc-section-top h2 {
          margin: 0;
          font-size: 18px;
        }
        .acc-copy,
        .acc-empty {
          margin: 0;
          font-size: 14px;
          line-height: 1.55;
        }
        .acc-runs-list {
          list-style: none;
          margin: 0;
          padding: 0;
          border-top: 1px solid var(--border);
        }
        .acc-runs-list li {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 0;
          border-bottom: 1px solid var(--border);
          font-size: 14px;
        }
        .acc-ref-row {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .acc-ref-row .input {
          flex: 1 1 200px;
        }
        .acc-billing {
          padding-top: 20px;
          border-top: 1px solid var(--border);
        }
        .acc-billing h2 {
          margin: 0 0 12px;
          font-size: 18px;
        }
        .acc-billing-empty {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 18px 20px;
          border-radius: var(--radius-md);
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .acc-billing-empty p {
          margin: 0;
          font-size: 14px;
          max-width: 58ch;
        }
      `}</style>
    </div>
  );
}
