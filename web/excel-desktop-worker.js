// SheetJS from the user's bundled bridge.js; no remote requests.
importScripts("xlsx-local.js");
async function leerFilasArchivoExcel(archivo,usarFormatoVisible,tipo){
 const libro=XLSX.read(await archivo.arrayBuffer(),{type:"array",cellDates:false,dense:true});
 const candidatas=[];
 for(const nombre of libro.SheetNames){const hoja=libro.Sheets[nombre];corregirRangoHojaExcel(hoja);const filas=XLSX.utils.sheet_to_json(hoja,{header:1,defval:"",raw:!usarFormatoVisible,blankrows:false});
 if(filas.length<2)continue;
 const headers=filas[0].map(normalizarExcel);
 const despachoResumen=headers.includes("NOMBRE SIMPLE")&&headers.includes("DESPACHOS AYER"),despachoExportacion=headers.includes("NUMERO DE GUIA")&&(headers.includes("PUNTO DE ENTREGA")||headers.includes("PUNTO DE ESCANEO MAS RECIENTE"));
 const requeridas=tipo==="PDV LISTA"?["NOMBRE SIMPLE","NOMBRE.SIMPLE2"]:tipo==="DESPACHOS AYER"?null:tipo==="COLA LARGA"?["NUMERO DE GUIA 运单号","TIPO DE COLA LARGA 长尾类型"]:["NUMERO DE GUIA"];
 if(tipo==="DESPACHOS AYER"?(despachoResumen||despachoExportacion):requeridas.every(h=>headers.includes(h)))candidatas.push(filas);}
 if(candidatas.length!==1){const mensaje=tipo==="DESPACHOS AYER"?'No se encontró una hoja con "Número de Guía" y "Punto de entrega" (o "Punto de escaneo más reciente"), ni una tabla con "NOMBRE SIMPLE" y "DESPACHOS AYER".':"No se encontró una hoja de detalle con las columnas requeridas.";throw new Error(candidatas.length?"Hay varias hojas de detalle compatibles; deje una sola hoja de detalle en el archivo.":mensaje);}
 const filas=candidatas[0];return tipo==="DESPACHOS AYER"?agruparDespachosAyer(filas):filas;
}

function agruparDespachosAyer(filas){
 const encabezados=filas[0]||[],indiceGuia=buscarColumnaExcel(encabezados,["Número de Guía","Numero de guia","Guía"]),indicePdvDestino=buscarColumnaExcel(encabezados,["Punto de entrega"]),indicePdvEscaneo=buscarColumnaExcel(encabezados,["Punto de escaneo más reciente","Últ. Punto de escaneo más reciente","Último punto de escaneo"]),indicePdvResumen=buscarColumnaExcel(encabezados,["NOMBRE SIMPLE"]),indiceConteo=buscarColumnaExcel(encabezados,["DESPACHOS AYER"]),resultado=new Map();
 if(indiceGuia>=0&&(indicePdvDestino>=0||indicePdvEscaneo>=0)){
   const porPdv=new Map();for(let i=1;i<filas.length;i++){const fila=filas[i]||[],guia=claveGuiaExcel(valorExcel(fila,indiceGuia)),punto=String(valorExcel(fila,indicePdvDestino)||"").trim(),pdv=limpiarPdvExcel(punto||valorExcel(fila,indicePdvEscaneo));if(!guia||!pdv)continue;if(!porPdv.has(pdv))porPdv.set(pdv,new Set());porPdv.get(pdv).add(guia);}
   [...porPdv.entries()].sort((a,b)=>a[0].localeCompare(b[0],"es")).forEach(([pdv,guias])=>resultado.set(pdv,guias.size));
 }else if(indicePdvResumen>=0&&indiceConteo>=0){
   for(let i=1;i<filas.length;i++){const fila=filas[i]||[],pdv=limpiarPdvExcel(valorExcel(fila,indicePdvResumen)),original=valorExcel(fila,indiceConteo);if(!pdv||original===""||original==null)continue;let cantidad;if(typeof original==="number")cantidad=original;else{const texto=String(original).trim().replace(/\s/g,"");if(texto.includes(".")&&texto.includes(",")){const ultimo=Math.max(texto.lastIndexOf("."),texto.lastIndexOf(",")),antes=texto.slice(0,ultimo).replace(/[.,]/g,""),despues=texto.slice(ultimo+1).replace(/\D/g,"");cantidad=Number(antes+(despues?"."+despues:""));}else cantidad=/^\d{1,3}(?:[.,]\d{3})+$/.test(texto)?Number(texto.replace(/[.,]/g,"")):Number(texto.replace(",","."));}if(!Number.isFinite(cantidad)||cantidad<0)continue;resultado.set(pdv,(resultado.get(pdv)||0)+Math.round(cantidad));}
 }else throw new Error("La hoja no contiene columnas válidas para contar guías por PDV.");
 if(!resultado.size)throw new Error("No se encontraron guías con un PDV válido para resumir.");
 return [["NOMBRE SIMPLE","DESPACHOS AYER"],...[...resultado.entries()].map(([pdv,cantidad])=>[pdv,cantidad])];
}

  function corregirRangoHojaExcel(hoja){
    if(!hoja||typeof XLSX==="undefined")return;
    let minFila=Infinity,minCol=Infinity,maxFila=-1,maxCol=-1;
    const datos=Array.isArray(hoja["!data"])?hoja["!data"]:(Array.isArray(hoja)?hoja:null);
    if(datos){
      datos.forEach((fila,r)=>{if(!Array.isArray(fila))return;fila.forEach((celda,c)=>{if(celda==null)return;minFila=Math.min(minFila,r);maxFila=Math.max(maxFila,r);minCol=Math.min(minCol,c);maxCol=Math.max(maxCol,c);});});
    }else{
      Object.keys(hoja).forEach(referencia=>{if(referencia.charAt(0)==="!")return;try{const celda=XLSX.utils.decode_cell(referencia);minFila=Math.min(minFila,celda.r);maxFila=Math.max(maxFila,celda.r);minCol=Math.min(minCol,celda.c);maxCol=Math.max(maxCol,celda.c);}catch(_){}});
    }
    if(maxFila>=0&&maxCol>=0)hoja["!ref"]=XLSX.utils.encode_range({s:{r:minFila,c:minCol},e:{r:maxFila,c:maxCol}});
  }

  function buscarColumnaExcel(encabezados,alternativas){
    const mapa=encabezados.map(normalizarExcel);
    for(const alternativa of alternativas){const indice=mapa.indexOf(normalizarExcel(alternativa));if(indice>=0)return indice;}
    return -1;
  }
  function normalizarExcel(valor){return String(valor==null?"":valor).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim().toUpperCase();}
  function claveGuiaExcel(valor){return normalizarExcel(valor).replace(/\s+/g,"");}
  function limpiarPdvExcel(valor){return normalizarExcel(String(valor==null?"":valor).split("|")[0]).replace(/\.PDV$/i,"").replace(/\s+/g,"");}
  function valorExcel(fila,indice){return indice>=0&&Array.isArray(fila)?fila[indice]:"";}
  
self.onmessage=async({data:d})=>{
 try{
  const filas=await leerFilasArchivoExcel({arrayBuffer:async()=>d.bytes},d.usarFormatoVisible,d.tipo);
  self.postMessage({ok:true,result:filas});
 }catch(e){self.postMessage({ok:false,error:String(e?.message||e)});}
};
