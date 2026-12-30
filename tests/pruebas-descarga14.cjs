const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('web/'+f,'utf8');
const c=vm.createContext({console,Date,DecompressionStream,TextDecoderStream,TextDecoder});
c.self=c;c.importScripts=(...a)=>a.forEach(f=>vm.runInContext(read(f),c));c.importScripts('dpdv-worker.js');
const j=c.build(),M=c.DPDV14;
for(const id of ['A','B','C','D'])j.base(id,{pdv:'LIM-01.pdv',sign:id==='D'?'Firmado':'No firmado'},0);
j.monitor('E',{},0);
j.monitor('A',{arrival:'2026-12-30 10:15:00',mpdv:'LIM-02.pdv'},0);
j.monitor('A',{arrival:'2026-12-28 10:15:00'},0);
j.monitor('B',{},0);j.monitor('D',{arrival:'2026-12-30 10:15:00'},0);
const {rows,stats}=j.finish(),[a,b,d,e]=rows;
assert.equal(rows.length,4);assert.equal(stats.extra,1);assert.equal(stats.repeated,1);
assert.equal(a.at,Date.parse('2026-12-30T15:15:00Z'));assert.ok(a.mismatch);
assert.equal(b.match,'Sin hora de llegada');assert.equal(d.match,'Sin coincidencia');
assert.equal(M.calc(b,a.at).pay,null);assert.equal(M.calc(e,a.at).pay,null);
assert.equal(M.calc({...a,returned:true},a.at).pay,null);
[24,48,72,96,120,144,168,169].forEach((h,i)=>{
 const r=M.calc(a,a.at+h*3600000);assert.equal(r.band,i);assert.equal(r.pay,[100,100,90,80,70,60,50,0][i])
});
assert.equal(M.calc(a,a.at-1).pay,null);
const out=M.workbook(rows.map(g=>M.calc(g,a.at)),a.at);
assert.equal(c.XLSX.read(out,{type:'array'}).Sheets['Guías'].A5.v,'D');
const html=read('gestion-v2.html');
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('module'))new vm.Script(m[2]);
for(const [,v] of read('dpdv.js').matchAll(/\$\('([a-zA-Z]+)'\)/g))assert.ok(html.includes('id="dp'+v+'"')||v==='pdv',v);
console.log('Descarga PDV 1.4 · cruce, duplicados, hora de Perú, rangos, exclusiones y Excel OK');
(async()=>{
 const calls=[],ctx={window:{V16DescargaPdvApi:{ejecutar:async(method,p)=>calls.push([method,p])}},crypto:require('node:crypto'),guardadoFuentesEnCurso:false,calculoGestionEnCursoV1836:false,sesion:{rol:'ADMINISTRADOR'},descargaPdvPublicacionPendiente:null,invalidarLecturaDescargaPdv(){},leerMinDiasDescargaPdv:()=>null,normalizarGuiaDescarga:g=>g,cargarDescargaPdvBD(){}};
 vm.runInNewContext(html.slice(html.indexOf('let dpLocal14=null;'),html.indexOf('async function cargarDescargaPdvBD(){')),ctx);
 ctx.window.dpLocalDates(rows);assert.equal(calls.length,0);
 await ctx.window.dpPublishDates(Array(601).fill({guia:'TEST'}),()=>{},()=>{});
 assert.deepEqual(calls.map(([m,v])=>[m,v.filas?.length??v.esperado]),[['bloque',300],['bloque',300],['bloque',1],['publicar',601]]);
 assert.equal(ctx.guardadoFuentesEnCurso,false);
 console.log('Fechas locales sin envío y publicación simulada en tres bloques OK');
})().catch(e=>{console.error(e);process.exitCode=1});
