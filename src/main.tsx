import {createRoot} from 'react-dom/client';
import Planner from './Planner';
import Splash from './Splash';
import './styles.css';
import './apple.css';
import './labs.css';
import './halo-select.css';
import './date-picker.css';
const root=createRoot(document.getElementById('root')!);
const app=<><Planner/><Splash/></>;
// Si el servidor tiene Clerk configurado, la app pasa por la pantalla de entrada de Clerk; si no, sigue el acceso de Cloudflare Access.
fetch('/api/public-config').then(r=>r.ok?r.json():null).catch(()=>null).then(async (config:any)=>{
 const key=config?.clerk?.publishableKey;
 if(!key){root.render(app);return;}
 const {AuthGate}=await import('./AuthGate');
 root.render(<AuthGate publishableKey={key}>{app}</AuthGate>);
});
