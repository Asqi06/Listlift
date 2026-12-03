import { requireMarketplaceSkill, type MarketplaceId } from '@listlift/skills';
import { scoreListing, type ListingScoreResult } from './scorer.js';
import { generateStudioListings, type MarketplaceListingOutput } from './studio.js';
import { createAutoFillPayload, type AutoFillPayload } from './autofill.js';
import {
  findWastefulBackendRepeats,
  sanitizeCopyText,
  type OptimizationPriorityAction,
} from './ranking-rules.js';

export interface ListingDoctorInput {
  marketplace: MarketplaceId;
  sourceUrl?: string;
  title: string;
  description: string;
  bullets?: string[];
  tags?: string[];
  searchTerms?: string;
  brand?: string;
  material?: string;
  sizeOrQuantity?: string;
}

export interface RufusReadinessCheck {
  label: string;
  passed: boolean;
  hint: string;
}

export interface ListingDoctorResult {
  marketplace: MarketplaceId;
  marketplaceName: string;
  algorithmName: string;
  primaryLever: 'visibility' | 'conversion' | 'balanced';
  diagnosisSummary: string;
  beforeScore: ListingScoreResult;
  afterScore: ListingScoreResult;
  scoreDelta: number;
  suppressionRisks: string[];
  rufusChecks: RufusReadinessCheck[];
  fixesApplied: string[];
  imageShotList: string[];
  conversionFixes: string[];
  prioritizedActions: OptimizationPriorityAction[];
  healedListing: MarketplaceListingOutput;
  autoFillPayload: AutoFillPayload;
}

const SUPPRESSION_PATTERNS: Array<{ rx: RegExp; label: string; replacement: string }> = [
  { rx: /\b100%\s*guaranteed\b/gi, label: 'Unverified guarantee claim ("100% guaranteed")', replacement: 'quality-checked' },
  { rx: /\bbest\s*seller\b/gi, label: 'Prohibited rank claim ("best seller")', replacement: 'popular everyday' },
  { rx: /\bfree\s*shipping\b/gi, label: 'Promotional text inside listing ("free shipping")', replacement: '' },
  { rx: /\bcures?|heals?|miracle\b/gi, label: 'Restricted medical/health claim', replacement: 'supports daily comfort' },
  { rx: /\b#1\b|\bnumber\s*one\b/gi, label: 'Unsubstantiated #1 ranking claim', replacement: '' },
  { rx: /\bcheap(est)?\b/gi, label: 'Low-trust promotional word ("cheap")', replacement: 'value' },
  { rx: /!{2,}/g, label: 'Excessive exclamation punctuation (!!!)', replacement: '' },
];

function sanitizeTitleForHeal(rawTitle: string, bannedPatterns: readonly string[]): string {
  let clean = rawTitle;
  for (const p of SUPPRESSION_PATTERNS) {
    clean = clean.replace(p.rx, p.replacement);
  }
  return sanitizeCopyText(clean, bannedPatterns, { stripPromoSymbols: true });
}

export function diagnoseAndHealListing(input: ListingDoctorInput): ListingDoctorResult {
  const skill = requireMarketplaceSkill(input.marketplace);
  const bullets = input.bullets ?? [];
  const tags = input.tags ?? [];
  const searchTerms = input.searchTerms ?? '';

  const beforeScore = scoreListing({
    marketplace: input.marketplace,
    title: input.title,
    description: input.description,
    bullets,
    tags,
    search_terms: searchTerms,
    seo_title: '',
    meta_description: '',
    target_keywords: tags.slice(0, 6),
  });

  const combinedText = `${input.title} ${input.description} ${bullets.join(' ')}`;
  const suppressionRisks: string[] = [];
  for (const p of SUPPRESSION_PATTERNS) {
    if (p.rx.test(combinedText)) {
      suppressionRisks.push(p.label);
    }
    p.rx.lastIndex = 0;
  }
  // Also catch marketplace-specific banned phrases (e.g. Walmart "rollback", Flipkart "first copy", eBay "l@@k")
  for (const banned of beforeScore.bannedMatches) {
    const alreadyCovered = suppressionRisks.some((r) => r.toLowerCase().includes(banned.toLowerCase()));
    if (!alreadyCovered) {
      suppressionRisks.push(`${skill.display_name} prohibited phrase ("${banned}")`);
    }
  }
  const titleMax = skill.fields.title.max ?? 200;
  if (input.title.length > titleMax) {
    suppressionRisks.push(
      `Title exceeds ${skill.display_name} limit (${input.title.length} / ${titleMax} chars) and risks search truncation or rejection.`,
    );
  }

  const backendRepeats = skill.backend_rules.dedupe_against_title
    ? findWastefulBackendRepeats(input.title, searchTerms)
    : [];

  const rufusChecks: RufusReadinessCheck[] = [
    {
      label: 'Concrete material or build mentioned',
      passed: /\b(cotton|linen|steel|brass|wood|bamboo|glass|soy|leather|ceramic|silicone|wool|silk|resin|alloy|plastic|polymer)\b/i.test(combinedText) || Boolean(input.material),
      hint: `${skill.algorithm.name} matches shoppers by explicit material and build attributes.`,
    },
    {
      label: 'Explicit size, pack count, or dimension',
      passed: /\b(\d+\s?(oz|ml|l|g|kg|cm|mm|in|inch|pack|pair|piece|pc|pcs|set|hr|hour|hours)|s[-–]xxl|small|medium|large)\b/i.test(combinedText) || Boolean(input.sizeOrQuantity),
      hint: 'Include exact dimensions, capacity, or pack count so search filters and AI assistants match accurately.',
    },
    {
      label: 'Clear use-case or buyer occasion',
      passed: /\b(gift|gifting|daily|everyday|travel|office|kitchen|home|festive|wedding|outdoor|gym|bedside|decor)\b/i.test(combinedText),
      hint: 'Intent-led use cases power conversational discovery and occasion filters.',
    },
    {
      label: 'Scannable bullets & claim-safe tone',
      passed: bullets.length >= 3 && suppressionRisks.length === 0,
      hint: 'Benefit-led bullets without hype claims earn higher conversion and prevent listing suppression.',
    },
    {
      label: skill.backend_rules.dedupe_against_title
        ? 'Zero wasteful title-word repeats in backend terms'
        : skill.fields.tags?.count_max
          ? `All ${skill.fields.tags.count_max} search tag slots utilized`
          : `Title fits ${skill.display_name} recommended length (≤${skill.fields.title.recommended_max ?? titleMax}c)`,
      passed: skill.backend_rules.dedupe_against_title
        ? backendRepeats.length === 0
        : skill.fields.tags?.count_max
          ? tags.filter(Boolean).length >= skill.fields.tags.count_max
          : input.title.length <= (skill.fields.title.recommended_max ?? titleMax),
      hint: skill.keyword_strategy.repeat_policy,
    },
  ];

  const cleanName = sanitizeTitleForHeal(input.title, skill.banned_patterns).slice(0, 120) || 'Product Listing';
  const generated = generateStudioListings({
    productName: cleanName,
    brand: input.brand ?? '',
    category: 'General',
    material: input.material ?? '',
    sizeOrQuantity: input.sizeOrQuantity ?? '',
    audienceOrUseCase: 'Everyday Use & Gifting',
    hardFacts: bullets
      .map((b) => sanitizeCopyText(b, skill.banned_patterns, { stripPromoSymbols: true }))
      .filter((b) => b.length >= 4)
      .slice(0, 5),
    keywords: tags.length > 0 ? tags.slice(0, 10) : cleanName.split(/\s+/).filter((w) => w.length > 3).slice(0, 6),
    competitorUrls: input.sourceUrl ? [input.sourceUrl] : [],
    imageNotes: '',
    marketplaces: [input.marketplace],
    language: 'en',
    tone: 'neutral',
  });

  const healedListing = generated.listings[0]!;
  const afterScore = healedListing.score;
  const fixesApplied: string[] = [];

  if (suppressionRisks.length > 0) {
    fixesApplied.push(`Removed ${suppressionRisks.length} suppression / policy risk trigger(s).`);
  }
  if (input.title.length < (skill.fields.title.min ?? 30) || input.title.length > (skill.fields.title.recommended_max ?? titleMax)) {
    fixesApplied.push(
      `Rebuilt Title to follow ${skill.display_name}'s native formula (${skill.title_formula.pattern}) inside the ${skill.fields.title.recommended_max ?? titleMax}-char sweet spot.`,
    );
  }
  if (bullets.length < Math.min(4, skill.bullets_format.ideal_count)) {
    fixesApplied.push(`Expanded into ${healedListing.bullets.length} benefit-led, ${skill.display_name}-compliant bullets.`);
  }
  if (backendRepeats.length > 0) {
    fixesApplied.push(
      `Stripped ${backendRepeats.length} repeated title word(s) from backend search terms to free up indexable space.`,
    );
  }
  if (skill.fields.tags?.count_max && tags.length < skill.fields.tags.count_max) {
    fixesApplied.push(`Filled all ${healedListing.tags.length}/${skill.fields.tags.count_max} tag slots with distinct multi-word phrases.`);
  } else if (tags.length < 5) {
    fixesApplied.push(`Populated ${healedListing.tags.length} deduplicated buyer tags & backend search terms.`);
  }
  if (fixesApplied.length === 0) {
    fixesApplied.push(`Tightened mobile-fold title clarity (${skill.algorithm.mobile_fold_chars}c), attributes, and SEO metadata.`);
  }

  const primaryLever = beforeScore.primaryLever;
  const diagnosisSummary =
    primaryLever === 'visibility'
      ? `Primary bottleneck is VISIBILITY on ${skill.display_name} (${skill.algorithm.name}): missing or misplaced keywords, tag slots, or backend deduplication are capping search impressions.`
      : primaryLever === 'conversion'
        ? `Primary bottleneck is CONVERSION on ${skill.display_name}: suppression/policy triggers, weak bullets, or mobile-fold clutter are hurting CTR and add-to-cart rate.`
        : `Balanced VISIBILITY + CONVERSION uplift available on ${skill.display_name}: align Title front-load (${skill.algorithm.mobile_fold_chars}c), benefit bullets, filter attributes, and your main image shot list together.`;

  const prioritizedActions: OptimizationPriorityAction[] = [];
  if (suppressionRisks.length > 0) {
    prioritizedActions.push({
      priority: 'P1',
      area: 'conversion',
      action: `Strip ${suppressionRisks.length} policy/suppression risk(s) immediately so ${skill.display_name} does not suppress search impressions.`,
    });
  }
  prioritizedActions.push({
    priority: 'P1',
    area: 'visibility',
    action: `Replace Title with ${skill.display_name}'s native formula (${skill.title_formula.pattern}) keeping primary terms in the first ${skill.algorithm.mobile_fold_chars} chars.`,
  });
  prioritizedActions.push({
    priority: 'P2',
    area: 'visibility',
    action: `Complete ${skill.display_name} filter attributes (${skill.key_attributes.slice(0, 5).join(', ')}) and ${skill.backend_rules.format.toLowerCase()}.`,
  });
  prioritizedActions.push({
    priority: 'P2',
    area: 'conversion',
    action: skill.image_plan[0] ?? 'Upgrade your main photo for stronger search-grid CTR.',
  });
  prioritizedActions.push({
    priority: 'P3',
    area: 'conversion',
    action: skill.conversion_levers[0] ?? 'Strengthen benefit-led bullets and exact sizing/care clarity to cut returns.',
  });

  return {
    marketplace: input.marketplace,
    marketplaceName: skill.display_name,
    algorithmName: skill.algorithm.name,
    primaryLever,
    diagnosisSummary,
    beforeScore,
    afterScore,
    scoreDelta: afterScore.score - beforeScore.score,
    suppressionRisks,
    rufusChecks,
    fixesApplied,
    imageShotList: [...skill.image_plan],
    conversionFixes: [...skill.conversion_levers],
    prioritizedActions,
    healedListing,
    autoFillPayload: createAutoFillPayload(healedListing),
  };
}
