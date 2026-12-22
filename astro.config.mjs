import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { PAGE_LASTMOD } from './src/data/lastmod.mjs';

const TECHNICAL_HOSTS = new Set([
  'zuixinjichang.blog',
  'github.com',
  'apps.apple.com',
  'play.google.com',
  'cloudflare.com',
  'astro.build',
  'wiki.metacubex.one',
  'sing-box.sagernet.org',
  'www.bing.com',
  'api.indexnow.org',
]);

function rehypeAffiliateLinks() {
  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'element' && node.tagName === 'a' && node.properties?.href) {
      const href = String(node.properties.href);
      if (/^https?:\/\//i.test(href)) {
        try {
          const host = new URL(href).hostname.toLowerCase();
          node.properties.target = '_blank';
          if (TECHNICAL_HOSTS.has(host)) {
            node.properties.rel = 'noopener noreferrer';
          } else {
            node.properties.rel = 'sponsored nofollow noopener noreferrer';
          }
        } catch {
          // ignore malformed URL
        }
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child);
    }
  }
  return (tree) => {
    walk(tree);
  };
}

export default defineConfig({
  site: 'https://zuixinjichang.blog',
  trailingSlash: 'always',
  output: 'static',
  markdown: {
    rehypePlugins: [rehypeAffiliateLinks],
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => {
        if (page.includes('/search/')) return false;
        if (page.includes('/404')) return false;
        return true;
      },
      serialize(item) {
        try {
          const pathname = new URL(item.url).pathname;
          const lm = PAGE_LASTMOD[pathname];
          if (lm) {
            item.lastmod = `${lm}T00:00:00.000Z`;
          }
        } catch {
          // ignore
        }
        return item;
      },
    }),
  ],
  build: {
    format: 'directory',
  },
});
