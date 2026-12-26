'use strict';

// Le bac à disques : la pochette en cours de face, les passées à gauche, les prochaines à droite.
const COTE = 560;
let leger = localStorage.getItem('leger') === '1';
let bac = new Map();
let saccades = 0;

function placer(d, k) {
  const a = Math.abs(k), s = Math.sign(k), v = Math.max(0, a - 1);
  d.style.transform = a
    ? `perspective(1700px) translate3d(${s * (470 + v * 170)}px, 0, ${-210 - v * 90}px) rotateY(${-s * 58}deg)`
    : 'perspective(1700px) translate3d(0, 0, 0) rotateY(0deg)';
  d.style.zIndex = 10 - a;
  d.style.opacity = a > (leger ? 2 : 3) ? 0 : 1;
  d.lastChild.style.opacity = a ? .1 + a * .15 : 0;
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
    d.prepend(toile);
    d.classList.add('plein');
    if (bac.get(0) === d) flouter(toile);
    return;
  }
}

// Le fond flou est calculé une fois sur une image minuscule, la télé n'a plus qu'à l'agrandir.
function flouter(toile) {
  const fonds = document.querySelectorAll('.fond');
  const derriere = fonds[0].classList.contains('devant') ? 1 : 0;
  const ctx = fonds[derriere].getContext('2d');
  ctx.filter = 'blur(9px)';
  ctx.drawImage(toile, -20, -62, 232, 232);
  fonds[derriere].classList.add('devant');
  fonds[1 - derriere].classList.remove('devant');
}

function sortir(d, k) {
  if (k !== undefined) placer(d, k);
  d.style.opacity = 0;
  setTimeout(() => d.remove(), 800);
}

// `voulu(k)` rend le morceau à la place k, ou null. Le bac glisse d'un cran si ça raccorde.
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
      d.append(document.createElement('i'));
      if (cle(k) === 'code') {
        d.insertAdjacentHTML('afterbegin', `<div class="qr">${code}</div>`);
        d.classList.add('plein');
      } else if (voulu(k)) {
        // Pendant un glissement, la télé ne fait que glisser : la pochette du bord se charge après.
        const m = voulu(k), neuve = d;
        setTimeout(() => peindre(neuve, m), cran && k ? 850 : 0);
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
  const centre = bac.get(0).querySelector('canvas');
  if (cran && centre) flouter(centre);
  if (cran) mesurer();
}

// Compte les images pendant le glissement. Deux glissements saccadés de suite : version légère, gardée pour la suite.
function mesurer() {
  const debut = performance.now();
  let avant = debut, n = 0, pire = 0;
  requestAnimationFrame(function compter(t) {
    n++;
    pire = Math.max(pire, t - avant);
    avant = t;
    if (t - debut < 800) return requestAnimationFrame(compter);
    const parSeconde = Math.round(n * 1000 / (t - debut));
    window.fluidite?.(parSeconde, Math.round(pire), leger);
    saccades = parSeconde < 40 ? saccades + 1 : 0;
    if (saccades < 2 || leger) return;
    leger = true;
    localStorage.setItem('leger', '1');
    document.body.classList.add('leger');
    for (const k of [-3, 3]) { sortir(bac.get(k)); bac.delete(k); }
  });
}
