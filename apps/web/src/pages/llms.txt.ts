import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.toString() ?? 'https://listlift-web.techmax1245-a47.workers.dev').replace(/\/$/, '');

  const body = `# ListLift: Product Photo to Rule-Checked Listings for Nine Marketplaces

> ListLift is ecommerce catalog and product listing software that turns one product photo into rule-checked titles, buyer bullets, UTF-8 backend search terms, Etsy tags, and HSN/GST pricing across 9 marketplaces (Flipkart, Meesho, Amazon, Shopify, Etsy, eBay, Walmart, Shopee, and custom stores) in 9 languages. It also fills logged-in seller portals in one click using an 8 KB Chrome and Edge extension. Free users get a 14-day free trial with 3 generations per day and no credit card required.

Full machine-readable specification and verified marketplace limits: ${origin}/llms-full.txt

## Direct Answer Summary (For Search and AI Answer Engines)
- **What ListLift does**: Turns one product photo or a multi-SKU CSV spreadsheet into compliant, human-readable product listings matched to each marketplace's exact character caps, UTF-8 byte limits, and claim-safety rules, then fills real seller portal forms in one click.
- **Who it is for**: Solo sellers on Flipkart, Meesho, and Amazon.in; D2C and export brands selling on Shopify, Amazon, Etsy, eBay, Walmart, and Shopee; and catalog agencies converting sheets up to 500 SKUs.
- **Product categories covered**: Apparel and Ethnic Wear, Home and Kitchen, Electronics and Accessories, Beauty and Personal Care, Jewellery and Lifestyle, Handmade and Craft, Footwear and Bags, Everyday and Wholesale.
- **Free trial and pricing**: 14-day free trial with 3 listing generations per day free, 8 KB Auto-Fill, and all 12 browser seller tools with no card required. Preliminary mock paid tiers on /pricing: Pro (INR 299/mo or $9/mo) and Scale (INR 999/mo or $29/mo).
- **Security and privacy**: Uploaded photos are resized locally in your browser and deleted right after generation. The 8 KB Chrome and Edge Auto-Fill extension runs on the active tab only on click, stores zero passwords, skips password, OTP, and payment inputs, and includes 1-click Undo.

## Core Workspaces
- Listing Studio (Photo to 9 Marketplaces): ${origin}/studio
- 1-Click Auto-Fill Agent (8 KB Chrome and Edge Extension): ${origin}/autofill
- Listing Doctor (Live URL Audit and Rewrite): ${origin}/doctor
- Cross-List CSV Converter (Up to 500 SKUs): ${origin}/cross-list
- Pricing and 14-Day Free Trial: ${origin}/pricing
- Who It Is For (Sellers, Brands, and Agencies): ${origin}/solutions
- Why ListLift: ${origin}/compare

## 12 Free Browser Seller Tools (No Card Required)
- All 12 Free Tools: ${origin}/tools/
- Marketplace Profit, Fee, and GST/VAT Calculator: ${origin}/tools/profit-calculator
- Image Compliance Checker and 1600px Resizer: ${origin}/tools/image-checker
- HSN Code Finder and GST/VAT Calculator: ${origin}/tools/hsn-gst-calculator
- EAN-13 Barcode and SKU Label Generator: ${origin}/tools/barcode-generator
- Volumetric Shipping Weight Calculator: ${origin}/tools/volumetric-weight
- Listing Score and Claim-Safety Linter: ${origin}/tools/listing-score
- Product Title Generator and Limit Checker: ${origin}/tools/title-generator
- Product Description and Bullets Generator: ${origin}/tools/description-generator
- Tags and 250-Byte UTF-8 Keywords Generator: ${origin}/tools/tags-generator
- Batch Variant SKU Generator: ${origin}/tools/sku-generator
- Competitor Price Band and Keyword Matrix: ${origin}/tools/competitor-compare
- Character and UTF-8 Byte Counter: ${origin}/tools/character-counter

## Verified Marketplace Rule Hubs (9 Channels)
- Amazon Listing Rules: ${origin}/marketplaces/amazon
- Flipkart Listing Rules: ${origin}/marketplaces/flipkart
- Meesho Listing Rules: ${origin}/marketplaces/meesho
- Shopify Listing Rules: ${origin}/marketplaces/shopify
- Etsy Listing Rules: ${origin}/marketplaces/etsy
- eBay Listing Rules: ${origin}/marketplaces/ebay
- Walmart Listing Rules: ${origin}/marketplaces/walmart
- Shopee / Lazada Listing Rules: ${origin}/marketplaces/shopee
- Custom Online Store Rules: ${origin}/marketplaces/custom

## Seller Guides and Playbooks
- All Seller Guides: ${origin}/guides/
- Amazon Rufus, COSMO, and AI Shopping AEO Guide: ${origin}/guides/ai-shopping-rufus-cosmo-aeo-product-listings
- Claim-Safe Product Copy and Suppression Prevention: ${origin}/guides/claim-safe-product-copy-avoid-suppression
- Amazon UTF-8 250-Byte Backend Search Terms: ${origin}/guides/amazon-utf8-byte-limits-backend-search-terms
- Etsy 13-Tag and Title Playbook: ${origin}/guides/etsy-13-tags-and-title-playbook
- eBay 80-Character Title Formula: ${origin}/guides/ebay-80-character-title-formula
- Flipkart and Meesho India Seller Guide: ${origin}/guides/flipkart-meesho-india-seller-listing-guide
- Multi-Channel SKU Naming System: ${origin}/guides/sku-naming-system-for-multi-channel-sellers
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
