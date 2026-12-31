// Données de Sylve : biomes, plantes, animaux.
// Scores A/R/S/C de 0 à 5 : Approvisionnement, Régulation, Soutien, Culturel.
// Valeurs de jeu = exemples de prototype.
window.SYLVE = {
  services: [
    { k: 'S', nom: 'Soutien', res: 'Sève', col: '#3f9d3c' },
    { k: 'A', nom: 'Approvisionnement', res: 'Récoltes', col: '#e8892a' },
    { k: 'R', nom: 'Régulation', res: 'Équilibre', col: '#2b93d1' },
    { k: 'C', nom: 'Culturel', res: 'Émerveillement', col: '#9b5fd6' }
  ],

  biomes: [
    { id: 'friche', nom: 'Friche', A: 1, R: 2, S: 3, C: 1, signe: 'Formation du sol',
      contre: 'Aucune (milieu de départ)',
      eco: "Un sol nu que colonisent les espèces pionnières : mousses, légumineuses et plantes rudérales. Elles fabriquent le premier humus et préparent l'arrivée des autres milieux." },
    { id: 'prairie', nom: 'Prairie fleurie', A: 4, R: 3, S: 3, C: 2, signe: 'Fourrage et pollinisation',
      contre: 'Érosion',
      eco: "Les graminées tiennent le sol avec un réseau dense de racines, et les fleurs nourrissent bourdons et papillons. Une prairie diversifiée produit plus et résiste mieux à la sécheresse qu'une prairie à une seule espèce." },
    { id: 'mare', nom: 'Mare', A: 1, R: 5, S: 3, C: 4, signe: "Épuration de l'eau",
      contre: 'Sécheresse',
      eco: "Les plantes de berge filtrent l'eau et retiennent les nutriments en excès. Une mare accueille amphibiens, libellules et oiseaux, et garde de l'humidité quand tout s'assèche." },
    { id: 'bocage', nom: 'Bocage et haies', A: 3, R: 4, S: 4, C: 3, signe: 'Multiservice, brise-vent',
      contre: 'Ravageurs, grâce aux auxiliaires',
      eco: "Les haies coupent le vent, freinent le ruissellement et servent de couloir à la faune. Elles abritent mésanges, hérissons et coccinelles, qui mangent chenilles, limaces et pucerons." },
    { id: 'foret', nom: 'Forêt tempérée', A: 3, R: 5, S: 5, C: 4, signe: 'Stock de carbone, habitat',
      contre: 'Canicule (ombre et fraîcheur)',
      eco: "Les arbres stockent du carbone pendant des siècles et rafraîchissent l'air sous leur couvert. Le bois mort et la litière nourrissent une foule d'insectes et de champignons." },
    { id: 'ripisylve', nom: 'Ripisylve', A: 3, R: 5, S: 4, C: 3, signe: 'Tenue des berges',
      contre: 'Crue',
      eco: "La forêt du bord de rivière fixe les berges avec ses racines, ombrage l'eau et ralentit les crues. Elle filtre aussi ce qui ruisselle des terres voisines." },
    { id: 'tourbiere', nom: 'Tourbière', A: 1, R: 5, S: 5, C: 3, signe: 'Stock de carbone millénaire',
      contre: 'Toutes : elle amortit les chocs',
      eco: "Gorgée d'eau, la tourbe se décompose à peine et accumule le carbone pendant des milliers d'années. Les tourbières couvrent environ 3 % des terres et stockent deux fois plus de carbone que toutes les forêts du monde (PNUE)." },
    { id: 'marais', nom: 'Marais saumâtre', A: 2, R: 5, S: 5, C: 4, signe: 'Carbone bleu, nourricerie',
      contre: 'Tempête et submersion marine',
      eco: "Là où l'eau douce rencontre l'eau de mer, les plantes du marais retiennent les vases et y enfouissent du carbone : c'est le « carbone bleu ». Dans ces sols salés et pauvres en oxygène, la matière végétale se décompose mal. En baie de l'Aiguillon, les prés salés voisins captent en moyenne 9 tonnes de CO2 par hectare et par an (La Rochelle Université, 2025)." },
    { id: 'montagne', nom: 'Montagne', A: 3, R: 4, S: 3, C: 4, signe: 'Protection contre les chutes de pierres',
      contre: 'Avalanche, glissement de terrain',
      eco: "Les forêts de pente retiennent la neige et les pierres. Plus haut, les pelouses d'altitude abritent une flore adaptée au froid, souvent rare et protégée." }
  ],

  plantes: [
    // Friche
    { id: 'polytric', nom: 'Polytric commun', latin: 'Polytrichum commune', biome: 'friche', A: 0, R: 2, S: 4, C: 1,
      eco: "Mousse pionnière des sols acides et humides. Ses tapis retiennent l'eau et stabilisent le sol nu." },
    { id: 'trefle', nom: 'Trèfle blanc', latin: 'Trifolium repens', biome: 'friche', A: 2, R: 2, S: 4, C: 1,
      eco: "Fixe l'azote de l'air grâce aux bactéries logées dans les nodosités de ses racines, et enrichit le sol pour ses voisines." },
    { id: 'pissenlit', nom: 'Pissenlit', latin: 'Taraxacum officinale', biome: 'friche', A: 2, R: 3, S: 1, C: 2,
      eco: "Fleurit tôt au printemps et offre pollen et nectar aux premiers insectes de l'année." },
    { id: 'ortie', nom: 'Ortie dioïque', latin: 'Urtica dioica', biome: 'friche', A: 3, R: 1, S: 3, C: 1,
      eco: "Plante hôte des chenilles du Paon-du-jour et du Vulcain. Elle signale un sol riche en azote." },
    // Prairie
    { id: 'dactyle', nom: 'Dactyle aggloméré', latin: 'Dactylis glomerata', biome: 'prairie', A: 4, R: 3, S: 3, C: 1,
      eco: "Graminée fourragère aux touffes denses : ses racines fasciculées tiennent le sol face à l'érosion." },
    { id: 'luzerne', nom: 'Luzerne', latin: 'Medicago sativa', biome: 'prairie', A: 4, R: 3, S: 4, C: 1,
      eco: "Fixe l'azote et plonge ses racines à plusieurs mètres de profondeur, ce qui l'aide à traverser les sécheresses.", sensible: 'Fusariose (champignon du sol)' },
    { id: 'sauge', nom: 'Sauge des prés', latin: 'Salvia pratensis', biome: 'prairie', A: 1, R: 4, S: 2, C: 3,
      eco: "Ses étamines basculent comme un levier et déposent le pollen sur le dos des bourdons qui butinent." },
    { id: 'marguerite', nom: 'Marguerite', latin: 'Leucanthemum vulgare', biome: 'prairie', A: 1, R: 3, S: 2, C: 3,
      eco: "Son capitule ouvert est accessible à une grande variété d'insectes, des mouches aux coléoptères." },
    { id: 'coquelicot', nom: 'Coquelicot', latin: 'Papaver rhoeas', biome: 'prairie', A: 1, R: 2, S: 1, C: 4,
      eco: "Plante des moissons. Ses graines peuvent rester des décennies dans le sol avant de germer quand on le retourne." },
    // Mare
    { id: 'roseau', nom: 'Roseau commun', latin: 'Phragmites australis', biome: 'mare', A: 2, R: 5, S: 3, C: 2,
      eco: "Les roselières filtrent l'eau : on les utilise en phytoépuration pour traiter les eaux usées." },
    { id: 'iris', nom: 'Iris des marais', latin: 'Iris pseudacorus', biome: 'mare', A: 1, R: 4, S: 2, C: 4,
      eco: "Absorbe les nutriments en excès dans l'eau et offre une floraison jaune spectaculaire en mai et juin." },
    { id: 'massette', nom: 'Massette', latin: 'Typha latifolia', biome: 'mare', A: 2, R: 4, S: 3, C: 1,
      eco: "Ses rhizomes stabilisent les berges et ses peuplements abritent les oiseaux d'eau." },
    { id: 'nenuphar', nom: 'Nénuphar blanc', latin: 'Nymphaea alba', biome: 'mare', A: 0, R: 2, S: 3, C: 5,
      eco: "Ses feuilles flottantes ombragent l'eau, limitent son réchauffement et servent de reposoir aux libellules et aux grenouilles." },
    // Bocage
    { id: 'aubepine', nom: 'Aubépine', latin: 'Crataegus monogyna', biome: 'bocage', A: 2, R: 4, S: 4, C: 3,
      eco: "Floraison mellifère au printemps, puis des baies rouges, les cenelles, qui nourrissent les oiseaux en hiver.", sensible: 'Feu bactérien' },
    { id: 'noisetier', nom: 'Noisetier', latin: 'Corylus avellana', biome: 'bocage', A: 4, R: 3, S: 3, C: 2,
      eco: "Ses chatons libèrent du pollen dès la fin de l'hiver, et ses noisettes nourrissent écureuils, geais et humains." },
    { id: 'sureau', nom: 'Sureau noir', latin: 'Sambucus nigra', biome: 'bocage', A: 3, R: 3, S: 3, C: 3,
      eco: "Ses fleurs parfumées se cuisinent, et ses baies se consomment cuites. Elles attirent aussi de nombreux oiseaux." },
    { id: 'prunellier', nom: 'Prunellier', latin: 'Prunus spinosa', biome: 'bocage', A: 2, R: 3, S: 4, C: 2,
      eco: "Haie épineuse où les oiseaux nichent à l'abri des prédateurs. Ses prunelles sont meilleures après les premières gelées." },
    // Forêt
    { id: 'chene', nom: 'Chêne pédonculé', latin: 'Quercus robur', biome: 'foret', A: 3, R: 5, S: 5, C: 4,
      eco: "L'un des arbres européens qui abritent le plus d'espèces d'insectes. Il stocke du carbone pendant plusieurs siècles.", sensible: 'Processionnaire du chêne' },
    { id: 'hetre', nom: 'Hêtre', latin: 'Fagus sylvatica', biome: 'foret', A: 4, R: 4, S: 3, C: 4,
      eco: "Son ombre dense façonne les hêtraies, où peu de plantes poussent au sol en été. Son bois est très utilisé." },
    { id: 'lierre', nom: 'Lierre grimpant', latin: 'Hedera helix', biome: 'foret', A: 0, R: 4, S: 3, C: 1,
      eco: "Il fleurit en automne et offre l'une des dernières sources de nectar de l'année. Ce n'est pas un parasite : il s'accroche, sans se nourrir de l'arbre." },
    { id: 'ail', nom: 'Ail des ours', latin: 'Allium ursinum', biome: 'foret', A: 3, R: 1, S: 1, C: 3,
      eco: "Il tapisse les sous-bois frais au printemps. Ses feuilles se mangent, mais on peut les confondre avec celles du muguet ou du colchique, qui sont toxiques." },
    // Ripisylve
    { id: 'saule', nom: 'Saule blanc', latin: 'Salix alba', biome: 'ripisylve', A: 3, R: 5, S: 3, C: 3,
      eco: "Ses racines tiennent les berges. Son écorce contient de la salicine, et ses rameaux souples servent à la vannerie.", sensible: 'Chrysomèle du saule' },
    { id: 'aulne', nom: 'Aulne glutineux', latin: 'Alnus glutinosa', biome: 'ripisylve', A: 2, R: 5, S: 4, C: 2,
      eco: "Il fixe l'azote grâce à une bactérie de ses racines (Frankia) et supporte les sols gorgés d'eau." },
    { id: 'peuplier', nom: 'Peuplier noir', latin: 'Populus nigra', biome: 'ripisylve', A: 3, R: 4, S: 3, C: 2,
      eco: "Pionnier des bancs de sable et de galets des rivières. Il est devenu rare à l'état sauvage." },
    { id: 'reine', nom: 'Reine-des-prés', latin: 'Filipendula ulmaria', biome: 'ripisylve', A: 2, R: 2, S: 2, C: 4,
      eco: "Elle contient des dérivés salicylés. Son ancien nom, Spiraea, a donné le mot « aspirine »." },
    // Montagne
    { id: 'sapin', nom: 'Sapin pectiné', latin: 'Abies alba', biome: 'montagne', A: 4, R: 5, S: 3, C: 3,
      eco: "Il forme des forêts de protection qui retiennent la neige et les pierres sur les pentes.", sensible: 'Scolytes' },
    { id: 'myrtille', nom: 'Myrtille', latin: 'Vaccinium myrtillus', biome: 'montagne', A: 4, R: 2, S: 3, C: 3,
      eco: "Elle couvre les sous-bois acides. Ses baies nourrissent les oiseaux, les mammifères et les cueilleurs." },
    { id: 'gentiane', nom: 'Gentiane jaune', latin: 'Gentiana lutea', biome: 'montagne', A: 3, R: 1, S: 1, C: 4,
      eco: "Elle peut vivre plus de cinquante ans. Sa racine sert aux liqueurs, et sa cueillette est réglementée." },
    { id: 'arnica', nom: 'Arnica', latin: 'Arnica montana', biome: 'montagne', A: 3, R: 1, S: 1, C: 4,
      eco: "Plante médicinale des prairies d'altitude acides, dont la cueillette est réglementée." },
    // Tourbière
    { id: 'sphaigne', nom: 'Sphaigne', latin: 'Sphagnum spp.', biome: 'tourbiere', A: 0, R: 5, S: 5, C: 2,
      eco: "Elle retient jusqu'à une vingtaine de fois son poids en eau et construit la tourbe, couche après couche." },
    { id: 'linaigrette', nom: 'Linaigrette', latin: 'Eriophorum angustifolium', biome: 'tourbiere', A: 0, R: 3, S: 3, C: 4,
      eco: "Ses houppes blanches et cotonneuses signalent les tourbières de loin." },
    { id: 'canneberge', nom: 'Canneberge', latin: 'Vaccinium oxycoccos', biome: 'tourbiere', A: 3, R: 2, S: 2, C: 3,
      eco: "Petite baie sauvage qui rampe sur les sphaignes. Elle diffère de la canneberge cultivée d'Amérique." },
    { id: 'drosera', nom: 'Droséra', latin: 'Drosera rotundifolia', biome: 'tourbiere', A: 0, R: 1, S: 1, C: 5,
      eco: "Plante carnivore protégée en France. Ses poils gluants capturent des insectes, ce qui compense la pauvreté du sol en azote." },
    // Marais saumâtre, de l'eau la moins salée à la plus salée
    { id: 'scirpe', nom: 'Scirpe maritime', latin: 'Bolboschoenus maritimus', biome: 'marais', A: 1, R: 5, S: 4, C: 2,
      eco: "Plante typique des eaux saumâtres. Ses touffes serrées bordent les chenaux et les mares du marais, entre la roselière d'eau douce et les plantes du sel." },
    { id: 'obione', nom: 'Obione faux-pourpier', latin: 'Halimione portulacoides', biome: 'marais', A: 1, R: 5, S: 5, C: 1,
      eco: "Petit arbrisseau argenté des prés salés, installé surtout au bord des chenaux. Ses feuilles épaisses et ses tiges qui s'enracinent retiennent les sédiments." },
    { id: 'salicorne', nom: "Salicorne d'Europe", latin: 'Salicornia europaea', biome: 'marais', A: 4, R: 3, S: 3, C: 4,
      eco: "Plante charnue et comestible des vases salées. Elle fait partie des espèces qui poussent les premières là où la mer revient, et rougit à l'automne." },
    { id: 'limonium', nom: 'Lilas de mer', latin: 'Limonium vulgare', biome: 'marais', A: 0, R: 3, S: 2, C: 5,
      eco: "Aussi appelé statice ou saladelle commune. En été, ses panicules violettes colorent les prés salés de la façade atlantique." }
  ],

  animaux: [
    { id: 'machaon', nom: 'Machaon', latin: 'Papilio machaon', biome: 'prairie', rarete: 'Rare', A: 0, R: 3, S: 1, C: 5,
      eco: "Grand papillon dont la chenille vit sur la carotte sauvage et le fenouil. L'adulte butine les fleurs des prairies.", role: 'Prairie +40 % pendant 10 min et 10 min d’Émerveillement.' },
    { id: 'bourdon', nom: 'Bourdon terrestre', latin: 'Bombus terrestris', biome: 'prairie', rarete: 'Commune', A: 1, R: 5, S: 1, C: 3,
      eco: "Il vole même par temps frais grâce à sa fourrure, ce qui en fait un pollinisateur précieux au début du printemps.", role: 'Prairie +15 % pendant 5 min.' },
    { id: 'libellule', nom: 'Anax empereur', latin: 'Anax imperator', biome: 'mare', rarete: 'Peu commune', A: 0, R: 4, S: 1, C: 4,
      eco: "Larve aquatique puis adulte, elle chasse d'autres insectes, dont les moustiques.", role: 'Mare +25 % pendant 10 min.' },
    { id: 'grenouille', nom: 'Grenouille verte', latin: 'Pelophylax kl. esculentus', biome: 'mare', rarete: 'Commune', A: 0, R: 3, S: 2, C: 3,
      eco: "Elle consomme de nombreux insectes autour de la mare, et sert elle-même de proie aux hérons et aux couleuvres.", role: 'Mare +15 % pendant 5 min.' },
    { id: 'herisson', nom: "Hérisson d'Europe", latin: 'Erinaceus europaeus', biome: 'bocage', rarete: 'Peu commune', A: 0, R: 4, S: 2, C: 4,
      eco: "Il chasse la nuit les limaces, les escargots et les insectes. Il a besoin de haies et de passages entre les jardins.", role: 'Friche et prairie +25 % pendant 10 min.' },
    { id: 'mesange', nom: 'Mésange charbonnière', latin: 'Parus major', biome: 'bocage', rarete: 'Commune', A: 0, R: 4, S: 1, C: 4,
      eco: "Elle nourrit ses petits de milliers de chenilles. Elle consomme aussi des chenilles processionnaires : on installe des nichoirs pour l'attirer contre ces ravageurs.", role: 'Haie et forêt +10 % pendant 5 min.' },
    { id: 'chevreuil', nom: 'Chevreuil', latin: 'Capreolus capreolus', biome: 'foret', rarete: 'Épique', A: 1, R: 2, S: 3, C: 4,
      eco: "Il disperse des graines en se déplaçant. Trop nombreux, il broute les jeunes arbres et freine la régénération de la forêt.", role: '5 jeunes pieds plantés dans chaque milieu, parmi les espèces les plus rares.' },
    { id: 'lynx', nom: 'Lynx boréal', latin: 'Lynx lynx', biome: 'foret', rarete: 'Légendaire', A: 0, R: 5, S: 1, C: 5,
      eco: "Seul grand félin sauvage de l'Hexagone, il chasse surtout des chevreuils et des chamois, à l'affût. Revenu dans les Vosges après des lâchers entre 1983 et 1993, il en avait presque disparu en 2016. Il y est de retour, mais il reste en danger : les collisions routières et les destructions illégales sont ses premières menaces.", role: 'Forêt et montagne +60 % pendant 15 min et 20 min d’Émerveillement. Il ne se montre dans la forêt qu’après ta première rencontre.' },
    { id: 'paon', nom: "Paon-du-jour", latin: 'Aglais io', biome: 'friche', rarete: 'Commune', A: 0, R: 3, S: 1, C: 4,
      eco: "Ses chenilles noires vivent en groupe sur l'ortie. L'adulte passe l'hiver à l'abri et vole dès les premiers beaux jours." },
    { id: 'chardonneret', nom: "Chardonneret élégant", latin: 'Carduelis carduelis', biome: 'friche', rarete: 'Peu commune', A: 0, R: 3, S: 1, C: 5,
      eco: "Son bec fin extrait les graines des chardons et des cardères. Les friches et leurs herbes hautes le nourrissent." },
    { id: 'azure', nom: "Azuré commun", latin: 'Polyommatus icarus', biome: 'prairie', rarete: 'Commune', A: 0, R: 3, S: 1, C: 4,
      eco: "Petit papillon dont le mâle a le dessus des ailes bleu. Sa chenille vit sur des légumineuses comme le lotier et le trèfle." },
    { id: 'crapaud', nom: "Crapaud commun", latin: 'Bufo bufo', biome: 'mare', rarete: 'Commune', A: 0, R: 4, S: 2, C: 2,
      eco: "À la fin de l'hiver, il rejoint à pied la mare où il se reproduit. Le reste de l'année, il chasse insectes et limaces à terre." },
    { id: 'rougegorge', nom: "Rougegorge familier", latin: 'Erithacus rubecula', biome: 'bocage', rarete: 'Commune', A: 0, R: 3, S: 1, C: 5,
      eco: "Il défend son territoire en chantant, même en hiver. Il cherche insectes et vers au pied des haies." },
    { id: 'pic', nom: "Pic épeiche", latin: 'Dendrocopos major', biome: 'foret', rarete: 'Peu commune', A: 0, R: 4, S: 3, C: 3,
      eco: "Il creuse sa loge dans les troncs. Une fois abandonnée, elle sert à d'autres oiseaux, comme les mésanges et les sittelles." },
    { id: 'cerf', nom: "Cerf élaphe", latin: 'Cervus elaphus', biome: 'foret', rarete: 'Rare', A: 1, R: 2, S: 3, C: 5,
      eco: "Le mâle perd ses bois chaque année et les refait. À la fin de l'été et au début de l'automne, son brame résonne en forêt." },
    { id: 'martin', nom: "Martin-pêcheur d’Europe", latin: 'Alcedo atthis', biome: 'ripisylve', rarete: 'Rare', A: 0, R: 3, S: 1, C: 5,
      eco: "Il plonge depuis un perchoir pour attraper de petits poissons, et creuse son terrier dans les berges abruptes." },
    { id: 'calopteryx', nom: "Caloptéryx éclatant", latin: 'Calopteryx splendens', biome: 'ripisylve', rarete: 'Peu commune', A: 0, R: 3, S: 1, C: 4,
      eco: "Demoiselle des eaux courantes ensoleillées. Le mâle a le corps bleu métallique et une large tache sombre sur chaque aile." },
    { id: 'rousse', nom: "Grenouille rousse", latin: 'Rana temporaria', biome: 'tourbiere', rarete: 'Peu commune', A: 0, R: 3, S: 2, C: 3,
      eco: "Elle pond très tôt dans l'année, en amas gélatineux dans les eaux peu profondes. On la trouve aussi en montagne." },
    { id: 'nacre', nom: "Nacré de la canneberge", latin: 'Boloria aquilonaris', biome: 'tourbiere', rarete: 'Épique', A: 0, R: 3, S: 1, C: 5,
      eco: "Papillon des tourbières : sa chenille se nourrit de la canneberge. L'assèchement des tourbières le menace." },
    { id: 'chamois', nom: "Chamois", latin: 'Rupicapra rupicapra', biome: 'montagne', rarete: 'Rare', A: 1, R: 2, S: 3, C: 4,
      eco: "Ses sabots souples accrochent la roche des pentes raides. Les jeunes naissent au printemps." },
    { id: 'apollon', nom: "Apollon", latin: 'Parnassius apollo', biome: 'montagne', rarete: 'Épique', A: 0, R: 3, S: 1, C: 5,
      eco: "Grand papillon blanc de montagne. Sa chenille se nourrit d'orpins et de joubarbes. L'espèce est protégée en France." },
    { id: 'pelodyte', nom: "Pélodyte ponctué", latin: 'Pelodytes punctatus', biome: 'marais', rarete: 'Peu commune', A: 0, R: 3, S: 2, C: 3,
      eco: "Petit amphibien svelte de 3 à 5 cm, à la pupille verticale. Discret, il s'abrite sous la végétation et fréquente aussi les marais saumâtres." },
    { id: 'avocette', nom: "Avocette élégante", latin: 'Recurvirostra avosetta', biome: 'marais', rarete: 'Rare', A: 0, R: 2, S: 2, C: 5,
      eco: "Elle balance son bec retroussé de droite et de gauche dans l'eau et la vase pour trouver au toucher petits crustacés, vers et insectes." },
    { id: 'leste', nom: "Leste à grands stigmas", latin: 'Lestes macrostigma', biome: 'marais', rarete: 'Épique', A: 0, R: 3, S: 1, C: 5,
      eco: "Demoiselle vert métallique poudrée de bleu, classée « en danger ». Elle a été redécouverte en 2023 dans le marais de Tasdon, à La Rochelle, après sa restauration." }
  ]
};

// Références taxonomiques vérifiées (TAXREF, publié par le MNHN et l'OFB, via GBIF, consulté le 19 décembre 2026) :
// id : [cd_nom de l'INPN, clé GBIF, famille, nom scientifique complet].
window.SYLVE.ref = {
  polytric: [3864, 2683084, 'Polytrichaceae', 'Polytrichum commune Hedw., 1801'],
  trefle: [127454, 5358748, 'Fabaceae', 'Trifolium repens L., 1753'],
  pissenlit: [125677, 5394163, 'Asteraceae', 'Taraxacum officinale Weber ex F.H.Wigg., 1780'],
  ortie: [128268, 7960979, 'Urticaceae', 'Urtica dioica L., 1753'],
  dactyle: [94207, 2705308, 'Poaceae', 'Dactylis glomerata L., 1753'],
  luzerne: [107711, 9151957, 'Fabaceae', 'Medicago sativa L., 1753'],
  sauge: [120685, 2927007, 'Lamiaceae', 'Salvia pratensis L., 1753'],
  marguerite: [105817, 8848598, 'Asteraceae', 'Leucanthemum vulgare Lam., 1779'],
  coquelicot: [112355, 2888443, 'Papaveraceae', 'Papaver rhoeas L., 1753'],
  roseau: [113260, 5290149, 'Poaceae', 'Phragmites australis (Cav.) Trin. ex Steud., 1840'],
  iris: [103772, 5298231, 'Iridaceae', 'Iris pseudacorus L., 1753'],
  massette: [128077, 5289423, 'Typhaceae', 'Typha latifolia L., 1753'],
  nenuphar: [109750, 2882437, 'Nymphaeaceae', 'Nymphaea alba L., 1753'],
  aubepine: [92876, 9220780, 'Rosaceae', 'Crataegus monogyna Jacq., 1775'],
  noisetier: [92606, 2875979, 'Betulaceae', 'Corylus avellana L., 1753'],
  sureau: [120717, 2888728, 'Viburnaceae', 'Sambucus nigra L., 1753'],
  prunellier: [116142, 3023221, 'Rosaceae', 'Prunus spinosa L., 1753'],
  chene: [116759, 2878688, 'Fagaceae', 'Quercus robur L., 1753'],
  hetre: [97947, 2882316, 'Fagaceae', 'Fagus sylvatica L., 1753'],
  lierre: [100787, 8351737, 'Araliaceae', 'Hedera helix L., 1753'],
  ail: [81541, 2857601, 'Amaryllidaceae', 'Allium ursinum L., 1753'],
  saule: [119915, 5372513, 'Salicaceae', 'Salix alba L., 1753'],
  aulne: [81569, 2876213, 'Betulaceae', 'Alnus glutinosa (L.) Gaertn., 1790'],
  peuplier: [115145, 3040227, 'Salicaceae', 'Populus nigra L., 1753'],
  reine: [98717, 2987999, 'Rosaceae', 'Filipendula ulmaria (L.) Maxim., 1879'],
  sapin: [79319, 2685484, 'Pinaceae', 'Abies alba Mill., 1768'],
  myrtille: [128345, 2882833, 'Ericaceae', 'Vaccinium myrtillus L., 1753'],
  gentiane: [99903, 3170040, 'Gentianaceae', 'Gentiana lutea L., 1753'],
  arnica: [83874, 5405976, 'Asteraceae', 'Arnica montana L., 1753'],
  sphaigne: [197825, 2668958, 'Sphagnaceae', 'Sphagnum L., 1753 (genre)'],
  linaigrette: [96844, 2730127, 'Cyperaceae', 'Eriophorum angustifolium Honck., 1782'],
  canneberge: [128347, 2882940, 'Ericaceae', 'Vaccinium oxycoccos L., 1753'],
  drosera: [95442, 3191030, 'Droseraceae', 'Drosera rotundifolia L., 1753'],
  scirpe: [86131, 2718307, 'Cyperaceae', 'Bolboschoenus maritimus (L.) Palla, 1905'],
  obione: [100719, 3756031, 'Amaranthaceae', 'Halimione portulacoides (L.) Aellen, 1938'],
  salicorne: [119881, 12239479, 'Amaranthaceae', 'Salicornia europaea L., 1753'],
  limonium: [106112, 3082322, 'Plumbaginaceae', 'Limonium vulgare Mill., 1768'],
  pelodyte: [252, 2424293, 'Pelodytidae', 'Pelodytes punctatus (Daudin, 1803)'],
  avocette: [3116, 2480259, 'Recurvirostridae', 'Recurvirostra avosetta Linnaeus, 1758'],
  leste: [65205, 1423981, 'Lestidae', 'Lestes macrostigma (Eversmann, 1836)'],
  machaon: [54468, 8225376, 'Papilionidae', 'Papilio machaon Linnaeus, 1758'],
  bourdon: [53104, 1340503, 'Apidae', 'Bombus terrestris (Linnaeus, 1758)'],
  libellule: [65473, 5051775, 'Aeshnidae', 'Anax imperator Leach, 1815'],
  grenouille: [444440, 5784980, 'Ranidae', 'Pelophylax kl. esculentus (Linnaeus, 1758)'],
  herisson: [60015, 5219616, 'Erinaceidae', 'Erinaceus europaeus Linnaeus, 1758'],
  mesange: [3764, 9705453, 'Paridae', 'Parus major Linnaeus, 1758'],
  chevreuil: [61057, 5220126, 'Cervidae', 'Capreolus capreolus (Linnaeus, 1758)'],
  lynx: [60612, 2435240, 'Felidae', 'Lynx lynx (Linnaeus, 1758)'],
  paon: [608364, 4535827, 'Nymphalidae', 'Aglais io (Linnaeus, 1758)'],
  chardonneret: [4583, 2494686, 'Fringillidae', 'Carduelis carduelis (Linnaeus, 1758)'],
  azure: [54279, 5140214, 'Lycaenidae', 'Polyommatus icarus (Rottemburg, 1775)'],
  crapaud: [259, 5217160, 'Bufonidae', 'Bufo bufo (Linnaeus, 1758)'],
  rougegorge: [4001, 2492462, 'Muscicapidae', 'Erithacus rubecula (Linnaeus, 1758)'],
  pic: [3611, 2477968, 'Picidae', 'Dendrocopos major (Linnaeus, 1758)'],
  cerf: [61000, 2440958, 'Cervidae', 'Cervus elaphus Linnaeus, 1758'],
  martin: [3571, 2475532, 'Alcedinidae', 'Alcedo atthis (Linnaeus, 1758)'],
  calopteryx: [653281, 1427067, 'Calopterygidae', 'Calopteryx splendens (Harris, 1780)'],
  rousse: [351, 2426805, 'Ranidae', 'Rana temporaria Linnaeus, 1758'],
  nacre: [53926, 1912372, 'Nymphalidae', 'Boloria aquilonaris (Stichel, 1908)'],
  chamois: [61119, 5220170, 'Bovidae', 'Rupicapra rupicapra (Linnaeus, 1758)'],
  apollon: [54496, 1938810, 'Papilionidae', 'Parnassius apollo (Linnaeus, 1758)']
};
// marais saumâtre : INPN et GBIF, relevés le 25 décembre 2026 ; faits tirés du livret « Carbone bleu » (LIENSs, La Rochelle Université, 2025) et des fiches de l'INPN
// références des nouveaux animaux : même source, relevées le 25 décembre 2026
// l'effet d'une observation est décrit une seule fois, dans SYLVE_ECO.ENC (js/economy.js)

// ---------- Le domaine (phase agraire, version 1) : textes et faits ----------
// Deux statuts, jamais mêlés :
//   regle : une phrase sur le jeu (« dans le jeu… »). Les nombres du jeu sont dans SYLVE_ECO.DOMAINE (js/economy.js) : ce sont des réglages, sans source.
//   faits : des phrases sur le monde. Chacune a son énoncé (t), sa source (src), son lien (lien) et son niveau de preuve
//           (etude : un résultat mesuré ; synthese : plusieurs études, une statistique ou un cahier des charges ; source : un document de référence).
//           Eux seuls peuvent s'afficher comme une information, toujours avec leur source.
//   sansSource : ce que les notes n'appuient par aucun chiffre ; à dire si la fiche le mentionne, jamais à présenter comme un fait.
// Les liens sont ceux des notes de recherche du 28 décembre 2026, relues par le contrôle scientifique.
window.SYLVE.domaine = {
  niveaux: [null, { nom: 'Premiers foyers' }, { nom: 'Hameau' }, { nom: 'Village' }],
  etats: ['bon', 'moyen', 'médiocre', 'mauvais'],
  familles: {
    trad: { nom: 'Traditionnelle', d: 'Peu de récolte et peu d’achats, beaucoup de bras. Elle dépend de l’état du milieu.' },
    int: { nom: 'Intensive', d: 'Beaucoup de récolte avec peu de bras. Elle remplace une partie des services du milieu par des achats ; elle en dépend moins, mais toujours un peu.' },
    agro: { nom: 'Agroécologique', d: 'Une récolte moyenne à bonne et moins d’achats. Elle demande un savoir, deux années de montée en régime et un milieu en bon état.' }
  },
  jauges: {
    sol: { nom: 'Sol vivant', d: 'Ce que le sol porte de vie et de matière organique. Dans le jeu, il baisse en quelques années et met bien plus longtemps à remonter.' },
    aux: { nom: 'Petite faune utile', d: 'Butineurs et ennemis naturels des ravageurs. Les terres laissées sauvages, ici et chez les voisins, la soutiennent.' },
    eau: { nom: 'Eau', d: 'La quantité d’eau que garde le milieu.' },
    pay: { nom: 'Paysage', d: 'Ce que le lieu offre au regard. Un usage léger et varié le fait monter.' },
    terre: { nom: 'Terre et phosphore', d: 'Ce que l’eau amène des champs : la terre arrachée et le phosphore. Haut : le milieu en reçoit moins qu’il n’en supporte.' },
    azote: { nom: 'Azote', d: 'L’azote qui arrive par l’eau et par l’air. Montré à la mare.' },
    etat: { nom: 'État du milieu', d: 'Pour moitié la plus basse de ses notes, pour moitié leur moyenne.' }
  },
  piliers: {
    soutien: { nom: 'Soutien', d: 'Le Sol vivant des milieux que le hameau garde ouverts.' },
    appro: { nom: 'Approvisionnement', d: 'Les besoins du hameau : assez de Vivres, et assez de produits différents. Produire plus ne le fait pas monter.' },
    regulation: { nom: 'Régulation', d: 'L’eau, la petite faune utile et la charge reçue. Le milieu le plus chargé la plafonne.' },
    culturel: { nom: 'Culturel', d: 'Le paysage, et les produits de terroir au grenier.' },
    etat: { nom: 'État du domaine', d: 'Le plus bas des quatre piliers.' }
  },
  produits: { grain: 'Grain', lait: 'Lait', poisson: 'Poisson' },
  methodes: {
    'friche-trad': { nom: 'Assolement triennal', d: 'Le champ est partagé en trois : une céréale d’hiver, une de printemps, une part au repos pâturée.', faits: [
      { t: 'Le blé tendre rendait environ 8 à 10 quintaux par hectare avant 1850, 14 à 15 vers 1945, plus de 70 vers 1995.', src: 'Académie d’agriculture de France, 2024', lien: 'https://academie-agriculture.fr/sites/default/files/publications/encyclopedie/01.02.r02_rendement_annuel_ble_tendre_2024.pdf', preuve: 'synthese' },
      { t: 'Là où l’assolement était réglé en commun, la jachère regroupée servait de pâturage commun.', src: 'Encyclopædia Universalis, « Assolement »', lien: 'https://www.universalis.fr/encyclopedie/assolement/', preuve: 'source' }],
      sansSource: 'Dans le jeu, l’écart de rendement avec la méthode intensive est resserré pour que l’assolement reste jouable.' },
    'friche-int': { nom: 'Rotation courte, engrais et traitements', d: 'Peu de cultures, des engrais et des produits de traitement. Elle nourrit beaucoup de monde avec peu de bras.', faits: [
      { t: 'En France, les actifs agricoles sont passés de 6,2 millions en 1955 à 970 000 en 2010 ; la production a presque doublé entre 1946 et 1974.', src: 'ministère de l’Agriculture, Centre d’études et de prospective, 2016', lien: 'https://agriculture.gouv.fr/sites/default/files/cep_document_de_travail_11_la_population_paysanne_reperes_historiques0609.pdf', preuve: 'synthese' },
      { t: 'En 2020, sur 145 kg d’azote apportés par hectare, 93 sont repartis dans les récoltes et les fourrages.', src: 'Insee, 2024', lien: 'https://www.insee.fr/fr/statistiques/7728891', preuve: 'synthese' },
      { t: 'Même dans les systèmes à forts intrants, les services rendus par les écosystèmes en azote et en eau expliquent en moyenne environ la moitié de la production, de 29 à 71 % selon les cas.', src: 'INRAE, étude EFESE', lien: 'https://www.inrae.fr/sites/default/files/pdf/etude-efese-resume-en-anglais-1.pdf', preuve: 'synthese' }],
      sansSource: 'Dans le jeu, l’écart entre une bonne et une mauvaise terre est réduit pour l’intensif.' },
    'friche-agro': { nom: 'Rotation longue et légumineuses', d: 'Des cultures plus nombreuses, des légumineuses, un couvert en hiver. Elle récolte un peu moins, mais demande moins d’achats.', faits: [
      { t: 'Le bio produit en moyenne 19 % de moins ; l’écart tombe à 8 ou 9 % avec des rotations longues ou des cultures associées.', src: 'Ponisio et al., 2015', lien: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4286047', preuve: 'synthese' },
      { t: 'Après une légumineuse à graines, le blé gagne 6,5 quintaux par hectare avec 40 kg d’azote en moins, par rapport à un blé qui suit un blé.', src: 'Terres Inovia, 2021', lien: 'https://draaf.grand-est.agriculture.gouv.fr/IMG/pdf/gazote_4-202110-interet_economique_des_legumineuses_sur_la_culture_suivante.pdf', preuve: 'source' }],
      sansSource: 'Dans le jeu, l’écart entre une bonne et une mauvaise terre est accentué pour l’agroécologie.' },
    'prairie-trad': { nom: 'Foin de fauche tardive', d: 'Une seule coupe après la floraison, un petit troupeau, un fromage fait avec le lait de vaches nourries au foin.', faits: [
      { t: 'La fauche tardive se fait vers le 15 juillet, en une seule coupe de 1 à 5 tonnes de matière sèche par hectare.', src: 'Agrobio Bretagne, 2023', lien: 'https://www.agrobio-bretagne.org/voy_content/uploads/2023/12/5_Fiche-tech_fauche-tardive.pdf', preuve: 'source' },
      { t: 'Repousser la première fauche du printemps à l’été enrichit la prairie en plantes et en invertébrés ; la repousser à l’automne appauvrit la flore.', src: 'Humbert et al., 2012', lien: 'https://boris.unibe.ch/16610/1/2047-2382-1-9.pdf', preuve: 'synthese' },
      { t: 'Le cahier des charges du Comté interdit l’ensilage et limite le troupeau à 1,3 unité de gros bétail par hectare de surface fourragère.', src: 'DRAAF Bourgogne-Franche-Comté', lien: 'https://draaf.bourgogne-franche-comte.agriculture.gouv.fr/IMG/pdf/FicheAOPComte_cle81fe31.pdf', preuve: 'source' }],
      sansSource: 'Le rapport de rendement entre les trois méthodes de prairie est une valeur de jeu. Le fromage y est compté comme du lait.' },
    'prairie-int': { nom: 'Ensilage et forte charge', d: 'Une herbe semée et fertilisée, coupée tôt et souvent, pour un grand troupeau.', faits: [
      { t: 'L’agriculture émet 96 % de l’ammoniac français en 2024, surtout par les engrais et les déjections.', src: 'service statistique du ministère de l’Écologie (SDES), 2025', lien: 'https://www.statistiques.developpement-durable.gouv.fr/pressions-de-lagriculture-sur-lenvironnement-en-france-etat-des-connaissances-en-2025', preuve: 'synthese' },
      { t: 'Dans un essai suisse, une faucheuse rotative à conditionneur tue ou blesse environ 69 % des chenilles, une barre de coupe environ 20 %.', src: 'Humbert et al., 2010', lien: 'https://www.conservationevidence.com/individual-study/2762', preuve: 'etude' }],
      sansSource: 'Le rapport de rendement entre les trois méthodes de prairie est une valeur de jeu.' },
    'prairie-agro': { nom: 'Pâturage tournant', d: 'Le troupeau change souvent de parcelle, sur une prairie à nombreuses espèces qu’on laisse vieillir.', faits: [
      { t: 'Une prairie qu’on laisse vieillir donne environ 7 tonnes de matière sèche par hectare, soit 75 à 80 % d’une prairie jeune.', src: 'Réseau Civam, 2020', lien: 'https://civam.org/wp-content/uploads/2020/12/Civam_PqComment_VieillirPrairie.pdf', preuve: 'source' },
      { t: 'Dans le Grand Ouest, les fermes laitières herbagères suivies par le Réseau Civam ont un produit par actif inférieur de 34 % à la moyenne des autres fermes, hors bio, mais en tirent une part de valeur ajoutée supérieure de 37 %.', src: 'Réseau Civam, 2025, cité par le Sénat', lien: 'https://www.senat.fr/rap/r25-699/r25-6994.html', preuve: 'synthese' },
      { t: 'Un suivi encore préliminaire ne trouve pas de différence significative de stockage de carbone sous pâturage tournant.', src: 'Réussir, projet Pâturond', lien: 'https://www.reussir.fr/paturage-adaptatif-multipaddock-les-eleveurs-notent-plus-de-resilience-en-ete', preuve: 'etude' }],
      sansSource: 'Dans le jeu, l’écart entre une bonne et une mauvaise terre est accentué pour l’agroécologie. Le rapport de rendement entre les trois méthodes de prairie est une valeur de jeu.' },
    'mare-trad': { nom: 'Étang à carpes', d: 'Peu de poissons, nourris par l’étang, pêchés à l’automne. Dans le jeu, la mare tient lieu d’étang.', faits: [
      { t: 'Dans la Dombes, environ 1 200 étangs alternent trois à cinq ans en eau et un an à sec, cultivé.', src: 'fiche du patrimoine culturel immatériel, Dombes', lien: 'https://www.culture.gouv.fr/Media/Thematiques/Patrimoine-culturel-immateriel/Files/Fiches-inventaire-du-PCI/La-peche-aux-poissons-d-eau-douce-des-etangs-de-la-Dombes', preuve: 'source' },
      { t: 'En Brenne, un étang donne environ 150 kg de poisson par hectare et par an, contre 50 avant l’usage des céréales, de la chaux et des engrais.', src: 'fiche du patrimoine culturel immatériel, Brenne', lien: 'https://www.culture.gouv.fr/Media/Thematiques/Patrimoine-culturel-immateriel/Files/Fiches-inventaire-du-PCI/les-savoirs-savoir-faire-et-pratiques-sociales-lies-a-la-pisciculture-dans-les-etangs-de-la-brenne', preuve: 'source' },
      { t: 'Les spécialistes des mares jugent la présence de poissons dommageable à la biodiversité, selon les cas.', src: 'note nationale « mares »', lien: 'https://draaf.grand-est.agriculture.gouv.fr/IMG/pdf/note_nationale_biodiversite_mares.pdf', preuve: 'source' }],
      sansSource: 'Le rendement de cette méthode dans le jeu est une valeur de jeu.' },
    'mare-int': { nom: 'Pisciculture nourrie', d: 'Beaucoup de poissons, nourris par des apports. Elle donne plus avec moins de bras.', faits: [
      { t: 'Dans de petites retenues agricoles d’Amérique du Nord, le méthane fait en moyenne 74 % des émissions et augmente avec l’azote dissous.', src: 'Webb et al., 2019', lien: 'https://bg.copernicus.org/articles/16/4211/2019/', preuve: 'etude' }],
      sansSource: 'Le rendement et les apports de cette méthode n’ont pas de source chiffrée dans les notes : ce sont des valeurs de jeu.' }
  },
  jachere: { nom: 'Jachère', d: 'Une part de la friche laissée sans récolte. Elle repose le sol et abrite les auxiliaires des cultures voisines.', faits: [] },
  sauvage: { nom: 'Part sauvage', d: 'Il reste toujours au moins un cinquième de chaque milieu sans exploitation.', faits: [
    { t: 'Une synthèse conclut qu’au moins un cinquième du paysage devrait rester en habitats proches du naturel.', src: 'Tscharntke et al., 2021', lien: 'https://www.uni-goettingen.de/en/891.html?id=6361', preuve: 'synthese' }] },
  amenagements: {
    bande: { nom: 'Bande enherbée', d: 'Une bande d’herbe au bas de la parcelle.', regle: 'Dans le jeu, elle retient à peu près la moitié de la terre qui quitte le territoire. Une partie de l’eau la contourne, et elle ne retient pas le phosphore dissous.', faits: [
      { t: 'Dans des essais français sur des parcelles courtes et favorables, une bande de 6 mètres a retenu 89 % des particules, une bande de 12 mètres 84 %.', src: 'Benoit et al., 2003', lien: 'https://temis.documentation.developpement-durable.gouv.fr/docs/Temis/0086/Temis-0086355/23194.pdf', preuve: 'etude' },
      { t: 'Pour le phosphore dissous, les résultats vont d’une bande qui en relâche à une bande qui en retient 95 %.', src: 'Dorioz et al., 2006', lien: 'https://uvm.edu/dwang/papers/Dorioz2006.pdf', preuve: 'synthese' }] },
    curage: { nom: 'Curage par tiers', d: 'On retire un tiers de la vase, à l’automne. Le reste sert de refuge.', regle: 'Dans le jeu, il enlève un tiers du phosphore gardé par la vase et peut se refaire chaque automne. En vrai, on attend cinq à dix ans.', faits: [
      { t: 'Une mare d’un mètre de fond se cure tous les cinq à dix ans, en automne, sur les deux tiers au plus.', src: 'note nationale « mares »', lien: 'https://draaf.grand-est.agriculture.gouv.fr/IMG/pdf/note_nationale_biodiversite_mares.pdf', preuve: 'source' }] }
  },
  savoirs: {
    rotation: { nom: 'Rotation longue', d: 'Ouvre la rotation longue et les légumineuses sur la friche.' },
    paturage: { nom: 'Pâturage tournant', d: 'Ouvre le pâturage tournant sur la prairie.' }
  },
  situations: {
    algues: { nom: 'Des algues dans la mare', d: 'La mare reçoit trop de phosphore : engrais et terre venus des champs, ou nourriture donnée aux poissons. Les algues prennent le dessus.', paliers: ['à surveiller', 'installées', 'sérieuses', 'graves'],
      etats: {
        charge: { nom: 'les algues prennent le dessus', d: 'La mare reçoit trop de phosphore : engrais et terre venus des champs, ou nourriture donnée aux poissons. Les algues prennent le dessus.' },
        guerison: { nom: 'en voie de guérison', d: 'La mare reçoit moins. L’eau n’est pas encore claire : réduis encore d’une part cultivée. Curer la vase aide peu tant que la mare reçoit trop.' }
      },
      reussite: 'La mare reçoit moins qu’avant, et les algues ont reculé. C’est réussi.',
      sortie: 'L’eau redevient claire quand la charge descend plus bas que le seuil où elle s’est troublée.',
      approches: { rien: { nom: 'Ne rien changer', d: 'La mare évolue avec ce qu’elle reçoit.' }, amont: { nom: 'Réduire ce qui arrive', d: 'Une part cultivée de moins là d’où vient l’essentiel de la charge.' }, curer: { nom: 'Curer par tiers à l’automne', d: 'Chaque automne, tant que la situation dure et que le grenier le permet.' } },
      faits: [{ t: 'Un lac peu profond a deux états stables, clair ou trouble ; pour retrouver l’eau claire, il faut redescendre plus bas que le seuil de bascule.', src: 'Scheffer et Carpenter, 2003', lien: 'https://www.waterboards.ca.gov/waterrights/water_issues/programs/bay_delta/deltaflow/docs/exhibits/swrcb/swrcb_scheffer2003.pdf', preuve: 'synthese' },
        { t: 'Le phosphore commande l’eutrophisation des eaux douces. Celui des vases repart dans l’eau quand l’oxygène manque.', src: 'expertise collective Eutrophisation, 2017', lien: 'https://www.inee.cnrs.fr/sites/institut_inee/files/download-file/Eutrophication_short-version_ENG.pdf', preuve: 'synthese' }] },
    greniers: { nom: 'Greniers vides', d: 'La récolte de l’année n’a pas suffi au hameau. Personne ne part ; les bras et les bonus baissent.', paliers: ['à surveiller', 'installés', 'sérieux', 'graves'],
      sortie: 'Elle se ferme quand la récolte couvre de nouveau les besoins.',
      approches: { rien: { nom: 'Ne rien changer', d: 'Le hameau fait avec ce qu’il a.' }, cueillette: { nom: 'La cueillette dépanne', d: 'Règle du jeu : des récoltes de la parcelle contre des Vivres, une fois par saison. Cette année-là ne compte pas comme une année de besoins couverts.' }, emprises: { nom: 'Revoir les parts cultivées', d: 'Le changement le plus simple qui nourrit mieux le hameau.' } } }
  },
  // Pourquoi une action est refusée (clé : raison rendue par domAgir, js/economy.js)
  refus: {
    hameau: 'Le hameau n’est pas encore accueilli.', deja: 'Le hameau est déjà accueilli.', renouveau: 'Le hameau peut être accueilli après un premier Renouveau.', territoire: 'Ce milieu ne se travaille pas dans cette version.', ferme: 'Ce milieu n’est pas encore ouvert dans ce cycle.',
    methode: 'Cette méthode ne va pas sur ce territoire.', savoir: 'Il faut d’abord acquérir le savoir correspondant.', emprise: 'Cette part cultivée n’est pas possible.', place: 'Il n’y a plus de place sur ce territoire.', amenagement: 'Cet aménagement ne va pas sur ce territoire.',
    sommeil: 'Le domaine est en sommeil.', eveil: 'Le domaine est déjà éveillé.', niveau: 'Il faut un hameau de niveau 2.', fait: 'C’est déjà fait.', vivres: 'Il n’y a pas assez de Vivres au grenier.', dernier: 'C’est le niveau le plus haut de cette version.', premier: 'Il ne reste que les premiers foyers.',
    annees: 'Les besoins n’ont pas été couverts assez longtemps.', terres: 'Il faut travailler plus de territoires.', reserve: 'La réserve au grenier ne suffit pas.', humus: 'Il n’y a pas assez d’Humus.', situation: 'Cette situation n’est pas en cours.', approche: 'Cette réponse n’existe pas.', saison: 'La cueillette a déjà servi cette saison.', recoltes: 'Il n’y a pas assez de récoltes.', choix: 'Aucun changement simple n’améliore la situation.', action: 'Action inconnue.'
  }
};
