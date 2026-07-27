use filetime::{set_file_mtime, FileTime};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs,
    io::{BufReader, Read},
    path::{Component, Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use walkdir::WalkDir;

const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff"];

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyIgnoreRules {
    sessions: Vec<String>,
    files: Vec<String>,
}

impl LegacyIgnoreRules {
    fn is_empty(&self) -> bool {
        self.sessions.is_empty() && self.files.is_empty()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    source_dir: String,
    target_dir: String,
    force_overwrite: bool,
    show_hidden_items: bool,
    start_date: String,
    start_time: String,
    end_date: String,
    end_time: String,
    size_enabled: bool,
    size_operator: String,
    size_value: String,
    size_unit: String,
    preview_pane_width: u32,
    #[serde(
        default,
        rename = "ignoreRules",
        skip_serializing_if = "LegacyIgnoreRules::is_empty"
    )]
    legacy_ignore_rules: LegacyIgnoreRules,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ImageItem {
    source_path: String,
    relative_path: String,
    session: String,
    size_bytes: u64,
    created_at: String,
    status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncResult {
    copied: usize,
    skipped_existing: usize,
    errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ArchiveResult {
    archived: usize,
    errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct DeleteResult {
    deleted: usize,
    errors: Vec<String>,
}

fn default_source_dir() -> String {
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("C:\\"))
        .join(".codex")
        .join("generated_images")
        .to_string_lossy()
        .replace('/', "\\")
}

fn default_config() -> AppConfig {
    AppConfig {
        source_dir: default_source_dir(),
        target_dir: String::new(),
        force_overwrite: false,
        show_hidden_items: false,
        start_date: String::new(),
        start_time: "00:00:00".to_string(),
        end_date: String::new(),
        end_time: "00:00:00".to_string(),
        size_enabled: false,
        size_operator: "greater".to_string(),
        size_value: String::new(),
        size_unit: "KiB".to_string(),
        preview_pane_width: 340,
        legacy_ignore_rules: LegacyIgnoreRules {
            sessions: vec![],
            files: vec![],
        },
    }
}

fn config_path() -> Result<PathBuf, String> {
    let base = dirs::config_dir().ok_or_else(|| "Cannot locate config directory".to_string())?;
    Ok(base.join("CodexImageSync").join("config-tauri.json"))
}

#[tauri::command]
fn load_config() -> Result<AppConfig, String> {
    let path = config_path()?;
    if !path.exists() {
        return Ok(default_config());
    }
    let raw = fs::read_to_string(path).map_err(|error| error.to_string())?;
    Ok(serde_json::from_str(&raw).unwrap_or_else(|_| default_config()))
}

#[tauri::command]
fn save_config(config: AppConfig) -> Result<(), String> {
    let path = config_path()?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let raw = serde_json::to_string_pretty(&config).map_err(|error| error.to_string())?;
    fs::write(path, raw).map_err(|error| error.to_string())
}

#[tauri::command]
fn scan_images(source_dir: String, target_dir: String) -> Result<Vec<ImageItem>, String> {
    let source = PathBuf::from(&source_dir);
    if !source.exists() {
        return Ok(vec![]);
    }
    let target_hashes = if target_dir.is_empty() {
        HashSet::new()
    } else {
        image_hashes(Path::new(&target_dir))?
    };
    let mut items = Vec::new();

    for entry in WalkDir::new(&source).into_iter().filter_map(Result::ok) {
        let path = entry.path();
        if !path.is_file() || !is_image(path) {
            continue;
        }
        let relative_path = path.strip_prefix(&source).map_err(|error| error.to_string())?;
        let session = if relative_path.components().count() > 1 {
            relative_path
                .components()
                .next()
                .map(|component| component.as_os_str().to_string_lossy().into_owned())
                .unwrap_or_default()
        } else {
            String::new()
        };
        let relative = relative_path.to_string_lossy().replace('/', "\\");
        let metadata = fs::metadata(path).map_err(|error| error.to_string())?;
        let status = if target_hashes.contains(&file_hash(path)?) {
            "synced"
        } else {
            "pending"
        };

        items.push(ImageItem {
            source_path: path.to_string_lossy().replace('/', "\\"),
            relative_path: relative,
            session,
            size_bytes: metadata.len(),
            created_at: system_time_to_iso(metadata.created().or_else(|_| metadata.modified()).unwrap_or(SystemTime::now())),
            status: status.to_string(),
        });
    }

    items.sort_by(|a, b| a.relative_path.to_lowercase().cmp(&b.relative_path.to_lowercase()));
    Ok(items)
}

#[tauri::command]
fn sync_images(
    target_dir: String,
    items: Vec<ImageItem>,
    force_overwrite: bool,
) -> Result<SyncResult, String> {
    let target = PathBuf::from(target_dir);
    let mut target_hashes = image_hashes(&target)?;
    let mut result = SyncResult {
        copied: 0,
        skipped_existing: 0,
        errors: vec![],
    };

    for item in items {
        let source = PathBuf::from(&item.source_path);
        let source_hash = match file_hash(&source) {
            Ok(hash) => hash,
            Err(error) => {
                result.errors.push(format!("{}: {}", item.relative_path, error));
                continue;
            }
        };
        if target_hashes.contains(&source_hash) {
            result.skipped_existing += 1;
            continue;
        }
        let destination = match synced_file_name(&item) {
            Ok(file_name) => target.join(file_name),
            Err(error) => {
                result.errors.push(format!("{}: {}", item.relative_path, error));
                continue;
            }
        };
        if destination.exists() && !force_overwrite {
            result.skipped_existing += 1;
            continue;
        }
        if let Some(parent) = destination.parent() {
            if let Err(error) = fs::create_dir_all(parent) {
                result.errors.push(format!("{}: {}", item.relative_path, error));
                continue;
            }
        }
        match fs::copy(&source, &destination) {
            Ok(_) => {
                if let Ok(metadata) = fs::metadata(&source) {
                    if let Ok(modified) = metadata.modified() {
                        let _ = set_file_mtime(&destination, FileTime::from_system_time(modified));
                    }
                }
                result.copied += 1;
                target_hashes.insert(source_hash);
            }
            Err(error) => result.errors.push(format!("{}: {}", item.relative_path, error)),
        }
    }

    Ok(result)
}

fn default_archive_dir() -> Result<PathBuf, String> {
    dirs::home_dir()
        .map(|home| home.join(".codex").join(".archived_images"))
        .ok_or_else(|| "Cannot locate home directory".to_string())
}

#[tauri::command]
fn archive_source_items(
    source_dir: String,
    relative_paths: Vec<String>,
    sessions: Vec<String>,
) -> Result<ArchiveResult, String> {
    archive_source_items_to(
        Path::new(&source_dir),
        &default_archive_dir()?,
        relative_paths,
        sessions,
    )
}

fn archive_source_items_to(
    source_dir: &Path,
    archive_dir: &Path,
    relative_paths: Vec<String>,
    sessions: Vec<String>,
) -> Result<ArchiveResult, String> {
    let root = fs::canonicalize(source_dir).map_err(|error| error.to_string())?;
    fs::create_dir_all(archive_dir).map_err(|error| error.to_string())?;
    let archive_root = fs::canonicalize(archive_dir).map_err(|error| error.to_string())?;
    if root.starts_with(&archive_root) || archive_root.starts_with(&root) {
        return Err("Archive directory must be outside the source directory".to_string());
    }

    let mut result = ArchiveResult {
        archived: 0,
        errors: vec![],
    };
    let mut candidates = HashSet::new();
    let mut session_directories = Vec::new();

    for relative_path in relative_paths {
        let requested = root.join(&relative_path);
        if fs::symlink_metadata(&requested)
            .map(|metadata| metadata.file_type().is_symlink())
            .unwrap_or(false)
        {
            result.errors.push(format!("{relative_path}: symbolic links are not archived"));
            continue;
        }
        match fs::canonicalize(requested) {
            Ok(path) if path.starts_with(&root) && path.is_file() && is_image(&path) => {
                candidates.insert(path);
            }
            Ok(_) => result.errors.push(format!("{relative_path}: invalid source image")),
            Err(error) => result.errors.push(format!("{relative_path}: {error}")),
        }
    }

    for session in sessions {
        let session_path = Path::new(&session);
        let mut components = session_path.components();
        if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
            result.errors.push(format!("{session}: invalid session"));
            continue;
        }
        let directory = match fs::canonicalize(root.join(session_path)) {
            Ok(path) if path.starts_with(&root) && path.is_dir() => path,
            Ok(_) => {
                result.errors.push(format!("{session}: invalid source session"));
                continue;
            }
            Err(error) => {
                result.errors.push(format!("{session}: {error}"));
                continue;
            }
        };
        for entry in WalkDir::new(&directory) {
            let entry = match entry {
                Ok(entry) => entry,
                Err(error) => {
                    result.errors.push(format!("{session}: {error}"));
                    continue;
                }
            };
            if !entry.path().is_file() {
                continue;
            }
            if fs::symlink_metadata(entry.path())
                .map(|metadata| metadata.file_type().is_symlink())
                .unwrap_or(true)
            {
                result.errors.push(format!("{session}: symbolic links are not archived"));
                continue;
            }
            match fs::canonicalize(entry.path()) {
                Ok(path) if path.starts_with(&root) => {
                    candidates.insert(path);
                }
                Ok(_) => result.errors.push(format!("{session}: invalid session file")),
                Err(error) => result.errors.push(format!("{session}: {error}")),
            }
        }
        session_directories.push(directory);
    }

    for source in candidates {
        let relative = source.strip_prefix(&root).map_err(|error| error.to_string())?;
        let destination = archive_root.join(relative);
        if fs::symlink_metadata(&destination).is_ok() {
            result
                .errors
                .push(format!("{}: archive destination already exists", relative.display()));
            continue;
        }
        if let Some(parent) = destination.parent() {
            if let Err(error) = fs::create_dir_all(parent) {
                result.errors.push(format!("{}: {error}", relative.display()));
                continue;
            }
            match fs::canonicalize(parent) {
                Ok(parent) if parent.starts_with(&archive_root) => {}
                Ok(_) => {
                    result.errors.push(format!("{}: invalid archive path", relative.display()));
                    continue;
                }
                Err(error) => {
                    result.errors.push(format!("{}: {error}", relative.display()));
                    continue;
                }
            }
        }
        match move_file(&source, &destination) {
            Ok(()) => result.archived += 1,
            Err(error) => result.errors.push(format!("{}: {error}", relative.display())),
        }
    }

    for directory in session_directories {
        for entry in WalkDir::new(directory)
            .contents_first(true)
            .into_iter()
            .filter_map(Result::ok)
            .filter(|entry| entry.path().is_dir())
        {
            let _ = fs::remove_dir(entry.path());
        }
    }

    Ok(result)
}

fn move_file(source: &Path, destination: &Path) -> Result<(), String> {
    if fs::rename(source, destination).is_ok() {
        return Ok(());
    }
    fs::copy(source, destination).map_err(|error| error.to_string())?;
    if let Err(error) = fs::remove_file(source) {
        let _ = fs::remove_file(destination);
        return Err(error.to_string());
    }
    Ok(())
}

#[tauri::command]
fn delete_source_images(source_dir: String, relative_paths: Vec<String>) -> Result<DeleteResult, String> {
    let root = fs::canonicalize(source_dir).map_err(|error| error.to_string())?;
    let mut result = DeleteResult {
        deleted: 0,
        errors: vec![],
    };

    for relative_path in relative_paths {
        let path = match fs::canonicalize(root.join(&relative_path)) {
            Ok(path) => path,
            Err(error) => {
                result.errors.push(format!("{relative_path}: {error}"));
                continue;
            }
        };
        if !path.starts_with(&root) || !path.is_file() || !is_image(&path) {
            result.errors.push(format!("{relative_path}: invalid source image"));
            continue;
        }
        match fs::remove_file(path) {
            Ok(()) => result.deleted += 1,
            Err(error) => result.errors.push(format!("{relative_path}: {error}")),
        }
    }

    Ok(result)
}

fn is_image(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| IMAGE_EXTENSIONS.contains(&extension.to_lowercase().as_str()))
        .unwrap_or(false)
}

fn image_hashes(directory: &Path) -> Result<HashSet<[u8; 32]>, String> {
    if !directory.exists() {
        return Ok(HashSet::new());
    }
    // ponytail: rehashes every image per scan; cache hashes by path and mtime if directories become large.
    WalkDir::new(directory)
        .into_iter()
        .filter_map(Result::ok)
        .filter(|entry| entry.path().is_file() && is_image(entry.path()))
        .map(|entry| file_hash(entry.path()))
        .collect()
}

fn file_hash(path: &Path) -> Result<[u8; 32], String> {
    let file = fs::File::open(path).map_err(|error| error.to_string())?;
    let mut reader = BufReader::new(file);
    let mut hasher = Sha256::new();
    let mut buffer = [0; 64 * 1024];
    loop {
        let read = reader.read(&mut buffer).map_err(|error| error.to_string())?;
        if read == 0 {
            return Ok(hasher.finalize().into());
        }
        hasher.update(&buffer[..read]);
    }
}

fn synced_file_name(item: &ImageItem) -> Result<String, String> {
    let file_name = Path::new(&item.source_path)
        .file_name()
        .ok_or_else(|| format!("Invalid source path: {}", item.source_path))?
        .to_string_lossy();
    Ok(if item.session.is_empty() {
        file_name.into_owned()
    } else {
        format!("{}_{}", item.session, file_name)
    })
}

fn system_time_to_iso(time: SystemTime) -> String {
    let seconds = time.duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    format!("{}Z", unix_seconds_to_datetime(seconds))
}

fn unix_seconds_to_datetime(seconds: u64) -> String {
    let days = seconds / 86_400;
    let secs_of_day = seconds % 86_400;
    let (year, month, day) = civil_from_days(days as i64);
    let hour = secs_of_day / 3_600;
    let minute = (secs_of_day % 3_600) / 60;
    let second = secs_of_day % 60;
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}")
}

fn civil_from_days(days_since_epoch: i64) -> (i64, u32, u32) {
    let z = days_since_epoch + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = mp + if mp < 10 { 3 } else { -9 };
    (y + if m <= 2 { 1 } else { 0 }, m as u32, d as u32)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_content_and_flattens_session_names() {
        let directory = std::env::temp_dir().join(format!(
            "codex-image-sync-{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        let source = directory.join("source.png");
        let target = directory.join("target");
        fs::create_dir_all(&target).unwrap();
        fs::write(&source, b"same image content").unwrap();
        fs::write(target.join("already-synced.png"), b"same image content").unwrap();

        assert!(image_hashes(&target).unwrap().contains(&file_hash(&source).unwrap()));
        assert_eq!(
            synced_file_name(&ImageItem {
                source_path: source.to_string_lossy().into_owned(),
                relative_path: "session-1\\source.png".to_string(),
                session: "session-1".to_string(),
                size_bytes: 0,
                created_at: String::new(),
                status: String::new(),
            })
            .unwrap(),
            "session-1_source.png"
        );

        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn deletes_only_images_inside_source_directory() {
        let directory = std::env::temp_dir().join(format!(
            "codex-image-sync-delete-{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        let source = directory.join("source");
        let image = source.join("nested").join("image.png");
        let text = source.join("note.txt");
        let outside = directory.join("outside.png");
        fs::create_dir_all(image.parent().unwrap()).unwrap();
        fs::write(&image, b"image").unwrap();
        fs::write(&text, b"text").unwrap();
        fs::write(&outside, b"outside").unwrap();

        let result = delete_source_images(
            source.to_string_lossy().into_owned(),
            vec![
                "nested/image.png".to_string(),
                "note.txt".to_string(),
                "../outside.png".to_string(),
            ],
        )
        .unwrap();

        assert_eq!(result.deleted, 1);
        assert_eq!(result.errors.len(), 2);
        assert!(!image.exists());
        assert!(text.exists());
        assert!(outside.exists());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn archives_files_and_sessions_with_relative_structure() {
        let directory = std::env::temp_dir().join(format!(
            "codex-image-sync-archive-{}-{}",
            std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        let source = directory.join("source");
        let archive = directory.join(".archived_images");
        let session_image = source.join("session-1").join("nested").join("image.png");
        let session_note = source.join("session-1").join("note.txt");
        let single_image = source.join("single.jpg");
        let outside = directory.join("outside.png");
        fs::create_dir_all(session_image.parent().unwrap()).unwrap();
        fs::write(&session_image, b"image").unwrap();
        fs::write(&session_note, b"note").unwrap();
        fs::write(&single_image, b"single").unwrap();
        fs::write(&outside, b"outside").unwrap();

        let result = archive_source_items_to(
            &source,
            &archive,
            vec!["single.jpg".to_string(), "../outside.png".to_string()],
            vec!["session-1".to_string()],
        )
        .unwrap();

        assert_eq!(result.archived, 3);
        assert_eq!(result.errors.len(), 1);
        assert!(archive.join("single.jpg").exists());
        assert!(archive.join("session-1").join("nested").join("image.png").exists());
        assert!(archive.join("session-1").join("note.txt").exists());
        assert!(!source.join("session-1").exists());
        assert!(outside.exists());
        fs::remove_dir_all(directory).unwrap();
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            load_config,
            save_config,
            scan_images,
            sync_images,
            archive_source_items,
            delete_source_images
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
