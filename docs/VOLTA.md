# volta — la refonte de A à Z (15 déc. 2026)

Demande : « refais une refonte complète de l'app, tu refais tout de A à Z, tu ne reprends rien. Je te fais confiance. Même le nom. »

## Le nom : **volta**

- En poésie, la *volta* est le tournant du poème ; en musique, c'est la reprise (« prima volta »). Le mot parle donc des paroles et de la musique.
- Court, chic, se dit pareil partout, dans la famille de Needle, Lumn ou Vela.
- S'écrit en minuscules : `volta`.
- « Rime » est écarté : tu l'avais refusé le 6 décembre.
- L'identifiant technique `app.lueur.desktop` ne change pas : tes connexions (Apple Music, Spotify…) et tes réglages restent.

## L'idée qui tient tout : le schéma de rimes

En poésie, on marque chaque vers d'une lettre selon sa rime : A, B, A, B. volta fait pareil avec les paroles. Chaque ligne reçoit sa lettre, calculée à partir de son dernier son.

Ce n'est pas un décor : la lettre dit vraiment quelles lignes riment ensemble. Elle sert de repère partout :
- dans les paroles ;
- dans l'edit, où les lignes qui riment partagent leur couleur ;
- dans le logo (« volta » avec un petit A en exposant).

## Les couleurs viennent de la pochette

Il n'y a pas de couleur de marque fixe. Pour chaque titre, volta tire quatre teintes de la pochette :
- **le fond** : sa teinte la plus sombre, très foncée ;
- **l'encre** : un blanc chaud ;
- **l'accent** : sa teinte la plus vive ;
- **le second accent** : une teinte éloignée de l'accent.

Sans pochette, volta utilise un bleu nuit `#14182a`, de l'encre `#f2ede4` et un accent corail `#ff6b4a`.

## La typo (polices déjà dans Windows, rien à télécharger)

- **Bahnschrift** : police variable en graisse et en largeur. Elle sert aux titres (étroite et grasse) et à l'interface (normale).
- **Sitka** : serif italique, pour les petits mots et les citations.
- **Cascadia Mono** : seulement pour le style « Code » de l'edit.

## Les écrans

1. **L'ouverture (2 s)** : le mot `volta` se compose, la lettre A se pose, puis l'écran d'écoute arrive.
2. **L'écoute** (écran principal) :
   - le fond est la pochette teintée ;
   - le titre est en très grand, en bas à gauche ;
   - les paroles défilent à gauche, avec leur lettre de rime ;
   - la pochette est à droite ;
   - les commandes sont en bas, sur une seule ligne fine.
3. **La bibliothèque** : un panneau qui glisse depuis la droite, avec la recherche en haut. Onglets : Titres, Playlists, Récents, Mes fichiers. La file « À suivre » est en dessous.
4. **Les réglages** : dans le même panneau, onglet ⚙.
5. **La veille (l'edit)** : après 20 s sans toucher la souris, ou avec la touche E. Quatre styles plus Auto : Karaoké, Affiche, Métro, Code.

## Le son (règles inchangées)

- Le son vient seulement de la plateforme où tu es connecté (Apple Music, Spotify, YouTube Music) ou de tes fichiers.
- Jamais le son d'un clip YouTube. Pas de son trouvé : pas de son, avec un message clair.
- Le clip, quand il existe, est muet et sert d'image.

## L'architecture (tout réécrit)

| Partie | Fichier | Rôle |
|---|---|---|
| Démarrage, fenêtres, icône près de l'horloge | `src-tauri/src/main.rs` | — |
| Réglages et état partagé | `src-tauri/src/etat.rs` | un seul fichier JSON |
| Lecteur de la plateforme (fenêtre cachée) | `src-tauri/src/plateforme.rs` + `plateforme.js` | le script injecté est un vrai fichier JS, lisible |
| Écoute du son du PC, titre en cours de Windows | `src-tauri/src/ecoute.rs` | rythme en direct, carte du son |
| Scan d'un fichier | `src-tauri/src/scan.rs` | tempo, coups, parties |
| Mes fichiers | `src-tauri/src/fichiers.rs` | importer, lister, pochettes |
| Web autorisé (paroles, clips, images) | `src-tauri/src/web.rs` | liste blanche |
| Interface | `app/` (nouveau dossier) | modules JS séparés, sans framework |

Les leçons testées de l'ancienne version sont reprises comme savoir, pas comme code. Par exemple :
- préparer Widevine au chargement ;
- bloquer les vidéos d'ambiance d'Apple ;
- garder le lecteur affiché sur 2 pixels ;
- relancer « play » tant que le son n'avance pas.

## Ordre de travail

1. Le cœur Rust, réécrit en modules.
2. L'interface : ouverture, écoute, panneau, réglages.
3. La lecture (plateforme et fichiers), puis les paroles mot par mot.
4. L'edit (4 styles et Auto).
5. Compilation, puis tests de fluidité (≥ 55 images/s) et de son sur ton PC.

## Laissé pour plus tard (vu avec toi après tes essais)

- SoundCloud, Deezer, Amazon ;
- le mode « tous les écrans » et la mosaïque ;
- la lumière sur les bords.

Ils reviendront si tu les veux.
