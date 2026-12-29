(() => {
 const el=id=>document.getElementById(id), api=()=>window.V16DesktopLocal, format=n=>Number(n||0).toLocaleString('es-PE');
 const node=(tag,text,klass)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(klass)e.className=klass;return e;};
 function table(headers,rows){
  const wrap=node('div');wrap.style.cssText='overflow:auto;max-height:440px;border:1px solid #cbd5e1;border-radius:5px';
  const t=node('table');t.style.cssText='width:100%;border-collapse:collapse;font-size:12px';
  const head=node('thead'),tr=node('tr');for(const h of headers){const th=node('th',h);th.style.cssText='position:sticky;top:0;background:#dce7f4;padding:7px;text-align:left';tr.append(th);}head.append(tr);t.append(head);
  const b=node('tbody');for(const row of rows){const r=node('tr');for(const val of row){const td=node('td');if(val instanceof Node)td.append(val);else td.textContent=String(val??'');td.style.cssText='padding:5px 8px;border-bottom:1px solid #e2e8f0';r.append(td);}b.append(r);}t.append(b);wrap.append(t);return wrap;
 }
 function render(){
  if(!el('d11Badge')||!api())return;const s=api().estado(),n=s.fuentes.length,m=s.revisiones.length,changed=s.base!==null&&s.revision!==null&&Number(s.base)!==Number(s.revision);
  el('d11Badge').textContent=s.fase|| (s.pendiente?'Verificar publicación':s.procesado&&n&&!s.sinGuardar&&!changed&&!m?'Listo para publicar':s.sinGuardar?'Cambios sin guardar':n?'Borrador guardado':s.referencia?'Referencia disponible':'Sin referencia local');
  el('d11Status').textContent=(s.referencia?'Referencia '+s.base+' · ':'Descarga la referencia para empezar. ')+format(n)+' fuentes modificadas · '+format(m)+' revisiones locales. '+(s.sinGuardar?'Pulsa Guardar local antes de salir. ':'')+(changed?'Otra revisión está publicada. Actualiza la referencia antes de publicar. ':'')+(s.procesado&&s.conteos?format(s.conteos.altas)+' altas · '+format(s.conteos.cambios)+' cambios · '+format(s.conteos.bajas)+' retiros · '+format(s.conteos.iguales)+' sin cambios. ':'')+'La tabla principal muestra la publicación compartida.';
  el('d12SyncBtn').disabled=busy||s.pendiente||s.sinGuardar||!!n;
  el('d12SaveBtn').disabled=busy||s.pendiente||!s.sinGuardar;
  el('d11PublishBtn').disabled=busy||!n||m>0||s.pendiente||changed||s.sinGuardar||!s.procesado;
  el('d11PreviewBtn').disabled=busy||!s.referencia||s.pendiente;el('d11DiscardBtn').disabled=busy||s.pendiente||(!n&&!s.sinGuardar);el('d11RevBtn').disabled=busy||!m||s.pendiente;
  const box=el('d11Changes');box.replaceChildren();
  if(n)box.append(table(['Fuente','Filas anteriores','Filas preparadas','Claves nuevas','Modificadas','Retiradas','Iguales'],s.fuentes.map(x=>[x.tipo,format(x.filasAntes),format(x.filasDespues),format(x.nuevas),format(x.modificadas),format(x.retiradas),format(x.iguales)])));
  if(s.conteos){const c=s.conteos;box.append(node('p','Registros operativos · '+format(c.altas)+' altas · '+format(c.cambios)+' cambios · '+format(c.bajas)+' retiros · '+format(c.iguales)+' iguales. Filas de fuente · '+format(c.literales)+' nuevas o modificadas · '+format(c.reutilizadas)+' reutilizadas.'));}
 }
 let busy=false,epoch=0,previewData=null;
 async function run(label,fn){
  if(window.calculoGestionEnCursoV1836===true){toast('Espera a que termine el recálculo de la tabla.');return;}
  if(busy||guardadoFuentesEnCurso||sesion?.rol!=='ADMINISTRADOR')return;
  busy=true;guardadoFuentesEnCurso=true;const id=++epoch;render();mostrarProgresoFuentes(true,label);
  try{await fn(()=>id===epoch&&sesion?.rol==='ADMINISTRADOR');}
  catch(e){toast(String(e?.message||e),false);}
  finally{guardadoFuentesEnCurso=false;busy=false;mostrarProgresoFuentes(false);render();actualizarBotonesPublicacionV9();}
 }
 function modal(title){el('d11ModalTitle').textContent=title;el('d11ModalBody').replaceChildren();if(!el('d11Modal').open)el('d11Modal').showModal();return el('d11ModalBody');}
 async function sync(){
  if(!confirm('¿Descargar la referencia vigente de Supabase a este equipo?'))return;
  await run('Descargando la referencia…',async()=>{const r=await api().sincronizar();toast(r.sinCambios?'La referencia ya está al día.':'Referencia en memoria. Pulsa Guardar local para conservarla.',true);});
 }
 async function save(){await run('Guardando en SQLite…',async()=>{await api().guardar();toast('Guardado local confirmado. Sin cambios en Supabase.',true);});}
 let generation=Date.now()*100,exportJob=null;
 const invoke=(cmd,args)=>window.__TAURI__?.core?.invoke(cmd,args)??Promise.reject(Error('Índice no disponible'));
 function clearPreview(){
  previewData=null;exportJob?.abort();exportJob=null;
  invoke('limpiar_borrador',{generation:++generation}).catch(()=>{});
 }
 function close(){clearPreview();if(el('d11Modal')?.open)el('d11Modal').close();el('d11ModalBody')?.replaceChildren();}
 async function preview(recalculate=false){await run('Procesando en este equipo…',async alive=>{
  const data=await api().previsualizar(recalculate);if(!alive())return;
  clearPreview();previewData=data;const gen=++generation,live=()=>gen===generation&&previewData===data&&sesion?.rol==='ADMINISTRADOR';
  const lab=window.GestionLocalAnalysis12,model=lab.create(data.guias);
  const b=modal('Análisis local · Sin publicar');
  b.append(node('p','Revisión '+data.base+' · '+format(data.totalRegistros)+' registros consolidados · '+new Date(data.calculadoEn).toLocaleString('es-PE',{timeZone:'America/Lima'})+' (Perú). Los comentarios y cierres se consultan en la tabla publicada.'));
  const controls=node('div');controls.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0';
  const filters={},select=(key,title,options)=>{
   const f=node('select');f.setAttribute('aria-label',title);f.style.cssText='width:auto;max-width:230px;padding:6px';
   f.append(new Option(title,''));for(const [id,label] of options)f.append(new Option(label,id));filters[key]=f;controls.append(f);f.onchange=filter;
  };
  for(const [k,title] of Object.entries({pdv:'Todos los PDV',region:'Regiones',area:'Áreas',encargado:'Encargados',empleadoEntrega:'Empleados de entrega',escaneo:'Escaneos'})){
   select(k,title,[...new Set(model.entries.map(e=>String(e[k]||'')).filter(Boolean))].sort().map(x=>[x,x]));
  }
  select('category','Todos los casos',[['pdv','Solo brecha en el PDV'],['salida','Salidos del PDV'],['cola','Solo cola larga'],['crit','Críticos'],['prev','Preventivos'],['info','Informativos'],['oper','Operativos'],...Object.entries(lab.labels)]);
  const q=node('input');q.type='search';q.placeholder='Inicio del número de guía';q.style.cssText='width:210px;padding:7px';filters.prefix=q;controls.append(q);
  const button=(label,fn)=>{const x=node('button',label,'secondary');x.onclick=fn;controls.append(x);return x;};
  const status=node('p'),summary=node('div'),detail=node('div'),progress=node('p'),paging=node('div');progress.setAttribute('role','status');
  let page=0,selection={rows:[],summary:[]},indexed=false,seq=0,timer;
  q.oninput=()=>{clearTimeout(timer);timer=setTimeout(filter,160);excel.disabled=zip.disabled=true;seq++;};
  button('Limpiar filtros',()=>{for(const f of Object.values(filters))f.value='';filter();});
  const recalc=button('Recalcular tiempos',()=>preview(true)),excel=button('Excel de resumen y detalle',exportExcel),zip=button('ZIP por PDV · PDF + Excel con QR',exportZip),cancel=button('Cancelar ZIP',()=>exportJob?.abort());cancel.hidden=true;
  const prev=node('button','Anterior','secondary'),next=node('button','Siguiente','secondary'),count=node('span');
  paging.style.cssText='display:flex;align-items:center;gap:8px;margin:12px 0';paging.append(prev,count,next);
  prev.onclick=()=>{if(page>0){page--;draw()}};next.onclick=()=>{if((page+1)*100<selection.rows.length){page++;draw()}};
  b.append(controls,progress,status,summary,paging,detail);
  const cols=[['pdv','PDV'],['unique','Guías'],['total','Casos operativos'],['crit','Críticos'],['prev','Preventivos'],['info','Informativos'],...Object.entries(lab.labels)];
  const headers=['GUÍA','PDV','ENCARGADO','EMPLEADO DE ENTREGA','DESTINO','TIPO','ÚLTIMA ACTUALIZACIÓN Y ESCANEO'];
  const row=x=>[x.guia,x.pdv,x.encargado,x.empleadoEntrega,x.destino,x.tipo,x.actualizacion||x.escaneo];
  const summaryRows=()=>selection.summary.map(r=>cols.map(([k])=>r[k]??0));
  function draw(){
   const rows=selection.rows;count.textContent='Página '+(page+1)+' de '+Math.max(1,Math.ceil(rows.length/100));
   prev.disabled=!page;next.disabled=(page+1)*100>=rows.length;
   detail.replaceChildren(table(headers,rows.slice(page*100,page*100+100).map(row)));
   excel.disabled=!rows.length||!!exportJob;zip.disabled=excel.disabled||rows.length>1500;recalc.disabled=!!exportJob;
  }
  async function filter(){
   if(!live())return;
   const id=++seq,f=Object.fromEntries(Object.entries(filters).map(([k,x])=>[k,x.value]));
   let ids=null;excel.disabled=zip.disabled=true;
   if(indexed&&(f.prefix.trim()||f.pdv)){
    try{const r=await invoke('buscar_borrador',{generation:gen,prefijo:f.prefix.trim(),pdv:f.pdv});ids=new Set(r.guias.map(x=>x.toUpperCase()));}catch(_){indexed=false;}
   }
   if(!live()||id!==seq)return;
   selection=lab.select(model.entries,f,ids);page=0;
   const n=selection.rows.length;
   status.textContent=format(new Set(selection.rows.map(x=>x.guia)).size)+' guías únicas · '+format(n)+' pares guía/PDV · '+format(selection.summary.reduce((a,x)=>a+x.total,0))+' casos operativos · '+(indexed?'Búsqueda SQLite':'Búsqueda local')+(n>1500?' · Filtra a 1.500 pares o menos para generar el ZIP.':'');
   const grid=table(cols.map(c=>c[1]),summaryRows());grid.style.maxHeight='265px';
   grid.querySelectorAll('tbody tr').forEach((tr,i)=>{const td=tr.firstChild,btn=node('button',selection.summary[i].pdv,'secondary');btn.onclick=()=>{filters.pdv.value=btn.textContent;filter()};td.replaceChildren(btn);});
   summary.replaceChildren(grid);draw();
  }
  function exportExcel(){
   try{
    const wb=XLSX.utils.book_new();
    for(const [name,rows] of [['Resumen',[cols.map(c=>c[1]),...summaryRows()]],['Detalle',[headers,...selection.rows.map(row)]]]){
     const ws=XLSX.utils.aoa_to_sheet(rows);ws['!autofilter']={ref:ws['!ref']};ws['!cols']=rows[0].map(x=>({wch:Math.min(52,Math.max(20,x.length+5))}));XLSX.utils.book_append_sheet(wb,ws,name);
    }
    XLSX.writeFile(wb,'Borrador_local_sin_publicar.xlsx');
   }catch(e){progress.textContent=e.message;}
  }
  async function exportZip(){
   if(!live()||exportJob||!selection.rows.length||selection.rows.length>1500)return;
   const job=exportJob=new AbortController(),items=selection.rows.slice();cancel.hidden=false;draw();
   const verify=()=>{if(!live()||job.signal.aborted)throw Error('Exportación cancelada.')};
   try{
    const {generarZipDetalle}=await import('./detalle-exportacion.js?v=1832');const rows=[];
    for(const entry of items){
     verify();const holder=node('div');new window.QRCode(holder,{text:entry.guia,width:200,height:200});
     rows.push({...entry,comentario:'Sin publicar',comentarioGestion:'',imagen:holder.querySelector('canvas').toDataURL('image/png')});
     if(rows.length%15===0){progress.textContent='Generando QR '+rows.length+' / '+items.length;await new Promise(r=>setTimeout(r,0));}
    }
    const result=await generarZipDetalle(rows,{signal:job.signal,principal:'BORRADOR LOCAL',onProgress:x=>{verify();progress.textContent=x.format==='ZIP'?'Comprimiendo…':x.pdv+' · '+x.format+' · '+x.done+'/'+x.total;}});
    verify();descargarArchivoDetalleGestion(result.bytes,'Borrador_local_PDF_Excel_por_PDV.zip','application/zip');progress.textContent=format(result.pdvs)+' PDV exportados.';
   }catch(e){if(live())progress.textContent=e.message;}
   finally{if(job===exportJob){exportJob=null;cancel.hidden=true;if(live())draw();}}
  }
  filter();
  invoke('indexar_borrador',{generation:gen,rows:model.pairs}).then(()=>{if(live()){indexed=true;filter();}}).catch(()=>{});
 });}
 async function publishSources(){const s=api().estado();if(!s.fuentes.length||s.sinGuardar||!s.procesado||!confirm(format(s.conteos.altas)+' altas, '+format(s.conteos.cambios)+' cambios y '+format(s.conteos.bajas)+' retiros. ¿Publicar '+s.fuentes.length+' fuente(s) a Supabase? Solo se transferirán diferencias de registros, catálogo y fuentes. Los usuarios web recibirán la actualización real.'))return;
  if(s.totalRegistros===0&&!confirm('El resultado de 0 registros podría retirar todos los casos publicados. ¿Confirmas que es intencional?'))return;
  if(s.conteos?.bajas&&!confirm('Se retirarán '+format(s.conteos.bajas)+' registros del conjunto compartido. ¿Deseas continuar?'))return;
  let confirmed=false;
  await run('Verificando revisión y enviando diferencias…',async()=>{const r=await api().publicarFuentes();if(r.sinCambios)toast('Sin cambios: no se transfirió ninguna fuente.',true);else {confirmed=!!r.ok;const k=r.conteos||{},msg='Publicación confirmada · '+format(k.registros_actualizados)+' registros escritos · '+format(k.registros_retirados)+' retirados · '+format(k.filas_fuente_reutilizadas||0)+' filas de fuente reutilizadas.';toast(r.advertencia||msg,!r.advertencia);}});if(confirmed)cargarDatos();
 }
 async function discardSources(){if(!confirm('¿Descartar los cambios de fuentes guardados y sin guardar? Se conservará la referencia guardada. No afecta a Supabase.'))return;
  await run('Descartando copia local…',async()=>{await api().descartarFuentes();close();toast('Borrador local descartado.',true);});}
 async function publishRevisions(){const s=api().estado();if(!s.revisiones.length||!confirm('¿Publicar '+s.revisiones.length+' revisión(es) locales? Se validará la revisión actual de cada guía. Los conflictos se conservarán sin sobrescribir.'))return;
  await run('Verificando y publicando revisiones…',async()=>{const r=await api().publicarRevisiones();const msg=format(r.publicadas)+' confirmadas · '+r.conflictos.length+' conflictos · '+r.inciertas.length+' resultados inciertos.';
    const b=modal('Resultado de publicación de revisiones');b.append(node('p',msg));if(r.conflictos.length)b.append(node('p','Conflictos: '+r.conflictos.join(' · ')));if(r.inciertas.length)b.append(node('p','Verificar antes de reintentar: '+r.inciertas.join(' · ')));toast(msg,!r.conflictos.length&&!r.inciertas.length);});cargarDatos();
 }
 function history(){const s=api().estado(),b=modal('Pendientes e historial local');b.append(node('h3','Revisiones pendientes'));
  b.append(table(['Guía','PDV','Estado','Fecha','Acción'],s.revisiones.map(q=>{const btn=node('button','Descartar local','secondary');btn.onclick=async()=>{if(!confirm('¿Descartar la revisión local de '+q.guia+'? No modifica Supabase.'))return;await run('Descartando revisión local…',async()=>{await api().descartarRevision(q.guia.trim().toUpperCase());history();});cargarDatos();};return [q.guia,q.pdv,q.estado,q.fecha,btn];})));
  b.append(node('h3','Publicaciones de fuentes confirmadas por esta instalación'));
  b.append(table(['Fecha','Revisión base','Revisión confirmada','Fuentes','Registros escritos'],s.historial.map(x=>[x.fecha,x.base,x.revision??'Verificar en web',x.fuentes.join(', '),x.counts?.registros_actualizados??'—'])));
 }
 window.GestionLocal11UI={render,sync,save,preview,publishSources,discardSources,publishRevisions,history,close,limpiar(){epoch++;close();}};
 window.addEventListener('desktop11-cambio',render);document.addEventListener('DOMContentLoaded',()=>{render();el('d11Modal').addEventListener('close',()=>{if(!el('d11Modal').open){clearPreview();el('d11ModalBody').replaceChildren()}});});
 window.addEventListener('beforeunload',e=>{if(api()?.estado().sinGuardar){e.preventDefault();e.returnValue='';}});
})();
