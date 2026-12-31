// Sylve, le jeu : l'invitation à donner son avis.
// Au niveau 3 du hameau (le village), une petite fenêtre propose de répondre à un questionnaire, sur un autre site. Son adresse se colle dans
// js/config.js (clé « enquete ») ; sans adresse https valide, rien ne s'affiche nulle part. Le mot 'bientot' à la place de l'adresse montre
// l'annonce avec une bulle « Patientez », sans lien, une seule fois ; le jour où l'adresse arrive, la vraie invitation est proposée à tous.
// Une fenêtre, pas un message : il n'y a qu'un emplacement de message, avec un seul bouton, et il s'efface au bout de douze secondes.
// Rien ne part du jeu : l'adresse s'ouvre telle quelle, sans identifiant ni chiffre de la partie, et les réponses ne reviennent pas ici.
'use strict';

// L'adresse, ou '' si elle est vide ou douteuse : https seulement, un vrai nom de site, pas d'espace ni d'identifiant.
function enqAdresse(v) {
  if (typeof v !== 'string' || !v.trim() || /\s/.test(v.trim())) return '';
  try { const u = new URL(v.trim()); return /^https:\/\//i.test(v.trim()) && u.protocol === 'https:' && /[^.]\.[^.]/.test(u.hostname) && !u.username && !u.password ? u.href : ''; } catch (e) { return ''; }
}
const ENQ_URL = enqAdresse((window.SYLVE_CONFIG || {}).enquete), ENQ_NIVEAU = 3, ENQ_ATTENTE = !ENQ_URL && (window.SYLVE_CONFIG || {}).enquete === 'bientot';
// Ce que le joueur a répondu, sur cet appareil seulement (jamais dans la sauvegarde) :
// rien : pas encore proposé ; 'tard:<h>' : à reproposer une fois (h : horloge du domaine à ce moment) ; 'non', 'fait' ou 'fini' : plus jamais ;
// 'attente' : a vu la bulle « Patientez », ce qui compte pour rien une fois l'adresse connue.
const ENQ_KEY = 'sylve-enquete';
const enqLire = () => { try { const v = localStorage.getItem(ENQ_KEY) || ''; return v === 'attente' && !ENQ_ATTENTE ? '' : v; } catch (e) { return null; } };
const enqEcrire = v => { try { localStorage.setItem(ENQ_KEY, v); return localStorage.getItem(ENQ_KEY) === v; } catch (e) { return false; } };
// ENQ_VISITE : cette page est une nouvelle visite, pas un simple rechargement. enqDes : pas avant cet instant (vingt secondes après l'arrivée).
// enqGeste : dernier geste du joueur. enqDe : ce qui avait le focus. enqDit : ce qui sera annoncé à la fermeture.
const ENQ_VISITE = (() => { try { return performance.getEntriesByType('navigation')[0].type === 'navigate'; } catch (e) { return false; } })();
const ENQ_REPOS = 3000, enqEl = $('enqEcran');
let enqDes = performance.now() + 20000, enqGeste = 0, enqDe = null, enqCle = '', enqDit = '', enqIci = false;

const enqVillage = () => !!(G.agr.accueil && G.agr.dom && G.agr.dom.niv >= ENQ_NIVEAU);
// Faut-il proposer ? enqIci : déjà proposé pendant cette visite. Sans stockage (null), le jeu ne pourrait pas retenir un refus : il ne propose rien.
function enqDue() {
  const v = enqLire(); if (v === null || !enqVillage()) return false; if (!v) return true;
  return v.startsWith('tard:') && ((ENQ_VISITE && !enqIci) || Math.abs(G.agr.h - (+v.slice(5) || 0)) >= SEASON_T);
}
// Un moment calme : aucun message affiché ou en attente, aucune scène ni autre fenêtre, rien à l'essai, pas de ravageur à soigner, aucun geste depuis trois secondes.
function enqCalme() {
  const t = performance.now(), f = document.activeElement;
  return !document.hidden && t >= enqDes && t - enqGeste >= ENQ_REPOS && !busy && !G.pest && !domUi.essai && !document.body.classList.contains('cine') && !document.querySelector('dialog[open]')
    && !$('toast').classList.contains('on') && !toastFile.length && $('domFait').hidden && $('tuto').hidden && $('renouv').hidden && !(f && f.matches('input:not([type=radio]),textarea,select'));
}
for (const t of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'touchmove']) addEventListener(t, () => { enqGeste = performance.now(); }, { capture: true, passive: true });
addEventListener('pointermove', e => { if (e.buttons) enqGeste = performance.now(); }, { capture: true, passive: true }); // la vue que l'on tourne
// Le passage au niveau 3 : son propre message d'abord, l'invitation une fois qu'il est parti (enqCalme).
domSuivre(e => { if (e.t === 'niveau' && e.niveau >= ENQ_NIVEAU && !e.absent) enqDes = performance.now() + 2000; });

// Appelé deux fois par seconde par l'horloge du jeu (js/jeu/renouveau.js).
function enqTic() { if ((ENQ_URL || ENQ_ATTENTE) && !enqEl.open && enqDes <= performance.now() && enqCalme() && enqDue()) enqOuvrir(); }
function enqOuvrir() {
  // retenu dès l'ouverture : fermer la page sans répondre vaut « Plus tard », et la seconde fois est la dernière
  if (!enqEcrire(ENQ_ATTENTE ? 'attente' : enqLire() ? 'fini' : 'tard:' + Math.floor(G.agr.h))) return;
  enqIci = true; enqDit = ENQ_ATTENTE ? 'Le questionnaire arrive bientôt.' : 'C’est noté. Le lien reste dans Domaine, rubrique Hameau.'; enqDe = document.activeElement; enqCle = enqDe && enqDe.dataset ? enqDe.dataset.f || '' : '';
  enqEl.classList.toggle('attente', ENQ_ATTENTE); $('enqBulle').hidden = !ENQ_ATTENTE; $('enqGo').hidden = $('enqNon').hidden = $('enqNote').hidden = ENQ_ATTENTE; $('enqTard').textContent = ENQ_ATTENTE ? 'Compris' : 'Plus tard';
  if (!ENQ_ATTENTE) { $('enqGo').href = ENQ_URL; $('enqSite').textContent = new URL(ENQ_URL).hostname; }
  enqEl.showModal(); enqEl.scrollTop = 0; $('enqN').focus({ preventScroll: true }); // le titre, pas le lien : une touche déjà partie n'ouvre pas un autre site
}
// Fermée, de n'importe quelle façon : le focus revient d'où il venait. Le panneau du domaine a pu être redessiné entre-temps.
enqEl.addEventListener('close', () => {
  const la = x => x && x !== document.body && document.contains(x) && x.getClientRects().length, b = enqCle && [...domUiEl.querySelectorAll('[data-f]')].find(x => x.dataset.f === enqCle);
  const n = la(enqDe) ? enqDe : la(b) ? b : domUiOuvert() ? $('domH') : null; if (n) n.focus({ preventScroll: true });
  enqDe = null; announce(enqDit);
});
$('enqTard').addEventListener('click', () => enqEl.close()); // comme Échap
$('enqNon').addEventListener('click', () => { enqEcrire('non'); enqDit = 'C’est noté : cette question ne reviendra pas.'; enqEl.close(); });
// Lien ouvert, ici ou dans un panneau (clic, touche Entrée ou clic du milieu) : la question ne revient plus.
function enqSuivi(e) {
  if (e.type === 'auxclick' && e.button !== 1 || !e.target.closest || !e.target.closest('[data-enq]')) return;
  enqEcrire('fait'); if (enqEl.open) setTimeout(() => { enqDit = 'Le questionnaire s’ouvre dans un nouvel onglet.'; enqEl.close(); }, 0); // après l'ouverture du lien
}
document.addEventListener('click', enqSuivi); document.addEventListener('auxclick', enqSuivi);

// Le lien discret, au pied de Domaine › Hameau et du panneau Compte ; '' sans adresse ou avant le village.
const enqLien = () => ENQ_ATTENTE && enqVillage() ? '<p class="note enqlien"><b>Donner ton avis : patientez.</b> <span>Le questionnaire arrive bientôt.</span></p>' : ENQ_URL && (enqVillage() || enqLire()) ? `<p class="note enqlien"><a href="${esc(ENQ_URL)}" target="_blank" rel="noopener noreferrer" data-enq data-f="avis">Donner mon avis sur le jeu</a> <span>Questionnaire facultatif, sur un autre site (nouvel onglet).</span></p>` : '';
