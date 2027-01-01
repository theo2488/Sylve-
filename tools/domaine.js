#!/usr/bin/env node
// Sylve : simulation du domaine (phase agraire, version 1), dans le VRAI module (dom… de js/economy.js), sans prototype ni règle recopiée.
// Six façons de conduire le domaine × quatre héritages × des années agricoles (une année = une heure de jeu actif), puis des essais ciblés.
// L'effet à l'échelle des parties (Humus, sève, classement) est mesuré par tools/parties.js --domaine, avec les mêmes stratégies.
// Utilisation : node tools/domaine.js [années = 12, ou 24 en version 2] [--version 2] [--detail] [--controle]
//   --version 2 : les règles des neuf territoires et des niveaux 1 à 6 (DOMAINE_2), sans toucher à l'interrupteur du jeu ; ses objectifs sont OBJECTIFS_2 ;
//   --surface 1.5 : essaie des milieux 1,5 fois plus grands (CARTE.arpents), pour savoir si l'équilibre tient quand la carte change ;
//   --controle : sort en erreur si un des objectifs d'équilibrage n'est plus tenu (liste OBJECTIFS, en bas du fichier).
'use strict';
global.window = globalThis;
require('../js/data.js'); require('../js/economy.js');
window.SYLVE_ECO.FONCIER.ouvert = 0; // le domaine seul : avec les ouvrages et les parcelles, voir tools/parcelles.js
const D = window.SYLVE, E = window.SYLVE_ECO, V2 = process.argv.includes('--version') ? E.domVersion(+process.argv[process.argv.indexOf('--version') + 1]) > 1 : E.DOMAINE.version > 1, X = E.DOMAINE, ORDER = D.biomes.map(b => b.id), AN = E.AGR.an, SAISON = E.SEASON_T;
if (process.argv.includes('--surface')) for (const b in E.CARTE.arpents) E.CARTE.arpents[b] *= +process.argv[process.argv.indexOf('--surface') + 1];
// Part réelle de chaque milieu dans la sève d'une fin de partie (mesure du 28 décembre 2026) : sert à résumer neuf facteurs en un seul nombre.
const POIDS = { friche: .0003, prairie: .001, mare: .0028, bocage: .0099, foret: .0238, ripisylve: .0577, montagne: .3912, tourbiere: .1445, marais: .3688 };
// Mémoire uniforme donnant un socle voulu (socle = 15 + 0,7 × mémoire).
const HERITAGES = { 'Très bon': 95, Moyen: 64, 'Médiocre': 39, Mauvais: 21 };
const memoire = m => Object.fromEntries(ORDER.map(b => [b, { m, an: 0, prov: 0, n: m }]));
const copie = A => ({ accueil: A.accueil, h: A.h, mem: A.mem, dom: JSON.parse(JSON.stringify(A.dom)) });

// ---------- stratégies ----------
// Une stratégie choisit une méthode par territoire, puis l'emprise : la plus petite qui couvre les besoins et la réserve du niveau suivant
// (« au plus juste »), ou la plus grande récolte possible (« au maximum »). Elle est consultée au début de chaque saison.
const cle = (A, b) => { const x = A.dom.mil[b], c = X.methodes[b + '-trad'].cle; return c[0] * x.sol + c[1] * x.aux + c[2] * x.eau; };
const sait = (A, b) => { const m = X.methodes[b + '-agro']; return !!m && A.dom.sav.includes(m.savoir); };
const STRATEGIES = {
  aucune: { nom: 'Aucune pratique', choix: null },
  intmax: { nom: 'Intensif, au maximum', choix: (A, b) => b + '-int', max: true },
  int: { nom: 'Intensif, au plus juste', choix: (A, b) => b + '-int' },
  trad: { nom: 'Traditionnel', choix: (A, b) => b + '-trad' },
  agro: { nom: 'Agroécologique', choix: (A, b) => sait(A, b) ? b + '-agro' : b === 'tourbiere' ? '' : b + '-trad', savoirs: true }, // la tourbière attend son savoir : jamais d'extraction
  // mixte : intensif là où la terre est pauvre (jamais de digue ni de drain), agroécologique là où elle est bonne, traditionnel ailleurs et à la mare ; bandes, curage, et bras libres à l'entretien
  mixte: { nom: 'Mixte', choix: (A, b) => b === 'mare' ? 'mare-trad' : b === 'tourbiere' ? (sait(A, b) ? b + '-agro' : '') : b === 'marais' ? b + (sait(A, b) ? '-agro' : '-trad') : cle(A, b) < 50 ? b + '-int' : sait(A, b) ? b + '-agro' : b + '-trad', savoirs: true, soins: true }
};
// Récolte annuelle, produits et bras demandés d'un plan { b: [méthode, crans, jachère] } essayé sur une copie.
function essai(A, C, plan) {
  const Y = copie(A); for (const b in plan) E.domAgir(Y, C, { t: 'regler', b, met: plan[b][0], cr: plan[b][1], ja: plan[b][2] || 0 });
  const T = E.domTravail(Y.dom, C, Y.h), N = E.domHameau(Y.dom, C, Y.h, T); return { v: N.total, n: N.produits, bras: Math.max(...T.dem), dispo: T.bras };
}
// Version 2 : neuf territoires, donc un plan construit cran par cran (toujours celui qui aide le plus), puis élagué. Même but que la recherche complète de la version 1 :
// couvrir les besoins, la réserve et la variété du niveau suivant avec le moins de terres, sans demander plus de bras qu'il n'y en a.
function conduire2(A, C, S, note) {
  const P = A.dom, H = X.hameau[P.niv], V = P.niv < X.niveaux ? X.hameau[P.niv + 1] : null; if (!S.choix) return;
  if (S.savoirs) for (const id in X.savoirs) if (!P.sav.includes(id)) { const r = E.domAgir(A, C, { t: 'savoir', id }); if (r.ok && note) { note('savoir', r.humus); C.humus -= C.humus < 1e9 ? r.humus : 0; } }
  const met = {}, terres = X.terres.filter(b => C.ouverts.includes(b) && !(X.ouvre[b] > P.niv) && (met[b] = S.choix(A, b))), n = {}; for (const b of terres) n[b] = 0;
  const dot = V ? Math.max(0, X.dot * V.vivres * 1.1 - P.viv) : 0, cible = H.vivres * 1.1 + dot / 2, variete = Math.min(terres.length, V ? V.variete : H.variete), faut = V ? Math.min(terres.length, X.croissance[P.niv].terres) : 0;
  const note1 = c => { if (terres.some(b => c[b] > E.domPlace(P.terres[b], b, met[b]))) return -1e9; const plan = {}; for (const b of X.terres) plan[b] = [c[b] ? met[b] : '', c[b] || 0]; const r = essai(A, C, plan), trop = Math.max(0, r.bras - r.dispo), nb = terres.filter(b => c[b]).length, so = terres.reduce((q, b) => q + c[b], 0);
    return S.max ? r.v + 20 * Math.min(r.n, variete) + 20 * Math.min(nb, faut) : 1000 * Math.min(1, r.v / cible) + 300 * Math.min(1, r.n / variete) + (faut ? 300 * Math.min(1, nb / faut) : 0) - so * 2 - trop * 5; };
  let s = note1(n); for (;;) { let best = null, bs = s + 1e-9; for (const b of terres) for (const d of [1, 2]) if (n[b] + d <= X.crans[b]) { const x = note1(Object.assign({}, n, { [b]: n[b] + d })); if (x > bs) { bs = x; best = [b, d]; } } if (!best) break; n[best[0]] += best[1]; s = bs; }
  for (const b of terres) while (n[b] > 0) { const x = note1(Object.assign({}, n, { [b]: n[b] - 1 })); if (x <= s) break; n[b]--; s = x; }
  const plan = {}; for (const b of X.terres) plan[b] = [n[b] ? met[b] : '', n[b] || 0, 0];
  if (S.soins) {
    for (let k = 0; k < 3; k++) for (const b of ['friche'].concat(terres)) { if (!n[b] && b !== 'friche') continue; const q = plan[b].slice(), i = b === 'friche' ? 2 : 1; if (q[1] + q[2] >= Math.min(3, X.crans[b]) || (i === 1 && /-int$/.test(q[0]))) continue; q[i]++; const r = essai(A, C, Object.assign({}, plan, { [b]: q })); if (r.bras <= r.dispo) plan[b] = q; }
    for (const [b, quoi] of [['friche', 'bande'], ['prairie', 'bande'], ['bocage', 'talus'], ['foret', 'couloirs'], ['montagne', 'chiens']]) if (n[b] && P.viv > X.amenagements[quoi].vivres + dot + H.vivres / 2) E.domAgir(A, C, { t: 'batir', b, quoi });
  }
  for (const b of X.terres) E.domAgir(A, C, { t: 'regler', b, met: plan[b][0], cr: plan[b][1], ja: plan[b][2] });
  if (P.si.algues && S.soins) E.domAgir(A, C, { t: 'repondre', id: 'algues', ap: 'curer' });
  E.domAgir(A, C, { t: 'monter' });
}
function conduire(A, C, S, note) {
  if (X.version > 1) return conduire2(A, C, S, note);
  const P = A.dom, H = X.hameau[P.niv], V = X.hameau[P.niv + 1]; if (!S.choix) return;
  if (S.savoirs && P.niv >= 2) for (const id in X.savoirs) if (!P.sav.includes(id)) { const r = E.domAgir(A, C, { t: 'savoir', id }); if (r.ok && note) note('savoir', r.humus); }
  const terres = X.terres.filter(b => C.ouverts.includes(b)), met = {}; for (const b of terres) met[b] = S.choix(A, b);
  const dot = V && P.niv < X.niveaux ? Math.max(0, X.dot * V.vivres * 1.1 - P.viv) : 0, cible = H.vivres * 1.1 + dot, var2 = Math.min(terres.length, V ? V.variete : H.variete);
  let best = null, bs = -1e9; const g = [0, 1, 2, 3, 4];
  for (const f of g) for (const p of g) for (const m of g) {
    const c = { friche: f, prairie: p, mare: m }; if (terres.some(b => c[b] > X.crans[b]) || ['friche', 'prairie', 'mare'].some(b => c[b] && !terres.includes(b))) continue;
    const plan = {}; for (const b of terres) plan[b] = [met[b], c[b]]; const r = essai(A, C, plan), trop = Math.max(0, r.bras - r.dispo);
    const s = S.max ? r.v + 20 * Math.min(r.n, var2) : 1000 * Math.min(1, r.v / cible) + 300 * Math.min(1, r.n / var2) - (f + p + m) * 2 - trop * 5; if (s > bs) { bs = s; best = plan; }
  }
  if (S.soins) {
    // bras libres : jachère sur la friche, puis entretien de la prairie et de la mare, jusqu'à trois crans travaillés sans méthode intensive
    for (const [b, k] of [['friche', 2], ['prairie', 1], ['mare', 1], ['friche', 2], ['prairie', 1]]) { if (!best[b]) continue; const q = best[b].slice(); q[2] = q[2] || 0; if (q[1] + q[2] >= 3 || (k === 1 && /-int$/.test(q[0]))) continue; q[k]++; const r = essai(A, C, Object.assign({}, best, { [b]: q })); if (r.bras <= r.dispo) best[b] = q; }
    for (const b of ['friche', 'prairie']) if (P.viv > X.amenagements.bande.vivres + dot) E.domAgir(A, C, { t: 'batir', b, quoi: 'bande' });
  }
  for (const b in best) E.domAgir(A, C, { t: 'regler', b, met: best[b][0], cr: best[b][1], ja: best[b][2] || 0 });
  if (P.si.algues && S.soins) E.domAgir(A, C, { t: 'repondre', id: 'algues', ap: 'curer' });
  E.domAgir(A, C, { t: 'monter' });
}
// Facteur de sève résumé (pondéré par la part de chaque milieu en fin de partie).
const facteur = (A, C) => { const f = E.domFacteurs(A, C); return f ? ORDER.reduce((q, b) => q + POIDS[b] * (f.seve[b] == null ? 1 : f.seve[b]), 0) : 1; };
// Fait vivre un domaine seul pendant « ans » années. o : { mode, ouverts, rattrape (points de mémoire par an), alea }.
function domaineSeul(cleS, mem, ans, o) {
  o = o || {}; const S = STRATEGIES[cleS], A = { accueil: 1, h: 0, mem: memoire(mem), dom: null }, C = { ouverts: o.ouverts || ORDER, mode: o.mode || 'equilibre', humus: 0, recoltes: 1e9 }, L = [];
  A.dom = E.domNeuf(A.mem, C.mode, 0); let M = mem;
  for (let an = 1; an <= ans; an++) {
    if (o.rattrape && an > 1) { M = Math.min(95, M + o.rattrape); A.mem = memoire(Math.max(M, mem)); }
    C.humus = an >= 3 ? 1e9 : 0; const moy = { fs: 0, fe: 0 };
    for (let s = 0; s < 4; s++) { conduire(A, C, S); E.domAvance(A, C, A.h, A.h + SAISON); A.h += SAISON; moy.fs += facteur(A, C) / 4; moy.fe += E.domFertilite(A).total / 4; }
    const b = A.dom.bil[A.dom.bil.length - 1], f = E.domFacteurs(A, C).seve; L.push(Object.assign({}, b, { niv: A.dom.niv, fs: moy.fs, fe: moy.fe, val: moy.fs * moy.fe, tr: A.dom.tr, ph: A.dom.mil.mare.ph, az: A.dom.mil.mare.az, solF: A.dom.mil.friche.sol, min: Math.min(...Object.values(f)), max: Math.max(...Object.values(f)),
      plan: X.terres.map(q => { const t = A.dom.terres[q]; return (t.met || '·').replace(q + '-', '') + t.cr + (t.ja ? '+j' + t.ja : ''); }).join(' ') }));
  }
  return { A, C, L };
}
module.exports = { STRATEGIES, HERITAGES, POIDS, memoire, conduire, domaineSeul, facteur, essai };

if (require.main === module && V2) version2(); else if (require.main === module) {
  const N = +process.argv.slice(2).find((a, i, L) => /^\d+$/.test(a) && !/^--(version|surface)$/.test(L[i - 1])) || 12, moy = (L, a, b, k) => { const x = L.slice(a - 1, b); return x.length ? x.reduce((q, y) => q + y[k], 0) / x.length : null; }, f = (x, d) => x == null ? '—' : x.toFixed(d || 0).replace('.', ',');
  const table = L => { const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join(''))); };
  const R = {}, T = [['Héritage', 'Stratégie', 'Niveau an 3/6/' + N, 'Niveau 2, 3', 'État 1-3', '4-6', '7-' + N, 'Récolte 1-3', '4-6', '7-' + N, 'Valeur 1-3', '4-6', '7-' + N, 'Années bonnes', 'Perdu', 'Sève min', 'max', 'Mare trouble', 'Sol friche', 'Dernier plan']];
  for (const h in HERITAGES) for (const s in STRATEGIES) {
    const { L } = domaineSeul(s, HERITAGES[h], N), an = n => { const i = L.findIndex(x => x.niv >= n); return i < 0 ? '—' : i + 1; }, r = R[h + '/' + s] = { v1: moy(L, 1, 3, 'val'), v2: moy(L, 4, 6, 'val'), v3: moy(L, 7, N, 'val'), p1: moy(L, 1, 3, 'pr'), e3: moy(L, 7, N, 'e'), n3: an(3), L };
    T.push([h, STRATEGIES[s].nom, [3, 6, N].map(a => L[Math.min(a, N) - 1].niv).join('/'), an(2) + ', ' + r.n3, f(moy(L, 1, 3, 'e')), f(moy(L, 4, 6, 'e')), f(r.e3), f(r.p1), f(moy(L, 4, 6, 'pr')), f(moy(L, 7, N, 'pr')), f(r.v1, 2), f(r.v2, 2), f(r.v3, 2), L.filter(x => x.e >= 75).length, f(100 * L.reduce((q, x) => q + x.pe, 0) / (L.reduce((q, x) => q + x.pr, 0) || 1)) + ' %', f(Math.min(...L.map(x => x.min)), 2), f(Math.max(...L.map(x => x.max)), 2), (L.findIndex(x => x.tr) + 1) || '—', f(L[N - 1].solF), L[N - 1].plan]);
    if (process.argv.includes('--detail')) { console.log('\n' + h + ', ' + STRATEGIES[s].nom); table([['an', 'niv', 'récolte', 'perdu', 'sout', 'appro', 'régul', 'cult', 'ÉTAT', 'sève', 'fert', 'ph mare', 'az mare', 'sol friche', 'plan']].concat(L.map(x => [x.an, x.niv, f(x.pr), f(x.pe), f(x.so), f(x.ap), f(x.re), f(x.cu), f(x.e), f(x.fs, 2), f(x.fe, 2), f(x.ph), f(x.az), f(x.solF), x.plan]))); }
  }
  console.log(`\nDomaine seul, ${N} années, héritage figé. Valeur = Fertilité × facteur de sève pondéré (1 : sans domaine). Récolte en Vivres par an.\n`); table(T);
  // Rattrapage : un Renouveau soigné par année agricole relève la mémoire de 15 points au plus (AGR.hausse).
  const RT = [['Mauvais héritage, rattrapé', 'Niveau 3', 'État « moyen »', 'Valeur 1-3', '4-6', '7-10', '11-14']], RA = {}; for (const s of ['int', 'trad', 'agro', 'mixte']) { const { L } = domaineSeul(s, HERITAGES.Mauvais, 14, { rattrape: E.AGR.hausse }), an = q => { const i = L.findIndex(q); return i < 0 ? null : i + 1; }; RA[s] = { moyen: an(x => x.e >= 50), fin: moy(L, 11, 14, 'val') }; RT.push([STRATEGIES[s].nom, an(x => x.niv >= 3) || '—', RA[s].moyen || '—', ...[[1, 3], [4, 6], [7, 10], [11, 14]].map(([a, b]) => f(moy(L, a, b, 'val'), 2))]); }
  console.log(''); table(RT);
  // Objectifs de la version 1 (docs/conception.md, « Le domaine, version 1 »). Aucun ne se vérifie ailleurs : --controle sort en erreur si l'un tombe.
  const PURES = ['intmax', 'int', 'trad', 'agro'], H = Object.keys(HERITAGES), v = (h, s, k) => R[h + '/' + s][k], tete = (h, k) => Math.max(...PURES.map(s => v(h, s, k))), P = domaineSeul('intmax', HERITAGES.Mauvais, N, { mode: 'paisible' }).L;
  const OBJECTIFS = [
    ['aucune stratégie pure n’est la meilleure (à 1 % près) dans tous les héritages et à toutes les périodes', PURES.every(s => H.some(h => ['v1', 'v2', 'v3'].some(k => v(h, s, k) < tete(h, k) * .99)))],
    ['mauvais héritage, six premières années : l’intensif au plus juste devance le traditionnel et l’agroécologique', ['v1', 'v2'].every(k => ['trad', 'agro'].every(s => v('Mauvais', 'int', k) > v('Mauvais', s, k)))],
    ['l’intensif s’use : son état baisse et reste sous le traditionnel dans chaque héritage', H.every(h => { const L = R[h + '/int'].L; return L[N - 1].e < L[1].e && v(h, 'int', 'e3') < v(h, 'trad', 'e3'); })],
    ['l’héritage change la partie : très bon contre mauvais, au moins un quart de valeur en plus pour chaque stratégie', PURES.every(s => v('Très bon', s, 'v3') > 1.25 * v('Mauvais', s, 'v3'))],
    ['un mauvais héritage se rattrape : état « moyen » en dix ans au plus, et au moins 85 % de la valeur d’un très bon héritage', ['trad', 'agro', 'mixte'].every(s => RA[s].moyen && RA[s].moyen <= 10 && RA[s].fin >= .85 * v('Très bon', s, 'v3'))],
    ['accueillir sans rien installer ne retire rien : valeur 1 exactement', H.every(h => R[h + '/aucune'].L.every(x => x.min === 1 && x.fs === 1 && x.fe === 1))],
    ['jouer le domaine rapporte nettement : au moins un tiers de valeur en plus au bout de sept ans pour la meilleure conduite', H.every(h => tete(h, 'v3') >= 4 / 3)],
    ['rien n’explose : facteur de sève de 0,8 à 1,5, Fertilité de 1 à 1,8', Object.values(R).every(r => r.L.every(x => x.min >= .8 && x.max <= 1.5 && x.fe >= 1 && x.fe <= 1.8))],
    ['Paisible : aucun milieu sous 1, mare jamais trouble', P.every(x => x.min >= 1 && !x.tr)],
    ['progression : le niveau 3 demande de quatre à huit années à la conduite la plus rapide', H.every(h => { const n = Math.min(...PURES.map(s => v(h, s, 'n3')).filter(x => x !== '—')); return n >= 4 && n <= 8; })]
  ];
  console.log('\nObjectifs :'); for (const [t, ok] of OBJECTIFS) console.log(`  ${ok ? 'tenu    ' : 'NON TENU'}  ${t}`);
  if (process.argv.includes('--controle') && OBJECTIFS.some(x => !x[1])) process.exit(1);
}

// ---------- version 2 : tableaux et objectifs ----------
// Un milieu seul, tenu « ans » années avec une méthode à deux crans et tous les bras voulus : ce qu'elle rapporte par arpent et par bras, et l'état où elle le laisse.
function milieuSeul(b, met, mem, ans) {
  const A = { accueil: 1, h: 0, mem: memoire(mem), dom: null }, C = { ouverts: ORDER, mode: 'equilibre', humus: 1e9, recoltes: 1e9 }; A.dom = E.domNeuf(A.mem, C.mode, 0); A.dom.niv = 6; A.dom.sav = Object.keys(X.savoirs); A.dom.viv = 1e3; A.dom.couv = 1;
  if (met) E.domAgir(A, C, { t: 'regler', b, met, cr: 2 }); const L = [], Tb = []; for (let i = 0; i < ans; i++) { E.domAvance(A, C, A.h, A.h + AN / 2); A.h += AN / 2; const r = met && E.domRendement(A.dom, b, A.h, E.domTravail(A.dom, C, A.h)); L.push(r ? r.net * r.terroir : 0); E.domAvance(A, C, A.h, A.h + AN / 2); A.h += AN / 2; A.dom.viv = 1e3; Tb.push(A.dom.terres.tourbiere.tb); }
  const m = met && X.methodes[met], bras = m ? m.bras / (E.CARTE.arpents[b] * X.part) : 1; return { L, T: Tb, an1: L[0], an8: L[ans - 1], bras: L[ans - 1] / bras, etat: E.domEtatMilieu(A.dom.mil[b], b), pay: A.dom.mil[b].pay, tb: A.dom.terres.tourbiere.tb, A, C };
}
function version2() {
  const N = +process.argv.slice(2).find((a, i, L) => /^\d+$/.test(a) && !/^--(version|surface)$/.test(L[i - 1])) || 24, moy = (L, a, b, k) => { const x = L.slice(a - 1, b); return x.length ? x.reduce((q, y) => q + y[k], 0) / x.length : null; }, f = (x, d) => x == null ? '—' : x.toFixed(d || 0).replace('.', ',');
  const table = L => { const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join(''))); };
  const PER = [[1, 3], [4, 6], [7, 12], [13, N]], court = L => L.plan.split(' ').map((x, i) => X.terres[i].slice(0, 3) + ':' + x).join(' ');
  const R = {}, T = [['Héritage', 'Stratégie', 'Niveaux 2 à 6 (année)', ...PER.map(p => 'État ' + p.join('-')), ...PER.map(p => 'Récolte ' + p.join('-')), ...PER.map(p => 'Valeur ' + p.join('-')), 'Bonnes', 'Perdu', 'Sève min', 'max', 'Tourbe', 'Trouble']];
  for (const h in HERITAGES) for (const s in STRATEGIES) {
    const { L, A } = domaineSeul(s, HERITAGES[h], N), an = n => { const i = L.findIndex(x => x.niv >= n); return i < 0 ? null : i + 1; }, r = R[h + '/' + s] = { L, n: [0, 1, 2, 3, 4, 5, 6].map(an), tb: A.dom.terres.tourbiere.tb }; PER.forEach((p, i) => { r['v' + (i + 1)] = moy(L, ...p, 'val'); r['e' + (i + 1)] = moy(L, ...p, 'e'); });
    T.push([h, STRATEGIES[s].nom, r.n.slice(2).map(x => x || '—').join(' '), ...PER.map(p => f(moy(L, ...p, 'e'))), ...PER.map(p => f(moy(L, ...p, 'pr'))), ...PER.map(p => f(moy(L, ...p, 'val'), 2)), L.filter(x => x.e >= 75).length, f(100 * L.reduce((q, x) => q + x.pe, 0) / (L.reduce((q, x) => q + x.pr, 0) || 1)) + ' %', f(Math.min(...L.map(x => x.min)), 2), f(Math.max(...L.map(x => x.max)), 2), f(r.tb), (L.findIndex(x => x.tr) + 1) || '—']);
    if (process.argv.includes('--detail')) { console.log('\n' + h + ', ' + STRATEGIES[s].nom); table([['an', 'niv', 'récolte', 'perdu', 'couv', 'sout', 'appro', 'régul', 'cult', 'ÉTAT', 'sève', 'fert', 'ph mare', 'sol friche', 'plan']].concat(L.map(x => [x.an, x.niv, f(x.pr), f(x.pe), f(x.co, 2), f(x.so), f(x.ap), f(x.re), f(x.cu), f(x.e), f(x.fs, 2), f(x.fe, 2), f(x.ph), f(x.solF), court(x)]))); }
  }
  console.log(`\nVersion 2, domaine seul, ${N} années, héritage figé. Valeur = Fertilité × facteur de sève pondéré (1 : sans domaine). Récolte en Vivres par an.\n`); table(T);
  // les six milieux nouveaux, méthode par méthode, tenus seuls
  const NOUV = X.terres.filter(b => X.ouvre[b]), Q = {}, TM = [['Milieu', 'Méthode', ...['mauvais', 'très bon'].flatMap(x => ['An 1 ' + x, 'An 8', 'par bras', 'État an 8', 'Paysage'])]];
  for (const b of NOUV) for (const m of [''].concat(Object.keys(X.methodes).filter(k => X.methodes[k].b === b))) { const r = ['Mauvais', 'Très bon'].map(h => (Q[h + '/' + b + '/' + m.split('-')[1]] = milieuSeul(b, m, HERITAGES[h], 8))); TM.push([b, m || '(au repos)', ...r.flatMap(x => [f(x.an1, 1), f(x.an8, 1), m ? f(x.bras, 1) : '—', f(x.etat), f(x.pay)])]); }
  console.log('\nLes six milieux nouveaux, deux crans, bras à volonté. Vivres nets par arpent et par an (terroir compris), puis par bras.\n'); table(TM);
  const RT = [['Mauvais héritage, rattrapé', 'Niveaux 2 à 6', 'État « moyen »', 'Valeur 1-3', '4-6', '7-10', '11-14', '15-' + N]], RA = {}; for (const s of ['int', 'trad', 'agro', 'mixte']) { const { L } = domaineSeul(s, HERITAGES.Mauvais, N, { rattrape: E.AGR.hausse }), an = q => { const i = L.findIndex(q); return i < 0 ? null : i + 1; }; RA[s] = { moyen: an(x => x.e >= 50), fin: moy(L, 13, N, 'val') }; RT.push([STRATEGIES[s].nom, [2, 3, 4, 5, 6].map(n => an(x => x.niv >= n) || '—').join(' '), RA[s].moyen || '—', ...[[1, 3], [4, 6], [7, 10], [11, 14], [15, N]].map(([a, b]) => f(moy(L, a, b, 'val'), 2))]); }
  console.log(''); table(RT);
  // Tourbe : extraction à deux crans pendant six années, puis abandon ; et jusqu'au bout.
  const t6 = milieuSeul('tourbiere', 'tourbiere-trad', 64, 6), t0 = milieuSeul('tourbiere', '', 64, 20), tFin = milieuSeul('tourbiere', 'tourbiere-trad', 64, 20), avant = t6.A.dom.mil.tourbiere.eau; E.domAgir(t6.A, t6.C, { t: 'regler', b: 'tourbiere', met: '' }); E.domAvance(t6.A, t6.C, t6.A.h, t6.A.h + 14 * AN); const t6b = t6.A.dom.terres.tourbiere.tb, apres = t6.A.dom.mil.tourbiere.eau, vide = tFin.T.findIndex(x => x <= 0);
  console.log(`\nTourbe : ${f(t6.tb)} sur 100 après six années d'extraction, ${f(t6b)} quatorze années après l'arrêt ; Eau de la tourbière ${f(avant)}, puis ${f(apres)} (jamais touchée : ${f(t0.A.dom.mil.tourbiere.eau)}). Stock vide à l'an ${vide + 1 || '—'}.`);
  // version 1, mêmes stratégies, même durée : ce que les territoires et les niveaux nouveaux ajoutent
  E.domVersion(1); const U = {}; for (const h in HERITAGES) for (const s of ['int', 'trad', 'agro']) U[h + '/' + s] = moy(domaineSeul(s, HERITAGES[h], N).L, 13, N, 'val'); E.domVersion(2);
  const PURES = ['intmax', 'int', 'trad', 'agro'], H = Object.keys(HERITAGES), v = (h, s, k) => R[h + '/' + s][k], tete = (h, k) => Math.max(...PURES.map(s => v(h, s, k))); console.log('\nAprès l’an 12, meilleure conduite pure, version 2 contre version 1 : ' + H.map(h => `${h} ${f(tete(h, 'v4'), 2)} contre ${f(Math.max(...['int', 'trad', 'agro'].map(s => U[h + '/' + s])), 2)}`).join(' ; ') + '.');
  const VS = ['v1', 'v2', 'v3', 'v4'], tot = (h, n) => Math.min(...Object.keys(STRATEGIES).map(s => R[h + '/' + s].n[n]).filter(x => x)), P = domaineSeul('intmax', HERITAGES.Mauvais, N, { mode: 'paisible' }).L;
  const CR = ['an8', 'bras', 'etat'], domine = (h, b, m) => ['trad', 'int', 'agro'].filter(x => x !== m).every(x => CR.every(k => Q[`${h}/${b}/${m}`][k] >= Q[`${h}/${b}/${x}`][k]));
  // Objectif manqué et connu : affiché « NON TENU », seuil laissé tel quel, sans faire échouer --controle (docs/conception.md, « Le domaine, version 2 »).
  const CONNUS = ['les territoires nouveaux comptent : après l’an 12, la meilleure conduite pure vaut au moins 1,15 fois celle de la version 1',
    // depuis le frein sur la taille du village (31 déc. 2026) : × 1,19 pour l'intensif au maximum, qui ruine aussi un bon pays ; × 1,40 à 1,92 pour les autres conduites
    'l’héritage change la partie : très bon contre mauvais, au moins un quart de valeur en plus pour chaque stratégie'];
  // Objectifs de la version 2, écrits avant les essais (29 déc. 2026). Les durées viennent de VI.2.3, les autres prolongent ceux de la version 1.
  const OBJECTIFS_2 = [
    ['aucune stratégie pure n’est la meilleure (à 1 % près) dans tous les héritages et à toutes les périodes', PURES.every(s => H.some(h => VS.some(k => v(h, s, k) < tete(h, k) * .99)))],
    ['mauvais héritage, six premières années : l’intensif au plus juste devance le traditionnel et l’agroécologique', ['v1', 'v2'].every(k => ['trad', 'agro'].every(s => v('Mauvais', 'int', k) > v('Mauvais', s, k)))],
    ['l’intensif s’use : son état finit plus bas qu’au début et sous le traditionnel, dans chaque héritage', H.every(h => { const L = R[h + '/int'].L; return L[N - 1].e < L[1].e && v(h, 'int', 'e4') < v(h, 'trad', 'e4'); })],
    ['l’héritage change la partie : très bon contre mauvais, au moins un quart de valeur en plus pour chaque stratégie', PURES.every(s => v('Très bon', s, 'v3') > 1.25 * v('Mauvais', s, 'v3'))],
    ['un mauvais héritage se rattrape : état « moyen » en dix ans au plus, et au moins 85 % de la valeur d’un très bon héritage après l’an 12', ['trad', 'agro', 'mixte'].every(s => RA[s].moyen && RA[s].moyen <= 10 && RA[s].fin >= .85 * v('Très bon', s, 'v4'))],
    ['accueillir sans rien installer ne retire rien : valeur 1 exactement', H.every(h => R[h + '/aucune'].L.every(x => x.min === 1 && x.fs === 1 && x.fe === 1))],
    ['jouer le domaine rapporte nettement : au moins un tiers de valeur en plus après sept ans pour la meilleure conduite', H.every(h => tete(h, 'v3') >= 4 / 3)],
    ['rien n’explose : facteur de sève de 0,8 à 1,5, Fertilité de 1 à 2,75', Object.values(R).every(r => r.L.every(x => x.min >= .8 && x.max <= 1.5 && x.fe >= 1 && x.fe <= 2.75))],
    ['Paisible : aucun milieu sous 1, mare jamais trouble', P.every(x => x.min >= 1 && !x.tr)],
    ['progression : la conduite la plus rapide atteint le niveau 3 en 4 à 8 années, partout', H.every(h => tot(h, 3) >= 4 && tot(h, 3) <= 8)],
    ['progression : niveau 4 en 6 à 9 années, niveau 6 en 13 à 20 années, sur héritage moyen et très bon', ['Moyen', 'Très bon'].every(h => tot(h, 4) >= 6 && tot(h, 4) <= 9 && tot(h, 6) >= 13 && tot(h, 6) <= 20)],
    ['l’intensif pur n’atteint pas le niveau 6 ; au moins deux autres conduites l’atteignent sur très bon héritage', H.every(h => !R[h + '/int'].n[6] && !R[h + '/intmax'].n[6]) && ['trad', 'agro', 'mixte'].filter(s => R['Très bon/' + s].n[6]).length >= 2],
    ['les territoires nouveaux comptent : après l’an 12, la meilleure conduite pure vaut au moins 1,15 fois celle de la version 1', H.every(h => tete(h, 'v4') >= 1.15 * Math.max(...['int', 'trad', 'agro'].map(s => U[h + '/' + s])))],
    ['dans chacun des six milieux, aucune méthode n’est à la fois la meilleure par arpent, par bras et pour l’état du milieu', NOUV.every(b => ['Mauvais', 'Très bon'].every(h => ['trad', 'int', 'agro'].every(m => !domine(h, b, m))))],
    ['dans chacun des six milieux, sur mauvais héritage, l’intensif est la première récolte par arpent la première année (tourbière : l’extraction et l’intensif devant les cultures sur nappe haute)', NOUV.every(b => Q[`Mauvais/${b}/int`].an1 > Q[`Mauvais/${b}/agro`].an1 && (b === 'tourbiere' || Q[`Mauvais/${b}/int`].an1 > Q[`Mauvais/${b}/trad`].an1))],
    ['la tourbe extraite ne revient pas : stock inchangé après l’arrêt, Eau qui remonte sans retrouver son niveau, et dix années au moins pour vider le stock', t6b === t6.tb && apres > avant && apres < t0.A.dom.mil.tourbiere.eau - 1 && vide >= 10]
  ];
  console.log('\nObjectifs de la version 2 :'); for (const [t, ok] of OBJECTIFS_2) console.log(`  ${ok ? 'tenu    ' : 'NON TENU'}  ${t}`);
  if (process.argv.includes('--controle') && OBJECTIFS_2.some(x => !x[1] && !CONNUS.includes(x[0]))) process.exit(1);
}
