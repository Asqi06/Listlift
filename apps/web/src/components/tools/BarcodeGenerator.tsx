import { useMemo, useState } from 'preact/hooks';

// Authentic EAN-13 digit encoding tables
const L_CODE = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const G_CODE = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const R_CODE = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

function computeEan13(rawDigits: string): { code: string; bits: string } {
  const digits = rawDigits.replace(/\D/g, '').padEnd(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  const full = `${digits}${check}`;
  const first = Number(full[0]);
  const pat = PARITY[first] ?? 'LLLLLL';
  let bits = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(full[i]);
    bits += pat[i - 1] === 'G' ? G_CODE[d] : L_CODE[d];
  }
  bits += '01010';
  for (let i = 7; i <= 12; i++) {
    bits += R_CODE[Number(full[i])];
  }
  bits += '101';
  return { code: full, bits };
}

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function BarcodeGenerator() {
  const [digits, setDigits] = useState('890123456789');
  const [skuLabel, setSkuLabel] = useState('SOL-CND-LAV-8OZ');
  const [mrpText, setMrpText] = useState('MRP ₹499 (Incl. of all taxes)');
  const [copiedEan, setCopiedEan] = useState(false);

  const cleanDigits = digits.replace(/\D/g, '');
  const isComplete = cleanDigits.length === 12;
  const ean = useMemo(() => computeEan13(cleanDigits), [cleanDigits]);

  const svgMarkup = useMemo(() => {
    const barW = 2;
    const quiet = 22; // 11-module quiet zone for GS1 compliance
    const width = ean.bits.length * barW + quiet * 2;
    const height = 118;
    const rects: string[] = [];
    for (let i = 0; i < ean.bits.length; i++) {
      if (ean.bits[i] === '1') {
        const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
        rects.push(`<rect x="${quiet + i * barW}" y="22" width="${barW}" height="${isGuard ? 66 : 58}" fill="#111111" />`);
      }
    }
    const safeSku = xmlEscape(skuLabel.slice(0, 34));
    const safeMrp = xmlEscape(mrpText.slice(0, 42));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#FFFFFF" />
  <text x="${width / 2}" y="15" text-anchor="middle" font-family="monospace" font-size="10" font-weight="600" fill="#111111">${safeSku}</text>
  ${rects.join('')}
  <text x="${width / 2}" y="98" text-anchor="middle" font-family="monospace" font-size="13" letter-spacing="2" fill="#111111">${ean.code}</text>
  <text x="${width / 2}" y="112" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#444444">${safeMrp}</text>
</svg>`;
  }, [ean, skuLabel, mrpText]);

  const downloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barcode-${ean.code}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    const img = new Image();
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const scale = 3;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `barcode-${ean.code}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const copyEan = async () => {
    try {
      await navigator.clipboard.writeText(ean.code);
      setCopiedEan(true);
      setTimeout(() => setCopiedEan(false), 1600);
    } catch {}
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', alignItems: 'start' }}>
      <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div class="field">
          <label for="bc-num">12-digit EAN prefix (check digit auto-computed)</label>
          <input
            id="bc-num"
            class="input mono"
            maxLength={12}
            value={digits}
            onInput={(e) => setDigits((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 12))}
          />
          {isComplete ? (
            <span class="badge badge-pass mono" style={{ width: 'fit-content' }}>Valid EAN-13: {ean.code}</span>
          ) : (
            <span class="badge badge-warn" style={{ width: 'fit-content' }}>
              Enter all 12 digits ({cleanDigits.length}/12), preview zero-padded until complete
            </span>
          )}
        </div>

        <div class="field">
          <label for="bc-sku">Top SKU / product label (max 34 chars)</label>
          <input id="bc-sku" class="input mono" maxLength={34} value={skuLabel} onInput={(e) => setSkuLabel((e.target as HTMLInputElement).value)} />
        </div>

        <div class="field">
          <label for="bc-mrp">Bottom MRP / price line (optional, max 42 chars)</label>
          <input id="bc-mrp" class="input" maxLength={42} value={mrpText} onInput={(e) => setMrpText((e.target as HTMLInputElement).value)} />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" class="btn btn-primary" onClick={downloadSvg} disabled={!isComplete}>
            Download SVG
          </button>
          <button type="button" class="btn btn-secondary" onClick={downloadPng} disabled={!isComplete}>
            Download PNG
          </button>
          <button type="button" class="btn btn-ghost" onClick={copyEan} disabled={!isComplete}>
            {copiedEan ? 'Copied EAN!' : 'Copy EAN-13'}
          </button>
        </div>
      </div>

      <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', justifyContent: 'center', minHeight: '240px' }}>
        <div
          style={{ padding: '16px', background: '#FFFFFF', borderRadius: '10px', border: '1px solid var(--border-strong)' }}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
        <span class="meta">Scannable standard EAN-13 vector barcode · 100% browser-generated</span>
      </div>
    </div>
  );
}
