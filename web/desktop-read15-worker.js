importScripts('excel-desktop-worker.js','desktop-source-utils.js','xlsx-stream.js','desktop-input.js','desktop-batches.js');
let report;
const other=Symbol('formato general');
// El proveedor declara A1 aunque sus archivos incluyen cientos de miles de celdas.
// Aceptar la vía rápida solo en la plantilla de una hoja con texto y números simples.
async function streamTemplate(file,tipo){
 const zip=await entries(file);
 if(!zip.has('xl/styles.xml')||!zip.has('xl/workbook.xml')||
    !zip.has('xl/worksheets/sheet1.xml')||[...zip.keys()].filter(k=>/^xl\/worksheets\/[^/]+\.xml$/.test(k)).length!==1)throw other;
 const small=async key=>{
  let result='';
  await chunks(zip.get(key),'</'+(key.endsWith('styles.xml')?'styleSheet':'workbook')+'>',s=>{result=s});
  if(!result)throw other;
  return result;
 };
 if(/date1904="(1|true)"/.test(await small('xl/workbook.xml')))throw other;
 const styles=await small('xl/styles.xml'),formats=new Map([['0','General'],['1','0']]);
 for(const m of styles.matchAll(/<numFmt numFmtId="(\d+)" formatCode="([^"]+)"\/>/g))formats.set(m[1],xml(m[2]));
 const xf=styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1]||'';
 const style=[...xf.matchAll(/<xf\b[^>]*numFmtId="(\d+)"/g)].map(m=>formats.get(m[1]));
 const rows=[];let width=0,columns=null,seen=0;
 const keep=tipo==='TRACK BREAK'?new Set(COLUMNAS_TRACK_BREAK_OPERATIVAS_V1816.map(normalizarExcel)):null;
 await chunks(zip.get('xl/worksheets/sheet1.xml'),'</row>',part=>{
  if(!seen&&!part.includes('<dimension ref="A1"/>'))throw other;
  if(/<f[ >]|<r>|<rPh|_x[0-9a-f]{4}_/i.test(part))throw other;
  const values=[];let cells=0;
  for(const m of part.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const ref=/\br="([A-Z]{1,3})(\d+)"/.exec(m[1]);if(!ref)throw other;
   cells++;
   const col=XLSX.utils.decode_col(ref[1]);
   if(col>=1024)throw Error('La hoja supera el tamaño de columna admitido.');
   width=Math.max(width,col+1);
   if(!m[2]||(columns&&!columns.has(col)))continue;
   const type=/\bt="(\w+)"/.exec(m[1])?.[1]||'n';
   if(type==='inlineStr')values[col]=texts(m[2]).replace(/\r\n/g,'\n');
   else if(type==='n'){
    const v=/<v>(.*?)<\/v>/.exec(m[2])?.[1];
    if(!v)continue;
    const fmt=style[+(/\bs="(\d+)"/.exec(m[1])?.[1]||0)];
    if(!fmt||!Number.isFinite(+v))throw other;
    values[col]=XLSX.SSF.format(fmt,+v);
   }else throw other;
  }
  if(cells!==(part.match(/<c\b/g)||[]).length)throw other;
  if(!values.length)return;
  if(!seen){
   if(!values[0]||!values.map(normalizarExcel).includes('NUMERO DE GUIA'))throw other;
   if(keep)columns=new Set(values.map((v,i)=>keep.has(normalizarExcel(v))?i:-1).filter(i=>i>=0));
  }
  seen++;
  const row=columns?Array.from(columns,i=>values[i]??''):Array.from({length:width},(_,i)=>values[i]??'');
  rows.push(row);
  if(seen%4000===0)report('Leyendo '+tipo+' · '+seen.toLocaleString('es-PE')+' filas');
  if(rows.length>200001)throw Error('La hoja supera las 200.000 filas. Divide el archivo para procesarlo.');
 });
 if(rows.length<2)throw other;
 if(!columns)for(const r of rows)while(r.length<width)r.push('');
 return tipo==='DESPACHOS AYER'?agruparDespachosAyer(rows):rows;
}
async function readOperational(file,tipo){
 if(tipo!=='PDV LISTA'&&/\.xlsx$/i.test(file.name)&&typeof DecompressionStream==='function'&&typeof TextDecoderStream==='function'){
  try{return await streamTemplate(file,tipo)}
  catch(e){if(e!==other&&e.name!=='TypeError')throw e}
 }
 report('Lector Excel general · '+file.name);
 return leerFilasArchivoExcel(file,true,tipo);
}
batchWorker15(async({files,tipo},input,progress)=>{
 report=progress;
 let rows,name=files[0].name;
 if(tipo==='EXPORTACION GUIAS'){
  const u=await consolidarExportacionesGuias(files,{onProgreso:(n,total,f)=>report('Exportación '+n+'/'+total+' · '+f)});
  rows=u.filas;name=u.nombreArchivo;
 }else rows=await readOperational(files[0],tipo);
 progress('Revisando columnas de '+tipo);
 return {result:{nombreArchivo:name},tables:{rows:optimizarMatrizFuenteV1816(tipo,rows)}};
});
