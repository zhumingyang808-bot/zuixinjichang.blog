import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://zuixinjichang.blog',
  trailingSlash: 'always',
  output: 'static',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => {
        if (page.includes('/search/')) return false;
        if (page.includes('/404')) return false;
        return true;
      },
    }),
  ],
  build: {
    format: 'directory',
  },
});
