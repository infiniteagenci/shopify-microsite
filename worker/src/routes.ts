import type { QuickAudit } from "../../src/utils/api.ts";
import { AuditError } from "./audit/error.ts";
import { runAudit } from "./audit/run.ts";
import { toQuickAudit } from "./audit/score.ts";
import * as db from "./db.ts";
import { detailsEmail, send, TEAM } from "./email.ts";
import { hostKey, normaliseStore } from "./host.ts";
import { enforceLimit, HttpError, json, readJson } from "./http.ts";
import { isBot, parseAuditRequest, parseContact, parseReportRequest } from "./validate.ts";

export async function contact(request: Request, env: Env): Promise<Response> {
  await enforceLimit(env.CONTACT_LIMIT, request);
  const body = await readJson(request);
  if (isBot(body)) return json({ ok: true });
  const lead = parseContact(body);
  const id = crypto.randomUUID();
  await db.insertContact(env.DB, id, lead);
  try {
    const content = detailsEmail(`New enquiry from ${lead.name}${lead.topic ? `: ${lead.topic}` : ""}`, "New enquiry from the website", [
      ["Name", lead.name],
      ["Email", lead.email],
      ["Store", lead.store],
      ["Topic", lead.topic],
      ["Message", lead.message],
    ]);
    await send(env.LEAD_EMAIL, TEAM, lead.email, content);
    await db.markContactSent(env.DB, id);
  } catch (error) {
    // The lead is safe in D1, so the visitor still gets a success.
    console.error("contact email failed", id, error);
  }
  return json({ ok: true });
}

export async function audit(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  await enforceLimit(env.AUDIT_LIMIT, request);
  const { store } = parseAuditRequest(await readJson(request));
  const host = normaliseStore(store);
  if (!host) throw new HttpError(400, "That doesn't look like a store address. Try something like yourshop.com or yourshop.myshopify.com.");

  const recent = await db.recentAudit(env.DB, hostKey(host));
  if (recent) return json(toQuickAudit(recent.id, recent.result) satisfies QuickAudit);

  const id = crypto.randomUUID();
  await db.insertAudit(env.DB, id, hostKey(host), store);
  const work = (async () => {
    try {
      const result = await runAudit(env, host);
      await db.completeAudit(env.DB, id, result);
      return toQuickAudit(id, result);
    } catch (error) {
      await db.failAudit(env.DB, id, error instanceof AuditError ? error.reason : `internal: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  })();
  // Finish and record the audit even if the visitor closes the tab.
  ctx.waitUntil(work.catch(() => {}));
  return json(await work);
}

export async function report(request: Request, env: Env, auditId: string): Promise<Response> {
  await enforceLimit(env.REPORT_LIMIT, request);
  const body = await readJson(request);
  if (isBot(body)) return json({ ok: true }, 202);
  const { name, email } = parseReportRequest(body);
  const result = await db.completedAudit(env.DB, auditId);
  if (!result) throw new HttpError(404, "We couldn't find that audit. Please run it again.");

  const id = crypto.randomUUID();
  const outcome = await db.createReport(env.DB, { id, auditId, name, email, store: result.store });
  if (outcome === "limited") {
    throw new HttpError(429, "We've already sent a few reports to that address today. Please try again tomorrow.");
  }
  // For a repeat request, make sure the first one's workflow really started.
  if (outcome !== "created" && outcome.status !== "queued") return json({ ok: true }, 202);
  const reportId = outcome === "created" ? id : outcome.existingId;
  const instanceId = `report-${reportId}`;
  try {
    await env.REPORT_WORKFLOW.create({ id: instanceId, params: { reportId } });
  } catch (error) {
    const exists = await env.REPORT_WORKFLOW.get(instanceId).then(() => true, () => false);
    if (!exists) {
      console.error("workflow create failed", reportId, error);
      await db.markReportFailed(env.DB, reportId, "workflow_not_started");
      await send(env.LEAD_EMAIL, TEAM, email, detailsEmail(`Report not generated for ${result.store}`, "A report request could not be started. Please follow up.", [["Name", name], ["Email", email], ["Store", result.store]])).catch((e: unknown) => console.error("lead notification failed", e));
      throw new HttpError(500, "Something went wrong on our side. Please try again in a minute.");
    }
  }
  return json({ ok: true }, 202);
}
