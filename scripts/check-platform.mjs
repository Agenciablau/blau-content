// Panel de plataforma: solo el administrador de la plataforma crea agencias, cambia plan y estado; una agencia suspendida no entra.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'esbuild';
import {seat} from './seat.mjs';
async function module(file){const bundle=await build({entryPoints:[file],bundle:true,write:false,format:'esm',platform:'node',target:'es2022'});return import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));}
const {platformApi,isPlatform}=await module('worker/platform.ts'),{membershipOf}=await module('worker/org.ts');
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const m of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+m,'utf8'));
class Statement{constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new Statement(this.q,a);}async first(){return sql.prepare(this.q).get(...this.a)??null;}async all(){return {results:sql.prepare(this.q).all(...this.a)};}async run(){const r=sql.prepare(this.q).run(...this.a);return {meta:{changes:Number(r.changes)}};}}
const DB={prepare:q=>new Statement(q),async batch(list){sql.exec('BEGIN');try{const out=[];for(const s of list)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const admin='plataforma@example.com',env={DB,ADMIN_EMAIL:admin};
seat(sql,admin,'owner');seat(sql,'equipo@example.com','team');
const call=async(email,body)=>{const r=await platformApi(new Request('https://app.test/api/platform'+(body?'':'?x'),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),env,{email});return {status:r.status,body:await r.json()};};
const get=async email=>{const r=await platformApi(new Request('https://app.test/api/platform'),env,{email});return {status:r.status,body:await r.json()};};
// Acceso
assert.equal(await isPlatform(env,admin.toUpperCase()),true);assert.equal(await isPlatform(env,'equipo@example.com'),false);
assert.equal((await get('equipo@example.com')).status,403);assert.equal((await call('equipo@example.com',{action:'createAgency',name:'X',owner_email:'x@example.com'})).status,403);
const check=await platformApi(new Request('https://app.test/api/platform?check=1'),env,{email:admin});assert.equal(check.status,200);
// platform_members también da acceso
sql.prepare("INSERT INTO platform_members(user_id,role,created_at) SELECT id,'admin',? FROM users WHERE email=?").run(new Date().toISOString(),'equipo@example.com');
assert.equal(await isPlatform(env,'equipo@example.com'),true);sql.prepare('DELETE FROM platform_members').run();
// Crear agencia
let r=await call(admin,{action:'createAgency',name:'Estudio Ñandú',owner_email:'Duena@Example.com',owner_name:'Dueña',plan_id:'essential'});
assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.invite,'off');const id=r.body.id;
const org=sql.prepare('SELECT * FROM organizations WHERE id=?').get(id);assert.equal(org.slug,'estudio-nandu');assert.equal(org.status,'trial');
assert.deepEqual({...sql.prepare('SELECT plan_id,status FROM subscriptions WHERE org_id=?').get(id)},{plan_id:'essential',status:'trialing'});
const ms=await membershipOf(DB,'duena@example.com');assert.equal(ms.org_id,id);assert.equal(ms.role,'owner');
// Correo ya usado en otra agencia, datos no válidos, plan inexistente
assert.equal((await call(admin,{action:'createAgency',name:'Otra',owner_email:'duena@example.com'})).status,409);
assert.equal((await call(admin,{action:'createAgency',name:'Otra',owner_email:'equipo@example.com'})).status,409);
assert.equal((await call(admin,{action:'createAgency',name:'O',owner_email:'nuevo@example.com'})).status,400);
assert.equal((await call(admin,{action:'createAgency',name:'Otra',owner_email:'no-es-correo'})).status,400);
assert.equal((await call(admin,{action:'createAgency',name:'Otra',owner_email:'nuevo@example.com',plan_id:'nope'})).status,400);
// Slug único
r=await call(admin,{action:'createAgency',name:'Estudio Nandu',owner_email:'otro@example.com'});assert.equal(r.status,200);
assert.equal(sql.prepare('SELECT slug FROM organizations WHERE id=?').get(r.body.id).slug,'estudio-nandu-2');
// Listado
let list=await get(admin);assert.equal(list.status,200);const row=list.body.agencies.find(a=>a.id===id);
assert.equal(row.owner_email,'duena@example.com');assert.equal(row.plan_id,'essential');assert.equal(row.people,1);assert.ok(list.body.plans.some(p=>p.id==='agency'));
// Cambiar plan y estado
assert.equal((await call(admin,{action:'updateAgency',id,plan_id:'agency',status:'active'})).status,200);
assert.deepEqual({...sql.prepare('SELECT plan_id,status FROM subscriptions WHERE org_id=?').get(id)},{plan_id:'agency',status:'active'});
assert.equal((await call(admin,{action:'updateAgency',id,status:'borrada'})).status,400);
assert.equal((await call(admin,{action:'updateAgency',id:'org_nope',status:'active'})).status,404);
// Barra lateral: conteos de equipo y colaboradores, y renombrar
sql.exec("INSERT INTO users(id,email,name,created_at) VALUES('u_col','col@example.com','Col','2026-01-01')");sql.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) VALUES('m_col',?,'u_col','agency','collaborator','2026-01-01')").run(id);
list=await get(admin);const r2=list.body.agencies.find(a=>a.id===id);assert.equal(r2.collaborators,1);assert.equal(r2.team,1);assert.equal(r2.client_users,0);assert.equal(r2.people,2);assert.equal(r2.posts,0);
assert.equal((await call(admin,{action:'updateAgency',id,name:'Estudio Nuevo'})).status,200);assert.equal(sql.prepare('SELECT name FROM organizations WHERE id=?').get(id).name,'Estudio Nuevo');
assert.equal((await call(admin,{action:'updateAgency',id,name:'x'})).status,400);assert.equal(sql.prepare('SELECT status FROM organizations WHERE id=?').get(id).status,'active');
// Dueño, colaboradores
sql.prepare("INSERT INTO clients(id,org_id,name,color) VALUES('c_ag',?,'Marca A','#fff')").run(id);
assert.equal((await call(admin,{action:'addCollaborator',id,email:'col2@example.com',name:'Col 2',client_id:'nada'})).status,400);
assert.equal((await call(admin,{action:'addCollaborator',id,email:'duena@example.com',name:'X',client_id:'c_ag'})).status,409);
assert.equal((await call(admin,{action:'addCollaborator',id,email:'col2@example.com',name:'Col 2',client_id:'c_ag'})).status,200);
assert.equal(sql.prepare("SELECT role,client_id FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email='col2@example.com'").get(id).client_id,'c_ag');
assert.equal((await call(admin,{action:'removeMember',id,email:'duena@example.com'})).status,409);
assert.equal((await call(admin,{action:'removeMember',id,email:'col2@example.com'})).status,200);assert.equal((await membershipOf(DB,'col2@example.com')),null);
assert.equal((await call(admin,{action:'updateOwner',id,owner_email:'nuevo@example.com',owner_name:'Nuevo'})).status,200);
assert.equal(sql.prepare("SELECT role FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email='nuevo@example.com'").get(id).role,'owner');assert.equal(sql.prepare("SELECT role FROM memberships ms JOIN users u ON u.id=ms.user_id WHERE ms.org_id=? AND u.email='duena@example.com'").get(id).role,'team');
assert.equal((await call(admin,{action:'updateOwner',id,owner_email:'nuevo@example.com',owner_name:'Nuevo Dos'})).status,200);assert.equal(sql.prepare("SELECT name FROM users WHERE email='nuevo@example.com'").get().name,'Nuevo Dos');
assert.equal((await call(admin,{action:'updateOwner',id:'org_blau',owner_email:'otro2@example.com'})).status,400);
list=await get(admin);assert.ok(list.body.agencies.find(a=>a.id===id).members.some(m=>m.email==='nuevo@example.com'&&m.role==='owner'));
assert.deepEqual(list.body.agencies.find(a=>a.id===id).brands.map(b=>b.name),['Marca A']);assert.equal(list.body.agencies.find(a=>a.id===id).series.length,30);assert.equal(list.body.agencies.find(a=>a.id===id).brands[0].collaborators,0);
// Suspender: nadie de esa agencia entra; reactivar devuelve el acceso
assert.equal((await call(admin,{action:'updateAgency',id,status:'suspended'})).status,200);
assert.equal(sql.prepare('SELECT status FROM subscriptions WHERE org_id=?').get(id).status,'paused');
assert.equal(await membershipOf(DB,'duena@example.com'),null);
assert.equal((await call(admin,{action:'updateAgency',id,status:'active'})).status,200);assert.equal((await membershipOf(DB,'duena@example.com')).org_id,id);
// La agencia de Blau no se suspende
assert.equal((await call(admin,{action:'updateAgency',id:'org_blau',status:'suspended'})).status,400);
assert.equal((await call(admin,{action:'updateAgency',id:'org_blau',plan_id:'agency_pro'})).status,200);
assert.equal((await call(admin,{action:'nada'})).status,400);
// Membresías: nombres y precios de los planes, resumen, fundadores, marcas extra y prueba
const list2=await get(admin);assert.deepEqual(list2.body.plans.filter(p=>p.id!=='trial').map(p=>p.name),['Basic','Pro','Business']);
assert.deepEqual(list2.body.plans.find(p=>p.id==='agency').limits.price,{list:29,founder:19,extra_brand:7});
const mine=list2.body.agencies.find(a=>a.id===id);assert.equal(mine.sub_status,'active');assert.equal(mine.monthly,29);assert.equal(mine.limits.brands,3);assert.equal(mine.founder,false);
assert.equal(list2.body.agencies.find(a=>a.id==='org_blau').monthly,0);assert.equal(list2.body.agencies.find(a=>a.id==='org_blau').internal,true);
assert.equal(list2.body.summary.mrr,29);assert.equal(list2.body.summary.paying,1);assert.equal(list2.body.summary.founder_quota,10);
assert.ok(Math.abs(Date.parse(sql.prepare('SELECT trial_ends_at FROM subscriptions WHERE org_id=?').get(r.body.id).trial_ends_at)-Date.now()-14*864e5)<60000,'La prueba nueva dura 14 días');
assert.equal((await call(admin,{action:'updateSubscription',id,founder:true,extra_brands:2,note:'Primera fundadora'})).status,200);
let m2=(await get(admin)).body;let row2=m2.agencies.find(a=>a.id===id);assert.equal(row2.founder,true);assert.equal(row2.monthly,19+2*7);assert.equal(row2.note,'Primera fundadora');assert.equal(m2.summary.founders,1);
assert.equal((await call(admin,{action:'updateSubscription',id,extra_brands:-1})).status,400);assert.equal((await call(admin,{action:'updateSubscription',id,extra_brands:99})).status,400);
assert.equal((await call(admin,{action:'updateSubscription',id})).status,400);assert.equal((await call('equipo@example.com',{action:'updateSubscription',id,founder:false})).status,403);
assert.equal((await call(admin,{action:'updateSubscription',id:'org_nope',founder:true})).status,404);
// Ampliar la prueba solo en prueba; el cupo de fundadores se acaba en 10
assert.equal((await call(admin,{action:'updateSubscription',id,extend_trial_days:7})).status,409);
const other=(await get(admin)).body.agencies.find(a=>a.id===r.body.id);assert.equal((await call(admin,{action:'updateSubscription',id:other.id,extend_trial_days:7})).status,200);
const t0=Date.parse(sql.prepare('SELECT trial_ends_at FROM subscriptions WHERE org_id=?').get(other.id).trial_ends_at);assert.ok(Math.abs(t0-Date.now()-21*864e5)<60000,'La prueba se amplía 7 días');
assert.equal((await call(admin,{action:'updateSubscription',id:other.id,extend_trial_days:0})).status,400);
for(let i=0;i<9;i++){const x=await call(admin,{action:'createAgency',name:'Fundadora '+i,owner_email:`f${i}@example.com`});assert.equal(x.status,200);assert.equal((await call(admin,{action:'updateSubscription',id:x.body.id,founder:true})).status,200);}
assert.equal((await call(admin,{action:'updateSubscription',id:other.id,founder:true})).status,409);
assert.equal((await call(admin,{action:'updateSubscription',id,founder:false})).status,200);assert.equal((await call(admin,{action:'updateSubscription',id:other.id,founder:true})).status,200);
// Estadísticas agregadas de todas las agencias (solo cifras)
{const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'}).format(new Date()),ins=sql.prepare('INSERT INTO posts(id,client_id,title,copy,channel,format,date,status,asset,updated_at,org_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
sql.prepare("INSERT INTO clients(id,name,color,org_id) VALUES('st-a','Marca A','#fff','org_blau'),('st-b','Marca B','#000',?)").run(id);
ins.run('s1','st-a','Secreto','texto privado','Instagram','Reel',today+'T10:00','Publicado','','x','org_blau');ins.run('s2','st-a','T2','','Instagram','Historia',today+'T10:30','Planificado','','x','org_blau');
ins.run('s3','st-a','T3','','LinkedIn','Imagen',today+'T16:00','Idea','','x','org_blau');ins.run('s4','st-b','T4','','Instagram','Historia',today+'T10:00','Aprobado','','x',id);
ins.run('s5','st-b','Antigua','','Instagram','Reel','2020-01-01T10:00','Publicado','','x',id);
{const old=new Date(Date.now()-10*864e5).toISOString().slice(0,10);ins.run('s6','st-a','Prev','','Instagram','Reel',old+'T09:00','Publicado','','x','org_blau');}
const r=await platformApi(new Request('https://app.test/api/platform?stats=1&days=7'),env,{email:admin});assert.equal(r.status,200);const s=await r.json();
assert.equal(s.days,7);assert.equal(s.total,4);assert.equal(s.live,3);assert.equal(s.series.length,7);assert.equal(s.series[6].reel,1);assert.equal(s.series[6].story,2);
assert.deepEqual(s.byChannel.map(c=>[c.channel,c.n]),[['Instagram',3],['LinkedIn',1]]);assert.equal(s.hours[10].n,3);assert.ok(Math.abs(s.perDay.stories-2/7)<1e-9);
assert.equal(s.orgs.find(o=>o.id===id).posts,1);assert.equal(s.orgs.find(o=>o.id==='org_blau').reels,1);assert.ok(!JSON.stringify(s).includes('Secreto')&&!JSON.stringify(s).includes('privado'),'las estadísticas no incluyen títulos ni textos');
assert.equal(s.prev.total,1);assert.equal(s.prev.live,1);assert.equal(s.prev.reels,1);assert.ok(s.heat.some(x=>x.h===10&&x.n===3));
assert.equal((await platformApi(new Request('https://app.test/api/platform?stats=1'),env,{email:'equipo@example.com'})).status,403);
assert.equal((await (await platformApi(new Request('https://app.test/api/platform?stats=1&days=9999'),env,{email:admin})).json()).days,30);}
console.log('Plataforma: acceso, alta de agencias, plan, estado, suspensión y membresías correctos.');
