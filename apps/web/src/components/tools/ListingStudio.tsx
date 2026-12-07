import { useEffect, useState } from 'preact/hooks';
import { getAllMarketplaceSkills, type MarketplaceId } from '@listlift/skills';
import {
  buildMarketplaceLiveSearchLinks,
  buildMarketplacePortalFields,
  buildMarketplaceUploadCsv,
  createAutoFillPayload,
  generateStudioListings,
  getRequiredFieldsForMarketplaces,
  parseQuickProductInput,
  scoreListing,
  SUPPORTED_LANGUAGES,
  type LiveFetchedProduct,
  type LiveSimilarSearchItem,
  type LiveStudioGenerateResult,
  type SimilarProductInsight,
  type StudioDynamicFieldKey,
  type StudioGenerateResult,
  type SupportedLanguageCode,
} from '@listlift/core';
import QuickPhotoBar, { type UploadedPhoto } from './QuickPhotoBar';
import ScoreRing from '../lift/ScoreRing';
import PhotoScanSequence from '../lift/PhotoScanSequence';
import ClaimSafetyHighlighter from '../lift/ClaimSafetyHighlighter';
import LimitMeter from '../lift/LimitMeter';
import MarketplaceLogo from '../lift/MarketplaceLogo';
import { createSampleProductPhoto, getGeoOrderedMarketIds, isIndiaGeo, trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/apiClient';
import { enhanceProductPhotoLocally } from '../../lib/localStudioEnhancer';
import { PLANS, PRODUCT_COUNTS } from '../../data/catalog';

const SKILLS = getAllMarketplaceSkills();
const FREE_MAX_MARKETS = PRODUCT_COUNTS.freeChannelsPerRun;
const IS_DEV = Boolean(import.meta.env.DEV);
const PRO_PLAN = PLANS.find((p) => p.id === 'pro')!;

const MARKET_FEE_PCT: Record<string, number> = {
  amazon: 15,
  flipkart: 16,
  etsy: 9.5,
  shopify: 2.9,
  meesho: 0,
  ebay: 13.25,
  walmart: 15,
  shopee: 8,
  custom: 2.5,
};

const CATEGORIES = [
  '',
  'Home & Living',
  'Candles & Fragrance',
  'Apparel & Ethnic Wear',
  'Kitchen & Dining',
  'Jewelry & Accessories',
  'Electronics & Accessories',
  'Beauty & Personal Care',
  'Handmade & Gifts',
];

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style={{ flexShrink: 0, color: 'var(--muted)' }}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export default function ListingStudio() {
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [quickInput, setQuickInput] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [material, setMaterial] = useState('');
  const [sizeOrQuantity, setSizeOrQuantity] = useState('');
  const [color, setColor] = useState('');
  const [countryOfOrigin, setCountryOfOrigin] = useState('');
  const [condition, setCondition] = useState('');
  const [modelOrMpn, setModelOrMpn] = useState('');
  const [gtin, setGtin] = useState('');
  const [gender, setGender] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [sizeType, setSizeType] = useState('');
  const [sizeSystem, setSizeSystem] = useState('');
  const [itemGroupId, setItemGroupId] = useState('');
  const [audienceOrUseCase, setAudienceOrUseCase] = useState('');
  const [liveListedItems, setLiveListedItems] = useState<LiveSimilarSearchItem[]>([]);
  const [liveListedLoading, setLiveListedLoading] = useState(false);
  const [benchmarkUrl, setBenchmarkUrl] = useState('');
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [fetchedBenchmarks, setFetchedBenchmarks] = useState<LiveFetchedProduct[]>([]);
  const [hardFactsText, setHardFactsText] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [urlsText, setUrlsText] = useState('');
  const [orderedSkills, setOrderedSkills] = useState(SKILLS);
  const [selectedMarkets, setSelectedMarkets] = useState<MarketplaceId[]>(['etsy', 'amazon']);
  const [channelLimitNudge, setChannelLimitNudge] = useState<string | null>(null);
  const [autoFillHintOpen, setAutoFillHintOpen] = useState(false);
  const [recentRuns, setRecentRuns] = useState<Record<string, StudioGenerateResult>>({});
  const [language, setLanguage] = useState<SupportedLanguageCode>('en');
  const [tone, setTone] = useState<'neutral' | 'premium' | 'playful'>('neutral');
  const [indiaGeo, setIndiaGeo] = useState(false);
  const [unitCogsInput, setUnitCogsInput] = useState('250');
  const [targetMarginInput, setTargetMarginInput] = useState('30');
  const [aiImgStyle, setAiImgStyle] = useState<'clean-white' | 'lifestyle-studio' | 'warm-editorial' | 'infographic-ready'>('clean-white');
  const [aiImgLoading, setAiImgLoading] = useState(false);
  const [aiImgUrl, setAiImgUrl] = useState<string | null>(null);
  const [aiImgInfo, setAiImgInfo] = useState<string | null>(null);
  const [aiImgError, setAiImgError] = useState<string | null>(null);

  const [engineUsed, setEngineUsed] = useState<string>('');
  const [imageAnalysis, setImageAnalysis] = useState<string | null>(null);
  const [imageMismatch, setImageMismatch] = useState<string | null>(null);
  const [similarProducts, setSimilarProducts] = useState<SimilarProductInsight[]>([]);
  const [usageQuota, setUsageQuota] = useState<{
    used: number;
    limit: number;
    remaining: number;
    unlimited?: boolean;
    plan?: string;
    creditsBalance?: number;
    maxMarketplaces?: number;
  }>({
    used: 0,
    limit: IS_DEV ? 999999 : 3,
    remaining: IS_DEV ? 999999 : 3,
    unlimited: IS_DEV,
    maxMarketplaces: IS_DEV ? SKILLS.length : FREE_MAX_MARKETS,
  });
  const [limitReached, setLimitReached] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<StudioGenerateResult | null>(null);
  const [activeMarket, setActiveMarket] = useState<string>('etsy');
  const [editableTitles, setEditableTitles] = useState<Record<string, string>>({});
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ id: string; productName: string; createdAt: string; markets: number }>>([]);
  const [autoStartPending, setAutoStartPending] = useState(false);

  useEffect(() => {
    try {
      setIndiaGeo(isIndiaGeo());
      const saved = localStorage.getItem('ll_studio_history');
      if (saved) setHistory(JSON.parse(saved));
      const savedRuns = localStorage.getItem('ll_studio_recent_runs');
      if (savedRuns) setRecentRuns(JSON.parse(savedRuns));
      const todayKey = `ll_studio_quota_${new Date().toISOString().slice(0, 10)}`;
      const savedQuotaRaw = localStorage.getItem(todayKey);
      if (savedQuotaRaw) {
        const sq = JSON.parse(savedQuotaRaw) as { used: number; limit: number; remaining: number; unlimited?: boolean };
        if (typeof sq?.used === 'number') {
          setUsageQuota(sq);
          if (!sq.unlimited && sq.remaining <= 0) setLimitReached(true);
        }
      }

      // Hydrate exact server multi-signal daily quota so upgrades, credits, Incognito & refresh stay accurate
      type UsagePayload = {
        used: number;
        limit: number;
        remaining: number;
        unlimited?: boolean;
        vpnRestricted?: boolean;
        plan?: string;
        creditsBalance?: number;
        maxMarketplaces?: number;
      };
      void apiFetch('/api/v1/usage')
        .then((r) => (r.ok ? (r.json() as Promise<UsagePayload>) : null))
        .then((u) => {
          if (!u) return;
          setUsageQuota(u);
          try {
            localStorage.setItem(todayKey, JSON.stringify(u));
          } catch {}
          setLimitReached(!u.unlimited && u.remaining <= 0);
        })
        .catch(() => {});

      const geoIds = getGeoOrderedMarketIds();
      const sorted = geoIds
        .map((id) => SKILLS.find((s) => s.marketplace === id))
        .filter((s): s is (typeof SKILLS)[number] => Boolean(s));
      if (sorted.length > 0) setOrderedSkills(sorted);

      const params = new URLSearchParams(window.location.search);
      const mParam = params.get('m') as MarketplaceId | null;
      if (mParam && SKILLS.some((s) => s.marketplace === mParam)) {
        setSelectedMarkets([mParam]);
        setActiveMarket(mParam);
      } else if (sorted[0] && sorted[1]) {
        setSelectedMarkets([sorted[0].marketplace, sorted[1].marketplace]);
        setActiveMarket(sorted[0].marketplace);
      }

      const qParam = params.get('q');
      if (qParam && qParam.trim()) {
        applyQuickParse(qParam.trim());
      }

      const cmdPhotoRaw = sessionStorage.getItem('ll_cmd_photo');
      if (cmdPhotoRaw) {
        sessionStorage.removeItem('ll_cmd_photo');
        const parsedPhoto = JSON.parse(cmdPhotoRaw) as UploadedPhoto;
        if (parsedPhoto?.dataUrl) {
          setPhoto(parsedPhoto);
          if (params.get('autostart') === '1') {
            setAutoStartPending(true);
          }
        }
      } else if (params.get('sample') === '1') {
        applyQuickParse('Gold-tone ribbed heart stud earrings lightweight 1 pair for women');
        void createSampleProductPhoto().then((sample) => {
          setPhoto(sample);
          setAutoStartPending(true);
        });
      } else if (qParam && params.get('autostart') === '1') {
        setAutoStartPending(true);
      }

      trackEvent('visit', { page: 'studio' });
    } catch {}
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const applyQuickParse = (val: string) => {
    setQuickInput(val);
    if (!val.trim()) {
      setProductName('');
      setBrand('');
      setCategory('');
      setMaterial('');
      setSizeOrQuantity('');
      setAudienceOrUseCase('');
      setHardFactsText('');
      setKeywordsText('');
      return;
    }
    if (val.trim().startsWith('http')) {
      setProductName('');
      setUrlsText(val.trim());
      setBenchmarkUrl(val.trim());
      return;
    }
    const parsed = parseQuickProductInput(val);
    setProductName(parsed.productName);
    setCategory(parsed.category);
    setMaterial(parsed.material);
    setSizeOrQuantity(parsed.sizeOrQuantity);
    setAudienceOrUseCase(parsed.audienceOrUseCase);
    setKeywordsText(parsed.keywords.join(', '));
    setHardFactsText(parsed.hardFacts.join('\n'));
  };

  const maxAllowedMarkets = usageQuota.maxMarketplaces ?? (IS_DEV || usageQuota.unlimited ? SKILLS.length : FREE_MAX_MARKETS);

  const toggleMarket = (id: MarketplaceId) => {
    const label = SKILLS.find((s) => s.marketplace === id)?.display_name ?? id;
    setSelectedMarkets((prev) => {
      if (prev.includes(id)) {
        setChannelLimitNudge(null);
        return prev.length > 1 ? prev.filter((m) => m !== id) : prev;
      }
      if (prev.length >= maxAllowedMarkets && maxAllowedMarkets < SKILLS.length) {
        // Auto-swap oldest selected marketplace so users can test any channel effortlessly
        const next = [...prev.slice(-(Math.max(1, maxAllowedMarkets - 1))), id];
        setChannelLimitNudge(
          `Switched to ${label} (current plan allows ${maxAllowedMarkets} marketplaces at a time). Upgrade to Pro (${proPrice}) to generate all ${PRODUCT_COUNTS.marketplaces} channels together.`,
        );
        trackEvent('paywall_view', { trigger: 'studio_channel_swap' });
        return next;
      }
      setChannelLimitNudge(null);
      return [...prev, id];
    });
  };

  const executeGeneration = async (marketsOverride?: MarketplaceId[], mergeIntoExisting = false) => {
    const targetMarkets = marketsOverride && marketsOverride.length > 0 ? marketsOverride : selectedMarkets;
    const typedText = (productName || quickInput).trim();
    if (!photo && typedText.length < 2) {
      setErrorMsg('Upload a product photo or enter at least one line describing your product.');
      return;
    }

    setErrorMsg(null);
    setChannelLimitNudge(null);
    setAutoFillHintOpen(false);
    setLimitReached(false);
    setShareUrl(null);
    setImageAnalysis(null);
    setImageMismatch(null);
    setSimilarProducts([]);
    setIsGenerating(true);

    const reqPayload = {
      productName: typedText || 'Uploaded Product',
      brand: brand.trim(),
      category: category || 'General',
      material: material.trim(),
      sizeOrQuantity: sizeOrQuantity.trim(),
      color: color.trim() || undefined,
      countryOfOrigin: countryOfOrigin.trim() || undefined,
      condition: condition.trim() || undefined,
      modelOrMpn: modelOrMpn.trim() || undefined,
      gtin: gtin.trim() || undefined,
      gender: gender.trim() || undefined,
      ageGroup: ageGroup.trim() || undefined,
      sizeType: sizeType.trim() || undefined,
      sizeSystem: sizeSystem.trim() || undefined,
      itemGroupId: itemGroupId.trim() || undefined,
      audienceOrUseCase: audienceOrUseCase.trim(),
      hardFacts: hardFactsText.split('\n').map((s) => s.trim()).filter(Boolean),
      keywords: keywordsText.split(',').map((s) => s.trim()).filter(Boolean),
      competitorUrls: urlsText.split('\n').map((s) => s.trim()).filter((s) => s.startsWith('http')),
      imageNotes: photo ? `${photo.width}x${photo.height} WebP` : '',
      marketplaces: targetMarkets,
      language,
      tone,
      imageDataUrl: photo?.dataUrl,
    };

    try {
      const res = await apiFetch('/api/v1/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqPayload),
      });
      const data = (await res.json()) as LiveStudioGenerateResult & {
        error?: string;
        limitReached?: boolean;
        usage?: { used: number; limit: number; remaining: number; unlimited?: boolean };
      };

      if (res.status === 429 || data.limitReached) {
        setIsGenerating(false);
        const reached = !(data.usage?.unlimited);
        setLimitReached(reached);
        if (data.usage) setUsageQuota((prev) => ({ ...prev, ...data.usage }));
        else setUsageQuota((prev) => ({ ...prev, used: prev.limit, remaining: 0 }));
        setErrorMsg(
          data.error ||
            `Daily free credits used. Upgrade to Pro for ${PRO_PLAN.monthlyListings} listings per month.`,
        );
        trackEvent('limit_hit', { tool: 'studio' });
        trackEvent('paywall_view', { trigger: 'limit_hit' });
        return;
      }

      if (!res.ok || !data.listings) {
        throw new Error(data.error || 'Listing engine is temporarily busy. Please try again in a moment.');
      }

      const mergedResult: StudioGenerateResult =
        mergeIntoExisting && result
          ? {
              ...data,
              listings: [
                ...result.listings.filter(
                  (existing) => !data.listings.some((added) => added.marketplace === existing.marketplace),
                ),
                ...data.listings,
              ],
            }
          : data;

      setResult(mergedResult);
      setEngineUsed(data.engine || 'ListLift Vision Engine');
      setImageAnalysis(data.imageAnalysis ?? null);
      setImageMismatch(data.imageTextMismatch ?? null);
      setSimilarProducts(data.similarProducts ?? []);
      if (data.usage) {
        setUsageQuota(data.usage);
        try {
          localStorage.setItem(
            `ll_studio_quota_${new Date().toISOString().slice(0, 10)}`,
            JSON.stringify(data.usage),
          );
        } catch {}
      }
      const first = data.listings[0];
      setActiveMarket(first?.marketplace ?? 'etsy');
      if (!mergeIntoExisting) {
        setEditableTitles({});
      } else {
        setEditableTitles((prev) => {
          const next = { ...prev };
          for (const added of data.listings) delete next[added.marketplace];
          return next;
        });
      }
      setIsGenerating(false);
      trackEvent('result_view', {
        markets: mergedResult.listings.length,
        primaryMarket: first?.marketplace,
        score: first?.score.score,
      });

      if (first) {
        const autoPayload = createAutoFillPayload(first);
        try { localStorage.setItem('listlift_autofill_latest', JSON.stringify(autoPayload)); } catch {}
        window.postMessage({ type: 'LISTLIFT_SYNC_PAYLOAD', payload: autoPayload }, '*');
      }

      try {
        const entry = {
          id: mergedResult.id,
          productName: first?.title.slice(0, 42) || mergedResult.productName,
          createdAt: mergedResult.createdAt,
          markets: mergedResult.listings.length,
        };
        const next = [entry, ...history.filter((h) => h.id !== entry.id)].slice(0, 5);
        setHistory(next);
        localStorage.setItem('ll_studio_history', JSON.stringify(next));

        const nextRuns: Record<string, StudioGenerateResult> = { [mergedResult.id]: mergedResult };
        for (const h of next) {
          if (h.id !== mergedResult.id && recentRuns[h.id]) {
            nextRuns[h.id] = recentRuns[h.id]!;
          }
        }
        setRecentRuns(nextRuns);
        localStorage.setItem('ll_studio_recent_runs', JSON.stringify(nextRuns));
      } catch {}

      showToast(
        mergeIntoExisting
          ? `Added ${first?.marketplaceName ?? 'new'} listing tab`
          : `Generated ${data.listings.length} listing(s), ready to copy or Auto-Fill`,
      );

      // Fetch real live listed products for this product + primary marketplace (never fake mocks)
      const searchTerm = (typedText || first?.title || '').split(/[,\-|]/)[0]?.trim() ?? '';
      if (searchTerm.length >= 3 && first) {
        setLiveListedLoading(true);
        void apiFetch('/api/v1/live-similar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: searchTerm, marketplace: first.marketplace }),
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ items?: LiveSimilarSearchItem[] }>) : null))
          .then((d) => {
            if (Array.isArray(d?.items)) setLiveListedItems(d.items);
          })
          .catch(() => {})
          .finally(() => setLiveListedLoading(false));
      }
    } catch (err) {
      setIsGenerating(false);
      const msg = err instanceof Error ? err.message : 'Listing engine is temporarily busy. Please retry.';
      if (photo && !typedText) {
        setResult(null);
        setErrorMsg(msg);
      } else {
        setErrorMsg(msg);
        const fallback = generateStudioListings(reqPayload);
        setResult(fallback);
        setEditableTitles({});
        setEngineUsed('ListLift Rules Engine');
        setActiveMarket(fallback.listings[0]?.marketplace ?? 'etsy');
      }
    }
  };

  const runPipeline = async (e: Event) => {
    e.preventDefault();
    await executeGeneration();
  };

  useEffect(() => {
    if (autoStartPending && (photo || quickInput.trim().length >= 2) && !isGenerating) {
      setAutoStartPending(false);
      void executeGeneration();
    }
  }, [autoStartPending, photo, quickInput]);

  const copyText = async (text: string, label: string) => {
    trackEvent('copy', { label, market: activeMarket });
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast('Clipboard unavailable');
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    trackEvent('csv_click', { filename, market: activeMarket });
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  };

  const createShareLink = async () => {
    if (!result) return;
    trackEvent('share', { market: activeMarket });
    const chosen = result.listings.find((l) => l.marketplace === activeMarket) ?? result.listings[0];
    if (!chosen) return;
    const editedTitle = editableTitles[chosen.marketplace] ?? chosen.title;
    const editedCopyAll =
      editedTitle !== chosen.title ? chosen.formattedCopyAll.split(chosen.title).join(editedTitle) : chosen.formattedCopyAll;
    const listingForShare = {
      ...chosen,
      title: editedTitle,
      formattedCopyAll: editedCopyAll,
      productName: result.productName,
      expiry: '7d',
    };

    try {
      let url: string | null = null;
      try {
        const res = await apiFetch('/api/v1/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listing: listingForShare, expiry: '7d' }),
        });
        if (res.ok) {
          const body = (await res.json()) as { shareUrl?: string };
          if (body.shareUrl) url = `${window.location.origin}${body.shareUrl}`;
        }
      } catch {
        // Fallback below if offline or rate-limited
      }

      if (!url) {
        const encoded = btoa(
          unescape(
            encodeURIComponent(
              JSON.stringify({
                id: result.id,
                productName: result.productName,
                expiry: '7d',
                createdAt: Date.now(),
                listing: listingForShare,
              }),
            ),
          ),
        );
        url = `${window.location.origin}/l/#data=${encoded}`;
      }
      setShareUrl(url);
      await navigator.clipboard.writeText(url);
      showToast('Read-only share link copied (expires 7d)');
    } catch {
      showToast('Share link ready below');
    }
  };

  const requiredMarketFields = getRequiredFieldsForMarketplaces(selectedMarkets);
  const getDynamicFieldValue = (key: StudioDynamicFieldKey): string => {
    switch (key) {
      case 'brand': return brand;
      case 'color': return color;
      case 'material': return material;
      case 'sizeOrQuantity': return sizeOrQuantity;
      case 'countryOfOrigin': return countryOfOrigin;
      case 'condition': return condition;
      case 'audienceOrUseCase': return audienceOrUseCase;
      case 'modelOrMpn': return modelOrMpn;
    }
  };
  const setDynamicFieldValue = (key: StudioDynamicFieldKey, val: string) => {
    switch (key) {
      case 'brand': setBrand(val); break;
      case 'color': setColor(val); break;
      case 'material': setMaterial(val); break;
      case 'sizeOrQuantity': setSizeOrQuantity(val); break;
      case 'countryOfOrigin': setCountryOfOrigin(val); break;
      case 'condition': setCondition(val); break;
      case 'audienceOrUseCase': setAudienceOrUseCase(val); break;
      case 'modelOrMpn': setModelOrMpn(val); break;
    }
  };

  const fetchLiveBenchmarkUrl = async () => {
    const u = benchmarkUrl.trim();
    if (!u.startsWith('https://')) {
      showToast('Paste a full https:// product URL from any marketplace or website');
      return;
    }
    setBenchmarkLoading(true);
    try {
      const res = await apiFetch('/api/v1/fetch-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: u }),
      });
      const data = (await res.json()) as { product?: LiveFetchedProduct; error?: string };
      if (!res.ok || !data.product) {
        showToast(data.error || 'Could not fetch this URL');
        return;
      }
      if (!data.product.ok) {
        showToast(data.product.warning || 'Store blocked automated fetch, open Compare 2 Listings to paste manually');
        return;
      }
      setFetchedBenchmarks((prev) => [
        data.product!,
        ...prev.filter((p) => p.sourceUrl !== data.product!.sourceUrl),
      ].slice(0, 5));
      setBenchmarkUrl('');
      showToast(`Fetched live product from ${data.product.hostname}`);
    } catch {
      showToast('Could not reach that URL right now');
    } finally {
      setBenchmarkLoading(false);
    }
  };

  const openHeadToHeadCompare = (targetUrl?: string, targetTitle?: string, targetMarketplace?: string) => {
    if (activeListing) {
      try {
        sessionStorage.setItem(
          'll_compare_seed',
          JSON.stringify({
            listingA: {
              label: `My ${activeListing.marketplaceName} Draft`,
              marketplace: activeListing.marketplace,
              title: editableTitles[activeListing.marketplace] ?? activeListing.title,
              description: activeListing.longDescription,
              bullets: activeListing.bullets,
              tags: activeListing.tags,
              searchTerms: activeListing.searchTerms,
              seoTitle: activeListing.seoMeta.seoTitle,
              metaDescription: activeListing.seoMeta.metaDescription,
            },
            urlB: targetUrl || '',
            titleB: targetTitle || '',
            marketplaceB: targetMarketplace || activeListing.marketplace,
          }),
        );
      } catch {}
    }
    window.location.href = '/tools/competitor-compare';
  };

  const activeListing =
    result?.listings.find((l) => l.marketplace === activeMarket) ?? result?.listings[0] ?? null;
  const activeTitle = activeListing ? (editableTitles[activeListing.marketplace] ?? activeListing.title) : '';
  const activeCopyAll = activeListing
    ? activeTitle !== activeListing.title
      ? activeListing.formattedCopyAll.split(activeListing.title).join(activeTitle)
      : activeListing.formattedCopyAll
    : '';
  const activeScore = activeListing
    ? scoreListing({
        marketplace: activeListing.marketplace as MarketplaceId,
        title: activeTitle,
        description: activeListing.longDescription,
        bullets: activeListing.bullets,
        tags: activeListing.tags,
        search_terms: activeListing.searchTerms,
        seo_title: activeListing.seoMeta.seoTitle,
        meta_description: activeListing.seoMeta.metaDescription,
        target_keywords: [],
      })
    : null;
  const isUnlimitedDev = IS_DEV || Boolean(usageQuota.unlimited);
  const displayLimit = usageQuota.limit > 0 && usageQuota.limit < 999999 ? usageQuota.limit : PRODUCT_COUNTS.freeDailyRuns;
  const displayRemaining = isUnlimitedDev
    ? displayLimit
    : Math.max(0, Math.min(displayLimit, usageQuota.limit - usageQuota.used));
  const proPrice = indiaGeo ? `₹${PRO_PLAN.priceInr.annual}/mo` : `$${PRO_PLAN.priceUsd.annual}/mo`;
  const currencySym = indiaGeo ? '₹' : '$';
  const activeFeePct = activeListing ? (MARKET_FEE_PCT[activeListing.marketplace] ?? 12) : 12;
  const parsedCogs = Number(unitCogsInput);
  const unitCogs = Number.isFinite(parsedCogs) && parsedCogs > 0 ? parsedCogs : 0;
  const parsedMargin = Number(targetMarginInput);
  const targetMarginPct = Number.isFinite(parsedMargin) ? Math.max(5, Math.min(70, parsedMargin)) : 30;
  const taxFracOnSale = indiaGeo ? 0.12 / 1.12 : 0;
  const totalDeductFrac = activeFeePct / 100 + taxFracOnSale + targetMarginPct / 100;
  const suggestedPrice =
    unitCogs > 0
      ? totalDeductFrac < 0.9
        ? Math.ceil(unitCogs / (1 - totalDeductFrac))
        : Math.ceil(unitCogs * 2.5)
      : 0;
  const estimatedNetProfit =
    unitCogs > 0
      ? Math.max(0, Math.round(suggestedPrice * (1 - activeFeePct / 100 - taxFracOnSale) - unitCogs))
      : 0;

  const generateAiStudioImage = async () => {
    if (!photo?.dataUrl) return;
    setAiImgLoading(true);
    setAiImgError(null);
    setAiImgInfo(null);
    try {
      const res = await apiFetch('/api/v1/image-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: photo.dataUrl,
          style: aiImgStyle,
          productName: (activeTitle || productName || 'Product').slice(0, 160),
          marketplace: activeListing?.marketplace || 'amazon',
        }),
      });
      const data = (await res.json()) as {
        imageDataUrl?: string;
        error?: string;
        fallbackToLocal?: boolean;
        cooldown?: boolean;
      };
      if (res.ok && data.imageDataUrl) {
        setAiImgUrl(data.imageDataUrl);
        showToast('AI Studio product shot ready!');
        return;
      }

      if (res.status === 401 || res.status === 402) {
        setAiImgError(data.error || 'Sign in or upgrade to Pro/Credits for Cloud AI studio shots.');
        return;
      }

      // If cloud image-to-image models are cooling down or unavailable, run Exact-Product Local Studio (1600px)
      // so the seller's real product is 100% preserved and NEVER replaced by a hallucinated object.
      if (data.fallbackToLocal || res.status === 429 || res.status === 503) {
        const localUrl = await enhanceProductPhotoLocally(photo.originalUrl || photo.dataUrl, aiImgStyle);
        setAiImgUrl(localUrl);
        setAiImgInfo(
          data.cooldown
            ? 'Cloud AI image-edit quota is cooling down, rendered your exact product locally at 1600×1600px.'
            : 'Rendered with Exact-Product Local Studio (1600×1600px) so your real product stays unchanged.',
        );
        showToast('Exact-product studio shot ready (1600×1600px)');
        return;
      }

      throw new Error(data.error || 'Could not enhance product photo.');
    } catch (err) {
      // Final safety net: still render exact product locally if network hiccups
      try {
        const localUrl = await enhanceProductPhotoLocally(photo.originalUrl || photo.dataUrl, aiImgStyle);
        setAiImgUrl(localUrl);
        setAiImgInfo('Rendered locally at 1600×1600px while offline so your exact product stays untouched.');
      } catch {
        setAiImgError(err instanceof Error ? err.message : 'Image enhancement unavailable.');
      }
    } finally {
      setAiImgLoading(false);
    }
  };

  return (
    <div>
      <style>{`
        .studio-shell {
          display: flex;
          flex-direction: column;
          gap: 18px;
          width: 100%;
        }
        .studio-status-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px 16px;
          padding: 12px 0;
          border-radius: 0;
          background: transparent;
          border-top: 1px solid var(--border-strong);
          border-bottom: 1px solid var(--border);
          font-size: 14px;
        }
        .studio-shell .card,
        .studio-shell .card-elevated {
          border-radius: 0;
        }
        .studio-shell .input,
        .studio-shell .select,
        .studio-shell .textarea {
          border-radius: 0;
        }
        .studio-shell .input::placeholder,
        .studio-shell .textarea::placeholder {
          text-overflow: ellipsis;
        }
        .studio-mp-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 12px;
          border-radius: 0;
          border: 1px solid var(--border-strong);
          background: var(--elevated);
          color: var(--text);
          font-family: var(--font-ui);
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
        }
        .studio-mp-chip:hover {
          border-color: var(--text);
          background: var(--surface);
        }
        .studio-mp-chip[aria-pressed='true'] {
          background: var(--ink-btn);
          border-color: var(--ink-btn);
          color: var(--ink-btn-text);
        }
        .studio-mp-chip.is-locked {
          opacity: 0.72;
        }
        .studio-mp-check {
          width: 16px;
          height: 16px;
          border-radius: 0;
          border: 1px solid var(--border-strong);
          display: grid;
          place-items: center;
          flex-shrink: 0;
          font-size: 11px;
          line-height: 1;
        }
        .studio-mp-chip[aria-pressed='true'] .studio-mp-check {
          background: #ff9478;
          border-color: #ff9478;
          color: #171713;
          font-weight: 700;
        }
      `}</style>

      <div class="studio-shell">
        {/* Clean Usage Status & Recent Runs Strip */}
        <div class="studio-status-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
            {usageQuota.plan && usageQuota.plan !== 'free' ? (
              <>
                <span class="badge badge-pass mono">{usageQuota.plan.toUpperCase()}</span>
                <span class="mono" style={{ fontWeight: 500, color: 'var(--text)' }}>
                  {usageQuota.remaining} of {usageQuota.limit} runs left today · Up to {maxAllowedMarkets} channels/run
                </span>
              </>
            ) : usageQuota.creditsBalance && usageQuota.creditsBalance > 0 ? (
              <span class="mono" style={{ fontWeight: 500, color: 'var(--text)' }}>
                {usageQuota.creditsBalance} credits ready · Up to {maxAllowedMarkets} channels/run
              </span>
            ) : (
              <>
                <span class="mono" style={{ fontWeight: 500, color: !isUnlimitedDev && displayRemaining === 0 ? 'var(--danger)' : 'var(--text)' }}>
                  {isUnlimitedDev
                    ? `All ${maxAllowedMarkets} marketplaces enabled`
                    : `${displayRemaining} of ${displayLimit} free runs left today`}
                </span>
                <span class="meta">· Up to {maxAllowedMarkets} marketplaces per run</span>
              </>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            {history.length > 0 && (
              <details style={{ position: 'relative' }}>
                <summary class="meta" style={{ cursor: 'pointer', listStyle: 'none', color: 'var(--text)', fontWeight: 500 }}>
                  Recent ({history.length}) ▾
                </summary>
                <div
                  class="card-elevated"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 8px)',
                    zIndex: 25,
                    width: '260px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {history.map((h) => {
                    const savedRun = recentRuns[h.id];
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={!savedRun}
                        onClick={() => {
                          if (!savedRun) return;
                          setResult(savedRun);
                          setActiveMarket(savedRun.listings[0]?.marketplace ?? 'amazon');
                          setEditableTitles({});
                          showToast(`Reopened "${h.productName}"`);
                        }}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          fontSize: '12.5px',
                          padding: '6px 4px',
                          background: 'transparent',
                          border: 'none',
                          borderBottom: '1px solid var(--border)',
                          textAlign: 'left',
                          cursor: savedRun ? 'pointer' : 'default',
                          width: '100%',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: savedRun ? 'var(--text)' : 'var(--text-secondary)' }}>
                          {h.productName}
                        </span>
                        <span class="mono meta" style={{ flexShrink: 0 }}>
                          {savedRun ? `Open · ${h.markets}ch` : `${h.markets}ch`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </details>
            )}
            <a
              href="/pricing"
              style={{ fontSize: '13px', fontWeight: 500, color: 'var(--primary-text)', whiteSpace: 'nowrap' }}
              onClick={() => trackEvent('upgrade_click', { source: 'studio_status_bar' })}
            >
              Pro ({proPrice}) · All {PRODUCT_COUNTS.marketplaces} channels →
            </a>
          </div>
        </div>

        {/* Main Workspace Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
          <form onSubmit={runPipeline} class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <QuickPhotoBar
              photo={photo}
              onChange={setPhoto}
              disabled={isGenerating}
              onTrySample={() => {
                trackEvent('sample_click', { source: 'studio' });
                applyQuickParse('Gold-tone ribbed heart stud earrings lightweight 1 pair for women');
                void createSampleProductPhoto().then((s) => {
                  setPhoto(s);
                  setAutoStartPending(true);
                });
              }}
              label="Drop a product photo here, or upload from phone or desktop"
            />

            <div class="field">
              <label for="st-quick">Optional product line or extra spec</label>
              <input
                id="st-quick"
                class="input"
                value={quickInput}
                onInput={(e) => applyQuickParse((e.target as HTMLInputElement).value)}
                placeholder="e.g. Handloom pure cotton kurta blue size M pack of 1"
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span class="meta">
                  {category || material || sizeOrQuantity
                    ? `Detected: ${category || 'General'}${material ? ` · ${material}` : ''}${sizeOrQuantity ? ` · ${sizeOrQuantity}` : ''}`
                    : 'Leave blank for pure photo inspection.'}
                </span>
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => setShowAdvanced((s) => !s)}>
                  {showAdvanced ? 'Hide spec locks' : 'Lock facts and tone'}
                </button>
              </div>
            </div>

            {showAdvanced && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div class="field">
                    <label for="st-name">Product name</label>
                    <input id="st-name" class="input" value={productName} onInput={(e) => setProductName((e.target as HTMLInputElement).value)} />
                  </div>
                  <div class="field">
                    <label for="st-brand">Brand</label>
                    <input id="st-brand" class="input" value={brand} onInput={(e) => setBrand((e.target as HTMLInputElement).value)} />
                  </div>
                  <div class="field">
                    <label for="st-cat">Category</label>
                    <select id="st-cat" class="select" value={category} onChange={(e) => setCategory((e.target as HTMLSelectElement).value)}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c || 'Auto-detect'}</option>)}
                    </select>
                  </div>
                  <div class="field">
                    <label for="st-mat">Material or finish</label>
                    <input id="st-mat" class="input" value={material} onInput={(e) => setMaterial((e.target as HTMLInputElement).value)} />
                  </div>
                  <div class="field">
                    <label for="st-size">Size or pack count</label>
                    <input id="st-size" class="input" value={sizeOrQuantity} onInput={(e) => setSizeOrQuantity((e.target as HTMLInputElement).value)} />
                  </div>
                  <div class="field">
                    <label for="st-use">Audience or use case</label>
                    <input id="st-use" class="input" value={audienceOrUseCase} onInput={(e) => setAudienceOrUseCase((e.target as HTMLInputElement).value)} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <div class="field">
                    <label for="st-facts">Hard facts to lock (one per line)</label>
                    <textarea id="st-facts" class="textarea" rows={3} value={hardFactsText} onInput={(e) => setHardFactsText((e.target as HTMLTextAreaElement).value)} />
                  </div>
                  <div class="field">
                    <label for="st-kw">Seed keywords (comma-separated)</label>
                    <input id="st-kw" class="input" value={keywordsText} onInput={(e) => setKeywordsText((e.target as HTMLInputElement).value)} />
                    <label for="st-lang" style={{ marginTop: '8px' }}>Output language (9 languages)</label>
                    <select id="st-lang" class="select" value={language} onChange={(e) => setLanguage((e.target as HTMLSelectElement).value as SupportedLanguageCode)}>
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div class="chip-group">
                    {(['neutral', 'premium', 'playful'] as const).map((t) => (
                      <button key={t} type="button" class="chip" aria-pressed={tone === t} onClick={() => setTone(t)}>
                        {t.charAt(0).toUpperCase() + t.slice(1)} tone
                      </button>
                    ))}
                  </div>
                  <a href="/pricing?plan=pro&billing=annual" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--primary-text)', fontWeight: 500 }}>
                    <LockIcon />
                    <span>Save custom Brand Voice in Pro</span>
                  </a>
                </div>

                {selectedMarkets.includes('custom') && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                    <div class="field">
                      <label for="st-gtin">GTIN (UPC/EAN/ISBN · optional)</label>
                      <input id="st-gtin" class="input mono" placeholder="Blank sets identifier_exists=false" value={gtin} onInput={(e) => setGtin((e.target as HTMLInputElement).value)} />
                    </div>
                    <div class="field">
                      <label for="st-gender">Google Gender</label>
                      <select id="st-gender" class="select" value={gender} onChange={(e) => setGender((e.target as HTMLSelectElement).value)}>
                        <option value="">Auto-detect</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Unisex">Unisex</option>
                      </select>
                    </div>
                    <div class="field">
                      <label for="st-age">Google Age Group</label>
                      <select id="st-age" class="select" value={ageGroup} onChange={(e) => setAgeGroup((e.target as HTMLSelectElement).value)}>
                        <option value="">Auto-detect</option>
                        <option value="Adult">Adult</option>
                        <option value="Kids">Kids</option>
                        <option value="Toddler">Toddler</option>
                        <option value="Infant">Infant</option>
                      </select>
                    </div>
                    <div class="field">
                      <label for="st-sizetype">Size Type / System</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select aria-label="Size type" class="select" value={sizeType} onChange={(e) => setSizeType((e.target as HTMLSelectElement).value)}>
                          <option value="">regular (auto)</option>
                          <option value="regular">regular</option>
                          <option value="petite">petite</option>
                          <option value="plus">plus</option>
                          <option value="big and tall">big and tall</option>
                          <option value="maternity">maternity</option>
                        </select>
                        <select aria-label="Size system" class="select" style={{ maxWidth: '88px' }} value={sizeSystem} onChange={(e) => setSizeSystem((e.target as HTMLSelectElement).value)}>
                          <option value="">Auto</option>
                          <option value="IN">IN</option>
                          <option value="US">US</option>
                          <option value="UK">UK</option>
                          <option value="EU">EU</option>
                        </select>
                      </div>
                    </div>
                    <div class="field">
                      <label for="st-groupid">item_group_id (optional)</label>
                      <input id="st-groupid" class="input mono" placeholder="Auto parent SKU group" value={itemGroupId} onInput={(e) => setItemGroupId((e.target as HTMLInputElement).value)} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Marketplace Picker, Uniform Chips with Clear Checkmark & Lock State */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)' }}>
                  Target marketplaces{' '}
                  <span class="mono meta">
                    ({selectedMarkets.length} / {maxAllowedMarkets}{usageQuota.plan && usageQuota.plan !== 'free' ? ` on ${usageQuota.plan}` : isUnlimitedDev ? ' unlocked' : ' on Free'})
                  </span>
                </span>
                <a
                  href="/pricing"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 500, color: 'var(--primary-text)' }}
                  onClick={() => trackEvent('upgrade_click', { source: 'studio_all_channels_link' })}
                >
                  <LockIcon />
                  <span>Select all {PRODUCT_COUNTS.marketplaces} channels at once (Pro)</span>
                </a>
              </div>

              <div class="chip-group" role="group" aria-label="Target marketplaces">
                {orderedSkills.map((s) => {
                  const isSelected = selectedMarkets.includes(s.marketplace);
                  return (
                    <button
                      key={s.marketplace}
                      type="button"
                      class="studio-mp-chip"
                      aria-pressed={isSelected}
                      aria-label={s.display_name}
                      title={`Select ${s.display_name}`}
                      onClick={() => toggleMarket(s.marketplace)}
                    >
                      <span class="studio-mp-check" aria-hidden="true">
                        {isSelected ? '✓' : ''}
                      </span>
                      <span>{s.display_name}</span>
                    </button>
                  );
                })}
              </div>

              {channelLimitNudge && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--subtle)',
                    border: '1px solid var(--border-strong)',
                    fontSize: '13px',
                  }}
                >
                  <span style={{ color: 'var(--text)' }}>{channelLimitNudge}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <a
                      href="/pricing"
                      class="btn btn-secondary btn-sm"
                      onClick={() => trackEvent('upgrade_click', { source: 'studio_channel_cap_banner' })}
                    >
                      See Pro ({proPrice})
                    </a>
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      style={{ minHeight: '28px', padding: '0 8px' }}
                      onClick={() => setChannelLimitNudge(null)}
                      aria-label="Dismiss note"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Dynamic Marketplace-Required Ranking Fields (Auto-adapts as user selects marketplaces!) */}
            {requiredMarketFields.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  padding: '14px 16px',
                  borderRadius: 0,
                  background: 'var(--subtle)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px 12px' }}>
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text)' }}>
                      Ranking &amp; required fields for{' '}
                      {selectedMarkets
                        .map((id) => SKILLS.find((s) => s.marketplace === id)?.display_name ?? id)
                        .join(' + ')}
                    </div>
                    <div class="meta">
                      Filling these exact catalog attributes prevents upload errors and boosts sidebar-filter ranking.
                    </div>
                  </div>
                  <span class="badge badge-neutral mono" style={{ flexShrink: 0 }}>
                    {requiredMarketFields.filter((f) => getDynamicFieldValue(f.key).trim().length > 0).length} / {requiredMarketFields.length} filled
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  {requiredMarketFields.map((field) => {
                    const val = getDynamicFieldValue(field.key);
                    const isFilled = val.trim().length > 0;
                    return (
                      <div key={field.key} class="field" style={{ gap: '5px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '4px 6px' }}>
                          <label for={`dyn-${field.key}`} style={{ flex: '1 1 130px', minWidth: 0, fontSize: '12.5px', fontWeight: 500 }}>
                            {field.label}
                            {field.required && <span style={{ color: 'var(--primary-text)', marginLeft: '3px' }}>*</span>}
                          </label>
                          {isFilled ? (
                            <span class="badge badge-pass" style={{ flexShrink: 0, fontSize: '10.5px', padding: '1px 6px' }}>✓ Ready</span>
                          ) : field.requiredBy.length > 0 ? (
                            <span class="badge badge-warn" style={{ flexShrink: 0, fontSize: '10.5px', padding: '1px 6px' }}>
                              Required · {field.requiredBy.join(', ')}
                            </span>
                          ) : (
                            <span class="badge badge-neutral" style={{ flexShrink: 0, fontSize: '10.5px', padding: '1px 6px' }}>
                              Ranking boost
                            </span>
                          )}
                        </div>
                        <input
                          id={`dyn-${field.key}`}
                          class="input"
                          value={val}
                          placeholder={field.placeholder}
                          onInput={(e) => setDynamicFieldValue(field.key, (e.target as HTMLInputElement).value)}
                        />
                        <span class="meta" style={{ fontSize: '11.5px', lineHeight: '15px' }}>
                          {field.rankingTip}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {limitReached ? (
              <LimitMeter used={usageQuota.limit} limit={usageQuota.limit} />
            ) : errorMsg ? (
              <div style={{ padding: '12px 16px', borderRadius: '8px', background: 'var(--danger-soft)', color: 'var(--danger)', fontSize: '13px', fontWeight: 500 }}>
                {errorMsg}
              </div>
            ) : null}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <button type="submit" class="btn btn-primary" disabled={isGenerating || limitReached}>
                  {isGenerating
                    ? 'Drafting listings…'
                    : `Generate ${selectedMarkets.length} listing${selectedMarkets.length > 1 ? 's' : ''}`}
                </button>
              </div>

              <a href="/cross-list" class="meta" style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                Have a CSV? Open Cross-List →
              </a>
            </div>
          </form>

          {isGenerating && (
            <PhotoScanSequence
              photoDataUrl={photo?.dataUrl ?? null}
              marketplaceNames={selectedMarkets.map((id) => SKILLS.find((s) => s.marketplace === id)?.display_name ?? id)}
            />
          )}

          {result && activeListing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} aria-live="polite">
              {/* Clear 3-Step Next Action Guide for First-Time Users */}
              <div
                class="card"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 16px',
                  background: 'rgba(34, 197, 94, 0.08)',
                  borderColor: 'rgba(34, 197, 94, 0.3)',
                  fontSize: '13px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                  <span class="badge badge-pass">Ready to publish</span>
                  <span>
                    <strong>1.</strong> Check Title &amp; fields below · <strong>2.</strong> Click <strong>Copy all</strong> or <strong>Send to Auto-Fill</strong> · <strong>3.</strong> Paste into {activeListing.marketplaceName}
                  </span>
                </div>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  onClick={() => copyText(activeCopyAll, `all ${activeListing.marketplaceName} fields`)}
                >
                  Copy all ({activeListing.marketplaceName})
                </button>
              </div>

              {imageMismatch && (
                <div class="card" style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning)', fontSize: '14px' }}>
                  <strong style={{ fontWeight: 500 }}>Image vs text mismatch:</strong> {imageMismatch}
                </div>
              )}

              {imageAnalysis && (
                <div class="card" style={{ background: 'var(--subtle)', fontSize: '14px' }}>
                  <strong style={{ fontWeight: 500 }}>Visual inspection:</strong>{' '}
                  <span class="muted">{imageAnalysis}</span>
                </div>
              )}

              <div class="card-elevated" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                    <span class="badge badge-pass">{engineUsed || 'ListLift Vision Engine'}</span>
                    <span class="meta mono">Rules verified {activeListing.lastVerified}</span>
                  </div>
                  <div class="chip-group">
                    {result.listings.map((item) => (
                      <button
                        key={item.marketplace}
                        type="button"
                        class="chip"
                        aria-pressed={item.marketplace === activeListing.marketplace}
                        aria-label={`${item.marketplaceName} (Score ${item.score.score})`}
                        title={item.marketplaceName}
                        onClick={() => setActiveMarket(item.marketplace)}
                      >
                        <MarketplaceLogo id={item.marketplace} height={17} />
                        <span class="mono" style={{ fontSize: '12px', opacity: 0.8 }}>{item.score.score}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  {photo?.dataUrl && (
                    <img
                      src={photo.dataUrl}
                      alt="Product thumbnail"
                      style={{ width: '56px', height: '56px', borderRadius: '8px', objectFit: 'cover', border: '1px solid var(--border)' }}
                    />
                  )}
                  <ScoreRing
                    score={activeScore?.score ?? activeListing.score.score}
                    from={42}
                    size={76}
                    label="Score"
                  />
                  <div>
                    <div style={{ fontWeight: 500, fontSize: '15px' }}>Grade {activeScore?.grade ?? activeListing.score.grade}</div>
                    <div class="meta mono">SKU {activeListing.sku}</div>
                    {!limitReached && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                        {(['flipkart', 'meesho', 'amazon', 'etsy', 'custom'] as MarketplaceId[])
                          .filter((id) => !result.listings.some((l) => l.marketplace === id))
                          .slice(0, 2)
                          .map((id) => {
                            const sk = SKILLS.find((s) => s.marketplace === id);
                            if (!sk) return null;
                            return (
                                <button
                                  key={id}
                                  type="button"
                                  class="btn btn-ghost btn-sm"
                                  style={{ padding: '4px 8px', minHeight: '28px', fontSize: '12px', gap: '6px' }}
                                  aria-label={`Add ${sk.display_name} tab`}
                                  title={`Add ${sk.display_name} tab (uses 1 run)`}
                                  onClick={() => {
                                    void executeGeneration([id], true);
                                  }}
                                >
                                  <span>+ Add</span>
                                  <MarketplaceLogo id={sk.marketplace} height={14} />
                                </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Editable Title + Claim Safety */}
              <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontWeight: 500 }}>Title ({activeListing.marketplaceName})</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span class="badge badge-pass mono">
                      {(editableTitles[activeListing.marketplace] ?? activeListing.title).length} chars
                    </span>
                    <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(editableTitles[activeListing.marketplace] ?? activeListing.title, 'Title')}>
                      Copy
                    </button>
                  </div>
                </div>
                <input
                  class="input"
                  aria-label="Editable product title"
                  value={editableTitles[activeListing.marketplace] ?? activeListing.title}
                  onInput={(e) => setEditableTitles((prev) => ({ ...prev, [activeListing.marketplace]: (e.target as HTMLInputElement).value }))}
                />
                <ClaimSafetyHighlighter
                  text={activeTitle}
                  onSafeRewrite={(updated) => {
                    setEditableTitles((prev) => ({ ...prev, [activeListing.marketplace]: updated.trim() }));
                    showToast('Rewrote risky claim safely');
                  }}
                />
                {activeListing.abTitles && activeListing.abTitles.length > 0 && (
                  <div style={{ marginTop: '8px', paddingTop: '12px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)' }}>
                        A/B Title Pack (3 conversion angles · CTR heuristic)
                      </span>
                      <span class="meta">Click any angle to apply</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                      {activeListing.abTitles.map((v) => (
                        <button
                          key={v.angle}
                          type="button"
                          class="card"
                          style={{
                            padding: '10px 12px',
                            textAlign: 'left',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            background: (editableTitles[activeListing.marketplace] ?? activeListing.title) === v.title ? 'var(--primary-soft)' : 'var(--subtle)',
                            borderColor: (editableTitles[activeListing.marketplace] ?? activeListing.title) === v.title ? 'var(--primary)' : 'var(--border)',
                          }}
                          onClick={() => {
                            setEditableTitles((prev) => ({ ...prev, [activeListing.marketplace]: v.title }));
                            showToast(`Applied ${v.angle} title`);
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', width: '100%' }}>
                            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--primary-text)' }}>{v.angle}</span>
                            <span class="badge badge-pass mono">CTR {v.ctrScore}</span>
                          </div>
                          <span style={{ fontSize: '12px', lineHeight: '17px', color: 'var(--text)' }}>{v.mobileFold}</span>
                          <span class="meta">{v.length}c · {v.rationale}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Profit-Aware Suggested Pricing + OpenRouter AI Product Image Studio */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
                <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 500 }}>Profit-aware price for {activeListing.marketplaceName}</span>
                    <span class="badge badge-neutral mono">Fee ~{activeFeePct}%</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div class="field">
                      <label for="st-cogs">Your cost ({currencySym})</label>
                      <input
                        id="st-cogs"
                        type="number"
                        min="0"
                        class="input mono"
                        value={unitCogsInput}
                        onInput={(e) => setUnitCogsInput((e.target as HTMLInputElement).value)}
                      />
                    </div>
                    <div class="field">
                      <label for="st-margin">Target margin (%)</label>
                      <input
                        id="st-margin"
                        type="number"
                        min="5"
                        max="70"
                        class="input mono"
                        value={targetMarginInput}
                        onInput={(e) => setTargetMarginInput((e.target as HTMLInputElement).value)}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '10px 12px', borderRadius: '8px', background: 'var(--primary-soft)' }}>
                    <div>
                      <div class="meta">Suggested listing price{indiaGeo ? ' (GST-incl.)' : ''}</div>
                      <div class="mono" style={{ fontSize: '20px', fontWeight: 500, color: 'var(--primary-text)' }}>
                        {currencySym}{suggestedPrice}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div class="meta">Est. net profit</div>
                      <div class="mono" style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text)' }}>
                        +{currencySym}{estimatedNetProfit}/unit
                      </div>
                    </div>
                  </div>
                  <a
                    href={`/tools/profit-calculator?m=${encodeURIComponent(activeListing.marketplace)}&cogs=${encodeURIComponent(String(unitCogs || 250))}&price=${encodeURIComponent(String(suggestedPrice || 699))}`}
                    class="meta"
                    style={{ color: 'var(--primary-text)', fontWeight: 500 }}
                  >
                    Open full fee, GST/VAT &amp; ROAS calculator →
                  </a>
                </div>

                {photo?.dataUrl && (
                  <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 500 }}>AI Product Image Studio</span>
                      <span class="badge badge-pass">Studio AI</span>
                    </div>
                    <div class="chip-group">
                      {(
                        [
                          ['clean-white', 'Pure White'],
                          ['lifestyle-studio', 'Lifestyle'],
                          ['warm-editorial', 'Editorial'],
                          ['infographic-ready', 'Infographic'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button key={k} type="button" class="chip" style={{ minHeight: '30px', fontSize: '12px' }} aria-pressed={aiImgStyle === k} onClick={() => setAiImgStyle(k)}>
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" disabled={aiImgLoading} onClick={() => void generateAiStudioImage()}>
                      {aiImgLoading ? 'Rendering studio shot…' : 'Enhance product photo with AI'}
                    </button>
                    {aiImgInfo && (
                      <div class="meta" style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
                        {aiImgInfo}
                      </div>
                    )}
                    {aiImgError && <div class="meta" style={{ color: 'var(--danger)' }}>{aiImgError}</div>}
                    {aiImgUrl && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img src={aiImgUrl} alt="AI enhanced product shot" style={{ width: '96px', height: '96px', borderRadius: '8px', objectFit: 'cover', border: '1px solid var(--border)' }} />
                        <a
                          href={aiImgUrl}
                          download={`listlift-${aiImgStyle}.${aiImgUrl.startsWith('data:image/jpeg') ? 'jpg' : aiImgUrl.startsWith('data:image/webp') ? 'webp' : 'png'}`}
                          class="btn btn-primary btn-sm"
                        >
                          Download studio shot
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Output Accordion Stack */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(() => {
                  const portalFields = buildMarketplacePortalFields(
                    { ...activeListing, title: editableTitles[activeListing.marketplace] ?? activeListing.title },
                    { imageAnalysis },
                  );
                  return (
                    <details class="card" open style={{ padding: '16px' }}>
                      <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                        <span>{activeListing.marketplaceName} portal fields ({portalFields.length})</span>
                        <span class="badge badge-pass">Ready for Auto-Fill</span>
                      </summary>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginTop: '16px' }}>
                        {portalFields.map((f) => (
                          <div
                            key={f.key}
                            style={{
                              padding: '12px',
                              borderRadius: '8px',
                              border: '1px solid var(--border)',
                              background: 'var(--subtle)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                                {f.label}
                                {f.required && <span style={{ color: 'var(--primary-text)', marginLeft: '4px' }}>*</span>}
                              </span>
                              <button type="button" class="btn btn-ghost btn-sm" style={{ padding: '4px 8px', minHeight: '28px', fontSize: '12px' }} onClick={() => copyText(f.value, f.label)}>
                                Copy
                              </button>
                            </div>
                            <div style={{ fontSize: '13px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'var(--text)' }}>
                              {f.value}
                            </div>
                            {f.hint && <span class="meta">{f.hint}</span>}
                          </div>
                        ))}
                      </div>
                    </details>
                  );
                })()}

                <details class="card" open style={{ padding: '16px' }}>
                  <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                    <span>
                      Live listed products &amp; real benchmark ({liveListedItems.length + fetchedBenchmarks.length + similarProducts.length})
                    </span>
                    <span class="badge badge-neutral">
                      {liveListedLoading ? 'Searching live…' : 'Real URLs · Zero mock data'}
                    </span>
                  </summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
                    {/* Direct Live Marketplace Search Links */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                      <span class="meta">Check live search results:</span>
                      {buildMarketplaceLiveSearchLinks(
                        (quickInput || productName || activeListing.title).slice(0, 60),
                        selectedMarkets,
                      ).map((lnk) => (
                        <a
                          key={lnk.marketplace}
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="btn btn-secondary btn-sm"
                          style={{ minHeight: '28px', fontSize: '12px', padding: '0 10px' }}
                        >
                          {lnk.label} ↗
                        </a>
                      ))}
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        style={{ minHeight: '28px', fontSize: '12px', padding: '0 10px' }}
                        onClick={() => openHeadToHeadCompare()}
                      >
                        Compare vs any 2nd listing →
                      </button>
                    </div>

                    {/* Paste ANY live product URL to benchmark accurately */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <input
                        class="input"
                        style={{ flex: '1 1 260px', fontSize: '13px' }}
                        value={benchmarkUrl}
                        placeholder="Paste any live product URL (Amazon, Flipkart, Shopify, Etsy, or custom website)…"
                        onInput={(e) => setBenchmarkUrl((e.target as HTMLInputElement).value)}
                      />
                      <button
                        type="button"
                        class="btn btn-secondary btn-sm"
                        disabled={benchmarkLoading}
                        onClick={() => void fetchLiveBenchmarkUrl()}
                      >
                        {benchmarkLoading ? 'Fetching live…' : 'Fetch live product'}
                      </button>
                    </div>

                    {/* Fetched live URL products */}
                    {fetchedBenchmarks.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                        {fetchedBenchmarks.map((prod) => (
                          <div key={prod.sourceUrl} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border-strong)', background: 'var(--subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', alignItems: 'center' }}>
                              <span class="badge badge-pass" style={{ fontSize: '10.5px' }}>Live · {prod.extractionMethod.replace('_', ' ')}</span>
                              {prod.price !== undefined && (
                                <span class="badge badge-neutral mono">{prod.currency} {prod.price}</span>
                              )}
                            </div>
                            <a href={prod.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)', textDecoration: 'underline' }}>
                              {prod.title}
                            </a>
                            <div class="meta">
                              {prod.hostname} · {prod.bullets.length} bullets · {prod.tags.length} tags
                            </div>
                            <button
                              type="button"
                              class="btn btn-secondary btn-sm"
                              style={{ alignSelf: 'flex-start', minHeight: '28px', fontSize: '12px' }}
                              onClick={() => openHeadToHeadCompare(prod.sourceUrl, prod.title, prod.detectedMarketplace)}
                            >
                              Compare vs my listing →
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Live indexed products discovered from real web search */}
                    {liveListedItems.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                        {liveListedItems.map((item) => (
                          <div key={item.url} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', alignItems: 'center' }}>
                              <span class="badge badge-neutral" style={{ textTransform: 'capitalize', fontSize: '11px' }}>{item.marketplace}</span>
                              {item.priceText && <span class="badge badge-pass mono">{item.priceText}</span>}
                            </div>
                            <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', fontWeight: 500, lineHeight: '18px', color: 'var(--text)' }}>
                              {item.title} ↗
                            </a>
                            {item.snippet && <span class="meta" style={{ fontSize: '12px', lineHeight: '16px' }}>{item.snippet}</span>}
                            <button
                              type="button"
                              class="btn btn-ghost btn-sm"
                              style={{ alignSelf: 'flex-start', minHeight: '26px', fontSize: '12px', padding: '0 8px' }}
                              onClick={() => openHeadToHeadCompare(item.url, item.title, item.marketplace)}
                            >
                              Compare vs mine →
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : !liveListedLoading && fetchedBenchmarks.length === 0 ? (
                      <p class="meta" style={{ margin: 0 }}>
                        No fake mock products shown. Click any live marketplace search button above or paste a live product URL to benchmark against an actual listed product.
                      </p>
                    ) : null}

                    {result.evidence.keywordGaps.length > 0 && (
                      <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                        <div class="meta" style={{ marginBottom: '6px' }}>High-intent buyer keywords</div>
                        <div class="chip-group">
                          {result.evidence.keywordGaps.map((kw) => <span key={kw} class="badge badge-neutral">{kw}</span>)}
                        </div>
                      </div>
                    )}
                  </div>
                </details>

                <details class="card" style={{ padding: '16px' }}>
                  <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                    <span>Key bullets and highlights ({activeListing.bullets.length})</span>
                    <span class="meta">Expand</span>
                  </summary>
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(activeListing.bullets.map((b) => `• ${b}`).join('\n'), 'Bullets')}>
                        Copy bullets
                      </button>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                      {activeListing.bullets.map((b) => <li key={b}>{b}</li>)}
                    </ul>
                  </div>
                </details>

                <details class="card" style={{ padding: '16px' }}>
                  <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                    <span>Tags and backend search terms ({activeListing.tags.length} tags)</span>
                    <span class="meta">Expand</span>
                  </summary>
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(activeListing.tags.join(', '), 'Tags')}>
                        Copy tags
                      </button>
                      <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(activeListing.searchTerms, 'Search Terms')}>
                        Copy backend terms
                      </button>
                    </div>
                    <div class="chip-group">
                      {activeListing.tags.map((t) => <span key={t} class="badge badge-neutral">{t}</span>)}
                    </div>
                    <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                      <div class="meta">Backend search terms</div>
                      <p class="mono" style={{ margin: '4px 0 0', fontSize: '13px' }}>{activeListing.searchTerms}</p>
                    </div>
                  </div>
                </details>

                <details class="card" style={{ padding: '16px' }}>
                  <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                    <span>Short hook and full description</span>
                    <span class="meta">Expand</span>
                  </summary>
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(activeListing.longDescription, 'Description')}>
                        Copy description
                      </button>
                    </div>
                    <p style={{ margin: 0, fontWeight: 500 }}>{activeListing.shortDescription}</p>
                    <pre style={{ margin: 0, padding: '12px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)', whiteSpace: 'pre-wrap', fontFamily: 'var(--font-ui)', fontSize: '14px' }}>
                      {activeListing.longDescription}
                    </pre>
                  </div>
                </details>

                <details class="card" style={{ padding: '16px' }}>
                  <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                    <span>Attributes, SEO meta, and image alt-text</span>
                    <span class="meta">Expand</span>
                  </summary>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginTop: '12px' }}>
                    <div class="table-wrap">
                      <table class="table">
                        <thead>
                          <tr><th>Attribute</th><th>Value</th></tr>
                        </thead>
                        <tbody>
                          {activeListing.attributes.map((a) => (
                            <tr key={a.key}><td>{a.key}</td><td>{a.value}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                      <div>
                        <div class="meta">SEO title (≤60 chars)</div>
                        <div>{activeListing.seoMeta.seoTitle}</div>
                      </div>
                      <div>
                        <div class="meta">Meta description (≤160 chars)</div>
                        <div>{activeListing.seoMeta.metaDescription}</div>
                      </div>
                      <div>
                        <div class="meta">Alt-text suggestions</div>
                        <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                          {activeListing.altTextSuggestions.map((a) => <li key={a}>{a}</li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                </details>

                {activeListing.googleMerchant && (
                  <details class="card" open style={{ padding: '16px', borderColor: 'var(--primary)' }}>
                    <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none', gap: '8px', flexWrap: 'wrap' }}>
                      <span>Google Merchant Center &amp; AI Metadata Feed</span>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span class="badge badge-pass mono">{activeListing.googleMerchant.structured_title.digital_source_type}</span>
                        <span class="badge badge-neutral mono">70c mobile fold · ≤150c</span>
                      </div>
                    </summary>
                    <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <span class="meta">
                          Structured feed ready for Google Search, Shopping Ads &amp; Free Listings (zero ALL CAPS, zero promo claims, zero store URLs).
                        </span>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          onClick={() => copyText(JSON.stringify(activeListing.googleMerchant, null, 2), 'Google Merchant Feed JSON')}
                        >
                          Copy Google Feed JSON
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)' }}>
                          <div class="meta">structured_title (digital_source_type: {activeListing.googleMerchant.structured_title.digital_source_type})</div>
                          <div style={{ marginTop: '4px', fontWeight: 500 }}>{activeListing.googleMerchant.structured_title.content}</div>
                          <div class="meta mono" style={{ marginTop: '4px' }}>70c fold: {activeListing.googleMerchant.mobile_fold_preview}</div>
                        </div>
                        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)' }}>
                          <div class="meta">Categorization &amp; Product IDs</div>
                          <div style={{ marginTop: '4px' }}><strong>google_product_category:</strong> {activeListing.googleMerchant.google_product_category}</div>
                          <div><strong>product_type:</strong> {activeListing.googleMerchant.product_type}</div>
                          <div class="mono" style={{ marginTop: '4px', fontSize: '12px' }}>
                            brand: {activeListing.googleMerchant.brand} · gtin: {activeListing.googleMerchant.gtin || '—'} · mpn: {activeListing.googleMerchant.mpn} · identifier_exists: {String(activeListing.googleMerchant.identifier_exists)}
                          </div>
                        </div>
                      </div>

                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
                        <span><strong>color:</strong> {activeListing.googleMerchant.color}</span>
                        <span><strong>material:</strong> {activeListing.googleMerchant.material}</span>
                        <span><strong>gender:</strong> {activeListing.googleMerchant.gender}</span>
                        <span><strong>age_group:</strong> {activeListing.googleMerchant.age_group}</span>
                        <span><strong>condition:</strong> {activeListing.googleMerchant.condition}</span>
                        <span><strong>size:</strong> {activeListing.googleMerchant.size}</span>
                        <span><strong>size_type:</strong> {activeListing.googleMerchant.size_type}</span>
                        <span><strong>size_system:</strong> {activeListing.googleMerchant.size_system}</span>
                        <span><strong>item_group_id:</strong> <code class="mono">{activeListing.googleMerchant.item_group_id}</code></span>
                      </div>

                      <div class="table-wrap">
                        <table class="table">
                          <thead>
                            <tr><th>Section (product_detail)</th><th>Attribute Name</th><th>Attribute Value</th></tr>
                          </thead>
                          <tbody>
                            {activeListing.googleMerchant.product_detail.map((d, idx) => (
                              <tr key={`${d.section_name}-${d.attribute_name}-${idx}`}>
                                <td>{d.section_name}</td>
                                <td>{d.attribute_name}</td>
                                <td>{d.attribute_value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </details>
                )}

                {activeListing.optimizationPlan && (
                  <details class="card" style={{ padding: '16px' }}>
                    <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500, fontSize: '15px', listStyle: 'none' }}>
                      <span>Ranking playbook, image shot list &amp; conversion plan</span>
                      <span class="meta">{activeListing.optimizationPlan.algorithmName}</span>
                    </summary>
                    <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--subtle)', border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          <span class="mono meta">DIAGNOSIS · MOBILE FOLD {activeListing.optimizationPlan.mobileFoldChars}c</span>
                          <span class="badge badge-neutral">Focus: {activeListing.optimizationPlan.primaryLever}</span>
                        </div>
                        <p style={{ margin: 0, lineHeight: '19px' }}>{activeListing.optimizationPlan.diagnosis}</p>
                        <div class="meta" style={{ marginTop: '6px' }}>
                          Formula: {activeListing.optimizationPlan.titleFormula}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                        <div>
                          <div class="meta" style={{ marginBottom: '6px' }}>Keyword placement tiers</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div><strong>Primary (Title):</strong> {activeListing.optimizationPlan.keywordTiers.primary.join(', ')}</div>
                            <div><strong>Secondary (Bullets):</strong> {activeListing.optimizationPlan.keywordTiers.secondary.join(', ')}</div>
                            <div><strong>Long-tail (Backend/Tags):</strong> {activeListing.optimizationPlan.keywordTiers.longTail.join(', ')}</div>
                          </div>
                        </div>
                        <div>
                          <div class="meta" style={{ marginBottom: '6px' }}>Quality gate checks</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {activeListing.optimizationPlan.qualityChecks.map((qc) => (
                              <div key={qc.check} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                <span>{qc.check}</span>
                                <span class={qc.passed ? 'badge badge-pass' : 'badge badge-warn'}>
                                  {qc.passed ? 'Pass' : 'Review'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                        <div>
                          <div class="meta" style={{ marginBottom: '6px' }}>{activeListing.marketplaceName} image shot list</div>
                          <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            {activeListing.optimizationPlan.imageShotList.map((shot) => <li key={shot}>{shot}</li>)}
                          </ol>
                        </div>
                        <div>
                          <div class="meta" style={{ marginBottom: '6px' }}>Prioritised actions</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {activeListing.optimizationPlan.priorityActions.map((act, idx) => (
                              <div key={`${act.priority}-${idx}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                <span class={act.priority === 'P1' ? 'badge badge-warn mono' : 'badge badge-neutral mono'}>{act.priority}</span>
                                <span>{act.action}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </details>
                )}
              </div>

              {/* Sticky Output Action Bar */}
              <div class="studio-action-bar">
                <div style={{ fontSize: '13px' }}>
                  <strong style={{ fontWeight: 500 }}>{activeListing.marketplaceName}</strong> · Ready to auto-fill or export
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() => {
                      const payload = createAutoFillPayload({
                        ...activeListing,
                        title: editableTitles[activeListing.marketplace] ?? activeListing.title,
                      });
                      window.postMessage({ type: 'LISTLIFT_SYNC_PAYLOAD', payload }, '*');
                      try { localStorage.setItem('listlift_autofill_latest', JSON.stringify(payload)); } catch {}
                      setAutoFillHintOpen(true);
                      showToast(`Synced for ${activeListing.marketplaceName}!`);
                    }}
                  >
                    Send to Auto-Fill
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    onClick={() => {
                      const upload = buildMarketplaceUploadCsv({
                        ...activeListing,
                        title: editableTitles[activeListing.marketplace] ?? activeListing.title,
                      });
                      downloadFile(upload.content, upload.filename, upload.mime);
                    }}
                  >
                    Download CSV
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(activeCopyAll, `all ${activeListing.marketplaceName} fields`)}>
                    Copy all
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" onClick={createShareLink}>
                    Share link
                  </button>
                </div>
              </div>

              {autoFillHintOpen && (
                <div class="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderColor: 'var(--border-strong)' }}>
                  <div style={{ fontSize: '13px', lineHeight: '19px' }}>
                    <strong>Synced for {activeListing.marketplaceName}!</strong> Open your {activeListing.marketplaceName} Add Product tab and click the <strong>LL</strong> extension icon.{' '}
                    <span class="muted">Don&apos;t have the free extension yet?</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <a href="/autofill" class="btn btn-primary btn-sm">Install in 20s →</a>
                    <button type="button" class="btn btn-ghost btn-sm" onClick={() => setAutoFillHintOpen(false)}>Dismiss</button>
                  </div>
                </div>
              )}

              {shareUrl && (
                <div class="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ fontWeight: 500 }}>Read-only share link:</strong>{' '}
                    <a href={shareUrl} target="_blank" rel="noopener">{shareUrl.slice(0, 60)}…</a>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" onClick={() => copyText(shareUrl, 'Share URL')}>
                    Copy link
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {toast && <div class="ll-toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}
