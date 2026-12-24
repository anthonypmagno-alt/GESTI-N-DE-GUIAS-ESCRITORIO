# Gestión de Guías V2 · Escritorio 1.0.0 (piloto)
Base: PENALIDADES-main (8).zip, compilación web V18.36.

## Qué contiene
- Aplicación Windows de 64 bits (Tauri 2 / WebView2). Se conserva la interfaz de Gestión de Guías V2, Consulta desde Excel y Catálogo de comentarios.
- Lectura de Excel y clasificación inicial/periódica de brecha y cola larga en Web Workers separados; conserva las reglas de V18.36 y el modo automático/pausado. El procesamiento de fuentes que ya tenía un worker en V18.36 se conserva. Si falla la creación de un worker, se conserva el mecanismo web.
- Búsqueda rápida adicional en el detalle mediante un índice SQLite en memoria (Rust). Escribe un PDV exacto o el inicio del número de guía; permite aplicar las coincidencias al filtro de lista existente. Los otros filtros se mantienen. El índice solo contiene guía y PDV de registros ya autorizados, se invalida al actualizar datos y se limpia al cerrar sesión. No se guarda una base de guías en disco.
- Misma autenticación Supabase, misma publicación y comentarios, mismas fuentes y RPC existentes. No hay que ejecutar SQL ni desplegar funciones ni sustituir archivos del sitio actual. Se usa la clave pública del cliente, nunca una clave service_role. Se conserva la verificación de publicación existente. El programa necesita internet para iniciar sesión, leer y publicar. Los archivos Excel se leen localmente.
- Reportes QR, Excel, PDF/ZIP y tarjeta conservados del sitio; QR generado localmente. Se deben comprobar impresión, descarga, portapapeles, publicación y sincronización con una sesión real en Windows antes de usarlo en producción.
- Alcance de la prueba: solo rol administrador existente. Los demás roles deben usar la plataforma web sin cambios. Otros módulos (Facturación, Penalidades, Cierre, Calendario, Descarga PDV como módulo independiente, etc.) quedan en la web. No se altera el alcance autorizado desde Supabase, el programa no agrega ningún permiso nuevo.
- Los cálculos operativos siguen en JavaScript en un worker, no se han reescrito en Rust. SQLite optimiza la búsqueda rápida nueva, no todos los filtros existentes. El objetivo de esta primera prueba es mejorar fluidez; no se promete una reducción concreta de tiempo. La publicación sigue dependiendo de conexión, servidor, tamaño de datos y de los lotes actuales.

## A. Compilar un instalador sin instalar Rust en tu PC (recomendado)
1. Descomprime el ZIP. Crea un repositorio **privado, vacío y separado** de PENALIDADES en tu cuenta de GitHub, por ejemplo GESTION-GUIAS-ESCRITORIO. No añadas README ni licencia al crear el repositorio.
2. En PowerShell abierto en la carpeta que contiene package.json, verifica que tienes Git:
   ```powershell
   git --version
   ```
   Si no se reconoce, instala Git for Windows desde https://git-scm.com/download/win y abre una nueva terminal.
3. Sube el código completo al nuevo repositorio (incluye .github/workflows; NO subas el ZIP ni los Excel operativos). Sustituye TU-USUARIO por tu usuario real:
   ```powershell
   git init
   git add .
   git commit -m "Gestion de Guias Escritorio 1.0"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/GESTION-GUIAS-ESCRITORIO.git
   git push -u origin main
   ```
   Si Git solicita nombre y correo, configura la identidad que usas en GitHub. Si solicita inicio de sesión, completa el acceso mediante Git Credential Manager. Alternativamente usa GitHub Desktop para publicar la carpeta como repositorio privado.
4. En GitHub, abre Actions → Compilar Gestión de Guías (Windows) → Run workflow → Run workflow (rama main). Si Actions está desactivado, actívalo solo para este repositorio. GitHub compilará en un runner Windows y realizará las pruebas automáticas. No se necesitan secretos de Supabase.
5. Cuando la ejecución esté en verde, abre su sección Artifacts y descarga Gestion-Guias-Escritorio-Windows. Descomprime el artefacto y ejecuta el archivo *-setup.exe generado por tu repositorio. Se instala para el usuario actual. No desactives la protección de Windows; esta primera compilación no tiene firma de editor. Si una política de la empresa impide ejecutarlo, solicita la autorización de TI o firma de código.
6. Si hay un error de compilación, conserva el log exacto de la etapa que falló y compártelo para corregirlo. El ZIP contiene código fuente, **no** incluye un .exe ya compilado.

## B. Compilar desde tu propia PC (alternativa)
Requiere Windows 10/11 x64, Node.js LTS (ya tenías Node/npm), Microsoft C++ Build Tools con "Desktop development with C++" y Windows SDK, Rust estable MSVC y WebView2 Runtime.
- Documentación oficial: https://v2.tauri.app/start/prerequisites/
- Instala Rust desde https://rustup.rs/ y abre PowerShell de nuevo. Ejecuta:
   ```powershell
   rustc --version
   cargo --version
   npm.cmd --version
   npm.cmd install
   npm.cmd test
   cargo test --manifest-path src-tauri/Cargo.toml
   npm.cmd run build:windows
   ```
   El instalador queda en src-tauri/target/release/bundle/nsis/.
   También puedes ejecutar COMPILAR_WINDOWS.cmd después de instalar los requisitos.
- No uses npm global ni cambies la política de ejecución de PowerShell. La aplicación usa dependencias semver de Tauri 2; la primera compilación generará locks de npm/Cargo, conviene incorporarlos al repositorio después de la primera compilación exitosa para fijar las versiones.

## C. Prueba controlada
1. Entra con tu usuario administrador actual. Comprueba que el resumen y los totales coinciden con la edición web en el mismo momento y con las mismas fuentes.
2. Desde Actualizar comprueba que los datos compartidos se leen correctamente. Prueba diferentes celdas del resumen. Busca en el panel SQLite; verifica el resultado por guía, PDV y combinación.
3. Prueba una selección pequeña: descargar Excel, generar PDF/ZIP por PDV, tarjeta y copia al portapapeles. Verifica sus filtros y los QR.
4. Lee un archivo de Exportación y uno de Tracking (idealmente 14.000 y 2.000 guías). Compara tiempo de lectura, selección de celdas y respuesta mientras está activo el cálculo automático. Prueba Pausar/Recalcular.
5. **No publiques nuevos datos solo para probar.** La publicación usa el mismo proyecto operativo y es real. Cuando corresponda una actualización real, prepara las fuentes, revisa la previsualización, confirma una sola publicación y verifica desde un navegador con una cuenta de Encargado/PDV que tiene acceso a los casos. Verifica también los comentarios.
6. Si cierras sesión o desinstalas el piloto, la plataforma web sigue disponible. La desinstalación no revierte publicaciones realizadas en Supabase.

## D. Estado de pruebas
- Probado aquí: sintaxis de scripts, comparación de clasificación en un entorno JavaScript simulado con la V18.36 original (14.000 guías sintéticas y 2.000 casos de Tracking), múltiples roles; igualdad de lectura de 14.000 filas de Exportación, 2.000 de Tracking, catálogo y despachos; casos inválidos; un Excel real ya aportado de 8.250 filas (datos no incluidos). SQL del índice probado directamente en SQLite con 14.000 guías, consultas parametrizadas y selección mediante índices.
- Pendiente: compilación real Windows / Rust, ejecución de pruebas Rust, instalación, inicio de sesión en vivo, publicación real, impresión y descargas en WebView2, medición comparativa del rendimiento. No se han modificado registros en producción ni publicado en GitHub. Es una primera edición para validar, no una sustitución automática del portal.
