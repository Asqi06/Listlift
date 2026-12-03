import amazonRaw from '../data/amazon.json';
import ebayRaw from '../data/ebay.json';
import etsyRaw from '../data/etsy.json';
import flipkartRaw from '../data/flipkart.json';
import meeshoRaw from '../data/meesho.json';
import shopeeRaw from '../data/shopee.json';
import shopifyRaw from '../data/shopify.json';
import walmartRaw from '../data/walmart.json';
import customRaw from '../data/custom.json';
import {
  MarketplaceSkillSchema,
  type AlgorithmProfile,
  type BackendRules,
  type BulletsFormat,
  type DescriptionFormat,
  type FieldRule,
  type KeywordStrategy,
  type MarketplaceId,
  type MarketplaceSkill,
  type TitleFormula,
} from './schema.js';

export {
  MarketplaceSkillSchema,
  type AlgorithmProfile,
  type BackendRules,
  type BulletsFormat,
  type DescriptionFormat,
  type FieldRule,
  type KeywordStrategy,
  type MarketplaceId,
  type MarketplaceSkill,
  type TitleFormula,
};

const RAW_SKILLS = [
  amazonRaw,
  etsyRaw,
  ebayRaw,
  shopifyRaw,
  walmartRaw,
  flipkartRaw,
  meeshoRaw,
  shopeeRaw,
  customRaw,
];

const parsedSkills: readonly MarketplaceSkill[] = RAW_SKILLS.map((raw) =>
  MarketplaceSkillSchema.parse(raw),
);

const SKILL_MAP = new Map<MarketplaceId, MarketplaceSkill>(
  parsedSkills.map((skill) => [skill.marketplace, skill]),
);

export const LAUNCH_MARKETPLACES: readonly MarketplaceId[] = parsedSkills.map(
  (s) => s.marketplace,
);

export function getAllMarketplaceSkills(): readonly MarketplaceSkill[] {
  return parsedSkills;
}

export function getMarketplaceSkill(id: string): MarketplaceSkill | undefined {
  return SKILL_MAP.get(id.toLowerCase() as MarketplaceId);
}

export function requireMarketplaceSkill(id: string): MarketplaceSkill {
  const skill = getMarketplaceSkill(id);
  if (!skill) {
    throw new Error(
      `Unknown marketplace "${id}". Supported: ${LAUNCH_MARKETPLACES.join(', ')}`,
    );
  }
  return skill;
}

/**
 * Compiles a marketplace's complete ranking, field-format, keyword-placement,
 * and anti-pattern rules into a strict, compact prompt specification that forces
 * any AI model to write natively for that marketplace's search algorithm.
 */
export function buildMarketplacePromptSpec(id: MarketplaceId): string {
  const s = requireMarketplaceSkill(id);
  const titleCap = s.fields.title.max ?? 140;
  const titleRec = s.fields.title.recommended_max
    ? ` (sweet spot <=${s.fields.title.recommended_max}c, mobile fold ${s.algorithm.mobile_fold_chars}c)`
    : ` (mobile fold ${s.algorithm.mobile_fold_chars}c)`;
  const bulletsSpec = s.fields.bullets
    ? `${s.bullets_format.ideal_count} bullets (max ${s.fields.bullets.count_max ?? s.bullets_format.ideal_count}, <=${s.fields.bullets.each_max ?? 240}c each) | Style: ${s.bullets_format.style} | Pattern: ${s.bullets_format.lead_in_pattern}`
    : `${s.bullets_format.ideal_count} scannable highlights folded into description | Style: ${s.bullets_format.style}`;
  const tagsSpec = s.fields.tags
    ? `EXACTLY ${s.fields.tags.count_max ?? 10} tags, EACH <=${s.fields.tags.each_max ?? 20}c`
    : '5-8 high-intent search phrases for attributes/tags';
  const backendSpec = `${s.backend_rules.format} (${s.backend_rules.max_budget})${s.backend_rules.dedupe_against_title ? ' — STRICTLY ZERO words already used in title' : ''}${s.backend_rules.forbid_commas ? ', NO commas' : ''}`;
  const seoSpec = s.fields.seo_title
    ? `SEO Title <=${s.fields.seo_title.recommended_max ?? s.fields.seo_title.max ?? 60}c | Meta Desc <=${s.fields.meta_description?.recommended_max ?? s.fields.meta_description?.max ?? 155}c`
    : 'SEO Title <=60c | Meta Desc <=155c';

  return [
    `[${s.marketplace.toUpperCase()} — ${s.display_name} (${s.region}) | Algo: ${s.algorithm.name}]`,
    `  Ranking Signals: ${s.algorithm.ranking_signals.join('; ')}`,
    `  Title Formula (HARD MAX ${titleCap}c${titleRec}): ${s.title_formula.pattern} | Casing: ${s.title_formula.casing} | Sep: ${s.title_formula.separator} | Front-load: ${s.title_formula.front_load_rule}`,
    `  Keyword Tiering: Primary -> ${s.keyword_strategy.primary_placement} | Secondary -> ${s.keyword_strategy.secondary_placement} | Long-tail -> ${s.keyword_strategy.long_tail_placement} | Repeat rule: ${s.keyword_strategy.repeat_policy}`,
    `  Bullets: ${bulletsSpec}`,
    `  Description (max ${s.fields.description.max ?? 2000}c): First 160c: ${s.description_format.first_160_rule} | Flow: ${s.description_format.structure.join(' -> ')}`,
    `  Tags & Backend: ${tagsSpec} | Backend: ${backendSpec}`,
    `  Required Filter Attributes: ${s.key_attributes.join(', ')} | ${seoSpec}`,
    `  Banned Words: ${s.banned_patterns.join(', ')}`,
    `  NEVER DO: ${s.anti_patterns.slice(0, 4).join(' | ')}`,
  ].join('\n');
}

export function buildMultiMarketplacePromptBlock(ids: readonly MarketplaceId[]): string {
  return ids.map((id) => buildMarketplacePromptSpec(id)).join('\n\n');
}
