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
  el('d11Badge').textContent=s.pendiente?'Verificar publicación':n||m?'Pendientes locales':'Sin cambios pendientes';
  el('d11Status').textContent=(n?format(n)+' fuente(s) preparadas · ':'')+format(m)+' revisión(es) local(es). '+(changed?'La revisión de Supabase cambió: no se publicará el borrador anterior. ':s.base!==null?'Base de fuentes: revisión '+s.base+'. ':'')+(s.pendiente?'Verifica el resultado remoto antes de reintentar.':'La tabla principal muestra los datos publicados con tus revisiones locales superpuestas.');
  el('d11PublishBtn').disabled=!n||m>0||s.pendiente||changed;el('d11PreviewBtn').disabled=!n||s.pendiente;el('d11DiscardBtn').disabled=!n&&!s.pendiente;el('d11RevBtn').disabled=!m||s.pendiente;
  const box=el('d11Changes');box.replaceChildren();
  if(n)box.append(table(['Fuente','Filas anteriores','Filas preparadas','Claves nuevas','Modificadas','Retiradas','Iguales'],s.fuentes.map(x=>[x.tipo,format(x.filasAntes),format(x.filasDespues),format(x.nuevas),format(x.modificadas),format(x.retiradas),format(x.iguales)])));
 }
 let busy=false,epoch=0,previewData=null;
 async function run(label,fn){
  if(busy||guardadoFuentesEnCurso||sesion?.rol!=='ADMINISTRADOR')return;
  busy=true;guardadoFuentesEnCurso=true;const id=++epoch;mostrarProgresoFuentes(true,label);
  try{await fn(()=>id===epoch&&sesion?.rol==='ADMINISTRADOR');}
  catch(e){toast(String(e?.message||e),false);}
  finally{guardadoFuentesEnCurso=false;busy=false;mostrarProgresoFuentes(false);render();actualizarBotonesPublicacionV9();}
 }
 function modal(title){el('d11ModalTitle').textContent=title;el('d11ModalBody').replaceChildren();if(!el('d11Modal').open)el('d11Modal').showModal();return el('d11ModalBody');}
 function close(){previewData=null;if(el('d11Modal')?.open)el('d11Modal').close();el('d11ModalBody')?.replaceChildren();}
 async function preview(){await run('Calculando borrador en segundo plano…',async alive=>{
  const data=await api().previsualizar();if(!alive())return;previewData=data;const b=modal('Previsualización local · NO PUBLICADA');
  b.append(node('p','Base: revisión '+data.base+' · '+format(data.guias.length)+' guías clasificadas. Los datos y filtros de esta ventana son locales; no contienen comentarios ni cierres sincronizados.'));
  const cols=[['PDV','pdv'],['<168 no devuelto','enColaLarga'],['<168 devuelto','enColaLargaDevuelto'],['Cola operativa no dev.','h360NoDevuelto'],['Cola operativa por dev.','h360PorDevolver'],['Cola crítica','h720NoDevuelto'],['Cola crítica por dev.','h720PorDevolver'],['Brecha en PDV crítica','mayor144EnPDV'],['Brecha tránsito crítica','mayor144NoLlegado'],['Total','total'],['Guías únicas','guiasUnicas']];
  b.append(table(cols.map(x=>x[0]),(data.resumen.filas||[]).map(r=>cols.map(([_,k])=>k==='pdv'?r[k]:format(r[k])))));
  const controls=node('div');controls.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0';
  const p=node('select');p.append(new Option('Todos los PDV',''));for(const code of [...new Set(data.guias.flatMap(x=>[x.pdv,...(x.casosResumen||[]).map(c=>c.pdv)]).filter(Boolean))].sort())p.append(new Option(code,code));
  const q=node('input');q.type='search';q.placeholder='Número de guía';const info=node('span');const prev=node('button','Anterior','secondary'),next=node('button','Siguiente','secondary'),exportBtn=node('button','Excel de detalle local','success');
  const results=node('div');let page=0,filtered=[];
  function filter(){filtered=data.guias.filter(x=>(!p.value||x.pdv===p.value||(x.casosResumen||[]).some(c=>c.pdv===p.value))&&(!q.value||String(x.guia).toUpperCase().includes(q.value.trim().toUpperCase())));page=0;draw();}
  const headers=['GUÍA','PDV','ENCARGADO','DESTINO','TIPO','EMPLEADO DE ENTREGA','ÚLTIMO ESTADO'];
  const row=x=>[x.guia,x.pdv,x.encargado,[x.dpto,x.prov,x.dsto].filter(Boolean).join(' / '),x.tipo,x.empleadoEntrega||x.empleadoEntregaExportacion||'',x.tipoEscaneoReciente||x.tipoEscaneoExportacion||''];
  function draw(){const size=100;info.textContent=format(filtered.length)+' guías · página '+(page+1)+' de '+Math.max(1,Math.ceil(filtered.length/size));prev.disabled=page===0;next.disabled=(page+1)*size>=filtered.length;exportBtn.disabled=!filtered.length;results.replaceChildren(table(headers,filtered.slice(page*size,(page+1)*size).map(row)));}
  p.onchange=filter;q.oninput=filter;prev.onclick=()=>{page--;draw();};next.onclick=()=>{page++;draw();};
  exportBtn.onclick=()=>{try{const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([headers,...filtered.map(row)]);XLSX.utils.book_append_sheet(wb,ws,'Borrador local');XLSX.writeFile(wb,'BORRADOR_LOCAL_NO_PUBLICADO.xlsx');}catch(e){toast(String(e?.message||e),false);}};
  controls.append(p,q,prev,next,info,exportBtn);b.append(controls,results);filter();
 });}
 async function publishSources(){const s=api().estado();if(!s.fuentes.length||!confirm('¿Publicar '+s.fuentes.length+' fuente(s) a Supabase? Solo se transferirán diferencias de registros, catálogo y fuentes. Los usuarios web recibirán la actualización real.'))return;
  await run('Verificando revisión y preparando publicación…',async()=>{const r=await api().publicarFuentes();if(r.sinCambios)toast('Sin cambios: no se transfirió ninguna fuente.',true);else {const k=r.conteos||{},msg='Publicación confirmada · '+format(k.registros_actualizados)+' registros escritos · '+format(k.registros_retirados)+' retirados · '+format(k.filas_fuente_reutilizadas||0)+' filas de fuente reutilizadas.';toast(r.advertencia||msg,!r.advertencia);}});cargarDatos();
 }
 async function discardSources(){const s=api().estado();if(!confirm(s.pendiente?'Comprueba primero en la web cuál fue la publicación vigente. ¿Descartar SOLO la copia local? No elimina datos publicados.':'¿Descartar las fuentes preparadas en esta computadora? No se modificará Supabase.'))return;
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
 window.GestionLocal11UI={render,preview,publishSources,discardSources,publishRevisions,history,close,limpiar(){epoch++;close();}};
 window.addEventListener('desktop11-cambio',render);document.addEventListener('DOMContentLoaded',render);
})();
