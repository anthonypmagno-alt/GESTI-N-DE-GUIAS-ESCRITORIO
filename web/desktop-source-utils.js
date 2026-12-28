function normalizarMunicipioExportacionV1834(filas){
 if(!Array.isArray(filas)||!Array.isArray(filas[0]))return filas;
 const h=filas[0],norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
 const nuevas=[],antiguas=[];h.forEach((v,i)=>{const k=norm(v);if(k==='MUNICIPIO DE DESTINO')nuevas.push(i);else if(k==='COLONIA DE DESTINO')antiguas.push(i);});
 const todas=[...nuevas,...antiguas];if(!todas.length)return filas;
 const primero=Math.min(...todas),canon='Colonia de destino';
 if(todas.length===1){if(!nuevas.length)return filas;const encabezado=[...h];encabezado[primero]=canon;return [encabezado,...filas.slice(1)];}
 const conjunto=new Set(todas),mantener=h.map((_,i)=>i).filter(i=>i===primero||!conjunto.has(i));
 return [mantener.map(i=>i===primero?canon:h[i]),...filas.slice(1).map(row=>mantener.map(i=>i===primero?(todas.map(j=>row?.[j]).find(v=>String(v??'').trim()!=='')??''):(row?.[i]??'')))];
}

function v16FusionExportacionIncremental(base, adicional, actualizarMasReciente=false){
  base=normalizarMunicipioExportacionV1834(base);adicional=normalizarMunicipioExportacionV1834(adicional);
  const normal=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]/g,'').toUpperCase();
  const guia=v=>String(v??'').trim().toUpperCase().replace(/\.0$/,'');
  const mapa=(h)=>{const m=new Map();(h||[]).forEach((x,i)=>{const k=normal(x);if(k&&!m.has(k))m.set(k,i)});return m};
  const encontrarGuia=m=>['NUMERODEGUIA','GUIA','WAYBILLNO'].map(k=>m.get(k)).find(i=>i!==undefined);
  if(!Array.isArray(adicional)||!Array.isArray(adicional[0])||adicional.length<2)throw new Error('Los Excel complementarios no contienen guías válidas.');
  const filasBase=Array.isArray(base)&&Array.isArray(base[0])?base:[];
  const originales=filasBase.length>1?filasBase:[];
  const hBase=originales.length?originales[0]:adicional[0];
  const hNew=adicional[0],mapB=mapa(hBase),mapN=mapa(hNew);
  const ib=encontrarGuia(mapB),inuevo=encontrarGuia(mapN);
  if(ib===undefined||inuevo===undefined)throw new Error('La Exportación existente o complementaria no tiene la columna Número de Guía.');
  let headers=[...hBase],idx=mapa(headers);
  for(const h of hNew){const k=normal(h);if(k&&!idx.has(k)){idx.set(k,headers.length);headers.push(h)}}
  const union=new Map();let existentes=0,agregadas=0,conservadas=0,actualizadas=0,sinGuia=0;
  const convertir=(fila,h,indice)=>{
    const out=Array(headers.length).fill('');
    h.forEach((x,i)=>{const j=idx.get(normal(x));if(j!==undefined&&j>=0)out[j]=fila?.[i]??''});
    return out;
  };
  const fecha=(valor)=>{
    if(valor instanceof Date)return Number.isFinite(valor.getTime())?valor.getTime():NaN;
    if(typeof valor==='number')return valor>1e10?valor:(valor>1000&&valor<100000?(valor-25569)*86400000:NaN);
    const s=String(valor??'').trim();if(!s)return NaN;
    const m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if(m)return Date.UTC(+m[3],+m[2]-1,+m[1],+m[4],+m[5],+(m[6]||0));
    const v=Date.parse(s);return Number.isFinite(v)?v:NaN;
  };
  const clavesTiempo=['TIEMPODELESCANEOMASRECIENTE','TIEMPODEESCANEOMASRECIENTE','TIEMPODEDESPACHO'];
  const tiempo=(row)=>{for(const campo of clavesTiempo){const i=idx.get(campo);if(i!==undefined){const f=fecha(row[i]);if(Number.isFinite(f))return f;}}return NaN};
  for(let i=1;i<originales.length;i++){
    const f=originales[i];if(!Array.isArray(f))continue;
    const k=guia(f[ib]);if(!k)continue;
    if(!union.has(k)){union.set(k,convertir(f,hBase));existentes++}
  }
  for(let i=1;i<adicional.length;i++){
    const f=adicional[i];if(!Array.isArray(f))continue;
    const k=guia(f[inuevo]);if(!k){sinGuia++;continue;}
    const next=convertir(f,hNew),old=union.get(k);
    if(!old){union.set(k,next);agregadas++;continue;}
    if(actualizarMasReciente){
      const antiguo=tiempo(old),nuevo=tiempo(next);
      if(Number.isFinite(nuevo)&&(!Number.isFinite(antiguo)||nuevo>antiguo)){
        // No perder valores previamente publicados si una exportación parcial no trae alguna columna.
        for(let j=0;j<next.length;j++)if(next[j]===''||next[j]===null||next[j]===undefined)next[j]=old[j];
        union.set(k,next);actualizadas++;continue;
      }
    }
    conservadas++;
  }
  if(union.size>100000)throw new Error('El total complementado supera 100.000 guías únicas; no se publicó nada.');
  return {filas:[headers,...union.values()],existentes,agregadas,conservadas,actualizadas,sinGuia,total:union.size,sinCambios:agregadas===0&&actualizadas===0};
}

