import { describe, expect, it } from 'vitest';
import { LAUNCH_MARKETPLACES, requireMarketplaceSkill } from '@listlift/skills';
import {
  buildMarketplacePortalFields,
  charLength,
  compareTwoListings,
  diagnoseAndHealListing,
  enforceBackendSearchTerms,
  enforceMarketplaceListingFormat,
  extractLiveProductFromHtml,
  extractShopifyProductJson,
  findWastefulBackendRepeats,
  generateStudioListings,
  getRequiredFieldsForMarketplaces,
  parseQuickProductInput,
  scoreListing,
  utf8ByteLength,
} from './index.js';

describe('Marketplace Listing Optimizer rules & enforcement', () => {
  it('enforces Amazon backend search terms: comma-free, <=250 UTF-8 bytes, zero title-word repeats', () => {
    const amazon = requireMarketplaceSkill('amazon');
    const title = 'PeakSip Insulated Stainless Steel Water Bottle, 750ml Matte Black';
    const messyBackend = 'water, bottle, stainless, steel, gym, hiking, flask, tumbler, leakproof, commuter, gift, free shipping';

    const enforced = enforceBackendSearchTerms(messyBackend, title, amazon);
    expect(enforced).not.toContain(',');
    expect(utf8ByteLength(enforced)).toBeLessThanOrEqual(250);
    expect(findWastefulBackendRepeats(title, enforced)).toHaveLength(0);
    expect(enforced).toContain('gym');
    expect(enforced).toContain('hiking');
    expect(enforced).toContain('flask');
    expect(enforced).not.toContain('free shipping');
  });

  it('deterministically cleans sloppy AI output across eBay, Walmart, Etsy, and Amazon limits', () => {
    const fallback = {
      title: 'PeakSip Water Bottle 750ml',
      alternateTitles: ['PeakSip Steel Flask 750ml', 'Insulated Bottle 750ml'],
      shortDescription: 'Double-wall stainless steel bottle.',
      longDescription: 'Double-wall stainless steel bottle with leakproof lid and 750ml capacity for gym, travel, and office use.',
      bullets: ['Leakproof sport lid', '750ml capacity', 'Stainless steel build', 'Fits cup holders', 'Easy to rinse'],
      tags: [
        'insulated bottle', 'steel flask', 'gym bottle', 'travel tumbler', 'hiking flask',
        'office bottle', 'gift for him', 'gift for her', 'matte black cup', 'sport bottle',
        'bpa free flask', 'commuter mug', 'reusable bottle',
      ],
      searchTerms: 'gym hiking commuter tumbler thermos canteen',
      seoTitle: 'PeakSip 750ml Insulated Water Bottle',
      metaDescription: 'Double-wall stainless steel water bottle in matte black, 750ml capacity for daily hydration.',
    };

    // eBay: strict <=80 chars, strips L@@K / WOW! / em dashes / ALL CAPS
    const ebay = enforceMarketplaceListingFormat(
      {
        ...fallback,
        title: 'L@@K! WOW! PEAKSIP INSULATED STAINLESS STEEL WATER BOTTLE 750ML — MATTE BLACK EXTRA LONG TITLE OVER EIGHTY CHARS',
      },
      fallback,
      requireMarketplaceSkill('ebay'),
    );
    expect(charLength(ebay.title)).toBeLessThanOrEqual(80);
    expect(ebay.title).not.toContain('—');
    expect(ebay.title.toLowerCase()).not.toContain('l@@k');
    expect(ebay.title).not.toBe(ebay.title.toUpperCase());

    // Walmart: every bullet strictly <=80 chars, strips "rollback"
    const walmart = enforceMarketplaceListingFormat(
      {
        ...fallback,
        title: 'PeakSip Insulated Water Bottle Rollback Deal',
        bullets: [
          'This bullet is way too long for Walmart Listing Quality Score because Walmart caps every single Key Feature bullet strictly at eighty characters maximum.',
        ],
      },
      fallback,
      requireMarketplaceSkill('walmart'),
    );
    expect(walmart.title.toLowerCase()).not.toContain('rollback');
    expect(walmart.bullets.every((b) => charLength(b) <= 80)).toBe(true);

    // Etsy: fills all 13 tags strictly <=20 chars each
    const etsy = enforceMarketplaceListingFormat(
      {
        ...fallback,
        tags: ['this tag is definitely way longer than twenty characters', 'lavender gift'],
      },
      fallback,
      requireMarketplaceSkill('etsy'),
    );
    expect(etsy.tags).toHaveLength(13);
    expect(etsy.tags.every((t) => charLength(t) <= 20)).toBe(true);
  });

  it('flags wasteful Amazon title-to-backend repeats & commas in scoreListing', () => {
    const scored = scoreListing({
      marketplace: 'amazon',
      title: 'PeakSip Insulated Stainless Steel Water Bottle 750ml Matte Black',
      description:
        'Durable 304 stainless steel double-wall bottle keeps water cold for 24 hours and hot for 12 hours. Leakproof screw cap fits standard car cup holders and gym bags.',
      bullets: [
        'All-day temperature lock: Double-wall vacuum insulation keeps drinks cold up to 24 hours.',
        'Food-grade 304 steel: Resists rust and flavor transfer across coffee, tea, or cold water.',
        'Exact 750ml capacity: Fits standard backpack pockets and car cup holders.',
      ],
      tags: [],
      search_terms: 'water, bottle, stainless, steel, insulated, black',
      seo_title: '',
      meta_description: '',
      target_keywords: ['water bottle', 'stainless steel'],
    });
    expect(scored.wastefulBackendRepeats.length).toBeGreaterThanOrEqual(4);
    expect(scored.issues.some((i) => i.field === 'search_terms' && /repeat/i.test(i.message))).toBe(true);
    expect(scored.issues.some((i) => i.field === 'search_terms' && /comma/i.test(i.message))).toBe(true);
  });

  it('produces marketplace-native titles, zero-repeat backend terms, and full optimizationPlan across all 9 marketplaces', () => {
    const res = generateStudioListings({
      productName: 'Insulated Stainless Steel Water Bottle',
      brand: 'PeakSip',
      category: 'Kitchen & Dining',
      material: '304 Stainless Steel',
      sizeOrQuantity: '750ml',
      audienceOrUseCase: 'Gym & Office',
      hardFacts: ['Double-wall vacuum insulation', 'Leakproof screw lid'],
      keywords: ['vacuum flask', 'leakproof bottle', 'gym flask'],
      competitorUrls: [],
      imageNotes: '',
      marketplaces: [...LAUNCH_MARKETPLACES],
      language: 'en',
      tone: 'neutral',
    });

    expect(res.listings).toHaveLength(9);
    for (const item of res.listings) {
      const skill = requireMarketplaceSkill(item.marketplace);
      expect(charLength(item.title)).toBeLessThanOrEqual(skill.fields.title.max ?? 200);
      expect(item.optimizationPlan).toBeDefined();
      expect(item.optimizationPlan!.imageShotList.length).toBeGreaterThanOrEqual(4);
      expect(item.optimizationPlan!.priorityActions.length).toBeGreaterThanOrEqual(4);
      expect(item.optimizationPlan!.qualityChecks.length).toBeGreaterThanOrEqual(4);
      expect(item.score.score).toBeGreaterThanOrEqual(75);
      if (skill.marketplace === 'amazon') {
        expect(findWastefulBackendRepeats(item.title, item.searchTerms)).toHaveLength(0);
        expect(item.searchTerms).not.toContain(',');
      }
      if (skill.marketplace === 'walmart') {
        expect(item.bullets.every((b) => charLength(b) <= 80)).toBe(true);
      }
      if (skill.marketplace === 'ebay') {
        expect(charLength(item.title)).toBeLessThanOrEqual(80);
      }
      if (skill.marketplace === 'etsy') {
        expect(item.tags).toHaveLength(13);
        expect(item.tags.every((t) => charLength(t) <= 20)).toBe(true);
      }
    }
  });

  it('returns visibility/conversion diagnosis, prioritised actions, and shot list from Listing Doctor', () => {
    const report = diagnoseAndHealListing({
      marketplace: 'flipkart',
      title: 'LOWEST PRICE FREE DELIVERY First Copy Cotton Kurti!!!',
      description: 'nice kurti',
      bullets: [],
      tags: ['kurti'],
      material: 'Pure Cotton',
      sizeOrQuantity: 'Pack of 1 (M)',
    });
    expect(report.algorithmName).toContain('Flipkart');
    expect(report.diagnosisSummary.length).toBeGreaterThan(20);
    expect(report.prioritizedActions.length).toBeGreaterThanOrEqual(4);
    expect(report.imageShotList.length).toBeGreaterThanOrEqual(5);
    expect(report.suppressionRisks.length).toBeGreaterThanOrEqual(3);
    expect(report.afterScore.score).toBeGreaterThan(report.beforeScore.score);
  });

  it('prevents quick-input duplication, maps Meesho Category cleanly, and drops 1-word Doctor bullet fragments', () => {
    const parsed = parseQuickProductInput('Gold heart stud earrings for women lightweight 1 pair');
    expect(parsed.category).toBe('Jewelry & Accessories');
    expect(parsed.audienceOrUseCase.toLowerCase()).toBe('women');
    expect(parsed.sizeOrQuantity.toLowerCase()).toBe('1 pair');
    expect(parsed.productName.toLowerCase()).not.toContain('for women');

    const studio = generateStudioListings({
      ...parsed,
      competitorUrls: [],
      imageNotes: '',
      marketplaces: ['meesho'],
      language: 'en',
      tone: 'neutral',
    });
    const portalFields = buildMarketplacePortalFields(studio.listings[0]!);
    const catField = portalFields.find((f) => f.key === 'category');
    expect(catField?.value).toBe('Jewelry & Accessories');

    const healed = diagnoseAndHealListing({
      marketplace: 'amazon',
      title: 'Gold heart studs best seller 100% guaranteed women earrings free shipping!!!',
      description: 'Nice gold earrings for women.',
      bullets: ['Best seller jewelry', '100% guaranteed shine'],
      tags: ['earrings', 'gold'],
      material: 'Brass with gold-tone finish',
      sizeOrQuantity: '1 Pair',
    });
    expect(healed.healedListing.bullets.every((b) => b.length >= 20)).toBe(true);
    expect(healed.healedListing.title.toLowerCase()).not.toContain('popular everyday');
  });

  it('exposes exact required ranking fields dynamically per marketplace (Flipkart vs eBay vs Etsy)', () => {
    const flipkartFields = getRequiredFieldsForMarketplaces(['flipkart']);
    expect(flipkartFields.some((f) => f.key === 'brand' && f.required)).toBe(true);
    expect(flipkartFields.some((f) => f.key === 'countryOfOrigin' && f.required)).toBe(true);
    expect(flipkartFields.some((f) => f.key === 'color' && f.required)).toBe(true);

    const ebayFields = getRequiredFieldsForMarketplaces(['ebay']);
    expect(ebayFields.some((f) => f.key === 'condition' && f.required)).toBe(true);
    expect(ebayFields.some((f) => f.key === 'brand' && f.required)).toBe(true);

    const etsyFields = getRequiredFieldsForMarketplaces(['etsy']);
    expect(etsyFields.some((f) => f.key === 'material' && f.required)).toBe(true);
    expect(etsyFields.some((f) => f.key === 'brand')).toBe(false);
  });

  it('extracts real Shopify JSON, custom-site JSON-LD, and honestly flags bot-blocked pages', () => {
    const shopify = extractShopifyProductJson(
      {
        product: {
          title: 'Hand-Poured Cedar Soy Candle 8oz',
          vendor: 'Solace Home',
          body_html: '<p>Clean burning natural soy wax candle.</p><ul><li>45-hour clean burn time with braided cotton wick</li></ul>',
          tags: 'soy candle, cedar candle, gift',
          variants: [{ price: '24.00', sku: 'SOL-CED-8OZ' }],
          images: [{ src: 'https://cdn.shopify.com/1.jpg' }, { src: 'https://cdn.shopify.com/2.jpg' }],
        },
      },
      'https://solacehome.myshopify.com/products/cedar-soy-candle',
    );
    expect(shopify?.ok).toBe(true);
    expect(shopify?.extractionMethod).toBe('shopify_json');
    expect(shopify?.brand).toBe('Solace Home');
    expect(shopify?.price).toBe(24);
    expect(shopify?.imageCount).toBe(2);

    const blocked = extractLiveProductFromHtml(
      '<html><head><title>Robot Check</title></head><body>Enter the characters you see below</body></html>',
      'https://www.amazon.in/dp/B000123456',
      200,
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.fetchStatus).toBe('blocked_by_bot_protection');
  });

  it('compares any two listings head-to-head and identifies winner, score delta, and missing keywords', () => {
    const cmp = compareTwoListings(
      {
        label: 'Raw Draft',
        marketplace: 'flipkart',
        title: 'Best seller cotton kurta free delivery!!!',
        price: 1299,
        currency: 'INR',
        description: 'Nice blue cotton kurta.',
        bullets: ['Good fabric'],
        tags: ['kurta'],
      },
      {
        label: 'ListLift Optimized',
        marketplace: 'flipkart',
        title: 'Jaipur Loom Women Pure Cotton Indigo Block Print Straight Kurta (Indigo Blue, Size M, Pack of 1)',
        price: 1199,
        currency: 'INR',
        description:
          'Jaipur Loom Women Pure Cotton Indigo Block Print Straight Kurta in Indigo Blue, Size M, Pack of 1. Breathable 100% handloom cotton with 3/4 sleeves and side pocket for office and daily wear.',
        bullets: [
          '100% pure breathable handloom cotton fabric for summer comfort',
          'Hand block-printed indigo motif with neat 3/4 sleeves',
          'Pack of 1 straight-cut kurta in Size M',
          'Ideal for office, college, and festive wear',
          'Easy cold hand wash care',
        ],
        tags: ['cotton kurti for women', 'indigo straight kurta', 'office wear kurta', 'handloom kurti', 'summer ethnic wear'],
      },
    );
    expect(cmp.winner).toBe('B');
    expect(cmp.scoreB.score).toBeGreaterThan(cmp.scoreA.score);
    expect(cmp.keywordsOnlyInB.length).toBeGreaterThan(3);
    expect(cmp.actionsForAToWin.length).toBeGreaterThanOrEqual(2);
  });
});
