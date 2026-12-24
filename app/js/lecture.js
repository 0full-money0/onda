// volta — la lecture. Trois origines du son, jamais d'autre :
//  1. ta plateforme (Apple Music, Spotify, YouTube Music), dans sa fenêtre cachée, avec ton compte ;
//  2. tes fichiers ;
//  3. une autre app du PC (volta la suit : titre, position, pochette).
'use strict';
(() => {
  const L = V.lecture = { piste: null, joue: false, file: [], index: -1, racine: '' };
  const audio = V.$('#lecteurFichier');
  const PLATEFORMES = { apple: 'Apple Music', spotify: 'Spotify', ytmusic: 'YouTube Music' };
  L.nomService = (s) => PLATEFORMES[s] || '';
  // Le son sort des haut-parleurs un peu après la position que donne le lecteur. Mesuré : ~0,45 s pour Apple Music.
  const LATENCE = { apple: 450, spotify: 300, ytmusic: 180, fichier: 60, systeme: 0 };

  // ---------- l'horloge : la position entendue, en ms ----------
  let ref = { pos: 0, a: performance.now(), joue: false };
  const brute = () => (ref.joue ? ref.pos + (performance.now() - ref.a) : ref.pos);
  L.cle = (p = L.piste) => (p ? `${V.plier(V.artistePrincipal(p.artiste))}|${V.plier(V.titrePropre(p.nom))}` : '');
  L.reglageFin = 0;   // ton propre réglage pour ce titre (touches [ et ])
  L.position = () => brute() - (LATENCE[L.piste ? L.piste.source : 'systeme'] || 0) - (+V.reglages.retardSon || 0) + L.reglageFin;
  L.duree = () => (L.piste && L.piste.ms) || 0;
  // une nouvelle mesure de position : petits écarts lissés (les paroles ne tremblent pas), gros écarts appliqués d'un coup
  function caler(pos, joue, quand = Date.now()) {
    const p = pos + (joue ? Math.max(0, Date.now() - quand) : 0), actuel = brute();
    if (joue && ref.joue && Math.abs(p - actuel) < 220) ref = { pos: actuel + (p - actuel) * 0.35, a: performance.now(), joue };
    else ref = { pos: p, a: performance.now(), joue };
    if (L.joue !== joue) { L.joue = joue; V.emettre('joue', joue); }
  }

  // ---------- la plateforme ----------
  const plat = (op, args) => V.appel('plateforme', { op, args });
  let service = '';
  L.service = () => service;
  L.choisirService = (s) => { service = s; V.appel('regler', { patch: { service: s } }).catch(() => {}); };
  async function ouvrirPlateforme() {
    if (!service) throw 'aucune';
    if ((await V.appel('plateforme_service').catch(() => '')) !== service) {
      await V.appel('plateforme_ouvrir', { service, voir: false });
      await V.attendre(1500);
    }
  }
  L.plateforme = async (op, args) => { await ouvrirPlateforme(); const r = await plat(op, args); if (!r.ok) throw r.pourquoi || 'erreur'; return r; };
  L.compte = async () => { try { return await L.plateforme('compte'); } catch (e) { return { connecte: false, pourquoi: String(e) }; } };

  // ---------- jouer ----------
  let jeton = 0, rates = 0;
  L.jouer = async (piste, file, index, auto) => {
    const n = ++jeton; L.fini = false; if (!auto) rates = 0;
    if (file) { if (L.station) { L.station = null; V.emettre('station', null); } L.file = file; L.index = index ?? file.indexOf(piste); }
    const avant = L.piste;
    L.piste = { ...piste };
    L.reglageFin = +(localStorage.getItem('fin:' + L.cle()) || 0);
    caler(0, false);
    V.emettre('piste', L.piste); remplir();
    // on fait taire l'autre origine
    if (piste.source === 'fichier') { if (avant && avant.source !== 'fichier' && avant.source !== 'systeme') plat('silence').catch(() => {}); }
    else { audio.pause(); }
    try {
      if (piste.source === 'fichier') {
        audio.src = V.fichierUrl(`${L.racine}/${piste.fichier}`);
        audio.volume = L.volume; await audio.play();
      } else {
        // un titre venu d'une autre plateforme (l'historique, par exemple) est cherché par son nom sur la tienne
        if (piste.source !== service) L.piste.source = service || piste.source;
        const ordre = { id: piste.source === service ? piste.id || '' : '', q: `${piste.nom} ${V.artistePrincipal(piste.artiste)}`, volume: L.volume };
        let r;
        try { r = await L.plateforme('jouer', ordre); } catch (e) {
          // juste après l'ouverture, la page de la plateforme peut ne pas être prête : on réessaie une fois
          if (n !== jeton) return;
          if (/^(connexion|introuvable|premium|aucune)$/.test(String(e))) throw e;
          V.dire(`${L.nomService(piste.source)} se réveille…`, 2500);
          await V.attendre(3000);
          if (n !== jeton) return;
          r = await L.plateforme('jouer', ordre);
        }
        if (n !== jeton) return;
        if (L.volume < 1) poserVolume();
        if (r.enCours) V.dire(`${L.nomService(piste.source)} prépare le titre…`, 2500);
        sonde(true);
      }
      V.appel('touches', { oui: true }).catch(() => {});
      historique(piste); rates = 0;
    } catch (e) {
      if (n !== jeton) return;
      const p = String(e);
      // dans une liste qui s'enchaîne, un titre qui ne part pas n'arrête pas la musique : on passe au suivant
      if (auto && !/^(connexion|premium|aucune)$/.test(p) && ++rates < 6 && L.index + 1 < L.file.length) { V.dire(`« ${piste.nom} » n'est pas disponible, on passe au suivant.`, 2500); await V.attendre(900); if (n === jeton) L.suivant(1, true); return; }
      if (p === 'connexion') { V.dire(`Connecte-toi à ${L.nomService(piste.source)} pour jouer ce titre.`); V.emettre('connexion-requise', piste.source); }
      else if (p === 'introuvable') V.dire(`${L.nomService(piste.source)} n'a pas ce titre. volta ne prend jamais le son ailleurs.`);
      else if (p === 'premium') V.dire('Spotify demande un compte Premium pour jouer depuis une autre app.');
      else if (p === 'aucune') { V.dire('Choisis ta plateforme dans les réglages pour écouter.'); V.emettre('ouvrir-panneau', 'reglages'); }
      else V.dire(`Le titre n'a pas pu démarrer (${p}).`);
      caler(0, false); V.emettre('rate');
    }
  };
  L.basculer = async () => {
    if (!L.piste) return;
    if (L.piste.source === 'systeme') return V.appel('ordre_systeme', { nom: 'toggle' });
    if (L.fini) return L.jouer(L.piste, null);   // la chanson était finie : on la relance du début
    if (L.piste.source === 'fichier') return audio.paused ? audio.play() : audio.pause();
    const pos = brute();
    if (L.joue) { caler(pos, false); await L.plateforme('pause').catch(() => {}); }
    else { caler(pos, true); await L.plateforme('reprendre').catch(() => {}); }
    sonde(true);
  };
  L.aller = async (ms) => {
    if (!L.piste || L.piste.source === 'systeme') return;
    ms = V.borne(ms, 0, Math.max(0, L.duree() - 500));
    if (L.fini) { await L.jouer(L.piste, null); if (ms < 1500) return; }
    caler(ms, L.joue);
    if (L.piste.source === 'fichier') audio.currentTime = ms / 1000;
    else { await L.plateforme('aller', { ms }).catch(() => {}); sonde(true); }
    V.emettre('saut', ms);
  };
  L.suivant = (pas = 1, auto = false) => {
    if (L.piste && L.piste.source === 'systeme') return V.appel('ordre_systeme', { nom: pas > 0 ? 'next' : 'prev' });
    if (pas < 0 && brute() > 4000) return L.aller(0);
    const i = L.index + pas;
    if (i >= 0 && i < L.file.length) L.jouer(L.file[i], null, (L.index = i), auto);
    else if (pas > 0 && L.station) remplir().then((plus) => { if (plus) L.suivant(1, auto); else if (auto) terminer(); });
    else if (pas > 0 && auto) terminer();
  };
  // ---------- la station d'une chanson (Apple Music) : la suite se choisit toute seule, sans fin ----------
  let demande = null;
  const enFile = (l) => { const vus = new Set(L.file.slice(-80).map((x) => L.cle(x))); return l.filter((t) => !vus.has(L.cle(t)) && vus.add(L.cle(t))).map((t) => ({ ...t, source: 'apple' })); };
  L.stationPossible = () => service === 'apple' && !!L.piste && L.piste.source === 'apple';
  L.creerStation = async () => {
    if (!L.stationPossible()) return; const p = L.piste;
    if (L.station) { L.station = null; L.file = L.file.slice(0, L.index + 1); V.emettre('station', null); V.emettre('file', L.file); V.dire('Station arrêtée.', 2000); return; }
    V.dire('Création de la station…', 2500);
    try {
      const r = await L.plateforme('station', { id: p.id || '', q: `${p.nom} ${V.artistePrincipal(p.artiste)}` }); if (L.piste !== p) return;
      L.file = [p]; L.index = 0; const l = enFile(r.titres); if (!l.length) throw 'introuvable';
      L.file.push(...l); L.station = { id: r.station, nom: r.nom || `Station ${p.nom}` }; V.emettre('station', L.station); V.emettre('file', L.file); V.dire(`${L.station.nom} : la suite ressemble à cette chanson.`, 3200);
    } catch (e) { V.dire(String(e) === 'connexion' ? 'Connecte-toi à Apple Music pour créer une station.' : 'Apple Music n\'a pas de station pour ce titre.'); }
  };
  // il reste peu de titres : on demande la suite pendant que la chanson joue
  function remplir() {
    const s = L.station; if (!s || L.file.length - L.index > 4) return Promise.resolve(false); if (demande) return demande;
    demande = L.plateforme('station', { station: s.id, nom: s.nom }).then((r) => { if (L.station !== s) return false; const l = enFile(r.titres); L.file.push(...l); V.emettre('file', L.file); return l.length > 0; }).catch(() => false).finally(() => { demande = null; });
    return demande;
  }
  // plus rien après : la chanson revient à son début, arrêtée, prête à repartir
  function terminer() { jeton++; L.fini = true; caler(0, false); V.emettre('fini'); }
  // le volume de volta (celui du PC reste à part), gardé d'une chanson à l'autre
  L.volume = V.borne(+(localStorage.getItem('volume') ?? 1), 0, 1);
  const poserVolume = () => { audio.volume = L.volume; if (L.piste && !/^(fichier|systeme)$/.test(L.piste.source)) plat('volume', { v: L.volume }).catch(() => {}); };
  let volT = 0;
  L.reglerVolume = (d) => { if (!L.piste || L.piste.source === 'systeme') return; L.volume = V.borne(Math.round((L.volume + d) * 20) / 20, 0, 1); V.garder('volume', String(L.volume)); V.dire(`Volume ${Math.round(L.volume * 100)} %`, 1100); clearTimeout(volT); volT = setTimeout(poserVolume, 90); };
  L.ajouterFile = (piste) => { L.file.splice(L.index + 1, 0, piste); V.emettre('file', L.file); };
  L.reglerFin = (d) => {
    L.reglageFin = V.borne(L.reglageFin + d, -2000, 2000);
    V.garder('fin:' + L.cle(), String(L.reglageFin));
    V.dire(`Paroles ${L.reglageFin >= 0 ? 'en avance' : 'en retard'} de ${Math.abs(L.reglageFin / 1000).toFixed(2)} s pour ce titre`, 1600);
  };

  // ---------- le fichier ----------
  audio.addEventListener('play', () => caler(audio.currentTime * 1000, true));
  audio.addEventListener('playing', () => caler(audio.currentTime * 1000, true));
  audio.addEventListener('pause', () => L.fini || audio.ended || caler(audio.currentTime * 1000, false));
  audio.addEventListener('seeked', () => caler(audio.currentTime * 1000, !audio.paused));
  audio.addEventListener('loadedmetadata', () => { if (L.piste && L.piste.source === 'fichier' && !L.piste.ms) L.piste.ms = audio.duration * 1000; });
  audio.addEventListener('ended', () => L.suivant(1, true));
  setInterval(() => { if (L.piste && L.piste.source === 'fichier' && !audio.paused) caler(audio.currentTime * 1000, true); }, 1000);

  // ---------- la sonde de la plateforme : position exacte toutes les 1,5 s ----------
  let sondeT = 0, finVue = 0;
  async function sonde(vite) {
    clearTimeout(sondeT);
    const p = L.piste;
    if (!p || p.source === 'fichier' || p.source === 'systeme') return;
    if (vite) await V.attendre(400);
    try {
      const r = await plat('etat');
      if (p !== L.piste || L.fini) return;
      if (r.ok) {
        if (r.duree > 0 && !p.ms) p.ms = r.duree;
        // Fin du titre. La plateforme s'arrête au bout, ou remet son compteur à zéro (Apple Music) : dans ce cas, c'est
        // notre horloge, qui avançait encore, qui dit qu'on était arrivé à la fin.
        const bout = p.ms > 0 && ref.joue && brute() > p.ms - 4000;
        // Et si la plateforme a enchaîné d'elle-même (un autre titre, ou un temps qui dépasse la durée), on reprend la main.
        const parti = r.autre || (r.joue && p.ms > 0 && r.pos > Math.max(p.ms, r.duree || 0) + 3000);
        if (parti || (!r.joue && p.ms && r.pos > p.ms - 2500 && Date.now() - finVue > 5000) || (bout && r.pos < 4000)) { finVue = Date.now(); if (r.joue && (parti || !L.file[L.index + 1])) plat('silence').catch(() => {}); L.suivant(1, true); return; }
        caler(r.pos, r.joue, r.a);
      }
    } catch {}
    sondeT = setTimeout(sonde, !L.joue ? 3000 : p.ms && brute() > p.ms - 6000 ? 400 : 1500);   // plus souvent vers la fin : la suite part sans blanc
  }

  // ---------- une autre app du PC ----------
  let systeme = null;
  const suivreSysteme = (s) => {
    systeme = s;
    const nous = L.piste && L.piste.source !== 'systeme';
    if (nous && (L.joue || Date.now() - (L.pauseDepuis || 0) < 60000)) return;   // c'est volta qui joue : on ne se laisse pas distraire
    if (!s || !s.titre) { V.suivi.oublier(); if (L.piste && L.piste.source === 'systeme') { L.piste = null; caler(0, false); V.emettre('piste', null); } return; }
    const vu = V.suivi.lire(s, () => { if (systeme && systeme.titre === s.titre) suivreSysteme(systeme); });
    if (!vu) return;   // la vraie durée arrive : on garde l'écran d'avant un court instant
    if (!L.piste || L.piste.source !== 'systeme' || L.piste.nom !== s.titre || L.piste.artiste !== s.artiste) {
      L.piste = { source: 'systeme', nom: s.titre, artiste: s.artiste, album: s.album, ms: vu.ms, perdu: vu.perdu, pochette: L.pochetteSysteme || '', app: s.app };
      L.reglageFin = +(localStorage.getItem('fin:' + L.cle()) || 0);
      V.emettre('piste', L.piste);
    }
    if (vu.ms) L.piste.ms = vu.ms;
    if (L.piste.perdu && !vu.perdu) { L.piste.perdu = false; V.emettre('piste', L.piste); }
    caler(vu.pos, s.joue, vu.a);
  };
  V.sur('joue', (j) => { if (!j) L.pauseDepuis = Date.now(); });
  V.ecouter('systeme', suivreSysteme);
  V.ecouter('pochette', (u) => { L.pochetteSysteme = u; if (L.piste && L.piste.source === 'systeme') { L.piste.pochette = u; V.emettre('pochette', u); } });
  V.ecouter('touche', (k) => { if (k === 'toggle') L.basculer(); else L.suivant(k === 'next' ? 1 : -1); });

  // ---------- l'historique (Récents de tes fichiers et de la plateforme) ----------
  function historique(p) {
    try {
      const h = JSON.parse(localStorage.getItem('historique') || '[]').filter((x) => !(x.nom === p.nom && x.artiste === p.artiste));
      h.unshift({ ...p, quand: Date.now() });
      V.garder('historique', JSON.stringify(h.slice(0, 60)));
    } catch {}
  }
  L.historique = () => { try { return JSON.parse(localStorage.getItem('historique') || '[]'); } catch { return []; } };

  L.demarrer = async (d) => {
    service = (d.reglages && d.reglages.service) || '';
    L.racine = await V.appel('fichiers_dossier').catch(() => '');
    L.pochetteSysteme = d.pochette || '';
    if (d.systeme && d.systeme.titre) suivreSysteme(d.systeme);
    // la plateforme se charge en arrière-plan dès le départ : le premier titre part plus vite
    if (service) V.appel('plateforme_ouvrir', { service, voir: false }).catch(() => {});
  };
})();
