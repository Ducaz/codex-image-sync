#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    codex_image_sync_tauri_lib::run();
}
