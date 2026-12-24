// volta — l'edit : un clip fait avec les paroles, dans un paysage que le son dessine en direct. Une seule caméra, un seul mouvement.
// Le plan est dans docs/VOL.md. Les phrases et la caméra suivent l'heure de la chanson : pause, retour et saut tombent toujours juste.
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
  // Un « tableau » réunit 1 à 4 phrases chantées à la suite : la caméra ne change de place que toutes les 5 à 8 secondes.
  const PETITS = new Set("a an the of to in on at by for and or but with my your our me you i i'm it it's is be as so de du des la le les un une et ou en au aux y ce se sa son ses ma mon mes ta ton tes que qui ne pas je tu il on nous vous ils elle j'ai c'est el los las".split(' '));
  const petit = (w) => PETITS.has(V.plier(w)) || V.plier(w).length <= 1;
  const ENTREES = ['avance', 'leve', 'ouvre', 'glisse'], PLANS = ['avance', 'arc', 'grue', 'recule'];
  // Les mondes. Le son les dessine en direct : des crêtes qu'il soulève, une mer, une aurore, un courant de fils, une ville.
  const MONDE_DE = { mer: 'mer', pluie: 'mer', soleil: 'mer', ciel: 'aurore', neige: 'cretes', ville: 'ville', danse: 'courant', horloge: 'courant' };

  // de quoi parlent la chanson, chaque partie et chaque tableau
  function habiller(S, r, p) {
    const compter = (l) => { const m = new Map(); for (const s of l) for (const w of s.mots || []) { const th = V.themeDe(w.m); if (th) m.set(th, (m.get(th) || 0) + th.poids); } return m; };
    const tout = compter(S); for (const w of V.titrePropre(p.nom).split(/\s+/)) { const th = V.themeDe(w); if (th) tout.set(th, (tout.get(th) || 0) + 8 * th.poids); }
    const tri = (m) => [...m].sort((a, b) => b[1] - a[1]).map((x) => x[0]), chanson = tri(tout)[0] || null; ED.theme = chanson;
    const mots = S.reduce((a, s) => a + (s.mots ? s.mots.length : 0), 0), dit = S.reduce((a, s) => a + (s.mots ? s.voix - s.t : 0), 1), en = +(localStorage.getItem('energie:' + L.cle(p)) ?? borne(mots / dit * 1000 / 4, 0, 1));
    const neutres = en > 0.5 ? ['courant', 'cretes', 'aurore'] : ['aurore', 'cretes', 'mer'].filter((m) => m !== 'mer' || (chanson && chanson.decor === 'mer'));
    const de = (th) => (th && MONDE_DE[th.decor]) || null, refrain = de(chanson) || prendre(r, neutres); let av = null;
    for (const q of new Set(S.map((s) => s.part))) {   // le refrain garde le même monde toute la chanson ; les couplets en changent
      const l = tri(compter(q.S)); q.theme = q.refrain ? l[0] || chanson : l[0] || (av && av.theme === chanson ? null : chanson);
      // jamais deux fois de suite le même monde
      const veut = q.refrain ? refrain : de(l[0]); q.monde = ED.mondeFixe || (veut && (!av || av.monde !== veut) ? veut : prendre(r, neutres, [refrain, av && av.monde])); av = q;
    }
    let der = null; for (const s of S) { let m = null; (s.mots || []).forEach((w, k) => { const th = V.themeDe(w.m); if (th && (!m || th.poids > m.th.poids)) m = { th, k, t: w.t }; }); s.touche = m; s.objet = m && m.th !== der ? m : null; if (s.objet) der = m.th; else if (s.mots) der = null; }
  }

  function decouper(par, p, graine) {
    const S = [], Ls = par ? par.lignes : [], r = de(graine), ms = p.ms || L.duree() || 0;
    if (!par) {   // pas de paroles : la pochette, le titre et les mondes de la chanson
      const total = max(ms, 30000), n = max(1, Math.round((total - 9000) / 16000)), d = (total - 9000) / n; for (let k = 0; k <= n; k++) { const fin = k < n ? (k + 1) * d : total; S.push({ t: k * d, fin, voix: fin - 1200, pause: k < n ? 'sans' : 'fin', mots: null }); }
      poserFilm(S, r, p); return S;
    }
    const vus = new Map(), cle = (l) => V.plier(l.texte || ''); Ls.forEach((l) => { if (l.texte) vus.set(cle(l), (vus.get(cle(l)) || 0) + 1); });
    const pause = (t, fin, role) => { if (S.length) S[S.length - 1].fin = t; S.push({ t, fin, pause: role, mots: null }); };
    if (Ls[0].t > 1500) pause(0, Ls[0].t, 'debut');
    let c = null; Ls.forEach((l) => {
      if (!(l.texte && l.mots && l.mots.length)) { if (l.fin - l.t > 4200) { pause(l.t, l.fin, 'milieu'); c = null; } return; }
      const voix = l.chante || l.fin, refrain = vus.get(cle(l)) > 1, n = l.texte.length;
      if (c && c.refrain === refrain && l.t - c.voix < 1700 && voix - c.t < 7800 && c.lignes.length < 4 && c.n + n < 124) { c.lignes.push(l); c.voix = voix; c.fin = l.fin; c.n += n; }
      else { if (c && l.t - c.voix > 5200) pause(c.voix + 900, l.t, 'milieu'); c = { t: l.t, fin: l.fin, voix, lignes: [l], refrain, n }; S.push(c); }
    });
    for (const s of S) if (s.lignes) { s.mots = s.lignes.flatMap((l) => l.mots); s.texte = s.lignes.map((l) => l.texte).join(' '); }
    S.forEach((s, i) => { if (S[i + 1]) s.fin = S[i + 1].t; });
    const der = S[S.length - 1]; if (der && !der.pause) { const t = der.voix + 1800; pause(t, max(ms, t + 8000), 'fin'); }
    poserFilm(S, r, p); return S;
  }
  function poserFilm(S, r, p) {
    // les parties : elles changent après un blanc, à l'entrée et à la sortie d'un refrain
    let part = null, n = 0, X = 0, Z = 0, plan = '', cap = r() < 0.5 ? -1 : 1, suite = 2;
    S.forEach((s, i) => {
      const a = S[i - 1];
      if (!part || s.pause === 'sans' || (n >= 2 && ((a.pause && !s.pause) || s.t - a.voix > 1600 || (!s.pause && !!s.refrain !== !!part.refrain))) || n >= 5) { part = { S: [], refrain: !!s.refrain, teinte: part ? (part.teinte + 1 + floor(r() * 2)) % 3 : floor(r() * 3), entree: prendre(r, ENTREES, [part && part.entree]), cote: prendre(r, ['centre', 'gauche', 'droite'], [part && part.cote]) }; n = 0; }
      s.part = part; part.S.push(s); n++;
    });
    habiller(S, r, p);
    // le chemin : toujours vers l'avant, en longues courbes. Le tableau suivant attend à côté, un peu plus loin :
    // la caméra glisse de l'un à l'autre, elle ne traverse jamais une phrase.
    S.forEach((s, i) => {
      const serre = i && s.t - S[i - 1].voix < 1300, c = serre ? 1 : suite > 0 ? cap : -cap;   // des phrases collées : on va dans le sens de la lecture, le dernier mot reste au milieu
      suite = suite > 0 ? suite - 1 : 1 + floor(r() * 2); cap = c; if (i) { X += c * (8.6 + r() * 1.6); Z -= 4 + r() * 3; }
      s.i = i; s.sens = c; s.P = [X, 0, Z]; s.Q = qAxe(0, 1, 0, -c * (0.1 + r() * 0.16)); s.M = qMat(s.Q); s.graine = floor(r() * 1e9); s.plan = plan = prendre(r, PLANS, [plan]);
      // l'heure où la caméra est à mi-chemin : la dernière syllabe est dite, la suivante pas encore
      const a = S[i - 1]; s.b = !i ? -1e9 : s.pause ? min(a.voix + 700, s.t + 400) : a.pause ? s.t - 900 : borne(a.voix + 120, s.t - 850, s.t - 30);
      if (i && s.b <= a.b) s.b = a.b + 1;
      s.vite = 1; if (i) s.vite = borne(min(s.fin - s.t, s.t - a.t) / 4600, 0.55, 1);
    });
  }

  // ---------- composer un tableau : ses lignes, leur taille et leur place ----------
  const CORPS_BAS = 0.74, ACCENT = /[À-ß]/;   // la hauteur d'une capitale, pour un corps de 1
  const grand = (s) => s.refrain && s.n <= 46;   // un refrain court s'écrit en grand
  const ecrit = (s, w) => (grand(s) ? w.toUpperCase() : w);
  function composer(s) {
    if (s.pret && s.tour === LT.tour) return;
    s.pret = true; s.tour = LT.tour; const ms = [];
    if (s.pause) {
      const p = ED.piste, t = LT.mot('titre', V.titrePropre(p.nom).slice(0, 42)), a = LT.mot('fin', (p.artiste || '').slice(0, 48)), e = min(1.5, 7 / max(1, t.l)), b = min(0.55, 6 / max(1, a.l)), G = -1.2;   // comme au dos d'un disque : l'image à gauche, le titre à droite
      ms.push({ o: t, S: e, X: G + t.l * e / 2, Y: 0.12, p: 'titre', t: s.t + 300, d: 500, c: 'encre' }, { o: a, S: b, X: G + a.l * b / 2, Y: -b * 1.35, p: 'fin', t: s.t + 700, d: 400, c: 'accent' });
      const sv = s.pause === 'fin' && V.ecoute.suivante(); if (sv) { const o2 = LT.mot('fin', `ensuite, ${V.titrePropre(sv.nom)}`.slice(0, 48)), e2 = min(0.46, 6.5 / max(1, o2.l)); ms.push({ o: o2, S: e2, X: G + o2.l * e2 / 2, Y: -b * 1.35 - 1.25, p: 'fin', t: s.t + 1500, d: 400, c: 'encre' }); }
      s.ws = ms; s.W = 2 * max(6.4, G + max(t.l * e, a.l * b)); s.H = 5.2; lettrer(s); return;
    }
    const plein = grand(s), ESP = 0.27; let k = 0;
    const lignes = s.lignes.map((l, j) => l.mots.map((w) => ({ o: LT.mot('titre', ecrit(s, w.m)), t: w.t, d: max(140, w.d), k: k++, j, p: 'titre', c: 'encre' }))), larg = (g) => g.reduce((a, m) => a + m.o.l, 0) + (g.length - 1) * ESP;
    // des rangs équilibrés : jamais un mot tout seul au bout
    const total = lignes.reduce((a, g) => a + larg(g), 0), voulu = max(plein ? 3.4 : 5.5, Math.sqrt(total * (plein ? 2 : 3.4))), R = [];
    for (const g of lignes) { const n = max(1, Math.round(larg(g) / voulu)), but = larg(g) / n; let c = [], fait = 0, q = 1; g.forEach((m, i) => { c.push(m); fait += m.o.l + ESP; if (q < n && fait + (g[i + 1] ? g[i + 1].o.l / 2 : 0) > but * q) { R.push(c); c = []; q++; } }); if (c.length) R.push(c); }
    const pl = max(...R.map(larg)), W = 8.6, base = min(plein ? 2.1 : 1.25, W / pl, 4.5 / (R.length * (plein ? 1.02 : 1.2))), T = R.map((g) => (plein ? min(base * 1.75, W / larg(g), 4.8 / R.length) : base)), int = (q) => (plein ? CORPS_BAS + 0.2 + (R[q].some((m) => ACCENT.test(ecrit(s, s.mots[m.k].m).normalize('NFC'))) ? 0.18 : 0) : 1.12) * T[q];
    const H = T.reduce((a, _, q) => a + int(q), 0), LR = R.map((g, q) => larg(g) * T[q]), LM = max(...LR); let y = H / 2;
    R.forEach((g, q) => { y -= int(q); let x = s.part.cote === 'gauche' ? -LM / 2 : s.part.cote === 'droite' ? LM / 2 - LR[q] : -LR[q] / 2; for (const m of g) { const l = m.o.l * T[q]; ms.push({ ...m, S: T[q], X: x + l / 2, Y: y + (plein ? 0.1 : 0.2) * T[q], u: (x + l / 2) / LM + 0.5 }); x += l + ESP * T[q]; } });
    s.ws = ms; s.W = LM; s.H = H; lettrer(s);
  }
  // les lettres d'un tableau à venir sont fabriquées une par image : jamais d'à-coup pendant le film
  function avancerLettres(s) { if (s.mots) for (const w of s.mots) for (const c of LT.couper(ecrit(s, w.m))) if (c.trim() && !LT.connue('titre', c)) { LT.lettre('titre', c); return false; } return true; }
  function lettrer(s) { s.ws.forEach((m) => { const n = m.o.g.length; m.g = m.o.g.map((g, j) => ({ c: LT.lettre(m.p, g.s), vide: !g.s.trim(), x: (g.x + g.l / 2 - m.o.l / 2) * m.S, l: g.l, j: n > 1 ? j / (n - 1) : 0 })); }); }

  // =============================== LA CAMÉRA ===============================
  // Où elle voudrait être pour ce tableau : bien en face, en glissant très lentement.
  function cible(s, t) {
    const u = borne((t - s.b) / max(5000, s.fin - s.b), -0.1, 1.2) - 0.5, g = s.sens, D = max(s.W * FOC / (2 * asp * 0.76), s.H * FOC / (2 * 0.6), 6.2); let x = 0, y = 0.15, z = D, rl = 0;
    if (s.plan === 'avance') { z = D * (1.05 - 0.13 * u); x = g * 0.5; } else if (s.plan === 'arc') { const a = g * 0.34 * u; x = sin(a) * D * 1.04; z = cos(a) * D * 1.04; }
    else if (s.plan === 'grue') { y = 0.6 - 1.5 * u; z = D * 1.03; x = -g * 0.4; } else { z = D * (1.02 + 0.1 * u); x = g * 1.4 * u; rl = g * 0.02; }
    const m = mul(s.M, x, max(y, -0.7), z); return [s.P[0] + m[0], s.P[1] + m[1], s.P[2] + m[2], s.P[0], s.P[1], s.P[2], rl, D];
  }
  // Sa vraie trajectoire est le mélange de ces places, pesé sur 3 secondes autour de l'instant : elle ne peut ni sauter, ni
  // freiner d'un coup, même quand les phrases se bousculent. « pres » dit combien chaque tableau est présent à l'écran.
  const DEMI = 1500;
  function presences(t, demi) {
    const R = new Map(), i0 = sceneA(t - demi), i1 = sceneA(t + demi), F = (s) => tresDoux(((s.b - t) / (demi * s.vite) + 1) / 2);
    for (let i = i0; i <= i1; i++) { const w = (S[i + 1] ? F(S[i + 1]) : 1) - F(S[i]); if (w > 1e-7) R.set(S[i], w); } return R;
  }
  const cam = { P: [0, 0, 0], Q: [0, 0, 0, 1], net: 8, foc: FOC }, sceneA = (t) => { let lo = 0, hi = S.length - 1, r = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (S[m].b <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  ED.camera = cam; ED.essai = { filmer: (t) => filmer(t, 0), sceneA, composer, qMat, asp: () => asp, S: () => S, forcer: (b, s) => { swing = s ?? 0; bat = b; pouls = 0; }, rythme: () => ({ bat, swing, sur, pouls, fort, elan, cadence }) };
  function filmer(t, reel) {
    const v = [0, 0, 0, 0, 0, 0, 0, 0], pres = presences(t, DEMI); for (const [s, w] of pres) { composer(s); const c = cible(s, t); for (let n = 0; n < 8; n++) v[n] += c[n] * w; }
    v[0] += sin(reel * 0.00031) * 0.08; v[1] += cos(reel * 0.00041) * 0.05;   // un souffle, jamais une secousse
    const pas = sin(PI / 2 * bat) * swing, k = v[7] / 8; v[0] += pas * 0.2 * k; v[3] += pas * 0.05 * k; v[1] -= (0.5 - 0.5 * cos(2 * PI * bat)) * swing * 0.05 * k; v[6] += pas * 0.009;   // elle se balance : un temps à gauche, un temps à droite
    const d = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], h = hypot(d[0], d[2]); cam.P = [v[0], v[1], v[2]]; cam.net = v[7]; cam.foc = FOC * (1 + pouls * 0.016 + (coup - pouls) * 0.01 - elan * 0.035);
    cam.Q = qMul(qMul(qAxe(0, 1, 0, Math.atan2(-d[0], -d[2])), qAxe(1, 0, 0, Math.atan2(d[1], h))), qAxe(0, 0, 1, v[6])); return pres;
  }
  // Les mondes, les objets et les couleurs passent encore plus lentement de l'un à l'autre : 5 secondes de fondu.
  function ambiance(t) {
    const A = { mondes: new Map(), themes: new Map(), teinte: [0, 0, 0] };
    for (const [s, w] of presences(t, 2700)) { const p = s.part; A.mondes.set(p.monde, (A.mondes.get(p.monde) || 0) + w); if (p.theme) A.themes.set(p.theme, (A.themes.get(p.theme) || 0) + w); A.teinte[p.teinte] += w; }
    A.a = [0, 1, 2].map((q) => A.teinte.reduce((n, w, k) => n + coul.vif[k][q] * w, 0)); A.b = [0, 1, 2].map((q) => A.teinte.reduce((n, w, k) => n + coul.vif[(k + 1) % 3][q] * w, 0));
    for (const [th, w] of A.themes) if (th.rgb) { A.a = A.a.map((v, q) => mel(v, th.rgb[q], 0.3 * w)); A.b = A.b.map((v, q) => mel(v, th.rgb[q], 0.12 * w)); }
    // les mélanges de couleurs grisent : on leur rend leur éclat
    for (const n of ['a', 'b']) { const c = A[n], g = (c[0] + c[1] + c[2]) / 3, v = c.map((q) => max(0, g + (q - g) * 1.5)), h = max(...v, 0.01); A[n] = v.map((q) => q * mel(1, 0.95 / h, 0.7)); }
    return A;
  }

  // =============================== CE QU'ON VOIT : une liste de plaques ===============================
  const PAS = 24, MAXI = 1500, buf = new Float32Array(MAXI * PAS), trie = new Float32Array(MAXI * PAS), prof = new Float32Array(MAXI), ordre = new Float64Array(MAXI); let nb = 0, coul = null, avantCam = [0, 0, -1];
  // genre : 0 lettre, 1 image, 4 disque, 5 poussière, 6 trait de lumière
  function plaque(c, x, y, z, uv, genre, alpha, vif, trait, rgb, e1) {
    if (nb >= MAXI || alpha < 0.004) return;
    const d = (c[0] - cam.P[0]) * avantCam[0] + (c[1] - cam.P[1]) * avantCam[1] + (c[2] - cam.P[2]) * avantCam[2]; if (d < -1.5 || d > 75) return;
    const o = nb * PAS; buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = x[0]; buf[o + 4] = x[1]; buf[o + 5] = x[2]; buf[o + 6] = y[0]; buf[o + 7] = y[1]; buf[o + 8] = y[2]; buf[o + 9] = z[0]; buf[o + 10] = z[1]; buf[o + 11] = z[2];
    buf[o + 12] = uv[0]; buf[o + 13] = uv[1]; buf[o + 14] = uv[2]; buf[o + 15] = uv[3]; buf[o + 16] = genre; buf[o + 17] = alpha; buf[o + 18] = vif; buf[o + 19] = trait; buf[o + 20] = rgb[0]; buf[o + 21] = rgb[1]; buf[o + 22] = rgb[2]; buf[o + 23] = e1 || 0;
    prof[nb++] = d;
  }
  const NUL = [0, 0, 0], TOUT = [0, 0, 1, 1], place = (s, x, y, z) => { const m = mul(s.M, x, y, z); return [s.P[0] + m[0], s.P[1] + m[1], s.P[2] + m[2]]; };
  function rectangle(s, x, y, z, w, h, ry, genre, alpha, vif, rgb, e1) { const c = cos(ry || 0), n = sin(ry || 0); plaque(place(s, x, y, z), mul(s.M, w / 2 * c, 0, -w / 2 * n), mul(s.M, 0, h / 2, 0), NUL, TOUT, genre, alpha, vif || 0, 0, rgb, e1); }
  // La phrase : la ligne se pose doucement, à peine visible, puis chaque lettre s'éclaire quand elle est chantée. Rien ne vole.
  function ecrire(s, t, voile, A) {
    const C2 = LT.C / LT.CORPS / 2, uv = LT.C / LT.COTE, cx = LT.C / 2 - LT.MARGE, cy = LT.BASE - LT.C / 2, ent = s.pause ? 'avance' : s.part.entree, g = s.sens;
    for (const m of s.ws) {
      const l = s.lignes && s.lignes[m.j], deb = l ? max(l.t - 1900, s.b - 1000) : m.t - 700, suivante = l && s.lignes[m.j + 1], chante = t - m.t;
      const pose = (t - deb - (m.u || 0) * 260) / 1300; if (pose <= 0) continue; const q = (1 - borne(pose, 0, 1)) ** 3, vu = doux(pose * 1.5);
      const fini = suivante ? doux((t - max(suivante.t, l.chante || 0)) / 1000) : 0, dit = !s.pause && s.touche && s.touche.k === m.k, vif = s.pause ? 0 : doux((chante + 120) / 260) * (1 - doux((chante - m.d) / 1000));
      const ici = s.pause ? 0.5 : 0.35 + 0.65 * doux((chante + 200) / 400), saut = swing * 0.1 * m.S * ici * sin(PI * min(1, mod(bat - (m.u || 0) * 0.4, 1) / 0.5)) ** 2, gros = 1 + pouls * 0.022 + vif * fort * 0.05;   // à chaque temps une vague traverse la phrase, puis la ligne redevient droite ; le mot chanté est plus grand quand la chanson est forte
      const cle = dit ? teinter(A.a, s.touche.th) : A.a, base = m.c === 'accent' ? A.a : coul.encre, rgb = [0, 1, 2].map((n) => mel(base[n], cle[n], dit ? max(vif, doux(chante / 300) * 0.85) : vif * 0.7));
      for (const e of m.g) {
        if (e.vide) continue; const lu = doux((chante - e.j * min(m.d * 0.7, 700) + 130) / 300), al = s.pause ? vu : vu * mel(mel(0.34, 1, lu), 0.5, fini);
        let x = 0, y = 0, z = 0; if (ent === 'avance') z = -2.6 * q; else if (ent === 'leve') y = -0.75 * q; else if (ent === 'ouvre') x = m.X * 0.24 * q + (e.j - 0.5) * 0.4 * q; else x = 1.3 * g * q;
        z += (lu * 0.12 + vif * sin(borne((chante + 80) / 700, 0, 1) * PI) * 0.16) * m.S; const S1 = m.S * gros, h = C2 * S1; x += e.x * (gros - 1); y += saut;
        plaque(place(s, m.X + e.x + x + (cx / LT.CORPS - e.l / 2) * S1, m.Y + y + cy / LT.CORPS * S1, z), mul(s.M, h, 0, 0), mul(s.M, 0, h, 0), mul(s.M, 0, 0, -(m.p === 'fin' ? 0.02 : 0.09) * S1 * lu), [e.c.u, e.c.v, uv, uv], 0, al * voile, vif * (0.55 + 0.3 * fort + pouls * 0.5), 0, rgb);
      }
    }
  }
  // un trait de lumière d'un point à un autre
  function lumiere(P, M, x1, y1, x2, y2, z, alpha, vif, rgb) {
    const dx = (x2 - x1) / 2, dy = (y2 - y1) / 2, l = hypot(dx, dy) || 1, w = 0.34, c = mul(M, (x1 + x2) / 2, (y1 + y2) / 2, z);
    plaque([P[0] + c[0], P[1] + c[1], P[2] + c[2]], mul(M, dy / l * w, -dx / l * w, 0), mul(M, dx, dy, 0), NUL, TOUT, 6, alpha, vif, 0, rgb);
  }
  const teinter = (g, th) => (th && th.rgb ? g.map((v, q) => mel(v, th.rgb[q], 0.72)) : g), mod = (a, n) => ((a % n) + n) % n;
  // le mot fort dessine lentement son objet derrière la phrase, en trait fin
  function objet(s, t, voile, A) {
    const m = s.objet; if (!m || t < m.t - 500) return; const a = t - m.t, w = s.ws.find((q) => q.k === m.k); if (!w) return; const T = min(8.5, max(6, s.H * 1.7)), k = tresDoux((a + 500) / 2800), ici = s.part.monde === 'ville' ? 0.22 : 0.34, g = teinter(A.a, m.th);
    for (const q of V.contour(m.th.forme)) { const f = borne((k - q.t) / q.l, 0, 1); if (f > 0) lumiere(place(s, borne(w.X * 0.5, -2, 2), 0.2, 0), s.M, q[0] * T, q[1] * T, mel(q[0], q[2], f) * T, mel(q[1], q[3], f) * T, -5, voile * ici, 0.1 + coup * 0.15, g); }
  }
  // les petites formes de la chanson (flocons, étoiles, cœurs…) dérivent lentement autour de la caméra
  function champ(th, poids, A, R) {
    const D = th.decor, nom = D === 'neige' ? 'flocon' : D === 'ciel' ? 'eclat' : D === 'mer' || D === 'pluie' ? 'goutte' : th.forme, r = de(th.forme.length * 97 + 5), g = teinter(A.a, th), v = D === 'neige' || D === 'pluie' || D === 'tombe' ? -1 : D === 'ciel' ? 0 : 1, c0 = LT.lettre('forme', nom), u = LT.C / LT.COTE;
    for (let k = 0; k < 26; k++) {
      const a = r(), b = r(), c = r(), d = r(), y = mod(b * 16 + flot * v * (0.35 + d * 0.5) - cam.P[1], 16) - 8, x = mod(a * 44 + sin(flot * 0.3 + k) * 0.8 + sin(PI / 2 * bat) * swing * 0.35 - cam.P[0], 44) - 22, z = mod(c * 34 - cam.P[2], 34) - 34, loin = -z;
      const al = poids * 0.8 * doux((loin - 9) / 6) * doux((34 - loin) / 8) * doux((8 - abs(y)) / 3) * (0.35 + 0.35 * (0.5 + 0.5 * sin(flot * (0.5 + d) + a * 20))), w = (0.28 + d * 0.5) * (1 + (k + floor(bat + 0.12)) % 2 * pouls * 0.35) * LT.C / (LT.C - 2 * LT.MARGE) / 2, o = sin(flot * 0.25 + k) * 0.5, p = cos(o) * w, q = sin(o) * w;
      plaque([cam.P[0] + x, cam.P[1] + y, cam.P[2] + z], [R[0] * p + R[3] * q, R[1] * p + R[4] * q, R[2] * p + R[5] * q], [R[3] * p - R[0] * q, R[4] * p - R[1] * q, R[5] * p - R[2] * q], NUL, [c0.u, c0.v, u, u], 0, al, coup * 0.35, k % 3 ? 0 : 1, k % 4 ? g : coul.encre);
    }
  }
  // la ville : une avenue de tours en traits fins, posées sur l'eau de chaque côté de la phrase, dont la hauteur suit le son comme un égaliseur
  function ville(poids, A) {
    const M = [1, 0, 0, 0, 1, 0, 0, 0, 1], z0 = Math.ceil(cam.P[2] / 5);
    for (let n = 1; n < 9; n++) for (const c of [-1, 1]) {
      const id = (n - z0) * 2 + (c > 0 ? 1 : 0), r = de(id * 7919), z = (z0 - n) * 5, w = 2.4 + r() * 1.8, loin = cam.P[2] - z, x = c * (3.5 + r() * 4 + loin * (0.42 + r() * 0.4)), h = 3 + r() * 4 + (lisse[floor(r() * 4)] * 5 + vie * 2) * (0.5 + r()), bas = -3.45, P = [x + cam.P[0], 0, z], a = poids * 0.62 * doux((loin - 3) / 9) * (0.3 + 0.7 * doux((abs(x) / max(4, loin) - 0.45) / 0.25)), g = id % 3 ? A.a : A.b;
      lumiere(P, M, -w / 2, bas, -w / 2, bas + h, 0, a, 0.12, g); lumiere(P, M, -w / 2, bas + h, w / 2, bas + h, 0, a, 0.2 + coup * 0.3, g); lumiere(P, M, w / 2, bas + h, w / 2, bas, 0, a, 0.12, g);
      const k = LT.lettre('forme', 'carreau'), u = LT.C / LT.COTE; for (let e = 0; e < 7; e++) for (let f = 0; f < 3; f++) { const v = r(); if (v < 0.5 || bas + 0.9 + e * 1.1 > bas + h - 0.4) continue; plaque([P[0] + (f - 1) * w * 0.28, bas + 0.9 + e * 1.1, z], [0.36, 0, 0], [0, 0.36, 0], NUL, [k.u, k.v, u, u], 0, a * (0.3 + 0.5 * v) * (0.8 + 0.2 * sin(flot * 0.4 + v * 40)) * (1 + (mod(floor(v * 97) + floor(bat + 0.12), 4) === 0 ? 1.6 * pouls : -0.25 * swing)), 0, 0, v > 0.86 ? coul.encre : g); }
    }
  }
  // un passage sans voix : la pochette et le titre, posés dans le même paysage
  function disque(s, t, voile, A) {
    const k = doux((t - s.b + 900) / 1600) * voile; rectangle(s, -4.1, 0.1, -0.3, 4.8 * (1 + pouls * 0.028), 4.8 * (1 + pouls * 0.028), 0.2 + sin(PI / 2 * bat) * swing * 0.05, 1, k, 0, coul.encre, photo.n > 1 && s.i % 2 ? 1 : 0);
    const av = s.fin - t; if ((s.pause === 'debut' || s.pause === 'milieu') && s.fin - s.t > 3600) for (let n = 0; n < 3; n++) rectangle(s, -0.95 + n * 0.42, -1.75, 0, 0.46, 0.46, 0, 4, voile * doux((4200 - av) / 700), 0.08 + 0.8 * doux(((3 - n) * 1000 - av) / 400 + 0.5), A.a);
  }
  // la poussière dans la lumière : elle entoure toujours la caméra
  const grains = Array.from({ length: 90 }, (_, k) => { const r = de(k + 5); return [r() * 30, r() * 18, r() * 30, 0.03 + r() * r() * 0.1, r()]; });
  function poussiere(R, A) {
    for (const q of grains) { const c = [cam.P[0] + mod(q[0] - cam.P[0] + flot * 0.12, 30) - 15, cam.P[1] + mod(q[1] - cam.P[1] + flot * 0.2, 18) - 9, cam.P[2] + mod(q[2] - cam.P[2], 30) - 15], w = q[3] * (1 + pouls * 0.5); plaque(c, [R[0] * w, R[1] * w, R[2] * w], [R[3] * w, R[4] * w, R[5] * w], NUL, TOUT, 5, (0.3 + lisse[2] * 0.3 + pouls * 0.4) * (0.4 + q[4] * 0.6), 0, 0, q[4] > 0.6 ? A.a : coul.encre); }
  }

  // =============================== LE SON ===============================
  // Les 8 dernières secondes de son, 30 mesures par seconde : niveau, basses, aigus, voix. Le paysage les lit : ce qu'on
  // entend naît près de la caméra et s'éloigne vers l'horizon.
  const MEM = 256, memoire = new Uint8Array(MEM * 4), lisse = [0, 0, 0, 0], haut = [0.08, 0.15, 0.08, 0.08], brut = [0, 0, 0, 0]; let caseSon = 0, vie = 0.3, flot = 0, lente = 0, coup = 0, choc = 0, libre = 0;
  V.ecouter('son', (x) => {
    for (let q = 0; q < 4; q++) { haut[q] = max(haut[q] * 0.9995, x[q], 0.02); brut[q] = borne(x[q] / haut[q], 0, 1); }   // chaque mesure est comparée au plus fort entendu : doux ou fort, la chanson remplit le paysage
    if (!ED.actif) return; lente += (brut[1] - lente) * 0.07; if (brut[1] > lente * 1.3 + 0.08) choc = 1;
  });
  // Le rythme : « bat » compte les temps de la chanson (12,5 = entre le 12e et le 13e), prévus par rythme.js. « swing » dit de combien
  // tout bouge : il monte avec le volume et retombe à zéro quand le tempo n'est pas net. « pouls » vaut 1 pile sur le temps.
  let bat = 0, swing = 0, sur = 0, pouls = 0, fort = 0.3, lent = 0.3, elan = 0, cadence = 1, un = 0;
  function battre(now, dt) {
    const B = V.rythme; bat = ED.essaiBat ?? B.temps(now); un = B.un; const net = L.joue ? doux((B.sur - 0.22) / 0.3) : 0; sur += ((ED.essaiSur ?? net) - sur) * (1 - exp(-dt / 700));
    const v = L.joue ? brut[0] : 0; fort += (v - fort) * (1 - exp(-dt / (v > fort ? 260 : 800))); lent += (v - lent) * (1 - exp(-dt / 7000));
    elan += (borne((fort - lent) * 2.4, 0, 1) - elan) * (1 - exp(-dt / 900));   // la chanson vient de monter : le refrain qui part, la batterie qui entre
    swing = sur * (0.22 + 0.78 * doux(fort * 1.25)); const f = bat - floor(bat), acc = mod(floor(bat + 0.12), 4) === un ? 1 : 0.68; pouls = swing * acc * max(exp(-f * 4.2) * (1 - doux((f - 0.7) / 0.18)), doux((f - 0.86) / 0.14));
    cadence += ((sur > 0.3 && B.bpm ? borne(B.bpm / 108, 0.62, 1.5) : 1) - cadence) * (1 - exp(-dt / 2500));
  }
  const faisceaux = new Float32Array(5);
  function ecouterSon(now, dt) {
    battre(now, dt);
    for (let i = 0; i < 5; i++) { const but = (0.12 + lisse[[1, 3, 0, 3, 2][i]] * 0.55) * (0.35 + 0.65 * fort) * (1 - swing * 0.35) + (mod(i * 2 + floor(bat + 0.12), 5) < 2 ? pouls * 0.85 : 0) + elan * 0.25; faisceaux[i] += (but - faisceaux[i]) * (1 - exp(-dt / (but > faisceaux[i] ? 70 : 380))); }
    const k = 1 - exp(-dt / 110); for (let q = 0; q < 4; q++) { lisse[q] += ((L.joue ? brut[q] : 0) - lisse[q]) * k; } vie += ((L.joue ? brut[0] : 0.1) - vie) * (1 - exp(-dt / 2600));
    choc *= exp(-dt / 320); libre += (choc - libre) * (1 - exp(-dt / 95)); coup = max(libre * (1 - sur * 0.75), pouls);   // le temps prévu d'abord ; sans tempo net, les basses en direct
    flot += dt / 1000 * (0.4 + vie * 0.75 + elan * 0.5) * cadence * (1 + swing * 1.1 * (cos(2 * PI * (bat - 0.12)) * 0.6 + pouls * 0.5));   // le monde avance à la vitesse de la chanson, plus loin quand elle est forte, et pousse sur chaque temps
    const fin = floor(now * 0.03); if (fin - caseSon > MEM) caseSon = fin - MEM; while (caseSon < fin) { caseSon++; const o = mod(caseSon, MEM) * 4; for (let q = 0; q < 4; q++) memoire[o + q] = lisse[q] * 255; }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tS); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MEM, 1, gl.RGBA, gl.UNSIGNED_BYTE, memoire); return now * 0.03 - 1.5;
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
    vLoin = smoothstep(1., 4., d) * (1. - smoothstep(26., 62., d));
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
      vec3 c = vC.rgb * (.74 + .4 * di + ba * .1) + sp * .3 * bi + vC.rgb * vP.z * .16;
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
  precision highp float; in vec2 q; out vec4 s; uniform mat3 uR; uniform vec2 uF; uniform vec3 uFond, uA, uB, uLa, uLb; uniform float uSol, uCoup, uT, uFort, uPas; uniform float uFx[5];
  void main() {
    vec3 d = normalize(uR * vec3(q / uF, -1.));
    vec3 c = mix(vec3(dot(uFond, vec3(.33))), uFond, .7) * (.2 + .16 * smoothstep(-.5, .7, d.y));
    c += uA * pow(max(dot(d, uLa), 0.), 9.) * (.16 + uFort * .16 + uCoup * .12) + uB * pow(max(dot(d, uLb), 0.), 12.) * .2;
    // cinq faisceaux doux derrière l'horizon : ils se balancent avec la mesure et s'allument tour à tour sur les temps
    if (d.y > -.1) { float az = atan(d.x, -d.z), ha = smoothstep(-.06, .1, d.y) * exp(-d.y * 2.6); for (int i = 0; i < 5; i++) { float k = float(i) - 2., la = .035 + max(d.y, 0.) * .13, x = (az - k * .36 - (k * .3 + uPas * .16) * d.y) / la; c += mix(uA, uB, float(i) * .25) * exp(-x * x) * ha * uFx[i] * .3; } }
    float ho = exp(-abs(d.y + .03) * 9.) ; c += uA * exp(-abs(d.y + .02) * 16.) * (.05 + uCoup * .16); c += uA * ho * uSol * .34; c *= mix(1., .55 + .45 * smoothstep(-.04, .02, d.y), uSol);
    c *= 1. - .42 * dot(q, q) * .5;
    c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;                      // le grain du film
    s = vec4(max(c, 0.), 1.);
  }`;
  // ---------- le paysage : une seule grille, pliée selon le monde ----------
  const VM = `#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec2 a; uniform int uMonde; uniform mat3 uR; uniform vec3 uP; uniform vec2 uF; uniform float uT, uTete, uVie, uBat, uSwing, uUn; uniform sampler2D uSon;
  out vec3 m; out vec2 g; out float loin, h; out vec4 son;
  float al(vec2 p) { p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.13); }
  float br(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(al(i), al(i + vec2(1., 0.)), f.x), mix(al(i + vec2(0., 1.)), al(i + 1.), f.x), f.y); }
  vec4 entendu(float s) { return textureLod(uSon, vec2((uTete - s * 30.) / ${MEM}., .5), 0.); }
  float onde(float l) { float x = uBat - l / 13., f = fract(x); return (exp(-f * 6.5) * (1. - smoothstep(.75, .9, f)) + smoothstep(.9, 1., f)) * (abs(mod(floor(x + .1) - uUn, 4.)) < .5 ? 1. : .62) * uSwing * smoothstep(60., 20., l); }   // elle part de nous sur le temps et file vers l'horizon
  void main() {
    g = a; h = 0.;
    if (uMonde < 2) {                                       // les crêtes et la mer : un sol qui file vers l'horizon
      float z = floor(uP.z / .8) * .8 - (1. - a.y) * 64. + 3.2, x = (a.x - .5) * 84. * mix(1., .6, a.y) + floor(uP.x); loin = uP.z - z; son = entendu(max(loin, 0.) * .075);
      if (uMonde == 0) { float n = br(vec2(x * .17, z * .15)) * .65 + br(vec2(x * .43 + 9., z * .37)) * .35, v = smoothstep(2., 15., abs(x - uP.x * .8)); h = v * (n * n * (3.2 + uVie * 3.4) + n * son.y * 2.6 + son.x * .7 + onde(loin) * .75); m = vec3(x, -3.7 + h, z); }
      else { h = (sin(x * .34 + uT * .8) + sin(z * .52 - uT * .9 + x * .12) + br(vec2(x * .5, z * .5 - uT * .5)) * 1.4) * (.1 + son.y * .16 + uVie * .05) + onde(loin) * .3; m = vec3(x, -3.4 + h, z); }
    } else if (uMonde == 2) {                               // l'aurore : un grand voile de lumière
      float x = (a.x - .5) * 96.; son = entendu(abs(x) * .055); float c = br(vec2(x * .09 + uT * .05, uT * .06)); m = vec3(uP.x + x, -7.5 + a.y * (15. + 13. * c + son.x * 7.), uP.z - 33. + sin(x * .13 + uT * .17) * 5. + sin(x * .31 - uT * .11) * 2.); loin = 30.; h = a.y;
    } else {                                                // le courant : des fils de lumière qui passent autour de nous
      float w = a.x * 6.2831853; loin = (1. - a.y) * 62.; son = entendu(loin * .06); float r = 9.5 + 3.4 * br(vec2(sin(w) * 1.6 + 5., cos(w) * 1.6 + loin * .05 + uT * .12)) - son.y * 1.6 - uVie - onde(loin) * .9; m = uP + vec3(cos(w) * r * 1.35, sin(w) * r * .8, -loin); h = a.x;
    }
    vec3 v = (m - uP) * uR; gl_Position = vec4(v.xy * uF, 0., max(-v.z, .02)); if (-v.z < .05) gl_Position = vec4(v.xy * uF * 40., 0., 1.);
  }`;
  const FM = `#version 300 es
  precision highp float; precision highp int;
  in vec3 m; in vec2 g; in float loin, h; in vec4 son; out vec4 s; uniform int uMonde; uniform float uPoids, uT, uCoup, uVie, uBat, uSwing, uUn; uniform vec3 uFond, uA, uB, uEncre, uP;
  float onde(float l) { float x = uBat - l / 13., f = fract(x); return (exp(-f * 6.5) * (1. - smoothstep(.75, .9, f)) + smoothstep(.9, 1., f)) * (abs(mod(floor(x + .1) - uUn, 4.)) < .5 ? 1. : .62) * uSwing * smoothstep(60., 20., l); }
  float al(vec2 p) { p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.13); }
  float br(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(al(i), al(i + vec2(1., 0.)), f.x), mix(al(i + vec2(0., 1.)), al(i + 1.), f.x), f.y); }
  void main() {
    if (uMonde == 0) {
      float q = m.z / 1.6, e = abs(fract(q) - .5) * 2., w = fwidth(q) * 2., t = smoothstep(1. - .05 - w * 1.3, 1. - w * .2, e) * min(1., .14 / max(w, .001) + .18), b = smoothstep(62., 22., loin) * smoothstep(1., 7., loin);
      vec3 c = mix(uA, uB, clamp(h * .22, 0., 1.)); c = mix(c, uEncre, smoothstep(2.5, 6., h) * .5); vec3 f = uFond * .1 + c * .035 * h;
      float a = b * uPoids; s = vec4((f + c * t * (.38 + .95 * son.x + .16 * h + 1.1 * onde(loin))) * a, a * .94); return;
    }
    if (uMonde == 1) {
      float b = smoothstep(60., 26., loin) * smoothstep(1.5, 8., loin); if (b < .01) discard; float x = m.x - uP.x, r = br(vec2(m.x * .55, m.z * 2.3 + uT * .7)) * br(vec2(m.x * 1.3 - uT * .25, m.z * 3.1 - uT * .5)), l = smoothstep(.26, .62, r);
      float voie = exp(-x * x / (14. + loin * 1.6)); vec3 c = mix(uB * .55, uA, voie); s = vec4((uFond * .16 + uB * .035 + c * l * (.32 + voie * 1.2) * (.55 + .9 * son.x + 1.2 * onde(loin))) * b * uPoids, b * uPoids * .9); return;
    }
    if (uMonde == 2) {
      float x = m.x - uP.x, r = br(vec2(x * .55 + uT * .12, 1.)) * .6 + br(vec2(x * 1.7 - uT * .16, 4.)) * .4, v = smoothstep(0., .4, g.y) * pow(1. - g.y, 1.25) * 1.5, c = smoothstep(.25, .85, r);
      s = vec4(mix(uA, uB, g.y * 1.2 - .1 + .25 * sin(x * .1)) * v * c * (.36 + .8 * son.x + .25 * uVie + .6 * onde(abs(x) * .7)) * smoothstep(48., 26., abs(x)) * uPoids, 0.); return;
    }
    float n = g.x * 64., id = floor(n), e = abs(fract(n) - .5) * 2., w = fwidth(n) * 2., t = 1. - smoothstep(.05, .06 + w * 1.4, e); t *= min(1., .16 / max(w, .001) + .1);
    float d = smoothstep(.42, .8, br(vec2(id * 3.7, (m.z) * .16 - uT * .55))), b = smoothstep(58., 30., loin) * smoothstep(3., 11., loin);
    s = vec4(mix(uA, uB, al(vec2(id, 3.))) * t * (.08 + d * (.34 + son.x * .8) + onde(loin) * .5) * b * uPoids, 0.);
  }`;
  const MONDES = { cretes: 0, mer: 1, aurore: 2, courant: 3 }, GX = 120, GY = 80; let PM = null, tS = null;
  function grille() {
    PM = programme(VM, FM); ED.sol = gl.createVertexArray(); gl.bindVertexArray(ED.sol); const P = [], I = [];
    for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) P.push(x / GX, y / GY); for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const a = y * (GX + 1) + x; I.push(a, a + 1, a + GX + 1, a + 1, a + GX + 2, a + GX + 1); }   // du fond vers nous
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); ED.sol.n = I.length;
    tS = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MEM, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, memoire); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  function paysage(A, R, f, tete) {
    gl.useProgram(PM.p); gl.bindVertexArray(ED.sol); gl.uniformMatrix3fv(PM.u.uR, false, R); gl.uniform3fv(PM.u.uP, cam.P); gl.uniform2f(PM.u.uF, ...f); gl.uniform1f(PM.u.uT, flot); gl.uniform1f(PM.u.uTete, mod(tete, MEM)); gl.uniform1f(PM.u.uVie, vie); gl.uniform1f(PM.u.uCoup, coup); gl.uniform1f(PM.u.uBat, mod(bat, 64) + 64); gl.uniform1f(PM.u.uSwing, swing); gl.uniform1f(PM.u.uUn, un); gl.uniform1i(PM.u.uSon, 2);
    gl.uniform3fv(PM.u.uFond, coul.fond); gl.uniform3fv(PM.u.uA, A.a); gl.uniform3fv(PM.u.uB, A.b); gl.uniform3fv(PM.u.uEncre, coul.encre);
    for (const [nom, w] of [...A.mondes].sort((a, b) => (MONDES[b[0]] ?? 9) - (MONDES[a[0]] ?? 9))) { if (nom === 'ville') continue; gl.uniform1i(PM.u.uMonde, MONDES[nom]); gl.uniform1f(PM.u.uPoids, doux(w)); gl.drawElements(gl.TRIANGLES, ED.sol.n, gl.UNSIGNED_SHORT, 0); }
    // l'aurore et la ville ont un sol, une eau calme qui les reflète : rien ne flotte dans le vide
    const sol = (A.mondes.get('aurore') || 0) + (A.mondes.get('ville') || 0); if (sol > 0.01) { gl.uniform1i(PM.u.uMonde, 1); gl.uniform1f(PM.u.uPoids, doux(sol) * 0.6); gl.drawElements(gl.TRIANGLES, ED.sol.n, gl.UNSIGNED_SHORT, 0); }
  }
  let gl = null, PG, PF, tampon, tL, tP, faits = 0, tourGL = 0; const photo = { n: 1 };
  function programme(v, f) {
    const p = gl.createProgram(); for (const [y, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(y); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('edit : ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('edit : ' + gl.getProgramInfoLog(p));
    return { p, u: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) }) };
  }
  function allumerGL() {
    if (gl) return true;
    gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return false;
    try { PG = programme(VS, FS); PF = programme(VF, FF); grille(); } catch (e) { V.erreurs.push(e.message); gl = null; return false; }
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
  let S = [], dernier = 0, raf = 0, reel = 0, avant = 0, der = -1, qualite = 1, lourd = 0;
  function image(now) {
    if (!ED.actif) return; raf = requestAnimationFrame(image);
    const dt = min(100, now - (avant || now)); avant = now; reel += dt; if (!gl || !S.length) return;
    // une carte graphique qui peine : on dessine un peu moins fin, plutôt que de saccader
    lourd = dt > 21 ? lourd + 1 : max(0, lourd - 0.5); if (lourd > 40 && qualite > 0.7) { qualite -= 0.15; lourd = 0; }
    const W = Math.round(innerWidth * qualite), H = Math.round(innerHeight * qualite); if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; } asp = W / H;
    const t = ED.fige ?? L.position(), i = sceneA(t), tete = ecouterSon(now, dt); dernier = t;
    if (i !== der) { der = i; ED.scene = i; for (const q of S) if (abs(q.i - i) > 3) q.pret = false; }
    composer(S[i]); if (S[i + 1] && !S[i + 1].pret && avancerLettres(S[i + 1])) composer(S[i + 1]);
    const pres = filmer(t, reel), A = ambiance(t), R = qMat(cam.Q); avantCam = [-R[6], -R[7], -R[8]]; nb = 0; if (reel < 2200) cam.foc *= mel(0.86, 1, sortie(reel / 2200));
    for (const [s, p] of pres) { const v = doux(p * 2.1); composer(s); if (s.pause) disque(s, t, v, A); else objet(s, t, v, A); ecrire(s, t, v, A); }
    for (const [th, w] of A.themes) champ(th, w, A, R); if (A.mondes.has('ville')) ville(doux(A.mondes.get('ville')), A); poussiere(R, A);
    if (A.mondes.has('mer')) { const w = doux(A.mondes.get('mer')), q = 5 + lisse[1] * 0.5; plaque([cam.P[0], cam.P[1] + 0.6, cam.P[2] - 42], [q * 2, 0, 0], [0, q * 2, 0], NUL, TOUT, 4, w, 0.25 + vie * 0.2, 0, A.a); }   // l'astre au-dessus de l'eau
    // du plus loin au plus proche
    for (let k = 0; k < nb; k++) ordre[k] = Math.round((80 - prof[k]) * 1000) * 2048 + k;   // la distance et le rang dans un seul nombre : un tri natif, sans rien allouer
    ordre.subarray(0, nb).sort(); for (let j = 0; j < nb; j++) { const o = (ordre[j] % 2048) * PAS, d = j * PAS; for (let q = 0; q < PAS; q++) trie[d + q] = buf[o + q]; }
    monterLettres(); gl.viewport(0, 0, W, H); const f = [cam.foc / asp, cam.foc], no = (v) => { const h = hypot(...v); return v.map((q) => q / h); };
    gl.disable(gl.BLEND); gl.useProgram(PF.p); gl.bindVertexArray(ED.rien); gl.uniformMatrix3fv(PF.u.uR, false, R); gl.uniform2f(PF.u.uF, ...f); gl.uniform3fv(PF.u.uFond, coul.fond); gl.uniform3fv(PF.u.uA, A.a); gl.uniform3fv(PF.u.uB, A.b);
    gl.uniform3fv(PF.u.uLa, no([0.55 + sin(flot * 0.05) * 0.25, 0.28, -0.9])); gl.uniform3fv(PF.u.uLb, no([-0.7 + cos(flot * 0.043) * 0.2, -0.1, -0.8])); gl.uniform1f(PF.u.uSol, 0.4 * (A.mondes.get('mer') || 0)); gl.uniform1f(PF.u.uCoup, coup); gl.uniform1fv(PF.u.uFx, faisceaux); gl.uniform1f(PF.u.uPas, sin(PI / 4 * bat) * swing); gl.uniform1f(PF.u.uFort, borne(fort * 0.75 + elan * 0.5, 0, 1.2)); gl.uniform1f(PF.u.uT, floor(reel / 42) % 97);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); paysage(A, R, f, tete);
    gl.useProgram(PG.p); gl.bindVertexArray(ED.vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, trie, 0, nb * PAS);
    gl.uniformMatrix3fv(PG.u.uR, false, R); gl.uniform3fv(PG.u.uP, cam.P); gl.uniform2f(PG.u.uF, ...f); gl.uniform1f(PG.u.uNet, cam.net); gl.uniform3fv(PG.u.uFond, coul.fond); gl.uniform1i(PG.u.uLettres, 0); gl.uniform1i(PG.u.uPhotos, 1); gl.uniform1f(PG.u.uGlisse, 9);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * COUCHES, nb); ED.plaques = nb; ED.qualite = qualite;
  }
  ED.dessiner = () => { cancelAnimationFrame(raf); image(performance.now()); };   // pour les essais

  // les lettres d'une chanson sont préparées quand elle arrive, quelques-unes à la fois, sans gêner l'écran
  let prepare = 0;
  function preparer(par, p) {
    const n = ++prepare, faire = [], vus = new Set(), noter = (q, txt) => { for (const c of LT.couper(txt)) if (c.trim() && !vus.has(q + c)) { vus.add(q + c); if (!LT.connue(q, c)) faire.push([q, c]); } };
    noter('titre', V.titrePropre(p.nom)); noter('fin', p.artiste || ''); for (const l of par.lignes) for (const w of l.mots || []) noter('titre', w.m);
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
