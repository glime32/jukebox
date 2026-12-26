'use strict';

const PAGE = 'https://glime32.github.io/jukebox/';
const PORT = 8120;
const SERVICE = 'Jukebox001.Service';
const SOIREE = 12 * 3600 * 1000;
const PAUSE = 'M6.500 5h4v14h-4zM13.500 5h4v14h-4z';
const LECTURE = 'M7 4.500v15L19.500 12z';

const $ = (id) => document.getElementById(id);
const surTele = typeof tizen !== 'undefined';
const son = $('son');
const file = new File();
const presents = new Set();

let base = '';
let salle = null;
let qrSalle = '';
let enPause = false;
let jouee = 0;
let chargee = 0;
let aEnregistrer = 0;
let version = 0;
let gardee = '';
let rates = 0;
let quitte = false;

const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const minutes = (s) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};

function lancerService() {
  if (!surTele) return;
  tizen.application.launchAppControl(
    new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), SERVICE,
    null, (e) => { $('artiste').textContent = 'Le service ne démarre pas : ' + e.message; }
  );
}

async function trouverService() {
  const hotes = ['127.0.0.1'];
  try { hotes.push(webapis.network.getIp()); } catch { /* hors télé */ }
  for (let essai = 0; ; essai++) {
    for (const h of hotes) {
      try {
        await fetch(`http://${h}:${PORT}/journal`, { signal: AbortSignal.timeout(1500) });
        return `http://${h}:${PORT}`;
      } catch { /* pas encore prêt */ }
    }
    if (essai === 30) $('artiste').textContent = 'Le service ne répond pas';
    await attendre(400);
  }
}

async function service(chemin) {
  const r = await fetch(base + chemin).catch(() => { throw new Error('La télé n’a plus de réseau'); });
  const v = await r.json();
  if (!r.ok) throw new Error(v.erreur);
  return v;
}

let demandes = [];
async function demande(qui, m) {
  if (m.type === 'liste') {
    return { v: version, morceaux: file.morceaux.map((x) => [x.n, x.id, x.titre.slice(0, 80), x.artiste.slice(0, 50), x.duree, x.par, x.passe ? 1 : 0, x.vignette]) };
  }
  demandes = demandes.filter((t) => Date.now() - t < 60000);
  if (demandes.push(Date.now()) > 90) throw new Error('Trop de demandes, attends une minute');
  if (m.type === 'chercher') return { resultats: await service('/chercher?q=' + encodeURIComponent(String(m.q).slice(0, 200))) };
  if (m.type === 'ajouter') {
    if (!/^[\w-]{11}$/.test(m.id)) throw new Error('Lien inconnu');
    const piste = await service('/piste/' + m.id);
    const ajoute = file.ajouter(piste, String(m.par || '').replace(/\p{C}/gu, '').trim().slice(0, 20), qui);
    montrer();
    return { n: ajoute.qui === qui ? ajoute.n : 0 };
  }
  if (m.type === 'retirer') {
    if (file.morceaux.some((x) => x.n === m.n && x.qui === qui)) file.retirer(m.n);
    montrer();
    return {};
  }
  if (m.type === 'voter') {
    const vote = !!file.enCours && file.enCours.n === m.n;
    if (vote) file.voter(qui, presents.size);
    montrer();
    return { vote: vote && file.votes.includes(qui) };
  }
  throw new Error('Demande inconnue');
}

function enregistrer() {
  const m = file.enCours;
  const garder = JSON.stringify(file.garder());
  if (garder !== gardee) {
    gardee = garder;
    version++;
    localStorage.setItem('soiree', `{"date":${Date.now()},"code":"${salle.code}","garder":${garder}}`);
  }
  // L'état repart toutes les 4 s : il reste petit, les téléphones demandent la liste quand sa version change.
  const voisin = (x) => (x ? x.n : null);
  salle.publier({
    enCours: voisin(m), avant: voisin(file.passes[file.passes.length - 1]), apres: voisin(file.aVenir[0]),
    votes: file.votes.length, seuil: seuil(presents.size), v: version
  });
}

// Une télé a peu de processeur : pendant le glissement elle ne fait que glisser.
// Le fond, le titre, le son et le réseau attendent la fin.
function montrer() {
  const m = file.enCours;
  document.body.classList.toggle('vide', !m);
  $('aleatoire').classList.toggle('eteint', !file.aleatoire);
  $('repeter').classList.toggle('eteint', !file.repeter);
  $('repeter').classList.toggle('un', file.repeter === UN);
  $('dessin').setAttribute('d', enPause ? LECTURE : PAUSE);
  const attente = ranger((k) => (k ? (k > 0 ? file.aVenir[k - 1] : file.passes[file.passes.length + k]) : m) || null, qrSalle);
  clearTimeout(aEnregistrer);
  aEnregistrer = setTimeout(enregistrer, attente);
  if (!m) {
    jouee = chargee = 0;
    son.removeAttribute('src');
    son.load();
    ecrire('Scanne et mets ton morceau', '');
    $('artiste').append(PAGE.replace(/^https:\/\/|\/$/g, '') + ', code ', Object.assign(document.createElement('b'), { textContent: salle.code }));
    if (modale !== 'sortie') viser();
    return;
  }
  if (file.lecture !== jouee) {
    jouee = file.lecture;
    rates = 0;
    son.pause();
    $('textes').className = 'cache';
    const cle = jouee;
    setTimeout(() => {
      if (cle !== jouee) return;
      ecrire(m.titre, m.artiste);
      $('total').textContent = minutes(m.duree);
      charger(0);
      compter();
    }, attente);
    return;
  } else if (chargee === jouee && enPause !== son.paused) {
    if (enPause) son.pause(); else son.play().catch(() => {});
  }
  compter();
}

function compter() {
  const n = file.morceaux.length, m = file.enCours;
  if (!m || chargee !== jouee) return;
  const texte = n + (n > 1 ? ' morceaux' : ' morceau') + (m.par ? ', ajouté par' : '');
  if ($('compte').firstChild.textContent !== texte) $('compte').firstChild.textContent = texte;
  if ($('compte').lastChild.textContent !== m.par) $('compte').lastChild.textContent = m.par;
}

function ecrire(titre, artiste) {
  $('titre').textContent = titre;
  $('titre').className = titre.length > 36 ? 'long' : '';
  $('artiste').textContent = artiste;
  $('textes').className = '';
}

window.fluidite = (parSeconde, pire, allege) => {
  fetch(base + '/noter?q=' + encodeURIComponent(`glissement : ${parSeconde} images/s, pire attente ${pire} ms${allege ? ', version légère' : ''}`)).catch(() => {});
};

function charger(depuis) {
  const m = file.enCours;
  chargee = jouee;
  // `fort` : décibels au-dessus de -14 LUFS. Seuls les morceaux au-dessus de -9 sont baissés, aucun n'est poussé.
  son.volume = Math.min(1, Math.pow(10, (5 - m.fort) / 20));
  son.src = `${base}/son/${m.id}?${jouee}`;
  if (depuis) son.currentTime = depuis;
  if (!enPause) son.play().catch(() => {});
  avancerBarre();
}

async function rater() {
  const cle = jouee, ou = son.currentTime;
  if (!file.enCours) return;
  // Service ou réseau coupé : on garde le morceau et on insiste. Sinon c'est le morceau, on passe au suivant.
  if (++rates > 2 && await service('/piste/' + file.enCours.id).catch(() => null) && cle === jouee) {
    file.avancer();
    return montrer();
  }
  setTimeout(() => { if (cle === jouee) charger(ou); }, 2000);
}

let fige = 0, vu = 0;
setInterval(() => {
  fige = file.enCours && chargee === jouee && !enPause && son.currentTime === vu ? fige + 1 : 0;
  vu = son.currentTime;
  if (fige === 5) { fige = 0; rater(); }
}, 2500);

son.onerror = () => { if (son.getAttribute('src')) rater(); };
son.onended = () => { file.fini(); montrer(); };
son.ontimeupdate = avancerBarre;

function avancerBarre() {
  if (!file.enCours || chargee !== jouee) return;
  // Quatre appels par seconde, un seul dessin.
  const t = minutes(son.currentTime);
  if ($('ecoule').textContent === t) return;
  $('ecoule').textContent = t;
  const part = Math.min(1, son.currentTime / file.enCours.duree);
  document.querySelector('#barre i').style.transform = `translateX(${(part - 1) * 100}%)`;
}

const BOUTONS = ['aleatoire', 'precedent', 'lecture', 'suivant', 'repeter', 'wifi'];
const MODALES = { sortie: ['rester', 'partir'], acces: ['fermer'] };
let surBarre = false, colonne = 2, modale = null, choix = 0;

const pause = (p) => {
  enPause = p;
  if (!p && !file.enCours && file.morceaux.length) file.recommencer();
};
const sauter = (s) => { son.currentTime = Math.max(0, Math.min(file.enCours.duree - 1, son.currentTime + s)); };
const GESTES = {
  aleatoire: () => file.regler(!file.aleatoire, file.repeter),
  precedent: () => { enPause = false; if (son.currentTime > 4) son.currentTime = 0; else file.reculer(); },
  lecture: () => pause(!enPause),
  suivant: () => { enPause = false; file.avancer(); },
  repeter: () => file.regler(file.aleatoire, (file.repeter + 1) % 3)
};
const TOUCHES = {
  10252: GESTES.lecture, 415: () => pause(false), 19: () => pause(true), 413: () => pause(true),
  10233: GESTES.suivant, 10232: GESTES.precedent, 417: () => sauter(10), 412: () => sauter(-10)
};
const ALLER = {
  rester: () => ouvrirModale(null), fermer: () => ouvrirModale(null), partir: quitter,
  wifi: () => {
    const regle = typeof WIFI !== 'undefined';
    $('reseau').textContent = regle ? WIFI.nom : 'Pas encore réglé sur cette télé.';
    $('qrwifi').hidden = !regle;
    if (regle) {
      const sur = (s) => s.replace(/[\\;,:"]/g, '\\$&');
      $('qrwifi').innerHTML = Salle.qr(`WIFI:T:WPA;S:${sur(WIFI.nom)};P:${sur(WIFI.mdp)};;`);
    }
    ouvrirModale('acces');
  },
  barre: GESTES.lecture, ...GESTES
};

function ouvrirModale(nom) {
  modale = nom;
  choix = 0;
  for (const m in MODALES) $(m).hidden = m !== nom;
  // Le mot de passe ne reste pas dessiné derrière une fenêtre fermée.
  if (nom !== 'acces') $('qrwifi').innerHTML = '';
}

function cible() {
  if (modale) return MODALES[modale][choix];
  if (!file.enCours) return 'wifi';
  return surBarre ? 'barre' : BOUTONS[colonne];
}

function viser() {
  document.querySelectorAll('.vise').forEach((v) => v.classList.remove('vise'));
  $(cible()).classList.add('vise');
}

document.addEventListener('keydown', (ev) => {
  const c = ev.keyCode;
  const pas = { 37: -1, 39: 1 }[c] || 0;
  if (c === 10009) ouvrirModale(modale ? null : 'sortie');
  else if (c === 13) { ALLER[cible()](); if (salle && !modale) montrer(); }
  else if (modale) choix = Math.max(0, Math.min(MODALES[modale].length - 1, choix + pas));
  else if (TOUCHES[c] && file.morceaux.length) { TOUCHES[c](); montrer(); }
  else if (c === 38 || c === 40) surBarre = c === 38;
  else if (pas && surBarre && file.enCours) sauter(pas * 10);
  else if (pas) colonne = Math.max(0, Math.min(BOUTONS.length - 1, colonne + pas));
  else if (!pas) return;
  viser();
});

async function quitter() {
  if (quitte) return;
  quitte = true;
  son.pause();
  if (salle) salle.fermer();
  await Promise.race([
    Promise.all([attendre(400), fetch(base + '/quitter', { method: 'POST', keepalive: true }).catch(() => {})]),
    attendre(1000)
  ]);
  if (surTele) tizen.application.getCurrentApplication().exit();
}

document.addEventListener('visibilitychange', () => { if (document.hidden && surTele) quitter(); });

(async () => {
  if (surTele) {
    ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaTrackNext', 'MediaTrackPrevious', 'MediaFastForward', 'MediaRewind']
      .forEach((t) => { try { tizen.tvinputdevice.registerKey(t); } catch { /* absente de cette télécommande */ } });
    try { webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF); } catch (e) { console.warn(e); }
  }
  document.body.classList.toggle('leger', leger);
  viser();
  lancerService();
  base = await trouverService();
  new EventSource(base + '/presence').onerror = () => { if (!quitte) setTimeout(lancerService, 1000); };

  let garde = JSON.parse(localStorage.getItem('soiree') || 'null');
  if (garde && Date.now() - garde.date > SOIREE) garde = null;
  salle = Salle.ouvrir({
    base: 'jukebox-k4t9/', code: garde && garde.code,
    surDemande: (qui, a) => demande(qui, a).catch((e) => ({ erreur: e.message })),
    surSigne: (qui, la) => { if (la) presents.add(qui); else presents.delete(qui); montrer(); },
    surLien: (oui) => { $('code').textContent = oui ? salle.code : 'Hors ligne'; }
  });
  qrSalle = $('petitqr').innerHTML = Salle.qr(PAGE + '#' + salle.code);
  if (garde && garde.garder.morceaux.length) file.reprendre(garde.garder);
  montrer();
})();
