import { useEffect, useState } from 'preact/hooks';
import { createAutoFillPayload, type GoogleMerchantData, type MarketplaceListingOutput } from '@listlift/core';
import { apiFetch } from '../../lib/apiClient';

interface SharedListingData {
  marketplace?: string;
  marketplaceName: string;
  sku: string;
  title: string;
  shortDescription: string;
  longDescription: string;
  bullets: string[];
  tags: string[];
  searchTerms?: string;
  seoMeta?: { seoTitle?: string; metaDescription?: string };
  googleMerchant?: GoogleMerchantData;
  score: { score: number; grade: string };
  formattedCopyAll: string;
  categorySuggestion?: string;
  altTextSuggestions?: string[];
}

interface SharedPayload {
  id: string;
  productName: string;
  expiry: string;
  createdAt?: number;
  listing: SharedListingData;
}

const EXPIRY_MS: Record<string, number> = {
  '24h': 24 * 3600 * 1000,
  '7d': 7 * 24 * 3600 * 1000,
};

export default function ShareViewer() {
  const [data, setData] = useState<SharedPayload | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadFromHash = async () => {
      const rawHash = window.location.hash.replace(/^#/, '').trim();
      if (!rawHash) {
        if (active) {
          setData(null);
          setStatusError(null);
        }
        return;
      }

      setStatusError(null);

      // 1) Server-stored slug format: #s=<slug> or #<alphanumeric-slug>
      const slugMatch = rawHash.match(/^(?:s=)?([a-z0-9]{4,16}-[a-z0-9]{3,10})$/i);
      if (slugMatch?.[1]) {
        const slug = slugMatch[1];
        setLoading(true);
        try {
          const res = await apiFetch(`/api/v1/listings/${encodeURIComponent(slug)}`);
          if (!active) return;
          if (res.status === 410) {
            setData(null);
            setStatusError('This shared listing link has expired.');
            return;
          }
          if (!res.ok) {
            setData(null);
            setStatusError('Shared listing not found or unavailable.');
            return;
          }
          const body = (await res.json()) as {
            id?: string;
            payload?: SharedListingData & { productName?: string; expiry?: string };
            expiresAt?: string | null;
          };
          const listingObj = body.payload;
          if (!listingObj || typeof listingObj.title !== 'string') {
            setData(null);
            setStatusError('Shared listing payload is unreadable.');
            return;
          }
          const expiryLabel = body.expiresAt ? new Date(body.expiresAt).toLocaleDateString() : 'Never';
          setData({
            id: body.id || slug,
            productName: listingObj.productName || listingObj.title,
            expiry: expiryLabel,
            listing: listingObj,
          });
        } catch {
          if (active) {
            setData(null);
            setStatusError('Could not load shared listing right now.');
          }
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // 2) Client-encoded base64 format: #data=<b64> or #<b64>
      const encoded = rawHash.startsWith('data=') ? rawHash.slice(5) : rawHash;
      try {
        const json = decodeURIComponent(escape(atob(encoded)));
        const parsed = JSON.parse(json) as SharedPayload;
        if (!parsed?.listing?.title) throw new Error('Invalid');
        const ttl = EXPIRY_MS[parsed.expiry];
        if (ttl && typeof parsed.createdAt === 'number' && Date.now() - parsed.createdAt > ttl) {
          if (active) {
            setData(null);
            setStatusError('This shared listing link has expired.');
          }
          return;
        }
        if (active) setData(parsed);
      } catch {
        if (active) {
          setData(null);
          setStatusError('This share link appears invalid or corrupted.');
        }
      }
    };

    void loadFromHash();
    const onHash = () => void loadFromHash();
    window.addEventListener('hashchange', onHash);
    return () => {
      active = false;
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // ignore
    }
  };

  const sendToAutoFill = () => {
    if (!data?.listing) return;
    const l = data.listing;
    const payload = l.marketplace
      ? createAutoFillPayload(l as unknown as MarketplaceListingOutput)
      : {
          version: '1.0' as const,
          marketplace: 'custom',
          marketplaceName: l.marketplaceName,
          sku: l.sku,
          title: l.title,
          shortDescription: l.shortDescription,
          longDescription: l.longDescription,
          bullets: l.bullets,
          tags: l.tags,
          searchTerms: l.searchTerms ?? '',
          seoTitle: l.seoMeta?.seoTitle ?? '',
          metaDescription: l.seoMeta?.metaDescription ?? '',
        };
    window.postMessage({ type: 'LISTLIFT_SYNC_PAYLOAD', payload }, '*');
    try {
      localStorage.setItem('listlift_autofill_latest', JSON.stringify(payload));
    } catch {}
    setCopied('autofill');
    setTimeout(() => setCopied(null), 2000);
  };

  if (loading) {
    return (
      <div class="card">
        <p class="muted" style={{ margin: 0 }}>Loading shared listing…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div class="card">
        <h2>{statusError ? statusError : 'No shared listing loaded'}</h2>
        <p class="muted">
          Open a share link generated from <a href="/studio">Listing Studio</a> to view and copy a client-ready listing here.
        </p>
      </div>
    );
  }

  const l = data.listing;
  return (
    <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <span class="badge badge-pass">{l.marketplaceName} · Score {l.score.score}/100 ({l.score.grade})</span>
          <h1 style={{ margin: '8px 0 0', fontSize: '1.5rem' }}>{data.productName}</h1>
          <div class="muted mono" style={{ fontSize: '0.82rem' }}>SKU: {l.sku} · Read-only share (expires: {data.expiry})</div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" class="btn btn-secondary" onClick={sendToAutoFill}>
            {copied === 'autofill' ? 'Synced to Auto-Fill!' : 'Send to Auto-Fill'}
          </button>
          <button type="button" class="btn btn-primary" onClick={() => copy(l.formattedCopyAll, 'all')}>
            {copied === 'all' ? 'Copied all!' : 'Copy all fields'}
          </button>
        </div>
      </div>

      <div class="card" style={{ background: 'var(--bg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <strong>Title</strong>
          <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(l.title, 'title')}>
            {copied === 'title' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p style={{ margin: 0 }}>{l.title}</p>
      </div>

      <div class="card" style={{ background: 'var(--bg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <strong>Bullets</strong>
          <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(l.bullets.join('\n'), 'bullets')}>
            {copied === 'bullets' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <ul style={{ margin: 0, paddingLeft: '18px' }}>
          {l.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>
      </div>

      <div class="card" style={{ background: 'var(--bg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <strong>Description</strong>
          <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(l.longDescription, 'desc')}>
            {copied === 'desc' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'var(--font-ui)', fontSize: '0.9rem' }}>
          {l.longDescription}
        </pre>
      </div>

      <div class="card" style={{ background: 'var(--bg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <strong>Tags ({l.tags.length})</strong>
          <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(l.tags.join(', '), 'tags')}>
            {copied === 'tags' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div class="chip-group">
          {l.tags.map((t) => <span key={t} class="badge badge-neutral">{t}</span>)}
        </div>
      </div>

      {l.searchTerms && (
        <div class="card" style={{ background: 'var(--bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <strong>Backend Search Terms</strong>
            <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(l.searchTerms ?? '', 'searchTerms')}>
              {copied === 'searchTerms' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p class="mono" style={{ margin: 0, fontSize: '0.88rem' }}>{l.searchTerms}</p>
        </div>
      )}

      {(l.seoMeta?.seoTitle || l.seoMeta?.metaDescription) && (
        <div class="card" style={{ background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <strong>SEO Metadata</strong>
          {l.seoMeta.seoTitle && <div style={{ fontSize: '0.9rem' }}><span class="meta">SEO Title:</span> {l.seoMeta.seoTitle}</div>}
          {l.seoMeta.metaDescription && <div style={{ fontSize: '0.9rem' }}><span class="meta">Meta Description:</span> {l.seoMeta.metaDescription}</div>}
        </div>
      )}

      {l.googleMerchant && (
        <div class="card" style={{ background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.88rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong>Google Merchant Center Feed ({l.googleMerchant.structured_title.digital_source_type})</strong>
            <button type="button" class="btn btn-secondary btn-sm" onClick={() => copy(JSON.stringify(l.googleMerchant, null, 2), 'gmc')}>
              {copied === 'gmc' ? 'Copied JSON!' : 'Copy GMC JSON'}
            </button>
          </div>
          <div><span class="meta">google_product_category:</span> {l.googleMerchant.google_product_category}</div>
          <div><span class="meta">product_type:</span> {l.googleMerchant.product_type}</div>
          <div class="mono" style={{ fontSize: '0.82rem' }}>
            brand: {l.googleMerchant.brand} · mpn: {l.googleMerchant.mpn} · gtin: {l.googleMerchant.gtin || '—'} · identifier_exists: {String(l.googleMerchant.identifier_exists)} · gender: {l.googleMerchant.gender} · age_group: {l.googleMerchant.age_group} · item_group_id: {l.googleMerchant.item_group_id}
          </div>
        </div>
      )}
    </div>
  );
}
