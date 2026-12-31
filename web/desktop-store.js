// Auth identity is supplied by the verified Supabase Auth user in bridge.js.
// Local encryption uses Windows DPAPI; never store JWTs or passwords here.
(() => {
  let owner=null, epoch=0, versions={}, cache={}, tail=Promise.resolve();
  const call=(name,args)=>{
    const invoke=window.__TAURI__?.core?.invoke;
    if(typeof invoke!=='function')throw new Error('Abre Gestión de Guías Escritorio instalado: almacenamiento privado no disponible.');
    return invoke(name,args);
  };
  const empty=section=>section==='descarga'?{schema:1,base:null,groups:[]}:section==='fuentes'?{schema:1,base:null,baseSources:null,edits:{},history:[],pending:null}:{schema:1,queue:{}};
  function validate(section,value){
    if(value?.schema!==1)throw new Error('Formato local desconocido; no se sobrescribirá.');
    if(section==='fuentes'&&(!value.edits||!Array.isArray(value.history)||typeof value.edits!=='object'))throw new Error('Espacio de fuentes inválido.');
    if(section==='revisiones'&&(!value.queue||typeof value.queue!=='object'))throw new Error('Espacio de revisiones inválido.');
    if(section==='descarga'&&(!Array.isArray(value.groups)||(value.base!==null&&(!Array.isArray(value.base?.rows)||!Number.isFinite(value.cut)))))throw Error('Copia de Descarga PDV inválida.');
    return value;
  }
  const alive=(e,id)=>{if(e!==epoch||id!==owner)throw new Error('La sesión cambió. No se aplicó el resultado local.');};
  async function abrir(id){
    if(owner===id&&cache.revisiones)return;
    cerrar();
    const e=epoch;owner=id;
    try{
      const r=await call('workspace_leer',{owner:id,section:'revisiones'});
      alive(e,id);versions.revisiones=r.version;cache.revisiones=r.payload?validate('revisiones',JSON.parse(r.payload)):empty('revisiones');
    }catch(err){if(e===epoch)cerrar();throw err;}
  }
  async function leer(section){
    const e=epoch,id=owner;if(!id)throw new Error('Inicia sesión como administrador.');
    if(cache[section])return cache[section];
    const r=await call('workspace_leer',{owner:id,section});
    alive(e,id);
    let value=r.payload?JSON.parse(r.payload):empty(section);
    if(section==='fuentes'&&window.GestionPack15)value=await window.GestionPack15.decode(value);
    alive(e,id);versions[section]=r.version;cache[section]=validate(section,value);
    return cache[section];
  }
  function cambiar(section, fn){
    const e=epoch,id=owner;
    const job=tail.then(async()=>{
      alive(e,id);const previous=await leer(section);
      const next=validate(section,fn(previous));
      const payload=section==='fuentes'&&window.GestionPack15?await window.GestionPack15.encode(next):JSON.stringify(next);
      alive(e,id);
      const version=await call('workspace_guardar',{owner:id,section,expected:versions[section],payload});
      alive(e,id);versions[section]=version;cache[section]=next;return next;
    });
    tail=job.catch(()=>{});return job;
  }
  function cerrar(){epoch++;owner=null;versions={};cache={};tail=Promise.resolve();}
  window.GestionDesktopStore={abrir,leer,cambiar,cerrar,actual:section=>cache[section]||null};
})();
