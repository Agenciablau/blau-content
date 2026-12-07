import {useState} from 'react';
import {LayoutDashboard,Building2,Layers,ListChecks,Receipt,Award,Settings} from 'lucide-react';
import Platform from './Platform';
import PlatformSummary from './PlatformSummary';
import AdminSwitch from './AdminSwitch';
// Secciones del panel. Las que no tienen pantalla todavía enseñan un aviso; se rellenan en pasos siguientes.
const sections=[{name:'Resumen',icon:LayoutDashboard,group:'GESTIÓN'},{name:'Agencias',icon:Building2,group:'GESTIÓN'},{name:'Membresías',icon:Layers,group:'GESTIÓN'},{name:'Planes',icon:ListChecks,group:'GESTIÓN'},{name:'Facturación',icon:Receipt,group:'GESTIÓN'},{name:'Fundadores',icon:Award,group:'GESTIÓN'},{name:'Ajustes de plataforma',icon:Settings,group:'SISTEMA'}];
const built=['Agencias','Membresías','Planes'];
const mobileMain=['Resumen','Agencias','Membresías','Planes'];
/** Panel de plataforma (nivel 1): barra propia y el interruptor Admin para volver a la agencia. */
export default function PlatformShell({user,onExit}:{user:string;onExit:()=>void}){
 const [section,setSection]=useState('Agencias'),[more,setMore]=useState(false);
 const nav=(s:typeof sections[number])=><button key={s.name} className={section===s.name?'active':''} onClick={()=>{setSection(s.name);setMore(false);}}><s.icon size={18}/>{s.name}</button>;
 const groups=['GESTIÓN','SISTEMA'];
 return <div className="app-shell ps-shell"><div className="ps-float"><AdminSwitch on={true} onChange={on=>{if(!on)onExit();}}/></div><aside className="sidebar ps-side"><div className="brand brand-v2"><img className="brand-mark-img" src="/blau-logo.png" alt="Blau" width="360" height="160"/><span>CONTENT</span></div><span className="ps-badge">PLATAFORMA</span>
  {groups.map(g=><div className="nav-block" key={g}><div className="nav-label">{g}</div><nav>{sections.filter(s=>s.group===g).map(nav)}</nav></div>)}
  <div className="sidebar-bottom"><div className="profile"><span className="avatar">{user.slice(0,1).toUpperCase()}</span><div>{user}<br/><small>Equipo de plataforma</small></div></div></div></aside>
  <div className="main"><header className="topbar"><div><span className="ps-badge ps-badge-top">PLATAFORMA</span><b>{section}</b></div><div className="topbar-right"><AdminSwitch on={true} onChange={on=>{if(!on)onExit();}}/></div></header>
   <main className="content">{section==='Resumen'?<PlatformSummary/>:built.includes(section)?<Platform tab={section} onTab={setSection}/>:<section className="table-panel platform-panel"><h2>{section}</h2><p>Esta sección llegará en un paso próximo.</p></section>}</main></div>
  <nav className="ps-tabs" aria-label="Panel de plataforma">{mobileMain.map(n=>{const s=sections.find(x=>x.name===n)!;return <button key={n} className={section===n?'on':''} onClick={()=>{setSection(n);setMore(false);}}><s.icon size={20}/>{n}</button>;})}<button className={more||!mobileMain.includes(section)?'on':''} onClick={()=>setMore(!more)}><Settings size={20}/>Más</button></nav>
  {more&&<div className="ps-more">{sections.filter(s=>!mobileMain.includes(s.name)).map(nav)}</div>}
 </div>;
}
