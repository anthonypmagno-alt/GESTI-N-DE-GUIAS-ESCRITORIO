importScripts('desktop-source-worker.js','clasificacion-desktop-worker.js','desktop-analysis12.js','desktop-batches.js');
// Procesar, comparar y agrupar sin devolver matrices intermedias al WebView.
batchWorker15((job,t,progress)=>{
 const tables={},result={};
 let records=t.records||[],catalog=job.catalog;
 if(!job.recalc){
  const sources={},baseSources={},edits={};
  for(const [k,rows] of Object.entries(t))if(k.startsWith('s:'))sources[k.slice(2)]=rows;
  for(const [k,meta] of Object.entries(job.edits)){
   baseSources[k]=t['b:'+k]||[];edits[k]={rows:sources[k],meta}
  }
  progress('Consolidando guías en la PC',1,4);
  const p=localSource({action:'process',sources});
  tables.records=records=p.records;result.catalog=catalog=p.catalog;tables.firmas=p.firmadas43;
  progress('Comparando guías y catálogo',2,4);
  const plan=result.plan=GestionDelta.plan({records,baseRecords:t.baseRecords||[],catalogo:catalog,baseCatalog:job.baseCatalog,baseSources,edits});
  const indices=new Map(records.map((r,i)=>[r,i]));
  tables.ops=plan.records.ops.map(o=>o.op==='upsert'?{op:o.op,guia:o.guia,index:indices.get(o.doc)}:o);
  delete plan.records.ops;
  for(const [k,x] of Object.entries(plan.sources)){
   let pos=0;
   tables['p:'+k]=x.parts.map(part=>{
    if('v' in part)return {index:pos++};
    pos+=part.n;return part;
   });
   if(pos!==x.total)throw Error('No coincide el total de filas de '+k);
   delete x.parts;
  }
 }
 progress('Clasificando brechas y cola larga',3,4);
 Ut={perfil:job.real,catalogo:catalog};perfilLocal=job.profile;
 ha=fo();ha.setSources({'PDV LISTA':[['NOMBRE SIMPLE','NOMBRE.SIMPLE2','Área 区域1','Región','ENCARGADO'],...catalog.map(x=>[x.pdv,'',x.area,x.region,x.encargado])],
 'DESPACHOS AYER':[['NOMBRE SIMPLE','DESPACHOS AYER'],...catalog.map(x=>[x.pdv,x.despachos])]});
 result.at=Date.now();
 const memo={meta:new Map(),permitidos:new WeakMap()},entries=[];
 // Una guía consolidada produce todos sus casos dentro de la misma tanda.
 for(let i=0;i<records.length;i+=500){
  const c=uo(records.slice(i,i+500),result.at,perfilLocal,memo);
  for(const item of GestionLocalAnalysis12.create(c.guias).entries)entries.push(item);
 }
 tables.entries=entries;
 progress('Preparando resumen local',4,4);
 return {result,tables};
});
