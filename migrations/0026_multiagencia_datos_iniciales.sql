-- Paso 1 (datos): agencia de Blau, catálogos de roles y planes, y usuarios y membresías a partir de los accesos actuales.
-- Las tablas antiguas (workspace, members, member_clients, drive_connection) siguen intactas y la app sigue usándolas.
INSERT INTO organizations (id, name, slug, status, created_at) VALUES ('org_blau', 'Agencia Blau', 'blau', 'active', strftime('%Y-%m-%dT%H:%M:%fZ','now'));

INSERT INTO roles (scope, role, label) VALUES
 ('platform','superadmin','Superadministrador'),('platform','support','Soporte'),('platform','billing','Facturación'),
 ('agency','owner','Propietario'),('agency','admin','Administrador'),('agency','team','Equipo'),('agency','collaborator','Colaborador'),
 ('client','client_approver','Cliente que aprueba'),('client','client_viewer','Cliente que consulta');

-- Límites orientativos (hipótesis de precio del informe); se pueden cambiar sin migrar.
INSERT INTO plans (id, name, limits) VALUES
 ('trial','Prueba','{"brands":2,"team":2,"storage_mb":1000,"buffer":false,"collaborators":false}'),
 ('essential','Esencial','{"brands":3,"team":3,"storage_mb":5000,"buffer":false,"collaborators":false}'),
 ('agency','Agencia','{"brands":10,"team":null,"storage_mb":50000,"buffer":true,"collaborators":true}'),
 ('agency_pro','Agencia Pro','{"brands":25,"team":null,"storage_mb":200000,"buffer":true,"collaborators":true}');
INSERT INTO subscriptions (id, org_id, plan_id, status, limits_override, created_at, updated_at) VALUES ('sub_blau','org_blau','agency_pro','active','{"brands":null,"storage_mb":null}',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));

-- Usuarios: todos los correos de members y el propietario del espacio.
INSERT INTO users (id, email, name, created_at)
 SELECT 'usr_'||lower(hex(randomblob(8))), email, MAX(name), strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (
  SELECT lower(email) AS email, name FROM members
  UNION ALL SELECT lower(email), owner_name FROM workspace
 ) GROUP BY email;

-- Membresías. El propietario del espacio es 'owner'; un 'owner' antiguo pasa a 'admin'; 'client' pasa a 'client_approver'.
INSERT INTO memberships (id, org_id, user_id, scope, role, client_id, permissions, created_at)
 SELECT 'mem_'||lower(hex(randomblob(8))), 'org_blau', u.id,
  CASE WHEN m.role='client' THEN 'client' ELSE 'agency' END,
  CASE WHEN EXISTS (SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'owner'
       WHEN m.role='owner' THEN 'admin' WHEN m.role='client' THEN 'client_approver' ELSE m.role END,
  m.client_id, m.permissions, strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN users u ON u.email=lower(m.email) WHERE m.role IN ('owner','team','collaborator','client') AND (m.role<>'client' OR m.client_id IS NOT NULL);

-- El propietario del espacio que no esté en members.
INSERT INTO memberships (id, org_id, user_id, scope, role, created_at)
 SELECT 'mem_'||lower(hex(randomblob(8))), 'org_blau', u.id, 'agency', 'owner', strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM workspace w JOIN users u ON u.email=lower(w.email) WHERE NOT EXISTS (SELECT 1 FROM memberships x WHERE x.user_id=u.id);

INSERT OR IGNORE INTO membership_clients (membership_id, client_id)
 SELECT ms.id, mc.client_id FROM member_clients mc JOIN users u ON u.email=lower(mc.email) JOIN memberships ms ON ms.user_id=u.id AND ms.org_id='org_blau';
