'use strict';
importScripts('centro-core.js','xlsx-local.js','dpdv-model.js');
const C=self.CentroCore, key=v=>String(v??'').trim().toUpperCase(), name=C.normKey;
const hours=3600000, lima=5*hours;
function date(v,offset=0){
 if(typeof v==='number')return v>10000&&v<100000?Math.round((v+offset-25569)*86400)*1000+lima:null;
 const m=key(v).match(/^(\d{1,4})[\/-](\d{1,2})[\/-](\d{1,4})(?:[T ](\d{1,2}):(\d\d)(?::(\d\d)(?:\.\d+)?)?)?$/);
 if(!m||+m[4]>23||+m[5]>59||+m[6]>59)return null;
 const [y,d]=m[1].length===4?[+m[1],+m[3]]:[+m[3],+m[1]];
 const t=Date.UTC(y,m[2]-1,d,+m[4]||0,+m[5]||0,+m[6]||0),dt=new Date(t);
 return y>=2000&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m[2]-1&&dt.getUTCDate()===d&&+m[4]!==24?t+lima:null;
}
function stamp(t){return t?new Date(t-lima).toISOString().slice(0,19).replace('T',' '):''}
function xml(s){return s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,x)=>x[0]==='#'?String.fromCodePoint(x[1]==='x'?parseInt(x.slice(2),16):+x.slice(1)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[x])}
// Los archivos originales indican A1 como dimensión incluso cuando contienen millones de celdas.
// Leer filas por flujo y extraer solo las columnas necesarias.
async function entries(file){
 const n=file.size,tail=new DataView(await file.slice(Math.max(0,n-65557)).arrayBuffer());
 let p=tail.byteLength-22;
 while(p>=0&&tail.getUint32(p,true)!==0x06054b50)p--;
 if(p<0)throw Error('Se requiere un .xlsx sin contraseña.');
 const base=tail.getUint32(p+16,true),len=tail.getUint32(p+12,true);
 if(len>16000000||base+len>n)throw Error('Directorio ZIP inválido.');
 const dir=new DataView(await file.slice(base,base+len).arrayBuffer()),out=new Map();
 for(let i=0;i<len;){
  if(dir.getUint32(i,true)!==0x02014b50)throw Error('Archivo Excel incompleto.');
  const l=dir.getUint16(i+28,true),path=new TextDecoder().decode(new Uint8Array(dir.buffer,i+46,l));
  const pos=dir.getUint32(i+42,true),method=dir.getUint16(i+10,true),size=dir.getUint32(i+20,true);
  out.set(path,async()=>{
    const head=new DataView(await file.slice(pos,pos+30).arrayBuffer());
    const start=pos+30+head.getUint16(26,true)+head.getUint16(28,true);
    const stream=file.slice(start,start+size).stream();
    if(method!==0&&method!==8)throw Error('Compresión de Excel no compatible.');
    return (method===8?stream.pipeThrough(new DecompressionStream('deflate-raw')):stream).pipeThrough(new TextDecoderStream());
  });
  i+=46+l+dir.getUint16(i+30,true)+dir.getUint16(i+32,true);
 }
 return out;
}
async function chunks(open,end,fn){
 const reader=(await open()).getReader();let rest='';
 try{for(;;){
  const {value,done}=await reader.read();if(done)break;
  const parts=(rest+value).split(end);rest=parts.pop();
  for(const part of parts)fn(part);
  if(rest.length>16000000)throw Error('Estructura XML inesperada.');
 }}finally{await reader.cancel()}
}
const texts=s=>Array.from(s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),m=>xml(m[1])).join('');
async function read(file,base,receive){
 const zip=await entries(file),strings=[];
 let offset=0;
 if(zip.has('xl/workbook.xml'))await chunks(zip.get('xl/workbook.xml'),'</workbook>',s=>{if(/date1904="(1|true)"/.test(s))offset=1462});
 if(zip.has('xl/sharedStrings.xml'))await chunks(zip.get('xl/sharedStrings.xml'),'</si>',s=>strings.push(texts(s)));
 let count=0,valid=0;
 for(const [path,open] of zip){
  if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(path))continue;
  let fields=null,line=0;
  await chunks(open,'</row>',s=>{
   line++;if(!fields&&line>25)return;
   const row={};
   for(const m of s.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
    const col=/\br="([A-Z]+)\d+"/.exec(m[1])?.[1];if(!col||!m[2]||(fields&&!fields.has(col)))continue;
    const t=/\bt="(\w+)"/.exec(m[1])?.[1],v=/<v>(.*?)<\/v>/.exec(m[2])?.[1];
    row[fields?fields.get(col):col]=t==='inlineStr'?texts(m[2]):v==null?'':t==='s'?strings[+v]:!t||t==='n'?Number(v):xml(v);
   }
   if(!fields){
    const h=new Map(Object.entries(row).map(([col,k])=>[name(k),col]));
    const defs=base?{id:['Número de guía','Nro de guia'],pdv:['Punto de entrega'],dept:['Provincia de destino'],prov:['Ciudad de destino'],dist:['Municipio de destino','Colonia de destino'],sign:['Estatus de firma'],signedAt:['Hora de firma'],ret:['Identificación de transferencia y devolución'],updated:['Última actualización','Tiempo del escaneo más reciente'],scan:['Tipo de escaneo más reciente'],point:['Punto de escaneo más reciente'],agent:['Empleado de entrega'],reason:['Última razón del problema']}:{id:['Número de guía','Nro de guia'],arrival:['Hora de llegada al PDV'],mpdv:['PDV de destino']};
    const pairs=Object.entries(defs).map(([k,labels])=>[labels.map(x=>h.get(name(x))).find(Boolean),k]).filter(x=>x[0]);
    if((base?['id','pdv','sign','ret']:['id','arrival']).every(k=>pairs.some(x=>x[1]===k))){fields=new Map(pairs);valid++}
    return;
   }
   const id=key(row.id);if(!id||name(id)==='NUMERODEGUIA')return;
   receive(id,row,offset);if(++count%10000===0)self.postMessage({progress:file.name+' · '+count.toLocaleString('es-PE')+' filas'});
  });
 }
 if(!valid||!count)throw Error(file.name+' · '+(base?'Faltan guías, Punto de entrega, Estatus de firma o Identificación de transferencia y devolución.':'Faltan Número de Guía u Hora de llegada al PDV.'));
 return count;
}
function build(){
 const guides=new Map(),stats={exp:0,mon:0,repeated:0,extra:0};
 return {stats,base(id,r,o){
  stats.exp++;
  const old=guides.get(id),updated=date(r.updated,o)||0;
  if(old&&old.updated>updated)return;
  guides.set(id,{id,pdv:C.pdv(r.pdv)||'SIN PDV',dept:key(r.dept),prov:key(r.prov),dist:key(r.dist),sign:r.sign||'Sin dato',signedAt:date(r.signedAt,o),ret:r.ret||'',scan:r.scan||'',point:r.point||'',agent:r.agent||'',reason:r.reason||'',updated,seen:0,at:null,mpdv:''});
 },monitor(id,r,o){
  stats.mon++;const g=guides.get(id);if(!g){stats.extra++;return}
  if(g.seen++)stats.repeated++;
  const t=date(r.arrival,o);
  if(t&&(!g.at||t>g.at)){g.at=t;g.mpdv=C.pdv(r.mpdv)}
  if(!g.at){g.mpdv=C.pdv(r.mpdv)||g.mpdv;if(key(r.arrival))g.invalid=true}
 },finish(){
  for(const g of guides.values()){
   g.signed=['FIRMADO','FIRMADA','SIGNED','DELIVERED','ENTREGADO','ENTREGADA','已签收'].includes(key(g.sign));
   g.returned=C.esDevolucion(g.ret);
   g.match=g.at?'Con descarga':!g.seen?'Sin coincidencia':g.invalid?'Fecha inválida':'Sin hora de llegada';
   g.mismatch=!!g.mpdv&&g.mpdv!==g.pdv;
   g.arrival=stamp(g.at);g.firma=stamp(g.signedAt);
  }
  return {rows:[...guides.values()],stats};
 }};
}
self.onmessage=async({data})=>{
 try{
  if(data.exportRows){const bytes=self.DPDV14.workbook(data.exportRows,data.cut);self.postMessage({bytes},[bytes]);return}
  const job=build();
  for(const [files,base] of [[data.exp,true],[data.mon,false]])for(const f of files){
   self.postMessage({progress:'Leyendo '+f.name});await read(f,base,base?job.base:job.monitor);
  }
  self.postMessage(job.finish());
 }catch(e){self.postMessage({error:e.message})}
};
