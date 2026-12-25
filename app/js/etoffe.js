// volta — l'Étoffe : la chanson est tissée pendant qu'on l'écoute. Le plan est dans docs/ETOFFE.md.
'use strict';
(() => {
  const L = V.lecture, $ = V.$;
  const SON = 64;   // mesures du son par bande
  const T = 120;   // l'étoffe : 120 fils dans chaque sens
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
  // L'étoffe se construit par morceaux : chaque phrase tisse le sien, haut de plusieurs rangs, à côté de celui d'avant ; la rangée suivante
  // repart dans l'autre sens. La place est un seul nombre, de 0 à T. (Sans aucune parole synchronisée, c'est le temps qui tisse.)
  function longueurs(p) {
    if (p.fil) return p.fil;
    const chante = p.bandes.some((b) => b.texte), qui = p.bandes.map((b, i) => i).filter((i) => !chante || p.bandes[i].texte), poids = (i) => (chante ? p.bandes[i].texte.length + 6 : p.bandes[i].fin - p.bandes[i].t) || 1;
    const par = Math.max(2, Math.ceil(qui.length / 40)), R = []; for (let k = 0; k < qui.length; k += par) R.push(qui.slice(k, k + par));
    const W = R.map((r) => r.reduce((a, i) => a + poids(i), 0)), tot = W.reduce((a, v) => a + v, 0) || 1, rangs = new Float32Array(T * 4), fil = []; let cumul = 0, r0 = 0;
    R.forEach((r, k) => {
      cumul += W[k]; const r1 = k === R.length - 1 ? T : Math.max(r0 + 1, Math.min(T - (R.length - 1 - k), Math.round(cumul / tot * T))), H = r1 - r0; let n = 0;
      for (let y = r0; y < r1; y++) rangs.set([r0, H, k % 2 ? -1 : 1, 0], y * 4);
      for (const i of r) { const a = r0 + n / W[k] * H; n += poids(i); fil[i] = [a, r0 + n / W[k] * H]; } r0 = r1;
    });
    let der = 0; for (let i = 0; i < p.bandes.length; i++) { if (!fil[i]) fil[i] = [der, der]; der = fil[i][1]; }
    Object.defineProperty(p, 'fil', { value: fil, enumerable: false }); Object.defineProperty(p, 'rangs', { value: rangs, enumerable: false });   // pas gardés sur le PC
    return fil;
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
  // uMode : 0 la trame (les fils des paroles), 1 la chaîne (les fils tendus), 4 la barre du haut. La phrase a son propre dessin, plus bas.
  const VS = `#version 300 es
  precision highp float; precision highp int;
  in vec2 a; uniform int uMode, uDeb; uniform vec2 uPart; uniform vec2 uC, uR, uF; uniform vec4 uRangs[${T}]; uniform float uD, uT, uB, uMonte, uFront, uBas;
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
    int no = gl_InstanceID + uDeb; float id = float(no);
    if (uMode == 0) {
      v = vec2(t, (id + .5) / N); vec4 b = uRangs[no]; q = b.x + b.y * (b.z > 0. ? t : 1. - t);
      float age = (uFront - q) * N / b.y, frais = age >= 0. ? exp(-age * .3) : 0.;          // le point qu'on vient de tisser fait encore une boucle, puis se serre
      return tissu(v, vec2(-frais * .5, .30 * cos(PI * (t * N - .5 + id)) * (1. + frais * 3.)) * C);
    }
    if (uMode == 1) { v = vec2((id + .5) / N, t); return tissu(v, vec2(0., -.30 * cos(PI * (t * N - .5 + id)) * smoothstep(1., -1., t * N - uBas)) * C); }
    if (uMode == 4) { v = vec2(t * 1.06 - .03, -.008); return tissu(v, vec2(0.)); }
    return vec3(0.);
  }
  void main() {
    float e = uMode < 2 ? .0014 : .01; float l = uPart.x + a.x * uPart.y; vec3 A = point(l - e), B = point(l + e); pos = (A + B) * .5; cote = a.y; loin = a.x;
    lat = normalize(cross(B - A, pos)); float ray = C * (uMode == 1 ? .47 : .52);
    if (uMode == 4) ray = .024;
    vec3 w = pos + lat * a.y * ray; gl_Position = vec4(w.x * uF.x, w.y * uF.y, -w.z * .98 - .1, -w.z);
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec2 v; in float cote, q, ombre, loin; in vec3 lat, pos; out vec4 s;
  uniform int uMode; uniform sampler2D uImg; uniform vec2 uBat; uniform vec3 uEncre, uAccent; uniform vec2 uVise; uniform float uFront, uLimite, uRang, uBas; uniform vec4 uRangs[${T}];
  const float N = ${T}.;
  // la place d'un point dans l'ordre du tissage : croisement par croisement, rang par rang, dans le morceau
  float ordre(vec2 p) { float y = clamp(floor(p.y * N), 0., N - 1.); vec4 b = uRangs[int(y)]; float x = clamp(b.z > 0. ? p.x : 1. - p.x, 0., .99999) * N; return b.x + b.y * (floor(x) + (y - b.x + fract(x)) / b.y) / N; }
  void main() {
    float r = sqrt(max(0., 1. - cote * cote)); vec3 n = normalize(lat * cote + normalize(-pos) * r);
    float lum = .34 + .72 * max(0., dot(n, normalize(vec3(-.35, .75, .6)))), eclat = pow(max(0., dot(n, normalize(vec3(-.2, .55, .85)))), 22.), al = 1.; vec3 col;
    if (uMode == 0) {
      if (ordre(v) > uLimite) discard;
      float age = (uFront - q) * N / uRangs[int(clamp(floor(v.y * N), 0., N - 1.))].y; col = pow(texture(uImg, v).rgb, vec3(.8)) * .98 + .025; lum *= .92 + .08 * sin(v.x * N * 9. + cote * 2.4);   // les brins tordus du fil
      col = col * lum * ombre * 1.12 + eclat * .07; if (age > 0.) col *= 1. + .5 * exp(-age * .1);
      float onde = uRang - v.y * N - uBat.x * 30.; col *= 1. + uBat.y * .5 * exp(-onde * onde * .04);                          // à chaque temps, une lueur part de la phrase et remonte l'étoffe
      if (q >= uVise.x && q < uVise.y) col = col * 1.25 + uAccent * .1;
    } else if (uMode == 1) {
      float k = ordre(v) > uLimite ? 0. : 1., bas = max(0., v.y * N - uBas);
      col = mix(uEncre * .5, (pow(texture(uImg, v).rgb, vec3(.8)) + .025) * .78, k) * lum * ombre; al = mix(.5 * smoothstep(9., 0., bas), 1., k);   // les fils nus : une courte frange, jamais derrière la phrase
      al *= mix(smoothstep(1., .25, abs(cote)), 1., k);
    } else col = mix(uEncre, uAccent, .35) * lum * .8;
    s = vec4(col * al, al);
  }`;
  // La phrase : le même fil, dessiné morceau par morceau (de A à B), arrondi aux deux bouts ; les croisements passent l'un sur l'autre.
  const VSF = `#version 300 es
  precision highp float;
  in vec2 a; in vec4 A, B; in vec4 cA, cB; in float sA, sB; uniform vec2 uF, uPix;
  out vec2 p; flat out vec2 pa, pb; flat out vec2 rr, zz, ss; flat out vec4 ca, cb;
  void main() {
    vec2 d = B.xy - A.xy; float l = length(d); d = l > 1e-7 ? d / l : vec2(1., 0.); float g = max(A.w, B.w), z = mix(A.z, B.z, a.x), m = g + uPix.x * -z * 1.5;
    p = mix(A.xy - d * m, B.xy + d * m, a.x) + vec2(-d.y, d.x) * a.y * m; if (g < 1e-6) p = A.xy;
    pa = A.xy; pb = B.xy; rr = vec2(A.w, B.w); zz = vec2(A.z, B.z); ss = vec2(sA, sB); ca = cA; cb = cB;
    gl_Position = vec4(p * uF, -z * .98 - .1, -z);
  }`;
  const FSF = `#version 300 es
  precision highp float;
  in vec2 p; flat in vec2 pa, pb, rr, zz, ss; flat in vec4 ca, cb; uniform vec2 uPix; out vec4 s;
  void main() {
    vec2 d = pb - pa; float l2 = dot(d, d), t = l2 > 0. ? clamp(dot(p - pa, d) / l2, 0., 1.) : 0., r = mix(rr.x, rr.y, t), z = mix(zz.x, zz.y, t); vec2 e = p - pa - d * t; float k = length(e), px = uPix.x * -z;
    float al = clamp((r - k) / px + .5, 0., 1.) * min(1., r / px); if (al <= .003) discard;
    float c = min(1., k / max(r, 1e-6)), h = sqrt(1. - c * c), cote = c * sign(d.x * e.y - d.y * e.x); vec3 n = vec3(k > 0. ? e / k * c : vec2(0.), h);
    float lum = .46 + .62 * max(0., dot(n, normalize(vec3(-.35, .7, .62)))), eclat = pow(max(0., dot(n, normalize(vec3(-.2, .5, .85)))), 24.); vec4 co = mix(ca, cb, t);
    lum *= .9 + .1 * sin(mix(ss.x, ss.y, t) * 26. + cote * 2.2); al *= co.a; s = vec4((co.rgb * lum + eclat * .12) * al, al);
    float zf = z + r * h; gl_FragDepth = clamp((-zf * .98 - .1) / -zf * .5 + .5, 0., 1.);
  }`;

  const R = { pret: false };
  let gl, U, texs, toile;
  const demarrerGL = () => {
    if (gl) return true;
    toile = $('#etToile');
    gl = toile.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; R.pret = false; if (ET.actif) ET.fermer(); const n = toile.cloneNode(); toile.replaceWith(n); });
    const programme = (vs, fs) => {
      const pg = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { V.erreurs.push('étoffe : ' + gl.getShaderInfoLog(s)); return null; }
        gl.attachShader(pg, s);
      }
      gl.linkProgram(pg); return { pg, U: new Proxy({}, { get: (o, k) => (o[k] = o[k] || gl.getUniformLocation(pg, k)) }) };
    };
    const fil = programme(VSF, FSF), tis = programme(VS, FS); if (!fil || !tis) { gl = null; return false; }
    // un seul ruban, répété pour chaque fil : 6 points par croisement, pour des mailles bien rondes
    const G = T * 6, pts = []; for (let k = 0; k <= G; k++) pts.push(k / G, -1, k / G, 1);
    R.nb = pts.length / 2; R.tis = tis; R.fil = fil; U = tis.U;
    const tampon = (d, u) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, u); return b; };
    tis.va = gl.createVertexArray(); gl.bindVertexArray(tis.va); tampon(new Float32Array(pts), gl.STATIC_DRAW); const la = gl.getAttribLocation(tis.pg, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    fil.va = gl.createVertexArray(); gl.bindVertexArray(fil.va); tampon(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW); const lf = gl.getAttribLocation(fil.pg, 'a'); gl.enableVertexAttribArray(lf); gl.vertexAttribPointer(lf, 2, gl.FLOAT, false, 0, 0);
    fil.pts = tampon(brins.byteLength, gl.DYNAMIC_DRAW);
    for (const [nom, t, o] of [['A', 4, 0], ['cA', 4, 4], ['sA', 1, 8], ['B', 4, 9], ['cB', 4, 13], ['sB', 1, 17]]) { const l = gl.getAttribLocation(fil.pg, nom); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, t, gl.FLOAT, false, 36, o * 4); gl.vertexAttribDivisor(l, 1); }
    gl.useProgram(tis.pg);
    texs = ['uImg'].map((nom, i) => { const t = gl.createTexture(); gl.uniform1i(U[nom], i); return t; });
    gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    return true;
  };
  const lier = (i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[i]); };
  const reglerTex = (min, mag) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  R.couleurs = () => {
    gl.useProgram(R.tis.pg);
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
    R.taille = [4, 4]; longueurs(p); P = new Map(); gl.useProgram(R.tis.pg); gl.uniform4fv(U['uRangs[0]'], p.rangs);
    R.piece = p; R.pret = true; R.couleurs();
  };
  // =============================== LA CAMÉRA ===============================
  const FOC = 1.9;   // ouverture de l'objectif
  // l'étoffe se voit toujours en entier, un peu au-dessus du milieu : la phrase chantée a sa place dessous
  const HAUT = 0.6, MILIEU = 0.41, cam = { x: 0, y: 0, d: 0, rx: -0.3, ry: 0, monte: 0 };
  let rang = 0, pres = 0, souris = [0, 0], temps = 0, raf = 0, avant = 0, derPart = -1, vent = 0, ouverture = 0, vise = -1;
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
    // où en est le tissage : il suit la voix d'un souffle, pour qu'on ait le temps de lire le mot avant que ses lettres se défassent
    const tl = t - RETARD, il = Math.max(0, bandeA(p, tl)), al = avance(p.bandes[il], tl), [fa, fz] = p.fil[il], but = Math.min(T - 0.001, fa + (fz - fa) * al), k = V.borne((ouverture - 0.2) / (0.7 + 1.4 * but / T), 0, 1), o = k * k * (3 - 2 * k);
    rang = k < 1 ? but * o : rang + (but - rang) * Math.min(1, h * (Math.abs(but - rang) > 12 ? 2.4 : 7));   // un saut dans la chanson : l'étoffe se tisse ou se défait d'un trait
    const fini = but > T - 0.01 && al >= 1, [X, Y, sens] = bord(p, rang), parle = !!p.bandes[i].texte && a < 1, suite = p.bandes.findIndex((b, n) => n > i && b.texte), bientot = suite > 0 && p.bandes[suite].t - t < 3800, muet = !p.bandes.some((b) => b.texte);
    // la caméra : tout près de l'endroit où ça se construit ; elle recule pour montrer l'étoffe entière quand la voix se tait longtemps
    pres += ((fini ? 0 : muet ? 0.8 : parle || bientot || k < 1 || (al < 1 && fz > fa) ? 1 : 0) - pres) * Math.min(1, h * 1.1); const pr = pres * pres * (3 - 2 * pres), plein = R.taille[1] * FOC / (2 * HAUT), vite = Math.min(1, h * 1.9);
    const dv = plein * Math.pow(PRES / plein, pr) * (1 - fort * 0.02); cam.d = cam.d ? cam.d + (dv - cam.d) * vite : dv;
    cam.x += ((X - 0.5) * 4 * 0.84 * pr - cam.x) * vite; cam.y += (((0.5 - Y) * 4 + 0.05) * pr - cam.y) * vite; cam.monte = (0.5 - MILIEU) * 2 * cam.d / FOC;
    cam.rx += (-0.16 - 0.2 * pr - souris[1] * 0.12 + Math.sin(temps * 0.23) * 0.03 - cam.rx) * vite; cam.ry += (0.12 * (1 - pr) - sens * 0.1 * pr + Math.sin(Math.PI / 2 * bat) * swing * 0.018 + souris[0] * 0.2 + Math.sin(temps * 0.19) * 0.1 - cam.ry) * vite;
    const fin = Math.min(1.1, devicePixelRatio || 1), W = Math.round(innerWidth * fin), H = Math.round(innerHeight * fin);
    if (toile.width !== W || toile.height !== H) { toile.width = W; toile.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const force = V.borne(basse, 0, 0.6) * 0.35 + coup * 0.22 + fort * 0.12 * (1 - 0.45 * pr); vent += (force - vent) * Math.min(1, h * 7);
    gl.useProgram(R.tis.pg); gl.bindVertexArray(R.tis.va); lier(0);
    const rb = Math.min(T - 1, Math.floor(rang)) * 4, bas = p.rangs[rb] + p.rangs[rb + 1];
    gl.uniform2f(U.uC, cam.x, cam.y); gl.uniform1f(U.uMonte, cam.monte); gl.uniform2f(U.uR, cam.rx, cam.ry); gl.uniform1f(U.uD, cam.d); gl.uniform2f(U.uF, FOC / rapport(), FOC); gl.uniform1f(U.uT, temps); gl.uniform1f(U.uB, vent); gl.uniform2f(U.uBat, fr, swing * Math.min(1, fr / 0.08) * (1 - fr * 0.6));
    gl.uniform1f(U.uFront, fini ? 999 : rang); gl.uniform1f(U.uRang, Y * T); gl.uniform1f(U.uBas, fini ? 999 : bas); gl.uniform1f(U.uLimite, fini ? 999 : rang); gl.uniform2f(U.uVise, ...(vise >= 0 ? p.fil[vise] : [-1, -1]));
    // seulement les fils que la caméra voit
    const pas = cam.d < 3.2 ? 1 : 2, trace = (mode, d, n, a, z) => { if (n < 1 || z <= a) return; gl.uniform1i(U.uMode, mode); gl.uniform1i(U.uDeb, d); gl.uniform2f(U.uPart, a / T, pas); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, Math.min(R.nb, Math.ceil((z - a) * 6 / pas) * 2 + 2), n); };
    const large = cam.d / FOC * rapport() * 1.5 + 0.5, x0 = Math.max(0, Math.floor(((cam.x - large) / 4 + 0.5) * T)), x1 = Math.min(T, Math.ceil(((cam.x + large) / 4 + 0.5) * T)), y0 = Math.max(0, Math.floor((0.5 - (cam.y + cam.d * 1.9) / 4) * T)), y1 = fini ? T : Math.min(T, bas);
    trace(4, 0, 1, 0, T); trace(0, y0, y1 - y0, x0, x1); trace(1, x0, x1 - x0, y0, Math.min(T, bas + 9));
    ecriture(p, t, i, h, k, { X, Y, sens, muet, fini, coup, fr }); montree(p, vise);
    const part = fini ? 100 : Math.min(99, Math.floor(rang / T * 100));
    if (part !== derPart) { derPart = part; $('#etPart').textContent = part >= 100 ? 'Étoffe terminée' : `${part} % tissé`; $('#etFil').style.transform = `scaleX(${part / 100})`; }
  }
  ET.ici = () => ici; ET.essai = () => ({ bat, swing, fort, rang, pres, nb, phrases: [...P].map(([n, f]) => [n, +f.pr.toFixed(2), +f.place.toFixed(2), +f.queue.toFixed(2)]) });
  // le même calcul que dans le dessin : un point de l'étoffe, vu de la caméra
  function vue(x, y, dz, force) {
    const am = 0.035 + force * 0.1, z = am * (Math.sin(x * 1.3 + y * 0.6 + temps * 0.8) + 0.7 * Math.sin(y * 1.7 - x * 0.5 - temps * 0.6)) + dz, X = x - cam.x, Y = y - cam.y;
    const cy = Math.cos(cam.ry), sy = Math.sin(cam.ry), cx = Math.cos(cam.rx), sx = Math.sin(cam.rx), a = cy * X + sy * z, b = -sy * X + cy * z;
    return [a, cx * Y - sx * b + cam.monte, sx * Y + cx * b - cam.d];
  }
  const teinte = (x, y) => { const o = (Math.min(63, Math.floor(y * 64)) * 64 + Math.min(63, Math.floor(x * 64))) * 4, d = R.points; return d ? [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255].map((v) => 0.12 + 0.95 * v) : [0.9, 0.8, 0.5]; };
  // le bord du tissage : la place (0 à 1), et le sens de la rangée
  function bord(p, r) { const o = Math.max(0, Math.min(T - 1, Math.floor(r))) * 4, r0 = p.rangs[o], H = p.rangs[o + 1], s = p.rangs[o + 2], x = V.borne((r - r0) / H, 0, 1); return [s > 0 ? x : 1 - x, (r0 + H / 2) / T, s]; }

  // =============================== LA PHRASE EST LE FIL ===============================
  // Un seul fil : au bout, les mots pas encore chantés, écrits à la main ; au milieu, les lettres qui se défont ; à l'autre bout, l'étoffe.
  // Une phrase vit ainsi : le fil l'écrit un peu avant la voix, elle monte à sa place, puis elle est tirée dans le tissage, mot après mot.
  const RETARD = 420, PRES = 1.75, BRINS = 9000, PAS = 9;   // un point : x y z rayon, r v b opacité, place le long du fil
  const brins = new Float32Array(BRINS * PAS); let nb = 0, P = new Map();
  const mettre = (x, y, z, r, c, a, s) => { if (nb >= BRINS) return; const o = nb++ * PAS; brins[o] = x; brins[o + 1] = y; brins[o + 2] = z; brins[o + 3] = r; brins[o + 4] = c[0]; brins[o + 5] = c[1]; brins[o + 6] = c[2]; brins[o + 7] = a; brins[o + 8] = s; };
  let leve = true; const lever = () => { leve = true; }, tirer = (x, y, z, r, c, a, s) => { if (leve) { if (nb) { const o = (nb - 1) * PAS; mettre(brins[o], brins[o + 1], brins[o + 2], 0, c, 0, s); } mettre(x, y, z, 0, c, a, s); leve = false; } mettre(x, y, z, r, c, a, s); };   // un nouveau fil ne se raccroche pas au précédent
  const doux = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, mele = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function ecriture(p, t, i, h, k, e) {
    nb = 0; const W = innerWidth, H = innerHeight, B = p.bandes, D = cam.d * 0.8, un = 2 * D / (FOC * H), cl = V.fond.couleurs || { encre: [244, 239, 230], accent: [233, 185, 73] }, encre = cl.encre.map((v) => v / 255), vif = cl.accent.map((v) => v / 255);
    const ecran = (x, y) => [(x - W / 2) * un, (H / 2 - y) * un, -D], tissu = vue((e.X - 0.5) * 4, (0.5 - e.Y) * 4, 0.02, vent), C = 4 / T, tein = R.tein = R.tein ? mele(R.tein, teinte(e.X, e.Y), Math.min(1, h * 5)) : teinte(e.X, e.Y);
    // le trajet entre la phrase et l'étoffe : il part vers le haut, fait un peu de mou, et arrive dans le sens du tissage
    const mou = 1 + Math.sin(temps * 1.3) * 0.12 + e.coup * 0.5, F = tissu, trajet = (S) => { const c1 = [S[0] + (F[0] - S[0]) * 0.12, S[1] + (F[1] - S[1]) * 0.55 * mou, S[2] + D * 0.05], c2 = [F[0] + e.sens * 0.42 * mou, F[1] - 0.1 * mou, F[2] + 0.16]; return (w) => { const u = 1 - w, a = u * u * u, b = 3 * u * u * w, c = 3 * u * w * w, d = w * w * w; return [a * S[0] + b * c1[0] + c * c2[0] + d * F[0], a * S[1] + b * c1[1] + c * c2[1] + d * F[1], a * S[2] + b * c1[2] + c * c2[2] + d * F[2]]; }; };
    const perle = (w) => { const d = w - e.fr * 1.5; return 1 + swing * 0.9 * Math.exp(-d * d * 60); };   // sur le temps, une lueur court du mot jusqu'à l'étoffe
    if (e.muet) {   // aucune parole synchronisée : le fil monte du bas de l'écran et bouge avec le son
      if (L.piste && !e.fini) { const T0 = trajet(ecran(W * 0.36, H * 1.06)); for (let n = 0; n <= 70; n++) { const w = n / 70, q = T0(w), g = Math.sin(w * Math.PI) * (0.02 + fort * 0.05); mettre(q[0] + Math.sin(w * 13 - temps * 5) * g, q[1], q[2], C * 0.5, tein.map((v) => v * perle(w)), k, w * 9); } }
    } else {
      const visibles = new Set(); let cour = -1; for (let n = i; n >= 0; n--) if (B[n].texte) { cour = n; break; }
      if (cour >= 0 && k >= 1) { visibles.add(cour); for (const n of P.keys()) if (n < cour && P.get(n).queue < 1 && P.get(n).pr > 0) visibles.add(n); }
      const s = B.findIndex((b, n) => n > i && b.texte); if (s >= 0 && k > 0.6 && B[s].t - t < 1500) visibles.add(s);
      for (const n of P.keys()) if (!visibles.has(n)) P.delete(n);
      for (const n of [...visibles].sort((a, b) => a - b)) {
        let f = P.get(n); const b = B[n], [fa, fz] = p.fil[n];
        if (!f) { const E0 = H * 0.036, m = (b.mots && b.mots.length ? b.mots : [{ m: b.texte }]).map((w) => w.m), geo = V.plume.ecrire(m, W * 0.8 / E0); if (!geo.n) continue; placer(b); f = { geo, W, H, E: Math.min(E0 * (geo.lignes > 1 ? 0.88 : 1), W * 0.84 / Math.max(1, geo.large)), nais: 0, place: n === cour ? 1 : 0, tete: 0, queue: 0, u: 0, pr: 0, leve: new Float32Array(m.length), dit: new Float32Array(m.length), opa: 0 }; P.set(n, f); }
        else if (f.W !== W || f.H !== H) { P.delete(n); continue; }
        const g = f.geo, pr = f.pr = V.borne((rang - fa) / Math.max(1e-6, fz - fa), 0, 1), passe = n < cour || pr > 0.999;
        f.nais = Math.min(1, f.nais + h / 0.75); f.opa += ((vise >= 0 ? 0 : 1) - f.opa) * Math.min(1, h * 9); f.place += ((n < cour ? 1.8 : n === cour ? 1 : 0) - f.place) * Math.min(1, h * 7);
        const ici = t >= b.t - 60; if (ici) f.tete = Math.min(1, f.tete + h / 0.42); if (pr > 0.999 && passe) f.queue = Math.min(1, f.queue + h / 0.4);
        // la part de la phrase déjà tirée, mesurée le long du fil : mot par mot, comme la voix
        let u = pr * g.s; if (b.x && b.x.length === g.bornes.length) { let m = b.x.findIndex(([, z]) => pr <= z); if (m < 0) m = b.x.length - 1; const [a, z] = b.x[m], [ga, gz] = g.bornes[m]; u = ga + (gz - ga) * V.borne((pr - a) / (z - a), 0, 1); } if (pr > 0.999) u = g.s;
        f.u = u; const pl = f.place, ech = f.E * (0.7 + 0.3 * Math.min(1, pl)), nl = g.lignes, base = H * (0.845 - 0.105 * Math.min(1, pl) - 0.05 * Math.max(0, pl - 1)) - (nl - 1) * 2.3 * f.E * Math.min(1, pl) + 0.4 * f.E, voile = f.opa * (0.42 + 0.58 * doux(pl)), G = g.P, M = g.my, Z = -D, ra = 0.1 * ech * un;
        let chante = -1; if (b.mots && n === cour) while (chante + 1 < b.mots.length && b.mots[chante + 1].t <= t) chante++;
        for (let m = 0; m < f.leve.length; m++) f.dit[m] += ((n < cour || (n === cour && m <= chante) ? 1 : 0) - f.dit[m]) * Math.min(1, h * 14), f.leve[m] += ((n === cour && m === chante && (m < b.mots.length - 1 || t < b.fin) ? 1 : 0) - f.leve[m]) * Math.min(1, h * 12);
        const point = (q, defait, lv) => { const o = q * 5, x = M[q * 2] + (G[o] - M[q * 2]) * defait, y = M[q * 2 + 1] + (G[o + 1] - M[q * 2 + 1]) * defait + lv; return [W / 2 + x * ech, base - y * ech]; };
        // où le fil quitte la phrase
        let d = 0, z = g.n - 1; while (d < z) { const m = (d + z) >> 1; if (G[m * 5 + 3] < u) d = m + 1; else z = m; } const iu = d;
        if (f.tete > 0 && f.queue < 1 && L.piste) {
          const S0 = [W / 2 + M[iu * 2] * ech, base - M[iu * 2 + 1] * ech], Sx = f.S = f.S ? [f.S[0] + (S0[0] - f.S[0]) * Math.min(1, h * 22), f.S[1] + (S0[1] - f.S[1]) * Math.min(1, h * 22)] : S0, T0 = trajet(ecran(Sx[0], Sx[1])), w0 = doux(f.queue), w1 = doux(f.tete), NB = 130, F1 = ecran(Sx[0], Sx[1]), brin = Math.hypot(F1[0] - tissu[0], F1[1] - tissu[1]) / (ech * un) * 1.1; let q = iu; lever();
          for (let j = NB; j >= 0; j--) {
            const w = Math.pow(j / NB, 1.5); if (w > w1 || w < w0) continue; const c = T0(w), del = w * brin, cs = u - del; q = iu; if (cs > 0) { let a = 0, zz = iu; while (a < zz) { const m = (a + zz) >> 1; if (G[m * 5 + 3] < cs) a = m + 1; else zz = m; } q = a; }
            const am = cs > 0 ? Math.exp(-del * 0.42) * (1 - w) * (1 - doux(f.queue * 2.5)) : 0, x = (G[q * 5] - M[q * 2]) * am * ech * un, y = (G[q * 5 + 1] - M[q * 2 + 1]) * am * ech * un, gr = doux(w * 1.15);
            tirer(c[0] + x, c[1] + y, c[2] + 0.004 * (1 - w), ra + (C * 0.5 - ra) * gr, mele(vif, tein, doux(w * 1.6)).map((v) => v * perle(w)), f.opa, -del);
          }
          f.raccord = null; if (!leve && w0 === 0) { const o = (nb - 1) * PAS; f.raccord = [brins[o], brins[o + 1], brins[o + 2]]; }
        }
        // les lettres encore écrites
        const front = f.nais >= 1 ? 1e9 : (1 - Math.pow(1 - f.nais, 2)) * (g.s + 3); let premier = true;
        if (pr < 0.999) for (let q = iu; q < g.n; q++) {
          const o = q * 5, c = G[o + 3]; if (c > front) break; const m = G[o + 4], lv = f.leve[m] || 0, forme = doux((front - c) / 3), loin = c - u, tire = f.tete * Math.exp(-loin * 0.9), xy = point(q, forme * (1 - 0.35 * tire * (pr > 0 ? 1 : 0)), lv * (0.13 + e.coup * 0.25) + 0.05 * Math.sin(temps * 1.6 + c * 0.12) * (0.4 + fort));
          const v = ecran(xy[0], xy[1]), di = f.dit[m] || 0, co = mele(encre, vif, di), r = G[o + 2];
          if (premier && !(f.raccord && f.tete > 0)) lever(); premier = false; tirer(v[0], v[1], v[2] + c * 0.00004 * D, r * ra * (1 + lv * 0.16), co.map((x) => x * (1 + lv * e.coup * 0.5)), voile * (0.8 + 0.2 * di) * (r < 1 && r > 0 ? 0.7 : 1), c);
        }
        lever();
      }
    }
    if (nb < 2) return; const f = R.fil; gl.useProgram(f.pg); gl.bindVertexArray(f.va); gl.bindBuffer(gl.ARRAY_BUFFER, f.pts); gl.bufferSubData(gl.ARRAY_BUFFER, 0, brins, 0, nb * PAS);
    gl.uniform2f(f.U.uF, FOC / rapport(), FOC); gl.uniform2f(f.U.uPix, 2 / (FOC * toile.height), 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nb - 1); gl.bindVertexArray(R.tis.va);
  }
  // la phrase que la souris montre dans l'étoffe
  let dite = null;
  function montree(p, i) {
    const cle = i >= 0 ? p.cle + i : ''; if (cle === dite) return; dite = cle; const z = $('#etPhrase'), b = p.bandes[i], v = z.firstElementChild;
    if (v) v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => v.remove();
    if (!b || !b.texte) return; const d = V.el('p', 'vise', b.texte); z.append(d); const e = Math.min(1, z.clientWidth / Math.max(1, d.scrollWidth)); if (e < 1) d.style.fontSize = `${Math.max(24, 46 * e)}px`; d.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  // le mot sous la souris : le rayon de la caméra, jusqu'au plan du tissu
  function viser(px, py) {
    const nx = (px / innerWidth * 2 - 1) * rapport() / FOC, ny = (1 - py / innerHeight * 2) / FOC;
    const inv = ([x, y, z]) => { const cx = Math.cos(cam.rx), sx = Math.sin(cam.rx), cy = Math.cos(cam.ry), sy = Math.sin(cam.ry); const y1 = cx * y + sx * z, z1 = -sx * y + cx * z; return [cy * x - sy * z1, y1, sy * x + cy * z1]; };
    const o = inv([0, -cam.monte, cam.d]), d = inv([nx, ny, -1]), k = -o[2] / d[2], X = (o[0] + d[0] * k + cam.x) / R.taille[0] + 0.5, Y = 0.5 - (o[1] + d[1] * k + cam.y) / R.taille[1];
    if (X < 0 || Y < 0 || X >= 1 || Y >= 1) return null;
    const y = Math.floor(Y * T) * 4, g = R.piece.rangs, q = g[y] + g[y + 1] * (g[y + 2] > 0 ? X : 1 - X), i = R.piece.fil.findIndex(([a, z]) => q >= a && q < z), b = R.piece.bandes[i]; if (!b) return null;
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
    V.feuille.fermer(); ET.actif = true; vise = -1; ouverture = 0; rang = 0; pres = 0; cam.d = 0; P = new Map(); R.tein = null; dite = null; $('#etPhrase').textContent = ''; V.fond.pause = true;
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
