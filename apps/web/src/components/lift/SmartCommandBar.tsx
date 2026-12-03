import { useEffect, useRef, useState } from 'preact/hooks';
import { getAllMarketplaceSkills, type MarketplaceId } from '@listlift/skills';
import { createSampleProductPhoto, getGeoOrderedMarketIds, isIndiaGeo, trackEvent } from '../../lib/analytics';
import Icon from '../ui/Icon';
import MagneticButton from '../motion/MagneticButton';

const ALL_SKILLS = getAllMarketplaceSkills();

type DetectedMode = 'idle' | 'photo' | 'url' | 'text';

async function compressPhoto(file: File): Promise<{
  dataUrl: string;
  name: string;
  width: number;
  height: number;
  kb: number;
}> {
  const bitmap = await createImageBitmap(file);
  const maxSide = 512;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/webp', 0.82);
  const kb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
  return { dataUrl, name: file.name, width, height, kb };
}

export default function SmartCommandBar() {
  const [query, setQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [selectedMarket, setSelectedMarket] = useState<MarketplaceId>('amazon');
  const [isIndia, setIsIndia] = useState(false);
  const [orderedMarkets, setOrderedMarkets] = useState<readonly MarketplaceId[]>(
    ALL_SKILLS.map((s) => s.marketplace),
  );
  const fileRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const order = getGeoOrderedMarketIds();
    setOrderedMarkets(order);
    const india = isIndiaGeo();
    setIsIndia(india);
    const initialMarket: MarketplaceId = india ? 'flipkart' : 'amazon';
    setSelectedMarket(initialMarket);
    trackEvent('visit', { page: 'home', geo: india ? 'IN' : 'GLOBAL' });

    // Stagger entrance animation
    const form = formRef.current;
    if (form) {
      form.style.opacity = '0';
      form.style.transform = 'translateY(20px)';
      requestAnimationFrame(() => {
        form.style.transition = 'opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
        form.style.opacity = '1';
        form.style.transform = 'translateY(0)';
      });
    }
  }, []);

  const selectMarket = (id: MarketplaceId) => {
    setSelectedMarket(id);
  };

  const trimmed = query.trim();
  const mode: DetectedMode = busyMsg
    ? 'photo'
    : /^https?:\/\//i.test(trimmed)
      ? 'url'
      : trimmed.length >= 2
        ? 'text'
        : 'idle';

  const modeMeta = {
    idle: { label: 'Photo, store URL, or product name', cta: 'Upload photo' },
    photo: { label: 'Inspecting image locally', cta: 'Opening Studio' },
    url: { label: 'Live URL detected — opens Listing Score', cta: 'Audit URL' },
    text: { label: 'Product name detected — opens Listing Studio', cta: 'Generate listing' },
  }[mode];

  const handlePhotoFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setBusyMsg('Resizing photo locally…');
    trackEvent('photo_drop', { source: 'hero_command_bar', market: selectedMarket });
    try {
      const packed = await compressPhoto(file);
      sessionStorage.setItem('ll_cmd_photo', JSON.stringify(packed));
      window.location.href = `/studio?m=${encodeURIComponent(selectedMarket)}&autostart=1`;
    } catch {
      setBusyMsg(null);
    }
  };

  const handleSamplePhoto = async () => {
    setBusyMsg('Loading sample earrings…');
    trackEvent('sample_click', { source: 'hero_command_bar', market: selectedMarket });
    try {
      const sample = await createSampleProductPhoto();
      sessionStorage.setItem('ll_cmd_photo', JSON.stringify(sample));
      window.location.href = `/studio?m=${encodeURIComponent(selectedMarket)}&sample=1&autostart=1`;
    } catch {
      setBusyMsg(null);
      window.location.href = `/studio?m=${encodeURIComponent(selectedMarket)}&sample=1`;
    }
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    if (mode === 'idle') {
      fileRef.current?.click();
      return;
    }
    if (mode === 'url') {
      window.location.href = `/tools/listing-score?m=${encodeURIComponent(selectedMarket)}&url=${encodeURIComponent(trimmed)}`;
      return;
    }
    window.location.href = `/studio?m=${encodeURIComponent(selectedMarket)}&q=${encodeURIComponent(trimmed)}&autostart=1`;
  };

  const modeIcons = {
    idle: <Icon name="image" size={16} />,
    photo: <Icon name="image" size={16} />,
    url: <Icon name="arrow-right" size={16} />,
    text: <Icon name="file-text" size={16} />,
  };

  return (
    <div class="ll-cmd-wrap" data-stagger data-stagger-start="top 90%" data-stagger-y="30">
      <style>{`
        .ll-cmd-wrap {
          display: flex;
          flex-direction: column;
          gap: var(--space-3);
          width: 100%;
        }
        .ll-cmd-form {
          background: var(--elevated);
          border-radius: var(--radius-container);
          padding: var(--space-2);
          box-shadow: var(--shadow-lg);
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
          border: 1px solid var(--border-strong);
          transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-mid) var(--ease-out);
          position: relative;
          overflow: hidden;
        }
        .ll-cmd-form::before {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1px;
          background: linear-gradient(135deg, var(--primary), var(--accent));
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          mask-composite: exclude;
          opacity: 0;
          transition: opacity var(--dur-mid) var(--ease-out);
          pointer-events: none;
        }
        @media (hover: hover) and (pointer: fine) {
          .ll-cmd-form:hover::before { opacity: 1; }
        }
        .ll-cmd-top {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          flex-wrap: wrap;
        }
        .ll-cmd-input-wrapper {
          flex: 1 1 280px;
          min-width: 0;
          display: flex;
          align-items: center;
          gap: var(--space-2);
        }
        .ll-cmd-input {
          flex: 1;
          min-width: 0;
          width: 100%;
          min-height: 48px;
          padding: 0 var(--space-3);
          background: transparent;
          border: none;
          outline: none;
          color: var(--text);
          font-size: var(--text-base);
          font-family: var(--font-ui);
        }
        @media (min-width: 600px) {
          .ll-cmd-input { font-size: var(--text-lg); }
        }
        .ll-cmd-input::placeholder { color: var(--muted); }
        .ll-cmd-bottom {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: var(--space-2);
          padding: var(--space-2) var(--space-1) 0;
          border-top: 1px solid var(--border);
        }
        .ll-cmd-target {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          flex-wrap: wrap;
          min-width: 0;
        }
        .ll-cmd-dev-tag { display: none; }
        @media (min-width: 600px) { .ll-cmd-dev-tag { display: inline; } }
        .ll-cmd-anchor {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-2) var(--space-3);
          font-size: var(--text-sm);
          color: var(--text-secondary);
        }
        .ll-cmd-anchor a { color: var(--accent); font-weight: 500; }
        @media (hover: hover) and (pointer: fine) { .ll-cmd-anchor a:hover { color: var(--accent-hover); } }
        .mode-badge {
          display: inline-flex;
          align-items: center;
          gap: var(--space-1);
          padding: var(--space-1) var(--space-2);
          border-radius: var(--radius-pill);
          font-size: var(--text-xs);
          font-weight: 500;
          background: var(--primary-soft);
          color: var(--primary);
          white-space: nowrap;
        }
        .market-select-wrapper {
          position: relative;
        }
        .market-select {
          appearance: none;
          min-height: 38px;
          padding: 0 var(--space-8) 0 var(--space-3);
          border-radius: var(--radius-control);
          border: 1px solid var(--border-strong);
          background: var(--surface);
          color: var(--text);
          font-family: var(--font-ui);
          font-size: var(--text-sm);
          font-weight: 500;
          cursor: pointer;
        }
        .market-select:focus { outline: none; border-color: var(--text); box-shadow: 0 0 0 3px var(--primary-soft); }
        .market-select-arrow {
          position: absolute;
          right: var(--space-3);
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
          color: var(--muted);
        }
      `}</style>

      {/* Proofing Command Bar */}
      <form
        ref={formRef}
        class="ll-cmd-form"
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer?.files?.[0];
          if (f) void handlePhotoFile(f);
        }}
        style={{
          borderColor: isDragging ? 'var(--primary)' : 'var(--border-strong)',
          boxShadow: isDragging ? 'var(--shadow-xl), 0 0 0 2px var(--primary)' : 'var(--shadow-lg)',
        }}
      >
        <div class="ll-cmd-top">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Select product photo"
            class="icon-btn"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: 'var(--radius-control)',
              flexShrink: 0,
            }}
          >
            {modeIcons[mode]}
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) void handlePhotoFile(f);
            }}
          />

          <div class="ll-cmd-input-wrapper">
            <span class="mode-badge">{modeMeta.label}</span>
            <input
              type="text"
              class="ll-cmd-input"
              enterKeyHint="go"
              value={query}
              onFocus={() => trackEvent('command_bar_focus', { market: selectedMarket })}
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              onPaste={(e) => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (const item of items) {
                  if (item.type.startsWith('image/')) {
                    const f = item.getAsFile();
                    if (f) {
                      e.preventDefault();
                      void handlePhotoFile(f);
                      return;
                    }
                  }
                }
              }}
              placeholder={busyMsg || 'Drop photo, paste URL, or type product name…'}
              aria-label="Drop a product photo, paste a store URL, or type a product"
            />
          </div>

          <MagneticButton
            type="submit"
            class="btn-primary ll-cmd-submit"
            disabled={Boolean(busyMsg)}
            strength={0.2}
            bounds={30}
          >
            <span>{modeMeta.cta}</span>
            <Icon name="arrow-right" size={16} />
          </MagneticButton>
        </div>

        <div class="ll-cmd-bottom">
          <div class="ll-cmd-target">
            <label htmlFor="hero-market-select" class="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <span>Target</span>
              <div class="market-select-wrapper">
                <select
                  id="hero-market-select"
                  class="market-select"
                  aria-label="Target marketplace"
                  value={selectedMarket}
                  onChange={(e) => selectMarket((e.currentTarget as HTMLSelectElement).value as MarketplaceId)}
                >
                  {orderedMarkets.map((id) => {
                    const skill = ALL_SKILLS.find((s) => s.marketplace === id);
                    if (!skill) return null;
                    return (
                      <option key={id} value={id}>
                        {skill.display_name} ({skill.fields.title.max}c)
                      </option>
                    );
                  })}
                </select>
                <Icon name="chevron-down" class="market-select-arrow" size={14} />
              </div>
            </label>
            <span class="meta mono ll-cmd-dev-tag" style={{ fontSize: 'var(--text-xs)' }}>
              {import.meta.env.DEV ? 'Dev · Unlimited' : 'Zero signup · 3 runs/day'}
            </span>
          </div>

          <button
            type="button"
            class="btn btn-outline btn-sm"
            onClick={() => void handleSamplePhoto()}
            disabled={Boolean(busyMsg)}
            data-magnetic="true"
          >
            <Icon name="magic" size={14} />
            Try sample
          </button>
        </div>
      </form>

      {/* Quiet Pro Conversion Anchor */}
      <div class="ll-cmd-anchor">
        <span>Free: 3 runs/day · 2 channels</span>
        <a
          href="#pricing"
          onClick={() => trackEvent('upgrade_click', { source: 'hero_pro_anchor' })}
        >
          All 9 channels ({isIndia ? '₹299/mo' : '$9/mo'}) →
        </a>
      </div>
    </div>
  );
}