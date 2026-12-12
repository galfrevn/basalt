const COMMANDS: &[&str] = &[
    "snapshot",
    "sign_in",
    "cancel_sign_in",
    "load_more",
    "open",
    "act",
    "browse",
    "export",
    "export_thread",
    "set_theme",
    "set_accent",
    "set_font",
    "set_text_size",
    "set_disabled_plugins",
    "bridge_status",
    "set_bridge_enabled",
    "regenerate_bridge_token",
    "set_layout",
    "remember_position",
    "acknowledge_restore",
    "open_digest",
    "close_digest",
    "set_digest_rules",
    "mark_digest_seen",
    "set_words",
    "set_hidden",
    "set_muted",
    "capture",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    if let Err(failure) =
        tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
    {
        println!("cargo::error={failure}");
    }
}
