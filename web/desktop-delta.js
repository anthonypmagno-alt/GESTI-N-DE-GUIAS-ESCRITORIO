// Pure comparisons. Exact matrix equality decides whether a source can be omitted.
(function(root){
  const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
  const serial=x=>JSON.stringify(x??null);
  function igualdad(a,b){
    if(a===b)return true;
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++)if(serial(a[i])!==serial(b[i]))return false;
    return true;
  }
  function delta(antes,despues){
    antes=Array.isArray(antes)?antes:[];despues=Array.isArray(despues)?despues:[];
    const a=antes.slice(1),b=despues.slice(1),encabezadosIguales=serial(antes[0])===serial(despues[0]);
    const keyIndex=(h)=>{const keys=(h||[]).map(norm);return keys.findIndex(k=>['NUMERO DE GUIA','NUMERO DE GUIA 运单号','GUIA','NOMBRE SIMPLE'].includes(k));};
    const ka=keyIndex(antes[0]),kb=keyIndex(despues[0]);
    const grupos=(rows,k)=>{const m=new Map();rows.forEach((r,i)=>{const key=k<0?'#'+i:norm(r?.[k])||'#'+i;const list=m.get(key)||[];list.push(r);m.set(key,list);});return m;};
    const ma=grupos(a,ka),mb=grupos(b,kb);
    let nuevas=0,modificadas=0,retiradas=0,iguales=0;
    for(const [k,v] of mb){
      const av=ma.get(k);
      if(!av)nuevas++;
      else if(encabezadosIguales&&igualdad(av,v))iguales++;
      else modificadas++;
    }
    for(const k of ma.keys())if(!mb.has(k))retiradas++;
    return {iguales,nuevas,modificadas,retiradas,filasAntes:a.length,filasDespues:b.length,
      sinCambios:igualdad(antes,despues),encabezadosIguales,porGuia:ka>=0&&kb>=0};
  }
  // JSON object key order is irrelevant. Arrays retain order. If a numeric value may have lost precision in JS,
  // never reuse it by equality: the worst result is extra transfer rather than a stale row.
  function stable(x){
    if(x===null||typeof x!=='object')return JSON.stringify(x);
    if(Array.isArray(x))return '['+x.map(y=>stable(y??null)).join(',')+']';
    return '{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
  }
  function unsafe(x){return typeof x==='number'?!Number.isSafeInteger(x):x&&typeof x==='object'?Object.values(x).some(unsafe):false;}
  function record(x){
    const doc={...x};for(const k of ['comentario','observacionPDV','estado','cerro','fecha','fechaPDV','comentarioVisiblePDV'])delete doc[k];
    doc.guia=String(doc.guia??'').trim().toUpperCase();return doc;
  }
  function catalog(x){return {pdv:String(x.pdv??''),region:String(x.region??''),area:String(x.area??''),encargado:String(x.encargado??''),aliases:Array.isArray(x.aliases)?x.aliases.map(String):[],despachos:Number(x.despachos??0)};}
  function mapUnique(rows,key,normalize){
    const m=new Map();for(const raw of rows||[]){const doc=normalize(raw),k=doc[key];if(!k||m.has(k))throw new Error('Clave vacía o repetida: '+key);m.set(k,raw);}return m;
  }
  function docDelta(before,after,key,normalize){
    const old=mapUnique(before,key,normalize),next=mapUnique(after,key,normalize);const ops=[];let altas=0,cambios=0,bajas=0,iguales=0;
    for(const [k,raw] of next){
      const v={raw,doc:normalize(raw)};
      const u=old.has(k)?{doc:normalize(old.get(k))}:null;if(u&&!unsafe(u.doc)&&!unsafe(v.doc)&&stable(u.doc)===stable(v.doc)){iguales++;continue;}
      if(u)cambios++;else altas++;
      ops.push({op:'upsert',[key]:k,doc:v.raw});
    }
    for(const k of old.keys())if(!next.has(k)){ops.push({op:'delete',[key]:k});bajas++;}
    return {ops,altas,cambios,bajas,iguales};
  }
  function recipe(before,after){
    const old=new Map(),parts=[];let reused=0,literal=0;
    (before||[]).forEach((row,i)=>{if(Array.isArray(row)&&!unsafe(row)){const k=stable(row);if(!old.has(k))old.set(k,[]);old.get(k).push(i);}});
    const cursor=new Map();for(const row of after||[]){
      if(!Array.isArray(row))throw new Error('Matriz nueva no válida.');
      const k=stable(row),indices=!unsafe(row)?old.get(k):null;
      if(indices?.length){
        const prev=parts.at(-1),desired=prev&&'r'in prev?prev.r+prev.n:null;
        let index=indices[cursor.get(k)||0]??indices[0];
        if(desired!==null&&indices.includes(desired))index=desired;
        cursor.set(k,(cursor.get(k)||0)+1);
        if(prev&&'r'in prev&&prev.r+prev.n===index)prev.n++;
        else parts.push({r:index,n:1});reused++;
      }else{parts.push({v:row});literal++;}
    }
    return {parts,reused,literal,total:(after||[]).length};
  }
  function plan({baseRecords,records,baseCatalog,catalogo,baseSources,edits}){
    const r=docDelta(baseRecords,records,'guia',record),c=docDelta(baseCatalog,catalogo,'pdv',catalog),sources={};
    for(const [kind,edit] of Object.entries(edits||{}))sources[kind]={...recipe(baseSources?.[kind],edit.rows),meta:edit.meta};
    return {records:r,catalog:c,sources};
  }
  const api={igualdad,delta,stable,record,catalog,docDelta,recipe,plan};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.GestionDelta=api;
})(globalThis);
