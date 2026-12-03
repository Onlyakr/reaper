mod ports;

#[tauri::command]
async fn list_listening_ports() -> Result<Vec<ports::ListeningPort>, String> {
    ports::list_listening_ports().map_err(|error| error.to_string())
}

pub fn run() {
    // Startup: without a window context the app cannot run, so panicking here is the only option.
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![list_listening_ports])
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
