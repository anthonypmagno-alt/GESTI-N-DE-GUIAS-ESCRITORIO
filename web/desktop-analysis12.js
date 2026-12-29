(function(root){
 const labels={
 enColaLarga:'No devuelto · <168 h informativo',h360NoDevuelto:'No devuelto · 168 a <360 h',h576a600NoDevuelto:'No devuelto · 360 a <600 h',h720NoDevuelto:'No devuelto · ≥600 h',
 enColaLargaDevuelto:'Devuelto · <168 h informativo',h360PorDevolver:'Por devolver · 168 a <360 h',h576a600PorDevolver:'Por devolver · 360 a <600 h',h720PorDevolver:'Por devolver · ≥600 h',
 brechaMenor48Salida:'Salidos del PDV · <48 h',brecha48Salida:'Salidos del PDV · 48 a <96 h',brecha96Salida:'Salidos del PDV · 96 a <120 h',brecha120Salida:'Salidos del PDV · ≥120 h',
 brechaMenor48EnPDV:'Brecha en PDV · <48 h',brecha48a120:'Brecha en PDV · 48 a <96 h',brecha96a120:'Brecha en PDV · 96 a <120 h',mayor144EnPDV:'Brecha en PDV · ≥120 h',
 brechaMenor48NoLlegado:'En tránsito · <48 h',brecha48NoLlegado:'En tránsito · 48 a <96 h',brecha96NoLlegado:'En tránsito · 96 a <120 h',mayor144NoLlegado:'En tránsito · ≥120 h',brechaNoLlegadoSinFecha:'En tránsito · sin fecha'};
 const norm=v=>String(v??'').trim().toUpperCase();
 const info=k=>/^(enColaLarga|brechaMenor48|brechaNoLlegadoSinFecha)/.test(k),critical=k=>/^(h720|mayor144|brecha120Salida)/.test(k),prevent=k=>/^(h576|brecha96)/.test(k);
 const groups={salida:k=>/Salida$/.test(k),crit:critical,prev:prevent,info,oper:k=>!info(k),pdv:k=>/EnPDV$/.test(k)||k==='brecha48a120'||k==='brecha96a120',cola:k=>/^(h|enCola)/.test(k)};
 function create(rows){
  const byKey=new Map();
  for(const x of rows){
   if(!norm(x.guia)||norm(x.fr).replace(/\s+/g,'')==='TRUE-TRUE')continue;
   for(const c of x.casosResumen||[]){
    const pdv=String(c.pdv||x.pdv||'SIN PDV').trim(),id=norm(x.guia)+'|'+norm(pdv);
    if(!byKey.has(id))byKey.set(id,{guia:String(x.guia),pdv,area:c.area??x.area??'',region:c.region??x.region??'',encargado:c.encargado??x.encargado??'',empleadoEntrega:x.empleadoEntrega43||x.empleadoEntrega||x.empleadoEntregaExportacion||'',escaneo:x.tipoEscaneoReciente||x.tipoEscaneoExportacion||'',destino:[x.dpto,x.prov,x.dsto].filter(Boolean).join(' / '),actualizacion:[x.ultimaOperacion,x.tipoEscaneoReciente,x.tiempoEscaneoExportacion,x.tipoEscaneoExportacion].filter(Boolean).join('\n'),cats:[]});
    const e=byKey.get(id);if(c.categoria&&!e.cats.includes(c.categoria))e.cats.push(c.categoria);
   }
  }
  const entries=[...byKey.values()];return {entries,pairs:entries.map(({guia,pdv})=>({guia,pdv}))};
 }
 function select(entries,filters={},ids=null){
  const fields=Object.keys(filters).filter(f=>!['prefix','category'].includes(f)&&filters[f]);
  const prefix=norm(filters.prefix),category=filters.category;
  const rows=[],summary=new Map();
  for(const e of entries){
   if(!norm(e.guia).startsWith(prefix)||(ids&&!ids.has(norm(e.guia)))||fields.some(f=>String(e[f])!==filters[f]))continue;
   const cats=category?e.cats.filter(k=>Object.hasOwn(groups,category)?groups[category](k):k===category):e.cats;
   if(!cats.length)continue;
   rows.push({...e,cats,tipo:cats.map(k=>labels[k]||k).join('\n')});
   if(!summary.has(e.pdv))summary.set(e.pdv,{pdv:e.pdv,total:0,crit:0,prev:0,info:0,unique:0});
   const m=summary.get(e.pdv);m.unique++;
   for(const k of cats){m[k]=(m[k]||0)+1;if(info(k))m.info++;else m.total++;if(critical(k))m.crit++;if(prevent(k))m.prev++;}
  }
  return {rows,summary:[...summary.values()].sort((a,b)=>a.pdv.localeCompare(b.pdv))};
 }
 root.GestionLocalAnalysis12={labels,create,select};
})(globalThis);
