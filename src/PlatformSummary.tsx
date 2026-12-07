import {useEffect,useRef,useState} from 'react';
import {Activity,CalendarClock,Clapperboard,Layers,Timer,TrendingUp,Sparkles,Flame} from 'lucide-react';
const dn=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'],order=[1,2,3,4,5,6,0],dnLong=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const CY='#13dbfb',NV='#0b2a5b',pal=[CY,NV,'#7be7fb','#8ba0bf','#dbe4f3'];
const statusColor:Record<string,string>={'Idea':'#FFC800','Idea aprobada':'#E5A700','Borrador':'#B5D321','En revisión':'#8A2BFF','Cambios solicitados':'#FF5A36','Aprobado':'#2FD985','Planificado':'#12D6F5','Publicado':'#0B2A5B'};
const fmt=(n:number,d=1)=>Number.isInteger(n)?String(n):n.toFixed(d).replace('.',','),pct=(a:number,b:number)=>b?Math.round(a/b*100):0;
const short=(d:string)=>d.slice(8)+'/'+d.slice(5,7);
/** Número que sube hasta su valor con una animación corta. */
function useCount(target:number,ms=800){
 const [v,setV]=useState(0),from=useRef(0);
 useEffect(()=>{const a=from.current,t0=performance.now();let raf=0;const step=(t:number)=>{const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);setV(a+(target-a)*e);if(k<1)raf=requestAnimationFrame(step);else from.current=target;};raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf);},[target,ms]);
 return v;
}
function Delta({cur,prev}:{cur:number;prev:number}){
 if(!prev&&!cur)return <span className="psd-delta flat">Sin datos previos</span>;
 if(!prev)return <span className="psd-delta up">Nuevo</span>;
 const p=Math.round((cur-prev)/prev*100);
 return <span className={'psd-delta '+(p>0?'up':p<0?'down':'flat')}>{p>0?'▲':p<0?'▼':'•'} {p>0?'+':''}{p} %<small> vs periodo anterior</small></span>;
}
function Spark({data,color=CY}:{data:number[];color?:string}){
 const w=120,h=36,max=Math.max(1,...data),pts=data.map((v,i)=>[i/(Math.max(1,data.length-1))*w,h-3-v/max*(h-8)]);
 const line=smooth(pts),id='sp'+color.slice(1)+data.length;
 return <svg className="psd-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35"/><stop offset="1" stopColor={color} stopOpacity="0"/></linearGradient></defs><path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`}/><path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"/></svg>;
}
function smooth(p:number[][]){if(!p.length)return '';let d=`M${p[0][0]},${p[0][1]}`;for(let i=1;i<p.length;i++){const mx=(p[i-1][0]+p[i][0])/2;d+=` C${mx},${p[i-1][1]} ${mx},${p[i][1]} ${p[i][0]},${p[i][1]}`;}return d;}
function Kpi({icon:Icon,label,value,digits=0,suffix='',cur,prev,spark,color=CY,note}:{icon:any;label:string;value:number;digits?:number;suffix?:string;cur?:number;prev?:number;spark?:number[];color?:string;note?:string}){
 const v=useCount(value);
 return <div className="psd-kpi"><div className="psd-kpi-top"><span className="psd-ico" style={{background:color+'22',color:color===CY?'#0b8fa6':color}}><Icon size={17}/></span><small>{label}</small></div>
  <b>{digits?fmt(+v.toFixed(digits),digits):Math.round(v)}{suffix}</b>
  {cur!==undefined&&prev!==undefined?<Delta cur={cur} prev={prev}/>:<span className="psd-delta flat">{note}</span>}
  {spark&&<Spark data={spark} color={color}/>}</div>;
}
function niceMax(m:number){return Math.max(4,Math.ceil(m/2)*2);}
function Area({series}:{series:any[]}){
 const W=840,H=280,L=34,R=10,T=14,B=28,n=series.length,[hover,setHover]=useState<number|null>(null);
 const max=niceMax(Math.max(1,...series.map(s=>Math.max(s.reel,s.story)))),rows=Math.min(10,max),unit=max/rows,cw=(W-L-R)/n,rh=(H-T-B)/rows,r=Math.max(1.2,Math.min(cw/4-.6,rh/2-1.4,6)),cx=(i:number)=>L+cw*(i+.5),cy=(k:number)=>H-B-rh*(k+.5);
 const lit=(v:number)=>v?Math.max(1,Math.round(v/unit)):0,every=Math.ceil(n/8),hs=hover!==null?series[hover]:null;
 return <div className="psd-chart"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Reels e Historias por día" onMouseLeave={()=>setHover(null)}>
  {[0,Math.floor((rows-1)/2),rows-1].map(k=><text key={k} x={L-8} y={cy(k)+4} textAnchor="end" className="psd-axis">{fmt(Math.round((k+1)*unit*10)/10)}</text>)}
  {series.map((s,i)=>{const lr=lit(s.reel),ls=lit(s.story);return <g key={s.d} onMouseEnter={()=>setHover(i)} className={hover===i?'psd-dcol on':'psd-dcol'}>
   <rect x={L+cw*i} y={T} width={cw} height={H-T-B+6} fill="transparent"/>
   {Array.from({length:rows},(_,k)=><g key={k}><circle cx={cx(i)-r-.5} cy={cy(k)} r={r} fill={k<lr?CY:'rgba(118,118,128,.16)'}/><circle cx={cx(i)+r+.5} cy={cy(k)} r={r} fill={k<ls?NV:'rgba(118,118,128,.16)'}/></g>)}
   {i%every===0&&<text x={cx(i)} y={H-8} textAnchor="middle" className="psd-axis">{short(s.d)}</text>}</g>;})}
 </svg>
 {hs&&<div className="psd-tip" style={{left:Math.min(82,Math.max(8,cx(hover!)/W*100))+'%'}}><b>{short(hs.d)}</b><span><i style={{background:CY}}/>Reels <em>{hs.reel}</em></span><span><i style={{background:NV}}/>Historias <em>{hs.story}</em></span></div>}</div>;
}
function Donut({rows,total}:{rows:{label:string;n:number}[];total:number}){
 const r=58,c=2*Math.PI*r;let acc=0;
 return <div className="psd-donut"><svg viewBox="0 0 160 160" role="img" aria-label="Contenidos por plataforma"><circle cx="80" cy="80" r={r} fill="none" stroke="rgba(118,118,128,.12)" strokeWidth="18"/>
  {rows.map((x,i)=>{const len=total?x.n/total*c:0,o=acc;acc+=len;return <circle key={x.label} cx="80" cy="80" r={r} fill="none" stroke={pal[i%pal.length]} strokeWidth="18" strokeDasharray={`${Math.max(0,len-2)} ${c}`} strokeDashoffset={-o} transform="rotate(-90 80 80)" className="psd-seg"/>;})}
  <text x="80" y="78" textAnchor="middle" className="psd-donut-n">{total}</text><text x="80" y="96" textAnchor="middle" className="psd-axis">contenidos</text></svg>
  <ul>{rows.map((x,i)=><li key={x.label}><i style={{background:pal[i%pal.length]}}/><span>{x.label}</span><b>{x.n}</b><small>{pct(x.n,total)} %</small></li>)}</ul></div>;
}
const DOTS=28,SDOTS=60;
/** Fila de puntos: los primeros `n` se encienden con el color. */
function Dots({n,color,op=1}:{n:number;color:string;op?:number}){return <div className="psd-dots" style={{gridTemplateColumns:`repeat(${DOTS},1fr)`}}>{Array.from({length:DOTS},(_,k)=><i key={k} style={k<n?{background:color,opacity:op,animationDelay:k*14+'ms'}:undefined}/>)}</div>;}
function Ranked({rows,total}:{rows:{label:string;n:number}[];total:number}){
 const max=Math.max(1,...rows.map(r=>r.n));
 return <ul className="psd-rank">{rows.map((r,i)=><li key={r.label}><span className="psd-rank-n">{i+1}</span><div><div><b>{r.label}</b><small>{r.n} · {pct(r.n,total)} %</small></div><Dots n={Math.max(1,Math.round(r.n/max*DOTS))} color={i===0?CY:NV} op={i===0?1:Math.max(.4,1-i*.15)}/></div></li>)}</ul>;
}
function Heat({heat}:{heat:{w:number;h:number;n:number}[]}){
 const m=new Map(heat.map(x=>[x.w+'-'+x.h,x.n])),max=Math.max(1,...heat.map(x=>x.n));
 return <div className="psd-heat" role="img" aria-label="Mapa de calor de publicaciones por día y hora">
  <div className="psd-heat-h"><span/>{Array.from({length:24},(_,h)=><span key={h}>{h%3===0?h:''}</span>)}</div>
  {order.map(w=><div className="psd-heat-r" key={w}><span>{dn[w]}</span>{Array.from({length:24},(_,h)=>{const n=m.get(w+'-'+h)??0;return <i key={h} title={`${dnLong[w]} ${h}:00 · ${n} contenidos`} style={{background:n?`rgba(19,219,251,${.18+.82*n/max})`:'rgba(118,118,128,.08)'}}/>;})}</div>)}
  <div className="psd-heat-l"><small>Menos</small><i style={{background:'rgba(19,219,251,.2)'}}/><i style={{background:'rgba(19,219,251,.5)'}}/><i style={{background:'rgba(19,219,251,.8)'}}/><i style={{background:CY}}/><small>Más</small></div></div>;
}
/** Resumen de plataforma: cifras agregadas de todas las agencias, sin contenido de ninguna. */
export default function PlatformSummary(){
 const [days,setDays]=useState(30),[d,setD]=useState<any>(null),[error,setError]=useState('');
 useEffect(()=>{setD(null);fetch('/api/platform?stats=1&days='+days,{cache:'no-store'}).then(async r=>{const j:any=await r.json();if(!r.ok)throw Error(j.error);setD(j);setError('');}).catch(e=>setError(e.message));},[days]);
 const approved=d?.reviews?.find((r:any)=>r.decision==='Aprobado')?.n??0,changes=d?.reviews?.find((r:any)=>r.decision==='Cambios solicitados')?.n??0;
 const top=d?.byChannel?.[0],topFormat=d?.byFormat?.[0],active=d?.orgs?.filter((o:any)=>o.posts>0).length??0;
 const best=d?.heat?.length?[...d.heat].sort((a:any,b:any)=>b.n-a.n)[0]:null;
 const s=(k:string)=>(d?.series??[]).map((x:any)=>x[k]),sumLive=(d?.series??[]).map((x:any)=>x.reel+x.story+x.carousel+x.image);
 const statusTotal=(d?.statuses??[]).reduce((n:number,x:any)=>n+x.n,0),stDots=(()=>{const st:any[]=d?.statuses??[],q=st.map(x=>statusTotal?x.n/statusTotal*SDOTS:0),c=q.map(Math.floor);let left=(statusTotal?SDOTS:0)-c.reduce((a:number,b:number)=>a+b,0);q.map((v,i)=>[v-c[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{if(left>0&&st[i].n){c[i]++;left--;}});return st.flatMap((x,i)=>Array.from({length:c[i]},()=>statusColor[x.status]??'#8ba0bf')).concat(Array(SDOTS).fill('')).slice(0,SDOTS) as string[];})(),orgMax=Math.max(1,...(d?.orgs??[]).map((o:any)=>o.posts));
 const donut=d?(d.byChannel.length>4?[...d.byChannel.slice(0,4).map((c:any)=>({label:c.channel,n:c.n})),{label:'Otras',n:d.byChannel.slice(4).reduce((n:number,c:any)=>n+c.n,0)}]:d.byChannel.map((c:any)=>({label:c.channel,n:c.n}))):[];
 return <section className="psd">
  <div className="psd-head"><div><h2>Resumen</h2><p>Todas las agencias de un vistazo. Solo cifras: nunca se muestran textos, títulos ni nombres de clientes.</p></div>
   <div className="platform-tabs" role="tablist" aria-label="Periodo">{[7,30,90].map(n=><button key={n} role="tab" aria-selected={days===n} className={days===n?'on':''} onClick={()=>setDays(n)}>{n} días</button>)}</div></div>
  {error&&<p className="error" role="alert">{error}</p>}
  {!d&&!error&&<div className="psd-skel" aria-busy="true" aria-label="Cargando estadísticas">{Array.from({length:6},(_,i)=><i key={i}/>)}</div>}
  {d&&<>
   <div className="psd-hero"><div><small>{d.from} → {d.to}</small><h3>{d.live} contenidos listos o publicados</h3><p>{pct(d.live,d.total)} % de los {d.total} contenidos con fecha en este periodo.</p></div>
    <div className="psd-hero-r"><div><b>{fmt(d.perDay.reels+d.perDay.stories+d.perDay.carousels+d.perDay.images)}</b><span>contenidos al día</span></div><div><b>{active}/{d.orgs.length}</b><span>agencias activas</span></div><div><b>{d.clients}</b><span>marcas activas</span></div></div></div>
   <div className="psd-kpis">
    <Kpi icon={Activity} label="Aprobados, programados o publicados" value={d.live} cur={d.live} prev={d.prev.live} spark={sumLive}/>
    <Kpi icon={Clapperboard} label="Reels por día" value={d.perDay.reels} digits={1} cur={d.perDay.reels*d.days} prev={d.prev.reels} spark={s('reel')}/>
    <Kpi icon={Layers} label="Historias por día" value={d.perDay.stories} digits={1} cur={d.perDay.stories*d.days} prev={d.prev.stories} spark={s('story')} color={NV}/>
    <Kpi icon={CalendarClock} label="Próximos 7 días" value={d.upcoming} note="ya aprobados o programados" color="#2FD985"/>
   </div>
   <div className="psd-insights">
    {top&&<div><span><TrendingUp size={18}/></span><p><b>{top.channel}</b> concentra el {pct(top.n,d.total)} % de los contenidos.</p></div>}
    {topFormat&&<div><span><Sparkles size={18}/></span><p>Lo que más se crea: <b>{topFormat.format}</b> ({topFormat.n} piezas).</p></div>}
    {best&&<div><span><Flame size={18}/></span><p>Hora fuerte: <b>{dnLong[best.w]} a las {best.h}:00</b>.</p></div>}
    {(approved+changes)>0&&<div><span><Timer size={18}/></span><p>De cada 100 revisiones, <b>{pct(changes,approved+changes)}</b> piden cambios.</p></div>}
   </div>
   <div className="psd-grid">
    <div className="psd-card psd-wide"><div className="psd-card-h"><div><h3>Actividad diaria</h3><p>Reels e Historias aprobados, programados o publicados, por fecha.</p></div><div className="psd-legend"><span><i style={{background:CY}}/>Reels</span><span><i style={{background:NV}}/>Historias</span></div></div><Area series={d.series}/></div>
    <div className="psd-card"><div className="psd-card-h"><div><h3>Dónde se publica</h3><p>Reparto por plataforma.</p></div></div>{donut.length?<Donut rows={donut} total={d.total}/>:<p className="psd-empty">Sin datos en este periodo.</p>}</div>
    <div className="psd-card"><div className="psd-card-h"><div><h3>Qué se crea</h3><p>Formatos por número de piezas.</p></div></div>{d.byFormat.length?<Ranked rows={d.byFormat.map((c:any)=>({label:c.format,n:c.n}))} total={d.total}/>:<p className="psd-empty">Sin datos en este periodo.</p>}</div>
    <div className="psd-card psd-wide"><div className="psd-card-h"><div><h3>Cuándo se publica</h3><p>Día de la semana y hora (Madrid) de los contenidos aprobados, programados o publicados.</p></div></div><Heat heat={d.heat}/></div>
    <div className="psd-card psd-wide"><div className="psd-card-h"><div><h3>Estado del contenido</h3><p>Dónde está cada pieza ahora.</p></div></div>
     <div className="psd-dots psd-dots-st" role="img" aria-label="Reparto por estado" style={{gridTemplateColumns:`repeat(${SDOTS},1fr)`}}>{stDots.map((c,k)=><i key={k} style={c?{background:c,animationDelay:k*14+'ms'}:undefined}/>)}</div>
     <ul className="psd-stack-l">{d.statuses.map((x:any)=><li key={x.status}><i style={{background:statusColor[x.status]??'#8ba0bf'}}/>{x.status}<b>{x.n}</b></li>)}</ul></div>
   </div>
   <div className="psd-card"><div className="psd-card-h"><div><h3>Por agencia</h3><p>Actividad de cada agencia en el periodo.</p></div></div><div className="table-scroll"><table className="psd-table"><thead><tr><th>Agencia</th><th>Marcas</th><th>Contenidos</th><th>Listos o publicados</th><th>Reels</th><th>Historias</th><th>Último publicado</th></tr></thead><tbody>
    {d.orgs.map((o:any)=><tr key={o.id}><td><span className="psd-av">{String(o.name).slice(0,1).toUpperCase()}</span><b>{o.name}</b>{o.status==='suspended'&&<span className="chip camb">Suspendida</span>}</td><td>{o.clients}</td><td><div className="psd-mini"><i style={{width:o.posts/orgMax*100+'%'}}/><span>{o.posts}</span></div></td><td>{o.live}</td><td>{o.reels}</td><td>{o.stories}</td><td>{o.last_post?short(o.last_post):'—'}</td></tr>)}</tbody></table></div></div>
  </>}
 </section>;
}
