'use strict';

// La liste de la soirée : qui passe, qui suit. Aucun réseau ici, tools/essai-file.js la vérifie seule.
const NON = 0, LISTE = 1, UN = 2;
const MAXI = 200;
const VUS = 3;

function File() {
  this.morceaux = [];
  this.enCours = null;
  this.aVenir = [];
  this.passes = [];
  this.votes = [];
  this.aleatoire = true;
  this.repeter = LISTE;
  this.numero = 1;
  this.lecture = 0;
}

// Les prochains morceaux, tirés d'avance pour montrer leurs pochettes.
// Un morceau du tour d'après cède sa place dès qu'il reste un morceau jamais passé.
File.prototype.preparer = function () {
  const file = this;
  const libre = function (m) { return file.morceaux.indexOf(m) >= 0 && m !== file.enCours; };
  const suite = this.aVenir.filter(function (m) { return libre(m) && !m.passe; });
  const remplir = function (choix) {
    choix = choix.filter(function (m) { return libre(m) && suite.indexOf(m) < 0; });
    while (suite.length < VUS && choix.length) {
      suite.push(choix.splice(file.aleatoire ? Math.floor(Math.random() * choix.length) : 0, 1)[0]);
    }
  };
  remplir(this.morceaux.filter(function (m) { return !m.passe; }));
  if (this.repeter !== NON) {
    this.aVenir.forEach(function (m) { if (libre(m) && m.passe && suite.length < VUS) suite.push(m); });
    remplir(this.morceaux);
    if (!suite.length && this.enCours) suite.push(this.enCours);
  }
  this.aVenir = suite.slice(0, VUS);
};

File.prototype.lancer = function (m) {
  if (m && m.passe && !this.morceaux.some(function (x) { return !x.passe; })) {
    this.morceaux.forEach(function (x) { x.passe = false; });
  }
  if (m) m.passe = true;
  this.enCours = m;
  this.lecture++;
  this.votes = [];
  this.preparer();
};

File.prototype.avancer = function () {
  if (this.enCours) this.passes = this.passes.concat(this.enCours).slice(-100);
  this.preparer();
  this.lancer(this.aVenir[0] || null);
};

File.prototype.fini = function () {
  if (this.repeter === UN && this.enCours) this.lecture++;
  else this.avancer();
};

File.prototype.recommencer = function () {
  this.morceaux.forEach(function (m) { m.passe = false; });
  this.avancer();
};

File.prototype.reculer = function () {
  const m = this.passes.pop();
  if (!m) return;
  if (this.enCours) {
    this.enCours.passe = false;
    this.aVenir.unshift(this.enCours);
  }
  this.enCours = m;
  this.lecture++;
  this.votes = [];
  this.preparer();
};

File.prototype.ajouter = function (piste, par, qui) {
  let deja = this.morceaux.filter(function (m) { return m.id === piste.id; })[0];
  if (deja && (!deja.passe || deja === this.enCours)) throw new Error('Déjà dans la liste');
  if (deja) {
    deja.passe = false;
  } else {
    if (this.morceaux.length >= MAXI) throw new Error('La liste est pleine');
    deja = {
      n: this.numero++, id: piste.id, titre: piste.titre, artiste: piste.artiste,
      duree: piste.duree, fort: piste.fort, images: piste.images, vignette: piste.vignette,
      par: par, qui: qui, passe: false
    };
    this.morceaux.push(deja);
  }
  if (!this.enCours) {
    this.avancer();
    return deja;
  }
  // Il prend un rang au hasard parmi les morceaux jamais passés, comme s'il avait été là au tirage.
  if (this.aleatoire) {
    const rang = Math.floor(Math.random() * this.morceaux.filter(function (m) { return !m.passe; }).length);
    if (rang < VUS && this.aVenir.indexOf(deja) < 0) this.aVenir.splice(rang, 0, deja);
  }
  this.preparer();
  return deja;
};

File.prototype.retirer = function (n) {
  const m = this.morceaux.filter(function (x) { return x.n === n; })[0];
  if (!m) return;
  const garde = function (x) { return x !== m; };
  this.morceaux = this.morceaux.filter(garde);
  this.passes = this.passes.filter(garde);
  if (this.enCours === m) {
    this.enCours = null;
    this.avancer();
  } else this.preparer();
};

File.prototype.voter = function (qui, presents) {
  const i = this.votes.indexOf(qui);
  if (i < 0) this.votes.push(qui);
  else this.votes.splice(i, 1);
  if (this.enCours && this.votes.length >= seuil(presents)) this.avancer();
};

File.prototype.regler = function (aleatoire, repeter) {
  this.aleatoire = aleatoire;
  this.repeter = repeter;
  this.aVenir = [];
  this.preparer();
};

File.prototype.garder = function () {
  return { morceaux: this.morceaux, aleatoire: this.aleatoire, repeter: this.repeter };
};

File.prototype.reprendre = function (g) {
  this.morceaux = g.morceaux.filter(function (m) { return /^[\w-]{11}$/.test(m.id); }).slice(0, MAXI);
  this.numero = this.morceaux.reduce(function (max, m) { return Math.max(max, m.n); }, 0) + 1;
  this.aleatoire = !!g.aleatoire;
  this.repeter = [NON, LISTE, UN].indexOf(g.repeter) < 0 ? LISTE : g.repeter;
  this.avancer();
};

function seuil(presents) {
  return Math.floor(presents / 2) + 1;
}

if (typeof module !== 'undefined') module.exports = { File: File, seuil: seuil, NON: NON, LISTE: LISTE, UN: UN };
