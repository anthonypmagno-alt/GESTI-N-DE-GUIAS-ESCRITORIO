fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["indexar_guias", "buscar_guias", "limpiar_indice","indexar_borrador","buscar_borrador","limpiar_borrador", "workspace_leer", "workspace_guardar"])
    )).expect("No se pudo generar la configuración de Tauri");
}
