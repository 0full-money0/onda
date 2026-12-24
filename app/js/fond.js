// volta — les couleurs, tirées de la pochette, et le clip muet qui passe derrière les paroles.
'use strict';
(() => {
  const F = V.fond = { couleurs: null };
  const racine = document.documentElement.style;
  const hex = (c) => '#' + c.map((x) => Math.round(V.borne(x, 0, 255)).toString(16).padStart(2, '0')).join('');
  const hsl = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const rvb = ([h, s, l]) => {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };
  const ecartTeinte = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  // Les quatre teintes : fond (très sombre), accent (la plus vive), second accent (loin de l'accent), encre (blanc chaud teinté)
  function palette(img) {
    const c = document.createElement('canvas'); c.width = c.height = 28;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 28, 28);
    const d = x.getImageData(0, 0, 28, 28).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push(hsl([d[i], d[i + 1], d[i + 2]]));
    // teinte dominante : histogramme des teintes, pondéré par la saturation
    const bacs = new Array(24).fill(0);
    for (const [h, s, l] of px) if (l > 0.08 && l < 0.92) bacs[Math.floor(h / 15) % 24] += s * s;
    const dom = bacs.indexOf(Math.max(...bacs)) * 15 + 7.5;
    const satDom = px.filter(([h]) => ecartTeinte(h, dom) < 20).reduce((a, [, s]) => a + s, 0) / Math.max(1, px.filter(([h]) => ecartTeinte(h, dom) < 20).length);
    // l'accent : le pixel le plus vif, ramené à une clarté lisible sur fond sombre
    let vif = px.reduce((a, p) => (p[1] * (1 - Math.abs(p[2] - 0.55) * 1.6) > a[1] * (1 - Math.abs(a[2] - 0.55) * 1.6) ? p : a), [dom, 0, 0.5]);
    if (vif[1] < 0.18) vif = [dom, 0.15, 0.7];   // pochette presque grise : accent clair et discret
    const accent = [vif[0], Math.min(0.9, Math.max(0.45, vif[1])), V.borne(vif[2], 0.6, 0.72)];
    // le second accent : la teinte la plus éloignée parmi les pixels assez saturés
    const sat = px.filter((p) => p[1] > 0.25 && p[2] > 0.2 && p[2] < 0.85);
    const loin = sat.length ? sat.reduce((a, p) => (ecartTeinte(p[0], accent[0]) > ecartTeinte(a[0], accent[0]) ? p : a)) : [(accent[0] + 150) % 360, 0.5, 0.6];
    const accent2 = [ecartTeinte(loin[0], accent[0]) < 40 ? (accent[0] + 140) % 360 : loin[0], V.borne(loin[1], 0.35, 0.75), 0.64];
    const fond = [dom, Math.min(0.42, satDom * 0.7 + 0.08), 0.085];
    const encre = [accent[0], 0.25, 0.94];
    return { fond: rvb(fond), accent: rvb(accent), accent2: rvb(accent2), encre: rvb(encre) };
  }

  F.appliquer = (img) => {
    try {
      const p = palette(img); F.couleurs = p; F.image = img;
      racine.setProperty('--fond', hex(p.fond)); racine.setProperty('--encre', hex(p.encre));
      racine.setProperty('--accent', hex(p.accent)); racine.setProperty('--accent2', hex(p.accent2));
      V.emettre('couleurs', p);
    } catch {}
  };
  F.hex = hex;

  // ---------- le clip (image seulement : il reste muet, toujours) ----------
  let yt = null, ytPret = false, clipPiste = null, intro = 0, calage = 0;
  const api = () => window.YT && YT.Player ? Promise.resolve() : new Promise((ok) => {
    window.onYouTubeIframeAPIReady = ok;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  });
  async function choisirClip(p) {
    const titre = V.titrePropre(p.nom), art = V.artistePrincipal(p.artiste);
    let liste = [];
    try { liste = await V.appel('chercher_clip', { q: `${art} ${titre} official video` }); } catch { return null; }
    const t = V.plier(titre), a = V.plier(art).replace(/ /g, '');
    const notes = liste.map((v) => {
      const ti = V.plier(v.titre), ch = V.plier(v.chaine).replace(/ /g, '');
      if (!ti.includes(t) && !t.split(' ').every((w) => ti.includes(w))) return null;
      if (/lyric|paroles|letra|audio|karaoke|cover|live|reaction|remix|sped|slowed|8d|visualizer/.test(ti)) return null;
      // seulement la chaîne de l'artiste ou VEVO : ailleurs, « clip officiel » est souvent une image fixe mise en ligne par un fan
      const base = ch.replace(/vevo$/, ''), sien = !!a && (ch.includes(a) || (base.length > 2 && a.includes(base))), vevo = /vevo$/.test(ch); if (!sien && !vevo) return null;
      let n = (sien ? 4 : 0) + (vevo ? 2 : 0);
      if (/official (music )?video|clip officiel|official mv/.test(ti)) n += 3;
      if (p.ms && v.secs) { const d = v.secs * 1000 - p.ms; if (d < -15000 || d > 120000) return null; n += Math.abs(d) < 30000 ? 2 : 0; }
      return n >= 4 ? { v, n } : null;
    }).filter(Boolean).sort((x, y) => y.n - x.n);
    return notes[0] ? notes[0].v : null;
  }
  // en pause, le lecteur remontre son titre et ses boutons : on cache le clip avant, et on ne le rend qu'une fois net
  let rideau = 0;
  const cacher = () => { clearTimeout(rideau); rideau = 0; V.$('#clip').classList.remove('visible'); V.monde.clip = false; };
  const montrerBientot = () => { if (rideau || V.monde.clip) return; const pour = clipPiste; rideau = setTimeout(() => { rideau = 0; if (clipPiste !== pour || !V.lecture.joue || F.pause) return; V.$('#clip').classList.add('visible'); V.monde.clip = true; }, 3800); };
  V.sur('joue', (j) => { if (!j) cacher(); });
  F.clip = async (p, permis) => {
    clipPiste = p; cacher();
    if (yt && ytPret) try { yt.stopVideo(); } catch {}
    if (!p || !permis || !V.tauri) return;
    const c = await choisirClip(p);
    if (clipPiste !== p || !c) return;
    await api();
    intro = p.ms && c.secs ? V.borne(c.secs * 1000 - p.ms, 0, 25000) : 0;
    if (intro < 2500) intro = 0;
    const depart = Math.max(0, (V.lecture.position() + intro) / 1000);
    if (!yt) {
      yt = new YT.Player('clipLecteur', {
        videoId: c.id, playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, start: Math.floor(depart), origin: location.origin },
        events: {
          onReady: (e) => { ytPret = true; e.target.mute(); e.target.playVideo(); },
          onStateChange: (e) => {
            if (e.data === 1) {
              try { e.target.unloadModule('captions'); } catch {}   // nos paroles suffisent
              montrerBientot();
            }
            if (e.data === 0) e.target.seekTo(0);
          },
        },
      });
    } else { yt.mute(); yt.loadVideoById({ videoId: c.id, startSeconds: depart }); }
  };
  // le clip suit la chanson : on ne le recale que s'il dérive nettement, et pas plus d'une fois toutes les 8 s
  setInterval(() => {
    if (!yt || !ytPret || !clipPiste || clipPiste !== V.lecture.piste) return;
    try {
      yt.mute();
      const L = V.lecture, cible = (L.position() + intro) / 1000, d = yt.getDuration();
      const tourne = L.joue && !F.pause;   // F.pause : un écran plein (l'Étoffe) cache le clip, inutile de le décoder
      if (tourne && yt.getPlayerState() === 2) yt.playVideo(); else if (tourne && yt.getPlayerState() === 1) montrerBientot();
      if (!tourne && yt.getPlayerState() === 1) { const vu = V.monde.clip; cacher(); setTimeout(() => { if (!V.lecture.joue || F.pause) try { yt.pauseVideo(); } catch {} }, vu ? 450 : 0); }
      if (F.pause) return;
      if (!(d > 0) || cible > d - 3 || yt.getPlayerState() === 3 || performance.now() - calage < 8000) return;
      if (Math.abs(yt.getCurrentTime() - cible) > 2.5) { calage = performance.now(); yt.seekTo(cible, true); }
    } catch {}
  }, 1000);
  F.clipLecteur = () => (yt && ytPret ? yt : null);
  F.clipIntro = () => intro;
})();
