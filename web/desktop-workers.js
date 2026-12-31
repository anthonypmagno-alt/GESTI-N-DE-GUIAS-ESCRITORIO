// Los workers son de un solo uso. Cancelar una importación nunca interrumpe un envío.
(() => {
 const active=new Set();
 function ejecutar(nombre,payload,transfer=[],vigente=()=>true,batch=null){
  return new Promise((resolve,reject)=>{
   let w,monitor,timeout,ended=false;
   const unavailable=message=>Object.assign(Error(message),{workerNoDisponible:true});
   const done=(err,result)=>{
    if(ended)return;
    ended=true;clearInterval(monitor);clearTimeout(timeout);w?.terminate();active.delete(cancel);
    if(err)reject(err);else resolve(result);
   };
   const cancel=()=>done(batch?Error('Operación local cancelada.'):null,null);
   const reset=()=>{clearTimeout(timeout);timeout=setTimeout(()=>done(Error('El procesador local no respondió en cinco minutos. Puedes volver a intentarlo.')),300000)};
   const output=Object.create(null);
   function* parts(){
    for(const [chunk,rows] of Object.entries(batch?.input||{})){
     for(let i=0;i<rows.length;i+=512)yield {chunk,rows:rows.slice(i,i+512)};
    }
    yield {job:payload}
   }
   const sender=parts();
   const post=()=>{
    if(!vigente())return cancel();
    if(batch)w.postMessage(sender.next().value);
    else w.postMessage(payload,transfer);
   };
   try{w=new Worker(new URL(nombre,location.href))}catch(e){done(unavailable('No se pudo iniciar el procesador local.'));return}
   active.add(cancel);
   w.onmessage=({data:d})=>{
    if(ended)return;
    try{
     if(!vigente())return cancel();
     if(d?.progress){reset();batch?.progress?.(d.progress);return}
     if(d?.ready){post();return}
     if(d?.chunk){(output[d.chunk]??=[]).push(...d.rows);w.postMessage({next:true});return}
     if(!d?.ok)return done(Error(d?.error||'No se recibió resultado local.'));
     done(null,batch?{result:d.result,tables:output}:d.result);
    }catch(e){done(e)}
   };
   w.onerror=e=>done(unavailable('Error en el procesador de '+nombre+'. '+(e.message||'Verifica la instalación.')));
   w.onmessageerror=()=>done(unavailable('No se pudo transferir el resultado local.'));
   monitor=setInterval(()=>{if(!vigente())cancel()},120);
   reset();
   try{post()}catch(e){done(unavailable('No se pudo transferir el trabajo al procesador local.'))}
  })
 }
 const progress=detail=>window.dispatchEvent(new CustomEvent('desktop15-progress',{detail}));
 const batches=(name,job,input={},current)=>ejecutar(name,job,[],current,{input,progress});
 window.GestionDesktopWorkers={
  fuentes:async({action,tipo,entrada={},base,sources},current)=>{
   if(action==='process')return ejecutar('./desktop-source-worker.js',{action,sources},[],current);
   const {filas,...opts}=entrada;
   const {result,tables}=await batches('./desktop-stage15-worker.js',{action,tipo,opts},{
    rows:filas,base:base||[],pdv:sources['PDV LISTA']||[],
    extra:opts.modo==='COMPLEMENTAR'&&sources[tipo]!==base?sources[tipo]||[]:[]
   },current);
   if(action==='regions')return tables.regions||[];
   return {...result,filas:tables.rows}
  },
  leerFuente:async(files,tipo)=>{
   const {tables,result}=await batches('./desktop-read15-worker.js',{files,tipo});
   return {...result,filas:tables.rows}
  },
  async calcular15({sources,st,profile,real,prior},current){
   const inputs={},edits={};
   if(prior)inputs.records=prior.records;
   else{
    inputs.baseRecords=st.baseRecords;
    for(const [k,v] of Object.entries(sources))inputs['s:'+k]=v||[];
    for(const [k,v] of Object.entries(st.edits)){
     edits[k]=v.meta;inputs['b:'+k]=st.baseSources[k]||[];
    }
   }
   const {result,tables}=await batches('./desktop-compute15-worker.js',{
    profile,real,recalc:!!prior,catalog:prior?.catalog,edits,baseCatalog:st.baseCatalog
   },inputs,current);
   const model={entries:tables.entries||[]};
   if(prior)return {model,at:result.at};
   const {plan,catalog,at}=result,records=tables.records||[];
   plan.records.ops=tables.ops||[];
   for(const op of plan.records.ops)if(op.op==='upsert'){op.doc=records[op.index];delete op.index}
   for(const [k,s] of Object.entries(plan.sources)){
    s.parts=tables['p:'+k]||[];
    for(const part of s.parts)if('index' in part){part.v=sources[k][part.index];delete part.index}
   }
   // Reusar las filas originales. El comparador normaliza las dos revisiones.
   plan.cache13={records,catalog};
   return {processed:{records,catalog,firmadas43:tables.firmas||[]},plan,model,at}
  },
  plan:(datos,vigente)=>ejecutar('./desktop-plan-worker.js',datos,[],vigente),
  clasificar:(datos,vigente)=>ejecutar('./clasificacion-desktop-worker.js',datos,[],vigente),
  async leerExcel(file,usarFormatoVisible,tipo){
   const bytes=await file.arrayBuffer();
   const rows=await ejecutar('./excel-desktop-worker.js',{bytes,usarFormatoVisible,tipo},[bytes]);
   if(!rows)throw Error('Lectura cancelada.');
   return rows;
  },
  excelLocal:async(header,summary,rows)=>ejecutar('./desktop-excel15-worker.js',{header,summary,rows}),
  cancelarTodo(){for(const cancel of [...active])cancel()}
 };
})();
