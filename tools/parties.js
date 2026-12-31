#!/usr/bin/env node
// Sylve : parties de test.
// Fait jouer une centaine de parties complètes à dix profils de joueurs (rythme, façon d'acheter, usage du Renouveau, mode)
// avec toutes les règles du jeu : achats, chantiers, rencontres, sorties, ravageurs, Basculement, hors ligne, Renouveau et savoirs.
// Utilisation : node tools/parties.js [parties par profil = 12] [--json fichier] [--sans savoir1,savoir2] [--profil nom] [--bilan] [--domaine [--version 2]]
// --bilan : au lieu du tableau principal, la distribution de la note du bilan écologique (js/economy.js, AGR) par profil.
// --domaine : au lieu du tableau principal, des profils qui accueillent le hameau (ou non) et continuent à renouveler une fois l'arbre complet :
//   Humus, sève par minute, rythme des cycles et besoin du classement, selon la façon de conduire le domaine (stratégies de tools/domaine.js).
// --version 2 : le domaine avec les règles des neuf territoires et des niveaux 4 à 6, sans toucher à l'interrupteur du jeu (DOMAINE.version).
// Lit les mêmes règles que le jeu (js/data.js et js/economy.js).
'use strict';
global.window = globalThis;
require('../js/data.js'); require('../js/economy.js');
if (process.argv.includes('--version')) window.SYLVE_ECO.domVersion(+process.argv[process.argv.indexOf('--version') + 1]);
const D = window.SYLVE, E = window.SYLVE_ECO, SK = E.SKILL, fs = require('fs');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const NB = +process.argv[2] || 12, ORDER = D.biomes.map(b => b.id);
const PL = D.plantes, AN = D.animaux, BY = {}; PL.concat(AN).forEach(o => { BY[o.id] = o; });
const RAR = E.RAR, ENC = E.ENC, RI = Object.fromEntries(RAR.map((x, i) => [x[0], i]));
// structure de l'arbre : [savoir, coût, prérequis]
const BR = E.TREE_IDS, PV = E.PIVOT_IDS;
const NODES = {};
for (const k in BR) BR[k].forEach((id, j) => { NODES[id] = { c: E.NODE_COST[j], need: j ? [BR[k][j - 1]] : [] }; });
for (const id in PV) NODES[id] = { c: E.PIVOT_COST, need: PV[id].flatMap(k => BR[k].slice(0, 2)) };
const TREE_COST = Object.values(NODES).reduce((s, n) => s + n.c, 0);
const SANS = new Set((arg('--sans') || '').split(',').filter(Boolean)); // savoirs achetés mais sans effet (mesure de leur utilité)

// Profils. seances : [minutes actives, heures d'absence] répétées ; tic : secondes entre deux actions ; observe : part des rencontres cliquées.
const PROFILS = {
  marathon: { nom: 'Marathonien', d: '3 h par jour, achats au mieux', seances: [[90, 4], [90, 17]], tic: 5, achat: 'opt', observe: .95, sorties: 1, renouveau: 'tot', mode: 'equilibre' },
  regulier: { nom: 'Régulier', d: '2 × 30 min par jour, suit « Meilleur choix »', seances: [[30, 10], [30, 13]], tic: 12, achat: 'badge', observe: .85, sorties: 1, renouveau: 'sommet', mode: 'equilibre' },
  pauses: { nom: 'Petites pauses', d: '4 × 8 min par jour', seances: [[8, 4], [8, 4], [8, 4], [8, 11.5]], tic: 15, achat: 'badge', observe: .7, sorties: .5, renouveau: 'sommet', mode: 'paisible' },
  weekend: { nom: 'Week-end', d: '1 h tous les 3 jours', seances: [[60, 71]], tic: 12, achat: 'badge', observe: .8, sorties: 1, renouveau: 'sommet', mode: 'equilibre' },
  arriere: { nom: 'Onglet ouvert', d: "jeu en fond, un regard toutes les 5 min", seances: [[240, 20]], tic: 300, achat: 'badge', observe: .5, sorties: .5, renouveau: 'sommet', mode: 'equilibre' },
  impulsif: { nom: 'Impulsif', d: 'achète dès qu’il peut, le moins cher', seances: [[30, 10], [30, 13]], tic: 10, achat: 'cheap', observe: .8, sorties: 1, renouveau: 'jamais', mode: 'equilibre' },
  mono: { nom: 'Monoculture', d: 'une seule espèce par milieu', seances: [[30, 10], [30, 13]], tic: 12, achat: 'mono', observe: .8, sorties: .5, renouveau: 'sommet', mode: 'equilibre' },
  collection: { nom: 'Collectionneur', d: 'vise les animaux et les sorties', seances: [[40, 23.3]], tic: 12, achat: 'variete', observe: 1, sorties: 1, renouveau: 'sommet', mode: 'equilibre', branche: 'C' },
  exigeant: { nom: 'Exigeant', d: 'mode difficile, bon joueur', seances: [[45, 23.25]], tic: 8, achat: 'opt', observe: .9, sorties: 1, renouveau: 'tot', mode: 'exigeant' },
  sans: { nom: 'Sans Renouveau', d: 'refuse de repartir à zéro', seances: [[45, 23.25]], tic: 10, achat: 'opt', observe: .9, sorties: 1, renouveau: 'jamais', mode: 'equilibre' }
};
// Profils ajoutés pour --bilan seulement (ils peuplent le bas et le milieu de l'échelle) : le tableau principal ne les joue pas.
const PROFILS_BILAN = {
  presse: Object.assign({}, PROFILS.regulier, { nom: 'Régulier pressé', renouveau: 'tot' }),
  monopresse: Object.assign({}, PROFILS.mono, { nom: 'Monoculture pressée', renouveau: 'tot' }),
  cheaptot: Object.assign({}, PROFILS.impulsif, { nom: 'Impulsif qui renouvelle tôt', renouveau: 'tot' })
};
const AGR_ESP = {}; ORDER.forEach(b => { AGR_ESP[b] = PL.filter(p => p.biome === b).map(p => p.id); });
const MAX_ACTIF = 60 * 3600, MAX_JOURS = 120;
let DOMAINE = null; const domaine = () => DOMAINE || (DOMAINE = require('./domaine.js')); // chargé seulement si un profil a un domaine

// ---------- production : une seule écriture, production() dans js/economy.js ----------
const CAT = E.prodCatalogue(PL, AN);
// ÉCART VOLONTAIRE avec le jeu, reproduit tel quel en attendant une décision (voir docs/conception.md, § 6) :
// ici les animaux ignorent les savoirs de milieu (« humus_vivant », « haies ») et le milieu basculé ; le jeu les leur applique.
const ECARTS = { animauxHorsMilieu: true };
// Description neutre d'une partie simulée, telle que production() l'attend. G : le cycle en cours ; S : ce qui traverse les Renouveaux.
// Les pieds présents sont les valeurs nominales (d'office + achetés + offerts) ; un seul milieu basculé à la fois (G.deg).
// La saison d'une partie simulée : celle du cycle, ou celle du domaine une fois le hameau accueilli (comme saison() dans le jeu).
const saisonDe = (G, S) => E.seasonAt(S.dom && S.dom.A.accueil ? S.dom.A.h : S.t - G.t0);
function decrire(G, S) {
  const effets = {}; let my = 0; G.buffs.forEach(x => { if (x.u > S.t) { if (x.my) my = x.m; else x.b.forEach(b => { effets[b] = (effets[b] || 1) * x.m; }); } }); if (my && !S.calme) E.mytheEffets(effets, my);
  return { milieux: G.open, presents: E.prodPresents(G.b, G.off), achetes: G.b, savoirs: [...S.nodes].filter(id => !SANS.has(id)), ravageur: G.pest ? G.pest.id : null,
    degrades: G.deg ? { [G.deg.b]: true } : {}, effets, saison: saisonDe(G, S).id, humus: S.humusAll, terreau: S.terreau, collection: S.enc.coll, animauxVus: Object.keys(S.enc.seen).length, mythes: S.mythes ? E.mytheBonus(S.mythes) : 0 };
}
// Débits d'une partie simulée, sous les noms que ce fichier emploie (stab : Équilibre ; sh : parts ; n : couvert total ; div : bonus de diversité).
function debitsPartie(G, S) {
  const p = E.production(CAT, decrire(G, S), S.dom ? E.domFacteurs(S.dom.A, S.dom.C) : null, ECARTS), h = p.h;
  return { S: p.S, A: p.A, C: p.C, stab: p.R, sh: h.share, max: h.max, maxId: h.maxId, n: h.couvert, div: h.mult, perm: p.perm, eff: h.eff };
}

function rng(s) { let a = s >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function partie(P, graine, opt) {
  opt = opt || {}; const R = rng(graine), M = E.MODES[P.mode];
  const S = { t: 0, reel: 0, life: 0, humus: 0, humusAll: 0, nodes: new Set(opt.nodes || []), runs: 0, terreau: 0, enc: { pity: 0, seen: {}, coll: 0 }, exp: {} };
  const J = { milieux: {}, cycles: [], renc: 0, encAtt: 0, pest: 0, pestT: 0, bascul: 0, morts: 0, achats: 0, attentes: [], premier: {}, humus1: null, arbre: null, collec: null, sommet: null, noeuds: [], achatsMin: [], fin: null };
  let G, r, sale;
  // Bilan écologique : mêmes compteurs que le jeu (G.agr), tenus à côté de la partie sans rien y changer (aucun tirage, aucun calcul partagé).
  const AG = { m: {}, mem: {}, t0: 0 }; J.agr = { bilans: [], vif: () => agrNotes() };
  const agrM = b => AG.m[b] || (AG.m[b] = { ouv: 0, eq: 0, pest: 0, basc: 0 });
  const agrAchats = b => AGR_ESP[b].map(id => G.b[id] || 0);
  const agrFaune = b => { const L = AN.filter(a => a.biome === b); return L.length ? L.filter(a => S.enc.seen[a.id]).length / L.length : 1; };
  function agrPas(dt) {
    const pb = G.pest ? BY[G.pest.id].biome : null;
    for (const b of G.open) {
      const m = agrM(b), c = AGR_ESP[b].map(id => own(id) * E.cover(id)), n = c.reduce((q, x) => q + x, 0);
      m.ouv += dt; if (E.agrEquilibre(agrAchats(b), n ? Math.max(...c) / n : 0)) m.eq += dt; if (b === pb) m.pest += Math.min(dt, Math.max(0, G.pest.left));
    }
  }
  function agrNotes() { const N = {}; for (const b of G.open) { const m = agrM(b); N[b] = E.agrNote({ achats: agrAchats(b), faune: agrFaune(b), ouv: m.ouv, eq: m.eq, pest: m.pest, basc: m.basc, deg: !!(G.deg && G.deg.b === b) }); } return N; }
  function agrBilan() {
    const N = agrNotes(), cyc = S.t - AG.t0, an = S.dom ? E.agrAn(S.dom.A.h) : E.agrAn(S.t), notes = {};
    for (const b in N) { notes[b] = N[b] ? N[b].note : null; AG.mem[b] = E.agrMemoire(AG.mem[b] || null, notes[b], cyc, an); }
    J.agr.bilans.push({ t: S.t, duree: cyc, notes, detail: N, mem: JSON.parse(JSON.stringify(AG.mem)) }); AG.m = {}; AG.t0 = S.t;
  }
  const has = id => S.nodes.has(id) && !SANS.has(id);
  // Domaine (option P.domaine : une stratégie de tools/domaine.js, ou « aucune ») : l'état est celui du jeu (G.agr), les règles celles de js/economy.js.
  // Accueil dès le début du cycle qui suit le premier Renouveau ; la stratégie est consultée une fois par saison.
  function domPas(dt, absent) {
    const X = S.dom; X.C.ouverts = G.open; X.C.absent = absent; X.C.humus = S.nodes.size < Object.keys(NODES).length ? 0 : S.humus; X.C.recoltes = G.rec;
    const s = Math.floor(X.A.h / E.SEASON_T); if (s !== X.saison && !absent) { X.saison = s; X.A.mem = AG.mem; domaine().conduire(X.A, X.C, domaine().STRATEGIES[P.domaine], (quoi, n) => { S.humus -= n || 0; X.humus += n || 0; }); }
    const h0 = X.A.h; E.domAvance(X.A, X.C, h0, h0 + dt); X.A.h = h0 + dt; if (Math.floor(X.A.h / E.DOMAINE.pas) !== Math.floor(h0 / E.DOMAINE.pas)) sale = true;
    if (X.niv !== X.A.dom.niv) { X.niv = X.A.dom.niv; J.domaine.niveaux[X.niv] = J.domaine.niveaux[X.niv] || X.A.h; J.domaine.actif[X.niv] = J.domaine.actif[X.niv] || { t: S.t, jour: S.reel / 86400 }; }
  }
  function domAccueil() { const A = Object.assign({ t: S.t }, E.agrAccueil({ t: S.t, mem: AG.mem }, 0)); AG.mem = A.mem; A.dom = E.domNeuf(A.mem, P.mode, A.h); S.dom = { A, C: { ouverts: G.open, mode: P.mode }, saison: -1, humus: 0, niv: 1 }; J.domaine = { t: S.t, niveaux: { 1: 0 }, actif: { 1: { t: S.t, jour: S.reel / 86400 } }, dom: () => S.dom };
    for (const b of E.DOMAINE.terres) if (!E.DOMAINE.ouvre[b] && !G.open.includes(b) && AG.mem[b]) G.open.push(b); sale = true; } // comme domAccueillir() (js/jeu/domaine.js) : le hameau rouvre la prairie et la mare
  const neuf = garde => { G = { seve: 0, rec: garde || 0, emerv: 0, total: 0, b: {}, off: {}, open: ['friche'], proj: null, t0: S.t, reel0: S.reel, buffs: [], sorties: 0, next: 150, pest: null, pestT: 0, rain: 0, tip: 0, obs: 0, gs: 0, gd: [], deg: null, dead: 0 }; sale = true; };
  neuf(0);
  if (opt.recolte) G.rec = opt.recolte;
  if (opt.etat) { G.b = opt.etat.bought; G.open = opt.etat.unl; S.nodes = new Set(opt.etat.nodes); S.humusAll = opt.etat.humusAll; S.enc = opt.etat.enc; S.terreau = opt.etat.terreau || 0; }
  let dernDec = 0; const decision = () => { const w = S.t - dernDec; if (S.runs === 0) J.attentes.push(w); dernDec = S.t; };
  const own = id => (E.START[id] || 0) + (G.b[id] || 0) + (G.off[id] || 0);
  const cout = (o, k) => Math.ceil(E.costOf(o, k) * (has('pepiniere') ? SK.pepiniere : 1));
  const eff = (raw, b) => E.effCount(raw, b, has('seuils') ? SK.sauvages : 0, has('resilience') ? SK.palier : 0);
  const seuil = b => Math.round(E.PROJ[b].reveal * (has('succession') ? SK.chantiers : 1)); // sève totale à atteindre : un chantier ne coûte rien
  const pen = q => E.penalty(q - (has('seuils') ? SK.seuils : 0));
  // Production : le calcul est celui du jeu (production() dans js/economy.js) ; ici, seulement le cache et l'oubli des effets finis.
  function calc() {
    if (!sale) return r; sale = false;
    G.buffs = G.buffs.filter(x => x.u > S.t);
    return (r = debitsPartie(G, S));
  }
  if (opt.sortie) { const c = calc(); opt.sortie({ S: Math.round(c.S * 600) / 10, A: Math.round(c.A * 600) / 10, C: Math.round(c.C * 600) / 10 }); return J; }
  const nx = () => ORDER.find(b => !G.open.includes(b));
  function ouvre(b) { G.open.push(b); G.proj = null; sale = true; decision(); if (S.runs === 0) J.milieux[b] = { actif: S.t, jour: S.reel / 86400 }; if (b === 'montagne' && !J.sommet) J.sommet = { actif: S.t, jour: S.reel / 86400, run: S.runs }; }
  function tirage() {
    const pool = i => AN.filter(a => G.open.includes(a.biome) && RI[a.rarete] === i); if (!AN.some(a => G.open.includes(a.biome))) return null;
    const lo = S.enc.pity >= (has('oeil') ? SK.oeil : 40) - 1 ? 2 : 0, w = i => RAR[i][1] * (has('mare_peda') && i >= 2 ? 2 : 1); let sum = 0; for (let i = lo; i < 5; i++) sum += w(i);
    let x = R() * sum, k = lo; for (let i = lo; i < 5; i++) { x -= w(i); if (x <= 0) { k = i; break; } }
    let p = pool(k); while (!p.length && k > 0) { k--; p = pool(k); } if (!p.length) { k = 0; while (!p.length && k < 4) { k++; p = pool(k); } } if (!p.length) return null; { const nv = p.filter(a => !S.enc.seen[a.id]); if (nv.length && R() < .5) p = nv; } // une espèce jamais vue passe une fois sur deux devant les autres
    S.enc.pity = k >= 2 ? 0 : S.enc.pity + 1; return { id: p[Math.floor(R() * p.length)].id, k };
  }
  function observe(e) {
    const f = ENC[e.id], c = calc(), g = calme(c) * RAR[e.k][3]; G.seve += g; G.total += g; J.renc++; G.obs++; J.premier.gainRenc = (J.premier.gainRenc || 0) + g;
    if (f.b) G.buffs.push({ b: f.b, m: f.m, u: S.t + f.d * ((S.enc.seen[e.id] || 0) >= 5 ? 1.5 : 1) * (has('oeil') ? SK.bonusDuree : 1) }); if (f.emerv) G.emerv += c.C * f.emerv;
    if (f.seed) ORDER.filter(b => G.open.includes(b)).forEach(b => { const q = PL.filter(p => p.biome === b).sort((x, y) => own(x.id) - own(y.id))[0]; G.off[q.id] = (G.off[q.id] || 0) + f.seed; });
    if (!S.enc.seen[e.id]) { S.enc.coll += RAR[e.k][4]; decision(); } S.enc.seen[e.id] = (S.enc.seen[e.id] || 0) + 1; sale = true;
    if (!J.collec && Object.keys(S.enc.seen).length === AN.length) J.collec = { actif: S.t, jour: S.reel / 86400 };
  }
  // Animaux mythiques : seulement avec opt.mythes (tools/mythes.js), avec leur propre suite de hasard. Sans l'option, la partie est celle d'avant.
  const RM = opt.mythes ? rng(graine ^ 0x5bd1e995) : null; if (opt.mythes) { S.mythes = {}; J.mythes = []; J.mythePrets = {}; J.tirages = 0; }
  function mythe() { // une recherche : la piste d'un mythique prêt, un jamais vu d'abord
    const px = E.mythePrix(calc().C); if (G.emerv < px) return false;
    const p = E.prodSante(CAT, decrire(G, S)), c = { ouverts: G.open, saison: saisonDe(G, S).id, achats: G.b, vus: S.enc.seen, pluie: has('pluie') && S.t - G.t0 > SK.pluie[0] ? G.rain : null, sain: !G.pest && !G.deg, sante: p, mythes: S.mythes, milieuDe: id => BY[id].biome };
    const L = E.MYTHE_IDS.filter(id => E.mythePret(id, c)), id = L.find(x => !S.mythes[x]) || L[0]; if (!id) return false;
    G.emerv -= px; J.tirages++; J.mythePrets[id] = (J.mythePrets[id] || 0) + 1; if (!E.mytheCherche(id, c, RM())) return false;
    const x = E.mytheExplosion(id, calc().S * 60); S.mythes[id] = (S.mythes[id] || 0) + 1; G.buffs.push({ b: ORDER.slice(), m: x.m, u: S.t + x.d, my: 1 }); sale = true;
    J.mythes.push({ id, t: S.t, reel: S.reel, premiere: S.mythes[id] === 1, m: x.m, d: x.d, limite: x.limite }); return true;
  }
  // la sève sans l'explosion en cours : ce que comptent les rencontres et l'absence (seveCalme() du jeu)
  const calme = c => { if (!S.mythes || !G.buffs.some(x => x.my && x.u > S.t)) return c.S; S.calme = true; const s = debitsPartie(G, S).S; S.calme = false; return s; };
  const produit = dt => { const c = calc(); G.seve += c.S * dt; G.total += c.S * dt; G.rec += c.A * dt; G.emerv += c.C * dt; };
  function acheter(max) {
    let fait = 0;
    for (; fait < max;) {
      const c = calc(), L = PL.filter(p => G.open.includes(p.biome) && (G.b[p.id] || 0) < E.CAP); if (!L.length) break;
      const garde = 0, manqueA = false;
      let best = null, bv = 0;
      if (P.achat === 'cheap') { best = L.reduce((m, p) => cout(p, G.b[p.id] || 0) < cout(m, G.b[m.id] || 0) ? p : m); }
      else if (P.achat === 'mono') { const last = G.open[G.open.length - 1]; best = PL.filter(p => p.biome === last && (G.b[p.id] || 0) < E.CAP).sort((x, y) => y.S - x.S)[0]; }
      else for (const p of L) {
        const b0 = G.b[p.id] || 0, raw = own(p.id), c1 = cout(p, b0), y = manqueA && P.achat === 'opt' ? p.A * E.TIER[p.biome] / 60 * E.AF : E.yieldS(p) * pen(c.sh[p.id]);
        let v = y * (eff(raw + 1, b0 + 1) - eff(raw, b0)) / c1;
        if (P.achat === 'opt') { const m = E.nextMile(b0); if (m) { let cs = 0; for (let i = b0; i < m; i++) cs += cout(p, i); v = Math.max(v, y * (eff(raw + m - b0, m) - eff(raw, b0)) / cs); } }
        if (P.achat === 'variete') v /= 1 + b0 * .05;
        if (P.achat === 'opt' && G.seve - c1 < garde) continue;
        if (v > bv) { bv = v; best = p; }
      }
      if (!best) break; const k = G.b[best.id] || 0, c1 = cout(best, k); if (G.seve - c1 < garde) break;
      const lv = E.level(k); G.seve -= c1; G.b[best.id] = k + 1; sale = true; fait++; J.achats++;
      if (E.level(k + 1) > lv || k === 0) decision();
    }
    return fait;
  }
  function savoirs() {
    const pref = P.branche ? [P.branche, 'S', 'A', 'R'] : ['S', 'A', 'C', 'R'];
    for (let go = true; go;) {
      go = false; const dis = Object.keys(NODES).filter(id => !S.nodes.has(id) && NODES[id].need.every(x => S.nodes.has(x)) && NODES[id].c <= S.humus);
      if (!dis.length) break; const rang = id => { for (const k in BR) if (BR[k].includes(id)) return pref.indexOf(k); return 1.5; };
      dis.sort((a, b) => NODES[a].c - NODES[b].c || rang(a) - rang(b)); const id = dis[0]; S.humus -= NODES[id].c; S.nodes.add(id); J.noeuds.push([id, S.t]); sale = true; go = true;
      if (S.nodes.size === Object.keys(NODES).length && !J.arbre) J.arbre = { actif: S.t, jour: S.reel / 86400, run: S.runs };
    }
  }
  // une fois l'arbre complet, l'Humus approfondit le terreau
  function terreau() { if (S.nodes.size < Object.keys(NODES).length) return; const garde = S.dom && domaine().STRATEGIES[P.domaine].savoirs ? E.DOMAINE.version > 1 ? Object.keys(E.DOMAINE.savoirs).reduce((q, k) => { const x = E.DOMAINE.savoirs[k]; return q + (x.niveau <= S.dom.A.dom.niv + 1 && !S.dom.A.dom.sav.includes(k) ? x.cout : 0); }, 0) : S.dom.A.dom.sav.length < 2 ? 80 : 0 : 0; while (S.humus - garde >= E.terreauCost(S.terreau)) { S.humus -= E.terreauCost(S.terreau); S.terreau++; sale = true; } }
  const domF = () => S.dom ? E.domFertilite(S.dom.A).total : 1; // Fertilité du pays
  function renouveau() {
    if (P.renouveau === 'jamais' || !G.open.includes(E.RENEW_AT) || G.proj) return; let g = E.humusFor(G.total); if (g < 1) return;
    const cyc = S.t - G.t0, besoin = Object.keys(NODES).some(id => !S.nodes.has(id));
    // « tot » : quand le cycle en cours rapporte assez pour doubler l'élan ; « sommet » : une fois la montagne vue
    const go = P.suite && !besoin ? cyc > 600 && g * domF() >= S.humusAll * P.suite : P.renouveau === 'tot' ? g >= Math.max(3, S.humusAll * .6) && besoin : G.open.includes('montagne') && besoin && cyc > 600;
    if (!go) return;
    const ouverts = G.open; if (S.dom) g = Math.floor(E.humusFor(G.total) * domF());
    agrBilan(); if (S.dom) S.dom.A.mem = AG.mem; S.humus += g; S.humusAll += g; if (J.humus1 == null) J.humus1 = S.t; J.cycles.push({ duree: cyc, jours: (S.reel - G.reel0) / 86400, humus: g, milieux: G.open.length, total: G.total }); S.life += G.total; S.runs++; savoirs(); terreau(); neuf(has('greniers') ? G.rec : 0); if (S.dom) { G.open = ['friche'].concat(E.domGardes(S.dom.A.dom).filter(b => b !== 'friche' && ouverts.includes(b))); sale = true; } else if (P.domaine) domAccueil(); decision(); 
  }
  const fini = () => J.sommet && J.arbre && J.collec;
  let i = 0;
  while (S.t < (opt.max || MAX_ACTIF) && S.reel < (opt.jours || MAX_JOURS) * 86400) {
    const [min, abs] = P.seances[i++ % P.seances.length], fin = S.t + min * 60; let act = 0;
    while (S.t < fin) {
      const dt = Math.min(10, P.tic, fin - S.t); agrPas(dt); produit(dt); if (S.dom) domPas(dt, false); S.t += dt; S.reel += dt; act += dt; if (opt.suivi) opt.suivi(S, G, calc, J); if (G.buffs.length || saisonDe(G, S) !== G.sai) { G.sai = saisonDe(G, S); sale = true; }
      if (G.proj) { const b = G.proj.b; G.proj.p += dt / (E.PROJ[b].dur * (has('succession') ? SK.succession : 1) * (saisonDe(G, S).proj || 1)); if (G.proj.p >= 1) ouvre(b); }
      // rencontres (elles attendent le clic)
      if (!G.pend) { G.next -= dt; if (G.next <= 0) { G.next = (120 + R() * 120) * (has('floraison') ? SK.floraison : 1) * (saisonDe(G, S).enc || 1); const e = tirage(); if (e) { G.pend = e; } } }
      if (RM && (S.piste = (S.piste || 0) + dt) >= E.MYTHES.pas) { S.piste = 0; mythe(); }
      if (has('pluie')) { G.rain += dt; if (G.rain >= SK.pluie[0]) { G.rain = 0; const c = calc(), g = calme(c) * (SK.pluie[2] - 1) * SK.pluie[1]; G.seve += g; G.total += g; } }
      if (M.pest) {
        const c = calc();
        if (G.pest) { J.pestT += dt; G.pest.left -= dt; if (M.death) { G.dead += dt; if (G.dead >= E.DEATH_EVERY && (G.b[G.pest.id] || 0) > 0) { G.dead = 0; G.b[G.pest.id]--; J.morts++; sale = true; } } if (G.pest.left <= 0 || c.sh[G.pest.id] < E.PEST.from - .05) { G.pest = null; sale = true; } }
        else { G.pestT += dt; if (G.pestT >= E.PEST.every) { G.pestT = 0; const f = E.PEST.from + (has('seuils') ? SK.seuils : 0); if (c.max > f && own(c.maxId) >= E.PEST.minN && R() < (c.max - f) * E.PEST.k * (1 - c.stab / 200) * (has('auxiliaires') ? SK.auxiliaires : 1)) { G.pest = { id: c.maxId, left: E.PEST.dur * (has('genie') ? SK.genie : 1) }; J.pest++; sale = true; } } }
        if (c.max > E.TIP.share) { G.tip += dt; if (G.tip >= E.TIP.time) { G.tip = 0; J.bascul++; G.deg = { b: BY[c.maxId].biome, left: null }; agrM(G.deg.b).basc++; sale = true; } } else G.tip = Math.max(0, G.tip - 2 * dt);
      }
      if (G.deg && G.deg.left != null) { G.deg.left -= dt; if (G.deg.left <= 0) { G.deg = null; sale = true; } }
      if (act >= P.tic) {
        act = 0; const n = nx();
        if (G.pend) { if (R() < P.observe) observe(G.pend); else J.encAtt++; G.pend = null; }
        const co = Math.round(30 * Math.pow(has('carnet') ? SK.sortie : 1.25, G.sorties)); if (P.sorties && G.emerv >= co && R() < P.sorties) { const e = tirage(); if (e) { G.emerv -= co; G.sorties++; observe(e); } }
        if (G.pest) { const c = calc(), k = Math.max(20, Math.round(c.A * E.PEST.cure)); if (G.rec >= k) { G.rec -= k; G.pest = null; sale = true; } }
        if (G.deg && G.deg.left == null) { const c = calc(), k = Math.max(E.TIP.minCost, Math.round(c.A * E.TIP.cure)); if (G.rec >= k) { G.rec -= k; G.deg.left = E.TIP.dur; } }
        if (n && !G.proj && G.total >= seuil(n)) {
          decision(); if (E.PROJ[n].cine) { S.t += 25; S.reel += 25; ouvre(n); } else G.proj = { b: n, p: 0 };
        }
        // objectifs du cycle
        for (const g of E.goalSet(S.runs, G.gs)) if (!G.gd.includes(g.k)) { const B = Object.values(G.b), v = { obs: G.obs, sorties: G.sorties, especes: B.filter(x => x >= 5).length, paliers: B.reduce((q, x) => q + E.level(x), 0), plants: B.reduce((q, x) => q + x, 0) }[g.k]; if (v >= g.n) { G.gd.push(g.k); const h = E.goalHumus(G.gs); S.humus += h; S.humusAll += h; J.objectifs = (J.objectifs || 0) + 1; sale = true; } }
        if (G.gd.length >= E.goalSet(S.runs, G.gs).length) { G.gs++; G.gd = []; }
        if (S.humus > 0 && J.objectifs) { savoirs(); terreau(); }
        acheter(P.tic >= 60 ? 60 : Math.max(2, Math.round(P.tic / 1.5))); if (opt.stop && opt.stop(G, S, J)) return J.t = S.t, J; renouveau();
      }
      if (fini() && !J.fin) { J.fin = { actif: S.t, jour: S.reel / 86400, runs: S.runs }; if (!opt.continuer) { J.humusAll = S.humusAll; J.life = S.life + G.total; J.prod = calc().S * 60; J.t = S.t; return J; } }
    }
    // absence
    const s0 = abs * 3600, [h, part] = has('dormance') ? SK.dormance : E.OFFLINE, s = Math.min(s0, h * 3600), c = calc(), g = calme(c) * s * part;
    J.off = (J.off || 0) + g; G.seve += g; G.total += g; G.rec += c.A * s * part; G.emerv += c.C * s * part; S.reel += s0; if (G.proj) { G.proj.p = Math.min(1, G.proj.p + s / E.PROJ[G.proj.b].dur); if (G.proj.p >= 1) ouvre(G.proj.b); } if (G.pest) { G.pest = null; sale = true; }
    if (S.dom) domPas(E.agrAbsence(s0), true);
  }
  J.humusAll = S.humusAll; J.life = S.life + G.total; J.t = S.t; J.animaux = Object.keys(S.enc.seen).length; J.nodesN = S.nodes.size; J.ouverts = G.open.length; J.prod = calc().S * 60; return J;
}
// débits (sève, récoltes, Émerveillement par minute) d'un état donné : sert à vérifier l'accord avec le jeu
function debits(e) { let out; partie(PROFILS.regulier, 1, { etat: e, sortie: x => { out = x; } }); return out; }

// ---------- le domaine à l'échelle des parties (--domaine) ----------
// Chaque profil continue à renouveler une fois l'arbre complet (suite : quand le cycle rapporte au moins cette part de l'Humus déjà cumulé),
// sinon le multiplicateur d'Humus ne se verrait pas. « sans » : le même joueur sans hameau. L'héritage est celui que le profil s'est fait.
const PROFILS_DOMAINE = {
  regulier: { p: PROFILS.regulier, d: 'bon héritage' }, pauses: { p: PROFILS.pauses, d: 'bon héritage' }, marathon: { p: PROFILS.marathon, d: 'renouvelle tôt, héritage moyen' }, mono: { p: PROFILS.mono, d: 'monoculture, mauvais héritage' },
  assidu: { p: Object.assign({}, PROFILS.marathon, { nom: 'Assidu', seances: [[120, 2], [120, 2], [120, 2], [120, 10]], renouveau: 'sommet' }), d: '8 h par jour : le plus exigeant pour le classement' }
};
const CLASSEMENT = { ecart: 1e13, age: 1e12 }; // plafonds du serveur, en sève par minute (supabase/migrations/005)
// Une partie suivie : Humus, sève par minute et besoins du classement (un envoi par minute de jeu) aux heures demandées.
function suivre(P, graine, heures, max) {
  const R = { points: [], ecart: 0, age: 0, envois: 0, retards: 0, retardMax: 0 }; let env = null, i = 0, der = 0, classe = 0, depuis = null;
  const j = partie(P, graine, { continuer: true, max: (max || heures[heures.length - 1]) * 3600 + 60, suivi: (S, G, calc) => {
    const sc = S.life + G.total; if (S.t - der >= 60) { if (env) R.ecart = Math.max(R.ecart, (sc - env.sc) / Math.max(1, (S.reel - env.reel) / 60)); R.age = Math.max(R.age, sc / Math.max(1, S.reel / 60));
      // le jeu plafonne ce qu'il envoie (js/jeu/compte.js) : le score classé rejoint le score réel aux minutes suivantes ; retardMax : le plus long rattrapage, en minutes de jeu
      const permis = Math.min(classe + CLASSEMENT.ecart * (env ? (S.reel - env.reel) / 60 : 1) + 5000, CLASSEMENT.age * Math.max(1, S.reel / 60)); R.envois++; if (sc > permis) { classe = permis; R.retards++; if (depuis == null) depuis = S.t; R.retardMax = Math.max(R.retardMax, (S.t - depuis) / 60 + 1); } else { classe = sc; depuis = null; }
      env = { sc, reel: S.reel }; der = S.t; }
    if (i < heures.length && S.t >= heures[i] * 3600) { R.points.push({ h: heures[i], humus: S.humusAll, seve: calc().S * 60, score: sc, fert: S.dom ? E.domFertilite(S.dom.A).total : 1, runs: S.runs }); i++; }
  } });
  R.j = j; return R;
}
function tableauDomaine(nb, un) {
  const D0 = domaine(), H = (arg('--heures') || '5,10,15,20,30').split(',').map(Number), fin = H.length - 1, mil = H.indexOf(15) < 0 ? 1 : H.indexOf(15), med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, e = x => x == null ? '—' : x < 1e5 ? String(Math.round(x)) : x.toExponential(1).replace('.', ',').replace('e+', 'e'), v = (x, d) => x == null ? '—' : x.toFixed(d).replace('.', ',');
  const NIV = Array.from({ length: E.DOMAINE.niveaux - 1 }, (_, i) => i + 2), mi = x => x == null ? '—' : v(x / 60, 0) + ' min', L = [['Profil', 'Domaine', ...H.map(h => 'Humus ' + h + ' h'), '× sans, ' + H[mil] + ' h', H[fin] + ' h', 'Sève/min ' + H[mil] + ' h', H[fin] + ' h', 'Cycles', 'Cycle médian', 'Fertilité', ...NIV.map(n => 'Niveau ' + n), 'Besoin écart', 'Besoin âge', 'Envois en retard']]; let pire = { ecart: 0, age: 0, retard: 0 };
  for (const k in PROFILS_DOMAINE) {
    if (un && un !== k) continue; let ref = null; const Q = PROFILS_DOMAINE[k];
    for (const s of [null].concat(Object.keys(D0.STRATEGIES))) {
      const A = []; for (let i = 0; i < nb; i++) A.push(suivre(Object.assign({}, Q.p, { suite: .25, domaine: s }), 1000 + i * 7919, H));
      const pt = i => A.map(r => r.points[i]), hu = H.map((_, i) => med(pt(i).map(x => x && x.humus))); if (!s) ref = hu;
      const niv = n => { const a = k => med(A.map(r => r.j.domaine && r.j.domaine.actif[n] ? r.j.domaine.actif[n][k] : null)), m = a('t'); return m == null ? '—' : v(m / 3600, 1) + ' h, j ' + v(a('jour'), 0); }, ec = Math.max(...A.map(r => r.ecart)), ag = Math.max(...A.map(r => r.age)); pire = { ecart: Math.max(pire.ecart, ec), age: Math.max(pire.age, ag), retard: Math.max(pire.retard, ...A.map(r => r.retardMax)) };
      const cyc = med(A.flatMap(r => r.j.cycles.slice(1).map(c => c.duree)));
      L.push([s ? '' : Q.p.nom, s ? D0.STRATEGIES[s].nom : 'Sans domaine (' + Q.d + ')', ...hu.map(e), v(hu[mil] / ref[mil], 2), v(hu[fin] / ref[fin], 2), e(med(pt(mil).map(x => x && x.seve))), e(med(pt(fin).map(x => x && x.seve))), med(A.map(r => r.j.cycles.length)), mi(cyc), v(med(pt(fin).map(x => x && x.fert)), 2), ...NIV.map(niv), e(ec), e(ag), `${v(100 * A.reduce((q, r) => q + r.retards, 0) / A.reduce((q, r) => q + r.envois, 0), 2)} %, ${v(Math.max(...A.map(r => r.retardMax)), 0)} min`]);
    }
  }
  console.log(`\nLe domaine à l'échelle des parties : ${nb} partie(s) par ligne, ${H[fin]} h de jeu actif, médianes. Niveaux : heures de jeu actif depuis le début de la partie, puis jour du calendrier.\nBesoins du classement (sève par minute, au pire des parties) : « écart » entre deux envois, plafond ${e(CLASSEMENT.ecart)} ; « âge » depuis le début de la partie, plafond ${e(CLASSEMENT.age)}.\n`);
  const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join('')));
  console.log(`\nPire besoin mesuré : écart ${e(pire.ecart)} (${v(100 * pire.ecart / CLASSEMENT.ecart, 0)} % du plafond), âge ${e(pire.age)} (${v(100 * pire.age / CLASSEMENT.age, 0)} % du plafond). Avec l'envoi plafonné du jeu, plus long rattrapage : ${v(pire.retard, 0)} min.`);
}

module.exports = { suivre, PROFILS_DOMAINE, CLASSEMENT, debits, debitsPartie, decrire, ECARTS, partie, PROFILS, PROFILS_BILAN, NODES, TREE_COST, BR, PV, E, D };

if (require.main === module) {
  const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, hm = s => s == null ? '—' : s >= 3600 ? Math.floor(s / 3600) + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') : Math.round(s / 60) + ' min', jr = d => d == null ? '—' : d < 1 ? Math.round(d * 24) + ' h' : d.toFixed(1).replace('.', ',') + ' j';
  const res = {}; let n = 0; const un = arg('--profil'), BILAN = process.argv.includes('--bilan');
  if (BILAN) {
    // Distribution de la note au premier Renouveau (ou en fin de partie pour qui ne renouvelle jamais). Mêmes graines que le tableau principal.
    const TOUS = Object.assign({}, PROFILS, PROFILS_BILAN), f = x => x == null ? '—' : String(Math.round(x)), q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(p * (a.length - 1))] : null; };
    const L = [['Profil', '1er Renouveau', ...ORDER, 'min', '1er quart', 'médiane', '3e quart', 'max', 'non notés', 'Mémoire fin']];
    const LP = [['Profil', 'min', '1er quart', 'médiane', '3e quart', 'max']], PAYS = []; // note du pays (agrPays), au même moment
    for (const k in TOUS) {
      const A = []; for (let i = 0; i < NB; i++) { if (!un || un === k) A.push(partie(TOUS[k], 1000 + n * 7919)); n++; } if (!A.length) continue;
      const jamais = A.every(j => !j.agr.bilans.length), N = A.map(j => j.agr.bilans.length ? j.agr.bilans[0].notes : Object.fromEntries(Object.entries(j.agr.vif()).map(([b, x]) => [b, x ? x.note : null])));
      const tout = N.flatMap(x => Object.values(x).filter(v => v != null)), nn = N.reduce((s, x) => s + Object.values(x).filter(v => v == null).length, 0);
      const mem = A.flatMap(j => j.agr.bilans.length ? Object.values(j.agr.bilans[j.agr.bilans.length - 1].mem).filter(x => !x.prov).map(x => x.m) : []);
      L.push([TOUS[k].nom, jamais ? 'jamais (fin de partie)' : hm(med(A.map(j => j.agr.bilans.length ? j.agr.bilans[0].t : null))), ...ORDER.map(b => f(med(N.map(x => x[b])))), f(q(tout, 0)), f(q(tout, .25)), f(q(tout, .5)), f(q(tout, .75)), f(q(tout, 1)), String(nn), f(med(mem))]);
      const pays = N.map(x => E.agrPays(x)); PAYS.push(...pays); LP.push([TOUS[k].nom, f(q(pays, 0)), f(q(pays, .25)), f(q(pays, .5)), f(q(pays, .75)), f(q(pays, 1))]);
    }
    console.log(`\nBilan écologique : note de chaque milieu (0 à 100) au premier Renouveau, ${NB} parties par profil. Par milieu : médiane ; « — » : milieu non ouvert ou non noté.\nMémoire fin : médiane des mémoires réelles après le dernier Renouveau de la partie.\n`);
    const w = L[0].map((_, i) => Math.max(...L.map(x => x[i].length)) + 2); L.forEach(x => console.log(x.map((c, i) => c.padEnd(w[i])).join('')));
    const vide = faune => E.agrNote({ achats: [0, 0, 0, 0], faune, ouv: 3600, eq: 0, pest: 0, basc: 0, deg: false }).note;
    console.log(`\nMilieu rouvert sans aucun achat, une heure : ${f(vide(1))} si tous ses animaux sont observés, ${f(vide(0))} si aucun ne l'est.`);
    // Note du pays : lignes ajoutées à la suite, sans rien changer à ce qui précède.
    console.log(`\nNote du pays (0 à 100) au même moment : moyenne des notes des neuf milieux pondérée par leurs arpents (CARTE, js/economy.js) ; un milieu fermé ou non noté compte zéro.\n`);
    const wp = LP[0].map((_, i) => Math.max(...LP.map(x => x[i].length)) + 2); LP.forEach(x => console.log(x.map((c, i) => c.padEnd(wp[i])).join('')));
    console.log(`\nToutes parties confondues (${PAYS.length}) : min ${f(q(PAYS, 0))}, 1er quart ${f(q(PAYS, .25))}, médiane ${f(q(PAYS, .5))}, 3e quart ${f(q(PAYS, .75))}, max ${f(q(PAYS, 1))} ; ${PAYS.filter(x => x < 25).length} sous 25, ${PAYS.filter(x => x >= 25 && x < 50).length} de 25 à 50, ${PAYS.filter(x => x >= 50 && x < 75).length} de 50 à 75, ${PAYS.filter(x => x >= 75).length} à 75 ou plus.`);
    return;
  }
  if (process.argv.includes('--domaine')) { tableauDomaine(NB, un); return; }
  for (const k in PROFILS) { if (un && un !== k) continue; res[k] = []; for (let i = 0; i < NB; i++) { res[k].push(partie(PROFILS[k], 1000 + n * 7919)); n++; } }
  console.log(`\n${n} parties (${NB} par profil), arbre complet = ${TREE_COST} Humus. Valeurs médianes, temps de jeu actif.\n`);
  const L = [['Profil', 'Mare', 'Forêt', 'Montagne', '(calendrier)', '1er Humus', 'Collection', 'Arbre', 'Tout fini', '(calendrier)', 'Cycles', 'Attente max', 'Pull.', 'Basc.']];
  for (const k in res) { const A = res[k], m = f => med(A.map(f)), pf = f => A.filter(f).length + '/' + A.length;
    L.push([PROFILS[k].nom, hm(m(j => (j.milieux.mare || {}).actif)), hm(m(j => (j.milieux.foret || {}).actif)), hm(m(j => (j.sommet || {}).actif)), jr(m(j => (j.sommet || {}).jour)), hm(m(j => j.humus1)), hm(m(j => (j.collec || {}).actif)) + ' ' + pf(j => j.collec), hm(m(j => (j.arbre || {}).actif)), hm(m(j => (j.fin || {}).actif)) + ' ' + pf(j => j.fin), jr(m(j => (j.fin || {}).jour)), m(j => j.cycles.length), hm(m(j => Math.max(0, ...j.attentes))), m(j => j.pest), m(j => j.bascul)].map(String)); }
  const w = L[0].map((_, i) => Math.max(...L.map(x => x[i].length)) + 2); L.forEach(x => console.log(x.map((c, i) => c.padEnd(w[i])).join('')));
  if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(res));
}
