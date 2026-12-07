import { requireMarketplaceSkill, type MarketplaceId } from '@listlift/skills';
import type { MarketplaceListingOutput } from './studio.js';

export type StudioDynamicFieldKey =
  | 'brand'
  | 'color'
  | 'material'
  | 'sizeOrQuantity'
  | 'countryOfOrigin'
  | 'condition'
  | 'audienceOrUseCase'
  | 'modelOrMpn';

export interface StudioRequiredFieldSpec {
  key: StudioDynamicFieldKey;
  label: string;
  placeholder: string;
  required: boolean;
  requiredBy: string[];
  recommendedBy: string[];
  rankingTip: string;
}

interface PerChannelFieldDef {
  key: StudioDynamicFieldKey;
  label: string;
  placeholder: string;
  required: boolean;
  rankingTip: string;
}

const CHANNEL_REQUIRED_FIELDS: Record<MarketplaceId, readonly PerChannelFieldDef[]> = {
  flipkart: [
    {
      key: 'brand',
      label: 'Brand Name',
      placeholder: 'e.g. Jaipur Loom or Generic',
      required: true,
      rankingTip: 'Mandatory on Flipkart Catalog, unlocks Brand sidebar filter and prevents QC rejection.',
    },
    {
      key: 'color',
      label: 'Color / Finish',
      placeholder: 'e.g. Indigo Blue, Matte Black, Gold-Tone',
      required: true,
      rankingTip: 'Top Flipkart mobile filter chip, shoppers filter by color before opening listings.',
    },
    {
      key: 'material',
      label: 'Primary Material / Fabric',
      placeholder: 'e.g. Pure Cotton, 304 Stainless Steel, Brass',
      required: true,
      rankingTip: 'Required catalog attribute; lifts search relevance and cuts quality-mismatch returns.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Pack Of / Net Quantity & Size',
      placeholder: 'e.g. Pack of 1 (Size M) or 750ml',
      required: true,
      rankingTip: 'Shown inside the mobile title fold and Highlights right next to the Buy Now button.',
    },
    {
      key: 'countryOfOrigin',
      label: 'Country of Origin',
      placeholder: 'e.g. India',
      required: true,
      rankingTip: 'Legally mandatory Indian e-commerce catalog field, blank entries fail Flipkart upload.',
    },
    {
      key: 'audienceOrUseCase',
      label: 'Ideal For / Occasion',
      placeholder: 'e.g. Women Office & Festive Wear',
      required: false,
      rankingTip: 'Powers Flipkart Ideal For & Occasion browse filters and regional search keywords.',
    },
  ],
  meesho: [
    {
      key: 'material',
      label: 'Fabric / Material',
      placeholder: 'e.g. Pure Cotton, Gold-Tone Alloy, Silicone',
      required: true,
      rankingTip: 'Highest-impact Meesho discovery filter; honest material cuts RTO/return rate.',
    },
    {
      key: 'color',
      label: 'Color',
      placeholder: 'e.g. Navy Blue, Rose Gold, Multicolor',
      required: true,
      rankingTip: 'Required Meesho Supplier Panel dropdown powering visual browse cards.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Free Size & Net Quantity (N)',
      placeholder: 'e.g. Free Size · Pack of 1 Pair',
      required: true,
      rankingTip: 'Mandatory Meesho field, clear pack count stops "smaller/fewer than expected" returns.',
    },
    {
      key: 'countryOfOrigin',
      label: 'Country of Origin',
      placeholder: 'e.g. India',
      required: true,
      rankingTip: 'Mandatory Supplier Panel field required to publish any catalog on Meesho.',
    },
    {
      key: 'audienceOrUseCase',
      label: 'Occasion / Wear Type',
      placeholder: 'e.g. Daily Wear, Party, Wedding Gift',
      required: false,
      rankingTip: 'Matches everyday Indian shopper search phrases in the first 55 chars of the title.',
    },
  ],
  amazon: [
    {
      key: 'brand',
      label: 'Brand Name',
      placeholder: 'e.g. PeakSip or Generic',
      required: true,
      rankingTip: 'Required first slot in Amazon A9 Title formula (Brand + Type + Feature + Size).',
    },
    {
      key: 'material',
      label: 'Material / Build',
      placeholder: 'e.g. 304 Stainless Steel, Natural Soy Wax',
      required: true,
      rankingTip: 'Directly indexed by Amazon Rufus & COSMO AI shopping recommendations.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Capacity / Pack Count',
      placeholder: 'e.g. 750ml, 8oz, Pack of 2',
      required: true,
      rankingTip: 'Front-loaded in the first 80-char mobile fold to boost CTR and lower returns.',
    },
    {
      key: 'color',
      label: 'Color / Finish',
      placeholder: 'e.g. Matte Black, Amber Glass',
      required: false,
      rankingTip: 'Populates Amazon left-hand color refinement filters and variation swatches.',
    },
    {
      key: 'audienceOrUseCase',
      label: 'Target Audience / Use Case',
      placeholder: 'e.g. Gym, Travel, Housewarming Gift',
      required: false,
      rankingTip: 'Drives COSMO intent matching and unique non-repeated backend search terms.',
    },
  ],
  etsy: [
    {
      key: 'material',
      label: 'Materials Used',
      placeholder: 'e.g. Natural Soy Wax, Amber Glass, Cotton Wick',
      required: true,
      rankingTip: 'Etsy indexes your Materials field like extra free tags beyond your 13 search tags.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Exact Dimensions / Size (in & cm)',
      placeholder: 'e.g. 8oz Jar (3.5 in / 9 cm tall)',
      required: true,
      rankingTip: 'Reduces international shopper hesitation and lifts Etsy Listing Quality conversion.',
    },
    {
      key: 'color',
      label: 'Primary Color',
      placeholder: 'e.g. Warm Amber, Brushed Gold',
      required: true,
      rankingTip: 'Unlocks Etsy aesthetic color filters without wasting any of your 13 tag slots.',
    },
    {
      key: 'audienceOrUseCase',
      label: 'Occasion / Gift Recipient',
      placeholder: 'e.g. Gift for Her, Housewarming, Bridesmaid',
      required: false,
      rankingTip: 'Powers high-converting Etsy Gift Mode & Occasion search filters.',
    },
  ],
  ebay: [
    {
      key: 'brand',
      label: 'Brand',
      placeholder: 'e.g. Nike, PeakSip, Unbranded',
      required: true,
      rankingTip: 'Mandatory Cassini Item Specific, missing Brand hides your item when buyers filter.',
    },
    {
      key: 'condition',
      label: 'Item Condition',
      placeholder: 'e.g. New with tags, New in box, Pre-owned',
      required: true,
      rankingTip: 'Required eBay field; transparent condition directly lifts Cassini CTR and cuts INAD returns.',
    },
    {
      key: 'modelOrMpn',
      label: 'Model / MPN / Style Code',
      placeholder: 'e.g. PS-750-BLK or Classic Straight',
      required: false,
      rankingTip: 'High-intent exact-match search term inside eBay’s strict 80-character title.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Measurements',
      placeholder: 'e.g. Men Large / 750ml / 12 in',
      required: true,
      rankingTip: 'Key left-hand sidebar filter on eBay search results.',
    },
    {
      key: 'color',
      label: 'Color',
      placeholder: 'e.g. Matte Black, Brown',
      required: true,
      rankingTip: 'Required Item Specific for visual category filtering.',
    },
  ],
  walmart: [
    {
      key: 'brand',
      label: 'Brand Name',
      placeholder: 'e.g. PeakSip',
      required: true,
      rankingTip: 'Required first element of Walmart’s 50–75 char Listing Quality Score (LQS) Product Name.',
    },
    {
      key: 'material',
      label: 'Defining Quality / Material',
      placeholder: 'e.g. Insulated Stainless Steel, Organic Bamboo',
      required: true,
      rankingTip: 'Drives Walmart’s Content & Discoverability score and 80-char Key Features.',
    },
    {
      key: 'color',
      label: 'Color',
      placeholder: 'e.g. Matte Black',
      required: true,
      rankingTip: 'Mandatory facet attribute on Walmart app & desktop search.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Count / Pack Size / Dimensions',
      placeholder: 'e.g. 25 oz, 3-Piece Set',
      required: true,
      rankingTip: 'Required for full LQS attribute completeness and US-unit clarity.',
    },
  ],
  shopee: [
    {
      key: 'brand',
      label: 'Brand',
      placeholder: 'e.g. PeakSip or No Brand',
      required: true,
      rankingTip: 'Required first slot in official Shopee title formula (Brand + Type + Model + Spec).',
    },
    {
      key: 'modelOrMpn',
      label: 'Model / Variation Name',
      placeholder: 'e.g. Pro Vacuum Series / Matte Black',
      required: false,
      rankingTip: 'Helps exact-match SEA mobile searches and clean variation labels.',
    },
    {
      key: 'material',
      label: 'Material',
      placeholder: 'e.g. 304 Stainless Steel, Cotton',
      required: true,
      rankingTip: 'Mandatory Shopee category attribute for search filter eligibility.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Capacity (cm / ml / pcs)',
      placeholder: 'e.g. 750ml · 1pc',
      required: true,
      rankingTip: 'Metric specs cut buyer chat questions and order cancellations on Shopee/Lazada.',
    },
  ],
  shopify: [
    {
      key: 'brand',
      label: 'Store / Vendor Brand',
      placeholder: 'e.g. Solace Home',
      required: false,
      rankingTip: 'Populates Shopify Vendor + Google Shopping Brand schema & SEO title suffix.',
    },
    {
      key: 'material',
      label: 'Primary Material / Craft',
      placeholder: 'e.g. 100% Natural Soy Wax, Full-Grain Leather',
      required: true,
      rankingTip: 'Strengthens Google Organic/AI Overview product clarity and on-page conversion.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Variant / Pack',
      placeholder: 'e.g. 8oz Amber Jar, Set of 3',
      required: true,
      rankingTip: 'Included cleanly in H1, URL handle, and Google Shopping structured specs.',
    },
    {
      key: 'color',
      label: 'Color / Finish',
      placeholder: 'e.g. Warm Amber, Matte Black',
      required: false,
      rankingTip: 'Powers Shopify collection filter tags and descriptive Image Alt-Text.',
    },
  ],
  custom: [
    {
      key: 'brand',
      label: 'Brand Name',
      placeholder: 'e.g. KalaVastra or Your Store Name',
      required: true,
      rankingTip: 'First slot in Google Title Formula ([Brand] + [Gender/Age Group] + [Product Type] + [Material] + [Color/Size]) & Product Identifiers.',
    },
    {
      key: 'material',
      label: 'Primary Material / Finish',
      placeholder: 'e.g. 304 Stainless Steel, Pure Linen',
      required: true,
      rankingTip: 'Populates Google Title, Build Material description section, product_highlight, and Shopping feed material.',
    },
    {
      key: 'sizeOrQuantity',
      label: 'Size / Dimensions / Pack',
      placeholder: 'e.g. Size M · 750ml, Pack of 1',
      required: true,
      rankingTip: 'Populates Fit & Dimensions section, Google size attribute, size_type, and size_system.',
    },
    {
      key: 'color',
      label: 'Color / Finish',
      placeholder: 'e.g. Matte Black, Indigo Blue',
      required: true,
      rankingTip: 'Required Google Shopping & Free Listings variant attribute.',
    },
    {
      key: 'modelOrMpn',
      label: 'MPN / Style Code (optional if GTIN set)',
      placeholder: 'e.g. KV-KUR-01',
      required: false,
      rankingTip: 'Used with brand when GTIN is unavailable (sets identifier_exists=false for custom/handmade items).',
    },
    {
      key: 'audienceOrUseCase',
      label: 'Gender / Age Group / Use Case',
      placeholder: 'e.g. Women Office & Festive Wear',
      required: false,
      rankingTip: 'Sets gender (Female/Male/Unisex), age_group (Adult/Kids/Toddler/Infant), and styling tips.',
    },
  ],
};

/**
 * Merges and deduplicates the required & high-ranking fields for the user's
 * currently selected marketplaces so Listing Studio exposes ONLY the fields
 * that actually move rankings on those exact portals.
 */
export function getRequiredFieldsForMarketplaces(
  marketplaces: readonly MarketplaceId[],
): StudioRequiredFieldSpec[] {
  const map = new Map<StudioDynamicFieldKey, StudioRequiredFieldSpec>();
  const order: StudioDynamicFieldKey[] = [];

  for (const mpId of marketplaces) {
    const skill = requireMarketplaceSkill(mpId);
    const defs = CHANNEL_REQUIRED_FIELDS[mpId] ?? [];
    for (const def of defs) {
      const existing = map.get(def.key);
      if (!existing) {
        order.push(def.key);
        map.set(def.key, {
          key: def.key,
          label: def.label,
          placeholder: def.placeholder,
          required: def.required,
          requiredBy: def.required ? [skill.display_name] : [],
          recommendedBy: def.required ? [] : [skill.display_name],
          rankingTip: def.rankingTip,
        });
      } else {
        if (def.required) {
          existing.required = true;
          if (!existing.requiredBy.includes(skill.display_name)) {
            existing.requiredBy.push(skill.display_name);
          }
        } else if (!existing.recommendedBy.includes(skill.display_name)) {
          existing.recommendedBy.push(skill.display_name);
        }
      }
    }
  }

  // Required fields first, then recommended
  return order
    .map((k) => map.get(k)!)
    .sort((a, b) => Number(b.required) - Number(a.required));
}

export interface MarketplacePortalField {
  key: string;
  label: string;
  value: string;
  required: boolean;
  hint?: string;
}

function findAttr(listing: MarketplaceListingOutput, pattern: RegExp, fallback = 'Verify before publishing'): string {
  const hit = listing.attributes.find((a) => pattern.test(a.key));
  return hit?.value?.trim() || fallback;
}

function toUrlHandle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 72);
}

/**
 * Returns the exact seller-portal fields tailored to each marketplace
 * (e.g. Flipkart's rich multi-field catalog vs Meesho's compact fields vs Etsy's 13-tag discovery fields).
 */
export function buildMarketplacePortalFields(
  listing: MarketplaceListingOutput,
  opts?: { imageAnalysis?: string | null },
): MarketplacePortalField[] {
  const material = findAttr(listing, /material|metal|fabric/i);
  const color = findAttr(listing, /color|colour|finish|tone/i, opts?.imageAnalysis ? 'Match photo finish' : 'Verify color');
  const size = findAttr(listing, /size|dimension|quantity|pack|weight/i, 'Standard / Pack of 1');
  const brand = findAttr(listing, /^brand$/i, 'Generic / Your Brand');
  const category =
    listing.attributes.find((a) => /^category$/i.test(a.key))?.value?.trim() ||
    findAttr(listing, /category|product type|item type/i, 'General');
  const style = findAttr(listing, /style|occasion|pattern|design|use case/i, 'Everyday / Gift-ready');
  const origin = findAttr(listing, /country|origin/i, 'Specify Country of Origin (verify before publishing)');
  const condition = findAttr(listing, /condition/i, 'New with tags / New in box (verify)');
  const modelMpn = findAttr(listing, /model|mpn/i, listing.sku);

  switch (listing.marketplace) {
    case 'flipkart':
      return [
        { key: 'title', label: 'Product Title', value: listing.title, required: true, hint: 'Flipkart Catalog Title' },
        { key: 'brand', label: 'Brand', value: brand, required: true, hint: 'Registered brand or Generic' },
        { key: 'style_code', label: 'Style / Model Code (SKU)', value: modelMpn, required: true, hint: 'Unique seller SKU' },
        { key: 'color', label: 'Color / Finish', value: color, required: true, hint: 'Primary visible color' },
        { key: 'material', label: 'Primary Material', value: material, required: true, hint: 'Must match physical item' },
        { key: 'pack_of', label: 'Pack Of / Net Quantity', value: size, required: true, hint: 'Units inside one box' },
        { key: 'ideal_for', label: 'Ideal For / Occasion', value: style, required: false, hint: 'Buyer filter attribute' },
        {
          key: 'highlights',
          label: `Key Highlights (${listing.bullets.length})`,
          value: listing.bullets.map((b) => `• ${b}`).join('\n'),
          required: true,
          hint: 'Bullet points shown near price',
        },
        {
          key: 'search_keywords',
          label: 'Search Keywords (Top 5)',
          value: (listing.searchTerms ? listing.searchTerms.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean) : listing.tags).slice(0, 5).join(', '),
          required: true,
          hint: 'Flipkart allows up to 5 high-intent keywords',
        },
        { key: 'description', label: 'Product Description', value: listing.longDescription, required: true },
        { key: 'country_of_origin', label: 'Country of Origin', value: origin, required: true, hint: 'Mandatory catalog field' },
      ];

    case 'meesho':
      return [
        { key: 'product_name', label: 'Product Name', value: listing.title, required: true, hint: 'Keep concise & clear for mobile shoppers' },
        { key: 'category', label: 'Category', value: category, required: true },
        { key: 'color', label: 'Color', value: color, required: true },
        { key: 'material', label: 'Material / Base', value: material, required: true },
        { key: 'size', label: 'Size / Free Size', value: size, required: true, hint: 'Select Free Size if non-apparel' },
        { key: 'net_quantity', label: 'Net Quantity (N)', value: size, required: true, hint: 'Mandatory Meesho field' },
        { key: 'description', label: 'Product Description', value: `${listing.shortDescription}\n\n${listing.bullets.map((b) => `• ${b}`).join('\n')}`, required: true, hint: 'Simple, mobile-friendly copy' },
        { key: 'country_of_origin', label: 'Country of Origin', value: origin, required: true },
      ];

    case 'etsy':
      return [
        { key: 'title', label: 'Listing Title (≤140 chars)', value: listing.title, required: true, hint: 'Front-load buyer search phrase' },
        { key: 'tags', label: `13 Search Tags (${listing.tags.length}/13)`, value: listing.tags.slice(0, 13).join(', '), required: true, hint: 'Max 20 chars per tag' },
        { key: 'materials', label: 'Materials', value: material, required: false, hint: 'Helps Etsy filter matching' },
        { key: 'color', label: 'Primary Color', value: color, required: false, hint: 'Unlocks Etsy color search filter' },
        { key: 'style_occasion', label: 'Style & Occasion', value: style, required: false, hint: 'Gift / Holiday / Everyday' },
        { key: 'description', label: 'Listing Description', value: listing.longDescription || listing.shortDescription, required: true, hint: 'First 160 chars power Etsy SEO' },
        { key: 'seo_meta', label: 'SEO Meta Description', value: listing.seoMeta.metaDescription, required: false },
      ];

    case 'amazon':
      return [
        { key: 'title', label: 'Item Name / Title (≤200 chars)', value: listing.title, required: true, hint: 'Brand + Type + Key Spec + Finish' },
        { key: 'brand', label: 'Brand', value: brand, required: true },
        { key: 'sku', label: 'Seller SKU', value: listing.sku, required: true },
        {
          key: 'bullets',
          label: `Key Product Features (${listing.bullets.length} Bullets)`,
          value: listing.bullets.map((b) => `• ${b}`).join('\n'),
          required: true,
          hint: 'Benefit-led, claim-safe bullets',
        },
        { key: 'search_terms', label: 'Backend Search Terms (≤250 bytes)', value: listing.searchTerms, required: true, hint: 'Space-separated, no commas or repeats' },
        { key: 'description', label: 'Product Description', value: listing.longDescription, required: true },
        { key: 'material_color', label: 'Material & Color', value: `${material} · ${color}`, required: true },
      ];

    case 'ebay':
      return [
        { key: 'title', label: 'Listing Title (≤80 chars)', value: listing.title, required: true, hint: 'Strict 80-char eBay limit' },
        { key: 'condition', label: 'Condition', value: condition, required: true },
        { key: 'item_specifics', label: 'Item Specifics', value: `Brand: ${brand} | MPN: ${modelMpn} | Type: ${category} | Material: ${material} | Color: ${color} | Size: ${size}`, required: true, hint: 'Drives eBay left-hand filters' },
        { key: 'description', label: 'Item Description', value: `${listing.shortDescription}\n\n${listing.bullets.map((b) => `• ${b}`).join('\n')}${listing.longDescription && !listing.longDescription.includes(listing.shortDescription.slice(0, 40)) ? `\n\n${listing.longDescription}` : ''}`, required: true },
      ];

    case 'shopify':
      return [
        { key: 'title', label: 'Product Title', value: listing.title, required: true },
        { key: 'short_hook', label: 'Above-the-Fold Hook', value: listing.shortDescription, required: false },
        { key: 'body_html', label: 'Product Description', value: listing.longDescription || listing.bullets.map((b) => `• ${b}`).join('\n'), required: true },
        { key: 'product_type', label: 'Product Type & Vendor', value: `${category} · ${brand}`, required: false },
        { key: 'tags', label: 'Product Tags', value: listing.tags.join(', '), required: false, hint: 'Powers Shopify collections' },
        { key: 'handle', label: 'URL Handle', value: `/products/${toUrlHandle(listing.title)}`, required: true },
        { key: 'seo_title', label: 'Search Engine Title (≤60 chars)', value: listing.seoMeta.seoTitle, required: false },
        { key: 'meta_description', label: 'Meta Description (≤160 chars)', value: listing.seoMeta.metaDescription, required: false },
        { key: 'alt_text', label: 'Primary Image Alt-Text', value: listing.altTextSuggestions[0] ?? listing.title, required: false },
      ];

    case 'walmart':
      return [
        { key: 'product_name', label: 'Product Name (≤75 chars)', value: listing.title, required: true, hint: 'Concise Walmart naming rule' },
        { key: 'key_features', label: `Key Features (${listing.bullets.length})`, value: listing.bullets.map((b) => `• ${b}`).join('\n'), required: true },
        { key: 'short_description', label: 'Short Description', value: listing.shortDescription, required: true },
        { key: 'long_description', label: 'Site Description', value: listing.longDescription, required: true },
        { key: 'brand_specs', label: 'Brand / Color / Material / Size', value: `${brand} · ${color} · ${material} · ${size}`, required: true },
      ];

    case 'custom': {
      const gmc = listing.googleMerchant;
      if (gmc) {
        return [
          {
            key: 'structured_title',
            label: 'title / structured_title (≤150c · 70c mobile fold)',
            value: gmc.title,
            required: true,
            hint: `digital_source_type: ${gmc.structured_title.digital_source_type} · Mobile fold: "${gmc.mobile_fold_preview}"`,
          },
          {
            key: 'url_handle',
            label: 'Clean URL Slug',
            value: `/products/${toUrlHandle(gmc.title)}`,
            required: true,
            hint: 'SEO-friendly URL path',
          },
          {
            key: 'product_highlight',
            label: `product_highlight (${gmc.product_highlight.length} highlights · <150c each)`,
            value: gmc.product_highlight.map((b) => `• ${b}`).join('\n'),
            required: true,
          },
          {
            key: 'structured_description',
            label: 'description / structured_description (500–1,000c recommended)',
            value: gmc.description,
            required: true,
            hint: `digital_source_type: ${gmc.structured_description.digital_source_type}`,
          },
          {
            key: 'product_detail',
            label: `product_detail (${gmc.product_detail.length} pairs)`,
            value: gmc.product_detail
              .map((d) => `${d.section_name} > ${d.attribute_name}: ${d.attribute_value}`)
              .join('\n'),
            required: true,
          },
          {
            key: 'google_product_category',
            label: 'google_product_category',
            value: gmc.google_product_category,
            required: true,
            hint: '2 to 3+ levels deep Google Product Taxonomy',
          },
          {
            key: 'product_type',
            label: 'product_type (Breadcrumb Hierarchy)',
            value: gmc.product_type,
            required: true,
          },
          {
            key: 'identifiers',
            label: 'Product Identifiers (brand / gtin / mpn / identifier_exists)',
            value: `brand: ${gmc.brand} | gtin: ${gmc.gtin || '(unavailable)'} | mpn: ${gmc.mpn} | identifier_exists: ${gmc.identifier_exists}`,
            required: true,
          },
          {
            key: 'variant_apparel',
            label: 'Variant & Apparel Attributes',
            value: `color: ${gmc.color} | material: ${gmc.material} | gender: ${gmc.gender} | age_group: ${gmc.age_group} | condition: ${gmc.condition} | size: ${gmc.size} | size_type: ${gmc.size_type} | size_system: ${gmc.size_system} | item_group_id: ${gmc.item_group_id}`,
            required: true,
          },
          { key: 'seo_title', label: 'SEO Meta Title (≤60 chars)', value: listing.seoMeta.seoTitle, required: true, hint: 'Google Search title link' },
          { key: 'meta_description', label: 'SEO Meta Description (≤155 chars)', value: listing.seoMeta.metaDescription, required: true, hint: 'Google Search snippet' },
          { key: 'tags', label: 'Collection / Filter Tags', value: listing.tags.join(', '), required: false },
        ];
      }
      return [
        { key: 'h1_title', label: 'Product Title (≤150c · 70c mobile fold)', value: listing.title, required: true, hint: 'Works for Google Merchant Center & custom storefronts' },
        { key: 'url_handle', label: 'Clean URL Slug', value: `/products/${toUrlHandle(listing.title)}`, required: true, hint: 'SEO-friendly URL path' },
        { key: 'short_hook', label: 'Short Summary / Excerpt', value: listing.shortDescription, required: true },
        { key: 'highlights', label: `product_highlight (${listing.bullets.length})`, value: listing.bullets.map((b) => `• ${b}`).join('\n'), required: true },
        { key: 'description', label: 'Full Product Description', value: listing.longDescription, required: true },
        { key: 'seo_title', label: 'SEO Meta Title (≤60 chars)', value: listing.seoMeta.seoTitle, required: true, hint: 'Google Search title link' },
        { key: 'meta_description', label: 'SEO Meta Description (≤155 chars)', value: listing.seoMeta.metaDescription, required: true, hint: 'Google Search snippet' },
        { key: 'alt_text', label: 'Primary Image Alt-Text', value: listing.altTextSuggestions[0] ?? listing.title, required: false },
        { key: 'tags', label: 'Category / Collection Tags', value: listing.tags.join(', '), required: false },
        { key: 'specs', label: 'Brand, Material, Color & Pack Spec', value: `${brand} · ${material} · ${color} · ${size}`, required: false },
      ];
    }

    case 'shopee':
    default:
      return [
        { key: 'product_name', label: 'Product Name (≤120 chars)', value: listing.title, required: true },
        { key: 'highlights', label: 'Key Highlights', value: listing.bullets.map((b) => `• ${b}`).join('\n'), required: true },
        { key: 'description', label: 'Product Description', value: listing.longDescription, required: true },
        { key: 'hashtags', label: 'Search Keywords / Hashtags', value: listing.tags.map((t) => `#${t.replace(/\s+/g, '')}`).join(' '), required: false },
        { key: 'specs', label: 'Brand, Model, Material & Variation', value: `${brand} · ${modelMpn} · ${material} · ${color} · ${size}`, required: true },
      ];
  }
}
