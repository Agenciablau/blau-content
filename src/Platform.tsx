import {useEffect,useState} from 'react';
import HaloSelect from './HaloSelect';
const statusName:Record<string,string>={trial:'Prueba',active:'Activa',suspended:'Suspendida'};
const inviteNote:Record<string,string>={sent:'Le hemos enviado la invitación por correo.',exists:'Ya tenía cuenta: puede entrar con su correo.',off:'Invitación por correo desactivada: avísale tú.',failed:'No se pudo enviar la invitación: avísale tú.'};
/** Panel de plataforma: agencias, su dueño, plan y estado. Solo para el administrador de la plataforma. */
export default function Platform(){
 const [data,setData]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[form,setForm]=useState({name:'',owner_email:'',owner_name:'',plan_id:'trial'});
 async function load(){const r=await fetch('/api/platform',{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setData(d);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function send(body:any,ok:(d:any)=>string){setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/platform',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d:any=await r.json();if(!r.ok)throw Error(d.error);await load();setNotice(ok(d));return true;}catch(e:any){setError(e.message);return false;}finally{setBusy(false);}}
 const plans=(data?.plans??[]).map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>);
 return <section className="table-panel platform-panel">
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
  {data&&<div className="table-scroll"><table className="members-table"><thead><tr><th>Agencia</th><th>Dueño</th><th>Plan</th><th>Estado</th><th>Clientes</th><th>Personas</th><th>Alta</th></tr></thead><tbody>
   {data.agencies.map((a:any)=><tr key={a.id}><td><strong>{a.name}</strong><br/><small>{a.slug}</small></td><td>{a.owner_name||a.owner_email||'Sin dueño'}{a.owner_name&&<><br/><small>{a.owner_email}</small></>}</td>
    <td><HaloSelect aria-label={`Plan de ${a.name}`} value={a.plan_id??''} disabled={busy} onChange={e=>send({action:'updateAgency',id:a.id,plan_id:e.target.value},()=>'Plan actualizado.')}>{!a.plan_id&&<option value="">Sin plan</option>}{plans}</HaloSelect></td>
    <td><HaloSelect aria-label={`Estado de ${a.name}`} value={a.status} disabled={busy} onChange={e=>{const v=e.target.value;if(v==='suspended'&&!window.confirm(`¿Suspender ${a.name}? Nadie de esa agencia podrá entrar hasta que la reactives.`))return;send({action:'updateAgency',id:a.id,status:v},()=>'Estado actualizado.');}}>{Object.entries(statusName).map(([v,l])=><option key={v} value={v}>{l}</option>)}</HaloSelect></td>
    <td>{a.clients}</td><td>{a.people}</td><td>{String(a.created_at).slice(0,10)}</td></tr>)}
  </tbody></table></div>}
 </section>;
}
