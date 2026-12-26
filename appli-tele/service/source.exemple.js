'use strict';

// Modèle de source de musique. À copier en source.js, puis à remplir : ce morceau n'est pas fourni.
// Node de la télé peut être ancien : éviter async/await, `?.` et la décomposition.
//
// Un morceau a un identifiant de 11 caractères (lettres, chiffres, - et _).
// Les images viennent d'un hôte permis par la page des téléphones (img-src dans index.html, imageOk dans jukebox.js).

// Rend une promesse de résultats, 20 au plus : [{ id, titre, chaine, duree: '3:25', vignette }]
// `mots` peut aussi être un lien collé : rendre alors le seul morceau visé.
function chercher(mots) {
  return Promise.reject(new Error('Source de musique à écrire : ' + mots));
}

// Rend une promesse du morceau, ou la rejette avec une phrase lisible par un invité :
// { id, titre, artiste, duree: 205, fort: 0, images: ['grande', 'secours'], vignette }
//   duree : en secondes. fort : décibels au-dessus de -14 LUFS, 0 si inconnu.
function piste(id) {
  return Promise.reject(new Error('Source de musique à écrire : ' + id));
}

// Rend une promesse de la réponse HTTP (http.IncomingMessage) qui porte le son en audio/mp4.
//   plage : l'en-tête Range demandé, par exemple 'bytes=0-'. Réponse attendue : 206, avec content-range.
function ouvrir(id, plage) {
  return Promise.reject(new Error('Source de musique à écrire : ' + id + ' ' + plage));
}

module.exports = { chercher: chercher, piste: piste, ouvrir: ouvrir };
