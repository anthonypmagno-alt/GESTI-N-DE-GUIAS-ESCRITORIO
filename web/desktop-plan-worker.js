importScripts("desktop-delta.js");
self.onmessage=({data})=>{try{const result=self.GestionDelta.plan(data);
 result.cache13={records:data.records.map(self.GestionDelta.record),catalog:data.catalogo.map(self.GestionDelta.catalog)};
 self.postMessage({ok:true,result});}catch(e){self.postMessage({ok:false,error:String(e?.message||e)});}};
