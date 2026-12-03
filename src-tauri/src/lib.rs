mod apps;
pub mod elevation;
pub mod kill_policy;
pub mod killer;
pub mod outcome;
mod popover;
mod ports;
mod processes;
mod settings;
mod shortcut;
mod tray;

use outcome::EndOutcome;
use tauri::{Manager, WindowEvent};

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
async fn kill_process(app: tauri::AppHandle, pid: u32, elevate: bool) -> EndOutcome {
    tauri::async_runtime::spawn_blocking(move || {
        let popover = app.state::<popover::Popover>();
        let _admin_dialog = elevate.then(|| popover.hold_open());
        let grace = app.state::<settings::SettingsStore>().get().grace_period();
        killer::kill_process(pid, grace, elevate)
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
        .manage(popover::Popover::default())
        .manage(shortcut::ShortcutRegistry::default())
        .plugin(shortcut::plugin())
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .macos_launcher(tauri_plugin_autostart::MacosLauncher::LaunchAgent)
                .build(),
        )
        .setup(|app| {
            let store = settings::SettingsStore::load(settings::store_path(app.handle())?);
            let saved_shortcut = store.get().shortcut;
            app.manage(store);
            // Menu bar mode: no Dock icon, no app menu; the tray icon is the way in.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            tray::install(app.handle())?;
            // A conflict is reported to the UI and the log; Reaper still runs from the tray.
            let _ = shortcut::register(app.handle(), &saved_shortcut);
            apps::observe_workspace(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Focused(focused) if window.label() == popover::MAIN_WINDOW => {
                popover::on_focus_changed(window.app_handle(), *focused);
            }
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                popover::hide(window.app_handle());
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            apps::list_apps,
            apps::quit_app,
            list_listening_ports,
            list_processes,
            kill_process,
            shortcut::shortcut_status,
            shortcut::set_shortcut_recording,
            settings::get_settings,
            settings::set_launch_at_login,
            settings::set_shortcut,
            settings::set_grace_period,
            popover::hide_window
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
