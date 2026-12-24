@echo off
cd /d "%~dp0"
where cargo >nul 2>&1 || (echo Instala Rust y Microsoft C++ Build Tools segun LEEME.md. & pause & exit /b 1)
where npm.cmd >nul 2>&1 || (echo Instala Node.js LTS. & pause & exit /b 1)
call npm.cmd install || goto :error
call npm.cmd test || goto :error
cargo test --manifest-path src-tauri\Cargo.toml || goto :error
call npm.cmd run build:windows || goto :error
echo.
echo Instalador en src-tauri\target\release\bundle\nsis
pause
exit /b 0
:error
echo Fallo la compilacion. Copia el mensaje de error para revisarlo.
pause
exit /b 1
