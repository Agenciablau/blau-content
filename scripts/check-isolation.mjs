// Revisa que cada consulta SQL del Worker sobre tablas de datos filtre o escriba org_id.
// Uso: node scripts/check-isolation.mjs [--report]
// Las tareas programadas que recorren todas las agencias marcan su consulta de lectura con /*sistema*/ y filtran por el org_id de cada fila en las escrituras.
// Es un "trinquete": scripts/isolation-baseline.json guarda cuántas consultas pendientes tiene cada archivo.
// La prueba falla si algún archivo tiene MÁS que su línea base, y pide bajar la línea base cuando hay menos.
// Cuando todo llega a 0, el archivo de línea base se elimina y la comprobación pasa a ser estricta.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
const report=process.argv.includes('--report');
const tables=['clients','posts','comments','reviews','buffer_bindings','buffer_jobs','media_cleanup','email_digests','integration_oauth_states','key_dates','projects','project_tasks','project_comments','project_reviews','project_notes','project_note_views','week_plan','week_notes','week_hidden','campaigns','campaign_moments'];
const tableRe=new RegExp('\\b(?:FROM|JOIN|INTO|UPDATE)\\s+('+tables.join('|')+')\\b','i');
const pending=[];
for(const file of readdirSync('worker').filter(f=>f.endsWith('.ts'))){
 const src=readFileSync('worker/'+file,'utf8');
 const re=/prepare\(\s*([`'"])((?:\\.|(?!\1)[^\\])*)\1/g;let m;
 while((m=re.exec(src))){
  const sql=m[2];
  if(!tableRe.test(sql)||/\borg_id\b/.test(sql)||sql.includes('/*sistema*/'))continue;
  pending.push({file,line:src.slice(0,m.index).split('\n').length,sql:sql.replace(/\s+/g,' ').slice(0,90)});
 }
}
const by={};for(const p of pending)by[p.file]=(by[p.file]??0)+1;
console.log('Consultas sin org_id por archivo:',JSON.stringify(by),'· total',pending.length);
if(report){for(const p of pending)console.log(`${p.file}:${p.line}  ${p.sql}`);process.exit(0);}
const baselineFile='scripts/isolation-baseline.json';
const base=existsSync(baselineFile)?JSON.parse(readFileSync(baselineFile,'utf8')):{};
let bad=false;
for(const file of new Set([...Object.keys(by),...Object.keys(base)])){
 const now=by[file]??0,before=base[file]??0;
 if(now>before){bad=true;console.error(`${file}: ${now} consultas sin org_id (línea base ${before}). Toda consulta nueva debe filtrar por org_id.`);
  for(const p of pending.filter(x=>x.file===file))console.error(`  ${p.file}:${p.line}  ${p.sql}`);}
 else if(now<before){bad=true;console.error(`${file}: bajó de ${before} a ${now}. Actualiza scripts/isolation-baseline.json.`);}
}
if(bad)process.exit(1);
console.log('check-isolation: ok');
