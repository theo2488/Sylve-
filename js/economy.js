// Sylve : économie du jeu, partagée par le jeu (app.js) et la simulation (tools/simulate.js).
// Toutes les valeurs sont des valeurs de prototype, à régler avec tools/simulate.js.
(function (root) {
  'use strict';
  // Sève par minute et par point de Soutien : petites valeurs au début, croissance par biome.
  const TIER = { friche: .1, prairie: .3, mare: 1, bocage: 3, foret: 8, ripisylve: 20, tourbiere: 50, montagne: 120 };
  // Chantiers : chaque milieu se gagne par une intervention humaine (sauf la montagne).
  const PROJ = {
    prairie: { t: 'Semer une prairie fleurie', reveal: 30, cost: [40, 0], dur: 20, what: "Semer un mélange de graines de fleurs sauvages d'origine locale sur une partie de la friche.", why: "Les fleurs nourrissent les pollinisateurs, et les graminées protègent le sol de l'érosion." },
    mare: { t: 'Creuser la mare', reveal: 300, cost: [350, 60], dur: 30, what: "Creuser une dépression aux berges en pente douce, puis la laisser se remplir avec l'eau de pluie.", why: "Des berges douces laissent entrer et sortir les amphibiens, et les plantes de berge s'y installent." },
    bocage: { t: 'Planter une haie', reveal: 2500, cost: [2400, 500], dur: 40, what: "Planter une haie de plusieurs essences locales : aubépine, noisetier, sureau et prunellier.", why: "Une haie diversifiée coupe le vent, freine le ruissellement et abrite les auxiliaires des cultures." },
    foret: { t: 'Planter une forêt', reveal: 15000, cost: [14000, 3500], dur: 45, what: "Planter de jeunes chênes et hêtres, protégés par des manchons contre la dent du gibier.", why: "Les arbres stockent du carbone pendant des siècles et rafraîchissent le sol sous leur couvert." },
    ripisylve: { t: 'Renaturer la rivière', reveal: 90000, cost: [85000, 20000], dur: 50, what: "Rouvrir le lit de la rivière, lui rendre ses courbes et replanter ses berges.", why: "Une rivière vivante ralentit les crues, filtre l'eau et relie les milieux entre eux." },
    tourbiere: { t: 'Réhumidifier la tourbière', reveal: 500000, cost: [480000, 110000], dur: 55, what: "Boucher les fossés de drainage avec de petits barrages de bois pour que l'eau remonte.", why: "Gorgée d'eau, la sphaigne revient et la tourbe recommence à stocker du carbone." },
    montagne: { t: 'Le temps long', reveal: 2.5e6, cost: [0, 0], dur: 0, cine: true, what: "Aucun chantier humain ne fabrique une montagne. Observe le temps géologique faire son œuvre.", why: "Les montagnes naissent de la collision des plaques tectoniques, sur des dizaines de millions d'années." }
  };
  const yieldS = o => Math.max(o.S, .5) * TIER[o.biome] / 60;      // sève par seconde et par objet
  const baseCost = o => Math.max(1, Math.round(yieldS(o) * 60 * 25));
  const costOf = (o, k) => Math.ceil(baseCost(o) * Math.pow(1.15, k)); // +15 % à chaque achat
  // Système punitif : une espèce trop dominante rapporte moins (part = fraction des plantes).
  const penalty = q => q > .65 ? .3 : q > .5 ? .6 : q > .35 ? .85 : 1;
  // Nombre d'objets présents au départ sur l'île (valeurs nominales de js/scene.js ;
  // le placement réel peut en perdre quelques-uns). Sert à la simulation et au mode sans 3D.
  const START = {
    polytric: 26, trefle: 22, pissenlit: 22, ortie: 16, dactyle: 26, luzerne: 18, sauge: 20, marguerite: 24, coquelicot: 26,
    roseau: 22, massette: 14, iris: 14, nenuphar: 13, aubepine: 4, noisetier: 3, sureau: 3, prunellier: 3,
    chene: 7, hetre: 5, lierre: 20, ail: 22, saule: 4, aulne: 4, peuplier: 3, reine: 16,
    sphaigne: 26, linaigrette: 22, canneberge: 12, drosera: 12, sapin: 9, myrtille: 5, gentiane: 12, arnica: 14,
    machaon: 1, bourdon: 2, libellule: 1, grenouille: 1, herisson: 1, mesange: 1, chevreuil: 1
  };
  root.SYLVE_ECO = { TIER, PROJ, START, yieldS, baseCost, costOf, penalty };
})(typeof window !== 'undefined' ? window : globalThis);
