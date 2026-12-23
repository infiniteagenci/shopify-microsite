import { isSafeUrl } from "../host.ts";
import { blockedCrawlers } from "./robots.ts";
import type { SiteFiles } from "./types.ts";

export async function readCapped(response: Response, maxBytes: number): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    chunks.push(chunk);
    size += chunk.byteLength;
    if (size >= maxBytes) break;
  }
  return new Blob(chunks).text();
}

/** null = we couldn't find out; otherwise the status and the first part of the body. */
async function get(url: string, userAgent: string): Promise<{ status: number; type: string; text: string } | null> {
  try {
    const response = await fetch(url, { headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(5000) });
    if (!isSafeUrl(response.url || url)) return null;
    if (response.status !== 200 && response.status !== 404 && response.status !== 410) return null;
    return { status: response.status, type: response.headers.get("content-type") ?? "", text: await readCapped(response, 200_000) };
  } catch {
    return null;
  }
}

export async function siteFiles(origin: string, userAgent: string): Promise<SiteFiles> {
  const [robots, sitemap, llms] = await Promise.all(
    ["/robots.txt", "/sitemap.xml", "/llms.txt"].map((path) => get(origin + path, userAgent)),
  );
  return {
    robots: robots ? { found: robots.status === 200, blocked: robots.status === 200 ? blockedCrawlers(robots.text) : [] } : null,
    sitemap: sitemap ? sitemap.status === 200 && /<(urlset|sitemapindex)/.test(sitemap.text) : null,
    llms: llms ? llms.status === 200 && !llms.type.includes("html") && llms.text.trim().length > 0 : null,
  };
}
