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

const REAL_LOGO_SRC: Record<string, { src: string; scale?: number; lightChip?: boolean }> = {
  amazon: { src: '/logos/amazon.svg', scale: 1.0, lightChip: true },
  flipkart: { src: '/logos/flipkart.png', scale: 1.15, lightChip: false },
  etsy: { src: '/logos/etsy.svg', scale: 0.95, lightChip: false },
  ebay: { src: '/logos/ebay.svg', scale: 1.05, lightChip: false },
  shopify: { src: '/logos/shopify.svg', scale: 1.15, lightChip: true },
  walmart: { src: '/logos/walmart.svg', scale: 1.1, lightChip: false },
  meesho: { src: '/logos/meesho.png', scale: 1.3, lightChip: false },
  shopee: { src: '/logos/shopee.svg', scale: 1.2, lightChip: false },
};

/**
 * Renders the real downloaded official brand logos from /public/logos/
 * (with clean D2C Web SVG badge for custom storefronts).
 */
export default function MarketplaceLogo({ id, height = 20, className = '' }: MarketplaceLogoProps) {
  const key = id.toLowerCase();
  const label = MARKETPLACE_LABELS[key] ?? id;
  const asset = REAL_LOGO_SRC[key];

  if (asset) {
    const pxH = Math.round(height * (asset.scale ?? 1));
    return (
      <span
        class={`ll-mp-logo${asset.lightChip ? ' ll-mp-dark-ink' : ''} ${className}`.trim()}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          lineHeight: 0,
        }}
        title={label}
        aria-label={label}
      >
        <img
          src={asset.src}
          alt={label}
          height={pxH}
          loading="eager"
          decoding="async"
          style={{
            height: `${pxH}px`,
            width: 'auto',
            maxWidth: `${Math.round(pxH * 4.4)}px`,
            objectFit: 'contain',
            display: 'block',
            borderRadius: key === 'meesho' || key === 'flipkart' ? '4px' : undefined,
          }}
        />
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
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#0E1013" />
        <path
          d="M7 10h10M7.7 10 7 12.2a1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0 1.4 1.4 0 0 0 2.8 0L16.3 10M8.5 13.6V17h7v-3.4"
          stroke="#C7F449"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span>Custom Store</span>
    </span>
  );
}
