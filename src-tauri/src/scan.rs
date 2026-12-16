//! Le scan d'une chanson. On mesure le son par tranches de 20 ms (niveau, basses, aigus, voix),
//! puis on en tire ce dont l'edit a besoin : tempo, temps et mesures, énergie, parties, impacts.
//! La même analyse sert pour un fichier (décodé ici) et pour la « carte » enregistrée pendant l'écoute.
use serde_json::{json, Value};
use std::{fs::File, path::Path};
use symphonia::core::{audio::SampleBuffer, codecs::DecoderOptions, errors::Error as Erreur, formats::FormatOptions, io::MediaSourceStream, meta::MetadataOptions, probe::Hint};

const PAS: f32 = 20.0; // ms par tranche

pub struct Mesures {
    pub l: Vec<f32>,
    pub b: Vec<f32>,
    pub h: Vec<f32>,
    pub v: Vec<f32>,
}

fn decoder(chemin: &Path) -> Result<Mesures, String> {
    let mss = MediaSourceStream::new(Box::new(File::open(chemin).map_err(|e| e.to_string())?), Default::default());
    let mut hint = Hint::new();
    if let Some(x) = chemin.extension().and_then(|x| x.to_str()) {
        hint.with_extension(x);
    }
    let mut fmt = symphonia::default::get_probe().format(&hint, mss, &FormatOptions::default(), &MetadataOptions::default()).map_err(|e| e.to_string())?.format;
    let piste = fmt.default_track().ok_or("pas de son")?;
    let id = piste.id;
    let sr = piste.codec_params.sample_rate.ok_or("fréquence inconnue")? as f32;
    let mut dec = symphonia::default::get_codecs().make(&piste.codec_params, &DecoderOptions::default()).map_err(|e| e.to_string())?;
    let pas = ((sr * PAS / 1000.0) as usize).max(1);
    let coef = |hz: f32| 1.0 - (-std::f32::consts::TAU * hz / sr).exp();
    let (kb, kvb, kvh) = (coef(150.0), coef(300.0), coef(3400.0));
    let (mut bas, mut avant, mut vb, mut vh) = (0f32, 0f32, 0f32, 0f32);
    let mut a = [0f32; 4];
    let mut n = 0usize;
    let mut m = Mesures { l: vec![], b: vec![], h: vec![], v: vec![] };
    let mut tampon: Option<SampleBuffer<f32>> = None;
    loop {
        let p = match fmt.next_packet() {
            Ok(p) => p,
            Err(Erreur::IoError(_)) | Err(Erreur::ResetRequired) => break,
            Err(e) => return Err(e.to_string()),
        };
        if p.track_id() != id {
            continue;
        }
        let son = match dec.decode(&p) {
            Ok(s) => s,
            Err(Erreur::DecodeError(_)) => continue,
            Err(e) => return Err(e.to_string()),
        };
        let spec = *son.spec();
        let ch = spec.channels.count().max(1);
        if tampon.as_ref().map_or(true, |t| t.capacity() < son.capacity() * ch) {
            tampon = Some(SampleBuffer::new(son.capacity() as u64, spec));
        }
        let t = tampon.as_mut().unwrap();
        t.copy_interleaved_ref(son);
        for fr in t.samples().chunks(ch) {
            let x = fr.iter().take(2).sum::<f32>() / ch.min(2) as f32;
            bas += kb * (x - bas);
            let d = x - avant;
            avant = x;
            vb += kvb * (x - vb);
            vh += kvh * ((x - vb) - vh);
            a[0] += x * x;
            a[1] += bas * bas;
            a[2] += d * d;
            a[3] += vh * vh;
            n += 1;
            if n == pas {
                let q = pas as f32;
                m.l.push((a[0] / q).sqrt());
                m.b.push((a[1] / q).sqrt());
                m.h.push((a[2] / q).sqrt());
                m.v.push((a[3] / q).sqrt());
                a = [0.0; 4];
                n = 0;
            }
        }
    }
    if m.l.len() < 100 {
        return Err("son trop court ou illisible".into());
    }
    Ok(m)
}

fn centile(x: &[f32], p: f32) -> f32 {
    let mut s: Vec<f32> = x.iter().copied().filter(|v| v.is_finite()).collect();
    if s.is_empty() {
        return 1e-9;
    }
    s.sort_by(|a, b| a.total_cmp(b));
    s[((s.len() - 1) as f32 * p) as usize].max(1e-9)
}

fn lisser(x: &[f32], w: usize) -> Vec<f32> {
    let n = x.len();
    let h = w / 2;
    let mut cumul = vec![0f64; n + 1];
    for i in 0..n {
        cumul[i + 1] = cumul[i] + x[i] as f64;
    }
    (0..n).map(|i| {
        let (a, b) = (i.saturating_sub(h), (i + h + 1).min(n));
        ((cumul[b] - cumul[a]) / (b - a) as f64) as f32
    }).collect()
}

/// Les attaques : là où basses et aigus montent d'un coup.
fn attaques(m: &Mesures) -> Vec<f32> {
    let lg = |x: &[f32]| -> Vec<f32> { let r = centile(x, 0.5); x.iter().map(|v| (v / r + 0.02).ln()).collect() };
    let (b, h) = (lg(&m.b), lg(&m.h));
    let mut o: Vec<f32> = (0..b.len()).map(|i| if i == 0 { 0.0 } else { 0.6 * (b[i] - b[i - 1]).max(0.0) + 0.4 * (h[i] - h[i - 1]).max(0.0) }).collect();
    let fond = lisser(&o, 25);
    for i in 0..o.len() {
        o[i] = (o[i] - fond[i]).max(0.0);
    }
    o
}

pub fn analyser(m: &Mesures) -> Value {
    let n = m.l.len();
    let o = attaques(m);
    // tempo : autocorrélation des attaques entre 70 et 180 battements par minute, avec une préférence douce autour de 115
    let mut meilleur = (0f32, 0f32);
    let mut lag = 60000.0 / 180.0 / PAS;
    while lag <= 60000.0 / 70.0 / PAS {
        let (l0, fr) = (lag.floor() as usize, lag.fract());
        let mut s = 0f32;
        for i in 0..n.saturating_sub(l0 + 1) {
            s += o[i] * (o[i + l0] * (1.0 - fr) + o[i + l0 + 1] * fr);
        }
        let bpm = 60000.0 / (lag * PAS);
        let poids = (-((bpm / 115.0).ln().powi(2)) / (2.0 * 0.35f32.powi(2))).exp();
        if s * (0.6 + 0.4 * poids) > meilleur.0 {
            meilleur = (s * (0.6 + 0.4 * poids), lag);
        }
        lag += 0.05;
    }
    let periode = meilleur.1.max(1.0);
    // phase : la grille de temps qui tombe le plus sur les attaques
    let mut phase = (0f32, 0f32);
    let mut ph = 0f32;
    while ph < periode {
        let (mut s, mut t) = (0f32, ph);
        while (t as usize) < n {
            s += o[t as usize];
            t += periode;
        }
        if s > phase.0 {
            phase = (s, ph);
        }
        ph += 0.5;
    }
    let mut temps = vec![];
    let mut t = phase.1;
    while (t as usize) < n {
        temps.push(t);
        t += periode;
    }
    // premier temps de la mesure : celui des quatre qui a le plus de basses
    let mut un = (0f32, 0usize);
    for k in 0..4 {
        let s: f32 = temps.iter().skip(k).step_by(4).map(|&t| m.b[(t as usize).min(n - 1)]).sum();
        if s > un.0 {
            un = (s, k);
        }
    }
    // énergie sur 2 s, ramenée entre 0 et 1
    let e = lisser(&m.l, 100);
    let (bas, haut) = (centile(&e, 0.1), centile(&e, 0.95));
    let energie: Vec<f32> = e.iter().step_by(12).map(|v| ((v - bas) / (haut - bas).max(1e-9)).clamp(0.0, 1.0)).collect(); // une valeur par 240 ms
    // parties, mesure par mesure : 0 calme, 1 groove, 2 fort ; les parties de moins de 2 mesures sont fondues dans la voisine
    let mesures: Vec<f32> = temps.iter().skip(un.1).step_by(4).copied().collect();
    let mut parties: Vec<(usize, usize, u8)> = vec![];
    for w in mesures.windows(2) {
        let (a, b) = (w[0] as usize, (w[1] as usize).min(n));
        let moy = e[a..b].iter().sum::<f32>() / (b - a).max(1) as f32;
        let x = ((moy - bas) / (haut - bas).max(1e-9)).clamp(0.0, 1.0);
        let niv = if x < 0.38 { 0 } else if x < 0.72 { 1 } else { 2 };
        match parties.last_mut() {
            Some(p) if p.2 == niv => p.1 = b,
            _ => parties.push((a, b, niv)),
        }
    }
    let court = 4.0 * periode * 2.0;
    let mut i = 1;
    while i < parties.len() {
        if ((parties[i].1 - parties[i].0) as f32) < court {
            parties[i - 1].1 = parties[i].1;
            parties.remove(i);
            if i < parties.len() && parties[i - 1].2 == parties[i].2 {
                parties[i - 1].1 = parties[i].1;
                parties.remove(i);
            }
        } else {
            i += 1;
        }
    }
    // impacts : les plus fortes attaques, au moins une seconde d'écart
    let seuil = centile(&o, 0.985);
    let mut impacts: Vec<f32> = vec![];
    for i in 1..n.saturating_sub(1) {
        if o[i] > seuil && o[i] >= o[i - 1] && o[i] >= o[i + 1] && impacts.last().map_or(true, |&d| i as f32 * PAS - d > 1000.0) {
            impacts.push(i as f32 * PAS);
        }
    }
    let ms = |x: f32| (x * PAS).round() as i64;
    json!({
        "duree": ms(n as f32),
        "bpm": (60000.0 / (periode * PAS) * 10.0).round() / 10.0,
        "temps": temps.iter().map(|&t| ms(t)).collect::<Vec<_>>(),
        "premier": un.1,
        "energie": energie.iter().map(|v| (v * 100.0).round() as i64).collect::<Vec<_>>(),
        "parties": parties.iter().map(|p| json!([ms(p.0 as f32), ms(p.1 as f32), p.2])).collect::<Vec<_>>(),
        "impacts": impacts.iter().map(|&t| t.round() as i64).collect::<Vec<_>>(),
    })
}

/// Scanne un fichier de ta bibliothèque (sur un fil à part : l'image ne saccade jamais).
#[tauri::command(async)]
pub fn scan_fichier(chemin: String) -> Result<Value, String> {
    let m = decoder(Path::new(&chemin))?;
    Ok(analyser(&m))
}

/// Analyse la carte du son enregistrée pendant l'écoute (tranches de 20 ms : [niveau, basses, aigus, voix]).
#[tauri::command(async)]
pub fn scan_carte(carte: Vec<[f32; 4]>) -> Result<Value, String> {
    if carte.len() < 500 {
        return Err("carte trop courte".into());
    }
    let mut m = Mesures { l: vec![], b: vec![], h: vec![], v: vec![] };
    for c in carte {
        m.l.push(c[0]);
        m.b.push(c[1]);
        m.h.push(c[2]);
        m.v.push(c[3]);
    }
    Ok(analyser(&m))
}
