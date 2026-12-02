-- Paso 2f (1/2): datos iniciales multiagencia y espejo automático de los accesos.
-- Crea la agencia de Blau, los catálogos de roles y planes, y usuarios y membresías a partir de los accesos actuales.
-- Mientras la app siga escribiendo en workspace, members y member_clients, unos disparadores copian cada cambio a users, memberships y membership_clients
-- (sin cláusulas OR IGNORE, que la sentencia que dispara el trigger puede anular; si un dato no encaja, simplemente no se copia). Cuando la app lea y escriba las tablas nuevas (paso 2f, 2/2), se eliminarán.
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
  CASE WHEN m.role='client' AND NOT EXISTS (SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'client' ELSE 'agency' END,
  CASE WHEN EXISTS (SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'owner'
       WHEN m.role='owner' THEN 'admin' WHEN m.role='client' THEN 'client_approver' ELSE m.role END,
  CASE WHEN EXISTS (SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN NULL ELSE m.client_id END, m.permissions, strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM members m JOIN users u ON u.email=lower(m.email) WHERE m.role IN ('owner','team','collaborator','client') AND (m.role<>'client' OR m.client_id IS NOT NULL);

-- El propietario del espacio que no esté en members.
INSERT INTO memberships (id, org_id, user_id, scope, role, created_at)
 SELECT 'mem_'||lower(hex(randomblob(8))), 'org_blau', u.id, 'agency', 'owner', strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM workspace w JOIN users u ON u.email=lower(w.email) WHERE NOT EXISTS (SELECT 1 FROM memberships x WHERE x.user_id=u.id);

INSERT OR IGNORE INTO membership_clients (membership_id, client_id)
 SELECT ms.id, mc.client_id FROM member_clients mc JOIN users u ON u.email=lower(mc.email) JOIN memberships ms ON ms.user_id=u.id AND ms.org_id='org_blau';

CREATE TRIGGER members_mirror_insert AFTER INSERT ON members BEGIN
 INSERT INTO users(id,email,name,created_at) SELECT 'usr_'||lower(hex(randomblob(8))),lower(NEW.email),NEW.name,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=lower(NEW.email));
 UPDATE users SET name=NEW.name WHERE email=lower(NEW.email) AND NEW.name<>'';
 INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at)
  SELECT 'mem_'||lower(hex(randomblob(8))),'org_blau',u.id,CASE WHEN NEW.role='client' AND NOT EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'client' ELSE 'agency' END,
   CASE WHEN EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'owner' WHEN NEW.role='owner' THEN 'admin' WHEN NEW.role='client' THEN 'client_approver' ELSE NEW.role END,
   CASE WHEN EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN NULL ELSE NEW.client_id END,COALESCE(NEW.permissions,''),strftime('%Y-%m-%dT%H:%M:%fZ','now')
  FROM users u WHERE u.email=lower(NEW.email) AND NEW.role IN ('owner','team','collaborator','client') AND (NEW.role<>'client' OR NEW.client_id IS NOT NULL)
  ON CONFLICT(org_id,user_id) DO UPDATE SET scope=excluded.scope,role=excluded.role,client_id=excluded.client_id,permissions=excluded.permissions,deleted_at=NULL;
 DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_blau' AND u.email=lower(NEW.email));
 INSERT INTO membership_clients(membership_id,client_id) SELECT DISTINCT ms.id,mc.client_id FROM member_clients mc JOIN users u ON u.email=lower(mc.email) JOIN memberships ms ON ms.user_id=u.id AND ms.org_id='org_blau' WHERE u.email=lower(NEW.email);
END;
CREATE TRIGGER members_mirror_update AFTER UPDATE ON members BEGIN
 INSERT INTO users(id,email,name,created_at) SELECT 'usr_'||lower(hex(randomblob(8))),lower(NEW.email),NEW.name,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=lower(NEW.email));
 UPDATE users SET name=NEW.name WHERE email=lower(NEW.email) AND NEW.name<>'';
 INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at)
  SELECT 'mem_'||lower(hex(randomblob(8))),'org_blau',u.id,CASE WHEN NEW.role='client' AND NOT EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'client' ELSE 'agency' END,
   CASE WHEN EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN 'owner' WHEN NEW.role='owner' THEN 'admin' WHEN NEW.role='client' THEN 'client_approver' ELSE NEW.role END,
   CASE WHEN EXISTS(SELECT 1 FROM workspace w WHERE lower(w.email)=u.email) THEN NULL ELSE NEW.client_id END,COALESCE(NEW.permissions,''),strftime('%Y-%m-%dT%H:%M:%fZ','now')
  FROM users u WHERE u.email=lower(NEW.email) AND NEW.role IN ('owner','team','collaborator','client') AND (NEW.role<>'client' OR NEW.client_id IS NOT NULL)
  ON CONFLICT(org_id,user_id) DO UPDATE SET scope=excluded.scope,role=excluded.role,client_id=excluded.client_id,permissions=excluded.permissions,deleted_at=NULL;
 DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_blau' AND u.email=lower(NEW.email));
 INSERT INTO membership_clients(membership_id,client_id) SELECT DISTINCT ms.id,mc.client_id FROM member_clients mc JOIN users u ON u.email=lower(mc.email) JOIN memberships ms ON ms.user_id=u.id AND ms.org_id='org_blau' WHERE u.email=lower(NEW.email);
END;
CREATE TRIGGER members_mirror_delete AFTER DELETE ON members BEGIN
 DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_blau' AND ms.role<>'owner' AND u.email=lower(OLD.email));
 DELETE FROM memberships WHERE org_id='org_blau' AND role<>'owner' AND user_id IN (SELECT id FROM users WHERE email=lower(OLD.email));
END;
CREATE TRIGGER member_clients_mirror_insert AFTER INSERT ON member_clients BEGIN
 INSERT INTO membership_clients(membership_id,client_id) SELECT ms.id,NEW.client_id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_blau' AND u.email=lower(NEW.email) AND NOT EXISTS(SELECT 1 FROM membership_clients x WHERE x.membership_id=ms.id AND x.client_id=NEW.client_id);
END;
CREATE TRIGGER member_clients_mirror_delete AFTER DELETE ON member_clients BEGIN
 DELETE FROM membership_clients WHERE client_id=OLD.client_id AND membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_blau' AND u.email=lower(OLD.email));
END;
CREATE TRIGGER workspace_mirror_insert AFTER INSERT ON workspace BEGIN
 INSERT INTO users(id,email,name,created_at) SELECT 'usr_'||lower(hex(randomblob(8))),lower(NEW.email),COALESCE(NEW.owner_name,''),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=lower(NEW.email));
 UPDATE users SET name=NEW.owner_name WHERE email=lower(NEW.email) AND COALESCE(NEW.owner_name,'')<>'';
 INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at)
  SELECT 'mem_'||lower(hex(randomblob(8))),'org_blau',u.id,'agency','owner',NULL,'',strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM users u WHERE u.email=lower(NEW.email)
  ON CONFLICT(org_id,user_id) DO UPDATE SET scope='agency',role='owner',client_id=NULL,permissions='',deleted_at=NULL;
END;
CREATE TRIGGER workspace_mirror_update AFTER UPDATE ON workspace BEGIN
 INSERT INTO users(id,email,name,created_at) SELECT 'usr_'||lower(hex(randomblob(8))),lower(NEW.email),COALESCE(NEW.owner_name,''),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=lower(NEW.email));
 UPDATE users SET name=NEW.owner_name WHERE email=lower(NEW.email) AND COALESCE(NEW.owner_name,'')<>'';
 INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at)
  SELECT 'mem_'||lower(hex(randomblob(8))),'org_blau',u.id,'agency','owner',NULL,'',strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM users u WHERE u.email=lower(NEW.email)
  ON CONFLICT(org_id,user_id) DO UPDATE SET scope='agency',role='owner',client_id=NULL,permissions='',deleted_at=NULL;
END;
