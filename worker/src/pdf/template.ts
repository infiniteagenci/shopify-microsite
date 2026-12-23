// The PDF as one self-contained HTML document: no scripts, no remote requests.
import { LOGO } from "./logo.ts";
import { size } from "../audit/score.ts";
import type { AuditResult, FullSection } from "../audit/types.ts";
import { CONTACT_URL } from "../email.ts";
import type { Narrative } from "../narrative.ts";
import { escapeHtml as e } from "../text.ts";

const STYLE = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#050f1d;font-size:11.5pt;line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h2{font-size:21pt;line-height:1.2;margin:0 0 4mm;color:#050f1d;break-after:avoid}
h3{font-size:13.5pt;margin:6mm 0 2mm;break-after:avoid}
p{margin:0 0 3mm}
.eyebrow{font-size:9pt;letter-spacing:.16em;text-transform:uppercase;color:#951f6f;font-weight:bold;margin-bottom:2mm}
.cover{height:262mm;background:#050f1d;color:#fff;border-radius:4mm;padding:18mm 16mm;display:flex;flex-direction:column;justify-content:space-between;break-after:page}
.brand{display:flex;align-items:center;font-size:17pt;font-weight:bold}.brand img{height:16mm;margin-right:4mm}.brand span{color:#e27cc0}
.cover h1{font-size:36pt;line-height:1.1;margin:0 0 6mm}
.cover .store{font-size:17pt;color:#e27cc0;word-break:break-all;margin-bottom:3mm}
.dial{position:relative;width:54mm;height:54mm;display:flex;flex-direction:column;align-items:center;justify-content:center}
.dial b{font-size:40pt;line-height:1}.dial small{font-size:11pt;color:#c9cfda}
.scores{display:flex;gap:4mm}
.scores div{flex:1;background:#14203a;border-radius:3mm;padding:5mm;font-size:11pt}
.scores b{display:block;font-size:22pt}
.chapter{break-before:page}
.flow{margin-top:11mm}
.head{break-inside:avoid;break-after:avoid}
.keep{break-inside:avoid}
.lead{font-size:13pt}
.scoreline{display:flex;align-items:center;gap:4mm;margin-bottom:4mm}
.pill{background:#951f6f;color:#fff;border-radius:20mm;padding:1.5mm 5mm;font-weight:bold;white-space:nowrap}
.finding{border:.3mm solid #e4e1ea;border-left:1.6mm solid #1c7c4a;border-radius:2mm;padding:3mm 4mm;margin:0 0 3mm;break-inside:avoid}
.finding.warn{border-left-color:#c27c0e}.finding.bad{border-left-color:#c0303a}
.finding h4{font-size:12pt;margin-bottom:1mm}.finding p{margin:0;font-size:11pt}
.tag{float:right;font-size:9pt;font-weight:bold;text-transform:uppercase;letter-spacing:.08em;color:#1c7c4a;margin-left:3mm}
.warn .tag{color:#9a6208}.bad .tag{color:#c0303a}
.stats{display:flex;gap:3mm;margin:4mm 0 6mm}
.stats div{flex:1;background:#f6f4f8;border-radius:3mm;padding:4mm;font-size:10.5pt}
.stats b{display:block;font-size:19pt;color:#951f6f}
table{width:100%;border-collapse:collapse;font-size:10.5pt;margin:2mm 0 4mm}
th{text-align:left;background:#050f1d;color:#fff;padding:2.2mm 2.5mm;font-size:9.5pt}
td{border-bottom:.3mm solid #e4e1ea;padding:2.2mm 2.5mm;vertical-align:top}
thead{display:table-header-group}tr{break-inside:avoid}
.num{text-align:right;white-space:nowrap}
.yes{color:#951f6f;font-weight:bold}
.box{background:#f9eef6;border:.4mm solid #951f6f;border-radius:3mm;padding:5mm 6mm;margin:5mm 0;break-inside:avoid}
.box h3{margin-top:0}
.action{display:flex;gap:4mm;margin-bottom:4mm;break-inside:avoid}
.action .n{flex:none;width:9mm;height:9mm;border-radius:50%;background:#951f6f;color:#fff;font-weight:bold;display:flex;align-items:center;justify-content:center}
.action h4{font-size:12.5pt}.action p{margin:0}
.effort{display:inline-block;font-size:9.5pt;background:#eceaf1;border-radius:10mm;padding:.5mm 3mm;margin-top:1mm}
.cta{display:inline-block;background:#951f6f;color:#fff;text-decoration:none;font-weight:bold;padding:4mm 8mm;border-radius:3mm;font-size:13pt;margin-top:3mm}
ul{margin:0 0 3mm 5mm}li{margin-bottom:1.5mm}
`;

const STATUS_LABEL = { good: "Working", warn: "Improve", bad: "Fix" } as const;

function section(s: FullSection, commentary: string): string {
  return `<section class="flow">
<div class="head"><p class="eyebrow">${e(s.title)}</p>
<div class="scoreline"><h2 style="margin:0">${e(s.headline)}</h2><span class="pill">${s.score} / 100</span></div>
<p class="lead">${e(commentary)}</p></div>
${s.findings
  .map((f) => `<div class="finding ${f.status}"><span class="tag">${STATUS_LABEL[f.status]}</span><h4>${e(f.title)}</h4><p>${e(f.detail)}</p></div>`)
  .join("")}
</section>`;
}

function consolidation(result: AuditResult): string {
  const simple = result.apps.filter((a) => a.simple);
  const kb = simple.reduce((sum, a) => sum + a.kb, 0);
  const names = simple.map((a) => e(a.name)).join(", ");
  if (simple.length >= 2) {
    return `<div class="box"><h3>Our recommendation: combine the simple add-ons</h3>
<p><strong>${names}</strong> are ${simple.length} separate apps doing basic jobs. Together they loaded <strong>${size(kb)}</strong> across the pages we tested.</p>
<p>Replace them with a single Shopify app or a small custom build (often just a few theme sections). You keep the features, load one lean piece of code instead of ${simple.length}, and have fewer subscriptions to manage.</p></div>`;
  }
  if (simple.length === 1) {
    return `<div class="box"><h3>Our recommendation</h3><p>We spotted one simple add-on, <strong>${names}</strong> (${size(kb)}). A theme section or small custom build could do the same job. With only one there's no big saving from combining apps, so treat it as a tidy-up.</p></div>`;
  }
  return `<div class="box"><h3>Our recommendation</h3><p>${
    result.apps.length
      ? "We didn't find simple add-on apps that are obvious candidates to combine. Review the apps listed above and remove any you no longer use."
      : "We didn't identify any third-party apps on the pages we tested, so there is nothing to combine. Keep it that way: check what each new app loads before you install it."
  }</p></div>`;
}

function appChapter(result: AuditResult): string {
  const { metrics, apps, other } = result;
  // Leave out bare IP addresses (meaningless to a founder) and hosts already listed as apps.
  const domains = other.domains.filter((d) => !/^[\d.]+$/.test(d) && !apps.some((a) => a.name === d));
  const totalKb = apps.reduce((sum, a) => sum + a.kb, 0);
  return `<section class="flow">
<div class="head"><p class="eyebrow">App bloat</p>
<h2>What your apps are loading</h2>
<p class="lead">Every app adds code that each shopper's phone has to download and run.</p>
<div class="stats">
<div><b>${size(metrics.jsKb)}</b>JavaScript on your homepage</div>
<div><b>${size(metrics.appJsKb)}</b>of that from apps we identified</div>
<div><b>${metrics.heapMb === null ? "n/a" : `${metrics.heapMb} MB`}</b>script memory used</div>
<div><b>${apps.length}</b>app${apps.length === 1 ? "" : "s"} identified</div>
</div></div>
${
  apps.length
    ? `<table><thead><tr><th>App</th><th>What it does</th><th class="num">Files</th><th class="num">Weight</th><th class="num">JavaScript</th><th>Simple add-on?</th></tr></thead><tbody>${apps
        .map((a) => `<tr><td><strong>${e(a.name)}</strong></td><td>${e(a.category)}</td><td class="num">${a.requests}</td><td class="num">${size(a.kb)}</td><td class="num">${size(a.jsKb)}</td><td>${a.simple ? '<span class="yes">Yes</span>' : "No"}</td></tr>`)
        .join("")}</tbody></table><p>Together: ${size(totalKb)}. Weights cover your homepage and one product page, counting each file once.</p>`
    : "<p>We didn't identify any third-party apps on the pages we tested. Some apps work only on the server or inside your theme's own files, which we can't tell apart.</p>"
}
${
  other.requests && domains.length
    ? `<p>We also saw ${size(other.kb)} from other outside services we couldn't name: ${e(domains.slice(0, 12).join(", "))}${domains.length > 12 ? " and others" : ""}.</p>`
    : ""
}
<h3>Why lots of tiny apps hurt</h3>
<p>Each small app usually brings its own scripts, styles and server connections, even to show a badge or a few questions and answers. A phone has to fetch, read and run all of them, often before it can respond to a tap. They also stay in the phone's memory, so older devices scroll badly or reload the page. Ten little apps cost far more than one well-built feature set.</p>
${consolidation(result)}
</section>`;
}

export function renderReportHtml(result: AuditResult, narrative: Narrative): string {
  const date = new Date(result.auditedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const m = result.metrics;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>Shopify audit: ${e(result.store)}</title><style>${STYLE}</style></head><body>
<section class="cover">
<div class="brand"><img src="${LOGO}" alt="">Infinite<span>.agency</span></div>
<div><h1>Your Shopify<br>store audit</h1><p class="store">${e(result.store)}</p><p>${date}</p></div>
<div class="dial"><svg viewBox="0 0 54 54" style="position:absolute;inset:0" fill="none" stroke-width="4"><circle cx="27" cy="27" r="25" stroke="#17213a"/><circle cx="27" cy="27" r="25" stroke="#951f6f" pathLength="100" stroke-dasharray="${result.overall} 100" transform="rotate(-90 27 27)"/></svg><b>${result.overall}</b><small>out of 100</small></div>
<div class="scores">${result.sections.map((s) => `<div><b>${s.score}</b>${e(s.title)}</div>`).join("")}</div>
</section>
<section>
<p class="eyebrow">Summary</p>
<h2>The short version</h2>
${narrative.summary.map((p) => `<p class="lead">${e(p)}</p>`).join("")}
</section>
${result.sections.map((s) => section(s, narrative.sections[s.key])).join("")}
${appChapter(result)}
<section class="flow${result.trackers.length <= 15 ? " keep" : ""}">
<div class="head"><p class="eyebrow">Tracking tags</p>
<h2>Analytics and advertising code</h2></div>
${
  result.trackers.length
    ? `<p>These help you measure marketing, so they are counted separately from apps. Keep the ones you actually use and remove the rest.</p>
<table><thead><tr><th>Tag</th><th class="num">Files</th><th class="num">Weight</th></tr></thead><tbody>${result.trackers
        .map((t) => `<tr><td>${e(t.name)}</td><td class="num">${t.requests}</td><td class="num">${size(t.kb)}</td></tr>`)
        .join("")}</tbody></table>`
    : "<p>We didn't see any analytics or advertising tags load. Some only load after a visitor accepts cookies.</p>"
}
</section>
<section class="chapter">
<p class="eyebrow">Action plan</p>
<h2>What to do, in order</h2>
${narrative.actions
  .map((a, i) => `<div class="action"><div class="n">${i + 1}</div><div><h4>${e(a.what)}</h4><p>${e(a.why)}</p><span class="effort">${a.effort}</span></div></div>`)
  .join("")}
</section>
<section class="flow">
<div class="head"><p class="eyebrow">How we measured</p>
<h2>What's behind the numbers</h2></div>
<ul>
<li>One automated visit from our servers on ${date}, using a phone-sized screen (390 × 844). We loaded your homepage${result.productPage ? " and one product page" : " (we couldn't load a product page)"} and scrolled the page.</li>
<li>Speed figures are a single lab test, not data from your real visitors. They vary with location, device and time of day.</li>
<li>Sizes are what was actually transferred over the network, usually compressed. Page totals refer to the homepage: ${size(m.transferKb)} in ${m.requests} files${m.complete ? "" : " (the page was still loading when we stopped, so this is a minimum)"}.</li>
<li>Apps are recognised from the files they load. Apps that only run on the server, or are built into your theme files, may not show up.</li>
<li>${narrative.source === "ai" ? "The written commentary was drafted with AI from the measured findings." : "The commentary was built directly from the measured findings."}</li>
</ul>
<div class="box"><h3>Want a hand fixing it?</h3>
<p>We can ${result.apps.filter((a) => a.simple).length > 1 ? "combine the simple add-ons, " : ""}tune your theme and work through the action plan with you.</p>
<a class="cta" href="${CONTACT_URL}">Talk to us →</a></div>
</section>
</body></html>`;
}
