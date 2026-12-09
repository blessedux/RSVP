use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::PathBuf;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder,
};

pub const SHORTCUTS: &[(&str, &str)] = &[
    ("ctrl+alt+space", "toggle"),
    ("ctrl+alt+r", "restart"),
    ("ctrl+alt+arrowleft", "prev-word"),
    ("ctrl+alt+arrowright", "next-word"),
    ("ctrl+alt+arrowup", "prev-title"),
    ("ctrl+alt+arrowdown", "next-title"),
    ("ctrl+alt+t", "toggle-strip"),
    ("ctrl+alt+m", "toggle-mirror"),
    ("ctrl+alt+comma", "show-controls"),
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayInfo {
    pub id: String,
    pub name: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub scale_factor: f64,
    pub menu_bar_height: f64,
    pub safe_top: f64,
    pub has_notch: bool,
    pub is_builtin: bool,
    pub is_primary: bool,
}

#[derive(Debug, Deserialize)]
pub struct StripFrame {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

struct ScreenHint {
    name: String,
    width: f64,
    height: f64,
    safe_top: f64,
    has_notch: bool,
    is_builtin: bool,
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    create_overlay(app)?;
    install_tray(app)?;
    register_shortcuts(app);
    Ok(())
}

pub fn on_window_event(window: &tauri::Window, event: &tauri::WindowEvent) {
    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        if window.label() == "prompter" {
            api.prevent_close();
            let _ = window.hide();
            let _ = set_bool(&window.app_handle(), "stripVisible", false);
            return;
        }
        if window.label() == "main" && flag(&window.app_handle(), "stripVisible", false) {
            api.prevent_close();
            let _ = window.hide();
        }
    }
}

pub fn on_run_event(app: &AppHandle, event: &tauri::RunEvent) {
    #[cfg(target_os = "macos")]
    if let tauri::RunEvent::Reopen { .. } = event {
        show_controls(app);
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (app, event);
}

fn create_overlay(app: &AppHandle) -> tauri::Result<()> {
    if app.get_webview_window("prompter").is_some() {
        return Ok(());
    }
    let window = WebviewWindowBuilder::new(app, "prompter", WebviewUrl::App("prompter.html".into()))
        .title("Teleprompter")
        .inner_size(680.0, 80.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .visible(false)
        .content_protected(true)
        .build()?;
    prepare_overlay(&window);
    Ok(())
}

fn prepare_overlay(window: &WebviewWindow) {
    let _ = window.set_focusable(false);
    let _ = window.set_ignore_cursor_events(true);
    let _ = window.set_content_protected(true);
    let _ = window.set_always_on_top(true);
    // Collection behaviour and the capture flag have to be set on the AppKit
    // main thread. Commands that show the strip are not on that thread.
    #[cfg(target_os = "macos")]
    {
        let app = window.app_handle().clone();
        let _ = app.clone().run_on_main_thread(move || {
            if let Some(overlay) = app.get_webview_window("prompter") {
                crate::macos::style_overlay(&overlay);
            }
        });
    }
}

fn install_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "toggle-strip", "Show / Hide Strip", true, None::<&str>)?;
    let play = MenuItem::with_id(app, "toggle", "Play / Pause", true, None::<&str>)?;
    let restart = MenuItem::with_id(app, "restart", "Restart", true, None::<&str>)?;
    let previous = MenuItem::with_id(app, "prev-title", "Previous Title", true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next-title", "Next Title", true, None::<&str>)?;
    let mirror = MenuItem::with_id(app, "toggle-mirror", "Mirror", true, None::<&str>)?;
    let controls = MenuItem::with_id(app, "show-controls", "Open Controls", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit RSVP", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(
        app,
        &[
            &show, &play, &restart, &previous, &next, &mirror, &separator, &controls, &quit,
        ],
    )?;

    let mut tray = TrayIconBuilder::with_id("rsvp-teleprompter")
        .tooltip("RSVP Teleprompter")
        .menu(&menu)
        .on_menu_event(|app, event| {
            handle_action(app, event.id.as_ref());
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn register_shortcuts(app: &AppHandle) {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
    for &(combo, action) in SHORTCUTS {
        let action = action.to_string();
        if let Err(error) = app.global_shortcut().on_shortcut(combo, move |app, _, event| {
            if event.state == ShortcutState::Pressed {
                handle_action(app, &action);
            }
        }) {
            eprintln!("RSVP teleprompter: shortcut {combo} was not registered ({error})");
        }
    }
}

pub fn handle_action(app: &AppHandle, action: &str) {
    match action {
        "quit" => app.exit(0),
        "show-controls" => {
            show_controls(app);
            let _ = app.emit("teleprompter://action", "show-controls");
        }
        "toggle-strip" => {
            let _ = toggle_bool(app, "stripVisible", false);
        }
        "toggle-mirror" => {
            let _ = toggle_bool(app, "mirror", false);
        }
        other => {
            let _ = app.emit("teleprompter://action", other.to_string());
        }
    }
}

fn show_controls(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir.join("teleprompter.json"))
}

fn read_settings(app: &AppHandle) -> Value {
    let Ok(path) = settings_path(app) else {
        return json!({});
    };
    let Ok(text) = fs::read_to_string(path) else {
        return json!({});
    };
    serde_json::from_str(&text).unwrap_or_else(|_| json!({}))
}

fn write_settings(app: &AppHandle, value: &Value) -> Result<(), String> {
    let path = settings_path(app)?;
    let text = serde_json::to_string_pretty(value).map_err(|error| error.to_string())?;
    fs::write(path, text).map_err(|error| error.to_string())
}

pub fn merge_settings(current: Value, incoming: Value) -> Value {
    let mut current = if current.is_object() { current } else { json!({}) };
    let word = current.get("wordIndex").cloned();
    let title = current.get("titleIndex").cloned();
    if let (Some(current_map), Some(incoming_map)) = (current.as_object_mut(), incoming.as_object()) {
        for (key, value) in incoming_map {
            if key == "wordIndex" || key == "titleIndex" {
                continue;
            }
            current_map.insert(key.clone(), value.clone());
        }
    }
    if let Some(word) = word {
        current["wordIndex"] = word;
    }
    if let Some(title) = title {
        current["titleIndex"] = title;
    }
    current
}

fn write_progress(current: Value, word_index: u64, title_index: u64) -> Value {
    let mut current = if current.is_object() { current } else { json!({}) };
    current["wordIndex"] = json!(word_index);
    current["titleIndex"] = json!(title_index);
    current
}

fn flag(app: &AppHandle, key: &str, default: bool) -> bool {
    read_settings(app)
        .get(key)
        .and_then(Value::as_bool)
        .unwrap_or(default)
}

fn set_bool(app: &AppHandle, key: &str, value: bool) -> Result<(), String> {
    let mut settings = read_settings(app);
    if !settings.is_object() {
        settings = json!({});
    }
    settings[key] = json!(value);
    write_settings(app, &settings)?;
    let _ = app.emit("teleprompter://settings", settings);
    Ok(())
}

fn toggle_bool(app: &AppHandle, key: &str, default: bool) -> Result<Value, String> {
    let previous = read_settings(app);
    let next_value = !previous.get(key).and_then(Value::as_bool).unwrap_or(default);
    let mut settings = if previous.is_object() { previous.clone() } else { json!({}) };
    settings[key] = json!(next_value);
    write_settings(app, &settings)?;
    apply_window_prefs(app, &settings, &previous);
    let _ = app.emit("teleprompter://settings", settings.clone());
    Ok(settings)
}

fn apply_window_prefs(app: &AppHandle, settings: &Value, previous: &Value) {
    let Some(window) = app.get_webview_window("prompter") else {
        return;
    };
    let visible = settings.get("stripVisible").and_then(Value::as_bool).unwrap_or(false);
    let was_visible = previous.get("stripVisible").and_then(Value::as_bool).unwrap_or(false);
    let capture = settings
        .get("excludeFromCapture")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let was_capture = previous
        .get("excludeFromCapture")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    if capture != was_capture {
        let _ = window.set_content_protected(capture);
    }
    if visible != was_visible {
        if visible {
            prepare_overlay(&window);
            let _ = window.show();
        } else {
            let _ = window.hide();
        }
    }
}

fn screen_hints(app: &AppHandle) -> Vec<ScreenHint> {
    #[cfg(target_os = "macos")]
    {
        let (tx, rx) = std::sync::mpsc::channel();
        if app
            .run_on_main_thread(move || {
                let hints = crate::macos::screen_hints()
                    .into_iter()
                    .map(|hint| ScreenHint {
                        name: hint.name,
                        width: hint.width,
                        height: hint.height,
                        safe_top: hint.safe_top,
                        has_notch: hint.has_notch,
                        is_builtin: hint.is_builtin,
                    })
                    .collect();
                let _ = tx.send(hints);
            })
            .is_err()
        {
            return Vec::new();
        }
        return rx.recv().unwrap_or_default();
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        Vec::new()
    }
}

fn match_hint<'a>(hints: &'a [ScreenHint], name: &str, width: f64, height: f64) -> Option<&'a ScreenHint> {
    if let Some(found) = hints.iter().find(|hint| {
        hint.name == name && (hint.width - width).abs() < 4.0 && (hint.height - height).abs() < 4.0
    }) {
        return Some(found);
    }
    let mut same_size = hints.iter().filter(|hint| {
        (hint.width - width).abs() < 4.0 && (hint.height - height).abs() < 4.0
    });
    let first = same_size.next()?;
    if same_size.next().is_none() {
        Some(first)
    } else {
        hints.iter().find(|hint| hint.name == name)
    }
}

pub fn displays(app: &AppHandle) -> Result<Vec<DisplayInfo>, String> {
    let monitors = app.available_monitors().map_err(|error| error.to_string())?;
    let primary = app.primary_monitor().map_err(|error| error.to_string())?;
    let hints = screen_hints(app);
    let mut displays = Vec::new();
    for monitor in monitors {
        let scale = monitor.scale_factor();
        let position = monitor.position();
        let size = monitor.size();
        let work = monitor.work_area();
        let width = size.width as f64 / scale;
        let height = size.height as f64 / scale;
        let x = position.x as f64 / scale;
        let y = position.y as f64 / scale;
        let menu_bar = ((work.position.y - position.y) as f64 / scale).max(0.0);
        let name = monitor.name().cloned().unwrap_or_else(|| "Display".to_string());
        let hint = match_hint(&hints, &name, width, height);
        let builtin_name = name.to_lowercase().contains("built-in");
        let is_primary = primary.as_ref().is_some_and(|primary_monitor| {
            same_monitor(primary_monitor.position(), primary_monitor.size(), position, size)
        });
        displays.push(DisplayInfo {
            id: format!("{name}:{x:.0}:{y:.0}"),
            name,
            x,
            y,
            width,
            height,
            scale_factor: scale,
            menu_bar_height: menu_bar,
            safe_top: hint.map(|item| item.safe_top).unwrap_or(0.0),
            has_notch: hint.map(|item| item.has_notch).unwrap_or(false),
            is_builtin: hint.map(|item| item.is_builtin).unwrap_or(builtin_name),
            is_primary,
        });
    }
    Ok(displays)
}

fn same_monitor(
    a_position: &PhysicalPosition<i32>,
    a_size: &tauri::PhysicalSize<u32>,
    b_position: &PhysicalPosition<i32>,
    b_size: &tauri::PhysicalSize<u32>,
) -> bool {
    a_position == b_position && a_size == b_size
}

fn prompter(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window("prompter").ok_or_else(|| "Teleprompter window is not open".to_string())
}

#[tauri::command]
pub fn teleprompter_get_settings(app: AppHandle) -> Value {
    read_settings(&app)
}

#[tauri::command]
pub fn teleprompter_save_settings(app: AppHandle, settings: Value) -> Result<(), String> {
    let previous = read_settings(&app);
    let merged = merge_settings(previous.clone(), settings);
    write_settings(&app, &merged)?;
    apply_window_prefs(&app, &merged, &previous);
    let _ = app.emit("teleprompter://settings", merged);
    Ok(())
}

#[tauri::command]
pub fn teleprompter_save_progress(app: AppHandle, word_index: u64, title_index: u64) -> Result<(), String> {
    let current = read_settings(&app);
    let next = write_progress(current, word_index, title_index);
    write_settings(&app, &next)
}

#[tauri::command]
pub fn teleprompter_displays(app: AppHandle) -> Result<Vec<DisplayInfo>, String> {
    displays(&app)
}

#[tauri::command]
pub fn teleprompter_place(app: AppHandle, frame: StripFrame) -> Result<(), String> {
    let window = prompter(&app)?;
    let width = frame.width.max(200.0);
    let height = frame.height.max(40.0);
    window
        .set_size(LogicalSize::new(width, height))
        .map_err(|error| error.to_string())?;
    window
        .set_position(LogicalPosition::new(frame.x, frame.y))
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn teleprompter_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    let window = prompter(&app)?;
    if visible {
        prepare_overlay(&window);
        window.show().map_err(|error| error.to_string())?;
    } else {
        window.hide().map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn teleprompter_capture_excluded(app: AppHandle, excluded: bool) -> Result<(), String> {
    let window = prompter(&app)?;
    window.set_content_protected(excluded).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn teleprompter_read_file(path: String) -> Result<String, String> {
    let metadata = fs::metadata(&path).map_err(|error| error.to_string())?;
    if metadata.len() > 1_000_000 {
        return Err("That file is larger than 1 MB. The teleprompter is for titles and short scripts.".into());
    }
    let mut text = fs::read_to_string(&path).map_err(|error| error.to_string())?;
    if text.starts_with('\u{feff}') {
        text.remove(0);
    }
    Ok(text)
}

#[tauri::command]
pub fn teleprompter_action(app: AppHandle, action: String) {
    handle_action(&app, &action);
}

#[cfg(test)]
mod tests {
    use super::{merge_settings, write_progress};
    use serde_json::json;

    #[test]
    fn merge_keeps_reading_position() {
        let current = json!({ "script": "old", "wordIndex": 12, "titleIndex": 2, "mirror": false });
        let incoming = json!({ "script": "new", "wordIndex": 0, "titleIndex": 0, "mirror": true });
        let merged = merge_settings(current, incoming);
        assert_eq!(merged["script"], "new");
        assert_eq!(merged["mirror"], true);
        assert_eq!(merged["wordIndex"], 12);
        assert_eq!(merged["titleIndex"], 2);
    }

    #[test]
    fn progress_updates_only_the_indices() {
        let next = write_progress(json!({ "script": "Stay", "wordIndex": 1 }), 8, 3);
        assert_eq!(next["script"], "Stay");
        assert_eq!(next["wordIndex"], 8);
        assert_eq!(next["titleIndex"], 3);
    }
}
