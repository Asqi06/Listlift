import { requireMarketplaceSkill, type MarketplaceId } from '@listlift/skills';
import { generateStudioListings, type MarketplaceListingOutput } from './studio.js';
import { buildMarketplaceUploadCsv } from './autofill.js';

export type SourceCatalogFormat = 'shopify' | 'amazon' | 'flipkart' | 'generic';

export interface ParsedCatalogRow {
  rowIndex: number;
  sku: string;
  productName: string;
  brand: string;
  category: string;
  material: string;
  sizeOrQuantity: string;
  price: string;
  keywords: string[];
  rawDescription: string;
}

export interface CrossListRowResult {
  source: ParsedCatalogRow;
  targets: Record<string, MarketplaceListingOutput>;
}

export interface CrossListConversionResult {
  detectedSource: SourceCatalogFormat;
  totalRows: number;
  convertedRows: CrossListRowResult[];
  exportsByMarketplace: Record<string, { filename: string; csv: string; rowCount: number }>;
}

export const SAMPLE_SHOPIFY_CSV = `Handle,Title,Body (HTML),Vendor,Product Category,Tags,Variant SKU,Variant Price
soy-lavender-candle,"Hand-Poured Soy Lavender Candle 8oz Amber Glass Jar","Natural soy wax candle with pure French lavender essential oil and cotton wick. 45-hour clean burn for relaxation and gifting.",Solace Home,Home & Fragrance,"soy candle, lavender, amber jar, aromatherapy gift",SOL-CND-001,24.99
cotton-block-kurta,"Handloom Pure Cotton Indigo Block Print Straight Kurta (M)","Breathable 100% pure cotton women's kurta with hand block-printed indigo motifs, 3/4 sleeves, and side pocket for daily and festive wear.",Jaipur Loom,Apparel & Ethnic,"cotton kurta, indigo kurta, ethnic wear, summer kurti",JPL-KRT-IND-M,1299
bamboo-cutting-board,"3-Piece Organic Bamboo Cutting Board Set with Juice Groove","Heavy-duty eco-friendly bamboo chopping boards in small, medium, and large sizes with deep drip groove and side handles.",ChefCraft,Kitchen & Dining,"bamboo cutting board, kitchen chopping board, gift set",CHF-BMB-3PC,34.50
ribbed-heart-studs,"Gold-Tone Ribbed Heart Stud Earrings Lightweight 1 Pair","Textured brass heart stud earrings with hypoallergenic push-back posts for everyday and party wear.",Aura Studio,Jewelry & Accessories,"heart stud earrings, gold studs, daily wear jewelry",AUR-EAR-HRT-01,599
insulated-steel-bottle,"Double-Wall Insulated Stainless Steel Water Bottle 750ml Matte Black","BPA-free 18/8 stainless steel flask keeps drinks cold 24 hours or hot 12 hours with leakproof sport cap.",NordicSip,Sports & Outdoors,"insulated water bottle, steel flask, gym bottle, 750ml",NSP-BTL-750-BLK,28.00`;

/** Minimal RFC-4180 CSV parser supporting quoted commas and escaped double quotes. */
export function parseCsvTable(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

export function detectCatalogFormat(headers: string[]): SourceCatalogFormat {
  const lower = headers.map((h) => h.toLowerCase());
  if (lower.some((h) => h === 'handle' || h.includes('body (html)') || h === 'variant sku')) {
    return 'shopify';
  }
  if (lower.some((h) => h.includes('item_name') || h.includes('seller-sku') || h.includes('bullet_point1') || h.includes('generic_keyword'))) {
    return 'amazon';
  }
  if (lower.some((h) => h.includes('seller sku id') || h.includes('flipkart') || h.includes('fsn'))) {
    return 'flipkart';
  }
  return 'generic';
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function pickCol(headersLower: string[], row: string[], candidates: string[]): string {
  for (const cand of candidates) {
    const idx = headersLower.findIndex((h) => h === cand || h.includes(cand));
    if (idx !== -1 && row[idx]) return row[idx]!;
  }
  return '';
}

function csvEscape(val: string): string {
  if (/[",\r\n]/.test(val)) return `"${val.replace(/"/g, '""')}"`;
  return val;
}

export function convertCatalogCsv(
  csvText: string,
  targetMarketplaces: MarketplaceId[],
  options?: { maxRows?: number; language?: 'en' | 'hi' | 'ta' | 'bn' | 'es' | 'pt' | 'id' | 'de' | 'fr' },
): CrossListConversionResult {
  const table = parseCsvTable(csvText);
  if (table.length < 2) {
    return {
      detectedSource: 'generic',
      totalRows: 0,
      convertedRows: [],
      exportsByMarketplace: {},
    };
  }

  const headers = table[0]!;
  const headersLower = headers.map((h) => h.toLowerCase());
  const detectedSource = detectCatalogFormat(headers);
  const maxRows = Math.min(options?.maxRows ?? 50, 500);
  const dataRows = table.slice(1, 1 + maxRows);

  const parsedRows: ParsedCatalogRow[] = [];
  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i]!;
    const rawTitle = pickCol(headersLower, r, ['title', 'item_name', 'product name', 'product_title', 'name']);
    if (!rawTitle || rawTitle.length < 2) continue;
    const sku = pickCol(headersLower, r, ['variant sku', 'seller-sku', 'seller sku id', 'sku', 'item_sku']) || `LL-ROW-${i + 1}`;
    const brand = pickCol(headersLower, r, ['vendor', 'brand', 'brand_name', 'manufacturer']);
    const category = pickCol(headersLower, r, ['product category', 'category', 'type', 'product_type', 'department']) || 'General';
    const material = pickCol(headersLower, r, ['material', 'fabric', 'material_type']);
    const sizeOrQuantity = pickCol(headersLower, r, ['size', 'pack', 'option1 value', 'quantity', 'weight']);
    const price = pickCol(headersLower, r, ['variant price', 'price', 'selling price', 'mrp', 'standard_price']);
    const tagsRaw = pickCol(headersLower, r, ['tags', 'keywords', 'generic_keyword', 'search_terms']);
    const descRaw = stripHtml(pickCol(headersLower, r, ['body (html)', 'description', 'product_description', 'long_description']));

    parsedRows.push({
      rowIndex: i + 1,
      sku,
      productName: rawTitle.slice(0, 195),
      brand: brand.slice(0, 58),
      category: category.slice(0, 78),
      material: material.slice(0, 95),
      sizeOrQuantity: sizeOrQuantity.slice(0, 75),
      price,
      keywords: tagsRaw
        .split(/[,;|]/)
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 12),
      rawDescription: descRaw.slice(0, 300),
    });
  }

  const convertedRows: CrossListRowResult[] = parsedRows.map((src) => {
    const generated = generateStudioListings({
      productName: src.productName,
      brand: src.brand,
      category: src.category,
      material: src.material,
      sizeOrQuantity: src.sizeOrQuantity,
      audienceOrUseCase: '',
      hardFacts: src.rawDescription ? [src.rawDescription.slice(0, 155)] : [],
      keywords: src.keywords,
      competitorUrls: [],
      imageNotes: '',
      marketplaces: targetMarketplaces,
      language: options?.language ?? 'en',
      tone: 'neutral',
    });

    const targets: Record<string, MarketplaceListingOutput> = {};
    for (const item of generated.listings) {
      targets[item.marketplace] = {
        ...item,
        sku: src.sku || item.sku,
      };
    }
    return { source: src, targets };
  });

  const exportsByMarketplace: Record<string, { filename: string; csv: string; rowCount: number }> = {};
  for (const mp of targetMarketplaces) {
    const skill = requireMarketplaceSkill(mp);
    const items = convertedRows
      .map((r) => r.targets[mp])
      .filter((x): x is MarketplaceListingOutput => Boolean(x));

    if (items.length === 0) continue;

    // Build combined multi-row flat file using canonical columns per marketplace
    const headerRow = [
      'SKU',
      `${skill.display_name} Title (max ${skill.fields.title.max}c)`,
      'Short Hook',
      'Bullet 1',
      'Bullet 2',
      'Bullet 3',
      'Bullet 4',
      'Bullet 5',
      'Full Description',
      'Tags',
      'Backend Search Terms',
      'SEO Title',
      'Meta Description',
      'Rule Score',
    ];
    const bodyRows = items.map((item) =>
      [
        item.sku,
        item.title,
        item.shortDescription,
        item.bullets[0] ?? '',
        item.bullets[1] ?? '',
        item.bullets[2] ?? '',
        item.bullets[3] ?? '',
        item.bullets[4] ?? '',
        item.longDescription,
        item.tags.join(', '),
        item.searchTerms,
        item.seoMeta.seoTitle,
        item.seoMeta.metaDescription,
        String(item.score.score),
      ]
        .map(csvEscape)
        .join(','),
    );
    // Keep single-row compatibility helper available when 1 row
    const csv =
      items.length === 1
        ? buildMarketplaceUploadCsv(items[0]!).content
        : [headerRow.map(csvEscape).join(','), ...bodyRows].join('\n');

    exportsByMarketplace[mp] = {
      filename: `listlift-${mp}-crosslist-${items.length}skus.csv`,
      csv,
      rowCount: items.length,
    };
  }

  return {
    detectedSource,
    totalRows: parsedRows.length,
    convertedRows,
    exportsByMarketplace,
  };
}
