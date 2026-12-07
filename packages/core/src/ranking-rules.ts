import type { MarketplaceSkill } from '@listlift/skills';
import { charLength, findBannedPatterns, findRepeatedWords, utf8ByteLength } from './validator.js';

export interface OptimizationPriorityAction {
  priority: 'P1' | 'P2' | 'P3';
  area: 'visibility' | 'conversion';
  action: string;
}

export interface OptimizationQualityCheck {
  check: string;
  passed: boolean;
}

export interface MarketplaceOptimizationPlan {
  algorithmName: string;
  titleFormula: string;
  mobileFoldChars: number;
  primaryLever: 'visibility' | 'conversion' | 'both';
  diagnosis: string;
  keywordTiers: {
    primary: string[];
    secondary: string[];
    longTail: string[];
  };
  imageShotList: string[];
  conversionFixes: string[];
  richContentModules: string[];
  priorityActions: OptimizationPriorityAction[];
  qualityChecks: OptimizationQualityCheck[];
}

export const AI_SLOP_PHRASES = [
  'elevate your',
  'timeless elegance',
  'crafted with precision',
  'unparalleled',
  'game-changer',
  'must-have',
  'effortlessly',
  'sleek design',
  'upgrade your',
  'delve into',
  'boasts a',
  'stunning',
  'revolutionary',
  'cutting-edge',
  'unlock your',
  'empower your',
] as const;

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'it',
  'of', 'on', 'or', 'the', 'to', 'with', 'your', 'our', 'this', 'that', 'are',
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Strips em dashes, double hyphens, excessive punctuation, and marketplace-banned phrases
 * cleanly without mangling human punctuation or leaving dangling separators.
 */
export function sanitizeCopyText(
  text: string,
  bannedPatterns: readonly string[],
  options?: { stripPromoSymbols?: boolean; stripUrls?: boolean },
): string {
  let clean = text
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s*--\s*/g, ', ')
    .replace(/!{2,}/g, '')
    .replace(/[ \t]+([,.;:])/g, '$1');

  if (options?.stripUrls) {
    clean = clean.replace(/https?:\/\/\S+|www\.\S+/gi, '');
  }

  if (options?.stripPromoSymbols) {
    clean = clean.replace(/[!*~]+/g, '');
  }

  for (const banned of bannedPatterns) {
    if (!banned.trim()) continue;
    const rx = new RegExp(`\\b${escapeRegex(banned.trim())}\\b`, 'gi');
    clean = clean.replace(rx, '');
  }

  return clean
    .replace(/,\s*,+/g, ',')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^\s*[,|:/-]+|\s*[,|:/-]+$/g, '')
    .trim();
}

/**
 * Trims text to maxChars strictly on a clean word boundary when possible,
 * removing dangling separators at the tail.
 */
export function trimAtWordBoundary(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (charLength(trimmed) <= maxChars) return trimmed;

  const words = trimmed.split(/\s+/);
  let built = '';
  for (const word of words) {
    const next = built ? `${built} ${word}` : word;
    if (charLength(next) <= maxChars) {
      built = next;
    } else {
      break;
    }
  }
  const candidate = built || Array.from(trimmed).slice(0, maxChars).join('');
  return candidate.replace(/[\s,|:/-]+$/g, '').trim();
}

/**
 * Normalizes an ALL CAPS title to readable Title Case while preserving acronyms/units.
 */
function fixAllCapsTitle(title: string): string {
  const letters = title.replace(/[^A-Za-z]/g, '');
  if (letters.length < 10 || letters !== letters.toUpperCase()) return title;
  const minor = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
  return title
    .split(/\s+/)
    .map((word, idx) => {
      if (/^\d+(ml|oz|cm|mm|kg|g|l|pc|pcs|pk|w|v)$/i.test(word)) return word.toLowerCase();
      const lower = word.toLowerCase();
      if (idx > 0 && minor.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Enforces marketplace backend search term rules:
 * - Amazon: lowercase, space-separated, NO commas, ZERO words already in title, strictly <= 250 UTF-8 bytes
 * - Flipkart: clean distinct search phrases
 */
export function enforceBackendSearchTerms(
  rawTerms: string,
  title: string,
  skill: MarketplaceSkill,
  supplementalTerms: readonly string[] = [],
): string {
  const titleWords = new Set(tokenizeNormalized(title));
  const combinedSource = [rawTerms, ...supplementalTerms].filter(Boolean).join(' ');

  if (skill.backend_rules.forbid_commas || skill.fields.search_terms?.max_bytes) {
    const byteCap = skill.fields.search_terms?.max_bytes ?? 250;
    const cleaned = sanitizeCopyText(combinedSource, skill.banned_patterns, { stripPromoSymbols: true })
      .toLowerCase()
      .replace(/[,;|/]+/g, ' ')
      .replace(/[^\p{L}\p{N}\s-]+/gu, ' ');

    const seen = new Set<string>();
    const kept: string[] = [];
    let current = '';

    for (const token of cleaned.split(/\s+/)) {
      const w = token.replace(/^-+|-+$/g, '').trim();
      if (w.length < 2 || STOP_WORDS.has(w) || seen.has(w)) continue;
      if (skill.backend_rules.dedupe_against_title && titleWords.has(w)) continue;

      const next = current ? `${current} ${w}` : w;
      if (utf8ByteLength(next) <= byteCap) {
        seen.add(w);
        kept.push(w);
        current = next;
      }
    }
    return kept.join(' ');
  }

  // Phrase-based backend terms (e.g. Flipkart's 5 Search Keywords)
  const countMax = skill.fields.search_terms?.count_max ?? 5;
  const eachMax = skill.fields.search_terms?.each_max ?? 50;
  const phrases = combinedSource
    .split(/[,;\n|]+/)
    .map((p) => sanitizeCopyText(p, skill.banned_patterns, { stripPromoSymbols: true }))
    .filter(Boolean);

  const seen = new Set<string>();
  const kept: string[] = [];
  for (const phrase of phrases) {
    if (kept.length >= countMax) break;
    const trimmed = trimAtWordBoundary(phrase, eachMax);
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    if (skill.backend_rules.dedupe_against_title) {
      const phraseTokens = tokenizeNormalized(trimmed);
      if (title.toLowerCase().includes(key) || phraseTokens.some((tok) => titleWords.has(tok))) {
        continue;
      }
    }
    seen.add(key);
    kept.push(trimmed);
  }
  return kept.join(', ');
}

/**
 * Enforces tag slot counts, per-tag character limits (e.g. Etsy 13 x <=20c),
 * deduplication, and banned-pattern cleanliness.
 */
export function enforceMarketplaceTags(
  rawTags: readonly string[],
  fallbackTags: readonly string[],
  skill: MarketplaceSkill,
): string[] {
  const countMax = skill.fields.tags?.count_max ?? 13;
  const eachMax = skill.fields.tags?.each_max ?? 20;
  const seen = new Set<string>();
  const out: string[] = [];

  for (const candidate of [...rawTags, ...fallbackTags]) {
    if (out.length >= countMax) break;
    const cleaned = sanitizeCopyText(String(candidate || ''), skill.banned_patterns, { stripPromoSymbols: true })
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) continue;
    const fitted = trimAtWordBoundary(cleaned, eachMax);
    if (!fitted || fitted.length < 2 || seen.has(fitted)) continue;
    seen.add(fitted);
    out.push(fitted);
  }

  return out;
}

export interface EnforceableListingFields {
  title: string;
  alternateTitles: string[];
  shortDescription: string;
  longDescription: string;
  bullets: string[];
  tags: string[];
  searchTerms: string;
  seoTitle: string;
  metaDescription: string;
}

/**
 * Hard deterministic post-processor that guarantees every generated listing
 * obeys the exact marketplace character limits, bullet caps, tag counts,
 * UTF-8 backend byte limits, title-to-backend deduplication, and banned-claim rules.
 */
export function enforceMarketplaceListingFormat(
  raw: EnforceableListingFields,
  fallback: EnforceableListingFields,
  skill: MarketplaceSkill,
): EnforceableListingFields {
  const titleMax = skill.fields.title.max ?? 140;
  const descMax = skill.fields.description.max ?? 2000;
  const bulletCountMax = skill.fields.bullets?.count_max ?? Math.max(skill.bullets_format.ideal_count, 5);
  const bulletEachMax = skill.fields.bullets?.each_max ?? 240;
  const seoTitleCap = skill.fields.seo_title?.recommended_max ?? skill.fields.seo_title?.max ?? 60;
  const metaDescCap = skill.fields.meta_description?.recommended_max ?? skill.fields.meta_description?.max ?? 155;

  const isCustomGoogle = skill.marketplace === 'custom';
  const cleanTitle = trimAtWordBoundary(
    fixAllCapsTitle(
      sanitizeCopyText(raw.title || fallback.title, skill.banned_patterns, {
        stripPromoSymbols: true,
        stripUrls: isCustomGoogle,
      }),
    ),
    titleMax,
  ) || trimAtWordBoundary(fallback.title, titleMax);

  const altSeen = new Set<string>([cleanTitle.toLowerCase()]);
  const cleanAlts: string[] = [];
  for (const alt of [...raw.alternateTitles, ...fallback.alternateTitles]) {
    if (cleanAlts.length >= 2) break;
    const c = trimAtWordBoundary(
      fixAllCapsTitle(
        sanitizeCopyText(alt, skill.banned_patterns, {
          stripPromoSymbols: true,
          stripUrls: isCustomGoogle,
        }),
      ),
      titleMax,
    );
    if (c && !altSeen.has(c.toLowerCase())) {
      altSeen.add(c.toLowerCase());
      cleanAlts.push(c);
    }
  }

  const rawBullets = raw.bullets.length > 0 ? raw.bullets : fallback.bullets;
  const bulletSeen = new Set<string>();
  const cleanBullets: string[] = [];
  for (const b of rawBullets) {
    if (cleanBullets.length >= bulletCountMax) break;
    const c = trimAtWordBoundary(
      sanitizeCopyText(b, skill.banned_patterns, {
        stripPromoSymbols: true,
        stripUrls: isCustomGoogle,
      }),
      bulletEachMax,
    );
    if (c && !bulletSeen.has(c.toLowerCase())) {
      bulletSeen.add(c.toLowerCase());
      cleanBullets.push(c);
    }
  }

  const cleanShortDesc = trimAtWordBoundary(
    sanitizeCopyText(raw.shortDescription || fallback.shortDescription, skill.banned_patterns, {
      stripUrls: isCustomGoogle,
    }),
    240,
  );

  const cleanLongDesc = trimAtWordBoundary(
    sanitizeCopyText(raw.longDescription || fallback.longDescription, skill.banned_patterns, {
      stripUrls: isCustomGoogle,
      stripPromoSymbols: isCustomGoogle,
    }),
    descMax,
  );

  const cleanTags = enforceMarketplaceTags(raw.tags, fallback.tags, skill);

  const cleanSearchTerms = enforceBackendSearchTerms(
    raw.searchTerms || fallback.searchTerms,
    cleanTitle,
    skill,
    [...cleanTags, ...fallback.tags],
  );

  const cleanSeoTitle = trimAtWordBoundary(
    sanitizeCopyText(raw.seoTitle || fallback.seoTitle || cleanTitle, skill.banned_patterns, { stripPromoSymbols: true }),
    seoTitleCap,
  );

  const cleanMetaDesc = trimAtWordBoundary(
    sanitizeCopyText(raw.metaDescription || fallback.metaDescription || cleanShortDesc, skill.banned_patterns),
    metaDescCap,
  );

  return {
    title: cleanTitle,
    alternateTitles: cleanAlts,
    shortDescription: cleanShortDesc,
    longDescription: cleanLongDesc,
    bullets: cleanBullets,
    tags: cleanTags,
    searchTerms: cleanSearchTerms,
    seoTitle: cleanSeoTitle,
    metaDescription: cleanMetaDesc,
  };
}

/**
 * Detects backend search terms that wastefully repeat words already indexed in the title.
 */
export function findWastefulBackendRepeats(title: string, searchTerms: string): string[] {
  if (!title.trim() || !searchTerms.trim()) return [];
  const titleWords = new Set(tokenizeNormalized(title));
  const repeats = new Set<string>();
  for (const w of tokenizeNormalized(searchTerms)) {
    if (titleWords.has(w)) repeats.add(w);
  }
  return Array.from(repeats);
}

/**
 * Detects generic AI clichés or em-dash formatting tells that hurt human buyer trust.
 */
export function findAiSlopMatches(text: string): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = [];
  if (text.includes('—') || text.includes('--')) {
    hits.push('em-dash/double-hyphen');
  }
  for (const phrase of AI_SLOP_PHRASES) {
    if (lower.includes(phrase)) hits.push(phrase);
  }
  return hits;
}

export function buildOptimizationPlan(
  skill: MarketplaceSkill,
  fields: {
    title: string;
    description: string;
    bullets: readonly string[];
    tags: readonly string[];
    searchTerms: string;
    seoTitle: string;
    metaDescription: string;
  },
  targetKeywords: readonly string[] = [],
  aiHints?: {
    primaryLever?: 'visibility' | 'conversion' | 'both';
    diagnosis?: string;
    keywordTiers?: { primary?: string[]; secondary?: string[]; longTail?: string[] };
  },
): MarketplaceOptimizationPlan {
  const titleLen = charLength(fields.title);
  const titleMax = skill.fields.title.max ?? 140;
  const titleRec = skill.fields.title.recommended_max ?? titleMax;
  const combinedText = [fields.title, fields.description, ...fields.bullets, ...fields.tags, fields.searchTerms].join(' ');
  const banned = findBannedPatterns(combinedText, skill);
  const repeatedTitle = findRepeatedWords(fields.title);
  const backendRepeats = skill.backend_rules.dedupe_against_title
    ? findWastefulBackendRepeats(fields.title, fields.searchTerms)
    : [];
  const backendBytes = utf8ByteLength(fields.searchTerms);
  const byteCap = skill.fields.search_terms?.max_bytes;

  const missingTagSlots = skill.fields.tags?.count_max
    ? Math.max(0, skill.fields.tags.count_max - fields.tags.filter(Boolean).length)
    : 0;

  const visibilityGaps =
    (titleLen < (skill.fields.title.min ?? 20) || titleLen > titleMax ? 1 : 0) +
    (missingTagSlots > 0 ? 1 : 0) +
    (backendRepeats.length >= 3 ? 1 : 0) +
    (byteCap && backendBytes > byteCap ? 1 : 0);

  const conversionGaps =
    (banned.length > 0 ? 1 : 0) +
    (fields.bullets.length < Math.min(3, skill.bullets_format.ideal_count) ? 1 : 0) +
    (charLength(fields.description) < (skill.fields.description.min ?? 100) ? 1 : 0) +
    (titleLen > titleRec ? 1 : 0);

  const primaryLever: 'visibility' | 'conversion' | 'both' =
    aiHints?.primaryLever ??
    (visibilityGaps > conversionGaps
      ? 'visibility'
      : conversionGaps > visibilityGaps
        ? 'conversion'
        : 'both');

  const diagnosis =
    aiHints?.diagnosis?.trim() ||
    (primaryLever === 'visibility'
      ? `Visibility is the primary lever on ${skill.display_name}: tighten keyword placement across Title (${skill.algorithm.mobile_fold_chars}c mobile fold), Tags/Backend, and filter attributes for ${skill.algorithm.name}.`
      : primaryLever === 'conversion'
        ? `Conversion is the primary lever on ${skill.display_name}: pair benefit-led bullets and clean mobile-fold readability with the ${skill.display_name} shot list and trust cues so clicks convert into orders.`
        : `Balanced Visibility + Conversion optimization for ${skill.algorithm.name}: front-load primary keywords in the first ${skill.algorithm.mobile_fold_chars} chars, back them with benefit-led proof, and fill every filter attribute.`);

  const titleTokens = tokenizeNormalized(fields.title);
  const primaryKws =
    aiHints?.keywordTiers?.primary && aiHints.keywordTiers.primary.length > 0
      ? aiHints.keywordTiers.primary.slice(0, 5)
      : Array.from(new Set([...targetKeywords.slice(0, 3), ...titleTokens.slice(0, 4)])).slice(0, 5);

  const secondaryKws =
    aiHints?.keywordTiers?.secondary && aiHints.keywordTiers.secondary.length > 0
      ? aiHints.keywordTiers.secondary.slice(0, 6)
      : Array.from(new Set([...targetKeywords.slice(3, 7), ...fields.tags.slice(0, 5)])).slice(0, 6);

  const longTailKws =
    aiHints?.keywordTiers?.longTail && aiHints.keywordTiers.longTail.length > 0
      ? aiHints.keywordTiers.longTail.slice(0, 8)
      : Array.from(
          new Set([
            ...fields.tags.slice(3, 10),
            ...fields.searchTerms.split(/[\s,]+/).filter((w) => w.length >= 3).slice(0, 6),
          ]),
        ).slice(0, 8);

  const qualityChecks: OptimizationQualityCheck[] = [
    {
      check: `Title within ${skill.display_name} limit (${titleLen}/${titleMax}c, mobile fold ${skill.algorithm.mobile_fold_chars}c)`,
      passed: titleLen >= (skill.fields.title.min ?? 15) && titleLen <= titleMax && repeatedTitle.length === 0,
    },
    {
      check: `Zero banned claims or promotional policy triggers`,
      passed: banned.length === 0,
    },
    {
      check: skill.fields.bullets
        ? `Benefit-led bullets within ${skill.display_name} cap (${fields.bullets.length}/${skill.fields.bullets.count_max ?? 5})`
        : `Scannable description highlights present (${charLength(fields.description)} chars)`,
      passed: skill.fields.bullets
        ? fields.bullets.length >= Math.min(3, skill.bullets_format.ideal_count) &&
          fields.bullets.every((b) => charLength(b) <= (skill.fields.bullets?.each_max ?? 500))
        : charLength(fields.description) >= (skill.fields.description.min ?? 80),
    },
    {
      check: skill.backend_rules.dedupe_against_title
        ? `Zero wasteful title-word repeats in backend search terms (${byteCap ? `${backendBytes}/${byteCap}B` : 'clean'})`
        : skill.fields.tags?.count_max
          ? `Tag slots maximized (${fields.tags.length}/${skill.fields.tags.count_max} within <=${skill.fields.tags.each_max ?? 20}c)`
          : `SEO & filter attributes ready (${charLength(fields.seoTitle)}/60c SEO title)`,
      passed: skill.backend_rules.dedupe_against_title
        ? backendRepeats.length === 0 && (!byteCap || backendBytes <= byteCap)
        : skill.fields.tags?.count_max
          ? missingTagSlots === 0
          : charLength(fields.seoTitle) <= 60,
    },
  ];

  const priorityActions: OptimizationPriorityAction[] = [
    {
      priority: 'P1',
      area: 'visibility',
      action: `Publish the ${skill.display_name} Title with primary buyer terms front-loaded inside the first ${skill.algorithm.mobile_fold_chars} chars (${skill.title_formula.pattern}).`,
    },
    {
      priority: 'P1',
      area: 'conversion',
      action: skill.image_plan[0] ?? 'Lead with a crisp high-contrast main image.',
    },
    {
      priority: 'P2',
      area: 'visibility',
      action: `Complete all ${skill.display_name} filter attributes (${skill.key_attributes.slice(0, 5).join(', ')}) and ${skill.backend_rules.format.toLowerCase()}.`,
    },
    {
      priority: 'P2',
      area: 'conversion',
      action: skill.conversion_levers[0] ?? 'Pair benefit-led bullets with clear dimensions and pack count.',
    },
    {
      priority: 'P3',
      area: 'conversion',
      action: skill.conversion_levers[1] ?? 'Add scale/detail images and clear care instructions to cut returns.',
    },
  ];

  return {
    algorithmName: skill.algorithm.name,
    titleFormula: skill.title_formula.pattern,
    mobileFoldChars: skill.algorithm.mobile_fold_chars,
    primaryLever,
    diagnosis,
    keywordTiers: {
      primary: primaryKws,
      secondary: secondaryKws,
      longTail: longTailKws,
    },
    imageShotList: [...skill.image_plan],
    conversionFixes: [...skill.conversion_levers],
    richContentModules: [...(skill.description_format.rich_modules ?? [])],
    priorityActions,
    qualityChecks,
  };
}
