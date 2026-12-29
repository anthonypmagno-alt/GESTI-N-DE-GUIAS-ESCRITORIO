importScripts('process-worker.js','desktop-delta.js','desktop-source-utils.js');
function localSource({action,entrada:t,sources:Ua,tipo,base}){
 self.gestionV2=true;self.firmadas43=[];
 if(action==='regions')return Ke(Ua).regions(tipo,t.filas);
 if(action==='process'){const engine=Ke(Ua);return {records:engine.process(),catalog:engine.catalog(),firmadas43:[...new Set(self.firmadas43)]};}
 if(action!=='stage')throw Error('Acción de fuentes desconocida.');
 let filas=tipo==='EXPORTACION GUIAS'?normalizarMunicipioExportacionV1834(t.filas):t.filas;
 const engine=Ke(Ua);let meta=engine.validate(tipo,filas),complemento=null;
 if(t.modo==='COMPLEMENTAR'){
   if(tipo!=='EXPORTACION GUIAS')throw new Error('Complemento solo para Exportación.');
   complemento=v16FusionExportacionIncremental(Ua[tipo],filas,t.actualizarMasReciente===true);
   if(complemento.sinCambios)return {ok:true,complemento,sinCambios:true};
   filas=complemento.filas;meta=engine.validate(tipo,filas);
 }else if(t.regiones){filas=engine.filterRegions(tipo,filas,t.regiones);meta=engine.validate(tipo,filas);}
 if(tipo==='EXPORTACION GUIAS'&&!filas[0].some(x=>String(x).trim().toUpperCase()==='ESTATUS DE FIRMA'))throw Error('Falta Estatus de firma en Exportación de guías.');
 const cambio=GestionDelta.delta(base,filas);

 return {filas,meta,complemento,cambio};
}
self.onmessage=({data})=>{try{self.postMessage({ok:true,result:localSource(data)})}catch(e){self.postMessage({ok:false,error:e.message})}};
