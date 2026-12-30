(function(root){
'use strict';
const C=root.CentroCore;
const bands=['≤24 h','>24–48 h','>48–72 h','>72–96 h','>96–120 h','>120–144 h','>144–168 h','>168 h'];
function calc(g,cut){
 const end=g.signed?g.signedAt:cut;
 const issue=!g.at?g.match:!end?'Sin hora de firma':end<g.at?'Revisar fechas':'';
 const hours=issue?null:(end-g.at)/3600000;
 const state=g.signed?'Firmada':g.returned?'Devolución':issue?'Sin cálculo':'Pendiente';
 const band=state==='Pendiente'?C.tramo(hours):-1;
 return {...g,hours,state,issue,band,pay:band<0?null:C.PAGOS[band]};
}
function group(rows,by='pdv'){
 const map=new Map();
 for(const g of rows){
  const k=by==='geo'?[g.dept,g.prov,g.dist].join(' / '):g[by]||'Sin dato';
  if(!map.has(k))map.set(k,{k,n:0,p:0,s:0,d:0,h:0,a:0,missing:0,b:Array(8).fill(0)});
  const x=map.get(k);x.n++;
  if(g.signed)x.s++;else if(g.returned)x.d++;else if(g.band<0)x.missing++;
  else{x.b[g.band]++;x.p++;x.h+=g.hours;x.a+=g.pay}
 }
 return [...map.values()].sort((a,b)=>b.p-a.p||b.n-a.n||a.k.localeCompare(b.k));
}
const round=n=>Math.round(n*100)/100;
const sumHeader=['Agrupación','Guías','Firmadas','Devoluciones','Sin cálculo','Pendientes',...bands.map((v,i)=>v+' · '+C.PAGOS[i]+'%'),'Prom. horas','Pago prom. %'];
function sum(x){return [x.k,x.n,x.s,x.d,x.missing,x.p,...x.b,x.p?round(x.h/x.p):null,x.p?round(x.a/x.p):null]}
const head=['Guía','PDV Exportación','Hora de llegada al PDV','Horas','Tramo','Pago %','Situación','Cruce','PDV Monitoreo','PDV distinto','Estatus de firma','Hora de firma','Devolución','Departamento','Provincia','Distrito','Empleado de entrega','Último escaneo','Punto de escaneo','Última razón','Incidencia','Filas en Monitoreo'];
function row(g){return [g.id,g.pdv,g.arrival,g.hours==null?null:round(g.hours),bands[g.band]||'',g.pay,g.state,g.match,g.mpdv,g.mismatch?'Sí':'',g.sign,g.firma,g.ret,g.dept,g.prov,g.dist,g.agent,g.scan,g.point,g.reason,g.issue,g.seen]}
function workbook(rows,cut){
 const X=root.XLSX,w=X.utils.book_new();
 function sheet(title,data){
  const ws=X.utils.aoa_to_sheet(data);
  ws['!cols']=data[0].map((k,i)=>({wch:i===0?24:Math.max(k.length+3,18)}));
  ws['!autofilter']={ref:ws['!ref']};X.utils.book_append_sheet(w,ws,title)
 }
 sheet('Resumen PDV',[sumHeader,...group(rows).map(sum)]);
 sheet('Cobertura',[sumHeader,...group(rows,'geo').map(sum)]);
 sheet('Guías',[head,...rows.map(row)]);
 sheet('Corte',[['Hora de Perú','Guías exportadas'],[new Date(cut-18000000).toISOString().slice(0,19).replace('T',' '),rows.length]]);
 return X.write(w,{bookType:'xlsx',type:'array',compression:true});
}
root.DPDV14={calc,group,sumHeader,sum,head,row,bands,workbook};
})(globalThis);
