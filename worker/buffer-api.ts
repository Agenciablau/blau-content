import type {Env} from './types';
import {unseal} from './drive-api';
import {DEFAULT_ORG} from './org';
export class BufferRequestError extends Error{constructor(message:string,public definitive=false){super(message);}}
/** Clave de Buffer de la agencia: la que guardó su administrador o, solo para Blau, la de Cloudflare. */
export async function bufferKey(env:Env,org:string){const row=await env.DB!.prepare("SELECT secret_encrypted FROM org_integrations WHERE org_id=? AND kind='buffer'").bind(org).first<{secret_encrypted:string}>();return row?await unseal(env,row.secret_encrypted):org===DEFAULT_ORG?env.BUFFER_API_KEY:undefined;}
export async function bufferQuery(key:string|undefined,query:string,variables:Record<string,unknown>={}){
 if(!key)throw new BufferRequestError('Configura la conexión con Buffer.',true);
 let response:Response;try{response=await fetch('https://api.buffer.com',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(30000)});}catch{throw new BufferRequestError('No se ha recibido confirmación de Buffer. Revisa el envío antes de repetirlo.');}
 let body:any;try{body=await response.json();}catch{throw new BufferRequestError('Buffer no devolvió una confirmación válida.');}
 if(!response.ok||body.errors?.length){const detail=[response.ok?'':`HTTP ${response.status}`,...(Array.isArray(body.errors)?body.errors:[]).slice(0,2).map((e:any)=>String(e?.message??'').replace(/\s+/g,' ').slice(0,200)).filter(Boolean)].join(' · ');throw new BufferRequestError(response.status===401?'La clave de Buffer no es válida.':'Buffer rechazó la petición. Revisa la conexión y los permisos.'+(detail?` Detalle de Buffer: ${detail}`:''),response.status===401||response.status===403||response.status===429);}
 return body.data;
}
export async function bufferChannels(key:string|undefined){
 const data=await bufferQuery(key,'query { account { organizations { id name } } }');const result:any[]=[];
 for(const org of data.account.organizations){const channels=await bufferQuery(key,'query($input:ChannelsInput!){channels(input:$input){id name displayName service isDisconnected isQueuePaused hasActiveMemberDevice}}',{input:{organizationId:org.id}});for(const c of channels.channels)if(['instagram','linkedin'].includes(c.service))result.push({...c,organizationId:org.id,organizationName:org.name});}
 return result;
}
export const remotePostFields='id status schedulingType notificationStatus dueAt';
