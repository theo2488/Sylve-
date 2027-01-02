// Sylve, le jeu : etat.
// État de la partie : catalogue, réglages, prix, diversité et production.
'use strict';

const D = window.SYLVE, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// l'espace des milliers : insécable et de largeur normale (la fine, U+202F, manque à la police et disparaissait à l'écran)
const fr = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }).replace(/\u202f/g, '\u00a0');
const num = n => n < 10 && n % 1 ? fr(n, 1) : big(n);
// Md : milliard ; Bn : billion (mille milliards) ; Brd : billiard (un million de milliards) ; Tn : trillion. Échelle longue, celle du français.
const big = n => n >= 1e18 ? fr(n / 1e18, 2) + ' Tn' : n >= 1e15 ? fr(n / 1e15, 2) + ' Brd' : n >= 1e12 ? fr(n / 1e12, 2) + ' Bn' : n >= 1e9 ? fr(n / 1e9, 2) + ' Md' : n >= 1e6 ? fr(n / 1e6, 2) + ' M' : n >= 1e4 ? fr(n / 1e3, 1) + ' k' : fr(Math.floor(n));
const petitEcran = () => innerWidth <= 700 || innerHeight <= 480; // téléphone, droit ou couché : les panneaux prennent la place de la parcelle
const RMq = matchMedia('(prefers-reduced-motion: reduce)');
// Jetons de mouvement, en millisecondes : les mêmes durées que --t-1 à --t-5 dans css/interface.css (pas : la cadence de l'horloge du jeu).
const MOUV = { t1: 120, t2: 200, t3: 320, t4: 500, t5: 900, pas: 250 };
const COURBE = { out: 'cubic-bezier(.2,.8,.2,1)', rebond: 'cubic-bezier(.2,1.4,.4,1)' };
// Délai à attendre côté JS pour une transition CSS : en mouvement réduit, tout se ramène au fondu court.
const mouv = k => RMq.matches ? Math.min(MOUV[k], MOUV.t1) : MOUV[k];
// Petite animation ponctuelle (Web Animations API), sur transform, scale, translate ou opacity. Rien en mouvement réduit.
const animer = (el, images, duree, courbe) => el && el.animate && !RMq.matches ? el.animate(images, { duration: duree, easing: courbe || COURBE.out }) : null;
const SV = { S: '#8fd05a', A: '#f5a94a', R: '#5cb6e2', C: '#bf9bec' };
const SN = { S: 'Soutien', A: 'Approvisionnement', R: 'Régulation', C: 'Culturel' };
const BCOL = { friche: '#d2bf74', prairie: '#9ddb5c', mare: '#46b6e2', bocage: '#e8eac8', foret: '#4f9f45', ripisylve: '#7fc7c0', montagne: '#b9b3a6', tourbiere: '#c46d5c', marais: '#5f9fb0' };
const byId = {};
D.biomes.forEach(b => byId[b.id] = { ...b, kind: 'biome' });
D.plantes.forEach(p => byId[p.id] = { ...p, kind: 'plante' });
D.animaux.forEach(a => byId[a.id] = { ...a, kind: 'animal' });
// un milieu, une espèce ou, quand le foncier est ouvert, une parcelle (les règles peuvent la désigner comme un milieu : cause d'une charge, maillon faible, jeton refusé)
const bName = id => byId[id] ? byId[id].nom : id === 'parcelles' ? 'Tes parcelles' : D.foncier && D.foncier.parcelles[id] ? D.foncier.parcelles[id].nom : id;
// Accords des noms de milieux dans les phrases du jeu : féminin (f), masculin (m), masculin pluriel (mp, « Bocage et haies »).
const MILIEU_GENRE = { friche: 'f', prairie: 'f', mare: 'f', bocage: 'mp', foret: 'f', ripisylve: 'f', tourbiere: 'f', marais: 'm', montagne: 'f' };
const milieuPluriel = b => MILIEU_GENRE[b] === 'mp';
// accorde(b, 'restauré') : « restaurée » pour la ripisylve, « restaurés » pour le bocage et ses haies
const accorde = (b, mot) => mot + (MILIEU_GENRE[b] === 'f' ? 'e' : '') + (milieuPluriel(b) ? 's' : '');
// verbe(b, 'a', 'ont') : la forme du verbe selon le nombre du nom du milieu
const verbe = (b, singulier, pluriel) => milieuPluriel(b) ? pluriel : singulier;

// ---------- économie (voir js/economy.js) ----------
const { TIER, PROJ, yieldS, level, nextMile, MILES, AF, CAP, HUMUS_BONUS, RENEW_AT, humusFor, cover, DOM, SEASONS, SEASON_T, seasonAt, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY, AGR, agrEquilibre, agrNote, agrAn, agrProvisoire, agrMemoire, agrHorloge, agrBorne, agrSousPas, agrAbsence, agrTic, agrAnnee, agrAccueil, agrPays } = window.SYLVE_ECO;
const has = id => G.nodes.includes(id);
// prix et pénalité, une fois appliqués les savoirs acquis
const costOf = (o, k) => Math.ceil(window.SYLVE_ECO.costOf(o, k) * (has('pepiniere') ? SKILL.pepiniere : 1) * idee('prix'));
// effet des idées appliquées à la parcelle (multiplicateur : 1 sans idée), et ensemble des effets de chaque arbre (null sans idée)
const ideesParcelle = () => window.SYLVE_ECO.ideesEffets(G.mythes.idees, 'gevaudan'), ideesHameau = () => window.SYLVE_ECO.ideesEffets(G.mythes.idees, 'oiseaufeu');
const idee = k => { const e = ideesParcelle(); return e && e[k] || 1; };
const penalty = q => window.SYLVE_ECO.penalty(q - (has('seuils') ? SKILL.seuils : 0));
// force d'un palier et rendement des pieds présents au départ, que deux savoirs améliorent
const msNow = () => has('resilience') ? SKILL.palier : window.SYLVE_ECO.MS;
const effCount = (owned, b) => window.SYLVE_ECO.effCount(owned, b, has('seuils') ? SKILL.sauvages : 0, msNow());
// sève totale à atteindre pour lancer un chantier
const projSeuil = b => Math.round(PROJ[b].reveal * (has('succession') ? SKILL.chantiers : 1));
// La saison du jeu. Tant que le hameau n'est pas accueilli (G.agr.accueil à 0), c'est celle du cycle, qui repart du printemps à chaque Renouveau.
// Après l'accueil, c'est celle de l'horloge du domaine (G.agr.h), qui traverse les Renouveaux et continue pendant le sommeil du domaine.
const saison = () => G.agr.accueil ? agrHorloge(G.agr.h).saison : seasonAt(G.time);
const WOODY = new Set(window.SYLVE_ECO.WOODY);
const UNLOCK = {}; for (const b in PROJ) UNLOCK[b] = PROJ[b].reveal;
const ORDER = D.biomes.map(b => b.id);
const costN = (o, n) => { let c = 0; for (let i = 0; i < n; i++) c += costOf(o, (G.bought[o.id] || 0) + i); return c; };

// Bilan écologique (voir js/economy.js et docs/conception.md) : ce que le jeu enregistre, sans rien afficher.
// m : par milieu ouvert, les compteurs du cycle (ouv, eq, pest en secondes de jeu actif ; basc, nombre de Basculements).
// mem : par milieu, la mémoire qui traverse les Renouveaux. t : secondes de jeu actif enregistrées en tout (jamais remis à zéro) ;
// cyc : durée du cycle en cours ; dur : durée du cycle clos ; pays : note du pays au dernier Renouveau (null avant le premier bilan).
// Horloge du domaine : accueil (0 tant que le hameau n'est pas accueilli, 1 ensuite), h (temps du domaine en secondes, à l'arrêt avant l'accueil,
// jamais remis à zéro ensuite), h0 (valeur de h à l'accueil : au-dessus de 0, la première année agricole a commencé en cours de route).
// Domaine : dom, null avant l'accueil, puis l'état décrit devant domNeuf() (js/economy.js). Il traverse les Renouveaux tel quel. La façade qui le lit
// et qui agit dessus est js/jeu/domaine.js.
// acc : null, ou la grande accélération imposée par le Kraken (ACC, js/economy.js ; js/jeu/acceleration.js). Au premier niveau de agr : un code plus ancien la garde dans son bagage.
// plus : null, ou le « bagage » d'une sauvegarde écrite par une version plus récente du jeu, { v, haut, agr } : les champs que ce code
// ne connaît pas, gardés tels quels et réécrits à chaque enregistrement (voir migrate(), js/jeu/sauvegarde.js).
const AGR_ESP = {}; D.biomes.forEach(b => { AGR_ESP[b.id] = D.plantes.filter(p => p.biome === b.id).map(p => p.id); });
const agrVide = () => ({ ouv: 0, eq: 0, pest: 0, basc: 0 });
const agrNeuf = () => ({ v: 1, t: 0, cyc: 0, dur: 0, m: { friche: agrVide() }, mem: {}, pays: null, accueil: 0, h: 0, h0: 0, dom: null, acc: null });
// Animaux mythiques (js/jeu/mythes.js) et idées (js/jeu/arbres-idees.js). vus : nombre de rencontres par mythique ; att : celui qui attend d'être vu
// (il attend aussi longtemps qu'il faut) ; idees : { idée étudiée: { on (appliquée : 1), t (temps de jeu enregistré, G.agr.t, du dernier changement) } }. Tout traverse le Renouveau.
// piste : le mythique que l'on cherche, ou null ; q : nombre de recherches payées par mythique.
const mythesNeuf = () => ({ vus: {}, att: null, piste: null, q: {}, idees: {} });
// total : sève récoltée pendant ce cycle ; life : pendant les cycles précédents (le classement additionne les deux).
const fresh = () => ({ seve: 0, rec: 0, emerv: 0, total: 0, bought: {}, unl: ['friche'], proj: null, seen: [], time: 0, enc: null,
  life: 0, humus: 0, humusAll: 0, terreau: 0, gifts: {}, obj: { s: 0, done: [], obs: 0, sorties: 0 }, nodes: [], runs: 0, pest: null, pestT: 0, rainT: 0, read: [], uid: null, fast: false,
  mode: 'equilibre', tipT: 0, tipA: 0, deg: {}, agr: agrNeuf(), mythes: mythesNeuf(), plus: null });
const mode = () => MODES[G.mode] || MODES.equilibre;
let G = fresh();
const newEnc = () => ({ next: window.SYLVE_ECO.RENC.premiere, pending: null, pity: 0, seen: {}, buffs: [], outings: 0, coll: 0 });
G.enc = newEnc();
let counts = {}, unlocked = new Set(['friche']), speed = 1, qty = 1;
const isOpen = b => unlocked.has(b);
const objs = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome));

// ---------- production (une seule écriture : production() et prodSante() dans js/economy.js) ----------
// Ici, seulement la description de la partie en cours sous la forme neutre que ces fonctions attendent.
const PROD_CAT = window.SYLVE_ECO.prodCatalogue(D.plantes, D.animaux);
const prodEtat = () => ({ milieux: [...unlocked], presents: counts, achetes: G.bought, savoirs: G.nodes, ravageur: G.pest ? G.pest.id : null, degrades: G.deg, effets: buffMap(),
  saison: saison().id, humus: G.humusAll, terreau: G.terreau, collection: G.enc.coll, animauxVus: Object.keys(G.enc.seen).length, mythes: window.SYLVE_ECO.mytheBonus(G.mythes.vus) });
// la diversité, avec en plus ce que l'interface en montre : le stade et la jauge
function prodStade(h) {
  const max = h.max, stage = max > DOM[2] ? ['Diversité dégradée', '#ff7a5c'] : max > DOM[1] ? ['Diversité sous stress', '#f5a94a'] : max > DOM[0] ? ['Diversité à surveiller', '#f2d34a'] : ['Diversité bonne', '#8fd05a'];
  return { eff: h.eff, max, maxId: h.maxId, share: h.share, stage, pct: Math.round(Math.min(1, h.eff / 24) * 100), mult: h.mult };
}
function health() { return prodStade(window.SYLVE_ECO.prodSante(PROD_CAT, { milieux: [...unlocked], presents: counts, savoirs: G.nodes })); }
// Le contexte que les règles du domaine attendent (js/economy.js) : milieux ouverts, mode, et ce que le joueur peut dépenser.
const domCtx = absent => ({ ouverts: [...unlocked], mode: G.mode, absent: !!absent, humus: G.humus, recoltes: G.rec, seve: G.seve, idees: ideesHameau(), acc: G.agr.acc });
// Facteurs par milieu de la phase agraire, en troisième argument de production(). null tant que le hameau n'est pas accueilli ou quand le domaine dort :
// le calcul est alors celui d'avant, au bit près. Le contexte est complet : les idées et la grande accélération changent les bras qui restent aux parcelles, donc leur bonus.
const domFacteurs = () => G.agr.dom ? window.SYLVE_ECO.domFacteurs(G.agr, domCtx()) : null;
// Les mêmes, multipliés par les idées appliquées (sans idée : l'objet du domaine tel quel, donc le même calcul).
function prodFacteursJeu() {
  const base = domFacteurs(), P = ideesParcelle(), H = base ? ideesHameau() : null; if (!P && !H) return base; // domaine en sommeil : les idées du hameau aussi
  return window.SYLVE_ECO.ideesFacteurs(base, P, H, [...unlocked], health(), id => byId[id].biome);
}
function rates() {
  const p = window.SYLVE_ECO.production(PROD_CAT, prodEtat(), prodFacteursJeu());
  return { S: p.S, A: p.A, C: p.C, R: p.R, h: prodStade(p.h), perm: p.perm };
}

// Le détail par espèce de la production en cours (option « detail » de production()) : ce que lisent la fiche d'une espèce et le
// « Meilleur choix » de la pépinière. Plus lent que rates() : à ne pas appeler à chaque pas de l'horloge.
function prodDetail() { return window.SYLVE_ECO.production(PROD_CAT, prodEtat(), prodFacteursJeu(), { detail: true }).parEspece; }

function radar(o, size) {
  const c = size / 2, r = c - (size > 100 ? 24 : 8), k = ['S', 'A', 'R', 'C'], ang = [-90, 0, 90, 180].map(a => a * Math.PI / 180);
  const pt = (i, v) => [c + Math.cos(ang[i]) * r * v / 5, c + Math.sin(ang[i]) * r * v / 5];
  const poly = k.map((q, i) => pt(i, Math.max(.4, o[q] || 0)).join(',')).join(' ');
  const grid = [5, 2.5].map(v => k.map((q, i) => pt(i, v).join(',')).join(' '));
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Profil : Soutien ${o.S}, Approvisionnement ${o.A}, Régulation ${o.R}, Culturel ${o.C} sur 5">
    ${grid.map(g => `<polygon points="${g}" fill="none" stroke="rgba(246,236,214,.22)" stroke-width="1.5"/>`).join('')}
    ${k.map((q, i) => { const p = pt(i, 5); return `<line x1="${c}" y1="${c}" x2="${p[0]}" y2="${p[1]}" stroke="rgba(246,236,214,.18)"/>`; }).join('')}
    <polygon points="${poly}" fill="rgba(242,179,61,.35)" stroke="#f2b33d" stroke-width="2.5" stroke-linejoin="round"/>
    ${k.map((q, i) => { const p = pt(i, Math.max(.4, o[q])); return `<circle cx="${p[0]}" cy="${p[1]}" r="${size > 100 ? 4.5 : 3}" fill="${SV[q]}"/>`; }).join('')}
    ${size > 100 ? k.map((q, i) => { const p = pt(i, 6.1); return `<text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="${SV[q]}">${q}</text>`; }).join('') : ''}
  </svg>`;
}
