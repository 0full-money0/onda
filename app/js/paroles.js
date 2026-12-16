// volta — les paroles : lignes datées (lrclib), heure de chaque mot (Kugou), et la lettre de rime de chaque ligne.
'use strict';
(() => {
  const P = V.paroles = {};

  // ---------- lrclib ----------
  const lireLrc = (txt) => {
    const out = [];
    for (const l of (txt || '').split(/\r?\n/)) {
      const tags = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
      if (!tags.length) continue;
      const texte = l.replace(/\[[^\]]*\]/g, '').trim();
      for (const m of tags) out.push({ t: Math.round((+m[1] * 60 + parseFloat(m[2].replace(':', '.'))) * 1000), texte });
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  };
  async function lrclib(titre, artiste, album, ms) {
    const q = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const s = ms > 0 ? Math.round(ms / 1000) : 0;
    let r = null;
    try { r = await V.web(`https://lrclib.net/api/get?${q({ track_name: titre, artist_name: artiste, album_name: album, duration: s || '' })}`); } catch {}
    if (r && r.syncedLyrics) return r;
    let liste = [];
    try { liste = await V.web(`https://lrclib.net/api/search?${q({ track_name: titre, artist_name: artiste })}`); } catch {}
    if (!Array.isArray(liste) || !liste.length) { try { liste = await V.web(`https://lrclib.net/api/search?${q({ q: `${artiste} ${titre}` })}`); } catch {} }
    if (!Array.isArray(liste)) liste = [];
    const voulu = V.plier(titre), art = V.plier(V.artistePrincipal(artiste));
    const notes = liste.map((x) => {
      let n = 0;
      if (x.syncedLyrics) n += 10;
      if (V.plier(x.trackName) === voulu) n += 4; else if (V.plier(x.trackName).includes(voulu)) n += 2;
      if (art && V.plier(x.artistName).includes(art)) n += 4;
      if (s && x.duration) { const d = Math.abs(x.duration - s); n += d <= 2 ? 5 : d <= 5 ? 2 : d > 15 ? -8 : 0; }
      return { x, n };
    }).filter((o) => o.n >= 10).sort((a, b) => b.n - a.n);
    return notes.length ? notes[0].x : r && r.plainLyrics ? r : null;
  }

  // ---------- Kugou (format KRC : l'heure de chaque mot) ----------
  const CLE = [64, 71, 97, 119, 94, 50, 116, 71, 81, 54, 49, 45, 206, 210, 110, 105];
  async function krcTexte(b64) {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).slice(4);
    for (let i = 0; i < bin.length; i++) bin[i] ^= CLE[i % 16];
    const flux = new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new TextDecoder().decode(await new Response(flux).arrayBuffer());
  }
  const lireKrc = (txt) => {
    const lignes = [];
    for (const l of txt.split(/\r?\n/)) {
      const m = /^\[(\d+),(\d+)\](.*)$/.exec(l.trim());
      if (!m) continue;
      const t0 = +m[1], mots = [];
      for (const w of m[3].matchAll(/<(\d+),(\d+),\d+>([^<]*)/g)) mots.push({ t: t0 + +w[1], d: +w[2], m: w[3] });
      const texte = mots.map((w) => w.m).join('').trim();
      if (texte) lignes.push({ t: t0, d: +m[2], texte, mots });
    }
    return lignes.filter((l, i) => !(i < 6 && /[:：]|作词|作曲|编曲|lyrics by|composed/i.test(l.texte)));
  };
  // Kugou propose plusieurs versions (remix, live…) : on en essaie trois, la plus proche en durée d'abord,
  // et on garde la première dont les lignes tombent sur celles de lrclib.
  async function kugou(titre, artiste, ms, lignes) {
    const kw = encodeURIComponent(`${V.artistePrincipal(artiste)} - ${titre}`);
    const r = await V.web(`https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword=${kw}&duration=${Math.round(ms || 0)}`);
    const cands = (r && r.candidates || []).filter((x) => !ms || !x.duration || Math.abs(x.duration - ms) < 15000)
      .sort((x, y) => Math.abs((x.duration || 0) - ms) - Math.abs((y.duration || 0) - ms)).slice(0, 3);
    for (const c of cands) {
      try {
        const d = await V.web(`https://lyrics.kugou.com/download?ver=1&client=pc&id=${c.id}&accesskey=${c.accesskey}&fmt=krc&charset=utf8`);
        if (!d || !d.content) continue;
        const kl = lireKrc(await krcTexte(d.content));
        if (kl.length && poserMots(lignes, kl)) return true;
      } catch {}
    }
    return false;
  }

  // ressemblance entre deux lignes (mots en commun)
  const ressemble = (a, b) => {
    const x = V.plier(a).split(' ').filter(Boolean), y = new Set(V.plier(b).split(' ').filter(Boolean));
    if (!x.length || !y.size) return 0;
    return x.filter((w) => y.has(w)).length / Math.max(x.length, y.size);
  };

  // Les mots de Kugou posés sur les lignes de lrclib. On vérifie d'abord que c'est le même enregistrement :
  // l'heure des lignes doit suivre une droite (pente ~1) sur la plupart des lignes appariées.
  function poserMots(lignes, kl) {
    const paires = [];
    let j = 0;
    lignes.forEach((l, i) => {
      if (!l.texte) return;
      for (let k = j; k < Math.min(kl.length, j + 6); k++) {
        if (ressemble(l.texte, kl[k].texte) >= 0.7) { paires.push([i, k]); j = k + 1; break; }
      }
    });
    if (paires.length < Math.max(4, lignes.filter((l) => l.texte).length * 0.5)) return false;
    // pente médiane (Theil–Sen), puis décalage médian
    const pentes = [];
    for (let a = 0; a < paires.length; a++) for (let b = a + 1; b < paires.length; b++) {
      const dk = kl[paires[b][1]].t - kl[paires[a][1]].t;
      if (dk > 3000) pentes.push((lignes[paires[b][0]].t - lignes[paires[a][0]].t) / dk);
    }
    pentes.sort((x, y) => x - y);
    const pente = pentes[pentes.length >> 1] || 1;
    if (Math.abs(pente - 1) > 0.04) return false;
    const ecarts = paires.map(([i, k]) => lignes[i].t - kl[k].t * pente).sort((x, y) => x - y);
    const dec = ecarts[ecarts.length >> 1];
    const bons = paires.filter(([i, k]) => Math.abs(lignes[i].t - (kl[k].t * pente + dec)) < 350);
    if (bons.length < paires.length * 0.6) return false;
    for (const [i, k] of paires) {
      const l = lignes[i], kk = kl[k];
      // le début de ligne reste celui de lrclib ; le rythme des mots vient de Kugou
      l.mots = kk.mots.filter((w) => w.m.trim()).map((w) => ({ t: Math.round(l.t + (w.t - kk.t) * pente), d: Math.round(w.d * pente), m: w.m.trim() }));
      l.vrai = true;
    }
    return true;
  }

  // Sans Kugou : les mots se partagent la ligne selon leurs syllabes.
  const syllabes = (w) => Math.max(1, (V.plier(w).match(/[aeiouy]+/g) || []).length);
  function motsEstimes(l, fin) {
    const mots = l.texte.split(/\s+/).filter(Boolean);
    const total = mots.reduce((s, w) => s + syllabes(w) + 0.35, 0);
    const duree = Math.min(fin - l.t, total * 260 + 400) * 0.92;
    let t = l.t;
    return mots.map((m) => { const d = duree * (syllabes(m) + 0.35) / total; const o = { t: Math.round(t), d: Math.round(d), m }; t += d; return o; });
  }

  // ---------- le schéma de rimes ----------
  // Le son de la dernière voyelle du dernier mot. En rap comme en chanson, ce qui rime, c'est surtout la voyelle
  // (« aid », « shade », « lane », « pain » riment) : on ramène les écritures d'un même son à une seule.
  const LONGUE = { a: 'ei', i: 'ai', o: 'ou', u: 'ou', e: 'i' };
  function finSonore(ligne) {
    const mots = V.plier(ligne.replace(/\([^)]*\)/g, '')).replace(/œ/g, 'oe').split(' ').filter(Boolean);
    while (mots.length > 2 && /^(ah|oh|uh|yeah|yah|ya|ay|ayy|hey|woah|whoa|ooh|yo|huh|i|na|la)$/.test(mots[mots.length - 1])) mots.pop();   // les « ah » de fin ne riment pas
    let w = mots.pop() || '';
    w = w.replace(/'/g, '');
    if (w.length > 3) w = w.replace(/s$/, '');
    w = w.replace(/igh/g, 'ai');
    if (w.length <= 3 && /[^aeiou]y$/.test(w)) w = w.replace(/y$/, 'ai');      // my, cry, fly
    w = w.replace(/([aeiou])([^aeiouy]{1,2})e$/, (m, v, c) => LONGUE[v] + c);   // e muet anglais : shade, time, home
    w = w.replace(/eau|au/g, 'o').replace(/ay|ai|ey|ei/g, 'ei').replace(/ee|ea|ie/g, 'i').replace(/oa|ow$/g, 'ou').replace(/oo/g, 'ou').replace(/y$/, 'i');
    const m = /([aeiouy]+)[^aeiouy]*$/.exec(w);
    return m ? m[1].slice(-2) : w.slice(-2);
  }
  function rimes(lignes) {
    let strophe = 0, cles = new Map(), avant = null;
    for (const l of lignes) {
      if (!l.texte) { l.rime = ''; continue; }
      if (avant && (l.t - avant.fin > 3500)) { strophe++; cles = new Map(); }
      const k = finSonore(l.texte);
      if (!cles.has(k)) cles.set(k, String.fromCharCode(65 + Math.min(25, cles.size)));
      l.rime = cles.get(k); l.strophe = strophe; avant = l;
    }
  }

  // ---------- l'assemblage ----------
  const memoire = new Map();
  P.charger = async ({ titre, artiste, album, ms }) => {
    const t = V.titrePropre(titre), a = artiste || '';
    const cle = `${V.plier(a)}|${V.plier(t)}|${Math.round((ms || 0) / 3000)}`;
    if (memoire.has(cle)) return memoire.get(cle);
    try { const d = JSON.parse(localStorage.getItem('par4:' + cle) || 'null'); if (d) { memoire.set(cle, d); return d; } } catch {}
    const r = await lrclib(t, a, V.titrePropre(album), ms);
    let res = null;
    if (r && r.syncedLyrics) {
      const brutes = lireLrc(r.syncedLyrics);
      const lignes = brutes.map((l, i) => ({ t: l.t, fin: brutes[i + 1] ? brutes[i + 1].t : l.t + 5000, texte: l.texte }));
      let vrais = false;
      try { vrais = await kugou(t, a, ms || (r.duration || 0) * 1000, lignes); } catch {}
      for (const l of lignes) {
        if (!l.texte) continue;
        if (!l.mots) l.mots = motsEstimes(l, l.fin);
        const der = l.mots[l.mots.length - 1];
        l.chante = der ? der.t + der.d : l.t;   // fin de la voix sur cette ligne
      }
      rimes(lignes);
      res = { synchro: true, motsVrais: vrais, lignes, source: vrais ? 'lrclib + Kugou' : 'lrclib' };
    } else if (r && r.plainLyrics) {
      res = { synchro: false, lignes: r.plainLyrics.split(/\r?\n/).map((texte) => ({ texte })), source: 'lrclib' };
    }
    if (res) { memoire.set(cle, res); try { localStorage.setItem('par4:' + cle, JSON.stringify(res)); } catch {} }
    return res;
  };

  // la ligne chantée à l'instant t (ms), -1 avant la première
  P.ligneA = (par, t) => {
    if (!par || !par.synchro) return -1;
    const L = par.lignes;
    let lo = 0, hi = L.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  };
})();
