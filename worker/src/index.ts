import { AuditError } from "./audit/error.ts";
import { HttpError, json } from "./http.ts";
import { audit, contact, report } from "./routes.ts";

export { ReportWorkflow } from "./workflow.ts";

function route(pathname: string, request: Request, env: Env, ctx: ExecutionContext): (() => Promise<Response>) | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/api/contact") return () => contact(request, env);
  if (path === "/api/audits") return () => audit(request, env, ctx);
  const match = /^\/api\/audits\/([0-9a-f-]{36})\/report$/.exec(path);
  if (match) return () => report(request, env, match[1]!);
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const handler = route(new URL(request.url).pathname, request, env, ctx);
    if (!handler) return json({ error: "There's nothing at this address." }, 404);
    if (request.method !== "POST") return json({ error: "That method isn't allowed here." }, 405, { Allow: "POST" });
    try {
      return await handler();
    } catch (error) {
      if (error instanceof HttpError || error instanceof AuditError) return json({ error: error.message }, error.status);
      console.error("request failed", error);
      return json({ error: "Something went wrong on our side. Please try again in a minute." }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
