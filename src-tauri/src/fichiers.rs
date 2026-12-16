//! Ta propre musique : des fichiers copiés dans un dossier à toi (qui peut être dans OneDrive, Drive, Dropbox),
//! avec un fichier `volta-bibliotheque.json` pour les titres, les playlists et l'historique.
use crate::etat::{dossier, maintenant, Etat, E};
use serde_json::{json, Value};
use std::{fs, path::PathBuf, sync::Arc};
use tauri::{AppHandle, Manager};

const EXT: [&str; 9] = ["mp3", "flac", "m4a", "aac", "ogg", "opus", "wav", "wma", "alac"];
const BIBLIO: &str = "volta-bibliotheque.json";

pub fn racine(e: &Etat) -> PathBuf {
    match e.reglage("libDir").as_str() {
        Some(d) if !d.is_empty() => PathBuf::from(d),
        _ => dossier().join("Musique"),
    }
}

/// L'interface a le droit de lire ce dossier, et seulement lui.
pub fn autoriser(app: &AppHandle, r: &PathBuf) {
    let _ = fs::create_dir_all(r.join("Fichiers"));
    let _ = fs::create_dir_all(r.join("Pochettes"));
    let _ = app.asset_protocol_scope().allow_directory(r, true);
}

fn propre(s: &str) -> String {
    let t: String = s.chars().map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { ' ' } else { c }).collect();
    t.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(90).collect::<String>().trim().to_string()
}

fn sons(p: &PathBuf, out: &mut Vec<PathBuf>, prof: u32) {
    if p.is_dir() {
        if prof < 7 {
            for e in fs::read_dir(p).into_iter().flatten().flatten() {
                sons(&e.path(), out, prof + 1);
            }
        }
    } else if p.extension().and_then(|x| x.to_str()).is_some_and(|x| EXT.contains(&x.to_lowercase().as_str())) {
        out.push(p.clone());
    }
}

#[tauri::command]
pub fn fichiers_dossier(app: AppHandle, e: E) -> String {
    let r = racine(&e);
    autoriser(&app, &r);
    r.to_string_lossy().into_owned()
}

#[tauri::command]
pub async fn fichiers_choisir(app: AppHandle, dossier: bool) -> Vec<String> {
    use tauri_plugin_dialog::DialogExt;
    let d = app.dialog().file().set_title(if dossier { "Choisis un dossier de musique" } else { "Ajoute ta musique à volta" });
    if dossier {
        return d.blocking_pick_folder().and_then(|p| p.into_path().ok()).map(|p| vec![p.to_string_lossy().into_owned()]).unwrap_or_default();
    }
    d.add_filter("Musique", &EXT).blocking_pick_files().unwrap_or_default().into_iter().filter_map(|p| p.into_path().ok()).map(|p| p.to_string_lossy().into_owned()).collect()
}

/// Copie les fichiers dans ta bibliothèque, avec titre, artiste, album, durée et pochette.
#[tauri::command]
pub async fn fichiers_importer(app: AppHandle, chemins: Vec<String>) -> Vec<Value> {
    use lofty::prelude::*;
    let e = app.state::<Arc<Etat>>();
    let r = racine(&e);
    autoriser(&app, &r);
    let mut liste = vec![];
    for c in &chemins {
        sons(&PathBuf::from(c), &mut liste, 0);
    }
    let mut out = vec![];
    for (k, src) in liste.iter().enumerate() {
        let ext = src.extension().and_then(|x| x.to_str()).unwrap_or("mp3").to_lowercase();
        let nom_fichier = src.file_stem().and_then(|s| s.to_str()).unwrap_or("titre").to_string();
        let (mut nom, mut artiste, mut album, mut ms, mut image) = (String::new(), String::new(), String::new(), 0u64, None::<Vec<u8>>);
        if let Ok(f) = lofty::read_from_path(src) {
            ms = f.properties().duration().as_millis() as u64;
            if let Some(t) = f.primary_tag().or_else(|| f.first_tag()) {
                nom = t.title().map(|s| s.to_string()).unwrap_or_default();
                artiste = t.artist().map(|s| s.to_string()).unwrap_or_default();
                album = t.album().map(|s| s.to_string()).unwrap_or_default();
                image = t.pictures().first().map(|p| p.data().to_vec());
            }
        }
        if nom.is_empty() {
            // pas d'étiquette : « Artiste - Titre » dans le nom du fichier
            match nom_fichier.split_once(" - ") {
                Some((a, t)) => (artiste, nom) = (a.trim().into(), t.trim().into()),
                None => nom = nom_fichier.clone(),
            }
        }
        let base = propre(&if artiste.is_empty() { nom.clone() } else { format!("{artiste} - {nom}") });
        let base = if base.is_empty() { format!("titre {}", maintenant() + k as i64) } else { base };
        let mut rel = format!("Fichiers/{base}.{ext}");
        let mut i = 2;
        while r.join(&rel).exists() {
            if fs::metadata(r.join(&rel)).map(|m| m.len()).ok() == fs::metadata(src).map(|m| m.len()).ok() {
                break; // déjà là
            }
            rel = format!("Fichiers/{base} ({i}).{ext}");
            i += 1;
        }
        if !r.join(&rel).exists() && fs::copy(src, r.join(&rel)).is_err() {
            continue;
        }
        let mut pochette = String::new();
        if let Some(b) = image {
            let p = format!("Pochettes/{base}.jpg");
            if fs::write(r.join(&p), b).is_ok() {
                pochette = p;
            }
        }
        out.push(json!({ "id": rel, "fichier": rel, "nom": nom, "artiste": artiste, "album": album, "ms": ms, "pochette": pochette }));
    }
    out
}

/// La bibliothèque de volta. À la première ouverture, celle de l'ancienne version est reprise (tes fichiers ne bougent pas).
#[tauri::command]
pub fn biblio_lire(e: E) -> Value {
    let r = racine(&e);
    if let Some(v) = fs::read_to_string(r.join(BIBLIO)).ok().and_then(|t| serde_json::from_str(&t).ok()) {
        return v;
    }
    let ancien: Value = fs::read_to_string(r.join("onda-bibliotheque.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({}));
    let conv = |t: &Value| json!({ "id": t["id"], "fichier": t["file"], "nom": t["n"], "artiste": t["a"], "album": t["al"], "ms": t["ms"], "pochette": t["art"] });
    let titres: Vec<Value> = ancien["tracks"].as_array().map(|a| a.iter().map(conv).collect()).unwrap_or_default();
    json!({ "titres": titres, "playlists": [], "historique": [] })
}

#[tauri::command]
pub fn biblio_ecrire(e: E, donnees: Value) -> Result<(), String> {
    let r = racine(&e);
    let _ = fs::create_dir_all(&r);
    let tmp = r.join(format!("{BIBLIO}.tmp"));
    fs::write(&tmp, serde_json::to_string_pretty(&donnees).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(&tmp, r.join(BIBLIO)).map_err(|e| e.to_string())
}

/// Ranger la bibliothèque ailleurs (un dossier synchronisé, par exemple). Tout y est recopié.
#[tauri::command]
pub async fn fichiers_deplacer(app: AppHandle) -> Result<String, String> {
    use tauri_plugin_dialog::DialogExt;
    let e = app.state::<Arc<Etat>>();
    let Some(base) = app.dialog().file().set_title("Où ranger ta musique volta ?").blocking_pick_folder().and_then(|p| p.into_path().ok()) else {
        return Ok(racine(&e).to_string_lossy().into_owned());
    };
    let ancien = racine(&e);
    let neuf = if base.file_name().is_some_and(|n| n == "volta") { base } else { base.join("volta") };
    autoriser(&app, &neuf);
    if ancien != neuf && !neuf.join(BIBLIO).exists() {
        for sous in ["Fichiers", "Pochettes"] {
            for f in fs::read_dir(ancien.join(sous)).into_iter().flatten().flatten() {
                let _ = fs::copy(f.path(), neuf.join(sous).join(f.file_name()));
            }
        }
        let _ = fs::copy(ancien.join(BIBLIO), neuf.join(BIBLIO));
    }
    e.regler(&app, &json!({ "libDir": neuf.to_string_lossy() }));
    Ok(neuf.to_string_lossy().into_owned())
}

/// Retire un titre : la copie dans ta bibliothèque est supprimée ; le fichier d'origine n'est jamais touché.
#[tauri::command]
pub fn fichiers_retirer(e: E, fichier: String, pochette: String) {
    let r = racine(&e);
    for rel in [fichier, pochette] {
        if !rel.is_empty() && !rel.contains("..") && (rel.starts_with("Fichiers/") || rel.starts_with("Pochettes/")) {
            let _ = fs::remove_file(r.join(rel));
        }
    }
}
