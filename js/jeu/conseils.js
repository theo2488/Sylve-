// Sylve, le jeu : conseils.
// Une courte bulle la première fois qu'un système apparaît : une seule à la fois, espacée, jamais par-dessus une scène, une fenêtre ou un message, et jamais deux fois.
// Textes : SYLVE.guide.conseils (js/data-guide.js). Le joueur les coupe d'un bouton ; la page « Guide » les rallume.
'use strict';

const CONSEIL_KEY = 'sylve-conseils';
// En millisecondes. ecart : entre deux conseils (ecartVet : chez un joueur avancé) ; arrivee : rien avant, à l'ouverture de la page ;
// repos : depuis le dernier geste ; lu : affiché moins longtemps, un conseil interrompu reviendra.
const CONSEIL_T = { ecart: 45000, ecartVet: 180000, arrivee: 15000, repos: 1500, lu: 4000 };
// { off : conseils coupés, vus : identifiants déjà montrés ou connus }. Sur l'appareil, hors de la sauvegarde. Sans stockage, retenu le temps de la page.
const conseil = (() => { let x = null; try { x = JSON.parse(localStorage.getItem(CONSEIL_KEY)); } catch (e) { /* rien, ou illisible */ } return { off: !!(x && x.off), vus: new Set(x && Array.isArray(x.vus) ? x.vus.filter(id => typeof id === 'string') : []) }; })();
let conseilId = null, conseilDes = performance.now() + CONSEIL_T.arrivee, conseilNe = 0, conseilAbsent = false, conseilVet = false;
function conseilSauve() { try { localStorage.setItem(CONSEIL_KEY, JSON.stringify({ off: conseil.off ? 1 : 0, vus: [...conseil.vus] })); } catch (e) { /* rien */ } }

// Les déclencheurs, du plus pressant au moins pressant. si : la chose est là ; vise : l'élément montré ; vue : la vue où il se trouve (la parcelle par défaut) ;
// connu : au chargement, le joueur sait déjà faire (la chose faite, pas seulement possible). avance : partie longue, les bases sont acquises.
const CONSEIL_AVANCE = () => G.runs > 0 || G.total > 2e6, conseilVus = () => Object.keys(G.enc.seen).length, conseilDom = () => G.agr.accueil && G.agr.dom && G.agr.dom.dort < 2 ? G.agr.dom : null;
const conseilEnc = m => () => $('encBtn').dataset.mode === m && $('encBtn'), conseilBascule = () => Object.keys(G.deg).some(b => G.deg[b].left == null);
const CONSEILS = [
  { id: 'mythique', si: () => !!G.mythes.att, vise: conseilEnc('mythe'), connu: () => MYTHE_IDS.some(mytheVu) },
  { id: 'basculement', si: conseilBascule, vise: () => $('tipBtn'), connu: () => conseilBascule() || Object.values(G.agr.m).some(m => m.basc > 0) },
  { id: 'ravageur', si: () => !!G.pest, vise: () => $('pestBtn'), connu: () => CONSEIL_AVANCE() || Object.values(G.agr.m).some(m => m.pest > 0) },
  { id: 'bascule', si: () => G.tipA > 0 && !conseilBascule(), vise: () => $('tipBtn'), connu: () => conseil.vus.has('basculement') },
  { id: 'situation', si: () => !!conseilDom() && Object.keys(G.agr.dom.si).length > 0, vise: () => $('domAlBtn'), connu: () => !!conseilDom() && Object.keys(G.agr.dom.si).length > 0 },
  { id: 'montagne', si: () => projState('montagne') === 'ready', vise: () => [$('goBtn'), $('ready')].find(guideVisible), connu: () => isOpen('montagne') || !!G.agr.mem.montagne },
  { id: 'renouveau', si: () => !G.runs && canRenew(), vise: () => $('t-arbre'), connu: () => G.runs > 0 },
  { id: 'humus', si: () => G.humus >= 1 && !!treePremier(), vise: () => $('t-arbre'), connu: () => G.nodes.length > 0 },
  { id: 'hameau', si: () => domPeutAccueillir().ok, vise: () => $('domBtn'), connu: () => !!G.agr.accueil },
  { id: 'vivres', si: () => !!conseilDom(), vise: () => $('domBtn'), connu: () => !!G.agr.dom && G.agr.dom.bil.length > 0 },
  { id: 'rencontre', si: () => !!G.enc.pending, vise: conseilEnc('obs'), connu: () => conseilVus() > 0 },
  { id: 'concentration', si: () => !G.pest && health().max > DOM[0] + (has('seuils') ? SKILL.seuils : 0), vise: () => $('hp'), connu: CONSEIL_AVANCE },
  { id: 'paliers', si: () => { const L = Object.values(G.bought); return L.some(n => n > 1) && !L.some(n => n >= MILES[0]); }, vise: () => $('shopBtn'), connu: () => Object.values(G.bought).some(n => n >= MILES[0]) || CONSEIL_AVANCE() },
  { id: 'absence', si: () => conseilAbsent, vise: () => $('vS').closest('.chip'), connu: CONSEIL_AVANCE },
  { id: 'saison', si: () => G.time >= SEASON_T, vise: () => $('saison'), connu: () => G.time >= 2 * SEASON_T || CONSEIL_AVANCE() },
  { id: 'milieux', si: () => unlocked.size > 2, vise: () => $('bioBtn'), connu: () => unlocked.size > 3 || CONSEIL_AVANCE() },
  { id: 'herbier', si: () => conseilVus() > 0, vise: () => $('t-herbier'), connu: () => conseilVus() > 2 || CONSEIL_AVANCE() },
  { id: 'sortie', si: () => $('encBtn').dataset.mode === 'out' && !G.enc.pending, vise: conseilEnc('out'), connu: () => G.enc.outings > 0 || CONSEIL_AVANCE() },
  { id: 'idees', si: () => Object.keys(IDEES_ECO.arbres).some(ideesOuvert), vise: () => $('t-arbre'), connu: () => Object.keys(IDEES_ECO.arbres).some(ideesOuvert) },
  { id: 'objectifs', si: () => ORDER.every(isOpen), vise: () => $('next'), connu: () => G.obj.s > 0 || G.runs > 0 },
  { id: 'jeton', si: () => !!conseilDom() && G.agr.dom.niv >= DOMX.jeton.niveau, vise: () => $('domBtn'), connu: () => !!G.agr.dom && G.agr.dom.niv >= DOMX.jeton.niveau },
  { id: 'foncier', si: () => !!conseilDom() && foncVisible(), vise: () => $('domBtn'), connu: () => { const f = foncF(); return !!f && Object.keys(f.p).length + Object.keys(f.o).length > 0; } },
  { id: 'bilan', si: () => !!conseilDom() && G.agr.dom.bil.length > 0, vise: () => $('domBtn'), connu: () => !!G.agr.dom && G.agr.dom.bil.length > 0 },
  { id: 'terreau', si: () => terreauOk() && !treePremier(), vise: () => $('t-arbre'), connu: () => G.terreau > 0 },
  { id: 'classement', si: () => palierDe(score(G)) > 3, vise: () => $('t-arbre'), connu: CONSEIL_AVANCE },
  { id: 'compte', si: () => cloudOn && !Cloud.user() && G.agr.t > 1800, vise: () => $('acctBtn'), connu: () => !!G.uid || CONSEIL_AVANCE() },
  { id: 'mythiques', vue: 'herbier', si: () => herbPage === 'mythes', vise: () => [...$('mythesListe').querySelectorAll('[data-piste]')].find(guideVisible) || $('herbPages').querySelector('[data-hp=mythes]'), connu: () => !!G.mythes.piste || Object.keys(G.mythes.q).length > 0 || MYTHE_IDS.some(mytheVu) }
];

// À chaque chargement (js/jeu/demarrage.js) : ce que la partie montre déjà comme acquis est marqué vu, sans un mot. Une partie avancée, reprise sur un
// nouvel appareil ou d'avant les conseils, ne reçoit donc que ce qui est nouveau pour elle.
function conseilConnus() {
  for (const c of CONSEILS) { let k = false; try { k = c.connu(); } catch (e) { console.warn(e); } if (k) conseil.vus.add(c.id); }
  conseilVet = CONSEIL_AVANCE(); conseilSauve();
}
// La place est libre pour ce conseil : sa vue est affichée, aucune scène, aucune fenêtre, aucun message, aucun panneau devant.
const conseilPlace = c => view === (c.vue || 'parcelle') && !guideScene() && !guideGene() && !$('toast').classList.contains('on') && !toastFile.length && $('tuto').hidden && !mytheJoue && $('domFait').hidden
  && ![fiche, $('domaine')].some(x => x.classList.contains('on')) && !(innerWidth <= 900 && shop.classList.contains('on'));
// Et le moment est calme : guide de départ fini, joueur présent, pas en plein geste, pas d'invitation à donner son avis en attente.
const conseilCalme = t => !conseil.off && !document.hidden && tutoStep >= TUTO.length && t >= conseilDes && t - enqGeste >= CONSEIL_T.repos && !((ENQ_URL || ENQ_ATTENTE) && enqDue()) && !renewArm;
// Appelé deux fois par seconde par l'horloge du jeu (js/jeu/renouveau.js).
function conseilTic() {
  if (conseilId) {
    const c = CONSEILS.find(x => x.id === conseilId), v = c.vise();
    if (!conseilPlace(c) || !guideVisible(v)) { conseilCacher(); return; }
    if (performance.now() - conseilNe > CONSEIL_T.lu && !conseil.vus.has(conseilId)) { conseil.vus.add(conseilId); conseilSauve(); }
    bullePose($('conseil'), v); return;
  }
  if (!conseilCalme(performance.now()) || !$('conseil').hidden) return;
  const c = CONSEILS.find(x => !conseil.vus.has(x.id) && conseilPlace(x) && x.si() && guideVisible(x.vise())); if (!c) return;
  const t = guideTexte(GUIDE.conseils[c.id].t); $('conseilT').textContent = t; conseilId = c.id; conseilNe = performance.now();
  montrer($('conseil'), true); bullePose($('conseil'), c.vise()); announce('Conseil : ' + t);
}
// La bulle s'en va. Fermée par le joueur, ou restée assez longtemps pour être lue, elle ne reviendra pas.
function conseilCacher(lu) {
  if (!conseilId) return; const t = performance.now(), fini = lu || t - conseilNe > CONSEIL_T.lu;
  if (fini) { conseil.vus.add(conseilId); conseilSauve(); }
  conseilId = null; conseilDes = t + (!fini ? CONSEIL_T.arrivee / 3 : conseilVet ? CONSEIL_T.ecartVet : CONSEIL_T.ecart); montrer($('conseil'), false);
}
function conseilFermer() { const c = CONSEILS.find(x => x.id === conseilId), v = c && c.vise(), la = $('conseil').contains(document.activeElement); conseilCacher(true); if (la && guideVisible(v)) v.focus({ preventScroll: true }); }
function conseilRegler(oui) { conseil.off = !oui; conseilSauve(); conseilDes = Math.max(conseilDes, performance.now() + CONSEIL_T.repos); if (!oui) conseilCacher(true); }
$('conseilOk').addEventListener('click', conseilFermer);
$('conseilPlus').addEventListener('click', () => { const p = conseilId && GUIDE.conseils[conseilId].page; conseilCacher(true); if (p) aideOuvrir(p); });
$('conseilNon').addEventListener('click', () => { conseilRegler(false); announce('Conseils coupés. Tu peux les remettre dans le guide.'); });
// Le joueur agit sur ce que la bulle montre : elle a fait son travail.
document.addEventListener('click', e => { if (!conseilId) return; const v = CONSEILS.find(x => x.id === conseilId).vise(); if (v && v.contains(e.target)) conseilCacher(true); }, true);
addEventListener('resize', () => { if (conseilId) conseilTic(); });
