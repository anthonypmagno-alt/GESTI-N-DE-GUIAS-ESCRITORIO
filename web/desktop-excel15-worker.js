importScripts('xlsx-local.js');
self.onmessage=({data:{header,summary,rows}})=>{
 try{
  const wb=XLSX.utils.book_new();
  for(const [name,grid] of [['Resumen',summary],['Detalle',[header,...rows]]]){
   const ws=XLSX.utils.aoa_to_sheet(grid);
   ws['!autofilter']={ref:ws['!ref']};ws['!cols']=grid[0].map(x=>({wch:Math.min(52,Math.max(20,x.length+5))}));
   XLSX.utils.book_append_sheet(wb,ws,name);
  }
  const result=XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true});
  self.postMessage({ok:true,result},[result]);
 }catch(e){self.postMessage({ok:false,error:e.message})}
};
