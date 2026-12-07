import { Hono } from 'hono';
import { z } from 'zod';
import {
  CompetitorCompareRequestSchema,
  DescriptionGenerateRequestSchema,
  ListingInputSchema,
  SkuGenerateRequestSchema,
  StudioGenerateRequestSchema,
  TagsGenerateRequestSchema,
  TitleGenerateRequestSchema,
  compareCompetitors,
  extractLiveProductFromHtml,
  extractShopifyProductJson,
  extractStructuredProductFromHtml,
  generateDescriptionAndBullets,
  generateSkus,
  generateStudioListings,
  generateTagsAndKeywords,
  generateTitleOptions,
  generateWithAutoFallback,
  parseLiveSearchResultsHtml,
  scoreListing,
  type CompetitorEntry,
  type LiveFetchedProduct,
} from '@listlift/core';
import { getAllMarketplaceSkills, getMarketplaceSkill } from '@listlift/skills';
import {
  getSessionUser,
  mountAuthAndBillingRoutes,
  refundListingCredit,
  reserveListingCredit,
  type PlanTier,
} from './auth-billing.js';
import {
  attachDeviceCookie,
  checkBurstLimit,
  extractClientSignals,
  inspectMultiSignalQuota,
  refundMultiSignalQuota,
  reserveMultiSignalQuota,
} from './rate-limit.js';

export interface WorkerEnv {
  ASSETS?: Fetcher;
  DB?: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_ENFORCE?: string;
  DEVICE_TOKEN_SECRET?: string;
  OMNIROUTE_BASE_URL?: string;
  OMNIROUTE_API_KEY?: string;
  OMNIROUTE_VISION_MODEL?: string;
  OMNIROUTE_TEXT_MODEL?: string;
  OMNIROUTE_IMAGE_MODEL?: string;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_IMAGE_MODEL?: string;
  GROQ_API_KEY?: string;
  GEMINI_MODELS?: string;
  OPENROUTER_MODELS?: string;
  GROQ_MODELS?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  APP_ENV?: string;
}

// Freemium daily limits: enforced in production; bypassed only when APP_ENV === 'development'
const DAILY_STUDIO_LIMIT = 3;
const DAILY_STUDIO_VPN_ANON_LIMIT = 1;
const DAILY_FETCH_PRODUCT_LIMIT = 15;
const DAILY_LIVE_SIMILAR_LIMIT = 15;
const DAILY_RESEARCH_LIMIT = 10;
const DAILY_SHARE_LIMIT = 10;
const DAILY_QUICK_CALC_LIMIT = 80;
const FREE_MAX_MARKETPLACES = 2;
const DEV_UNLIMITED_QUOTA = 999_999;
const MAX_IMAGE_DATA_URL_CHARS = 450_000; // ~320 KB base64 cap (512px WebP is ~25 KB)
const MAX_SHARE_PAYLOAD_CHARS = 45_000;
const VALID_IMAGE_DATA_URL_RX = /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/;

const PAID_PLAN_DAILY_CAPS: Record<PlanTier, number> = {
  free: DAILY_STUDIO_LIMIT,
  starter: 50,
  pro: 200,
  growth: 500,
  agency: 1500,
};

/** Unlimited results are strictly gated to explicit local development mode. */
function isUnlimitedDevMode(env: WorkerEnv | undefined): boolean {
  return env?.APP_ENV === 'development';
}

/** Strict SSRF guard: only allow public HTTPS URLs (blocks localhost, private IPs, metadata endpoints). */
function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('[::1]') ||
      host.startsWith('[fc') ||
      host.startsWith('[fd') ||
      host.startsWith('[fe80')
    ) {
      return false;
    }
    // Block IPv4 loopback, private RFC1918, and link-local/cloud metadata ranges
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      const [a, b] = host.split('.').map(Number);
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b !== undefined && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// In-memory fallback store for local dev when D1 is unbound
const memoryShares = new Map<string, { id: string; slug: string; payload: unknown; expiresAt: string | null }>();

async function verifyTurnstile(
  token: string | undefined,
  secret: string | undefined,
  ip: string | undefined,
  enforce: string | undefined,
): Promise<boolean> {
  if (enforce !== 'true' || !secret) return true;
  if (!token) return false;
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as { success?: boolean };
  return Boolean(data.success);
}

const IdentifySchema = z.object({
  text: z.string().trim().max(500).optional().default(''),
  imageFilename: z.string().trim().max(200).optional().default(''),
  imageWidth: z.number().int().positive().optional(),
  imageHeight: z.number().int().positive().optional(),
});

const ResearchSchema = z.object({
  productName: z.string().trim().min(2).max(200),
  marketplace: z.string().trim().min(2).max(40),
  urls: z.array(z.string().url()).max(6).optional().default([]),
});

const FetchProductSchema = z.object({
  url: z.string().trim().url().max(600),
});

const LiveSimilarSchema = z.object({
  query: z.string().trim().min(2).max(160),
  marketplace: z.string().trim().min(2).max(40).optional().default('amazon'),
});

const BROWSER_FETCH_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

/** Follows up to 3 HTTPS redirects while enforcing the SSRF guard on EVERY hop. */
async function safeFetchPublicUrl(
  initialUrl: string,
  headers: Record<string, string> = BROWSER_FETCH_HEADERS,
  timeoutMs = 7000,
): Promise<{ res: Response; finalUrl: string } | null> {
  let current = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    if (!isSafePublicHttpsUrl(current)) return null;
    const res = await fetch(current, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return { res, finalUrl: current };
      try {
        current = new URL(loc, current).toString();
      } catch {
        return null;
      }
      continue;
    }
    return { res, finalUrl: current };
  }
  return null;
}

async function fetchLiveProductByUrl(rawUrl: string): Promise<LiveFetchedProduct> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return {
      ok: false,
      fetchStatus: 'fetch_failed',
      sourceUrl: rawUrl,
      hostname: '',
      detectedMarketplace: 'custom',
      extractionMethod: 'none',
      title: '',
      brand: '',
      currency: 'USD',
      description: '',
      bullets: [],
      tags: [],
      seoTitle: '',
      metaDescription: '',
      sku: '',
      imageCount: 0,
      warning: 'Invalid URL. Please paste a full https:// product URL.',
    };
  }

  // 1. Try Shopify public product JSON first whenever URL matches /products/<handle>
  const shopifyMatch = parsedUrl.pathname.match(/\/products\/([^/?#]+)/i);
  let pageHtml = '';
  let finalUrl = rawUrl;
  let httpStatus = 200;

  try {
    const htmlAttempt = await safeFetchPublicUrl(rawUrl, BROWSER_FETCH_HEADERS, 7000);
    if (htmlAttempt) {
      httpStatus = htmlAttempt.res.status;
      finalUrl = htmlAttempt.finalUrl;
      pageHtml = (await htmlAttempt.res.text()).slice(0, 350_000);
    }
  } catch {
    // Continue to Shopify JSON fallback if available
  }

  if (shopifyMatch?.[1]) {
    const jsonUrl = `${parsedUrl.origin}/products/${shopifyMatch[1].replace(/\.json$/i, '')}.json`;
    try {
      const jsonAttempt = await safeFetchPublicUrl(
        jsonUrl,
        { ...BROWSER_FETCH_HEADERS, Accept: 'application/json' },
        5000,
      );
      if (jsonAttempt?.res.ok) {
        const jsonData = await jsonAttempt.res.json();
        const extracted = extractShopifyProductJson(jsonData, finalUrl, pageHtml);
        if (extracted) return extracted;
      }
    } catch {
      // Not a Shopify JSON storefront; fall through to HTML parser
    }
  }

  if (!pageHtml) {
    return {
      ok: false,
      fetchStatus: 'fetch_failed',
      sourceUrl: rawUrl,
      hostname: parsedUrl.hostname,
      detectedMarketplace: 'custom',
      extractionMethod: 'none',
      title: '',
      brand: '',
      currency: /\.in$/i.test(parsedUrl.hostname) ? 'INR' : 'USD',
      description: '',
      bullets: [],
      tags: [],
      seoTitle: '',
      metaDescription: '',
      sku: '',
      imageCount: 0,
      warning: 'Could not reach this URL from the server. Check the link or paste the listing text manually below.',
    };
  }

  return extractLiveProductFromHtml(pageHtml, finalUrl, httpStatus);
}

const ShareCreateSchema = z.object({
  listing: z.record(z.unknown()),
  expiry: z.enum(['24h', '7d', 'never']).optional().default('7d'),
});

export function createApp() {
  const app = new Hono<{ Bindings: WorkerEnv }>();

  // Global security headers on all API responses
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  });

  app.get('/api/v1/health', (c) => {
    return c.json({
      ok: true,
      service: 'listlift-api',
      env: c.env?.APP_ENV ?? 'development',
      marketplaces: getAllMarketplaceSkills().length,
    });
  });

  app.get('/api/v1/usage', async (c) => {
    const devUnlimited = isUnlimitedDevMode(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);
    const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));

    if (devUnlimited) {
      return c.json({
        used: 0,
        limit: DEV_UNLIMITED_QUOTA,
        remaining: DEV_UNLIMITED_QUOTA,
        unlimited: true,
        maxMarketplaces: getAllMarketplaceSkills().length,
      });
    }

    if (sessionUser && sessionUser.plan !== 'free') {
      const planCap = PAID_PLAN_DAILY_CAPS[sessionUser.plan] ?? 200;
      const planUsage = await inspectMultiSignalQuota(c.env?.DB, signals, 'studio_paid', planCap, sessionUser.id);
      return c.json({
        used: planUsage.count,
        limit: planCap,
        remaining: planUsage.remaining,
        unlimited: true,
        plan: sessionUser.plan,
        maxMarketplaces: sessionUser.plan === 'starter' ? 4 : getAllMarketplaceSkills().length,
      });
    }

    if (sessionUser && sessionUser.creditsBalance > 0) {
      return c.json({
        used: 0,
        limit: sessionUser.creditsBalance,
        remaining: sessionUser.creditsBalance,
        unlimited: false,
        creditsMode: true,
        maxMarketplaces: getAllMarketplaceSkills().length,
      });
    }

    const current = await inspectMultiSignalQuota(
      c.env?.DB,
      signals,
      'studio',
      DAILY_STUDIO_LIMIT,
      sessionUser?.id ?? null,
      { vpnLimit: DAILY_STUDIO_VPN_ANON_LIMIT },
    );
    return c.json({
      used: current.count,
      limit: current.limit,
      remaining: current.remaining,
      unlimited: false,
      vpnRestricted: Boolean(current.vpnRestricted),
      maxMarketplaces: FREE_MAX_MARKETPLACES,
    });
  });

  mountAuthAndBillingRoutes(app);

  // Shared burst + daily anti-abuse middleware for lightweight deterministic endpoints
  for (const quickPath of [
    '/api/v1/identify',
    '/api/v1/score',
    '/api/v1/title',
    '/api/v1/description',
    '/api/v1/tags',
    '/api/v1/sku',
    '/api/v1/compare',
  ]) {
    app.use(quickPath, async (c, next) => {
      if (c.req.method !== 'POST' || isUnlimitedDevMode(c.env)) {
        return next();
      }
      const signals = await extractClientSignals(c, c.env);
      attachDeviceCookie(c, signals);
      const burst = await checkBurstLimit(c.env?.DB, signals, 'quick_calc', 25);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many requests in a minute. Please pause briefly.', limitReached: true }, 429);
      }
      const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
      const isPaid = Boolean(sessionUser && (sessionUser.plan !== 'free' || sessionUser.creditsBalance > 0));
      const daily = await reserveMultiSignalQuota(
        c.env?.DB,
        signals,
        'quick_calc',
        isPaid ? 500 : DAILY_QUICK_CALC_LIMIT,
        sessionUser?.id ?? null,
        { vpnLimit: 20 },
      );
      if (!daily.allowed) {
        return c.json({ error: 'Daily tool request limit reached on this device/network.', limitReached: true }, 429);
      }
      return next();
    });
  }

  app.get('/api/v1/skills', (c) => c.json({ skills: getAllMarketplaceSkills() }));

  app.get('/api/v1/skills/:marketplace', (c) => {
    const id = c.req.param('marketplace');
    const skill = getMarketplaceSkill(id);
    if (!skill) return c.json({ error: `Unknown marketplace "${id}".` }, 404);
    return c.json({ skill });
  });

  app.post('/api/v1/identify', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = IdentifySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }

    const hint = (parsed.data.text || parsed.data.imageFilename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')).trim();
    const confidence = hint.length >= 6 ? 0.88 : 0.52;
    return c.json({
      identified: {
        productType: hint || 'Unidentified Product',
        probableCategory: /candle|jar|decor/i.test(hint)
          ? 'Home & Living'
          : /kurta|shirt|dress|cotton|jacket/i.test(hint)
            ? 'Apparel'
            : /bottle|flask|mug|kitchen/i.test(hint)
              ? 'Kitchen & Dining'
              : 'General Merchandise',
        confidence,
        needsConfirmation: confidence < 0.7,
        followUpQuestions:
          confidence < 0.7
            ? ['What primary material is this made of?', 'What is the size or pack count?']
            : [],
      },
    });
  });

  app.post('/api/v1/fetch-product', async (c) => {
    const devUnlimited = isUnlimitedDevMode(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    if (!devUnlimited) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'fetch_product', 6);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many URL fetches in a minute. Please wait a moment.', limitReached: true }, 429);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = FetchProductSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Please paste a valid https:// product URL.' }, 400);
    }
    if (!isSafePublicHttpsUrl(parsed.data.url)) {
      return c.json({ error: 'Only public HTTPS product URLs are allowed.' }, 400);
    }

    if (!devUnlimited) {
      const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
      const isPaid = Boolean(sessionUser && (sessionUser.plan !== 'free' || sessionUser.creditsBalance > 0));
      const quota = await reserveMultiSignalQuota(
        c.env?.DB,
        signals,
        'fetch_product',
        isPaid ? 120 : DAILY_FETCH_PRODUCT_LIMIT,
        sessionUser?.id ?? null,
        { vpnLimit: 5 },
      );
      if (!quota.allowed) {
        return c.json(
          {
            error:
              quota.blockedBy === 'vpn_restricted'
                ? 'Anonymous URL fetch limit reached on this VPN/proxy. Disable VPN or sign in to continue.'
                : 'Daily live product URL fetch limit reached on this device/network. Upgrade on /pricing for higher volume.',
            limitReached: true,
          },
          429,
        );
      }
    }

    const product = await fetchLiveProductByUrl(parsed.data.url);
    const score = product.ok
      ? scoreListing({
          marketplace: product.detectedMarketplace,
          title: product.title,
          description: product.description,
          bullets: product.bullets,
          tags: product.tags,
          search_terms: '',
          seo_title: product.seoTitle,
          meta_description: product.metaDescription,
          target_keywords: product.tags.slice(0, 6),
        })
      : null;

    return c.json({ product, score });
  });

  app.post('/api/v1/live-similar', async (c) => {
    const devUnlimited = isUnlimitedDevMode(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    if (!devUnlimited) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'live_similar', 6);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many similar-product searches. Please wait a moment.', limitReached: true }, 429);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = LiveSimilarSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Enter a product query.' }, 400);
    }

    if (!devUnlimited) {
      const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
      const isPaid = Boolean(sessionUser && (sessionUser.plan !== 'free' || sessionUser.creditsBalance > 0));
      const quota = await reserveMultiSignalQuota(
        c.env?.DB,
        signals,
        'live_similar',
        isPaid ? 120 : DAILY_LIVE_SIMILAR_LIMIT,
        sessionUser?.id ?? null,
        { vpnLimit: 5 },
      );
      if (!quota.allowed) {
        return c.json({ items: [], error: 'Daily live marketplace lookup limit reached.', limitReached: true }, 429);
      }
    }

    const mpSiteMap: Record<string, string> = {
      amazon: 'site:amazon.in OR site:amazon.com',
      flipkart: 'site:flipkart.com',
      meesho: 'site:meesho.com',
      etsy: 'site:etsy.com/listing',
      ebay: 'site:ebay.com/itm',
      walmart: 'site:walmart.com/ip',
      shopee: 'site:shopee.sg OR site:shopee.com',
      shopify: 'inurl:/products/',
      custom: '',
    };
    const siteFilter = mpSiteMap[parsed.data.marketplace] ?? '';
    const searchQuery = `${parsed.data.query} ${siteFilter}`.trim();

    try {
      const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;
      const res = await fetch(ddgUrl, {
        headers: BROWSER_FETCH_HEADERS,
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        return c.json({ items: [], query: parsed.data.query, source: 'unavailable' });
      }
      const html = (await res.text()).slice(0, 220_000);
      const items = parseLiveSearchResultsHtml(html);
      return c.json({
        items,
        query: parsed.data.query,
        marketplace: parsed.data.marketplace,
        source: items.length > 0 ? 'live_web_index' : 'no_direct_results',
      });
    } catch {
      return c.json({ items: [], query: parsed.data.query, source: 'unavailable' });
    }
  });

  app.post('/api/v1/research', async (c) => {
    const devUnlimited = isUnlimitedDevMode(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    if (!devUnlimited) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'research', 4);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many research requests. Please wait a minute.', limitReached: true }, 429);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = ResearchSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }

    if (!devUnlimited) {
      const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
      const isPaid = Boolean(sessionUser && (sessionUser.plan !== 'free' || sessionUser.creditsBalance > 0));
      const usage = await reserveMultiSignalQuota(
        c.env?.DB,
        signals,
        'research',
        isPaid ? 80 : DAILY_RESEARCH_LIMIT,
        sessionUser?.id ?? null,
        { vpnLimit: 3 },
      );
      if (!usage.allowed) {
        return c.json({ error: 'Daily research limit reached on this device/network.', limitReached: true }, 429);
      }
    }

    const fetchedCompetitors: CompetitorEntry[] = [];
    const detailedProducts: LiveFetchedProduct[] = [];
    for (const url of parsed.data.urls.slice(0, 4)) {
      if (!isSafePublicHttpsUrl(url)) continue;
      try {
        const live = await fetchLiveProductByUrl(url);
        detailedProducts.push(live);
        if (live.ok && live.title) {
          fetchedCompetitors.push({
            source: live.sourceUrl,
            title: live.title,
            price: live.price,
            currency: live.currency,
            description: live.description.slice(0, 800),
          });
        }
      } catch {
        // Respect timeouts/blocks gracefully
      }
    }

    return c.json({
      productName: parsed.data.productName,
      marketplace: parsed.data.marketplace,
      extractedCount: fetchedCompetitors.length,
      competitors: fetchedCompetitors,
      detailedProducts,
    });
  });

  app.post('/api/v1/generate', async (c) => {
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    let raw: Record<string, unknown>;
    try {
      raw = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }

    const token = typeof raw.turnstileToken === 'string' ? raw.turnstileToken : undefined;
    if (!(await verifyTurnstile(token, c.env?.TURNSTILE_SECRET_KEY, signals.ip, c.env?.TURNSTILE_ENFORCE))) {
      return c.json({ error: 'Bot verification failed.' }, 403);
    }

    const devUnlimited = isUnlimitedDevMode(c.env);
    const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
    const hasPaidPlan = Boolean(sessionUser && sessionUser.plan !== 'free');
    const usesCreditPack = Boolean(sessionUser && !hasPaidPlan && sessionUser.creditsBalance > 0);
    const hasPaidAccess = hasPaidPlan || usesCreditPack;
    const isQuickTool = raw.sourceTool === 'title' || raw.sourceTool === 'description' || raw.sourceTool === 'tags';

    // Per-minute burst protection (stops scripted floods & bot abuse)
    if (!devUnlimited) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'generate', hasPaidAccess ? 20 : 6);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json(
          {
            error: 'Too many generation requests in a minute. Please wait a few seconds and try again.',
            limitReached: true,
          },
          429,
        );
      }
    }

    // Validate request payload & image BEFORE reserving any quota slot
    const parsed = StudioGenerateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }

    let imageDataUrl: string | undefined;
    if (typeof raw.imageDataUrl === 'string' && raw.imageDataUrl.length > 0) {
      if (raw.imageDataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
        return c.json({ error: 'Uploaded photo is too large. Please use an image under 300 KB.' }, 413);
      }
      if (!VALID_IMAGE_DATA_URL_RX.test(raw.imageDataUrl)) {
        return c.json({ error: 'Invalid image format. Only WebP, JPEG, or PNG photos are supported.' }, 400);
      }
      imageDataUrl = raw.imageDataUrl;
    }

    // ATOMIC QUOTA RESERVATION BEFORE RUNNING AI (closes TOCTOU parallel burst bypass,
    // Incognito/cache-clear bypass, VPN IP-switch bypass, and sourceTool bucket-hopping!)
    let reservedFreeSubjects: string[] | undefined;
    let reservedPaidSubjects: string[] | undefined;
    let reservedCreditRef: string | null = null;
    let usageSummary: { count: number; limit: number; remaining: number; unlimited?: boolean } = {
      count: 0,
      limit: DEV_UNLIMITED_QUOTA,
      remaining: DEV_UNLIMITED_QUOTA,
      unlimited: true,
    };

    if (!devUnlimited) {
      if (hasPaidPlan && sessionUser) {
        const planCap = PAID_PLAN_DAILY_CAPS[sessionUser.plan] ?? 200;
        const planQuota = await reserveMultiSignalQuota(c.env?.DB, signals, 'studio_paid', planCap, sessionUser.id);
        if (!planQuota.allowed) {
          return c.json(
            {
              error: `Daily fair-use cap (${planCap}/day) reached for your ${sessionUser.plan} plan. Resets at midnight UTC.`,
              limitReached: true,
              used: planQuota.count,
              limit: planCap,
              remaining: 0,
            },
            429,
          );
        }
        reservedPaidSubjects = planQuota.reservedSubjects;
        usageSummary = { count: planQuota.count, limit: planCap, remaining: planQuota.remaining, unlimited: true };
      } else if (usesCreditPack && sessionUser) {
        const refId = `gen_${Date.now().toString(36)}`;
        const creditRes = await reserveListingCredit(c.env, sessionUser.id, refId);
        if (!creditRes.ok) {
          return c.json(
            {
              error: 'Your credit pack balance is now 0. Top up on /pricing to keep generating across all 9 channels.',
              limitReached: true,
              used: 0,
              limit: 0,
              remaining: 0,
              upgradeUrl: '/pricing',
            },
            429,
          );
        }
        reservedCreditRef = refId;
        usageSummary = {
          count: 1,
          limit: creditRes.remaining + 1,
          remaining: creditRes.remaining,
        };
      } else {
        // Unified 'studio' daily bucket across ALL /api/v1/generate calls (no sourceTool hopping!)
        const freeQuota = await reserveMultiSignalQuota(
          c.env?.DB,
          signals,
          'studio',
          DAILY_STUDIO_LIMIT,
          sessionUser?.id ?? null,
          { vpnLimit: DAILY_STUDIO_VPN_ANON_LIMIT },
        );
        if (!freeQuota.allowed) {
          const isVpnGate = freeQuota.blockedBy === 'vpn_restricted';
          return c.json(
            {
              error: isVpnGate
                ? `VPN or proxy network detected (capped at ${DAILY_STUDIO_VPN_ANON_LIMIT} free anonymous run/day). Disable VPN or sign in with a verified email/Google to unlock your ${DAILY_STUDIO_LIMIT} free daily runs.`
                : `You've used all ${freeQuota.limit} free AI runs for today on this device/network. Upgrade to Pro or buy a ₹299 credit pack to keep generating across all 9 channels.`,
              limitReached: true,
              vpnRestricted: isVpnGate,
              blockedBy: freeQuota.blockedBy,
              used: freeQuota.count,
              limit: freeQuota.limit,
              remaining: 0,
              upgradeUrl: '/pricing',
            },
            429,
          );
        }
        reservedFreeSubjects = freeQuota.reservedSubjects;
        usageSummary = {
          count: freeQuota.count,
          limit: freeQuota.limit,
          remaining: freeQuota.remaining,
        };
      }
    }

    // Enforce plan-based max marketplaces per run in production; allow all selected channels in local dev
    const planChannelCap =
      devUnlimited ||
      sessionUser?.plan === 'pro' ||
      sessionUser?.plan === 'growth' ||
      sessionUser?.plan === 'agency' ||
      usesCreditPack
        ? parsed.data.marketplaces.length
        : sessionUser?.plan === 'starter'
          ? 4
          : FREE_MAX_MARKETPLACES;
    const maxMarkets = devUnlimited
      ? parsed.data.marketplaces.length
      : isQuickTool
        ? 1
        : planChannelCap;
    const boundedReq = {
      ...parsed.data,
      marketplaces: parsed.data.marketplaces.slice(0, maxMarkets),
    };

    try {
      const result = await generateWithAutoFallback(
        boundedReq,
        {
          omnirouteBaseUrl: c.env?.OMNIROUTE_BASE_URL,
          omnirouteApiKey: c.env?.OMNIROUTE_API_KEY,
          omnirouteVisionModels: c.env?.OMNIROUTE_VISION_MODEL,
          omnirouteTextModels: c.env?.OMNIROUTE_TEXT_MODEL,
          geminiApiKey: c.env?.GEMINI_API_KEY,
          openrouterApiKey: c.env?.OPENROUTER_API_KEY,
          groqApiKey: c.env?.GROQ_API_KEY,
          geminiModels: c.env?.GEMINI_MODELS,
          openrouterModels: c.env?.OPENROUTER_MODELS,
          groqModels: c.env?.GROQ_MODELS,
        },
        { imageDataUrl },
      );
      let creditRefundedForScore = false;
      if (
        reservedCreditRef &&
        sessionUser &&
        result.listings.length > 0 &&
        result.listings.every((l) => l.score.score < 85)
      ) {
        await refundListingCredit(
          c.env,
          sessionUser.id,
          `${reservedCreditRef}_score85`,
          'Score 85+ guarantee automatic credit refund',
        );
        usageSummary.remaining += 1;
        creditRefundedForScore = true;
      }

      return c.json({
        ...result,
        creditRefundedForScore,
        usage: {
          used: usageSummary.count,
          limit: usageSummary.limit,
          remaining: usageSummary.remaining,
          ...(usageSummary.unlimited ? { unlimited: true } : {}),
        },
      });
    } catch (err) {
      // Automatically roll back reserved quota / credit on upstream AI failure (never penalize real users for 503s!)
      if (reservedFreeSubjects) {
        await refundMultiSignalQuota(c.env?.DB, 'studio', reservedFreeSubjects);
      }
      if (reservedPaidSubjects) {
        await refundMultiSignalQuota(c.env?.DB, 'studio_paid', reservedPaidSubjects);
      }
      if (reservedCreditRef && sessionUser) {
        await refundListingCredit(c.env, sessionUser.id, reservedCreditRef);
      }

      console.error('[ListLift /api/v1/generate]', err);
      const message =
        err instanceof Error && !/(omniroute|gemini|openrouter|groq|api key)/i.test(err.message)
          ? err.message
          : 'Our listing engine is temporarily busy. Please try again in a few seconds.';
      return c.json({ error: message }, 503);
    }
  });

  app.post('/api/v1/score', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = ListingInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(scoreListing(parsed.data));
  });

  app.post('/api/v1/title', async (c) => {
    let raw: Record<string, unknown>;
    try {
      raw = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const ip = c.req.header('CF-Connecting-IP') ?? 'local';
    const token = typeof raw.turnstileToken === 'string' ? raw.turnstileToken : undefined;
    if (!(await verifyTurnstile(token, c.env?.TURNSTILE_SECRET_KEY, ip, c.env?.TURNSTILE_ENFORCE))) {
      return c.json({ error: 'Bot verification failed.' }, 403);
    }
    const parsed = TitleGenerateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(generateTitleOptions(parsed.data));
  });

  app.post('/api/v1/description', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = DescriptionGenerateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(generateDescriptionAndBullets(parsed.data));
  });

  app.post('/api/v1/tags', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = TagsGenerateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(generateTagsAndKeywords(parsed.data));
  });

  app.post('/api/v1/sku', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = SkuGenerateRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(generateSkus(parsed.data));
  });

  app.post('/api/v1/compare', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = CompetitorCompareRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }
    return c.json(compareCompetitors(parsed.data));
  });

  app.post('/api/v1/share', async (c) => {
    const devUnlimited = isUnlimitedDevMode(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    if (!devUnlimited) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'share', 5);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many share links created in a minute.', limitReached: true }, 429);
      }
      const sessionUser = await getSessionUser(c.env, c.req.header('Cookie'));
      const isPaid = Boolean(sessionUser && (sessionUser.plan !== 'free' || sessionUser.creditsBalance > 0));
      const usage = await reserveMultiSignalQuota(
        c.env?.DB,
        signals,
        'share',
        isPaid ? 100 : DAILY_SHARE_LIMIT,
        sessionUser?.id ?? null,
        { vpnLimit: 3 },
      );
      if (!usage.allowed) {
        return c.json({ error: 'Daily share link limit reached on this device/network.', limitReached: true }, 429);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const serializedLen = JSON.stringify(raw ?? {}).length;
    if (serializedLen > MAX_SHARE_PAYLOAD_CHARS) {
      return c.json({ error: 'Share payload too large.' }, 413);
    }
    const parsed = ShareCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed.', details: parsed.error.flatten() }, 400);
    }

    const slug = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const expiresAt =
      parsed.data.expiry === '24h'
        ? new Date(now + 24 * 3600 * 1000).toISOString()
        : parsed.data.expiry === '7d'
          ? new Date(now + 7 * 24 * 3600 * 1000).toISOString()
          : null;

    memoryShares.set(slug, { id: slug, slug, payload: parsed.data.listing, expiresAt });

    if (c.env?.DB) {
      try {
        await c.env.DB.prepare(
          `INSERT INTO listings (id, input_json, marketplace, output_json, score, share_slug, is_public, expires_at)
           VALUES (?, '{}', 'multi', ?, 90, ?, 1, ?)`,
        )
          .bind(slug, JSON.stringify(parsed.data.listing), slug, expiresAt)
          .run();
      } catch {
        try {
          await c.env.DB.prepare(
            `INSERT INTO listings (id, input_json, marketplace, output_json, score, share_slug, is_public)
             VALUES (?, '{}', 'multi', ?, 90, ?, 1)`,
          )
            .bind(slug, JSON.stringify(parsed.data.listing), slug)
            .run();
        } catch {
          // Fallback to memory store in local dev
        }
      }
    }

    return c.json({
      slug,
      shareUrl: `/l/#${slug}`,
      expiresAt,
      noindex: true,
    });
  });

  app.get('/api/v1/listings/:id', async (c) => {
    const id = c.req.param('id');
    const mem = memoryShares.get(id);
    if (mem) {
      if (mem.expiresAt && new Date(mem.expiresAt).getTime() <= Date.now()) {
        memoryShares.delete(id);
        return c.json({ error: 'Shared listing has expired.' }, 410);
      }
      return c.json(mem);
    }

    if (c.env?.DB) {
      try {
        let row: {
          id: string;
          share_slug: string;
          output_json: string;
          created_at: string;
          expires_at?: string | null;
        } | null = null;
        try {
          row = await c.env.DB.prepare(
            `SELECT id, share_slug, output_json, created_at, expires_at FROM listings WHERE id = ? OR share_slug = ?`,
          )
            .bind(id, id)
            .first<{
              id: string;
              share_slug: string;
              output_json: string;
              created_at: string;
              expires_at: string | null;
            }>();
        } catch {
          row = await c.env.DB.prepare(
            `SELECT id, share_slug, output_json, created_at FROM listings WHERE id = ? OR share_slug = ?`,
          )
            .bind(id, id)
            .first<{ id: string; share_slug: string; output_json: string; created_at: string }>();
        }
        if (row) {
          if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
            return c.json({ error: 'Shared listing has expired.' }, 410);
          }
          return c.json({
            id: row.id,
            slug: row.share_slug,
            payload: JSON.parse(row.output_json),
            expiresAt: row.expires_at ?? null,
            createdAt: row.created_at,
          });
        }
      } catch {
        // ignore
      }
    }
    return c.json({ error: 'Shared listing not found or expired.' }, 404);
  });

  app.post('/api/v1/contact', async (c) => {
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);
    if (!isUnlimitedDevMode(c.env)) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'contact', 4);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many messages sent. Please wait a minute and try again.', limitReached: true }, 429);
      }
    }
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const ContactSchema = z.object({
      email: z.string().trim().email('Enter a valid email address').max(160),
      topic: z.string().trim().min(1).max(60),
      notes: z.string().trim().min(3).max(2000),
    });
    const parsed = ContactSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Please fill in a valid email, topic, and message.' }, 400);
    }
    const id = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    if (c.env?.DB) {
      try {
        await c.env.DB.prepare(
          `INSERT INTO contact_submissions (id, email, topic, notes) VALUES (?, ?, ?, ?)`,
        )
          .bind(id, parsed.data.email, parsed.data.topic, parsed.data.notes)
          .run();
      } catch {
        try {
          await c.env.DB.prepare(
            `INSERT INTO events (id, name, props_json) VALUES (?, 'contact_submission', ?)`,
          )
            .bind(id, JSON.stringify(parsed.data))
            .run();
        } catch {
          // ignore
        }
      }
    }
    if (c.env?.RESEND_API_KEY?.trim()) {
      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${c.env.RESEND_API_KEY.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: c.env.EMAIL_FROM || 'ListLift <login@listlift.com>',
            to: ['support@listlift.com'],
            reply_to: parsed.data.email,
            subject: `[ListLift ${parsed.data.topic}] Support message from ${parsed.data.email}`,
            text: `From: ${parsed.data.email}\nTopic: ${parsed.data.topic}\nRef: ${id}\n\n${parsed.data.notes}`,
          }),
        });
      } catch {
        // persisted above
      }
    }
    return c.json({ ok: true, id });
  });

  app.post('/api/webhooks/payments', (c) => {
    return c.json({ error: 'Deprecated webhook endpoint. Use /api/v1/billing/webhook.' }, 410);
  });

  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.json({ error: 'Not found' }, 404);
  });

  return app;
}

const app = createApp();
export default app;
