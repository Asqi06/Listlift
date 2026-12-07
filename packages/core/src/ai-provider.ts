import { buildMultiMarketplacePromptBlock, requireMarketplaceSkill } from '@listlift/skills';
import { scoreListing } from './scorer.js';
import {
  buildOptimizationPlan,
  enforceMarketplaceListingFormat,
} from './ranking-rules.js';
import { buildGoogleMerchantData } from './google-merchant.js';
import {
  buildAbTitlePack,
  generateStudioListings,
  SUPPORTED_LANGUAGES,
  type MarketplaceListingOutput,
  type StudioGenerateRequest,
  type StudioGenerateResult,
} from './studio.js';

export type AiProviderId = 'omniroute' | 'gemini' | 'openrouter' | 'groq' | 'openai';

export interface AiModelOption {
  id: string;
  label: string;
  supportsVision?: boolean;
  supportsWebSearch?: boolean;
  /** True ONLY when this model has a verified $0 / ₹0 Free Tier */
  isFreeTier?: boolean;
}

export const PROVIDER_MODELS: Record<AiProviderId, readonly AiModelOption[]> = {
  omniroute: [
    {
      id: 'auto',
      label: 'OmniRoute Auto Gateway (Priority #1 · Multi-Provider Free Pool)',
      supportsVision: true,
      isFreeTier: true,
    },
  ],
  gemini: [
    {
      id: 'gemini-3.5-flash-lite',
      label: 'Gemini 3.5 Flash-Lite (₹0 Free Tier · Vision + Fast)',
      supportsVision: true,
      supportsWebSearch: false,
      isFreeTier: true,
    },
    {
      id: 'gemini-3.8-flash',
      label: 'Gemini 3.8 Flash (₹0 Free Tier · Best Vision Quality)',
      supportsVision: true,
      supportsWebSearch: false,
      isFreeTier: true,
    },
    {
      id: 'gemini-3.6-flash',
      label: 'Gemini 3.6 Flash (₹0 Free Tier · Vision)',
      supportsVision: true,
      supportsWebSearch: false,
      isFreeTier: true,
    },
  ],
  openrouter: [
    {
      id: 'openrouter/free',
      label: 'OpenRouter Free Auto-Router (₹0 Free · Auto Vision)',
      supportsVision: true,
      isFreeTier: true,
    },
  ],
  groq: [
    {
      id: 'openai/gpt-oss-120b',
      label: 'OpenAI GPT OSS 120B (₹0 Free Tier · Text Only)',
      supportsVision: false,
      isFreeTier: true,
    },
    {
      id: 'openai/gpt-oss-20b',
      label: 'OpenAI GPT OSS 20B (₹0 Free Tier · Fast · Text Only)',
      supportsVision: false,
      isFreeTier: true,
    },
    {
      id: 'llama-3.1-8b-instant',
      label: 'Meta Llama 3.1 8B Instant (₹0 Free Tier · Text Only)',
      supportsVision: false,
      isFreeTier: true,
    },
    {
      id: 'llama-3.3-70b-versatile',
      label: 'Meta Llama 3.3 70B Versatile (Text Only)',
      supportsVision: false,
      isFreeTier: true,
    },
  ],
  openai: [
    {
      id: 'gpt-4o-mini',
      label: 'GPT-4o mini (PAID API — blocked in Free-Only mode)',
      supportsVision: true,
      isFreeTier: false,
    },
    {
      id: 'gpt-4.1-mini',
      label: 'GPT-4.1 mini (PAID API — blocked in Free-Only mode)',
      supportsVision: true,
      isFreeTier: false,
    },
  ],
};

export function getDefaultModelForProvider(provider: AiProviderId): string {
  return PROVIDER_MODELS[provider][0]?.id ?? 'gemini-3.5-flash-lite';
}

export function isModelFreeTierSafe(provider: AiProviderId, modelId: string): boolean {
  if (provider === 'omniroute') return true;
  if (provider === 'openai') return false;
  if (provider === 'openrouter') return modelId === 'openrouter/free' || modelId.endsWith(':free');
  if (provider === 'gemini') return /flash/i.test(modelId) && !/pro-exp-paid|ultra/i.test(modelId);
  if (provider === 'groq') return true;
  return false;
}

export function isBillingOrQuotaError(message: string): boolean {
  return /\b(402|429|quota|billing|payment|credit|exceeded|resource_exhausted|insufficient_quota|rate_limit)\b/i.test(
    message,
  );
}

export function modelSupportsVision(provider: AiProviderId, modelId: string): boolean {
  if (provider === 'omniroute' || provider === 'gemini' || provider === 'openai' || provider === 'openrouter') return true;
  const known = PROVIDER_MODELS[provider].find((m) => m.id === modelId);
  if (known) return Boolean(known.supportsVision);
  return /vision|llama-4|scout|maverick/i.test(modelId);
}

export async function fetchLiveProviderModels(
  provider: AiProviderId,
  apiKey: string,
): Promise<AiModelOption[]> {
  if (provider === 'gemini') {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
    );
    if (!res.ok) throw new Error(`Gemini models check failed (${res.status})`);
    const data = (await res.json()) as {
      models?: Array<{ name: string; supportedGenerationMethods?: string[] }>;
    };
    const filtered = (data.models ?? [])
      .filter(
        (m) =>
          m.supportedGenerationMethods?.includes('generateContent') &&
          /flash/i.test(m.name) &&
          !/tts|audio|image-gen|live/i.test(m.name),
      )
      .map((m) => {
        const id = m.name.replace(/^models\//, '');
        return { id, label: `${id} (Vision · Free Tier)`, supportsVision: true, isFreeTier: true };
      });
    return filtered.length > 0 ? filtered : [...PROVIDER_MODELS.gemini];
  }
  if (provider === 'groq') {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) throw new Error(`Groq models check failed (${res.status})`);
    const data = (await res.json()) as { data?: Array<{ id: string; active?: boolean }> };
    const filtered = (data.data ?? [])
      .filter((m) => m.active !== false && !/whisper|guard|tts|playai/i.test(m.id))
      .map((m) => ({
        id: m.id,
        label: /llama-4|vision|scout|maverick/i.test(m.id) ? `${m.id} (Vision)` : m.id,
        supportsVision: /llama-4|vision|scout|maverick/i.test(m.id),
        isFreeTier: true,
      }));
    return filtered.length > 0 ? filtered : [...PROVIDER_MODELS.groq];
  }
  return [...PROVIDER_MODELS[provider]];
}

export interface AiProviderConfig {
  provider: AiProviderId;
  apiKey: string;
  model?: string;
  /** Optional OpenAI-compatible gateway base URL (used for OmniRoute, e.g. http://localhost:20128/v1) */
  baseUrl?: string;
  /** Optional request timeout in milliseconds (used to fail fast if OmniRoute is offline) */
  timeoutMs?: number;
  /** Base64 data URL (image/webp or image/jpeg) for vision inspection */
  imageDataUrl?: string;
  /** Enable paid Google Search grounding (ALWAYS disabled when strictFreeOnly is true!) */
  enableWebResearch?: boolean;
  /** Hard ₹0 / $0 billing guard — blocks paid models and paid grounding tools */
  strictFreeOnly?: boolean;
}

interface RawAiMarketplaceCopy {
  title?: string;
  alternateTitles?: string[];
  shortDescription?: string;
  longDescription?: string;
  bullets?: string[];
  tags?: string[];
  searchTerms?: string;
  seoTitle?: string;
  metaDescription?: string;
  attributes?: Array<{ key: string; value: string }>;
  primaryLever?: 'visibility' | 'conversion' | 'both';
  diagnosis?: string;
  keywordTiers?: {
    primary?: string[];
    secondary?: string[];
    longTail?: string[];
  };
  googleMerchant?: {
    structured_title?: { digital_source_type?: string; content?: string };
    structured_description?: { digital_source_type?: string; content?: string };
    product_highlight?: string[];
    product_detail?: Array<{ section_name?: string; attribute_name?: string; attribute_value?: string }>;
    google_product_category?: string;
    product_type?: string;
    brand?: string;
    gtin?: string;
    mpn?: string;
    identifier_exists?: boolean;
    color?: string;
    material?: string;
    gender?: string;
    age_group?: string;
    condition?: string;
    size?: string;
    size_type?: string;
    size_system?: string;
    item_group_id?: string;
  };
}

export interface SimilarProductInsight {
  title: string;
  marketplace: string;
  price?: string;
  takeaways: string[];
}

interface RawAiRoot {
  imageAnalysis?: string;
  imageTextMismatch?: string | null;
  competitorPriceBand?: { min?: number; median?: number; max?: number; currency?: string };
  keywordGaps?: string[];
  similarProducts?: SimilarProductInsight[];
  listings?: Record<string, RawAiMarketplaceCopy | undefined>;
}

/**
 * Marketplace-native, single-call batched prompt powered by @listlift/skills
 * and the Marketplace Listing Optimizer (Relevance + Conversion) framework:
 * 1. Inspects image FIRST as ground truth and catches text mismatches.
 * 2. Applies each marketplace's exact algorithm rules, title formula, mobile fold,
 *    keyword tier placement (Primary -> Title, Secondary -> Bullets/Attributes,
 *    Long-tail -> Backend/Tags with ZERO wasteful repeats), bullet format,
 *    description structure, and anti-patterns.
 * 3. Produces clean, claim-safe, human-written copy designed to rank and convert.
 */
function buildBatchedPrompt(
  req: StudioGenerateRequest,
  hasImage: boolean,
  _hasWebSearch: boolean,
): string {
  const rulesBlock = buildMultiMarketplacePromptBlock(req.marketplaces);

  const facts: string[] = [];
  if (req.productName && req.productName !== 'Uploaded Product') {
    facts.push(`User text: ${req.productName}`);
  }
  if (req.brand) facts.push(`Brand (REQUIRED — preserve verbatim): ${req.brand}`);
  if (req.category && req.category !== 'General') facts.push(`Category: ${req.category}`);
  if (req.color) facts.push(`Color / Finish: ${req.color}`);
  if (req.material) facts.push(`Material: ${req.material}`);
  if (req.sizeOrQuantity) facts.push(`Size/Qty: ${req.sizeOrQuantity}`);
  if (req.countryOfOrigin) facts.push(`Country of Origin: ${req.countryOfOrigin}`);
  if (req.condition) facts.push(`Condition: ${req.condition}`);
  if (req.modelOrMpn) facts.push(`Model/MPN: ${req.modelOrMpn}`);
  if (req.gtin) facts.push(`GTIN: ${req.gtin}`);
  if (req.gender) facts.push(`Gender: ${req.gender}`);
  if (req.ageGroup) facts.push(`Age Group: ${req.ageGroup}`);
  if (req.sizeType) facts.push(`Size Type: ${req.sizeType}`);
  if (req.sizeSystem) facts.push(`Size System: ${req.sizeSystem}`);
  if (req.itemGroupId) facts.push(`item_group_id: ${req.itemGroupId}`);
  if (req.audienceOrUseCase) facts.push(`Use: ${req.audienceOrUseCase}`);
  if ((req.hardFacts?.length ?? 0) > 0) facts.push(`Locked facts: ${req.hardFacts.join('; ')}`);
  if ((req.keywords?.length ?? 0) > 0) facts.push(`Keywords: ${req.keywords.join(', ')}`);

  const hasCustom = req.marketplaces.includes('custom');
  const customJsonShape = hasCustom
    ? `,"googleMerchant":{"structured_title":{"digital_source_type":"trained_algorithmic_media","content":""},"structured_description":{"digital_source_type":"trained_algorithmic_media","content":""},"product_highlight":[""],"product_detail":[{"section_name":"Specifications","attribute_name":"","attribute_value":""}],"google_product_category":"","product_type":"","brand":"","gtin":"","mpn":"","identifier_exists":false,"color":"","material":"","gender":"Female|Male|Unisex","age_group":"Adult|Kids|Toddler|Infant","condition":"new","size":"","size_type":"regular","size_system":"US|UK|EU|IN","item_group_id":""}`
    : '';
  const customGmcInstructions = hasCustom
    ? [
        ``,
        `GOOGLE MERCHANT CENTER SPECIALIST SPEC (MANDATORY FOR listings.custom):`,
        `- 1. Product Title (title / structured_title): Formula [Brand] + [Gender/Age Group] + [Product Type/Design Name] + [Primary Material/Finish] + [Key Attribute/Color/Size]. Max 150 chars; front-load crucial search keywords in the first 70 chars for mobile screens. NEVER use ALL CAPS, promotional claims ("Free Shipping", "Best Price"), store links, or decorative symbols. Set structured_title.digital_source_type="trained_algorithmic_media".`,
        `- 2. Product Description (longDescription / structured_description): 500 to 1,000 characters recommended (max 5,000). Begin with a clear 2-sentence summary describing what the item is and who it is for, followed by explicit labeled sections for Build Material, Fit, Dimensions, Styling Tips, and Care Instructions. Set structured_description.digital_source_type="trained_algorithmic_media".`,
        `- 3. Highlights & Technical Details: Put 4 to 6 concise bullet points (<150 chars each) in both bullets and googleMerchant.product_highlight focusing on unique selling features, durability, and key materials. Populate googleMerchant.product_detail as [{"section_name":"Specifications","attribute_name":"...","attribute_value":"..."}].`,
        `- 4. Categorization & IDs: Set google_product_category (Google taxonomy path at least 2 to 3 levels deep), product_type (website breadcrumb hierarchy like "Apparel > Women > Jewelry > Rings"), brand, gtin (UPC/EAN/ISBN if supplied, else ""), mpn, and identifier_exists (false when GTIN is unavailable for custom/handmade items, true otherwise).`,
        `- 5. Variant & Apparel Attributes: Populate exact values for color, material, gender (Female/Male/Unisex), age_group (Adult/Kids/Toddler/Infant), condition ("new"), size, size_type (regular/petite/plus/etc.), size_system (US/UK/EU/IN), and item_group_id linking variants of the same parent product.`,
      ]
    : [];

  return [
    `Return ONLY valid JSON (no markdown, no prose) with this exact structure:`,
    `{"imageAnalysis":"1-sentence visual description of the product in the image","imageTextMismatch":"string or null if user text matches image","competitorPriceBand":{"min":0,"median":0,"max":0,"currency":"USD"},"keywordGaps":["term1","term2"],"similarProducts":[{"title":"Comparable top-selling product title","marketplace":"${req.marketplaces[0] ?? 'amazon'}","price":"$19.99","takeaways":["keyword or angle borrowed","formatting pattern"]}],"listings":{"<marketplace>":{"title":"","alternateTitles":["",""],"shortDescription":"","longDescription":"","bullets":[""],"tags":[""],"searchTerms":"","seoTitle":"","metaDescription":"","attributes":[{"key":"","value":""}],"primaryLever":"visibility|conversion|both","diagnosis":"1-sentence visibility vs conversion priority for this channel","keywordTiers":{"primary":["",""],"secondary":["",""],"longTail":["",""]}${customJsonShape}}}}`,
    ``,
    `CORE MARKETPLACE RANKING & CONVERSION RULES (APPLY TO EVERY CHANNEL):`,
    hasImage
      ? `1. IMAGE IS PRIMARY SOURCE OF TRUTH. Inspect the attached photo first (exact product type, color, visible finish/material, pattern, shape, style).`
      : `1. Base all facts strictly on the user input. Infer category, buyer, and search terms cleanly without inventing certifications, purity stamps (24K/925), medical claims, or fake metrics.`,
    hasImage
      ? `2. COMPARE user text against the image. If user text names a DIFFERENT product than what is in the image, set "imageTextMismatch" explaining the conflict and generate ALL listing fields based on the IMAGE, NOT the conflicting text.`
      : `2. Set "imageTextMismatch": null.`,
    `3. RANKING = RELEVANCE + CONVERSION. Write each marketplace NATIVELY using its exact specification below — NEVER copy-paste the same title, bullet length, or tone across different marketplaces (e.g. eBay must be <=80c factual specs, Walmart <=75c title & <=80c bullets, Amazon <=150c Title Case + 5 benefit-led bullets + comma-free <=250B backend with ZERO title-word repeats, Etsy front-loaded buyer phrase + 13 distinct multi-word tags <=20c + rich first 160c description, Flipkart/Meesho simple Indian shopper language + pack/material/care clarity, Shopify clean <=70c H1 + <=60c SEO Title + <=155c Meta Desc, Custom Website full Google Merchant Center optimization).`,
    `4. KEYWORD PLACEMENT ARCHITECTURE (ZERO WASTE):`,
    `   - Primary keywords -> Front-load inside each marketplace's mobile-fold character window in natural readable order (NEVER unreadable keyword soup).`,
    `   - Secondary keywords -> Weave naturally into benefit-led bullets and structured filter attributes.`,
    `   - Long-tail / synonyms / occasions / regional terms -> Place in Backend Search Terms or Tags. On Amazon/Flipkart, NEVER repeat words already used in the Title inside Backend Search Terms.`,
    `5. BENEFIT-LED COPY, HUMAN TOP-SELLER VOICE (ZERO AI SLOP):`,
    `   - Bullets MUST lead with a tangible buyer benefit backed by concrete physical proof/spec — NEVER a dry spec dump.`,
    `   - NEVER use em dashes (—) or double hyphens (--). Use commas, periods, or colons.`,
    `   - STRICTLY BAN AI buzzwords: "elevate", "seamless", "timeless elegance", "crafted with precision", "unparalleled", "game-changer", "must-have", "effortlessly", "sleek design", "upgrade your", "delve", "boasts", "stunning", "ultimate", "revolutionary", "cutting-edge", "unlock", "empower".`,
    `   - NEVER use "It's not just X, it's Y", ALL CAPS shouting, promotional symbols (!, *, ~), or marketplace-banned phrases.`,
    `6. ATTRIBUTES & KEYWORD GAPS: Populate high-intent "keywordGaps" buyers search on ${req.marketplaces.join('/')}. Fill ALL Required Filter Attributes for each marketplace inside "attributes" using the user's supplied Brand, Color, Material, Size/Qty, Country of Origin, Condition, and Model/MPN verbatim (never overwrite them). Leave "similarProducts": [] unless real live web search results were provided — NEVER fabricate fake competitor listings or fake prices.`,
    `7. COMPLETE EVERY FIELD strictly inside every character/byte limit (title, 2 distinct alternateTitles, shortDescription, longDescription <=140 words for marketplaces or 500-1000c structured layout for Custom Website, exact bullet count, exact tag count, deduplicated searchTerms, seoTitle<=60c, metaDescription<=155c, attributes, primaryLever, diagnosis, keywordTiers).`,
    ...customGmcInstructions,
    ``,
    `Tone: ${req.tone} | Target Output Language: ${SUPPORTED_LANGUAGES.find((l) => l.code === req.language)?.label ?? req.language} (write all copy naturally for local marketplace shoppers in this language)`,
    ``,
    `PER-MARKETPLACE RANKING SPECIFICATIONS (OBEY EVERY LIMIT & FORMULA STRICTLY):`,
    rulesBlock,
    ``,
    facts.length > 0 ? `USER INPUT:\n${facts.join('\n')}` : `USER INPUT: None — identify everything directly from the attached product photo.`,
  ].join('\n');
}

function extractJsonRoot(rawText: string): RawAiRoot {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = fenced ?? trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI response did not contain valid JSON.');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as RawAiRoot;
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m?.[1] || !m?.[2]) return null;
  return { mimeType: m[1], base64: m[2] };
}

interface ProviderCallOutput {
  text: string;
  webSources: Array<{ title: string; url: string }>;
  searchQueries: string[];
}

async function callProviderBatched(
  prompt: string,
  config: AiProviderConfig,
  marketplaceCount: number,
): Promise<ProviderCallOutput> {
  const modelId = config.model || getDefaultModelForProvider(config.provider);
  const strictFree = config.strictFreeOnly !== false;

  // HARD ₹0 / $0 BILLING GUARD: refuse paid models & paid Google Search grounding in Free-Only mode
  if (strictFree && !isModelFreeTierSafe(config.provider, modelId)) {
    throw new Error(
      `FREE_GUARD_BLOCKED: Model "${modelId}" on "${config.provider}" is a paid API model. Blocked to guarantee ₹0 spend.`,
    );
  }

  const maxTokens = Math.min(4096, Math.max(1500, marketplaceCount * 1050));
  const img = config.imageDataUrl ? parseDataUrl(config.imageDataUrl) : null;
  // Google Search Grounding is NOT available on Gemini Free Tier ($14/1k on paid tier) — ALWAYS OFF in strictFree mode!
  const useWebSearch = !strictFree && config.provider === 'gemini' && config.enableWebResearch === true;

  if (config.provider === 'gemini') {
    const model = config.model || getDefaultModelForProvider('gemini');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
    const parts: Array<Record<string, unknown>> = [];
    if (img) {
      parts.push({ inline_data: { mime_type: img.mimeType, data: img.base64 } });
    }
    parts.push({ text: prompt });

    const body: Record<string, unknown> = {
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: maxTokens,
        ...(useWebSearch ? {} : { responseMimeType: 'application/json' }),
      },
      ...(useWebSearch ? { tools: [{ google_search: {} }] } : {}),
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
        groundingMetadata?: {
          webSearchQueries?: string[];
          groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        };
      }>;
    };
    const cand = data.candidates?.[0];
    const text = cand?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) throw new Error('Gemini returned an empty response.');

    const webSources = (cand?.groundingMetadata?.groundingChunks ?? [])
      .map((c) => c.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .map((w) => ({ title: w.title || w.uri, url: w.uri }));
    const searchQueries = cand?.groundingMetadata?.webSearchQueries ?? [];

    return { text, webSources, searchQueries };
  }

  const endpoint =
    config.provider === 'omniroute'
      ? `${(config.baseUrl || 'http://localhost:20128/v1').replace(/\/+$/, '')}/chat/completions`
      : config.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : config.provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
  const model = config.model || getDefaultModelForProvider(config.provider);
  const canSeeImage = modelSupportsVision(config.provider, model);

  // OpenRouter & OmniRoute recommend placing text part BEFORE image_url part
  const userContent =
    canSeeImage && config.imageDataUrl
      ? [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: config.imageDataUrl,
              ...(config.provider === 'openai' ? { detail: 'low' } : {}),
            },
          },
        ]
      : prompt;

  const extraHeaders: Record<string, string> =
    config.provider === 'openrouter'
      ? { 'HTTP-Referer': 'https://listlift.com', 'X-Title': 'ListLift' }
      : {};

  const authHeaders: Record<string, string> = config.apiKey
    ? { Authorization: `Bearer ${config.apiKey}` }
    : {};

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...extraHeaders,
    },
    ...(config.timeoutMs ? { signal: AbortSignal.timeout(config.timeoutMs) } : {}),
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(config.provider === 'omniroute' || config.provider === 'openrouter'
        ? { reasoning_effort: 'low' }
        : { response_format: { type: 'json_object' } }),
      messages: [
        { role: 'system', content: 'Return strict compact JSON only. Be concise.' },
        { role: 'user', content: userContent },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${config.provider} API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  const rawBody = await res.text();
  let text = '';

  if (rawBody.trimStart().startsWith('data:')) {
    // Some gateways (e.g. OmniRoute combos) return SSE streams even when stream:false
    for (const line of rawBody.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const chunk = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
        };
        const piece = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.message?.content ?? '';
        if (piece) text += piece;
      } catch {
        // ignore non-JSON SSE control frames
      }
    }
  } else {
    const data = JSON.parse(rawBody) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    text = data.choices?.[0]?.message?.content ?? '';
  }

  if (!text) throw new Error(`${config.provider} returned an empty response.`);
  return { text, webSources: [], searchQueries: [] };
}

export interface LiveStudioGenerateResult extends StudioGenerateResult {
  engine: string;
  imageAnalysis?: string;
  imageTextMismatch?: string | null;
  similarProducts?: SimilarProductInsight[];
  liveWebResearchUsed: boolean;
}

export interface ServerAiKeys {
  /** Priority #1: OmniRoute self-hosted/local AI gateway (e.g. http://localhost:20128/v1 or https://your-omniroute-vps/v1) */
  omnirouteBaseUrl?: string;
  omnirouteApiKey?: string;
  omnirouteVisionModels?: string[] | string;
  omnirouteTextModels?: string[] | string;
  /** Direct fallback free-tier API keys */
  geminiApiKey?: string;
  openrouterApiKey?: string;
  groqApiKey?: string;
  /** Optional comma-separated or array overrides from .env (GEMINI_MODELS, OPENROUTER_MODELS, GROQ_MODELS) */
  geminiModels?: string[] | string;
  openrouterModels?: string[] | string;
  groqModels?: string[] | string;
}

function parseModelList(input: string[] | string | undefined, defaults: string[]): string[] {
  if (!input) return defaults;
  const list = (Array.isArray(input) ? input : input.split(','))
    .map((m) => m.trim())
    .filter(Boolean);
  return list.length > 0 ? list : defaults;
}

function isUsableKey(key: string | undefined): key is string {
  if (!key) return false;
  const k = key.trim();
  if (!k) return false;
  if (/^(your_|paste_|replace_|xxx|changeme|local-)/i.test(k)) return false;
  return true;
}

// Per-UTC-day circuit breaker: if a provider+model hits 429/402/quota, cut it immediately for the rest of the day
const exhaustedToday = new Map<string, string>();
// Short 2-minute cooldown when OmniRoute is unreachable/offline so fallback is instant and auto-recovers
let omnirouteOfflineUntil = 0;

function isCircuitOpen(key: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return exhaustedToday.get(key) === today;
}

function tripCircuit(key: string): void {
  const today = new Date().toISOString().slice(0, 10);
  exhaustedToday.set(key, today);
}

/**
 * Automatic multi-provider ₹0 Free-Tier router with instant circuit-breaker failover:
 * - Priority #1 (when OMNIROUTE_BASE_URL is set): OmniRoute Gateway (works 24/7 on VPS or locally)
 * - Automatic Fallback (if OmniRoute is offline/rate-limited):
 *   - Image attached (Vision-first): Gemini Flash -> OpenRouter Free Vision
 *   - Text-only: Groq -> Gemini Flash -> OpenRouter Free
 * Never uses paid models or paid tools (strictFreeOnly = true).
 */
export async function generateWithAutoFallback(
  req: StudioGenerateRequest,
  keys: ServerAiKeys,
  options?: { imageDataUrl?: string },
): Promise<LiveStudioGenerateResult> {
  const hasImage = Boolean(options?.imageDataUrl);
  const chain: Array<{
    provider: AiProviderId;
    apiKey: string;
    model: string;
    baseUrl?: string;
    timeoutMs?: number;
  }> = [];

  const omnirouteUrl = keys.omnirouteBaseUrl?.trim();
  if (omnirouteUrl && /^https?:\/\//i.test(omnirouteUrl)) {
    const omniModels = hasImage
      ? parseModelList(keys.omnirouteVisionModels, ['auto/best-vision', 'auto'])
      : parseModelList(keys.omnirouteTextModels, ['auto/best-fast', 'auto']);
    if (hasImage && !omniModels.includes('auto/best-vision')) {
      omniModels.push('auto/best-vision');
    }
    for (const model of omniModels) {
      chain.push({
        provider: 'omniroute',
        apiKey: isUsableKey(keys.omnirouteApiKey) ? keys.omnirouteApiKey.trim() : '',
        model,
        baseUrl: omnirouteUrl,
        timeoutMs: hasImage ? 30000 : 20000,
      });
    }
  }

  const geminiVisionModels = parseModelList(keys.geminiModels, [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
  ]);
  const geminiTextModels = parseModelList(keys.geminiModels, [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
  ]);
  const openrouterModels = parseModelList(keys.openrouterModels, [
    'google/gemma-4-31b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'openrouter/free',
  ]);
  const groqModels = parseModelList(keys.groqModels, ['openai/gpt-oss-120b', 'llama-3.1-8b-instant']);

  if (hasImage) {
    // Vision-capable ₹0 Free-Tier chain
    if (isUsableKey(keys.geminiApiKey)) {
      for (const model of geminiVisionModels) {
        chain.push({ provider: 'gemini', apiKey: keys.geminiApiKey.trim(), model });
      }
    }
    if (isUsableKey(keys.openrouterApiKey)) {
      for (const model of openrouterModels) {
        chain.push({ provider: 'openrouter', apiKey: keys.openrouterApiKey.trim(), model });
      }
    }
  } else {
    // Text-only ₹0 Free-Tier chain: Groq first (fast & separate quota), then Gemini, then OpenRouter
    if (isUsableKey(keys.groqApiKey)) {
      for (const model of groqModels) {
        chain.push({ provider: 'groq', apiKey: keys.groqApiKey.trim(), model });
      }
    }
    if (isUsableKey(keys.geminiApiKey)) {
      for (const model of geminiTextModels) {
        chain.push({ provider: 'gemini', apiKey: keys.geminiApiKey.trim(), model });
      }
    }
    if (isUsableKey(keys.openrouterApiKey)) {
      for (const model of openrouterModels) {
        chain.push({ provider: 'openrouter', apiKey: keys.openrouterApiKey.trim(), model });
      }
    }
  }

  const errors: string[] = [];
  const invalidProvidersThisRun = new Set<AiProviderId>();

  for (const step of chain) {
    const circuitKey = `${step.provider}:${step.model}`;
    if (invalidProvidersThisRun.has(step.provider)) {
      continue;
    }
    if (step.provider === 'omniroute' && Date.now() < omnirouteOfflineUntil) {
      errors.push(`${circuitKey} skipped (OmniRoute offline cooldown — falling back directly)`);
      continue;
    }
    if (isCircuitOpen(circuitKey)) {
      errors.push(`${circuitKey} skipped (daily free quota circuit-broken)`);
      continue;
    }

    try {
      return await generateStudioListingsWithAi(req, {
        provider: step.provider,
        apiKey: step.apiKey,
        model: step.model,
        baseUrl: step.baseUrl,
        timeoutMs: step.timeoutMs,
        imageDataUrl: options?.imageDataUrl,
        enableWebResearch: false,
        strictFreeOnly: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${circuitKey}: ${msg}`);
      if (step.provider === 'omniroute') {
        // Only trigger offline cooldown on connection refusal/unreachable (not slow model timeout)
        if (/fetch failed|ECONNREFUSED|ENOTFOUND|EHOSTUNREACH/i.test(msg)) {
          omnirouteOfflineUntil = Date.now() + 2 * 60 * 1000;
        }
      } else {
        if (/API key not valid|INVALID_ARGUMENT|\b401\b/i.test(msg)) {
          invalidProvidersThisRun.add(step.provider);
          tripCircuit(circuitKey);
        } else if (isBillingOrQuotaError(msg) || /\b404\b/.test(msg)) {
          tripCircuit(circuitKey);
        }
      }
    }
  }

  if (errors.length > 0) {
    // Log detailed upstream diagnostics strictly on the server — NEVER expose provider/model names to users
    console.error('[ListLift AI Router]', errors.join(' | '));
  }

  if (hasImage && (!req.productName || req.productName === 'Uploaded Product')) {
    throw new Error(
      'Our photo vision engine is temporarily busy. Please try again in a few seconds, or type a short product line in the box above.',
    );
  }

  // Graceful deterministic fallback ONLY when user supplied text
  const baseline = generateStudioListings(req);
  return {
    ...baseline,
    engine: 'ListLift Rules Engine',
    liveWebResearchUsed: false,
  };
}

export async function generateStudioListingsWithAi(
  req: StudioGenerateRequest,
  config: AiProviderConfig,
): Promise<LiveStudioGenerateResult> {
  const baseline = generateStudioListings(req);
  const model = config.model || getDefaultModelForProvider(config.provider);
  const strictFree = config.strictFreeOnly !== false;
  const hasImage = Boolean(config.imageDataUrl && modelSupportsVision(config.provider, model));
  const hasWebSearch = !strictFree && config.provider === 'gemini' && config.enableWebResearch === true;

  const prompt = buildBatchedPrompt(req, hasImage, hasWebSearch);
  const callOut = await callProviderBatched(prompt, config, req.marketplaces.length);
  const root = extractJsonRoot(callOut.text);
  const mapObj = (root.listings ?? {}) as Record<string, RawAiMarketplaceCopy | undefined>;

  const enrichedListings: MarketplaceListingOutput[] = baseline.listings.map((baseItem) => {
    const mpId = baseItem.marketplace as StudioGenerateRequest['marketplaces'][number];
    const skill = requireMarketplaceSkill(mpId);
    const ai = mapObj[baseItem.marketplace] ?? {};

    const enforced = enforceMarketplaceListingFormat(
      {
        title: String(ai.title || baseItem.title),
        alternateTitles: Array.isArray(ai.alternateTitles)
          ? ai.alternateTitles.map((s) => String(s).trim()).filter(Boolean)
          : baseItem.alternateTitles,
        shortDescription: String(ai.shortDescription || baseItem.shortDescription),
        longDescription: String(ai.longDescription || baseItem.longDescription),
        bullets: Array.isArray(ai.bullets)
          ? ai.bullets.map((s) => String(s).trim()).filter(Boolean)
          : baseItem.bullets,
        tags: Array.isArray(ai.tags)
          ? ai.tags.map((s) => String(s).trim()).filter(Boolean)
          : baseItem.tags,
        searchTerms: String(ai.searchTerms || baseItem.searchTerms),
        seoTitle: String(ai.seoTitle || baseItem.seoMeta.seoTitle),
        metaDescription: String(ai.metaDescription || baseItem.seoMeta.metaDescription),
      },
      {
        title: baseItem.title,
        alternateTitles: baseItem.alternateTitles,
        shortDescription: baseItem.shortDescription,
        longDescription: baseItem.longDescription,
        bullets: baseItem.bullets,
        tags: baseItem.tags,
        searchTerms: baseItem.searchTerms,
        seoTitle: baseItem.seoMeta.seoTitle,
        metaDescription: baseItem.seoMeta.metaDescription,
      },
      skill,
    );

    const {
      title,
      alternateTitles,
      shortDescription,
      longDescription,
      bullets,
      tags,
      searchTerms,
      seoTitle,
      metaDescription,
    } = enforced;

    const userAttrs = baseItem.attributes;
    const aiAttrs =
      Array.isArray(ai.attributes) && ai.attributes.length > 0
        ? ai.attributes
            .filter((a) => a?.key && a?.value)
            .map((a) => ({
              key: String(a.key).trim(),
              value: String(a.value).trim(),
              source: 'inferred' as const,
            }))
        : [];
    // Always preserve user-supplied required fields (Brand, Color, Material, Country of Origin, Condition, MPN) over inferred AI guesses
    const userKeys = new Set(userAttrs.map((a) => a.key.toLowerCase()));
    const attributes = [
      ...userAttrs,
      ...aiAttrs.filter((a) => !userKeys.has(a.key.toLowerCase())),
    ];

    const googleMerchant =
      mpId === 'custom'
        ? buildGoogleMerchantData({
            productName: req.productName,
            brand: req.brand,
            category: req.category,
            material: req.material,
            sizeOrQuantity: req.sizeOrQuantity,
            color: req.color,
            condition: req.condition,
            modelOrMpn: req.modelOrMpn,
            audienceOrUseCase: req.audienceOrUseCase,
            sku: baseItem.sku,
            gtin: req.gtin,
            gender: req.gender,
            ageGroup: req.ageGroup,
            sizeType: req.sizeType,
            sizeSystem: req.sizeSystem,
            itemGroupId: req.itemGroupId,
            title,
            description: longDescription,
            highlights: bullets,
            aiOverride: ai.googleMerchant,
          })
        : undefined;

    const finalTitle = googleMerchant ? googleMerchant.title : title;
    const finalLongDesc = googleMerchant ? googleMerchant.description : longDescription;
    const finalBullets = googleMerchant ? googleMerchant.product_highlight : bullets;

    const gmcAttrMap: Array<{ key: string; value: string; source: 'user_input' | 'inferred' }> = googleMerchant
      ? [
          { key: 'Google Product Category', value: googleMerchant.google_product_category, source: 'inferred' },
          { key: 'Product Type', value: googleMerchant.product_type, source: 'inferred' },
          { key: 'Brand', value: googleMerchant.brand, source: req.brand ? 'user_input' : 'inferred' },
          { key: 'GTIN', value: googleMerchant.gtin || 'Not provided', source: req.gtin ? 'user_input' : 'inferred' },
          { key: 'MPN', value: googleMerchant.mpn, source: req.modelOrMpn ? 'user_input' : 'inferred' },
          { key: 'identifier_exists', value: String(googleMerchant.identifier_exists), source: 'inferred' },
          { key: 'Color', value: googleMerchant.color, source: req.color ? 'user_input' : 'inferred' },
          { key: 'Material', value: googleMerchant.material, source: req.material ? 'user_input' : 'inferred' },
          { key: 'Gender', value: googleMerchant.gender, source: req.gender ? 'user_input' : 'inferred' },
          { key: 'Age Group', value: googleMerchant.age_group, source: req.ageGroup ? 'user_input' : 'inferred' },
          { key: 'Condition', value: googleMerchant.condition, source: 'inferred' },
          { key: 'Size', value: googleMerchant.size, source: req.sizeOrQuantity ? 'user_input' : 'inferred' },
          { key: 'Size Type', value: googleMerchant.size_type, source: req.sizeType ? 'user_input' : 'inferred' },
          { key: 'Size System', value: googleMerchant.size_system, source: req.sizeSystem ? 'user_input' : 'inferred' },
          { key: 'item_group_id', value: googleMerchant.item_group_id, source: req.itemGroupId ? 'user_input' : 'inferred' },
          { key: 'digital_source_type', value: googleMerchant.structured_title.digital_source_type, source: 'inferred' },
        ]
      : [];
    const gmcKeys = new Set(gmcAttrMap.map((a) => a.key.toLowerCase()));
    const finalAttributes = googleMerchant
      ? [...gmcAttrMap, ...attributes.filter((a) => !gmcKeys.has(a.key.toLowerCase()))]
      : attributes;

    const score = scoreListing({
      marketplace: mpId,
      title: finalTitle,
      description: finalLongDesc,
      bullets: finalBullets,
      tags,
      search_terms: searchTerms,
      seo_title: seoTitle,
      meta_description: metaDescription,
      target_keywords: req.keywords,
    });

    const optimizationPlan = buildOptimizationPlan(
      skill,
      {
        title: finalTitle,
        description: finalLongDesc,
        bullets: finalBullets,
        tags,
        searchTerms,
        seoTitle,
        metaDescription,
      },
      req.keywords,
      {
        primaryLever:
          ai.primaryLever === 'visibility' || ai.primaryLever === 'conversion' || ai.primaryLever === 'both'
            ? ai.primaryLever
            : undefined,
        diagnosis: typeof ai.diagnosis === 'string' ? ai.diagnosis : undefined,
        keywordTiers: ai.keywordTiers,
      },
    );

    const gmcBlock = googleMerchant
      ? [
          '',
          '=== GOOGLE MERCHANT CENTER FEED ===',
          `structured_title (digital_source_type: ${googleMerchant.structured_title.digital_source_type}): ${googleMerchant.structured_title.content}`,
          `structured_description (digital_source_type: ${googleMerchant.structured_description.digital_source_type}): ${googleMerchant.structured_description.content}`,
          `google_product_category: ${googleMerchant.google_product_category}`,
          `product_type: ${googleMerchant.product_type}`,
          `brand: ${googleMerchant.brand} | gtin: ${googleMerchant.gtin || '(none)'} | mpn: ${googleMerchant.mpn} | identifier_exists: ${googleMerchant.identifier_exists}`,
          `color: ${googleMerchant.color} | material: ${googleMerchant.material} | gender: ${googleMerchant.gender} | age_group: ${googleMerchant.age_group} | condition: ${googleMerchant.condition}`,
          `size: ${googleMerchant.size} | size_type: ${googleMerchant.size_type} | size_system: ${googleMerchant.size_system} | item_group_id: ${googleMerchant.item_group_id}`,
          `product_detail:\n${googleMerchant.product_detail.map((d) => `- [${d.section_name}] ${d.attribute_name}: ${d.attribute_value}`).join('\n')}`,
        ]
      : [];

    const formattedCopyAll = [
      `=== ${baseItem.marketplaceName.toUpperCase()} LISTING (SKU: ${baseItem.sku}) ===`,
      `TITLE:\n${finalTitle}`,
      '',
      `SHORT DESCRIPTION:\n${shortDescription}`,
      '',
      `BULLETS:\n${finalBullets.map((b) => `- ${b}`).join('\n')}`,
      '',
      `DESCRIPTION:\n${finalLongDesc}`,
      '',
      `TAGS:\n${tags.join(', ')}`,
      ...(searchTerms ? ['', `BACKEND SEARCH TERMS:\n${searchTerms}`] : []),
      '',
      `SEO TITLE: ${seoTitle}`,
      `SEO META: ${metaDescription}`,
      ...gmcBlock,
    ].join('\n');

    const skillMax = skill.fields.title.max ?? 200;
    return {
      ...baseItem,
      title: finalTitle,
      alternateTitles,
      abTitles: buildAbTitlePack([finalTitle, ...alternateTitles], skillMax),
      shortDescription,
      longDescription: finalLongDesc,
      bullets: finalBullets,
      tags,
      searchTerms,
      categorySuggestion: googleMerchant ? googleMerchant.product_type : baseItem.categorySuggestion,
      attributes: finalAttributes,
      seoMeta: { seoTitle, metaDescription },
      score,
      optimizationPlan,
      googleMerchant,
      formattedCopyAll,
    };
  });

  // Replace synthetic evidence with REAL live web research whenever Gemini grounding returns sources
  const liveWebResearchUsed = callOut.webSources.length > 0;
  const aiBand = root.competitorPriceBand;
  const priceBand =
    aiBand && Number(aiBand.median) > 0
      ? {
          min: Number(aiBand.min || aiBand.median),
          median: Number(aiBand.median),
          max: Number(aiBand.max || aiBand.median),
          currency: aiBand.currency || 'USD',
          sampleSize: Math.max(callOut.webSources.length, 3),
        }
      : baseline.evidence.priceBand;

  const evidence = {
    ...baseline.evidence,
    queriesPlanned:
      callOut.searchQueries.length > 0 ? callOut.searchQueries : baseline.evidence.queriesPlanned,
    sources: liveWebResearchUsed
      ? callOut.webSources.slice(0, 8).map((s) => ({
          label: s.url,
          title: s.title,
          currency: priceBand?.currency ?? 'USD',
        }))
      : baseline.evidence.sources,
    keywordGaps:
      Array.isArray(root.keywordGaps) && root.keywordGaps.length > 0
        ? root.keywordGaps.map(String)
        : baseline.evidence.keywordGaps,
    priceBand,
  };

  const similarProducts: SimilarProductInsight[] =
    liveWebResearchUsed && Array.isArray(root.similarProducts) && root.similarProducts.length > 0
      ? root.similarProducts
          .filter((p) => p && typeof p.title === 'string' && p.title.trim())
          .slice(0, 4)
          .map((p) => ({
            title: String(p.title).trim(),
            marketplace: String(p.marketplace || req.marketplaces[0] || 'amazon').trim(),
            price: p.price ? String(p.price).trim() : undefined,
            takeaways: Array.isArray(p.takeaways)
              ? p.takeaways.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
              : [],
          }))
      : [];

  return {
    ...baseline,
    evidence,
    listings: enrichedListings,
    // Brand-safe engine label — never exposes underlying AI vendor or model ID
    engine: hasImage ? 'ListLift Vision Engine' : 'ListLift Smart Engine',
    imageAnalysis: root.imageAnalysis,
    imageTextMismatch: root.imageTextMismatch || null,
    similarProducts,
    liveWebResearchUsed,
  };
}
