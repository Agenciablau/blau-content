-- week_notes y week_hidden pasan a tener la agencia en la clave primaria (hoy solo existe org_blau).
CREATE TABLE week_notes_new (org_id TEXT NOT NULL DEFAULT 'org_blau', week TEXT NOT NULL, focus TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL, PRIMARY KEY (org_id, week));
INSERT INTO week_notes_new (org_id, week, focus, note, updated_at) SELECT org_id, week, focus, note, updated_at FROM week_notes;
DROP TABLE week_notes;
ALTER TABLE week_notes_new RENAME TO week_notes;
CREATE TABLE week_hidden_new (org_id TEXT NOT NULL DEFAULT 'org_blau', kind TEXT NOT NULL, ref_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (org_id, kind, ref_id));
INSERT INTO week_hidden_new (org_id, kind, ref_id, created_at) SELECT org_id, kind, ref_id, created_at FROM week_hidden;
DROP TABLE week_hidden;
ALTER TABLE week_hidden_new RENAME TO week_hidden;
