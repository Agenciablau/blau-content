import type {Env} from './types';
/** Estadísticas agregadas de todas las agencias para el panel de plataforma. Solo cifras: nunca títulos, textos ni nombres de clientes. */
const LIVE=['Aprobado','Planificado','Publicado'],IN=LIVE.map(()=>'?').join(',');
const day=(d:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'}).format(d);
const shift=(d:string,n:number)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
export async function platformStats(env:Env,daysRaw:number){
 const db=env.DB!,days=[7,30,90].includes(daysRaw)?daysRaw:30,to=day(new Date()),from=shift(to,-(days-1)),next=shift(to,7);
 const q=async(sql:string,...a:any[])=>((await db.prepare('/*sistema*/'+sql).bind(...a).all<any>()).results??[]);
 const R="substr(p.date,1,10) BETWEEN ? AND ?",rng=[from,to];
 const [tot]=await q(`SELECT COUNT(*) n,SUM(p.status IN (${IN})) live FROM posts p WHERE ${R}`,...LIVE,...rng);
 const [up]=await q(`SELECT COUNT(*) n FROM posts p WHERE substr(p.date,1,10) BETWEEN ? AND ? AND p.status IN (${IN})`,shift(to,1),next,...LIVE);
 const byChannel=await q(`SELECT p.channel,COUNT(*) n,SUM(p.status IN (${IN})) live FROM posts p WHERE ${R} GROUP BY p.channel ORDER BY n DESC`,...LIVE,...rng);
 const byFormat=await q(`SELECT p.format,COUNT(*) n,SUM(p.status IN (${IN})) live FROM posts p WHERE ${R} GROUP BY p.format ORDER BY n DESC`,...LIVE,...rng);
 const channelFormat=await q(`SELECT p.channel,p.format,COUNT(*) n FROM posts p WHERE ${R} GROUP BY p.channel,p.format ORDER BY n DESC`,...rng);
 const dailyRows=await q(`SELECT substr(p.date,1,10) d,p.format,COUNT(*) n FROM posts p WHERE ${R} AND p.status IN (${IN}) AND p.format IN ('Reel','Historia','Carrusel','Imagen') GROUP BY d,p.format`,...rng,...LIVE);
 const hours=await q(`SELECT CAST(substr(p.date,12,2) AS INTEGER) h,COUNT(*) n FROM posts p WHERE ${R} AND p.status IN (${IN}) AND length(p.date)>=13 GROUP BY h`,...rng,...LIVE);
 const weekdays=await q(`SELECT CAST(strftime('%w',substr(p.date,1,10)) AS INTEGER) w,COUNT(*) n FROM posts p WHERE ${R} AND p.status IN (${IN}) GROUP BY w`,...rng,...LIVE);
 const statuses=await q(`SELECT p.status,COUNT(*) n FROM posts p WHERE ${R} GROUP BY p.status ORDER BY n DESC`,...rng);
 const orgs=await q(`SELECT o.id,o.name,o.status,(SELECT COUNT(*) FROM clients c WHERE c.org_id=o.id AND c.archived=0) clients,
  (SELECT COUNT(*) FROM posts p WHERE p.org_id=o.id AND ${R}) posts,
  (SELECT COUNT(*) FROM posts p WHERE p.org_id=o.id AND ${R} AND p.status IN (${IN})) live,
  (SELECT COUNT(*) FROM posts p WHERE p.org_id=o.id AND ${R} AND p.status IN (${IN}) AND p.format='Reel') reels,
  (SELECT COUNT(*) FROM posts p WHERE p.org_id=o.id AND ${R} AND p.status IN (${IN}) AND p.format='Historia') stories,
  (SELECT MAX(substr(p.date,1,10)) FROM posts p WHERE p.org_id=o.id AND p.status IN (${IN}) AND substr(p.date,1,10)<=?) last_post
  FROM organizations o WHERE o.deleted_at IS NULL ORDER BY posts DESC,o.name`,...rng,...rng,...LIVE,...rng,...LIVE,...rng,...LIVE,...LIVE,to);
 const reviews=await q("SELECT r.decision,COUNT(*) n FROM reviews r WHERE substr(r.created_at,1,10) BETWEEN ? AND ? AND r.decision IN ('Aprobado','Cambios solicitados') GROUP BY r.decision",...rng);
 const [com]=await q("SELECT COUNT(*) n FROM comments c WHERE c.internal=0 AND substr(c.created_at,1,10) BETWEEN ? AND ?",...rng);
 const buffer=await q("SELECT j.state,COUNT(*) n FROM buffer_jobs j WHERE substr(j.created_at,1,10) BETWEEN ? AND ? GROUP BY j.state",...rng);
 const tasks=await q("SELECT t.column_key k,COUNT(*) n FROM project_tasks t GROUP BY t.column_key");
 const [proj]=await q("SELECT COUNT(*) n FROM projects pr WHERE pr.status='active'");
 const [cl]=await q("SELECT COUNT(*) n FROM clients c WHERE c.archived=0");
 const series:any[]=[],map=new Map(dailyRows.map(r=>[r.d+'|'+r.format,r.n]));
 for(let i=0;i<days;i++){const d=shift(from,i);series.push({d,reel:map.get(d+'|Reel')??0,story:map.get(d+'|Historia')??0,carousel:map.get(d+'|Carrusel')??0,image:map.get(d+'|Imagen')??0});}
 const sum=(k:string)=>series.reduce((n,s)=>n+s[k],0),hourSeries=Array.from({length:24},(_,h)=>({h,n:hours.find(x=>x.h===h)?.n??0})),wk=Array.from({length:7},(_,i)=>({w:(i+1)%7,n:weekdays.find(x=>x.w===(i+1)%7)?.n??0}));
 return {days,from,to,total:tot?.n??0,live:tot?.live??0,upcoming:up?.n??0,clients:cl?.n??0,projects:proj?.n??0,comments:com?.n??0,
  perDay:{reels:sum('reel')/days,stories:sum('story')/days,carousels:sum('carousel')/days,images:sum('image')/days},
  byChannel,byFormat,channelFormat,series,hours:hourSeries,weekdays:wk,statuses,orgs,reviews,buffer,tasks};
}
