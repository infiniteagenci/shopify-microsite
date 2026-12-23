import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

// Every static page except the error page; blog posts come from the collection.
const staticPaths = Object.keys(import.meta.glob("./**/*.astro"))
  .filter((file) => !file.includes("[") && file !== "./404.astro")
  .map((file) =>
    file.replace(/^\./, "").replace(/\.astro$/, "/").replace(/\/index\/$/, "/"),
  );

export const GET: APIRoute = async ({ site }) => {
  const posts = await getCollection("blog");
  const entries: { path: string; lastmod?: string }[] = [
    // No lastmod on static pages: a build date is not a modification date, and
    // search engines stop trusting the field when it is wrong.
    ...staticPaths.sort().map((path) => ({ path })),
    ...posts.map((post) => ({
      path: `/blog/${post.slug}/`,
      lastmod: post.data.updated ?? post.data.date,
    })),
  ];

  const urls = entries
    .map(
      ({ path, lastmod }) =>
        `  <url><loc>${new URL(path, site).href}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    )
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  );
};
