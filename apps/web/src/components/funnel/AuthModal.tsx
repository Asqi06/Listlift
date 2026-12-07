import { useEffect, useState } from 'preact/hooks';
import { trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/apiClient';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export interface CheckoutTarget {
  itemId: string;
  label: string;
  priceDisplay: string;
  currency: 'INR' | 'USD';
}

interface Props {
  open: boolean;
  onClose: () => void;
  checkoutTarget?: CheckoutTarget | null;
  resumePath?: string;
  onSuccess?: (message: string) => void;
}

interface AuthStatus {
  authenticated: boolean;
  devUnlimited?: boolean;
  user?: { email: string; name?: string | null; plan: string; creditsBalance: number; aiImagesBalance: number } | null;
  providers?: { google: boolean; magicLink: boolean; razorpay: boolean };
}

let razorpayLoadPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!razorpayLoadPromise) {
    razorpayLoadPromise = new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => {
          razorpayLoadPromise = null;
          resolve(false);
        }, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => {
        razorpayLoadPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }
  return razorpayLoadPromise;
}

function readStoredReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim();
    if (fromUrl) {
      sessionStorage.setItem('ll_ref_code', fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem('ll_ref_code')?.trim() || '';
  } catch {
    return '';
  }
}

export default function AuthModal({ open, onClose, checkoutTarget, resumePath, onSuccess }: Props) {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [devLoginUrl, setDevLoginUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [devOrder, setDevOrder] = useState<{
    orderId: string;
    devPaymentId: string;
    devSignature: string;
    amount: number;
    currency: string;
    itemName: string;
  } | null>(null);
  const [pendingVerify, setPendingVerify] = useState<{
    orderId: string;
    paymentId: string;
    signature: string;
  } | null>(null);
  const [paying, setPaying] = useState(false);

  const fetchAuth = async () => {
    setLoadingAuth(true);
    try {
      const res = await apiFetch('/api/v1/auth/me');
      if (res.ok) {
        const data = (await res.json()) as AuthStatus;
        setAuth(data);
        setLoadingAuth(false);
        return data;
      }
    } catch {}
    setAuth({ authenticated: false });
    setLoadingAuth(false);
    return null;
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setDevOrder(null);
    setPendingVerify(null);
    setPaying(false);
    void fetchAuth();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const targetNextRaw =
    resumePath ||
    (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/account');
  const nextUrl = encodeURIComponent(targetNextRaw);
  const refCode = readStoredReferralCode();

  const notifyAuthChanged = () => {
    window.dispatchEvent(new CustomEvent('listlift:auth-changed'));
  };

  const verifyOrderOnServer = async (payload: { orderId: string; paymentId: string; signature: string }) => {
    setPaying(true);
    setErrorMsg(null);
    try {
      const verify = await apiFetch('/api/v1/billing/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await verify.json()) as { ok?: boolean; error?: string };
      if (!verify.ok || !data.ok) {
        setPendingVerify(payload);
        throw new Error(data.error || 'Payment captured but verification needs retry.');
      }
      setPendingVerify(null);
      trackEvent('subscribe', { item: checkoutTarget?.itemId ?? 'unknown' });
      notifyAuthChanged();
      onSuccess?.(`${checkoutTarget?.label || 'Plan'} activated on your account!`);
      onClose();
    } catch (err) {
      setPendingVerify(payload);
      setErrorMsg(err instanceof Error ? err.message : 'Payment verification failed. Click Retry Verification below.');
    } finally {
      setPaying(false);
    }
  };

  const sendMagicLink = async (e: Event) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    setErrorMsg(null);
    setDevLoginUrl(null);
    try {
      const res = await apiFetch('/api/v1/auth/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          redirectTo: targetNextRaw,
          ...(refCode ? { referralCode: refCode } : {}),
        }),
      });
      const data = (await res.json()) as { message?: string; devLoginUrl?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not create sign-in link.');
      setStatusMsg(data.message || 'Check your inbox for your passwordless sign-in link.');
      if (data.devLoginUrl) setDevLoginUrl(data.devLoginUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSending(false);
    }
  };

  const startRazorpayCheckout = async () => {
    if (!checkoutTarget) return;
    setPaying(true);
    setErrorMsg(null);
    trackEvent('checkout_start', { item: checkoutTarget.itemId, currency: checkoutTarget.currency });
    try {
      const res = await apiFetch('/api/v1/billing/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: checkoutTarget.itemId, currency: checkoutTarget.currency }),
      });
      const data = (await res.json()) as {
        error?: string;
        requiresAuth?: boolean;
        devCheckout?: boolean;
        keyId?: string;
        orderId?: string;
        devPaymentId?: string;
        devSignature?: string;
        amount?: number;
        currency?: string;
        item?: { name: string };
        prefill?: { email: string; name: string };
      };

      if (!res.ok) {
        if (data.requiresAuth) {
          setAuth((prev) => ({ ...(prev ?? {}), authenticated: false }));
        }
        throw new Error(data.error || 'Could not start checkout.');
      }

      if (data.devCheckout && data.orderId && data.devPaymentId && data.devSignature) {
        setDevOrder({
          orderId: data.orderId,
          devPaymentId: data.devPaymentId,
          devSignature: data.devSignature,
          amount: data.amount ?? 0,
          currency: data.currency ?? checkoutTarget.currency,
          itemName: data.item?.name ?? checkoutTarget.label,
        });
        setPaying(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !data.keyId || !data.orderId) {
        throw new Error('Could not load Razorpay Checkout. Please retry.');
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'ListLift',
        description: data.item?.name || checkoutTarget.label,
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: '#C94A29' },
        modal: {
          ondismiss: () => {
            setPaying(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          await verifyOrderOnServer({
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        },
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error.');
      setPaying(false);
    }
  };

  const completeDevSandboxPayment = async () => {
    if (!devOrder) return;
    await verifyOrderOnServer({
      orderId: devOrder.orderId,
      paymentId: devOrder.devPaymentId,
      signature: devOrder.devSignature,
    });
  };

  const googleAvailable = auth?.providers?.google !== false;
  const magicAvailable = auth?.providers?.magicLink !== false;
  const razorpayAvailable = Boolean(auth?.providers?.razorpay || auth?.devUnlimited);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={checkoutTarget ? `Checkout: ${checkoutTarget.label}` : 'Sign in to ListLift'}
      data-lenis-prevent
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(18, 18, 16, 0.62)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class="card-elevated"
        style={{
          width: 'min(460px, 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxShadow: 'inset 0 2px 0 var(--primary), var(--shadow-xl)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <span class="mono meta" style={{ color: 'var(--primary-text)', fontWeight: 500 }}>
              {auth?.authenticated ? (checkoutTarget ? 'RAZORPAY SECURE CHECKOUT' : 'SIGNED IN') : 'PASSWORDLESS SIGN-IN'}
            </span>
            <h3 style={{ margin: '4px 0 0', fontSize: '20px' }}>
              {checkoutTarget ? checkoutTarget.label : 'Sign in to ListLift'}
            </h3>
            {checkoutTarget && (
              <div class="mono meta" style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                {checkoutTarget.priceDisplay} · UPI, Cards, NetBanking &amp; International
              </div>
            )}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {loadingAuth ? (
          <div style={{ padding: '20px 0', textAlign: 'center' }} class="muted">
            Checking session…
          </div>
        ) : !auth?.authenticated ? (
          <>
            <p class="muted" style={{ margin: 0, fontSize: '13.5px', lineHeight: '20px' }}>
              Free tools and daily Studio runs never need an account. Sign in only to activate paid plans, never-expiring credit packs, or saved workspaces, zero passwords required.
            </p>

            {googleAvailable && (
              <a
                href={`/api/v1/auth/google?next=${nextUrl}${refCode ? `&ref=${encodeURIComponent(refCode)}` : ''}`}
                class="btn btn-secondary"
                style={{ width: '100%', gap: '10px' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Continue with Google</span>
              </a>
            )}

            {googleAvailable && magicAvailable && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
                <span class="meta">or passwordless email link</span>
                <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              </div>
            )}

            {magicAvailable ? (
              <form onSubmit={sendMagicLink} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input
                  type="email"
                  required
                  class="input"
                  placeholder="you@yourstore.com"
                  value={email}
                  onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                />
                <button type="submit" class="btn btn-primary" disabled={sending} style={{ width: '100%' }}>
                  {sending ? 'Sending link…' : 'Send instant sign-in link'}
                </button>
              </form>
            ) : !googleAvailable ? (
              <div class="meta">
                Sign-in providers are currently offline on this preview. All 12 free tools and daily Studio runs remain available without an account.
              </div>
            ) : null}

            {statusMsg && (
              <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--primary-soft)', color: 'var(--text)', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span>{statusMsg}</span>
                {devLoginUrl && (
                  <a href={devLoginUrl} class="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>
                    Sign in now (Local Dev)
                  </a>
                )}
              </div>
            )}
          </>
        ) : !checkoutTarget ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--subtle)', fontSize: '13.5px' }}>
              Signed in as <strong>{auth.user?.email}</strong> · Plan:{' '}
              <span class="badge badge-pass" style={{ textTransform: 'capitalize' }}>{auth.user?.plan}</span>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <a href="/account" class="btn btn-primary" style={{ flex: 1 }} onClick={onClose}>
                Open Account Dashboard
              </a>
              <button type="button" class="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--subtle)', fontSize: '13px' }}>
              Signed in as <strong>{auth.user?.email}</strong> · Current plan:{' '}
              <span class="badge badge-pass" style={{ textTransform: 'capitalize' }}>{auth.user?.plan}</span>
            </div>

            {pendingVerify ? (
              <button
                type="button"
                class="btn btn-primary"
                disabled={paying}
                onClick={() => void verifyOrderOnServer(pendingVerify)}
                style={{ width: '100%' }}
              >
                {paying ? 'Verifying payment…' : 'Retry Payment Verification'}
              </button>
            ) : devOrder ? (
              <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--primary)', background: 'var(--primary-soft)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>
                  Local Razorpay Sandbox Order Ready ({devOrder.orderId})
                </div>
                <div class="meta">
                  Instant simulated payment for local development testing.
                </div>
                <button type="button" class="btn btn-primary" disabled={paying} onClick={() => void completeDevSandboxPayment()}>
                  {paying ? 'Verifying…' : `Complete Sandbox Payment (${checkoutTarget.priceDisplay})`}
                </button>
              </div>
            ) : razorpayAvailable ? (
              <button type="button" class="btn btn-primary" disabled={paying} onClick={() => void startRazorpayCheckout()} style={{ width: '100%' }}>
                {paying ? 'Processing Checkout…' : `Pay ${checkoutTarget.priceDisplay} via Razorpay`}
              </button>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div class="muted" style={{ fontSize: '13px' }}>
                  Online Razorpay checkout is being finalized on this deployment. Request instant activation or invoice billing below.
                </div>
                <a href={`/contact?plan=${encodeURIComponent(checkoutTarget.itemId.split('_')[0] || 'pro')}`} class="btn btn-primary">
                  Request Instant Plan Activation
                </a>
              </div>
            )}

            <div class="meta" style={{ textAlign: 'center' }}>
              7-day full refund guarantee · Score 85+ or credit back
            </div>
          </div>
        )}

        {errorMsg && (
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--danger-soft)', color: 'var(--danger)', fontSize: '13px' }}>
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
