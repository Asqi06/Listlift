import { useEffect, useState } from 'preact/hooks';
import { trackEvent } from '../../lib/analytics';
import MarketplaceLogo from './MarketplaceLogo';

type ChannelKey = 'amazon' | 'flipkart' | 'etsy' | 'shopify';

interface ChannelDemo {
  id: ChannelKey;
  name: string;
  portalHost: string;
  titleLimit: number;
  titleText: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
  secondaryRatio: number;
  tags: string[];
  portalRows: Array<{ label: string; preview: string }>;
  score: number;
}

const CHANNEL_DEMOS: ChannelDemo[] = [
  {
    id: 'amazon',
    name: 'Amazon',
    portalHost: 'sellercentral.amazon.com/abis/listing',
    titleLimit: 200,
    titleText: 'Hand-Poured Soy Lavender Candle in 8oz Amber Glass Jar, Cotton Wick, 45-Hour Clean Burn for Home Relaxation & Gifting',
    secondaryMetricLabel: 'UTF-8 Search Terms',
    secondaryMetricValue: '238 / 250B',
    secondaryRatio: 0.95,
    tags: ['Rufus intent ready', '5 structured bullets', '0 banned claims'],
    portalRows: [
      { label: 'Item Name (Title)', preview: 'Hand-Poured Soy Lavender Candle in 8oz Amber Glass…' },
      { label: 'Key Product Features', preview: '5 scannable benefit + spec bullets injected' },
      { label: 'Generic Keywords', preview: 'aromatherapy soy jar calm sleep gift bedside (238B)' },
      { label: 'Item Weight & Material', preview: '8 oz · Natural Soy Wax · Amber Glass Jar' },
    ],
    score: 96,
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    portalHost: 'seller.flipkart.com/index.html#dashboard/add-listing',
    titleLimit: 200,
    titleText: 'Natural Soy Wax Lavender Scented Jar Candle (8oz Amber Glass, 45-Hour Clean Burn, Cotton Wick) for Home Decor & Gifting',
    secondaryMetricLabel: 'Catalog Attributes',
    secondaryMetricValue: '11 / 11 fields',
    secondaryRatio: 1,
    tags: ['Catalog specs locked', 'Pack of 1 verified', 'Claim-safe'],
    portalRows: [
      { label: 'Product Title', preview: 'Natural Soy Wax Lavender Scented Jar Candle (8oz…' },
      { label: 'Description & Highlights', preview: '45-hour burn time, pure essential oil, cotton wick' },
      { label: 'Search Keywords', preview: 'lavender jar candle home decor festive gift set' },
      { label: 'Container & Wax Type', preview: 'Glass Jar · Soy Wax · Pack of 1' },
    ],
    score: 95,
  },
  {
    id: 'etsy',
    name: 'Etsy',
    portalHost: 'etsy.com/your/shops/me/tools/listings/create',
    titleLimit: 140,
    titleText: 'Handmade Soy Lavender Candle in 8oz Amber Glass Jar, Natural Cotton Wick Aromatherapy Gift, 45 Hour Clean Burn',
    secondaryMetricLabel: 'Etsy Tag Slots',
    secondaryMetricValue: '13 / 13 tags',
    secondaryRatio: 1,
    tags: ['All 13 tags ≤20c', 'Gift intent hooks', 'Zero repeats'],
    portalRows: [
      { label: 'Listing Title', preview: 'Handmade Soy Lavender Candle in 8oz Amber Glass…' },
      { label: 'About This Item', preview: 'Warm handmade craft story + burn care instructions' },
      { label: 'Tags (13 Slots)', preview: 'soy wax candle, lavender gift, amber jar candle…' },
      { label: 'Materials & Occasion', preview: 'Soy wax, Cotton wick, Amber glass · Housewarming' },
    ],
    score: 97,
  },
  {
    id: 'shopify',
    name: 'Shopify',
    portalHost: 'admin.shopify.com/store/products/new',
    titleLimit: 255,
    titleText: 'Soy Wax Lavender Candle — 8oz Amber Apothecary Glass Jar (45-Hour Clean Burn)',
    secondaryMetricLabel: 'SEO Meta + Alt-Text',
    secondaryMetricValue: '154 / 160c',
    secondaryRatio: 0.96,
    tags: ['Google AI Shopping', 'JSON-LD specs', 'Image alt-text'],
    portalRows: [
      { label: 'Product Title', preview: 'Soy Wax Lavender Candle — 8oz Amber Apothecary…' },
      { label: 'Rich Description', preview: 'Scannable fragrance notes, burn guide & care' },
      { label: 'Search Engine Listing', preview: '60c SEO title + 154c meta description synced' },
      { label: 'Product Tags & Type', preview: 'Soy Candle, Lavender, Home Fragrance · Candles' },
    ],
    score: 96,
  },
];

export default function PipelineShowcase() {
  const [activeId, setActiveId] = useState<ChannelKey>('amazon');
  const [filledStep, setFilledStep] = useState<number>(4);
  const [runNonce, setRunNonce] = useState<number>(0);

  const active = CHANNEL_DEMOS.find((d) => d.id === activeId) ?? CHANNEL_DEMOS[0]!;
  const titleRatio = Math.min(1, active.titleText.length / active.titleLimit);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setFilledStep(4);
      return;
    }

    setFilledStep(0);
    const timers: number[] = [];
    for (let step = 1; step <= 4; step++) {
      timers.push(
        window.setTimeout(() => {
          setFilledStep(step);
        }, step * 190),
      );
    }
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [activeId, runNonce]);

  const selectChannel = (id: ChannelKey) => {
    setActiveId(id);
    trackEvent('pipeline_preview_switch', { channel: id });
  };

  return (
    <div class="ll-pipeline-wrap" data-parallax-scope>
      <style>{`
        .ll-pipeline-wrap {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .ll-pipeline-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 14px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border);
          background: var(--surface);
        }
        .ll-pipeline-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .ll-pipeline-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
          align-items: stretch;
        }
        @media (min-width: 980px) {
          .ll-pipeline-grid {
            grid-template-columns: minmax(0, 0.92fr) 28px minmax(0, 1.16fr) 28px minmax(0, 0.96fr);
            gap: 0;
          }
        }
        .ll-stage-card {
          border-radius: var(--radius-lg);
          border: 1px solid var(--border-strong);
          background: var(--elevated);
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          box-shadow: var(--shadow-md);
        }
        .ll-stage-center {
          border-color: var(--primary);
          box-shadow: inset 0 2px 0 var(--primary), var(--shadow-lg);
        }
        .ll-stage-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--border);
        }
        .ll-stage-kicker {
          font-family: var(--font-mono);
          font-size: 11px;
          color: var(--primary-text);
          font-weight: 500;
        }
        .ll-flow-connector {
          display: none;
          align-items: center;
          justify-content: center;
          color: var(--primary);
        }
        @media (min-width: 980px) {
          .ll-flow-connector {
            display: flex;
          }
        }
        .ll-flow-dash {
          stroke-dasharray: 4 4;
          animation: ll-dash-march 1.4s linear infinite;
        }
        @keyframes ll-dash-march {
          from { stroke-dashoffset: 16; }
          to { stroke-dashoffset: 0; }
        }
        .ll-photo-frame {
          position: relative;
          border-radius: var(--radius-md);
          border: 1px solid var(--border);
          background: var(--subtle);
          padding: 18px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          overflow: hidden;
        }
        .ll-scan-line {
          position: absolute;
          left: 0;
          right: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--primary), transparent);
          opacity: 0.7;
          animation: ll-scan-sweep 3.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
        }
        @keyframes ll-scan-sweep {
          0%, 100% { transform: translateY(14px); opacity: 0.25; }
          50% { transform: translateY(126px); opacity: 0.85; }
        }
        .ll-portal-bar {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 10px;
          border-radius: var(--radius-sm);
          background: var(--subtle);
          border: 1px solid var(--border);
          font-family: var(--font-mono);
          font-size: 11px;
          color: var(--muted);
          overflow: hidden;
        }
        .ll-portal-dots {
          display: inline-flex;
          gap: 4px;
          flex-shrink: 0;
        }
        .ll-portal-dots span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--border-strong);
        }
        .ll-portal-row {
          padding: 9px 11px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border);
          background: var(--surface);
          display: flex;
          flex-direction: column;
          gap: 3px;
          transition:
            border-color 220ms var(--ease-out),
            background-color 220ms var(--ease-out),
            transform 220ms var(--ease-out);
        }
        .ll-portal-row.is-filled {
          border-color: color-mix(in srgb, var(--primary) 42%, var(--border));
          background: var(--primary-soft);
        }
        @media (prefers-reduced-motion: reduce) {
          .ll-flow-dash,
          .ll-scan-line {
            animation: none;
          }
        }
      `}</style>

      {/* Channel Switcher + Replay Controls */}
      <div class="ll-pipeline-toolbar">
        <div class="ll-pipeline-tabs" role="tablist" aria-label="Preview marketplace output">
          {CHANNEL_DEMOS.map((demo) => {
            const selected = demo.id === active.id;
            return (
              <button
                key={demo.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`${demo.name} (≤${demo.titleLimit} chars)`}
                title={demo.name}
                class="chip"
                aria-pressed={selected}
                onClick={() => selectChannel(demo.id)}
              >
                <MarketplaceLogo id={demo.id} height={18} />
                <span class="mono" style={{ fontSize: '11px', opacity: 0.78 }}>
                  ≤{demo.titleLimit}c
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={() => {
              setRunNonce((n) => n + 1);
              trackEvent('pipeline_replay_click', { channel: active.id });
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Replay 1-click Auto-Fill</span>
          </button>
          <a href={`/studio?m=${active.id}`} class="btn btn-primary btn-sm">
            <span>Try with your photo</span>
            <svg class="btn-arrow-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </a>
        </div>
      </div>

      {/* 3 Connected Parallax Depth Stages */}
      <div class="ll-pipeline-grid">
        {/* Stage 01: Photo Input & Visual Extraction */}
        <div class="ll-stage-card ll-spotlight" data-spotlight data-parallax="8">
          <div class="ll-stage-head">
            <span class="ll-stage-kicker">01 / PHOTO INPUT</span>
            <span class="badge badge-neutral mono">512px WebP</span>
          </div>

          <div class="ll-photo-frame">
            <div class="ll-scan-line" aria-hidden="true" />
            {/* Clean Amber Candle SVG Illustration */}
            <svg width="88" height="96" viewBox="0 0 88 96" fill="none" aria-label="Sample amber jar candle illustration">
              <rect x="20" y="28" width="48" height="58" rx="8" fill="#8A5124" fill-opacity="0.22" stroke="var(--text)" stroke-width="1.5" />
              <rect x="24" y="22" width="40" height="8" rx="3" fill="var(--surface)" stroke="var(--text)" stroke-width="1.5" />
              <rect x="28" y="44" width="32" height="26" rx="4" fill="var(--elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
              <line x1="34" y1="53" x2="54" y2="53" stroke="var(--text)" stroke-width="1.4" stroke-linecap="round" />
              <line x1="36" y1="60" x2="52" y2="60" stroke="var(--primary)" stroke-width="1.4" stroke-linecap="round" />
              <path d="M44 10C44 10 49 15.2 49 18.2C49 20.6 46.8 22 44 22C41.2 22 39 20.6 39 18.2C39 15.2 44 10 44 10Z" fill="var(--primary)" fill-opacity="0.85" />
            </svg>
            <span class="mono meta">IMG_4821.jpg · filename ignored</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span class="muted">Material</span>
              <span style={{ fontWeight: 500, color: 'var(--text)' }}>Soy Wax · Amber Glass</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span class="muted">Size & Burn</span>
              <span style={{ fontWeight: 500, color: 'var(--text)' }}>8 oz · 45 hours</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span class="muted">Use Case</span>
              <span style={{ fontWeight: 500, color: 'var(--text)' }}>Relaxation & Gifting</span>
            </div>
          </div>
        </div>

        {/* Animated SVG Connector 1 -> 2 */}
        <div class="ll-flow-connector" aria-hidden="true">
          <svg width="28" height="24" viewBox="0 0 28 24" fill="none">
            <path class="ll-flow-dash" d="M2 12H23" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <path d="M19 7l5 5-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>

        {/* Stage 02: Rule-Checked & AI-Search Pack */}
        <div class="ll-stage-card ll-stage-center ll-spotlight" data-spotlight data-parallax="-10">
          <div class="ll-stage-head">
            <span class="ll-stage-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>02 /</span>
              <span style={{ color: 'var(--text)' }}>
                <MarketplaceLogo id={active.id} height={15} />
              </span>
            </span>
            <span class="badge badge-pass mono">Score {active.score}/100</span>
          </div>

          <div key={active.id} class="ll-value-swap" style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            <div
              style={{
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span class="meta">Generated {active.name} title</span>
                <span class="mono meta" style={{ color: 'var(--primary-text)', fontWeight: 500 }}>
                  {active.titleText.length} / {active.titleLimit}c
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '14px', lineHeight: '21px', fontWeight: 500, color: 'var(--text)' }}>
                {active.titleText}
              </p>
              <div class="meter-track">
                <div class="meter-fill" style={{ transform: `scaleX(${titleRatio})`, background: 'var(--primary)' }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span class="muted">{active.secondaryMetricLabel}</span>
                <span class="mono" style={{ color: 'var(--text)', fontWeight: 500 }}>{active.secondaryMetricValue}</span>
              </div>
              <div class="meter-track">
                <div class="meter-fill" style={{ transform: `scaleX(${active.secondaryRatio})`, background: 'var(--primary)' }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: 'auto' }}>
              {active.tags.map((t) => (
                <span key={t} class="badge badge-pass">{t}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Animated SVG Connector 2 -> 3 */}
        <div class="ll-flow-connector" aria-hidden="true">
          <svg width="28" height="24" viewBox="0 0 28 24" fill="none">
            <path class="ll-flow-dash" d="M2 12H23" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <path d="M19 7l5 5-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>

        {/* Stage 03: Live 1-Click Seller Portal Auto-Fill */}
        <div class="ll-stage-card ll-spotlight" data-spotlight data-parallax="8">
          <div class="ll-stage-head">
            <span class="ll-stage-kicker">03 / 1-CLICK AUTO-FILL</span>
            <span class="badge badge-pass mono">
              {filledStep}/4 filled
            </span>
          </div>

          <div class="ll-portal-bar">
            <span class="ll-portal-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {active.portalHost}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {active.portalRows.map((row, idx) => {
              const filled = idx < filledStep;
              return (
                <div key={row.label} class={`ll-portal-row${filled ? ' is-filled' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text)' }}>{row.label}</span>
                    <span
                      class="mono"
                      style={{
                        fontSize: '11px',
                        color: filled ? 'var(--primary-text)' : 'var(--muted)',
                        fontWeight: 500,
                      }}
                    >
                      {filled ? 'Filled ✓' : 'Queued'}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.preview}
                  </span>
                </div>
              );
            })}
          </div>

          <div class="meta" style={{ marginTop: 'auto', paddingTop: '4px' }}>
            Runs inside your logged-in tab · Zero passwords · 1-click Undo
          </div>
        </div>
      </div>
    </div>
  );
}
