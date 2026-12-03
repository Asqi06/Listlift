import { useEffect, useState } from 'preact/hooks';
import { ADDONS, CREDIT_PACKS, PRODUCT_COUNTS, formatMoney } from '../../data/catalog';
import AuthModal, { type CheckoutTarget } from '../funnel/AuthModal';
import { isIndiaGeo, trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/apiClient';

interface UserData {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  plan: string;
  creditsBalance: number;
  aiImagesBalance: number;
  referralCode: string;
}

const PACK_150 = CREDIT_PACKS[0]!;
const IMAGE_ADDON = ADDONS[0]!;

export default function AccountDashboard() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserData | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [india, setIndia] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{ id: string; productName: string; createdAt: string; markets: number }>
  >([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const loadAccount = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/v1/auth/me');
      if (res.ok) {
        const data = (await res.json()) as { authenticated: boolean; user: UserData | null };
        setUser(data.authenticated ? data.user : null);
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
      const planParam = params.get('plan')?.toLowerCase();
      if (planParam === 'pro' || planParam === 'scale') {
        const cur = isIn ? 'INR' : 'USD';
        setCheckoutTarget({
          itemId: planParam,
          label: planParam === 'pro' ? 'Pro Plan (Monthly)' : 'Scale Plan (Monthly)',
          priceDisplay:
            planParam === 'pro'
              ? isIn
                ? '₹299/mo'
                : '$9/mo'
              : isIn
                ? '₹999/mo'
                : '$29/mo',
          currency: cur,
        });
        setAuthModalOpen(true);
      }
    } catch {}
  }, []);

  const signOut = async () => {
    await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    showToast('Signed out');
  };

  const currency = india ? 'INR' : 'USD';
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

  /* Logged-out state: Single calm header + focused sign-in card + 4 clean benefits beside it */
  if (!user) {
    return (
      <div class="acc-logged-out">
        <div class="acc-sign-card card-elevated">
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
              <span>Track monthly shots included with Pro (10/mo) and Scale (50/mo), or top up 50 extra shots for {imagePrice}.</span>
            </li>
            <li>
              <strong>Saved Studio &amp; Doctor runs</strong>
              <span>Re-open past listings and export CSVs across devices.</span>
            </li>
            <li>
              <strong>Give 50, Get 50 seller referrals</strong>
              <span>Share your personal link to earn 50 bonus credits when a seller activates a plan or pack.</span>
            </li>
          </ol>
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
          .acc-logged-out {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 40px;
            align-items: start;
            padding: 16px 0 32px;
          }
          @media (min-width: 900px) {
            .acc-logged-out {
              grid-template-columns: minmax(0, 6fr) minmax(0, 6fr);
              gap: 56px;
              padding: 32px 0 48px;
            }
          }
          .acc-sign-card {
            display: flex;
            flex-direction: column;
            gap: 18px;
            padding: 28px;
          }
          .acc-h1 {
            margin: 0;
            font-size: clamp(34px, 5vw, 48px);
          }
          .acc-lead {
            margin: 0;
            font-size: 16px;
            line-height: 1.55;
          }
          .acc-sign-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
          }
          .acc-sign-note {
            margin: 0;
            padding-top: 12px;
            border-top: 1px solid var(--border);
          }
          .acc-benefits h2 {
            margin: 0 0 18px;
            font-size: 20px;
          }
          .acc-benefit-list {
            list-style: none;
            margin: 0;
            padding: 0;
            border-top: 1px solid var(--border);
          }
          .acc-benefit-list li {
            padding: 16px 0;
            border-bottom: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          .acc-benefit-list strong {
            font-size: 15px;
            color: var(--text);
          }
          .acc-benefit-list span {
            font-size: 14px;
            color: var(--text-secondary);
            line-height: 1.5;
          }
        `}</style>
      </div>
    );
  }

  /* Logged-in dashboard: plan & renewal, credits, AI images, saved runs, referral, billing history */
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
            {user.plan === 'free'
              ? `${PRODUCT_COUNTS.freeDailyRuns} daily runs · upgrades apply immediately`
              : 'Active · renews automatically unless cancelled'}
          </span>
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
            <h2>Give 50, Get 50 credits</h2>
            <span class="badge badge-pass mono">{user.referralCode}</span>
          </div>
          <p class="muted acc-copy">
            Share your invite link with another seller. They start with 50 bonus credits, and you
            receive 50 never-expiring credits when they activate a plan or credit pack.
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
        <h2>Billing history</h2>
        <div class="acc-billing-empty">
          <p class="muted">
            No Razorpay invoices recorded yet. Receipts and GST invoice links appear here
            automatically after any subscription or credit pack purchase.
          </p>
          <a href="/pricing" class="btn btn-secondary btn-sm">
            View plans &amp; credit packs
          </a>
        </div>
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
