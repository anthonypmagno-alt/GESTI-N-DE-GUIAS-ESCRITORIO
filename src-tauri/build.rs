fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["indexar_guias", "buscar_guias", "limpiar_indice"])
    )).expect("No se pudo generar la configuración de Tauri");
}
