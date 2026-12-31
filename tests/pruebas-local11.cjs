'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../web'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
const delta=require(path.join(root,'desktop-delta.js')),plain=x=>JSON.parse(JSON.stringify(x));
function sample(n){return [['Número de Guía','Estatus de firma','PDV'],...Array.from({length:n},(_,i)=>['JPE'+String(i).padStart(8,'0'),'En ruta','PDV-'+(i%60)])];}
async function main(){
 const a=sample(14000), b=structuredClone(a);
 assert(delta.igualdad(a,b));assert(delta.delta(a,b).sinCambios);
 for(let i=1;i<=800;i++)b[i][1]='Firmado';
 b.push(['JPE-NUEVA','En ruta','PDV-01']);b.splice(14000,1);
 const report=delta.delta(a,b);
 assert.deepEqual([report.nuevas,report.modificadas,report.retiradas,report.iguales],[1,800,1,13199]);
 assert(!delta.delta(a,[a[0],...a.slice(1).reverse()]).sinCambios,'orden distinto no se omite');
 assert(!delta.delta(a,[['Guía','Estado','PDV'],...a.slice(1)]).sinCambios);
 const recipe=delta.recipe(a,b);
 const reconstructed=recipe.parts.flatMap(x=>'v'in x?[x.v]:a.slice(x.r,x.r+x.n));
 assert.deepEqual(reconstructed,b);assert.equal(recipe.literal,801);assert.equal(recipe.reused,13200);assert(recipe.parts.length<900);
 const recs=a.slice(1).map(r=>({guia:r[0],pdv:r[2],casosResumen:[],tipo:r[1],comentario:'',estado:'PENDIENTE'}));
 const recsNew=b.slice(1).map(r=>({guia:r[0],pdv:r[2],casosResumen:[],tipo:r[1],comentario:'',estado:'PENDIENTE'}));
 const p=delta.plan({baseRecords:recs.map(delta.record),records:recsNew,baseCatalog:[],catalogo:[],baseSources:{EXP:a},edits:{EXP:{rows:b,meta:{}}}});
 assert.equal(p.records.ops.length,802);assert.equal(p.records.iguales,13199);
 const map=new Map(recs.map(x=>[x.guia,delta.record(x)]));for(const x of p.records.ops){if(x.op==='delete')map.delete(x.guia);else map.set(x.guia,delta.record(x.doc));}assert.deepEqual([...map.entries()].sort(),recsNew.map(x=>[x.guia,delta.record(x)]).sort());
 const full=JSON.stringify({records:recsNew,source:b}).length,small=JSON.stringify({records:p.records.ops,source:p.sources.EXP.parts}).length;assert(small<full/4);
 console.log('Plan sintético de 14.000: '+p.records.ops.length+' operaciones, '+recipe.literal+' filas literales, '+recipe.reused+' filas reutilizadas; bytes JSON '+full+' → '+small+'.');
 // Mock the native encrypted persistence contract. Native DPAPI round-trip is covered by cargo test on Windows.
 const disk=new Map(), calls=[];
 const context=vm.createContext({window:{__TAURI__:{core:{async invoke(name,args){
   const key=args.owner+'|'+args.section,saved=disk.get(key)||{version:0,payload:null};calls.push({name,key});
   if(name==='workspace_leer')return {...saved};
   if(name==='workspace_guardar'){if(saved.version!==args.expected)throw Error('conflicto versión');const v=saved.version+1;disk.set(key,{version:v,payload:args.payload});return v;}
   throw Error('unexpected');
 }}}},console});
 vm.runInContext(read('desktop-store.js'),context);
 const store=context.window.GestionDesktopStore;
 const owner='11111111-1111-1111-1111-111111111111',other='22222222-2222-2222-2222-222222222222';
 await store.abrir(owner);await store.leer('fuentes');
 await store.cambiar('fuentes',s=>({...s,base:10,baseSources:{'EXPORTACION GUIAS':a},edits:{}}));
 await store.cambiar('revisiones',s=>({...s,queue:{A:{guia:'A'}}}));
 store.cerrar();await store.abrir(other);assert(!store.actual('revisiones').queue.A);assert.equal((await store.leer('fuentes')).base,null);
 store.cerrar();await store.abrir(owner);assert(store.actual('revisiones').queue.A);assert.equal((await store.leer('fuentes')).base,10);
 const key=owner+'|fuentes';disk.set(key,{...disk.get(key),version:99});
 await assert.rejects(store.cambiar('fuentes',s=>({...s,base:11})),/conflicto/);assert.equal(store.actual('fuentes').base,10);
 console.log('Contrato local simulado: persistencia, cuenta separada y conflicto de escritura.');
 // Run actual integration code inside a VM. No live credentials or RPC writes.
 const gsrc=read('bridge.js');const start=gsrc.indexOf('// Desktop 1.1: pending operational inputs'),end=gsrc.indexOf('var Mc={',start);
 assert(start>=0&&end>start);
 const st={fuentes:{schema:1,base:null,baseSources:null,edits:{},history:[],pending:null},revisiones:{schema:1,queue:{}}};
 let revision=5,writeCalls=0,readCalls=0,blocks=[],published=null,currentRows=[{guia:'A',pdv:'PDV-1',fila:2,gestionRevision:0,comentario:'Inicial',cerro:'NO',comentarioVisiblePDV:false}];
 let failWrite=false,processCalls=0,planCalls=0,snapshotCalls=0,localWrites=0;
 const ctx=vm.createContext({console,Date,Map,Set,JSON,structuredClone,crypto:{randomUUID:()=> '11111111-2222-3333-4444-555555555555'},CustomEvent:function(){},window:{GestionDelta:delta,GestionDesktopWorkers:{plan:async x=>{planCalls++;return {...delta.plan(x),cache13:{records:[],catalog:[]}}},fuentes:async x=>{
 if(x.action==='process'){processCalls++;return {records:[],catalog:[],firmadas43:['TEST-FIRMADA']}}
 return {filas:x.entrada.filas,meta:{filas:x.entrada.filas.length-1},cambio:delta.delta(x.base,x.entrada.filas)}
}},GestionDesktopStore:{actual:s=>st[s],leer:async s=>st[s],cambiar:async(s,fn)=>{localWrites++;return st[s]=fn(st[s])},abrir:async()=>{},cerrar(){}},dispatchEvent(){}},
  ha:{norm:x=>x.toUpperCase(),pdvKey:x=>x},uo:rows=>({guias:rows.map(x=>({...x,casosResumen:[{pdv:x.pdv,categoria:'h720NoDevuelto'}]}))}),a4:()=>null,
  Ut:{perfil:{rol:'ADMINISTRADOR',usuario:'TEST'},meta:{revision:5},fuentes:{'EXPORTACION GUIAS':{}},catalogo:[]},Ua:null,Xl:null,ti:new Map(),La:currentRows,Lc:null,Bc:['EXPORTACION GUIAS','PDV LISTA'],
  ra:async(method,payload)=>{readCalls++;if(method==='inicio')return {perfil:{rol:'ADMINISTRADOR',usuario:'TEST'},meta:{revision},fuentes:{'EXPORTACION GUIAS':{},'PDV LISTA':{}},catalogo:[]};if(method==='source')return a.slice(payload.offset,payload.offset+1000);throw Error('unexpected '+method);},
  Kl:()=>ctx.Ut.perfil,desktopClasificarV2:async()=>({guias:[],calculadoEn:Date.now()}),Ba:async()=>{}, normalizarMunicipioExportacionV1834:x=>x,fo:()=>({validate:(t,r)=>({filas:r.length-1}),filterRegions:(t,r)=>r}),
  Uc:()=>({}),Wl:()=>({revision}),v16ObtenerPublicacionPendiente:()=>null,v16GuardarPublicacionPendiente(){},v16QuitarPublicacionPendiente(){},
  v16AvisoCarga(){},s4:async()=>({records:[],catalog:[]}),ho:async(kind,rows,extra,base)=>{blocks.push({kind,rows,extra,base});return '00000000-0000-0000-0000-000000000001';},
  Zc:(g,p)=>g+'|'+p,i4:async()=>{ctx.La=currentRows;return {guias:currentRows};},
  po:{rpc:async(name,args)=>{
   if(name==='v16_desktop11_snapshot'){snapshotCalls++;return {data:{revision,rows:[]}};}
   if(name==='pdv_gestion_43'){assert.equal(args.accion,'preparar');assert.deepEqual(plain(args.datos.firmas),['TEST-FIRMADA']);return {data:{ok:true}}}
   if(name==='v16_desktop13_estado'||name==='v16_desktop11_estado')return {data:published?{publicada:true,revision:published,revision_actual:revision}:{publicada:false,revision_actual:revision}};
   if(name==='v16_desktop13_publicar'){writeCalls++;assert(st.fuentes.pending);assert.equal(args.p_payload.firmasPreparadas,true);assert.equal(args.p_payload.protocol,'desktop11');published=++revision;return {data:{ok:true,revision,conteos:{registros_actualizados:0}}};}
   if(name==='v16_desktop13_gestionar'){writeCalls++;if(failWrite)return {error:{message:'timeout simulado'}};const e=args.p_payload.gestion;for(const x of e.seleccion){const z=currentRows.find(r=>r.guia===x.guia);assert.equal(z.gestionRevision,x.revision);Object.assign(z,{comentario:e.texto,cerro:e.cierre,comentarioVisiblePDV:e.visible,gestionRevision:z.gestionRevision+1});}return {data:{ok:true}};}
   return {data:{clasificaciones:[]}};
 }},
  PcRemoto:async e=>{writeCalls++;if(failWrite)throw Error('timeout simulado');for(const x of e.seleccion){let z=currentRows.find(r=>r.guia===x.guia);Object.assign(z,{comentario:e.comentario,cerro:e.cierre,comentarioVisiblePDV:e.comentarioVisiblePDV,gestionRevision:z.gestionRevision+1});}}
 });
 vm.runInContext(gsrc.slice(start,end),ctx);
 const local=ctx.window.V16DesktopLocal;
 await assert.rejects(ctx.d11Stage({tipo:'EXPORTACION GUIAS',filas:a}),/Sincronizar/);
 assert.equal(readCalls,0);await local.sincronizar();assert.equal(snapshotCalls,1);assert(local.estado().sinGuardar);assert.equal(st.fuentes.base,null);assert.equal(localWrites,0);
 await local.guardar();assert.equal(localWrites,1);assert.equal(st.fuentes.base,5);
 const reads=readCalls;
 const list=await ctx.d11Stage({tipo:'PDV LISTA',filas:a,nombreArchivo:'pdv-identico.xlsx'});
 assert(list.sinCambios);
 const lastRead=local.estado().detalle['PDV LISTA'].checked.loadedAt;
 assert(lastRead);
 const no=await ctx.d11Stage({tipo:'EXPORTACION GUIAS',filas:a,nombreArchivo:'demo'});
 assert(no.sinCambios);assert(local.estado().detalle['EXPORTACION GUIAS'].checked.unchanged);assert.equal(writeCalls,0);assert.equal(Object.keys(st.fuentes.edits).length,0);
 const yes=await ctx.d11Stage({tipo:'EXPORTACION GUIAS',filas:b,nombreArchivo:'demo'});
 assert(!yes.sinCambios);assert.equal(local.estado().detalle['EXPORTACION GUIAS'].local.archivo,'demo');assert.equal(local.estado().detalle['EXPORTACION GUIAS'].saved,false);assert.equal(writeCalls,0);assert(!st.fuentes.edits['EXPORTACION GUIAS']);assert(local.estado().sinGuardar);
 await assert.rejects(local.publicarFuentes(),/Guardar local/);await assert.rejects(local.sincronizar(),/referencia/);
 const working=local.previsualizar();
 await assert.rejects(local.publicarFuentes(),/Espera/);await working;await local.previsualizar();await local.previsualizar(true);
 assert.equal(processCalls,1);assert.equal(planCalls,1);assert.equal(readCalls,reads);assert.equal(localWrites,1);assert.equal(writeCalls,0);
 await local.guardar();assert.equal(st.fuentes.edits['EXPORTACION GUIAS'].delta.modificadas,800);
 assert(!local.estado().sinGuardar);assert(local.estado().procesado);assert.equal(localWrites,2);assert(local.estado().detalle['EXPORTACION GUIAS'].saved);assert(local.estado().detalle['EXPORTACION GUIAS'].processedAt);
 console.log('Preparación y análisis: sin lecturas remotas ni guardados automáticos. Reutilización de cálculo y plan: OK.');
 revision=6;await assert.rejects(local.publicarFuentes(),/revisión del servidor cambió/i);assert.equal(writeCalls,0);
 revision=5;const sending=local.publicarFuentes();await assert.rejects(local.previsualizar(),/Espera/);await sending;assert.equal(readCalls,reads);assert.equal(processCalls,1);assert.equal(planCalls,1);assert.equal(snapshotCalls,1);assert.equal(writeCalls,1);assert.equal(st.fuentes.pending,null);assert.equal(Object.keys(st.fuentes.edits).length,0);assert.equal(st.fuentes.history[0].revision,6);assert.equal(blocks.length,1);assert.equal(blocks[0].kind,'fuente');assert(blocks[0].rows.length<900);assert.equal(st.fuentes.base,6);assert.equal(local.estado().detalle['EXPORTACION GUIAS'].remote.revision,6);assert(local.estado().detalle['EXPORTACION GUIAS'].remote.confirmedAt);
 assert.equal(local.estado().detalle['PDV LISTA'].lastRead.loadedAt,lastRead);
 assert.equal(local.estado().detalle['PDV LISTA'].lastRead.archivo,'pdv-identico.xlsx');
 assert(!local.estado().detalle['PDV LISTA'].local);
 assert.equal(local.estado().detalle['EXPORTACION GUIAS'].lastRead.archivo,'demo');
 await ctx.d11Queue({fila:2,guia:'A',comentario:'Local',cierre:'NO',comentarioVisiblePDV:true});
 assert.equal(writeCalls,1);assert(st.revisiones.queue.A.tarjeta.cola);assert.equal(ctx.La[0].comentario,'Inicial');assert.equal(local.overlay(ctx.La)[0].comentario,'Local');
 currentRows[0].gestionRevision=1;currentRows[0].comentario='Otro';
 let result=await local.publicarRevisiones();assert.equal(result.publicadas,0);assert.equal(result.conflictos.length,1);assert.equal(writeCalls,1);
 await local.descartarRevision('A');await ctx.d11Queue({fila:2,guia:'A',comentario:'Nueva',cierre:'NO'});
 result=await local.publicarRevisiones();assert.equal(result.publicadas,1);assert.equal(writeCalls,2);assert.equal(currentRows[0].comentario,'Nueva');assert(!st.revisiones.queue.A);
 await ctx.d11Queue({fila:2,guia:'A',comentario:'Timeout',cierre:'NO'});failWrite=true;result=await local.publicarRevisiones();assert.equal(result.inciertas.length,1);assert.equal(st.revisiones.queue.A.status,'verificar');const before=writeCalls;
 result=await local.publicarRevisiones();assert.equal(writeCalls,before);assert.equal(result.conflictos.length,1);
 assert(gsrc.indexOf('await d11Pending(payload);')<gsrc.indexOf("d11Rpc('v16_desktop13_publicar',{p_payload:payload})"));
 assert(!read('gestion-v2.html').includes("rpcFuentesGuardar('confirmarGuardadoFuentes'"));
 console.log('Simulación fuente: no envío automático ni fuente idéntica, cambio de revisión bloqueado, confirmación e historial.');
 console.log('Simulación revisiones: cola local, comparación previa, conflicto y timeout sin reenvío automático.');
}
main().catch(e=>{console.error(e);process.exit(1)});
