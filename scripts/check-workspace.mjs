import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const sql=new DatabaseSync(':memory:');
for(const migration of ['0000_next_whirlwind.sql','0001_lively_slapstick.sql','0002_client_profiles.sql','0003_buffer_integration.sql','0004_comment_inbox.sql','0005_post_client_changes.sql','0006_email_digests.sql','0007_member_names.sql','0008_key_dates_internal_notes.sql','0009_reel_buffer_music.sql','0010_buffer_linkedin.sql','0011_projects.sql','0012_comment_edits.sql','0013_member_clients.sql','0014_collaborator_permissions.sql','0015_project_notes.sql','0016_project_note_views.sql','0017_project_note_visible.sql','0018_week_planner_monthly_projects.sql','0019_week_hidden.sql','0020_labs.sql','0021_labs_ideas.sql','0022_post_material.sql','0023_reel_cover_offset.sql','0024_post_no_buffer.sql','0025_multiagencia_estructura.sql','0026_semana_clave_por_agencia.sql','0027_multiagencia_datos_y_espejo.sql','0028_agencia_lose_studio.sql'])sql.exec(readFileSync('migrations/'+migration,'utf8'));
class Statement{
 constructor(q,args=[]){this.q=q;this.args=args;}
 bind(...args){return new Statement(this.q,args);}
 async first(){return sql.prepare(this.q).get(...this.args)??null;}
 async all(){return {results:sql.prepare(this.q).all(...this.args)};}
 async run(){const r=sql.prepare(this.q).run(...this.args);return {meta:{changes:Number(r.changes)}};}
}
const db={prepare(q){return new Statement(q)},async batch(statements){sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
let identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
const env={DB:db,ADMIN_EMAIL:'owner@example.com',INTEGRATION_ENCRYPTION_KEY:'ab'.repeat(32)};
const transpile=(src)=>ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const moduleUrl=(src)=>'data:text/javascript;base64,'+Buffer.from(transpile(src.replace(/import \{([^}]*)\} from '\.\.\/shared\/collaborator-access';/g,'const {$1}=globalThis.__blauAccess;'))).toString('base64');
globalThis.__blauAccess=await import('data:text/javascript;base64,'+Buffer.from(transpile(readFileSync('shared/collaborator-access.ts','utf8'))).toString('base64'));
const material=await import(moduleUrl(readFileSync('shared/material-links.ts','utf8')));
globalThis.__blauMaterial=material;
const profiles=await import(moduleUrl(readFileSync('shared/client-profile.ts','utf8')));
globalThis.__blauProfiles=profiles;
const bufferRules=await import(moduleUrl(readFileSync('shared/buffer-scheduling.ts','utf8')));globalThis.__blauBufferRules=bufferRules;
const projectRules=await import(moduleUrl(readFileSync('shared/projects.ts','utf8').replace("import {materialLinks} from './material-links';",'const {materialLinks}=globalThis.__blauMaterial;')));globalThis.__blauProjectRules=projectRules;
{const ph=[{id:'a'},{id:'b'},{id:'c'}],cpi=projectRules.currentPhaseIndex;assert.equal(cpi(ph,[{phase_id:'a',column_key:'done'},{phase_id:'b',column_key:'doing'},{phase_id:'c',column_key:'todo'}]),1,'The phase with work in progress is the current one');assert.equal(cpi(ph,[{phase_id:'a',column_key:'todo'},{phase_id:'b',column_key:'doing'}]),1,'A pending task in an earlier phase does not hold the project back');assert.equal(cpi(ph,[{phase_id:'a',column_key:'done'},{phase_id:'b',column_key:'todo'}]),1,'Without work in progress, the first phase with pending tasks');}
const weekRules=await import(moduleUrl(readFileSync('shared/week.ts','utf8')));globalThis.__blauWeekRules=weekRules;
const labsRules=await import(moduleUrl(readFileSync('shared/labs.ts','utf8').replace("import {parseJson} from './projects';",'const {parseJson}=globalThis.__blauProjectRules;')));globalThis.__blauLabsRules=labsRules;
globalThis.__blauLabs=await import(moduleUrl(readFileSync('worker/labs.ts','utf8').replace("import {normalizeCampaign,normalizeSelection,normalizeMaterial,applyAnswer,readSelection,hasElements} from '../shared/labs';",'const {normalizeCampaign,normalizeSelection,normalizeMaterial,applyAnswer,readSelection,hasElements}=globalThis.__blauLabsRules;')));
const projectsApi=await import(moduleUrl(readFileSync('worker/projects.ts','utf8').replace("import {normalizeProject,normalizeTask,projectPhases,columnKeys,isMonthKey,monthPhase,monthsOf,nextMonth,cloneForMonth} from '../shared/projects';",'const {normalizeProject,normalizeTask,projectPhases,columnKeys,isMonthKey,monthPhase,monthsOf,nextMonth,cloneForMonth}=globalThis.__blauProjectRules;')));globalThis.__blauProjects=projectsApi;
const {importBackup}=await import(moduleUrl(readFileSync('worker/import-backup.ts','utf8').replace("import {normalizeProject,normalizeTask,parseJson} from '../shared/projects';",'const {normalizeProject,normalizeTask,parseJson}=globalThis.__blauProjectRules;').replace("import {normalizeClientProfile} from '../shared/client-profile';",'const {normalizeClientProfile}=globalThis.__blauProfiles;').replace("import {validateMaterial} from '../shared/material-links';",'const {validateMaterial}=globalThis.__blauMaterial;').replace("import {isWeek,isDay,normalizeFocus} from '../shared/week';",'const {isWeek,isDay,normalizeFocus}=globalThis.__blauWeekRules;')));
globalThis.__blauImport=importBackup;
globalThis.__invited=[];const welcomes=[];globalThis.__blauWelcome=async(_env,o)=>{welcomes.push(o);return 'sent';};
globalThis.__blauWeek=await import(moduleUrl(readFileSync('worker/week.ts','utf8').replace("import {isWeek,isDay,addWeeks,normalizeFocus} from '../shared/week';",'const {isWeek,isDay,addWeeks,normalizeFocus}=globalThis.__blauWeekRules;')));
globalThis.__blauOrg=await import(moduleUrl(readFileSync('worker/org.ts','utf8')));
globalThis.__blauNotes=await import(moduleUrl(readFileSync('worker/project-notes.ts','utf8')));
const {createWorkspaceApi}=await import(moduleUrl(readFileSync('worker/workspace.ts','utf8').replace("import {loadLabs,labsAction,labsActions} from './labs';",'const {loadLabs,labsAction,labsActions}=globalThis.__blauLabs;').replace("import {normalizeSelection,normalizeMaterial,readSelection} from '../shared/labs';",'const {normalizeSelection,normalizeMaterial,readSelection}=globalThis.__blauLabsRules;').replace("import {loadNotes,loadNoteViews,noteAction,noteActions} from './project-notes';",'const {loadNotes,loadNoteViews,noteAction,noteActions}=globalThis.__blauNotes;').replace("import {loadWeek,weekAction,weekActions,weekSince} from './week';",'const {loadWeek,weekAction,weekActions,weekSince}=globalThis.__blauWeek;').replace("import {bufferQuery,bufferKey,remotePostFields} from './buffer-api';","const bufferQuery=async()=>{throw Error('Unexpected Buffer query')};const bufferKey=async()=>'k';const remotePostFields='';").replace("import {lockedBufferStates,bufferState,sendsToBuffer} from '../shared/buffer-scheduling';",'const {lockedBufferStates,bufferState,sendsToBuffer}=globalThis.__blauBufferRules;').replace("import {normalizeClientProfile,readClientProfile} from '../shared/client-profile';",'const {normalizeClientProfile,readClientProfile}=globalThis.__blauProfiles;').replace("import {loadProjects,projectAction,projectActions} from './projects';",'const {loadProjects,projectAction,projectActions}=globalThis.__blauProjects;').replace("import {importBackup} from './import-backup';",'const importBackup=globalThis.__blauImport;').replace("import {validateMaterial,materialLinks} from '../shared/material-links';",'const {validateMaterial,materialLinks}=globalThis.__blauMaterial;').replace("import {sendWelcome} from './email-welcome';",'const sendWelcome=(...a)=>globalThis.__blauWelcome(...a);').replace("import {inviteClerk} from './clerk-invite';",'const inviteClerk=async(_e,m)=>{globalThis.__invited.push(m);return "sent";};').replace("import {DEFAULT_ORG,roleOf,membershipOf,ownerOf,peopleOf} from './org';","const {DEFAULT_ORG,roleOf,membershipOf,ownerOf,peopleOf}=globalThis.__blauOrg;")));
const api={GET:(req)=>createWorkspaceApi(env,identity).GET(req),POST:(req)=>createWorkspaceApi(env,identity).POST(req)};
/** Vacía los accesos de Blau (salvo el propietario), como haría una base de datos sin accesos. */
const wipeAccess=()=>{sql.exec("DELETE FROM membership_clients WHERE membership_id IN (SELECT id FROM memberships WHERE org_id='org_blau' AND role<>'owner')");sql.exec("DELETE FROM memberships WHERE org_id='org_blau' AND role<>'owner'");};
async function post(body,expected=200){const r=await api.POST(new Request('https://test.local/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify(body)}));assert.equal(r.status,expected,JSON.stringify(await r.clone().json()));return r.json();}
async function get(expected=200,preview=''){const r=await api.GET(new Request('https://test.local/api/workspace'+(preview?'?preview='+preview:'')));assert.equal(r.status,expected);return r.json();}
identity={userId:'stranger',email:'stranger@example.com',displayName:'Stranger'};await get(403);await post({action:'init'},403);identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};assert.equal((await get()).needsSetup,true);
await post({action:'init'});
await post({action:'client',name:'Cliente A',color:'#8b7ae8'});
await post({action:'client',name:'Cliente B',color:'#3b9785'});
let data=await get();const [a,b]=data.clients;
const profile={website:'https://example.com/',contact_name:'Contacto de ejemplo',contact_email:'contact@example.com',phone:'+34 600 000 000',address:'Dirección de prueba',socials:{instagram:'https://www.instagram.com/example/'}};
await post({action:'client',...a,profile});
assert.equal(JSON.parse((await get()).clients.find(c=>c.id===a.id).profile).contact_email,profile.contact_email);
await post({action:'client',...a,profile:{website:'javascript:alert(1)'}},400);
await post({action:'client',...a,profile:{contact_email:'invalid'}},400);
await post({action:'client',id:a.id,name:a.name,color:a.color,notes:a.notes});
assert.equal(JSON.parse((await get()).clients.find(c=>c.id===a.id).profile).website,profile.website);

const draft={action:'post',client_id:a.id,title:'Prueba',copy:'Copy original',channel:'Instagram',format:'Reel',date:'2026-10-20T10:00',status:'Borrador',asset:''};
await post({...draft,status:'Aprobado'},400);
await post({...draft,asset:'javascript:alert(1)'},400);
const carouselAssets='https://drive.google.com/file/d/imageA/view\nhttps://drive.google.com/file/d/imageB/view';
await post({...draft,title:'Carrusel de prueba',format:'Carrusel',asset:carouselAssets});
assert.equal((await get()).posts.find(x=>x.title==='Carrusel de prueba').asset,carouselAssets);
await post({...draft,asset:carouselAssets},400);
await post({...draft,format:'Carrusel',asset:carouselAssets+'\njavascript:alert(1)'},400);
await post({...draft,format:'Carrusel',asset:Array(21).fill('https://example.com/image.png').join('\n')},400);
await post(draft);
await post({...draft,client_id:b.id,title:'Otro cliente',status:'En revisión'});
let p=(await get()).posts.find(x=>x.client_id===a.id);

// A collaborator is an editor scoped to one brand, including drafts.
await post({action:'member',email:'collab@example.com',role:'collaborator'},400);
await post({action:'member',email:'collab@example.com',role:'collaborator',client_id:a.id});
identity={userId:'collab',email:'collab@example.com',displayName:'Colaborador'};
const scoped=await get();assert.equal(scoped.clients.length,1);assert.equal(scoped.clients[0].id,a.id);assert(scoped.posts.every(x=>x.client_id===a.id));assert(scoped.posts.some(x=>x.status==='Borrador'));assert.equal(scoped.members.length,0);
const foreign=sql.prepare('SELECT * FROM posts WHERE client_id=?').get(b.id);
for(const action of ['post','review','comment','delete'])await post({...foreign,action,body:'Forbidden',status:'Aprobado'},403);
await post({...draft,client_id:b.id},403);
await post({action:'review',id:p.id,updated_at:p.updated_at,status:'Aprobado'},403);
await post({action:'delete',id:p.id},403);
await post({action:'client',name:'Forbidden',color:'#111111'},403);
await post({action:'member',email:'escape@example.com',role:'team'},403);
await get(403,a.id);
const exported=await api.GET(new Request('https://test.local/api/workspace?export=1'));assert.equal(exported.status,403);
await post({...p,action:'post',copy:'Colaborador editó este borrador'});
p=(await get()).posts.find(x=>x.id===p.id);assert.equal(p.copy,'Colaborador editó este borrador');
await post({action:'comment',id:p.id,body:'Comentario de colaborador'});
assert.equal((await get()).comments.find(x=>x.post_id===p.id).role,'team');
// Restore the fixture so existing client visibility tests remain unchanged.
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({...p,action:'post',copy:'Copy original'});
p=(await get()).posts.find(x=>x.id===p.id);
sql.prepare('DELETE FROM comments WHERE post_id=?').run(p.id);

await post({action:'member',email:'client@example.com',role:'client',client_id:a.id});
identity={userId:'client',email:'client@example.com',displayName:'Cliente'};
assert.equal((await get()).posts.length,0,'Client must not see drafts or another brand');
await post({...draft,id:p.id,updated_at:p.updated_at},403);
await post({action:'member',email:'bad@example.com',role:'team'},403);
identity={userId:'stranger',email:'stranger@example.com',displayName:'Stranger'};
await get(403);await post({action:'client',name:'Unauthorized',color:'#111111'},403);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({...draft,id:p.id,updated_at:p.updated_at,status:'En revisión'});
p=(await get()).posts.find(x=>x.client_id===a.id);
identity={userId:'client',email:'client@example.com',displayName:'Cliente'};
data=await get();assert.equal(data.posts.length,1);assert.equal(data.clients.length,1);
await get(403,a.id);
const other=sql.prepare('SELECT * FROM posts WHERE client_id=?').get(b.id);
await post({action:'review',id:other.id,updated_at:other.updated_at,status:'Aprobado'},403);
await post({action:'review',id:p.id,updated_at:'stale',status:'Aprobado'},409);
await post({action:'review',id:p.id,updated_at:p.updated_at,status:'Cambios solicitados'},400);
await post({action:'review',id:p.id,updated_at:p.updated_at,status:'Aprobado',body:'Perfecto'});
data=await get();assert.equal(data.posts[0].status,'Aprobado');assert.equal(data.comments.length,1);assert.equal(data.reviews.length,1);assert.equal(data.reviews[0].role,'client');assert.equal(JSON.parse(data.reviews[0].snapshot).copy,'Copy original');
await post({action:'delete',id:p.id},403);
assert.equal(sql.prepare('SELECT state FROM buffer_jobs WHERE post_id=?').get(p.id).state,'queued','client-approved reels are queued for Buffer');sql.prepare('DELETE FROM buffer_jobs WHERE post_id=?').run(p.id);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
p=(await get()).posts.find(x=>x.id===p.id);
await post({...p,action:'post',copy:'Copy modificado',status:'Planificado'});
const edited=(await get()).posts.find(x=>x.id===p.id);assert.equal(edited.status,'En revisión','Edits to approved content require approval again');
await post({...p,action:'post'},409);
await post({action:'delete',id:p.id});assert.equal((await get()).comments.length,0);assert.equal((await get()).reviews.length,0);
const preview=await get(200,b.id);assert.equal(preview.preview,true);assert.equal(preview.role,'client');assert.equal(preview.clients.length,1);assert.ok(preview.posts.every(x=>x.client_id===b.id));
const previewWrite=await api.POST(new Request('https://test.local/api/workspace?preview='+b.id,{method:'POST',body:JSON.stringify({action:'client',name:'No write',color:'#000000'})}));assert.equal(previewWrite.status,403);
const previewPost=(await get()).posts.find(x=>x.client_id===b.id);
const scopedReview=await api.POST(new Request('https://test.local/api/workspace?preview='+b.id,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify({action:'review',id:previewPost.id,updated_at:previewPost.updated_at,status:'Aprobado'})}));assert.equal(scopedReview.status,200);assert.equal((await get()).posts.find(x=>x.id===previewPost.id).status,'Aprobado');
const wrongScope=await api.POST(new Request('https://test.local/api/workspace?preview='+a.id,{method:'POST',body:JSON.stringify({action:'comment',id:previewPost.id,body:'Denied'})}));assert.equal(wrongScope.status,403);
identity={userId:'different-dispatch-id',email:'owner@example.com',displayName:'Owner'};assert.equal((await get()).role,'owner');
// Published records are immutable; undated drafts and compatible formats are supported.
let approved=(await get()).posts.find(x=>x.id===previewPost.id);
assert.equal((await get()).reviews[0].role,'team','Preview decisions must not be attributed to a client');
assert.equal(sql.prepare('SELECT state FROM buffer_jobs WHERE post_id=?').get(previewPost.id)?.state,'queued','La aprobación del equipo también se envía a Buffer');sql.prepare("UPDATE buffer_jobs SET state='cancelled' WHERE post_id=?").run(previewPost.id);await post({...approved,action:'post',status:'Publicado'});
let published=(await get()).posts.find(x=>x.id===approved.id);
await post({...published,action:'post',copy:'Overwrite published'},400);

await post({...draft,title:'Idea sin fecha',status:'Idea',date:''});
await post({...draft,title:'Wrong format',channel:'Email',format:'Reel'},400);
await post({...draft,title:'Missing review date',status:'En revisión',date:''},400);
await post({action:'client',id:a.id,name:'Cliente A actualizado',color:'#003680',notes:'Notas',archived:1});
assert.equal((await get()).clients.find(x=>x.id===a.id).archived,1);
await post({...draft,title:'Archived client'},400);
const exportResponse=await api.GET(new Request('https://test.local/api/workspace?export=1'));
assert.equal(exportResponse.status,200);assert.ok((await exportResponse.json()).reviews.length);
await post({action:'delete',id:published.id});
assert.ok(!(await get()).posts.some(p=>p.id===published.id));
identity={userId:'client',email:'client@example.com',displayName:'Cliente'};
assert.equal((await api.GET(new Request('https://test.local/api/workspace?export=1'))).status,403);
assert.ok((await get()).reviews.every(x=>x.post_id!==published.id));

console.log('Passed: authentication, client isolation, restricted edits, validation, review, comments, stale revisions, approval reset and deletion.');

identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
const backup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();
await post({action:'import',backup},400);
await db.batch(['reviews','comments','posts','members','clients'].map(t=>db.prepare(`DELETE FROM ${t}`)));wipeAccess();
await post({action:'import',backup});
assert.equal((await get()).posts.length,backup.posts.length);
assert.equal((await get()).reviews.length,backup.reviews.length);
console.log('Passed: restricted administrator bootstrap, empty-space import and review history preservation.');

// A verified email gains access only after an administrator registers it in D1.
identity={userId:'new-client',email:'new-client@example.com',displayName:'New client'};
await get(403);await post({action:'init'},403);await post({action:'client',name:'Denied',color:'#111111'},403);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'member',email:'new-client@example.com',role:'client',client_id:b.id});
identity={userId:'new-client',email:'new-client@example.com',displayName:'New client'};
let added=await get();assert.equal(added.role,'client');assert.ok(added.posts.every(p=>p.client_id===b.id));assert.equal(added.members.length,0);
await post({action:'member',email:'self-upgrade@example.com',role:'team'},403);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'removeMember',email:'new-client@example.com'});
identity={userId:'new-client',email:'new-client@example.com',displayName:'New client'};
await get(403);await post({action:'comment',id:published.id,body:'Access revoked'},403);
console.log('Passed: app-only onboarding, unregistered verified identities, scoped client access and immediate API revocation.');

identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
assert.equal(JSON.parse((await get()).clients.find(c=>c.id===a.id).profile).website,profile.website,'Profile survives backup import');
await post({action:'member',email:'profile-team@example.com',role:'team'});
await post({action:'member',email:'profile-client@example.com',role:'client',client_id:a.id});
identity={userId:'profile-team',email:'profile-team@example.com',displayName:'Team'};
const teamProfiles=await get();assert.ok(teamProfiles.members.some(m=>m.email==='profile-client@example.com'&&m.client_id===a.id));assert.ok(teamProfiles.members.every(m=>['client','collaborator'].includes(m.role)));
await post({action:'member',email:'forbidden@example.com',role:'client',client_id:a.id},403);
identity={userId:'profile-client',email:'profile-client@example.com',displayName:'Client'};
const clientProfiles=await get();assert.equal(clientProfiles.clients.length,1);assert.equal(clientProfiles.clients[0].id,a.id);assert.equal(clientProfiles.members.length,0);
assert.equal(profiles.readClientProfile({website:'htt',contact_email:'person@'}).website,'htt','Editing preserves unfinished values');
assert.equal(profiles.normalizeClientProfile(undefined).website,'','Old backups accept missing profiles');
console.log('Passed: client profiles, URL/email validation, backup persistence and scoped user visibility.');

// Drive is administrator-only and must preserve the complete monthly agreement.
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
const goals={feed:12,stories:20,email:2,linkedin:4};
const currentA=(await get()).clients.find(c=>c.id===a.id);
await post({action:'client',...currentA,profile:{...profiles.readClientProfile(currentA.profile),monthly_goals:goals,drive_folder_url:'https://drive.google.com/drive/folders/clientA'}});
for(const invalid of ['javascript:alert(1)','https://drive.google.com.evil.test/drive/folders/a','https://drive.google.com/file/d/a/view','https://user@drive.google.com/drive/folders/a'])await post({action:'member',email:'profile-client@example.com',role:'client',client_id:a.id,drive_folder_url:invalid},400);
await post({action:'member',email:'profile-client@example.com',role:'client',client_id:a.id,drive_folder_url:'https://drive.google.com/drive/u/0/folders/newFolder?usp=sharing'});
let driveProfile=profiles.readClientProfile((await get()).clients.find(c=>c.id===a.id).profile);
assert.deepEqual(driveProfile.monthly_goals,goals);assert.equal(driveProfile.website,profile.website);assert.equal(driveProfile.drive_folder_url,'https://drive.google.com/drive/u/0/folders/newFolder?usp=sharing');
assert.equal(profiles.readClientProfile((await get()).clients.find(c=>c.id===b.id).profile).drive_folder_url,'');
assert.equal(JSON.parse((await get(200,a.id)).clients[0].profile).drive_folder_url,undefined);
identity={userId:'profile-client',email:'profile-client@example.com',displayName:'Client'};
assert.equal(JSON.parse((await get()).clients[0].profile).drive_folder_url,undefined);
await post({action:'member',email:'profile-client@example.com',role:'client',client_id:a.id,drive_folder_url:''},403);
identity={userId:'profile-team',email:'profile-team@example.com',displayName:'Team'};
const teamA=(await get()).clients.find(c=>c.id===a.id);assert.equal(JSON.parse(teamA.profile).drive_folder_url,undefined);
await post({action:'client',...teamA,profile:{...profiles.readClientProfile(teamA.profile),drive_folder_url:'https://drive.google.com/drive/folders/forbidden'}});
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
driveProfile=profiles.readClientProfile((await get()).clients.find(c=>c.id===a.id).profile);assert.equal(driveProfile.drive_folder_url,'https://drive.google.com/drive/u/0/folders/newFolder?usp=sharing');assert.deepEqual(driveProfile.monthly_goals,goals);
await post({action:'member',email:'profile-client@example.com',role:'client',client_id:a.id,drive_folder_url:''});
assert.equal(profiles.readClientProfile((await get()).clients.find(c=>c.id===a.id).profile).drive_folder_url,'');
console.log('Passed: owner-only Drive visibility and edits, URL validation, member updates, preview isolation and monthly commitment preservation.');

// Custom brand links are staff-only, validated and preserved by team edits.
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
let linkA=(await get()).clients.find(c=>c.id===a.id);
for(const invalid of [[{label:'Malo',url:'javascript:alert(1)'}],[{label:'Sin enlace',url:''}],[{label:'Usuario',url:'https://user@example.com/a'}],{label:'x'},Array.from({length:31},(_,i)=>({label:'L'+i,url:'https://example.com/'+i}))])await post({action:'client',...linkA,profile:{...profiles.readClientProfile(linkA.profile),links:invalid}},400);
await post({action:'client',...linkA,profile:{...profiles.readClientProfile(linkA.profile),links:[{label:' Fotos Luster ',url:'https://luster.example.com/descargas?marca=1'},{label:'',url:''},{label:'',url:'https://wetransfer.com/downloads/abc'}]}});
const savedLinks=[{label:'Fotos Luster',url:'https://luster.example.com/descargas?marca=1'},{label:'wetransfer.com',url:'https://wetransfer.com/downloads/abc'}];
assert.deepEqual(profiles.readClientProfile((await get()).clients.find(c=>c.id===a.id).profile).links,savedLinks);
assert.deepEqual(profiles.normalizeClientProfile(JSON.stringify({links:savedLinks})).links,savedLinks);
assert.equal(JSON.parse((await get(200,a.id)).clients[0].profile).links,undefined);
await post({action:'member',email:'links-collaborator@example.com',role:'collaborator',client_id:a.id});
identity={userId:'links-collaborator',email:'links-collaborator@example.com',displayName:'Collaborator'};
assert.equal(JSON.parse((await get()).clients[0].profile).links,undefined);
identity={userId:'profile-client',email:'profile-client@example.com',displayName:'Client'};
assert.equal(JSON.parse((await get()).clients[0].profile).links,undefined);
identity={userId:'profile-team',email:'profile-team@example.com',displayName:'Team'};
linkA=(await get()).clients.find(c=>c.id===a.id);assert.deepEqual(profiles.readClientProfile(linkA.profile).links,savedLinks);
await post({action:'client',...linkA,profile:{...profiles.readClientProfile(linkA.profile),phone:'+34 600 000 000'}});
assert.deepEqual(profiles.readClientProfile((await get()).clients.find(c=>c.id===a.id).profile).links,savedLinks);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'removeMember',email:'links-collaborator@example.com'});
console.log('Passed: staff-only custom brand links, link validation, empty rows, team edits and client/collaborator isolation.');

// Deleting a client requires its exact name and removes its complete scoped graph.
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'client',name:'Cliente a eliminar',color:'#13dbfb',profile});
const doomed=(await get()).clients.find(c=>c.name==='Cliente a eliminar');
await post({...draft,client_id:doomed.id,title:'Publicación eliminable',status:'En revisión'});
const doomedPost=(await get()).posts.find(p=>p.client_id===doomed.id);
await post({action:'comment',id:doomedPost.id,body:'Comentario del cliente'});
await post({action:'review',id:doomedPost.id,updated_at:doomedPost.updated_at,status:'Aprobado',body:'Aprobación de prueba'});
const approvedDoomed=(await get()).posts.find(p=>p.id===doomedPost.id);
sql.prepare("UPDATE buffer_jobs SET state='cancelled' WHERE post_id=?").run(doomedPost.id);
await post({...approvedDoomed,action:'post',status:'Publicado'});
await post({action:'member',email:'doomed@example.com',role:'client',client_id:doomed.id});
identity={userId:'profile-team',email:'profile-team@example.com',displayName:'Team'};
await post({action:'deleteClient',id:doomed.id,confirmName:doomed.name},403);
identity={userId:'doomed',email:'doomed@example.com',displayName:'Client'};
await post({action:'deleteClient',id:doomed.id,confirmName:doomed.name},403);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'deleteClient',id:doomed.id,confirmName:doomed.name.toLowerCase()},400);
assert.ok((await get()).posts.some(p=>p.id===doomedPost.id),'Wrong confirmation must not delete anything');
const originalBatch=db.batch;
db.batch=async statements=>{sql.prepare('UPDATE clients SET name=? WHERE id=?').run(doomed.name+' renombrado',doomed.id);return originalBatch.call(db,statements);};
await post({action:'deleteClient',id:doomed.id,confirmName:doomed.name},409);
db.batch=originalBatch;doomed.name+=' renombrado';
const afterRename=await get();assert.ok(afterRename.posts.some(p=>p.id===doomedPost.id));assert.ok(afterRename.comments.some(c=>c.post_id===doomedPost.id));assert.ok(afterRename.reviews.some(r=>r.post_id===doomedPost.id));assert.ok(afterRename.members.some(m=>m.client_id===doomed.id));
const beforeDelete=await get();
await post({action:'deleteClient',id:doomed.id,confirmName:doomed.name});
const afterDelete=await get();
assert.ok(!afterDelete.clients.some(c=>c.id===doomed.id));assert.ok(!afterDelete.posts.some(p=>p.client_id===doomed.id));assert.ok(!afterDelete.comments.some(c=>c.post_id===doomedPost.id));assert.ok(!afterDelete.reviews.some(r=>r.post_id===doomedPost.id));assert.ok(!afterDelete.members.some(m=>m.client_id===doomed.id));
assert.deepEqual(afterDelete.clients,beforeDelete.clients.filter(c=>c.id!==doomed.id));assert.deepEqual(afterDelete.posts,beforeDelete.posts.filter(p=>p.client_id!==doomed.id));
identity={userId:'doomed',email:'doomed@example.com',displayName:'Client'};await get(403);
console.log('Passed: exact client-name confirmation, administrator-only deletion, dependent records, published posts, other-client preservation and access revocation.');

console.log('Passed: collaborator brand isolation, draft editing, team-side comments, forbidden approval/deletion, access management and export.');

// Only the owner can reassign; old feedback stays private to the team.
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({action:'client',...a,archived:0});await post({action:'client',...b,archived:0});
await post({...draft,title:'Reasignación',status:'En revisión'});
let moving=(await get()).posts.find(p=>p.title==='Reasignación');
await post({action:'comment',id:moving.id,body:'Comentario del cliente anterior'});
await post({action:'review',id:moving.id,updated_at:moving.updated_at,status:'Aprobado'});
sql.prepare('DELETE FROM buffer_jobs WHERE post_id=?').run(moving.id);// La reasignación exige que no haya envío; aquí solo se prueba la reasignación.
moving=(await get()).posts.find(p=>p.id===moving.id);
const previousVersion={...moving};
identity={userId:'profile-team',email:'profile-team@example.com',displayName:'Team'};
await post({...moving,action:'post',client_id:b.id},403);
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
await post({...moving,action:'post',client_id:'missing-client'},400);
await post({action:'client',...b,archived:1});await post({...moving,action:'post',client_id:b.id},400);await post({action:'client',...b,archived:0});
await post({...moving,action:'post',client_id:b.id});
moving=(await get()).posts.find(p=>p.id===moving.id);assert.equal(moving.client_id,b.id);assert.equal(moving.status,'Borrador');assert.ok(moving.client_changed_at);
assert((await get()).comments.some(c=>c.post_id===moving.id));assert((await get()).reviews.some(r=>r.post_id===moving.id));
assert(!(await get(200,a.id)).posts.some(p=>p.id===moving.id));assert(!(await get(200,b.id)).posts.some(p=>p.id===moving.id));
await post({...previousVersion,action:'post',client_id:a.id},409);
await post({...moving,action:'post',status:'En revisión'});moving=(await get()).posts.find(p=>p.id===moving.id);
const targetView=await get(200,b.id);assert(targetView.posts.some(p=>p.id===moving.id));assert(!targetView.comments.some(c=>c.post_id===moving.id));assert(!targetView.reviews.some(r=>r.post_id===moving.id));
await post({action:'member',email:'new-target@example.com',role:'client',client_id:b.id});
identity={userId:'new-target',email:'new-target@example.com',displayName:'Nuevo cliente'};await post({...moving,action:'post',client_id:a.id},403);
await post({action:'comment',id:moving.id,body:'Comentario del nuevo cliente'});assert((await get()).comments.some(c=>c.post_id===moving.id&&c.body==='Comentario del nuevo cliente'));
identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
assert((await get()).comments.some(c=>c.post_id===moving.id&&c.body==='Comentario del cliente anterior'));
await post({...draft,title:'Con envío',status:'Borrador'});const withJob=(await get()).posts.find(p=>p.title==='Con envío');
for(const state of ['queued','scheduled','sent','error','cancelled']){sql.prepare("INSERT OR REPLACE INTO buffer_jobs(post_id,client_id,state,mode,snapshot,created_at,updated_at) VALUES(?,?,?,'manual','{}','now','now')").run(withJob.id,a.id,state);await post({...withJob,action:'post',client_id:b.id},409);}
assert.equal((await get()).posts.find(p=>p.id===withJob.id).client_id,a.id);
// A Buffer job created after validation must also prevent the move.
sql.prepare('DELETE FROM buffer_jobs WHERE post_id=?').run(withJob.id);const movePrepare=db.prepare;db.prepare=q=>{const statement=movePrepare(q),bind=statement.bind;statement.bind=function(...args){const bound=bind.apply(this,args);if(q.startsWith('UPDATE posts SET title')){const run=bound.run;bound.run=async()=>{sql.prepare("INSERT INTO buffer_jobs(post_id,client_id,state,mode,snapshot,created_at,updated_at) VALUES(?,?,'error','manual','{}','now','now')").run(withJob.id,a.id);return run.call(bound);};}return bound;};return statement;};
await post({...withJob,action:'post',client_id:b.id},409);db.prepare=movePrepare;assert.equal((await get()).posts.find(p=>p.id===withJob.id).client_id,a.id);
console.log('Passed: owner-only reassignment, active target validation, draft reset, stale versions, feedback isolation and concurrent Buffer protection.');
await post({action:'member',email:'named@example.com',role:'client',client_id:b.id,name:'Ana López'});assert.equal((await get()).members.find(m=>m.email==='named@example.com').name,'Ana López');
identity={userId:'named',email:'named@example.com',displayName:'named@example.com'};const namedView=await get();assert.equal(namedView.userName,'Ana López');assert.equal(namedView.ownerName,undefined);
await post({action:'comment',id:moving.id,body:'Comentario con nombre'});await post({action:'ownerName',name:'Intruso'},403);assert.equal((await get()).comments.find(c=>c.body==='Comentario con nombre').author,'Ana López');
identity={userId:'owner',email:'owner@example.com',displayName:'owner@example.com'};await post({action:'ownerName',name:'Blau Admin'});await post({action:'comment',id:moving.id,body:'Respuesta del administrador'});
let ownerView=await get();assert.equal(ownerView.ownerName,'Blau Admin');assert.equal(ownerView.userName,'Blau Admin');assert.equal(ownerView.comments.find(c=>c.body==='Respuesta del administrador').author,'Blau Admin');
assert.equal(sql.prepare("SELECT author FROM comments WHERE body='Comentario con nombre'").get().author,'named@example.com');
await post({action:'member',email:'named@example.com',role:'client',client_id:b.id,name:'Ana María'});assert.equal((await get()).comments.find(c=>c.body==='Comentario con nombre').author,'Ana María');
identity={userId:'named',email:'named@example.com',displayName:'named@example.com'};assert.equal((await get()).comments.find(c=>c.body==='Respuesta del administrador').author,'Blau Admin');identity={userId:'owner',email:'owner@example.com',displayName:'owner@example.com'};
const namedBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.equal(namedBackup.owner_name,'Blau Admin');assert.equal(namedBackup.members.find(m=>m.email==='named@example.com').name,'Ana María');
console.log('Passed: member and administrator names, owner-only naming, names shown in comments for every role, stored emails unchanged and names kept in backups.');
const before=welcomes.length;const welcomeResult=await post({action:'member',email:'welcome@example.com',role:'collaborator',client_id:a.id,name:'Luis Gil'});assert.equal(welcomeResult.welcome,'sent');assert.equal(welcomeResult.invite,'sent');assert.equal(globalThis.__invited.at(-1),'welcome@example.com');const invitedBefore=globalThis.__invited.length;assert.equal(welcomes.length,before+1);assert.deepEqual(welcomes.at(-1),{name:'Luis Gil',email:'welcome@example.com',role:'collaborator',permissions:['posts_edit','posts_send'],brand:a.name});
assert.equal((await post({action:'member',email:'welcome@example.com',role:'collaborator',client_id:a.id,name:'Luis G.'})).welcome,undefined);assert.equal(globalThis.__invited.length,invitedBefore);assert.equal(welcomes.length,before+1);
assert.equal((await post({action:'welcome',email:'welcome@example.com'})).welcome,'sent');assert.equal(welcomes.at(-1).name,'Luis G.');await post({action:'welcome',email:'nobody@example.com'},404);
identity={userId:'named',email:'named@example.com',displayName:'named@example.com'};await post({action:'welcome',email:'welcome@example.com'},403);identity={userId:'owner',email:'owner@example.com',displayName:'owner@example.com'};
console.log('Passed: welcome email only for new accesses, owner-only resend and role/brand passed to the template.');

// Internal notes: only owner and team write or read them.
const as=(email,fn)=>async(...a)=>{const prev=identity;identity={userId:email,email,displayName:email};try{return await fn(...a);}finally{identity=prev;}};
await post({action:'member',email:'team2@example.com',role:'team',name:'Marta'});await post({action:'member',email:'collab2@example.com',role:'collaborator',client_id:b.id});
await post({action:'comment',id:moving.id,body:'Nota secreta del admin',internal:true});await as('team2@example.com',post)({action:'comment',id:moving.id,body:'Nota secreta del equipo',internal:true});
assert.equal(sql.prepare("SELECT internal FROM comments WHERE body='Nota secreta del admin'").get().internal,1);assert.equal(sql.prepare("SELECT internal FROM comments WHERE body='Comentario con nombre'").get().internal,0);
assert.ok((await get()).comments.some(c=>c.body==='Nota secreta del equipo'&&c.internal===1));assert.ok((await as('team2@example.com',get)()).comments.some(c=>c.body==='Nota secreta del admin'));
for(const email of ['named@example.com','collab2@example.com']){const view=await as(email,get)();assert.ok(view.comments.length>0);assert.ok(!view.comments.some(c=>c.internal),email);await as(email,post)({action:'comment',id:moving.id,body:'Intento',internal:true},403);}
assert.ok(!(await get(200,b.id)).comments.some(c=>c.internal),'preview hides internal notes');
const internalPreview=await api.POST(new Request('https://test.local/api/workspace?preview='+b.id,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify({action:'comment',id:moving.id,body:'Desde vista previa',internal:true})}));assert.equal(internalPreview.status,403);
assert.equal(sql.prepare("SELECT COUNT(*) n FROM comments WHERE body IN ('Intento','Desde vista previa')").get().n,0);
console.log('Passed: internal notes written by owner and team, hidden from clients, collaborators and client preview.');
// Key dates: staff manage them, scoped roles see global dates and their brand only.
await post({action:'keyDate',title:'Aniversario agencia',date:'2026-11-20',yearly:true});await post({action:'keyDate',title:'Lanzamiento B',date:'2026-11-12',client_id:b.id});await as('team2@example.com',post)({action:'keyDate',title:'Feria A',date:'2026-11-05',client_id:a.id});
await post({action:'keyDate',title:'Mal',date:'2026-02-30'},400);await post({action:'keyDate',title:'',date:'2026-02-01'},400);await post({action:'keyDate',title:'X',date:'2026-02-01',client_id:'nope'},404);
let kd=(await get()).keyDates;assert.equal(kd.length,3);assert.equal(kd.find(k=>k.title==='Aniversario agencia').yearly,1);
for(const email of ['named@example.com','collab2@example.com']){assert.deepEqual((await as(email,get)()).keyDates.map(k=>k.title).sort(),['Aniversario agencia','Lanzamiento B']);await as(email,post)({action:'keyDate',title:'No',date:'2026-11-01'},403);await as(email,post)({action:'deleteKeyDate',id:kd[0].id},403);}
assert.deepEqual((await get(200,b.id)).keyDates.map(k=>k.title).sort(),['Aniversario agencia','Lanzamiento B']);
const launch=kd.find(k=>k.title==='Lanzamiento B');await post({action:'keyDate',id:launch.id,title:'Lanzamiento B (nuevo)',date:'2026-11-13',client_id:b.id});assert.equal((await get()).keyDates.find(k=>k.id===launch.id).date,'2026-11-13');
await post({action:'keyDate',id:'missing',title:'X',date:'2026-11-13'},404);await post({action:'deleteKeyDate',id:'missing'},404);
const feria=kd.find(k=>k.title==='Feria A');await post({action:'deleteKeyDate',id:feria.id});await post({action:'keyDate',title:'Feria A',date:'2026-11-05',client_id:a.id});
console.log('Passed: key dates created, edited and deleted by staff only, validated, and scoped to global plus own brand for clients, collaborators and preview.');
// Backups keep internal notes and key dates.
const fullBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.equal(fullBackup.key_dates.length,3);assert.ok(fullBackup.comments.some(c=>c.internal===1));
await post({action:'import',backup:fullBackup},400);
for(const t of ['project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();
await post({action:'import',backup:fullBackup});
assert.deepEqual(sql.prepare('SELECT id,client_id,date,title,yearly FROM key_dates ORDER BY id').all().map(r=>({...r})),fullBackup.key_dates.map(({created_at,org_id,...r})=>r).sort((x,y)=>x.id.localeCompare(y.id)));
assert.equal(sql.prepare('SELECT COUNT(*) n FROM comments WHERE internal=1').get().n,fullBackup.comments.filter(c=>c.internal===1).length);
assert.ok(!(await as('named@example.com',get)()).comments.some(c=>c.internal));
const legacy={...fullBackup};delete legacy.key_dates;for(const t of ['reviews','comments','posts','members','key_dates','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:legacy});assert.equal(sql.prepare('SELECT COUNT(*) n FROM key_dates').get().n,0);
console.log('Passed: backups export and import internal notes and key dates, and older backups without key dates still import.');
// The Buffer music option only applies to Instagram reels and survives backups.
await post({action:'client',name:'Música',color:'#123456'});const musicClient=(await get()).clients.find(c=>c.name==='Música');
await post({action:'post',client_id:musicClient.id,title:'Reel sin música',copy:'',channel:'Instagram',format:'Reel',date:'2030-01-10T10:00',status:'Borrador',asset:'',buffer_music:1});
await post({action:'post',client_id:musicClient.id,title:'Historia con música',copy:'',channel:'Instagram',format:'Historia',date:'2030-01-10T10:00',status:'Borrador',asset:'',buffer_music:1});
let musicPosts=(await get()).posts.filter(p=>p.client_id===musicClient.id);assert.equal(musicPosts.find(p=>p.title==='Reel sin música').buffer_music,1);assert.equal(musicPosts.find(p=>p.title==='Historia con música').buffer_music,0);
const musicReel=musicPosts.find(p=>p.title==='Reel sin música');await post({...musicReel,action:'post',buffer_music:0});assert.equal((await get()).posts.find(p=>p.id===musicReel.id).buffer_music,0);await post({...musicReel,action:'post',updated_at:(await get()).posts.find(p=>p.id===musicReel.id).updated_at,buffer_music:1});
await post({action:'post',client_id:musicClient.id,title:'Reel con portada',copy:'',channel:'Instagram',format:'Reel',date:'2030-01-11T10:00',status:'Borrador',asset:'',cover_offset:2500});await post({action:'post',client_id:musicClient.id,title:'Imagen con portada',copy:'',channel:'Instagram',format:'Imagen',date:'2030-01-11T10:00',status:'Borrador',asset:'',cover_offset:2500});
await post({action:'post',client_id:musicClient.id,title:'Reel sin Buffer',copy:'',channel:'Instagram',format:'Reel',date:'2030-01-12T10:00',status:'Borrador',asset:'',no_buffer:1});await post({action:'post',client_id:musicClient.id,title:'Artículo sin Buffer',copy:'',channel:'LinkedIn',format:'Artículo',date:'2030-01-12T10:00',status:'Borrador',asset:'',no_buffer:1});
{const ps=(await get()).posts.filter(p=>p.client_id===musicClient.id);assert.equal(ps.find(p=>p.title==='Reel con portada').cover_offset,2500);assert.equal(ps.find(p=>p.title==='Reel sin Buffer').no_buffer,1);assert.equal(ps.find(p=>p.title==='Artículo sin Buffer').no_buffer,0);assert.equal(ps.find(p=>p.title==='Imagen con portada').cover_offset,0);}
const musicBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();for(const t of ['project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:musicBackup});assert.equal(sql.prepare('SELECT buffer_music FROM posts WHERE id=?').get(musicReel.id).buffer_music,1);assert.equal(sql.prepare("SELECT cover_offset FROM posts WHERE title='Reel con portada'").get().cover_offset,2500);assert.equal(sql.prepare("SELECT no_buffer FROM posts WHERE title='Reel sin Buffer'").get().no_buffer,1);
console.log('Passed: Buffer music option stored only for Instagram reels and kept in backups.');
// Projects: sections per client, staff-only management, client visibility, reviews and backups.
await post({action:'client',name:'Proyectos SA',color:'#13dbfb'});let pc=(await get()).clients.find(c=>c.name==='Proyectos SA');
assert.deepEqual(JSON.parse(pc.profile).sections,{social:true,projects:true},'Sections default to both');
await post({action:'member',email:'cli@proy.es',role:'client',client_id:pc.id});await post({action:'member',email:'col@proy.es',role:'collaborator',client_id:pc.id});await post({action:'member',email:'team@proy.es',role:'team'});
const cli=(fn)=>as('cli@proy.es',fn),col=(fn)=>as('col@proy.es',fn),team=(fn)=>as('team@proy.es',fn);
const phases=[{id:'f1',name:'Diseño',start:'2030-01-01',end:'2030-01-20',milestone:'Diseño aprobado'},{id:'f2',name:'Producción',start:'2030-01-21',end:'2030-02-20',milestone:''}];
await cli(post)({action:'project',client_id:pc.id,name:'Empaques',phases},403);await col(post)({action:'project',client_id:pc.id,name:'Empaques',phases},403);
await post({action:'project',client_id:pc.id,name:'',phases},400);await post({action:'project',client_id:pc.id,name:'X',phases:[]},400);await post({action:'project',client_id:pc.id,name:'X',phases:[{id:'a',name:'A',start:'2030-02-01',end:'2030-01-01'}]},400);
const created=await team(post)({action:'project',client_id:pc.id,name:'Empaques café',template:'pack',viewer:'pack',summary:'Cajas nuevas',phases,fields:[{name:'Material',type:'Lista',value:'Cartón',visible:true},{name:'Proveedor',type:'Texto',value:'Imprenta Secreta',visible:false}],tasks:[{title:'Arte caja',phase_id:'f1',deliverable:true,visible:true,views:['Arte plano','Inventada'],links:'https://drive.google.com/file/d/abc/view',column_key:'review'},{title:'Nota solo equipo',phase_id:'f1',visible:false},{title:'Enviar logos',phase_id:'f1',client_task:true,visible:true,column_key:'wait'}]});
assert.ok(created.id);let all=await get();const proj=all.projects.find(p=>p.id===created.id);assert.equal(all.projectTasks.filter(t=>t.project_id===proj.id).length,3);
const arte=all.projectTasks.find(t=>t.title==='Arte caja'),hidden=all.projectTasks.find(t=>t.title==='Nota solo equipo'),logos=all.projectTasks.find(t=>t.title==='Enviar logos');assert.deepEqual(JSON.parse(arte.views),['Arte plano'],'Unknown views are dropped');
let mine=await cli(get)();assert.equal(mine.projects.length,1);assert.deepEqual(JSON.parse(mine.projects[0].fields).map(f=>f.name),['Material'],'Hidden fields stay with the team');assert.ok(!mine.projectTasks.some(t=>t.id===hidden.id),'Hidden tasks stay with the team');
assert.equal((await as('named@example.com',get)()).projects?.length??0,0,'Other brands never see the project');
await post({action:'taskComment',id:hidden.id,body:'Interna',internal:true});await post({action:'taskComment',id:arte.id,body:'Nota del equipo',internal:true});await post({action:'taskComment',id:arte.id,body:'Mirad el arte'});
mine=await cli(get)();assert.deepEqual(mine.projectComments.map(c=>c.body),['Mirad el arte'],'Internal notes and hidden-task comments stay private');
await cli(post)({action:'taskComment',id:hidden.id,body:'hola'},404);await cli(post)({action:'taskComment',id:arte.id,body:'x',internal:true},403);await cli(post)({action:'taskComment',id:arte.id,body:'¿Podemos cambiar el color?'});
mine=await cli(get)();const cc=mine.projectComments.find(c=>c.body==='¿Podemos cambiar el color?'),tc=mine.projectComments.find(c=>c.body==='Mirad el arte');assert.equal(cc.mine,true);assert.ok(!tc.mine);
await cli(post)({action:'taskCommentEdit',id:tc.id,body:'hack'},403);await cli(post)({action:'taskCommentEdit',id:cc.id,body:''},400);await cli(post)({action:'taskCommentEdit',id:cc.id,body:'¿Y en azul?'});
const ed=(await get()).projectComments.find(c=>c.id===cc.id);assert.equal(ed.body,'¿Y en azul?');assert.ok(ed.edited_at);assert.equal(ed.mine,false,'Only the author sees the edit button');
const tnote=(await get()).projectComments.find(c=>c.body==='Nota del equipo');await cli(post)({action:'taskCommentEdit',id:tnote.id,body:'x'},404);await team(post)({action:'taskCommentEdit',id:tnote.id,body:'x'},403);await post({action:'taskCommentEdit',id:tnote.id,body:'Nota editada'});
await cli(post)({action:'task',id:arte.id,updated_at:arte.updated_at,title:'Hack',phase_id:'f1'},403);await cli(post)({action:'moveTask',id:arte.id,updated_at:arte.updated_at,column_key:'done'},403);await col(post)({action:'taskReview',id:arte.id,updated_at:arte.updated_at,decision:'Aprobado'},403);
await cli(post)({action:'taskReview',id:arte.id,updated_at:arte.updated_at,decision:'Cambios solicitados',body:''},400);await cli(post)({action:'taskReview',id:logos.id,updated_at:logos.updated_at,decision:'Aprobado'},400);
await cli(post)({action:'taskReview',id:arte.id,updated_at:arte.updated_at,decision:'Cambios solicitados',body:'Más grande el logo'});all=await get();let arte2=all.projectTasks.find(t=>t.id===arte.id);assert.equal(arte2.column_key,'doing');assert.equal(all.projectReviews.find(r=>r.task_id===arte.id).decision,'Cambios solicitados');
await post({action:'moveTask',id:arte.id,updated_at:arte.updated_at,column_key:'review'},409);await post({action:'moveTask',id:arte.id,updated_at:arte2.updated_at,column_key:'review'});arte2=(await get()).projectTasks.find(t=>t.id===arte.id);
await cli(post)({action:'taskReview',id:arte.id,updated_at:arte2.updated_at,decision:'Aprobado'});arte2=(await get()).projectTasks.find(t=>t.id===arte.id);assert.equal(arte2.column_key,'done');assert.ok(arte2.done_at);
await col(post)({action:'taskSent',id:logos.id,updated_at:logos.updated_at},403);await cli(post)({action:'taskSent',id:logos.id,updated_at:logos.updated_at});assert.equal((await get()).projectTasks.find(t=>t.id===logos.id).column_key,'review');
await post({action:'task',project_id:proj.id,title:'Nueva',phase_id:'nope',due:'2030-02-30'},400);await post({action:'task',project_id:proj.id,title:'Nueva',phase_id:'f2',checklist:[{text:'Uno',done:true}],links:'javascript:alert(1)'},400);await post({action:'task',project_id:proj.id,title:'Nueva',phase_id:'f2',checklist:[{text:'Uno',done:true}],visible:true});
all=await get();const nueva=all.projectTasks.find(t=>t.title==='Nueva');assert.equal(nueva.phase_id,'f2');assert.equal(nueva.position,3);
await post({action:'project',id:proj.id,updated_at:proj.updated_at,name:'Empaques café',phases:[phases[0]]},409);
await post({action:'project',id:proj.id,updated_at:'old',name:'Empaques café',phases},409);
// Sections: only the owner changes them; hiding a section hides its data and blocks its actions.
const prof=JSON.parse(pc.profile);await team(post)({action:'client',id:pc.id,name:pc.name,color:pc.color,profile:{...prof,sections:{social:true,projects:false}}},403);
await post({action:'client',id:pc.id,name:pc.name,color:pc.color,profile:{...prof,sections:{social:false,projects:false}}},400);
await post({action:'post',client_id:pc.id,title:'Post visible',copy:'',channel:'Instagram',format:'Imagen',date:'2030-01-10T10:00',status:'En revisión',asset:''});
await post({action:'client',id:pc.id,name:pc.name,color:pc.color,profile:{...prof,sections:{social:true,projects:false}}});
const pv=(await get()).posts.find(p=>p.title==='Post visible');await cli(post)({action:'comment',id:pv.id,body:'Primer comentario'});let pcm=(await cli(get)()).comments.find(c=>c.body==='Primer comentario');assert.equal(pcm.mine,true);
await team(post)({action:'editComment',id:pcm.id,body:'x'},403);await cli(post)({action:'editComment',id:pcm.id,body:'Comentario corregido'});pcm=(await get()).comments.find(c=>c.id===pcm.id);assert.equal(pcm.body,'Comentario corregido');assert.ok(pcm.edited_at);
await post({action:'comment',id:pv.id,body:'Interna',internal:true});const intc=(await get()).comments.find(c=>c.body==='Interna'&&c.post_id===pv.id);await cli(post)({action:'editComment',id:intc.id,body:'x'},404);await post({action:'editComment',id:intc.id,body:'Interna corregida'});
assert.ok(!(await get(200,pc.id)).comments.some(c=>c.mine),'Preview never offers editing');
mine=await cli(get)();assert.equal(mine.projects.length,0);assert.equal(mine.projectTasks.length,0);assert.ok(mine.posts.length>0);await cli(post)({action:'taskComment',id:arte.id,body:'x'},403);
assert.equal((await get(200,pc.id)).projects.length,0,'Preview follows the client sections');
await post({action:'client',id:pc.id,name:pc.name,color:pc.color,profile:{...prof,sections:{social:false,projects:true}}});
mine=await cli(get)();assert.equal(mine.posts.length,0);assert.equal(mine.comments.length,0);assert.equal(mine.projects.length,1);const vp=mine.posts;
const anyPost=(await get()).posts.find(p=>p.client_id===pc.id);await cli(post)({action:'comment',id:anyPost.id,body:'hola'},403);await cli(post)({action:'editComment',id:pcm.id,body:'y'},403);await col(post)({action:'post',client_id:pc.id,title:'X',copy:'',channel:'Instagram',format:'Imagen',date:'2030-01-10T10:00',status:'Borrador',asset:''},403);
assert.equal((await team(get)()).projects.length>=1,true,'The team always sees every project');
console.log('Passed: authors edit only their own comments and task comments, hidden/internal ones stay out of reach, and the edit is marked. Projects created by staff with templates, fields and tasks, hidden tasks/fields/internal notes kept from clients, client reviews and sent tasks, optimistic versions, and per-client sections enforced in the Worker.');
// Project notes: staff only, sensitive data encrypted at rest and revealed on demand.
await post({action:'projectNote',project_id:proj.id,title:'Hosting',body:'Panel en Raiola',secret:'usuario: luster\nclave: S3creta!'});
let nt=(await get()).projectNotes.find(n=>n.title==='Hosting');assert.equal(nt.body,'Panel en Raiola');assert.equal(nt.has_secret,1);assert.equal(nt.secret,undefined,'The secret never travels with the workspace');
const rawSecret=sql.prepare('SELECT secret FROM project_notes WHERE id=?').get(nt.id).secret;assert.ok(rawSecret.startsWith('v1.')&&!rawSecret.includes('S3creta'),'Stored encrypted');
assert.equal((await post({action:'revealProjectNote',id:nt.id})).secret,'usuario: luster\nclave: S3creta!');assert.equal((await team(post)({action:'revealProjectNote',id:nt.id})).secret,'usuario: luster\nclave: S3creta!');
{const ow=await get();const views=ow.projectNoteViews.filter(v=>v.note_id===nt.id);assert.equal(views.length,2,'Each reveal is logged');assert.deepEqual(views.map(v=>v.email).sort(),['owner@example.com','team@proy.es']);assert.equal((await team(get)()).projectNoteViews,undefined,'Only the owner sees the log');}
assert.deepEqual((await cli(get)()).projectNotes,[],'Clients receive no hidden notes');assert.equal((await col(get)()).projectNotes,undefined,'Collaborators never receive notes');await cli(post)({action:'revealProjectNote',id:nt.id},404);await col(post)({action:'revealProjectNote',id:nt.id},403);
for(const who of [cli,col]){assert.equal((await who(get)()).projectNoteViews,undefined);await who(post)({action:'projectNote',project_id:proj.id,title:'x'},403);await who(post)({action:'deleteProjectNote',id:nt.id},403);}
assert.deepEqual((await get(200,pc.id)).projectNotes,[],'Preview hides hidden notes');const pvn=await api.POST(new Request('https://test.local/api/workspace?preview='+pc.id,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify({action:'revealProjectNote',id:nt.id})}));assert.equal(pvn.status,403);
await team(post)({action:'projectNote',id:nt.id,updated_at:nt.updated_at,title:'Hosting y dominio',body:'Panel en Raiola · dominio en Dinahosting'});nt=(await get()).projectNotes.find(n=>n.id===nt.id);assert.equal(nt.title,'Hosting y dominio');assert.equal((await post({action:'revealProjectNote',id:nt.id})).secret,'usuario: luster\nclave: S3creta!','Editing without a new secret keeps it');
await post({action:'projectNote',id:nt.id,updated_at:'old',title:'x'},409);await post({action:'projectNote',project_id:proj.id,title:''},400);await post({action:'projectNote',project_id:'nope',title:'x'},404);
await post({action:'projectNote',project_id:proj.id,title:'Borrar',secret:'x'});let del=(await get()).projectNotes.find(n=>n.title==='Borrar');await post({action:'projectNote',id:del.id,updated_at:del.updated_at,title:'Borrar',secret:''});assert.equal((await get()).projectNotes.find(n=>n.id===del.id).has_secret,0);await post({action:'revealProjectNote',id:del.id});await team(post)({action:'deleteProjectNote',id:del.id});assert.ok(!(await get()).projectNotes.some(n=>n.id===del.id));assert.equal(sql.prepare('SELECT COUNT(*) n FROM project_note_views WHERE note_id=?').get(del.id).n,0,'Deleting a note deletes its log');
env.INTEGRATION_ENCRYPTION_KEY='';await post({action:'projectNote',project_id:proj.id,title:'Sin clave',secret:'x'},500);await post({action:'projectNote',project_id:proj.id,title:'Sin secreto',body:'ok'});env.INTEGRATION_ENCRYPTION_KEY='ab'.repeat(32);
// Notes marked visible reach the client of that brand (never collaborators); the client can reveal them and it is logged.
assert.equal(nt.visible,0,'Notes start hidden');nt=(await get()).projectNotes.find(n=>n.id===nt.id);await post({action:'projectNote',id:nt.id,updated_at:nt.updated_at,title:nt.title,body:nt.body,visible:true});
{const cn=(await cli(get)()).projectNotes;assert.equal(cn.length,1);assert.equal(cn[0].id,nt.id);assert.equal(cn[0].visible,1);assert.equal(cn[0].secret,undefined);assert.equal((await cli(post)({action:'revealProjectNote',id:nt.id})).secret,'usuario: luster\nclave: S3creta!','The client reveals a visible note');
 assert.ok((await get()).projectNoteViews.some(v=>v.note_id===nt.id&&v.email==='cli@proy.es'),'The client reveal is logged');
 assert.equal((await col(get)()).projectNotes,undefined);await col(post)({action:'revealProjectNote',id:nt.id},403);assert.equal((await get(200,pc.id)).projectNotes.length,1,'Preview shows visible notes');
 const pr2=await api.POST(new Request('https://test.local/api/workspace?preview='+pc.id,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify({action:'revealProjectNote',id:nt.id})}));assert.equal(pr2.status,403,'Preview never decrypts');
 const hid=(await get()).projectNotes.find(n=>n.title==='Sin secreto');assert.equal(hid.visible,0);assert.ok(!(await cli(get)()).projectNotes.some(n=>n.id===hid.id));await cli(post)({action:'projectNote',id:nt.id,updated_at:(await get()).projectNotes.find(n=>n.id===nt.id).updated_at,title:'x',visible:false},403);
 nt=(await get()).projectNotes.find(n=>n.id===nt.id);await post({action:'projectNote',id:nt.id,updated_at:nt.updated_at,title:nt.title,body:nt.body});assert.equal((await get()).projectNotes.find(n=>n.id===nt.id).visible,1,'Editing without the flag keeps it');nt=(await get()).projectNotes.find(n=>n.id===nt.id);}
// Link fields must be complete web addresses.
await post({action:'project',id:proj.id,updated_at:(await get()).projects.find(x=>x.id===proj.id).updated_at,name:proj.name,phases:JSON.parse(proj.phases),fields:[{name:'Dominio',type:'Enlace',value:'javascript:alert(1)',visible:true}]},400);
{const pr=(await get()).projects.find(x=>x.id===proj.id);await post({action:'project',id:proj.id,updated_at:pr.updated_at,name:pr.name,phases:JSON.parse(pr.phases),fields:[...JSON.parse(pr.fields),{name:'Web',type:'Enlace',value:'luster.es',visible:true}]});const f=JSON.parse((await get()).projects.find(x=>x.id===proj.id).fields).find(x=>x.name==='Web');assert.equal(f.value,'https://luster.es','A bare domain gets https://');}
console.log('Passed: project notes managed by owner and team, visible ones shown to the client (revealable and logged) but never to collaborators or decrypted in preview, every reveal logged for the owner, sensitive data encrypted at rest and revealed on demand, kept on edit, hidden notes kept from clients, collaborators and preview.');
// Projects survive backups and client deletion removes them.
const projBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.equal(projBackup.projects.length,1);assert.equal(projBackup.project_tasks.length,4);assert.ok(projBackup.project_reviews.length>=2);assert.equal(projBackup.project_notes.length,2);assert.ok(projBackup.project_notes.every(n=>!n.secret.includes('S3creta')));assert.ok(projBackup.project_note_views.length>=3);
for(const t of ['project_note_views','project_notes','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:projBackup});
const after=await get();assert.equal(after.projects.length,1);assert.equal(after.projectNoteViews.length,projBackup.project_note_views.length,'The log survives the backup');assert.equal((await post({action:'revealProjectNote',id:nt.id})).secret,'usuario: luster\nclave: S3creta!','Notes survive the backup');assert.equal(after.projectNotes.find(n=>n.id===nt.id).visible,1,'Visibility survives the backup');assert.equal(after.projectTasks.length,4);assert.equal(after.projectComments.length,projBackup.project_comments.length);assert.deepEqual(JSON.parse(after.clients.find(c=>c.id===pc.id).profile).sections,{social:false,projects:true});
const broken={...projBackup,project_tasks:[{...projBackup.project_tasks[0],project_id:'nope'}]};for(const t of ['project_note_views','project_notes','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:broken},400);await post({action:'import',backup:projBackup});
await post({action:'deleteProject',id:proj.id,confirmName:'otro'},400);await team(post)({action:'deleteProject',id:proj.id,confirmName:'Empaques café'},403);
pc=(await get()).clients.find(c=>c.id===pc.id);await post({action:'deleteClient',id:pc.id,confirmName:pc.name});for(const t of ['projects','project_tasks','project_comments','project_reviews','project_notes','project_note_views'])assert.equal(sql.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n,0,t+' removed with the client');
console.log('Passed: projects, tasks, comments and reviews kept in backups, invalid project backups rejected, project deletion owner-only, and client deletion removes its projects.');
// A collaborator can be assigned several brands; each brand keeps its own sections.
await post({action:'client',name:'Marca X',color:'#111111'});await post({action:'client',name:'Marca Y',color:'#222222'});await post({action:'client',name:'Marca Z',color:'#333333'});
const [mx,my,mz]=['Marca X','Marca Y','Marca Z'].map(n=>sqlClients().find(c=>c.name===n));function sqlClients(){return sql.prepare('SELECT * FROM clients').all();}
await post({action:'client',id:my.id,name:my.name,color:my.color,profile:{sections:{social:false,projects:true}}});
const multi=(fn)=>as('multi@marcas.es',fn);
await post({action:'member',email:'multi@marcas.es',role:'collaborator',client_ids:[]},400);
await post({action:'member',email:'multi@marcas.es',role:'collaborator',client_ids:[mx.id,'no-existe']},400);
await post({action:'member',email:'multi@marcas.es',role:'collaborator',client_ids:[mx.id,my.id,mx.id],name:'Multi'});
assert.match(welcomes.at(-1).brand,/Marca X, Marca Y|Marca Y, Marca X/);
let mm=(await get()).members.find(m=>m.email==='multi@marcas.es');assert.equal(mm.client_id,mx.id);assert.deepEqual(mm.client_ids,[mx.id,my.id]);
const postX={action:'post',client_id:mx.id,title:'En X',copy:'',channel:'Instagram',format:'Imagen',date:'2030-02-01T10:00',status:'Borrador',asset:''};
await multi(post)(postX);await multi(post)({...postX,client_id:my.id,title:'En Y'},403);await multi(post)({...postX,client_id:mz.id,title:'En Z'},403);
await post({...postX,client_id:mz.id,title:'Solo Z'});await post({action:'project',client_id:my.id,name:'Web Y',phases});await post({action:'project',client_id:mz.id,name:'Web Z',phases});
let seen=await multi(get)();assert.deepEqual(seen.clients.map(c=>c.id),[mx.id,my.id]);assert.deepEqual(seen.posts.map(p=>p.title),['En X']);assert.deepEqual(seen.projects.map(p=>p.name),['Web Y']);assert.equal(seen.members.length,0);
const zPost=(await get()).posts.find(p=>p.title==='Solo Z');await multi(post)({action:'comment',id:zPost.id,body:'x'},403);
await post({action:'member',email:'multi@marcas.es',role:'collaborator',client_ids:[mz.id,mx.id],name:'Multi'});seen=await multi(get)();assert.deepEqual(seen.clients.map(c=>c.id).sort(),[mx.id,mz.id].sort());assert.deepEqual(seen.posts.map(p=>p.title).sort(),['En X','Solo Z']);assert.deepEqual(seen.projects.map(p=>p.name),['Web Z']);
await multi(post)({action:'comment',id:zPost.id,body:'Comentario en Z'});
// Clients stay on one brand even if a list is sent.
await post({action:'member',email:'uno@marcas.es',role:'client',client_id:mx.id,client_ids:[mx.id,mz.id]});assert.deepEqual((await as('uno@marcas.es',get)()).clients.map(c=>c.id),[mx.id]);
// Backups keep the extra brands; deleting the main brand moves the collaborator to the next one.
const mb=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.deepEqual(mb.member_clients.map(r=>r.client_id),[mx.id]);
sql.prepare("INSERT INTO members(email,role,client_id) VALUES('viejo@marcas.es','client',?)").run(mz.id);await post({action:'deleteClient',id:mz.id,confirmName:'Marca Z'});assert.equal(sql.prepare("SELECT COUNT(*) n FROM members WHERE email='viejo@marcas.es'").get().n,0,'Las filas antiguas de la marca no bloquean el borrado');mm=(await get()).members.find(m=>m.email==='multi@marcas.es');assert.equal(mm.client_id,mx.id);assert.deepEqual(mm.client_ids,[mx.id]);assert.equal(sql.prepare('SELECT COUNT(*) n FROM membership_clients mc JOIN memberships ms ON ms.id=mc.membership_id WHERE ms.org_id=\'org_blau\'').get().n,0);
await post({action:'removeMember',email:'multi@marcas.es'});await post({action:'member',email:'multi@marcas.es',role:'collaborator',client_ids:[my.id,mx.id]});await post({action:'removeMember',email:'multi@marcas.es'});assert.equal(sql.prepare('SELECT COUNT(*) n FROM membership_clients mc JOIN memberships ms ON ms.id=mc.membership_id WHERE ms.org_id=\'org_blau\'').get().n,0);
for(const t of ['member_clients','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:{...mb,member_clients:[...mb.member_clients,{email:'nadie@x.es',client_id:mx.id}]}});
mm=(await get()).members.find(m=>m.email==='multi@marcas.es');assert.deepEqual(mm.client_ids,[mz.id,mx.id]);assert.equal(sql.prepare('SELECT COUNT(*) n FROM membership_clients mc JOIN memberships ms ON ms.id=mc.membership_id WHERE ms.org_id=\'org_blau\'').get().n,1,'Rows for unknown collaborators are skipped');
console.log('Passed: collaborators with several brands see and edit only those brands, each brand keeps its own sections, backups keep the extra brands, and deleting a brand or the access cleans them up.');
// Collaborator profiles: each permission is enforced in the Worker.
await post({action:'client',name:'Marca P',color:'#444444'});await post({action:'client',name:'Marca Q',color:'#555555'});const mp=sqlClients().find(c=>c.name==='Marca P'),mq=sqlClients().find(c=>c.name==='Marca Q');
const L=(fn)=>as('lector@p.es',fn),P=(fn)=>as('productor@p.es',fn),K=(fn)=>as('coord@p.es',fn),R=(fn)=>as('redactor@p.es',fn);
await post({action:'member',email:'lector@p.es',role:'collaborator',client_id:mp.id,permissions:['bogus']},400);
await post({action:'member',email:'lector@p.es',role:'collaborator',client_id:mp.id,permissions:[]});
await post({action:'member',email:'redactor@p.es',role:'collaborator',client_id:mp.id});
await post({action:'member',email:'productor@p.es',role:'collaborator',client_id:mp.id,permissions:['posts_edit','posts_send','tasks_board','tasks_edit','tasks_review']});
await post({action:'member',email:'coord@p.es',role:'collaborator',client_ids:[mp.id],permissions:['posts_send','tasks_edit','internal_notes','key_dates','projects_edit']});
assert.deepEqual(JSON.parse(sql.prepare("SELECT ms.permissions FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE u.email='coord@p.es' AND ms.org_id='org_blau'").get().permissions),['posts_edit','posts_send','tasks_board','tasks_edit','internal_notes','key_dates','projects_edit'],'Dependent permissions are added');
assert.deepEqual((await L(get)()).permissions,[]);assert.deepEqual((await R(get)()).permissions,['posts_edit','posts_send'],'No stored permissions = Redactor');
await post({action:'member',email:'lector@p.es',role:'collaborator',client_id:mp.id,name:'Lector'});assert.deepEqual((await L(get)()).permissions,[],'Editing an access without permissions keeps them');
assert.ok((await get()).members.some(m=>m.email==='lector@p.es'&&m.permissions==='[]'));
// Posts: Lector only comments; sending to review needs posts_send.
const pp={action:'post',client_id:mp.id,title:'P1',copy:'',channel:'Instagram',format:'Imagen',date:'2030-03-01T10:00',status:'Borrador',asset:''};
await L(post)(pp,403);await R(post)(pp);let p1=(await get()).posts.find(x=>x.title==='P1');await L(post)({action:'comment',id:p1.id,body:'Lo veo bien'});
await post({action:'member',email:'redactor@p.es',role:'collaborator',client_id:mp.id,permissions:['posts_edit']});
await R(post)({...pp,id:p1.id,updated_at:p1.updated_at,status:'En revisión'},403);await R(post)({...pp,id:p1.id,updated_at:p1.updated_at,copy:'Nuevo copy'});p1=(await get()).posts.find(x=>x.title==='P1');
await P(post)({...pp,id:p1.id,updated_at:p1.updated_at,copy:'Nuevo copy',status:'En revisión'});assert.equal((await get()).posts.find(x=>x.title==='P1').status,'En revisión');
// Internal notes and key dates only for the coordinator, and only on their brands.
await post({action:'comment',id:p1.id,body:'Nota del equipo',internal:true});
assert.ok((await K(get)()).comments.some(c=>c.internal&&c.body==='Nota del equipo'));assert.ok(!(await P(get)()).comments.some(c=>c.internal));
await P(post)({action:'comment',id:p1.id,body:'x',internal:true},403);await K(post)({action:'comment',id:p1.id,body:'Nota del coordinador',internal:true});
const kn=(await get()).comments.find(c=>c.body==='Nota del coordinador');await K(post)({action:'editComment',id:kn.id,body:'Nota corregida'});
await P(post)({action:'keyDate',title:'Rebajas',date:'2030-01-07',client_id:mp.id},403);await K(post)({action:'keyDate',title:'Global',date:'2030-01-07'},403);await K(post)({action:'keyDate',title:'Otra',date:'2030-01-07',client_id:mq.id},403);
await K(post)({action:'keyDate',title:'Rebajas P',date:'2030-01-07',client_id:mp.id});const kdp=(await get()).keyDates.find(k=>k.title==='Rebajas P');await K(post)({action:'keyDate',id:kdp.id,title:'Rebajas P2',date:'2030-01-08',client_id:mp.id});
await post({action:'keyDate',title:'Global equipo',date:'2030-01-09'});const gk=(await get()).keyDates.find(k=>k.title==='Global equipo');await K(post)({action:'deleteKeyDate',id:gk.id},403);await K(post)({action:'deleteKeyDate',id:kdp.id});
// Projects: board and tasks for Productor, project editing for Coordinador, nobody deletes.
await K(post)({action:'project',client_id:mq.id,name:'Ajeno',phases},403);await P(post)({action:'project',client_id:mp.id,name:'Web P',phases},403);
await K(post)({action:'project',client_id:mp.id,name:'Web P',phases,fields:[{name:'Presupuesto',type:'Número',value:'900',visible:false}],tasks:[{title:'Oculta',phase_id:'f1',column_key:'todo',visible:false},{title:'Visible',phase_id:'f1',column_key:'todo',visible:true}]});
let wp=(await get()).projects.find(x=>x.name==='Web P');
assert.deepEqual((await L(get)()).projectTasks.filter(t=>t.project_id===wp.id).map(t=>t.title),['Visible']);assert.equal(JSON.parse((await L(get)()).projects.find(x=>x.id===wp.id).fields).length,0);
assert.deepEqual((await P(get)()).projectTasks.filter(t=>t.project_id===wp.id).map(t=>t.title).sort(),['Oculta','Visible']);assert.equal(JSON.parse((await P(get)()).projects.find(x=>x.id===wp.id).fields).length,0,'Hidden fields only for project editors');
assert.equal(JSON.parse((await K(get)()).projects.find(x=>x.id===wp.id).fields).length,1);
await K(post)({action:'project',id:wp.id,updated_at:wp.updated_at,name:'Web P v2',phases,fields:JSON.parse(wp.fields)});assert.ok((await get()).projects.some(x=>x.name==='Web P v2'));
await K(post)({action:'deleteProject',id:wp.id,confirmName:'Web P v2'},403);
const hid=(await get()).projectTasks.find(t=>t.title==='Oculta');
await L(post)({action:'task',project_id:wp.id,title:'Nueva',phase_id:'f1',column_key:'todo'},403);await L(post)({action:'moveTask',id:hid.id,column_key:'doing',updated_at:hid.updated_at},404);
await P(post)({action:'moveTask',id:hid.id,column_key:'doing',updated_at:hid.updated_at});let ht=(await get()).projectTasks.find(t=>t.id===hid.id);assert.equal(ht.column_key,'doing');
await post({action:'member',email:'productor@p.es',role:'collaborator',client_id:mp.id,permissions:['tasks_board','tasks_edit']});
await P(post)({action:'moveTask',id:hid.id,column_key:'review',updated_at:ht.updated_at},403);await P(post)({action:'task',id:hid.id,updated_at:ht.updated_at,title:'Oculta',phase_id:'f1',column_key:'review'},403);
await P(post)({action:'task',project_id:wp.id,title:'Creada por productor',phase_id:'f1',column_key:'todo'});await P(post)({action:'deleteTask',id:hid.id},403);
await P(post)({action:'taskComment',id:hid.id,body:'x',internal:true},403);await P(post)({action:'taskComment',id:hid.id,body:'Comentario en tarea oculta'});
await P(post)({action:'taskReview',id:hid.id,decision:'Aprobado',updated_at:ht.updated_at},403);
// Backups keep the permissions.
const pb=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.equal(pb.members.find(m=>m.email==='coord@p.es').permissions,JSON.stringify(['posts_edit','posts_send','tasks_board','tasks_edit','internal_notes','key_dates','projects_edit']));
for(const t of ['member_clients','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();await post({action:'import',backup:pb});
assert.deepEqual((await K(get)()).permissions,['posts_edit','posts_send','tasks_board','tasks_edit','internal_notes','key_dates','projects_edit']);assert.deepEqual((await L(get)()).permissions,[]);
console.log('Passed: collaborator profiles: Lector only views and comments, sending to review needs its own permission, internal notes and key dates only with permission and on their brands, board and tasks for Productor, project editing for Coordinador with hidden fields, nobody deletes, and permissions kept in backups.');
// Pending comments can be marked as resolved without replying.
await post({action:'client',name:'Marca R',color:'#666666'});const mr=sqlClients().find(c=>c.name==='Marca R');
await post({action:'member',email:'cli@r.es',role:'client',client_id:mr.id});await post({action:'member',email:'col@r.es',role:'collaborator',client_id:mr.id,permissions:[]});
const CR=(fn)=>as('cli@r.es',fn),CO=(fn)=>as('col@r.es',fn);
await post({action:'post',client_id:mr.id,title:'R1',copy:'',channel:'Instagram',format:'Imagen',date:'2030-04-01T10:00',status:'En revisión',asset:''});await post({action:'post',client_id:mr.id,title:'R2',copy:'',channel:'Instagram',format:'Imagen',date:'2030-04-02T10:00',status:'Borrador',asset:''});
const r1=(await get()).posts.find(x=>x.title==='R1'),r2=(await get()).posts.find(x=>x.title==='R2');
await CR(post)({action:'comment',id:r1.id,body:'¿Podemos cambiar la foto?'});await post({action:'comment',id:r1.id,body:'Nota',internal:true});
const unresolved=async()=>sql.prepare('SELECT COUNT(*) n FROM comments WHERE post_id=? AND resolved=0 AND internal=0').get(r1.id).n;
assert.equal(await unresolved(),1);
await L(post)({action:'resolveComments',id:r1.id},404);await CR(post)({action:'resolveComments',id:r2.id},404);await post({action:'resolveComments',id:'nope'},404);
await CO(post)({action:'resolveComments',id:r1.id});assert.equal(await unresolved(),0,'Even a Lector collaborator can resolve');assert.equal(sql.prepare('SELECT resolved FROM comments WHERE post_id=? AND internal=1').get(r1.id).resolved,0,'Internal notes untouched');
await post({action:'comment',id:r1.id,body:'Cambiada'});assert.equal(await unresolved(),1,'A new comment reopens the conversation');
await CR(post)({action:'resolveComments',id:r1.id});assert.equal(await unresolved(),0);await CR(post)({action:'comment',id:r1.id,body:'Otra cosa'});await post({action:'resolveComments',id:r1.id},200);
await post({action:'comment',id:r1.id,body:'Para la vista previa'});const pr=await api.POST(new Request('https://test.local/api/workspace?preview='+mr.id,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://test.local'},body:JSON.stringify({action:'resolveComments',id:r1.id})}));assert.equal(pr.status,200);assert.equal(await unresolved(),0);
console.log('Passed: pending comments marked as resolved without replying by staff, collaborators and the client (also from preview), scoped to their brand and visible posts, internal notes untouched, and new comments reopen the conversation.');
// Proyectos mensuales y «Mi semana».
{
 await post({action:'client',name:'Mensual SL',color:'#13dbfb'});await post({action:'member',email:'cli@proy.es',role:'client',client_id:(await get()).clients.find(c=>c.name==='Mensual SL').id});await post({action:'member',email:'col@proy.es',role:'collaborator',client_id:(await get()).clients.find(c=>c.name==='Mensual SL').id});await post({action:'member',email:'team@proy.es',role:'team'});
 const mc=(await get()).clients.find(c=>c.name==='Mensual SL'),ym=(k)=>projectRules.monthPhase(k);
 assert.equal(projectRules.nextMonth('2030-12'),'2031-01');assert.equal(projectRules.monthLast('2032-02'),29);assert.equal(ym('2030-03').end,'2030-03-31');assert.equal(ym('2030-03').name,'Marzo 2030');
 const clone=projectRules.cloneForMonth({title:'T',due:'2030-03-31',checklist:'[{"text":"a","done":true}]',visible:1,links:'https://x.es'},'2030-04');assert.equal(clone.due,'2030-04-30');assert.equal(clone.column_key,'todo');assert.equal(JSON.parse(clone.checklist)[0].done,false);assert.equal(clone.links,'');
 assert.equal(projectRules.currentPhaseIndex([{id:'m-2030-03'},{id:'m-2030-04'}],[{phase_id:'m-2030-03',column_key:'doing'}],'2030-04-10'),1,'Monthly projects show the month of today');
 await post({action:'project',client_id:mc.id,name:'Larga',phases:Array.from({length:21},(_,i)=>({id:'p'+i,name:'F'+i,start:'',end:'',milestone:''}))},400);
 const longRes=await post({action:'project',client_id:mc.id,name:'Larga mensual',cadence:'monthly',template:'monthly',phases:Array.from({length:21},(_,i)=>({id:'m-'+(2030+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),name:'M'+i,start:'',end:'',milestone:''}))});assert.ok(longRes.id);
 const made=await team(post)({action:'project',client_id:mc.id,name:'Estrategia mensual',cadence:'monthly',template:'monthly',phases:[ym('2030-03')],tasks:[{title:'Calendario',phase_id:'m-2030-03',due:'2030-03-31',visible:true,checklist:[{text:'Uno',done:true}]},{title:'Informe',phase_id:'m-2030-03',due:'2030-03-10'},{title:'Sin fecha',phase_id:'m-2030-03'}]});
 let mp=(await get()).projects.find(p=>p.id===made.id);assert.equal(mp.cadence,'monthly');
 await post({action:'project',client_id:mc.id,name:'Con final',phases:[{id:'a',name:'A',start:'2030-01-01',end:'2030-01-31',milestone:''}]});
 const plain=(await get()).projects.find(p=>p.cadence===''&&p.client_id===mc.id);assert.ok(plain,'Projects default to a start and end');
 await post({action:'openMonth',id:plain.id,updated_at:plain.updated_at},400);
 await cli(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at},403);await col(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at},403);
 await team(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at,month:'2030-13'},400);
 await team(post)({action:'openMonth',id:mp.id,updated_at:'viejo'},409);
 await team(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at});
 let d2=await get();mp=d2.projects.find(p=>p.id===made.id);assert.deepEqual(projectRules.monthsOf(JSON.parse(mp.phases)),['2030-03','2030-04']);
 const apr=d2.projectTasks.filter(t=>t.project_id===mp.id&&t.phase_id==='m-2030-04');assert.deepEqual(apr.map(t=>t.title).sort(),['Calendario','Informe','Sin fecha']);assert.equal(apr.find(t=>t.title==='Calendario').due,'2030-04-30');assert.equal(apr.find(t=>t.title==='Informe').due,'2030-04-10');assert.equal(apr.find(t=>t.title==='Sin fecha').due,'');assert.ok(apr.every(t=>t.column_key==='todo'&&t.done_at===''));assert.equal(JSON.parse(apr.find(t=>t.title==='Calendario').checklist)[0].done,false);
 assert.equal(d2.projectTasks.filter(t=>t.project_id===mp.id&&t.phase_id==='m-2030-03').length,3,'The previous month keeps its tasks');
 await team(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at,month:'2030-04'},409);
 await team(post)({action:'openMonth',id:mp.id,updated_at:mp.updated_at});assert.ok(JSON.parse((await get()).projects.find(p=>p.id===mp.id).phases).some(p=>p.id==='m-2030-05'),'Without a month, the next one opens');
 // Mi semana
 const W='2030-03-04',W2='2030-03-11',taskA=apr.find(t=>t.title==='Calendario'),taskB=apr.find(t=>t.title==='Informe'),postId=(await get()).posts[0].id;
 for(const who of [team,cli,col])await who(post)({action:'weekPlace',week:W,kind:'task',ref_id:taskA.id,day:0},403);
 await post({action:'weekPlace',week:'2030-03-05',kind:'task',ref_id:taskA.id,day:0},400);await post({action:'weekPlace',week:W,kind:'task',ref_id:taskA.id,day:5},400);await post({action:'weekPlace',week:W,kind:'task',ref_id:'nope',day:0},404);await post({action:'weekPlace',week:W,kind:'otro',ref_id:taskA.id,day:0},400);
 await post({action:'weekPlace',week:W,kind:'task',ref_id:taskA.id,day:0});await post({action:'weekPlace',week:W,kind:'task',ref_id:taskB.id,day:0});await post({action:'weekPlace',week:W,kind:'post',ref_id:postId,day:0,position:0});
 await post({action:'weekPlace',week:W,kind:'task',ref_id:taskA.id,day:0});
 const order=()=>sql.prepare('SELECT kind,ref_id,day FROM week_plan WHERE week=? ORDER BY day,position').all(W);
 assert.equal(order().length,3,'Placing the same item twice keeps one card');assert.deepEqual(order().map(x=>x.kind),['post','task','task'],'A position places the card first');
 const cardA=sql.prepare('SELECT id FROM week_plan WHERE ref_id=?').get(taskA.id);await post({action:'weekPlace',id:cardA.id,day:2});assert.deepEqual(order().map(x=>x.day),[0,0,2],'A card moves to another day');
 await post({action:'weekFlag',id:cardA.id,priority:true});assert.equal(sql.prepare('SELECT priority FROM week_plan WHERE id=?').get(cardA.id).priority,1);
 await post({action:'weekFree',week:W,day:1,title:''},400);await post({action:'weekFree',week:W,day:1,title:'Llamar a imprenta'});const free=sql.prepare("SELECT id FROM week_plan WHERE kind='free'").get();
 await post({action:'weekFree',id:free.id,title:'Llamar a la imprenta'});await post({action:'weekDone',id:free.id,done:true});assert.equal(sql.prepare('SELECT done,title FROM week_plan WHERE id=?').get(free.id).done,1);await post({action:'weekDone',id:cardA.id,done:true},404);const cardP=sql.prepare("SELECT id FROM week_plan WHERE kind='post' AND week=?").get(W);await post({action:'weekDone',id:cardP.id,done:true});assert.equal(sql.prepare('SELECT done FROM week_plan WHERE id=?').get(cardP.id).done,1,'A post card can be marked done without changing the post');
 await post({action:'weekFree',week:W,day:3,title:'Pendiente libre'});
 await post({action:'weekNotes',week:W,focus:['Uno','','Dos'],note:'Nota'});assert.deepEqual(JSON.parse(sql.prepare('SELECT focus FROM week_notes WHERE week=?').get(W).focus),['Uno','Dos']);await post({action:'weekNotes',week:W,focus:['1','2','3','4']},400);
 await team(post)({action:'weekHide',kind:'task',ref_id:taskB.id},403);await post({action:'weekHide',kind:'free',ref_id:'x'},400);await post({action:'weekHide',kind:'task',ref_id:'nope'},404);await post({action:'weekHide',kind:'post',ref_id:postId});await post({action:'weekHide',kind:'post',ref_id:postId});assert.equal(sql.prepare('SELECT COUNT(*) n FROM week_hidden').get().n,1,'Hiding twice keeps one row');assert.deepEqual((await get()).weekHidden,[{kind:'post',ref_id:postId}]);for(const who of [team,cli,col])assert.equal((await who(get)()).weekHidden,undefined,'Only the administrator receives the hidden cards');
 const data0=await get();assert.equal(data0.weekPlan.length,5);assert.equal(data0.weekNotes.length,1);
 for(const who of [team,cli,col]){const d=await who(get)();assert.equal(d.weekPlan,undefined,'Only the administrator receives the weekly plan');assert.equal(d.weekNotes,undefined);}
 const pv=await api.GET(new Request('https://test.local/api/workspace?preview='+mc.id));assert.equal((await pv.json()).weekPlan,undefined,'The client preview never carries the weekly plan');
 await post({action:'moveTask',id:taskB.id,column_key:'done',updated_at:(await get()).projectTasks.find(t=>t.id===taskB.id).updated_at});
 const carried=await post({action:'weekCarry',from:W,to:W2});assert.equal(carried.carried,2,'Only unfinished tasks and free cards move to the next week');assert.deepEqual(sql.prepare('SELECT kind,day FROM week_plan WHERE week=? ORDER BY day,kind').all(W2).map(x=>x.kind+x.day),['task2','free3'],'Cards keep their day');
 await post({action:'weekCarry',from:W,to:W},400);await team(post)({action:'weekCarry',from:W,to:W2},403);
 // Copias de seguridad.
 const weekBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.ok(weekBackup.week_plan.length>=5&&weekBackup.week_notes.length===1&&weekBackup.week_hidden.length===1);assert.equal(weekBackup.projects.find(p=>p.id===mp.id).cadence,'monthly');
 const wipe=()=>{for(const t of ['campaign_moments','campaigns','week_plan','week_notes','week_hidden','project_note_views','project_notes','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','member_clients','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();};
 wipe();await post({action:'import',backup:weekBackup});assert.equal(sql.prepare('SELECT COUNT(*) n FROM week_plan').get().n,weekBackup.week_plan.length);assert.equal(sql.prepare('SELECT COUNT(*) n FROM week_hidden').get().n,1,'Hidden cards are kept in backups');await post({action:'weekHide',kind:'post',ref_id:postId,hidden:false});assert.equal(sql.prepare('SELECT COUNT(*) n FROM week_hidden').get().n,0,'Hidden cards can be restored');await post({action:'weekHide',kind:'post',ref_id:postId});assert.equal(sql.prepare('SELECT cadence FROM projects WHERE id=?').get(mp.id).cadence,'monthly');
 wipe();await post({action:'import',backup:{...weekBackup,week_plan:[{...weekBackup.week_plan[0],kind:'task',ref_id:'inexistente'}]}},400);wipe();await post({action:'import',backup:{...weekBackup,projects:weekBackup.projects.map(p=>({...p,cadence:'otro'}))}},400);
 wipe();await post({action:'import',backup:weekBackup});
 const gone=sql.prepare("SELECT ref_id FROM week_plan WHERE kind='task' LIMIT 1").get();await post({action:'deleteTask',id:gone.ref_id});assert.equal(sql.prepare('SELECT COUNT(*) n FROM week_plan WHERE ref_id=?').get(gone.ref_id).n,0,'Deleting a task removes its weekly cards');
 console.log('Passed: monthly projects (open next month, clone tasks, clamp dates, 120 months, backups) and the administrator-only weekly planner (place, move, flag, free cards, notes, carry over, backups).');
}

// Labs: campañas, momentos, ideas enviadas al cliente, selección con opciones y estado «Idea aprobada».
{
 await post({action:'client',name:'Labs SA',color:'#13dbfb'});const lc=(await get()).clients.find(c=>c.name==='Labs SA');
 await post({action:'client',name:'Otra marca',color:'#8a2bff'});const other=(await get()).clients.find(c=>c.name==='Otra marca');
 await post({action:'member',email:'labteam@x.es',role:'team'});await post({action:'member',email:'labcli@x.es',role:'client',client_id:lc.id});await post({action:'member',email:'labcol@x.es',role:'collaborator',client_id:lc.id});await post({action:'member',email:'othercli@x.es',role:'client',client_id:other.id});
 const lteam=(fn)=>as('labteam@x.es',fn),lcli=(fn)=>as('labcli@x.es',fn),lcol=(fn)=>as('labcol@x.es',fn),ocli=(fn)=>as('othercli@x.es',fn);
 const moments=[{name:'Inspirar',start:'2030-12-03',end:'2030-12-13',budget:300,description:'Inspiración'},{name:'Decidir',start:'2030-12-14',end:'2030-12-20'},{name:'Reyes',start:'2030-12-28',end:'2031-01-06'},{name:'Concurso',start:'2030-12-10',end:'2030-12-24'}];
 const base={action:'campaign',client_id:lc.id,name:'Navidad',concept:'Regalos para ciclistas',objectives:[{label:'Ventas',target:'12.000 €'}],moments,budget:1200,spent:0,show_numbers:0,status:'draft'};
 await lcli(post)(base,403);await lcol(post)(base,403);await post({...base,name:''},400);await post({...base,moments:[{name:'X',start:'2030-12-10',end:'2030-12-01'}]},400);await post({...base,budget:-5},400);await post({...base,client_id:'nope'},400);
 const camp=await lteam(post)(base);assert.ok(camp.id);
 let d=await get();let cmp=d.campaigns.find(c=>c.id===camp.id);assert.equal(d.campaignMoments.filter(m=>m.campaign_id===camp.id).length,4,'Overlapping moments are allowed');
 assert.equal((await lcli(get)()).campaigns.length,0,'Draft campaigns are hidden from the client');
 // Ideas: se asignan a campaña y momento del mismo cliente.
 const idea={action:'post',client_id:lc.id,title:'3 regalos',copy:'',channel:'Instagram',format:'Carrusel',date:'',status:'Idea',asset:'',campaign_id:camp.id};
 await post({...idea,client_id:other.id},400);await post({...idea,moment_id:'inventado'},400);
 const mm=d.campaignMoments.find(m=>m.name==='Inspirar');await post({...idea,moment_id:mm.id});let ip=(await get()).posts.find(p=>p.title==='3 regalos');assert.equal(ip.campaign_id,camp.id);assert.equal(ip.moment_id,mm.id);assert.equal(ip.shared,0);
 await post({action:'post',client_id:lc.id,title:'Aprobada sin fecha',copy:'',channel:'Instagram',format:'Imagen',date:'',status:'Idea aprobada',asset:''});
 // Visibilidad: el cliente ve las ideas de una campaña en cuanto está en marcha, sin tener que enviárselas.
 assert.ok(!(await lcli(get)()).posts.some(p=>p.title==='3 regalos'),'Ideas of draft campaigns stay hidden');
 await post({...base,id:camp.id,updated_at:cmp.updated_at,status:'active'});d=await get();cmp=d.campaigns.find(c=>c.id===camp.id);ip=d.posts.find(p=>p.title==='3 regalos');
 assert.ok((await lcli(get)()).posts.some(p=>p.title==='3 regalos'),'Ideas of an active campaign reach the client on their own');
 // Selección: opciones solo de texto, el cliente elige y añade las suyas.
 const sel={explanation:'Regalos para un ciclista',label:'Productos',question:'Elige 3 regalos',pick:3,allow_add:true,deadline:'2030-12-08',options:[{text:'Casco Poc',note:'~250 €'},{text:'Maillot Assos'},{text:'Térmicas Gobik'},{text:'Luces'}]};
 await post({action:'selectionSave',id:ip.id,updated_at:ip.updated_at,selection:{...sel,pick:9}},400);await post({action:'selectionSave',id:ip.id,updated_at:ip.updated_at,selection:{...sel,options:Array(13).fill({text:'x'})}},400);await post({action:'selectionSave',id:ip.id,updated_at:ip.updated_at,selection:{...sel,label:'x'.repeat(41)}},400);
 await lcli(post)({action:'selectionSave',id:ip.id,updated_at:ip.updated_at,selection:sel},403);
 await post({action:'selectionSave',id:ip.id,updated_at:ip.updated_at,selection:sel});ip=(await get()).posts.find(p=>p.id===ip.id);
 const cd=await lcli(get)();const cp=cd.posts.find(p=>p.title==='3 regalos');assert.ok(cp,'The client sees the idea');assert.equal(JSON.parse(cp.selection).explanation,'Regalos para un ciclista');assert.equal(JSON.parse(cp.selection).label,'Productos');assert.ok(!cd.posts.some(p=>p.title==='Aprobada sin fecha'),'Ideas outside a campaign stay hidden');assert.equal(cd.campaigns.length,1);assert.equal(cd.campaigns[0].budget,0,'Budget hidden from the client by default');assert.equal(cd.campaignMoments.find(m=>m.name==='Inspirar').budget,0,'Moment budget hidden from the client by default');assert.equal(cd.campaignMoments.find(m=>m.name==='Inspirar').description,'Inspiración','Moment explanation is visible to the client');
 assert.equal((await ocli(get)()).campaigns.length,0,'Other brands never see the campaign');assert.ok(!(await ocli(get)()).posts.some(p=>p.title==='3 regalos'));await ocli(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:[]},404);
 const opts=JSON.parse(cp.selection).options,ids=opts.map(o=>o.id);
 await lcol(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:[ids[0]]},403);await lcli(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:[]},400);await lcli(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:ids},400);await lcli(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:['otra']},400);await lcli(post)({action:'ideaApprove',id:ip.id,updated_at:ip.updated_at},400);
 await lcli(post)({action:'selectionAnswer',id:ip.id,updated_at:ip.updated_at,chosen:[ids[0],ids[1]],mine:[{text:'Guantes Castelli'}],body:'Me gusta'});
 let after=(await get()).posts.find(p=>p.id===ip.id);let s2=JSON.parse(after.selection);assert.equal(s2.options.filter(o=>o.by==='client').length,1);assert.equal(s2.options.filter(o=>o.chosen).length,3);assert.ok(s2.answered_at);assert.equal(after.status,'Idea');assert.ok((await get()).comments.some(c=>c.body==='Me gusta'&&c.role==='client'));
 // El equipo cambia sus opciones sin perder las del cliente y aprueba la selección final.
 await post({action:'selectionSave',id:after.id,updated_at:after.updated_at,selection:{...sel,options:[...s2.options.filter(o=>o.by==='team').map(o=>({id:o.id,text:o.text})),{text:'Bidón'}]}});after=(await get()).posts.find(p=>p.id===ip.id);s2=JSON.parse(after.selection);assert.equal(s2.options.filter(o=>o.by==='client').length,1,'Client options survive team edits');
 await post({action:'selectionApprove',id:after.id,updated_at:after.updated_at,final:[]},400);await lcli(post)({action:'selectionApprove',id:after.id,updated_at:after.updated_at,final:[s2.options[0].id]},403);
 const clientOpt=s2.options.find(o=>o.by==='client');await post({action:'selectionApprove',id:after.id,updated_at:after.updated_at,final:[s2.options[0].id,clientOpt.id],body:'Vamos con estas'});after=(await get()).posts.find(p=>p.id===ip.id);assert.equal(after.status,'Idea aprobada');assert.equal(JSON.parse(after.selection).final.length,2);
 await lcli(post)({action:'selectionAnswer',id:after.id,updated_at:after.updated_at,chosen:[ids[0]]},403);
 // Idea sin elementos: explicación desde la ficha y la aprueba el cliente.
 await lcli(post)({...idea,title:'Idea del cliente',idea:{explanation:'x',options:[]}},403);
 await post({...idea,title:'Idea simple',idea:{explanation:'Una idea sencilla',options:[]}});let simple=(await get()).posts.find(p=>p.title==='Idea simple');assert.equal(JSON.parse(simple.selection).explanation,'Una idea sencilla');assert.equal(JSON.parse(simple.selection).options.length,0);await post({...idea,title:'Mala idea',idea:{explanation:'x',options:[{text:''}]}},400);await post({...idea,title:'Mala idea',idea:{explanation:'x',pick:2,options:[{text:'A'}]}},400);
 await post({action:'campaign',...base,name:'Borrador aparte',status:'draft',moments:[{name:'X',start:'2030-12-01',end:'2030-12-02'}]});const dc=(await get()).campaigns.find(c=>c.name==='Borrador aparte');await post({...idea,title:'Idea oculta',campaign_id:dc.id});const hid=(await get()).posts.find(p=>p.title==='Idea oculta');assert.ok(!(await lcli(get)()).posts.some(p=>p.id===hid.id),'Ideas of draft campaigns stay hidden');await lcli(post)({action:'ideaApprove',id:hid.id,updated_at:hid.updated_at},403);
 await lcli(post)({action:'ideaApprove',id:simple.id,updated_at:simple.updated_at,body:'Perfecta'});assert.equal((await get()).posts.find(p=>p.id===simple.id).status,'Idea aprobada');
 // El cliente da las opciones: el equipo no pone ninguna y el cliente propone las suyas.
 await post({...idea,title:'Looks del cliente',idea:{mode:'client',ask_link:true,label:'Looks',question:'Dinos 2 looks para esta publicación',pick:2,options:[{text:'Ignorada'}]}});let own=(await get()).posts.find(p=>p.title==='Looks del cliente');let os=JSON.parse(own.selection);assert.equal(os.mode,'client');assert.equal(os.options.length,0,'Team options are ignored when the client proposes');assert.equal(os.allow_add,true);assert.equal(os.ask_link,true);
 assert.ok((await lcli(get)()).posts.some(p=>p.id===own.id));await lcli(post)({action:'ideaApprove',id:own.id,updated_at:own.updated_at},400);await lcli(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,chosen:[],mine:[]},400);await lcli(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,mine:[{text:'A'},{text:'B'},{text:'C'}]},400);await lcol(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,mine:[{text:'A'}]},403);
 await lcli(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,mine:[{text:'Look invierno'}]},400);await lcli(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,mine:[{text:'Look invierno',link:'javascript:alert(1)'},{text:'Look gravel'}]},400);
 await lcli(post)({action:'selectionAnswer',id:own.id,updated_at:own.updated_at,mine:[{text:'Look invierno',link:'tienda.es/invierno'},{text:'Look gravel'}],body:'Estas dos'});own=(await get()).posts.find(p=>p.id===own.id);os=JSON.parse(own.selection);assert.equal(os.options.length,2);assert.ok(os.options.every(o=>o.by==='client'&&o.chosen));assert.equal(os.options[0].link,'https://tienda.es/invierno','Links get https and are kept');assert.equal(os.options[1].link,'');assert.ok(os.answered_at);
 await post({action:'selectionApprove',id:own.id,updated_at:own.updated_at,final:[os.options[0].id]});assert.equal((await get()).posts.find(p=>p.id===own.id).status,'Idea aprobada');
 await lcli(post)({action:'review',id:simple.id,status:'Aprobado',updated_at:(await get()).posts.find(p=>p.id===simple.id).updated_at},400);
 // Al pasar a borrador deja de ser visible para el cliente y se deshace el envío.
 simple=(await get()).posts.find(p=>p.id===simple.id);await post({...simple,action:'post',status:'Borrador'});assert.ok(!(await lcli(get)()).posts.some(p=>p.id===simple.id));
 // Presupuesto y resultados visibles solo si el equipo lo decide.
 d=await get();cmp=d.campaigns.find(c=>c.id===camp.id);const shown=await post({...base,id:camp.id,updated_at:cmp.updated_at,status:'active',show_numbers:1,moments:d.campaignMoments.filter(m=>m.campaign_id===camp.id).map(m=>({id:m.id,name:m.name,start:m.start_date,end:m.end_date,budget:m.budget,description:m.description}))});
 const sd=await lcli(get)();assert.equal(sd.campaigns[0].budget,1200);assert.equal(sd.campaignMoments.find(m=>m.name==='Inspirar').budget,300);assert.equal(sd.campaignMoments.length,4,'Moment ids are kept on edit');
 const pre=await api.GET(new Request('https://test.local/api/workspace?preview='+lc.id));assert.equal((await pre.json()).campaigns.length,1);
 // Concurrencia y eliminación de momentos.
 await post({...base,id:camp.id,updated_at:cmp.updated_at},409);
 d=await get();cmp=d.campaigns.find(c=>c.id===camp.id);const keep=d.campaignMoments.filter(m=>m.campaign_id===camp.id&&m.name!=='Inspirar');await post({...base,id:camp.id,updated_at:cmp.updated_at,status:'active',moments:keep.map(m=>({id:m.id,name:m.name,description:m.description,start:m.start_date,end:m.end_date}))});assert.equal((await get()).posts.find(p=>p.id===ip.id).moment_id,'','Deleting a moment unlinks its ideas');
 // Material: origen y fecha de creación (interno, solo equipo).
 await post({...idea,title:'Con material',date:'2030-12-20T10:00',status:'Borrador',material:'create',create_date:'2030-12-10'});let mp=(await get()).posts.find(p=>p.title==='Con material');assert.equal(mp.material,'create');assert.equal(mp.create_date,'2030-12-10');
 await post({...idea,title:'Mala fecha',date:'2030-12-20T10:00',status:'Borrador',material:'create',create_date:'2030-12-25'},400);await post({...idea,title:'Mala fecha',date:'2030-12-20T10:00',status:'Borrador',material:'create',create_date:'ayer'},400);
 await post({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'have',create_date:'2030-12-10'});mp=(await get()).posts.find(p=>p.id===mp.id);assert.equal(mp.material,'have');assert.equal(mp.create_date,'','Creation date is cleared unless the material must be created');
 await post({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'create',create_date:'2030-12-21'},400);await post({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'raro'});mp=(await get()).posts.find(p=>p.id===mp.id);assert.equal(mp.material,'');
 await post({action:'postMaterial',id:mp.id,updated_at:'viejo',material:'brand'},409);await lcli(post)({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'brand'},403);await lcol(post)({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'brand'},403);
 await lteam(post)({action:'postMaterial',id:mp.id,updated_at:mp.updated_at,material:'create',create_date:'2030-12-12'});mp=(await get()).posts.find(p=>p.id===mp.id);assert.equal(mp.create_date,'2030-12-12');
 await post({...mp,action:'post',title:'Con material editado'});assert.equal((await get()).posts.find(p=>p.id===mp.id).material,'create','Editing a post keeps its material');
 await post({...mp,action:'post',status:'En revisión',updated_at:(await get()).posts.find(p=>p.id===mp.id).updated_at});
 const mcp=(await lcli(get)()).posts.find(p=>p.id===mp.id);assert.ok(mcp,"Client sees posts in review");assert.equal(mcp.material,'');assert.equal(mcp.create_date,"","Material is internal");
 // Copias de seguridad y eliminación.
 const wipe=()=>{for(const t of ['campaign_moments','campaigns','week_plan','week_notes','week_hidden','project_note_views','project_notes','project_reviews','project_comments','project_tasks','projects','reviews','comments','buffer_jobs','posts','members','key_dates','buffer_bindings','member_clients','clients'])sql.exec(`DELETE FROM ${t}`);wipeAccess();};
 const labsBackup=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();assert.ok(labsBackup.campaigns.length>=1&&labsBackup.campaign_moments.length>=3);assert.ok(labsBackup.posts.some(p=>p.selection&&p.campaign_id));
 wipe();await post({action:'import',backup:labsBackup});assert.equal(sql.prepare('SELECT COUNT(*) n FROM campaign_moments').get().n,labsBackup.campaign_moments.length);assert.ok(labsBackup.campaign_moments.every(m=>'description' in m));assert.ok(sql.prepare("SELECT COUNT(*) n FROM posts WHERE selection<>''").get().n>=2,'Selections survive backups');
 wipe();await post({action:'import',backup:{...labsBackup,campaign_moments:[{...labsBackup.campaign_moments[0],campaign_id:'inexistente'}]}},400);wipe();await post({action:'import',backup:labsBackup});
 await post({action:'deleteCampaign',id:dc.id,confirmName:'Borrador aparte'});
 await lteam(post)({action:'deleteCampaign',id:camp.id,confirmName:'Navidad'},403);await post({action:'deleteCampaign',id:camp.id,confirmName:'Otro'},400);await post({action:'deleteCampaign',id:camp.id,confirmName:'Navidad'});
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM campaigns').get().n,0);assert.equal(sql.prepare('SELECT COUNT(*) n FROM campaign_moments').get().n,0);assert.equal(sql.prepare("SELECT COUNT(*) n FROM posts WHERE campaign_id<>''").get().n,0,'Deleting a campaign keeps its ideas as normal posts');
 console.log('Passed: Labs campaigns and moments with explanations, ideas visible to the client automatically only in active campaigns, generic selection elements, approved ideas, budget visibility, concurrency and backups.');
}
{
 // Aislamiento por agencia: los datos de otra agencia no se ven ni se pueden tocar desde 'org_blau'.
 const o="'org_otra'",ins=(q)=>sql.exec(q);
 ins(`INSERT INTO clients(id,org_id,name,color) VALUES('x-client',${o},'Marca ajena','#000000')`);
 ins(`INSERT INTO posts(id,org_id,client_id,title,channel,format,date,status,updated_at,client_changed_at) VALUES('x-post',${o},'x-client','Post ajeno','Instagram','Imagen','2026-12-01T10:00','En revisión','v1','')`);
 ins(`INSERT INTO comments(id,org_id,post_id,author,body,created_at,role,resolved,internal) VALUES('x-comment',${o},'x-post','Ajeno','Comentario ajeno','2026-12-01T10:00:00.000Z','team',0,0)`);
 ins(`INSERT INTO reviews(id,org_id,post_id,actor,email,role,decision,snapshot,created_at) VALUES('x-review',${o},'x-post','Ajeno','a@x.com','client','Aprobado','{}','2026-12-01T10:00:00.000Z')`);
 ins(`INSERT INTO key_dates(id,org_id,client_id,date,title,yearly,created_at) VALUES('x-date',${o},NULL,'2026-12-24','Fecha ajena',0,'x')`);
 ins(`INSERT INTO buffer_jobs(post_id,org_id,client_id,state,mode,snapshot,created_at,updated_at) VALUES('x-post',${o},'x-client','queued','automatic','{}','x','x')`);
 ins(`INSERT INTO projects(id,org_id,client_id,name,created_at,updated_at) VALUES('x-proj',${o},'x-client','Proyecto ajeno','x','v1')`);
 ins(`INSERT INTO project_tasks(id,org_id,project_id,title,created_at,updated_at,client_task,deliverable,column_key) VALUES('x-task',${o},'x-proj','Tarea ajena','x','v1',1,1,'review')`);
 ins(`INSERT INTO project_comments(id,org_id,task_id,author,role,body,internal,created_at) VALUES('x-pcomment',${o},'x-task','Ajeno','team','Comentario de tarea ajeno',0,'x')`);
 ins(`INSERT INTO project_reviews(id,org_id,task_id,actor,email,role,decision,created_at) VALUES('x-preview',${o},'x-task','Ajeno','a@x.com','client','Aprobado','x')`);
 ins(`INSERT INTO project_notes(id,org_id,project_id,title,body,secret,author,created_at,updated_at,visible) VALUES('x-note',${o},'x-proj','Nota ajena','cuerpo','','Ajeno','x','v1',1)`);
 ins(`INSERT INTO project_note_views(id,org_id,note_id,email,name,created_at) VALUES('x-nview',${o},'x-note','a@x.com','Ajeno','x')`);
 ins(`INSERT INTO week_plan(id,org_id,week,day,position,kind,ref_id,title,priority,done,created_at,updated_at) VALUES('x-card',${o},'2031-01-06',1,0,'free','','Tarjeta ajena',0,0,'x','x')`);
 ins(`INSERT INTO week_notes(org_id,week,focus,note,updated_at) VALUES(${o},'2031-01-06','[]','Nota de semana ajena','x')`);
 ins(`INSERT INTO week_hidden(org_id,kind,ref_id,created_at) VALUES(${o},'task','x-task','x')`);
 ins(`INSERT INTO campaigns(id,org_id,client_id,name,created_at,updated_at,status) VALUES('x-camp',${o},'x-client','Campaña ajena','x','v1','active')`);
 ins(`INSERT INTO campaign_moments(id,org_id,campaign_id,name,start_date,end_date) VALUES('x-moment',${o},'x-camp','Momento ajeno','2031-01-01','2031-01-02')`);
 const view=JSON.stringify(await get());
 const needles=['x-card','Tarjeta ajena','Nota de semana ajena','x-camp','Campaña ajena','x-moment','Momento ajeno','x-client','x-post','Comentario ajeno','x-review','Fecha ajena','x-proj','Proyecto ajeno','Tarea ajena','Comentario de tarea ajeno','x-preview','Nota ajena','x-nview'];
 for(const needle of needles)assert.ok(!view.includes(needle),'GET no debe mostrar datos de otra agencia: '+needle);
 const exported=JSON.stringify(await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json());
 for(const needle of needles)assert.ok(!exported.includes(needle),'La exportación no debe incluir datos de otra agencia: '+needle);
 await post({action:'post',id:'x-post',updated_at:'v1',client_id:'x-client',title:'Robado',channel:'Instagram',format:'Imagen',date:'2026-12-01T10:00',status:'Borrador',asset:''},404);
 await post({action:'comment',id:'x-post',body:'intruso'},404);
 await post({action:'review',id:'x-post',status:'Aprobado',updated_at:'v1'},404);
 await post({action:'delete',id:'x-post'},404);
 await post({action:'resolveComments',id:'x-post'},404);
 await post({action:'editComment',id:'x-comment',body:'cambiado'},404);
 await post({action:'deleteClient',id:'x-client',confirmName:'Marca ajena'},404);
 await post({action:'client',id:'x-client',name:'Renombrada',color:'#111111'},404);
 await post({action:'keyDate',id:'x-date',title:'X',date:'2026-12-25',client_id:null},404);
 await post({action:'deleteKeyDate',id:'x-date'},404);
 const ph=[{id:'a',name:'A',start:'2030-01-01',end:'2030-02-01'}];
 await post({action:'project',id:'x-proj',updated_at:'v1',name:'Renombrado',phases:ph},404);
 await post({action:'openMonth',id:'x-proj',updated_at:'v1'},404);
 await post({action:'deleteProject',id:'x-proj',confirmName:'Proyecto ajeno'},404);
 await post({action:'task',id:'x-task',updated_at:'v1',title:'Robada',phase_id:'a'},404);
 await post({action:'task',project_id:'x-proj',title:'Nueva en proyecto ajeno',phase_id:'a'},404);
 await post({action:'moveTask',id:'x-task',updated_at:'v1',column_key:'done'},404);
 await post({action:'deleteTask',id:'x-task'},404);
 await post({action:'taskComment',id:'x-task',body:'intruso'},404);
 await post({action:'taskReview',id:'x-task',updated_at:'v1',decision:'Aprobado'},404);
 await post({action:'taskSent',id:'x-task',updated_at:'v1'},404);
 await post({action:'taskCommentEdit',id:'x-pcomment',body:'cambiado'},404);
 await post({action:'projectNote',id:'x-note',updated_at:'v1',title:'Robada'},404);
 await post({action:'projectNote',project_id:'x-proj',title:'Nueva en proyecto ajeno'},404);
 await post({action:'revealProjectNote',id:'x-note'},404);
 await post({action:'deleteProjectNote',id:'x-note'},404);
 await post({action:'weekFree',id:'x-card',title:'Robada'},404);
 await post({action:'weekUnplace',id:'x-card'},404);
 await post({action:'weekDone',id:'x-card',done:true},404);
 await post({action:'weekFlag',id:'x-card',priority:true},404);
 await post({action:'weekPlace',id:'x-card',day:2},400);
 await post({action:'weekPlace',kind:'task',ref_id:'x-task',week:'2031-01-06',day:2},404);
 await post({action:'weekPlace',kind:'post',ref_id:'x-post',week:'2031-01-06',day:2},404);
 await post({action:'weekHide',kind:'task',ref_id:'x-task'},404);
 await post({action:'weekNotes',week:'2031-01-06',focus:[],note:'Nota propia'});
 const carried=await post({action:'weekCarry',from:'2031-01-06',to:'2031-01-13'});assert.equal(carried.carried,0,'No se arrastran tarjetas de otra agencia');
 await post({action:'campaign',id:'x-camp',updated_at:'v1',client_id:'x-client',name:'Robada',concept:'',objectives:[],moments:[{name:'M',start:'2031-01-01',end:'2031-01-02'}],budget:0,spent:0,show_numbers:0,status:'active'},404);
 await post({action:'deleteCampaign',id:'x-camp',confirmName:'Campaña ajena'},404);
 await post({action:'postMaterial',id:'x-post',updated_at:'v1',material:'have'},404);
 await post({action:'selectionSave',id:'x-post',updated_at:'v1',selection:null},404);
 await post({action:'selectionApprove',id:'x-post',updated_at:'v1',final:[]},404);
 await post({action:'ideaApprove',id:'x-post',updated_at:'v1'},404);
 await post({action:'project',client_id:'x-client',name:'Proyecto en marca ajena',phases:ph},400);
 await post({action:'post',client_id:'x-client',title:'Nuevo en marca ajena',channel:'Instagram',format:'Imagen',date:'2026-12-01T10:00',status:'Borrador',asset:''},400);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM posts WHERE org_id='org_otra'").get().n,1,'El post ajeno sigue intacto');
 assert.equal(sql.prepare("SELECT title FROM posts WHERE id='x-post'").get().title,'Post ajeno');
 assert.equal(sql.prepare("SELECT body FROM comments WHERE id='x-comment'").get().body,'Comentario ajeno');
 assert.equal(sql.prepare("SELECT name FROM clients WHERE id='x-client'").get().name,'Marca ajena');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM key_dates WHERE id='x-date'").get().n,1);
 assert.equal(sql.prepare("SELECT name FROM projects WHERE id='x-proj'").get().name,'Proyecto ajeno');
 assert.equal(sql.prepare("SELECT title FROM week_plan WHERE id='x-card'").get().title,'Tarjeta ajena');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM week_plan WHERE org_id='org_otra'").get().n,1);
 assert.equal(sql.prepare("SELECT note FROM week_notes WHERE org_id='org_otra' AND week='2031-01-06'").get().note,'Nota de semana ajena');
 assert.equal(sql.prepare("SELECT note FROM week_notes WHERE org_id='org_blau' AND week='2031-01-06'").get().note,'Nota propia','Cada agencia tiene su propia nota de la misma semana');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM week_hidden WHERE org_id='org_otra'").get().n,1);
 assert.equal(sql.prepare("SELECT name FROM campaigns WHERE id='x-camp'").get().name,'Campaña ajena');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM campaign_moments WHERE id='x-moment'").get().n,1);
 assert.equal(sql.prepare("SELECT title,column_key FROM project_tasks WHERE id='x-task'").get().column_key,'review');
 for(const t of ['project_tasks','project_comments','project_reviews','project_notes','project_note_views','projects'])assert.equal(sql.prepare(`SELECT COUNT(*) n FROM ${t} WHERE org_id='org_otra'`).get().n,1,t+' ajeno intacto');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM projects WHERE org_id<>'org_blau' AND id<>'x-proj'").get().n,0);
 // Lo creado desde org_blau lleva su org_id.
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM posts WHERE org_id<>'org_blau' AND id<>'x-post'").get().n,0);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM clients WHERE org_id<>'org_blau' AND id<>'x-client'").get().n,0);
 sql.exec("DELETE FROM buffer_jobs WHERE post_id='x-post';DELETE FROM reviews WHERE id='x-review';DELETE FROM comments WHERE id='x-comment';DELETE FROM key_dates WHERE id='x-date';DELETE FROM posts WHERE id='x-post';DELETE FROM week_plan WHERE id='x-card';DELETE FROM week_notes WHERE week='2031-01-06';DELETE FROM week_hidden WHERE ref_id='x-task';DELETE FROM campaign_moments WHERE id='x-moment';DELETE FROM campaigns WHERE id='x-camp';DELETE FROM project_note_views WHERE id='x-nview';DELETE FROM project_notes WHERE id='x-note';DELETE FROM project_reviews WHERE id='x-preview';DELETE FROM project_comments WHERE id='x-pcomment';DELETE FROM project_tasks WHERE id='x-task';DELETE FROM projects WHERE id='x-proj';DELETE FROM clients WHERE id='x-client'");
 console.log('Passed: data from another agency is invisible and untouchable from this one (lists, export, edit, comment, review, delete, reassign, key dates, projects, tasks, task comments and reviews, and project notes).');
}
// Paso 2f (2/2) A: los permisos se leen de memberships (con respaldo en members si el espejo no copió a alguien).
{
 identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
 const row=sql.prepare("SELECT ms.id,ms.role,ms.client_id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE u.email='client@example.com'").get();
 assert.ok(row,'El espejo debe haber creado la membresía del cliente');
 identity={userId:'client',email:'client@example.com',displayName:'Cliente'};
 await get(200);
 sql.prepare("UPDATE memberships SET role='client_viewer' WHERE id=?").run(row.id);assert.equal((await get(200)).role,'client','client_viewer sigue siendo cliente');
 sql.prepare("UPDATE memberships SET role='admin' WHERE id=?").run(row.id);await get(403);
 sql.prepare("UPDATE memberships SET scope='agency',role='team',client_id=NULL WHERE id=?").run(row.id);assert.equal((await get(200)).role,'team','El rol sale de la membresía, no de members');
 sql.prepare("UPDATE memberships SET scope='client',role='client_approver',client_id=?,status='suspended' WHERE id=?").run(row.client_id,row.id);await get(403);
 sql.prepare("UPDATE memberships SET status='active',deleted_at=NULL WHERE id=?").run(row.id);assert.equal((await get(200)).role,'client');
 sql.prepare("INSERT INTO members (email,role,client_id,name,permissions) VALUES ('fallback@example.com','team',NULL,'F','')").run();
 sql.prepare("DELETE FROM memberships WHERE user_id IN (SELECT id FROM users WHERE email='fallback@example.com')").run();
 identity={userId:'fb',email:'fallback@example.com',displayName:'F'};await get(403);
 sql.prepare("DELETE FROM members WHERE email='fallback@example.com'").run();
 identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
 console.log('Passed: permissions are read from memberships (client_viewer, admin without access, suspended, role from the membership) and a members row without membership gives no access.');
}

// B1: la agencia de cada persona sale de sus membresías; otra agencia ve solo lo suyo y gestiona sus accesos e importación.
{
 const ins=(q,...a)=>sql.prepare(q).run(...a),as2=(email)=>{identity={userId:'u-'+email,email,displayName:email};};
 ins("INSERT INTO organizations(id,name,slug,created_at) VALUES('org_dos','Agencia 2','agencia-2','x')");
 ins("INSERT INTO users(id,email,name,created_at) VALUES('ud-o','dueno2@example.com','Dueña Dos','x'),('ud-t','equipo2@example.com','Equipo Dos','x'),('ud-c','cliente2@example.com','Cliente Dos','x'),('ud-b','ambas@example.com','','x')");
 ins("INSERT INTO clients(id,org_id,name,color) VALUES('d-cli','org_dos','Marca Dos','#111111')");
 ins("INSERT INTO posts(id,org_id,client_id,title,channel,format,date,status,updated_at,client_changed_at) VALUES('d-post','org_dos','d-cli','Post de la agencia 2','Instagram','Imagen','2026-12-01T10:00','Borrador','v1','')");
 ins("INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,created_at) VALUES('md-o','org_dos','ud-o','agency','owner',NULL,'1'),('md-t','org_dos','ud-t','agency','team',NULL,'2'),('md-c','org_dos','ud-c','client','client_approver','d-cli','3'),('md-b2','org_dos','ud-b','agency','team',NULL,'4')");
 ins("INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,created_at) VALUES('mb-b','org_blau','ud-b','agency','team',NULL,'5')");
 as2('dueno2@example.com');
 let d=await get(200);assert.equal(d.role,'owner','El dueño de la agencia 2 es owner allí');
 assert.deepEqual(d.clients.map(x=>x.name),['Marca Dos'],'Solo ve los clientes de su agencia');
 assert.deepEqual(d.posts.map(x=>x.title),['Post de la agencia 2']);
 assert.deepEqual(d.members.map(x=>x.email).sort(),['ambas@example.com','cliente2@example.com','equipo2@example.com'],'Los accesos salen de sus membresías, sin los de Blau y sin el propietario, que la app muestra aparte');
 assert.equal(d.members.find(x=>x.email==='cliente2@example.com').role,'client');
 const exp=await (await api.GET(new Request('https://test.local/api/workspace?export=1'))).json();
 assert.deepEqual(exp.clients.map(x=>x.name),['Marca Dos']);assert.ok(!exp.members.some(x=>x.email==='owner@example.com'),'La copia no incluye accesos de Blau');
 await post({action:'import',backup:{version:1}},400);
 // B2: el administrador de la agencia 2 gestiona sus accesos en memberships, sin tocar members ni la agencia de Blau.
 const mem=()=>sql.prepare("SELECT ms.role,ms.scope,ms.client_id,ms.permissions,ms.status,ms.deleted_at,u.email,u.name FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id='org_dos' ORDER BY u.email").all();
 const blauBefore=JSON.stringify(sql.prepare("SELECT * FROM memberships WHERE org_id='org_blau' ORDER BY id").all())+JSON.stringify(sql.prepare('SELECT * FROM members ORDER BY email').all());
 sql.prepare("INSERT INTO clients(id,org_id,name,color) VALUES('d-cli2','org_dos','Marca Dos B','#222222')").run();
 let r=await post({action:'member',email:'Nuevo@Example.com',role:'team',name:'Nuevo'});assert.equal(r.invite,'sent');
 await post({action:'member',email:'col2@example.com',role:'collaborator',client_ids:['d-cli','d-cli2'],permissions:['posts_edit']});
 await post({action:'member',email:'cli3@example.com',role:'client',client_id:'d-cli2',name:'Cli Tres'});
 await post({action:'member',email:'ajeno@example.com',role:'client',client_id:'x-client'},400);
 let rows=mem();assert.equal(rows.find(x=>x.email==='nuevo@example.com').role,'team');assert.equal(rows.find(x=>x.email==='nuevo@example.com').name,'Nuevo');
 assert.equal(rows.find(x=>x.email==='cli3@example.com').scope,'client');assert.equal(rows.find(x=>x.email==='cli3@example.com').role,'client_approver');
 const col=rows.find(x=>x.email==='col2@example.com');assert.equal(col.client_id,'d-cli');assert.deepEqual(sql.prepare("SELECT mc.client_id FROM membership_clients mc JOIN memberships ms ON ms.id=mc.membership_id JOIN users u ON u.id=ms.user_id WHERE u.email='col2@example.com'").all().map(x=>x.client_id),['d-cli2']);
 d=await get(200);const col2=d.members.find(x=>x.email==='col2@example.com');assert.equal(col2.role,'collaborator');assert.deepEqual(col2.client_ids,['d-cli','d-cli2']);
 await post({action:'welcome',email:'nuevo@example.com'});await post({action:'welcome',email:'nadie@example.com'},404);
 await post({action:'member',email:'dueno2@example.com',role:'team'},409,'El propietario no se degrada');
 await post({action:'removeMember',email:'dueno2@example.com'});assert.equal(mem().find(x=>x.email==='dueno2@example.com').deleted_at,null,'El propietario no se elimina');
 await post({action:'ownerName',name:'Nueva Dueña'});assert.equal(sql.prepare("SELECT name FROM users WHERE email='dueno2@example.com'").get().name,'Nueva Dueña');
 as2('col2@example.com');d=await get(200);assert.equal(d.role,'collaborator');assert.deepEqual(d.clients.map(x=>x.name).sort(),['Marca Dos','Marca Dos B']);
 as2('dueno2@example.com');
 await post({action:'removeMember',email:'col2@example.com'});assert.ok(mem().find(x=>x.email==='col2@example.com').deleted_at);as2('col2@example.com');await get(403);
 as2('dueno2@example.com');await post({action:'member',email:'col2@example.com',role:'team'});assert.equal(mem().find(x=>x.email==='col2@example.com').deleted_at,null,'Se puede volver a dar acceso');
 await post({action:'member',email:'col2@example.com',role:'collaborator',client_ids:['d-cli','d-cli2']});
 await post({action:'deleteClient',id:'d-cli',confirmName:'Marca Dos'});
 rows=mem();assert.equal(rows.find(x=>x.email==='col2@example.com').client_id,'d-cli2','El colaborador pasa a su siguiente marca');assert.equal(sql.prepare("SELECT COUNT(*) n FROM membership_clients WHERE membership_id IN (SELECT id FROM memberships WHERE org_id='org_dos')").get().n,0);
 assert.ok(rows.find(x=>x.email==='cliente2@example.com').deleted_at,'El cliente de la marca borrada pierde el acceso');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM posts WHERE org_id='org_dos' AND client_id='d-cli'").get().n,0);
 assert.equal(JSON.stringify(sql.prepare("SELECT * FROM memberships WHERE org_id='org_blau' ORDER BY id").all())+JSON.stringify(sql.prepare('SELECT * FROM members ORDER BY email').all()),blauBefore,'Nada cambió en Blau');
 await post({action:'deleteClient',id:'x-client',confirmName:'Marca ajena'},404);
 as2('equipo2@example.com');d=await get(200);assert.equal(d.role,'team');assert.ok(d.members.every(x=>['client','collaborator'].includes(x.role)),'El equipo solo ve clientes y colaboradores');
 as2('cliente2@example.com');await get(403);as2('cli3@example.com');d=await get(200);assert.equal(d.role,'client');assert.deepEqual(d.clients.map(x=>x.name),['Marca Dos B']);
 as2('ambas@example.com');d=await get(200);assert.deepEqual(d.clients.map(x=>x.name).includes('Marca Dos'),false,'Si está en las dos agencias, entra en la de Blau');
 as2('desconocido@example.com');await get(403);
 identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};d=await get(200);assert.ok(!d.clients.some(x=>x.name==='Marca Dos'),'Blau no ve la agencia 2');assert.ok(!d.members.some(x=>x.email==='dueno2@example.com'));
 console.log('Passed: agency resolved from memberships (own data and accesses only, access management and client deletion by memberships, export scoped, Blau first when in both).');
}
// Migración 0028: la agencia «Lose Studio» nace con su propietario y vacía.
{
 const ownerEmail=readFileSync('migrations/0028_agencia_lose_studio.sql','utf8').match(/u\.email='([^']+)'/)[1];
 identity={userId:'u-lose',email:ownerEmail,displayName:'Propietario'};
 const d=await get(200);assert.equal(d.role,'owner');assert.equal(d.needsSetup,false);assert.deepEqual(d.clients,[]);assert.deepEqual(d.posts,[]);assert.ok(!d.members.some(x=>x.email==='owner@example.com'),'No ve los accesos de Blau');
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM memberships WHERE org_id='org_lose'").get().n,1);
 identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
 console.log('Passed: the Lose Studio agency starts empty with its owner and without access to Blau data.');
}
// Revisión: el cliente no edita comentarios de publicaciones que ya no ve; borrar una nota inexistente da 404; el nombre del propietario de otra agencia se refleja.
{
 const as2=(email)=>{identity={userId:'u-'+email,email,displayName:email};};
 sql.prepare("INSERT INTO posts(id,org_id,client_id,title,channel,format,date,status,updated_at,client_changed_at) VALUES('rv-post','org_dos','d-cli2','Revisión','Instagram','Imagen','2026-12-01T10:00','En revisión','v1','')").run();
 as2('cli3@example.com');await post({action:'comment',id:'rv-post',body:'Hola'});
 const cid=sql.prepare("SELECT id FROM comments WHERE post_id='rv-post'").get().id;
 await post({action:'editComment',id:cid,body:'Editado'});
 sql.prepare("UPDATE posts SET status='Borrador' WHERE id='rv-post'").run();
 await post({action:'editComment',id:cid,body:'Otra vez'},404);
 assert.equal(sql.prepare('SELECT body FROM comments WHERE id=?').get(cid).body,'Editado','No edita comentarios de una publicación que ya no ve');
 as2('dueno2@example.com');
 await post({action:'deleteProjectNote'},404);
 await post({action:'ownerName',name:'Dueña Final'});assert.equal((await get(200)).ownerName,'Dueña Final','El nombre del propietario se lee de su usuario');
 identity={userId:'owner',email:'owner@example.com',displayName:'Owner'};
 console.log('Passed: review fixes (no edits on hidden posts, missing note 404, owner name of other agencies).');
}
