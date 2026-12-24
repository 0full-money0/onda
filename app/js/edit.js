// volta — l'edit : un clip fait avec les paroles. Une seule caméra vole de phrase en phrase dans un monde en 3D.
// Le plan est dans docs/VOL.md. Tout est calculé à partir de l'heure de la chanson : pause, retour et saut tombent toujours juste.
'use strict';
(() => {
  const ED = V.edit = { actif: false };
  const L = V.lecture, $ = V.$, LT = V.lettres, racine = $('#edit');
  racine.innerHTML = '<canvas id="edToile"></canvas><div id="edBord"></div>';
  let toile = $('#edToile');
  const { sin, cos, min, max, abs, floor, PI, exp, hypot } = Math;
  const borne = V.borne, mel = (a, b, k) => a + (b - a) * k, doux = (k) => (k = borne(k, 0, 1), k * k * (3 - 2 * k)), tresDoux = (k) => (k = borne(k, 0, 1), k * k * k * (k * (k * 6 - 15) + 10));
  const sortie = (k) => 1 - (1 - borne(k, 0, 1)) ** 3, rebond = (k) => { k = borne(k, 0, 1); const c = 1.6; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
  const de = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const prendre = (r, l, sauf) => { const x = l.filter((v) => !sauf || !sauf.includes(v)); return (x.length ? x : l)[floor(r() * (x.length || l.length))]; };

  // ---------- rotations : quaternions [x,y,z,w], et matrices en colonnes ----------
  const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qAxe = (x, y, z, a) => { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; };
  const qEuler = (rx, ry, rz) => qMul(qMul(qAxe(0, 1, 0, ry), qAxe(1, 0, 0, rx)), qAxe(0, 0, 1, rz));
  const qMel = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let p = 1 - k, q = k; if (d < 0.9995) { const w = Math.acos(d), n = sin(w); p = sin((1 - k) * w) / n; q = sin(k * w) / n; } return [0, 1, 2, 3].map((i) => a[i] * p + b[i] * q * s); };
  const qMat = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  const mul = (m, x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
  const FOC = 1.75; let asp = 1.6;

  // =============================== LE PLAN DU FILM ===============================
  // Une « scène » par phrase chantée, plus une par passage sans voix (le titre et les images de l'album y passent).
  const PETITS = new Set("a an the of to in on at by for and or but with my your our me you i i'm it it's is be as so de du des la le les un une et ou en au aux y ce se sa son ses ma mon mes ta ton tes que qui ne pas je tu il on nous vous ils elle j'ai c'est el los las".split(' '));
  const petit = (w) => PETITS.has(V.plier(w)) || V.plier(w).length <= 1;
  // sans thème dans les paroles, le décor suit l'allure de la chanson. La pluie et la mer n'arrivent que si on les chante.
  const CALMES = ['miroir', 'eclipse', 'galerie', 'echo'], VIFS = ['cadres', 'barres', 'anneaux', 'echo', 'galerie'];
  const PLANS = ['avance', 'orbite', 'grue', 'contre', 'lateral', 'bascule'];
  const ENTREES = ['assemble', 'leve', 'fonce', 'pivote', 'tombe', 'allume', 'ouvre', 'spirale', 'loupe', 'vague'];
  const VOLS = ['droit', 'arche', 'plongee', 'vrille', 'large'];

  // de quoi parle la chanson, chaque partie, chaque phrase : les décors et les objets viennent des mots chantés
  function habiller(S, r, p) {
    const compter = (l) => { const m = new Map(); for (const s of l) for (const w of s.mots || []) { const th = V.themeDe(w.m); if (th) m.set(th, (m.get(th) || 0) + th.poids); } return m; };
    const tout = compter(S); for (const w of V.titrePropre(p.nom).split(/\s+/)) { const th = V.themeDe(w); if (th) tout.set(th, (tout.get(th) || 0) + 8 * th.poids); }
    const tri = (m) => [...m].sort((a, b) => b[1] - a[1]).map((x) => x[0]), chanson = tri(tout)[0] || null; ED.theme = chanson;
    const mots = S.reduce((a, s) => a + (s.mots ? s.mots.length : 0), 0), dit = S.reduce((a, s) => a + (s.mots ? s.voix - s.t : 0), 1), en = +(localStorage.getItem('energie:' + L.cle(p)) ?? borne(mots / dit * 1000 / 4, 0, 1)), neutres = en > 0.5 ? VIFS : CALMES;
    const R = S.filter((s) => s.refrain), refrain = tri(compter(R))[0] || chanson, decorRefrain = prendre(r, en > 0.5 ? ['cadres', 'barres', 'echo', 'anneaux'] : ['echo', 'eclipse']);
    let av = null; const parties = [...new Set(S.map((s) => s.part))];
    for (const q of parties) {
      const l = tri(compter(q.S)), th = q.refrain ? refrain : l.find((x) => !av || x !== av.theme) || (av && av.theme === chanson ? null : chanson);
      q.theme = th; if (th && th.rgb) q.teinte = 0; q.decor = th ? 'theme' : q.refrain ? decorRefrain : prendre(r, neutres, [av && av.decor, decorRefrain]); av = q;
    }
    // l'objet d'une phrase : celui de son mot le plus parlant, allumé quand on le chante ; pas deux fois de suite le même
    let der = null; for (const s of S) { let m = null; (s.mots || []).forEach((w, k) => { const th = V.themeDe(w.m); if (th && (!m || th.poids > m.th.poids)) m = { th, k, t: w.t }; }); s.objet = m && m.th !== der ? m : null; s.touche = m; if (s.mots) der = s.objet ? m.th : null; }
  }

  function decouper(par, p, graine) {
    const S = [], Ls = par ? par.lignes : [], r = de(graine), ms = p.ms || L.duree() || 0;
    if (!par) {   // pas de paroles : la pochette, le titre et les décors de la chanson, un plan toutes les 11 secondes
      const total = max(ms, 30000), n = max(1, Math.round((total - 9000) / 11000)), d = (total - 9000) / n; for (let k = 0; k <= n; k++) S.push({ t: k * d, fin: k < n ? (k + 1) * d : total, voix: (k < n ? (k + 1) * d : total) - 1200, pause: k < n ? 'sans' : 'fin', mots: null, cle: V.titrePropre(p.nom).split(/\s+/).sort((a, b) => b.length - a.length)[0] || '' });
      poserFilm(S, r, p); return S;
    }
    const pause = (t, fin, role) => S.push({ t, fin, pause: role, mots: null });
    if (Ls[0].t > 900) pause(0, Ls[0].t, 'debut');
    Ls.forEach((l) => {
      if (l.texte && l.mots && l.mots.length) S.push({ t: l.t, fin: l.fin, voix: l.chante || l.fin, mots: l.mots, texte: l.texte });
      else if (l.fin - l.t > 3200) pause(l.t, l.fin, 'milieu'); else if (S.length) S[S.length - 1].fin = l.fin;
    });
    const der = S[S.length - 1]; if (der && !der.pause) { der.fin = max(der.voix + 1600, 0); pause(der.fin, max(ms, der.fin + 8000), 'fin'); }
    poserFilm(S, r, p); return S;
  }
  function poserFilm(S, r, p) {
    // les refrains : les phrases qui reviennent
    const cle = (s) => V.plier(s.texte || ''), vus = new Map(); S.forEach((s) => { if (s.mots) vus.set(cle(s), (vus.get(cle(s)) || 0) + 1); });
    S.forEach((s) => { s.refrain = !!s.mots && vus.get(cle(s)) > 1; });
    // les parties : elles changent après un blanc, quand on entre dans un refrain ou qu'on en sort, et jamais avant 3 phrases
    let part = null, n = 0;
    S.forEach((s, i) => {
      const av = S[i - 1], blanc = av && (av.pause || s.t - av.voix > 1600), bascule = av && s.refrain !== av.refrain;
      if (!part || (n >= 3 && (blanc || bascule)) || n >= 8 || (av && av.pause && s.t - av.t > 6000)) {
        part = { decor: '', theme: null, S: [], refrain: s.refrain, teinte: floor(r() * 3), entrees: [prendre(r, ENTREES), prendre(r, ENTREES)], n: part ? part.n + 1 : 0 }; n = 0; s.tete = true;
      }
      s.part = part; part.S.push(s); n++;
    });
    habiller(S, r, p);
    // le chemin : chaque scène est posée plus loin que la précédente, la route tourne, monte et descend
    let P = [0, 0, 0], lacet = 0, ePrec = '', cPrec = '', vPrec = '';
    S.forEach((s, i) => {
      const saut = s.tete ? 34 : 15 + r() * 7, vire = (r() < 0.5 ? -1 : 1) * (s.tete ? 0.7 + r() * 0.5 : 0.18 + r() * 0.42);
      const plat = s.part.decor === 'miroir';
      if (i) { lacet += vire; const d = [-sin(lacet - vire * 0.4), 0, -cos(lacet - vire * 0.4)], c = (r() < 0.5 ? -1 : 1) * (5 + r() * 4); P = [P[0] + d[0] * saut + d[2] * c, plat && !s.tete ? P[1] : P[1] + (r() - 0.5) * 12, P[2] + d[2] * saut - d[0] * c]; }
      s.i = i; s.P = P; s.graine = floor(r() * 1e9);
      s.Q = qEuler(plat ? 0 : (r() - 0.5) * 0.3, lacet, plat ? 0 : (r() - 0.5) * 0.22);
      s.M = qMat(s.Q);
      const court = s.mots && s.mots.length <= 5, long = s.mots && s.mots.length >= 5 && s.mots.length <= 11, dur = s.fin - s.t;
      let f = 'bloc'; if (s.mots) f = prendre(r, ['bloc', 'bloc', court ? 'couloir' : 'bloc', long && !plat ? 'travelling' : 'relief', 'relief', court ? 'geant' : 'escalier'], [cPrec]); cPrec = f;
      if (dur / max(1, s.mots ? s.mots.length : 1) < 190 && (f === 'couloir' || f === 'travelling')) f = 'bloc'; if (s.tete && s.refrain && s.mots.length <= 7) f = 'geant';   // trop vite pour courir après les mots
      s.forme = f; s.plan = prendre(r, PLANS, [ePrec]); ePrec = s.plan; s.entree = s.part.entrees[i % 2]; s.vol = prendre(r, VOLS, [vPrec]); vPrec = s.vol; s.sens = r() < 0.5 ? -1 : 1;
    });
  }

  // ---------- composer une phrase : ses mots, leur taille et leur place ----------
  const CORPS_BAS = 0.74;   // la hauteur d'une capitale, pour un corps de 1
  function composer(s) {
    if (s.pret && s.tour === LT.tour) return;
    s.pret = true; s.tour = LT.tour; const r = de(s.graine), ms = [];
    if (s.pause) {
      const p = ED.piste, t = LT.mot('titre', V.titrePropre(p.nom).toUpperCase().slice(0, 42)), a = LT.mot('fin', (p.artiste || '').slice(0, 48)), e = min(1.6, 7.4 / max(1, t.l)), b = min(0.55, 6 / max(1, a.l)), G = -1.3;   // comme au dos d'un disque : l'image à gauche, le titre à droite
      ms.push({ o: t, S: e, X: G + t.l * e / 2, Y: 0.12, Z: 0, p: 'titre', t: s.t + 250, d: 500, c: 'encre' }, { o: a, S: b, X: G + a.l * b / 2, Y: -b * 1.35, Z: 0, p: 'fin', t: s.t + 600, d: 400, c: 'accent' });
      const sv = s.pause === 'fin' && V.ecoute.suivante(); if (sv) { const o2 = LT.mot('fin', `ensuite, ${V.titrePropre(sv.nom)}`.slice(0, 48)), e2 = min(0.46, 6.5 / max(1, o2.l)); ms.push({ o: o2, S: e2, X: G + o2.l * e2 / 2, Y: -b * 1.35 - 1.25, Z: 0, p: 'fin', t: s.t + 1500, d: 400, c: 'encre' }); }
      s.ws = ms; s.W = 2 * max(6.9, G + max(t.l * e, a.l * b)); s.H = 5.6; s.cy = 0; lettrer(s); return;
    }
    const W = s.mots, forts = W.map((w, k) => ({ k, n: petit(w.m) ? 0 : V.plier(w.m).length || w.m.length })).sort((a, b) => b.n - a.n), cle = forts[0].k;
    s.cle = W[cle].m;
    const nus = W.map((w, k) => { const pt = petit(w.m) && W.length > 2; return { w, k, pt, p: pt ? 'fin' : 'titre', o: LT.mot(pt ? 'fin' : 'titre', pt ? w.m.toLowerCase() : w.m.toUpperCase()), t: w.t, d: max(120, w.d), c: k === cle && W.length > 1 ? 'accent' : 'encre', trait: false }; });
    const ajoute = (n, S, X, Y, Z, ry = 0) => ms.push({ ...n, S, X, Y, Z, ry });
    let f = s.forme;
    if (f === 'travelling') {
      let x = 0; nus.forEach((n) => { const S = n.pt ? 0.8 : 1.5, l = n.o.l * S; ajoute(n, S, x + l / 2, n.pt ? 0.12 : 0, (r() - 0.5) * 0.7); x += l + 0.5; });
      ms.forEach((m) => (m.X -= x / 2)); s.W = x; s.H = 1.5; s.cy = 0.5;
    } else if (f === 'couloir') {
      nus.forEach((n, k) => { const S = min(2.6, 7 / max(1, n.o.l)); ajoute(n, S, (k % 2 ? 1 : -1) * 0.9 * s.sens, -S * CORPS_BAS / 2 + (r() - 0.5) * 0.8, -k * 7, (k % 2 ? -1 : 1) * 0.16 * s.sens); }); s.W = 7; s.H = 3; s.cy = 0;
    } else {
      // des rangées : les petits mots restent collés au mot fort qui suit
      const total = nus.reduce((a, n) => a + n.o.l * (n.pt ? 0.55 : 1), 0), voulu = max(2.6, Math.sqrt(total * (f === 'geant' ? 1.4 : 2.7))), R = []; let c = [], l = 0;
      nus.forEach((n) => { const q = n.o.l * (n.pt ? 0.55 : 1) + 0.32; if (l && l + q > voulu * 1.18 && c.some((v) => !v.pt)) { R.push(c); c = []; l = 0; } c.push(n); l += q; }); if (c.length) { if (R.length && c.every((v) => v.pt)) R[R.length - 1].push(...c); else R.push(c); }
      const LARG = 8, rangs = R.map((g) => { const lg = g.reduce((a, n) => a + n.o.l * (n.pt ? 0.55 : 1), 0) + (g.length - 1) * 0.32; return { g, lg, S: min(f === 'geant' ? 4 : 2.7, LARG / lg) }; });
      if (f === 'escalier') rangs.forEach((q) => (q.S = min(q.S, 1.7)));
      let y = 0; const tot = rangs.reduce((a, q, j) => a + q.S * CORPS_BAS + 0.34 + (j && /[À-ß]/.test(q.g.map((n) => (n.pt ? '' : n.w.m.toUpperCase())).join('').normalize('NFC')) ? 0.2 * q.S : 0), -0.34);
      const perche = (q) => (/[À-ß]/.test(q.g.map((n) => (n.pt ? '' : n.w.m.toUpperCase())).join('').normalize('NFC')) ? 0.2 * q.S : 0);   // un accent sur une capitale a besoin de place
      rangs.forEach((q, j) => {
        if (j) y -= perche(q);
        const lw = q.lg * q.S; let x = f === 'escalier' ? -LARG / 2 + j * 1.3 * s.sens + (s.sens < 0 ? LARG - lw : 0) : -lw / 2; y -= q.S * CORPS_BAS;
        const zr = f === 'relief' ? (r() - 0.5) * 2 : f === 'escalier' ? -j * 1.1 : 0; q.g.forEach((n) => { const S = q.S * (n.pt ? 0.55 : 1), lm = n.o.l * S, z = zr; ajoute(n, S, x + lm / 2, y + tot / 2, z); x += lm + 0.32 * q.S; });
        y -= 0.34;
      });
      s.W = max(...ms.map((m) => abs(m.X) + m.o.l * m.S / 2)) * 2; s.H = tot; s.cy = 0;
    }
    if (W.length > 3 && r() < 0.35 && forts[1] && forts[1].n > 3) { const m = ms.find((q) => q.k === forts[1].k); if (m) m.trait = true; }
    s.ws = ms; lettrer(s);
  }
  // les lettres d'une scène à venir sont fabriquées une par image : jamais d'à-coup pendant le film
  function avancerLettres(s) {
    const noter = (p, txt) => { for (const c of LT.couper(txt)) if (c.trim() && !LT.connue(p, c)) { LT.lettre(p, c); return false; } return true; };
    if (!s.mots) return true; for (const w of s.mots) { const pt = petit(w.m) && s.mots.length > 2; if (!noter(pt ? 'fin' : 'titre', pt ? w.m.toLowerCase() : w.m.toUpperCase())) return false; } return true;
  }
  // chaque lettre reçoit son point de départ : c'est de là qu'elle vole jusqu'à sa place
  function lettrer(s) {
    const r = de(s.graine + 7);
    s.ws.forEach((m) => { const n = m.o.g.length; m.g = m.o.g.map((g, j) => ({ c: LT.lettre(m.p, g.s), vide: !g.s.trim(), x: (g.x + g.l / 2 - m.o.l / 2) * m.S, l: g.l, j: n > 1 ? j / (n - 1) : 0, a: r() - 0.5, b: r() - 0.5, d: r() - 0.5 })); });
  }

  // ---------- la caméra d'une scène, dans son repère : place, regard, roulis ----------
  // le rang du mot chanté, en continu : la caméra glisse d'un mot à l'autre sans à-coup
  const rangMot = (s, t) => { let x = 0; for (let k = 1; k < s.ws.length; k++) { const w = s.ws[k], e = borne((w.t - s.ws[k - 1].t) * 1.6, 320, 850); x += tresDoux((t - w.t + e * 0.7) / e); } return x; };
  function poser(s, t, reel) {
    const k = (t - s.t) / max(1200, min(9000, s.fin - s.t)), u = borne(k, -0.4, 1.6), g = s.sens;
    const D = max(s.W * FOC / (2 * asp * 0.8), s.H * FOC / (2 * 0.66), 4.6);
    let x = 0, y = 0, z = D, vx = 0, vy = s.cy || 0, vz = 0, rl = 0;
    if (s.pause) { const a = g * (0.34 - 0.5 * u); x = sin(a) * 11.5; z = cos(a) * 11.5 - u * 1.5; y = 0.5 - u * 0.7; vy = 0.1; rl = 0.02 * g; }
    else if (s.forme === 'couloir') { const q = rangMot(s, t), i = floor(q), a = s.ws[i], b = s.ws[min(i + 1, s.ws.length - 1)], f = q - i; vz = -q * 7; z = vz + 6.6 - u * 0.9; x = -mel(a.X, b.X, f) * 0.5; vx = mel(a.X, b.X, f) * 0.8; y = 0.3 * g; vy = 0; rl = (mel(a.X, b.X, f) > 0 ? -1 : 1) * 0.03 * abs(cos(f * PI)); }
    else if (s.forme === 'travelling') { const q = rangMot(s, t), i = floor(q), a = s.ws[i], b = s.ws[min(i + 1, s.ws.length - 1)]; vx = mel(a.X, b.X, q - i); x = vx - 1.7 * g; z = 6.2 - u * 0.7; y = 0.9; rl = -0.045 * g; }
    else if (s.plan === 'avance') { z = D * (1.16 - 0.24 * u); x = g * D * 0.1; y = 0.3; }
    else if (s.plan === 'orbite') { const a = g * (0.52 - 0.72 * u); x = sin(a) * D * 1.05; z = cos(a) * D * 1.05; y = D * 0.08; }
    else if (s.plan === 'grue') { y = D * (0.42 - 0.44 * u); z = D * 1.04; x = g * D * 0.12; }
    else if (s.plan === 'contre') { y = -D * (0.36 - 0.1 * u); z = D * (0.98 + 0.05 * u); x = -g * D * 0.16; rl = 0.05 * g; }
    else if (s.plan === 'lateral') { x = g * D * (0.3 - 0.5 * u); vx = x * 0.42; z = D; y = 0.2; }
    else { rl = g * (0.17 - 0.24 * u); z = D * (1.12 - 0.12 * u); y = 0.2; }
    if (s.part.decor === 'miroir') y = max(y, -s.H * 0.5 + 0.55);
    // la main du cadreur : un souffle, jamais une secousse
    x += sin(reel * 0.00043) * 0.09; y += cos(reel * 0.00057) * 0.07; rl += sin(reel * 0.00031) * 0.006;
    const d = [vx - x, vy - y, vz - z], h = hypot(d[0], d[2]);
    const q = qMul(qMul(qAxe(0, 1, 0, Math.atan2(-d[0], -d[2])), qAxe(1, 0, 0, Math.atan2(d[1], h))), qAxe(0, 0, 1, rl)), suivi = s.forme === 'couloir' || s.forme === 'travelling';
    if (!suivi || s.pause) {
      const Mq = qMat(q), X = s.W / 2, Y = s.H / 2; let e = 0;
      for (let c = 0; c < 4; c++) { const a = (c & 1 ? X : -X) - x, b = (c & 2 ? Y : -Y) + (s.cy || 0) - y, o = 0.5 - z, px = Mq[0] * a + Mq[1] * b + Mq[2] * o, py = Mq[3] * a + Mq[4] * b + Mq[5] * o, pz = -(Mq[6] * a + Mq[7] * b + Mq[8] * o); e = max(e, abs(px) * FOC / (asp * 0.86) - pz, abs(py) * FOC / 0.72 - pz); }
      x += Mq[6] * e; y += Mq[7] * e; z += Mq[8] * e;
    }
    const m = mul(s.M, x, y, z);
    return { P: [s.P[0] + m[0], s.P[1] + m[1], s.P[2] + m[2]], Q: qMul(s.Q, q), net: hypot(...d) };
  }
  // l'heure du départ vers une scène, et la durée du vol : la caméra s'élance doucement sur le dernier mot, passe
  // d'une phrase à l'autre et finit de se poser pendant les premiers mots. Elle n'a jamais moins d'une seconde.
  function vol(S, i) {
    const s = S[i], a = S[i - 1]; if (!a) return [s.t - 1, 1];
    if (s.pause) return [min(a.voix + 350, s.t + 200), 2300];
    const plein = s.tete ? 2000 : 1500, fin = a.pause ? s.t - plein : a.voix - 200;
    const t0 = max(a.t + min(500, (s.t - a.t) * 0.4), max(s.t - plein * 0.74, min(fin, s.t - 640)));
    return [t0, max(980, s.t + plein * 0.26 - t0)];
  }
  const part = (S, i, t) => { if (!i) return 1; const [t0, du] = vol(S, i); return borne((t - t0) / du, 0, 1); };
  const pose = (k) => tresDoux(k ** 0.85);   // un départ souple, une arrivée longue
  const cam = { P: [0, 0, 0], Q: [0, 0, 0, 1], net: 8, foc: FOC };
  // Où est la caméra à l'instant t. Si une phrase arrive avant la fin du vol précédent, on repart de ce vol-là et non
  // de son but : la trajectoire reste continue, même quand les phrases se bousculent.
  function chemin(S, i, t, reel, fond) {
    const s = S[i], B = poser(s, t, reel), k = part(S, i, t); if (k >= 1 || !fond) return { ...B, b: 0, k };
    const A = chemin(S, i - 1, t, reel, fond - 1), e = pose(k), b = sin(PI * e), h = hypot(B.P[0] - A.P[0], B.P[1] - A.P[1], B.P[2] - A.P[2]), m = mul(S[i - 1].M, 1, 0, 0);
    const cote = (s.vol === 'large' ? 0.2 : 0) * h * b * s.sens, P = [0, 1, 2].map((q) => mel(A.P[q], B.P[q], e) + m[q] * cote); P[1] += HAUTS[s.vol] * h * b;
    return { P, Q: qMul(qMel(A.Q, B.Q, e), qAxe(0, 0, 1, (s.vol === 'vrille' ? 0.38 : 0.07) * b * s.sens)), net: mel(A.net, B.net, e), b: max(b, A.b * (1 - e)), k, A, B, h, e0: m };
  }
  const HAUTS = { droit: 0, arche: 0.13, plongee: -0.1, vrille: 0.05, large: 0.06 };
  ED.camera = cam;
  function filmer(S, i, t, reel) {
    const c = chemin(S, i, t, reel, 4); cam.P = c.P; cam.Q = c.Q; cam.net = c.net; cam.k = c.k; cam.A = c.A || null; cam.B = c.B; cam.h = c.h; cam.e0 = c.e0;
    cam.foc = FOC * (1 - 0.13 * c.b);   // l'objectif s'ouvre un peu pendant le vol : on sent la vitesse
  }

  // une nouvelle partie : la caméra traverse une image de l'album pour y entrer
  function porte(S, i, t) {
    const k = cam.k, ou = pose(k); if (ou > 0.56 || !cam.A) return; const { A, B, e0, h } = cam, e = 0.56, q = qMel(A.Q, B.Q, e), M = qMat(q), b = sin(PI * e), s = S[i], a = doux(k * 3) * (1 - doux((ou - 0.3) / 0.24)), g = coul.vif[s.part.teinte], w = 5.2;
    const c = [0, 1, 2].map((j) => mel(A.P[j], B.P[j], e) + e0[j] * (s.vol === 'large' ? 0.2 : 0) * h * b * s.sens); c[1] += HAUTS[s.vol] * h * b;
    plaque(c, mul(M, w, 0, 0), mul(M, 0, w, 0), NUL, TOUT, 1, a, 0, 0, coul.encre, i % photo.n); cadre(c, M, w * 1.04, w * 1.04, 0.05, a, 0.7 + coup * 0.5, g);
  }

  // =============================== CE QU'ON VOIT : une liste de plaques ===============================
  const PAS = 24, MAXI = 1500, buf = new Float32Array(MAXI * PAS), trie = new Float32Array(MAXI * PAS), prof = new Float32Array(MAXI), ordre = new Float64Array(MAXI); let nb = 0, coul = null, avantCam = [0, 0, -1];
  // genre : 0 lettre, 1 image, 3 barre de lumière, 4 disque, 5 poussière, 6 trait de lumière
  function plaque(c, x, y, z, uv, genre, alpha, vif, trait, rgb, e1, e2) {
    if (nb >= MAXI || alpha < 0.004) return;
    const d = (c[0] - cam.P[0]) * avantCam[0] + (c[1] - cam.P[1]) * avantCam[1] + (c[2] - cam.P[2]) * avantCam[2]; if (d < -1.5 || d > 75) return;
    const o = nb * PAS; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = x[0]; buf[o + 4] = x[1]; buf[o + 5] = x[2]; buf[o + 6] = y[0]; buf[o + 7] = y[1]; buf[o + 8] = y[2]; buf[o + 9] = z[0]; buf[o + 10] = z[1]; buf[o + 11] = z[2];
    buf[o + 12] = uv[0]; buf[o + 13] = uv[1]; buf[o + 14] = uv[2]; buf[o + 15] = uv[3]; buf[o + 16] = genre; buf[o + 17] = alpha; buf[o + 18] = vif; buf[o + 19] = trait; buf[o + 20] = rgb[0]; buf[o + 21] = rgb[1]; buf[o + 22] = rgb[2]; buf[o + 23] = e1 || 0;
    prof[nb++] = d;
  }
  const NUL = [0, 0, 0], TOUT = [0, 0, 1, 1], place = (s, x, y, z) => { const m = mul(s.M, x, y, z); return [s.P[0] + m[0], s.P[1] + m[1], s.P[2] + m[2]]; };
  const tourne = (rx, ry, rz) => (rx || ry || rz ? qMat(qEuler(rx, ry, rz)) : null);
  function rectangle(s, x, y, z, w, h, ry, genre, alpha, vif, rgb, e1, uv) {
    const c = cos(ry || 0), n = sin(ry || 0); plaque(place(s, x, y, z), mul(s.M, w / 2 * c, 0, -w / 2 * n), mul(s.M, 0, h / 2, 0), NUL, uv || TOUT, genre, alpha, vif || 0, 0, rgb, e1);
  }
  const DUREE = { assemble: 900, leve: 680, fonce: 640, pivote: 700, tombe: 740, allume: 1, ouvre: 700, spirale: 940, loupe: 620, vague: 800 };
  function ecrire(s, t, voile, part = 0) {
    const C2 = LT.C / LT.CORPS / 2, uv = LT.C / LT.COTE, sol = s.part.decor === 'miroir' && !s.pause ? -s.H / 2 - 0.12 : null;
    const entree = s.pause ? 'ouvre' : s.entree, du = DUREE[entree];
    for (const m of s.ws) {
      const chante = t - m.t, vif = m.p === 'fin' && s.pause ? 0 : doux((chante + 90) / 170) * (1 - doux((chante - m.d) / 620)), n = m.g.length;
      const dit = s.touche && s.touche.k === m.k && !s.pause, vive = dit ? teinter(coul.vif[s.part.teinte], s.touche.th) : coul.vif[s.part.teinte], base = m.c === 'accent' || dit ? vive : coul.encre, rgb = [0, 1, 2].map((q) => mel(base[q], vive[q], vif * 0.85));
      for (const g of m.g) {
        if (g.vide) continue;
        if (!s.pause && entree !== 'allume' && chante < 60) trace(s, m, g, voile * 0.3 * doux((t - s.t + 500) / 450) * (1 - doux((chante + 160) / 220)), uv);
        // la lettre part avant la voix et se pose quand le mot est chanté ; les suivantes la suivent
        const ret = g.j * min(m.d * 0.45, 200), k = (chante + du * 0.86 - ret) / du;
        let x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1, a = 1, al = 1;
        if (entree === 'allume') al = mel(0.13, 1, doux((chante - ret + 150) / 270));
        else if (k <= 0) continue;
        else if (k < 1) {
          const q = 1 - sortie(k); a = doux(k * 1.9);
          if (entree === 'assemble') { x = g.a * 6 * q; y = g.b * 4 * q; z = (2 + g.d * 3.5) * q; rx = g.a * 2.4 * q; ry = g.b * 3 * q; rz = g.d * 1.6 * q; }
          else if (entree === 'leve') { y = -1.3 * m.S * q; rx = -1.5 * q; }
          else if (entree === 'fonce') { z = 7 * q; e = 1 + q * 0.5; }
          else if (entree === 'pivote') ry = -1.75 * q * s.sens;
          else if (entree === 'tombe') { y = (1 - rebond(k)) * 2.6; rz = g.a * 1.2 * q; }
          else if (entree === 'spirale') { const w = q * 3.4 * s.sens, l = q * (2.2 + g.j); x = cos(w + g.j * 5) * l; y = sin(w + g.j * 5) * l; z = q * 3; rz = w; }
          else if (entree === 'loupe') { e = 1 + q * 2.4; z = q * 1.5; }
          else if (entree === 'vague') { y = sin((1 - q) * PI * 1.5) * -0.9 * q * m.S; ry = q * 1.2; rz = q * 0.5 * s.sens; }
          else { x = (g.j - 0.5) * 1.6 * m.S * q; e = 1 - q * 0.3; }
        }
        if (part) { const q = part * part; x += g.a * 6 * q; y += g.b * 4.5 * q; z += g.d * 5 * q; rx += g.b * 1.8 * q; ry += g.a * 2.2 * q; rz += g.d * 1.4 * q; }
        const S = m.S * e * (1 + vif * 0.045), h = C2 * S, cx = LT.C / 2 - LT.MARGE, cy = LT.BASE - LT.C / 2;   // du centre de la case à la ligne de base
        const dx = (cx / LT.CORPS - g.l / 2 * 1) * S, dy = cy / LT.CORPS * S;
        let R = tourne(rx, ry + (m.ry || 0), rz); const f = (p, q, w) => (R ? mul(R, p, q, w) : [p, q, w]);
        // la rotation se fait autour du milieu de la lettre
        const mi = f(dx, dy - m.S * CORPS_BAS / 2, 0), gx = m.ry ? cos(m.ry) * g.x : g.x, gz = m.ry ? -sin(m.ry) * g.x : 0;
        const X = m.X + gx + x + mi[0], Y = m.Y + y + mi[1] + m.S * CORPS_BAS / 2, Z = m.Z + gz + z + mi[2] + vif * 0.12 * m.S;
        const ax = f(h, 0, 0), ay = f(0, h, 0), az = f(0, 0, -(m.p === 'fin' ? 0.03 : 0.13) * S), o = [g.c.u, g.c.v, uv, uv];
        plaque(place(s, X, Y, Z), mul(s.M, ...ax), mul(s.M, ...ay), mul(s.M, ...az), o, 0, a * al * voile, vif, m.trait ? 1 : 0, rgb);
        if (sol !== null) plaque(place(s, X, 2 * sol - Y, Z), mul(s.M, ax[0], -ax[1], ax[2]), mul(s.M, ay[0], -ay[1], ay[2]), NUL, o, 0, a * al * voile * 0.26 * borne(1.15 - (Y - sol) / (s.H * 1.1 + 0.6), 0.1, 1), vif * 0.6, m.trait ? 1 : 0, rgb, 1);
      }
    }
  }
  function trace(s, m, g, alpha, uv) {
    const C2 = LT.C / LT.CORPS / 2 * m.S, X = m.X + (m.ry ? cos(m.ry) : 1) * g.x + ((LT.C / 2 - LT.MARGE) / LT.CORPS - g.l / 2) * m.S, Y = m.Y + (LT.BASE - LT.C / 2) / LT.CORPS * m.S;
    plaque(place(s, X, Y, m.Z), mul(s.M, C2, 0, 0), mul(s.M, 0, C2, 0), NUL, [g.c.u, g.c.v, uv, uv], 0, alpha, 0, 1, coul.encre);
  }
  // un trait de lumière d'un point à un autre : on ne dessine que le trait, pas tout l'écran (les cadres et les anneaux en sont faits)
  function lumiere(P, M, x1, y1, x2, y2, z, alpha, vif, rgb) {
    const dx = (x2 - x1) / 2, dy = (y2 - y1) / 2, l = hypot(dx, dy) || 1, w = 0.42, c = mul(M, (x1 + x2) / 2, (y1 + y2) / 2, z);
    plaque([P[0] + c[0], P[1] + c[1], P[2] + c[2]], mul(M, dy / l * w, -dx / l * w, 0), mul(M, dx, dy, 0), NUL, TOUT, 6, alpha, vif, 0, rgb);
  }
  function cadre(P, M, w, h, z, alpha, vif, rgb) { lumiere(P, M, -w, h, w, h, z, alpha, vif, rgb); lumiere(P, M, w, h, w, -h, z, alpha, vif, rgb); lumiere(P, M, w, -h, -w, -h, z, alpha, vif, rgb); lumiere(P, M, -w, -h, -w, h, z, alpha, vif, rgb); }
  // une forme (cœur, flocon, étoile…) : une seule petite plaque, tirée de la même image que les lettres
  function forme(s, nom, x, y, z, w, rot, alpha, vif, trait, rgb, plie = 1) {
    if (alpha < 0.01) return; const c = LT.lettre('forme', nom), u = LT.C / LT.COTE, h = w * LT.C / (LT.C - 2 * LT.MARGE) / 2, a = cos(rot) * h, b = sin(rot) * h;
    plaque(place(s, x, y, z), mul(s.M, a, b, 0), mul(s.M, -b * plie, a * plie, 0), NUL, [c.u, c.v, u, u], 0, alpha, vif, trait, rgb);
  }
  const teinter = (g, th) => (th && th.rgb ? g.map((v, q) => mel(v, th.rgb[q], 0.72)) : g);
  // le contour d'un objet en néon ; « k » de 0 à 1 : la part déjà dessinée
  function neon(s, nom, x, y, z, w, rot, k, alpha, vif, rgb) {
    const M = rot ? qMat(qMul(s.Q, qAxe(0, 0, 1, rot))) : s.M, P = place(s, x, y, 0);
    for (const q of V.contour(nom)) { const f = borne((k - q.t) / q.l, 0, 1); if (f > 0) lumiere(P, M, q[0] * w, q[1] * w, mel(q[0], q[2], f) * w, mel(q[1], q[3], f) * w, z, alpha, vif, rgb); }
  }
  // un champ de formes autour de la phrase : elles tombent, montent, passent ou scintillent
  function champ(s, t, voile, nom, mode, n, g, g2, r) {
    const X = s.W / 2, T = t / 1000;
    for (let k = 0; k < n; k++) {
      const a = r(), b = r(), c = r(), d = r(), loin = k % 3 !== 0, z = loin ? -4 - c * 13 : -1 + c * 4, cote = k % 2 ? 1 : -1; let x = loin ? (a - 0.5) * (30 - z) : cote * (X + 2.2 + a * 6), y = (b - 0.5) * 15, w = (loin ? 0.5 + d * 0.9 : 0.3 + d * 0.45), rot = (c - 0.5) * 0.7, al = loin ? 0.62 : 0.85, plie = 1;
      if (mode === 'tombe' || mode === 'monte') { const v = (mode === 'tombe' ? 0.7 : 0.9) + d * 1.1, h = 18, q = (T * v + b * h) % h; y = (mode === 'tombe' ? 1 : -1) * (h / 2 - q); x += sin(T * 0.7 + a * 9) * 0.8; rot += mode === 'tombe' ? T * (d - 0.5) * 0.9 : sin(T * 1.1 + k) * 0.18; al *= doux(q / 2.5) * doux((h - q) / 2.5); }
      else if (mode === 'passe') { const h = 40, q = (T * (1.6 + d * 1.8) + a * h) % h; x = s.sens * (q - h / 2); y += sin(T * 0.8 + b * 9) * 0.9; if (abs(y) < s.H / 2 + 0.6 && !loin) y += y < 0 ? -s.H / 2 - 1 : s.H / 2 + 1; w *= 1.5; rot = sin(T * 0.8 + b * 9) * 0.15; plie = nom === 'avion' ? 1 : 0.35 + 0.65 * abs(cos(T * (2.4 + d * 1.6) + k)); al *= doux(q / 4) * doux((h - q) / 4); }
      else { al *= 0.25 + 0.75 * (0.5 + 0.5 * sin(T * (0.9 + d * 1.6) + a * 20)) ** 2; if (mode === 'ciel') { w *= 0.55; if (!loin) y = abs(y) * 0.6 + 2; } }
      forme(s, nom, x, y, z, w, rot, voile * al, 0.1 + coup * 0.35, loin && k % 5 !== 1 ? 0 : 1, k % 4 ? g : k % 8 ? g2 : coul.encre, plie);
    }
  }
  // un quartier la nuit : des immeubles faits de traits, et leurs fenêtres allumées
  function ville(s, t, voile, g, g2, r) {
    const X = s.W / 2, bas = -s.H / 2 - 3.2;
    for (let k = 0; k < 12; k++) {
      const c = k % 2 ? 1 : -1, z = 1 - (k >> 1) * 4.4, w = 2.6 + r() * 1.8, h = 4.5 + r() * 7.5, x = c * (X + 3.6 + r() * 1.6 + (k >> 1) * 0.5), a = voile * 0.8, q = k % 3 ? g : g2;
      lumiere(s.P, s.M, x - w / 2, bas, x - w / 2, bas + h, z, a, 0.2 + coup * 0.4, q); lumiere(s.P, s.M, x - w / 2, bas + h, x + w / 2, bas + h, z, a, 0.2 + coup * 0.4, q); lumiere(s.P, s.M, x + w / 2, bas + h, x + w / 2, bas, z, a, 0.2 + coup * 0.4, q);
      const n = min(6, floor(h / 1.25)); for (let e = 0; e < n; e++) for (let f = 0; f < 3; f++) { const v = r(); if (v < 0.42) continue; forme(s, 'carreau', x + (f - 1) * w * 0.28, bas + h - 0.9 - e * 1.2, z, 0.5, 0, voile * (0.35 + 0.5 * v) * (0.75 + 0.25 * sin(t / 1400 + v * 40)), coup * 0.3, 0, v > 0.8 ? coul.encre : q); }
    }
  }
  function decorTheme(s, t, voile, th, g, g2, r) {
    const X = s.W / 2, H = s.H, n = voile < 0.4 ? 16 : 40, D = th.decor, haut = H / 2 + 2.6; g = teinter(g, th); if (th.rgb) g2 = g.map((v) => mel(v, 1, 0.45));
    if (D === 'neige') { champ(s, t, voile, 'flocon', 'tombe', n + 8, coul.encre, g, r); return; }
    if (D === 'ciel') { champ(s, t, voile, 'eclat', 'ciel', n + 14, coul.encre, g, r); if (th.forme !== 'etoile') forme(s, th.forme, s.sens * (X * 0.9 + 3.4), haut, -9, 6, th.forme === 'lune' ? -0.2 : t / 9000, voile * 0.75, 0.25 + coup * 0.3, th.forme === 'lune' ? 0 : 1, g); else champ(s, t, voile, 'etoile', 'scintille', 8, g, g2, r); return; }
    if (D === 'soleil') { rectangle(s, X * 0.4 * s.sens, H * 0.3, -9, 17, 17, 0, 4, voile * 0.8, 0.5 + coup * 0.3, g); for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * PI + t / 9000, R = 5.6, l = R + (k % 2 ? 1.3 : 2.6) + 0.5 * sin(t / 700 + k * 2.1) + coup * 0.8; lumiere(s.P, s.M, X * 0.4 * s.sens + cos(a) * R, H * 0.3 + sin(a) * R, X * 0.4 * s.sens + cos(a) * l, H * 0.3 + sin(a) * l, -8.8, voile * 0.75, 0.25 + coup * 0.4, k % 2 ? g2 : g); } return; }
    if (D === 'mer') { vagues(s, t, voile, g, g2); champ(s, t, voile * 0.8, 'goutte', 'monte', 12, g, g2, r); return; }
    if (D === 'pluie') { pluie(s, t, voile, g, g2, r); return; }
    if (D === 'danse') { barres(s, t, voile, g, g2); champ(s, t, voile, 'note', 'monte', 14, g2, g, r); return; }
    if (D === 'ville') { ville(s, t, voile, g, g2, r); return; }
    if (D === 'horloge') {   // les aiguilles suivent l'heure de la chanson : un tour par minute
      const R = max(H * 0.95, 5), P = s.P, M = s.M, d = L.duree() || 1, x0 = X * 0.2 * s.sens; for (let k = 0; k < 60; k++) { const a = k / 60 * 2 * PI, q = k % 5 ? 0.95 : 0.87, on = k / 60 < t / d ? 0.9 : 0.12; lumiere(P, M, x0 + sin(a) * R * q, cos(a) * R * q, x0 + sin(a) * R, cos(a) * R, -6, voile * 0.9, on + coup * 0.3, k % 5 ? g : g2); }
      for (const [a, l] of [[t / 60000 * 2 * PI, 0.8], [t / 720000 * 2 * PI + 0.9, 0.5]]) lumiere(P, M, x0, 0, x0 + sin(a) * R * l, cos(a) * R * l, -6, voile * 0.7, 0.5, g); return;
    }
    champ(s, t, voile, th.forme, D, n, g, g2, r);
  }
  // le mot chanté allume son objet derrière la phrase, et quelques éclats partent du mot
  function objet(s, t, voile, g, g2) {
    const m = s.touche; if (!m || t < m.t - 260) return; g = teinter(g, m.th); if (m.th.rgb) g2 = g.map((v) => mel(v, 1, 0.45)); const a = t - m.t, w = s.ws.find((q) => q.k === m.k); if (!w) return;
    if (s.objet && !(s.part.decor === 'theme' && s.part.theme === m.th && /soleil|horloge|lune/.test(m.th.decor + m.th.forme))) { const T = max(6.5, min(10.5, s.H * 2)), bat = 1 + 0.045 * exp(-max(0, a) / 420) * sin(max(0, a) / 70), x = borne(w.X * 0.5, -s.W * 0.25, s.W * 0.25), eclat = exp(-max(0, a) / 1100); neon(s, m.th.forme, x, (s.cy || 0) + 0.2, -5.5, T * bat, sin(t / 2300) * 0.06 * s.sens, tresDoux((a + 260) / 1300), voile * (0.5 + 0.4 * eclat), 0.15 + 0.6 * eclat + coup * 0.25, g); }
    if (a > 0 && a < 1900) { const r = de(s.graine + 77), q = a / 1900, e = sortie(q); for (let k = 0; k < 9; k++) { const d = r() * 2 * PI, l = (2 + r() * 3.4) * e; forme(s, m.th.forme, w.X + cos(d) * l * 1.3, w.Y + w.S * 0.37 + sin(d) * l, -0.9 - r() * 1.6, 0.26 + r() * 0.34, (r() - 0.5) * 2 * e, voile * doux(q * 7) * (1 - doux((q - 0.35) / 0.65)) * 0.9, 0.5, 0, k % 2 ? g : g2); } }
  }
  function barres(s, t, voile, g, g2) { const X = s.W / 2, fort = s.part.refrain ? 1 : 0.7; for (let k = 0; k < 22; k++) { const c = k % 2 ? 1 : -1, z = -((k >> 1) - 2) * 2.6, on = 0.5 + 0.5 * sin(t / 420 - (k >> 1) * 0.9); rectangle(s, c * (X * (1 + max(0, -z) * 0.11) + 2.4 + (k % 4) * 0.5 + max(0, -z) * 0.16), 0, z, 0.9, 9 + (k % 3) * 2.5, c * -0.5, 3, voile, 0.22 + 0.5 * on * fort + coup * 0.7, k % 6 < 3 ? g : g2); } }
  function pluie(s, t, voile, g, g2, r) { const X = s.W / 2; for (let k = 0; k < 54; k++) { const v = 5 + r() * 7, x = (r() - 0.5) * 34, z = r() * -15 + (abs(x) > X + 2 ? 5 : -5), y = 9 - ((t / 1000 * v + r() * 18) % 18), l = 1 + r() * 1.6; rectangle(s, x, y, z, 0.24, l, 0, 3, voile * 0.8, (z < -5 && abs(x) < X ? 0.25 : 0.6) + coup * 0.5, k % 4 ? g : g2); } }
  function vagues(s, t, voile, g, g2) { const y0 = -s.H / 2 - 1.5, xs = mul(s.M, 1, 0, 0), ys = mul(s.M, 0, 1, 0); for (let a = 0; a < 23; a++) for (let b = 0; b < 13; b++) { const x = (a - 11) * 1.35, z = 5 - b * 1.7, y = y0 + (sin(x * 0.45 + t / 900) + cos(z * 0.5 - t / 1150)) * 0.42 * (1 + coup * 0.7), w = 0.11 + coup * 0.05; plaque(place(s, x, y, z), [xs[0] * w, xs[1] * w, xs[2] * w], [ys[0] * w, ys[1] * w, ys[2] * w], NUL, TOUT, 5, voile * (1.1 - b * 0.05), 0, 0, (a + b) % 5 ? g : g2); } }
  function decorer(s, t, voile, coup) {
    const r = de(s.graine + 31), g = coul.vif[s.part.teinte], g2 = coul.vif[(s.part.teinte + 1) % 3], D = s.part.decor, X = s.W / 2, H = s.H, fort = s.part.refrain ? 1 : 0.7;
    if (s.pause) {
      // un passage sans voix : les images de l'album flottent autour du titre
rectangle(s, -4.4, 0.1, -0.3, 5, 5, 0.22, 1, voile, 0, coul.encre, 0); if (photo.n > 1) rectangle(s, 6.4, 2.6, -9, 7, 7, -0.4, 1, 0.6 * voile, 0, coul.encre, 1);
      if (s.pause !== 'sans') for (let k = 0; k < 8; k++) rectangle(s, (k % 2 ? 1 : -1) * (17 + (k >> 1) * 2.6), 1.5, -9 - r() * 5, 0.9, 15, 0, 3, voile, 0.3 + coup * 0.4 + 0.15 * sin(t / 800 + k), k % 3 ? g : g2);
      const th = s.part.theme || ED.theme, D2 = th && th.decor; if (th) champ(s, t, voile * 0.6, D2 === 'neige' ? 'flocon' : th.forme, /^(monte|tombe|passe|scintille|ciel)$/.test(D2) ? D2 : D2 === 'neige' || D2 === 'pluie' ? 'tombe' : 'scintille', 18, teinter(g, th), g2, r);
      const av = s.fin - t; if (s.pause === 'debut' || s.pause === 'milieu') for (let k = 0; k < 3; k++) rectangle(s, -1.05 + k * 0.42, -1.75, 0, 0.5, 0.5, 0, 4, voile * (av < 4200 ? 0.9 : 0), av < (3 - k) * 1000 ? 1 : 0.08, g);
      if (s.pause !== 'sans') return;
    }
    objet(s, t, voile, g, g2);
    if (D === 'theme') decorTheme(s, t, voile, s.part.theme, g, g2, r);
    else if (D === 'cadres') for (let k = 0; k < 8; k++) { const q = k - 2, w = max(X * 2 + 3.4, 11); cadre(s.P, s.M, w / 2, w * 0.3, -q * 4.6, voile * 0.85, 0.35 + coup * 0.9 * fort * (k % 2 ? 0.6 : 1), k % 2 ? g : g2); }
    else if (D === 'barres') barres(s, t, voile, g, g2);
    else if (D === 'galerie') { const n = photo.n; for (let k = 0; k < 8; k++) { const c = k % 2 ? 1 : -1, w = 3.6 + r() * 1.8; rectangle(s, c * (X + 3.4 + (k >> 1) * 0.9 + r() * 1.4), (r() - 0.5) * 3, 3 - (k >> 1) * 4.6, w, w, -c * 0.95, 1, voile * 0.92, 0, coul.encre, k % n); } }
    else if (D === 'eclipse') { const w = max(H * 2.1, 9); rectangle(s, X * 0.25 * s.sens, H * 0.12, -7, w * 2, w * 2, 0, 4, voile, 0.5 + coup * 0.3, g, 1); }
    else if (D === 'echo') {
      // le mot fort, répété en contours derrière la phrase, une rangée sur deux dans l'autre sens
      s.echo = s.echo || LT.mot('titre', s.cle.toUpperCase()); const S = 2.3, w = s.echo.l * S + 1, C2 = LT.C / LT.CORPS / 2 * S, uv = LT.C / LT.COTE, n = min(9, Math.ceil(26 / w));
      for (let j = -2; j <= 2; j++) for (let q = 0; q < n; q++) { const def = ((t / 1000 * 0.9 * (j % 2 ? 1 : -1)) % w + w) % w, x0 = (q - n / 2) * w + def; for (const l of s.echo.g) { const c = LT.lettre('titre', l.s), x = x0 + l.x * S + (LT.C / 2 - LT.MARGE) / LT.CORPS * S; plaque(place(s, x, j * 2.15 - 0.6, -6.5), mul(s.M, C2, 0, 0), mul(s.M, 0, C2, 0), NUL, [c.u, c.v, uv, uv], 0, voile * (0.13 + coup * 0.2) * borne(1.25 - abs(x) / 13, 0, 1), 0, 1, g, 1); } }
    } else if (D === 'anneaux') { const w = max(X * 1.5 + 2, H * 1.4, 7.5); for (let k = 0; k < 6; k++) { const cx = sin(t / 1900 + k * 0.5) * 0.5, cy = cos(t / 2300 + k * 0.5) * 0.4, R = w * 0.86, N = voile < 0.4 ? 24 : 52; for (let q = 0; q < N; q++) { const a = q / N * 2 * PI, b = (q + 1) / N * 2 * PI; lumiere(s.P, s.M, cx + cos(a) * R, cy + sin(a) * R, cx + cos(b) * R, cy + sin(b) * R, (1.5 - k) * 5, voile * 0.9, 0.3 + coup * 0.9 * fort * (k % 2 ? 0.6 : 1), k % 2 ? g : g2); } } }
    else { for (let k = 0; k < 9; k++) rectangle(s, (k % 2 ? 1 : -1) * (X * 2.3 + 5 + (k >> 1) * 3 + r()), H * 0.6 + 1, -13 - r() * 5, 0.7, 11 + r() * 6, 0, 3, voile, 0.25 + coup * 0.5 + 0.15 * sin(t / 700 + k), k % 3 ? g : g2); }
    // une image de l'album au loin, une phrase sur trois : on garde le lien avec le disque
    if (!s.pause && D !== 'galerie' && D !== 'echo' && s.i % 3 === 1) rectangle(s, -s.sens * (X * 1.9 + 7), 1.2, -8, 6.5, 6.5, s.sens * 0.6, 1, voile * 0.7, 0, coul.encre, s.i % photo.n);
  }
  // la poussière dans la lumière : elle entoure toujours la caméra
  const grains = Array.from({ length: 110 }, (_, k) => { const r = de(k + 5); return [r() * 30, r() * 18, r() * 30, 0.03 + r() * r() * 0.12, r()]; });
  function poussiere(reel, R) {
    const mod = (a, n) => ((a % n) + n) % n;
    for (const q of grains) { const c = [cam.P[0] + mod(q[0] - cam.P[0] + reel * 0.0002, 30) - 15, cam.P[1] + mod(q[1] - cam.P[1] + reel * 0.00012, 18) - 9, cam.P[2] + mod(q[2] - cam.P[2], 30) - 15], w = q[3]; plaque(c, [R[0] * w, R[1] * w, R[2] * w], [R[3] * w, R[4] * w, R[5] * w], NUL, TOUT, 5, 0.5 * (0.4 + q[4] * 0.6), 0, 0, q[4] > 0.6 ? coul.vif[0] : coul.encre); }
  }

  // =============================== LA CARTE GRAPHIQUE ===============================
  const COUCHES = 8;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 c; layout(location=1) in vec3 ax; layout(location=2) in vec3 ay; layout(location=3) in vec3 az; layout(location=4) in vec4 uv; layout(location=5) in vec4 p; layout(location=6) in vec4 rgb;
  uniform mat3 uR; uniform vec3 uP; uniform vec2 uF; uniform float uNet;
  out vec2 vUv, vQ; flat out vec4 vP; flat out vec4 vC; flat out vec3 vN; flat out float vCouche; out float vFlou, vLoin; out vec3 vV;
  void main() {
    int id = gl_VertexID % 6, co = gl_VertexID / 6; vec2 q = vec2(id == 1 || id == 2 || id == 4 ? 1. : -1., id == 2 || id == 4 || id == 5 ? 1. : -1.);
    bool plat = dot(az, az) < 1e-8; float k = float(co) / float(${COUCHES - 1});
    if (plat && co < ${COUCHES - 1}) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec3 m = c + ax * q.x + ay * q.y + az * (1. - k), v = (m - uP) * uR;
    float d = -v.z; gl_Position = vec4(v.xy * uF, 0., d);
    vQ = q; vUv = uv.xy + uv.zw * vec2(q.x * .5 + .5, .5 - q.y * .5); vP = p; vC = rgb; vCouche = plat ? 1. : k; vV = v;
    vN = normalize(cross(ax, ay)) * uR;
    vFlou = abs(1. / max(d, .3) - 1. / uNet) * smoothstep(.12, .5, abs(d - uNet) / uNet);   // la mise au point : net sur la phrase, flou devant et derrière
    vLoin = smoothstep(.35, 1.9, d) * (1. - smoothstep(26., 62., d));
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv, vQ; flat in vec4 vP; flat in vec4 vC; flat in vec3 vN; flat in float vCouche; in float vFlou, vLoin; in vec3 vV; out vec4 s;
  uniform sampler2D uLettres; uniform mediump sampler2DArray uPhotos; uniform vec3 uFond; uniform float uGlisse;
  void main() {
    float al = vP.y * vLoin; if (al < .004) discard;
    if (vP.x < .5) {
      float d = texture(uLettres, vUv).r, f = max(fwidth(d) * .75, .004) + vFlou * .55;
      if (vP.w > .5) {                                                     // en contour
        if (vCouche < .99) discard;
        float e = abs(d - .52), a = 1. - smoothstep(.028, .028 + f * 1.2, e); a *= al; if (a < .004) discard; s = vec4(vC.rgb * a * (1. + vP.z), a); return;
      }
      float a = smoothstep(.5 - f, .5 + f, d);
      if (vCouche < .99) { a *= al; if (a < .01) discard; vec3 c = mix(uFond * .5, vC.rgb * .34, vCouche * .8 + .1) * (1. + vP.z * .8); s = vec4(c * a, a); return; }
      vec2 px = vec2(1.6 / ${LT.COTE}.); vec2 g = vec2(texture(uLettres, vUv + vec2(px.x, 0.)).r - texture(uLettres, vUv - vec2(px.x, 0.)).r, texture(uLettres, vUv - vec2(0., px.y)).r - texture(uLettres, vUv + vec2(0., px.y)).r);
      float bi = 1. - smoothstep(.535, .56, d); vec3 n = normalize(vN + vec3(-g * 5. * bi, 0.)), o = normalize(-vV);     // le biseau attrape la lumière
      vec3 l = normalize(vec3(-.45, .8, .75)), h = normalize(l + o); float di = max(dot(n, l), 0.), sp = pow(max(dot(n, h), 0.), 42.);
      float ba = exp(-pow((vV.x * .34 + vV.y * .2 + vV.z * .05 - uGlisse) * 1.3, 2.));                                  // un reflet qui traverse la phrase
      vec3 c = vC.rgb * (.5 + .5 * di + ba * .1) + sp * .3 * bi + vC.rgb * vP.z * .16;
      float lu = smoothstep(.02, .5, d) * (1. - a) * vP.z * .42;                                                         // la lueur du mot chanté
      s = vec4((c * a + vC.rgb * lu * lu * 1.1) * al, a * al); return;
    }
    if (vP.x < 1.5) {
      vec2 q = abs(vQ), w = fwidth(vQ) + vFlou * .25; float a = (1. - smoothstep(1. - w.x, 1., q.x)) * (1. - smoothstep(1. - w.y, 1., q.y)) * al;
      vec3 c = textureLod(uPhotos, vec3(vUv, vC.a), max(0., log2(max(fwidth(vUv.x) * 512., 1.)) + vFlou * 9.)).rgb; float g = dot(c, vec3(.3, .59, .11));
      c = mix(vec3(g), c, .82) * (.34 + .5 * abs(vN.z)) + smoothstep(.985, 1., max(q.x, q.y)) * .12; s = vec4(c * a, a); return;
    }
    if (vP.x > 5.5) { float x = abs(vQ.x), f = fwidth(vQ.x) + vFlou * .8, t = 1. - smoothstep(.055, .08 + f, x), l = exp(-x * 4.) * (1. - x) * .34; s = vec4(vC.rgb * (t * 1.1 + l) * (.35 + vP.z) * al, t * al * .5); return; }
    if (vP.x < 3.5) {
      float x = abs(vQ.x), f = fwidth(vQ.x) + vFlou * .8, b = smoothstep(1., .82, abs(vQ.y)), t = 1. - smoothstep(.07, .1 + f, x), l = pow(1. - x, 3.) * .3;
      s = vec4(mix(vC.rgb, vec3(1.), t * .35 * vP.z) * (t + l) * b * vP.z * al, t * b * al * .4); return;
    }
    float r = length(vQ);
    if (vP.x < 4.5) {
      if (vC.a > .5) { float f = fwidth(r) + vFlou * .2, di = 1. - smoothstep(.5 - f, .5, r), co = exp(-max(r - .5, 0.) * 7.) * (1. - di) * smoothstep(1., .7, r); s = vec4((uFond * .16 * di + vC.rgb * co * (.45 + vP.z)) * al, di * al); return; }
      float a = 1. - smoothstep(.24, .3, r), l = pow(max(0., 1. - r), 2.) * .5 * vP.z; s = vec4(vC.rgb * (a * (.25 + vP.z) + l) * al, a * al); return;
    }
    float a = pow(max(0., 1. - r), 1.4) * al * .55; s = vec4(vC.rgb * a, 0.);
  }`;
  const VF = `#version 300 es
  out vec2 q; void main() { q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(q, 0., 1.); }`;
  const FF = `#version 300 es
  precision highp float; in vec2 q; out vec4 s; uniform mat3 uR; uniform vec2 uF; uniform vec3 uFond, uA, uB, uLa, uLb; uniform float uSol, uCoup, uT;
  void main() {
    vec3 d = normalize(uR * vec3(q / uF, -1.));
    vec3 c = mix(vec3(dot(uFond, vec3(.33))), uFond, .7) * (.2 + .16 * smoothstep(-.5, .7, d.y));
    c += uA * pow(max(dot(d, uLa), 0.), 9.) * (.26 + uCoup * .08) + uB * pow(max(dot(d, uLb), 0.), 12.) * .2;
    float ho = exp(-abs(d.y + .03) * 9.); c += uA * ho * uSol * .34; c *= mix(1., .55 + .45 * smoothstep(-.04, .02, d.y), uSol);
    c *= 1. - .42 * dot(q, q) * .5;
    c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;                      // le grain du film
    s = vec4(max(c, 0.), 1.);
  }`;
  let gl = null, PG, PF, tampon, tL, tP, faits = 0, tourGL = 0; const photo = { n: 1 };
  function programme(v, f) {
    const p = gl.createProgram(); for (const [y, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(y); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('edit : ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('edit : ' + gl.getProgramInfoLog(p));
    return { p, u: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) }) };
  }
  function allumerGL() {
    if (gl) return true;
    gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return false;
    try { PG = programme(VS, FS); PF = programme(VF, FF); } catch (e) { V.erreurs.push(e.message); gl = null; return false; }
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; ED.arreter(true); const n = toile.cloneNode(); toile.replaceWith(n); toile = n; }, { once: true });
    ED.vao = gl.createVertexArray(); ED.rien = gl.createVertexArray(); gl.bindVertexArray(ED.vao); tampon = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, trie.byteLength, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 3], [3, 6], [3, 9], [4, 12], [4, 16], [4, 20]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, PAS * 4, o * 4); gl.vertexAttribDivisor(i, 1); });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    tL = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tL); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, LT.COTE, LT.COTE); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LT.COTE, LT.COTE, gl.RED, gl.UNSIGNED_BYTE, LT.data); LT.sales.length = 0;
    tP = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tP); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, 2); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); return true;
  }
  function monterLettres() {
    if (!LT.sales.length) return; gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, LT.COTE);
    for (const o of LT.sales.splice(0)) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, o.X); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, o.Y); gl.texSubImage2D(gl.TEXTURE_2D, 0, o.X, o.Y, LT.C, LT.C, gl.RED, gl.UNSIGNED_BYTE, LT.data); }
    for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(k, 0);
  }
  // ---------- les images : la pochette, et la photo de l'artiste quand elle existe ----------
  const photos = new Map();
  async function photoArtiste(nom) {
    const a = V.artistePrincipal(nom); if (!a) return null; if (photos.has(a)) return photos.get(a); let url = null;
    try { const r = await V.web(`https://api.deezer.com/search/artist?q=${encodeURIComponent(a)}&limit=3`), x = (r.data || []).find((d) => V.plier(d.name) === V.plier(a)); if (x && x.picture_xl && !/\/artist\/\/|images\/artist\/\//.test(x.picture_xl)) url = x.picture_xl; } catch {}
    photos.set(a, url); return url;
  }
  function mettrePhoto(n, img) {
    if (!gl) return; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    if (img) { const k = max(512 / img.width, 512 / img.height); x.drawImage(img, (512 - img.width * k) / 2, (512 - img.height * k) / 2.6, img.width * k, img.height * k); }
    else { const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, V.fond.hex(teintes().accent)); g.addColorStop(1, V.fond.hex(teintes().fond)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
    gl.activeTexture(gl.TEXTURE1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
  async function images(p) {
    photo.n = 1; mettrePhoto(0, V.fond.image || null);
    try { const u = await photoArtiste(p.artiste); if (!u) return; const i = await V.image(u); if (ED.piste === p && gl) { mettrePhoto(1, i); photo.n = 2; } } catch {}
  }
  const teintes = () => V.fond.couleurs || { fond: [28, 18, 38], encre: [244, 239, 230], accent: [233, 185, 73], accent2: [127, 184, 216] };
  function couleurs() {
    const c = teintes(), n = (v) => v.map((q) => q / 255), clair = (v) => { const m = max(...v, 0.01); return m < 0.72 ? v.map((q) => min(1, q * 0.72 / m)) : v; };   // une couleur trop sombre ne se lirait pas
    const a = clair(n(c.accent)), b = clair(n(c.accent2)); coul = { fond: n(c.fond), encre: n(c.encre), vif: [a, b, a.map((v, i) => min(1, (v + b[i]) * 0.55))] };
  }

  // =============================== LA PROJECTION ===============================
  let S = [], dernier = 0, raf = 0, reel = 0, avant = 0, der = -1, basse = 0, lente = 0, coup = 0, choc = 0, qualite = 1, lourd = 0, sol = 0;
  V.ecouter('son', (x) => { basse = x[1]; lente += (basse - lente) * 0.08; if (basse > lente * 1.35 + 0.04) choc = 1; });
  const sceneA = (t) => { let lo = 0, hi = S.length - 1, r = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (vol(S, m)[0] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  function image(now) {
    if (!ED.actif) return; raf = requestAnimationFrame(image);
    const dt = min(100, now - (avant || now)); avant = now; reel += dt; if (!gl || !S.length) return;
    // une carte graphique qui peine : on dessine un peu moins fin, plutôt que de saccader
    lourd = dt > 21 ? lourd + 1 : max(0, lourd - 0.5); if (lourd > 40 && qualite > 0.7) { qualite -= 0.15; lourd = 0; }
    const W = Math.round(innerWidth * qualite), H = Math.round(innerHeight * qualite); if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; } asp = W / H;
    const t = ED.fige ?? L.position(), i = sceneA(t), s = S[i]; choc *= exp(-dt / 240); coup += (choc - coup) * (1 - exp(-dt / 55));   // la lumière monte puis retombe, sans éclair
    dernier = t;
    if (i !== der) { der = i; ED.scene = i; for (const q of S) if (abs(q.i - i) > 3) q.pret = false; }
    composer(s); if (i) composer(S[i - 1]); if (S[i + 1] && !S[i + 1].pret && avancerLettres(S[i + 1]) && cam.k >= 0.7) composer(S[i + 1]);
    filmer(S, i, t, reel); if (reel < 1100) cam.foc *= mel(0.62, 1, sortie(reel / 1100)); const R = qMat(cam.Q); avantCam = [-R[6], -R[7], -R[8]]; nb = 0;
    const e = tresDoux(cam.k);
    decorer(s, t, i ? doux(cam.k * 1.25) : 1, coup); ecrire(s, t, 1);
    // la phrase quittée s'efface tout le long du vol ; celle d'avant aussi, si son propre départ n'est pas fini
    if (i) { const parti = (q) => 1 - doux((q - 0.3) / 0.65), v = parti(cam.k), k2 = i > 1 ? part(S, i - 1, t) : 1; if (v > 0) { decorer(S[i - 1], t, v * (i > 1 ? doux(k2 * 1.25) : 1), coup); ecrire(S[i - 1], t, v, s.tete ? doux((cam.k - 0.12) / 0.88) : 0); }
      if (k2 < 1 && S[i - 2].pret) { const w = parti(k2) * v; if (w > 0.01) { decorer(S[i - 2], t, w, coup); ecrire(S[i - 2], t, w, S[i - 1].tete ? doux((k2 - 0.12) / 0.88) : 0); } } if (s.tete && !s.pause) porte(S, i, t); }
    if (S[i + 1] && S[i + 1].pret) decorer(S[i + 1], t, 0.35 * doux((t - s.t) / 1600) * doux((cam.k - 0.7) / 0.3), coup);   // la suite se devine déjà au loin
    poussiere(reel, R);
    // du plus loin au plus proche
    for (let k = 0; k < nb; k++) ordre[k] = Math.round((80 - prof[k]) * 1000) * 2048 + k;   // la distance et le rang dans un seul nombre : un tri natif, sans rien allouer
    ordre.subarray(0, nb).sort(); for (let j = 0; j < nb; j++) { const o = (ordre[j] % 2048) * PAS, d = j * PAS; for (let q = 0; q < PAS; q++) trie[d + q] = buf[o + q]; }
    monterLettres(); gl.viewport(0, 0, W, H); const f = [cam.foc / asp, cam.foc], tA = s.part.teinte, tB = i ? S[i - 1].part.teinte : tA, mc = (a, b) => a.map((v, q) => mel(v, b[q], e));
    sol = mel(i && S[i - 1].part.decor === 'miroir' && !S[i - 1].pause ? 1 : 0, s.part.decor === 'miroir' && !s.pause ? 1 : 0, e);
    gl.disable(gl.BLEND); gl.useProgram(PF.p); gl.bindVertexArray(ED.rien); gl.uniformMatrix3fv(PF.u.uR, false, R); gl.uniform2f(PF.u.uF, ...f); gl.uniform3fv(PF.u.uFond, coul.fond);
    gl.uniform3fv(PF.u.uA, mc(coul.vif[tB], coul.vif[tA])); gl.uniform3fv(PF.u.uB, mc(coul.vif[(tB + 1) % 3], coul.vif[(tA + 1) % 3]));
    const la = [0, 1, 2].map((q) => -s.M[6 + q] * 0.8 + s.M[q] * 0.5 * s.sens + (q === 1 ? 0.3 : 0)), lb = [0, 1, 2].map((q) => -s.M[6 + q] * 0.6 - s.M[q] * 0.7 * s.sens - (q === 1 ? 0.2 : 0)), no = (v) => { const h = hypot(...v); return v.map((q) => q / h); };
    const av = i ? S[i - 1] : s, lc = (g, a, b, h) => no([0, 1, 2].map((q) => -g.M[6 + q] * a + g.M[q] * b * g.sens + (q === 1 ? h : 0)));
    gl.uniform3fv(PF.u.uLa, no(mc(lc(av, 0.8, 0.5, 0.3), no(la)))); gl.uniform3fv(PF.u.uLb, no(mc(lc(av, 0.6, -0.7, -0.2), no(lb)))); gl.uniform1f(PF.u.uSol, sol); gl.uniform1f(PF.u.uCoup, coup); gl.uniform1f(PF.u.uT, floor(reel / 42) % 97);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(PG.p); gl.bindVertexArray(ED.vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, trie, 0, nb * PAS);
    gl.uniformMatrix3fv(PG.u.uR, false, R); gl.uniform3fv(PG.u.uP, cam.P); gl.uniform2f(PG.u.uF, ...f); gl.uniform1f(PG.u.uNet, cam.net); gl.uniform3fv(PG.u.uFond, coul.fond); gl.uniform1i(PG.u.uLettres, 0); gl.uniform1i(PG.u.uPhotos, 1); gl.uniform1f(PG.u.uGlisse, ((t - s.t) / 1000 * 1.5) % 7 - 3);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * COUCHES, nb); ED.plaques = nb; ED.qualite = qualite;
  }
  ED.dessiner = () => { cancelAnimationFrame(raf); image(performance.now()); };   // pour les essais

  // les lettres d'une chanson sont préparées quand elle arrive, quelques-unes à la fois, sans gêner l'écran
  let prepare = 0;
  function preparer(par, p) {
    const n = ++prepare, faire = [], vus = new Set(), noter = (q, txt) => { for (const c of LT.couper(txt)) if (c.trim() && !vus.has(q + c)) { vus.add(q + c); if (!LT.connue(q, c)) faire.push([q, c]); } };
    noter('titre', V.titrePropre(p.nom).toUpperCase()); noter('fin', p.artiste || ''); for (const l of par.lignes) for (const w of l.mots || []) { const pt = petit(w.m) && l.mots.length > 2; noter(pt ? 'fin' : 'titre', pt ? w.m.toLowerCase() : w.m.toUpperCase()); }
    const F = new Set(['eclat', 'flocon', 'carreau']); for (const w of [...V.titrePropre(p.nom).split(/\s+/), ...par.lignes.flatMap((l) => (l.mots || []).map((q) => q.m))]) { const th = V.themeDe(w); if (th) F.add(th.forme); } for (const f of F) if (!LT.connue('forme', f)) faire.unshift(['forme', f]);
    const suite = () => { if (n !== prepare || !faire.length) return; const x = faire.shift(); LT.lettre(...x); setTimeout(suite, 24); }; setTimeout(suite, 1500);
  }

  const chantable = (par) => !!(par && par.synchro && par.lignes.length);
  ED.lancer = (pourquoi, suite) => {
    const p = L.piste, par = pourquoi === 'suite' ? suite : V.ecoute.paroles, bon = chantable(par);
    if (!p || (!bon && pourquoi !== 'suite')) { if (pourquoi === 'touche') V.dire('Pas de paroles synchronisées pour ce titre : pas d\'edit.'); return false; }
    if (ED.actif && ED.piste === p && pourquoi !== 'suite') return true;
    if (pourquoi === 'suite' && ED.actif) cancelAnimationFrame(raf); else ED.arreter(); if (!allumerGL()) { if (pourquoi === 'touche') V.dire('L\'edit a besoin de WebGL 2, que cette carte graphique ne propose pas.'); return false; }
    if (V.etoffe) V.etoffe.fermer(); V.feuille.fermer();
    ED.actif = true; ED.piste = p; ED.paroles = bon ? par : null; couleurs(); images(p);
    ED.graine = ED.graineFixe ?? floor(Math.random() * 1e9); S = ED.scenes = decouper(par, p, ED.graine); der = -1; avant = 0; lourd = 0; reel = 0; ED.fige = null; V.fond.pause = true; racine.classList.remove('noir');
    document.body.classList.add('veille'); racine.setAttribute('aria-hidden', 'false'); raf = requestAnimationFrame(image); return true;
  };
  ED.arreter = () => {
    if (!ED.actif) return; ED.actif = false; ED.fige = null; cancelAnimationFrame(raf); V.fond.pause = false; document.body.classList.remove('veille'); racine.setAttribute('aria-hidden', 'true');
  };
  // La chanson suivante pendant l'edit : on reste dans l'edit. L'image se fige et fond au noir, puis le film de la nouvelle
  // chanson s'ouvre. Sans paroles synchronisées (ou si elles tardent), c'est le film des images ; dès qu'elles arrivent, un
  // fondu passe à celui des paroles. Seules la fin de la liste et une chanson qui ne part pas rendent l'écran.
  let noir = 0;
  V.sur('piste', (p) => {
    if (!ED.actif) return; if (!p) { ED.arreter(); return; } ED.fige = dernier; noir = performance.now(); racine.classList.add('noir');
    setTimeout(() => { if (ED.actif && L.piste === p && ED.piste !== p) ED.lancer('suite', null); }, 1100);
  });
  V.sur('fini', () => ED.arreter()); V.sur('rate', () => ED.arreter());
  V.sur('paroles', async (par) => {
    const p = L.piste, bon = chantable(par); if (bon && p) preparer(par, p); if (!ED.actif || !p || (ED.piste === p && (ED.paroles || !bon))) return;
    if (ED.piste === p) { noir = performance.now(); racine.classList.add('noir'); }
    await V.attendre(max(0, 650 - (performance.now() - noir))); if (ED.actif && L.piste === p && !(ED.piste === p && ED.paroles)) ED.lancer('suite', bon ? par : null);
  });
  V.sur('couleurs', () => { if (ED.actif && ED.piste && ED.fige == null) { couleurs(); images(ED.piste); } });
})();
