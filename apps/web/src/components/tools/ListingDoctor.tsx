import { useState } from 'preact/hooks';
import { getAllMarketplaceSkills, type MarketplaceId } from '@listlift/skills';
import { diagnoseAndHealListing, type ListingDoctorResult } from '@listlift/core';
import MarketplaceLogo from '../lift/MarketplaceLogo';
import ScoreRing from '../lift/ScoreRing';
import { trackEvent } from '../../lib/analytics';
import { apiFetch } from '../../lib/apiClient';

const SKILLS = getAllMarketplaceSkills();

const BROKEN_SAMPLE = {
  title: 'Gold heart studs best seller 100% guaranteed women earrings free shipping!!!',
  description: 'Nice gold earrings for women. Very good quality and cheap price. Buy now.',
  bullets: 'Best seller jewelry\n100% guaranteed shine',
  tags: 'earrings, gold',
};

export default function ListingDoctor() {
  const [marketplace, setMarketplace] = useState<MarketplaceId>('amazon');
  const [liveUrl, setLiveUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [title, setTitle] = useState(BROKEN_SAMPLE.title);
  const [description, setDescription] = useState(BROKEN_SAMPLE.description);
  const [bulletsText, setBulletsText] = useState(BROKEN_SAMPLE.bullets);
  const [tagsText, setTagsText] = useState(BROKEN_SAMPLE.tags);
  const [brand, setBrand] = useState('');
  const [searchTerms, setSearchTerms] = useState('');
  const [material, setMaterial] = useState('Brass with gold-tone finish');
  const [sizeOrQuantity, setSizeOrQuantity] = useState('1 Pair (Lightweight 6g)');
  const [report, setReport] = useState<ListingDoctorResult | null>(() =>
    diagnoseAndHealListing({
      marketplace: 'amazon',
      title: BROKEN_SAMPLE.title,
      description: BROKEN_SAMPLE.description,
      bullets: BROKEN_SAMPLE.bullets.split('\n'),
      tags: BROKEN_SAMPLE.tags.split(',').map((s) => s.trim()),
      material: 'Brass with gold-tone finish',
      sizeOrQuantity: '1 Pair (Lightweight 6g)',
    }),
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const fetchFromUrl = async (e: Event) => {
    e.preventDefault();
    if (!liveUrl.trim().startsWith('http')) {
      showToast('Paste a valid https:// product listing URL');
      return;
    }
    setFetchingUrl(true);
    try {
      const res = await apiFetch('/api/v1/fetch-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: liveUrl.trim() }),
      });
      const data = (await res.json()) as {
        product?: {
          ok: boolean;
          detectedMarketplace: MarketplaceId;
          extractionMethod: string;
          title: string;
          description: string;
          bullets: string[];
          tags: string[];
          brand: string;
          warning?: string;
        };
        error?: string;
      };
      const prod = data.product;
      if (prod?.ok && prod.title) {
        setMarketplace(prod.detectedMarketplace);
        setTitle(prod.title);
        setDescription(prod.description || '');
        setBulletsText(prod.bullets.length > 0 ? prod.bullets.join('\n') : '');
        setTagsText(prod.tags.length > 0 ? prod.tags.join(', ') : '');
        setBrand(prod.brand || '');
        setSearchTerms('');
        setMaterial('');
        setSizeOrQuantity('');
        const healed = diagnoseAndHealListing({
          marketplace: prod.detectedMarketplace,
          sourceUrl: liveUrl.trim(),
          title: prod.title,
          description: prod.description || '',
          bullets: prod.bullets,
          tags: prod.tags,
          brand: prod.brand || undefined,
        });
        setReport(healed);
        showToast(`Fetched live product (${prod.extractionMethod.replace('_', ' ')}) & ran Listing Doctor`);
      } else {
        showToast(prod?.warning || data.error || 'Store blocked automated fetch, paste your title & description below to heal instantly');
      }
    } catch {
      showToast('Could not fetch URL, paste your listing text below');
    } finally {
      setFetchingUrl(false);
    }
  };

  const runDoctor = (e: Event) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      showToast('Enter at least 2 characters in Title before healing');
      return;
    }
    const out = diagnoseAndHealListing({
      marketplace,
      sourceUrl: liveUrl.trim() || undefined,
      title: title.trim(),
      description: description.trim(),
      bullets: bulletsText.split('\n').map((s) => s.trim()).filter(Boolean),
      tags: tagsText.split(',').map((s) => s.trim()).filter(Boolean),
      searchTerms: searchTerms.trim(),
      brand: brand.trim() || undefined,
      material: material.trim(),
      sizeOrQuantity: sizeOrQuantity.trim(),
    });
    setReport(out);
    trackEvent('result_view', { tool: 'listing_doctor', market: marketplace, delta: out.scoreDelta });
    showToast(`Healed listing: ${out.beforeScore.score} → ${out.afterScore.score}/100`);
  };

  const sendToAutoFill = () => {
    if (!report) return;
    window.postMessage({ type: 'LISTLIFT_SYNC_PAYLOAD', payload: report.autoFillPayload }, '*');
    try {
      localStorage.setItem('listlift_autofill_latest', JSON.stringify(report.autoFillPayload));
    } catch {}
    trackEvent('autofill_click', { source: 'listing_doctor', market: marketplace });
    showToast(`Synced healed ${report.marketplaceName} listing to Auto-Fill! Click the LL icon inside your portal.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Live URL Quick Import */}
      <form onSubmit={fetchFromUrl} class="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <input
          type="url"
          class="input"
          value={liveUrl}
          onInput={(e) => setLiveUrl((e.target as HTMLInputElement).value)}
          placeholder="Paste a live product URL (e.g. https://www.amazon.com/dp/... or Shopify product URL)"
          style={{ flex: '1 1 280px' }}
        />
        <button type="submit" class="btn btn-secondary" disabled={fetchingUrl}>
          {fetchingUrl ? 'Fetching listing…' : 'Import & Diagnose URL'}
        </button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
        {/* Left: Current Draft Input */}
        <form onSubmit={runDoctor} class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <div class="meta" style={{ marginBottom: '8px' }}>Target marketplace</div>
            <div class="chip-group" role="group" aria-label="Marketplace">
              {SKILLS.map((s) => (
                <button
                  key={s.marketplace}
                  type="button"
                  class="chip"
                  aria-pressed={marketplace === s.marketplace}
                  aria-label={s.display_name}
                  title={s.display_name}
                  onClick={() => setMarketplace(s.marketplace)}
                >
                  <MarketplaceLogo id={s.marketplace} height={17} />
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span class="meta">Demo broken listing loaded, replace with your own anytime:</span>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              style={{ minHeight: '28px', fontSize: '12px', padding: '0 10px' }}
              onClick={() => {
                setLiveUrl('');
                setTitle('');
                setDescription('');
                setBulletsText('');
                setTagsText('');
                setBrand('');
                setSearchTerms('');
                setMaterial('');
                setSizeOrQuantity('');
                setReport(null);
                showToast('Cleared sample, paste your own listing');
              }}
            >
              Clear sample &amp; paste yours
            </button>
          </div>

          <div class="field">
            <label for="doc-title">Current listing title</label>
            <input id="doc-title" class="input" value={title} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
          </div>

          <div class="field">
            <label for="doc-desc">Current description</label>
            <textarea id="doc-desc" class="textarea" rows={3} value={description} onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <div class="field">
              <label for="doc-brand">Brand name</label>
              <input id="doc-brand" class="input" placeholder="e.g. Aura Studio" value={brand} onInput={(e) => setBrand((e.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label for="doc-mat">Verified material</label>
              <input id="doc-mat" class="input" value={material} onInput={(e) => setMaterial((e.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label for="doc-size">Size / pack count</label>
              <input id="doc-size" class="input" value={sizeOrQuantity} onInput={(e) => setSizeOrQuantity((e.target as HTMLInputElement).value)} />
            </div>
          </div>

          <div class="field">
            <label for="doc-bul">Current bullets (one per line)</label>
            <textarea id="doc-bul" class="textarea" rows={2} value={bulletsText} onInput={(e) => setBulletsText((e.target as HTMLTextAreaElement).value)} />
          </div>

          <div class="field">
            <label for="doc-tags">Current tags / keywords</label>
            <input id="doc-tags" class="input" value={tagsText} onInput={(e) => setTagsText((e.target as HTMLInputElement).value)} />
          </div>

          <div class="field">
            <label for="doc-search">Current backend search terms (optional)</label>
            <input id="doc-search" class="input" placeholder="Existing Amazon/Flipkart backend terms to deduplicate" value={searchTerms} onInput={(e) => setSearchTerms((e.target as HTMLInputElement).value)} />
          </div>

          <button type="submit" class="btn btn-primary" style={{ width: '100%' }}>
            Diagnose &amp; 1-Click Heal Listing
          </button>
        </form>

        {/* Right: Diagnosis + Healed Output + 1-Click Re-Fill */}
        {report && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Score Delta Banner */}
            <div
              class="card-elevated"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <ScoreRing score={report.afterScore.score} from={report.beforeScore.score} size={82} label="Healed" />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <MarketplaceLogo id={report.marketplace} height={18} />
                    <span class="badge badge-pass mono">
                      {report.beforeScore.score} → {report.afterScore.score} ({report.scoreDelta >= 0 ? `+${report.scoreDelta}` : report.scoreDelta} pts)
                    </span>
                  </div>
                  <div class="meta" style={{ marginTop: '6px' }}>
                    {report.suppressionRisks.length > 0
                      ? `${report.suppressionRisks.length} suppression risk(s) eliminated`
                      : 'Claim-safe & rule-compliant'}
                  </div>
                </div>
              </div>

              <button type="button" class="btn btn-primary btn-sm" onClick={sendToAutoFill}>
                1-Click Send to Auto-Fill
              </button>
            </div>

            {/* Visibility vs Conversion Diagnosis */}
            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span class="mono meta">DIAGNOSIS · {report.algorithmName.toUpperCase()}</span>
                <span class={report.primaryLever === 'visibility' ? 'badge badge-warn' : 'badge badge-neutral'}>
                  Lead lever: {report.primaryLever}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: '19px' }}>{report.diagnosisSummary}</p>
            </div>

            {/* Suppression Risks Caught */}
            {report.suppressionRisks.length > 0 && (
              <div class="card" style={{ borderColor: 'var(--danger)', background: 'var(--danger-soft)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <strong style={{ fontSize: '13px', color: 'var(--danger)' }}>Suppression risks found in original draft</strong>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--text)' }}>
                  {report.suppressionRisks.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}

            {/* Rufus / AI Shopping Readiness */}
            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span class="mono meta">RUFUS &amp; AI-SHOPPING DIAGNOSTIC</span>
              {report.rufusChecks.map((c) => (
                <div key={c.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <span>{c.label}</span>
                  <span class={c.passed ? 'badge badge-pass' : 'badge badge-warn'}>
                    {c.passed ? 'Pass' : 'Healed'}
                  </span>
                </div>
              ))}
            </div>

            {/* Healed Copy Ready to Copy or Auto-Fill */}
            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '14px' }}>Healed {report.marketplaceName} listing</strong>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(report.healedListing.formattedCopyAll);
                      showToast('Copied healed listing');
                    } catch {}
                  }}
                >
                  Copy all
                </button>
              </div>
              <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--primary-soft)', fontSize: '14px', fontWeight: 500, display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
                <span>{report.healedListing.title}</span>
                <button type="button" class="btn btn-ghost btn-sm" style={{ minHeight: '26px', padding: '0 8px', fontSize: '11.5px', flexShrink: 0 }} onClick={() => void navigator.clipboard.writeText(report.healedListing.title).then(() => showToast('Copied healed title'))}>Copy</button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span class="meta">Healed bullets ({report.healedListing.bullets.length})</span>
                <button type="button" class="btn btn-ghost btn-sm" style={{ minHeight: '26px', padding: '0 8px', fontSize: '11.5px' }} onClick={() => void navigator.clipboard.writeText(report.healedListing.bullets.map((b) => `• ${b}`).join('\n')).then(() => showToast('Copied healed bullets'))}>Copy bullets</button>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {report.healedListing.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>
              <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span class="meta">Healed description</span>
                  <button type="button" class="btn btn-ghost btn-sm" style={{ minHeight: '26px', padding: '0 8px', fontSize: '11.5px' }} onClick={() => void navigator.clipboard.writeText(report.healedListing.longDescription).then(() => showToast('Copied healed description'))}>Copy description</button>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '19px', whiteSpace: 'pre-wrap' }}>{report.healedListing.longDescription}</p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span class="meta">Tags ({report.healedListing.tags.length})</span>
                <button type="button" class="btn btn-ghost btn-sm" style={{ minHeight: '26px', padding: '0 8px', fontSize: '11.5px' }} onClick={() => void navigator.clipboard.writeText(report.healedListing.tags.join(', ')).then(() => showToast('Copied tags'))}>Copy tags</button>
              </div>
              <div class="chip-group">
                {report.healedListing.tags.map((t) => (
                  <span key={t} class="badge badge-neutral">{t}</span>
                ))}
              </div>
              {report.healedListing.searchTerms && (
                <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <div class="meta">Backend search terms (deduplicated)</div>
                    <div class="mono" style={{ fontSize: '12.5px' }}>{report.healedListing.searchTerms}</div>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" style={{ minHeight: '26px', padding: '0 8px', fontSize: '11.5px' }} onClick={() => void navigator.clipboard.writeText(report.healedListing.searchTerms).then(() => showToast('Copied search terms'))}>Copy</button>
                </div>
              )}
              <div class="meta">
                Fixes applied: {report.fixesApplied.join(' ')}
              </div>
            </div>

            {/* Prioritised Actions + Marketplace Shot List */}
            <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span class="mono meta">PRIORITISED ACTIONS (IMPACT → EFFORT)</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {report.prioritizedActions.map((act, idx) => (
                  <div key={`${act.priority}-${idx}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '13px', lineHeight: '18px' }}>
                    <span class={act.priority === 'P1' ? 'badge badge-warn mono' : 'badge badge-neutral mono'}>{act.priority}</span>
                    <span>{act.action}</span>
                  </div>
                ))}
              </div>
              <details style={{ marginTop: '4px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                <summary style={{ cursor: 'pointer', fontSize: '13px', fontWeight: 500 }}>
                  {report.marketplaceName} converting image shot list ({report.imageShotList.length} shots)
                </summary>
                <ol style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {report.imageShotList.map((s) => <li key={s}>{s}</li>)}
                </ol>
              </details>
            </div>
          </div>
        )}
      </div>

      {toast && <div class="ll-toast" role="status">{toast}</div>}
    </div>
  );
}
