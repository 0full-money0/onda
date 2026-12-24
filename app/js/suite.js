// volta — « À suivre » : les titres qui viennent, à côté de la chanson en cours. Un clic joue, une croix retire.
'use strict';
(() => {
  const N = V.suite = {}, L = V.lecture, $ = V.$, b = document.body.classList, P = $('#suite'), liste = $('#suiteListe'), bouton = $('#bSuite'), MAX = 60;
  const possible = () => !!L.piste && L.piste.source !== 'systeme';
  const image = (t) => (!t.pochette ? '' : t.source === 'fichier' && !/^(https?|data|asset):/.test(t.pochette) ? V.fichierUrl(`${L.racine}/${t.pochette}`) : t.pochette);
  N.ouverte = () => b.contains('suite');
  N.ouvrir = () => { if (!possible()) return; b.add('suite'); P.inert = false; bouton.setAttribute('aria-expanded', 'true'); dessiner(); liste.scrollTop = 0; };
  N.fermer = () => { if (!N.ouverte()) return; if (P.contains(document.activeElement)) document.activeElement.blur(); b.remove('suite'); P.inert = true; bouton.setAttribute('aria-expanded', 'false'); };
  N.basculer = () => (N.ouverte() ? N.fermer() : N.ouvrir());
  $('#suiteStation').onclick = () => L.creerStation(); bouton.onclick = N.basculer; $('#suiteFermer').onclick = N.fermer;

  const place = (t) => L.file.indexOf(t, L.index + 1);
  function ligne(t) {
    const r = V.el('div', 'suiteLigne'), j = V.el('button', 'suiteJouer'), x = V.el('button', 'suiteOter', '×'), i = V.el('img'), g = V.el('span'), nom = V.titrePropre(t.nom) || t.nom || '', u = image(t);
    i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; if (u) i.src = u; else i.style.visibility = 'hidden'; i.onerror = () => { i.style.visibility = 'hidden'; };
    g.append(V.el('b', '', nom), V.el('small', '', t.artiste || '')); j.append(i, g); j.title = `Jouer « ${nom} »`;
    j.onclick = () => { const k = place(t); if (k > 0) L.jouer(L.file[k], null, (L.index = k)); };
    x.title = 'Retirer de la suite'; x.setAttribute('aria-label', `Retirer « ${nom} » de la suite`);
    x.onclick = () => { const k = place(t); if (k > 0) { L.file.splice(k, 1); V.emettre('file', L.file); } };
    r.append(j, x); return r;
  }
  function dessiner() {
    bouton.hidden = !possible(); if (!possible()) { N.fermer(); return; } if (!N.ouverte()) return;
    const st = $('#suiteStation'); st.hidden = !L.stationPossible(); st.textContent = L.station ? 'Arrêter la station' : 'Créer une station avec cette chanson';
    const l = L.file.slice(L.index + 1), h = liste.scrollTop, n = l.length;
    $('#suiteInfo').textContent = L.station ? `${L.station.nom}, sans fin` : n ? `${n} titre${n > 1 ? 's' : ''}` : '';
    liste.replaceChildren(...l.slice(0, MAX).map(ligne));
    if (n > MAX) liste.append(V.el('p', '', `Et ${n - MAX} autres après.`));
    if (!n) liste.append(V.el('p', '', 'Rien après cette chanson. Lance une playlist, crée une station, ou fais un clic droit sur une pochette de ta musique pour l\'ajouter.'));
    liste.scrollTop = h;
  }
  V.sur('piste', () => setTimeout(dessiner)); V.sur('file', dessiner); V.sur('station', () => setTimeout(dessiner)); dessiner();
})();
