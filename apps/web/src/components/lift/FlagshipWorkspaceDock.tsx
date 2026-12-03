const EDITORIAL_WORKSPACES = [
  {
    href: '/studio',
    badge: 'Flagship',
    image: '/images/card-studio.webp',
    alt: 'Minimal studio tabletop product photography on white architectural plinths',
    tags: ['Photo to Listing', '9 Channels', '9 Languages'],
    title: 'Listing Studio: Turn one phone photo into compliant copy across 9 marketplaces',
    summary:
      'Generate claim-safe titles, 5 bullets, 250-byte backend terms, 3 CTR angles, and studio shots without signing up.',
  },
  {
    href: '/cross-list',
    badge: '500 SKUs',
    image: '/images/card-crosslist.webp',
    alt: 'Sculptural tangerine and charcoal circular waves representing multi-channel catalog conversion',
    tags: ['CSV Migrator', 'Flat Files', 'Bulk Sync'],
    title: 'Cross-List CSV: Convert entire Shopify, Amazon, or Flipkart catalogs in minutes',
    summary:
      'Map columns automatically and export ready-to-upload marketplace flat files with enforced character limits.',
  },
  {
    href: '/doctor',
    badge: '1-Click Heal',
    image: '/images/card-doctor.webp',
    alt: 'Obsidian matte sculptural ribbon with warm amber lighting representing precision listing audits',
    tags: ['URL Audit', 'Rufus SEO', 'Policy Safe'],
    title: 'Listing Doctor: Audit live product URLs and eliminate suppression risks before they cost sales',
    summary:
      'Spot banned claims, missing attributes, and byte overflows, then rewrite to 90+ and auto-fill back into your portal.',
  },
];

export default function FlagshipWorkspaceDock() {
  return (
    <div class="ll-editorial-trio" data-bento-group>
      <style>{`
        .ll-editorial-trio {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 28px;
        }
        @media (min-width: 820px) {
          .ll-editorial-trio {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 22px;
          }
        }
        .ll-ed-card {
          display: flex;
          flex-direction: column;
          gap: 14px;
          text-decoration: none;
          color: var(--text);
        }
        .ll-ed-card:hover {
          text-decoration: none;
        }
        .ll-ed-media {
          position: relative;
          width: 100%;
          aspect-ratio: 4 / 3;
          border-radius: 18px;
          overflow: hidden;
          background: var(--surface);
          border: 1px solid var(--border);
        }
        .ll-ed-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 520ms var(--ease-out);
        }
        @media (hover: hover) and (pointer: fine) {
          .ll-ed-card:hover .ll-ed-media img {
            transform: scale(1.038);
          }
        }
        .ll-ed-pill {
          position: absolute;
          top: 12px;
          left: 12px;
          padding: 4px 10px;
          border-radius: 999px;
          background: rgba(13, 14, 16, 0.42);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #FFFFFF;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: -0.01em;
        }
        .ll-ed-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .ll-ed-tag {
          padding: 4px 10px;
          border-radius: 999px;
          background: var(--subtle);
          color: var(--text-secondary);
          font-size: 11.5px;
          font-weight: 450;
          line-height: 1.2;
        }
        .ll-ed-title {
          margin: 0;
          font-family: var(--font-heading);
          font-size: 16.5px;
          font-weight: 500;
          line-height: 1.32;
          letter-spacing: -0.02em;
          color: var(--text);
          transition: color 160ms ease;
        }
        .ll-ed-card:hover .ll-ed-title {
          color: var(--primary-text);
        }
        .ll-ed-summary {
          margin: 0;
          font-size: 13.5px;
          line-height: 20px;
          color: var(--text-secondary);
        }
      `}</style>

      {EDITORIAL_WORKSPACES.map((item) => (
        <a key={item.href} href={item.href} class="ll-ed-card">
          <div class="ll-ed-media">
            <img src={item.image} alt={item.alt} width="960" height="720" loading="lazy" decoding="async" />
            <span class="ll-ed-pill">{item.badge}</span>
          </div>

          <div class="ll-ed-tags">
            {item.tags.map((tag) => (
              <span key={tag} class="ll-ed-tag">
                {tag}
              </span>
            ))}
          </div>

          <h3 class="ll-ed-title">{item.title}</h3>
          <p class="ll-ed-summary">{item.summary}</p>
        </a>
      ))}
    </div>
  );
}
