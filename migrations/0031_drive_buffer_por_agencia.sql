-- Drive y Buffer por agencia: la conexión de Drive de Blau pasa a org_integrations (ya cifrada con la misma clave).
-- drive_connection queda sin uso. La clave de Buffer de Blau sigue en Cloudflare hasta que su administrador guarde una propia.
INSERT INTO org_integrations(id,org_id,kind,secret_encrypted,connected_at)
 SELECT 'int_blau_drive','org_blau','drive',refresh_token,connected_at FROM drive_connection WHERE id=1
 ON CONFLICT(org_id,kind) DO NOTHING;
