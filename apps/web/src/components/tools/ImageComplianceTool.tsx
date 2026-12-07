import { useEffect, useRef, useState } from 'preact/hooks';

interface ImageAudit {
  name: string;
  width: number;
  height: number;
  kb: number;
  aspectRatio: string;
  zoomReady: boolean;
  whiteBgPct: number;
  whiteBgPass: boolean;
  sizePass: boolean;
  previewUrl: string;
}

export default function ImageComplianceTool() {
  const [audit, setAudit] = useState<ImageAudit | null>(null);
  const [targetSize, setTargetSize] = useState<1000 | 1600 | 2000>(1600);
  const [format, setFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState<number>(88);
  const [padWhite, setPadWhite] = useState<boolean>(true);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputKb, setOutputKb] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const loadedFileRef = useRef<File | null>(null);

  useEffect(() => {
    const prev = audit?.previewUrl;
    return () => {
      if (prev) URL.revokeObjectURL(prev);
    };
  }, [audit?.previewUrl]);

  const inspectFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (JPG, PNG, or WebP).');
      return;
    }
    setErrorMsg(null);
    loadedFileRef.current = file;
    setOutputUrl(null);
    const previewUrl = URL.createObjectURL(file);
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);

      // Sample border pixels on a 120px canvas to estimate pure-white (or transparent) background compliance
      const sampleSize = 120;
      const canvas = document.createElement('canvas');
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext('2d');
      let whiteCount = 0;
      let totalBorder = 0;
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, sampleSize, sampleSize);
        const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
        for (let y = 0; y < sampleSize; y++) {
          for (let x = 0; x < sampleSize; x++) {
            if (x < 6 || x >= sampleSize - 6 || y < 6 || y >= sampleSize - 6) {
              const idx = (y * sampleSize + x) * 4;
              const r = data[idx] ?? 0;
              const g = data[idx + 1] ?? 0;
              const b = data[idx + 2] ?? 0;
              const a = data[idx + 3] ?? 255;
              totalBorder++;
              if (a < 32 || (r >= 242 && g >= 242 && b >= 242)) whiteCount++;
            }
          }
        }
      }
      const whiteBgPct = totalBorder > 0 ? Math.round((whiteCount / totalBorder) * 100) : 0;
      const maxDim = Math.max(bitmap.width, bitmap.height);
      const ratio = (bitmap.width / Math.max(1, bitmap.height)).toFixed(2);
      setAudit({
        name: file.name,
        width: bitmap.width,
        height: bitmap.height,
        kb: Math.max(1, Math.round(file.size / 1024)),
        aspectRatio: `${ratio}:1`,
        zoomReady: maxDim >= 1000,
        whiteBgPct,
        whiteBgPass: whiteBgPct >= 82,
        sizePass: file.size <= 10 * 1024 * 1024,
        previewUrl,
      });
    } catch {
      URL.revokeObjectURL(previewUrl);
      setErrorMsg('Could not decode this image file. Try JPG, PNG, or WebP.');
    } finally {
      bitmap?.close();
    }
  };

  const processImage = async () => {
    const file = loadedFileRef.current;
    if (!file) return;
    setErrorMsg(null);
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (padWhite || format === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetSize, targetSize);
      }

      const padding = padWhite ? Math.round(targetSize * 0.06) : 0;
      const avail = targetSize - padding * 2;
      const scale = Math.min(avail / bitmap.width, avail / bitmap.height);
      const drawW = Math.round(bitmap.width * scale);
      const drawH = Math.round(bitmap.height * scale);
      const dx = Math.round((targetSize - drawW) / 2);
      const dy = Math.round((targetSize - drawH) / 2);
      ctx.drawImage(bitmap, dx, dy, drawW, drawH);

      const dataUrl = canvas.toDataURL(format, quality / 100);
      setOutputUrl(dataUrl);
      setOutputKb(Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)));
    } catch {
      setErrorMsg('Could not render output image. Please re-upload your photo.');
    } finally {
      bitmap?.close();
    }
  };

  const ext = format === 'image/webp' ? 'webp' : format === 'image/png' ? 'png' : 'jpg';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        class="card-elevated"
        style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer?.files?.[0];
          if (f) void inspectFile(f);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const input = e.target as HTMLInputElement;
            const f = input.files?.[0];
            if (f) void inspectFile(f);
            input.value = '';
          }}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px' }}>Drop a product photo to inspect &amp; optimize locally</h2>
            <span class="meta">100% browser-local canvas processing, your images never leave your device.</span>
          </div>
          <button type="button" class="btn btn-primary" onClick={() => fileRef.current?.click()}>
            Choose product photo
          </button>
        </div>

        {errorMsg && <span class="badge badge-fail">{errorMsg}</span>}

        {audit && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', width: '100%', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
              <img
                src={audit.previewUrl}
                alt="Uploaded product preview"
                style={{ width: '96px', height: '96px', borderRadius: '10px', objectFit: 'contain', background: '#FFFFFF', border: '1px solid var(--border)' }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <strong style={{ fontSize: '14px', wordBreak: 'break-word' }}>{audit.name}</strong>
                <span class="mono meta">{audit.width} × {audit.height} px · {audit.kb} KB</span>
                <span class="mono meta">Aspect ratio {audit.aspectRatio}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span>Zoom resolution (≥1000px longest side)</span>
                <span class={audit.zoomReady ? 'badge badge-pass' : 'badge badge-warn'}>
                  {audit.zoomReady ? 'Pass' : 'Upscale recommended'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span>Pure white border check (#FFFFFF)</span>
                <span class={audit.whiteBgPass ? 'badge badge-pass' : 'badge badge-warn'}>
                  {audit.whiteBgPct}% white
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span>Marketplace file size cap (≤10 MB)</span>
                <span class={audit.sizePass ? 'badge badge-pass' : 'badge badge-fail'}>
                  {audit.sizePass ? 'Pass' : 'Too large'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Client-Side Resizer, White-Square Padder & Format Converter */}
      <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '16px' }}>Resize, pad to 1:1 white square &amp; convert format</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div class="field">
            <label for="ic-size">Square output size</label>
            <select id="ic-size" class="select" value={targetSize} onChange={(e) => { setOutputUrl(null); setTargetSize(Number((e.target as HTMLSelectElement).value) as 1000 | 1600 | 2000); }}>
              <option value={1000}>1000 × 1000 px (Standard)</option>
              <option value={1600}>1600 × 1600 px (Amazon / Flipkart Zoom)</option>
              <option value={2000}>2000 × 2000 px (High-Res Shopify / Etsy)</option>
            </select>
          </div>
          <div class="field">
            <label for="ic-fmt">Output format</label>
            <select id="ic-fmt" class="select" value={format} onChange={(e) => { setOutputUrl(null); setFormat((e.target as HTMLSelectElement).value as 'image/jpeg' | 'image/webp' | 'image/png'); }}>
              <option value="image/jpeg">JPEG (.jpg, universal portal)</option>
              <option value="image/webp">WebP (.webp, fastest web)</option>
              <option value="image/png">PNG (.png, lossless)</option>
            </select>
          </div>
          <div class="field">
            <label for="ic-qual">
              Compression quality ({format === 'image/png' ? 'Lossless PNG' : `${quality}%`})
            </label>
            <input
              id="ic-qual"
              type="range"
              min="60"
              max="100"
              disabled={format === 'image/png'}
              value={quality}
              onInput={(e) => { setOutputUrl(null); setQuality(Number((e.target as HTMLInputElement).value)); }}
            />
          </div>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
          <input type="checkbox" checked={padWhite} onChange={(e) => { setOutputUrl(null); setPadWhite((e.target as HTMLInputElement).checked); }} />
          <span>Center product on pure #FFFFFF canvas with 6% safe margin (Amazon &amp; Flipkart main-image rule)</span>
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <button type="button" class="btn btn-primary" disabled={!audit} onClick={() => void processImage()}>
            Generate {targetSize}×{targetSize} {ext.toUpperCase()}
          </button>
          {outputUrl && (
            <a href={outputUrl} download={`listlift-${targetSize}x${targetSize}.${ext}`} class="btn btn-secondary">
              Download optimized .{ext} ({outputKb} KB)
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
