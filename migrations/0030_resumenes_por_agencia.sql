-- Resúmenes por correo de cada agencia: la franja (slot) es única dentro de cada agencia, no en toda la base.
CREATE TABLE email_digests_new (org_id TEXT NOT NULL DEFAULT 'org_blau', slot TEXT NOT NULL, window_from TEXT NOT NULL, window_to TEXT NOT NULL, sent INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, PRIMARY KEY (org_id, slot));
INSERT INTO email_digests_new(org_id,slot,window_from,window_to,sent,error,created_at) SELECT org_id,slot,window_from,window_to,sent,error,created_at FROM email_digests;
DROP TABLE email_digests;
ALTER TABLE email_digests_new RENAME TO email_digests;
