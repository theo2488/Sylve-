#!/usr/bin/env node
// Sylve : contrôle de parité du calcul de production.
// La production n'est écrite qu'une fois (production() et prodSante() dans js/economy.js). Le jeu, tools/parties.js et tools/simulate.js
// n'en sont que des adaptateurs : chacun décrit sa partie et appelle le calcul. Ce contrôle tire des centaines de parties d'une graine fixe
// (débuts et fins de partie, monocultures, ravageur, milieux basculés, effets temporaires, chaque saison, chaque mode, avec et sans chaque savoir)
// et vérifie, à la précision machine (égalité bit pour bit, sans tolérance) :
//   1. que l'adaptateur du jeu (rates() et health() de js/jeu/etat.js, chargés ici sans navigateur) rend ce que rend le calcul appelé directement ;
//   2. que l'adaptateur de tools/parties.js rend la même chose, son écart volontaire (ECARTS) compris, et la même chose que le jeu dès que cet écart ne joue pas ;
//   3. que l'adaptateur de tools/simulate.js rend la même chose sur ce qu'il sait décrire, et la même chose que le jeu sur une partie sans rien d'autre ;
//   4. que le calcul rend toujours ce que rendait la règle d'avant l'unification (recopiée plus bas, à ne retoucher que si la règle change exprès) ;
//   5. que les facteurs par milieu valent bien 1 par défaut, n'agissent que sur leur milieu et leur grandeur, et sont bornés
//      (une valeur illisible, négative ou non numérique vaut 1 : aucune sève invalide ne sort du calcul) ;
//   7. que S, A, C et R de quelques dizaines de parties sont, à la décimale, ceux d'une RÉFÉRENCE FIGÉE (tools/parite-reference.json),
//      produite une fois par le code de la branche main d'avant l'unification. Le témoin du point 4 lit les constantes de js/economy.js :
//      il voit une faute de structure, pas un changement de valeur. La référence, elle, voit les deux.
//      QUAND UNE RÈGLE CHANGE EXPRÈS (constante ou formule) : « node tools/parite.js --ecrire-reference » réécrit la référence avec le code
//      de ce dépôt ; relire alors « git diff tools/parite-reference.json » (chaque grandeur qui a bougé s'y voit, partie par partie),
//      retoucher le témoin du point 4 si la formule a changé, et livrer le tout dans le même commit que la règle.
//      « --code <dossier> » produit la référence avec le code d'un autre arbre du dépôt (c'est ainsi qu'elle a été faite :
//      git archive main | tar -x -C /tmp/main, puis node tools/parite.js --ecrire-reference --code /tmp/main).
//   8. le domaine (dom… de js/economy.js), dans l'état du jeu : rien ne change sans hameau ni pendant le sommeil (bit pour bit) ; le même temps donne le
//      même domaine en petits tics, en ×20 ou d'un coup ; sur des domaines tirés au hasard et des centaines d'actions, aucune valeur ne sort de ses
//      bornes, la Fertilité reste au-dessus de 1, un milieu ne perd jamais plus de 20 % de sève ni rien en Paisible, l'absence ne fait descendre
//      aucun état, une prévision ne modifie rien, et une sauvegarde relue rend le même domaine.
// S'y ajoute un contrôle des autres fondations pures de js/economy.js, toujours sans navigateur :
//   6. l'horloge du domaine (année, saison, sous-pas, absence, accueil sans saut, recalage de la mémoire) et son interrupteur dans le jeu
//      (saison() de js/jeu/etat.js : la saison du cycle tant que le hameau n'est pas accueilli, celle du domaine ensuite) ;
//      la carte des territoires (cohérence des données, graphe sans boucle, parts sortantes) et la note du pays.
//      L'accord de la carte avec la géométrie du moteur, lui, est le travail de tools/carte.js.
// Sort avec un code non nul au premier écart, en nommant la partie et la grandeur. Quelques secondes, sans navigateur.
// Utilisation : node tools/parite.js [nombre de parties tirées = 600] [--bavard] [--ecrire-reference [--code <dossier>]]
'use strict';
global.window = globalThis;
require('../js/data.js'); require('../js/economy.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = window.SYLVE, E = window.SYLVE_ECO, SK = E.SKILL;
const PARTIES = require('./parties.js'), SIMUL = require('./simulate.js');
const NB = Math.max(500, +process.argv[2] || 600), BAVARD = process.argv.includes('--bavard');
const ORDER = D.biomes.map(b => b.id), PL = D.plantes, AN = D.animaux, TOUS = PL.concat(AN);
const SAVOIRS = Object.values(E.TREE_IDS).flat().concat(Object.keys(E.PIVOT_IDS));
const CAT = E.prodCatalogue(PL, AN);
const plantesDe = b => PL.filter(p => p.biome === b);

// ---------- le jeu, sans navigateur : les vrais js/jeu/etat.js et js/jeu/rencontres.js (buffMap) dans une page factice ----------
// racine : sans elle, le jeu de ce dépôt, avec les données et l'économie déjà chargées ici. Avec elle, le jeu d'un autre arbre du dépôt
// (pour produire la référence figée), qui charge ses propres js/data.js et js/economy.js : rien de ce dépôt n'entre dans son calcul.
function chargerJeu(racine) {
  const factice = new Proxy(function () {}, { get: (c, k) => k === Symbol.toPrimitive ? () => '' : factice, apply: () => factice, set: () => true });
  const page = { document: factice, localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), console, Math,
    Object, JSON, Set, Array, Number, String };
  if (!racine) { page.SYLVE = D; page.SYLVE_ECO = E; }
  page.window = page; vm.createContext(page);
  const base = racine || path.join(__dirname, '..'), fichiers = (racine ? ['js/data.js', 'js/economy.js'] : []).concat(['js/jeu/etat.js', 'js/jeu/rencontres.js']);
  for (const f of fichiers) vm.runInContext(fs.readFileSync(path.join(base, f), 'utf8'), page, { filename: f });
  // la partie tirée devient la partie en cours (mêmes champs que la sauvegarde), puis le jeu calcule comme il le fait à chaque tic
  vm.runInContext(`function pariteMesure(p) {
    G = fresh(); G.enc = newEnc();
    Object.assign(G, { bought: p.bought, gifts: p.gifts, unl: p.unl, nodes: p.nodes, pest: p.pest, deg: p.deg, time: p.time, humusAll: p.humusAll, terreau: p.terreau, mode: p.mode });
    Object.assign(G.enc, { seen: p.seen, coll: p.coll, buffs: p.buffs });
    counts = p.counts; unlocked = new Set(p.unl);
    return { r: rates(), h: health() };
  }
  // la saison du jeu selon l'interrupteur de l'horloge du domaine (G.agr.accueil), et ce que la production en fait
  function pariteSaison(time, accueil, h) {
    G = fresh(); G.enc = newEnc(); const neuf = JSON.stringify(G.agr);
    G.time = time; G.agr.accueil = accueil; G.agr.h = h; counts = window.SYLVE_ECO.prodPresents({}); unlocked = new Set(['friche']);
    const r = rates(); return { id: saison().id, etat: prodEtat().saison, A: r.A, C: r.C, neuf };
  }`, page);
  // une partie tirée avec un hameau accueilli : ce que rates() et prodDetail() du jeu en font
  if (!racine) { vm.runInContext(`function pariteDomaine(p, agr) { pariteMesure(p); Object.assign(G.agr, JSON.parse(agr)); return { r: rates(), detail: prodDetail(), saison: saison().id }; }`, page); page.pariteMesure.domaine = page.pariteDomaine; }
  page.pariteMesure.saison = page.pariteSaison;
  return page.pariteMesure;
}

// ---------- la règle d'avant l'unification (déc. 2026), recopiée du jeu telle qu'elle était écrite ----------
// Elle ne sert qu'ici, de témoin : si production() change de résultat sans que ce soit voulu, ce contrôle le dit.
// Si la règle change exprès, change-la ici aussi. hors : l'écart historique de tools/parties.js (animaux hors savoirs de milieu et hors Basculement).
function regleAvant(p, hors) {
  const has = id => p.nodes.includes(id), HV = new Set(['friche', 'prairie', 'mare']), LIS = new Set(['bocage', 'foret', 'ripisylve']), WOODY = new Set(E.WOODY);
  const ouvert = b => p.unl.includes(b), counts = p.counts;
  let n = 0, d = 0, max = 0, maxId = null; const ps = PL.filter(q => ouvert(q.biome)), share = {}, nb = {};
  for (const q of ps) { const c = (counts[q.id] || 0) * E.cover(q.id); n += c; nb[q.biome] = (nb[q.biome] || 0) + c; }
  for (const q of ps) { const c = (counts[q.id] || 0) * E.cover(q.id), g = c / (n || 1), x = c / (nb[q.biome] || 1); share[q.id] = x; d += g * g; if (x > max) { max = x; maxId = q.id; } }
  const eff = d ? 1 / d : 0, mult = 1 + Math.min(eff, 30) / 60 * (has('genie') ? SK.diversite : 1);
  const bm = {}; p.buffs.forEach(x => { if (x.until > p.time) x.b.forEach(b => { bm[b] = (bm[b] || 1) * x.m; }); });
  const sai = E.seasonAt(p.time);
  let s = 0, a = 0, c = 0, r = 0, nn = 0, kinds = 0;
  for (const o of TOUS.filter(x => ouvert(x.biome))) {
    const plant = PL.includes(o), raw = counts[o.id] || 0, t = E.TIER[o.biome], libre = hors && !plant;
    const k = plant ? E.effCount(raw, p.bought[o.id] || 0, has('seuils') ? SK.sauvages : 0, has('resilience') ? SK.palier : E.MS) : raw;
    const pen = plant ? E.penalty((share[o.id] || 0) - (has('seuils') ? SK.seuils : 0)) : 1;
    const pest = p.pest && p.pest.id === o.id ? 1 - E.PEST.hit * (has('resilience') ? SK.resilience : 1) : 1;
    const hv = libre ? 1 : (has('humus_vivant') && HV.has(o.biome) ? SK.humus_vivant : 1) * (has('haies') && LIS.has(o.biome) ? SK.lisieres : 1);
    const agro = has('agroforesterie') && WOODY.has(o.id) ? SK.agroforesterie : 1;
    if (plant && raw > 0) kinds++;
    const dg = !libre && p.deg[o.biome] ? E.TIP.hit : 1;
    s += k * E.yieldS(o) * pen * pest * hv * dg * (bm[o.biome] || 1); a += k * o.A * t / 60 * E.AF * pen * pest * agro * dg; c += k * o.C * t / 60 * E.EMERV_K; r += raw * o.R; nn += raw;
  }
  const coll = p.coll * (has('grand_herbier') ? SK.grand_herbier : 1), sci = has('sciences') ? SK.sciences * Object.keys(p.seen).length : 0, myco = has('mycorhize') ? SK.mycorhize * kinds : 0;
  const R = nn ? Math.min(100, r / nn * 20 * (1 - Math.max(0, max - E.DOM[0]))) : 0, stab = has('auxiliaires') ? SK.stabilite * R : 0;
  const perm = (1 + coll + sci + myco + stab + p.terreau * E.TERREAU) * (1 + p.humusAll * E.HUMUS_BONUS);
  return { S: s * mult * perm, A: a * mult * (has('recolte') ? SK.recolte : 1) * (sai.rec || 1), C: c * mult * (sai.emerv || 1) * (has('carnet') ? SK.emerveillement : 1),
    R, perm, h: { eff, max, maxId, share, mult } };
}

// ---------- les parties tirées ----------
function rng(s) { let a = s >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const H = rng(20261228), ent = n => Math.floor(H() * n), un = a => a[ent(a.length)], MODES = Object.keys(E.MODES);
const tousAnimaux = n => AN.filter(a => ORDER.indexOf(a.biome) < n).map(a => a.id);
// o : n (milieux ouverts), achat (espèce, milieu) → pieds achetés, et le reste de la partie ; tout ce qui manque vaut « rien ».
function partie(nom, o) {
  const n = o.n || 1, unl = ORDER.slice(0, n), bought = {}, gifts = Object.assign({}, o.gifts), seen = {}; let coll = 0;
  for (const b of unl) for (const q of plantesDe(b)) { const k = o.achat ? Math.min(E.CAP, o.achat(q, b)) : 0; if (k > 0) bought[q.id] = k; }
  for (const id of o.vus || []) { seen[id] = 1 + ent(7); coll += E.RAR.find(x => x[0] === AN.find(a => a.id === id).rarete)[4]; }
  const counts = E.prodPresents(bought, gifts); let nominal = true;
  // comme dans la scène du jeu, le placement peut perdre des pieds : les outils ne savent pas le décrire, le jeu si
  if (o.pertes) { nominal = false; for (const id in counts) if (H() < .3) counts[id] = Math.max(0, counts[id] - 1 - ent(4)); }
  return { nom, unl, bought, gifts, counts, nominal, nodes: o.nodes || [], pest: o.pest ? { id: o.pest, left: 100 } : null, deg: Object.fromEntries((o.deg || []).map((b,
    i) => [b, { left: i % 2 ? 30 : null }])),
    buffs: o.buffs || [], time: o.time || 0, humusAll: o.humusAll || 0, terreau: o.terreau || 0, seen, coll, mode: o.mode || 'equilibre' };
}
const hasard = max => () => ent(max + 1), partout = k => () => k, premiere = k => (q, b) => q.id === plantesDe(b)[0].id ? k : 0;
const L = [];
// cas choisis
L.push(partie('partie neuve', {}));
for (let n = 1; n <= 9; n++) { L.push(partie(`${n} milieu(x), sans achat`, { n })); L.push(partie(`${n} milieu(x), achats variés`, { n, achat: hasard(10 * n) }));
  L.push(partie(`${n} milieu(x), monoculture`, { n, achat: premiere(80) })); }
L.push(partie('fin de partie, tout au plafond', { n: 9, achat: partout(80) }));
for (const m of E.MILES) { L.push(partie(`fin de partie, tout à ${m} (palier atteint)`, { n: 9, achat: partout(m) }));
  L.push(partie(`fin de partie, tout à ${m - 1} (palier manqué)`, { n: 9, achat: partout(m - 1) })); }
for (const id of SAVOIRS) { const o = { n: 9, achat: hasard(80), vus: tousAnimaux(9).filter(() => H() < .6), time: ent(4) * 900 + 3 };
  L.push(partie('fin de partie, savoir seul : ' + id, Object.assign({ nodes: [id] }, o)));
  L.push(partie('fin de partie, tous les savoirs sauf : ' + id, Object.assign({ nodes: SAVOIRS.filter(x => x !== id) }, o))); }
L.push(partie('fin de partie, tous les savoirs', { n: 9, achat: hasard(80), nodes: SAVOIRS, vus: tousAnimaux(9), humusAll: 216, terreau: 5 }));
E.SEASONS.forEach((s, i) => MODES.forEach(m => L.push(partie(`saison ${s.id}, mode ${m}`, { n: 5, achat: hasard(50), time: i * E.SEASON_T + 450, mode: m }))));
for (const b of ORDER) {
  const q = plantesDe(b)[1] || plantesDe(b)[0], n = ORDER.indexOf(b) + 1;
  L.push(partie(`ravageur sur ${q.id}`, { n, achat: x => x.id === q.id ? 80 : 3, pest: q.id }));
  L.push(partie(`ravageur sur ${q.id}, résilience`, { n, achat: x => x.id === q.id ? 80 : 3, pest: q.id, nodes: ['auxiliaires', 'genie', 'seuils', 'resilience'] }));
  L.push(partie(`${b} basculé`, { n: 9, achat: hasard(80), deg: [b] }));
  L.push(partie(`${b} basculé, humus vivant et haies`, { n: 9, achat: hasard(80), deg: [b], nodes: ['humus_vivant', 'recolte', 'pepiniere', 'auxiliaires', 'genie', 'haies'] }));
  L.push(partie(`effet temporaire sur ${b}`, { n: 9, achat: hasard(80), time: 100, buffs: [{ b: [b], m: 1.25, until: 700 }, { b: [b], m: 1.4, until: 99 }, { b: [b,
    'friche'], m: 1.15, until: 100.5 }] }));
}
L.push(partie('tous les milieux basculés', { n: 9, achat: hasard(80), deg: ORDER }));
L.push(partie("pluie d'été et tous les effets des animaux", { n: 9, achat: hasard(80), time: 50, buffs: [{ b: ORDER.slice(), m: SK.pluie[2],
  until: 110 }].concat(Object.values(E.ENC).filter(x => x.b).map(x => ({ b: x.b, m: x.m, until: 50 + x.d }))) }));
L.push(partie('pieds offerts', { n: 9, achat: hasard(40), gifts: Object.fromEntries(ORDER.map(b => [plantesDe(b)[0].id, 5 * (1 + ent(3))])) }));
// tirages libres, jusqu'au nombre demandé
const CHOISIS = L.length;
while (L.length < NB) {
  const n = 1 + ent(9), unl = ORDER.slice(0, n), sp = unl.flatMap(plantesDe), style = un(['debut', 'varie', 'varie', 'fin', 'mono', 'dominance']), dom = unl.map(b => un(plantesDe(b)).id);
  const achat = { debut: hasard(4), varie: () => H() < .25 ? 0 : ent(81), fin: () => 30 + ent(51), mono: q => dom.includes(q.id) ? 80 : 0, dominance: q =>
    dom.includes(q.id) ? 40 + ent(41) : ent(6) }[style];
  const simple = H() < .12; // partie sans rien d'autre que des achats : celle que tools/simulate.js sait décrire
  L.push(partie(`tirage ${L.length - CHOISIS + 1} (${n} milieux, ${style}${simple ? ', simple' : ''})`, simple ? { n, achat, time: un([20, 1000, 1900, 2800]) } : {
    n, achat, pertes: H() < .2, nodes: SAVOIRS.filter(() => H() < un([.1, .5, .9])), vus: tousAnimaux(n).filter(() => H() < .5), humusAll: H() < .5 ? 0 : ent(2500), terreau: H() < .6 ? 0 : ent(60),
    time: H() * 4 * E.SEASON_T * 2, mode: un(MODES), pest: H() < .35 ? un(H() < .7 ? dom : sp.map(q => q.id)) : null,
      deg: H() < .3 ? [un(unl)].concat(H() < .25 ? [un(unl)] : []).filter((b, i, a) => a.indexOf(b) === i) : [],
    buffs: H() < .45 ? Array.from({ length: 1 + ent(3) }, () => ({ b: H() < .15 ? ORDER.slice() : [un(unl)].concat(H() < .3 ? [un(ORDER)] : []), m: un([1.1, 1.15, 1.2,
      1.25, 1.35, 1.4, 1.5, 5]), until: H() < .8 ? 1e6 : 0 })) : [],
    gifts: H() < .3 ? Object.fromEntries([un(sp), un(sp)].map(q => [q.id, 5 * (1 + ent(4))])) : {}
  }));
}

// ---------- comparaisons ----------
let nbComp = 0;
function ecart(p, quoi, grandeur, x, y) {
  console.error(`\nÉCART DE PARITÉ\n  partie   : ${p.nom}\n  contrôle : ${quoi}\n  grandeur : ${grandeur}\n  valeurs  : ${x} contre ${y}` + (typeof x === 'number' &&
    typeof y === 'number' && y ? ` (écart relatif ${Math.abs(x / y - 1).toExponential(2)})` : '') +
    `\n  état     : ${JSON.stringify({ unl: p.unl, bought: p.bought, gifts: p.gifts, nodes: p.nodes, pest: p.pest, deg: p.deg, buffs: p.buffs, time: p.time,
      humusAll: p.humusAll, terreau: p.terreau, coll: p.coll, vus: Object.keys(p.seen).length, mode: p.mode, nominal: p.nominal })}`);
  process.exit(1);
}
const pareil = (x, y) => x === y || (x !== x && y !== y);
// égalité bit pour bit de chaque grandeur nommée ; les tables (parts par espèce) sont comparées clé par clé
function memes(p, quoi, a, b, cles) {
  for (const k of cles) {
    const x = k.split('.').reduce((o, q) => o == null ? o : o[q], a), y = k.split('.').reduce((o, q) => o == null ? o : o[q], b); nbComp++;
    if (x && typeof x === 'object') { for (const id of new Set(Object.keys(x).concat(Object.keys(y || {})))) if (!pareil(x[id], (y || {})[id])) ecart(p, quoi, `${k}.${id}`, x[id], (y || {})[id]); }
    else if (!pareil(x, y)) ecart(p, quoi, k, x, y);
  }
}
const proche = (x, y) => x === y || Math.abs(x - y) <= 1e-12 * Math.max(Math.abs(x), Math.abs(y));
const TOUT = ['S', 'A', 'C', 'R', 'perm', 'h.eff', 'h.max', 'h.maxId', 'h.mult', 'h.share'];

// description neutre écrite directement, sans passer par aucun adaptateur
const decrire = p => {
  const effets = {}; p.buffs.forEach(x => { if (x.until > p.time) x.b.forEach(b => { effets[b] = (effets[b] || 1) * x.m; }); });
  return { milieux: p.unl, presents: p.counts, achetes: p.bought, savoirs: p.nodes, ravageur: p.pest ? p.pest.id : null, degrades: Object.fromEntries(Object.keys(p.deg).map(b => [b, true])), effets,
    saison: E.seasonAt(p.time).id, humus: p.humusAll, terreau: p.terreau, collection: p.coll, animauxVus: Object.keys(p.seen).length };
};
const mesureJeu = chargerJeu();

// ---------- 7. la référence figée ----------
// Une partie sur dix de la liste (cas choisis et tirages mêlés), écrite en entier dans le fichier avec ses quatre grandeurs : le contrôle
// ne dépend ni du tirage ni des données du jour, seulement de ce que le calcul rend pour ces états-là.
const REF_FICHIER = path.join(__dirname, 'parite-reference.json'), REF_CLES = ['S', 'A', 'C', 'R'];
const REF_ETAT = ['unl', 'bought', 'gifts', 'counts', 'nodes', 'pest', 'deg', 'buffs', 'time', 'humusAll', 'terreau', 'seen', 'coll', 'mode'];
if (process.argv.includes('--ecrire-reference')) {
  const i = process.argv.indexOf('--code'), code = i > 0 ? path.resolve(process.argv[i + 1]) : null, mesure = code ? chargerJeu(code) : mesureJeu;
  const lignes = L.filter((p, k) => k % 10 === 0).map(p => {
    const r = mesure(p).r, o = { nom: p.nom, etat: {} };
    for (const k of REF_ETAT) o.etat[k] = p[k];
    for (const k of REF_CLES) { if (!Number.isFinite(r[k])) { console.error(`Référence : ${k} illisible pour « ${p.nom} »`); process.exit(1); } o[k] = r[k]; }
    return JSON.stringify(o);
  });
  const tete = { quoi: 'Référence figée de tools/parite.js : sève (S), récoltes (A) et Émerveillement (C) par seconde, Équilibre (R), pour des parties décrites en entier.',
    code: code ? 'rates() de js/jeu/etat.js dans l’arbre ' + (process.argv[i + 2] || path.basename(code)) : 'rates() de js/jeu/etat.js de ce dépôt',
    regenerer: 'node tools/parite.js --ecrire-reference (seulement quand une règle change exprès ; relire le diff de ce fichier)' };
  fs.writeFileSync(REF_FICHIER, '{\n' + Object.keys(tete).map(k => JSON.stringify(k) + ': ' + JSON.stringify(tete[k]) + ',\n').join('') + '"parties": [\n' + lignes.join(',\n') + '\n]\n}\n');
  console.log(`Référence écrite : ${lignes.length} parties dans tools/parite-reference.json (${tete.code}).`);
  process.exit(0);
}
let REF = null;
try { REF = JSON.parse(fs.readFileSync(REF_FICHIER, 'utf8')); }
catch (e) { console.error('Référence figée illisible ou absente (tools/parite-reference.json) : ' + e.message); process.exit(1); }
if (!Array.isArray(REF.parties) || REF.parties.length < 30) { console.error('Référence figée trop courte : au moins 30 parties attendues.'); process.exit(1); }
const REGENERER = '\n  Si la règle a changé exprès : « node tools/parite.js --ecrire-reference », puis relire le diff de tools/parite-reference.json.';
let nbRef = 0;
for (const x of REF.parties) {
  const p = Object.assign({ nom: x.nom + ' (référence figée)' }, x.etat), jeu = mesureJeu(p).r, pur = E.production(CAT, decrire(p));
  for (const k of REF_CLES) {
    nbRef++;
    if (!pareil(jeu[k], x[k])) { console.error(REGENERER); ecart(p, 'rates() du jeu contre la référence figée (' + REF.code + ')', k, jeu[k], x[k]); }
    if (!pareil(pur[k], x[k])) { console.error(REGENERER); ecart(p, 'production() contre la référence figée (' + REF.code + ')', k, pur[k], x[k]); }
  }
}
const vu = { savoirAvec: {}, savoirSans: {}, saison: {}, mode: {}, milieux: {}, ravageur: 0, bascule: 0, effets: 0, monoculture: 0, debut: 0, fin: 0, offerts: 0, pertes: 0 };
const bilan = { jeu: 0, parties: 0, partiesEgalJeu: 0, partiesEcart: 0, ecartMax: 0, simulate: 0, simulateEgalJeu: 0, facteurs: 0, bornes: 0 };

L.forEach((p, i) => {
  const e = decrire(p), pur = E.production(CAT, e), sante = E.prodSante(CAT, e);
  // couverture
  SAVOIRS.forEach(id => { (p.nodes.includes(id) ? vu.savoirAvec : vu.savoirSans)[id] = 1; }); vu.saison[e.saison] = 1; vu.mode[p.mode] = 1; vu.milieux[p.unl.length] = 1;
  if (p.pest) vu.ravageur++; if (Object.keys(p.deg).length) vu.bascule++; if (Object.keys(e.effets).length) vu.effets++; if (pur.h.max > E.DOM[2]) vu.monoculture++;
  if (p.unl.length === 1) vu.debut++; if (p.unl.length === 9) vu.fin++; if (Object.keys(p.gifts).length) vu.offerts++; if (!p.nominal) vu.pertes++;
  for (const k of ['S', 'A', 'C', 'R', 'perm']) if (!Number.isFinite(pur[k]) || pur[k] < 0) ecart(p, 'calcul direct', k + ' doit être un nombre fini et positif', pur[k], 'fini');

  // 4. la règle d'avant l'unification
  memes(p, "production() contre la règle d'avant l'unification", pur, regleAvant(p, false), TOUT);
  const purHors = E.production(CAT, e, null, PARTIES.ECARTS);
  memes(p, "production() avec l'écart de tools/parties.js contre la règle d'avant", purHors, regleAvant(p, true), TOUT);
  memes(p, 'prodSante() contre production().h', { h: sante }, pur, ['h.eff', 'h.max', 'h.maxId', 'h.mult', 'h.share']);

  // 1. le jeu
  const jeu = mesureJeu(p); bilan.jeu++;
  memes(p, 'rates() du jeu (js/jeu/etat.js) contre production()', jeu.r, pur, TOUT);
  memes(p, 'health() du jeu (js/jeu/etat.js) contre prodSante()', { h: jeu.h }, { h: sante }, ['h.eff', 'h.max', 'h.maxId', 'h.mult', 'h.share']);
  memes(p, 'health() du jeu contre rates().h', { h: jeu.h }, jeu.r, ['h.eff', 'h.max', 'h.maxId', 'h.mult', 'h.share', 'h.pct', 'h.stage']);

  // 2. tools/parties.js : valeurs nominales et un seul milieu basculé, c'est tout ce qu'il sait décrire
  const basc = Object.keys(p.deg);
  if (p.nominal && basc.length <= 1) {
    const G = { b: p.bought, off: p.gifts, open: p.unl, buffs: p.buffs.map(x => ({ b: x.b, m: x.m, u: x.until })), pest: p.pest ? { id: p.pest.id } : null,
      deg: basc.length ? { b: basc[0], left: null } : null, t0: 0 };
    const S = { t: p.time, nodes: new Set(p.nodes), humusAll: p.humusAll, terreau: p.terreau, enc: { coll: p.coll, seen: p.seen } };
    const c = PARTIES.debitsPartie(G, S), commun = { S: c.S, A: c.A, C: c.C, R: c.stab, perm: c.perm, h: { eff: c.eff, max: c.max, maxId: c.maxId, mult: c.div, share: c.sh } }; bilan.parties++;
    memes(p, 'calc() de tools/parties.js contre production() avec son écart nommé', commun, purHors, TOUT);
    if (!pareil(c.n, purHors.h.couvert)) ecart(p, 'calc() de tools/parties.js contre production()', 'n (couvert total)', c.n, purHors.h.couvert);
    // l'écart nommé ne peut jouer qu'avec « humus_vivant », « haies » ou un milieu basculé : hors de là, parties.js doit rendre exactement ce que rend le jeu
    if (!p.nodes.includes('humus_vivant') && !p.nodes.includes('haies') && !basc.length) { memes(p,
      'calc() de tools/parties.js contre rates() du jeu (aucun écart attendu)', commun, jeu.r, TOUT); bilan.partiesEgalJeu++; }
    else if (!pareil(c.S, jeu.r.S) || !pareil(c.A, jeu.r.A)) { bilan.partiesEcart++; bilan.ecartMax = Math.max(bilan.ecartMax, Math.abs(c.S / jeu.r.S - 1),
      jeu.r.A ? Math.abs(c.A / jeu.r.A - 1) : 0); }
  }

  // 3. tools/simulate.js : il ne connaît que les achats et les milieux ouverts
  if (p.nominal) {
    const sansOfferts = Object.keys(p.gifts).length ? Object.assign({}, p, { gifts: {}, counts: E.prodPresents(p.bought) }) : p;
    const s = SIMUL.debits(p.bought, new Set(p.unl)), nu = E.production(CAT, Object.assign({ milieux: p.unl, presents: sansOfferts.counts, achetes: p.bought },
      SIMUL.SIMPLIFICATIONS)); bilan.simulate++;
    memes(p, 'rates() de tools/simulate.js contre production() sur une partie sans rien d’autre que ses achats', { S: s.S, A: s.A, h: { share: s.share, mult: s.mult } },
      nu, ['S', 'A', 'h.share', 'h.mult']);
    if (!pareil(s.n, nu.h.couvert)) ecart(p, 'rates() de tools/simulate.js contre production()', 'n (couvert total)', s.n, nu.h.couvert);
    const rien = !p.nodes.length && !p.pest && !basc.length && !Object.keys(e.effets).length && !Object.keys(p.gifts).length && !p.humusAll && !p.terreau && !p.coll;
    if (rien) { memes(p, 'rates() de tools/simulate.js contre rates() du jeu (partie simple)', { S: s.S, A: E.seasonAt(p.time).rec ? jeu.r.A : s.A, h: { share: s.share,
      mult: s.mult } }, jeu.r, ['S', 'A', 'h.share', 'h.mult']); bilan.simulateEgalJeu++; }
  }

  // 5. facteurs par milieu : 1 par défaut ; puis un facteur sur un seul milieu et une seule grandeur
  const uns = Object.fromEntries(ORDER.map(b => [b, 1]));
  memes(p, 'facteurs par milieu tous égaux à 1 contre aucun facteur', E.production(CAT, e, { seve: uns, recoltes: uns, emerveillement: uns, regulation: uns }), pur, TOUT);
  memes(p, 'facteurs par milieu vides contre aucun facteur', E.production(CAT, e, { seve: {}, regulation: {} }), pur, TOUT);
  const det = E.production(CAT, e, null, { detail: true }); memes(p, 'option detail contre calcul simple', det, pur, TOUT);
  for (const k of ['S', 'A', 'C']) {
    const parM = Object.values(pur.parMilieu).reduce((q, m) => q + m[k], 0), parE = Object.values(det.parEspece).reduce((q, x) => q + x[k], 0);
    if (!proche(parM, pur[k])) ecart(p, 'somme des milieux contre le total (à 1e-12 près)', k, parM, pur[k]);
    if (!proche(parE, pur[k])) ecart(p, 'somme des espèces contre le total (à 1e-12 près)', k, parE, pur[k]);
  }
  if (i % 4 === 0) {
    const b = p.unl[i % p.unl.length], f = [.8, 1.25, 1.35, .5][(i >> 2) % 4]; bilan.facteurs++;
    [['seve', 'S'], ['recoltes', 'A'], ['emerveillement', 'C']].forEach(([nom, k]) => {
      const x = E.production(CAT, e, { [nom]: { [b]: f } });
      for (const m of p.unl) { const att = pur.parMilieu[m][k] * (m === b ? f : 1), eu = x.parMilieu[m][k];
        if (m === b ? !proche(eu, att) : !pareil(eu, att)) ecart(p, `facteur ${nom} = ${f} sur ${b}`, `parMilieu.${m}.${k}`, eu, att); }
      for (const autre of ['S', 'A', 'C']) if (autre !== k && !pareil(x[autre], pur[autre])) ecart(p, `facteur ${nom} = ${f} sur ${b}`, `${autre} ne doit pas bouger`, x[autre], pur[autre]);
      if (!pareil(x.R, pur.R)) ecart(p, `facteur ${nom} = ${f} sur ${b}`, 'R ne doit pas bouger', x.R, pur.R);
    });
    const x = E.production(CAT, e, { regulation: Object.fromEntries(ORDER.map(m => [m, f])) }), att = Math.min(100, pur.R * f);
    if (pur.R < 100 / Math.max(1, f) && !proche(x.R, att)) ecart(p, `facteur regulation = ${f} sur tous les milieux`, 'R', x.R, att);
    if (!pareil(x.A, pur.A) || !pareil(x.C, pur.C)) ecart(p, `facteur regulation = ${f} sur tous les milieux`, 'A et C ne doivent pas bouger', x.A, pur.A);
  }
  // facteurs invalides (problème n° 4 de la revue) : non finis, négatifs ou non numériques, ils valent 1 ; au-dessus du plafond, le plafond
  if (i % 6 === 0) {
    const b = p.unl[i % p.unl.length]; bilan.bornes++;
    for (const mauvais of [NaN, -2, Infinity, -Infinity, '2', null, undefined, {}, [3], true]) for (const nom of ['seve', 'recoltes', 'emerveillement', 'regulation']) {
      memes(p, `facteur ${nom} invalide (${String(mauvais)}) sur ${b} contre aucun facteur`, E.production(CAT, e, { [nom]: { [b]: mauvais } }), pur, TOUT);
    }
    for (const F of ['texte', 7, true, { seve: 'texte' }, { seve: 5, recoltes: [] }]) memes(p, 'facteurs de forme invalide contre aucun facteur', E.production(CAT, e, F), pur, TOUT);
    const haut = E.production(CAT, e, { seve: { [b]: 1e9 } }), plafond = E.production(CAT, e, { seve: { [b]: E.FACTEUR_MAX } });
    memes(p, `facteur seve au-dessus du plafond sur ${b} contre le plafond`, haut, plafond, TOUT);
    const zero = E.production(CAT, e, { seve: { [b]: 0 }, recoltes: { [b]: 0 } });
    if (!(zero.S >= 0 && zero.S <= pur.S) || !pareil(zero.parMilieu[b].S, 0) || !pareil(zero.parMilieu[b].A, 0)) ecart(p, `facteur 0 sur ${b}`,
      'le milieu ne produit rien, et rien de négatif', zero.parMilieu[b].S, 0);
  }
  if (BAVARD) console.log(`${String(i + 1).padStart(4)}  ${p.nom.padEnd(62)} S ${pur.S.toExponential(6)}  A ${pur.A.toExponential(6)}  C ${pur.C.toExponential(6)}  R ${pur.R.toFixed(3)}`);
});

// ---------- 6. horloge du domaine, carte des territoires, note du pays ----------
let nbFond = 0;
function fondation(ok, quoi, detail) {
  nbFond++;
  if (ok) return;
  console.error(`\nÉCART SUR UNE FONDATION\n  contrôle : ${quoi}\n  détail   : ${detail == null ? '' : typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  process.exit(1);
}
{
  const A = E.AGR, ST = E.SEASON_T, an = A.an, pres = (x, y) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
  const temps = [0, .25, 1, 449.999, 450, 899.999, 900, 1350, 1799.75, 1800, 2700, 3599.999, 3600, 3600.25, 5000, 7200, 86400, 1e7].concat(Array.from({ length: 300 }, () => H() * 40 * an));
  // l'horloge : année, saison, avancement
  for (const h of temps) {
    const x = E.agrHorloge(h);
    fondation(x.saison === E.seasonAt(h) && E.SEASONS[x.rang] === x.saison, 'agrHorloge : la saison du domaine se lit comme celle du cycle', h);
    fondation(x.an === Math.floor(h / an) + 1 && x.an === E.agrAn(h), 'agrHorloge : une année agricole = quatre saisons, à partir de 1', [h, x.an]);
    fondation(x.part >= 0 && x.part < 1 && x.reste > 0 && x.reste <= ST && pres(x.part * ST + x.reste, ST), 'agrHorloge : avancement et reste de la saison', [h, x.part, x.reste]);
    fondation(E.agrHorloge(h + x.reste + 1e-6).saison === E.SEASONS[(x.rang + 1) % 4], 'agrHorloge : la saison suivante commence au bout du reste', h);
  }
  fondation(E.agrHorloge(-5).an === 1 && E.agrHorloge(undefined).saison === E.SEASONS[0] && E.agrHorloge(NaN).an === 1, 'agrHorloge : un temps absent ou négatif vaut le début', '');
  // les sous-pas : une demi-saison au plus, coupés aux changements de saison, et rien ne se perd
  for (const h of temps) for (const d of [.25, 5, 120, 449, 450, 451, 900, 2400, 7200, H() * 9000]) {
    const P = E.agrSousPas(h, d), somme = P.reduce((q, p) => q + p.d, 0);
    fondation(P.length >= 1 && P.length <= Math.ceil(d / A.pas) + 1, 'agrSousPas : nombre de sous-pas', [h, d, P.length]);
    fondation(pres(somme, d), 'agrSousPas : la somme des sous-pas rend le temps livré', [h, d, somme]);
    P.forEach((p, i) => {
      fondation(p.d > 0 && p.d <= A.pas * (1 + 1e-12), 'agrSousPas : un sous-pas ne dépasse pas une demi-saison', [h, d, p]);
      fondation(i ? pres(p.h, P[i - 1].h + P[i - 1].d) : pres(p.h, h), 'agrSousPas : les sous-pas se suivent', [h, d, i]);
      fondation(Math.floor(p.h / ST) === Math.floor((p.h + p.d * (1 - 1e-9)) / ST) && p.rang === Math.floor(p.h / ST) % 4 && p.an === E.agrAn(p.h),
        'agrSousPas : un sous-pas reste dans une seule saison', [h, d, p]);
    });
  }
  fondation(!E.agrSousPas(100, 0).length && !E.agrSousPas(100, -3).length && !E.agrSousPas(100, NaN).length && !E.agrSousPas(100, Infinity).length, 'agrSousPas : rien à faire sans temps livré', '');
  // garde-fous (problème n° 5 de la revue) : aucun temps de départ ne fait tourner la boucle sans fin ni ne rend de sous-pas nul
  for (const h of [5e18, 1e19, 1e300, Infinity, A.hMax, A.hMax * 10, 4.5e15, 9007199254740993]) for (const d of [.25, 120, 7200, 1e9, 1e300]) {
    const P = E.agrSousPas(h, d);
    fondation(P.length <= A.sousPasMax && P.every(p => p.d > 0 && p.h >= 0 && p.h <= A.hMax + A.sousPasMax * A.pas),
      'agrSousPas : temps du domaine énorme, la boucle se termine et chaque sous-pas avance', [h, d, P.length]);
  }
  fondation(E.agrSousPas(0, 1e300).length === A.sousPasMax, 'agrSousPas : nombre de tours plafonné', E.agrSousPas(0, 1e300).length);
  fondation(E.agrBorne(1e300) === A.hMax && E.agrBorne(-1) === 0 && E.agrBorne(NaN) === 0 && E.agrBorne(Infinity) === 0 && E.agrBorne(4321.5) === 4321.5,
    'agrBorne : temps du domaine fini, de 0 à AGR.hMax', E.agrBorne(1e300));
  fondation(A.hMax * 1000 < Number.MAX_SAFE_INTEGER && (Math.floor(A.hMax / A.pas) + 1) * A.pas > A.hMax, 'AGR.hMax : le millième de seconde reste exact et la borne suivante se distingue', A.hMax);
  // l'absence : 8 h au plus à 25 %, soit deux années agricoles au plus ; jamais négative
  fondation(E.agrAbsence(3600) === 3600 * E.OFFLINE[1] && E.agrAbsence(10 * 3600) === E.OFFLINE[0] * 3600 * E.OFFLINE[1] && E.agrAbsence(1e9) === E.agrAbsence(8 * 3600),
    "agrAbsence : la règle OFFLINE", [E.agrAbsence(3600), E.agrAbsence(36000)]);
  fondation(E.agrAbsence(1e9) <= 2 * an && E.agrAbsence(-5) === 0 && E.agrAbsence(NaN) === 0 && E.agrAbsence(0) === 0,
    'agrAbsence : deux années agricoles au plus, jamais de temps négatif', E.agrAbsence(1e9));
  // un tic : AGR.gel secondes réelles de jeu actif au plus, le reste compte comme une absence
  for (const v of [1, 20]) for (const reel of [.25, 1, 60, 119.9, 120, 121, 300, 3600, 40000]) {
    const x = E.agrTic(reel * v, v), att = Math.min(reel, A.gel) * v;
    fondation(pres(x.actif, att) && pres(x.absence, E.agrAbsence(Math.max(0, reel - A.gel))), 'agrTic : jeu actif plafonné, reste en absence', [v, reel, x]);
    fondation(x.actif + x.absence <= reel * v + 1e-9, 'agrTic : jamais plus de temps que le tic n’en livre', [v, reel, x]);
  }
  fondation(E.agrTic(0, 1).actif === 0 && E.agrTic(-4, 1).actif === 0 && E.agrTic(NaN, 1).actif === 0 && E.agrTic(NaN, 1).absence === 0,
    'agrTic : un tic vide ou invalide ne livre rien', E.agrTic(NaN, 1));
  // l'accueil : aucune saute de saison, première année calée, mémoire recalée
  for (let k = 0; k < 200; k++) {
    const t = H() * 12 * an, cyc = k < 8 ? [0, 899.75, 900, 3599.9, 3600, 899.9996, 1799.99999, 1240.3095999999996][k] : H() * 3 * an, anT = E.agrAn(t);
    const mem = { friche: { m: 60, an: anT, prov: 0, n: 60 }, prairie: { m: 40, an: Math.max(0, anT - 1 - ent(3)), prov: 0, n: 38 }, mare: { m: 47.5, an: 0, prov: 2, n: null } };
    const a = { v: 1, t, cyc, dur: 0, m: {}, mem, pays: null, accueil: 0, h: 0, h0: 0 }, fige = JSON.stringify(a), x = E.agrAccueil(a, cyc), av = E.agrHorloge(cyc), ap = E.agrHorloge(x.h);
    fondation(JSON.stringify(a) === fige, 'agrAccueil : la partie reçue n’est pas modifiée', '');
    fondation(x.accueil === 1 && x.h === x.h0 && x.h >= 0 && x.h < an && ap.an === 1, 'agrAccueil : l’horloge démarre dans la première année', [cyc, x.h]);
    fondation(ap.saison === av.saison && Math.abs(ap.reste - av.reste) <= .001 + 1e-9 && ap.reste >= av.reste - 1e-9 && Math.abs(ap.part - av.part) < 2e-6 &&
      Math.abs(Math.round(x.h * 1000) - x.h * 1000) < 1e-6, 'agrAccueil : ni la saison ni l’heure du prochain changement ne sautent', [cyc, x.h]);
    fondation(E.agrAnnee(a) === anT && E.agrAnnee(Object.assign({}, a, x)) === 1, 'agrAnnee : année du temps enregistré avant l’accueil, année du domaine après', [t, x.h]);
    fondation(x.mem.friche.an === 1 && x.mem.prairie.an === Math.max(0, mem.prairie.an - anT + 1) && x.mem.prairie.an < 1 && x.mem.mare.an === 0,
      'agrAccueil : la mémoire est recalée sur les années du domaine', [anT, x.mem]);
    for (const b in mem) fondation(x.mem[b].m === mem[b].m && x.mem[b].prov === mem[b].prov && x.mem[b].n === mem[b].n, 'agrAccueil : le recalage ne touche qu’à l’année', b);
    // une hausse faite cette année reste une hausse de cette année ; une hausse plus ancienne laisse la place à la suivante
    const apres = Object.assign({}, a, x);
    fondation(E.agrMemoire(x.mem.friche, 90, 3600, E.agrAnnee(apres)).m === 60 && E.agrMemoire(mem.friche, 90, 3600, anT).m === 60, 'recalage : pas de seconde hausse dans la même année', anT);
    fondation(E.agrMemoire(x.mem.prairie, 90, 3600, E.agrAnnee(apres)).m === E.agrMemoire(mem.prairie, 90, 3600, anT).m && E.agrMemoire(x.mem.prairie, 90, 3600,
      1).m === 55, 'recalage : une hausse plus ancienne ne bloque rien', [anT, mem.prairie.an]);
    fondation(E.agrMemoire(x.mem.friche, 90, 3600, E.agrAn(x.h + an)).m === 75, 'recalage : la hausse redevient possible l’année suivante du domaine', x.h);
  }
  // l'interrupteur, dans le vrai js/jeu/etat.js : à 0 la saison du cycle (comme depuis toujours), à 1 celle du domaine
  const ete = E.SEASONS[1], aut = E.SEASONS[2];
  for (let k = 0; k < 120; k++) {
    const time = H() * 3 * an, h = H() * 9 * an, s0 = mesureJeu.saison(time, 0, h), s1 = mesureJeu.saison(time, 1, h), base = mesureJeu.saison(0, 0, 0);
    fondation(s0.id === E.seasonAt(time).id && s0.etat === s0.id, 'saison() du jeu, hameau non accueilli : la saison du cycle, quelle que soit l’horloge du domaine', [time, h, s0.id]);
    fondation(s1.id === E.seasonAt(h).id && s1.etat === s1.id, 'saison() du jeu, hameau accueilli : la saison du domaine, quel que soit le temps du cycle', [time, h, s1.id]);
    for (const [s, t] of [[s0, time], [s1, h]]) fondation(pareil(s.A, base.A * (E.seasonAt(t).rec || 1)) && pareil(s.C, base.C * (E.seasonAt(t).emerv || 1)),
      'rates() du jeu : récoltes et Émerveillement suivent la saison retenue', [time, h]);
    fondation(JSON.parse(s0.neuf).accueil === 0 && JSON.parse(s0.neuf).h === 0 && JSON.parse(s0.neuf).h0 === 0 && JSON.parse(s0.neuf).pays === null,
      'partie neuve : hameau non accueilli, horloge du domaine à l’arrêt, pas de note du pays', s0.neuf);
  }
  fondation(ete.rec > 1 && aut.emerv > 1, 'les saisons d’été et d’automne ont bien un effet à suivre', '');

  // la carte des territoires
  const C = E.CARTE, M = Object.keys(C.arpents), SAI = E.SEASONS.map(s => s.id);
  fondation(!E.carteControle(ORDER).length, 'carteControle : les données de la carte sont cohérentes', E.carteControle(ORDER));
  fondation(M.length === ORDER.length && ORDER.every(b => C.arpents[b] > 0), 'carte : une surface pour chacun des neuf milieux', M);
  const ordre = E.carteOrdre();
  fondation(ordre.length === ORDER.length && new Set(ordre).size === ORDER.length, 'carteOrdre : les neuf milieux, une fois chacun', ordre);
  for (const e of C.ecoulement) fondation(e.vers === C.cote || ordre.indexOf(e.de) < ordre.indexOf(e.vers), 'carteOrdre : l’amont vient avant l’aval', e);
  for (const b of M) {
    const V = E.carteVoisins(b), air = E.carteAir(b);
    fondation(V.length > 0 && pres(V.reduce((q, x) => q + x.part, 0), 1) && pres(air.reduce((q, x) => q + x.part, 0), 1), 'carteVoisins et carteAir : les parts des voisins font 1', [b, V]);
    for (const x of V) { fondation(E.carteVoisins(x.milieu).some(y => y.milieu === b && y.longueur === x.longueur) && E.carteLongueur(b, x.milieu) === x.longueur &&
      E.carteLongueur(x.milieu, b) === x.longueur, 'carteVoisins : le voisinage est réciproque', [b, x.milieu]);
      fondation(air.some(y => y.vers === x.milieu && y.part === x.part), 'carteAir : la voie aérienne retombe sur les voisins directs, au prorata des frontières', [b,
      x.milieu]); }
    fondation(air.length === V.length, 'carteAir : rien au-delà des voisins directs', [b, air]);
    for (const s of [null].concat(SAI)) {
      const P = E.carteAval(b, s), somme = P.reduce((q, x) => q + x.part, 0), att = b === 'mare' ? (s === null || s === 'automne' || s === 'hiver' ? .7 : 0) : 1;
      fondation(pres(somme, att) && somme <= 1 + 1e-9 && P.every(x => x.part > 0 && x.part <= 1),
        'carteAval : parts sortantes (1 partout, sauf la mare : 0,7 en automne et en hiver, rien sinon)', [b, s, somme]);
      for (const x of P) fondation(x.vers === C.cote ? b === 'marais' : E.carteAmont(x.vers, s).some(y => y.de === b && y.part === x.part), 'carteAmont : le miroir de carteAval', [b, s, x]);
    }
    // sans part fixée par la conception, la part est au prorata des frontières vers l'aval
    const libres = C.ecoulement.filter(e => e.de === b), tour = libres.reduce((q, e) => q + E.carteLongueur(e.de, e.vers), 0);
    if (!libres.some(e => e.part != null)) for (const e of libres) fondation(pres(E.carteAval(b).find(x => x.vers === e.vers).part, E.carteLongueur(e.de, e.vers) / tour),
      'carteAval : prorata des longueurs de frontière', e);
  }
  fondation(E.carteAval('prairie').find(x => x.vers === 'tourbiere').part === .1 && E.carteAval('prairie').find(x =>
    x.vers === 'ripisylve').part > E.carteLongueur('prairie', 'ripisylve') / (37.3 + 100),
    'carte : la part de la prairie vers la tourbière est réduite, le reste suit la rivière', E.carteAval('prairie'));
  fondation(!E.carteAval('tourbiere').some(x => x.vers !== 'marais') && E.carteAmont('tourbiere').length === 1,
    'carte : la tourbière ne reçoit que la prairie et ne coule que vers le marais', E.carteAmont('tourbiere'));
  // les contrôles voient-ils une faute ? (données faussées le temps de l'essai, puis remises)
  const fausser = (f, quoi, attendu) => { const copie = JSON.stringify(C); let K; try { f(); K = E.carteControle(ORDER); } finally { const o = JSON.parse(copie);
    for (const k in o) C[k] = o[k]; } fondation(K.some(t => t.indexOf(attendu) >= 0), 'carteControle voit : ' + quoi, K); };
  fausser(() => C.ecoulement.push({ de: 'marais', vers: 'montagne', sur: 'regle', part: 0 }), 'une boucle', 'boucle');
  fausser(() => { C.ecoulement.find(e => e.de === 'mare').part = 1.2; }, 'une part au-dessus de 1', 'part hors de 0 à 1');
  fausser(() => { C.ecoulement.find(e => e.de === 'prairie' && e.vers === 'tourbiere').part = -.2; }, 'une part négative', 'part hors de 0 à 1');
  fausser(() => { C.ecoulement.splice(C.ecoulement.findIndex(e => e.de === 'foret' && e.vers === 'marais'), 1); }, 'une frontière sans sens', 'frontière sans sens');
  fausser(() => C.ecoulement.push({ de: 'ripisylve', vers: 'foret', sur: 'relief' }), 'une frontière orientée deux fois', 'orientée plusieurs fois');
  fausser(() => C.ecoulement.push({ de: 'friche', vers: 'marais', sur: 'relief' }), 'une arête sans frontière', 'sans frontière');
  fausser(() => { delete C.arpents.bocage; }, 'un milieu sans surface', 'surface absente');
  fausser(() => { C.frontieres.push(['mare', 'prairie', 3]); }, 'une frontière en double', 'en double');
  fondation(!E.carteControle(ORDER).length && E.carteOrdre().join() === ordre.join(), 'carte : les données sont remises en place après les essais de faute', '');

  // la note du pays
  const tout = v => Object.fromEntries(ORDER.map(b => [b, v])), total = M.reduce((q, b) => q + C.arpents[b], 0);
  fondation(E.agrPays(tout(100)) === 100 && E.agrPays(tout(0)) === 0 && E.agrPays({}) === 0 && E.agrPays(null) === 0 && E.agrPays(tout(null)) === 0,
    'agrPays : 100 quand tout vaut 100, 0 quand rien n’est noté', [E.agrPays(tout(100)), E.agrPays({})]);
  fondation(E.agrPays(tout(250)) === 100 && E.agrPays(tout(-5)) === 0 && E.agrPays(tout(NaN)) === 0, 'agrPays : une note hors de 0 à 100 ne fait pas sortir le pays de 0 à 100', '');
  for (const b of ORDER) fondation(E.agrPays({ [b]: 100 }) === Math.round(1000 * C.arpents[b] / total) / 10,
    'agrPays : un milieu pèse ses arpents, un milieu fermé compte zéro', [b, E.agrPays({ [b]: 100 })]);
  for (let k = 0; k < 200; k++) {
    const N = {}; let s = 0; for (const b of ORDER) if (H() < .7) { N[b] = H() < .15 ? null : H() * 100; s += (N[b] || 0) * C.arpents[b]; }
    const p = E.agrPays(N), b = un(ORDER), plus = Object.assign({}, N, { [b]: Math.min(100, (N[b] || 0) + 10) });
    fondation(p === Math.round(s / total * 10) / 10 && p >= 0 && p <= 100, 'agrPays : moyenne pondérée par les arpents, au dixième', [N, p]);
    fondation(E.agrPays(plus) >= p, 'agrPays : une meilleure note ne fait jamais baisser le pays', [N, b]);
  }
}

// ---------- 8. le domaine ----------
// Tout est joué dans la version livrée (DOMAINE.version), puis dans l'autre : les deux doivent être saines. Les règles sont remises comme elles étaient à la fin.
// Le foncier est fermé ici : ses achats ont leur part de la sauvegarde (agr.parc, tests/cadastre.js) et leurs mesures (tests/foncier.js, tools/parcelles.js).
E.FONCIER.ouvert = 0;
let nbDom = 0; const nbAvant = nbComp, vDom = E.DOMAINE.version; // les comparaisons faites ici sont comptées à part
for (const V of [vDom, 3 - vDom, vDom]) {
  E.domVersion(V); if (V === vDom && nbDom) break;
  const X = E.DOMAINE, dire = (ok, quoi, detail) => { nbDom++; if (!ok) { console.error(`\nÉCART SUR LE DOMAINE\n  contrôle : ${quoi}\n  détail   : ${JSON.stringify(detail)}`); process.exit(1); } };
  const R = rng(20261229), ent8 = n => Math.floor(R() * n), un8 = a => a[ent8(a.length)], rang = E.domRang, cp = x => JSON.parse(JSON.stringify(x));
  const nouveau = (m, h, mode) => { const A = { accueil: 1, h: h || 0, h0: 0, mem: Object.fromEntries(ORDER.map(b => [b, { m: m == null ? R() * 100 : m, an: 0, prov: 0, n: 50 }])) }; A.dom = E.domNeuf(A.mem, mode || 'equilibre', A.h); return A; };
  const vivre = (A, C, d) => { const L = E.domAvance(A, C, A.h, A.h + d); A.h += d; return L; };
  const agit = (A, C) => { const b = un8(X.terres), M = Object.keys(X.methodes).filter(m => X.methodes[m].b === b);
    const a = un8([{ t: 'regler', b, met: un8(M), cr: ent8(6), ja: ent8(3) }, { t: 'regler', b, met: un8(M), cr: 1 + ent8(4) }, { t: 'regler', b, met: '' }, { t: 'batir', b, quoi: un8(V > 1 ? Object.keys(X.amenagements).filter(k => X.amenagements[k].terres.includes(b)) : ['bande', 'curage']) }, { t: 'monter' }, { t: 'monter' }, { t: 'savoir', id: un8(Object.keys(X.savoirs)) },
      { t: 'repondre', id: un8(Object.keys(X.reponses)), ap: un8(['rien', 'curer', 'amont', 'cueillette', 'emprises'].concat(V > 1 ? ['couloirs', 'methode', 'chiens', 'berger', 'troupeau', 'progressive'] : [])) }, { t: un8(['descendre', 'dormir', 'reveiller', 'reveiller', 'inconnu']) }, { t: 'regler', b, met: 'x', cr: NaN }, { t: 'regler', b: 'foret', cr: 1 }]); return [a, E.domAgir(A, C, a)]; };
  const sain = (A, C, quoi) => {
    const D = A.dom, mauvais = []; (function voir(x, ch) { for (const k in x) { const v = x[k]; if (typeof v === 'number') { if (!Number.isFinite(v) || v < 0) mauvais.push(ch + k); } else if (v && typeof v === 'object') voir(v, ch + k + '.'); } })(D, '');
    dire(!mauvais.length, quoi + ' : des nombres finis et positifs', mauvais);
    for (const b in D.mil) for (const k in D.mil[b]) if (k !== 'vase') dire(D.mil[b][k] <= 100, quoi + ' : jauges et charges de 0 à 100', [b, k, D.mil[b][k]]);
    for (const b of X.terres) dire(D.terres[b].cr + (D.terres[b].ja || 0) <= E.domPlace(D.terres[b], b, D.terres[b].met), quoi + ' : jamais plus de crans que de place', D.terres[b]);
    const F = E.domFertilite(A).total, f = E.domFacteurs(A, C), P = X.fertilite; dire(F >= 1 && F <= 1 + P.niveau * (X.niveaux - 1) + X.niveaux / X.niveauxPrevus + 1e-9, quoi + ' : Fertilité de 1 à 1,8 (2,75 en version 2)', F);
    if (f) for (const b in f.seve) dire(f.seve[b] >= (C.mode === 'paisible' ? 1 : .8) && f.seve[b] <= 1.5, quoi + ' : facteur de sève', [b, f.seve[b], C.mode]); else dire(D.dort > 1, quoi + ' : pas de facteur seulement en sommeil', D.dort);
    if (V > 1) { // l'enregistrement en deux parts : un domaine que la version 1 sait lire, et le reste ; recollés, rien n'a bougé
      const tri = x => JSON.stringify(Object.assign({}, x, { sav: x.sav.slice().sort(), si: Object.fromEntries(Object.entries(x.si).sort((p, q) => p[0] < q[0] ? -1 : 1)) })), S = E.domSepare(D), av = tri(D); // l'ordre des situations et des savoirs ne compte pas dire(JSON.stringify(S).length + 200 < 4000, quoi + ' : les deux parts tiennent dans le bagage d’une version antérieure', JSON.stringify(S).length);
      dire(tri(E.domRepare(cp(S.dom), A.mem, C.mode, A.h, cp(S.suite))) === av, quoi + ' : domSepare() puis domRepare() rendent le même domaine', [av, E.domRepare(cp(S.dom), A.mem, C.mode, A.h, cp(S.suite))]);
      E.domVersion(1); const u = JSON.stringify(E.domRepare(cp(S.dom), A.mem, C.mode, A.h)); E.domVersion(2); dire(u === JSON.stringify(S.dom), quoi + ' : la part lue par la version 1 est un domaine de version 1, sans rien à corriger', [u, S.dom]);
      dire(D.terres.tourbiere.tb <= (A.tb == null ? 100 : A.tb), quoi + ' : la tourbe ne remonte jamais', [A.tb, D.terres.tourbiere.tb]); A.tb = D.terres.tourbiere.tb;
    } else dire(JSON.stringify(D).length + 200 < 4000, quoi + ' : le domaine tient dans le bagage d’une version antérieure', JSON.stringify(D).length);
    dire(JSON.stringify(E.domRepare(cp(D), A.mem, C.mode, A.h)) === JSON.stringify(D), quoi + ' : relu tel quel dans une sauvegarde', [E.domRepare(cp(D), A.mem, C.mode, A.h), D]);
  };
  // sans hameau, ou en sommeil : bit pour bit le calcul d'avant ; accueilli à l'instant : aussi
  L.slice(0, 200).forEach((p, i) => {
    const A = nouveau(null, 900 * ent8(9) + 5), base = mesureJeu(p).r, e = Object.assign(decrire(p), { saison: E.seasonAt(A.h).id }), pur = E.production(CAT, e);
    dire(E.domFacteurs({ accueil: 0, dom: null }, { ouverts: p.unl, mode: p.mode }) === null && E.domFertilite({ accueil: 0, dom: null }).total === 1 && E.domFertilite(null).total === 1, 'hameau non accueilli : aucun facteur, Fertilité 1', '');
    memes(p, 'rates() du jeu, hameau non accueilli', mesureJeu.domaine(p, '{"accueil":0,"dom":null}').r, base, TOUT);
    memes(p, 'rates() du jeu, hameau accueilli à l’instant', mesureJeu.domaine(p, JSON.stringify(A)).r, pur, TOUT);
    A.dom.vit = 1; A.dom.dort = 2 + i % 2; memes(p, 'rates() du jeu, domaine en sommeil', mesureJeu.domaine(p, JSON.stringify(A)).r, pur, TOUT); dire(E.domFertilite(A).total === 1, 'sommeil : Fertilité 1', '');
    A.dom.dort = i % 2; const g = mesureJeu.domaine(p, JSON.stringify(A)), att = E.production(CAT, e, E.domFacteurs(A, { ouverts: p.unl, mode: p.mode }), { detail: true });
    memes(p, 'rates() du jeu avec un domaine contre production() et ses facteurs', g.r, att, TOUT); for (const id in att.parEspece) dire(pareil(g.detail[id].S, att.parEspece[id].S), 'prodDetail() du jeu avec un domaine', id);
    for (const k of ['A', 'C', 'R']) if (!pareil(g.r[k], pur[k])) ecart(p, 'le domaine ne touche qu’à la sève', k, g.r[k], pur[k]);
  });
  // le même temps, découpé autrement, donne le même domaine
  for (let k = 0; k < 12; k++) {
    const A = nouveau(null, k % 2 ? 1234.5 : 0), C = { ouverts: ORDER, mode: un8(MODES), humus: 1e9, recoltes: 1e9 }; for (let i = 0; i < 6; i++) agit(A, C); const B = cp(A), Z = cp(A), h0 = A.h, d = 4500.75;
    vivre(A, C, d); for (let h = h0; h < h0 + d - 1e-9;) { const p = Math.min(5, h0 + d - h); E.domAvance(B, C, h, h + p); h += p; B.h = h; } for (let h = h0; h < h0 + d - 1e-9;) { const p = Math.min(.25 + R(), h0 + d - h); E.domAvance(Z, C, h, h + p); h += p; }
    dire(JSON.stringify(A.dom) === JSON.stringify(B.dom) && JSON.stringify(A.dom) === JSON.stringify(Z.dom), 'domAvance : un gros tic, des tics de 5 s (×20) ou d’un quart de seconde donnent le même domaine', k);
  }
  // parties de domaine tirées au hasard
  for (let k = 0; k < 40; k++) {
    const C = { ouverts: k % 5 ? ORDER : ORDER.slice(0, 1 + ent8(4)), mode: MODES[k % 3], humus: k % 4 ? 1e9 : 10, recoltes: 1e9 }, A = nouveau(k % 7 ? null : 0, 0, C.mode); if (V > 1 && k % 3) { A.dom.niv = 4 + k % 3; A.dom.viv = 300; } // la moitié haute des niveaux, sans attendre des années
    for (let i = 0; i < 40; i++) {
      const [a, x] = agit(A, C); dire(x.ok === true || (x.ok === false && (!!D.domaine.refus[x.raison] || (V > 1 && !!x.raison))), 'domAgir : permis, ou refusé avec une raison qui a son texte', [a, x]);
      const fige = JSON.stringify(A); if (i % 10 === 0) { E.domPrevoir(A, C, .5); E.domApercu(A, C, { t: 'regler', b: 'friche', cr: 2 }); E.domCausesCharge(A, C, 'mare', 'ph'); E.domGrandeurs(A, C); E.domCroissance(A, C); dire(JSON.stringify(A) === fige, 'prévoir, essayer et expliquer ne modifient rien', i); }
      if (i % 8 === 7) { // absence : rien ne descend d'un état, aucune situation n'avance, la mare ne se trouble pas
        const g = E.domGrandeurs(A, C), si = cp(A.dom.si), tr = A.dom.tr, tb0 = JSON.stringify(V > 1 && A.dom.terres.tourbiere.tb); vivre(A, Object.assign({ absent: true }, C), 7200 * R()); const q = E.domGrandeurs(A, C);
        if (A.dom.dort < 2) for (const c in g) dire(rang(q[c]) <= rang(g[c]), 'absence : aucune grandeur ne descend d’un état', [c, g[c], q[c], A.dom.dort]);
        for (const id in A.dom.si) dire(si[id] && A.dom.si[id].p <= si[id].p, 'absence : aucune situation n’avance', [id, si, A.dom.si]); dire(A.dom.tr <= tr, 'absence : la mare ne se trouble pas', ''); dire(tb0 === JSON.stringify(V > 1 && A.dom.terres.tourbiere.tb), 'absence : la tourbe ne part pas', tb0);
      } else vivre(A, C, 900 * R() * (i % 3 ? 1 : 5));
      sain(A, C, `domaine tiré n° ${k}, pas ${i}`);
    }
  }
  // sauvegardes abîmées : un domaine sain, jamais une erreur
  for (const x of [null, 7, 'texte', [], {}, { niv: 99, viv: -3, vit: NaN, sav: ['x', 'rotation', 'rotation'], terres: { friche: { met: 'friche-agro', cr: 9, ja: 9, dep: 1e99 }, prairie: 5 }, mil: { mare: { sol: 1e9, az: 'a' } }, si: { algues: { p: 500, ap: 'x' }, autre: { p: 5 } }, an: { n: 1e9, so: 1e99 }, bil: [null, { e: 1e9, an: -4 }, 3] }]) {
    const A = { accueil: 1, h: 5000, mem: {}, dom: null }; A.dom = E.domRepare(x, A.mem, 'equilibre', A.h); sain(A, { ouverts: ORDER, mode: 'equilibre' }, 'domaine illisible'); vivre(A, { ouverts: ORDER, mode: 'equilibre' }, 8000); sain(A, { ouverts: ORDER, mode: 'equilibre' }, 'domaine illisible, deux ans après');
  }
  // les données : un texte pour chaque méthode, aménagement, savoir et situation ; chaque fait a son énoncé, sa source et son lien
  const T = D.domaine; for (const [k, l] of [['methodes', X.methodes], ['amenagements', X.amenagements], ['savoirs', X.savoirs], ['familles', X.familles]]) if (V === 1 && Object.keys(l).some(x => !(x in T[k])) || V === 1 && Object.keys(T[k]).some(x => !(x in l) && !(x in E.DOMAINE_2[k]))) dire(false, 'js/data.js et js/economy.js nomment les mêmes ' + k, [Object.keys(l), Object.keys(T[k])]);
  JSON.stringify(T, (k, v) => { if (k === 'faits') for (const f of v) dire(f.t && f.src && /^https:\/\/\S+$/.test(f.lien) && ['etude', 'synthese', 'source'].includes(f.preuve), 'un fait affichable a sa source et son lien', f); return v; });
}

nbDom += nbComp - nbAvant; nbComp = nbAvant;

// la couverture annoncée est-elle bien là ?
const trous = [];
SAVOIRS.forEach(id => { if (!vu.savoirAvec[id]) trous.push('aucune partie avec le savoir ' + id); if (!vu.savoirSans[id]) trous.push('aucune partie sans le savoir ' + id); });
E.SEASONS.forEach(s => { if (!vu.saison[s.id]) trous.push('saison jamais tirée : ' + s.id); });
MODES.forEach(m => { if (!vu.mode[m]) trous.push('mode jamais tiré : ' + m); });
for (let n = 1; n <= ORDER.length; n++) if (!vu.milieux[n]) trous.push(`aucune partie à ${n} milieu(x)`);
for (const k of ['ravageur', 'bascule', 'effets', 'monoculture', 'debut', 'fin', 'offerts', 'pertes']) if (vu[k] < 10) trous.push(`moins de 10 parties pour : ${k} (${vu[k]})`);
for (const k of ['parties', 'partiesEgalJeu', 'partiesEcart', 'simulate', 'simulateEgalJeu', 'facteurs']) if (bilan[k] < 20) trous.push(`moins de 20 comparaisons pour : ${k} (${bilan[k]})`);
if (trous.length) { console.error('Couverture insuffisante :\n  ' + trous.join('\n  ')); process.exit(1); }

console.log(`Parité de la production : ${L.length} parties (graine fixe), ${nbComp} grandeurs comparées bit pour bit, aucun écart.`);
console.log(`  jeu (js/jeu/etat.js) contre production() : ${bilan.jeu} parties ; règle d'avant l'unification : ${L.length} parties, avec et sans l'écart de parties.js.`);
console.log(`  tools/parties.js contre production() : ${bilan.parties} parties ; identique au jeu sur ${bilan.partiesEgalJeu} ; ` +
  `écart nommé (animauxHorsMilieu) visible sur ${bilan.partiesEcart}, ${(bilan.ecartMax * 100).toFixed(2).replace('.', ',')} % au plus.`);
console.log(`  tools/simulate.js contre production() : ${bilan.simulate} parties ; identique au jeu sur ${bilan.simulateEgalJeu} parties simples.`);
console.log(`  facteurs par milieu : 1 par défaut sur ${L.length} parties ; effet limité à leur milieu et à leur grandeur sur ${bilan.facteurs} ; ` +
  `valeurs invalides ramenées à 1 sur ${bilan.bornes}.`);
console.log(`  référence figée (tools/parite-reference.json) : ${REF.parties.length} parties, ${nbRef} grandeurs identiques à la décimale, dans le jeu et dans production().`);
console.log(`  horloge du domaine, carte des territoires et note du pays : ${nbFond} contrôles (les deux positions de l'interrupteur ` +
  `dans js/jeu/etat.js, graphe d'écoulement sans boucle sur ${E.CARTE.ecoulement.length} arêtes), aucun écart.`);
console.log(`  couverture : ${vu.debut} débuts, ${vu.fin} fins de partie, ${vu.monoculture} monocultures, ${vu.ravageur} ravageurs, ` +
  `${vu.bascule} milieux basculés, ${vu.effets} effets temporaires, ${vu.offerts} avec pieds offerts, ${vu.pertes} avec pieds perdus au placement.`);
console.log(`  domaine (dom…, js/economy.js) : ${nbDom} contrôles, versions 1 et 2 (sans hameau et en sommeil : bit pour bit la production d'avant ; mêmes résultats quel que soit le découpage du temps ; bornes, absence, relecture), aucun écart.`);
