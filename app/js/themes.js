// volta — de quoi parle la chanson ? Les mots des paroles (français, anglais, espagnol) donnent à l'edit ses décors et ses objets.
'use strict';
(() => {
  // les formes, dans un carré de 100 : [ce qui est plein, ce qu'on enlève]
  const rond = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const branches = (n, R, q, dep = 0) => { let d = ''; for (let k = 0; k < n * 2; k++) { const a = k * Math.PI / n - Math.PI / 2 + dep, l = k % 2 ? q : R; d += `${k ? 'L' : 'M'}${(50 + Math.cos(a) * l).toFixed(1)} ${(50 + Math.sin(a) * l).toFixed(1)}`; } return d + 'Z'; };
  const baton = (x1, y1, x2, y2, w) => { const l = Math.hypot(x2 - x1, y2 - y1), a = (y2 - y1) / l * w, b = (x1 - x2) / l * w; return `M${x1 + a} ${y1 + b}L${x2 + a} ${y2 + b}L${x2 - a} ${y2 - b}L${x1 - a} ${y1 - b}Z`; };
  const tour = (n, f) => Array.from({ length: n }, (_, k) => f(Math.cos(k * 2 * Math.PI / n - Math.PI / 2), Math.sin(k * 2 * Math.PI / n - Math.PI / 2))).join('');
  const FORMES = {
    coeur: ['M50 90C20 66 6 50 6 32C6 17 17 8 29 8C38 8 46 13 50 21C54 13 62 8 71 8C83 8 94 17 94 32C94 50 80 66 50 90Z'],
    etoile: [branches(5, 48, 20)], eclat: [branches(4, 48, 9)],
    flocon: [tour(6, (c, s) => baton(50, 50, 50 + c * 47, 50 + s * 47, 3.4) + [1, -1].map((g) => { const x = 50 + c * 27, y = 50 + s * 27, a = Math.atan2(s, c) + g * 0.95; return baton(x, y, x + Math.cos(a) * 17, y + Math.sin(a) * 17, 3); }).join(''))],
    lune: ['M62 6A46 46 0 1 0 94 68A38 38 0 0 1 62 6Z'],
    soleil: [rond(50, 50, 23) + tour(12, (c, s) => baton(50 + c * 31, 50 + s * 31, 50 + c * 47, 50 + s * 47, 3.2))],
    goutte: ['M50 4C62 28 80 44 80 64A30 30 0 0 1 20 64C20 44 38 28 50 4Z'],
    flamme: ['M52 4C58 24 82 36 82 64A32 32 0 0 1 18 64C18 50 26 42 32 32C36 42 40 44 44 44C48 34 44 18 52 4Z'],
    oiseau: ['M2 34C18 20 38 24 50 46C62 24 82 20 98 34C82 32 66 42 50 64C34 42 18 32 2 34Z'],
    fleur: [tour(6, (c, s) => rond(50 + c * 27, 50 + s * 27, 17)) + rond(50, 50, 18), rond(50, 50, 10)],
    diamant: ['M24 14H76L96 38L50 92L4 38Z', baton(4, 38, 96, 38, 1.6) + baton(34, 38, 50, 92, 1.4) + baton(66, 38, 50, 92, 1.4) + baton(34, 38, 50, 14, 1.4) + baton(66, 38, 50, 14, 1.4)],
    bateau: ['M46 4V62H12ZM54 16V62H86ZM4 70H96L80 92H20Z'],
    maison: ['M50 8L94 46H82V88H60V60H40V88H18V46H6Z'], avion: ['M96 8L4 46L36 58L44 92L58 68L80 84Z', baton(38, 57, 90, 14, 1.4)],
    papillon: ['M50 40C40 8 4 6 8 34C10 52 30 56 42 54C24 58 20 84 36 84C46 84 50 66 50 58C50 66 54 84 64 84C80 84 76 58 58 54C70 56 90 52 92 34C96 6 60 8 50 40Z'],
    oeil: ['M3 50C24 16 76 16 97 50C76 84 24 84 3 50Z', 'M50 30a20 20 0 1 0 .1 0ZM50 40a10 10 0 1 1 -.1 0Z'],
    couronne: ['M10 82L4 26L28 48L50 14L72 48L96 26L90 82Z'], eclair: ['M60 2L16 56H46L36 98L84 40H54Z'],
    sapin: ['M50 4L74 36H62L84 66H57V94H43V66H16L38 36H26Z'], feuille: ['M10 90C4 40 36 10 90 10C92 64 62 94 24 80Z', baton(18, 84, 72, 28, 1.5)],
    note: ['M36 16L88 4V70A15 12 0 1 1 78 59V30L46 37V84A15 12 0 1 1 36 73Z'],
    horloge: [rond(50, 50, 47), 'M50 12a38 38 0 1 0 .1 0Z', baton(50, 53, 50, 21, 3) + baton(48, 50, 73, 62, 3)],
    monde: [rond(50, 50, 47), 'M50 8a42 42 0 1 0 .1 0Z', baton(6, 50, 94, 50, 2) + baton(50, 6, 50, 94, 2) + baton(13, 28, 87, 28, 2) + baton(13, 72, 87, 72, 2) + 'M50 5C16 30 16 70 50 95L50 91C22 68 22 32 50 9ZM50 5C84 30 84 70 50 95L50 91C78 68 78 32 50 9Z'],
    voiture: ['M4 64L14 58L28 34H66L82 56L96 62V76H84A11 11 0 0 0 62 76H38A11 11 0 0 0 16 76H4Z' + rond(27, 78, 8) + rond(73, 78, 8), 'M34 41H46V55H27ZM52 41H63L72 55H52Z'],
    bouche: ['M4 46C22 30 34 22 42 22C46 22 48 26 50 28C52 26 54 22 58 22C66 22 78 30 96 46C80 72 64 80 50 80C36 80 20 72 4 46Z', 'M14 47C34 43 66 43 86 47C66 52 34 52 14 47Z'],
    fantome: ['M16 94V42A34 34 0 0 1 84 42V94L67 80L50 94L33 80Z', rond(38, 44, 6) + rond(62, 44, 6)],
    verre: ['M10 10H90L54 54V84H72V93H28V84H46V54Z'], telephone: ['M30 3H70Q78 3 78 11V89Q78 97 70 97H30Q22 97 22 89V11Q22 3 30 3Z', 'M30 14H70V82H30Z'],
    bonhomme: [rond(50, 72, 25) + rond(50, 37, 17) + 'M36 24H64V20H59V3H41V20H36Z', rond(44, 35, 2.4) + rond(56, 35, 2.4) + rond(50, 64, 2.6) + rond(50, 76, 2.6)], carreau: ['M16 8H84V92H16Z'],
  };
  // une forme est peinte en blanc sur noir, puis devient un champ de distance comme une lettre
  V.forme = (x, nom) => { const [plein, creux, plus] = FORMES[nom]; x.fillStyle = '#fff'; x.fill(new Path2D(plein)); if (creux) { x.fillStyle = '#000'; x.fill(new Path2D(creux)); } if (plus) { x.fillStyle = '#fff'; x.fill(new Path2D(plus)); } };

  // le contour d'une forme en traits droits, de -0,5 à 0,5 : l'edit le dessine en néon, trait après trait
  const traits = new Map();
  V.contour = (nom) => {
    if (traits.has(nom)) return traits.get(nom); const [plein, creux] = FORMES[nom], R = [];
    const reduire = (P, a, b, garde) => { let m = 0, k = 0; const dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], l = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const ex = P[i][0] - P[a][0], ey = P[i][1] - P[a][1], d = l > 0.01 ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey); if (d > m) { m = d; k = i; } } if (m > 0.16) { reduire(P, a, k, garde); garde.push(k); reduire(P, k, b, garde); } };
    for (const d of (plein + (creux && !/diamant|feuille|avion/.test(nom) ? creux : '')).split(/(?=M)/)) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); const l = e.getTotalLength(), n = Math.max(8, Math.ceil(l / 1.6)), P = []; for (let k = 0; k <= n; k++) { const q = e.getPointAtLength(l * k / n); P.push([q.x, q.y]); }
      const g = [0]; reduire(P, 0, n, g); g.push(n); for (let k = 1; k < g.length; k++) { const a = P[g[k - 1]], b = P[g[k]]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.2) R.push([a[0] / 100 - 0.5, 0.5 - a[1] / 100, b[0] / 100 - 0.5, 0.5 - b[1] / 100]); }
    }
    let t = 0; for (const s of R) { s.l = Math.hypot(s[2] - s[0], s[3] - s[1]); s.t = t; t += s.l; } for (const s of R) { s.t /= t; s.l /= t; } traits.set(nom, R); return R;
  };
  // la couleur que tout le monde attend ; elle se mélange à celles de la pochette
  const ROUGE = [1, 0.3, 0.4], OR = [1, 0.76, 0.3], BLEU = [0.45, 0.72, 1], GLACE = [0.8, 0.92, 1];
  const TEINTES = { coeur: ROUGE, bouche: ROUGE, flamme: [1, 0.5, 0.18], soleil: OR, etoile: OR, couronne: OR, eclair: [1, 0.88, 0.35], goutte: BLEU, bateau: BLEU, monde: BLEU, flocon: GLACE, bonhomme: GLACE, diamant: GLACE, lune: [1, 0.93, 0.72], sapin: [0.36, 0.85, 0.52], feuille: [0.95, 0.58, 0.25], fleur: [1, 0.5, 0.68] };

  // nom, objet, mouvement, poids, mots. Les mots à double sens d'une langue à l'autre (car, or, pain, son…) n'y sont pas.
  const T = [
    ['bonhomme', 'bonhomme', 'neige', 3, 'snowman snowmen bonhomme'],
    ['neige', 'flocon', 'neige', 2, 'snow snowflake snowflakes snowing winter ice icy frozen freeze freezing cold neige neiges flocon flocons hiver hivers glace froid gele nieve invierno hielo frio'],
    ['noel', 'sapin', 'neige', 2, 'christmas xmas santa noel sapin navidad'],
    ['nuit', 'lune', 'ciel', 1.5, 'moon moonlight night nights tonight midnight lune nuit nuits minuit soir luna noche noches medianoche'],
    ['etoile', 'etoile', 'ciel', 2, 'star stars starlight sky skies heaven galaxy universe etoile etoiles ciel cieux galaxie univers paradis cielo estrella estrellas'],
    ['soleil', 'soleil', 'soleil', 1.8, 'sun sunshine sunlight sunrise sunset summer daylight soleil soleils ete lumiere lumieres aube verano amanecer'],
    ['mer', 'bateau', 'mer', 2, 'sea seas ocean oceans wave waves water river rivers swim swimming sail ship boat island drown drowning ocean mer mers vague vagues eau riviere fleuve nager bateau plage noyer noie naufrage mar agua playa'],
    ['pluie', 'goutte', 'pluie', 2, 'rain rains raining rainy tear tears cry crying cried storm umbrella pluie pluies pleut pleure pleurer pleures pleurs larme larmes orage lluvia llorar lloro lagrimas'],
    ['feu', 'flamme', 'monte', 2, 'fire fires burn burning burns burned flame flames ashes lit blaze feu feux brule bruler brulent flamme flammes cendres incendie fuego llamas quemar'],
    ['eclair', 'eclair', 'scintille', 2, 'thunder lightning electric electricity power energy eclair eclairs foudre tonnerre electrique energie trueno'],
    ['coeur', 'coeur', 'monte', 0.8, 'love loves loved loving lover lovers heart hearts darling valentine amour amours aime aimer aimes aimais coeur coeurs amoureux amoureuse amor corazon quiero'],
    ['bouche', 'bouche', 'monte', 1.4, 'kiss kisses kissing kissed lips embrasse embrasser bisou bisous baiser baisers levres beso besos besame labios'],
    ['ville', 'maison', 'ville', 1.6, 'city cities town street streets downtown building home house ville villes rue rues quartier immeuble maison maisons paris tokyo london ciudad calle casa'],
    ['route', 'voiture', 'ville', 1.8, 'drive driving driver highway road roads ride riding wheel cadillac ferrari lambo route routes voiture voitures rouler roule autoroute volant coche carretera'],
    ['vol', 'oiseau', 'passe', 1.8, 'fly flying flew bird birds wing wings feather free freedom vole voler volent envole envoler oiseau oiseaux aile ailes plume libre liberte volar pajaro alas'],
    ['avion', 'avion', 'passe', 1.8, 'plane airplane airport travel journey avion avions aeroport voyage voyages voyager partir viaje'],
    ['papillon', 'papillon', 'passe', 2, 'butterfly butterflies papillon papillons mariposa mariposas'],
    ['fleur', 'fleur', 'tombe', 2, 'flower flowers rose roses garden bloom blossom spring fleur fleurs jardin jardins printemps petale petales flor flores jardin primavera'],
    ['feuille', 'feuille', 'tombe', 1.8, 'autumn leaf leaves tree trees forest woods wind windy automne feuille feuilles arbre arbres foret vent bosque viento'],
    ['diamant', 'diamant', 'scintille', 2, 'diamond diamonds gold golden jewel money rich cash dollar dollars million millions diamant diamants argent riche fric oseille thune dinero oro'],
    ['couronne', 'couronne', 'scintille', 2, 'king kings queen queens crown throne prince princess roi rois reine reines couronne trone princesse rey reina corona'],
    ['danse', 'note', 'danse', 1.6, 'dance dancing danced dancer music song songs sing singing melody party disco radio piano guitar rhythm danse danser danses dansons musique chanson chansons chante chanter chantez melodie fete guitare bailar baila musica cancion fiesta'],
    ['temps', 'horloge', 'horloge', 1, 'time times clock hour hours minute minutes second seconds forever yesterday tomorrow heure heures horloge temps demain hier toujours eternite reloj tiempo hora manana'],
    ['oeil', 'oeil', 'scintille', 1, 'eye eyes stare gaze blind yeux oeil regard regards regarde aveugle ojos mirada'],
    ['monde', 'monde', 'ciel', 1.4, 'world earth planet globe monde terre planete mundo tierra'],
    ['fantome', 'fantome', 'monte', 1.8, 'ghost ghosts haunted haunt monster monsters demon demons devil fantome fantomes hante monstre monstres diable fantasma monstruo diablo'],
    ['verre', 'verre', 'scintille', 1.6, 'drink drinks drinking drunk wine champagne whiskey vodka tequila bar bottle verre verres boire bois ivre bouteille vin beber vino'],
    ['telephone', 'telephone', 'scintille', 1.6, 'phone telephone calling message text telefono llamada'],
  ];
  const parMot = new Map(); for (const [nom, forme, decor, poids, mots] of T) { const o = { nom, forme, decor, poids, rgb: TEINTES[forme] || null }; for (const m of mots.split(' ')) if (!parMot.has(m)) parMot.set(m, o); }
  // le thème d'un mot, ou rien. « l'amour », « stars, », « Snowman! » : on compare des morceaux nus
  V.themeDe = (mot) => { for (const m of V.plier(String(mot).replace(/[’']/g, ' ')).split(/[^a-z0-9]+/)) { const o = m && parMot.get(m); if (o) return o; } return null; };
})();
