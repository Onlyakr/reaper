mod apps;
pub mod elevation;
pub mod kill_policy;
pub mod killer;
pub mod outcome;
mod ports;
mod processes;

use outcome::EndOutcome;

#[tauri::command]
async fn list_listening_ports() -> Result<Vec<ports::ClassifiedPort>, String> {
    ports::list_listening_ports().map_err(|error| error.to_string())
}

#[tauri::command]
async fn list_processes(
    sampler: tauri::State<'_, processes::ProcessSampler>,
    sort: processes::SortKey,
    limit: usize,
) -> Result<Vec<processes::ProcessInfo>, String> {
    let sampler = sampler.inner().clone();
    tauri::async_runtime::spawn_blocking(move || sampler.list(sort, limit))
        .await
        .map_err(|error| error.to_string())
}

/// Only the PID crosses from the UI; name, owner and policy are looked up here. `elevate`
/// allows the macOS admin dialog for a Foreign Process; it never bypasses the Kill policy.
#[tauri::command]
async fn kill_process(pid: u32, elevate: bool) -> EndOutcome {
    tauri::async_runtime::spawn_blocking(move || {
        killer::kill_process(pid, killer::GRACE_PERIOD, elevate)
    })
    .await
    .unwrap_or_else(|error| EndOutcome::Failed {
        reason: error.to_string(),
    })
}

pub fn run() {
    // Startup: without a window context the app cannot run, so panicking here is the only option.
    tauri::Builder::default()
        .manage(apps::IconCache::default())
        .manage(processes::ProcessSampler::default())
        .setup(|app| {
            apps::observe_workspace(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            apps::list_apps,
            apps::quit_app,
            list_listening_ports,
            list_processes,
            kill_process
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
