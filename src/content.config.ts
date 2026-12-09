import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articles = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum([
      'pillar',
      'review',
      'plans',
      'knowledge',
      'client',
      'troubleshooting',
    ]),
    categoryLabel: z.string(),
    customPath: z.string(),
    publishedAt: z.string(),
    updatedAt: z.string(),
    directAnswer: z.string(),
    brandId: z.string().optional(),
    targetWords: z.number().default(2500),
    featured: z.boolean().default(false),
    relatedPaths: z.array(z.string()).default([]),
    faq: z
      .array(
        z.object({
          q: z.string(),
          a: z.string(),
        })
      )
      .default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { articles };
