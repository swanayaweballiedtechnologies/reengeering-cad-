// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemSpecs {
    pub platform: String,
    pub os_version: String,
    pub arch: String,
    pub app_version: String,
    pub is_tauri_native: bool,
    pub hardware_fingerprint: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct OfflineSyncPayload {
    pub project_id: String,
    pub revision: i64,
    pub json_content: String,
}

#[tauri::command]
fn get_system_specs() -> SystemSpecs {
    let platform = std::env::consts::OS.to_string();
    let arch = std::env::consts::ARCH.to_string();
    
    // Deterministic hardware fingerprint based on OS hostname + arch + username
    let hostname = hostname::get()
        .map(|h| h.to_string_lossy().to_string())
        .unwrap_or_else(|_| "SWAN-WORKSTATION".to_string());
    let username = whoami::username().unwrap_or_else(|_| "designer".to_string());
    let raw_fingerprint = format!("{}-{}-{}", hostname, username, arch);
    let digest = format!("{:x}", md5::compute(raw_fingerprint.as_bytes()));

    SystemSpecs {
        platform,
        os_version: "Production Baseline".into(),
        arch,
        app_version: "2.4.0".into(),
        is_tauri_native: true,
        hardware_fingerprint: format!("SWAN-HW-{}", &digest[0..12].to_uppercase()),
    }
}

#[tauri::command]
fn write_local_offline_project(project_id: String, payload_json: String) -> Result<String, String> {
    let mut dir = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push("SwanayaMedia");
    dir.push("SWANSTICHORA");
    dir.push("offline_projects");

    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let file_path = dir.join(format!("{}.swancad", project_id));
    fs::write(&file_path, payload_json).map_err(|e| e.to_string())?;

    Ok(file_path.to_string_lossy().to_string())
}

#[tauri::command]
fn read_local_offline_project(project_id: String) -> Result<String, String> {
    let mut dir = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push("SwanayaMedia");
    dir.push("SWANSTICHORA");
    dir.push("offline_projects");

    let file_path = dir.join(format!("{}.swancad", project_id));
    if !file_path.exists() {
        return Err("Project file not found on local disk.".into());
    }

    fs::read_to_string(&file_path).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_system_specs,
            write_local_offline_project,
            read_local_offline_project
        ])
        .run(tauri::generate_context!())
        .expect("error while running SWANSTICHORA desktop application");
}
