# L'edit « le vol » (2026-12-24)

Choix de l'utilisateur : un vol en 3D, « vraiment un clip, propre, bien fait ». Remplace les cinq styles (Karaoké, Affiche, Métro, Code, Mélange).

- **Une seule caméra**, sans coupure : chaque phrase a sa place dans un monde en 3D, la caméra vole de l'une à l'autre (droit, arche, plongée, vrille, large) et arrive quand la voix reprend.
- **Tout dépend de l'heure de la chanson** : pause, retour et saut tombent juste. Le film est tiré au sort à chaque lecture.
- **Les parties** (couplet, refrain, après un blanc) ont chacune un décor : miroir, cadres, galerie, barres, éclipse, écho, anneaux, pluie, vagues. Le refrain garde le même toute la chanson.
- **Une phrase** : une forme (bloc, relief, escalier, géant, couloir, travelling), un plan de caméra, une arrivée des lettres. Les mots à venir sont en trait fin, le mot chanté prend la couleur. Les petits mots sont en italique.
- **Sans voix** : la pochette, le titre, et trois points qui comptent les 3 dernières secondes. Jamais d'écran vide.
- **Passages** : pour entrer dans une nouvelle partie, la caméra traverse une image de l'album ; les lettres de la phrase quittée se dispersent. La fin annonce la chanson suivante.
- **Coût** : jamais de grande plaque presque vide. Cadres et anneaux sont faits de traits fins (mesuré : 42 contre 52 images/s).
- **Règles** : fond presque noir, pas de texte vertical, la phrase entière tient toujours dans le cadre, pas de paroles synchronisées = pas d'edit.
- **Rendu** : `js/lettres.js` fabrique les lettres (champ de distance), `js/edit.js` dessine tout en un seul appel WebGL. Si la carte graphique peine, l'image est calculée un peu moins fin.

L'Étoffe, même jour : plus de texte tissé, le tissu entier sur fond nu, une bande par phrase de haut en bas, et une seule phrase dessous (celle qu'on chante, ou celle que montre la souris).
