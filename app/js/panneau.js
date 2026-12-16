// volta — le panneau de droite : chercher, ta musique, à suivre, réglages.
'use strict';
(() => {
  const N = V.panneau = {};
  const L = V.lecture, $ = V.$;
  let onglet = 'chercher';

  N.ouvrir = (o = onglet) => {
    onglet = o;
    document.body.classList.add('panneau');
    $('#panneau').setAttribute('aria-hidden', 'false');
    V.$$('.onglets [role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.o === o)));
    V.$$('#panneau .page').forEach((p) => p.classList.toggle('active', p.dataset.o === o));
    if (o === 'chercher') setTimeout(() => $('#recherche').focus(), 60);
    if (o === 'biblio') biblio();
    if (o === 'file') file();
    if (o === 'reglages') reglages();
  };
  N.fermer = () => { document.body.classList.remove('panneau'); $('#panneau').setAttribute('aria-hidden', 'true'); };
  N.ouvert = () => document.body.classList.contains('panneau');
  V.$$('.onglets [role=tab]').forEach((b) => (b.onclick = () => N.ouvrir(b.dataset.o)));
  $('#bFermer').onclick = N.fermer;
  V.sur('ouvrir-panneau', N.ouvrir);

  // ---------- une liste de titres (affichée par tranches de 60 : jamais des milliers de lignes d'un coup) ----------
  function liste(ol, titres, { file = titres, vide = '' } = {}) {
    ol.textContent = '';
    if (!titres.length) { if (vide) ol.append(V.el('li', 'info', vide)); return; }
    let fait = 0;
    const suite = () => {
      const fin = Math.min(titres.length, fait + 60);
      for (let i = fait; i < fin; i++) {
        const t = titres[i], li = V.el('li', i - fait < 18 ? 'entree' : '');
        li.style.animationDelay = `${(i - fait) * 22}ms`;
        li.tabIndex = 0;
        if (t.pochette) { const im = V.el('img'); im.loading = 'lazy'; im.alt = ''; im.src = t.source === 'fichier' ? V.fichierUrl(`${L.racine}/${t.pochette}`) : t.pochette; li.append(im); }
        else li.append(V.el('span', 'carre'));
        const tx = V.el('div'); tx.append(V.el('div', 'n', t.nom), V.el('div', 'a', [t.artiste, t.album].filter(Boolean).join(' — '))); li.append(tx);
        li.append(V.el('span', 'd', t.ms ? V.duree(t.ms) : t.type === 'liste' ? '›' : ''));
        if (L.piste && L.piste.nom === t.nom && L.piste.artiste === t.artiste) li.classList.add('encours');
        li.onclick = () => (t.type === 'liste' ? ouvrirListe(t) : L.jouer(t, file.filter((x) => x.type !== 'liste'), file.indexOf(t)));
        li.onkeydown = (e) => { if (e.key === 'Enter') li.onclick(); };
        li.oncontextmenu = (e) => { e.preventDefault(); if (t.type !== 'liste') { L.ajouterFile(t); V.dire(`« ${t.nom} » joue juste après.`, 2000); } };
        ol.append(li);
      }
      fait = fin;
      if (fait < titres.length) {
        const s = V.el('li', 'info', '…'); ol.append(s);
        const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { o.disconnect(); s.remove(); suite(); } });
        o.observe(s);
      }
    };
    suite();
  }
  const avecSource = (t, s) => ({ ...t, source: s });

  // ---------- chercher ----------
  let rechT = 0, rechN = 0;
  $('#recherche').addEventListener('input', () => { clearTimeout(rechT); rechT = setTimeout(chercher, 320); });
  $('#recherche').addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(rechT); chercher(); } });
  async function chercher() {
    const q = $('#recherche').value.trim(), n = ++rechN, info = $('#rechercheInfo');
    if (!q) { info.textContent = ''; $('#rechercheListe').textContent = ''; return; }
    const s = L.service();
    const locaux = fichiers.filter((t) => V.plier(`${t.nom} ${t.artiste}`).includes(V.plier(q))).map((t) => avecSource(t, 'fichier'));
    let distants = [];
    if (s) {
      info.textContent = `Recherche dans ${L.nomService(s)}…`;
      try { distants = (await L.plateforme('chercher', { q })).titres.map((t) => avecSource(t, s)); }
      catch (e) { if (n === rechN) info.textContent = String(e) === 'connexion' ? `Connecte-toi à ${L.nomService(s)} dans les réglages pour chercher tout son catalogue.` : `${L.nomService(s)} ne répond pas pour l'instant.`; }
    } else info.textContent = 'Choisis ta plateforme dans les réglages pour chercher tout un catalogue.';
    if (n !== rechN) return;
    const tout = locaux.concat(distants);
    if (tout.length) info.textContent = `${tout.length} titre${tout.length > 1 ? 's' : ''}. Clic droit : jouer juste après.`;
    else if (s && !distants.length && /Recherche/.test(info.textContent)) info.textContent = 'Aucun titre trouvé.';
    liste($('#rechercheListe'), tout);
  }
  N.chercher = (q) => { N.ouvrir('chercher'); if (q != null) { $('#recherche').value = q; chercher(); } };

  // ---------- ta musique ----------
  let filtre = 'titres', fichiers = [], biblioService = null, chargement = null;
  V.$$('#biblioFiltres button').forEach((b) => (b.onclick = () => { filtre = b.dataset.f; biblio(); }));
  async function lireFichiers() {
    try { const b = await V.appel('biblio_lire'); fichiers = (b.titres || []).map((t) => avecSource(t, 'fichier')); } catch { fichiers = []; }
  }
  async function chargerService() {
    const s = L.service();
    if (!s) return null;
    if (biblioService && biblioService.s === s) return biblioService;
    try { const c = JSON.parse(localStorage.getItem('biblio:' + s) || 'null'); if (c) biblioService = c; } catch {}
    if (!chargement) chargement = L.plateforme('biblio').then((r) => {
      biblioService = { s, titres: r.titres.map((t) => avecSource(t, s)), playlists: r.playlists.map((p) => ({ ...p, type: 'liste', source: s, artiste: 'Playlist' })).concat((r.ajouts || []).map((p) => ({ ...p, type: 'liste', source: s }))), recents: r.recents.map((t) => avecSource(t, s)), quand: Date.now() };
      try { localStorage.setItem('biblio:' + s, JSON.stringify(biblioService)); } catch {}
      if (onglet === 'biblio' && N.ouvert()) biblio();
    }).catch((e) => { if (String(e) === 'connexion') V.emettre('connexion-requise', s); }).finally(() => (chargement = null));
    return biblioService;
  }
  async function biblio() {
    V.$$('#biblioFiltres button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtre)));
    const info = $('#biblioInfo'), ol = $('#biblioListe'), s = L.service();
    if (filtre === 'fichiers') {
      await lireFichiers();
      info.textContent = '';
      const a = V.el('button', 'contour', 'Ajouter des fichiers'), b = V.el('button', 'contour', 'Ajouter un dossier');
      a.onclick = () => importer(false); b.onclick = () => importer(true);
      const d = V.el('div', 'boutons'); d.style.cssText = 'display:flex;gap:8px;margin-bottom:8px'; d.append(a, b); info.append(d);
      liste(ol, fichiers, { vide: 'Ajoute ta musique : les fichiers sont copiés dans ton dossier volta (réglable).' });
      return;
    }
    if (filtre === 'recents') { info.textContent = ''; liste(ol, L.historique(), { vide: 'Les titres que tu écoutes dans volta apparaîtront ici.' }); return; }
    if (!s) { info.textContent = 'Connecte ta plateforme dans les réglages pour voir ta musique ici.'; ol.textContent = ''; return; }
    const b = await chargerService();
    if (!b) { info.textContent = `Chargement de ta musique ${L.nomService(s)}…`; ol.textContent = ''; return; }
    const t = filtre === 'playlists' ? b.playlists : b.titres;
    info.textContent = chargement ? `Mise à jour depuis ${L.nomService(s)}…` : `${t.length} ${filtre === 'playlists' ? 'playlists et albums' : 'titres'} · ${L.nomService(s)}`;
    liste(ol, t, { vide: filtre === 'playlists' ? 'Aucune playlist.' : 'Aucun titre dans ta bibliothèque.' });
  }
  async function ouvrirListe(p) {
    const info = $('#biblioInfo'), ol = $('#biblioListe');
    info.textContent = `${p.nom}…`;
    try {
      const r = await L.plateforme('liste', { id: p.id, type: p.type === 'liste' && p.id.startsWith('l.') ? 'library-albums' : 'playlists' });
      const t = r.titres.map((x) => avecSource(x, p.source));
      info.textContent = ''; const r2 = V.el('button', '', '‹ Playlists'); r2.onclick = biblio; info.append(r2, ` · ${p.nom} · ${t.length} titres`);
      liste(ol, t);
    } catch { info.textContent = 'Cette playlist ne s\'ouvre pas pour l\'instant.'; }
  }
  async function importer(dossier) {
    const chemins = await V.appel('fichiers_choisir', { dossier });
    if (!chemins.length) return;
    V.dire('Copie de ta musique…');
    const neufs = await V.appel('fichiers_importer', { chemins });
    const b = await V.appel('biblio_lire');
    const deja = new Set((b.titres || []).map((t) => t.fichier));
    b.titres = (b.titres || []).concat(neufs.filter((t) => !deja.has(t.fichier)));
    await V.appel('biblio_ecrire', { donnees: b });
    V.dire(`${neufs.length} titre${neufs.length > 1 ? 's' : ''} ajouté${neufs.length > 1 ? 's' : ''}.`);
    biblio();
  }

  // ---------- à suivre ----------
  function file() {
    const f = L.file.slice(L.index + 1);
    $('#fileInfo').textContent = f.length ? `${f.length} titre${f.length > 1 ? 's' : ''} à suivre.` : 'Rien à suivre. Clic droit sur un titre pour l\'ajouter ici.';
    liste($('#fileListe'), f, { file: L.file });
  }
  V.sur('file', () => { if (onglet === 'file' && N.ouvert()) file(); });
  V.sur('piste', () => { if (onglet === 'file' && N.ouvert()) file(); });

  // ---------- réglages ----------
  const STYLES = [['auto', 'Auto'], ['karaoke', 'Karaoké'], ['affiche', 'Affiche'], ['metro', 'Métro'], ['code', 'Code'], ['mix', 'Mélange']];
  function choix(options, actuel, f) {
    const d = V.el('div', 'choix');
    for (const [v, nom] of options) { const b = V.el('button', '', nom); b.setAttribute('aria-pressed', String(v === actuel)); b.onclick = () => f(v); d.append(b); }
    return d;
  }
  function ligne(q, e, droite) {
    const r = V.el('div', 'reglage'), g = V.el('div');
    g.append(V.el('div', 'q', q)); if (e) g.append(V.el('div', 'e', e));
    r.append(g, droite); return r;
  }
  const regler = async (patch) => { Object.assign(V.reglages, patch); await V.appel('regler', { patch }).catch(() => {}); reglages(); };
  async function reglages() {
    const R = V.reglages, z = $('#reglages');
    z.textContent = '';
    z.append(V.el('h2', '', 'Ta plateforme'));
    z.append(V.el('p', 'info', 'Le son vient seulement de là, avec ton compte. Jamais d\'un clip.'));
    for (const s of ['apple', 'spotify', 'ytmusic']) {
      const r = V.el('div', 'service'), g = V.el('div');
      g.append(V.el('div', 'q', L.nomService(s)));
      const et = V.el('div', 'etat', L.service() === s ? 'Choisie · vérification…' : '');
      g.append(et);
      const btn = V.el('button', 'contour', L.service() === s ? 'Se connecter' : 'Choisir');
      btn.onclick = () => connecter(s);
      r.append(g, btn); z.append(r);
      if (L.service() === s) L.compte().then((c) => { et.textContent = c.connecte ? 'Connectée' : 'À connecter'; et.classList.toggle('ok', !!c.connecte); btn.textContent = c.connecte ? 'Changer de compte' : 'Se connecter'; });
    }
    z.append(V.el('h2', '', 'L\'edit'));
    z.append(ligne('Style', 'Auto choisit selon la chanson : son tempo, son énergie, le débit des paroles.', choix(STYLES, R.style || 'auto', (v) => regler({ style: v }))));
    z.append(ligne('Se lance tout seul', 'Quand tu ne touches plus à rien. La touche E le lance tout de suite.', choix([[0, 'Jamais'], [10, '10 s'], [20, '20 s'], [45, '45 s']], R.veille ?? 20, (v) => regler({ veille: v }))));
    z.append(V.el('h2', '', 'L\'écoute'));
    z.append(ligne('Clip en fond', 'Le clip officiel, muet, derrière les paroles.', choix([[true, 'Oui'], [false, 'Non']], R.clip !== false, (v) => regler({ clip: v }))));
    z.append(ligne('Paroles de ce titre', 'Si elles arrivent trop tôt ou trop tard : touches [ et ].', choix([[-100, '− 0,1 s'], [100, '+ 0,1 s']], null, (v) => { L.reglerFin(v); })));
    z.append(V.el('h2', '', 'Tes fichiers'));
    const dos = V.el('button', 'contour', 'Changer');
    dos.onclick = async () => { await V.appel('fichiers_deplacer'); L.racine = await V.appel('fichiers_dossier'); reglages(); };
    z.append(ligne('Dossier', L.racine || '…', dos));
    z.append(V.el('h2', '', 'volta'));
    const maj = V.el('button', 'contour', 'Chercher une mise à jour');
    maj.onclick = async () => {
      maj.textContent = 'Recherche…';
      try { const u = await V.appel('maj_chercher'); if (u) { maj.textContent = `Installer ${u.version}`; maj.onclick = () => V.appel('maj_installer').catch((e) => V.dire(String(e))); } else maj.textContent = 'Tu as la dernière version'; }
      catch { maj.textContent = 'Pas de réponse, réessaie plus tard'; }
    };
    z.append(ligne(`Version ${V.version || ''}`, 'Raccourcis : Espace lecture, ← → titre, E edit, B ta musique, Ctrl+F chercher, F plein écran.', maj));
  }

  // ---------- se connecter ----------
  async function connecter(s) {
    if (L.service() !== s) { L.choisirService(s); biblioService = null; }
    document.body.classList.add('connexion');
    $('#connexionTexte').textContent = `Connecte-toi à ${L.nomService(s)} dans la fenêtre ouverte, puis reviens ici.`;
    try { await V.appel('plateforme_ouvrir', { service: s, voir: true }); } catch (e) { V.dire(String(e)); }
  }
  $('#bConnecte').onclick = async () => {
    document.body.classList.remove('connexion');
    await V.appel('plateforme_cacher').catch(() => {});
    await V.appel('plateforme_ouvrir', { service: L.service(), voir: false }).catch(() => {});
    biblioService = null; localStorage.removeItem('biblio:' + L.service());
    V.dire('C\'est noté. Ta musique se charge.');
    setTimeout(() => chargerService(), 2500);
    if (onglet === 'reglages') setTimeout(reglages, 3000);
  };
  V.sur('connexion-requise', (s) => { N.ouvrir('reglages'); });
  N.connecter = connecter;
  N.demarrer = async () => { await lireFichiers(); if (L.service()) setTimeout(chargerService, 4000); };
})();
