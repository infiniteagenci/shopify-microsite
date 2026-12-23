import type { AuditResult } from "./audit/types.ts";

export const DAY_MS = 24 * 60 * 60 * 1000;

export async function insertContact(db: D1Database, id: string, c: { name: string; email: string; store: string; topic: string; message: string }) {
  await db
    .prepare("INSERT INTO contacts (id, created_at, name, email, store, topic, message) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, Date.now(), c.name, c.email, c.store || null, c.topic || null, c.message)
    .run();
}

export async function markContactSent(db: D1Database, id: string) {
  await db.prepare("UPDATE contacts SET email_sent = 1 WHERE id = ?").bind(id).run();
}

export async function recentAudit(db: D1Database, host: string): Promise<{ id: string; result: AuditResult } | null> {
  const row = await db
    .prepare("SELECT id, result FROM audits WHERE host = ? AND status = 'complete' AND created_at > ? ORDER BY created_at DESC LIMIT 1")
    .bind(host, Date.now() - DAY_MS)
    .first<{ id: string; result: string }>();
  return row ? { id: row.id, result: JSON.parse(row.result) as AuditResult } : null;
}

export async function insertAudit(db: D1Database, id: string, host: string, input: string) {
  await db
    .prepare("INSERT INTO audits (id, created_at, host, input, status) VALUES (?, ?, ?, ?, 'running')")
    .bind(id, Date.now(), host, input)
    .run();
}

export async function completeAudit(db: D1Database, id: string, result: AuditResult) {
  await db
    .prepare("UPDATE audits SET status = 'complete', result = ?, completed_at = ? WHERE id = ?")
    .bind(JSON.stringify(result), Date.now(), id)
    .run();
}

export async function failAudit(db: D1Database, id: string, reason: string) {
  await db
    .prepare("UPDATE audits SET status = 'failed', failure = ?, completed_at = ? WHERE id = ?")
    .bind(reason.slice(0, 500), Date.now(), id)
    .run();
}

export async function completedAudit(db: D1Database, id: string): Promise<AuditResult | null> {
  const row = await db
    .prepare("SELECT result FROM audits WHERE id = ? AND status = 'complete'")
    .bind(id)
    .first<{ result: string }>();
  return row ? (JSON.parse(row.result) as AuditResult) : null;
}

export const REPORTS_PER_DAY = 3;

/**
 * Saves a report request unless this address already has a live one for this audit, or has hit the daily cap.
 * One statement, so two simultaneous requests can't both get through.
 */
export async function createReport(
  db: D1Database,
  report: { id: string; auditId: string; name: string; email: string; store: string },
): Promise<"created" | "limited" | { existingId: string; status: string }> {
  const since = Date.now() - DAY_MS;
  const inserted = await db
    .prepare(
      `INSERT INTO reports (id, created_at, audit_id, name, email, store)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6
       WHERE NOT EXISTS (SELECT 1 FROM reports WHERE email = ?5 AND audit_id = ?3 AND created_at > ?7 AND status != 'failed')
         AND (SELECT COUNT(*) FROM reports WHERE email = ?5 AND created_at > ?7) < ?8`,
    )
    .bind(report.id, Date.now(), report.auditId, report.name, report.email, report.store, since, REPORTS_PER_DAY)
    .run();
  if (inserted.meta.changes) return "created";
  const existing = await db
    .prepare("SELECT id, status FROM reports WHERE email = ? AND audit_id = ? AND created_at > ? AND status != 'failed' LIMIT 1")
    .bind(report.email, report.auditId, since)
    .first<{ id: string; status: string }>();
  return existing ? { existingId: existing.id, status: existing.status } : "limited";
}

export interface ReportRow {
  id: string;
  audit_id: string;
  name: string;
  email: string;
  store: string;
  status: string;
}

export function getReport(db: D1Database, id: string) {
  return db.prepare("SELECT id, audit_id, name, email, store, status FROM reports WHERE id = ?").bind(id).first<ReportRow>();
}

export async function setReportKey(db: D1Database, id: string, key: string) {
  await db.prepare("UPDATE reports SET r2_key = ? WHERE id = ?").bind(key, id).run();
}

export async function markReportSent(db: D1Database, id: string) {
  await db.prepare("UPDATE reports SET status = 'sent', error = NULL, sent_at = ? WHERE id = ?").bind(Date.now(), id).run();
}

export async function markReportFailed(db: D1Database, id: string, error: string) {
  await db.prepare("UPDATE reports SET status = 'failed', error = ? WHERE id = ? AND status != 'sent'").bind(error.slice(0, 500), id).run();
}
