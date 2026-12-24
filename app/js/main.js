// volta — le démarrage, le passage d'un endroit à l'autre, le clavier, et l'edit qui se lance tout seul.
'use strict';
(async () => {
  const L = V.lecture, $ = V.$, b = document.body.classList;
  V.reglages = {}; V.vue = 'mur';
  V.aller = (vue) => {
    if (vue === 'chanson' && !L.piste) vue = 'mur'; if (V.etoffe.actif) V.etoffe.fermer(); if (V.edit.actif) V.edit.arreter(); if (V.vue === vue) return;
    V.vue = vue; V.monde.mode = vue; b.toggle('mur', vue === 'mur'); b.toggle('chanson', vue === 'chanson'); $('#ecranMur').inert = vue !== 'mur'; $('#paroles').inert = vue === 'mur'; V.emettre('vue', vue);
  };
  $('#paroles').inert = true;
  let d = { reglages: {}, systeme: null, pochette: '' }; try { d = await V.appel('demarrage'); } catch {}
  V.reglages = d.reglages || {}; V.version = d.version || ''; V.ecouter('reglages', (r) => { V.reglages = r; });
  V.ecoute.cadrer(); await L.demarrer(d); V.mur.demarrer(); setTimeout(() => b.remove('ouverture'), 700);

  // Verr. Maj allumé : l'edit reste, la souris et le son ne le quittent plus (Échap pour sortir). Et les touches de
  // volume du clavier ne le quittent jamais.
  const verrou = (e) => !!(e.getModifierState && e.getModifierState('CapsLock')), neutre = (k) => /^(Shift|CapsLock|AudioVolume.*|Media.*)$/.test(k || '');
  addEventListener('keyup', (e) => { if (e.key === 'CapsLock' && V.edit.actif) V.dire(verrou(e) ? 'Edit verrouillé. La molette règle le son, Échap pour sortir.' : 'Edit déverrouillé.', 2600); });
  $('#marque').onclick = $('#bMur').onclick = () => V.aller('mur');
  const bStation = $('#bStation'), station = () => { bStation.hidden = !L.stationPossible(); bStation.textContent = L.station ? 'Station en cours' : 'Créer une station'; bStation.setAttribute('aria-pressed', String(!!L.station)); };
  bStation.onclick = () => L.creerStation(); V.sur('station', station); V.sur('piste', () => setTimeout(station)); station();
  $('#bReglages').onclick = () => (V.feuille.ouverte() ? V.feuille.fermer() : V.feuille.ouvrir()); $('#bEtoffe').onclick = () => { V.suite.fermer(); V.etoffe.ouvrir(); }; $('#bEdit').onclick = () => V.edit.lancer('touche');
  for (const [id, a] of [['bReduire', 'reduire'], ['bPlein', 'plein'], ['bQuitter', 'quitter']]) $('#' + id).onclick = () => V.appel('fenetre', { action: a });

  // ---------- le clavier ----------
  addEventListener('keydown', (e) => {
    const champ = /INPUT|TEXTAREA/.test(document.activeElement.tagName), k = e.key.toLowerCase();
    if (V.edit.actif) {
      if (neutre(e.key)) return; e.preventDefault(); if (!verrou(e) || e.key === 'Escape') { V.edit.arreter(); return; }
      if (k === ' ') L.basculer(); else if (e.key === 'ArrowUp') L.reglerVolume(0.05); else if (e.key === 'ArrowDown') L.reglerVolume(-0.05); else if (e.key === 'ArrowRight' && !e.repeat) L.suivant(1); else if (e.key === 'ArrowLeft' && !e.repeat) L.suivant(-1);
      return;
    }
    if (e.ctrlKey && k === 'f') { e.preventDefault(); V.feuille.fermer(); V.mur.chercher(); return; }
    if (e.key === 'Escape') { if (V.feuille.ouverte()) V.feuille.fermer(); else if (V.suite.ouverte()) V.suite.fermer(); else if (V.etoffe.actif) V.etoffe.fermer(); else if (V.vue === 'mur') { if (!V.mur.retour()) { if (champ) document.activeElement.blur(); else V.aller('chanson'); } } else V.aller('mur'); return; }
    if (champ || e.ctrlKey || e.altKey || e.metaKey) return;
    if (k === ' ') { if (document.activeElement.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible')) return; e.preventDefault(); L.basculer(); return; }
    if (V.feuille.ouverte()) return;
    if (V.vue === 'mur' && !V.etoffe.actif) {
      if (e.key === 'Enter' && document.activeElement.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible')) return;
      if (!e.shiftKey && V.mur.touche(e.key)) { e.preventDefault(); return; }
      if (/^[\p{L}\p{N}]$/u.test(e.key)) { V.mur.chercher(); return; }   // la lettre tombe dans la recherche
      return;
    }
    if (k === 'arrowright') { if (e.shiftKey) L.aller(L.position() + 10000); else L.suivant(1); } else if (k === 'arrowleft') { if (e.shiftKey) L.aller(L.position() - 10000); else L.suivant(-1); }
    else if (k === 'e') V.edit.lancer('touche'); else if (k === 't') V.etoffe.basculer(); else if (k === 's') L.creerStation(); else if (k === 'a') V.suite.basculer(); else if (k === 'm') V.aller('mur'); else if (k === 'f') V.appel('fenetre', { action: 'plein' }); else if (k === '[') L.reglerFin(-50); else if (k === ']') L.reglerFin(50);
  });

  // ---------- quand tu ne touches plus à rien : les commandes s'effacent, puis l'edit se lance ----------
  let calme = performance.now(), souris = null;
  const bouger = (e) => {
    if (e && e.type === 'pointermove') { V.monde.souris(e.clientX, e.clientY); if (souris && Math.hypot(e.clientX - souris[0], e.clientY - souris[1]) < 6) return; souris = [e.clientX, e.clientY]; }
    if (V.edit.actif && e && (verrou(e) ? e.key !== 'Escape' : neutre(e.key))) { if (e.type === 'wheel') L.reglerVolume(e.deltaY < 0 ? 0.05 : -0.05); return; }
    calme = performance.now(); b.remove('repos'); if (V.edit.actif) V.edit.arreter();
  };
  for (const n of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(n, bouger, { passive: true });
  setInterval(() => {
    const t = performance.now() - calme, s = +(V.reglages.veille ?? 20), libre = L.joue && V.vue === 'chanson' && !V.etoffe.actif && !V.feuille.ouverte() && !b.contains('connexion');
    if (t > 15000 && libre) V.suite.fermer();   // la liste oubliée ouverte ne retient pas l'edit
    b.toggle('repos', t > 4000 && !V.suite.ouverte() && (libre || (V.etoffe.actif && L.joue)));
    if (s && libre && !V.edit.actif && t > s * 1000 && !V.edit.lancer('veille')) calme = performance.now();
  }, 1000);
  // la scène 3D s'arrête quand quelque chose la couvre entièrement
  setInterval(() => { const couvert = V.edit.actif || (V.etoffe.actif && b.contains('tisse')) || document.hidden; if (!couvert) V.monde.dormir(false); else setTimeout(() => { if (V.edit.actif || (V.etoffe.actif && b.contains('tisse')) || document.hidden) V.monde.dormir(true); }, 700); }, 250);

  // ---------- l'énergie de chaque chanson (pour le style Auto), mesurée sur le son du PC ----------
  let somme = 0, n = 0, cle = '';
  V.sur('piste', () => { if (cle && n > 300) V.garder('energie:' + cle, String(V.borne(somme / n / 0.11, 0, 1).toFixed(2))); somme = 0; n = 0; cle = L.cle(); });
  V.ecouter('son', (s) => { if (L.joue) { somme += s[0]; n++; } });
})();
