import type {Env,User} from './types';
import {DEFAULT_ORG} from './org';
import {inviteClerk} from './clerk-invite';
const fail=(error:string,status=400)=>Response.json({error},{status});
const statuses=['trial','active','suspended'],subStatus:Record<string,string>={trial:'trialing',active:'active',suspended:'paused'};
const emailOk=(e:string)=>/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
/** Plataforma (nivel 1): el administrador configurado (ADMIN_EMAIL) o quien esté en platform_members. */
export async function isPlatform(env:Env,email:string){
 email=email.toLowerCase();if(email===env.ADMIN_EMAIL?.trim().toLowerCase())return true;
 return !!await env.DB!.prepare('SELECT 1 FROM platform_members pm JOIN users u ON u.id=pm.user_id WHERE u.email=?').bind(email).first();
}
const slugOf=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'agencia';
export async function platformApi(request:Request,env:Env,user:User):Promise<Response>{
 const db=env.DB!;if(!await isPlatform(env,user.email))return fail('Solo la plataforma puede gestionar agencias.',403);
 if(request.method==='GET'){
  if(new URL(request.url).searchParams.has('check'))return Response.json({ok:true});
  const agencies=(await db.prepare(`/*sistema*/SELECT o.id,o.name,o.slug,o.status,o.created_at,s.plan_id,p.name plan_name,
   (SELECT u.email FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=o.id AND ms.role='owner' AND ms.deleted_at IS NULL ORDER BY ms.created_at LIMIT 1) owner_email,
   (SELECT u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=o.id AND ms.role='owner' AND ms.deleted_at IS NULL ORDER BY ms.created_at LIMIT 1) owner_name,
   (SELECT COUNT(*) FROM clients c WHERE c.org_id=o.id AND c.archived=0) clients,
   (SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=o.id AND ms.deleted_at IS NULL) people
   FROM organizations o LEFT JOIN subscriptions s ON s.org_id=o.id LEFT JOIN plans p ON p.id=s.plan_id WHERE o.deleted_at IS NULL ORDER BY o.created_at,o.id`).all<any>()).results??[];
  const plans=(await db.prepare('SELECT id,name FROM plans WHERE active=1 ORDER BY rowid').all<any>()).results??[];
  return Response.json({agencies,plans});
 }
 let b:any;try{b=await request.json();}catch{return fail('Datos no válidos.');}
 const now=new Date().toISOString();
 if(b?.action==='createAgency'){
  const name=String(b.name??'').trim().slice(0,80),email=String(b.owner_email??'').trim().toLowerCase(),ownerName=String(b.owner_name??'').trim().slice(0,80),plan=String(b.plan_id??'trial');
  if(name.length<2)return fail('Escribe el nombre de la agencia.');if(!emailOk(email))return fail('Escribe un correo válido para el dueño.');
  if(!await db.prepare('SELECT 1 FROM plans WHERE id=? AND active=1').bind(plan).first())return fail('Elige un plan.');
  if(await db.prepare("SELECT 1 FROM memberships ms JOIN users u ON u.id=ms.user_id JOIN organizations o ON o.id=ms.org_id WHERE u.email=? AND ms.deleted_at IS NULL AND o.deleted_at IS NULL").bind(email).first())return fail('Ese correo ya tiene acceso en otra agencia. Usa otro correo para el dueño.',409);
  let slug=slugOf(name);for(let i=2;await db.prepare('SELECT 1 FROM organizations WHERE slug=?').bind(slug).first();i++)slug=slugOf(name).slice(0,36)+'-'+i;
  const id='org_'+crypto.randomUUID().replace(/-/g,'').slice(0,16);
  await db.batch([
   db.prepare("INSERT INTO organizations(id,name,slug,status,created_at) VALUES(?,?,?,'trial',?)").bind(id,name,slug,now),
   db.prepare("INSERT INTO subscriptions(id,org_id,plan_id,status,limits_override,created_at,updated_at) VALUES(?,?,?,'trialing','{}',?,?)").bind('sub_'+id.slice(4),id,plan,now,now),
   db.prepare('INSERT INTO users(id,email,name,created_at) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)').bind('usr_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),email,ownerName,now,email),
   db.prepare("UPDATE users SET name=? WHERE email=? AND name='' AND ?<>''").bind(ownerName,email,ownerName),
   db.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) SELECT ?,?,u.id,'agency','owner',? FROM users u WHERE u.email=?").bind('mem_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),id,now,email)]);
  return Response.json({ok:true,id,invite:await inviteClerk(env,email)});
 }
 if(b?.action==='updateAgency'){
  const org=await db.prepare('SELECT id,status FROM organizations WHERE id=? AND deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!org)return fail('Agencia no encontrada.',404);
  const status=b.status===undefined?org.status:String(b.status);if(!statuses.includes(status))return fail('Estado no válido.');
  if(org.id===DEFAULT_ORG&&status!=='active')return fail('La agencia de Blau no se puede suspender ni pasar a prueba.');
  const ops=[db.prepare('UPDATE organizations SET status=? WHERE id=?').bind(status,org.id),db.prepare('UPDATE subscriptions SET status=?,updated_at=? WHERE org_id=?').bind(subStatus[status],now,org.id)];
  if(b.plan_id!==undefined){if(!await db.prepare('SELECT 1 FROM plans WHERE id=? AND active=1').bind(String(b.plan_id)).first())return fail('Elige un plan.');ops.push(db.prepare('UPDATE subscriptions SET plan_id=?,updated_at=? WHERE org_id=?').bind(String(b.plan_id),now,org.id));}
  await db.batch(ops);return Response.json({ok:true});
 }
 return fail('Acción no válida.');
}
