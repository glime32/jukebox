'use strict';

// La vraie pochette de l'album, cherchée chez Deezer (sans clé ni compte) d'après le titre et l'artiste.
// Rien de sûr : pas de pochette, l'image donnée par la source sert à la place.
const https = require('https');

const HOTE = 'https://cdn-images.dzcdn.net/images/cover/';

function court(s) {
  return s.replace(/\s*[([].*$/, '').replace(/\s+(feat|ft|featuring)\b.*$/i, '');
}

function simple(s) {
  return court(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

function lire(adresse) {
  return new Promise(function (ok, rate) {
    const req = https.get(adresse, function (res) {
      let recu = '';
      res.setEncoding('utf8');
      res.on('data', function (c) { recu += c; });
      res.on('error', rate);
      res.on('end', function () { try { ok(JSON.parse(recu)); } catch (e) { rate(e); } });
    });
    req.setTimeout(2500, function () { req.abort(); });
    req.on('error', rate);
  });
}

function chercher(titre, artiste) {
  const t = simple(titre), a = simple(artiste);
  if (!t || !a) return Promise.resolve('');
  return lire('https://api.deezer.com/search?limit=15&q=' + encodeURIComponent(court(artiste) + ' ' + court(titre))).then(function (r) {
    const bon = (r.data || []).filter(function (x) {
      const autre = simple(x.artist.name);
      return x.album.md5_image && simple(x.title) === t && autre && (a.indexOf(autre) >= 0 || autre.indexOf(a) >= 0);
    })[0];
    return bon ? HOTE + bon.album.md5_image + '/600x600-000000-80-0-0.jpg' : '';
  }).catch(function () { return ''; });
}

module.exports = chercher;
