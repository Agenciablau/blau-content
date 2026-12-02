// Puerta de entrada del Worker con y sin Clerk: configuración pública, CSP, páginas sin sesión y acceso con token de Clerk.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {seat} from './seat.mjs';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'esbuild';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
const bundle=await build({entryPoints:['worker/index.ts'],bundle:true,write:false,format:'esm',platform:'node',target:'es2022'});
const worker=(await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))).default;
const sql=new DatabaseSync(':memory:');for(const m of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('migrations/'+m,'utf8'));
class St{constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new St(this.q,a);}async first(){return sql.prepare(this.q).get(...this.a)??null;}async all(){return {results:sql.prepare(this.q).all(...this.a)};}async run(){const r=sql.prepare(this.q).run(...this.a);return {meta:{changes:Number(r.changes)}};}}
const DB={prepare:q=>new St(q),async batch(l){const o=[];for(const s of l)o.push(await s.run());return o;}};
seat(sql,'boss@example.com','owner');
const {privateKey,publicKey}=await generateKeyPair('RS256');const jwk={...await exportJWK(publicKey),kid:'k1',alg:'RS256',use:'sig'};
const issuer='https://blau-test.clerk.accounts.dev';
const realFetch=globalThis.fetch;globalThis.fetch=async(u,o)=>String(u)===issuer+'/.well-known/jwks.json'?Response.json({keys:[jwk]}):realFetch(u,o);
const assets=[];const ASSETS={fetch:async r=>{assets.push(new URL(r.url).pathname);return new Response('<html>app</html>',{headers:{'Content-Type':'text/html'}});}};
const base={DB,ASSETS,ADMIN_EMAIL:'boss@example.com',APP_ORIGIN:'https://content.getblau.com'};
const access={...base,TEAM_DOMAIN:'https://blau.cloudflareaccess.com',POLICY_AUD:'aud'};
const clerk={...base,CLERK_ISSUER:issuer,CLERK_PUBLISHABLE_KEY:'pk_test_abc123'};
const get=(env,path,headers={})=>worker.fetch(new Request('https://content.getblau.com'+path,{headers}),env);
const token=async(email='boss@example.com')=>new SignJWT({email,azp:'https://content.getblau.com'}).setProtectedHeader({alg:'RS256',kid:'k1'}).setSubject('user_1').setIssuedAt().setExpirationTime('1h').setIssuer(issuer).sign(privateKey);
// Configuración pública
assert.deepEqual(await (await get(access,'/api/public-config')).json(),{clerk:null},'Sin Clerk no hay configuración pública');
assert.deepEqual(await (await get(clerk,'/api/public-config')).json(),{clerk:{publishableKey:'pk_test_abc123'}});
assert.deepEqual(await (await get({...clerk,CLERK_PUBLISHABLE_KEY:'sk_live_secreta'},'/api/public-config')).json(),{clerk:null},'Una clave que no es publicable no se expone');
assert.deepEqual(await (await get({...clerk,CLERK_ISSUER:'http://mal.example'},'/api/public-config')).json(),{clerk:null});
// Sin sesión
let r=await get(access,'/');assert.equal(r.status,401);assert.ok((await r.text()).includes('acceso de Cloudflare'),'Sin Clerk se mantiene el aviso de Access');
r=await get(clerk,'/');assert.equal(r.status,200);assert.ok((await r.text()).includes('app'),'Con Clerk se sirve la aplicación para que muestre la entrada');assert.deepEqual(assets,['/']);
assert.equal((await get(clerk,'/api/workspace')).status,401,'Los datos siguen exigiendo sesión');assert.equal((await get(clerk,'/api/integrations')).status,401);
assert.equal((await worker.fetch(new Request('https://content.getblau.com/api/workspace',{method:'POST',body:'{}'}),clerk)).status,401);
assert.equal((await get(clerk,'/auth/logout')).status,401,'Las rutas /auth no se sirven sin sesión');
r=await get(clerk,'/api/integrations/drive/callback?state=abc&code=xyz&scope=s&evil=1');assert.equal(r.status,303,'Google vuelve sin sesión de Clerk');assert.equal(r.headers.get('Location'),'https://content.getblau.com/#drive-callback?state=abc&code=xyz','Se pasa a la app solo state y code, en el fragmento');
// CSP
const csp=r=>r.headers.get('Content-Security-Policy');
assert.ok(!csp(await get(access,'/api/public-config')).includes('clerk'),'Sin Clerk la política no cambia');assert.ok(!csp(await get(access,'/')).includes('challenges.cloudflare.com'));
const policy=csp(await get(clerk,'/'));assert.ok(policy.includes("script-src 'self' "+issuer+' https://challenges.cloudflare.com https://cdn.protect.clerk.com')&&policy.includes("connect-src 'self' "+issuer)&&policy.includes('https://img.clerk.com')&&policy.includes("frame-ancestors 'none'")&&policy.includes("default-src 'self'"));
// Con token de Clerk
r=await get(clerk,'/api/workspace',{Authorization:'Bearer '+await token()});assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).role,'owner','El propietario entra con Clerk por su correo');
r=await get(clerk,'/api/workspace',{Authorization:'Bearer '+await token('otro@example.com')});assert.equal(r.status,403,'Quien no tiene acceso en la app no entra aunque tenga cuenta de Clerk');
assert.equal((await get(clerk,'/api/workspace',{Authorization:'Bearer a.b.c'})).status,401);
assert.equal((await get(access,'/api/workspace',{Authorization:'Bearer '+await token()})).status,401,'Sin CLERK_ISSUER el token de Clerk no vale');
assert.equal(sql.prepare("SELECT COUNT(*) n FROM auth_identities WHERE provider='clerk'").get().n,1,'La identidad de Clerk queda enlazada');
console.log('Passed: Clerk entry gate: public configuration, CSP only with Clerk, app served without session but never data, Clerk token access by verified email, unknown accounts refused.');
{
 const inv=(await import('data:text/javascript;base64,'+Buffer.from((await build({entryPoints:['worker/clerk-invite.ts'],bundle:true,write:false,format:'esm',platform:'node',target:'es2022'})).outputFiles[0].text).toString('base64'))).inviteClerk;
 const calls=[];const prev=globalThis.fetch;let reply=()=>Response.json({});globalThis.fetch=async(u,o)=>{if(String(u).startsWith('https://api.clerk.com/')){calls.push({u:String(u),o});return reply();}return prev(u,o);};
 const env={CLERK_ISSUER:issuer,CLERK_SECRET_KEY:'sk_test_x',APP_ORIGIN:'https://content.example.com'};
 assert.equal(await inv({CLERK_ISSUER:issuer},'a@example.com'),'off');assert.equal(await inv({CLERK_SECRET_KEY:'sk_test_x'},'a@example.com'),'off');assert.equal(calls.length,0,'Sin clave o sin Clerk no se llama a Clerk');
 assert.equal(await inv(env,'a@example.com'),'sent');assert.equal(calls[0].u,'https://api.clerk.com/v1/invitations');assert.equal(calls[0].o.headers.Authorization,'Bearer sk_test_x');
 assert.deepEqual(JSON.parse(calls[0].o.body),{email_address:'a@example.com',redirect_url:'https://content.example.com',notify:true,ignore_existing:true});
 reply=()=>Response.json({errors:[{code:'form_identifier_exists'}]},{status:422});assert.equal(await inv(env,'a@example.com'),'exists');
 reply=()=>Response.json({},{status:500});assert.equal(await inv(env,'a@example.com'),'failed');
 reply=()=>{throw Error('red');};assert.equal(await inv(env,'a@example.com'),'failed');
 globalThis.fetch=prev;console.log('Passed: Clerk invitations: off without key, correct request, existing account tolerated, failures reported.');
}
