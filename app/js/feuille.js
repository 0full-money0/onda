// volta — la feuille de réglages, et la connexion à la plateforme.
'use strict';
(() => {
  const N = V.feuille = {}, L = V.lecture, $ = V.$, z = $('#reglages'), feuille = $('#feuille');
  N.ouverte = () => document.body.classList.contains('feuille');
  N.ouvrir = () => { document.body.classList.add('feuille'); feuille.inert = false; dessiner(); $('#feuilleFermer').focus({ preventScroll: true }); };
  N.fermer = () => { document.body.classList.remove('feuille'); feuille.inert = true; };
  $('#feuilleFermer').onclick = N.fermer; $('#feuilleVoile').onclick = N.fermer;
  V.sur('ouvrir-panneau', N.ouvrir); V.sur('connexion-requise', N.ouvrir);

  const choix = (options, actuel, f) => { const d = V.el('div', 'choix'); for (const [v, nom] of options) { const b = V.el('button', '', nom); b.setAttribute('aria-pressed', String(v === actuel)); b.onclick = () => f(v); d.append(b); } return d; };
  function ligne(q, e, bas, cote) { const r = V.el('div', 'reglage' + (cote ? ' cote' : '')), g = V.el('div'); g.append(V.el('h3', '', q)); if (e) g.append(V.el('p', '', e)); r.append(g); if (bas) r.append(bas); return r; }
  const regler = async (patch) => { Object.assign(V.reglages, patch); await V.appel('regler', { patch }).catch(() => {}); V.emettre('regle', patch); dessiner(); };
  function dessiner() {
    const R = V.reglages, h = feuille.scrollTop; z.textContent = '';
    const S = V.el('div', 'services');
    for (const s of ['apple', 'spotify', 'ytmusic']) {
      const b = V.el('button', 'service'), et = V.el('span', '', L.service() === s ? 'Vérification…' : 'Choisir'); b.append(V.el('strong', '', L.nomService(s)), et); b.setAttribute('aria-pressed', String(L.service() === s)); b.onclick = () => connecter(s); S.append(b);
      if (L.service() === s) L.compte().then((c) => { et.textContent = c.connecte ? 'Connecté' : 'Se connecter'; });
    }
    z.append(ligne('D\'où vient ta musique', 'Le son vient de ton compte, et de là seulement.', S));
    z.append(ligne('L\'edit se lance tout seul', 'Pendant une chanson, quand tu ne touches plus à rien.', choix([[0, 'Jamais'], [10, 'Après 10 s'], [20, 'Après 20 s'], [45, 'Après 45 s']], R.veille ?? 20, (v) => regler({ veille: v }))));
    z.append(ligne('Le clip derrière les paroles', 'Le clip officiel, toujours muet.', choix([[true, 'Oui'], [false, 'Non']], R.clip !== false, (v) => regler({ clip: v }))));
    z.append(ligne('Casque Bluetooth', 'Un casque sans fil fait entendre le son plus tard : les paroles l\'attendent.', choix([[0, 'Non'], [150, 'Un peu'], [250, 'Beaucoup']], +R.retardSon || 0, (v) => regler({ retardSon: v }))));
    if (L.piste) z.append(ligne('Paroles de ce titre', `Décalage : ${(L.reglageFin / 1000).toFixed(2).replace('.', ',')} s.`, choix([[-100, 'Plus tard'], [100, 'Plus tôt']], null, (v) => { L.reglerFin(v); dessiner(); })));
    const dos = V.el('button', 'bouton', 'Changer de dossier'); dos.onclick = async () => { await V.appel('fichiers_deplacer'); L.racine = await V.appel('fichiers_dossier'); dessiner(); };
    z.append(ligne('Tes fichiers', L.racine || 'Dossier par défaut', dos));
    const maj = V.el('button', 'bouton', 'Chercher une mise à jour');
    maj.onclick = async () => { maj.textContent = 'Recherche…'; try { const u = await V.appel('maj_chercher'); if (u) { maj.textContent = `Installer la ${u.version}`; maj.onclick = () => V.appel('maj_installer').catch((e) => V.dire(String(e))); } else maj.textContent = 'Tu as la dernière version'; } catch { maj.textContent = 'Pas de réponse, réessaie plus tard'; } };
    z.append(ligne(`volta ${V.version || ''}`, '', maj));
    const d = V.el('dl', 'touches'); for (const [k, t] of [['Espace', 'lecture, pause'], ['← →', 'titre précédent, suivant'], ['Maj + ← →', 'reculer, avancer de 10 s'], ['M', 'le mur'], ['T', 'l\'Étoffe'], ['S', 'créer une station (Apple Music)'], ['A', 'les titres à suivre'], ['E', 'l\'edit'], ['Verr. Maj', 'garder l\'edit : la souris et le son ne le quittent plus'], ['F', 'plein écran'], ['Ctrl + F', 'chercher'], ['[ ]', 'caler les paroles']]) d.append(V.el('dt', '', k), V.el('dd', '', t));
    z.append(ligne('Au clavier', 'Sur le mur, écris directement : la recherche s\'ouvre.', d)); feuille.scrollTop = h;
  }
  async function connecter(s) {
    if (L.service() !== s) { L.choisirService(s); V.mur.changerService(); }
    N.fermer(); document.body.classList.add('connexion'); $('#connexionTexte').textContent = `Connecte-toi à ${L.nomService(s)} dans la fenêtre ouverte, puis reviens ici.`;
    try { await V.appel('plateforme_ouvrir', { service: s, voir: true }); } catch (e) { V.dire(String(e)); }
  }
  N.connecter = connecter;
  $('#bConnecte').onclick = async () => {
    document.body.classList.remove('connexion'); await V.appel('plateforme_cacher').catch(() => {}); await V.appel('plateforme_ouvrir', { service: L.service(), voir: false }).catch(() => {});
    V.dire('C\'est noté. Ta musique arrive.'); V.mur.oublier(); setTimeout(() => V.mur.montrer(), 2700);
  };
})();
