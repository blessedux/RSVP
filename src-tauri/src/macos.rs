//! macOS overlay behaviour that Tauri's window flags do not cover on their own.
//!
//! `visibleOnAllWorkspaces` only sets `canJoinAllSpaces`. A window also needs
//! `fullScreenAuxiliary` to be allowed onto a fullscreen app's space, a level
//! above normal windows, and `NSWindowSharingNone` so screen capture skips it.
//! WidgetKit cannot do any of this: widgets cannot float over other windows.

use objc2::MainThreadMarker;
use objc2_app_kit::{
    NSColor, NSScreen, NSWindow, NSWindowCollectionBehavior, NSWindowSharingType,
};
use tauri::WebviewWindow;

/// Above normal and floating windows, level with the status bar, so the strip
/// can sit in front of a video call without covering a taller system UI.
const STATUS_WINDOW_LEVEL: isize = 25;

pub struct ScreenHint {
    pub name: String,
    pub width: f64,
    pub height: f64,
    pub safe_top: f64,
    pub has_notch: bool,
    pub is_builtin: bool,
}

pub fn screen_hints() -> Vec<ScreenHint> {
    let Some(mtm) = MainThreadMarker::new() else {
        return Vec::new();
    };
    let mut hints = Vec::new();
    for screen in NSScreen::screens(mtm).iter() {
        let frame = screen.frame();
        let name = screen.localizedName().to_string();
        let insets = screen.safeAreaInsets();
        let left = screen.auxiliaryTopLeftArea();
        let right = screen.auxiliaryTopRightArea();
        let safe_top = (insets.top).max(0.0);
        let has_notch = safe_top > 0.5
            || left.size.width > 1.0
            || right.size.width > 1.0
            || left.size.height > 0.5
            || right.size.height > 0.5;
        let builtin = name.to_lowercase().contains("built-in");
        hints.push(ScreenHint {
            name,
            width: frame.size.width,
            height: frame.size.height,
            safe_top,
            has_notch,
            is_builtin: builtin,
        });
    }
    hints
}

pub fn style_overlay(window: &WebviewWindow) {
    let Ok(ptr) = window.ns_window() else {
        return;
    };
    if ptr.is_null() {
        return;
    }
    let Some(_mtm) = MainThreadMarker::new() else {
        return;
    };

    unsafe {
        let ns_window = &*(ptr as *mut NSWindow);
        ns_window.setLevel(STATUS_WINDOW_LEVEL);
        ns_window.setSharingType(NSWindowSharingType::None);
        ns_window.setHidesOnDeactivate(false);
        ns_window.setIgnoresMouseEvents(true);
        ns_window.setMovable(false);
        ns_window.setOpaque(false);
        ns_window.setHasShadow(false);
        ns_window.setBackgroundColor(Some(&NSColor::clearColor()));
        let mut behavior = NSWindowCollectionBehavior::empty();
        behavior.insert(NSWindowCollectionBehavior::CanJoinAllSpaces);
        behavior.insert(NSWindowCollectionBehavior::FullScreenAuxiliary);
        behavior.insert(NSWindowCollectionBehavior::Stationary);
        behavior.insert(NSWindowCollectionBehavior::IgnoresCycle);
        behavior.insert(NSWindowCollectionBehavior::FullScreenDisallowsTiling);
        ns_window.setCollectionBehavior(behavior);
    }
}
