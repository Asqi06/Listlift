import { useState } from 'preact/hooks';

export interface FaqEntry {
  q: string;
  a: string;
}

const FAQ_ENTRIES: FaqEntry[] = [
  {
    q: 'How is ListLift different from typical per-credit listing generators?',
    a: 'Typical per-credit apps lock trials behind signups, cover 1–2 regional portals, charge ₹2.50–₹10 ($0.15–$0.45) per listing, and stop at copy-paste. ListLift runs free without signup, covers 8 global marketplaces plus custom stores, includes a 500-SKU CSV migrator and 1-click Auto-Fill Agent, and drops unit cost to ₹0.42 ($0.012).',
  },
  {
    q: 'Can I use ListLift without signing up or creating a password?',
    a: 'Yes. Listing Studio (3 full photo runs every day across 2 channels), all 12 browser seller utilities, and the 8 KB Chrome/Edge Auto-Fill Agent work immediately with zero signup, zero OTP, and zero card. Sign in with Google or an email link only if you upgrade.',
  },
  {
    q: 'How does the 1-Click Auto-Fill Agent work without my seller password?',
    a: 'It uses on-demand Manifest V3 activeTab injection strictly when you click the pinned LL icon inside your already logged-in portal tab. It maps labels, ARIA fields, rich-text editors, and Shadow DOM inputs, skips password and payment fields automatically, and supports 1-click Undo.',
  },
  {
    q: 'Are listings optimized for Amazon Rufus, COSMO, and AI shopping engines?',
    a: 'Yes. Every run structures concrete material, dimensions, compatibility, care, and buyer use-case facts while stripping banned promotional claims — helping listings pass both traditional keyword indexing and AI shopping assistants like Amazon Rufus, Google AI Shopping, and ChatGPT Shopping.',
  },
  {
    q: 'Which marketplaces and custom stores does ListLift support?',
    a: 'ListLift enforces verified character and UTF-8 byte caps for Amazon, Flipkart, Etsy, Shopify, Meesho, eBay, Walmart, and Shopee/Lazada, plus semantic 1-click Auto-Fill for WooCommerce, Magento, and custom D2C admin panels.',
  },
  {
    q: 'What is the difference between Monthly/Annual plans and Credit Packs?',
    a: 'Starter (₹149/$4), Pro (₹299/$9 for 400 listings), Growth (₹799/$24), and Agency (₹2,499/$69) reset monthly at the lowest cost per listing. One-time Razorpay Credit Packs (₹299/$5 for 150 credits) never expire. Every paid plan includes Score 85+ or credit back plus a 7-day refund.',
  },
];

export default function InteractiveFaqBento() {
  const [openKey, setOpenKey] = useState<string | null>(null);

  return (
    <div class="ll-faq-grid">
      <style>{`
        .ll-faq-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          align-items: start;
        }
        @media (min-width: 820px) {
          .ll-faq-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .ll-faq-item {
          border-radius: 14px;
          border: 1px solid transparent;
          background: var(--subtle);
          transition: background-color 180ms ease, border-color 180ms ease;
        }
        .ll-faq-item:hover {
          background: color-mix(in srgb, var(--subtle) 78%, var(--border-strong));
        }
        .ll-faq-item.is-open {
          background: var(--elevated);
          border-color: var(--border);
          box-shadow: var(--shadow-sm);
        }
        .ll-faq-btn {
          width: 100%;
          text-align: left;
          padding: 18px 22px;
          border: none;
          background: transparent;
          color: var(--text);
          font-family: var(--font-ui);
          font-size: 14.5px;
          font-weight: 450;
          line-height: 21px;
          cursor: pointer;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
        }
        .ll-faq-plus {
          display: inline-grid;
          place-items: center;
          width: 22px;
          height: 22px;
          flex-shrink: 0;
          color: var(--muted);
          transition: transform 220ms var(--ease-out), color 180ms ease;
        }
        .ll-faq-item.is-open .ll-faq-plus {
          transform: rotate(45deg);
          color: var(--text);
        }
        .ll-faq-panel {
          display: grid;
          grid-template-rows: 0fr;
          transition: grid-template-rows 240ms var(--ease-out);
        }
        .ll-faq-item.is-open .ll-faq-panel {
          grid-template-rows: 1fr;
        }
        .ll-faq-panel-inner {
          overflow: hidden;
        }
        .ll-faq-answer {
          margin: 0;
          padding: 0 22px 18px;
          font-size: 13.5px;
          line-height: 21px;
          color: var(--text-secondary);
        }
      `}</style>

      {FAQ_ENTRIES.map((item) => {
        const isOpen = openKey === item.q;
        return (
          <div key={item.q} class={`ll-faq-item${isOpen ? ' is-open' : ''}`}>
            <button
              type="button"
              class="ll-faq-btn"
              aria-expanded={isOpen}
              onClick={() => setOpenKey(isOpen ? null : item.q)}
            >
              <span>{item.q}</span>
              <span class="ll-faq-plus" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
            </button>
            <div class="ll-faq-panel">
              <div class="ll-faq-panel-inner">
                <p class="ll-faq-answer">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
