// volta — le rythme en direct. Le son du PC arrive en tranches de 10 ms ; on y cherche la vitesse de la chanson et la place
// de ses temps, puis on PRÉVOIT les suivants : l'image tombe sur le temps au lieu de courir après.
'use strict';
(() => {
  const N = 900, PAS = 10, R = V.rythme = { bpm: 0, periode: 0, sur: 0, un: 0 };   // N tranches : 9 secondes. « sur » : 0 rien de net, 1 certain. « un » : quel temps sur quatre ouvre la mesure
  const { max, min, abs, floor, exp, round } = Math;
  const attaque = new Float32Array(N), grave = new Float32Array(N), haut = [0.02, 0.02, 0.02];
  let n = 0, dec = null, av = [0, 0, 0], av2 = [0, 0, 0], T = 0, ancre = 0, rattrape = 0, vuT = 0, doute = 0, poids = [0, 0, 0, 0], note = -1, sur = 0, dernierSon = 0;
  const A = (i) => attaque[((i % N) + N) % N], G = (i) => grave[((i % N) + N) % N];
  R.vider = () => { n = 0; dec = null; T = 0; ancre = 0; rattrape = 0; doute = 0; sur = R.sur = 0; R.bpm = R.periode = 0; poids = [0, 0, 0, 0]; note = -1; attaque.fill(0); grave.fill(0); av = [0, 0, 0]; av2 = [0, 0, 0]; };

  // tranches : [[basses, aigus, voix], …], la dernière vient d'être entendue
  R.entendre = (tranches, now = performance.now()) => {
    if (!tranches || !tranches.length) return;
    if (dernierSon && now - dernierSon > 1500) R.vider(); dernierSon = now;
    for (const x of tranches) {
      const y = [0, 0, 0]; let o = 0, g = 0;
      for (let q = 0; q < 3; q++) { haut[q] = max(haut[q] * 0.99985, x[q], 1e-4); y[q] = Math.log(1 + 30 * x[q] / haut[q]) / 3.434; const m = max(0, y[q] - max(av[q], av2[q])); if (!q) g = m; o += m * [1.5, 0.8, 0.7][q]; }
      av2 = av; av = y; const i = n % N; attaque[i] = o; grave[i] = g; n++;
      if (n % 40 === 0 && n >= 240) analyser();
    }
    const e = now - n * PAS; if (dec == null || abs(e - dec) > 150) dec = e; else dec += (e - dec) * 0.04;
  };

  const TOURS = [1, 2, 3, 4, 8], REP = [0, 1, 0.9, 0.5, 1.5, 0, 0, 0, 1], F = new Float32Array(N), GR = new Float32Array(N), C = new Float32Array(470);
  function analyser() {
    const l = min(n, N), d = n - l; let s = 0;
    // l'attaque au-dessus de ce qui l'entoure : un passage plein de son ne noie pas les temps
    const W = 24; let somme = 0; for (let k = 0; k < min(W, l); k++) somme += A(d + k);
    for (let k = 0; k < l; k++) { const lg = min(l, k + W) - max(0, k - W); F[k] = max(0, A(d + k) - somme / lg * 1.1); s += F[k] * F[k]; if (k + W < l) somme += A(d + k + W); if (k - W >= 0) somme -= A(d + k - W); }
    if (s < 1e-3) { sur *= 0.7; R.sur = sur; return; }
    const lim = min(470, floor(l * 0.75)); for (let g = 0; g < lim; g++) { let c = 0; for (let k = g; k < l; k++) c += F[k] * F[k - g]; C[g] = c / s * l / (l - g); }
    // à 10 ms près une attaque peut tomber entre deux tranches : on adoucit
    const c = (x) => { const i = round(x); return i + 1 >= lim ? 0 : max(C[i], (C[i - 1] + C[i] + C[i + 1]) / 2); }, note1 = (P) => { let v = 0, w = 0, bas = 9; for (const m of TOURS) if (P * m + 1 < lim) { const x = c(P * m); v += x * REP[m]; w += REP[m]; bas = min(bas, x); } const mes = min(1, max(c(P * 3), c(P * 4), P * 8 + 1 < lim ? c(P * 8) : 0) / pic); return (v / w * 0.55 + bas * 0.45) * mes ** 1.5; };   // un vrai temps se répète à 1, 2, 3 ET 4 : un seul trou, et ce n'est pas lui
    // la mesure entière est ce qui se répète le mieux : elle doit faire 3, 4 ou 8 temps
    let pic = 1e-3; for (let g = 110; g < lim - 1; g++) pic = max(pic, C[g]);
    // les quatre meilleures vitesses possibles…
    const cand = []; let v0 = 0, v1 = 0; for (let P = 30; P <= 108; P += 0.25) { const v = note1(P) * exp(-0.5 * (Math.log2(P / 50) / 1) ** 2); if (v1 > v0 && v1 >= v) cand.push([v1, P - 0.25]); v0 = v1; v1 = v; }
    if (!cand.length) return; cand.sort((x, y) => y[0] - x[0]); cand.length = min(cand.length, 4);
    // … départagées par le peigne : les temps de la bonne tombent sur les vrais coups, pas entre deux
    const peigne = (P, a) => { let v = 0, w = 0; for (let x = l - 1 - a, z = 1, q = exp(-P / 420); x >= 1; x -= P, z *= q) { const i = floor(x), f = x - i; v += z * (F[i] * (1 - f) + (i + 1 < l ? F[i + 1] : 0) * f + 0.35 * F[i - 1] + 1.6 * GR[i]); w += z; } return v / w; };
    for (let i = 0; i < l; i++) GR[i] = G(d + i) + 0.5 * G(d + i - 1);
    let best = 0, P0 = 0; for (const x of cand) { let m = 0; for (let a = 0; a < x[1]; a += 1.5) m = max(m, peigne(x[1], a)); x[2] = m; }
    const mm = max(...cand.map((x) => x[2])) || 1; for (const x of cand) { let v = x[0] * (x[2] / mm) ** 1.5; if (T && abs(x[1] - T) < T * 0.04) v *= 1.15; if (v > best) { best = v; P0 = x[1]; } }
    // deux fois trop lent ? s'il y a un vrai coup aussi entre les temps, le rythme est le double (jusqu'à 162 par minute)
    if (P0 >= 74 && P0 <= 108) { const fort = (P) => { let m = 0; for (let a = 0; a < P; a++) m = max(m, peigne(P, a)); return m; }; if (fort(P0 / 2) > 0.72 * fort(P0)) P0 /= 2; }
    // la valeur fine
    let fb = -1, fP = P0, fA = 0, moy = 0, nb = 0;
    for (let k = -4; k <= 4; k++) { const P = P0 * (1 + k * 0.0035); for (let a = 0; a < P; a++) { const v = peigne(P, a); moy += v; nb++; if (v > fb) { fb = v; fP = P; fA = n - 1 - a; } } }
    moy /= nb; const net = V.borne((fb / (moy + 1e-6) - 2) / 3.2, 0, 1) * V.borne(note1(fP) * 3.2, 0, 1) * min(1, l / 420);
    poser(fP, fA, net);
  }
  function poser(P, a, net) {
    sur += (net - sur) * 0.35; R.sur = sur;
    if (!T) { if (net < 0.15) return; T = P; ancre = a; }
    else {
      const memeT = abs(P - T) < T * 0.03, e = (a - ancre) / T, r = e - round(e);
      if (memeT && abs(r) < 0.18) { doute = 0; const avant = compte(n); T += (P - T) * 0.3; ancre += round(e) * T; ancre += r * T * 0.45; vuT += round(e); rattrape += avant - compte(n); }
      else if (++doute >= 3 && net > 0.2) { doute = 0; const avant = compte(n); T = P; vuT = round(avant - (n - a) / T); ancre = a; rattrape += avant - compte(n); const z = round(rattrape); vuT += z; rattrape -= z; note = floor(brut(n)); }   // on s'était trompé : on change, en douceur
    }
    R.periode = T * PAS; R.bpm = 6000 / T;
    // le premier temps de la mesure : celui, sur quatre, qui porte le plus de basses
    const q = floor(brut(n)); for (let k = max(note + 1, q - 12); k < q; k++) { const x = round(ancre + (k - vuT) * T); let v = 0; for (let j = -3; j <= 4; j++) v = max(v, G(x + j) + A(x + j) * 0.4); const m = ((k % 4) + 4) % 4; poids[m] = poids[m] * 0.88 + v * 0.12; } note = max(note, q - 1);
    const m = poids.indexOf(max(...poids)); if (poids[m] > poids[R.un] * 1.12) R.un = m;
  }
  const brut = (i) => vuT + (i - ancre) / T, compte = (i) => (T ? brut(i) + rattrape : 0);
  // le nombre de temps écoulés (12,5 : à mi-chemin entre le 12e et le 13e). Avance toujours sans saut.
  let vu = 0;
  R.temps = (now = performance.now()) => {
    if (!T || dec == null) return 0; const dt = V.borne(now - vu, 0, 100); vu = now;
    rattrape -= V.borne(rattrape, -1, 1) * (1 - exp(-dt / 350)); if (now - dernierSon > 600) R.sur = sur *= exp(-dt / 500);
    return compte((now + 8 - dec) / PAS);
  };
  V.ecouter('son', (x) => R.entendre(x[4]));
})();
