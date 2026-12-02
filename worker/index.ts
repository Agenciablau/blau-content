import {authenticate} from './auth';
import {linkClerkIdentity} from './identity';
import {createWorkspaceApi} from './workspace';
import type {Env} from './types';
import {integrationApi,processStoryQueue,cleanupMedia} from './integrations';
import {platformApi} from './platform';
import {sendDigests} from './email-digest';
import {autoApprove} from './auto-approve';
/** Con Clerk activo el navegador carga clerk-js, habla con su API y muestra imágenes y el desafío anti-bots (Cloudflare y Clerk Protect) desde estos orígenes. */
function clerkSources(env?:Env){const issuer=env?.CLERK_ISSUER?.replace(/\/$/,'');return issuer&&/^pk_(test|live)_[\w=-]+$/.test(env?.CLERK_PUBLISHABLE_KEY??'')&&/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(issuer)?issuer:'';}
function security(response:Response,env?:Env){const clerk=clerkSources(env);const h=new Headers(response.headers);h.set('Cache-Control','no-store');h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','same-origin');h.set('X-Frame-Options','DENY');h.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');h.set('Content-Security-Policy',`default-src 'self'; script-src 'self'${clerk?' '+clerk+' https://challenges.cloudflare.com https://cdn.protect.clerk.com':''}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://drive.google.com https://*.googleusercontent.com${clerk?' https://img.clerk.com':''}; connect-src 'self'${clerk?' '+clerk:''}; font-src 'self'; frame-src https://drive.google.com${clerk?' https://challenges.cloudflare.com':''}; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`);return new Response(response.body,{status:response.status,headers:h});}
export default {
 async scheduled(controller:ScheduledController,env:Env){await Promise.allSettled([processStoryQueue(env),sendDigests(env),autoApprove(env),...(new Date(controller.scheduledTime).getUTCMinutes()===17?[cleanupMedia(env)]:[])]);},
 async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url),secure=(r:Response)=>security(r,env);
  if(url.pathname==='/api/public-config'&&request.method==='GET'){const clerk=!!clerkSources(env);return secure(Response.json({clerk:clerk?{publishableKey:env.CLERK_PUBLISHABLE_KEY}:null}));}
  if(!(env.TEAM_DOMAIN&&env.POLICY_AUD||env.CLERK_ISSUER)||!env.ADMIN_EMAIL||!env.DB)return secure(new Response('Blau Content está pendiente de configuración. Conecta D1 y configura ADMIN_EMAIL, TEAM_DOMAIN y POLICY_AUD en Cloudflare.',{status:503}));
  if(env.APP_ORIGIN&&url.origin!==env.APP_ORIGIN)return secure(new Response('Utiliza la dirección oficial de Blau Content.',{status:403}));
  // Google vuelve aquí sin la sesión de Clerk (su token dura un minuto): se pasa el resultado a la app, que lo termina con su sesión.
  if(url.pathname==='/api/integrations/drive/callback'&&request.method==='GET'){const p=new URLSearchParams();for(const k of ['state','code','error'])if(url.searchParams.has(k))p.set(k,url.searchParams.get(k)!.slice(0,2000));return secure(Response.redirect(url.origin+'/#drive-callback?'+p,303));}
  const user=await authenticate(request,env);
  if(user?.provider==='clerk'&&!await linkClerkIdentity(env.DB,user))return secure(Response.json({error:'Esta cuenta no puede acceder. Contacta con el administrador.'},{status:403}));
  if(!user){if(url.pathname.startsWith('/api/'))return secure(Response.json({error:'Inicia sesión con tu correo para acceder.'},{status:401}));if(clerkSources(env)&&(request.method==='GET'||request.method==='HEAD')&&!url.pathname.startsWith('/auth/'))return secure(await env.ASSETS.fetch(request));return secure(new Response('<!doctype html><html lang="es"><meta charset="utf-8"><title>Blau Content</title><h1>Blau Content</h1><p>Inicia sesión mediante el acceso de Cloudflare.</p><a href="/cdn-cgi/access/login">Iniciar sesión</a></html>',{status:401,headers:{'Content-Type':'text/html; charset=utf-8'}}));}
  if(url.pathname==='/auth/logout')return Response.redirect(url.origin+'/cdn-cgi/access/logout',302);
  if(url.pathname.startsWith('/api/integrations')){try{return secure(await integrationApi(request,env,user));}catch{return secure(Response.json({error:'No se pudo completar la integración. Revisa la configuración y las migraciones.'},{status:500}));}}
  if(url.pathname==='/api/platform'){
   if(request.method!=='GET'&&request.method!=='POST')return secure(new Response('Método no permitido.',{status:405,headers:{Allow:'GET, POST'}}));
   if(request.method==='POST'&&(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json')))return secure(Response.json({error:'Origen o formato no permitido.'},{status:403}));
   try{return secure(await platformApi(request,env,user));}catch{return secure(Response.json({error:'No se pudo completar la acción de plataforma.'},{status:500}));}
  }
  if(url.pathname==='/api/workspace'){
   if(request.method!=='GET'&&request.method!=='POST')return secure(new Response('Método no permitido.',{status:405,headers:{Allow:'GET, POST'}}));
   if(request.method==='POST'&&(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json')))return secure(Response.json({error:'Origen o formato no permitido.'},{status:403}));
   if(request.method==='POST'&&Number(request.headers.get('Content-Length')??0)>8000000)return secure(Response.json({error:'La copia es demasiado grande.'},{status:413}));
   try{const api=createWorkspaceApi(env,user);return secure(request.method==='GET'?await api.GET(request):await api.POST(request));}catch{return secure(Response.json({error:'No se pudo completar la operación. Comprueba que la base de datos tiene sus migraciones aplicadas.'},{status:500}));}
  }
  if(url.pathname.startsWith('/api/'))return secure(new Response('No encontrado.',{status:404}));
  return secure(await env.ASSETS.fetch(request));
 }
};
