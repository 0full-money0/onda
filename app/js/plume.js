// volta — la plume : une phrase écrite d'un seul fil, comme à la main. Chaque lettre est une suite de points ; la courbe passe par tous.
'use strict';
(() => {
  // Hauteur d'une petite lettre : 1. « | » lève le fil (point du i, barre du t). « ^ » à la fin : la lettre se quitte par le haut.
  const ROND = '0,0 .1,.4 .28,.86 .58,1 .86,.88 .58,1 .28,.86 .12,.45 .28,.06 .56,.06 .82,.45 .92,.98';
  const G = {
    a: ROND + ' .9,.4 1.02,.04 1.25,.12', b: '0,0 .34,.7 .56,1.6 .44,2 .28,1.6 .24,.8 .28,.18 .56,0 .86,.32 .84,.8 .64,.96 .84,.8 1.14,.88^',
    c: '0,0 .1,.4 .3,.88 .6,1 .82,.8 .6,1 .3,.88 .12,.45 .28,.06 .58,0 .98,.18', d: ROND.replace(/ \S+$/, '') + ' .93,1.3 .96,2 .93,1.1 .92,.35 1.04,.03 1.28,.12',
    e: '0,0 .3,.2 .62,.58 .58,.92 .36,.97 .16,.5 .28,.07 .56,0 .92,.18', f: '0,0 .34,.7 .58,1.6 .48,2 .32,1.6 .3,.6 .28,-.5 .38,-.95 .54,-.55 .36,.0 .9,.14',
    g: ROND + ' .9,.2 .86,-.6 .58,-1 .32,-.75 .62,-.28 1.25,.12', h: '0,0 .34,.7 .56,1.6 .44,2 .28,1.6 .24,.7 .22,0 .27,.45 .5,.93 .76,.9 .84,.5 .86,.16 1,.01 1.22,.12',
    i: '0,0 .18,.5 .3,1 .3,.4 .4,.04 .64,.12', j: '0,0 .18,.5 .32,1 .31,.2 .26,-.6 .04,-1 -.16,-.76 .12,-.3 .66,.12',
    k: '0,0 .34,.7 .56,1.6 .44,2 .28,1.6 .24,.7 .22,0 .28,.45 .52,.94 .78,.82 .66,.52 .34,.46 .58,.28 .84,.02 1.08,.12', l: '0,0 .34,.7 .54,1.6 .42,2 .27,1.6 .24,.6 .34,.05 .66,.12',
    m: '0,0 .14,.6 .24,.97 .26,.5 .26,0 .32,.5 .52,.94 .7,.84 .74,.4 .74,0 .8,.5 1,.94 1.18,.84 1.22,.3 1.34,.01 1.56,.12', n: '0,0 .14,.6 .24,.97 .26,.5 .26,0 .32,.5 .56,.95 .76,.84 .8,.3 .92,.01 1.14,.12',
    o: '0,0 .1,.42 .28,.88 .54,1 .28,.88 .1,.45 .26,.06 .52,0 .8,.35 .78,.82 .54,1 .72,.86 1.08,.9^', p: '0,0 .18,.6 .28,1 .27,0 .25,-1 .28,0 .38,.65 .62,.98 .88,.75 .86,.25 .6,0 .38,.12 .6,0 1.1,.12',
    q: ROND + ' .9,0 .88,-1 .92,-.5 1.04,-.05 1.28,.12', r: '0,0 .2,.6 .28,1.1 .4,.92 .68,.92 .66,.4 .76,.03 .98,.12', s: '0,0 .28,.5 .46,1.08 .56,.7 .66,.3 .46,.02 .2,.1 .46,.02 .92,.12',
    t: '0,0 .24,.7 .34,1.55 .32,.6 .4,.05 .7,.12|.06,1.06 .3,1.08 .62,1.1', u: '0,0 .14,.6 .22,1 .22,.4 .38,.02 .62,.18 .8,.98 .8,.4 .9,.03 1.14,.12', v: '0,0 .12,.6 .24,.97 .36,.6 .48,0 .68,.5 .76,.96 1.08,.88^',
    w: '0,0 .12,.6 .22,.97 .3,.4 .46,0 .64,.4 .7,.9 .76,.4 .92,0 1.12,.45 1.2,.96 1.5,.88^', x: '0,0 .14,.75 .28,.97 .44,.6 .6,.1 .78,.0 1.02,.14|.8,.97 .44,.48 .06,.02',
    y: '0,0 .14,.6 .22,1 .22,.4 .38,.02 .62,.18 .8,.98 .8,0 .74,-.7 .48,-1 .26,-.76 .54,-.3 1.12,.12', z: '0,0 .06,.6 .14,.96 .16,.98 .5,.96 .84,.98 .85,.95 .5,.5 .14,.05 .15,.02 .5,.03 1,.12',
    A: '0,0 .3,.9 .62,1.9 .66,1.88 .9,.9 1.12,.06 1.32,.1|.22,.66 .6,.68 .98,.68', B: '.14,1.9 .14,1 .14,0 .14,1 .16,1.88 .6,1.9 .88,1.5 .66,1.06 .3,1 .72,.98 1.04,.55 .74,.03 .14,0 .74,.02 1.24,.1',
    C: '1.12,1.5 .9,1.86 .5,1.84 .16,1.3 .14,.6 .46,.04 .88,.06 1.24,.4', D: '.14,1.9 .14,1 .14,0 .14,1 .16,1.88 .7,1.8 1.16,1.2 1.08,.45 .62,.02 .14,0 .7,.02 1.32,.1',
    E: '1.04,1.6 .8,1.9 .36,1.8 .3,1.3 .7,1.04 .3,.94 .14,.45 .42,.02 .84,.06 1.16,.3', F: '1.1,1.86 .6,1.86 .14,1.88 .14,1 .14,0|.14,1 .5,1 .84,1.02', G: '1.14,1.5 .9,1.86 .5,1.84 .16,1.3 .14,.6 .46,.04 .9,.1 1.14,.45 1.14,.86 .7,.86 1.14,.86 1.16,.3 1.36,.08',
    H: '.14,1.9 .14,1 .14,0 .14,.96 .6,.98 1.08,1 1.08,1.9 1.08,.6 1.12,.08 1.36,.1', I: '.24,1.9 .24,1 .26,.2 .4,.02 .6,.1', J: '.74,1.9 .74,1 .72,.3 .44,0 .1,.3|.74,.1 .8,.1',
    K: '.14,1.9 .14,1 .14,0 .14,.86 .6,1.34 1.02,1.9 .6,1.34 .34,1.04 .7,.6 1.04,.06 1.28,.1', L: '.16,1.9 .15,1 .14,.06 .18,.02 .6,.02 1.1,.08', M: '.1,0 .18,1 .26,1.9 .3,1.88 .52,1.1 .74,.5 .96,1.1 1.18,1.88 1.22,1.9 1.3,1 1.38,.08 1.6,.1',
    N: '.14,0 .14,1 .14,1.88 .2,1.88 .62,1 1.06,.02 1.1,.04 1.1,1 1.1,1.9 1.1,.7 1.14,.08 1.36,.1', O: '.7,1.9 .3,1.68 .12,.95 .32,.2 .7,0 1.08,.22 1.28,.95 1.08,1.7 .7,1.9 .9,1.72 1.2,1.72', P: '.14,1.9 .14,1 .14,0 .14,1 .16,1.88 .7,1.88 1,1.42 .72,.94 .16,.9|.7,.1 .76,.1',
    Q: '.7,1.9 .3,1.68 .12,.95 .32,.2 .7,0 1.08,.22 1.28,.95 1.08,1.7 .7,1.9|.84,.5 1.1,.16 1.4,-.1', R: '.14,1.9 .14,1 .14,0 .14,1 .16,1.88 .7,1.88 .98,1.44 .7,1 .3,.94 .7,.55 1.04,.06 1.28,.1', S: '1,1.56 .76,1.88 .36,1.8 .22,1.4 .58,1.02 .96,.6 .78,.1 .4,.0 .08,.34|1,.1 1.06,.1',
    T: '.02,1.86 .6,1.88 1.2,1.88|.62,1.88 .61,1 .62,.2 .74,.04 .94,.1', U: '.12,1.9 .12,1 .2,.3 .6,0 1,.3 1.1,1 1.1,1.9 1.1,.7 1.16,.08 1.38,.1', V: '.04,1.9 .3,1 .58,.03 .62,.03 .9,1 1.16,1.88 1.34,1.84', W: '.04,1.9 .22,1 .42,.03 .46,.03 .66,.9 .82,1.5 .98,.9 1.18,.03 1.22,.03 1.42,1 1.6,1.88 1.78,1.84',
    X: '.08,1.9 .5,1.1 1,.1 1.24,.1|1.02,1.9 .56,1 .08,0', Y: '.06,1.9 .3,1.4 .58,.95 .86,1.4 1.12,1.9 .86,1.4 .58,.95 .56,.4 .56,0|.9,.1 .96,.1', Z: '.1,1.84 .6,1.88 1.06,1.86 .6,1 .1,.06 .14,.02 .6,.03 1.16,.1',
    0: '.5,1.8 .16,1.4 .14,.5 .5,0 .86,.5 .84,1.4 .5,1.8|1,.1 1.04,.1', 1: '.1,1.36 .34,1.6 .5,1.82 .5,.9 .5,0|.74,.1 .78,.1', 2: '.12,1.4 .36,1.8 .76,1.7 .8,1.2 .46,.6 .1,.04 .5,.03 .98,.06', 3: '.14,1.6 .5,1.84 .82,1.48 .46,1 .84,.56 .5,0 .1,.3|1,.1 1.04,.1', 4: '.86,.56 .5,.54 .08,.54 .4,1.2 .62,1.82|.66,1 .66,.5 .66,0|.98,.1 1.02,.1',
    5: '.84,1.8 .5,1.8 .24,1.78 .18,1.04 .56,1.1 .86,.6 .56,.02 .1,.2|1,.1 1.04,.1', 6: '.76,1.78 .34,1.3 .14,.6 .46,.0 .84,.46 .54,.92 .18,.6|1,.1 1.04,.1', 7: '.1,1.8 .5,1.8 .88,1.78 .6,1 .34,0|.9,.1 .94,.1', 8: '.7,1.6 .46,1.82 .2,1.44 .5,1 .84,.5 .5,0 .14,.46 .5,1 .78,1.44 .5,1.82|1,.1 1.04,.1', 9: '.84,1.3 .5,.9 .16,1.34 .5,1.82 .84,1.36 .74,.6 .5,0|1,.1 1.04,.1',
    "'": '.14,2 .18,1.8 .1,1.56', ',': '.16,.12 .18,-.04 .06,-.32', '.': '.12,.02 .16,.05 .2,.02', '!': '.2,1.9 .2,1.2 .2,.55|.18,.03 .21,.06 .24,.03', '?': '.1,1.5 .34,1.86 .7,1.66 .66,1.2 .38,.9 .36,.5|.35,.03 .38,.06 .41,.03', '-': '.1,.52 .35,.54 .6,.55',
    ':': '.14,.1 .18,.13 .2,.1|.14,.8 .18,.83 .2,.8', ';': '.16,.12 .16,-.04 .06,-.3|.14,.8 .18,.83 .2,.8', '"': '.1,2 .12,1.8 .08,1.56|.36,2 .38,1.8 .34,1.56', '(': '.42,2 .16,1.4 .16,.4 .42,-.2', ')': '.1,2 .36,1.4 .36,.4 .1,-.2', '&': '1.08,.1 .7,.6 .3,1.4 .5,1.84 .74,1.5 .3,.9 .12,.4 .44,0 .84,.3 1.06,.86', '/': '.04,-.1 .4,.9 .76,1.9',
  };
  // les accents, posés au-dessus de la lettre (0 = son milieu)
  const ACC = { '\u0301': '-.12,0 .06,.18 .24,.38', '\u0300': '-.24,.38 -.04,.18 .12,0', '\u0302': '-.26,0 0,.32 .26,0', '\u0308': '-.24,.12 -.21,.16 -.18,.12|.18,.12 .21,.16 .24,.12', '\u0303': '-.3,.08 -.1,.24 .1,.1 .3,.26', '\u030a': '0,0 -.14,.16 0,.32 .14,.16 0,0', '\u030c': '-.26,.32 0,0 .26,.32', '\u0304': '-.26,.14 0,.14 .26,.14', '\u0327': '0,-1.36 .12,-1.52 -.06,-1.72' };
  const lire = (s) => s.split('|').map((t) => t.trim().split(/\s+/).map((p) => p.split(',').map(Number)));
  const F = {}; for (const k in G) { const h = G[k].endsWith('^'), t = lire(G[k].replace('^', '')); F[k] = { t, haut: h, bas: t[0][0][0] === 0 && t[0][0][1] === 0 }; }
  const simple = (m) => m.replace(/[’‘`´]/g, "'").replace(/[«»“”„]/g, '"').replace(/[–—‐]/g, '-').replace(/…/g, '...').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/¿/g, '?').replace(/¡/g, '!').normalize('NFD');
  const connu = (m) => [...m].every((c) => F[c] || ACC[c]);

  // un mot en traits : [[x, y], …] ; un trait nouveau = le fil passe derrière
  function manuscrit(m) {
    const T = []; let x = 0, cours = null, haut = false; const L = [...m];
    for (let i = 0; i < L.length; i++) {
      const f = F[L[i]]; if (!f) continue; const suivi = cours && f.bas; let t = f.t[0]; if (suivi) t = t.slice(1);
      if (!suivi) { if (cours) x += 0.16; cours = []; T.push(cours); }
      if (suivi && haut && L[i] === 'e') { cours.pop(); cours.push([x - 0.08, 0.36]); }
      if (suivi && haut) t = t.filter((p, k) => k || p[1] > 0.5);
      for (const p of t) cours.push([x + p[0], p[1]]);
      const larg = f.t.reduce((a, s) => Math.max(a, s[s.length - 1][0]), 0), c = L[i], grand = /[A-Z0-9]/.test(c), mil = c === 'i' || c === 'j' ? 0.32 : larg * (grand ? 0.5 : 0.42);
      const extra = f.t.slice(1).filter((s) => !(s.length === 2 && s[0][1] === 0.1 && s[1][1] === 0.1)).map((s) => s.map((p) => [x + p[0], p[1]])); let accent = false;
      while (ACC[L[i + 1]]) { accent = true; for (const s of lire(ACC[L[++i]])) extra.push(s.map((p) => [x + mil + p[0], p[1] + (grand ? 2.1 : 1.32)])); }
      if (!accent && (c === 'i' || c === 'j')) extra.push([[x + 0.31, 1.4], [x + 0.34, 1.45], [x + 0.37, 1.42]]);
      const lie = /[a-z]/.test(c) || (grand && t[t.length - 1][1] <= 0.12 && t[t.length - 1][0] === larg);
      T.push(...extra); if (extra.length && lie) { const d = cours[cours.length - 1]; cours = [d.slice()]; T.push(cours); }
      haut = f.haut; x += larg; if (!lie) cours = null; if (!lie && !cours) x += c === "'" ? 0.12 : /[a-z]/.test(L[i + 1] || '') ? 0.05 : 0.26;
    }
    return { T: T.filter((s) => s.length > 1), l: x };
  }

  // les autres écritures (japonais, coréen, arabe, russe…) : on prend le squelette du mot dessiné par le PC, et le fil le suit
  let toile = null;
  function squelette(m) {
    const E = 40, c = toile || (toile = document.createElement('canvas')), x = c.getContext('2d', { willReadFrequently: true }), pol = `400 ${E * 2}px "Segoe UI","Yu Gothic UI","Malgun Gothic","Microsoft YaHei UI",sans-serif`;
    x.font = pol; const W = Math.ceil(x.measureText(m).width) + 12, H = E * 3; c.width = W; c.height = H; x.font = pol; x.fillStyle = '#fff'; x.fillText(m, 6, E * 2.15);
    const d = x.getImageData(0, 0, W, H).data, B = new Uint8Array(W * H); for (let i = 0; i < B.length; i++) B[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    const V8 = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
    for (let tour = 0, change = true; change && tour < 40; tour++) { change = false; for (const pas of [0, 1]) { const ote = [];
      for (let y = 1; y < H - 1; y++) for (let k = y * W + 1; k < y * W + W - 1; k++) { if (!B[k]) continue; const n = V8.map((o) => B[k + o]), s = n.reduce((a, v) => a + v, 0); if (s < 2 || s > 6) continue; let t = 0; for (let j = 0; j < 8; j++) if (!n[j] && n[(j + 1) % 8]) t++; if (t !== 1) continue; if (pas ? n[0] * n[2] * n[6] || n[0] * n[4] * n[6] : n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) continue; ote.push(k); }
      if (ote.length) { change = true; for (const k of ote) B[k] = 0; } } }
    const B0 = B.slice(), T = [], ordre = [0, 2, 4, 6, 1, 3, 5, 7], bout = (k) => V8.reduce((a, o) => a + B[k + o], 0) === 1;
    const suivre = (k) => { const s = [k]; B[k] = 0; for (;;) { const o = ordre.find((j) => B[k + V8[j]]); if (o === undefined) break; k += V8[o]; B[k] = 0; s.push(k); } if (s.length > 3) { const p = s.filter((_, i) => i % 5 === 0 || i === s.length - 1).map((q) => [(q % W - 6) / E, (E * 2.15 - Math.floor(q / W)) / E]); if (p.length > 1) T.push(p); } else if (s.every((q) => V8.every((o) => !B0[q + o] || s.includes(q + o)))) { const q = s[0], X = (q % W - 6) / E, Y = (E * 2.15 - Math.floor(q / W)) / E; T.push([[X, Y], [X + 0.04, Y + 0.02]]); } };
    for (const seul of [true, false]) for (let u = 1; u < W - 1; u++) for (let y = 1; y < H - 1; y++) { const k = y * W + u; if (B[k] && (!seul || bout(k))) suivre(k); }
    const dr = /[\u0590-\u08ff]/.test(m); T.sort((a, b) => (dr ? b[0][0] - a[0][0] : a[0][0] - b[0][0])); return { T, l: (W - 12) / E };
  }

  // la phrase entière : des points réguliers le long du fil, en lignes de largeur « large » au plus (en hauteurs de petite lettre)
  function ecrire(mots, large) {
    const M = mots.map((m) => { const s = simple(m); return connu(s) ? manuscrit(s) : squelette(m); }), droite = mots.some((m) => /[\u0590-\u08ff]/.test(m)), BL = 0.62;
    const tot = M.reduce((a, m) => a + m.l + BL, -BL), nl = Math.max(1, Math.min(2, Math.ceil(tot / large))), but = tot / nl, lignes = [[]]; let l = 0;
    M.forEach((m, k) => { const c = lignes[lignes.length - 1]; if (c.length && lignes.length < nl && l + m.l * 0.5 > but) { lignes.push([]); l = 0; } lignes[lignes.length - 1].push(k); l += m.l + BL; });
    const P = [], bornes = []; let maxi = 0, s = 0, av = null;
    const poser = (x, y, r, w) => { if (av) { const d = Math.hypot(x - av[0], y - av[1]); if (d < 1e-4 && r === av[2]) return; s += r && av[2] ? d : Math.min(d, 0.05); } P.push(x, y, r, s, w); av = [x, y, r]; };
    lignes.forEach((li, n) => {
      const L = li.reduce((a, k) => a + M[k].l + BL, -BL); maxi = Math.max(maxi, L); let x = -L / 2; const y0 = -n * 2.8;
      for (const k of li) { const m = M[k], x0 = droite ? -x - m.l : x; bornes[k] = [s, 0]; let entree = av && k !== li[0] ? [av[0], av[1]] : null;
        for (const t of m.T) { const n = t.length; for (let i = 0; i < n - 1; i++) { const a = t[Math.max(0, i - 1)], b = t[i], c = t[i + 1], d = t[Math.min(n - 1, i + 2)], pas = Math.max(2, Math.min(6, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 9)));
          if (!i) { if (entree && entree[1] - y0 < 0.3 && b[1] < 0.3) { const X = x0 + b[0], Y = y0 + b[1]; for (let q = 0; q <= 5; q++) { const u = q / 5; poser(entree[0] + (X - entree[0]) * u, entree[1] + (Y - entree[1]) * u - Math.sin(u * Math.PI) * 0.16, 0.4, k); } entree = null; } else poser(x0 + b[0], y0 + b[1], 0, k); }
          for (let j = i ? 1 : 0; j <= pas; j++) { const u = j / pas, h = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u); poser(x0 + h(0), y0 + h(1), 1, k); } }
          poser(av[0], av[1], 0, k); }
        bornes[k][1] = s; x += m.l + BL; }
    });
    const n = P.length / 5, my = new Float32Array(n * 2); let a = 0, z = 0, sx = 0, sy = 0;
    for (let i = 0; i < n; i++) { const c = P[i * 5 + 3]; while (z < n && P[z * 5 + 3] <= c + 1.3) { sx += P[z * 5]; sy += P[z * 5 + 1]; z++; } while (P[a * 5 + 3] < c - 1.3) { sx -= P[a * 5]; sy -= P[a * 5 + 1]; a++; } my[i * 2] = sx / (z - a); my[i * 2 + 1] = sy / (z - a); }
    return { P: new Float32Array(P), my, n, s, bornes, large: maxi, lignes: lignes.length };
  }
  V.plume = { ecrire };
})();
