'use strict';

const $ = (id) => document.getElementById(id);
const lire = (cle) => { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } };
const garder = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } };

const qui = /^[a-z0-9]{10}$/.test(lire('jukebox-qui')) ? lire('jukebox-qui') : Salle.uid();
garder('jukebox-qui', qui);
$('prenom').value = lire('jukebox-prenom') || '';
$('prenom').oninput = () => garder('jukebox-prenom', $('prenom').value.trim());

let salle = null, code = '';
let etat = null, morceaux = [], version = '';
let miens = [], monVote = 0;

const vignette = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const minutes = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Les relais sont publics : seul ce qui a la bonne forme est affiché, et toujours comme du texte.
const texte = (v) => typeof v === 'string' && v.length < 200;
const idOk = (v) => typeof v === 'string' && /^[\w-]{11}$/.test(v);
const nombres = (...v) => v.every(Number.isFinite);
const ligneOk = (x) => Array.isArray(x) && nombres(x[0], x[4], x[6]) && idOk(x[1]) && texte(x[2]) && texte(x[3]) && texte(x[5]);
const etatOk = (e) => nombres(e.votes, e.seuil, e.v, e.ouverture) && (e.enCours === null || nombres(e.enCours));

function el(nom, classe, contenu) {
  const e = document.createElement(nom);
  if (classe) e.className = classe;
  if (contenu !== undefined) e.textContent = contenu;
  return e;
}

function dire(t) {
  $('mot').textContent = t;
  $('mot').hidden = !t;
}

async function demander(type, plus) {
  const r = await salle.demander({ type, ...plus }).catch(() => { throw new Error('La télé ne répond pas'); });
  if (r.erreur) throw new Error(String(r.erreur).slice(0, 200));
  return r;
}

function ligne(id, titre, sous, bouton) {
  const li = el('li'), img = el('img'), textes = el('div');
  img.loading = 'lazy';
  img.alt = '';
  img.src = vignette(id);
  textes.append(el('p', 'titre', titre), el('p', 'gris', sous));
  li.append(img, textes);
  if (bouton) li.append(bouton);
  return li;
}

function boutonAjouter(id) {
  const b = el('button', '', 'Ajouter');
  const fini = () => { b.textContent = 'Ajouté'; b.className = 'fait'; b.disabled = true; };
  if (morceaux.some((m) => m.id === id && (!m.passe || m.n === etat?.enCours))) fini();
  b.onclick = async () => {
    b.disabled = true;
    b.textContent = '…';
    try {
      const r = await demander('ajouter', { id, par: $('prenom').value.trim() });
      if (r.n) { miens.push(r.n); garder('jukebox-miens', { code, miens }); montrer(); }
      fini();
      dire('');
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Ajouter';
      dire(e.message);
      $('mot').scrollIntoView({ block: 'center' });
    }
  };
  return b;
}

$('recherche').onsubmit = async (ev) => {
  ev.preventDefault();
  const q = $('mots').value.trim();
  if (!q) return;
  $('mots').blur();
  dire('Recherche…');
  try {
    const { resultats } = await demander('chercher', { q });
    const bons = (Array.isArray(resultats) ? resultats : []).filter((m) => m && idOk(m.id) && texte(m.titre) && texte(m.chaine) && texte(m.duree));
    dire(bons.length ? '' : 'Rien trouvé.');
    $('resultats').replaceChildren(...bons.map((m) => ligne(m.id, m.titre, `${m.chaine} · ${m.duree}`, boutonAjouter(m.id))));
    montrerListe(!bons.length);
    scrollTo(0, 0);
  } catch (e) { dire(e.message); }
};

function montrerListe(oui) {
  $('trouve').hidden = oui;
  $('soiree').hidden = !oui;
}
$('fermer').onclick = () => { montrerListe(true); $('mots').value = ''; dire(''); };

$('passer').onclick = async () => {
  const n = etat.enCours;
  try {
    if (miens.includes(n)) await demander('retirer', { n });
    else monVote = (await demander('voter', { n })).vote ? n : 0;
    montrer();
  } catch (e) { dire(e.message); }
};

function montrer() {
  const m = etat && morceaux.find((x) => x.n === etat.enCours);
  $('joue').hidden = !m;
  if (m) {
    if ($('pochette').dataset.id !== m.id) {
      $('pochette').dataset.id = m.id;
      $('pochette').src = $('flou').src = vignette(m.id);
    }
    $('titre').textContent = m.titre;
    $('artiste').textContent = m.artiste;
    $('par').textContent = m.par ? 'Ajouté par ' + m.par : '';
    const vote = monVote === m.n;
    $('passer').textContent = miens.includes(m.n) ? 'Retirer mon morceau' : `${vote ? 'Annuler mon vote' : 'Voter pour passer'} · ${etat.votes}/${etat.seuil}`;
    $('passer').className = vote ? 'fait' : '';
  }
  if (!etat) return;
  const n = morceaux.length;
  $('compte').textContent = n ? `${n} ${n > 1 ? 'morceaux' : 'morceau'} dans la soirée` : 'Aucun morceau. Ajoute le premier.';
  $('liste').replaceChildren(...morceaux.filter((x) => x !== m).sort((a, b) => a.passe - b.passe).map((x) => {
    let b = null;
    if (miens.includes(x.n)) {
      b = el('button', '', 'Retirer');
      b.onclick = () => { b.disabled = true; demander('retirer', { n: x.n }).catch((e) => { b.disabled = false; dire(e.message); }); };
    }
    const li = ligne(x.id, x.titre, [x.artiste, minutes(x.duree), x.par].filter(Boolean).join(' · '), b);
    if (x.passe) li.className = 'passe';
    return li;
  }));
}

async function surEtat(e) {
  if (e && !etatOk(e)) return;
  if (!e) {
    $('coupe').textContent = 'La télé a fermé le jukebox.';
    $('coupe').hidden = false;
    return;
  }
  $('coupe').hidden = true;
  const change = !etat || e.enCours !== etat.enCours || e.votes !== etat.votes || e.seuil !== etat.seuil;
  etat = e;
  const v = e.ouverture + '/' + e.v;
  if (v !== version) {
    version = v;
    try {
      const r = await demander('liste');
      morceaux = r.morceaux.filter(ligneOk).map(([n, id, titre, artiste, duree, par, passe]) => ({ n, id, titre, artiste, duree, par, passe }));
    } catch { version = ''; return; }
  } else if (!change) return;
  montrer();
}

function entrer(c) {
  code = c;
  const m = lire('jukebox-miens');
  miens = m && m.code === c && Array.isArray(m.miens) ? m.miens : [];
  $('entree').hidden = true;
  $('salle').hidden = false;
  salle = Salle.rejoindre({
    base: 'jukebox-k4t9/', code: c, id: qui, surEtat,
    surLien: (oui) => {
      $('coupe').textContent = 'Pas de réseau.';
      $('coupe').hidden = oui;
    }
  });
  setTimeout(() => { if (!etat) $('compte').textContent = `Aucune télé n’a ouvert la salle ${c}.`; }, 8000);
}

$('entree').onsubmit = (ev) => {
  ev.preventDefault();
  const c = $('code').value.trim().toUpperCase();
  if (Salle.codeOk(c)) location.hash = c;
};

addEventListener('hashchange', () => location.reload());
const c = location.hash.slice(1).toUpperCase();
if (Salle.codeOk(c)) entrer(c);
else $('entree').hidden = false;
