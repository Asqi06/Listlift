export default function BenchmarkVisualBento() {
  return (
    <div class="ll-bench-visual" data-bento-group>
      <style>{`
        .ll-bench-visual {
          margin-top: 16px;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 680px) {
          .ll-bench-visual {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1080px) {
          .ll-bench-visual {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .ll-bv-card {
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--elevated);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .ll-bv-bars {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding-top: 4px;
        }
        .ll-bv-row {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .ll-bv-row-head {
          display: flex;
          justify-content: space-between;
          font-size: 11.5px;
        }
        .ll-bv-track {
          height: 6px;
          border-radius: 999px;
          background: var(--subtle);
          overflow: hidden;
        }
        .ll-bv-fill-ll {
          height: 100%;
          border-radius: 999px;
          background: var(--primary-text);
        }
        .ll-bv-fill-other {
          height: 100%;
          border-radius: 999px;
          background: var(--border-strong);
        }
      `}</style>

      {/* 1. Effective Cost per Listing Bar Visual */}
      <div class="ll-bv-card bento-tile">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span class="meta">Cost per listing</span>
          <span class="mono" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--primary-text)' }}>
            ₹0.42
          </span>
        </div>
        <div class="ll-bv-bars">
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span style={{ fontWeight: 500 }}>ListLift plans</span>
              <span class="mono meta">₹0.42–₹0.75</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-ll" style={{ width: '14%' }} /></div>
          </div>
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span class="muted">Typical credit tools</span>
              <span class="mono meta">₹2.50–₹10.00</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-other" style={{ width: '92%' }} /></div>
          </div>
        </div>
      </div>

      {/* 2. Channels Coverage */}
      <div class="ll-bv-card bento-tile">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span class="meta">Global reach</span>
          <span class="mono" style={{ fontSize: '18px', fontWeight: 600 }} data-count="9" data-suffix=" portals">
            9 portals
          </span>
        </div>
        <div class="ll-bv-bars">
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span style={{ fontWeight: 500 }}>ListLift</span>
              <span class="mono meta">8 global + D2C</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-ll" style={{ width: '100%' }} /></div>
          </div>
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span class="muted">Typical tools</span>
              <span class="mono meta">1–5 regional</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-other" style={{ width: '42%' }} /></div>
          </div>
        </div>
      </div>

      {/* 3. Bulk CSV Migration */}
      <div class="ll-bv-card bento-tile">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span class="meta">Cross-List batch</span>
          <span class="mono" style={{ fontSize: '18px', fontWeight: 600 }} data-count="500" data-suffix=" SKUs">
            500 SKUs
          </span>
        </div>
        <div class="ll-bv-bars">
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span style={{ fontWeight: 500 }}>ListLift</span>
              <span class="mono meta">CSV → 9 flat files</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-ll" style={{ width: '100%' }} /></div>
          </div>
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span class="muted">Typical tools</span>
              <span class="mono meta">Single drafts</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-other" style={{ width: '10%' }} /></div>
          </div>
        </div>
      </div>

      {/* 4. Portal Publishing */}
      <div class="ll-bv-card bento-tile">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span class="meta">Portal publishing</span>
          <span class="mono" style={{ fontSize: '18px', fontWeight: 600 }} data-count="8" data-suffix=" KB">
            8 KB
          </span>
        </div>
        <div class="ll-bv-bars">
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span style={{ fontWeight: 500 }}>ListLift</span>
              <span class="mono meta">1-click + Undo</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-ll" style={{ width: '100%' }} /></div>
          </div>
          <div class="ll-bv-row">
            <div class="ll-bv-row-head">
              <span class="muted">Typical tools</span>
              <span class="mono meta">Copy-paste</span>
            </div>
            <div class="ll-bv-track"><div class="ll-bv-fill-other" style={{ width: '24%' }} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
