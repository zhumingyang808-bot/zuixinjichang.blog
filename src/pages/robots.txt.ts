import type { APIRoute } from 'astro';
import { SITE_CONFIG } from '../data/site';

export const GET: APIRoute = () => {
  const envIndexable =
    (typeof process !== 'undefined' && process.env?.PUBLIC_INDEXABLE === 'true') ||
    import.meta.env.PUBLIC_INDEXABLE === 'true';

  const body = envIndexable
    ? [
        'User-agent: *',
        'Allow: /',
        'Disallow: /search/',
        '',
        `Sitemap: ${SITE_CONFIG.siteUrl}/sitemap-index.xml`,
      ].join('\n')
    : [
        '# Preview / Non-indexable Environment',
        'User-agent: *',
        'Disallow: /',
      ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
