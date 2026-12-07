import {useEffect,useState} from 'react';
const dn=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'],fmt=(n:number,d=1)=>Number.isInteger(n)?String(n):n.toFixed(d).replace('.',','),pct=(a:number,b:number)=>b?Math.round(a/b*100)+' %':'—';
const stateName:Record<string,string>={queued:'En cola',sent:'Enviado',scheduled:'Programado',sending:'Enviando',failed:'Fallido',error:'Error',uncertain:'Por confirmar',cancelled:'Cancelado',done:'Hecho'};
const colName:Record<string,string>={todo:'Por hacer',doing:'En curso',review:'En revisión',done:'Hecho'};
function Bars({rows,color='#13dbfb',unit=''}:{rows:{label:string;n:number;note?:string}[];color?:string;unit?:string}){
 const max=Math.max(1,...rows.map(r=>r.n));
 return rows.length?<div className="ps-bars">{rows.map(r=><div key={r.label} className="ps-bar-row"><span>{r.label}</span><div className="ps-bar-track"><i style={{width:Math.max(2,r.n/max*100)+'%',background:color}}/></div><b>{r.n}{unit}</b>{r.note&&<small>{r.note}</small>}</div>)}</div>:<p className="ps-empty">Sin datos en este periodo.</p>;
}
function Cols({rows,color='#13dbfb',label}:{rows:{k:string;n:number}[];color?:string;label:(k:string)=>string}){
 const max=Math.max(1,...rows.map(r=>r.n));
 return <div className="ps-cols" role="img" aria-label="Gráfico de columnas">{rows.map(r=><div key={r.k} title={`${label(r.k)}: ${r.n}`}><i style={{height:Math.max(2,r.n/max*100)+'%',background:color,opacity:r.n?1:.25}}/><span>{label(r.k)}</span></div>)}</div>;
}
/** Resumen de plataforma: cifras agregadas de todas las agencias, sin contenido de ninguna. */
export default function PlatformSummary(){
 const [days,setDays]=useState(30),[d,setD]=useState<any>(null),[error,setError]=useState('');
 useEffect(()=>{setD(null);fetch('/api/platform?stats=1&days='+days,{cache:'no-store'}).then(async r=>{const j:any=await r.json();if(!r.ok)throw Error(j.error);setD(j);setError('');}).catch(e=>setError(e.message));},[days]);
 const approved=d?.reviews?.find((r:any)=>r.decision==='Aprobado')?.n??0,changes=d?.reviews?.find((r:any)=>r.decision==='Cambios solicitados')?.n??0;
 const top=d?.byChannel?.[0],topFormat=d?.byFormat?.[0],active=d?.orgs?.filter((o:any)=>o.posts>0).length??0;
 const tasks=Object.fromEntries((d?.tasks??[]).map((t:any)=>[t.k,t.n])),maxDay=Math.max(1,...(d?.series??[]).map((s:any)=>Math.max(s.reel,s.story)));
 return <section className="ps-summary">
  <div className="ps-head"><div><h2>Resumen</h2><p>Estadísticas de todas las agencias. Solo cifras: nunca se muestran textos, títulos ni nombres de clientes.</p></div>
   <div className="platform-tabs" role="tablist" aria-label="Periodo">{[7,30,90].map(n=><button key={n} role="tab" aria-selected={days===n} className={days===n?'on':''} onClick={()=>setDays(n)}>{n} días</button>)}</div></div>
  {error&&<p className="error" role="alert">{error}</p>}{!d&&!error&&<p className="ps-empty">Cargando estadísticas…</p>}
  {d&&<>
   <div className="plat-kpis ps-kpis">
    <div><small>Contenidos con fecha</small><b>{d.total}</b><span>{d.from} a {d.to}</span></div>
    <div><small>Aprobados, programados o publicados</small><b>{d.live}</b><span>{pct(d.live,d.total)} del total</span></div>
    <div><small>Reels por día</small><b>{fmt(d.perDay.reels)}</b><span>media del periodo</span></div>
    <div><small>Historias por día</small><b>{fmt(d.perDay.stories)}</b><span>media del periodo</span></div>
    <div><small>Próximos 7 días</small><b>{d.upcoming}</b><span>ya aprobados o programados</span></div>
    <div><small>Agencias con actividad</small><b>{active} / {d.orgs.length}</b><span>{d.clients} marcas activas</span></div>
   </div>
   <div className="ps-insights">
    {top&&<p><b>{top.channel}</b> es donde más se publica ({pct(top.n,d.total)} de los contenidos).</p>}
    {topFormat&&<p><b>{topFormat.format}</b> es lo que más se crea ({topFormat.n} piezas).</p>}
    {(approved+changes)>0&&<p>De cada 100 revisiones, <b>{Math.round(changes/(approved+changes)*100)}</b> terminan en «Cambios solicitados».</p>}
   </div>
   <div className="ps-grid">
    <div className="ps-card ps-wide"><h3>Reels e Historias por día</h3><p className="ps-sub">Contenidos aprobados, programados o publicados, por fecha de publicación.</p>
     <div className="ps-legend"><span><i style={{background:'#13dbfb'}}/>Reels</span><span><i style={{background:'#0b2a5b'}}/>Historias</span></div>
     <div className="ps-daily" role="img" aria-label="Reels e Historias por día">{d.series.map((s:any,i:number)=><div key={s.d} title={`${s.d}: ${s.reel} Reels, ${s.story} Historias`}><div><i style={{height:Math.max(s.reel?4:0,s.reel/maxDay*100)+'%',background:'#13dbfb'}}/><i style={{height:Math.max(s.story?4:0,s.story/maxDay*100)+'%',background:'#0b2a5b'}}/></div><span>{i%Math.ceil(d.series.length/10)===0?s.d.slice(5).replace('-','/'):''}</span></div>)}</div></div>
    <div className="ps-card"><h3>Dónde se publica</h3><p className="ps-sub">Contenidos por plataforma.</p><Bars rows={d.byChannel.map((c:any)=>({label:c.channel,n:c.n,note:pct(c.n,d.total)}))}/></div>
    <div className="ps-card"><h3>Qué se crea</h3><p className="ps-sub">Contenidos por formato.</p><Bars color="#0b2a5b" rows={d.byFormat.map((c:any)=>({label:c.format,n:c.n,note:pct(c.n,d.total)}))}/></div>
    <div className="ps-card"><h3>A qué hora se publica</h3><p className="ps-sub">Hora de publicación (Madrid).</p><Cols rows={d.hours.map((h:any)=>({k:String(h.h),n:h.n}))} label={k=>k}/></div>
    <div className="ps-card"><h3>Qué día de la semana</h3><p className="ps-sub">Contenidos aprobados, programados o publicados.</p><Cols color="#0b2a5b" rows={d.weekdays.map((w:any)=>({k:String(w.w),n:w.n}))} label={k=>dn[+k]}/></div>
    <div className="ps-card"><h3>Estado del contenido</h3><p className="ps-sub">Dónde está cada pieza ahora.</p><Bars rows={d.statuses.map((s:any)=>({label:s.status,n:s.n}))}/></div>
    <div className="ps-card"><h3>Revisión y envío</h3><p className="ps-sub">Aprobaciones, cambios y envíos a Buffer.</p>
     <Bars rows={[{label:'Aprobados',n:approved},{label:'Cambios solicitados',n:changes},{label:'Comentarios',n:d.comments},...d.buffer.map((b:any)=>({label:'Buffer · '+(stateName[b.state]??b.state),n:b.n}))]}/></div>
    <div className="ps-card"><h3>Proyectos</h3><p className="ps-sub">{d.projects} proyectos activos. Tareas por columna (total).</p><Bars color="#0b2a5b" rows={Object.keys(colName).filter(k=>tasks[k]).map(k=>({label:colName[k],n:tasks[k]}))}/></div>
    <div className="ps-card"><h3>Plataforma y formato</h3><p className="ps-sub">Las combinaciones más usadas.</p><Bars rows={d.channelFormat.slice(0,8).map((c:any)=>({label:c.channel+' · '+c.format,n:c.n}))}/></div>
   </div>
   <div className="ps-card"><h3>Por agencia</h3><div className="table-scroll"><table className="members-table"><thead><tr><th>Agencia</th><th>Marcas</th><th>Contenidos</th><th>Aprobados o publicados</th><th>Reels</th><th>Historias</th><th>Último publicado</th></tr></thead><tbody>
    {d.orgs.map((o:any)=><tr key={o.id}><td><strong>{o.name}</strong>{o.status==='suspended'&&<> <span className="chip camb">Suspendida</span></>}</td><td>{o.clients}</td><td>{o.posts}</td><td>{o.live}</td><td>{o.reels}</td><td>{o.stories}</td><td>{o.last_post??'—'}</td></tr>)}</tbody></table></div></div>
  </>}
 </section>;
}
