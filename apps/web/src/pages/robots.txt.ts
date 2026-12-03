import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const origin = (site?.toString() ?? 'https://listlift-web.techmax1245-a47.workers.dev').replace(/\/$/, '');
  const bots = [
    '*',
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'anthropic-ai',
    'PerplexityBot',
    'Google-Extended',
    'GoogleOther',
    'Applebot-Extended',
    'Amazonbot',
    'Meta-ExternalAgent',
    'DuckAssistBot',
    'cohere-ai',
    'YouBot',
  ];

  const blocks = bots
    .map(
      (agent) =>
        `User-agent: ${agent}\nAllow: /\nDisallow: /api/\nDisallow: /l/\nDisallow: /account`,
    )
    .join('\n\n');

  const body = `${blocks}

# Machine-readable knowledge files (GEO / AEO)
# ${origin}/llms.txt
# ${origin}/llms-full.txt
Sitemap: ${origin}/sitemap.xml
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
