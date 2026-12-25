#!/usr/bin/env node
// Sylve : utilité réelle de chaque savoir de l'arbre.
// Joue des parties avec un seul savoir acquis, et compare le temps de jeu actif jusqu'à la montagne à une partie sans savoir.
// Utilisation : node tools/savoirs.js [parties par mesure = 15]
'use strict';
const { partie, PROFILS, NODES } = require('./parties.js');
const N = +process.argv[2] || 15, toutes = Object.keys(NODES);
const CONTINU = { ...PROFILS.regulier, seances: [[600, 0]], renouveau: 'jamais' };           // sans absence
const ABSENCES = { ...PROFILS.regulier, seances: [[6, 2]], renouveau: 'jamais' };            // petites visites
const moy = (P, nodes, garde) => { let s = 0; for (let i = 0; i < N; i++) s += partie(P, 50 + i, { nodes, recolte: garde, stop: G => G.open.length === 8 }).t; return s / N; };
const a = moy(CONTINU, []), b = moy(ABSENCES, []), pc = (x, r) => ((x / r - 1) * 100).toFixed(1).replace('.', ',') + ' %';
console.log(`\nSans savoir : ${Math.round(a / 60)} min de jeu continu, ${Math.round(b / 60)} min par petites visites, jusqu'à la montagne.\n`);
console.log('Savoir'.padEnd(18) + 'Humus'.padEnd(8) + 'Jeu continu'.padEnd(14) + 'Petites visites');
toutes.forEach(id => { const g = id === 'greniers' ? 150000 : 0; console.log(id.padEnd(18) + String(NODES[id].c).padEnd(8) + pc(moy(CONTINU, [id], g), a).padEnd(14) + pc(moy(ABSENCES, [id], g), b)); });
console.log('arbre complet'.padEnd(26) + pc(moy(CONTINU, toutes, 150000), a).padEnd(14) + pc(moy(ABSENCES, toutes, 150000), b));
