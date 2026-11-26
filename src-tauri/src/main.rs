#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
async fn save_png(app: tauri::AppHandle, name: String, bytes: Vec<u8>) -> Result<bool, String> {
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") || bytes.len() > 64 * 1024 * 1024 {
        return Err("无效的 PNG 图片".into());
    }
    let file = app.dialog().file().add_filter("PNG", &["png"]).set_file_name(&name).blocking_save_file();
    if let Some(target) = file {
        let path = target.into_path().map_err(|e| e.to_string())?;
        std::fs::write(path, bytes).map_err(|e| e.to_string())?;
        return Ok(true);
    }
    Ok(false)
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_png])
        .run(tauri::generate_context!())
        .expect("简宙启动失败");
}
