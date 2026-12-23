import { isSafeUrl } from "../host.ts";
import { summarise } from "./apps.ts";
import { capture, launch } from "./browser.ts";
import { AuditError, notShopify, unreachable } from "./error.ts";
import { siteFiles } from "./files.ts";
import { preflight, USER_AGENT } from "./preflight.ts";
import { imageFormats, score } from "./score.ts";
import type { AuditResult, Metrics, PageCapture } from "./types.ts";

const BROWSER_BUDGET_MS = 36_000;

export async function runAudit(env: Env, host: string): Promise<AuditResult> {
  const start = await preflight(host);
  const origin = new URL(start).origin;
  const filesPromise = siteFiles(origin, USER_AGENT);

  const browser = await launch(env.BROWSER);
  // Closing the browser makes anything still pending fail, which caps the whole audit.
  const watchdog = setTimeout(() => void browser.close().catch(() => {}), BROWSER_BUDGET_MS);
  const deadline = Date.now() + BROWSER_BUDGET_MS;
  let home: PageCapture;
  let product: PageCapture | null = null;
  try {
    home = await capture(browser, start, { navigationMs: 15_000, idleMs: 3500 });
    if (!home.snapshot.isShopify) throw notShopify();
    const link = home.snapshot.productLink;
    const remaining = deadline - Date.now() - 5000;
    if (link && isSafeUrl(link) && remaining > 5000) {
      product = await capture(browser, link, { navigationMs: Math.min(remaining, 10_000), idleMs: 2000 }).catch((error: unknown) => {
        console.warn("product page skipped", error instanceof Error ? error.message : error);
        return null;
      });
    }
  } catch (error) {
    if (error instanceof AuditError) throw error;
    console.error("audit failed", error);
    throw unreachable(`browser_error: ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }

  return buildResult(host, home, product, await filesPromise);
}

function buildResult(host: string, home: PageCapture, product: PageCapture | null, files: Awaited<ReturnType<typeof siteFiles>>): AuditResult {
  const storeHosts = [host, new URL(home.url).hostname];
  const onHome = summarise(home.requests, storeHosts);
  const everywhere = summarise([...home.requests, ...(product?.requests ?? [])], storeHosts);
  const kb = (type?: string) => Math.round(home.requests.reduce((sum, r) => sum + (!type || r.type === type ? r.bytes : 0), 0) / 1024);

  const metrics: Metrics = {
    transferKb: kb(),
    jsKb: kb("Script"),
    appJsKb: onHome.apps.reduce((sum, app) => sum + app.jsKb, 0),
    imageKb: kb("Image"),
    imageFormats: imageFormats(home.requests),
    requests: home.requests.length,
    lcpMs: home.vitals.lcpMs,
    cls: home.vitals.cls === null ? null : Math.round(home.vitals.cls * 1000) / 1000,
    loadMs: home.vitals.loadMs,
    heapMb: home.heapBytes === null ? null : Math.round(home.heapBytes / 1024 / 1024),
    complete: home.finished,
  };
  const { overall, sections } = score({
    home: home.snapshot,
    product: product?.snapshot ?? null,
    files,
    metrics,
    apps: everywhere.apps,
    trackers: everywhere.trackers,
  });
  return {
    store: new URL(home.url).hostname,
    auditedAt: new Date().toISOString(),
    overall,
    sections,
    ...everywhere,
    metrics,
    productPage: product?.url ?? null,
  };
}
