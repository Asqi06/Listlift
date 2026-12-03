# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Solo marketplace sellers** — 10–300 SKUs, often listing from a phone, doing everything alone. India-first (Flipkart, Meesho, Amazon.in) and global (Amazon, Etsy, eBay, Shopify, Walmart, Shopee). They need correct, channel-specific listings without learning each portal's rulebook.
- **Growing D2C and export brands** — publish the same SKU across Indian and global stores, need one source of truth and live-listing repair.
- **Catalog agencies and VAs** — bulk CSV migrations, client Brand Voice presets, shareable previews, lowest per-SKU cost.
- **Marketplace-curious beginners** — need plain-language guidance on what a SKU, tag, HSN code, or suppression risk actually is.

## Product Purpose

Turn one product photo into complete, rule-checked listings for 9 marketplaces in 9 languages, then fill the seller's live portal in one click. Success means a seller publishes a correct listing in minutes instead of editing and pasting across portals for 25 minutes per SKU, without rejected or suppressed listings.

## Positioning

The listing tool that shows its homework and finishes the job. Competitors generate generic copy that the seller still has to trim, validate, and paste. ListLift enforces each channel's real limits and banned-claim patterns, grounds copy in product facts, calculates HSN/GST margins, and writes directly into the seller portal through an 8 KB extension — with free runs before any signup.

## Operating Context

Sellers work inside marketplace seller portals (Flipkart Seller Hub, Meesho Supplier Panel, Amazon Seller Central, Shopify admin, Etsy Shop Manager, eBay Seller Hub, Walmart Seller Center, Shopee Seller Centre, custom store admins). Their inputs are phone photos, supplier spec sheets, competitor URLs, and existing catalog CSVs. Their vocabulary includes SKU, HSN, GST/VAT, MOQ, suppression, claim-safe, backend search terms, UTF-8 byte caps, and listing score. Pricing is dual-currency (INR via Razorpay, USD globally). Listings are often prepared in batches, late at night, between packing orders.

## Capabilities and Constraints

- Listing Studio: photo and/or product facts → titles, bullets, descriptions, tags, attributes, SEO meta per marketplace, with a 0–100 score and evidence panel.
- Cross-List CSV: convert up to 500 SKUs between marketplace templates.
- Listing Doctor: audit a live product URL for suppression risks and heal it.
- 1-Click Auto-Fill: Chrome/Edge extension, 8 KB, active-tab only, never touches password/OTP/bank fields, 1-click Undo.
- 12 free browser tools (profit/fee, HSN/GST, volumetric weight, image compliance, barcode, SKU matrix, listing score, title, description, tags, competitor compare, character counter).
- 9 marketplaces, 9 languages, 5 plans (Free through Agency) plus never-expiring credit packs.
- Guarantees: Score 85+ or credit back; 7-day refund; uploaded photos deleted after generation.
- Hard constraints: WCAG 2.2 AA, 44×44 px touch targets, full keyboard support, `prefers-reduced-motion`, mobile-first from 360 px, LCP < 2.0 s on mid-range 4G, public-page JS < 60 KB gzip.
- Stack: Astro static pages, Preact islands, Cloudflare Workers + static assets, Hono API, D1. No paid service may be added without asking.
- Undecided: final domain, India/global payment provider, Hindi/Hinglish launch timing.

## Brand Commitments

- Name: **ListLift**. Independent software; marketplace names and marks belong to their owners, and the site must not imply affiliation.
- Voice: plain, honest, specific. No guaranteed rank, no invented reviews, no "10×" claims. Benefits must name their mechanism.
- The founder's existing visual identity is explicitly replaced by this redesign; copy facts, routes, and functionality are preserved.

## Evidence on Hand

- Working Astro site with 32 routes, 12 live browser tools, Listing Studio UI, pricing data in `apps/web/src/data/catalog.ts`, marketplace rule data in `packages/skills/data/*.json`, and documented decisions in `docs/decisions.md`.
- No real customer testimonials, case studies, press coverage, or verified conversion benchmarks exist. Do not fabricate them. Any demonstration data must be labelled as a sample.
- Product imagery: local product photos under `apps/web/public/images/`; marketplace logos under `apps/web/public/logos/`.

## Product Principles

1. **Show the working.** Every claim, score, and rule check should be traceable to a limit, a source, or the seller's own input.
2. **Finish the job.** Getting copy is half the task; filling the portal is the outcome that matters.
3. **Free before signup.** Let the seller experience a real result before asking for an account or card.
4. **Channel truth over generic copy.** Nine different rulebooks are the product, not an inconvenience.
5. **Calm under pressure.** Sellers use this at night, in batches, on a phone. Clarity and speed beat spectacle.

## Accessibility & Inclusion

WCAG 2.2 AA is a shipping requirement. Support keyboard-only operation, visible focus, screen-reader announcements for generation progress, reduced motion, 200% zoom, and Devanagari plus Latin text without layout breakage.
