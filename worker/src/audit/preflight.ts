// A cheap plain request before spending browser time: resolves redirects safely and filters obvious non-starters.
import { isSafeUrl } from "../host.ts";
import { botChallenge, notShopify, passwordPage, unreachable } from "./error.ts";
import { readCapped } from "./files.ts";

export const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

async function follow(start: string): Promise<{ response: Response; url: string }> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    const response = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html", "Accept-Language": "en-GB,en" },
      signal: AbortSignal.timeout(7000),
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return { response, url };
    await response.body?.cancel();
    const next = new URL(location, url);
    if (next.protocol === "http:") next.protocol = "https:";
    if (!isSafeUrl(next.href)) throw unreachable("unsafe_redirect");
    url = next.href;
  }
  throw unreachable("redirect_loop");
}

export function isPasswordUrl(url: string): boolean {
  return /^\/password\/?$/.test(new URL(url).pathname);
}

/** Returns the homepage address to open in the browser. */
export async function preflight(host: string): Promise<string> {
  let found: { response: Response; url: string };
  try {
    found = await follow(`https://${host}/`);
  } catch (error) {
    // Some shops only answer on www.
    if (host.startsWith("www.") || host.endsWith(".myshopify.com")) throw asUnreachable(error);
    try {
      found = await follow(`https://www.${host}/`);
    } catch (second) {
      throw asUnreachable(second);
    }
  }
  const { response, url } = found;
  if (isPasswordUrl(url)) throw passwordPage();
  if (response.headers.get("cf-mitigated") === "challenge") throw botChallenge();
  const shopifyHeaders = response.headers.has("x-shopid") || response.headers.has("x-shopify-stage") || /shopify/i.test(response.headers.get("powered-by") ?? "");
  // Rate limits and odd statuses: let the real browser have a go.
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404 || response.status === 410 || response.status >= 500) throw unreachable(`http_${response.status}`);
    return url;
  }
  const html = await readCapped(response, 1_500_000);
  if (!shopifyHeaders && !/shopify|\/cdn\/shop\//i.test(html)) throw notShopify();
  return url;
}

function asUnreachable(error: unknown) {
  if (error instanceof Error && "reason" in error) return error;
  return unreachable(`fetch_failed: ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`);
}
