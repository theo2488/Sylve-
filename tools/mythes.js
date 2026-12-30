#!/usr/bin/env node
// Sylve : mesure des animaux mythiques et des arbres d'idées (MYTHES et IDEES, js/economy.js).
//   node tools/mythes.js [parties = 6] [heures = 60]   première apparition, conditions réunies, effet sur l'Humus, la sève et le classement
//   node tools/mythes.js --acceleration                la grande accélération du Kraken : ×10 à ×100, et la preuve qu'on en sort toujours (code 1 sinon)
//   node tools/mythes.js --idees                       effet de chaque idée, seule, sur une parcelle et sur un hameau types
// Joue les parties de tools/parties.js, avec et sans mythiques, aux mêmes graines.
'use strict';
const P = require('./parties.js'), E = P.E, D = P.D, M = E.MYTHES;
const ARGS = process.argv.slice(2), N = ARGS.filter(a => !a.startsWith('--')).map(Number), NB = N[0] || 6, H = N[1] || 60;
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
const e = x => x == null ? '—' : x < 1e5 ? String(Math.round(x * 100) / 100).replace('.', ',') : x.toExponential(1).replace('.', ',').replace('e+', 'e');
const tableau = L => { const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join(''))); };

function suivre(profil, graine, mythes) {
  const R = { ecart: 0, age: 0, retards: 0, envois: 0 }; let env = null, der = 0;
  const j = P.partie(profil, graine, { continuer: true, max: H * 3600, mythes, suivi: (S, G) => {
    if (S.t - der < 60) return; const sc = S.life + G.total; der = S.t;
    if (env) { const x = (sc - env.sc) / Math.max(1, (S.reel - env.reel) / 60); R.ecart = Math.max(R.ecart, x); R.envois++; if (x > P.CLASSEMENT.ecart) R.retards++; }
    R.age = Math.max(R.age, sc / Math.max(1, S.reel / 60)); env = { sc, reel: S.reel };
  } });
  return Object.assign(R, { j });
}
function parties() {
  const QUI = ['regulier', 'pauses', 'marathon', 'assidu'], L = [['Profil', 'Mythiques vus', '1re apparition : 1er quart', 'médiane', '3e quart', 'parties sans', 'Humus ×', 'Sève en tout ×', 'écart sans', 'écart avec', 'envois > plafond', 'âge avec', 'limités']];
  const prets = {}, vus = {}; let tir = 0;
  for (const k of QUI) {
    const profil = Object.assign({}, P.PROFILS_DOMAINE[k].p, { suite: .25, domaine: 'trad' }), A = [], B = [];
    for (let i = 0; i < NB; i++) { A.push(suivre(profil, 1000 + i * 7919, false)); B.push(suivre(profil, 1000 + i * 7919, true)); }
    const un = B.map(r => r.j.mythes.length ? r.j.mythes[0].t / 3600 : Infinity), h = x => x === Infinity || x == null ? `> ${H} h` : x.toFixed(1).replace('.', ',') + ' h';
    for (const r of B) { tir += r.j.tirages; for (const id in r.j.mythePrets) prets[id] = (prets[id] || 0) + r.j.mythePrets[id]; r.j.mythes.forEach(x => { vus[x.id] = (vus[x.id] || 0) + 1; }); }
    const tout = B.flatMap(r => r.j.mythes);
    L.push([profil.nom, (tout.length / NB).toFixed(1).replace('.', ','), h(q(un, .25)), h(q(un, .5)), h(q(un, .75)), un.filter(x => x === Infinity).length + ' sur ' + NB, e(q(B.map((r, i) => r.j.humusAll / A[i].j.humusAll), .5)), e(q(B.map((r, i) => r.j.life / A[i].j.life), .5)),
      e(Math.max(...A.map(r => r.ecart))), e(Math.max(...B.map(r => r.ecart))), `${A.reduce((s, r) => s + r.retards, 0)} → ${B.reduce((s, r) => s + r.retards, 0)} sur ${B.reduce((s, r) => s + r.envois, 0)}`, e(Math.max(...B.map(r => r.age))), tout.filter(x => x.limite).length + ' sur ' + tout.length]);
  }
  console.log(`\nAnimaux mythiques : ${NB} parties par profil, ${H} h de jeu actif, hameau traditionnel, avec et sans mythiques aux mêmes graines.\nPlafonds du classement : écart ${e(P.CLASSEMENT.ecart)}, âge ${e(P.CLASSEMENT.age)} (sève par minute).\n`); tableau(L);
  console.log(`\nConditions réunies, en part des ${tir} rencontres spontanées, et apparitions :\n`);
  tableau([['Mythique', 'Milieu', 'Conditions réunies', 'Chance par rencontre, en moyenne', 'Apparitions', 'Explosion', 'soit, en minutes de production']].concat(E.MYTHE_IDS.map(id => { const x = M.animaux[id], p = (prets[id] || 0) / tir; return [id, x.b, (100 * p).toFixed(1).replace('.', ',') + ' %', p ? '1 sur ' + Math.round(1 / (p * M.chance)) : '—', vus[id] || 0, `×${x.m} pendant ${x.d} s`, Math.round((x.m - 1) * x.d / 60)]; })));
}
function idees() {
  const CAT = E.prodCatalogue(D.plantes, D.animaux), BY = {}; D.plantes.concat(D.animaux).forEach(o => { BY[o.id] = o; });
  const etat = (n, vary) => { const milieux = D.biomes.map(b => b.id).slice(0, n), achetes = {}; D.plantes.filter(p => milieux.includes(p.biome)).forEach((p, i) => { achetes[p.id] = vary ? [35, 22, 16, 12][i % 4] : 30; }); return { milieux, achetes, presents: E.prodPresents(achetes), savoirs: [], saison: null, humus: 100 }; };
  const L = [['Idée (parcelle)', '4 milieux : sève', 'récoltes', 'Émerv.', '9 milieux : sève', 'récoltes', 'Émerv.', 'autres effets']];
  for (const id of E.IDEES.arbres.gevaudan) {
    const r = [id]; for (const n of [4, 9]) { const x = etat(n, true), s = E.prodSante(CAT, x), F = E.ideesFacteurs(null, E.ideesEffets({ [id]: { on: 1 } }, 'gevaudan'), null, x.milieux, s, k => BY[k].biome), a = E.production(CAT, x), b = E.production(CAT, x, F); for (const k of ['S', 'A', 'C']) r.push('×' + (b[k] / a[k]).toFixed(2).replace('.', ',')); }
    r.push(JSON.stringify(E.IDEES.idees[id].e)); L.push(r);
  }
  console.log(''); tableau(L);
  // hameau de niveau 3, conduite traditionnelle, mémoires de 70, dix années : avec l'idée dès le départ
  const W = require('./domaine.js'), T = [['Idée (hameau)', 'Vivres par an', 'besoins', 'Bras', 'État', 'Vitalité', 'Fertilité', 'niveau']];
  for (const st of ['trad', 'agro', 'int']) for (const id of [null].concat(E.IDEES.arbres.oiseaufeu)) {
    if (!W.STRATEGIES[st]) continue;
    const mem = {}; D.biomes.forEach(b => { mem[b.id] = { m: 70, an: 0, prov: 0, n: 70 }; });
    const A = Object.assign({ t: 0 }, E.agrAccueil({ t: 0, mem }, 0)); A.dom = E.domNeuf(A.mem, 'equilibre', 0);
    const C = { ouverts: D.biomes.map(b => b.id), mode: 'equilibre', humus: 1e6, recoltes: 1e9, idees: id ? E.ideesEffets({ [id]: { on: 1 } }, 'oiseaufeu') : null };
    for (let s = 0; s < 40; s++) { W.conduire(A, C, W.STRATEGIES[st], () => {}); E.domAvance(A, C, A.h, A.h + E.SEASON_T); A.h += E.SEASON_T; }
    const Y = E.domTravail(A.dom, C, A.h), N = E.domHameau(A.dom, C, A.h, Y), Z = E.domPiliers(A.dom, C, N);
    T.push([st + ' : ' + (id || 'sans idée'), e(N.total), e(N.besoins), e(Y.bras), e(Z.etat), e(A.dom.vit), e(E.domFertilite(A).total), A.dom.niv]);
  }
  console.log(''); tableau(T); console.log('');
}
// La grande accélération (ACC) : d'abord ce que changent ×10, ×30 et ×100, puis la preuve qu'on en sort toujours.
// jouer : un domaine seul. o : { mem, niv, mode, viv, avant (méthode des terres), ouverts, plan (ordre des compétences), des (saison où l'on commence), dort (saisons de sommeil sur 8), appel }
function jouer(o, ans) {
  const O = D.biomes.map(b => b.id), mem = {}; O.forEach(b => { mem[b] = { m: o.mem, an: 0, prov: 0, n: o.mem }; });
  const A = { accueil: 1, h: 0, mem, dom: E.domNeuf(mem, o.mode, 0) }, C = { ouverts: o.ouverts || O, mode: o.mode, humus: 0, recoltes: 0, acc: o.sans ? null : E.accNeuf() }, av = {};
  A.dom.niv = o.niv; for (const b of E.DOMAINE.terres) E.domAgir(A, C, { t: 'regler', b, met: o.avant === 'repos' ? '' : `${b}-${o.avant || 'trad'}`, cr: 1 });
  for (let i = 0; i < 16; i++) { E.domAvance(A, C, A.h, A.h + E.SEASON_T); A.h += E.SEASON_T; } // quatre ans de vie d'avant
  if (o.viv != null) A.dom.viv = o.viv; for (const b of E.DOMAINE.terres) av[b] = A.dom.terres[b].met + '/' + A.dom.terres[b].cr;
  const etat = () => Math.min(...O.map(b => E.domEtatMilieu(A.dom.mil[b], b))), e0 = O.map(b => E.domEtatMilieu(A.dom.mil[b], b)), R = { sortie: null, pire: 100, f: 9, retour: null, clair: null, refus: 0, sain: true, x: 0, vase: 0, L: [] };
  if (C.acc) E.accDemarre(A.dom, C.acc, A.h); const plan = (o.plan || []).slice(), t0 = A.h; R.trouble = A.dom.mil.mare.ph >= E.DOMAINE.situations.claire;
  for (let s = 1; s <= ans * 4; s++) {
    if (o.dort && s % 8 === 1) E.domAgir(A, C, { t: 'dormir' }); if (o.dort && s % 8 === 1 + o.dort) E.domAgir(A, C, { t: 'reveiller' });
    E.domAvance(A, C, A.h, A.h + E.SEASON_T); A.h += E.SEASON_T;
    if (C.acc && C.acc.on === 1) { if (E.accTient(C.acc, 'friche') && !E.domAgir(A, C, { t: 'regler', b: 'friche', met: '', cr: 0 }).ok) R.refus++; if (o.appel) E.domAgir(A, C, { t: 'appel' }); if (s > (o.des || 0)) while (plan.length && E.domAgir(A, C, { t: 'acc', id: plan[0] }).ok) plan.shift(); }
    const m = A.dom.mil.mare, f = E.domFacteurs(A, C); R.pire = Math.min(R.pire, etat()); R.x = Math.max(R.x, E.accRecoit(A, C, 'mare')); R.vase = Math.max(R.vase, m.vase); if (f) R.f = Math.min(R.f, ...Object.values(f.seve));
    if (C.acc && C.acc.on === 2 && R.sortie == null) { R.sortie = s; R.rendu = E.DOMAINE.terres.every(b => A.dom.terres[b].met + '/' + A.dom.terres[b].cr === av[b] || (o.ouverts && !o.ouverts.includes(b))); }
    if (R.sortie != null || o.sans) { if (R.clair == null && !A.dom.tr && m.ph < E.DOMAINE.situations.claire) R.clair = s; if (R.retour == null && O.every((b, i) => E.domEtatMilieu(A.dom.mil[b], b) >= e0[i] - 3)) R.retour = s; }
    if (JSON.stringify(A.dom).includes('null')) R.sain = false; if (s % 4 === 0) R.L.push({ mare: m.ph, marais: Math.max(A.dom.mil.marais.ph, A.dom.mil.marais.te), foret: Math.max(A.dom.mil.foret.ph, A.dom.mil.foret.te), vase: m.vase, x: E.accRecoit(A, C, 'mare') });
  }
  R.niv = A.dom.niv; R.acc = C.acc; R.t0 = t0; return R;
}
const PLANS = { court: ['mesurer', 'friche', 'prairie', 'mare', 'sortir'], prudent: ['mesurer', 'doser', 'couvrir', 'mare', 'restaurer', 'friche', 'prairie', 'sortir'] };
function acceleration() {
  const P0 = E.ACC.paliers.slice(), L = [['Pertes', 'an 1 : mare', 'marais', 'an 3 : mare', 'marais', 'vase', 'la mare reçoit', 'puis sortie : eau claire après', 'état d’avant après']];
  // le palier tenu fixe pendant trois ans, puis la voie courte : combien de temps pour guérir ?
  for (const k of P0) { E.ACC.paliers = [k]; const r = jouer({ mem: 64, niv: 2, mode: 'equilibre', plan: PLANS.court, des: 12 }, 20), a = r.L[0], c = r.L[2], n = x => x == null ? '—' : e((x - r.sortie) / 4) + ' an(s)'; L.push(['×' + k, e(a.mare), e(a.marais), e(c.mare), e(c.marais), e(c.vase), `${Math.round(c.x)} fois ce qu’elle supporte`, n(r.clair), n(r.retour)]); }
  E.ACC.paliers = P0; console.log('\nLa grande accélération. Charges de 0 à 100 ; la dernière partie compte en années du domaine (une heure de jeu actif chacune).\n'); tableau(L);
  const T = [['Voie', 'cas', 'non sortis', 'saisons avant la sortie', 'pire état', 'pire facteur de sève', 'eau claire, après la sortie (si elle l’était avant)', 'état d’avant, après la sortie', 'choix rendus']]; let faute = 0;
  for (const v of ['court', 'court, avec appels', 'prudent', 'prudent, après 10 ans sans agir', 'court, un sommeil sur deux']) {
    const G = []; for (const mem of [0, 39, 95]) for (const niv of [1, 3]) for (const mode of ['paisible', 'equilibre', 'exigeant']) for (const viv of [0, 12]) for (const avant of ['repos', 'trad', 'int']) for (const ouverts of [null, ['friche']])
      G.push(Object.assign(jouer({ mem, niv, mode, viv, avant, ouverts, plan: PLANS[v.split(',')[0]], des: /10 ans/.test(v) ? 40 : 0, dort: /sommeil/.test(v) ? 4 : 0, appel: /appels/.test(v) }, /10 ans/.test(v) ? 30 : 20), { mode, n0: niv }));
    const non = G.filter(r => r.sortie == null || !r.sain || r.niv !== r.n0).length, pais = G.filter(r => r.mode === 'paisible' && r.f < 1).length, s = G.map(r => r.sortie), an = k => { const N = G.filter(r => k !== 'clair' || !r.trouble), x = N.filter(r => r[k] != null).map(r => (r[k] - r.sortie) / 4); return `${e(q(x, .5))} an(s), ${e(Math.max(...x))} au pire${x.length < N.length ? `, ${N.length - x.length} pas en ${/10 ans/.test(v) ? 30 : 20} ans` : ''}`; };
    faute += non + pais + G.filter(r => !r.rendu || r.refus < 1).length; T.push([v, G.length, non, `${Math.min(...s)} à ${Math.max(...s)}`, e(Math.min(...G.map(r => r.pire))), `×${e(Math.min(...G.map(r => r.f)))} (Paisible : ×${e(Math.min(...G.filter(r => r.mode === 'paisible').map(r => r.f)))})`, an('clair'), an('retour'), G.filter(r => r.rendu).length + ' sur ' + G.length]);
  }
  console.log('\nPreuve de sortie : héritages de 0 à 95, niveaux 1 à 3, trois modes, grenier vide ou non, Humus à zéro, terres au repos, traditionnelles ou intensives, neuf milieux ouverts ou la friche seule.\n'); tableau(T);
  console.log(faute ? `\nÉCHEC : ${faute} défaut(s).` : '\nAucune impasse : tous les cas sortent, sans Vivres ni Humus, sans perdre de niveau, et jamais sous ×1 en Paisible.'); if (faute) process.exitCode = 1;
}
module.exports = { jouer, PLANS };
if (require.main === module) { if (ARGS.includes('--idees')) idees(); else if (ARGS.includes('--acceleration')) acceleration(); else parties(); }
