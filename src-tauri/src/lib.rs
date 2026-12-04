mod apps;
mod demo;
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
mod updates;

use outcome::EndOutcome;
use tauri::{Manager, RunEvent, WindowEvent};

#[tauri::command]
async fn list_listening_ports(
    demo: tauri::State<'_, demo::DemoMode>,
) -> Result<Vec<ports::ClassifiedPort>, String> {
    if let Some(demo) = demo.demo() {
        return Ok(demo.listening_ports());
    }
    ports::list_listening_ports().map_err(|error| error.to_string())
}

#[tauri::command]
async fn list_processes(
    sampler: tauri::State<'_, processes::ProcessSampler>,
    demo: tauri::State<'_, demo::DemoMode>,
    sort: processes::SortKey,
    limit: usize,
) -> Result<Vec<processes::ProcessInfo>, String> {
    if let Some(demo) = demo.demo() {
        return Ok(demo.processes(sort, limit));
    }
    let sampler = sampler.inner().clone();
    tauri::async_runtime::spawn_blocking(move || sampler.list(sort, limit))
        .await
        .map_err(|error| error.to_string())
}

/// Only the PID crosses from the UI; name, owner and policy are looked up here. `elevate`
/// allows the macOS admin dialog for a Foreign Process; it never bypasses the Kill policy.
/// In demo mode it only pretends.
#[tauri::command]
async fn kill_process(app: tauri::AppHandle, pid: u32, elevate: bool) -> EndOutcome {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<demo::DemoMode>().end_or(pid, || {
            let popover = app.state::<popover::Popover>();
            let _admin_dialog = elevate.then(|| popover.hold_open());
            let grace = app.state::<settings::SettingsStore>().get().grace_period();
            killer::kill_process(pid, grace, elevate)
        })
    })
    .await
    .unwrap_or_else(|error| EndOutcome::Failed {
        reason: error.to_string(),
    })
}

/// Lets the UI show the Demo marker. Read-only: demo mode is set by `REAPER_DEMO` at launch.
#[tauri::command]
fn is_demo_mode(demo: tauri::State<'_, demo::DemoMode>) -> bool {
    demo.demo().is_some()
}

pub fn run() {
    // Startup: without a window context the app cannot run, so panicking here is the only option.
    tauri::Builder::default()
        .manage(demo::DemoMode::from_env())
        .manage(apps::IconCache::default())
        .manage(processes::ProcessSampler::default())
        .manage(popover::Popover::default())
        .manage(shortcut::ShortcutRegistry::default())
        .manage(updates::PendingUpdate::default())
        .plugin(shortcut::plugin())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .macos_launcher(tauri_plugin_autostart::MacosLauncher::LaunchAgent)
                .build(),
        )
        .setup(|app| {
            let store = settings::SettingsStore::load(settings::store_path(app.handle())?);
            let saved = store.get();
            app.manage(store);
            tray::install(app.handle())?;
            tray::install_app_menu(app.handle())?;
            if let Some(window) = app.get_webview_window(popover::MAIN_WINDOW) {
                popover::paint_background(&window);
            }
            popover::apply_mode(app.handle(), saved.menu_bar_only);
            // Menu bar only mode starts hidden behind the tray icon; a normal window opens.
            if !saved.menu_bar_only {
                popover::show(app.handle(), None);
            }
            // A conflict is reported to the UI and the log; Reaper still runs from the tray.
            let _ = shortcut::register(app.handle(), &saved.shortcut);
            apps::observe_workspace(app.handle().clone());
            // Dev builds and demo mode (screenshots) never check on their own.
            let demo = app.state::<demo::DemoMode>().demo().is_some();
            if !cfg!(debug_assertions) && !demo {
                updates::start_automatic_checks(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Focused(focused) if window.label() == popover::MAIN_WINDOW => {
                popover::on_focus_changed(window.app_handle(), *focused);
            }
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                popover::close(window.app_handle());
            }
            WindowEvent::ThemeChanged(_) => {
                if let Some(window) = window.app_handle().get_webview_window(window.label()) {
                    popover::paint_background(&window);
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            apps::list_apps,
            apps::quit_app,
            list_listening_ports,
            list_processes,
            kill_process,
            is_demo_mode,
            shortcut::shortcut_status,
            shortcut::set_shortcut_recording,
            settings::get_settings,
            settings::set_launch_at_login,
            settings::set_shortcut,
            settings::set_grace_period,
            settings::set_menu_bar_only,
            settings::set_welcome_done,
            settings::set_sound_effects,
            settings::set_text_size,
            settings::set_check_for_updates,
            updates::check_for_update,
            updates::install_update,
            popover::hide_window
        ])
        .build(tauri::generate_context!())
        .expect("failed to start Reaper")
        .run(|app, event| {
            // Clicking the Dock icon while the window is closed opens it again.
            #[cfg(target_os = "macos")]
            if let RunEvent::Reopen {
                has_visible_windows: false,
                ..
            } = event
            {
                popover::show(app, None);
            }
        });
}
