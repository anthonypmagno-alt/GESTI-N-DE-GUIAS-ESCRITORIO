// One bounded worker per job; no credentials or RPC client in workers.
(() => {
  let activos = new Set();
  function ejecutar(nombre, payload, transferencia = [], vigente = () => true) {
    return new Promise((resolve, reject) => {
      let worker, monitor, timeout, terminado = false;
      const noDisponible = mensaje => Object.assign(new Error(mensaje), {workerNoDisponible:true});
      const finalizar = (error, resultado) => {
        if (terminado) return;
        terminado = true; clearInterval(monitor); clearTimeout(timeout);
        if (worker) worker.terminate();
        activos.delete(cancelar);
        error ? reject(error) : resolve(resultado);
      };
      const cancelar = () => finalizar(null, null);
      try { worker = new Worker(new URL(nombre, location.href)); }
      catch(e) { finalizar(noDisponible("No se pudo iniciar el procesador local.")); return; }
      activos.add(cancelar);
      worker.onmessage = ({data}) => data?.ok ? finalizar(null,data.result) : finalizar(new Error(data?.error||"El procesador local no devolvió información."));
      worker.onerror = () => finalizar(noDisponible("El procesador local no está disponible."));
      worker.onmessageerror = () => finalizar(noDisponible("El motor no pudo transferir los datos."));
      monitor = setInterval(() => { if (!vigente()) cancelar(); }, 100);
      timeout = setTimeout(() => finalizar(new Error("El proceso local superó cinco minutos. Vuelve a intentarlo.")), 300000);
      try { if (!vigente()) cancelar(); else worker.postMessage(payload, transferencia); }
      catch(e) { finalizar(noDisponible("No se pudo transferir el trabajo al procesador local.")); }
    });
  }
  window.GestionDesktopWorkers = {
    fuentes: (datos,vigente) => ejecutar("./desktop-source-worker.js",datos,[],vigente),
    plan: (datos,vigente) => ejecutar("./desktop-plan-worker.js",datos,[],vigente),
    clasificar: (datos, vigente) => ejecutar("./clasificacion-desktop-worker.js",datos,[],vigente),
    async leerExcel(archivo,usarFormatoVisible,tipo) {
      const bytes = await archivo.arrayBuffer();
      const filas = await ejecutar("./excel-desktop-worker.js",{bytes,usarFormatoVisible,tipo},[bytes]);
      if (!filas) throw new Error("Lectura cancelada.");
      return filas;
    },
    cancelarTodo(){ for(const cancelar of [...activos]) cancelar(); }
  };
})();
