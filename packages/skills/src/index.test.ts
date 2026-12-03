import { describe, expect, it } from 'vitest';
import {
  LAUNCH_MARKETPLACES,
  buildMarketplacePromptSpec,
  buildMultiMarketplacePromptBlock,
  getAllMarketplaceSkills,
  getMarketplaceSkill,
  requireMarketplaceSkill,
} from './index.js';

describe('@listlift/skills', () => {
  it('loads and validates all 9 launch marketplaces including Custom Website', () => {
    const skills = getAllMarketplaceSkills();
    expect(skills).toHaveLength(9);
    expect(LAUNCH_MARKETPLACES).toEqual([
      'amazon',
      'etsy',
      'ebay',
      'shopify',
      'walmart',
      'flipkart',
      'meesho',
      'shopee',
      'custom',
    ]);
  });

  it('exposes exact PRD-sourced starting limits without hardcoding in consumers', () => {
    const etsy = requireMarketplaceSkill('etsy');
    expect(etsy.fields.title.max).toBe(140);
    expect(etsy.fields.tags?.count_max).toBe(13);
    expect(etsy.fields.tags?.each_max).toBe(20);

    const amazon = requireMarketplaceSkill('amazon');
    expect(amazon.fields.title.max).toBe(200);
    expect(amazon.fields.search_terms?.max_bytes).toBe(250);

    const ebay = requireMarketplaceSkill('ebay');
    expect(ebay.fields.title.max).toBe(80);

    const shopify = requireMarketplaceSkill('shopify');
    expect(shopify.fields.seo_title?.recommended_max).toBe(60);
    expect(shopify.fields.meta_description?.max).toBe(160);
  });

  it('handles case-insensitive lookups and rejects unknown marketplaces', () => {
    expect(getMarketplaceSkill('ETSY')?.marketplace).toBe('etsy');
    expect(getMarketplaceSkill('unknown')).toBeUndefined();
    expect(() => requireMarketplaceSkill('unknown')).toThrow(/Unknown marketplace/);
  });

  it('provides complete ranking blueprints and compiles strict prompt specs for all 9 marketplaces', () => {
    for (const id of LAUNCH_MARKETPLACES) {
      const skill = requireMarketplaceSkill(id);
      expect(skill.algorithm.ranking_signals.length).toBeGreaterThanOrEqual(3);
      expect(skill.title_formula.pattern.length).toBeGreaterThan(10);
      expect(skill.image_plan.length).toBeGreaterThanOrEqual(4);
      expect(skill.anti_patterns.length).toBeGreaterThanOrEqual(3);
      expect(skill.quality_checklist.length).toBeGreaterThanOrEqual(4);

      const promptSpec = buildMarketplacePromptSpec(id);
      expect(promptSpec).toContain(`[${id.toUpperCase()}`);
      expect(promptSpec).toContain('Title Formula');
      expect(promptSpec).toContain('Keyword Tiering');
      expect(promptSpec).toContain('NEVER DO:');
    }

    const multi = buildMultiMarketplacePromptBlock(['amazon', 'etsy', 'flipkart']);
    expect(multi).toContain('[AMAZON');
    expect(multi).toContain('STRICTLY ZERO words already used in title');
    expect(multi).toContain('NO commas');
    expect(multi).toContain('[ETSY');
    expect(multi).toContain('EXACTLY 13 tags');
    expect(multi).toContain('[FLIPKART');
  });
});
