import { describe, expect, it } from 'vitest';
import {
  buildMarketplaceUploadCsv,
  convertCatalogCsv,
  generateSkus,
  generateStudioListings,
  generateTitleOptions,
  SAMPLE_SHOPIFY_CSV,
  scoreListing,
  utf8ByteLength,
  charLength,
} from './index.js';

describe('@listlift/core', () => {
  describe('Unicode & byte-length accounting', () => {
    it('distinguishes character count from UTF-8 byte count for Devanagari & emoji', () => {
      const hindi = 'कपास कुर्ती';
      expect(charLength(hindi)).toBe(11);
      expect(utf8ByteLength(hindi)).toBeGreaterThan(charLength(hindi));
    });

    it('flags Amazon backend search terms exceeding 250 UTF-8 bytes even if under 250 chars', () => {
      const longDevanagari = 'कपास '.repeat(35); // ~175 chars, > 250 UTF-8 bytes
      const res = scoreListing({
        marketplace: 'amazon',
        title: 'Handcrafted Cotton Kurta for Women Daily Wear Blue Medium',
        description:
          'Breathable pure cotton kurta tailored for everyday comfort with neat stitching and easy wash care. Ideal for office, college, and festive wear.',
        bullets: ['100% breathable cotton fabric', 'Pre-shrunk for consistent fit'],
        tags: [],
        search_terms: longDevanagari,
        seo_title: '',
        meta_description: '',
        target_keywords: [],
      });
      const searchCheck = res.fields.find((f) => f.field === 'search_terms');
      expect(searchCheck?.status).toBe('fail');
      expect(searchCheck?.bytes).toBeGreaterThan(250);
    });
  });

  describe('Listing Score Linter', () => {
    it('gives a high score to a well-formed Etsy listing', () => {
      const res = scoreListing({
        marketplace: 'etsy',
        title: 'Soy Wax Lavender Scented Candle Handmade 8oz Amber Glass Jar Gift',
        description:
          'Hand-poured 8oz soy wax candle infused with natural French lavender essential oil. Burns cleanly for up to 45 hours inside a reusable amber glass jar with cotton wick.',
        bullets: [],
        tags: [
          'soy wax candle',
          'lavender candle',
          'handmade gift',
          'amber jar candle',
          'relaxing scent',
          'home decor gift',
          'natural soy wax',
          'aromatherapy jar',
          'self care gift',
          'housewarming gift',
          'hand poured',
          'cotton wick',
          'gift for her',
        ],
        search_terms: '',
        seo_title: '',
        meta_description: '',
        target_keywords: ['soy wax', 'lavender', 'amber glass'],
      });
      expect(res.score).toBeGreaterThanOrEqual(90);
      expect(res.grade).toBe('A');
      expect(res.bannedMatches).toHaveLength(0);
    });

    it('penalizes prohibited/banned phrases and over-limit eBay titles', () => {
      const res = scoreListing({
        marketplace: 'ebay',
        title:
          'LOOK! GUARANTEED #1 BEST SELLER VINTAGE LEATHER JACKET MEN SIZE LARGE EXTRA LONG TITLE OVER EIGHTY CHARS',
        description: 'Short desc',
        bullets: [],
        tags: [],
        search_terms: '',
        seo_title: '',
        meta_description: '',
        target_keywords: [],
      });
      expect(res.score).toBeLessThan(60);
      expect(res.bannedMatches).toContain('guaranteed #1');
      const titleField = res.fields.find((f) => f.field === 'title');
      expect(titleField?.status).toBe('fail');
    });
  });

  describe('SKU Generator', () => {
    it('generates clean uppercase SKUs and detects duplicates when sequence is off', () => {
      const res = generateSkus({
        brand: 'ListLift!',
        separator: '-',
        includeSequence: false,
        startSequence: 1,
        uppercase: true,
        items: [
          { category: 'Candles', product: 'Lavender Soy', variant: 'Jar', size: '8oz', color: 'Amber' },
          { category: 'Candles', product: 'Lavender Soy', variant: 'Jar', size: '8oz', color: 'Amber' },
        ],
      });
      expect(res.rows).toHaveLength(2);
      expect(res.rows[0]?.sku).toBe('LIST-CAN-LAVE-JAR-AMB-8OZ');
      expect(res.rows[0]?.isDuplicate).toBe(false);
      expect(res.rows[1]?.isDuplicate).toBe(true);
      expect(res.duplicateCount).toBe(1);
    });
  });

  describe('Title Generator', () => {
    it('returns 5 title options all strictly within marketplace limits', () => {
      const res = generateTitleOptions({
        marketplace: 'ebay',
        productName: 'Insulated Stainless Steel Water Bottle',
        brand: 'PeakSip',
        material: '304 Stainless Steel',
        sizeOrQuantity: '1L',
        audienceOrUseCase: 'Hiking Travel',
        keywords: ['leakproof', 'vacuum flask', 'bpa free'],
        tone: 'neutral',
      });
      expect(res.limit).toBe(80);
      expect(res.options).toHaveLength(5);
      for (const opt of res.options) {
        expect(opt.length).toBeLessThanOrEqual(80);
        expect(opt.status).not.toBe('fail');
      }
    });
  });

  describe('Regression checks: metaDescription, Flipkart search_terms & multi-row CSV', () => {
    it('clamps SEO metaDescription to at most 155 characters in generateStudioListings', () => {
      const studio = generateStudioListings({
        productName:
          'Extraordinarily Long Handcrafted Brass Peacock Diya Oil Lamp Set With Engraved Base and Removable Wick Holder For Diwali Temple Decor And Daily Puja',
        brand: 'KashiCraft',
        category: 'Home & Living',
        material: 'Solid Polished Brass',
        sizeOrQuantity: 'Pair of 2 (12 cm tall)',
        audienceOrUseCase: 'Diwali Puja & Housewarming Gifting',
        hardFacts: ['Heavy-duty solid brass construction', 'Includes cotton wicks and gift box'],
        keywords: ['brass diya', 'puja lamp', 'diwali gift', 'temple decor'],
        competitorUrls: [],
        imageNotes: '',
        marketplaces: ['shopify', 'custom'],
        language: 'en',
        tone: 'neutral',
      });
      for (const item of studio.listings) {
        expect(Array.from(item.seoMeta.metaDescription).length).toBeLessThanOrEqual(155);
      }
    });

    it('flags Flipkart search_terms when more than 5 terms or an entry exceeds 50 chars', () => {
      const tooMany = scoreListing({
        marketplace: 'flipkart',
        title: 'Jaipur Loom Women Pure Cotton Indigo Kurta Straight Daily Wear (Size M)',
        description: 'Pure handloom cotton kurta tailored with 3/4 sleeves and breathable weave.',
        bullets: ['100% pure cotton fabric', 'Pre-shrunk straight cut fit', 'Ideal for office and daily wear'],
        tags: ['cotton kurta', 'indigo kurti'],
        search_terms: 'one, two, three, four, five, six',
        seo_title: '',
        meta_description: '',
        target_keywords: [],
      });
      expect(tooMany.fields.find((f) => f.field === 'search_terms')?.status).toBe('fail');

      const tooLongEntry = scoreListing({
        marketplace: 'flipkart',
        title: 'Jaipur Loom Women Pure Cotton Indigo Kurta Straight Daily Wear (Size M)',
        description: 'Pure handloom cotton kurta tailored with 3/4 sleeves and breathable weave.',
        bullets: ['100% pure cotton fabric', 'Pre-shrunk straight cut fit'],
        tags: ['cotton kurta', 'indigo kurti'],
        search_terms: 'super extraordinarily long search term exceeding fifty characters by far, short keyword',
        seo_title: '',
        meta_description: '',
        target_keywords: [],
      });
      expect(tooLongEntry.fields.find((f) => f.field === 'search_terms')?.status).toBe('fail');
    });

    it('exports multi-row native marketplace CSV headers in convertCatalogCsv', () => {
      const converted = convertCatalogCsv(SAMPLE_SHOPIFY_CSV, ['shopify', 'amazon']);
      expect(converted.totalRows).toBe(5);
      const shopifyCsv = converted.exportsByMarketplace.shopify?.csv ?? '';
      const amazonCsv = converted.exportsByMarketplace.amazon?.csv ?? '';
      expect(shopifyCsv.split('\n')).toHaveLength(6);
      expect(shopifyCsv.split('\n')[0]).toContain('"Handle","Title","Body (HTML)"');
      expect(amazonCsv.split('\n')).toHaveLength(6);
      expect(amazonCsv.split('\n')[0]).toContain('"item_sku","item_name","product_description"');
    });
  });

  describe('Google Merchant Center Custom Website Spec', () => {
    it('always generates all structured Google Merchant fields for custom marketplace', () => {
      const studio = generateStudioListings({
        productName: 'Handloom Cotton Indigo Straight Kurta',
        brand: 'JaipurLoom',
        category: 'Apparel',
        material: '100% Pure Cotton',
        sizeOrQuantity: 'Size M',
        color: 'Indigo Blue',
        audienceOrUseCase: 'Women Office & Festive Wear',
        hardFacts: ['Breathable hand-block printed weave', 'Includes functional side pocket'],
        keywords: ['cotton kurta', 'indigo kurti'],
        competitorUrls: [],
        imageNotes: '',
        marketplaces: ['custom'],
        language: 'en',
        tone: 'neutral',
      });

      const custom = studio.listings[0]!;
      const gmc = custom.googleMerchant;
      expect(gmc).toBeDefined();
      expect(gmc!.title.length).toBeLessThanOrEqual(150);
      expect(gmc!.title).toContain('JaipurLoom');
      expect(gmc!.title).toContain('Women');
      expect(gmc!.structured_title.digital_source_type).toBe('trained_algorithmic_media');
      expect(gmc!.structured_description.digital_source_type).toBe('trained_algorithmic_media');
      expect(gmc!.description.length).toBeGreaterThanOrEqual(450);
      expect(gmc!.description.length).toBeLessThanOrEqual(5000);
      expect(gmc!.description).toContain('Build Material');
      expect(gmc!.description).toContain('Care Instructions');
      expect(gmc!.product_highlight.length).toBeGreaterThanOrEqual(4);
      expect(gmc!.product_highlight.length).toBeLessThanOrEqual(6);
      for (const hl of gmc!.product_highlight) {
        expect(charLength(hl)).toBeLessThan(150);
      }
      expect(gmc!.product_detail.length).toBeGreaterThanOrEqual(4);
      expect(gmc!.google_product_category.split('>').length).toBeGreaterThanOrEqual(3);
      expect(gmc!.product_type.split('>').length).toBeGreaterThanOrEqual(3);
      expect(gmc!.brand).toBe('JaipurLoom');
      expect(gmc!.identifier_exists).toBe(false);
      expect(gmc!.gender).toBe('Female');
      expect(gmc!.age_group).toBe('Adult');
      expect(gmc!.condition).toBe('new');
      expect(gmc!.size).toBe('Size M');
      expect(gmc!.size_type).toBe('regular');
      expect(gmc!.size_system).toBeTruthy();
      expect(gmc!.item_group_id).toContain('GRP-');

      // CSV & formattedCopyAll expose the Google Merchant feed fields
      const csv = buildMarketplaceUploadCsv(custom);
      expect(csv.content).toContain('structured_title_digital_source_type');
      expect(csv.content).toContain('google_product_category');
      expect(csv.content).toContain('trained_algorithmic_media');
      expect(custom.formattedCopyAll).toContain('GOOGLE MERCHANT CENTER FEED');
      expect(custom.formattedCopyAll).toContain('trained_algorithmic_media');
    });

    it('sets identifier_exists=true when valid GTIN is supplied and strips URLs/promo claims', () => {
      const studio = generateStudioListings({
        productName: 'FREE SHIPPING https://mystore.com Stainless Steel Water Bottle!!!',
        brand: 'PeakSip',
        category: 'Kitchen',
        material: '304 Stainless Steel',
        sizeOrQuantity: '750ml',
        color: 'Matte Black',
        gtin: '8901234567892',
        audienceOrUseCase: 'Unisex Gym & Travel',
        hardFacts: [],
        keywords: ['water bottle', 'steel flask'],
        competitorUrls: [],
        imageNotes: '',
        marketplaces: ['custom'],
        language: 'en',
        tone: 'neutral',
      });
      const gmc = studio.listings[0]!.googleMerchant!;
      expect(gmc.gtin).toBe('8901234567892');
      expect(gmc.identifier_exists).toBe(true);
      expect(gmc.title.toLowerCase()).not.toContain('free shipping');
      expect(gmc.title).not.toContain('https://');
      expect(gmc.title).not.toContain('!');
      expect(gmc.gender).toBe('Unisex');
    });
  });
});
