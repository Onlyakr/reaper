mod apps;
pub mod kill_policy;
pub mod killer;
pub mod outcome;
mod ports;

use outcome::EndOutcome;

#[tauri::command]
async fn list_listening_ports() -> Result<Vec<ports::ClassifiedPort>, String> {
    ports::list_listening_ports().map_err(|error| error.to_string())
}

/// Only the PID crosses from the UI; name, owner and policy are looked up here.
#[tauri::command]
async fn kill_process(pid: u32) -> EndOutcome {
    tauri::async_runtime::spawn_blocking(move || killer::kill_process(pid, killer::GRACE_PERIOD))
        .await
        .unwrap_or_else(|error| EndOutcome::Failed {
            reason: error.to_string(),
        })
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
            list_listening_ports,
            kill_process
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
