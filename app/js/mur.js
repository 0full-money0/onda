// volta — ta musique, posée sur le mur : titres, playlists, étoffes, fichiers, recherche, et le fil d'un mot.
'use strict';
(() => {
  const R = V.mur = { section: 'titres' };
  const L = V.lecture, M = V.monde, ET = V.etoffe, $ = V.$;
  const champ = $('#recherche'), info = $('#murInfo'), idees = $('#idees'), actions = $('#murActions'), lu = $('#murLu');
  let fichiers = [], biblio = null, chargement = null, affiche = [], choisi = null, playlist = null, tour = 0;

  // ---------- d'où vient la musique ----------
  const avecSource = (t, s) => ({ ...t, source: s });
  async function lireFichiers() { try { const b = await V.appel('biblio_lire'); fichiers = (b.titres || []).map((t) => avecSource(t, 'fichier')); } catch { fichiers = []; } }
  function chargerService() {
    const s = L.service(); if (!s) return;
    if (!biblio || biblio.s !== s) { biblio = null; try { const c = JSON.parse(localStorage.getItem('biblio:' + s) || 'null'); if (c) biblio = c; } catch {} }
    if (chargement) return;
    chargement = L.plateforme('biblio').then((r) => {
      const avant = biblio && JSON.stringify([biblio.titres.length, biblio.titres[0]]);
      biblio = { s, titres: r.titres.map((t) => avecSource(t, s)), playlists: r.playlists.map((p) => ({ ...p, type: 'liste', source: s, artiste: 'Playlist' })).concat((r.ajouts || []).map((p) => ({ ...p, type: 'liste', source: s }))), recents: r.recents.map((t) => avecSource(t, s)), quand: Date.now() };
      V.garder('biblio:' + s, JSON.stringify(biblio));
      if (/titres|playlists/.test(R.section) && !champ.value && !playlist && avant !== JSON.stringify([biblio.titres.length, biblio.titres[0]])) montrer({ garder: !!avant });
    }).catch((e) => { if (String(e) === 'connexion') V.emettre('connexion-requise', s); else if (!biblio && R.section === 'titres') montrer(); }).finally(() => { chargement = null; });
  }
  R.oublier = () => { biblio = null; localStorage.removeItem('biblio:' + L.service()); setTimeout(chargerService, 2500); };
  R.changerService = () => { biblio = null; montrer(); };

  // ---------- une tuile ----------
  const urlImage = (t) => (!t.pochette ? '' : t.source === 'fichier' && !/^(https?|data|asset):/.test(t.pochette) ? V.fichierUrl(`${L.racine}/${t.pochette}`) : t.pochette);
  // sans image : un carré de tissu rayé, dont les couleurs viennent du nom
  function sansImage(x, T, nom) {
    let h = 0; for (const c of nom || '?') h = (h * 31 + c.charCodeAt(0)) % 360;
    x.fillStyle = `hsl(${h} 38% 24%)`; x.fillRect(0, 0, T, T); x.fillStyle = `hsl(${(h + 34) % 360} 52% 44%)`; for (let k = 0; k < 6; k++) x.fillRect(0, T * (0.12 + k * 0.15), T, T * (0.02 + ((h >> k) % 5) * 0.013));
    x.fillStyle = '#fff'; x.font = `700 ${T * 0.5}px Bahnschrift, "Segoe UI"`; x.fillText((nom || '?').trim()[0].toUpperCase(), T * 0.08, T * 0.9);
  }
  async function peindrePochette(x, T, t) {
    try { const i = await V.image(urlImage(t)), k = Math.max(T / i.width, T / i.height); x.drawImage(i, (T - i.width * k) / 2, (T - i.height * k) / 2, i.width * k, i.height * k); } catch { sansImage(x, T, t.nom); }
  }
  // une étoffe en petit : la pochette, tissée là où on a écouté, à nu ailleurs
  async function peindreEtoffe(x, T, p) {
    const P = document.createElement('canvas'); P.width = P.height = T; const px = P.getContext('2d');
    if (p.vue) { try { const i = new Image(); i.src = p.vue; await i.decode(); px.drawImage(i, 0, 0, T, T); } catch { sansImage(px, T, p.nom); } } else await peindrePochette(px, T, p);
    const nb = Math.max(1, p.bandes.length), lh = T / nb;
    x.fillStyle = '#15111a'; x.fillRect(0, 0, T, T); x.globalAlpha = 0.28; x.drawImage(P, 0, 0); x.globalAlpha = 1;
    x.fillStyle = 'rgb(255 255 255 / .10)'; for (let k = 0; k < T; k += 4) x.fillRect(k, 0, 1, T);
    for (let i = 0; i < p.bandes.length; i++) {
      const f = p.etat[i * 4] / 255; if (!f) continue; const Y = i * lh, w = T * f; x.drawImage(P, 0, Y, w, lh, 0, Y, w, lh + 0.5);
      if (p.etat[i * 4 + 1] > 1) { x.fillStyle = 'rgb(245 189 72 / .7)'; x.fillRect(0, Y, w, 1); }
    }
    x.fillStyle = 'rgb(0 0 0 / .13)'; for (let k = 0; k < T; k += 4) { x.fillRect(k, 0, 1, T); x.fillRect(0, k, T, 1); }
  }
  const nomTuile = (t) => V.titrePropre(t.nom) || t.nom || '';
  function tuile(t, k) {
    const et = !!t.bandes, pc = et ? Math.floor(ET.part(t) * 100) : 0;
    return { id: `${et ? 'e' : t.type === 'liste' ? 'l' : 't'}|${t.source}|${t.id || t.fichier || ''}|${t.nom}|${t.artiste}${k ? '|' + k : ''}`, nom: nomTuile(t), sous: et ? (pc ? `${t.artiste}, ${pc} % tissé` : `${t.artiste}, à tisser`) : t.artiste || '', t, peindre: (x, T) => (et ? peindreEtoffe(x, T, t) : t.artiste1 ? peindreArtiste(x, T, t) : peindrePochette(x, T, t)) };
  }
  function poser(titres, opt) {
    const vus = new Map(); affiche = titres.map((t) => { let u = tuile(t); const n = vus.get(u.id) || 0; vus.set(u.id, n + 1); if (n) u = tuile(t, n); return u; });
    M.tenir(null); M.poser(affiche, opt); choisi = null; document.body.classList.toggle('murVide', !affiche.length); alphabet();
  }

  // ---------- les sections ----------
  const bouton = (nom, f, cls = 'bouton') => { const b = V.el('button', cls, nom); b.onclick = f; return b; };
  const dire = (t) => { info.textContent = t; };
  const pluriel = (n, un, des) => `${n.toLocaleString('fr')} ${n > 1 ? des || un + 's' : un}`;
  async function montrer(opt) {
    const n = ++tour, s = L.service(), S = R.section;
    V.$$('#sections button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === S)));
    actions.textContent = ''; idees.textContent = ''; $('#vide').hidden = true; arreterSuite();
    if (champ.value.trim() && !playlist) return chercher();
    if (playlist) {
      actions.append(bouton(playlist.trouve ? '‹ Résultats' : playlist.artiste1 ? '‹ Artistes' : '‹ Playlists', () => { const id = playlist.tuile; playlist = null; montrer().then(() => { if (id) M.montrer(id); }); })); if (playlist.titres && playlist.titres.length > 1) actions.append(bouton('Au hasard', () => { const f = playlist.titres.slice(); for (let a = f.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [f[a], f[b]] = [f[b], f[a]]; } L.jouer(f[0], f, 0); V.aller('chanson'); })); dire(`${playlist.nom}…`);
      try { const p = playlist; if (!p.titres) p.titres = (await L.plateforme('liste', { id: p.id, catalogue: p.catalogue || '', type: p.id.startsWith('l.') ? 'library-albums' : 'playlists' })).titres.map((x) => avecSource(x, p.source)); if (n !== tour) return; dire(`${p.nom}, ${pluriel(p.titres.length, 'titre')}`); poser(p.titres); if (!p.titres.length) vide('Rien à écouter ici', `${L.nomService(s)} ne donne pas de titre pour « ${p.nom} ».`); } catch { if (n === tour) dire('Cette playlist ne s\'ouvre pas pour l\'instant. Réessaie dans un moment.'); }
      return;
    }
    if (S === 'fichiers') {
      await lireFichiers(); if (n !== tour) return;
      actions.append(bouton('Ajouter des fichiers', () => importer(false)), bouton('Ajouter un dossier', () => importer(true)));
      dire(fichiers.length ? pluriel(fichiers.length, 'titre') : ''); poser(fichiers, opt);
      if (!fichiers.length) vide('Ta musique à toi', 'Ajoute des fichiers audio : volta les copie dans son dossier et les accroche ici.'); return;
    }
    if (S === 'suivre') { const f = L.file.slice(L.index + 1); dire(f.length ? `${pluriel(f.length, 'titre')} à suivre` : ''); poser(f.slice(0, 300), opt); if (!f.length) vide('Plus rien à suivre', 'Clic droit sur une pochette : elle jouera juste après.'); return; }
    if (S === 'recents') { const h = L.historique(); dire(h.length ? 'Tes dernières écoutes' : ''); poser(h, opt); if (!h.length) vide('Rien encore', 'Les titres que tu écoutes viendront ici.'); return; }
    if (S === 'etoffes') {
      const p = await etoffes(); if (n !== tour) return; poser(p, opt); const f = p.filter((x) => ET.part(x) > 0.97).length;
      dire(p.length ? `${pluriel(p.length, 'étoffe')}${f ? `, dont ${pluriel(f, 'terminée')}` : ''}. Tire un fil :` : ''); if (p.length) proposer(p); else vide('Rien n\'est encore tissé', 'Écoute une chanson : volta la tisse pendant que tu l\'écoutes.'); return;
    }
    if (!s) { dire(''); poser([]); vide('Ta musique, sur un mur', 'Choisis d\'où vient ta musique. Le son vient de ton compte, et de là seulement.', true); return; }
    chargerService();
    const l = biblio ? (S === 'playlists' ? biblio.playlists : S === 'artistes' ? artistes() : uniquesDe(biblio.titres)) : null;
    if (!l) { dire(chargement ? `Ta musique ${L.nomService(s)} arrive…` : `${L.nomService(s)} ne répond pas.`); const h = L.historique(); poser(h); if (!chargement) actions.append(bouton('Réessayer', () => montrer())); return; }
    dire(S === 'playlists' ? pluriel(l.length, 'playlist ou album', 'playlists et albums') : pluriel(l.length, S === 'artistes' ? 'artiste' : 'titre')); poser(l, opt);
    if (!l.length) vide('Rien ici', `Ajoute de la musique dans ${L.nomService(s)}, ou cherche un titre en haut.`);
  }
  // le même titre du même artiste, ajouté deux fois : une seule pochette au mur
  let faitDe = null, uns = [], arts = [];
  function preparerListes() {
    if (faitDe === biblio.titres) return; faitDe = biblio.titres; const vus = new Set(), m = new Map();
    uns = biblio.titres.filter((t) => { const c = `${V.plier(t.nom)}|${V.plier(t.artiste)}`; if (c.length > 1 && vus.has(c)) return false; vus.add(c); return true; });
    for (const t of uns) { const a = V.artistePrincipal(t.artiste || '') || t.artiste, k = V.plier(a) || a; if (!k) continue; if (!m.has(k)) m.set(k, { type: 'liste', artiste1: true, id: 'a.' + k, source: t.source, nom: a, titres: [] }); m.get(k).titres.push(t); }
    arts = [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' })); arts.forEach((a) => (a.artiste = pluriel(a.titres.length, 'titre')));
  }
  const uniquesDe = () => { preparerListes(); return uns; }, artistes = () => { preparerListes(); return arts; };
  // un artiste : sa pochette, ou quatre de ses albums
  async function peindreArtiste(x, T, a) {
    const vus = new Set(), l = a.titres.filter((t) => t.pochette && !vus.has(t.pochette) && vus.add(t.pochette)).slice(0, 4); if (!l.length) { sansImage(x, T, a.nom); return; }
    if (l.length < 4) { await peindrePochette(x, T, l[0]); return; }
    const c = document.createElement('canvas'); c.width = c.height = T / 2; const y = c.getContext('2d');
    for (let k = 0; k < 4; k++) { await peindrePochette(y, T / 2, l[k]); x.drawImage(c, (k % 2) * T / 2, (k >> 1) * T / 2); }
  }
  // l'alphabet : seulement sur les longues listes rangées par nom
  const alpha = $('#alphabet'); let lettres = null, actuelle = '';
  const initiale = (n) => { const c = V.plier(n).replace(/[^a-z0-9]/g, '')[0]; return !c || /\d/.test(c) ? '#' : c.toUpperCase(); };
  function alphabet() {
    lettres = null; alpha.textContent = ''; actuelle = ''; const longue = !champ.value.trim() && !playlist && (R.section === 'titres' || R.section === 'artistes') && affiche.length > 90; alpha.hidden = !longue; if (!longue) return;
    const n = new Map(); affiche.forEach((u, i) => { const c = initiale(u.nom); if (!n.has(c)) n.set(c, []); n.get(c).push(i); });
    // la liste doit vraiment être rangée : chaque lettre occupe une plage presque continue
    const range = [...n].filter(([, p]) => p[p.length - 1] - p[0] < p.length * 1.5 + 6).length > n.size * 0.7; if (!range) { alpha.hidden = true; return; }
    lettres = [...n].map(([c, p]) => ({ c, i: p[p.length >> 4] })).sort((a, b) => (a.c === '#' ? -1 : b.c === '#' ? 1 : a.c < b.c ? -1 : 1));
    for (const q of lettres) { const b = bouton(q.c, () => { M.defiler(); M.montrer(affiche[q.i].id); }, ''); b.setAttribute('aria-label', `Aller à ${q.c === '#' ? 'autres' : q.c}`); q.b = b; alpha.append(b); }
  }
  function vide(titre, texte, services) {
    $('#vide').hidden = false; $('#videTitre').textContent = titre; $('#videTexte').textContent = texte; const b = $('#videBoutons'); b.textContent = '';
    if (services) for (const s of ['apple', 'spotify', 'ytmusic']) b.append(bouton(L.nomService(s), () => V.feuille.connecter(s), 'bouton plein'));
  }
  V.$$('#sections button').forEach((b) => (b.onclick = () => R.aller(b.dataset.s)));
  R.aller = (s) => { R.section = s; playlist = null; champ.value = ''; $('#effacer').hidden = true; montrer(); };
  async function importer(dossier) {
    const chemins = await V.appel('fichiers_choisir', { dossier }); if (!chemins || !chemins.length) return;
    V.dire('Copie de ta musique…'); const neufs = await V.appel('fichiers_importer', { chemins }), b = await V.appel('biblio_lire'), deja = new Set((b.titres || []).map((t) => t.fichier));
    b.titres = (b.titres || []).concat(neufs.filter((t) => !deja.has(t.fichier))); await V.appel('biblio_ecrire', { donnees: b });
    V.dire(`${pluriel(neufs.length, 'titre ajouté', 'titres ajoutés')}.`); montrer();
  }

  // ---------- chercher : chez toi tout de suite, puis dans tout le catalogue ----------
  let attente = 0;
  champ.addEventListener('input', () => { playlist = null; $('#effacer').hidden = !champ.value; clearTimeout(attente); attente = setTimeout(montrer, 160); });
  $('#effacer').onclick = () => { playlist = null; champ.value = ''; $('#effacer').hidden = true; montrer(); champ.focus(); };
  R.chercher = (q) => { V.aller('mur'); if (q != null) { playlist = null; champ.value = q; $('#effacer').hidden = !q; montrer(); } champ.focus(); };
  // Les résultats : l'artiste, quelques titres à toi, puis tout le catalogue. Des boutons isolent chaque sorte.
  let filtre = 'tout', cherche = null;
  async function chercher() {
    const n = tour, q = champ.value.trim(), s = L.service(), mots = V.plier(q).split(' ').filter(Boolean), vus = new Set();
    const va = (t) => { const x = V.plier(`${t.nom} ${t.artiste} ${t.album || ''}`); return mots.every((m) => x.includes(m)); };
    const uniques = (l) => l.filter((t) => { const c = L.cle(t); if (vus.has(c)) return false; vus.add(c); return true; });
    if (!cherche || cherche.q !== q || cherche.s !== s) { filtre = 'tout'; cherche = { q, s, ici: uniques([...(biblio ? biblio.titres : []), ...fichiers, ...L.historique()].filter(va)).slice(0, 200), loin: null }; }
    const c = cherche; resultats(c);
    // le même mot, dans les paroles de tes chansons
    etoffes().then((p) => { if (n !== tour) return; const h = p.filter((x) => trouver(x, q)).length; if (h) idees.append(bouton(`« ${q} » est chanté dans ${pluriel(h, 'chanson')}`, () => R.fil(q), 'idee')); });
    if (!s) { dire(pluriel(c.ici.length, 'titre')); if (!c.ici.length) vide('Aucun titre trouvé', 'Choisis ta plateforme pour chercher dans tout son catalogue.', true); return; }
    if (c.loin) return;
    dire(`Recherche dans tout ${L.nomService(s)}…`); await V.attendre(260); if (n !== tour) return;
    let r; try { r = await L.plateforme('chercher', { q }); } catch (e) { if (n === tour) dire(String(e) === 'connexion' ? `Connecte-toi à ${L.nomService(s)} pour chercher dans tout son catalogue.` : `${L.nomService(s)} ne répond pas pour l'instant.`); return; }
    const liste = (l, sorte) => (l || []).map((x) => ({ ...x, type: 'liste', source: s, trouve: true, titre: x.artiste, artiste: x.artiste ? `${sorte}, ${x.artiste}` : sorte }));
    vus.clear(); c.ici.forEach((t) => vus.add(L.cle(t)));
    c.loin = { titres: uniques(r.titres.map((t) => avecSource(t, s))), artistes: liste(r.artistes, 'Artiste'), albums: liste(r.albums, 'Album'), playlists: liste(r.playlists, 'Playlist') };
    if (n === tour && cherche === c) resultats(c);
  }
  function resultats(c) {
    const l = c.loin || { titres: [], artistes: [], albums: [], playlists: [] }, nom = L.nomService(c.s), pres = c.ici.slice(0, 6);
    const sortes = { tout: ['Tout', [...l.artistes.slice(0, 1), ...(c.loin ? pres : c.ici), ...l.titres, ...(c.loin ? c.ici.slice(6) : []), ...l.albums, ...l.playlists, ...l.artistes.slice(1)]], ici: ['Ta musique', c.ici], loin: [nom, l.titres], artistes: ['Artistes', l.artistes], albums: ['Albums', l.albums], playlists: ['Playlists', l.playlists] };
    if (!sortes[filtre][1].length) filtre = 'tout'; const tout = sortes[filtre][1];
    actions.textContent = ''; if (c.loin) for (const k in sortes) if (k === 'tout' || sortes[k][1].length) { const b = bouton(sortes[k][0], () => { filtre = k; resultats(c); }); b.setAttribute('aria-pressed', String(k === filtre)); actions.append(b); }
    poser(tout); dire(c.loin && tout.length ? pluriel(tout.length, 'résultat') : ''); $('#vide').hidden = true;
    if (c.loin && !tout.length) vide('Aucun titre trouvé', `Rien pour « ${c.q} ». Essaie avec moins de mots.`);
  }

  // ---------- les étoffes, et celles qui restent à tisser (titres écoutés dont les paroles sont en mémoire) ----------
  async function etoffes() {
    ET.garder(); let p = []; try { p = await ET.toutes(); } catch {}
    if (ET.piece) { p = p.filter((x) => x.cle !== ET.piece.cle); p.push(ET.piece); }
    p.sort((a, b) => b.quand - a.quand);
    const vus = new Set(p.map((x) => x.cle)), cles = Object.keys(localStorage).filter((k) => k.startsWith('par5:'));
    for (const h of L.historique()) {
      const cle = L.cle(h); if (vus.has(cle)) continue;
      const k = cles.find((x) => x.startsWith(`par5:${V.plier(h.artiste)}|${V.plier(V.titrePropre(h.nom))}|`)); if (!k) continue;
      try { const par = JSON.parse(localStorage.getItem(k)); if (!par.synchro) continue; const bandes = par.lignes.filter((l) => l.texte); vus.add(cle); p.push({ ...h, cle, bandes, etat: new Uint8Array(bandes.length * 4), vue: '' }); } catch {}
    }
    return p.slice(0, 400);
  }

  // ---------- tirer un fil ----------
  const mots = (s) => V.plier(s).replace(/'/g, ' ').split(' ').filter(Boolean);
  function trouver(p, texte) {
    const q = mots(texte); if (!q.length) return null;
    for (const b of p.bandes) { if (!b.mots) continue; const m = b.mots.flatMap((w) => mots(w.m).map((s) => ({ s, t: w.t }))), k = m.findIndex((_, a) => q.every((w, d) => m[a + d] && m[a + d].s === w)); if (k >= 0) return { t: m[k].t, b }; }
    return null;
  }
  const VIDES = new Set('avec dans pour mais plus tout tous toute comme quand sans elle elles nous vous leur cette etre fait faire suis sont etait avait bien rien trop meme encore jamais toujours parce alors aussi deja juste sais veux peux peut that this with your what when just like have from they them there then will dont cant know wont were been cause gonna wanna yeah into than some only over here where come back make said want more never ever could would should about aint youre ohoh really another around'.split(' '));
  function proposer(pieces, garde) {
    const n = new Map(), ecrit = new Map();
    pieces.forEach((p) => { const vus = new Set(); p.bandes.forEach((b) => (b.mots || []).forEach((w) => mots(w.m).forEach((s) => { if (s.length > 3 && !VIDES.has(s)) { vus.add(s); if (!ecrit.has(s)) ecrit.set(s, (w.m.toLowerCase().split(/['’]/).find((x) => V.plier(x) === s) || s).replace(/[^\p{L}\p{N}-]/gu, '')); } }))); vus.forEach((s) => n.set(s, (n.get(s) || 0) + 1)); });
    [...n].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, garde ? 4 : 6).forEach(([c, k]) => { const m = ecrit.get(c), b = bouton(m, () => R.fil(m), 'idee'); b.setAttribute('aria-pressed', String(V.plier(garde || '') === c)); b.setAttribute('aria-label', `${m}, chanté dans ${k} chansons`); b.append(V.el('small', '', String(k))); idees.append(b); });
  }
  let trouves = [], suite = 0;
  R.fil = async (mot) => {
    if (V.etoffe.actif) V.etoffe.fermer(); V.aller('mur'); champ.value = ''; $('#effacer').hidden = true; playlist = null; const memeMur = R.section === 'etoffes' && affiche.length && affiche[0].t.bandes; R.section = 'etoffes'; const n = ++tour;
    V.$$('#sections button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === 'etoffes'))); $('#vide').hidden = true;
    const p = await etoffes(); if (n !== tour) return; if (!memeMur || affiche.length !== p.length) poser(p); arreterSuite();
    trouves = affiche.map((u) => ({ u, h: trouver(u.t, mot) })).filter((x) => x.h); M.tenir(trouves.map((x) => x.u.id)); if (trouves[0]) M.montrer(trouves[0].u.id);
    actions.textContent = ''; idees.textContent = ''; proposer(p, mot);
    dire(trouves.length ? `« ${mot} » : ${pluriel(trouves.length, 'chanson')}` : `Aucune de tes chansons écoutées ne chante « ${mot} ».`);
    if (trouves.length > 1) { const b = bouton('Suivre le fil', suivre, 'bouton plein'); b.id = 'bSuivre'; actions.append(b); }
    actions.append(bouton('Lâcher', () => R.aller('etoffes')));
  };
  function arreterSuite() { suite++; R.enSuite = false; const b = $('#bSuivre'); if (b) b.textContent = 'Suivre le fil'; }
  // le même mot, d'une chanson à l'autre
  async function suivre() {
    if (R.enSuite) { arreterSuite(); return; }
    arreterSuite(); const n = suite, l = trouves.slice(); R.enSuite = true; $('#bSuivre').textContent = 'Arrêter';
    for (const { u, h } of l) {
      M.montrer(u.id); M.survoler(u.id); const ok = await jouerA(u.t, h.t - 1500, u.id, false); if (n !== suite) return; if (!ok) continue;
      dire(`« ${h.b.texte} »`); const fin = Math.min(h.b.fin, h.t + 7000) + 600, limite = performance.now() + 14000;
      while (L.position() < fin && performance.now() < limite) { await V.attendre(120); if (n !== suite) return; if (!L.joue || L.cle() !== L.cle(u.t)) { arreterSuite(); return; } }
    }
    arreterSuite(); M.survoler(null); if (L.joue) L.basculer();
  }
  // jouer à un instant précis : on attend que le son avance vraiment avant de sauter (pendant la préparation, un saut se perd)
  async function jouerA(p, ms, id, voir = true) {
    if (p.source === 'systeme' && !L.service()) { V.dire('Ce titre venait d\'une autre app. Choisis ta plateforme pour le rejouer ici.'); return false; }
    const cle = L.cle(p); M.decrocher(id); if (voir) V.aller('chanson');
    if (!(L.piste && L.cle() === cle && L.piste.source !== 'systeme')) {
      const t = { source: p.source === 'systeme' ? L.service() : p.source, id: p.source === 'systeme' ? '' : p.id, nom: p.nom, artiste: p.artiste, album: p.album, ms: p.ms, pochette: p.pochette, fichier: p.fichier };
      L.jouer(t, [t], 0); for (let k = 0; k < 90 && !(L.joue && L.cle() === cle && L.position() > 0); k++) { await V.attendre(200); if (L.piste && L.cle() !== cle) return false; }
      if (!L.joue) return false;
    } else if (!L.joue) await L.basculer();
    if (ms > 1500) await L.aller(ms); return true;
  }

  // ---------- choisir une tuile ----------
  function ouvrir(id) {
    const u = affiche.find((x) => x.id === id); if (!u) return; const t = u.t;
    if (t.type === 'liste') { playlist = { ...t, tuile: id }; montrer(); return; }
    if (t.bandes) { const h = trouves.find((x) => x.u.id === id); arreterSuite(); jouerA(t, h ? h.h.t - 1200 : 0, id); return; }
    if (L.piste && L.cle() === L.cle(t) && L.piste.source !== 'systeme') { V.aller('chanson'); if (!L.joue) L.basculer(); return; }
    M.decrocher(id); const f = affiche.map((x) => x.t).filter((x) => x.type !== 'liste'); if (R.section === 'suivre' && !champ.value) L.jouer(t, null, (L.index = L.file.indexOf(t))); else L.jouer(t, f, f.indexOf(t)); V.aller('chanson');
  }
  const viser = (id) => { if (id === choisi) return; choisi = id; M.survoler(id); const u = id && affiche.find((x) => x.id === id); lu.textContent = u ? `${u.nom}, ${u.sous}` : ''; };
  const toile = $('#monde'); let appui = null;
  toile.addEventListener('pointerdown', (e) => { if (V.vue !== 'mur' || e.button) return; if (document.activeElement === champ) champ.blur(); appui = { x: e.clientX, y: e.clientY, glisse: false }; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener('pointermove', (e) => {
    if (appui) { if (!appui.glisse && Math.abs(e.clientX - appui.x) > 7) { appui.glisse = true; M.prendre(e.clientX); viser(null); } if (appui.glisse) M.tirer(e.clientX); return; }
    const id = M.viser(e.clientX, e.clientY); if (!R.enSuite) viser(id); toile.style.cursor = id || (V.vue === 'mur' && M.surPochette(e.clientX, e.clientY)) ? 'pointer' : '';
  });
  const lacher = (e) => { if (!appui) return; const a = appui; appui = null; if (a.glisse) { M.lacher(); return; } if (e.type === 'pointercancel') return; if (M.surPochette(e.clientX, e.clientY)) { V.aller('chanson'); return; } const id = M.viser(e.clientX, e.clientY); if (id) ouvrir(id); };
  toile.addEventListener('pointerup', lacher); toile.addEventListener('pointercancel', lacher); toile.addEventListener('pointerleave', () => { if (!appui && !R.enSuite) viser(null); });
  toile.addEventListener('contextmenu', (e) => { e.preventDefault(); const id = M.viser(e.clientX, e.clientY), u = id && affiche.find((x) => x.id === id); if (!u || u.t.type === 'liste' || u.t.bandes) return; if (!L.piste) { ouvrir(id); return; } L.ajouterFile(u.t); V.dire(`« ${u.nom} » joue juste après.`, 2200); });
  addEventListener('wheel', (e) => { if (V.vue !== 'mur' || V.feuille.ouverte()) return; M.defiler(); M.avancer((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.028); }, { passive: true });
  // le clavier sur le mur : flèches pour se déplacer, Entrée pour jouer
  R.touche = (k) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[k];
    if (d) { const id = M.voisin(choisi, ...d); if (id) { viser(id); M.montrer(id); } return true; }
    if (k === 'Enter' && choisi) { ouvrir(choisi); return true; } return false;
  };
  champ.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); champ.blur(); viser(null); R.touche('ArrowDown'); } if (e.key === 'Enter' && affiche[0]) { champ.blur(); ouvrir(affiche[0].id); } });

  // ---------- la réglette : où on est sur le mur ----------
  const reglette = $('#reglette'), curseur = $('#regletteCurseur');
  setInterval(() => { if (V.vue !== 'mur' || document.body.classList.contains('veille')) return; const k = M.part(); reglette.hidden = k == null || !!lettres; if (lettres) { const i = M.milieu(), q = lettres.reduce((a, b) => (b.i <= i && b.i > (a ? a.i : -1) ? b : a), null) || lettres[0]; if (q.c !== actuelle) { actuelle = q.c; lettres.forEach((x) => x.b.setAttribute('aria-current', String(x === q))); } } if (k != null) curseur.style.transform = `translateX(${k * (reglette.clientWidth - curseur.clientWidth)}px)`; }, 60);
  const aller = (e) => { const r = reglette.getBoundingClientRect(); M.allerPart(V.borne((e.clientX - r.left - 35) / (r.width - 70), 0, 1)); };
  reglette.addEventListener('pointerdown', (e) => { reglette.setPointerCapture(e.pointerId); aller(e); reglette.onpointermove = aller; }); reglette.addEventListener('pointerup', () => { reglette.onpointermove = null; });

  // « À suivre » n'apparaît que quand des titres attendent
  const attend = () => { $('#sections [data-s=suivre]').hidden = !(L.file.length > L.index + 1) && R.section !== 'suivre'; if (R.section === 'suivre' && !champ.value) montrer({ garder: true }); };
  V.sur('file', attend); V.sur('piste', attend);
  R.montrer = montrer; R.playlist = () => playlist; R.retour = () => { if (playlist && playlist.trouve) { playlist = null; montrer(); return true; } if (champ.value) { champ.value = ''; $('#effacer').hidden = true; montrer(); return true; } if (playlist) { playlist = null; montrer(); return true; } if (trouves.length && R.section === 'etoffes') { trouves = []; R.aller('etoffes'); return true; } return false; };
  R.demarrer = async () => { await lireFichiers(); if (!L.service() && fichiers.length) R.section = 'fichiers'; if (L.service()) { try { const c = JSON.parse(localStorage.getItem('biblio:' + L.service()) || 'null'); if (c) biblio = c; } catch {} } montrer(); };
})();
