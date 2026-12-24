// volta — le monde : une seule scène en 3D. Le mur de pochettes en tissu, la pochette du titre en cours, le fil d'or, la lumière.
// Rien ici ne sait ce qu'est une chanson : mur.js donne les tuiles, ecoute.js dit où va la pochette.
'use strict';
(() => {
  const M = V.monde = { pret: false, mode: 'mur' };
  const toile = V.$('#monde');
  const FOC = 1.9, D = 5.2, RAYON = 6.4;           // objectif, distance du mur, rayon de l'arc
  const CW = 256, CH = 320, COLS = 16, RANGS = 8;  // une case de la grande texture : la pochette, puis son nom
  const LARG = 1.12, HAUT = LARG * CH / CW;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const mix = (a, b, k) => a + (b - a) * k;

  const TETE = `#version 300 es
  precision highp float;
  uniform float uAsp, uT; uniform vec2 uCam;
  const float F = ${FOC}, D = ${D}, R = ${RAYON};
  vec4 projeter(vec3 p) { vec3 q = p - vec3(uCam, 0.); return vec4((q.x + uCam.x * -q.z / D) * F / uAsp, (q.y + uCam.y * -q.z / D) * F, -q.z * .98 - .1, -q.z); }
  vec3 arc(float u, float y, float av) { float t = u / R, r = R - av; return vec3(r * sin(t), y, R - D - r * cos(t)); }`;
  const VMUR = TETE + `
  in vec2 a; in vec4 iPos, iFx; in vec2 iCase; uniform float uVit, uMur; uniform vec2 uSouris;
  out vec2 v, vCase; out float vOmbre, vAl, vLum;
  void main() {
    float pend = a.y * a.y, am = .03 * (.3 + pend) * (1. + iFx.y * 1.4);
    float w = a.x * 5. + a.y * 3. + iFx.z * 6.3 + uT * (1.1 + iFx.z * .5), w2 = a.x * 3. - a.y * 6. - uT * 1.4 + iFx.z * 11.;
    vec2 p = (a - .5) * vec2(${LARG}, ${-HAUT}) * iPos.w;
    float z = am * (sin(w) + .6 * sin(w2)) + abs(uVit) * pend * .12;
    vec3 q = arc(iPos.x + p.x - uVit * pend * .34, iPos.y + p.y, iPos.z + z);
    gl_Position = projeter(q);
    vOmbre = 1. + am * (cos(w) * 5. * .8 - cos(w2) * 4.) * 1.5 - uVit * pend * .35 * (a.x - .5);
    vec2 e = gl_Position.xy / gl_Position.w - uSouris; e.x *= uAsp;
    vLum = .5 + .62 * exp(-dot(e, e) * 2.1) + iFx.y * .22;          // la lumière suit la souris
    v = a; vCase = iCase; vAl = iFx.x * uMur * smoothstep(.55, 1.3, -q.z); vLum *= iFx.w;
  }`;
  const FMUR = `#version 300 es
  precision highp float;
  in vec2 v, vCase; in float vOmbre, vAl, vLum; uniform sampler2D uAtlas; uniform vec2 uLect; out vec4 s;
  void main() {
    vec2 px = clamp(v * vec2(${CW}., ${CH}.), vec2(.75), vec2(${CW}. - .75, ${CH}. - .75));
    vec4 c = texture(uAtlas, (vCase * vec2(${CW}., ${CH}.) + px) / vec2(${COLS * CW}., ${RANGS * CH}.));
    float bas = step(${CW}., px.y);
    vec3 col = c.rgb * mix(clamp(vOmbre, .55, 1.4) * vLum, .35 + vLum * .75, bas);
    s = vec4(col, c.a) * vAl * mix(1., smoothstep(.055, .19, gl_FragCoord.y / uLect.y), uLect.x);   // le mur s'éteint derrière le lecteur
  }`;
  const VHERO = TETE + `
  in vec2 a; uniform vec4 uP; uniform vec4 uQ; uniform float uAmp, uBas; out vec2 v; out float vOmbre, vBrill;
  void main() {
    v = a; vec2 p = (a - .5) * vec2(1., -1.) * uP.w; float pend = .25 + a.y;
    float am = uAmp * pend * uP.w, w1 = a.x * 5.2 + a.y * 2.1 + uT * 1.15, w2 = a.y * 6.4 - a.x * 2.2 - uT * .95, w3 = a.x * 11. + uT * 2.4;
    float z = am * (sin(w1) + .65 * sin(w2) + uBas * .5 * sin(w3));
    vec2 g = am / uP.w * vec2(5.2 * cos(w1) - 1.43 * cos(w2) + uBas * 5.5 * cos(w3), 2.1 * cos(w1) + 4.2 * cos(w2));
    vOmbre = 1. - g.x * 1.5 - g.y * .7 + uQ.y * .22; vBrill = pow(clamp(.5 - g.x * 2.6 + g.y * 1.2, 0., 1.), 5.);
    vec3 q = vec3(p, z); float cy = cos(uQ.y), sy = sin(uQ.y), cx = cos(uQ.x), sx = sin(uQ.x);
    q = vec3(q.x, cx * q.y - sx * q.z, sx * q.y + cx * q.z); q = vec3(cy * q.x + sy * q.z, q.y, cy * q.z - sy * q.x);
    gl_Position = projeter(q + uP.xyz);
  }`;
  const FHERO = `#version 300 es
  precision highp float;
  in vec2 v; in float vOmbre, vBrill; uniform sampler2D uImg; uniform vec4 uQ; uniform vec3 uTeinte; out vec4 s;
  void main() {
    if (uQ.w > .5) { vec2 e = abs(v - .5) * 2.; float o = smoothstep(1., .35, e.x) * smoothstep(1., .35, e.y); s = vec4(0., 0., 0., o * .6 * uQ.z); return; }
    vec3 c = texture(uImg, v).rgb * clamp(vOmbre, .55, 1.16) + uTeinte * vBrill * .05;
    s = vec4(c, 1.) * uQ.z;
  }`;
  const VFOND = `#version 300 es
  in vec2 a; out vec2 v; void main() { v = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`;
  const FFOND = `#version 300 es
  precision highp float;
  in vec2 v; uniform vec3 uBase, uA, uB; uniform float uT, uAsp, uOpaque, uPouls; uniform vec2 uSouris; out vec4 s;
  void main() {
    vec2 p = (v * 2. - 1.) * vec2(uAsp, 1.);
    vec2 c1 = vec2(uAsp * .55 + .25 * sin(uT * .13), .25 + .3 * cos(uT * .17)), c2 = vec2(-uAsp * .6 + .3 * cos(uT * .11), -.65 + .2 * sin(uT * .19));
    float l1 = exp(-dot(p - c1, p - c1) * .62), l2 = exp(-dot(p - c2, p - c2) * .75);
    vec2 m = p - uSouris * vec2(uAsp, 1.); float l3 = exp(-dot(m, m) * 1.6);
    vec3 c = uBase + uA * l1 * (.30 + uPouls * .16) + uB * l2 * .20 + uA * l3 * .05;
    c *= 1. - .35 * smoothstep(.7, 2.1, length(p));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;     // un grain fin : pas de bandes dans les dégradés
    s = vec4(c, 1.) * uOpaque;
  }`;
  const VFIL = `#version 300 es
  in vec3 a; out vec2 v; void main() { v = vec2(a.z, 0.); gl_Position = vec4(a.xy, 0., 1.); }`;
  const FFIL = `#version 300 es
  precision highp float; in vec2 v; out vec4 s;
  void main() { float e = 1. - abs(v.x); float al = smoothstep(0., .45, e); s = vec4(mix(vec3(.62, .42, .1), vec3(1., .83, .45), e) * al, al); }`;

  // ---------- la mise en route ----------
  let gl, pMur, pHero, pFond, pFil, grilleMur, grilleHero, tFond, bufInst, bufFil, vaoFil, atlas, donnees;
  function programme(vs, fs, noms) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('monde : ' + gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    noms.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    const U = {}; return { p, u: (n) => (n in U ? U[n] : (U[n] = gl.getUniformLocation(p, n))) };
  }
  function grille(n, m, inst) {
    const pts = [], ix = [];
    for (let y = 0; y <= m; y++) for (let x = 0; x <= n; x++) pts.push(x / n, y / m);
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    if (inst) {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(([l, k, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); });
    }
    gl.bindVertexArray(null); return { vao, n: ix.length };
  }
  function demarrer() {
    gl = toile.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('monde : pas de WebGL 2');
    pFond = programme(VFOND, FFOND, ['a']); pMur = programme(VMUR, FMUR, ['a', 'iPos', 'iFx', 'iCase']); pHero = programme(VHERO, FHERO, ['a']); pFil = programme(VFIL, FFIL, ['a']);
    bufInst = gl.createBuffer(); donnees = new Float32Array(COLS * RANGS * 10); gl.bindBuffer(gl.ARRAY_BUFFER, bufInst); gl.bufferData(gl.ARRAY_BUFFER, donnees.byteLength, gl.DYNAMIC_DRAW);
    tFond = grille(1, 1); grilleMur = grille(8, 10, bufInst); grilleHero = grille(36, 36);
    vaoFil = gl.createVertexArray(); gl.bindVertexArray(vaoFil); bufFil = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufFil); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, COLS * CW, RANGS * CH); lineaire();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    heros.forEach((h) => { h.tex = null; }); cases.forEach((c) => { c.id = null; }); tuiles.forEach((t) => { t.case = -1; });
    M.pret = true;
  }
  const lineaire = (min) => { for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, min || gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); };

  // ---------- les tuiles ----------
  // liste : [{ id, nom, sous, peindre(x, T) -> promesse de vrai si l'image est prête, signe }]
  let liste = [], places = new Map(), rangs = 3, ech = 1, pas = 1, defil = 0, vit = 0, largeurMur = 0, tenues = null, survol = null, arrive = 0;
  const tuiles = new Map(), cases = Array.from({ length: COLS * RANGS }, (_, i) => ({ i, id: null, vu: 0 }));
  const rapport = () => innerWidth / innerHeight;
  const bordU = () => { const x = rapport() / FOC * D; return Math.min(RAYON * 1.25, x * 0.97); };
  const PASY = 1.5;
  M.poser = (l, { garder = false } = {}) => {
    liste = l; rangs = l.length <= 5 ? 1 : l.length <= 14 ? 2 : 3; ech = rangs === 1 ? 1.8 : rangs === 2 ? 1.2 : 0.85; pas = 1.31 * ech;
    places = new Map(); l.forEach((it, i) => places.set(it.id, i));
    largeurMur = Math.ceil(l.length / rangs) * pas;
    if (!garder) { defil = debut(); vit = 0; } else defil = V.borne(defil, ...bornes());
    arrive = performance.now(); survol = null;
  };
  const debut = () => (largeurMur < bordU() * 1.9 ? largeurMur / 2 - pas / 2 : bordU() * 0.74 - pas * 0.35);
  const bornes = () => { const d = debut(); return largeurMur < bordU() * 1.9 ? [d, d] : [d, Math.max(d, largeurMur - bordU() * 0.74)]; };
  const lieu = (i) => [Math.floor(i / rangs) * pas, ((rangs - 1) / 2 - (i % rangs)) * PASY * ech + (rangs === 3 ? 0.07 : -0.1)];
  M.avancer = (d) => { vit = V.borne(vit + d, -26, 26); };
  M.part = () => { const [a, b] = bornes(); return b > a ? V.borne((defil - a) / (b - a), 0, 1) : null; };
  M.allerPart = (k) => { const [a, b] = bornes(); cible = mix(a, b, k); };
  M.montrer = (id) => { const i = places.get(id); if (i != null) cible = V.borne(lieu(i)[0], ...bornes()); };
  M.milieu = () => V.borne(Math.round(defil / pas) * rangs, 0, Math.max(0, liste.length - 1));   // la tuile au milieu de l'écran
  let cible = null;
  M.tenir = (ids) => { tenues = ids && ids.length ? new Set(ids) : null; fil = ids && ids.length > 1 ? { ids, depuis: performance.now() } : null; };
  M.repeindre = (id) => { const t = tuiles.get(id); if (t && t.case >= 0) { cases[t.case].id = null; t.case = -1; t.peinte = false; } };
  M.survoler = (id) => { survol = id; };
  M.voisin = (id, dx, dy) => {
    const i = places.get(id); if (i == null) { let m = null, d = 1e9; for (const [k, t] of tuiles) { const e = Math.abs(t.u - defil) + Math.abs(t.y); if (places.has(k) && e < d) { d = e; m = k; } } return m; }
    const c = Math.floor(i / rangs) + dx, r = V.borne((i % rangs) + dy, 0, rangs - 1), j = Math.min(liste.length - 1, c * rangs + r); return c < 0 ? id : liste[j].id;
  };

  const ressort = (o, k, c, f, h) => { const vk = 'v' + k; o[vk] = (o[vk] || 0) + ((c - o[k]) * f - (o[vk] || 0) * 2 * Math.sqrt(f)) * h; o[k] += o[vk] * h; };
  function bougerTuiles(now, h) {
    const L = bordU() + pas, c0 = Math.max(0, Math.floor((defil - L) / pas)), c1 = Math.ceil((defil + L) / pas);
    for (let i = c0 * rangs; i < Math.min(liste.length, (c1 + 1) * rangs); i++) {
      const it = liste[i]; let t = tuiles.get(it.id);
      if (!t) {
        const [u, y] = lieu(i), col = Math.floor(i / rangs) - c0, neuf = now - arrive < 400;
        t = { id: it.id, u, y: y - (neuf ? 0.9 : 0), z: neuf ? -2.6 : -0.6, s: ech * (neuf ? 0.8 : 1), a: 0, h: 0, l: 1, case: -1, graine: Math.random(), depuis: now + (neuf ? col * 55 + (i % rangs) * 70 : 0) };
        tuiles.set(it.id, t);
      }
      t.item = it;
    }
    for (const [id, t] of tuiles) {
      const i = places.get(id), la = i != null;
      if (la) t.item = liste[i];
      if (now < t.depuis && la) continue;
      const [u, y] = la ? lieu(i) : [t.u, t.y - 0.02], tenue = la && tenues && tenues.has(id), pale = tenues && !tenue;
      ressort(t, 'u', u, 46, h); ressort(t, 'y', y, 46, h); ressort(t, 's', la ? ech * (tenue ? 1.05 : 1) : ech * 0.7, 46, h);
      ressort(t, 'z', la ? (survol === id ? 0.42 : tenue ? 0.24 : 0) : -2.4, 60, h);
      t.h += ((survol === id ? 1 : 0) - t.h) * Math.min(1, h * 9); t.l += ((pale ? 0.26 : 1) - t.l) * Math.min(1, h * 7);
      t.a += ((la && t.case >= 0 && t.peinte ? 1 : 0) - t.a) * Math.min(1, h * (la ? 6 : 9));
      const loin = Math.abs(t.u - defil) > L + pas;
      if ((!la && t.a < 0.02) || loin) { if (t.case >= 0) cases[t.case].vu = 0; tuiles.delete(id); }
    }
  }

  // ---------- la grande texture ----------
  const brouillon = document.createElement('canvas'); brouillon.width = CW; brouillon.height = CH;
  const bx = brouillon.getContext('2d', { willReadFrequently: true });
  const lumieres = new Map();
  let enCours = 0;
  const couper = (x, s, l) => { if (x.measureText(s).width <= l) return s; let n = s.length; while (n > 1 && x.measureText(s.slice(0, n) + '…').width > l) n--; return s.slice(0, n).trimEnd() + '…'; };
  async function peindre(t) {
    // la case la plus anciennement vue, qui ne sert plus
    let c = null; for (const k of cases) { const tu = k.id && tuiles.get(k.id); if (tu && tu.case === k.i) continue; if (!c || k.vu < c.vu) c = k; }
    if (!c) return;
    c.id = t.id; c.vu = performance.now(); t.case = c.i; t.peinte = false; enCours++;
    const it = t.item, T = document.createElement('canvas'); T.width = T.height = CW; const x = T.getContext('2d');
    try { await it.peindre(x, CW); } catch {}
    enCours--;
    if (tuiles.get(t.id) !== t || t.case !== c.i || !gl) { if (c.id === t.id) c.id = null; return; }
    bx.clearRect(0, 0, CW, CH); bx.save(); bx.beginPath(); bx.roundRect(1, 1, CW - 2, CW - 2, 5); bx.clip(); bx.drawImage(T, 0, 0); bx.restore();
    bx.textBaseline = 'alphabetic'; bx.fillStyle = '#fff'; bx.font = '600 21px Bahnschrift, "Segoe UI", sans-serif'; bx.fillText(couper(bx, it.nom, CW - 6), 3, CW + 27);
    bx.fillStyle = 'rgb(255 255 255 / .68)'; bx.font = '400 17px Bahnschrift, "Segoe UI", sans-serif'; bx.fillText(couper(bx, it.sous || '', CW - 6), 3, CW + 50);
    if (!lumieres.has(t.id)) lumieres.set(t.id, moyenne(T));
    gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texSubImage2D(gl.TEXTURE_2D, 0, (c.i % COLS) * CW, Math.floor(c.i / COLS) * CH, gl.RGBA, gl.UNSIGNED_BYTE, brouillon);
    t.peinte = true;
  }
  // la couleur de lumière d'une pochette : sa moyenne, tirée vers le vif
  const px = document.createElement('canvas'); px.width = px.height = 6; const pxx = px.getContext('2d', { willReadFrequently: true });
  function moyenne(img) {
    pxx.clearRect(0, 0, 6, 6); pxx.drawImage(img, 0, 0, 6, 6); const d = pxx.getImageData(0, 0, 6, 6).data; let r = 0, g = 0, b = 0, n = 0.001;
    for (let i = 0; i < d.length; i += 4) { const M_ = Math.max(d[i], d[i + 1], d[i + 2]), m = Math.min(d[i], d[i + 1], d[i + 2]), p = (0.05 + (M_ - m) / 255) * d[i + 3] / 255; r += d[i] * p; g += d[i + 1] * p; b += d[i + 2] * p; n += p; }
    return [r / n / 255, g / n / 255, b / n / 255];
  }

  // ---------- la pochette du titre en cours ----------
  const heros = [];      // la dernière est l'actuelle ; les autres s'en vont
  let cadre = null, bas = 0, pouls = 0, depart = null;
  M.basse = (x) => { bas += (x - bas) * 0.4; };
  M.cadrer = (r) => { cadre = r; };        // { x, y, t (taille), ry, rx, amp } en pixels d'écran
  const versMonde = (r) => { const h = 2 * D / FOC / innerHeight; return { x: (r.x - innerWidth / 2) * h, y: -(r.y - innerHeight / 2) * h, z: -D + (r.z || 0), s: r.t * h, ry: r.ry || 0, rx: r.rx || 0, amp: r.amp ?? 0.03, cache: r.cache }; };
  // la tuile cliquée se décroche : la pochette partira de là
  M.decrocher = (id) => {
    const t = tuiles.get(id); if (!t) { depart = null; return; }
    const th = (t.u - defil) / RAYON, r = RAYON - t.z, s = LARG * t.s;
    depart = { x: r * Math.sin(th), y: t.y + HAUT * t.s / 2 - s / 2, z: RAYON - D - r * Math.cos(th), s, ry: -th, rx: 0, amp: 0.03, quand: performance.now() };
    t.a = 0; t.depuis = performance.now() + 500;
  };
  M.pochette = (img, sens = 1) => {
    heros.forEach((h) => { h.sort = h.sort || sens; });
    if (!img) return;
    const c = cadre ? versMonde(cadre) : { x: 2, y: 0, z: -D, s: 2, ry: 0, rx: 0, amp: 0.03 };
    const d = depart && performance.now() - depart.quand < 15000 ? depart : { ...c, x: c.x + 1.6 * sens, z: c.z - 2.4, ry: c.ry - 0.9 * sens };
    heros.push({ ...d, a: depart ? 1 : 0, img, tex: null }); depart = null;
    while (heros.length > 3) { const h = heros.shift(); if (h.tex) gl.deleteTexture(h.tex); }
  };
  M.changerImage = (img) => { const h = heros[heros.length - 1]; if (h && !h.sort) { h.img = img; if (h.tex) { gl.deleteTexture(h.tex); h.tex = null; } } };
  M.surPochette = (x, y) => cadre && heros.some((h) => !h.sort) && Math.abs(x - cadre.x) < cadre.t / 2 && Math.abs(y - cadre.y) < cadre.t / 2;
  function texturer(h) {
    const c = document.createElement('canvas'), n = 640; c.width = c.height = n; const x = c.getContext('2d'), i = h.img, k = Math.max(n / i.width, n / i.height);
    x.imageSmoothingQuality = 'high'; x.drawImage(i, (n - i.width * k) / 2, (n - i.height * k) / 2, i.width * k, i.height * k);
    h.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, h.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); lineaire(gl.LINEAR_MIPMAP_LINEAR);
  }

  // ---------- la souris ----------
  let souris = [0, 0], doux = [0, 0];
  M.souris = (x, y) => { souris = [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2]; };
  const cam = [0, 0];
  const ecran = (X, Y, Z) => { const q = X - cam[0], r = Y - cam[1]; return [(q + cam[0] * -Z / D) * FOC / rapport() / -Z, (r + cam[1] * -Z / D) * FOC / -Z]; };
  const surArc = (u, y, av) => { const th = u / RAYON, r = RAYON - av; return ecran(r * Math.sin(th), y, RAYON - D - r * Math.cos(th)); };
  M.viser = (x, y) => {
    if (M.mode !== 'mur') return null;
    const nx = x / innerWidth * 2 - 1, ny = 1 - y / innerHeight * 2; let m = null, mz = -9;
    for (const [id, t] of tuiles) {
      if (!places.has(id) || t.a < 0.3) continue;
      const w = LARG * t.s / 2, hh = HAUT * t.s / 2, a = surArc(t.u - defil - w, t.y, t.z), b = surArc(t.u - defil + w, t.y, t.z), c = surArc(t.u - defil, t.y + hh, t.z), d = surArc(t.u - defil, t.y - hh, t.z);
      if (nx > a[0] && nx < b[0] && ny < c[1] && ny > d[1] && t.z > mz) { m = id; mz = t.z; }
    }
    return m;
  };

  // ---------- le fil ----------
  let fil = null, tampon = null;
  function dessinerFil(now) {
    if (!fil || M.mode !== 'mur') return;
    // d'un nœud à l'autre, un fil qui pend ; les chansons hors de l'écran gardent leur place sur l'arc
    const P = fil.ids.map((id) => { const i = places.get(id); if (i == null) return null; const t = tuiles.get(id), [u, y] = t ? [t.u, t.y] : lieu(i); return [u - defil, y + 0.14 * ech, (t ? t.z : 0) + 0.09]; }).filter(Boolean);
    if (P.length < 2) return;
    const N = 22, pts = [], total = (P.length - 1) * N, vus = Math.floor(total * Math.min(1, (now - fil.depuis) / Math.min(2200, 500 + P.length * 170)));
    for (let k = 0; k < P.length - 1; k++) for (let j = 0; j <= N; j++) {
      if (k * N + j > vus) break;
      const e = j / N, a = P[k], b = P[k + 1], u = mix(a[0], b[0], e), long = Math.abs(a[0] - b[0]);
      if (Math.abs(u) > RAYON * 1.3) { pts.push(null); continue; }
      pts.push(surArc(u, mix(a[1], b[1], e) - Math.sin(e * Math.PI) * (0.1 + Math.min(0.5, long * 0.09)) + Math.sin(e * 9 + now * 0.0016) * 0.012 * calme, mix(a[2], b[2], e) + 0.1));
    }
    const out = [], ep = 2.6 / innerHeight, asp = rapport();
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k]; if (!a || !b) continue;
      let dx = (b[0] - a[0]) * asp, dy = b[1] - a[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; const ox = -dy * ep / asp * 1.6, oy = dx * ep * 1.6, ex = dx * ep / asp * 0.5, ey = dy * ep * 0.5;
      const q = [a[0] - ex, a[1] - ey, b[0] + ex, b[1] + ey];
      out.push(q[0] + ox, q[1] + oy, 1, q[0] - ox, q[1] - oy, -1, q[2] + ox, q[3] + oy, 1, q[2] + ox, q[3] + oy, 1, q[0] - ox, q[1] - oy, -1, q[2] - ox, q[3] - oy, -1);
    }
    if (!out.length) return;
    tampon = new Float32Array(out); gl.useProgram(pFil.p); gl.bindVertexArray(vaoFil); gl.bindBuffer(gl.ARRAY_BUFFER, bufFil); gl.bufferData(gl.ARRAY_BUFFER, tampon, gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, out.length / 3);
  }

  // ---------- la lumière ----------
  const lum = { base: [0.055, 0.04, 0.075], a: [0.5, 0.3, 0.55], b: [0.2, 0.3, 0.5] }, but = { base: lum.base.slice(), a: lum.a.slice(), b: lum.b.slice() };
  let ambiance = null, ouvert = 1, opaque = 1;
  M.couleurs = (c) => { ambiance = c; };
  M.clip = false;
  function eclairer(h) {
    const c = ambiance, t = survol && lumieres.get(survol);
    if (M.mode === 'mur' || !c) {
      const a = t || (c ? c.accent.map((x) => x / 255 * 0.8) : [0.5, 0.3, 0.55]);
      but.a = a; but.base = a.map((x, i) => [0.05, 0.038, 0.068][i] * 0.8 + x * 0.035); but.b = c ? c.accent2.map((x) => x / 255 * 0.8) : [0.2, 0.3, 0.5];
    } else { but.a = c.accent.map((x) => x / 255); but.b = c.accent2.map((x) => x / 255); but.base = c.fond.map((x) => x / 255 * 0.85); }
    const k = Math.min(1, h * 2.2); for (const n of ['base', 'a', 'b']) for (let i = 0; i < 3; i++) lum[n][i] += (but[n][i] - lum[n][i]) * k;
  }

  // ---------- la boucle ----------
  let avant = 0, temps = 0, arret = false, vus = 0;
  M.dormir = (oui) => { if (arret === oui) return; arret = oui; if (!oui) { avant = 0; requestAnimationFrame(image); } };
  M.images = () => vus;
  function image(now) {
    if (arret || !gl) return;
    requestAnimationFrame(image);
    const h = Math.min(0.04, (now - (avant || now)) / 1000); avant = now; vus++; temps += h * calme;
    // le défilement : l'élan, puis les bords
    const [b0, b1] = bornes();
    if (cible != null) { const e = cible - defil; vit = e * 5; if (Math.abs(e) < 0.01) { cible = null; vit = 0; } }
    if (tire) vit = tire.v; else { defil += vit * h; vit *= Math.exp(-h * 3.4); }
    if (defil < b0) { defil += (b0 - defil) * Math.min(1, h * 9); vit *= 0.8; } if (defil > b1) { defil += (b1 - defil) * Math.min(1, h * 9); vit *= 0.8; }
    if (tire) tire.v *= 0.85;
    doux[0] += (souris[0] - doux[0]) * Math.min(1, h * 5); doux[1] += (souris[1] - doux[1]) * Math.min(1, h * 5);
    cam[0] = doux[0] * 0.42 * calme; cam[1] = doux[1] * 0.2 * calme;
    ouvert += ((M.mode === 'mur' ? 1 : 0) - ouvert) * Math.min(1, h * 5); if (ouvert < 0.004) ouvert = 0;
    opaque += ((M.clip && M.mode !== 'mur' ? 0.66 : 1) - opaque) * Math.min(1, h * 2); bas *= Math.exp(-h * 1.5); pouls += (bas - pouls) * Math.min(1, h * 10);
    bougerTuiles(now, h); eclairer(h);
    if (enCours < 5 && ouvert > 0.2) { let m = null, d = 1e9; for (const t of tuiles.values()) if (t.case < 0 && places.has(t.id)) { const e = Math.abs(t.u - defil); if (e < d) { d = e; m = t; } } if (m) peindre(m); }

    const e = Math.min(1.25, devicePixelRatio || 1), W = Math.round(innerWidth * e), H = Math.round(innerHeight * e), asp = rapport();
    if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; }
    gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
    gl.useProgram(pFond.p); gl.uniform3fv(pFond.u('uBase'), lum.base); gl.uniform3fv(pFond.u('uA'), lum.a); gl.uniform3fv(pFond.u('uB'), lum.b); gl.uniform1f(pFond.u('uT'), temps); gl.uniform1f(pFond.u('uAsp'), asp); gl.uniform1f(pFond.u('uOpaque'), opaque); gl.uniform1f(pFond.u('uPouls'), pouls); gl.uniform2f(pFond.u('uSouris'), doux[0], doux[1]);
    gl.bindVertexArray(tFond.vao); gl.drawElements(gl.TRIANGLES, tFond.n, gl.UNSIGNED_SHORT, 0); gl.enable(gl.BLEND);

    if (ouvert > 0) {
      let n = 0; const O = [...tuiles.values()].filter((t) => t.case >= 0 && t.a > 0.004).sort((p, q) => p.z - q.z), rec = (1 - ouvert) * -3.2;
      for (const t of O) { if (n >= cases.length) break; donnees.set([t.u - defil, t.y, t.z + rec, t.s, t.a, t.h, t.graine, t.l, t.case % COLS, Math.floor(t.case / COLS)], n * 10); n++; cases[t.case].vu = now; }
      if (n) {
        gl.useProgram(pMur.p); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.uniform1f(pMur.u('uAsp'), asp); gl.uniform1f(pMur.u('uT'), temps); gl.uniform2f(pMur.u('uCam'), cam[0], cam[1]); gl.uniform1f(pMur.u('uVit'), V.borne(vit * 0.12, -1, 1) * calme); gl.uniform1f(pMur.u('uMur'), ouvert * ouvert); gl.uniform2f(pMur.u('uSouris'), doux[0], doux[1]); gl.uniform2f(pMur.u('uLect'), heros.length ? 1 : 0, H);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, donnees, 0, n * 10); gl.bindVertexArray(grilleMur.vao); gl.drawElementsInstanced(gl.TRIANGLES, grilleMur.n, gl.UNSIGNED_SHORT, 0, n);
      }
      dessinerFil(now);
    }
    if (cadre && heros.length) {
      gl.useProgram(pHero.p); gl.bindVertexArray(grilleHero.vao); gl.uniform1f(pHero.u('uAsp'), asp); gl.uniform1f(pHero.u('uT'), temps); gl.uniform2f(pHero.u('uCam'), cam[0], cam[1]); gl.uniform3fv(pHero.u('uTeinte'), lum.a);
      const c = versMonde(cadre);
      for (let k = 0; k < heros.length; k++) {
        const p = heros[k], s = p.sort || 0, f = 26;
        ressort(p, 'x', c.x - s * 2.6, f, h); ressort(p, 'y', c.y + (s ? 0.3 : 0), f, h); ressort(p, 'z', c.z - (s ? 2 : 0), f, h); ressort(p, 's', c.s, f, h); ressort(p, 'ry', c.ry + s * 1.1 + (s ? 0 : doux[0] * 0.13 * calme), f, h); ressort(p, 'rx', c.rx - (s ? 0 : doux[1] * 0.09 * calme), f, h); ressort(p, 'amp', c.amp, f, h);
        p.a += ((s || c.cache ? 0 : 1) - p.a) * Math.min(1, h * (s ? 5 : 7));
        if (s && p.a < 0.02) { if (p.tex) gl.deleteTexture(p.tex); heros.splice(k--, 1); continue; }
        if (!p.tex) texturer(p);
        gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.uniform1f(pHero.u('uAmp'), p.amp * (1 + pouls * 2.2)); gl.uniform1f(pHero.u('uBas'), pouls);
        gl.uniform4f(pHero.u('uP'), p.x + p.s * 0.03, p.y - p.s * 0.09, p.z - 0.25, p.s * 1.3); gl.uniform4f(pHero.u('uQ'), p.rx, p.ry, p.a, 1); gl.drawElements(gl.TRIANGLES, grilleHero.n, gl.UNSIGNED_SHORT, 0);
        gl.uniform4f(pHero.u('uP'), p.x, p.y, p.z, p.s); gl.uniform4f(pHero.u('uQ'), p.rx, p.ry, p.a, 0); gl.drawElements(gl.TRIANGLES, grilleHero.n, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.bindVertexArray(null);
  }

  // ---------- tirer le mur à la main ----------
  let tire = null;
  M.prendre = (x) => { tire = { x, d: defil, v: 0 }; cible = null; };
  M.tirer = (x) => { if (!tire) return; const k = 2 * D / FOC / innerHeight, d = tire.d - (x - tire.x) * k; tire.v = tire.v * 0.6 + (d - defil) * 60 * 0.4; defil = d; };
  M.lacher = () => { if (tire) { vit = V.borne(tire.v, -22, 22); tire = null; } };
  M.defiler = () => { cible = null; };

  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; M.pret = false; });
  toile.addEventListener('webglcontextrestored', () => { try { demarrer(); avant = 0; requestAnimationFrame(image); } catch (e) { V.erreurs.push(String(e.message)); } });
  try { demarrer(); requestAnimationFrame(image); } catch (e) { V.erreurs.push(String(e.message)); document.body.classList.add('sans3d'); }
})();
