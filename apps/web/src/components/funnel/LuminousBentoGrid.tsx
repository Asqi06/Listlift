const BENTO_CARDS = [
  {
    span: 'lb-span-6',
    image: '/images/home/bento-01-marketplaces.webp',
    alt: '3D studio illustration of five fanned dark glass storefront cards representing nine ecommerce marketplaces',
    title: '9 Marketplaces, Exact Limits',
    body: 'Flipkart, Meesho, Amazon, Shopify, Etsy, eBay, Walmart, Shopee, and custom stores, each formatted to its real title cap and UTF-8 byte budget.',
  },
  {
    span: 'lb-span-6',
    image: '/images/home/bento-02-categories.webp',
    alt: '3D studio still life of five retail product categories resting on dark slate pedestals',
    title: 'Structured for Real Retail Specs',
    body: 'From handloom apparel and kitchenware to beauty, jewellery, electronics, and handmade crafts, buyer filters, HSN codes, and care notes stay locked.',
  },
  {
    span: 'lb-span-4',
    image: '/images/home/bento-03-compliance.webp',
    alt: '3D smoked-glass compliance shield with glowing emerald checkmark over a verified listing card',
    title: 'Claim-Safe & Byte-Checked',
    body: 'Avoid catalog suppression before you hit submit. Every field is validated against marketplace policies automatically.',
  },
  {
    span: 'lb-span-4',
    image: '/images/home/bento-04-pipeline.webp',
    alt: '3D rising light ribbon connecting camera capture, structured specs, rule calibration, and storefront publishing',
    title: 'Photo to Portal in Under a Minute',
    body: 'One clean pipeline replaces manual spreadsheets, prompt trial-and-error, and slow tab-by-tab copy-pasting.',
  },
] as const;

const SUITE_LINKS = [
  { name: 'Studio', href: '/studio' },
  { name: 'Auto-Fill', href: '/autofill' },
  { name: 'Doctor', href: '/doctor' },
  { name: 'Cross-List CSV', href: '/cross-list' },
  { name: '12 Free Tools', href: '/tools/' },
];

export default function LuminousBentoGrid() {
  return (
    <div class="lb-grid" data-stagger>
      {BENTO_CARDS.map((card) => (
        <article key={card.title} class={`lb-card ${card.span} ll-glow-card`}>
          <div class="lb-visual lb-art-stage">
            <img
              src={card.image}
              alt={card.alt}
              width={960}
              height={540}
              loading="lazy"
              decoding="async"
              class="lb-art-img"
            />
          </div>

          <div class="lb-copy">
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </div>
        </article>
      ))}

      {/* CARD 5: 5-Tool Workspace Rendered Deck + Direct Tool Links */}
      <article class="lb-card lb-span-4 ll-glow-card">
        <div class="lb-visual lb-art-stage">
          <img
            src="/images/home/bento-05-suite.webp"
            alt="3D studio illustration of five tactile anodized tool tiles representing the ListLift seller suite"
            width={960}
            height={540}
            loading="lazy"
            decoding="async"
            class="lb-art-img"
          />
        </div>

        <div class="lb-copy">
          <h3>Five Tools, One Subscription</h3>
          <p>
            Studio, 8 KB Auto-Fill, Listing Doctor, 500-SKU Cross-List CSV, and 12 browser seller utilities included together.
          </p>
          <div class="lb-tool-pills">
            {SUITE_LINKS.map((item) => (
              <a key={item.href} href={item.href} class="lb-tool-pill">
                {item.name}
              </a>
            ))}
          </div>
        </div>
      </article>
    </div>
  );
}
