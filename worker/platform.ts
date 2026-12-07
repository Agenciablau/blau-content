import type {Env,User} from './types';
import {DEFAULT_ORG} from './org';
import {inviteClerk} from './clerk-invite';
import {platformStats} from './platform-stats';
const fail=(error:string,status=400)=>Response.json({error},{status});
const statuses=['trial','active','suspended'],subStatus:Record<string,string>={trial:'trialing',active:'active',suspended:'paused'};
const emailOk=(e:string)=>/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
/** Plataforma (nivel 1): el administrador configurado (ADMIN_EMAIL) o quien esté en platform_members. */
export async function isPlatform(env:Env,email:string){
 email=email.toLowerCase();if(email===env.ADMIN_EMAIL?.trim().toLowerCase())return true;
 return !!await env.DB!.prepare('SELECT 1 FROM platform_members pm JOIN users u ON u.id=pm.user_id WHERE u.email=?').bind(email).first();
}
const FOUNDER_QUOTA=10,parseJson=(s:any)=>{try{const v=JSON.parse(s||'{}');return v&&typeof v==='object'?v:{};}catch{return {};}};
const atLimit=(a:any)=>(a.limits.brands!=null&&a.clients>=a.limits.brands+a.extra_brands)||(a.limits.team!=null&&a.people>=a.limits.team);
const slugOf=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'agencia';
export async function platformApi(request:Request,env:Env,user:User):Promise<Response>{
 const db=env.DB!;if(!await isPlatform(env,user.email))return fail('Solo la plataforma puede gestionar agencias.',403);
 if(request.method==='GET'){
  if(new URL(request.url).searchParams.has('check'))return Response.json({ok:true});
  if(new URL(request.url).searchParams.has('stats'))return Response.json(await platformStats(env,Number(new URL(request.url).searchParams.get('days'))||30));
  const plans=((await db.prepare('SELECT id,name,limits FROM plans WHERE active=1 ORDER BY rowid').all<any>()).results??[]).map(p=>({id:p.id,name:p.name,limits:parseJson(p.limits)}));
  const byPlan=new Map(plans.map(p=>[p.id,p]));
  const agencies=((await db.prepare(`/*sistema*/SELECT o.id,o.name,o.slug,o.status,o.created_at,s.plan_id,p.name plan_name,s.status sub_status,s.founder,s.extra_brands,s.trial_ends_at,s.note,s.limits_override,
   (SELECT u.email FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=o.id AND ms.role='owner' AND ms.deleted_at IS NULL ORDER BY ms.created_at LIMIT 1) owner_email,
   (SELECT u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=o.id AND ms.role='owner' AND ms.deleted_at IS NULL ORDER BY ms.created_at LIMIT 1) owner_name,
   (SELECT COUNT(*) FROM clients c WHERE c.org_id=o.id AND c.archived=0) clients,
   (SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=o.id AND ms.deleted_at IS NULL) people,
   (SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=o.id AND ms.deleted_at IS NULL AND ms.role='collaborator') collaborators,
   (SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=o.id AND ms.deleted_at IS NULL AND ms.role IN ('owner','admin','team')) team,
   (SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=o.id AND ms.deleted_at IS NULL AND ms.role NOT IN ('owner','admin','team','collaborator')) client_users,
   (SELECT COUNT(*) FROM posts x WHERE x.org_id=o.id) posts,
   (SELECT MAX(substr(x.date,1,10)) FROM posts x WHERE x.org_id=o.id) last_post,
   (SELECT GROUP_CONCAT(oi.kind) FROM org_integrations oi WHERE oi.org_id=o.id AND oi.status='active') integrations
   FROM organizations o LEFT JOIN subscriptions s ON s.org_id=o.id LEFT JOIN plans p ON p.id=s.plan_id WHERE o.deleted_at IS NULL ORDER BY o.created_at,o.id`).all<any>()).results??[]).map(a=>{
   const plan=byPlan.get(a.plan_id),limits={...plan?.limits,...parseJson(a.limits_override)},price=limits.price??{},internal=a.id===DEFAULT_ORG;
   const monthly=internal||a.sub_status!=='active'||!price.list?0:(a.founder?price.founder:price.list)+a.extra_brands*(price.extra_brand??0);
   const {limits_override,...rest}=a;return {...rest,founder:!!a.founder,internal,limits,monthly};});
  const people=((await db.prepare("/*sistema*/SELECT ms.org_id,u.email,u.name,CASE WHEN ms.role IN ('client_approver','client_viewer') THEN 'client' ELSE ms.role END role,(SELECT cl.name FROM clients cl WHERE cl.id=ms.client_id AND cl.org_id=ms.org_id) brand FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.deleted_at IS NULL ORDER BY ms.created_at").all<any>()).results??[]);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'}).format(new Date()),shiftDay=(n:number)=>{const t=new Date(today+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);},from30=shiftDay(-29),LIVE=['Aprobado','Planificado','Publicado'],IN=LIVE.map(()=>'?').join(',');
  const brandStats=((await db.prepare(`/*sistema*/SELECT cl.id,cl.org_id,cl.name,(SELECT COUNT(*) FROM memberships ms WHERE ms.org_id=cl.org_id AND ms.role='collaborator' AND ms.deleted_at IS NULL AND (ms.client_id=cl.id OR ms.id IN (SELECT mc.membership_id FROM membership_clients mc WHERE mc.client_id=cl.id))) collaborators,(SELECT COUNT(*) FROM posts p WHERE p.org_id=cl.org_id AND p.client_id=cl.id AND substr(p.date,1,10)>=?) posts,(SELECT MAX(substr(p.date,1,10)) FROM posts p WHERE p.org_id=cl.org_id AND p.client_id=cl.id) last_post FROM clients cl WHERE cl.archived=0 ORDER BY cl.name`).bind(from30).all<any>()).results??[]);
  const daily=((await db.prepare(`/*sistema*/SELECT p.org_id,substr(p.date,1,10) d,p.format,COUNT(*) n FROM posts p WHERE substr(p.date,1,10) BETWEEN ? AND ? AND p.status IN (${IN}) AND p.format IN ('Reel','Historia') GROUP BY p.org_id,d,p.format`).bind(from30,today,...LIVE).all<any>()).results??[]);
  for(const a of agencies as any[]){a.series=Array.from({length:30},(_,i)=>{const d=shiftDay(i-29),f=(fmt:string)=>daily.find(x=>x.org_id===a.id&&x.d===d&&x.format===fmt)?.n??0;return {d,reel:f('Reel'),story:f('Historia')};});}
  for(const a of agencies as any[]){a.members=people.filter(x=>x.org_id===a.id).map(({org_id,...m})=>m);a.brands=brandStats.filter(x=>x.org_id===a.id).map(({org_id,...m})=>m);}
  const paying=agencies.filter(a=>a.monthly>0);
  const summary={mrr:paying.reduce((n,a)=>n+a.monthly,0),paying:paying.length,trial:agencies.filter(a=>a.sub_status==='trialing').length,founders:agencies.filter(a=>a.founder).length,founder_quota:FOUNDER_QUOTA,attention:agencies.filter(a=>a.sub_status==='past_due'||atLimit(a)).length};
  return Response.json({agencies,plans,summary});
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
   db.prepare("INSERT INTO subscriptions(id,org_id,plan_id,status,limits_override,trial_ends_at,created_at,updated_at) VALUES(?,?,?,'trialing','{}',?,?,?)").bind('sub_'+id.slice(4),id,plan,new Date(Date.now()+14*864e5).toISOString(),now,now),
   db.prepare('INSERT INTO users(id,email,name,created_at) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)').bind('usr_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),email,ownerName,now,email),
   db.prepare("UPDATE users SET name=? WHERE email=? AND name='' AND ?<>''").bind(ownerName,email,ownerName),
   db.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) SELECT ?,?,u.id,'agency','owner',? FROM users u WHERE u.email=?").bind('mem_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),id,now,email)]);
  return Response.json({ok:true,id,invite:await inviteClerk(env,email)});
 }
 if(b?.action==='updateAgency'){
  const org=await db.prepare('SELECT id,status FROM organizations WHERE id=? AND deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!org)return fail('Agencia no encontrada.',404);
  const status=b.status===undefined?org.status:String(b.status),name=b.name===undefined?null:String(b.name).trim().slice(0,80);if(name!==null&&name.length<2)return fail('Escribe el nombre de la agencia.');if(!statuses.includes(status))return fail('Estado no válido.');
  if(org.id===DEFAULT_ORG&&status!=='active')return fail('La agencia de Blau no se puede suspender ni pasar a prueba.');
  const ops=[db.prepare('UPDATE organizations SET status=?,name=COALESCE(?,name) WHERE id=?').bind(status,name,org.id)];
  if(b.status!==undefined)ops.push(db.prepare('UPDATE subscriptions SET status=?,updated_at=? WHERE org_id=?').bind(subStatus[status],now,org.id));
  if(b.plan_id!==undefined){if(!await db.prepare('SELECT 1 FROM plans WHERE id=? AND active=1').bind(String(b.plan_id)).first())return fail('Elige un plan.');ops.push(db.prepare('UPDATE subscriptions SET plan_id=?,updated_at=? WHERE org_id=?').bind(String(b.plan_id),now,org.id));}
  await db.batch(ops);return Response.json({ok:true});
 }

 if(b?.action==='updateOwner'){
  const org=await db.prepare('SELECT id FROM organizations WHERE id=? AND deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!org)return fail('Agencia no encontrada.',404);
  const email=String(b.owner_email??'').trim().toLowerCase(),name=String(b.owner_name??'').trim().slice(0,80);if(!emailOk(email))return fail('Escribe un correo válido para el dueño.');
  const cur=await db.prepare("SELECT ms.id,ms.user_id,u.email FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.role='owner' AND ms.deleted_at IS NULL ORDER BY ms.created_at LIMIT 1").bind(org.id).first<any>();
  if(cur?.email===email){await db.prepare('UPDATE users SET name=? WHERE id=?').bind(name,cur.user_id).run();return Response.json({ok:true});}
  if(org.id===DEFAULT_ORG)return fail('El dueño de la agencia de Blau no se cambia desde aquí.');
  if(await db.prepare("SELECT 1 FROM memberships ms JOIN users u ON u.id=ms.user_id JOIN organizations o ON o.id=ms.org_id WHERE u.email=? AND ms.deleted_at IS NULL AND o.deleted_at IS NULL AND ms.org_id<>?").bind(email,org.id).first())return fail('Ese correo ya tiene acceso en otra agencia.',409);
  const uid='usr_'+crypto.randomUUID().replace(/-/g,'').slice(0,16);
  await db.batch([
   db.prepare('INSERT INTO users(id,email,name,created_at) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)').bind(uid,email,name,now,email),
   db.prepare("UPDATE users SET name=? WHERE email=? AND ?<>''").bind(name,email,name),
   ...(cur?[db.prepare("UPDATE memberships SET role='team',client_id=NULL,permissions='' WHERE id=?").bind(cur.id)]:[]),
   db.prepare("DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=?)").bind(org.id,email),
   db.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) SELECT ?,?,u.id,'agency','owner',? FROM users u WHERE u.email=? ON CONFLICT(org_id,user_id) DO UPDATE SET scope='agency',role='owner',client_id=NULL,permissions='',status='active',deleted_at=NULL").bind('mem_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),org.id,now,email)]);
  return Response.json({ok:true,invite:await inviteClerk(env,email)});
 }
 if(b?.action==='addCollaborator'){
  const org=await db.prepare('SELECT id FROM organizations WHERE id=? AND deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!org)return fail('Agencia no encontrada.',404);
  const email=String(b.email??'').trim().toLowerCase(),name=String(b.name??'').trim().slice(0,80),cid=String(b.client_id??'');if(!emailOk(email))return fail('Escribe un correo válido.');
  if(!await db.prepare('SELECT 1 FROM clients WHERE id=? AND org_id=? AND archived=0').bind(cid,org.id).first())return fail('Elige una marca de la agencia: un colaborador necesita al menos una.');
  if(await db.prepare("SELECT 1 FROM memberships ms JOIN users u ON u.id=ms.user_id JOIN organizations o ON o.id=ms.org_id WHERE u.email=? AND ms.deleted_at IS NULL AND o.deleted_at IS NULL").bind(email).first())return fail('Ese correo ya tiene acceso a una agencia.',409);
  await db.batch([
   db.prepare('INSERT INTO users(id,email,name,created_at) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)').bind('usr_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),email,name,now,email),
   db.prepare("UPDATE users SET name=? WHERE email=? AND name='' AND ?<>''").bind(name,email,name),
   db.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at) SELECT ?,?,u.id,'agency','collaborator',?,'',? FROM users u WHERE u.email=? ON CONFLICT(org_id,user_id) DO UPDATE SET scope='agency',role='collaborator',client_id=excluded.client_id,permissions='',status='active',deleted_at=NULL").bind('mem_'+crypto.randomUUID().replace(/-/g,'').slice(0,16),org.id,cid,now,email),
   db.prepare("DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=?)").bind(org.id,email)]);
  return Response.json({ok:true,invite:await inviteClerk(env,email)});
 }
 if(b?.action==='removeMember'){
  const org=await db.prepare('SELECT id FROM organizations WHERE id=? AND deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!org)return fail('Agencia no encontrada.',404);
  const email=String(b.email??'').trim().toLowerCase(),ms=await db.prepare("SELECT ms.id,ms.role FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=? AND ms.deleted_at IS NULL").bind(org.id,email).first<any>();
  if(!ms)return fail('Esa persona no tiene acceso en esta agencia.',404);if(['owner','admin'].includes(ms.role))return fail('Para quitar al dueño, cambia antes el dueño de la agencia.',409);
  await db.batch([db.prepare('DELETE FROM membership_clients WHERE membership_id=?').bind(ms.id),db.prepare("UPDATE memberships SET status='removed',deleted_at=? WHERE id=?").bind(now,ms.id)]);return Response.json({ok:true});
 }
 if(b?.action==='updateSubscription'){
  const sub=await db.prepare('SELECT s.org_id,s.founder,s.extra_brands,s.status,s.trial_ends_at FROM subscriptions s JOIN organizations o ON o.id=s.org_id WHERE s.org_id=? AND o.deleted_at IS NULL').bind(String(b.id??'')).first<any>();if(!sub)return fail('Agencia no encontrada.',404);
  const sets:string[]=[],args:any[]=[];
  if(b.founder!==undefined){const f=b.founder?1:0;if(f&&!sub.founder){const used=(await db.prepare('SELECT COUNT(*) n FROM subscriptions WHERE founder=1').first<any>()).n;if(used>=FOUNDER_QUOTA)return fail('El cupo de fundadores está completo.',409);}sets.push('founder=?');args.push(f);}
  if(b.extra_brands!==undefined){const n=Number(b.extra_brands);if(!Number.isInteger(n)||n<0||n>50)return fail('Las marcas extra deben estar entre 0 y 50.');sets.push('extra_brands=?');args.push(n);}
  if(b.note!==undefined){sets.push('note=?');args.push(String(b.note).slice(0,500));}
  if(b.extend_trial_days!==undefined){const d=Number(b.extend_trial_days);if(!Number.isInteger(d)||d<1||d>60)return fail('Elige entre 1 y 60 días.');if(sub.status!=='trialing')return fail('Solo se puede ampliar la prueba de una agencia en prueba.',409);sets.push('trial_ends_at=?');args.push(new Date(Math.max(Date.now(),Date.parse(sub.trial_ends_at||'')||0)+d*864e5).toISOString());}
  if(!sets.length)return fail('No hay nada que cambiar.');
  await db.prepare(`UPDATE subscriptions SET ${sets.join(',')},updated_at=? WHERE org_id=?`).bind(...args,now,sub.org_id).run();return Response.json({ok:true});
 }
 return fail('Acción no válida.');
}
