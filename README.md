<div align="center">

<img src="docs/volta-icone.png" width="128" alt="Logo de volta">

# volta

### Tes chansons en grand.

Ta musique sur un mur en 3D, les paroles au mot,<br>
et un clip de lettres qui se crée tout seul quand tu ne touches plus à rien.

[![Dernière version](https://img.shields.io/github/v/release/0full-money0/onda?label=version&color=e9b949)](../../releases/latest)
[![Téléchargements](https://img.shields.io/github/downloads/0full-money0/onda/total?label=t%C3%A9l%C3%A9chargements&color=7fb8d8)](../../releases)
![Windows](https://img.shields.io/badge/Windows-1c1226?logo=tauri)

### [⬇ Télécharger volta](../../releases/latest)

⭐ **volta te plaît ? Laisse une étoile (bouton « Star » en haut à droite).**

</div>

![volta en lecture](docs/volta-ecoute.jpg)

---

## Sommaire

- [Ce que fait volta](#ce-que-fait-volta)
- [L'edit](#ledit)
- [L'Étoffe](#létoffe)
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

**🧱 Ta musique sur un mur**<br>
Tes titres sont accrochés à un grand mur en 3D : pousse-le à la souris, à la molette ou aux flèches. Il se range par titres, artistes, playlists, écoutes récentes ou fichiers, et un alphabet t'amène directement à une lettre. Écris n'importe où pour chercher, chez toi et dans tout le catalogue de ta plateforme.

![Le mur de volta](docs/volta-mur.jpg)

**🎤 Les paroles, mot par mot**<br>
Le mot chanté s'allume au moment où il est chanté. Pour chaque chanson, volta compare plusieurs versions des paroles et garde celle qui s'accorde le mieux avec les autres, puis cherche l'heure réelle de chaque mot. Quand cette heure n'existe pas, il la calcule à partir de la ligne et du débit de la chanson.

**🎬 Le clip en fond**<br>
Le clip de l'artiste passe derrière les paroles, **muet** : il est seulement à l'image. Tu peux le couper dans les réglages.

**🎨 Les couleurs de la pochette**<br>
Chaque titre prend les teintes de sa pochette : le fond, les accents, l'edit.

**📻 Créer une station (Apple Music)**<br>
Une chanson te plaît ? Appuie sur **Créer une station** (touche `S`) : Apple Music choisit la suite, et elle ne s'arrête plus.

**📂 Tes propres fichiers**<br>
volta lit aussi tes MP3, FLAC, M4A, AAC, OGG, Opus, WAV et WMA.

**🪟 Ce qui joue ailleurs (Windows)**<br>
Si une autre application joue de la musique, volta affiche le titre, la pochette et les paroles, et ses boutons pilotent cette application.

---

## L'edit

Quand tu ne touches plus à rien (après 20 secondes, réglable), ou dès que tu appuies sur `E`, volta crée un **clip avec les paroles**. Une seule caméra glisse doucement d'un groupe de phrases au suivant, et chaque lettre s'éclaire quand elle est chantée.

- **De vraies photos, en plein écran** : une par passage, choisies à la main parmi des photos libres. Elles bougent lentement et s'éclairent avec la musique.
- **En lien avec la chanson** : la langue, les villes citées et le sujet des paroles choisissent les photos. Une chanson italienne t'emmène à Rome, à Venise ou sur la côte amalfitaine.
- **D'une chanson à l'autre** : quand une chanson en suit une autre, l'edit reste affiché.
- **Un montage retiré au hasard** à chaque écoute.

<table>
<tr>
<td><img src="docs/volta-edit-1.jpg" alt="L'edit : des crêtes de lumière soulevées par le son"></td>
<td><img src="docs/volta-edit-2.jpg" alt="L'edit : une aurore derrière les paroles"></td>
</tr>
</table>

---

## L'Étoffe

Pendant que tu écoutes, volta **tisse la pochette en 3D, avec les paroles elles-mêmes**. Chaque phrase est écrite à la main avec un seul fil. Dès qu'un mot est chanté, ses lettres se défont et ce fil part dans l'étoffe. Quand personne ne chante, le tissage attend. Un passage sauté laisse un trou, et un clic sur le tissu te ramène à cette phrase. Tes étoffes sont gardées sur le mur. Touche `T`.

![Une étoffe en train de se tisser : les lettres de la phrase deviennent le fil](docs/volta-etoffe.jpg)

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
3. Clique sur une pochette du mur : le titre se lance avec ses paroles.
4. Lâche la souris : l'edit démarre tout seul.

---

## Raccourcis clavier

| Touche | Action |
|---|---|
| `Espace` | Lecture / pause |
| `←` `→` | Titre précédent / suivant |
| `Maj` + `←` `→` | Reculer / avancer de 10 secondes |
| `[` `]` | Paroles plus tard / plus tôt (retenu pour ce titre) |
| `E` | Lancer l'edit |
| `T` | L'Étoffe |
| `S` | Créer une station (Apple Music) |
| `A` | À suivre : voir, lancer ou retirer les titres qui viennent |
| `M` | Ta musique |
| `Ctrl` + `F` | Chercher |
| `F` | Plein écran / fenêtre |
| `Échap` | Fermer, ou revenir en arrière |
| N'importe quelle touche ou la souris | Quitter l'edit |
| `Verr. Maj` allumé | L'edit reste affiché : la molette ou `↑` `↓` règlent le son, `Échap` pour sortir |
| Touches multimédia du clavier | Lecture / pause, suivant, précédent |

---

## Questions fréquentes

<details>
<summary><b>Pourquoi l'edit ne se lance pas sur certains titres ?</b></summary>

L'edit a besoin de paroles synchronisées. Elles viennent de [LRCLIB](https://lrclib.net), et l'heure de chaque mot de Kugou quand elle existe. Certains titres n'en ont pas : dans ce cas, pas d'edit.
</details>

<details>
<summary><b>Les paroles sont décalées</b></summary>

Sur un seul titre : appuie sur `[` (plus tard) ou `]` (plus tôt), ou va dans les réglages, partie **Paroles de ce titre**. volta s'en souvient.

Sur tous les titres : si tu écoutes avec un casque sans fil, règle **Casque Bluetooth** dans les réglages, car le son y arrive plus tard.
</details>

<details>
<summary><b>J'ai un PC modeste, ça va ramer ?</b></summary>

volta est conçu pour rester fluide sur une petite carte graphique : sur le PC de test (carte graphique Intel intégrée), le mur, les paroles et l'edit tournent autour de 60 images par seconde. Si la carte graphique peine, l'edit baisse sa finesse tout seul.
</details>

---

## Vie privée

- **Aucun mot de passe** ne passe par volta : tu te connectes sur la page officielle de ta plateforme.
- **Tout reste sur ton ordinateur** : ta bibliothèque, tes réglages et ton historique ne sont envoyés nulle part. volta n'a ni compte, ni statistiques, ni pistage.
- Pour fonctionner, volta interroge seulement : ta plateforme, LRCLIB et Kugou (les paroles), Deezer (la photo de l'artiste), Wikimedia Commons (les photos de l'edit, [liste et auteurs](docs/PHOTOS.md)) et YouTube (le clip muet).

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
