import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.string(),
    date: z.string(),
    updated: z.string().optional(), // set only when the article is actually revised
    readTime: z.string(),
    image: z.string(),
  }),
});

export const collections = { blog };
