// Sylve : économie du jeu, partagée par le jeu (app.js) et la simulation (tools/simulate.js).
// Toutes les valeurs sont des valeurs de prototype, à régler avec tools/simulate.js.
(function (root) {
  'use strict';
  // Sève par minute et par point de Soutien : petites valeurs au début, croissance par biome.
  const TIER = { friche: .1, prairie: .3, mare: 1, bocage: 3, foret: 8, ripisylve: 20, tourbiere: 50, montagne: 120 };
  // Chantiers : chaque milieu se gagne par une intervention humaine (sauf la montagne).
  const PROJ = {
    prairie: { t: 'Semer une prairie fleurie', reveal: 20, cost: [30, 0], dur: 20, what: "Semer un mélange de graines de fleurs sauvages d'origine locale sur une partie de la friche.", why: "Les fleurs nourrissent les pollinisateurs, et les graminées protègent le sol de l'érosion." },
    mare: { t: 'Creuser la mare', reveal: 250, cost: [200, 60], dur: 30, what: "Creuser une dépression aux berges en pente douce, puis la laisser se remplir avec l'eau de pluie.", why: "Des berges douces laissent entrer et sortir les amphibiens, et les plantes de berge s'y installent." },
    bocage: { t: 'Planter une haie', reveal: 3000, cost: [1800, 600], dur: 40, what: "Planter une haie de plusieurs essences locales : aubépine, noisetier, sureau et prunellier.", why: "Une haie diversifiée coupe le vent, freine le ruissellement et abrite les auxiliaires des cultures." },
    foret: { t: 'Planter une forêt', reveal: 25000, cost: [12000, 5000], dur: 45, what: "Planter de jeunes chênes et hêtres, protégés par des manchons contre la dent du gibier.", why: "Les arbres stockent du carbone pendant des siècles et rafraîchissent le sol sous leur couvert." },
    ripisylve: { t: 'Renaturer la rivière', reveal: 200000, cost: [80000, 30000], dur: 50, what: "Rouvrir le lit de la rivière, lui rendre ses courbes et replanter ses berges.", why: "Une rivière vivante ralentit les crues, filtre l'eau et relie les milieux entre eux." },
    tourbiere: { t: 'Réhumidifier la tourbière', reveal: 1.6e6, cost: [500000, 180000], dur: 55, what: "Boucher les fossés de drainage avec de petits barrages de bois pour que l'eau remonte.", why: "Gorgée d'eau, la sphaigne revient et la tourbe recommence à stocker du carbone." },
    montagne: { t: 'Le temps long', reveal: 1.1e7, cost: [0, 0], dur: 0, cine: true, what: "Aucun chantier humain ne fabrique une montagne. Observe le temps géologique faire son œuvre.", why: "Les montagnes naissent de la collision des plaques tectoniques, sur des dizaines de millions d'années." }
  };
  const yieldS = o => Math.max(o.S, .5) * TIER[o.biome] / 60;      // sève par seconde et par objet
  const PRICE_K = 12, GROWTH = 1.15;
  const baseCost = o => Math.max(1, Math.round(yieldS(o) * 60 * PRICE_K));
  const costOf = (o, k) => Math.ceil(baseCost(o) * Math.pow(GROWTH, k)); // +15 % à chaque achat
  // Les plantes présentes au départ (spontanées) produisent moitié moins que celles qu'on plante :
  // chaque achat se ressent, sans vider le décor.
  const WILD = .5;
  // Paliers d'espèce : à 5, 15, 30 et 50 achats, toute l'espèce produit ×1,5 de plus.
  const MILES = [5, 15, 30, 50], MS = 1.5;
  const level = b => MILES.filter(m => b >= m).length;
  const nextMile = b => MILES.find(m => m > b) || null;
  // Nombre « effectif » d'une espèce : owned = pieds présents, b = pieds achetés.
  // w et ms : rendement des pieds sauvages et force des paliers, que deux savoirs améliorent.
  const effCount = (owned, b, w, ms) => (Math.max(0, owned - b) * (w || WILD) + b) * Math.pow(ms || MS, level(b));
  // Récoltes : part de l'Approvisionnement convertie en récoltes (contrainte des chantiers).
  const AF = .15;
  // Limite de place par espèce et par achat (voir cap dans js/scene.js).
  const CAP = 80;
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
  // Renouveau (prestige) : on repart de la friche avec de l'Humus, calculé sur la sève récoltée pendant le cycle.
  // Il devient possible dès qu'il rapporte au moins 1 Humus et que la haie est plantée.
  const HUMUS_K = 3000, HUMUS_BONUS = .02, RENEW_AT = 'bocage';
  const humusFor = total => Math.floor(Math.sqrt(Math.max(0, total) / HUMUS_K));
  // Arbre des savoirs : quatre branches de services, du bas vers le haut, et quatre pivots qui relient deux branches.
  // Un savoir demande le précédent de sa branche ; un pivot demande les deux premiers savoirs des deux branches reliées.
  // Chaque effet est mesuré par tools/savoirs.js : un savoir qui ne change rien n'a pas sa place ici.
  const TREE_IDS = {
    C: ['floraison', 'oeil', 'carnet', 'grand_herbier'], S: ['humus_vivant', 'mycorhize', 'dormance', 'succession'],
    A: ['recolte', 'pepiniere', 'pluie', 'greniers'], R: ['auxiliaires', 'genie', 'seuils', 'resilience']
  };
  const PIVOT_IDS = { sciences: ['C', 'S'], agroforesterie: ['S', 'A'], haies: ['A', 'R'], mare_peda: ['R', 'C'] };
  const NODE_COST = [1, 3, 10, 25], PIVOT_COST = 15;
  // Terreau : au pied de l'arbre, il s'approfondit sans limite. Il donne un usage à l'Humus une fois l'arbre complet.
  const terreauCost = n => Math.ceil(2 * Math.pow(1.35, n)), TERREAU = .04;
  const SKILL = {
    humus_vivant: 2,        // friche, prairie et mare
    mycorhize: .01,         // par espèce de plante présente
    dormance: [12, .75],    // gains hors ligne : heures, part
    succession: .5,         // durée des chantiers
    chantiers: .7,          // coût des chantiers (Succession rapide)
    recolte: 1.5,           // récoltes
    pepiniere: .8,          // prix des plantes
    pluie: [1200, 60, 5],   // toutes les 20 min de jeu, 60 s, ×5
    auxiliaires: .7,        // probabilité d'une pullulation
    stabilite: .003,        // sève par point d'Équilibre (Auxiliaires)
    genie: .5,              // durée d'une pullulation
    diversite: 1.5,         // bonus de diversité (Génie écologique)
    seuils: .05,            // seuils de concentration repoussés
    sauvages: 1,            // rendement des pieds présents au départ (Régénération naturelle)
    resilience: .6,         // dégâts d'une pullulation
    palier: 1.6,            // multiplicateur de chaque palier d'espèce (Résilience)
    floraison: .7,          // intervalle entre deux rencontres
    oeil: 20,               // rencontre rare garantie
    bonusDuree: 2,          // durée des bonus des animaux (Œil de naturaliste)
    carnet: 60,             // secondes d'Émerveillement par fiche lue la 1re fois
    emerveillement: 2,      // Émerveillement (Carnet de terrain)
    sortie: 1.12,           // hausse du prix d'une sortie à chaque fois (Carnet de terrain), au lieu de 1,25
    grand_herbier: 3,       // bonus de collection
    agroforesterie: 2,      // récoltes des arbres et arbustes
    lisieres: 1.25,         // sève de la haie, de la forêt et de la ripisylve (Haies productives)
    sciences: .03           // sève par espèce animale observée
  };
  // Hors ligne : 8 h au plus, à 50 % de la production.
  const OFFLINE = [8, .5];
  // Ravageurs : une espèce qui dépasse 35 % des plantes (et compte au moins 10 pieds) peut subir une pullulation.
  // Vérification toutes les 30 s ; probabilité = (part - 0,35) × 0,6 ; durée 240 s ; production de l'espèce ×0,5.
  const PEST = { every: 30, from: .35, minN: 10, k: .6, dur: 240, hit: .5, cure: 180 };
  // Modes de difficulté : Paisible sans ravageurs ni Basculement ; Exigeant ajoute la mort de plantes.
  const MODES = {
    paisible: { nom: 'Paisible', pest: false, tip: false, death: false, d: 'Ni ravageurs ni Basculement : on plante à son rythme.' },
    equilibre: { nom: 'Équilibré', pest: true, tip: true, death: false, d: 'Les ravageurs et le Basculement sanctionnent une parcelle trop uniforme.' },
    exigeant: { nom: 'Exigeant', pest: true, tip: true, death: true, d: 'En plus, une pullulation fait mourir un plant acheté par minute.' }
  };
  // Basculement : une espèce au-delà de 80 % des plantes pendant 60 min de jeu actif (jamais hors ligne),
  // avec une alerte à 15, 30 et 45 min. Le milieu de cette espèce produit alors moitié moins jusqu'à sa restauration.
  // Sous le seuil, le compteur redescend deux fois plus vite qu'il ne monte.
  const TIP = { share: .8, time: 3600, alerts: [900, 1800, 2700], hit: .5, back: 2, cure: 600, dur: 60, minCost: 50 };
  const DEATH_EVERY = 60;
  root.SYLVE_ECO = { TIER, PROJ, START, yieldS, baseCost, costOf, penalty, WILD, MILES, MS, level, nextMile, effCount, AF, CAP,
    HUMUS_K, HUMUS_BONUS, RENEW_AT, humusFor, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY };
})(typeof window !== 'undefined' ? window : globalThis);
