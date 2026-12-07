import { z } from 'zod';
import { requireMarketplaceSkill } from '@listlift/skills';
import { MarketplaceIdSchema } from './schemas.js';
import { charLength } from './validator.js';
import { trimAtWordBoundary } from './ranking-rules.js';

export const DescriptionGenerateRequestSchema = z.object({
  marketplace: MarketplaceIdSchema,
  productName: z.string().trim().min(2).max(200),
  brand: z.string().trim().max(60).optional().default(''),
  material: z.string().trim().max(100).optional().default(''),
  sizeOrQuantity: z.string().trim().max(80).optional().default(''),
  audienceOrUseCase: z.string().trim().max(100).optional().default(''),
  keyFeatures: z.array(z.string().trim().min(1).max(160)).max(10).optional().default([]),
  tone: z.enum(['neutral', 'premium', 'playful']).optional().default('neutral'),
});

export type DescriptionGenerateRequest = z.infer<typeof DescriptionGenerateRequestSchema>;

export interface DescriptionGenerateResult {
  marketplace: string;
  marketplaceName: string;
  shortDescription: string;
  longDescription: string;
  bullets: string[];
  bulletLimit?: number;
  bulletMaxChars?: number;
}

export function generateDescriptionAndBullets(
  req: DescriptionGenerateRequest,
): DescriptionGenerateResult {
  const skill = requireMarketplaceSkill(req.marketplace);
  const bulletCountMax = skill.fields.bullets?.count_max ?? Math.max(skill.bullets_format.ideal_count, 5);
  const bulletEachMax = skill.fields.bullets?.each_max ?? 240;
  const descMax = skill.fields.description.max ?? 2000;
  const isCompactBullets = bulletEachMax <= 90; // e.g. Walmart 80-char hard cap

  const brandPrefix = req.brand ? `${req.brand} ` : '';
  const materialPhrase = req.material ? `made with ${req.material}` : 'built for reliable everyday use';
  const sizePhrase = req.sizeOrQuantity ? ` (${req.sizeOrQuantity})` : '';
  const usePhrase = req.audienceOrUseCase ? ` for ${req.audienceOrUseCase}` : '';

  const toneLead =
    skill.marketplace === 'etsy'
      ? `Thoughtfully made ${brandPrefix}${req.productName}${sizePhrase}, ${materialPhrase}${usePhrase || ' for everyday living and gifting'}.`
      : skill.marketplace === 'meesho' || skill.marketplace === 'flipkart'
        ? `${brandPrefix}${req.productName}${sizePhrase} ${materialPhrase}, ideal${usePhrase || ' for daily and gifting use'} with clear sizing and easy care.`
        : req.tone === 'premium'
          ? `Purpose-built quality meets daily comfort in the ${brandPrefix}${req.productName}${sizePhrase}, ${materialPhrase}${usePhrase}.`
          : req.tone === 'playful'
            ? `Meet a practical everyday favorite: the ${brandPrefix}${req.productName}${sizePhrase}, ${materialPhrase} and ready${usePhrase || ' whenever you need it'}.`
            : `The ${brandPrefix}${req.productName}${sizePhrase} is ${materialPhrase}, designed${usePhrase || ' for dependable everyday use'}.`;

  // Keep Etsy's opening 160 chars packed with product, material, size, and care for Etsy + Google snippet indexing
  const shortDescription = trimAtWordBoundary(
    skill.marketplace === 'etsy'
      ? `${toneLead} Clear dimensions, honest materials, and simple care included.`
      : `${toneLead} Includes clear specifications and straightforward care so you know exactly what arrives.`,
    210,
  );

  const rawBullets: string[] = [];
  for (const feat of req.keyFeatures) {
    rawBullets.push(trimAtWordBoundary(feat.replace(/\s*—\s*/g, ', '), bulletEachMax));
  }

  if (isCompactBullets) {
    // Crisp <=80 char Key Features for Walmart LQS
    if (req.material && rawBullets.length < bulletCountMax) {
      rawBullets.push(trimAtWordBoundary(`Durable build: made with ${req.material} for daily use.`, bulletEachMax));
    }
    if (req.sizeOrQuantity && rawBullets.length < bulletCountMax) {
      rawBullets.push(trimAtWordBoundary(`Exact sizing: supplied as ${req.sizeOrQuantity}.`, bulletEachMax));
    }
    if (req.audienceOrUseCase && rawBullets.length < bulletCountMax) {
      rawBullets.push(trimAtWordBoundary(`Practical fit: ideal for ${req.audienceOrUseCase}.`, bulletEachMax));
    }
    if (rawBullets.length < Math.min(5, bulletCountMax)) {
      rawBullets.push(trimAtWordBoundary(`Ready out of the box: neatly packed and quality checked.`, bulletEachMax));
    }
    if (rawBullets.length < Math.min(5, bulletCountMax)) {
      rawBullets.push(trimAtWordBoundary(`Easy maintenance: simple care keeps finish looking clean.`, bulletEachMax));
    }
  } else {
    // Benefit-led bullets tailored to marketplace conventions
    if (req.material && rawBullets.length < bulletCountMax) {
      rawBullets.push(
        trimAtWordBoundary(
          `Dependable material feel: Made with ${req.material} to hold its shape and finish through regular use.`,
          bulletEachMax,
        ),
      );
    }
    if (req.sizeOrQuantity && rawBullets.length < bulletCountMax) {
      rawBullets.push(
        trimAtWordBoundary(
          `Clear sizing and pack count: Supplied as ${req.sizeOrQuantity} so you know exact proportions before ordering.`,
          bulletEachMax,
        ),
      );
    }
    if (req.audienceOrUseCase && rawBullets.length < bulletCountMax) {
      rawBullets.push(
        trimAtWordBoundary(
          `Built for real daily use: Practical choice for ${req.audienceOrUseCase} without extra fuss.`,
          bulletEachMax,
        ),
      );
    }
    if (skill.marketplace === 'ebay' && rawBullets.length < bulletCountMax) {
      rawBullets.push(
        trimAtWordBoundary(
          `Transparent condition and contents: Check measurements and included items listed below before purchase.`,
          bulletEachMax,
        ),
      );
    }
    if (rawBullets.length < Math.min(5, bulletCountMax)) {
      rawBullets.push(
        trimAtWordBoundary(
          `Careful packing and quality check: Inspected before dispatch so it arrives ready to use or gift.`,
          bulletEachMax,
        ),
      );
    }
    if (rawBullets.length < Math.min(5, bulletCountMax)) {
      rawBullets.push(
        trimAtWordBoundary(
          `Simple everyday care: Easy to wipe, wash, and store cleanly after each use.`,
          bulletEachMax,
        ),
      );
    }
  }

  const bullets = rawBullets.slice(0, Math.min(bulletCountMax, Math.max(skill.bullets_format.ideal_count, 5)));

  if (skill.marketplace === 'custom') {
    const customSummary = `${brandPrefix}${req.productName}${sizePhrase} is ${materialPhrase}. Crafted for shoppers looking${usePhrase || ' for dependable everyday wear and use'}, it balances clean finishing with practical durability.`;
    const buildMatText = req.material
      ? `Build Material & Durability: Constructed with ${req.material} selected for lasting structure, comfortable everyday feel, and dependable surface resilience across routine use.`
      : `Build Material & Durability: Crafted with dependable, everyday-grade materials inspected for seam integrity, clean finish, and long-term structural hold.`;
    const fitDimText = req.sizeOrQuantity
      ? `Fit & Dimensions: Supplied in ${req.sizeOrQuantity} with balanced proportions for predictable sizing and consistent performance right out of the package.`
      : `Fit & Dimensions: Designed with practical everyday proportions so it integrates easily into daily routines or curated gifting.`;
    const stylingText = req.audienceOrUseCase
      ? `Styling Tips: Pair naturally for ${req.audienceOrUseCase}, layering alongside minimal essentials for a clean, cohesive everyday look.`
      : `Styling Tips: Designed for versatile pairing across daily settings, office routines, travel kits, and thoughtful occasion gifting.`;
    const careText = `Care Instructions: Follow gentle cleaning suitable for ${req.material || 'the product finish'}, wipe or wash delicately, air dry away from harsh direct heat, and store in a dry place to preserve longevity.`;

    const customDesc = [customSummary, '', buildMatText, '', fitDimText, '', stylingText, '', careText].join('\n');
    return {
      marketplace: skill.marketplace,
      marketplaceName: skill.display_name,
      shortDescription: trimAtWordBoundary(customSummary, 220),
      longDescription: charLength(customDesc) > descMax ? trimAtWordBoundary(customDesc, descMax) : customDesc,
      bullets,
      bulletLimit: skill.fields.bullets?.count_max,
      bulletMaxChars: skill.fields.bullets?.each_max,
    };
  }

  const specLines = [
    req.brand ? `Brand: ${req.brand}` : '',
    req.material ? `Material / Build: ${req.material}` : '',
    req.sizeOrQuantity ? `Size / Pack Contents: ${req.sizeOrQuantity}` : '',
    req.audienceOrUseCase ? `Ideal For: ${req.audienceOrUseCase}` : '',
  ].filter(Boolean);

  const closingLine =
    skill.marketplace === 'flipkart' || skill.marketplace === 'meesho'
      ? `Box Contents & Care: Includes ${req.sizeOrQuantity || '1 unit'} as pictured. Please check size and material details above before ordering.`
      : skill.marketplace === 'ebay'
        ? `Condition & Sizing Note: Review exact measurements, material, and included items above before checkout.`
        : `Care & Fit Note: Review the dimensions and material details above to make sure this matches your setup.`;

  const longRaw = [
    shortDescription,
    '',
    'Key Highlights:',
    ...bullets.map((b) => `- ${b}`),
    ...(specLines.length > 0 ? ['', 'Specifications:', ...specLines] : []),
    '',
    closingLine,
  ].join('\n');

  const longDescription = charLength(longRaw) > descMax ? trimAtWordBoundary(longRaw, descMax) : longRaw;

  return {
    marketplace: skill.marketplace,
    marketplaceName: skill.display_name,
    shortDescription,
    longDescription,
    bullets,
    bulletLimit: skill.fields.bullets?.count_max,
    bulletMaxChars: skill.fields.bullets?.each_max,
  };
}
