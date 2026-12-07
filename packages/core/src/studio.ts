import { z } from 'zod';
import { requireMarketplaceSkill, type MarketplaceSkill } from '@listlift/skills';
import { MarketplaceIdSchema } from './schemas.js';
import { generateTitleOptions } from './title.js';
import { generateDescriptionAndBullets } from './description.js';
import { generateTagsAndKeywords } from './tags.js';
import { generateSkus } from './sku.js';
import { scoreListing, type ListingScoreResult } from './scorer.js';
import { compareCompetitors, type CompetitorEntry, type PriceBand } from './compare.js';
import { buildOptimizationPlan, type MarketplaceOptimizationPlan } from './ranking-rules.js';
import { buildGoogleMerchantData, type GoogleMerchantData } from './google-merchant.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English (Global)' },
  { code: 'hi', label: 'Hindi / Hinglish' },
  { code: 'ta', label: 'Tamil' },
  { code: 'bn', label: 'Bengali' },
  { code: 'es', label: 'Spanish' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'id', label: 'Indonesian' },
  { code: 'de', label: 'German' },
  { code: 'fr', label: 'French' },
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const StudioGenerateRequestSchema = z.object({
  productName: z.string().trim().min(2, 'Enter a product name').max(200),
  brand: z.string().trim().max(60).optional().default(''),
  category: z.string().trim().max(80).optional().default('Home & Lifestyle'),
  material: z.string().trim().max(100).optional().default(''),
  sizeOrQuantity: z.string().trim().max(80).optional().default(''),
  color: z.string().trim().max(60).optional(),
  countryOfOrigin: z.string().trim().max(60).optional(),
  condition: z.string().trim().max(60).optional(),
  modelOrMpn: z.string().trim().max(80).optional(),
  gtin: z.string().trim().max(32).optional(),
  gender: z.string().trim().max(24).optional(),
  ageGroup: z.string().trim().max(24).optional(),
  sizeType: z.string().trim().max(24).optional(),
  sizeSystem: z.string().trim().max(16).optional(),
  itemGroupId: z.string().trim().max(60).optional(),
  audienceOrUseCase: z.string().trim().max(100).optional().default(''),
  hardFacts: z.array(z.string().trim().min(1).max(160)).max(10).optional().default([]),
  keywords: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
  competitorUrls: z.array(z.string().trim().max(300)).max(8).optional().default([]),
  imageNotes: z.string().trim().max(300).optional().default(''),
  marketplaces: z.array(MarketplaceIdSchema).min(1).max(9),
  language: z.enum(['en', 'hi', 'ta', 'bn', 'es', 'pt', 'id', 'de', 'fr']).optional().default('en'),
  tone: z.enum(['neutral', 'premium', 'playful']).optional().default('neutral'),
});

export type StudioGenerateRequest = z.infer<typeof StudioGenerateRequestSchema>;

export interface AbTitleVariant {
  angle: 'Search-First SEO' | 'Benefit & Gift Hook' | 'Short Mobile CTR';
  title: string;
  ctrScore: number;
  length: number;
  mobileFold: string;
  rationale: string;
}

export function buildAbTitlePack(
  titles: string[],
  maxChars: number,
): AbTitleVariant[] {
  const angles: Array<{ angle: AbTitleVariant['angle']; rationale: string }> = [
    { angle: 'Search-First SEO', rationale: 'Front-loads primary buyer search terms and concrete specs for high search indexing.' },
    { angle: 'Benefit & Gift Hook', rationale: 'Highlights use-case and buyer benefit early to lift browse & gift-shopper CTR.' },
    { angle: 'Short Mobile CTR', rationale: 'Concise under-80c mobile-first title that avoids truncation on phone search cards.' },
  ];

  const unique = Array.from(new Set(titles.map((t) => t.trim()).filter(Boolean)));
  const primary = unique[0] ?? 'Product Listing';
  const shortVariant =
    unique[2] ||
    (primary.length > 74 ? `${primary.slice(0, 72).replace(/[,\-|/]+$/, '').trim()}` : primary);
  const candidates = [unique[0] ?? primary, unique[1] ?? primary, shortVariant];

  return angles.map((meta, idx) => {
    const raw = (candidates[idx] ?? primary).slice(0, maxChars).trim();
    const len = raw.length;
    const withinCap = len > 0 && len <= maxChars;
    const hasNumericSpec = /\d/.test(raw);
    const mobileGood = len >= 38 && len <= Math.min(maxChars, 145);
    const bannedHit = /\b(best seller|100% guaranteed|miracle|free shipping|cheap)\b/i.test(raw);
    let score = 74;
    if (withinCap) score += 10;
    if (hasNumericSpec) score += 6;
    if (mobileGood) score += 6;
    if (idx === 2 && len <= 82) score += 4;
    if (bannedHit) score -= 18;
    const ctrScore = Math.max(45, Math.min(98, score));
    const mobileFold = len > 72 ? `${raw.slice(0, 70).trim()}…` : raw;
    return {
      angle: meta.angle,
      title: raw,
      ctrScore,
      length: len,
      mobileFold,
      rationale: meta.rationale,
    };
  });
}

export interface ClaimAudit {
  claim: string;
  grounded: boolean;
  source: 'user_input' | 'marketplace_rule' | 'needs_verification';
}

export interface MarketplaceListingOutput {
  marketplace: string;
  marketplaceName: string;
  lastVerified: string;
  title: string;
  alternateTitles: string[];
  abTitles?: AbTitleVariant[];
  sku: string;
  shortDescription: string;
  longDescription: string;
  bullets: string[];
  tags: string[];
  searchTerms: string;
  categorySuggestion: string;
  attributes: Array<{ key: string; value: string; source: 'user_input' | 'inferred' }>;
  seoMeta: {
    seoTitle: string;
    metaDescription: string;
  };
  altTextSuggestions: string[];
  score: ListingScoreResult;
  optimizationPlan?: MarketplaceOptimizationPlan;
  googleMerchant?: GoogleMerchantData;
  claims: ClaimAudit[];
  uploadGuide: string[];
  formattedCopyAll: string;
  exportCsv: string;
}

export interface StudioEvidencePack {
  queriesPlanned: string[];
  sources: Array<{ label: string; title: string; price?: number; currency: string }>;
  keywordGaps: string[];
  priceBand: PriceBand | null;
  titlePatterns: string[];
  cacheHit: boolean;
}

export interface StudioGenerateResult {
  id: string;
  createdAt: string;
  productName: string;
  language: string;
  tone: string;
  evidence: StudioEvidencePack;
  listings: MarketplaceListingOutput[];
}

function buildUploadGuide(skill: MarketplaceSkill): string[] {
  return [
    `Open your ${skill.display_name} Seller dashboard and start a new listing (or bulk upload via ${skill.export_template}).`,
    `Paste the Title and confirm primary buyer terms sit inside the first ${skill.algorithm.mobile_fold_chars} chars (formula: ${skill.title_formula.pattern}).`,
    `Fill all ${skill.display_name} filter attributes (${skill.key_attributes.slice(0, 5).join(', ')}) and ${skill.backend_rules.format.toLowerCase()}.`,
    `Follow the ${skill.display_name} image shot list (start with: ${skill.image_plan[0]}) and double-check locked facts before publishing.`,
  ];
}

export function generateStudioListings(
  req: StudioGenerateRequest,
  options?: { competitors?: CompetitorEntry[]; cacheHit?: boolean },
): StudioGenerateResult {
  // NEVER fabricate fake competitor listings — only benchmark REAL live competitors when provided
  const realCompetitors =
    options?.competitors && options.competitors.length > 0 ? options.competitors : [];

  const comparison =
    realCompetitors.length >= 2
      ? compareCompetitors({
          yourTitle: req.productName,
          yourKeywords: req.keywords,
          competitors: realCompetitors,
        })
      : {
          competitorCount: realCompetitors.length,
          averageTitleLength: realCompetitors[0]?.title.length ?? 0,
          priceBand:
            realCompetitors[0]?.price !== undefined && realCompetitors[0].price > 0
              ? {
                  min: realCompetitors[0].price,
                  median: realCompetitors[0].price,
                  max: realCompetitors[0].price,
                  currency: realCompetitors[0].currency || 'USD',
                  sampleSize: 1,
                }
              : null,
          topKeywords: [],
          keywordGaps: [],
          titlePatterns: [],
          matrix: realCompetitors.map((c) => ({
            source: c.source,
            title: c.title,
            titleLength: c.title.length,
            price: c.price,
            currency: c.currency || 'USD',
            topTerms: [],
          })),
        };

  const mergedKeywords = Array.from(
    new Set([
      ...req.keywords,
      ...(req.color ? [req.color] : []),
      ...(req.modelOrMpn ? [req.modelOrMpn] : []),
      ...comparison.keywordGaps.slice(0, 4),
    ]),
  );

  const skuResult = generateSkus({
    brand: req.brand || 'LL',
    separator: '-',
    includeSequence: true,
    startSequence: 1,
    uppercase: true,
    items: [
      {
        category: req.category || 'GEN',
        product: req.productName,
        variant: req.material.slice(0, 12),
        size: req.sizeOrQuantity.slice(0, 10),
        color: '',
      },
    ],
  });
  const baseSku = skuResult.rows[0]?.sku ?? 'LL-GEN-001';

  const listings: MarketplaceListingOutput[] = req.marketplaces.map((mp) => {
    const skill = requireMarketplaceSkill(mp);
    const titleRes = generateTitleOptions({
      marketplace: mp,
      productName: req.productName,
      brand: req.brand,
      material: req.material,
      sizeOrQuantity: req.sizeOrQuantity,
      audienceOrUseCase: req.audienceOrUseCase,
      color: req.color,
      gender: req.gender,
      ageGroup: req.ageGroup,
      keywords: mergedKeywords,
      tone: req.tone,
    });

    const descRes = generateDescriptionAndBullets({
      marketplace: mp,
      productName: req.productName,
      brand: req.brand,
      material: req.material,
      sizeOrQuantity: req.sizeOrQuantity,
      audienceOrUseCase: req.audienceOrUseCase,
      keyFeatures: req.hardFacts,
      tone: req.tone,
    });

    const primaryTitle = titleRes.options[0]?.title ?? req.productName;
    const alternateTitles = titleRes.options.slice(1, 3).map((o) => o.title);

    const tagsRes = generateTagsAndKeywords({
      marketplace: mp,
      productName: req.productName,
      category: req.category,
      material: req.material,
      audienceOrUseCase: req.audienceOrUseCase,
      seedKeywords: mergedKeywords,
      excludeTitle: primaryTitle,
    });

    const tagStrings = tagsRes.tags.map((t) => t.tag);

    const seoTitle = Array.from(
      `${req.brand ? `${req.brand} ` : ''}${req.productName}${req.sizeOrQuantity ? ` (${req.sizeOrQuantity})` : ''}`,
    )
      .slice(0, 60)
      .join('')
      .trim();

    const metaDescription = Array.from(descRes.shortDescription).slice(0, 155).join('').trim();

    const googleMerchant =
      skill.marketplace === 'custom'
        ? buildGoogleMerchantData({
            productName: req.productName,
            brand: req.brand,
            category: req.category,
            material: req.material,
            sizeOrQuantity: req.sizeOrQuantity,
            color: req.color,
            condition: req.condition,
            modelOrMpn: req.modelOrMpn,
            audienceOrUseCase: req.audienceOrUseCase,
            sku: baseSku,
            gtin: req.gtin,
            gender: req.gender,
            ageGroup: req.ageGroup,
            sizeType: req.sizeType,
            sizeSystem: req.sizeSystem,
            itemGroupId: req.itemGroupId,
            title: primaryTitle,
            description: descRes.longDescription,
            highlights: descRes.bullets,
          })
        : undefined;

    const finalBullets = googleMerchant ? googleMerchant.product_highlight : descRes.bullets;

    const score = scoreListing({
      marketplace: mp,
      title: googleMerchant ? googleMerchant.title : primaryTitle,
      description: googleMerchant ? googleMerchant.description : descRes.longDescription,
      bullets: finalBullets,
      tags: tagStrings,
      search_terms: tagsRes.backendSearchTerms,
      seo_title: seoTitle,
      meta_description: metaDescription,
      target_keywords: mergedKeywords,
    });

    const attributes: MarketplaceListingOutput['attributes'] = [
      { key: 'Product Type', value: googleMerchant ? googleMerchant.product_type : req.productName, source: googleMerchant ? 'inferred' : 'user_input' },
      ...(req.brand ? [{ key: 'Brand', value: req.brand, source: 'user_input' as const }] : googleMerchant ? [{ key: 'Brand', value: googleMerchant.brand, source: 'inferred' as const }] : []),
      ...(req.color ? [{ key: 'Color', value: req.color, source: 'user_input' as const }] : googleMerchant ? [{ key: 'Color', value: googleMerchant.color, source: 'inferred' as const }] : []),
      ...(req.material ? [{ key: 'Material', value: req.material, source: 'user_input' as const }] : googleMerchant ? [{ key: 'Material', value: googleMerchant.material, source: 'inferred' as const }] : []),
      ...(req.sizeOrQuantity
        ? [{ key: 'Size / Quantity', value: req.sizeOrQuantity, source: 'user_input' as const }]
        : googleMerchant
          ? [{ key: 'Size', value: googleMerchant.size, source: 'inferred' as const }]
          : []),
      ...(req.countryOfOrigin
        ? [{ key: 'Country of Origin', value: req.countryOfOrigin, source: 'user_input' as const }]
        : []),
      ...(req.condition
        ? [{ key: 'Condition', value: req.condition, source: 'user_input' as const }]
        : googleMerchant
          ? [{ key: 'Condition', value: googleMerchant.condition, source: 'inferred' as const }]
          : []),
      ...(req.modelOrMpn
        ? [{ key: 'Model / MPN', value: req.modelOrMpn, source: 'user_input' as const }]
        : googleMerchant
          ? [{ key: 'MPN', value: googleMerchant.mpn, source: 'inferred' as const }]
          : []),
      ...(req.audienceOrUseCase
        ? [{ key: 'Use Case', value: req.audienceOrUseCase, source: 'user_input' as const }]
        : []),
      { key: 'Category', value: googleMerchant ? googleMerchant.google_product_category : (req.category || 'General'), source: googleMerchant ? 'inferred' : 'user_input' },
      ...(googleMerchant
        ? [
            { key: 'GTIN', value: googleMerchant.gtin || 'Not provided', source: req.gtin ? ('user_input' as const) : ('inferred' as const) },
            { key: 'identifier_exists', value: String(googleMerchant.identifier_exists), source: 'inferred' as const },
            { key: 'Gender', value: googleMerchant.gender, source: req.gender ? ('user_input' as const) : ('inferred' as const) },
            { key: 'Age Group', value: googleMerchant.age_group, source: req.ageGroup ? ('user_input' as const) : ('inferred' as const) },
            { key: 'Size Type', value: googleMerchant.size_type, source: req.sizeType ? ('user_input' as const) : ('inferred' as const) },
            { key: 'Size System', value: googleMerchant.size_system, source: req.sizeSystem ? ('user_input' as const) : ('inferred' as const) },
            { key: 'item_group_id', value: googleMerchant.item_group_id, source: req.itemGroupId ? ('user_input' as const) : ('inferred' as const) },
            { key: 'digital_source_type', value: googleMerchant.structured_title.digital_source_type, source: 'inferred' as const },
          ]
        : []),
    ];

    const claims: ClaimAudit[] = [
      ...req.hardFacts.map((f) => ({
        claim: f,
        grounded: true,
        source: 'user_input' as const,
      })),
      ...(req.material
        ? [{ claim: `Material: ${req.material}`, grounded: true, source: 'user_input' as const }]
        : [
            {
              claim: 'Material not provided — verify material field before publishing',
              grounded: false,
              source: 'needs_verification' as const,
            },
          ]),
      ...(req.sizeOrQuantity
        ? [{ claim: `Size/Pack: ${req.sizeOrQuantity}`, grounded: true, source: 'user_input' as const }]
        : [
            {
              claim: 'Exact dimensions/pack count not provided — add before upload',
              grounded: false,
              source: 'needs_verification' as const,
            },
          ]),
    ];

    const altTextSuggestions = [
      `${req.brand ? `${req.brand} ` : ''}${req.productName}${req.material ? ` made of ${req.material}` : ''} studio front view`,
      `Close-up texture and detail of ${req.productName}${req.sizeOrQuantity ? ` (${req.sizeOrQuantity})` : ''}`,
      `${req.productName} styled ${req.audienceOrUseCase ? `for ${req.audienceOrUseCase}` : 'in everyday setting'}`,
    ];

    const gmcBlock = googleMerchant
      ? [
          '',
          '=== GOOGLE MERCHANT CENTER FEED ===',
          `structured_title (digital_source_type: ${googleMerchant.structured_title.digital_source_type}): ${googleMerchant.structured_title.content}`,
          `structured_description (digital_source_type: ${googleMerchant.structured_description.digital_source_type}): ${googleMerchant.structured_description.content}`,
          `google_product_category: ${googleMerchant.google_product_category}`,
          `product_type: ${googleMerchant.product_type}`,
          `brand: ${googleMerchant.brand} | gtin: ${googleMerchant.gtin || '(none)'} | mpn: ${googleMerchant.mpn} | identifier_exists: ${googleMerchant.identifier_exists}`,
          `color: ${googleMerchant.color} | material: ${googleMerchant.material} | gender: ${googleMerchant.gender} | age_group: ${googleMerchant.age_group} | condition: ${googleMerchant.condition}`,
          `size: ${googleMerchant.size} | size_type: ${googleMerchant.size_type} | size_system: ${googleMerchant.size_system} | item_group_id: ${googleMerchant.item_group_id}`,
          `product_detail:\n${googleMerchant.product_detail.map((d) => `- [${d.section_name}] ${d.attribute_name}: ${d.attribute_value}`).join('\n')}`,
        ]
      : [];

    const formattedCopyAll = [
      `=== ${skill.display_name.toUpperCase()} LISTING (SKU: ${baseSku}) ===`,
      `TITLE:\n${googleMerchant ? googleMerchant.title : primaryTitle}`,
      '',
      `SHORT DESCRIPTION:\n${descRes.shortDescription}`,
      '',
      `BULLETS:\n${finalBullets.map((b) => `- ${b}`).join('\n')}`,
      '',
      `DESCRIPTION:\n${googleMerchant ? googleMerchant.description : descRes.longDescription}`,
      '',
      `TAGS:\n${tagStrings.join(', ')}`,
      '',
      `SEO TITLE: ${seoTitle}`,
      `SEO META: ${metaDescription}`,
      ...gmcBlock,
    ].join('\n');

    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const exportCsv = [
      'marketplace,sku,title,short_description,bullets,tags,seo_title,meta_description',
      [
        skill.marketplace,
        baseSku,
        primaryTitle,
        descRes.shortDescription,
        descRes.bullets.join(' | '),
        tagStrings.join(', '),
        seoTitle,
        metaDescription,
      ]
        .map(csvEscape)
        .join(','),
    ].join('\n');

    const effectiveTitle = googleMerchant ? googleMerchant.title : primaryTitle;
    const effectiveLongDesc = googleMerchant ? googleMerchant.description : descRes.longDescription;

    const optimizationPlan = buildOptimizationPlan(
      skill,
      {
        title: effectiveTitle,
        description: effectiveLongDesc,
        bullets: finalBullets,
        tags: tagStrings,
        searchTerms: tagsRes.backendSearchTerms,
        seoTitle,
        metaDescription,
      },
      mergedKeywords,
    );

    return {
      marketplace: skill.marketplace,
      marketplaceName: skill.display_name,
      lastVerified: skill.last_verified,
      title: effectiveTitle,
      alternateTitles,
      abTitles: buildAbTitlePack([effectiveTitle, ...alternateTitles], skill.fields.title.max ?? 200),
      sku: baseSku,
      shortDescription: descRes.shortDescription,
      longDescription: effectiveLongDesc,
      bullets: finalBullets,
      tags: tagStrings,
      searchTerms: tagsRes.backendSearchTerms,
      categorySuggestion: googleMerchant ? googleMerchant.product_type : `${req.category || 'General'} > ${req.productName}`,
      attributes,
      seoMeta: { seoTitle, metaDescription },
      altTextSuggestions,
      score,
      optimizationPlan,
      googleMerchant,
      claims,
      uploadGuide: buildUploadGuide(skill),
      formattedCopyAll,
      exportCsv,
    };
  });

  return {
    id: `lst_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    productName: req.productName,
    language: req.language,
    tone: req.tone,
    evidence: {
      queriesPlanned: [
        `${req.productName} best selling title`,
        `${req.productName} ${req.material || req.category} keywords`.trim(),
        `${req.marketplaces[0]} ${req.productName} top listings`,
      ],
      sources: comparison.matrix.map((m) => ({
        label: m.source,
        title: m.title,
        price: m.price,
        currency: m.currency,
      })),
      keywordGaps: comparison.keywordGaps,
      priceBand: comparison.priceBand,
      titlePatterns: comparison.titlePatterns,
      cacheHit: Boolean(options?.cacheHit),
    },
    listings,
  };
}
