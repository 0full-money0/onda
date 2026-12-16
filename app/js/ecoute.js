// volta — l'écran d'écoute : titre, pochette, paroles avec leur lettre de rime, commandes.
'use strict';
(() => {
  const E = V.ecoute = { paroles: null };
  const L = V.lecture;
  const $ = V.$;
  const zone = $('#paroles');

  // ---------- le titre ----------
  function poserTitre(p) {
    const t = $('#titre');
    t.textContent = '';
    if (!p) return;
    const mots = V.titrePropre(p.nom).split(/\s+/);
    mots.forEach((m, i) => {
      const s = V.el('span', 'mot', m);
      s.animate([{ opacity: 0, transform: 'translateY(.3em)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 120 + i * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      t.append(s, i < mots.length - 1 ? ' ' : '');
    });
    const a = $('#artiste');
    a.textContent = [p.artiste, p.album && V.titrePropre(p.album) !== V.titrePropre(p.nom) ? V.titrePropre(p.album) : ''].filter(Boolean).join(' — ');
    a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 200 + mots.length * 70, fill: 'backwards' });
    const src = p.source === 'systeme' ? `Suivi depuis ${(p.app || 'une autre app').replace(/\.exe$/i, '').split('!').pop()}` : p.source === 'fichier' ? 'Tes fichiers' : L.nomService(p.source);
    $('#source').textContent = src;
  }
  async function poserPochette(src) {
    const img = $('#pochetteImg');
    img.classList.remove('pret');
    if (!src) { V.fond.appliquer(''); return; }
    try {
      const i = await V.image(src);
      if (L.piste && (L.piste.pochette || '') !== src) return;
      img.src = i.src; img.classList.add('pret');
      V.fond.appliquer(i.src);
    } catch {}
  }

  // ---------- les paroles ----------
  let lignesEl = [], courante = -2;
  function poserParoles(par) {
    E.paroles = par; zone.textContent = ''; lignesEl = []; courante = -2;
    if (!par) { zone.append(V.el('p', 'sans', L.piste ? 'Pas de paroles trouvées pour ce titre.' : '')); return; }
    par.lignes.forEach((l) => {
      const d = V.el('div', 'ligne' + (l.texte ? '' : ' pause'));
      d.append(V.el('span', 'rime', l.rime || ''));
      const tx = V.el('span', 'texte');
      if (!l.texte) tx.textContent = '♪';
      else if (l.mots) l.mots.forEach((w, i) => { tx.append(V.el('span', 'mot', w.m), i < l.mots.length - 1 ? ' ' : ''); });
      else tx.textContent = l.texte;
      d.append(tx); zone.append(d); lignesEl.push(d);
    });
    if (!par.synchro) { courante = -1; placer(-1, true); }
  }
  // place les lignes : celle qu'on chante à 38 % de la hauteur, les autres au-dessus et en dessous
  function placer(i, instant) {
    const H = zone.clientHeight, ancre = H * 0.38;
    const hauteurs = lignesEl.map((e) => e.offsetHeight + 14);
    const centre = Math.max(0, i);
    let y = ancre - (i < 0 ? -hauteurs[0] : 0);
    const pos = new Array(lignesEl.length);
    pos[centre] = i < 0 ? ancre + 40 : ancre;
    for (let k = centre + 1; k < lignesEl.length; k++) pos[k] = pos[k - 1] + hauteurs[k - 1] * (k - 1 === i ? 1.08 : 0.86);
    for (let k = centre - 1; k >= 0; k--) pos[k] = pos[k + 1] - hauteurs[k] * 0.86;
    lignesEl.forEach((e, k) => {
      const loin = Math.abs(k - i);
      if (pos[k] < -200 || pos[k] > H + 200) { e.style.opacity = 0; e.style.transform = `translateY(${pos[k]}px) scale(.86)`; return; }
      if (instant) e.style.transition = 'none';
      e.style.transform = `translateY(${pos[k]}px) scale(${k === i ? 1 : 0.86})`;
      e.style.opacity = k === i ? 1 : loin <= 3 ? 1 - loin * 0.2 : 0.2;
      e.classList.toggle('actuelle', k === i);
      if (instant) { e.offsetHeight; e.style.transition = ''; }
    });
  }
  let motsChantes = -1;
  function paroles(t) {
    const par = E.paroles;
    if (!par || !par.synchro || !lignesEl.length) return;
    const i = V.paroles.ligneA(par, t);
    if (i !== courante) { const saut = Math.abs(i - courante) > 3; courante = i; motsChantes = -1; placer(i, saut); }
    if (i < 0) return;
    const l = par.lignes[i]; if (!l.mots) return;
    let n = 0; while (n < l.mots.length && l.mots[n].t <= t) n++;
    if (n !== motsChantes) {
      motsChantes = n;
      const mots = lignesEl[i].querySelectorAll('.mot');
      mots.forEach((m, k) => m.classList.toggle('chante', k < n));
    }
  }

  // ---------- la barre ----------
  const barre = $('#barre');
  barre.addEventListener('pointerdown', (e) => {
    const r = barre.getBoundingClientRect();
    if (L.duree()) L.aller((e.clientX - r.left) / r.width * L.duree());
  });
  barre.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') L.aller(L.position() + 5000);
    if (e.key === 'ArrowLeft') L.aller(L.position() - 5000);
  });
  $('#bLecture').onclick = () => L.basculer();
  $('#bPrec').onclick = () => L.suivant(-1);
  $('#bSuiv').onclick = () => L.suivant(1);

  // ---------- la boucle d'image ----------
  let derTexte = 0;
  function image() {
    requestAnimationFrame(image);
    if (document.body.classList.contains('veille') || !L.piste) return;
    const t = L.position(), d = L.duree();
    $('#barrePlein').style.transform = `scaleX(${d ? V.borne(t / d, 0, 1) : 0})`;
    if (performance.now() - derTexte > 250) { derTexte = performance.now(); $('#tempsA').textContent = V.duree(t); $('#tempsB').textContent = V.duree(d); }
    paroles(t);
  }
  requestAnimationFrame(image);
  addEventListener('resize', () => { if (lignesEl.length) placer(courante, true); });

  // ---------- un nouveau titre ----------
  let n = 0;
  V.sur('piste', async (p) => {
    const k = ++n;
    document.body.classList.toggle('rien', !p);
    poserTitre(p);
    poserParoles(null);
    poserPochette(p && p.pochette);
    if (!p) { V.fond.clip(null); return; }
    V.fond.clip(p, V.reglages.clip !== false);
    let par = null;
    try { par = await V.paroles.charger({ titre: p.nom, artiste: p.artiste, album: p.album, ms: p.ms }); } catch {}
    if (k !== n) return;
    poserParoles(par);
    V.emettre('paroles', par);
    const lettre = par && par.synchro ? par.lignes.find((l) => l.rime) : null;
    $('#marqueLettre').textContent = lettre ? lettre.rime : 'A';
  });
  V.sur('pochette', poserPochette);
  V.sur('joue', (j) => document.body.classList.toggle('joue', j));
})();
