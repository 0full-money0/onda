//! L'état partagé de volta : réglages (un fichier JSON), titre en cours vu par Windows, pochette.
use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{mpsc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, State};

pub struct Etat {
    pub reglages: Mutex<Value>,
    chemin: PathBuf,
    /// Ce que Windows dit qui joue (titre, artiste, position…), mis à jour par `ecoute`.
    pub systeme: Mutex<Value>,
    pub pochette: Mutex<String>,
    pub sources: Mutex<Value>,
    /// Ordres pour le lecteur de Windows (« toggle », « next », « prev »).
    pub ordres: Mutex<mpsc::Sender<String>>,
}
pub type E<'a> = State<'a, std::sync::Arc<Etat>>;

/// Le dossier des données. Il garde le nom de la toute première version : tes connexions et tes réglages y sont déjà.
pub fn dossier() -> PathBuf {
    let home = || std::env::var("HOME").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from("."));
    if cfg!(windows) {
        std::env::var("APPDATA").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from(".")).join("Lueur")
    } else if cfg!(target_os = "macos") {
        home().join("Library/Application Support/Onda")
    } else {
        std::env::var("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(|_| home().join(".config")).join("Onda")
    }
}

pub fn maintenant() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

pub fn systeme_vide() -> Value {
    json!({ "titre": "", "artiste": "", "album": "", "app": "", "joue": false, "pos": 0, "duree": 0, "a": maintenant() })
}

impl Etat {
    pub fn charger(ordres: mpsc::Sender<String>) -> Etat {
        let dir = dossier();
        let _ = fs::create_dir_all(&dir);
        let chemin = dir.join("volta.json");
        let mut reglages = json!({
            "service": "",          // apple, spotify, ytmusic, ou vide (fichiers / ce que joue le PC)
            "clip": true,           // le clip muet en fond quand il existe
            "veille": 20,           // secondes sans bouger avant l'edit (0 = jamais)
            "style": "auto",        // style de l'edit
            "plein": true,          // plein écran
            "volume": 100
        });
        if let Some(Value::Object(lu)) = fs::read_to_string(&chemin).ok().and_then(|t| serde_json::from_str(&t).ok()) {
            for (k, v) in lu {
                reglages[k] = v;
            }
        } else if let Some(Value::Object(ancien)) = fs::read_to_string(dir.join("settings.json")).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()) {
            // première ouverture de volta : on garde le service déjà connecté et le dossier de musique
            for k in ["service", "libDir"] {
                if let Some(v) = ancien.get(k) {
                    reglages[k] = v.clone();
                }
            }
        }
        Etat {
            reglages: Mutex::new(reglages),
            chemin,
            systeme: Mutex::new(systeme_vide()),
            pochette: Mutex::new(String::new()),
            sources: Mutex::new(json!([])),
            ordres: Mutex::new(ordres),
        }
    }

    pub fn regler(&self, app: &AppHandle, patch: &Value) -> Value {
        let tout = {
            let mut r = self.reglages.lock().unwrap();
            if let (Some(o), Some(p)) = (r.as_object_mut(), patch.as_object()) {
                for (k, v) in p {
                    o.insert(k.clone(), v.clone());
                }
            }
            r.clone()
        };
        let tmp = self.chemin.with_extension("tmp");
        if fs::write(&tmp, serde_json::to_string_pretty(&tout).unwrap_or_default()).is_ok() {
            let _ = fs::rename(&tmp, &self.chemin);
        }
        let _ = app.emit("reglages", &tout);
        tout
    }

    pub fn reglage(&self, k: &str) -> Value {
        self.reglages.lock().unwrap().get(k).cloned().unwrap_or(Value::Null)
    }
}

#[tauri::command]
pub fn demarrage(e: E) -> Value {
    json!({
        "reglages": *e.reglages.lock().unwrap(),
        "systeme": *e.systeme.lock().unwrap(),
        "pochette": *e.pochette.lock().unwrap(),
        "sources": *e.sources.lock().unwrap(),
        "os": std::env::consts::OS,
        "version": env!("CARGO_PKG_VERSION"),
    })
}

#[tauri::command]
pub fn regler(app: AppHandle, e: E, patch: Value) -> Value {
    e.regler(&app, &patch)
}

/// Commande pour l'app qui joue sur le PC (quand volta suit une autre app).
#[tauri::command]
pub fn ordre_systeme(e: E, nom: String) {
    if ["toggle", "next", "prev"].contains(&nom.as_str()) {
        let _ = e.ordres.lock().unwrap().send(nom);
    }
}
