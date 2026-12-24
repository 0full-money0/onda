// volta — suivre une autre app sans se tromper d'heure.
// Apple Music dans un navigateur annonce un temps qui s'additionne d'une chanson à l'autre (« 15:22 sur 19:34 » pour une
// chanson de 3:32), et une fin qui déborde sur la chanson d'après. On note donc où chaque chanson démarre dans ce temps-là.
'use strict';
(() => {
  const S = V.suivi = {};
  let st = null;   // { cle, base, sure, vraies, prete, fins, pos, quand, app }
  const cleDe = (s) => `${s.titre}|${s.artiste}`;
  const proche = (liste, x, tol) => { let r = null; for (const v of liste) if (Math.abs(v - x) <= tol && (r == null || Math.abs(v - x) < Math.abs(r - x))) r = v; return r; };

  // les durées connues de cette chanson, en ms ; la première est la plus probable
  S.durees = async (titre, artiste, album) => {
    const e = encodeURIComponent, t = V.plier(V.titrePropre(titre)), a = V.plier(V.artistePrincipal(artiste)), al = V.plier(V.titrePropre(album || ''));
    const bon = (x, y) => { const q = V.plier(V.titrePropre(x || '')), w = V.plier(y || ''); return q === t && !!a && (w.includes(a) || a.includes(w)) && !!w; };
    const [i, l] = await Promise.all([
      V.web(`https://itunes.apple.com/search?term=${e(`${V.artistePrincipal(artiste)} ${V.titrePropre(titre)}`)}&country=FR&entity=song&limit=12`).catch(() => null),
      V.web(`https://lrclib.net/api/search?track_name=${e(V.titrePropre(titre))}&artist_name=${e(V.artistePrincipal(artiste))}`).catch(() => null),
    ]);
    const A = ((i && i.results) || []).filter((x) => x.trackTimeMillis && bon(x.trackName, x.artistName));
    A.sort((x, y) => (V.plier(V.titrePropre(y.collectionName || '')) === al) - (V.plier(V.titrePropre(x.collectionName || '')) === al));
    const B = (Array.isArray(l) ? l : []).filter((x) => x.duration && bon(x.trackName, x.artistName)).map((x) => x.duration * 1000).sort((x, y) => x - y);
    return [...A.map((x) => x.trackTimeMillis), ...(B.length ? [B[B.length >> 1], ...B] : [])];
  };

  // une mesure du PC → la vraie position dans la chanson. null : trop tôt pour le dire (la durée est en cours de recherche).
  S.lire = (s, relire) => {
    const cle = cleDe(s), t = Date.now(), pos = s.pos + (s.joue ? V.borne(t - (s.a || t), 0, 5000) : 0);
    if (!st || st.cle !== cle || st.app !== s.app) {
      const av = st && st.app === s.app ? st : null;
      st = { cle, app: s.app, base: 0, sure: false, vraies: [], prete: false, fins: av ? av.fins : [], pos, quand: t };
      if (av) {
        // changement vu en direct : la chanson démarre ici. L'annonce arrive ~0,25 s après ; une fin déjà vue, ou la durée d'avant, donne l'instant exact.
        st.sure = true;
        if (pos > 8000) {
          let x = av.sure ? proche(av.vraies.map((v) => av.base + v), pos - 250, 1200) : null;
          if (x == null) x = proche(av.fins, pos - 250, 700); st.base = x == null ? Math.max(0, pos - 250) : x;
        }
      } else { try { const g = JSON.parse(localStorage.getItem('suivi') || 'null'); if (g && g.cle === cle && g.app === s.app && pos >= g.base - 1500 && t - g.quand < 7200000) { st.base = g.base; st.sure = true; } } catch {} }
      if (pos < 90000) st.sure = true;   // au tout début, c'est forcément la première chanson de la file
      const moi = st, fini = (v) => { if (moi.prete) return; moi.vraies = v || []; moi.prete = true; if (st === moi && relire) relire(); };
      S.durees(s.titre, s.artiste, s.album).then((v) => { if (moi.prete) { moi.vraies = v; if (st === moi && relire) relire(); } else fini(v); }, () => fini([]));
      setTimeout(() => fini([]), 2500);
    }
    if (s.duree && !st.fins.some((f) => Math.abs(f - s.duree) < 5)) { st.fins.push(s.duree); if (st.fins.length > 24) st.fins.shift(); }
    // le temps repart en arrière, avant le début de la chanson : le lecteur a recommencé à zéro
    if (st.sure && st.base && pos < st.base - 2000) { st.base = 0; st.fins = s.duree ? [s.duree] : []; }
    if (!st.prete) return null;
    const v0 = st.vraies[0] || 0;
    let ms = s.duree || 0, perdu = false;
    const normal = !v0 || !s.duree || proche(st.vraies, s.duree, 4000) != null || s.duree < v0 + 45000;
    if (st.base > 0) {
      // la même chanson en boucle : elle recommence là où elle finit
      const tour = v0 && proche(st.fins.map((f) => f - st.base), v0, 3000);
      if (tour && s.joue && pos - st.base > tour + 1200 && s.duree > st.base + tour + 5000) st.base += tour;
      ms = v0 || Math.max(0, s.duree - st.base);
    } else if (!normal) {
      ms = v0; perdu = !st.sure;   // volta arrive en pleine file : impossible de savoir où en est la chanson
    } else if (v0 && s.duree) {
      // la fin annoncée était la bonne puis elle gonfle : c'est la chanson suivante qui se charge, la durée ne bouge pas
      if (proche(st.vraies, s.duree, 4000) != null) st.juste = s.duree; else if (st.juste && s.duree > st.juste) ms = st.juste;
    }
    st.pos = pos; st.quand = t;
    if (st.sure) V.garder('suivi', JSON.stringify({ cle, app: s.app, base: st.base, quand: t }));
    let p = perdu ? 0 : pos - st.base; if (ms && (st.base || !normal)) p = Math.min(p, ms);
    return { pos: Math.max(0, p), ms, perdu, a: t };
  };
  S.oublier = () => { st = null; };
})();
