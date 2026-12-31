(() => {
 const el=id=>document.getElementById(id), api=()=>window.V16DesktopLocal, format=n=>Number(n||0).toLocaleString('es-PE');
 const node=(tag,text,klass)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(klass)e.className=klass;return e;};
 function table(headers,rows){
  const wrap=node('div');wrap.style.cssText='overflow:auto;max-height:440px;border:1px solid #cbd5e1;border-radius:5px';
  const t=node('table');t.style.cssText='width:100%;border-collapse:collapse;font-size:12px';
  const head=node('thead'),tr=node('tr');for(const h of headers){const th=node('th',h);th.style.cssText='position:sticky;top:0;background:#dce7f4;padding:7px;text-align:left';tr.append(th);}head.append(tr);t.append(head);
  const b=node('tbody');for(const row of rows){const r=node('tr');for(const val of row){const td=node('td');if(val instanceof Node)td.append(val);else td.textContent=String(val??'');td.style.cssText='padding:5px 8px;border-bottom:1px solid #e2e8f0';r.append(td);}b.append(r);}t.append(b);wrap.append(t);return wrap;
 }
 const ui=window.DesktopSources15;
 function render(){
  if(!el('d11Badge')||!api())return;
  const s=api().estado(),n=s.fuentes.length,m=s.revisiones.length,changed=s.base!==null&&s.revision!==null&&Number(s.base)!==Number(s.revision);
  const selected=ui.selected().length,locked=busy||guardadoFuentesEnCurso||!!s.fase||!!window.Descarga14?.busy;
  const reason=s.pendiente?'Verifica la publicación pendiente.':!s.referencia?'Sincroniza la referencia para empezar.':
   selected?'Hay archivos seleccionados. Pulsa Procesar en esta PC.':
   changed?'La revisión compartida cambió. Conserva los Excel, descarta el borrador anterior y sincroniza antes de volver a preparar.':
   n&&!s.procesado?'Procesa el borrador en esta PC para ver el resumen.':
   s.sinGuardar?'Pulsa Guardar local para conservar los datos al cerrar.':
   !n?'Sin diferencias para publicar.':m?'Publica o resuelve las revisiones locales antes de publicar las fuentes.':'Listo para publicar en Supabase.';
  el('d11Badge').textContent=s.fase||(busy?'En curso':s.pendiente?'Por verificar':selected?'Selección pendiente':s.sinGuardar?'Sin guardar':n?'Borrador guardado':s.referencia?'Referencia disponible':'Inicio');
  el('d11Status').textContent=(s.referencia?'Referencia '+s.base+' · ':'')+format(n)+(n===1?' fuente modificada · ':' fuentes modificadas · ')+format(m)+(m===1?' revisión local. ':' revisiones locales. ')+(locked?'Espera a que termine la tarea actual.':reason);
  const disabled=(id,rule)=>{const e=el(id);e.disabled=!!rule;e.title=rule?(locked?'Hay una operación en curso.':reason):''};
  disabled('d12SyncBtn',locked||s.pendiente||s.sinGuardar||n);
  disabled('vincularJunin46',locked||s.pendiente||!s.referencia||selected);
  disabled('d12SaveBtn',locked||s.pendiente||!s.sinGuardar);
  disabled('d11PublishBtn',locked||selected||!n||m||s.pendiente||changed||s.sinGuardar||!s.procesado);
  disabled('d11PreviewBtn',locked||!s.referencia||s.pendiente);
  el('d11PreviewBtn').textContent=s.procesado&&!selected?'3. Ver análisis local':'3. Procesar en esta PC';
  disabled('d11DiscardBtn',locked||s.pendiente||(!n&&!s.sinGuardar));
  disabled('d11RevBtn',locked||!m||s.pendiente);
  for(const id of ['v16VerificarPublicacionBtn','v16ReintentarPublicacionBtn','v16DescartarPublicacionBtn'])disabled(id,locked);
  ui.cards(s,locked||s.pendiente);
  // Las operaciones de consulta y recuperación siguen disponibles con un envío pendiente.
  for(const id of ['v16VersionPublicadaBtn','refreshShared15'])el(id).disabled=locked;
  const box=el('d11Changes');box.replaceChildren();
  const catalog=[['PDV LISTA','Pdv'],['EXPORTACION GUIAS','Envio'],['TRACK BREAK','Brecha'],['DESPACHOS AYER','Despachos']];
  const rows=catalog.map(([k,key])=>{
   const d=s.detalle[k],x=s.fuentes.find(f=>f.tipo===k),r=d.remote;
   const file=el('source'+key+'File');
   const label=el('source'+key+'Status');
   const stamp=d.checked?.loadedAt||d.loadedAt||d.local?.fecha||d.lastRead?.loadedAt||r?.preparedAt;
   const state=node('span',label.textContent,'source-status');state.dataset.tone=label.dataset.tone;
   const title=node('span',k);title.title=file.files[0]?.name||d.checked?.archivo||d.local?.archivo||d.lastRead?.archivo||r?.archivo||'';
   return [title,state,stamp?ui.date(stamp):'—',r?.confirmedAt||r?.fecha?ui.date(r.confirmedAt||r.fecha):'—',
    r?.filas!=null?format(r.filas):'—',x?format(x.filasDespues):d.checked?.unchanged?format(d.checked.rows):'—',
    ...['nuevas','modificadas','retiradas','iguales'].map(field=>x?format(x[field]):'—')];
  });
  box.append(table(['Fuente','Estado','Última lectura en PC','Supabase · última carga','Filas web','Filas PC','Nuevas','Modificadas','Retiradas','Iguales'],rows));
  if(s.conteos){const c=s.conteos;box.append(node('p','Registros operativos · '+format(c.altas)+' altas · '+format(c.cambios)+' cambios · '+format(c.bajas)+' retiros · '+format(c.iguales)+' iguales. Filas de fuente · '+format(c.literales)+' nuevas o modificadas · '+format(c.reutilizadas)+' reutilizadas.'));}
 }
 let busy=false,epoch=0,previewData=null;
 async function run(label,fn,cancelable=false){
  if(calculoGestionEnCursoV1836||window.Descarga14?.busy||busy||guardadoFuentesEnCurso||api().estado().fase)return toast('Hay una tarea en curso. Espera un momento.',false);
  if(sesion?.rol!=='ADMINISTRADOR')return;
  busy=true;guardadoFuentesEnCurso=true;const id=++epoch;
  try{
   ui.start(cancelable);ui.message('');el('guardadoFuentesEstado').textContent='';render();mostrarProgresoFuentes(true,label);
   await fn(()=>id===epoch&&sesion?.rol==='ADMINISTRADOR');
  }catch(e){if(id===epoch){const msg=String(e?.message||e);ui.message(msg,true);toast(msg,false)}}
  finally{guardadoFuentesEnCurso=false;busy=false;ui.end();actualizarBotonesPublicacionV9()}
 }
 function prepare(prefijo){
  return run('Leyendo fuentes en la PC…',async()=>{
   const done=await ui.load(prefijo);
   ui.message('Revisión local terminada · '+done+'. Las fuentes de Supabase se mantienen sin cambios.');
  },true)
 }
 function published(r){
  const text='Publicación confirmada en Supabase'+(r.revision!=null?' · Revisión '+r.revision:'')+' · '+ui.date(Date.now());
  ui.message(text);el('guardadoFuentesEstado').textContent=text;
  el('sharedHint15').textContent=text+'. Pulsa Ver tabla publicada para consultar las guías actualizadas.';
  el('published15').hidden=true;el('btnDescargarExcelCompleto').hidden=true;
 }
 function modal(title){el('d11ModalTitle').textContent=title;el('d11ModalBody').replaceChildren();if(!el('d11Modal').open)el('d11Modal').showModal();return el('d11ModalBody');}
 async function sync(){
  if(!confirm('¿Descargar la referencia vigente de Supabase a este equipo?'))return;
  await run('Descargando la referencia…',async()=>{const r=await api().sincronizar();ui.message(r.sinCambios?'La referencia ya está al día.':'Referencia '+r.revision+' en memoria. Pulsa Guardar local para conservarla.');});
 }
 async function save(){await run('Guardando en SQLite…',async()=>{await api().guardar();ui.message('Guardado en esta PC · '+ui.date(api().estado().guardado||Date.now())+'. Las fuentes de Supabase se mantienen sin cambios.');});}
 let generation=Date.now()*100,exportJob=null;
 const invoke=(cmd,args)=>window.__TAURI__?.core?.invoke(cmd,args)??Promise.reject(Error('Índice no disponible'));
 function clearPreview(){
  previewData=null;exportJob?.abort();exportJob=null;
  invoke('limpiar_borrador',{generation:++generation}).catch(()=>{});
 }
 function close(){clearPreview();if(el('d11Modal')?.open)el('d11Modal').close();el('d11ModalBody')?.replaceChildren();}
 async function preview(recalculate=false){await run('Procesando en este equipo…',async alive=>{
  if(!recalculate&&ui.selected().length)await ui.load();
  ui.check();
  mostrarProgresoFuentes(true,'Procesando en esta PC…');
  const data=await api().previsualizar(recalculate);ui.check();if(!alive())return;
  ui.message('Análisis local · '+ui.date(data.calculadoEn)+' · '+format(data.totalRegistros)+' registros consolidados. '+(api().estado().sinGuardar?'Guarda el borrador antes de cerrar.':'Puedes volver a abrir el análisis.'));
  clearPreview();previewData=data;const gen=++generation,live=()=>gen===generation&&previewData===data&&sesion?.rol==='ADMINISTRADOR';
  const lab=window.GestionLocalAnalysis12,model=data.model||lab.create(data.guias);
  const b=modal('Análisis local · Gestión de Guías V2');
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
   const grid=table(cols.map(c=>c[1]),summaryRows());grid.style.maxHeight='265px';grid.className='summaryLocal15';
   const headings=grid.querySelectorAll('th');
   for(const [i,th] of headings.entries()){
    const full=th.textContent;th.title=full;
    if(i>=6)th.textContent=full.replace('No devuelto','No dev.').replace('Por devolver','Por dev.').replace('informativo','').replace('En tránsito','Tránsito').replace('Brecha en PDV','En PDV').replace('Salidos del PDV','Salidos');
   }
   grid.querySelectorAll('tbody tr').forEach((tr,i)=>{const td=tr.firstChild,btn=node('button',selection.summary[i].pdv,'secondary');btn.onclick=()=>{filters.pdv.value=btn.textContent;filter()};td.replaceChildren(btn);});
   summary.replaceChildren(grid);draw();
  }
  async function exportExcel(){
   try{
    if(!live()||exportJob)return;
    const ctl=exportJob=new AbortController();draw();progress.textContent='Preparando el Excel en esta PC…';
    const bytes=await window.GestionDesktopWorkers.excelLocal(headers,[cols.map(c=>c[1]),...summaryRows()],selection.rows.map(row));
    if(!live()||ctl.signal.aborted||!bytes)return;
    descargarArchivoDetalleGestion(bytes,'Borrador_local_sin_publicar.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    progress.textContent='Excel generado.';
   }catch(e){progress.textContent=String(e.message||e)}
   finally{if(live()){exportJob=null;draw()}}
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
  if(model.entries.length<50000){
   const pairs=model.pairs||model.entries.map(({guia,pdv})=>({guia,pdv}));
   invoke('indexar_borrador',{generation:gen,rows:pairs}).then(()=>{if(live())indexed=true}).catch(()=>{});
  }
 },true);}
 async function publishSources(){const s=api().estado();if(ui.selected().length||!s.fuentes.length||s.sinGuardar||!s.procesado||!confirm(format(s.conteos.altas)+' altas, '+format(s.conteos.cambios)+' cambios y '+format(s.conteos.bajas)+' retiros. ¿Publicar '+s.fuentes.length+' fuente(s) a Supabase? Solo se transferirán diferencias de registros, catálogo y fuentes. Los usuarios web recibirán la actualización real.'))return;
  if(s.totalRegistros===0&&!confirm('El resultado de 0 registros podría retirar todos los casos publicados. ¿Confirmas que es intencional?'))return;
  if(s.conteos?.bajas&&!confirm('Se retirarán '+format(s.conteos.bajas)+' registros del conjunto compartido. ¿Deseas continuar?'))return;

  await run('Verificando revisión y enviando diferencias…',async()=>{const r=await api().publicarFuentes();if(r.sinCambios)toast('Sin cambios: no se transfirió ninguna fuente.',true);else {if(r.ok)published(r);const k=r.conteos||{},msg='Publicación confirmada · '+format(k.registros_actualizados)+' registros escritos · '+format(k.registros_retirados)+' retirados · '+format(k.filas_fuente_reutilizadas||0)+' filas de fuente reutilizadas.';toast(r.advertencia||msg,!r.advertencia);}});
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
  b.append(table(['Fecha','Revisión base','Revisión confirmada','Fuentes','Registros escritos'],s.historial.map(x=>[ui.date(x.fecha),x.base,x.revision??'Verificar en web',x.fuentes.join(', '),x.counts?.registros_actualizados??'—'])));
 }
 async function vincularJunin(){
  if(ui.selected().length)return toast('Termina primero la selección de archivos.',false);
  return run('Revisando JUNIN.CEDIS en la referencia local…',async alive=>{
    const r=await window.vincularCentroJunin46();
    if(alive())ui.message(r.message);
  });
 }
 window.GestionLocal11UI={render,vincularJunin,prepare,published,sync,save,preview,publishSources,discardSources,publishRevisions,history,close,limpiar(){epoch++;ui.clear();close();}};
 window.addEventListener('desktop11-cambio',render);document.addEventListener('DOMContentLoaded',()=>{render();el('d11Modal').addEventListener('close',()=>{if(!el('d11Modal').open){clearPreview();el('d11ModalBody').replaceChildren()}});});
 window.addEventListener('beforeunload',e=>{if(api()?.estado().sinGuardar){e.preventDefault();e.returnValue='';}});
})();
