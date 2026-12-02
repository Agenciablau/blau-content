import type {Env} from './types';
/** Invita por correo a Clerk (modo «Invite-only»). 'off' sin clave o sin Clerk; 'exists' si ya tiene cuenta. */
export async function inviteClerk(env:Env,email:string):Promise<'sent'|'exists'|'off'|'failed'>{
 if(!env.CLERK_SECRET_KEY||!env.CLERK_ISSUER)return 'off';
 try{
  const r=await fetch('https://api.clerk.com/v1/invitations',{method:'POST',headers:{Authorization:'Bearer '+env.CLERK_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({email_address:email,redirect_url:env.APP_ORIGIN||undefined,notify:true,ignore_existing:true})});
  if(r.ok)return 'sent';
  const e:any=await r.json().catch(()=>({}));
  return r.status===422&&/exist|taken/i.test(JSON.stringify(e.errors?.map((x:any)=>x.code)??''))?'exists':'failed';
 }catch{return 'failed';}
}
