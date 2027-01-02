// Sylve : économie du jeu, partagée par le jeu (js/jeu/) et les outils (tools/simulate.js, tools/parties.js, tools/parite.js).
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
  const level = b => { let n = 0; for (let i = 0; i < MILES.length; i++) if (b >= MILES[i]) n++; return n; }; // nombre de paliers atteints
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
    machaon: 1, bourdon: 2, libellule: 1, grenouille: 1, herisson: 1, mesange: 1, chevreuil: 1, lynx: 1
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
  // attente : secondes de jeu entre deux rencontres [au moins, au plus] ; premiere : avant la toute première ; pitie : rencontre rare garantie ;
  // sortie : prix de la première sortie naturaliste et hausse à chaque fois ; fidele : [observations d'une espèce, durée de ses bonus ensuite].
  const RENC = { attente: [120, 240], premiere: 150, pitie: 40, sortie: [30, 1.25], fidele: [5, 1.5] };
  // Effet de chaque animal : milieux renforcés (b), multiplicateur (m), durée en secondes (d), Émerveillement offert (emerv, s), plants offerts (seed).
  const ENC = {
    bourdon: { b: ['prairie'], m: 1.15, d: 300, txt: 'Prairie +15 % pendant 5 min' },
    grenouille: { b: ['mare'], m: 1.15, d: 300, txt: 'Mare +15 % pendant 5 min' },
    mesange: { b: ['bocage', 'foret'], m: 1.1, d: 300, txt: 'Haie et forêt +10 % pendant 5 min' },
    libellule: { b: ['mare'], m: 1.25, d: 600, txt: 'Mare +25 % pendant 10 min' },
    herisson: { b: ['friche', 'prairie'], m: 1.25, d: 600, txt: 'Friche et prairie +25 % pendant 10 min' },
    machaon: { b: ['prairie'], m: 1.4, d: 600, emerv: 600, txt: 'Prairie +40 % pendant 10 min et 10 min d’Émerveillement' },
    chevreuil: { seed: 5, txt: '5 jeunes pieds plantés dans chaque milieu, parmi les espèces les plus rares' },
    lynx: { b: ['foret', 'montagne'], m: 1.6, d: 900, emerv: 1200, txt: 'Forêt et montagne +60 % pendant 15 min et 20 min d’Émerveillement' },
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
    equilibre: { nom: 'Équilibré', pest: true, tip: true, death: false, d: 'Les ravageurs et le Basculement touchent une parcelle trop uniforme.' },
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
    gel: 120,          // secondes réelles comptées au plus par tic d'horloge : au-delà, l'appareil dormait, ce n'est pas du jeu actif
    pas: SEASON_T / 2, // horloge du domaine : un sous-pas de calcul ne dépasse jamais une demi-saison
    // Garde-fous de l'horloge du domaine (une sauvegarde abîmée ou retouchée ne doit jamais figer la page) :
    hMax: 1e12,        // temps du domaine le plus grand accepté, en secondes (31 700 ans de jeu). En dessous, le millième de seconde reste exact
                       // et la borne de sous-pas suivante se distingue toujours du temps courant ; au-delà de 5 × 10^18 s, elle ne s'en distinguait plus.
    sousPasMax: 4096   // nombre de sous-pas rendus au plus par appel (512 h de domaine) : une absence en livre 16 au plus, un tic 6 au plus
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
  // ---------- Horloge du domaine (déc. 2026) ----------
  // Le domaine a son propre temps (h, en secondes), qui traverse les Renouveaux : c'est lui qui portera l'année agricole et ses quatre saisons.
  // Il est à l'arrêt tant que le hameau n'est pas accueilli, et rien ne permet encore de l'accueillir : la saison du jeu reste celle du cycle
  // (seasonAt(G.time)). Voir docs/conception.md, « Horloge du domaine et carte des territoires ». Ces fonctions sont pures.
  // agrHorloge(h) : an (année agricole, à partir de 1 ; elle commence au printemps), saison (l'objet de SEASONS), rang (0 à 3),
  // part (avancement dans la saison, de 0 à 1) et reste (secondes avant la saison suivante).
  const agrHorloge = h => { const t = Math.max(0, h || 0), dans = t % SEASON_T; return { an: agrAn(t), saison: seasonAt(t), rang: Math.floor(t / SEASON_T) % 4, part: dans / SEASON_T, reste: SEASON_T - dans }; };
  // Le temps livré d'un coup (mode démonstration ×20, onglet en arrière-plan, absence) se calcule par sous-pas : une demi-saison au plus,
  // coupés aux changements de saison. Rend la liste des sous-pas { h (début), d (durée), an, rang (saison) } : leurs durées font d.
  // La boucle ne peut pas tourner sans fin : le temps de départ est borné à AGR.hMax, elle s'arrête dès qu'un sous-pas n'avance plus
  // (durée nulle ou négative) et après AGR.sousPasMax tours ; le temps livré au-delà est abandonné (jamais atteint par le jeu).
  const agrBorne = h => Math.min(AGR.hMax, Math.max(0, Number.isFinite(h) ? h : 0)); // temps du domaine valide : fini, de 0 à AGR.hMax
  const agrSousPas = (h, d) => {
    const P = []; let t = agrBorne(h), r = Number.isFinite(d) ? d : 0;
    while (r > 0 && P.length < AGR.sousPasMax) {
      const borne = (Math.floor(t / AGR.pas) + 1) * AGR.pas, p = Math.min(r, borne - t);
      if (!(p > 0)) break;
      P.push({ h: t, d: p, an: agrAn(t), rang: Math.floor(t / SEASON_T) % 4 }); r -= p; t = p < borne - t ? t + p : borne;
    }
    return P;
  };
  // Absence : le domaine vit un temps équivalent, celui de la règle OFFLINE (8 h au plus, à 25 %), soit deux années agricoles au plus.
  // Le savoir « dormance » n'allonge pas ce temps : il ne concerne que la sève récoltée pendant l'absence.
  const agrAbsence = sec => Math.min(Math.max(0, Number.isFinite(sec) ? sec : 0), OFFLINE[0] * 3600) * OFFLINE[1];
  // Un tic de l'horloge du jeu : dt secondes de jeu, à la vitesse donnée (1, ou 20 en mode démonstration).
  // actif : ce qui compte comme du jeu actif (AGR.gel secondes réelles au plus) ; absence : le reste, où l'appareil dormait,
  // converti en temps du domaine par la règle de l'absence.
  const agrTic = (dt, vitesse) => { const v = vitesse > 0 ? vitesse : 1, actif = Math.max(0, Math.min(dt, AGR.gel * v)) || 0; return { actif, absence: agrAbsence((dt - actif) / v) }; };
  // Année agricole en cours d'une partie (a : G.agr). Avant l'accueil, c'est celle du temps de jeu enregistré, comme depuis le début ;
  // après, celle de l'horloge du domaine.
  const agrAnnee = a => agrAn(a && a.accueil ? a.h : a ? a.t : 0);
  // Accueil du hameau (a : G.agr, tCycle : temps du cycle en cours, G.time). L'horloge du domaine démarre calée sur la saison en cours,
  // au même point de la saison : ni la saison affichée ni l'heure du prochain changement ne sautent. La première année peut donc
  // être incomplète (h0 > 0 : elle a commencé en cours de route). La mémoire des milieux est recalée : son champ an comptait les
  // années du temps de jeu enregistré, il compte désormais celles du domaine. Une hausse de l'année en cours reste une hausse de cette année.
  const agrAccueil = (a, tCycle) => {
    const h = Math.floor(Math.max(0, tCycle || 0) % AGR.an * 1000) / 1000, decale = agrAn(a.t) - agrAn(h), mem = {}; // au millième, comme le reste de G.agr, sans jamais franchir une saison
    for (const b in a.mem) { const x = a.mem[b]; mem[b] = { m: x.m, an: Math.max(0, x.an - decale), prov: x.prov, n: x.n }; }
    return { accueil: 1, h, h0: h, mem };
  };

  // ---------- Carte des territoires (déc. 2026) ----------
  // Surfaces, voisinages et sens d'écoulement des neuf milieux. Ces valeurs sont MESURÉES sur la carte du moteur (js/moteur/terrain.js,
  // G.geo('ile')) par tools/carte.js, qui échoue si elles s'en écartent : après une retouche de la carte, lance « node tools/carte.js --mesure »
  // et recopie ici ce qu'il affiche. Rien ne s'en sert encore dans le jeu, sauf la note du pays (agrPays), qui n'est ni affichée ni utilisée.
  const CARTE = {
    unite: 10, // unités carrées de carte dans un arpent
    // surface de chaque milieu, en arpents (le marais compte son eau libre jusqu'au bord de la parcelle)
    arpents: { friche: 14.0, prairie: 25.9, mare: 10.5, bocage: 5.9, foret: 8.9, ripisylve: 7.0, tourbiere: 7.1, marais: 34.8, montagne: 13.0 },
    contact: 1, // longueur en dessous de laquelle deux milieux ne font que se toucher (forêt et prairie : 0,5) : pas une frontière
    // frontières : [milieu, milieu, longueur en unités de carte]
    frontieres: [
      ['bocage', 'prairie', 37.3], ['mare', 'prairie', 26.6], ['prairie', 'tourbiere', 21.5], ['foret', 'montagne', 19.7], ['marais', 'prairie', 16.7],
      ['prairie', 'ripisylve', 15.6], ['montagne', 'prairie', 15.1], ['bocage', 'friche', 14.8], ['foret', 'ripisylve', 12.7], ['friche', 'mare', 10.1],
      ['marais', 'tourbiere', 8.4], ['montagne', 'ripisylve', 5.8], ['friche', 'prairie', 5.0], ['foret', 'marais', 5.0], ['marais', 'ripisylve', 5.0]
    ],
    // Écoulement de surface : l'eau descend de « de » vers « vers ». Chaque frontière a un sens et un seul ; le graphe est sans boucle.
    //   sur : ce qui fonde le sens, que tools/carte.js revérifie sur la carte.
    //         'relief' : l'altitude moyenne de l'amont dépasse celle de l'aval ;
    //         'eau'    : sur le plateau, où le relief ne tranche pas, l'aval est plus avancé vers l'étang (geo.rive) ;
    //         'regle'  : arête sans frontière, posée par la conception.
    //   La part du flux sortant est au prorata des longueurs de frontière vers l'aval, sauf :
    //   part    : part fixée par la conception ; report : l'arête du même amont qui reçoit la différence ;
    //   saisons : l'arête ne coule que pendant ces saisons.
    ecoulement: [
      { de: 'montagne', vers: 'foret', sur: 'relief' }, { de: 'montagne', vers: 'prairie', sur: 'relief' }, { de: 'montagne', vers: 'ripisylve', sur: 'relief' },
      { de: 'foret', vers: 'ripisylve', sur: 'relief' }, { de: 'foret', vers: 'marais', sur: 'relief' },
      { de: 'friche', vers: 'bocage', sur: 'eau' }, { de: 'friche', vers: 'mare', sur: 'relief' }, { de: 'friche', vers: 'prairie', sur: 'eau' },
      { de: 'bocage', vers: 'prairie', sur: 'eau' },
      { de: 'prairie', vers: 'ripisylve', sur: 'relief' }, { de: 'prairie', vers: 'mare', sur: 'relief' }, { de: 'prairie', vers: 'marais', sur: 'relief' },
      // une tourbière reçoit peu d'eau des champs (elle subit surtout ce qui lui vient par l'air) : part réduite, le reste suit la rivière
      { de: 'prairie', vers: 'tourbiere', sur: 'relief', part: .1, report: 'ripisylve' },
      // le trop-plein de la mare : en automne et en hiver seulement ; le reste s'infiltre, et l'été la mare ne déborde pas
      { de: 'mare', vers: 'ripisylve', sur: 'regle', part: .7, saisons: ['automne', 'hiver'] },
      { de: 'tourbiere', vers: 'marais', sur: 'relief' },
      { de: 'ripisylve', vers: 'marais', sur: 'relief' },
      { de: 'marais', vers: 'cote', sur: 'regle', part: 1 } // l'exutoire : la côte reçoit, elle n'est pas un milieu
    ],
    cote: 'cote'
  };
  const carteLongueur = (a, b) => { const f = CARTE.frontieres.find(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a)); return f ? f[2] : 0; };
  // Voisins d'un milieu : [{ milieu, longueur, part }], part = longueur ÷ tour du milieu partagé avec d'autres milieux.
  const carteVoisins = b => {
    const L = CARTE.frontieres.filter(x => x[0] === b || x[1] === b).map(x => ({ milieu: x[0] === b ? x[1] : x[0], longueur: x[2] })), tour = L.reduce((q, x) => q + x.longueur, 0);
    return L.map(x => ({ milieu: x.milieu, longueur: x.longueur, part: tour ? x.longueur / tour : 0 }));
  };
  // Voisins d'aval d'un milieu : [{ vers, part }]. saison : identifiant de la saison ; sans saison, toutes les arêtes sont rendues
  // (c'est le graphe complet, celui qui sert à l'ordre de calcul). La somme des parts ne dépasse jamais 1 : ce qui manque ne ruisselle pas.
  const carteAval = (b, saison) => {
    const A = CARTE.ecoulement.filter(e => e.de === b), tour = A.reduce((q, e) => q + carteLongueur(e.de, e.vers), 0), P = {};
    for (const e of A) P[e.vers] = carteLongueur(e.de, e.vers) ? carteLongueur(e.de, e.vers) / tour : e.part || 0;
    for (const e of A) if (e.part != null && carteLongueur(e.de, e.vers)) { if (e.report) P[e.report] += P[e.vers] - e.part; P[e.vers] = e.part; }
    return A.filter(e => !e.saisons || saison == null || e.saisons.indexOf(saison) >= 0).map(e => ({ vers: e.vers, part: P[e.vers] }));
  };
  const carteAmont = (b, saison) => Object.keys(CARTE.arpents).flatMap(a => carteAval(a, saison).filter(x => x.vers === b).map(x => ({ de: a, part: x.part })));
  // Les neuf milieux de l'amont vers l'aval : un milieu vient toujours après tous ceux qui coulent vers lui. Lève une erreur s'il y a une boucle.
  const carteOrdre = () => {
    const M = Object.keys(CARTE.arpents), reste = {}, O = [];
    for (const b of M) reste[b] = carteAmont(b).length;
    for (;;) {
      const b = M.find(x => reste[x] === 0); if (!b) break;
      O.push(b); reste[b] = -1; for (const x of carteAval(b)) if (x.vers in reste) reste[x.vers]--;
    }
    if (O.length < M.length) throw new Error('Carte des territoires : boucle dans le graphe d’écoulement (' + M.filter(b => reste[b] > 0).join(', ') + ')');
    return O;
  };
  // Voie aérienne (ammoniac) : ce qui part d'un milieu par l'air retombe sur ses voisins directs, au prorata des frontières, et pas au-delà.
  // C'est la seule voie qui remonte la carte : elle se calcule avec une saison de retard, hors du passage de l'amont vers l'aval.
  const carteAir = b => carteVoisins(b).map(x => ({ vers: x.milieu, part: x.part }));
  // Cohérence des données de la carte : rend la liste des défauts (vide si tout va bien). milieux : les neuf identifiants attendus.
  const carteControle = milieux => {
    const K = [], M = Object.keys(CARTE.arpents), est = b => M.indexOf(b) >= 0, vus = {};
    for (const b of milieux || Object.keys(TIER)) if (!est(b)) K.push('surface absente : ' + b);
    for (const b of M) { if ((milieux || Object.keys(TIER)).indexOf(b) < 0) K.push('milieu inconnu : ' + b); if (!(CARTE.arpents[b] > 0)) K.push('surface invalide : ' + b); }
    for (const f of CARTE.frontieres) {
      const c = [f[0], f[1]].sort().join('|');
      if (!est(f[0]) || !est(f[1]) || f[0] === f[1]) K.push('frontière entre milieux inconnus : ' + c); if (c in vus) K.push('frontière en double : ' + c); vus[c] = 0;
      if (!(f[2] >= CARTE.contact)) K.push('frontière trop courte pour en être une : ' + c);
    }
    for (const e of CARTE.ecoulement) {
      const c = [e.de, e.vers].sort().join('|'), nom = e.de + ' → ' + e.vers;
      if (!est(e.de) || !(est(e.vers) || e.vers === CARTE.cote)) K.push('arête entre milieux inconnus : ' + nom);
      if (c in vus) { vus[c]++; if (e.sur === 'regle') K.push('arête « regle » sur une frontière mesurée : ' + nom); }
      else if (e.sur !== 'regle' || e.part == null) K.push('arête sans frontière, à déclarer « regle » avec sa part : ' + nom);
      if (e.part != null && !(e.part >= 0 && e.part <= 1)) K.push('part hors de 0 à 1 : ' + nom);
      if (e.report && !CARTE.ecoulement.some(x => x.de === e.de && x.vers === e.report && x.part == null && carteLongueur(x.de, x.vers))) K.push('report vers une arête absente : ' + nom);
    }
    for (const c in vus) if (vus[c] !== 1) K.push((vus[c] ? 'frontière orientée plusieurs fois : ' : 'frontière sans sens d’écoulement : ') + c);
    for (const b of M) for (const s of [null].concat(SEASONS.map(x => x.id))) {
      const P = carteAval(b, s), somme = P.reduce((q, x) => q + x.part, 0);
      if (P.some(x => !(x.part >= 0)) || somme > 1 + 1e-9) K.push(`parts sortantes de ${b}${s ? ' en ' + s : ''} : ${somme}`);
    }
    try { carteOrdre(); } catch (e) { K.push(e.message); }
    return K;
  };
  // Note du pays, de 0 à 100 : moyenne des notes des neuf milieux pondérée par leurs arpents. notes : { milieu: note, ou null }.
  // Un milieu non ouvert compte zéro, un milieu ouvert mais pas encore noté aussi.
  const agrPays = notes => {
    let s = 0, n = 0;
    for (const b in CARTE.arpents) { const x = notes ? notes[b] : null; n += CARTE.arpents[b]; if (x != null && x > 0) s += CARTE.arpents[b] * Math.min(100, x); }
    return agrDixieme(s / n);
  };
  // ---------- Le domaine, version 1 : « Les premières terres » (29 déc. 2026) ----------
  // Après un premier Renouveau, le joueur PEUT accueillir un hameau. Trois territoires se travaillent alors : la friche, la prairie et la mare.
  // Tant que le hameau n'est pas accueilli (A.accueil à 0), ou quand le domaine dort (D.dort à 2 ou 3), rien ne s'applique : domFacteurs() rend null
  // et la Fertilité vaut 1. Conception : docs/conception.md, « Le domaine, version 1 ».
  // TOUS LES NOMBRES DE CE BLOC SONT DES VALEURS DE JEU, réglées par simulation (node tools/parties.js --domaine). Aucun ne doit être affiché
  // comme un fait sur le monde : les faits affichables, avec leur source, sont dans js/data.js (SYLVE.domaine).
  // Ces fonctions sont pures : A est G.agr (ou sa copie), D = A.dom, C le contexte { ouverts: [milieux], mode, absent, humus, recoltes }.
  // C.idees : effets des idées du hameau (ideesEffets), ou absent.
  // C.acc : état de la grande accélération (G.agr.acc), ou absent.
  // Seules domAvance() et domAgir() modifient A.dom et C.acc, ceux qu'on leur donne. Aucune ne lit la page, l'horloge ni le hasard.
  const DOMAINE = {
    version: 2,        // L'INTERRUPTEUR (ouvert aux joueurs le 1er janvier 2027). 1 : trois territoires, niveaux 1 à 3. 2 : neuf territoires, niveaux 1 à 6 (les ajouts sont dans DOMAINE_2, plus bas)
    pas: 15,           // secondes du domaine par pas de calcul, sur une grille fixe : le résultat ne dépend pas du découpage des tics (×1, ×20, absence)
    niveaux: 3,        // niveau le plus haut du hameau dans cette version
    niveauxPrevus: 6,  // dénominateur de la Fertilité : la suite des niveaux viendra avec les autres territoires
    terres: ['friche', 'prairie', 'mare'],
    ouvre: {},         // niveau du hameau à partir duquel un territoire se travaille (absent : dès l'accueil)
    azote: ['mare'],   // milieux où l'azote se lit et compte dans l'état ; ailleurs il est calculé et transporté, sans effet caché
    reponses: { algues: ['rien', 'amont', 'curer'], greniers: ['rien', 'cueillette', 'emprises'] }, // réponses permises à chaque situation
    produits: ['gr', 'la', 'po'], // cumuls annuels, par les deux premières lettres du produit
    crans: { friche: 4, prairie: 4, mare: 3 }, part: .2, // un cran = un cinquième du milieu ; il en reste toujours un cinquième sauvage
    // hameau : bras par saison, besoins en Vivres par an, nombre de produits différents demandés
    hameau: [null, { bras: 4, vivres: 8, variete: 1 }, { bras: 7, vivres: 24, variete: 2 }, { bras: 10, vivres: 60, variete: 3 }],
    gardes: [0, 4, 5, 6],                    // milieux gardés ouverts au Renouveau, dans l'ordre d'ouverture (s'ils étaient ouverts)
    croissance: [null, { annees: 1, terres: 2 }, { annees: 2, terres: 3 }], // passage du niveau n au suivant : années de besoins couverts, territoires travaillés
    dot: .5,           // réserve consommée à l'accueil de nouveaux foyers : part des besoins annuels du niveau visé
    depart: 4,         // Vivres apportés par les premiers foyers : une demi-année
    jeton: { niveau: 3, mode: 'exigeant', actif: 3000 }, // actif : secondes de jeu, absences exclues, entre deux jetons : cinq sixièmes d'une année, pour qu'une heure jouée d'affilée ou en morceaux vaille autant (à 1800, les petites pauses en gagnaient deux fois plus ; sans rien, une absence en valait deux et les petites séances en gagnaient cinq fois plus) ; les autres sont les conditions d'un jeton, en plus des besoins couverts et d'aucun milieu en mauvais état (domJetonFaute)
    plein: .98,        // une année compte comme « besoins couverts » à partir de cette couverture
    anMin: .75,        // une année entamée ne compte que si l'on en a vécu au moins les trois quarts
    grenier: [2, 16],  // plafond des greniers : années de besoins, et minimum en Vivres
    brasMin: .6,       // bras d'un hameau mal nourri : de 60 à 100 %, selon la couverture de la dernière année
    vitalite: 2,       // saisons : temps de réponse de la vitalité, qui suit la couverture des besoins
    // Méthodes. brut, charges : Vivres par arpent et par an ; nature : part du rendement qui dépend du milieu ; bras par cran ;
    // az, ph, te : azote, phosphore dissous et terre émis par arpent et par an ; am : ammoniac ; sol, aux, eau, pay : effet par cran travaillé ;
    // cle : poids de Sol vivant, Vie auxiliaire et Eau dans la jauge clé ; travail : part de chaque saison ; betail : 0 à 1, pour le décor.
    // preuve : rendement / émissions / effets (E étude, S synthèse, C calcul, A avis), sur le sens et l'ordre de grandeur, jamais sur le nombre.
    methodes: {
      'friche-trad': { b: 'friche', fam: 'trad', produit: 'grain', brut: 3.2, charges: .2, bras: 3, az: .5, ph: .1, te: 1.5, am: .1, sol: 0, aux: 2, eau: 0, pay: 4, cle: [.7, .3, 0], travail: [1, 1, 1, 0], betail: .2, preuve: 'S/A/A' },
      'friche-int': { b: 'friche', fam: 'int', produit: 'grain', brut: 10, charges: 2.5, bras: 1, az: 4, ph: 1, te: 3, am: .5, sol: -9, aux: -10, eau: -2, pay: -5, cle: [.7, .3, 0], travail: [1, 1, 1, 0], betail: 0, preuve: 'S/S/S' },
      'friche-agro': { b: 'friche', fam: 'agro', produit: 'grain', savoir: 'rotation', brut: 7, charges: 1, bras: 2, az: 1.2, ph: .3, te: .8, am: .3, sol: 4, aux: 4, eau: 1, pay: 3, cle: [.7, .3, 0], travail: [1, 1, 1, 0], betail: 0, preuve: 'S/C/S' },
      'prairie-trad': { b: 'prairie', fam: 'trad', produit: 'lait', terroir: 1, brut: 3, charges: .3, bras: 3, az: .6, ph: .1, te: 0, am: .5, sol: 2, aux: 4, eau: 0, pay: 5, cle: [.6, 0, .4], travail: [1, 1, 1, .5], betail: .4, preuve: 'S/A/S' },
      'prairie-int': { b: 'prairie', fam: 'int', produit: 'lait', brut: 8, charges: 2.5, bras: 1.5, az: 3.5, ph: .8, te: .5, am: 2, sol: -4, aux: -9, eau: -1, pay: -4, cle: [.6, 0, .4], travail: [1, 1, 1, .5], betail: 1, preuve: 'A/S/E' },
      'prairie-agro': { b: 'prairie', fam: 'agro', produit: 'lait', savoir: 'paturage', brut: 6, charges: .8, bras: 2.5, az: 1.2, ph: .2, te: 0, am: .5, sol: 4, aux: 2, eau: 1, pay: 3, cle: [.6, 0, .4], travail: [1, 1, 1, .5], betail: .7, preuve: 'E/A/E' },
      'mare-trad': { b: 'mare', fam: 'trad', produit: 'poisson', terroir: 1, brut: 1.5, charges: .2, bras: 2, az: .3, ph: .3, te: 0, am: 0, sol: 0, aux: 0, eau: 0, pay: 4, cle: [0, 0, 1], travail: [0, 0, 1, 1], betail: 0, preuve: 'S/A/A' },
      'mare-int': { b: 'mare', fam: 'int', produit: 'poisson', brut: 5, charges: 2, bras: 1, az: 2, ph: 1.5, te: 0, am: 0, sol: 0, aux: -8, eau: -2, pay: -3, cle: [0, 0, 1], travail: [0, 0, 1, 1], betail: 0, preuve: 'A/A/A' }
    },
    // familles : part nature, pente sous le point neutre, montée en régime [départ, années] ; sub : achats qui remplacent une partie du milieu
    familles: { trad: { nature: .9, pente: 1.5, regime: [1, 1] }, int: { nature: .45, pente: .5, regime: [.7, 1], sub: 1 }, agro: { nature: .9, pente: 2, regime: [.5, 2] } },
    jachere: { b: 'friche', bras: .5, az: .2, ph: 0, te: .3, sol: 3, aux: 4, eau: 0, pay: 2, travail: [1, 1, 1, 0], cle: 3, preuve: '—/A/E' }, // cle : points ajoutés à la jauge clé des céréales par cran de jachère
    neutre: 50, cleBornes: [.4, 1.6], rendement: [.25, 1.6], usure: .8, terroir: 1.25,
    savoirs: { rotation: { cout: 40, niveau: 2, methode: 'friche-agro' }, paturage: { cout: 40, niveau: 2, methode: 'prairie-agro' } },
    // aménagements : coût en Vivres (6 Vivres et 2 Matières au barème de la conception, à 3 Vivres pour 1 : cette version n'a pas de Matières)
    amenagements: { bande: { vivres: 12, niveau: 2, terres: ['friche', 'prairie'], terre: .51, azote: .05, bras: 1 }, curage: { vivres: 12, niveau: 2, terres: ['mare'], vase: .33, saison: 2, bras: 1 } },
    cueillette: { vivres: 5, secondes: 240 },            // « la cueillette dépanne » : 4 min de récoltes contre 5 Vivres, une fois par saison, situation ouverte
    // socle des jauges d'après la mémoire du milieu : base + pente × mémoire, puis l'ajustement propre au milieu (Sol vivant, Vie auxiliaire, Eau)
    socle: { base: 15, pente: .7, min: 22, paisible: 50 },
    ajust: { friche: [-5, 0, 0], prairie: [5, 5, 0], mare: [0, 5, 5], bocage: [5, 5, 0], foret: [5, 0, 5], ripisylve: [0, 0, 5], tourbiere: [0, -5, 5], marais: [0, 0, 5], montagne: [-5, 5, 0] },
    // temps de réponse, en saisons : [vers le bas, vers le haut] ; pour les charges, [montée, descente]
    temps: { sol: [8, 32], aux: [2, 8], eau: [4, 8], pay: [4, 8], az: [1, 2], ph: [1, 4], te: [1, 8] },
    tempsPropres: { foret: { sol: [8, 48] }, tourbiere: { eau: [4, 24] }, mare: { ph: [1, 12] } },
    sauvage: [.15, 40],                                  // Vie auxiliaire : 0,15 point par point de part sauvage (du milieu et de ses voisins) au-dessus de 40 %
    paysage: { base: 32, etat: .3, mosaique: 12, seuil: .8, crans: 3, charge: .2, terroir: 2, terroirMax: 8 },
    // pollutions (azote, phosphore dissous, terre) : rétention de base, capacité par saison et par arpent, tolérance, calendrier des fuites
    retient: { friche: [0, 0, .1], prairie: [.3, .2, .85], bocage: [.03, .1, .8], mare: [.3, .3, .65], foret: [.2, .3, .9], ripisylve: [.4, .3, .5], tourbiere: [.9, .3, .95], marais: [.7, .3, .7], montagne: [.2, .2, .5] },
    capacite: [.15, .1, .5], capacitePropre: { tourbiere: [.2, .2, .2], bocage: [1, 1, 10] },
    tolere: { friche: [12, 3, 8], prairie: [6, 2, 6], bocage: [8, 2.5, 6], mare: [3, 1.2, 3], foret: [5, 2, 5], ripisylve: [5, 1.5, 4], tourbiere: [1.5, .8, 2], marais: [6, 3, 10], montagne: [4, 1.5, 4] },
    tolereMode: { paisible: 1.5, equilibre: 1, exigeant: .8 },
    fuites: [[.2, .1, .3, .4], [.25, .15, .35, .25], [.3, .1, .4, .2]],
    tampon: [[1, 1, .6, .4], [1, 1, .6, .4], [1, 1, .8, .7]], // travail des filtres selon la saison
    infiltre: { friche: .35, prairie: .35, mare: .2 },   // part de l'azote qui gagne le sous-sol : hors du jeu dans cette version (pas de nappe)
    contourne: .15, eteDilue: .6, eauBuf: ['mare', 'ripisylve', 'tourbiere', 'marais'],
    accroche: .3,                                        // phosphore porté par la terre
    vase: { capacite: .6, relargue: .25, perte: .005 },  // stock de phosphore dans la vase, par arpent
    trouble: [60, 35],                                   // mare : trouble au-dessus de 60 de charge en phosphore, claire de nouveau sous 35
    maillon: 25,                                         // Régulation : au plus la note du milieu le plus chargé + 25
    etats: [75, 50, 25],                                 // bon, moyen, médiocre, puis mauvais
    seve: [[0, .8], [25, 1], [50, 1.15], [75, 1.35], [100, 1.5]], // facteur de sève d'un milieu selon son état
    fertilite: { frein: [3, .1, .7], niveau: .15, etat: [[25, 0], [50, .3], [75, .7], [100, 1]] },
    situations: { depart: 15, hausse: 8, grave: 12, baisse: 10, paisible: 49, algues: 50, claire: 45, greniers: .6, demi: 75 }, // points par saison ; claire : charge sous laquelle les algues reculent quand l'eau ne s'est pas troublée
    bilans: 4                                            // bilans d'année gardés
  };
  // ---------- Version 2 : les six autres milieux, niveaux 4 à 6 (docs/conception.md, « Le domaine, version 2 ») ----------
  // Tout ce qui change quand DOMAINE.version vaut 2, et rien d'autre. domVersion() pose ces valeurs dans DOMAINE ; à 1, aucune n'est lue.
  // Mêmes unités et mêmes niveaux de preuve qu'au-dessus. Le bois, la tourbe et le roseau sont comptés en Vivres, à leur valeur d'échange : pas de Matières.
  // Champs propres à cette version : filtre (azote, phosphore, terre) : part de la rétention du milieu perdue là où la méthode est en place ; nature : remplace celle
  // de la famille ; tourbe : tourbe ancienne perdue par cran travaillé et par an ; extrait : la récolte est la tourbe elle-même (rien sans stock, à l'arrêt pendant l'absence).
  const DOMAINE_2 = {
    niveaux: 6,
    terres: ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'],
    ouvre: { bocage: 3, foret: 3, ripisylve: 3, tourbiere: 4, montagne: 4, marais: 5 },
    azote: ['mare', 'tourbiere', 'marais'],
    produits: ['gr', 'la', 'po', 'bo', 'to', 'ro', 'ag'],
    crans: { bocage: 4, foret: 3, ripisylve: 3, tourbiere: 2, marais: 3, montagne: 3 },
    hameau: DOMAINE.hameau.concat([{ bras: 14, vivres: 100, variete: 4 }, { bras: 18, vivres: 150, variete: 5 }, { bras: 22, vivres: 210, variete: 6 }]),
    gardes: DOMAINE.gardes.concat([7, 8, 9]),
    // etat : état du domaine, moyenne des deux dernières années, au moins égal à ; actif : comme pour un jeton, une année ne compte que si le joueur a joué autant de
    // secondes (30 min) depuis la dernière année comptée. Une année passée surtout en absence n'avance pas, et ne fait rien perdre.
    croissance: DOMAINE.croissance.concat([{ annees: 2, terres: 4, etat: 25, actif: DOMAINE.jeton.actif }, { annees: 3, terres: 6, etat: 45, actif: DOMAINE.jeton.actif }, { annees: 4, terres: 8, etat: 60, actif: DOMAINE.jeton.actif }]),
    methodes: {
      'bocage-trad': { b: 'bocage', fam: 'trad', produit: 'bois', terroir: 1, brut: 2, charges: .1, bras: 3, az: 0, ph: 0, te: 0, am: 0, sol: 1, aux: 3, eau: 0, pay: 6, cle: [.5, 0, .5], travail: [0, 0, 0, 1], betail: 0, preuve: 'S/C/S' },
      'bocage-int': { b: 'bocage', fam: 'int', produit: 'bois', brut: 5, charges: 1.5, bras: 1, az: 0, ph: 0, te: 1, am: 0, sol: -3, aux: -6, eau: -1, pay: -4, filtre: [0, 0, .5], cle: [.5, 0, .5], travail: [0, 0, 0, 1], betail: 0, preuve: 'E/A/S' },
      'bocage-agro': { b: 'bocage', fam: 'agro', produit: 'bois', savoir: 'haies', brut: 3.5, charges: .5, bras: 2, az: 0, ph: 0, te: 0, am: 0, sol: 2, aux: 2, eau: 1, pay: 3, cle: [.5, 0, .5], travail: [0, 0, 0, 1], betail: 0, preuve: 'S/C/A' },
      'foret-trad': { b: 'foret', fam: 'trad', produit: 'bois', brut: 2.5, charges: .1, bras: 3, az: 0, ph: 0, te: .3, am: 0, sol: -1, aux: 1, eau: 0, pay: 3, cle: [.7, 0, .3], travail: [0, 0, 0, 1], betail: 0, preuve: 'A/A/A' },
      'foret-int': { b: 'foret', fam: 'int', produit: 'bois', brut: 6, charges: 1, bras: 1, az: .8, ph: .1, te: 2, am: 0, sol: -8, aux: -5, eau: -2, pay: -6, cle: [.7, 0, .3], travail: [0, 0, 0, 1], betail: 0, preuve: 'A/A/S' },
      'foret-agro': { b: 'foret', fam: 'agro', produit: 'bois', terroir: 1, savoir: 'futaie', brut: 3.5, charges: .3, bras: 2, az: 0, ph: 0, te: .2, am: 0, sol: 2, aux: 4, eau: 1, pay: 4, cle: [.7, 0, .3], travail: [0, 0, 0, 1], betail: 0, preuve: 'S/A/S' },
      'ripisylve-trad': { b: 'ripisylve', fam: 'trad', produit: 'bois', terroir: 1, brut: 2, charges: .1, bras: 3, az: 0, ph: 0, te: 0, am: 0, sol: 1, aux: 2, eau: 0, pay: 5, cle: [0, 0, 1], travail: [0, 0, 0, 1], betail: 0, preuve: 'A/A/A' },
      'ripisylve-int': { b: 'ripisylve', fam: 'int', produit: 'bois', brut: 7, charges: .8, bras: 1, az: .3, ph: 0, te: .3, am: 0, sol: -2, aux: -5, eau: -3, pay: -4, filtre: [.3, 0, 0], cle: [0, 0, 1], travail: [0, 0, 0, 1], betail: 0, preuve: 'S/A/E' },
      'ripisylve-agro': { b: 'ripisylve', fam: 'agro', produit: 'bois', savoir: 'rives', brut: 2.5, charges: .2, bras: 2, az: 0, ph: 0, te: 0, am: 0, sol: 2, aux: 3, eau: 2, pay: 3, cle: [0, 0, 1], travail: [0, 0, 0, 1], betail: 0, preuve: 'A/A/S' },
      // tourbière : extraire (la tourbe est la récolte), drainer pour cultiver (elle s'affaisse), ou cultiver sur nappe haute (elle reste)
      'tourbiere-trad': { b: 'tourbiere', fam: 'trad', produit: 'tourbe', nature: 0, tourbe: 4, extrait: 1, brut: 8, charges: .5, bras: 2, az: 3, ph: .5, te: .5, am: 0, sol: -10, aux: -6, eau: -15, pay: -6, cle: [0, 0, 1], travail: [.5, 1, 0, 0], betail: 0, preuve: 'S/C/E' },
      'tourbiere-int': { b: 'tourbiere', fam: 'int', produit: 'grain', nature: .3, tourbe: 1, brut: 6, charges: 1.5, bras: 1.5, az: 4, ph: .8, te: .5, am: .3, sol: -8, aux: -5, eau: -12, pay: -4, cle: [0, 0, 1], travail: [1, 1, 1, 0], betail: 0, preuve: 'A/S/S' },
      'tourbiere-agro': { b: 'tourbiere', fam: 'agro', produit: 'roseau', savoir: 'nappehaute', brut: 3, charges: 1, bras: 2, az: 0, ph: 0, te: 0, am: 0, sol: 0, aux: 1, eau: 0, pay: 1, cle: [0, 0, 1], travail: [0, 0, .5, 1], betail: 0, preuve: 'E/S/A' },
      // marais : le pré-salé (le sel n'a pas de méthode intensive documentée)
      'marais-trad': { b: 'marais', fam: 'trad', produit: 'agneau', terroir: 1, brut: 1, charges: .1, bras: 2, az: .3, ph: 0, te: 0, am: .2, sol: -1, aux: 0, eau: 0, pay: 5, cle: [.4, 0, .6], travail: [1, 1, 1, 0], betail: .4, preuve: 'S/A/E' },
      'marais-int': { b: 'marais', fam: 'int', produit: 'grain', nature: .3, brut: 9, charges: 2.5, bras: 1, az: 3.5, ph: .8, te: 1, am: .5, sol: -6, aux: -8, eau: 0, pay: -6, filtre: [1, 1, 1], digue: 1, cle: [.4, 0, .6], travail: [1, 1, 1, 0], betail: 0, preuve: 'A/A/E' },
      'marais-agro': { b: 'marais', fam: 'agro', produit: 'agneau', savoir: 'herbus', brut: 1.6, charges: .2, bras: 2, az: .3, ph: 0, te: 0, am: .2, sol: 1, aux: 2, eau: 0, pay: 3, cle: [.4, 0, .6], travail: [1, 1, 1, 0], betail: .5, preuve: 'A/A/A' },
      // estive : l'avantage de la charge forte vient du nombre de bêtes par arpent, pas de leur croissance ; la garde permanente est la plus favorable à la Vie auxiliaire
      'montagne-trad': { b: 'montagne', fam: 'trad', produit: 'lait', terroir: 1, brut: 2.5, charges: .3, bras: 4, az: .4, ph: .1, te: .6, am: .3, sol: 0, aux: 3, eau: 0, pay: 7, cle: [.6, .4, 0], travail: [0, 1, 0, 0], betail: .6, preuve: 'S/A/S' },
      'montagne-int': { b: 'montagne', fam: 'int', produit: 'lait', brut: 4, charges: .5, bras: 1, az: 1.5, ph: .3, te: 2, am: .8, sol: -6, aux: -4, eau: -1, pay: -3, cle: [.6, .4, 0], travail: [0, 1, 0, 0], betail: 1, preuve: 'A/E/S' },
      'montagne-agro': { b: 'montagne', fam: 'agro', produit: 'lait', savoir: 'estive', brut: 3, charges: .3, bras: 3, az: .5, ph: .1, te: .5, am: .3, sol: 1, aux: 2, eau: 0, pay: 5, cle: [.6, .4, 0], travail: [0, 1, 0, 0], betail: .6, preuve: 'A/A/S' }
    },
    savoirs: { haies: { cout: 60, niveau: 3, methode: 'bocage-agro' }, futaie: { cout: 80, niveau: 3, methode: 'foret-agro' }, rives: { cout: 80, niveau: 3, methode: 'ripisylve-agro' },
      nappehaute: { cout: 120, niveau: 4, methode: 'tourbiere-agro' }, estive: { cout: 120, niveau: 4, methode: 'montagne-agro' }, herbus: { cout: 160, niveau: 5, methode: 'marais-agro' } },
    // Aménagements, deux au plus par milieu ; un bras pendant la saison du chantier. Chacun ne change qu'une chose ou deux.
    amenagements: {
      talus: { vivres: 26, niveau: 3, terres: ['bocage'], retient: .2, aux: 3, bras: 1, preuve: 'S' },          // terre retenue par le bocage : + 20 points, tout de suite (haie sur talus) ; Vie auxiliaire + 3
      couloirs: { vivres: 12, niveau: 3, terres: ['foret'], sol: .4, bras: 1, preuve: 'S' },                    // usure du Sol vivant par les coupes : − 40 %
      boismort: { vivres: 6, niveau: 3, terres: ['foret'], aux: 4, place: .1, bras: 1, preuve: 'S' },           // Vie auxiliaire + 4 ; un dixième des surfaces de coupe en moins
      seuil: { vivres: 30, niveau: 3, terres: ['ripisylve'], eau: 10, relache: .25, bras: 1, preuve: 'E' },     // Eau + 10 ; pendant un an, ce que la vase retenait repart vers l'aval
      fosses: { vivres: 18, niveau: 4, terres: ['tourbiere'], vite: 4, bras: 1, preuve: 'E' },                  // l'Eau remonte quatre fois plus vite ; impossible tant qu'une méthode draine, défait si l'on draine
      recul: { vivres: 36, niveau: 5, terres: ['marais'], bras: 1, preuve: 'A' },                               // rend au marais un cran endigué (dg) ; à refaire pour chaque cran
      chiens: { vivres: 10, niveau: 4, terres: ['montagne'], travail: .5, bras: 1, preuve: 'S' },               // troupeau protégé ; un demi-bras de plus par cran, chaque été
      reboisement: { vivres: 30, niveau: 4, terres: ['montagne'], terre: .7, annees: 10, crans: 1, bras: 1, preuve: 'E' } // terre émise : − 70 % au bout de dix années ; un cran de moins pour l'estive
    },
    // Situations : réponses permises, la première étant celle de départ. hausse, baisse : points par saison, quand elles diffèrent de celles de « situations »
    reponses: Object.assign({}, DOMAINE.reponses, { phosphore: ['complete', 'progressive'], tassement: ['rien', 'couloirs', 'methode'], loup: ['rien', 'chiens', 'berger'], estive: ['rien', 'troupeau'] }),
    suites: { tassement: { sol: 35, baisse: 2 }, loup: { pertes: .15 }, estive: { aux: .08 }, phosphore: { monte: 16, hausse: { complete: 6, progressive: 3 }, baisse: 5, emis: 1, tourbe: .5 } },
    infiltre: { bocage: .35, foret: .35, ripisylve: 0, tourbiere: 0, marais: 0, montagne: .2 },
    tourbe: { depart: 100, eau: .15 }, // tourbe ancienne : elle ne remonte jamais ; chaque unité perdue retire 0,15 point d'Eau pour de bon
    digue: 20                          // Eau perdue par cran endigué, cultivé ou non
  };
  // Pose les règles d'une version dans DOMAINE. Le jeu n'en change jamais en route : l'appel est fait une fois au chargement, avec l'interrupteur ; les outils et les tests
  // s'en servent pour essayer l'autre. Dans ces tables-ci, la version 2 complète la version 1 ; ailleurs, elle la remplace.
  const DOM_V1 = {}, DOM_FUSION = ['crans', 'methodes', 'savoirs', 'amenagements', 'infiltre'];
  for (const k in DOMAINE_2) DOM_V1[k] = DOMAINE[k];
  function domVersion(v) {
    for (const k in DOMAINE_2) { const x = v >= 2 ? DOM_FUSION.indexOf(k) >= 0 ? Object.assign({}, DOM_V1[k], DOMAINE_2[k]) : DOMAINE_2[k] : DOM_V1[k]; if (x === undefined) delete DOMAINE[k]; else DOMAINE[k] = x; }
    return (DOMAINE.version = v >= 2 ? 2 : 1);
  }
  domVersion(DOMAINE.version);
  const DOM_K = ['az', 'ph', 'te'], DOM_J = ['sol', 'aux', 'eau'], DOM_B = Object.keys(CARTE.arpents), DOM_O = carteOrdre();
  const DOM_SAISON = SEASON_T / DOMAINE.pas, DOM_AN = AGR.an / DOMAINE.pas; // pas par saison (60) et par année (240)
  const domCl = (x, a, b) => x > a ? (x < b ? x : b) : a;           // NaN rend a
  const domAr = x => Math.round(x * 1e6) / 1e6;                     // au millionième : la sauvegarde reste courte, et ce qui est relu est ce qui était en mémoire
  const domInterp = (T, x) => { if (!(x > T[0][0])) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
  // tables préparées une fois : aval par saison, voisins, retombées de l'air, coefficients d'approche d'un pas
  const DOM_AVAL = {}, DOM_VOIS = {}, DOM_AIR = {}, DOM_CO = {};
  for (const b of DOM_B) {
    DOM_AVAL[b] = SEASONS.map(s => carteAval(b, s.id).filter(x => x.vers !== CARTE.cote)); DOM_VOIS[b] = carteVoisins(b).map(x => x.milieu); DOM_AIR[b] = carteAir(b); DOM_CO[b] = {};
    for (const k in DOMAINE.temps) DOM_CO[b][k] = ((DOMAINE.tempsPropres[b] || {})[k] || DOMAINE.temps[k]).map(t => 1 - Math.exp(-1 / (t * DOM_SAISON)));
  }
  const DOM_VIT = 1 - Math.exp(-1 / (DOMAINE.vitalite * DOM_SAISON));
  // Les quatre états nommés, partout les mêmes : 0 bon, 1 moyen, 2 médiocre, 3 mauvais.
  const domRang = x => x >= DOMAINE.etats[0] ? 0 : x >= DOMAINE.etats[1] ? 1 : x >= DOMAINE.etats[2] ? 2 : 3;
  const domSocle = (mem, b, mode) => {
    const S = DOMAINE.socle, x = mem && mem[b], M = x && Number.isFinite(x.m) ? domCl(x.m, 0, 100) : AGR.prov, s = Math.max(S.min, S.base + S.pente * M);
    return DOMAINE.ajust[b].map(a => domCl(mode === 'paisible' ? Math.max(S.paisible, s + a) : s + a, 0, 100));
  };
  const domAnNeuf = () => { const a = { n: 0, so: 0, re: 0, cu: 0, va: 0, co: 0, pr: 0, pe: 0 }; for (const k of DOMAINE.produits) a[k] = 0; a.cl = 0; a.jr = 0; return a; };
  // État du domaine, rangé dans G.agr.dom. niv, viv (Vivres au grenier), vit (vitalité, 0 à 1), couv (couverture de la dernière année close),
  // plein (années de besoins couverts d'affilée), ch (temps du domaine où finit le dernier chantier), cue (saison de la dernière cueillette, + 1), dort (0 actif, 1 s'endort
  // à la fin de l'année, 2 dort, 3 se réveille à la saison suivante), tr (mare trouble), sav (savoirs agraires), si (situations ouvertes { p, ap }),
  // an (cumuls de l'année en cours), bil (derniers bilans), terres (met, cr : crans, dep : début de la méthode ; ja : jachère, friche seule ; ban : bande enherbée ;
  // cur : fin de la saison du dernier curage, cp : curage prévu, mare seule ; version 2, milieux nouveaux : am : aménagements { nom: temps du domaine où il a été
  // posé }, tb : tourbe ancienne qui reste, de 100 à 0, tourbière seule ; dg : crans endigués, marais seul ; vu : un troupeau est déjà monté, montagne seule), mil (par milieu : trois jauges, paysage, trois charges, vase).
  function domNeuf(mem, mode, h) {
    const D = { niv: 1, jet: 0, act: 0, viv: DOMAINE.depart, vit: 0, couv: 1, plein: 0, ch: 0, cue: 0, dort: 0, tr: 0, sav: [], si: {}, an: domAnNeuf(), bil: [], terres: {}, mil: {} }; if (DOMAINE.version > 1) D.ac = 0; // ac : secondes jouées depuis la dernière année comptée (niveaux 4 à 6)
    for (const b of DOMAINE.terres) D.terres[b] = Object.assign({ met: '', cr: 0, dep: domAr(h || 0) }, b === DOMAINE.jachere.b ? { ja: 0 } : {}, b === 'mare' ? { cur: 0, cp: 0 } : DOMAINE.ouvre[b] ? { am: {} } : { ban: 0 }, DOMAINE.tourbe && b === 'tourbiere' ? { tb: DOMAINE.tourbe.depart } : {}, DOMAINE.ouvre[b] && b === 'marais' ? { dg: 0 } : {}, DOMAINE.ouvre[b] && b === 'montagne' ? { vu: 0 } : {});
    for (const b of DOM_B) {
      const s = domSocle(mem, b, mode), m = { sol: domAr(s[0]), aux: domAr(s[1]), eau: domAr(s[2]), pay: 0, az: 0, ph: 0, te: 0, vase: 0 };
      m.pay = domAr(DOMAINE.paysage.base + DOMAINE.paysage.etat * domEtatMilieu(m, b)); D.mil[b] = m;
    }
    return D;
  }
  // Pire charge d'un milieu. L'azote n'est montré que dans les milieux de DOMAINE.azote (la mare seule en version 1) : ailleurs, il est calculé et transporté, mais n'entre pas dans l'état
  // (aucune cause cachée au joueur).
  const domPire = (m, b) => DOMAINE.azote.indexOf(b) >= 0 ? Math.max(m.az, m.ph, m.te) : Math.max(m.ph, m.te);
  // État d'un milieu, de 0 à 100 : moitié la plus basse de ses quatre notes, moitié leur moyenne.
  const domEtatMilieu = (m, b) => { const q = 100 - domPire(m, b); return .5 * Math.min(m.sol, m.aux, m.eau, q) + .125 * (m.sol + m.aux + m.eau + q); };
  const domActif = D => D.dort < 2; // une mise en sommeil demandée (1) ne prend effet qu'à la fin de l'année : on ne gagne rien à la demander puis à l'annuler
  const domTerre = (D, b, C) => domActif(D) && (!C || !C.ouverts || C.ouverts.indexOf(b) >= 0) && !(DOMAINE.ouvre[b] > D.niv) ? D.terres[b] : null; // null : la terre est au repos
  // Extraction de tourbe à l'arrêt : plus de tourbe, ou joueur absent (rien d'irréversible ne se passe sans lui).
  const domArret = (t, m, C) => !!m.extrait && (!(t.tb > 0) || !!(C && C.absent));
  // Aménagement de la version 2 : temps écoulé depuis sa pose (secondes du domaine), ou −1 s'il n'est pas là.
  const domAge = (D, b, quoi, h) => { const t = D.terres[b], x = t && t.am && t.am[quoi]; return x == null ? -1 : Math.max(0, h - x); };
  // Crans qu'une méthode peut occuper : le reboisement en prend un à l'estive, et seul le polder occupe les crans endigués.
  const domPlace = (t, b, met) => DOMAINE.crans[b] - (t.am && t.am.reboisement != null ? DOMAINE.amenagements.reboisement.crans : 0) - (t.dg && !(DOMAINE.methodes[met] || {}).digue ? t.dg : 0);
  // ---------- La grande accélération : l'arbre que le Kraken impose au hameau (30 déc. 2026) ----------
  // État : G.agr.acc (null sans Kraken), passé aux règles du domaine par C.acc. Absent ou sorti sans leçon : les règles du domaine sont celles d'avant.
  //   on : 0 attend l'accueil du hameau, 1 en cours, 2 terminée ; pal : palier de pollution (rang dans paliers) ; np : saisons vécues vers le palier suivant ;
  //   el : Élan disponible ; fa : compétences acquises ; av : { terre: { met, cr, ja } } d'avant, rendus un par un ; re : saison du dernier appel, + 1 ;
  //   fe : saisons de pêche fermée restantes.
  // Tant qu'une terre est tenue, elle est en intensif, sans jachère, à sa plus grande emprise, et tout ce qu'elle perd (azote, phosphore, terre, ammoniac) est multiplié.
  // La sortie se paie en Élan, qui vient du seul temps vécu par le hameau : un par saison, absence comprise, sommeil exclu. Aucune condition de Vivres, d'Humus,
  // de niveau ni de milieu ouvert : il n'y a pas d'impasse (tools/mythes.js --acceleration le vérifie). Valeurs de jeu, jamais des faits sur le monde.
  const ACC = {
    terres: ['friche', 'prairie', 'mare'], // les seules terres que le Kraken tient, dans les deux versions : chacune a sa compétence qui la rend
    paliers: [10, 30, 100], saisons: 4, elan: 1, appel: { vivres: 8, elan: 1 }, bras: .85, intensif: -.2, divise: 3, lecon: .85, ferme: 4, vase: .5, retour: 2, depot: .5,
    ordre: ['mesurer', 'doser', 'couvrir', 'friche', 'prairie', 'mare', 'restaurer', 'sortir'],
    c: {
      mesurer: { cout: 1, need: [] }, doser: { cout: 2, need: ['mesurer'] }, couvrir: { cout: 2, need: ['mesurer'] },
      friche: { cout: 2, need: ['mesurer'] }, prairie: { cout: 2, need: ['mesurer'] }, mare: { cout: 2, need: ['mesurer'] },
      restaurer: { cout: 3, need: ['mare'] }, sortir: { cout: 2, need: ['friche', 'prairie', 'mare'] }
    }
  };
  const accNeuf = () => ({ on: 0, pal: 0, np: 0, el: 0, fa: [], av: {}, re: 0, fe: 0 });
  const accA = (acc, id) => !!acc && acc.fa.indexOf(id) >= 0, accActif = acc => !!acc && acc.on === 1;
  const accTient = (acc, b) => accActif(acc) && ACC.terres.indexOf(b) >= 0 && !accA(acc, b);
  // Ce qui multiplie les pertes d'un territoire.
  const accK = (acc, b) => !acc ? 1 : acc.on === 2 ? ACC.lecon : accTient(acc, b) ? Math.max(1, ACC.paliers[acc.pal] / (accA(acc, 'doser') ? ACC.divise : 1) / (accA(acc, 'couvrir') ? ACC.divise : 1)) : 1;
  // Ce que l'excès dépose dans la vase de la mare, par saison. Les charges plafonnent à 100 : ×10 ou ×100, l'eau est perdue de la même façon. C'est la vase qui garde
  // la différence, donc la durée du retour : elle rend son phosphore bien après que les champs ont cessé d'en envoyer.
  const accDepot = (acc, T) => { if (!accActif(acc)) return 0; let q = 0; for (const b of ACC.terres) if (accTient(acc, b) && T.cre[b] > .05) q += accK(acc, b) - 1; return ACC.depot * q / ACC.terres.length; };
  const accBras = acc => accActif(acc) ? (accA(acc, 'mesurer') ? ACC.bras : 1) * (accA(acc, 'couvrir') ? ACC.bras : 1) : 1;
  // Remet les terres tenues en intensif (une seule écriture, sans effet si elles y sont déjà). « doser » laisse choisir l'emprise, une part au moins.
  function accImpose(D, acc, h) {
    if (!accActif(acc) || !domActif(D)) return;
    for (const b of ACC.terres) { if (!accTient(acc, b)) continue; const t = D.terres[b], met = b + '-int'; if (t.met !== met) { t.met = met; t.dep = domAr(h || 0); } t.cr = accA(acc, 'doser') ? Math.max(1, t.cr) : DOMAINE.crans[b]; if (t.ja != null) t.ja = 0; }
  }
  // Le Kraken est passé et le hameau est là : l'arbre commence, les choix du joueur sont mis de côté.
  function accDemarre(D, acc, h) {
    if (!acc || acc.on) return; for (const b of ACC.terres) { const t = D.terres[b]; acc.av[b] = { met: t.met, cr: t.cr, ja: t.ja || 0 }; }
    acc.on = 1; accImpose(D, acc, h);
  }
  // Une saison de plus : l'Élan vient ; le palier monte, sauf si le joueur est absent ou a acquis « mesurer ».
  function accSaison(D, acc, h, E, absent) {
    if (!accActif(acc) || !domActif(D)) return; acc.el += ACC.elan; if (acc.fe > 0) acc.fe--;
    if (absent || accA(acc, 'mesurer') || acc.pal >= ACC.paliers.length - 1 || ++acc.np < ACC.saisons) return;
    acc.np = 0; acc.pal++; E.push({ t: 'accelere', k: ACC.paliers[acc.pal], h });
  }
  function accAgir(A, C, a) {
    const D = A.dom, acc = C.acc, non = raison => ({ ok: false, raison }); if (!accActif(acc)) return non('action'); if (!domActif(D)) return non('sommeil');
    if (a.t === 'appel') { const n = Math.floor(A.h / SEASON_T) + 1; if (acc.re === n) return non('appel'); if (D.viv < ACC.appel.vivres) return non('vivres'); D.viv = domAr(D.viv - ACC.appel.vivres); acc.re = n; acc.el += ACC.appel.elan; return { ok: true }; }
    const S = Object.prototype.hasOwnProperty.call(ACC.c, a.id) ? ACC.c[a.id] : null; if (!S) return non('action'); if (accA(acc, a.id)) return non('fait'); if (!S.need.every(x => accA(acc, x))) return non('ordre'); if (acc.el < S.cout) return non('elan');
    acc.el -= S.cout; acc.fa.push(a.id);
    if (ACC.terres.indexOf(a.id) >= 0) accRend(D, acc, a.id, A.h);
    if (a.id === 'restaurer') { D.mil.mare.vase = domAr(D.mil.mare.vase * (1 - ACC.vase)); acc.fe = ACC.ferme; }
    if (a.id === 'sortir') { acc.on = 2; acc.fe = 0; }
    return { ok: true };
  }
  // La terre retrouve la méthode, l'emprise et la jachère d'avant ; la montée en régime repart de zéro.
  function accRend(D, acc, b, h) {
    const t = D.terres[b], v = acc.av[b] || { met: '', cr: 0, ja: 0 }, m = DOMAINE.methodes[v.met], ok = m && m.b === b && (!m.savoir || D.sav.indexOf(m.savoir) >= 0);
    t.met = ok ? v.met : ''; t.cr = ok ? Math.min(v.cr, DOMAINE.crans[b]) : 0; t.dep = domAr(h); if (t.ja != null) t.ja = Math.min(v.ja, DOMAINE.crans[b] - t.cr); delete acc.av[b];
  }
  // Combien de fois un milieu reçoit ce qu'il supporte, en moyenne sur l'année (1 : tout juste). Contrairement à la charge, ce nombre n'a pas de plafond.
  function accRecoit(A, C, b) {
    const D = A.dom, T = domTravail(D, C, A.h), q = [0, 0, 0]; for (let r = 0; r < 4; r++) { const X = domFlux(D, C, T, r, false); for (let i = 0; i < 3; i++) q[i] += domFluxTotal(X, b, i) / 4; }
    const k = DOMAINE.tolereMode[C.mode] || 1, L = q.map((x, i) => x / (DOMAINE.tolere[b][i] * k)); return b === 'mare' ? Math.max(...L) : Math.max(L[1], L[2]);
  }
  // Relit un état de sauvegarde : chaque champ est contrôlé. Tout ce qui est illisible rend un état sain, dont on peut toujours sortir.
  function accRepare(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null; const n = accNeuf(), en = (v, max) => typeof v === 'number' && v >= 0 && v < Infinity ? Math.min(max, Math.floor(v)) : 0;
    n.on = en(x.on, 2); n.pal = en(x.pal, ACC.paliers.length - 1); n.np = en(x.np, ACC.saisons - 1); n.el = en(x.el, 999); n.re = en(x.re, AGR.hMax); n.fe = en(x.fe, ACC.ferme);
    if (Array.isArray(x.fa)) for (const id of x.fa) if (ACC.ordre.indexOf(id) >= 0 && n.fa.indexOf(id) < 0 && ACC.c[id].need.every(y => n.fa.indexOf(y) >= 0)) n.fa.push(id);
    if (n.fa.indexOf('sortir') >= 0) n.on = 2; else if (n.on === 2) n.on = 1;
    if (x.av && typeof x.av === 'object') for (const b of ACC.terres) { const v = x.av[b]; if (!v || typeof v !== 'object') continue; const m = DOMAINE.methodes[v.met]; if (v.met === '' || (m && m.b === b)) n.av[b] = { met: v.met, cr: en(v.cr, DOMAINE.crans[b]), ja: en(v.ja, DOMAINE.crans[b]) }; }
    return n;
  }
  // Travail : bras disponibles, demandés par saison, et crans réellement travaillés (un cran sans bras ne produit rien, n'émet rien, n'entretient rien).
  function domTravail(D, C, h) {
    const H = DOMAINE.hameau[D.niv], dem = [0, 0, 0, 0], cre = {}, ja = {}, fo = D.fo ? foncierEffets(D, h) : null; // fo : ouvrages et actions (null tant que le foncier est fermé)
    const I = C && C.idees, bras = Math.max(0, (fo ? H.bras + fo.bras : H.bras) * (I && I.bras || 1) * accBras(C && C.acc) * (DOMAINE.brasMin + (1 - DOMAINE.brasMin) * domCl(D.couv, 0, 1)) - (h < D.ch ? 1 : 0));
    for (const b of DOMAINE.terres) {
      const t = domTerre(D, b, C); if (!t) continue;
      let m = DOMAINE.methodes[t.met]; if (m && domArret(t, m, C)) m = null;
      for (let s = 0; s < 4; s++) dem[s] += (m ? (t.am && t.am.chiens != null ? m.bras + DOMAINE.amenagements.chiens.travail : m.bras) * t.cr * m.travail[s] : 0) + DOMAINE.jachere.bras * (t.ja || 0) * DOMAINE.jachere.travail[s];
    }
    if (fo) for (let s = 0; s < 4; s++) dem[s] += fo.bras4[s];
    const part = dem.map(x => x > bras ? bras / x : 1), moy = T => { let a = 0, n = 0; for (let s = 0; s < 4; s++) { a += part[s] * T[s]; n += T[s]; } return n ? a / n : 1; };
    for (const b of DOMAINE.terres) { const t = domTerre(D, b, C), m = t && DOMAINE.methodes[t.met]; cre[b] = m && !domArret(t, m, C) ? t.cr * moy(m.travail) : 0; ja[b] = t && t.ja ? t.ja * moy(DOMAINE.jachere.travail) : 0; }
    const T = { bras, dem, part, cre, ja, h }; if (C && accActif(C.acc)) { if (C.acc.fe > 0) cre.mare = 0; if (accA(C.acc, 'doser')) T.intensif = ACC.intensif; }
    if (I) { // parts que les idées ajoutent au rendement : pour tous (idees), et pour les seules méthodes intensives (intensif)
      const nb = DOMAINE.terres.filter(b => cre[b] > .05).length; T.intensif = (T.intensif || 0) + (I.intensif || 0);
      T.idees = (I.rend || 0) + (I.plein ? (bras > 0 && Math.max(...dem) >= I.plein[0] * bras ? I.plein[1] : I.plein[2]) : 0) + (I.ensemble ? (nb >= I.ensemble[0] ? I.ensemble[1] : I.ensemble[2]) : 0);
    }
    if (fo) { T.fo = fo; T.parc = parcTravail(D, T); }
    return T;
  }
  // Rendement d'un territoire : une somme bornée de quelques lignes, celles que l'interface montre telles quelles.
  //   milieu, regime : parts ajoutées à 1 ; f : leur somme bornée ; brut et charges par arpent et par an ; net ; an : Vivres par an, terroir compris.
  function domRendement(D, b, h, T) {
    const t = D.terres[b], m = DOMAINE.methodes[t.met]; if (!m) return null;
    const F = DOMAINE.familles[m.fam], x = D.mil[b], cle = domCl(m.cle[0] * x.sol + m.cle[1] * x.aux + m.cle[2] * x.eau + DOMAINE.jachere.cle * (T.ja[b] || 0), 0, 100);
    const g = domCl(cle / DOMAINE.neutre, DOMAINE.cleBornes[0], DOMAINE.cleBornes[1]) - 1, milieu = (m.nature == null ? F.nature : m.nature) * g * (g < 0 ? F.pente : 1);
    const age = Math.max(0, h - t.dep) / AGR.an, regime = -(1 - F.regime[0]) * domCl(1 - age / F.regime[1], 0, 1), idees = (T.idees || 0) + (m.fam === 'int' ? T.intensif || 0 : 0), f = domCl(1 + milieu + regime + idees, DOMAINE.rendement[0], DOMAINE.rendement[1]);
    const charges = m.charges * (F.sub ? 1 + DOMAINE.usure * Math.max(0, (DOMAINE.neutre - x.sol) / DOMAINE.neutre) : 1), algues = b === 'mare' && D.si.algues && D.si.algues.p >= DOMAINE.situations.demi ? .5 : 1;
    const pertes = b === 'montagne' && D.si.loup && D.si.loup.p >= DOMAINE.situations.algues ? DOMAINE.suites.loup.pertes : 0, laisse = t.am && t.am.boismort != null ? DOMAINE.amenagements.boismort.place : 0;
    const arpents = CARTE.arpents[b] * DOMAINE.part * T.cre[b] * (1 - laisse), net = Math.max(0, m.brut * f - charges) * algues * (1 - pertes), terroir = m.terroir ? DOMAINE.terroir : 1, fo = T.fo;
    if (fo) { const p = Math.max(0, 1 + (fo.prod.tous || 0) + (fo.prod[m.produit] || 0) + (fo.terre[b] || 0)); return { met: t.met, produit: m.produit, cle, milieu, regime, idees, foncier: p - 1, f, algues, pertes, brut: m.brut * f, charges, net, arpents, terroir, an: net * arpents * terroir * p }; }
    return { met: t.met, produit: m.produit, cle, milieu, regime, idees, f, algues, pertes, brut: m.brut * f, charges, net, arpents, terroir, an: net * arpents * terroir };
  }
  // Rétention d'un milieu (azote, phosphore dissous, terre) : celle de la table, moins ce que la méthode en place ou la digue lui retire, plus la haie sur talus.
  function domRetient(D, b, T) {
    const R0 = DOMAINE.retient[b], plus = T.fo && T.fo.ret[b], R = plus ? R0.map((x, i) => Math.min(.98, x + plus[i])) : R0, t = D.terres[b], m = t && T.cre[b] ? DOMAINE.methodes[t.met] : null, F = t && t.dg ? [1, 1, 1] : m && m.filtre, n = t && t.dg ? t.dg : T.cre[b], a = b === 'bocage' && domAge(D, b, 'talus', T.h) >= 0; if (!F && !a) return R;
    return R.map((x, k) => (k === 2 && a ? x + DOMAINE.amenagements.talus.retient : x) * (F ? 1 - F[k] * n * DOMAINE.part : 1));
  }
  // Phosphore rendu à l'eau, par saison : seuil effacé sur la rivière (pendant un an, ce que la vase retenait repart) ; tourbière remise en eau (situation « phosphore »).
  function domRelache(D, b, x, h) {
    if (b === 'tourbiere') return D.si.phosphore ? DOMAINE.suites.phosphore.emis * D.si.phosphore.p / 100 : 0;
    const a = b === 'ripisylve' ? domAge(D, b, 'seuil', h) : -1; return a >= 0 && a < AGR.an ? DOMAINE.amenagements.seuil.relache * x.vase : 0;
  }
  // Écoulement d'une saison (rang), par saison : pour chaque milieu, entrant et émis, et ce qui arrive à la mare et plus bas. Rend { fin, own, rel, ret }.
  // trace : garde aussi l'origine de ce qui arrive, pour la liste des causes ({ milieu: [{ origine: quantité }…] }).
  function domFlux(D, C, T, rang, trace) {
    const fin = {}, own = {}, ret = {}, rel = {}, O = trace ? {} : null, OA = trace ? {} : null;
    for (const b of DOM_B) { fin[b] = [0, 0, 0]; own[b] = null; if (O) { O[b] = [{}, {}, {}]; OA[b] = {}; } }
    if (T.fo) { // parcelles : ce qui descend d'elles entre dans le domaine
      const P = T.parcFlux = parcFlux(D, C, T, rang); for (const b in P.dom) for (let i = 0; i < 3; i++) { fin[b][i] += P.dom[b][i]; if (O && P.dom[b][i]) O[b][i].parcelles = (O[b][i].parcelles || 0) + P.dom[b][i]; }
    }
    for (const b of DOMAINE.terres) {
      const m = DOMAINE.methodes[D.terres[b].met], J = DOMAINE.jachere, a = CARTE.arpents[b] * DOMAINE.part, x = m ? T.cre[b] * a : 0, y = T.ja[b] * a; if (!x && !y) continue;
      const A = DOMAINE.amenagements.bande, e = DOM_K.map((k, i) => ((m ? m[k] * x : 0) + J[k] * y) * DOMAINE.fuites[i][rang]);
      e[0] *= 1 - DOMAINE.infiltre[b]; if (D.terres[b].ban) { e[0] *= 1 - A.azote; e[2] *= 1 - A.terre; }
      if (b === 'montagne' && domAge(D, b, 'reboisement', T.h) >= 0) { const Q = DOMAINE.amenagements.reboisement; e[2] *= 1 - Q.terre * Math.min(1, domAge(D, b, 'reboisement', T.h) / (Q.annees * AGR.an)); }
      if (C && C.idees && C.idees.pertes) for (let i = 0; i < 3; i++) e[i] *= C.idees.pertes;
      if (T.fo && T.fo.emis[b]) for (let i = 0; i < 3; i++) e[i] *= T.fo.emis[b][i];
      const ak = accK(C && C.acc, b); if (ak !== 1) for (let i = 0; i < 3; i++) e[i] *= ak;
      own[b] = e;
      if (m && m.am) for (const v of DOM_AIR[b]) { const q = m.am * x / 4 * v.part * ak; fin[v.vers][0] += q; if (O) OA[v.vers][b] = (OA[v.vers][b] || 0) + q; } // l'ammoniac retombe chez les voisins
    }
    for (const b of DOM_O) {
      const x = D.mil[b], etat = .4 + .006 * (DOMAINE.eauBuf.indexOf(b) >= 0 ? x.eau : x.sol), P = DOMAINE.capacitePropre[b], out = [0, 0, 0], r = [0, 0, 0], F = fin[b], e = own[b], Q = domRetient(D, b, T);
      for (let k = 0; k < 3; k++) {
        const f = F[k] ? Q[k] * etat * DOMAINE.tampon[k][rang] / (1 + F[k] / (DOMAINE.capacite[k] * CARTE.arpents[b] * (P ? P[k] : 1))) : 0;
        r[k] = F[k] * (1 - DOMAINE.contourne) * domCl(f, 0, 1); out[k] = F[k] - r[k] + (e ? e[k] : 0);
      }
      const v = DOMAINE.vase.relargue * Math.max(0, x.vase - DOMAINE.vase.capacite * CARTE.arpents[b]) * (b === 'mare' && D.tr ? 2 : 1) + domRelache(D, b, x, T.h);
      out[1] += v; ret[b] = r; rel[b] = v;
      const L = DOM_AVAL[b][rang];
      for (let i = 0; i < L.length; i++) {
        const w = L[i], G = fin[w.vers]; for (let k = 0; k < 3; k++) G[k] += out[k] * w.part;
        if (O) for (let k = 0; k < 3; k++) {
          const g = F[k] ? (F[k] - r[k]) / F[k] : 0, o = O[w.vers][k], add = (n, q) => { if (q > 0) o[n] = (o[n] || 0) + q * w.part; };
          for (const n in O[b][k]) add(n, O[b][k][n] * g); if (!k) for (const n in OA[b]) add(n, OA[b][n] * g); if (e) add(b, e[k]); if (k === 1) add('vase:' + b, v);
        }
      }
    }
    return { fin, own, ret, rel, O, OA };
  }
  // Charge vers laquelle un milieu se dirige, d'après le flux d'une saison : flux égal à la tolérance, charge de 50.
  const domCible = (D, b, k, q, rang, mode) => { const t = DOMAINE.tolere[b][k] * (DOMAINE.tolereMode[mode] || 1) * (.5 + D.mil[b].eau / 100) * (rang === 1 ? DOMAINE.eteDilue : 1); return q > 0 ? 100 * q / (q + t) : 0; };
  const domFluxTotal = (X, b, k) => X.fin[b][k] + (X.own[b] ? X.own[b][k] : 0) + (k === 1 ? DOMAINE.accroche * X.fin[b][2] + X.rel[b] : 0);
  // Ce que la mare reçoit au réglage présent, dit en charge : le plus haut point du cycle des quatre saisons une fois la charge stabilisée (0 à 100).
  // arrive : sans la vase, donc ce que les territoires envoient ; total : avec ce que la vase relâche. Au-dessus de DOMAINE.situations.algues, la mare reçoit trop.
  function domRecoit(D, C, T) {
    const v = [], w = [], c = DOM_CO.mare.ph, n = DOM_SAISON, mu = 1 - Math.pow(1 - c[0], n), md = 1 - Math.pow(1 - c[1], n), pt = T.fo && T.fo.pts.mare && T.fo.pts.mare.ph || 0;
    for (let r = 0; r < 4; r++) { const X = domFlux(D, C, T, r, false), q = domFluxTotal(X, 'mare', 1); v.push(domCible(D, 'mare', 1, q - X.rel.mare, r, C.mode) + pt); w.push(domCible(D, 'mare', 1, q, r, C.mode) + pt); }
    const haut = L => { let y = Math.max(...L), m = y; for (let i = 0; i < 32; i++) { if (i % 4 === 0) m = 0; y += (L[i % 4] - y) * (L[i % 4] > y ? mu : md); m = Math.max(m, y); } return m; };
    return { arrive: haut(v), total: haut(w) };
  }
  // Où en sont les algues : null sans la situation ; 'charge' tant que les territoires envoient trop, 'guerison' quand la mare reçoit moins mais que l'eau n'est pas
  // encore claire. La situation se ferme dès que l'eau est claire (domPas).
  function domAlgues(A, C) { const D = A.dom; if (!D || !D.si.algues) return null; return domRecoit(D, C, domTravail(D, C, A.h)).arrive > DOMAINE.situations.algues ? 'charge' : 'guerison'; }
  // Cibles des quatre jauges d'un milieu, ligne par ligne (la somme des lignes, bornée, est la cible).
  function domCibles(A, C, b, T) {
    const D = A.dom, s = domSocle(A.mem, b, C.mode), t = domTerre(D, b, C), m = t && DOMAINE.methodes[t.met], cre = T.cre[b] || 0, ja = T.ja[b] || 0, J = DOMAINE.jachere;
    const sauv = x => { const q = domTerre(D, x, C); return 100 * (1 - (q ? (q.met ? q.cr : 0) + (q.ja || 0) : 0) * DOMAINE.part); }, V = DOM_VOIS[b];
    let w = 0; for (let i = 0; i < V.length; i++) w += D.terres[V[i]] ? sauv(V[i]) : 100;
    const vois = DOMAINE.sauvage[0] * (((D.terres[b] ? sauv(b) : 100) + w / V.length) / 2 - DOMAINE.sauvage[1]);
    const P = DOMAINE.paysage, x = D.mil[b], mos = cre + ja >= P.seuil && t.cr + (t.ja || 0) <= P.crans && !(m && cre && m.fam === 'int') ? P.mosaique : 0;
    const r = { sol: { socle: s[0], methode: m ? m.sol * cre : 0, jachere: J.sol * ja }, aux: { socle: s[1], methode: m ? m.aux * cre : 0, jachere: J.aux * ja, sauvage: vois }, eau: { socle: s[2], methode: m ? m.eau * cre : 0, jachere: J.eau * ja },
      pay: { socle: P.base, etat: P.etat * domEtatMilieu(x, b), methode: m ? m.pay * cre : 0, jachere: J.pay * ja, mosaique: mos, charge: -P.charge * Math.max(0, domPire(x, b) - 50) } };
    if (DOMAINE.version > 1 && D.terres[b]) {
      if (b === 'foret' && r.sol.methode < 0 && domAge(D, b, 'couloirs', T.h) >= 0) r.sol.methode *= 1 - DOMAINE.amenagements.couloirs.sol;
      if (b === 'ripisylve' && domAge(D, b, 'seuil', T.h) >= 0) r.eau.amenagement = DOMAINE.amenagements.seuil.eau;
      if (b === 'foret' && domAge(D, b, 'boismort', T.h) >= 0) r.aux.amenagement = DOMAINE.amenagements.boismort.aux;
      if (b === 'bocage' && domAge(D, b, 'talus', T.h) >= 0) r.aux.amenagement = DOMAINE.amenagements.talus.aux;
      if (D.terres[b].dg) r.eau.digue = -DOMAINE.digue * D.terres[b].dg;
      if (b === 'montagne' && D.si.estive) r.aux.situation = -DOMAINE.suites.estive.aux * D.si.estive.p;
      if (D.terres[b].tb != null) r.eau.tourbe = -DOMAINE.tourbe.eau * (DOMAINE.tourbe.depart - D.terres[b].tb);
    }
    if (T.fo && T.fo.pts[b]) for (const k in r) if (T.fo.pts[b][k]) r[k].foncier = T.fo.pts[b][k];
    for (const k in r) { let q = 0; for (const n in r[k]) q += r[k][n]; r[k].cible = domCl(q, 0, 100); }
    return r;
  }
  // Milieux qui comptent dans l'état du domaine : ceux que le hameau garde ouverts ou peut travailler, s'ils sont ouverts. Les autres milieux ont leur propre état (et son effet
  // sur leur sève), mais n'entrent pas dans la moyenne : ouvrir la montagne ne fait pas baisser le domaine.
  const domGardes = D => DOM_ORDRE_JEU.slice(0, DOMAINE.gardes[D.niv]);
  const DOM_ORDRE_JEU = Object.keys(TIER); // l'ordre d'ouverture des milieux dans le jeu, à la montagne et au marais près, sans effet jusqu'à six
  const domCompte = (D, C) => DOM_ORDRE_JEU.filter((b, i) => i < DOMAINE.gardes[D.niv] || (DOMAINE.version > 1 && DOMAINE.ouvre[b] <= D.niv)).filter(b => !C.ouverts || C.ouverts.indexOf(b) >= 0);
  // Ce que le hameau récolte et mange en ce moment. prod : Vivres par an, par produit ; couv : part des besoins servie (le grenier compte) ; variete.
  function domHameau(D, C, h, T) {
    const H = DOMAINE.hameau[D.niv], vivres = (T.fo ? H.vivres + T.fo.besoins : H.vivres) * (C && C.idees && C.idees.besoins || 1), L = {}, parc = T.fo ? [] : null; let tot = 0, ter = 0; // produits : produits différents, au-dessus d'un demi-Vivre par an
    if (domActif(D)) for (const b of DOMAINE.terres) { const r = domTerre(D, b, C) && domRendement(D, b, h, T); if (!r || !(r.an > 0)) continue; L[r.produit] = (L[r.produit] || 0) + r.an; tot += r.an; if (r.an > .5 && r.terroir > 1) ter++; }
    if (T.fo && domActif(D)) { tot += T.fo.viv; for (const id in D.fo.p) { const r = parcRendement(D, id, h, T), q = D.fo.p[id]; if (!r || !(r.an > 0)) continue; L[r.produit] = (L[r.produit] || 0) + r.an; tot += r.an; parc.push({ id, b: q.b, x: q.x, a: parcArpents(id, q.b, T.parc.cre[id]), an: r.an }); } }
    let nb = 0; for (const p in L) if (L[p] > .5) nb++;
    const installe = DOMAINE.terres.some(b => T.cre[b] > .05), couv = D.viv > 1e-6 ? 1 : domCl(tot / vivres, 0, 1);
    return { prod: L, total: tot, couv, variete: domCl(nb / H.variete, 0, 1), produits: nb, terroirs: ter, installe, besoins: vivres, grenier: T.fo ? T.fo.gr : 0, parc };
  }
  // Plafond des greniers, en Vivres.
  const domPlafond = (N, C) => Math.max(DOMAINE.grenier[1], DOMAINE.grenier[0] * N.besoins) * (1 + (N.grenier || 0)) * (C && C.idees && C.idees.grenier || 1);
  // Réserve à apporter pour accueillir de nouveaux foyers.
  const domDot = (D, C) => DOMAINE.dot * DOMAINE.hameau[D.niv + 1].vivres * (C && C.idees && C.idees.dot || 1);
  // Les quatre piliers, à l'instant, et l'état du domaine : le plus petit des quatre.
  function domPiliers(D, C, N) {
    let w = 0, so = 0, re = 0, cu = 0, bas = 100, ou = null;
    for (const b of domCompte(D, C)) { const x = D.mil[b], a = CARTE.arpents[b], q = 100 - domPire(x, b); w += a; so += a * x.sol; re += a * (x.eau + x.aux + q) / 3; cu += a * x.pay; if (q < bas) { bas = q; ou = b; } }
    if (N.parc) for (const z of N.parc) { const x = z.x, a = z.a, q = 100 - domPire(x, z.b); w += a; so += a * x.sol; re += a * (x.eau + x.aux + q) / 3; cu += a * x.pay; if (q < bas) { bas = q; ou = z.id; } } // une parcelle compte pour la surface travaillée
    w = w || 1; const P = DOMAINE.paysage, r = { soutien: so / w, appro: 50 * (N.couv + N.variete), regulation: domCl(Math.min(re / w, bas + DOMAINE.maillon), 0, 100), culturel: domCl(cu / w + Math.min(P.terroirMax, P.terroir * N.terroirs), 0, 100) };
    r.moyenne = re / w; r.maillon = bas + DOMAINE.maillon < re / w ? ou : null; r.etat = Math.min(r.soutien, r.appro, r.regulation, r.culturel); return r;
  }
  // État lissé : moyenne des deux dernières années closes qui comptent (null tant qu'il n'y en a aucune).
  const domLisse = D => { const L = D.bil.filter(x => x.ok).slice(-2); return L.length ? L.reduce((q, x) => q + x.e, 0) / L.length : null; };
  // Fertilité du pays : multiplie l'Humus de chaque Renouveau. Jamais sous 1.
  function domFertilite(A) {
    const D = A && A.accueil ? A.dom : null, lisse = D ? domLisse(D) : null;
    if (!D || D.dort > 1) return { total: 1, niveau: 0, etat: 0, vitalite: 0, lisse };
    // frein : au-delà du niveau 3, la taille du village compte à peine (10 %), l'état des milieux encore beaucoup (70 %) ; le gain se multiplie d'un Renouveau à l'autre (Humus à 60 h : ×6 sans frein)
    const F = DOMAINE.fertilite, base = Math.min(D.niv, F.frein[0]), plus = D.niv - base, niveau = F.niveau * (base + plus * F.frein[1] - 1), etat = lisse == null ? 0 : (base + plus * F.frein[2]) / DOMAINE.niveauxPrevus * domInterp(F.etat, lisse), v = domCl(D.vit, 0, 1);
    if (D.fo) { const savoir = foncierEffets(D, A.h).hu; return { total: (1 + (niveau + etat) * v) * (1 + savoir), niveau, etat, vitalite: v, lisse, savoir }; }
    return { total: 1 + (niveau + etat) * v, niveau, etat, vitalite: v, lisse };
  }
  // Facteur de sève d'un milieu : au-dessus de 1, il demande un hameau nourri ; sous 1 (état « mauvais »), 20 % au plus, et jamais en Paisible.
  const domFacteur = (etat, vit, mode) => { const f = domInterp(DOMAINE.seve, domCl(etat, 0, 100)); return f > 1 ? 1 + (f - 1) * domCl(vit, 0, 1) : mode === 'paisible' ? 1 : f; };
  // Troisième argument de production(), ou null quand rien ne s'applique (hameau non accueilli, domaine endormi) : le calcul est alors celui d'avant, au bit près.
  function domFacteurs(A, C) {
    const D = A && A.accueil ? A.dom : null; if (!D || D.dort > 1) return null;
    const seve = {}; for (const b of C.ouverts || DOM_B) if (D.mil[b]) seve[b] = domFacteur(domEtatMilieu(D.mil[b], b), D.vit, C.mode);
    if (D.fo) { const T = domTravail(D, C, A.h), P = parcBonus(D, T), emerveillement = {}; for (const b in seve) { seve[b] *= (1 + P.seve) * (1 + (T.fo.seve[b] || 0)); emerveillement[b] = 1 + Math.min(FONCIER.bornes.emerv, T.fo.em + P.emerv); } return { seve, emerveillement }; }
    return { seve };
  }
  // Pendant l'absence, rien ne descend d'un état : une valeur s'arrête un point au-dessus du seuil (ou là où elle est, si elle est déjà plus près).
  const domPlancher = x => { for (const s of DOMAINE.etats) if (x >= s) return Math.min(x, s + 1); return 0; };
  const domVite = () => 1 - Math.exp(-1 / (DOMAINE.tempsPropres.tourbiere.eau[1] / DOMAINE.amenagements.fosses.vite * DOM_SAISON)); // fossés bouchés
  // Un pas de DOMAINE.pas secondes. h : temps du domaine à la fin du pas ; k : son numéro ; E : liste des événements ; G : garde-fous de l'absence, ou null.
  function domPas(A, C, k, E, G) {
    const D = A.dom, h = k * DOMAINE.pas, rang = Math.floor((k - 1) / DOM_SAISON) % 4, dt = 1 / DOM_SAISON, mode = C.mode, T = domTravail(D, C, h - DOMAINE.pas), X = domFlux(D, C, T, rang, false), anc = G ? {} : null;
    // absence : retour aux valeurs d'avant le pas pour tout ce qui a baissé dans un milieu
    const rend = b => { const x = D.mil[b], a = anc[b]; for (const n of DOM_J.concat('pay')) x[n] = Math.max(x[n], a[n]); for (const n of DOM_K) x[n] = Math.min(x[n], a[n]); };
    if (G) for (const b of DOM_B) anc[b] = Object.assign({}, D.mil[b]);
    // charges et vases
    for (const b of DOM_B) {
      const x = D.mil[b], co = DOM_CO[b], c = domCibles(A, C, b, T);
      for (let i = 0; i < 3; i++) {
        const n = DOM_K[i], v0 = domCible(D, b, i, domFluxTotal(X, b, i), rang, mode), v = T.fo && T.fo.pts[b] && T.fo.pts[b][n] ? domCl(v0 + T.fo.pts[b][n], 0, 100) : v0; let y = x[n] + (v - x[n]) * (b === 'mare' && v < x[n] && accA(C.acc, 'restaurer') ? 1 - Math.pow(1 - co[n][1], ACC.retour) : co[n][v > x[n] ? 0 : 1]);
        if (mode === 'paisible' && y > 75) y = Math.min(x[n], y); if (G && y > x[n] && y > G[b][n]) y = Math.max(x[n], G[b][n]); x[n] = domAr(domCl(y, 0, 100));
      }
      x.vase = domAr(domCl(x.vase + dt * (X.ret[b][1] + DOMAINE.accroche * X.ret[b][2] - X.rel[b] - DOMAINE.vase.perte * x.vase + (b === 'mare' && C.acc ? accDepot(C.acc, T) : 0)), 0, 1e4));
      for (const n of DOM_J) { const v = c[n].cible; let y = x[n] + (v - x[n]) * (n === 'eau' && b === 'tourbiere' && v > x[n] && domAge(D, b, 'fosses', h) >= 0 ? domVite() : co[n][v < x[n] ? 0 : 1]); if (G && y < x[n] && y < G[b][n]) y = Math.min(x[n], G[b][n]); x[n] = domAr(domCl(y, 0, 100)); }
      { const v = c.pay.cible; let y = x.pay + (v - x.pay) * co.pay[v < x.pay ? 0 : 1]; if (G && y < x.pay && y < G[b].pay) y = Math.min(x.pay, G[b].pay); x.pay = domAr(domCl(y, 0, 100)); }
      if (G && domEtatMilieu(x, b) < G[b].etat) rend(b);
    }
    if (G) { const P = domPiliers(D, C, domHameau(D, C, h - DOMAINE.pas, T)); if (P.soutien < G.piliers.soutien || P.regulation < G.piliers.regulation || P.culturel < G.piliers.culturel) domCompte(D, C).forEach(rend); }
    if (T.parcFlux) parcPas(A, C, T, rang, dt, G);
    const ph = D.mil.mare.ph;
    if (!D.tr && ph > DOMAINE.trouble[0] && mode !== 'paisible' && !G) { D.tr = 1; E.push({ t: 'mare', trouble: true, h }); }
    else if (D.tr && (ph < DOMAINE.trouble[1] || mode === 'paisible')) { D.tr = 0; E.push({ t: 'mare', trouble: false, h }); }
    if (domActif(D)) {
      // greniers : la récolte entre, les besoins sortent, ce qui dépasse le plafond est perdu
      const N = domHameau(D, C, h - DOMAINE.pas, T), a = D.an, du = N.besoins / DOM_AN, lot = N.total / DOM_AN, av = D.viv + lot, fond = G ? G.viv : 0, serv = Math.min(du, Math.max(0, av - fond)), cap = domPlafond(N, C), couv = serv / du; // absence : le grenier garde de quoi finir la saison
      let v = av - serv; const perte = Math.max(0, v - cap); v -= perte;
      const M = !G && D.terres.tourbiere, q = M && M.met && DOMAINE.methodes[M.met].tourbe * T.cre.tourbiere; // la tourbe part, elle ne revient pas ; rien ne part pendant l'absence
      if (q > 0) { const r = M.tb; M.tb = domAr(Math.max(0, r - q / DOM_AN)); for (const s of [50, 25, 0]) if (r > s && M.tb <= s) E.push({ t: 'tourbe', reste: s, h }); }
      D.viv = domAr(v); a.pr = domAr(a.pr + lot); a.pe = domAr(a.pe + perte);
      for (const p in N.prod) { const n = p.slice(0, 2); a[n] = domAr(a[n] + N.prod[p] / DOM_AN); }
      const but = N.installe ? couv : 0; if (!(G && but < D.vit)) D.vit = domAr(domCl(D.vit + (but - D.vit) * (C.idees && C.idees.vitalite ? 1 - Math.pow(1 - DOM_VIT, C.idees.vitalite) : DOM_VIT), 0, 1));
      N.couv = couv; const P = domPiliers(D, C, N);
      a.n++; a.so = domAr(a.so + P.soutien); a.re = domAr(a.re + P.regulation); a.cu = domAr(a.cu + P.culturel); a.va = domAr(a.va + N.variete); a.co = domAr(a.co + couv); a.jr |= domJetonFaute(D, C); if (!G) { D.act = Math.min(1e5, D.act + DOMAINE.pas); if (D.ac != null) D.ac = Math.min(1e5, D.ac + DOMAINE.pas); }
      // situations : elles s'ouvrent sur un seuil, avancent tant que la cause dure, et ne bougent pas pendant l'absence
      const S = DOMAINE.situations;
      if (!G) {
        if (!D.si.algues && ph > S.algues) { D.si.algues = { p: S.depart, ap: 'rien' }; E.push({ t: 'situation', id: 'algues', palier: 0, ouvre: true, h }); }
        if (DOMAINE.version > 1) domOuvre(A, C, T, h, E);
        for (const id in D.si) {
          if (id !== 'algues' && id !== 'greniers') { domSuite(D, C, T, id, dt, mode, h, E); continue; }
          if (id === 'algues' && !D.tr && ph < S.claire) continue; // eau claire : fermée plus bas
          const s = D.si[id], q = Math.floor(s.p / 25), cause = id === 'algues' ? domRecoit(D, C, T).arrive > S.algues : couv < .9; // algues : la gravité redescend dès que la mare reçoit moins
          s.p = domAr(domCl(s.p + dt * (cause ? (id === 'algues' && ph > 75 ? S.grave : S.hausse) : -S.baisse), id === 'algues' ? 1 : 0, mode === 'paisible' ? S.paisible : 100));
          if (s.p <= 0) { delete D.si[id]; E.push({ t: 'situation', id, ferme: true, h }); } else if (Math.floor(s.p / 25) !== q && s.p < 100) E.push({ t: 'situation', id, palier: Math.floor(s.p / 25), monte: Math.floor(s.p / 25) > q, h });
        }
      }
      // eau claire : la situation se ferme aussitôt, même pendant l'absence
      if (D.si.algues && !D.tr && ph < S.claire) { delete D.si.algues; E.push({ t: 'situation', id: 'algues', ferme: true, h }); }
    }
    // changements de saison (k tombe sur la grille des saisons)
    if (k % DOM_SAISON === 0) {
      if (D.fo) foncierSaison(D, h, E);
      accSaison(D, C.acc, h, E, !!G);
      const suite = Math.floor(k / DOM_SAISON) % 4, M = D.terres.mare, Q = DOMAINE.amenagements.curage;
      if (suite === Q.saison && domActif(D)) {
        if (!M.cp && D.si.algues && D.si.algues.ap === 'curer' && D.niv >= Q.niveau && D.viv >= Q.vivres) { D.viv = domAr(D.viv - Q.vivres); M.cp = 1; }
        if (M.cp) domCure(D, h, E);
      }
      if (D.dort === 3) { D.dort = 0; D.vit = 0; D.plein = 0; D.an = domAnNeuf(); E.push({ t: 'reveil', h }); }
      if (k % DOM_AN === 0) {
        if (D.dort === 1) { D.dort = 2; D.vit = 0; D.plein = 0; D.an = domAnNeuf(); E.push({ t: 'sommeil', h }); }
        else if (D.dort === 0) domCloture(A, k / DOM_AN, h, E, G);
      }
      accImpose(D, C.acc, h); // une terre tenue le reste, au réveil du domaine aussi
    }
  }
  // Situations de la version 2. Elles ne s'ouvrent que sur ce que le joueur a fait (jamais sur un territoire laissé tranquille), n'avancent pas pendant l'absence,
  // et chacune n'a qu'un effet : tassement, aucun de plus que l'usure du sol déjà comptée ; loup, une part de la récolte d'estive ; estive, la Vie auxiliaire
  // de la montagne ; phosphore, du phosphore rendu à l'eau. « phosphore » s'ouvre dans domAgir(), quand on cesse de drainer.
  const domExpose = (D, T) => T.cre.montagne > .05 && D.terres.montagne.met !== 'montagne-trad' && D.terres.montagne.am.chiens == null; // le troupeau gardé l'est déjà par son berger
  const domRoule = (D, T) => T.cre.foret > .05 && D.terres.foret.met === 'foret-int' && D.terres.foret.am.couloirs == null;
  function domOuvre(A, C, T, h, E) {
    const D = A.dom, ouvre = id => { if (D.si[id]) return; D.si[id] = { p: DOMAINE.situations.depart, ap: 'rien' }; E.push({ t: 'situation', id, palier: 0, ouvre: true, h }); };
    if (domRoule(D, T) && D.mil.foret.sol < DOMAINE.suites.tassement.sol) ouvre('tassement'); if (domExpose(D, T)) ouvre('loup');
    if (D.terres.montagne.vu && domTerre(D, 'montagne', C) && !D.terres.montagne.cr) ouvre('estive');
  }
  function domSuite(D, C, T, id, dt, mode, h, E) {
    const s = D.si[id], q = Math.floor(s.p / 25), S = DOMAINE.situations, U = DOMAINE.suites[id]; let v;
    if (id === 'phosphore') { const monte = h - s.h < U.monte * SEASON_T; v = monte ? U.hausse[s.ap] : -U.baisse; if (monte && s.ap === 'progressive') D.terres.tourbiere.tb = domAr(Math.max(0, D.terres.tourbiere.tb - U.tourbe / DOM_AN)); }
    else v = (id === 'tassement' ? domRoule(D, T) : id === 'loup' ? domExpose(D, T) : !D.terres.montagne.cr) ? S.hausse : -(U.baisse || S.baisse);
    s.p = domAr(domCl(s.p + dt * v, 0, mode === 'paisible' ? S.paisible : 100));
    if (s.p <= 0) { delete D.si[id]; E.push({ t: 'situation', id, ferme: true, h }); } else if (Math.floor(s.p / 25) !== q && s.p < 100) E.push({ t: 'situation', id, palier: Math.floor(s.p / 25), monte: Math.floor(s.p / 25) > q, h });
  }
  // Curage par tiers : un tiers de la vase s'en va ; le chantier prend un bras pendant une saison.
  function domCure(D, h, E) { const M = D.terres.mare, Q = DOMAINE.amenagements.curage; M.cp = 0; M.cur = h + SEASON_T; D.ch = Math.max(D.ch, h + SEASON_T); D.mil.mare.vase = domAr(D.mil.mare.vase * (1 - Q.vase)); if (E) E.push({ t: 'curage', h }); }
  // Jeton (30 déc. 2026) : un par année entière passée au niveau 3, en mode Exigeant, besoins couverts, sans qu'aucun milieu ouvert soit tombé à l'état « mauvais ».
  // Ce qui l'empêche, en bits, retenu dans an.jr pour toute l'année : 1 niveau, 2 mode, 4 milieu en mauvais état, 8 année commencée avant cette règle.
  const domCritiques = (D, C) => { const L = (C.ouverts || DOM_B).filter(b => D.mil[b] && domRang(domEtatMilieu(D.mil[b], b)) === 3); return D.fo ? L.concat(parcCritiques(D)) : L; };
  const domJetonFaute = (D, C) => (D.niv < DOMAINE.jeton.niveau ? 1 : 0) | (C.mode !== DOMAINE.jeton.mode ? 2 : 0) | (domCritiques(D, C).length ? 4 : 0);
  // Fin d'une année agricole : bilan, compteur d'années couvertes, situation « Greniers vides ».
  function domCloture(A, an, h, E, G) {
    const D = A.dom, a = D.an, n = a.n; if (!n) return;
    const ok = n >= DOMAINE.anMin * DOM_AN ? 1 : 0, r = x => domAr(x), m = (x, p) => Math.max(x, G && G.piliers ? G.piliers[p] : 0);
    const co = a.co / n, so = m(a.so / n, 'soutien'), ap = m(50 * (co + a.va / n), 'appro'), re = m(a.re / n, 'regulation'), cu = m(a.cu / n, 'culturel'), e = Math.min(so, ap, re, cu);
    const b = { an, ok, niv: D.niv, e: r(e), so: r(so), ap: r(ap), re: r(re), cu: r(cu), co: r(co), pr: r(a.pr), pe: r(a.pe) }; for (const k of DOMAINE.produits) b[k] = r(a[k]);
    D.bil = D.bil.concat([b]).slice(-DOMAINE.bilans); D.couv = r(G ? Math.max(co, D.couv) : co);
    const R = DOMAINE.croissance[D.niv], vecu = !(R && R.actif) || D.ac >= R.actif, plein = co >= DOMAINE.plein && !a.cl; if (plein && !vecu) b.ina = 1; // version 2, à partir du niveau 3
    if (ok) { D.plein = plein ? Math.min(99, D.plein + (vecu ? 1 : 0)) : D.fo && D.niv >= FONCIER.niveau ? Math.max(0, D.plein - 1) : 0; if (D.ac != null && plein && vecu) D.ac = 0; } // foncier ouvert, à partir du niveau 3 : une année manquée en retire une seule. Les besoins seuls : la variété compte déjà dans l'approvisionnement, et l'écran ne promettait rien d'autre
    if (ok && co >= DOMAINE.plein && !a.cl && !a.jr && D.act >= DOMAINE.jeton.actif) { D.jet++; D.act = 0; b.je = 1; }
    if (D.fo) { const doux = !b.je && ok && co >= DOMAINE.plein && !a.cl && !(a.jr & ~2) && D.act >= DOMAINE.jeton.actif; if (doux) D.act = 0; const v = foncierAnnee(D, !!b.je, doux, h); if (v) b.jd = r(v); const be = foncierEffets(D, h).besoins; if (be > 0) b.be = r(be); } // be : besoins ajoutés par les ouvrages, pour dire si l'on a puisé dans le grenier
    D.an = domAnNeuf(); E.push({ t: 'annee', bilan: b, h }); if (b.je) E.push({ t: 'jeton', total: D.jet, an, h });
    if (!G && ok && co < DOMAINE.situations.greniers && D.viv < .5 && !D.si.greniers) { D.si.greniers = { p: DOMAINE.situations.depart, ap: 'rien' }; E.push({ t: 'situation', id: 'greniers', palier: 0, ouvre: true, h }); }
  }
  // Fait vivre le domaine de h0 à h1 (temps du domaine), pas à pas sur la grille. Modifie A.dom. Rend la liste des événements, dans l'ordre.
  // Le nombre de pas est borné : une absence en demande 480, un tic en ×20 un seul ; au-delà de la borne (jamais atteinte en jeu), le temps est abandonné.
  function domAvance(A, C, h0, h1) {
    const E = [], D = A && A.dom; if (!D || !A.accueil) return E; if (!D.fo && foncierOuvert()) D.fo = foncierNeuf();
    const k0 = Math.floor(agrBorne(h0) / DOMAINE.pas + 1e-9), k1 = Math.min(Math.floor(agrBorne(h1) / DOMAINE.pas + 1e-9), k0 + AGR.sousPasMax * 30); let G = null;
    if (C.absent && k1 > k0) {
      G = {}; for (const b of DOM_B) { const x = D.mil[b]; G[b] = { sol: domPlancher(x.sol), aux: domPlancher(x.aux), eau: domPlancher(x.eau), pay: domPlancher(x.pay), etat: domPlancher(domEtatMilieu(x, b)) }; for (const n of DOM_K) G[b][n] = 100 - domPlancher(100 - x[n]); }
      G.viv = Math.min(D.viv, DOMAINE.hameau[D.niv].vivres / 4);
      const T = domTravail(D, C, h0), P = domPiliers(D, C, domHameau(D, C, h0, T)); G.piliers = {}; for (const p of ['soutien', 'appro', 'regulation', 'culturel']) G.piliers[p] = domPlancher(P[p]);
    }
    for (let k = k0 + 1; k <= k1; k++) domPas(A, C, k, E, G);
    return E;
  }
  // Conditions pour accueillir de nouveaux foyers : [{ id, ok, a (ce que l'on a), faut }], ou null au dernier niveau de cette version.
  function domCroissance(A, C) {
    const D = A.dom, R0 = DOMAINE.croissance[D.niv], R = D.fo && R0 && D.niv >= FONCIER.niveau ? Object.assign({}, R0, { annees: FONCIER.annees[D.niv - FONCIER.niveau] }) : R0, V = DOMAINE.hameau[D.niv + 1]; if (!R || !V || D.niv >= DOMAINE.niveaux) return null;
    const T = domTravail(D, C, A.h), n = DOMAINE.terres.filter(b => T.cre[b] > .05).length, dot = domDot(D, C), ouv = DOMAINE.terres.filter(b => (!C.ouverts || C.ouverts.indexOf(b) >= 0) && !(DOMAINE.ouvre[b] > D.niv)).length;
    return [Object.assign({ id: 'annees', a: D.plein, faut: R.annees }, R.actif ? { actif: R.actif, joue: D.ac } : {}), { id: 'terres', a: n, faut: Math.min(R.terres, ouv) }, { id: 'reserve', a: D.viv, faut: dot }].concat(R.etat ? [{ id: 'etat', a: domLisse(D) || 0, faut: R.etat }] : []).map(x => Object.assign(x, { ok: x.a >= x.faut - 1e-9 }));
  }
  // Agir : la seule écriture des règles d'une décision, pour le jeu, l'aperçu et les simulateurs. Modifie A.dom si l'action est permise.
  // a : { t, … } (voir les cas). Rend { ok } ou { ok: false, raison } ; humus et recoltes : ce que l'appelant doit encaisser (C.humus et C.recoltes : ce dont il dispose).
  function domAgir(A, C, a) {
    const D = A && A.accueil ? A.dom : null, non = raison => ({ ok: false, raison }); if (!D || !a) return non('hameau');
    const t = D.terres[a.b], ent = (x, max) => Number.isFinite(x) ? Math.round(domCl(x, 0, max)) : null;
    const ouvert = b => !C.ouverts || C.ouverts.indexOf(b) >= 0;
    switch (a.t) {
      case 'regler': { // a : b, et au choix met, cr, ja
        if (!t) return non('territoire'); if (!ouvert(a.b)) return non('ferme'); if (DOMAINE.ouvre[a.b] > D.niv) return Object.assign(non('niveau'), { faut: DOMAINE.ouvre[a.b] });
        let met = a.met == null ? t.met : a.met; const m = DOMAINE.methodes[met]; if (met !== '' && (!m || m.b !== a.b)) return non('methode');
        if (m && m.savoir && D.sav.indexOf(m.savoir) < 0) return non('savoir');
        const max = domPlace(t, a.b, met), cr = met === '' ? 0 : a.cr == null ? t.cr : ent(a.cr, max), ja = t.ja == null ? 0 : a.ja == null ? t.ja : ent(a.ja, max);
        if (accTient(C.acc, a.b) && !(accA(C.acc, 'doser') && met === a.b + '-int' && cr > 0 && !ja)) return non('verrou');
        if (cr == null || ja == null) return non('emprise'); if (cr + ja > max) return non('place');
        const draine = x => !!(DOMAINE.methodes[x] || {}).tourbe, avant = t.cr > 0 && draine(t.met);
        if (met !== t.met || (!t.cr && cr)) t.dep = domAr(A.h); // la montée en régime part du premier cran travaillé
        t.met = met; t.cr = cr; if (t.ja != null) t.ja = ja;
        if (t.dg != null && m && m.digue) t.dg = Math.max(t.dg, cr); if (t.vu != null && cr) t.vu = 1;
        if (t.tb != null) { const x = cr > 0 && draine(met); if (x) { delete t.am.fosses; delete D.si.phosphore; } else if (avant && t.tb < DOMAINE.tourbe.depart - 1) D.si.phosphore = { p: DOMAINE.situations.depart, ap: DOMAINE.reponses.phosphore[0], h: domAr(A.h) }; }
        return { ok: true };
      }
      case 'batir': {
        const Q = DOMAINE.amenagements[a.quoi]; if (!Q || Q.terres.indexOf(a.b) < 0) return non('amenagement'); if (!domActif(D)) return non('sommeil'); if (!ouvert(a.b)) return non('ferme');
        if (D.niv < Q.niveau) return Object.assign(non('niveau'), { faut: Q.niveau });
        if (t.am) { // aménagements de la version 2 : la date de pose suffit à dire ce qu'ils font
          if (a.quoi === 'recul' ? !t.dg : t.am[a.quoi] != null) return non(a.quoi === 'recul' ? 'amenagement' : 'fait'); if (a.quoi === 'fosses' && t.cr && DOMAINE.methodes[t.met].tourbe) return non('methode');
          if (a.quoi === 'reboisement' && t.cr >= domPlace(t, a.b, t.met)) return non('place'); if (D.viv < Q.vivres) return non('vivres');
          D.viv = domAr(D.viv - Q.vivres); t.am[a.quoi] = domAr(A.h); if (a.quoi === 'recul') { t.dg--; if (t.met && DOMAINE.methodes[t.met].digue) t.cr = Math.min(t.cr, t.dg); } D.ch = domAr(Math.max(D.ch, A.h + SEASON_T)); return { ok: true };
        }
        if (a.quoi === 'bande' ? t.ban : t.cp || A.h < t.cur) return non('fait'); if (D.viv < Q.vivres) return non('vivres');
        D.viv = domAr(D.viv - Q.vivres);
        if (a.quoi === 'bande') { t.ban = 1; D.ch = domAr(Math.max(D.ch, A.h + SEASON_T)); } else if (agrHorloge(A.h).rang === Q.saison) domCure(D, domAr(A.h)); else t.cp = 1; // hors de l'automne, le curage attend l'automne
        return { ok: true };
      }
      case 'monter': {
        if (!domActif(D)) return non('sommeil'); const K = domCroissance(A, C); if (!K) return non('dernier'); const f = K.find(x => !x.ok); if (f) return non(f.id);
        if (D.fo && D.niv >= FONCIER.niveau) { if (D.fo.c) return non('chantier'); D.viv = domAr(D.viv - domDot(D, C)); D.dort = 0; D.fo.c = Math.ceil(A.h / SEASON_T - 1e-9) + FONCIER.chantier[D.niv - FONCIER.niveau]; return { ok: true, chantier: D.fo.c }; } // le niveau vient à la fin du chantier (foncierSaison)
        D.viv = domAr(D.viv - domDot(D, C)); D.niv++; D.plein = 0; if (D.ac != null) D.ac = 0; D.dort = 0; return { ok: true }; // accueillir du monde annule une mise en sommeil demandée
      }
      case 'descendre': if (D.niv < 2) return non('premier'); if (D.fo && D.fo.c) foncierAgir(A, C, { t: 'annuler' }); D.niv--; D.plein = 0; return { ok: true };
      case 'dormir': if (D.dort) return non('sommeil'); D.dort = 1; return { ok: true };
      case 'reveiller': if (!D.dort || D.dort === 3) return non('eveil'); D.dort = D.dort === 1 ? 0 : 3; return { ok: true };
      case 'savoir': {
        const S = DOMAINE.savoirs[a.id]; if (!S) return non('savoir'); if (D.sav.indexOf(a.id) >= 0) return non('fait'); if (D.niv < S.niveau) return Object.assign(non('niveau'), { faut: S.niveau });
        if (!(C.humus >= S.cout)) return non('humus'); D.sav.push(a.id); return { ok: true, humus: S.cout };
      }
      case 'repondre': {
        const s = D.si[a.id], L = DOMAINE.reponses[a.id]; if (!s) return non('situation'); if (L.indexOf(a.ap) < 0) return non('approche');
        if (a.ap === 'curer' && D.niv < DOMAINE.amenagements.curage.niveau) return non('niveau');
        if (a.ap === 'cueillette') { const n = Math.floor(A.h / SEASON_T) + 1; if (D.cue === n) return non('saison'); if (!(C.recoltes >= 0)) return non('recoltes'); D.cue = n; D.an.cl = 1; D.viv = domAr(D.viv + DOMAINE.cueillette.vivres); s.ap = a.ap; return { ok: true, recoltes: DOMAINE.cueillette.secondes }; }
        // version 2 : la réponse est un vrai geste (aménager, changer de méthode, remonter un troupeau) ; refusé, elle l'est aussi
        const g = { couloirs: { t: 'batir', b: 'foret', quoi: 'couloirs' }, methode: { t: 'regler', b: 'foret', met: 'foret-agro' }, chiens: { t: 'batir', b: 'montagne', quoi: 'chiens' }, berger: { t: 'regler', b: 'montagne', met: 'montagne-trad' },
          troupeau: { t: 'regler', b: 'montagne', met: D.sav.indexOf('estive') >= 0 ? 'montagne-agro' : 'montagne-trad', cr: 1 } }[a.ap];
        if (g) { const r = domAgir(A, C, g); if (!r.ok) return r; }
        s.ap = a.ap; return { ok: true };
      }
    }
    if (foncierOuvert() && FON_ACTIONS.indexOf(a.t) >= 0) return foncierAgir(A, C, a);
    return a.t === 'acc' || a.t === 'appel' ? accAgir(A, C, a) : non('action');
  }
  // Copie du contexte pour une prévision : l'accélération y vit sa propre vie.
  const domCtxCopie = C => Object.assign({}, C, { absent: false }, C.acc ? { acc: JSON.parse(JSON.stringify(C.acc)) } : {});
  // Copie de travail, pour prévoir sans rien changer.
  const domCopie = A => ({ accueil: A.accueil, h: A.h, mem: A.mem, dom: JSON.parse(JSON.stringify(A.dom)) });
  // Chaque grandeur montrée, dans le même sens (plus haut = mieux) : jauges, 100 − charge, état de chaque milieu, piliers.
  function domGrandeurs(A, C, h) {
    const D = A.dom, r = {}, T = domTravail(D, C, h == null ? A.h : h), P = domPiliers(D, C, domHameau(D, C, h == null ? A.h : h, T));
    for (const b of DOM_B) { const x = D.mil[b]; for (const n of DOM_J.concat('pay')) r[b + '.' + n] = x[n]; r[b + '.terre'] = 100 - Math.max(x.ph, x.te); if (DOMAINE.azote.indexOf(b) >= 0) r[b + '.azote'] = 100 - x.az; r[b + '.etat'] = domEtatMilieu(x, b); }
    for (const p of ['soutien', 'appro', 'regulation', 'culturel', 'etat']) r['domaine.' + p] = P[p]; return r;
  }
  // Prévision « si rien ne change » : pour chaque grandeur, sa valeur dans un an et le prochain changement d'état nommé (seconds du domaine), d'ici « ans » années.
  // Le calcul est celui du jeu, saisons comprises. Un changement ne compte que s'il dépasse le seuil d'un demi-point.
  function domPrevoir(A, C, ans) {
    const X = domCopie(A), K = domCtxCopie(C), g0 = domGrandeurs(A, C), R = {}, n = Math.round((ans || 3) * DOM_AN), k0 = Math.floor(A.h / DOMAINE.pas + 1e-9), E = [], D0si = A.dom.si;
    for (const c in g0) R[c] = { v: g0[c], an: null, vers: null, dans: null };
    for (let i = 1; i <= n; i++) {
      domPas(X, K, k0 + i, E, null); X.h = (k0 + i) * DOMAINE.pas; if (i % 4 && i !== DOM_AN) continue;
      const g = domGrandeurs(X, K); for (const c in g) { const r = R[c]; if (i === DOM_AN) r.an = g[c]; if (r.vers != null) continue; const a = domRang(r.v), b = domRang(g[c]); if (b !== a && domRang(b > a ? g[c] + .5 : g[c] - .5) !== a) { r.vers = b; r.dans = X.h - A.h; } }
    }
    for (const c in R) { const r = R[c]; r.sens = r.an == null || Math.abs(r.an - r.v) <= 3 ? 0 : r.an > r.v ? 1 : -1; }
    // quand la mare redevient claire (secondes, ou null) : hors de la liste des grandeurs, qui se parcourt
    const e = D0si.algues && E.find(x => x.t === 'situation' && x.id === 'algues' && x.ferme); return Object.defineProperty(R, 'eau', { value: e ? e.h - A.h : null });
  }
  // Aperçu avant validation : l'action essayée sur une copie, puis les deux avenirs (avec et sans) dans « ans » années.
  function domApercu(A, C, actions, ans) {
    const KA = domCtxCopie(C), KB = domCtxCopie(C), lire = (X, K) => { const T = domTravail(X.dom, K, X.h), N = domHameau(X.dom, K, X.h, T); return { vivres: N.total, produits: N.prod, bras: T.bras, demande: Math.max(...T.dem), parSaison: T.dem, cre: T.cre, grenier: X.dom.viv, besoins: N.besoins, variete: N.produits, grandeurs: domGrandeurs(X, K), fertilite: domFertilite(X).total, seve: (domFacteurs(X, K) || {}).seve || null }; };
    const avant = domCopie(A), apres = domCopie(A); for (const a of [].concat(actions)) { const r = domAgir(apres, KB, a); if (!r.ok) return r; }
    const r = { ok: true, avant: lire(avant, KA), apres: lire(apres, KB) }, d = Math.round((ans == null ? 1 : ans) * DOM_AN) * DOMAINE.pas;
    // eau : quand la mare redevient claire, en secondes (null : pas dans ce délai ; 0 : aucune algue)
    const claire = (X, K) => { const l = domAvance(X, K, A.h, A.h + d), e = l.find(x => x.t === 'situation' && x.id === 'algues' && x.ferme); return !A.dom.si.algues ? 0 : e ? e.h - A.h : null; };
    r.eau = { avant: claire(avant, KA), apres: claire(apres, KB) }; avant.h = apres.h = A.h + d; r.avantPlusTard = lire(avant, KA); r.apresPlusTard = lire(apres, KB); return r;
  }
  // D'où vient une charge (k : 'az', 'ph' ou 'te') : parts moyennes sur l'année, au réglage présent. [{ de (milieu ou 'vase'), voie: 'eau', 'air', 'place' ou 'vase', part }], de la plus forte à la plus faible.
  function domCausesCharge(A, C, b, k) {
    const D = A.dom, i = DOM_K.indexOf(k), T = domTravail(D, C, A.h), S = {}; let tot = 0; if (i < 0 || !D.mil[b]) return [];
    const add = (de, voie, q) => { if (!(q > 0)) return; const n = de + '/' + voie; S[n] = (S[n] || 0) + q; tot += q; };
    for (let s = 0; s < 4; s++) {
      const X = domFlux(D, C, T, s, true), deV = (n, q) => n.slice(0, 5) === 'vase:' ? add(n.slice(5), 'vase', q) : add(n, 'eau', q);
      for (const n in X.O[b][i]) deV(n, X.O[b][i][n]); if (i === 0) for (const n in X.OA[b]) add(n, 'air', X.OA[b][n]);
      if (i === 1) { for (const n in X.O[b][2]) deV(n, DOMAINE.accroche * X.O[b][2][n]); add(b, 'vase', X.rel[b]); } if (X.own[b]) add(b, 'place', X.own[b][i]);
    }
    return Object.keys(S).map(n => ({ de: n.split('/')[0], voie: n.split('/')[1], part: S[n] / tot })).sort((x, y) => y.part - x.part);
  }
  // Remet un domaine relu dans une sauvegarde dans la forme attendue : chaque champ est contrôlé et borné. d absent ou illisible : un domaine neuf.
  // suite : en version 2, la part mise à côté par domSepare() (voir plus bas).
  function domRepare(d, mem, mode, h, suite) {
    if (DOMAINE.version > 1 && suite) d = domReunit(d, suite);
    const n = domNeuf(mem, mode, h); if (!d || typeof d !== 'object' || Array.isArray(d)) return n;
    const ob = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, nb = (x, def, max) => typeof x === 'number' && x >= 0 && x < Infinity ? Math.min(x, max) : def, en = (x, def, max) => Math.floor(nb(x, def, max));
    n.niv = Math.max(1, en(d.niv, 1, DOMAINE.niveaux)); n.jet = en(d.jet, 0, 1e6); n.act = d.act == null ? DOMAINE.jeton.actif : nb(d.act, 0, 1e5); if (n.ac != null) n.ac = d.ac == null ? DOMAINE.jeton.actif : nb(d.ac, 0, 1e5); n.viv = nb(d.viv, n.viv, 1e4); n.vit = nb(d.vit, 0, 1); n.couv = nb(d.couv, 1, 1); n.plein = en(d.plein, 0, 99); n.ch = nb(d.ch, 0, AGR.hMax * 2); n.cue = en(d.cue, 0, AGR.hMax); n.dort = en(d.dort, 0, 3); n.tr = d.tr === 1 ? 1 : 0;
    n.sav = (Array.isArray(d.sav) ? d.sav : []).filter((x, i, a) => DOMAINE.savoirs[x] && a.indexOf(x) === i);
    for (const b of DOMAINE.terres) {
      const x = ob(ob(d.terres)[b]), t = n.terres[b], m = DOMAINE.methodes[x.met];
      if (t.am) for (const k in DOMAINE.amenagements) { const q = ob(x.am)[k]; if (DOMAINE.amenagements[k].terres.indexOf(b) >= 0 && typeof q === 'number' && q >= 0) t.am[k] = Math.min(q, h || 0); }
      if (t.tb != null) t.tb = nb(x.tb, t.tb, t.tb); if (t.dg != null) t.dg = en(x.dg, 0, DOMAINE.crans[b]); if (t.vu != null) t.vu = x.vu === 1 ? 1 : 0;
      const max = domPlace(t, b, x.met);
      if (m && m.b === b && (!m.savoir || n.sav.indexOf(m.savoir) >= 0)) { t.met = x.met; t.cr = en(x.cr, 0, max); }
      t.dep = Math.min(nb(x.dep, h || 0, AGR.hMax), h || 0); if (t.ja != null) t.ja = en(x.ja, 0, max - t.cr); if (t.ban != null) t.ban = x.ban === 1 ? 1 : 0; if (t.cp != null) { t.cur = nb(x.cur, 0, AGR.hMax * 2); t.cp = x.cp === 1 ? 1 : 0; }
      if (t.dg != null && m && m.digue) t.dg = Math.max(t.dg, t.cr);
    }
    for (const b of DOM_B) { const x = ob(ob(d.mil)[b]), m = n.mil[b]; for (const k in m) m[k] = nb(x[k], m[k], k === 'vase' ? 1e4 : 100); }
    const L = DOMAINE.reponses; for (const id in ob(d.si)) { const x = d.si[id]; if (L[id] && x && typeof x === 'object' && nb(x.p, 0, 100) > 0) n.si[id] = { p: nb(x.p, 0, 100), ap: L[id].indexOf(x.ap) >= 0 ? x.ap : L[id][0] }; if (n.si.phosphore && id === 'phosphore') n.si[id].h = Math.min(nb(x.h, h || 0, AGR.hMax), h || 0); }
    const a = ob(d.an); n.an.n = en(a.n, 0, DOM_AN); for (const k of ['so', 're', 'cu']) n.an[k] = nb(a[k], 0, 100 * n.an.n); for (const k of ['va', 'co']) n.an[k] = nb(a[k], 0, n.an.n); for (const k of ['pr', 'pe'].concat(DOMAINE.produits)) n.an[k] = nb(a[k], 0, 1e5); n.an.cl = a.cl === 1 ? 1 : 0; n.an.jr = typeof a.jr === 'number' ? en(a.jr, 0, 15) : n.an.n ? 8 : 0;
    n.bil = (Array.isArray(d.bil) ? d.bil : []).filter(x => x && typeof x === 'object' && Number.isFinite(x.e)).slice(-DOMAINE.bilans).map(x => { const r = { an: en(x.an, 1, AGR.hMax), ok: x.ok === 1 ? 1 : 0, niv: Math.max(1, en(x.niv, 1, DOMAINE.niveaux)) }; for (const k of ['e', 'so', 'ap', 're', 'cu']) r[k] = nb(x[k], 0, 100); r.co = nb(x.co, 0, 1); for (const k of ['pr', 'pe'].concat(DOMAINE.produits)) r[k] = nb(x[k], 0, 1e5); if (x.je === 1) r.je = 1; if (foncierOuvert() && nb(x.be, 0, 1e4) > 0) r.be = nb(x.be, 0, 1e4); if (DOMAINE.version > 1 && x.ina === 1) r.ina = 1; return r; });
    if (foncierOuvert() && d.fo) n.fo = foncierRepare(d.fo, { h: h || 0, mem }, { mode });
    return n;
  }
  // Sauvegarde dans les deux sens. domSepare(D) coupe un domaine de version 2 en { dom, suite } : dom est un domaine de version 1 complet et valide, que le code de la
  // version 1 lit et fait vivre ; suite est tout le reste, que ce code garde sans le comprendre (voir js/jeu/sauvegarde.js). domReunit() recolle les deux ; ce que la
  // version 1 a changé entre-temps l'emporte. Un domaine sans rien de la version 2 rend suite : null. Aucune des deux ne modifie ce qu'on lui donne.
  function domSepare(D) {
    const ob = x => !!x && typeof x === 'object' && !Array.isArray(x), V = DOM_V1; if (!ob(D) || !ob(D.terres)) return { dom: D, suite: null };
    if (D.fo) { const { fo, ...reste } = D, r = domSepare(reste); return Object.assign(r, { foncier: foncierSerre(fo) }); } // à ranger à part (champ « parc ») quand le foncier sera branché
    const nouv = DOMAINE_2.terres.filter(b => V.terres.indexOf(b) < 0), PS = DOMAINE_2.produits.filter(k => V.produits.indexOf(k) < 0).concat('ina'); if (!nouv.some(b => ob(D.terres[b]))) return { dom: D, suite: null };
    const cap = Math.max(DOMAINE.grenier[1], DOMAINE.grenier[0] * V.hameau[V.niveaux].vivres), niv = Math.min(V.niveaux, D.niv), viv = Math.min(D.viv, cap), sans = x => { const r = Object.assign({}, x); for (const k of PS) delete r[k]; return r; }, avec = x => { const r = {}; for (const k of PS) if (x && x[k]) r[k] = x[k]; return r; }, T1 = {}, T2 = {}, choix = (x, f) => Object.fromEntries(Object.entries(ob(x) ? x : {}).filter(e => f(e[0])));
    for (const b in D.terres) (V.terres.indexOf(b) >= 0 ? T1 : T2)[b] = D.terres[b];
    const bil = Array.isArray(D.bil) ? D.bil : [], sav = Array.isArray(D.sav) ? D.sav : [];
    const D1 = Object.assign({}, D); delete D1.ac;
    return { dom: Object.assign(D1, { niv, viv, sav: sav.filter(x => V.savoirs[x]), si: choix(D.si, x => V.reponses[x]), an: sans(D.an), bil: bil.map(x => Object.assign(sans(x), { niv: Math.min(V.niveaux, x.niv) })), terres: T1 }),
      suite: { niv: D.niv, ac: D.ac, viv: domAr(D.viv - viv), sav: sav.filter(x => !V.savoirs[x]), si: choix(D.si, x => !V.reponses[x]), an: Object.assign({ n: D.an && D.an.n }, avec(D.an)), bil: bil.map(x => Object.assign({ an: x.an, niv: x.niv }, avec(x))), terres: T2 } };
  }
  function domReunit(dom, suite) {
    const ob = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, L = x => Array.isArray(x) ? x : [], n = (x, d) => typeof x === 'number' && x >= 0 && x < Infinity ? x : d; if (!dom || typeof dom !== 'object' || Array.isArray(dom)) return dom;
    const S = ob(suite), a = ob(dom.an), sa = ob(S.an), r = Object.assign({}, dom, { terres: Object.assign({}, ob(S.terres), ob(dom.terres)), si: Object.assign({}, ob(dom.si), ob(S.si)), sav: L(dom.sav).concat(L(S.sav)), viv: domAr(n(dom.viv, 0) + n(S.viv, 0)) });
    if (dom.niv === DOM_V1.niveaux && S.niv > dom.niv) r.niv = S.niv; // redescendu sous le niveau 3 par la version 1 : on garde ce choix
    if (S.ac != null) r.ac = S.ac;
    r.an = a.n >= sa.n ? Object.assign({}, sa, a) : a; // une année close entre-temps emporte ses produits
    r.bil = L(dom.bil).map(x => { const y = L(S.bil).find(q => q && x && q.an === x.an); return y ? Object.assign({}, y, x, { niv: Math.max(n(y.niv, 1), n(x.niv, 1)) }) : x; }); return r;
  }
  // ---------- Le foncier : ouvrages, parcelles, actions, niveaux 4 à 6 (ouvert aux joueurs le 1er janvier 2027) ----------
  // L'interrupteur : FONCIER.ouvert, livré à 1. Il demande aussi DOMAINE.version 2. Fermé, D.fo n'existe pas et aucun calcul d'au-dessus ne change (tools/parite.js).
  // Tout l'état tient dans D.fo (D : le domaine). Textes et faits : js/data-ouvrages.js. Mesures et objectifs : node tools/parcelles.js --controle.
  // TOUS LES NOMBRES DE CE BLOC SONT DES VALEURS DE JEU, sauf surfaces, voisinages et écoulements des parcelles, mesurés sur la carte (node tools/parcelles-carte.js).
  const FONCIER = {
    ouvert: 1,
    niveau: 3,                                   // niveau du hameau à partir duquel on dépense des jetons
    // passages 3→4, 4→5, 5→6 : années tenues (chacune avec DOMAINE.jeton.actif secondes de jeu), saisons de chantier, jetons offerts aux niveaux 3 à 6
    annees: [3, 5, 8], chantier: [3, 4, 6], dons: [3, 3, 4, 5],
    part: .6,                                    // jeton à dépenser par année tenue hors du mode Exigeant ; seul Exigeant donne un jeton entier, et le classement (D.jet)
    jetonsMax: .25,                              // part ajoutée par les ouvrages, par année qui donne déjà un jeton
    places: [0, 0, 0, 6, 9, 12, 15],             // ouvrages permis selon le niveau
    parcelles: [0, 0, 0, 2, 5, 9, 14],           // parcelles permises selon le niveau
    // prix de la n-ième parcelle : jetons, minutes de la production de référence, plancher en sève
    prixJetons: [3, 3, 4, 5, 5, 6, 7, 8, 9, 11, 12, 14, 16, 18],
    prixMinutes: [30, 35, 40, 50, 55, 65, 75, 90, 105, 125, 145, 170, 195, 230], plancher: [2e6, 3],
    suite: .5, rend: .5,                         // exemplaire suivant d'un ouvrage : + 50 % du premier prix ; retrait : moitié des jetons rendue
    pose: 4,                                     // années pendant lesquelles les points d'un ouvrage s'ajoutent, puis s'effacent après son retrait
    parts: 2,                                    // parts cultivées au plus sur une parcelle, chacune de la taille d'une part du même milieu dans le domaine
    ouverture: [2, 5],                           // saisons de chantier d'une parcelle : milieu facile, milieu à chantier
    seve: .0075, sauvage: .5, emerv: .01,          // parcelle : part de sève en plus (travaillée), fraction gardée si elle est sauvage, Émerveillement en plus si elle est sauvage
    repete: [1, .85, .7, .55, .5],               // le même milieu choisi plusieurs fois : la part de sève et d'Émerveillement de chacun diminue
    marge: 75,                                   // état à partir duquel une parcelle donne tout son bonus de sève
    neutre: .5,                                  // part de ce qui la traverse que retient une terre jamais achetée
    prise: { ripisylve: .6, tourbiere: .3, marais: 1, mare: .1 }, priseAutre: .15, // part de la rivière qui passe dans le milieu de la parcelle
    retour: .15,                                 // part de ce qui rejoint l'étang et que la marée ramène au marais du domaine
    voisin: { riviere: 3, mosaique: 3, lisiere: 2 }, // points : Eau (deux ripisylves qui se suivent), Vie auxiliaire (trois milieux différents autour ; bois, haie ou rive qui se touchent)
    lancements: [0, 2, 2, 2, 3, 3, 3],           // actions par an, une seule par milieu
    plafond: { sol: 10, aux: 10, eau: 10, pay: 8, rend: .2 }, // gains dus aux actions, par milieu ; les pertes ne sont pas bornées
    bornes: { emerv: .3, humus: .08, prod: .25 }, // au plus, tous ouvrages réunis
    embacle: 24,                                 // saisons au bout desquelles le bois mort menace le pont
    // Écoulement mesuré : { vers: part }. riviere : la seconde rivière ; cote : l'étang. air : part du tour qui touche un milieu du domaine.
    terres: {
      D1: { ar: 40.3, an: 1, v: ['C1', 'D2', 'B2'], eau: { D2: .57, C1: .25, foret: .18 }, air: { foret: .03 }, b: { montagne: 0, prairie: 1, foret: 1 } },
      E2: { ar: 33.7, an: 2, v: ['D2', 'E3'], eau: { E3: .7, D2: .19, riviere: .11 }, air: {}, b: { montagne: 0, prairie: 1, foret: 1, tourbiere: 1 } },
      E4: { ar: 32.3, an: 2, v: ['D4', 'E3'], eau: { E3: .59, D4: .41 }, air: {}, b: { friche: 0, foret: 0, prairie: 1, bocage: 1, montagne: 1 } },
      C1: { ar: 26.7, an: 1, v: ['B1', 'D1', 'B2'], eau: { B1: 1 }, air: { foret: .18 }, b: { friche: 0, prairie: 0, bocage: 0, foret: 0, mare: 1 } },
      B1: { ar: 25.8, an: 1, v: ['C1', 'B2', 'A2'], eau: { cote: 1 }, air: { marais: .13, foret: .13 }, b: { marais: 0, prairie: 1 } },
      E3: { ar: 32, an: 2, v: ['D3', 'E2', 'E4'], eau: { D4: .67, D3: .33 }, air: {}, b: { friche: 0, prairie: 0, bocage: 0, foret: 0, mare: 1 } },
      D2: { ar: 26.3, an: 1, v: ['D1', 'D3', 'E2', 'B2'], eau: { D3: .81, riviere: .19 }, air: { prairie: .13, foret: .02 }, b: { friche: 0, prairie: 0, foret: 0, ripisylve: 1, mare: 1, bocage: 1, montagne: 1 } },
      D3: { ar: 24.5, an: 1, v: ['D2', 'D4', 'E3', 'B2'], eau: { riviere: .7, D4: .3 }, air: { friche: .08, prairie: .04 }, b: { friche: 0, prairie: 0, bocage: 0, foret: 0, ripisylve: 0, mare: 1 } },
      C5: { ar: 40.3, an: 2, v: ['D4', 'B5', 'D5', 'B4'], eau: { riviere: .65, D5: .24, B5: .11 }, air: {}, b: { friche: 0, prairie: 0, mare: 0, bocage: 0, foret: 0, ripisylve: 0 } },
      D5: { ar: 32.7, an: 2, v: ['D4', 'C5'], eau: { D4: 1 }, air: {}, b: { friche: 0, prairie: 0, mare: 0, bocage: 0, foret: 0 } },
      D4: { ar: 40.2, an: 1, v: ['D3', 'E4', 'C5', 'D5', 'B2', 'B4'], eau: { riviere: 1 }, air: { friche: .03 }, b: { friche: 0, prairie: 0, bocage: 0, foret: 0, ripisylve: 0, mare: 1 } },
      B5: { ar: 42, an: 2, v: ['A4', 'A5', 'C5', 'B4'], eau: { A5: .71, riviere: .29 }, air: {}, b: { friche: 0, prairie: 0, ripisylve: 0, bocage: 1, foret: 1, tourbiere: 1 } },
      A5: { ar: 27, an: 2, v: ['A4', 'B5', 'A2'], eau: { cote: .56, A4: .44 }, air: {}, b: { marais: 0, prairie: 1 } },
      A4: { ar: 17.1, an: 1, v: ['A5', 'B5', 'B4', 'A2'], eau: { cote: 1 }, air: {}, b: { marais: 0, prairie: 1 } }
    },
    riviere: ['E2', 'D2', 'D3', 'D4', 'C5', 'B5', 'A4'], cotieres: ['B1', 'A5', 'A4'], // de l'amont vers l'aval ; bord de l'étang
    // Ouvrages. n : niveau ; j : jetons ; m : minutes de production ; max ; bras : apportés, entretien compris (net) ; bes : Vivres par an, besoins et entretien ; viv : Vivres fixes ;
    //   prod : part par produit (tous : toutes les récoltes) ; terre : part par milieu ; seve : par milieu ; em, hu, gr : Émerveillement, Humus, grenier ; jet : jetons par an ;
    //   pts : { milieu: { sol, aux, eau, pay, az, ph, te } }, points par an pendant « pose » années (az, ph, te : charge, plus = moins bien) ; faut : ouvrage exigé ; terreFaut : parcelles, l'une d'elles
    ouvrages: {
      rucher: { n: 1, j: 1, m: 10, bras: -.25, bes: .5, viv: 3, pts: { prairie: { aux: -.5 } } },
      graines: { n: 2, j: 2, m: 15, bras: -.25, bes: .5, prod: { tous: .02 }, hu: .01, pts: { friche: { aux: .5 }, bocage: { aux: .25 } } },
      abreuvoir: { n: 2, j: 1, m: 10, bras: 0, bes: .5, seve: { ripisylve: .02 }, pts: { ripisylve: { eau: .75, te: -.5 }, prairie: { sol: -.25 } } },
      fruitiere: { n: 3, j: 5, m: 30, bras: .5, bes: 4.5, prod: { lait: .1 }, pts: { ripisylve: { ph: .25 } } },
      vivier: { n: 2, j: 3, m: 15, bras: -.5, bes: 1.5, viv: 4, prod: { poisson: .05 }, pts: { mare: { aux: -1.5, ph: .75 } } },
      crapauduc: { n: 2, j: 2, m: 15, bras: -.25, bes: 0, em: .02, seve: { mare: .02 }, pts: { mare: { aux: 1.25 }, bocage: { aux: .25 } } },
      murets: { n: 1, j: 1, m: 10, bras: -.25, bes: 0, seve: { bocage: .02 }, pts: { bocage: { aux: .75, te: -.25 }, montagne: { te: -.25 } } },
      verger: { n: 3, j: 4, m: 25, bras: -.5, bes: 2, viv: 5, em: .01, pts: { bocage: { aux: .5, pay: .75 } } },
      chaufferie: { n: 4, j: 5, m: 30, bras: .75, bes: 2, pts: { bocage: { aux: -.5, sol: -.25 } } },
      scierie: { n: 3, j: 5, m: 30, bras: 1.25, bes: 5, prod: { bois: .1 }, seve: { foret: .02 }, pts: { foret: { sol: -.75, aux: -.75, pay: -.5 } } },
      gites: { n: 1, j: 1, m: 5, max: 2, bras: 0, bes: 0, em: .01, pts: { foret: { aux: .5 } } },
      moulin: { n: 3, j: 6, m: 40, bras: 1, bes: 4, prod: { grain: .12 }, em: .02, pts: { ripisylve: { eau: -1.75, aux: -1, te: .5 } } },
      passe: { n: 3, j: 3, m: 20, bras: -.25, bes: 0, faut: 'moulin', em: .01, seve: { ripisylve: .02 }, pts: { ripisylve: { aux: .75, eau: .25 } } },
      pont: { n: 3, j: 4, m: 25, bras: 1, bes: 2, pts: { ripisylve: { aux: -.25, pay: .5 } } },
      vannerie: { n: 3, j: 3, m: 15, bras: -.5, bes: 1, prod: { tous: .02, bois: .04 }, pts: { ripisylve: { sol: .25, te: -.25, aux: -.25 } } },
      lavoir: { n: 1, j: 1, m: 10, bras: 0, bes: .5, em: .02, pts: { ripisylve: { ph: .25, pay: .25 } } },
      platelage: { n: 4, j: 3, m: 20, bras: -.25, bes: 1, em: .04, pts: { tourbiere: { sol: .5, aux: -.25 } } },
      station: { n: 5, j: 4, m: 25, bras: -.5, bes: .5, hu: .03, seve: { tourbiere: .02 }, pts: { tourbiere: { eau: .75 } } },
      ponton: { n: 2, j: 2, m: 10, bras: 0, bes: .5, em: .02, prod: { poisson: .04 }, pts: { marais: { aux: -.25 } } },
      port: { n: 4, j: 9, m: 60, bras: 1.5, bes: 8, prod: { poisson: .1 }, jet: .03, kraken: .0002, pts: { marais: { eau: -1.25, aux: -.75, az: .25 } } },
      saline: { n: 5, j: 6, m: 40, bras: -1, bes: 2.5, viv: 7, jet: .02, seve: { marais: .02 }, terreFaut: ['A5', 'B1'], pts: { marais: { aux: .5, sol: -.75, pay: .5 } } },
      observatoire: { n: 4, j: 3, m: 20, bras: -.25, bes: 1, em: .04, pts: { marais: { aux: .5 } } },
      refuge: { n: 4, j: 5, m: 35, bras: -.5, bes: 4, em: .04, terre: { montagne: .03 }, pts: { montagne: { aux: -.75, ph: .25 } } },
      chalet: { n: 5, j: 5, m: 35, bras: .5, bes: 3.5, viv: 3, prod: { lait: .06 }, pts: { montagne: { aux: .25, az: .5, te: .25 } } },
      maisons: { n: 2, j: 2, m: 20, max: 3, bras: 1, bes: 3, pts: { friche: { pay: -.25 } } },
      forge: { n: 3, j: 5, m: 30, bras: 1.5, bes: 4.5, pts: {} },
      remise: { n: 3, j: 6, m: 35, bras: 2, bes: 6, pts: { friche: { sol: -.75, aux: -.25 }, prairie: { sol: -.5 } } },
      eglise: { n: 4, j: 5, m: 45, bras: 0, bes: 2, em: .05, pts: { bocage: { aux: .25 } } },
      ecole: { n: 4, j: 6, m: 40, bras: 1.75, bes: 6.5, hu: .03, pts: {} },
      halle: { n: 4, j: 8, m: 45, bras: -.5, bes: 6, prod: { tous: .04 }, jet: .03, pts: { friche: { az: .25 }, prairie: { az: .25 } } },
      cooperative: { n: 6, j: 8, m: 50, bras: 2, bes: 7.5, prod: { grain: .05, lait: .05 }, gr: .15, pts: { friche: { aux: -.5, pay: -.25 } } },
      epicerie: { n: 3, j: 3, m: 20, bras: .5, bes: 2.5, prod: { tous: .01 }, em: .02, pts: {} },
      filtre: { n: 4, j: 5, m: 35, bras: -.25, bes: .5, seve: { ripisylve: .02, mare: .02 }, pts: { mare: { ph: -.5, az: -.15 }, ripisylve: { ph: -.75, az: -.25 } } },
      jardins: { n: 2, j: 2, m: 10, bras: -.5, bes: 0, viv: 3, em: .01, pts: { friche: { sol: .25 } } }
    },
    // Actions sur un milieu du domaine. b ; s : saison ; n : niveau ; bras (comptés dans la saison du travail) ; viv : coût en Vivres ; don : Vivres rendus une fois ; repos : années ;
    //   cult : 1, le milieu doit être cultivé ; sauf : méthodes exclues ; exclut : pas la même année ; cible : { jauge: [points, années] } ; app : points donnés tout de suite ; vase : part retirée ;
    //   rend : [milieu, part, années] ; emis : [milieu, [az, ph, te], saisons] ; ret : [milieu, rang, points, années, années de montée] ; faut : ouvrage exigé
    actions: {
      couvert: { b: 'friche', s: 2, n: 2, bras: 1, viv: 1, repos: 1, cult: 1, app: { sol: .9 }, emis: ['friche', [-.5, 0, -.35], 2], sauf: ['friche-agro'], exclut: 'chaumes' },
      chaumes: { b: 'friche', s: 3, n: 2, bras: 0, viv: 0, repos: 1, cult: 1, cible: { aux: [9, 1], pay: [3, 1] }, rend: ['friche', -.1, 1], emis: ['friche', [0, 0, .2], 1], exclut: 'couvert' },
      compost: { b: 'friche', s: 0, n: 2, bras: 2, viv: 4, repos: 2, cult: 1, app: { sol: 2 }, rend: ['friche', .18, 1], emis: ['friche', [.15, .4, 0], 4] },
      fauche_tard: { b: 'prairie', s: 1, n: 2, bras: .5, viv: 0, repos: 1, cult: 1, cible: { aux: [10, 1], pay: [6, 1] }, rend: ['prairie', -.07, 1], sauf: ['prairie-trad'], exclut: 'bande_refuge' },
      bande_refuge: { b: 'prairie', s: 1, n: 2, bras: 0, viv: 0, repos: 1, cult: 1, cible: { aux: [5, 1] }, rend: ['prairie', -.03, 1], exclut: 'fauche_tard' },
      sursemis: { b: 'prairie', s: 0, n: 2, bras: 2, viv: 8, repos: 4, cult: 1, moitie: ['prairie-int'], rend: ['prairie', .06, 3], cible: { aux: [1, 3], pay: [-3, 1] }, emis: ['prairie', [.15, 0, 0], 12] },
      roseliere: { b: 'mare', s: 2, n: 2, bras: 2, viv: 0, don: 4, repos: 3, app: { ph: -8 }, vase: .1, cible: { aux: [-3, 1], pay: [3, 2] } },
      rive_claire: { b: 'mare', s: 3, n: 2, bras: 3, viv: 0, don: 1, repos: 6, cible: { aux: [10, 5], pay: [-6, 1] } },
      assec: { b: 'mare', s: 2, n: 2, bras: 1, viv: 0, don: 10, repos: 5, faut: 'vivier', app: { ph: -4 }, cible: { aux: [-8, 1] } },
      sans_taille: { b: 'bocage', s: 3, n: 3, bras: 0, viv: 0, repos: 3, cult: 1, cible: { aux: [8, 3], pay: [2, 3] }, rend: ['bocage', -.3, 3] },
      regarnir: { b: 'bocage', s: 3, n: 3, bras: 2, viv: 8, repos: 10, etatMax: 75, ret: ['bocage', 2, .2, 10, 10], cible: { aux: [3, 8], eau: [2, 8] }, rend: ['bocage', -.15, 4] },
      nichoirs: { b: 'bocage', s: 3, n: 3, bras: 1, viv: 1, repos: 1, rend: ['friche', .04, 1], cible: { aux: [2, 1] }, sauf: ['bocage-trad'] },
      eclaircie: { b: 'foret', s: 3, n: 3, bras: 2, viv: 0, don: 9, repos: 5, app: { sol: -2 }, cible: { aux: [4, 3], pay: [-4, 1] } },
      branches: { b: 'foret', s: 3, n: 3, bras: 0, viv: 0, repos: 1, cult: 1, app: { sol: 1 }, emis: ['foret', [0, 0, -.4], 4], rend: ['foret', -.18, 1] },
      enclos: { b: 'foret', s: 0, n: 3, bras: 2, viv: 6, repos: 8, cult: 1, cible: { aux: [3, 8], pay: [-4, 4] } },
      embacle: { b: 'ripisylve', s: 2, n: 3, bras: 2, viv: 0, don: 1, repos: 6, faut: 'pont', cible: { aux: [-8, 2], eau: [-3, 2] }, exclut: 'boismort_eau' },
      boismort_eau: { b: 'ripisylve', s: 1, n: 3, bras: 2, viv: 4, repos: 4, cible: { aux: [9, 4], eau: [6, 4] }, rend: ['prairie', -.02, 4], exclut: 'embacle' },
      boutures: { b: 'ripisylve', s: 3, n: 3, bras: 2, viv: 3, repos: 6, ret: ['ripisylve', 2, .2, 6, 1], cible: { eau: [5, 6], pay: [3, 6] }, rend: ['ripisylve', -.15, 3] },
      bouleaux: { b: 'tourbiere', s: 3, n: 4, bras: 2, viv: 0, don: 3, repos: 5, cible: { eau: [3, 4], aux: [-5, 2] } },
      placettes: { b: 'tourbiere', s: 2, n: 4, bras: 2, viv: 0, repos: 5, app: { sol: -1.5 }, cible: { aux: [4, 4], pay: [3, 3] } },
      sphaigne: { b: 'tourbiere', s: 0, n: 4, bras: 2, viv: 8, repos: 8, eauMin: 50, cible: { sol: [10, 8] }, rend: ['tourbiere', -.15, 3] },
      paturage_tard: { b: 'marais', s: 0, n: 5, bras: .5, viv: 0, repos: 1, cult: 1, cible: { aux: [9, 1], pay: [2, 1] }, rend: ['marais', -.15, 1], sauf: ['marais-int'] },
      baccharis: { b: 'marais', s: 1, n: 5, bras: 3, viv: 0, repos: 2, app: { sol: -.5 }, cible: { aux: [9, 2], pay: [6, 2] } },
      brulage: { b: 'montagne', s: 3, n: 4, bras: 2, viv: 0, repos: 4, cult: 1, rend: ['montagne', .2, 4], cible: { aux: [-6, 2], pay: [-4, 1] }, emis: ['montagne', [0, 0, .4], 4], exclut: 'debroussailler' },
      debroussailler: { b: 'montagne', s: 2, n: 4, bras: 3, viv: 4, repos: 3, cult: 1, rend: ['montagne', .1, 3], cible: { aux: [5, 3], pay: [3, 3] }, exclut: 'brulage' },
      repos_quartier: { b: 'montagne', s: 1, n: 4, bras: .5, viv: 0, repos: 2, cult: 1, app: { sol: 1.8 }, cible: { aux: [3, 1] }, emis: ['montagne', [0, 0, -.4], 8], rend: ['montagne', -.25, 1] }
    }
  };
  const FON_ACTIONS = ['verser', 'ouvrage', 'retirer', 'parcelle', 'reconvertir', 'travailler', 'annuler', 'action'];
  const FON_ORDRE = Object.keys(FONCIER.terres); // de l'amont vers l'aval : une parcelle vient après toutes celles qui coulent vers elle
  const foncierOuvert = () => !!FONCIER.ouvert && DOMAINE.version > 1;
  // État : g jetons à dépenser gagnés hors classement (modes doux, dons, ouvrages) ; d jetons dépensés ; s sève mise de côté ; r production de référence [cycle passé, cycle en cours] ;
  // nv niveau le plus haut dont le don est tombé ; c fin (saison) du chantier de niveau, ou 0 ;
  // o { ouvrage: [nombre, années de pose] } ; a { action: saison du dernier lancement } ; p { parcelle: { b, m, cr, fin (saison d'ouverture), ch (reconversions), x (jauges) } }.
  const foncierNeuf = () => ({ g: 0, d: 0, s: 0, r: [0, 0], nv: 0, c: 0, o: {}, a: {}, p: {} });
  const foncierDispo = D => domAr(D.jet + (D.fo ? D.fo.g - D.fo.d : 0));
  const foncierRef = F => Math.max(F.r[0], F.r[1]);
  const foncierNb = F => { let n = 0; for (const id in F.o) n += F.o[id][0]; return n; };
  // À appeler par le jeu : production de sève par seconde hors effets temporaires ; cycle : 1 au moment d'un Renouveau.
  const foncierNote = (D, S, cycle) => { const F = D.fo; if (!F) return; if (cycle) F.r = [F.r[1], 0]; if (S > F.r[1]) F.r[1] = S; };
  const fonPrixOuvrage = (F, id) => { const O = FONCIER.ouvrages[id], n = (F.o[id] || [0])[0]; return { jetons: Math.round(O.j * (1 + FONCIER.suite * n)), seve: O.m * 60 * foncierRef(F) }; };
  const fonPrixParcelle = F => { const n = Object.keys(F.p).length; return n >= FONCIER.prixJetons.length ? null : { jetons: FONCIER.prixJetons[n], seve: Math.max(FONCIER.plancher[0] * Math.pow(FONCIER.plancher[1], n), FONCIER.prixMinutes[n] * 60 * foncierRef(F)) }; };
  const fonAjoute = (o, b, k, v) => { const x = o[b] || (o[b] = {}); x[k] = (x[k] || 0) + v; };
  // Effets réunis des ouvrages et des actions à l'instant h (temps du domaine). null sans foncier.
  function foncierEffets(D, h) {
    const F = D.fo; if (!F) return null; const X = FONCIER, k = h / SEASON_T + 1e-9, B = X.bornes, E = { bras: 0, besoins: 0, viv: 0, prod: {}, terre: {}, seve: {}, em: 0, hu: 0, gr: 0, jet: 0, kraken: 0, pts: {}, emis: {}, ret: {}, bras4: [0, 0, 0, 0] };
    for (const id in F.o) {
      const O = X.ouvrages[id], n = F.o[id][0], y = F.o[id][1]; let bras = O.bras, viv = O.viv || 0; if (!n && !y) continue;
      if (id === 'pont' && F.a.embacle != null && k - F.a.embacle >= X.embacle) bras *= .5;
      if (id === 'vivier' && F.a.assec != null && k - F.a.assec < 4) viv = 0;
      E.bras += n * bras; E.besoins += n * O.bes; E.viv += n * viv; E.em += n * (O.em || 0); E.hu += n * (O.hu || 0); E.gr += n * (O.gr || 0); E.jet += n * (O.jet || 0); if (n) E.kraken += O.kraken || 0;
      for (const p in O.prod) E.prod[p] = (E.prod[p] || 0) + n * O.prod[p]; for (const b in O.terre) E.terre[b] = (E.terre[b] || 0) + n * O.terre[b]; for (const b in O.seve) E.seve[b] = (E.seve[b] || 0) + n * O.seve[b];
      for (const b in O.pts) for (const j in O.pts[b]) fonAjoute(E.pts, b, j, y * O.pts[b][j]);
    }
    E.em = Math.min(B.emerv, E.em); E.hu = Math.min(B.humus, E.hu); E.jet = Math.min(X.jetonsMax, E.jet); for (const p in E.prod) E.prod[p] = Math.min(B.prod, E.prod[p]);
    const plus = {}, moins = {};
    for (const id in F.a) {
      const A = X.actions[id], t = k - F.a[id]; if (!A || t < 0 || (id === 'embacle' && !F.a.embaclef)) continue; const demi = A.moitie && D.terres[A.b] && A.moitie.indexOf(D.terres[A.b].met) >= 0 ? .5 : 1;
      if (t < 4) E.bras4[A.s] += A.bras; // une saison de travail, comptée sur l'année : la récolte est une moyenne des quatre saisons
      for (const j in A.cible || {}) if (t < A.cible[j][1] * 4) { const v = A.cible[j][0]; fonAjoute(v > 0 ? plus : moins, A.b, j, v); }
      if (A.rend && t < A.rend[2] * 4) fonAjoute(A.rend[1] > 0 ? plus : moins, A.rend[0], 'rend', A.rend[1] * (A.rend[1] > 0 ? demi : 1));
      if (A.emis && t < A.emis[2]) { const e = E.emis[A.emis[0]] || (E.emis[A.emis[0]] = [1, 1, 1]); for (let i = 0; i < 3; i++) e[i] *= 1 + A.emis[1][i]; }
      if (A.ret && t < A.ret[3] * 4) { const r = E.ret[A.ret[0]] || (E.ret[A.ret[0]] = [0, 0, 0]); r[A.ret[1]] += A.ret[2] * Math.min(1, t / (A.ret[4] * 4)); }
    }
    for (const b in plus) for (const j in plus[b]) { const v = Math.min(X.plafond[j], plus[b][j]); if (j === 'rend') E.terre[b] = (E.terre[b] || 0) + v; else fonAjoute(E.pts, b, j, v); }
    for (const b in moins) for (const j in moins[b]) if (j === 'rend') E.terre[b] = (E.terre[b] || 0) + moins[b][j]; else fonAjoute(E.pts, b, j, moins[b][j]);
    return E;
  }
  // Travail des parcelles : elles prennent les bras que le domaine laisse, jamais ceux du domaine. Rend { cre: { parcelle: parts travaillées }, dem, reste }.
  function parcTravail(D, T) {
    const F = D.fo, L = {}, dem = [0, 0, 0, 0], reste = T.dem.map(x => Math.max(0, T.bras - x)), k = T.h / SEASON_T + 1e-9, on = {};
    for (const id in F.p) { const q = F.p[id], m = DOMAINE.methodes[q.m]; L[id] = 0; if (!m || !q.cr || k < q.fin || !domActif(D)) continue; on[id] = m; for (let s = 0; s < 4; s++) dem[s] += m.bras * q.cr * m.travail[s]; }
    const part = dem.map((x, s) => x > reste[s] ? reste[s] / x : 1);
    for (const id in on) { let a = 0, n = 0; for (let s = 0; s < 4; s++) { a += part[s] * on[id].travail[s]; n += on[id].travail[s]; } L[id] = F.p[id].cr * (n ? a / n : 1); }
    return { cre: L, dem, reste };
  }
  const parcArpents = (id, b, cre) => Math.min(FONCIER.terres[id].ar, CARTE.arpents[b] * DOMAINE.part * cre); // surface travaillée
  // Récolte d'une parcelle : la même fonction que pour un territoire du domaine, sur ses propres jauges, idées du hameau comprises.
  function parcRendement(D, id, h, T) {
    const q = D.fo.p[id], c = T.parc.cre[id]; if (!c || !DOMAINE.methodes[q.m]) return null;
    return domRendement({ terres: { [q.b]: { met: q.m, dep: q.fin * SEASON_T } }, mil: { [q.b]: q.x }, si: {} }, q.b, h, { cre: { [q.b]: c }, ja: {}, h, idees: T.idees, intensif: T.intensif, fo: T.fo && { terre: {}, prod: T.fo.prod } });
  }
  // Écoulement des parcelles pendant une saison (rang), par saison. Rend { fin, own, ret, dom: ce qui entre dans les milieux du domaine, cote }.
  function parcFlux(D, C, T, rang) {
    const X = FONCIER, F = D.fo, fin = {}, own = {}, ret = {}, dom = {}, riv = {}, cote = [0, 0, 0], nul = () => [0, 0, 0], vers = (n, o, w) => { const d = n === 'cote' ? cote : n === 'riviere' ? null : X.terres[n] ? fin[n] : dom[n] || (dom[n] = nul()); for (let i = 0; i < 3; i++) d[i] += o[i] * w; };
    const lecon = C && C.acc && C.acc.on === 2 ? ACC.lecon : 1; // sortie de la grande accélération : « tes terres perdent moins », parcelles comprises
    for (const id of FON_ORDRE) { fin[id] = nul(); own[id] = nul(); ret[id] = nul(); riv[id] = nul(); }
    const filtre = (id, i, f) => { const q = F.p[id]; if (!f) return 0; if (!q || T.h < q.fin * SEASON_T) return f * X.neutre; const R = DOMAINE.retient[q.b][i], P = DOMAINE.capacitePropre[q.b], et = .4 + .006 * (DOMAINE.eauBuf.indexOf(q.b) >= 0 ? q.x.eau : q.x.sol); return f * (1 - DOMAINE.contourne) * domCl(R * et * DOMAINE.tampon[i][rang] / (1 + f / (DOMAINE.capacite[i] * X.terres[id].ar * (P ? P[i] : 1))), 0, 1); };
    for (const id of FON_ORDRE) {
      const q = F.p[id], z = X.terres[id], c = T.parc.cre[id], m = c ? DOMAINE.methodes[q.m] : null, out = nul();
      if (m) { const a = parcArpents(id, q.b, c); for (let i = 0; i < 3; i++) own[id][i] = m[DOM_K[i]] * a * DOMAINE.fuites[i][rang] * (i ? 1 : 1 - DOMAINE.infiltre[q.b]) * (C && C.idees && C.idees.pertes || 1) * lecon; if (m.am) for (const b in z.air) vers(b, [m.am * a / 4 * z.air[b] * lecon, 0, 0], 1); }
      for (let i = 0; i < 3; i++) { ret[id][i] = filtre(id, i, fin[id][i]); out[i] = fin[id][i] - ret[id][i] + own[id][i]; }
      for (const n in z.eau) if (n === 'riviere') for (let i = 0; i < 3; i++) riv[id][i] += out[i] * z.eau[n]; else vers(n, out, z.eau[n]);
    }
    const L = nul(); // la rivière : elle reçoit au passage, et chaque milieu qu'elle traverse en prend une part
    for (const id of X.riviere) { const q = F.p[id], w = q && T.h >= q.fin * SEASON_T ? (X.prise[q.b] == null ? X.priseAutre : X.prise[q.b]) : 0; for (let i = 0; i < 3; i++) { L[i] += riv[id][i]; if (!w) continue; const f = L[i] * w, r = filtre(id, i, f); fin[id][i] += f; ret[id][i] += r; L[i] -= r; } }
    for (let i = 0; i < 3; i++) cote[i] += L[i];
    vers('marais', cote, X.retour); for (const id of X.cotieres) for (let i = 0; i < 3; i++) fin[id][i] += X.retour * cote[i];
    return { fin, own, ret, dom, cote };
  }
  // Un pas des jauges des parcelles, avec les mêmes tables, tolérances et temps de réponse que le domaine. G : garde-fous de l'absence, ou null.
  function parcPas(A, C, T, rang, dt, G) {
    const D = A.dom, F = D.fo, X = FONCIER, W = T.parcFlux, wild = id => { const q = F.p[id]; return q ? 100 * (1 - parcArpents(id, q.b, T.parc.cre[id]) / X.terres[id].ar) : 100; };
    for (const id in F.p) {
      const q = F.p[id], b = q.b, x = q.x, z = X.terres[id], co = DOM_CO[b], s = domSocle(A.mem, b, C.mode), m = DOMAINE.methodes[q.m], c = T.parc.cre[id]; if (T.h < q.fin * SEASON_T) continue;
      const e = m && c ? parcArpents(id, b, c) / (z.ar * DOMAINE.part) : 0, P = DOMAINE.paysage, a0 = G ? Object.assign({}, x) : null, et = G ? domEtatMilieu(x, b) : 0; // e : parts de la parcelle entière
      const V = z.v.filter(v => X.terres[v]); let w = 0; for (const v of V) w += wild(v); w = V.length ? w / V.length : 100;
      const bois = y => y === 'foret' || y === 'bocage' || y === 'ripisylve', au = V.filter(v => F.p[v]).map(v => F.p[v].b), vz = X.voisin;
      const cible = {
        sol: s[0] + (m ? m.sol * e : 0), aux: s[1] + (m ? m.aux * e : 0) + DOMAINE.sauvage[0] * ((wild(id) + w) / 2 - DOMAINE.sauvage[1]) + (new Set(au).size >= 3 ? vz.mosaique : 0) + (bois(b) && au.some(bois) ? vz.lisiere : 0),
        eau: s[2] + (m ? m.eau * e : 0) + (b === 'ripisylve' && V.some(v => F.p[v] && F.p[v].b === b && X.riviere.indexOf(v) >= 0) ? vz.riviere : 0) - (m && m.digue ? DOMAINE.digue * e : 0),
        pay: P.base + P.etat * domEtatMilieu(x, b) + (m ? m.pay * e : 0) - P.charge * Math.max(0, domPire(x, b) - 50)
      };
      const tol = Math.max(.5, Math.min(2, z.ar / CARTE.arpents[b]));
      for (let i = 0; i < 3; i++) {
        const n = DOM_K[i], f = W.fin[id][i] + W.own[id][i] + (i === 1 ? DOMAINE.accroche * W.fin[id][2] : 0), t = DOMAINE.tolere[b][i] * tol * (DOMAINE.tolereMode[C.mode] || 1) * (.5 + x.eau / 100) * (rang === 1 ? DOMAINE.eteDilue : 1), v = f > 0 ? 100 * f / (f + t) : 0;
        x[n] = domAr(domCl(x[n] + (v - x[n]) * co[n][v > x[n] ? 0 : 1], 0, 100));
      }
      for (const n of DOM_J.concat('pay')) { const v = domCl(cible[n], 0, 100); x[n] = domAr(x[n] + (v - x[n]) * co[n][v < x[n] ? 0 : 1]); }
      if (G && domEtatMilieu(x, b) < domPlancher(et)) Object.assign(x, a0); // absence : aucun état nommé perdu
    }
  }
  // Ce que les parcelles apportent : { seve, emerv }, parts ajoutées. Une terre dont l'état est sous « marge » en donne moins ; le même milieu répété aussi.
  function parcBonus(D, T) {
    const F = D.fo, X = FONCIER, n = {}, r = { seve: 0, emerv: 0 }; if (!F) return r; const k = T.h / SEASON_T + 1e-9;
    for (const id in F.p) { const q = F.p[id]; if (k < q.fin) continue; const i = n[q.b] = (n[q.b] || 0) + 1, w = X.repete[Math.min(i, X.repete.length) - 1] * Math.min(1, domEtatMilieu(q.x, q.b) / X.marge), t = q.cr && DOMAINE.methodes[q.m] ? T.parc.cre[id] / X.parts : 0; r.seve += X.seve * w * (X.sauvage + (1 - X.sauvage) * t); r.emerv += X.emerv * w * (1 - Math.min(1, 2 * t)); }
    return r;
  }
  // Fin de saison : pose et effacement des ouvrages, chantier de niveau.
  function foncierSaison(D, h, E) {
    const F = D.fo, k = Math.round(h / SEASON_T);
    for (const id in F.o) { const o = F.o[id], but = o[0] * FONCIER.pose, pas = .25 * Math.max(1, o[0]); o[1] = domAr(o[1] < but ? Math.min(but, o[1] + pas) : Math.max(but, o[1] - pas)); if (!o[0] && !o[1]) delete F.o[id]; }
    if (F.c && k >= F.c && domActif(D)) { F.c = 0; D.niv++; D.plein = 0; if (D.ac != null) D.ac = 0; if (E) E.push({ t: 'niveau', niv: D.niv, h }); }
    if (D.niv >= FONCIER.niveau && F.nv < D.niv) foncierDon(D, E, h);
  }
  // Jetons offerts à chaque niveau atteint pour la première fois.
  function foncierDon(D, E, h) { const F = D.fo; for (let n = Math.max(FONCIER.niveau, F.nv + 1); n <= D.niv; n++) { const q = FONCIER.dons[n - FONCIER.niveau] || 0; F.nv = n; F.g = domAr(F.g + q); if (E && q) E.push({ t: 'don', jetons: q, niv: n, h }); } }
  // Année close : jeton à dépenser des modes doux, part des ouvrages. gagne : l'année a donné un jeton au classement ; permis : elle en aurait donné un hors du mode.
  function foncierAnnee(D, gagne, permis, h) {
    const F = D.fo; if (!gagne && !permis) return 0; const p = FONCIER.part, v = (gagne ? 0 : p) + foncierEffets(D, h).jet * (gagne ? 1 : p); F.g = domAr(F.g + v); return v;
  }
  // Actions que le joueur peut lancer maintenant : '' ou la raison du refus.
  function foncierActionRefus(A, C, id) {
    const D = A.dom, F = D.fo, a = FONCIER.actions[id], H = agrHorloge(A.h), k = Math.floor(A.h / SEASON_T + 1e-9), an0 = k - H.rang, t = a && D.terres[a.b], L = Object.keys(F.a).filter(x => F.a[x] >= an0 && !(x === 'embacle' && !F.a.embaclef) && FONCIER.actions[x]);
    if (!a) return 'action'; if (!domActif(D)) return 'sommeil'; if (D.niv < a.n || DOMAINE.ouvre[a.b] > D.niv) return 'niveau'; if (C.ouverts && C.ouverts.indexOf(a.b) < 0) return 'ferme'; if (H.rang !== a.s) return 'saison';
    if (a.faut && !(F.o[a.faut] && F.o[a.faut][0])) return 'ouvrage'; if (id === 'embacle' ? k - F.a.embacle < FONCIER.embacle : F.a[id] != null && k - F.a[id] < a.repos * 4) return 'repos';
    if (a.cult && !(t && t.cr)) return 'culture'; if (a.sauf && t && t.cr && a.sauf.indexOf(t.met) >= 0) return 'methode'; if (a.exclut && L.indexOf(a.exclut) >= 0) return 'exclut';
    if (L.length >= FONCIER.lancements[D.niv]) return 'lancements'; if (L.some(x => FONCIER.actions[x].b === a.b)) return 'milieu';
    if (a.etatMax && domEtatMilieu(D.mil[a.b], a.b) > a.etatMax || a.eauMin && D.mil[a.b].eau < a.eauMin) return 'etat'; return D.viv < a.viv ? 'vivres' : '';
  }
  // Décisions du foncier, appelées par domAgir. seve : ce que l'appelant doit encaisser (C.seve : ce dont il dispose).
  //   annuler (le chantier de niveau : la réserve revient) · verser { seve } · ouvrage { id } · retirer { id } · parcelle { id, b } · travailler { id, m, cr } · reconvertir { id, b } · action { id }
  function foncierAgir(A, C, a) {
    const D = A.dom, X = FONCIER, non = raison => ({ ok: false, raison }); if (!foncierOuvert()) return non('foncier'); const F = D.fo || (D.fo = foncierNeuf()), k = Math.ceil(A.h / SEASON_T - 1e-9);
    if (D.niv >= X.niveau && F.nv < D.niv) foncierDon(D);
    const payer = p => { if (foncierDispo(D) < p.jetons - 1e-9) return 'jetons'; if (F.s < p.seve * .999) return 'seve'; F.d = domAr(F.d + p.jetons); F.s = Math.max(0, F.s - p.seve); return ''; };
    switch (a.t) {
      case 'verser': { const x = Math.min(+a.seve || 0, C.seve || 0); if (!(x > 0)) return non('seve'); F.s += x; return { ok: true, seve: x }; }
      case 'ouvrage': {
        const O = Object.prototype.hasOwnProperty.call(X.ouvrages, a.id) && X.ouvrages[a.id]; if (!O) return non('ouvrage'); if (!domActif(D)) return non('sommeil'); if (D.niv < Math.max(O.n, X.niveau)) return non('niveau'); const o = F.o[a.id];
        if (o && o[0] >= (O.max || 1)) return non('fait'); if (foncierNb(F) >= X.places[D.niv]) return non('place'); if (O.faut && !(F.o[O.faut] && F.o[O.faut][0])) return non('ouvrage'); if (O.terreFaut && !O.terreFaut.some(id => F.p[id] && F.p[id].b === 'marais')) return non('parcelle');
        const r = payer(fonPrixOuvrage(F, a.id)); if (r) return non(r); F.o[a.id] = [(o ? o[0] : 0) + 1, o ? o[1] : 0]; if (a.id === 'pont') { F.a.embacle = k; delete F.a.embaclef; } return { ok: true };
      }
      case 'retirer': {
        const o = F.o[a.id]; if (!o || !o[0]) return non('ouvrage'); if (Object.keys(F.o).some(x => F.o[x][0] && X.ouvrages[x].faut === a.id) && o[0] < 2) return non('requis');
        o[0]--; F.d = domAr(F.d - X.rend * fonPrixOuvrage(F, a.id).jetons); if (a.id === 'pont') { delete F.a.embacle; delete F.a.embaclef; } return { ok: true };
      }
      case 'parcelle': {
        const z = X.terres[a.id]; if (!z) return non('parcelle'); if (F.p[a.id]) return non('fait'); if (Object.keys(F.p).length >= X.parcelles[D.niv]) return non('niveau');
        if (!z.v.some(v => v === 'B2' || v === 'B4' || F.p[v])) return non('voisine'); if (z.b[a.b] == null) return non('milieu'); if (DOMAINE.ouvre[a.b] > D.niv || C.ouverts && C.ouverts.indexOf(a.b) < 0) return non('ferme');
        const p = fonPrixParcelle(F), r = p ? payer(p) : 'dernier'; if (r) return non(r); F.p[a.id] = parcNeuve(A, C, a.b, k + X.ouverture[z.b[a.b]]); return { ok: true };
      }
      case 'reconvertir': { // une seule fois par parcelle, contre un nouveau chantier : ni jeton ni sève
        const q = F.p[a.id], z = X.terres[a.id]; if (!q) return non('parcelle'); if (q.ch) return non('fait'); if (z.b[a.b] == null || a.b === q.b) return non('milieu'); if (DOMAINE.ouvre[a.b] > D.niv || C.ouverts && C.ouverts.indexOf(a.b) < 0) return non('ferme');
        for (const x in F.o) if (F.o[x][0] && X.ouvrages[x].terreFaut && X.ouvrages[x].terreFaut.indexOf(a.id) >= 0 && q.b === 'marais' && !X.ouvrages[x].terreFaut.some(id => id !== a.id && F.p[id] && F.p[id].b === 'marais')) return non('requis'); // la saline garde sa rive
        F.p[a.id] = Object.assign(parcNeuve(A, C, a.b, k + X.ouverture[1]), { ch: 1 }); return { ok: true };
      }
      case 'travailler': {
        const q = F.p[a.id], m = DOMAINE.methodes[a.m]; if (!q) return non('parcelle'); const cr = Math.round(domCl(a.cr, 0, X.parts)); if (!a.m || !cr) { q.m = ''; q.cr = 0; return { ok: true }; }
        if (!m || m.b !== q.b || m.extrait) return non('methode'); if (m.savoir && D.sav.indexOf(m.savoir) < 0) return non('savoir'); q.m = a.m; q.cr = cr; return { ok: true };
      }
      case 'annuler': if (!F.c) return non('chantier'); F.c = 0; D.viv = domAr(D.viv + domDot(D, C)); return { ok: true };
      case 'action': {
        const r = foncierActionRefus(A, C, a.id); if (r) return non(r); const Q = X.actions[a.id], x = D.mil[Q.b]; D.viv = domAr(D.viv - Q.viv + (Q.don || 0));
        for (const j in Q.app || {}) x[j] = domAr(domCl(x[j] + Q.app[j], 0, 100)); if (Q.vase) x.vase = domAr(x.vase * (1 - Q.vase)); F.a[a.id] = Math.floor(A.h / SEASON_T + 1e-9); if (a.id === 'embacle') F.a.embaclef = 1; return { ok: true };
      }
    }
    return non('action');
  }
  // Une parcelle neuve part du socle que la mémoire du pays donne à ce milieu : un pays abîmé donne des terres abîmées.
  function parcNeuve(A, C, b, fin) { const s = domSocle(A.mem, b, C.mode), x = { sol: domAr(s[0]), aux: domAr(s[1]), eau: domAr(s[2]), pay: 0, az: 0, ph: 0, te: 0 }; x.pay = domAr(DOMAINE.paysage.base + DOMAINE.paysage.etat * domEtatMilieu(x, b)); return { b, m: '', cr: 0, fin, ch: 0, x }; }
  // Parcelles travaillées tombées en état « mauvais » : elles empêchent un jeton, comme un milieu du domaine. Une parcelle sauvage, jamais.
  const parcCritiques = D => D.fo ? Object.keys(D.fo.p).filter(id => D.fo.p[id].cr && domRang(domEtatMilieu(D.fo.p[id].x, D.fo.p[id].b)) === 3) : [];
  // Sauvegarde : forme courte, nombres au centième. foncierSerre(F) → objet JSON ; foncierRepare(x, A, C) → état contrôlé et borné.
  // Milieux et familles y sont des rangs (CARTE.arpents, FON_FAM) : ne jamais changer leur ordre.
  const FON_FAM = ['trad', 'int', 'agro'], FON_X = ['sol', 'aux', 'eau', 'pay', 'az', 'ph', 'te'];
  function foncierSerre(F) {
    if (!F) return null; const c = x => Math.round(x * 100) / 100, p = {}, o = {}; for (const id in F.p) { const q = F.p[id]; p[id] = [DOM_B.indexOf(q.b), q.m ? FON_FAM.indexOf(q.m.split('-')[1]) + 1 : 0, q.cr, q.fin, q.ch].concat(FON_X.map(n => c(q.x[n]))); } for (const id in F.o) o[id] = F.o[id].map(c);
    return { v: 1, g: c(F.g), d: c(F.d), s: +F.s.toPrecision(6), r: F.r.map(x => +x.toPrecision(6)), n: F.nv, c: F.c, o, a: Object.assign({}, F.a), p };
  }
  function foncierRepare(x, A, C) {
    const F = foncierNeuf(), ob = y => y && typeof y === 'object' && !Array.isArray(y) ? y : {}, nb = (y, def, max) => typeof y === 'number' && y >= 0 && y < Infinity ? Math.min(y, max) : def, X = FONCIER, S = ob(x), a = Array.isArray(S.r) ? S.r : [], kMax = Math.ceil((A.h || 0) / SEASON_T); if (x == null) return F;
    F.g = nb(S.g, 0, 1e6); F.d = nb(S.d, 0, 1e6); F.s = nb(S.s, 0, 1e300); F.r = [nb(a[0], 0, 1e300), nb(a[1], 0, 1e300)]; F.nv = Math.floor(nb(S.n == null ? S.nv : S.n, 0, DOMAINE.niveaux)); F.c = Math.floor(nb(S.c, 0, kMax + 40));
    for (const id in ob(S.o)) if (Object.prototype.hasOwnProperty.call(X.ouvrages, id) && Array.isArray(S.o[id])) { const n = Math.floor(nb(S.o[id][0], 0, X.ouvrages[id].max || 1)), y = nb(S.o[id][1], 0, X.pose * (X.ouvrages[id].max || 1)); if (n || y) F.o[id] = [n, y]; }
    for (const id in ob(S.a)) if (Object.prototype.hasOwnProperty.call(X.actions, id) || id === 'embaclef') F.a[id] = Math.floor(nb(S.a[id], 0, kMax));
    for (const id in ob(S.p)) { const q = S.p[id], z = Object.prototype.hasOwnProperty.call(X.terres, id) && X.terres[id], l = Array.isArray(q) ? { b: DOM_B[q[0]], m: q[1] ? DOM_B[q[0]] + '-' + FON_FAM[q[1] - 1] : '', cr: q[2], fin: q[3], ch: q[4], x: Object.fromEntries(FON_X.map((n, i) => [n, q[5 + i]])) } : ob(q); if (!z || z.b[l.b] == null) continue; const y = parcNeuve(A, C || {}, l.b, Math.floor(nb(l.fin, 0, kMax + 10))), m = DOMAINE.methodes[l.m]; y.ch = l.ch === 1 ? 1 : 0; if (m && m.b === l.b && !m.extrait) { y.m = l.m; y.cr = Math.floor(nb(l.cr, 0, X.parts)); } for (const n of FON_X) y.x[n] = nb(ob(l.x)[n], y.x[n], 100); F.p[id] = y; }
    return F;
  }
  // ---------- Animaux mythiques (30 déc. 2026) ----------
  // Sept « boss de milieu », quasi introuvables. Textes, sources et indices : js/data-mythes.js ; le jeu : js/jeu/mythes.js ; mesures : node tools/mythes.js.
  // Tant qu'aucun n'a été vu, rien de ce bloc ne change le calcul (tools/parite.js le vérifie).
  // On ne tombe jamais dessus : on suit la piste d'un mythique, si on le veut, depuis l'herbier, et cela se paie en Émerveillement (mythePrix).
  //   chance  : à chaque recherche, pour le mythique suivi, quand sa condition est réunie. Toujours sous la chance d'un légendaire (RAR) ;
  //   pas     : secondes de jeu actif entre deux recherches. C'est lui qui rend un mythique rare : une réserve gagnée en absence ne se dépense pas d'un coup ;
  //   prix    : [plancher, secondes d'Émerveillement produit] : le prix suit la parcelle, une recherche garde donc la même valeur toute la partie ;
  //   plafond : sève par minute que l'explosion ne dépasse pas à son départ. Le classement accepte 1e13 par minute entre deux envois : il reste
  //             la place des achats faits pendant l'explosion. Au-delà, l'explosion est moins forte et dure plus longtemps, jusqu'à dureeMax.
  //             Elle ne se cumule pas avec les autres effets temporaires (mytheEffets : le plus fort l'emporte), et ni les rencontres ni l'absence
  //             ne comptent leur gain à son rythme ;
  //   m, d    : multiplicateur de toute la parcelle, et secondes ; coll : bonus de sève pour toujours, à la première rencontre ;
  //   si      : la condition cachée. saison ; achats : pieds achetés d'une espèce ; ouverts : milieux ; vus : animaux déjà observés ; pluie : secondes
  //             depuis la dernière pluie d'été ; sain : ni pullulation, ni milieu basculé ; part : plus forte part d'une espèce dans le milieu ;
  //             eff : diversité de la parcelle ; tous : les six autres mythiques ont été vus.
  const MYTHES = {
    chance: .001, pas: 60, prix: [100, 45], plafond: 3e12, dureeMax: 1200, mMin: 2,
    animaux: {
      gevaudan: { b: 'foret', m: 40, d: 180, coll: .1, si: { saison: 'hiver', achats: { chene: 15, hetre: 15 }, vus: ['cerf'] } },
      dodo: { b: 'friche', m: 15, d: 480, coll: .1, si: { saison: 'ete', achats: { polytric: 15, trefle: 15, pissenlit: 15, ortie: 15 }, sain: true } },
      taureau: { b: 'prairie', m: 30, d: 240, coll: .1, si: { saison: 'printemps', achats: { sauge: 15, marguerite: 15, coquelicot: 15 }, ouverts: ['marais'] } },
      kraken: { b: 'marais', m: 60, d: 120, coll: .1, si: { pluie: 600 } },
      oiseaufeu: { b: 'bocage', m: 50, d: 150, coll: .1, si: { saison: 'automne', achats: { aubepine: 15, noisetier: 15, sureau: 15, prunellier: 15 } } },
      vouivre: { b: 'ripisylve', m: 25, d: 300, coll: .1, si: { saison: 'ete', vus: ['martin', 'calopteryx'], part: .5, sain: true } },
      gaia: { b: 'montagne', m: 60, d: 240, coll: .25, si: { tous: true, sain: true, eff: 12, ouverts: Object.keys(TIER) } }
    }
  };
  const MYTHE_IDS = Object.keys(MYTHES.animaux);
  // c : { ouverts, saison, achats, vus (animaux observés), pluie (secondes, ou null), sain, sante (prodSante), mythes (mythiques vus) }.
  const mythePret = (id, c) => {
    const M = MYTHES.animaux[id], S = M.si, ouvert = b => c.ouverts.indexOf(b) >= 0;
    if (!ouvert(M.b) || (S.ouverts && !S.ouverts.every(ouvert)) || (S.saison && S.saison !== c.saison) || (S.sain && !c.sain)) return false;
    for (const p in S.achats || {}) if (!((c.achats[p] || 0) >= S.achats[p])) return false;
    if ((S.vus && !S.vus.every(a => c.vus[a] > 0)) || (S.pluie && !(c.pluie != null && c.pluie < S.pluie))) return false;
    if (S.part && !(Object.keys(c.sante.share).every(p => c.milieuDe(p) !== M.b || c.sante.share[p] <= S.part))) return false;
    return !(S.eff && !(c.sante.eff >= S.eff)) && !(S.tous && !MYTHE_IDS.every(x => x === id || c.mythes[x] > 0));
  };
  // Prix d'une recherche, d'après l'Émerveillement par seconde du moment.
  const mythePrix = C => Math.ceil(Math.max(MYTHES.prix[0], MYTHES.prix[1] * C));
  // Une recherche. hasard : un nombre de 0 à 1. Rend null hors condition (rien n'est cherché, donc rien n'est payé), sinon vrai ou faux.
  // plus : chance ajoutée (le port de l'étang, pour le Kraken : FONCIER.ouvrages.port.kraken).
  const mytheCherche = (id, c, hasard, plus) => mythePret(id, c) ? hasard < MYTHES.chance + (plus || 0) : null;
  // L'explosion, d'après la sève par minute du moment : { m, d, limite }. Le plafond échange de la force contre de la durée.
  const mytheExplosion = (id, seveMin) => {
    const M = MYTHES.animaux[id], m = Math.min(M.m, Math.max(MYTHES.mMin, MYTHES.plafond / Math.max(1, seveMin)));
    return m < M.m ? { m, d: Math.min(MYTHES.dureeMax, Math.round(M.d * (M.m - 1) / (m - 1))), limite: true } : { m: M.m, d: M.d, limite: false };
  };
  // Effets temporaires d'un milieu pendant une explosion : le plus fort des deux, jamais leur produit. effets : { milieu: multiplicateur }, modifié et rendu.
  const mytheEffets = (effets, m) => { for (const b in TIER) effets[b] = Math.max(effets[b] || 1, m); return effets; };
  const mytheBonus = vus => { let q = 0; for (const id of MYTHE_IDS) if (vus && vus[id] > 0) q += MYTHES.animaux[id].coll; return q; };
  // ---------- Arbres d'idées ----------
  // Deux arbres, ouverts par la Bête (parcelle) et par l'Oiseau de feu (hameau). Une idée s'étudie une fois, en Humus, et s'applique ou se met de côté
  // librement : max idées appliquées à la fois par arbre, chacune gardée au moins « garde » secondes de jeu. Chaque effet a un avantage et une contrepartie.
  // Tous les effets sont ici ; les idées, les auteurs et les sources sont dans js/data-mythes.js. Multiplicateurs, sauf mention contraire :
  //   parcelle : seve, recoltes, emerv ; faibles, fort (sève des milieux ouverts, sauf le plus avancé, et de celui-ci) ; voisin (part de sève en plus par
  //     milieu voisin ouvert) ; egal [seuil, sans espèce au-dessus, avec] ; prix (plantes) ; chantier (durée) ; rencontre (attente) ; sortie (prix) ;
  //     pestDuree ; soins (prix des auxiliaires et des restaurations) ;
  //   hameau : bras ; besoins ; dot (réserve pour de nouveaux foyers) ; grenier (plafond) ; pertes (azote, phosphore et terre émis) ; vitalite (vitesse) ;
  //     parts ajoutées au rendement, dans la somme bornée de domRendement() : rend, intensif, plein [part des bras employés, au-dessus, en dessous],
  //     ensemble [territoires travaillés, à partir de, en dessous].
  const IDEES = {
    max: 4, garde: SEASON_T,
    arbres: { gevaudan: ['entraide', 'autogestion', 'entente', 'usage', 'federation', 'directe', 'reclus', 'sansmaitre'], oiseaufeu: ['commun', 'cooperation', 'journee', 'valeur', 'alienation', 'fonds', 'metabolisme', 'besoins'] },
    idees: {
      entraide: { cout: 40, need: [], e: { faibles: 1.25, fort: .85 } },
      autogestion: { cout: 40, need: [], e: { prix: .8, chantier: 2 } },
      entente: { cout: 40, need: [], e: { rencontre: .75, sortie: 1.5 } },
      usage: { cout: 80, need: ['autogestion'], e: { recoltes: 1.6, seve: .92 } },
      federation: { cout: 120, need: ['entraide'], e: { voisin: .04, recoltes: .75 } },
      directe: { cout: 80, need: ['autogestion'], e: { pestDuree: .5, soins: 2 } },
      reclus: { cout: 80, need: ['entente'], e: { emerv: 1.6, recoltes: .75 } },
      sansmaitre: { cout: 160, need: ['federation', 'usage'], e: { egal: [.4, 1.25, .7] } },
      commun: { cout: 40, need: [], e: { bras: 1.25, besoins: 1.1 } },
      cooperation: { cout: 40, need: [], e: { ensemble: [3, .15, -.1] } },
      journee: { cout: 40, need: [], e: { bras: .8, emerv: 1.3, seve: 1.05 } },
      valeur: { cout: 80, need: ['cooperation'], e: { plein: [.85, .12, -.1] } },
      alienation: { cout: 80, need: ['journee'], e: { vitalite: 3, intensif: -.25 } },
      fonds: { cout: 80, need: ['commun'], e: { grenier: 2, rend: -.06 } },
      metabolisme: { cout: 120, need: ['valeur'], e: { pertes: .6, rend: -.1 } },
      besoins: { cout: 160, need: ['fonds', 'alienation'], e: { besoins: .8, dot: 1.25, rend: -.05 } }
    }
  };
  const IDEE_ARBRE = {}; for (const a in IDEES.arbres) for (const id of IDEES.arbres[a]) IDEE_ARBRE[id] = a;
  const ideesActives = (I, arbre) => { const L = []; for (const id in I || {}) if (I[id] && I[id].on && IDEE_ARBRE[id] === arbre) L.push(id); return L; };
  // Effets réunis des idées appliquées d'un arbre, ou null s'il n'y en a aucune. Les nombres se multiplient (les parts ajoutées s'ajoutent) ; les listes se gardent.
  const ideesEffets = (I, arbre) => {
    const L = ideesActives(I, arbre); if (!L.length) return null; const r = {};
    for (const id of L) { const e = IDEES.idees[id].e; for (const k in e) r[k] = Array.isArray(e[k]) || r[k] == null ? e[k] : k === 'rend' ? r[k] + e[k] : r[k] * e[k]; }
    return r;
  };
  // Facteurs par milieu (3e argument de production()) : ceux du domaine (base, ou null), multipliés par les idées. Sans idée, rend base telle quelle.
  // P : effets de l'arbre de la parcelle ; H : effets de l'arbre du hameau (null si le domaine dort) ; sante : prodSante() ; milieuDe : espèce → milieu.
  const ideesFacteurs = (base, P, H, ouverts, sante, milieuDe) => {
    if (!P && !H) return base; const p = P || {}, h = H || {}, seve = {}, recoltes = {}, emerveillement = {}, fort = DOM_ORDRE_JEU.filter(b => ouverts.indexOf(b) >= 0).pop(), max = {};
    if (p.egal) for (const id in sante.share) { const b = milieuDe(id); max[b] = Math.max(max[b] || 0, sante.share[id]); }
    for (const b of ouverts) {
      let s = base && base.seve && base.seve[b] != null ? base.seve[b] : 1;
      s *= (p.seve || 1) * (h.seve || 1) * (p.faibles ? (b === fort ? p.fort : p.faibles) : 1) * (p.egal ? ((max[b] || 0) <= p.egal[0] ? p.egal[1] : p.egal[2]) : 1);
      if (p.voisin) s *= 1 + p.voisin * carteVoisins(b).filter(v => ouverts.indexOf(v.milieu) >= 0).length;
      seve[b] = s; recoltes[b] = p.recoltes || 1; emerveillement[b] = (p.emerv || 1) * (h.emerv || 1);
    }
    return { seve, recoltes, emerveillement };
  };
  // ---------- Production : la seule écriture du calcul (déc. 2026) ----------
  // Le jeu (rates() et health() dans js/jeu/etat.js), tools/parties.js et tools/simulate.js passent tous par ces fonctions :
  // chacun décrit sa partie sous une forme neutre, et le calcul n'est écrit qu'ici. tools/parite.js vérifie qu'ils s'accordent, et que
  // le résultat est identique à celui du code d'avant (référence figée tools/parite-reference.json) pour un état valide.
  // Ces fonctions sont pures : ni partie en cours, ni page, ni horloge, ni hasard. Tout passe par les arguments.
  //
  // Description neutre d'une partie (e) :
  //   milieux    : identifiants des milieux ouverts (tableau) ;
  //   presents   : { espèce: pieds présents }, plantes et animaux, tout compris (d'office + offerts + achetés).
  //                Le jeu les lit dans la scène (le placement réel peut en perdre) ; les outils les déduisent avec prodPresents() ;
  //   achetes    : { plante: pieds achetés } ;
  //   savoirs    : identifiants des savoirs acquis (tableau) ;
  //   ravageur   : espèce touchée par une pullulation, ou null ;
  //   degrades   : { milieu: vrai } pour chaque milieu basculé (restauration en cours comprise) ;
  //   effets     : { milieu: multiplicateur } des effets temporaires en cours (animaux observés, pluie d'été), déjà multipliés entre eux ;
  //   saison     : identifiant de la saison ('printemps', 'ete', 'automne', 'hiver'), ou null pour l'ignorer ;
  //   humus      : Humus gagné en tout ; terreau : niveaux de Terreau ;
  //   mythes     : bonus permanent des animaux mythiques vus (mytheBonus) ;
  //   collection : bonus permanent de la collection d'animaux ; animauxVus : nombre d'espèces animales observées.
  // Deux champs sont OBLIGATOIRES : milieux (un tableau) et presents (un objet) ; sans eux, le calcul lève une erreur.
  // Tous les autres sont facultatifs : absents, ils valent « rien » (aucun achat, aucun savoir, aucun ravageur, aucun effet, saison ignorée, 0).
  // Le calcul attend un état VALIDE : des nombres de pieds et des bonus finis et positifs (c'est ce que rendent migrate() et la scène).
  // Avec un état invalide (pieds non numériques, Humus ou collection NaN), le résultat n'est pas garanti et peut différer de celui du jeu
  // d'avant l'unification. Le mode de jeu n'entre pas dans le calcul : il décide seulement, en amont, s'il peut y avoir un ravageur ou un milieu basculé.
  const EMERV_K = .3;                                                  // part du Culturel convertie en Émerveillement
  const HV_MILIEUX = ['friche', 'prairie', 'mare'];                    // milieux du savoir « humus_vivant »
  const LISIERES = ['bocage', 'foret', 'ripisylve'];                   // milieux du pivot « haies » (Haies productives)
  // Pieds présents d'après les valeurs nominales : d'office (START) + achetés + offerts. Pour les outils, qui n'ont pas de scène.
  const prodPresents = (achetes, offerts, office) => {
    const o = office || START, a = achetes || {}, g = offerts || {}, r = {};
    for (const id in o) r[id] = o[id] + (a[id] || 0) + (g[id] || 0);
    return r;
  };
  // Catalogue préparé une fois par programme à partir de js/data.js : les plantes puis les animaux, dans l'ordre des données
  // (l'ordre des additions fait partie du résultat, au dernier chiffre près).
  const prodCatalogue = (plantes, animaux) => {
    const milieux = Object.keys(TIER), rang = {}; milieux.forEach((b, i) => { rang[b] = i; });
    const un = (o, plante) => ({ id: o.id, biome: o.biome, bi: rang[o.biome], plante, y: yieldS(o), A: o.A, C: o.C, R: o.R, t: TIER[o.biome], cover: plante ? cover(o.id) : 0, ligneux: WOODY.includes(o.id) });
    const P = plantes.map(o => un(o, true));
    return { milieux, rang, plantes: P, tous: P.concat(animaux.map(o => un(o, false))), hv: milieux.map(b => HV_MILIEUX.includes(b)), lis: milieux.map(b => LISIERES.includes(b)) };
  };
  const SAISON_ID = {}; SEASONS.forEach(s => { SAISON_ID[s.id] = s; });
  const prodOuverts = (cat, e) => { const o = cat.milieux.map(() => false); for (const b of e.milieux) if (cat.rang[b] != null) o[cat.rang[b]] = true; return o; };
  const prodSait = (e, id) => !!e.savoirs && e.savoirs.indexOf(id) >= 0;
  function prodDiversite(cat, e, ouv) {
    const P = cat.plantes, pr = e.presents, nb = cat.milieux.map(() => 0), share = {};
    let n = 0, d = 0, max = 0, maxId = null;
    // part de chaque espèce dans le couvert de son milieu (share) ; la diversité, elle, se mesure sur toute la parcelle
    for (let i = 0; i < P.length; i++) { const p = P[i]; if (!ouv[p.bi]) continue; const c = (pr[p.id] || 0) * p.cover; n += c; nb[p.bi] += c; }
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (!ouv[p.bi]) continue;
      const c = (pr[p.id] || 0) * p.cover, g = c / (n || 1), q = c / (nb[p.bi] || 1);
      share[p.id] = q; d += g * g; if (q > max) { max = q; maxId = p.id; }
    }
    const eff = d ? 1 / d : 0;
    return { eff, max, maxId, share, mult: 1 + Math.min(eff, 30) / 60 * (prodSait(e, 'genie') ? SKILL.diversite : 1), couvert: n };
  }
  // Diversité de la parcelle : eff (nombre effectif d'espèces, inverse de l'indice de Simpson), max et maxId (plus forte part d'une espèce
  // dans le couvert de son milieu), share (part de chaque plante), mult (bonus de diversité), couvert (couvert total).
  const prodSante = (cat, e) => prodDiversite(cat, e, prodOuverts(cat, e));
  // Facteurs par milieu : LE POINT D'ACCROCHE de la phase agraire (état écologique d'un milieu, méthodes agricoles).
  //   facteurs = { seve: { milieu: f }, recoltes: { milieu: f }, emerveillement: { milieu: f }, regulation: { milieu: f } }
  // Chaque facteur multiplie, pour toutes les espèces du milieu (plantes et animaux), à côté du facteur de milieu basculé (TIP.hit) :
  // la sève, les récoltes, l'Émerveillement, ou le poids du milieu dans l'Équilibre (Régulation).
  // Tout ce qui manque vaut 1 : sans l'argument, le résultat est celui du jeu d'avant, au dernier chiffre près, pour un état valide.
  // Chaque facteur est contrôlé : seul un NOMBRE fini, de 0 à FACTEUR_MAX, est pris tel quel. Une valeur absente, non numérique (texte, objet),
  // non finie (NaN, Infinity) ou négative vaut 1 ; au-dessus de FACTEUR_MAX, elle vaut FACTEUR_MAX. Ainsi aucune sève invalide ou négative ne
  // sort de production() à cause d'un facteur. 0 est admis : un milieu peut ne rien produire.
  // Rien ne passe encore autre chose que 1 (voir docs/conception.md § 6).
  const FACTEUR_MAX = 100; // plafond d'un facteur par milieu : bien au-dessus de tout effet prévu (l'effet le plus fort du jeu, la pluie d'été, vaut 5)
  const prodFacteur = x => typeof x === 'number' && x >= 0 && x < Infinity ? Math.min(x, FACTEUR_MAX) : 1;
  const prodFacteurs = (cat, F, k) => { const f = F && F[k]; return f && typeof f === 'object' ? cat.milieux.map(b => prodFacteur(f[b])) : null; };
  // production(cat, e, facteurs, options) : ce que la partie décrite par e produit.
  //   S, A, C     : sève, récoltes et Émerveillement par seconde ;
  //   R           : Équilibre (stabilité), de 0 à 100 ; perm : produit des bonus permanents de sève ;
  //   h           : la diversité (prodSante) ;
  //   brut        : { S, A, C } avant le bonus de diversité, les bonus permanents, la saison et les savoirs globaux ;
  //   global      : { S, A, C }, le multiplicateur qui fait passer de brut au résultat ;
  //   parMilieu   : { milieu: { S, A, C (par seconde, multiplicateurs globaux compris), R (somme pondérée de Régulation), pieds } } ;
  //   pieds, especes (plantes présentes d'au moins un pied) ;
  //   parEspece   : seulement avec options.detail : { espèce: { presents, effectif, part, penalite, S, A, C, Su } }, pour chaque espèce
  //                 d'un milieu ouvert. S, A, C : ce que l'espèce produit par seconde, tout compris (ravageur, milieu basculé, savoirs de
  //                 milieu, effets temporaires, facteurs, diversité, bonus permanents, saison). Su : sève par seconde d'UN pied effectif
  //                 de cette espèce, tout compris : S = effectif × Su. C'est ce que lisent la fiche d'une espèce et le « Meilleur choix ».
  // Options :
  //   detail : ajoute parEspece (plus lent : à ne pas demander à chaque tic) ;
  //   animauxHorsMilieu : ÉCART HISTORIQUE de tools/parties.js, reproduit tel quel. Les animaux y ignorent les savoirs de milieu
  //     (« humus_vivant », « haies ») et le milieu basculé, alors que le jeu les leur applique. Le jeu ne passe jamais cette option.
  function production(cat, e, facteurs, options) {
    const O = options || {}, ouv = prodOuverts(cat, e), h = prodDiversite(cat, e, ouv), T = cat.tous, nB = cat.milieux.length;
    const pr = e.presents, ac = e.achetes || {}, deg = e.degrades || {}, ef = e.effets || {}, rav = e.ravageur || null;
    const seuils = prodSait(e, 'seuils'), resil = prodSait(e, 'resilience'), agrof = prodSait(e, 'agroforesterie');
    // rendement des pieds présents d'office et force des paliers (voir effCount), recul des seuils de concentration
    const w = seuils ? SKILL.sauvages : 0, ms = resil ? SKILL.palier : 0, recul = seuils ? SKILL.seuils : 0;
    const coup = 1 - PEST.hit * (resil ? SKILL.resilience : 1);
    const hvK = prodSait(e, 'humus_vivant') ? SKILL.humus_vivant : 1, lisK = prodSait(e, 'haies') ? SKILL.lisieres : 1;
    const fS = prodFacteurs(cat, facteurs, 'seve'), fA = prodFacteurs(cat, facteurs, 'recoltes'), fC = prodFacteurs(cat, facteurs, 'emerveillement'), fR = prodFacteurs(cat, facteurs, 'regulation');
    // par milieu : savoirs de milieu, milieu basculé, effet temporaire
    const HV = [], DG = [], BM = [], mS = [], mA = [], mC = [], mR = [], mN = [];
    for (let b = 0; b < nB; b++) {
      const id = cat.milieux[b];
      HV[b] = (cat.hv[b] ? hvK : 1) * (cat.lis[b] ? lisK : 1); DG[b] = deg[id] ? TIP.hit : 1; BM[b] = ef[id] || 1;
      mS[b] = 0; mA[b] = 0; mC[b] = 0; mR[b] = 0; mN[b] = 0;
    }
    const D0 = O.detail ? {} : null, hors = !!O.animauxHorsMilieu;
    let s = 0, a = 0, c = 0, r = 0, n = 0, kinds = 0;
    for (let i = 0; i < T.length; i++) {
      const o = T[i], b = o.bi; if (!ouv[b]) continue;
      const raw = pr[o.id] || 0;
      let k = raw, pen = 1;
      if (o.plante) {
        k = effCount(raw, ac[o.id] || 0, w, ms);
        pen = penalty((h.share[o.id] || 0) - recul);
        if (raw > 0) kinds++;
      }
      const pest = rav === o.id ? coup : 1, libre = hors && !o.plante, hv = libre ? 1 : HV[b], dg = libre ? 1 : DG[b];
      const agro = agrof && o.ligneux ? SKILL.agroforesterie : 1;
      const xs = k * o.y * pen * pest * hv * dg * (fS ? fS[b] : 1) * BM[b];
      const xa = k * o.A * o.t / 60 * AF * pen * pest * agro * dg * (fA ? fA[b] : 1);
      const xc = k * o.C * o.t / 60 * EMERV_K * (fC ? fC[b] : 1);
      const xr = raw * o.R * (fR ? fR[b] : 1);
      s += xs; a += xa; c += xc; r += xr; n += raw;
      mS[b] += xs; mA[b] += xa; mC[b] += xc; mR[b] += xr; mN[b] += raw;
      if (D0) D0[o.id] = { presents: raw, effectif: k, part: o.plante ? h.share[o.id] || 0 : 0, penalite: pen, S: xs, A: xa, C: xc, Su: o.y * pen * pest * hv * dg * (fS ? fS[b] : 1) * BM[b] };
    }
    const coll = (e.collection || 0) * (prodSait(e, 'grand_herbier') ? SKILL.grand_herbier : 1);
    const sci = prodSait(e, 'sciences') ? SKILL.sciences * (e.animauxVus || 0) : 0;
    const myco = prodSait(e, 'mycorhize') ? SKILL.mycorhize * kinds : 0;
    const R = n ? Math.min(100, r / n * 20 * (1 - Math.max(0, h.max - DOM[0]))) : 0;
    const stab = prodSait(e, 'auxiliaires') ? SKILL.stabilite * R : 0;
    const perm = (1 + coll + sci + myco + stab + (e.terreau || 0) * TERREAU + (e.mythes || 0)) * (1 + (e.humus || 0) * HUMUS_BONUS);
    const sai = e.saison ? SAISON_ID[e.saison] || {} : {};
    const kA = (prodSait(e, 'recolte') ? SKILL.recolte : 1), kC = (prodSait(e, 'carnet') ? SKILL.emerveillement : 1);
    const res = { S: s * h.mult * perm, A: a * h.mult * kA * (sai.rec || 1), C: c * h.mult * (sai.emerv || 1) * kC, R, perm, h,
      brut: { S: s, A: a, C: c }, global: { S: h.mult * perm, A: h.mult * kA * (sai.rec || 1), C: h.mult * (sai.emerv || 1) * kC }, parMilieu: {}, pieds: n, especes: kinds };
    for (let b = 0; b < nB; b++) if (ouv[b]) res.parMilieu[cat.milieux[b]] = { S: mS[b] * h.mult * perm, A: mA[b] * h.mult * kA * (sai.rec || 1), C: mC[b] * h.mult * (sai.emerv || 1) * kC, R: mR[b], pieds: mN[b] };
    if (D0) { for (const id in D0) { const x = D0[id]; x.S = x.S * h.mult * perm; x.A = x.A * h.mult * kA * (sai.rec || 1); x.C = x.C * h.mult * (sai.emerv || 1) * kC; x.Su = x.Su * h.mult * perm; } res.parEspece = D0; }
    return res;
  }
  root.SYLVE_ECO = { TIER, PROJ, START, yieldS, baseCost, costOf, penalty, WILD, MILES, MS, level, nextMile, effCount, AF, CAP,
    HUMUS_K, HUMUS_BONUS, RENEW_AT, humusFor, WOODY, cover, DOM, SEASON_T, SEASONS, seasonAt, RAR, RENC, ENC, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY,
    AGR, agrPlantations, agrRepartition, agrEquilibre, agrNote, agrPoids, agrAn, agrProvisoire, agrMemoire,
    agrHorloge, agrBorne, agrSousPas, agrAbsence, agrTic, agrAnnee, agrAccueil, agrPays,
    CARTE, carteLongueur, carteVoisins, carteAval, carteAmont, carteOrdre, carteAir, carteControle,
    DOMAINE, DOMAINE_2, domVersion, domSepare, domReunit, domAge, domPlace, domCritiques, domJetonFaute, domNeuf, domRepare, domSocle, domRang, domEtatMilieu, domPire, domTravail, domRendement, domFlux, domCibles, domGardes, domCompte, domHameau, domPlafond, domPiliers, domLisse, domFertilite, domFacteur, domFacteurs,
    domRecoit, domAlgues, domAvance, domCroissance, domAgir, domGrandeurs, domPrevoir, domApercu, domCausesCharge,
    FONCIER, foncierOuvert, foncierNeuf, foncierDispo, foncierRef, foncierNb, foncierNote, foncierDon, fonPrixOuvrage, fonPrixParcelle, foncierEffets, foncierActionRefus, parcTravail, parcFlux, parcRendement, parcBonus, parcArpents, parcCritiques, foncierSerre, foncierRepare,
    ACC, accNeuf, accA, accActif, accTient, accK, accImpose, accDemarre, accRecoit, accRepare,
    MYTHES, MYTHE_IDS, mythePret, mythePrix, mytheCherche, mytheExplosion, mytheEffets, mytheBonus, IDEES, IDEE_ARBRE, ideesActives, ideesEffets, ideesFacteurs,
    EMERV_K, HV_MILIEUX, LISIERES, FACTEUR_MAX, prodPresents, prodCatalogue, prodSante, production };
})(typeof window !== 'undefined' ? window : globalThis);
