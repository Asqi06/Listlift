import { z } from 'zod';
import { requireMarketplaceSkill, type MarketplaceId } from '@listlift/skills';
import { charLength } from './validator.js';
import { scoreListing, type ListingScoreResult } from './scorer.js';
import { extractLiveProductFromHtml } from './live-fetch.js';

export const CompetitorEntrySchema = z.object({
  source: z.string().trim().min(1).max(300),
  title: z.string().trim().min(2).max(300),
  price: z.number().nonnegative().optional(),
  currency: z.string().trim().max(8).optional().default('USD'),
  description: z.string().trim().max(3000).optional().default(''),
});

export const CompetitorCompareRequestSchema = z.object({
  yourTitle: z.string().trim().max(300).optional().default(''),
  yourKeywords: z.array(z.string().trim().min(1).max(60)).optional().default([]),
  competitors: z.array(CompetitorEntrySchema).min(2).max(10),
});

export type CompetitorEntry = z.infer<typeof CompetitorEntrySchema>;
export type CompetitorCompareRequest = z.infer<typeof CompetitorCompareRequestSchema>;

export interface KeywordFrequency {
  term: string;
  count: number;
  inYourListing: boolean;
}

export interface PriceBand {
  min: number;
  median: number;
  max: number;
  currency: string;
  sampleSize: number;
}

export interface CompetitorCompareResult {
  competitorCount: number;
  averageTitleLength: number;
  priceBand: PriceBand | null;
  topKeywords: KeywordFrequency[];
  keywordGaps: string[];
  titlePatterns: string[];
  matrix: Array<{
    source: string;
    title: string;
    titleLength: number;
    price?: number;
    currency: string;
    topTerms: string[];
  }>;
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'it',
  'of', 'on', 'or', 'the', 'to', 'with', 'your', 'our', 'new', 'best', 'set',
]);

function extractTerms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export function compareCompetitors(req: CompetitorCompareRequest): CompetitorCompareResult {
  const freq = new Map<string, number>();
  const yourSet = new Set([
    ...extractTerms(req.yourTitle),
    ...req.yourKeywords.flatMap((k) => extractTerms(k)),
  ]);

  const prices: number[] = [];
  let primaryCurrency = 'USD';
  let totalTitleLen = 0;

  const matrix = req.competitors.map((comp) => {
    const titleLength = charLength(comp.title);
    totalTitleLen += titleLength;
    if (comp.price !== undefined && comp.price > 0) {
      prices.push(comp.price);
      primaryCurrency = comp.currency || primaryCurrency;
    }

    const terms = Array.from(new Set(extractTerms(`${comp.title} ${comp.description}`)));
    for (const term of terms) {
      freq.set(term, (freq.get(term) ?? 0) + 1);
    }

    return {
      source: comp.source,
      title: comp.title,
      titleLength,
      price: comp.price,
      currency: comp.currency,
      topTerms: terms.slice(0, 6),
    };
  });

  const sortedKeywords: KeywordFrequency[] = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([term, count]) => ({
      term,
      count,
      inYourListing: yourSet.has(term),
    }));

  const keywordGaps = sortedKeywords
    .filter((k) => k.count >= 2 && !k.inYourListing)
    .map((k) => k.term);

  prices.sort((a, b) => a - b);
  let priceBand: PriceBand | null = null;
  if (prices.length > 0) {
    const mid = Math.floor(prices.length / 2);
    const median =
      prices.length % 2 === 0
        ? Number((((prices[mid - 1] ?? 0) + (prices[mid] ?? 0)) / 2).toFixed(2))
        : (prices[mid] ?? 0);
    priceBand = {
      min: prices[0] ?? 0,
      median,
      max: prices[prices.length - 1] ?? 0,
      currency: primaryCurrency,
      sampleSize: prices.length,
    };
  }

  const titlePatterns: string[] = [];
  const hasSeparators = req.competitors.filter((c) => /[|\-–,]/.test(c.title)).length;
  if (hasSeparators >= Math.ceil(req.competitors.length / 2)) {
    titlePatterns.push('Most competitors segment titles with separators (|, -, or commas).');
  }
  const hasNumbers = req.competitors.filter((c) => /\d+/.test(c.title)).length;
  if (hasNumbers >= Math.ceil(req.competitors.length / 2)) {
    titlePatterns.push('Numeric specs (size, pack count, oz/ml) appear in the majority of titles.');
  }
  const avgLen = Math.round(totalTitleLen / req.competitors.length);
  titlePatterns.push(`Average competitor title length is ${avgLen} characters.`);

  return {
    competitorCount: req.competitors.length,
    averageTitleLength: avgLen,
    priceBand,
    topKeywords: sortedKeywords,
    keywordGaps,
    titlePatterns,
    matrix,
  };
}

/**
 * Safely parse schema.org Product JSON-LD, OpenGraph, and meta tags from raw HTML
 * without executing scripts or relying on DOM APIs (Workers-compatible).
 */
export function extractStructuredProductFromHtml(
  html: string,
  sourceUrl: string,
): CompetitorEntry | null {
  const live = extractLiveProductFromHtml(html, sourceUrl, 200);
  if (!live.ok || !live.title) return null;
  return {
    source: sourceUrl,
    title: live.title,
    price: live.price,
    currency: live.currency,
    description: live.description.slice(0, 800),
  };
}

export interface HeadToHeadListingInput {
  label: string;
  url?: string;
  marketplace: MarketplaceId;
  title: string;
  price?: number;
  currency?: string;
  description: string;
  bullets: string[];
  tags: string[];
  searchTerms?: string;
  seoTitle?: string;
  metaDescription?: string;
  imageCount?: number;
  rating?: number;
  reviewCount?: number;
}

export interface HeadToHeadMetricRow {
  metric: string;
  valueA: string;
  valueB: string;
  winner: 'A' | 'B' | 'tie';
  note: string;
}

export interface HeadToHeadComparisonResult {
  winner: 'A' | 'B' | 'tie';
  scoreDelta: number;
  verdict: string;
  scoreA: ListingScoreResult;
  scoreB: ListingScoreResult;
  metrics: HeadToHeadMetricRow[];
  keywordsOnlyInB: string[];
  keywordsOnlyInA: string[];
  sharedKeywords: string[];
  actionsForAToWin: string[];
}

/**
 * Compares ANY two product listings head-to-head across any marketplace
 * (Amazon, Flipkart, Meesho, Etsy, eBay, Walmart, Shopee, Shopify) or custom-coded website.
 */
export function compareTwoListings(
  a: HeadToHeadListingInput,
  b: HeadToHeadListingInput,
): HeadToHeadComparisonResult {
  const skillA = requireMarketplaceSkill(a.marketplace);
  const skillB = requireMarketplaceSkill(b.marketplace);

  const termsA = new Set(extractTerms(`${a.title} ${a.bullets.join(' ')} ${a.description} ${a.tags.join(' ')}`));
  const termsB = new Set(extractTerms(`${b.title} ${b.bullets.join(' ')} ${b.description} ${b.tags.join(' ')}`));

  const keywordsOnlyInB = Array.from(termsB).filter((t) => !termsA.has(t)).slice(0, 14);
  const keywordsOnlyInA = Array.from(termsA).filter((t) => !termsB.has(t)).slice(0, 14);
  const sharedKeywords = Array.from(termsA).filter((t) => termsB.has(t)).slice(0, 14);

  const benchmarkTerms = Array.from(new Set([...sharedKeywords, ...keywordsOnlyInB.slice(0, 5), ...keywordsOnlyInA.slice(0, 5)])).slice(0, 10);

  const scoreA = scoreListing({
    marketplace: a.marketplace,
    title: a.title,
    description: a.description,
    bullets: a.bullets,
    tags: a.tags,
    search_terms: a.searchTerms ?? '',
    seo_title: a.seoTitle ?? '',
    meta_description: a.metaDescription ?? '',
    target_keywords: benchmarkTerms,
  });

  const scoreB = scoreListing({
    marketplace: b.marketplace,
    title: b.title,
    description: b.description,
    bullets: b.bullets,
    tags: b.tags,
    search_terms: b.searchTerms ?? '',
    seo_title: b.seoTitle ?? '',
    meta_description: b.metaDescription ?? '',
    target_keywords: benchmarkTerms,
  });

  const scoreDelta = scoreA.score - scoreB.score;
  const winner: 'A' | 'B' | 'tie' = scoreDelta > 2 ? 'A' : scoreDelta < -2 ? 'B' : 'tie';

  const titleLenA = charLength(a.title);
  const titleLenB = charLength(b.title);
  const titleFitA = titleLenA >= (skillA.fields.title.min ?? 20) && titleLenA <= (skillA.fields.title.max ?? 140);
  const titleFitB = titleLenB >= (skillB.fields.title.min ?? 20) && titleLenB <= (skillB.fields.title.max ?? 140);

  const descWordsA = a.description.trim() ? a.description.trim().split(/\s+/).length : 0;
  const descWordsB = b.description.trim() ? b.description.trim().split(/\s+/).length : 0;

  const metrics: HeadToHeadMetricRow[] = [
    {
      metric: 'Overall Ranking Score',
      valueA: `${scoreA.score}/100 (${scoreA.grade})`,
      valueB: `${scoreB.score}/100 (${scoreB.grade})`,
      winner,
      note: 'Weighted across limits, keyword coverage, claim safety, and channel format',
    },
    {
      metric: 'Title Fit & Length',
      valueA: `${titleLenA}/${skillA.fields.title.max ?? 140}c (${skillA.display_name})`,
      valueB: `${titleLenB}/${skillB.fields.title.max ?? 140}c (${skillB.display_name})`,
      winner: titleFitA && !titleFitB ? 'A' : titleFitB && !titleFitA ? 'B' : 'tie',
      note: `Mobile fold: ${skillA.algorithm.mobile_fold_chars}c vs ${skillB.algorithm.mobile_fold_chars}c`,
    },
    {
      metric: 'Benefit Bullets / Highlights',
      valueA: `${a.bullets.filter(Boolean).length} bullets`,
      valueB: `${b.bullets.filter(Boolean).length} bullets`,
      winner:
        a.bullets.filter(Boolean).length > b.bullets.filter(Boolean).length
          ? 'A'
          : b.bullets.filter(Boolean).length > a.bullets.filter(Boolean).length
            ? 'B'
            : 'tie',
      note: 'Benefit-led scannable bullets lift mobile conversion rate',
    },
    {
      metric: 'Description Depth',
      valueA: `${descWordsA} words`,
      valueB: `${descWordsB} words`,
      winner: descWordsA >= 40 && descWordsA > descWordsB + 15 ? 'A' : descWordsB >= 40 && descWordsB > descWordsA + 15 ? 'B' : 'tie',
      note: 'Covers material, exact sizing, use-case, and care instructions',
    },
    {
      metric: 'Tags / Search Keywords',
      valueA: `${a.tags.filter(Boolean).length} tags${a.searchTerms ? ' + backend' : ''}`,
      valueB: `${b.tags.filter(Boolean).length} tags${b.searchTerms ? ' + backend' : ''}`,
      winner:
        a.tags.filter(Boolean).length > b.tags.filter(Boolean).length
          ? 'A'
          : b.tags.filter(Boolean).length > a.tags.filter(Boolean).length
            ? 'B'
            : 'tie',
      note: 'Distinct long-tail terms without wasting title repeats',
    },
    {
      metric: 'Policy & Claim Safety',
      valueA: scoreA.bannedMatches.length === 0 ? '0 risks (Safe)' : `${scoreA.bannedMatches.length} banned hit(s)`,
      valueB: scoreB.bannedMatches.length === 0 ? '0 risks (Safe)' : `${scoreB.bannedMatches.length} banned hit(s)`,
      winner:
        scoreA.bannedMatches.length < scoreB.bannedMatches.length
          ? 'A'
          : scoreB.bannedMatches.length < scoreA.bannedMatches.length
            ? 'B'
            : 'tie',
      note: 'Banned promotional or unverified claims trigger search suppression',
    },
  ];

  if (a.price !== undefined || b.price !== undefined) {
    const fmt = (p: number | undefined, cur = 'USD') => (p !== undefined && p > 0 ? `${cur} ${p}` : 'Not shown');
    metrics.push({
      metric: 'Listed Price',
      valueA: fmt(a.price, a.currency),
      valueB: fmt(b.price, b.currency),
      winner:
        a.price !== undefined && b.price !== undefined && a.price > 0 && b.price > 0 && a.currency === b.currency
          ? a.price < b.price
            ? 'A'
            : b.price < a.price
              ? 'B'
              : 'tie'
          : 'tie',
      note: 'Lower landed price generally improves click-through & Buy Box share',
    });
  }

  if ((a.imageCount ?? 0) > 0 || (b.imageCount ?? 0) > 0) {
    metrics.push({
      metric: 'Images Detected',
      valueA: `${a.imageCount ?? 0} images`,
      valueB: `${b.imageCount ?? 0} images`,
      winner: (a.imageCount ?? 0) > (b.imageCount ?? 0) ? 'A' : (b.imageCount ?? 0) > (a.imageCount ?? 0) ? 'B' : 'tie',
      note: 'Top-ranking listings use 5–7 shots (main, infographic, scale, macro, lifestyle)',
    });
  }

  const actionsForAToWin: string[] = [];
  if (scoreA.bannedMatches.length > 0) {
    actionsForAToWin.push(`Remove banned/risky phrase(s) immediately: ${scoreA.bannedMatches.join(', ')}.`);
  }
  if (keywordsOnlyInB.length > 0) {
    actionsForAToWin.push(`Weave high-intent terms used by ${b.label} into your Title, Bullets, or Backend: ${keywordsOnlyInB.slice(0, 6).join(', ')}.`);
  }
  if (!titleFitA) {
    actionsForAToWin.push(`Rebuild ${a.label} Title cleanly inside ${skillA.display_name}'s limit (${skillA.title_formula.pattern}).`);
  }
  if (a.bullets.filter(Boolean).length < Math.max(4, b.bullets.filter(Boolean).length)) {
    actionsForAToWin.push(`Expand into ${skillA.bullets_format.ideal_count} benefit-led bullets answering material, exact dimensions, use-case, and care.`);
  }
  if (scoreA.wastefulBackendRepeats.length > 0) {
    actionsForAToWin.push(`Strip ${scoreA.wastefulBackendRepeats.length} repeated title word(s) from backend search terms to unlock fresh search indexing.`);
  }
  if (actionsForAToWin.length === 0) {
    actionsForAToWin.push(`${a.label} already matches or beats ${b.label} on core SEO & compliance — next lever is main-image CTR, pricing/coupons, and reviews.`);
  }

  const verdict =
    winner === 'A'
      ? `${a.label} leads by +${scoreDelta} pts (${scoreA.score} vs ${scoreB.score}) with stronger ${skillA.display_name} ranking & compliance signals.`
      : winner === 'B'
        ? `${b.label} leads by +${Math.abs(scoreDelta)} pts (${scoreB.score} vs ${scoreA.score}). Fix the gaps below to outrank it.`
        : `Close match (${scoreA.score} vs ${scoreB.score}). Differentiate with missing buyer keywords, stronger main image, and sharper price positioning.`;

  return {
    winner,
    scoreDelta,
    verdict,
    scoreA,
    scoreB,
    metrics,
    keywordsOnlyInB,
    keywordsOnlyInA,
    sharedKeywords,
    actionsForAToWin,
  };
}
