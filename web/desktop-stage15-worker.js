importScripts('desktop-source-worker.js','desktop-batches.js');
batchWorker15(({action,tipo,opts},t,progress)=>{
 const base=t.base||[],sources={'PDV LISTA':t.pdv||[]};
 if(opts.modo==='COMPLEMENTAR')sources[tipo]=t.extra||base;
 progress(action==='regions'?'Identificando regiones de Track Break':'Validando y comparando '+tipo);
 const r=localSource({action,tipo,entrada:{...opts,filas:t.rows},sources,base});
 if(action==='regions')return {result:{},tables:{regions:r}};
 const {filas,complemento,...result}=r;
 if(complemento){const {filas:omit,...info}=complemento;result.complemento=info}
 return {result,tables:{rows:filas||[]}};
});
