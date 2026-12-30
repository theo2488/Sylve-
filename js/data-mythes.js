// Données des animaux mythiques et des arbres d'idées : textes, sources, dessins. Aucun nombre du jeu ici : ils sont dans MYTHES et IDEES (js/economy.js).
// Le mythe et la science ne se mêlent jamais : « mythe » dit ce qu'on raconte, « sait » ce que l'on sait. Aucun de ces animaux ne compte parmi les 23 espèces.
// Une source : { src, lien, relu }. relu : 'oui' si la page, son résumé ou l’extrait qui porte l’affirmation a été consulté les 30 et 31 décembre 2026 ;
// 'non' si le lien a seulement été trouvé par une recherche, ou si la page ne montrait pas le passage : la fiche le signale alors au joueur.
// Tous les textes sont écrits pour Sylve. Les idées sont résumées, jamais citées mot pour mot (sauf la formule de Marx sur les besoins).
window.SYLVE.mythes = {
  gevaudan: {
    nom: 'La Bête du Gévaudan', origine: 'Gévaudan, dans l’actuelle Lozère et la Haute-Loire, de 1764 à 1767', col: '#c98a6a',
    indice: 'Quand la neige tient sous les grands arbres, chênes et hêtres mêlés, et que tu as déjà croisé le cerf.',
    recit: ['La neige étouffe tout. Entre les troncs, plus un oiseau ne chante.', 'Deux yeux s’allument, trop hauts pour un loup. Elle avance sans se presser : ici, personne ne lui a jamais donné d’ordre.', 'Elle te regarde, longtemps. Puis la forêt entière respire de nouveau, plus fort qu’avant.'],
    mythe: 'En trois ans, une « bête féroce » tue surtout des enfants et des femmes qui gardent les troupeaux. La peur, les gravures et les gazettes en font un monstre : loup énorme, hyène échappée, sorcier déguisé. L’énigme alimente récits et légendes depuis deux siècles et demi.',
    mytheSrc: [{ src: 'Département de la Lozère, « La Bête du Gévaudan »', lien: 'https://energie.lozere.fr/sites/default/files/upload/documents/cl_bete_gevaudan.pdf', relu: 'oui' }],
    sait: [
      { t: 'Les attaques, elles, sont réelles. Une étude de 1987 en compte 210, dont 113 mortelles ; d’autres sources donnent de 60 à 100 morts. La première victime connue, Jeanne Boulet, 14 ans, meurt le 30 juin 1764.', src: 'Wikipédia, « Beast of Gévaudan » (en anglais)', lien: 'https://en.wikipedia.org/wiki/Beast_of_G%C3%A9vaudan', relu: 'oui' },
      { t: 'Un grand loup est abattu en septembre 1765, sans que les attaques cessent. Un second animal est tué par Jean Chastel le 19 juin 1767. L’avis le plus partagé aujourd’hui est qu’il s’agissait d’un ou de plusieurs loups, ou d’un canidé proche ; rien ne le prouve tout à fait.', src: 'Wikipédia, « Beast of Gévaudan » (en anglais)', lien: 'https://en.wikipedia.org/wiki/Beast_of_G%C3%A9vaudan', relu: 'oui' }
    ],
    arbre: 'gevaudan',
    dessin: '<path d="M10 73c5-7 13-11 21-13l7-15 7 11c3-6 6-10 9-12l2 11c16-9 36-10 53-5 11 2 20 7 26 15 6 1 14-4 21-15 1 17-6 28-19 30l6 26-10 1-9-22c-15 6-33 6-47 2l-7 21-10-1 4-24c-9-1-15-3-20-3-3 4-10 6-17 5l8-6-20 1z"/><path d="M50 56l2-15 7 8 4-12 7 9 6-11 6 10 8-9 3 11 8-6 1 12z"/><circle class="oeil" cx="33" cy="66" r="2.4"/>'
  },
  dodo: {
    nom: 'Le Dodo', origine: 'Île Maurice, océan Indien ; éteint au XVIIe siècle', col: '#a9bccb',
    indice: 'En été, il revient là où tout a commencé, si chaque plante de la friche a été soignée et si rien, nulle part, n’est en train de se perdre.',
    recit: ['Un pas lourd dans les herbes de la friche. Puis un autre.', 'Il n’a pas peur. Il n’a jamais appris à avoir peur de nous, et c’est bien ce qui l’a perdu.', 'Il ramasse une graine, lève la tête, et s’efface. Là où il s’est tenu, tout repousse.'],
    mythe: 'Ici, le mythe n’est pas l’animal mais son retour. Le dodo est devenu le symbole de l’extinction, et l’image d’un oiseau gros et sot, tirée de vieux dessins. Dans Sylve, sa visite est une fiction : aucun dodo n’est revenu.',
    mytheSrc: [{ src: 'Natural History Museum, Londres (en anglais)', lien: 'https://www.nhm.ac.uk/discover/the-dodo-bird-the-real-facts-about-this-icon-of-extinction.html', relu: 'oui' }],
    sait: [
      { t: 'Le dodo, Raphus cucullatus, est une espèce réelle. Il vivait seulement sur l’île Maurice, mesurait environ 70 cm et pesait autour de 12 kg. Son plus proche parent vivant est un pigeon, le nicobar à camail.', src: 'Natural History Museum, Londres (en anglais)', lien: 'https://www.nhm.ac.uk/discover/the-dodo-bird-the-real-facts-about-this-icon-of-extinction.html', relu: 'oui' },
      { t: 'Les marins néerlandais débarquent en 1598. La dernière observation jugée fiable date de 1662. La chasse a compté, mais aussi les chiens, chats, porcs et rats amenés par les navires, qui s’en prenaient aux oiseaux et sans doute à leurs œufs.', src: 'Natural History Museum, Londres (en anglais)', lien: 'https://www.nhm.ac.uk/discover/the-dodo-bird-the-real-facts-about-this-icon-of-extinction.html', relu: 'oui' },
      { t: 'Des milliers d’os viennent d’un marais, la Mare aux Songes. Ils montrent un oiseau plus mince et plus agile que sur les tableaux anciens.', src: 'Natural History Museum, Londres (en anglais)', lien: 'https://www.nhm.ac.uk/discover/the-dodo-bird-the-real-facts-about-this-icon-of-extinction.html', relu: 'oui' }
    ],
    dessin: '<path d="M22 46c-6 1-11 5-12 12 6-3 9-1 14 0 5 2 11 1 15-2 3 9 3 15 1 22-5 16 8 29 29 30l-2 8-7 3h16l3-11h8l1 8-6 3h16l2-13c19-5 30-19 28-36 6 1 12-2 14-8-5 1-8-1-9-4 5 0 8-4 9-9-9 4-17 5-25 9-16-9-37-8-51 2-2-17-12-29-27-28-10 1-16 5-17 14z"/><circle class="oeil" cx="36" cy="43" r="2.6"/><path class="trait" d="M78 72c10-8 26-7 33 3-9 11-24 12-33-3z"/>'
  },
  taureau: {
    nom: 'Le Taureau blanc', origine: 'Grèce antique : Zeus et Europe', col: '#f1ead9',
    indice: 'Au printemps, une jeune fille cueillait des fleurs dans un pré, à deux pas de la mer. Il faut le pré, les trois fleurs en nombre, et la mer.',
    recit: ['Il est là, au milieu des fleurs, plus blanc que la lumière.', 'Il se couche pour qu’on le touche. Son souffle sent le safran, et le tonnerre gronde très loin, sans un nuage.', 'Alors il se lève, marche vers la mer et entre dans l’eau. Derrière lui, chaque trace de sabot fleurit.'],
    mythe: 'Zeus se change en taureau pour approcher Europe, fille d’un roi phénicien, qui joue avec ses compagnes au bord de la mer. Il se montre doux, elle monte sur son dos, et il l’emporte à la nage. Le récit parle d’un enlèvement : les Anciens le disaient déjà.',
    mytheSrc: [{ src: 'Ovide, Les Métamorphoses, livre II (Ier siècle), traduction Nisard, Wikisource', lien: 'https://fr.wikisource.org/wiki/Les_M%C3%A9tamorphoses/Livre_II', relu: 'oui' }, { src: 'Moschos, Europe (IIe siècle av. J.-C.), traduction de Martine Hiebel', lien: 'https://pot-pourri.fltr.ucl.ac.be/files/aclassftp/textes/MOSCHOS/Moschos_Eur.pdf', relu: 'oui' }],
    sait: [
      { t: 'La couleur change selon les auteurs : le taureau est blanc chez Ovide, mais jaune safran, avec une tache blanche au front, chez Moschos, un siècle et demi plus tôt. Un mythe n’a pas de version unique.', src: 'Moschos, Europe, traduction de Martine Hiebel', lien: 'https://pot-pourri.fltr.ucl.ac.be/files/aclassftp/textes/MOSCHOS/Moschos_Eur.pdf', relu: 'oui' },
      { t: 'Chez Moschos, les jeunes filles cueillent narcisses, jacinthes, violettes, serpolet et crocus dans les prés du rivage : le poème décrit une prairie riche en espèces.', src: 'Moschos, Europe, traduction de Martine Hiebel', lien: 'https://pot-pourri.fltr.ucl.ac.be/files/aclassftp/textes/MOSCHOS/Moschos_Eur.pdf', relu: 'oui' }
    ],
    dessin: '<path d="M25 41c-9-3-14-10-13-20 5 8 11 11 19 11 4-3 10-3 14 0 8 0 14-3 19-11 1 10-4 17-13 20l1 3c10-7 22-7 34-4 13 3 25 2 36 4 14 3 20 14 19 28l5 24-5-1-6-17c-1 9-4 17-3 27h-10l-3-24c-13 5-28 5-41 1l-4 23H64l-2-26c-8-4-13-9-16-15l-5 5c-4 3-10 2-12-2l-3-13-8-6z"/><circle class="oeil" cx="33" cy="47" r="2.2"/>'
  },
  kraken: {
    nom: 'Le Kraken', origine: 'Mers de Norvège, récits du XIIe au XVIIIe siècle', col: '#d2788c',
    prevenir: 'Le trouver a des conséquences durables pour ton hameau.',
    indice: 'Il remonte après l’averse d’été, quand le marais a retrouvé la mer. Encore faut-il savoir faire venir la pluie.',
    recit: ['La pluie vient de cesser. L’étang est lisse, bien trop lisse.', 'Ce que tu prenais pour une île bouge. Un bras sort de l’eau, puis dix, et le marais se penche vers eux.', 'L’eau se referme en tournant. La marée qui suit porte assez de vie pour tout un pays.'],
    mythe: 'Des marins du Nord parlent d’une bête si grande qu’on la prend pour une île, et dont le remous, quand elle plonge, engloutit les navires. L’évêque de Bergen, Erik Pontoppidan, la décrit très sérieusement dans son histoire naturelle de la Norvège, en 1752-1753.',
    mytheSrc: [{ src: 'Biodiversity Heritage Library, « Release the Kraken! » (en anglais)', lien: 'https://blog.biodiversitylibrary.org/2014/10/release-kraken', relu: 'oui' }],
    sait: [
      { t: 'Le calmar géant existe. Le naturaliste danois Japetus Steenstrup lui donne son nom scientifique, Architeuthis, en 1857. Il a sans doute nourri la légende, mais aucun récit de navire coulé n’est vérifié.', src: 'Biodiversity Heritage Library (en anglais)', lien: 'https://blog.biodiversitylibrary.org/2014/10/release-kraken', relu: 'oui' },
      { t: 'La longueur souvent citée, 18 m, comprend ses deux très longs tentacules ; la plupart des individus sont bien plus petits. Il vit en profondeur : une équipe japonaise a saisi les images d’un animal vivant vers 900 m, publiées en 2005. Il ne vient pas dans un marais littoral.', src: 'The Conversation, 2015 (en anglais)', lien: 'https://theconversation.com/the-real-life-origins-of-the-legendary-kraken-52058', relu: 'oui' }
    ],
    dessin: '<path d="M80 6c15 8 23 22 23 37 0 8-3 14-6 19 11 0 18 6 26 5 9-1 12-10 6-15 13 2 16 18 5 25-8 5-17 3-25 1 8 8 10 17 21 19 6 1 11-3 11-9 7 11-3 22-16 20-14-2-20-13-28-20 1 10 5 17 0 26-3 5-9 5-12 1 6-1 6-8 3-15l-8-15-8 15c-3 7-3 14 3 15-3 4-9 4-12-1-5-9-1-16 0-26-8 7-14 18-28 20-13 2-23-9-16-20 0 6 5 10 11 9 11-2 13-11 21-19-8 2-17 4-25-1-11-7-8-23 5-25-6 5-3 14 6 15 8 1 15-5 26-5-3-5-6-11-6-19C57 28 65 14 80 6z"/><circle class="oeil" cx="71" cy="53" r="3.4"/><circle class="oeil" cx="89" cy="53" r="3.4"/>'
  },
  oiseaufeu: {
    nom: 'L’Oiseau de feu', origine: 'Contes russes, recueillis au XIXe siècle par Afanassiev', col: '#ffb24a',
    indice: 'Il vole les pommes d’or à la saison des fruits. Une haie complète, chargée de baies, pourrait le tromper.',
    recit: ['Les haies sont noires de fruits. Quelqu’un, là-dedans, a allumé une lampe.', 'Ce n’est pas une lampe. Il ouvre les ailes, et la nuit recule jusqu’au bout du champ.', 'Il ne laisse qu’une plume. Elle suffit à éclairer toutes les maisons : personne n’osera la garder pour soi.'],
    mythe: 'Chaque nuit, un oiseau de lumière vient voler les pommes d’or du tsar. Le plus jeune fils veille, l’attrape par la queue et n’en garde qu’une plume, si brillante qu’elle éclaire une pièce sombre comme le soleil. Il part à sa recherche, aidé par un loup gris.',
    mytheSrc: [{ src: 'Afanassiev, traduit par L. A. Magnus, Russian Folk-Tales, 1915 (en anglais)', lien: 'https://standardebooks.org/ebooks/a-n-afanasyev/russian-folktales/leonard-a-magnus/text/the-tale-of-ivan-tsarevich-the-bird-of-light-and-the-grey-wolf', relu: 'oui' }],
    sait: [
      { t: 'C’est un conte, pas une observation : aucune espèce réelle ne lui correspond. Le texte vient du recueil d’Alexandre Afanassiev, qui a rassemblé au XIXe siècle des contes transmis de bouche à oreille.', src: 'Russian Folk-Tales, introduction du traducteur, Projet Gutenberg (en anglais)', lien: 'https://gutenberg.org/cache/epub/62509/pg62509-images.html', relu: 'oui' }
    ],
    arbre: 'oiseaufeu',
    dessin: '<path d="M33 40l-15 1 13-8c2-7 9-11 16-9 7 1 11 7 11 14 8 6 16 8 24 7 0-16 9-29 25-38-3 10-3 17-1 24 6-7 13-11 22-13-6 8-8 15-8 22 7-4 14-5 21-4-13 7-20 19-34 25 12 8 26 12 44 9-9 7-19 10-30 8 6 7 13 11 22 13-13 4-27 1-38-8 1 9 5 17 12 24-14-2-25-11-30-26-18 2-35-6-42-22-3-7-6-13-12-19z"/><circle class="oeil" cx="44" cy="34" r="2.2"/><path d="M40 24l-3-13 7 10 3-13 3 14z"/><circle class="oeil" cx="134" cy="73" r="2.4"/><circle class="oeil" cx="127" cy="92" r="2.4"/><circle class="oeil" cx="108" cy="103" r="2.4"/><path d="M71 80l-3 21-6 3h12l4-22z"/>'
  },
  vouivre: {
    nom: 'La Vouivre', origine: 'Franche-Comté, Bourgogne, Jura, Savoie', col: '#8fc79a',
    indice: 'L’été, elle se baigne dans une rivière intacte et pose sa pierre sur la berge. Le martin-pêcheur et la demoiselle connaissent l’endroit.',
    recit: ['La rivière brille à un endroit où le soleil n’arrive pas.', 'Sur la berge, une pierre rouge. Dans l’eau, un long corps d’écailles qui la surveille.', 'Tu ne la prends pas. Elle le voit. Elle remet sa pierre au front et s’envole en suivant le fil de l’eau, qui se remplit derrière elle.'],
    mythe: 'Serpent ailé des rivières et des sources, la vouivre porte au front une pierre précieuse, l’escarboucle, qui la guide. Pour se baigner, elle la pose sur la rive. Qui la vole devient riche, s’il échappe à sa colère. Elle garde aussi des trésors.',
    mytheSrc: [{ src: 'A Book of Creatures, « Vouivre », avec sa bibliographie (en anglais)', lien: 'https://abookofcreatures.com/2015/12/11/vouivre/', relu: 'oui' }],
    sait: [
      { t: 'Le mot vient du latin vipera, comme « vipère » : le nom garde la trace d’un serpent réel, pas ses ailes ni sa pierre.', src: 'A Book of Creatures, « Vouivre » (en anglais)', lien: 'https://abookofcreatures.com/2015/12/11/vouivre/', relu: 'oui' },
      { t: 'La légende a été notée par écrit : Désiré Monnier l’évoque dans le Jura dès 1819, puis Paul Sébillot la recense en 1905. Aucun animal ne lui correspond.', src: 'Bibliographie de A Book of Creatures (en anglais)', lien: 'https://abookofcreatures.com/2015/12/11/vouivre/', relu: 'oui' }
    ],
    dessin: '<path d="M22 32c5-9 17-12 25-6 7 5 8 14 4 22-5 11-2 20 8 24 12 4 22-4 34-8 17-6 34 0 38 15 4 16-9 29-26 28-12-1-20-9-19-18 4 7 11 10 18 9 9-1 15-8 13-15-3-8-13-10-24-6-13 5-25 14-41 9-18-5-25-22-17-38 2-4 2-7-1-8-3 0-5 3-7 5l-15 1z"/><path d="M57 64C54 40 66 19 92 9c-3 9-2 15 1 21 6-5 13-8 22-8-7 6-10 12-11 19 6-2 13-2 19 1-15 3-24 11-33 17-11 4-22 9-33 5z"/><circle class="oeil gemme" cx="36" cy="22" r="4"/><circle class="oeil" cx="33" cy="33" r="2"/>'
  },
  gaia: {
    nom: 'Gaïa', origine: 'Grèce antique : la Terre mère', col: '#a8d47c',
    indice: 'Elle vient en dernier. Les six autres l’auront vue passer avant toi, et le pays entier devra être ouvert, varié et en paix.',
    recit: ['Rien ne vient. C’est la montagne elle-même qui se redresse, et tu comprends qu’elle était assise.', 'Des forêts lui font des cheveux, des rivières des veines. Elle regarde ce que tu as fait de ses terres.', 'Elle ne dit rien. Elle pose la main sur la parcelle, comme on le ferait sur le front d’un enfant, puis redevient paysage.'],
    mythe: 'Dans la Théogonie d’Hésiode, Gaïa, la Terre, naît juste après le Chaos. Elle donne le jour, seule, au ciel, aux montagnes et à la mer, puis aux Titans. Elle porte tous les vivants, et sait se venger de qui la maltraite.',
    mytheSrc: [{ src: 'Robert Davreu, « Gaïa », Encyclopædia Universalis', lien: 'https://www.universalis.fr/encyclopedie/gaia/', relu: 'oui' }],
    sait: [
      { t: 'Dans les années 1970, le chimiste James Lovelock et la biologiste Lynn Margulis ont repris ce nom pour une hypothèse : les êtres vivants, ensemble, contribuent à garder la Terre habitable. Elle a nourri l’étude du « système Terre » ; l’idée que la planète serait elle-même un organisme, ou agirait dans un but, a été vivement contestée par des biologistes.', src: 'S. Dutreuil, « Gaïa : hypothèse, programme de recherche ou philosophie de la nature ? », ENS', lien: 'https://philosophie.ens.fr/IMG/pdf/Dutreuil_-_JHPS_resume_-_Gaia.pdf', relu: 'oui' }
    ],
    dessin: '<path d="M4 112c14-8 22-22 32-34 5-7 10-11 15-13-1-9 2-16 8-20-5-15 5-31 21-31s26 16 21 31c6 4 9 11 8 20 5 2 10 6 15 13 10 12 18 26 32 34z"/><path d="M59 34c-7-10-4-21 5-25 2 4 5 6 8 6 0-6 3-11 8-13 5 2 8 7 8 13 3 0 6-2 8-6 9 4 12 15 5 25-10-12-32-12-42 0z"/><path class="trait" d="M80 58c-4 10 5 15 1 26-3 8-12 13-9 27M97 66c8 8 7 18 16 25 6 5 8 12 9 20M63 66c-8 8-7 18-16 25-6 5-8 12-9 20"/><circle class="oeil" cx="73" cy="40" r="2"/><circle class="oeil" cx="87" cy="40" r="2"/>'
  }
};
// Les deux arbres. Ton d'histoire des idées : chaque idée est attribuée, datée et liée à un texte ; « debats » dit ce qu'on leur oppose.
window.SYLVE.idees = {
  gevaudan: {
    nom: 'Sans maître', onglet: 'Sans maître', pour: 'la parcelle',
    intro: 'La Bête n’obéissait à personne. Cet arbre s’inspire des principes de l’anarchisme : des penseurs du XIXe siècle qui se demandaient comment s’organiser sans domination. Le jeu les traduit en règles, sans dire s’ils ont raison.',
    debats: [
      { t: 'Quatre objections reviennent souvent. L’anarchie mènerait au désordre et à la violence. Un État finirait toujours par se reformer, comme l’ont soutenu Hobbes puis Nozick. L’idéal serait irréalisable. Refuser toute autorité serait contradictoire.', src: 'Andrew Fiala, « Anarchism », Stanford Encyclopedia of Philosophy, 2017, révisé en 2025 (en anglais)', lien: 'https://plato.stanford.edu/entries/anarchism/', relu: 'oui' },
      { t: 'Les réponses : l’anarchisme ne refuse pas toute organisation, mais celle qui contraint ; l’entraide et le consentement en font partie ; de petites communautés servent d’essais ; un idéal aide à juger ce qui existe.', src: 'Andrew Fiala, même article, section 4', lien: 'https://plato.stanford.edu/entries/anarchism/', relu: 'oui' },
      { t: 'La violence divise les anarchistes eux-mêmes. Certains l’ont jugée inévitable ou l’ont pratiquée ; beaucoup d’autres, pacifistes, la rejettent comme une domination de plus.', src: 'Andrew Fiala, même article, sections 3.1 et 4.1', lien: 'https://plato.stanford.edu/entries/anarchism/', relu: 'oui' }
    ]
  },
  oiseaufeu: {
    nom: 'La plume partagée', onglet: 'Partage', pour: 'le hameau',
    intro: 'Une plume suffit à éclairer toutes les maisons, si personne ne la garde pour soi. Cet arbre s’inspire des principes de Karl Marx (1818-1883) sur le travail et la propriété. Le jeu les traduit en règles pour le hameau, sans dire s’ils sont justes.',
    debats: [
      { t: 'Marx a très peu décrit la société communiste, et l’a fait exprès : il ne voulait pas écrire de recettes pour l’avenir. Il voyait dans la Commune de Paris un modèle politique, et dans la « dictature du prolétariat » une étape provisoire.', src: 'David Leopold, « Karl Marx », Stanford Encyclopedia of Philosophy, 2003, révisé en 2025 (en anglais)', lien: 'https://plato.stanford.edu/entries/marx/', relu: 'oui' },
      { t: 'Au XXe siècle, des États à parti unique se sont réclamés de lui. En URSS, sous Staline, la répression, les camps et la famine en Ukraine ont fait des millions de morts.', src: 'OER Project, « Communism in the Soviet Union » (en anglais)', lien: 'https://www.oerproject.com/OER-Materials/OER-Media/HTML-Articles/Origins/Unit8/Communism-in-the-Soviet-Union', relu: 'oui' },
      { t: 'En Chine, Mao est lui aussi tenu pour responsable de millions de morts.', src: 'SAGE, étude de cas sur le marxisme (en anglais)', lien: 'https://study.sagepub.com/worldpolitics2e/student-resources/chapter-10/case-study', relu: 'oui' },
      { t: 'Marx en est-il responsable ? En 2018, pour ses 200 ans, l’Allemagne en débattait encore : des victimes de ces régimes disaient qu’il en avait posé les bases, d’autres qu’il ne pouvait être coupable de ce qu’on avait fait après sa mort.', src: 'AFP, dans The Times of Israel', lien: 'https://fr.timesofisrael.com/a-ses-200-ans-marx-fait-toujours-debat-en-allemagne/', relu: 'oui' },
      { t: 'Ses théories sont discutées en elles-mêmes. La valeur fondée sur le seul travail est abandonnée par la plupart des économistes ; Nozick en conclut que sa théorie de l’exploitation tombe avec elle. Jon Elster reproche à sa vision de l’histoire de ne pas dire par quel mécanisme elle opère. D’autres défendent toujours son analyse de l’aliénation et du capitalisme.', src: 'David Leopold, même article', lien: 'https://plato.stanford.edu/entries/marx/', relu: 'oui' }
    ]
  },
  textes: {
    entraide: { nom: 'Entraide', auteur: 'Pierre Kropotkine', oeuvre: 'L’Entraide, un facteur de l’évolution, 1902', idee: 'Chez les animaux comme chez les humains, s’aider est aussi une façon de survivre, à côté de la lutte. Ici, les milieux les plus avancés aident les plus modestes.', src: 'Mutual Aid, Projet Gutenberg (en anglais)', lien: 'https://www.gutenberg.org/ebooks/4341', relu: 'oui' },
    autogestion: { nom: 'Autogestion', auteur: 'Pierre-Joseph Proudhon', oeuvre: 'De la capacité politique des classes ouvrières, 1865', idee: 'Ceux qui travaillent peuvent décider eux-mêmes, sans patron ni tuteur. Le mot « autogestion » est plus récent que l’idée. Ici, on produit ses plants soi-même, mais décider ensemble prend du temps.', src: 'Wikisource', lien: 'https://fr.wikisource.org/wiki/De_la_Capacit%C3%A9_politique_des_classes_ouvri%C3%A8res', relu: 'oui' },
    entente: { nom: 'Libre association', auteur: 'Pierre Kropotkine', oeuvre: 'La Conquête du pain, 1892, « La libre entente »', idee: 'Des groupes peuvent s’accorder librement, sans qu’une autorité les y oblige. Ici, les animaux viennent plus souvent d’eux-mêmes, et se laissent moins convoquer.', src: 'Wikisource', lien: 'https://fr.wikisource.org/wiki/Livre:Kropotkine_-_La_Conqu%C3%AAte_du_pain.djvu', relu: 'oui' },
    usage: { nom: 'L’usage avant la propriété', auteur: 'Pierre-Joseph Proudhon', oeuvre: 'Qu’est-ce que la propriété ?, 1840', idee: 'Proudhon distingue la possession, celle du fermier ou du locataire qui se sert d’une chose, et la propriété, celle du maître qui la loue ou la prête. Ici, on récolte plus et on accumule moins.', src: 'What is Property?, chapitre II, marxists.org (en anglais)', lien: 'https://www.marxists.org/reference/subject/economics/proudhon/property/ch02.htm', relu: 'oui' },
    federation: { nom: 'Fédération', auteur: 'Pierre-Joseph Proudhon', oeuvre: 'Du principe fédératif, 1863', idee: 'Des communes liées par contrat, chacune gardant plus qu’elle ne cède, au lieu d’un centre qui commande. Ici, chaque milieu gagne à avoir des voisins ouverts, et une part des récoltes reste sur place.', src: 'Wikisource', lien: 'https://fr.wikisource.org/wiki/Proudhon_-_Du_Principe_f%C3%A9d%C3%A9ratif/Texte_entier', relu: 'oui' },
    directe: { nom: 'Action directe', auteur: 'Voltairine de Cleyre', oeuvre: 'Direct Action, 1912', idee: 'Agir soi-même, à plusieurs, au lieu de s’en remettre à la politique. Pour elle, une coopérative est déjà de l’action directe ; une action directe peut être paisible ou violente. Ici, une pullulation se règle plus vite sur place, mais l’aide extérieure coûte plus cher.', src: 'Archives Voltairine de Cleyre, marxists.org (en anglais)', lien: 'https://www.marxists.org/subject/anarchism/voltairine-de-cleyre/unknown/direct-action.html', relu: 'oui' },
    reclus: { nom: 'Une nature consciente d’elle-même', auteur: 'Élisée Reclus', oeuvre: 'L’Homme et la Terre, 1905-1908', idee: 'Pour ce géographe anarchiste, l’être humain est une part de la nature, celle qui prend conscience d’elle-même. Ici, on regarde davantage et on prélève moins.', src: 'Reporterre, entretien avec le géographe R. Bondon', lien: 'https://reporterre.net/Elisee-Reclus-ne-faisait-pas-de-hierarchisation-entre-les-luttes', relu: 'oui' },
    sansmaitre: { nom: 'Refus de la domination', auteur: 'Michel Bakounine', oeuvre: 'Dieu et l’État, écrit en 1871, publié en 1882', idee: 'Pour Bakounine, le pouvoir et le privilège abîment aussi ceux qui les exercent. Ici, un milieu où aucune espèce ne domine produit bien plus ; un milieu dominé produit moins.', src: 'Encyclopædia Universalis, « Bakounine »', lien: 'https://www.universalis.fr/encyclopedie/michel-bakounine/2-le-theoricien-du-socialisme-libertaire/', relu: 'oui' },
    commun: { nom: 'Moyens de production en commun', auteur: 'Karl Marx et Friedrich Engels', oeuvre: 'Manifeste du parti communiste, 1848, chapitre II', idee: 'Ce qui doit devenir commun, écrivent-ils, est la propriété du capital, qui permet de vivre du travail des autres, et non les affaires personnelles gagnées par son travail. Ici, les outils partagés libèrent des bras, et leur entretien se paie en commun.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1847/00/kmfe18470000b.htm', relu: 'oui' },
    cooperation: { nom: 'Coopération', auteur: 'Karl Marx', oeuvre: 'Le Capital, livre I, 1867, chapitre XIII', idee: 'Travailler ensemble crée une force nouvelle, plus grande que la somme des efforts séparés. Marx ajoute que, dans l’usine, cette force semble appartenir au capital. Ici, il faut travailler plusieurs territoires pour en profiter.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1867/Capital-I/kmcapI-13.htm', relu: 'oui' },
    journee: { nom: 'Journée de travail plus courte', auteur: 'Karl Marx', oeuvre: 'Le Capital, livre I, 1867, chapitre X', idee: 'La nature ne fixe que des bornes très larges à la durée du travail. Pour Marx, sa limite réelle vient d’un long rapport de force. Ici, moins de bras aux champs, et plus de temps pour regarder le pays.', src: 'marxists.org, chapitre X', lien: 'https://www.marxists.org/francais/marx/works/1867/Capital-I/kmcapI-10-1.htm', relu: 'oui' },
    valeur: { nom: 'Travail et valeur', auteur: 'Karl Marx', oeuvre: 'Le Capital, livre I, 1867, chapitre I', idee: 'Marx mesure la valeur d’une marchandise au temps de travail nécessaire, en moyenne, pour la produire. Cette théorie est très contestée (voir les débats). Ici, une récolte dépend de la part des bras vraiment employés.', src: 'marxists.org, chapitre I', lien: 'https://www.marxists.org/francais/marx/works/1867/Capital-I/kmcapI-I-1.htm', relu: 'oui' },
    alienation: { nom: 'Fin de l’aliénation', auteur: 'Karl Marx', oeuvre: 'Manuscrits de 1844, premier manuscrit', idee: 'Quand le travail et son produit échappent à celui qui travaille, il devient étranger à ce qu’il fait et à lui-même. Ici, le hameau retrouve vite son élan, mais délaisse les méthodes qui font du paysan un simple exécutant.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1844/00/km18440000/km18440000_3.htm', relu: 'oui' },
    fonds: { nom: 'Fonds communs', auteur: 'Karl Marx', oeuvre: 'Critique du programme de Gotha, 1875', idee: 'Avant tout partage, il faut mettre de côté de quoi remplacer l’outillage, parer aux accidents, payer écoles et soins, et aider ceux qui ne peuvent pas travailler. Ici, le grenier est plus grand, et chacun y laisse une part.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1875/05/18750500a.htm', relu: 'oui' },
    metabolisme: { nom: 'La terre et le travailleur', auteur: 'Karl Marx', oeuvre: 'Le Capital, livre I, 1867, chapitre XV, section 10', idee: 'L’agriculture capitaliste, écrit-il, augmente ses rendements en épuisant les deux sources de la richesse : la terre et le travailleur. Ici, on produit un peu moins et on abîme bien moins.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1867/Capital-I/kmcapI-15-10.htm', relu: 'oui' },
    besoins: { nom: '« À chacun selon ses besoins »', auteur: 'Karl Marx', oeuvre: 'Critique du programme de Gotha, 1875', idee: 'La formule entière commence par « de chacun selon ses capacités ». Marx la réserve à une phase lointaine, une fois l’abondance atteinte. Ici, rien ne se perd dans le partage, mais accueillir du monde demande plus de réserves.', src: 'marxists.org', lien: 'https://www.marxists.org/francais/marx/works/1875/05/18750500a.htm', relu: 'oui' }
  }
};
// La grande accélération : l'arbre que le Kraken impose au hameau. Les nombres des règles sont dans ACC (js/economy.js) ; ici, les textes, et des faits réels à part.
window.SYLVE.mythes.kraken.arbre = 'kraken';
window.SYLVE.idees.kraken = {
  nom: 'La grande accélération', onglet: 'Accélération', pour: 'le hameau',
  intro: 'Le Kraken a donné d’un coup plus que la parcelle ne pouvait donner. Le hameau y a pris goût : tout passe en intensif, et ce que les champs perdent coule vers la mare, la rivière et le marais. On n’a pas choisi d’entrer ici. On peut choisir comment en sortir.'
};
window.SYLVE.acceleration = {
  annonce: {
    debut: ['Le Kraken est reparti. Son abondance, elle, a laissé une habitude : tes cultures passent toutes en intensif, et y restent. Même le repos leur est refusé.', 'Azote, phosphore et terre perdus par les champs sont multipliés par {min}, puis davantage chaque année, jusqu’à {max}. Ce sont des valeurs de jeu, pas une mesure.', 'C’est imposé, mais ce n’est pas une impasse. L’arbre « La grande accélération » libère tes terres une à une, en {saisons} saisons par la voie directe, sans rien payer. Tes réglages d’avant sont gardés et te seront rendus. Tu ne perds ni plante, ni savoir, ni niveau de hameau.'],
    attente: ['Le Kraken est reparti. Son abondance a laissé une menace : « La grande accélération ».', 'Tu n’as pas encore de hameau, donc rien ne change pour l’instant. Si tu en accueilles un, ses cultures passeront d’office en intensif, et leurs pertes seront multipliées par {min}, puis jusqu’à {max}.', 'Un arbre permettra d’en sortir, en {saisons} saisons par la voie directe, sans rien payer. Tu peux déjà le lire.']
  },
  etat: { attente: 'Tu n’as pas de hameau : rien n’est imposé. L’accélération commencera à son accueil.', dort: 'Le domaine dort : rien n’est imposé, mais l’Élan ne vient pas non plus. L’accélération reprendra au réveil, là où elle en est.', finie: 'C’est fini. Tes terres sont à toi, et la leçon reste.' },
  c: {
    mesurer: { nom: 'Mesurer', d: 'Relever chaque saison ce qui part des champs et ce qui arrive à la mare. On ne freine que ce que l’on voit.' },
    doser: { nom: 'Doser', d: 'Apporter ce que la plante peut prendre, au moment où elle le prend, et accepter de récolter un peu moins.' },
    couvrir: { nom: 'Couvrir et retenir', d: 'Semer des couverts, planter en bordure, garder l’eau sur place. Beaucoup de travail, peu de spectacle.' },
    friche: { nom: 'Rendre la friche', d: 'Les champs de céréales quittent l’engrenage.' },
    prairie: { nom: 'Rendre la prairie', d: 'L’herbe et le troupeau reprennent leur rythme.' },
    mare: { nom: 'Rendre la mare', d: 'On cesse de nourrir l’eau. C’est elle qui reçoit tout le reste.' },
    restaurer: { nom: 'Restaurer la mare', d: 'Retirer la vase chargée et laisser l’eau tranquille. Facultatif : la mare guérit aussi seule, plus lentement.' },
    sortir: { nom: 'Sortir de l’engrenage', d: 'Les trois terres sont rendues : le hameau décide de nouveau.' }
  },
  jeu: 'Les ×10, ×30 et ×100 du jeu, et ses durées, sont des réglages. Voici ce qui est mesuré ou estimé, à part.',
  faits: [
    { t: 'Des scientifiques ont proposé neuf limites à ne pas dépasser pour garder une planète stable. Le bilan publié en 2025 en compte sept franchies : climat, biodiversité, usage des sols, eau douce, azote et phosphore, polluants nouveaux et acidité des océans.', src: 'Wikipédia, « Planetary boundaries », d’après le Planetary Health Check 2025 (en anglais)', lien: 'https://en.wikipedia.org/wiki/Planetary_boundaries', relu: 'oui' },
    { t: 'Azote : l’humanité en fixe volontairement environ 165 millions de tonnes par an, pour une limite proposée de 62. Phosphore épandu sur les sols : environ 18 millions de tonnes, pour une limite de 6. Le rapport est donc proche de trois, pas de dix ni de cent.', src: 'Wikipédia, même article, tableau de 2025', lien: 'https://en.wikipedia.org/wiki/Planetary_boundaries', relu: 'oui' },
    { t: 'Dans l’océan, l’excès de nutriments nourrit des algues dont la décomposition épuise l’oxygène. Une synthèse de 2008 recensait plus de 400 « zones mortes » côtières, sur plus de 245 000 km².', src: 'Diaz et Rosenberg, Science, 2008 (résumé, en anglais)', lien: 'https://doi.org/10.1126/science.1156401', relu: 'oui' },
    { t: 'Pour la campagne agricole 2006-2007, la demande mondiale d’engrais azotés était estimée à 98 millions de tonnes d’azote.', src: 'Encyclopædia Universalis, « Engrais »', lien: 'https://www.universalis.fr/encyclopedie/engrais/', relu: 'oui' },
    { t: 'L’usage est très inégal : beaucoup de pays pourraient en mettre moins sans produire moins, d’autres en manquent pour leurs récoltes.', src: 'Our World in Data, « Fertilizers » (en anglais)', lien: 'https://ourworldindata.org/fertilizers', relu: 'oui' }
  ],
  debats: [
    { t: 'L’agriculture n’est pas seule en cause : elle pèse sur plusieurs de ces limites, à côté de l’énergie, de l’industrie et des villes. Et une grande partie de l’humanité ne pourrait pas se nourrir aujourd’hui sans engrais de synthèse.', src: 'Wikipédia, « Planetary boundaries », contributions et critiques', lien: 'https://en.wikipedia.org/wiki/Planetary_boundaries', relu: 'oui' },
    { t: 'Les limites elles-mêmes sont discutées : premières estimations, très incertaines, et seuils parfois jugés trompeurs, car une dégradation lente compte aussi avant le seuil.', src: 'Wikipédia, même article', lien: 'https://en.wikipedia.org/wiki/Planetary_boundaries', relu: 'oui' },
    { t: 'Faut-il produire beaucoup sur peu de terres pour en épargner d’autres, ou cultiver plus doucement et partager la terre avec le vivant ? Une étude au Ghana et en Inde donne l’avantage aux terres épargnées pour la plupart des espèces suivies. D’autres répondent que produire plus sur un champ ne garantit pas qu’ailleurs, des terres soient vraiment épargnées.', src: 'Yale Environment 360, sur Phalan et al., Science, 2011 (en anglais)', lien: 'https://e360.yale.edu/features/sparing-vs-sharing-the-great-debate-over-how-to-protect-nature', relu: 'oui' }
  ]
};
Object.assign(window.SYLVE.domaine.refus, { verrou: 'La grande accélération tient cette terre en intensif. L’arbre du même nom, dans la page Arbre, peut la libérer.', appel: 'Le hameau s’est déjà réuni cette saison.', ordre: 'Il faut d’abord les compétences précédentes.', elan: 'Il n’y a pas encore assez d’Élan : il en vient un par saison.' });
