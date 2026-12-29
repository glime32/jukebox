# Jukebox

Un jukebox de soirée pour télé Samsung : https://glime32.github.io/jukebox/ est la page des téléphones. [English version](README.en.md)

<p align="center"><img src="docs/accueil.png" width="80%" alt="Écran d'accueil sur la télé : un QR code debout au milieu d'un bac à disques vide"></p>

La télé affiche un QR code et un code à 4 lettres. Chacun scanne, cherche un morceau, l'ajoute. La télé tire au sort dans la liste, sans rien rejouer avant que tout soit passé : la pochette en cours est de face, les passées à gauche, les prochaines à droite. On peut retirer ce qu'on a ajouté et voter pour passer le morceau en cours.

Les téléphones marchent en 4G comme en Wi-Fi, sans compte ni installation. Le prénom est facultatif.

**Télécharger :** [dernière version](https://github.com/glime32/jukebox/releases/latest), les sources seulement : la partie musique est à écrire.

## Il manque un morceau, exprès

**La source de musique n'est pas fournie.** L'appli de la télé est complète sauf le fichier qui cherche les morceaux et donne leur son. Sans lui, elle ne se construit pas.

Il faut l'écrire soi-même : copier `appli-tele/service/source.exemple.js` en `source.js` et remplir trois fonctions.

| Fonction | Reçoit | Rend (une promesse) |
| --- | --- | --- |
| `chercher(mots)` | la recherche d'un invité, ou un lien | jusqu'à 20 résultats : `{ id, titre, chaine, duree: '3:25', vignette }` |
| `piste(id)` | l'identifiant choisi | `{ id, titre, artiste, duree: 205, fort: 0, images, vignette }` |
| `ouvrir(id, plage)` | l'identifiant et l'en-tête `Range` | la réponse HTTP qui porte le son, en `audio/mp4` |

Les identifiants font 11 caractères. Le détail est en commentaire dans le modèle. Ça peut être ta propre musique, servie par un ordinateur de la maison.

## L'appli de la télé

- `tele/` : la page affichée. `file.js` tient la liste et le tirage, `bac.js` les pochettes, `tele.js` le reste.
- `service/` : un petit programme Node lancé avec l'appli, qui s'éteint 10 s après elle. `pochette.js` cherche la vraie pochette chez Deezer.
- `tools/construire.py` fabrique `dist/Jukebox.wgt`, à signer avec ton certificat Samsung et à installer sur une télé en mode développeur.
- `tools/regler-wifi.sh` (facultatif, Linux) range le Wi-Fi en cours pour le bouton « QR Wi-Fi ». Le mot de passe reste sur ton ordinateur et dans le paquet que tu fabriques : ne partage pas ce paquet.
- `node tools/essai-file.js` vérifie le tirage.

Si les pochettes saccadent, l'appli passe d'elle-même à une version plus légère.

Essayée dans un navigateur, pas encore sur une vraie télé.

## Réseau

La télé et les téléphones se parlent par deux relais MQTT publics, EMQX et HiveMQ, les deux en même temps. Rien n'est gardé ailleurs, mais les recherches, la liste et les prénoms y passent en clair.

`lib/salle.js` s'occupe de la salle et des relais, sans rien savoir du jukebox.

## Licences

MIT pour ce code. La police est Instrument Sans (licence OFL, dans `lib/`), le QR code vient de [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase (MIT).
