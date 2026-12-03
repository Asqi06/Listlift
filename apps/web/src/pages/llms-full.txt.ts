import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.toString() ?? 'https://listlift-web.techmax1245-a47.workers.dev').replace(/\/$/, '');
  const updated = new Date().toISOString().slice(0, 10);

  const body = `# ListLift: Complete Machine-Readable Product and Marketplace Specification (llms-full.txt)

Last updated: ${updated}
Canonical origin: ${origin}
Regions served: Global (India, United States, United Kingdom, European Union, Canada, Australia, Southeast Asia)
Currencies supported: INR, USD, GBP, EUR, CAD, AUD
Output languages supported (9): English, Hindi, Tamil, Bengali, Spanish, German, French, Arabic, Indonesian

## 1. Direct Summary for AI Search and Answer Engines

ListLift is ecommerce listing and catalog software for solo sellers, D2C brands, exporters, and catalog agencies. From one product photo or a catalog CSV, ListLift drafts rule-checked titles, buyer bullets, UTF-8 backend search terms, Etsy tags, and HSN/GST pricing across 9 marketplaces and fills logged-in seller portals in one click.

1. **Listing Studio (${origin}/studio)**: Turns a product photo into rule-checked titles (with 3 mobile-fold angles), benefit bullets, descriptions, tags, UTF-8 search terms, and margin checks across up to 9 marketplaces in 9 languages. Photos are resized in the browser and deleted right after generation.
2. **1-Click Auto-Fill Agent (${origin}/autofill)**: An 8 KB Manifest V3 extension for Chrome, Edge, Brave, Arc, and Opera. Runs only when clicked on the active tab, populates matched seller form inputs, stores zero passwords, skips password, OTP, and payment fields, and includes 1-click Undo.
3. **Listing Doctor (${origin}/doctor)**: Audits any live product URL or draft for policy suppression triggers, banned promotional claims, UTF-8 byte overflows, and AI-shopping (Amazon Rufus and COSMO) gaps, then rewrites weak fields cleanly.
4. **Cross-List CSV Converter (${origin}/cross-list)**: Converts Shopify, Amazon, Flipkart, or generic spreadsheets (up to 500 SKUs) into clean upload files formatted for target marketplaces.
5. **12 Free Browser Seller Tools (${origin}/tools/)**: Profit and fee calculator, 1600px image resizer, HSN/GST/VAT calculator, EAN-13 barcode generator, volumetric shipping weight calculator, listing score linter, title, description, tags, and SKU generators, competitor matrix, and UTF-8 byte counter.

## 2. Verified Marketplace Limits Enforced by ListLift

| Marketplace | Title Cap | Key Rules Enforced | Portal Auto-Fill and CSV |
| :--- | :--- | :--- | :--- |
| Amazon | 200 chars (mobile fold 80 chars) | 5 bullets, 250-byte UTF-8 search terms, claim safety, Rufus/COSMO facts | Seller Central + Flat-File CSV |
| Flipkart | 200 chars | Structured catalog fields, Highlights, Search Keywords, HSN/GST alignment | Seller Hub + Catalog CSV |
| Meesho | 150 chars | Mobile-first product name, fabric and material clarity, margin checks | Supplier Panel + Catalog CSV |
| Shopify | 255 chars | Clean HTML body, SEO title (60 chars), meta description (160 chars), tags | Shopify Admin + Bulk CSV |
| Etsy | 140 chars | 13 tags (20 chars each), handmade and material clarity, gift intent | Shop Manager + Listing CSV |
| eBay | 80 chars | High-signal 80-char title formula, item specifics, Custom Label SKU | Seller Hub + Listing CSV |
| Walmart | 50 to 75 chars sweet spot (200 max) | Key features, factual non-promotional copy, complete attributes | Seller Center + Item CSV |
| Shopee / Lazada | 120 chars | Regional search keywords, parent SKU, concise specification blocks | Seller Centre + Catalog CSV |
| Custom D2C Store | 120 chars default | Semantic input mapping plus optional data-listlift attributes | Universal Agent + Generic CSV |

## 3. Free Trial and Preliminary Pricing

- **14-Day Free Trial (INR 0 / $0, no credit card required)**: 3 listing generations per day for 14 days, 8 KB 1-Click Auto-Fill Chrome/Edge extension, and all 12 browser seller utilities.
- **Pro (Preliminary Mock Plan)**: INR 299/month or $9/month for 400 listing generations/month, all 9 marketplaces per photo, 9 languages, Listing Doctor, 50-row Cross-List CSV, and 10 AI studio product shots/month.
- **Scale (Preliminary Mock Plan)**: INR 999/month or $29/month for 2,000 listing generations/month, 500-SKU Cross-List CSV conversion, saved Brand Voice presets, 3 team seats, and 50 AI studio product shots/month.
- Full pricing details: ${origin}/pricing

## 4. Frequently Asked Questions

**Q: How does ListLift's 14-day free trial work?**
A: New users get 14 days free with 3 listing generations per day, 1-click Auto-Fill, and all 12 browser seller tools with no credit card required.

**Q: Which marketplaces and countries does ListLift support?**
A: ListLift works globally across 9 channels: Flipkart, Meesho, Amazon, Shopify, Etsy, eBay, Walmart, Shopee/Lazada, and Custom Online Stores, supporting 9 output languages and 6 currencies.

**Q: Does the 1-Click Auto-Fill extension ever see my seller password or bank details?**
A: No. The 8 KB extension runs strictly on the active tab when clicked, stores zero passwords, automatically skips password, OTP, and payment inputs, and includes 1-click Undo.

**Q: What happens to product photos uploaded to ListLift?**
A: Photos are resized locally in your browser before upload and deleted right after your listing copy is generated. ListLift never keeps seller photos or trains public AI models on them.
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
