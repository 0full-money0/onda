// volta — l'edit : quand tu ne touches plus à rien, les paroles deviennent un montage animé, au mot près.
// Quatre styles (Karaoké, Affiche, Métro, Code) ; « Auto » choisit selon la chanson, au hasard parmi ceux qui lui vont.
// Règles : jamais d'écran vide (l'accueil montre le titre et compte jusqu'à la 1re ligne) ; une ligne reste
// jusqu'à ce que la suivante arrive (pas de trou entre deux phrases) ; seulement transform et opacity en mouvement.
'use strict';
(() => {
  const ED = V.edit = { actif: false };
  const L = V.lecture, $ = V.$;
  const AVANCE = 90;   // la ligne entre 90 ms avant d'être chantée : son entrée est finie quand la voix arrive

  // ---------- la scène ----------
  const racine = $('#edit');
  racine.innerHTML = '<canvas id="edFond" width="480" height="300"></canvas><div id="edVoile"></div><div id="edScene"></div>' +
    '<div id="edAccueil"><div class="t"></div><div class="a"></div><div class="points"><i></i><i></i><i></i></div></div>' +
    '<div id="edMarque" class="marque"><span>volta</span><sup>A</sup></div><div id="edInfo"></div>';
  let scene = $('#edScene'); scene.classList.add('ed-scene');
  const accueil = $('#edAccueil'), points = V.$$('#edAccueil .points i');

  // ---------- le fond : photo de l'artiste (sinon la pochette) en deux tons ----------
  const photos = new Map();
  async function photoArtiste(nom) {
    const a = V.artistePrincipal(nom);
    if (!a) return null;
    if (photos.has(a)) return photos.get(a);
    let url = null;
    try {
      const r = await V.web(`https://api.deezer.com/search/artist?q=${encodeURIComponent(a)}&limit=3`);
      const x = (r.data || []).find((d) => V.plier(d.name) === V.plier(a));
      if (x && x.picture_xl && !/\/artist\/\/|images\/artist\/\//.test(x.picture_xl)) url = x.picture_xl;
    } catch {}
    photos.set(a, url);
    return url;
  }
  function cuireFond(img) {
    const c = $('#edFond'), x = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height;
    const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
    x.drawImage(img, (W - w) / 2, (H - h) / 2.6, w, h);
    const p = V.fond.couleurs || { fond: [28, 18, 38], accent: [233, 185, 73], accent2: [127, 184, 216] };
    const d = x.getImageData(0, 0, W, H), a = d.data;
    const bas = p.fond.map((v) => v * 0.5), haut = p.accent.map((v, i) => v * 0.32 + p.fond[i] * 0.45);
    for (let i = 0; i < a.length; i += 4) {
      const l = Math.pow((a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255, 1.15);
      a[i] = bas[0] + (haut[0] - bas[0]) * l; a[i + 1] = bas[1] + (haut[1] - bas[1]) * l; a[i + 2] = bas[2] + (haut[2] - bas[2]) * l;
    }
    x.putImageData(d, 0, 0);
  }
  async function poserFond(p) {
    const c = $('#edFond'); c.getContext('2d').clearRect(0, 0, c.width, c.height);
    let src = await photoArtiste(p.artiste);
    if (!src) src = V.$('#pochetteImg').src || '';
    if (!src) return;
    try { const img = await V.image(src); if (ED.piste === p) cuireFond(img); } catch {}
  }

  // ---------- outils de mise en page ----------
  const PETITS = new Set('a an the of to in on at by for and or but with my your our me you i it is be as so de du des la le les un une et ou en au aux à a y ce se sa son ses ma mon mes ta ton tes que qui ne pas je tu il on nous vous ils elle elles'.split(' '));
  const petit = (w) => PETITS.has(V.plier(w).replace(/'/g, '')) || V.plier(w).length <= 1;
  const mesure = document.createElement('canvas').getContext('2d');
  const largeur = (txt, police) => { mesure.font = police; return mesure.measureText(txt).width; };
  const hasard = (n) => Math.floor(Math.random() * n);
  const couleurRime = (lettre) => {
    const p = V.fond.couleurs; if (!p) return 'var(--accent)';
    const i = Math.max(0, (lettre || 'A').charCodeAt(0) - 65) % 4;
    return [V.fond.hex(p.accent), V.fond.hex(p.accent2), V.fond.hex(p.encre), V.fond.hex(p.accent.map((v, k) => (v + p.accent2[k]) / 2))][i];
  };
  const sortir = (el, vers, ms = 200) => {
    if (!el) return;
    el.animate([{ opacity: 1, transform: getComputedStyle(el).transform === 'none' ? 'none' : getComputedStyle(el).transform }, { opacity: 0, transform: vers }], { duration: ms, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = () => el.remove();
  };

  // =============================== KARAOKÉ NET ===============================
  const karaoke = {
    monter() { this.cur = null; this.fant = null; },
    ligne(i, par) {
      const l = par.lignes[i];
      const sorties = ['translateY(-80%)', 'translateY(-50%) scale(1.35)', 'translate(-12vw, -50%)', 'translateY(-50%) rotateX(80deg)'];
      sortir(this.cur, sorties[hasard(sorties.length)], 200);
      if (this.fant) { this.fant.remove(); this.fant = null; }
      if (!l || !l.texte) { this.cur = null; return; }
      const d = V.el('div', 'kk');
      l.mots.forEach((w, k) => d.append(V.el('span', 'mot', w.m), k < l.mots.length - 1 ? ' ' : ''));
      scene.append(d);
      d.style.transform = 'translateY(-50%)';
      const entrees = ['translateY(-20%)', 'translateY(-50%) scale(.7)', 'translate(10vw, -50%)', 'translateY(-50%) scale(1.25)', 'translateY(-80%)'];
      d.animate([{ opacity: 0, transform: entrees[hasard(entrees.length)] }, { opacity: 1, transform: 'translateY(-50%)' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      this.cur = d; this.ms = V.$$('.mot', d); this.n = -1; this.vif = -1;
      const s = par.lignes.slice(i + 1).find((x) => x.texte);
      if (s && s.t - l.fin < 2500) {
        const f = V.el('div', 'kk fantome', s.texte);
        scene.append(f);
        f.style.transform = `translateY(${d.offsetHeight / 2 + 30}px)`;
        f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 120, fill: 'backwards' });
        this.fant = f;
      }
    },
    mots(i, n, t, l) {
      if (!this.cur) return;
      if (n !== this.n) { this.n = n; this.ms.forEach((m, k) => m.classList.toggle('on', k < n)); }
      const k = n - 1, w = l.mots[k];
      const vif = w && t < w.t + Math.max(w.d, 180) ? k : -1;
      if (vif !== this.vif) { if (this.ms[this.vif]) this.ms[this.vif].classList.remove('vif'); if (this.ms[vif]) this.ms[vif].classList.add('vif'); this.vif = vif; }
    },
    image() {},
    demonter() { scene.textContent = ''; },
  };

  // =============================== AFFICHE ===============================
  const affiche = {
    monter() { this.bloc = null; },
    ligne(i, par) {
      const l = par.lignes[i];
      const sorties = ['translate(-8vw, -50%)', 'translateY(-50%) scale(1.25)', 'translate(0, -90%)', 'translate(8vw, -50%) skewX(-12deg)'];
      sortir(this.bloc, sorties[hasard(sorties.length)], 180);
      this.bloc = null;
      if (!l || !l.texte) return;
      const W = Math.min(innerWidth * 0.64, 1100), Hmax = innerHeight * 0.24;
      // les rangs : chaque rang porte un ou deux gros mots, les petits mots se glissent devant
      const rangs = []; let r = { mots: [], lettres: 0 };
      l.mots.forEach((w, k) => {
        const p = petit(w.m) && l.mots.length > 2;
        if (!p && r.mots.some((x) => !x.p) && (r.lettres + w.m.length > 11 || r.mots.filter((x) => !x.p).length >= 2)) { rangs.push(r); r = { mots: [], lettres: 0 }; }
        r.mots.push({ w, k, p }); if (!p) r.lettres += w.m.length;
      });
      if (r.mots.length) rangs.push(r);
      const gros = l.mots.map((w, k) => ({ k, n: petit(w.m) ? 0 : w.m.length })).sort((a, b) => b.n - a.n);
      const accent = gros[0] ? gros[0].k : -1, contour = rangs.length >= 3 && gros[1] && Math.random() < 0.6 ? gros[1].k : -1;
      const d = V.el('div', 'af ' + ['a-bas', 'a-gauche', 'a-zoom', 'a-tourne'][hasard(4)]);
      const police = (px) => `700 ${px}px Bahnschrift`;
      let hauteur = 0;
      for (const rg of rangs) {
        const div = V.el('div', 'rang');
        const txtGros = rg.mots.filter((x) => !x.p).map((x) => x.w.m.toUpperCase()).join(' ');
        const base = largeur(txtGros || 'X', police(100)) * 0.7 + rg.mots.filter((x) => x.p).reduce((s, x) => s + largeur(x.w.m, `italic 32px Sitka Text`) + 12, 0);
        const taille = Math.min(Hmax, (W / Math.max(1, base)) * 100);
        div.style.fontSize = taille + 'px';
        for (const x of rg.mots) {
          const s = V.el('span', 'w ' + (x.p ? 'petit' : 'gros') + (x.k === accent ? ' bloc' : '') + (x.k === contour ? ' contour' : ''), x.w.m);
          if (x.p) s.style.fontSize = Math.max(18, taille * 0.3) + 'px';
          s.dataset.k = x.k; div.append(s);
        }
        d.append(div); hauteur += taille * 0.84;
      }
      // un pavé de couleur qui complète la composition, et la lettre de rime de la ligne
      const pave = V.el('div', 'af-pave'), cote = hasard(2);
      pave.style.cssText = `width:${40 + hasard(80)}px;height:${hauteur * (0.35 + Math.random() * 0.4)}px;${cote ? 'right' : 'left'}:${cote ? -60 - hasard(60) : -40 - hasard(30)}px;top:${hasard(40)}%`;
      const lettre = V.el('div', 'af-lettre', l.rime || '');
      lettre.style.cssText = `right:-${Math.min(150, hauteur * 0.3)}px;top:-${hauteur * 0.08}px;font-size:${Math.min(160, hauteur * 0.42)}px;color:${couleurRime(l.rime)}`;
      d.append(pave, lettre);
      scene.append(d);
      // chaque rang est ajusté à la largeur du bloc (une seule mesure par ligne)
      V.$$('.rang', d).forEach((rg) => { const k = W / Math.max(1, rg.scrollWidth); if (k < 0.98 || k > 1.02) { const f = Math.min(Hmax, parseFloat(rg.style.fontSize) * k); rg.style.fontSize = f + 'px'; V.$$('.petit', rg).forEach((x) => (x.style.fontSize = Math.max(18, f * 0.3) + 'px')); } });
      // une ligne très longue ne sort jamais de l'écran : le bloc rétrécit pour tenir
      const Hd = d.offsetHeight, ech = Math.min(1, (innerHeight * 0.76) / Math.max(1, Hd));
      d.style.transformOrigin = '0 0';
      d.style.transform = `translateY(${(-Hd * ech / 2).toFixed(1)}px) scale(${ech.toFixed(3)})`;
      pave.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      this.bloc = d; this.ws = V.$$('.w', d); this.n = -1;
    },
    mots(i, n) {
      if (!this.bloc || n === this.n) return;
      this.n = n; this.ws.forEach((s) => s.classList.toggle('on', +s.dataset.k < n));
    },
    image() {},
    demonter() { scene.textContent = ''; },
  };

  // =============================== MÉTRO ===============================
  const metro = {
    monter(par) {
      this.voie = V.el('div', 'mt'); scene.append(this.voie);
      this.st = []; this.x = innerWidth * 0.5; this.y = 0; this.cam = { x: 0, y: 0, vx: 0, vy: 0 }; this.faites = new Set(); this.par = par;
      this.cible = { x: 0, y: 0 };
    },
    poser(i) {
      const par = this.par, l = par.lignes[i];
      if (!l || !l.texte || this.faites.has(i)) return;
      this.faites.add(i);
      const coul = couleurRime(l.rime);
      // la ligne se plie entre deux phrases
      const dy = this.st.length ? (hasard(2) ? 1 : -1) * (60 + hasard(90)) : 0;
      const x0 = this.x + (this.st.length ? 120 : 0), y0 = this.y + dy;
      if (this.st.length) {
        const c = V.el('div', 'mt-trait'), dx = x0 - this.x, len = Math.hypot(dx, dy);
        c.style.cssText = `left:${this.x}px;top:${this.y}px;width:${len}px;background:${coul};transform:rotate(${Math.atan2(dy, dx)}rad)`;
        this.voie.append(c); this.st.push({ i, el: c });
      }
      const nom = V.el('div', 'mt-ligne', `ligne ${l.rime || ''}`); nom.style.cssText = `left:${x0}px;top:${y0 + 40}px;color:${coul}`; this.voie.append(nom); this.st.push({ i, el: nom });
      let x = x0;
      const pas = l.mots.map((w) => Math.max(110, Math.min(260, w.m.length * 19)));
      const trait = V.el('div', 'mt-trait'); trait.style.cssText = `left:${x0}px;top:${y0}px;width:${pas.slice(0, -1).reduce((a, b) => a + b, 0)}px;background:${coul}`; this.voie.append(trait); this.st.push({ i, el: trait });
      l.mots.forEach((w, k) => {
        const s = V.el('div', 'mt-st'); s.style.left = x + 'px'; s.style.top = y0 + 'px'; s.style.color = coul;
        s.append(V.el('div', 'p'), V.el('div', 'nom ' + (k % 2 ? 'bas' : 'haut'), w.m));
        this.voie.append(s); this.st.push({ i, k, el: s, x, y: y0 });
        if (k < l.mots.length - 1) x += pas[k];
      });
      this.x = x; this.y = y0;
    },
    ligne(i, par) {
      this.poser(i); this.poser(i + 1); this.poser(i + 2);
      // on garde peu d'éléments dans la page
      this.st = this.st.filter((s) => (s.i < i - 2 ? (s.el.remove(), false) : true));
      for (const f of this.faites) if (f < i - 2) this.faites.delete(f);
      this.cur = this.st.filter((s) => s.i === i && s.k != null); this.n = -1;
      if (this.cur[0]) this.cible = { x: this.cur[0].x, y: this.cur[0].y };
    },
    mots(i, n) {
      if (!this.cur || n === this.n) return;
      this.n = n; this.cur.forEach((s) => s.el.classList.toggle('on', s.k < n));
      const s = this.cur[Math.max(0, n - 1)]; if (s) this.cible = { x: s.x, y: s.y };
    },
    image(t, dt) {
      // la caméra suit la station chantée, avec un ressort
      const c = this.cam, k = 60, amort = 2 * Math.sqrt(k) * 0.95, h = Math.min(0.05, dt / 1000);
      const tx = innerWidth * 0.4 - this.cible.x, ty = -this.cible.y;
      c.vx += ((tx - c.x) * k - c.vx * amort) * h; c.vy += ((ty - c.y) * k - c.vy * amort) * h;
      c.x += c.vx * h; c.y += c.vy * h;
      this.voie.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
    },
    demonter() { scene.textContent = ''; },
  };

  // =============================== CODE ===============================
  const ident = (w) => V.plier(w).replace(/'/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'x';
  function jetons(l, i) {
    if (!l.texte) return [{ c: 'cd-co', s: '// ♪ instrumental' }];
    const m = l.mots, J = [], mot = (k, c, s) => J.push({ c, s, k }), ponct = (s) => J.push({ c: 'cd-po', s });
    const forme = (l.rime || 'A').charCodeAt(0) % 3;
    if (m.length < 3) { mot(0, 'cd-fn', ident(m[0].m)); ponct('('); if (m[1]) mot(1, 'cd-ch', `"${m[1].m}"`); ponct(');'); return J; }
    if (forme === 1) { J.push({ c: 'cd-mc', s: 'const ' }); mot(0, 'cd-id', ident(m[0].m)); ponct(' = '); mot(1, 'cd-fn', ident(m[1].m)); ponct('('); }
    else if (forme === 2) { J.push({ c: 'cd-mc', s: 'if ' }); ponct('('); mot(0, 'cd-id', ident(m[0].m)); ponct(') '); mot(1, 'cd-fn', ident(m[1].m)); ponct('('); }
    else { mot(0, 'cd-id', ident(m[0].m)); ponct('.'); mot(1, 'cd-fn', ident(m[1].m)); ponct('('); }
    for (let k = 2; k < m.length; k++) {
      if (k === m.length - 1) mot(k, 'cd-ch', `"${m[k].m}"`);
      else { mot(k, 'cd-id', ident(m[k].m)); ponct(k < m.length - 2 ? '.' : ', '); }
    }
    ponct(');');
    return J;
  }
  // Code en 3D : pas de fenêtre. Chaque ligne flotte à sa place dans l'espace, de plus en plus loin ;
  // la caméra vole de l'une à l'autre, et chaque mot arrive en volant vers sa place quand il est chanté.
  const PROF = 760;
  const SYMBOLES = ['{ }', '=>', ';', '()', '[ ]', '//', '&&', '!=', '</>', '++', '::', '0x1f', '?.', '...'];
  let basse = 0, basseLente = 0, coup = 0;
  V.ecouter('son', (x) => {
    basse = x[1]; basseLente += (basse - basseLente) * 0.08;
    if (basse > basseLente * 1.35 + 0.04 && coup <= 0) coup = 1;   // un kick
  });
  const code = {
    monter(par) {
      this.monde = V.el('div', 'cd-monde'); scene.append(this.monde);
      this.lignes = new Map(); this.par = par;
      this.cam = { x: 0, y: 0, z: 0, ry: 0, rz: 0, vx: 0, vy: 0, vz: 0, vr: 0, vrz: 0 }; this.cible = null;
      this.curseur = V.el('span', 'cd-curseur'); this.cote = hasard(2) ? 1 : -1;
    },
    construire(i) {
      if (this.lignes.has(i) || i < 0 || i >= this.par.lignes.length) return;
      const l = this.par.lignes[i], d = V.el('div', 'cd-l');
      d.append(V.el('span', 'no', String(i + 1)));
      let av = null;
      const J = jetons(l, i).map((j) => {
        const e = V.el('span', 'cd-j ' + j.c, j.s);
        const r = (a, b) => (a + Math.random() * (b - a)).toFixed(0);
        e.style.cssText = `--dx:${r(-260, 260)}px;--dy:${r(-160, 160)}px;--dz:${r(300, 700)}px;--rx:${r(-80, 80)}deg;--ry:${r(-60, 60)}deg`;
        d.append(e); const o = { ...j, el: e, av }; if (j.k != null) av = j.k; return o;
      });
      // la place de la ligne : en zigzag, chaque ligne un peu plus loin et tournée
      // quatre façons de poser la ligne suivante : zigzag, plongée droit devant, chute, vrille
      this.cote = -this.cote;
      const mode = hasard(4), z = -i * PROF;
      let x = this.cote * (innerWidth * (0.06 + Math.random() * 0.12)), y = (Math.random() - 0.5) * innerHeight * 0.34;
      let ry = -this.cote * (10 + Math.random() * 14), rx = (Math.random() - 0.5) * 10, rz = 0;
      if (mode === 1) { x = (Math.random() - 0.5) * 80; y = (Math.random() - 0.5) * 60; ry = 0; rx = 0; }
      else if (mode === 2) { y = (this.yPrec || 0) + innerHeight * (0.35 + Math.random() * 0.2); x *= 0.4; ry *= 0.4; rx = -14; }
      else if (mode === 3) { rz = (hasard(2) ? 1 : -1) * (9 + Math.random() * 9); ry *= 0.5; }
      this.yPrec = y;
      d.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, ${z}px) rotateZ(${rz.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg)`;
      this.monde.append(d);
      const deco = [];
      for (let n = 0; n < 5; n++) {
        const g = V.el('span', 'cd-sym', SYMBOLES[hasard(SYMBOLES.length)]);
        const gx = (Math.random() - 0.5) * innerWidth * 1.5, gy = (Math.random() - 0.5) * innerHeight * 1.1, gz = z - 150 - Math.random() * 500;
        g.style.transform = `translate3d(${gx.toFixed(0)}px, ${gy.toFixed(0)}px, ${gz.toFixed(0)}px) rotateY(${(Math.random() * 60 - 30).toFixed(0)}deg)`;
        if (n === 0) g.style.color = couleurRime(l.rime);
        this.monde.append(g); deco.push(g);
      }
      this.lignes.set(i, { d, J, deco, x, y, z, ry, rz, w: d.offsetWidth, h: d.offsetHeight, vus: 0 });
    },
    ligne(i, par) {
      this.construire(i); this.construire(i + 1);
      for (const [k, o] of this.lignes) {
        // au-delà d'une ligne en arrière, elle passerait derrière la caméra : on l'enlève
        if (k < i - 1 || k > i + 1) { o.d.remove(); o.deco.forEach((g) => g.remove()); this.lignes.delete(k); continue; }
        if (k < i) { o.J.forEach((j) => j.el.classList.add('vu')); o.d.classList.add('passe'); }
      }
      if (this.cur) this.cur.d.classList.remove('ici');
      this.cur = this.lignes.get(i); this.fait = -1;
      if (this.cur) {
        const o = this.cur; o.d.classList.add('ici');
        if (!par.lignes[i].texte) o.J.forEach((j) => j.el.classList.add('vu'));
        this.cible = { x: o.x + o.w / 2, y: o.y + o.h / 2, z: o.z + 140, ry: o.ry, rz: o.rz };   // la caméra s'arrête un peu devant la ligne
      }
    },
    mots(i, n, t, l) {
      const o = this.cur; if (!o || !l.texte || n === this.fait) return;
      this.fait = n;
      const k = n - 1;
      let der = null;
      if (this.vif) this.vif.classList.remove('vif');
      const v = o.J.find((j) => j.k === k); this.vif = v ? v.el : null;
      if (this.vif) this.vif.classList.add('vif');
      for (const j of o.J) {
        // la ponctuation part avec le mot d'avant ; ce qui ouvre la ligne (const, if…) avec le 1er mot
        const vu = j.k != null ? j.k <= k : (j.av != null ? j.av <= k : n > 0);
        if (vu) { j.el.classList.add('vu'); der = j.el; }
      }
      if (der && der.nextSibling !== this.curseur) der.after(this.curseur);
    },
    image(t, dt) {
      if (!this.cible) return;
      const c = this.cam, g = this.cible, k = 26, am = 2 * Math.sqrt(k) * 0.9, h = Math.min(0.05, dt / 1000);
      // un léger balancement, pour que l'image ne soit jamais figée
      const bx = Math.sin(t / 2300) * 30, by = Math.cos(t / 3100) * 18;
      c.vx += ((g.x + bx - c.x) * k - c.vx * am) * h; c.x += c.vx * h;
      c.vy += ((g.y + by - c.y) * k - c.vy * am) * h; c.y += c.vy * h;
      if (coup > 0.99) { c.vz -= 260; coup = 0.98; }
      coup = Math.max(0, coup - h * 4);
      c.vz += ((g.z - c.z) * k - c.vz * am) * h; c.z += c.vz * h;
      c.vr += ((g.ry * 0.75 - c.ry) * k - c.vr * am) * h; c.ry += c.vr * h;
      c.vrz += ((g.rz * 0.85 - c.rz) * k - c.vrz * am) * h; c.rz += c.vrz * h;
      const roulis = Math.sin(t / 2700) * 2.2 + c.vx * 0.004 - c.rz;
      this.monde.style.transform = `rotateZ(${roulis.toFixed(2)}deg) rotateY(${(-c.ry).toFixed(2)}deg) translate3d(${(-c.x).toFixed(1)}px, ${(-c.y).toFixed(1)}px, ${(-c.z).toFixed(1)}px)`;
    },
    demonter() { scene.textContent = ''; },
  };

  // =============================== MÉLANGE ===============================
  // Chaque ligne est une composition tirée au hasard : mise en page × arrivée des mots × mise en valeur × sortie
  // × police × mouvement × façon de révéler × mot chanté × plaque de couleur — des centaines de milliers de combinaisons.
  // La police, le mouvement et la façon de révéler tiennent toute une strophe, pour que ça reste lisible et cohérent.
  const tirer = (liste, sauf) => { const l = liste.filter((x) => x !== sauf); return l[hasard(l.length)]; };
  const MX = {
    dispo: ['centre', 'gauche', 'droite', 'diago', 'pile', 'escalier', 'geant', 'eclate', 'bas'],
    entree: ['bas', 'haut', 'zoom', 'recul', 'bascule', 'gauche', 'droite', 'tourne', 'profond', 'vrille', 'ressort', 'pluie', 'chute'],
    accent: ['couleur', 'bloc', 'contour', 'grand', 'barre', 'aucun', 'inverse'],
    sortie: ['translate(-50%, -160%)', 'translate(-50%, -50%) scale(1.7)', 'translate(-50%, -50%) scale(.3)', 'translate(-170%, -50%)', 'translate(70%, -50%) skewX(-20deg)',
      'translate(-50%, -50%) rotate(-14deg) scale(.7)', 'translate(-50%, -50%) perspective(700px) rotateX(85deg)', 'translate(-50%, 60%)', 'translate(-50%, -50%) perspective(700px) rotateY(-80deg)'],
    police: ['titre', 'titre-large', 'serif', 'mono'],
    mouvement: ['zoom', 'derive', 'tourne', 'fixe', 'respire', 'recule'],
    mode: ['reveler', 'allumer'],
    vif: ['couleur', 'saut', 'rien', 'souligne'],
    courbe: ['cubic-bezier(.16,.9,.2,1)', 'cubic-bezier(.3,1.45,.5,1)', 'cubic-bezier(.6,0,.2,1)'],
  };
  const mix = {
    monter() { this.cur = null; this.theme = null; this.dispo = ''; this.entree = ''; this.couche = null; },
    themer() {
      this.theme = { police: tirer(MX.police, this.theme && this.theme.police), mouvement: tirer(MX.mouvement), mode: MX.mode[hasard(2)], majuscules: Math.random() < 0.5 };
    },
    ligne(i, par) {
      const l = par.lignes[i];
      if (this.cur) sortir(this.cur, MX.sortie[hasard(MX.sortie.length)], 220);
      if (this.couche) { const c = this.couche; c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = () => c.remove(); this.couche = null; }
      this.cur = null;
      if (!l || !l.texte) return;
      if (!this.theme || debutStrophe(par.lignes, i)) this.themer();
      const th = this.theme;
      const dispo = this.dispo = tirer(MX.dispo, this.dispo), entree = this.entree = tirer(MX.entree, this.entree);
      const accent = MX.accent[hasard(MX.accent.length)], vif = MX.vif[hasard(MX.vif.length)];
      const plaque = false;   // les plaques de couleur pleine : retirées, pas belles
      // une plaque de couleur pleine derrière la ligne : le texte passe dans la couleur du fond
      if (plaque) {
        const c = V.el('div', 'mx-plaque'); c.style.background = couleurRime(l.rime); scene.append(c); this.couche = c;
        c.animate([{ transform: `scale${hasard(2) ? 'X' : 'Y'}(0)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.7,0,.2,1)' });
      }
      const d = V.el('div', `mx p-${th.police} d-${dispo} e-${entree} a-${accent} v-${vif} m-${th.mode}${th.majuscules ? ' maj' : ''}${plaque ? ' sur-plaque' : ''}`);
      d.style.setProperty('--ez', MX.courbe[hasard(MX.courbe.length)]);
      d.style.setProperty('--rime', couleurRime(l.rime));
      const dedans = V.el('div', 'mx-in mv-' + th.mouvement);
      d.append(dedans);
      const gros = l.mots.map((w, k) => ({ k, n: petit(w.m) ? 0 : w.m.length })).sort((a, b) => b.n - a.n);
      const acc = gros[0] ? gros[0].k : -1;
      const ws = l.mots.map((w, k) => {
        const e = V.el('span', 'mx-w' + (k === acc ? ' acc' : '') + (petit(w.m) ? ' pt' : ''), w.m);
        e.style.setProperty('--k', k);
        dedans.append(e);
        if (dispo !== 'geant' && dispo !== 'eclate' && k < l.mots.length - 1) dedans.append(' ');
        return e;
      });
      // la taille : selon la longueur de la ligne et la mise en page
      const W = innerWidth, H = innerHeight, n = Math.max(6, l.texte.length);
      const base = { centre: 2.3, gauche: 2.6, droite: 2.6, diago: 1.6, pile: 1, escalier: 1.6, geant: 1, eclate: 3, bas: 1.4 }[dispo];
      let fs = (W * 0.8 * base) / (n * 0.52);
      if (dispo === 'pile') fs = (H * 0.8) / (l.mots.length * 0.95);
      if (dispo === 'geant') fs = Math.min(H * 0.32, (W * 0.85) / (Math.max(...l.mots.map((w) => w.m.length)) * 0.55));
      if (dispo === 'eclate') fs = Math.min(H * 0.1, fs);
      fs = Math.max(26, Math.min(H * (dispo === 'geant' ? 0.32 : 0.2), fs));
      d.style.fontSize = fs.toFixed(0) + 'px';
      // les mots posés à la main pour l'éclaté et le diagonal
      if (dispo === 'eclate') {
        const cases = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) cases.push([x, y]);
        for (let a = cases.length - 1; a > 0; a--) { const b = hasard(a + 1); [cases[a], cases[b]] = [cases[b], cases[a]]; }
        ws.forEach((e, k) => { const [x, y] = cases[k % cases.length]; if (x === 2) e.style.right = (6 + Math.random() * 8) + '%'; else e.style.left = (6 + x * 32 + Math.random() * 8) + '%'; e.style.top = (12 + y * 21 + Math.random() * 5) + '%'; e.style.rotate = (Math.random() * 16 - 8).toFixed(1) + 'deg'; });
      }
      if (dispo === 'diago' || dispo === 'escalier') ws.forEach((e, k) => { e.style.marginLeft = dispo === 'diago' ? (k * 0.9).toFixed(1) + 'em' : (k % 2 ? 2.2 : 0) + 'em'; });
      scene.append(d);
      // tout tient dans l'écran : une seule mesure, puis une mise à l'échelle
      let ech = 1;
      if (dispo !== 'eclate') {
        const w = dedans.offsetWidth, h = dedans.offsetHeight, vert = dispo === 'vertical';
        ech = Math.min(dispo === 'geant' ? 1 : 1.7, (W * (vert ? 0.8 : 0.86)) / Math.max(1, vert ? h : w), (H * (vert ? 0.86 : 0.78)) / Math.max(1, vert ? w : h));
      }
      d.style.transform = `translate(-50%, -50%) scale(${ech.toFixed(3)})`;
      this.cur = d; this.ws = ws; this.n = -1; this.v = -1; this.dispo = dispo;
      if (th.mode === 'allumer') d.animate([{ opacity: 0, transform: `translate(-50%, -50%) scale(${(ech * 0.85).toFixed(3)})` }, { opacity: 1, transform: d.style.transform }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    },
    mots(i, n, t, l) {
      if (!this.cur) return;
      if (n !== this.n) { this.n = n; this.ws.forEach((e, k) => e.classList.toggle('on', k < n)); }
      const k = n - 1, w = l.mots[k];
      const v = w && t < w.t + Math.max(w.d, 200) ? k : -1;
      if (v !== this.v) { if (this.ws[this.v]) this.ws[this.v].classList.remove('vif'); if (this.ws[v]) this.ws[v].classList.add('vif'); this.v = v; }
    },
    image() {},
    demonter() { scene.textContent = ''; },
  };

  const STYLES = { karaoke, affiche, metro, code, mix };
  ED.styles = Object.keys(STYLES);

  // ---------- Auto : selon le débit des paroles et l'énergie de la chanson, puis au hasard ----------
  function choisirStyle(par, p) {
    const voulu = V.reglages.style;
    if (STYLES[voulu]) return voulu;
    let syl = 0, sec = 0;
    for (const l of par.lignes) if (l.mots && l.texte) { syl += l.mots.reduce((s, w) => s + Math.max(1, (V.plier(w.m).match(/[aeiouy]+/g) || []).length), 0); sec += Math.max(0.5, (l.chante - l.t) / 1000); }
    const debit = sec ? syl / sec : 3;
    const energie = +(localStorage.getItem('energie:' + L.cle(p)) || 0.5);
    let choix = ['karaoke', 'affiche', 'metro', 'code', 'mix', 'mix'];
    if (debit >= 4.6) choix = ['metro', 'code', 'mix'];
    else if (energie >= 0.56) choix = ['affiche', 'metro', 'mix'];
    else if (energie <= 0.4) choix = ['karaoke', 'code', 'mix'];
    return choix[hasard(choix.length)];
  }

  // ---------- les transitions entre deux styles : seulement transform et opacity ----------
  const enTrain = new Set();
  const TRANSITIONS = {
    zoom(v, n) { v.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }); n.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 140, easing: 'cubic-bezier(.15,.9,.25,1)', fill: 'backwards' }); return 640; },
    fouet(v, n) { const c = hasard(2) ? 1 : -1; v.animate([{ transform: 'none' }, { transform: `translateX(${-110 * c}vw) skewX(${14 * c}deg)` }], { duration: 380, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' }); n.animate([{ transform: `translateX(${110 * c}vw) skewX(${14 * c}deg)` }, { transform: 'none' }], { duration: 420, delay: 90, easing: 'cubic-bezier(.12,.9,.2,1)', fill: 'backwards' }); return 520; },
    chute(v, n) { v.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(70vh) rotate(7deg)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.55,0,.9,.4)', fill: 'forwards' }); n.animate([{ transform: 'translateY(-90vh)' }, { transform: 'none' }], { duration: 520, delay: 120, easing: 'cubic-bezier(.2,1.25,.35,1)', fill: 'backwards' }); return 660; },
    bascule(v, n) { const c = hasard(2) ? 1 : -1; v.animate([{ transform: 'perspective(1200px)', opacity: 1 }, { transform: `perspective(1200px) rotateY(${85 * c}deg)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'forwards' }); n.animate([{ transform: `perspective(1200px) rotateY(${-85 * c}deg)`, opacity: 0 }, { transform: 'perspective(1200px)', opacity: 1 }], { duration: 380, delay: 260, easing: 'cubic-bezier(0,.5,.3,1)', fill: 'backwards' }); return 660; },
    rideau(v, n) {
      const r = V.el('div', 'ed-rideau'), c = hasard(2) ? 1 : -1; scene.before(r); n.style.opacity = 0;
      r.animate([{ transform: `translateX(${-101 * c}%)` }, { transform: 'none' }, { transform: 'none' }, { transform: `translateX(${101 * c}%)` }], { duration: 640, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).onfinish = () => r.remove();
      setTimeout(() => { v.style.opacity = 0; n.style.opacity = 1; }, 300);
      return 640;
    },
    flash(v, n) {
      const f = V.el('div', 'ed-flash'); scene.after(f);
      f.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' }).onfinish = () => f.remove();
      v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
      n.animate([{ transform: 'scale(1.12)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 140, easing: 'cubic-bezier(.15,.9,.25,1)', fill: 'backwards' });
      return 560;
    },
    iris(v, n) {
      const r = V.el('div', 'ed-iris'); scene.after(r);
      r.animate([{ transform: 'translate(-50%, -50%) scale(0)' }, { transform: 'translate(-50%, -50%) scale(1)', offset: 0.5 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.6 }, { transform: 'translate(-50%, -50%) scale(1.05)', opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).onfinish = () => r.remove();
      n.style.opacity = 0; setTimeout(() => { v.style.opacity = 0; n.style.opacity = 1; }, 380);
      return 760;
    },
  };
  let derniereTransition = '', dernierChangement = 0, lignesDepuis = 0, stylePrec = '';
  function changerStyle(par, t) {
    const autres = ED.styles.filter((x) => x !== ED.style && x !== stylePrec);
    if (ED.style !== 'mix' && stylePrec !== 'mix') autres.push('mix', 'mix');   // le Mélange revient souvent
    const nom = autres[hasard(autres.length)];
    const noms = Object.keys(TRANSITIONS).filter((x) => x !== derniereTransition);
    const tr = noms[hasard(noms.length)]; derniereTransition = tr;
    const vieux = scene, neuf = V.el('div', 'ed-scene');
    vieux.after(neuf); scene = neuf; enTrain.add(vieux);
    stylePrec = ED.style; style = STYLES[nom]; ED.style = nom;
    style.monter(par, ED.piste);
    const ms = TRANSITIONS[tr](vieux, neuf);
    setTimeout(() => { vieux.remove(); enTrain.delete(vieux); }, ms + 60);
    dernierChangement = t; lignesDepuis = 0;
  }
  // un début de strophe : après un passage sans voix, un vrai blanc, ou quand les lettres de rime repartent à A
  function debutStrophe(Ls, i) {
    const l = Ls[i], p = Ls[i - 1];
    if (!l || !l.texte || !p) return false;
    if (!p.texte) return true;
    if (l.t - (p.fin || p.t) > 1400) return true;
    return l.rime === 'A' && p.rime && p.rime !== 'A';
  }

  // ---------- la boucle ----------
  let style = null, cur = -2, derniere = 0, raf = 0, accueilVu = null;
  function accueillir(p) {
    $('#edAccueil .t').textContent = V.titrePropre(p.nom);
    $('#edAccueil .a').textContent = p.artiste || '';
    $('#edInfo').textContent = `${V.titrePropre(p.nom)} — ${p.artiste}`;
  }
  function image(now) {
    raf = requestAnimationFrame(image);
    const dt = Math.min(100, now - (derniere || now)); derniere = now;
    const par = ED.paroles; if (!par) return;
    const t = L.position(), Ls = par.lignes;
    const i = V.paroles.ligneA(par, t + AVANCE);
    if (i !== cur) {
      // en Auto, l'edit change de style aux débuts de strophe (ou au plus tard après 8 lignes), jamais deux fois de suite trop vite
      if (ED.auto && cur >= 0 && i > cur) {
        lignesDepuis++;
        if (t - dernierChangement > 9000 && lignesDepuis >= 3 && (debutStrophe(Ls, i) || lignesDepuis >= 8)) changerStyle(par, t);
      }
      cur = i; style.ligne(i, par);
    }
    const l = Ls[i];
    if (l && l.mots) { let n = 0; while (n < l.mots.length && l.mots[n].t <= t) n++; style.mots(i, n, t, l); }
    else if (l) style.mots(i, 0, t, l);
    style.image(t, dt);
    // l'accueil : avant la 1re ligne et pendant les longs passages sans voix, avec trois points qui comptent les 3 dernières secondes
    let suivante = i + 1; while (Ls[suivante] && !Ls[suivante].texte) suivante++;
    const avant = Ls[suivante] ? Ls[suivante].t - t : Infinity;
    const chante = l && l.texte && t < (l.chante || l.t) + 1800;
    const montrer = !chante && avant > 1500;
    if (montrer !== accueilVu) { accueilVu = montrer; accueil.classList.toggle('cache', !montrer); racine.classList.toggle('calme', montrer); }
    const allumes = avant < 3000 ? 3 - Math.floor(avant / 1000) : 0;
    points.forEach((p, k) => p.classList.toggle('on', k < allumes));
  }

  ED.lancer = (pourquoi) => {
    const p = L.piste, par = V.ecoute.paroles;
    if (!p || !par || !par.synchro) { if (pourquoi === 'touche') V.dire('Pas de paroles synchronisées pour ce titre : pas d\'edit.'); return false; }
    if (ED.actif && ED.piste === p) return true;
    ED.arreter(true);
    ED.actif = true; ED.piste = p; ED.paroles = par;
    const nom = choisirStyle(par, p);
    style = STYLES[nom]; ED.style = nom; ED.auto = !STYLES[V.reglages.style];
    stylePrec = ''; lignesDepuis = 0; dernierChangement = L.position();
    for (const v of enTrain) v.remove(); enTrain.clear();
    V.$$('.ed-scene', racine).forEach((x, k) => { if (k) x.remove(); });
    scene = $('.ed-scene', racine) || scene; scene.getAnimations().forEach((a) => a.cancel()); scene.style.opacity = 1;
    scene.textContent = ''; scene.style.opacity = 1; racine.classList.remove('calme'); cur = -2; accueilVu = null;
    style.monter(par, p);
    accueillir(p); poserFond(p);
    document.body.classList.add('veille'); racine.setAttribute('aria-hidden', 'false');
    V.panneau.fermer();
    derniere = 0; raf = requestAnimationFrame(image);
    return true;
  };
  ED.arreter = (silencieux) => {
    if (!ED.actif) return;
    ED.actif = false; cancelAnimationFrame(raf);
    document.body.classList.remove('veille'); racine.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!ED.actif && style) { style.demonter(); style = null; } }, silencieux ? 0 : 500);
  };
  // un nouveau titre pendant l'edit : on remonte l'edit pour lui (ou on le quitte s'il n'a pas de paroles)
  V.sur('paroles', (par) => { if (ED.actif) { ED.arreter(true); if (par && par.synchro) ED.lancer('suite'); } });
  V.sur('couleurs', () => { if (ED.actif && ED.piste) poserFond(ED.piste); });
})();
