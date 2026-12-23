import { escapeHtml, greetingName, oneLine } from "./text.ts";

export const FROM = { email: "audits@xsquads.store", name: "Infinite.agency" };
export const TEAM = "vince@xsquads.ai";
export const CONTACT_URL = "https://shopify.infiniteagenci.com/contact/?topic=Audit%20follow-up";

interface Content {
  subject: string;
  text: string;
  html: string;
}

function layout(body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f4f8;font-family:Arial,Helvetica,sans-serif;color:#050f1d">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#050f1d;color:#ffffff;padding:18px 24px;border-radius:10px 10px 0 0;font-size:18px;font-weight:bold">Infinite<span style="color:#e27cc0">.agency</span></div>
<div style="background:#ffffff;padding:24px;border-radius:0 0 10px 10px;font-size:16px;line-height:1.6">${body}</div>
</div></body></html>`;
}

/** A plain "label: value" lead notification, safe for any user-supplied text. */
export function detailsEmail(subject: string, heading: string, details: [string, string][]): Content {
  const present = details.filter(([, value]) => value);
  return {
    subject: oneLine(subject).slice(0, 200),
    text: `${heading}\n\n${present.map(([label, value]) => `${label}: ${value}`).join("\n")}\n`,
    html: layout(
      `<p style="font-weight:bold">${escapeHtml(heading)}</p>${present
        .map(([label, value]) => `<p><strong>${escapeHtml(label)}</strong><br><span style="white-space:pre-wrap">${escapeHtml(value)}</span></p>`)
        .join("")}`,
    ),
  };
}

export function reportEmail(name: string, store: string, overall: number): Content {
  const hello = `Hi ${greetingName(name)},`;
  const intro = `Your full audit of ${store} is attached as a PDF. It scored ${overall} out of 100 overall, and the report explains what to fix first and why it matters to sales.`;
  const outro = "If you'd like a hand with any of it, just reply to this email.";
  return {
    subject: oneLine(`Your Shopify audit for ${store}`),
    text: `${hello}\n\n${intro}\n\n${outro}\n\nTalk to us → ${CONTACT_URL}\n\nInfinite.agency\n`,
    html: layout(
      `<p>${escapeHtml(hello)}</p><p>${escapeHtml(intro)}</p><p>${escapeHtml(outro)}</p>
<p><a href="${CONTACT_URL}" style="display:inline-block;background:#951f6f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold">Talk to us →</a></p>`,
    ),
  };
}

export function send(binding: SendEmail, to: string, replyTo: string, content: Content, pdf?: { bytes: ArrayBuffer; filename: string }) {
  return binding.send({
    from: FROM,
    to,
    replyTo,
    ...content,
    ...(pdf && { attachments: [{ content: pdf.bytes, filename: pdf.filename, type: "application/pdf", disposition: "attachment" as const }] }),
  });
}
