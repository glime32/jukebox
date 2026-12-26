'use strict';
const assert = require('assert');
const { File, NON, UN } = require('../tele/file.js');

const piste = (c) => ({ id: String(c).padStart(11, 'x'), titre: String(c), artiste: 'A', duree: 60, fort: 0 });
const nouvelle = (combien) => {
  const f = new File();
  for (let i = 1; i <= combien; i++) f.ajouter(piste(i), 'Sam', 'tel1');
  return f;
};

for (let essai = 0; essai < 300; essai++) {
  const f = nouvelle(8);
  for (let tour = 0; tour < 3; tour++) {
    const vus = new Set();
    for (let i = 0; i < 8; i++) { vus.add(f.enCours.n); f.fini(); }
    assert.strictEqual(vus.size, 8, 'un tour complet passe chaque morceau une fois');
  }
}

for (let essai = 0; essai < 100; essai++) {
  const f = nouvelle(4);
  f.fini(); f.fini(); f.fini();
  f.ajouter(piste('neuf'), 'Lou', 'tel2');
  f.fini();
  assert.strictEqual(f.enCours.titre, 'neuf', 'un ajout passe avant une deuxième écoute');
}

{
  const f = nouvelle(5);
  f.regler(false, 1);
  const ordre = [];
  for (let i = 0; i < 5; i++) { ordre.push(f.enCours.n); f.fini(); }
  assert.deepStrictEqual(ordre, [1, 2, 3, 4, 5]);
}

{
  const f = nouvelle(3);
  const premier = f.enCours;
  f.avancer();
  const second = f.enCours;
  f.reculer();
  assert.strictEqual(f.enCours, premier);
  assert.strictEqual(f.aVenir[0], second);
  f.avancer();
  assert.strictEqual(f.enCours, second);
}

{
  const f = nouvelle(1);
  const l = f.lecture;
  f.fini();
  assert.ok(f.enCours && f.lecture > l, 'un morceau seul repart');
  f.regler(true, UN);
  f.ajouter(piste(2), '', 'tel1');
  f.fini();
  assert.strictEqual(f.enCours.n, 1);
  f.regler(true, NON);
  f.fini(); f.fini();
  assert.strictEqual(f.enCours, null, 'sans répéter, la liste s’arrête');
  f.ajouter(piste(3), '', 'tel1');
  assert.strictEqual(f.enCours.n, 3, 'un ajout relance la musique');
}

{
  const f = nouvelle(3);
  assert.throws(() => f.ajouter(piste(2), '', 'tel2'), /Déjà/);
  f.voter('a', 3);
  const n = f.enCours.n;
  f.voter('a', 3);
  assert.strictEqual(f.votes.length, 0);
  f.voter('a', 3);
  assert.strictEqual(f.enCours.n, n);
  f.voter('b', 3);
  assert.notStrictEqual(f.enCours.n, n, 'deux votes sur trois passent le morceau');
  f.retirer(f.enCours.n);
  assert.strictEqual(f.morceaux.length, 2);
  assert.ok(f.enCours && f.morceaux.includes(f.enCours));
  f.morceaux.slice().forEach((m) => f.retirer(m.n));
  assert.strictEqual(f.enCours, null);
  assert.strictEqual(f.aVenir.length, 0);
}

{
  const f = nouvelle(4);
  f.fini();
  const g = JSON.parse(JSON.stringify(f.garder()));
  const h = new File();
  h.reprendre(g);
  assert.strictEqual(h.morceaux.length, 4);
  assert.ok(h.enCours);
  h.ajouter(piste(9), '', 'z');
  assert.strictEqual(new Set(h.morceaux.map((m) => m.n)).size, 5);
}

// le tirage reste équitable : un morceau ajouté en cours de route passe à chaque rang aussi souvent
{
  const rangs = [0, 0, 0, 0, 0];
  for (let essai = 0; essai < 20000; essai++) {
    const f = nouvelle(5);
    f.ajouter(piste('neuf'), '', 'z');
    let r = -1;
    do { f.fini(); r++; } while (f.enCours.titre !== 'neuf');
    rangs[r]++;
  }
  rangs.forEach((x) => assert.ok(Math.abs(x - 4000) < 300, 'rangs ' + rangs));
}

{
  const f = nouvelle(9);
  for (let i = 0; i < 40; i++) {
    const prevu = f.aVenir[0];
    assert.strictEqual(new Set(f.aVenir).size, 3);
    assert.ok(!f.aVenir.includes(f.enCours));
    f.fini();
    assert.strictEqual(f.enCours, prevu, 'la pochette de droite est bien la suivante');
  }
}

console.log('liste : tout est bon');
