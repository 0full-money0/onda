// volta — où se passe la chanson ? La langue, les villes citées et le sujet des paroles choisissent les photos de l'edit (photos.js).
// Tout se fait sur le PC : les paroles ne sont envoyées nulle part. Le plan est dans docs/VOL.md.
'use strict';
(() => {
  const D = V.decors = {}, { min } = Math;
  // pays (rien = partout), themes : les sujets qui y mènent, du plus fort au moins fort (voir themes.js)
  const LIEUX = {
    rome: { pays: 'it', themes: 'ville couronne temps monde nuit etoile oeil danse' }, venise: { pays: 'it', themes: 'coeur bouche mer pluie fantome nuit telephone' }, amalfi: { pays: 'it', themes: 'mer soleil vol danse verre avion papillon' },
    toscane: { pays: 'it', themes: 'fleur feuille route soleil verre maison papillon vol' }, naples: { pays: 'it', themes: 'feu eclair diamant pluie temps' },
    paris: { pays: 'fr', themes: 'ville coeur bouche nuit telephone temps danse pluie' }, provence: { pays: 'fr', themes: 'fleur soleil feuille papillon verre maison' }, bretagne: { pays: 'fr', themes: 'mer pluie vol fantome eclair' },
    andalousie: { pays: 'es', themes: 'soleil coeur danse feu fleur temps maison bouche ville nuit' }, tropiques: { pays: 'es', themes: 'mer danse nuit verre papillon route pluie diamant' }, rio: { pays: 'pt', themes: 'mer danse soleil coeur ville nuit etoile monde vol' },
    newyork: { pays: 'us', themes: 'ville diamant nuit temps couronne danse route telephone' }, californie: { pays: 'us', themes: 'soleil route mer etoile' }, londres: { pays: 'gb', themes: 'ville temps pluie telephone couronne nuit' },
    japon: { pays: 'ja', themes: 'fleur temps coeur monde soleil papillon neige vol fantome couronne' }, tokyo: { pays: 'ja', themes: 'ville nuit danse telephone diamant route pluie eclair' }, medina: { pays: 'ar', themes: 'soleil nuit ville couronne coeur temps danse etoile feu' },
    // les sujets, dans toutes les langues
    neige: { themes: 'neige bonhomme noel' }, foret: { themes: 'feuille' }, ocean: { themes: 'mer' }, ville: { themes: 'ville telephone nuit' }, route: { themes: 'route' }, fete: { themes: 'danse verre' }, chateau: { themes: 'couronne' }, etoiles: { themes: 'etoile monde nuit' },
    fleurs: { themes: 'fleur bouche' }, pluie: { themes: 'pluie' }, feu: { themes: 'feu' }, soleil: { themes: 'soleil' }, coeur: { themes: 'coeur bouche' }, orage: { themes: 'eclair' }, oiseaux: { themes: 'vol' }, avion: { themes: 'avion' }, temps: { themes: 'temps' }, lune: { themes: 'nuit oeil' }, brume: { themes: 'fantome oeil' }, or: { themes: 'diamant' }, papillon: { themes: 'papillon' }, maison: { themes: 'maison' },
  };
  D.liste = LIEUX;

  // =============================== DE QUEL PAYS PARLE-T-ON ? ===============================
  const MOTS = {
    it: 'che non per sono una della nel il gli mi ti anche piu perche questo questa come cosa sei ho hai io lo con di e un quando sempre dove ma senza solo mia mio tuo tua voglio nella degli dei',
    fr: 'je tu il elle nous vous les des est pas que qui dans pour sur avec une mon ma mes ton ta moi toi j c l d n qu t s m et le la un on tout mais plus comme quand sans suis',
    es: 'que no por para una los las el en y mi tu te me con como pero cuando yo si es esta estoy sin muy porque donde del al lo eres todo quiero soy mas un',
    pt: 'que nao uma para com voce eu os as em meu minha por mas quando sem isso ela ele um do da no na sou muito mais foi e o te',
    en: 'the you and to of my your that it is in me i we for on be this what with don t m re s ll know just like all but are was so no can when',
    de: 'ich du nicht und die der das ist mein dein wir ein eine mit auf fur wenn aber nur mir dich mich so was wie zu im in es sie',
  }, SENS = new Map(); for (const [l, m] of Object.entries(MOTS)) for (const w of m.split(' ')) SENS.set(w, [...(SENS.get(w) || []), l]);
  const PAYS = { it: ['it'], fr: ['fr'], es: ['es'], pt: ['pt'], ja: ['ja'], ar: ['ar'] };
  D.langue = (texte) => {
    const n = (r) => (texte.match(r) || []).length, tot = n(/\p{L}/gu) || 1; if (n(/[\u3040-\u30ff]/g) / tot > 0.08) return 'ja'; if (n(/[\u0600-\u06ff]/g) / tot > 0.25) return 'ar'; if (n(/[\u0400-\u04ff\uac00-\ud7af\u4e00-\u9fff\u0900-\u0dff\u0370-\u03ff\u0590-\u05ff\u0e00-\u0eff]/g) / tot > 0.25) return null;
    const S = {}, M = V.plier(texte).split(/[^a-z]+/).filter(Boolean); for (const w of M) { const l = SENS.get(w); if (l) for (const q of l) S[q] = (S[q] || 0) + 1 / l.length; }
    const T = Object.entries(S).sort((a, b) => b[1] - a[1]); return T.length && M.length > 8 && T[0][1] / M.length > 0.1 && (!T[1] || T[0][1] > T[1][1] * 1.25) ? T[0][0] : null;
  };
  // les endroits cités : un seul mot suffit pour y aller
  const CITES = { rome: 'roma rome romano romana colosseo vaticano', venise: 'venezia venise venice gondola gondole', amalfi: 'amalfi capri sicilia sicile sicily positano sardegna sardaigne', toscane: 'toscana toscane tuscany firenze florence pisa siena', naples: 'napoli naples vesuvio vesuve',
    paris: 'paris parisien parisienne seine eiffel montmartre', provence: 'provence marseille avignon', bretagne: 'bretagne brest', andalousie: 'madrid sevilla seville granada andalucia barcelona barcelone flamenco', tropiques: 'cuba habana havana caribe caraibes jamaica hawaii ibiza bahamas tropical puertorico',
    rio: 'rio janeiro copacabana ipanema samba', newyork: 'newyork york brooklyn manhattan bronx harlem broadway', californie: 'california californie hollywood malibu angeles miami', londres: 'london londres piccadilly soho', japon: 'kyoto fuji sakura geisha', tokyo: 'tokyo shibuya shinjuku osaka',
    medina: 'marrakech casablanca alger tunis sahara medina cairo caire dubai', route: 'texas vegas arizona nevada', etoiles: 'mars jupiter saturn' }, OU = new Map(); for (const [n, m] of Object.entries(CITES)) for (const w of m.split(' ')) if (!OU.has(w)) OU.set(w, n);
  // un pays nommé ouvre tout le pays ; seule une ville nommée fixe la ville
  const NATIONS = { it: 'italia italie italy italiano italiana italiani italien italienne italian', fr: 'france francais francaise french francia', es: 'espana espagne spain espagnol spanish', pt: 'brasil brazil bresil portugal', ja: 'japon japan nippon japanese', ar: 'maroc morocco algerie tunisie egypte liban arabe' }, NA = new Map(); for (const [n, m] of Object.entries(NATIONS)) for (const w of m.split(' ')) NA.set(w, n);
  D.nations = (texte) => new Set(V.plier(texte).split(/[^a-z]+/).map((w) => NA.get(w)).filter(Boolean));
  D.cites = (texte) => { const m = new Map(); for (const w of V.plier(texte).split(/[^a-z]+/)) { const n = OU.get(w); if (n) m.set(n, (m.get(n) || 0) + 1); } return m; };

  // Choisir les lieux du film : quatre au plus. Le refrain garde le sien ; un couplet va là où ses mots l'emmènent.
  // parties : [{ texte, themes: [du plus fort au moins fort], refrain }], chanson : les thèmes de toute la chanson
  D.choisir = (texte, titre, parties, chanson, r) => {
    const langue = D.langue(texte), pays = new Set(PAYS[langue] || []), partout = D.cites(texte + ' ' + titre), nations = D.nations(texte + ' ' + titre); for (const n of nations) pays.add(n); for (const n of partout.keys()) if (LIEUX[n].pays) pays.add(LIEUX[n].pays); if (pays.has('us') && !pays.has('gb') && partout.has('londres')) pays.add('gb');
    const parler = (n, th, ici) => {   // à quel point ce lieu va avec ces mots
      const l = LIEUX[n]; if (l.pays && !pays.has(l.pays)) return -99; const T = l.themes.split(' '); let s = l.pays ? ((PAYS[langue] || []).includes(l.pays) ? 2 : 1) + (th[0] && T.includes(th[0].nom) ? 1.4 : 0) : 0;   // le pays compte, encore plus s'il va avec le sujet : une chanson française sur le feu montre du feu
      s += (ici && ici.has(n) ? 9 : 0) + (nations.has(l.pays) ? 2.5 : 0) + (partout.has(n) ? 2 + min(3, partout.get(n)) : 0);
      th.slice(0, 3).forEach((q, k) => { const i = T.indexOf(q.nom); if (i >= 0) s += [3.2, 1.6, 0.8][k] * (1.12 - i * 0.05); }); chanson.slice(0, 2).forEach((q, k) => { if (T.includes(q.nom)) s += 1.3 - k * 0.6; }); return s;
    };
    const noms = Object.keys(LIEUX).filter((n) => (V.photos[n] || []).length), pris = new Map(), haut = (th, ici, sauf, parmi) => { let m = null, b = -98; for (const n of parmi || noms) { const s = parler(n, th, ici) + r() * 0.9 - (sauf === n ? 3.4 : 0); if (s > b) { b = s; m = n; } } return m; };
    const refrain = haut(chanson, D.cites(titre), null); pris.set(refrain, 1); let av = null;
    const R = parties.map((p) => { const n = p.refrain ? refrain : haut(p.themes, D.cites(p.texte), av, pris.size >= 4 ? [...pris.keys()] : null); pris.set(n, 1); av = n; return n; });
    D.dernier = { langue, pays: [...pays], refrain }; return R;
  };
})();
