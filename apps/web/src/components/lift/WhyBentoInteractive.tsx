export default function WhyBentoInteractive() {
  return (
    <div class="ll-why-bento">
      <style>{`
        .ll-why-bento {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 14px;
        }
        @media (min-width: 640px) {
          .ll-why-bento {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1080px) {
          .ll-why-bento {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 16px;
          }
        }
        .ll-wb-card {
          position: relative;
          border-radius: 18px;
          border: 1px solid var(--border);
          background: var(--surface);
          padding: 20px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 16px;
          text-decoration: none;
          color: var(--text);
          overflow: hidden;
          transition:
            border-color 200ms var(--ease-out),
            background-color 200ms var(--ease-out),
            transform 220ms var(--ease-out),
            box-shadow 220ms var(--ease-out);
        }
        @media (min-width: 1080px) {
          .ll-wb-card {
            border-radius: 20px;
            padding: 24px;
            gap: 24px;
            min-height: 320px;
          }
        }
        .ll-wb-card:hover {
          text-decoration: none;
          border-color: var(--border-strong);
          background: var(--elevated);
          transform: translateY(-2px);
          box-shadow: var(--shadow-sm);
        }
        .ll-wb-card.is-dark {
          background: #0D0E10;
          border-color: rgba(255, 255, 255, 0.08);
          color: #FFFFFF;
          box-shadow: 0 20px 44px rgba(13, 14, 16, 0.16);
        }
        .ll-wb-card.is-dark:hover {
          background: #121418;
          border-color: rgba(255, 255, 255, 0.16);
          box-shadow: 0 24px 52px rgba(13, 14, 16, 0.24);
        }
        .ll-wb-copy {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .ll-wb-title {
          margin: 0;
          font-family: var(--font-heading);
          font-size: 18px;
          font-weight: 500;
          line-height: 1.25;
          letter-spacing: -0.02em;
          color: var(--text);
        }
        .ll-wb-card.is-dark .ll-wb-title {
          color: #FFFFFF;
        }
        .ll-wb-body {
          margin: 0;
          font-size: 13.5px;
          line-height: 20px;
          color: var(--text-secondary);
        }
        .ll-wb-card.is-dark .ll-wb-body {
          color: rgba(255, 255, 255, 0.66);
        }
        .ll-wb-plate {
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--elevated);
          height: 112px;
          display: grid;
          place-items: center;
          padding: 12px;
          color: var(--text-secondary);
          transition: border-color 200ms ease, color 200ms ease;
        }
        .ll-wb-card:hover .ll-wb-plate {
          border-color: var(--border-strong);
          color: var(--text);
        }
        .ll-wb-card.is-dark .ll-wb-plate {
          background: #17191D;
          border-color: rgba(255, 255, 255, 0.08);
          color: rgba(255, 255, 255, 0.88);
        }
        .ll-wb-card.is-dark:hover .ll-wb-plate {
          border-color: rgba(255, 255, 255, 0.16);
          color: #FFFFFF;
        }
        @keyframes ll-calm-beam {
          from { stroke-dashoffset: 64; }
          to { stroke-dashoffset: 0; }
        }
        .ll-calm-pulse {
          stroke-dasharray: 12 52;
          animation: ll-calm-beam 2.8s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ll-calm-pulse {
            animation: none;
            stroke-dasharray: none;
          }
        }
      `}</style>

      {/* 01: Cross-List CSV Migrator */}
      <a href="/cross-list" class="ll-wb-card">
        <div class="ll-wb-copy">
          <h3 class="ll-wb-title">Cross-List CSV Migrator</h3>
          <p class="ll-wb-body">
            Convert Shopify, Amazon, or Flipkart spreadsheets into compliant flat files for 9 channels at once.
          </p>
        </div>

        <div class="ll-wb-plate" aria-hidden="true">
          <svg width="164" height="68" viewBox="0 0 164 68" fill="none">
            <path d="M32 34 C 58 34, 62 34, 76 34" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.4" />
            <path d="M90 34 C 110 34, 114 14, 134 14" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.4" />
            <path d="M90 34 C 110 34, 114 34, 134 34" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.4" />
            <path d="M90 34 C 110 34, 114 54, 134 54" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.4" />

            <path d="M32 34 C 58 34, 62 34, 76 34" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" class="ll-calm-pulse" />
            <path d="M90 34 C 110 34, 114 14, 134 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" class="ll-calm-pulse" />
            <path d="M90 34 C 110 34, 114 54, 134 54" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" class="ll-calm-pulse" />

            <rect x="6" y="23" width="28" height="22" rx="6" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.3" />
            <circle cx="83" cy="34" r="8" stroke="currentColor" stroke-width="1.5" />
            <circle cx="83" cy="34" r="2.5" fill="currentColor" />
            <rect x="134" y="6" width="24" height="16" rx="5" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.3" />
            <rect x="134" y="26" width="24" height="16" rx="5" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.3" />
            <rect x="134" y="46" width="24" height="16" rx="5" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.3" />
          </svg>
        </div>
      </a>

      {/* 02: Listing Doctor */}
      <a href="/doctor" class="ll-wb-card">
        <div class="ll-wb-copy">
          <h3 class="ll-wb-title">Listing Doctor &amp; Audits</h3>
          <p class="ll-wb-body">
            Paste any live product URL to catch suppression risks and Rufus gaps, then rewrite to 90+ score.
          </p>
        </div>

        <div class="ll-wb-plate" aria-hidden="true">
          <svg width="144" height="68" viewBox="0 0 144 68" fill="none">
            <circle cx="44" cy="34" r="22" stroke="currentColor" stroke-opacity="0.18" stroke-width="2" />
            <circle
              cx="44"
              cy="34"
              r="22"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-dasharray="124 18"
              transform="rotate(-90 44 34)"
            />
            <path d="M36 34.5 41.5 40 53 28.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <line x1="80" y1="24" x2="128" y2="24" stroke="currentColor" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round" />
            <line x1="80" y1="34" x2="118" y2="34" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.6" stroke-linecap="round" />
            <line x1="80" y1="44" x2="108" y2="44" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </div>
      </a>

      {/* 03: Universal 1-Click Auto-Fill Agent — Signature Jet-Black Monolith */}
      <a href="/autofill" class="ll-wb-card is-dark">
        <div class="ll-wb-copy">
          <h3 class="ll-wb-title">1-Click Auto-Fill Agent</h3>
          <p class="ll-wb-body">
            8 KB browser agent fills titles, bullets, tags, and specs inside 9 logged-in portals with zero passwords and instant Undo.
          </p>
        </div>

        <div class="ll-wb-plate" aria-hidden="true">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <path
              d="M16 42 C 16 26, 26 18, 32 18 C 38 18, 48 26, 48 42"
              stroke="currentColor"
              stroke-opacity="0.35"
              stroke-width="1.5"
              stroke-linecap="round"
            />
            <line x1="20" y1="18" x2="44" y2="18" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.4" />
            <circle cx="18" cy="18" r="2.5" stroke="currentColor" stroke-width="1.4" />
            <circle cx="46" cy="18" r="2.5" stroke="currentColor" stroke-width="1.4" />
            <rect x="28" y="14" width="8" height="8" rx="2" fill="#17191D" stroke="currentColor" stroke-width="1.6" />
            <path d="M32 22v10l9 14H23l9-14Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
            <circle cx="32" cy="38" r="2.2" fill="#C7F449" />
          </svg>
        </div>
      </a>

      {/* 04: 9 Languages & Margin Rules */}
      <a href="/studio" class="ll-wb-card">
        <div class="ll-wb-copy">
          <h3 class="ll-wb-title">9 Languages &amp; Margin Rules</h3>
          <p class="ll-wb-body">
            Write locally in 9 languages, pick from 3 CTR title angles, and verify real net margin per channel.
          </p>
        </div>

        <div class="ll-wb-plate" aria-hidden="true">
          <svg width="156" height="68" viewBox="0 0 156 68" fill="none">
            <rect x="12" y="14" width="38" height="22" rx="6" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.3" />
            <text x="31" y="29" text-anchor="middle" fill="currentColor" font-size="10" font-family="var(--font-mono)" font-weight="500">EN</text>
            <rect x="59" y="14" width="38" height="22" rx="6" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.3" />
            <text x="78" y="29" text-anchor="middle" fill="currentColor" fill-opacity="0.65" font-size="10" font-family="var(--font-mono)">HI</text>
            <rect x="106" y="14" width="38" height="22" rx="6" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.3" />
            <text x="125" y="29" text-anchor="middle" fill="currentColor" fill-opacity="0.65" font-size="10" font-family="var(--font-mono)">DE</text>
            <line x1="16" y1="50" x2="108" y2="50" stroke="currentColor" stroke-opacity="0.2" stroke-width="3" stroke-linecap="round" />
            <line x1="16" y1="50" x2="86" y2="50" stroke="currentColor" stroke-opacity="0.7" stroke-width="3" stroke-linecap="round" />
            <text x="140" y="53" text-anchor="end" fill="currentColor" font-size="10" font-family="var(--font-mono)" font-weight="500">36%</text>
          </svg>
        </div>
      </a>
    </div>
  );
}
