-- All timestamps are Unix milliseconds. No IP addresses are stored.
CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  store TEXT,
  topic TEXT,
  message TEXT NOT NULL,
  email_sent INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE audits (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  completed_at INTEGER,
  host TEXT NOT NULL,
  input TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'complete', 'failed')),
  failure TEXT,
  result TEXT
);
CREATE INDEX audits_reuse ON audits (host, status, created_at);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  audit_id TEXT NOT NULL REFERENCES audits (id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  store TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  error TEXT,
  r2_key TEXT,
  sent_at INTEGER
);
CREATE INDEX reports_email ON reports (email, created_at);
