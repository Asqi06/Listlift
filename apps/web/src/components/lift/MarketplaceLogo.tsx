import type { MarketplaceId } from '@listlift/skills';

export interface MarketplaceLogoProps {
  id: MarketplaceId | string;
  height?: number;
  className?: string;
}

export const MARKETPLACE_LABELS: Record<string, string> = {
  amazon: 'Amazon',
  etsy: 'Etsy',
  ebay: 'eBay',
  shopify: 'Shopify',
  walmart: 'Walmart',
  flipkart: 'Flipkart',
  meesho: 'Meesho',
  shopee: 'Shopee / Lazada',
  custom: 'Custom Website',
};

const REAL_LOGO_SRC: Record<string, { lightSrc: string; darkSrc: string; scale?: number }> = {
  amazon: { lightSrc: '/logos/amazon.svg', darkSrc: '/logos/amazon-dark.svg', scale: 0.96 },
  flipkart: { lightSrc: '/logos/flipkart-clean.svg', darkSrc: '/logos/flipkart-dark.svg', scale: 1.1 },
  etsy: { lightSrc: '/logos/etsy.svg', darkSrc: '/logos/etsy.svg', scale: 0.92 },
  ebay: { lightSrc: '/logos/ebay.svg', darkSrc: '/logos/ebay.svg', scale: 1.0 },
  shopify: { lightSrc: '/logos/shopify.svg', darkSrc: '/logos/shopify-dark.svg', scale: 1.08 },
  walmart: { lightSrc: '/logos/walmart.svg', darkSrc: '/logos/walmart-dark.svg', scale: 1.02 },
  meesho: { lightSrc: '/logos/meesho-clean.svg', darkSrc: '/logos/meesho-dark.svg', scale: 1.1 },
  shopee: { lightSrc: '/logos/shopee.svg', darkSrc: '/logos/shopee.svg', scale: 1.12 },
};

/**
 * Renders crisp official brand SVGs from /public/logos/ with automatic dark/light theme calibration
 * (and a clean storefront SVG badge for custom websites).
 */
export default function MarketplaceLogo({ id, height = 20, className = '' }: MarketplaceLogoProps) {
  const key = id.toLowerCase();
  const label = MARKETPLACE_LABELS[key] ?? id;
  const asset = REAL_LOGO_SRC[key];

  if (asset) {
    const pxH = Math.round(height * (asset.scale ?? 1));
    const imgStyle = {
      height: `${pxH}px`,
      width: 'auto',
      maxWidth: `${Math.round(pxH * 4.4)}px`,
      objectFit: 'contain' as const,
    };

    return (
      <span
        class={`ll-mp-logo ${className}`.trim()}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          lineHeight: 0,
        }}
        title={label}
        aria-label={label}
      >
        {asset.lightSrc === asset.darkSrc ? (
          <img
            src={asset.lightSrc}
            alt={label}
            height={pxH}
            loading="eager"
            decoding="async"
            style={{ ...imgStyle, display: 'block' }}
          />
        ) : (
          <>
            <img
              src={asset.lightSrc}
              alt={label}
              height={pxH}
              loading="eager"
              decoding="async"
              class="ll-logo-for-light"
              style={imgStyle}
            />
            <img
              src={asset.darkSrc}
              alt={label}
              height={pxH}
              loading="eager"
              decoding="async"
              class="ll-logo-for-dark"
              style={imgStyle}
            />
          </>
        )}
      </span>
    );
  }

  return (
    <span
      class={`ll-mp-logo ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        flexShrink: 0,
        lineHeight: 1,
        fontSize: `${Math.max(12, Math.round(height * 0.72))}px`,
        fontWeight: 600,
      }}
      title={label}
      aria-label={label}
    >
      <svg width={height} height={height} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#1b1c19" stroke="rgba(244,241,234,0.22)" />
        <path
          d="M7 10h10M7.7 10 7 12.2a1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0L16.3 10M8.5 13.6V17h7v-3.4"
          stroke="#e0613e"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span>Custom Store</span>
    </span>
  );
}
