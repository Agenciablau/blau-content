import {bufferQuery,remotePostFields} from './buffer-api';
import type {Env,User} from './types';
import {importBackup} from './import-backup';
import {DEFAULT_ORG} from './org';
import {validateMaterial,materialLinks} from '../shared/material-links';
import {normalizeClientProfile,readClientProfile} from '../shared/client-profile';
import {lockedBufferStates,bufferState,sendsToBuffer} from '../shared/buffer-scheduling';
import {sendWelcome} from './email-welcome';
import {inviteClerk} from './clerk-invite';
import {loadProjects,projectAction,projectActions} from './projects';
import {loadNotes,loadNoteViews,noteAction,noteActions} from './project-notes';
import {loadWeek,weekAction,weekActions,weekSince} from './week';
import {readPermissions,normalizePermissions} from '../shared/collaborator-access';
import {loadLabs,labsAction,labsActions} from './labs';
import {normalizeSelection,normalizeMaterial,readSelection} from '../shared/labs';
export function createWorkspaceApi(env:Env,user:User){
const statuses=['Idea','Idea aprobada','Borrador','En revisión','Cambios solicitados','Aprobado','Planificado','Publicado'];
const channels=['Instagram','LinkedIn','Email','Blog / web','TikTok','Facebook'];
const formats=['Reel','Carrusel','Historia','Imagen','Newsletter','Campaña de email','Artículo','Vídeo'];
const allowedFormats:Record<string,string[]>={Instagram:['Reel','Carrusel','Historia','Imagen'],Facebook:['Reel','Carrusel','Historia','Imagen','Vídeo'],LinkedIn:['Carrusel','Imagen','Vídeo','Artículo'],TikTok:['Vídeo','Imagen'],Email:['Newsletter','Campaña de email'],'Blog / web':['Artículo']};
const fail=(error:string,status=400)=>Response.json({error},{status});
/** El cliente no ve Idea, Idea aprobada ni Borrador, salvo las ideas de una campaña que no esté en borrador: esas le llegan solas. */
const liveCampaign="EXISTS(SELECT 1 FROM campaigns k WHERE k.id=posts.campaign_id AND k.status<>'draft' AND k.org_id=posts.org_id)";
const clientVisible=`(status NOT IN ('Idea','Idea aprobada','Borrador') OR (status IN ('Idea','Idea aprobada') AND campaign_id<>'' AND ${liveCampaign}))`;
const clientHides=async(db:D1Database,p:any,org:string)=>['Idea','Idea aprobada','Borrador'].includes(p.status)&&!(['Idea','Idea aprobada'].includes(p.status)&&!!p.campaign_id&&!!await db.prepare("SELECT id FROM campaigns WHERE id=? AND status<>'draft' AND org_id=?").bind(p.campaign_id,org).first());
/** Rol de la app según la membresía: owner/team/collaborator igual; client_* = cliente; 'admin' aún no tiene permisos propios (como un 'owner' antiguo que no es el propietario del espacio). */
const roleOf=(r:string)=>r==='owner'||r==='team'||r==='collaborator'?r:r==='client_approver'||r==='client_viewer'?'client':'none';
async function context(){
 const db=env.DB!; const email=user.email.toLowerCase();
 // La agencia de cada persona sale de sus membresías activas (la de Blau si está en varias; si no, la más antigua).
 let ms:any=await db.prepare("SELECT ms.id,ms.org_id,ms.role,ms.client_id,ms.permissions FROM memberships ms JOIN users u ON u.id=ms.user_id JOIN organizations o ON o.id=ms.org_id WHERE u.email=? AND ms.status='active' AND ms.deleted_at IS NULL AND o.deleted_at IS NULL ORDER BY (ms.org_id=?) DESC,ms.created_at,ms.id LIMIT 1").bind(email,DEFAULT_ORG).first();
 const org:string=ms?.org_id??DEFAULT_ORG,legacy=org===DEFAULT_ORG;
 // Blau conserva su tabla workspace; las demás agencias toman el propietario de sus membresías.
 let w:any=legacy?await db.prepare('SELECT * FROM workspace WHERE id=1').first():null;
 if(!legacy){const o:any=await db.prepare("SELECT u.id,u.email,u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.role='owner' AND ms.status='active' AND ms.deleted_at IS NULL ORDER BY ms.created_at,ms.id LIMIT 1").bind(org).first();if(o)w={owner:o.id,email:o.email,owner_name:o.name??''};}
 let more:string[]=[];
 // Si el espejo no copió a alguien de Blau (datos que no encajan) se usa members, como hasta ahora.
 if(ms)more=ms.role==='collaborator'?(await db.prepare('SELECT client_id FROM membership_clients WHERE membership_id=? ORDER BY rowid').bind(ms.id).all<any>()).results.map((r:any)=>r.client_id):[];
 else if(w){const m:any=await db.prepare('SELECT * FROM members WHERE email=?').bind(email).first();if(m){ms={role:m.role,client_id:m.client_id,permissions:m.permissions};more=m.role==='collaborator'?(await db.prepare('SELECT client_id FROM member_clients WHERE email=? ORDER BY rowid').bind(m.email).all<any>()).results.map((r:any)=>r.client_id):[];}}
 const kind=ms?roleOf(ms.role):'none';
 return {db,user,w,org,legacy,role:legacy?((w?.owner===user.userId||w?.email===email)?'owner':kind):kind,clientId:ms?.client_id,clientIds:(ms?.client_id?[ms.client_id,...more.filter((x:string)=>x!==ms.client_id)]:[]) as string[],perms:kind==='collaborator'?readPermissions(ms.permissions) as string[]:[]};
}
/** Accesos de la agencia con la forma antigua de members/member_clients: Blau lee sus tablas y las demás agencias, sus membresías. */
async function accessRows(c:any){
 if(c.legacy)return {members:(await c.db.prepare('SELECT * FROM members ORDER BY role,email').all()).results,marks:(await c.db.prepare('SELECT email,client_id FROM member_clients ORDER BY rowid').all()).results};
 const rows=(await c.db.prepare("SELECT u.email,ms.role,ms.client_id,u.name,ms.permissions FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.deleted_at IS NULL AND ms.role<>'owner' ORDER BY ms.role,u.email").bind(c.org).all()).results;
 const marks=(await c.db.prepare("SELECT u.email,mc.client_id FROM membership_clients mc JOIN memberships ms ON ms.id=mc.membership_id JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.deleted_at IS NULL ORDER BY mc.rowid").bind(c.org).all()).results;
 return {members:rows.map((r:any)=>({...r,role:r.role==='client_approver'||r.role==='client_viewer'?'client':r.role,client_id:r.client_id??null})),marks};
}
/** Las demás agencias aún no importan copias de seguridad desde la app. */
const notYet=()=>fail('Esta acción aún no está disponible para esta agencia.',403);
const marks=(ids:string[])=>`IN (${ids.map(()=>'?').join(',')||'NULL'})`;
/** Marcas del usuario limitado que existen, y las que tienen activas redes sociales y proyectos. */
async function scopeOf(db:D1Database,ids:string[],org:string){
 const rows=ids.length?(await db.prepare(`SELECT * FROM clients WHERE org_id=? AND id ${marks(ids)}`).bind(org,...ids).all<any>()).results.sort((a:any,b:any)=>ids.indexOf(a.id)-ids.indexOf(b.id)):[];
 return {rows,social:rows.filter((r:any)=>readClientProfile(r.profile).sections.social).map((r:any)=>r.id as string),projects:rows.filter((r:any)=>readClientProfile(r.profile).sections.projects).map((r:any)=>r.id as string)};
}
async function GET(req?:Request){
 const c=await context(); if(!c)return fail('Inicia sesión para acceder.',401);
 if(!c.w&&c.user.email!==env.ADMIN_EMAIL?.trim().toLowerCase())return fail('El administrador debe configurar el espacio primero.',403);
 if(!c.w)return Response.json({needsSetup:true,user:c.user.displayName,clients:[],posts:[],comments:[],members:[],keyDates:[],role:'owner'});
 if(c.role==='none')return fail('Tu cuenta no tiene acceso a este espacio. Pide al administrador que añada tu correo.',403);
 const preview=req?new URL(req.url).searchParams.get('preview'):null;
 if(preview){
  if(c.role!=='owner')return fail('Solo el administrador puede abrir una vista previa.',403);
  if(!await c.db.prepare('SELECT id FROM clients WHERE id=? AND org_id=?').bind(preview,c.org).first())return fail('Cliente no encontrado.',404);
  c.role='client';c.clientId=preview;c.clientIds=[preview];c.perms=[];
 }
 const client=c.role==='client',notes=c.role==='collaborator'&&c.perms.includes('internal_notes'),scoped=client||c.role==='collaborator',own=scoped?await scopeOf(c.db,c.clientIds,c.org):{rows:[],social:[],projects:[]};
 if(scoped&&!own.rows.length)return fail('Tu acceso no tiene una marca asignada válida.',403);
 if(req&&new URL(req.url).searchParams.get('export')==='1'){
  if(c.role!=='owner')return fail('Solo el administrador puede exportar.',403);
  const backup:any={exported_at:new Date().toISOString(),version:1};
  const access=await accessRows(c);for(const table of ['clients','posts','comments','reviews','members','key_dates','projects','project_tasks','project_comments','project_reviews','member_clients','project_notes','project_note_views','week_plan','week_notes','week_hidden','campaigns','campaign_moments'])backup[table]=(table==='members'?{results:access.members}:table==='member_clients'?{results:access.marks}:await c.db.prepare('SELECT * FROM '+table+' WHERE org_id=?').bind(c.org).all()).results;
  backup.owner_name=c.w.owner_name??'';
  return Response.json(backup,{headers:{'Cache-Control':'no-store','Content-Disposition':'attachment; filename=blau-content-backup.json'}});
 }
 const cl=scoped?{results:own.rows}:await c.db.prepare('SELECT * FROM clients WHERE org_id=? ORDER BY name').bind(c.org).all();
 const soc=own.social,inSoc=marks(soc),bs=scoped?soc:[];
 const p=await c.db.prepare(client?`SELECT * FROM posts WHERE org_id=? AND client_id ${inSoc} AND ${clientVisible} ORDER BY date`:scoped?`SELECT * FROM posts WHERE org_id=? AND client_id ${inSoc} ORDER BY date`:"SELECT * FROM posts WHERE org_id=? ORDER BY date").bind(c.org,...bs).all();
 const scope=(client?` AND post_id IN (SELECT id FROM posts WHERE client_id ${inSoc} AND ${clientVisible})`:scoped?` AND post_id IN (SELECT id FROM posts WHERE client_id ${inSoc})`:'');
 const commentScope=scope+(scoped?(notes?'':' AND internal=0')+' AND created_at > (SELECT client_changed_at FROM posts WHERE posts.id=comments.post_id)':'');
 const reviewScope=scope+(scoped?' AND created_at > (SELECT client_changed_at FROM posts WHERE posts.id=reviews.post_id)':'');
 const co=await c.db.prepare('SELECT * FROM comments WHERE org_id=?'+commentScope+' ORDER BY created_at, rowid').bind(c.org,...bs).all();
 const history=await c.db.prepare('SELECT id,post_id,actor,role,decision,snapshot,created_at FROM reviews WHERE org_id=?'+reviewScope+' ORDER BY created_at DESC').bind(c.org,...bs).all();
 const acc=c.role==='owner'||c.role==='team'?await accessRows(c):{members:[],marks:[]};const m={results:c.role==='owner'?acc.members:c.role==='team'?acc.members.filter((x:any)=>x.role==='client'||x.role==='collaborator').map((x:any)=>({email:x.email,role:x.role,client_id:x.client_id,name:x.name,permissions:x.permissions})).sort((a:any,b:any)=>a.email<b.email?-1:1):[]};
 const extraMarks=c.role==='owner'||c.role==='team'?acc.marks:[];
 const jobs=await c.db.prepare('SELECT post_id,state,mode,error,updated_at FROM buffer_jobs WHERE org_id=?'+(client?` AND client_id ${inSoc} AND post_id IN (SELECT id FROM posts WHERE ${clientVisible})`:scoped?` AND client_id ${inSoc}`:'')).bind(c.org,...bs).all();
 const keyDates=await c.db.prepare('SELECT id,client_id,date,title,yearly FROM key_dates WHERE org_id=?'+(scoped?` AND (${soc.length?'client_id IS NULL OR ':''}client_id ${inSoc})`:'')+' ORDER BY date').bind(c.org,...bs).all();
 const projectData=await loadProjects(c.db,c.org,c.role,scoped?own.projects:null,c.perms),projectNotes=c.role==='owner'||c.role==='team'?await loadNotes(c.db,c.org):client?await loadNotes(c.db,c.org,own.projects):[],noteViews=c.role==='owner'?await loadNoteViews(c.db,c.org):[],week=c.role==='owner'?await loadWeek(c.db,c.org,weekSince(new Date().toISOString())):null,labs=scoped&&!own.social.length?{campaigns:[],campaignMoments:[]}:await loadLabs(c.db,c.org,!scoped,own.social);
 const names=new Map<string,string>((c.legacy?(await c.db.prepare("SELECT email,name FROM members WHERE name<>''").all<any>()).results:(await c.db.prepare("SELECT u.email,u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND ms.deleted_at IS NULL AND u.name<>''").bind(c.org).all<any>()).results).map((r:any)=>[r.email,r.name]));if(c.w.owner_name)names.set(c.w.email,c.w.owner_name);
 const named=(v:string)=>names.get(String(v??'').toLowerCase())||v;
 return Response.json({needsSetup:false,preview:!!preview,role:c.role,...(c.role==='collaborator'?{permissions:c.perms}:{}),user:c.user.displayName,userName:named(c.user.email)===c.user.email?'':named(c.user.email),...(c.role==='owner'?{ownerName:c.w.owner_name??''}:{}),clients:cl.results.map((record:any)=>{if(c.role==='owner')return record;const profile=JSON.parse(record.profile||'{}');delete profile.drive_folder_url;if(scoped)delete profile.links;return {...record,profile:JSON.stringify(profile)};}),posts:p.results.map((post:any)=>({...post,...(client?{material:'',create_date:''}:{}),buffer:jobs.results.find((job:any)=>job.post_id===post.id)??null})), comments:co.results.map((x:any)=>({...x,author:named(x.author),mine:!preview&&String(x.author).toLowerCase()===c.user.email.toLowerCase()})),members:m.results.map((x:any)=>x.role==='collaborator'?{...x,client_ids:[x.client_id,...extraMarks.filter((e:any)=>e.email===x.email&&e.client_id!==x.client_id).map((e:any)=>e.client_id)]}:x),reviews:history.results.map((x:any)=>({...x,actor:named(x.actor)})),keyDates:keyDates.results,...projectData,projectComments:projectData.projectComments.map((x:any)=>({...x,author:named(x.author),mine:!preview&&String(x.author).toLowerCase()===c.user.email.toLowerCase()})),projectReviews:projectData.projectReviews.map((x:any)=>({...x,actor:named(x.actor)})),...(c.role==='owner'||c.role==='team'||client?{projectNotes:projectNotes.map((x:any)=>({...x,author:named(x.author)}))}:{}),...(week?week:{}),...labs,...(c.role==='owner'?{projectNoteViews:noteViews.map((x:any)=>({...x,name:named(x.email)}))}:{})},{headers:{'Cache-Control':'no-store'}});
}
function str(x:any,max=5000){return typeof x==='string'?x.trim().slice(0,max):'';}
async function POST(req:Request){
 const c=await context();if(!c)return fail('Inicia sesión para acceder.',401);
 const preview=new URL(req.url).searchParams.get('preview');
 if(preview){
  if(c.role!=='owner')return fail('Solo el administrador puede utilizar la vista de cliente.',403);
  if(!await c.db.prepare('SELECT id FROM clients WHERE id=? AND org_id=?').bind(preview,c.org).first())return fail('Cliente no encontrado.',404);
  c.role='client';c.clientId=preview;c.clientIds=[preview];c.perms=[];
 }
 const origin=req.headers.get('origin'); if(origin&&origin!==new URL(req.url).origin)return fail('Origen no permitido.',403);
 let b:any;try{b=await req.json();}catch{return fail('Datos no válidos.');}
 if(!b||typeof b!=='object')return fail('Datos no válidos.');
 const extra:any={};
 if(preview&&!['review','comment','resolveComments','taskComment','taskReview','taskSent','selectionAnswer','ideaApprove'].includes(b.action))return fail('Desde la vista de cliente solo puedes comentar, revisar o marcar tareas como enviadas.',403);
 if(b.action==='init'){
  if(c.user.email!==env.ADMIN_EMAIL?.trim().toLowerCase())return fail('Solo el administrador configurado puede crear el espacio.',403);
  if(c.w)return fail('El espacio ya está configurado.',409);
  await c.db.prepare('INSERT OR IGNORE INTO workspace(id,owner,email) VALUES(1,?,?)').bind(c.user.userId,c.user.email.toLowerCase()).run();
  const w:any=await c.db.prepare('SELECT owner FROM workspace WHERE id=1').first();
  if(w.owner!==c.user.userId)return fail('El espacio pertenece a otra cuenta.',403);
  return Response.json({ok:true});
 }
 if(!c.w||c.role==='none')return fail('No tienes permiso para esta acción.',403);
 const staff=c.role==='owner'||c.role==='team',collaborator=c.role==='collaborator',can=(k:string)=>staff||collaborator&&c.perms.includes(k);
 const own=staff?null:await scopeOf(c.db,c.clientIds,c.org),soc=own?.social??[];
 if(collaborator&&!own?.rows.length)return fail('Tu acceso no tiene una marca asignada válida.',403);
 if(noteActions.includes(b.action))return noteAction(env,{db:c.db,org:c.org,role:c.role,preview:!!preview,clientIds:own?.projects??[],user:c.user},b);
 if(weekActions.includes(b.action)){const r=await weekAction({db:c.db,org:c.org,role:c.role,preview:!!preview},b);return r??Response.json({ok:true});}
 if(projectActions.includes(b.action)){const r=await projectAction({db:c.db,org:c.org,role:c.role,clientIds:own?.projects??[],perms:c.perms,user:c.user,preview:!!preview},b);return r??Response.json({ok:true});}
 if(labsActions.includes(b.action)){if(own&&!soc.length)return fail('Tu acceso no incluye redes sociales.',403);if(collaborator)return fail('Labs es de solo lectura para colaboradores.',403);return (await labsAction({db:c.db,org:c.org,role:c.role,staff,preview:!!preview,social:soc,user:c.user},b))??Response.json({ok:true});}
 if(['post','review','comment','delete','editComment','resolveComments'].includes(b.action)&&own&&!soc.length)return fail('Tu acceso no incluye redes sociales.',403);
 if(b.action==='resolveComments'){
  const post=await c.db.prepare('SELECT id,client_id,status,campaign_id,client_changed_at FROM posts WHERE id=? AND org_id=?').bind(str(b.id,100),c.org).first<any>();
  if(!post||!staff&&(!soc.includes(post.client_id)||c.role==='client'&&await clientHides(c.db,post,c.org)))return fail('Publicación no encontrada.',404);
  await c.db.prepare(`UPDATE comments SET resolved=1 WHERE post_id=? AND org_id=? AND internal=0 AND resolved=0${staff?'':' AND created_at>?'}`).bind(post.id,c.org,...(staff?[]:[post.client_changed_at??''])).run();
  return Response.json({ok:true});
 }
 if(b.action==='editComment'){
  const body=str(b.body);if(!body)return fail('Escribe un comentario.');
  const cm=await c.db.prepare('SELECT comments.id,comments.author,comments.internal,comments.created_at,posts.client_id,posts.client_changed_at,posts.status,posts.campaign_id FROM comments JOIN posts ON posts.id=comments.post_id WHERE comments.id=? AND comments.org_id=?').bind(str(b.id,100),c.org).first<any>();
  if(!cm||!staff&&(!soc.includes(cm.client_id)||cm.internal&&!can('internal_notes')||!(cm.created_at>(cm.client_changed_at??''))||c.role==='client'&&await clientHides(c.db,cm,c.org)))return fail('Comentario no encontrado.',404);
  if(String(cm.author).toLowerCase()!==c.user.email.toLowerCase())return fail('Solo puedes editar tus propios comentarios.',403);
  await c.db.prepare('UPDATE comments SET body=?,edited_at=? WHERE id=? AND org_id=?').bind(body,new Date().toISOString(),cm.id,c.org).run();
  return Response.json({ok:true});
 }
 if(b.action==='import'){
  if(c.role!=='owner')return fail('Solo el administrador puede importar.',403);
  if(!c.legacy)return notYet();
  try{await importBackup(c.db,c.org,b.backup,c.user);}catch(e){return fail(e instanceof Error?e.message:'No se pudo importar.');}
 }else if(b.action==='deleteClient'){
  if(c.role!=='owner')return fail('Solo el administrador puede eliminar clientes.',403);
  const id=str(b.id),current=await c.db.prepare('SELECT id,name FROM clients WHERE id=? AND org_id=?').bind(id,c.org).first<{id:string;name:string}>();
  if(!current)return fail('Cliente no encontrado.',404);
  if(typeof b.confirmName!=='string'||b.confirmName!==current.name)return fail('Escribe el nombre exacto del cliente para autorizar la eliminación.');
  if(await c.db.prepare("SELECT post_id FROM buffer_jobs WHERE org_id=? AND client_id=? AND state NOT IN ('sent','error','cancelled') LIMIT 1").bind(c.org,id).first())return fail('Hay envíos activos o sin confirmar en Buffer. Cancélalos o actualiza su estado antes de eliminar el cliente.',409);
  // Every deletion checks the current name inside the same atomic batch, protecting against a concurrent rename.
  const cleanupRows=await c.db.prepare('SELECT assets FROM buffer_jobs WHERE org_id=? AND client_id=?').bind(c.org,id).all<{assets:string}>();
  const cleanupKeys=cleanupRows.results.flatMap(row=>JSON.parse(row.assets).map((asset:any)=>asset.key));const cleanupId=crypto.randomUUID();
  const guard="EXISTS (SELECT 1 FROM clients WHERE id=? AND name=? AND org_id=? AND NOT EXISTS (SELECT 1 FROM buffer_jobs WHERE client_id=clients.id AND state NOT IN ('sent','error','cancelled')))",g=[id,current.name,c.org];
  const results=await c.db.batch([
   c.db.prepare(`INSERT INTO media_cleanup(id,org_id,object_keys,created_at) SELECT ?,?,?,? WHERE ${guard}`).bind(cleanupId,c.org,JSON.stringify(cleanupKeys),new Date().toISOString(),...g),
   c.db.prepare(`DELETE FROM reviews WHERE org_id=? AND post_id IN (SELECT id FROM posts WHERE client_id=?) AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM comments WHERE org_id=? AND post_id IN (SELECT id FROM posts WHERE client_id=?) AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM buffer_jobs WHERE org_id=? AND client_id=? AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM posts WHERE org_id=? AND client_id=? AND ${guard}`).bind(c.org,id,...g),
   ...(c.legacy?[
     c.db.prepare(`UPDATE members SET client_id=(SELECT mc.client_id FROM member_clients mc WHERE mc.email=members.email AND mc.client_id<>? ORDER BY mc.rowid LIMIT 1) WHERE client_id=? AND role='collaborator' AND EXISTS (SELECT 1 FROM member_clients mc WHERE mc.email=members.email AND mc.client_id<>?) AND ${guard}`).bind(id,id,id,...g),
     c.db.prepare(`DELETE FROM member_clients WHERE (client_id=? OR client_id=(SELECT m.client_id FROM members m WHERE m.email=member_clients.email)) AND ${guard}`).bind(id,...g),
     c.db.prepare(`DELETE FROM members WHERE client_id=? AND ${guard}`).bind(id,...g)]:[]),
   ...(c.legacy?[]:[
    c.db.prepare(`UPDATE memberships SET client_id=(SELECT mc.client_id FROM membership_clients mc WHERE mc.membership_id=memberships.id AND mc.client_id<>? ORDER BY mc.rowid LIMIT 1) WHERE org_id=? AND client_id=? AND role='collaborator' AND EXISTS (SELECT 1 FROM membership_clients mc WHERE mc.membership_id=memberships.id AND mc.client_id<>?) AND ${guard}`).bind(id,c.org,id,id,...g),
    c.db.prepare(`DELETE FROM membership_clients WHERE (client_id=? OR client_id=(SELECT ms.client_id FROM memberships ms WHERE ms.id=membership_clients.membership_id)) AND membership_id IN (SELECT id FROM memberships WHERE org_id=?) AND ${guard}`).bind(id,c.org,...g),
    c.db.prepare(`UPDATE memberships SET status='removed',deleted_at=? WHERE org_id=? AND client_id=? AND deleted_at IS NULL AND ${guard}`).bind(new Date().toISOString(),c.org,id,...g)]),
   c.db.prepare(`DELETE FROM buffer_bindings WHERE org_id=? AND client_id=? AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM key_dates WHERE org_id=? AND client_id=? AND ${guard}`).bind(c.org,id,...g),
   ...['project_reviews','project_comments'].map(t=>c.db.prepare(`DELETE FROM ${t} WHERE org_id=? AND task_id IN (SELECT id FROM project_tasks WHERE project_id IN (SELECT id FROM projects WHERE client_id=?)) AND ${guard}`).bind(c.org,id,...g)),
   c.db.prepare(`DELETE FROM project_note_views WHERE org_id=? AND note_id IN (SELECT id FROM project_notes WHERE project_id IN (SELECT id FROM projects WHERE client_id=?)) AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM project_notes WHERE org_id=? AND project_id IN (SELECT id FROM projects WHERE client_id=?) AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM project_tasks WHERE org_id=? AND project_id IN (SELECT id FROM projects WHERE client_id=?) AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM projects WHERE org_id=? AND client_id=? AND ${guard}`).bind(c.org,id,...g),
   c.db.prepare(`DELETE FROM clients WHERE org_id=? AND id=? AND name=? AND ${guard}`).bind(c.org,id,current.name,...g)
  ]);
  if(!results[results.length-1].meta.changes)return fail('El cliente ha cambiado o tiene un envío nuevo. Vuelve a abrir su ficha antes de eliminarlo.',409);
  try{if(cleanupKeys.length){if(!env.MEDIA)throw Error('R2 no disponible');await env.MEDIA.delete(cleanupKeys);}await c.db.prepare('DELETE FROM media_cleanup WHERE id=? AND org_id=?').bind(cleanupId,c.org).run();}catch{/* Keep the cleanup queue for the administrator; the database deletion succeeded. */}
 }else if(b.action==='client'){
  if(!staff)return fail('Solo el equipo puede gestionar clientes.',403);
  const name=str(b.name,100),color=str(b.color,7);if(!name||!/^#[0-9a-f]{6}$/i.test(color))return fail('Introduce nombre y color válidos.');
  let profile:string;try{const current=b.id?await c.db.prepare('SELECT profile FROM clients WHERE id=? AND org_id=?').bind(str(b.id),c.org).first<{profile:string}>():null;if(b.id&&!current)return fail('Cliente no encontrado.',404);const nextProfile=normalizeClientProfile(b.profile===undefined?current?.profile:b.profile);if(c.role!=='owner')nextProfile.drive_folder_url=normalizeClientProfile(current?.profile).drive_folder_url;profile=JSON.stringify(nextProfile);if(c.role!=='owner'&&normalizeClientProfile(profile).auto_approve!==normalizeClientProfile(current?.profile).auto_approve)return fail('Solo el administrador puede cambiar la aprobación automática.',403);if(c.role!=='owner'&&JSON.stringify(normalizeClientProfile(profile).monthly_goals)!==JSON.stringify(normalizeClientProfile(current?.profile).monthly_goals))return fail('Solo el administrador puede cambiar el compromiso mensual.',403);if(c.role!=='owner'&&JSON.stringify(normalizeClientProfile(profile).sections)!==JSON.stringify(readClientProfile(current?.profile).sections))return fail('Solo el administrador puede cambiar las secciones que ve el cliente.',403);}catch(e){return fail(e instanceof Error?e.message:'Datos del cliente no válidos.');}
  if(b.id){await c.db.prepare('UPDATE clients SET name=?,color=?,notes=?,archived=?,profile=? WHERE id=? AND org_id=?').bind(name,color,str(b.notes),b.archived?1:0,profile,str(b.id),c.org).run();}
  else await c.db.prepare('INSERT INTO clients(id,org_id,name,color,notes,profile) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),c.org,name,color,str(b.notes),profile).run();
 }else if(b.action==='member'){
  if(c.role!=='owner')return fail('Solo el administrador puede gestionar accesos.',403);
  const email=str(b.email,254).toLowerCase(),role=b.role;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['team','client','collaborator'].includes(role))return fail('Revisa el correo y el rol.');
  const ids=role==='collaborator'&&Array.isArray(b.client_ids)?[...new Set<string>(b.client_ids.map((x:any)=>str(x,100)).filter(Boolean))]:[str(b.client_id,100)].filter(Boolean),cid=ids[0]??'';
  if(['client','collaborator'].includes(role)&&(!ids.length||ids.length>100||(await c.db.prepare(`SELECT COUNT(*) AS n FROM clients WHERE org_id=? AND id ${marks(ids)}`).bind(c.org,...ids).first<any>())?.n!==ids.length))return fail(role==='collaborator'?'Selecciona al menos un cliente.':'Selecciona un cliente.');
  let drive:string|undefined;if(['client','collaborator'].includes(role)&&Object.hasOwn(b,'drive_folder_url')){try{drive=normalizeClientProfile({drive_folder_url:b.drive_folder_url}).drive_folder_url;}catch(e){return fail(e instanceof Error?e.message:'Enlace de Drive no válido.');}}
  let perms='';if(role==='collaborator'&&b.permissions!==undefined){try{perms=normalizePermissions(b.permissions);}catch(e){return fail(e instanceof Error?e.message:'Permisos no válidos.');}}else if(role==='collaborator')perms=(await (c.legacy?c.db.prepare("SELECT permissions FROM members WHERE email=? AND role='collaborator'").bind(email):c.db.prepare("SELECT ms.permissions FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=? AND ms.role='collaborator' AND ms.deleted_at IS NULL").bind(c.org,email)).first<any>())?.permissions??'';
  let operations:any[],isNew:boolean;
  if(c.legacy){
   operations=[c.db.prepare('INSERT INTO members(email,role,client_id,name,permissions) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET role=excluded.role,client_id=excluded.client_id,name=excluded.name,permissions=excluded.permissions').bind(email,role,['client','collaborator'].includes(role)?cid:null,str(b.name,80),perms),c.db.prepare('DELETE FROM member_clients WHERE email=?').bind(email),...(role==='collaborator'?ids.slice(1).map(x=>c.db.prepare('INSERT INTO member_clients(email,client_id) VALUES(?,?)').bind(email,x)):[])];
   if(drive!==undefined)operations.push(c.db.prepare("UPDATE clients SET profile=json_set(COALESCE(profile,'{}'),'$.drive_folder_url',?) WHERE id=? AND org_id=?").bind(drive,cid,c.org));
   isNew=!await c.db.prepare('SELECT 1 FROM members WHERE email=?').bind(email).first();
   }else{
   const cur:any=await c.db.prepare("SELECT ms.id,ms.role,ms.deleted_at,ms.status FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=?").bind(c.org,email).first();
   if(cur&&!cur.deleted_at&&['owner','admin'].includes(cur.role))return fail('No se puede cambiar el acceso del propietario de la agencia.',409);
   const rid=()=>crypto.randomUUID().replaceAll('-','').slice(0,16),now=new Date().toISOString(),name=str(b.name,80),msRole=role==='client'?'client_approver':role,scope=role==='client'?'client':'agency',byEmail="(SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=?)";
   operations=[
    c.db.prepare('INSERT OR IGNORE INTO users(id,email,name,created_at) VALUES(?,?,?,?)').bind('usr_'+rid(),email,name,now),
    c.db.prepare("UPDATE users SET name=? WHERE email=? AND name='' AND ?<>''").bind(name,email,name),
    c.db.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at) SELECT ?,?,u.id,?,?,?,?,? FROM users u WHERE u.email=? ON CONFLICT(org_id,user_id) DO UPDATE SET scope=excluded.scope,role=excluded.role,client_id=excluded.client_id,permissions=excluded.permissions,status='active',deleted_at=NULL").bind('mem_'+rid(),c.org,scope,msRole,['client','collaborator'].includes(role)?cid:null,perms,now,email),
    c.db.prepare(`DELETE FROM membership_clients WHERE membership_id=${byEmail}`).bind(c.org,email),
    ...(role==='collaborator'?ids.slice(1).map(x=>c.db.prepare(`INSERT INTO membership_clients(membership_id,client_id) SELECT ${byEmail},?`).bind(c.org,email,x)):[])];
   if(drive!==undefined)operations.push(c.db.prepare("UPDATE clients SET profile=json_set(COALESCE(profile,'{}'),'$.drive_folder_url',?) WHERE id=? AND org_id=?").bind(drive,cid,c.org));
   isNew=!cur||!!cur.deleted_at||cur.status!=='active';
  }
  await c.db.batch(operations);
  if(isNew)extra.invite=await inviteClerk(env,email);
  if(isNew)extra.welcome=await sendWelcome(env,{name:str(b.name,80),email,role,...(role==='collaborator'?{permissions:readPermissions(perms)}:{}),brand:role==='team'?'':(await c.db.prepare(`SELECT group_concat(name,', ') AS name FROM clients WHERE org_id=? AND id ${marks(ids)}`).bind(c.org,...ids).first<any>())?.name??''});
 }else if(b.action==='welcome'){
  if(c.role!=='owner')return fail('Sin permiso.',403);
  const email=str(b.email,254).toLowerCase();
  const m=c.legacy?await c.db.prepare("SELECT m.email,m.role,m.name,m.permissions,(SELECT group_concat(cl.name,', ') FROM clients cl WHERE cl.org_id=? AND (cl.id=m.client_id OR cl.id IN (SELECT client_id FROM member_clients WHERE email=m.email))) AS brand FROM members m WHERE m.email=?").bind(c.org,email).first<any>():await c.db.prepare("SELECT u.email,CASE WHEN ms.role IN ('client_approver','client_viewer') THEN 'client' ELSE ms.role END AS role,u.name,ms.permissions,(SELECT group_concat(cl.name,', ') FROM clients cl WHERE cl.org_id=ms.org_id AND (cl.id=ms.client_id OR cl.id IN (SELECT client_id FROM membership_clients WHERE membership_id=ms.id))) AS brand FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=? AND ms.deleted_at IS NULL").bind(c.org,email).first<any>();if(!m)return fail('Acceso no encontrado.',404);
  extra.invite=await inviteClerk(env,m.email);
  extra.welcome=await sendWelcome(env,{name:m.name,email:m.email,role:m.role,...(m.role==='collaborator'?{permissions:readPermissions(m.permissions)}:{}),brand:m.role==='team'?'':m.brand??''});
 }else if(b.action==='ownerName'){
  if(c.role!=='owner')return fail('Sin permiso.',403);
  if(c.legacy)await c.db.prepare('UPDATE workspace SET owner_name=? WHERE id=1').bind(str(b.name,80)).run();else await c.db.prepare('UPDATE users SET name=? WHERE email=?').bind(str(b.name,80),String(c.w.email).toLowerCase()).run();
 }else if(b.action==='keyDate'){
  if(!can('key_dates'))return fail('Solo el equipo puede gestionar las fechas clave.',403);
  const title=str(b.title,80),date=str(b.date,10),cid=str(b.client_id,100)||null;
  if(collaborator&&(!cid||!soc.includes(cid)||b.id&&!soc.includes((await c.db.prepare('SELECT client_id FROM key_dates WHERE id=? AND org_id=?').bind(str(b.id,100),c.org).first<any>())?.client_id)))return fail('Solo puedes gestionar fechas clave de tus marcas.',403);
  if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T00:00Z').toISOString().slice(0,10)!==date)return fail('Indica un nombre y una fecha válida.');
  if(cid&&!await c.db.prepare('SELECT id FROM clients WHERE id=? AND org_id=?').bind(cid,c.org).first())return fail('Cliente no encontrado.',404);
  if(b.id){const r=await c.db.prepare('UPDATE key_dates SET title=?,date=?,client_id=?,yearly=? WHERE id=? AND org_id=?').bind(title,date,cid,b.yearly?1:0,str(b.id,100),c.org).run();if(!r.meta.changes)return fail('Fecha no encontrada.',404);}
  else await c.db.prepare('INSERT INTO key_dates(id,org_id,client_id,date,title,yearly,created_at) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),c.org,cid,date,title,b.yearly?1:0,new Date().toISOString()).run();
 }else if(b.action==='deleteKeyDate'){
  if(!can('key_dates'))return fail('Solo el equipo puede gestionar las fechas clave.',403);
  if(collaborator&&!soc.includes((await c.db.prepare('SELECT client_id FROM key_dates WHERE id=? AND org_id=?').bind(str(b.id,100),c.org).first<any>())?.client_id))return fail('Solo puedes gestionar fechas clave de tus marcas.',403);
  const r=await c.db.prepare('DELETE FROM key_dates WHERE id=? AND org_id=?').bind(str(b.id,100),c.org).run();if(!r.meta.changes)return fail('Fecha no encontrada.',404);
 }else if(b.action==='removeMember'){
  if(c.role!=='owner')return fail('Sin permiso.',403);
  const email=str(b.email,254).toLowerCase();
  if(!c.legacy){await c.db.batch([c.db.prepare("DELETE FROM membership_clients WHERE membership_id IN (SELECT ms.id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email=? AND ms.role NOT IN ('owner','admin'))").bind(c.org,email),c.db.prepare("UPDATE memberships SET status='removed',deleted_at=? WHERE org_id=? AND role NOT IN ('owner','admin') AND deleted_at IS NULL AND user_id=(SELECT id FROM users WHERE email=?)").bind(new Date().toISOString(),c.org,email)]);}else await c.db.batch([c.db.prepare('DELETE FROM member_clients WHERE email=?').bind(email),c.db.prepare('DELETE FROM members WHERE email=?').bind(email)]);
 }else if(['post','review','comment','delete'].includes(b.action)){
  const existing:any=b.id?await c.db.prepare('SELECT * FROM posts WHERE id=? AND org_id=?').bind(str(b.id,100),c.org).first():null;
  if(b.action!=='post'&&!existing)return fail('Publicación no encontrada.',404);
  if(b.id&&!existing)return fail('Publicación no encontrada.',404);
  if(collaborator&&((existing&&!soc.includes(existing.client_id))||(b.action==='post'&&!soc.includes(b.client_id))))return fail('Sin permiso.',403);
  if(existing&&['post','review'].includes(b.action)&&existing.updated_at!==b.updated_at)return fail('La publicación ha cambiado. Actualiza antes de continuar.',409);
  if(existing&&c.role==='client'&&(!soc.includes(existing.client_id)||await clientHides(c.db,existing,c.org)))return fail('Sin permiso.',403);
  if(b.action==='comment'){
   const body=str(b.body),internal=b.internal===true;if(!body)return fail('Escribe un comentario.');if(internal&&!can('internal_notes'))return fail('Solo el equipo puede dejar notas internas.',403);
   const result=await c.db.prepare('INSERT INTO comments(id,org_id,post_id,author,body,created_at,role,resolved,internal) SELECT ?,?,?,?,?,?,?,0,? WHERE EXISTS(SELECT 1 FROM posts WHERE id=? AND org_id=? AND client_id=? AND client_changed_at=?)').bind(crypto.randomUUID(),c.org,existing.id,c.user.displayName,body,new Date().toISOString(),c.role==='client'&&!preview?'client':'team',internal?1:0,existing.id,c.org,existing.client_id,existing.client_changed_at??'').run();if(!result.meta.changes)return fail('La publicación ha cambiado de cliente. Actualiza antes de comentar.',409);
  }else if(b.action==='review'){
   if(collaborator)return fail('La aprobación corresponde al cliente.',403);
   if(!['Aprobado','Cambios solicitados'].includes(b.status)||existing.status!=='En revisión')return fail('Solo se pueden revisar publicaciones pendientes.');
   if(b.status==='Cambios solicitados'&&!str(b.body))return fail('Indica los cambios que necesitas.');
   const now=new Date().toISOString();
   const version=now+':'+crypto.randomUUID();
   const operations=[c.db.prepare('UPDATE posts SET status=?,updated_at=? WHERE id=? AND updated_at=? AND org_id=?').bind(b.status,version,existing.id,b.updated_at,c.org),c.db.prepare('INSERT INTO reviews(id,org_id,post_id,actor,email,role,decision,snapshot,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM posts WHERE id=? AND org_id=? AND updated_at=?)').bind(crypto.randomUUID(),c.org,existing.id,c.user.displayName,c.user.email,preview?'team':c.role,b.status,JSON.stringify(existing),now,existing.id,c.org,version)];
   if(!preview&&c.role==='client'&&b.status==='Aprobado'&&sendsToBuffer(existing.channel,existing.format)&&!existing.no_buffer)operations.push(c.db.prepare("INSERT INTO buffer_jobs(post_id,client_id,state,mode,snapshot,created_at,updated_at,org_id) SELECT id,client_id,'queued','automatic',?,?,?,org_id FROM posts WHERE id=? AND org_id=? AND updated_at=? ON CONFLICT(post_id) DO UPDATE SET state='queued',mode='automatic',snapshot=excluded.snapshot,error='',updated_at=excluded.updated_at WHERE buffer_jobs.state IN ('error','cancelled') AND buffer_jobs.assets='[]'").bind(JSON.stringify({approvedVersion:version}),now,now,existing.id,c.org,version));
   if(str(b.body))operations.push(c.db.prepare('INSERT INTO comments(id,org_id,post_id,author,body,created_at,role,resolved) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM posts WHERE id=? AND org_id=? AND updated_at=?)').bind(crypto.randomUUID(),c.org,existing.id,c.user.displayName,str(b.body),now,c.role==='client'&&!preview?'client':'team',b.status==='Aprobado'?1:0,existing.id,c.org,version));
   if(b.status==='Aprobado')operations.push(c.db.prepare('UPDATE comments SET resolved=1 WHERE post_id=? AND org_id=? AND EXISTS(SELECT 1 FROM posts WHERE id=? AND updated_at=?)').bind(existing.id,c.org,existing.id,version));
   const results=await c.db.batch(operations);
   if(!results[0].meta.changes)return fail('La publicación ha cambiado. Actualiza antes de aprobar.',409);
  }else if(b.action==='delete'){
   if(!staff)return fail('Sin permiso.',403);
   let buffer=await c.db.prepare('SELECT state,remote_id,mode FROM buffer_jobs WHERE post_id=? AND org_id=?').bind(existing.id,c.org).first<{state:string;remote_id:string|null;mode:string}>();
   if(buffer&&lockedBufferStates.includes(buffer.state)&&buffer.remote_id){
    try{
     const remote=await bufferQuery(env,'query($input:PostInput!){post(input:$input){'+remotePostFields+'}}',{input:{id:buffer.remote_id}});
     if(!remote.post)return fail('Buffer no encuentra este envío. Revisa su estado en Integraciones antes de eliminarlo.',409);
     const state=bufferState({...remote.post,schedulingType:remote.post.schedulingType??buffer.mode});
     if(state==='sent'){
      await c.db.prepare("UPDATE buffer_jobs SET state='sent',error='',updated_at=?,completed_at=? WHERE post_id=? AND remote_id=? AND org_id=?").bind(new Date().toISOString(),new Date().toISOString(),existing.id,buffer.remote_id,c.org).run();
      buffer={...buffer,state};
     }
    }catch{return fail('No se pudo comprobar el envío en Buffer. Inténtalo de nuevo antes de eliminarlo.',409);}
   }
   if(buffer&&lockedBufferStates.includes(buffer.state))return fail('Buffer aún no confirma la publicación. Cancela o resuelve el envío antes de eliminarla.',409);
   const guard=`EXISTS (SELECT 1 FROM posts WHERE id=? AND updated_at=? AND org_id=? AND NOT EXISTS (SELECT 1 FROM buffer_jobs WHERE post_id=posts.id AND state IN (${lockedBufferStates.map(s=>"'"+s+"'").join(',')})))`;
   const cleanupId=crypto.randomUUID(),gp=[existing.id,existing.updated_at,c.org];
   const deleted=await c.db.batch([c.db.prepare(`INSERT INTO media_cleanup(id,org_id,object_keys,created_at) SELECT ?,?,(SELECT json_group_array(json_extract(value,'$.key')) FROM json_each(buffer_jobs.assets)),? FROM buffer_jobs WHERE org_id=? AND post_id=? AND assets<>'[]' AND ${guard}`).bind(cleanupId,c.org,new Date().toISOString(),c.org,existing.id,...gp),...['reviews','comments','buffer_jobs','posts'].map(table=>c.db.prepare(`DELETE FROM ${table} WHERE org_id=? AND ${table==='posts'?'id':'post_id'}=? AND ${guard}`).bind(c.org,existing.id,...gp))]);
   if(!deleted[4].meta.changes)return fail('La publicación ha cambiado o tiene un envío activo. Actualiza antes de eliminarla.',409);
  }else{
   if(!can('posts_edit'))return fail(collaborator?'Tu acceso no permite crear ni editar publicaciones.':'Solo el equipo puede editar contenidos.',403);
   const music=b.channel==='Instagram'&&b.format==='Reel'&&!!b.buffer_music?1:0,noBuf=b.no_buffer&&sendsToBuffer(b.channel,b.format)?1:0,coverMs=b.channel==='Instagram'&&b.format==='Reel'?Math.min(Math.max(Math.round(Number(b.cover_offset))||0,0),3600000):0,title=str(b.title,160),copy=str(b.copy,15000),asset=materialLinks(str(b.asset,42000)).join('\n'),date=str(b.date,16);
   if(!title||!channels.includes(b.channel)||!formats.includes(b.format)||!statuses.includes(b.status)||(date?(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))):!['Idea','Idea aprobada','Borrador'].includes(b.status)))return fail('Revisa título, fecha, canal y formato.');
   if(date&&new Date(date+'Z').toISOString().slice(0,16)!==date)return fail('La fecha no existe. Revisa el día y la hora.');
   if(!allowedFormats[b.channel]?.includes(b.format))return fail('El formato no corresponde a esta plataforma.');
   if(existing?.status==='Publicado')return fail('Las publicaciones publicadas se conservan. Crea una nueva versión para modificarlas.');
   if(typeof b.asset==='string'&&b.asset.length>42000)return fail('Los enlaces de material son demasiado largos.');const materialError=validateMaterial(asset,b.format);if(materialError)return fail(materialError);
   if(!await c.db.prepare('SELECT id FROM clients WHERE id=? AND archived=0 AND org_id=?').bind(str(b.client_id),c.org).first())return fail('Selecciona un cliente activo.');
   let selectionJson:string|null=null;
   if(staff&&b.idea!==undefined&&b.status==='Idea'){try{const n=normalizeSelection(b.idea,readSelection(existing?.selection),()=>crypto.randomUUID());selectionJson=n?JSON.stringify(n):'';}catch(e){return fail(e instanceof Error?e.message:'Revisa la idea.');}}
   let mat={material:existing?.material??'',create_date:existing?.create_date??''};
   if(b.material!==undefined){try{mat=normalizeMaterial(b.material,b.create_date,date);}catch(e){return fail(e instanceof Error?e.message:'Revisa el material.');}}
   const reassign=!!existing&&existing.client_id!==b.client_id;
   let campaignId=reassign?'':str(b.campaign_id,100),momentId=reassign?'':str(b.moment_id,100);
   if(campaignId){const camp=await c.db.prepare('SELECT client_id FROM campaigns WHERE id=? AND org_id=?').bind(campaignId,c.org).first<any>();if(!camp||camp.client_id!==b.client_id)return fail('La campaña elegida no corresponde a este cliente.');if(momentId&&!await c.db.prepare('SELECT id FROM campaign_moments WHERE id=? AND campaign_id=? AND org_id=?').bind(momentId,campaignId,c.org).first())return fail('El momento elegido no pertenece a la campaña.');}else momentId='';
   if(reassign&&c.role!=='owner')return fail('Solo el administrador puede cambiar el cliente de una publicación.',403);
   if(reassign&&await c.db.prepare('SELECT post_id FROM buffer_jobs WHERE post_id=? AND org_id=?').bind(existing.id,c.org).first())return fail('Esta publicación tiene un envío registrado en Buffer. Crea una nueva versión para asignarla a otro cliente.',409);
   if(existing){const buffer=await c.db.prepare('SELECT state FROM buffer_jobs WHERE post_id=? AND org_id=?').bind(existing.id,c.org).first<{state:string}>();if(buffer&&lockedBufferStates.includes(buffer.state))return fail('Cancela o resuelve el envío en Buffer antes de editar esta publicación.',409);}
   const changed=existing&&['title','copy','channel','format','date','asset'].some(k=>existing[k]!==({title,copy,date,asset,channel:b.channel,format:b.format} as any)[k]);
   const status=reassign?(['Idea','Idea aprobada'].includes(existing.status)?existing.status:'Borrador'):changed&&['Aprobado','Planificado','Publicado'].includes(existing.status)?'En revisión':b.status;
   if(!existing&&['Aprobado','Planificado','Publicado'].includes(status))return fail('Crea el borrador y envíalo a revisión antes de aprobarlo.');
   if(existing&&['Aprobado','Planificado','Publicado'].includes(status)&&!['Aprobado','Planificado','Publicado'].includes(existing.status))return fail('Aprueba el contenido desde la revisión.');
   if(collaborator&&['Aprobado','Planificado','Publicado'].includes(status))return fail('El colaborador puede preparar y enviar contenido a revisión.',403);
   if(status==='En revisión'&&b.status==='En revisión'&&existing?.status!=='En revisión'&&!can('posts_send'))return fail('Tu acceso no permite enviar publicaciones a revisión.',403);
   const changedAt=new Date().toISOString();
   const now=changedAt+':'+crypto.randomUUID();
   if(existing){const r=await c.db.prepare(`UPDATE posts SET title=?,copy=?,channel=?,format=?,date=?,status=?,asset=?,updated_at=?,client_id=?,client_changed_at=?,buffer_music=?,cover_offset=?,no_buffer=?,campaign_id=?,moment_id=?,shared=?,selection=?,material=?,create_date=? WHERE id=? AND updated_at=? AND org_id=? AND (?=0 OR NOT EXISTS (SELECT 1 FROM buffer_jobs WHERE post_id=posts.id)) AND NOT EXISTS (SELECT 1 FROM buffer_jobs WHERE post_id=posts.id AND state IN (${lockedBufferStates.map(s=>"'"+s+"'").join(',')}))`).bind(title,copy,b.channel,b.format,date,status,asset,now,b.client_id,reassign?changedAt:existing.client_changed_at??'',music,coverMs,noBuf,campaignId,momentId,campaignId&&!reassign&&['Idea','Idea aprobada'].includes(status)?existing.shared:0,selectionJson??existing.selection??'',mat.material,mat.create_date,existing.id,b.updated_at,c.org,reassign?1:0).run();if(!r.meta.changes)return fail('Otra persona ha actualizado esta publicación. Recarga para ver los cambios.',409);}
   else await c.db.prepare('INSERT INTO posts(id,org_id,client_id,title,copy,channel,format,date,status,asset,updated_at,buffer_music,cover_offset,no_buffer,campaign_id,moment_id,selection,material,create_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),c.org,b.client_id,title,copy,b.channel,b.format,date,status,asset,now,music,coverMs,noBuf,campaignId,momentId,selectionJson??'',mat.material,mat.create_date).run();
  }
 }else return fail('Acción desconocida.');
 return Response.json({ok:true,...extra});
}

return {GET,POST};
}
