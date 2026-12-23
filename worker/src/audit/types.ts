import type { AuditSection, Finding } from "../../../src/utils/api.ts";

export type SectionKey = AuditSection["key"];

/** One request the browser made, with the bytes that actually crossed the network. */
export interface NetworkEntry {
  url: string;
  /** CDP resource type: Document, Script, Stylesheet, Image, Font, XHR, Fetch, Media, Other... */
  type: string;
  bytes: number;
  /** Format actually delivered, which can differ from the file extension: Shopify may send a .jpg as WebP. */
  mime?: string;
}

export interface PageSnapshot {
  title: string;
  metaDescription: string;
  h1: string[];
  heroHeading: string;
  canonical: string;
  ogTitle: boolean;
  ogImage: boolean;
  jsonLdTypes: string[];
  images: number;
  imagesMissingAlt: number;
  socialLinks: string[];
  trustLinks: string[];
  emailCapture: boolean;
  reviewsShown: boolean;
  ctaAboveFold: boolean;
  faqContent: boolean;
  viewportMeta: string;
  horizontalOverflow: boolean;
  tapTargets: number;
  smallTapTargets: number;
  productLink: string;
  isShopify: boolean;
}

export interface Vitals {
  lcpMs: number | null;
  cls: number | null;
  loadMs: number | null;
}

export interface PageCapture {
  url: string;
  snapshot: PageSnapshot;
  vitals: Vitals;
  requests: NetworkEntry[];
  heapBytes: number | null;
  /** False when the page was still loading at our time limit, so totals are a minimum. */
  finished: boolean;
}

export interface SiteFiles {
  /** null means we couldn't check. */
  robots: { found: boolean; blocked: string[] } | null;
  sitemap: boolean | null;
  llms: boolean | null;
}

export interface AppUsage {
  name: string;
  category: string;
  requests: number;
  kb: number;
  jsKb: number;
  simple: boolean;
}

export interface TagUsage {
  name: string;
  requests: number;
  kb: number;
}

/** Photos and graphics on the homepage big enough for their format to matter. */
export interface ImageFormats {
  checked: number;
  /** Delivered as JPEG, PNG or GIF to a browser that accepts WebP and AVIF. */
  older: number;
  olderKb: number;
}

export interface Metrics {
  transferKb: number;
  jsKb: number;
  appJsKb: number;
  imageKb: number;
  imageFormats: ImageFormats;
  requests: number;
  lcpMs: number | null;
  cls: number | null;
  loadMs: number | null;
  heapMb: number | null;
  complete: boolean;
}

export interface Check extends Finding {
  id: string;
  weight: number;
}

export interface FullSection extends Omit<AuditSection, "findings"> {
  findings: Check[];
}

/** Everything we keep about a completed audit (stored as JSON in D1). */
export interface AuditResult {
  store: string;
  auditedAt: string;
  overall: number;
  sections: FullSection[];
  apps: AppUsage[];
  trackers: TagUsage[];
  /** Third-party files we could not tie to a named app. */
  other: { domains: string[]; requests: number; kb: number; jsKb: number };
  /** Homepage measurements. */
  metrics: Metrics;
  productPage: string | null;
}
