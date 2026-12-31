'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','web',name),'utf8');
const fixed=Date.parse('2026-12-31T14:00:00Z');
class FixedClock extends Date{static now(){return fixed}}
function sandbox(){
 const c=vm.createContext({console,Date:FixedClock,URL,ArrayBuffer,Uint8Array,TextEncoder,TextDecoder,TextDecoderStream,CompressionStream,DecompressionStream,ReadableStream,atob,btoa,performance,setInterval,setTimeout,clearInterval,clearTimeout,structuredClone});
 c.window=c.self=c;
 c.importScripts=(...a)=>a.forEach(f=>vm.runInContext(read(f),c,{filename:f}));
 return c;
}
const plain=x=>JSON.parse(JSON.stringify(x));
class LocalWorker {
 constructor(url){
  this.c=sandbox();this.c.postMessage=m=>{const data=structuredClone(m);setImmediate(()=>{if(this.c)this.onmessage({data})})};
  this.c.importScripts(url.pathname.split('/').pop());
 }
 terminate(){this.c=null}
 postMessage(data){const copy=structuredClone(data);setImmediate(()=>{if(this.c)this.c.onmessage({data:copy})})}
}
async function main(){
 const c=sandbox(),phases=[];
 Object.assign(c,{Worker:LocalWorker,CustomEvent:class{constructor(name,{detail}){this.detail=detail}},dispatchEvent:e=>phases.push(e.detail.etapa),location:{href:'https://localhost/gestion-v2.html'}});
 c.importScripts('desktop-pack.js','desktop-workers.js','desktop-delta.js');
 const w=c.GestionDesktopWorkers,D=c.GestionDelta;
 const k='EXPORTACION GUIAS';
 const cat=[['NOMBRE SIMPLE','NOMBRE.SIMPLE2','Área 区域1','Región','ENCARGADO'],['JUN-01','','JUNÍN','R4','TEST']];
 const exp=[['Número de guía','Punto de entrega','Empleado de entrega','Municipio de destino','Tiempo de entrada','Punto de escaneo más reciente','Estatus de firma','Identificación de transferencia y devolución','Tiempo del escaneo más reciente','Tipo de escaneo más reciente']];
 for(let i=0;i<1601;i++)exp.push(['G'+i,'JUN-01','TEST','Junín · 秘鲁','2026-12-20 10:30:00','JUN-01',i%8?'PENDIENTE':'FIRMADO','NO DEVUELTO','2026-12-29 12:00:00','En ruta']);
 const track=[['Número de Guía','Último punto de operación','Tipo de operación más reciente','Duración del tiempo de espera','Último tiempo de funcionamiento','Punto de entrega'],['G1','JUN-01','En ruta','60','2026-12-28 12:00:00','JUN-01'],['G2','XXX','En ruta','60','2026-12-28 12:00:00','JUN-01']];
 const sources={'PDV LISTA':cat};
 const stage=(tipo,filas,base=[],props={})=>w.fuentes({action:'stage',sources,base,tipo,entrada:{filas,...props}});
 const cancel=stage(k,exp);w.cancelarTodo();await assert.rejects(cancel,/cancelada/);
 const regs=await w.fuentes({action:'regions',tipo:'TRACK BREAK',entrada:{filas:track},sources});
 assert.equal(regs.length,2);assert.equal(regs[0].region,'R4');
 const missing=await stage('TRACK BREAK',track,[],{regiones:['SIN REGIÓN']});
 assert.equal(missing.filas[1][0],'G2');assert.equal(missing.filas.length,2);
 const res=await stage(k,exp);sources[k]=res.filas;
 assert.equal(res.meta.filas,1601);assert.equal(res.filas[0][3],'Colonia de destino');
 assert((await stage(k,exp,res.filas)).cambio.sinCambios);
 const extra=await stage(k,[exp[0],exp[1]],res.filas,{modo:'COMPLEMENTAR'});
 assert(extra.complemento.sinCambios);assert(!extra.complemento.filas);
 sources['TRACK BREAK']=track;
 const st={schema:1,base:4,baseSources:{...sources,[k]:res.filas.slice(0,301)},edits:{[k]:{meta:res.meta,rows:res.filas}},baseRecords:[],baseCatalog:[],history:[],pending:null};
 const profile={rol:'ADMINISTRADOR',usuario:'TEST',pdvs:[],areas:[],regiones:[]};
 const params={sources,st,real:profile,profile};
 const state=await w.calcular15(params);
 const ref=sandbox();ref.importScripts('desktop-source-worker.js','desktop-analysis12.js');
 const expected=ref.localSource({action:'process',sources});
 assert.deepEqual(plain(state.processed),plain(expected));
 const plan=D.plan({baseRecords:[],records:expected.records,baseCatalog:[],catalogo:expected.catalog,baseSources:st.baseSources,edits:st.edits});
 for(const key of ['records','catalog','sources'])assert.deepEqual(plain(state.plan[key]),plain(plan[key]));
 const cl=sandbox();cl.postMessage=m=>cl.output=m;cl.importScripts('clasificacion-desktop-worker.js');
 cl.onmessage({data:{registros:expected.records.map((x,i)=>({...x,fila:i+2})),ahora:fixed,perfil:profile,perfilReal:profile,catalogo:expected.catalog}});
 assert(cl.output.ok);
 const rows=cl.output.result.guias.map(x=>({...expected.records[x.fila-2],...x}));
 assert.deepEqual(plain(state.model.entries),plain(ref.GestionLocalAnalysis12.create(rows).entries));
 assert.deepEqual(plain((await w.calcular15({...params,prior:state.processed})).model),plain(state.model));
 assert(phases.includes('Preparando resumen local'));
 assert.equal(state.plan.sources[k].reused,301);
 const large={...st,baseRecords:expected.records};
 const codec=c.GestionPack15,text=await codec.encode(large);
 assert.equal(JSON.parse(text).schema,2);assert(text.length<JSON.stringify(large).length);
 assert.deepEqual(plain(await codec.decode(JSON.parse(text))),plain(large));
 assert.deepEqual(await codec.decode(st),st);
 const damaged=JSON.parse(text);damaged.baseRecords.count++;
 await assert.rejects(codec.decode(damaged),/incompleta/);
 const queue={...large,pending:{payload:{base:4,request:'prueba'}}};
 assert.deepEqual(plain(await codec.decode(JSON.parse(await codec.encode(queue)))),plain(queue));
 console.log('V1.5 · cancelación, regiones, 1.601 guías por bloques, análisis y plan equivalentes. Guardado comprimido, reapertura y detección de copia incompleta OK.');
}
main().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exitCode=1});
