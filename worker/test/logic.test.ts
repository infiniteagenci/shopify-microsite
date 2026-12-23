import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, isSimpleApp, prettifyHandle, summarise } from "../src/audit/apps.ts";
import { blockedCrawlers } from "../src/audit/robots.ts";
import { imageFormats, sectionScore, toQuickAudit } from "../src/audit/score.ts";
import type { AuditResult, Check } from "../src/audit/types.ts";
import { hostKey, isSafeUrl, normaliseStore } from "../src/host.ts";
import { checkNarrative, fallbackNarrative, withImageAction, type Narrative } from "../src/narrative.ts";
import { renderReportHtml } from "../src/pdf/template.ts";
import { escapeHtml, greetingName, oneLine } from "../src/text.ts";

test("normaliseStore accepts the ways founders type an address", () => {
  assert.equal(normaliseStore("mystore"), "mystore.myshopify.com");
  assert.equal(normaliseStore("  MyStore.com "), "mystore.com");
  assert.equal(normaliseStore("https://www.mystore.com/anything?x=1"), "www.mystore.com");
  assert.equal(normaliseStore("http://mystore.com"), "mystore.com");
  assert.equal(normaliseStore("mystore.myshopify.com/products/a"), "mystore.myshopify.com");
  assert.equal(normaliseStore("shop.co.uk."), "shop.co.uk");
  assert.equal(hostKey("www.mystore.com"), "mystore.com");
});

test("normaliseStore rejects anything that isn't a public shop address", () => {
  for (const bad of [
    "", "localhost", "http://localhost:8787", "127.0.0.1", "https://10.0.0.1/", "2130706433", "0x7f.1", "[::1]",
    "https://[::1]/", "user:pass@shop.com", "https://a@shop.com", "shop.com:8080", "ftp://shop.com", "javascript:alert(1)",
    "my shop.com", "printer.local", "db.internal", "shop.invalid", "-shop.com", "%31%32%37.0.0.1", "shop.123",
  ]) {
    assert.equal(normaliseStore(bad), null, bad);
  }
});

test("isSafeUrl guards redirects", () => {
  assert.ok(isSafeUrl("https://shop.com/x"));
  for (const bad of ["http://shop.com", "https://127.0.0.1", "https://shop.com:444", "https://u@shop.com", "nonsense"]) {
    assert.ok(!isSafeUrl(bad), bad);
  }
});

const hosts = ["www.acme.com"];

test("attribute recognises extensions, known apps, tags and first-party files", () => {
  const extension = attribute("https://cdn.shopify.com/extensions/0190c0de-aaaa-bbbb-cccc-1234567890ab/easy-faq-accordion-42/assets/app.js", hosts);
  assert.deepEqual(extension, { kind: "app", key: "0190c0de-aaaa-bbbb-cccc-1234567890ab", name: "Easy FAQ Accordion", category: "App add-on", simple: true });
  const judge = attribute("https://cdn.shopify.com/extensions/0190c0de-aaaa-bbbb-cccc-1234567890ab/judgeme-product-reviews-7/assets/x.js", hosts);
  assert.equal(judge.kind === "app" && judge.name, "Judge.me");
  const klaviyo = attribute("https://static.klaviyo.com/onsite/js/klaviyo.js", hosts);
  assert.equal(klaviyo.kind === "app" && klaviyo.name, "Klaviyo");
  assert.equal(attribute("https://connect.facebook.net/en_US/fbevents.js", hosts).kind, "tracker");
  assert.equal(attribute("https://www.googletagmanager.com/gtm.js", hosts).kind, "tracker");
  for (const own of [
    "https://www.acme.com/cdn/shop/t/1/assets/theme.js",
    "https://cdn.shopify.com/shopifycloud/storefront/assets/x.js",
    "https://assets.acme.com/a.js",
    "https://fonts.googleapis.com/css",
    "data:text/plain,hi",
  ]) {
    assert.equal(attribute(own, hosts).kind, "own", own);
  }
  const scriptTag = attribute("https://cdn.tinybadges.io/w.js?shop=acme.myshopify.com", hosts);
  assert.equal(scriptTag.kind === "app" && scriptTag.name, "tinybadges.io");
  const stamped = attribute("https://cdn.shopify.com/extensions/0190c0de-aaaa-bbbb-cccc-1234567890ab/2026-12-21-17-32-36-UTC--6861ba0-9fa9d70443891f940bb8cb9e2d0c42cbcfdb529c2d37f1efa16a793530c479b1/assets/smile-loader.js", hosts);
  assert.equal(stamped.kind === "app" && stamped.name, "Smile.io");
  assert.deepEqual(attribute("https://cdn.mystery.net/w.js", hosts), { kind: "other", domain: "mystery.net" });
});

test("summarise counts each file once and splits apps from tags", () => {
  const script = { url: "https://static.klaviyo.com/a.js", type: "Script", bytes: 2048 };
  const result = summarise([script, { ...script, bytes: 0 }, { url: "https://connect.facebook.net/x.js", type: "Script", bytes: 1024 }], hosts);
  assert.deepEqual(result.apps, [{ name: "Klaviyo", category: "Email & SMS marketing", requests: 1, kb: 2, jsKb: 2, simple: false }]);
  assert.equal(result.trackers[0]?.name, "Meta (Facebook) Pixel");
});

test("simple-app classification never flags heavyweight platforms", () => {
  for (const name of ["Product FAQ", "Trust Badges", "size-chart", "Countdown Timer", "Announcement Bar", "Sticky Add To Cart", "WhatsApp Button", "Sales Pop"]) {
    assert.ok(isSimpleApp(name), name);
  }
  for (const name of ["Product Reviews", "Subscriptions", "Email Marketing", "Search and Filter", "Page Builder", "Loyalty Badges", "Bundles"]) {
    assert.ok(!isSimpleApp(name), name);
  }
  assert.equal(prettifyHandle("trust-badges-theme-extension-12"), "Trust Badges");
  assert.equal(prettifyHandle("theme-app-extension-3"), "Unnamed app add-on");
});

test("robots blocking", () => {
  assert.deepEqual(blockedCrawlers("User-agent: *\nDisallow: /cart\n"), []);
  assert.deepEqual(blockedCrawlers("User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nDisallow:\n"), ["GPTBot", "ClaudeBot"]);
  assert.equal(blockedCrawlers("User-agent: *\nDisallow: /\n").length, 6);
});

const check = (status: Check["status"], weight: number, id = status): Check => ({ id, status, weight, title: id, detail: "d" });

test("scoring weights good, warn and bad", () => {
  assert.equal(sectionScore([check("good", 2), check("warn", 2), check("bad", 2)]), 50);
  assert.equal(sectionScore([]), 0);
});

test("quick audit keeps at most four findings, worst first, with a positive", () => {
  const findings = [check("bad", 3, "a" as never), check("bad", 2, "b" as never), check("warn", 2, "c" as never), check("warn", 1, "d" as never), check("good", 1, "e" as never)];
  const result = {
    store: "acme.com", overall: 50, apps: [{ name: "A", category: "c", requests: 1, kb: 5, jsKb: 4, simple: true }],
    sections: [{ key: "seo", title: "SEO", score: 50, headline: "h", findings }],
  } as unknown as AuditResult;
  const quick = toQuickAudit("id", result);
  assert.deepEqual(quick.sections[0]?.findings.map((f) => f.title), ["a", "b", "c", "e"]);
  assert.deepEqual(quick.apps, { count: 1, simpleCount: 1, jsKb: 4, names: ["A"] });
  assert.ok(!("weight" in quick.sections[0]!.findings[0]!));
});

test("quick audit fills a healthy section with positives", () => {
  const findings = ["a", "b", "c", "d"].map((title) => check("good", 1, title as never));
  const result = { store: "acme.com", overall: 100, apps: [], sections: [{ key: "seo", title: "SEO", score: 100, headline: "h", findings }] } as unknown as AuditResult;
  assert.deepEqual(toQuickAudit("id", result).sections[0]?.findings.map((f) => f.title), ["a", "b", "c"]);
});

test("escaping and greeting names", () => {
  assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  assert.equal(oneLine("a\r\nBcc: x\u0000\u202e"), "a Bcc: x");
  assert.equal(greetingName("Sam visit http://evil.example/x www.bad.io now\u0007"), "Sam visit now");
  assert.equal(greetingName("https://evil.com"), "there");
});

test("AI narrative is rejected if it invents numbers", () => {
  const source = JSON.stringify({ score: 62, app: "Judge.me", size: "340 KB" });
  const good = { summary: ["You scored 62.", "Judge.me loaded 340 KB."], marketing: "m", seo: "s", technical: "t", actions: Array(3).fill({ what: "w", why: "y", effort: "Quick win" }) };
  const ok = checkNarrative(good, source);
  assert.ok(typeof ok !== "string" && ok.summary[1] === "Judge.me loaded 340 KB.");
  assert.match(String(checkNarrative({ ...good, seo: "Sales rise 30%" }, source)), /invented numbers: 30/);
  assert.equal(checkNarrative({ summary: [] }, source), "missing parts");
  assert.match(String(checkNarrative({ ...good, seo: "The page is slow to load." }, source)), /slow loading/);
});

test("image formats go by what was delivered and ignore icons and pixels", () => {
  const image = (url: string, mime: string, kb: number, type = "Image") => ({ url, mime, type, bytes: kb * 1024 });
  assert.deepEqual(
    imageFormats([
      image("https://a.com/hero.jpg", "image/webp", 200),
      image("https://a.com/card.jpg", "image/avif", 40),
      image("https://a.com/banner.png", "image/png", 300),
      image("https://a.com/photo.webp", "image/jpeg", 100),
      image("https://a.com/pixel.gif", "image/gif", 1),
      image("https://a.com/logo.svg", "image/svg+xml", 30),
      image("https://a.com/font", "image/png", 90, "Font"),
    ]),
    { checked: 4, older: 2, olderKb: 400 },
  );
});

test("image format advice always reaches the action plan, once", () => {
  const plan = (what: string) => ({ actions: Array.from({ length: 6 }, () => ({ what, why: "y", effort: "Quick win" })) }) as unknown as Narrative;
  const result = (status: string) => ({ sections: [{ findings: [{ id: "imageFormat", status, detail: "d" }] }] }) as unknown as AuditResult;
  const added = withImageAction(plan("w"), result("warn")).actions;
  assert.equal(added.length, 6);
  assert.match(added[5]!.what, /WebP/);
  const covered = plan("Convert images to WebP");
  assert.equal(withImageAction(covered, result("bad")), covered);
  const fine = plan("w");
  assert.equal(withImageAction(fine, result("good")), fine);
});

test("fallback narrative and report HTML escape store-derived text", () => {
  const result: AuditResult = {
    store: "acme.com", auditedAt: "2026-12-23T00:00:00.000Z", overall: 40,
    sections: (["marketing", "seo", "technical"] as const).map((key) => ({ key, title: key, score: 40, headline: "h", findings: [check("bad", 1)] })),
    apps: [{ name: "<img src=x>", category: "c", requests: 1, kb: 5, jsKb: 4, simple: true }],
    trackers: [], other: { domains: [], requests: 0, kb: 0, jsKb: 0 },
    metrics: { transferKb: 1, jsKb: 1, appJsKb: 0, imageKb: 0, imageFormats: { checked: 0, older: 0, olderKb: 0 }, requests: 1, lcpMs: null, cls: null, loadMs: null, heapMb: null, complete: true },
    productPage: null,
  };
  const narrative = fallbackNarrative(result);
  assert.equal(narrative.summary.length, 2);
  assert.ok(narrative.actions.length >= 3);
  const html = renderReportHtml(result, narrative);
  assert.ok(html.includes("&lt;img src=x&gt;") && !html.includes("<img src=x"));
  assert.ok(!html.includes("\u2197") && !/<script|src="http/.test(html));
});
