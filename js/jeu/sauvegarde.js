// Sylve, le jeu : sauvegarde.
// Sauvegarde sur l'appareil : lecture, contrôle, migration.
'use strict';

// ---------- sauvegarde locale ----------
const SAVE_KEY = 'sylve-save-v1';
// 6 : la même, quand DOMAINE.version vaut 2 (js/economy.js). agr.dom reste alors un domaine que la version 5 sait lire, et agr.suite porte le reste (domSepare).
// 7 : la même encore, quand le foncier est ouvert (FONCIER.ouvert) : agr.parc porte les ouvrages, les parcelles et les actions (foncierSerre). Un code plus ancien garde ces deux champs dans son bagage.
const SAVE_V = window.SYLVE_ECO.foncierOuvert() ? 7 : window.SYLVE_ECO.DOMAINE.version > 1 ? 6 : 5; // 5 (30 déc. 2026) : animaux mythiques et arbres d'idées (mythes, au premier niveau : un code en version 4 le garde dans son bagage), et grande accélération (agr.acc, gardée de même). 4 (29 déc. 2026) : le hameau peut être accueilli, agr.dom porte le domaine. Une partie en version 3 se lit telle quelle (agr.dom absent : null).
// Toute partie écrite passe par ici : enregistrement courant, Renouveau, reprise de la partie du compte. En version 1 du domaine, rien ne change.
const saveForme = n => SAVE_V > 5 ? Object.assign({}, n, { v: SAVE_V, agr: saveAgr(n.agr) }) : n;
const snapshot = () => saveForme(Object.assign({}, G, { v: SAVE_V, t: Date.now() }));
const saveAgr = a => { const x = window.SYLVE_ECO.domSepare(a.dom), r = Object.assign({}, a, { dom: x.dom }); if (x.suite) r.suite = x.suite; else delete r.suite; if (x.foncier) r.parc = Object.assign(x.foncier, { k: a.dom.niv }); else delete r.parc; return r; }; // k : le niveau du village, pour voir au retour si un code plus ancien l'a changé
// ---------- sauvegarde d'une version plus récente (retour à un ancien code, onglet resté ouvert pendant une mise à jour) ----------
// Une sauvegarde dont le numéro « v » dépasse SAVE_V a été écrite par un code plus récent que celui-ci. Elle est CHARGÉE, jamais mise de côté
// ni détruite : ce que ce code connaît est lu comme d'habitude, et ce qu'il ne connaît pas est gardé tel quel dans le « bagage » G.plus :
//   { v : le numéro de version d'origine, haut : les champs inconnus du premier niveau, agr : les champs inconnus de agr }.
// Le bagage est réécrit à chaque enregistrement (champ « plus » de la sauvegarde) et traverse le Renouveau. Un code qui connaît la version
// du bagage (plus.v <= SAVE_V) remet d'abord ces champs à leur place (saveDeballe), puis lit la sauvegarde normalement.
// Limites, voulues : seuls le premier niveau et agr sont gardés (un champ inconnu ailleurs est perdu) ; un bagage de plus de SAVE_PLUS_MAX
// caractères est abandonné (le serveur refuse une sauvegarde de plus de 50 000 octets). Règle complète : docs/conception.md, « Sauvegarde d'une version plus récente ».
const SAVE_PLUS_MAX = 4000;
const saveObjet = x => !!x && typeof x === 'object' && !Array.isArray(x);
// Le bagage d'une sauvegarde brute s, ou null. Il réunit celui qu'elle porte déjà (s.plus) et, si elle vient d'une version plus récente, ses champs inconnus.
function savePlus(s) {
  if (SAVE_V < 6 && +s.v === 6 && saveObjet(s.agr) && !s.agr.suite) s = Object.assign({}, s, { agr: saveAgr(s.agr) }); // écrite d'un bloc par un Renouveau de la version 6
  const connus = fresh(), agrConnus = Object.assign(agrNeuf(), SAVE_V > 5 ? { suite: null } : {}, SAVE_V > 6 ? { parc: null } : {}), v = Number.isFinite(+s.v) ? +s.v : 0, p = saveObjet(s.plus) && Number.isFinite(+s.plus.v) && +s.plus.v > SAVE_V ? s.plus : null;
  if (!p && !(v > SAVE_V)) return null;
  const r = { v: Math.max(v, p ? +p.v : 0), haut: {}, agr: {} };
  if (p) { if (saveObjet(p.haut)) Object.assign(r.haut, p.haut); if (saveObjet(p.agr)) Object.assign(r.agr, p.agr); }
  if (v > SAVE_V) {
    for (const k in s) if (!(k in connus) && k !== 'v' && k !== 't') r.haut[k] = s[k];
    if (saveObjet(s.agr)) for (const k in s.agr) if (!(k in agrConnus)) r.agr[k] = s.agr[k];
  }
  for (const k in r.haut) if (k in connus || k === 'v' || k === 't') delete r.haut[k];
  for (const k in r.agr) if (k in agrConnus) delete r.agr[k];
  let taille = Infinity; try { taille = JSON.stringify(r).length; } catch (e) { /* bagage non enregistrable */ }
  return taille <= SAVE_PLUS_MAX ? JSON.parse(JSON.stringify(r)) : null;
}
// Si ce code connaît la version du bagage, ses champs retrouvent leur place (sans jamais remplacer un champ présent) et le bagage disparaît.
function saveDeballe(s) {
  const p = s.plus; if (!saveObjet(p) || !Number.isFinite(+p.v)) return s;
  if (+p.v > SAVE_V) { // bagage d'une version plus récente encore : la seconde part du domaine, que ce code connaît, reprend tout de même sa place
    return SAVE_V > 5 && saveObjet(p.agr) && saveObjet(p.agr.suite) && saveObjet(s.agr) && !s.agr.suite ? Object.assign({}, s, { agr: Object.assign({}, s.agr, { suite: p.agr.suite }) }) : s;
  }
  const r = Object.assign({}, saveObjet(p.haut) ? p.haut : {}, s); delete r.plus;
  if (saveObjet(p.agr)) r.agr = Object.assign({}, p.agr, saveObjet(s.agr) ? s.agr : {});
  return r;
}
// Remet une sauvegarde dans la forme attendue ; écarte tout ce qui est invalide au lieu de planter.
function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  s = saveDeballe(s);
  const n = fresh(), fin = (x, d) => Number.isFinite(+x) && +x >= 0 ? +x : d;
  for (const k of ['seve', 'rec', 'emerv', 'total', 'time', 'life', 'humus', 'humusAll', 'terreau', 'runs', 'pestT', 'rainT']) n[k] = fin(s[k], 0);
  for (const id in s.bought || {}) if (byId[id] && byId[id].kind === 'plante') n.bought[id] = Math.min(CAP, Math.floor(fin(s.bought[id], 0)));
  n.terreau = Math.min(200, Math.floor(n.terreau)); n.runs = Math.floor(n.runs);
  if (s.obj && typeof s.obj === 'object') n.obj = { s: Math.min(30, Math.floor(fin(s.obj.s, 0))), done: (Array.isArray(s.obj.done) ? s.obj.done : []).filter(k => GOALS[k]), obs: fin(s.obj.obs, 0), sorties: fin(s.obj.sorties, 0) };
  for (const id in s.gifts || {}) if (byId[id] && byId[id].kind === 'plante') n.gifts[id] = Math.min(60, Math.floor(fin(s.gifts[id], 0)));
  n.unl = ['friche'].concat((Array.isArray(s.unl) ? s.unl : []).filter(b => ORDER.includes(b) && b !== 'friche'));
  n.seen = (Array.isArray(s.seen) ? s.seen : []).filter(b => ORDER.includes(b));
  n.nodes = (Array.isArray(s.nodes) ? s.nodes : []).filter(id => NODE[id]);
  n.read = (Array.isArray(s.read) ? s.read : []).filter(id => byId[id]);
  if (s.proj && ORDER.includes(s.proj.b) && !n.unl.includes(s.proj.b)) n.proj = { b: s.proj.b, p: Math.min(1, fin(s.proj.p, 0)) };
  if (s.pest && byId[s.pest.id]) n.pest = { id: s.pest.id, left: fin(s.pest.left, 0), dead: fin(s.pest.dead, 0) };
  // Rencontres : chaque champ est contrôlé un par un (une valeur abîmée ne doit ni bloquer le démarrage ni fausser la sève).
  const e = s.enc && typeof s.enc === 'object' ? s.enc : {};
  n.enc = newEnc();
  n.enc.next = fin(e.next, n.enc.next); n.enc.pity = Math.floor(fin(e.pity, 0)); n.enc.outings = Math.floor(fin(e.outings, 0)); n.enc.coll = fin(e.coll, 0);
  if (e.seen && typeof e.seen === 'object' && !Array.isArray(e.seen)) for (const id in e.seen) { const k = Math.floor(fin(e.seen[id], 0)); if (byId[id] && byId[id].kind === 'animal' && k > 0) n.enc.seen[id] = k; }
  // effets temporaires : on ne garde que ceux qui courent encore (les périmés faisaient grossir la sauvegarde sans fin)
  n.enc.buffs = (Array.isArray(e.buffs) ? e.buffs : []).filter(x => x && Array.isArray(x.b) && Number.isFinite(x.m) && x.m > 0 && Number.isFinite(x.until) && x.until > n.time).map(x => Object.assign({ b: x.b.filter(b => ORDER.includes(b)), m: x.m, until: x.until }, x.my === 1 ? { my: 1 } : {})).slice(-40);
  const q = e.pending;
  if (q && typeof q === 'object' && byId[q.id] && byId[q.id].kind === 'animal' && Number.isInteger(q.r) && q.r >= 0 && q.r < RAR.length) n.enc.pending = { id: q.id, r: q.r };
  n.uid = typeof s.uid === 'string' ? s.uid : null; n.fast = !!s.fast;
  n.mode = MODES[s.mode] ? s.mode : 'equilibre';
  n.tipT = Math.min(TIP.time, fin(s.tipT, 0)); n.tipA = Math.min(3, Math.floor(fin(s.tipA, 0)));
  for (const b in s.deg || {}) if (ORDER.includes(b)) n.deg[b] = { left: s.deg[b] && Number.isFinite(s.deg[b].left) && s.deg[b].left >= 0 ? s.deg[b].left : null };
  n.agr = agrMigre(s.agr, n, fin(s.t, 0));
  n.mythes = mythesMigre(s.mythes);
  n.plus = savePlus(s);
  n.t = fin(s.t, 0);
  return n;
}
// Mythiques et idées : absents d'une sauvegarde plus ancienne, ils valent « rien vu, rien étudié ».
function mythesMigre(x) {
  const r = mythesNeuf(), E = window.SYLVE_ECO; if (!saveObjet(x)) return r; const fin = v => Number.isFinite(+v) && +v >= 0 ? +v : 0;
  for (const id of E.MYTHE_IDS) if (saveObjet(x.vus) && fin(x.vus[id]) >= 1) r.vus[id] = Math.floor(fin(x.vus[id]));
  if (E.MYTHE_IDS.includes(x.att)) r.att = x.att; if (E.MYTHE_IDS.includes(x.piste)) r.piste = x.piste;
  for (const id of E.MYTHE_IDS) if (saveObjet(x.q) && fin(x.q[id]) >= 1) r.q[id] = Math.floor(fin(x.q[id]));
  if (saveObjet(x.idees)) for (const id in x.idees) { const i = x.idees[id]; if (Object.prototype.hasOwnProperty.call(E.IDEES.idees, id) && saveObjet(i)) r.idees[id] = { on: i.on === 1 ? 1 : 0, t: fin(i.t) }; }
  for (const a in E.IDEES.arbres) E.ideesActives(r.idees, a).slice(E.IDEES.max).forEach(id => { r.idees[id].on = 0; });
  return r;
}
// Bilan écologique : remet les compteurs et la mémoire dans la forme attendue (n : la partie déjà contrôlée).
function agrMigre(a, n, quand) {
  const r = agrNeuf(), fin = (x, d) => Number.isFinite(+x) && +x >= 0 ? +x : d, note = x => Math.min(100, fin(x, 0));
  for (const b of n.unl) r.m[b] = agrVide();
  if (!a || typeof a !== 'object') {
    // Sauvegarde d'avant l'enregistrement : les compteurs partent de zéro. Une partie déjà renouvelée reçoit une mémoire provisoire.
    if (n.runs >= 1) for (const b of ORDER) r.mem[b] = { m: agrProvisoire(agrFaune(b, n.enc.seen)), an: 0, prov: 2, n: null };
    return r;
  }
  r.t = fin(a.t, 0); r.cyc = fin(a.cyc, 0); r.dur = fin(a.dur, 0);
  // Note du pays et horloge du domaine : absentes d'une sauvegarde plus ancienne, elles gardent leur valeur de départ (pas de note, hameau non accueilli, horloge à l'arrêt).
  r.pays = a.pays == null || !Number.isFinite(+a.pays) || +a.pays < 0 ? null : note(a.pays);
  // Le temps du domaine est borné (AGR.hMax) : une valeur énorme figeait la page à chaque ouverture (agrSousPas ne pouvait plus avancer).
  r.accueil = a.accueil === 1 ? 1 : 0; r.h = agrBorne(fin(a.h, 0)); r.h0 = Math.min(fin(a.h0, 0), r.h);
  const M = a.m && typeof a.m === 'object' ? a.m : {}, H = a.mem && typeof a.mem === 'object' ? a.mem : {};
  for (const b of n.unl) {
    const m = M[b] && typeof M[b] === 'object' ? M[b] : {}, ouv = fin(m.ouv, 0);
    r.m[b] = { ouv, eq: Math.min(ouv, fin(m.eq, 0)), pest: Math.min(ouv, fin(m.pest, 0)), basc: Math.floor(fin(m.basc, 0)) };
  }
  for (const b of ORDER) {
    const x = H[b]; if (!x || typeof x !== 'object' || !Number.isFinite(+x.m) || +x.m < 0) continue;
    r.mem[b] = { m: note(x.m), an: Math.floor(fin(x.an, 0)), prov: x.prov === 1 || x.prov === 2 ? x.prov : 0, n: x.n == null || !Number.isFinite(+x.n) || +x.n < 0 ? null : note(x.n) };
  }
  // Domaine : contrôlé champ par champ par domRepare() (js/economy.js). Hameau accueilli sans domaine lisible : un domaine neuf, pas une partie perdue.
  if (r.accueil || saveObjet(a.dom)) {
    try { r.dom = window.SYLVE_ECO.domRepare(a.dom, r.mem, n.mode, r.h, a.suite); }
    catch (e) { console.warn('Sylve : domaine illisible, il repart de zéro ; le reste de la partie est gardé.', e); r.dom = window.SYLVE_ECO.domRepare(null, r.mem, n.mode, r.h); }
    if (foncOn()) try { foncRelire(r.dom, a.parc, r.mem, n.mode, r.h); } catch (e) { console.warn('Sylve : foncier illisible, il repart de zéro ; le reste de la partie est gardé.', e); if (r.dom) delete r.dom.fo; }
    // Avant le 1er janvier 2027, une année couverte mais peu variée n'était pas comptée, sans que l'écran le dise. Une partie enregistrée
    // avec cette règle retrouve l’année perdue à l’ouverture (quand : date d’enregistrement).
    const D = r.dom, der = D && D.bil[D.bil.length - 1];
    if (der && !D.plein && D.dort < 2 && der.ok && der.niv === D.niv && der.co >= DOMX.plein && !D.si.greniers && quand < Date.UTC(2027, 0, 1)) D.plein = 1;
  }
  // La grande accélération : une terre changée par un code plus ancien, qui ne la connaît pas, est reprise ici.
  r.acc = window.SYLVE_ECO.accRepare(a.acc);
  if (r.acc && r.dom && r.accueil) { window.SYLVE_ECO.accDemarre(r.dom, r.acc, r.h); window.SYLVE_ECO.accImpose(r.dom, r.acc, r.h); }
  return r;
}
let lastSave = null;
let noSave = false; // posé juste avant un rechargement voulu, pour qu'aucune sauvegarde n'écrase l'état choisi
let sauveKo = false;    // le dernier enregistrement a échoué (stockage plein ou refusé) : le joueur est prévenu une fois par panne
let sauveAutre = false; // un autre onglet a enregistré cette partie pendant que celui-ci était en arrière-plan : celui-ci n'enregistre plus
let sauveDit = false;   // l'avertissement « deux onglets » a déjà été donné
function saveLocal() {
  if (noSave || sauveAutre) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); lastSave = new Date(); sauveKo = false; }
  catch (e) {
    // stockage indisponible : la partie continue, et le joueur l'apprend (une fois, pas à chaque essai)
    if (!sauveKo) { sauveKo = true; toast('Sauvegarde impossible', 'Le stockage de ce navigateur est plein ou refusé. La partie continue, mais ce que tu fais maintenant ne sera pas retrouvé au prochain chargement.', 'Compris', null); }
  }
}
// Deux onglets sur la même partie : chacun enregistre son propre état, et le dernier qui écrit l'emporte.
// L'onglet en arrière-plan qui voit l'autre enregistrer cesse d'écrire (il écraserait les achats faits ailleurs) et se recharge quand on y
// revient : il reprend alors la partie la plus récente. Un onglet visible, lui, continue d'enregistrer et prévient une fois.
const ONGLET_KEY = 'sylve-onglet-repris';
function ongletsDire() {
  if (sauveDit) return;
  sauveDit = true;
  toast('Sylve est ouvert dans un autre onglet', 'Les deux onglets enregistrent la même partie : le dernier qui enregistre l’emporte, et des achats peuvent se perdre. Ferme l’un des deux.', 'Compris', null);
}
function autreOnglet(e) {
  if (e.key !== SAVE_KEY || e.newValue == null || noSave) return;
  if (document.hidden) { sauveAutre = true; return; }
  if (!sauveAutre) ongletsDire();
}
// Avancement d'une partie : nombre de cycles, puis sève récoltée en tout. Sert seulement à ne pas reprendre une sauvegarde en retard.
const sauveAvance = x => [Math.floor(+x.runs || 0), (+x.life || 0) + (+x.total || 0)];
function ongletRevenu() {
  if (document.hidden || !sauveAutre || noSave) return;
  // La sauvegarde écrite par l'autre onglet n'est reprise que si elle est au moins aussi avancée que cette partie (au millième près : les deux
  // onglets récoltent en même temps). Sinon l'autre onglet est en retard (onglet oublié, ancien code) : celui-ci garde la main et prévient.
  let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* illisible */ }
  const a = s && typeof s === 'object' ? sauveAvance(s) : null, b = sauveAvance(G);
  if (!a || a[0] < b[0] || (a[0] === b[0] && a[1] < b[1] * .999)) { sauveAutre = false; ongletsDire(); saveLocal(); return; }
  noSave = true; try { sessionStorage.setItem(ONGLET_KEY, '1'); } catch (e) { /* rien */ }
  location.reload();
}
function loadLocal() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
  if (!raw) return null;
  try { const s = migrate(JSON.parse(raw)); if (s) return s; } catch (e) { /* illisible */ }
  // Sauvegarde abîmée : on la met de côté au lieu de l'écraser.
  try { localStorage.setItem('sylve-save-corrupt', raw); } catch (e) { /* rien */ }
  loadLocal.broken = true;
  return null;
}
// Appelé par start(), une fois la partie chargée : une sauvegarde plus tôt écraserait la partie par une partie neuve.
function lancerSauvegarde() {
  setInterval(saveLocal, 10000);
  addEventListener('visibilitychange', () => { if (document.hidden) saveLocal(); else ongletRevenu(); });
  addEventListener('pagehide', saveLocal);
  addEventListener('storage', autreOnglet);
  let repris = false; try { repris = !!sessionStorage.getItem(ONGLET_KEY); sessionStorage.removeItem(ONGLET_KEY); } catch (e) { /* rien */ }
  if (repris) setTimeout(() => toast('Partie mise à jour', 'Elle avait avancé dans un autre onglet : celui-ci a repris la sauvegarde la plus récente.', 'Compris', null), 1200);
  if (G.plus) setTimeout(() => toast('Version plus récente', 'Cette partie vient d’une version plus récente du jeu. Tu peux continuer : ce que cette version ne connaît pas est conservé tel quel. Recharger la page peut suffire à retrouver la version à jour.', 'Compris', null), 1600);
}
