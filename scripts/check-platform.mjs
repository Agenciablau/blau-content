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
const list=await get(admin);assert.equal(list.status,200);const row=list.body.agencies.find(a=>a.id===id);
assert.equal(row.owner_email,'duena@example.com');assert.equal(row.plan_id,'essential');assert.equal(row.people,1);assert.ok(list.body.plans.some(p=>p.id==='agency'));
// Cambiar plan y estado
assert.equal((await call(admin,{action:'updateAgency',id,plan_id:'agency',status:'active'})).status,200);
assert.deepEqual({...sql.prepare('SELECT plan_id,status FROM subscriptions WHERE org_id=?').get(id)},{plan_id:'agency',status:'active'});
assert.equal((await call(admin,{action:'updateAgency',id,status:'borrada'})).status,400);
assert.equal((await call(admin,{action:'updateAgency',id:'org_nope',status:'active'})).status,404);
// Suspender: nadie de esa agencia entra; reactivar devuelve el acceso
assert.equal((await call(admin,{action:'updateAgency',id,status:'suspended'})).status,200);
assert.equal(sql.prepare('SELECT status FROM subscriptions WHERE org_id=?').get(id).status,'paused');
assert.equal(await membershipOf(DB,'duena@example.com'),null);
assert.equal((await call(admin,{action:'updateAgency',id,status:'active'})).status,200);assert.equal((await membershipOf(DB,'duena@example.com')).org_id,id);
// La agencia de Blau no se suspende
assert.equal((await call(admin,{action:'updateAgency',id:'org_blau',status:'suspended'})).status,400);
assert.equal((await call(admin,{action:'updateAgency',id:'org_blau',plan_id:'agency_pro'})).status,200);
assert.equal((await call(admin,{action:'nada'})).status,400);
console.log('Plataforma: acceso, alta de agencias, plan, estado y suspensión correctos.');
