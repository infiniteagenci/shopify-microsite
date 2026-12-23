// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";

// https://astro.build/config
export default defineConfig({
  site: 'https://shopify.infiniteagenci.com',
  // Cloudflare Pages serves /page/ and 308-redirects /page, so links, canonicals
  // and the sitemap must all use the trailing slash.
  trailingSlash: 'always',
  integrations: [mdx()],
  vite: {
    plugins: [tailwindcss()],
  },
});
