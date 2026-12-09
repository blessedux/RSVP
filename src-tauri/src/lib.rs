mod prompter;

#[cfg(target_os = "macos")]
mod macos;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            prompter::teleprompter_get_settings,
            prompter::teleprompter_save_settings,
            prompter::teleprompter_save_progress,
            prompter::teleprompter_displays,
            prompter::teleprompter_place,
            prompter::teleprompter_visible,
            prompter::teleprompter_capture_excluded,
            prompter::teleprompter_read_file,
            prompter::teleprompter_action
        ])
        .setup(|app| {
            prompter::install(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            prompter::on_window_event(window, event);
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            prompter::on_run_event(app, &event);
        });
}
