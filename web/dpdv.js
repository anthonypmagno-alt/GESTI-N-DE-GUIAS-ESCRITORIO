import {JSZip} from './detalle-pdv-deps.js';
const $=id=>document.getElementById('dp'+id), M=window.DPDV14,C=window.CentroCore,store=window.GestionDesktopStore;
const root=document.getElementById('viewDP'),fmt=n=>n.toLocaleString('es-PE'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fields={pdv:'PDV de entrega',dept:'Departamento',prov:'Provincia',dist:'Distrito',agent:'Empleado de entrega',scan:'Escaneo'};
const states=['Todas las guías','Pendiente','Sin coincidencia','Sin hora de llegada','Devolución','Firmada','Sin cálculo','Revisar fechas'];
let base=null,groups=[],data=[],view=[],detail=[],summary=[],cut=0,page=0,marks=new Set(),job=null,epoch=0,busy=false,dirty=false,changed=false,drill=null;
const stateOf=(r,s)=>!s||r.state===s||r.match===s||r.issue===s;
function say(text,bad=false){$('Msg').textContent=text;$('Msg').classList.toggle('bad',bad)}
function opts(el,list,first){el.replaceChildren(...(first?[new Option(first,'')]:[]),...list.map(x=>new Option(x,x)))}
for(const [id,label] of Object.entries(fields)){
 const l=document.createElement('label'),s=document.createElement('select');s.id='dp'+id;s.multiple=true;s.size=4;s.onchange=filter;l.append(label,s);$('Filters').append(l)
}
opts($('State'),states.slice(1),states[0]);opts($('Band'),M.bands.map((v,i)=>v+' · '+C.PAGOS[i]+'%'),'Todos los tramos');
function lock(on){busy=on;window.GestionLocal11UI?.render();root.querySelectorAll('input,select,button,textarea').forEach(e=>{if(e!==$('Stop'))e.disabled=on});if(!on){$('Stop').hidden=true;if(base)pageButtons()}}
async function run(fn){
 if(busy)return;
 const id=epoch;
 try{
  if(!window.V16ModulePermissions.canExecute('descarga_pdv'))throw Error('Se requiere permiso de ejecución.');
  if(window.V16DesktopLocal.estado().fase||window.dpManagementBusy())throw Error('Espera a que finalice la operación en Gestión V2.');
  lock(true);await fn(()=>{if(id!==epoch)throw Error('Sesión cerrada.')})
 }catch(e){if(id===epoch)say(e.message||String(e),true)}
 finally{if(id===epoch)lock(false)}
}
function worker(payload){
 return new Promise((resolve,reject)=>{
  const w=new Worker('./dpdv-worker.js');
  const end=(error,r)=>{w.terminate();job=null;$('Stop').hidden=true;error?reject(Error(error)):resolve(r)};
  job=()=>end('Operación cancelada. Se conserva el último resultado.');$('Stop').hidden=false;
  w.onmessage=({data:d})=>d.progress?say(d.progress):end(d.error,d);
  w.onmessageerror=w.onerror=()=>end('No se pudo completar el proceso local. Revisa los archivos Excel.');
  w.postMessage(payload);
 })
}
$('Stop').onclick=()=>job?.();
function now(){return Math.floor(Date.now()/1000)*1000}
function money(x){return Number.isFinite(x)?x.toFixed(2):'—'}
function rebuild(time){
 cut=time;$('Cut').value=new Date(cut-18000000).toISOString().slice(0,19);
 data=base.rows.map(g=>M.calc(g,cut));
 const s=base.stats;
 $('Source').textContent=base.names.join(' · ')+' | '+fmt(s.exp)+' filas de Exportación · '+fmt(s.mon)+' de Monitoreo · '+fmt(s.extra)+' filas externas omitidas · '+fmt(s.repeated)+' repeticiones en Monitoreo · '+fmt(data.filter(g=>g.mismatch).length)+' guías con PDV distinto. Se usa Punto de entrega de Exportación.';
 $('Metrics').innerHTML=states.slice(0,6).map(s=>'<button data-s="'+esc(s)+'">'+esc(s)+'<b>'+fmt(s===states[0]?data.length:data.filter(r=>stateOf(r,s)).length)+'</b></button>').join('');
 $('Tools').hidden=$('Data').hidden=false;filter()
}
function groupOptions(){opts($('Group'),groups.map(g=>g.title),'Todos los grupos')}
function load(src,t){
 base=src;changed=false;window.dpLocalDates(null);
 for(const k in fields)opts($(k),[...new Set(src.rows.map(g=>g[k]||'Sin dato'))].sort());
 groupOptions();reset(false);rebuild(t);
 say(fmt(data.length)+' guías únicas · '+fmt(data.filter(g=>g.at).length)+' con descarga · '+fmt(data.filter(g=>!g.at).length)+' sin descarga. '+(dirty?'Resultado en memoria. Pulsa Guardar local.':'Copia local abierta.'))
}
$('Run').onclick=()=>run(async check=>{
 const exp=[...$('Exp').files],mon=[...$('Mon').files];
 if(!exp.length||!mon.length)throw Error('Selecciona Exportación y Monitoreo de entrada.');
 if(dirty&&!confirm('¿Reemplazar el análisis local sin guardar?'))return;
 const prev=await store.leer('descarga');check();
 const result=await worker({exp,mon});check();
 if(!result.rows.length)throw Error('Sin guías de Exportación.');
 if(!base)groups=prev.groups||[];
 dirty=true;load({...result,names:[...exp,...mon].map(f=>f.name)},now())
});
$('Restore').onclick=()=>run(async check=>{
 if(dirty&&!confirm('¿Abrir el último guardado y dejar los cambios en memoria?'))return;
 const s=await store.leer('descarga');check();if(!s.base)throw Error('Aún no hay una copia local de esta cuenta.');
 groups=s.groups||[];dirty=false;$('Exp').value=$('Mon').value='';load(s.base,s.cut)
});
$('Save').onclick=()=>run(async check=>{
 say('Guardando copia cifrada…');await store.cambiar('descarga',()=>({schema:1,base,cut,groups}));check();dirty=false;say('Copia guardada en esta PC. Las fechas compartidas siguen sin cambios.')
});
$('Now').onclick=()=>{dirty=true;rebuild(now())};
$('Cut').onchange=()=>{const t=Date.parse($('Cut').value+'-05:00');if(!Number.isFinite(t))return say('Revisa la fecha de corte.',true);dirty=true;rebuild(t)};
for(const k of ['Exp','Mon'])$(k).onchange=()=>{if(base){changed=true;say('Archivos nuevos seleccionados. El resumen anterior sigue visible hasta volver a procesar.')}};
$('AddGroup').onclick=()=>{
 const pdvs=Array.from($('pdv').selectedOptions,o=>o.value);
 if(!pdvs.length)return say('Marca uno o varios PDV en el filtro para crear el grupo.',true);
 const title=prompt('Nombre del grupo')?.trim();if(!title)return;
 if(groups.some(g=>g.title===title))return say('El grupo ya existe.',true);
 groups=[...groups,{title,pdvs}];dirty=true;groupOptions();$('Group').value=title;$('pdv').selectedIndex=-1;filter()
};
$('DelGroup').onclick=()=>{const v=$('Group').value;if(v&&confirm('¿Quitar el grupo '+v+' de esta copia?')){groups=groups.filter(g=>g.title!==v);dirty=true;groupOptions();filter()}};
function reset(render=true){
 for(const k in fields)$(k).selectedIndex=-1;
 for(const id of ['List','State','Mismatch','From','To','Band','Group'])$(id).value='';
 if(render)filter()
}
$('Clear').onclick=()=>reset();
for(const id of ['State','Band','Mismatch','From','To','Group','By'])$(id).onchange=filter;
$('List').oninput=filter;
$('Metrics').onclick=e=>{const s=e.target.closest('button')?.dataset.s;if(!s||busy)return;reset(false);$('State').value=s===states[0]?'':s;filter()};
const idBy=(g,by)=>by==='geo'?[g.dept,g.prov,g.dist].join(' / '):g[by]||'Sin dato';
function filter(){
 const sels=Object.keys(fields).map(k=>[k,new Set([...$(k).selectedOptions].map(o=>o.value))]).filter(([,v])=>v.size);
 const ids=new Set($('List').value.toUpperCase().split(/[\s;,]+/).filter(Boolean)),q=ids.values().next().value;
 const from=$('From').value,to=$('To').value,st=$('State').value,b=$('Band').selectedIndex-1,mm=$('Mismatch').value;
 const gp=groups.find(g=>g.title===$('Group').value);
 view=data.filter(r=>stateOf(r,st)&&(!mm||r.mismatch)&&(b<0||r.band===b)&&(!gp||gp.pdvs.includes(r.pdv))&&
 (!ids.size||(ids.size===1?r.id.includes(q):ids.has(r.id)))&&(!from||r.arrival.slice(0,10)>=from)&&(!to||r.at&&r.arrival.slice(0,10)<=to)&&sels.every(([k,set])=>set.has(r[k]||'Sin dato')));
 const by=$('By').value;summary=M.group(view,by);
 const n=summary.reduce((s,x)=>s+x.p,0);
 $('Avg').textContent=fmt(view.length)+' guías filtradas · '+fmt(n)+' pendientes con hora · '+(n?money(summary.reduce((s,x)=>s+x.h,0)/n)+' h · '+money(summary.reduce((s,x)=>s+x.a,0)/n)+'% de pago promedio':'sin promedio');
 $('Summary').innerHTML='<thead><tr>'+M.sumHeader.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+summary.map((x,i)=>'<tr data-i="'+i+'">'+M.sum(x).map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody>';
 detail=view;drill=null;refresh()
}
$('Summary').onclick=e=>{
 const td=e.target.closest('td');if(!td||busy)return;
 const x=summary[+td.parentNode.dataset.i],i=td.cellIndex,by=$('By').value;
 const types=['','','Firmada','Devolución','Sin cálculo','Pendiente'];
 detail=view.filter(r=>idBy(r,by)===x.k&&(i<6?stateOf(r,types[i]):i<14?r.band===i-6:r.band>=0));
 drill=x.k+' · '+M.sumHeader[i];refresh()
};
$('Back').onclick=()=>{detail=view;drill=null;refresh()};
function refresh(){marks.clear();page=0;draw()}
function pageButtons(){
 $('Back').hidden=!drill;$('Prev').disabled=!page;$('Next').disabled=(page+1)*80>=detail.length;
 $('Count').textContent=(drill?drill+' · ':'')+fmt(detail.length)+' guías · '+(page+1)+' / '+Math.max(1,Math.ceil(detail.length/80));
 $('Selected').textContent=marks.size?fmt(marks.size)+' marcadas para copiar, QR y descarga':'Se usarán todas las guías del detalle filtrado.';
}
function draw(){
 $('Detail').innerHTML='<thead><tr>'+M.head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+detail.slice(page*80,page*80+80).map((g,i)=>'<tr>'+M.row(g).map((v,j)=>'<td>'+(j===0?'<input type="checkbox" aria-label="Seleccionar guía" data-i="'+(page*80+i)+'" '+(marks.has(g)?'checked':'')+'> ':'')+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody>';
 $('Detail').parentNode.scrollTop=0;pageButtons()
}
$('Detail').onchange=e=>{const g=detail[+e.target.dataset.i];if(g){if(e.target.checked)marks.add(g);else marks.delete(g);pageButtons()}};
$('Prev').onclick=()=>{page--;draw()};$('Next').onclick=()=>{page++;draw()};
$('All').onclick=()=>{marks=new Set(detail);draw()};$('None').onclick=()=>{marks.clear();draw()};
function chosen(){if(!detail.length)throw Error('No hay guías en el detalle.');return marks.size?[...marks]:detail}
$('Copy').onclick=()=>run(async()=>{const l=chosen();await navigator.clipboard.writeText(l.map(x=>x.id).join('\n'));say(fmt(l.length)+' guías copiadas.')});
$('Show').onclick=()=>run(async()=>{
 const list=chosen();if(list.length>500)throw Error('Marca hasta 500 guías para generar QR.');
 $('Codes').replaceChildren();for(const g of list){const el=document.createElement('div');new window.QRCode(el,{text:g.id,width:154,height:154});el.append(document.createTextNode(g.id));$('Codes').append(el)}$('QR').showModal()
});
$('Close').onclick=()=>$('QR').close();
function download(blob,n){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
for(const id of ['Excel','Zip'])$(id).onclick=()=>run(async check=>{
 const list=chosen();say('Preparando '+fmt(list.length)+' guías…');
 const book=async exportRows=>{const r=await worker({exportRows,cut});check();return r.bytes};
 if(id==='Excel')download(new Blob([await book(list)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'Descarga_PDV.xlsx');
 else{
 const zip=new JSZip(),sets=new Map();
 for(const g of list){if(!sets.has(g.pdv))sets.set(g.pdv,[]);sets.get(g.pdv).push(g)}
 let i=0;for(const [k,l] of sets){say('Excel por PDV · '+(++i)+' de '+sets.size);zip.file(i+'_'+k.replace(/[^A-Z0-9_.-]/gi,'_')+'.xlsx',await book(l))}
 const blob=await zip.generateAsync({type:'blob'});check();download(blob,'Descarga_por_PDV.zip')
 }say('Descarga preparada.')
});
$('Use').onclick=()=>{if(changed)return say('Procesa los archivos nuevos primero.',true);window.dpLocalDates(base.rows);say('Fechas locales activas en el filtro de días de Gestión V2 hasta cerrar sesión o cambiar la base.')};
$('Publish').onclick=()=>run(async check=>{
 if(dirty||changed)throw Error('Procesa y guarda la base local antes de publicar.');
 const rows=base.rows.filter(g=>g.at&&g.at<=cut).map(g=>({guia:g.id,fecha:g.arrival.replace(' ','T')}));
 if(!rows.length||rows.length>100000)throw Error('Se requieren entre 1 y 100.000 fechas válidas.');
 if(window.V16DesktopLocal.estado().pendiente)throw Error('Resuelve primero la publicación pendiente de Gestión V2.');
 if(!confirm('¿Reemplazar todas las fechas compartidas del filtro de Gestión V2? Se enviarán '+fmt(rows.length)+' fechas de la base completa, sin aplicar filtros. Se omiten '+fmt(data.length-rows.length)+' guías sin hora válida al corte. Se incluyen '+fmt(data.filter(g=>g.at&&g.at<=cut&&g.mismatch).length)+' con PDV distinto. No se publica el tablero de Descarga PDV.'))return;
 await window.dpPublishDates(rows,say,check)
});
window.Descarga14={get busy(){return busy},get dirty(){return dirty},clear(){
 epoch++;job?.();base=null;groups=[];marks.clear();view=[];detail=[];data=[];summary=[];dirty=false;changed=false;
 $('QR').close();$('Tools').hidden=$('Data').hidden=true;for(const id of ['Source','Metrics','Summary','Detail','Codes'])$(id).replaceChildren();
 reset(false);for(const k in fields)$(k).replaceChildren();groupOptions();$('Exp').value=$('Mon').value='';lock(false);say('Selecciona los dos archivos .xlsx.')
}};
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
