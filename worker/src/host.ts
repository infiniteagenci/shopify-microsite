// Turns whatever a founder types into a public hostname we are willing to visit.

const RESERVED_TLDS = new Set([
  "localhost", "local", "localdomain", "internal", "intranet", "lan", "home", "corp", "private",
  "test", "example", "invalid", "onion", "arpa",
]);
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** True for a hostname with a plausible public suffix: never an IP, localhost or an internal name. */
export function isPublicHost(host: string): boolean {
  if (host.length > 253) return false;
  const labels = host.split(".");
  const tld = labels.at(-1) ?? "";
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return false;
  // Alphabetic or punycode TLD, which also rules out every dotted or numeric IP form.
  return /^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(tld) && !RESERVED_TLDS.has(tld);
}

/** Returns the hostname to audit, or null if the input isn't an acceptable store address. */
export function normaliseStore(input: string): string | null {
  let value = input.trim();
  if (!value || /[\s\\]/.test(value)) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(value)?.[1]?.toLowerCase();
  // We only ever connect over https; a typed http:// address is simply upgraded.
  if (scheme && scheme !== "https" && scheme !== "http") return null;
  if (scheme) value = value.slice(scheme.length + 3);
  const authority = value.split(/[/?#]/, 1)[0] ?? "";
  if (!authority || /[@:[\]%]/.test(authority)) return null;
  let host: string;
  try {
    host = new URL(`https://${authority}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  host = host.replace(/\.$/, "");
  if (!scheme && !authority.includes(".") && /^[a-z0-9][a-z0-9-]*$/.test(host)) {
    if (RESERVED_TLDS.has(host)) return null;
    host = `${host}.myshopify.com`;
  }
  return isPublicHost(host) ? host : null;
}

/** The key audits are reused under, so www and bare addresses share one result. */
export function hostKey(host: string): string {
  return host.replace(/^www\./, "");
}

/** Re-check for any URL we are about to follow or have been redirected to. */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !parsed.port && !parsed.username && !parsed.password && isPublicHost(parsed.hostname);
  } catch {
    return false;
  }
}
