// volta — tes chansons en grand, avec leurs paroles. Le cœur de l'app (Rust, Tauri 2).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ecoute;
mod etat;
mod fichiers;
mod plateforme;
mod scan;
mod web;

use etat::{Etat, E};
use serde_json::{json, Value};
use std::sync::{mpsc, Arc};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent,
};

#[cfg(not(windows))]
const PORT: u16 = 47231;

fn appliquer_plein(w: &tauri::WebviewWindow, plein: bool) {
    if plein {
        let _ = w.set_decorations(false);
        let _ = w.set_fullscreen(true);
    } else {
        let _ = w.set_fullscreen(false);
        let _ = w.set_decorations(true);
        let _ = w.set_size(tauri::LogicalSize::new(1280.0, 800.0));
        let _ = w.center();
    }
}

fn montrer(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("volta") {
        let plein = app.state::<Arc<Etat>>().reglage("plein").as_bool().unwrap_or(true);
        let _ = w.show();
        appliquer_plein(&w, plein);
        let _ = w.set_focus();
    }
}

/// Quitter pour de bon. Si quelque chose retient l'app, elle s'arrête d'elle-même 1,5 s plus tard.
fn quitter(app: &AppHandle) {
    for (_, w) in app.webview_windows() {
        let _ = w.hide();
    }
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_millis(1500));
        std::process::exit(0);
    });
    app.exit(0);
}

#[tauri::command]
fn fenetre(app: AppHandle, e: E, action: String) {
    match action.as_str() {
        "plein" => {
            let plein = !e.reglage("plein").as_bool().unwrap_or(true);
            e.regler(&app, &json!({ "plein": plein }));
            if let Some(w) = app.get_webview_window("volta") {
                appliquer_plein(&w, plein);
            }
        }
        "reduire" => {
            if let Some(w) = app.get_webview_window("volta") {
                let _ = w.minimize();
            }
        }
        "montrer" => montrer(&app),
        "quitter" => quitter(&app),
        _ => {}
    }
}

/// Les touches lecture / suivant / précédent du clavier, seulement quand volta joue lui-même.
#[tauri::command]
fn touches(app: AppHandle, oui: bool) {
    use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Shortcut};
    let g = app.global_shortcut();
    for c in [Code::MediaPlayPause, Code::MediaTrackNext, Code::MediaTrackPrevious, Code::MediaStop] {
        let s = Shortcut::new(None, c);
        if oui && !g.is_registered(s) {
            let _ = g.register(s);
        } else if !oui && g.is_registered(s) {
            let _ = g.unregister(s);
        }
    }
}

#[tauri::command]
async fn maj_chercher(app: AppHandle) -> Result<Option<Value>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let u = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    Ok(u.map(|u| json!({ "version": u.version, "notes": u.body.clone().unwrap_or_default() })))
}

/// Télécharge la nouvelle version (signature vérifiée), ferme volta, l'installe et le relance.
#[tauri::command]
async fn maj_installer(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let u = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?.ok_or("aucune mise à jour")?;
    #[cfg(windows)]
    {
        // leçon : sous Windows, l'installateur échouait sans rien dire quand l'app tournait encore
        use std::os::windows::process::CommandExt;
        let octets = u.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
        let dir = std::env::temp_dir().join(format!("volta-{}", u.version));
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let inst = dir.join("volta-installation.exe");
        std::fs::write(&inst, &octets).map_err(|e| e.to_string())?;
        if std::fs::metadata(&inst).map(|m| m.len() as usize).unwrap_or(0) != octets.len() || octets.len() < 100_000 {
            return Err("téléchargement incomplet".into());
        }
        let moi = std::env::current_exe().map_err(|e| e.to_string())?;
        let exe = moi.file_name().and_then(|n| n.to_str()).unwrap_or("volta.exe").to_string();
        let sys = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into());
        // la ligne entière est entre guillemets en plus : cmd /C retire la première et la dernière paire
        let ligne = format!(
            "/C \"\"{sys}\\System32\\PING.EXE\" -n 3 127.0.0.1 >nul & \"{sys}\\System32\\taskkill.exe\" /im \"{exe}\" /f >nul 2>&1 & start \"\" /wait \"{inst}\" /P & start \"\" \"{moi}\"\"",
            inst = inst.display(),
            moi = moi.display()
        );
        std::process::Command::new(format!("{sys}\\System32\\cmd.exe")).raw_arg(&ligne).creation_flags(0x0800_0000 | 0x0000_0008).spawn().map_err(|e| e.to_string())?;
        app.exit(0);
        return Ok(());
    }
    #[allow(unreachable_code)]
    {
        u.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
        app.restart();
    }
}

fn main() {
    let (tx, rx) = mpsc::channel::<String>();
    let etat = Arc::new(Etat::charger(tx));
    let e2 = etat.clone();

    let b = tauri::Builder::default();
    // Mac et Linux : l'interface est servie depuis http://localhost, sinon YouTube refuse de montrer les clips
    #[cfg(not(windows))]
    let b = b.plugin(tauri_plugin_localhost::Builder::new(PORT).build());
    b.manage(etat.clone())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| montrer(app)))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, s, ev| {
                    use tauri_plugin_global_shortcut::{Code, ShortcutState};
                    if ev.state() != ShortcutState::Pressed {
                        return;
                    }
                    let nom = match s.key {
                        Code::MediaPlayPause | Code::MediaStop => "toggle",
                        Code::MediaTrackNext => "next",
                        Code::MediaTrackPrevious => "prev",
                        _ => return,
                    };
                    let _ = app.emit("touche", nom);
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            etat::demarrage, etat::regler, etat::ordre_systeme,
            web::web, web::chercher_clip, web::web_image,
            plateforme::plateforme, plateforme::plateforme_ouvrir, plateforme::plateforme_cacher, plateforme::plateforme_fermer, plateforme::plateforme_service,
            fichiers::fichiers_dossier, fichiers::fichiers_choisir, fichiers::fichiers_importer, fichiers::biblio_lire, fichiers::biblio_ecrire, fichiers::fichiers_deplacer, fichiers::fichiers_retirer,
            scan::scan_fichier, scan::scan_carte,
            fenetre, touches, maj_chercher, maj_installer
        ])
        .on_window_event(|w, ev| {
            if let WindowEvent::CloseRequested { .. } = ev {
                if w.label() == "volta" {
                    quitter(w.app_handle());
                }
            }
        })
        .setup(move |app| {
            let h = app.handle().clone();
            // la fenêtre est créée ici pour que le clip YouTube reçoive le réglage de qualité
            if let Some(c) = app.config().app.windows.iter().find(|w| w.label == "volta").cloned() {
                tauri::WebviewWindowBuilder::from_config(&h, &c)?.initialization_script_for_all_frames(include_str!("clip.js")).build()?;
            }
            fichiers::autoriser(&h, &fichiers::racine(&e2));
            #[cfg(not(windows))]
            if let Some(w) = app.get_webview_window("volta") {
                if let Ok(u) = tauri::Url::parse(&format!("http://localhost:{PORT}/index.html")) {
                    let _ = w.navigate(u);
                }
            }
            montrer(&h);

            let ouvrir = MenuItem::with_id(app, "ouvrir", "Ouvrir volta", true, None::<&str>)?;
            let fin = MenuItem::with_id(app, "quitter", "Quitter volta", true, None::<&str>)?;
            let mut icone = TrayIconBuilder::new()
                .tooltip("volta")
                .menu(&Menu::with_items(app, &[&ouvrir, &fin])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "ouvrir" => montrer(app),
                    "quitter" => quitter(app),
                    _ => {}
                })
                .on_tray_icon_event(|t, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                        montrer(t.app_handle());
                    }
                });
            if let Some(i) = app.default_window_icon() {
                icone = icone.icon(i.clone());
            }
            icone.build(app)?;

            let (h1, h2, e3) = (h.clone(), h.clone(), e2.clone());
            std::thread::spawn(move || ecoute::systeme(h1, e3, rx));
            std::thread::spawn(move || ecoute::son(h2));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("volta n'a pas pu démarrer");
}
