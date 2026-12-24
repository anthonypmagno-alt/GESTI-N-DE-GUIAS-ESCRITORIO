importScripts("desktop-delta.js");
self.onmessage=({data})=>{try{self.postMessage({ok:true,result:self.GestionDelta.plan(data)});}catch(e){self.postMessage({ok:false,error:String(e?.message||e)});}};
