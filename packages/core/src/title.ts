import { requireMarketplaceSkill } from '@listlift/skills';
import { type TitleGenerateRequest } from './schemas.js';
import { charLength, validateTextField } from './validator.js';
import { inferGenderAndAgeGroup, sanitizeGoogleMerchantText } from './google-merchant.js';

export interface TitleOption {
  id: string;
  angle: string;
  title: string;
  length: number;
  limit: number;
  recommendedMax?: number;
  status: 'pass' | 'warn' | 'fail';
  matchedKeywords: string[];
  keywordCoveragePercent: number;
}

export interface TitleGenerateResult {
  marketplace: string;
  marketplaceName: string;
  lastVerified: string;
  limit: number;
  recommendedMax?: number;
  mobileFoldChars: number;
  titleFormula: string;
  styleNotes: string;
  options: TitleOption[];
}

function fitToLimit(parts: string[], maxLen: number, separator: string): string {
  const cleanParts = parts
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((part, idx, arr) => arr.findIndex((x) => x.toLowerCase() === part.toLowerCase()) === idx);
  let result = '';
  for (const part of cleanParts) {
    // Skip part if its full text is already contained inside result
    if (result && result.toLowerCase().includes(part.toLowerCase())) continue;
    const candidate = result ? `${result}${separator}${part}` : part;
    if (charLength(candidate) <= maxLen) {
      result = candidate;
    }
  }
  if (!result && cleanParts[0]) {
    result = Array.from(cleanParts[0]).slice(0, maxLen).join('').trim();
  }
  return result.replace(/[\s,|:/-]+$/g, '').trim();
}

function toTitleCase(input: string, preserveBrandCasing = false): string {
  const minor = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
  return input
    .trim()
    .split(/\s+/)
    .map((word, idx) => {
      if (/^\d+(ml|oz|cm|mm|kg|g|l|pc|pcs|pk|w|v|h|hr|hrs)$/i.test(word)) return word;
      // Preserve intentional acronyms (ABS, TWS, LED, USB, HDMI, BPA) and mixed-case brands (boAt, iPhone, OnePlus)
      if (/^[A-Z0-9]{2,5}$/.test(word)) return word;
      if (preserveBrandCasing && /[a-z][A-Z]/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && minor.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function buildNativePrimaryCandidate(
  marketplace: string,
  f: {
    brand: string;
    name: string;
    material: string;
    size: string;
    color: string;
    useCase: string;
    genderAgeLabel: string;
    kw1: string;
    kw2: string;
  },
): { rawParts: string[]; sep: string; capOverride?: number } {
  switch (marketplace) {
    case 'amazon':
      return {
        rawParts: [
          [f.brand, f.name].filter(Boolean).join(' '),
          f.material,
          f.kw1,
          f.size,
          f.useCase ? `for ${f.useCase}` : '',
        ],
        sep: ', ',
        capOverride: 150,
      };
    case 'etsy':
      return {
        rawParts: [
          f.name,
          f.material,
          f.size,
          f.kw1,
          f.useCase ? `${f.useCase} Gift` : '',
        ],
        sep: ', ',
        capOverride: 120,
      };
    case 'ebay':
      return {
        rawParts: [f.brand, f.name, f.material, f.size, f.kw1, f.kw2],
        sep: ' ',
        capOverride: 78,
      };
    case 'walmart':
      return {
        rawParts: [f.brand, f.material, f.name, f.size],
        sep: ', ',
        capOverride: 75,
      };
    case 'flipkart':
      return {
        rawParts: [
          [f.brand, f.name].filter(Boolean).join(' '),
          f.material,
          f.kw1,
          f.size ? `(${f.size})` : '',
        ],
        sep: ' ',
        capOverride: 120,
      };
    case 'meesho':
      return {
        rawParts: [
          f.material,
          f.name,
          f.useCase ? `for ${f.useCase}` : '',
          f.size ? `(${f.size})` : '',
        ],
        sep: ' ',
        capOverride: 100,
      };
    case 'shopee':
      return {
        rawParts: [f.brand, f.name, f.material, f.size, f.kw1],
        sep: ' ',
        capOverride: 100,
      };
    case 'custom':
      // Google Merchant Center formula: [Brand] + [Gender/Age Group] + [Product Type/Design Name] + [Primary Material/Finish] + [Key Attribute/Color/Size]
      return {
        rawParts: [
          [f.brand, f.genderAgeLabel, f.name].filter(Boolean).join(' '),
          f.material,
          [f.color, f.size, f.kw1].filter(Boolean).join(' '),
        ],
        sep: ', ',
        capOverride: 150,
      };
    case 'shopify':
    default:
      return {
        rawParts: [f.name, f.material, f.size],
        sep: ', ',
        capOverride: 70,
      };
  }
}

export function generateTitleOptions(req: TitleGenerateRequest): TitleGenerateResult {
  const skill = requireMarketplaceSkill(req.marketplace);
  const titleRule = skill.fields.title;
  const maxLen = titleRule.max ?? 140;
  const preferredLen = titleRule.recommended_max ?? maxLen;

  const cleanInputName = sanitizeGoogleMerchantText(req.productName);
  const name = toTitleCase(cleanInputName || req.productName, true);
  const brand = req.brand ? toTitleCase(req.brand, true) : '';
  const material = req.material ? toTitleCase(req.material) : '';
  const color = req.color ? toTitleCase(req.color) : '';
  const size = req.sizeOrQuantity ? req.sizeOrQuantity.trim() : '';
  const useCase = req.audienceOrUseCase ? toTitleCase(req.audienceOrUseCase) : '';
  const kws = req.keywords.map((k) => toTitleCase(k)).filter(Boolean);

  const { gender, ageGroup } = inferGenderAndAgeGroup(
    `${req.productName} ${req.audienceOrUseCase}`,
    req.gender,
    req.ageGroup,
  );
  const alreadyHasAudience = /\b(women|woman|men|man|unisex|kids|toddler|infant|girls|boys)\b/i.test(name);
  const genderAgeLabel = alreadyHasAudience
    ? ''
    : gender === 'Female'
      ? ageGroup === 'Adult'
        ? 'Women'
        : `${ageGroup} Girls`
      : gender === 'Male'
        ? ageGroup === 'Adult'
          ? 'Men'
          : `${ageGroup} Boys`
        : ageGroup !== 'Adult'
          ? ageGroup
          : 'Unisex';

  const kw1 = kws[0] ?? '';
  const kw2 = kws[1] ?? '';
  const kw3 = kws[2] ?? '';

  const nativePrimary = buildNativePrimaryCandidate(skill.marketplace, {
    brand,
    name,
    material,
    size,
    color,
    useCase,
    genderAgeLabel,
    kw1,
    kw2,
  });

  const candidates: Array<{ id: string; angle: string; rawParts: string[]; sep: string; cap?: number }> = [
    {
      id: 'marketplace-native',
      angle: `${skill.display_name} Native Formula`,
      rawParts: nativePrimary.rawParts,
      sep: nativePrimary.sep,
      cap: Math.min(maxLen, nativePrimary.capOverride ?? preferredLen),
    },
    {
      id: 'brand-spec',
      angle: 'Brand + Spec Formula',
      rawParts: [brand, genderAgeLabel, name, material, color, size, kw1, kw2],
      sep: ' ',
      cap: skill.marketplace === 'custom' ? maxLen : Math.min(maxLen, preferredLen),
    },
    {
      id: 'benefit-usecase',
      angle: 'Use-Case & Buyer Intent',
      rawParts: [
        useCase ? `${name} for ${useCase}` : name,
        material,
        color,
        size,
        kw1,
        kw2,
        kw3,
      ],
      sep: ', ',
      cap: skill.marketplace === 'custom' ? maxLen : Math.min(maxLen, preferredLen),
    },
    {
      id: 'compact-mobile',
      angle: `Mobile-Fold (≤${skill.algorithm.mobile_fold_chars}c)`,
      rawParts: [brand, genderAgeLabel, name, material, size, kw1],
      sep: ' ',
      cap: Math.min(maxLen, Math.max(skill.algorithm.mobile_fold_chars, 55)),
    },
    {
      id: 'search-surface',
      angle: 'Max Search Coverage',
      rawParts: [brand, genderAgeLabel, name, kw1, kw2, material, color, useCase, size, kw3],
      sep: ', ',
      cap: maxLen,
    },
  ];

  const seen = new Set<string>();
  const options: TitleOption[] = candidates.map((c) => {
    const targetCap = Math.min(maxLen, c.cap ?? maxLen);
    let title = fitToLimit(c.rawParts, targetCap, c.sep);
    if (seen.has(title.toLowerCase()) && kws.length > 0) {
      title = fitToLimit([name, kw1, material, size, kw2, brand], targetCap, ' - ');
    }
    seen.add(title.toLowerCase());

    const check = validateTextField('title', title, titleRule);
    const lowerTitle = title.toLowerCase();
    const matchedKeywords = req.keywords.filter((k) =>
      lowerTitle.includes(k.toLowerCase()),
    );
    const keywordCoveragePercent =
      req.keywords.length === 0
        ? 100
        : Math.round((matchedKeywords.length / req.keywords.length) * 100);

    return {
      id: c.id,
      angle: c.angle,
      title,
      length: check.length,
      limit: maxLen,
      recommendedMax: titleRule.recommended_max,
      status: check.status,
      matchedKeywords,
      keywordCoveragePercent,
    };
  });

  return {
    marketplace: skill.marketplace,
    marketplaceName: skill.display_name,
    lastVerified: skill.last_verified,
    limit: maxLen,
    recommendedMax: titleRule.recommended_max,
    mobileFoldChars: skill.algorithm.mobile_fold_chars,
    titleFormula: skill.title_formula.pattern,
    styleNotes: skill.style_notes,
    options,
  };
}
