import { useEffect, useState } from 'preact/hooks';

const FAN_CARDS = [
  { label: 'Flipkart', cap: '200ch', accent: false },
  { label: 'Amazon', cap: '250B', accent: false },
  { label: '9×', cap: 'Portals', accent: true },
  { label: 'Meesho', cap: '180ch', accent: false },
  { label: 'Shopify', cap: 'SEO', accent: false },
];

const CAT_ROW_A = [
  { name: 'Apparel & Ethnic', meta: 'HSN 6205 · Fit & fabric' },
  { name: 'Home & Kitchen', meta: 'Dimensions · Capacity' },
  { name: 'Electronics', meta: 'Wattage · Connectors' },
  { name: 'Beauty & Care', meta: 'Claim-safe · Net vol.' },
];

const CAT_ROW_B = [
  { name: 'Jewellery', meta: 'Plating · Occasion' },
  { name: 'Handmade & Craft', meta: '13 Etsy tags ≤ 20ch' },
  { name: 'Footwear & Bags', meta: 'Size-color SKU matrix' },
  { name: 'Everyday & Bulk', meta: 'EAN-13 · Box weight' },
];

const SUITE_ROWS = [
  {
    name: 'Listing Studio',
    tag: '3 free runs/day',
    href: '/studio',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L6 18" />
      </svg>
    ),
  },
  {
    name: '1-Click Auto-Fill',
    tag: '8 KB · Undo',
    href: '/autofill',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  {
    name: 'Listing Doctor',
    tag: 'Live URL audit',
    href: '/doctor',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    name: 'Cross-List CSV',
    tag: 'Up to 500 SKUs',
    href: '/cross-list',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </svg>
    ),
  },
  {
    name: '12 Free Seller Tools',
    tag: 'Browser utilities',
    href: '/tools/',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
];

export default function LuminousBentoGrid() {
  const [activeTool, setActiveTool] = useState(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveTool((prev) => (prev + 1) % SUITE_ROWS.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div class="lb-grid" data-stagger>
      {/* CARD 1: 9 Marketplaces Fanned Spotlight Stack */}
      <article class="lb-card lb-span-6 ll-glow-card">
        <div class="lb-visual lb-fan-stage" aria-hidden="true">
          <div class="lb-spotlight lb-spot-warm" />
          <div class="lb-fan-row">
            {FAN_CARDS.map((card, i) => (
              <div
                key={card.label}
                class={`lb-fan-tile ${card.accent ? 'is-center' : ''} lb-fan-${i}`}
              >
                <div class="lb-fan-dots">
                  <span />
                  <span />
                  <span />
                </div>
                {card.accent ? (
                  <div class="lb-fan-hero-num">{card.label}</div>
                ) : (
                  <div class="lb-fan-bars">
                    <span class="lb-bar-a" />
                    <span class="lb-bar-b" />
                  </div>
                )}
                <div class="lb-fan-foot">
                  <span>{card.label === '9×' ? '9 Channels' : card.label}</span>
                  {card.accent && <span class="mono">Verified</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div class="lb-copy">
          <h3>9 Marketplaces, Exact Limits</h3>
          <p>
            Flipkart, Meesho, Amazon, Shopify, Etsy, eBay, Walmart, Shopee, and custom stores, each formatted to its real title cap and UTF-8 byte budget.
          </p>
        </div>
      </article>

      {/* CARD 2: 8 Product Categories Dual Marquee + Frosted Pill */}
      <article class="lb-card lb-span-6 ll-glow-card">
        <div class="lb-visual lb-marquee-stage" aria-hidden="true">
          <div class="lb-spotlight lb-spot-emerald" />
          <div class="lb-mq-rows">
            <div class="lb-mq-track lb-mq-left">
              {[...CAT_ROW_A, ...CAT_ROW_A].map((c, idx) => (
                <div key={`a-${idx}`} class="lb-mq-tile">
                  <strong>{c.name}</strong>
                  <span class="mono">{c.meta}</span>
                </div>
              ))}
            </div>
            <div class="lb-mq-track lb-mq-right">
              {[...CAT_ROW_B, ...CAT_ROW_B].map((c, idx) => (
                <div key={`b-${idx}`} class="lb-mq-tile">
                  <strong>{c.name}</strong>
                  <span class="mono">{c.meta}</span>
                </div>
              ))}
            </div>
          </div>
          <div class="lb-glass-pill">8 Retail Categories &middot; Built In</div>
        </div>

        <div class="lb-copy">
          <h3>Structured for Real Retail Specs</h3>
          <p>
            From handloom apparel and kitchenware to beauty, jewellery, electronics, and handmade crafts, buyer filters, HSN codes, and care notes stay locked.
          </p>
        </div>
      </article>

      {/* CARD 3: Concentric Orbital Rule-Check Card */}
      <article class="lb-card lb-span-4 ll-glow-card">
        <div class="lb-visual lb-orbit-stage" aria-hidden="true">
          <div class="lb-spotlight lb-spot-emerald" />
          <div class="lb-ring lb-r1" />
          <div class="lb-ring lb-r2" />
          <div class="lb-ring lb-r3" />

          <span class="lb-orbit-pill lb-op-1">0 banned claims</span>
          <span class="lb-orbit-pill lb-op-2">UTF-8 exact</span>
          <span class="lb-sat lb-sat-1">FK</span>
          <span class="lb-sat lb-sat-2">AZ</span>
          <span class="lb-sat lb-sat-3">MS</span>

          <div class="lb-check-card">
            <div class="lb-check-head">
              <span class="lb-check-dot" />
              <span class="mono">Rule verification</span>
            </div>
            <p>
              Title fits 80-char eBay &amp; 200-char Flipkart caps, 248/250 Amazon search bytes, zero unsupported claims.
            </p>
            <div class="lb-check-meta mono">Ready for 1-Click Auto-Fill</div>
          </div>
        </div>

        <div class="lb-copy">
          <h3>Claim-Safe &amp; Byte-Checked</h3>
          <p>
            Avoid catalog suppression before you hit submit. Every field is validated against marketplace policies automatically.
          </p>
        </div>
      </article>

      {/* CARD 4: Vertical 4-Step Pipeline + Glowing Spline Area Chart */}
      <article class="lb-card lb-span-4 ll-glow-card">
        <div class="lb-visual lb-flow-stage" aria-hidden="true">
          <svg class="lb-spline-svg" viewBox="0 0 360 220" preserveAspectRatio="none">
            <defs>
              <linearGradient id="llSplineArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#e0613e" stop-opacity="0.34" />
                <stop offset="65%" stop-color="#f0a442" stop-opacity="0.1" />
                <stop offset="100%" stop-color="#e0613e" stop-opacity="0" />
              </linearGradient>
              <linearGradient id="llSplineStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#4cb983" />
                <stop offset="55%" stop-color="#f0a442" />
                <stop offset="100%" stop-color="#e0613e" />
              </linearGradient>
            </defs>
            <path
              d="M 0 182 C 62 178, 92 146, 152 140 C 218 133, 256 86, 338 36 L 338 220 L 0 220 Z"
              fill="url(#llSplineArea)"
            />
            <path
              class="lb-spline-line"
              d="M 0 182 C 62 178, 92 146, 152 140 C 218 133, 256 86, 338 36"
              fill="none"
              stroke="url(#llSplineStroke)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <circle cx="338" cy="36" r="10" fill="#e0613e" opacity="0.24" class="lb-beacon-ring" />
            <circle cx="338" cy="36" r="4" fill="#f7a072" />
          </svg>

          <div class="lb-node-stack">
            <div class="lb-node">PRODUCT PHOTO</div>
            <span class="lb-node-dot" />
            <div class="lb-node">SPECS &amp; HSN/GST</div>
            <span class="lb-node-dot" />
            <div class="lb-node">CHANNEL RULES</div>
            <span class="lb-node-dot" />
            <div class="lb-node is-end">1-CLICK PUBLISH</div>
          </div>
        </div>

        <div class="lb-copy">
          <h3>Photo to Portal in Under a Minute</h3>
          <p>
            One clean pipeline replaces manual spreadsheets, prompt trial-and-error, and slow tab-by-tab copy-pasting.
          </p>
        </div>
      </article>

      {/* CARD 5: Interactive Backlit Suite List */}
      <article
        class="lb-card lb-span-4 ll-glow-card"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <div class="lb-visual lb-suite-stage">
          <div class="lb-suite-list">
            {SUITE_ROWS.map((row, idx) => {
              const active = idx === activeTool;
              return (
                <a
                  key={row.name}
                  href={row.href}
                  class={`lb-suite-row ${active ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveTool(idx)}
                  onFocus={() => setActiveTool(idx)}
                >
                  <span class="lb-suite-ico" aria-hidden="true">{row.icon}</span>
                  <span class="lb-suite-name">{row.name}</span>
                  <span class="lb-suite-tag mono">{row.tag}</span>
                  <span class="lb-suite-dot" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </div>

        <div class="lb-copy">
          <h3>Five Tools, One Subscription</h3>
          <p>
            Studio, 8 KB Auto-Fill, Listing Doctor, 500-SKU Cross-List CSV, and 12 browser seller utilities included together.
          </p>
        </div>
      </article>
    </div>
  );
}
