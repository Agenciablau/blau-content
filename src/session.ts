let signOutFn:(()=>Promise<void>)|null=null;
/** Con Clerk activo, las llamadas a /api llevan el token de sesión y cerrar sesión pasa por Clerk. */
export function installAuth(getToken:()=>Promise<string|null>,signOut:()=>Promise<void>){
 signOutFn=signOut;
 const base=window.fetch.bind(window);
 window.fetch=async(input:RequestInfo|URL,init?:RequestInit)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,window.location.href);
  if(url.origin!==window.location.origin||!url.pathname.startsWith('/api/')||url.pathname==='/api/public-config')return base(input,init);
  const token=await getToken().catch(()=>null);
  if(!token)return base(input,init);
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));headers.set('Authorization','Bearer '+token);
  return base(input,{...init,headers});
 };
}
/** Enlace «cerrar sesión»: con Clerk cierra su sesión; sin Clerk sigue el enlace de Cloudflare Access. */
export function logout(e:{preventDefault():void}){if(!signOutFn)return;e.preventDefault();signOutFn().finally(()=>window.location.assign('/'));}
