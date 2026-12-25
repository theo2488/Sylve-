#!/usr/bin/env node
// Sylve : génère docs/matrices.md à partir des données du jeu (js/data.js, js/economy.js).
// Utilisation : node tools/tables.js
'use strict';
global.window = globalThis;
require('../js/data.js');
require('../js/economy.js');
const fs = require('fs'), path = require('path');
const D = window.SYLVE, E = window.SYLVE_ECO;
const n1 = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR');
const nb = v => Math.round(v).toLocaleString('fr-FR');
let md = `# Matrices de valeur environnementale

> Fichier généré par \`node tools/tables.js\` à partir de \`js/data.js\` et \`js/economy.js\`. Ne pas modifier à la main.

Scores de 0 à 5, relatifs à l'intérieur du jeu (ordres de grandeur inspirés de la littérature, pas des mesures).
A = Approvisionnement, R = Régulation, S = Soutien, C = Culturel. VE = A + R + S + C, sur 20.

## Biomes (ordre de progression)

| # | Biome | A | R | S | C | Service signature | Perturbation amortie | Chantier pour le révéler | Révélé à (sève récoltée) | Coût (sève · récoltes) |
|---|---|---|---|---|---|---|---|---|---|---|
`;
D.biomes.forEach((b, i) => {
  const P = E.PROJ[b.id];
  md += `| ${i + 1} | ${b.nom} | ${b.A} | ${b.R} | ${b.S} | ${b.C} | ${b.signe} | ${b.contre} | ${P ? P.t : 'Départ'} | ${P ? nb(P.reveal) : '0'} | ${P ? (P.cine ? 'aucun (cinématique)' : nb(P.cost[0]) + ' · ' + nb(P.cost[1])) : '—'} |\n`;
});
md += `\n## Plantes\n\nRendement en sève par minute et par pied ; prix du premier achat (chaque achat suivant coûte 15 % de plus).\n`;
D.biomes.forEach(b => {
  md += `\n### ${b.nom}\n\n| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
  D.plantes.filter(p => p.biome === b.id).forEach(p => {
    md += `| ${p.nom} | *${p.latin}* | ${p.A} | ${p.R} | ${p.S} | ${p.C} | ${p.A + p.R + p.S + p.C} | ${n1(E.yieldS(p) * 60)} | ${nb(E.baseCost(p))} | ${p.sensible || '—'} | ${p.eco} |\n`;
  });
});
md += `\n## Animaux (rencontres)\n\n| Espèce | Nom latin | Biome | Rareté | A | R | S | C | Effet d'une observation | Écologie |\n|---|---|---|---|---|---|---|---|---|---|\n`;
D.animaux.forEach(a => { md += `| ${a.nom} | *${a.latin}* | ${D.biomes.find(b => b.id === a.biome).nom} | ${a.rarete} | ${a.A} | ${a.R} | ${a.S} | ${a.C} | ${E.ENC[a.id].txt}. | ${a.eco} |\n`; });
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'matrices.md'), md);
console.log('docs/matrices.md écrit.');
