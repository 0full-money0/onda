// volta — de quoi parle la chanson ? Les mots des paroles (français, anglais, espagnol, italien, portugais) disent à l'edit quelles photos montrer.
'use strict';
(() => {
  // la couleur que tout le monde attend ; elle se mélange à celles de la pochette
  const ROUGE = [1, 0.3, 0.4], OR = [1, 0.76, 0.3], BLEU = [0.45, 0.72, 1], GLACE = [0.8, 0.92, 1];
  const TEINTES = { coeur: ROUGE, bouche: ROUGE, flamme: [1, 0.5, 0.18], soleil: OR, etoile: OR, couronne: OR, eclair: [1, 0.88, 0.35], goutte: BLEU, bateau: BLEU, monde: BLEU, flocon: GLACE, bonhomme: GLACE, diamant: GLACE, lune: [1, 0.93, 0.72], sapin: [0.36, 0.85, 0.52], feuille: [0.95, 0.58, 0.25], fleur: [1, 0.5, 0.68] };

  // nom, objet, mouvement, poids, mots. Les mots à double sens d'une langue à l'autre (car, or, pain, son…) n'y sont pas.
  const T = [
    ['bonhomme', 'bonhomme', 'neige', 3, 'snowman snowmen bonhomme'],
    ['neige', 'flocon', 'neige', 2, 'snow snowflake snowflakes snowing winter ice icy frozen freeze freezing cold neige neiges flocon flocons hiver hivers glace froid gele nieve invierno hielo frio neve nevica inverno freddo ghiaccio'],
    ['noel', 'sapin', 'neige', 2, 'christmas xmas santa noel sapin navidad natale natal'],
    ['nuit', 'lune', 'ciel', 1.5, 'moon moonlight night nights tonight midnight lune nuit nuits minuit soir luna noche noches medianoche notte notti mezzanotte sera noite'],
    ['etoile', 'etoile', 'ciel', 2, 'star stars starlight sky skies heaven galaxy universe etoile etoiles ciel cieux galaxie univers paradis cielo estrella estrellas stella stelle cielo paradiso estrela ceu'],
    ['soleil', 'soleil', 'soleil', 1.8, 'sun sunshine sunlight sunrise sunset summer daylight soleil soleils ete lumiere lumieres aube verano amanecer sole alba tramonto estate sol'],
    ['mer', 'bateau', 'mer', 2, 'sea seas ocean oceans wave waves water river rivers swim swimming sail ship boat island drown drowning ocean mer mers vague vagues eau riviere fleuve nager bateau plage noyer noie naufrage mar agua playa mare onda onde spiaggia acqua barca fiume isola'],
    ['pluie', 'goutte', 'pluie', 2, 'rain rains raining rainy tear tears cry crying cried storm umbrella pluie pluies pleut pleure pleurer pleures pleurs larme larmes orage lluvia llorar lloro lagrimas pioggia piove piangere piango lacrima lacrime chuva chorar'],
    ['feu', 'flamme', 'monte', 2, 'fire fires burn burning burns burned flame flames ashes lit blaze feu feux brule bruler brulent flamme flammes cendres incendie fuego llamas quemar fuoco fiamma fiamme brucia bruciare'],
    ['eclair', 'eclair', 'scintille', 2, 'thunder lightning electric electricity power energy eclair eclairs foudre tonnerre electrique energie trueno fulmine tuono'],
    ['coeur', 'coeur', 'monte', 0.8, 'love loves loved loving lover lovers heart hearts darling valentine amour amours aime aimer aimes aimais coeur coeurs amoureux amoureuse amor corazon quiero amore amori cuore cuori amo ama amare innamorato innamorata coracao'],
    ['bouche', 'bouche', 'monte', 1.4, 'kiss kisses kissing kissed lips embrasse embrasser bisou bisous baiser baisers levres beso besos besame labios bacio baci baciami labbra beijo'],
    ['ville', 'maison', 'ville', 1.6, 'city cities town street streets downtown building home house ville villes rue rues quartier immeuble maison maisons paris tokyo london ciudad calle casa citta palazzo piazza cidade rua'],
    ['route', 'voiture', 'ville', 1.8, 'drive driving driver highway road roads ride riding wheel cadillac ferrari lambo route routes voiture voitures rouler roule autoroute volant coche carretera strada guidare macchina vespa autostrada estrada'],
    ['vol', 'oiseau', 'passe', 1.8, 'fly flying flew bird birds wing wings feather free freedom vole voler volent envole envoler oiseau oiseaux aile ailes plume libre liberte volar pajaro alas volare vola uccello ali liberta liberdade'],
    ['avion', 'avion', 'passe', 1.8, 'plane airplane airport travel journey avion avions aeroport voyage voyages voyager partir viaje aereo viaggio viaggiare viagem'],
    ['papillon', 'papillon', 'passe', 2, 'butterfly butterflies papillon papillons mariposa mariposas farfalla farfalle borboleta'],
    ['fleur', 'fleur', 'tombe', 2, 'flower flowers rose roses garden bloom blossom spring fleur fleurs jardin jardins printemps petale petales flor flores jardin primavera fiore fiori rosa giardino primavera'],
    ['feuille', 'feuille', 'tombe', 1.8, 'autumn leaf leaves tree trees forest woods wind windy automne feuille feuilles arbre arbres foret vent bosque viento autunno foglia foglie albero alberi vento'],
    ['diamant', 'diamant', 'scintille', 2, 'diamond diamonds gold golden jewel money rich cash dollar dollars million millions diamant diamants argent riche fric oseille thune dinero oro diamante oro soldi ricco dinheiro'],
    ['couronne', 'couronne', 'scintille', 2, 'king kings queen queens crown throne prince princess roi rois reine reines couronne trone princesse rey reina corona regina principessa rainha'],
    ['danse', 'note', 'danse', 1.6, 'dance dancing danced dancer music song songs sing singing melody party disco radio piano guitar rhythm danse danser danses dansons musique chanson chansons chante chanter chantez melodie fete guitare bailar baila musica cancion fiesta balla ballare ballo danza canta cantare canto canzone canzoni chitarra festa dancar cantar'],
    ['temps', 'horloge', 'horloge', 1, 'time times clock hour hours minute minutes second seconds forever yesterday tomorrow heure heures horloge temps demain hier toujours eternite reloj tiempo hora manana domani ieri sempre orologio amanha'],
    ['oeil', 'oeil', 'scintille', 1, 'eye eyes stare gaze blind yeux oeil regard regards regarde aveugle ojos mirada occhi occhio sguardo olhos'],
    ['monde', 'monde', 'ciel', 1.4, 'world earth planet globe monde terre planete mundo tierra mondo'],
    ['fantome', 'fantome', 'monte', 1.8, 'ghost ghosts haunted haunt monster monsters demon demons devil fantome fantomes hante monstre monstres diable fantasma monstruo diablo mostro diavolo'],
    ['verre', 'verre', 'scintille', 1.6, 'drink drinks drinking drunk wine champagne whiskey vodka tequila bar bottle verre verres boire bois ivre bouteille vin beber vino bicchiere caffe spaghetti'],
    ['telephone', 'telephone', 'scintille', 1.6, 'phone telephone calling message text telefono llamada telefonata'],
  ];
  const parMot = new Map(); for (const [nom, forme, decor, poids, mots] of T) { const o = { nom, forme, decor, poids, rgb: TEINTES[forme] || null }; for (const m of mots.split(' ')) if (!parMot.has(m)) parMot.set(m, o); }
  // le thème d'un mot, ou rien. « l'amour », « stars, », « Snowman! » : on compare des morceaux nus
  V.themeDe = (mot) => { for (const m of V.plier(String(mot).replace(/[’']/g, ' ')).split(/[^a-z0-9]+/)) { const o = m && parMot.get(m); if (o) return o; } return null; };
})();
