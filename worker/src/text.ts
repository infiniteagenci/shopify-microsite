const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

/** One line, no control or invisible formatting characters. */
export function oneLine(value: string): string {
  return value.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, " ").replace(/\s+/g, " ").trim();
}

/** Keeps newlines (for messages), drops other control characters. */
export function multiLine(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, "").trim();
}

export function stripUrls(value: string): string {
  return value.replace(/(?:https?:\/\/|www\.)\S*|\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b(?:\/\S*)?/gi, "");
}

/** A name that is safe to put in an email greeting: no links, nothing invisible. */
export function greetingName(name: string): string {
  const cleaned = oneLine(stripUrls(oneLine(name)).replace(/[<>@/\\]/g, " "));
  return cleaned.slice(0, 80) || "there";
}
