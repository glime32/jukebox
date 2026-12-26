'use strict';

// Ce que la page télé ne peut pas faire elle-même : interroger la source de musique et relayer le son.
// Il ne répond qu'à la télé et s'arrête seul quand la page a disparu.
const http = require('http');
const url = require('url');
const source = require('./source.js');
const pochette = require('./pochette.js');

const PORT = 8120;
const SANS_PAGE = 10000;
const AU_DEPART = 40000;

const presences = [];
const journal = [];
let garde = null;
let essais = 0;

function noter(quoi) {
  journal.push(new Date().toISOString().slice(11, 19) + ' ' + quoi);
  if (journal.length > 200) journal.shift();
}

function surveiller(delai) {
  clearTimeout(garde);
  if (!presences.length) garde = setTimeout(quitter, delai);
}

function quitter() {
  clearTimeout(garde);
  clearInterval(battement);
  presences.slice().forEach(function (p) { p.end(); });
  serveur.close();
  if (typeof tizen !== 'undefined') tizen.application.getCurrentApplication().exit();
  else process.exit(0);
}

function presence(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  res.write('data: 1\n\n');
  presences.push(res);
  clearTimeout(garde);
  noter('page là');
  res.on('close', function () {
    presences.splice(presences.indexOf(res), 1);
    noter('page partie');
    surveiller(SANS_PAGE);
  });
}

function son(req, res, id) {
  const plage = req.headers.range;
  source.ouvrir(id, plage || 'bytes=0-').then(function (flux) {
    const h = { 'Content-Type': 'audio/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    if (flux.headers['content-length']) h['Content-Length'] = flux.headers['content-length'];
    if (plage && flux.headers['content-range']) h['Content-Range'] = flux.headers['content-range'];
    res.writeHead(plage ? flux.statusCode : 200, h);
    if (req.method === 'HEAD') { flux.destroy(); return res.end(); }
    flux.on('error', function (e) { noter('flux coupé ' + e.message); res.destroy(); });
    res.on('close', function () { flux.destroy(); });
    flux.pipe(res);
  }).catch(function (e) {
    noter('son ' + id + ' : ' + e.message);
    res.writeHead(502);
    res.end();
  });
}

function repondre(res, suite) {
  const finir = function (code, o) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(o));
  };
  Promise.resolve(suite).then(function (o) { finir(200, o); }, function (e) {
    noter('refus : ' + e.message);
    finir(502, { erreur: e.message });
  });
}

const serveur = http.createServer(function (req, res) {
  if (req.socket.remoteAddress !== req.socket.localAddress) return req.socket.destroy();
  const u = url.parse(req.url, true);
  const origine = req.headers.origin;
  if (origine && !/^http/.test(origine)) res.setHeader('Access-Control-Allow-Origin', origine);

  const m = /^\/(son|piste)\/([\w-]{11})$/.exec(u.pathname);
  if (m && m[1] === 'son') return son(req, res, m[2]);
  if (m) {
    return repondre(res, source.piste(m[2]).then(function (p) {
      const o = { id: p.id, titre: p.titre, artiste: p.artiste, duree: p.duree, fort: p.fort, images: p.images, vignette: p.vignette };
      return pochette(o.titre, o.artiste).then(function (u) {
        if (u) return u;
        // Certains écrivent « Titre - Artiste » : si la pochette existe dans ce sens, c'est le bon.
        return pochette(o.artiste, o.titre).then(function (v) {
          if (v) { o.titre = p.artiste; o.artiste = p.titre; }
          return v;
        });
      }).then(function (u) {
        if (u) { o.images = [u].concat(o.images); o.vignette = u.replace('600x600', '200x200'); }
        return o;
      });
    }));
  }
  if (u.pathname === '/chercher') return repondre(res, source.chercher(String(u.query.q || '').slice(0, 200)));
  if (u.pathname === '/presence') return presence(req, res);
  if (u.pathname === '/journal') return repondre(res, { node: process.version, journal: journal });
  if (u.pathname === '/noter') { noter(String(u.query.q || '').slice(0, 200)); return repondre(res, {}); }
  if (u.pathname === '/quitter' && req.method === 'POST') { setTimeout(quitter, 100); return repondre(res, {}); }
  res.writeHead(404);
  res.end();
});

const battement = setInterval(function () {
  presences.forEach(function (p) { p.write(':\n\n'); });
}, 15000);

serveur.on('error', function (e) {
  noter('serveur : ' + e.message);
  if (e.code === 'EADDRINUSE' && essais++ < 15) setTimeout(ouvrirPort, 1000);
});

function ouvrirPort() {
  serveur.listen(PORT, '0.0.0.0', function () { noter('prêt'); });
}

ouvrirPort();
surveiller(AU_DEPART);

module.exports.onStart = function () {};
module.exports.onRequest = function () {};
module.exports.onExit = function () {};
