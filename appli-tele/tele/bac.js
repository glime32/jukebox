'use strict';

// Le bac à disques : la pochette en cours de face, les passées à gauche, les prochaines à droite.
const COTE = 560;
let leger = localStorage.getItem('leger') === '1';
let connu = localStorage.getItem('leger') !== null;
let bac = new Map();
let saccades = 0;
let bons = 0;

const duree = () => (leger ? 450 : 700);

function placer(d, k) {
  const a = Math.abs(k), s = Math.sign(k), v = Math.max(0, a - 1);
  d.style.transform = a
    ? `perspective(1700px) translate3d(${s * (470 + v * 170)}px, 0, ${-210 - v * 90}px) rotateY(${-s * 58}deg)`
    : 'perspective(1700px) translate3d(0, 0, 0) rotateY(0deg)';
  d.style.opacity = a > (leger ? 2 : 3) ? 0 : 1;
  // L'ombre des côtés : la face laisse voir le noir derrière elle, ça évite une couche par pochette.
  d.firstChild.style.opacity = a ? .9 - a * .15 : 1;
}

function image(adresse) {
  return new Promise((ok, rate) => {
    const i = new Image();
    i.onload = () => (i.naturalWidth > 120 ? ok(i) : rate());
    i.onerror = rate;
    i.src = adresse;
  });
}

// Chaque pochette est redessinée à sa taille à l'écran : la télé n'en garde jamais de plus grande.
async function peindre(d, m) {
  for (const adresse of m.images || []) {
    const i = await image(adresse).catch(() => null);
    if (!i) continue;
    const l = i.naturalWidth, h = i.naturalHeight;
    // Une vignette en 4/3 a des bandes noires en haut et en bas.
    const c = l / h > 1.3 && l / h < 1.4 ? h * .75 : Math.min(l, h);
    const toile = document.createElement('canvas');
    toile.width = toile.height = COTE;
    toile.getContext('2d').drawImage(i, (l - c) / 2, (h - c) / 2, c, c, 0, 0, COTE, COTE);
    toile.style.opacity = d.firstChild.style.opacity;
    d.replaceChildren(toile);
    if (bac.get(0) === d) flouter(toile);
    return;
  }
}

// Le fond flou et sombre est calculé une fois sur une image minuscule, la télé n'a plus qu'à l'agrandir.
function flouter(toile) {
  const fonds = [...document.querySelectorAll('.fond')];
  const neuf = fonds.find((f) => !f.classList.contains('devant')) || fonds[0], ancien = fonds.find((f) => f !== neuf);
  const ctx = neuf.getContext('2d');
  ctx.filter = 'blur(9px)';
  ctx.drawImage(toile, -20, -62, 232, 232);
  ctx.filter = 'none';
  ctx.fillStyle = 'rgba(0, 0, 0, .64)';
  ctx.fillRect(0, 0, 192, 108);
  ancien.className = ancien.classList.contains('devant') ? 'fond dessous' : 'fond';
  neuf.className = 'fond devant';
  setTimeout(() => { if (ancien.classList.contains('dessous')) ancien.className = 'fond'; }, 600);
}

function sortir(d, k) {
  if (k !== undefined) placer(d, k);
  d.style.opacity = 0;
  setTimeout(() => d.remove(), duree() + 50);
}

// `voulu(k)` rend le morceau à la place k, ou null. Le bac glisse d'un cran si ça raccorde.
// Rend le temps à attendre avant de faire autre chose, en ms.
function ranger(voulu, code) {
  const p = leger ? 2 : 3;
  const cle = (k) => { const m = voulu(k); return m ? String(m.n) : k ? 'rien' : 'code'; };
  const raccords = (s) => {
    let n = 0;
    for (let k = -p; k <= p; k++) if (cle(k) !== 'rien' && bac.get(k + s)?.dataset.cle === cle(k)) n++;
    return n;
  };
  const cran = [0, 1, -1].reduce((mieux, s) => (raccords(s) > raccords(mieux) ? s : mieux));
  const neuf = new Map();

  for (let k = -p; k <= p; k++) {
    let d = bac.get(k + cran);
    if (d && d.dataset.cle === cle(k)) {
      bac.delete(k + cran);
    } else {
      d = document.createElement('div');
      d.className = 'disque';
      d.dataset.cle = cle(k);
      d.append(document.createElement('div'));
      if (cle(k) === 'code') {
        d.firstChild.className = 'qr';
        d.firstChild.innerHTML = code;
      } else if (voulu(k)) {
        // Pendant un glissement, la télé ne fait que glisser : la pochette du bord se charge après.
        const m = voulu(k), neuve = d;
        setTimeout(() => peindre(neuve, m), cran && k ? duree() + 250 : 0);
      }
      placer(d, k + cran);
      d.style.opacity = 0;
      document.getElementById('bac').append(d);
      d.getBoundingClientRect();
    }
    neuf.set(k, d);
  }
  bac.forEach((d, k) => sortir(d, cran ? k - cran : undefined));
  bac = neuf;
  bac.forEach((d, k) => placer(d, k));
  // La nouvelle pochette passe devant à mi-chemin, quand les deux se croisent.
  const empiler = () => neuf.forEach((d, k) => { d.style.zIndex = 10 - Math.abs(k); });
  if (!cran) { empiler(); return 0; }
  setTimeout(empiler, duree() * .4);
  setTimeout(() => {
    const centre = neuf === bac && bac.get(0).querySelector('canvas');
    if (centre) flouter(centre);
  }, duree());
  if (!connu) mesurer();
  return duree();
}

// Compte les images des premiers glissements. Deux sont saccadés : version légère, gardée pour la suite.
// Compter prend un tiers des images à une télé lente : deux glissements suffisent, une fois pour toutes.
function mesurer() {
  const debut = performance.now();
  let avant = debut, n = 0, pire = 0;
  requestAnimationFrame(function compter(t) {
    n++;
    pire = Math.max(pire, t - avant);
    avant = t;
    if (t - debut < duree()) return requestAnimationFrame(compter);
    const parSeconde = Math.round(n * 1000 / (t - debut));
    window.fluidite?.(parSeconde, Math.round(pire), leger);
    if (parSeconde < 22) saccades++; else bons++;
    if (saccades < 2 && bons < 2) return;
    connu = true;
    leger = saccades > 1;
    localStorage.setItem('leger', leger ? '1' : '0');
    if (!leger) return;
    document.body.classList.add('leger');
    for (const k of [-3, 3]) { sortir(bac.get(k)); bac.delete(k); }
  });
}
