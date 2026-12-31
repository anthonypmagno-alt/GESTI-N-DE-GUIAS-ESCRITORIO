// Indicadores independientes para el borrador y la última publicación conocida.
(() => {
 const get=id=>document.getElementById(id);
 const slots=[['PDV LISTA','Pdv'],['EXPORTACION GUIAS','Envio'],['DESPACHOS AYER','Despachos'],['TRACK BREAK','Brecha'],['EXPORTACION GUIAS','EnvioComplemento']];
 const input=p=>get('source'+p+'File');
 const selected=()=>slots.filter(([,p])=>input(p)?.files.length);
 const fmt=n=>Number(n||0).toLocaleString('es-PE');
 const clock=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 function date(v){
  if(!v)return 'Sin fecha';
  if(typeof v==='string'&&!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(v))return v;
  const t=new Date(v);return Number.isFinite(+t)?clock.format(t):String(v)
 }
 let active='',errors={},running=false,cancelled=false,started=0,interval=null;
 function line(box,title,text,kind){
  const row=document.createElement('div'),b=document.createElement('b');
  row.className='sourceLine15 '+kind;b.textContent=title;row.append(b,document.createTextNode(text));box.append(row)
 }
 function cards(state,lock){
  for(const [type,p] of slots){
   const f=input(p),tag=get('source'+p+'Status'),box=get('source'+p+'Meta');
   if(!box||!tag||!f)continue;
   const d=state.detalle?.[type]||{},c=d.checked,r=d.remote,l=d.local,comp=p==='EnvioComplemento';
   const selected=f.files.length>0,alert=errors[p];
   const checked=c&&(!comp||c.complemento);
   const status=alert?'Revisar':active===p?'Procesando':selected?'Seleccionado':
     state.pendiente&&l?'Por verificar':checked&&c.unchanged?'Sin cambios':
     l&&(!comp||checked)?d.saved?'Guardado local':d.processedAt?'Procesado':'Preparado':
     comp?'Opcional':r?.confirmedAt?'Publicado':r?.filas?'En Supabase':'Sin datos';
   tag.textContent=status;
   tag.dataset.tone=status==='Opcional'?'':alert?'bad':active===p||selected||state.pendiente&&l?'wait':l||checked?'local':r?.filas&&!comp?'ok':'';
   box.replaceChildren();
   if(alert)line(box,'Revisar',alert,'bad');
   if(selected){
    const clear=document.createElement('button');clear.type='button';clear.className='clear15';clear.textContent='Quitar selección';
    clear.onclick=()=>{f.value='';f.dispatchEvent(new Event('change',{bubbles:true}))};
    box.append(clear);
   }
   if(selected)line(box,'Selección',Array.from(f.files,x=>x.name).join(' · ')+(active===p?' · Leyendo…':' · Aún sin aplicar'),'wait');
   if(checked&&c.unchanged)line(box,'Revisado en PC',date(c.loadedAt)+' · '+c.archivo+' · '+fmt(c.rows)+' filas · Sin cambios en '+(c.complemento?'la base local':'la referencia'),'local');
   if(l&&(!comp||checked)){
    const parts=[date(d.loadedAt||l.fecha),fmt(l.filas)+' filas',l.archivo];
    if(l.guiasUnicas&&(type==='TRACK BREAK'||type==='EXPORTACION GUIAS'))parts.splice(2,0,fmt(l.guiasUnicas)+' guías únicas');
    line(box,'Preparado en PC',parts.filter(Boolean).join(' · '),'local');
    if(d.regions?.length)line(box,'Regiones',d.regions.join(' · '),'local');
    if(d.processedAt)line(box,'Calculado',date(d.processedAt),'local');
    line(box,d.saved?'Guardado en PC':'En memoria',(d.saved?(d.savedAt?date(d.savedAt)+' · ':''):'Falta guardar · ')+(state.pendiente?'Verifica la publicación':'Sin publicar'),'local');
   }
   if(!comp&&!l&&!checked){
    if(d.lastRead)line(box,'Última lectura en PC',[date(d.lastRead.loadedAt),fmt(d.lastRead.rows)+' filas',d.lastRead.archivo].filter(Boolean).join(' · '),'local');
    else if(r?.preparedAt)line(box,'Última preparación local',date(r.preparedAt),'local');
   }
   if(comp){
    const summary=c?.complemento;
    if(summary)line(box,'Complemento',fmt(summary.agregadas)+' nuevas · '+fmt(summary.actualizadas)+' actualizadas · '+fmt(summary.conservadas)+' conservadas','local');
   }else{
    const detail=r&&(r.filas||r.archivo||r.fecha)?[date(r.confirmedAt||r.fecha),fmt(r.filas)+(Number(r.filas)===1?' fila':' filas'),r.archivo,r.usuario].filter(Boolean).join(' · '):'Sin publicación registrada';
    line(box,r?.confirmedAt?'Confirmado en Supabase':'Supabase',detail,'remote');
   }
   f.disabled=lock;
   for(const b of f.closest('.source-card').querySelectorAll('button'))b.disabled=lock||!selected;
  }
  get('sourceEnvioComplementoActualizar').disabled=lock;
  get('guardarFuentesBtn').disabled=lock||!selected().length;
  for(const key of ['v16VersionPublicadaBtn','sourceDescargaBtn','sourceDescargaRetryBtn','refreshShared15'])if(get(key))get(key).disabled=lock;
 }
 function message(msg,bad=false){
  const e=get('notice15');e.textContent=msg;e.hidden=!msg;e.classList.toggle('fail',bad);
 }
 function progress(text,n,total){
  
  mostrarProgresoFuentes(true,text,n,total);
  get('d11Badge').textContent=text;
 }
 window.addEventListener('desktop15-progress',e=>{
  if(running&&!cancelled){const {etapa,hechos,total}=e.detail;progress(etapa,hechos,total)}
 });
 function start(cancelable){
  started=Date.now();running=true;cancelled=false;
  get('stopLocal15').hidden=!cancelable;
  get('stopLocal15').disabled=false;
  get('timeLocal15').textContent='';
  interval=setInterval(()=>{get('timeLocal15').textContent=Math.floor((Date.now()-started)/1000)+' s'},1000)
 }
 function stop(){
  if(!running||get('stopLocal15').hidden)return;
  cancelled=true;get('stopLocal15').disabled=true;
  if(seleccionRegionesGuardado)cancelarRegionesFuente();
  window.GestionDesktopWorkers.cancelarTodo();
 }
 function end(){
  clearInterval(interval);running=false;active='';get('stopLocal15').hidden=true;
  mostrarProgresoFuentes(false)
 }
 const check=()=>{if(cancelled)throw Error('Operación local cancelada.')};
 async function load(choice){
  const pick=selected().filter(([,p])=>!choice||choice===p);
  if(!pick.length)throw Error('Selecciona los archivos de la carga.');
  if(pick.some(([,p])=>p==='Envio')&&pick.some(([,p])=>p==='EnvioComplemento'))throw Error('Prepara primero la Exportación. Luego agrega el complemento por separado.');
  if(!window.V16DesktopLocal.estado().referencia)throw Error('Sincroniza la referencia una vez antes de preparar las fuentes.');
  if(window.V16PublicacionV9.hayPendiente())throw Error('Verifica la publicación pendiente antes de cambiar los archivos.');
  if(pick.some(([,p])=>p==='EnvioComplemento')&&!confirm('¿Agregar al borrador las guías nuevas de los Excel complementarios? '+(get('sourceEnvioComplementoActualizar').checked?'Se actualizarán las repetidas con un escaneo posterior.':'Se conservarán las guías existentes.')))throw Error('Complemento cancelado.');
  const done=[];
  try{
   for(const [kind,p] of pick){
    check();active=p;delete errors[p];window.GestionLocal11UI.render();
    progress('Archivo '+(done.length+1)+' de '+pick.length+' · '+kind);
    const f=input(p),files=Array.from(f.files);
    for(const file of files)if(!/\.xlsx?$/i.test(file.name)||!file.size||file.size>EXCEL_MAX_BYTES)throw Error('Usa archivos Excel de hasta 30 MB. Revisa '+file.name);
    const outcome=await one(kind,p,files);
    check();
    done.push(kind+(outcome.sinCambios?' (sin cambios)':''));
    f.value='';if(p==='Envio')mostrarSeleccionExportacionMultiple(f);
    active='';window.GestionLocal11UI.render()
   }
   return done.join(' · ');
  }catch(e){
   if(active)errors[active]=String(e?.message||e);
   throw Error((done.length?'Ya preparadas en PC · '+done.join(', ')+'. ':'')+(active?pick.find(([,p])=>p===active)[0]+' · ':'')+String(e?.message||e));
  }
 }
 async function one(tipo,p,files){
  const {nombreArchivo,filas}=await window.GestionDesktopWorkers.leerFuente(files,tipo);
  check();
  const entry={tipo,nombreArchivo,filas,diferirProcesamiento:true};
  if(p==='EnvioComplemento')Object.assign(entry,{modo:'COMPLEMENTAR',actualizarMasReciente:get('sourceEnvioComplementoActualizar').checked});
  if(tipo==='TRACK BREAK')Object.assign(entry,await elegirRegionesGuardado(tipo,filas));
  check();progress('Preparando '+tipo+' en esta PC');
  const result=await rpcFuentesGuardar('cargarFuenteOperativa',token,entry);
  if(!result?.ok)throw Error('No se confirmó la preparación.');
  return result;
 }
 function clear(){
  stop();end();errors={};message('');
  for(const [,p] of slots){input(p).value='';get('source'+p+'Meta').replaceChildren()}
  get('sourceEnvioSeleccionados').replaceChildren();get('guardadoFuentesEstado').textContent=''
 }
 document.addEventListener('DOMContentLoaded',()=>{
  get('stopLocal15').onclick=stop;
  get('sourceRegionPanel').oncancel=e=>{e.preventDefault();cancelarRegionesFuente()};
  for(const [,p] of slots)input(p).addEventListener('change',()=>{
   delete errors[p];message('');window.GestionLocal11UI.render()
  });
 });
 window.DesktopSources15={selected,cards,date,message,start,end,stop,load,clear,check,get running(){return running}};
})();
