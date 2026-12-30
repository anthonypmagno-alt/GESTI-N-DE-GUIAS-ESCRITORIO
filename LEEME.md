# Gestión de Guías V2 · Escritorio 1.4.0

Esta edición de Gestión V2 está pensada para el administrador de Windows. Los encargados y los PDV siguen usando la web. El análisis usa los rangos de V18.45 y reconoce Salida TR1/2 a destino de JUNIN.CEDIS hacia Callao.SC.

## Descarga PDV en escritorio 1.4.0

1. Ingresa como administrador. Abre **Descarga PDV**. Selecciona Exportación de guía de embarque y Monitoreo de entrada al puerto del nodo (Detalles) en formato .xlsx. Pulsa **Procesar en esta PC**. Puedes seleccionar varios archivos por fuente.
2. La base contiene una fila por Número de guía de Exportación. Para duplicados se prefiere la última actualización y, en empate, la última fila leída. Se busca la llegada válida más reciente en Monitoreo por número de guía. Se excluyen las guías que solo figuran en Monitoreo. Revisa **PDV distinto** antes de compartir fechas. El resumen conserva el Punto de entrega de Exportación.
3. El corte inicial es la hora de procesamiento en Perú. Modifícalo para calcular el tiempo de espera. Se conserva el estado de firma de Exportación al cambiar el corte. Las guías sin llegada, con fechas inconsistentes, firmadas o en devolución no entran en el promedio de pago de pendientes. Los tramos aplican 100% hasta 48 h, 90% hasta 72 h, 80% hasta 96 h, 70% hasta 120 h, 60% hasta 144 h, 50% hasta 168 h y 0% después.
4. Filtra y pulsa una cifra del resumen para ver las guías. Puedes pegar una lista, copiar, ver hasta 500 QR, descargar el Excel del detalle o un ZIP con un Excel por PDV. Sin marcas se exporta todo el detalle filtrado. Con **Guardar local** se reemplaza la copia anterior de esta cuenta en la PC. Usa **Abrir guardado local** para recuperarla.
5. **Usar fechas en Gestión V2** conecta las fechas con el filtro de días de esa sesión. **Publicar fechas de Gestión V2** es opcional. Tras confirmar, reemplaza las fechas compartidas con todas las llegadas válidas hasta el corte, incluso si el PDV difiere. Ignora los filtros. Usa la función existente v16_gestion_v2_descarga_pdv. El resumen y los Excel permanecen locales.

El módulo local funciona sin migraciones adicionales. Si la publicación general de la versión anterior falla con `unknown - unknown`, revisa el parche sql/17_CORREGIR_PUBLICACION_ESCRITORIO.sql. La versión de sql/13 incluida ya contiene la corrección. No repitas migraciones ya instaladas.

## Preparar Supabase para la publicación general de Gestión V2

La lectura, la clasificación y el cálculo de diferencias se hacen en tu PC. Solo al confirmar se envían los cambios por bloques secuenciales y, si hay Exportación con Estatus de firma, la lista de guías firmadas. La base valida la revisión, reconstruye las fuentes y confirma los avisos en la misma transacción. Los administradores pueden guardar comentarios y tarjetas en una cola local y enviarlos con Publicar revisiones.

1. Antes de actualizar, termina o descarta cualquier transferencia pendiente en la versión anterior. Guarda los Excel originales. Si tienes revisiones antiguas con notificaciones, resuélvelas en la versión anterior o vuelve a guardarlas en la nueva para preparar sus tarjetas.
2. En el SQL Editor de tu proyecto de Gestión, ejecuta **sql/14_VERIFICAR_DESKTOP.sql**. Si ya aparecen las cinco funciones con los permisos indicados, conserva la instalación. Si faltan, revisa y ejecuta primero **sql/13_DESKTOP_PUBLICACION_INCREMENTAL.sql** sobre el esquema compatible.
3. Debe estar instalado el módulo web de Atenciones PDV con **01_ATENCIONES_PDV.sql** de la V18.45 y la función pdv-atenciones. Conserva la instalación existente.
4. Ejecuta **sql/15_DESKTOP_PDV.sql** una vez. Crea tres funciones para el escritorio sin modificar las de la web. Si falta una dependencia, revisa el mensaje y ejecuta el archivo completo después de resolverla. Verifica con **sql/16_VERIFICAR_PDV.sql**. Deben aparecer tres filas, todas con autenticado verdadero y anónimo falso. No hace falta volver a desplegar la Edge Function.
5. Antes de usar producción, valida en un proyecto de pruebas una guía con notificación, una que figure firmada en la siguiente carga y una publicación con revisión desactualizada. Las pruebas automáticas locales simulan Supabase.

## Actualizar el escritorio desde 1.2 o 1.3

1. Verifica las publicaciones pendientes antes de actualizar. Conserva tus Excel originales y el instalador anterior. Cierra la aplicación.
2. Descomprime el paquete en otra carpeta. Copia el contenido de la carpeta interna GESTION_GUIAS_ESCRITORIO_V1.4.0 en tu repositorio privado de escritorio. Deben quedar package.json, web, src-tauri, tests, sql y .github en la raíz del repositorio. Reemplaza los archivos coincidentes y conserva .git. Evita copiar Excel operativos, bases locales, claves, instaladores o el propio ZIP al repositorio.
3. Abre PowerShell en esa raíz, revisa los archivos con git status y ejecuta los siguientes comandos.

```powershell
git status
npm.cmd test
git add -- .github .gitignore web src-tauri tests sql package.json LEEME.md COMPILAR_WINDOWS.cmd
git diff --cached --stat
git commit -m "Desktop 1.4 - Descarga PDV local"
git push
```

4. En GitHub, abre Actions → Compilar Gestión de Guías (Windows) → Run workflow → main. Cuando finalice en verde descarga Gestion-Guias-Escritorio-Windows, descomprime el artefacto y ejecuta el archivo terminado en -setup.exe. Este ZIP contiene el código fuente. La compilación del instalador requiere Windows y el flujo incluido, o los requisitos Tauri 2, Node LTS, Rust MSVC, Windows SDK y C++ Build Tools para compilar localmente. El piloto no tiene firma de editor. Si Windows bloquea la instalación, consulta con TI.
5. Inicia sesión con tu administrador. La aplicación conserva el identificador y el espacio SQLite cifrado por DPAPI de Windows de la versión 1.1. Usa la misma cuenta de Windows y protege el acceso a tu equipo.

## Operación diaria

1. **Sincronizar referencia** descarga las fuentes, el catálogo y la revisión compartida para preparar el cálculo de diferencias. La primera descarga puede tardar. Puedes reutilizar una referencia guardada mientras sea vigente. Si vienes de 1.1 con un borrador pendiente, resuélvelo antes de sustituir la referencia.
2. **Elegir archivos** te lleva al panel de carga. Selecciona los Excel y pulsa **Preparar archivos en este equipo**. Se conservan las fuentes sin reemplazo. Para añadir guías sin sustituir Exportación, usa Complementar Exportación. Al reemplazar Tracking comprueba las regiones seleccionadas. Revisa el cuadro de cambios de fuentes.
3. **Procesar y comparar en esta PC** abre el análisis local. Muestra las guías con casos clasificados. Los informativos se cuentan aparte de los operativos y una guía puede tener más de un caso. Filtra por PDV, región, área, encargado, empleado, escaneo, categoría o prefijo de guía. Para ver solo brecha en el PDV elige ese filtro de casos. Usa Recalcular tiempos para actualizar los umbrales sin volver a consolidar las fuentes sin cambios. La actualización periódica de la tabla principal comienza pausada y se puede activar.
4. **Guardar local** conserva la referencia y el borrador en SQLite cifrado. Puedes guardar antes de procesar. Los cambios sin guardar permanecen en memoria y se pueden perder al cerrar la aplicación. Después de abrir un borrador guardado vuelve a procesar para reconstruir el análisis en memoria. Descartar borrador elimina sus cambios, incluidos los guardados, y mantiene la última referencia guardada.
5. **Publicar cambios preparados** requiere el borrador guardado y procesado. Comprueba altas, cambios, retiros y fuentes antes de confirmar. La aplicación valida la revisión del servidor y envía el plan incremental de 1.1. Si falta la referencia completa, debes sincronizar antes de procesar. Cada cambio de fuente invalida el cálculo anterior. En caso de conflicto conserva los Excel y el borrador. Una vez resuelta cualquier publicación pendiente, descarta el borrador obsoleto, sincroniza y vuelve a preparar los Excel correctos. Si la respuesta se interrumpe, usa Verificar publicación antes de reintentar. Eliminar carga pendiente descarta los lotes temporales de esa solicitud y conserva el borrador local.

## Alcance y validación

- La tabla principal consulta la publicación compartida y conserva las revisiones administrativas locales superpuestas. El análisis del borrador está separado y omite comentarios y cierres de la publicación. Su Excel incluye resumen y detalle filtrados. El ZIP genera un PDF y un Excel con QR por PDV. Se limita a 1.500 pares guía/PDV por generación para contener el uso de memoria.
- La sesión, la consulta compartida, la sincronización inicial y la publicación requieren conexión. Después de sincronizar, la preparación y el análisis de las fuentes operativas se realizan localmente. Las acciones explícitas de comentarios administrativos, catálogo, Consulta desde Excel y otros componentes usan funciones propias y pueden requerir conexión. Publica o resuelve las revisiones de gestión pendientes antes de publicar fuentes.
- El cálculo se ejecuta en JavaScript en segundo plano. Rust y SQLite proporcionan un índice auxiliar de búsqueda separado de la tabla publicada. El programa puede filtrar con JavaScript si el índice no está disponible. La reducción de transferencia depende de cuántas filas cambien. El servidor sigue reconstruyendo las matrices completas. No se garantiza una velocidad concreta.
- Las pruebas JavaScript de lectura y clasificación usan 14.000 guías y 2.000 filas de Tracking sintéticas. La muestra de consolidación produjo 11.600 registros iguales al motor de Gestión V2. También se probaron complemento, cabeceras, regiones, casos por PDV, guardado explícito, bloqueo de revisión y recuperación simulada de resultados inciertos.
- Queda validar el instalador, Rust, DPAPI, WebView2, descargas y rendimiento en Windows. No se ejecutó SQL ni se publicó información real. Compara con la web usando las mismas fuentes y hora de cálculo. Prueba con un grupo pequeño y revisa los QR. Evita publicar en producción solo para probar.
