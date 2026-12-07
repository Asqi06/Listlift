import type { APIRoute } from 'astro';
import { getAllMarketplaceSkills } from '@listlift/skills';
import { SELLER_GUIDES } from '../data/guides';

interface SitemapEntry {
  path: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
}

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.toString() ?? 'https://listlift-web.techmax1245-a47.workers.dev').replace(/\/$/, '');
  const lastmod = new Date().toISOString().slice(0, 10);

  const staticEntries: SitemapEntry[] = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/studio', priority: '0.95', changefreq: 'weekly' },
    { path: '/pricing', priority: '0.9', changefreq: 'weekly' },
    { path: '/autofill', priority: '0.9', changefreq: 'weekly' },
    { path: '/cross-list', priority: '0.85', changefreq: 'weekly' },
    { path: '/doctor', priority: '0.85', changefreq: 'weekly' },
    { path: '/solutions', priority: '0.85', changefreq: 'monthly' },
    { path: '/compare', priority: '0.8', changefreq: 'monthly' },
    { path: '/marketplaces/', priority: '0.9', changefreq: 'weekly' },
    { path: '/tools/', priority: '0.9', changefreq: 'weekly' },
    { path: '/tools/profit-calculator', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/image-checker', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/hsn-gst-calculator', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/barcode-generator', priority: '0.8', changefreq: 'monthly' },
    { path: '/tools/volumetric-weight', priority: '0.8', changefreq: 'monthly' },
    { path: '/tools/title-generator', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/description-generator', priority: '0.8', changefreq: 'monthly' },
    { path: '/tools/tags-generator', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/sku-generator', priority: '0.8', changefreq: 'monthly' },
    { path: '/tools/listing-score', priority: '0.85', changefreq: 'monthly' },
    { path: '/tools/competitor-compare', priority: '0.8', changefreq: 'monthly' },
    { path: '/tools/character-counter', priority: '0.85', changefreq: 'monthly' },
    { path: '/guides/', priority: '0.85', changefreq: 'weekly' },
    { path: '/about', priority: '0.6', changefreq: 'monthly' },
    { path: '/contact', priority: '0.6', changefreq: 'monthly' },
    { path: '/privacy', priority: '0.3', changefreq: 'yearly' },
    { path: '/terms', priority: '0.3', changefreq: 'yearly' },
    { path: '/refunds', priority: '0.3', changefreq: 'yearly' },
    { path: '/cookies', priority: '0.3', changefreq: 'yearly' },
  ];

  const marketplaceEntries: SitemapEntry[] = getAllMarketplaceSkills().map((s) => ({
    path: `/marketplaces/${s.marketplace}`,
    priority: '0.9',
    changefreq: 'weekly',
  }));

  const guideEntries: SitemapEntry[] = SELLER_GUIDES.map((g) => ({
    path: `/guides/${g.slug}`,
    priority: '0.85',
    changefreq: 'monthly',
  }));

  const all = [...staticEntries, ...marketplaceEntries, ...guideEntries];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${all
  .map(
    (entry) =>
      `  <url><loc>${origin}${entry.path}</loc><lastmod>${lastmod}</lastmod><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
};
