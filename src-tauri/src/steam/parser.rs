use super::assets::discover_steam_paths;
use serde::Serialize;
use std::fs;

#[derive(Serialize)]
pub struct Game {
    pub id: u32,
    pub name: String,
    pub last_played: u64,
    pub played_minutes: u64,
    pub platform: String,
}

pub fn get_local_steam_games() -> Vec<Game> {
    let mut games = vec![];

    let Some(steam_paths) = discover_steam_paths() else {
        return games;
    };

    for steamapps in steam_paths.libraries {
        let Ok(entries) = fs::read_dir(steamapps) else {
            continue;
        };

        for entry in entries.flatten() {
            let path = entry.path();
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };

            if !name.starts_with("appmanifest_") {
                continue;
            }

            let content = fs::read_to_string(&path).unwrap_or_default();

            let id = content
                .lines()
                .find(|l| l.contains("\"appid\""))
                .and_then(|l| l.split('"').nth(3))
                .unwrap_or("0")
                .parse::<u32>()
                .unwrap_or(0);

            let name = content
                .lines()
                .find(|l| l.contains("\"name\""))
                .and_then(|l| l.split('"').nth(3))
                .unwrap_or("Unknown")
                .to_string();

            let last_played = content
                .lines()
                .find(|l| l.contains("\"LastPlayed\""))
                .and_then(|l| l.split('"').nth(3))
                .unwrap_or("0")
                .parse::<u64>()
                .unwrap_or(0);

            games.push(Game {
                id,
                name,
                last_played,
                played_minutes: 0,
                platform: "Steam".to_string(),
            });
        }
    }

    games
}
