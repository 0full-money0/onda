# L'edit (refait de zéro le 2026-12-24, 2.1.3)

> **2026-12-25 — le fond est une vraie photo, en plein écran.** Demande de l'utilisateur : « des vraies images, pas des trucs nuls en 3D, et qui prennent tout l'écran ».
> `decors.js` devine la langue, les villes citées et le sujet ; `photos.js` donne les photos (Wikimedia Commons, choisies à la main, auteur et licence affichés).
> Une photo par tableau, mouvement lent, plus claire quand la chanson monte, lumières sur les temps. Les mondes 3D, l'eau, les petites formes et les bandes noires décrits plus bas n'existent plus.


Avis de l'utilisateur sur le « vol » d'avant : bien, mais trop fort, trop rapide, toujours pareil. Il le veut propre, avec des passages fluides et des effets qui suivent la musique.

- **Des tableaux** : 1 à 4 phrases chantées à la suite sont posées ensemble. La caméra change de place toutes les 5 à 8 secondes, plus à chaque phrase.
- **Une caméra sans à-coup** : sa trajectoire est le mélange des places de chaque tableau, pesé sur 3 secondes autour de l'instant (moins si les phrases se bousculent). Elle glisse de côté et ne traverse jamais une phrase. Phrases collées : elle va dans le sens de la lecture.
- **Le paysage est dessiné par le son** : les 8 dernières secondes (niveau, basses, aigus, voix) sont gardées ; ce qu'on entend naît près de la caméra et file vers l'horizon. Cinq mondes : crêtes, mer, aurore, courant de fils, ville. Fondu de 5 secondes, jamais deux fois de suite le même.
- **Tout est sur le rythme** (`js/rythme.js`) : le son arrive par tranches de 10 ms ; volta y trouve le tempo et prévoit les temps suivants, pour tomber dessus au lieu de courir après. À chaque temps, une vague de lumière part vers l'horizon, une vague traverse la phrase, les faisceaux du ciel s'allument tour à tour, les formes et la poussière respirent. La caméra se balance, un temps à gauche, un temps à droite.
- **Vitesse et volume** : le voyage avance à la vitesse de la chanson. Le volume règle l'ampleur des mouvements et la lumière ; une chanson qui monte ouvre le cadre. Sans tempo net, en pause ou dans le silence, rien ne bat : l'edit suit seulement le son.
- **Un seul décor, complet** : ciel, horizon, sol, formes et texte bougent ensemble. L'aurore et la ville sont posées sur l'eau ; les tours laissent la phrase dégagée.
- **Un lien avec les paroles** (`js/themes.js`) : le thème choisit le monde et la couleur ; de petites formes dérivent (flocons, étoiles…) ; le mot fort dessine lentement son objet en trait fin.
- **Le texte** : une ligne se pose à peine visible, puis chaque lettre s'éclaire quand elle est chantée. Rien ne vole. Un refrain court s'écrit en grand.
- **Sans voix** : la pochette, le titre et les trois points. Sans paroles : la même chose dans des mondes qui changent.
- **Règles gardées** : pas de texte vertical, pas de fond de couleur vive, pas d'écran vide, pas de paroles synchronisées = l'edit ne se lance pas (mais il reste ouvert s'il l'est déjà).
- **Essais** : `V.edit.essai` donne la caméra à une heure précise ; on mesure vitesse, à-coups et mots hors cadre. `V.edit.mondeFixe` force un monde.
