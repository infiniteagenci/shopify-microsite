import puppeteer, { type Browser, type Page } from "@cloudflare/puppeteer";
import { isSafeUrl } from "../host.ts";
import { AuditError, botChallenge, passwordPage, unreachable } from "./error.ts";
import { isPasswordUrl, USER_AGENT } from "./preflight.ts";
import { OBSERVE_SCRIPT, SCROLL_SCRIPT, SNAPSHOT_SCRIPT, VITALS_SCRIPT } from "./scripts.ts";
import type { NetworkEntry, PageCapture, PageSnapshot, Vitals } from "./types.ts";

/** Workers Free allows one new browser every 20 seconds, so visitors who overlap queue briefly instead of failing. */
const LAUNCH_WAIT_MS = 25_000;

export async function launch(binding: Env["BROWSER"], giveUpAt = Date.now() + LAUNCH_WAIT_MS): Promise<Browser> {
  try {
    return await puppeteer.launch(binding);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Random extra delay so waiting audits don't all retry at the same moment.
    const wait = 2000 + Math.random() * 2000;
    if (/rate limit|429/i.test(message) && !/time limit/i.test(message) && Date.now() + wait < giveUpAt) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      return launch(binding, giveUpAt);
    }
    console.error("browser launch failed", message);
    throw new AuditError(429, `browser_unavailable: ${message.slice(0, 200)}`, "Our audit tool is very busy right now. Please try again in a few minutes.");
  }
}

function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

interface Limits {
  navigationMs: number;
  idleMs: number;
}

/** Loads one page as a phone would, recording real transferred bytes for every request. */
export async function capture(browser: Browser, url: string, limits: Limits): Promise<PageCapture> {
  const page: Page = await browser.newPage();
  try {
    await page.setUserAgent(USER_AGENT);
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    const requests = new Map<string, NetworkEntry>();
    const session = await page.target().createCDPSession();
    session.on("Network.requestWillBeSent", (event) => {
      // A redirect reuses the request id; keep the hop that was redirected as its own entry.
      const previous = requests.get(event.requestId);
      if (previous) requests.set(`${event.requestId}>${requests.size}`, { ...previous, bytes: event.redirectResponse?.encodedDataLength ?? previous.bytes });
      requests.set(event.requestId, { url: event.request.url.slice(0, 2000), type: event.type ?? "Other", bytes: 0 });
    });
    session.on("Network.responseReceived", (event) => {
      const entry = requests.get(event.requestId);
      if (!entry) return;
      entry.type = event.type;
      entry.mime = event.response.mimeType;
    });
    session.on("Network.dataReceived", (event) => {
      const entry = requests.get(event.requestId);
      if (entry) entry.bytes += event.encodedDataLength;
    });
    session.on("Network.loadingFinished", (event) => {
      const entry = requests.get(event.requestId);
      if (entry) entry.bytes = Math.max(entry.bytes, event.encodedDataLength);
    });
    await session.send("Network.enable");
    await page.evaluateOnNewDocument(OBSERVE_SCRIPT);

    let status = 0;
    let finished = true;
    page.on("response", (response) => {
      if (!status && response.request().isNavigationRequest() && response.status() < 300) status = response.status();
      else if (response.request().isNavigationRequest() && response.request().frame() === page.mainFrame() && response.status() >= 400) status = response.status();
    });
    try {
      await page.goto(url, { waitUntil: "load", timeout: limits.navigationMs });
    } catch (error) {
      // Slow pages still give us useful partial data; a page that never answered does not.
      if (!(error instanceof Error && error.name === "TimeoutError" && status)) {
        throw unreachable(`navigation_failed: ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`);
      }
      finished = false;
    }
    await page.waitForNetworkIdle({ idleTime: 800, timeout: limits.idleMs }).catch(() => {});

    const finalUrl = page.url();
    if (!isSafeUrl(finalUrl)) throw unreachable("unsafe_redirect");
    if (isPasswordUrl(finalUrl)) throw passwordPage();
    const title = await within(page.title(), 3000);
    if (/^(just a moment|attention required|access denied|verify you are human)/i.test(title)) throw botChallenge();
    if (status === 403 || status === 429) throw botChallenge();
    if (status >= 400) throw unreachable(`http_${status}`);

    const vitals = (await within(page.evaluate(VITALS_SCRIPT), 4000).catch(() => ({ lcpMs: null, cls: null, loadMs: null }))) as Vitals;
    const snapshot = (await within(page.evaluate(SNAPSHOT_SCRIPT), 6000)) as PageSnapshot;
    const metrics = await within(page.metrics(), 3000).catch(() => null);
    // Scroll so lazy-loaded apps and images are counted, as they would be for a real shopper.
    await within(page.evaluate(SCROLL_SCRIPT), 4000).catch(() => {});
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 2000 }).catch(() => {});

    return {
      url: finalUrl,
      snapshot,
      vitals,
      requests: [...requests.values()].filter((r) => r.url.startsWith("http")),
      heapBytes: metrics?.JSHeapUsedSize ?? null,
      finished,
    };
  } finally {
    await page.close().catch(() => {});
  }
}
