import { useEffect, useState } from 'preact/hooks';

interface ConsentState {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

const COOKIE_NAME = 'll_cookie_consent';

function readConsent(): ConsentState | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)ll_cookie_consent=([^;]+)/);
    if (!match?.[1]) return null;
    const parsed = JSON.parse(decodeURIComponent(match[1])) as Partial<ConsentState>;
    if (typeof parsed.analytics === 'boolean') {
      return {
        essential: true,
        analytics: parsed.analytics,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // ignore malformed cookie
  }
  return null;
}

function writeConsent(analytics: boolean): ConsentState {
  const state: ConsentState = {
    essential: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  const maxAge = 60 * 60 * 24 * 180;
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(JSON.stringify(state))}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent('listlift:consent-updated', { detail: state }));
  return state;
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalyticsEnabled(existing.analytics);
    }

    const onOpenSettings = () => {
      const current = readConsent();
      setAnalyticsEnabled(current?.analytics ?? false);
      setShowPrefs(true);
      setVisible(true);
    };
    window.addEventListener('listlift:open-cookie-settings', onOpenSettings);
    return () => window.removeEventListener('listlift:open-cookie-settings', onOpenSettings);
  }, []);

  if (!visible) return null;

  const acceptAll = () => {
    writeConsent(true);
    setAnalyticsEnabled(true);
    setVisible(false);
    setShowPrefs(false);
  };

  const essentialOnly = () => {
    writeConsent(false);
    setAnalyticsEnabled(false);
    setVisible(false);
    setShowPrefs(false);
  };

  const savePrefs = () => {
    writeConsent(analyticsEnabled);
    setVisible(false);
    setShowPrefs(false);
  };

  return (
    <aside
      role="region"
      aria-label="Cookie notice"
      class="ll-cookie-bar"
      style={{
        maxWidth: showPrefs ? '400px' : '540px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <p class="muted" style={{ margin: 0, fontSize: '13px', lineHeight: '18px', flex: '1 1 220px' }}>
          Essential storage saves theme and Auto-Fill drafts.{' '}
          <a href="/cookies" style={{ color: 'var(--primary-text)', fontWeight: 500 }}>
            Cookie policy
          </a>
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {!showPrefs && (
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setShowPrefs(true)}>
              Options
            </button>
          )}
          <button type="button" class="btn btn-secondary btn-sm" onClick={essentialOnly}>
            Essential only
          </button>
          <button type="button" class="btn btn-ink btn-sm" onClick={showPrefs ? savePrefs : acceptAll}>
            {showPrefs ? 'Save' : 'Accept'}
          </button>
        </div>
      </div>

      {showPrefs && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '12px',
            borderRadius: '8px',
            background: 'var(--subtle)',
            border: '1px solid var(--border)',
            fontSize: '13px',
          }}
        >
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span>Essential storage (theme and Auto-Fill sync)</span>
            <input type="checkbox" checked disabled aria-label="Essential cookies always active" />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
            <span>Optional analytics (aggregated usage metrics)</span>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled((e.target as HTMLInputElement).checked)}
            />
          </label>
        </div>
      )}
    </aside>
  );
}
