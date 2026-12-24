# Gestión de Guías V2 · Escritorio 1.1.0 — publicación manual incremental (piloto)

Base: Desktop 1.0 / Gestión web V18.36. El SQL se ha diseñado a partir de la definición real de public.v16_call(text,jsonb) aportada por el administrador. No se reemplaza esa RPC ni los archivos del portal web.

## Cambios y alcance
- **Preparar archivos en este equipo**: valida y guarda fuentes optimizadas como borrador en SQLite. No inicia una publicación ni escribe en Supabase. Primera preparación: lee la revisión y fuentes vigentes; luego reutiliza la copia mientras la revisión sea la misma.
- **Previsualizar borrador local**: procesa todos los archivos en el worker original, reclasifica con el motor V18.36, muestra resumen por PDV, búsqueda local y Excel del detalle provisional. No mezcla las gestiones publicadas con una fuente no publicada. La tabla principal sigue mostrando datos de la revisión publicada (con tus revisiones de comentario locales superpuestas).
- **Publicar fuentes a Supabase**: compara documentos operativos exactos por guía, catálogo por PDV y filas de cada fuente. Envía altas, cambios y retiros de registros operativos, cambios de catálogo y recetas compactas de filas nuevas/reutilizadas. Si no hay cambios no se publica. Comprueba la revisión base y los totales finales dentro de una transacción. Mantiene el tamaño histórico de 300 entradas por lote. Las filas de fuente existentes se reconstruyen en el servidor; ya no se vuelve a enviar toda la matriz modificada. Si otro administrador publicó, no reemplaza su revisión.
- **Guardar local** en revisión individual y masiva: conserva comentario administrativo, cierre, visibilidad y clasificación en la cola cifrada. El botón Publicar revisiones guardadas verifica revisiones por guía y clasificaciones. Una nueva RPC aplica gestión y clasificación en una transacción. No reescribe el comentario del encargado. Los conflictos quedan pendientes; nunca se reintenta automáticamente una escritura incierta.
- Historial de confirmaciones e identificador de solicitud para recuperar una publicación final que sufrió un timeout. Verificar publicación comprueba el registro de confirmación real. Si el envío de bloques se interrumpió, Eliminar carga pendiente descarta SOLO lotes del actor y solicitud; se conservan los borradores locales.
- Filtro rápido SQLite en memoria de V1.0 se conserva. El espacio persistente de trabajo es SQLite con datos cifrados por Windows DPAPI de la cuenta de Windows; las matrices y borradores no quedan en texto claro dentro de SQLite. La sesión Auth del cliente mantiene el comportamiento anterior. No hay login offline ni servicio de sincronización automática; requiere iniciar sesión online. Usa una cuenta Windows propia, no compartida. La copia local queda en el directorio local de la app y puede contener información operativa sensible; no subirla a GitHub. Mantén protegido el acceso al equipo. No se guardan contraseñas ni JWT en el nuevo espacio de trabajo.
- Se conservan las columnas operativas que ya usaba V18.36. No se eliminan más columnas compartidas, ni se reestructura la base histórica. El servidor sigue almacenando la fuente consolidada optimizada: las matrices modificadas se reconstruyen y se reescriben completas en el servidor, pero no se transfieren completas desde el escritorio. La primera lectura del snapshot puede ser pesada; después se reutiliza la base local si no hubo otra publicación. Los registros operativos caídos del conjunto se retiran de records como en el flujo antiguo, no se borra management ni la tabla de comentarios del encargado.
- Otros módulos y configuraciones (incluida Consulta desde Excel compartida, catálogo y comentarios de resumen) conservan sus acciones explícitas originales; este flujo manual corresponde a las fuentes operativas de Gestión V2 y a revisiones administrativas de guías. No se han migrado todos los filtros a SQLite. Usuarios web siguen con los permisos anteriores. No se modifica Facturación, Penalidades, Cierre, ni el portal.
- La optimización depende de qué cambie entre cargas. Si se renuevan todos los datos, se transmitirán todas las filas/documentos necesarios. No se reduce necesariamente el almacenamiento en Supabase ni se garantiza una velocidad específica.

## 1. Instalar el SQL (una sola vez)
Primero verifica que no exista una publicación pendiente en Desktop 1.0 o web. Conserva un respaldo de la base/funciones antes de instalar.
En Supabase (proyecto akultekodxqmmfchxviq) → SQL Editor, nueva consulta:
1. Copia y ejecuta TODO el archivo sql/13_DESKTOP_PUBLICACION_INCREMENTAL.sql. La instalación está envuelta en BEGIN/COMMIT; verifica el esquema existente y crea solo cinco RPC públicas nuevas, dos helpers privados y un registro de confirmaciones. No publica, modifica o elimina datos operativos.
2. Ejecuta sql/14_VERIFICAR_DESKTOP.sql. Deben verse cinco funciones, con security_definer=true, autenticado=true y anonimo=false. Cada una verifica el administrador activo en base de datos antes de actuar. No invoques manualmente las RPC de escritura desde SQL Editor.
3. Si hay error, no continúes con la publicación; comparte el error completo. No ejecutes ALTER de columnas ni borres tablas para solucionarlo. No se necesitan claves service_role ni desplegar Edge Functions.

## 2. Actualizar el proyecto de escritorio
Usa el MISMO repositorio privado de escritorio que creaste para la V1.0, no el repositorio del sitio PENALIDADES.
- Descomprime el ZIP en otra carpeta.
- Copia todos los contenidos internos (web, src-tauri, tests, sql, .github, package.json, etc.) dentro de la carpeta local V1.0 que ya tiene .git. Reemplaza los archivos coincidentes; no borres .git. No copies datos operativos ni archivos .exe al repositorio.
- Desde PowerShell de esa carpeta:
```powershell
git status
git add .
git commit -m "Desktop 1.1 - publicacion incremental y SQLite local"
git push
```
- En GitHub → Actions → Compilar Gestión de Guías (Windows) → Run workflow → main. Descarga el artefacto cuando finalice en verde, extrae e instala el nuevo setup.exe. Conserva la V1.0 si necesitas volver atrás. El instalador no está incluido en el ZIP: debe compilarse en Windows con GitHub Actions o el script COMPILAR_WINDOWS.cmd tras instalar los requisitos Tauri 2 / Rust / C++ Build Tools / Node LTS.
- No desactives protecciones de Windows; el instalador piloto no tiene firma de editor. Requiere autorización de TI si la política lo impide.

## 3. Prueba controlada (antes de usar datos reales)
1. Entra con tu administrador. Compara la vista publicada con la web.
2. Prepara los mismos Excel ya publicados. Comprueba el panel de cambios, cierra y abre el programa, verifica que se conservó el borrador. Si hay diferencias de formato o tiempo, revisa por qué; no publiques una carga de prueba solo para medir.
3. Abre la previsualización local y compara sus totales, PDV y filtros.
4. En un proyecto de pruebas, publica una carga con una guía nueva, otra modificada y otra retirada. Comprueba que la web y los módulos que consumen fuentes sigan mostrando el conjunto correcto y que los comentarios de gestión se conservaron. Prueba otra publicación idéntica: debe omitirse. Prueba revisión base obsoleta desde dos sesiones.
5. Prueba comentario individual y masivo: Guarda local, verifica que no cambió en web, publica revisiones y verifica su recepción. Prueba conflicto con otra revisión guardada en web; debe rechazarse sin sobrescribir. Comprueba que comentario del encargado se conserva.
6. Si falla o se corta la publicación final, usa Verificar publicación, luego Reintentar SOLO publicación si corresponde. Si se interrumpieron los bloques, Eliminar carga pendiente conserva los borradores. No repitas automáticamente una escritura.

## Estado de validación
- Comparación JS original de 14.000 guías y 2.000 casos Tracking; lectura, clasificación y conservación de las reglas de V18.36. Simulación de 14.000 registros: 800 modificaciones, una alta y una retirada, 802 operaciones de registros, 801 filas de fuente literales y 13.200 reutilizadas (incluye encabezado). JSON de prueba de registros+fuente: 2.025.374 a 155.203 bytes (~92,3% menos, sin cabeceras HTTP). No es una medición real.
- Pruebas simuladas de reconstrucción exacta, duplicados/orden, no-op, bloqueo de revisión, persistencia y aislamiento lógico de cuentas, cola de revisiones y timeout sin repetición. Sintaxis JavaScript, JSON y delimitadores SQL comprobados.
- **Pendiente**: ejecutar el SQL en PostgreSQL/Supabase de pruebas, compilar Windows/Rust y ejecutar pruebas DPAPI nativas, probar sesión real, descargas, publicación, usuarios y medir el rendimiento. No se ejecutó SQL ni se cambió ninguna fila en el proyecto real. La definición que compartió el administrador permite construir el contrato, pero no sustituye la prueba real de esquema y permisos. Trata esta versión como piloto.
