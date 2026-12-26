# Jukebox

La page des téléphones pour un jukebox de soirée sur la télé : https://glime32.github.io/jukebox/ [English version](README.en.md)

La télé affiche un QR code et un code à 4 lettres. Chacun scanne, cherche un morceau, l'ajoute, et la télé tire au sort dans la liste sans rien rejouer avant que tout soit passé. On peut retirer ce qu'on a ajouté et voter pour passer le morceau en cours.

Ça marche en 4G comme en Wi-Fi, sans compte ni installation. Le prénom est facultatif.

L'application de la télé n'est pas dans ce dépôt : sans elle, la page n'a personne à qui parler.

## Réseau

La télé et les téléphones se parlent par deux relais MQTT publics, EMQX et HiveMQ, les deux en même temps. Rien n'est gardé ailleurs, mais les recherches, la liste et les prénoms y passent en clair.

`lib/salle.js` s'occupe de la salle et des relais, et ne dépend pas du jukebox.
