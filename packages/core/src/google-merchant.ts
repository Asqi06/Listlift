import { trimAtWordBoundary } from './ranking-rules.js';

export type GoogleGender = 'Female' | 'Male' | 'Unisex';
export type GoogleAgeGroup = 'Adult' | 'Kids' | 'Toddler' | 'Infant';

export interface GoogleMerchantStructuredText {
  digital_source_type: 'trained_algorithmic_media';
  content: string;
}

export interface GoogleMerchantProductDetail {
  section_name: string;
  attribute_name: string;
  attribute_value: string;
}

export interface GoogleMerchantData {
  // 1. Product Title Optimization (title / structured_title)
  title: string;
  structured_title: GoogleMerchantStructuredText;
  mobile_fold_preview: string;

  // 2. Product Description Optimization (description / structured_description)
  description: string;
  structured_description: GoogleMerchantStructuredText;

  // 3. Product Highlights & Technical Details
  product_highlight: string[];
  product_detail: GoogleMerchantProductDetail[];

  // 4. Categorization & Product Identification
  google_product_category: string;
  product_type: string;
  brand: string;
  gtin: string;
  mpn: string;
  identifier_exists: boolean;

  // 5. Variant & Apparel Attributes
  color: string;
  material: string;
  gender: GoogleGender;
  age_group: GoogleAgeGroup;
  condition: 'new';
  size: string;
  size_type: string;
  size_system: string;
  item_group_id: string;
}

export interface GoogleMerchantBuildInput {
  productName: string;
  brand?: string;
  category?: string;
  material?: string;
  sizeOrQuantity?: string;
  color?: string;
  condition?: string;
  modelOrMpn?: string;
  audienceOrUseCase?: string;
  sku: string;
  gtin?: string;
  gender?: string;
  ageGroup?: string;
  sizeType?: string;
  sizeSystem?: string;
  itemGroupId?: string;
  title: string;
  description: string;
  highlights: readonly string[];
  aiOverride?: {
    structured_title?: { digital_source_type?: string; content?: string };
    structured_description?: { digital_source_type?: string; content?: string };
    product_highlight?: string[];
    product_detail?: Array<{ section_name?: string; attribute_name?: string; attribute_value?: string }>;
    google_product_category?: string;
    product_type?: string;
    brand?: string;
    gtin?: string;
    mpn?: string;
    identifier_exists?: boolean;
    color?: string;
    material?: string;
    gender?: string;
    age_group?: string;
    condition?: string;
    size?: string;
    size_type?: string;
    size_system?: string;
    item_group_id?: string;
  };
}

/**
 * Strips URLs, promotional claims, decorative symbols, and fixes ALL CAPS lines
 * to satisfy Google Merchant Center editorial policies.
 */
export function sanitizeGoogleMerchantText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/\b(free shipping|free delivery|best price|lowest price|best seller|guaranteed #?1|100% guaranteed|100% free|buy now|limited time offer)\b/gi, '')
    .replace(/[★☆✦✧♥❤🔥✨⚡💎💯✔✓➜→•!*~]+/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/,\s*,+/g, ',')
    .replace(/^\s*[,.\-|:/]+|\s*[,|:/-]+$/g, '')
    .trim();
}

export function inferGenderAndAgeGroup(
  text: string,
  explicitGender?: string,
  explicitAgeGroup?: string,
): { gender: GoogleGender; ageGroup: GoogleAgeGroup } {
  const lower = text.toLowerCase();

  let gender: GoogleGender = 'Unisex';
  const gNorm = (explicitGender || '').trim().toLowerCase();
  if (gNorm === 'female' || gNorm === 'women' || gNorm === 'woman') gender = 'Female';
  else if (gNorm === 'male' || gNorm === 'men' || gNorm === 'man') gender = 'Male';
  else if (gNorm === 'unisex') gender = 'Unisex';
  else if (/\b(women|woman|female|ladies|girl|girls|for her|bridal|kurti|kurta\s+set|saree|lehenga|earring|studs?|necklace|bangles?|blouse|dress)\b/i.test(lower)) {
    gender = 'Female';
  } else if (/\b(men|man|male|boys?|for him|beard|sherwani|menswear)\b/i.test(lower)) {
    gender = 'Male';
  }

  let ageGroup: GoogleAgeGroup = 'Adult';
  const aNorm = (explicitAgeGroup || '').trim().toLowerCase();
  if (aNorm === 'infant' || aNorm === 'baby') ageGroup = 'Infant';
  else if (aNorm === 'toddler') ageGroup = 'Toddler';
  else if (aNorm === 'kids' || aNorm === 'child' || aNorm === 'children') ageGroup = 'Kids';
  else if (aNorm === 'adult') ageGroup = 'Adult';
  else if (/\b(infant|newborn|baby)\b/i.test(lower)) ageGroup = 'Infant';
  else if (/\b(toddler)\b/i.test(lower)) ageGroup = 'Toddler';
  else if (/\b(kids?|child|children|junior|boys?|girls?)\b/i.test(lower)) ageGroup = 'Kids';

  return { gender, ageGroup };
}

export function inferGoogleProductCategory(productText: string, fallbackCategory?: string): string {
  const lower = `${productText} ${fallbackCategory || ''}`.toLowerCase();

  if (/\b(earring|stud|ring|necklace|bracelet|jewelry|jewellery|bangle|pendant)\b/.test(lower)) {
    if (/\bring\b/.test(lower)) return 'Apparel & Accessories > Jewelry > Rings';
    if (/\b(earring|stud)\b/.test(lower)) return 'Apparel & Accessories > Jewelry > Earrings';
    if (/\b(necklace|pendant)\b/.test(lower)) return 'Apparel & Accessories > Jewelry > Necklaces';
    if (/\b(bracelet|bangle)\b/.test(lower)) return 'Apparel & Accessories > Jewelry > Bracelets';
    return 'Apparel & Accessories > Jewelry';
  }
  if (/\b(kurta|kurti|saree|dress|tunic|shirt|t-shirt|tee|hoodie|jacket|apparel|clothing|trouser|pants)\b/.test(lower)) {
    if (/\b(shirt|t-shirt|tee|kurta|kurti|top|blouse|hoodie)\b/.test(lower)) {
      return 'Apparel & Accessories > Clothing > Shirts & Tops';
    }
    if (/\b(dress|saree|lehenga|tunic)\b/.test(lower)) {
      return 'Apparel & Accessories > Clothing > Dresses';
    }
    return 'Apparel & Accessories > Clothing';
  }
  if (/\b(shoe|sneaker|sandal|boot|footwear|slipper|loafer)\b/.test(lower)) {
    return 'Apparel & Accessories > Shoes';
  }
  if (/\b(bag|backpack|wallet|tote|purse|pouch|handbag|sleeve)\b/.test(lower)) {
    return 'Apparel & Accessories > Handbags, Wallets & Cases > Handbags';
  }
  if (/\b(candle|diffuser|incense|aromatherapy|fragrance)\b/.test(lower)) {
    return 'Home & Garden > Decor > Home Fragrance > Candles';
  }
  if (/\b(bottle|flask|tumbler|mug|cup)\b/.test(lower)) {
    return 'Home & Garden > Kitchen & Dining > Food & Beverage Storage > Water Bottles';
  }
  if (/\b(cutting board|chopping|pan|bowl|kitchen|utensil|cookware)\b/.test(lower)) {
    return 'Home & Garden > Kitchen & Dining > Kitchen Tools & Utensils';
  }
  if (/\b(lamp|lighting|diya|lantern)\b/.test(lower)) {
    return 'Home & Garden > Lighting > Lamps';
  }
  if (/\b(pillow|cushion|bedsheet|rug|blanket|curtain|vase|decor)\b/.test(lower)) {
    return 'Home & Garden > Decor';
  }
  if (/\b(serum|cream|lotion|balm|skincare|cosmetic|oil|soap)\b/.test(lower)) {
    return 'Health & Beauty > Personal Care > Cosmetics > Skin Care';
  }
  if (/\b(headphone|earphone|speaker|charger|cable|phone case|electronics)\b/.test(lower)) {
    return 'Electronics > Electronics Accessories';
  }
  return 'Home & Garden > Household Supplies > Everyday Essentials';
}

export function inferProductTypeBreadcrumb(
  googleCategory: string,
  gender: GoogleGender,
  productName: string,
): string {
  const leaf = productName
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join(' ');
  const gLabel = gender === 'Female' ? 'Women' : gender === 'Male' ? 'Men' : 'Unisex';
  if (googleCategory.startsWith('Apparel & Accessories > ')) {
    const sub = googleCategory.replace('Apparel & Accessories > ', '');
    return `Apparel > ${gLabel} > ${sub}`;
  }
  const parts = googleCategory.split('>').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.join(' > ');
  return `${parts.join(' > ')} > ${leaf || 'Featured'}`;
}

export function inferParentItemGroupId(brand: string, productName: string, explicitGroupId?: string): string {
  if (explicitGroupId?.trim()) {
    return explicitGroupId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 50);
  }
  const bCode = (brand || 'LL').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'LL';
  const strippedProduct = productName
    .replace(/\b(size\s+[a-z0-9]+|pack\s+of\s+\d+|\d+\s?(?:oz|ml|l|g|kg|cm|mm|pcs?))\b/gi, '')
    .trim();
  const pCode = (strippedProduct || productName)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 14) || 'PRODUCT';
  return `GRP-${bCode}-${pCode}`;
}

export function inferValidGtin(rawGtin?: string): string {
  const digits = (rawGtin || '').replace(/\D/g, '');
  if ([8, 12, 13, 14].includes(digits.length)) return digits;
  return '';
}

function inferSizeSystem(sizeText: string, explicit?: string): string {
  if (explicit?.trim()) return explicit.trim().toUpperCase().slice(0, 10);
  const lower = sizeText.toLowerCase();
  if (/\b(uk)\b/.test(lower)) return 'UK';
  if (/\b(eu)\b/.test(lower)) return 'EU';
  if (/\b(in|india|kurta|saree|ml|cm|mm|g|kg|inr)\b/.test(lower)) return 'IN';
  return 'US';
}

function inferSizeType(sizeText: string, explicit?: string): string {
  if (explicit?.trim()) return explicit.trim().toLowerCase().slice(0, 24);
  const lower = sizeText.toLowerCase();
  if (/\bpetite\b/.test(lower)) return 'petite';
  if (/\bplus\b/.test(lower)) return 'plus';
  if (/\b(tall|big)\b/.test(lower)) return 'big and tall';
  if (/\bmaternity\b/.test(lower)) return 'maternity';
  return 'regular';
}

/**
 * Builds the complete, spec-compliant Google Merchant Center data structure for a Custom Website listing.
 */
export function buildGoogleMerchantData(input: GoogleMerchantBuildInput): GoogleMerchantData {
  const ai = input.aiOverride;
  const combinedContext = `${input.productName} ${input.audienceOrUseCase || ''} ${input.category || ''} ${input.sizeOrQuantity || ''}`;
  const { gender, ageGroup } = inferGenderAndAgeGroup(
    combinedContext,
    ai?.gender || input.gender,
    ai?.age_group || input.ageGroup,
  );

  const brand = (ai?.brand || input.brand || '').trim() || 'Handmade / Custom Brand';
  const color = (ai?.color || input.color || '').trim() || 'Standard Finish';
  const material = (ai?.material || input.material || '').trim() || 'Durable Everyday Material';
  const size = (ai?.size || input.sizeOrQuantity || '').trim() || 'One Size';
  const gtin = inferValidGtin(ai?.gtin || input.gtin);
  const mpn = (ai?.mpn || input.modelOrMpn || input.sku).trim();
  const identifierExists = gtin ? true : (ai?.identifier_exists === true && Boolean(gtin));

  const title = trimAtWordBoundary(
    sanitizeGoogleMerchantText(ai?.structured_title?.content || input.title || input.productName),
    150,
  ) || trimAtWordBoundary(input.productName, 150);

  const mobileFoldPreview =
    title.length > 70 ? `${title.slice(0, 70).trim()}...` : title;

  const description = trimAtWordBoundary(
    sanitizeGoogleMerchantText(ai?.structured_description?.content || input.description),
    5000,
  );

  // Enforce 4 to 6 concise highlights (<150 chars each)
  const rawHighlights = (ai?.product_highlight?.length ? ai.product_highlight : input.highlights)
    .map((h) => trimAtWordBoundary(sanitizeGoogleMerchantText(String(h)), 149))
    .filter(Boolean);
  const dedupedHighlights: string[] = [];
  const seenHl = new Set<string>();
  const fallbackPool = [
    ...rawHighlights,
    `Primary Material: Built with ${material} for lasting everyday durability and finish.`,
    `Precise Sizing: Supplied as ${size} (${color}) with accurate ready-to-wear proportions.`,
    `Targeted Design: Tailored for ${ageGroup.toLowerCase()} ${gender.toLowerCase()} shoppers seeking dependable comfort.`,
    `Simple Maintenance: Easy to clean and store to keep appearance sharp over repeated use.`,
  ];
  for (const cand of fallbackPool) {
    if (dedupedHighlights.length >= 6) break;
    const clean = trimAtWordBoundary(sanitizeGoogleMerchantText(cand), 149);
    const key = clean.toLowerCase();
    if (clean.length >= 10 && !seenHl.has(key)) {
      seenHl.add(key);
      dedupedHighlights.push(clean);
    }
    if (dedupedHighlights.length >= 6) break;
  }

  const googleCategory =
    (ai?.google_product_category && ai.google_product_category.includes('>')
      ? ai.google_product_category.trim()
      : '') || inferGoogleProductCategory(combinedContext, input.category);

  const productType =
    (ai?.product_type && ai.product_type.includes('>') ? ai.product_type.trim() : '') ||
    inferProductTypeBreadcrumb(googleCategory, gender, input.productName);

  const sizeType = inferSizeType(combinedContext, ai?.size_type || input.sizeType);
  const sizeSystem = inferSizeSystem(combinedContext, ai?.size_system || input.sizeSystem);
  const itemGroupId = inferParentItemGroupId(brand, input.productName, ai?.item_group_id || input.itemGroupId);

  // Merge structured product_detail key-value pairs cleanly
  const detailList: GoogleMerchantProductDetail[] = [];
  const detailSeen = new Set<string>();
  const addDetail = (section: string, name: string, val: string) => {
    const s = section.trim();
    const n = name.trim();
    const v = val.trim();
    if (!s || !n || !v) return;
    const key = `${s.toLowerCase()}::${n.toLowerCase()}`;
    if (detailSeen.has(key)) return;
    detailSeen.add(key);
    detailList.push({ section_name: s, attribute_name: n, attribute_value: v });
  };

  if (Array.isArray(ai?.product_detail)) {
    for (const d of ai.product_detail) {
      if (d?.section_name && d?.attribute_name && d?.attribute_value) {
        addDetail(String(d.section_name), String(d.attribute_name), String(d.attribute_value));
      }
    }
  }
  addDetail('General', 'Brand', brand);
  addDetail('General', 'Condition', 'new');
  addDetail('Specifications', 'Primary Material', material);
  addDetail('Specifications', 'Color & Finish', color);
  addDetail('Sizing & Fit', 'Size / Dimensions', size);
  addDetail('Sizing & Fit', 'Gender & Age Group', `${gender} / ${ageGroup}`);
  addDetail('Sizing & Fit', 'Size Type / System', `${sizeType} (${sizeSystem})`);

  return {
    title,
    structured_title: {
      digital_source_type: 'trained_algorithmic_media',
      content: title,
    },
    mobile_fold_preview: mobileFoldPreview,
    description,
    structured_description: {
      digital_source_type: 'trained_algorithmic_media',
      content: description,
    },
    product_highlight: dedupedHighlights.slice(0, 6),
    product_detail: detailList,
    google_product_category: googleCategory,
    product_type: productType,
    brand,
    gtin,
    mpn,
    identifier_exists: identifierExists,
    color,
    material,
    gender,
    age_group: ageGroup,
    condition: 'new',
    size,
    size_type: sizeType,
    size_system: sizeSystem,
    item_group_id: itemGroupId,
  };
}
