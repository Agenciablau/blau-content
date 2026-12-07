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
 const cur=data&&edit?data.agencies.find((a:any)=>a.id===edit):null;
 if(cur)return <section className="table-panel platform-panel plat-page">{error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="form-note" role="status">{notice}</p>}<AgencyPage key={cur.id} a={cur} plans={plans} busy={busy} send={send} onBack={()=>{setEdit('');setNotice('');setError('');}}/></section>;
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
 </section>;
}

const roleName:Record<string,string>={owner:'Dueño',admin:'Administrador',team:'Equipo',collaborator:'Colaborador',client:'Cliente'};
const intName:Record<string,string>={buffer:'Buffer',drive:'Google Drive'};
const agTabs=['Resumen','Personas','Cuenta y dueño','Suscripción','Integraciones'];
function MiniDots({series}:{series:any[]}){
 const W=420,H=140,rows=6,n=series.length,max=Math.max(1,...series.map(x=>Math.max(x.reel,x.story))),unit=Math.max(1,max/rows),cw=W/n,rh=H/rows,r=Math.max(1.4,Math.min(cw/4-.5,rh/2-1.2,5)),lit=(v:number)=>v?Math.min(rows,Math.max(1,Math.round(v/unit))):0;
 return <svg viewBox={`0 0 ${W} ${H+16}`} className="plat-mini" role="img" aria-label="Reels e Historias por día">{series.map((x,i)=>{const lr=lit(x.reel),ls=lit(x.story),cx=cw*(i+.5);return <g key={x.d}><title>{`${x.d.slice(8)}/${x.d.slice(5,7)} · ${x.reel} reels · ${x.story} historias`}</title>{Array.from({length:rows},(_,k)=>{const cy=H-rh*(k+.5);return <g key={k}><circle cx={cx-r-.4} cy={cy} r={r} fill={k<lr?CY:'rgba(118,118,128,.16)'}/><circle cx={cx+r+.4} cy={cy} r={r} fill={k<ls?NV:'rgba(118,118,128,.16)'}/></g>;})}{i%5===0&&<text x={cx} y={H+13} textAnchor="middle" className="psd-axis">{x.d.slice(8)}/{x.d.slice(5,7)}</text>}</g>;})}</svg>;
}
const CY='#13dbfb',NV='#0b2a5b';
/** Ficha de una agencia en página completa, con pestañas: resumen, personas, cuenta, suscripción e integraciones. */
function AgencyPage({a,plans,busy,send,onBack}:any){
 const [tab,setTab]=useState('Resumen'),[name,setName]=useState(a.name),[ow,setOw]=useState({name:a.owner_name||'',email:a.owner_email||''}),[col,setCol]=useState({name:'',email:'',client_id:a.brands?.[0]?.id??''});
 const brands=a.limits.brands==null?null:a.limits.brands+a.extra_brands,posts30=(a.brands??[]).reduce((n:number,b:any)=>n+b.posts,0),ints=String(a.integrations||'').split(',').filter(Boolean),members:any[]=a.members??[];
 const peopleTable=(list:any[],rm:boolean)=><table className="members-table"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Marca</th><th/></tr></thead><tbody>{list.map(m=><tr key={m.email}><td>{m.name||'—'}</td><td>{m.email}</td><td>{m.role==='owner'?<span className="chip apro">Dueño</span>:roleName[m.role]??m.role}</td><td>{m.brand||'—'}</td><td>{rm&&!['owner','admin'].includes(m.role)&&<button className="icon-btn" aria-label={`Quitar a ${m.email}`} disabled={busy} onClick={()=>{if(window.confirm(`¿Quitar el acceso de ${m.email}?`))send({action:'removeMember',id:a.id,email:m.email},()=>'Acceso quitado.');}}><Trash2 size={16}/></button>}</td></tr>)}</tbody></table>;
 return <div className="plat-ag">
  <button className="link-btn" onClick={onBack}>‹ Agencias</button>
  <div className="plat-ag-head"><span className="plat-av">{a.name.slice(0,1).toUpperCase()}</span><div><h2>{a.name}</h2><p><span className={'chip '+(a.status==='active'?'apro':'')}>{statusName[a.status]??a.status}</span> <span className="chip">{a.plan_name??'Sin plan'}</span>{a.founder&&<> <span className="chip apro">Fundador</span></>}<span className="plat-ag-meta"> {a.slug} · alta el {String(a.created_at).slice(0,10)}</span></p></div>
   {!a.internal&&<button className="secondary-btn" disabled={busy} onClick={()=>{if(a.status!=='suspended'&&!window.confirm(`¿Suspender ${a.name}? Nadie de esa agencia podrá entrar hasta que la reactives.`))return;send({action:'updateAgency',id:a.id,status:a.status==='suspended'?'active':'suspended'},()=>a.status==='suspended'?'Agencia reactivada.':'Agencia suspendida.');}}>{a.status==='suspended'?'Reactivar':'Suspender'}</button>}</div>
  <div className="platform-tabs" role="tablist">{agTabs.map(t=><button key={t} role="tab" aria-selected={tab===t} className={tab===t?'on':''} onClick={()=>setTab(t)}>{t}{t==='Personas'?` · ${a.people}`:''}</button>)}</div>
  {tab==='Resumen'&&<>
   <div className="plat-kpis"><div><small>Marcas</small><b>{a.clients}{brands!=null&&<em> / {brands}</em>}</b></div><div><small>Colaboradores</small><b>{a.collaborators}</b></div><div><small>Equipo</small><b>{a.team}</b></div><div><small>Publicaciones (30 días)</small><b>{posts30}</b></div></div>
   <div className="plat-ag-cols"><div className="plat-box"><h3>Marcas</h3>{a.brands?.length?<table className="members-table"><thead><tr><th>Marca</th><th>Colaboradores</th><th>Publicaciones 30 d</th><th>Última</th></tr></thead><tbody>{a.brands.map((b:any)=><tr key={b.id}><td>{b.name}</td><td>{b.collaborators}</td><td>{b.posts}</td><td>{b.last_post?b.last_post.slice(8)+'/'+b.last_post.slice(5,7):'—'}</td></tr>)}</tbody></table>:<p className="form-note">Todavía no tiene marcas.</p>}</div>
    <div className="plat-box"><h3>Actividad diaria</h3><MiniDots series={a.series}/><div className="psd-legend"><span><i style={{background:CY}}/>Reels</span><span><i style={{background:NV}}/>Historias</span></div></div></div>
   <div className="plat-box"><h3>Personas</h3>{peopleTable(members.slice(0,6),false)}{members.length>6&&<p><button className="link-btn" onClick={()=>setTab('Personas')}>Ver las {members.length}</button></p>}</div></>}
  {tab==='Personas'&&<>
   <div className="plat-box"><h3>Personas con acceso · {a.people}</h3>{peopleTable(members,true)}</div>
   <div className="plat-box"><h3>Añadir colaborador</h3>{a.brands?.length?<form className="plat-edit plat-owner" onSubmit={async e=>{e.preventDefault();if(await send({action:'addCollaborator',id:a.id,...col},(d:any)=>'Colaborador añadido. '+(inviteNote[d.invite]??'')))setCol({name:'',email:'',client_id:col.client_id});}}>
    <label>Nombre<input maxLength={80} value={col.name} onChange={e=>setCol({...col,name:e.target.value})}/></label>
    <label>Correo<input required type="email" value={col.email} onChange={e=>setCol({...col,email:e.target.value})}/></label>
    <label>Marca<HaloSelect value={col.client_id} onChange={e=>setCol({...col,client_id:e.target.value})}>{a.brands.map((b:any)=><option key={b.id} value={b.id}>{b.name}</option>)}</HaloSelect></label>
    <button className="secondary-btn" disabled={busy}>Añadir</button></form>:<p className="form-note">Un colaborador necesita una marca y esta agencia todavía no tiene ninguna.</p>}</div></>}
  {tab==='Cuenta y dueño'&&<div className="plat-ag-cols">
   <div className="plat-box"><h3>Agencia</h3>
    <form className="plat-edit" onSubmit={async e=>{e.preventDefault();await send({action:'updateAgency',id:a.id,name},()=>'Nombre guardado.');}}><label>Nombre de la agencia<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button className="secondary-btn" disabled={busy||name.trim()===a.name}>Guardar nombre</button></form>
    <label>Plan<HaloSelect value={a.plan_id??''} disabled={busy} onChange={e=>send({action:'updateAgency',id:a.id,plan_id:e.target.value},()=>'Plan actualizado.')}>{!a.plan_id&&<option value="">Sin plan</option>}{plans}</HaloSelect></label>
    <label>Estado<HaloSelect value={a.status} disabled={busy} onChange={e=>{const v=e.target.value;if(v==='suspended'&&!window.confirm(`¿Suspender ${a.name}? Nadie de esa agencia podrá entrar hasta que la reactives.`))return;send({action:'updateAgency',id:a.id,status:v},()=>'Estado actualizado.');}}>{Object.entries(statusName).map(([v,l])=><option key={v} value={v}>{l}</option>)}</HaloSelect></label></div>
   <div className="plat-box"><h3>Dueño</h3>
    <form className="plat-edit plat-owner" onSubmit={async e=>{e.preventDefault();if(ow.email.trim().toLowerCase()!==(a.owner_email||'')&&!window.confirm(`¿Pasar la agencia a ${ow.email}? ${a.owner_email?a.owner_email+' seguirá con acceso como equipo. ':''}Se le enviará la invitación.`))return;await send({action:'updateOwner',id:a.id,owner_name:ow.name,owner_email:ow.email},(d:any)=>'Dueño guardado. '+(d.invite?inviteNote[d.invite]??'':''));}}>
     <label>Nombre<input maxLength={80} value={ow.name} onChange={e=>setOw({...ow,name:e.target.value})}/></label><label>Correo<input required type="email" value={ow.email} onChange={e=>setOw({...ow,email:e.target.value})}/></label>
     <button className="secondary-btn" disabled={busy||(ow.name===(a.owner_name||'')&&ow.email===(a.owner_email||''))}>Guardar dueño</button></form>
    <p className="form-note">Cambiar el correo traspasa la agencia a esa persona; el dueño anterior queda como equipo y puedes quitarlo en Personas.</p></div></div>}
  {tab==='Suscripción'&&<div className="plat-box"><Detail a={a} bare busy={busy} send={send} plans={plans}/></div>}
  {tab==='Integraciones'&&<div className="plat-box"><h3>Integraciones</h3><table className="members-table"><thead><tr><th>Servicio</th><th>Estado</th></tr></thead><tbody>{Object.entries(intName).map(([k,l])=><tr key={k}><td>{l}</td><td>{ints.includes(k)?<span className="chip apro">Conectado</span>:'No conectado'}</td></tr>)}</tbody></table><p className="form-note">Cada agencia usa sus propias cuentas; aquí solo se ve si están conectadas.</p></div>}
 </div>;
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
function Detail({a,back,busy,send,plans,bare}:any){
 const brands=a.limits.brands==null?null:a.limits.brands+a.extra_brands,price=a.limits.price??{};
 return <div className="plat-detail">{!bare&&<button className="link-btn" onClick={back}>‹ Membresías</button>}
  {!bare&&<h3>{a.name}</h3>}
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
