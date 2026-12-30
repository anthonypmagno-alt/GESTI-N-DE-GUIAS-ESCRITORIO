// Private, crash-safe local workspace. Only encrypted payloads are written to SQLite.
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const LIMIT: usize = 128 * 1024 * 1024;
const SCHEMA: &str = "PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS workspace(owner TEXT NOT NULL, section TEXT NOT NULL, version INTEGER NOT NULL, sealed BLOB NOT NULL, PRIMARY KEY(owner,section)) WITHOUT ROWID;";

#[derive(Serialize)]
pub struct Snapshot { version: i64, payload: Option<String> }
fn err(e: impl std::fmt::Display) -> String { e.to_string() }
fn check(owner: &str, section: &str) -> Result<(), String> {
    let bytes = owner.as_bytes();
    if bytes.len()!=36 || bytes.iter().enumerate().any(|(i,b)| if [8,13,18,23].contains(&i) {*b!=b'-'} else {!b.is_ascii_hexdigit()}) {
        return Err("Identidad local no válida.".into());
    }
    if !matches!(section,"fuentes"|"revisiones"|"descarga") {return Err("Sección no válida.".into());}
    Ok(())
}
fn path(app:&AppHandle)->Result<PathBuf,String>{
    let dir=app.path().app_local_data_dir().map_err(err)?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir.join("gestion-v11.sqlite3"))
}
fn open(path:&Path)->Result<Connection,String>{
    let conn=Connection::open(path).map_err(err)?;
    conn.busy_timeout(std::time::Duration::from_secs(5)).map_err(err)?;
    conn.execute_batch(SCHEMA).map_err(err)?;
    Ok(conn)
}
fn entropy(owner:&str, section:&str)->Vec<u8>{
    format!("gestion-guias-v11|akultekodxqmmfchxviq|{}|{}",owner,section).into_bytes()
}
#[cfg(target_os="windows")]
mod crypto{
    use std::{ffi::c_void, ptr};
    #[repr(C)] struct Blob{size:u32,data:*mut u8}
    #[link(name="crypt32")]
    extern "system" {
        fn CryptProtectData(input:*const Blob,description:*const u16,entropy:*const Blob,reserved:*mut c_void,prompt:*mut c_void,flags:u32,output:*mut Blob)->i32;
        fn CryptUnprotectData(input:*const Blob,description:*mut *mut u16,entropy:*const Blob,reserved:*mut c_void,prompt:*mut c_void,flags:u32,output:*mut Blob)->i32;
    }
    #[link(name="kernel32")]
    extern "system" {fn LocalFree(ptr:*mut c_void)->*mut c_void;}
    pub fn transform(data:&[u8],entropy:&[u8],encrypt:bool)->Result<Vec<u8>,String>{
        let input=Blob{size:u32::try_from(data.len()).map_err(|_|"Datos demasiado grandes.")?,data:data.as_ptr() as *mut u8};
        let extra=Blob{size:u32::try_from(entropy.len()).map_err(|_|"Identidad demasiado grande.")?,data:entropy.as_ptr() as *mut u8};
        let mut out=Blob{size:0,data:ptr::null_mut()};
        // CRYPTPROTECT_UI_FORBIDDEN; default scope is the current Windows user, not the machine.
        let rc=unsafe{if encrypt{CryptProtectData(&input,ptr::null(),&extra,ptr::null_mut(),ptr::null_mut(),1,&mut out)}
            else{CryptUnprotectData(&input,ptr::null_mut(),&extra,ptr::null_mut(),ptr::null_mut(),1,&mut out)}};
        if rc==0{return Err(format!("No se pudo {} con la cuenta Windows actual: {}",if encrypt{"proteger"}else{"leer"},std::io::Error::last_os_error()));}
        if out.data.is_null(){return Err("Windows devolvió datos vacíos.".into());}
        let result=unsafe{std::slice::from_raw_parts(out.data,out.size as usize).to_vec()};
        unsafe{if !encrypt{ptr::write_bytes(out.data,0,out.size as usize);}LocalFree(out.data.cast());}
        Ok(result)
    }
}
#[cfg(not(target_os="windows"))]
mod crypto{
    pub fn transform(_: &[u8],_: &[u8],_:bool)->Result<Vec<u8>,String>{Err("El almacenamiento privado requiere Windows DPAPI.".into())}
}
fn read(path:&Path,owner:&str,section:&str)->Result<Snapshot,String>{
    check(owner,section)?;
    let conn=open(path)?;
    let row:Option<(i64,Vec<u8>)>=conn.query_row("SELECT version,sealed FROM workspace WHERE owner=?1 AND section=?2",params![owner,section],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(err)?;
    match row{
        None=>Ok(Snapshot{version:0,payload:None}),
        Some((version,sealed))=>{
            if sealed.len()>LIMIT+1024*1024{return Err("Espacio local supera tamaño admitido.".into());}
            let clear=crypto::transform(&sealed,&entropy(owner,section),false)?;
            if clear.len()>LIMIT{return Err("Espacio local supera tamaño admitido.".into());}
            Ok(Snapshot{version,payload:Some(String::from_utf8(clear).map_err(err)?)})
        }
    }
}
fn save(path:&Path,owner:&str,section:&str,expected:i64,payload:&str)->Result<i64,String>{
    check(owner,section)?;
    if expected<0||payload.len()>LIMIT{return Err("Datos locales demasiado grandes o versión inválida.".into());}
    let sealed=crypto::transform(payload.as_bytes(),&entropy(owner,section),true)?;
    let mut conn=open(path)?;
    let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate).map_err(err)?;
    let version:i64=tx.query_row("SELECT version FROM workspace WHERE owner=?1 AND section=?2",params![owner,section],|r|r.get(0)).optional().map_err(err)?.unwrap_or(0);
    if version!=expected{return Err("Otra ventana modificó este espacio local. Cierra las otras instancias y vuelve a iniciar sesión. No se sobrescribió nada.".into());}
    let next=version.checked_add(1).ok_or("Versión local agotada.")?;
    tx.execute("INSERT INTO workspace(owner,section,version,sealed) VALUES (?1,?2,?3,?4) ON CONFLICT(owner,section) DO UPDATE SET version=excluded.version,sealed=excluded.sealed",params![owner,section,next,sealed]).map_err(err)?;
    tx.commit().map_err(err)?;
    Ok(next)
}
#[tauri::command]
pub async fn workspace_leer(app:AppHandle,owner:String,section:String)->Result<Snapshot,String>{
    let p=path(&app)?;
    tauri::async_runtime::spawn_blocking(move||read(&p,&owner,&section)).await.map_err(err)?
}
#[tauri::command]
pub async fn workspace_guardar(app:AppHandle,owner:String,section:String,expected:i64,payload:String)->Result<i64,String>{
    let p=path(&app)?;
    tauri::async_runtime::spawn_blocking(move||save(&p,&owner,&section,expected,&payload)).await.map_err(err)?
}
#[cfg(all(test,target_os="windows"))]
mod tests{
    use super::*;
    #[test] fn cifrado_y_conflicto(){
        let dir=std::env::temp_dir().join(format!("gestion-v11-test-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir_all(&dir).unwrap(); let path=dir.join("test.sqlite");
        let uid="11aa1111-1111-1111-1111-111111111111";
        let other="22bb2222-2222-2222-2222-222222222222";
        assert_eq!(read(&path,uid,"fuentes").unwrap().version,0);
        let txt="{\"demo\":\"NO-DEBE-QUEDAR-TEXTO-CLARO\"}";
        assert_eq!(save(&path,uid,"fuentes",0,txt).unwrap(),1);
        assert_eq!(read(&path,uid,"fuentes").unwrap().payload.as_deref(),Some(txt));
        assert!(save(&path,uid,"fuentes",0,"conflicto").is_err());
        assert!(read(&path,other,"fuentes").unwrap().payload.is_none());
        assert!(!std::fs::read(&path).unwrap().windows(txt.len()).any(|x|x==txt.as_bytes()));
        assert!(crypto::transform(&crypto::transform(txt.as_bytes(),&entropy(uid,"fuentes"),true).unwrap(),&entropy(other,"fuentes"),false).is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
