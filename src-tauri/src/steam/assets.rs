use imagesize::size;
use std::cmp::Ordering;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Clone, Debug, Default)]
pub struct SteamPaths {
    pub root: PathBuf,
    pub libraries: Vec<PathBuf>,
}

#[derive(Clone, Debug, Default)]
pub struct LocalAssets {
    pub capsule: Option<PathBuf>,
    pub header: Option<PathBuf>,
    pub hero: Option<PathBuf>,
    pub logo: Option<PathBuf>,
    pub icon: Option<PathBuf>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum AssetKind {
    Capsule,
    Header,
    Hero,
    Logo,
    Icon,
}

#[derive(Clone, Debug)]
struct Candidate {
    path: PathBuf,
    score: i32,
}

const EMPTY_IMAGE_BYTES: &[u8] = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;";

pub fn discover_steam_paths() -> Option<SteamPaths> {
    let root = steam_install_path()?;
    let mut libraries = vec![root.join("steamapps")];

    let libraryfolders = root.join("steamapps").join("libraryfolders.vdf");
    if let Ok(content) = fs::read_to_string(libraryfolders) {
        for path in parse_library_paths(&content) {
            let steamapps = path.join("steamapps");
            if !libraries.iter().any(|existing| existing == &steamapps) {
                libraries.push(steamapps);
            }
        }
    }

    Some(SteamPaths { root, libraries })
}

pub fn resolve_local_assets(paths: &SteamPaths, app_id: u32) -> LocalAssets {
    let mut assets = LocalAssets::default();

    for (kind, destination) in [
        (AssetKind::Capsule, &mut assets.capsule),
        (AssetKind::Header, &mut assets.header),
        (AssetKind::Hero, &mut assets.hero),
        (AssetKind::Logo, &mut assets.logo),
        (AssetKind::Icon, &mut assets.icon),
    ] {
        *destination = find_custom_asset(&paths.root, app_id, kind)
            .or_else(|| find_library_cache_asset(&paths.root, app_id, kind));
    }

    assets.capsule = assets.capsule.or_else(|| assets.hero.clone());

    assets
}

pub fn copy_asset_to_cache(
    source: &Path,
    cache_root: &Path,
    app_id: u32,
    kind: &str,
) -> Result<PathBuf, String> {
    let destination = asset_cache_path(cache_root, app_id, kind);
    ensure_asset_cache_directory(&destination)?;
    fs::copy(source, &destination)
        .map_err(|error| format!("Could not cache Steam asset {}: {error}", source.display()))?;

    Ok(destination)
}

pub fn cache_empty_asset(
    cache_root: &Path,
    app_id: u32,
    kind: &str,
) -> Result<PathBuf, String> {
    let destination = asset_cache_path(cache_root, app_id, kind);
    ensure_asset_cache_directory(&destination)?;
    fs::write(&destination, EMPTY_IMAGE_BYTES)
        .map_err(|error| {
            format!(
                "Could not cache empty Steam asset {}: {error}",
                destination.display()
            )
        })?;

    Ok(destination)
}

fn asset_cache_path(cache_root: &Path, app_id: u32, kind: &str) -> PathBuf {
    cache_root
        .join("images")
        .join("Steam")
        .join(kind)
        .join(format!("{app_id}.webp"))
}

fn ensure_asset_cache_directory(destination: &Path) -> Result<(), String> {
    let parent = destination
        .parent()
        .ok_or_else(|| "Could not determine Steam asset cache directory".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|error| format!("Could not create Steam asset cache directory: {error}"))
}

fn steam_install_path() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        use winreg::RegKey;

        for (hive, key_path) in [
            (HKEY_CURRENT_USER, "Software\\Valve\\Steam"),
            (HKEY_LOCAL_MACHINE, "SOFTWARE\\WOW6432Node\\Valve\\Steam"),
            (HKEY_LOCAL_MACHINE, "SOFTWARE\\Valve\\Steam"),
        ] {
            let key = RegKey::predef(hive).open_subkey(key_path).ok();
            if let Some(path) = key
                .and_then(|key| key.get_value::<String, _>("InstallPath").ok())
                .map(PathBuf::from)
                .filter(|path| path.is_dir())
            {
                return Some(path);
            }
        }

        if let Some(path) = [
            std::env::var_os("PROGRAMFILES(X86)").map(PathBuf::from),
            std::env::var_os("PROGRAMFILES").map(PathBuf::from),
        ]
        .into_iter()
        .flatten()
        .map(|path| path.join("Steam"))
        .find(|path| path.is_dir())
        {
            return Some(path);
        }
    }

    None
}

fn parse_library_paths(content: &str) -> Vec<PathBuf> {
    let mut paths = Vec::new();

    for line in content.lines() {
        let trimmed = line.trim();
        if !trimmed.starts_with("\"path\"") {
            continue;
        }

        let Some(value) = quoted_values(trimmed).nth(1) else {
            continue;
        };
        let path = value.replace("\\\\", "\\");
        if !path.is_empty() {
            paths.push(PathBuf::from(path));
        }
    }

    paths
}

fn quoted_values(line: &str) -> impl Iterator<Item = &str> {
    line.split('"')
        .enumerate()
        .filter_map(|(index, value)| (index % 2 == 1).then_some(value))
}

fn find_custom_asset(root: &Path, app_id: u32, kind: AssetKind) -> Option<PathBuf> {
    let userdata = root.join("userdata");
    let entries = fs::read_dir(userdata).ok()?;
    let mut candidates = Vec::new();

    for entry in entries.flatten() {
        let grid = entry.path().join("config").join("grid");
        let names = match kind {
            AssetKind::Capsule => vec![format!("{app_id}p.png"), format!("{app_id}.png")],
            AssetKind::Header => vec![format!("{app_id}.png")],
            AssetKind::Hero => vec![format!("{app_id}_hero.png")],
            AssetKind::Logo => vec![format!("{app_id}_logo.png")],
            AssetKind::Icon => vec![format!("{app_id}_emblem.png")],
        };

        for (priority, name) in names.into_iter().enumerate() {
            let path = grid.join(name);
            if path.is_file() && is_supported_image(&path) && size(&path).is_ok() {
                candidates.push((priority, path));
            }
        }
    }

    candidates.sort_by(|left, right| left.0.cmp(&right.0).then_with(|| left.1.cmp(&right.1)));
    candidates.into_iter().next().map(|(_, path)| path)
}

fn find_library_cache_asset(root: &Path, app_id: u32, kind: AssetKind) -> Option<PathBuf> {
    let directory = root
        .join("appcache")
        .join("librarycache")
        .join(app_id.to_string());
    let mut candidates = Vec::new();

    collect_library_cache_candidates(&directory, kind, None, &mut candidates);

    candidates.sort_by(compare_candidates);
    candidates
        .into_iter()
        .next()
        .map(|candidate| candidate.path)
}

fn collect_library_cache_candidates(
    directory: &Path,
    kind: AssetKind,
    directory_kind: Option<AssetKind>,
    candidates: &mut Vec<Candidate>,
) {
    let Ok(entries) = fs::read_dir(directory) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            let child_kind = library_cache_asset_kind(path.file_name()).or(directory_kind);
            collect_library_cache_candidates(&path, kind, child_kind, candidates);
            continue;
        }

        if !path.is_file() || !is_supported_image(&path) {
            continue;
        }

        let candidate = match (directory_kind, kind) {
            (Some(AssetKind::Logo), AssetKind::Logo)
            | (Some(AssetKind::Capsule), AssetKind::Capsule)
            | (Some(AssetKind::Header), AssetKind::Header)
            | (Some(AssetKind::Hero), AssetKind::Hero) => classify_candidate_with_hint(&path, kind),
            (Some(_), AssetKind::Icon) => None,
            _ => classify_candidate(&path, kind),
        };

        if let Some(candidate) = candidate {
            candidates.push(candidate);
        }
    }
}

fn library_cache_asset_kind(name: Option<&std::ffi::OsStr>) -> Option<AssetKind> {
    match name?.to_str()?.to_ascii_lowercase().as_str() {
        "library_capsule" => Some(AssetKind::Capsule),
        "library_header" => Some(AssetKind::Header),
        "library_hero" => Some(AssetKind::Hero),
        "logo" => Some(AssetKind::Logo),
        _ => None,
    }
}

fn classify_candidate(path: &Path, kind: AssetKind) -> Option<Candidate> {
    classify_candidate_with_hint_inner(path, kind, false)
}

fn classify_candidate_with_hint(path: &Path, kind: AssetKind) -> Option<Candidate> {
    classify_candidate_with_hint_inner(path, kind, true)
}

fn classify_candidate_with_hint_inner(
    path: &Path,
    kind: AssetKind,
    explicit_directory: bool,
) -> Option<Candidate> {
    let name = path.file_name()?.to_str()?.to_ascii_lowercase();
    let dimensions = size(path).ok()?;
    let width = dimensions.width as f64;
    let height = dimensions.height as f64;
    let ratio = width / height;

    let (score, expected_ratio, ratio_tolerance, minimum_dimensions) = match kind {
        AssetKind::Capsule => {
            if !explicit_directory
                && (name.contains("logo") || name.contains("hero") || name.contains("header"))
            {
                return None;
            }
            let score = if explicit_directory {
                400
            } else if name.contains("600x900") {
                300
            } else if name.contains("300x450") {
                290
            } else if name.contains("capsule") {
                250
            } else {
                100
            };
            (score, 2.0 / 3.0, 0.2, (200, 300))
        }
        AssetKind::Header => {
            if !explicit_directory && (name.contains("logo") || name.contains("hero")) {
                return None;
            }
            let score = if explicit_directory {
                400
            } else if name.contains("header") {
                300
            } else if name.contains("460x215") || name.contains("920x430") {
                290
            } else {
                100
            };
            (score, 920.0 / 430.0, 0.3, (400, 180))
        }
        AssetKind::Hero => {
            let is_named_library_hero = is_named_library_hero(&name);
            if !explicit_directory
                && (name.contains("logo") || name.contains("header") || name.contains("blur"))
            {
                return None;
            }
            let score = if explicit_directory {
                400
            } else if is_named_library_hero {
                350
            } else if name.contains("hero") {
                300
            } else if name.contains("1920x620") || name.contains("3840x1240") {
                290
            } else {
                100
            };
            if is_named_library_hero && !explicit_directory {
                (score, 3840.0 / 1240.0, f64::MAX, (200, 200))
            } else {
                (score, 3840.0 / 1240.0, 0.35, (800, 250))
            }
        }
        AssetKind::Logo => {
            if !explicit_directory && (!name.contains("logo") || !has_alpha_channel(path)) {
                return None;
            }
            (
                if explicit_directory { 400 } else { 300 },
                1.0,
                f64::MAX,
                (1, 1),
            )
        }
        AssetKind::Icon => {
            let has_icon_name = name.contains("icon") || name.contains("emblem");
            if !explicit_directory && !is_root_icon_candidate(&name, width, height) {
                return None;
            }
            (
                if explicit_directory {
                    400
                } else if has_icon_name {
                    300
                } else {
                    250
                },
                1.0,
                f64::MAX,
                (1, 1),
            )
        }
    };

    if !matches_asset_shape(
        kind,
        width,
        height,
        ratio,
        expected_ratio,
        ratio_tolerance,
        minimum_dimensions,
    ) {
        return None;
    }

    let ratio_score = (100.0 - ((ratio - expected_ratio).abs() * 100.0)).max(0.0) as i32;
    Some(Candidate {
        path: path.to_path_buf(),
        score: score + ratio_score,
    })
}

fn is_probable_root_icon_dimensions(width: f64, height: f64) -> bool {
    width == height && width > 0.0
}

fn is_named_library_hero(name: &str) -> bool {
    Path::new(name)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .is_some_and(|stem| stem == "library_hero")
}

fn is_root_icon_candidate(name: &str, width: f64, height: f64) -> bool {
    let has_icon_name = name.contains("icon") || name.contains("emblem");
    let has_other_asset_name = [
        "logo",
        "hero",
        "header",
        "capsule",
        "library_",
    ]
    .iter()
    .any(|marker| name.contains(marker));

    has_icon_name || (!has_other_asset_name && is_probable_root_icon_dimensions(width, height))
}

fn matches_asset_shape(
    kind: AssetKind,
    width: f64,
    height: f64,
    ratio: f64,
    expected_ratio: f64,
    ratio_tolerance: f64,
    minimum_dimensions: (i32, i32),
) -> bool {
    width >= f64::from(minimum_dimensions.0)
        && height >= f64::from(minimum_dimensions.1)
        && (kind == AssetKind::Logo
            || kind == AssetKind::Icon
            || (ratio - expected_ratio).abs() <= ratio_tolerance)
}

fn compare_candidates(left: &Candidate, right: &Candidate) -> Ordering {
    right
        .score
        .cmp(&left.score)
        .then_with(|| left.path.cmp(&right.path))
}

fn is_supported_image(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|extension| extension.to_str())
            .map(|extension| extension.to_ascii_lowercase())
            .as_deref(),
        Some("jpg" | "jpeg" | "png" | "webp")
    )
}

fn has_alpha_channel(path: &Path) -> bool {
    let is_png = path
        .extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| extension.eq_ignore_ascii_case("png"))
        .unwrap_or(false);

    if !is_png {
        return false;
    }

    let Ok(bytes) = fs::read(path) else {
        return false;
    };

    bytes.len() > 25
        && bytes.starts_with(b"\x89PNG\r\n\x1a\n")
        && matches!(bytes[25], 3 | 4 | 6)
}

#[cfg(test)]
mod tests {
    use super::{
        classify_candidate, is_probable_root_icon_dimensions, is_root_icon_candidate,
        library_cache_asset_kind, matches_asset_shape, parse_library_paths, resolve_local_assets,
        AssetKind, SteamPaths,
    };
    use std::fs;
    use std::path::Path;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temporary_library_cache() -> (std::path::PathBuf, std::path::PathBuf) {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock must be after Unix epoch")
            .as_nanos();
        let root = std::env::temp_dir().join(format!(
            "dragon-launcher-steam-assets-{}-{unique}",
            std::process::id()
        ));
        let cache = root
            .join("appcache")
            .join("librarycache")
            .join("123");
        fs::create_dir_all(&cache).expect("temporary cache directory should be created");
        (root, cache)
    }

    fn write_png_header(path: &Path, width: u32, height: u32, color_type: u8) {
        let mut bytes = b"\x89PNG\r\n\x1a\n".to_vec();
        let mut ihdr = b"IHDR".to_vec();
        ihdr.extend_from_slice(&width.to_be_bytes());
        ihdr.extend_from_slice(&height.to_be_bytes());
        ihdr.extend_from_slice(&[8, color_type, 0, 0, 0]);
        bytes.extend_from_slice(&(ihdr.len() as u32).to_be_bytes());
        bytes.extend_from_slice(&ihdr);
        bytes.extend_from_slice(&png_crc32(&ihdr).to_be_bytes());
        fs::write(path, bytes).expect("temporary PNG should be written");
    }

    fn png_crc32(bytes: &[u8]) -> u32 {
        let mut crc = 0xffff_ffff;
        for byte in bytes {
            crc ^= u32::from(*byte);
            for _ in 0..8 {
                crc = if crc & 1 == 1 {
                    (crc >> 1) ^ 0xedb8_8320
                } else {
                    crc >> 1
                };
            }
        }
        !crc
    }

    fn steam_paths(root: &Path) -> SteamPaths {
        SteamPaths {
            root: root.to_path_buf(),
            libraries: Vec::new(),
        }
    }

    fn remove_temporary_cache(root: &Path) {
        fs::remove_dir_all(root).expect("temporary cache should be removed");
    }

    #[test]
    fn parses_steam_library_paths() {
        let paths = parse_library_paths(
            "\"libraryfolders\"\n{\n  \"0\"\n  {\n    \"path\" \"C:\\\\\\\\Games\\\\SteamLibrary\"\n  }\n}",
        );

        assert_eq!(paths[0], Path::new(r"C:\Games\SteamLibrary"));
    }

    #[test]
    fn rejects_non_logo_candidates_without_alpha() {
        let path = Path::new("library_600x900.jpg");
        assert!(classify_candidate(path, AssetKind::Logo).is_none());
    }

    #[test]
    fn rejects_square_images_as_heroes() {
        assert!(!matches_asset_shape(
            AssetKind::Hero,
            512.0,
            512.0,
            1.0,
            3840.0 / 1240.0,
            0.35,
            (800, 250),
        ));
    }

    #[test]
    fn accepts_standard_hero_dimensions() {
        assert!(matches_asset_shape(
            AssetKind::Hero,
            1920.0,
            620.0,
            1920.0 / 620.0,
            3840.0 / 1240.0,
            0.35,
            (800, 250),
        ));
    }

    #[test]
    fn resolves_named_root_hero_with_nonstandard_dimensions() {
        let (root, cache) = temporary_library_cache();
        let hero = cache.join("library_hero.png");
        write_png_header(&hero, 446, 334, 2);

        let assets = resolve_local_assets(&steam_paths(&root), 123);

        assert_eq!(assets.hero.as_deref(), Some(hero.as_path()));
        assert_eq!(assets.capsule.as_deref(), Some(hero.as_path()));
        remove_temporary_cache(&root);
    }

    #[test]
    fn ignores_blurred_root_hero() {
        let (root, cache) = temporary_library_cache();
        let blur = cache.join("library_hero_blur.png");
        write_png_header(&blur, 192, 62, 2);

        let assets = resolve_local_assets(&steam_paths(&root), 123);

        assert!(assets.hero.is_none());
        assert!(assets.capsule.is_none());
        remove_temporary_cache(&root);
    }

    #[test]
    fn accepts_indexed_png_logo() {
        let (root, cache) = temporary_library_cache();
        let logo = cache.join("logo.png");
        write_png_header(&logo, 566, 228, 3);

        let assets = resolve_local_assets(&steam_paths(&root), 123);

        assert_eq!(assets.logo.as_deref(), Some(logo.as_path()));
        remove_temporary_cache(&root);
    }

    #[test]
    fn caches_a_transparent_placeholder_asset() {
        let (root, _) = temporary_library_cache();
        let path = super::cache_empty_asset(&root, 123, "logo")
            .expect("empty asset should be cached successfully");

        assert_eq!(
            fs::read(&path)
                .expect("cached empty asset should be readable")
                .as_slice(),
            super::EMPTY_IMAGE_BYTES
        );

        remove_temporary_cache(&root);
    }

    #[test]
    fn maps_nested_library_cache_directories_to_asset_kinds() {
        assert_eq!(
            library_cache_asset_kind(Some(std::ffi::OsStr::new("library_capsule"))),
            Some(AssetKind::Capsule)
        );
        assert_eq!(
            library_cache_asset_kind(Some(std::ffi::OsStr::new("library_header"))),
            Some(AssetKind::Header)
        );
        assert_eq!(
            library_cache_asset_kind(Some(std::ffi::OsStr::new("library_hero"))),
            Some(AssetKind::Hero)
        );
        assert_eq!(
            library_cache_asset_kind(Some(std::ffi::OsStr::new("logo"))),
            Some(AssetKind::Logo)
        );
        assert_eq!(
            library_cache_asset_kind(Some(std::ffi::OsStr::new("icon"))),
            None
        );
    }

    #[test]
    fn accepts_opaque_root_icon_dimensions() {
        assert!(is_probable_root_icon_dimensions(32.0, 32.0));
        assert!(is_probable_root_icon_dimensions(512.0, 512.0));
        assert!(!is_probable_root_icon_dimensions(128.0, 64.0));
        assert!(is_root_icon_candidate("a1b2c3d4.jpg", 512.0, 512.0));
        assert!(!is_root_icon_candidate("logo.png", 512.0, 512.0));
    }
}
