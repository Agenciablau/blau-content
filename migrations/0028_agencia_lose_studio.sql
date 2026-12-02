-- Segunda agencia de pruebas «Lose Studio», con ageblau@gmail.com como propietario.
-- Solo añade filas nuevas: no toca datos, accesos ni ajustes de Blau.
INSERT INTO organizations (id, name, slug, status, created_at) VALUES ('org_lose', 'Lose Studio', 'lose-studio', 'trial', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT INTO subscriptions (id, org_id, plan_id, status, limits_override, created_at, updated_at) VALUES ('sub_lose','org_lose','agency','trialing','{}',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT INTO users (id, email, name, created_at)
 SELECT 'usr_'||lower(hex(randomblob(8))), 'ageblau@gmail.com', '', strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NOT EXISTS (SELECT 1 FROM users WHERE email='ageblau@gmail.com');
-- Si ese correo ya tuviera acceso en otra agencia no se añade: la app lo llevaría siempre a esa.
INSERT INTO memberships (id, org_id, user_id, scope, role, created_at)
 SELECT 'mem_'||lower(hex(randomblob(8))), 'org_lose', u.id, 'agency', 'owner', strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM users u WHERE u.email='ageblau@gmail.com' AND NOT EXISTS (SELECT 1 FROM memberships x WHERE x.user_id=u.id AND x.deleted_at IS NULL);
