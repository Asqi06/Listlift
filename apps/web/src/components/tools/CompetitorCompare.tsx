import { useEffect, useState } from 'preact/hooks';
import { getAllMarketplaceSkills, type MarketplaceId } from '@listlift/skills';
import {
  compareTwoListings,
  type HeadToHeadListingInput,
  type LiveFetchedProduct,
} from '@listlift/core';
import ScoreRing from '../lift/ScoreRing';
import { apiFetch } from '../../lib/apiClient';

const SKILLS = getAllMarketplaceSkills();

interface SideDraft {
  label: string;
  url: string;
  marketplace: MarketplaceId;
  title: string;
  price: string;
  currency: string;
  bulletsText: string;
  description: string;
  tagsText: string;
  searchTerms: string;
  seoTitle: string;
  metaDescription: string;
  imageCount: number;
  fetchBadge: string | null;
  fetchError: string | null;
  loading: boolean;
}

function emptyDraft(label: string, marketplace: MarketplaceId): SideDraft {
  return {
    label,
    url: '',
    marketplace,
    title: '',
    price: '',
    currency: marketplace === 'flipkart' || marketplace === 'meesho' ? 'INR' : 'USD',
    bulletsText: '',
    description: '',
    tagsText: '',
    searchTerms: '',
    seoTitle: '',
    metaDescription: '',
    imageCount: 0,
    fetchBadge: null,
    fetchError: null,
    loading: false,
  };
}

function toCompareInput(d: SideDraft): HeadToHeadListingInput {
  return {
    label: d.label,
    url: d.url.trim() || undefined,
    marketplace: d.marketplace,
    title: d.title.trim(),
    price: d.price.trim() ? Number(d.price) : undefined,
    currency: d.currency || 'USD',
    description: d.description.trim(),
    bullets: d.bulletsText.split('\n').map((s) => s.trim()).filter(Boolean),
    tags: d.tagsText.split(',').map((s) => s.trim()).filter(Boolean),
    searchTerms: d.searchTerms.trim(),
    seoTitle: d.seoTitle.trim(),
    metaDescription: d.metaDescription.trim(),
    imageCount: d.imageCount,
  };
}

export default function CompetitorCompare() {
  const [sideA, setSideA] = useState<SideDraft>(() => emptyDraft('Listing A (Yours)', 'amazon'));
  const [sideB, setSideB] = useState<SideDraft>(() => emptyDraft('Listing B (Competitor)', 'amazon'));
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const fetchSideFromUrl = async (side: 'A' | 'B', urlOverride?: string) => {
    const draft = side === 'A' ? sideA : sideB;
    const setDraft = side === 'A' ? setSideA : setSideB;
    const targetUrl = (urlOverride ?? draft.url).trim();
    if (!targetUrl.startsWith('https://')) {
      setDraft((prev) => ({
        ...prev,
        fetchError: 'Paste a full https:// URL from any marketplace or custom website.',
      }));
      return;
    }

    setDraft((prev) => ({ ...prev, url: targetUrl, loading: true, fetchError: null, fetchBadge: null }));
    try {
      const res = await apiFetch('/api/v1/fetch-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = (await res.json()) as { product?: LiveFetchedProduct; error?: string };
      const prod = data.product;
      if (!res.ok || !prod) {
        setDraft((prev) => ({
          ...prev,
          loading: false,
          fetchError: data.error || 'Could not reach this URL.',
        }));
        return;
      }

      if (!prod.ok) {
        setDraft((prev) => ({
          ...prev,
          loading: false,
          marketplace: prod.detectedMarketplace,
          fetchBadge: `Blocked by ${prod.hostname}`,
          fetchError:
            prod.warning ||
            'This portal blocked automated server fetch. Paste the listing title, bullets, and description manually below, scoring still runs 100% accurately.',
        }));
        return;
      }

      setDraft((prev) => ({
        ...prev,
        loading: false,
        marketplace: prod.detectedMarketplace,
        title: prod.title || '',
        price: prod.price !== undefined ? String(prod.price) : '',
        currency: prod.currency || prev.currency,
        description: prod.description || '',
        bulletsText: prod.bullets.join('\n'),
        tagsText: prod.tags.join(', '),
        searchTerms: '',
        seoTitle: prod.seoTitle || '',
        metaDescription: prod.metaDescription || '',
        imageCount: prod.imageCount,
        fetchBadge: `Live · ${prod.extractionMethod.replace('_', ' ')} (${prod.hostname})`,
        fetchError: null,
      }));
      showToast(`Fetched live product from ${prod.hostname}`);
    } catch {
      setDraft((prev) => ({
        ...prev,
        loading: false,
        fetchError: 'Network error fetching URL. Paste the listing details manually below.',
      }));
    }
  };

  // Support seamless handoff from Listing Studio ("Compare vs Mine") or URL query params
  useEffect(() => {
    try {
      const rawSeed = sessionStorage.getItem('ll_compare_seed');
      if (rawSeed) {
        sessionStorage.removeItem('ll_compare_seed');
        const seed = JSON.parse(rawSeed) as {
          listingA?: {
            label?: string;
            marketplace?: MarketplaceId;
            title?: string;
            description?: string;
            bullets?: string[];
            tags?: string[];
            searchTerms?: string;
            seoTitle?: string;
            metaDescription?: string;
          };
          urlB?: string;
          titleB?: string;
          marketplaceB?: MarketplaceId;
        };
        if (seed.listingA) {
          setSideA((prev) => ({
            ...prev,
            label: seed.listingA?.label || prev.label,
            marketplace: seed.listingA?.marketplace || prev.marketplace,
            title: seed.listingA?.title || '',
            description: seed.listingA?.description || '',
            bulletsText: (seed.listingA?.bullets ?? []).join('\n'),
            tagsText: (seed.listingA?.tags ?? []).join(', '),
            searchTerms: seed.listingA?.searchTerms || '',
            seoTitle: seed.listingA?.seoTitle || '',
            metaDescription: seed.listingA?.metaDescription || '',
            fetchBadge: 'Loaded from Listing Studio',
          }));
        }
        if (seed.urlB && seed.urlB.startsWith('https://')) {
          void fetchSideFromUrl('B', seed.urlB);
        } else if (seed.titleB) {
          setSideB((prev) => ({
            ...prev,
            title: seed.titleB || '',
            marketplace: seed.marketplaceB || prev.marketplace,
          }));
        }
      }
      const params = new URLSearchParams(window.location.search);
      const urlA = params.get('urlA');
      const urlB = params.get('urlB');
      if (urlA && urlA.startsWith('https://')) void fetchSideFromUrl('A', urlA);
      if (urlB && urlB.startsWith('https://')) void fetchSideFromUrl('B', urlB);
    } catch {}
  }, []);

  const canCompare = sideA.title.trim().length >= 3 && sideB.title.trim().length >= 3;
  const comparison = canCompare
    ? compareTwoListings(toCompareInput(sideA), toCompareInput(sideB))
    : null;

  const renderSideEditor = (
    side: 'A' | 'B',
    draft: SideDraft,
    setDraft: (fn: (prev: SideDraft) => SideDraft) => void,
  ) => (
    <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '15px' }}>{draft.label}</strong>
        {draft.fetchBadge && (
          <span class={draft.fetchError ? 'badge badge-warn' : 'badge badge-pass'} style={{ fontSize: '11px' }}>
            {draft.fetchBadge}
          </span>
        )}
      </div>

      {/* Live URL Fetch Bar (Any Marketplace OR Custom Website) */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <input
          class="input"
          style={{ flex: '1 1 200px', fontSize: '13px' }}
          aria-label={`${draft.label} URL`}
          value={draft.url}
          placeholder="Paste live URL (Amazon, Flipkart, Shopify, Etsy, or any website)…"
          onInput={(e) => setDraft((p) => ({ ...p, url: (e.target as HTMLInputElement).value }))}
        />
        <button
          type="button"
          class="btn btn-primary btn-sm"
          disabled={draft.loading}
          onClick={() => void fetchSideFromUrl(side)}
        >
          {draft.loading ? 'Fetching…' : 'Fetch live'}
        </button>
      </div>

      {draft.fetchError && (
        <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'var(--warning-soft, rgba(245,158,11,0.12))', color: 'var(--text)', fontSize: '12.5px', lineHeight: '17px' }}>
          {draft.fetchError}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 1.3fr) minmax(80px, 0.9fr) minmax(92px, 0.85fr)', gap: '8px', alignItems: 'end' }}>
        <div class="field">
          <label for={`cmp-mp-${side}`}>Marketplace</label>
          <select
            id={`cmp-mp-${side}`}
            class="select"
            value={draft.marketplace}
            onChange={(e) => setDraft((p) => ({ ...p, marketplace: (e.target as HTMLSelectElement).value as MarketplaceId }))}
          >
            {SKILLS.map((s) => (
              <option key={s.marketplace} value={s.marketplace}>{s.display_name}</option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for={`cmp-price-${side}`}>Price</label>
          <input
            id={`cmp-price-${side}`}
            type="number"
            min="0"
            step="0.01"
            class="input mono"
            value={draft.price}
            placeholder="499"
            onInput={(e) => setDraft((p) => ({ ...p, price: (e.target as HTMLInputElement).value }))}
          />
        </div>
        <div class="field">
          <label for={`cmp-cur-${side}`}>Cur</label>
          <select
            id={`cmp-cur-${side}`}
            class="select"
            value={draft.currency}
            onChange={(e) => setDraft((p) => ({ ...p, currency: (e.target as HTMLSelectElement).value }))}
          >
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="GBP">GBP</option>
            <option value="EUR">EUR</option>
            <option value="CAD">CAD</option>
            <option value="AUD">AUD</option>
            <option value="SGD">SGD</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label for={`cmp-title-${side}`}>Product Title *</label>
        <input
          id={`cmp-title-${side}`}
          class="input"
          value={draft.title}
          placeholder="Paste or fetch live product title…"
          onInput={(e) => setDraft((p) => ({ ...p, title: (e.target as HTMLInputElement).value }))}
        />
      </div>

      <div class="field">
        <label for={`cmp-bul-${side}`}>Bullets / Highlights (one per line)</label>
        <textarea
          id={`cmp-bul-${side}`}
          class="textarea"
          rows={3}
          value={draft.bulletsText}
          placeholder="Paste bullet points (one per line)…"
          onInput={(e) => setDraft((p) => ({ ...p, bulletsText: (e.target as HTMLTextAreaElement).value }))}
        />
      </div>

      <div class="field">
        <label for={`cmp-desc-${side}`}>Description</label>
        <textarea
          id={`cmp-desc-${side}`}
          class="textarea"
          rows={3}
          value={draft.description}
          placeholder="Paste product description…"
          onInput={(e) => setDraft((p) => ({ ...p, description: (e.target as HTMLTextAreaElement).value }))}
        />
      </div>

      <div class="field">
        <label for={`cmp-tags-${side}`}>Tags / Keywords (comma-separated)</label>
        <input
          id={`cmp-tags-${side}`}
          class="input"
          value={draft.tagsText}
          placeholder="e.g. cotton kurta, indigo kurta, office wear"
          onInput={(e) => setDraft((p) => ({ ...p, tagsText: (e.target as HTMLInputElement).value }))}
        />
      </div>

      <div class="field">
        <label for={`cmp-search-${side}`}>Backend Search Terms (optional)</label>
        <input
          id={`cmp-search-${side}`}
          class="input"
          value={draft.searchTerms}
          placeholder="Amazon/Flipkart backend search terms"
          onInput={(e) => setDraft((p) => ({ ...p, searchTerms: (e.target as HTMLInputElement).value }))}
        />
      </div>

      {(draft.marketplace === 'shopify' || draft.marketplace === 'custom' || draft.seoTitle || draft.metaDescription) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div class="field">
            <label for={`cmp-seot-${side}`}>SEO Title (≤60c)</label>
            <input
              id={`cmp-seot-${side}`}
              class="input"
              value={draft.seoTitle}
              onInput={(e) => setDraft((p) => ({ ...p, seoTitle: (e.target as HTMLInputElement).value }))}
            />
          </div>
          <div class="field">
            <label for={`cmp-seod-${side}`}>Meta Description (≤155c)</label>
            <input
              id={`cmp-seod-${side}`}
              class="input"
              value={draft.metaDescription}
              onInput={(e) => setDraft((p) => ({ ...p, metaDescription: (e.target as HTMLInputElement).value }))}
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Quick Action Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <span class="meta">
          Compare ANY 2 live listings across Amazon, Flipkart, Meesho, Shopify, Etsy, eBay, Walmart, Shopee, or custom-coded websites.
        </span>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            onClick={() => {
              setSideA({
                ...emptyDraft('Listing A (Unoptimized Raw Draft)', 'flipkart'),
                title: 'Best seller cotton kurta blue free delivery!!!',
                price: '1299',
                currency: 'INR',
                bulletsText: 'Good cotton fabric\nBest price',
                description: 'Nice blue cotton kurta for women. Lowest price.',
                tagsText: 'kurta, blue',
              });
              setSideB({
                ...emptyDraft('Listing B (ListLift Optimized)', 'flipkart'),
                title: 'Jaipur Loom Women Pure Cotton Indigo Block Print Straight Kurta (Indigo Blue, Size M, Pack of 1)',
                price: '1199',
                currency: 'INR',
                bulletsText: [
                  'Breathable pure cotton fabric: 100% handloom cotton keeps you cool through long office and summer hours.',
                  'Artisanal indigo block print: Traditional hand-stamped motif with neat 3/4 sleeves and functional side pocket.',
                  'Exact sizing & pack: Supplied as Pack of 1 straight-cut kurta in Size M for consistent drape.',
                  'Versatile Indian wear: Ideal for office, college, daily wear, and light festive gatherings.',
                  'Simple wash care: Gentle cold hand wash preserves the natural indigo tone.',
                ].join('\n'),
                description:
                  'Jaipur Loom Women Pure Cotton Indigo Block Print Straight Kurta in Indigo Blue (Size M, Pack of 1) combines breathable all-day cotton comfort with clean everyday tailoring. Includes 1 straight kurta with 3/4 sleeves and side pocket. Cold hand wash separately to keep colors crisp.',
                tagsText: 'cotton kurti for women, indigo straight kurta, office wear ethnic kurta, handloom summer kurti, daily wear kurta',
              });
              showToast('Loaded Raw vs Optimized Flipkart comparison');
            }}
          >
            Load Raw vs Optimized Demo
          </button>
          {(sideA.title || sideB.title) && (
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onClick={() => {
                setSideA(emptyDraft('Listing A (Yours)', 'amazon'));
                setSideB(emptyDraft('Listing B (Competitor)', 'amazon'));
              }}
            >
              Clear both
            </button>
          )}
        </div>
      </div>

      {/* Side-by-Side Inputs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', alignItems: 'start' }}>
        {renderSideEditor('A', sideA, setSideA)}
        {renderSideEditor('B', sideB, setSideB)}
      </div>

      {/* Head-to-Head Verdict & Diff */}
      {comparison ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} aria-live="polite">
          {/* Winner Banner */}
          <div
            class="card-elevated"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '20px',
              borderColor: comparison.winner === 'A' ? 'rgba(34,197,94,0.45)' : comparison.winner === 'B' ? 'var(--primary)' : 'var(--border-strong)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
              <ScoreRing score={comparison.scoreA.score} size={78} label="Listing A" />
              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--muted)' }}>VS</div>
              <ScoreRing score={comparison.scoreB.score} size={78} label="Listing B" />
              <div style={{ maxWidth: '46ch' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <span class={comparison.winner === 'A' ? 'badge badge-pass' : comparison.winner === 'B' ? 'badge badge-warn' : 'badge badge-neutral'}>
                    {comparison.winner === 'A'
                      ? `Winner: ${sideA.label} (+${comparison.scoreDelta} pts)`
                      : comparison.winner === 'B'
                        ? `Winner: ${sideB.label} (+${Math.abs(comparison.scoreDelta)} pts)`
                        : 'Head-to-Head Tie'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '14px', lineHeight: '20px' }}>{comparison.verdict}</p>
              </div>
            </div>

            <a
              href={`/studio?m=${sideA.marketplace}&q=${encodeURIComponent(
                `${sideA.title.slice(0, 70)} ${comparison.keywordsOnlyInB.slice(0, 3).join(' ')}`.trim(),
              )}`}
              class="btn btn-primary btn-sm"
            >
              Generate superior listing in Studio →
            </a>
          </div>

          {/* Field-by-Field Matrix */}
          <div class="card">
            <strong style={{ display: 'block', marginBottom: '12px', fontSize: '15px' }}>
              Field-by-field ranking comparison
            </strong>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Ranking Factor</th>
                    <th>{sideA.label}</th>
                    <th>{sideB.label}</th>
                    <th>Edge</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.metrics.map((row) => (
                    <tr key={row.metric}>
                      <td>
                        <strong>{row.metric}</strong>
                        <div class="meta" style={{ fontSize: '11.5px' }}>{row.note}</div>
                      </td>
                      <td class="mono" style={{ fontSize: '13px' }}>{row.valueA}</td>
                      <td class="mono" style={{ fontSize: '13px' }}>{row.valueB}</td>
                      <td>
                        <span class={row.winner === 'A' ? 'badge badge-pass' : row.winner === 'B' ? 'badge badge-warn' : 'badge badge-neutral'}>
                          {row.winner === 'A' ? 'Listing A' : row.winner === 'B' ? 'Listing B' : 'Tie'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Keyword Gaps + Action Plan */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <strong style={{ fontSize: '14px' }}>Keywords in Listing B missing from Listing A</strong>
              <div class="chip-group">
                {comparison.keywordsOnlyInB.length > 0 ? (
                  comparison.keywordsOnlyInB.map((kw) => <span key={kw} class="badge badge-warn">{kw}</span>)
                ) : (
                  <span class="badge badge-pass">Listing A already covers all of Listing B&apos;s key terms!</span>
                )}
              </div>
              {comparison.keywordsOnlyInA.length > 0 && (
                <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                  <div class="meta" style={{ marginBottom: '6px' }}>Unique keywords only in Listing A</div>
                  <div class="chip-group">
                    {comparison.keywordsOnlyInA.map((kw) => <span key={kw} class="badge badge-neutral">{kw}</span>)}
                  </div>
                </div>
              )}
            </div>

            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <strong style={{ fontSize: '14px' }}>How Listing A can outrank Listing B</strong>
              <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px', lineHeight: '19px' }}>
                {comparison.actionsForAToWin.map((act) => <li key={act}>{act}</li>)}
              </ol>
            </div>
          </div>
        </div>
      ) : (
        <div class="card" style={{ textAlign: 'center', padding: '24px' }}>
          <p class="muted" style={{ margin: 0, fontSize: '14px' }}>
            Fetch two live product URLs above (or click <strong>Load Raw vs Optimized Demo</strong>) to see the full side-by-side ranking comparison.
          </p>
        </div>
      )}

      {toast && <div class="ll-toast" role="status">{toast}</div>}
    </div>
  );
}
