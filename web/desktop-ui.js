// Local index contains guide and PDV only. It never uploads anything.
(() => {
  const el=id=>document.getElementById(id);
  const invoke=(name,args)=>window.__TAURI__?.core?.invoke(name,args)??Promise.reject(new Error("Motor nativo no disponible. Abre el programa instalado."));
  let generation=Date.now()*100, indexed=null, results=null, request=0, building=null;
  const status=s=>{const e=el("desktopQuickStatus");if(e)e.textContent=s;};
  function resetPreview(){
    results=null;el("desktopQuickRows")?.replaceChildren();
    if(el("desktopApply"))el("desktopApply").disabled=true;
  }
  function invalidar(){
    request++; generation++; indexed=null;building=null;resetPreview();
    invoke("limpiar_indice",{generation}).catch(()=>{});
    status("Los datos cambiaron; el índice se prepara al buscar.");
  }
  async function asegurarIndice(){
    if(sesion?.rol!=="ADMINISTRADOR")throw new Error("Se requiere una sesión de administrador.");
    if(indexed===guias)return;
    if(building?.source===guias)return building.promise;
    const fuente=guias,version=generation;
    status("Preparando índice local en memoria…");
    const pares=[];
    for(const x of fuente){
      const guia=normalizarGuiaLista(x.guia);if(!guia)continue;
      const pdvs=new Set([clavePdvVenceV2(x.pdv),...(x.casosResumen||[]).map(c=>clavePdvVenceV2(c.pdv))]);
      for(const pdv of pdvs)if(pdv)pares.push({guia,pdv});
      if(![...pdvs].some(Boolean))pares.push({guia,pdv:""});
    }
    // A fresh generation prevents an older build completing after logout or a reload.
    const localGen=++generation;
    const promise=invoke("indexar_guias",{generation:localGen,rows:pares}).then(stats=>{
      if(generation!==localGen||guias!==fuente||sesion?.rol!=="ADMINISTRADOR")throw new Error("Los datos cambiaron. Vuelve a buscar.");
      indexed=fuente;status(num(stats.guias)+" guías indexadas en "+Math.round(stats.ms)+" ms.");
      return stats;
    }).finally(()=>{if(building?.promise===promise)building=null;});
    building={source:fuente,version,promise};
    return promise;
  }
  async function buscar(){
    const seq=++request;resetPreview();
    const prefijo=normalizarGuiaLista(el("desktopGuidePrefix")?.value||"");
    const pdv=clavePdvVenceV2(el("desktopPdv")?.value||"");
    if(!prefijo&&!pdv){status("Escribe el inicio de una guía o un PDV.");return;}
    try{
      await asegurarIndice();
      if(seq!==request||sesion?.rol!=="ADMINISTRADOR")return;
      const version=generation;
      const r=await invoke("buscar_guias",{generation:version,prefijo,pdv});
      if(seq!==request||generation!==version||sesion?.rol!=="ADMINISTRADOR")return;
      results=r.guias;
      const frag=document.createDocumentFragment();
      for(const guia of results.slice(0,50)){
        const b=document.createElement("button");b.type="button";b.className="secondary small";b.textContent=guia;
        b.title="Aplicar esta guía al filtro de lista";
        b.onclick=()=>aplicar([guia]);frag.appendChild(b);
      }
      el("desktopQuickRows").replaceChildren(frag);
      el("desktopApply").disabled=!results.length;
      status(num(results.length)+" coincidencias · "+Math.round(r.ms)+" ms de consulta local"+(results.length>50?" · Vista previa: 50":"")+". Los otros filtros del detalle se conservan.");
    }catch(e){if(seq===request){status("No se pudo buscar: "+String(e?.message||e));resetPreview();}}
  }
  function aplicar(solo){
    const filas=solo||results;if(!filas?.length||sesion?.rol!=="ADMINISTRADOR")return;
    const campo=el("listaGuias_gestion");if(!campo)return;
    campo.value=filas.join("\n");aplicarListaGuias("gestion");
    el("detalleGuiasPanel")?.scrollIntoView({behavior:"smooth",block:"start"});
  }
  window.GestionDesktopUI={
    invalidar,buscar,aplicar,
    toggle(){
      const panel=el("desktopQuickContent"),boton=el("desktopQuickToggle");
      if(!panel||!boton)return;
      panel.hidden=!panel.hidden;boton.textContent=panel.hidden?"Abrir búsqueda":"Cerrar búsqueda";
      boton.setAttribute("aria-expanded",String(!panel.hidden));
    },
    limpiar(){
      invalidar();window.GestionDesktopWorkers?.cancelarTodo();
      for(const id of ["desktopGuidePrefix","desktopPdv"])if(el(id))el(id).value="";
      if(el("desktopQuickContent"))el("desktopQuickContent").hidden=true;
      if(el("desktopQuickToggle"))el("desktopQuickToggle").textContent="Abrir búsqueda";
      status("Índice eliminado.");
    }
  };
  document.addEventListener("DOMContentLoaded",()=>{ invoke("limpiar_indice",{generation}).catch(()=>{}); });
})();
