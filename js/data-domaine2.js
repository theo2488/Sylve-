'use strict';
// ---------- Le domaine, suite : bocage, forêt, ripisylve, tourbière, marais saumâtre, montagne ----------
// À charger après js/data.js. Ce fichier complète SYLVE.domaine sans rien écraser.
// Une activité par milieu : bois de haie ; bois ; bois de rive ; tourbe et cultures humides ; pré-salé ; estive.
// Champs ajoutés aux faits, pour la relecture avant publication (à ne pas afficher) :
//   relu  : 'oui' (vu dans la source le 29 décembre 2026), 'extrait' (vu dans un résultat de recherche), 'non' (source inaccessible)
//   doute : ce que le relecteur doit savoir avant de publier
(function () {
  const D = window.SYLVE.domaine;
  const PALIERS = ['à surveiller', 'installée', 'sérieuse', 'grave'];
  // Adresses citées plusieurs fois
  const OFB_HAIES = 'https://ofb.gouv.fr/valoriser-ses-haies';
  const OFB_TAMPON = 'https://ofb.gouv.fr/conception-et-implantation-une-zone-tampon';
  const IGN = 'https://www.ign.fr/publications-de-l-ign/institut/kiosque/publications/docs_thematiques/memento-2024.pdf';
  const TASSEMENT = 'https://draaf.auvergne-rhone-alpes.agriculture.gouv.fr/IMG/pdf/2024-05-02_webinaire_tassement.pdf';
  const BOIS_MORT = 'https://www.waldwissen.net/fr/habitat-forestier/protection-de-la-nature/bois-mort-en-foret';
  const FUTAIE = 'https://www.ofme.org/documents/Sylvi/2020_Foret-Nature_n156_apports-futaie-irreg.pdf';
  const OSIER = 'https://www.parc-loire-anjou-touraine.fr/en/territory/culture/willow-plantations-and-basketry';
  const TOURBE_BRGM = 'https://mineralinfo.fr/sites/default/files/documents/2021-03/tourbe_rr-40890-fr_1999.pdf';
  const PHOSPHORE_TOURBE = 'https://literatur.thuenen.de/digbib_extern/dn070239.pdf';
  const REMISE_EN_EAU = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7118086/';
  const PRE_SALE = 'https://info.agriculture.gouv.fr/gedei/site/bo-agri/document_administratif-319cd53c-e6ff-4275-aca1-32b64516045b/telechargement';
  const HARVEY = 'https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2019.00151/full';
  const AIGUILLON = 'https://www.parcs-naturels-regionaux.fr/sites/federationpnr/files/document/centre_de_ressources/Marais%20Poitevin%20depolde%CC%81risation.pdf';
  const SCHAFALP = 'https://herdenschutzschweiz.ch/fileadmin/doc/Berichte/Studien/Synthesebericht_SchafAlp.pdf';
  const SCNAT = 'https://biodiversitaet2026.scnat.ch/wp-content/uploads/2026/01/SCNAT_Biodiversite2026_08_Milieux_alpins_FR.pdf';
  const SENAT_LOUP = 'https://www.senat.fr/rap/r25-699/r25-6996.html';
  const RTM = 'https://www.academie-agriculture.fr/system/files_force/publications/notes-synthese/fiche405foretlimiterisque.pdf?download=1';

  const methodes = {
    // ----- Bocage : bois de haie -----
    'bocage-trad': { nom: 'Têtards et haies plessées', d: 'Des arbres taillés en tête, des haies tressées à la main, des fagots et des bûches.', faits: [
      { t: 'Le creux des vieux arbres têtards abrite des pics, des mésanges, des chouettes, des chauves-souris et des insectes du bois comme le pique-prune.', src: 'note nationale « trognes », 2026', lien: 'https://draaf.grand-est.agriculture.gouv.fr/IMG/pdf/note_nationale_biodiversite_trognes.pdf', preuve: 'source', relu: 'oui' },
      { t: 'Le plessage se pratique de novembre à mars, hors gel, avec des outils à main comme la serpe et le croissant.', src: 'CAUE de la Sarthe', lien: 'https://www.paysages.pays-de-la-loire.developpement-durable.gouv.fr/IMG/pdf/DOC06-CAUE72-plessage-2.pdf', preuve: 'source', relu: 'oui', doute: 'La fiche cite aussi la tronçonneuse parmi les outils.' }],
      sansSource: 'La quantité de bois et le temps de travail de cette méthode sont des valeurs de jeu.' },
    'bocage-int': { nom: 'Coupe à blanc en plaquettes', d: 'Toute la haie coupée d’un seul coup par une machine, puis broyée en plaquettes.', faits: [
      { t: 'Un grappin coupeur monté sur un engin abat 40 à 60 m³ de bois de haie en une heure.', src: 'Civam des Pays de la Loire, guide des haies bocagères', lien: 'https://www.agroforesterie.fr/actualites/2020/documents/gerer-valoriser-haies-bocageres-Civam-Pays-de-la-loire-2020.pdf', preuve: 'source', relu: 'oui', doute: 'Débit de l’outil, pas de la coupe à blanc en particulier. Le guide ne porte pas de date ; l’adresse dit 2020.' },
      { t: 'L’Office français de la biodiversité conseille de garder la coupe à blanc pour de courtes longueurs, dans un bocage continu où la repousse est prévue.', src: 'OFB, « Valoriser ses haies »', lien: OFB_HAIES, preuve: 'source', relu: 'oui', doute: 'C’est une recommandation, pas une mesure.' }],
      sansSource: 'La perte de rétention pendant deux années et l’effet sur les auxiliaires sont des valeurs de jeu.' },
    'bocage-agro': { nom: 'Coupe par tronçons', d: 'Un morceau de haie coupé à la fois. Le reste demeure en place pendant la repousse.', faits: [
      { t: 'Un kilomètre de haie donne de 1 à 17 tonnes de bois sec par an, selon le type de haie et les essences.', src: 'OFB, « Valoriser ses haies »', lien: OFB_HAIES, preuve: 'source', relu: 'oui', doute: 'Vaut pour les haies en général, pas pour cette seule méthode.' },
      { t: 'Le Label Haie fait contrôler la gestion des haies par un organisme indépendant. Il ouvre droit au « bonus haie » de la politique agricole commune.', src: 'OFB, « Valoriser ses haies »', lien: OFB_HAIES, preuve: 'source', relu: 'oui', doute: 'Les aides changent souvent : vérifier la date avant publication.' }],
      sansSource: 'Le rythme de coupe et le rapport de récolte entre les trois méthodes sont des valeurs de jeu.' },

    // ----- Forêt : bois -----
    'foret-trad': { nom: 'Taillis sous futaie', d: 'Des souches coupées souvent pour le bois de feu, sous quelques grands arbres gardés pour la charpente.', faits: [
      { t: 'En 1376, une ordonnance de Charles V demande de garder de jeunes arbres d’avenir lors des coupes.', src: 'Encyclopædia Universalis, « La forêt française »', lien: 'https://www.universalis.fr/encyclopedie/forets-la-foret-un-milieu-naturel-riche-et-diversifie/5-la-foret-francaise/', preuve: 'source', relu: 'oui' },
      { t: 'À partir du dix-huitième siècle, des taillis sont coupés à moins de dix ans. Leur bois devient souvent du charbon, pour les forges et les verreries.', src: 'Encyclopædia Universalis, « La forêt française »', lien: 'https://www.universalis.fr/encyclopedie/forets-la-foret-un-milieu-naturel-riche-et-diversifie/5-la-foret-francaise/', preuve: 'source', relu: 'oui', doute: 'Seul le début de l’article est en accès libre.' }],
      sansSource: 'Les effets de cette méthode sur le sol et la faune n’ont pas de source chiffrée dans les notes.' },
    'foret-int': { nom: 'Coupe rase et replantation', d: 'Toute la parcelle coupée en une fois, puis replantée d’une seule essence. Les engins roulent partout.', faits: [
      { t: 'En forêt de Chantilly, sans couloirs réservés, les engins ont roulé en moyenne sur 34 % de la surface des chantiers, et jusqu’à 60 % sur certains.', src: 'DRAAF Auvergne-Rhône-Alpes, webinaire de 2024', lien: TASSEMENT, preuve: 'etude', relu: 'oui', doute: 'Une seule forêt ; les chantiers suivis ne sont pas décrits comme des coupes rases.' },
      { t: 'L’essentiel du tassement du sol se fait dès les un à trois premiers passages d’engin.', src: 'DRAAF Auvergne-Rhône-Alpes, webinaire de 2024', lien: TASSEMENT, preuve: 'synthese', relu: 'oui' },
      { t: 'La forêt française produit en moyenne 5,4 m³ de bois par hectare et par an. Un peu moins de la moitié est en peuplements d’une seule essence.', src: 'IGN, mémento 2024', lien: IGN, preuve: 'source', relu: 'oui', doute: 'Production brute de 2014 à 2022 ; 4,4 m³ une fois ôtés les arbres morts. Vaut pour toute la forêt, pas pour cette méthode.' }],
      sansSource: 'Aucune source lue ne chiffre les effets écologiques d’une coupe rase. Les valeurs du jeu sont un avis.' },
    'foret-agro': { nom: 'Futaie irrégulière', d: 'Des arbres de tous âges, récoltés un par un ou par petits groupes. Le couvert reste en place.', faits: [
      { t: 'Dans un réseau de parcelles suivies en France et en Europe, chaque coupe prend en général 10 à 20 % du volume. Les feuillus reçoivent une coupe tous les 7 à 12 ans.', src: 'Forêt.Nature, 2020', lien: FUTAIE, preuve: 'source', relu: 'oui' },
      { t: 'Dans ce même réseau, les plus belles qualités font 20 % du volume récolté et 47 % des recettes.', src: 'Forêt.Nature, 2020', lien: FUTAIE, preuve: 'source', relu: 'oui', doute: 'Réseau animé par des praticiens de la méthode ; pas de comparaison avec une autre sylviculture.' },
      { t: 'En forêt de Belval, dans la Marne, les jeunes plants ont reculé depuis 1998, surtout à cause du gibier.', src: 'Forêt.Nature, 2020', lien: FUTAIE, preuve: 'etude', relu: 'oui', doute: 'Une seule chênaie.' }] },

    // ----- Ripisylve : bois de rive -----
    'ripisylve-trad': { nom: 'Saules têtards et osier', d: 'Des saules coupés en hiver, dont les jeunes tiges servent à la vannerie.', faits: [
      { t: 'Dans le parc Loire-Anjou-Touraine, l’osier se récolte après les premières gelées. Une souche donne pendant quinze à vingt ans.', src: 'Parc naturel régional Loire-Anjou-Touraine', lien: OSIER, preuve: 'source', relu: 'oui' },
      { t: 'À la fin des années 1960, l’arrivée du plastique a mis le métier en crise. Une trentaine d’osiériculteurs et de vanniers en vivent encore à Villaines-les-Rochers.', src: 'Parc naturel régional Loire-Anjou-Touraine', lien: OSIER, preuve: 'source', relu: 'oui', doute: 'Page sans date : l’effectif actuel est à vérifier.' }],
      sansSource: 'L’effet des saules têtards sur l’eau est une valeur de jeu.' },
    'ripisylve-int': { nom: 'Peupleraie', d: 'Des peupliers plantés en lignes sur toute la rive, récoltés jeunes.', faits: [
      { t: 'Le peuplier produit en moyenne 12 à 15 m³ de bois par hectare et par an. Il sert surtout aux emballages légers et au contreplaqué.', src: 'DRAAF Nouvelle-Aquitaine, 2024', lien: 'https://draaf.nouvelle-aquitaine.agriculture.gouv.fr/IMG/pdf/vf_bd_fiche_essence_peuplier_2024.pdf', preuve: 'source', relu: 'oui', doute: 'Fiche régionale.' },
      { t: 'Sur un site au bord de la Garonne, l’élimination du nitrate la plus rapide a été mesurée sous la rive naturelle, devant la peupleraie, puis les cultures. Elle varie beaucoup d’un puits et d’un mois à l’autre.', src: 'Sánchez-Pérez et al., 2003', lien: 'https://hess.copernicus.org/articles/7/87/2003/hess-7-87-2003.pdf', preuve: 'etude', relu: 'oui', doute: 'Deux puits par milieu ; le classement ne porte que sur les valeurs les plus hautes. L’autre puits de la rive naturelle était très lent.' }],
      sansSource: 'La baisse de 30 % de la rétention d’azote sous peupleraie est une valeur de jeu.' },
    'ripisylve-agro': { nom: 'Bande boisée jardinée', d: 'Une bande d’arbres continue le long de l’eau, coupée par petits bouquets.', faits: [
      { t: 'Une bande boisée abaisse d’environ 3 °C la température la plus haute du cours d’eau. Ce résultat vient de dix études d’Amérique du Nord, de Nouvelle-Zélande et du Royaume-Uni.', src: 'revue systématique, Environmental Evidence, 2012', lien: 'https://link.springer.com/article/10.1186/2047-2382-1-3', preuve: 'synthese', relu: 'oui', doute: 'Entre 2,1 et 4,3 °C. Aucune étude française ; l’effet sur la température moyenne n’est pas établi.' },
      { t: 'Les coupes à blanc sont particulièrement dommageables aux boisements de rive.', src: 'OFB, « Valoriser ses haies »', lien: OFB_HAIES, preuve: 'source', relu: 'oui', doute: 'Avis d’organisme, sans mesure sur la page.' }],
      sansSource: 'La récolte de bois de cette méthode est une valeur de jeu.' },

    // ----- Tourbière : tourbe et cultures humides -----
    'tourbiere-trad': { nom: 'Extraction de tourbe', d: 'La tourbe découpée, séchée, puis brûlée ou vendue. Elle ne se reforme pas à l’échelle d’une vie.', faits: [
      { t: 'En France, l’extraction a culminé en 1845, avec environ 646 000 tonnes de tourbe sèche.', src: 'BRGM, mémento « Tourbe », 1999', lien: TOURBE_BRGM, preuve: 'source', relu: 'oui' },
      { t: 'Dans les tourbières françaises, la tourbe s’épaissit en moyenne de 0,6 millimètre par an.', src: 'BRGM, mémento « Tourbe », 1999', lien: TOURBE_BRGM, preuve: 'source', relu: 'oui' },
      { t: 'Sur place, un hectare d’extraction perd environ 2,8 tonnes de carbone par an sous forme de gaz carbonique, contre 7,9 pour un hectare de culture sur tourbe drainée. La tourbe emportée est comptée à part.', src: 'GIEC, supplément « Zones humides », 2013', lien: 'https://www.ipcc-nggip.iges.or.jp/public/wetlands/pdf/Wetlands_separate_files/WS_Chp2_Drained_Inland_Organic_Soils.pdf', preuve: 'synthese', relu: 'oui', doute: 'Valeurs par défaut pour les zones boréale et tempérée. Fourchettes : 1,1 à 4,2 et 6,5 à 9,4.' }] },
    'tourbiere-int': { nom: 'Drainage et mise en culture', d: 'Des fossés abaissent l’eau, puis on cultive ou on fait pâturer la tourbe asséchée.', faits: [
      { t: 'En zone tempérée, une culture sur tourbe drainée émet environ 36 tonnes d’équivalent CO₂ par hectare et par an, une prairie drainée en profondeur environ 28.', src: 'van Giersbergen et al., 2025', lien: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12673095', preuve: 'synthese', relu: 'oui', doute: 'Marge d’environ 8 et 6 tonnes. La prairie est celle d’un sol riche.' },
      { t: 'Les sols riches en matière organique, une fois drainés, couvrent moins de 2 % des terres agricoles de l’Union européenne. Ils font environ 20 % des émissions de l’agriculture.', src: 'Cour des comptes européenne, 2021', lien: 'https://op.europa.eu/webpub/eca/special-reports/cap-and-climate-16-2021/en', preuve: 'synthese', relu: 'oui' }],
      sansSource: 'Le rendement des cultures et la vitesse d’affaissement du jeu sont des valeurs de jeu.' },
    'tourbiere-agro': { nom: 'Cultures sur nappe haute', d: 'Roseau, massette ou sphaigne, cultivés sans abaisser l’eau.', faits: [
      { t: 'Dans le nord de l’Allemagne, ces cultures émettraient de 0 à 8 tonnes d’équivalent CO₂ par hectare et par an, selon la plante et la hauteur de l’eau.', src: 'Schäfer et al., 2022', lien: 'https://link.springer.com/doi/10.1007/s10113-022-01900-8', preuve: 'synthese', relu: 'oui', doute: 'Estimations des auteurs, pas des mesures directes ; tourbières alcalines seulement, la sphaigne n’y est pas chiffrée.' },
      { t: 'En Allemagne, la sphaigne cultivée donne surtout 3 à 6 tonnes de matière sèche par hectare et par an. Elle coûte encore trop cher à produire face à la tourbe.', src: 'Gaudig et al., 2018', lien: 'https://gret-perg.ulaval.ca/fileadmin/Fichiers/centre_recherche/Gaudig_et_al_2018_Mires_Peat_Sph_farming.pdf', preuve: 'synthese', relu: 'oui', doute: 'Au Canada, les rendements cités sont plus bas : 0,3 à 2 tonnes.' }] },

    // ----- Marais saumâtre : pré-salé -----
    'marais-trad': { nom: 'Agneaux de pré-salé', d: 'Des brebis et leurs agneaux sur l’herbe salée, ramenés à l’abri lors des grandes marées.', faits: [
      { t: 'Au Mont-Saint-Michel, l’agneau de pré-salé doit passer au moins 70 jours sur l’herbe salée, et au moins la moitié de sa vie.', src: 'cahier des charges homologué, arrêté du 29 septembre 2022', lien: PRE_SALE, preuve: 'source', relu: 'oui', doute: 'Un forfait de 90 jours, retraits compris, est aussi possible.' },
      { t: 'Le même texte limite le troupeau à 0,9 unité de gros bétail par hectare de marais. Aux grandes marées, les bêtes rentrent sur des parcelles de repli.', src: 'cahier des charges homologué, arrêté du 29 septembre 2022', lien: PRE_SALE, preuve: 'source', relu: 'oui' }] },
    'marais-int': { nom: 'Polder cultivé', d: 'Une digue ferme le marais à la mer. La terre est drainée et semée en céréales.', faits: [
      { t: 'Dans la baie de l’Aiguillon, une dizaine d’hectares de céréales ont été rendus à la mer pendant l’été 2020, par le recul d’une digue.', src: 'programme LIFE Baie de l’Aiguillon', lien: AIGUILLON, preuve: 'source', relu: 'oui' }],
      sansSource: 'Les notes ne donnent aucun rendement de céréales de polder. Le rendement et les pertes de rétention sont des valeurs de jeu.' },
    'marais-agro': { nom: 'Pâturage léger par secteurs', d: 'Peu de bêtes, déplacées d’un secteur à l’autre. Une partie du marais garde une herbe haute.', faits: [
      { t: 'Dans 22 marais salés de l’ouest du Royaume-Uni, plus le pâturage est fort, plus l’herbe est rase et plus le sol est tassé en surface.', src: 'Harvey et al., 2019', lien: HARVEY, preuve: 'etude', relu: 'oui' },
      { t: 'Dans ces mêmes marais, la force du pâturage n’a pas changé de façon visible le carbone du sol ni le nombre d’espèces de plantes.', src: 'Harvey et al., 2019', lien: HARVEY, preuve: 'etude', relu: 'oui' }],
      sansSource: 'La conduite par secteurs n’a pas de source propre au marais salé dans les notes. Ses effets sont des valeurs de jeu.' },

    // ----- Montagne : estive -----
    'montagne-trad': { nom: 'Troupeau gardé', d: 'Un berger et ses chiens mènent le troupeau tout l’été. Une partie du lait devient fromage sur place.', faits: [
      { t: 'Les Alpes françaises comptent environ 680 000 hectares d’alpages. La montée en estive dure au moins trois mois.', src: 'fiche du patrimoine culturel immatériel, transhumance', lien: 'https://www.culture.gouv.fr/Media/Medias-creation-rapide/Les-pratiques-et-savoir-faire-de-la-transhumance-en-France.pdf', preuve: 'source', relu: 'oui' },
      { t: 'En Suisse, une synthèse sur les moutons d’estive juge la garde permanente la plus favorable à la biodiversité. Elle précise que les preuves manquent encore.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'synthese', relu: 'oui', doute: 'Rapport en allemand, commandé par Agridea, Pro Natura, la fédération d’élevage ovin et le WWF Suisse ; travaux d’instituts publics.' },
      { t: 'Selon ce rapport, le salaire du berger n’est couvert qu’à partir d’environ 1 000 moutons.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'etude', relu: 'oui', doute: 'Coûts suisses de 2012.' }] },
    'montagne-int': { nom: 'Troupeau sans gardien', d: 'Un grand troupeau laissé libre tout l’été sur la même montagne. Peu de bras.', faits: [
      { t: 'En Suisse, quand les moutons restent libres tout l’été, ils surchargent le haut des pâtures et leurs lieux de repos.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'synthese', relu: 'oui', doute: 'Porte sur les moutons seulement.' },
      { t: 'Dans un essai suisse sur 79 agneaux, ceux laissés libres ont pris 96 grammes par jour, contre 112 en pâturage tournant. La race et l’herbe comptaient davantage.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'etude', relu: 'oui', doute: 'Va contre une récolte par bête plus forte. L’avantage du jeu doit venir du nombre de bêtes.' }],
      sansSource: 'La production de cette méthode et la terre perdue sont des valeurs de jeu.' },
    'montagne-agro': { nom: 'Pâturage par quartiers', d: 'La montagne partagée en quartiers. Le troupeau change de place selon l’herbe.', faits: [
      { t: 'Sur un alpage du Valais, le nombre d’espèces a augmenté d’environ 4 % après le passage au pâturage tournant.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'etude', relu: 'oui', doute: 'Un seul alpage, avec des moutons.' },
      { t: 'En Suisse, les alpages à moutons en pâturage tournant étaient en moyenne plus rentables que ceux au troupeau libre, à toutes les tailles de troupeau.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'etude', relu: 'oui', doute: 'Prix, aides et salaires suisses de 2012.' },
      { t: 'Sur des photos aériennes de huit alpages suisses, environ dix ans après ce changement, l’érosion ne montrait pas de tendance nette.', src: 'rapport SchafAlp, 2012', lien: SCHAFALP, preuve: 'etude', relu: 'oui', doute: 'Des photos prises au sol suggéraient plutôt un recul. Les auteurs jugent dix ans trop courts.' }] }
  };

  const amenagements = {
    talus: { nom: 'Haie sur talus', d: 'Une haie plantée sur une levée de terre, en travers de la pente.', regle: 'Dans le jeu, elle augmente la terre retenue par le bocage. Elle change peu l’azote.', faits: [
      { t: 'Une haie retient la terre aussi bien qu’une barrière de fagots au bout d’une dizaine d’années. Sur un talus, l’effet est immédiat.', src: 'OFB, zones tampons', lien: OFB_TAMPON, preuve: 'source', relu: 'oui', doute: 'La règle proposée en IV.4.11 (pleine efficacité après dix années, avec talus) est à accorder avec ce fait.' },
      { t: 'Entre 2017 et 2021, la France a perdu environ 23 500 kilomètres de haies par an. Les programmes en plantaient environ 3 000.', src: 'Vie-publique, d’après un rapport du CGAAER', lien: 'https://www.vie-publique.fr/en-bref/289261-agriculture-la-haie-un-atout-de-planification-ecologique', preuve: 'synthese', relu: 'oui' }] },
    couloirs: { nom: 'Couloirs pour les engins', d: 'Des passages fixes, toujours les mêmes, pour les machines de coupe.', regle: 'Dans le jeu, ils réduisent l’usure du sol à chaque coupe. Ils ne réparent pas un sol déjà tassé.', faits: [
      { t: 'Des couloirs de 4 mètres tous les 20 mètres limitent en théorie la surface roulée à 20 %.', src: 'DRAAF Auvergne-Rhône-Alpes, webinaire de 2024', lien: TASSEMENT, preuve: 'source', relu: 'oui', doute: 'Valeur calculée, pas mesurée.' },
      { t: 'Sans intervention, un sol forestier tassé met plusieurs dizaines d’années à retrouver ses pores.', src: 'DRAAF Auvergne-Rhône-Alpes, webinaire de 2024', lien: TASSEMENT, preuve: 'synthese', relu: 'oui' }] },
    boismort: { nom: 'Îlot de vieux bois', d: 'Un coin de forêt laissé sans coupe, où les arbres vieillissent et tombent.', regle: 'Dans le jeu, il fait monter la petite faune utile et retire un peu de bois à la récolte.', faits: [
      { t: 'En Suisse, environ un quart des espèces de la forêt ont besoin de bois mort. La plupart se maintiennent avec 20 à 50 m³ par hectare, les plus exigeantes avec plus de 100.', src: 'Lachat et al., institut WSL, 2019', lien: BOIS_MORT, preuve: 'synthese', relu: 'oui' },
      { t: 'La forêt française compte environ 9 m³ par hectare de bois mort sur pied ou renversé par le vent, et 18 m³ au sol.', src: 'IGN, mémento 2024', lien: IGN, preuve: 'source', relu: 'oui' }] },
    seuil: { nom: 'Effacement d’un seuil', d: 'Un petit barrage retiré du lit. L’eau et les poissons circulent de nouveau.', regle: 'Dans le jeu, l’eau de la rive va mieux. Pendant une année, une partie de la terre retenue repart vers le marais.', faits: [
      { t: 'En 2020, 104 459 obstacles étaient recensés sur les cours d’eau français.', src: 'OFB, continuité écologique', lien: 'https://ofb.gouv.fr/la-continuite-ecologique-des-cours-deau', preuve: 'source', relu: 'oui', doute: 'Recensement du 6 novembre 2020, outre-mer compris ; un chiffre plus récent existe peut-être.' },
      { t: 'Sur la Sélune, en Normandie, des signes du retour de l’anguille, de la lamproie marine et du saumon ont été vus près d’un an après la suppression du second barrage.', src: 'programme scientifique Sélune', lien: 'https://archimer.ifremer.fr/doc/00938/105024/117386.pdf', preuve: 'etude', relu: 'oui', doute: 'Deux grands barrages, pas un petit seuil.' },
      { t: 'Après ces travaux, les nutriments et la terre fine circulent de nouveau vers l’aval, surtout quand il pleut.', src: 'programme scientifique Sélune', lien: 'https://archimer.ifremer.fr/doc/00938/105024/117386.pdf', preuve: 'etude', relu: 'oui', doute: 'Aucune quantité dans le document.' }] },
    fosses: { nom: 'Fossés bouchés', d: 'Des barrages posés dans les fossés de la tourbière, pour que l’eau remonte.', regle: 'Dans le jeu, l’eau de la tourbière remonte vite. La tourbe déjà perdue ne revient pas.', faits: [
      { t: 'À La Guette, dans le Cher, un drain au bord d’une route a fait baisser l’eau. La tourbière, qui stockait du carbone, en perd désormais.', src: 'BRGM, projet Care-Peat', lien: 'https://www.brgm.fr/fr/projet-cours/care-peat-reduction-emissions-carbone-issues-tourbieres', preuve: 'etude', relu: 'oui', doute: 'Page de projet, de 2022, sans chiffre de flux.' },
      { t: 'Remettre une tourbière en eau fait remonter le méthane. Attendre réchauffe pourtant davantage à long terme, car le gaz carbonique s’accumule.', src: 'Günther et al., 2020', lien: REMISE_EN_EAU, preuve: 'etude', relu: 'oui', doute: 'Résultat de modèle, à l’échelle mondiale.' }] },
    recul: { nom: 'Recul de digue', d: 'La digue reconstruite plus loin dans les terres. La marée revient sur la bande libérée.', regle: 'Dans le jeu, il rend une part endiguée au marais. La récolte du polder y est perdue.', faits: [
      { t: 'Les prés salés et les vasières affaiblissent les vagues quand la mer submerge la côte.', src: 'programme LIFE Baie de l’Aiguillon', lien: AIGUILLON, preuve: 'source', relu: 'oui', doute: 'Énoncé général du document, sans mesure sur place.' }] },
    chiens: { nom: 'Parc de nuit et chiens', d: 'Le troupeau regroupé la nuit derrière des filets, avec des chiens de protection.', regle: 'Dans le jeu, il protège le troupeau du loup et demande des bras chaque été.', faits: [
      { t: 'En 2022, plus de 6 500 chiens protégeaient des troupeaux en France, 80 % de plus qu’en 2018.', src: 'Sénat, rapport r25-699', lien: SENAT_LOUP, preuve: 'synthese', relu: 'oui' },
      { t: 'L’aide publique à la protection atteignait environ 43 millions d’euros en 2025. Les éleveurs gardent 20 % de la dépense à leur charge.', src: 'Sénat, rapport r25-699', lien: SENAT_LOUP, preuve: 'synthese', relu: 'oui' }] },
    reboisement: { nom: 'Reboisement de protection', d: 'Des arbres plantés sur une pente nue pour tenir la terre. Le troupeau y perd de la place.', regle: 'Dans le jeu, il réduit la terre qui descend de la montagne. L’effet vient lentement.', faits: [
      { t: 'À Draix, un bassin boisé à 87 % perd environ 5 tonnes de terre par an et par hectare de sol nu. Un bassin voisin, boisé à 22 %, en perd environ 170.', src: 'Académie d’agriculture de France', lien: RTM, preuve: 'etude', relu: 'oui', doute: 'Les deux nombres sont rapportés à la seule surface dénudée (légende de la figure 1).' },
      { t: 'La restauration des terrains en montagne, encadrée par une loi de 1882, a reboisé environ 260 000 hectares. Elle a provoqué des conflits avec des agriculteurs et des éleveurs.', src: 'Académie d’agriculture de France', lien: RTM, preuve: 'synthese', relu: 'oui' }] }
  };

  // Situations prévues en IV.9.1 pour ces milieux, limitées à celles dont la source a été relue
  const situations = {
    phosphore: { nom: 'Après la remise en eau', d: 'La tourbière est de nouveau mouillée. Du phosphore peut en sortir pendant un temps.', paliers: PALIERS.slice(),
      sortie: 'Elle se ferme d’elle-même après quelques années.',
      approches: { complete: { nom: 'Remettre tout en eau', d: 'La tourbe cesse vite de se perdre. Le risque de phosphore est le plus fort.' }, progressive: { nom: 'Remettre en eau par étapes', d: 'Le risque est étalé. La tourbe non mouillée continue de se perdre.' } },
      faits: [{ t: 'Dans des tourbières remises en eau, le phosphore de l’eau du sol est le plus haut au bout de trois à cinq ans. Il reste élevé dix à vingt ans.', src: 'Krishnankutty et al., 2025', lien: PHOSPHORE_TOURBE, preuve: 'etude', relu: 'oui', doute: 'L’étude mesure l’eau dans la tourbe, pas ce qui part vers l’aval : à présenter comme un risque.' },
        { t: 'Pour le climat, repousser la remise en eau aggrave le réchauffement à long terme.', src: 'Günther et al., 2020', lien: REMISE_EN_EAU, preuve: 'etude', relu: 'oui', doute: 'Résultat de modèle.' }] },
    tassement: { nom: 'Le sol de la forêt est tassé', d: 'Les engins ont serré le sol. L’eau et les racines y entrent moins bien.', paliers: PALIERS.slice(),
      sortie: 'Elle se ferme lentement, quand les engins ne roulent plus hors des couloirs.',
      approches: { rien: { nom: 'Ne rien changer', d: 'Le sol reste comme il est.' }, couloirs: { nom: 'Fixer des couloirs', d: 'Le tassement ne gagne plus. Il ne se répare pas plus vite.' }, methode: { nom: 'Changer de méthode', d: 'Passer à la futaie irrégulière.' } },
      faits: [{ t: 'Les pores d’un sol forestier tassé mettent plusieurs dizaines d’années à revenir sans intervention.', src: 'DRAAF Auvergne-Rhône-Alpes, webinaire de 2024', lien: TASSEMENT, preuve: 'synthese', relu: 'oui' }] },
    loup: { nom: 'Le loup et l’estive', d: 'Le loup est présent dans le massif. Un troupeau sans protection peut perdre des bêtes.', paliers: PALIERS.slice(),
      sortie: 'Elle baisse tant que le troupeau est protégé ou gardé.',
      approches: { rien: { nom: 'Ne rien changer', d: 'Le risque reste le même.' }, chiens: { nom: 'Parc de nuit et chiens', d: 'Le troupeau est protégé. Il faut des bras chaque été.' }, berger: { nom: 'Revenir au troupeau gardé', d: 'Un berger reste avec les bêtes tout l’été.' } },
      faits: [{ t: 'Le ministère de l’Agriculture a compté 4 441 attaques en 2025, et près de 13 000 bêtes touchées, surtout des moutons.', src: 'ministère de l’Agriculture, cité par le Sénat, rapport r25-699', lien: SENAT_LOUP, preuve: 'synthese', relu: 'oui' }] },
    estive: { nom: 'L’estive se referme', d: 'Plus aucun troupeau ne monte. Les arbrisseaux gagnent sur l’herbe.', paliers: PALIERS.slice(),
      sortie: 'Elle se ferme quand un petit troupeau revient.',
      approches: { rien: { nom: 'Laisser faire', d: 'La montagne se boise peu à peu. L’herbe et ses fleurs reculent.' }, troupeau: { nom: 'Remettre un petit troupeau', d: 'Une part cultivée, avec un troupeau gardé ou conduit par quartiers.' } },
      faits: [{ t: 'En Suisse, un peu d’arbustes enrichit la flore des alpages, jusqu’à 30 à 50 % de la surface.', src: 'Académie suisse des sciences naturelles, 2026', lien: SCNAT, preuve: 'synthese', relu: 'oui' },
        { t: 'L’aulne vert fait exception : là où il s’étend, la diversité recule. Le risque d’érosion et d’avalanche peut augmenter.', src: 'Académie suisse des sciences naturelles, 2026', lien: SCNAT, preuve: 'synthese', relu: 'oui' },
        { t: 'Les surfaces d’estivage suisses ont diminué de 7 % depuis le milieu des années 1980.', src: 'Académie suisse des sciences naturelles, 2026', lien: SCNAT, preuve: 'synthese', relu: 'oui' }] }
  };

  const savoirs = {
    haies: { nom: 'Gestion durable des haies', d: 'Ouvre la coupe par tronçons dans le bocage.' },
    futaie: { nom: 'Futaie irrégulière', d: 'Ouvre la futaie irrégulière en forêt.' },
    rives: { nom: 'Soin des rives', d: 'Ouvre la bande boisée jardinée le long de la rivière.' },
    nappehaute: { nom: 'Cultures humides', d: 'Ouvre les cultures sur nappe haute dans la tourbière.' },
    estive: { nom: 'Conduite d’estive', d: 'Ouvre le pâturage par quartiers en montagne.' },
    herbus: { nom: 'Conduite des herbus', d: 'Ouvre le pâturage léger par secteurs au marais.' }
  };

  // Une clé déjà définie dans js/data.js garde sa valeur
  const completer = (cible, ajout) => Object.assign(cible, Object.fromEntries(Object.entries(ajout).filter(([k]) => !(k in cible))));
  completer(D.methodes, methodes);
  completer(D.amenagements, amenagements);
  completer(D.situations, situations);
  completer(D.savoirs, savoirs);
  completer(D.produits, { bois: 'Bois', tourbe: 'Tourbe', roseau: 'Roseau', agneau: 'Agneau' });
  completer(D.refus, { etat: 'L’état du domaine n’est pas assez bon, en moyenne sur deux années.' });
  // Niveaux 4 à 6 : noms fixés par le contrôle scientifique (31 décembre 2026)
  ['Grand village', 'Petit bourg', 'Bourg'].forEach((nom, i) => { if (!D.niveaux[4 + i]) D.niveaux[4 + i] = { nom }; });
})();
