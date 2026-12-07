import { useMemo, useState } from 'preact/hooks';

interface HsnEntry {
  hsn: string;
  category: string;
  description: string;
  gstPct: number;
  threshold1000?: { lowPct: number; highPct: number };
}

function getDynamicGstPct(item: HsnEntry, taxableValue: number): number {
  if (!item.threshold1000) return item.gstPct;
  return taxableValue <= 1000 ? item.threshold1000.lowPct : item.threshold1000.highPct;
}

const HSN_CATALOG: HsnEntry[] = [
  { hsn: '6109', category: 'Apparel', description: 'T-shirts, singlets and knitted cotton vests (≤₹1000: 5%, >₹1000: 12%)', gstPct: 5, threshold1000: { lowPct: 5, highPct: 12 } },
  { hsn: '6204', category: 'Apparel', description: 'Women cotton kurtas, ethnic suits & dresses (≤₹1000: 5%, >₹1000: 12%)', gstPct: 12, threshold1000: { lowPct: 5, highPct: 12 } },
  { hsn: '6205', category: 'Apparel', description: 'Men woven shirts & formal wear', gstPct: 12 },
  { hsn: '5007', category: 'Textiles', description: 'Handloom silk & ethnic sarees', gstPct: 5 },
  { hsn: '3406', category: 'Home & Fragrance', description: 'Soy wax candles, scented jar candles & tapers', gstPct: 12 },
  { hsn: '7117', category: 'Jewelry', description: 'Imitation & fashion jewelry (stud earrings, necklaces, bangles)', gstPct: 3 },
  { hsn: '7323', category: 'Kitchen', description: 'Stainless steel kitchenware, insulated water bottles & flasks', gstPct: 12 },
  { hsn: '4419', category: 'Kitchen', description: 'Bamboo & wooden cutting boards, tableware & kitchenware', gstPct: 12 },
  { hsn: '6304', category: 'Home & Living', description: 'Bedsheets, cushion covers & curtains (≤₹1000: 5%, >₹1000: 12%)', gstPct: 5, threshold1000: { lowPct: 5, highPct: 12 } },
  { hsn: '4202', category: 'Bags', description: 'Handbags, backpacks, wallets, travel pouches & laptop sleeves', gstPct: 18 },
  { hsn: '8517', category: 'Electronics', description: 'Phone cases, mobile accessories & communication parts', gstPct: 18 },
  { hsn: '8518', category: 'Electronics', description: 'Earphones, Bluetooth speakers & audio accessories', gstPct: 18 },
  { hsn: '3304', category: 'Beauty', description: 'Skincare creams, serums, lip balms & cosmetic kits', gstPct: 18 },
  { hsn: '6402', category: 'Footwear', description: 'Casual sneakers, sandals & sports footwear (≤₹1000: 12%, >₹1000: 18%)', gstPct: 12, threshold1000: { lowPct: 12, highPct: 18 } },
  { hsn: '9503', category: 'Toys', description: 'Educational wooden toys, plush toys & kids puzzles', gstPct: 12 },
  { hsn: '4901', category: 'Books', description: 'Printed books & educational guides', gstPct: 0 },
  { hsn: '4820', category: 'Stationery', description: 'Notebooks, planners, diaries & journals', gstPct: 12 },
  { hsn: '3924', category: 'Home & Kitchen', description: 'BPA-free storage containers, organizers & kitchen jars', gstPct: 18 },
  { hsn: '9405', category: 'Lighting', description: 'Table lamps, LED decor lamps & brass lighting fixtures', gstPct: 18 },
];

export default function HsnGstCalculator() {
  const [query, setQuery] = useState('');
  const [amount, setAmount] = useState(999);
  const [taxRate, setTaxRate] = useState(12);
  const [selectedHsn, setSelectedHsn] = useState<string | null>(null);
  const [taxMode, setTaxMode] = useState<'inclusive' | 'exclusive'>('inclusive');
  const [interState, setInterState] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectHsnEntry = (item: HsnEntry, val = amount) => {
    setSelectedHsn(item.hsn);
    const rate = getDynamicGstPct(item, val);
    setTaxRate(rate);
  };

  const handleAmountChange = (nextAmount: number) => {
    setAmount(nextAmount);
    if (selectedHsn) {
      const hit = HSN_CATALOG.find((x) => x.hsn === selectedHsn);
      if (hit?.threshold1000) setTaxRate(getDynamicGstPct(hit, nextAmount));
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HSN_CATALOG;
    return HSN_CATALOG.filter(
      (item) =>
        item.hsn.includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [query]);

  const calc = useMemo(() => {
    const rate = taxRate / 100;
    if (taxMode === 'inclusive') {
      const base = amount / (1 + rate);
      const tax = amount - base;
      return { base, tax, total: amount };
    }
    const tax = amount * rate;
    return { base: amount, tax, total: amount + tax };
  }, [amount, taxRate, taxMode]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Live GST / VAT Calculator */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px', alignItems: 'start' }}>
        <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '18px' }}>GST &amp; Global VAT Calculator</h2>
          <div class="chip-group">
            <button type="button" class="chip" aria-pressed={taxMode === 'inclusive'} onClick={() => setTaxMode('inclusive')}>
              Price includes tax (MRP)
            </button>
            <button type="button" class="chip" aria-pressed={taxMode === 'exclusive'} onClick={() => setTaxMode('exclusive')}>
              Add tax on top
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div class="field">
              <label for="gst-amt">Product price</label>
              <input id="gst-amt" type="number" min="0" class="input mono" value={amount} onInput={(e) => handleAmountChange(Math.max(0, Number((e.target as HTMLInputElement).value) || 0))} />
            </div>
            <div class="field">
              <label for="gst-rate">GST / VAT rate (%)</label>
              <select id="gst-rate" class="select mono" value={taxRate} onChange={(e) => { setSelectedHsn(null); setTaxRate(Number((e.target as HTMLSelectElement).value)); }}>
                <option value={0}>0% (Exempt)</option>
                <option value={3}>3% (Jewelry)</option>
                <option value={5}>5% (Apparel / Textiles)</option>
                <option value={12}>12% (Standard India)</option>
                <option value={18}>18% (Electronics / General)</option>
                <option value={20}>20% (UK / EU VAT)</option>
                <option value={28}>28% (Luxury)</option>
              </select>
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
            <input type="checkbox" checked={interState} onChange={(e) => setInterState((e.target as HTMLInputElement).checked)} />
            <span>Inter-state order (IGST instead of 50/50 CGST + SGST)</span>
          </label>
        </div>

        <div class="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span class="meta" style={{ fontWeight: 500, color: 'var(--text)' }}>
              Tax invoice breakdown{selectedHsn ? ` (HSN ${selectedHsn})` : ''}
            </span>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick={async () => {
                const text = interState
                  ? `Base: ${calc.base.toFixed(2)} | IGST (${taxRate}%): ${calc.tax.toFixed(2)} | Total: ${calc.total.toFixed(2)}`
                  : `Base: ${calc.base.toFixed(2)} | CGST: ${(calc.tax / 2).toFixed(2)} | SGST: ${(calc.tax / 2).toFixed(2)} | Total: ${calc.total.toFixed(2)}`;
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                } catch {}
              }}
            >
              {copied ? 'Copied!' : 'Copy breakdown'}
            </button>
          </div>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <dt class="muted">Taxable base value</dt>
              <dd class="mono" style={{ margin: 0, fontWeight: 500 }}>{calc.base.toFixed(2)}</dd>
            </div>
            {interState ? (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <dt class="muted">IGST / VAT ({taxRate}%)</dt>
                <dd class="mono" style={{ margin: 0, fontWeight: 500 }}>{calc.tax.toFixed(2)}</dd>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <dt class="muted">CGST ({(taxRate / 2).toFixed(1)}%)</dt>
                  <dd class="mono" style={{ margin: 0 }}>{(calc.tax / 2).toFixed(2)}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <dt class="muted">SGST ({(taxRate / 2).toFixed(1)}%)</dt>
                  <dd class="mono" style={{ margin: 0 }}>{(calc.tax / 2).toFixed(2)}</dd>
                </div>
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '10px', borderTop: '1px solid var(--border)', fontSize: '16px' }}>
              <dt style={{ fontWeight: 500 }}>Final invoice total</dt>
              <dd class="mono" style={{ margin: 0, fontWeight: 600, color: 'var(--primary-text)' }}>{calc.total.toFixed(2)}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Searchable Ecommerce HSN Finder */}
      <div class="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '17px' }}>Ecommerce HSN Code Finder (click any row to load its GST rate)</h3>
          <input
            class="input"
            style={{ maxWidth: '300px' }}
            placeholder="Search kurta, candle, jewelry, 6109…"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
        </div>

        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>HSN</th>
                <th>Category</th>
                <th>Product Description</th>
                <th>GST Slab</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} class="muted" style={{ textAlign: 'center', padding: '18px' }}>
                    No matching HSN codes for &ldquo;{query}&rdquo;. Try a broader keyword like cotton, candle, bottle, or jewelry.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const effPct = getDynamicGstPct(item, amount);
                  const isSelected = selectedHsn === item.hsn;
                  return (
                    <tr
                      key={item.hsn}
                      tabIndex={0}
                      role="button"
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'var(--primary-soft)' : undefined,
                      }}
                      onClick={() => selectHsnEntry(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectHsnEntry(item);
                        }
                      }}
                    >
                      <td class="mono" style={{ fontWeight: 500 }}>{item.hsn}</td>
                      <td><span class="badge badge-neutral">{item.category}</span></td>
                      <td class="muted" style={{ fontSize: '13px' }}>{item.description}</td>
                      <td class="mono" style={{ fontWeight: 500, color: 'var(--primary-text)' }}>{effPct}%</td>
                      <td>
                        <button
                          type="button"
                          class="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectHsnEntry(item);
                          }}
                        >
                          Use {effPct}%
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
