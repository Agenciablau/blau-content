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
apply(old,files.filter(f=>f>='0025'&&f<'0028'));
assert.equal(q(old,'SELECT org_id FROM posts')[0].org_id,'org_blau','Los datos existentes pasan a la agencia de Blau');
assert.equal(q(old,'SELECT COUNT(*) n FROM members')[0].n,1,'Las tablas antiguas siguen intactas');
assert.deepEqual({...q(old,'SELECT org_id,week,focus,note FROM week_notes')[0]},{org_id:'org_blau',week:'2030-03-04',focus:'["a"]',note:'nota'},'La reconstrucción de week_notes conserva los datos');
assert.deepEqual({...q(old,'SELECT org_id,kind,ref_id FROM week_hidden')[0]},{org_id:'org_blau',kind:'task',ref_id:'t1'},'La reconstrucción de week_hidden conserva los datos');
// Borrar una marca (como hace el Worker actual) no debe fallar por las tablas nuevas.
old.exec("DELETE FROM members WHERE client_id='c1'; DELETE FROM posts WHERE client_id='c1'; DELETE FROM clients WHERE id='c1'");
assert.equal(q(old,"SELECT COUNT(*) n FROM clients WHERE id='c1'")[0].n,0,'Se puede borrar una marca');

// 1b. Datos iniciales: los accesos actuales pasan a usuarios y membresías, y los cambios posteriores se reflejan solos.
const acc=new DatabaseSync(':memory:');apply(acc,upto('0025'));
acc.exec(`INSERT INTO clients(id,name,color) VALUES('c1','A','#fff'),('c2','B','#000');
INSERT INTO workspace VALUES(1,'o','Owner@Example.com','Owner');
INSERT INTO members(email,role,client_id,name,permissions) VALUES('owner@example.com','client','c1','Owner','');
INSERT INTO members(email,role,client_id,name,permissions) VALUES('team@example.com','team',NULL,'T',''),('cli@example.com','client','c1','C',''),('col@example.com','collaborator','c1','Col','["posts_edit"]');
INSERT INTO member_clients VALUES('col@example.com','c2');`);
apply(acc,files.filter(f=>f>='0025'&&f<'0028'));
const info=e=>({...q(acc,'SELECT m.scope,m.role,m.client_id,m.permissions FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.email=? AND m.org_id=?',e,'org_blau')[0]});
assert.equal(q(acc,'SELECT COUNT(*) n FROM organizations')[0].n,1);assert.equal(q(acc,'SELECT COUNT(*) n FROM roles')[0].n,9);
assert.deepEqual(info('owner@example.com'),{scope:'agency',role:'owner',client_id:null,permissions:''},'El propietario del espacio es owner aunque figure como cliente en members');
assert.equal(info('team@example.com').role,'team','Correos en minúsculas');
assert.deepEqual(info('cli@example.com'),{scope:'client',role:'client_approver',client_id:'c1',permissions:''});
assert.deepEqual(info('col@example.com'),{scope:'agency',role:'collaborator',client_id:'c1',permissions:'["posts_edit"]'});
const extra=e=>q(acc,'SELECT mc.client_id FROM membership_clients mc JOIN memberships m ON m.id=mc.membership_id JOIN users u ON u.id=m.user_id WHERE u.email=? ORDER BY 1',e).map(r=>r.client_id);
assert.deepEqual(extra('col@example.com'),['c2'],'Las marcas extra del colaborador se copian');
assert.equal(q(acc,"SELECT name FROM users WHERE email='owner@example.com'")[0].name,'Owner');
// Lo que el Worker actual escribe después se refleja en las tablas nuevas.
acc.exec(`INSERT INTO member_clients VALUES('col@example.com','c1');
INSERT INTO members(email,role,client_id,name,permissions) VALUES('new@example.com','team',NULL,'Nueva','');
INSERT INTO members(email,role,client_id,name,permissions) VALUES('late@example.com','collaborator','c2','','');
INSERT INTO member_clients VALUES('late@example.com','c1');
INSERT INTO member_clients VALUES('ghost@example.com','c1');`);
assert.equal(info('new@example.com').role,'team');assert.deepEqual(extra('col@example.com'),['c1','c2']);assert.deepEqual(extra('late@example.com'),['c1']);
acc.exec("UPDATE members SET role='client',client_id='c2' WHERE email='new@example.com'");assert.deepEqual(info('new@example.com'),{scope:'client',role:'client_approver',client_id:'c2',permissions:''});
acc.exec("UPDATE members SET permissions='[\"tasks_edit\"]' WHERE email='col@example.com'");assert.equal(info('col@example.com').permissions,'["tasks_edit"]');
acc.exec("DELETE FROM member_clients WHERE email='col@example.com' AND client_id='c1'");assert.deepEqual(extra('col@example.com'),['c2']);
acc.exec("DELETE FROM member_clients WHERE client_id='c2';DELETE FROM members WHERE email IN ('cli@example.com','new@example.com')");
assert.equal(q(acc,"SELECT COUNT(*) n FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.email IN ('cli@example.com','new@example.com')")[0].n,0,'Al quitar un acceso desaparece su membresía');
acc.exec("DELETE FROM members WHERE email='owner@example.com'");assert.equal(info('owner@example.com').role,'owner','El propietario no pierde su membresía al salir de members');
acc.exec("UPDATE workspace SET owner_name='Nuevo nombre'");assert.equal(q(acc,"SELECT name FROM users WHERE email='owner@example.com'")[0].name,'Nuevo nombre');
acc.exec("INSERT INTO members(email,role,client_id,name,permissions) VALUES('x@example.com','client',NULL,'','')");assert.equal(q(acc,"SELECT COUNT(*) n FROM users WHERE email='x@example.com'")[0].n,1,'Datos incompletos no rompen la escritura del Worker');
// Las sentencias del Worker (upsert, INSERT OR IGNORE) con un usuario que ya existe de antes no deben fallar.
acc.exec("INSERT INTO members(email,role,client_id,name,permissions) VALUES('cli@example.com','client','c1','C','') ON CONFLICT(email) DO UPDATE SET role=excluded.role,client_id=excluded.client_id");
acc.exec("INSERT INTO members(email,role,client_id,name,permissions) VALUES('cli@example.com','team',NULL,'C','') ON CONFLICT(email) DO UPDATE SET role=excluded.role,client_id=excluded.client_id");assert.equal(info('cli@example.com').role,'team');
acc.exec("INSERT OR IGNORE INTO member_clients(email,client_id) VALUES('col@example.com','c2')");acc.exec("INSERT OR IGNORE INTO member_clients(email,client_id) VALUES('col@example.com','c2')");assert.deepEqual(extra('col@example.com'),['c2']);
// Un espacio recién creado (sin datos previos) también refleja al propietario.
const fresh=new DatabaseSync(':memory:');apply(fresh,files.filter(f=>f<'0029'));fresh.exec("INSERT OR IGNORE INTO workspace(id,owner,email) VALUES(1,'o','boss@example.com')");
assert.equal(q(fresh,"SELECT m.role FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.email='boss@example.com'")[0].role,'owner');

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
// 0028: Lose Studio nace con su propietario y sin tocar la agencia de Blau.
{
 const db=new DatabaseSync(':memory:');apply(db,files);
 assert.equal(q(db,"SELECT COUNT(*) n FROM memberships WHERE org_id='org_lose' AND role='owner'")[0].n,1);
 assert.equal(q(db,"SELECT COUNT(*) n FROM memberships WHERE org_id='org_blau'")[0].n,0);
 console.log('Passed: 0028 creates the Lose Studio agency with one owner and leaves Blau untouched.');
}
// 0029: sin espejos; los accesos ya escritos se conservan y members deja de influir.
{
 apply(acc,files.filter(f=>f>='0028'&&f<'0030'));
 assert.equal(q(acc,"SELECT COUNT(*) n FROM sqlite_master WHERE type='trigger' AND name LIKE '%mirror%'")[0].n,0,'Sin espejos');
 const before=q(acc,"SELECT COUNT(*) n FROM memberships WHERE org_id='org_blau'")[0].n;
 acc.exec("INSERT INTO members(email,role,client_id,name,permissions) VALUES('solo@example.com','team',NULL,'','');DELETE FROM members WHERE email='col@example.com'");
 assert.equal(q(acc,"SELECT COUNT(*) n FROM memberships WHERE org_id='org_blau'")[0].n,before,'members ya no cambia las membresías');
 assert.equal(info('col@example.com').role,'collaborator');
 console.log('Passed: 0029 removes the mirrors, keeps memberships and legacy writes no longer change access.');
}
// 0030: las franjas de resúmenes se conservan y pasan a ser únicas por agencia.
{
 const db=new DatabaseSync(':memory:');apply(db,files.filter(f=>f<'0030'));
 db.exec("INSERT INTO email_digests(slot,window_from,window_to,sent,error,created_at) VALUES('team:2030-01-01 10:00','a','b',3,'','c')");
 apply(db,files.filter(f=>f>='0030'));
 assert.deepEqual({...q(db,'SELECT org_id,slot,sent FROM email_digests')[0]},{org_id:'org_blau',slot:'team:2030-01-01 10:00',sent:3});
 db.exec("INSERT INTO email_digests(org_id,slot,window_from,window_to,created_at) VALUES('org_lose','team:2030-01-01 10:00','a','b','c')");
 assert.throws(()=>db.exec("INSERT INTO email_digests(org_id,slot,window_from,window_to,created_at) VALUES('org_lose','team:2030-01-01 10:00','a','b','c')"));
 console.log('Passed: 0030 keeps digest slots and makes them unique per agency.');
}
// 0031: la conexión de Drive de Blau pasa a org_integrations sin descifrarla.
{
 const db=new DatabaseSync(':memory:');apply(db,files.filter(f=>f<'0031'));
 db.exec("INSERT INTO drive_connection(id,refresh_token,connected_at) VALUES(1,'iv.sellado','2030-01-01')");
 apply(db,files.filter(f=>f>='0031'));
 assert.deepEqual({...q(db,"SELECT org_id,kind,secret_encrypted,connected_at FROM org_integrations WHERE kind='drive'")[0]},{org_id:'org_blau',kind:'drive',secret_encrypted:'iv.sellado',connected_at:'2030-01-01'});
 const empty=new DatabaseSync(':memory:');apply(empty,files);assert.equal(q(empty,'SELECT COUNT(*) n FROM org_integrations')[0].n,0,'Sin Drive previo no se crea nada');
 console.log('Passed: 0031 moves the Blau Drive connection into org_integrations.');
}
