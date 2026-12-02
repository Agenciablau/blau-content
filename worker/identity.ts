import type {User} from './types';
/** Enlaza la identidad de Clerk con el usuario propio (users + auth_identities). No crea usuarios: el acceso lo decide la app por correo (invitación). false = identidad rechazada. */
export async function linkClerkIdentity(db:D1Database,user:User):Promise<boolean>{
 const subject=user.userId.replace(/^clerk:/,'');
 const known=await db.prepare("SELECT u.disabled_at FROM auth_identities a JOIN users u ON u.id=a.user_id WHERE a.provider='clerk' AND a.subject=?").bind(subject).first<any>();
 if(known)return !known.disabled_at;
 const person=await db.prepare('SELECT id,disabled_at FROM users WHERE email=?').bind(user.email).first<any>();
 if(!person)return true;
 if(person.disabled_at)return false;
 if(await db.prepare("SELECT 1 FROM auth_identities WHERE user_id=? AND provider='clerk'").bind(person.id).first())return false;
 const now=new Date().toISOString();
 await db.batch([db.prepare("INSERT INTO auth_identities(id,user_id,provider,subject,created_at) SELECT ?,?,'clerk',?,? WHERE NOT EXISTS(SELECT 1 FROM auth_identities WHERE provider='clerk' AND subject=?)").bind('aid_'+crypto.randomUUID(),person.id,subject,now,subject),db.prepare('UPDATE users SET last_login_at=? WHERE id=?').bind(now,person.id)]);
 return true;
}
