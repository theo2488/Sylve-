// Données de Sylve : le guide. Tous les textes d'aide sont ici, et rien d'autre : bulles de départ, conseils au bon moment, page « Guide ».
// Ce fichier se corrige sans toucher au code. Trois règles :
//   1. un nombre du jeu ne s'écrit jamais à la main : {cle} est remplacé par la valeur lue dans js/economy.js (guideValeurs(), js/jeu/aide.js) ;
//   2. une idée par bulle, deux phrases au plus ; une page se lit en moins d'une minute ;
//   3. ce qui n'existe pas encore dans le jeu n'a pas de page. Pour une nouveauté : une page ici, et, s'il y a lieu, un conseil
//      (son déclencheur est dans CONSEILS, js/jeu/conseils.js) et un « Me montrer » (GUIDE_VA, js/jeu/aide.js). tests/guide.js vérifie les liens.
'use strict';

window.SYLVE.guide = {
  // ---------- les bulles de départ ----------
  // Dans l'ordre. Quand et où : TUTO, js/jeu/guide.js. deja : le texte si le geste est déjà fait, ou quand on revoit le guide.
  depart: {
    seve: { t: 'Voici ta sève. Chaque plante en produit sans arrêt, même quand tu ne fais rien.', ok: 'Compris' },
    planter: { t: 'Dépense ta sève ici : plante un premier pied. Il en produira à son tour.', deja: 'La pépinière. Tu y dépenses ta sève pour planter, et chaque pied en produit à son tour.' },
    carte: { t: 'Cette carte montre le prochain milieu à restaurer. La barre suit toute la sève récoltée : acheter ne la fait jamais reculer.', ok: 'Compris' },
    palier: { t: 'Continue avec la même espèce. Au {palier1}e pied planté, toute l’espèce produit ×{palierForce}.', deja: 'Une espèce passe un palier au {palier1}e pied planté : elle produit alors ×{palierForce}.', ok: 'Plus tard' },
    varier: { t: 'Plante maintenant une autre espèce. Une parcelle variée produit plus.', deja: 'Tu as déjà plusieurs espèces : c’est bien. Une parcelle variée produit plus, et une espèce qui prend toute la place rapporte moins.', ok: 'Plus tard' },
    chantier: { t: 'Le chantier est prêt, et il ne coûte rien. Lance les travaux : le champ labouré devient une prairie.', deja: 'Quand la barre est pleine, un bouton apparaît ici pour lancer le chantier. Il ne coûte rien.' },
    fin: { t: 'Tu sais l’essentiel. Le guide complet est ici, à tout moment ; de courts conseils viendront quand une nouveauté arrive.', ok: 'Terminer' }
  },

  // ---------- les conseils au bon moment ----------
  // Une courte bulle, une seule fois, la première fois qu'un système apparaît. page : la page du guide qui en dit plus.
  conseils: {
    paliers: { t: 'Au {palier1}e pied planté d’une même espèce, toute l’espèce produit ×{palierForce}. Le compte à rebours est écrit sous son nom.', page: 'paliers' },
    rencontre: { t: 'Un animal est là. Observe-le : il offre de la sève, et sa première visite compte pour toujours. Il t’attend sans partir.', page: 'rencontres' },
    sortie: { t: 'Tu as assez d’Émerveillement pour une sortie naturaliste : une rencontre tout de suite.', page: 'sorties' },
    milieux: { t: 'Tu as plusieurs milieux. Ce bouton mène à chacun, et sa fiche permet d’aller le visiter de près.', page: 'visiter' },
    herbier: { t: 'Chaque espèce nouvelle entre dans l’herbier. Ta première observation d’un animal ajoute un peu de sève pour toujours.', page: 'collection' },
    saison: { t: 'La saison a changé. Chacune apporte un avantage, aucune ne pénalise.', page: 'saisons' },
    concentration: { t: 'Une espèce occupe plus de la moitié de son milieu : elle rapporte moins et peut attirer un ravageur. Plante autre chose à côté.', page: 'concentration' },
    ravageur: { t: 'Un ravageur s’est installé sur l’espèce la plus présente. Il partira tout seul ; varier tes plantes ou payer en récoltes va plus vite.', page: 'ravageurs' },
    bascule: { t: 'Une espèce prend presque toute la place. Rien ne presse : varie ce milieu avant la fin du délai, et il ne basculera pas.', page: 'basculement' },
    basculement: { t: 'Un milieu trop uniforme produit moitié moins. Ce bouton le restaure contre des récoltes ; rien n’est perdu.', page: 'basculement' },
    absence: { t: 'La parcelle a poussé sans toi, plus lentement. Rien de mauvais n’arrive pendant ton absence.', page: 'absence' },
    renouveau: { t: 'Un Renouveau est possible : repartir de la friche, avec de l’Humus qui rend le cycle suivant plus rapide. Rien n’y oblige, et attendre en donne plus.', page: 'renouveau' },
    humus: { t: 'Tu as de l’Humus. Il ajoute de la sève pour toujours, même dépensé : choisis un savoir dans l’arbre.', page: 'savoirs' },
    terreau: { t: 'Plus de savoir à ta portée ? L’Humus peut aussi épaissir le terreau, au pied de l’arbre, sans limite.', page: 'terreau' },
    classement: { t: 'Tu montes dans l’arbre des naturalistes. Le classement se regarde ici, avec ou sans compte.', page: 'classement' },
    compte: { t: 'Ta partie est gardée sur cet appareil. Un compte, facultatif, permet de la retrouver ailleurs.', page: 'sauvegarde' },
    montagne: { t: 'Aucun engin ne peut créer ce dernier milieu. Installe-toi : c’est une scène à regarder, que tu peux passer.', page: 'montagne' },
    objectifs: { t: 'Tous les milieux sont là. Cette carte suit maintenant tes objectifs, qui rapportent de l’Humus.', page: 'objectifs' },
    hameau: { t: 'La proposition des habitants reste derrière ce bouton. Lis-la quand tu veux : rien ne change sans ton accord.', page: 'hameau' },
    vivres: { t: 'Le hameau se nourrit de ce que tu cultives. Ce panneau propose toujours une prochaine étape, une seule à la fois.', page: 'vivres' },
    situation: { t: 'Le hameau rencontre une difficulté. Plusieurs réponses existent, et chacune montre son effet avant que tu décides.', page: 'situations' },
    bilan: { t: 'Une année du hameau vient de finir. Son bilan est dans le panneau Domaine, rubrique Bilans.', page: 'bilans' },
    jeton: { t: 'Ton hameau est au plus haut niveau. Des années bien tenues peuvent maintenant rapporter des jetons.', page: 'jetons', v2: { t: 'Ton hameau est assez grand : des années bien tenues peuvent maintenant rapporter des jetons.' } },
    foncier: { t: 'Le village peut grandir : dans ce panneau, tes jetons achètent des parcelles autour du domaine et des bâtiments.', page: 'jetons', v3: { page: 'parcelles' } },
    mythiques: { t: 'Ces animaux de légende ne viennent jamais seuls. Suis une piste si l’envie te prend : tant que ses signes ne sont pas réunis, elle ne coûte rien.', page: 'mythiques' },
    mythique: { t: 'Ta piste a abouti. Cette rencontre t’attend aussi longtemps qu’il faut.', page: 'mythiques' },
    idees: { t: 'Un nouvel arbre s’est ouvert à côté de l’arbre des savoirs. Chaque idée a un avantage et une contrepartie.', page: 'idees' }
  },

  // ---------- la page « Guide » ----------
  // Un thème : id, nom, icone (GUIDE_ICONES), pages. Une page :
  //   id, titre ; mots : synonymes pour la recherche ; p : paragraphes ; l : liste ; bloc : schéma ou tableau tiré des règles (GUIDE_BLOCS) ;
  //   va : « Me montrer », [clé de GUIDE_VA, ce que l'on va voir] ;
  //   des : condition d'ouverture (GUIDE_DES). Avant l'ouverture, seul « avant » s'affiche, sans rien dévoiler ; une page sans « avant » n'est pas
  //   dans la liste, qui dit seulement combien de pages viendront. secret : même ce compte n'en parle pas.
  themes: [
    { id: 'bases', nom: 'Les bases', icone: 'pousse', pages: [
      { id: 'but', titre: 'Le but du jeu', mots: 'commencer debut principe gagner fin', bloc: 'boucle',
        p: ['Tu pars d’une friche. Tes plantes produisent de la sève, la sève achète d’autres plantes, et la sève récoltée ouvre des chantiers qui restaurent de nouveaux milieux.', 'Il y a {milieux} milieux à faire revivre. Ensuite, tu peux recommencer un cycle plus vite, et plus loin. Il n’y a ni défaite, ni chronomètre, ni achat en argent réel.'],
        va: [['carte', 'Voir la carte du prochain milieu']] },
      { id: 'ressources', titre: 'Les quatre ressources', mots: 'seve recoltes equilibre emerveillement stabilite services soutien approvisionnement regulation culturel monnaie', bloc: 'ressources',
        p: ['Chaque espèce a un profil sur quatre services. Sa fiche le montre en notes de 0 à 5.', 'L’Équilibre n’est pas une monnaie : c’est une jauge. À 100 %, elle divise par deux le risque de ravageurs. Elle baisse quand une espèce domine.'],
        va: [['seve', 'Voir la barre des ressources']] },
      { id: 'reperes', titre: 'Se repérer à l’écran', mots: 'camera tourner zoomer interface boutons barre liste recentrer cloche notifications ranger',
        l: ['Glisse sur l’image pour tourner, pince ou utilise la molette pour zoomer. « Recentrer » ramène la vue d’ensemble.', 'La barre du bas ouvre l’herbier, l’arbre, la pépinière, les milieux, la liste et le compte.', 'La liste donne toutes les fiches sans passer par l’image.', 'Au doigt, une notification se glisse de côté pour dégager la vue. La cloche la ramène.', 'Au doigt, un panneau se glisse vers le bas pour se fermer.'],
        va: [['liste', 'Ouvrir la liste']] }
    ] },
    { id: 'plantes', nom: 'Les plantes', icone: 'fleur', pages: [
      { id: 'planter', titre: 'Planter', mots: 'acheter pepiniere prix cout meilleur choix place dix',
        p: ['Chaque pied planté augmente ta sève par minute. Son prix monte de {hausse} à chaque achat de la même espèce.', '« Meilleur choix » signale le pied qui rapporte le plus de sève pour son prix. Il ne tient pas compte de la variété.'],
        l: ['Les pieds déjà là au départ produisent {sauvage} de ce que donnent ceux que tu plantes.', 'Une espèce accepte {place} achats au plus.', '« ×10 » achète dix pieds d’un coup.'],
        va: [['pepiniere', 'Ouvrir la pépinière']] },
      { id: 'paliers', titre: 'Les paliers d’espèce', mots: 'palier multiplicateur cinq quinze trente cinquante', bloc: 'paliers',
        p: ['À certains nombres de pieds plantés, toute l’espèce produit d’un coup ×{palierForce}. Les paliers se multiplient entre eux.', 'Le premier palier est proche : l’atteindre sur plusieurs espèces vaut souvent mieux que d’en pousser une seule.'],
        va: [['pepiniere', 'Ouvrir la pépinière']] },
      { id: 'diversite', titre: 'La variété', mots: 'diversite bonus varier especes simpson', bloc: 'variete',
        p: ['Plus tu as d’espèces en nombres proches, plus toute la parcelle produit : jusqu’à ×{varieteMax}.', 'La carte du prochain milieu donne l’état de ta variété : « bonne », « à surveiller », « sous stress » ou « dégradée ».'],
        va: [['variete', 'Voir l’état de la variété']] },
      { id: 'concentration', titre: 'Quand une espèce domine', mots: 'trop presente monoculture part couvert penalite vigilance stress degradation', bloc: 'concentration',
        p: ['Dans son milieu, une espèce qui prend trop de place rapporte moins. La pépinière l’écrit : « Trop présente ».', 'La place se compte en couvert : un arbre ou un arbuste compte pour {arbre} herbacées. Plante d’autres espèces du même milieu pour revenir sous {dom1}.'],
        va: [['variete', 'Voir l’état de la variété']] }
    ] },
    { id: 'milieux', nom: 'Les milieux', icone: 'collines', pages: [
      { id: 'chantiers', titre: 'Les chantiers', mots: 'travaux prairie mare haie bocage foret riviere ripisylve tourbiere marais seuil barre lancer debloquer ouvrir', bloc: 'milieux',
        p: ['Un chantier se lance quand tu as récolté assez de sève depuis le début du cycle. Il ne coûte rien, et la barre ne recule jamais.', 'Les travaux durent de {chantierMin} à {chantierMax} secondes. Ils continuent pendant ton absence.'],
        va: [['chantier', 'Voir le prochain chantier']] },
      { id: 'montagne', titre: 'Le dernier milieu', mots: 'montagne temps long cinematique plaques', des: 'montagne', avant: 'Le dernier milieu ne se construit pas. Quand la barre sera pleine, le jeu te proposera une scène à regarder.',
        p: ['Aucun chantier ne fait naître une montagne : c’est le temps géologique qui s’en charge. La scène dure moins d’une demi-minute et peut se passer.', 'Ensuite, la carte du prochain milieu suit tes objectifs.'],
        va: [['montagne', 'Voir la fiche de la montagne']] },
      { id: 'visiter', titre: 'Visiter un milieu', mots: 'entrer scene biome parcelle retour pres voir',
        p: ['Le bouton « Milieux » mène à chacun. Sa fiche explique ce qu’il apporte dans la nature et permet d’y entrer.', 'Pendant une visite, la pépinière met ses plantes en tête. « ← Parcelle » ramène à la vue d’ensemble.'],
        va: [['milieux', 'Ouvrir le choix du milieu']] }
    ] },
    { id: 'aleas', nom: 'Les imprévus', icone: 'alerte', pages: [
      { id: 'ravageurs', titre: 'Les ravageurs', mots: 'pullulation pucerons chenilles maladie auxiliaires soigner assainir insecte',
        p: ['Une espèce qui dépasse {dom1} du couvert de son milieu, avec au moins {pestMin} pieds, peut attirer un ravageur. Elle produit alors {pestHit} de moins pendant {pestDuree}.'],
        l: ['Attendre : il part tout seul.', 'Varier : il recule dès que l’espèce repasse sous {pestRecul}.', 'Payer {pestSoin} de récoltes : il part tout de suite.', 'Un bon Équilibre réduit le risque. Il n’y a jamais de ravageur pendant ton absence.'],
        va: [['variete', 'Voir l’état de la variété']] },
      { id: 'basculement', titre: 'Le Basculement', mots: 'bascule restaurer restauration alerte milieu degrade uniforme',
        p: ['Si une espèce occupe plus de {tipPart} de son milieu pendant {tipTemps} de jeu, ce milieu bascule : il produit {tipHit} de moins.', 'Tu es prévenu {tipAlertes} fois avant. Sous le seuil, le compteur redescend deux fois plus vite qu’il n’est monté. Il n’avance jamais pendant ton absence.', 'Pour restaurer : {tipPrix} de récoltes, puis {tipDuree} de travaux.'],
        va: [['variete', 'Voir l’état de la variété']] },
      { id: 'modes', titre: 'Choisir sa difficulté', mots: 'mode paisible equilibre exigeant difficulte facile', bloc: 'modes',
        p: ['Le mode se change à tout moment, sans rien perdre. Passer en Paisible restaure aussitôt un milieu basculé.', 'Avec un hameau, le mode compte aussi : les milieux supportent davantage de pollution en Paisible, moins en Exigeant.'],
        va: [['modes', 'Voir les modes de jeu']] }
    ] },
    { id: 'temps', nom: 'Le temps', icone: 'saison', pages: [
      { id: 'saisons', titre: 'Les saisons', mots: 'printemps ete automne hiver annee', bloc: 'saisons',
        p: ['Une saison dure {saison} de jeu. Chacune apporte un avantage, aucune ne pénalise.'],
        va: [['saison', 'Voir la saison en cours']] },
      { id: 'pluie', titre: 'La pluie d’été', mots: 'averse eau savoir',
        p: ['C’est un savoir de l’arbre. Une fois acquis, une averse vient toutes les {pluieTous} de jeu : toute la parcelle produit ×{pluieForce} pendant {pluieDuree}.', 'Malgré son nom, elle vient en toute saison. Rien à faire pour en profiter.'],
        va: [['savoirPluie', 'Voir ce savoir dans l’arbre']] },
      { id: 'absence', titre: 'Pendant ton absence', mots: 'hors ligne fermer quitter nuit dormance revenir',
        p: ['Page fermée, la parcelle continue à {absPart} de son rythme, pendant {absHeures} au plus. Le savoir « Dormance » porte cela à {absPart2} pendant {absHeures2}.'],
        l: ['Les travaux et les restaurations avancent normalement.', 'Ni ravageur, ni Basculement, ni rencontre.', 'Avec un hameau, {absAns} années au plus passent, et aucun milieu ne tombe dans un état plus bas.'],
        va: [['seve', 'Voir ta sève']] }
    ] },
    { id: 'animaux', nom: 'Les animaux', icone: 'patte', pages: [
      { id: 'rencontres', titre: 'Les rencontres', mots: 'observer animal visite bonus butin',
        p: ['Pendant que tu joues, un animal se montre toutes les {rencMin} à {rencMax} environ. Il attend que tu l’observes.', 'Observer donne de la sève tout de suite, et souvent un bonus sur son milieu pendant quelques minutes. Dès la {fidele}e observation d’une espèce, ses bonus durent plus longtemps.'],
        va: [['collection', 'Voir l’herbier']] },
      { id: 'raretes', titre: 'Les raretés', mots: 'commune peu commune rare epique legendaire chance probabilite garantie pitie', bloc: 'raretes',
        p: ['Une rencontre rare ou mieux est garantie au bout de {pitie} rencontres au plus, si un de tes milieux ouverts abrite un tel animal.', '{sansAnimal}'],
        va: [['collection', 'Voir où en est la garantie']] },
      { id: 'sorties', titre: 'Les sorties naturalistes', mots: 'emerveillement depenser sortie',
        p: ['L’Émerveillement paie une sortie : une rencontre immédiate. La première coûte {sortie}, puis chaque sortie coûte {sortieHausse} de plus. Le prix repart de zéro au Renouveau.', 'Le bouton n’apparaît que si tu as de quoi payer.'],
        va: [['sortie', 'Voir ton Émerveillement']] },
      { id: 'collection', titre: 'L’herbier et sa collection', mots: 'especes album decouvrir bonus permanent inconnu',
        p: ['L’herbier range les {plantes} plantes et les {animaux} animaux par milieu. Tant qu’un milieu est fermé, ses espèces restent inconnues.', 'La première observation de chaque animal ajoute de la sève pour toujours, de {collMin} à {collMax} selon sa rareté. Ce bonus traverse les Renouveaux.'],
        va: [['collection', 'Ouvrir l’herbier']] },
      { id: 'fiches', titre: 'Lire une fiche', mots: 'profil service sources ecologie inpn role',
        p: ['Une fiche dit ce que l’espèce rapporte maintenant, tous bonus compris, puis ce qu’elle fait dans la vraie nature. Les sources sont au bas de la page.', 'Pour l’ouvrir : touche l’espèce sur l’image, son nom dans la pépinière, ou la liste.'],
        va: [['fiche', 'Ouvrir une fiche']] },
      { id: 'deplacements', titre: 'Suivre un animal', mots: 'deplacement trajet migration camera suivre voyage',
        p: ['Les animaux voyagent entre les milieux selon la saison. Leur fiche dit où, quand et pourquoi.', 'En 3D, « Suivre » fait accompagner l’animal par la caméra. Un geste sur l’image l’arrête. C’est pour le plaisir : cela ne change rien à ta production.'],
        va: [['animal', 'Ouvrir la fiche d’un animal']] }
    ] },
    { id: 'cycles', nom: 'Les cycles', icone: 'cycle', pages: [
      { id: 'objectifs', titre: 'Les objectifs', mots: 'but quete serie humus',
        p: ['Trois objectifs à la fois. Chacun rapporte {objHumus} Humus, sans attendre un Renouveau.', 'Quand les trois sont tenus, une série plus exigeante arrive, sans fin.'],
        va: [['objectifs', 'Voir les objectifs']] },
      { id: 'renouveau', titre: 'Le Renouveau', mots: 'prestige recommencer reset cycle repartir perdre garder', bloc: 'renouveau',
        p: ['Une fois la haie plantée, tu peux repartir de la friche en gagnant de l’Humus. Chaque cycle va plus vite que le précédent.', 'Plus tu as récolté de sève dans le cycle, plus tu en gagnes, mais de moins en moins vite : dix fois plus de sève donne environ {humusDix} fois plus d’Humus. Le bouton annonce toujours le gain, et demande confirmation.'],
        va: [['renouveau', 'Voir le Renouveau']] },
      { id: 'humus', titre: 'L’Humus', mots: 'monnaie permanent bonus depenser',
        p: ['Chaque Humus gagné ajoute {humusBonus} de sève pour toujours. Le dépenser ne retire pas ce bonus : ne le garde pas pour rien.'],
        l: ['Il vient du Renouveau et des objectifs.', 'Il paie les savoirs et le terreau, et plus tard d’autres choses.'],
        va: [['humus', 'Voir ton Humus']] },
      { id: 'savoirs', titre: 'L’arbre des savoirs', mots: 'competence branche pivot arbre talent', bloc: 'savoirs',
        p: ['Quatre branches, une par service, à monter du bas vers le haut. Quatre pivots relient deux branches : il faut les deux premiers savoirs de chacune.', 'Un savoir acquis l’est pour toujours. Un point doré sur « Arbre » signale que tu peux en acquérir un.'],
        va: [['savoirs', 'Voir l’arbre']] },
      { id: 'terreau', titre: 'Le terreau', mots: 'couche profondeur infini',
        p: ['Au pied de l’arbre, chaque couche de terreau ajoute {terreau} de sève pour toujours, sans limite. La première coûte {terreauPrix} Humus, et le prix monte à chaque couche. Il faut au moins un savoir.'],
        va: [['terreau', 'Voir le terreau']] }
    ] },
    { id: 'hameau', nom: 'Le hameau', icone: 'maison', pages: [
      { id: 'hameau', titre: 'Accueillir un hameau', mots: 'domaine village habitants accueil ferme agriculture', des: 'invite', avant: 'Après un premier Renouveau, des gens demanderont à s’installer. Tu seras prévenu, et rien ne t’obligera à accepter.',
        p: ['C’est un choix, à faire quand tu veux. Le hameau cultive la friche, la prairie et la mare ; toi, tu décides comment.', 'En échange, il garde des milieux ouverts d’un cycle à l’autre, et un pays en bon état donne plus de sève et plus d’Humus. Une année dure {an} de jeu.'],
        v2: { p: ['C’est un choix, à faire quand tu veux. Le hameau cultive d’abord la friche, la prairie et la mare, puis d’autres milieux en grandissant ; toi, tu décides comment.', 'En échange, il garde des milieux ouverts d’un cycle à l’autre, et un pays en bon état donne plus de sève et plus d’Humus. Une année dure {an} de jeu.'] },
        va: [['hameau', 'Ouvrir le panneau']] },
      { id: 'vivres', titre: 'Nourrir le hameau', mots: 'besoins grenier recolte bras produits variete vitalite nourriture', des: 'hameau',
        p: ['Le hameau a deux besoins : assez de Vivres sur l’année, et assez de produits différents. En récolter beaucoup plus ne l’améliore pas.'],
        l: ['Le grenier garde le surplus, jusqu’à {grenier} années de besoins. Au-delà, il est perdu.', 'Chaque culture demande des bras. S’il en manque, une partie de la terre n’est pas travaillée.', 'Un hameau mal nourri a moins de bras, et ses bonus s’effacent peu à peu. Personne ne part.'],
        va: [['domHameau', 'Voir les besoins']] },
      { id: 'terres', titre: 'Les parts cultivées', mots: 'territoire part cran jachere repos friche prairie mare emprise', des: 'hameau',
        p: ['Une part vaut {part} du milieu, et il en reste toujours au moins une sauvage. Plus de parts : plus de récolte, plus de bras, plus de pression sur la terre.', 'Sur la friche, tu peux aussi laisser des parts en jachère : elles ne produisent rien, mais reposent le sol.', 'Chaque réglage montre son effet dans un an avant que tu confirmes.'],
        va: [['domTerres', 'Voir les terres']] },
      { id: 'methodes', titre: 'Les méthodes', mots: 'traditionnelle intensive agroecologique intensif engrais culture elevage', des: 'hameau', bloc: 'methodes',
        p: ['Trois familles, trois façons de nourrir le hameau. Aucune n’est interdite, et chacune a son prix.', 'L’intensive atteint son plein rendement en un an, l’agroécologique en deux.'],
        va: [['domTerres', 'Voir les terres']] },
      { id: 'etat', titre: 'L’état du pays', mots: 'piliers jauges sol faune eau paysage note mauvais mediocre moyen bon', des: 'hameau', bloc: 'etats',
        p: ['Chaque milieu a un état de 0 à 100. La part de sève au-dessus de ×1 demande un hameau nourri. Sous {etatBas}, le milieu produit moins, sauf en mode Paisible ; le jeu te prévient avant.', 'L’état du domaine est le plus bas de ses quatre piliers. Touche une note pour voir d’où elle vient.'],
        va: [['domSuivi', 'Voir l’état du domaine']] },
      { id: 'situations', titre: 'L’eau, les algues, les greniers vides', mots: 'pollution phosphore azote mare trouble situation cueillette vase amont aval', des: 'hameau', bloc: 'eau',
        p: ['Ce que les champs perdent descend avec l’eau. La mare le reçoit, et des algues peuvent s’y installer. La réponse la plus sûre : cultiver une part de moins en amont.', 'Si l’année ne nourrit pas le hameau, la cueillette dépanne : {cueilletteVivres} Vivres contre {cueilletteTemps} de récoltes, une fois par saison. Cette année-là ne compte pas comme réussie.'],
        va: [['domSuivi', 'Voir ce qui demande attention']] },
      { id: 'savoirsagri', titre: 'Savoirs agricoles et aménagements', mots: 'rotation paturage bande enherbee curage humus', des: 'hameau',
        p: ['À partir du niveau {savNiveau}, {savCout} Humus ouvrent une méthode agroécologique, sur la friche ou sur la prairie. Le savoir ne change rien tant que tu ne choisis pas la méthode.'],
        v2: { p: ['À partir du niveau {savNiveau}, un savoir ouvre une méthode agroécologique. Ceux de la friche et de la prairie coûtent {savCout} Humus ; ceux des autres terres, davantage. Un savoir ne change rien tant que tu ne choisis pas la méthode.'] },
        l: ['Bande enherbée ({bandePrix} Vivres) : elle retient environ la moitié de la terre qui quitte le champ.', 'Curage ({curagePrix} Vivres) : à l’automne, il retire un tiers de la vase de la mare.'],
        va: [['domSavoirs', 'Voir les savoirs agricoles']] },
      { id: 'niveaux', titre: 'Faire grandir le hameau', mots: 'niveau foyers croissance village garder ouvert', des: 'hameau', bloc: 'niveaux',
        p: ['Pour grandir, il faut des années de besoins couverts, assez de territoires cultivés et une réserve au grenier. Rien n’oblige à grandir, et l’on peut revenir en arrière.', 'Un milieu n’est gardé que s’il est ouvert au moment du Renouveau.'],
        va: [['domHameau', 'Voir les conditions']] },
      { id: 'bilans', titre: 'Les bilans', mots: 'annee fertilite heritage memoire note ecologique humus', des: 'hameau',
        p: ['Chaque année finit par un bilan. Il sert à faire grandir le hameau et à calculer la Fertilité, qui multiplie l’Humus de tes Renouveaux. Elle ne descend jamais sous ×1.', 'Chaque milieu a aussi un héritage : ce que tes Renouveaux y laissent. Il dépend de cinq choses : tes plantations, leur répartition, le temps passé en équilibre, les animaux observés et les épreuves traversées.', 'Un milieu gardé ouvert mais pas replanté est noté bas.'],
        va: [['domBilans', 'Voir les bilans']] },
      { id: 'jetons', titre: 'Les jetons', mots: 'jeton exigeant classement recompense', des: 'hameau',
        p: ['Un jeton récompense une année entière très bien tenue. Il ne se dépense pas : il s’affiche au classement, sans en changer l’ordre.'],
        l: ['Hameau au niveau {jetNiveau} et mode {jetMode}, toute l’année.', 'Besoins couverts, sans cueillette de secours.', 'Aucun milieu ouvert en mauvais état.', 'Au moins {jetActif} de jeu depuis le jeton précédent.'],
        v3: { p: ['Un jeton récompense une année entière très bien tenue. Il s’affiche au classement, et ce total ne baisse jamais, même quand tu dépenses.', 'Ici, un jeton achète des ouvrages et des parcelles. Dans les autres modes, une année tenue en donne {jetonDoux} à dépenser, hors classement. Chaque nouveau niveau du village en offre aussi.'] },
        va: [['domHameau', 'Voir où en est cette année']] },
      { id: 'sommeil', titre: 'Mettre le domaine en sommeil', mots: 'pause arreter dormir reveiller', des: 'hameau',
        p: ['Si le hameau te pèse, mets-le en sommeil. À la fin de l’année, la sève, l’Humus et les milieux gardés redeviennent ceux d’avant son accueil. Rien n’est perdu.', 'Il se réveille quand tu veux, à la saison suivante. Ses bonus reviennent alors peu à peu.'],
        va: [['domHameau', 'Ouvrir la rubrique Hameau']] }
    ] },
    // Réservé à la version 2 du domaine (DOMAINE.version, js/economy.js) : tant qu'elle est fermée, ces pages n'existent pas pour le joueur.
    { id: 'terres2', nom: 'Les six autres terres', icone: 'collines', pages: [
      { id: 'terre_bocage', version: 2, titre: 'Le bocage', mots: 'haie talus bois plaquettes tetard plessage', des: 'hameau', bloc: 'terre_bocage',
        p: ['Au niveau {nivBois}, le hameau peut tirer du bois des haies. Le travail se fait l’hiver.'],
        l: ['La coupe à blanc donne le plus, mais la haie retient alors moins bien la terre.', 'Haie sur talus ({talusPrix} Vivres) : elle retient davantage de terre, tout de suite.'],
        va: [['terre_bocage', 'Voir le bocage']] },
      { id: 'terre_foret', version: 2, titre: 'La forêt', mots: 'bois coupe rase futaie taillis tassement engins', des: 'hameau', bloc: 'terre_foret',
        p: ['Au niveau {nivBois}, la forêt donne du bois. Une coupe rase récolte beaucoup, et le sol s’use sous les engins.'],
        l: ['Couloirs ({couloirsPrix} Vivres) : les engins usent moins le sol.', 'Îlot de vieux bois ({ilotPrix} Vivres) : la petite faune utile y gagne, la récolte baisse un peu.'],
        va: [['terre_foret', 'Voir la forêt']] },
      { id: 'terre_ripisylve', version: 2, titre: 'La ripisylve', mots: 'riviere rive saule osier peuplier seuil barrage', des: 'hameau', bloc: 'terre_ripisylve',
        p: ['Au niveau {nivBois}, la rive donne du bois et de l’osier. Une bande d’arbres variée garde mieux ce que l’eau apporte qu’une peupleraie.'],
        l: ['Effacer un seuil ({seuilPrix} Vivres) : l’eau va mieux. Pendant un an, une partie de ce que la vase retenait repart vers l’aval.'],
        va: [['terre_ripisylve', 'Voir la ripisylve']] },
      { id: 'terre_tourbiere', version: 2, titre: 'La tourbière', mots: 'tourbe extraction drainage fosse roseau sphaigne phosphore', des: 'hameau', bloc: 'terre_tourbiere',
        p: ['Au niveau {nivHaut}, attention : la tourbe ancienne ne revient jamais. L’extraction en retire {tourbeTrad} par part et par an, la culture drainée {tourbeInt}. Les cultures sur nappe haute n’en retirent pas.'],
        l: ['Fossés bouchés ({fossesPrix} Vivres) : l’eau remonte bien plus vite.', 'Après une remise en eau, du phosphore peut sortir pendant quelques années.', 'Rien ne s’extrait pendant ton absence.'],
        va: [['terre_tourbiere', 'Voir la tourbière']] },
      { id: 'terre_montagne', version: 2, titre: 'L’estive', mots: 'alpage troupeau berger loup chiens reboisement montagne', des: 'hameau', bloc: 'terre_montagne',
        p: ['Au niveau {nivHaut}, un troupeau monte l’été. Sans berger ni chiens, le loup peut prendre {loupPart} du lait.'],
        l: ['Parc de nuit et chiens ({chiensPrix} Vivres) : le troupeau est protégé, contre un peu de travail chaque été.', 'Reboisement ({reboisePrix} Vivres) : moins de terre descend, peu à peu, et une part n’est plus pâturée.', 'Si plus aucun troupeau ne monte, l’herbe se referme.'],
        va: [['terre_montagne', 'Voir la montagne']] },
      { id: 'terre_marais', version: 2, titre: 'Le marais', mots: 'pre sale agneau polder digue maree herbu', des: 'hameau', bloc: 'terre_marais',
        p: ['Au niveau {nivMarais}, des agneaux pâturent l’herbe salée. Le polder nourrit bien plus de monde, derrière une digue qui coupe le marais de la mer.'],
        l: ['La digue reste, même sans culture : une part endiguée ne sert plus qu’au polder.', 'Recul de digue ({reculPrix} Vivres) : il rend une part au marais.'],
        va: [['terre_marais', 'Voir le marais']] },
      { id: 'niveaux2', version: 2, titre: 'Du grand village au bourg', mots: 'niveau grand village petit bourg croissance annee', des: 'hameau',
        p: ['Les trois derniers niveaux demandent plus : davantage de terres travaillées, et un domaine en bon état en moyenne sur deux années. Pour le niveau {nivMax}, cet état doit être de {etatMax} au moins.', 'Une année ne compte que si tu as joué {anActif} depuis la dernière année comptée, sans les absences. Sinon elle passe, et ne fait rien perdre.', 'L’intensif seul ne mène pas jusqu’au bout : il use l’état du pays.'],
        va: [['domHameau', 'Voir les conditions']] }
    ] },
    // Réservé au foncier (FONCIER.ouvert, js/economy.js), noté version 3 : tant qu'il est fermé, ces pages n'existent pas pour le joueur.
    { id: 'foncier', nom: 'Les terres voisines', icone: 'borne', pages: [
      { id: 'parcelles', version: 3, titre: 'Les parcelles et le plan', mots: 'acheter terre plan cadastre carte agrandir jeton seve biome milieu riviere sauvage voisine', des: 'foncier',
        p: ['Autour du domaine, {parcellesMax} parcelles peuvent devenir les tiennes. Tu en choisis le milieu, parmi ceux que son sol et son eau permettent. Le plan dit pourquoi.', 'Une parcelle coûte des jetons et de la sève, de plus en plus. La sève se met de côté peu à peu, et passe les Renouveaux. Une terre s’achète si elle touche une des tiennes, le village compris.'],
        l: ['Laissée sauvage, elle ne demande aucun bras : un peu de sève, et elle retient ce qui descend.', 'Travaillée, elle nourrit le village, si des bras restent libres.', 'Son milieu peut changer une seule fois.', 'Un village de niveau {parcellesNiv} en permet {parcellesPrem} ; les suivants, davantage.'],
        va: [['planTerres', 'Ouvrir le plan'], ['domParcelles', 'Voir la liste des parcelles']] },
      { id: 'ouvrages', version: 3, titre: 'Les ouvrages', mots: 'batiment construire moulin forge ecole pont port bras jeton retirer eglise halle', des: 'foncier',
        p: ['Un ouvrage apporte surtout des bras, parfois une meilleure récolte ou une nature plus riche. En échange, il y a souvent plus de monde à nourrir.', 'Avant l’achat, l’aperçu dit si le village mangera encore à sa faim. Des bras de plus ne servent que s’il reste des terres à travailler.'],
        l: ['Le premier vient au niveau {ouvragesNiv}. Le village a {ouvragesPrem} places, puis davantage en grandissant.', 'Ses effets sur les milieux s’installent en {ouvragesPose} ans.', 'Retiré, il rend {ouvragesRend} de ses jetons, jamais la sève.'],
        va: [['domOuvrages', 'Voir les ouvrages']] },
      { id: 'actions', version: 3, titre: 'Les actions sur les milieux', mots: 'couvert compost faucher haie bois mort brulage saison decision annee', des: 'foncier',
        p: ['Une action est une décision ponctuelle sur un milieu du domaine : semer un couvert, regarnir une haie, poser du bois mort. Chacune a sa saison, un effet et une contrepartie.', 'Tu en lances {actionsMin} par an au plus, puis {actionsMax} dans un grand village, et une seule par milieu. Aucune n’est obligatoire : n’en lancer aucune ne retire rien.'],
        va: [['domActions', 'Voir les actions']] }
    ] },
    { id: 'legendes', nom: 'Les légendes', icone: 'etoile', pages: [
      { id: 'mythiques', titre: 'Les animaux mythiques', mots: 'legende piste recherche boss indice mythe',
        p: ['L’herbier a une seconde page. On y trouve {mythes} silhouettes et {mythes} indices. À toi de les comprendre.', 'Tu suis une piste à la fois. Quand ses signes sont réunis, une recherche se fait chaque minute, contre {pisteTemps} de ta production d’Émerveillement. La chance est de {pisteChance} : il faut souvent des heures, et rien n’est garanti.', 'Sinon, la piste attend sans rien coûter. Personne n’est obligé de chercher. Si une rencontre a des conséquences durables, sa carte le dit avant.'],
        va: [['mythiques', 'Ouvrir la page des mythiques']] },
      { id: 'idees', titre: 'Les arbres d’idées', mots: 'idee philosophie auteur appliquer arbre', des: 'idees', secret: true,
        p: ['Certaines rencontres ouvrent un arbre d’idées. Une idée s’étudie une fois, contre de l’Humus, puis s’applique ou se met de côté sans frais.', 'Tu peux en appliquer {ideesMax} à la fois par arbre, et chacune reste au moins {ideesGarde}. Toutes ont un avantage et une contrepartie.'],
        va: [['idees', 'Ouvrir cet arbre']] },
      { id: 'acceleration', titre: 'La grande accélération', mots: 'kraken elan sortir engrenage pertes', des: 'acceleration', secret: true,
        p: ['Les terres du hameau passent en intensif, et ce qu’elles perdent dans l’eau est multiplié par {accMin}, puis jusqu’à {accMax}. Ce n’est pas une impasse.', 'L’Élan permet d’en sortir. Il en vient {accElan} par saison, tout seul, même en ton absence. La voie la plus courte en demande {accChemin}. Commencer par « Mesurer » empêche les pertes d’augmenter.', 'Sans hameau, ou pendant son sommeil, rien n’est imposé.'],
        va: [['acceleration', 'Ouvrir cet arbre']] }
    ] },
    { id: 'compte', nom: 'Compte et réglages', icone: 'reglage', pages: [
      { id: 'classement', titre: 'Le classement', mots: 'palier rang joueurs score arbre naturalistes place', bloc: 'rangs',
        p: ['Il compte toute la sève récoltée, tous cycles compris : un Renouveau ne te fait jamais redescendre. Ta hauteur se voit sans compte ; pour être classé, il en faut un.', 'Si ton score affiché est en retard sur ta partie, il la rejoint tout seul, petit à petit.'],
        va: [['classement', 'Voir ta hauteur']] },
      { id: 'sauvegarde', titre: 'Compte et sauvegarde', mots: 'enregistrer sauver connexion email code appareil synchroniser effacer pseudo',
        p: ['Ta partie s’enregistre toute seule sur cet appareil, toutes les dix secondes. Effacer les données du navigateur l’efface aussi.', 'Un compte est facultatif et gratuit : une adresse e-mail, un code ou un lien reçu, pas de mot de passe. Il permet de reprendre ta partie sur un autre appareil. Si deux parties diffèrent, tu choisis laquelle garder.'],
        va: [['compte', 'Ouvrir le compte']] },
      { id: 'reglages', titre: 'Les réglages', mots: 'parametres option conseils notifications gestion complete ecran',
        l: ['Le mode de jeu se change dans le panneau Compte.', 'Les conseils pendant le jeu se coupent en haut de ce guide.', 'Sur un petit écran, le panneau du hameau montre l’essentiel. « Gestion complète », en bas du panneau, montre tout.', 'La finesse de l’image s’adapte toute seule à ton appareil.'],
        va: [['modes', 'Voir le panneau Compte']] },
      { id: 'accessibilite', titre: 'Confort et accessibilité', mots: 'clavier lecteur ecran animation mouvement reduit zoom contraste echap',
        l: ['Tout se joue au clavier. Échap ferme le panneau ouvert et passe les scènes.', 'La liste donne accès à toutes les fiches sans l’image.', 'Si ton appareil demande moins d’animations, le jeu l’applique partout.', 'Les textes suivent le zoom de ton navigateur.', 'Sans 3D, le jeu reste entièrement jouable.'],
        va: [['liste', 'Ouvrir la liste']] },
      { id: 'nombres', titre: 'Lire les grands nombres', mots: 'k million milliard billion billiard trillion unite', bloc: 'nombres',
        p: ['Le jeu suit l’échelle française. Un billion vaut donc mille milliards.'], va: [['seve', 'Voir ta sève']] }
    ] }
  ]
};
