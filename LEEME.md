# Gestión de Guías V2 · Escritorio 1.2.0

Piloto de procesamiento local para administradores. Base de escritorio 1.1.0 con las reglas de Gestión V2 web V18.36.

## Actualizar desde 1.1

Con las cinco funciones de escritorio 1.1 ya instaladas en Supabase, esta versión no requiere ejecutar SQL ni desplegar nuevas Edge Functions. La carpeta sql conserva los dos archivos originales para referencia. El módulo Descarga PDV y su gestión de versiones no cambian.

1. Verifica las publicaciones pendientes antes de actualizar. Conserva tus Excel originales y el instalador anterior. Cierra la aplicación.
2. Descomprime el paquete en otra carpeta. Copia el contenido de la carpeta interna GESTION_GUIAS_ESCRITORIO_V1.2.0 en tu repositorio privado de escritorio. Deben quedar package.json, web, src-tauri, tests, sql y .github en la raíz del repositorio. Reemplaza los archivos coincidentes y conserva .git. Evita copiar Excel operativos, bases locales, claves, instaladores o el propio ZIP al repositorio.
3. Abre PowerShell en esa raíz, revisa los archivos con git status y ejecuta los siguientes comandos.

```powershell
git status
git add -- .github .gitignore web src-tauri tests sql package.json LEEME.md COMPILAR_WINDOWS.cmd
git diff --cached --stat
git commit -m "Desktop 1.2 - procesamiento local y guardado manual"
git push
```

4. En GitHub, abre Actions → Compilar Gestión de Guías (Windows) → Run workflow → main. Cuando finalice en verde descarga Gestion-Guias-Escritorio-Windows, descomprime el artefacto y ejecuta el archivo terminado en -setup.exe. Este ZIP contiene el código fuente. La compilación del instalador requiere Windows y el flujo incluido, o los requisitos Tauri 2, Node LTS, Rust MSVC, Windows SDK y C++ Build Tools para compilar localmente. El piloto no tiene firma de editor. Si Windows bloquea la instalación, consulta con TI.
5. Inicia sesión con tu administrador. La aplicación conserva el identificador y el espacio SQLite cifrado por DPAPI de Windows de la versión 1.1. Usa la misma cuenta de Windows y protege el acceso a tu equipo.

## Operación diaria

1. **Sincronizar referencia** descarga las fuentes, el catálogo y la revisión compartida para preparar el cálculo de diferencias. La primera descarga puede tardar. Puedes reutilizar una referencia guardada mientras sea vigente. Si vienes de 1.1 con un borrador pendiente, resuélvelo antes de sustituir la referencia.
2. **Elegir archivos** te lleva al panel de carga. Selecciona los Excel y pulsa **Preparar archivos en este equipo**. Se conservan las fuentes sin reemplazo. Para añadir guías sin sustituir Exportación, usa Complementar Exportación. Al reemplazar Tracking comprueba las regiones seleccionadas. Revisa el cuadro de cambios de fuentes.
3. **Procesar información** abre el análisis local. Muestra las guías con casos clasificados. Los informativos se cuentan aparte de los operativos y una guía puede tener más de un caso. Filtra por PDV, región, área, encargado, empleado, escaneo, categoría o prefijo de guía. Para ver solo brecha en el PDV elige ese filtro de casos. Usa Recalcular tiempos para actualizar los umbrales sin volver a consolidar las fuentes sin cambios. La actualización periódica de la tabla principal comienza pausada y se puede activar.
4. **Guardar local** conserva la referencia y el borrador en SQLite cifrado. Puedes guardar antes de procesar. Los cambios sin guardar permanecen en memoria y se pueden perder al cerrar la aplicación. Después de abrir un borrador guardado vuelve a procesar para reconstruir el análisis en memoria. Descartar borrador elimina sus cambios, incluidos los guardados, y mantiene la última referencia guardada.
5. **Publicar a Supabase** requiere el borrador guardado y procesado. Comprueba altas, cambios, retiros y fuentes antes de confirmar. La aplicación valida la revisión del servidor y envía el plan incremental de 1.1. Si la referencia antigua carece de los registros de comparación, los consulta al publicar. En caso de conflicto conserva los Excel y el borrador. Una vez resuelta cualquier publicación pendiente, descarta el borrador obsoleto, sincroniza y vuelve a preparar los Excel correctos. Si la respuesta se interrumpe, usa Verificar publicación antes de reintentar. Eliminar carga pendiente descarta los lotes temporales de esa solicitud y conserva el borrador local.

## Alcance y validación

- La tabla principal consulta la publicación compartida y conserva las revisiones administrativas locales superpuestas. El análisis del borrador está separado y omite comentarios y cierres de la publicación. Su Excel incluye resumen y detalle filtrados. El ZIP genera un PDF y un Excel con QR por PDV. Se limita a 1.500 pares guía/PDV por generación para contener el uso de memoria.
- La sesión, la consulta compartida, la sincronización inicial y la publicación requieren conexión. Después de sincronizar, la preparación y el análisis de las fuentes operativas se realizan localmente. Las acciones explícitas de comentarios administrativos, catálogo, Consulta desde Excel y otros componentes mantienen el comportamiento de 1.1. Publica o resuelve las revisiones de gestión pendientes antes de publicar fuentes.
- El cálculo se ejecuta en JavaScript en segundo plano. Rust y SQLite proporcionan un índice auxiliar de búsqueda separado de la tabla publicada. El programa puede filtrar con JavaScript si el índice no está disponible. La reducción de transferencia depende de cuántas filas cambien. El servidor sigue reconstruyendo las matrices completas. No se garantiza una velocidad concreta.
- Las pruebas JavaScript de lectura y clasificación usan 14.000 guías y 2.000 filas de Tracking sintéticas. La muestra de consolidación produjo 11.600 registros idénticos al motor anterior. También se probaron complemento, cabeceras, regiones, casos por PDV, guardado explícito, bloqueo de revisión y recuperación simulada de resultados inciertos.
- Queda validar el instalador, Rust, DPAPI, WebView2, descargas y rendimiento en Windows. No se ejecutó SQL ni se publicó información real. Compara con la web usando las mismas fuentes y hora de cálculo. Prueba con un grupo pequeño y revisa los QR. Evita publicar en producción solo para probar.
