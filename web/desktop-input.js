// Misma selección de columnas, validación y desempate de Excel que Gestión V2.
const EXCEL_MAX_BYTES=30*1024*1024;
function parsearFechaExcel(valor){
    if(typeof valor==="string"&&/^\d{4,6}(?:[.,]\d+)?$/.test(valor.trim()))valor=Number(valor.trim().replace(",","."));
    if(valor instanceof Date&&!isNaN(valor.getTime()))return new Date(valor.getFullYear(),valor.getMonth(),valor.getDate(),valor.getHours(),valor.getMinutes(),valor.getSeconds());
    if(typeof valor==="number"&&isFinite(valor)){
      const utc=new Date(Date.UTC(1899,11,30)+Math.round(valor*86400)*1000);
      return new Date(utc.getUTCFullYear(),utc.getUTCMonth(),utc.getUTCDate(),utc.getUTCHours(),utc.getUTCMinutes(),utc.getUTCSeconds());
    }
    const texto=String(valor||"").trim();if(!texto)return null;
    let m=texto.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if(m)return fechaExcelValida(Number(m[3]),Number(m[2]),Number(m[1]),Number(m[4]||0),Number(m[5]||0),Number(m[6]||0));
    m=texto.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if(m)return fechaExcelValida(Number(m[1]),Number(m[2]),Number(m[3]),Number(m[4]||0),Number(m[5]||0),Number(m[6]||0));
    const tentativa=new Date(texto);return isNaN(tentativa.getTime())?null:tentativa;
  }
  function fechaExcelValida(anio,mes,dia,hora,minuto,segundo){const fecha=new Date(anio,mes-1,dia,hora,minuto,segundo);return fecha.getFullYear()===anio&&fecha.getMonth()===mes-1&&fecha.getDate()===dia?fecha:null;}
function validarEstadosArchivoExportacion(filas){
 // «Tipo de escaneo más reciente» es el campo real utilizado por el filtro del resumen.
 // «Último estado» es un campo diferente y NO es obligatorio en la exportación.
 // No bloquear cargas válidas por columnas auxiliares opcionales.
 const encabezados=Array.isArray(filas?.[0])?filas[0]:[];
 const guia=buscarColumnaExcel(encabezados,["Número de Guía","Numero de Guia","Guía","Guia"]);
 if(guia<0)throw new Error('La Exportación de guías no tiene la columna obligatoria "Número de Guía".');
 const entrada=buscarColumnaExcel(encabezados,["Tiempo de entrada"]);
 const devolucion=buscarColumnaExcel(encabezados,["Identificación de transferencia y devolución","Identificacion de transferencia y devolucion"]);
 if(entrada<0||devolucion<0)throw new Error('Para calcular COLA LARGA desde Exportación faltan las columnas: '+[entrada<0?'Tiempo de entrada':'',devolucion<0?'Identificación de transferencia y devolución':''].filter(Boolean).join(', ')+'.');
 const indice=buscarColumnaExcel(encabezados,["Tipo de escaneo más reciente","Tipo de escaneo mas reciente"]);
 const opciones=new Set();let conTipo=0;
 if(indice>=0)for(let i=1;i<filas.length;i++){
  const valor=String(filas[i]?.[indice]??'').trim();
  if(valor){conTipo++;opciones.add(valor);}
 }
 return {conEstado:conTipo,estados:opciones.size,total:filas.length-1,columnaEncontrada:indice>=0};
}
const COLUMNAS_TRACK_BREAK_OPERATIVAS_V1816=[
    'Número de Guía',
    'Último punto de operación',
    'Tipo de operación más reciente',
    'Duración del tiempo de espera',
    'Último tiempo de funcionamiento',
    'Punto de entrega',
    'Nombre de la siguiente parada',
    'Último tipo de problema',
    'Escáner',
    'Tipo de tiempo de espera'
  ];
  // Exclusiones conservadoras: no intervienen en gestión, trazabilidad, cola larga,
  // firma, zona, reparto, fechas, casos o filtros de la versión actual.
  // Otros encabezados de Exportación se conservan (incluidas columnas futuras).
  const COLUMNAS_DESCARTADAS_EXPORTACION_V1816=[
    'N° de artículos',
    'Centro financiero origen',
    'Código de punto de escaneo más reciente',
    'N° de impresiones',
    'Número de empleado de entrega'
  ];
  function optimizarMatrizFuenteV1816(tipo,filas){
    if(tipo!=='TRACK BREAK'&&tipo!=='EXPORTACION GUIAS')return filas;
    if(!Array.isArray(filas)||!Array.isArray(filas[0])||filas.length<2)return filas;
    const encabezados=filas[0],norm=encabezados.map(normalizarExcel);
    let indices=[];
    if(tipo==='TRACK BREAK'){
      const necesarios=new Set(COLUMNAS_TRACK_BREAK_OPERATIVAS_V1816.map(normalizarExcel));
      indices=encabezados.map((_,i)=>i).filter(i=>necesarios.has(norm[i]));
      // Rechazar un formato incompatible ANTES de guardar, sin eliminar datos esenciales.
      const base=['Número de Guía','Último punto de operación','Tipo de operación más reciente',
        'Duración del tiempo de espera','Último tiempo de funcionamiento','Punto de entrega'];
      const faltantes=base.filter(c=>!norm.includes(normalizarExcel(c)));
      if(faltantes.length)throw new Error('Track Break no contiene las columnas operativas necesarias: '+faltantes.join(', '));
    }else{
      const descartadas=new Set(COLUMNAS_DESCARTADAS_EXPORTACION_V1816.map(normalizarExcel));
      indices=encabezados.map((_,i)=>i).filter(i=>!descartadas.has(norm[i]));
    }
    if(!indices.length||indices.length===encabezados.length)return filas;
    return filas.map(fila=>indices.map(i=>Array.isArray(fila)?(fila[i]??''):''));
  }
async function consolidarExportacionesGuias(archivos,{validarCola=true,onProgreso}={}){
    const lista=Array.from(archivos||[]);
    if(!lista.length)throw new Error("Selecciona al menos un Excel de Exportación de guías.");
    if(typeof XLSX==="undefined")throw new Error("No se cargó el lector de Excel.");
    const headers=[],posicion=new Map(),elegidas=new Map();let leidas=0,sinGuia=0;
    for(let f=0;f<lista.length;f++){
      const archivo=lista[f];
      if(!/\.(xlsx|xls)$/i.test(archivo.name)||archivo.size>EXCEL_MAX_BYTES||!archivo.size)
        throw new Error("Excel inválido, vacío o mayor de 30 MB: "+archivo.name);
      if(onProgreso)onProgreso(f+1,lista.length,archivo.name);
      const filas=normalizarMunicipioExportacionV1834(await readOperational(archivo,"EXPORTACION GUIAS"));
      if(validarCola)validarEstadosArchivoExportacion(filas);
      if(filas.length<2)throw new Error("La exportación está vacía: "+archivo.name);
      const titulos=filas[0];
      const guiaIx=buscarColumnaExcel(titulos,["Número de Guía","Numero de Guia","Guía","Guia"]);
      if(guiaIx<0)throw new Error("Falta Número de Guía en "+archivo.name);
      const escaneoIx=buscarColumnaExcel(titulos,["Tiempo del escaneo más reciente","Tiempo de escaneo más reciente"]);
      const despachoIx=buscarColumnaExcel(titulos,["Tiempo de despacho"]);
      const actualizacionIx=buscarColumnaExcel(titulos,["Última actualización","Ultima actualizacion"]);
      const mapa=titulos.map(h=>{
        const normal=normalizarExcel(h);if(!normal)return -1;
        if(!posicion.has(normal)){posicion.set(normal,headers.length);headers.push(String(h||"").trim());}
        return posicion.get(normal);
      });
      for(let i=1;i<filas.length;i++){
        const fila=filas[i];if(!Array.isArray(fila))continue;
        const guia=claveGuiaExcel(fila[guiaIx]);
        if(!guia){sinGuia++;continue;}
        leidas++;
        const fechaEscaneo=escaneoIx<0?null:parsearFechaExcel(fila[escaneoIx]);
        const fechaDespacho=despachoIx<0?null:parsearFechaExcel(fila[despachoIx]);
        const fecha=fechaEscaneo||fechaDespacho;
        // Primero escaneo más reciente; en empate, Última actualización y despacho.
        // Un nombre de archivo más nuevo resuelve empates estables sin depender
        // del orden en que el usuario seleccionó los Excel.
        const orden=fecha?fecha.getTime():-Infinity;
        const actualizacion=actualizacionIx<0?null:parsearFechaExcel(fila[actualizacionIx]);
        const revision=actualizacion?actualizacion.getTime():-Infinity;
        const despacho=fechaDespacho?fechaDespacho.getTime():-Infinity;
        const completitud=fila.filter(v=>v!==""&&v!=null).length;
        const previo=elegidas.get(guia);
        const nombre=archivo.name;
        if(!previo||orden>previo.orden||
            (orden===previo.orden&&(revision>previo.revision||
            (revision===previo.revision&&(despacho>previo.despacho||
            (despacho===previo.despacho&&(completitud>previo.completitud||
            (completitud===previo.completitud&&nombre>previo.nombre))))))))
          elegidas.set(guia,{orden,revision,despacho,completitud,nombre,valores:fila,mapa});
      }
    }
    if(!elegidas.size)throw new Error("No se encontraron guías válidas en los Excel seleccionados.");
    if(elegidas.size>100000)throw new Error("La exportación supera 100.000 guías únicas. Divide la carga y solicita aumentar el límite del sistema.");
    const filas=[headers];
    for(const r of elegidas.values()){
      const salida=Array(headers.length).fill("");
      for(let i=0;i<r.mapa.length;i++)if(r.mapa[i]>=0)salida[r.mapa[i]]=r.valores[i]??"";
      filas.push(salida);
    }
    const descripcion=lista.length===1?lista[0].name:
      "Consolidado ("+lista.length+" Excel): "+lista.map(f=>f.name).join("; ").slice(0,180);
    return {filas,nombreArchivo:descripcion,archivos:lista.length,registros:leidas,
      guiasUnicas:elegidas.size,duplicadas:leidas-elegidas.size,sinGuia};
  }
