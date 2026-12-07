import { requireMarketplaceSkill } from '@listlift/skills';
import { type ListingInput } from './schemas.js';
import {
  findBannedPatterns,
  findRepeatedWords,
  validateListField,
  validateTextField,
  type FieldValidationResult,
} from './validator.js';
import { findAiSlopMatches, findWastefulBackendRepeats } from './ranking-rules.js';

export interface ScoreIssue {
  severity: 'error' | 'warning' | 'info';
  field: string;
  message: string;
  suggestion: string;
}

export interface ListingScoreResult {
  marketplace: string;
  marketplaceName: string;
  lastVerified: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  primaryLever: 'visibility' | 'conversion' | 'balanced';
  fields: FieldValidationResult[];
  issues: ScoreIssue[];
  bannedMatches: string[];
  repeatedTitleWords: string[];
  wastefulBackendRepeats: string[];
  keywordCoverage: {
    matched: string[];
    missing: string[];
    percent: number;
  };
}

export function scoreListing(input: ListingInput): ListingScoreResult {
  const skill = requireMarketplaceSkill(input.marketplace);
  const fields: FieldValidationResult[] = [];
  const issues: ScoreIssue[] = [];
  let visibilityPenalties = 0;
  let conversionPenalties = 0;

  fields.push(validateTextField('title', input.title, skill.fields.title));
  fields.push(validateTextField('description', input.description, skill.fields.description));

  if (skill.fields.bullets) {
    fields.push(validateListField('bullets', input.bullets, skill.fields.bullets));
  }
  if (skill.fields.tags) {
    fields.push(validateListField('tags', input.tags, skill.fields.tags));
  }
  if (skill.fields.search_terms) {
    if (skill.fields.search_terms.count_max !== undefined && skill.fields.search_terms.max_bytes === undefined) {
      fields.push(
        validateListField(
          'search_terms',
          input.search_terms
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean),
          skill.fields.search_terms,
        ),
      );
    } else {
      fields.push(
        validateTextField('search_terms', input.search_terms, skill.fields.search_terms),
      );
    }
  }
  if (skill.fields.seo_title) {
    fields.push(validateTextField('seo_title', input.seo_title, skill.fields.seo_title));
  }
  if (skill.fields.meta_description) {
    fields.push(
      validateTextField(
        'meta_description',
        input.meta_description,
        skill.fields.meta_description,
      ),
    );
  }

  let score = 100;

  for (const result of fields) {
    const isVisibilityField = result.field === 'tags' || result.field === 'search_terms' || result.field === 'seo_title';
    if (result.status === 'fail') {
      score -= 18;
      if (isVisibilityField) visibilityPenalties += 18;
      else conversionPenalties += 18;
      for (const msg of result.messages) {
        issues.push({
          severity: 'error',
          field: result.field,
          message: msg,
          suggestion: `Adjust ${result.label} to meet ${skill.display_name} rules.`,
        });
      }
    } else if (result.status === 'warn') {
      score -= 7;
      if (isVisibilityField) visibilityPenalties += 7;
      else conversionPenalties += 7;
      for (const msg of result.messages) {
        issues.push({
          severity: 'warning',
          field: result.field,
          message: msg,
          suggestion: `Refine ${result.label} for stronger readability and search fit.`,
        });
      }
    }
  }

  // Check unused tag slots (e.g. Etsy's 13 tags)
  if (skill.fields.tags?.count_max) {
    const tagCount = input.tags.filter((t) => t.trim().length > 0).length;
    if (tagCount < skill.fields.tags.count_max) {
      const missingSlots = skill.fields.tags.count_max - tagCount;
      const deduction = Math.min(10, missingSlots);
      score -= deduction;
      visibilityPenalties += deduction;
      issues.push({
        severity: 'info',
        field: 'tags',
        message: `${missingSlots} unused tag slot(s) (${tagCount}/${skill.fields.tags.count_max}).`,
        suggestion: `Fill all ${skill.fields.tags.count_max} slots with distinct multi-word search phrases.`,
      });
    }
  }

  // Marketplace-Listing-Optimizer rule: detect wasteful title-word repeats in backend search terms (Amazon/Flipkart)
  const wastefulBackendRepeats = skill.backend_rules.dedupe_against_title
    ? findWastefulBackendRepeats(input.title, input.search_terms)
    : [];
  if (wastefulBackendRepeats.length >= 2) {
    const deduction = Math.min(8, wastefulBackendRepeats.length * 2);
    score -= deduction;
    visibilityPenalties += deduction;
    issues.push({
      severity: 'warning',
      field: 'search_terms',
      message: `Backend search terms repeat ${wastefulBackendRepeats.length} word(s) already in your title (${wastefulBackendRepeats.slice(0, 5).join(', ')}).`,
      suggestion: `Remove title words from ${skill.display_name} backend search terms and replace them with fresh synonyms, occasions, or regional buyer terms.`,
    });
  }

  // Check forbidden commas inside backend search terms (Amazon)
  if (skill.backend_rules.forbid_commas && input.search_terms.includes(',')) {
    score -= 4;
    visibilityPenalties += 4;
    issues.push({
      severity: 'warning',
      field: 'search_terms',
      message: `Commas detected in ${skill.display_name} backend search terms.`,
      suggestion: 'Use single spaces only between unique words to preserve every UTF-8 byte.',
    });
  }

  const combinedText = [
    input.title,
    input.description,
    ...input.bullets,
    ...input.tags,
    input.search_terms,
    input.seo_title,
    input.meta_description,
  ].join(' ');

  const bannedMatches = findBannedPatterns(combinedText, skill);
  if (bannedMatches.length > 0) {
    const deduction = Math.min(25, bannedMatches.length * 10);
    score -= deduction;
    conversionPenalties += deduction;
    issues.push({
      severity: 'error',
      field: 'compliance',
      message: `Risky or prohibited phrase(s) detected: ${bannedMatches.join(', ')}.`,
      suggestion: 'Remove promotional, unverified, or restricted claims to prevent suppression.',
    });
  }

  // Check promotional symbols in title on strict marketplaces
  if (/[!*~]/.test(input.title) && ['amazon', 'walmart', 'ebay', 'shopee', 'flipkart'].includes(skill.marketplace)) {
    score -= 5;
    conversionPenalties += 5;
    issues.push({
      severity: 'warning',
      field: 'title',
      message: `Promotional symbol(s) (!, *, ~) found in ${skill.display_name} title.`,
      suggestion: `Strip symbols and follow the ${skill.display_name} formula: ${skill.title_formula.pattern}.`,
    });
  }

  const repeatedTitleWords = findRepeatedWords(input.title);
  if (repeatedTitleWords.length > 0) {
    const deduction = Math.min(10, repeatedTitleWords.length * 4);
    score -= deduction;
    visibilityPenalties += deduction;
    issues.push({
      severity: 'warning',
      field: 'title',
      message: `Repeated title word(s): ${repeatedTitleWords.join(', ')}.`,
      suggestion: 'Avoid repeating the same word 3+ times; use unique descriptive terms instead.',
    });
  }

  if (input.title.trim().length > 10 && input.title === input.title.toUpperCase()) {
    score -= 8;
    conversionPenalties += 8;
    issues.push({
      severity: 'warning',
      field: 'title',
      message: 'Title is in ALL CAPS.',
      suggestion: `Use ${skill.title_formula.casing} to comply with ${skill.display_name} guidelines.`,
    });
  }

  // Generic AI-slop hygiene warning
  const slopHits = findAiSlopMatches(`${input.title} ${input.description} ${input.bullets.join(' ')}`);
  if (slopHits.length >= 2) {
    score -= 4;
    conversionPenalties += 4;
    issues.push({
      severity: 'info',
      field: 'description',
      message: `Generic AI phrasing detected (${slopHits.slice(0, 3).join(', ')}).`,
      suggestion: 'Replace hype filler with concrete material, sizing, and everyday buyer benefits.',
    });
  }

  const cleanedKeywords = input.target_keywords
    .map((k) => k.trim())
    .filter(Boolean);
  const lowerCombined = combinedText.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of cleanedKeywords) {
    if (lowerCombined.includes(kw.toLowerCase())) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }
  const percent =
    cleanedKeywords.length === 0
      ? 100
      : Math.round((matched.length / cleanedKeywords.length) * 100);

  if (cleanedKeywords.length > 0 && percent < 70) {
    score -= 8;
    visibilityPenalties += 8;
    issues.push({
      severity: 'info',
      field: 'keywords',
      message: `Only ${percent}% of target keywords appear in your listing.`,
      suggestion: `Work missing terms into title, bullets, or tags: ${missing.slice(0, 5).join(', ')}.`,
    });
  }

  const clamped = Math.max(0, Math.min(100, score));
  const grade =
    clamped >= 90
      ? 'A'
      : clamped >= 75
        ? 'B'
        : clamped >= 60
          ? 'C'
          : clamped >= 40
            ? 'D'
            : 'F';

  const primaryLever: 'visibility' | 'conversion' | 'balanced' =
    visibilityPenalties > conversionPenalties + 4
      ? 'visibility'
      : conversionPenalties > visibilityPenalties + 4
        ? 'conversion'
        : 'balanced';

  return {
    marketplace: skill.marketplace,
    marketplaceName: skill.display_name,
    lastVerified: skill.last_verified,
    score: clamped,
    grade,
    primaryLever,
    fields,
    issues,
    bannedMatches,
    repeatedTitleWords,
    wastefulBackendRepeats,
    keywordCoverage: { matched, missing, percent },
  };
}
