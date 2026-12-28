// Sylve : économie du jeu, partagée par le jeu (js/jeu/) et la simulation (tools/simulate.js).
// Toutes les valeurs sont des valeurs de prototype, à régler avec tools/simulate.js.
(function (root) {
  'use strict';
  // Sève par minute et par point de Soutien : petites valeurs au début, croissance par biome.
  const TIER = { friche: .1, prairie: .3, mare: 1, bocage: 3, foret: 8, ripisylve: 20, tourbiere: 50, marais: 100, montagne: 200 };
  // Chantiers : chaque milieu se gagne par une intervention humaine (sauf la montagne).
  // Chantiers. reveal : sève totale récoltée depuis le début de la partie à partir de laquelle le chantier se lance.
  // Un chantier ne coûte rien : acheter des plantes ne retarde donc jamais le suivant (déc. 2026 ; avant, il prélevait de la sève et des récoltes).
  const PROJ = {
    prairie: { t: 'Semer une prairie fleurie', reveal: 55, dur: 20, what: "Semer un mélange de graines de fleurs sauvages d'origine locale sur une partie de la friche.", why: "Les fleurs nourrissent les pollinisateurs, et les graminées protègent le sol de l'érosion." },
    mare: { t: 'Creuser la mare', reveal: 1800, dur: 30, what: "Creuser une dépression aux berges en pente douce, puis la laisser se remplir avec l'eau de pluie.", why: "Des berges douces laissent entrer et sortir les amphibiens, et les plantes de berge s'y installent." },
    bocage: { t: 'Planter une haie', reveal: 60000, dur: 40, what: "Planter une haie de plusieurs essences locales : aubépine, noisetier, sureau et prunellier.", why: "Une haie diversifiée coupe le vent, freine le ruissellement et abrite les auxiliaires des cultures." },
    foret: { t: 'Planter une forêt', reveal: 420000, dur: 45, what: "Planter de jeunes chênes et hêtres, protégés par des manchons contre la dent du gibier.", why: "Les arbres stockent du carbone pendant des siècles et rafraîchissent le sol sous leur couvert." },
    ripisylve: { t: 'Renaturer la rivière', reveal: 3.6e6, dur: 50, what: "Rouvrir le lit de la rivière, lui rendre ses courbes et replanter ses berges.", why: "Une rivière vivante ralentit les crues, filtre l'eau et relie les milieux entre eux." },
    tourbiere: { t: 'Réhumidifier la tourbière', reveal: 5.2e7, dur: 55, what: "Boucher les fossés de drainage avec de petits barrages de bois pour que l'eau remonte.", why: "Gorgée d'eau, la sphaigne revient et la tourbe recommence à stocker du carbone." },
    marais: { t: 'Rouvrir le marais à la mer', reveal: 3.3e8, dur: 60, what: "Ouvrir une brèche dans la digue et dégager les chenaux, pour que la marée et ses sédiments reviennent dans l'ancien polder.", why: "Les plantes du sel recolonisent la vase et y enfouissent du carbone. Le marais amortit aussi les tempêtes et abrite les jeunes poissons." },
    montagne: { t: 'Le temps long', reveal: 5.2e8, dur: 0, cine: true, what: "Aucun chantier humain ne fabrique une montagne. Observe le temps géologique faire son œuvre.", why: "Les montagnes naissent de la collision des plaques tectoniques, sur des dizaines de millions d'années." }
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
  // Récoltes : part de l'Approvisionnement convertie en récoltes (elles paient les soins et les restaurations).
  const AF = .15;
  // Limite de place par espèce et par achat (voir cap dans js/moteur/scene3.js).
  const CAP = 80;
  // Système punitif : une espèce trop dominante rapporte moins. La part se mesure dans son milieu, en couvert :
  // un arbre ou un arbuste occupe la place de quatre herbacées.
  const WOODY = ['chene', 'hetre', 'sapin', 'saule', 'aulne', 'peuplier', 'aubepine', 'noisetier', 'sureau', 'prunellier', 'myrtille'];
  const cover = id => WOODY.includes(id) ? 4 : 1;
  const DOM = [.5, .65, .8]; // vigilance, stress, dégradation
  const penalty = q => q > DOM[2] ? .3 : q > DOM[1] ? .6 : q > DOM[0] ? .85 : 1;
  // Nombre d'objets présents au départ sur la parcelle (valeurs nominales de js/moteur/scene3.js ;
  // le placement réel peut en perdre quelques-uns). Sert à la simulation et au mode sans 3D.
  const START = {
    polytric: 26, trefle: 22, pissenlit: 22, ortie: 16, dactyle: 26, luzerne: 18, sauge: 20, marguerite: 24, coquelicot: 26,
    roseau: 22, massette: 14, iris: 14, nenuphar: 13, aubepine: 4, noisetier: 3, sureau: 3, prunellier: 3,
    chene: 7, hetre: 5, lierre: 20, ail: 22, saule: 4, aulne: 4, peuplier: 3, reine: 16,
    sphaigne: 26, linaigrette: 22, canneberge: 12, drosera: 12, scirpe: 22, obione: 20, salicorne: 26, limonium: 18, sapin: 9, myrtille: 5, gentiane: 12, arnica: 14,
    paon: 1, chardonneret: 1, azure: 1, crapaud: 1, rougegorge: 1, pic: 1, cerf: 1, martin: 1, calopteryx: 1, rousse: 1, nacre: 1, chamois: 1, apollon: 1, pelodyte: 1, avocette: 1, leste: 1,
    machaon: 1, bourdon: 2, libellule: 1, grenouille: 1, herisson: 1, mesange: 1, chevreuil: 1
  };
  // Renouveau (prestige) : on repart de la friche avec de l'Humus, calculé sur la sève récoltée pendant le cycle.
  // Il devient possible dès qu'il rapporte au moins 1 Humus et que la haie est plantée.
  const HUMUS_K = 3000, HUMUS_BONUS = .02, RENEW_AT = 'bocage';
  const humusFor = total => Math.floor(Math.pow(Math.max(0, total) / HUMUS_K, .4) + 1e-9);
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
    dormance: [12, .5],     // gains hors ligne : heures, part
    succession: .5,         // durée des chantiers
    chantiers: .7,          // seuil de sève des chantiers (Succession rapide)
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
  // Hors ligne : 8 h au plus, à 25 % de la production. L'absence aide, elle ne joue pas à la place du joueur.
  const OFFLINE = [8, .25];
  // Saisons : une toutes les 15 min de jeu. Chacune apporte un avantage, aucune ne pénalise.
  const SEASON_T = 900;
  const SEASONS = [
    { id: 'printemps', nom: 'Printemps', d: 'rencontres 25 % plus rapprochées', enc: .75 },
    { id: 'ete', nom: 'Été', d: 'récoltes +30 %', rec: 1.3 },
    { id: 'automne', nom: 'Automne', d: 'Émerveillement +50 %', emerv: 1.5 },
    { id: 'hiver', nom: 'Hiver', d: 'chantiers 15 % plus rapides', proj: .85 }
  ];
  const seasonAt = t => SEASONS[Math.floor(Math.max(0, t) / SEASON_T) % 4];
  // Rencontres : nom, probabilité, symbole, secondes de production offertes, bonus permanent à la première observation.
  const RAR = [['Commune', .70, '●', 30, .005], ['Peu commune', .22, '◆', 60, .01], ['Rare', .065, '★', 180, .02], ['Épique', .013, '⬢', 480, .04], ['Légendaire', .002, '✿', 1200, .08]];
  // Effet de chaque animal : milieux renforcés (b), multiplicateur (m), durée en secondes (d), Émerveillement offert (emerv, s), plants offerts (seed).
  const ENC = {
    bourdon: { b: ['prairie'], m: 1.15, d: 300, txt: 'Prairie +15 % pendant 5 min' },
    grenouille: { b: ['mare'], m: 1.15, d: 300, txt: 'Mare +15 % pendant 5 min' },
    mesange: { b: ['bocage', 'foret'], m: 1.1, d: 300, txt: 'Haie et forêt +10 % pendant 5 min' },
    libellule: { b: ['mare'], m: 1.25, d: 600, txt: 'Mare +25 % pendant 10 min' },
    herisson: { b: ['friche', 'prairie'], m: 1.25, d: 600, txt: 'Friche et prairie +25 % pendant 10 min' },
    machaon: { b: ['prairie'], m: 1.4, d: 600, emerv: 600, txt: 'Prairie +40 % pendant 10 min et 10 min d’Émerveillement' },
    chevreuil: { seed: 5, txt: '5 jeunes pieds plantés dans chaque milieu, parmi les espèces les plus rares' },
    paon: { b: ['friche'], m: 1.2, d: 300, txt: 'Friche +20 % pendant 5 min' },
    chardonneret: { b: ['friche', 'prairie'], m: 1.2, d: 600, txt: 'Friche et prairie +20 % pendant 10 min' },
    azure: { b: ['prairie'], m: 1.15, d: 300, txt: 'Prairie +15 % pendant 5 min' },
    crapaud: { b: ['mare', 'bocage'], m: 1.1, d: 300, txt: 'Mare et haie +10 % pendant 5 min' },
    rougegorge: { b: ['bocage'], m: 1.15, d: 300, txt: 'Haie +15 % pendant 5 min' },
    pic: { b: ['foret'], m: 1.25, d: 600, txt: 'Forêt +25 % pendant 10 min' },
    cerf: { b: ['foret'], m: 1.4, d: 600, txt: 'Forêt +40 % pendant 10 min' },
    martin: { b: ['ripisylve', 'mare'], m: 1.35, d: 600, txt: 'Ripisylve et mare +35 % pendant 10 min' },
    calopteryx: { b: ['ripisylve'], m: 1.25, d: 600, txt: 'Ripisylve +25 % pendant 10 min' },
    rousse: { b: ['tourbiere', 'mare'], m: 1.2, d: 600, txt: 'Tourbière et mare +20 % pendant 10 min' },
    nacre: { b: ['tourbiere'], m: 1.5, d: 900, emerv: 600, txt: 'Tourbière +50 % pendant 15 min et 10 min d’Émerveillement' },
    pelodyte: { b: ['marais', 'mare'], m: 1.2, d: 600, txt: 'Marais et mare +20 % pendant 10 min' },
    avocette: { b: ['marais'], m: 1.4, d: 600, emerv: 300, txt: 'Marais +40 % pendant 10 min et 5 min d’Émerveillement' },
    leste: { b: ['marais'], m: 1.5, d: 900, emerv: 600, txt: 'Marais +50 % pendant 15 min et 10 min d’Émerveillement' },
    chamois: { b: ['montagne'], m: 1.4, d: 600, txt: 'Montagne +40 % pendant 10 min' },
    apollon: { b: ['montagne'], m: 1.5, d: 900, emerv: 900, txt: 'Montagne +50 % pendant 15 min et 15 min d’Émerveillement' }
  };
  // Objectifs du cycle : trois à la fois. Une fois les trois tenus, une nouvelle série plus exigeante apparaît, sans fin.
  const pas = (b, s) => Math.ceil(b * Math.pow(2, s));
  const GOALS = {
    obs: { n: s => pas(5, s), t: n => `Observer ${n} rencontres` },
    sorties: { n: s => pas(3, s), t: n => `Faire ${n} sorties naturalistes` },
    especes: { n: s => pas(4, s), max: 37, t: n => `Planter 5 pieds de ${n} espèces différentes` },
    paliers: { n: s => pas(6, s), max: 148, t: n => `Atteindre ${n} paliers d’espèce` },
    plants: { n: s => pas(60, s), max: 2600, t: n => `Planter ${n} pieds` }
  };
  const goalSet = (runs, s) => {
    const L = Object.keys(GOALS).filter(k => !GOALS[k].max || GOALS[k].n(s) <= GOALS[k].max), i = (runs + s) % L.length;
    return [0, 1, 2].map(j => L[(i + j * (L.length > 3 ? 2 : 1)) % L.length]).filter((k, j, a) => a.indexOf(k) === j).map(k => ({ k, n: GOALS[k].n(s) }));
  };
  const goalHumus = () => 1; // Humus par objectif tenu
  // Ravageurs : une espèce qui dépasse la moitié du couvert de son milieu (et compte au moins 10 pieds) peut subir une pullulation.
  // Vérification toutes les 30 s ; probabilité = (part - 0,5) × 0,6 ; durée 240 s ; production de l'espèce ×0,5.
  const PEST = { every: 30, from: .5, minN: 10, k: .6, dur: 240, hit: .5, cure: 180 };
  // Modes de difficulté : Paisible sans ravageurs ni Basculement ; Exigeant ajoute la mort de plantes.
  const MODES = {
    paisible: { nom: 'Paisible', pest: false, tip: false, death: false, d: 'Ni ravageurs ni Basculement : on plante à son rythme.' },
    equilibre: { nom: 'Équilibré', pest: true, tip: true, death: false, d: 'Les ravageurs et le Basculement sanctionnent une parcelle trop uniforme.' },
    exigeant: { nom: 'Exigeant', pest: true, tip: true, death: true, d: 'En plus, une pullulation fait mourir un plant acheté par minute.' }
  };
  // Basculement : une espèce au-delà de 80 % du couvert de son milieu pendant 60 min de jeu actif (jamais hors ligne),
  // avec une alerte à 15, 30 et 45 min. Le milieu de cette espèce produit alors moitié moins jusqu'à sa restauration.
  // Sous le seuil, le compteur redescend deux fois plus vite qu'il ne monte.
  const TIP = { share: .8, time: 3600, alerts: [900, 1800, 2700], hit: .5, back: 2, cure: 600, dur: 60, minCost: 50 };
  const DEATH_EVERY = 60;
  // ---------- Bilan écologique de chaque milieu (déc. 2026) ----------
  // Enregistré par le jeu dès maintenant, calculé au Renouveau, affiché nulle part et sans aucun effet pour l'instant
  // (voir docs/conception.md, « Bilan écologique enregistré »). Ces fonctions sont pures : le jeu et tools/parties.js les partagent.
  const AGR = {
    poids: { plant: 30, rep: 20, tenue: 30, faune: 10, epreuve: 10 }, // la note d'un milieu va de 0 à 100
    tenue: 2400,       // secondes : tenue dans le temps = 1 − exp(−secondes en équilibre ÷ 2 400), soit 40 minutes
    noteMin: 300,      // un milieu ouvert depuis moins de 5 minutes n'est pas noté
    prov: 35,          // note provisoire d'un milieu jamais noté
    vet: [40, 25],     // partie déjà renouvelée avant l'enregistrement : 40 + 25 × part des animaux du milieu observés
    vetMin: 1800,      // durée du cycle à partir de laquelle la note réelle peut remplacer cette note provisoire
    hausse: 15,        // la mémoire monte de 15 points au plus, une fois par année agricole au plus
    baisse: 5,         // elle baisse du quart de l'écart (part), de 5 points au plus
    part: .25,
    cycleMin: 600,     // un cycle de moins de 10 minutes ne change pas la mémoire
    cyclePlein: 1800,  // entre 10 et 30 minutes, le mouvement est proportionnel à la durée
    an: 4 * SEASON_T,  // une année agricole : quatre saisons de jeu actif
    gel: 120           // secondes réelles comptées au plus par tic d'horloge : au-delà, l'appareil dormait, ce n'est pas du jeu actif
  };
  const agrDixieme = x => Math.round(x * 10) / 10;
  // achats : pieds achetés de chaque espèce du milieu (les pieds présents d'office ne comptent pas).
  const agrPlantations = achats => achats.length ? achats.reduce((q, x) => q + level(x), 0) / (MILES.length * achats.length) : 0;
  // Indice de Simpson inverse des pieds achetés, divisé par le nombre d'espèces : 0 sans achat, 1 à parts égales.
  const agrRepartition = achats => { const n = achats.reduce((q, x) => q + x, 0); return n ? 1 / achats.reduce((q, x) => q + (x / n) * (x / n), 0) / achats.length : 0; };
  // En équilibre : au moins la moitié des espèces ont leur premier palier, et aucune ne dépasse la moitié du couvert du milieu.
  const agrEquilibre = (achats, partMax) => achats.length > 0 && achats.filter(x => x >= MILES[0]).length >= Math.ceil(achats.length / 2) && partMax <= DOM[0];
  // m : { achats, faune (part des animaux du milieu observés, de 0 à 1), ouv, eq, pest (secondes), basc (nombre de Basculements du cycle), deg (basculé au moment du bilan) }.
  // Rend null si le milieu n'est pas noté, sinon la note et ses cinq composantes.
  const agrNote = m => {
    if (!(m.ouv >= AGR.noteMin)) return null;
    const P = AGR.poids, borne = x => Math.max(0, Math.min(1, x || 0));
    const plant = P.plant * agrPlantations(m.achats), rep = P.rep * borne(agrRepartition(m.achats));
    const tenue = P.tenue * (1 - Math.exp(-Math.max(0, m.eq || 0) / AGR.tenue)), faune = P.faune * borne(m.faune);
    const epreuve = P.epreuve * (m.deg ? 0 : m.basc ? .5 : 1) * (1 - borne(2 * (m.pest || 0) / m.ouv));
    return { note: plant + rep + tenue + faune + epreuve, plant, rep, tenue, faune, epreuve };
  };
  const agrPoids = cycle => cycle < AGR.cycleMin ? 0 : Math.min(1, cycle / AGR.cyclePlein);
  const agrAn = t => Math.floor(Math.max(0, t) / AGR.an) + 1; // numéro de l'année agricole, à partir de 1
  const agrProvisoire = faune => agrDixieme(AGR.vet[0] + AGR.vet[1] * Math.max(0, Math.min(1, faune || 0)));
  // Mémoire lente d'un milieu. mem : null ou { m (mémoire), an (année de la dernière hausse, 0 = jamais), prov (0 réelle, 1 jamais noté, 2 partie ancienne), n (dernière note réelle) }.
  // note : la note du cycle clos, ou null si le milieu n'est pas noté ; cycle : durée du cycle clos en secondes ; an : année agricole en cours.
  const agrMemoire = (mem, note, cycle, an) => {
    if (note == null) return mem ? { m: mem.m, an: mem.an, prov: mem.prov, n: mem.n } : { m: AGR.prov, an: 0, prov: 1, n: null };
    const n = agrDixieme(note);
    if (!mem || mem.prov === 1) return { m: n, an, prov: 0, n };                      // première note réelle : elle devient la mémoire
    let m = mem.m, a = mem.an, prov = mem.prov;
    if (prov === 2 && cycle >= AGR.vetMin) { if (note > m) return { m: n, an, prov: 0, n }; prov = 0; } // remplacement unique, sans la limite de 15 points
    const w = agrPoids(cycle);
    if (note > m) { if (w > 0 && an > a) { m += Math.min(AGR.hausse, note - m) * w; a = an; } }
    else m -= Math.min(AGR.baisse, (m - note) * AGR.part) * w;
    return { m: agrDixieme(m), an: a, prov, n };
  };
  root.SYLVE_ECO = { TIER, PROJ, START, yieldS, baseCost, costOf, penalty, WILD, MILES, MS, level, nextMile, effCount, AF, CAP,
    HUMUS_K, HUMUS_BONUS, RENEW_AT, humusFor, WOODY, cover, DOM, SEASON_T, SEASONS, seasonAt, RAR, ENC, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY,
    AGR, agrPlantations, agrRepartition, agrEquilibre, agrNote, agrPoids, agrAn, agrProvisoire, agrMemoire };
})(typeof window !== 'undefined' ? window : globalThis);
