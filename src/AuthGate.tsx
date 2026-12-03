import {ClerkProvider,SignIn,SignUp,useAuth} from '@clerk/react';
import {esES} from '@clerk/localizations';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {installAuth} from './session';
import MicroSlats from './MicroSlats';
const brand={variables:{colorPrimary:'#003680',borderRadius:'12px',fontFamily:'Arial,Helvetica,sans-serif'},elements:{rootBox:'auth-clerk-root',cardBox:'auth-clerk-box',card:'auth-clerk-card',headerTitle:'auth-clerk-title',headerSubtitle:'auth-clerk-sub',formButtonPrimary:'auth-clerk-primary',formFieldInput:'auth-clerk-input',socialButtonsBlockButton:'auth-clerk-social',footer:'auth-clerk-footer'}};
function Split({children}:{children:ReactNode}){return <main className="auth-split"><section className="auth-left"><div className="auth-form"><img className="auth-logo" src="/blau-logo.png" alt="Blau" width="360" height="160"/>{children}<p className="auth-note">El acceso es solo por invitación. Si no tienes cuenta, pide al administrador de tu agencia que te invite.</p></div></section><aside className="auth-right" aria-hidden="true"><div className="auth-slats"><MicroSlats preset="swell" color="#00e8ff" glintColor="#ffffff" backgroundColor="#000000" slatWidth={10} slatHeight={25} gap={3} roundness={0.75} interactive cursorStrength={1} cursorSize={40} swirl={0} trail={1.4} lean={0} intro/></div><div className="auth-card"><b>Blau Content</b><span>Calendario, aprobaciones y proyectos de tus marcas en un solo lugar.</span></div></aside></main>;}
function Skeleton(){return <div className="auth-skeleton" role="status" aria-label="Cargando"><i/><i/><i/><i/></div>;}
// Muestra el esqueleto hasta que Clerk ha pintado su formulario y entonces hace un único fundido, sin que se vean sus piezas aparecer una a una.
function ClerkSlot({children}:{children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);const [ready,setReady]=useState(false);
 useEffect(()=>{const el=ref.current;if(!el)return;let t=0;const check=()=>{if(el.querySelector('.auth-clerk-card input,.auth-clerk-card button')){window.clearTimeout(t);t=window.setTimeout(()=>setReady(true),120);}};check();const safe=window.setTimeout(()=>setReady(true),3000);const o=new MutationObserver(check);o.observe(el,{childList:true,subtree:true});return()=>{o.disconnect();window.clearTimeout(t);window.clearTimeout(safe);};},[]);
 return <div className={'auth-slot'+(ready?' ready':'')}><div ref={ref} className="auth-slot-form">{children}</div>{!ready&&<Skeleton/>}</div>;
}
function Gate({children}:{children:ReactNode}){
 const {isLoaded,isSignedIn,getToken,signOut}=useAuth();
 const [mode,setMode]=useState<'checking'|'app'|'signin'>('checking');
 useEffect(()=>{
  if(!isLoaded)return;
  if(isSignedIn){installAuth(()=>getToken(),()=>signOut());setMode('app');return;}
  // Si la app sigue detrás de Cloudflare Access, ya hay sesión: solo se pide Clerk cuando el servidor responde 401.
  let live=true;
  fetch('/api/workspace',{cache:'no-store'}).then(r=>{if(live)setMode(r.status===401?'signin':'app');}).catch(()=>{if(live)setMode('signin');});
  return()=>{live=false;};
 },[isLoaded,isSignedIn]);
 if(mode==='app')return <>{children}</>;
 return <Split>{mode==='signin'?<ClerkSlot>{new URLSearchParams(window.location.search).has('__clerk_ticket')?<SignUp routing="hash"/>:<SignIn routing="hash"/>}</ClerkSlot>:<Skeleton/>}</Split>;
}
export function AuthGate({publishableKey,children}:{publishableKey:string;children:ReactNode}){
 return <ClerkProvider publishableKey={publishableKey} localization={esES} appearance={brand} telemetry={false} afterSignOutUrl="/"><Gate>{children}</Gate></ClerkProvider>;
}
