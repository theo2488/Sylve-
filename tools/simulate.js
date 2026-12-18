#!/usr/bin/env node
// Sylve : simulation d'équilibrage.
// Joue une partie « raisonnable » seconde par seconde et affiche quand chaque milieu se débloque.
// Utilisation : node tools/simulate.js [heures_max]
// Elle lit les mêmes règles que le jeu (js/data.js et js/economy.js) : modifie l'économie là-bas,
// relance la simulation, et compare les durées.
'use strict';
global.window = globalThis;
require('../js/data.js');
require('../js/economy.js');
const D = window.SYLVE, E = window.SYLVE_ECO;

// Nombre d'objets présents au départ sur l'île (valeurs nominales de js/scene.js ; le placement réel peut en perdre quelques-uns).
const START = {
  polytric: 26, trefle: 22, pissenlit: 22, ortie: 16, dactyle: 26, luzerne: 18, sauge: 20, marguerite: 24, coquelicot: 26,
  roseau: 22, massette: 14, iris: 14, nenuphar: 13, aubepine: 4, noisetier: 3, sureau: 3, prunellier: 3,
  chene: 7, hetre: 5, lierre: 20, ail: 22, saule: 4, aulne: 4, peuplier: 3, reine: 16,
  sphaigne: 26, linaigrette: 22, canneberge: 12, drosera: 12, sapin: 9, myrtille: 5, gentiane: 12, arnica: 14,
  machaon: 1, bourdon: 2, libellule: 1, grenouille: 1, herisson: 1, mesange: 1, chevreuil: 1
};
const ORDER = D.biomes.map(b => b.id);
const all = D.plantes.map(p => ({ ...p, kind: 'plante' })).concat(D.animaux.map(a => ({ ...a, kind: 'animal' })));
const maxH = +(process.argv[2] || 12);

const counts = { ...START }, bought = {}, open = new Set(['friche']);
let seve = 0, rec = 0, total = 0, proj = null, t = 0, buys = 0;
const log = [];

function rates() {
  const ps = D.plantes.filter(p => open.has(p.biome));
  let n = 0, d = 0; const share = {};
  ps.forEach(p => n += counts[p.id] || 0);
  ps.forEach(p => { const q = (counts[p.id] || 0) / (n || 1); share[p.id] = q; d += q * q; });
  const mult = 1 + Math.min(d ? 1 / d : 0, 30) / 60;
  let s = 0, a = 0;
  all.filter(o => open.has(o.biome)).forEach(o => {
    const k = counts[o.id] || 0, pen = o.kind === 'plante' ? E.penalty(share[o.id] || 0) : 1;
    s += k * E.yieldS(o) * pen; a += k * o.A * E.TIER[o.biome] / 60 * .5 * pen;
  });
  return { S: s * mult, A: a * mult, share };
}

const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = Math.floor(s % 60); return (h ? h + ' h ' : '') + (h || m ? m + ' min ' : '') + sec + ' s'; };

while (t < maxH * 3600 && open.size < ORDER.length) {
  const r = rates();
  seve += r.S; total += r.S; rec += r.A; t++;
  const nx = ORDER.find(b => !open.has(b)), P = E.PROJ[nx];
  if (proj) {
    proj.p += 1 / P.dur;
    if (proj.p >= 1) { open.add(nx); log.push([nx, t, total, buys]); proj = null; }
    continue;
  }
  if (total >= P.reveal && seve >= P.cost[0] && rec >= P.cost[1]) {
    seve -= P.cost[0]; rec -= P.cost[1];
    if (P.cine) { open.add(nx); log.push([nx, t + 25, total, buys]); t += 25; } else proj = { p: 0 };
    continue;
  }
  // Achat : la plante au meilleur rendement par sève dépensée, en évitant les espèces déjà trop présentes.
  // On garde de quoi payer le chantier suivant quand il est révélé.
  const reserve = total >= P.reveal ? P.cost[0] : 0;
  let best = null, bestV = 0;
  D.plantes.filter(p => open.has(p.biome)).forEach(p => {
    const c = E.costOf(p, bought[p.id] || 0), v = E.yieldS(p) * E.penalty((r.share[p.id] || 0) + .01) / c;
    if (seve - c >= reserve && v > bestV) { best = p; bestV = v; }
  });
  if (best) { seve -= E.costOf(best, bought[best.id] || 0); bought[best.id] = (bought[best.id] || 0) + 1; counts[best.id]++; buys++; }
}

console.log('\nSylve : durée de jeu simulée jusqu\'à chaque milieu\n');
console.log('Milieu'.padEnd(20) + 'Atteint après'.padEnd(18) + 'Sève récoltée'.padEnd(16) + 'Achats');
log.forEach(([b, tt, tot, nb]) => console.log(D.biomes.find(x => x.id === b).nom.padEnd(20) + fmt(tt).padEnd(18) + Math.round(tot).toLocaleString('fr-FR').padEnd(16) + nb));
if (open.size < ORDER.length) console.log(`\n(arrêt à ${maxH} h : ${ORDER.length - open.size} milieu(x) non atteint(s))`);
const r = rates();
console.log(`\nProduction finale : ${Math.round(r.S * 60).toLocaleString('fr-FR')} sève/min\n`);
