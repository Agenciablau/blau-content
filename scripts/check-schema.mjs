import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const files=readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort();
const upto=(n)=>files.filter(f=>f<n);
const q=(db,s,...a)=>db.prepare(s).all(...a);
const apply=(db,list)=>{for(const f of list)db.exec(readFileSync('migrations/'+f,'utf8'));};

// 1. La estructura nueva no toca los datos existentes: todo pasa a la agencia de Blau y las tablas antiguas siguen igual.
const old=new DatabaseSync(':memory:');apply(old,upto('0025'));

old.exec(`INSERT INTO clients(id,name,color) VALUES('c1','A','#fff');
INSERT INTO workspace VALUES(1,'o','owner@example.com','Owner');
INSERT INTO members(email,role,client_id,name,permissions) VALUES('cli@example.com','client','c1','C','');
INSERT INTO posts(id,client_id,title,channel,format,date,status,updated_at) VALUES('p1','c1','t','Instagram','Reel','2026-01-01','Borrador','x');
INSERT INTO week_notes(week,focus,note,updated_at) VALUES('2030-03-04','["a"]','nota','x');
INSERT INTO week_hidden(kind,ref_id,created_at) VALUES('task','t1','x');`);
apply(old,files.filter(f=>f>='0025'));
assert.equal(q(old,'SELECT org_id FROM posts')[0].org_id,'org_blau','Los datos existentes pasan a la agencia de Blau');
assert.equal(q(old,'SELECT COUNT(*) n FROM members')[0].n,1,'Las tablas antiguas siguen intactas');
assert.deepEqual({...q(old,'SELECT org_id,week,focus,note FROM week_notes')[0]},{org_id:'org_blau',week:'2030-03-04',focus:'["a"]',note:'nota'},'La reconstrucción de week_notes conserva los datos');
assert.deepEqual({...q(old,'SELECT org_id,kind,ref_id FROM week_hidden')[0]},{org_id:'org_blau',kind:'task',ref_id:'t1'},'La reconstrucción de week_hidden conserva los datos');
// Borrar una marca (como hace el Worker actual) no debe fallar por las tablas nuevas.
old.exec("DELETE FROM members WHERE client_id='c1'; DELETE FROM posts WHERE client_id='c1'; DELETE FROM clients WHERE id='c1'");
assert.equal(q(old,"SELECT COUNT(*) n FROM clients WHERE id='c1'")[0].n,0,'Se puede borrar una marca');

// 2. Restricciones del esquema nuevo.
const db=new DatabaseSync(':memory:');apply(db,files);
db.exec(`INSERT INTO organizations(id,name,slug,created_at) VALUES('o1','A','a','x'),('o2','B','b','x');
INSERT INTO users(id,email,created_at) VALUES('u1','u@x.com','x');
INSERT INTO clients(id,name,color,org_id) VALUES('c1','Marca','#fff','o1');`);
const fails=(sql,msg)=>assert.throws(()=>db.exec(sql),msg);
fails("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) VALUES('m1','o1','u1','client','client_approver','x')",'Un cliente exige marca');
fails("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) VALUES('m1','o1','u1','otro','team','x')",'Ámbito inválido');
db.exec("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) VALUES('m1','o1','u1','agency','team','x'),('m2','o2','u1','agency','admin','x')");
fails("INSERT INTO memberships(id,org_id,user_id,scope,role,created_at) VALUES('m3','o1','u1','agency','admin','x')",'Un usuario solo una vez por agencia');
fails("INSERT INTO users(id,email,created_at) VALUES('u2','u@x.com','x')",'Correo único');
fails("INSERT INTO auth_identities(id,user_id,provider,subject,created_at) VALUES('a1','u1','clerk','s','x'),('a2','u1','clerk','s','x')",'Identidad única');
assert.equal(q(db,'SELECT COUNT(*) n FROM memberships WHERE user_id=?','u1')[0].n,2,'Un usuario puede estar en varias agencias');

// 3. Toda tabla de datos debe llevar org_id (para no olvidar una al añadir tablas).
const exempt=new Set(['organizations','users','auth_identities','roles','platform_members','plans','billing_events','workspace','members','member_clients','drive_connection','memberships','membership_clients','sqlite_sequence','d1_migrations','_cf_KV']);
for(const {name} of q(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")){
 if(exempt.has(name))continue;
 const cols=q(db,`PRAGMA table_info(${name})`).map(c=>c.name);
 assert.ok(cols.includes('org_id'),`La tabla ${name} no tiene org_id`);
}
console.log('check-schema: ok');
