//! La fenêtre de ta plateforme (Apple Music, Spotify, YouTube Music). Tu t'y connectes une fois ;
//! ensuite elle reste cachée et joue le son avec ton compte. volta lui parle par `plateforme.js`.
use serde_json::{json, Value};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const SCRIPT: &str = include_str!("plateforme.js");
pub const ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,HardwareMediaKeyHandling,IntensiveWakeUpThrottling,CalculateNativeWinOcclusion --ignore-gpu-blocklist --enable-gpu-rasterization --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
const ETIQUETTE: &str = "plateforme";

static NUMERO: AtomicU64 = AtomicU64::new(1);
static FILE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn accueil(service: &str) -> Option<&'static str> {
    Some(match service {
        "apple" => "https://music.apple.com/fr/search",
        "spotify" => "https://open.spotify.com/",
        "ytmusic" => "https://music.youtube.com/",
        _ => return None,
    })
}
fn connexion(service: &str) -> Option<&'static str> {
    Some(match service {
        "apple" => "https://music.apple.com/fr/home",
        "spotify" => "https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F",
        "ytmusic" => "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fmusic.youtube.com%2F",
        _ => return None,
    })
}
fn service_de(w: &WebviewWindow) -> String {
    let h = w.url().ok().and_then(|u| u.host_str().map(String::from)).unwrap_or_default();
    match h.as_str() {
        "music.apple.com" => "apple",
        "open.spotify.com" => "spotify",
        "music.youtube.com" => "ytmusic",
        _ => "",
    }
    .into()
}

fn fenetre(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(ETIQUETTE)
}

fn creer(app: &AppHandle, url: &str) -> Result<WebviewWindow, String> {
    let principale = app.get_webview_window("volta").ok_or("fenêtre principale absente")?;
    let b = WebviewWindowBuilder::new(app, ETIQUETTE, WebviewUrl::External(url.parse().map_err(|_| "adresse invalide")?))
        .title("volta — ta plateforme")
        .decorations(false)
        .skip_taskbar(true)
        .visible(false)
        .initialization_script(SCRIPT)
        .additional_browser_args(ARGS);
    // Mac : la page se présente comme Safari (FairPlay) ; Linux : comme Chrome
    #[cfg(target_os = "macos")]
    let b = b.user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15");
    #[cfg(target_os = "linux")]
    let b = b.user_agent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
    let w = b.parent(&principale).map_err(|e| e.to_string())?.build().map_err(|e| e.to_string())?;
    ranger(app, &w);
    Ok(w)
}

/// Leçon : une page entièrement cachée est mise en veille par Windows, avec sa musique.
/// La fenêtre reste donc « affichée », réduite à 2 pixels dans un coin.
fn ranger(app: &AppHandle, w: &WebviewWindow) {
    let Some(p) = app.get_webview_window("volta") else { return };
    if let Ok(Some(m)) = p.primary_monitor() {
        let (o, t) = (m.position(), m.size());
        let _ = w.set_shadow(false);
        let _ = w.set_size(PhysicalSize::new(2, 2));
        let _ = w.set_position(PhysicalPosition::new(o.x + t.width as i32 - 2, o.y + t.height as i32 - 2));
        let _ = w.show();
        let _ = p.set_focus();
    }
    let _ = w.eval("window.__volta && window.__volta.voir(false)");
}

fn montrer(app: &AppHandle, w: &WebviewWindow) {
    let Some(p) = app.get_webview_window("volta") else { return };
    if let Ok(Some(m)) = p.primary_monitor() {
        let (o, t) = (m.position(), m.size());
        let (lw, lh) = (((t.width as f64) * 0.34).max(560.0).min(t.width as f64) as u32, (t.height as f64 * 0.74) as u32);
        let _ = w.set_shadow(true);
        let _ = w.set_size(PhysicalSize::new(lw, lh));
        let _ = w.set_position(PhysicalPosition::new(o.x + ((t.width - lw) / 2) as i32, o.y + ((t.height - lh) / 2) as i32));
        let _ = w.show();
        let _ = w.set_focus();
    }
    let _ = w.eval("window.__volta && window.__volta.voir(true)");
}

/// Ouvre la plateforme. `voir` : la montre pour que tu te connectes ; sinon elle se charge cachée.
#[tauri::command]
pub async fn plateforme_ouvrir(app: AppHandle, service: String, voir: bool) -> Result<(), String> {
    let url = if voir { connexion(&service) } else { accueil(&service) }.ok_or("service inconnu")?;
    let w = match fenetre(&app) {
        Some(w) => {
            if service_de(&w) != service || voir {
                let _ = w.eval(&format!("location.href = {}", serde_json::to_string(url).unwrap_or_default()));
            }
            w
        }
        None => creer(&app, url)?,
    };
    if voir {
        montrer(&app, &w);
    }
    Ok(())
}

/// Tu as fini de te connecter : la page repart, cachée, sur la plateforme.
#[tauri::command]
pub fn plateforme_cacher(app: AppHandle) {
    if let Some(w) = fenetre(&app) {
        ranger(&app, &w);
    }
}

/// Se déconnecter de volta : la fenêtre est détruite (ta session reste dans le navigateur intégré).
#[tauri::command]
pub fn plateforme_fermer(app: AppHandle) {
    if let Some(w) = fenetre(&app) {
        let _ = w.destroy();
    }
}

/// Une demande à la page de la plateforme ; la réponse arrive dans l'adresse (#volta=numéro.json).
#[tauri::command]
pub async fn plateforme(app: AppHandle, op: String, args: Option<Value>) -> Result<Value, String> {
    const OPS: [&str; 12] = ["compte", "biblio", "liste", "chercher", "station", "jouer", "etat", "pause", "reprendre", "aller", "volume", "silence"];
    if !OPS.contains(&op.as_str()) {
        return Err("demande inconnue".into());
    }
    let w = fenetre(&app).ok_or("plateforme fermée")?;
    let _tour = FILE.lock().await;   // une demande à la fois : les réponses ne se croisent pas
    let n = NUMERO.fetch_add(1, Ordering::Relaxed);
    let args = args.unwrap_or(json!({})).to_string();
    let _ = w.eval(&format!("window.__volta && window.__volta.appel({n}, {op:?}, {args})"));
    let longue = matches!(op.as_str(), "biblio" | "jouer" | "compte");
    let essais = if longue { 600 } else { 120 };   // 60 s ou 12 s
    let repere = format!("volta={n}.");
    for _ in 0..essais {
        tokio::time::sleep(Duration::from_millis(100)).await;
        let Ok(u) = w.url() else { continue };
        if let Some(d) = u.fragment().and_then(|f| f.strip_prefix(repere.as_str())) {
            let texte = crate::web::decoder(d);
            let _ = w.eval("history.replaceState(history.state, '', location.pathname + location.search)");
            return serde_json::from_str(&texte).map_err(|e| e.to_string());
        }
    }
    Err("la plateforme ne répond pas".into())
}

#[tauri::command]
pub fn plateforme_service(app: AppHandle) -> String {
    fenetre(&app).map(|w| service_de(&w)).unwrap_or_default()
}
