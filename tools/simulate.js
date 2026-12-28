#!/usr/bin/env node
// Sylve : simulation d'équilibrage.
// Joue une partie « raisonnable » seconde par seconde et affiche quand chaque milieu se débloque,
// et l'écart entre deux décisions significatives. Un chantier se lance dès que la sève totale atteint son seuil : il ne coûte rien.
// Utilisation : node tools/simulate.js [heures_max]
// Elle lit les mêmes règles que le jeu (js/data.js et js/economy.js).
'use strict';
global.window = globalThis;
require('../js/data.js');
require('../js/economy.js');
const D = window.SYLVE, E = window.SYLVE_ECO;
const ORDER = D.biomes.map(b => b.id);
const all = D.plantes.map(p => ({ ...p, kind: 'plante' })).concat(D.animaux.map(a => ({ ...a, kind: 'animal' })));
const maxH = +(process.argv[2] || 12);

const bought = {}, open = new Set(['friche']);
let seve = 0, rec = 0, total = 0, proj = null, t = 0, buys = 0, lastMeaning = 0;
const log = [], mgaps = [], launch = {}, limit = {};
const own = id => (E.START[id] || 0) + (bought[id] || 0);
const eff = (id, extra = 0) => E.effCount(own(id) + extra, (bought[id] || 0) + extra);

// Production : le calcul est celui du jeu (production() dans js/economy.js).
// SIMPLIFICATIONS VOLONTAIRES de ce joueur prudent, nommées ici et listées dans docs/conception.md, § 6 :
// ni savoirs, ni rencontres (effets temporaires, collection), ni ravageur, ni milieu basculé, ni saison, ni Renouveau (Humus, Terreau).
const CAT = E.prodCatalogue(D.plantes, D.animaux);
const SIMPLIFICATIONS = { savoirs: [], ravageur: null, degrades: {}, effets: {}, saison: null, humus: 0, terreau: 0, collection: 0, animauxVus: 0 };
// achetes : { plante: pieds achetés } ; ouverts : milieux ouverts (ensemble). Les pieds présents sont les valeurs nominales.
function debits(achetes, ouverts) {
  const p = E.production(CAT, Object.assign({ milieux: [...ouverts], presents: E.prodPresents(achetes), achetes }, SIMPLIFICATIONS));
  return { S: p.S, A: p.A, share: p.h.share, mult: p.h.mult, n: p.h.couvert };
}
const rates = () => debits(bought, open);
module.exports = { debits, SIMPLIFICATIONS };
const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = Math.floor(s % 60); return (h ? h + ' h ' : '') + (h || m ? m + ' min ' : '') + sec + ' s'; };

if (require.main === module) {
while (t < maxH * 3600 && open.size < ORDER.length) {
  const r = rates();
  seve += r.S; total += r.S; rec += r.A; t++;
  const nx = ORDER.find(b => !open.has(b)), P = E.PROJ[nx];
  if (proj) {
    proj.p += 1 / P.dur;
    if (proj.p >= 1) { open.add(nx); log.push([nx, t, total, buys]); proj = null; }
  } else if (total >= P.reveal) {
    launch[nx] = t; mgaps.push([t - lastMeaning, t]); lastMeaning = t;
    if (P.cine) { open.add(nx); log.push([nx, t + 25, total, buys]); t += 25; } else proj = { p: 0 };
    continue;
  }
  // Achat : meilleur gain par sève dépensée (en visant le prochain palier).
  const recShort = false, reserve = 0;
  let best = null, bestV = 0;
  D.plantes.filter(p => open.has(p.biome) && (bought[p.id] || 0) < E.CAP).forEach(p => {
    const y = E.yieldS(p) * E.penalty((r.share[p.id] || 0) + 1 / r.n) * r.mult, ya = p.A * E.TIER[p.biome] / 60 * E.AF;
    const b0 = bought[p.id] || 0, c1 = E.costOf(p, b0), w = recShort ? ya : y;
    let v = (eff(p.id, 1) - eff(p.id)) * w / c1;
    const m = E.nextMile(b0);
    if (m) { let cs = 0; for (let i = b0; i < m; i++) cs += E.costOf(p, i); v = Math.max(v, (eff(p.id, m - b0) - eff(p.id)) * w / cs); }
    if (seve - c1 >= reserve && v > bestV) { best = p; bestV = v; }
  });
  if (best) {
    const S0 = r.S, l0 = E.level(bought[best.id] || 0);
    seve -= E.costOf(best, bought[best.id] || 0); bought[best.id] = (bought[best.id] || 0) + 1; buys++;
    if (E.level(bought[best.id]) > l0 || rates().S / S0 > 1.02) { mgaps.push([t - lastMeaning, t]); lastMeaning = t; }
  }
}

console.log('\nSylve : durée de jeu simulée jusqu\'à chaque milieu\n');
console.log('Milieu'.padEnd(20) + 'Chantier lancé'.padEnd(17) + 'Atteint après'.padEnd(17) + 'Sève totale'.padEnd(12) + 'Achats');
log.forEach(([b, tt, tot, nb]) => console.log(D.biomes.find(x => x.id === b).nom.padEnd(20) + fmt(launch[b] || 0).padEnd(17) + fmt(tt).padEnd(17) + tot.toExponential(2).padEnd(12) + nb));
if (open.size < ORDER.length) console.log(`\n(arrêt à ${maxH} h : ${ORDER.length - open.size} milieu(x) non atteint(s))`);
const g30 = mgaps.filter(g => g[1] < 1800).map(g => g[0]).sort((a, b) => a - b);
console.log(`\nDécisions significatives (palier, +2 % de production, chantier) dans les 30 premières min : ${g30.length}, écart médian ${g30.length ? g30[g30.length >> 1] : '—'} s`);
console.log(`Plus longue attente sans décision : ${fmt(Math.max(0, ...mgaps.map(g => g[0])))}`);
console.log(`Production finale : ${Math.round(rates().S * 60).toLocaleString('fr-FR')} sève/min\n`);
}
