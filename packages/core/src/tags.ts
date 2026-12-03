import { z } from 'zod';
import { requireMarketplaceSkill } from '@listlift/skills';
import { MarketplaceIdSchema } from './schemas.js';
import { charLength, utf8ByteLength } from './validator.js';
import { enforceBackendSearchTerms, trimAtWordBoundary } from './ranking-rules.js';

export const TagsGenerateRequestSchema = z.object({
  marketplace: MarketplaceIdSchema,
  productName: z.string().trim().min(2).max(200),
  category: z.string().trim().max(80).optional().default(''),
  material: z.string().trim().max(80).optional().default(''),
  audienceOrUseCase: z.string().trim().max(80).optional().default(''),
  seedKeywords: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  /** Optional title to deduplicate against for backend search terms (Amazon/Flipkart zero-repeat rule). */
  excludeTitle: z.string().trim().max(260).optional(),
});

export type TagsGenerateRequest = z.infer<typeof TagsGenerateRequestSchema>;

export interface GeneratedTag {
  tag: string;
  length: number;
  bytes: number;
  status: 'pass' | 'fail';
}

export interface TagsGenerateResult {
  marketplace: string;
  marketplaceName: string;
  countMax: number;
  eachMax: number;
  maxBytes?: number;
  tags: GeneratedTag[];
  backendSearchTerms: string;
  backendBytes: number;
}

function cleanPhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateTagsAndKeywords(req: TagsGenerateRequest): TagsGenerateResult {
  const skill = requireMarketplaceSkill(req.marketplace);
  const countMax = skill.fields.tags?.count_max ?? skill.fields.search_terms?.count_max ?? 13;
  const eachMax = skill.fields.tags?.each_max ?? skill.fields.search_terms?.each_max ?? 20;
  const maxBytes = skill.fields.search_terms?.max_bytes;

  const baseName = cleanPhrase(req.productName);
  const words = baseName.split(' ').filter((w) => w.length >= 2);
  const noun = words[words.length - 1] ?? baseName;
  const material = cleanPhrase(req.material);
  const category = cleanPhrase(req.category);
  const audience = cleanPhrase(req.audienceOrUseCase);

  const candidates: string[] = [
    ...req.seedKeywords.map(cleanPhrase),
    baseName,
    material && noun ? `${material} ${noun}` : '',
    audience && noun ? `${noun} ${audience}` : '',
    category && noun ? `${category} ${noun}` : '',
    material && category ? `${material} ${category}` : '',
    ...words.slice(0, 4).map((w) => (w !== noun ? `${w} ${noun}` : '')),
    `${noun} gift`,
    `daily use ${noun}`,
    `everyday ${noun}`,
    `modern ${noun}`,
    `minimalist ${noun}`,
    `gift for her`,
    `gift for him`,
    `housewarming gift`,
    `home essential`,
    `birthday gift`,
    `travel ${noun}`,
    `office ${noun}`,
    `festive ${noun}`,
    `${noun} set`,
    `${noun} pack`,
    category,
    material,
    audience,
  ].filter(Boolean);

  const seen = new Set<string>();
  const tags: GeneratedTag[] = [];

  for (const raw of candidates) {
    if (tags.length >= countMax) break;
    const phrase = trimAtWordBoundary(raw, eachMax);
    if (!phrase || phrase.length < 2 || seen.has(phrase)) continue;
    seen.add(phrase);
    const len = charLength(phrase);
    tags.push({
      tag: phrase,
      length: len,
      bytes: utf8ByteLength(phrase),
      status: len <= eachMax ? 'pass' : 'fail',
    });
  }

  // Build backend search terms strictly obeying marketplace dedupe & byte/comma rules
  const supplementalBackend = [
    ...tags.map((t) => t.tag),
    'birthday', 'anniversary', 'housewarming', 'office', 'travel', 'organizer',
    'festive', 'present', 'essential', 'compact', 'reusable', 'portable',
  ];
  const backendSearchTerms = enforceBackendSearchTerms(
    req.seedKeywords.join(' '),
    req.excludeTitle || req.productName,
    skill,
    supplementalBackend,
  );

  return {
    marketplace: skill.marketplace,
    marketplaceName: skill.display_name,
    countMax,
    eachMax,
    maxBytes,
    tags,
    backendSearchTerms,
    backendBytes: utf8ByteLength(backendSearchTerms),
  };
}
