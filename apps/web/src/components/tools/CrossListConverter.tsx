import { useMemo, useRef, useState } from 'preact/hooks';
import { getAllMarketplaceSkills, type MarketplaceId } from '@listlift/skills';
import {
  convertCatalogCsv,
  SAMPLE_SHOPIFY_CSV,
} from '@listlift/core';
import MarketplaceLogo from '../lift/MarketplaceLogo';
import { trackEvent } from '../../lib/analytics';

const SKILLS = getAllMarketplaceSkills();

export default function CrossListConverter() {
  const [csvText, setCsvText] = useState(SAMPLE_SHOPIFY_CSV);
  const [targetMarkets, setTargetMarkets] = useState<MarketplaceId[]>(['amazon', 'flipkart', 'etsy']);
  const [activePreviewMarket, setActivePreviewMarket] = useState<MarketplaceId>('amazon');
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const toggleTarget = (id: MarketplaceId) => {
    setTargetMarkets((prev) => {
      if (prev.includes(id)) {
        const next = prev.length > 1 ? prev.filter((m) => m !== id) : prev;
        if (!next.includes(activePreviewMarket) && next[0]) setActivePreviewMarket(next[0]);
        return next;
      }
      return [...prev, id];
    });
  };

  const result = useMemo(() => {
    if (!csvText.trim() || targetMarkets.length === 0) return null;
    return convertCatalogCsv(csvText, targetMarkets, { maxRows: 500 });
  }, [csvText, targetMarkets]);

  const previewMp = targetMarkets.includes(activePreviewMarket)
    ? activePreviewMarket
    : (targetMarkets[0] ?? 'amazon');

  const rawDataRowCount = useMemo(() => {
    if (!csvText.trim()) return 0;
    const lines = csvText.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
    return Math.max(0, lines.length - 1);
  }, [csvText]);

  const handleFileUpload = async (file: File) => {
    const text = await file.text();
    setCsvText(text);
    if (fileRef.current) fileRef.current.value = '';
    showToast(`Loaded ${file.name}`);
  };

  const downloadCsv = (mp: MarketplaceId) => {
    const exp = result?.exportsByMarketplace[mp];
    if (!exp) return;
    const blob = new Blob([exp.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exp.filename;
    a.click();
    URL.revokeObjectURL(url);
    trackEvent('csv_click', { source: 'cross_list', market: mp, rows: exp.rowCount });
    showToast(`Downloaded ${exp.filename}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Upload & Target Marketplace Config */}
      <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px' }}>1. Upload or paste your existing catalog CSV</h2>
            <span class="meta">Auto-detects Shopify Product CSV, Amazon Flat Files, Flipkart Catalog Sheets, or any generic CSV.</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = (e.target as HTMLInputElement).files?.[0];
                if (f) void handleFileUpload(f);
              }}
            />
            <button type="button" class="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()}>
              Upload CSV file
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={() => {
                setCsvText(SAMPLE_SHOPIFY_CSV);
                showToast('Loaded 5-SKU sample Shopify CSV');
              }}
            >
              Load 5-SKU sample
            </button>
            {csvText.trim().length > 0 && (
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onClick={() => {
                  setCsvText('');
                  showToast('Cleared CSV, paste or upload your own file');
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <textarea
          class="textarea mono"
          rows={5}
          value={csvText}
          onInput={(e) => setCsvText((e.target as HTMLTextAreaElement).value)}
          placeholder="Paste Shopify, Amazon, or Flipkart CSV contents here…"
          style={{ fontSize: '12px', lineHeight: '18px' }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
          <div style={{ flex: '1 1 360px' }}>
            <div style={{ fontSize: '13px', fontWeight: 500, marginBottom: '8px' }}>
              2. Pick target marketplaces ({targetMarkets.length} selected)
            </div>
            <div class="chip-group" role="group" aria-label="Target marketplaces">
              {SKILLS.map((s) => (
                <button
                  key={s.marketplace}
                  type="button"
                  class="chip"
                  aria-pressed={targetMarkets.includes(s.marketplace)}
                  aria-label={s.display_name}
                  title={s.display_name}
                  onClick={() => toggleTarget(s.marketplace)}
                >
                  <MarketplaceLogo id={s.marketplace} height={17} />
                </button>
              ))}
            </div>
          </div>

          <div class="field" style={{ minWidth: '210px', maxWidth: '280px' }}>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>Language</span>
            <span class="meta" style={{ lineHeight: '18px' }}>
              Keeps your CSV&apos;s source language cleanly. Need 9-language AI translation?{' '}
              <a href="/studio" style={{ color: 'var(--primary-text)', fontWeight: 500 }}>Open Listing Studio →</a>
            </span>
          </div>
        </div>
      </div>

      {/* Validation or Large-CSV notices */}
      {csvText.trim().length > 0 && (!result || result.totalRows === 0) && (
        <div class="card" style={{ borderColor: 'var(--danger)', background: 'var(--danger-soft)', color: 'var(--danger)', fontSize: '13px' }}>
          No valid product rows detected. Ensure your CSV has a header row with a title column (e.g. <code>Title</code>, <code>item_name</code>, or <code>Product Name</code>) and at least 1 product row.
        </div>
      )}

      {rawDataRowCount > 500 && (
        <div class="card" style={{ borderColor: 'var(--warn)', background: 'var(--warning-soft)', color: 'var(--warn)', fontSize: '13px' }}>
          Your CSV has {rawDataRowCount} rows. Cross-List processes up to the first 500 SKUs per batch cleanly in-browser.
        </div>
      )}

      {/* Live Converted Output & Per-Marketplace Downloads */}
      {result && result.totalRows > 0 && (
        <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
              <span class="badge badge-pass mono">Detected: {result.detectedSource.toUpperCase()} CSV</span>
              <span class="badge badge-neutral mono">{result.totalRows} SKUs × {targetMarkets.length} channels = {result.totalRows * targetMarkets.length} listings</span>
              {result.totalRows > 25 && (
                <span class="badge badge-neutral mono">Showing first 25 of {result.totalRows} rows (CSV exports all {result.totalRows})</span>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {targetMarkets.map((mp) => (
                <button
                  key={mp}
                  type="button"
                  class="btn btn-primary btn-sm"
                  style={{ gap: '8px' }}
                  onClick={() => downloadCsv(mp)}
                >
                  <span>Download</span>
                  <MarketplaceLogo id={mp} height={14} />
                  <span>CSV</span>
                </button>
              ))}
            </div>
          </div>

          {/* Preview Channel Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span class="meta">Preview converted rows for:</span>
            <div class="chip-group">
              {targetMarkets.map((mp) => (
                <button
                  key={mp}
                  type="button"
                  class="chip"
                  aria-pressed={previewMp === mp}
                  onClick={() => setActivePreviewMarket(mp)}
                >
                  <MarketplaceLogo id={mp} height={16} />
                </button>
              ))}
            </div>
          </div>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Source Title ({result.detectedSource})</th>
                  <th>Converted Target Title</th>
                  <th>Tags / Terms</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {result.convertedRows.slice(0, 25).map((row) => {
                  const target = row.targets[previewMp];
                  if (!target) return null;
                  return (
                    <tr key={`${row.source.rowIndex}-${previewMp}`}>
                      <td class="mono meta" style={{ whiteSpace: 'nowrap' }}>{target.sku}</td>
                      <td class="muted" style={{ fontSize: '13px', maxWidth: '240px' }}>{row.source.productName}</td>
                      <td style={{ fontSize: '13px', fontWeight: 500, maxWidth: '340px' }}>
                        <div>{target.title}</div>
                        <span class="mono meta">{target.title.length} chars · {target.bullets.length} bullets</span>
                      </td>
                      <td class="meta" style={{ fontSize: '12px', maxWidth: '220px' }}>
                        {target.tags.slice(0, 4).join(', ')}
                      </td>
                      <td>
                        <span
                          class={
                            target.score.score >= 85
                              ? 'badge badge-pass mono'
                              : target.score.score >= 65
                                ? 'badge badge-warn mono'
                                : 'badge badge-fail mono'
                          }
                        >
                          {target.score.score}/100
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {toast && <div class="ll-toast" role="status">{toast}</div>}
    </div>
  );
}
