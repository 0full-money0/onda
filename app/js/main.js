// volta — le démarrage, les raccourcis, et le passage tout seul à l'edit.
'use strict';
(async () => {
  const L = V.lecture, $ = V.$;
  V.reglages = {};
  let d = { reglages: {}, systeme: null, pochette: '' };
  try { d = await V.appel('demarrage'); } catch {}
  V.reglages = d.reglages || {};
  V.version = d.version || '';
  V.ecouter('reglages', (r) => { V.reglages = r; });
  document.body.classList.add('rien');
  await L.demarrer(d);
  V.panneau.demarrer();
  // l'ouverture dure 1,6 s, puis l'écoute arrive
  setTimeout(() => document.body.classList.remove('ouverture'), 1600);

  // ---------- les boutons ----------
  $('#bChercher').onclick = () => V.panneau.chercher();
  $('#bBiblio').onclick = () => (V.panneau.ouvert() ? V.panneau.fermer() : V.panneau.ouvrir('biblio'));
  $('#bReglages').onclick = () => V.panneau.ouvrir('reglages');
  $('#bEdit').onclick = () => V.edit.lancer('touche');
  $('#bReduire').onclick = () => V.appel('fenetre', { action: 'reduire' });
  $('#bPlein').onclick = () => V.appel('fenetre', { action: 'plein' });
  $('#bQuitter').onclick = () => V.appel('fenetre', { action: 'quitter' });
  $('#vChercher').onclick = () => V.panneau.chercher();
  $('#vConnecter').onclick = () => V.panneau.ouvrir('reglages');

  // ---------- le clavier ----------
  addEventListener('keydown', (e) => {
    const champ = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (V.edit.actif) { if (e.key !== 'Shift') { e.preventDefault(); V.edit.arreter(); } return; }
    if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); V.panneau.chercher(); return; }
    if (e.key === 'Escape') { if (V.panneau.ouvert()) V.panneau.fermer(); return; }
    if (champ) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); L.basculer(); }
    else if (k === 'arrowright' && e.shiftKey) L.aller(L.position() + 10000);
    else if (k === 'arrowleft' && e.shiftKey) L.aller(L.position() - 10000);
    else if (k === 'arrowright') L.suivant(1);
    else if (k === 'arrowleft') L.suivant(-1);
    else if (k === 'e') V.edit.lancer('touche');
    else if (k === 'b') $('#bBiblio').onclick();
    else if (k === 'f') V.appel('fenetre', { action: 'plein' });
    else if (k === '[') L.reglerFin(-50);
    else if (k === ']') L.reglerFin(50);
  });

  // ---------- l'edit se lance tout seul quand tu ne touches plus à rien ----------
  let calme = performance.now(), souris = null;
  const bouger = (e) => {
    if (e && e.type === 'pointermove') {
      if (souris && Math.hypot(e.clientX - souris[0], e.clientY - souris[1]) < 6) return;   // un tremblement de la souris ne compte pas
      souris = [e.clientX, e.clientY];
    }
    calme = performance.now();
    if (V.edit.actif) V.edit.arreter();
  };
  addEventListener('pointermove', bouger, { passive: true });
  addEventListener('pointerdown', bouger, { passive: true });
  addEventListener('wheel', bouger, { passive: true });
  setInterval(() => {
    const s = +(V.reglages.veille ?? 20);
    if (!s || V.edit.actif || !L.joue || document.body.classList.contains('connexion')) return;
    if (performance.now() - calme > s * 1000) { if (!V.edit.lancer('veille')) calme = performance.now(); }
  }, 1000);

  // ---------- l'énergie de chaque chanson (pour le style Auto), mesurée sur le son du PC ----------
  let somme = 0, n = 0, cle = '';
  V.sur('piste', () => { if (cle && n > 300) localStorage.setItem('energie:' + cle, String(V.borne(somme / n / 0.11, 0, 1).toFixed(2))); somme = 0; n = 0; cle = L.cle(); });
  V.ecouter('son', (s) => { if (L.joue) { somme += s[0]; n++; } });
})();
