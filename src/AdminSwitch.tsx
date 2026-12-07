import {useId} from 'react';
/** Interruptor «Admin On/Off» (arriba a la derecha): entra y sale del panel de plataforma. */
export default function AdminSwitch({on,onChange}:{on:boolean;onChange:(on:boolean)=>void}){
 const id=useId();
 return <div className="checkbox-wrapper-35"><input className="switch" type="checkbox" id={id} checked={on} onChange={e=>onChange(e.target.checked)}/><label htmlFor={id}><span className="switch-x-text">Admin</span><span className="switch-x-toggletext"><span className="switch-x-unchecked"><span className="switch-x-hiddenlabel">Desactivado: </span>Off</span><span className="switch-x-checked"><span className="switch-x-hiddenlabel">Activado: </span>On</span></span></label></div>;
}
