// Transferir las tablas en bloques con acuse. Solo hay un bloque en tránsito.
// Cada tarea posee un worker nuevo, sin credenciales ni acceso a la sesión.
function batchWorker15(work){
 const input=Object.create(null);
 let outputs=null,finish=null;
 const send=()=>{
   const part=outputs.next();
   if(part.done)self.postMessage({ok:true,result:finish});
   else self.postMessage(part.value);
 };
 function* split(tables){
   for(const [key,rows] of Object.entries(tables)){
     for(let i=0;i<rows.length;i+=512)yield {chunk:key,rows:rows.slice(i,i+512)};
   }
 }
 self.onmessage=async({data})=>{
   try{
     if(data.next){send();return}
     if(data.chunk){
       (input[data.chunk]??=[]).push(...data.rows);
       self.postMessage({ready:true});return
     }
     const progress=(etapa,hechos=0,total=0)=>self.postMessage({progress:{etapa,hechos,total}});
     const {result,tables={}}=await work(data.job,input,progress);
     finish=result;outputs=split(tables);send();
   }catch(err){self.postMessage({ok:false,error:String(err?.message||err)})}
 };
}
