import {useState,useRef,useEffect} from 'react';
import {Copy,Check} from 'lucide-react';
async function writeText(v:string){try{await navigator.clipboard.writeText(v);return true;}catch{const t=document.createElement('textarea');t.value=v;t.setAttribute('readonly','');t.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(t);t.select();t.setSelectionRange(0,v.length);let ok=false;try{ok=document.execCommand('copy');}catch{}t.remove();return ok;}}
/** Botón «Copiar» de un título o copy; avisa con «Copiado» o «No se pudo». */
export default function CopyButton({text,label,className=''}:{text:string;label:string;className?:string}){
 const [s,setS]=useState<''|'ok'|'err'>(''),timer=useRef<number|undefined>(undefined);
 useEffect(()=>()=>window.clearTimeout(timer.current),[]);
 async function go(e:React.MouseEvent){e.preventDefault();e.stopPropagation();if(!text.trim())return;setS((await writeText(text))?'ok':'err');window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>setS(''),1600);}
 return <button type="button" className={'copy-btn '+className+(s==='ok'?' done':'')} disabled={!text.trim()} aria-label={`Copiar ${label}`} title={`Copiar ${label}`} onClick={go}>{s==='ok'?<Check size={14}/>:<Copy size={14}/>}<span role="status">{s==='ok'?'Copiado':s==='err'?'No se pudo copiar':'Copiar'}</span></button>;
}
