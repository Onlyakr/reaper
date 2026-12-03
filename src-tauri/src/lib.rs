pub fn run() {
    // Startup: without a window context the app cannot run, so panicking here is the only option.
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("failed to start Reaper");
}
