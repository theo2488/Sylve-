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
    const perm = (1 + coll + sci + myco + stab + (e.terreau || 0) * TERREAU) * (1 + (e.humus || 0) * HUMUS_BONUS);
    const sai = e.saison ? SAISON_ID[e.saison] || {} : {};
    const kA = (prodSait(e, 'recolte') ? SKILL.recolte : 1), kC = (prodSait(e, 'carnet') ? SKILL.emerveillement : 1);
    const res = { S: s * h.mult * perm, A: a * h.mult * kA * (sai.rec || 1), C: c * h.mult * (sai.emerv || 1) * kC, R, perm, h,
      brut: { S: s, A: a, C: c }, global: { S: h.mult * perm, A: h.mult * kA * (sai.rec || 1), C: h.mult * (sai.emerv || 1) * kC }, parMilieu: {}, pieds: n, especes: kinds };
    for (let b = 0; b < nB; b++) if (ouv[b]) res.parMilieu[cat.milieux[b]] = { S: mS[b] * h.mult * perm, A: mA[b] * h.mult * kA * (sai.rec || 1), C: mC[b] * h.mult * (sai.emerv || 1) * kC, R: mR[b], pieds: mN[b] };
    if (D0) { for (const id in D0) { const x = D0[id]; x.S = x.S * h.mult * perm; x.A = x.A * h.mult * kA * (sai.rec || 1); x.C = x.C * h.mult * (sai.emerv || 1) * kC; x.Su = x.Su * h.mult * perm; } res.parEspece = D0; }
    return res;
  }
  root.SYLVE_ECO = { TIER, PROJ, START, yieldS, baseCost, costOf, penalty, WILD, MILES, MS, level, nextMile, effCount, AF, CAP,
    HUMUS_K, HUMUS_BONUS, RENEW_AT, humusFor, WOODY, cover, DOM, SEASON_T, SEASONS, seasonAt, RAR, ENC, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY,
    AGR, agrPlantations, agrRepartition, agrEquilibre, agrNote, agrPoids, agrAn, agrProvisoire, agrMemoire,
    agrHorloge, agrBorne, agrSousPas, agrAbsence, agrTic, agrAnnee, agrAccueil, agrPays,
    CARTE, carteLongueur, carteVoisins, carteAval, carteAmont, carteOrdre, carteAir, carteControle,
    EMERV_K, HV_MILIEUX, LISIERES, FACTEUR_MAX, prodPresents, prodCatalogue, prodSante, production };
})(typeof window !== 'undefined' ? window : globalThis);
