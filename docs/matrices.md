# Matrices de valeur environnementale

> Fichier généré par `node tools/tables.js` à partir de `js/data.js` et `js/economy.js`. Ne pas modifier à la main.

Scores de 0 à 5, relatifs à l'intérieur du jeu (ordres de grandeur inspirés de la littérature, pas des mesures).
A = Approvisionnement, R = Régulation, S = Soutien, C = Culturel. VE = A + R + S + C, sur 20.

## Biomes (ordre de progression)

| # | Biome | A | R | S | C | Service signature | Perturbation amortie | Chantier pour le révéler | Révélé à (sève récoltée) | Coût (sève · récoltes) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Friche | 1 | 2 | 3 | 1 | Formation du sol | Aucune (milieu de départ) | Départ | 0 | — |
| 2 | Prairie fleurie | 4 | 3 | 3 | 2 | Fourrage et pollinisation | Érosion | Semer une prairie fleurie | 20 | 30 · 0 |
| 3 | Mare | 1 | 5 | 3 | 4 | Épuration de l'eau | Sécheresse | Creuser la mare | 250 | 200 · 60 |
| 4 | Bocage et haies | 3 | 4 | 4 | 3 | Multiservice, brise-vent | Ravageurs, grâce aux auxiliaires | Planter une haie | 3 000 | 1 800 · 600 |
| 5 | Forêt tempérée | 3 | 5 | 5 | 4 | Stock de carbone, habitat | Canicule (ombre et fraîcheur) | Planter une forêt | 25 000 | 12 000 · 5 000 |
| 6 | Ripisylve | 3 | 5 | 4 | 3 | Tenue des berges | Crue | Renaturer la rivière | 200 000 | 80 000 · 30 000 |
| 7 | Tourbière | 1 | 5 | 5 | 3 | Stock de carbone millénaire | Toutes : elle amortit les chocs | Réhumidifier la tourbière | 1 600 000 | 500 000 · 180 000 |
| 8 | Montagne | 3 | 4 | 3 | 4 | Protection contre les chutes de pierres | Avalanche, glissement de terrain | Le temps long | 11 000 000 | aucun (cinématique) |

## Plantes

Rendement en sève par minute et par pied ; prix du premier achat (chaque achat suivant coûte 15 % de plus).

### Friche

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Polytric commun | *Polytrichum commune* | 0 | 2 | 4 | 1 | 7 | 0,4 | 5 | — | Mousse pionnière des sols acides et humides. Ses tapis retiennent l'eau et stabilisent le sol nu. |
| Trèfle blanc | *Trifolium repens* | 2 | 2 | 4 | 1 | 9 | 0,4 | 5 | — | Fixe l'azote de l'air grâce aux bactéries logées dans les nodosités de ses racines, et enrichit le sol pour ses voisines. |
| Pissenlit | *Taraxacum officinale* | 2 | 3 | 1 | 2 | 8 | 0,1 | 1 | — | Fleurit tôt au printemps et offre pollen et nectar aux premiers insectes de l'année. |
| Ortie dioïque | *Urtica dioica* | 3 | 1 | 3 | 1 | 8 | 0,3 | 4 | — | Plante hôte des chenilles du Paon-du-jour et du Vulcain. Elle signale un sol riche en azote. |

### Prairie fleurie

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Dactyle aggloméré | *Dactylis glomerata* | 4 | 3 | 3 | 1 | 11 | 0,9 | 11 | — | Graminée fourragère aux touffes denses : ses racines fasciculées tiennent le sol face à l'érosion. |
| Luzerne | *Medicago sativa* | 4 | 3 | 4 | 1 | 12 | 1,2 | 14 | Fusariose (champignon du sol) | Fixe l'azote et plonge ses racines à plusieurs mètres de profondeur, ce qui l'aide à traverser les sécheresses. |
| Sauge des prés | *Salvia pratensis* | 1 | 4 | 2 | 3 | 10 | 0,6 | 7 | — | Ses étamines basculent comme un levier et déposent le pollen sur le dos des bourdons qui butinent. |
| Marguerite | *Leucanthemum vulgare* | 1 | 3 | 2 | 3 | 9 | 0,6 | 7 | — | Son capitule ouvert est accessible à une grande variété d'insectes, des mouches aux coléoptères. |
| Coquelicot | *Papaver rhoeas* | 1 | 2 | 1 | 4 | 8 | 0,3 | 4 | — | Plante des moissons. Ses graines peuvent rester des décennies dans le sol avant de germer quand on le retourne. |

### Mare

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Roseau commun | *Phragmites australis* | 2 | 5 | 3 | 2 | 12 | 3 | 36 | — | Les roselières filtrent l'eau : on les utilise en phytoépuration pour traiter les eaux usées. |
| Iris des marais | *Iris pseudacorus* | 1 | 4 | 2 | 4 | 11 | 2 | 24 | — | Absorbe les nutriments en excès dans l'eau et offre une floraison jaune spectaculaire en mai et juin. |
| Massette | *Typha latifolia* | 2 | 4 | 3 | 1 | 10 | 3 | 36 | — | Ses rhizomes stabilisent les berges et ses peuplements abritent les oiseaux d'eau. |
| Nénuphar blanc | *Nymphaea alba* | 0 | 2 | 3 | 5 | 10 | 3 | 36 | — | Ses feuilles flottantes ombragent l'eau, limitent son réchauffement et servent de reposoir aux libellules et aux grenouilles. |

### Bocage et haies

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Aubépine | *Crataegus monogyna* | 2 | 4 | 4 | 3 | 13 | 12 | 144 | Feu bactérien | Floraison mellifère au printemps, puis des baies rouges, les cenelles, qui nourrissent les oiseaux en hiver. |
| Noisetier | *Corylus avellana* | 4 | 3 | 3 | 2 | 12 | 9 | 108 | — | Ses chatons libèrent du pollen dès la fin de l'hiver, et ses noisettes nourrissent écureuils, geais et humains. |
| Sureau noir | *Sambucus nigra* | 3 | 3 | 3 | 3 | 12 | 9 | 108 | — | Ses fleurs parfumées se cuisinent, et ses baies se consomment cuites. Elles attirent aussi de nombreux oiseaux. |
| Prunellier | *Prunus spinosa* | 2 | 3 | 4 | 2 | 11 | 12 | 144 | — | Haie épineuse où les oiseaux nichent à l'abri des prédateurs. Ses prunelles sont meilleures après les premières gelées. |

### Forêt tempérée

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Chêne pédonculé | *Quercus robur* | 3 | 5 | 5 | 4 | 17 | 40 | 480 | Processionnaire du chêne | L'un des arbres européens qui abritent le plus d'espèces d'insectes. Il stocke du carbone pendant plusieurs siècles. |
| Hêtre | *Fagus sylvatica* | 4 | 4 | 3 | 4 | 15 | 24 | 288 | — | Son ombre dense façonne les hêtraies, où peu de plantes poussent au sol en été. Son bois est très utilisé. |
| Lierre grimpant | *Hedera helix* | 0 | 4 | 3 | 1 | 8 | 24 | 288 | — | Il fleurit en automne et offre l'une des dernières sources de nectar de l'année. Ce n'est pas un parasite : il s'accroche, sans se nourrir de l'arbre. |
| Ail des ours | *Allium ursinum* | 3 | 1 | 1 | 3 | 8 | 8 | 96 | — | Il tapisse les sous-bois frais au printemps. Ses feuilles se mangent, mais on peut les confondre avec celles du muguet ou du colchique, qui sont toxiques. |

### Ripisylve

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Saule blanc | *Salix alba* | 3 | 5 | 3 | 3 | 14 | 60 | 720 | Chrysomèle du saule | Ses racines tiennent les berges. Son écorce contient de la salicine, et ses rameaux souples servent à la vannerie. |
| Aulne glutineux | *Alnus glutinosa* | 2 | 5 | 4 | 2 | 13 | 80 | 960 | — | Il fixe l'azote grâce à une bactérie de ses racines (Frankia) et supporte les sols gorgés d'eau. |
| Peuplier noir | *Populus nigra* | 3 | 4 | 3 | 2 | 12 | 60 | 720 | — | Pionnier des bancs de sable et de galets des rivières. Il est devenu rare à l'état sauvage. |
| Reine-des-prés | *Filipendula ulmaria* | 2 | 2 | 2 | 4 | 10 | 40 | 480 | — | Elle contient des dérivés salicylés. Son ancien nom, Spiraea, a donné le mot « aspirine ». |

### Tourbière

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Sphaigne | *Sphagnum spp.* | 0 | 5 | 5 | 2 | 12 | 250 | 3 000 | — | Elle retient jusqu'à une vingtaine de fois son poids en eau et construit la tourbe, couche après couche. |
| Linaigrette | *Eriophorum angustifolium* | 0 | 3 | 3 | 4 | 10 | 150 | 1 800 | — | Ses houppes blanches et cotonneuses signalent les tourbières de loin. |
| Canneberge | *Vaccinium oxycoccos* | 3 | 2 | 2 | 3 | 10 | 100 | 1 200 | — | Petite baie sauvage qui rampe sur les sphaignes. Elle diffère de la canneberge cultivée d'Amérique. |
| Droséra | *Drosera rotundifolia* | 0 | 1 | 1 | 5 | 7 | 50 | 600 | — | Plante carnivore protégée en France. Ses poils gluants capturent des insectes, ce qui compense la pauvreté du sol en azote. |

### Montagne

| Espèce | Nom latin | A | R | S | C | VE | Sève/min | Prix | Sensible à | Écologie |
|---|---|---|---|---|---|---|---|---|---|---|
| Sapin pectiné | *Abies alba* | 4 | 5 | 3 | 3 | 15 | 360 | 4 320 | Scolytes | Il forme des forêts de protection qui retiennent la neige et les pierres sur les pentes. |
| Myrtille | *Vaccinium myrtillus* | 4 | 2 | 3 | 3 | 12 | 360 | 4 320 | — | Elle couvre les sous-bois acides. Ses baies nourrissent les oiseaux, les mammifères et les cueilleurs. |
| Gentiane jaune | *Gentiana lutea* | 3 | 1 | 1 | 4 | 9 | 120 | 1 440 | — | Elle peut vivre plus de cinquante ans. Sa racine sert aux liqueurs, et sa cueillette est réglementée. |
| Arnica | *Arnica montana* | 3 | 1 | 1 | 4 | 9 | 120 | 1 440 | — | Plante médicinale des prairies d'altitude acides, dont la cueillette est réglementée. |

## Animaux (rencontres)

| Espèce | Nom latin | Biome | Rareté | A | R | S | C | Effet d'une observation | Écologie |
|---|---|---|---|---|---|---|---|---|---|
| Machaon | *Papilio machaon* | Prairie fleurie | Rare | 0 | 3 | 1 | 5 | Prairie +40 % pendant 10 min et 10 min d’Émerveillement. | Grand papillon dont la chenille vit sur la carotte sauvage et le fenouil. L'adulte butine les fleurs des prairies. |
| Bourdon terrestre | *Bombus terrestris* | Prairie fleurie | Commune | 1 | 5 | 1 | 3 | Prairie +15 % pendant 5 min. | Il vole même par temps frais grâce à sa fourrure, ce qui en fait un pollinisateur précieux au début du printemps. |
| Anax empereur | *Anax imperator* | Mare | Peu commune | 0 | 4 | 1 | 4 | Mare +25 % pendant 10 min. | Larve aquatique puis adulte, elle chasse d'autres insectes, dont les moustiques. |
| Grenouille verte | *Pelophylax kl. esculentus* | Mare | Commune | 0 | 3 | 2 | 3 | Mare +15 % pendant 5 min. | Elle consomme de nombreux insectes autour de la mare, et sert elle-même de proie aux hérons et aux couleuvres. |
| Hérisson d'Europe | *Erinaceus europaeus* | Bocage et haies | Peu commune | 0 | 4 | 2 | 4 | Friche et prairie +25 % pendant 10 min. | Il chasse la nuit les limaces, les escargots et les insectes. Il a besoin de haies et de passages entre les jardins. |
| Mésange charbonnière | *Parus major* | Bocage et haies | Commune | 0 | 4 | 1 | 4 | Haie et forêt +10 % pendant 5 min. | Elle nourrit ses petits de milliers de chenilles. Elle consomme aussi des chenilles processionnaires : on installe des nichoirs pour l'attirer contre ces ravageurs. |
| Chevreuil | *Capreolus capreolus* | Forêt tempérée | Épique | 1 | 2 | 3 | 4 | 5 jeunes pieds plantés dans chaque milieu, parmi les espèces les plus rares. | Il disperse des graines en se déplaçant. Trop nombreux, il broute les jeunes arbres et freine la régénération de la forêt. |
