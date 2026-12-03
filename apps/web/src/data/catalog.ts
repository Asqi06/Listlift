/**
 * Single source of truth for ListLift plans, prices, limits, guarantees, and product counts.
 * Home, Pricing, Studio, Auto-Fill, Account, ROI Calculator, and SEO pages all import from here
 * so prices and counts never drift.
 */

export type CurrencyCode = 'INR' | 'USD';

export const PRODUCT_COUNTS = {
  marketplaces: 9,
  majorMarketplaces: 8,
  languages: 9,
  freeBrowserTools: 12,
  flagshipWorkspaces: 4,
  totalTools: 16,
  extensionSizeKb: 8,
  freeDailyRuns: 3,
  freeChannelsPerRun: 2,
  manualMinutesPerListing: 25,
  listliftMinutesPerListing: 5,
} as const;

export const GUARANTEES = {
  scoreBack: 'Score 85+ or credit back',
  refundWindow: '7-day full refund',
  combined: 'Score 85+ or credit back · 7-day full refund',
  photoPrivacy: 'Uploaded photos are deleted right after generation.',
  extensionPrivacy: 'Runs only when clicked. Zero passwords stored. Skips password and payment fields. 1-click Undo.',
} as const;

export interface PlanSpec {
  id: 'free' | 'starter' | 'pro' | 'growth' | 'agency';
  name: string;
  tagline: string;
  recommended?: boolean;
  monthlyListings: number;
  dailyRuns?: number;
  channelsPerPhoto: number;
  csvRows: number;
  aiImagesPerMonth: number;
  teamSeats: number;
  priceInr: { annual: number; monthly: number; annualTotal: number; annualSavings: number };
  priceUsd: { annual: number; monthly: number; annualTotal: number; annualSavings: number };
  perListingInr: string;
  perListingUsd: string;
  outcomes: string[];
  cta: string;
}

export const PLANS: readonly PlanSpec[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Try everything before spending a rupee.',
    monthlyListings: 90,
    dailyRuns: 3,
    channelsPerPhoto: 2,
    csvRows: 5,
    aiImagesPerMonth: 0,
    teamSeats: 1,
    priceInr: { annual: 0, monthly: 0, annualTotal: 0, annualSavings: 0 },
    priceUsd: { annual: 0, monthly: 0, annualTotal: 0, annualSavings: 0 },
    perListingInr: '₹0',
    perListingUsd: '$0',
    outcomes: [
      '3 photo-to-listing runs every day (2 marketplaces per run)',
      '1-click Chrome & Edge Auto-Fill extension included',
      'All 12 free browser seller tools with no signup',
    ],
    cta: 'Try free — no signup',
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For solo sellers launching weekly stock.',
    monthlyListings: 100,
    channelsPerPhoto: 4,
    csvRows: 15,
    aiImagesPerMonth: 0,
    teamSeats: 1,
    priceInr: { annual: 149, monthly: 199, annualTotal: 1788, annualSavings: 600 },
    priceUsd: { annual: 4, monthly: 5, annualTotal: 48, annualSavings: 12 },
    perListingInr: '₹1.49 / listing',
    perListingUsd: '$0.04 / listing',
    outcomes: [
      '100 rule-checked listings every month',
      'Up to 4 marketplaces from a single photo',
      '1-click Auto-Fill + claim-safety & Rufus checks',
    ],
    cta: 'Start Starter',
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'For growing sellers listing across India and global stores.',
    recommended: true,
    monthlyListings: 400,
    channelsPerPhoto: 9,
    csvRows: 50,
    aiImagesPerMonth: 10,
    teamSeats: 1,
    priceInr: { annual: 299, monthly: 399, annualTotal: 3588, annualSavings: 1200 },
    priceUsd: { annual: 9, monthly: 12, annualTotal: 108, annualSavings: 36 },
    perListingInr: '₹0.75 / listing',
    perListingUsd: '$0.023 / listing',
    outcomes: [
      '400 listings/mo across all 9 marketplaces at once',
      'Unlimited Listing Doctor audits & 1-click heals',
      '9 languages, 3 title angles & 50-row Cross-List CSV',
      '10 AI studio product shots included every month',
    ],
    cta: 'Start Pro',
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'For active brands migrating large catalogs.',
    monthlyListings: 1500,
    channelsPerPhoto: 9,
    csvRows: 500,
    aiImagesPerMonth: 50,
    teamSeats: 2,
    priceInr: { annual: 799, monthly: 999, annualTotal: 9588, annualSavings: 2400 },
    priceUsd: { annual: 24, monthly: 29, annualTotal: 288, annualSavings: 60 },
    perListingInr: '₹0.53 / listing',
    perListingUsd: '$0.016 / listing',
    outcomes: [
      '1,500 listings/mo & 500-SKU Cross-List CSV jobs',
      '50 AI studio product shots every month',
      'Saved Brand Voice presets & 2 team seats',
    ],
    cta: 'Start Growth',
  },
  {
    id: 'agency',
    name: 'Agency',
    tagline: 'For catalog agencies and VAs running client stores.',
    monthlyListings: 6000,
    channelsPerPhoto: 9,
    csvRows: 500,
    aiImagesPerMonth: 200,
    teamSeats: 5,
    priceInr: { annual: 2499, monthly: 2999, annualTotal: 29988, annualSavings: 6000 },
    priceUsd: { annual: 69, monthly: 89, annualTotal: 828, annualSavings: 240 },
    perListingInr: '₹0.42 / listing',
    perListingUsd: '$0.012 / listing',
    outcomes: [
      '6,000 listings/mo across 5 team seats',
      '200 AI studio product shots every month',
      'White-label CSV exports, REST API & custom selectors',
    ],
    cta: 'Start Agency',
  },
] as const;

export const PAID_PLANS = PLANS.filter((p) => p.id !== 'free');
export const FREE_PLAN = PLANS[0]!;

export interface CreditPackSpec {
  id: 'pack_150' | 'pack_600';
  name: string;
  credits: number;
  aiImages: number;
  priceInr: number;
  priceUsd: number;
  perListingInr: string;
  perListingUsd: string;
  summary: string;
  features: string[];
}

export const CREDIT_PACKS: readonly CreditPackSpec[] = [
  {
    id: 'pack_150',
    name: '150 Credits Pack',
    credits: 150,
    aiImages: 0,
    priceInr: 299,
    priceUsd: 5,
    perListingInr: '₹1.99 / listing',
    perListingUsd: '$0.033 / listing',
    summary: 'Pay once via Razorpay. Credits never expire.',
    features: [
      '150 listing credits with zero expiry date',
      'Unlocks all 9 marketplaces per photo run',
      'Includes Listing Doctor heals & 1-click Auto-Fill',
    ],
  },
  {
    id: 'pack_600',
    name: '600 Credits + 25 AI Shots',
    credits: 600,
    aiImages: 25,
    priceInr: 999,
    priceUsd: 15,
    perListingInr: '₹1.66 / listing',
    perListingUsd: '$0.025 / listing',
    summary: 'Best one-time value for seasonal or irregular launches.',
    features: [
      '600 listing credits with zero expiry date',
      '25 AI studio product shots included',
      '500-SKU Cross-List CSV & all 9 languages',
    ],
  },
] as const;

export const ADDONS = [
  {
    id: 'addon_images_50',
    name: '50 AI Product Shots',
    detail: 'Clean white-background and studio photos inside Listing Studio.',
    priceInr: '₹99 one-time',
    priceUsd: '$2 one-time',
  },
  {
    id: 'addon_seat',
    name: 'Extra Team Seat',
    detail: 'Share workspaces, saved Brand Voices, and Auto-Fill history.',
    priceInr: '₹199 / mo',
    priceUsd: '$4 / mo',
  },
] as const;

export interface FreeToolLink {
  href: string;
  name: string;
  outcome: string;
  spec: string;
  group: 'Margin & tax' | 'Images & SKU' | 'Copy & SEO';
}

export const FREE_BROWSER_TOOLS: readonly FreeToolLink[] = [
  {
    href: '/tools/profit-calculator',
    name: 'Profit & Fee Calculator',
    outcome: 'Check referral fees, shipping, GST/VAT, net margin, and break-even Ad ROAS.',
    spec: '6 currencies · 9 portals',
    group: 'Margin & tax',
  },
  {
    href: '/tools/hsn-gst-calculator',
    name: 'HSN Code & GST / VAT Calculator',
    outcome: 'Look up HSN slabs and split CGST, SGST, IGST, or UK/EU VAT cleanly.',
    spec: '0%–28% slabs',
    group: 'Margin & tax',
  },
  {
    href: '/tools/volumetric-weight',
    name: 'Volumetric Shipping Weight',
    outcome: 'Compare box dimensions against actual scale weight before courier billing.',
    spec: '÷5000 & ÷6000',
    group: 'Margin & tax',
  },
  {
    href: '/tools/image-checker',
    name: 'Image Compliance & 1600px Resizer',
    outcome: 'Verify 1000px zoom and pure white borders, then pad or compress locally.',
    spec: '100% in browser',
    group: 'Images & SKU',
  },
  {
    href: '/tools/barcode-generator',
    name: 'EAN-13 Barcode & SKU Labels',
    outcome: 'Generate print-ready EAN-13 SVG labels with check-digit, SKU, and MRP.',
    spec: 'SVG print',
    group: 'Images & SKU',
  },
  {
    href: '/tools/sku-generator',
    name: 'Batch Variant SKU Generator',
    outcome: 'Build clean color and size SKU matrices with duplicate checks and CSV export.',
    spec: 'CSV export',
    group: 'Images & SKU',
  },
  {
    href: '/tools/listing-score',
    name: 'Listing Score & Policy Linter',
    outcome: 'Score drafts 0–100 and flag banned superlatives before your listing is suppressed.',
    spec: '0–100 audit',
    group: 'Copy & SEO',
  },
  {
    href: '/tools/title-generator',
    name: 'Marketplace Title Generator',
    outcome: 'Draft mobile-fold titles checked against exact portal character caps.',
    spec: '5 angles',
    group: 'Copy & SEO',
  },
  {
    href: '/tools/description-generator',
    name: 'Description & Bullets Writer',
    outcome: 'Turn raw product facts into clear buyer bullets and structured copy.',
    spec: '3 tones',
    group: 'Copy & SEO',
  },
  {
    href: '/tools/tags-generator',
    name: 'Tags & 250-Byte Search Terms',
    outcome: 'Generate 13 Etsy tags (≤20 chars) and deduplicated Amazon 250-byte search terms.',
    spec: 'UTF-8 exact',
    group: 'Copy & SEO',
  },
  {
    href: '/tools/competitor-compare',
    name: 'Competitor Price & Keyword Matrix',
    outcome: 'Compare price bands and missing buyer keywords across 2 to 10 live URLs.',
    spec: '2–10 URLs',
    group: 'Copy & SEO',
  },
  {
    href: '/tools/character-counter',
    name: 'Character & UTF-8 Byte Counter',
    outcome: 'Check multi-byte Hindi, Tamil, and emoji byte counts against all 9 channel caps.',
    spec: '9 rule sets',
    group: 'Copy & SEO',
  },
] as const;

export const MARKETPLACE_RULES_SUMMARY = [
  { id: 'flipkart', name: 'Flipkart', titleCap: '200 chars', portalPath: 'Listings → Add New', fills: 'Title, SKU ID, Highlights, Keywords', bulk: 'Catalog CSV' },
  { id: 'meesho', name: 'Meesho', titleCap: '150 chars', portalPath: 'Catalog → Add Single', fills: 'Product Name, SKU, Description', bulk: 'Catalog CSV' },
  { id: 'amazon', name: 'Amazon', titleCap: '200 chars · 250B terms', portalPath: 'Catalog → Add Products', fills: 'Title, SKU, 5 Bullets, 250B Search Terms', bulk: 'Flat-file CSV' },
  { id: 'shopify', name: 'Shopify', titleCap: '255 chars · SEO meta', portalPath: 'Products → Add product', fills: 'Title, HTML Body, SKU, Tags, SEO Meta', bulk: 'Bulk CSV' },
  { id: 'etsy', name: 'Etsy', titleCap: '140 chars · 13×20c tags', portalPath: 'Listings → Add a listing', fills: 'Title, SKU, Description, 13 Tags', bulk: 'Listing CSV' },
  { id: 'ebay', name: 'eBay', titleCap: '80 chars', portalPath: 'Sell → Create listing', fills: 'Title, Custom Label SKU, Description', bulk: 'Listing CSV' },
  { id: 'walmart', name: 'Walmart', titleCap: '50–75 chars sweet spot', portalPath: 'Items → Add Items', fills: 'Item Name, SKU, Key Features', bulk: 'Item CSV' },
  { id: 'shopee', name: 'Shopee', titleCap: '120 chars', portalPath: 'Products → Add New', fills: 'Product Name, Parent SKU, Description', bulk: 'Catalog CSV' },
  { id: 'custom', name: 'Custom Store', titleCap: '120 chars default', portalPath: 'Any web admin form', fills: 'Semantic match or data-listlift attributes', bulk: 'Generic CSV' },
] as const;

export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === 'INR') {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
  return `$${amount.toLocaleString('en-US')}`;
}

export function recommendPlanForVolume(monthlyListings: number): PlanSpec {
  if (monthlyListings <= 100) return PLANS[1]!; // Starter
  if (monthlyListings <= 400) return PLANS[2]!; // Pro
  if (monthlyListings <= 1500) return PLANS[3]!; // Growth
  return PLANS[4]!; // Agency
}
