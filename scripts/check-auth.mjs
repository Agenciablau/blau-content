import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import {generateKeyPair,SignJWT} from 'jose';
const src=ts.transpileModule(readFileSync('worker/auth.ts','utf8').replace("from 'jose'",`from '${import.meta.resolve('jose')}'`),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {authenticate}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const {privateKey,publicKey}=await generateKeyPair('RS256');
const keys=async()=>publicKey;
const env={TEAM_DOMAIN:'https://blau-test.cloudflareaccess.com',POLICY_AUD:'test-audience'};
async function token(options={}){return new SignJWT(options.payload??{email:'OWNER@example.com'}).setProtectedHeader({alg:'RS256'}).setSubject('verified-subject').setIssuedAt().setExpirationTime(options.exp??'1h').setIssuer(options.issuer??env.TEAM_DOMAIN).setAudience(options.aud??env.POLICY_AUD).sign(privateKey);}
const request=t=>new Request('https://content.getblau.com/',{headers:t?{'Cf-Access-Jwt-Assertion':t}: {}});
assert.equal(await authenticate(request(),env,keys),null);
assert.equal(await authenticate(new Request('https://content.getblau.com/',{headers:{'Cf-Access-Authenticated-User-Email':'owner@example.com','oai-authenticated-user-email':'owner@example.com'}}),env,keys),null);
assert.equal((await authenticate(request(await token()),env,keys)).email,'owner@example.com');
for(const options of [{aud:'wrong-audience'},{issuer:'https://evil.example'},{exp:Math.floor(Date.now()/1000)-60},{payload:{name:'Missing email'}}])assert.equal(await authenticate(request(await token(options)),env,keys),null);
assert.equal(await authenticate(request('invalid.jwt'),env,keys),null);
assert.equal(await authenticate(request(await token()),{},keys),null);
assert.equal(await authenticate(request(await token()),{...env,TEAM_DOMAIN:'http://blau-test.cloudflareaccess.com'},keys),null);
const other=await generateKeyPair('RS256');assert.equal(await authenticate(request(await token()),env,async()=>other.publicKey),null);
console.log('Passed: signed identity, audience, issuer, expiry, invalid signatures, spoofed headers and missing configuration.');

// Clerk: token de sesión en Authorization o cookie __session, con claim email.
const clerk={CLERK_ISSUER:'https://blau-test.clerk.accounts.dev',APP_ORIGIN:'https://content.getblau.com'};
async function clerkToken(options={}){return new SignJWT(options.payload??{email:'Team@Example.com',azp:'https://content.getblau.com'}).setProtectedHeader({alg:'RS256'}).setSubject('user_123').setIssuedAt().setExpirationTime(options.exp??'1h').setIssuer(options.issuer??clerk.CLERK_ISSUER).sign(privateKey);}
const bearer=t=>new Request('https://content.getblau.com/api/workspace',{headers:{Authorization:'Bearer '+t}});
const cookie=t=>new Request('https://content.getblau.com/',{headers:{Cookie:'a=b; __session='+t}});
const ok=await authenticate(bearer(await clerkToken()),clerk,keys);assert.deepEqual({...ok},{userId:'clerk:user_123',email:'team@example.com',displayName:'team@example.com',provider:'clerk'});
assert.equal((await authenticate(cookie(await clerkToken()),clerk,keys)).email,'team@example.com');
assert.equal(await authenticate(bearer(await clerkToken()),{},keys),null,'Sin CLERK_ISSUER no se acepta Clerk');
assert.equal(await authenticate(bearer(await clerkToken()),{CLERK_ISSUER:'http://blau-test.clerk.accounts.dev'},keys),null);
assert.equal(await authenticate(bearer(await clerkToken()),{CLERK_ISSUER:'https://blau-test.clerk.accounts.dev/x'},keys),null);
for(const options of [{issuer:'https://evil.example'},{exp:Math.floor(Date.now()/1000)-60},{payload:{azp:'https://content.getblau.com'}},{payload:{email:'a@b.co',azp:'https://otra-app.example'}},{payload:{email:'not-an-email'}},{payload:{email:'a@b.co',sts:'pending'}}])assert.equal(await authenticate(bearer(await clerkToken(options)),clerk,keys),null);
assert.equal(await authenticate(bearer('invalid.jwt'),clerk,keys),null);assert.equal(await authenticate(bearer(await clerkToken()),clerk,async()=>other.publicKey),null);
assert.equal(await authenticate(new Request('https://content.getblau.com/',{headers:{'X-Clerk-User-Email':'team@example.com'}}),clerk,keys),null);
// Con la cabecera de Access solo cuenta Access, aunque haya un token de Clerk válido.
assert.equal(await authenticate(new Request('https://content.getblau.com/',{headers:{'Cf-Access-Jwt-Assertion':'invalid.jwt',Authorization:'Bearer '+await clerkToken()}}),{...env,...clerk},keys),null);
assert.equal((await authenticate(request(await token()),{...env,...clerk},keys)).provider,'access');
// Enlace con el usuario propio.
const idSrc=ts.transpileModule(readFileSync('worker/identity.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {linkClerkIdentity}=await import('data:text/javascript;base64,'+Buffer.from(idSrc).toString('base64'));
const sql=new DatabaseSync(':memory:');for(const m of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+m,'utf8'));
class St{constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new St(this.q,a);}async first(){return sql.prepare(this.q).get(...this.a)??null;}async run(){const r=sql.prepare(this.q).run(...this.a);return {meta:{changes:Number(r.changes)}};}}
const db={prepare:q=>new St(q),async batch(l){const o=[];for(const s of l)o.push(await s.run());return o;}};
sql.exec("INSERT INTO workspace(id,owner,email) VALUES(1,'cf-owner','boss@example.com');INSERT INTO members(email,role,client_id,name,permissions) VALUES('team@example.com','team',NULL,'T','');INSERT INTO members(email,role,client_id,name,permissions) VALUES('off@example.com','team',NULL,'O','')");
sql.exec("UPDATE users SET disabled_at='x' WHERE email='off@example.com'");
const u=(sub,email)=>({userId:'clerk:'+sub,email,displayName:email,provider:'clerk'});
assert.equal(await linkClerkIdentity(db,u('user_123','team@example.com')),true);
assert.equal(sql.prepare("SELECT COUNT(*) n FROM auth_identities WHERE provider='clerk' AND subject='user_123'").get().n,1,'Se enlaza la identidad con el usuario del mismo correo');
assert.ok(sql.prepare("SELECT last_login_at FROM users WHERE email='team@example.com'").get().last_login_at);
assert.equal(await linkClerkIdentity(db,u('user_123','team@example.com')),true);assert.equal(sql.prepare('SELECT COUNT(*) n FROM auth_identities').get().n,1,'No se duplica');
assert.equal(await linkClerkIdentity(db,u('user_999','team@example.com')),false,'Otra identidad de Clerk con el mismo correo se rechaza');
assert.equal(await linkClerkIdentity(db,u('user_off','off@example.com')),false,'Usuario desactivado');
assert.equal(await linkClerkIdentity(db,u('user_new','nadie@example.com')),true);assert.equal(sql.prepare("SELECT COUNT(*) n FROM users WHERE email='nadie@example.com'").get().n,0,'No se crean usuarios por entrar con Clerk');
sql.exec("UPDATE users SET disabled_at='x' WHERE email='team@example.com'");assert.equal(await linkClerkIdentity(db,u('user_123','team@example.com')),false,'Un usuario desactivado pierde el acceso aunque ya esté enlazado');
console.log('Passed: Clerk session tokens (issuer, expiry, authorized party, email claim, cookie and bearer) and identity linking without creating users.');
