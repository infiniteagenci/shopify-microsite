export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

const MAX_BODY_BYTES = 16 * 1024;

/** Reads a JSON object body, refusing other content types and anything over the cap. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "Please send the request as JSON.");
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "That's too much text. Please shorten it and try again.");
    chunks.push(chunk);
  }
  let value: unknown;
  try {
    value = JSON.parse(await new Blob(chunks).text());
  } catch {
    throw new HttpError(400, "We couldn't read that request. Please try again.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new HttpError(400, "We couldn't read that request. Please try again.");
  }
  return value as Record<string, unknown>;
}

export async function enforceLimit(limiter: RateLimit, request: Request): Promise<void> {
  // The IP is only ever a rate-limit key; it is not stored or logged.
  const { success } = await limiter.limit({ key: request.headers.get("CF-Connecting-IP") ?? "local" });
  if (!success) throw new HttpError(429, "That's a few too many tries. Please wait a minute and try again.");
}
