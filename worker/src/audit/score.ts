// Deterministic scoring. Every threshold and weight lives here.
// Each check earns its full weight when good, half when "warn", nothing when bad; a section score is
// earned / possible * 100 over the checks we could actually measure.
import type { FindingStatus, QuickAudit } from "../../../src/utils/api.ts";
import type { AppUsage, Check, FullSection, ImageFormats, Metrics, NetworkEntry, PageSnapshot, SectionKey, SiteFiles, TagUsage, AuditResult } from "./types.ts";

export const WEIGHTS = {
  overall: { marketing: 0.3, seo: 0.3, technical: 0.4 },
  marketing: { reviews: 3, email: 3, hero: 2, cta: 2, trust: 2, tracking: 1, social: 1 },
  seo: { title: 3, description: 3, h1: 2, canonical: 1, openGraph: 1, structured: 3, alt: 2, sitemap: 2, crawlers: 3, faq: 2, llms: 0.5 },
  technical: { pageWeight: 3, jsWeight: 3, appShare: 3, simpleApps: 2, requests: 2, lcp: 3, cls: 2, heap: 2, viewport: 3, tapTargets: 1, images: 2, imageFormat: 2 },
} as const;

/** [good up to, warn up to]; anything higher is bad. Sizes are transferred KB. */
export const LIMITS = {
  pageKb: [2000, 4000],
  jsKb: [500, 1000],
  appShare: [0.2, 0.4],
  requests: [100, 180],
  lcpMs: [2500, 4000],
  cls: [0.1, 0.25],
  heapMb: [40, 90],
  imageKb: [1000, 2500],
  olderImageKb: [50, 1000],
} as const;

const grade = (value: number, [good, warn]: readonly [number, number]): FindingStatus =>
  value <= good ? "good" : value <= warn ? "warn" : "bad";

export function size(kb: number): string {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`;
}
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} seconds`;

/** Smaller files are mostly icons and tracking pixels, where the format makes no real difference. */
const MIN_IMAGE_BYTES = 10 * 1024;

export function imageFormats(requests: NetworkEntry[]): ImageFormats {
  const formats = { checked: 0, older: 0, olderKb: 0 };
  for (const { type, bytes, mime = "" } of requests) {
    const older = /^image\/(jpe?g|pjpeg|png|gif)$/i.test(mime);
    if (type !== "Image" || bytes < MIN_IMAGE_BYTES || !(older || /^image\/(webp|avif)$/i.test(mime))) continue;
    formats.checked++;
    if (older) {
      formats.older++;
      formats.olderKb += bytes / 1024;
    }
  }
  return { ...formats, olderKb: Math.round(formats.olderKb) };
}

export interface ScoreInput {
  home: PageSnapshot;
  product: PageSnapshot | null;
  files: SiteFiles;
  metrics: Metrics;
  apps: AppUsage[];
  trackers: TagUsage[];
}

type Weights = typeof WEIGHTS;
function maker<K extends SectionKey>(section: K) {
  return (id: keyof Weights[K] & string, status: FindingStatus, title: string, detail: string): Check => ({
    id,
    status,
    title,
    detail,
    weight: WEIGHTS[section][id] as number,
  });
}

function marketing({ home, product, trackers }: ScoreInput): Check[] {
  const check = maker("marketing");
  const reviews = home.reviewsShown || product?.reviewsShown === true;
  const social = home.socialLinks;
  return [
    reviews
      ? check("reviews", "good", "Customer reviews are visible", "We found reviews or star ratings. Proof from other buyers helps new visitors trust you enough to order.")
      : check("reviews", "bad", "We didn't see customer reviews", "We found no reviews or star ratings on the pages we checked. Shoppers who don't know you look for proof from other buyers before paying."),
    home.emailCapture
      ? check("email", "good", "You collect email addresses", "We found an email sign-up. It lets you bring visitors back without paying for another click.")
      : check("email", "bad", "No email sign-up found", "We saw no email sign-up on your homepage. Most first visitors leave without buying, and without their email you have to pay to reach them again."),
    home.heroHeading
      ? check("hero", "good", "A headline greets visitors", `The first screen on a phone shows the heading "${home.heroHeading.slice(0, 80)}". A clear offer tells people they are in the right place.`)
      : check("hero", "warn", "No clear headline on the first screen", "We didn't find a text headline on the first screen of your homepage on a phone. Visitors decide within moments whether this shop is for them."),
    home.ctaAboveFold
      ? check("cta", "good", "A shop button is easy to find", "There is a button or link inviting people to shop on the first screen.")
      : check("cta", "warn", "No shop button on the first screen", "We didn't see a 'shop' or 'buy' button before scrolling on a phone. Every extra step loses some buyers."),
    home.trustLinks.length >= 2
      ? check("trust", "good", "Returns and help information is linked", `Your homepage links to: ${home.trustLinks.join(", ")}. This answers the doubts that stop people ordering.`)
      : check("trust", home.trustLinks.length ? "warn" : "bad", "Returns, delivery or contact links are thin", `We found ${home.trustLinks.length ? `only ${home.trustLinks.join(", ")}` : "no returns, delivery or contact links"} on your homepage. People want to know they can get help or send things back before they pay.`),
    trackers.length
      ? check("tracking", "good", "Visitor tracking is in place", `We saw: ${trackers.map((t) => t.name).join(", ")}. Without tracking you can't tell which marketing brings sales.`)
      : check("tracking", "warn", "No tracking tags seen", "We saw no analytics or ad tags load. Some only load after cookie consent; if you have none, you can't tell which marketing brings sales."),
    social.length
      ? check("social", "good", "Social profiles are linked", `We found links to ${social.join(", ")}.`)
      : check("social", "warn", "No social links found", "We found no links to social profiles. Many shoppers check them to see that a brand is real and active."),
  ];
}

function seo({ home, product, files }: ScoreInput): Check[] {
  const check = maker("seo");
  const checks: Check[] = [];
  const titleLength = home.title.length;
  checks.push(
    titleLength >= 15 && titleLength <= 70
      ? check("title", "good", "Page title is a good length", `Your homepage title is ${titleLength} characters. It is the headline people see in Google.`)
      : check("title", titleLength ? "warn" : "bad", titleLength ? (titleLength < 15 ? "Page title is very short" : "Page title is too long") : "Page title is missing", `Your homepage title is ${titleLength} characters. Around 15 to 70 reads well in search results, and a clear title earns more clicks.`),
  );
  const length = home.metaDescription.length;
  checks.push(
    length >= 70 && length <= 170
      ? check("description", "good", "Search description is set", `Your homepage description is ${length} characters. It is your free advert under the title in search results.`)
      : check("description", length ? "warn" : "bad", length ? "Search description needs work" : "Search description is missing", `${length ? `Your homepage description is ${length} characters; 70 to 170 works best.` : "Your homepage has no meta description, so search engines make one up."} A clear one wins more clicks from people ready to buy.`),
  );
  checks.push(
    home.h1.length === 1
      ? check("h1", "good", "One main heading", "Your homepage has exactly one main (H1) heading, which tells search engines what the page is about.")
      : check("h1", "warn", home.h1.length ? "Several main headings" : "No main heading", `Your homepage has ${home.h1.length} main (H1) headings. Exactly one helps search engines and AI assistants understand what you sell.`),
    home.canonical
      ? check("canonical", "good", "Preferred page address is set", "A canonical tag is present, so search engines don't split your ranking across duplicate addresses.")
      : check("canonical", "warn", "No preferred page address", "Your homepage has no canonical tag, so duplicate addresses can dilute your ranking."),
    home.ogTitle && home.ogImage
      ? check("openGraph", "good", "Links share nicely", "A title and image are set for when people share your shop on social media or in messages.")
      : check("openGraph", "warn", "Shared links may look bare", `Your homepage is missing a sharing ${home.ogImage ? "title" : "image"} (Open Graph). Links with a picture get more clicks.`),
  );
  const types = new Set([...home.jsonLdTypes, ...(product?.jsonLdTypes ?? [])]);
  const hasProduct = types.has("Product") || types.has("ProductGroup");
  const hasOrg = types.has("Organization") || types.has("OnlineStore");
  checks.push(
    hasProduct && hasOrg
      ? check("structured", "good", "Product and business data is machine-readable", "We found structured data for your business and products, which search engines and AI assistants use to show prices, ratings and facts.")
      : check("structured", hasProduct || hasOrg ? "warn" : "bad", "Structured data is incomplete", `We didn't find ${[!hasProduct && (product ? "Product" : "Product (we could not check a product page)"), !hasOrg && "Organization"].filter(Boolean).join(" or ")} structured data. It helps Google and AI assistants quote your products correctly.`),
  );
  const images = home.images + (product?.images ?? 0);
  const missing = home.imagesMissingAlt + (product?.imagesMissingAlt ?? 0);
  if (images) {
    const share = missing / images;
    checks.push(
      share <= 0.1
        ? check("alt", "good", "Most images are described", `${missing} of ${images} images lack a text description. Descriptions help image search and screen-reader users.`)
        : check("alt", share <= 0.4 ? "warn" : "bad", "Many images lack descriptions", `${missing} of ${images} images we checked have no text description (alt text). Search engines and AI can't tell what they show.`),
    );
  }
  if (files.sitemap !== null) {
    checks.push(
      files.sitemap
        ? check("sitemap", "good", "Sitemap is available", "Search engines can find a list of your pages.")
        : check("sitemap", "bad", "No sitemap found", "We couldn't load sitemap.xml, so search engines may miss products."),
    );
  }
  if (files.robots) {
    const blocked = files.robots.blocked;
    checks.push(
      blocked.length
        ? check("crawlers", "bad", "Some search or AI crawlers are blocked", `Your robots.txt blocks ${blocked.join(", ")} from the whole site. Blocked services can't recommend your products.`)
        : check("crawlers", "good", "Search and AI crawlers are welcome", "We found no site-wide block on Google, ChatGPT, Perplexity or Claude crawlers."),
    );
  }
  checks.push(
    home.faqContent || product?.faqContent || types.has("FAQPage")
      ? check("faq", "good", "Questions and answers are on the site", "We found FAQ content. It answers buyer doubts and gives AI assistants something to quote.")
      : check("faq", "warn", "No FAQ content found", "We saw no FAQs on the pages we checked. Plain answers to buyer questions help both sales and AI search."),
  );
  if (files.llms !== null) {
    checks.push(
      files.llms
        ? check("llms", "good", "An llms.txt file is published", "A nice extra that describes your shop to AI tools.")
        : check("llms", "warn", "No llms.txt file (nice to have)", "An optional file describing your shop to AI tools. It is a small extra, not a priority."),
    );
  }
  return checks;
}

function technical({ home, metrics, apps }: ScoreInput): Check[] {
  const check = maker("technical");
  const atLeast = metrics.complete ? "" : "at least ";
  const checks: Check[] = [
    check("pageWeight", grade(metrics.transferKb, LIMITS.pageKb), `Homepage downloads ${size(metrics.transferKb)}`, `A phone had to download ${atLeast}${size(metrics.transferKb)} to show and scroll your homepage. Heavier pages keep shoppers waiting, especially on mobile data.`),
    check("jsWeight", grade(metrics.jsKb, LIMITS.jsKb), `${size(metrics.jsKb)} of JavaScript`, `Your homepage loaded ${atLeast}${size(metrics.jsKb)} of JavaScript (compressed). Phones must run all of it, which makes taps and scrolling sluggish.`),
    check("requests", grade(metrics.requests, LIMITS.requests), `${metrics.requests} files requested`, `Your homepage made ${atLeast}${metrics.requests} separate requests. Each one adds waiting time on a phone connection.`),
    check("images", grade(metrics.imageKb, LIMITS.imageKb), `${size(metrics.imageKb)} of images`, `Images made up ${size(metrics.imageKb)} of the homepage download. Smaller images make products appear sooner.`),
  ];
  const { checked, older, olderKb } = metrics.imageFormats;
  if (checked) {
    const status = grade(olderKb, LIMITS.olderImageKb);
    checks.push(
      status === "good"
        ? check("imageFormat", status, "Images use modern formats", `${checked - older} of the ${checked} larger images on your homepage arrived as WebP or AVIF, which keep files small without looking worse.`)
        : check("imageFormat", status, "Some images use older, heavier formats", `${older} of the ${checked} larger images on your homepage arrived as JPEG, PNG or GIF, adding up to ${size(olderKb)}. Serving them as WebP or AVIF usually makes the files smaller with no visible difference.`),
    );
  }
  const share = metrics.jsKb ? metrics.appJsKb / metrics.jsKb : 0;
  checks.push(
    check("appShare", grade(share, LIMITS.appShare), metrics.appJsKb ? `Apps add ${size(metrics.appJsKb)} of JavaScript` : "No app JavaScript identified", metrics.appJsKb ? `${Math.round(share * 100)}% of the JavaScript on your homepage came from apps we could identify. ${grade(share, LIMITS.appShare) === "good" ? "That is a modest share; keep it that way." : "That is weight you can reduce without touching your theme."}` : "We couldn't tie any homepage JavaScript to a named third-party app."),
  );
  const simple = apps.filter((app) => app.simple);
  checks.push(
    check("simpleApps", simple.length === 0 ? "good" : simple.length < 3 ? "warn" : "bad", simple.length > 1 ? `${simple.length} simple add-on apps could be combined` : simple.length ? "1 app does a basic job you could replace" : "No simple add-on apps spotted", simple.length ? `${simple.map((a) => a.name).join(", ")} ${simple.length === 1 ? "does a basic job" : "do basic jobs"} and loaded ${size(simple.reduce((sum, a) => sum + a.kb, 0))} of files. One small custom app or theme section could replace ${simple.length === 1 ? "it" : "them"}.` : "We didn't spot separate apps doing basic jobs such as badges, FAQs or size charts."),
  );
  if (metrics.lcpMs !== null) {
    checks.push(check("lcp", grade(metrics.lcpMs, LIMITS.lcpMs), `Main content appeared in ${seconds(metrics.lcpMs)}`, `In a single lab test from our servers, the largest item on your homepage appeared after ${seconds(metrics.lcpMs)} (2.5 or less is good). Slow first views lose impatient shoppers.`));
  }
  if (metrics.cls !== null) {
    checks.push(check("cls", grade(metrics.cls, LIMITS.cls), grade(metrics.cls, LIMITS.cls) === "good" ? "Page stays steady while loading" : "Page jumps around while loading", `Layout shift measured ${metrics.cls.toFixed(2)} in our test (0.1 or less is good). Moving content causes mis-taps and frustration.`));
  }
  if (metrics.heapMb !== null) {
    checks.push(check("heap", grade(metrics.heapMb, LIMITS.heapMb), `Scripts used ${Math.round(metrics.heapMb)} MB of memory`, `JavaScript held about ${Math.round(metrics.heapMb)} MB of memory on your homepage. Older phones with less memory feel slow or reload the page.`));
  }
  const meta = home.viewportMeta.replace(/\s/g, "").toLowerCase();
  const zoomBlocked = /user-scalable=(no|0)|maximum-scale=1(\.0+)?($|,)/.test(meta);
  checks.push(
    !meta || home.horizontalOverflow
      ? check("viewport", "bad", "Page doesn't fit phone screens properly", !meta ? "Your homepage has no mobile viewport setting, so phones show a shrunken desktop page." : "Your homepage scrolls sideways on a phone-sized screen, which makes it feel broken.")
      : zoomBlocked
        ? check("viewport", "warn", "Zooming is restricted", "Your homepage stops people pinching to zoom, which makes details hard to read for some shoppers.")
        : check("viewport", "good", "Fits phone screens", "Your homepage is set up for mobile and didn't scroll sideways in our test."),
  );
  if (home.tapTargets) {
    const share = home.smallTapTargets / home.tapTargets;
    checks.push(check("tapTargets", share <= 0.1 ? "good" : "warn", share <= 0.1 ? "Buttons and links are easy to tap" : "Some buttons and links are tiny", `${home.smallTapTargets} of ${home.tapTargets} buttons and links we measured are smaller than 24 pixels in one direction. Tiny targets cause mis-taps.`));
  }
  return checks;
}

const TITLES: Record<SectionKey, string> = { marketing: "Marketing", seo: "SEO & AI search", technical: "Technical" };

function headline(score: number): string {
  if (score === 100) return "In great shape: everything we checked is working";
  if (score >= 80) return "In good shape, with a few things to polish";
  if (score >= 55) return "A solid start, with clear room to improve";
  return "Needs attention: you're likely losing sales here";
}

const RANK: Record<FindingStatus, number> = { bad: 0, warn: 1, good: 2 };

export function sectionScore(checks: Check[]): number {
  const possible = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.reduce((sum, c) => sum + c.weight * (c.status === "good" ? 1 : c.status === "warn" ? 0.5 : 0), 0);
  return possible ? Math.round((earned / possible) * 100) : 0;
}

export function score(input: ScoreInput): { overall: number; sections: FullSection[] } {
  const built = { marketing: marketing(input), seo: seo(input), technical: technical(input) };
  const sections = (Object.keys(built) as SectionKey[]).map((key) => {
    const findings = built[key].sort((a, b) => RANK[a.status] - RANK[b.status] || b.weight - a.weight);
    const value = sectionScore(findings);
    return { key, title: TITLES[key], score: value, headline: headline(value), findings };
  });
  const overall = Math.round(sections.reduce((sum, s) => sum + s.score * WEIGHTS.overall[s.key], 0));
  return { overall, sections };
}

/** The short on-page version: up to four findings per section, worst first, one positive where there is one. */
export function toQuickAudit(id: string, result: AuditResult): QuickAudit {
  const simple = result.apps.filter((app) => app.simple).length;
  return {
    id,
    store: result.store,
    overall: result.overall,
    sections: result.sections.map((section) => {
      const problems = section.findings.filter((f) => f.status !== "good");
      const positives = section.findings.filter((f) => f.status === "good");
      const shown = problems.slice(0, positives.length ? 3 : 4);
      // With few problems, fill up to three so a healthy section doesn't look empty.
      const picked = [...shown, ...positives.slice(0, Math.max(1, 3 - shown.length))];
      return { ...section, findings: picked.map(({ status, title, detail }) => ({ status, title, detail })) };
    }),
    apps: {
      count: result.apps.length,
      simpleCount: simple,
      jsKb: result.apps.reduce((sum, app) => sum + app.jsKb, 0),
      names: result.apps.map((app) => app.name),
    },
  };
}
