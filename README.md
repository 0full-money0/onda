<div align="center">

<img src="docs/volta-icone.png" width="128" alt="Logo de volta">

# volta

### Tes chansons en grand.

Les paroles au mot près, le clip en fond,<br>
et un montage animé quand tu ne touches plus à rien.

[![Dernière version](https://img.shields.io/github/v/release/0full-money0/onda?label=version&color=e9b949)](../../releases/latest)
[![Téléchargements](https://img.shields.io/github/downloads/0full-money0/onda/total?label=t%C3%A9l%C3%A9chargements&color=7fb8d8)](../../releases)
![Windows](https://img.shields.io/badge/Windows-1c1226?logo=tauri)

### [⬇ Télécharger volta](../../releases/latest)

⭐ **volta te plaît ? Laisse une étoile (bouton « Star » en haut à droite).**

</div>

![volta en lecture](docs/volta-ecoute.jpg)

> **volta, c'est Onda refait de zéro.** Nouveau nom, nouveau code, nouvel edit. Tes connexions, ta bibliothèque et tes réglages sont repris automatiquement.

---

## Sommaire

- [Ce que fait volta](#ce-que-fait-volta)
- [L'edit](#ledit)
- [D'où vient le son](#doù-vient-le-son)
- [Installer volta](#installer-volta)
- [Premiers pas](#premiers-pas)
- [Raccourcis clavier](#raccourcis-clavier)
- [Questions fréquentes](#questions-fréquentes)
- [Vie privée](#vie-privée)
- [Compiler volta soi-même](#compiler-volta-soi-même)
- [Licence](#licence)

---

## Ce que fait volta

**🎤 Les paroles au mot près**<br>
Les paroles défilent en grand, et le mot chanté s'allume au moment où il est chanté. Quand c'est possible, volta récupère l'heure exacte de chaque mot ; sinon, il la calcule à partir de la ligne. Si un titre est décalé, les touches `[` et `]` le recalent, et volta s'en souvient pour ce titre.

**🔤 Les lettres de rime**<br>
À côté de chaque ligne, une lettre montre le schéma de rimes du couplet (A, B, A, B…), comme dans un poème. Les lignes qui riment ont la même lettre, et la même couleur dans l'edit.

**🎨 Les couleurs de la pochette**<br>
Chaque titre prend les teintes de sa pochette : le fond, les accents, l'edit.

**🎬 Le clip en fond**<br>
Le clip officiel passe derrière les paroles, **muet** : il est seulement à l'image. Tu peux le couper dans les réglages.

**📚 Ta musique**<br>
Tes titres, tes playlists et tes écoutes récentes, avec la recherche dans le catalogue de ta plateforme et la file « À suivre ». Tu peux aussi importer tes propres fichiers (MP3, FLAC, M4A, AAC, OGG, Opus, WAV, WMA).

**🪟 Ce qui joue ailleurs (Windows)**<br>
Si une autre application joue de la musique, volta affiche le titre, la pochette et les paroles, et ses boutons pilotent cette application.

**🔄 Les mises à jour**<br>
Dans les réglages, **Chercher une mise à jour** : un clic, volta s'installe et se relance.

---

## L'edit

Quand tu ne touches plus à rien (après 20 secondes, réglable), ou dès que tu appuies sur `E`, volta lance un **edit** : un montage animé des paroles, calé sur la chanson. Il ne démarre jamais sur un écran vide. Avant la première ligne, le titre s'affiche avec trois points qui comptent jusqu'au chant.

Il y a cinq styles :

| Style | |
|---|---|
| **Karaoké** | La ligne en grand au centre, le mot chanté en couleur. |
| **Affiche** | Les mots empilés comme sur une affiche, le mot fort dans un bloc de couleur. |
| **Métro** | Les mots deviennent les stations d'une ligne de métro que la caméra suit. |
| **Code** | Les paroles deviennent du code qui vole en 3D, mot par mot. |
| **Mélange** | Chaque ligne est une composition tirée au hasard : mise en page, arrivée des mots, mise en valeur, sortie, police, mouvement. Des milliers de combinaisons. |

En **Auto** (le réglage par défaut), volta change de style au début des strophes, avec une transition chaque fois différente : zoom, coup de fouet, chute, bascule 3D, rideau, flash ou iris.

<table>
<tr>
<td><img src="docs/volta-melange.jpg" alt="Style Mélange"></td>
<td><img src="docs/volta-code.jpg" alt="Style Code"></td>
</tr>
<tr>
<td><img src="docs/volta-affiche.jpg" alt="Style Affiche"></td>
<td><img src="docs/volta-metro.jpg" alt="Style Métro"></td>
</tr>
</table>

---

## D'où vient le son

**Le son vient seulement de ta plateforme, avec ton compte, ou de tes propres fichiers. Jamais d'un clip.** volta ouvre ta plateforme dans un lecteur web caché, là où tu es connecté, et la pilote. Si un titre n'est pas disponible sur ta plateforme, volta ne prend pas le son ailleurs.

| Plateforme | Windows |
|---|---|
| Apple Music | ✅ testé avec un vrai compte |
| Spotify | pris en charge, moins testé |
| YouTube Music | pris en charge, moins testé |
| Tes fichiers | ✅ |

Avec Spotify, la lecture depuis une autre application demande un compte Premium.

Si une plateforme ne joue pas chez toi, dis-le dans l'onglet [**Issues**](../../issues).

---

## Installer volta

Va sur la [page des téléchargements](../../releases/latest).

### 🪟 Windows

1. Télécharge **`volta_…_x64-setup.exe`** et ouvre-le.
2. Windows peut afficher « Windows a protégé votre ordinateur » : c'est normal pour une application sans certificat payant. Clique sur **Informations complémentaires**, puis **Exécuter quand même**.
3. L'installation prend quelques secondes, sans droits administrateur.

**Tu avais Onda ?** volta s'installe à côté et reprend tes connexions, ta bibliothèque et tes réglages. Tu peux ensuite désinstaller Onda depuis les paramètres de Windows.

### 🍎 Mac et 🐧 Linux

Des versions Mac (`.dmg`) et Linux (`.AppImage`, `.deb`) sont fabriquées automatiquement à partir du même code, mais **personne ne les a encore essayées**. Sous Linux, Apple Music et Spotify ne peuvent pas jouer (le moteur web de Linux n'a pas les protections anti-copie qu'ils demandent). Tout retour est bienvenu dans l'onglet [**Issues**](../../issues).

---

## Premiers pas

1. Ouvre les **Réglages** (en haut à droite) et choisis ta plateforme.
2. Connecte-toi sur la page officielle qui s'ouvre, puis clique **C'est fait**. volta ne voit jamais ton mot de passe.
3. Ouvre **Ta musique** (touche `B`), clique sur un titre : il se lance avec ses paroles.
4. Lâche la souris : l'edit démarre tout seul.

---

## Raccourcis clavier

| Touche | Action |
|---|---|
| `Espace` | Lecture / pause |
| `←` `→` | Titre précédent / suivant |
| `Maj` + `←` `→` | Reculer / avancer de 10 secondes |
| `[` `]` | Paroles plus tôt / plus tard (retenu pour ce titre) |
| `E` | Lancer l'edit |
| `B` | Ta musique |
| `Ctrl` + `F` | Chercher |
| `F` | Plein écran / fenêtre |
| `Échap` | Fermer le panneau |
| N'importe quelle touche ou la souris | Quitter l'edit |
| Touches multimédia du clavier | Lecture / pause, suivant, précédent |

---

## Questions fréquentes

<details>
<summary><b>Pourquoi l'edit ne se lance pas sur certains titres ?</b></summary>

L'edit a besoin de paroles synchronisées. Elles viennent de [LRCLIB](https://lrclib.net), et l'heure de chaque mot de Kugou quand elle existe. Certains titres n'en ont pas : dans ce cas, pas d'edit.
</details>

<details>
<summary><b>Les paroles sont décalées</b></summary>

Appuie sur `[` (plus tôt) ou `]` (plus tard). volta retient ce réglage pour chaque titre. Tu peux aussi le faire dans les réglages, partie **L'écoute**.
</details>

<details>
<summary><b>J'ai un PC modeste, ça va ramer ?</b></summary>

volta est conçu pour rester fluide sur une petite carte graphique : l'edit n'anime que des déplacements et des fondus, sans flou. Sur le PC de test (carte graphique Intel intégrée), les cinq styles tournent à 60 images par seconde.
</details>

---

## Vie privée

- **Aucun mot de passe** ne passe par volta : tu te connectes sur la page officielle de ta plateforme.
- **Tout reste sur ton ordinateur** : ta bibliothèque, tes réglages et ton historique ne sont envoyés nulle part. volta n'a ni compte, ni statistiques, ni pistage.
- Pour fonctionner, volta interroge seulement : ta plateforme, LRCLIB et Kugou (les paroles), Deezer (la photo de l'artiste) et YouTube (le clip muet).

---

## Compiler volta soi-même

Il faut [Rust](https://rustup.rs) et [Node.js](https://nodejs.org), plus les [prérequis Tauri](https://tauri.app/start/prerequisites/) de ton système.

```
npm install
npx tauri dev     # pour essayer
npx tauri build   # pour fabriquer l'installateur
```

L'interface est dans `app/` (HTML, CSS et JavaScript, sans framework), le reste dans `src-tauri/src/` (Rust).

---

## Licence

volta est gratuit et son code est visible, mais ce n'est pas un logiciel libre : voir [LICENSE](LICENSE). volta n'est ni affilié ni approuvé par Apple, Spotify, YouTube / Google, Deezer, LRCLIB ou Kugou.
