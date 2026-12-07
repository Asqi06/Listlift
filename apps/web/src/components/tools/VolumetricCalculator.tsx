import { useState } from 'preact/hooks';

export default function VolumetricCalculator() {
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [lengthStr, setLengthStr] = useState('28');
  const [widthStr, setWidthStr] = useState('22');
  const [heightStr, setHeightStr] = useState('10');
  const [actualKgStr, setActualKgStr] = useState('0.45');
  const [divisor, setDivisor] = useState<5000 | 6000>(5000);
  const [copied, setCopied] = useState(false);

  const length = Math.max(0, Number(lengthStr) || 0);
  const width = Math.max(0, Number(widthStr) || 0);
  const height = Math.max(0, Number(heightStr) || 0);
  const actualKg = Math.max(0, Number(actualKgStr) || 0);

  const switchUnit = (nextUnit: 'cm' | 'in') => {
    if (nextUnit === unit) return;
    const factor = nextUnit === 'in' ? 1 / 2.54 : 2.54;
    const conv = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? String(Number((n * factor).toFixed(2))) : v;
    };
    setLengthStr((v) => conv(v));
    setWidthStr((v) => conv(v));
    setHeightStr((v) => conv(v));
    setUnit(nextUnit);
  };

  const resetAll = () => {
    setUnit('cm');
    setLengthStr('28');
    setWidthStr('22');
    setHeightStr('10');
    setActualKgStr('0.45');
    setDivisor(5000);
  };

  const lCm = unit === 'cm' ? length : length * 2.54;
  const wCm = unit === 'cm' ? width : width * 2.54;
  const hCm = unit === 'cm' ? height : height * 2.54;

  const volKg = (lCm * wCm * hCm) / divisor;
  const chargeableKg = Math.max(actualKg, volKg);
  const slabGrams = Math.ceil(chargeableKg * 2) * 500;
  const overpayingVol = volKg > actualKg;

  const copySummary = async () => {
    const summary = `Box: ${length}×${width}×${height} ${unit} (${lCm.toFixed(1)}×${wCm.toFixed(1)}×${hCm.toFixed(1)} cm)\nActual: ${actualKg.toFixed(2)} kg | Volumetric (÷${divisor}): ${volKg.toFixed(2)} kg\nChargeable: ${chargeableKg.toFixed(2)} kg | 500g Slab: ${slabGrams} g`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', alignItems: 'start' }}>
      <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>Package dimensions &amp; weight</h2>
          <div class="chip-group">
            <button type="button" class="chip" aria-pressed={unit === 'cm'} onClick={() => switchUnit('cm')}>cm / kg</button>
            <button type="button" class="chip" aria-pressed={unit === 'in'} onClick={() => switchUnit('in')}>inches / kg</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          <div class="field">
            <label for="v-l">Length ({unit})</label>
            <input id="v-l" type="number" min="0" step="any" class="input mono" value={lengthStr} onInput={(e) => setLengthStr((e.target as HTMLInputElement).value)} />
          </div>
          <div class="field">
            <label for="v-w">Width ({unit})</label>
            <input id="v-w" type="number" min="0" step="any" class="input mono" value={widthStr} onInput={(e) => setWidthStr((e.target as HTMLInputElement).value)} />
          </div>
          <div class="field">
            <label for="v-h">Height ({unit})</label>
            <input id="v-h" type="number" min="0" step="any" class="input mono" value={heightStr} onInput={(e) => setHeightStr((e.target as HTMLInputElement).value)} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div class="field">
            <label for="v-wt">Actual scale weight (kg)</label>
            <input id="v-wt" type="number" min="0" step="0.05" class="input mono" value={actualKgStr} onInput={(e) => setActualKgStr((e.target as HTMLInputElement).value)} />
          </div>
          <div class="field">
            <label for="v-div">Courier volumetric divisor</label>
            <select id="v-div" class="select mono" value={divisor} onChange={(e) => setDivisor(Number((e.target as HTMLSelectElement).value) as 5000 | 6000)}>
              <option value={5000}>÷ 5000 (Amazon / Flipkart / DHL / FedEx)</option>
              <option value={6000}>÷ 6000 (Air Cargo Standard)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" class="btn btn-secondary btn-sm" onClick={copySummary}>
            {copied ? 'Copied summary!' : 'Copy summary'}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onClick={resetAll}>
            Reset
          </button>
        </div>
      </div>

      <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <span class="meta" style={{ fontWeight: 500, color: 'var(--text)' }}>Billable shipping weight</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--subtle)' }}>
            <div class="meta">Volumetric weight</div>
            <div class="mono" style={{ fontSize: '22px', fontWeight: 500 }}>{volKg.toFixed(2)} kg</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--primary-soft)' }}>
            <div class="meta">Chargeable weight</div>
            <div class="mono" style={{ fontSize: '22px', fontWeight: 600, color: 'var(--primary-text)' }}>{chargeableKg.toFixed(2)} kg</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
          <span class="muted">Estimated 500g courier billing slab</span>
          <strong class="mono">{slabGrams} g ({(slabGrams / 1000).toFixed(1)} kg)</strong>
        </div>

        {overpayingVol ? (
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--warning-soft)', color: 'var(--warning)', fontSize: '13px' }}>
            Your box volume bills higher than actual scale weight ({volKg.toFixed(2)} kg vs {actualKg.toFixed(2)} kg). Reducing box height by 2–3 cm can drop you into a cheaper courier slab.
          </div>
        ) : (
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--primary-soft)', color: 'var(--primary-text)', fontSize: '13px' }}>
            Good packaging efficiency, you are billed on actual scale weight rather than empty box air.
          </div>
        )}
      </div>
    </div>
  );
}
