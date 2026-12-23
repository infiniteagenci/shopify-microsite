// Browser-side client for /api/*, plus the response shapes the Worker returns.

export type FindingStatus = "good" | "warn" | "bad";

export interface Finding {
  status: FindingStatus;
  title: string;
  detail: string;
}

export interface AuditSection {
  key: "marketing" | "seo" | "technical";
  title: string;
  score: number;
  headline: string;
  findings: Finding[];
}

export interface QuickAudit {
  id: string;
  store: string;
  overall: number;
  sections: AuditSection[];
  apps: {
    count: number;
    /** Apps doing a job that one small custom app or theme section could do. */
    simpleCount: number;
    jsKb: number;
    names: string[];
  };
}

const FALLBACK_ERROR = "Something went wrong on our side. Please try again in a minute.";

/** POST JSON and return the body; throws an Error whose message is safe to show. */
export async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("We couldn't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? FALLBACK_ERROR);
  return data as T;
}
