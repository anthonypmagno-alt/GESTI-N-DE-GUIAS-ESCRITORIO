const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), {performance}=require('node:perf_hooks');
const root=path.join(__dirname,'../web');
const read=n=>fs.readFileSync(path.join(root,n),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
const plain=x=>JSON.parse(JSON.stringify(x));
const now=Date.parse('2026-12-23T20:00:00Z'),date=h=>new Date(now-h*3600000).toISOString();
const catalog=Array.from({length:60},(_,i)=>({pdv:'PDV-'+String(i).padStart(2,'0'),area:'AREA-'+i%5,region:'R'+i%2,encargado:'ENC-'+i%10,despachos:i}));
const registros=Array.from({length:14000},(_,i)=>{
 const p=catalog[i%60],point=i%77===0?'UNKNOWN':i%33===0?'JUNIN.CEDIS':i%37===0?'CALLAO.SC':p.pdv;
 return {fila:i+2,guia:'JPE'+String(i).padStart(12,'0'),...p,ultimoPuntoEscaneoExportacion:point,tiempoEntradaExportacion:date(i%750),fechaTrackBreakV2:date(i%190),
 casosResumen:[{pdv:point,categoria:'h360NoDevuelto'},...(i<2000?[{pdv:p.pdv,categoria:'brecha48a120'}]:[])],colaV2:[{pdv:point,fuente:'EXPORTACION GUIAS',fechaEntradaCola:date(i%750),devolucion:i%2?'NO':'POR'}],estado:'PENDIENTE',comentario:''};
});
function worker(file){
 const context=vm.createContext({console,Date,Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,structuredClone});
 vm.runInContext('self=globalThis',context);
 context.importScripts=n=>vm.runInContext(read(n),context);
 context.postMessage=m=>context.output=m;
 vm.runInContext(read(file),context,{filename:file});
 return context;
}
async function main(){
 const baseDir=process.env.BASE_V1836;
 const bridge=baseDir?fs.readFileSync(path.join(baseDir,'bridge.js'),'utf8'):read('bridge.js');
 const html=baseDir?fs.readFileSync(path.join(baseDir,'gestion-v2.html'),'utf8'):read('gestion-v2.html');
 for(const rol of ['ADMINISTRADOR','ENCARGADO','PDV']){
  const perfil={rol,usuario:rol==='PDV'?'PDV-01':'ENC-1',pdvs:['PDV-01'],areas:['AREA-1'],regiones:[]};
  const d={registros:structuredClone(registros),catalogo:catalog,perfil,perfilReal:perfil,ahora:now};
  const w=worker('clasificacion-desktop-worker.js');
  const start=performance.now();w.onmessage({data:d});
  assert.equal(w.output.ok,true,w.output.error);const workerMs=Math.round(performance.now()-start);
  const c=vm.createContext({window:{V16_GESTION_V2:true},Ut:{perfil,catalogo:catalog},Kl:()=>perfil,registros,ahora:now,perfil});
  vm.runInContext(cut(bridge,'function regionJuninImportacionV2(','function _p('),c);
  vm.runInContext(cut(bridge,'function esRutaJuninCallaoV2(','window.XLSX=Hl;'),c);
  vm.runInContext(cut(bridge,'function yp(','function Ep('),c);
  vm.runInContext('ha=fo();ha.setSources({"PDV LISTA":[["NOMBRE SIMPLE","NOMBRE.SIMPLE2","Área 区域1","Región","ENCARGADO"],...Ut.catalogo.map(x=>[x.pdv,"",x.area,x.region,x.encargado])],"DESPACHOS AYER":[["NOMBRE SIMPLE","DESPACHOS AYER"],...Ut.catalogo.map(x=>[x.pdv,x.despachos])]});expected=uo(registros,ahora,perfil);expected.guias=expected.guias.map(x=>({fila:x.fila,colaV2:x.colaV2,casosResumen:x.casosResumen,tipo:x.tipo,v2HorasEntrada:x.v2HorasEntrada,v2HorasBrecha:x.v2HorasBrecha}));',c);
  assert.deepEqual(plain(w.output.result),plain(c.expected),rol);
  console.log(rol+': clasificación de 14,000 guías con 2,000 casos de Tracking, idéntica a V18.45 ('+w.output.result.guias.length+' visibles; '+workerMs+' ms en el entorno de prueba).');
 }
 const excel=worker('excel-desktop-worker.js'), X=excel.XLSX;
 const web=vm.createContext({XLSX:X,Uint8Array,ArrayBuffer,console});
 vm.runInContext(cut(html,baseDir?'async function leerFilasArchivoExcel(':'async function leerFilasArchivoExcelWeb(','function procesarFilasExcel('),web);
 vm.runInContext(cut(html,'function buscarColumnaExcel(','function textoExcel('),web);
 const parser=baseDir?web.leerFilasArchivoExcel:web.leerFilasArchivoExcelWeb;
 assert.equal(typeof parser,'function');
 function libro(filas,extra=false){
   const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(filas),'Detalle');
   if(extra)X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(filas),'Duplicada');
   return X.write(wb,{type:'array',bookType:'xlsx'});
 }
 async function check(bytes,tipo,visible=false){
   const expected=await parser({arrayBuffer:async()=>bytes},visible,tipo);
   await excel.onmessage({data:{bytes,usarFormatoVisible:visible,tipo}});
   assert.equal(excel.output.ok,true,excel.output.error);
   assert.deepEqual(plain(excel.output.result),plain(expected),tipo);
   return expected.length-1;
 }
 const filas=[['Número de Guía','Punto de entrega','Municipio de Destino','Tiempo de entrada','Empleado de entrega'],...registros.map((r,i)=>[r.guia,r.pdv,'Huancayo',46000+i/10000,'EMP'])];
 console.log('Excel: '+await check(libro(filas),'EXPORTACION GUIAS')+' filas iguales al lector web.');
 console.log('Tracking: '+await check(libro(filas.slice(0,2001)),'TRACK BREAK')+' filas iguales al lector web.');
 assert.equal(await check(libro([['NOMBRE SIMPLE','NOMBRE.SIMPLE2'],['JUN-04','JUN-04']]),'PDV LISTA'),1);
 assert.equal(await check(libro([['Número de Guía','Punto de entrega'],['00001','JUN-04.pdv'],['00001','JUN-04.pdv'],['00002','JUN-04.pdv']]),'DESPACHOS AYER',true),1);
 await excel.onmessage({data:{bytes:libro(filas.slice(0,3),true),tipo:'TRACK BREAK'}});
 assert.equal(excel.output.ok,false);assert.match(excel.output.error,/varias hojas/);
 console.log('Catálogo, despachos sin duplicación, formato visible y detección de hojas ambiguas: OK.');
 if(process.env.PRUEBA_EXCEL){const buf=fs.readFileSync(process.env.PRUEBA_EXCEL); const bytes=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);console.log('Excel real suministrado: '+await check(bytes,'EXPORTACION GUIAS')+' filas iguales al lector web (datos no incluidos).');}
 console.log('Pruebas JS completadas.');
}
main().catch(e=>{console.error(e);process.exit(1)});
