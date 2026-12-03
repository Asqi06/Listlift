import { z } from 'zod';

export const FieldRuleSchema = z.object({
  label: z.string().min(1),
  min: z.number().int().nonnegative().optional(),
  max: z.number().int().positive().optional(),
  max_bytes: z.number().int().positive().optional(),
  recommended_max: z.number().int().positive().optional(),
  count_max: z.number().int().positive().optional(),
  each_max: z.number().int().positive().optional(),
  required: z.boolean().default(false),
  notes: z.string().optional(),
});

export type FieldRule = z.infer<typeof FieldRuleSchema>;

export const AlgorithmProfileSchema = z.object({
  name: z.string().min(1),
  ranking_signals: z.array(z.string().min(1)).min(2),
  mobile_fold_chars: z.number().int().positive(),
});

export type AlgorithmProfile = z.infer<typeof AlgorithmProfileSchema>;

export const TitleFormulaSchema = z.object({
  pattern: z.string().min(1),
  separator: z.string().min(1),
  casing: z.string().min(1),
  front_load_rule: z.string().min(1),
  example_good: z.string().min(1),
  example_bad: z.string().min(1),
});

export type TitleFormula = z.infer<typeof TitleFormulaSchema>;

export const KeywordStrategySchema = z.object({
  primary_placement: z.string().min(1),
  secondary_placement: z.string().min(1),
  long_tail_placement: z.string().min(1),
  repeat_policy: z.string().min(1),
});

export type KeywordStrategy = z.infer<typeof KeywordStrategySchema>;

export const BulletsFormatSchema = z.object({
  style: z.string().min(1),
  ideal_count: z.number().int().nonnegative(),
  lead_in_pattern: z.string().min(1),
  rules: z.array(z.string().min(1)).min(1),
});

export type BulletsFormat = z.infer<typeof BulletsFormatSchema>;

export const DescriptionFormatSchema = z.object({
  structure: z.array(z.string().min(1)).min(2),
  first_160_rule: z.string().min(1),
  rich_modules: z.array(z.string().min(1)).optional().default([]),
});

export type DescriptionFormat = z.infer<typeof DescriptionFormatSchema>;

export const BackendRulesSchema = z.object({
  format: z.string().min(1),
  max_budget: z.string().min(1),
  dedupe_against_title: z.boolean(),
  forbid_commas: z.boolean().default(false),
  rules: z.array(z.string().min(1)).min(1),
});

export type BackendRules = z.infer<typeof BackendRulesSchema>;

export const MarketplaceSkillSchema = z.object({
  marketplace: z.enum([
    'amazon',
    'etsy',
    'ebay',
    'shopify',
    'walmart',
    'flipkart',
    'meesho',
    'shopee',
    'custom',
  ]),
  display_name: z.string().min(1),
  region: z.string().min(1),
  version: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  last_verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  verification_status: z.enum(['verified', 'needs_official_verify']),
  source_docs: z.array(z.string().url()).min(1),
  fields: z.object({
    title: FieldRuleSchema,
    description: FieldRuleSchema,
    bullets: FieldRuleSchema.optional(),
    tags: FieldRuleSchema.optional(),
    search_terms: FieldRuleSchema.optional(),
    seo_title: FieldRuleSchema.optional(),
    meta_description: FieldRuleSchema.optional(),
  }),
  banned_patterns: z.array(z.string()),
  style_notes: z.string().min(1),
  export_template: z.string().min(1),
  algorithm: AlgorithmProfileSchema,
  title_formula: TitleFormulaSchema,
  keyword_strategy: KeywordStrategySchema,
  bullets_format: BulletsFormatSchema,
  description_format: DescriptionFormatSchema,
  backend_rules: BackendRulesSchema,
  key_attributes: z.array(z.string().min(1)).min(3),
  image_plan: z.array(z.string().min(1)).min(4),
  conversion_levers: z.array(z.string().min(1)).min(3),
  anti_patterns: z.array(z.string().min(1)).min(3),
  quality_checklist: z.array(z.string().min(1)).min(4),
});

export type MarketplaceSkill = z.infer<typeof MarketplaceSkillSchema>;
export type MarketplaceId = MarketplaceSkill['marketplace'];
