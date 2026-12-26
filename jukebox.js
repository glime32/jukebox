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

const minutes = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Les relais sont publics : seul ce qui a la bonne forme est affiché, et toujours comme du texte.
const texte = (v) => typeof v === 'string' && v.length < 200;
const idOk = (v) => typeof v === 'string' && /^[\w-]{11}$/.test(v);
const nombres = (...v) => v.every(Number.isFinite);
const imageOk = (v) => texte(v) && /^https:\/\/(i\.ytimg\.com|cdn-images\.dzcdn\.net)\//.test(v);
const ligneOk = (x) => Array.isArray(x) && nombres(x[0], x[4], x[6]) && idOk(x[1]) && texte(x[2]) && texte(x[3]) && texte(x[5]) && imageOk(x[7]);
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

const SIGNES = { plus: 'M12 5v14M5 12h14', coche: 'M5 12.5l4.500 4.500L19 7.500', attente: 'M12 4a8 8 0 1 1-8 8' };
function signe(b, nom, dit) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), trait = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  trait.setAttribute('d', SIGNES[nom]);
  svg.append(trait);
  b.replaceChildren(svg);
  b.setAttribute('aria-label', dit);
  b.className = { coche: 'fait', attente: 'attend' }[nom] || '';
}

function montrerImage(img, adresse) {
  if (!adresse) img.removeAttribute('src');
  else if (img.getAttribute('src') !== adresse) img.src = adresse;
}

async function demander(type, plus) {
  const r = await salle.demander({ type, ...plus }).catch(() => { throw new Error('La télé ne répond pas'); });
  if (r.erreur) throw new Error(String(r.erreur).slice(0, 200));
  return r;
}

function ligne(vignette, titre, sous, bouton) {
  const li = el('li'), img = el('img'), textes = el('div');
  img.loading = 'lazy';
  img.alt = '';
  img.src = vignette;
  textes.append(el('p', 'titre', titre), el('p', 'sous', sous));
  li.append(img, textes);
  if (bouton) li.append(bouton);
  return li;
}

function boutonAjouter(id) {
  const b = el('button');
  const fini = () => { signe(b, 'coche', 'Ajouté'); b.disabled = true; };
  if (morceaux.some((m) => m.id === id && (!m.passe || m.n === etat?.enCours))) fini();
  else signe(b, 'plus', 'Ajouter');
  b.onclick = async () => {
    b.disabled = true;
    signe(b, 'attente', 'Ajout en cours');
    try {
      const r = await demander('ajouter', { id, par: $('prenom').value.trim() });
      if (r.n) { miens.push(r.n); garder('jukebox-miens', { code, miens }); montrer(); }
      fini();
      dire('');
    } catch (e) {
      b.disabled = false;
      signe(b, 'plus', 'Ajouter');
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
    const bons = (Array.isArray(resultats) ? resultats : []).filter((m) => m && idOk(m.id) && imageOk(m.vignette) && texte(m.titre) && texte(m.chaine) && texte(m.duree));
    dire(bons.length ? '' : 'Rien trouvé.');
    $('resultats').replaceChildren(...bons.map((m) => ligne(m.vignette, m.titre, `${m.chaine}, ${m.duree}`, boutonAjouter(m.id))));
    montrerListe(!bons.length);
    scrollTo(0, 0);
  } catch (e) { dire(e.message); }
};

function montrerListe(oui) {
  document.body.classList.toggle('cherche', !oui);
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
  if (!etat) return;
  const cherche = (n) => morceaux.find((x) => x.n === n);
  const m = cherche(etat.enCours), avant = cherche(etat.avant), apres = cherche(etat.apres);
  montrerImage($('pochette'), m?.grande);
  montrerImage($('avant'), m && avant !== m && avant?.vignette);
  montrerImage($('apres'), m && apres !== m && apres?.vignette);
  montrerImage($('flou'), m?.vignette);
  $('flou').hidden = !m;
  $('bac').hidden = $('passer').hidden = !m;
  $('titre').textContent = m ? m.titre : 'Mets ton morceau';
  $('artiste').textContent = m ? m.artiste + (m.par ? ', ajouté par ' + m.par : '') : 'La télé attend le premier.';
  if (m) {
    const vote = monVote === m.n, s = etat.votes > 1 ? 's' : '';
    $('passer').textContent = miens.includes(m.n) ? 'Retirer mon morceau' : vote ? `Annuler, ${etat.votes} vote${s} sur ${etat.seuil}` : `Passer, ${etat.votes} vote${s} sur ${etat.seuil}`;
    $('passer').className = vote ? 'fait' : '';
  }
  const n = morceaux.length;
  $('compte').textContent = n ? `${n} ${n > 1 ? 'morceaux' : 'morceau'} dans la soirée` : '';
  $('liste').replaceChildren(...morceaux.filter((x) => x !== m).sort((a, b) => a.passe - b.passe).map((x) => {
    let b = null;
    if (miens.includes(x.n)) {
      b = el('button', 'texte', 'Retirer');
      b.onclick = () => { b.disabled = true; demander('retirer', { n: x.n }).catch((e) => { b.disabled = false; dire(e.message); }); };
    }
    const li = ligne(x.vignette, x.titre, [x.artiste, minutes(x.duree), x.par].filter(Boolean).join(', '), b);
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
  const change = !etat || ['enCours', 'avant', 'apres', 'votes', 'seuil'].some((c) => e[c] !== etat[c]);
  etat = e;
  const v = e.ouverture + '/' + e.v;
  if (v !== version) {
    version = v;
    try {
      const r = await demander('liste');
      morceaux = r.morceaux.filter(ligneOk).map(([n, id, titre, artiste, duree, par, passe, vignette]) => (
        { n, id, titre, artiste, duree, par, passe, vignette, grande: vignette.replace('/200x200-', '/500x500-') }));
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
  setTimeout(() => { if (!etat) $('artiste').textContent = `Aucune télé n’a ouvert la salle ${c}.`; }, 8000);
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
