// volta — les lettres en relief de l'edit. Chaque lettre est dessinée une fois, puis changée en « champ de distance » :
// une image où chaque point sait à quelle distance il est du bord. La carte graphique en tire un contour net à toutes les tailles,
// un biseau qui prend la lumière, une lueur, ou du flou, sans rien redessiner.
'use strict';
(() => {
  const N = 12, C = 176, CORPS = 118, MARGE = 28, BASE = 132, RAYON = 24;   // N×N cases de C pixels
  const LT = V.lettres = { N, C, CORPS, MARGE, BASE, COTE: N * C, data: new Uint8Array(N * C * N * C), sales: [], bord: RAYON };
  const c = document.createElement('canvas'); c.width = c.height = C;
  const x = c.getContext('2d', { willReadFrequently: true }), m = document.createElement('canvas').getContext('2d');
  const POLICES = { titre: `700 ${CORPS}px Bahnschrift, "Segoe UI", sans-serif`, fin: `italic 400 ${CORPS}px "Sitka Text", Georgia, serif` };
  const regler = (q, p) => { q.font = POLICES[p]; try { q.fontStretch = p === 'titre' ? 'condensed' : 'normal'; } catch {} };
  const cases = new Map();
  // la transformée de distance exacte (Felzenszwalb), une ligne à la fois
  const f = new Float64Array(C), z = new Float64Array(C + 1), v = new Uint16Array(C), INF = 1e10;
  function ligne(g, o, pas) {
    for (let q = 0; q < C; q++) f[q] = g[o + q * pas];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < C; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < C; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; g[o + q * pas] = f[v[k]] + d * d; }
  }
  const distance = (g) => { for (let i = 0; i < C; i++) ligne(g, i, C); for (let i = 0; i < C; i++) ligne(g, i * C, 1); };
  const dehors = new Float64Array(C * C), dedans = new Float64Array(C * C);
  function cuire(p, txt) {
    if (cases.size >= N * N) { cases.clear(); LT.tour++; }
    const i = cases.size; if (p !== 'forme') regler(x, p); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, C, C); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    let e = 1;
    if (p === 'forme') { x.setTransform(1.2, 0, 0, 1.2, MARGE, MARGE); V.forme(x, txt); }   // un objet du décor
    else { const l = x.measureText(txt).width; e = Math.min(1, (C - 2 * MARGE) / Math.max(1, l)); x.setTransform(e, 0, 0, e, MARGE, BASE); x.fillText(txt, 0, 0); }
    const d = x.getImageData(0, 0, C, C).data;
    for (let k = 0; k < C * C; k++) { const a = d[k * 4] / 255; dehors[k] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2; dedans[k] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2; }
    distance(dehors); distance(dedans);
    const X = (i % N) * C, Y = Math.floor(i / N) * C;
    for (let yy = 0; yy < C; yy++) for (let xx = 0; xx < C; xx++) { const k = yy * C + xx, s = Math.sqrt(dedans[k]) - Math.sqrt(dehors[k]); LT.data[(Y + yy) * LT.COTE + X + xx] = V.borne(Math.round(127.5 + s / RAYON * 127.5), 0, 255); }
    const o = { u: X / LT.COTE, v: Y / LT.COTE, X, Y, e }; cases.set(p + txt, o); LT.sales.push(o); return o;
  }
  LT.tour = 0;
  LT.lettre = (p, txt) => cases.get(p + txt) || cuire(p, txt);
  LT.connue = (p, txt) => cases.has(p + txt);
  // les écritures liées (arabe, hindi…) restent d'un seul bloc ; les autres sont coupées en lettres
  const LIEES = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff]/;
  LT.couper = (txt) => (LIEES.test(txt) ? [txt] : [...txt.normalize('NFC')]);
  // un mot : ses lettres et leur place, pour un corps de 1
  LT.mot = (p, txt) => {
    regler(m, p); const L = LT.couper(txt); let av = ''; const g = [];
    for (const s of L) { av += s; const w = m.measureText(s).width; g.push({ s, x: (m.measureText(av).width - w) / CORPS, l: w / CORPS }); }
    return { g, l: m.measureText(txt).width / CORPS };
  };
})();
