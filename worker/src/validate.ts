import { HttpError } from "./http.ts";
import { multiLine, oneLine } from "./text.ts";

type Body = Record<string, unknown>;

function field(body: Body, key: string, max: number, label: string, required: boolean, keepLines = false): string {
  const raw = body[key];
  if (raw !== undefined && raw !== null && typeof raw !== "string") {
    throw new HttpError(400, `Please check the ${label} field.`);
  }
  const value = keepLines ? multiLine(raw ?? "") : oneLine(raw ?? "");
  if (required && !value) throw new HttpError(400, `Please enter your ${label}.`);
  if (value.length > max) throw new HttpError(400, `Your ${label} is too long (${max} characters at most).`);
  return value;
}

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function isEmail(value: string): boolean {
  return value.length <= 254 && EMAIL.test(value);
}

function email(body: Body): string {
  const value = field(body, "email", 254, "email address", true);
  if (!isEmail(value)) throw new HttpError(400, "That email address doesn't look right. Please check it.");
  return value;
}

/** Humans never see the honeypot field, so anything in it means a bot. */
export function isBot(body: Body): boolean {
  return body["website"] !== undefined && body["website"] !== "" && body["website"] !== null;
}

export function parseContact(body: Body) {
  return {
    name: field(body, "name", 80, "name", true),
    email: email(body),
    store: field(body, "store", 200, "store address", false),
    topic: field(body, "topic", 60, "topic", false),
    message: field(body, "message", 4000, "message", true, true),
  };
}

export function parseReportRequest(body: Body) {
  return { name: field(body, "name", 80, "name", true), email: email(body).toLowerCase() };
}

export function parseAuditRequest(body: Body) {
  return { store: field(body, "store", 200, "store address", true) };
}
