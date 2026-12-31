# Gestión de Guías V2 · Escritorio 1.6.0

**ADMINISTRADOR** conserva las cargas, la preparación en la PC, el guardado local y la publicación manual. **ENCARGADO** puede iniciar sesión para consultar la tabla publicada de los PDV que tiene autorizados y abrir el detalle. La vista del encargado requiere conexión. El portal web sigue disponible para gestionar comentarios y notificaciones y para el rol PDV.

Si ya publicabas desde 1.4.0 o 1.5.0 y tienes los permisos por módulo en la web, este cambio no requiere SQL nuevo ni volver a desplegar funciones. Para generar e instalar la aplicación, sigue **Actualizar Windows** más abajo. Este ZIP contiene el proyecto fuente.

## Vincular JUNIN.CEDIS una sola vez

La web 18.46 y el escritorio 1.6.0 usan el mismo catálogo. Si ya confirmaste la publicación desde la web, continúa en **Verificar la cuenta**. Como administrador, actualiza la referencia del escritorio antes de preparar tu próxima publicación. Resuelve antes cualquier envío o borrador pendiente.

1. Entra como administrador. Pulsa **1. Sincronizar referencia**. Parte de una referencia vigente y sin otras cargas pendientes. No hace falta volver a seleccionar los Excel.
2. En la sección de carga, pulsa **Vincular JUNIN.CEDIS**. Revisa que el área y la región propuestas sean las correctas. Se usan los nombres exactos de los PDV JUN-xx del área Junín en PDV LISTA. Si hay fichas duplicadas, regiones incompatibles o un alias en conflicto, revisa el catálogo antes de continuar.
3. Confirma la preparación en esta PC. La ficha nueva se crea con el campo ENCARGADO vacío. Se mantienen los perfiles de usuario. Si aparece **ya figura**, comprueba el alcance de la cuenta. Si hiciste la vinculación en un borrador anterior, comprueba que esté publicado.
4. Pulsa **3. Procesar en esta PC**, comprueba el resumen y cierra la vista de análisis. Pulsa **4. Guardar local**. Después pulsa **5. Publicar en Supabase** y revisa las diferencias. Solo tras confirmar se envía el cambio del catálogo junto con los registros recalculados. Las cuentas autorizadas para el área, la región o el punto tendrán acceso a sus guías. Espera la confirmación y comprueba la revisión.
5. Mantén JUNIN.CEDIS en las siguientes cargas de PDV LISTA. Si un Excel posterior lo omite, se te ofrecerá conservar la ficha. Si cancelas esa propuesta, se detiene la sustitución de la lista.

## Verificar la cuenta

- En **Usuarios → Editar alcance** comprueba que la cuenta esté activa y tenga el rol **ENCARGADO**, el permiso **Ver** en **Gestión de guías V2** y el nombre exacto de Junín del catálogo. Por ejemplo, si el área de los PDV es Junín/胡宁, elige esa misma opción. Si necesita únicamente el CEDIS, asigna directamente JUNIN.CEDIS. No es necesario conceder toda la región.
- Cierra la sesión y vuelve a entrar con la cuenta del encargado. Usa **Actualizar** para leer la publicación más reciente. En **Resumen por PDV**, elige JUNIN.CEDIS. Pulsa una cifra para abrir el detalle o filtra por **Salidos del PDV** y **Cola larga**. El número de guías únicas incluye informativos y puede diferir del total operativo de la web.
- Si la ficha está autorizada y no hay casos visibles, se muestra un aviso. Pulsa **Limpiar** y revisa los archivos publicados. Las salidas requieren la operación Salida TR1/2 a destino desde JUNIN.CEDIS con siguiente parada Callao.SC. La vinculación no recupera filas que se hubieran excluido de las fuentes.
- No se muestran las fuentes, borradores locales ni controles del administrador en la vista del encargado. Si el permiso de módulo no se puede comprobar, el acceso se detiene. Revisa la conexión y los permisos del usuario.
- Se verificaron en Chromium la consulta, los filtros, el detalle, el cierre de sesión y la revocación del permiso al actualizar, con servicios simulados. Las reglas de alcance se ensayaron en una base local. Falta la comprobación en Windows y con la cuenta real.

## Cargar las guías del día

1. **Sincronizar referencia** descarga la base, el catálogo y la revisión compartida. Hazlo la primera vez o cuando la referencia esté desactualizada. Puedes reutilizar la referencia guardada si sigue vigente.
2. **Elegir archivos** abre las tarjetas de PDV Lista, Exportación, Track Break y Despachos Ayer. Con solo elegir un Excel aparecerá **Seleccionado**. Puedes actualizar una sola fuente. Las demás conservan sus propios datos y fechas. Si usas **Complementar Exportación**, procesa el complemento por separado.
3. **Procesar en esta PC** lee los Excel seleccionados uno por uno, calcula las diferencias y abre el análisis local. Para Track Break, elige las regiones en la ventana que aparece y confirma. Si prefieres revisar las fuentes antes de calcular, puedes usar **Preparar seleccionados en PC** y después el paso 3.
4. Revisa el resumen y el detalle. Cierra la ventana de análisis y pulsa **Guardar local** para conservar la referencia y el borrador cifrados en esta PC. Espera la confirmación de guardado antes de salir. Si vuelves a abrir la aplicación, pulsa el paso 3 para reconstruir el análisis desde los datos guardados.
5. **Publicar en Supabase** se habilita cuando hay cambios procesados y guardados, sin otra publicación o revisión pendiente. Revisa las altas, los cambios y los retiros antes de confirmar. La aplicación comprueba la revisión remota y transmite las diferencias por bloques. Espera la confirmación con la nueva revisión.

La lectura, el cálculo y el guardado local de las fuentes no envían datos a Supabase. Para reducir el uso de memoria, la tabla compartida se abre con **Ver tabla publicada**. Úsala para consultar lo compartido, los comentarios o los cierres. **Ver análisis local** muestra el borrador. El inicio de sesión, la sincronización, la consulta de datos compartidos y la publicación necesitan conexión.

## Cómo comprobar cada carga

| Lo que ves | Qué significa |
| --- | --- |
| Seleccionado | El programa conoce el nombre del archivo. Falta leerlo. |
| Preparado o Procesado | Los datos nuevos ya están en memoria. La tarjeta indica la hora de Perú, el archivo y el número de filas. |
| Guardado local | El borrador quedó en esta PC. Falta publicar los cambios. |
| Sin cambios | Se leyó el Excel y coincidió con la base. La hora de la PC se actualiza. Puedes guardar esa revisión local. Si todo coincide, no hace falta publicar. |
| Publicado o Confirmado en Supabase | La aplicación recibió confirmación de la publicación. |
| Revisar o Por verificar | Lee el aviso en pantalla antes de repetir la operación. |

**Última lectura en PC** indica cuándo se leyó cada fuente en este equipo. **Supabase · última carga** indica la última publicación conocida de esa fuente. Es normal que la segunda fecha siga siendo la anterior mientras preparas, guardas o vuelves a leer datos idénticos.

## Actualizar Windows desde 1.4.0 o 1.5.0

1. Revisa cualquier publicación pendiente y guarda los Excel originales. Cierra la aplicación. Para poder volver a 1.4.0, conserva el instalador anterior y una copia privada de la carpeta `%LOCALAPPDATA%\pe.gestionguias.escritorio`, si existe. Los borradores antiguos se pueden leer en 1.6.0. La versión 1.4.0 no puede abrir las copias grandes guardadas con compresión desde 1.5.0.
2. Extrae el ZIP en Descargas. La carpeta interna se llama `GESTION_GUIAS_ESCRITORIO_V1.6.0`. Este paquete contiene el código fuente y el flujo de compilación. El ejecutable instalado se actualiza al ejecutar el instalador del paso 5.
3. Abre PowerShell en tu repositorio de escritorio, la carpeta que ya contiene `.git`. Comprueba con `git status` que estés en la rama main y hayas guardado tus otros cambios. Usa estas instrucciones si extrajiste el paquete con el nombre predeterminado.

```powershell
& {
$origen = Join-Path $HOME 'Downloads\GESTION_GUIAS_ESCRITORIO_V1.6.0_JUNIN\GESTION_GUIAS_ESCRITORIO_V1.6.0'
if (-not (Test-Path -LiteralPath '.git')) { throw 'Abre PowerShell en la raíz del repositorio de escritorio.' }
if ((git remote get-url origin) -notmatch 'anthonypmagno-alt/GESTI-N-DE-GUIAS-ESCRITORIO(\.git)?$') { throw 'Revisa el repositorio de destino.' }
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Revisa la rama y los cambios pendientes antes de copiar.' }
if ((Get-Content -LiteralPath (Join-Path $origen 'package.json') -Raw -ErrorAction Stop | ConvertFrom-Json).version -ne '1.6.0') { throw 'Revisa la carpeta del ZIP extraído.' }
Get-ChildItem -LiteralPath $origen -Force | Copy-Item -Destination . -Recurse -Force -ErrorAction Stop
(Get-Content package.json -Raw | ConvertFrom-Json).version
git status
npm.cmd test
}
```

4. Confirma que aparece 1.6.0 y que las pruebas terminan sin errores. Revisa los cambios antes de subirlos. Evita incluir Excel de operación, bases privadas, claves, instaladores o el ZIP.

```powershell
git add -- .github .gitignore web src-tauri tests sql package.json LEEME.md COMPILAR_WINDOWS.cmd
git diff --cached --stat
git commit -m "Desktop 1.6.0 - Alcance de Junín y consulta de encargados"
git push
```

5. Abre [GitHub Actions](https://github.com/anthonypmagno-alt/GESTI-N-DE-GUIAS-ESCRITORIO/actions) y selecciona **Compilar Gestión de Guías (Windows)** → **Run workflow** → **main**. Cuando termine en verde descarga **Gestion-Guias-Escritorio-Windows**, descomprime el artefacto y ejecuta el archivo terminado en `-setup.exe`. Es un instalador sin firma de editor. Si Windows lo bloquea, consulta con TI.
6. Abre la aplicación con la misma cuenta de Windows e inicia sesión como administrador. Comprueba que el título muestre **1.6.0**. Con el programa abierto también puedes verificar la versión desde PowerShell.

```powershell
Get-Process -Name 'gestion-guias-desktop' | Select-Object Path, FileVersion
```

## Si algo queda pendiente

- Durante el procesamiento local puedes cancelar. Revisa las tarjetas de los archivos que terminaron antes de la cancelación. Si hay un error en un Excel, quita la selección de ese archivo o elige uno correcto. Las fuentes ya preparadas quedan disponibles.
- Si la publicación se interrumpe, pulsa **Verificar publicación pendiente** antes de reintentar. Conserva los Excel y el borrador. **Eliminar carga pendiente** elimina los lotes temporales de esa solicitud.
- Si cambia la revisión compartida, conserva los Excel y resuelve primero cualquier envío pendiente. Una vez a salvo los originales, puedes descartar el borrador desactualizado, sincronizar y volver a procesar. **Descartar borrador local** elimina también los cambios de fuentes guardados en el borrador.
- Si Windows cierra la aplicación, anota qué archivo y qué etapa se mostraban. Abre el historial de confiabilidad con `perfmon /rel` y revisa el error de esa hora. El módulo con error y el código de excepción permiten investigar un cierre de la aplicación o de WebView2.

## Análisis del borrador

Los informativos se cuentan aparte de los operativos. Una guía puede tener más de un caso. Filtra por PDV, región, área, encargado, empleado, escaneo, categoría o prefijo de guía. **Recalcular tiempos** actualiza los umbrales sin volver a leer los Excel. El recálculo periódico de la tabla publicada empieza pausado.

## Descarga PDV

1. Ingresa como administrador. Abre **Descarga PDV**. Selecciona Exportación de guía de embarque y Monitoreo de entrada al puerto del nodo (Detalles) en formato .xlsx. Pulsa **Procesar en esta PC**. Puedes seleccionar varios archivos por fuente.
2. La base contiene una fila por Número de guía de Exportación. Para duplicados se prefiere la última actualización y, en empate, la última fila leída. Se busca la llegada válida más reciente en Monitoreo por número de guía. Se excluyen las guías que solo figuran en Monitoreo. Revisa **PDV distinto** antes de compartir fechas. El resumen conserva el Punto de entrega de Exportación.
3. El corte inicial es la hora de procesamiento en Perú. Modifícalo para calcular el tiempo de espera. Se conserva el estado de firma de Exportación al cambiar el corte. Las guías sin llegada, con fechas inconsistentes, firmadas o en devolución no entran en el promedio de pago de pendientes. Los tramos aplican 100% hasta 48 h, 90% hasta 72 h, 80% hasta 96 h, 70% hasta 120 h, 60% hasta 144 h, 50% hasta 168 h y 0% después.
4. Filtra y pulsa una cifra del resumen para ver las guías. Puedes pegar una lista, copiar, ver hasta 500 QR, descargar el Excel del detalle o un ZIP con un Excel por PDV. Sin marcas se exporta todo el detalle filtrado. Con **Guardar local** se reemplaza la copia anterior de esta cuenta en la PC. Usa **Abrir guardado local** para recuperarla.
5. **Usar fechas en Gestión V2** conecta las fechas con el filtro de días de esa sesión. **Publicar fechas de Gestión V2** es opcional. Tras confirmar, reemplaza las fechas compartidas con todas las llegadas válidas hasta el corte, incluso si el PDV difiere. Ignora los filtros. Usa la función existente v16_gestion_v2_descarga_pdv. El resumen y los Excel permanecen locales.

El módulo local funciona sin migraciones adicionales. Si la publicación general de la versión anterior falla con `unknown - unknown`, revisa el parche sql/17_CORREGIR_PUBLICACION_ESCRITORIO.sql. La versión de sql/13 incluida ya contiene la corrección. No repitas migraciones ya instaladas.

## Solo para instalaciones nuevas o incompletas de Supabase

La lectura, la clasificación y el cálculo de diferencias se hacen en tu PC. Solo al confirmar se envían los cambios por bloques secuenciales y, si hay Exportación con Estatus de firma, la lista de guías firmadas. La base valida la revisión, reconstruye las fuentes y confirma los avisos en la misma transacción. Los administradores pueden guardar comentarios y tarjetas en una cola local y enviarlos con Publicar revisiones.

1. Antes de actualizar, termina o descarta cualquier transferencia pendiente en la versión anterior. Guarda los Excel originales. Si tienes revisiones antiguas con notificaciones, resuélvelas en la versión anterior o vuelve a guardarlas en la nueva para preparar sus tarjetas.
2. En el SQL Editor de tu proyecto de Gestión, ejecuta **sql/14_VERIFICAR_DESKTOP.sql**. Si ya aparecen las cinco funciones con los permisos indicados, conserva la instalación. Si faltan, revisa y ejecuta primero **sql/13_DESKTOP_PUBLICACION_INCREMENTAL.sql** sobre el esquema compatible.
3. Debe estar instalado el módulo web de Atenciones PDV con **01_ATENCIONES_PDV.sql** de la V18.45 y la función pdv-atenciones. Conserva la instalación existente.
4. Ejecuta **sql/15_DESKTOP_PDV.sql** una vez. Crea tres funciones para el escritorio sin modificar las de la web. Si falta una dependencia, revisa el mensaje y ejecuta el archivo completo después de resolverla. Verifica con **sql/16_VERIFICAR_PDV.sql**. Deben aparecer tres filas, todas con autenticado verdadero y anónimo falso. No hace falta volver a desplegar la Edge Function.
5. Antes de usar producción, valida en un proyecto de pruebas una guía con notificación, una que figure firmada en la siguiente carga y una publicación con revisión desactualizada. Las pruebas automáticas locales simulan Supabase.

## Alcance y validación

- **Ver tabla publicada** consulta la publicación compartida y conserva las revisiones administrativas locales superpuestas. El análisis del borrador está separado y omite comentarios y cierres de la publicación. Su Excel incluye resumen y detalle filtrados. El ZIP genera un PDF y un Excel con QR por PDV. Se limita a 1.500 pares guía/PDV por generación para contener el uso de memoria.
- La sesión, la consulta compartida, la sincronización inicial y la publicación requieren conexión. Después de sincronizar, la preparación y el análisis de las fuentes operativas se realizan localmente. Las acciones explícitas de comentarios administrativos, catálogo, Consulta desde Excel y otros componentes usan funciones propias y pueden requerir conexión. Publica o resuelve las revisiones de gestión pendientes antes de publicar fuentes.
- El cálculo se ejecuta en JavaScript en segundo plano. Rust y SQLite proporcionan un índice auxiliar de búsqueda separado de la tabla publicada. El programa puede filtrar con JavaScript si el índice no está disponible. La reducción de transferencia depende de cuántas filas cambien. El servidor sigue reconstruyendo las matrices completas. No se garantiza una velocidad concreta.
- Las pruebas JavaScript de lectura y clasificación usan 14.000 guías y 2.000 filas de Tracking sintéticas. La muestra de consolidación produjo 11.600 registros iguales al motor de Gestión V2. También se probaron complemento, cabeceras, regiones, casos por PDV, guardado explícito, bloqueo de revisión y recuperación simulada de resultados inciertos.
- En la prueba de lectura de 24.155 filas de Exportación y 27.705 de Track Break, los dos lectores entregaron los mismos valores operativos. La interfaz se probó con servicios simulados en Chromium. También se verificaron la cancelación, la selección de regiones, la detección de un archivo sin cambios, el guardado y la reapertura. Los Excel de operación no están en este paquete.
- Queda validar el instalador, Rust, DPAPI, WebView2, descargas y rendimiento en Windows. No se ejecutó SQL ni se publicó información real. Compara con la web usando las mismas fuentes y hora de cálculo. Prueba con un grupo pequeño y revisa los QR. Evita publicar en producción solo para probar.
