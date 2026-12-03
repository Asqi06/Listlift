import { useState } from 'preact/hooks';

type MarketKey = 'flipkart' | 'amazon' | 'meesho' | 'shopify' | 'etsy';

interface ProductSample {
  id: string;
  label: string;
  category: string;
  sku: string;
  hsn: string;
  priceInr: string;
  priceUsd: string;
  channels: Record<
    MarketKey,
    {
      title: string;
      used: number;
      cap: number;
      unit: string;
      bullets: string[];
      extraTag: string;
    }
  >;
}

const MARKETS: Array<{ id: MarketKey; name: string }> = [
  { id: 'flipkart', name: 'Flipkart' },
  { id: 'amazon', name: 'Amazon' },
  { id: 'meesho', name: 'Meesho' },
  { id: 'shopify', name: 'Shopify' },
  { id: 'etsy', name: 'Etsy' },
];

const SAMPLES: readonly ProductSample[] = [
  {
    id: 'kurta',
    label: 'Cotton Kurta',
    category: 'Apparel & Ethnic',
    sku: 'KV-IND-KRT-M',
    hsn: 'HSN 6205 · 5% GST',
    priceInr: '₹899',
    priceUsd: '$28',
    channels: {
      flipkart: {
        title: 'Handloom Pure Cotton Straight Kurta for Men — Indigo Block Print, Full Sleeve',
        used: 77,
        cap: 200,
        unit: 'chars',
        bullets: [
          '100% breathable handloom cotton woven in Jaipur; gentle hand wash',
          'Mandarin collar with coconut-shell buttons and two side pockets',
          'Pre-shrunk regular fit for everyday and festive occasions',
        ],
        extraTag: '0 banned claims',
      },
      amazon: {
        title: 'Pure Handloom Cotton Kurta for Men, Indigo Block Print, Mandarin Collar, Breathable Festive & Everyday Wear',
        used: 238,
        cap: 250,
        unit: 'UTF-8 bytes',
        bullets: [
          'Concrete fabric, fit, and wash facts structured for buyer filters & Rufus search',
          'Deduplicated 250-byte backend search terms checked for multi-byte safety',
          'Claim-safe wording verified before catalog upload',
        ],
        extraTag: '238 / 250B terms',
      },
      meesho: {
        title: 'Men Pure Cotton Indigo Hand Block Printed Straight Kurta — Festive & Daily Wear',
        used: 79,
        cap: 150,
        unit: 'chars',
        bullets: [
          'Compact mobile-first product name under Meesho 150-character cap',
          'Fabric, sleeve length, pattern, and net quantity formatted cleanly',
          'Clear 5% GST slab mapped to HSN 6205',
        ],
        extraTag: 'Catalog CSV ready',
      },
      shopify: {
        title: 'Indigo Handloom Cotton Kurta — Breathable Block Print',
        used: 53,
        cap: 70,
        unit: 'SEO chars',
        bullets: [
          'Clean storefront headline paired with scannable HTML product body',
          'Meta title and 152-character meta description generated for search',
          'Filter tags ready for Shopify collections',
        ],
        extraTag: 'SEO meta included',
      },
      etsy: {
        title: 'Handloom Indigo Cotton Kurta Shirt, Jaipur Block Print Men Tunic, Breathable Natural Dye Top',
        used: 92,
        cap: 140,
        unit: 'chars',
        bullets: [
          '13 long-tail buyer tags generated, every tag strictly ≤ 20 characters',
          'Craft story, material origin, and care instructions clearly written',
          'Formatted for Etsy Shop Manager or bulk CSV',
        ],
        extraTag: '13 / 13 tags ≤ 20c',
      },
    },
  },
  {
    id: 'flask',
    label: 'Steel Flask',
    category: 'Home & Kitchen',
    sku: 'HM-FLK-750-BLK',
    hsn: 'HSN 9617 · 18% GST',
    priceInr: '₹699',
    priceUsd: '$22',
    channels: {
      flipkart: {
        title: 'Double-Wall 304 Stainless Steel Insulated Water Bottle 750 ml — Leakproof Matte Black',
        used: 85,
        cap: 200,
        unit: 'chars',
        bullets: [
          'Food-grade 304 stainless steel interior with condensation-free matte exterior',
          'Silicone gasket screw lid tested for upright and backpack carry',
          'Wide 4.4 cm mouth fits standard ice cubes and bottle brushes',
        ],
        extraTag: '0 banned claims',
      },
      amazon: {
        title: '750 ml Double-Wall Vacuum Insulated 304 Stainless Steel Water Bottle, Leakproof Screw Cap, Matte Black',
        used: 244,
        cap: 250,
        unit: 'UTF-8 bytes',
        bullets: [
          'Capacity, steel grade, mouth diameter, and care instructions structured for Rufus',
          '244 / 250 UTF-8 backend search terms free of duplicate words',
          'Zero unverified temperature-hour promises that risk suppression',
        ],
        extraTag: '244 / 250B terms',
      },
      meesho: {
        title: '750 ml Stainless Steel Insulated Leakproof Water Bottle Matte Black — Office & Gym',
        used: 82,
        cap: 150,
        unit: 'chars',
        bullets: [
          'Concise 82-char title tailored for mobile search cards',
          'Material, capacity, weight, and net quantity formatted for single upload',
          '18% GST slab and HSN 9617 attached automatically',
        ],
        extraTag: 'Catalog CSV ready',
      },
      shopify: {
        title: '750 ml Matte Insulated Steel Bottle — Leakproof Everyday Carry',
        used: 62,
        cap: 70,
        unit: 'SEO chars',
        bullets: [
          'Storefront copy focused on tactile finish, dimensions, and daily care',
          'Structured HTML spec table + clean SEO meta tags',
          'Ready for Shopify bulk CSV or 1-click Auto-Fill',
        ],
        extraTag: 'SEO meta included',
      },
      etsy: {
        title: 'Matte Black 750ml Insulated Stainless Steel Water Bottle, Minimalist Travel Flask, Reusable Gift',
        used: 96,
        cap: 140,
        unit: 'chars',
        bullets: [
          '13 gift & lifestyle tags strictly ≤ 20 chars each',
          'Clear sizing in ml and fl oz for international buyers',
          'Ready for Etsy listing form in one click',
        ],
        extraTag: '13 / 13 tags ≤ 20c',
      },
    },
  },
  {
    id: 'mug',
    label: 'Ceramic Mug',
    category: 'Handmade & Craft',
    sku: 'CR-MUG-320-OAT',
    hsn: 'HSN 6912 · 12% GST',
    priceInr: '₹549',
    priceUsd: '$19',
    channels: {
      flipkart: {
        title: 'Stoneware Ceramic Coffee Mug 320 ml — Speckled Oat Glaze, Microwave & Dishwasher Safe',
        used: 87,
        cap: 200,
        unit: 'chars',
        bullets: [
          'Kiln-fired stoneware clay with lead-free satin speckled oat glaze',
          '320 ml pour-over capacity with comfortable three-finger handle',
          'Safe for microwave reheating and top-rack dishwasher cleaning',
        ],
        extraTag: '0 banned claims',
      },
      amazon: {
        title: '320 ml Speckled Oat Stoneware Ceramic Coffee Mug, Lead-Free Satin Glaze, Microwave & Dishwasher Safe',
        used: 232,
        cap: 250,
        unit: 'UTF-8 bytes',
        bullets: [
          'Material, glaze safety, exact capacity, and care specs formatted clearly',
          '232 / 250 UTF-8 search bytes covering coffee, tea, and gift queries',
          'No prohibited medical or unverified superlative claims',
        ],
        extraTag: '232 / 250B terms',
      },
      meesho: {
        title: 'Speckled Oat Ceramic Coffee & Tea Mug 320 ml — Microwave Safe Stoneware Cup',
        used: 75,
        cap: 150,
        unit: 'chars',
        bullets: [
          'Clean 75-character title readable without truncation on phones',
          'Box dimensions, net weight, and HSN 6912 (12% GST) pre-filled',
          'Formatted for Meesho Supplier Panel Auto-Fill',
        ],
        extraTag: 'Catalog CSV ready',
      },
      shopify: {
        title: 'Speckled Oat Stoneware Mug (320 ml) — Everyday Pour-Over Cup',
        used: 60,
        cap: 70,
        unit: 'SEO chars',
        bullets: [
          'Warm editorial product description with exact care & shipping details',
          'SEO title and meta description tuned for organic clicks',
          'Collection tags ready for ceramic & kitchenware filters',
        ],
        extraTag: 'SEO meta included',
      },
      etsy: {
        title: 'Speckled Oat Stoneware Coffee Mug 320ml, Minimalist Ceramic Tea Cup, Matte Glaze Handmade Gift',
        used: 94,
        cap: 140,
        unit: 'chars',
        bullets: [
          '13 handmade & kitchenware tags strictly under 20 characters',
          'Highlights glaze finish, kiln stoneware durability, and gift wrap options',
          'Instant Auto-Fill support for Etsy Shop Manager',
        ],
        extraTag: '13 / 13 tags ≤ 20c',
      },
    },
  },
];

export default function HeroLiveFunnel() {
  const [sampleIdx, setSampleIdx] = useState(0);
  const [market, setMarket] = useState<MarketKey>('flipkart');
  const [filledState, setFilledState] = useState<'idle' | 'filled'>('idle');

  const sample = SAMPLES[sampleIdx] ?? SAMPLES[0]!;
  const current = sample.channels[market];
  const pct = Math.min(100, Math.round((current.used / current.cap) * 100));
  const marketIndex = MARKETS.findIndex((m) => m.id === market);

  const selectSample = (idx: number) => {
    setSampleIdx(idx);
    setFilledState('idle');
  };

  const selectMarket = (m: MarketKey) => {
    setMarket(m);
    setFilledState('idle');
  };

  return (
    <div class="hf-shell" aria-label="Interactive product listing preview">
      {/* Top Bar: Pick Sample Product or Upload Real Photo */}
      <div class="hf-top">
        <div class="hf-sample-row" role="group" aria-label="Try a sample product">
          <span class="hf-label">Try sample:</span>
          {SAMPLES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              class={`hf-sample-btn ${sampleIdx === idx ? 'is-active' : ''}`}
              onClick={() => selectSample(idx)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <a href="/studio" class="hf-upload-link">
          Upload yours &rarr;
        </a>
      </div>

      {/* Product Context Strip */}
      <div class="hf-product-strip">
        <div class="hf-thumb">
          <img src="/images/card-studio.webp" alt={sample.label} width="56" height="56" loading="eager" />
        </div>
        <div class="hf-prod-meta">
          <div class="hf-prod-line">
            <strong>{sample.label}</strong>
            <span class="chip">{sample.category}</span>
          </div>
          <div class="hf-prod-sub mono">
            <span>{sample.sku}</span>
            <span>&middot;</span>
            <span>{sample.hsn}</span>
            <span>&middot;</span>
            <span>{market === 'etsy' || market === 'shopify' ? sample.priceUsd : sample.priceInr}</span>
          </div>
        </div>
      </div>

      {/* Marketplace Segmented Bar */}
      <div class="hf-market-bar">
        <div class="ll-seg-rail hf-seg-full" role="tablist" aria-label="Marketplace output">
          <span
            class="ll-seg-indicator"
            aria-hidden="true"
            style={{
              width: `calc((100% - 8px) / ${MARKETS.length})`,
              transform: `translate3d(${marketIndex * 100}%, 0, 0)`,
            }}
          />
          {MARKETS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={market === m.id}
              class={`ll-seg-btn ${market === m.id ? 'is-active' : ''}`}
              onClick={() => selectMarket(m.id)}
            >
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {/* Generated Spec Sheet Body */}
      <div class={`hf-output ${filledState === 'filled' ? 'is-filled' : ''}`}>
        <div class="hf-cap-row">
          <span class="hf-field-label">Rule-checked title</span>
          <span class="mono hf-cap-val">
            {current.used} / {current.cap} {current.unit}
          </span>
        </div>

        <div class="meter-track" aria-hidden="true">
          <div class="meter-fill" style={{ transform: `scaleX(${pct / 100})` }} />
        </div>

        <p class="hf-title-text">{current.title}</p>

        <ul class="hf-bullets">
          {current.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>

        <div class="hf-status-row">
          <span class="chip badge-pass">{current.extraTag}</span>
          {filledState === 'filled' ? (
            <span class="hf-filled-badge">
              Filled into {MARKETS[marketIndex]?.name} form in 0.8s
              <button type="button" class="hf-undo-btn" onClick={() => setFilledState('idle')}>
                Undo
              </button>
            </span>
          ) : (
            <span class="meta">Zero passwords stored</span>
          )}
        </div>
      </div>

      {/* Bottom Interactive Action Bar */}
      <div class="hf-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          onClick={() => setFilledState(filledState === 'filled' ? 'idle' : 'filled')}
        >
          {filledState === 'filled' ? 'Reset preview' : 'Simulate 1-Click Auto-Fill'}
        </button>
        <a href={`/studio?m=${market}`} class="btn btn-primary btn-sm">
          Run with your photo &rarr;
        </a>
      </div>
    </div>
  );
}
