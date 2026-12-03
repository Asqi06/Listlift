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
  onSuccess?: (message: string) => void;
}

interface AuthStatus {
  authenticated: boolean;
  user?: { email: string; name?: string | null; plan: string; creditsBalance: number; aiImagesBalance: number } | null;
  providers?: { google: boolean; magicLink: boolean; razorpay: boolean };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export default function AuthModal({ open, onClose, checkoutTarget, onSuccess }: Props) {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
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
  const [paying, setPaying] = useState(false);

  const fetchAuth = async () => {
    try {
      const res = await apiFetch('/api/v1/auth/me');
      if (res.ok) {
        const data = (await res.json()) as AuthStatus;
        setAuth(data);
        return data;
      }
    } catch {}
    return null;
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setDevOrder(null);
    void fetchAuth();
  }, [open]);

  if (!open) return null;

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
          redirectTo: window.location.pathname + window.location.search,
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
          setAuth({ authenticated: false });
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
        theme: { color: '#0F6A4A' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verify = await apiFetch('/api/v1/billing/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          });
          if (verify.ok) {
            trackEvent('subscribe', { item: checkoutTarget.itemId });
            onSuccess?.(`${checkoutTarget.label} activated!`);
            onClose();
          } else {
            setErrorMsg('Payment captured but verification needs retry. Check your Account page.');
          }
        },
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error.');
    } finally {
      setPaying(false);
    }
  };

  const completeDevSandboxPayment = async () => {
    if (!devOrder || !checkoutTarget) return;
    setPaying(true);
    setErrorMsg(null);
    try {
      const verify = await apiFetch('/api/v1/billing/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: devOrder.orderId,
          paymentId: devOrder.devPaymentId,
          signature: devOrder.devSignature,
        }),
      });
      const data = (await verify.json()) as { ok?: boolean; error?: string };
      if (!verify.ok || !data.ok) throw new Error(data.error || 'Verification failed.');
      trackEvent('subscribe', { item: checkoutTarget.itemId });
      onSuccess?.(`${checkoutTarget.label} activated on your account!`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sandbox payment failed.');
    } finally {
      setPaying(false);
    }
  };

  const nextUrl = encodeURIComponent(
    typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/account',
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or checkout"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(22, 21, 19, 0.58)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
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
          boxShadow: 'inset 0 2px 0 var(--primary), var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <span class="mono meta" style={{ color: 'var(--primary-text)', fontWeight: 500 }}>
              {auth?.authenticated ? 'RAZORPAY SECURE CHECKOUT' : 'PASSWORDLESS SIGN-IN'}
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

        {!auth?.authenticated ? (
          <>
            <p class="muted" style={{ margin: 0, fontSize: '13px', lineHeight: '20px' }}>
              Free tools and daily Studio runs never need an account. Sign in only to activate paid plans, never-expiring credit packs, or saved workspaces — zero passwords required.
            </p>

            <a
              href={`/api/v1/auth/google?next=${nextUrl}`}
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              <span class="meta">or passwordless email link</span>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>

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
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--subtle)', fontSize: '13px' }}>
              Signed in as <strong>{auth.user?.email}</strong> · Current plan:{' '}
              <span class="badge badge-pass" style={{ textTransform: 'capitalize' }}>{auth.user?.plan}</span>
            </div>

            {devOrder ? (
              <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--primary)', background: 'var(--primary-soft)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 500 }}>
                  Local Razorpay Sandbox Order Ready ({devOrder.orderId})
                </div>
                <div class="meta">
                  Configure RAZORPAY_KEY_ID &amp; RAZORPAY_KEY_SECRET in Cloudflare secrets for live UPI/card checkout.
                </div>
                <button type="button" class="btn btn-primary" disabled={paying} onClick={() => void completeDevSandboxPayment()}>
                  {paying ? 'Verifying…' : `Simulate Razorpay Payment (${checkoutTarget?.priceDisplay})`}
                </button>
              </div>
            ) : (
              <button type="button" class="btn btn-primary" disabled={paying} onClick={() => void startRazorpayCheckout()} style={{ width: '100%' }}>
                {paying ? 'Preparing Razorpay Checkout…' : `Pay ${checkoutTarget?.priceDisplay || ''} via Razorpay`}
              </button>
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
