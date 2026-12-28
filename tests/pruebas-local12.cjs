const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'../web',n),'utf8');
function worker(file){
 const c=vm.createContext({console,Date,structuredClone});vm.runInContext('self=globalThis',c);
 c.importScripts=(...files)=>files.forEach(n=>vm.runInContext(read(n),c,{filename:n}));
 c.postMessage=m=>c.output=m;c.importScripts(file);return c;
}
const w=worker('desktop-source-worker.js'),old=worker('process-worker.js');
const run=data=>{w.onmessage({data});assert(w.output.ok,w.output.error);return w.output.result};
const now=Date.parse('2026-12-23T20:00:00Z'),date=h=>new Date(now-3600000*h).toISOString();
const cat=[['NOMBRE SIMPLE','NOMBRE.SIMPLE2','Área 区域1','Región','ENCARGADO'],...Array.from({length:50},(_,i)=>['PDV-'+i,'','AREA-'+i%5,'R'+i%2,'ENC-'+i%10])];
const exp=[['Número de guía','Punto de entrega','Empleado de entrega','Municipio de Destino','Tiempo de entrada','Punto de escaneo más reciente','Estatus de firma','Identificación de transferencia y devolución','Tiempo del escaneo más reciente','Tipo de escaneo más reciente']];
const track=[['Número de Guía','Último punto de operación','Tipo de operación más reciente','Duración del tiempo de espera','Último tiempo de funcionamiento','Punto de entrega']];
for(let i=0;i<14000;i++){
 const g='JPE'+String(i).padStart(12,'0'),p='PDV-'+i%50;
 exp.push([g,p,'E'+i%7,'Huancayo',date(i%750),i%77===0?'JUNIN.CEDIS':p,i%5===0?'FIRMADO':'PENDIENTE',i%4===0?'POR DEVOLVER':'NO DEVUELTO',date(i%190),'En ruta']);
 if(i<2000)track.push([g,p,'En ruta',i%190,date(i%190),p]);
}
const sources={'PDV LISTA':cat,'TRACK BREAK':track};
const stage=run({action:'stage',tipo:'EXPORTACION GUIAS',entrada:{filas:exp},sources,base:[]});
assert.equal(stage.filas[0][3],'Colonia de destino');assert.equal(stage.meta.filas,14000);
sources['EXPORTACION GUIAS']=stage.filas;
const region=run({action:'regions',tipo:'TRACK BREAK',entrada:{filas:track},sources});assert.equal(region.length,2000);
const extra=run({action:'stage',tipo:'EXPORTACION GUIAS',entrada:{filas:[exp[0],['JPEEXTRA',...exp[1].slice(1)]],modo:'COMPLEMENTAR'},base:stage.filas,sources});assert.equal(extra.filas.length,14002);
old.onmessage({data:{sources}});assert(!old.output.error,old.output.error);
const result=run({action:'process',sources});assert.equal(result.records.length,old.output.records.length);assert(result.records.length>10000);
assert(JSON.stringify(result)===JSON.stringify(old.output),'Documentos o catálogo diferentes del motor anterior.');
console.log('14.000 filas de Exportación + 2.000 de Tracking. '+result.records.length+' registros consolidados idénticos al motor anterior. Regiones y complemento: OK.');
const clas=worker('clasificacion-desktop-worker.js'),perfil={rol:'ADMINISTRADOR',usuario:'TEST'};
const registros=result.records.map((x,i)=>({...x,fila:i+2}));
clas.onmessage({data:{registros,perfil,perfilReal:perfil,ahora:now,catalogo:result.catalog}});assert(clas.output.ok,clas.output.error);
const analysis=worker('desktop-analysis12.js').GestionLocalAnalysis12;
const model=analysis.create(clas.output.result.guias.map(x=>({...registros[x.fila-2],...x})));
const all=analysis.select(model.entries),only=analysis.select(model.entries,{category:'pdv'}),inf=analysis.select(model.entries,{category:'info'});
assert(only.rows.length&&only.rows.every(r=>r.cats.every(k=>/^brecha48a120$|^brecha96a120$|EnPDV$/.test(k))));
assert(inf.rows.length&&inf.summary.every(x=>x.total===0));
assert.equal(all.rows.length,new Set(all.rows.map(x=>x.guia+'|'+x.pdv)).size);
assert(all.rows.some(x=>x.pdv==='JUNIN.CEDIS'));
assert.equal(analysis.create([{fr:'TRUE-TRUE',guia:'A',casosResumen:[{pdv:'PDV',categoria:'brecha48a120'}]}]).entries.length,0);
console.log('Análisis local, brecha en el PDV, JUNIN.CEDIS, informativos separados y agrupación sin duplicados: OK.');
