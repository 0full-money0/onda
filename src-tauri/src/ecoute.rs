//! Ce que volta entend et voit du PC :
//! - le son qui sort des haut-parleurs (jamais le micro), mesuré 30 fois par seconde : rythme en direct, carte du son ;
//! - sous Windows, le titre que joue une autre app (Spotify, navigateur…), pour la suivre.
use crate::etat::{maintenant, systeme_vide, Etat};
use serde_json::json;
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

/// Le son du PC, en quatre mesures : niveau, basses (< 150 Hz), aigus (pente du signal), bande de la voix (300–3 400 Hz).
/// En cinquième, les mêmes basses, aigus et voix par tranches de 10 ms : c'est là-dedans que `rythme.js` trouve le tempo.
pub fn son(app: AppHandle) {
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
    let hote = cpal::default_host();
    let Some(dev) = hote.default_output_device() else { return };
    let Ok(cfg) = dev.default_output_config() else { return };
    if cfg.sample_format() != cpal::SampleFormat::F32 {
        return;
    }
    let ch = cfg.channels().max(1) as usize;
    let sr = cfg.sample_rate().0 as f32;
    let coef = |hz: f32| 1.0 - (-std::f32::consts::TAU * hz / sr).exp();
    let (kb, kvb, kvh) = (coef(150.0), coef(300.0), coef(3400.0));
    // sommes : niveau, basses, aigus, voix, nombre d'échantillons
    let somme = Arc::new(Mutex::new(([0f32; 4], 0u32, Instant::now())));
    let s2 = somme.clone();
    let tranches = Arc::new(Mutex::new(Vec::<[f32; 3]>::with_capacity(64)));
    let t2 = tranches.clone();
    let par_tranche = (cfg.sample_rate().0 / 100).max(1);
    let (mut fin, mut nf) = ([0f32; 3], 0u32);
    let (mut bas, mut avant, mut vb, mut vh) = (0f32, 0f32, 0f32, 0f32);
    let flux = dev.build_input_stream(
        &cfg.config(),
        move |data: &[f32], _: &cpal::InputCallbackInfo| {
            let mut a = [0f32; 4];
            let mut n = 0u32;
            for fr in data.chunks(ch) {
                let m = fr.iter().sum::<f32>() / ch as f32;
                bas += kb * (m - bas);
                let d = m - avant;
                avant = m;
                vb += kvb * (m - vb);
                vh += kvh * ((m - vb) - vh);
                a[0] += m * m;
                a[1] += bas * bas;
                a[2] += d * d;
                a[3] += vh * vh;
                n += 1;
                fin[0] += bas * bas;
                fin[1] += d * d;
                fin[2] += vh * vh;
                nf += 1;
                if nf >= par_tranche {
                    let mut t = t2.lock().unwrap();
                    if t.len() < 64 {
                        t.push(fin.map(|x| (x / nf as f32).sqrt()));
                    }
                    fin = [0.0; 3];
                    nf = 0;
                }
            }
            let mut g = s2.lock().unwrap();
            for i in 0..4 {
                g.0[i] += a[i];
            }
            g.1 += n;
            g.2 = Instant::now();
        },
        |_| {},
        None,
    );
    let Ok(flux) = flux else { return };
    if flux.play().is_err() {
        return;
    }
    let mut muet = true;
    loop {
        std::thread::sleep(Duration::from_millis(33));
        let (a, n, dernier) = {
            let mut g = somme.lock().unwrap();
            let v = (g.0, g.1, g.2);
            g.0 = [0.0; 4];
            g.1 = 0;
            v
        };
        let r = |x: f32| if n > 0 { (x / n as f32).sqrt() } else { 0.0 };
        if n == 0 && dernier.elapsed() < Duration::from_millis(120) {
            continue;
        }
        let (l, b, h, v) = (r(a[0]), r(a[1]), r(a[2]), r(a[3]));
        if l == 0.0 {
            if muet {
                continue;
            }
            muet = true;
        } else {
            muet = false;
        }
        let t: Vec<[f32; 3]> = std::mem::take(&mut *tranches.lock().unwrap());
        let _ = app.emit("son", json!([l, b, h, v, t]));
    }
}

#[cfg(windows)]
pub fn systeme(app: AppHandle, e: Arc<Etat>, ordres: mpsc::Receiver<String>) {
    use base64::Engine;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Gestion,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Statut,
    };
    use windows::Storage::Streams::DataReader;
    unsafe {
        let _ = windows::Win32::System::WinRT::RoInitialize(windows::Win32::System::WinRT::RO_INIT_MULTITHREADED);
    }
    let g = loop {
        match Gestion::RequestAsync().and_then(|o| o.get()) {
            Ok(g) => break g,
            Err(_) => std::thread::sleep(Duration::from_secs(2)),
        }
    };
    let joue = |s: &Session| s.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).map(|p| p == Statut::Playing).unwrap_or(false);
    let choisir = |g: &Gestion| -> Option<Session> {
        // volta lui-même n'est pas une source : sa fenêtre de plateforme se présente comme l'app volta
        let soi = |s: &Session| s.SourceAppUserModelId().map(|x| x.to_string().to_lowercase()).unwrap_or_default().contains("volta");
        let liste: Vec<Session> = g.GetSessions().map(|l| l.into_iter().filter(|s| !soi(s)).collect()).unwrap_or_default();
        liste.iter().find(|s| joue(s)).cloned().or_else(|| g.GetCurrentSession().ok().filter(|s| !soi(s)))
    };
    let (mut cle, mut sig, mut envoi, mut debut, mut essais_pochette, mut taille_pochette) =
        (String::from("\0"), String::new(), Instant::now(), Instant::now(), 0u32, 0usize);
    loop {
        if let Ok(o) = ordres.recv_timeout(Duration::from_millis(500)) {
            if let Some(s) = choisir(&g) {
                let _ = match o.as_str() {
                    "toggle" => s.TryTogglePlayPauseAsync().and_then(|x| x.get()),
                    "next" => s.TrySkipNextAsync().and_then(|x| x.get()),
                    "prev" => s.TrySkipPreviousAsync().and_then(|x| x.get()),
                    _ => Ok(false),
                };
            }
        }
        let sources: Vec<_> = g
            .GetSessions()
            .map(|l| l.into_iter().map(|s| json!({ "id": s.SourceAppUserModelId().map(|x| x.to_string()).unwrap_or_default(), "joue": joue(&s) })).collect())
            .unwrap_or_default();
        let sources = serde_json::Value::Array(sources);
        if *e.sources.lock().unwrap() != sources {
            *e.sources.lock().unwrap() = sources.clone();
            let _ = app.emit("sources", &sources);
        }
        let Some(s) = choisir(&g) else {
            if !cle.is_empty() {
                cle.clear();
                *e.systeme.lock().unwrap() = systeme_vide();
                let _ = app.emit("systeme", systeme_vide());
            }
            continue;
        };
        let lu = (|| -> windows::core::Result<_> {
            let p = s.TryGetMediaPropertiesAsync()?.get()?;
            let tl = s.GetTimelineProperties()?;
            let duree = tl.EndTime()?.Duration / 10_000;
            let mut pos = tl.Position()?.Duration / 10_000;
            let j = joue(&s);
            let maj = tl.LastUpdatedTime()?.UniversalTime;
            if j && maj > 0 {
                let d = (maintenant() * 10_000 + 116_444_736_000_000_000 - maj) / 10_000;
                if d > 0 && d < 86_400_000 {
                    pos += d;
                }
            }
            Ok((p.Title()?.to_string(), p.Artist()?.to_string(), p.AlbumTitle()?.to_string(), s.SourceAppUserModelId()?.to_string(), j, pos, duree, p))
        })();
        let Ok((titre, artiste, album, appli, j, pos, duree, props)) = lu else { continue };
        let k = format!("{titre}|{artiste}");
        if k != cle {
            cle = k;
            debut = Instant::now();
            essais_pochette = 10;
            taille_pochette = usize::MAX;
        }
        let pos = if duree > 0 { pos.min(duree) } else { debut.elapsed().as_millis() as i64 };
        let st = json!({ "titre": titre, "artiste": artiste, "album": album, "app": appli, "joue": j, "pos": pos, "duree": duree, "a": maintenant() });
        *e.systeme.lock().unwrap() = st.clone();
        let s2 = format!("{titre}|{artiste}|{appli}|{j}|{duree}");
        if s2 != sig || envoi.elapsed() >= Duration::from_secs(2) {
            sig = s2;
            envoi = Instant::now();
            let _ = app.emit("systeme", &st);
        }
        if essais_pochette > 0 {
            essais_pochette -= 1;
            let img = (|| -> windows::core::Result<Vec<u8>> {
                let f = props.Thumbnail()?.OpenReadAsync()?.get()?;
                let n = f.Size()? as u32;
                let r = DataReader::CreateDataReader(&f)?;
                r.LoadAsync(n)?.get()?;
                let mut b = vec![0u8; n as usize];
                r.ReadBytes(&mut b)?;
                Ok(b)
            })();
            if let Ok(b) = img {
                if !b.is_empty() && b.len() != taille_pochette {
                    taille_pochette = b.len();
                    let mime = if b[0] == 0x89 { "image/png" } else { "image/jpeg" };
                    let url = format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(&b));
                    *e.pochette.lock().unwrap() = url.clone();
                    let _ = app.emit("pochette", url);
                }
            }
        }
    }
}

#[cfg(not(windows))]
pub fn systeme(_app: AppHandle, _e: Arc<Etat>, ordres: mpsc::Receiver<String>) {
    while ordres.recv().is_ok() {}
}
