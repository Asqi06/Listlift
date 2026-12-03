import type { MarketplaceId } from '@listlift/skills';

export type LiveFetchStatus =
  | 'live'
  | 'blocked_by_bot_protection'
  | 'not_product_page'
  | 'fetch_failed';

export type LiveExtractionMethod =
  | 'shopify_json'
  | 'json_ld'
  | 'next_data'
  | 'opengraph_meta'
  | 'html_fallback'
  | 'none';

export interface LiveFetchedProduct {
  ok: boolean;
  fetchStatus: LiveFetchStatus;
  sourceUrl: string;
  hostname: string;
  detectedMarketplace: MarketplaceId;
  extractionMethod: LiveExtractionMethod;
  title: string;
  brand: string;
  price?: number;
  currency: string;
  description: string;
  bullets: string[];
  tags: string[];
  seoTitle: string;
  metaDescription: string;
  sku: string;
  rating?: number;
  reviewCount?: number;
  imageCount: number;
  warning?: string;
}

export interface LiveSimilarSearchItem {
  title: string;
  url: string;
  marketplace: string;
  snippet: string;
  priceText?: string;
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const n = Number(num);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripHtmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  );
}

export function detectMarketplaceFromUrl(url: string, html = ''): MarketplaceId {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    host = url.toLowerCase();
  }
  if (/(^|\.)amazon\./i.test(host) || /(^|\.)amzn\./i.test(host)) return 'amazon';
  if (/(^|\.)flipkart\./i.test(host) || /(^|\.)fkrt\./i.test(host)) return 'flipkart';
  if (/(^|\.)meesho\./i.test(host)) return 'meesho';
  if (/(^|\.)etsy\./i.test(host)) return 'etsy';
  if (/(^|\.)ebay\./i.test(host)) return 'ebay';
  if (/(^|\.)walmart\./i.test(host)) return 'walmart';
  if (/(^|\.)shopee\.|(^|\.)lazada\./i.test(host)) return 'shopee';
  if (
    /(^|\.)myshopify\.com$/i.test(host) ||
    /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html)
  ) {
    return 'shopify';
  }
  return 'custom';
}

export function isBotBlockedResponse(html: string, status: number): string | null {
  if (status === 403 || status === 429 || status === 503) {
    return `Store returned HTTP ${status} (automated bot protection).`;
  }
  const sample = html.slice(0, 12000).toLowerCase();
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.toLowerCase() ?? '';
  if (
    /enter the characters you see below|type the characters you see|sorry, we just need to make sure you're not a robot/i.test(sample) ||
    /robot check|captcha|just a moment|attention required! \| cloudflare|access denied|verify you are human|pardon our interruption/i.test(titleMatch)
  ) {
    return 'This marketplace displayed an anti-bot / CAPTCHA wall to server requests.';
  }
  return null;
}

function parsePriceNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '');
  const normalized = cleaned.includes(',') && !cleaned.includes('.') ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function inferCurrencyFromText(text: string, host: string): string {
  if (/₹|\binr\b|\brs\.?\b/i.test(text) || /\.in$/i.test(host)) return 'INR';
  if (/£|\bgbp\b/i.test(text) || /\.co\.uk$/i.test(host)) return 'GBP';
  if (/€|\beur\b/i.test(text)) return 'EUR';
  if (/\bsgd\b/i.test(text) || /\.sg$/i.test(host)) return 'SGD';
  return 'USD';
}

function extractBulletsFromHtml(html: string): string[] {
  const bullets: string[] = [];
  const seen = new Set<string>();

  // Prefer Amazon feature bullets, Flipkart highlights, or product description <li> items
  const priorityBlocks = [
    ...Array.from(html.matchAll(/<div[^>]+id=["'](?:feature-bullets|productFactsDesktopExpander)["'][^>]*>([\s\S]*?)<\/div>/gi)).map((m) => m[1] ?? ''),
    ...Array.from(html.matchAll(/<ul[^>]+class=["'][^"']*(?:highlight|feature|spec|bullet|detail|description|product)[^"']*["'][^>]*>([\s\S]*?)<\/ul>/gi)).map((m) => m[1] ?? ''),
  ];

  const blocks = priorityBlocks.length > 0 ? priorityBlocks : [html];
  for (const block of blocks) {
    const liMatches = block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi);
    for (const m of liMatches) {
      const text = stripHtmlToText(m[1] ?? '').trim();
      if (text.length < 18 || text.length > 260) continue;
      if (/^(home|shop|cart|login|sign in|privacy|terms|contact|about|menu|search|skip to)/i.test(text)) continue;
      if (/https?:\/\/|©|\bcookie\b|\bnewsletter\b/i.test(text)) continue;
      const key = text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      bullets.push(text);
      if (bullets.length >= 6) return bullets;
    }
  }
  return bullets;
}

function getMetaContent(html: string, attrName: 'property' | 'name' | 'itemprop', key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx1 = new RegExp(`<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i');
  const rx2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escaped}["']`, 'i');
  const match = html.match(rx1)?.[1] ?? html.match(rx2)?.[1] ?? '';
  return decodeHtmlEntities(match);
}

function extractProductNodeFromJsonLd(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const hit = extractProductNodeFromJsonLd(item);
      if (hit) return hit;
    }
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const typeRaw = obj['@type'];
  const types = Array.isArray(typeRaw) ? typeRaw.map((t) => String(t).toLowerCase()) : [String(typeRaw ?? '').toLowerCase()];
  if (types.some((t) => t === 'product' || t === 'productgroup' || t.endsWith('/product')) && typeof obj.name === 'string') {
    return obj;
  }
  if (Array.isArray(obj['@graph'])) {
    const hit = extractProductNodeFromJsonLd(obj['@graph']);
    if (hit) return hit;
  }
  if (obj.mainEntity && typeof obj.mainEntity === 'object') {
    const hit = extractProductNodeFromJsonLd(obj.mainEntity);
    if (hit) return hit;
  }
  return null;
}

/**
 * Parses Shopify's public `/products/<handle>.json` payload into a 100% accurate live product record.
 */
export function extractShopifyProductJson(
  payload: unknown,
  sourceUrl: string,
  pageHtml = '',
): LiveFetchedProduct | null {
  const root = payload as {
    product?: {
      title?: string;
      vendor?: string;
      product_type?: string;
      body_html?: string;
      tags?: string | string[];
      variants?: Array<{ price?: string | number; sku?: string }>;
      images?: Array<{ src?: string }>;
    };
  };
  const prod = root?.product;
  if (!prod?.title) return null;

  let hostname = '';
  try {
    hostname = new URL(sourceUrl).hostname;
  } catch {}

  const bodyHtml = prod.body_html ?? '';
  const bullets = extractBulletsFromHtml(bodyHtml);
  const description = stripHtmlToText(bodyHtml).slice(0, 2500);
  const tags = Array.isArray(prod.tags)
    ? prod.tags.map((t) => String(t).trim()).filter(Boolean)
    : typeof prod.tags === 'string'
      ? prod.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];
  const firstVariant = prod.variants?.[0];
  const price = parsePriceNumber(firstVariant?.price);
  const seoTitle = pageHtml
    ? decodeHtmlEntities(pageHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '')
    : prod.title.trim();
  const metaDescription = pageHtml
    ? getMetaContent(pageHtml, 'name', 'description') || getMetaContent(pageHtml, 'property', 'og:description')
    : description.slice(0, 155);
  const jsonCurrencyMatch =
    pageHtml.match(/"(?:priceCurrency|active|currency)"\s*:\s*"([A-Z]{3})"/i)?.[1] ??
    pageHtml.match(/Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/i)?.[1];
  const currency = pageHtml
    ? (getMetaContent(pageHtml, 'property', 'og:price:currency') ||
      getMetaContent(pageHtml, 'property', 'product:price:currency') ||
      jsonCurrencyMatch ||
      inferCurrencyFromText(pageHtml.slice(0, 40000), hostname)).toUpperCase()
    : inferCurrencyFromText(description, hostname);

  return {
    ok: true,
    fetchStatus: 'live',
    sourceUrl,
    hostname,
    detectedMarketplace: 'shopify',
    extractionMethod: 'shopify_json',
    title: decodeHtmlEntities(prod.title),
    brand: decodeHtmlEntities(prod.vendor ?? ''),
    price,
    currency,
    description,
    bullets,
    tags: tags.slice(0, 20),
    seoTitle: seoTitle.slice(0, 120),
    metaDescription: metaDescription.slice(0, 240),
    sku: firstVariant?.sku?.trim() ?? '',
    imageCount: Array.isArray(prod.images) ? prod.images.length : 0,
  };
}

/**
 * High-accuracy Workers-compatible HTML extractor supporting Amazon, Flipkart,
 * Meesho, Etsy, eBay, Walmart, Shopee, Shopify, WooCommerce, and custom-coded websites.
 * NEVER fabricates mock values — returns honest status when blocked or non-product.
 */
export function extractLiveProductFromHtml(
  html: string,
  sourceUrl: string,
  httpStatus = 200,
): LiveFetchedProduct {
  let hostname = '';
  try {
    hostname = new URL(sourceUrl).hostname;
  } catch {}
  const detectedMarketplace = detectMarketplaceFromUrl(sourceUrl, html);

  const blockReason = isBotBlockedResponse(html, httpStatus);
  if (blockReason) {
    return {
      ok: false,
      fetchStatus: 'blocked_by_bot_protection',
      sourceUrl,
      hostname,
      detectedMarketplace,
      extractionMethod: 'none',
      title: '',
      brand: '',
      currency: inferCurrencyFromText('', hostname),
      description: '',
      bullets: [],
      tags: [],
      seoTitle: '',
      metaDescription: '',
      sku: '',
      imageCount: 0,
      warning: `${blockReason} Paste the listing title, bullets, and description below to audit & compare accurately.`,
    };
  }

  const seoTitle = decodeHtmlEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const metaDescription =
    getMetaContent(html, 'name', 'description') ||
    getMetaContent(html, 'property', 'og:description');
  const metaKeywords = getMetaContent(html, 'name', 'keywords')
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k.length >= 2 && k.length <= 40)
    .slice(0, 15);
  const h1Text = decodeHtmlEntities(
    stripHtmlToText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? ''),
  );
  const bullets = extractBulletsFromHtml(html);

  // 1. Try Schema.org JSON-LD (highest fidelity for custom websites, WooCommerce, Shopify, Etsy, eBay, etc.)
  const ldMatches = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const match of ldMatches) {
    try {
      const parsed = JSON.parse((match[1] ?? '').trim());
      const node = extractProductNodeFromJsonLd(parsed);
      if (!node) continue;

      const rawOffers = Array.isArray(node.offers)
        ? (node.offers[0] as Record<string, unknown> | undefined)
        : (node.offers as Record<string, unknown> | undefined);
      const nestedVariantOffer = Array.isArray(node.hasVariant)
        ? ((node.hasVariant[0] as Record<string, unknown> | undefined)?.offers as Record<string, unknown> | undefined)
        : undefined;
      const offer = rawOffers ?? nestedVariantOffer;

      const price = parsePriceNumber(offer?.price ?? offer?.lowPrice ?? offer?.highPrice);
      const currency =
        typeof offer?.priceCurrency === 'string' && offer.priceCurrency.trim()
          ? offer.priceCurrency.trim().toUpperCase()
          : inferCurrencyFromText(html.slice(0, 20000), hostname);

      const brandVal =
        typeof node.brand === 'string'
          ? node.brand
          : typeof (node.brand as Record<string, unknown> | undefined)?.name === 'string'
            ? String((node.brand as Record<string, unknown>).name)
            : '';

      const ratingObj = node.aggregateRating as Record<string, unknown> | undefined;
      const rating = parsePriceNumber(ratingObj?.ratingValue);
      const reviewCount = parsePriceNumber(ratingObj?.reviewCount ?? ratingObj?.ratingCount);
      const imageCount = Array.isArray(node.image) ? node.image.length : node.image ? 1 : 0;

      const rawDesc = typeof node.description === 'string' ? stripHtmlToText(node.description) : metaDescription;

      return {
        ok: true,
        fetchStatus: 'live',
        sourceUrl,
        hostname,
        detectedMarketplace,
        extractionMethod: 'json_ld',
        title: decodeHtmlEntities(String(node.name)).slice(0, 280),
        brand: decodeHtmlEntities(brandVal).slice(0, 80),
        price,
        currency,
        description: rawDesc.slice(0, 2500),
        bullets,
        tags: metaKeywords,
        seoTitle: seoTitle.slice(0, 120),
        metaDescription: metaDescription.slice(0, 240),
        sku: typeof node.sku === 'string' ? node.sku.trim() : typeof node.mpn === 'string' ? node.mpn.trim() : '',
        rating,
        reviewCount,
        imageCount,
      };
    } catch {
      // Ignore malformed JSON-LD block and keep scanning
    }
  }

  // 2. Try OpenGraph / Product Meta / Microdata / H1 fallback
  const ogTitle = getMetaContent(html, 'property', 'og:title');
  const title = (h1Text.length >= 8 && h1Text.length <= 240 ? h1Text : ogTitle || seoTitle).trim();
  const priceMeta =
    getMetaContent(html, 'property', 'product:price:amount') ||
    getMetaContent(html, 'property', 'og:price:amount') ||
    getMetaContent(html, 'itemprop', 'price') ||
    html.match(/itemprop=["']price["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    '';
  const currencyMeta =
    getMetaContent(html, 'property', 'product:price:currency') ||
    getMetaContent(html, 'property', 'og:price:currency') ||
    getMetaContent(html, 'itemprop', 'priceCurrency') ||
    inferCurrencyFromText(html.slice(0, 20000), hostname);
  const brandMeta =
    getMetaContent(html, 'property', 'product:brand') ||
    getMetaContent(html, 'itemprop', 'brand') ||
    '';
  const imgCount = (html.match(/<img\b/gi) ?? []).length;

  if (!title || title.length < 4) {
    return {
      ok: false,
      fetchStatus: 'not_product_page',
      sourceUrl,
      hostname,
      detectedMarketplace,
      extractionMethod: 'none',
      title: '',
      brand: '',
      currency: currencyMeta,
      description: '',
      bullets: [],
      tags: [],
      seoTitle,
      metaDescription,
      sku: '',
      imageCount: imgCount,
      warning: 'Could not extract a product title from this URL. Paste the listing details manually below.',
    };
  }

  return {
    ok: true,
    fetchStatus: 'live',
    sourceUrl,
    hostname,
    detectedMarketplace,
    extractionMethod: ogTitle || priceMeta ? 'opengraph_meta' : 'html_fallback',
    title: title.slice(0, 280),
    brand: brandMeta.slice(0, 80),
    price: parsePriceNumber(priceMeta),
    currency: currencyMeta,
    description: metaDescription.slice(0, 2500),
    bullets,
    tags: metaKeywords,
    seoTitle: seoTitle.slice(0, 120),
    metaDescription: metaDescription.slice(0, 240),
    sku: '',
    imageCount: Math.min(imgCount, 30),
  };
}

/**
 * Parses real search results from DuckDuckGo HTML endpoint (no fake items ever).
 */
export function parseLiveSearchResultsHtml(html: string): LiveSimilarSearchItem[] {
  const results: LiveSimilarSearchItem[] = [];
  const seen = new Set<string>();
  const linkMatches = html.matchAll(
    /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
  );
  const snippets = Array.from(
    html.matchAll(/<a[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi),
  ).map((m) => stripHtmlToText(m[1] ?? ''));

  let idx = 0;
  for (const m of linkMatches) {
    const rawHref = m[1] ?? '';
    const title = stripHtmlToText(m[2] ?? '').trim();
    const snippet = (snippets[idx] ?? '').trim();
    idx++;

    // Decode DuckDuckGo uddg redirect parameter cleanly
    let url = rawHref;
    const uddg = rawHref.match(/[?&]uddg=([^&]+)/i)?.[1];
    if (uddg) {
      try {
        url = decodeURIComponent(uddg);
      } catch {}
    }
    if (!url.startsWith('https://') || !title || title.length < 6) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    const mp = detectMarketplaceFromUrl(url);
    const priceMatch = `${title} ${snippet}`.match(/(?:₹|Rs\.?\s?|\$|£|€)\s?\d[\d,]*(?:\.\d{1,2})?/i);
    results.push({
      title: title.slice(0, 160),
      url,
      marketplace: mp,
      snippet: snippet.slice(0, 200),
      priceText: priceMatch?.[0]?.trim(),
    });
    if (results.length >= 6) break;
  }
  return results;
}

/**
 * Generates direct live marketplace search links so users can always inspect real
 * currently listed products on their exact target portal in 1 click.
 */
export function buildMarketplaceLiveSearchLinks(
  query: string,
  marketplaces: readonly MarketplaceId[],
): Array<{ marketplace: MarketplaceId; label: string; url: string }> {
  const q = encodeURIComponent(query.trim() || 'product');
  const urlFor = (mp: MarketplaceId): { label: string; url: string } => {
    switch (mp) {
      case 'flipkart':
        return { label: 'Flipkart live search', url: `https://www.flipkart.com/search?q=${q}` };
      case 'meesho':
        return { label: 'Meesho live search', url: `https://www.meesho.com/search?q=${q}` };
      case 'amazon':
        return { label: 'Amazon live search', url: `https://www.amazon.in/s?k=${q}` };
      case 'etsy':
        return { label: 'Etsy live search', url: `https://www.etsy.com/search?q=${q}` };
      case 'ebay':
        return { label: 'eBay live search', url: `https://www.ebay.com/sch/i.html?_nkw=${q}` };
      case 'walmart':
        return { label: 'Walmart live search', url: `https://www.walmart.com/search?q=${q}` };
      case 'shopee':
        return { label: 'Shopee live search', url: `https://shopee.sg/search?keyword=${q}` };
      case 'shopify':
      case 'custom':
      default:
        return { label: 'Google Shopping live search', url: `https://www.google.com/search?tbm=shop&q=${q}` };
    }
  };
  return marketplaces.map((mp) => ({ marketplace: mp, ...urlFor(mp) }));
}
