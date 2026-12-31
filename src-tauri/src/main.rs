#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod workspace;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, time::Instant};
use tauri::{AppHandle, Manager};

const SCHEMA: &str = "PRAGMA temp_store=MEMORY;
PRAGMA journal_mode=MEMORY;
CREATE TABLE guias(guia TEXT NOT NULL, pdv TEXT NOT NULL, PRIMARY KEY(guia,pdv)) WITHOUT ROWID;
CREATE INDEX guias_por_pdv ON guias(pdv,guia);";
const MAX_PARES: usize = 500_000;
const MAX_RESULTADOS: usize = 200_000;

#[derive(Debug, Deserialize)]
struct IndexRow { guia: String, pdv: String }
#[derive(Serialize)]
struct Stats { guias: usize, pares: usize, ms: u64 }
#[derive(Serialize)]
struct SearchResult { guias: Vec<String>, ms: u64 }
#[derive(Default)]
struct LocalIndex { generation: u64, conn: Option<Connection> }
#[derive(Default)]
struct IndexState(Mutex<LocalIndex>);

fn err(e: impl std::fmt::Display) -> String { e.to_string() }
fn norm(value: &str) -> String { value.trim().to_uppercase() }
fn validate_term(term: &str) -> Result<(), String> {
    if term.len() > 256 || term.chars().any(char::is_control) {
        Err("Valor demasiado largo o con caracteres de control.".into())
    } else { Ok(()) }
}
fn build_index(rows: Vec<IndexRow>) -> Result<(Connection, Stats), String> {
    let start = Instant::now();
    if rows.len() > MAX_PARES { return Err("El índice supera 500,000 asociaciones. Divide la consulta.".into()); }
    let mut conn = Connection::open_in_memory().map_err(err)?;
    conn.execute_batch(SCHEMA).map_err(err)?;
    {
        let tx = conn.transaction().map_err(err)?;
        {
            let mut stmt = tx.prepare_cached("INSERT OR IGNORE INTO guias(guia,pdv) VALUES (?1,?2)").map_err(err)?;
            for row in rows {
                let guia = norm(&row.guia);
                let pdv = norm(&row.pdv);
                if guia.is_empty() { continue; }
                validate_term(&guia)?;
                validate_term(&pdv)?;
                stmt.execute(params![guia, pdv]).map_err(err)?;
            }
        }
        tx.commit().map_err(err)?;
    }
    let guias: i64 = conn.query_row("SELECT COUNT(DISTINCT guia) FROM guias",[],|r|r.get(0)).map_err(err)?;
    let pares: i64 = conn.query_row("SELECT COUNT(*) FROM guias",[],|r|r.get(0)).map_err(err)?;
    Ok((conn,Stats{guias:guias as usize,pares:pares as usize,ms:start.elapsed().as_millis() as u64}))
}
// Use parameter-bound prefix ranges; the primary key and pdv index serve the queries.
fn search(conn: &Connection, prefijo: &str, pdv: &str) -> Result<SearchResult,String> {
    let start = Instant::now();
    let prefix = norm(prefijo); let pdv = norm(pdv);
    validate_term(&prefix)?; validate_term(&pdv)?;
    if prefix.is_empty() && pdv.is_empty() { return Err("Indica un prefijo de guía o PDV.".into()); }
    let upper = format!("{}\u{10ffff}",prefix);
    let mut guias = Vec::new();
    if pdv.is_empty() {
        let mut stmt = conn.prepare_cached("SELECT DISTINCT guia FROM guias WHERE guia>=?1 AND guia<?2 ORDER BY guia LIMIT 200001").map_err(err)?;
        let rows = stmt.query_map(params![prefix,upper],|r|r.get::<_,String>(0)).map_err(err)?;
        for row in rows { guias.push(row.map_err(err)?); }
    } else if prefix.is_empty() {
        let mut stmt = conn.prepare_cached("SELECT guia FROM guias WHERE pdv=?1 ORDER BY guia LIMIT 200001").map_err(err)?;
        let rows = stmt.query_map(params![pdv],|r|r.get::<_,String>(0)).map_err(err)?;
        for row in rows { guias.push(row.map_err(err)?); }
    } else {
        let mut stmt = conn.prepare_cached("SELECT guia FROM guias WHERE pdv=?1 AND guia>=?2 AND guia<?3 ORDER BY guia LIMIT 200001").map_err(err)?;
        let rows = stmt.query_map(params![pdv,prefix,upper],|r|r.get::<_,String>(0)).map_err(err)?;
        for row in rows { guias.push(row.map_err(err)?); }
    }
    if guias.len()>MAX_RESULTADOS {return Err("Hay demasiadas coincidencias; precisa el prefijo o el PDV.".into());}
    Ok(SearchResult{guias,ms:start.elapsed().as_millis() as u64})
}

#[tauri::command]
async fn indexar_guias(app: AppHandle,generation:u64,rows:Vec<IndexRow>)->Result<Stats,String>{
    {
        let state=app.state::<IndexState>();
        let mut index=state.0.lock().map_err(err)?;
        if generation<=index.generation{return Err("Índice reemplazado; vuelve a buscar.".into());}
        index.generation=generation;index.conn=None;
    }
    let (conn,stats)=tauri::async_runtime::spawn_blocking(move||build_index(rows)).await.map_err(err)??;
    let state=app.state::<IndexState>();
    let mut index=state.0.lock().map_err(err)?;
    if index.generation!=generation{return Err("Índice cancelado; los datos cambiaron.".into());}
    index.conn=Some(conn);Ok(stats)
}
#[tauri::command]
async fn buscar_guias(app:AppHandle,generation:u64,prefijo:String,pdv:String)->Result<SearchResult,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let state=app.state::<IndexState>();
        let index=state.0.lock().map_err(err)?;
        if index.generation!=generation{return Err("Índice desactualizado.".into());}
        search(index.conn.as_ref().ok_or("Índice no preparado.")?,&prefijo,&pdv)
    }).await.map_err(err)?
}
#[tauri::command]
fn limpiar_indice(app:AppHandle,generation:u64)->Result<(),String>{
    let state=app.state::<IndexState>();let mut index=state.0.lock().map_err(err)?;
    if generation>=index.generation {index.generation=generation;index.conn=None;}
    Ok(())
}
#[derive(Default)]
struct DraftIndexState(Mutex<LocalIndex>);
#[tauri::command]
async fn indexar_borrador(app: AppHandle,generation:u64,rows:Vec<IndexRow>)->Result<Stats,String>{
    {
        let state=app.state::<DraftIndexState>();
        let mut index=state.0.lock().map_err(err)?;
        if generation<=index.generation{return Err("Índice reemplazado; vuelve a buscar.".into());}
        index.generation=generation;index.conn=None;
    }
    let (conn,stats)=tauri::async_runtime::spawn_blocking(move||build_index(rows)).await.map_err(err)??;
    let state=app.state::<DraftIndexState>();
    let mut index=state.0.lock().map_err(err)?;
    if index.generation!=generation{return Err("Índice cancelado; los datos cambiaron.".into());}
    index.conn=Some(conn);Ok(stats)
}
#[tauri::command]
async fn buscar_borrador(app:AppHandle,generation:u64,prefijo:String,pdv:String)->Result<SearchResult,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let state=app.state::<DraftIndexState>();
        let index=state.0.lock().map_err(err)?;
        if index.generation!=generation{return Err("Índice desactualizado.".into());}
        search(index.conn.as_ref().ok_or("Índice no preparado.")?,&prefijo,&pdv)
    }).await.map_err(err)?
}
#[tauri::command]
fn limpiar_borrador(app:AppHandle,generation:u64)->Result<(),String>{
    let state=app.state::<DraftIndexState>();let mut index=state.0.lock().map_err(err)?;
    if generation>=index.generation {index.generation=generation;index.conn=None;}
    Ok(())
}
fn main(){
    tauri::Builder::default()
        .manage(IndexState::default())
        .manage(DraftIndexState::default())
        .invoke_handler(tauri::generate_handler![indexar_guias,buscar_guias,limpiar_indice,indexar_borrador,buscar_borrador,limpiar_borrador,workspace::workspace_leer,workspace::workspace_guardar])
        .setup(|app|{
            tauri::WebviewWindowBuilder::new(app,"main",tauri::WebviewUrl::App("gestion-v2.html".into()))
              .title("Gestión de Guías V2 | Escritorio 1.6.0")
              .inner_size(1450.0,900.0).min_inner_size(900.0,600.0)
              .on_navigation(|url|{
                let local_tauri=url.scheme()=="tauri"&&url.host_str()==Some("localhost");
                let local_windows=matches!(url.scheme(),"http"|"https")&&url.host_str()==Some("tauri.localhost");
                local_tauri||local_windows||url.as_str()=="about:blank"||url.as_str()=="about:srcdoc"
              })
              .build()?;
            Ok(())
        })
        .run(tauri::generate_context!()).expect("No se pudo iniciar Gestión de Guías");
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn indexa_y_busca(){
        let mut rows=(0..14000).map(|i|IndexRow{guia:format!("JPE{:012}",i),pdv:format!("PDV-{:02}",i%50)}).collect::<Vec<_>>();
        rows.push(IndexRow{guia:"JPE000000000001".into(),pdv:"PDV-01".into()});
        rows.push(IndexRow{guia:"JPE000000000001".into(),pdv:"JUN-04".into()});
        let (conn,stats)=build_index(rows).unwrap();
        assert_eq!(stats.guias,14000);assert_eq!(stats.pares,14001);
        assert_eq!(search(&conn,"","PDV-01").unwrap().guias.len(),280);
        assert_eq!(search(&conn,"JPE000000000001","JUN-04").unwrap().guias,vec!["JPE000000000001"]);
        assert_eq!(search(&conn,"JPE000000000001","").unwrap().guias.len(),1);
        assert!(search(&conn,"","").is_err());assert!(search(&conn,"%' OR 1=1 --","").unwrap().guias.is_empty());
    }
}
