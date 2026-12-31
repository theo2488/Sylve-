#!/usr/bin/env node
// Sylve : ouvrages, parcelles et niveaux 4 à 6 (FONCIER, js/economy.js), dans le VRAI module : chaque parcelle est un territoire qui a ses jauges et qui pollue l'aval.
// L'interrupteur est à 0 dans le jeu ; cet outil l'ouvre pour lui seul.
// Utilisation :
//   node tools/parcelles.js [--controle]            domaine seul (environ 3 min) : terres, écoulement, ouvrages, actions, sauvegarde
//   node tools/parcelles.js --parties [graines = 3] [heures = 100] [--profil a,b] [--mode a,b] [--pays Moyen,…] [--conduite agro] [--temoin] [--json fichier]
//   node tools/parcelles.js --lire fichier.json…    relit des parties déjà jouées et vérifie leurs objectifs
// OBJECTIFS a été écrit AVANT les premiers essais (voir l'historique du fichier). Un objectif manqué y reste ; il est alors déclaré dans CONNUS avec sa raison.
'use strict';
const fs = require('fs'), ARG = process.argv.slice(2), opt = n => { const i = ARG.indexOf(n); return i < 0 ? null : ARG[i + 1]; }, W = require('./domaine.js');
require('../js/data-ouvrages.js');
const E = window.SYLVE_ECO, X = E.DOMAINE, F = E.FONCIER, ORD = window.SYLVE.biomes.map(b => b.id), AN = E.AGR.an, SAI = E.SEASON_T;
E.domVersion(2); F.ouvert = 1; // pour cet outil seulement
for (const e of (opt('--essai') || '').split(',').filter(Boolean)) { const [k, v] = e.split('='), c = k.split('.'), der = c.pop(); c.reduce((o, i) => o[i], F)[der] = +v; } // --essai seve=.01,bornes.humus=.04 : une règle changée pour voir
const fr = (x, d) => x == null || Number.isNaN(x) ? '—' : Math.abs(x) >= 1e5 ? x.toExponential(1).replace('.', ',').replace('e+', 'e') : x.toFixed(d || 0).replace('.', ','), med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, moy = L => L.length ? L.reduce((q, x) => q + x, 0) / L.length : 0;
const table = L => { const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join(''))); };

// ---------- objectifs ----------
const OBJECTIFS = {
  tient: 'Rien d’obligatoire : le niveau 6 se tient sans ouvrage ni parcelle (besoins couverts, état 60, aucun milieu mauvais) en pays moyen et bon',
  nombre: 'Au niveau 6, avec quinze ouvrages et quatre bras gardés pour les actions : 6 à 12 parcelles travaillables en pays moyen et bon, 3 au moins en pays médiocre',
  bras: 'Les bras des ouvrages servent : sans eux, au moins trois parcelles travaillées de moins en pays moyen et bon',
  amont: 'La place compte : la même prairie intensive abîme au moins 1,5 fois plus de terres en amont (D1) qu’en aval (A5)',
  doux: 'Une parcelle agroécologique de plus coûte au domaine un point d’état au plus en moyenne, et trois au plus au milieu le plus touché',
  domine: 'Aucun ouvrage n’est dominé par un autre, à prix égal ou moindre',
  utile: 'Sur huit buts différents, chaque ouvrage est choisi au moins une fois, et aucun ne l’est pour tous',
  actions: 'Aucune action n’est dominée par une autre du même milieu, et aucune n’est la meilleure à la fois pour nourrir et pour soigner',
  sauve: 'Tout construit, tout acheté, toutes les actions lancées : 2 200 octets au plus dans la sauvegarde',
  // parties entières
  dates: 'Le niveau 6 demande de 10 à 30 h de jeu aux quatre rythmes, et chaque niveau est plus long que le précédent',
  rythme: 'Première parcelle au plus 2 h après le niveau 3 ; jamais plus de 10 h sans achat ni niveau jusqu’à la 80e heure',
  modes: 'Paisible et Équilibré : 8 ouvrages et 5 parcelles au moins à 100 h, aux mêmes dates de niveaux',
  age: 'Classement : besoin « âge » de 5 × 10¹¹ au plus, toutes graines, tous profils',
  sobre: 'Pas d’emballement : sève d’une partie multipliée par 2 au plus, Humus par 1,5 au plus, contre le même joueur sans foncier',
  boucle: 'Pas de boucle : les ouvrages donnent 3 % des jetons au plus',
  pays: 'Un mauvais pays n’est jamais puni : avec le foncier, il atteint un niveau au moins égal à celui du témoin'
};
const CONNUS = { // objectif: raison
  rythme: 'Manqué de peu hors du mode Exigeant pour qui joue par longues séances (10 à 10,5 h). Le jeton tombe à la fin d’une année : une heure jouée d’affilée n’en donne qu’un, deux demi-heures séparées par une absence en donnent deux.',
  modes: 'Même cause : le joueur du week-end, hors du mode Exigeant, a 7 ouvrages au lieu de 8. Monter FONCIER.part le corrigerait, en réduisant l’avantage du mode Exigeant.'
};

// ---------- un domaine posé au niveau 6 ----------
const contexte = (pays, mode) => ({ A: { accueil: 1, h: 0, mem: W.memoire(W.HERITAGES[pays]), dom: null }, C: { ouverts: ORD, mode: mode || 'exigeant', humus: 1e9, recoltes: 1e9, seve: 1e300 } });
const BRAS_OUVRAGES = ['maisons', 'maisons', 'maisons', 'pont', 'forge', 'remise', 'ecole', 'port', 'cooperative', 'scierie', 'chaufferie', 'moulin', 'fruitiere', 'chalet', 'epicerie'];
// Milieux des parcelles : une mosaïque possible partout (vérifiée par parcelles.b)
const MOSAIQUE = [['D3', 'friche'], ['D4', 'prairie'], ['C1', 'prairie'], ['D2', 'foret'], ['D1', 'montagne'], ['B1', 'marais'], ['C5', 'friche'], ['E3', 'bocage'], ['D5', 'prairie'], ['B5', 'ripisylve'], ['A4', 'marais'], ['A5', 'prairie'], ['E4', 'foret'], ['E2', 'montagne']];
const methode = (D, b, f) => { const m = b + '-' + (f || 'agro'), M = X.methodes[m]; return M && (!M.savoir || D.sav.includes(M.savoir)) ? m : b + '-trad'; };
function pose(pays, o) { // o : ouvrages, parcelles [[id, milieu]], travaillees (nombre), fam, marge, niv
  o = o || {}; const { A, C } = contexte(pays, o.mode), D = A.dom = E.domNeuf(A.mem, C.mode, 0); D.niv = o.niv || 6; D.sav = Object.keys(X.savoirs); D.viv = 200; D.fo = E.foncierNeuf(); D.fo.g = 1e4; D.fo.r = [0, 1]; D.fo.s = 1e200; D.fo.nv = 6;
  (o.parcelles || []).forEach(([id, b], i) => { const p = E.domAgir(A, C, { t: 'parcelle', id, b }); if (!p.ok) throw new Error('parcelle ' + id + ' ' + b + ' : ' + p.raison); D.fo.s = 1e200; D.fo.p[id].fin = 0; if (i < (o.travaillees == null ? 99 : o.travaillees)) E.domAgir(A, C, { t: 'travailler', id, m: methode(D, b, o.fam), cr: 2 }); });
  for (const id of o.ouvrages || []) { const r = E.domAgir(A, C, { t: 'ouvrage', id }); if (!r.ok) throw new Error('ouvrage ' + id + ' : ' + r.raison); D.fo.s = 1e200; }
  for (const id in D.fo.o) D.fo.o[id][1] = o.jeune ? 0 : D.fo.o[id][0] * F.pose;
  return { A, C, D };
}
// Le domaine nourrit d'abord le village : son plan se règle sans compter les parcelles, puis elles prennent les bras qui restent. marge : bras gardés pour les actions.
function conduit(A, C, strat, marge) {
  const P = A.dom.fo && A.dom.fo.p, cr = {}; for (const id in P) { cr[id] = P[id].cr; P[id].cr = 0; } const H = X.hameau[A.dom.niv], b0 = H.bras; H.bras -= marge || 0; W.conduire(A, C, W.STRATEGIES[strat || 'agro']); H.bras = b0; for (const id in P) P[id].cr = cr[id];
}
const etats = D => { const r = {}; for (const b of ORD) r[b] = E.domEtatMilieu(D.mil[b], b); for (const id in D.fo.p) r[id] = E.domEtatMilieu(D.fo.p[id].x, D.fo.p[id].b); return r; };
function vivre(Z, ans, o) { // joue « ans » années ; rend la moyenne des quatre dernières
  o = o || {}; const { A, C, D } = Z, L = [], H = X.hameau[D.niv], b0 = H.bras; H.bras -= o.marge || 0; let min = 100, tr = 0, dem = 0;
  for (let k = 0; k < ans * 4; k++) { if (o.fige == null || k < o.fige * 4) conduit(A, C, o.strat, 0); if (o.saison) o.saison(k, Z); E.domAvance(A, C, A.h, A.h + SAI); A.h += SAI; if (k >= ans * 4 - 16) { min = Math.min(min, ...ORD.map(b => E.domEtatMilieu(D.mil[b], b)), ...Object.keys(D.fo.p).filter(id => D.fo.p[id].cr).map(id => E.domEtatMilieu(D.fo.p[id].x, D.fo.p[id].b))); const T = E.domTravail(D, C, A.h); tr += Object.values(T.parc.cre).reduce((q, x) => q + x, 0) / 16; dem = Math.max(dem, ...T.dem.map((x, s) => (x + Math.min(T.parc.dem[s], T.parc.reste[s])) / T.bras)); } }
  H.bras = b0; const B = D.bil.slice(-4), T = E.domTravail(D, C, A.h), f = E.domFacteurs(A, C); return { v: moy(B.map(x => x.pr)), co: Math.min(...B.map(x => x.co)), e: moy(B.map(x => x.e)), min, bras: T.bras, parts: tr, besoins: E.domHameau(D, C, A.h, T).besoins, etats: etats(D), jet: B.filter(x => x.je).length, seve: ORD.reduce((q, b) => q + W.POIDS[b] * f.seve[b], 0), em: f.emerveillement.foret - 1, hu: E.domFertilite(A).total, dem };
}

// ---------- 1 à 5 : les terres ----------
const R = {}; // résultat de chaque objectif : [tenu, détail]
const juge = (id, ok, d) => { R[id] = [!!ok, d]; };
const tenable = r => r.co >= .98 && r.min >= 25;
function travaillables(pays, ouvrages) { // la plus grande part de la mosaïque tenue : bras (toutes les parts travaillées à 90 %), besoins, états
  let best = 0, res = null; const T = []; for (let n = 0; n <= 14; n++) { const r = vivre(pose(pays, { ouvrages, parcelles: MOSAIQUE, travaillees: n }), 14, { marge: 4 }); T.push([n, r]); if (tenable(r) && r.parts >= 2 * n * .9) { best = n; res = r; } } return { best, res, T };
}
function terres() {
  const L = [['Pays', 'Village seul : Vivres', 'état', 'pire', 'couvert', 'Ouvrages : bras', 'besoins', 'parcelles travaillables', 'récolte', 'état', 'pire', 'Sans leurs bras']], Q = {};
  for (const p in W.HERITAGES) {
    const s = vivre(pose(p), 14), a = travaillables(p, BRAS_OUVRAGES), K = JSON.parse(JSON.stringify(F.ouvrages)); for (const o in F.ouvrages) F.ouvrages[o].bras = Math.min(0, F.ouvrages[o].bras); const b = travaillables(p, BRAS_OUVRAGES); for (const o in K) F.ouvrages[o].bras = K[o].bras; Q[p] = { s, a, b };
    const z = a.res || {}; L.push([p, fr(s.v), fr(s.e), fr(s.min), fr(100 * s.co) + ' %', fr(z.bras, 1), fr(z.besoins), a.best, fr(z.v), fr(z.e), fr(z.min), b.best]);
  }
  console.log('\nNiveau 6, conduite agroécologique, 14 années, moyenne des quatre dernières. Travaillable : toutes les parts tenues, besoins couverts, aucune terre travaillée en mauvais état.\n'); table(L);
  juge('tient', ['Moyen', 'Très bon'].every(p => tenable(Q[p].s) && Q[p].s.e >= 60), ['Moyen', 'Très bon'].map(p => `${p} : ${fr(Q[p].s.v)} Vivres, état ${fr(Q[p].s.e)}`).join(' ; '));
  juge('nombre', ['Moyen', 'Très bon'].every(p => Q[p].a.best >= 6 && Q[p].a.best <= 12) && Q['Médiocre'].a.best >= 3, Object.keys(Q).map(p => p + ' ' + Q[p].a.best).join(', '));
  juge('bras', ['Moyen', 'Très bon'].every(p => Q[p].a.best - Q[p].b.best >= 3), Object.keys(Q).map(p => `${p} ${Q[p].a.best} contre ${Q[p].b.best}`).join(', '));
  if (ARG.includes('--detail')) for (const p in Q) { console.log('\n' + p); table([['travaillées', 'parts', 'récolte', 'besoins', 'couvert', 'état', 'pire', 'jetons/4']].concat(Q[p].a.T.map(([n, r]) => [n, fr(r.parts, 1), fr(r.v), fr(r.besoins), fr(100 * r.co), fr(r.e), fr(r.min), r.jet]))); }
  return Q;
}
function ecoulement() { // plan du domaine figé ; quatorze parcelles sauvages ; une seule est cultivée
  const base = f => { const Z = pose('Moyen', { parcelles: MOSAIQUE.map(([i, b]) => [i, F.terres[i].b.prairie != null ? 'prairie' : b]), travaillees: 0 }); for (let k = 0; k < 12; k++) { conduit(Z.A, Z.C, 'agro', 0); E.domAvance(Z.A, Z.C, Z.A.h, Z.A.h + SAI); Z.A.h += SAI; } if (f) f(Z); for (let k = 0; k < 40; k++) { E.domAvance(Z.A, Z.C, Z.A.h, Z.A.h + SAI); Z.A.h += SAI; } return etats(Z.D); };
  const t = base(), L = [['Parcelle cultivée en prairie', 'agroécologique : domaine, moyenne', 'au pire', 'autres parcelles', 'intensive : domaine, moyenne', 'au pire', 'autres parcelles', 'elle-même']], P = {};
  for (const id in F.terres) { if (F.terres[id].b.prairie == null) continue; const l = [id]; P[id] = {}; for (const f of ['agro', 'int']) { const x = base(Z => { Z.D.fo.p[id].m = 'prairie-' + f; Z.D.fo.p[id].cr = 2; }), d = ORD.map(b => x[b] - t[b]), a = Object.keys(F.terres).filter(q => q !== id).map(q => x[q] - t[q]), s = d.concat(a).reduce((q, y) => q - Math.min(0, y), 0); P[id][f] = { m: moy(d), pire: Math.min(...d), autres: a.reduce((q, y) => q + y, 0), perdu: s, soi: x[id] - t[id] }; l.push(fr(P[id][f].m, 2), fr(P[id][f].pire, 1), fr(P[id][f].autres, 1)); } l.push(fr(P[id].int.soi, 1)); L.push(l); }
  console.log('\nCe que coûte une seule parcelle cultivée (deux parts), en points d’état après dix années, pays moyen, plan du domaine figé. Autres parcelles : somme.\n'); table(L);
  juge('amont', P.D1.int.perdu >= 1.5 * P.A5.int.perdu, `points perdus ailleurs : D1 ${fr(P.D1.int.perdu, 1)}, A5 ${fr(P.A5.int.perdu, 1)}`);
  juge('doux', Object.values(P).every(p => p.agro.m >= -1 && p.agro.pire >= -3), `au pire ${fr(Math.min(...Object.values(P).map(p => p.agro.m)), 2)} en moyenne, ${fr(Math.min(...Object.values(P).map(p => p.agro.pire)), 1)} sur un milieu`); return P;
}

// ---------- 6 et 7 : les ouvrages ----------
function valeurs(id) { // ce qu'un ouvrage apporte, dans le sens « plus = mieux », champ par champ
  const o = F.ouvrages[id], v = { prix: -o.j, minutes: -o.m, bras: o.bras, besoins: -(o.bes || 0), viv: o.viv || 0, em: o.em || 0, hu: o.hu || 0, gr: o.gr || 0, jet: o.jet || 0, kraken: o.kraken || 0, niveau: -o.n }; for (const k in o.prod) v['prod.' + k] = o.prod[k]; for (const k in o.terre) v['terre.' + k] = o.terre[k]; for (const k in o.seve) v['seve.' + k] = o.seve[k];
  for (const b in o.pts) for (const j in o.pts[b]) v[b + '.' + j] = /^(az|ph|te)$/.test(j) ? -o.pts[b][j] : o.pts[b][j]; return v;
}
function ouvrages() {
  const ids = Object.keys(F.ouvrages), V = Object.fromEntries(ids.map(i => [i, valeurs(i)])), dom = [];
  for (const a of ids) for (const b of ids) { if (a === b) continue; const K = new Set(Object.keys(V[a]).concat(Object.keys(V[b]))); let mieux = false, moins = false; for (const k of K) { const x = V[b][k] || 0, y = V[a][k] || 0; if (x < y) moins = true; if (x > y) mieux = true; } if (mieux && !moins) dom.push(a + ' par ' + b); }
  juge('domine', !dom.length, dom.join(', ') || 'aucun, sur ' + ids.length);
  // Gain mesuré de chaque ouvrage seul, posé depuis quatre ans, dans un village de niveau 6 à neuf parcelles dont sept travaillées. Le plan du domaine est réglé
  // une fois (six années), puis figé : sinon, un changement de plan ferait plus de bruit que l'ouvrage.
  const Z0 = l => { const Z = pose('Moyen', { ouvrages: l, parcelles: MOSAIQUE.slice(0, 9), travaillees: 7 }); vivre(Z, 6); return Z; }, S0 = { avec: Z0(['maisons', 'maisons', 'pont']), sans: Z0(['maisons', 'maisons']) };
  const lit = (l, base) => { const Z = S0[base || 'avec'], A = JSON.parse(JSON.stringify(Z.A)); for (const i of l) A.dom.fo.o[i] = [(A.dom.fo.o[i] ? A.dom.fo.o[i][0] : 0) + 1, ((A.dom.fo.o[i] ? A.dom.fo.o[i][0] : 0) + 1) * F.pose]; return vivre({ A, C: Z.C, D: A.dom }, 8, { fige: 0 }); }, t = lit([]), G = {}, L = [['Ouvrage', 'jetons', 'Vivres nets/an', 'bras', 'parts travaillées', 'état des milieux', 'sève %', 'Émerv. %', 'Humus %']];
  for (const i of ids) { const extra = F.ouvrages[i].faut === 'moulin' ? ['moulin'] : [], ref = extra.length ? lit(extra) : t, q = i === 'pont' ? lit(['pont'], 'sans') : lit(extra.concat(i)), z = i === 'pont' ? lit([], 'sans') : ref; G[i] = { j: F.ouvrages[i].j, v: (q.v - q.besoins) - (z.v - z.besoins), bras: F.ouvrages[i].bras, parts: q.parts - z.parts, etat: moy(ORD.map(b => q.etats[b] - z.etats[b])), seve: 100 * (q.seve / z.seve - 1), em: 100 * (q.em - z.em), hu: 100 * (q.hu / z.hu - 1), d: Object.fromEntries(ORD.map(b => [b, q.etats[b] - z.etats[b]])) }; const g = G[i]; L.push([i, g.j, fr(g.v, 1), fr(g.bras, 2), fr(g.parts, 1), fr(g.etat, 2), fr(g.seve, 2), fr(g.em, 1), fr(g.hu, 1)]); }
  console.log('\nCe que change un ouvrage de plus (niveau 6, pays moyen, neuf parcelles dont sept travaillées, plan figé, huit années).\n'); table(L);
  // Huit buts : on remplit quinze places au meilleur rapport gain ÷ jetons (exemplaires et ouvrage exigé compris), sans dépasser 90 jetons
  const eau = ['ripisylve', 'mare', 'tourbiere', 'marais'], terre = ['friche', 'prairie', 'bocage', 'foret', 'montagne'], BUTS = {
    bras: g => g.bras, nourrir: g => g.v, 'milieux d’eau': g => eau.reduce((q, b) => q + g.d[b], 0), 'milieux de terre': g => terre.reduce((q, b) => q + g.d[b], 0), Émerveillement: g => g.em, Humus: g => g.hu, sève: g => g.seve, 'jetons et légendes': g => 0 };
  const choix = {}; for (const but in BUTS) { const f = but === 'jetons et légendes' ? i => (F.ouvrages[i].jet || 0) * 25 + (F.ouvrages[i].kraken || 0) * 5000 : i => BUTS[but](G[i]); let j = 0; const S = []; for (const i of ids.filter(i => f(i) > 1e-3).sort((a, b) => f(b) / F.ouvrages[b].j - f(a) / F.ouvrages[a].j)) { const q = F.ouvrages[i].faut && !S.includes(F.ouvrages[i].faut) ? [F.ouvrages[i].faut, i] : [i], c = q.reduce((n, x) => n + F.ouvrages[x].j, 0); if (S.includes(i) || S.length + q.length > 15 || j + c > 90) continue; S.push(...q); j += c; } choix[but] = S; console.log(`  ${but} (${j} jetons) : ${S.join(', ')}`); }
  const jamais = ids.filter(i => !Object.values(choix).some(S => S.includes(i))), partout = ids.filter(i => Object.values(choix).every(S => S.includes(i))); juge('utile', !jamais.length && !partout.length, `jamais choisis : ${jamais.join(', ') || 'aucun'} ; choisis partout : ${partout.join(', ') || 'aucun'}`);
  return G;
}

// ---------- 8 : les actions ----------
function actions() {
  const CTX = [['Moyen', 6, 'agro'], ['Médiocre', 5, 'trad'], ['Très bon', 6, 'mixte']], L = [['Action', 'milieu', 'repos', 'Vivres/an', 'état du milieu', 'état moyen']], G = {}; const T = CTX.map(([p, n, s]) => { const Z = pose(p, { niv: n }); for (let k = 0; k < 24; k++) { conduit(Z.A, Z.C, s, 2); E.domAvance(Z.A, Z.C, Z.A.h, Z.A.h + SAI); Z.A.h += SAI; } for (const b of X.terres) if (!(X.ouvre[b] > n) && !Z.D.terres[b].cr) E.domAgir(Z.A, Z.C, { t: 'regler', b, met: s === 'mixte' ? b + '-trad' : methode(Z.D, b, s), cr: 1 }); return Z; }); // chaque milieu ouvert est cultivé, au moins une part : sinon, des actions ne seraient jamais essayées
  const joue = (Z, id) => { const A = JSON.parse(JSON.stringify(Z.A)), C = Z.C, D = A.dom, B = F.actions, S = { v: 0, e: Object.fromEntries(ORD.map(b => [b, 0])), n: 0 }; let depense = 0; if (id && B[id].faut) { D.fo.o[B[id].faut] = [1, 4]; } if (id === 'embacle') D.fo.a.embacle = Math.round(A.h / SAI) - 24;
    for (let k = 0; k < 48; k++) { D.viv = 100; if (id) { const v0 = D.viv, r = E.domAgir(A, C, { t: 'action', id }); if (r.ok) { S.n++; depense += D.viv - v0; } D.viv = 100; } E.domAvance(A, C, A.h, A.h + SAI); A.h += SAI; for (const b of ORD) S.e[b] += E.domEtatMilieu(D.mil[b], b) / 48; const T = E.domTravail(D, C, A.h - 1); S.v += E.domHameau(D, C, A.h - 1, T).total / 48; } S.v += depense / 12; return S; };
  const ref = {}; for (const id in F.actions) { const a = F.actions[id], g = G[id] = { v: [], m: [], t: [] }; CTX.forEach((c, i) => { const cle = i + (a.faut || ''), Z = T[i]; if (!ref[cle]) { if (a.faut) { const Y = { A: JSON.parse(JSON.stringify(Z.A)), C: Z.C }; Y.A.dom.fo.o[a.faut] = [1, 4]; if (a.faut === 'pont') Y.A.dom.fo.a.embacle = Math.round(Y.A.h / SAI) - 24; ref[cle] = joue(Y, null); } else ref[cle] = joue(Z, null); } const x = joue(Z, id), t = ref[cle]; g.v.push(x.n ? x.v - t.v : null); g.m.push(x.n ? x.e[a.b] - t.e[a.b] : null); g.t.push(x.n ? moy(ORD.map(b => x.e[b] - t.e[b])) : null); });
    const e = l => l.map(x => x == null ? 'non permise' : fr(x, 1)).join(' / '); L.push([id, a.b, a.repos, e(g.v), e(g.m), e(g.t)]); }
  console.log('\nActions répétées à leur rythme pendant douze ans, plan figé, trois hameaux (moyen agroécologique, médiocre traditionnel, très bon mixte).\n'); table(L);
  const dom = [], jamais = Object.keys(G).filter(a => G[a].v.every(x => x == null)), deux = [];
  for (const a in G) for (const b in G) { if (a === b || F.actions[a].b !== F.actions[b].b) continue; const I = CTX.map((c, i) => i).filter(i => G[a].v[i] != null); // b domine a : permise partout où a l'est, jamais moins bien sur les Vivres ni sur l'état du milieu
    if (I.length && I.every(i => G[b].v[i] != null && G[b].v[i] >= G[a].v[i] - .02 && G[b].m[i] >= G[a].m[i] - .02) && I.some(i => G[b].v[i] > G[a].v[i] + .05 || G[b].m[i] > G[a].m[i] + .05)) dom.push(a + ' par ' + b); }
  const mo = l => moy(l.filter(x => x != null)), tete = k => Object.keys(G).filter(a => G[a].v.some(x => x != null)).sort((a, b) => mo(G[b][k]) - mo(G[a][k]))[0]; if (tete('v') === tete('t')) deux.push(tete('v'));
  juge('actions', !dom.length && !deux.length && !jamais.length, `jamais permises : ${jamais.join(', ') || 'aucune'} ; dominées : ${dom.join(', ') || 'aucune'} ; nourrit le mieux : ${tete('v')} ; soigne le mieux : ${tete('t')}`); return G;
}

// ---------- 9 : la sauvegarde ----------
function sauvegarde() {
  const Z = pose('Moyen', { parcelles: MOSAIQUE }), D = Z.D, F0 = D.fo; for (const id in F.ouvrages) F0.o[id] = [F.ouvrages[id].max || 1, 3.75]; for (const id in F.actions) F0.a[id] = 4321; F0.a.embaclef = 1; for (const id in F0.p) { F0.p[id].fin = 4321; F0.p[id].ch = 1; for (const n in F0.p[id].x) F0.p[id].x[n] = 57.123456; } F0.r = [1.23456789e15, 1.23456789e15]; F0.s = 1.23456789e18; F0.g = 123.45; F0.d = 123.45;
  const s = JSON.stringify(E.foncierSerre(F0)), n = Buffer.byteLength(s), y = JSON.stringify(E.foncierSerre(E.foncierRepare(JSON.parse(s), { h: 4400 * SAI, mem: Z.A.mem }, Z.C))); juge('sauve', n <= 2200 && y === s, `${n} octets au pire (34 ouvrages, quand 15 sont permis)${y === s ? '' : ', relecture différente'}`);
}

// ---------- parties entières ----------
const P = require('./parties.js');
const RYTHMES = { pauses: P.PROFILS.pauses, regulier: P.PROFILS.regulier, marathon: P.PROFILS.marathon, weekend: P.PROFILS.weekend, impulsif: Object.assign({}, P.PROFILS.impulsif, { renouveau: 'tot' }), mono: P.PROFILS.mono, collection: P.PROFILS.collection };
const ENSUITE = ['moulin', 'passe', 'halle', 'eglise', 'observatoire', 'station', 'platelage', 'graines', 'filtre', 'crapauduc', 'verger', 'lavoir', 'murets', 'abreuvoir', 'gites', 'jardins'];
const SOINS = ['compost', 'boismort_eau', 'sursemis', 'sans_taille', 'eclaircie', 'debroussailler', 'boutures', 'baccharis', 'sphaigne', 'rive_claire'];
// Un joueur : de la sève mise de côté peu à peu, un ouvrage à bras quand les bras manquent, une parcelle quand il en reste, puis le reste. pays : héritage imposé, ou celui que le joueur s'est fait.
function jouer(k, o, g) {
  F.ouvert = o.temoin ? 0 : 1; const z = { niv: {}, achats: [], ecart: 0, age: 0, ach: {}, tenus: 0, faim: 0, ans: 0 }; let env = null, sais = -1, nb0 = 0, runs = 0, t0 = 0;
  const p = Object.assign({}, RYTHMES[k], { mode: o.mode, suite: .25, domaine: o.conduite || 'agro' });
  const j = P.partie(p, 1000 + g * 7919, { continuer: true, max: o.heures * 3600, jours: 400, suivi: (S, G, calc) => {
    const dt = S.t - t0; t0 = S.t; if (!env || S.t - env.t >= 60) { const sc = S.life + G.total; if (env) z.ecart = Math.max(z.ecart, (sc - env.sc) / Math.max(1, (S.reel - env.reel) / 60)); z.age = Math.max(z.age, sc / Math.max(1, S.reel / 60)); env = { t: S.t, sc, reel: S.reel }; }
    if (!S.dom) return; const A = S.dom.A, C = S.dom.C, D = A.dom; if (o.pays) A.mem = W.memoire(W.HERITAGES[o.pays]); if (!z.niv[D.niv]) z.niv[D.niv] = { h: S.t / 3600, j: S.reel / 86400, an: A.h / AN };
    for (const b of D.bil) if (b.an > nb0) { nb0 = b.an; z.ans++; if (b.co < .98 && b.niv >= 4) z.faim++; } z.dom = D; if (o.temoin || !D.fo) return; const f = D.fo;
    const c = calc().S; if (S.runs !== runs) { runs = S.runs; E.foncierNote(D, 0, 1); } if (!G.buffs.length) E.foncierNote(D, c);
    const pp = Object.keys(f.p).length < F.parcelles[D.niv] ? E.fonPrixParcelle(f) : null, no = E.foncierNb(f), dispo = E.foncierDispo(D), T = E.domTravail(D, C, A.h), libre = T.bras - Math.max(...T.dem.map((x, s) => x + Math.min(T.parc.dem[s], T.parc.reste[s])));
    const B = no < F.places[D.niv] ? BRAS_OUVRAGES.concat(ENSUITE).filter((x, i, a) => { const O = F.ouvrages[x]; return O.n <= D.niv && a.indexOf(x) === i && (f.o[x] ? f.o[x][0] : 0) < (O.max || 1) && (!O.faut || f.o[O.faut]); }) : [], veutBras = libre < 4 || Object.values(f.p).some(q => !q.cr), faim = D.bil.length && D.bil[D.bil.length - 1].co < X.plein;
    const vise = B.length && (veutBras || !pp) && !faim && (Object.keys(f.p).length || !pp) ? { t: 'ouvrage', id: B[0], prix: E.fonPrixOuvrage(f, B[0]) } : pp ? { t: 'parcelle', prix: pp } : null;
    if (vise) { C.seve = Math.min(G.seve, c * Math.max(dt, 1) * .3, Math.max(0, vise.prix.seve - f.s)); if (C.seve > 0) { const r = E.domAgir(A, C, { t: 'verser', seve: C.seve }); if (r.ok) G.seve -= r.seve; }
      if (dispo >= vise.prix.jetons && f.s >= vise.prix.seve * .999) { if (vise.t === 'parcelle') { const L = MOSAIQUE.filter(([id, b]) => !f.p[id] && X.ouvre[b] !== undefined ? X.ouvre[b] <= D.niv && !f.p[id] : !f.p[id]).filter(([id]) => F.terres[id].v.some(v => v === 'B2' || v === 'B4' || f.p[v])).filter(([, b]) => G.open.includes(b)); if (L.length) { C.ouverts = G.open; const r = E.domAgir(A, C, { t: 'parcelle', id: L[0][0], b: L[0][1] }); if (r.ok) z.achats.push({ h: S.t / 3600, q: L[0][0] }); } } else { const r = E.domAgir(A, C, { t: 'ouvrage', id: vise.id }); if (r.ok) z.achats.push({ h: S.t / 3600, q: vise.id }); } } }
    const s = Math.floor(A.h / SAI); if (s !== sais) { sais = s; if (faim && D.niv > 3 && no) { const x = Object.keys(f.o).filter(i => f.o[i][0] && F.ouvrages[i].bes > 3).pop(); if (x && D.viv < 5) E.domAgir(A, C, { t: 'retirer', id: x }); }
      for (const id in f.p) E.domAgir(A, C, { t: 'travailler', id, m: methode(D, f.p[id].b, o.conduite === 'trad' ? 'trad' : o.conduite === 'int' ? 'int' : 'agro'), cr: 2 }); { let q = E.domTravail(D, C, A.h); for (const id of Object.keys(f.p).reverse()) if (q.parc.dem.some((x, i) => x > q.parc.reste[i] - Math.min(3, D.niv - 2) + 1e-9)) { E.domAgir(A, C, { t: 'travailler', id, m: '' }); q = E.domTravail(D, C, A.h); } }
      for (const id of SOINS) if (D.viv > 30) E.domAgir(A, C, { t: 'action', id }); }
  } });
  F.ouvert = 1; const D = z.dom, f = D && D.fo; return { k, mode: o.mode, pays: o.pays || 'le sien', conduite: o.conduite || 'agro', temoin: !!o.temoin, g, h: j.t / 3600, niv: z.niv, achats: z.achats, ecart: z.ecart, age: z.age, seve: j.life, humus: j.humusAll, jet: D ? D.jet : 0, gagne: f ? D.jet + f.g : D ? D.jet : 0, dep: f ? f.d : 0, no: f ? E.foncierNb(f) : 0, np: f ? Object.keys(f.p).length : 0, trav: f ? Object.values(f.p).filter(q => q.cr).length : 0, ans: z.ans, faim: z.faim, fin: D ? D.niv : 0 };
}
function lire(TOUT) {
  const cle = r => [r.k, r.mode, r.pays, r.conduite].join('|'), G = {}; for (const r of TOUT) (G[cle(r)] = G[cle(r)] || { f: [], t: [] })[r.temoin ? 't' : 'f'].push(r);
  const H = (r, n) => r.niv[n] ? r.niv[n].h : null, parc = r => r.achats.filter(a => /^[A-E]\d$/.test(a.q)), L = [['Profil', 'Mode', 'Pays', 'Conduite', 'n', 'Niv. 3 (h)', '4', '5', '6', 'jour du 6', '1re parcelle', '8e ouvrage', '7e parcelle', 'dernier achat', 'Plus long vide', 'Classement', 'À dépenser', 'Dépensés', 'Ouvrages', 'Parcelles', 'travaillées', 'Mal nourries', 'Sève ×', 'Humus ×', 'Besoin âge', 'écart']];
  const fin = { dates: [], rythme: [], modes: [], age: [], sobre: [], boucle: [], pays: [] };
  const vide = r => { const T = [H(r, 3)].concat(r.achats.map(a => a.h), [4, 5, 6].map(n => H(r, n)), [Math.min(80, r.h)]).filter(x => x != null && x <= 80).sort((a, b) => a - b); return T.length ? Math.max(...T.slice(1).map((x, i) => x - T[i])) : null; };
  for (const c in G) { const { f, t } = G[c]; if (!f.length) continue; const m = q => med(f.map(q)), x = f[0], rap = q => t.length ? med(f.map(r => { const w = t.find(y => y.g === r.g); return w ? q(r) / q(w) : null; })) : null, n = i => m(r => H(r, i)), nt = q => m(r => { const a = r.achats.filter(y => !/^[A-E]\d$/.test(y.q)); return a[q] ? a[q].h : null; });
    const rs = rap(r => r.seve), rh = rap(r => r.humus), age = Math.max(...f.map(r => r.age)); L.push([x.k, x.mode, x.pays, x.conduite, f.length, fr(n(3), 1), fr(n(4), 1), fr(n(5), 1), fr(n(6), 1), fr(m(r => r.niv[6] ? r.niv[6].j : null), 0), fr(m(r => parc(r)[0] ? parc(r)[0].h : null), 1), fr(nt(7), 0), fr(m(r => parc(r)[6] ? parc(r)[6].h : null), 0), fr(m(r => r.achats.length ? r.achats[r.achats.length - 1].h : null), 0), fr(m(vide), 1), m(r => r.jet), fr(m(r => r.gagne)), fr(m(r => r.dep)), m(r => r.no), m(r => r.np), m(r => r.trav), fr(100 * m(r => r.faim / r.ans)) + ' %', fr(rs, 2), fr(rh, 2), fr(age), fr(Math.max(...f.map(r => r.ecart)))]);
    const bon = ['pauses', 'regulier', 'marathon', 'weekend'].includes(x.k) && x.conduite === 'agro' && (x.pays === 'le sien' || x.pays === 'Moyen' || x.pays === 'Très bon'), nom = `${x.k} ${x.mode} ${x.pays}`;
    if (bon) { fin.dates.push([n(6) != null && n(6) >= 10 && n(6) <= 30 && n(5) - n(4) > n(4) - n(3) && n(6) - n(5) > n(5) - n(4), `${nom} ${fr(n(6), 1)} h`]); fin.rythme.push([m(r => parc(r)[0] ? parc(r)[0].h - H(r, 3) : null) <= 2 && m(vide) <= 10, `${nom} ${fr(m(vide), 1)} h`]); }
    if (bon && x.mode !== 'exigeant') fin.modes.push([m(r => r.no) >= 8 && m(r => r.np) >= 5, `${nom} ${m(r => r.no)} et ${m(r => r.np)}`]);
    fin.age.push([age <= 5e11, `${nom} ${fr(age)}`]); if (rs != null) fin.sobre.push([rs <= 2 && rh <= 1.5, `${nom} × ${fr(rs, 2)} et × ${fr(rh, 2)}`]);
    if (x.mode === 'exigeant' && x.jet) { const b = m(r => (r.gagne - r.jet - F.dons.slice(0, Math.max(0, r.fin - 2)).reduce((a, y) => a + y, 0)) / r.jet); fin.boucle.push([b <= .03, `${nom} ${fr(100 * b, 1)} %`]); }
    if (x.pays === 'Mauvais' && t.length) fin.pays.push([f.every(r => { const w = t.find(y => y.g === r.g); return !w || r.fin >= w.fin; }), `${nom} ${m(r => r.fin)} contre ${med(t.map(r => r.fin))}`]); }
  console.log('\nParties entières : médianes, heures de jeu actif. × : contre le même joueur, même graine, sans foncier. Besoins du classement : le pire.\n'); table(L);
  for (const q in fin) if (fin[q].length) juge(q, fin[q].every(x => x[0]), (fin[q].some(x => !x[0]) ? 'manqué : ' + fin[q].filter(x => !x[0]).map(x => x[1]).join(' ; ') : `${fin[q].length} ligne(s), par exemple ${fin[q][0][1]}`));
}
function conclure() {
  console.log('\nObjectifs :'); let rate = 0; for (const q in R) { const [ok, d] = R[q]; if (!ok && !CONNUS[q]) rate++; console.log(`  ${ok ? 'tenu    ' : CONNUS[q] ? 'manqué, déclaré' : 'NON TENU'}  ${OBJECTIFS[q]}\n              ${d}${!ok && CONNUS[q] ? '\n              ' + CONNUS[q] : ''}`); }
  if (ARG.includes('--controle') && rate) process.exit(1);
}
module.exports = { pose, vivre, conduit, jouer, MOSAIQUE, BRAS_OUVRAGES, OBJECTIFS };
if (require.main === module) {
  if (ARG.includes('--lire')) lire(ARG.filter(a => /\.json$/.test(a)).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8'))));
  else if (ARG.includes('--parties')) {
    const N = ARG.filter((a, i) => /^\d+$/.test(a) && !/^--(profil|mode|pays|conduite|json)$/.test(ARG[i - 1] || '')).map(Number), l = (n, d) => (opt(n) || d).split(','), TOUT = [];
    for (const k of l('--profil', 'pauses,regulier,marathon,weekend')) for (const mode of l('--mode', 'exigeant')) for (const pays of l('--pays', '')) for (const conduite of l('--conduite', 'agro')) for (let g = 0; g < (N[0] || 3); g++) for (const temoin of ARG.includes('--temoin') ? [false, true] : [false]) { TOUT.push(jouer(k, { mode, pays: pays || null, conduite, temoin, heures: N[1] || 100 }, g)); if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(TOUT)); }
    lire(TOUT);
  } else { const q = opt('--seul'); if (!q || q === 'terres') terres(); if (!q || q === 'ecoulement') ecoulement(); if (!q || q === 'ouvrages') ouvrages(); if (!q || q === 'actions') actions(); if (!q || q === 'sauvegarde') sauvegarde(); }
  conclure();
}
