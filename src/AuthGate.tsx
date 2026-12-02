import {ClerkProvider,SignIn,SignUp,useAuth} from '@clerk/react';
import {esES} from '@clerk/localizations';
import {useEffect,useState,type ReactNode} from 'react';
import {installAuth} from './session';
const brand={variables:{colorPrimary:'#003680',borderRadius:'12px'}};
function Frame({children}:{children:ReactNode}){return <div className="loading"><img className="loading-logo" style={{width:112}} src="/blau-logo.png" alt="Blau" width="360" height="160"/>{children}</div>;}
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
 if(mode==='signin')return <Frame>{new URLSearchParams(window.location.search).has('__clerk_ticket')?<SignUp routing="hash"/>:<SignIn routing="hash"/>}<p>El acceso es solo por invitación. Si no tienes cuenta, pide al administrador de tu agencia que te invite.</p></Frame>;
 return <Frame><p>Cargando…</p></Frame>;
}
export function AuthGate({publishableKey,children}:{publishableKey:string;children:ReactNode}){
 return <ClerkProvider publishableKey={publishableKey} localization={esES} appearance={brand} telemetry={false} afterSignOutUrl="/"><Gate>{children}</Gate></ClerkProvider>;
}
