// volta — la chanson : les paroles en très grand, la pochette, les commandes et l'onde.
'use strict';
(() => {
  const E = V.ecoute = { paroles: null }, L = V.lecture, M = V.monde, $ = V.$, zone = $('#paroles');

  // ---------- où se tient la pochette, selon ce qu'on regarde ----------
  E.cadrer = () => {
    const W = innerWidth, H = innerHeight, b = document.body.classList;
    if (b.contains('etoffe')) M.cadrer({ ...V.etoffe.cadre(), ry: 0, rx: 0, amp: 0.03, cache: b.contains('tisse') });
    else if (V.vue === 'mur') M.cadrer({ x: 44 + 36, y: H - 58, t: 72, ry: 0, amp: 0.02 });
    else if (b.contains('sansParoles')) M.cadrer({ x: W / 2, y: H * 0.44, t: Math.min(W * 0.5, H * 0.6), ry: 0, rx: 0, amp: 0.034 });
    else M.cadrer({ x: W * 0.768, y: H * 0.445, t: Math.min(W * 0.295, H * 0.52), ry: -0.3, rx: 0.03, amp: 0.034 });
  };

  // ---------- le titre et la pochette ----------
  function poserTitre(p) {
    $('#titre').textContent = p ? V.titrePropre(p.nom) : ''; $('#artiste').textContent = p ? p.artiste || '' : '';
    $('#source').textContent = p && p.source === 'systeme' ? `Suivi depuis ${(p.app || 'une autre app').replace(/\.exe$/i, '').split('!').pop()}` : '';
    for (const [e, d] of [[$('#titre'), 0], [$('#artiste'), 70]]) e.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: d, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }
  let indexAvant = 0;
  async function poserPochette(src, sens) {
    if (!src) { M.pochette(null); return; }
    try {
      const url = L.piste && L.piste.source === 'fichier' && !/^(https?|data|asset):/.test(src) ? V.fichierUrl(`${L.racine}/${src}`) : src, i = await V.image(url), p = L.piste;
      if (!p || (p.pochette || '') !== src) return;
      $('#pochetteImg').src = i.src; M.pochette(i, sens); V.fond.appliquer(i);
      // puis la même en grand, quand la plateforme la propose
      const g = src.replace(/\/300x300(bb)?\./, '/900x900$1.'); if (g === src) return;
      const G = await V.image(g); if (L.piste !== p) return; M.changerImage(G); V.fond.image = G;
    } catch {}
  }

  // ---------- les paroles ----------
  let els = [], haut = [], courante = -2, chantes = -1;
  function poserParoles(par) {
    E.paroles = par; zone.textContent = ''; els = []; courante = -2; chantes = -1; zone.classList.toggle('libre', !!par && !par.synchro); zone.scrollTop = 0;
    document.body.classList.toggle('sansParoles', !!L.piste && !par); E.cadrer();
    if (!par) return;
    if (!par.synchro) { par.lignes.forEach((l) => zone.append(V.el('p', '', l.texte || '\u00a0'))); return; }
    par.lignes.forEach((l) => {
      const d = V.el('div', 'ligne' + (l.texte ? '' : ' pause'));
      if (!l.texte) d.append(V.el('i'), V.el('i'), V.el('i')); else (l.mots || l.texte.split(' ').map((m) => ({ m }))).forEach((w, i, t) => d.append(V.el('span', 'mot', w.m), i < t.length - 1 ? ' ' : ''));
      d.onclick = () => L.aller(l.t); zone.append(d); els.push(d);
    });
    mesurer();
  }
  const mesurer = () => { haut = els.map((e) => e.offsetHeight); placer(courante, true); };
  const PETIT = 0.56;
  function placer(i, net) {
    if (!els.length) return; const H = zone.clientHeight, c = Math.max(0, i), pos = [], ec = 20; pos[c] = i < 0 ? H * 0.5 : H * 0.36;
    for (let k = c + 1; k < Math.min(els.length, c + 9); k++) pos[k] = pos[k - 1] + haut[k - 1] * (k - 1 === i ? 1 : PETIT) + ec + (k - 1 === i ? 10 : 0);
    for (let k = c - 1; k >= Math.max(0, c - 6); k--) pos[k] = pos[k + 1] - haut[k] * PETIT - ec;
    els.forEach((e, k) => {
      const y = pos[k], vu = y != null && y > -260 && y < H + 120, etait = e.classList.contains('la'); e.classList.toggle('la', vu); e.classList.toggle('actuelle', k === i); e.classList.toggle('passee', k < i); if (!vu) return;
      const s = k === i ? 1 : PETIT, d = Math.abs(k - i); if (net || !etait) e.style.transition = 'none';
      if (!etait && !net) { e.style.transform = `translate3d(0,${y + 60}px,0) scale(${s})`; e.style.opacity = 0; e.offsetWidth; e.style.transition = ''; }
      e.style.transitionDelay = net ? '' : `${Math.max(0, k - i + 1) * 32}ms`; e.style.transform = `translate3d(0,${y}px,0) scale(${s})`; e.style.opacity = k === i ? 1 : k < i ? Math.max(0.1, 0.42 - d * 0.13) : Math.max(0.14, 0.66 - d * 0.09);
      if (net) { e.offsetWidth; e.style.transition = ''; }
    });
  }
  function chanter(t) {
    const par = E.paroles; if (!par || !par.synchro || !els.length) return;
    const i = V.paroles.ligneA(par, t + 120); if (i !== courante) { const net = Math.abs(i - courante) > 4; courante = i; chantes = -1; placer(i, net); }
    if (i < 0) return; const l = par.lignes[i];
    if (!l.texte) { const f = V.borne((t - l.t) / Math.max(1, l.fin - l.t), 0, 1), n = Math.floor(f * 4); if (n !== chantes) { chantes = n; [...els[i].children].forEach((p, k) => p.classList.toggle('on', k < n)); } return; }
    if (!l.mots) return; let n = 0; while (n < l.mots.length && l.mots[n].t <= t) n++;
    if (n !== chantes) { chantes = n; [...els[i].children].forEach((m, k) => { m.classList.toggle('chante', k < n); m.classList.toggle('vif', k === n - 1); if (k === n - 1) m.style.setProperty('--d', `${V.borne(l.mots[k].d, 90, 520)}ms`); }); }
  }

  // ---------- l'onde : le vrai son déjà entendu, et les passages chantés ----------
  const barre = $('#barre'), onde = $('#onde'), ox = onde.getContext('2d'); let survol = null;
  function dessinerOnde(t, d) {
    const W = barre.clientWidth, H = barre.clientHeight, e = Math.min(1.25, devicePixelRatio || 1); if (!W) return;
    if (onde.width !== Math.round(W * e)) { onde.width = Math.round(W * e); onde.height = Math.round(H * e); }
    ox.setTransform(e, 0, 0, e, 0, 0); ox.clearRect(0, 0, W, H); const n = Math.floor(W / 5), p = V.etoffe.piece, B = p && p.cle === L.cle() ? p.bandes : null, c = V.fond.couleurs, vif = c ? V.fond.hex(c.accent) : '#e9b949'; let b = 0;
    for (let k = 0; k < n; k++) {
      const q = (k + 0.5) / n * d; let h = 0.1, voix = false;
      if (B && d) { while (b < B.length - 1 && B[b + 1].t <= q) b++; const x = B[b]; voix = !!x.texte; const s = p.son[b * 64 + Math.floor(V.borne((q - x.t) / Math.max(1, x.fin - x.t), 0, 0.999) * 64)] / 255; h = s ? 0.16 + s * 0.84 : voix ? 0.2 : 0.1; }
      const vu = d && q <= t, hh = Math.max(3, h * H * 0.9); ox.globalAlpha = vu ? 1 : survol != null && q <= survol * d ? 0.6 : voix ? 0.34 : 0.2; ox.fillStyle = vu ? vif : '#fff'; ox.beginPath(); ox.roundRect(k * 5, (H - hh) / 2, 3, hh, 1.5); ox.fill();
    }
  }
  const part = (e) => { const r = barre.getBoundingClientRect(); return V.borne((e.clientX - r.left) / r.width, 0, 1); };
  barre.addEventListener('pointerdown', (e) => { if (L.duree()) L.aller(part(e) * L.duree()); });
  barre.addEventListener('pointermove', (e) => { survol = part(e); if (L.duree()) $('#tempsB').textContent = V.duree(survol * L.duree()); }); barre.addEventListener('pointerleave', () => { survol = null; });
  barre.addEventListener('keydown', (e) => { const d = { ArrowRight: 5000, ArrowLeft: -5000 }[e.key]; if (d) { e.stopPropagation(); e.preventDefault(); L.aller(L.position() + d); } });
  $('#bLecture').onclick = () => L.basculer(); $('#bPrec').onclick = () => L.suivant(-1); $('#bSuiv').onclick = () => L.suivant(1); $('#titres').onclick = () => V.aller('chanson');

  // les 14 dernières secondes : ce qui arrive ensuite, et un clic pour y aller
  const bEns = $('#ensuite'); let annonce = '';
  E.suivante = () => (L.piste && L.piste.source !== 'systeme' ? L.file[L.index + 1] : null);
  bEns.onclick = () => L.suivant(1);
  function annoncer(t, d) {
    const s = d > 40000 && d - t < 14000 && L.joue ? E.suivante() : null, c = s ? `${s.nom}|${s.artiste}` : ''; if (c === annonce) return; annonce = c;
    bEns.classList.toggle('la', !!s); bEns.tabIndex = s ? 0 : -1; if (s) bEns.replaceChildren('Ensuite', V.el('b', '', V.titrePropre(s.nom)), ` ${s.artiste || ''}`);
  }
  let der = 0;
  function image(now) {
    requestAnimationFrame(image); const b = document.body.classList; if (!L.piste || b.contains('veille') || b.contains('etoffe')) return;
    const t = L.position(), d = L.duree(); if (V.vue === 'chanson') chanter(t);
    if (now - der > 110) { der = now; dessinerOnde(t, d); annoncer(t, d); $('#tempsA').textContent = L.piste && L.piste.perdu ? '–:––' : V.duree(t); if (survol == null) $('#tempsB').textContent = V.duree(d); barre.setAttribute('aria-valuenow', String(Math.round(d ? t / d * 100 : 0))); barre.setAttribute('aria-valuetext', `${V.duree(t)} sur ${V.duree(d)}`); }
  }
  requestAnimationFrame(image);
  addEventListener('resize', () => { E.cadrer(); mesurer(); });
  V.sur('vue', () => { E.cadrer(); if (V.vue === 'chanson') { courante = -2; chantes = -1; } });

  // ---------- un nouveau titre ----------
  let n = 0;
  V.sur('piste', async (p) => {
    const k = ++n, sens = L.index < indexAvant ? -1 : 1; indexAvant = L.index; document.body.classList.toggle('rien', !p); poserTitre(p); poserParoles(null); document.body.classList.remove('sansParoles'); E.cadrer(); poserPochette(p && p.pochette, sens);
    V.fond.clip(p, !!p && V.reglages.clip !== false); if (!p) { V.aller('mur'); return; }
    let par = null; try { par = await V.paroles.charger({ titre: p.nom, artiste: p.artiste, album: p.album, ms: p.ms }); } catch {}
    if (k !== n) return;
    // volta a rejoint l'autre app en pleine file : elle ne sait pas où en est la chanson, donc elle n'invente pas
    if (p.perdu && par && par.synchro) { par = { synchro: false, lignes: par.lignes.filter((l) => l.texte).map((l) => ({ texte: l.texte })), source: par.source }; V.dire('Les paroles se caleront à la prochaine chanson.', 5000); }
    poserParoles(par); V.emettre('paroles', par);
  });
  V.sur('pochette', (u) => poserPochette(u, 1)); V.sur('couleurs', (c) => M.couleurs(c)); V.sur('joue', (j) => { document.body.classList.toggle('joue', j); $('#bLecture').setAttribute('aria-label', j ? 'Pause' : 'Lecture'); });
  V.sur('regle', (r) => { if ('clip' in r) V.fond.clip(L.piste, r.clip); });
  V.ecouter('son', (s) => { if (L.joue) M.basse(V.borne(s[1], 0, 0.7)); });
})();
