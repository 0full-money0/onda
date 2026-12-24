// volta — l'Étoffe : la chanson est tissée pendant qu'on l'écoute. Le plan est dans docs/ETOFFE.md.
'use strict';
(() => {
  const L = V.lecture, $ = V.$;
  const FILS = 180, SON = 64;   // FILS = croisements de fils par côté ; SON = mesures du son par bande
  const ET = V.etoffe = { actif: false, piece: null };

  // =============================== LA MÉMOIRE ===============================
  let base = null;
  const ouvrirBase = () => (base = base || new Promise((ok, ko) => {
    const r = indexedDB.open('volta', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('etoffes', { keyPath: 'cle' });
    r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; ko(r.error); };
  }));
  const demande = async (mode, f) => {
    const b = await ouvrirBase();
    return new Promise((ok, ko) => { const r = f(b.transaction('etoffes', mode).objectStore('etoffes')); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  };
  ET.toutes = () => demande('readonly', (s) => s.getAll());
  const lire = (cle) => demande('readonly', (s) => s.get(cle));
  const ecrire = (p) => demande('readwrite', (s) => s.put(p));

  // =============================== LA PIÈCE ===============================
  // Les bandes : une par ligne chantée, une par passage sans voix d'au moins 3 s. Sans paroles synchronisées : une toutes les 5 s.
  function bandes(par, ms) {
    const B = [];
    if (par && par.synchro && par.lignes.length) {
      const Ls = par.lignes;
      if (Ls[0].t > 3000) B.push({ t: 0, fin: Ls[0].t, texte: '' });
      Ls.forEach((l) => {
        const fin = l.fin;
        if (l.texte) B.push({ t: l.t, fin, texte: l.texte, mots: l.mots.map((w) => ({ t: w.t, d: w.d, m: w.m })) });
        else if (fin - l.t >= 3000) B.push({ t: l.t, fin, texte: '' });
        else if (B.length) B[B.length - 1].fin = fin;
      });
      const der = B[B.length - 1];
      if (ms && der && ms - der.fin > 3000) B.push({ t: der.fin, fin: ms, texte: '' });
    } else if (ms > 20000) for (let t = 0; t < ms; t += 5000) B.push({ t, fin: Math.min(ms, t + 5000), texte: '' });
    return B.slice(0, 400);
  }
  const neuve = (p, B) => ({ cle: L.cle(p), nom: p.nom, artiste: p.artiste, album: p.album || '', id: p.id || '', fichier: p.fichier || '', source: p.source, ms: p.ms || 0, pochette: p.source === 'systeme' ? '' : p.pochette || '', bandes: B, etat: new Uint8Array(B.length * 4), son: new Uint8Array(B.length * SON), vue: '', quand: Date.now() });
  // etat, par bande : [part tissée, nombre d'écoutes, place du nœud, 0]
  ET.part = (p) => { let s = 0; for (let i = 0; i < p.bandes.length; i++) s += p.etat[i * 4]; return p.bandes.length ? s / 255 / p.bandes.length : 0; };

  // où tombe chaque mot dans sa bande (0 à 1) : la place suit le nombre de lettres
  function placer(b) {
    if (b.x || !b.mots) return;
    const tot = b.mots.reduce((a, w) => a + w.m.length + 1, 0); let n = 0;
    b.x = b.mots.map((w) => { const a = n; n += w.m.length + 1; return [a / tot, n / tot]; });
  }
  // jusqu'où la bande est tissée à l'instant t (0 à 1)
  function avance(b, t) {
    if (t >= b.fin) return 1;
    if (t <= b.t) return 0;
    if (!b.mots || !b.mots.length) return (t - b.t) / (b.fin - b.t);
    placer(b);
    let x = 0;
    for (let k = 0; k < b.mots.length; k++) {
      const w = b.mots[k], [a, z] = b.x[k];
      if (t < w.t) return x;
      const d = Math.max(60, w.d);
      if (t < w.t + d) return a + (z - a) * (t - w.t) / d;
      x = z;
    }
    const der = b.mots[b.mots.length - 1], fv = der.t + der.d;
    return x + (1 - x) * V.borne((t - fv) / Math.max(200, Math.min(900, b.fin - fv)), 0, 1);
  }
  const bandeA = (p, t) => { let lo = 0, hi = p.bandes.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (p.bandes[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

  // =============================== LE TISSAGE (toujours actif, même écran fermé) ===============================
  let sale = false, derI = -1, derT = 0, compte = -1, niveau = 0, basse = 0;
  V.ecouter('son', (s) => { niveau = Math.max(niveau * 0.8, s[0]); basse += (s[1] - basse) * 0.35; });
  function tisser() {
    const p = ET.piece;
    if (!p || !L.joue || !L.piste || L.cle() !== p.cle) return;
    const t = L.position(), i = bandeA(p, t);
    if (i < 0) return;
    const b = p.bandes[i], a = avance(b, t), o = i * 4;
    // la fin de la bande d'avant, quand on y était juste avant (sinon c'est un saut : elle garde son trou)
    if (derI === i - 1 && t - derT < 1500 && t > derT) p.etat[derI * 4] = 255;
    // une bande déjà finie, réécoutée depuis le début : une écoute de plus
    if (compte !== i && a > 0.5) { compte = i; if (p.etat[o] > 250 || !p.etat[o + 1]) p.etat[o + 1] = Math.min(250, p.etat[o + 1] + 1); }
    if (derI !== i && a < 0.5) compte = -1;
    p.etat[o] = Math.max(p.etat[o], Math.round(a * 255));
    if (niveau > 0.002) p.son[i * SON + Math.min(SON - 1, Math.floor(V.borne((t - b.t) / Math.max(1, b.fin - b.t), 0, 0.999) * SON))] = Math.round(V.borne(Math.sqrt(niveau) * 1.6, 0.05, 1) * 255);
    derI = i; derT = t; sale = true;
    if (R.pret) R.etat(i);
  }
  setInterval(() => { if (!ET.actif) tisser(); }, 250);
  const garder = () => { const p = ET.piece; if (!p || !sale) return; sale = false; p.quand = Date.now(); ecrire(p).catch(() => { sale = true; }); };
  setInterval(garder, 8000);
  addEventListener('pagehide', garder);
  V.sur('joue', (j) => {
    const p = ET.piece;
    if (j || !p || derI < 0) { return; }
    const b = p.bandes[derI], t = L.position();
    // une pause au milieu d'une ligne : un nœud (pas à la toute fin du titre)
    if (t > 1500 && b && t < (p.ms || Infinity) - 4000) { p.etat[derI * 4 + 2] = Math.max(1, Math.round(avance(b, t) * 255)); sale = true; if (R.pret) R.etat(derI); }
    garder();
  });
  V.sur('saut', () => { derI = -1; compte = -1; });

  let jeton = 0;
  V.sur('piste', () => { garder(); jeton++; ET.piece = null; derI = -1; compte = -1; if (ET.actif) habiller(); });
  V.sur('paroles', async (par) => {
    const n = jeton, p = L.piste; if (!p) return;
    const B = bandes(par, p.ms); if (!B.length) return;
    let q = null; try { q = await lire(L.cle(p)); } catch {}
    if (n !== jeton) return;
    const nv = neuve(p, B);
    // on reprend le tissu commencé, si les paroles n'ont pas changé
    if (q && q.bandes.length === B.length && q.bandes.every((b, i) => b.texte === B[i].texte)) { nv.etat = q.etat; nv.son = q.son; nv.vue = q.vue; if (!nv.id) { nv.id = q.id; if (p.source === 'systeme') { nv.source = q.source; nv.pochette = q.pochette; nv.fichier = q.fichier; } } }
    else if (q) {   // les paroles ont changé de version : chaque bande reprend celle qui était au même moment, rien n'est perdu
      B.forEach((b, i) => { let k = i; if (q.bandes.length !== B.length) { let e = 4000; k = -1; q.bandes.forEach((o, j) => { const d = Math.abs(o.t - b.t); if (d < e) { e = d; k = j; } }); } if (k < 0) return; nv.etat.set(q.etat.subarray(k * 4, k * 4 + 4), i * 4); if (q.son) nv.son.set(q.son.subarray(k * SON, k * SON + SON), i * SON); });
    }
    ET.piece = nv; vignette();
    if (ET.actif) { R.charger(nv); habiller(); }
  });
  // une petite image de la pochette, gardée avec la pièce pour le mur
  function vignette() {
    const p = ET.piece, img = V.fond.image;
    if (!p || !img || !V.fond.pour || V.fond.pour !== p.cle) return;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), k = Math.max(128 / img.width, 128 / img.height);
    x.drawImage(img, (128 - img.width * k) / 2, (128 - img.height * k) / 2, img.width * k, img.height * k);
    try { p.vue = c.toDataURL('image/jpeg', 0.8); p.teintes = ['accent', 'encre'].map((n) => V.fond.hex(V.fond.couleurs[n])); sale = true; } catch {}
  }
  V.sur('couleurs', () => { V.fond.pour = L.cle(); vignette(); if (ET.actif && R.pret && ET.piece) R.couleurs(); });

  // =============================== LE RENDU ===============================
  const VS = `#version 300 es
  precision highp float;
  in vec2 a; uniform vec2 uTaille, uC, uR, uF; uniform float uD, uT, uB, uMonte; out vec2 v; out float ombre;
  void main() {
    v = a; vec2 p = (a - .5) * uTaille; p.y = -p.y;
    float am = .03 + uB * .12;
    float w1 = p.x * 1.5 + p.y * .7 + uT * 1.1, w2 = p.y * 2.1 - p.x * .6 - uT * .8, w3 = p.x * 3.7 + uT * 2.3;
    float z = am * (sin(w1) + .7 * sin(w2) + .25 * sin(w3));
    vec2 g = am * vec2(1.5 * cos(w1) - .42 * cos(w2) + .92 * cos(w3), .7 * cos(w1) + 1.47 * cos(w2));
    ombre = 1. + dot(g, vec2(-1.7, 1.3));
    vec3 q = vec3(p - uC, z);
    float cy = cos(uR.y), sy = sin(uR.y), cx = cos(uR.x), sx = sin(uR.x);
    q = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z);
    q = vec3(q.x, cx * q.y - sx * q.z, sx * q.y + cx * q.z);
    q.y += uMonte; float zz = q.z - uD;
    gl_Position = vec4(q.x * uF.x, q.y * uF.y, -zz * .98 - .1, -zz);
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec2 v; in float ombre; out vec4 s;
  uniform sampler2D uImg, uEtat; uniform vec2 uFront; uniform vec3 uFond, uAccent; uniform float uOuvre; uniform int uN, uVise;
  const vec3 OR = vec3(.96, .74, .28);
  void main() {
    vec2 c = v * ${FILS}., f = fract(c), id = floor(c); vec2 fw = fwidth(c); float fin = smoothstep(.3, .8, max(fw.x, fw.y));   // de loin, les fils se fondent
    float y = (id.y + .5) / ${FILS}. * float(uN), x = (id.x + .5) / ${FILS}.; int n = min(int(y), uN - 1);
    vec4 e = texelFetch(uEtat, ivec2(n % 256, n / 256), 0);
    // à l'ouverture, la pochette est entière, puis les fils pas encore tissés se défont de bas en haut
    bool tisse = x < e.r - .01 * fract(sin(id.y * 12.9) * 43.7) * step(e.r, .998) || e.r > .997 || v.y + .05 * fract(sin(id.x * 7.7) * 43.7) < uOuvre;
    float chaineP = sqrt(max(0., 1. - pow(2. * f.x - 1., 2.))), trameP = sqrt(max(0., 1. - pow(2. * f.y - 1., 2.)));
    vec3 img = texture(uImg, v).rgb; float lum = clamp(ombre, .55, 1.3); vec3 col; float al = 1.;
    if (!tisse) {
      float fil = mod(id.x, 2.) < 1. ? smoothstep(.15, .6, chaineP) : 0.;      // les fils tendus, un sur deux
      al = mix(fil * .5, .25, fin); col = mix(vec3(dot(img, vec3(.3, .59, .11))), img, .5) * .34 * lum + .02;
    } else {
      float dessus = mod(id.x + id.y, 3.) < 2. ? 1. : 0.;                       // un sergé : la trame passe deux fils sur trois
      vec3 trame = img; float ec = e.g * 255.;
      if (ec > 1.5 && mod(id.y, ec < 3.5 ? 9. : 5.) < .5) trame = mix(trame, OR, .26);   // réécoutée : des fils d'or
      float k = e.b; if (k > 0. && abs(x - k) * ${FILS}. < 1.6 && abs(fract(y) - .5) / float(uN) * ${FILS}. < 1.6) { trame = OR * 1.15; dessus = 1.; }   // une pause : un nœud
      vec3 pres = trame * (dessus > .5 ? .62 + .46 * trameP : .46 + .44 * chaineP);
      col = mix(pres, trame * .95, fin) * lum;
    }
    if (n == uVise) { col = col * 1.25 + uAccent * .1; al = max(al, .5); }      // la phrase sous la souris
    float g = float(n) == uFront.x ? exp(-abs(x - uFront.y) * 26.) : 0.; col += uAccent * g * .8; al = max(al, g * .8);   // la navette
    s = vec4(col * al, al);
  }`;

  const R = { pret: false };
  let gl, U, texs, toile;
  const demarrerGL = () => {
    if (gl) return true;
    toile = $('#etToile');
    gl = toile.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; R.pret = false; if (ET.actif) ET.fermer(); const n = toile.cloneNode(); toile.replaceWith(n); });
    const pg = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { V.erreurs.push('étoffe : ' + gl.getShaderInfoLog(s)); gl = null; return false; }
      gl.attachShader(pg, s);
    }
    gl.linkProgram(pg); gl.useProgram(pg);
    U = new Proxy({}, { get: (o, k) => (o[k] = o[k] || gl.getUniformLocation(pg, k)) });
    const G = 56, pts = [], ix = [];
    for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) pts.push(x / G, y / G);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const a = y * (G + 1) + x; ix.push(a, a + 1, a + G + 1, a + 1, a + G + 2, a + G + 1); }
    R.nb = ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    texs = ['uImg', 'uEtat'].map((nom, i) => { const t = gl.createTexture(); gl.uniform1i(U[nom], i); return t; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    return true;
  };
  const lier = (i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[i]); };
  const reglerTex = (min, mag) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  R.couleurs = () => {
    const c = V.fond.couleurs || { fond: [28, 18, 38], encre: [244, 239, 230], accent: [233, 185, 73], accent2: [127, 184, 216] };
    for (const [u, k] of [['uFond', 'fond'], ['uAccent', 'accent']]) gl.uniform3fv(U[u], c[k].map((v) => v / 255));
    const t = document.createElement('canvas'), x = t.getContext('2d'), a = R.taille[0] / R.taille[1]; t.width = 512; t.height = 512;
    const img = V.fond.pour === (ET.piece && ET.piece.cle) ? V.fond.image : null;
    if (img) {
      // l'image remplit l'étoffe sans être déformée
      const r = img.width / img.height; let w = img.width, h = img.height; if (r > a) w = h * a; else h = w / a;
      x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, 512, 512);
    } else { const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, V.fond.hex(c.accent)); g.addColorStop(1, V.fond.hex(c.accent2)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
    lier(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t); gl.generateMipmap(gl.TEXTURE_2D); reglerTex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  };
  R.charger = (p) => {
    const n = p.bandes.length; R.taille = [4, 4];
    const plein = new Uint8Array(256 * 2 * 4); plein.set(p.etat);
    lier(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, plein); reglerTex(gl.NEAREST, gl.NEAREST);
    gl.uniform2f(U.uTaille, ...R.taille); gl.uniform1i(U.uN, n);
    R.piece = p; R.pret = true; R.couleurs();
  };
  R.etat = (i) => {
    const p = R.piece; if (!gl || !p || p !== ET.piece) return;
    lier(1); gl.texSubImage2D(gl.TEXTURE_2D, 0, i % 256, i >> 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p.etat, i * 4);
    if (i) gl.texSubImage2D(gl.TEXTURE_2D, 0, (i - 1) % 256, (i - 1) >> 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p.etat, (i - 1) * 4);
  };

  // =============================== LA CAMÉRA ===============================
  const FOC = 1.9;   // ouverture de l'objectif
  // l'étoffe se voit toujours en entier, un peu au-dessus du milieu : la phrase chantée a sa place dessous
  const HAUT = 0.6, MILIEU = 0.41, cam = { x: 0, y: 0, d: 6, rx: 0, ry: 0 };
  let souris = [0, 0], temps = 0, raf = 0, avant = 0, derPart = -1, ouverture = 0, vise = -1;
  const rapport = () => innerWidth / innerHeight;
  ET.cadre = () => ({ x: innerWidth / 2, y: innerHeight * MILIEU, t: innerHeight * HAUT });
  function image(now) {
    if (!ET.actif) return;
    raf = requestAnimationFrame(image);
    const h = Math.min(0.05, (now - (avant || now)) / 1000); avant = now;
    if (!R.pret || !gl || R.piece !== ET.piece) return;
    tisser();
    const p = R.piece, t = L.position(), i = Math.max(0, bandeA(p, t)), a = avance(p.bandes[i], t);
    if (document.body.classList.contains('tisse')) ouverture += h;
    cam.d = R.taille[1] * FOC / (2 * HAUT); cam.y = -(0.5 - MILIEU) * 2 * cam.d / FOC;
    temps += h * (L.joue ? 1 : 0.4); if (!L.joue) basse *= 0.94;
    cam.rx += (-0.05 - souris[1] * 0.16 + Math.sin(temps * 0.23) * 0.03 - cam.rx) * h * 3; cam.ry += (souris[0] * 0.3 + Math.sin(temps * 0.31) * 0.09 - cam.ry) * h * 3;
    const W = Math.round(innerWidth), H = Math.round(innerHeight);
    if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uC, 0, 0); gl.uniform1f(U.uMonte, -cam.y); gl.uniform2f(U.uR, cam.rx, cam.ry); gl.uniform1f(U.uD, cam.d); gl.uniform2f(U.uF, FOC / rapport(), FOC);
    const o = V.borne(ouverture / 1.1, 0, 1); gl.uniform1f(U.uOuvre, 1.06 * (1 - o * o * (3 - 2 * o))); gl.uniform1i(U.uVise, vise);
    gl.uniform1f(U.uT, temps); gl.uniform1f(U.uB, V.borne(basse, 0, 0.6) * 0.5); gl.uniform2f(U.uFront, L.joue && o >= 1 ? i : -1, a);
    gl.drawElements(gl.TRIANGLES, R.nb, gl.UNSIGNED_SHORT, 0);
    phrase(p, vise >= 0 ? vise : i, vise >= 0 ? -1 : t);
    const part = Math.floor(ET.part(p) * 100);
    if (part !== derPart) { derPart = part; $('#etPart').textContent = part >= 100 ? 'Étoffe terminée' : `${part} % tissé`; $('#etFil').style.transform = `scaleX(${part / 100})`; }
  }
  // une seule phrase à l'écran : celle qu'on tisse, ou celle que la souris montre dans le tissu
  let dite = null, mots = [], allumes = -2;
  function phrase(p, i, t) {
    const b = p.bandes[i], z = $('#etPhrase'), cle = p.cle + i + (t < 0 ? 'v' : '');
    if (cle !== dite) {
      dite = cle; allumes = -2; const v = z.firstElementChild; [...z.children].forEach((e) => { if (e !== v) e.remove(); });
      if (v) v.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-26px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => v.remove();
      mots = []; if (!b || !b.texte) return;
      const d = V.el('p', t < 0 ? 'vise' : ''); (b.mots || []).forEach((w, k) => { const e = V.el('span', '', w.m); mots.push(e); d.append(e, k < b.mots.length - 1 ? ' ' : ''); }); z.append(d);
      const e = Math.min(1, z.clientWidth / Math.max(1, d.scrollWidth)); if (e < 1) d.style.fontSize = `${Math.max(24, 46 * e)}px`;
      d.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    if (!b || !b.mots || t < 0) return; let n = 0; while (n < b.mots.length && b.mots[n].t <= t) n++;
    if (n !== allumes) { allumes = n; mots.forEach((e, k) => { e.classList.toggle('dit', k < n); e.classList.toggle('vif', k === n - 1); }); }
  }
  // le mot sous la souris : le rayon de la caméra, jusqu'au plan du tissu
  function viser(px, py) {
    const nx = (px / innerWidth * 2 - 1) * rapport() / FOC, ny = (1 - py / innerHeight * 2) / FOC;
    const inv = ([x, y, z]) => { const cx = Math.cos(cam.rx), sx = Math.sin(cam.rx), cy = Math.cos(cam.ry), sy = Math.sin(cam.ry); const y1 = cx * y + sx * z, z1 = -sx * y + cx * z; return [cy * x - sy * z1, y1, sy * x + cy * z1]; };
    const o = inv([0, cam.y, cam.d]), d = inv([nx, ny, -1]), k = -o[2] / d[2], X = (o[0] + d[0] * k) / R.taille[0] + 0.5, Y = 0.5 - (o[1] + d[1] * k) / R.taille[1];
    if (X < 0 || Y < 0 || X >= 1 || Y >= 1) return null;
    const i = Math.min(R.piece.bandes.length - 1, Math.floor(Y * R.piece.bandes.length)), b = R.piece.bandes[i]; if (!b) return null;
    let m = null; if (b.mots && b.mots.length) { placer(b); let q = b.x.findIndex(([, z]) => X <= z); if (q < 0) q = b.x.length - 1; m = b.mots[q]; }
    return { i, b, t: m ? m.t : b.t + (b.fin - b.t) * X, mot: m && m.m };
  }
  ET.viser = viser;

  // =============================== L'ÉCRAN ===============================
  function habiller() {
    const p = L.piste, e = ET.piece;
    $('#etTitre').textContent = p ? V.titrePropre(p.nom) : '';
    $('#etArtiste').textContent = p ? p.artiste || '' : '';
    derPart = -1; if (!e) $('#etPart').textContent = p ? 'Le métier se prépare…' : '';
    toile.style.opacity = e ? 1 : 0;
  }
  let passage = 0;
  ET.ouvrir = () => {
    if (ET.actif) return;
    if (!L.piste) { V.dire('Lance un titre : son étoffe se tisse pendant que tu l\'écoutes.'); return; }
    if (!demarrerGL()) { V.dire('L\'Étoffe a besoin de WebGL 2, que cette carte graphique ne propose pas.'); return; }
    if (V.edit.actif) V.edit.arreter(true);
    V.feuille.fermer(); ET.actif = true; vise = -1; ouverture = 0; dite = null; $('#etPhrase').textContent = ''; V.fond.pause = true;
    document.body.classList.add('etoffe'); $('#etoffe').setAttribute('aria-hidden', 'false'); $('#etoffe').inert = false;
    // la pochette vient au centre, puis devient le tissu
    V.ecoute.cadrer(); clearTimeout(passage); passage = setTimeout(() => { document.body.classList.add('tisse'); V.ecoute.cadrer(); }, 420);
    if (ET.piece) R.charger(ET.piece);
    habiller(); avant = 0; raf = requestAnimationFrame(image);
  };
  ET.fermer = () => {
    if (!ET.actif) return;
    ET.actif = false; cancelAnimationFrame(raf); V.fond.pause = false; garder();
    clearTimeout(passage); document.body.classList.remove('etoffe', 'tisse'); $('#etoffe').setAttribute('aria-hidden', 'true'); $('#etoffe').inert = true; V.monde.dormir(false); V.ecoute.cadrer();
  };
  ET.basculer = () => (ET.actif ? ET.fermer() : ET.ouvrir());
  ET.garder = garder;
  let oubli = 0; const ecran = $('#etoffe');
  ecran.addEventListener('pointermove', (e) => {
    souris = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1];
    const v = R.pret && e.target === toile ? viser(e.clientX, e.clientY) : null; toile.style.cursor = v ? 'pointer' : ''; vise = v ? v.i : -1; clearTimeout(oubli); oubli = setTimeout(() => { vise = -1; }, 2600);
  }, { passive: true });
  ecran.addEventListener('click', (e) => { if (e.target !== toile || !R.pret) return; const v = viser(e.clientX, e.clientY); if (v) { vise = -1; L.aller(v.t); } });
  // clic droit sur un mot : on tire son fil sur le mur
  ecran.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!R.pret) return; const v = viser(e.clientX, e.clientY); if (v && v.mot) V.mur.fil(v.mot.replace(/[^\p{L}\p{N}'’-]/gu, '')); });
  $('#etFermer').onclick = ET.fermer;
  $('#etDrap').onclick = () => { ET.fermer(); V.aller('mur'); V.mur.aller('etoffes'); };
})();
