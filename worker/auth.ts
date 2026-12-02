import {createRemoteJWKSet,jwtVerify,type JWTVerifyGetKey} from 'jose';
import type {Env,User} from './types';
const keySets=new Map<string,ReturnType<typeof createRemoteJWKSet>>();
const mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function keysFor(issuer:string,path:string,keys?:JWTVerifyGetKey){if(keys)return keys;if(!keySets.has(issuer+path))keySets.set(issuer+path,createRemoteJWKSet(new URL(issuer+path)));return keySets.get(issuer+path)!;}
/** Identidad de Cloudflare Access (cabecera firmada) o, si está configurado CLERK_ISSUER, de Clerk (token de sesión en Authorization: Bearer o en la cookie __session). */
export async function authenticate(request:Request,env:Env,keys?:JWTVerifyGetKey):Promise<User|null>{
 if(request.headers.has('Cf-Access-Jwt-Assertion'))return accessUser(request,env,keys);
 return clerkUser(request,env,keys);
}
async function accessUser(request:Request,env:Env,keys?:JWTVerifyGetKey):Promise<User|null>{
 const issuer=env.TEAM_DOMAIN?.replace(/\/$/,'');
 if(!issuer||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!env.POLICY_AUD)return null;
 const token=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!token)return null;
 try{
  const {payload}=await jwtVerify(token,keysFor(issuer,'/cdn-cgi/access/certs',keys),{issuer,audience:env.POLICY_AUD,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email']});
  if(typeof payload.email!=='string'||typeof payload.sub!=='string'||!payload.sub||!mail.test(payload.email))return null;
  const email=payload.email.trim().toLowerCase();
  return {userId:payload.sub,email,displayName:email,provider:'access'};
 }catch{return null;}
}
const sessionToken=(request:Request)=>{
 const bearer=/^Bearer\s+([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('Authorization')??'');if(bearer)return bearer[1];
 return /(?:^|;\s*)__session=([\w-]+\.[\w-]+\.[\w-]+)/.exec(request.headers.get('Cookie')??'')?.[1]??null;
};
/** El token de sesión de Clerk debe llevar un claim «email» (se añade en Clerk > Sessions > Customize session token: {"email":"{{user.primary_email_address}}"}). */
async function clerkUser(request:Request,env:Env,keys?:JWTVerifyGetKey):Promise<User|null>{
 const issuer=env.CLERK_ISSUER?.replace(/\/$/,'');
 if(!issuer||!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(issuer))return null;
 const token=sessionToken(request);
 if(!token)return null;
 try{
  const {payload}=await jwtVerify(token,keysFor(issuer,'/.well-known/jwks.json',keys),{issuer,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email']});
  if(typeof payload.email!=='string'||typeof payload.sub!=='string'||!payload.sub||!mail.test(payload.email))return null;
  if(payload.azp!==undefined&&env.APP_ORIGIN&&payload.azp!==env.APP_ORIGIN)return null;
  if(payload.sts!==undefined&&payload.sts!=='active')return null;
  const email=payload.email.trim().toLowerCase();
  return {userId:'clerk:'+payload.sub,email,displayName:email,provider:'clerk'};
 }catch{return null;}
}
