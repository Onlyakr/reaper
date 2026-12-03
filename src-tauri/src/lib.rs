mod apps;
pub mod outcome;
mod ports;

#[tauri::command]
async fn list_listening_ports() -> Result<Vec<ports::ListeningPort>, String> {
    ports::list_listening_ports().map_err(|error| error.to_string())
}

pub fn run() {
    // Startup: without a window context the app cannot run, so panicking here is the only option.
    tauri::Builder::default()
        .manage(apps::IconCache::default())
        .setup(|app| {
            apps::observe_workspace(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            apps::list_apps,
            apps::quit_app,
            list_listening_ports
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
