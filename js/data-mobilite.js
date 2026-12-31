// Sylve : mobilités des animaux entre milieux voisins. Se charge après js/data.js.
//
// milieux  : { milieu: poids 0..1 } (valeurs de jeu) ; 1 = milieu d'attache.
// trajets  : toujours entre deux milieux voisins de CARTE (js/economy.js), et jamais pendant une saison « absent ».
//            Un trajet plus long est découpé en étapes (le crapaud : bocage → prairie, puis prairie → mare).
//            saison : 0 printemps, 1 été, 2 automne, 3 hiver. moment : heure du départ. part : fréquence relative (valeur de jeu).
//            [] = l'espèce reste chez elle.
// presence : 'actif' ; 'discret' = présent mais caché, ralenti ou peu nombreux ; 'absent' = aucun animal à montrer
//            (endormi, ou présent seulement en œuf, larve ou chrysalide).
// raison   : le motif, pour chaque saison qui n'est pas 'actif'.
// portee   : distances en mètres, seulement si une source les donne ; min = 0 quand la source ne fixe pas de minimum. Sinon null.
// faits    : relu 'oui' = document consulté ; 'extrait' = résumé ou notice seulement ; 'non' = à sourcer.
//            Sources consultées le 30 décembre 2026. preuve 'source' = document naturaliste sans auteur ou éditeur clairement indiqué, ou fiche tout public.
(() => {
  const A = 'actif', D = 'discret', X = 'absent';
  const t = (de, vers, saison, moment, motif, part) => ({ de, vers, saison, moment, motif, part });
  // aller, puis retour au repos dans la même période
  const ar = (de, vers, saison, moment, motif, part, retour) => [t(de, vers, saison, moment, motif, part), t(vers, de, saison, retour || moment, 'repos', part)];
  const p = (a, b, c, d) => ({ 0: a, 1: b, 2: c, 3: d });
  const f = (t, src, lien, preuve, relu, doute) => doute ? { t, src, lien, preuve, relu, doute } : { t, src, lien, preuve, relu };

  window.SYLVE.mobilite = {
    machaon: {
      milieux: { prairie: 1, friche: .6, bocage: .3 },
      trajets: [t('prairie', 'friche', [0, 1], 'jour', 'reproduction', .5), t('friche', 'prairie', [0, 1], 'jour', 'nourriture', .5), ...ar('prairie', 'bocage', [0, 1], 'jour', 'nourriture', .2)],
      presence: p(A, A, D, X), raison: { 2: 'Fin de la dernière génération', 3: 'Diapause : chrysalide fixée près du sol' },
      moment: 'jour', allure: 'vol', portee: null,
      resume: 'Très bon voilier, il passe vite d’un milieu fleuri à l’autre. Les mâles se retrouvent sur les points hauts et dégagés.',
      faits: [f('Ce papillon change facilement de région, et son abondance varie d’une année à l’autre. L’hiver, il ne reste que des chrysalides.', 'Atlas des papillons de jour de Bourgogne et de Franche-Comté, Bourgogne-Nature hors-série 13, 2013', 'https://observatoire.shna-ofab.fr/fichiers/bnhs13-cahiers-ld-p114-117-machaon_1455726126.pdf', 'synthese', 'oui')],
      sansSource: 'Aucune distance trouvée. Le rassemblement des mâles sur un point haut, qui peut n’être qu’un rebord de falaise, n’est pas montré.'
    },
    bourdon: {
      milieux: { prairie: 1, bocage: .7, friche: .6 },
      trajets: [...ar('bocage', 'prairie', [0, 1], 'jour', 'nourriture', .6), ...ar('prairie', 'friche', [0, 1, 2], 'jour', 'nourriture', .4)],
      presence: p(A, A, D, X), raison: { 2: 'La colonie s’éteint peu à peu', 3: 'Hibernation : seules les jeunes reines survivent, enfouies dans le sol' },
      moment: 'jour', allure: 'vol', portee: { m: [70, 631], sens: 'domaine vital' },
      resume: 'Les ouvrières vont et viennent entre le nid et les fleurs. Elles dépassent souvent des fleurs proches pour butiner plus loin.',
      faits: [f('Des ouvrières suivies par radar s’éloignaient de 275 m en moyenne pour butiner, avec des vols de 70 à 631 m.', 'Osborne et al., Journal of Applied Ecology, 1999', 'https://repository.rothamsted.ac.uk/id/eprint/10071', 'etude', 'extrait')],
      sansSource: 'Le cycle de la colonie et l’hiver des reines sont bien connus, mais non sourcés ici. Le nid placé dans la haie est un choix de jeu.'
    },
    libellule: {
      milieux: { mare: 1, prairie: .5, marais: .3, friche: .2, bocage: .2 },
      trajets: [...ar('mare', 'prairie', [0, 1], 'jour', 'chasse', .5), ...ar('mare', 'friche', [1], 'jour', 'chasse', .2), t('prairie', 'bocage', [1], 'crepuscule', 'repos', .2), t('bocage', 'prairie', [1], 'jour', 'chasse', .2),
        t('prairie', 'marais', [1], 'jour', 'dispersion', .2), t('marais', 'prairie', [1], 'jour', 'dispersion', .2)],
      presence: p(D, A, D, X), raison: { 0: 'Surtout des larves ; premiers adultes en fin de saison', 2: 'Derniers adultes', 3: 'Stade larvaire, sous l’eau' },
      moment: 'jour', allure: 'vol', portee: { m: [0, 1902], sens: 'dispersion' },
      resume: 'La mare reste son centre, mais elle visite d’autres points d’eau. Les femelles s’aventurent bien plus loin à terre que les mâles.',
      faits: [f('Une femelle suivie par radio a été retrouvée à 1 902 m de sa mare. Le domaine vital moyen atteint environ 50 ha pour les femelles, contre 5 ha pour les mâles.', 'Minot, Besnard et Husté, Freshwater Biology, 2020', 'https://esploro.umontpellier.fr/esploro/outputs/journalArticle/Habitat-use-and-movements-of-a/9934853909311', 'etude', 'extrait'),
        f('Quand l’air est frais, les adultes se posent surtout dans de grands arbres.', 'Minot, Besnard et Husté, Freshwater Biology, 2020', 'https://esploro.umontpellier.fr/esploro/outputs/journalArticle/Habitat-use-and-movements-of-a/9934853909311', 'etude', 'extrait')],
      sansSource: 'Les dates de présence des adultes et le choix des milieux voisins (friche, marais).'
    },
    grenouille: {
      milieux: { mare: 1, marais: .4, prairie: .3, bocage: .3 },
      trajets: [t('mare', 'prairie', [2], 'nuit', 'hivernage', .7), t('prairie', 'bocage', [2], 'nuit', 'hivernage', .7), t('bocage', 'prairie', [0], 'nuit', 'reproduction', .7), t('prairie', 'mare', [0], 'nuit', 'reproduction', .7),
        t('prairie', 'marais', [0, 1], 'nuit', 'dispersion', .1), t('marais', 'prairie', [0, 1], 'nuit', 'dispersion', .1), t('mare', 'prairie', [1], 'nuit', 'dispersion', .1)],
      presence: p(A, A, A, X), raison: { 3: 'Hivernage : enfouie sous la mousse et les feuilles, ou restée à la mare' },
      moment: 'jour', allure: 'saut', portee: null,
      resume: 'Elle vit au bord de l’eau à la belle saison. En automne, beaucoup quittent la mare pour s’enterrer sous les feuilles d’un bois.',
      faits: [f('Autour d’une mare suisse suivie trois hivers, environ 85 % des grenouilles vertes sont parties hiverner ailleurs. Celles suivies par radio s’enterraient en forêt, à 3 à 7 cm de profondeur.', 'Holenweg et Reyer, Oecologia, 2000', 'https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/71818355', 'etude', 'extrait', 'Le chiffre réunit la grenouille verte et la petite grenouille verte ; davantage de grenouilles vertes restaient près de la mare.'),
        f('Près de Zurich, environ 12 % des adultes suivis ont changé de mare.', 'Holenweg Peter, Herpetologica, 2001', 'https://www.zora.uzh.ch/entities/publication/844f59c6-3fa4-46a1-b97c-50f9ff6b8661', 'etude', 'extrait', 'Trois formes de grenouilles vertes confondues.')],
      sansSource: 'Dans le jeu, la haie remplace le bois : la forêt ne touche pas la mare. L’heure des trajets est un choix de jeu.'
    },
    herisson: {
      milieux: { bocage: 1, prairie: .7, friche: .6 },
      trajets: [...ar('bocage', 'prairie', [0, 1, 2], 'nuit', 'nourriture', .7), ...ar('bocage', 'friche', [0, 1, 2], 'nuit', 'nourriture', .5), t('friche', 'prairie', [0, 1], 'nuit', 'reproduction', .2), t('prairie', 'friche', [0, 1], 'nuit', 'reproduction', .2)],
      presence: p(A, A, A, X), raison: { 3: 'Hibernation dans un nid, avec au moins un réveil' },
      moment: 'nuit', allure: 'marche', portee: null,
      resume: 'La nuit, il quitte son abri pour chasser, puis rentre à couvert. À la saison des amours, le mâle marche bien plus que la femelle.',
      faits: [f('Son domaine vital couvre en général 15 à 40 ha. Pour rencontrer des femelles, un mâle peut faire plusieurs kilomètres.', 'Office français de la biodiversité, fiche du MOOC Trame verte et bleue, 2021', 'https://trameverteetbleue.fr/sites/default/files/references_bibliographiques/mooc_tvb_fiche_especes_-_herisson_deurope_2.pdf', 'synthese', 'oui')],
      sansSource: 'La source cite aussi la forêt parmi ses milieux ; elle ne touche pas la haie sur la carte. La distance par nuit n’est pas chiffrée.'
    },
    mesange: {
      milieux: { bocage: 1, foret: .9, ripisylve: .5, friche: .3, prairie: .1 },
      trajets: [...ar('foret', 'ripisylve', [0, 1, 2, 3], 'jour', 'nourriture', .3), ...ar('bocage', 'friche', [2, 3], 'jour', 'nourriture', .4),
        t('ripisylve', 'prairie', [2], 'jour', 'dispersion', .15), t('prairie', 'bocage', [2], 'jour', 'dispersion', .15), t('bocage', 'prairie', [0], 'jour', 'reproduction', .1), t('prairie', 'ripisylve', [0], 'jour', 'reproduction', .1)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'vol', portee: null,
      resume: 'Présente toute l’année, elle élargit ses recherches en hiver. Le lieu où elle hiverne n’est pas toujours celui où elle nichera.',
      faits: [f('En Angleterre, des mésanges baguées l’hiver à la campagne allaient plus loin pour nicher que celles baguées en ville ou en banlieue.', 'Hanmer, Dadam et Siriwardena, Bird Study, 2022 (résumé du BTO)', 'https://bto.org/urban-rural-pops', 'etude', 'extrait', 'Résultat valable pour la mésange charbonnière et la mésange bleue ensemble.')],
      sansSource: 'Les troupes d’hiver et le passage entre bois et haie sont connus des naturalistes, mais non sourcés ici.'
    },
    chevreuil: {
      milieux: { foret: 1, prairie: .5, bocage: .5, ripisylve: .5, friche: .3, montagne: .2 },
      trajets: [...ar('foret', 'ripisylve', [0, 1, 2, 3], 'crepuscule', 'nourriture', .5), ...ar('ripisylve', 'prairie', [0, 1, 2, 3], 'crepuscule', 'nourriture', .5), ...ar('bocage', 'prairie', [0, 1, 2, 3], 'crepuscule', 'nourriture', .4), ...ar('bocage', 'friche', [2, 3], 'crepuscule', 'nourriture', .2),
        t('foret', 'montagne', [0, 1], 'crepuscule', 'nourriture', .1), t('montagne', 'foret', [2], 'crepuscule', 'hivernage', .1)],
      presence: p(A, A, A, A), raison: {},
      moment: 'crepuscule', allure: 'marche', portee: null,
      resume: 'La plupart gardent le même petit domaine toute l’année. En montagne, quelques-uns montent l’été et redescendent avant l’hiver.',
      faits: [f('Là où l’hiver est doux, un chevreuil se contente d’environ 25 ha, de 15 à 50 ha selon les cas.', 'Gaudry et al., Faune sauvage n° 316, ONCFS, 2017', 'https://www.trameverteetbleue.fr/sites/default/files/references_bibliographiques/faunesauvage316_2017_art4-1.pdf', 'synthese', 'oui'),
        f('Dans les Bauges, 11 % des 25 chevreuils équipés d’un collier changeaient d’altitude avec la saison.', 'Gaudry et al., Faune sauvage n° 316, ONCFS, 2017', 'https://www.trameverteetbleue.fr/sites/default/files/references_bibliographiques/faunesauvage316_2017_art4-1.pdf', 'etude', 'oui')],
      sansSource: 'Les sorties de l’aube et du crépuscule, et l’usage des haies et des friches.'
    },
    lynx: {
      milieux: { foret: 1, montagne: .5, bocage: .1 },
      trajets: [...ar('foret', 'montagne', [0, 1, 2, 3], 'crepuscule', 'chasse', .3)],
      presence: p(A, A, A, A), raison: {},
      moment: 'crepuscule', allure: 'marche', portee: null,
      resume: 'Solitaire, il parcourt toute l’année un domaine immense, bien plus grand que cette parcelle. Tu n’en vois ici qu’un passage.',
      faits: [f('Dans le Jura, le domaine d’un mâle couvre en moyenne de 260 à 280 km², celui d’une femelle de 150 à 180 km².', 'Fiche espèce, Office français de la biodiversité', 'https://ofb.gouv.fr/doc-fiches-especes/lynx-boreal-lynx-lynx', 'synthese', 'oui'),
        f('Il attaque en moyenne à moins de 20 m de sa proie, et la poursuit sur moins de 45 m.', 'Fiche espèce, Office français de la biodiversité', 'https://ofb.gouv.fr/doc-fiches-especes/lynx-boreal-lynx-lynx', 'synthese', 'oui')],
      sansSource: 'Le passage entre la forêt et la montagne de la parcelle est une image de ses longs trajets.'
    },
    paon: {
      milieux: { friche: 1, prairie: .7, bocage: .5 },
      trajets: [t('friche', 'prairie', [1, 2], 'jour', 'nourriture', .5), t('prairie', 'friche', [0, 1], 'jour', 'reproduction', .5), t('friche', 'bocage', [2], 'jour', 'hivernage', .6), t('prairie', 'bocage', [2], 'jour', 'hivernage', .3), t('bocage', 'friche', [0], 'jour', 'reproduction', .6)],
      presence: p(A, A, A, X), raison: { 3: 'Diapause : adulte immobile dans une cavité' },
      moment: 'jour', allure: 'vol', portee: null,
      resume: 'Il naît dans les orties et butine un peu partout. En automne, l’adulte cherche une cavité où passer l’hiver.',
      faits: [f('Creux d’arbres, caves, greniers et même grottes lui servent d’abri d’hiver. Il en ressort en mars ou en avril pour se reproduire.', 'Atlas des papillons de jour de Bourgogne et de Franche-Comté, Bourgogne-Nature hors-série 13, 2013', 'https://shna-ofab.fr/fichiers/bnhs13-cahiers-ld-p322-323-paon-du-jour_1449566332.pdf', 'synthese', 'oui'),
        f('Son vol puissant lui permet de coloniser aisément de nouveaux lieux.', 'Atlas des papillons de jour de Bourgogne et de Franche-Comté, Bourgogne-Nature hors-série 13, 2013', 'https://shna-ofab.fr/fichiers/bnhs13-cahiers-ld-p322-323-paon-du-jour_1449566332.pdf', 'synthese', 'oui')],
      sansSource: 'Aucune distance trouvée. Une partie des adultes se repose aussi en plein été : le jeu ne le montre pas.'
    },
    chardonneret: {
      milieux: { friche: 1, bocage: .8, prairie: .5 },
      trajets: [...ar('bocage', 'friche', [0, 1, 2, 3], 'jour', 'nourriture', .6), ...ar('bocage', 'prairie', [1, 2], 'jour', 'nourriture', .3), ...ar('friche', 'prairie', [2, 3], 'jour', 'nourriture', .4)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'vol', portee: null,
      resume: 'Il suit les graines. Il niche dans les arbres et les haies, puis va se nourrir sur les chardons des friches.',
      faits: [f('Les graines de chardons et de plantes de la même famille forment l’essentiel de ses repas ; les poussins reçoivent aussi des insectes.', 'Oiseaux des jardins, fiche Chardonneret élégant', 'https://cdnfiles2.biolovision.net/www.oiseauxdesjardins.fr/pdffiles/news/Fiche_especeCEG-5462.pdf', 'source', 'oui'),
        f('Hors reproduction, il se déplace en petites bandes, et une partie des oiseaux migre.', 'Connaissance générale, à sourcer', '', 'source', 'non', 'La plaquette de l’OFB sur l’espèce n’a pas pu être ouverte.')],
      sansSource: 'Le lieu du nid, les bandes d’hiver et la migration partielle. Aucune distance trouvée.'
    },
    azure: {
      milieux: { prairie: 1, friche: .5 },
      trajets: [t('prairie', 'friche', [0, 1], 'jour', 'dispersion', .2), t('friche', 'prairie', [0, 1], 'jour', 'dispersion', .2)],
      presence: p(A, A, D, X), raison: { 2: 'Derniers adultes', 3: 'Diapause : chenille' },
      moment: 'jour', allure: 'vol-bas', portee: null,
      resume: 'Il vit dans les herbes assez courtes. Quand une parcelle est laissée en friche, il sait la recoloniser vite.',
      faits: [f('Absent des grandes monocultures, ce papillon revient rapidement dès qu’une terre est mise en jachère.', 'Atlas des papillons de jour de Bourgogne et de Franche-Comté, Bourgogne-Nature hors-série 13, 2013', 'https://association.shna-ofab.fr/fichiers/bnhs13-cahiers-ld-p264-265-azure-de-la-bugrane_1456229699.pdf', 'synthese', 'oui')],
      sansSource: 'L’hiver au stade de chenille est connu, mais non sourcé ici. Aucune distance vérifiée.'
    },
    crapaud: {
      milieux: { mare: 1, bocage: .8, foret: .7, prairie: .5, ripisylve: .4, friche: .3 },
      trajets: [t('bocage', 'prairie', [3, 0], 'nuit', 'reproduction', .9), t('foret', 'ripisylve', [3, 0], 'nuit', 'reproduction', .6), t('ripisylve', 'prairie', [3, 0], 'nuit', 'reproduction', .6), t('prairie', 'mare', [3, 0], 'nuit', 'reproduction', 1), t('friche', 'mare', [3, 0], 'nuit', 'reproduction', .3),
        t('mare', 'prairie', [0], 'nuit', 'nourriture', .9), t('prairie', 'bocage', [0, 1], 'nuit', 'nourriture', .6), t('prairie', 'ripisylve', [0, 1], 'nuit', 'nourriture', .4), t('ripisylve', 'foret', [0, 1], 'nuit', 'nourriture', .4), t('mare', 'friche', [0], 'nuit', 'nourriture', .3), t('prairie', 'bocage', [2], 'nuit', 'hivernage', .4)],
      presence: p(A, A, A, D), raison: { 3: 'Hivernage à terre ; les premiers départs vers la mare ont lieu en fin de saison' },
      moment: 'nuit', allure: 'marche', portee: { m: [0, 1000], sens: 'migration' },
      resume: 'Il vit surtout dans les bois et les haies. À la fin de l’hiver, il marche jusqu’à la mare pour se reproduire, puis repart.',
      faits: [f('Entre février et avril, il rejoint l’eau depuis quelques centaines de mètres, et jusqu’à 1 km.', 'Office français de la biodiversité, fiche du MOOC Trame verte et bleue, 2021', 'https://www.trameverteetbleue.fr/sites/default/files/references_bibliographiques/mooc_tvb_fiche_espece_-le_crapaud_commun.pdf', 'synthese', 'oui'),
        f('L’hiver se passe à terre : sous des feuilles, une souche ou dans un terrier de rongeur.', 'Office français de la biodiversité, fiche du MOOC Trame verte et bleue, 2021', 'https://www.trameverteetbleue.fr/sites/default/files/references_bibliographiques/mooc_tvb_fiche_espece_-le_crapaud_commun.pdf', 'synthese', 'oui')],
      sansSource: 'Le détail des étapes suit la carte du jeu. La mare est son milieu d’attache dans le jeu ; dans la nature, il n’y passe qu’une courte partie de l’année.'
    },
    rougegorge: {
      milieux: { bocage: 1, foret: .9, ripisylve: .6, friche: .3 },
      trajets: [t('foret', 'ripisylve', [2], 'nuit', 'hivernage', .3), t('ripisylve', 'foret', [0], 'nuit', 'reproduction', .3), t('bocage', 'friche', [2], 'jour', 'hivernage', .3), t('friche', 'bocage', [0], 'jour', 'reproduction', .3)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'vol-bas', portee: null,
      resume: 'Il défend un territoire même en hiver, parfois loin de son lieu de nid. Le rougegorge de janvier peut venir du nord de l’Europe.',
      faits: [f('Dans le Rhône, les arrivées d’automne s’étalent de début octobre à mi-novembre, avec des oiseaux de Scandinavie et de Finlande.', 'L’oiseau du mois : le Rougegorge familier, faune-rhone.org, octobre 2015', 'https://cdnfiles1.biolovision.net/www.faune-rhone.org/userfiles/Documents/OiseauDuMois/Rougegorgeoct2015.pdf', 'source', 'oui', 'On ne sait pas quelle part des rougegorges français migre.')],
      sansSource: 'Les petits trajets d’automne et de printemps figurent le changement de territoire ; leur fréquence est une valeur de jeu.'
    },
    pic: {
      milieux: { foret: 1, ripisylve: .6 },
      trajets: [...ar('foret', 'ripisylve', [0, 1], 'jour', 'nourriture', .3), ...ar('foret', 'ripisylve', [2, 3], 'jour', 'nourriture', .5)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'vol', portee: { m: [0, 50000], sens: 'dispersion' },
      resume: 'Très sédentaire chez nous, il reste près des grands arbres. Dans le nord de l’Europe, il part au loin quand les cônes manquent.',
      faits: [f('Son territoire de nid va d’environ 4 à 60 ha selon le milieu. En Europe de l’Ouest, les jeunes s’installent rarement à plus de 50 km de leur lieu de naissance.', 'Larousse, encyclopédie de la vie sauvage', 'https://www.larousse.fr/encyclopedie/vie-sauvage/pic_épeiche/184860', 'synthese', 'oui'),
        f('Un oiseau bagué en Finlande a été retrouvé en janvier dans les Pyrénées-Atlantiques, à 1 830 km.', 'Larousse, encyclopédie de la vie sauvage', 'https://www.larousse.fr/encyclopedie/vie-sauvage/pic_épeiche/184860', 'synthese', 'oui')],
      sansSource: 'Le va-et-vient entre la forêt et les arbres de la rivière est une hypothèse de jeu, plausible.'
    },
    cerf: {
      milieux: { foret: 1, prairie: .4, ripisylve: .4, montagne: .3 },
      trajets: [...ar('foret', 'ripisylve', [0, 1, 2, 3], 'crepuscule', 'nourriture', .4), ...ar('ripisylve', 'prairie', [0, 1, 2, 3], 'nuit', 'nourriture', .4, 'crepuscule'),
        t('foret', 'montagne', [0, 1], 'crepuscule', 'nourriture', .2), t('montagne', 'foret', [2], 'crepuscule', 'reproduction', .4)],
      presence: p(A, A, A, A), raison: {},
      moment: 'nuit', allure: 'marche', portee: { m: [0, 10000], sens: 'domaine vital' },
      resume: 'Il se repose le jour à couvert et se nourrit surtout la nuit. Pour le brame, le mâle rejoint des secteurs éloignés de ceux du printemps.',
      faits: [f('Une dizaine de kilomètres séparent en général les lieux où le mâle se nourrit, de février à juillet, de ceux du brame.', 'Office français de la biodiversité, fiche du MOOC Trame verte et bleue, 2021', 'https://trameverteetbleue.fr/sites/default/files/references_bibliographiques/mooc_tvb_fiche_espece_-_cerf_elaphe.pdf', 'synthese', 'oui'),
        f('Une biche vit sur 500 à 2 000 ha ; un mâle peut en parcourir plusieurs milliers.', 'Office français de la biodiversité, fiche du MOOC Trame verte et bleue, 2021', 'https://trameverteetbleue.fr/sites/default/files/references_bibliographiques/mooc_tvb_fiche_espece_-_cerf_elaphe.pdf', 'synthese', 'oui')],
      sansSource: 'La montée d’été et le retour au brame par la montagne du jeu : l’espèce monte jusqu’à 2 300 m environ, mais ce trajet précis est un choix de jeu.'
    },
    martin: {
      milieux: { ripisylve: 1, marais: .4 },
      trajets: [t('ripisylve', 'marais', [1], 'jour', 'dispersion', .3), t('ripisylve', 'marais', [2, 3], 'jour', 'hivernage', .5), t('marais', 'ripisylve', [0], 'jour', 'reproduction', .6)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'vol-bas', portee: null,
      resume: 'Il ne quitte pas l’eau. Les jeunes sont vite chassés du territoire, et le gel pousse les oiseaux vers des eaux libres.',
      faits: [f('Surtout sédentaire en France, il abandonne les sites pris par le gel. Hors période de nid, on le voit régulièrement sur le littoral.', 'Cahiers d’habitats « Oiseaux », fiche projet, MEEDDAT et MNHN', 'https://inpn.mnhn.fr/docs-web/docs/download/440882', 'synthese', 'oui'),
        f('Une rivière accueille d’ordinaire un à trois couples pour dix kilomètres.', 'Cahiers d’habitats « Oiseaux », fiche projet, MEEDDAT et MNHN', 'https://inpn.mnhn.fr/docs-web/docs/download/440882', 'synthese', 'oui')],
      sansSource: 'La même fiche dit qu’il évite en général les eaux saumâtres : son hiver au marais du jeu suppose des secteurs d’eau douce.'
    },
    calopteryx: {
      milieux: { ripisylve: 1 },
      trajets: [],
      presence: p(D, A, X, X), raison: { 0: 'Surtout des larves ; premiers adultes en fin de saison', 2: 'Stade larvaire, dans la rivière', 3: 'Stade larvaire, dans la rivière' },
      moment: 'jour', allure: 'vol-bas', portee: { m: [0, 865], sens: 'dispersion' },
      resume: 'Il reste chez lui. La plupart des adultes passent leur vie sur quelques dizaines de mètres de rivière.',
      faits: [f('Sur le Loir, environ trois adultes sur quatre ont été revus à moins de 150 m du premier point de capture. Le plus long trajet mesurait 865 m.', 'Chaput-Bardy et al., PLoS ONE, 2010', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2872669', 'etude', 'oui', 'Seule la rivière était suivie, sur 1 050 m : des trajets plus longs ou à terre ont pu échapper aux chercheurs.'),
        f('Sur 381 adultes revus dans une rivière anglaise, cinq seulement avaient dépassé 500 m. Ces rares voyageurs aident l’espèce à s’étendre.', 'Ward et Mill, European Journal of Entomology, 2007', 'https://lindat.mff.cuni.cz/services/catalog/view/uuid:c7bd2f6b-aac1-430f-af95-20d1aac374e3', 'etude', 'extrait')],
      sansSource: 'Les saisons de présence des adultes et des larves.'
    },
    rousse: {
      milieux: { tourbiere: 1, foret: .6, prairie: .5, ripisylve: .4, mare: .3, montagne: .3 },
      trajets: [t('foret', 'ripisylve', [3, 0], 'nuit', 'reproduction', .4), t('ripisylve', 'prairie', [3, 0], 'nuit', 'reproduction', .4), t('prairie', 'tourbiere', [3, 0], 'nuit', 'reproduction', .8), t('prairie', 'mare', [3, 0], 'nuit', 'reproduction', .3),
        t('tourbiere', 'prairie', [0, 1], 'nuit', 'nourriture', .6), t('mare', 'prairie', [0, 1], 'nuit', 'nourriture', .3), t('prairie', 'ripisylve', [0, 1], 'nuit', 'nourriture', .4), t('ripisylve', 'foret', [0, 1], 'nuit', 'nourriture', .4),
        t('prairie', 'tourbiere', [2], 'nuit', 'hivernage', .5), t('foret', 'ripisylve', [2], 'nuit', 'hivernage', .4), t('montagne', 'ripisylve', [2], 'nuit', 'hivernage', .2), t('ripisylve', 'montagne', [0], 'nuit', 'nourriture', .2)],
      presence: p(A, A, A, D), raison: { 3: 'Hivernage, souvent dans l’eau ; les premières pontes viennent dès la fin de saison' },
      moment: 'nuit', allure: 'saut', portee: null,
      resume: 'Elle pond dès la fin de l’hiver, puis gagne les bois et les prés frais. Beaucoup reviennent hiverner dans l’eau.',
      faits: [f('En Bourgogne, les pontes culminent vers début mars. Ensuite, on la trouve surtout dans les forêts de feuillus, puis dans les prairies et le bocage.', 'Amphibiens de Bourgogne, Bourgogne-Nature hors-série 11, 2012', 'https://bfcnature.fr/wp-content/uploads/2024/08/BNHS11_grenouille_rousse.pdf', 'synthese', 'oui'),
        f('En altitude, des grenouilles suivies par radio ont hiverné dans des ruisseaux, des sources ou une mare ; aucune n’est restée à terre.', 'Ludwig, Sinsch et Pelster, Herpetological Journal, 2013', 'https://thebhs.org/publications/the-herpetological-journal/volume-23-number-3-july-2013/707-01-migratory-behaviour-during-autumn-and-hibernation-site-selection-in-common-frogs-i-rana-temporaria-i-at-high-altitude', 'etude', 'extrait', 'Petit nombre d’animaux : 15 suivis, 8 sites d’hiver connus.')],
      sansSource: 'Des individus sont signalés à plusieurs kilomètres d’une mare, sans mesure précise : pas de portée affichée. L’heure des trajets est un choix de jeu.'
    },
    nacre: {
      milieux: { tourbiere: 1 },
      trajets: [],
      presence: p(X, A, X, X), raison: { 0: 'Stade larvaire : chenille sur la canneberge', 2: 'Diapause : très jeune chenille', 3: 'Diapause : très jeune chenille' },
      moment: 'jour', allure: 'vol-bas', portee: { m: [0, 13000], sens: 'dispersion' },
      resume: 'Il reste dans sa tourbière. Quelques rares adultes en rejoignent une autre, parfois très loin, et peuvent la repeupler.',
      faits: [f('Dans un paysage de 220 km² et 14 sites favorables, 26 passages d’un site à l’autre ont été relevés, jusqu’à 13 km.', 'Baguette, Ecography, 2003', 'https://bvbvf1.bib-bvb.de/vufind/PrimoRecord/cdi_proquest_miscellaneous_18792825', 'etude', 'extrait')],
      sansSource: 'Le stade d’hiver et les dates de vol. La carte n’a qu’une tourbière : ces voyages rares se font hors de la carte.'
    },
    chamois: {
      milieux: { montagne: 1, foret: .4 },
      trajets: [t('montagne', 'foret', [1], 'jour', 'repos', .3), t('foret', 'montagne', [1], 'crepuscule', 'nourriture', .3)],
      presence: p(A, A, A, A), raison: {},
      moment: 'jour', allure: 'marche', portee: null,
      resume: 'L’été, il monte, et cherche parfois l’ombre des arbres quand il fait chaud. L’hiver, il descend vers des pentes raides et ensoleillées.',
      faits: [f('Au Grand Paradis, les mâles suivis par GPS vivaient vers 2 200 à 2 500 m en été, et redescendaient vers 2 000 m ou plus bas en hiver.', 'Corlatti, Cotza et Nelli, Ecology and Evolution, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8207148', 'etude', 'oui', 'Mâles seulement ; l’usage de la forêt en hiver n’y est pas décrit.'),
        f('Dans le Parc national suisse, la forêt leur sert de refuge contre la chaleur de l’été.', 'Anderwald et al., Movement Ecology, 2024', 'https://movementecologyjournal.biomedcentral.com/articles/10.1186/s40462-024-00449-x', 'etude', 'oui')],
      sansSource: 'La descente d’hiver se fait dans la montagne même : aucune source lue ne la décrit jusqu’en forêt. Il ne va ni à la prairie, ni aux milieux humides.'
    },
    apollon: {
      milieux: { montagne: 1 },
      trajets: [],
      presence: p(X, A, X, X), raison: { 0: 'Stade larvaire, puis chrysalide', 2: 'Stade de l’œuf, après les derniers vols de septembre', 3: 'Diapause : œuf' },
      moment: 'jour', allure: 'vol', portee: { m: [0, 1840], sens: 'dispersion' },
      resume: 'Il ne quitte pas la montagne, mais plane bien d’une pelouse à l’autre. Il vole l’été, par temps ensoleillé.',
      faits: [f('Marqués puis recapturés, des adultes faisaient en moyenne 260 m par jour, avec un maximum de 1 840 m. Des trajets de plus de 10 km sont aussi connus.', 'Merlet et Houard, synthèse sur le Semi-Apollon, Opie et MNHN, 2012', 'https://inpn.mnhn.fr/docs-web/docs/download/441149', 'synthese', 'oui', 'La synthèse porte sur une espèce voisine et cite l’Apollon en comparaison.'),
        f('L’adulte vole de juin à septembre ; l’espèce passe l’hiver sous forme d’œuf.', 'Fiche Apollon, Parc national de la Vanoise, 2022', 'https://vanoise-parcnational.fr/sites/vanoise-parcnational.fr/files/documents/downloads/apollon.pdf', 'source', 'oui')],
      sansSource: 'Aucun trajet vers la forêt ou la prairie : choix du jeu, car il lui faut des pelouses ouvertes avec ses plantes hôtes.'
    },
    pelodyte: {
      milieux: { marais: 1, prairie: .5, mare: .4, bocage: .3 },
      trajets: [t('prairie', 'marais', [3, 0], 'nuit', 'reproduction', .7), t('prairie', 'mare', [3, 0], 'nuit', 'reproduction', .3), t('bocage', 'prairie', [3, 0], 'nuit', 'reproduction', .3), t('marais', 'prairie', [0, 1], 'nuit', 'nourriture', .6), t('mare', 'prairie', [0, 1], 'nuit', 'nourriture', .3), t('prairie', 'bocage', [2], 'nuit', 'hivernage', .3)],
      presence: p(A, A, D, D), raison: { 2: 'Entrée en hivernage en octobre ou novembre', 3: 'Hivernage à terre ; réveil dès la mi-février' },
      moment: 'nuit', allure: 'saut', portee: { m: [0, 1200], sens: 'dispersion' },
      resume: 'Il rejoint l’eau dès la fin de l’hiver pour pondre. Le reste du temps, il vit à terre, caché le jour et actif la nuit.',
      faits: [f('Un animal marqué a été repris à plus de 1,2 km de son point de départ.', 'Sordello, synthèse sur le Pélodyte ponctué, MNHN, 2012', 'https://inpn.mnhn.fr/docs-web/docs/download/441096', 'synthese', 'oui', 'Un seul individu : ce n’est pas une distance habituelle.'),
        f('Les adultes semblent circuler entre plusieurs points d’eau voisins et trouvent facilement de nouveaux sites.', 'Sordello, synthèse sur le Pélodyte ponctué, MNHN, 2012', 'https://inpn.mnhn.fr/docs-web/docs/download/441096', 'synthese', 'oui')],
      sansSource: 'Son domaine vital est inconnu d’après cette synthèse. Dans le Midi, une seconde ponte a lieu en automne : le jeu ne la montre pas.'
    },
    avocette: {
      milieux: { marais: 1 },
      trajets: [],
      presence: p(A, A, D, A), raison: { 2: 'Les nicheurs se dispersent dès août ; les hivernants arrivent surtout à partir de novembre' },
      moment: 'tous', allure: 'vol', portee: null,
      resume: 'Elle voyage loin, mais de marais en vasière : elle ne visite pas les milieux voisins. En hiver, d’autres avocettes arrivent du nord.',
      faits: [f('La France en compte le plus de décembre à février. Le littoral entre le Morbihan et la Gironde reçoit environ 80 % des hivernantes.', 'Cahiers d’habitats « Oiseaux », fiche projet, MEEDDAT et MNHN', 'https://inpn.mnhn.fr/docs-web/docs/download/440808', 'synthese', 'oui'),
        f('Dès août, une partie des nicheuses gagne l’Espagne ou le Portugal ; d’autres vont vers la mer du Nord et l’Angleterre.', 'Cahiers d’habitats « Oiseaux », fiche projet, MEEDDAT et MNHN', 'https://inpn.mnhn.fr/docs-web/docs/download/440808', 'synthese', 'oui')],
      sansSource: 'Aucune distance chiffrée. L’activité de jour comme de nuit, au gré des marées, n’est pas sourcée ici.'
    },
    leste: {
      milieux: { marais: 1 },
      trajets: [],
      presence: p(D, A, X, X), raison: { 0: 'Stade larvaire ; premiers adultes à la mi-mai', 2: 'Diapause : œuf', 3: 'Diapause : œuf' },
      moment: 'jour', allure: 'vol-bas', portee: null,
      resume: 'Il ne quitte pas les marais saumâtres. L’adulte ne vole que quelques semaines ; l’espèce passe l’hiver dans l’œuf.',
      faits: [f('En Camargue, les adultes ont été vus de la mi-mai à la mi-juillet. L’œuf attend le printemps suivant pour éclore.', 'Lambret, Martinia 26 (1-2), 2010', 'https://martinia.insectes.org/wp-content/uploads/2024/12/2644-Martinia-261-2-Lambret-2010a.pdf', 'etude', 'oui', 'Dates de Camargue : elles peuvent différer sur la côte atlantique.'),
        f('Des adultes nés dans une mare peuvent en rejoindre une autre, proche, où l’espèce ne s’est pas reproduite.', 'Lambret, Martinia 26 (3-4), 2010', 'https://martinia.insectes.org/wp-content/uploads/2024/12/2646-Lambret_263-4_OK.pdf', 'etude', 'oui', 'Possibilité évoquée par l’auteur, non mesurée.')],
      sansSource: 'Aucune distance trouvée. L’endroit où les jeunes adultes mûrissent, pendant au moins 15 jours, n’est pas précisé.'
    }
  };
})();
