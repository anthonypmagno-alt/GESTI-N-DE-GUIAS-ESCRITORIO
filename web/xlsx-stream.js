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
