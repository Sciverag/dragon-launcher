use reqwest::Client;
use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use super::assets::{copy_asset_to_cache, discover_steam_paths, resolve_local_assets, LocalAssets};

const STEAM_OWNED_GAMES_URL: &str =
    "https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/";
const STEAM_APP_DETAILS_URL: &str = "https://store.steampowered.com/api/appdetails/";
const STEAM_PLAYER_ACHIEVEMENTS_URL: &str =
    "https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/";
const STEAM_SCHEMA_FOR_GAME_URL: &str =
    "https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/";
const STEAM_GLOBAL_ACHIEVEMENTS_URL: &str =
    "https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/";
const STEAM_COMMUNITY_ACHIEVEMENTS_URL: &str =
    "https://steamcommunity.com/achievements/{app_id}?l=en";
const STEAMGRIDDB_BASE_URL: &str = "https://www.steamgriddb.com/api/v2";
const STEAM_OPENID_URL: &str = "https://steamcommunity.com/openid/login";

#[derive(Clone, Serialize, Deserialize)]
pub struct Game {
    pub id: u32,
    pub name: String,
    pub cover: Option<String>,
    pub header: Option<String>,
    pub logo: Option<String>,
    pub icon: Option<String>,
    pub background: Option<String>,
    pub platform: String,
    pub genres: Vec<String>,
    pub last_played: u64,
    pub played_minutes: u64,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct SteamAssets {
    #[serde(rename = "appId")]
    pub app_id: u32,
    #[serde(rename = "libraryCapsule")]
    pub library_capsule: String,
    pub header: String,
    pub hero: String,
    pub logo: String,
    pub icon: String,
    pub background: String,
    pub source: String,
    pub platform: String,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct SteamAchievement {
    #[serde(rename = "apiName")]
    pub api_name: String,
    pub name: String,
    pub description: String,
    pub hidden: bool,
    pub icon: String,
    #[serde(rename = "iconGray")]
    pub icon_gray: String,
    pub achieved: bool,
    #[serde(rename = "unlockTime")]
    pub unlock_time: Option<u64>,
    #[serde(rename = "globalPercent")]
    pub global_percent: Option<f64>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct SteamAchievementPayload {
    #[serde(rename = "appId")]
    pub app_id: u32,
    #[serde(rename = "steamId")]
    pub steam_id: String,
    #[serde(rename = "unlockedCount")]
    pub unlocked_count: usize,
    #[serde(rename = "totalCount")]
    pub total_count: usize,
    pub achievements: Vec<SteamAchievement>,
}

#[derive(Deserialize)]
struct OwnedGamesResponse {
    response: Option<OwnedGamesResponseBody>,
}

#[derive(Deserialize)]
struct OwnedGamesResponseBody {
    games: Option<Vec<OwnedGame>>,
}

#[derive(Deserialize)]
struct OwnedGame {
    appid: u32,
    name: Option<String>,
    playtime_forever: Option<u64>,
    rtime_last_played: Option<u64>,
}

#[derive(Deserialize)]
struct PlayerAchievementsResponse {
    playerstats: Option<PlayerStats>,
}

#[derive(Deserialize)]
struct PlayerStats {
    achievements: Option<Vec<PlayerAchievement>>,
}

#[derive(Deserialize)]
struct PlayerAchievement {
    apiname: String,
    achieved: u8,
    unlocktime: Option<u64>,
}

#[derive(Deserialize)]
struct SchemaResponse {
    game: Option<SchemaGame>,
}

#[derive(Deserialize)]
struct SchemaGame {
    #[serde(rename = "availableGameStats")]
    available_game_stats: Option<AvailableGameStats>,
}

#[derive(Deserialize)]
struct AvailableGameStats {
    achievements: Option<Vec<SchemaAchievement>>,
}

#[derive(Deserialize)]
struct SchemaAchievement {
    name: String,
    #[serde(rename = "displayName")]
    display_name: Option<String>,
    description: Option<String>,
    hidden: Option<u8>,
    icon: Option<String>,
    icongray: Option<String>,
}

#[derive(Deserialize)]
struct GlobalResponse {
    achievementpercentages: Option<GlobalPercentages>,
}

#[derive(Deserialize)]
struct GlobalPercentages {
    achievements: Option<Vec<GlobalAchievement>>,
}

#[derive(Deserialize)]
struct GlobalAchievement {
    name: String,
    percent: f64,
}

struct CommunityAchievement {
    api_name: String,
    name: String,
    description: String,
    icon: String,
    icon_gray: String,
    global_percent: Option<f64>,
}

fn normalize_html_text(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn parse_legacy_community_achievements(
    document: &Html,
) -> Result<Vec<CommunityAchievement>, String> {
    let row_selector = Selector::parse(".achieveRow")
        .map_err(|error| format!("Invalid Steam achievement row selector: {error}"))?;
    let icon_selector = Selector::parse(".achieveImgHolder img")
        .map_err(|error| format!("Invalid Steam achievement icon selector: {error}"))?;
    let name_selector = Selector::parse(".achieveTxt h3")
        .map_err(|error| format!("Invalid Steam achievement name selector: {error}"))?;
    let description_selector = Selector::parse(".achieveTxt h5")
        .map_err(|error| format!("Invalid Steam achievement description selector: {error}"))?;
    let percent_selector = Selector::parse(".achievePercent")
        .map_err(|error| format!("Invalid Steam achievement percent selector: {error}"))?;

    document
        .select(&row_selector)
        .map(|row| {
            let icon = row
                .select(&icon_selector)
                .next()
                .and_then(|element| element.value().attr("src"))
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement row is missing its icon".to_string())?
                .to_string();
            let name = row
                .select(&name_selector)
                .next()
                .map(|element| element.text().collect::<Vec<_>>().join(" "))
                .map(|value| normalize_html_text(&value))
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement row is missing its name".to_string())?;
            let description = row
                .select(&description_selector)
                .next()
                .map(|element| element.text().collect::<Vec<_>>().join(" "))
                .map(|value| normalize_html_text(&value))
                .unwrap_or_default();
            let global_percent = row
                .select(&percent_selector)
                .next()
                .map(|element| element.text().collect::<String>())
                .and_then(|value| {
                    value
                        .trim()
                        .trim_end_matches('%')
                        .trim()
                        .replace(',', ".")
                        .parse::<f64>()
                        .ok()
                });

            Ok(CommunityAchievement {
                api_name: String::new(),
                name,
                description,
                icon,
                icon_gray: String::new(),
                global_percent,
            })
        })
        .collect()
}

fn parse_ssr_community_achievements(
    document: &Html,
    app_id: u32,
) -> Result<Option<Vec<CommunityAchievement>>, String> {
    let script_selector = Selector::parse("script#valve-ssr-data")
        .map_err(|error| format!("Invalid Steam SSR selector: {error}"))?;
    let Some(script) = document.select(&script_selector).next() else {
        return Ok(None);
    };

    let script_json: Value = serde_json::from_str(&script.text().collect::<String>())
        .map_err(|error| format!("Invalid Steam SSR response: {error}"))?;
    let query_data = script_json
        .pointer("/renderContext/queryData")
        .and_then(Value::as_str)
        .map(ToOwned::to_owned)
        .or_else(|| {
            script_json
                .get("loaderData")
                .and_then(|value| value.get(0))
                .and_then(Value::as_str)
                .and_then(|loader_data| serde_json::from_str::<Value>(loader_data).ok())
                .and_then(|loader_json| {
                    loader_json
                        .pointer("/renderContext/queryData")
                        .and_then(Value::as_str)
                        .map(ToOwned::to_owned)
                })
        })
        .ok_or_else(|| "Steam SSR response is missing query data".to_string())?;
    let query_json: Value = serde_json::from_str(&query_data)
        .map_err(|error| format!("Invalid Steam achievement query data: {error}"))?;
    let queries = query_json
        .get("queries")
        .and_then(Value::as_array)
        .ok_or_else(|| "Steam achievement query data is missing queries".to_string())?;
    let schema_query = queries
        .iter()
        .find(|query| {
            query.pointer("/queryKey/0").and_then(Value::as_str) == Some("achievements")
                && query.pointer("/queryKey/2").and_then(Value::as_str) == Some("schema_v2")
        })
        .ok_or_else(|| "Steam SSR response is missing the achievement schema".to_string())?;
    let groups = schema_query
        .pointer("/state/data/groups")
        .and_then(Value::as_array)
        .ok_or_else(|| "Steam achievement schema is missing groups".to_string())?;
    let percentages = queries
        .iter()
        .find(|query| {
            query.pointer("/queryKey/0").and_then(Value::as_str) == Some("achievements")
                && query.pointer("/queryKey/2").and_then(Value::as_str)
                    == Some("globalpercentages")
        })
        .and_then(|query| query.pointer("/state/data/percentages"))
        .and_then(Value::as_object);

    let achievements = groups
        .iter()
        .flat_map(|group| {
            group
                .get("achievements")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
        })
        .map(|achievement| {
            let api_name = achievement
                .get("api_name")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement is missing api_name".to_string())?;
            let name = achievement
                .get("name")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement is missing name".to_string())?;
            let icon_achieved = achievement
                .get("icon_achieved")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement is missing achieved icon".to_string())?;
            let icon_unachieved = achievement
                .get("icon_unachieved")
                .and_then(Value::as_str)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| "Steam achievement is missing locked icon".to_string())?;
            let internal_key = achievement.get("internal_key").and_then(Value::as_u64);
            let global_percent = internal_key
                .and_then(|key| percentages.and_then(|values| values.get(&key.to_string())))
                .and_then(Value::as_f64);

            Ok(CommunityAchievement {
                api_name: api_name.to_string(),
                name: name.to_string(),
                description: achievement
                    .get("description")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_string(),
                icon: format!(
                    "https://shared.fastly.steamstatic.com/community_assets/images/apps/{app_id}/{icon_achieved}"
                ),
                icon_gray: format!(
                    "https://shared.fastly.steamstatic.com/community_assets/images/apps/{app_id}/{icon_unachieved}"
                ),
                global_percent,
            })
        })
        .collect::<Result<Vec<_>, String>>()
        .map(Some);

    achievements
}

fn parse_community_achievements(
    html: &str,
    app_id: u32,
) -> Result<Vec<CommunityAchievement>, String> {
    let document = Html::parse_document(html);
    if let Some(achievements) = parse_ssr_community_achievements(&document, app_id)? {
        return Ok(achievements);
    }

    parse_legacy_community_achievements(&document)
}

async fn get_community_achievements(
    client: &Client,
    app_id: u32,
) -> Result<Vec<CommunityAchievement>, String> {
    let url = STEAM_COMMUNITY_ACHIEVEMENTS_URL.replace("{app_id}", &app_id.to_string());
    let response = client
        .get(url)
        .header(reqwest::header::USER_AGENT, "Dragon Launcher")
        .send()
        .await
        .map_err(|error| format!("Steam Community achievement request failed: {error}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "Steam Community achievement request failed with status {}",
            response.status()
        ));
    }

    let html = response
        .text()
        .await
        .map_err(|error| format!("Invalid Steam Community achievement response: {error}"))?;
    let achievements = parse_community_achievements(&html, app_id)?;

    if achievements.is_empty() {
        return Err("Steam Community returned no achievement rows".to_string());
    }

    Ok(achievements)
}

fn validate_key(value: &str, name: &str) -> Result<(), String> {
    if value.trim().is_empty() {
        return Err(format!("{name} is required"));
    }

    Ok(())
}

fn validate_steam_id(steam_id: &str) -> Result<(), String> {
    if steam_id.trim().is_empty() || !steam_id.chars().all(|character| character.is_ascii_digit()) {
        return Err("A valid Steam account id is required".to_string());
    }

    Ok(())
}

fn open_browser(url: &str) -> Result<(), String> {
        #[cfg(target_os = "windows")]
        let result = Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn();

        #[cfg(target_os = "macos")]
        let result = Command::new("open").arg(url).spawn();

        #[cfg(all(unix, not(target_os = "macos")))]
        let result = Command::new("xdg-open").arg(url).spawn();

        #[cfg(not(any(target_os = "windows", target_os = "macos", unix)))]
        let result: Result<std::process::Child, std::io::Error> = Err(
            std::io::Error::new(
                std::io::ErrorKind::Unsupported,
                "Unsupported operating system",
            ),
        );

        result
            .map(|_| ())
            .map_err(|error| format!("Could not open Steam login in the browser: {error}"))
}

fn write_browser_response(stream: &mut TcpStream, status: &str, body: &str) {
        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        let _ = stream.write_all(response.as_bytes());
}

fn read_openid_callback(listener: TcpListener) -> Result<HashMap<String, String>, String> {
        let (mut stream, _) = listener
            .accept()
            .map_err(|error| format!("Could not receive Steam login callback: {error}"))?;

        let mut buffer = [0_u8; 16 * 1024];
        let bytes_read = stream
            .read(&mut buffer)
            .map_err(|error| format!("Could not read Steam login callback: {error}"))?;
        let request = String::from_utf8_lossy(&buffer[..bytes_read]);
        let request_target = request
            .lines()
            .next()
            .and_then(|line| line.split_whitespace().nth(1))
            .ok_or_else(|| "Invalid Steam login callback".to_string())?;

        let callback_url = reqwest::Url::parse(&format!("http://127.0.0.1{request_target}"))
            .map_err(|error| format!("Invalid Steam login callback URL: {error}"))?;

        if callback_url.path() != "/steam/callback" {
            write_browser_response(
                &mut stream,
                "400 Bad Request",
                "Invalid Dragon Launcher callback.",
            );
            return Err("Invalid Steam login callback path".to_string());
        }

        let parameters = callback_url
            .query_pairs()
            .map(|(key, value)| (key.into_owned(), value.into_owned()))
            .collect();

        write_browser_response(
            &mut stream,
            "200 OK",
            "Steam login received. You can close this browser window.",
        );

        Ok(parameters)
}

async fn verify_openid_callback(
        parameters: HashMap<String, String>,
        expected_return_to: &str,
) -> Result<String, String> {
        if parameters.get("openid.mode").map(String::as_str) != Some("id_res") {
            return Err("Steam login was cancelled or rejected".to_string());
        }

        if parameters.get("openid.return_to").map(String::as_str) != Some(expected_return_to) {
            return Err("Steam returned an unexpected login callback".to_string());
        }

        let claimed_identifier = parameters
            .get("openid.claimed_id")
            .ok_or_else(|| "Steam did not return an account identifier".to_string())?;
        let steam_id = claimed_identifier
            .strip_prefix("https://steamcommunity.com/openid/id/")
            .ok_or_else(|| "Steam returned an invalid account identifier".to_string())?
            .to_string();
        validate_steam_id(&steam_id)?;

        let mut verification_parameters = parameters
            .into_iter()
            .collect::<Vec<(String, String)>>();
        verification_parameters.push((
            "openid.mode".to_string(),
            "check_authentication".to_string(),
        ));

        let response = Client::new()
            .post(STEAM_OPENID_URL)
            .form(&verification_parameters)
            .send()
            .await
            .map_err(|error| format!("Could not verify Steam login: {error}"))?;

        if !response.status().is_success() {
            return Err(format!(
                "Steam OpenID verification failed with status {}",
                response.status()
            ));
        }

        let response_body = response
            .text()
            .await
            .map_err(|error| format!("Could not read Steam login verification: {error}"))?;

        if !response_body.contains("is_valid:true") {
            return Err("Steam OpenID verification was rejected".to_string());
        }

        Ok(steam_id)
}

pub async fn login_with_steam() -> Result<String, String> {
        let listener = TcpListener::bind("127.0.0.1:0")
            .map_err(|error| format!("Could not start local Steam login callback: {error}"))?;
        let port = listener
            .local_addr()
            .map_err(|error| format!("Could not determine local Steam callback port: {error}"))?
            .port();
        let return_to = format!("http://127.0.0.1:{port}/steam/callback");
        let mut login_url = reqwest::Url::parse(STEAM_OPENID_URL)
            .map_err(|error| format!("Could not build Steam login URL: {error}"))?;
        login_url
            .query_pairs_mut()
            .append_pair("openid.ns", "http://specs.openid.net/auth/2.0")
            .append_pair("openid.mode", "checkid_setup")
            .append_pair(
                "openid.identity",
                "http://specs.openid.net/auth/2.0/identifier_select",
            )
            .append_pair(
                "openid.claimed_id",
                "http://specs.openid.net/auth/2.0/identifier_select",
            )
            .append_pair("openid.return_to", &return_to)
            .append_pair("openid.realm", &format!("http://127.0.0.1:{port}"));

        open_browser(login_url.as_str())?;

    let parameters = tokio::task::spawn_blocking(move || read_openid_callback(listener))
        .await
        .map_err(|error| format!("Steam login callback task failed: {error}"))??;

    verify_openid_callback(parameters, &return_to).await
}

async fn get_json<T: for<'de> Deserialize<'de>>(
    _client: &Client,
    request: reqwest::RequestBuilder,
) -> Result<T, String> {
    let response = request
        .send()
        .await
        .map_err(|error| format!("Steam request failed: {error}"))?;

    if !response.status().is_success() {
        return Err(format!("External Steam request failed with status {}", response.status()));
    }

    response
        .json::<T>()
        .await
        .map_err(|error| format!("Invalid response from Steam: {error}"))
}

pub async fn get_owned_games(api_key: &str, steam_id: &str) -> Result<Vec<Game>, String> {
    validate_key(api_key, "Steam Web API key")?;
    validate_steam_id(steam_id)?;

    let client = Client::new();
    let response: OwnedGamesResponse = get_json(
        &client,
        client
            .get(STEAM_OWNED_GAMES_URL)
            .query(&[
                ("key", api_key),
                ("steamid", steam_id),
                ("include_appinfo", "true"),
                ("include_played_free_games", "true"),
                ("format", "json"),
            ]),
    )
    .await?;

    Ok(response
        .response
        .and_then(|body| body.games)
        .unwrap_or_default()
        .into_iter()
        .filter_map(|game| {
            let name = game.name?;
            Some(Game {
                id: game.appid,
                name,
                cover: None,
                header: None,
                logo: None,
                icon: None,
                background: None,
                platform: "Steam".to_string(),
                genres: Vec::new(),
                last_played: game.rtime_last_played.unwrap_or(0),
                played_minutes: game.playtime_forever.unwrap_or(0),
            })
        })
        .collect())
}

pub async fn get_game_details(app_id: u32) -> Result<Value, String> {
    let client = Client::new();
    let response: Value = get_json(
        &client,
        client
            .get(STEAM_APP_DETAILS_URL)
            .query(&[
                ("appids", app_id.to_string()),
                ("l", "english".to_string()),
            ]),
    )
    .await?;

    response
        .get(app_id.to_string())
        .and_then(|entry| entry.get("data"))
        .cloned()
        .ok_or_else(|| format!("Steam game {app_id} was not found"))
}

fn cdn_assets(app_id: u32) -> (String, String, String, String, String) {
    (
        format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{app_id}/library_600x900.jpg"),
        format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{app_id}/library_hero.jpg"),
        format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{app_id}/logo.png"),
        String::new(),
        format!("https://cdn.akamai.steamstatic.com/steam/apps/{app_id}/library_hero.jpg"),
    )
}

fn first_url(value: &Value) -> Option<String> {
    let data = value.get("data").unwrap_or(value);
    let item = data
        .as_array()
        .and_then(|items| items.first())
        .or_else(|| data.as_object().map(|_| data))?;

    item.get("url")
        .and_then(Value::as_str)
        .map(ToOwned::to_owned)
}

async fn get_steamgriddb_asset(
    client: &Client,
    endpoint: &str,
    api_key: &str,
) -> Result<Option<String>, String> {
    let response = client
        .get(format!("{STEAMGRIDDB_BASE_URL}{endpoint}"))
        .bearer_auth(api_key)
        .send()
        .await
        .map_err(|error| format!("SteamGridDB request failed: {error}"))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED
        || response.status() == reqwest::StatusCode::FORBIDDEN
    {
        return Err("SteamGridDB rejected the configured API key".to_string());
    }

    if !response.status().is_success() {
        return Ok(None);
    }

    let payload = response
        .json::<Value>()
        .await
        .map_err(|error| format!("Invalid SteamGridDB response: {error}"))?;

    Ok(first_url(&payload))
}

fn cache_local_asset(
    source: Option<PathBuf>,
    cache_root: &Path,
    app_id: u32,
    kind: &str,
) -> Result<Option<String>, String> {
    source
        .map(|path| copy_asset_to_cache(&path, cache_root, app_id, kind))
        .transpose()
        .map(|path| path.map(|path| path.to_string_lossy().into_owned()))
}

type Type = Result<(Option<String>, Option<String>, Option<String>, Option<String>, Option<String>), String>;

fn local_steam_assets(
    app_id: u32,
    cache_root: &Path,
) -> Type
{
    let Some(paths) = discover_steam_paths() else {
        return Ok((None, None, None, None, None));
    };
    let LocalAssets {
        capsule,
        header,
        hero,
        logo,
        icon,
    } = resolve_local_assets(&paths, app_id);

    Ok((
        cache_local_asset(capsule, cache_root, app_id, "covers")?,
        cache_local_asset(header, cache_root, app_id, "headers")?,
        cache_local_asset(hero, cache_root, app_id, "background")?,
        cache_local_asset(logo, cache_root, app_id, "logo")?,
        cache_local_asset(icon, cache_root, app_id, "icon")?,
    ))
}

pub async fn get_assets(
    app_id: u32,
    platform: &str,
    steamgriddb_api_key: Option<&str>,
    cache_root: &Path,
) -> Result<SteamAssets, String> {
    let has_external_fallback = steamgriddb_api_key
        .map(|key| !key.trim().is_empty())
        .unwrap_or(false);
    let client = Client::new();
    let lookup_platform = match platform.to_ascii_lowercase().as_str() {
        "epic" => "epic",
        "gog" => "gog",
        _ => "steam",
    };
    let (mut capsule, header, mut hero, mut logo, mut icon) =
        if lookup_platform == "steam" {
            local_steam_assets(app_id, cache_root)?
        } else {
            (None, None, None, None, None)
        };
    let has_local_asset = capsule.is_some()
        || header.is_some()
        || hero.is_some()
        || logo.is_some()
        || icon.is_some();

    if has_external_fallback
        && (capsule.is_none() || hero.is_none() || logo.is_none() || icon.is_none())
    {
        let api_key = steamgriddb_api_key.unwrap_or_default();
        let game_endpoint = format!("/games/{lookup_platform}/{app_id}");
        let game_response = client
            .get(format!("{STEAMGRIDDB_BASE_URL}{game_endpoint}"))
            .bearer_auth(api_key)
            .send()
            .await
            .map_err(|error| format!("SteamGridDB request failed: {error}"))?;

        if game_response.status() == reqwest::StatusCode::UNAUTHORIZED
            || game_response.status() == reqwest::StatusCode::FORBIDDEN
        {
            return Err("SteamGridDB rejected the configured API key".to_string());
        }

        if game_response.status().is_success() {
            let payload = game_response
                .json::<Value>()
                .await
                .map_err(|error| format!("Invalid SteamGridDB response: {error}"))?;
            let game_id = payload
                .get("data")
                .and_then(|data| data.get("id"))
                .and_then(Value::as_u64);

            if let Some(game_id) = game_id {
                if capsule.is_none() {
                    capsule = get_steamgriddb_asset(
                        &client,
                        &format!("/grids/game/{game_id}"),
                        api_key,
                    )
                    .await?;
                }
                if hero.is_none() {
                    hero = get_steamgriddb_asset(
                        &client,
                        &format!("/heroes/game/{game_id}"),
                        api_key,
                    )
                    .await?;
                }
                if logo.is_none() {
                    logo = get_steamgriddb_asset(
                        &client,
                        &format!("/logos/game/{game_id}"),
                        api_key,
                    )
                    .await?;
                }
                if icon.is_none() {
                    icon = get_steamgriddb_asset(
                        &client,
                        &format!("/icons/game/{game_id}"),
                        api_key,
                    )
                    .await?;
                }
            }
        }
    }

    let has_sgdb_capsule = capsule.is_some() && !has_local_asset;

    if lookup_platform == "steam" || has_external_fallback {
        let (cdn_capsule, cdn_hero, cdn_logo, cdn_icon, _) = cdn_assets(app_id);
        capsule = capsule.or(Some(cdn_capsule));
        hero = hero.or(Some(cdn_hero.clone()));
        logo = logo.or(Some(cdn_logo));
        icon = icon.or(Some(cdn_icon));
    }

    Ok(SteamAssets {
        app_id,
        library_capsule: capsule.unwrap_or_default(),
        header: header.unwrap_or_default(),
        hero: hero.clone().unwrap_or_default(),
        logo: logo.unwrap_or_default(),
        icon: icon.unwrap_or_default(),
        background: hero.unwrap_or_default(),
        source: if has_local_asset {
            "steam-local".to_string()
        } else if has_sgdb_capsule {
            "steamgriddb".to_string()
        } else {
            "fallback".to_string()
        },
        platform: platform.to_lowercase(),
    })
}

async fn get_player_achievements_raw(
    client: &Client,
    app_id: u32,
    api_key: &str,
    steam_id: &str,
) -> Result<PlayerAchievementsResponse, String> {
    get_json(
        client,
        client
            .get(STEAM_PLAYER_ACHIEVEMENTS_URL)
            .query(&[
                ("key", api_key.to_string()),
                ("steamid", steam_id.to_string()),
                ("appid", app_id.to_string()),
                ("l", "en".to_string()),
            ]),
    )
    .await
}

async fn get_schema(
    client: &Client,
    app_id: u32,
    api_key: &str,
) -> Result<Option<SchemaGame>, String> {
    let response: SchemaResponse = get_json(
        client,
        client
            .get(STEAM_SCHEMA_FOR_GAME_URL)
            .query(&[
                ("key", api_key.to_string()),
                ("appid", app_id.to_string()),
                ("l", "en".to_string()),
            ]),
    )
    .await?;

    Ok(response.game)
}

async fn get_global_percentages(
    client: &Client,
    app_id: u32,
) -> Result<Option<GlobalPercentages>, String> {
    let response: GlobalResponse = get_json(
        client,
        client
            .get(STEAM_GLOBAL_ACHIEVEMENTS_URL)
            .query(&[("gameid", app_id.to_string())]),
    )
    .await?;

    Ok(response.achievementpercentages)
}

pub async fn get_player_achievements(
    app_id: u32,
    api_key: &str,
    steam_id: &str,
) -> Result<SteamAchievementPayload, String> {
    validate_key(api_key, "Steam Web API key")?;
    validate_steam_id(steam_id)?;

    let client = Client::new();
    let (player, schema, global, community) = tokio::join!(
        get_player_achievements_raw(&client, app_id, api_key, steam_id),
        get_schema(&client, app_id, api_key),
        get_global_percentages(&client, app_id),
        get_community_achievements(&client, app_id),
    );
    let player = player?;
    let schema = schema.unwrap_or(None);
    let global = global.unwrap_or(None);
    let community = match community {
        Ok(achievements) => achievements,
        Err(error) => {
            log::warn!("Falling back to Steam API achievement metadata: {error}");
            Vec::new()
        }
    };

    let player_by_name = player
        .playerstats
        .and_then(|stats| stats.achievements)
        .unwrap_or_default()
        .into_iter()
        .map(|achievement| (achievement.apiname.clone(), achievement))
        .collect::<std::collections::HashMap<_, _>>();
    let global_by_name = global
        .and_then(|percentages| percentages.achievements)
        .unwrap_or_default()
        .into_iter()
        .map(|achievement| (achievement.name.clone(), achievement.percent))
        .collect::<std::collections::HashMap<_, _>>();

    let schema_achievements = schema
        .and_then(|game| game.available_game_stats)
        .and_then(|stats| stats.achievements)
        .unwrap_or_default();
    let community_by_name = community
        .iter()
        .map(|achievement| (normalize_html_text(&achievement.name), achievement))
        .collect::<HashMap<_, _>>();
    let community_by_api_name = community
        .iter()
        .map(|achievement| (achievement.api_name.as_str(), achievement))
        .collect::<HashMap<_, _>>();

    let achievements = if schema_achievements.is_empty() {
        player_by_name
            .values()
            .map(|achievement| SteamAchievement {
                api_name: achievement.apiname.clone(),
                name: achievement.apiname.clone(),
                description: String::new(),
                hidden: false,
                icon: String::new(),
                icon_gray: String::new(),
                achieved: achievement.achieved == 1,
                unlock_time: achievement.unlocktime,
                global_percent: global_by_name.get(&achievement.apiname).copied(),
            })
            .collect::<Vec<_>>()
    } else {
        schema_achievements
            .into_iter()
            .map(|achievement| {
                let player_achievement = player_by_name.get(&achievement.name);
                let api_name = achievement.name.clone();
                let community_achievement = community_by_api_name
                    .get(achievement.name.as_str())
                    .copied()
                    .or_else(|| {
                        achievement
                            .display_name
                            .as_deref()
                            .map(normalize_html_text)
                            .and_then(|name| community_by_name.get(&name).copied())
                    });

                SteamAchievement {
                    api_name,
                    name: community_achievement
                        .map(|entry| entry.name.clone())
                        .or_else(|| achievement.display_name.clone())
                        .unwrap_or_else(|| achievement.name.clone()),
                    description: community_achievement
                        .map(|entry| entry.description.clone())
                        .or_else(|| achievement.description.clone())
                        .unwrap_or_default(),
                    hidden: achievement.hidden.unwrap_or(0) == 1,
                    icon: community_achievement
                        .map(|entry| entry.icon.clone())
                        .or_else(|| achievement.icon.clone())
                        .unwrap_or_default(),
                    icon_gray: community_achievement
                        .map(|entry| entry.icon_gray.clone())
                        .or_else(|| achievement.icongray.clone())
                        .unwrap_or_default(),
                    achieved: player_achievement
                        .map(|entry| entry.achieved == 1)
                        .unwrap_or(false),
                    unlock_time: player_achievement.and_then(|entry| entry.unlocktime),
                    global_percent: community_achievement
                        .and_then(|entry| entry.global_percent)
                        .or_else(|| global_by_name.get(&achievement.name).copied()),
                }
            })
            .collect::<Vec<_>>()
    };

    Ok(SteamAchievementPayload {
        app_id,
        steam_id: steam_id.to_string(),
        unlocked_count: achievements.iter().filter(|entry| entry.achieved).count(),
        total_count: achievements.len(),
        achievements,
    })
}

#[cfg(test)]
mod tests {
    use super::parse_community_achievements;

    #[test]
    fn parses_community_achievement_metadata() {
        let html = r#"
            <div class="achieveRow">
                <div class="achieveImgHolder"><img src="https://shared.fastly.steamstatic.com/community_assets/images/apps/123/icon.jpg"></div>
                <div class="achieveTxt">
                    <h3>First achievement</h3>
                    <h5>Complete the tutorial.</h5>
                </div>
                <div class="achievePercent">42,5%</div>
            </div>
        "#;

        let achievements =
            parse_community_achievements(html, 123).expect("valid achievement HTML");

        assert_eq!(achievements.len(), 1);
        assert_eq!(achievements[0].name, "First achievement");
        assert_eq!(achievements[0].description, "Complete the tutorial.");
        assert_eq!(
            achievements[0].icon,
            "https://shared.fastly.steamstatic.com/community_assets/images/apps/123/icon.jpg"
        );
        assert_eq!(achievements[0].global_percent, Some(42.5));
    }

    #[test]
    fn returns_no_achievements_without_achievement_rows() {
        let error =
            parse_community_achievements("<html><body>No achievements</body></html>", 123)
            .expect("selector parsing should succeed");

        assert!(error.is_empty());
    }

    #[test]
    fn parses_current_steam_ssr_achievement_schema() {
        let html = r#"
            <script id="valve-ssr-data" type="application/json">
            {
              "renderContext": {
                "queryData": "{\"queries\":[{\"queryKey\":[\"achievements\",123,\"schema_v2\"],\"state\":{\"data\":{\"groups\":[{\"achievements\":[{\"internal_key\":42,\"api_name\":\"ACH_FIRST\",\"name\":\"First achievement\",\"description\":\"Complete the tutorial.\",\"icon_achieved\":\"achieved.jpg\",\"icon_unachieved\":\"locked.jpg\"}]}]}}},{\"queryKey\":[\"achievements\",123,\"globalpercentages\"],\"state\":{\"data\":{\"percentages\":{\"42\":42.5}}}}]}"
              }
            }
            </script>
        "#;

        let achievements =
            parse_community_achievements(html, 123).expect("valid Steam SSR achievement data");

        assert_eq!(achievements.len(), 1);
        assert_eq!(achievements[0].api_name, "ACH_FIRST");
        assert_eq!(
            achievements[0].icon,
            "https://shared.fastly.steamstatic.com/community_assets/images/apps/123/achieved.jpg"
        );
        assert_eq!(
            achievements[0].icon_gray,
            "https://shared.fastly.steamstatic.com/community_assets/images/apps/123/locked.jpg"
        );
        assert_eq!(achievements[0].global_percent, Some(42.5));
    }
}

pub async fn get_player_achievements_batch(
    app_ids: &[u32],
    api_key: &str,
    steam_id: &str,
) -> Result<Vec<SteamAchievementPayload>, String> {
    const MAX_CONCURRENCY: usize = 8;
    let unique_app_ids = app_ids
        .iter()
        .copied()
        .collect::<std::collections::BTreeSet<_>>();
    let mut pending_app_ids = unique_app_ids.into_iter();
    let mut active_tasks = tokio::task::JoinSet::new();
    let mut results = Vec::new();
    let mut first_error = None;

    for _ in 0..MAX_CONCURRENCY {
        let Some(app_id) = pending_app_ids.next() else {
            break;
        };
        let api_key = api_key.to_owned();
        let steam_id = steam_id.to_owned();
        active_tasks.spawn(async move {
            get_player_achievements(app_id, &api_key, &steam_id).await
        });
    }

    while let Some(task_result) = active_tasks.join_next().await {
        match task_result {
            Ok(Ok(result)) => results.push(result),
            Ok(Err(error)) => {
                if first_error.is_none() {
                    first_error = Some(error);
                }
            }
            Err(error) => {
                if first_error.is_none() {
                    first_error = Some(format!("Achievement request task failed: {error}"));
                }
            }
        }

        if let Some(app_id) = pending_app_ids.next() {
            let api_key = api_key.to_owned();
            let steam_id = steam_id.to_owned();
            active_tasks.spawn(async move {
                get_player_achievements(app_id, &api_key, &steam_id).await
            });
        }
    }

    if results.is_empty() && !app_ids.is_empty() {
        return Err(first_error.unwrap_or_else(|| {
            "Steam returned no achievement data for the requested games".to_string()
        }));
    }

    results.sort_by_key(|result| result.app_id);
    Ok(results)
}
