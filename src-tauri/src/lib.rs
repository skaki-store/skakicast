use tauri::{AppHandle, Manager};

#[cfg(not(target_os = "macos"))]
use tauri_plugin_deep_link::DeepLinkExt;

pub fn run() {
    let _ = fix_path_env::fix();

    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let _ = app
                .get_webview_window("main")
                .expect("no main window")
                .set_focus();
        }));
    }

    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_oauth::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            open_dev_tools,
            load_token,
            save_token,
            delete_token,
            updates_enabled
        ])
        .setup(|app| {
            if tauri::is_dev() {
                let window = app.get_webview_window("main").expect("no main window");
                window.open_devtools();
            }

            #[cfg(not(target_os = "macos"))]
            app.deep_link().register_all()?;

            // The updater needs a public key and refuses to start without one. Only release builds
            // have it, from tauri.release.conf.json.
            if has_updater(app.handle()) {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[allow(clippy::needless_pass_by_value)]
#[tauri::command]
fn open_dev_tools(app_handle: AppHandle) {
    let window = app_handle
        .get_webview_window("main")
        .expect("no main window");
    if window.is_devtools_open() {
        window.close_devtools();
    } else {
        window.open_devtools();
    }
}

fn has_updater(app_handle: &AppHandle) -> bool {
    app_handle.config().plugins.0.contains_key("updater")
}

#[allow(clippy::needless_pass_by_value)]
#[tauri::command]
fn updates_enabled(app_handle: AppHandle) -> bool {
    has_updater(&app_handle)
}

/// The entry for a site in Windows Credential Manager, macOS Keychain or the Linux keyring.
fn token_entry(site: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new("store.skaki.skakicast", site).map_err(|e| e.to_string())
}

// These are async so that a locked keyring asking for its password can't freeze the window.

#[tauri::command]
async fn load_token(site: String) -> Result<Option<String>, String> {
    match token_entry(&site)?.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn save_token(site: String, token: String) -> Result<(), String> {
    token_entry(&site)?
        .set_password(&token)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn delete_token(site: String) -> Result<(), String> {
    match token_entry(&site)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
