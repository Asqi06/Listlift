import { useState } from 'preact/hooks';
import AnimatedBeamPipeline from '../magic/AnimatedBeamPipeline';
import NumberTicker from '../magic/NumberTicker';
import SpotlightSurface from '../magic/SpotlightSurface';
import { trackEvent } from '../../lib/analytics';

type ProductKey = 'candle' | 'kurta' | 'bottle';
type ChannelKey = 'flipkart' | 'meesho' | 'amazon' | 'etsy' | 'shopify';

interface ChannelOutput {
  id: ChannelKey;
  label: string;
  portal: string;
  title: string;
  cap: number;
  score: number;
  sku: string;
  priceInr: string;
  priceUsd: string;
  extraLabel: string;
  extraMeta: string;
  bullets?: string[];
  tags?: string[];
  fieldsCount: number;
}

interface ProductSpecimen {
  id: ProductKey;
  label: string;
  fileName: string;
  hsn: string;
  gst: string;
  cropPos: string;
  channels: Record<ChannelKey, ChannelOutput>;
}

const SPECIMENS: readonly ProductSpecimen[] = [
  {
    id: 'candle',
    label: 'Soy Jar Candle',
    fileName: 'amber-soy-candle.jpg',
    hsn: 'HSN 3406',
    gst: '12% GST',
    cropPos: '24% 58%',
    channels: {
      flipkart: {
        id: 'flipkart',
        label: 'Flipkart',
        portal: 'Flipkart Seller Hub',
        title: 'AromaPure Lavender Hand-Poured Soy Wax Jar Candle — 200g, 40 Hr Clean Burn, Amber Glass',
        cap: 200,
        score: 96,
        sku: 'AP-SOY-LAV-200',
        priceInr: '₹499',
        priceUsd: '$18',
        extraLabel: 'Key Highlights',
        extraMeta: '0 banned claims · Claim-safe',
        bullets: [
          '100% natural soy wax with lead-free braided cotton wick for low-soot burn',
          'Reusable 200g amber glass jar with brushed brass lid; burns up to 40 hours',
          'Subtle French lavender fragrance suited for bedrooms, desks, and gifting',
        ],
        fieldsCount: 6,
      },
      meesho: {
        id: 'meesho',
        label: 'Meesho',
        portal: 'Meesho Supplier Panel',
        title: 'Lavender Scented Soy Wax Candle in Amber Glass Jar (200g) — Home Decor & Gift',
        cap: 150,
        score: 95,
        sku: 'AP-MSH-LAV-200',
        priceInr: '₹449',
        priceUsd: '$16',
        extraLabel: 'Catalog Attributes & Tax',
        extraMeta: 'HSN 3406 · 12% GST slab',
        bullets: [
          'Material: Natural Soy Wax · Container: Amber Glass · Net Weight: 200g · Qty: 1',
          'Clean 40-hour burn time with reusable lid; ideal festive and housewarming gift.',
        ],
        fieldsCount: 5,
      },
      amazon: {
        id: 'amazon',
        label: 'Amazon',
        portal: 'Amazon Seller Central',
        title: 'AromaPure Hand-Poured Natural Soy Wax Lavender Scented Candle in Reusable Amber Glass Jar, 200g, Cotton Wick, 40-Hour Burn',
        cap: 200,
        score: 95,
        sku: 'AP-AMZ-LAV-200',
        priceInr: '₹499',
        priceUsd: '$18',
        extraLabel: 'Backend Search Terms',
        extraMeta: '238 / 250 UTF-8 bytes · Rufus ready',
        bullets: [
          'lavender soy candle amber jar scented candles home bedroom gift diwali housewarming aromatherapy cotton wick clean burn wax jar 200g reusable lid',
        ],
        fieldsCount: 7,
      },
      etsy: {
        id: 'etsy',
        label: 'Etsy',
        portal: 'Etsy Shop Manager',
        title: 'Hand-Poured Lavender Soy Candle in Amber Apothecary Jar, Minimalist Home Decor Gift, 40 Hr Cotton Wick Candle',
        cap: 140,
        score: 97,
        sku: 'AP-ETS-LAV-200',
        priceInr: '₹1,490',
        priceUsd: '$18',
        extraLabel: '13 Etsy Tags (≤20 chars)',
        extraMeta: '13 / 13 tags filled',
        tags: [
          'lavender soy candle',
          'amber glass jar',
          'hand poured candle',
          'clean cotton wick',
          'minimalist gift',
          'housewarming gift',
          'apothecary candle',
          'natural soy wax',
        ],
        fieldsCount: 6,
      },
      shopify: {
        id: 'shopify',
        label: 'Shopify',
        portal: 'Shopify Admin',
        title: 'Lavender Soy Wax Candle — 200g Amber Apothecary Jar',
        cap: 70,
        score: 96,
        sku: 'AP-SHP-LAV-200',
        priceInr: '₹499',
        priceUsd: '$18',
        extraLabel: 'Meta Description & Schema',
        extraMeta: '148 / 160 SEO chars · Clean handle',
        bullets: [
          'Hand-poured 200g lavender soy candle in a reusable amber glass jar with a 40-hour cotton wick burn. Ships across India in protective gift packaging.',
        ],
        fieldsCount: 6,
      },
    },
  },
  {
    id: 'kurta',
    label: 'Handloom Kurta',
    fileName: 'jaipur-indigo-kurta.jpg',
    hsn: 'HSN 6205',
    gst: '5% GST',
    cropPos: '78% 60%',
    channels: {
      flipkart: {
        id: 'flipkart',
        label: 'Flipkart',
        portal: 'Flipkart Seller Hub',
        title: 'KalaVastra Men Handloom Pure Cotton Straight Kurta — Indigo Block Print, Full Sleeve',
        cap: 200,
        score: 95,
        sku: 'KV-IND-KRT-M',
        priceInr: '₹899',
        priceUsd: '$28',
        extraLabel: 'Key Highlights',
        extraMeta: '0 banned claims · Claim-safe',
        bullets: [
          '100% breathable handloom cotton woven in Jaipur; gentle cold hand wash',
          'Mandarin collar with coconut-shell buttons and two deep side pockets',
          'Pre-shrunk regular fit; pairs with churidar, cotton pyjama, or denim',
        ],
        fieldsCount: 6,
      },
      meesho: {
        id: 'meesho',
        label: 'Meesho',
        portal: 'Meesho Supplier Panel',
        title: 'Men Pure Cotton Indigo Hand Block Printed Straight Kurta — Festive & Daily Wear',
        cap: 150,
        score: 96,
        sku: 'KV-MSH-KRT-M',
        priceInr: '₹799',
        priceUsd: '$24',
        extraLabel: 'Catalog Attributes & Tax',
        extraMeta: 'HSN 6205 · 5% GST slab',
        bullets: [
          'Fabric: 100% Cotton · Pattern: Hand Block Print · Sleeve: Long Sleeves · Net Qty: 1',
          'Soft breathable summer weave designed for all-day comfort and easy home wash.',
        ],
        fieldsCount: 5,
      },
      amazon: {
        id: 'amazon',
        label: 'Amazon',
        portal: 'Amazon Seller Central',
        title: 'KalaVastra Pure Handloom Cotton Kurta for Men, Indigo Hand Block Print, Mandarin Collar, Breathable Everyday & Festive Wear',
        cap: 200,
        score: 94,
        sku: 'KV-AMZ-KRT-M',
        priceInr: '₹899',
        priceUsd: '$28',
        extraLabel: 'Backend Search Terms',
        extraMeta: '234 / 250 UTF-8 bytes · Rufus ready',
        bullets: [
          'jaipur cotton kurta men ethnic wear diwali festive kurta indigo block print natural dye summer kurta shirt regular fit kurta pajama top',
        ],
        fieldsCount: 7,
      },
      etsy: {
        id: 'etsy',
        label: 'Etsy',
        portal: 'Etsy Shop Manager',
        title: 'Handloom Indigo Cotton Kurta Shirt, Jaipur Hand Block Print Men Tunic, Breathable Natural Dye Top',
        cap: 140,
        score: 95,
        sku: 'KV-ETS-KRT-M',
        priceInr: '₹2,300',
        priceUsd: '$28',
        extraLabel: '13 Etsy Tags (≤20 chars)',
        extraMeta: '13 / 13 tags filled',
        tags: [
          'handloom kurta',
          'indigo cotton',
          'jaipur block print',
          'mens cotton tunic',
          'natural dye shirt',
          'mandarin collar',
          'breathable kurta',
          'handmade in india',
        ],
        fieldsCount: 6,
      },
      shopify: {
        id: 'shopify',
        label: 'Shopify',
        portal: 'Shopify Admin',
        title: 'Indigo Handloom Cotton Kurta — Jaipur Block Print',
        cap: 70,
        score: 96,
        sku: 'KV-SHP-KRT-M',
        priceInr: '₹899',
        priceUsd: '$28',
        extraLabel: 'Meta Description & Schema',
        extraMeta: '144 / 160 SEO chars · Clean handle',
        bullets: [
          'Breathable 100% Jaipur handloom cotton men’s kurta with natural indigo block print, mandarin collar, and coconut-shell buttons. Pre-shrunk regular fit.',
        ],
        fieldsCount: 6,
      },
    },
  },
  {
    id: 'bottle',
    label: 'Ceramic Mug',
    fileName: 'stoneware-mug-320ml.jpg',
    hsn: 'HSN 6912',
    gst: '12% GST',
    cropPos: '54% 38%',
    channels: {
      flipkart: {
        id: 'flipkart',
        label: 'Flipkart',
        portal: 'Flipkart Seller Hub',
        title: 'ClayCraft Handmade Matte Stoneware Coffee Mug — 320ml, Microwave & Dishwasher Safe, Ivory',
        cap: 200,
        score: 97,
        sku: 'CC-STW-MUG-320',
        priceInr: '₹549',
        priceUsd: '$16',
        extraLabel: 'Key Highlights',
        extraMeta: '0 banned claims · Claim-safe',
        bullets: [
          'Wheel-thrown high-fired stoneware clay (320ml capacity) with satin matte ivory glaze',
          'Lead-free, food-safe finish; safe for microwave reheating and top-rack dishwasher',
          'Thick heat-retaining walls with ergonomic C-handle for coffee, chai, or matcha',
        ],
        fieldsCount: 6,
      },
      meesho: {
        id: 'meesho',
        label: 'Meesho',
        portal: 'Meesho Supplier Panel',
        title: 'Handmade Matte Ivory Ceramic Coffee & Chai Mug (320ml) — Microwave Safe Stoneware',
        cap: 150,
        score: 96,
        sku: 'CC-MSH-MUG-320',
        priceInr: '₹499',
        priceUsd: '$14',
        extraLabel: 'Catalog Attributes & Tax',
        extraMeta: 'HSN 6912 · 12% GST slab',
        bullets: [
          'Material: Stoneware Ceramic · Capacity: 320ml · Color: Matte Ivory · Net Qty: 1',
          'Thick-walled artisan mug packaged in drop-tested corrugated gift box.',
        ],
        fieldsCount: 5,
      },
      amazon: {
        id: 'amazon',
        label: 'Amazon',
        portal: 'Amazon Seller Central',
        title: 'ClayCraft Handmade Matte Ivory Stoneware Ceramic Coffee & Tea Mug, 320ml, Lead-Free Glaze, Microwave & Dishwasher Safe',
        cap: 200,
        score: 96,
        sku: 'CC-AMZ-MUG-320',
        priceInr: '₹549',
        priceUsd: '$16',
        extraLabel: 'Backend Search Terms',
        extraMeta: '229 / 250 UTF-8 bytes · Rufus ready',
        bullets: [
          'ceramic coffee mug handmade stoneware tea cup matte ivory 320ml microwave safe lead free gift office desk chai mug minimalist pottery cup',
        ],
        fieldsCount: 7,
      },
      etsy: {
        id: 'etsy',
        label: 'Etsy',
        portal: 'Etsy Shop Manager',
        title: 'Wheel-Thrown Matte Ivory Stoneware Coffee Mug, Minimalist Handmade Ceramic Tea Cup 11oz Gift',
        cap: 140,
        score: 97,
        sku: 'CC-ETS-MUG-320',
        priceInr: '₹1,350',
        priceUsd: '$16',
        extraLabel: '13 Etsy Tags (≤20 chars)',
        extraMeta: '13 / 13 tags filled',
        tags: [
          'handmade ceramic mug',
          'stoneware coffee cup',
          'matte ivory pottery',
          'minimalist tea mug',
          'wheel thrown mug',
          'coffee lover gift',
          'lead free stoneware',
          'artisan desk mug',
        ],
        fieldsCount: 6,
      },
      shopify: {
        id: 'shopify',
        label: 'Shopify',
        portal: 'Shopify Admin',
        title: 'Matte Ivory Stoneware Coffee Mug — 320ml',
        cap: 70,
        score: 97,
        sku: 'CC-SHP-MUG-320',
        priceInr: '₹549',
        priceUsd: '$16',
        extraLabel: 'Meta Description & Schema',
        extraMeta: '142 / 160 SEO chars · Clean handle',
        bullets: [
          'Wheel-thrown 320ml matte ivory stoneware mug. Lead-free food-safe glaze, microwave and dishwasher safe, built to keep coffee and chai warm.',
        ],
        fieldsCount: 6,
      },
    },
  },
];

const CHANNEL_ORDER: readonly ChannelKey[] = ['flipkart', 'meesho', 'amazon', 'etsy', 'shopify'];

export default function HeroFunnelStage() {
  const [productId, setProductId] = useState<ProductKey>('candle');
  const [channelId, setChannelId] = useState<ChannelKey>('flipkart');
  const [filledKey, setFilledKey] = useState<string | null>(null);

  const specimen = SPECIMENS.find((s) => s.id === productId) ?? SPECIMENS[0]!;
  const spec = specimen.channels[channelId];
  const stateKey = `${productId}:${channelId}`;
  const isFilled = filledKey === stateKey;
  const titleLen = spec.title.length;
  const fillRatio = Math.min(1, titleLen / spec.cap);

  return (
    <SpotlightSurface className="hfs-shell">
      {/* Live Magic UI AnimatedBeam signal flow */}
      <AnimatedBeamPipeline activeChannel={spec.label} filled={isFilled} />

      {/* Product Specimen Switcher Bar */}
      <div class="hfs-source">
        <div class="hfs-photo-box">
          <img
            src="/images/card-studio.webp"
            alt={specimen.label}
            width="56"
            height="56"
            style={{ objectPosition: specimen.cropPos }}
          />
        </div>
        <div class="hfs-source-info">
          <div class="hfs-source-top">
            <strong class="hfs-filename">{specimen.fileName}</strong>
            <span class="mono hfs-hsn">{specimen.hsn} · {specimen.gst}</span>
          </div>
          <div class="hfs-specimen-pills" role="group" aria-label="Switch sample product">
            {SPECIMENS.map((item) => {
              const active = item.id === productId;
              return (
                <button
                  key={item.id}
                  type="button"
                  class={`hfs-spec-btn ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setProductId(item.id);
                    setFilledKey(null);
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Single-Row Accessible Marketplace Tabs (border-bottom active indicator) */}
      <div class="hfs-tabs" role="tablist" aria-label="Preview marketplace output">
        {CHANNEL_ORDER.map((chKey) => {
          const ch = specimen.channels[chKey];
          const selected = chKey === channelId;
          return (
            <button
              key={chKey}
              type="button"
              role="tab"
              id={`hfs-tab-${chKey}`}
              aria-selected={selected}
              class="hfs-tab"
              onClick={() => setChannelId(chKey)}
            >
              <span>{ch.label}</span>
              <span class="mono hfs-tab-cap">{ch.cap}c</span>
            </button>
          );
        })}
      </div>

      {/* Generated Rule-Checked Output */}
      <div class="hfs-panel" role="tabpanel" aria-labelledby={`hfs-tab-${channelId}`}>
        <div class="hfs-row-head">
          <span class="hfs-label">Title · {spec.portal}</span>
          <span class="hfs-counter">
            <NumberTicker value={titleLen} /> / {spec.cap} chars
          </span>
        </div>

        <p class={`hfs-title-out ${isFilled ? 'is-filled' : ''}`}>{spec.title}</p>

        <div class="hfs-meter-row">
          <div class="meter-track" aria-hidden="true">
            <div
              class="meter-fill"
              style={{
                transform: `scaleX(${fillRatio})`,
                background: 'var(--primary)',
              }}
            />
          </div>
          <span class="hfs-score">
            Score <NumberTicker value={spec.score} />/100
          </span>
        </div>

        <div class="hfs-sep" />

        <div class="hfs-row-head">
          <span class="hfs-label">{spec.extraLabel}</span>
          <span class="mono hfs-extra-meta">{spec.extraMeta}</span>
        </div>

        {spec.tags ? (
          <div class="hfs-tags" aria-label="Generated marketplace tags">
            {spec.tags.map((tag) => (
              <span key={tag} class="hfs-tag">
                {tag}
              </span>
            ))}
            <span class="mono hfs-tag-more">+5 more</span>
          </div>
        ) : (
          <ul class="hfs-bullets">
            {(spec.bullets ?? []).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Interactive 1-Click Auto-Fill Footer + Direct Studio Bridge */}
      <div class="hfs-foot">
        <div class="hfs-foot-meta">
          <span class="mono hfs-sku">{spec.sku}</span>
          <span class="mono hfs-price">{spec.priceInr}</span>
          {isFilled && (
            <span class="hfs-filled-pill">
              <NumberTicker value={spec.fieldsCount} />/{spec.fieldsCount} fields filled
            </span>
          )}
        </div>

        <div class="hfs-foot-actions">
          {isFilled ? (
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => setFilledKey(null)}
            >
              Undo fill
            </button>
          ) : (
            <button
              type="button"
              class="btn btn-ink btn-sm"
              onClick={() => {
                setFilledKey(stateKey);
                trackEvent('autofill_click', { source: 'hero_stage', channel: channelId });
              }}
            >
              Fill {spec.label} (1 click)
            </button>
          )}
        </div>
      </div>

      <div class="hfs-studio-bridge">
        <span>Want to test your own product photo?</span>
        <a href="/studio" class="hfs-bridge-link">
          Upload in Studio free →
        </a>
      </div>

      <style>{`
        .hfs-shell {
          background: var(--elevated);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-md);
          overflow: hidden;
        }
        .hfs-source {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 14px 18px;
          border-bottom: 1px solid var(--border);
          background: var(--elevated);
        }
        .hfs-photo-box {
          width: 56px;
          height: 56px;
          border-radius: 8px;
          overflow: hidden;
          border: 1px solid var(--border);
          flex-shrink: 0;
          background: var(--surface);
        }
        .hfs-photo-box img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: object-position 240ms var(--ease-out);
        }
        .hfs-source-info {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .hfs-source-top {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: 6px 12px;
        }
        .hfs-filename {
          font-size: 14px;
          font-weight: 600;
          color: var(--text);
        }
        .hfs-hsn {
          font-size: 12px;
          color: var(--muted);
        }
        .hfs-specimen-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .hfs-spec-btn {
          min-height: 28px;
          padding: 0 10px;
          border-radius: 6px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text-secondary);
          font-family: var(--font-ui);
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
        }
        .hfs-spec-btn.is-active {
          background: var(--ink-btn);
          border-color: var(--ink-btn);
          color: var(--ink-btn-text);
        }

        /* Accessible single-row scrolling tablist with border-bottom active state */
        .hfs-tabs {
          display: flex;
          overflow-x: auto;
          scroll-snap-type: inline proximity;
          scrollbar-width: none;
          border-bottom: 1px solid var(--border);
          background: var(--surface);
        }
        .hfs-tabs::-webkit-scrollbar {
          display: none;
        }
        .hfs-tab {
          position: relative;
          flex: 1 0 auto;
          scroll-snap-align: start;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          min-height: 44px;
          padding: 0 14px;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          font-family: var(--font-ui);
          font-size: 13.5px;
          font-weight: 500;
          cursor: pointer;
          white-space: nowrap;
          transition: color 150ms ease, background-color 150ms ease;
        }
        .hfs-tab[aria-selected='true'] {
          background: var(--elevated);
          color: var(--text);
        }
        .hfs-tab[aria-selected='true']::after {
          content: '';
          position: absolute;
          inset: auto 0 0;
          border-block-end: 2px solid var(--primary);
        }
        .hfs-tab-cap {
          font-size: 11px;
          color: var(--muted);
        }
        .hfs-tab[aria-selected='true'] .hfs-tab-cap {
          color: var(--primary-text);
        }

        .hfs-panel {
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .hfs-row-head {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
        }
        .hfs-label {
          font-size: 13px;
          font-weight: 500;
          color: var(--muted);
        }
        .hfs-counter {
          font-size: 12px;
          font-weight: 500;
          color: var(--primary-text);
        }
        .hfs-extra-meta {
          font-size: 12px;
          color: var(--muted);
        }
        .hfs-title-out {
          margin: 0;
          padding: 12px 14px;
          border-radius: var(--radius-sm);
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 15px;
          line-height: 1.45;
          font-weight: 500;
          color: var(--text);
          transition: border-color 180ms var(--ease-out), background-color 180ms var(--ease-out);
        }
        .hfs-title-out.is-filled {
          border-color: var(--primary);
          background: var(--primary-soft);
        }
        .hfs-meter-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .hfs-score {
          font-size: 12.5px;
          font-weight: 600;
          color: var(--primary-text);
          white-space: nowrap;
        }
        .hfs-sep {
          height: 1px;
          background: var(--border);
          margin: 2px 0;
        }
        .hfs-bullets {
          margin: 0;
          padding-left: 18px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size: 13.5px;
          line-height: 1.5;
          color: var(--text-secondary);
        }
        .hfs-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .hfs-tag {
          padding: 3px 9px;
          border-radius: 6px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 12px;
          color: var(--text-secondary);
        }
        .hfs-tag-more {
          padding: 3px 6px;
          font-size: 12px;
          color: var(--muted);
        }
        .hfs-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px 14px;
          padding: 12px 20px;
          border-top: 1px solid var(--border);
          background: var(--surface);
        }
        .hfs-foot-meta {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px 12px;
        }
        .hfs-sku {
          font-size: 12.5px;
          color: var(--muted);
        }
        .hfs-price {
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
        }
        .hfs-filled-pill {
          padding: 2px 8px;
          border-radius: 6px;
          background: var(--primary-soft);
          color: var(--primary-text);
          font-size: 12px;
          font-weight: 600;
        }
        .hfs-studio-bridge {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 20px;
          border-top: 1px solid var(--border);
          background: var(--elevated);
          font-size: 13px;
          color: var(--text-secondary);
        }
        .hfs-bridge-link {
          font-weight: 600;
          color: var(--primary-text);
        }
        @media (max-width: 560px) {
          .hfs-source,
          .hfs-panel,
          .hfs-foot,
          .hfs-studio-bridge {
            padding-inline: 14px;
          }
          .hfs-foot-actions,
          .hfs-foot-actions .btn {
            width: 100%;
          }
        }
      `}</style>
    </SpotlightSurface>
  );
}
