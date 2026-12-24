#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            get_local_steam_library,
            get_steam_library,
            get_steam_game_details,
            get_steam_assets,
            get_steam_player_achievements,
            get_steam_player_achievements_batch,
            login_with_steam,
            get_steam_credentials,
            save_steam_credentials,
            get_steam_session,
            clear_steam_session,
            open_local_app_cache,
            launch_steam_game
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

mod steam;

use serde::{Deserialize, Serialize};
use serde_json::json;
use std::fs;
use std::process::Command;
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_store::StoreExt;

const STEAM_CREDENTIALS_STORE: &str = "steam-credentials.json";

#[derive(Default, Deserialize, Serialize)]
struct SteamCredentials {
    #[serde(rename = "steamApiKey")]
    steam_api_key: String,
    #[serde(rename = "steamGridDbApiKey")]
    steam_grid_db_api_key: String,
}

#[derive(Default, Deserialize, Serialize)]
struct SteamSession {
    #[serde(rename = "steamId")]
    steam_id: String,
}

#[tauri::command]
fn get_steam_credentials(app: tauri::AppHandle) -> Result<SteamCredentials, String> {
    let store = app
        .store(STEAM_CREDENTIALS_STORE)
        .map_err(|error| format!("Could not open Steam credentials store: {error}"))?;

    Ok(SteamCredentials {
        steam_api_key: store
            .get("steamApiKey")
            .and_then(|value| value.as_str().map(ToOwned::to_owned))
            .unwrap_or_default(),
        steam_grid_db_api_key: store
            .get("steamGridDbApiKey")
            .and_then(|value| value.as_str().map(ToOwned::to_owned))
            .unwrap_or_default(),
    })
}

#[tauri::command]
fn save_steam_credentials(
    app: tauri::AppHandle,
    steam_api_key: String,
    steam_grid_db_api_key: String,
) -> Result<(), String> {
    let store = app
        .store(STEAM_CREDENTIALS_STORE)
        .map_err(|error| format!("Could not open Steam credentials store: {error}"))?;

    for (key, value) in [
        ("steamApiKey", steam_api_key.trim()),
        ("steamGridDbApiKey", steam_grid_db_api_key.trim()),
    ] {
        if value.is_empty() {
            store.delete(key);
        } else {
            store.set(key.to_string(), json!(value));
        }
    }

    store
        .save()
        .map_err(|error| format!("Could not save Steam credentials: {error}"))
}

#[tauri::command]
fn get_steam_session(app: tauri::AppHandle) -> Result<Option<SteamSession>, String> {
    let store = app
        .store(STEAM_CREDENTIALS_STORE)
        .map_err(|error| format!("Could not open Steam credentials store: {error}"))?;

    let steam_id = store
        .get("steamId")
        .and_then(|value| value.as_str().map(|value| value.trim().to_owned()))
        .filter(|value| !value.is_empty());

    Ok(steam_id.map(|steam_id| SteamSession { steam_id }))
}

#[tauri::command]
fn clear_steam_session(app: tauri::AppHandle) -> Result<(), String> {
    let store = app
        .store(STEAM_CREDENTIALS_STORE)
        .map_err(|error| format!("Could not open Steam credentials store: {error}"))?;

    store.delete("steamId");
    store
        .save()
        .map_err(|error| format!("Could not clear Steam session: {error}"))
}

#[tauri::command]
fn get_local_steam_library() -> Vec<steam::parser::Game> {
    steam::parser::get_local_steam_games()
}

#[tauri::command]
async fn get_steam_library(
    api_key: String,
    steam_id: String,
) -> Result<Vec<steam::api::Game>, String> {
    steam::api::get_owned_games(&api_key, &steam_id).await
}

#[tauri::command]
async fn get_steam_game_details(app_id: u32) -> Result<serde_json::Value, String> {
    steam::api::get_game_details(app_id).await
}

#[tauri::command]
async fn get_steam_assets(
    app: tauri::AppHandle,
    app_id: u32,
    platform: String,
) -> Result<steam::api::SteamAssets, String> {
    let cache_root = app
        .path()
        .app_cache_dir()
        .map_err(|error| format!("Could not determine application cache directory: {error}"))?;

    steam::api::get_assets(
        app_id,
        &platform,
        &cache_root,
    )
    .await
}

#[tauri::command]
fn open_local_app_cache(app: tauri::AppHandle) -> Result<(), String> {
    let cache_dir = app
        .path()
        .app_cache_dir()
        .map_err(|error| format!("Could not determine application cache directory: {error}"))?
        .join("images");

    fs::create_dir_all(&cache_dir)
        .map_err(|error| format!("Could not create application asset cache directory: {error}"))?;

    let mut command = if cfg!(target_os = "windows") {
        let mut command = Command::new("explorer.exe");
        command.arg(&cache_dir);
        command
    } else if cfg!(target_os = "macos") {
        let mut command = Command::new("open");
        command.arg(&cache_dir);
        command
    } else {
        let mut command = Command::new("xdg-open");
        command.arg(&cache_dir);
        command
    };

    command
        .spawn()
        .map_err(|error| format!("Could not open application asset cache directory: {error}"))?;

    Ok(())
}

#[tauri::command]
fn launch_steam_game(app: tauri::AppHandle, app_id: String) -> Result<(), String> {
    let app_id = app_id
        .trim()
        .parse::<u32>()
        .map_err(|_| "Invalid Steam app id".to_string())?;

    if app_id == 0 {
        return Err("Invalid Steam app id".to_string());
    }

    app.opener()
        .open_url(
            format!("steam://launch/{app_id}/dialog"),
            None::<&str>,
        )
        .map_err(|error| format!("Could not launch Steam game: {error}"))
}

#[tauri::command]
async fn get_steam_player_achievements(
    app_id: u32,
    api_key: String,
    steam_id: String,
) -> Result<steam::api::SteamAchievementPayload, String> {
    steam::api::get_player_achievements(app_id, &api_key, &steam_id).await
}

#[tauri::command]
async fn get_steam_player_achievements_batch(
    app_ids: Vec<u32>,
    api_key: String,
    steam_id: String,
) -> Result<Vec<steam::api::SteamAchievementPayload>, String> {
    steam::api::get_player_achievements_batch(&app_ids, &api_key, &steam_id).await
}

#[tauri::command]
async fn login_with_steam(app: tauri::AppHandle) -> Result<String, String> {
    let steam_id = steam::api::login_with_steam().await?;
    let store = app
        .store(STEAM_CREDENTIALS_STORE)
        .map_err(|error| format!("Could not open Steam credentials store: {error}"))?;

    store.set("steamId".to_string(), json!(steam_id));
    store
        .save()
        .map_err(|error| format!("Could not save Steam session: {error}"))?;

    Ok(steam_id)
}
