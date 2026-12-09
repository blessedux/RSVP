fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&[
                "teleprompter_get_settings",
                "teleprompter_save_settings",
                "teleprompter_save_progress",
                "teleprompter_displays",
                "teleprompter_place",
                "teleprompter_visible",
                "teleprompter_capture_excluded",
                "teleprompter_read_file",
                "teleprompter_action",
            ]),
        ),
    )
    .expect("failed to run tauri-build");
}
