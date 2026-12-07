import {useEffect,useState} from 'react';
import {Trash2,X} from 'lucide-react';
import HaloSelect from './HaloSelect';
const statusName:Record<string,string>={trial:'Prueba',active:'Activa',suspended:'Suspendida'};
const inviteNote:Record<string,string>={sent:'Le hemos enviado la invitación por correo.',exists:'Ya tenía cuenta: puede entrar con su correo.',off:'Invitación por correo desactivada: avísale tú.',failed:'No se pudo enviar la invitación: avísale tú.'};
/** Panel de plataforma: agencias, su dueño, plan y estado. Solo para el administrador de la plataforma. */
export default function Platform({tab:tabProp,onTab}:{tab?:string;onTab?:(t:string)=>void}={}){
 const [tabLocal,setTab]=useState('Agencias'),tab=tabProp??tabLocal,[open,setOpen]=useState(''),[edit,setEdit]=useState(''),[data,setData]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[form,setForm]=useState({name:'',owner_email:'',owner_name:'',plan_id:'trial'});
 async function load(){const r=await fetch('/api/platform',{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setData(d);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function send(body:any,ok:(d:any)=>string){setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/platform',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d:any=await r.json();if(!r.ok)throw Error(d.error);await load();setNotice(ok(d));return true;}catch(e:any){setError(e.message);return false;}finally{setBusy(false);}}
 const plans=(data?.plans??[]).map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>);
 const tabs=tabProp?null:<div className="platform-tabs" role="tablist">{['Agencias','Membresías','Planes'].map(t=><button key={t} role="tab" aria-selected={tab===t} className={tab===t?'on':''} onClick={()=>setTab(t)}>{t}</button>)}</div>;
 if(tab!=='Agencias')return <section className="table-panel platform-panel">{tabs}{error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="form-note" role="status">{notice}</p>}{data&&(tab==='Planes'?<PlansCatalog plans={data.plans}/>:<Memberships data={data} open={open} setOpen={setOpen} busy={busy} send={send}/>)}</section>;
 return <section className="table-panel platform-panel">{tabs}
  <h2>Agencias</h2><p>Crea agencias con su dueño, cambia su plan o suspende el acceso. Al crearla, el dueño recibe la invitación y entra como administrador de su agencia.</p>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="form-note" role="status">{notice}</p>}
  <form className="platform-new" onSubmit={async e=>{e.preventDefault();if(await send({action:'createAgency',...form},d=>'Agencia creada. '+(inviteNote[d.invite]??'')))setForm({name:'',owner_email:'',owner_name:'',plan_id:form.plan_id});}}>
   <h3>Nueva agencia</h3>
   <label>Nombre de la agencia<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
   <label>Correo del dueño<input required type="email" value={form.owner_email} onChange={e=>setForm({...form,owner_email:e.target.value})}/></label>
   <label>Nombre del dueño<input value={form.owner_name} onChange={e=>setForm({...form,owner_name:e.target.value})}/></label>
   <label>Plan<HaloSelect value={form.plan_id} onChange={e=>setForm({...form,plan_id:e.target.value})}>{plans}</HaloSelect></label>
   <button className="primary" disabled={busy}>Crear agencia</button>
  </form>
  {data&&<div className="table-scroll"><table className="members-table"><thead><tr><th>Agencia</th><th>Dueño</th><th>Plan</th><th>Estado</th><th>Marcas</th><th>Colaboradores</th><th>Personas</th><th>Alta</th></tr></thead><tbody>
   {data.agencies.map((a:any)=><tr key={a.id}><td><button className="link-btn" onClick={()=>setEdit(a.id)}><strong>{a.name}</strong></button><br/><small>{a.slug}</small></td><td>{a.owner_name||a.owner_email||'Sin dueño'}{a.owner_name&&<><br/><small>{a.owner_email}</small></>}</td>
    <td><HaloSelect aria-label={`Plan de ${a.name}`} value={a.plan_id??''} disabled={busy} onChange={e=>send({action:'updateAgency',id:a.id,plan_id:e.target.value},()=>'Plan actualizado.')}>{!a.plan_id&&<option value="">Sin plan</option>}{plans}</HaloSelect></td>
    <td><HaloSelect aria-label={`Estado de ${a.name}`} value={a.status} disabled={busy} onChange={e=>{const v=e.target.value;if(v==='suspended'&&!window.confirm(`¿Suspender ${a.name}? Nadie de esa agencia podrá entrar hasta que la reactives.`))return;send({action:'updateAgency',id:a.id,status:v},()=>'Estado actualizado.');}}>{Object.entries(statusName).map(([v,l])=><option key={v} value={v}>{l}</option>)}</HaloSelect></td>
    <td>{a.clients}</td><td>{a.collaborators}</td><td>{a.people}</td><td>{String(a.created_at).slice(0,10)}</td></tr>)}
  </tbody></table></div>}
  {data&&edit&&data.agencies.find((a:any)=>a.id===edit)&&<AgencyDrawer a={data.agencies.find((a:any)=>a.id===edit)} plans={plans} busy={busy} send={send} onClose={()=>setEdit('')}/>}
 </section>;
}

const roleName:Record<string,string>={owner:'Dueño',admin:'Administrador',team:'Equipo',collaborator:'Colaborador',client:'Cliente'};
const intName:Record<string,string>={buffer:'Buffer',drive:'Google Drive'};
/** Barra lateral de una agencia: datos de la cuenta, marcas, colaboradores y edición. */
function AgencyDrawer({a,plans,busy,send,onClose}:any){
 const [name,setName]=useState(a.name),[ow,setOw]=useState({name:a.owner_name||'',email:a.owner_email||''}),[col,setCol]=useState({name:'',email:'',client_id:a.brands?.[0]?.id??''}),brands=a.limits.brands==null?null:a.limits.brands+a.extra_brands,ints=String(a.integrations||'').split(',').filter(Boolean).map(k=>intName[k]??k);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k);},[onClose]);
 const row=(l:string,v:any)=><div className="meta-item"><div><small>{l}</small><strong>{v||'—'}</strong></div></div>;
 return <div className="drawer-overlay" onClick={e=>{if(e.target===e.currentTarget)onClose();}}><section className="drawer plat-drawer" role="dialog" aria-modal="true" aria-labelledby="ag-title">
  <div className="drawer-head"><span className={'badge '+(a.status==='active'?'st-ok':a.status==='suspended'?'st-bad':'')}>{statusName[a.status]??a.status}</span><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={22}/></button></div>
  <h1 id="ag-title">{a.name}</h1><p className="form-note">{a.slug} · alta el {String(a.created_at).slice(0,10)}</p>
  <div className="plat-kpis plat-drawer-kpis"><div><small>Marcas</small><b>{a.clients}{brands!=null&&<em> / {brands}</em>}</b></div><div><small>Colaboradores</small><b>{a.collaborators}</b></div><div><small>Equipo</small><b>{a.team}</b></div><div><small>Usuarios de clientes</small><b>{a.client_users}</b></div></div>
  <h3>Cuenta</h3><div className="detail-meta">{row('Dueño',a.owner_name||a.owner_email)}{row('Correo del dueño',a.owner_email)}{row('Plan',(a.plan_name??'Sin plan')+(a.founder?' · fundador':''))}{row('Publicaciones',a.posts)}{row('Última publicación',a.last_post)}{row('Integraciones',ints.join(', ')||'Ninguna')}</div>
  <h3>Editar</h3>
  <form className="plat-edit" onSubmit={async e=>{e.preventDefault();await send({action:'updateAgency',id:a.id,name},()=>'Nombre guardado.');}}>
   <label>Nombre de la agencia<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
   <button className="secondary-btn" disabled={busy||name.trim()===a.name}>Guardar nombre</button></form>
  <label>Plan<HaloSelect value={a.plan_id??''} disabled={busy} onChange={e=>send({action:'updateAgency',id:a.id,plan_id:e.target.value},()=>'Plan actualizado.')}>{!a.plan_id&&<option value="">Sin plan</option>}{plans}</HaloSelect></label>
  <label>Estado<HaloSelect value={a.status} disabled={busy} onChange={e=>{const v=e.target.value;if(v==='suspended'&&!window.confirm(`¿Suspender ${a.name}? Nadie de esa agencia podrá entrar hasta que la reactives.`))return;send({action:'updateAgency',id:a.id,status:v},()=>'Estado actualizado.');}}>{Object.entries(statusName).map(([v,l])=><option key={v} value={v}>{l}</option>)}</HaloSelect></label>
  <h3>Dueño</h3>
  <form className="plat-edit plat-owner" onSubmit={async e=>{e.preventDefault();if(ow.email.trim().toLowerCase()!==(a.owner_email||'')&&!window.confirm(`¿Pasar la agencia a ${ow.email}? ${a.owner_email?a.owner_email+' seguirá con acceso como equipo. ':''}Se le enviará la invitación.`))return;await send({action:'updateOwner',id:a.id,owner_name:ow.name,owner_email:ow.email},(d:any)=>'Dueño guardado. '+(d.invite?inviteNote[d.invite]??'':''));}}>
   <label>Nombre<input maxLength={80} value={ow.name} onChange={e=>setOw({...ow,name:e.target.value})}/></label>
   <label>Correo<input required type="email" value={ow.email} onChange={e=>setOw({...ow,email:e.target.value})}/></label>
   <button className="secondary-btn" disabled={busy||(ow.name===(a.owner_name||'')&&ow.email===(a.owner_email||''))}>Guardar dueño</button></form>
  <p className="form-note">Cambiar el correo traspasa la agencia a esa persona; el dueño anterior queda como equipo y puedes quitarlo abajo.</p>
  <h3>Personas · {a.people}</h3>
  <ul className="plat-people">{(a.members??[]).map((m:any)=><li key={m.email}><div><b>{m.name||m.email}</b><small>{m.name?m.email+' · ':''}{roleName[m.role]??m.role}{m.brand?' · '+m.brand:''}</small></div>{!['owner','admin'].includes(m.role)&&<button className="icon-btn" aria-label={`Quitar a ${m.email}`} disabled={busy} onClick={()=>{if(window.confirm(`¿Quitar el acceso de ${m.email}?`))send({action:'removeMember',id:a.id,email:m.email},()=>'Acceso quitado.');}}><Trash2 size={16}/></button>}</li>)}</ul>
  <h3>Añadir colaborador</h3>
  {a.brands?.length?<form className="plat-edit plat-owner" onSubmit={async e=>{e.preventDefault();if(await send({action:'addCollaborator',id:a.id,...col},(d:any)=>'Colaborador añadido. '+(inviteNote[d.invite]??'')))setCol({name:'',email:'',client_id:col.client_id});}}>
   <label>Nombre<input maxLength={80} value={col.name} onChange={e=>setCol({...col,name:e.target.value})}/></label>
   <label>Correo<input required type="email" value={col.email} onChange={e=>setCol({...col,email:e.target.value})}/></label>
   <label>Marca<HaloSelect value={col.client_id} onChange={e=>setCol({...col,client_id:e.target.value})}>{a.brands.map((b:any)=><option key={b.id} value={b.id}>{b.name}</option>)}</HaloSelect></label>
   <button className="secondary-btn" disabled={busy}>Añadir</button></form>:<p className="form-note">Un colaborador necesita una marca y esta agencia todavía no tiene ninguna.</p>}
 </section></div>;
}


const eur=(n:number)=>(Number.isInteger(n)?String(n):n.toFixed(2).replace('.',','))+' €';
const subName:Record<string,string>={trialing:'Prueba',active:'Al día',past_due:'Impago',paused:'Suspendida',canceled:'Cancelada'};
const day=(s?:string)=>s?String(s).slice(0,10):'—';
const left=(s?:string)=>s?Math.max(0,Math.ceil((Date.parse(s)-Date.now())/864e5)):null;
function Bar({used,max,label}:{used:number;max:number|null;label:string}){const pct=max?Math.min(100,Math.round(used/max*100)):0;return <div className="plat-use"><div><b>{label}</b><span>{used} / {max??'∞'}</span></div><div className={'plat-bar'+(max&&used>=max?' full':max&&pct>=67?' warn':'')} aria-hidden="true"><i style={{width:pct+'%'}}/></div></div>;}
const gb=(mb:number|null|undefined)=>mb==null?'Sin límite':mb>=1000?mb/1000+' GB':mb+' MB';
function Memberships({data,open,setOpen,busy,send}:any){
 const s=data.summary,a=data.agencies.find((x:any)=>x.id===open);
 return <>
  <h2>Membresías</h2><p>Plan, precio, uso y estado de cobro de cada agencia. Los límites se muestran pero todavía no se aplican.</p>
  <div className="plat-kpis"><div><small>Ingreso mensual</small><b>{eur(s.mrr)}</b><span>{s.paying} agencias de pago</span></div><div><small>En prueba</small><b>{s.trial}</b></div><div><small>Cupo de fundadores</small><b>{s.founders} / {s.founder_quota}</b></div><div><small>Requieren atención</small><b className={s.attention?'warn':''}>{s.attention}</b><span>impago o al límite</span></div></div>
  {a?<Detail a={a} back={()=>setOpen('')} busy={busy} send={send} plans={data.plans}/>:<div className="table-scroll"><table className="members-table"><thead><tr><th>Agencia</th><th>Plan</th><th>Precio</th><th>Marcas</th><th>Equipo</th><th>Estado de cobro</th><th>Próximo cobro</th></tr></thead><tbody>
   {data.agencies.map((x:any)=>{const brands=x.limits.brands==null?null:x.limits.brands+x.extra_brands;return <tr key={x.id}><td><button className="link-btn" onClick={()=>setOpen(x.id)}><strong>{x.name}</strong></button><br/><small>{x.owner_email||'Sin dueño'}</small></td>
    <td>{x.plan_name??'Sin plan'}{x.founder&&<> <span className="chip apro">Fundador</span></>}</td><td>{x.internal?'Interna':x.monthly?eur(x.monthly):'—'}</td>
    <td className={brands!=null&&x.clients>=brands?'plat-over':''}>{x.clients} / {brands??'∞'}</td><td className={x.limits.team!=null&&x.people>=x.limits.team?'plat-over':''}>{x.people} / {x.limits.team??'∞'}</td>
    <td>{x.internal?'Interna':subName[x.sub_status]??'—'}{x.sub_status==='trialing'&&left(x.trial_ends_at)!=null&&<><br/><small>{left(x.trial_ends_at)} días</small></>}</td><td>{x.sub_status==='trialing'?day(x.trial_ends_at):day(x.current_period_end)}</td></tr>;})}
  </tbody></table></div>}</>;
}
function Detail({a,back,busy,send,plans}:any){
 const brands=a.limits.brands==null?null:a.limits.brands+a.extra_brands,price=a.limits.price??{};
 return <div className="plat-detail"><button className="link-btn" onClick={back}>‹ Membresías</button>
  <h3>{a.name}</h3>
  <p>{a.plan_name??'Sin plan'}{a.founder&&' · precio de fundador'}{a.monthly?` · ${eur(a.monthly)} al mes`:''}{a.sub_status==='trialing'&&` · prueba hasta el ${day(a.trial_ends_at)}`}</p>
  <div className="plat-limits"><Bar label="Marcas" used={a.clients} max={brands}/><Bar label="Equipo" used={a.people} max={a.limits.team??null}/><div className="plat-use"><div><b>Archivos</b><span>{gb(a.limits.storage_mb)}</span></div></div></div>
  <div className="plat-actions">
   <button className="secondary-btn" disabled={busy||a.internal} onClick={()=>send({action:'updateSubscription',id:a.id,extra_brands:a.extra_brands+1},()=>'Marca extra añadida.')}>Añadir marca extra{price.extra_brand?` (+${eur(price.extra_brand)})`:''}</button>
   {a.extra_brands>0&&<button className="secondary-btn" disabled={busy} onClick={()=>send({action:'updateSubscription',id:a.id,extra_brands:a.extra_brands-1},()=>'Marca extra quitada.')}>Quitar una marca extra ({a.extra_brands})</button>}
   {a.sub_status==='trialing'&&<button className="secondary-btn" disabled={busy} onClick={()=>send({action:'updateSubscription',id:a.id,extend_trial_days:7},()=>'Prueba ampliada 7 días.')}>Ampliar la prueba 7 días</button>}
   {price.founder!=null&&!a.internal&&<button className="secondary-btn" disabled={busy} onClick={()=>send({action:'updateSubscription',id:a.id,founder:!a.founder},()=>a.founder?'Descuento de fundador quitado.':'Descuento de fundador aplicado.')}>{a.founder?'Quitar descuento de fundador':`Aplicar descuento de fundador (${eur(price.founder)} en vez de ${eur(price.list)})`}</button>}
  </div>
  <label>Nota interna<textarea key={a.id+(a.note??'')} defaultValue={a.note??''} maxLength={500} rows={3} onBlur={e=>{if(e.target.value!==(a.note??''))send({action:'updateSubscription',id:a.id,note:e.target.value},()=>'Nota guardada.');}}/></label>
 </div>;
}
function PlansCatalog({plans}:any){
 const rows:[string,(p:any)=>string][]=[['Precio de lista al mes',p=>p.limits.price?eur(p.limits.price.list):'—'],['Precio de fundador',p=>p.limits.price?eur(p.limits.price.founder):'—'],['Marca extra',p=>p.limits.price?eur(p.limits.price.extra_brand):'—'],['Marcas incluidas',p=>String(p.limits.brands??'Sin límite')],['Personas del equipo',p=>String(p.limits.team??'Sin límite')],['Archivos',p=>gb(p.limits.storage_mb)],['Colaboradores',p=>p.limits.collaborators?'Sí':'No'],['Buffer y Drive propios',p=>p.limits.buffer?'Sí':'No']];
 return <><h2>Planes</h2><p>Catálogo de planes tal como está en la base de datos. Los cambios de precio o de límites se hacen por ahora con una migración; los suscritos conservan lo que contrataron.</p>
  <div className="table-scroll"><table className="members-table"><thead><tr><th/>{plans.map((p:any)=><th key={p.id}>{p.name}</th>)}</tr></thead><tbody>{rows.map(([l,f])=><tr key={l}><td>{l}</td>{plans.map((p:any)=><td key={p.id}>{f(p)}</td>)}</tr>)}</tbody></table></div></>;
}
