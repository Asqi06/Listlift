import { useRef, useState } from 'preact/hooks';
import { PRODUCT_COUNTS } from '../../data/catalog';
import { trackEvent } from '../../lib/analytics';

type BrowserId = 'chrome' | 'edge' | 'brave' | 'arc';

interface BrowserOption {
  id: BrowserId;
  name: string;
  extensionsUrl: string;
}

const BROWSERS: readonly BrowserOption[] = [
  { id: 'chrome', name: 'Chrome', extensionsUrl: 'chrome://extensions' },
  { id: 'edge', name: 'Edge', extensionsUrl: 'edge://extensions' },
  { id: 'brave', name: 'Brave', extensionsUrl: 'brave://extensions' },
  { id: 'arc', name: 'Arc', extensionsUrl: 'arc://extensions' },
];

const STEPS = [
  {
    num: '01',
    sec: 0,
    title: 'Download & unzip',
    detail: `Extract the ${PRODUCT_COUNTS.extensionSizeKb} KB folder anywhere on your computer.`,
  },
  {
    num: '02',
    sec: 6,
    title: 'Open Extensions',
    detail: 'Paste your browser extensions URL and flip Developer mode on.',
  },
  {
    num: '03',
    sec: 12,
    title: 'Load unpacked & pin',
    detail: 'Pick the unzipped folder and pin the LL icon to your toolbar.',
  },
  {
    num: '04',
    sec: 18,
    title: 'Click inside any portal',
    detail: 'Open your logged-in Add Product page and click LL. Undo anytime.',
  },
] as const;

export default function AutoFillStudioGuide() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [browserId, setBrowserId] = useState<BrowserId>('chrome');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  const activeBrowser = BROWSERS.find((b) => b.id === browserId) ?? BROWSERS[0]!;

  const copyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeBrowser.extensionsUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
      trackEvent('copy', { label: 'extensions_url', browser: activeBrowser.id });
    } catch {}
  };

  const jumpTo = (sec: number, idx: number) => {
    setActiveStep(idx);
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = sec;
    void v.play().catch(() => {});
  };

  return (
    <div class="afg-wrap">
      {/* Asymmetric Hero Split: Headline + Install CTA | Captioned Demo Video */}
      <div class="afg-hero">
        <div class="afg-hero-copy">
          <h1 class="display-serif afg-h1">Fill your seller portal in one click.</h1>
          <p class="afg-sub">
            A tiny {PRODUCT_COUNTS.extensionSizeKb} KB browser add-on that pastes your ListLift
            title, SKU, bullets, description, and tags straight into your logged-in seller form, with
            zero passwords stored and instant Undo.
          </p>
          <div class="afg-cta-row">
            <a
              href="/downloads/listlift-extension.zip"
              download="listlift-extension.zip"
              class="btn btn-primary"
              onClick={() => trackEvent('autofill_click', { action: 'download_zip', source: 'autofill_hero' })}
            >
              Download free extension (.zip)
            </a>
            <a href="/studio" class="afg-link">
              Or just use Copy All in Studio →
            </a>
          </div>
          <p class="meta afg-note">
            Completely optional · Chrome, Edge, Brave, Arc · Direct ZIP install while Chrome Web Store review completes
          </p>
        </div>

        <figure class="afg-video-fig">
          <div class="afg-video-frame">
            <video
              ref={videoRef}
              class="afg-video"
              src="/videos/autofill-walkthrough.mp4"
              poster="/videos/autofill-poster.png"
              controls
              playsInline
              muted
              preload="metadata"
            />
          </div>
          <figcaption class="meta afg-caption">
            24-second setup and live 1-click fill walkthrough
          </figcaption>
        </figure>
      </div>

      {/* Browser Tabs + Horizontal 4-Step Install Stepper */}
      <div class="afg-stepper-band">
        <div class="afg-browser-bar">
          <div class="afg-browser-tabs" role="tablist" aria-label="Choose your browser">
            {BROWSERS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={browserId === b.id}
                class={`afg-br-tab ${browserId === b.id ? 'is-active' : ''}`}
                onClick={() => {
                  setBrowserId(b.id);
                  setCopiedUrl(false);
                }}
              >
                {b.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            class="afg-copy-btn mono"
            onClick={copyExtensionsUrl}
            aria-label={`Copy ${activeBrowser.extensionsUrl}`}
          >
            <span>{activeBrowser.extensionsUrl}</span>
            <strong>{copiedUrl ? 'Copied' : 'Copy URL'}</strong>
          </button>
        </div>

        <ol class="afg-steps">
          {STEPS.map((step, idx) => (
            <li key={step.num} class={`afg-step ${activeStep === idx ? 'is-active' : ''}`}>
              <button type="button" class="afg-step-trigger" onClick={() => jumpTo(step.sec, idx)}>
                <span class="mono afg-step-num">{step.num}</span>
                <strong>{step.title}</strong>
                <span>{step.detail}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <style>{`
        .afg-wrap {
          display: flex;
          flex-direction: column;
          gap: 48px;
        }
        .afg-hero {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 32px;
          align-items: center;
        }
        @media (min-width: 960px) {
          .afg-hero {
            grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
            gap: 48px;
          }
        }
        .afg-h1 {
          margin: 0 0 16px;
          font-size: clamp(38px, 6.2vw, 60px);
          line-height: 1.02;
        }
        .afg-sub {
          margin: 0 0 24px;
          font-size: 17px;
          line-height: 1.55;
          color: var(--text-secondary);
        }
        .afg-cta-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px 20px;
        }
        .afg-link {
          font-size: 15px;
          font-weight: 500;
          color: var(--text);
          text-decoration: underline;
          text-decoration-color: var(--border-strong);
          text-underline-offset: 4px;
        }
        .afg-note {
          margin: 14px 0 0;
        }
        .afg-video-fig {
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .afg-video-frame {
          aspect-ratio: 16 / 9;
          border-radius: var(--radius-md);
          overflow: hidden;
          border: 1px solid var(--border-strong);
          background: var(--obsidian);
          box-shadow: var(--shadow-md);
        }
        .afg-video {
          width: 100%;
          height: 100%;
          display: block;
          object-fit: cover;
        }
        .afg-caption {
          margin: 0;
        }

        .afg-stepper-band {
          border-top: 1px solid var(--border);
          padding-top: 28px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .afg-browser-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .afg-browser-tabs {
          display: inline-flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 4px;
          border-radius: var(--radius-sm);
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .afg-br-tab {
          min-height: 36px;
          padding: 0 14px;
          border: none;
          border-radius: 6px;
          background: transparent;
          color: var(--muted);
          font-family: var(--font-ui);
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
        }
        .afg-br-tab:hover {
          color: var(--text);
        }
        .afg-br-tab.is-active {
          background: var(--elevated);
          color: var(--text);
          box-shadow: var(--shadow-sm);
        }
        .afg-copy-btn {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          min-height: 40px;
          padding: 0 14px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-strong);
          background: var(--elevated);
          color: var(--text-secondary);
          font-size: 13px;
          cursor: pointer;
        }
        .afg-copy-btn strong {
          font-family: var(--font-ui);
          color: var(--text);
          font-weight: 600;
        }
        .afg-steps {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 720px) {
          .afg-steps {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .afg-steps {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .afg-step {
          border-top: 2px solid var(--border);
          transition: border-color var(--dur-fast) var(--ease-out);
        }
        .afg-step.is-active {
          border-top-color: var(--text);
        }
        .afg-step-trigger {
          width: 100%;
          text-align: left;
          padding: 14px 4px 4px;
          border: none;
          background: transparent;
          color: var(--text);
          cursor: pointer;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .afg-step-num {
          font-size: 12px;
          color: var(--muted);
        }
        .afg-step-trigger strong {
          font-size: 15px;
          font-weight: 600;
        }
        .afg-step-trigger span:last-child {
          font-size: 14px;
          line-height: 1.48;
          color: var(--text-secondary);
        }
      `}</style>
    </div>
  );
}
