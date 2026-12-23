// Decides what each network request belongs to: a named app, a tracking tag, the platform or the theme.
import { APPS, HEAVY_JOB, NOT_APPS, PLATFORM, SIMPLE_JOB, TRACKERS, type CatalogApp } from "./appCatalog.ts";
import type { AppUsage, NetworkEntry, TagUsage } from "./types.ts";

export type Attribution =
  | { kind: "app"; key: string; name: string; category: string; simple: boolean }
  | { kind: "tracker"; name: string }
  | { kind: "other"; domain: string }
  | { kind: "own" };

const OWN: Attribution = { kind: "own" };

function onHost(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function find(list: CatalogApp[], url: URL): CatalogApp | undefined {
  return list.find((entry) =>
    entry.match.some((pattern) => {
      const slash = pattern.indexOf("/");
      if (slash === -1) return onHost(url.hostname, pattern);
      return onHost(url.hostname, pattern.slice(0, slash)) && url.pathname.startsWith(pattern.slice(slash));
    }),
  );
}

export function isSimpleApp(name: string): boolean {
  const words = name.replace(/[-_]+/g, " ");
  return SIMPLE_JOB.test(words) && !HEAVY_JOB.test(words);
}

export function prettifyHandle(handle: string): string {
  const words = handle
    // Build hashes and date stamps are not part of a name.
    .replace(/[-_]+[0-9a-f]{20,}$/i, "")
    .replace(/(?:[-_]v?\d+(?:\.\d+)*)+$/i, "")
    .split(/[-_]+/)
    .filter((word) => word && !/^(theme|app|extension|ext|shopify|embed|block|prod|production)$/i.test(word));
  if (!words.length || /^\d{4}[-_]\d\d[-_]\d\d/.test(handle) || words.join("").length < 3 || /^[0-9a-f]{8,}$/i.test(words.join(""))) return "Unnamed app add-on";
  return words.map((word) => (/^faq$/i.test(word) ? "FAQ" : word[0]!.toUpperCase() + word.slice(1))).join(" ");
}

function fromCatalog(app: CatalogApp): Attribution {
  return { kind: "app", key: app.name, name: app.name, category: app.category, simple: app.simple === true };
}

function registrable(host: string): string {
  if (/^[\d.]+$/.test(host)) return host;
  const labels = host.split(".");
  const twoPart = labels.length > 2 && (labels.at(-1) ?? "").length === 2 && (labels.at(-2) ?? "").length <= 3;
  return labels.slice(twoPart ? -3 : -2).join(".");
}

export function attribute(requestUrl: string, storeHosts: string[]): Attribution {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return OWN;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return OWN;

  // Theme app extensions: /extensions/<uuid>/<handle-version>/assets/...
  const extension = /\/extensions\/([0-9a-f-]{16,})\/([^/]+)\//i.exec(url.pathname);
  if (extension && (onHost(url.hostname, "shopify.com") || url.pathname.startsWith("/cdn/"))) {
    const handle = extension[2]!.toLowerCase();
    let known = APPS.find((app) => app.handle?.test(handle));
    // Some extensions have build stamps for names; the file name (smile-loader.js) may still say whose it is.
    if (!known && prettifyHandle(handle) === "Unnamed app add-on") {
      const file = (url.pathname.split("/").pop() ?? "").toLowerCase();
      known = APPS.find((app) => app.handle?.test(file));
    }
    if (known) return fromCatalog(known);
    const name = prettifyHandle(handle);
    return { kind: "app", key: extension[1]!, name, category: "App add-on", simple: isSimpleApp(name) };
  }

  const tracker = find(TRACKERS, url);
  if (tracker) return { kind: "tracker", name: tracker.name };
  const app = find(APPS, url);
  if (app) return fromCatalog(app);

  const host = url.hostname;
  const ownSite = storeHosts.some((store) => onHost(host, registrable(store.replace(/^www\./, ""))) && !host.endsWith(".myshopify.com"));
  if (ownSite || storeHosts.includes(host) || PLATFORM.some((domain) => onHost(host, domain))) return OWN;
  if (NOT_APPS.some((domain) => onHost(host, domain))) return OWN;

  // Apps installed the old way load with ?shop=<store>.myshopify.com.
  if (/\.myshopify\.com$/i.test(url.searchParams.get("shop") ?? "")) {
    const domain = registrable(host);
    return { kind: "app", key: domain, name: domain, category: "Other app", simple: isSimpleApp(domain) };
  }
  return { kind: "other", domain: registrable(host) };
}

const kb = (bytes: number) => Math.round(bytes / 1024);

export interface Attributed {
  apps: AppUsage[];
  trackers: TagUsage[];
  other: { domains: string[]; requests: number; kb: number; jsKb: number };
}

/** Groups requests by owner. A file fetched on several pages is counted once, at its largest transfer. */
export function summarise(requests: NetworkEntry[], storeHosts: string[]): Attributed {
  const unique = new Map<string, NetworkEntry>();
  for (const request of requests) {
    const seen = unique.get(request.url);
    if (!seen || request.bytes > seen.bytes) unique.set(request.url, request);
  }

  const apps = new Map<string, { info: Extract<Attribution, { kind: "app" }>; requests: number; bytes: number; js: number }>();
  const trackers = new Map<string, { requests: number; bytes: number }>();
  const other = { domains: new Set<string>(), requests: 0, bytes: 0, js: 0 };

  for (const request of unique.values()) {
    const owner = attribute(request.url, storeHosts);
    const js = request.type === "Script" ? request.bytes : 0;
    if (owner.kind === "app") {
      const entry = apps.get(owner.key) ?? { info: owner, requests: 0, bytes: 0, js: 0 };
      entry.requests += 1;
      entry.bytes += request.bytes;
      entry.js += js;
      apps.set(owner.key, entry);
    } else if (owner.kind === "tracker") {
      const entry = trackers.get(owner.name) ?? { requests: 0, bytes: 0 };
      entry.requests += 1;
      entry.bytes += request.bytes;
      trackers.set(owner.name, entry);
    } else if (owner.kind === "other") {
      other.domains.add(owner.domain);
      other.requests += 1;
      other.bytes += request.bytes;
      other.js += js;
    }
  }

  // A host that is already listed as an app is not also an unnamed service.
  for (const key of apps.keys()) other.domains.delete(key);

  return {
    apps: [...apps.values()]
      .map(({ info, requests, bytes, js }) => ({ name: info.name, category: info.category, requests, kb: kb(bytes), jsKb: kb(js), simple: info.simple }))
      .sort((a, b) => b.kb - a.kb),
    trackers: [...trackers]
      .map(([name, { requests, bytes }]) => ({ name, requests, kb: kb(bytes) }))
      .sort((a, b) => b.kb - a.kb),
    other: { domains: [...other.domains].sort(), requests: other.requests, kb: kb(other.bytes), jsKb: kb(other.js) },
  };
}
