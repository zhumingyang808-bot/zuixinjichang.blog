import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { SITE_CONFIG } from '../data/site';

export async function GET() {
  const articles = await getCollection('articles', ({ data }) => !data.draft);
  const sorted = articles.sort(
    (a, b) => new Date(b.data.updatedAt).getTime() - new Date(a.data.updatedAt).getTime()
  );

  return rss({
    title: `${SITE_CONFIG.name} - 2026最新机场推荐与梯子排行榜`,
    description: SITE_CONFIG.homeDescription,
    site: SITE_CONFIG.siteUrl,
    items: sorted.map((post) => ({
      title: post.data.title,
      pubDate: new Date(post.data.publishedAt),
      description: post.data.description,
      link: post.data.customPath,
    })),
    customData: '<language>zh-cn</language>',
  });
}
