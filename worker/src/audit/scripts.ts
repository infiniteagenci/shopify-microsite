// In-page scripts, kept as strings: the bundler's helpers (such as __name) don't exist inside the page.

// Installed before the page loads, so no paint or shift is missed.
export const OBSERVE_SCRIPT = `(() => {
  const v = (window.__audit = { lcp: null, cls: 0 });
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) v.lcp = e.startTime; })
      .observe({ type: "largest-contentful-paint", buffered: true });
    let session = 0, first = 0, last = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        if (e.startTime - last > 1000 || e.startTime - first > 5000) { session = 0; first = e.startTime; }
        session += e.value; last = e.startTime; v.cls = Math.max(v.cls, session);
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
})()`;

export const VITALS_SCRIPT = `(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const v = window.__audit;
  return {
    lcpMs: v && v.lcp !== null ? Math.round(v.lcp) : null,
    cls: v ? v.cls : null,
    loadMs: nav && nav.loadEventEnd ? Math.round(nav.loadEventEnd) : null,
  };
})()`;

export const SCROLL_SCRIPT = `new Promise((resolve) => {
  let y = 0, steps = 0;
  const timer = setInterval(() => {
    y += window.innerHeight; window.scrollTo(0, y);
    if (++steps >= 12 || y >= document.body.scrollHeight) { clearInterval(timer); resolve(true); }
  }, 120);
})`;

export const SNAPSHOT_SCRIPT = `(() => {
  const all = (s) => Array.from(document.querySelectorAll(s));
  const attr = (s, a) => (document.querySelector(s)?.getAttribute(a) || "").trim();
  const clean = (t) => (t || "").replace(/\\s+/g, " ").trim();
  const visible = (el) => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width > 1 && r.height > 1 && c.visibility !== "hidden" && c.display !== "none" && c.opacity !== "0"; };
  const firstScreen = (el) => { const r = el.getBoundingClientRect(); return visible(el) && r.top < window.innerHeight && r.bottom > 0 && r.left < window.innerWidth && r.right > 0; };

  // Cookie banners, pop-ups and drawers are not the shop's own headline or button.
  const overlay = (el) => !!el.closest("[role='dialog'], [aria-modal='true'], [class*='cookie' i], [id*='cookie' i], [class*='consent' i], [id*='consent' i], [class*='popup' i], [class*='modal' i], [class*='drawer' i], [class*='visually-hidden' i], [class*='sr-only' i], #shopify-pc__banner");

  const types = [];
  const walk = (node, depth) => {
    if (!node || depth > 6 || types.length > 200) return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
    if (typeof node !== "object") return;
    [].concat(node["@type"] || []).forEach((t) => typeof t === "string" && types.push(t));
    Object.values(node).forEach((n) => walk(n, depth + 1));
  };
  all('script[type="application/ld+json"]').forEach((s) => { try { walk(JSON.parse(s.textContent), 0); } catch {} });
  all("[itemtype*='schema.org/']").forEach((e) => types.push(e.getAttribute("itemtype").split("/").pop()));

  const links = all("a[href]");
  const social = { Instagram: "instagram.com", Facebook: "facebook.com", TikTok: "tiktok.com", YouTube: "youtube.com", Pinterest: "pinterest.", X: "twitter.com|//x.com" };
  const socialLinks = Object.keys(social).filter((name) => links.some((a) => new RegExp(social[name]).test(a.href) && !/sharer|share\\?|intent\\/|pin\\/create/.test(a.href)));
  const trust = { "returns or refunds": /return|refund/i, "delivery": /shipping|delivery/i, "contact": /contact/i, "privacy or terms": /privacy|terms/i };
  const trustLinks = Object.keys(trust).filter((name) => links.some((a) => trust[name].test(clean(a.textContent) + " " + a.getAttribute("href"))));

  const reviewSelector = ".jdgm-prev-badge[data-number-of-reviews]:not([data-number-of-reviews='0']), .jdgm-rev, .jdgm-carousel-item, .loox-rating, #looxReviews, .yotpo-bottomline, .yotpo-review, .yotpo-reviews-carousel, [data-oke-widget], [data-oke-star-rating], .okeReviews, .stamped-review, .stamped-product-reviews-badge, .spr-badge, .spr-review, .junip-store-key, [class*='star-rating'], [class*='StarRating'], [class*='review-stars'], .trustpilot-widget, [class*='testimonial'], [id*='testimonial']";
  const bodyText = document.body ? document.body.innerText : "";
  const starLabel = all("[aria-label], [title]").some((el) => /\\b\\d(\\.\\d+)? (out of 5|stars?)\\b/i.test((el.getAttribute("aria-label") || "") + " " + (el.getAttribute("title") || "")));
  const reviewsShown = all(reviewSelector).length > 0 || starLabel || types.includes("AggregateRating") || /★★★|\\b[\\d,]+\\+?\\s+(verified\\s+)?reviews\\b|\\breviews?\\s*\\([\\d,]+\\)|\\b[0-5]\\.\\d\\s*(\\/|out of)\\s*5\\b/i.test(bodyText);

  const emailCapture = all("input[type='email'], input[name*='email' i]").some((input) => {
    const form = input.closest("form");
    return !form || !/\\/account|\\/cart|\\/checkout|login|register/i.test(form.getAttribute("action") || "") || !!form.querySelector("input[value='customer']");
  }) || all("[class*='klaviyo-form']").length > 0;

  const cta = /\\b(shop|buy|order|add to (cart|bag|basket)|discover|explore|get (yours|started)|view (all|collection))\\b/i;
  const ctaAboveFold = all("a, button").some((el) => firstScreen(el) && !overlay(el) && cta.test(clean(el.textContent)) && clean(el.textContent).length < 40);
  const hero = all("h1, h2, [class*='hero'] h3, [class*='banner'] h3").find((el) => firstScreen(el) && !overlay(el) && clean(el.textContent).length > 3 && !/cookie|consent|your (cart|bag)|newsletter/i.test(el.textContent));

  const targets = all("a[href], button, input:not([type='hidden']), select").filter((el) => visible(el) && !(el.tagName === "A" && getComputedStyle(el).display === "inline")).slice(0, 300);
  const smallTapTargets = targets.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length;

  const products = links.filter((a) => a.origin === location.origin && /\\/products\\/[^/?#]+/.test(a.pathname));
  // A gift card page tells us little about how real products are sold.
  const product = products.find((a) => !/gift[-_]?card|e-?gift|sample/i.test(a.pathname)) || products[0];
  const images = all("img").filter((i) => !/pixel|spacer/i.test(i.src) && i.getAttribute("width") !== "1");

  return {
    title: clean(document.title).slice(0, 300),
    metaDescription: clean(attr('meta[name="description"]', "content")).slice(0, 500),
    h1: all("h1").map((h) => clean(h.textContent).slice(0, 120)).slice(0, 10),
    heroHeading: hero ? clean(hero.textContent).slice(0, 120) : "",
    canonical: attr('link[rel="canonical"]', "href").slice(0, 500),
    ogTitle: !!attr('meta[property="og:title"]', "content"),
    ogImage: !!attr('meta[property="og:image"]', "content"),
    jsonLdTypes: Array.from(new Set(types)).slice(0, 60),
    images: images.length,
    imagesMissingAlt: images.filter((i) => !clean(i.getAttribute("alt"))).length,
    socialLinks,
    trustLinks,
    emailCapture,
    reviewsShown,
    ctaAboveFold,
    faqContent: types.includes("FAQPage") || /frequently asked questions/i.test(bodyText) || links.some((a) => /\\bfaqs?\\b/i.test(clean(a.textContent) + " " + a.getAttribute("href"))),
    viewportMeta: attr('meta[name="viewport"]', "content").slice(0, 200),
    horizontalOverflow: document.documentElement.scrollWidth > window.screen.width + 2 && !!document.querySelector('meta[name="viewport"]') && getComputedStyle(document.body).overflowX !== "hidden" && getComputedStyle(document.documentElement).overflowX !== "hidden",
    tapTargets: targets.length,
    smallTapTargets,
    productLink: product ? product.origin + product.pathname : "",
    isShopify: !!window.Shopify || !!document.querySelector("script[src*='cdn.shopify.com'], link[href*='cdn.shopify.com'], script[src*='/cdn/shop/'], link[href*='/cdn/shop/'], img[src*='/cdn/shop/']"),
  };
})()`;
