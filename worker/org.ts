/** Agencia de Blau: la que se elige si alguien pertenece a varias, y la única con Buffer, Drive y resúmenes por correo de momento. */
export const DEFAULT_ORG='org_blau';
/** Rol de la app según la membresía: owner/team/collaborator igual; client_* = cliente; 'admin' aún no tiene permisos propios. */
export const roleOf=(r:string)=>r==='owner'||r==='team'||r==='collaborator'?r:r==='client_approver'||r==='client_viewer'?'client':'none';
/** Membresía activa de un correo (nunca en una agencia suspendida): la de Blau si está en varias agencias; si no, la más antigua. */
export async function membershipOf(db:D1Database,email:string){
 return db.prepare("SELECT ms.id,ms.org_id,ms.role,ms.client_id,ms.permissions FROM memberships ms JOIN users u ON u.id=ms.user_id JOIN organizations o ON o.id=ms.org_id WHERE u.email=? AND ms.status='active' AND ms.deleted_at IS NULL AND o.deleted_at IS NULL AND o.status<>'suspended' ORDER BY (ms.org_id=?) DESC,ms.created_at,ms.id LIMIT 1").bind(email.toLowerCase(),DEFAULT_ORG).first<any>();
}
/** Propietario de la agencia (usuario con membresía 'owner' activa). */
export async function ownerOf(db:D1Database,org:string){
 return db.prepare("SELECT u.id,u.email,u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.role='owner' AND ms.status='active' AND ms.deleted_at IS NULL ORDER BY ms.created_at,ms.id LIMIT 1").bind(org).first<any>();
}
/** Accesos de la agencia no eliminados (sin el propietario) con el vocabulario de la app: team, collaborator o client; status dice si está activo. */
export async function peopleOf(db:D1Database,org:string){
 return (await db.prepare("SELECT u.email,CASE WHEN ms.role IN ('client_approver','client_viewer') THEN 'client' ELSE ms.role END AS role,ms.client_id,u.name,ms.permissions,ms.status FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.deleted_at IS NULL AND ms.role<>'owner' ORDER BY ms.role,u.email").bind(org).all<any>()).results;
}
