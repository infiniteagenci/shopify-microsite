import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep, type WorkflowStepConfig } from "cloudflare:workers";
import type { AuditResult } from "./audit/types.ts";
import * as db from "./db.ts";
import { detailsEmail, reportEmail, send, TEAM } from "./email.ts";
import { aiNarrative, fallbackNarrative, withImageAction, type Narrative } from "./narrative.ts";
import { renderPdf } from "./pdf/render.ts";
import { renderReportHtml } from "./pdf/template.ts";

export interface ReportParams {
  reportId: string;
}

const retry = (limit: number, delay: `${number} seconds`): WorkflowStepConfig => ({
  retries: { limit, delay, backoff: "exponential" },
  timeout: "2 minutes",
});

export class ReportWorkflow extends WorkflowEntrypoint<Env, ReportParams> {
  async run(event: WorkflowEvent<ReportParams>, step: WorkflowStep) {
    const { reportId } = event.payload;
    const env = this.env;

    const { report, result } = await step.do("load request", retry(3, "5 seconds"), async () => {
      const report = await db.getReport(env.DB, reportId);
      const result = report && (await db.completedAudit(env.DB, report.audit_id));
      if (!report || !result) throw new Error("report or audit missing");
      return { report, result: result as AuditResult };
    });
    if (report.status === "sent") return;

    const filename = `shopify-audit-${result.store.replace(/[^a-z0-9.-]/gi, "")}.pdf`;
    const lead: [string, string][] = [["Name", report.name], ["Email", report.email], ["Store", report.store], ["Overall score", `${result.overall}/100`]];
    let key: string | null = null;
    let delivered = false;

    const pdfAttachment = async () => {
      const object = key ? await env.REPORTS.get(key) : null;
      return object ? { bytes: await object.arrayBuffer(), filename } : undefined;
    };

    try {
      let narrative: Narrative;
      try {
        narrative = await step.do("write narrative", retry(3, "5 seconds"), () => aiNarrative(env.AI, result));
      } catch (error) {
        console.error("AI narrative unavailable, using findings", reportId, error);
        narrative = fallbackNarrative(result);
      }

      // Returns only the R2 key: step results must stay small.
      key = await step.do("render pdf", retry(4, "25 seconds"), async () => {
        const month = new Date(event.timestamp).toISOString().slice(0, 7);
        const objectKey = `reports/${month}/${reportId}.pdf`;
        const pdf = await renderPdf(env.BROWSER, renderReportHtml(result, withImageAction(narrative, result)));
        await env.REPORTS.put(objectKey, pdf, { httpMetadata: { contentType: "application/pdf" } });
        await db.setReportKey(env.DB, reportId, objectKey);
        return objectKey;
      });

      await step.do("email report", retry(3, "20 seconds"), async () => {
        const pdf = await pdfAttachment();
        if (!pdf) throw new Error("PDF missing from storage");
        await send(env.REPORT_EMAIL, report.email, TEAM, reportEmail(report.name, result.store, result.overall), pdf);
      });
      delivered = true;
      await step.do("mark sent", retry(5, "5 seconds"), () => db.markReportSent(env.DB, reportId));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("report failed", reportId, message);
      if (!delivered) {
        await step.do("record failure", retry(5, "5 seconds"), () => db.markReportFailed(env.DB, reportId, message));
      }
    }

    // Always tell the team, whether or not the founder got their copy.
    await step.do("notify team", retry(5, "20 seconds"), async () => {
      const content = delivered
        ? detailsEmail(`New audit lead: ${report.store}`, "A founder received their audit report.", lead)
        : detailsEmail(`Action needed, report not sent: ${report.store}`, "The report did NOT reach this lead. Please follow up by hand.", lead);
      await send(env.LEAD_EMAIL, TEAM, report.email, content, await pdfAttachment());
    });
  }
}
