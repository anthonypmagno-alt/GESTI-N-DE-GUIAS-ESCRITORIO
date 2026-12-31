// Solo comprime matrices grandes e inmutables de fuentes antes del IPC.
// Cada bloque se valida al abrir. El cifrado por cuenta sigue a cargo de DPAPI.
(() => {
 const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0));
 const codec=new TextEncoder();
 const packed=new WeakMap();
 const SIZE=400, MAX=128*1024*1024;
 const base64=bytes=>{
  const pieces=[];
  for(let i=0;i<bytes.length;i+=8192)pieces.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
  return btoa(pieces.join(''));
 };
 async function pack(rows){
  if(!Array.isArray(rows)||rows.length<SIZE)return rows;
  const known=packed.get(rows);if(known)return known;
  let i=0,bytes=0,last=performance.now();
  const stream=new ReadableStream({
   async pull(controller){
    if(i>=rows.length){controller.close();return}
    const line=codec.encode(JSON.stringify(rows.slice(i,i+SIZE))+'\n');
    bytes+=line.byteLength;
    if(bytes>MAX)throw Error('Una tabla supera 128 MB. Reduce el archivo antes de guardar.');
    controller.enqueue(line);i+=SIZE;
    if(performance.now()-last>12){await yieldUI();last=performance.now()}
   }
  }).pipeThrough(new CompressionStream('gzip'));
  const reader=stream.getReader(),blocks=[];
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   blocks.push(base64(value));
   if(performance.now()-last>12){await yieldUI();last=performance.now()}
  }
  const result={blocks,bytes,count:rows.length};
  packed.set(rows,result);return result;
 }
 async function unpack(item){
  if(item==null||Array.isArray(item))return item;
  const invalid=()=>Error('Copia local incompleta. Se conserva el archivo guardado.');
  if(!Array.isArray(item.blocks)||!(item.bytes>0&&item.bytes<=MAX))throw invalid();
  let i=0,bytes=0,partial='',last=performance.now();
  const rows=[];
  const reader=new ReadableStream({
   pull(c){
    if(i===item.blocks.length){c.close();return}
    const s=atob(item.blocks[i++]),chunk=new Uint8Array(s.length);
    for(let j=0;j<s.length;j++)chunk[j]=s.charCodeAt(j);
    c.enqueue(chunk);
   }
  }).pipeThrough(new DecompressionStream('gzip')).getReader();
  const text=new TextDecoder('utf-8',{fatal:true});
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   if((bytes+=value.length)>item.bytes)throw invalid();
   const lines=(partial+text.decode(value,{stream:true})).split('\n');partial=lines.pop();
   for(const line of lines){
    const a=JSON.parse(line);if(!Array.isArray(a)||a.length>SIZE)throw invalid();
    rows.push(...a);
   }
   if(performance.now()-last>12){await yieldUI();last=performance.now()}
  }
  if(bytes!==item.bytes||partial||text.decode()||rows.length!==item.count)throw invalid();
  packed.set(rows,item);return rows;
 }
 async function convert(s,fn,schema){
  const next={...s,schema,baseSources:s.baseSources?{}:null,edits:{}};
  next.baseRecords=await fn(s.baseRecords);
  for(const [name,rows] of Object.entries(s.baseSources||{}))next.baseSources[name]=await fn(rows);
  for(const [name,e] of Object.entries(s.edits))next.edits[name]={...e,rows:await fn(e.rows)};
  return next;
 }
 window.GestionPack15={
  async encode(s){
   const large=[s.baseRecords,...Object.values(s.baseSources||{}),...Object.values(s.edits).map(e=>e.rows)].some(a=>a?.length>=SIZE);
   if(!large)return JSON.stringify(s);
   if(typeof CompressionStream!=='function'||typeof DecompressionStream!=='function')throw Error('Actualiza WebView2 para guardar archivos grandes.');
   return JSON.stringify(await convert(s,pack,2));
  },
  async decode(s){return s.schema===2?convert(s,unpack,1):s}
 };
})();
