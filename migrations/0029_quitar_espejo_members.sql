-- Blau ya lee y escribe sus accesos en memberships: se quitan los espejos de members/member_clients/workspace.
-- Las tablas antiguas se conservan sin uso hasta un paso posterior.
DROP TRIGGER IF EXISTS members_mirror_insert;
DROP TRIGGER IF EXISTS members_mirror_update;
DROP TRIGGER IF EXISTS members_mirror_delete;
DROP TRIGGER IF EXISTS member_clients_mirror_insert;
DROP TRIGGER IF EXISTS member_clients_mirror_delete;
DROP TRIGGER IF EXISTS workspace_mirror_insert;
DROP TRIGGER IF EXISTS workspace_mirror_update;
