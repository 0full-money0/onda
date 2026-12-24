// volta — l'Étoffe : la chanson est tissée pendant qu'on l'écoute. Le plan est dans docs/ETOFFE.md.
'use strict';
(() => {
  const L = V.lecture, $ = V.$;
  const SON = 64;   // mesures du son par bande
  const T = 80;   // l'étoffe : 80 fils dans chaque sens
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
  // Le fil est continu, de 0 à T rangs. Chaque phrase en donne selon ses lettres ; sans voix, l'aiguille attend.
  // (Sans aucune parole synchronisée, c'est le temps qui donne le fil.)
  function longueurs(p) {
    if (p.fil) return p.fil;
    const chante = p.bandes.some((b) => b.texte), l = p.bandes.map((b) => (chante ? (b.texte ? b.texte.length + 6 : 0) : b.fin - b.t)), tot = l.reduce((a, v) => a + v, 0) || 1; let n = 0;
    Object.defineProperty(p, 'fil', { value: l.map((v) => { const a = n; n += v / tot * T; return [a, n]; }), enumerable: false });   // pas gardé sur le PC
    return p.fil;
  }
  const bandeA = (p, t) => { let lo = 0, hi = p.bandes.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (p.bandes[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

  // =============================== LE TISSAGE (toujours actif, même écran fermé) ===============================
  // À l'écran, l'étoffe est cousue jusqu'où en est la chanson : jamais de trou, même ouverte en plein milieu. « ici » et « etat » gardent
  // ce qui a vraiment été écouté.
  let ici = new Uint8Array(0);
  let sale = false, derI = -1, derT = 0, compte = -1, niveau = 0, basse = 0;
  V.ecouter('son', (s) => { niveau = Math.max(niveau * 0.8, s[0]); basse += (s[1] - basse) * 0.35; });
  function tisser() {
    const p = ET.piece;
    if (!p || !L.joue || !L.piste || L.cle() !== p.cle) return;
    const t = L.position(), i = bandeA(p, t);
    if (i < 0) return;
    const b = p.bandes[i], a = avance(b, t), o = i * 4;
    // la fin de la bande d'avant, quand on y était juste avant (sinon c'est un saut : elle garde son trou)
    if (derI === i - 1 && t - derT < 1500 && t > derT) p.etat[derI * 4] = ici[derI * 4] = 255;
    // une bande déjà finie, réécoutée depuis le début : une écoute de plus
    if (compte !== i && a > 0.5) { compte = i; if (p.etat[o] > 250 || !p.etat[o + 1]) p.etat[o + 1] = Math.min(250, p.etat[o + 1] + 1); }
    if (derI !== i && a < 0.5) compte = -1;
    ici[o] = Math.max(ici[o], Math.round(a * 255)); p.etat[o] = Math.max(p.etat[o], ici[o]);
    if (niveau > 0.002) p.son[i * SON + Math.min(SON - 1, Math.floor(V.borne((t - b.t) / Math.max(1, b.fin - b.t), 0, 0.999) * SON))] = Math.round(V.borne(Math.sqrt(niveau) * 1.6, 0.05, 1) * 255);
    derI = i; derT = t; sale = true;
    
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
    if (t > 1500 && b && t < (p.ms || Infinity) - 4000) { p.etat[derI * 4 + 2] = Math.max(1, Math.round(avance(b, t) * 255)); sale = true; }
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
    ET.piece = nv; ici = new Uint8Array(nv.etat.length); vignette();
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
  // De vrais fils en volume : chaque fil est un ruban tourné vers l'œil et éclairé comme un tube.
  // uMode : 0 la trame (les fils cousus), 1 la chaîne (les fils tendus), 2 le fil qui sort du mot, 3 l'aiguille, 4 la barre du haut
  const VS = `#version 300 es
  precision highp float; precision highp int;
  in vec2 a; uniform int uMode; uniform vec2 uC, uR, uF; uniform vec3 uP[4]; uniform float uD, uT, uB, uMonte, uFront, uRay;
  out vec2 v; out float cote, q, ombre, loin; out vec3 lat, pos;
  const float N = ${T}., C = 4. / ${T}., PI = 3.14159265;
  float onde(vec2 p, out float o) {
    float am = .035 + uB * .1, w1 = p.x * 1.3 + p.y * .6 + uT * .8, w2 = p.y * 1.7 - p.x * .5 - uT * .6;
    vec2 g = am * vec2(1.3 * cos(w1) - .35 * cos(w2), .6 * cos(w1) + 1.19 * cos(w2)); o = 1. + dot(g, vec2(-1.5, 1.2));
    return am * (sin(w1) + .7 * sin(w2));
  }
  vec3 tissu(vec2 uv, vec2 d) {
    vec2 p = (uv - .5) * vec2(4., -4.); vec3 k = vec3(p.x - uC.x, p.y + d.x - uC.y, onde(p, ombre) + d.y);
    float cy = cos(uR.y), sy = sin(uR.y), cx = cos(uR.x), sx = sin(uR.x);
    k = vec3(cy * k.x + sy * k.z, k.y, -sy * k.x + cy * k.z); k = vec3(k.x, cx * k.y - sx * k.z, sx * k.y + cx * k.z);
    return vec3(k.x, k.y + uMonte, k.z - uD);
  }
  vec3 point(float t) {
    float id = float(gl_InstanceID);
    if (uMode == 0) {
      v = vec2(t, (id + .5) / N); q = id + (mod(id, 2.) < .5 ? t : 1. - t);
      float age = uFront - q, frais = age >= 0. ? exp(-age * 13.) : 0.;                      // le point qu'on vient de coudre fait encore une boucle, puis se serre
      return tissu(v, vec2(-frais * 1.1, .30 * cos(PI * (t * N - .5 + id)) * (1. + frais * 5.)) * C);
    }
    if (uMode == 1) { v = vec2((id + .5) / N, t); return tissu(v, vec2(0., -.30 * cos(PI * (t * N - .5 + id)) * smoothstep(1., -1., t * N - uFront)) * C); }
    if (uMode == 4) { v = vec2(t * 1.06 - .03, -.008); return tissu(v, vec2(0.)); }
    float u = 1. - t; if (uMode == 3) return mix(uP[0], uP[1], t);
    return u * u * u * uP[0] + 3. * u * u * t * uP[1] + 3. * u * t * t * uP[2] + t * t * t * uP[3];
  }
  void main() {
    float e = uMode < 2 ? .002 : .01; vec3 A = point(a.x - e), B = point(a.x + e); pos = (A + B) * .5; cote = a.y; loin = a.x;
    lat = normalize(cross(B - A, pos)); float ray = C * (uMode == 1 ? .47 : .52);
    if (uMode == 2) ray = uRay; if (uMode == 4) ray = .028; if (uMode == 3) ray = uRay * pow(max(0., 1. - a.x), .55) * smoothstep(-.06, .1, a.x);
    vec3 w = pos + lat * a.y * ray; gl_Position = vec4(w.x * uF.x, w.y * uF.y, -w.z * .98 - .1, -w.z);
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec2 v; in float cote, q, ombre, loin; in vec3 lat, pos; out vec4 s;
  uniform int uMode; uniform sampler2D uImg; uniform vec2 uBat; uniform vec3 uEncre, uAccent, uTeinte; uniform vec2 uVise; uniform float uFront, uLimite, uFlux, uRang, uFort;
  const float N = ${T}.;
  void main() {
    float r = sqrt(max(0., 1. - cote * cote)); vec3 n = normalize(lat * cote + normalize(-pos) * r);
    float lum = .34 + .72 * max(0., dot(n, normalize(vec3(-.35, .75, .6)))), eclat = pow(max(0., dot(n, normalize(vec3(-.2, .55, .85)))), 22.), al = 1.; vec3 col;
    if (uMode == 0) {
      if (q > uLimite) discard;
      float age = uFront - q; col = pow(texture(uImg, v).rgb, vec3(.8)) * .98 + .025; lum *= .93 + .07 * sin((v.x * N * 9.) + cote * 2.4);   // les brins tordus du fil
      col = col * lum * ombre * 1.12 + eclat * .07; if (age > 0.) col *= 1. + .55 * exp(-age * 3.);
      float onde = uRang - v.y * N - uBat.x * 20.; col *= 1. + uBat.y * .6 * exp(-onde * onde * .09);                          // à chaque temps, une lueur part de l'aiguille et remonte l'étoffe
      if (q >= uVise.x && q < uVise.y) col = col * 1.25 + uAccent * .1;
    } else if (uMode == 1) {
      float d = 1.; if (floor(v.y * N) + (mod(floor(v.y * N), 2.) < .5 ? v.x : 1. - v.x) > uLimite) d = 0.;
      float k = smoothstep(.3, .6, d), bas = max(0., v.y * N - uRang);
      col = mix(uEncre * .55, (pow(texture(uImg, v).rgb, vec3(.8)) + .025) * .78, k) * lum * ombre; al = mix(.62 * exp(-bas / 5.) * smoothstep(22., 12., bas), 1., k);   // les fils nus : une frange sous l'aiguille, jamais derrière la phrase
      al *= mix(smoothstep(1., .25, abs(cote)), 1., k);
    } else if (uMode == 2) {
      lum *= .84 + .16 * sin((loin * 46. - uFlux) * 2.2 + cote * 2.4); col = uTeinte * lum * 1.35 + eclat * .16; float perle = loin - uBat.x; col *= 1. + uBat.y * 1.1 * exp(-perle * perle * 90.);   // une perle de lumière part du mot et touche l'aiguille sur le temps
      al = smoothstep(0., .12, loin) * uFort * smoothstep(1., .8, abs(cote));
    } else if (uMode == 3) { col = mix(uEncre, vec3(.86, .88, .93), .6) * (.3 + .85 * lum) + eclat * .9; if (loin > .05 && loin < .15 && abs(cote) < .34) col *= .12; }
    else col = mix(uEncre, uAccent, .35) * lum * .8;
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
    // un seul ruban, répété pour chaque fil : 3 points par croisement
    const G = T * 3, pts = []; for (let k = 0; k <= G; k++) pts.push(k / G, -1, k / G, 1);
    R.nb = pts.length / 2;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    texs = ['uImg'].map((nom, i) => { const t = gl.createTexture(); gl.uniform1i(U[nom], i); return t; });
    gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    return true;
  };
  const lier = (i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[i]); };
  const reglerTex = (min, mag) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  R.couleurs = () => {
    const c = V.fond.couleurs || { fond: [28, 18, 38], encre: [244, 239, 230], accent: [233, 185, 73], accent2: [127, 184, 216] };
    for (const [u, k] of [['uEncre', 'encre'], ['uAccent', 'accent']]) gl.uniform3fv(U[u], c[k].map((v) => v / 255));
    const t = document.createElement('canvas'), x = t.getContext('2d'), a = R.taille[0] / R.taille[1]; t.width = 512; t.height = 512;
    const img = V.fond.pour === (ET.piece && ET.piece.cle) ? V.fond.image : null;
    if (img) {
      // l'image remplit l'étoffe sans être déformée
      const r = img.width / img.height; let w = img.width, h = img.height; if (r > a) w = h * a; else h = w / a;
      x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, 512, 512);
    } else { const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, V.fond.hex(c.accent)); g.addColorStop(1, V.fond.hex(c.accent2)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
    const pt = document.createElement('canvas'); pt.width = pt.height = 64; const px = pt.getContext('2d'); px.drawImage(t, 0, 0, 64, 64); R.points = px.getImageData(0, 0, 64, 64).data;
    lier(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t); gl.generateMipmap(gl.TEXTURE_2D); reglerTex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  };
  R.charger = (p) => {
    R.taille = [4, 4]; longueurs(p); R.fil = null;
    R.piece = p; R.pret = true; R.couleurs();
  };
  // =============================== LA CAMÉRA ===============================
  const FOC = 1.9;   // ouverture de l'objectif
  // l'étoffe se voit toujours en entier, un peu au-dessus du milieu : la phrase chantée a sa place dessous
  const HAUT = 0.6, MILIEU = 0.41, cam = { x: 0, y: 0, d: 0, rx: -0.3, ry: 0, monte: 0 };
  let rang = 0, pres = 0, range = 0, flux = 0, aig = { x: 1, dz: 0, z: 0, fort: 0 }, souris = [0, 0], temps = 0, raf = 0, avant = 0, derPart = -1, vent = 0, ouverture = 0, vise = -1;
  const rapport = () => innerWidth / innerHeight;
  ET.cadre = () => ({ x: innerWidth / 2, y: innerHeight * MILIEU, t: innerHeight * HAUT });
  // le rythme (rythme.js) : « bat » compte les temps, « swing » dit de combien ça bouge, selon le volume et la netteté du tempo
  let bat = 0, swing = 0, fort = 0, haut = 0.05;
  function battre(now, h) {
    const B = V.rythme; bat = B.temps(now); haut = Math.max(haut * 0.9998, niveau, 0.02); fort += ((L.joue ? V.borne(niveau / haut, 0, 1) : 0) - fort) * Math.min(1, h * 2.5);
    swing += ((L.joue ? V.borne((B.sur - 0.22) / 0.3, 0, 1) * (0.3 + 0.7 * fort) : 0) - swing) * Math.min(1, h * 2);
  }
  function image(now) {
    if (!ET.actif) return;
    raf = requestAnimationFrame(image);
    const h = Math.min(0.05, (now - (avant || now)) / 1000); avant = now;
    if (!R.pret || !gl || R.piece !== ET.piece) return;
    tisser(); battre(now, h); const fr = bat - Math.floor(bat), coup = swing * Math.exp(-fr * 4) * Math.min(1, fr / 0.05 + 0.2);
    const p = R.piece, t = L.position(), i = Math.max(0, bandeA(p, t)), a = avance(p.bandes[i], t);
    if (document.body.classList.contains('tisse')) ouverture += h;
    temps += h * (L.joue ? 1 : 0.4); if (!L.joue) basse *= 0.94;
    // où en est le fil : il avance avec les mots, sans à-coups ; à l'ouverture, ce qui est déjà chanté se recoud d'un trait
    const [fa, fz] = p.fil[i], but = Math.min(T - 0.001, fa + (fz - fa) * a), chante = fz > fa && a < 1 && L.joue, k = V.borne((ouverture - 0.2) / (0.7 + 1.6 * but / T), 0, 1), o = k * k * (3 - 2 * k);
    rang = k < 1 ? but * o : rang + (but - rang) * Math.min(1, h * (Math.abs(but - rang) > 2 ? 2.4 : 7));   // un saut dans la chanson : l'étoffe se coud ou se découd d'un trait
    const fini = but > T - 0.01 && a >= 1, rg = Math.floor(rang), u = rang - rg, sens = rg % 2 ? -1 : 1, X = sens > 0 ? u : 1 - u;
    // la caméra : penchée et proche de l'aiguille quand on chante, elle recule pour montrer l'étoffe entière quand la voix se tait
    pres += ((chante || (k < 1 && but > 0) ? 1 : fini ? -0.4 : 0) - pres) * Math.min(1, h * 0.9); const pr = Math.max(0, pres), plein = R.taille[1] * FOC / (2 * HAUT), vite = Math.min(1, h * 1.5);
    const dv = plein * (1 - 0.5 * pr) * (1 - fort * 0.03); cam.d = cam.d ? cam.d + (dv - cam.d) * vite : dv;
    cam.x += ((X - 0.5) * 4 * 0.62 * pr - cam.x) * vite; cam.y += ((0.5 - (rg + 0.5) / T) * 4 * 0.94 * pr - 0.12 * pr - cam.y) * vite; cam.monte = (0.5 - MILIEU) * 2 * cam.d / FOC;
    cam.rx += (-0.16 - 0.26 * pr - souris[1] * 0.16 + Math.sin(temps * 0.23) * 0.04 - cam.rx) * vite; cam.ry += (0.12 + 0.1 * pr + Math.sin(Math.PI / 2 * bat) * swing * 0.022 + souris[0] * 0.3 + Math.sin(temps * 0.19) * 0.16 - cam.ry) * vite;
    const fin = Math.min(1.1, devicePixelRatio || 1), W = Math.round(innerWidth * fin), H = Math.round(innerHeight * fin);
    if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const force = V.borne(basse, 0, 0.6) * 0.35 + coup * 0.22 + fort * 0.12, C = 4 / T; vent += (force - vent) * Math.min(1, h * 7);
    gl.uniform2f(U.uC, cam.x, cam.y); gl.uniform1f(U.uMonte, cam.monte); gl.uniform2f(U.uR, cam.rx, cam.ry); gl.uniform1f(U.uD, cam.d); gl.uniform2f(U.uF, FOC / rapport(), FOC); gl.uniform1f(U.uT, temps); gl.uniform1f(U.uB, vent); gl.uniform2f(U.uBat, fr, swing * Math.min(1, fr / 0.08) * (1 - fr * 0.6));
    gl.uniform1f(U.uFront, fini ? 999 : rang); gl.uniform1f(U.uRang, rang); gl.uniform1f(U.uLimite, fini ? 999 : rang); gl.uniform2f(U.uVise, ...(vise >= 0 ? p.fil[vise] : [-1, -1]));
    const trace = (mode, n) => { gl.uniform1i(U.uMode, mode); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, R.nb, n); };
    trace(4, 1); trace(0, T); trace(1, T);
    // l'aiguille : elle plonge derrière les fils tendus et ressort devant
    range += ((fini ? 1 : 0) - range) * Math.min(1, h * 1.6);
    if (range < 0.98) {
      const ph = X * T * Math.PI / 4, haut = ((2.1 * Math.cos(ph) * (1 - swing) - 2.6 * Math.cos(2 * Math.PI * bat) * swing) * (chante || k < 1 ? 1 : 0) + (chante || k < 1 ? 0 : 5 + Math.sin(temps * 1.4) * 0.8)) * C;
      const vis = { z: haut + range * 2.5, x: sens, dz: chante || k < 1 ? -0.85 * Math.sin(ph) * sens * (1 - swing) + 0.8 * Math.sin(2 * Math.PI * bat) * swing : 0.35 };   // elle pique pile sur le temps
      const m = Math.min(1, h * 9); aig.x += (vis.x - aig.x) * m; aig.dz += (vis.dz + (1 - Math.abs(aig.x)) * 1.2 - aig.dz) * m; aig.z += (vis.z - aig.z) * Math.min(1, h * 16);
      const px = (X - 0.5) * 4, py = (0.5 - (rg + 0.5) / T) * 4 - 0.6 * C, g = 10 * C, chas = vue(px, py, aig.z, vent), l = Math.hypot(aig.x, aig.dz) || 1, pointe = vue(px + aig.x / l * g, py - 0.1 * g, aig.z + aig.dz / l * g, vent);
      const col = teinte(X, (rg + 0.5) / T); aig.c = aig.c ? aig.c.map((v, n) => v + (col[n] - v) * Math.min(1, h * 6)) : col; flux += h * (chante ? 26 : 3);
      // le fil part du mot chanté, passe devant et arrive dans le chas
      const M = motVif(); if (M) { const z = -cam.d * 0.72, w = [(M[0] / innerWidth * 2 - 1) * rapport() / FOC * -z, (1 - M[1] / innerHeight * 2) / FOC * -z, z]; aig.w = aig.w && k >= 1 ? aig.w.map((v, n) => v + (w[n] - v) * Math.min(1, h * 9)) : w; }
      aig.fort += ((M && vise < 0 && L.joue ? 1 : 0) - aig.fort) * Math.min(1, h * (M ? 7 : 2.5));
      if (aig.w && aig.fort > 0.02) {
        const w = aig.w, bal = Math.sin(temps * 1.7) * 0.12, P = [w, [w[0] + (chas[0] - w[0]) * 0.1 + bal, w[1] + 0.55, w[2] + 0.75], [chas[0] - aig.x * 0.9 + bal, chas[1] - 0.45, chas[2] + 1.15], chas];
        gl.uniform3fv(U['uP[0]'], P.flat()); gl.uniform1f(U.uRay, C * 0.5); gl.uniform3fv(U.uTeinte, aig.c); gl.uniform1f(U.uFlux, flux); gl.uniform1f(U.uFort, aig.fort); trace(2, 1);
      }
      gl.uniform3fv(U['uP[0]'], [...chas, ...pointe, 0, 0, 0, 0, 0, 0]); gl.uniform1f(U.uRay, C * 0.72); trace(3, 1);
    }
    phrase(p, vise >= 0 ? vise : i, vise >= 0 ? -1 : t);
    const part = fini ? 100 : Math.min(99, Math.floor(rang / T * 100));
    if (part !== derPart) { derPart = part; $('#etPart').textContent = part >= 100 ? 'Étoffe terminée' : `${part} % tissé`; $('#etFil').style.transform = `scaleX(${part / 100})`; }
  }
  ET.ici = () => ici; ET.essai = () => ({ bat, swing, fort, rang, pres });
  // le même calcul que dans le dessin : un point de l'étoffe, vu de la caméra
  function vue(x, y, dz, force) {
    const am = 0.035 + force * 0.1, z = am * (Math.sin(x * 1.3 + y * 0.6 + temps * 0.8) + 0.7 * Math.sin(y * 1.7 - x * 0.5 - temps * 0.6)) + dz, X = x - cam.x, Y = y - cam.y;
    const cy = Math.cos(cam.ry), sy = Math.sin(cam.ry), cx = Math.cos(cam.rx), sx = Math.sin(cam.rx), a = cy * X + sy * z, b = -sy * X + cy * z;
    return [a, cx * Y - sx * b + cam.monte, sx * Y + cx * b - cam.d];
  }
  // la couleur du fil : celle de la pochette, là où l'aiguille coud
  const teinte = (x, y) => { const o = (Math.min(63, Math.floor(y * 64)) * 64 + Math.min(63, Math.floor(x * 64))) * 4, d = R.points; return d ? [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255].map((v) => 0.16 + 0.84 * v) : [0.9, 0.8, 0.5]; };
  // où est le mot chanté, en points d'écran (mesuré une seule fois par mot)
  let vifE = null, vifP = null;
  function motVif() { const e = allumes > 0 ? mots[allumes - 1] : null; if (e !== vifE) { vifE = e; const c = e && e.getBoundingClientRect(); vifP = c ? [c.left + c.width / 2, c.top + 10] : null; } return vifP; }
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
    const o = inv([0, -cam.monte, cam.d]), d = inv([nx, ny, -1]), k = -o[2] / d[2], X = (o[0] + d[0] * k + cam.x) / R.taille[0] + 0.5, Y = 0.5 - (o[1] + d[1] * k + cam.y) / R.taille[1];
    if (X < 0 || Y < 0 || X >= 1 || Y >= 1) return null;
    const y = Math.floor(Y * T), q = y + (y % 2 ? 1 - X : X), i = R.piece.fil.findIndex(([a, z]) => q >= a && q < z), b = R.piece.bandes[i]; if (!b) return null;
    const [a, z] = R.piece.fil[i], x = (q - a) / (z - a);   // la place dans la phrase, le long du fil
    let m = null; if (b.mots && b.mots.length) { placer(b); let q = b.x.findIndex(([, z]) => x <= z); if (q < 0) q = b.x.length - 1; m = b.mots[q]; }
    return { i, b, t: m ? m.t : b.t + (b.fin - b.t) * x, mot: m && m.m };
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
    V.feuille.fermer(); ET.actif = true; vise = -1; ouverture = 0; rang = 0; pres = 0; cam.d = 0; aig.w = null; aig.fort = 0; dite = null; $('#etPhrase').textContent = ''; V.fond.pause = true;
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
