# volta — un seul lieu (24 décembre 2026)

Demande : tout revoir, tout reprendre de zéro, « une app mais vraiment magnifique ».

## L'idée
Plus de pages ni de panneau de listes : **un seul lieu en 3D**, et une pochette en tissu qui n'est jamais coupée.

1. **Le mur** — ta musique : des pochettes en tissu suspendues en arc autour de toi. Une lumière suit la souris, le tissu se balance quand tu avances. Chercher, c'est voir les pochettes se réarranger.
2. **La chanson** — la pochette cliquée se décroche et vole vers toi. Les paroles, très grandes, occupent la gauche. Le reste s'éteint.
3. **De plus près** — l'Étoffe (on plonge dans la même pochette) et l'edit (le montage).

Au retour sur le mur, la pochette rétrécit et va se poser en bas à gauche, à côté des commandes : c'est elle le lecteur.

## Règles
- Couleurs : toujours celles des pochettes. Sur le mur, l'ambiance suit la pochette éclairée.
- Une police pour tout, Bahnschrift : étroite et grasse pour les titres et les paroles, normale pour l'interface.
- La barre de lecture montre le vrai son déjà entendu, et les passages chantés.
- Le grand drap n'est plus un écran à part : c'est la section « Étoffes » du mur. Tirer un fil se fait depuis la recherche.

## Fichiers
| Fichier | Rôle |
|---|---|
| `js/monde.js` | la scène WebGL : mur, pochette, fil, lumière |
| `js/mur.js` | ta musique, la recherche, les étoffes, le fil d'un mot |
| `js/ecoute.js` | la chanson : paroles, commandes, onde |
| `js/feuille.js` | les réglages et la connexion |
| `js/fond.js` | les couleurs de la pochette, le clip muet |
| `js/etoffe.js`, `js/edit.js` | l'Étoffe, l'edit |
| `js/lecture.js`, `js/paroles.js` | le son et les paroles (moteur éprouvé, gardé) |

## Fluidité
Une seule scène, une seule grande texture (128 pochettes à la fois, les autres se chargent en avançant), rien de flou, 60 images par seconde visées sur Intel UHD. La scène s'arrête quand l'Étoffe ou l'edit la couvrent.
