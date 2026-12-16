//! Le web dont volta a besoin, et rien d'autre : paroles, pochettes, photos d'artistes, clips.
use serde_json::{json, Value};
use std::time::Duration;

const AUTORISES: [&str; 6] = [
    "https://lrclib.net/api/",                  // paroles synchronisées ligne par ligne
    "https://lyrics.kugou.com/search?",         // l'heure de chaque mot
    "https://lyrics.kugou.com/download?",
    "https://itunes.apple.com/search?",         // pochettes en grand, durée de l'album
    "https://api.deezer.com/",                  // photos d'artistes
    "https://www.youtube.com/oembed?",          // titre d'un clip
];

pub fn encoder(s: &str) -> String {
    let mut o = String::new();
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => o.push(b as char),
            _ => o.push_str(&format!("%{b:02X}")),
        }
    }
    o
}

pub fn decoder(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(if b[i] == b'+' { b' ' } else { b[i] });
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[tauri::command(async)]
pub fn web(url: String) -> Result<String, String> {
    if !AUTORISES.iter().any(|a| url.starts_with(a)) {
        return Err("adresse refusée".into());
    }
    ureq::get(&url)
        .set("User-Agent", concat!("volta/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(8))
        .call()
        .map_err(|e| e.to_string())?
        .into_string()
        .map_err(|e| e.to_string())
}

/// Lit la chaîne JSON qui suit `cle` dans un morceau de page.
fn chaine_apres(s: &str, cle: &str) -> Option<String> {
    let debut = s.find(cle)? + cle.len();
    let b = s.as_bytes();
    let mut i = debut;
    while i < b.len() && b[i] != b'"' {
        i += if b[i] == b'\\' { 2 } else { 1 };
    }
    serde_json::from_str::<String>(&format!("\"{}\"", s.get(debut..i.min(b.len()))?)).ok()
}

fn chercher_une_fois(q: &str) -> Vec<Value> {
    let Ok(rep) = ureq::get(&format!("https://www.youtube.com/results?search_query={}", encoder(q)))
        .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")
        .set("Accept-Language", "fr")
        .set("Cookie", "SOCS=CAI")
        .timeout(Duration::from_secs(8))
        .call()
    else {
        return vec![];
    };
    let Ok(page) = rep.into_string() else { return vec![] };
    let repere = "\"videoRenderer\":{\"videoId\":\"";
    let mut out: Vec<Value> = vec![];
    let mut reste = page.as_str();
    while let Some(i) = reste.find(repere) {
        reste = &reste[i + repere.len()..];
        let Some(id) = reste.get(..11) else { break };
        if !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') || out.iter().any(|x| x["id"] == id) {
            continue;
        }
        let mut n = reste.len().min(6000);
        while !reste.is_char_boundary(n) {
            n -= 1;
        }
        let bout = &reste[..n];
        let titre = chaine_apres(bout, "\"title\":{\"runs\":[{\"text\":\"").unwrap_or_default();
        let chaine = bout.find("\"ownerText\"").and_then(|k| chaine_apres(&bout[k..], "\"text\":\"")).unwrap_or_default();
        let secs = bout
            .find("\"lengthText\"")
            .and_then(|k| chaine_apres(&bout[k..], "\"simpleText\":\""))
            .map(|t| t.split(':').fold(0u64, |a, p| a * 60 + p.trim().parse::<u64>().unwrap_or(0)))
            .unwrap_or(0);
        out.push(json!({ "id": id, "titre": titre, "chaine": chaine, "secs": secs }));
        if out.len() >= 8 {
            break;
        }
    }
    out
}

/// Cherche le clip officiel d'un titre (pour l'image seulement : il reste muet).
#[tauri::command(async)]
pub fn chercher_clip(q: String) -> Vec<Value> {
    let r = chercher_une_fois(&q);
    if !r.is_empty() {
        return r;
    }
    std::thread::sleep(Duration::from_millis(700));
    chercher_une_fois(&q)
}

/// Une image (pochette, photo d'artiste) rendue en data: URL, pour que l'interface puisse en lire les couleurs.
#[tauri::command(async)]
pub fn web_image(url: String) -> Result<String, String> {
    use base64::Engine;
    use std::io::Read;
    let hote = url.strip_prefix("https://").and_then(|r| r.split('/').next()).unwrap_or("");
    let ok = hote.ends_with(".mzstatic.com") || hote == "i.scdn.co" || hote.ends_with(".googleusercontent.com") || hote.ends_with(".ggpht.com")
        || hote == "i.ytimg.com" || hote.ends_with(".dzcdn.net");
    if !ok {
        return Err("adresse refusée".into());
    }
    let rep = ureq::get(&url).timeout(Duration::from_secs(8)).call().map_err(|e| e.to_string())?;
    let mime = rep.content_type().to_string();
    let mut b = vec![];
    rep.into_reader().take(6_000_000).read_to_end(&mut b).map_err(|e| e.to_string())?;
    Ok(format!("data:{};base64,{}", if mime.starts_with("image/") { mime.as_str() } else { "image/jpeg" }, base64::engine::general_purpose::STANDARD.encode(b)))
}
