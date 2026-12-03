// Onda — l'edit « découpe ».
// Le clip n'est plus un fond sous du texte : c'est une matière qu'on découpe. Trois plans, montés sur la voix et sur les coups :
//  · LETTRES  : écran d'encre (ou de papier), un mot géant, et le clip seulement à l'intérieur des lettres ;
//  · FENÊTRE  : le clip vu par une fenêtre taillée dans l'encre, la phrase composée en grand à côté, comme une page de magazine ;
//  · PLEIN    : le clip entier, un sous-titre, pour respirer.
// Raccords : volets d'encre entre deux parties, lettres qui brûlent sur un mot de feu, flash quand le refrain arrive.
// Une seule horloge : la position du son. À l'écran, seulement des calques qui se déplacent ou changent d'échelle (carte graphique).
const Ed = (() => {
  const CSS = `
  body.ed2 :is(#kin, #kinOut, #kinArt, #kinGfx, #kinFx, #kinHit, #kinIntro, #kinBg, #mosaic, #kinMask, #kinTint, #kinCut, #kinFlash, #zinfo, #halo, #vshade, #kinMotif) { display:none !important; }
  #ed { position:fixed; inset:0; z-index:5; pointer-events:none; display:none; overflow:hidden; --ink:#060608; --paper:#eeede8; }
  body.ed2 #ed { display:block; }
  body.ed2 #vid { will-change:transform, scale; }
  #edPlate { position:absolute; inset:-7%; background:#09090c center / cover no-repeat; opacity:0; transition:opacity .7s ease; }
  #ed.noclip #edPlate { opacity:1; }
  #edGrade { position:absolute; inset:0; opacity:0; background:linear-gradient(to top, rgba(0,0,0,.5), rgba(0,0,0,0) 42%); }
  #ed[data-k="full"] #edGrade { opacity:1; }
  #edMo, #edShot, #edShot > .shot { position:absolute; inset:0; }
  .shot { --bg:var(--ink); --fg:#fff; color:var(--fg); }
  .shot.paper { --bg:var(--paper); --fg:#0c0c0f; }
  /* lettres : le clip à travers le mot */
  .shot .ko { position:absolute; inset:0; will-change:transform; }
  .shot .ko svg { position:absolute; inset:0; width:100%; height:100%; display:block; }
  .shot .cap { position:absolute; left:8vw; right:8vw; bottom:6.5vh; text-align:center; font:italic 500 3.3vh/1.3 var(--edS); }
  .shot .cap .c { opacity:.3; } .shot .cap .c.on { opacity:1; }
  .shot .mq { position:absolute; left:0; width:100%; overflow:hidden; } .shot .mqi { position:absolute; left:0; top:0; height:100%; will-change:transform; } .shot .mqi svg { display:block; }
  .shot.inv .cap { color:#fff; text-shadow:0 .2vh 1.4vh rgba(0,0,0,.6); }   /* lettres en aplat sur le clip : la légende passe en blanc */
  /* fenêtre : quatre pans d'encre autour d'un trou */
  .shot .pn { position:absolute; background:var(--bg); will-change:transform; }
  .shot .hair { position:absolute; outline:1px solid color-mix(in srgb, var(--fg) 45%, transparent); will-change:transform; }
  .shot .tb { position:absolute; display:flex; flex-direction:column; justify-content:center; }
  .shot .tb .row { display:flex; flex-wrap:wrap; align-items:baseline; column-gap:.24em; }
  .shot .tb.right { text-align:right; } .shot .tb.right .row { justify-content:flex-end; }
  .shot .tb.cond { font:700 var(--f)/.9 var(--edD); text-transform:uppercase; letter-spacing:-.01em; }
  .shot .tb.serif { font:500 var(--f)/1.04 var(--edS); letter-spacing:-.015em; }
  .shot .tb.cond .hero { font:italic 500 1.08em/.9 var(--edS); text-transform:none; }
  .shot .tb.serif .hero { font:700 1.1em/.95 var(--edD); text-transform:uppercase; }
  .shot .w { display:inline-block; overflow:hidden; padding:.06em .03em .12em; margin:-.06em -.03em -.12em; }
  .shot .i { display:inline-block; transform:translateY(140%); }
  /* plein : sous-titre de cinéma */
  .shot.full { --fg:#fff; }
  .shot .sub { position:absolute; left:6.5vw; right:26vw; bottom:8vh; font:italic 500 var(--f, 6vh)/1.1 var(--edS); text-shadow:0 .25vh 1.6vh rgba(0,0,0,.45); }
  .shot .sub .row { display:flex; flex-wrap:wrap; column-gap:.24em; }
  .shot .sub .hero { font:700 1.04em/1 var(--edD); font-style:normal; text-transform:uppercase; }
  #edBars, #edFlash { position:absolute; inset:0; }
  #edBars i { position:absolute; left:0; width:100%; background:var(--ink); transform:translateX(-101%); will-change:transform; }
  #edFlash { background:#fff; opacity:0; }
  `;
  const EASE_IN = 'cubic-bezier(.2,.9,.25,1)';
  const KOF = "'Bahnschrift Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif";
  let built = false, on = false, raf = 0, plan = null, cur = -1, tSm = null, tAt = 0, camA = [];
  let shot = null, shownKey = '', titleUntil = 0, clipT = 0, seenBeat = 0, gridAt = 0, beatN = 0, koN = 0;
  let root, plate, box, mo, bars, flashEl, mctx, fctx, INK = '#060608', PAPER = '#eeede8', ACC = '#ff9a4d', inkKey = '';

  const $e = (id) => document.getElementById(id);
  const esc2 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function build() {
    if (built) return; built = true;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    root = document.createElement('div'); root.id = 'ed';
    root.innerHTML = '<div id="edPlate"></div><div id="edGrade"></div><div id="edMo"></div><div id="edShot"></div><div id="edBars"></div><div id="edFlash"></div>';
    document.body.appendChild(root);
    plate = $e('edPlate'); box = $e('edShot'); mo = $e('edMo'); bars = $e('edBars'); flashEl = $e('edFlash');
    root.style.setProperty('--edD', '"Bahnschrift", "Avenir Next Condensed", "Arial Narrow", sans-serif');
    root.style.setProperty('--edS', '"Sitka Display", "Iowan Old Style", Georgia, serif');
    bars.innerHTML = Array.from({ length: 6 }, (_, k) => `<i style="top:${(k * 100 / 6).toFixed(3)}%;height:${(100 / 6 + 0.2).toFixed(3)}%"></i>`).join('');
    mctx = document.createElement('canvas').getContext('2d');
    const fc = document.createElement('canvas'); fc.width = 192; fc.height = 108; fctx = fc.getContext('2d', { willReadFrequently: true });
  }

  // ---------- l'horloge : le son, lissé ----------
  function raw() { try { const nn = natNow(); return nn != null ? nn - lyrUser() - syncOff() : nowPos(st) - lyrOffset(); } catch { return null; } }
  function clock(now) {
    const r = raw(); if (r == null) return tSm;
    if (tSm == null || userPaused) { tSm = r; tAt = now; return tSm; }
    const pred = tSm + (now - tAt); tAt = now;
    tSm = Math.abs(r - pred) > 350 ? r : pred + (r - pred) * 0.12;
    return tSm;
  }

  // ---------- le plan de montage : toute la chanson, préparée d'avance ----------
  const norm2 = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  function groupsOf(W) {   // au refrain, un mot géant à la fois ; les tout petits mots (« a », « I ») collent au suivant
    const out = []; let g = null;
    W.forEach((x, n) => {
      if (!g) g = { t: x.t, words: [], idx: [] };
      g.words.push(x.w); g.idx.push(n);
      if (bare(g.words.join('')).length >= 3 || g.words.length >= 2) { out.push(g); g = null; }
    });
    if (g) { if (out.length) { out[out.length - 1].words.push(...g.words); out[out.length - 1].idx.push(...g.idx); } else out.push(g); }
    return out;
  }
  // des mots trop pauvres pour être mis en avant
  const WEAK = new Set('would could should there their about these those where which while being every never always really maybe because cause though through without within again still other thing things gonna wanna gotta dont didnt cant wont youre theyre ill ive im were thats whats ever quand comme toujours encore avant apres parce cette celui celle toutes notre votre leurs dans avec pour plus moins aussi alors jamais rien'.split(' '));
  function makePlan(L) {
    const R = rng(hashStr((st.title || '') + '|' + (st.artist || '')));
    const count = new Map(); for (const l of L) { const k = norm2(l.text); if (k.length > 6) count.set(k, (count.get(k) || 0) + 1); }
    const rate = (() => { try { return singRate(); } catch { return 3.2; } })();
    const shuf = (a) => { a = a.slice(); for (let j = a.length - 1; j > 0; j--) { const q = Math.floor(R() * (j + 1)); [a[j], a[q]] = [a[q], a[j]]; } return a; };
    // chaque refrain a son enchaînement d'idées, de plus en plus intense ; chaque couplet sa famille de cadrages
    const IDEAS = [['ko', 'iris', 'ko', 'inv'], ['marq', 'grid', 'ko', 'inv'], ['grid', 'marq', 'iris', 'inv'], ['iris', 'ko', 'marq', 'grid']];
    const POOLS = shuf([['R', 'L'], ['TOP', 'LOW'], ['TRI', 'STRIP'], ['L', 'TOP'], ['STRIP', 'R']]);
    const lines = []; let sec = 0, prevChorus = null, lastMotif = -1e9, lastHold = -1e9, prevKind = '', curSec = -1, pos = 0, cs = -1, vs = -1;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], words = (l.text || '').split(/\s+/).filter(Boolean); if (!words.length) continue;
      const next = L.slice(i + 1).find((x) => x.text && x.text.trim()), end = next ? next.t : l.t + 5000, gap = end - l.t;
      const chorus = (count.get(norm2(l.text)) || 0) >= 2;
      if (prevChorus !== null && (chorus !== prevChorus || (lines.length && l.t - lines[lines.length - 1].end > 3000))) sec++;
      prevChorus = chorus;
      const wgt = words.map((w) => sylCount(w) + 0.35), tot = wgt.reduce((a, b) => a + b, 0) || 1;
      const span = Math.min(gap * 0.92, Math.max(500, tot / rate * 1000)); let acc = 0;
      const wt = l.wt && l.wt.length === words.length ? l.wt : null;
      const W = words.map((w, n) => { const at = wt ? wt[n].t : l.t + acc / tot * span; const d = wt ? ((wt[n + 1] ? wt[n + 1].t : wt[n].t + 400) - wt[n].t) : wgt[n] / tot * span; acc += wgt[n]; return { w, t: at, d: Math.max(90, d) }; });
      const sung = W[W.length - 1].t + W[W.length - 1].d - l.t;
      let motif = null, hero = -1;
      if (window.Motif) for (let n = 0; n < words.length && !motif; n++) { const k = Motif.kindOf(words[n]); if (k && l.t - lastMotif > 15000) { motif = k; hero = n; lastMotif = l.t; } }
      const held = !motif && words.length >= 2 && words.length <= 8 && gap > 2600 && gap > sung * 1.9 && bare(words[words.length - 1]).length >= 3 && l.t - lastHold > 7000;
      if (held || motif) lastHold = l.t;
      if (sec !== curSec) { curSec = sec; pos = 0; if (chorus) cs++; else vs++; } else pos++;
      if (held) hero = words.length - 1;
      if (hero < 0) { let best = 0; words.forEach((w, n) => { const b = bare(w); if (b.length > best && b.length >= 5 && !WEAK.has(b)) { best = b.length; hero = n; } }); }
      // le plan
      let kind, idea = '';
      if (motif || (held && !chorus)) kind = 'hold';                      // le mot qui fait image s'ouvre sur le clip
      else if (chorus) { kind = 'ko'; idea = IDEAS[cs % IDEAS.length][pos % 4]; }   // refrain : une idée par phrase, qui se construit sur les coups
      else if (words.length > 11) kind = 'full';                          // une longue phrase : le clip entier, en sous-titre
      else kind = pos % 4 === 3 && prevKind !== 'full' ? 'full' : 'win';  // couplet : des fenêtres, une respiration plein cadre toutes les quatre phrases
      let lay = '';
      if (kind === 'win') { const P = POOLS[vs % POOLS.length]; lay = P[pos % 2]; if ((lay === 'STRIP' && words.length < 2) || (lay === 'TRI' && words.length < 3)) lay = 'R'; }
      prevKind = kind;
      lines.push({ i, t: l.t, end, words: W, chorus, sec, kind, idea, lay, hero, held, motif, groups: kind === 'ko' || kind === 'hold' ? groupsOf(W) : null, serif: R() < 0.5, cut: false,
        shot: chorus ? ['push', 'panL', 'panR'][Math.floor(R() * 3)] : ['drift', 'pull', 'panL', 'panR'][Math.floor(R() * 4)] });
    }
    for (let k = 1; k < lines.length; k++) lines[k].cut = lines[k].sec !== lines[k - 1].sec;
    // le ton : l'encre, et une partie sur trois en papier
    for (const x of lines) x.tone = x.sec % 3 === 2 ? 'paper' : 'ink';
    return { src: L, key: (st.title || '') + '|' + (st.artist || ''), lines };
  }
  function prepare() {
    try {
      if (typeof lyr === 'undefined' || !lyr || !lyr.length || !st.title) return;
      if (plan && plan.src === lyr) return;
      plan = makePlan(lyr); cur = -1;
      if (plan.lines.some((l) => l.motif === 'fire') && window.EdFire) EdFire.ok();
    } catch (e) { console.warn('edit: plan', e); }
  }

  // ---------- la caméra : le clip glisse lentement sous les découpes ----------
  const POSES = { drift: [[0, 0, 1.0], [-1.2, -.6, 1.05]], pull: [[0, 0, 1.1], [0, 0, 1.0]], push: [[0, 0, 1.0], [0, -.8, 1.1]], panL: [[2.5, 0, 1.07], [-2.5, 0, 1.07]], panR: [[-2.5, 0, 1.07], [2.5, 0, 1.07]] };
  function vidBase() { return parseFloat(getComputedStyle($e('vid')).getPropertyValue('--vs')) || 2.5; }
  const isTall = () => innerHeight > innerWidth * 1.15;
  function camGo(shotName, dur) {
    const v = $e('vid'), tall = isTall(), W = innerWidth / 100 * (tall ? 0.25 : 1), H = innerHeight / 100 * (tall ? 0.25 : 1);
    const vs = tall ? innerWidth / (v.offsetWidth || 1024) : vidBase();
    const P = (POSES[shotName] || POSES.drift).map((p) => tall ? [p[0], p[1], 1 + (p[2] - 1) * 0.4] : p);
    const from = camA[0] ? getComputedStyle(v).transform : null;
    camA.forEach((a) => { try { a.cancel(); } catch {} }); camA = [];
    const k = P.map((p, n) => ({ transform: `translate(${(p[0] * W).toFixed(1)}px, ${(p[1] * H).toFixed(1)}px) scale(${(vs * p[2]).toFixed(4)})`, offset: n }));
    if (from && from !== 'none') k[0] = { transform: from, offset: 0 };
    const opt = { duration: Math.max(1500, Math.min(12000, dur)), easing: 'cubic-bezier(.35,0,.25,1)', fill: 'forwards' };
    try { camA.push(v.animate(k, opt)); if (root.classList.contains('noclip')) camA.push(plate.animate(P.map((p, n) => ({ transform: `translate(${(p[0] * W).toFixed(1)}px, ${(p[1] * H).toFixed(1)}px) scale(${p[2]})`, offset: n })), opt)); } catch {}
  }
  function camStop() { camA.forEach((a) => { try { a.cancel(); } catch {} }); camA = []; }

  // l'encre et le papier prennent une nuance de la couleur de la chanson
  function hexRgb(c) { mctx.fillStyle = '#000'; mctx.fillStyle = c || '#000'; const h = mctx.fillStyle; if (h[0] === '#') return [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)); const m = h.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; }
  const mix = (a, b, t) => '#' + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, '0')).join('');
  function tint() {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--c1').trim(); if (c === inkKey) return; inkKey = c;   // la couleur arrive parfois après le titre : on suit
    const c1 = hexRgb(c);
    INK = mix([6, 6, 8], c1, 0.12); PAPER = mix([238, 237, 232], c1, 0.08);
    const lum = (0.3 * c1[0] + 0.59 * c1[1] + 0.11 * c1[2]) / 255; ACC = lum < 0.5 ? mix(c1, [255, 255, 255], 0.5 - lum) : mix(c1, [0, 0, 0], 0);
    root.style.setProperty('--ink', INK); root.style.setProperty('--paper', PAPER);
  }

  // ---------- les lettres découpées ----------
  function koSvg(lines, tone, inv, out, fill) {
    const W = innerWidth, H = innerHeight, id = 'edM' + (++koN), n = lines.length;
    mctx.font = `700 100px ${KOF}`;
    const wmax = Math.max(1, ...lines.map((s) => mctx.measureText(s).width));
    const fs = Math.min(100 * W * 0.9 / wmax, H * (n > 1 ? 0.62 : 0.66) / (n * 0.84 + 0.16));
    const lh = fs * 0.84, capH = fs * 0.72, blockH = (n - 1) * lh + capH, top = H * 0.47 - blockH / 2;
    const txt = (fill, extra) => lines.map((s, k) => `<text x="${(W / 2).toFixed(1)}" y="${(top + k * lh + capH).toFixed(1)}" text-anchor="middle" font-family="${KOF}" font-weight="700" font-size="${fs.toFixed(1)}" fill="${fill}" ${extra}>${esc2(s)}</text>`).join('');
    const bg = fill || (tone === 'paper' ? PAPER : INK);
    if (out) {   // un point bien dans une lettre, près du centre : c'est là que la caméra plonge
      const k = fctx.canvas.width / W; fctx.clearRect(0, 0, 192, 108); fctx.fillStyle = '#fff'; fctx.textAlign = 'center'; fctx.font = `700 ${(fs * k).toFixed(2)}px ${KOF}`;
      lines.forEach((s2, j) => fctx.fillText(s2, W / 2 * k, (top + j * lh + capH) * k));
      const d = fctx.getImageData(0, 0, 192, 108).data, cx = 96, cy = (top + blockH / 2) * k; let best = 1e9, bx = cx, by = cy;
      for (let y = 1; y < 107; y++) for (let x = 1; x < 191; x++) { const o = (y * 192 + x) * 4; if (d[o] > 200 && d[o - 4] > 200 && d[o + 4] > 200 && d[o - 768] > 200 && d[o + 768] > 200) { const e = (x - cx) ** 2 + (y - cy) ** 2; if (e < best) { best = e; bx = x; by = y; } } }
      out.x = bx / k; out.y = by / k;
    }
    const on = inv ? '#000' : '#fff', off = inv ? '#fff' : '#000';   // inversé : l'encre seulement dans les lettres, le clip tout autour
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${on}"/>${txt(off, '')}</mask></defs>`
      + `<rect width="${W}" height="${H}" fill="${bg}" mask="url(#${id})"/></svg>`;   // pas de contour : la police variable laisse voir ses tracés internes
  }
  const blank = (tone) => `<svg viewBox="0 0 10 10" preserveAspectRatio="none"><rect width="10" height="10" fill="${tone === 'paper' ? PAPER : INK}"/></svg>`;
  function koSet(sh, lines, slam) {
    if (sh.idea && sh.idea !== 'ko') {   // la phrase a son idée : le mot chanté la nourrit
      sh.lines = lines;
      if (sh.idea === 'marq' || sh.idea === 'inv') { if (lines) setCard(sh, sh.idea === 'inv' ? 'acc' : 'marq', slam); else if (!sh.card) setCard(sh, 'blank', false); }
      else if (!sh.card) setCard(sh, sh.idea, false);
      return;
    }
    const ko = sh.el.querySelector('.ko'); sh.lines = lines; sh.focus = sh.focus || {};
    ko.innerHTML = lines ? koSvg(lines, sh.tone, sh.inv, sh.focus) : blank(sh.tone);
    sh.el.classList.toggle('inv', !!(lines && sh.inv));
    if (slam) try { ko.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 190, easing: 'cubic-bezier(.12,.9,.3,1)' }); } catch {}
  }
  // ---------- le montage au coup : une carte par coup de basse ----------
  const WORDCARD = new Set(['ko', 'inv', 'acc', 'marq']);
  const fillOf = (tone) => (tone === 'paper' ? PAPER : INK), hairOf = (tone) => (tone === 'paper' ? 'rgba(12,12,15,.4)' : 'rgba(255,255,255,.4)');
  function holesSvg(tone, shapes, hair) {
    const W = innerWidth, H = innerHeight, id = 'edM' + (++koN);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${shapes.replace(/FILL/g, '#000')}</mask></defs><rect width="${W}" height="${H}" fill="${fillOf(tone)}" mask="url(#${id})"/>${hair ? shapes.replace(/fill="FILL"/g, `fill="none" stroke="${hairOf(tone)}"`) : ''}</svg>`;
  }
  function gridSvg(tone, sh) {   // le clip vu par une mosaïque : une case de plus s'ouvre à chaque coup
    const W = innerWidth, H = innerHeight, C = 4, Rr = 3, x0 = W * .05, y0 = H * .05, gw = W * .9, gh = H * .74, g = W * .012, cw = (gw - g * (C - 1)) / C, ch = (gh - g * (Rr - 1)) / Rr;
    if (!sh.order) { sh.order = []; for (let r = 0; r < Rr; r++) for (let c = 0; c < C; c++) sh.order.push([c, r]); for (let j = sh.order.length - 1; j > 0; j--) { const q = Math.floor(Math.random() * (j + 1)); [sh.order[j], sh.order[q]] = [sh.order[q], sh.order[j]]; } }
    const cells = sh.order.slice(0, Math.min(sh.order.length, 1 + (sh.k || 0)));
    return holesSvg(tone, cells.map(([c, r]) => `<rect x="${(x0 + c * (cw + g)).toFixed(1)}" y="${(y0 + r * (ch + g)).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" fill="FILL"/>`).join(''), true);
  }
  function irisSvg(tone, o) {   // un rond, qui bat avec la basse
    const W = innerWidth, H = innerHeight, cx = W * [.3, .5, .7][Math.floor(Math.random() * 3)], cy = H * .44, r = H * .17; o.x = cx; o.y = cy;   // petit au départ : il grandit à chaque coup
    return holesSvg(tone, `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="FILL"/>`, true);
  }
  function marqHtml(text, tone) {   // le mot en bandes qui défilent, le clip dans les lettres
    const W = innerWidth, H = innerHeight, rows = isTall() ? 6 : 4, rh = H / rows, fs = rh * 0.98, unitTxt = text + '\u2002';
    mctx.font = `700 ${fs.toFixed(1)}px ${KOF}`; const unit = Math.max(40, mctx.measureText(unitTxt).width), reps = Math.ceil((W + unit) / unit) + 1, tw = unit * reps;
    let h = '';
    for (let k = 0; k < rows; k++) {
      const id = 'edM' + (++koN), y = (rh * 0.5 + fs * 0.36).toFixed(1);
      const txt = Array.from({ length: reps }, (_, j) => `<text x="${(j * unit).toFixed(1)}" y="${y}" font-family="${KOF}" font-weight="700" font-size="${fs.toFixed(1)}" fill="#000">${esc2(text)}</text>`).join('');
      h += `<div class="mq" style="top:${(k * rh).toFixed(1)}px;height:${Math.ceil(rh) + 1}px"><div class="mqi" data-u="${unit.toFixed(1)}" data-r="${k % 2}" style="width:${tw.toFixed(0)}px"><svg width="${tw.toFixed(0)}" height="${Math.ceil(rh) + 1}" viewBox="0 0 ${tw.toFixed(0)} ${Math.ceil(rh) + 1}"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${tw.toFixed(0)}" height="${Math.ceil(rh) + 1}"><rect width="100%" height="100%" fill="#fff"/>${txt}</mask></defs><rect width="100%" height="100%" fill="${fillOf(tone)}" mask="url(#${id})"/></svg></div></div>`;
    }
    return h;
  }
  function setCard(sh, type, slam) {
    const ko = sh.el.querySelector('.ko'), L = sh.lines;
    if (type === 'blank') { sh.card = 'blank'; ko.innerHTML = blank(sh.tone); sh.focus = {}; sh.el.classList.remove('inv'); return; }
    if (WORDCARD.has(type) && !L) type = 'grid';
    sh.card = type; ko.getAnimations().forEach((a) => a.cancel()); ko.style.transformOrigin = ''; sh.focus = {};
    if (type === 'ko') ko.innerHTML = koSvg(L, sh.tone, false, sh.focus);
    else if (type === 'inv') ko.innerHTML = koSvg(L, sh.tone, true, null);
    else if (type === 'acc') ko.innerHTML = koSvg(L, sh.tone, true, null, ACC);   // les lettres dans la couleur de la chanson
    else if (type === 'grid') ko.innerHTML = gridSvg(sh.tone, sh);
    else if (type === 'iris') { const o = {}; ko.innerHTML = irisSvg(sh.tone, o); ko.style.transformOrigin = `${o.x.toFixed(0)}px ${o.y.toFixed(0)}px`; }
    else if (type === 'marq') {
      ko.innerHTML = marqHtml(L.join(' '), sh.tone);
      ko.querySelectorAll('.mqi').forEach((m) => { const u = +m.dataset.u; try { m.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-u}px)` }], { duration: Math.max(900, u / (innerWidth * 0.55) * 1000), iterations: Infinity, direction: m.dataset.r === '1' ? 'reverse' : 'normal' }); } catch {} });
    }
    sh.el.classList.toggle('inv', type === 'inv' || type === 'acc' || type === 'marq');   // la légende passe sur le clip : en blanc
    if (slam) try { ko.animate([{ transform: `scale(${type === 'iris' ? 1.3 : type === 'grid' ? 1.08 : 1.16})` }, { transform: 'scale(1)' }], { duration: type === 'iris' ? 240 : 190,   // jamais sous 1 : le calque doit toujours couvrir l'écran
 easing: 'cubic-bezier(.12,.9,.3,1)' }); } catch {}
  }

  const upper = (s) => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLocaleUpperCase('fr');   // sans la ponctuation autour du mot
  function koLines(words) {   // un ou deux mots : une ligne ; plus long (le titre) : deux lignes équilibrées
    const s = words.map(upper).filter(Boolean); if (!s.length) s.push('…');
    if (s.length <= 2 || s.join(' ').length <= 11) return [s.join(' ')];
    let best = 1, bd = 1e9; for (let k = 1; k < s.length; k++) { const d = Math.abs(s.slice(0, k).join(' ').length - s.slice(k).join(' ').length); if (d < bd) { bd = d; best = k; } }
    return [s.slice(0, best).join(' '), s.slice(best).join(' ')];
  }

  // ---------- les plans ----------
  const wsp = (w, n, hero) => `<span class="w${n === hero ? ' hero' : ''}" data-n="${n}"><span class="i">${esc2(w)}</span></span>`;
  function newShot(kind, tone, line) {
    const el = document.createElement('div'); el.className = 'shot ' + kind + (tone === 'paper' ? ' paper' : '');
    return { el, kind, tone, line, at: performance.now(), shown: 0, gi: 0 };
  }
  function shotKo(line, title) {
    const sh = newShot('ko', title ? 'ink' : line.tone, line);
    const capWords = title ? [] : line.words.map((x) => x.w);
    sh.el.innerHTML = `<div class="ko"></div><div class="cap">${title ? `<span class="c on">${esc2(title.sub)}</span>` : capWords.map((w, n) => `<span class="c" data-n="${n}">${esc2(w)}</span>`).join(' ')}</div>`;
    sh.title = title; sh.idea = title ? title.idea || '' : (line && line.idea) || ''; sh.k = 0;
    if (title) sh.lines = koLines(title.words);
    return sh;
  }
  const LAYOUT = {   // le trou (gauche, haut, droite, bas) et la place du texte, en parts de l'écran
    R: { hole: [.5, .12, .95, .88], tb: [.05, .1, .46, .9], al: '' },
    L: { hole: [.05, .12, .5, .88], tb: [.54, .1, .95, .9], al: 'right' },
    TOP: { hole: [.05, .07, .95, .6], tb: [.05, .64, .95, .94], al: '' },
    LOW: { hole: [.05, .4, .95, .93], tb: [.05, .06, .95, .37], al: '' },
    STRIP: { hole: [.37, 0, .63, 1], tb: [.04, .12, .35, .88], tb2: [.65, .12, .96, .88], al: 'right' },
  };
  function layoutOf(name) {
    if (!isTall()) return LAYOUT[name] || LAYOUT.R;
    const b = innerWidth * 9 / 16 / innerHeight / 2;   // en hauteur : le clip est une bande au milieu, le texte au-dessus
    return { hole: [.03, .5 - b, .97, .5 + b], tb: [.07, .06, .93, .5 - b - .03], al: '' };
  }
  function place(sh, name) {
    const Lo = layoutOf(name), W = innerWidth, H = innerHeight, [x1, y1, x2, y2] = Lo.hole.map((v, k) => v * (k % 2 ? H : W));
    const P = sh.el.querySelectorAll('.pn'), rects = [[0, 0, W, y1], [0, y2, W, H - y2], [0, y1, x1, y2 - y1], [x2, y1, W - x2, y2 - y1]];
    rects.forEach((r, k) => { const s = P[k].style; s.left = r[0] + 'px'; s.top = r[1] + 'px'; s.width = Math.max(0, r[2]) + 'px'; s.height = Math.max(0, r[3]) + 'px'; });
    const hs = sh.el.querySelector('.hair').style; hs.left = x1 + 'px'; hs.top = y1 + 'px'; hs.width = (x2 - x1) + 'px'; hs.height = (y2 - y1) + 'px';
    sh.lay = name; sh.hole = [x1, y1, x2, y2];
    return Lo;
  }
  function fitTb(tb, r) {
    const W = innerWidth, H = innerHeight, bw = (r[2] - r[0]) * W, bh = (r[3] - r[1]) * H, s = tb.style;
    s.left = r[0] * W + 'px'; s.top = r[1] * H + 'px'; s.width = bw + 'px'; s.height = bh + 'px';
    const chars = Math.max(4, tb.textContent.length);
    let f = Math.min(bh * 0.4, H * 0.2, Math.sqrt(bw * bh / chars) * (tb.classList.contains('cond') ? 1.05 : 0.9));
    s.setProperty('--f', f.toFixed(1) + 'px');
    for (let k = 0; k < 14; k++) {
      const row = tb.firstElementChild, over = tb.scrollHeight > bh + 1 || (row && [...row.children].some((c) => c.offsetWidth > bw + 1));
      if (!over) break; f *= 0.9; s.setProperty('--f', f.toFixed(1) + 'px');
    }
  }
  const TRI = [[.05, .06, .32, .68], [.365, .12, .635, .74], [.68, .06, .95, .68]];
  function triSvg(k, tone) {   // trois fenêtres décalées, qui s'ouvrent au fil de la phrase
    const W = innerWidth, H = innerHeight, id = 'edM' + (++koN), r = TRI.slice(0, k).map((q) => [q[0] * W, q[1] * H, (q[2] - q[0]) * W, (q[3] - q[1]) * H]);
    const holes = r.map((q) => `<rect x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}" width="${q[2].toFixed(1)}" height="${q[3].toFixed(1)}" fill="#000"/>`).join('');
    const hair = r.map((q) => `<rect x="${(q[0] + .5).toFixed(1)}" y="${(q[1] + .5).toFixed(1)}" width="${(q[2] - 1).toFixed(1)}" height="${(q[3] - 1).toFixed(1)}" fill="none" stroke="${tone === 'paper' ? 'rgba(12,12,15,.4)' : 'rgba(255,255,255,.4)'}"/>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${holes}</mask></defs><rect width="${W}" height="${H}" fill="${tone === 'paper' ? PAPER : INK}" mask="url(#${id})"/>${hair}</svg>`;
  }
  function shotWin(line) {
    if (line.lay === 'TRI' && isTall()) line = Object.assign({}, line, { lay: 'TOP' });
    if (line.lay === 'TRI') {
      const sh = newShot('win', line.tone, line), h = line.hero, cls = 'tb ' + (line.serif ? 'serif' : 'cond');
      sh.el.innerHTML = `<div class="ko"></div><div class="${cls}"><div class="row">${line.words.map((x, k) => wsp(x.w, k, h)).join('')}</div></div>`;
      sh.tri = 0; return sh;
    }
    const sh = newShot('win', line.tone, line), Lo0 = layoutOf(line.lay), ws = line.words.map((x) => x.w), h = line.hero;
    const cls = 'tb ' + (line.serif ? 'serif' : 'cond');
    const half = Lo0.tb2 ? Math.ceil(ws.length / 2) : ws.length;
    const row = (a, b) => `<div class="row">${ws.slice(a, b).map((w, k) => wsp(w, a + k, h)).join('')}</div>`;
    sh.el.innerHTML = '<div class="pn"></div><div class="pn"></div><div class="pn"></div><div class="pn"></div><div class="hair"></div>'
      + `<div class="${cls}">${row(0, half)}</div>` + (Lo0.tb2 ? `<div class="${cls}">${row(half, ws.length)}</div>` : '');
    return sh;
  }
  function triSet(sh, k) {
    if (k === sh.tri) return; sh.tri = k; const ko = sh.el.querySelector('.ko'); ko.innerHTML = triSvg(k, sh.tone);
    try { ko.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'cubic-bezier(.12,.9,.3,1)' }); } catch {}
  }
  function winMount(sh, open) {
    if (sh.tri != null) { const k = sh.tri || 1; sh.tri = 0; triSet(sh, k); fitTb(sh.el.querySelector('.tb'), [.05, .77, .95, .96]); return; }
    sh.el.querySelectorAll('.pn, .hair').forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
    const Lo = place(sh, sh.line.lay), tbs = sh.el.querySelectorAll('.tb');
    tbs[0].classList.toggle('right', Lo.al === 'right'); fitTb(tbs[0], Lo.tb);
    if (tbs[1]) { tbs[1].classList.remove('right'); fitTb(tbs[1], Lo.tb2); }
    if (!open) return;
    const [x1, y1, x2, y2] = sh.hole, P = sh.el.querySelectorAll('.pn'), hair = sh.el.querySelector('.hair');
    const o = { duration: 420, easing: 'cubic-bezier(.7,0,.2,1)' };
    try {
      if ((y2 - y1) / innerHeight < 0.95) {   // la fenêtre s'ouvre d'un trait horizontal
        const d = (y2 - y1) / 2;
        P[0].animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], o); P[1].animate([{ transform: `translateY(${-d}px)` }, { transform: 'none' }], o);
        hair.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], o);
      } else {                                  // une colonne : elle s'ouvre d'un trait vertical
        const d = (x2 - x1) / 2;
        P[2].animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], o); P[3].animate([{ transform: `translateX(${-d}px)` }, { transform: 'none' }], o);
        hair.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], o);
      }
    } catch {}
  }
  function shotFull(line) {
    const sh = newShot('full', 'ink', line), ws = line.words.map((x) => x.w);
    sh.el.innerHTML = `<div class="sub"><div class="row">${ws.map((w, k) => wsp(w, k, line.hero)).join('')}</div></div>`;
    return sh;
  }
  function fullMount(sh) {
    const sub = sh.el.querySelector('.sub'), bw = innerWidth * 0.67; let f = Math.min(7, 7 * Math.sqrt(40 / Math.max(20, sub.textContent.length)));
    sub.style.setProperty('--f', f.toFixed(2) + 'vh');
    for (let k = 0; k < 8 && sub.scrollHeight > innerHeight * 0.4; k++) sub.style.setProperty('--f', (f *= 0.9).toFixed(2) + 'vh');
    void bw;
  }

  // ---------- passer d'un plan à l'autre ----------
  function wipe() {   // volets d'encre qui balaient l'écran
    [...bars.children].forEach((b, k) => { try { b.animate([{ transform: 'translateX(-101%)' }, { transform: 'translateX(0)', offset: 0.45 }, { transform: 'translateX(101%)' }], { duration: 520, delay: k * 28, easing: 'cubic-bezier(.65,0,.35,1)' }); } catch {} });
  }
  function flash(a) { try { flashEl.animate([{ opacity: a }, { opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' }); } catch {} }
  function swap(next, how) {
    const old = shot; shot = next;
    if (next) {
      box.insertBefore(next.el, old && old.el.parentNode === box ? old.el : null);
      root.dataset.k = next.kind;
      if (next.kind === 'win') winMount(next, how !== 'flip');
      else if (next.kind === 'full') fullMount(next);
      else if (next.kind === 'ko') { if (next.title) { const tl = koLines(next.title.words); next.lines = null; koSet(next, tl, true); if (next.idea === 'iris' || next.idea === 'grid') setCard(next, next.idea, true); } else koSet(next, null, false); }
    } else root.dataset.k = '';
    if (!old) return;
    if (how === 'cut' && old.kind === 'ko' && old.lines && old.focus && old.focus.x != null && (!next || next.kind !== 'ko' || old.title || beatN % 2)) {
      const ko = old.el.querySelector('.ko'), cap = old.el.querySelector('.cap');
      ko.getAnimations().forEach((a) => a.cancel()); ko.style.transformOrigin = `${old.focus.x.toFixed(0)}px ${old.focus.y.toFixed(0)}px`;
      try { ko.animate([{ transform: 'scale(1)' }, { transform: 'scale(30)' }], { duration: 380, easing: 'cubic-bezier(.55,0,.85,.35)', fill: 'forwards' }); } catch {}
      try { cap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }); } catch {}
      setTimeout(() => old.el.remove(), 390); return;
    }
    if (how === 'fire' && old.kind === 'ko' && window.EdFire && EdFire.play({ out: old.el.querySelector('.ko'), dur: 1100, lite: LITE })) { setTimeout(() => old.el.remove(), 950); return; }
    old.el.remove();
    if (how === 'wipe') wipe();
  }

  // ---------- les mots, à l'heure de la voix ----------
  function slide(i, d) { try { i.animate([{ transform: 'translateY(140%)' }, { transform: 'translateY(0)' }], { duration: d, easing: EASE_IN, fill: 'forwards' }); } catch {} }
  function wordsUntil(sh, t) {
    const line = sh.line; if (!line) return;
    if (sh.kind === 'ko') {
      const caps = sh.el.querySelectorAll('.cap .c');
      for (; sh.shown < line.words.length && line.words[sh.shown].t - 40 <= t; sh.shown++) {
        const n = sh.shown; if (caps[n]) caps[n].classList.add('on');
      }
      for (; sh.gi < line.groups.length && line.groups[sh.gi].t - 40 <= t; sh.gi++) {
        const g = line.groups[sh.gi], isHero = line.kind === 'hold' && g.idx.includes(line.hero);
        koSet(sh, koLines(isHero ? [line.words[line.hero].w] : g.words), true);
        if (isHero) {   // le mot fort : il grossit tant que la voix le tient
          const n = line.hero, hold = Math.max(700, Math.min(5000, line.end - line.words[n].t - 300));
          try { sh.el.querySelector('.ko svg').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: hold, delay: 190, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }); } catch {}
          if (line.motif && line.motif !== 'fire' && window.Motif) { const cs = getComputedStyle(document.documentElement); try { Motif.play(mo, line.motif, { dur: Math.max(1400, Math.min(2800, hold)), bpm: bpm || 100, lite: LITE, c1: cs.getPropertyValue('--c1').trim(), c2: cs.getPropertyValue('--c2').trim() }); } catch {} }
        }
      }
      return;
    }
    for (; sh.shown < line.words.length && line.words[sh.shown].t - 60 <= t; sh.shown++) {
      const w = sh.el.querySelector(`.w[data-n="${sh.shown}"]`); if (!w) continue;
      const x = line.words[sh.shown];
      slide(w.firstElementChild, Math.max(160, Math.min(320, x.d * 0.8)));
    }
    if (sh.tri != null) triSet(sh, Math.min(3, 1 + Math.floor((sh.shown - 1) * 3 / Math.max(1, line.words.length))));
  }
  function shotFor(line) {
    if (line.kind === 'win') return shotWin(line);
    if (line.kind === 'full') return shotFull(line);
    return shotKo(line);
  }
  function titleShot() {
    const words = (st.title || '').replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
    return shotKo(null, { words: words.length ? words : ['Onda'], sub: st.artist || '' });
  }

  // ---------- le rythme ----------
  function punch(el, k, ms) { try { el.animate([{ scale: String(k) }, { scale: '1' }], { duration: ms || 190, easing: 'cubic-bezier(.1,.9,.3,1)' }); } catch {} }
  function onBeat(now) {
    beatN++;
    const line = shot && shot.line, ch = !!(line && line.chorus);
    const loud = typeof volNow !== 'undefined' && volNow > volAvg * 1.25, huge = typeof volNow !== 'undefined' && volNow > volAvg * 1.6;
    const hi = ch || loud;
    if (!shot || shot.kind === 'full') { punch($e('vid'), hi ? 1.09 : 1.045); return; }
    if (shot.kind === 'ko' && shot.card === 'iris' && now - (shot.kAt || 0) > 260) {   // l'iris s'ouvre d'un cran à chaque coup, jusqu'à tout montrer
      shot.kAt = now; shot.k++; const ko = shot.el.querySelector('.ko'), sc = Math.min(9, 1 + shot.k * 0.42);
      try { ko.getAnimations().forEach((a) => a.cancel()); ko.animate([{ transform: `scale(${(sc - 0.42).toFixed(2)})` }, { transform: `scale(${sc.toFixed(2)})` }], { duration: 170, easing: 'cubic-bezier(.12,.9,.3,1)', fill: 'forwards' }); } catch {}
      return;
    }
    if (shot.kind === 'ko' && shot.card === 'grid' && now - (shot.kAt || 0) > 260) {   // une case de plus
      shot.kAt = now; shot.k++; const ko = shot.el.querySelector('.ko'); ko.innerHTML = gridSvg(shot.tone, shot);
      try { ko.animate([{ transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'cubic-bezier(.12,.9,.3,1)' }); } catch {}
      return;
    }
    if (shot.kind === 'ko') {
      punch(shot.el.querySelector('.ko'), hi ? 1.05 : 1.025, 170); if (huge && ch) flash(0.14); return;
    }
    // fenêtre : sur les refrains, elle saute de l'autre côté tous les deux coups ; sinon le clip frappe dans son cadre
    if (hi && beatN % 2 === 0 && now - shot.at > 500 && (shot.lay === 'R' || shot.lay === 'L') && !isTall()) {
      shot.line = Object.assign({}, shot.line, { lay: shot.lay === 'R' ? 'L' : 'R' }); shot.at = now; winMount(shot, false); punch($e('vid'), 1.06);
    } else punch($e('vid'), hi ? 1.08 : 1.04);
  }
  function beatTick(now) {   // sur les coups de basse vraiment entendus
    if (typeof lastBeat === 'undefined' || lastBeat === seenBeat) return;
    const fresh = now - lastBeat < 120, gap = lastBeat - gridAt; seenBeat = lastBeat;
    if (!fresh || gap < 260) return;
    gridAt = lastBeat; onBeat(now);
  }

  // ---------- la boucle ----------
  function clipLive() { try { return document.body.classList.contains('video') && player && playerOk && player.getPlayerState() === 1; } catch { return false; } }
  function plateImg() {
    const mine = typeof edPrep !== 'undefined' && edPrep && edPrep.key && edPrep.key.startsWith((st.title || '') + '|' + (st.artist || '') + '|');
    const u = (mine && (edPrep.imgs.photo || edPrep.imgs.cover)) || (typeof currentImg === 'function' ? artBig(currentImg()) : '');
    if (u && plate._u !== u) { plate._u = u; plate.style.backgroundImage = `url("${u}")`; }
  }
  let titleN = 0;
  function showTitle(now) { tint(); const ts = titleShot(); if (shot) { ts.idea = ['grid', 'marq', 'iris'][titleN++ % 3]; } swap(ts, shot ? 'wipe' : 'cut'); titleUntil = now + 2600; camGo('pull', 5000); }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - clipT > 500) { clipT = now; tint(); root.classList.toggle('noclip', !clipLive()); if (root.classList.contains('noclip')) plateImg(); prepare(); }
    if (!plan) return;
    if (plan.src !== lyr) { prepare(); if (plan.src !== lyr && shot && shot.line) { swap(null, 'cut'); cur = -1; } return; }
    if (shownKey !== plan.key) { inkKey = ''; shownKey = plan.key; cur = -1; tSm = null; showTitle(now); }
    const t = clock(now); if (t == null) return;
    const L = plan.lines;
    if (!userPaused) beatTick(now);
    let k = cur >= 0 && cur < L.length && L[cur].t - 150 <= t ? cur : -1;
    if (k >= 0) { while (k + 1 < L.length && L[k + 1].t - 150 <= t) k++; }
    else { for (let j = 0; j < L.length && L[j].t - 150 <= t; j++) k = j; }
    if (k !== cur) {
      const prev = cur >= 0 ? L[cur] : null, line = k >= 0 ? L[k] : null, jump = !prev || !line || k < cur || k > cur + 2;
      cur = k;
      if (line && t < line.end) {
        const how = prev && prev.motif === 'fire' && !jump ? 'fire' : line.cut && !jump ? 'wipe' : 'cut';
        swap(shotFor(line), how);
        if (line.chorus && !(prev && prev.chorus) && !jump) flash(0.4);   // le refrain arrive
        camGo(line.shot, line.end - line.t + 800);
      }
    }
    // entre deux phrases : un long silence ramène le titre découpé ; il s'en va juste avant la voix
    const nxt = L[cur + 1] || null, line = cur >= 0 ? L[cur] : null;
    const lineOver = !line || (t > line.end - 150) || (t > line.words[line.words.length - 1].t + line.words[line.words.length - 1].d + 2200);
    if (lineOver && shot && !shot.title && (!nxt || nxt.t - t > 4200) && (cur >= 0 || t > 1200)) showTitle(now);
    if (shot && shot.title && now > titleUntil && nxt && nxt.t - t < 900 && cur >= 0 && L[cur].end <= t) { /* la phrase suivante arrive : elle remplace le titre à son heure */ }
    if (shot && shot.line) wordsUntil(shot, t);
  }

  function start() {
    build(); if (on) return; on = true;
    document.body.classList.add('ed2');
    try { edCamStop(); } catch {}
    prepare(); tSm = null; cur = -1; box.innerHTML = ''; mo.innerHTML = ''; shot = null; shownKey = plan ? plan.key : '';
    plateImg(); root.classList.toggle('noclip', !clipLive());
    showTitle(performance.now());
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!on) return; on = false;
    cancelAnimationFrame(raf); raf = 0; camStop();
    document.body.classList.remove('ed2');
    if (box) box.innerHTML = ''; if (mo) mo.innerHTML = ''; shot = null; cur = -1;
  }
  function beat() {}
  addEventListener('resize', () => { if (!on || !shot) return; if (shot.kind === 'win') winMount(shot, false); else if (shot.kind === 'ko' && shot.title) koSet(shot, koLines(shot.title.words), false); });
  setInterval(() => { if (!on) prepare(); }, 1000);
  return { start, stop, beat, prepare, get on() { return on; }, get beats() { return beatN; }, get plan() { return plan; }, get shot() { return shot; } };
})();
