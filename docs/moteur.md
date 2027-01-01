# Moteur 3D de Sylve : organisation et contrat entre modules

Style « naturaliste réaliste », lumière cinématographique claire et dorée.

## Règles communes

- three.js r128 UMD (`vendor/three.min.js`), scripts classiques, sans module ES ni bundler. Aucune ressource externe ni image téléchargée : les textures sont peintes dans des canvas ou calculées en shader. La politique de sécurité de la page (`script-src 'self'`) interdit script en ligne et `eval`.
- Commentaires et textes en français, sans emoji.
- `prefers-reduced-motion` : aucune animation continue ; rendu à la demande.
- Cadence (hors mouvement réduit) : pleine tant qu'un geste, un vol de caméra, un chantier ou une pousse est en cours (et 1,2 s après), sinon 30 images par seconde pour l'ambiance (vent, animaux, eau). Un module ne doit donc signaler « ça bouge » (`maj` qui rend vrai) que pendant une vraie transition.
- Y vers le haut ; un chêne mesure environ 2,5 à 3 unités, une herbe 0,2 à 0,5.
- Budgets, parcelle entière, 9 milieux révélés, **80 pieds achetés par plante**, vue d'accueil, toutes passes comprises :

  | Qualité | Triangles par image | Appels de dessin | À garder libre pour de nouveaux objets |
  |---|---:|---:|---|
  | 2 (normale) | 400 000 | 150 | |
  | 1 (moyenne, départ des téléphones) | 300 000 | 150 | environ 25 000 triangles et 15 appels |
  | 0 (basse : ni post-traitement, ni ombres, ni reflet) | 125 000 | | environ 8 000 triangles |

  Une mesure faite sans achat ne prouve rien : ce sont les plantes achetées qui pèsent. Voir « Allègement ».
- Trois niveaux de qualité : 2 (normale), 1 (moyenne), 0 (basse).

## Les fichiers, dans l'ordre de chargement

| Fichier | Rôle |
|---|---|
| `noyau.js` | Préférences, uniformes partagés (`SylveGfx.u`), outils (`SylveGfx.outils`), GLSL commun. **Toujours en premier.** |
| `saisons.js` | Calendrier de chaque espèce et de chaque milieu (`SylveGfx.saisons`), lu par les matières du sol, des plantes, de l'eau et du ciel. Juste après `noyau.js` |
| `textures.js` | Textures peintes : sol, terre, roche, nuages |
| `rendu.js` | Cibles, post-traitement, définition, détection des capacités de l'appareil |
| `secours.js` | Remplaçants simples, utilisés si la flore, la faune ou les effets échouent |
| `ciel.js`, `terrain.js`, `eau.js` | Ciel et lumière (dont la nuit, `SylveScene.setNight` : réservée aux cinématiques et aux pages d'essai, le jeu ne l'appelle pas), relief et géographie, plans d'eau |
| `decor.js` | Paysage autour de la parcelle : anneau de relief continu, carte peinte du pays, étang et mer, massif, arbres en silhouettes (photos des vrais modèles, 2 triangles chacun). `definirMontagne(k)` fait monter le massif |
| `flore.js`, `faune.js` | Les 37 plantes, les 24 animaux |
| `mobilite.js` | Déplacements des animaux entre milieux voisins : carte des passages, chemins, présence selon la saison, tracé au sol. Se charge avant `scene3.js` |
| `effets.js` | Outils communs des mises en scène (`SylveGfx.effets`) et façade `SylveEffets` |
| `avant.js` | Terres abîmées : relief, matière et objets de chaque milieu avant sa restauration |
| `chantiers.js`, `orogenese.js`, `ambiance.js` | Une mise en scène chacun ; se chargent après `effets.js` et s'y inscrivent |
| `signes.js` | Pluie, essaim, halo |
| `agraire.js` | Pratiques agricoles de la friche, de la prairie et de la mare : motif des cultures, objets, bétail, engins (`SylveScene.pratique`, `SylveScene.geste`) |
| `agraire-eau.js` | Pratiques agricoles de la tourbière, du marais saumâtre et de la montagne ; se charge après `agraire.js`, dont il enveloppe la façade |
| `agraire-bois.js` | Pratiques du bois : bocage, forêt, ripisylve (même façade) ; se charge après `agraire.js` |
| `hameau.js` | Le hameau au bord du chemin, devant la parcelle : maisons, grange, puits, potagers, habitants, fumée (`SylveScene.hameau`) |
| `parcelles.js` | Les parcelles autour du domaine et la seconde rivière (`SylveScene.foncier`, `versParcelle`) ; construit seulement si le jeu l'appelle. Avant `scene3.js` |
| `ouvrages.js` | Les 34 ouvrages du foncier en un seul maillage, bateaux compris (`SylveScene.ouvrages`) ; se charge après `hameau.js` |
| `niveaux.js` | Ce que chaque niveau du hameau laisse, le chantier du suivant, les six mises en scène de validation (`SylveScene.niveau`, `SylveScene.sceneNiveau`) ; se charge après `ouvrages.js` |
| `mythes.js` | Cadre des cinématiques des animaux mythiques (`SylveScene.mythe`), aides communes : corps à squelette, particules, foudre, rubans. Voir « Cinématiques des animaux mythiques » |
| `mythe-<id>.js` | Un animal mythique chacun ; se chargent après `mythes.js` et s'inscrivent dans `SylveMythes` |
| `scene3.js` | Placement, caméra, sélection, boucle, et la façade `SylveScene` utilisée par le jeu |

Pages d'essai : `essais/flore.html` (présentoir des plantes), `essais/effets.html` (animaux, chantiers, orogenèse) et `essais/etats.html` (états des milieux : un curseur par milieu et par composante, les trois qualités, « moins d'animations », la saison, la visite d'un milieu, les mesures), et `essais/pratiques.html` (pratiques agricoles : méthode, emprise, saison, bétail, aménagements, usure, gestes) avec sa sœur `essais/pratiques-eau.html` (tourbière, marais, montagne) et `essais/pratiques-bois.html` (bocage, forêt, ripisylve), et `essais/hameau.html` (niveau, saison, nuit, sommeil, vitalité), `essais/ouvrages.html` (ouvrages, étapes et mises en scène), et `essais/mythes.html` (cinématiques des animaux mythiques). Elles ne sont pas mises en ligne.

**Vocabulaire** : dans le code, le monde principal garde l'identifiant interne `'ile'`. Il désigne la parcelle dans son paysage. `terrain.rive(x, z)` donne l'avancée vers l'étang : 0 au centre, 6 à l'entrée du marais, 11 en eau libre.

**Échelle** : le plan de la parcelle est dessiné en unités de plan, puis agrandi par `G.ECH` (2) dans `terrain.js`. Voir « Grande parcelle ». `dPond`, `dStream`, `dPath`, `dChenal` et `rive` rendent des distances de plan ; les coordonnées et `sdBox` sont en unités du monde. Tout objet posé à une place fixe multiplie donc ses coordonnées par `G.ECH`. Ne jamais changer le nombre de plants semés : `SylveScene.counts()` alimente l'économie.

## Contrat de la flore

```js
window.SylveFlore = {
  init(T, { qualite }) {},                 // prépare textures et matériaux
  especes: { trefle: { type: 'herbe' | 'arbuste' | 'arbre' | 'flottante', hauteur, emprise, rayonClic }, ... },
  geometrie(id, lod) {},                   // BufferGeometry d'UN individu, pied à l'origine ; lod 0 = proche, 1 = lointain,
                                           // 2 = très lointain (ligneux ; sinon le niveau 1), 3 = silhouette d'ombre
  fonte,                                   // uniforme { value: Vector2 } : distances où le niveau 1 se fond dans le niveau 2 ; absent : deux niveaux seulement
  materiau(id) {},                         // un seul matériau par espèce, compatible InstancedMesh, vent par SylveGfx.u
  herbe(lod, milieu) {},                   // { geometrie, materiau } de la touffe d'herbe de fond ; milieu facultatif (« pays » : autour de la parcelle)
  solTeinte(biome) {}                      // couleur dominante de l'herbe du milieu (THREE.Color)
};
```

- Une géométrie fusionnée et un matériau par espèce : une espèce = un appel de dessin par niveau de détail.
- Attributs : `position`, `normal`, `uv`, `color`. Le matériau accepte `instanceColor` pour varier la teinte.
- Budget indicatif par individu : herbe ou fleur 60 à 250 triangles (lod 0), 12 à 40 (lod 1) ; arbuste 1 500 (lod 0), 330 (lod 1) ; arbre 5 000 (lod 0), 800 (lod 1) ; ligneux 60 (lod 2), 18 (lod 3).

## Contrat de la faune et des effets

```js
window.SylveFaune = {
  init(T, { qualite, mouvementReduit }) {},
  especes, variantes,                      // les 8 comportements de base (appui, rayon, hauteur) et les 15 déclinaisons
  creer(id, opt) {}                        // -> { objet, corps, rayonClic, materiaux, maj, evenement, etat } ; voir « Contrat de la faune »
};
window.SylveEffets = {
  init(T, { qualite }) {},
  chantier(biome, { x, z, hauteurSol }) {},   // -> { objet, maj(t, dt, progression 0..1), fin() } : engins et travaux des chantiers
  orogenese({ centre, definirMontagne(k), secousse(force) }) {},
      // -> { objet, maj(t, dt) -> étape 0..5, fini } : plaques, plis, poussière ; temps des étapes : 0, 2.6, 8, 12.5, 17, 21 s, fin à 25 s
  ambiance({ emprise }) {}                 // -> { objet, maj(t, dt) } : pollen, rayons de lumière, insectes
};
```

### Contrat de la faune

`SylveFaune.creer(id, opt)` rend `{ objet, corps, rayonClic, materiaux, maj(t, dt, survol, contexte), evenement(nom, valeur), etat() }`. La scène place `objet` (position, lacet), puis appelle `maj` à chaque image. `corps` est la partie mobile (ancre du volume de clic), `materiaux` sert à la mise en évidence. Tout ce qui suit `survol` est facultatif : le code marche avec ou sans.

- **`opt`** : `{ hauteurSol(x, z), graine, cibles }`.
  - `hauteurSol(x, z)` : hauteur monde de la surface où l'on peut se tenir (relief, ou eau s'il y en a). Aucun animal ne passe dessous. Un animal posé au-dessus de cette surface (grenouille sur une feuille, libellule sur l'eau) ne descend pas sous son niveau de pose ; l'avocette, posée dans l'eau, reste à son niveau tant que la surface rendue la dépasse.
  - `graine` : nombre. Avec l'espèce, il fixe les phases, les durées et les points tirés : deux individus ne sont jamais synchrones, et rien ne dépend de `Math.random`.
  - `cibles` : tableau de positions **monde** `{ x, y, z }`, `y` étant la hauteur où l'animal se pose. Seules comptent les cibles proches du point de pose (rayon ci-dessous, huit au plus) ; le tableau est relu quand sa longueur change ou quand `objet` est déplacé. Absent, vide ou hors de portée : points tirés de la graine.

| Famille | Cibles attendues | Rayon utile | Sans cible |
|---|---|---|---|
| machaon, paon, azuré, nacré, apollon | sommets de fleurs (ils s'y posent) | 1,9 | ils se posent au sol, là où ils volent |
| bourdon | sommets de fleurs (il butine juste au-dessus) | 1,6 | cinq points en l'air ; moins de 3 cibles : on complète |
| libellule, caloptéryx, leste | points de surplace (elle se tient 0,18 au-dessus) | 1,9 | points tirés au-dessus de la surface |
| grenouille, pélodyte, crapaud, rousse | nénuphars, pierres (surface où sauter) | 1 | quatre points au ras de la surface ; moins de 3 cibles : on complète |
| mésange, rouge-gorge, chardonneret, pic, martin | perchoirs **dégagés** (sommet d'arbuste, branche) ; le point de pose reste un perchoir | 1,5 | trois points serrés (0,25) autour du point de pose |
| hérisson, avocette, chevreuil, cerf, chamois, lynx | aucune (ignorées) | | errance bruitée autour du point de pose |

- **`maj(t, dt, survol, contexte)`** : `survol` de 0 à 1 ; `contexte` = `{ nuit, pluie }` de 0 à 1 (objet réutilisable, lu à chaque appel). Pluie au-delà de 0,3 ou nuit au-delà de 0,55 : les papillons restent posés, ailes fermées, le bourdon reste sur sa fleur, les oiseaux perchés ne s'envolent plus la nuit (tête rentrée) et moins sous la pluie ; les grenouilles sautent plus souvent sous la pluie ; les cervidés couchent les oreilles.
- **États** (`etat()` rend `'repos'`, `'actif'`, `'alerte'` ou `'rencontre'`) : repos et actif alternent selon des durées tirées de la graine (posé / en vol, butine / trajet, flaire / trottine, broute / guette ou marche…). L'**alerte** se déclenche quand `survol` dépasse 0,5 ou par `evenement('alerte')` : l'animal se fige, tête levée, puis reprend ; les mises en valeur propres au survol (hérisson en boule, sacs vocaux, plumes gonflées) sont conservées.
- **`evenement(nom, valeur)`** :
  - `'rencontre'`, valeur = rareté de 0 à 3 : l'animal vient se montrer près de son point de pose (approche, bond ou petit envol, 1,5 s), tient la pose d'observation (3 s, plus 0,4 s par degré de rareté), puis reprend.
  - `'alerte'`, valeur = `{ x, z }` en repère monde (facultative) : il regarde vers ce point 1,8 à 3,2 s, puis reprend. Sans effet pendant une rencontre.
- **Domaine** : les animaux qui volent restent à 2,5 unités au plus de leur point de pose, ceux qui marchent ou sautent à 1,2 au plus.
- **Mouvement réduit** (`prefers-reduced-motion`, `init({ mouvementReduit })` ou `SylveGfx.RM`) : pose fixe, aucun déplacement ; pendant un évènement ou un survol, simple pose d'observation (la durée se compte alors sur `t`, puisque `dt` vaut 0).
- **Coût** : aucune allocation dans `maj` ; les animations n'ajoutent ni maillage ni triangle. Les pattes de l'avocette et des cervidés font corps avec le tronc ; un shader les plie au rythme du pas.
- **Socle commun** (en tête des comportements de `faune.js`) : `bruit1` (bruit 1D lissé tiré de la graine), `ressort` (amorti critique), `virer(cap, cible, dt, vitesse)` (nouveau cap et roulis proportionnel à la vitesse de virage, dans l'objet partagé `VIR`), `saut(k)` (tassement, étirement, écrasement, dans `SAUT`), `pente` (deux lectures du sol), `esprit` / `penser` / `basculer` / `signaler` (états et évènements), `reperes` (cibles ou points tirés).
- **Secours** (`secours.js`) : même signature de `creer(id, opt)`, phase tirée de la graine ; pas d'évènements.

## Fluidité (25 décembre 2026)

Principe : **les milieux fermés n'affichent aucune plante, les modèles restent simples, la lumière fait la beauté.**

- **Couches** : 0 = image principale ; 1 = reflet de la mare ; 2 = objets qui portent ombre. Un objet qui doit projeter une ombre a besoin de `castShadow` **et** de `layers.enable(2)`.
- **Doublures** : les ombres et le reflet ne dessinent jamais les modèles de l'image, mais des maillages à eux (`r.ombres` et `s.prox` dans `scene3.js`, voir « Allègement »). Le sol a de même un maillage allégé pour le reflet, la montagne seule pour les ombres, et les rochers une forme simple pour les deux.
- **Cadence** : ombres une image sur deux (sur quatre en qualité 1), reflet une image sur deux, sauf quand la végétation change.
- **Champ de la caméra** : `dansLeChamp` écarte l'herbe par carrés de 3 unités et les plantes une à une ; les listes sont refaites quand la caméra a bougé de 0,6 unité ou tourné d'environ 3 degrés, et une fois quand elle s'arrête.
- **Terres abîmées** (`avant.js`) : `terrain.restaurer(biome, c, h)` mélange, sommet par sommet, l'état de départ et l'état vivant ; `c` règle les couleurs, `h` le relief, de 0 à 1, et le front part du chantier. Le sol n'est recalculé que par paliers de 1/36. Sillons du labour : calculés dans le pixel. Objets : un maillage par milieu, libéré après la restauration. Les touffes d'herbe conservées sont celles du milieu, jaunies. `terrain.hauteur(x, z)` donne le relief du moment, `hauteurAvant(x, z)` celui de départ.
- **Téléphones** : cibles à demi-précision acceptées (`EXT_color_buffer_half_float`), départ en qualité 1, définition calculée sur un nombre de pixels visé (0,7 à 1,7 million) et non sur la densité de l'écran. Au démarrage, `verifier()` écrit une profondeur connue et la relit : si le pilote ne la rend pas, l'anticrénelage matériel puis les effets lus dans la profondeur sont coupés.
- **Cadrage en hauteur** : sous un rapport largeur/hauteur de 0,8, la caméra regarde la parcelle dans sa longueur et recule pour que sa largeur tienne ; elle se recadre quand l'écran pivote.
- **Lumière** : ombres de nuages, et trouées dorées sont calculées dans la composition finale (`rendu.js`), à partir de la profondeur. Absentes en qualité 0.
- **Qualité automatique** : au-delà de 22 ms par image pendant deux mesures de suite (4 s), la définition baisse d'abord (100, 82, 67 %), puis le niveau de qualité. Après 10 s fluides, elle remonte d'un cran ; un cran aussitôt reperdu double l'attente avant l'essai suivant. Seules comptent les images dessinées à pleine cadence ; un retour d'onglet ne compte pas. Essai : `SylveGfx.debug.auto(ms, secondes)`.
- **Distances de détail** : `D_LOIN`, `CLAIR` et `ECLAIRCIE` (`scene3.js`) suivent `G.ECH`, pour garder le même détail à cadrage égal.
- **Animations (26 décembre 2026)** : ouverture d'un milieu étalée depuis le chantier (`ouvre(v, rang)` dans `scene3.js`, rang donné par `avant.rang`), pousse en hauteur puis en largeur, plants qui meurent en s'affaissant (`s.mourants`), vent à rafales (`uVent` modulé dans la boucle, bandes dans `flore.js`), vols de caméra en orbite que le joueur peut interrompre, crépuscule de trois secondes. Chantier : `api.dureeFin` donne la durée du retrait. Orogenèse : `secousse(force, dx, dz)`, rappel `temps` à chaque image, étapes dans `SylveGfx.effets.etapesOrogenese`.
- **Mesurer** : `SylveGfx.debug.mesurer()` dans la console donne triangles et appels par passe.
- **Signes** (`js/moteur/signes.js`) : pluie, essaim, halo ; invisibles, donc gratuits, hors de leur moment. Façade : `SylveScene.saison(i, net, part)` (voir « Saisons »), `vague(id, force)`, `pluie(s)`, `ravage(id | null)`, `halo(id, rareté)`. Uniformes ajoutés : `uSaison`, `uOnde`, `uOndeC`, `uPluie`.

## Grande parcelle (29 décembre 2026)

`G.ECH` passe de 1,4 à 2 : 60 × 44 unités, surface doublée. **Les règles ne changent pas** : `CARTE` (js/economy.js) est en unités de carte, et `tools/carte.js` divise ses mesures par `G.UNITE` (`ECH` / 1,4).

- **Ce que `geo` donne en plus** : `unite` (rapport à l'ancienne échelle : pour une distance ou une place écrite en dur), `hm` (hauteur de la montagne ; tous les seuils d'altitude s'y rapportent), `chemin` (échelle propre de `dPath`, 1,6 : le chemin s'élargit moins que le plan). Les trois valent 1 dans la visite d'un milieu.
- **Décor** : le massif recule avec le bord de la parcelle ; toujours appeler `massif(x, z, d, g)` avec `g`. La teinte du milieu voisin se fond dans le pays sur 6 unités, et la terre abîmée s'effrange au bord.
- **Plantes** : tailles dans `TAILLE` (haie 1,1 ; ligneux 1,35 ; herbacées 1,45) ; herbacées par taches (`enMassif`), avec repli sur un tirage simple pour que `counts()` ne bouge pas. Herbe de fond : 16 000, 32 000, 50 000 touffes selon la qualité ; le sol enherbé prend une part de leur vert (`VERT`, terrain.js).
- **Ombres** (`cadrerOmbres`) : rayon 31 depuis la vue d'ensemble, 21 autour du point regardé quand la caméra est à moins de 22 unités ; centre calé sur la grille des texels.
- **Caméra** : vue d'accueil à 34 degrés de plongée, qui vise plus près quand toute la parcelle est ouverte. Téléphone tenu droit : l'image descend de 14 % de la hauteur (`applyInset`), le haut étant pris par les bandeaux ; les visites se cadrent de plus près (`VISITE`).
- **Prairie** : son centre (chantier, vol, vague de lumière) est au nord de la haie, dans le champ, et non plus sur le chemin.
- **Agricole** : plus de lanières, de bandes, d'objets et de bêtes, à la même taille ; clôtures et andains posés champ par champ (`S.champs`) ; deux bêtes sur cinq dans la prairie nord ; troupeau en modèle léger au-delà de 28 unités.

Mesures (80 pieds achetés par plante, neuf milieux, sans pratique ; avant = 8dfe59c) :

| Vue d'ensemble | Avant | Après |
|---|---:|---:|
| Qualité 2, 1280 × 720 | 359 725 / 119 | 313 968 / 107 |
| Qualité 1, 1280 × 720 | 262 764 / 114 | environ 240 000 / 107 |
| Qualité 0, 1280 × 720 | 117 504 / 96 | environ 108 000 / 91 |
| Qualité 1, 390 × 780 | 216 627 / 107 | 214 988 / 106 |

## Allègement (29 décembre 2026)

Principe : **un pied acheté compte toujours, mais ne coûte que ce qu'on en voit.** Le placement, `counts()`, la fiche et le clic ne dépendent de rien de ce qui suit.

- **Trois niveaux pour les ligneux.** 0 = proche, 1 = lointain (190 à 650 triangles), 2 = très lointain (10 à 58). Au niveau 2, une couronne est faite de 5 à 20 **houppes** : des cartes qui font face à la caméra, chacune à la place d'un groupe de rameaux, avec sa couleur et sa normale. Leurs images sont composées à l'initialisation avec les rameaux déjà peints (`peindreHouppe`), dans la place libre de l'atlas : aucune texture de plus. Le sapin a un étage de branches par carte.
- **Fonte.** Le niveau 1 porte aussi les houppes, repliées en un point. Entre `Flore.fonte.x` et `.y`, elles s'ouvrent, puis les rameaux se referment (attribut `aVers`, code `FONTE`). À la distance du changement, les deux modèles donnent la même image : rien ne saute. Toute retouche de l'un doit être reportée sur l'autre ; ils sortent tous deux de `houppes()`.
- **Portées** (`majPortees`) : les pieds les plus proches ont les modèles détaillés, dans la limite d'un budget de triangles par qualité (`PROCHE_LIG`, `PROCHE_HERBE`, `LOIN_LIG`). La portée se resserre quand la végétation est dense. Les pieds hors du champ ne comptent pas ; leur poids croît peu à peu à l'approche du bord de l'image.
- **Herbacées lointaines** (`CLAIR`) : au-delà de 15 à 28 unités, quand une espèce dépasse 36 pieds, une part s'efface en rétrécissant et les autres s'élargissent. `it.vu` vaut 0 pour un pied effacé. Il reste visable : au survol, sa copie surlignée apparaît à sa place.
- **Ombres** (`r.ombres`, `majOmbres`) : quatre silhouettes pour toutes les espèces (arbre, arbuste, conifère, herbe haute), mises à la taille de chacune, donc quatre appels. Seuls les pieds dont l'ombre peut tomber dans le champ sont dessinés. Une houppe reçoit l'ombre d'un bloc, prise en son centre.
- **Reflet** (`dansLeReflet`) : un pied n'est dessiné dans le miroir que si le rayon qui le montre traverse la mare. Les nénuphars, posés sur l'eau, n'y sont pas. Aucune doublure dans un monde sans mare.
- **Décor** (`decor.champ`) : sol, arbres et lisière triés par le champ quand la caméra a bougé, jamais à chaque image.
- **Usure** : les houppes la lisent comme les autres cartes (bleu de la teinte, tirage sur la normale) ; les silhouettes d'ombre aussi. Une houppe usée se redresse à la verticale : tournée vers une caméra en hauteur, elle prendrait la neige et cacherait l'état du milieu en hiver. À contrôler en hiver après toute retouche.
- **Qualité abaissée en cours de partie** (`appliquerQualite`) : le sol, le décor, les rochers, les animaux, les houppes et le reflet passent à leur version légère ; le résultat pèse autant qu'un démarrage dans cette qualité, à 1 % près. Les matériaux, eux, restent ceux du démarrage.
- **Milieu quitté** : toutes ses géométries sont libérées (`enterWorld`). Un module qui crée une géométrie propre à un monde doit l'y ajouter.
- **Secours** : la flore de secours n'a pas de `fonte` ; la scène revient alors à deux niveaux.

## États des milieux : `SylveScene.usure` (28 décembre 2026)

Principe : **l'état d'un milieu (bon, moyen, médiocre, mauvais) se lit dans la couleur et la matière de ce qui existe déjà. Aucun triangle, aucun appel de dessin, aucune texture ne s'ajoute.**

```js
SylveScene.usure(milieu, etat)   // -> true si le milieu existe, false sinon
// milieu : 'friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'
// etat   : { sol, vegetation, eau, net }, tout est facultatif
//   sol, vegetation : de 0 (bon) à 1 (mauvais)
//   eau : un nombre de 0 à 1, ou { vert, trouble } de 0 à 1 chacun (verdissement, terre en suspension)
//   net : true = sans transition
```

- **Valeurs** : repères 0 = bon, 1/3 = moyen, 2/3 = médiocre, 1 = mauvais. Une valeur absente, négative ou illisible vaut 0 ; au-delà de 1, elle vaut 1. Chaque appel remplace tout l'état du milieu : `usure('mare')` ou `usure('mare', {})` le remet à neuf. Avec un seul nombre pour l'eau, elle verdit d'abord (`vert` = 1,5 × eau, plafonné à 1 : verte et opaque aux deux tiers), puis se trouble (`trouble` monte de 0 à 1 entre 2/3 et 1).
- **Mémoire** : le moteur garde la cible de chaque milieu (`USURE` dans `scene3.js`). Elle vaut pour la parcelle et pour le monde du milieu visité, qu'il existe déjà ou qu'il soit reconstruit plus tard : un milieu visité arrive directement dans son état. Le moteur ne lit pas la partie et n'écrit rien dans la sauvegarde : après un rechargement de page, **c'est le jeu qui rappelle l'état** (le Basculement le fait à chaque pas de son horloge, voir plus bas).
- **Transition** : 1,5 s, à vitesse constante, dans le monde affiché (précédée d'une douzaine d'images de préparation, voir « Compilation des variantes ») ; puis `majUsure` rend faux et le moteur retombe à sa cadence d'ambiance. Changement immédiat avec `net: true`, en « moins d'animations » (`G.RM`), et dans un monde qui n'est pas affiché.
- **Sans 3D** : la scène plate n'a pas de méthode `usure`. Le jeu passe par `scene3('usure', milieu, etat)`, qui tolère l'absence : rien ne se passe, sans erreur.
- **Qualités 0, 1, 2 et WebGL 1** : même aspect partout. Rien ne dépend d'une extension ni d'une cible de rendu : ce sont des couleurs par sommet, des couleurs d'instance et deux uniformes.
- **Saisons** : l'état doit se lire en chaque saison. L'usure passe après la saison : un ligneux en mauvais état n'est ni jaune ni ocre, son feuillage est **gris-brun, terne et clairsemé** ; sans feuilles, l'hiver, sa ramure est plus maigre. L'herbe et les herbacées déjà jaunies prennent moins la teinte de saison (`SylveGfx.saisons.usure`), et une croûte de terre nue ne la prend presque pas.

| Composante | Ce qui change | Où | Cadence de mise à jour |
|---|---|---|---|
| `sol` | Le sol pâlit par plages, la terre nue gagne, puis une croûte claire fendue en plaques irrégulières de boue séchée (cellules calculées dans le pixel, seulement là où la croûte existe ; effacées au loin). La roche, la neige et le fond de l'eau changent peu ; l'effet s'efface au bord de la parcelle. L'herbe s'éclaircit aussi : sa densité suit le plus fort de `vegetation` et de 0,8 × `sol`. | `terrain.usure(b, v)` : attributs `color`, `aSol`, `aLab` (négatif = croûte) des seuls sommets du milieu | paliers de 1/16 ; ni relief ni normales recalculés |
| `vegetation` | Herbe : teinte ramenée à la moyenne du milieu, ternie et un peu olive (moyen), plus rase (médiocre), jaunie puis clairsemée (mauvais : environ 58 % des touffes s'effacent, en rétrécissant). Herbacées : ternies, brunies, un peu affaissées (24 % au plus). **Ligneux (arbres, arbustes, conifères)** : le feuillage vire au gris-brun, carte par carte, une part des cartes de feuilles s'efface (62 % au pire état) et le limbe restant est rongé ; les aiguilles du sapin roussissent par plaques sans s'effacer, et ses rameaux se resserrent contre le tronc (36 % au plus) ; le bois ne change pas ; le pied s'affaisse de 6 % au plus. Même aspect sur le modèle proche, le modèle lointain, la doublure du reflet et l'ombre portée (le matériau de profondeur lit la même valeur) ; la copie surlignée au survol aussi. **Aucune plante n'est retirée ni déplacée** : `counts()` ne change pas, le clic non plus. | `majHerbe`, `majEspece` (`scene3.js`) : matrices et couleurs d'instance ; ligneux : shaders de `flore.js` | paliers de 1/24 |
| `eau.vert` | Vert opaque, film d'algues immobile, fond invisible, reflet et éclat du soleil qui s'éteignent ; pour la rivière, l'effet s'efface à l'embouchure | uniforme `uUsure.x` : mare, rivière, gouilles de la tourbière (`eau.usure(quoi, vert, trouble)`), étang devant le marais (`decor.usure`, dans un rayon de 13 unités) | en continu pendant la transition |
| `eau.trouble` | Brun laiteux, sans reflet ; dans la mare et la tourbière, la vase affleure au bord | uniforme `uUsure.y`, mêmes matériaux | idem |

- **Plages** : le sol, l'herbe et les plantes lisent le même bruit (`G.terrain.plage`, `G.terrain.usLocale`) : l'usure moyenne suit la valeur demandée, chaque lieu s'en écarte d'un quart au plus, et les plages du sol et de l'herbe se superposent.
- **Ligneux : comment l'usure atteint le shader.** Aucun attribut, aucune texture, aucun matériau de plus. `majEspece` range le palier d'usure du pied (0 à 24) dans la partie entière du bleu de sa teinte d'instance : bleu envoyé = bleu + 4 × palier (une teinte reste sous 4). Le sommet le relit (`GLSL_US_LIRE` dans `flore.js`), rend au bleu sa valeur et passe l'usure au pixel (`vFloreUs`). Les cartes de feuilles d'un arbre portent la même normale sur leurs quatre sommets : un tirage fait de cette normale décide de la carte entière, et les sommets d'une carte effacée sont rejetés hors de l'écran (elle ne coûte alors plus aucun pixel). Tout cela n'existe que dans la variante `USURE` du matériau. Le matériau l'annonce par `materiau.userData.usure` (nombre de paliers) ; un matériau qui ne l'annonce pas (flore de secours, autre version de three.js) reçoit une simple teinte gris-brun. Palier 0 : la teinte, la découpe et la position sont exactement celles d'avant.
- **Coût** : 0 triangle et 0 appel de plus, à tout niveau d'usure (l'herbe clairsemée en dessine même moins ; les cartes effacées des ligneux restent comptées, mais ne sont plus tramées). À zéro, les tableaux de l'usure ne sont pas créés (première usure d'un monde : trois copies des attributs du sol et un nombre par touffe d'herbe du milieu). Au repos : un test par image (`r.usSale`). Pendant une transition : au plus 16 réécritures des couleurs du sol et 24 des instances du milieu concerné, sans allocation.
- **Coût par pixel à l'état 0 : rien.** Tout le code de l'usure est derrière `#ifdef USURE`, dans les shaders du sol, de l'eau (mare, rivière, gouilles), de l'étang et des ligneux. `G.outils.variante(materiau, 'USURE', oui)` pose ou retire ce define ; sans lui, le programme est mot pour mot celui d'avant l'usure, et l'image est identique pixel pour pixel. (De simples `if` ne suffisaient pas : ils laissaient un à trois pixels s'écarter d'un niveau sur 255.) Le sol et les ligneux partagent chacun un matériau : dès qu'**un** milieu est usé, leur variante sert à tous, les milieux sains n'y payant que des tests. Dans la variante, le sol calcule les plaques de la croûte (quatre germes, huit `sin`) là où `aLab` est négatif ; l'eau paie **deux** bruits, pas un : un `fbm3` pour le film d'algues, un second, dans les plans d'eau troubles seulement, pour la vase au bord. Aucune lecture de texture dans ces conditions (dérivées définies en WebGL 1 et 2).
- **Compilation des variantes** : une bascule fait compiler six programmes au plus (ligneux et sol : image et reflet ; ombre des ligneux ; eau), trois au plus en qualité 0, une seule fois par session : ils restent en mémoire, revenir ou rebasculer ne compile plus rien. Pour qu'ils ne tombent pas tous dans la même image, `amorcer` pose les variantes une à une, toutes les trois images, **avant** la transition, tant que l'usure vaut encore 0 (l'image ne change pas) ; la transition part donc une douzaine d'images plus tard. Un état posé sans transition (`net`, « moins d'animations ») compile tout d'un coup ; au chargement, c'est sous l'écran d'attente.
- **Harmonie entre milieux** : les quatre milieux qui peuvent basculer en jeu (bocage, forêt, ripisylve, montagne) sont dominés par des ligneux : c'est sur eux que l'état se lit, de près comme depuis la vue d'ensemble. Les cinq autres se lisent par l'herbe, le sol et l'eau.
- **Ce qui n'est pas fait** : l'ambiance (insectes, pollen) et le vent ne changent pas avec l'état ; les bancs de vase de la planche (quelques dizaines de triangles) ne sont pas posés ; les animaux restent.
- **Basculement** (`js/jeu/aleas.js`, `usureEnvoi`, seul appelant de `usure` dans le jeu) : à chaque pas de l'horloge, le jeu compose l'état de chaque milieu, le compare à ce qu'il a déjà transmis et n'appelle `usure` que si l'état d'un milieu a changé. Milieu basculé : `{ vegetation: 1, sol: 2/3, eau: 2/3 }`. Pendant la restauration, ces valeurs sont multipliées par la part de temps restante, par vingtièmes. Restauré : tout à 0. Le premier appel après le chargement porte `net: true` : un milieu déjà basculé dans la sauvegarde apparaît tel quel, sous l'écran de chargement.
- **Essais** : `SylveGfx.debug.usure()` rend les cibles, les valeurs du monde affiché et `transition` ; `SylveGfx.debug.cadence()` dit si le moteur est à pleine cadence.

## Pratiques agricoles : `SylveScene.pratique` et `SylveScene.geste` (29 décembre 2026)

Principe : **le parcellaire habité.** Le motif des cultures se lit dans ce qui existe déjà (le sol et l'herbe de fond) ; s'y ajoutent un maillage d'objets par milieu, un troupeau et, le temps d'un geste, un engin. Aucune couleur ne juge une méthode : l'état du milieu reste dit par `usure`, et par elle seule.

```js
SylveScene.pratique(milieu, etat)   // -> true si le milieu peut porter une pratique ('friche', 'prairie', 'mare'), false sinon
// etat : { methode, emprise, saison, betail, amenagements, net }, ou null pour effacer
//   methode : '<milieu>-trad', '<milieu>-int' ou '<milieu>-agro' ; null, inconnue ou d'un autre milieu : seuls les aménagements se montrent
//   emprise : part du milieu travaillée, 0 à 1, plafonnée à 0,77 : plus d'un cinquième reste sauvage. 0 (0,01 ou moins) : pas de culture
//   saison : 0 semis, 1 pousse et épis, 2 récolte, 3 couvert d'hiver ou sol nu (même ordre que SylveScene.saison)
//   betail : 0 à 1
//   amenagements : ['bande'] (bande enherbée, les trois milieux), ['curage'] (tas de vase, mare seulement) ; les autres sont ignorés
//   net : true = sans transition (à utiliser au chargement)
SylveScene.geste(milieu, nom)       // -> true si l'animation part ; elle s'arrête seule
//   'labour', 'semis', 'moisson' (friche), 'fauche' (prairie), 'curage' (mare)
```

- **Mémoire** : comme pour l'usure, le moteur garde l'état de chaque milieu (`PRAT` dans `scene3.js`) pour la parcelle et le milieu visité ; il ne lit pas la partie et n'écrit rien dans la sauvegarde. C'est le jeu qui rappelle l'état après un rechargement. Chaque appel remplace tout l'état. Redire le même état ne fait rien ; un état différent repeint la texture des cultures. Un milieu fermé attend son ouverture complète.
- **Ordre des appels** : `pratique` avec la nouvelle saison, puis `geste`. Le geste remonte la parcelle à son état d'avant (labour et semis : saison 3 ; moisson et fauche : saison 1), puis la fait passer à l'état demandé derrière l'engin. Un nouvel appel à `pratique` pendant un geste l'interrompt. Un seul engin travaille à la fois : les gestes demandés ensemble se suivent. Le geste est refusé (`false`) sans pratique posée, en « moins d'animations », pendant l'orogenèse, ou quand la parcelle est trop petite.
- **Sans 3D** : la scène plate n'a pas ces méthodes ; le jeu passe par `scene3('pratique', …)`, qui tolère l'absence.

| Milieu | Traditionnelle | Intensive | Agroécologique |
|---|---|---|---|
| Friche | lanières étroites en trois soles, gerbes, moutons sur la jachère | deux grands blocs, bottes rondes, sol nu l'hiver, pas de bétail | six bandes variées séparées par des lisières fleuries, couvert l'hiver, moutons sur les couverts |
| Prairie | foin haut et fleuri, puis andains et meules, clôture de bois | herbe rase en bandes de coupe, silo bâché, balles enrubannées, grand troupeau | quatre enclos à des hauteurs différentes ; le troupeau change d'enclos à chaque saison ; bande dorée non fauchée, ruches |
| Mare | rive fauchée, vanne de vidange, caisses de pêche | rive de terre nue, distributeurs flottants, pas de bétail | clôture et descente pour abreuver, roselière intacte |

**Comment le motif traverse l'herbe.**

- **Sol** : une seule texture par monde (quatre tableaux empilés : couleur d'avant, couleur de maintenant, ordre de passage et sillons, milieu), lue dans le pixel par la variante `AGRAIRE` du matériau du sol. Sillons et rangs sont calculés dans le pixel. L'usure s'applique par-dessus : la culture pâlit et se fend sans disparaître.
- **Herbe de fond** (`touffe`, appelée par `majHerbe`) : chaque touffe placée sur une parcelle prend la couleur, la hauteur et la largeur de la culture (table `CULT`), s'aligne sur les rangs ou s'efface. Aucune touffe n'est ajoutée.
- **Plantes du joueur** (`pied`, appelée par `majEspece`) : plus petites et teintées sur les parcelles ; ni retirées ni déplacées. `counts()`, le volume de clic et le générateur de hasard partagé ne changent pas.
- **Saisons** : une culture a son propre calendrier. Là où elle est peinte, le sol ne prend pas la teinte de saison du milieu et garde moins de neige (`saiC`, `terrain.js`) ; les herbacées cultivées (4 en plus dans le bleu de leur teinte, relu par `flore.js`) gardent leur hauteur et leur couleur. L'alpha au-delà de 1 est toujours écrit, mais la composition ne le lit plus.
- **Transition** : 1,5 s ; pendant un geste, le front suit l'engin (`trajet`, `ordre`). Les objets sortent de terre quand le front les atteint.

**Bétail.** Un maillage instancié par espèce pour tout le monde affiché (vaches ; moutons), plafonné à 14 vaches et 9 moutons par milieu en visite (25 et 16 sur la parcelle ; 17 et 11 en qualité 0) ; le nombre suit `betail` et l'emprise. Cou et pattes sont pliés dans le shader (`aM`, `iA`), les taches calculées dans le pixel. Les bêtes broutent, lèvent la tête et font quelques pas ; elles évitent l'eau, le chemin, les ligneux, les objets et leurs voisines, et s'effacent un instant devant l'engin. Hasard privé. Leur mouvement suit la cadence d'ambiance : `maj` ne rend vrai que pendant un front ou un geste. En « moins d'animations », pose fixe.

**Coût** : à `null` ou jamais appelée, rien n'est créé, aucune variante n'est posée, et l'image est identique pixel pour pixel. Ajouts mesurés, neuf milieux, 80 pieds achetés par plante, bande et curage compris :

| Qualité | Triangles ajoutés, au pire | Appels ajoutés, au pire |
|---|---:|---:|
| 0 (et WebGL 1) | 5 934 | 6 |
| 1 | 23 586 | 12 |
| 2 | 21 759 | 12 |

La première pratique posée fait compiler les variantes du sol, des herbacées et de la composition, puis les matériaux des objets et du bétail : à faire sous l'écran de chargement (`net: true`) quand la partie en porte déjà une. Une variante de plus de `CULT` ou une nouvelle méthode ne coûte rien en triangles.

**Limites** : les animaux sauvages gardent leurs perchoirs de départ (un papillon peut se poser au-dessus d'une fleur rapetissée) ; les objets ne se reflètent pas dans la mare ; les rochers de la friche restent dans les champs. `SylveGfx.debug.agraire()` rend l'état affiché, la part cultivée et le nombre de bêtes.

## Pratiques agricoles de la tourbière, du marais et de la montagne : `agraire-eau.js` (29 décembre 2026)

Même façade, mêmes états, mêmes règles que la section précédente : `SylveScene.pratique(milieu, etat)` et `SylveScene.geste(milieu, nom)`. **Aucune ligne de `scene3.js` ne change** : le fichier enveloppe `G.agraire`. La scène parle à un seul objet (`r.agr`), qui crée au besoin les terres (`agraire.js`) et les eaux (ce fichier) et leur répartit les appels selon le milieu. `SylveScene.pratique` rend maintenant `true` pour six milieux.

```js
SylveScene.pratique('tourbiere' | 'marais' | 'montagne', { methode, emprise, saison, betail, amenagements, net })   // ou null pour effacer
//   methode : '<milieu>-trad', '<milieu>-int', '<milieu>-agro' ; null : seuls les aménagements se montrent
//   amenagements : ['fosses'] (tourbière), ['recul'] (marais), ['chiens', 'reboisement'] (montagne) ; mêmes clés que les fiches
SylveScene.geste(milieu, nom)   // false si la méthode ou la saison ne convient pas
//   tourbiere : 'drainage' (int), 'roseau' (agro, saison 3) ; marais : 'digue' (int), 'repli' (trad, agro) ; montagne : 'montee' (saison 1), 'descente' (saison 2)
```

| Milieu | Traditionnelle | Intensive | Agroécologique |
|---|---|---|---|
| Tourbière | tranchées d'extraction, front de taille, briques qui sèchent l'été et l'automne ; tranchées noyées l'hiver | fossés droits, rangs sur sol noir, une bande en pâture, quelques vaches ; l'eau de la tourbière baisse | bandes de roseau, de massette et de sphaigne séparées par des rigoles pleines ; roseau coupé et botté l'hiver |
| Marais | brebis sur l'herbu ras, clôture côté terre, abri de repli | digue de mer, portes à clapet, champs de céréales entre des fossés | petit troupeau dans un secteur sur quatre, filets mobiles, herbe haute ailleurs |
| Montagne | troupeau groupé près d'une cabane, deux chiens de conduite | grand troupeau dispersé, sentes le long des courbes de niveau, plages de terre nue | quatre quartiers de hauteurs différentes, fils, cabane, abreuvoir |

| Aménagement | Ce qui se voit |
|---|---|
| `fosses` | barrages de planches dans les fossés ou les tranchées, eau haute derrière, nappe remontée ; sans méthode, les anciens fossés seuls |
| `recul` | digue neuve plus haut dans les terres, restes bas et ouverts de l'ancienne, herbe salée et salicorne entre les deux ; le polder ne garde que l'intérieur |
| `chiens` | parc de filets et, l'été, deux chiens clairs |
| `reboisement` | jeunes conifères sur les courbes de niveau et petits barrages de rondins ; ce versant sort du pâturage |

- **Places** : aucune coordonnée n'est écrite. Une grille lit `biomeAt`, `sdBox`, `rive`, `dChenal`, `height` ; la digue suit une ligne d'égale avancée vers l'étang, la cabane et le parc cherchent le replat le plus doux. Essayé avec `G.ECH` à 1,4 et à 2 (et `g.hm`, hauteur de la montagne agrandie, absent = 1). La distance au bord est lissée : les parcelles n'ont pas de marches d'escalier.
- **Montagne** : l'alpage est peint sur le bas du versant, par-dessus la roche, jusqu'à une altitude fixe du plan ; les sapins du joueur y sont dessinés petits (ni retirés ni déplacés). Rien ne s'y montre tant que `terrain.mtK` est sous 1 ou que l'orogenèse est en scène. Le troupeau n'est là qu'en saison 1.
- **Bêtes** : modèles de `agraire.js` (`G.agraire.formes`), matériaux recopiés avec un attribut de plus, `iS`, la pente sous la bête : le corps reste presque d'aplomb et chaque patte va jusqu'au sol. `libre` écarte l'eau, les gouilles, les chenaux, les fossés, les digues, le chemin, les rochers, les fortes pentes, les sapins, les objets et les filets.
- **Gestes à pied** (`montee`, `descente`, `repli`) : pas d'engin ; les bêtes suivent en file un chemin calculé de proche en proche sur la grille. Elles peuvent alors se serrer et passer entre les jeunes arbres.
- **Dessin** : un seul maillage pour les objets des trois milieux (attributs `aBase` et `aX` = milieu et eau ; les plans d'eau ont une rugosité faible), un index réduit pour leurs ombres, un maillage bref pour ce qui s'en va. L'ombre d'une bête est une forme de 56 triangles au plus.
- **Sol** : second motif, dans la variante `AGREAU`, lue seulement à l'intérieur de `AGRAIRE`. `r.eau.peatT` est réglé par la méthode de la tourbière et rendu à 1 quand la pratique est effacée.

Coût mesuré, trois milieux ensemble, neuf milieux ouverts, 80 pieds par plante, au pire des saisons, aménagements compris :

| Qualité | Triangles ajoutés (échelle 1,4 / 2) | Appels ajoutés | Plafond fixé |
|---|---:|---:|---:|
| 0 (et WebGL 1) | 3 976 / 4 158 | 3 ; 4 pendant une transition | 4 500 et 4 |
| 1 | 10 328 / 11 488 | 6 ; 7 pendant une transition | 18 000 et 9 |
| 2 | 11 936 / 12 972 | 6 ; 7 pendant une transition | 18 000 et 9 |

Un engin ajoute 1 appel en qualité 0 et 2 au-dessus. Sans pratique, l'image et les comptages sont identiques à ceux d'avant, y compris après une pratique posée puis effacée.

**Limites** : un geste d'ici et un geste d'`agraire.js` peuvent jouer en même temps (deux engins). La marée ne monte pas pendant le repli. Les objets ne se reflètent pas dans la mare. `agraire-eau.js` dépend de `G.agraire.formes` (`vache`, `mouton`, `engin('pelle')`), de leurs attributs `aM` et `aOs`, et de `G.agraireSol`.

## Pratiques du bois : bocage, forêt, ripisylve (29 décembre 2026)

Même façade, même contrat, même mémoire que ci-dessus ; le code est dans `agraire-bois.js`. Principe : **la méthode se lit dans la taille des arbres.** Un pied coupé devient un rejet (12 à 35 % de sa taille) ; il n'est ni retiré, ni déplacé, ni reteint, et `counts()` ne change pas.

```js
SylveScene.pratique(milieu, etat)   // milieu : 'bocage', 'foret', 'ripisylve'
//   methode : 'bocage-trad|int|agro', 'foret-trad|int|agro', 'ripisylve-trad|int|agro'
//   emprise : 0 à 1, plafonnée à 0,77 ; saison : 0 à 3, même ordre que SylveScene.saison ; les coupes sont montrées en hiver (3), puis repoussent
//   betail : accepté et ignoré (la glandée n'est pas modélisée)
//   amenagements : 'talus' (bocage), 'couloirs' et 'boismort' (forêt), 'seuil' (ripisylve : le seuil est EFFACÉ, ses pierres sont sur la rive)
SylveScene.geste(milieu, nom)
//   'coupe' (les trois milieux, toutes méthodes), 'plessage' (bocage-trad), 'plantation' (foret-int, saison autre que l'hiver),
//   'effacement' (ripisylve, avec l'aménagement 'seuil', même sans méthode : le seuil n'apparaît qu'au début du geste)
```

| Milieu | Traditionnelle | Intensive | Agroécologique |
|---|---|---|---|
| Bocage | têtards au-dessus d'une haie basse et plessée, un sur deux taillé en hiver, fagots, bûches | toute la haie coupée, sol nu, souches, grands tas de plaquettes | tronçons de quatre âges, un seul coupé, petit tas de plaquettes |
| Forêt | cinq quartiers de taillis d'âges différents, grands arbres réservés cerclés de clair, stères, meule de charbonnier (hiver, printemps) | parterre nu, traces d'engins partout, grumes, puis plants en gaines ; à côté, une plantation plus âgée en rangs | arbres de toutes tailles, petites trouées, quelques troncs au sol |
| Ripisylve | saules têtards, bottes d'osier dans un bassin (brunes en hiver, claires au printemps) | peupliers en lignes, herbe rase, un rang coupé puis replanté | bande continue en bouquets d'âges mêlés, un bouquet coupé |

- **Ordre des appels** : `pratique` avec la nouvelle saison, puis `geste`. Le geste remet le milieu dans son état d'avant, puis le change derrière l'engin, en 5 à 9 s. Un seul geste du bois à la fois : un nouveau remplace le précédent (`agraire.js`, lui, les met en file). Un geste de chaque module peut jouer en même temps : au jeu de n'en demander qu'un. En qualité 0, le résultat apparaît sans engin.
- **Sol** : le module complète `G.agraireSol` (greffe du matériau du sol) d'un bloc `AGRBOIS` et de sa propre texture ; `agraire.js` et `terrain.js` ne sont pas modifiés. Il se charge donc après `agraire.js` et avant la création du premier monde. La composition passe en variante `AGRAIRE` dès qu'un des deux modules est actif.
- **Objets** : un seul maillage pour les trois milieux, refait quand l'un d'eux change (`souder`). **Houppiers** (têtards, plants, peupliers, haie sur talus) : modèles de la flore instanciés, avec leur silhouette d'ombre ; ils lisent l'usure comme les autres arbres.
- **Emprise** : dans la parcelle, elle gagne depuis le bout dégagé et laisse intacte la part masquée par la montagne. Aucune position monde n'est écrite : tout vient de `G.geo` et `G.ECH` (essayé à 1,4 et à 2).
- **Oiseaux perchés** : l'arbre qui porte un oiseau garde sa taille, et ses autres perchoirs sont limités aux arbres restés hauts. Un grand arbre isolé peut donc rester dans une coupe.
- **Essais** : `essais/pratiques-bois.html` ; `SylveGfx.debug.bois()` rend l'état affiché.

**Coût** : jamais appelée ou remise à `null`, rien n'existe et l'image est identique pixel pour pixel. Ajouts nets mesurés pour les trois milieux ensemble (emprise 1, tous les aménagements, neuf milieux, 80 pieds achetés par plante, `G.ECH` = 1,4) :

| Qualité | Au repos, au pire | Pendant un geste, au pire | Changement des trois milieux à la fois (1,5 s) |
|---|---|---|---|
| 0 (et WebGL 1) | 3 882 triangles, 3 appels | 3 982 triangles, 5 appels | 4 336 triangles, 3 appels |
| 1 | 16 720 triangles, 9 appels | 17 360 triangles, 14 appels | 19 510 triangles, 9 appels |
| 2 | 14 362 triangles, 9 appels | 15 002 triangles, 14 appels | 15 744 triangles, 9 appels |

Le module lui-même ne dessine jamais plus de 9 appels ; les autres viennent des plantes, réparties sur davantage de niveaux de détail quand une coupe dégage la vue. À `G.ECH` = 2, compter environ 1 000 triangles de plus en qualité 1.

**Limites** : vue de loin, une forêt ou une ripisylve agroécologique ressemble beaucoup à un milieu sans pratique ; les anneaux des arbres réservés et les distances aux grands arbres sont calculés à la pose de la pratique, pas à chaque achat ; en visite, une seule rangée de haies (la plus proche) porte les tas et la machine.

### Les neuf milieux en culture ensemble (31 décembre 2026)

- **File** (`filePratiques`) : le bois passe par la même file que les autres milieux, après eux ; seul, il n'a pas besoin des variantes `AGRAIRE`.
- **Place** (`PLACE_PRAT`, `scene3.js`) : en qualités 0 et 1, chaque milieu du bois ou de l'eau en culture retire un peu d'herbe de fond et rapproche les arbres très simplifiés. Sans eux, rien ne change.

Mesures : neuf milieux en culture, tous les aménagements, hameau de niveau 6, 80 pieds achetés par plante, 1280 × 720, au pire des saisons, gestes et chantier du hameau compris.

| Qualité | Sans la place | Avec | Plafond |
|---|---:|---:|---:|
| 0 | 133 846 | 123 987 | 125 000 |
| 1 | 312 505 | 297 525 au repos ; un geste ajoute environ 2 000 | 300 000 |
| 2 | 383 562 | inchangé | 400 000 |

La même parcelle sans pratique pèse déjà environ 122 000 triangles en qualité 0. `tests/neuf-milieux.js` contrôle le plafond de la qualité 0.

## Le hameau : `SylveScene.hameau` (30 décembre 2026)

Principe : **le joueur a accueilli des gens, il doit les voir.** Le hameau s'installe dans la plaine, devant la parcelle, le long du chemin qui en sort. Il est dehors : il ne prend la place d'aucun milieu ni d'aucune plante. Murs clairs, toits de tuile ou de chaume, sans région ni époque précises.

```js
SylveScene.hameau({ niveau, saison, nuit, vitalite, sommeil, net })   // -> true, ou false sans hameau.js
//   niveau : 0 rien ; 1 : 2 maisons, un potager ; 2 : 5 maisons, une grange, un puits ; 3 : 9 maisons, un four, une place pavée ; 4 à 6 : 11, 14, 17 maisons (prévus, hors budget mesuré)
//   saison : 0 à 3 (même ordre que SylveScene.saison) ; absente : celle du ciel. Elle règle la fumée (hiver, un peu l'automne et le printemps) et le monde dehors
//   nuit : 0 à 1 ; absente : celle du ciel (à laisser absente en jeu)
//   vitalite : 0 à 1 (1 par défaut) : fenêtres éclairées, fumée, habitants dehors, vert des potagers
//   sommeil : true = volets tirés, presque plus de fumée ni de lumière, potagers fanés, un habitant au plus
//   net : true = sans chantier (au chargement)
```

- **Mémoire** : chaque appel remplace tout l'état. Le moteur ne lit pas la partie. Un seul point d'envoi dans le jeu : `hameauEnvoi()` (`js/jeu/domaine.js`), aux mêmes moments que les pratiques. Sans 3D, `scene3('hameau', …)` ne fait rien.
- **Changement de niveau** : chaque palier a son avancée (`uP[n]`, de 0 à 1), montée en 6,5 s et défaite en 2,4 s. Murs, puis toits, puis petites choses, derrière des échafaudages et un peu de poussière ; tout est calculé dans le shader. Un nouvel appel en cours de chantier repart de l'avancée du moment : rien ne saute. `maj` ne rend vrai que pendant un chantier ; le reste du temps, les habitants et la fumée suivent la cadence d'ambiance.
- **Places** : le plan (`MAISONS`, `NOEUDS`, `CHEM`…) est donné autour d'un centre tiré de `geo.POND`, `geo.DP` et `geo.ech` ; le chemin part de `geo.PATH[0]`. Les distances entre maisons ne suivent pas `ECH`.
- **Habitants** : 12 au plus au niveau 3 (7 en qualité 0), sur un petit graphe de chemins (`NOEUDS`, `LIENS`) : seuils, puits, potager, place, bord de la friche et de la prairie. Une façade qui tourne le dos au chemin est contournée (`tour`). La nuit et l'hiver, ils rentrent. Une maison déplacée demande de revérifier qu'aucun trajet ne la traverse.
- **Dessin** : un maillage bâti (et son ombre), un pour les chemins et les cours, un maillage instancié d'habitants (et son ombre), un de fumée. L'index du bâti ne contient que les niveaux présents. Les arbres du verger sont pris dans ceux du décor (`decor.hameau`), qui efface aussi les touffes de la lisière sous les maisons.
- **Caméra** : à partir du niveau 1, la vue d'accueil recule un peu et vise plus près (`HAM_VUE`, `scene3.js`), sur ordinateur comme sur téléphone, et le cadre des ombres s'élargit. Au niveau 0, le cadrage est celui d'avant.
- **Niveau 0, ou jamais appelé** : rien n'est créé, image et coût identiques, y compris après un hameau posé puis retiré.
- **« Moins d'animations »** : changement immédiat, habitants immobiles, fumée figée.
- `SylveGfx.debug.hameau()` rend l'avancée des paliers, les habitants et les triangles.

Coût mesuré, neuf milieux, 80 pieds par plante, vue d'accueil 1280 × 720, ombres comprises, au pire des saisons :

| Qualité | Niveau 1 | Niveau 2 | Niveau 3 | Pendant le chantier du niveau 3 | Plafond fixé (niveau 3) |
|---|---:|---:|---:|---:|---:|
| 0 (et WebGL 1) | + 688 / 3 | + 1 479 / 3 | + 2 437 / 3 | + 3 188 / 3 | 2 500 / 3 |
| 1 | + 2 180 / 6 | + 4 352 / 6 | + 7 546 / 6 | + 7 860 / 6 | 9 000 / 6 |
| 2 | + 2 120 / 6 | + 4 072 / 6 | + 7 126 / 6 | + 7 508 / 6 | 9 000 / 6 |

**Limites** : pas de fumée ni d'ombre en qualité 0 ; les habitants se croisent sans s'éviter ; le hameau ne se clique pas (le clic le traverse) ; les maisons des niveaux 4 à 6 sont placées avec les ouvrages (voir la section suivante).

## Les ouvrages et les niveaux du hameau : `ouvrages.js`, `niveaux.js` (31 décembre 2026, FERMÉ)

Interrupteurs fermés (`DOMAINE.version` 1, `FONCIER.ouvert` 0), rien de cette section n'est appelé : rien n'est créé, l'image est la même au pixel près.

```js
SylveScene.ouvrages(liste, { net, kraken })      // -> true, ou false sans ouvrages.js. liste : { id: nombre } ou [id | { id, n, lieu }] ; elle remplace la précédente. null : tout se défait
//   lieu : pour la saline, la parcelle qui la porte ('A5' ou 'B1') ; kraken : le joueur suit la piste du Kraken
SylveScene.niveau(n, etape, { net, age, rameau }) // ce que le niveau n laisse, et l'étape (0 à 3) du chantier du niveau n + 1. null : rien. À appeler avec hameau(), qui garde les maisons
//   age : 0,3 à 1, taille de l'alignement ; rameau : la halle vient d'être levée
SylveScene.sceneNiveau(n, { net, fin })          // -> true si la mise en scène du niveau n (1 à 6) part ; le hameau doit être au moins à ce niveau. mytheStop() l'arrête ; fin({ id, passe })
```

- **Un maillage, une matière.** Tout le bâti est fondu en un maillage (un appel, deux avec les ombres), dans la matière du hameau. Il est refait quand la liste change, jamais à chaque image. Les mouvements sont dans le shader, choisis par `aX.z` : 8 roue et lame, 9 barque à quai, 10 foyer, 11 bateau en route, 12 cloche, 14 eau. Un sillage et l'ombre sous l'eau s'ajoutent le temps d'une sortie.
- **Apparition** 6,5 s, **retrait** 2,4 s. `uP` a sept cases : 1 = bâti, 2 à 5 = chantiers (quatre à la fois, les autres attendent), 6 = mises en scène.
- **Places** (`PLACES`) : une par ouvrage, écrite, donc indépendante de l'ordre des achats. `tests/ouvrages.js` contrôle les chevauchements, les chemins, l'eau, les parcelles et les trajets des habitants. Six ouvrages sont par nature dans un milieu (`milieu`) : ils attendent qu'il soit ouvert ; les plantes s'effacent dessous (`ouv.dedans`) mais comptent toujours. `degage` écarte aussi les arbres qui cacheraient l'ouvrage. `exception` dit ce que l'emprise touche exprès.
- **Seconde rivière** : les places gardent 1,85 unité au moins entre un bâtiment et l'axe de `riviere2` ; le lavoir, l'oseraie, l'abreuvoir et le pont sont au bord exprès. Les hauteurs sont lues dans le relief à la construction : après un changement de relief, rappeler `ouvrages`.
- **Bateaux** : premier départ au bout de 45 s, puis toutes les cinq à huit minutes ; à quai l'hiver et en « moins d'animations ». L'ombre : une sortie sur vingt, seulement avec `kraken`.
- **Caméra** : à partir du niveau 4, la vue d'accueil recule (`HAM_VUE4`). Les bornes du joueur s'étendent aux ouvrages bâtis (`bornes`).
- **Mises en scène** : `SylveMythes.niveau1` à `niveau6`, dans le cadre des cinématiques. Le village y est ramené au niveau de la scène (`ham.scene({ niveau })`), même si on la revoit plus tard. La variante `SCENE` des shaders du hameau (fenêtres allumées une à une, potager qui verdit) n'existe que pendant les scènes 1, 2 et 6. `fondu` (facultatif) règle la durée du passage de la lumière.
- **Place dans le budget** (`placeBati`, `scene3.js`) : en qualité 0, ce que le bâti pèse est retiré à l'herbe de fond, 9 000 triangles au plus. Les maisons des niveaux 4 à 6 y sont allégées.
- **Essais** : `essais/ouvrages.html` ; `SylveGfx.debug.bati()`.

Mesures (neuf milieux cultivés, 80 pieds, niveau 6, les quinze ouvrages les plus lourds, un bateau en route, 1280 × 720 en qualité 1 et 1280 × 800 en qualité 0) : voir `tests/ouvrages.js`, qui contrôle les plafonds.

| Qualité | Au pire des saisons | Au pire des six scènes | Bâti | Plafond |
|---|---:|---:|---:|---:|
| 0 | 117 198 | 120 051 | 2 962 | 125 000 |
| 1 | 284 636 | 285 004 | 6 017 | 300 000 |
| 2 | 372 470 | 389 614 | 6 017 | 400 000 |

### Le pays autour (même date)

- **Champs, haies, chemins** (`campagne`, `champDe` dans `decor.js`) : peints dans la carte du pays ou ajoutés aux arbres lointains ; aucun appel de plus. Hasard à part : le reste du décor garde ses places. Le premier chemin est celui du hameau.
- **Prairie intensive** : verts moins saturés, et un ourlet d'herbe haute, de largeur irrégulière, au bord de toute parcelle de prairie (`ourlet`, `agraire.js`). La seconde parcelle, derrière la haie, ne commence que quand la première, devant, est pleine.
- **Reflet du soleil** : plafonné et brisé par les vagues (`decor.js`) ; ce n'est plus une nappe blanche.
- **Après une observation** (`focus` puis `halo`), la caméra revient à sa vue d'avant au bout de 5 s ; un geste, une touche ou un autre vol l'annule. Sans transition en « moins d'animations ».
- **Orogenèse** : les poses 1 à 3 du rail sont plus hautes, pour voir le pied du massif par-dessus la haie.

### Étaler les à-coups (même date)

- **Naissance de la montagne** (`releverMontagne`, `terrain.js`) : à chaque pas, seuls les sommets que la montagne déplace sont recalculés et repeints, usure comprise, avec les normales autour d'eux. Le résultat est celui de `relever()`, sommet pour sommet ; `relever()` reste utilisé pour la restauration des milieux. L'usure du versant est suivie à chaque pas plutôt qu'à la fin : la couleur ne saute pas.
- **Mise en culture à vue** (`filePratiques`, `scene3.js`) : `SylveScene.pratique` sans `net` met le milieu en file. Quatre familles de shaders sont d'abord préparées, une toutes les trois images (sol, plantes, herbe, composition ; sans culture, l'image ne change pas), puis un milieu est posé par image. La transition commence donc une douzaine d'images plus tard la première fois. `geste` fait passer son milieu tout de suite ; un changement de monde vide la file. `net` et « moins d'animations » posent tout d'un coup, comme avant. `SylveGfx.debug.agraire()` peut donc rendre `null` pendant quelques images après un appel.

## Les parcelles et la seconde rivière : `SylveScene.foncier` (31 décembre 2026)

```js
SylveScene.foncier({ parcelles: { D3: { b, pret, travail, usure } } })  // -> true si le pays peut les montrer
SylveScene.versParcelle(id)                                             // -> true si la caméra part ; achetée ou non
// b : milieu ; pret : false pendant le chantier ; travail : part travaillée, 0 à 1 ; usure : 0 (bon) à 1 (mauvais)
```

- **Rien n'existe avant le premier appel**, que le jeu ne fait que foncier ouvert (`foncEnvoi`, `js/jeu/foncier.js`). `decor.js` expose seulement ses tableaux (`r.decor.pays`). Chaque appel remplace tout l'état ; un état identique ne refait rien.
- **Une parcelle n'ajoute pas de sol.** `parcelles.js` repeint la carte du pays à la couleur du milieu (friche pour ce qui est à vendre, terre remuée pendant le chantier), change la saison des sommets concernés, retire les arbres du pays et sème les siens dans le même maillage (deux triangles chacun). Les roseaux ont leur photo, dans la case restée libre de la planche, prise au premier besoin.
- **Deux maillages en plus** : l'eau (rivière et mares) et la pierre (berges, bornes aux angles, gués). La rivière suit `SYLVE.foncier.riviere2` ; ses points montent de l'étang vers la source, donc l'eau ne remonte jamais. Le décor est abaissé à moins de 4,5 unités de son axe, dans le maillage seulement : `terrain.hauteur` et `g.height` ne changent pas.
- **Haies de limite** : des arbustes du décor, une seule haie par côté commun ; aucune dans le sel ni sur la roche.
- **La parcelle regardée de près** (qualités 1 et 2, à moins de 46 unités) reçoit trois ou quatre espèces de la flore, en modèles légers. Une seule à la fois, libérée quand on s'éloigne. Rien en qualité 0.
- **Caméra** : elle peut se poser sur les terres achetées et sur la dernière montrée ; « Recentrer » oublie cette dernière.
- `counts()`, le placement, le clic et la carte du domaine ne changent pas. Les parcelles ne portent pas d'ombre calculée : elle est peinte.
- **Mesures** (quatorze parcelles, neuf milieux en culture, 80 pieds par plante, niveau 6, été, 1280 × 800 ; triangles / appels) :

  | Qualité | Accueil sans le foncier | Accueil avec | Au pire, sur une parcelle |
  |---|---:|---:|---:|
  | 0 | 114 196 / 98 | 116 230 / 105 | 112 617 / 98 |
  | 1 | 262 849 / 128 | 265 819 / 135 | 258 990 / 139 |
  | 2 | 351 382 / 128 | 354 340 / 135 | 343 972 / 133 |

  Au pire des quatre saisons, qualité 0 : 120 164 triangles (`tests/cadastre.js`, plafond 125 000). `SylveGfx.debug.parcelles()` donne le détail.

## Déplacements des animaux : `mobilite.js` (30 décembre 2026)

Principe : **chaque animal va là où ses mœurs le mènent, et rien d'autre ne change.** Ni l'économie, ni les rencontres, ni le classement ne lisent ce module. Les données (trajets, saisons, présence, sources) sont dans `js/data-mobilite.js`. Sans ce fichier, ou avec la faune de secours, `r.mob` vaut `null` et les animaux restent à leur point de pose.

```js
SylveScene.suivre(id)          // la caméra accompagne l'animal ; suivre(null) arrête. Faux s'il est caché. Rappel : callbacks.suivi(id | null, motif)
SylveScene.suivi()             // identifiant de l'animal suivi, ou null
SylveScene.deplacement(id)     // { milieu, vers, etat, visible, presence } ou null
SylveScene.avanceeSaison(f)    // f() : avancée de la saison, 0 à 1 ; règle la migration de fin d'hiver des amphibiens
```

- **Vie d'un animal** : `sejour` (il vit autour de son point de pose, comme avant), `route`, puis `sejour` ailleurs ; hors saison, `entre` (il disparaît au pied d'une plante, ou dans l'eau), `cache`, `sort`. Le lieu suivant et son chemin sont cherchés pendant le séjour, six secondes avant le départ.
- **Choix** : trajets du milieu présent, de la saison, vers un milieu ouvert, pondérés par `part`, par l'heure et par l'usure du milieu visé (jusqu'à 85 % de passages en moins). Dans le jeu, il fait toujours jour : un marcheur de la nuit voyage alors aussi, mais trois fois moins, et un trajet de nuit d'un animal qui vole ne se fait pas. Si le moteur passe en nuit (`SylveScene.setNight`), c'est un animal du jour qui vole qui ne voyage plus.
- **Carte des passages** : mailles de 0,4 unité, lues seulement quand un chemin les touche. Obstacles : eau (sauf amphibiens), troncs (`TRONCS`, à reporter si `flore.js` change), rochers, objets des champs, milieux fermés. À éviter : cultures hautes, arbres serrés, chemin. Préférés : lisières, et la haie pour le hérisson. Le relevé est refait, une espèce par image, quand une plante, un milieu ou une pratique change.
- **Chemins** : A* étalé (60 mailles ou 0,5 ms par image), lissé, puis écarté des troncs. Un trajet sans passage est abandonné après trois essais, jusqu'au prochain relevé. En vol : altitude au-dessus du relief et de la végétation, pente bornée.
- **Contrat avec `faune.js`** : `a.pret()`, `a.partir(voy)`, `a.arriver(y)`. Entre les deux, `mobilite.js` déplace `objet` ; l'animal reste à son origine, joue l'allure du trajet et écrit sa vitesse dans `voy.v`. `opt.libre(x, z)` refuse les pas d'errance qui mèneraient dans un obstacle. Les pattes des cervidés et de l'avocette se plient dans le shader (`articuler`).
- **Rencontre d'un animal caché** : il sort de son abri, se montre, puis y retourne.
- **Suivi** : tout geste sur l'image, ou une touche hors d'un bouton, l'arrête. L'herbe de fond se couche autour d'un petit marcheur suivi (`ecarterHerbe`).
- **Visite d'un milieu** : mêmes déplacements, sans sortir du milieu. **« Moins d'animations »** : aucun trajet ; l'animal change de lieu au changement de saison.
- **Coût** (neuf milieux, 80 pieds par plante) : aucun triangle ni appel au repos ; tracé du suivi : 1 appel, 254 triangles au plus ; ailes de l'avocette en vol : 2 appels.
- **Essais** : `node tests/mobilite.js` (`DUREE=1200` pour vingt minutes par cas) ; `r.mob.essai` donne la carte et les chemins.

**Limites** : aucun gué ni pont : un cervidé passe de la forêt à la prairie par le pied de la montagne, donc seulement quand elle est ouverte. Une forêt très plantée (80 pieds de chaque arbre) se ferme aux marcheurs. Les petites déclinaisons restent invisibles au-delà de 30 unités, sauf l'animal suivi. L'avocette reste en vue en automne : ses migrations se lisent dans la fiche.

## Saisons (30 décembre 2026)

Principe : **chaque milieu change à sa façon, dans les trois qualités, sans un triangle, un appel ni une recompilation de plus.** Avant, les saisons étaient posées sur l'image finale : absentes en qualité 0, en WebGL 1 et quand la profondeur ne se lit pas, et pareilles partout. Elles sont maintenant dans les matières.

```js
SylveScene.saison(i, net, part)   // i : 0 printemps à 3 hiver ; net : sans transition ; part, facultatif : avancement dans la saison, 0 à 1 (absent : son cœur)
```

- **Calendrier** (`saisons.js`) : `REPERES` traduit saison et avancement en un mois de l'année (4,5 = mi-avril). `ESPECES` et `MILIEUX` donnent, par mois, la hauteur, la teinte, le port couché, les fleurs, les fruits, la part de feuillage tombée, la neige. Chaque ligne porte son degré de certitude ([A], [B], [C]). C'est le seul endroit à retoucher pour changer une date ou une couleur.
- **Transition** : 4 s au changement de saison, par le plus court chemin de l'année ; immédiate en « moins d'animations ». Ensuite le jeu (`seasonTick`) transmet l'avancement par pas de dix secondes : dérive posée d'un coup, trop petite pour se voir, sans remettre le moteur à pleine cadence.
- **Plantes** : une ligne de huit nombres par espèce et par herbe de milieu, dans un seul tampon (`aSaiA`, `aSaiB`, diviseur d'instances énorme : toutes les instances lisent la même ligne). `aPart` donne à chaque sommet sa pièce et son attache : tige, feuille, fleur, fruit, hampe, rameau feuillé (codes en tête du constructeur, `flore.js`). Hors saison, une fleur se replie sur son attache. Un rameau feuillé d'arbre rapetisse puis prend l'image d'un rameau nu (`RAMILLES`, place libre de l'atlas), carte par carte ; près d'une carte nue sur deux se replie, pour une ramure claire et des pixels en moins. Ombres et reflet suivent.
- **Sol** : `aSais` = milieu, part du pays voisin, altitude, prise de la neige. Teinte par milieu, plaques de neige en plaine, limite qui monte et descend sur la montagne et le massif (`uSaiLim`).
- **Reste** : glace mince de la mare et des gouilles (`uGel`), lumière et brume (`ciel.appliquer`), arbres lointains (troisième photo : le feuillu nu), neige sur les toits et les rochers (`enneiger`).
- **Rien d'autre ne bouge** : `counts()`, places, volumes de clic. Un pied dépouillé ou réduit à sa rosette se vise à sa taille d'été.
- **Nouvelle espèce** : une ligne dans `ESPECES`, sinon ses attributs manquent et elle s'affiche noire. Fleurs et fruits sont reconnus au nom de leur cellule (`PIECES`) ; une fleur faite de plusieurs pièces s'entoure de `g.debut(2)` et `g.fin()`.
- **Limites** : les papillons gardent leurs points de pose d'été ; la rivière ne gèle pas ; le niveau de la mare ne baisse pas l'été.
- Essais : `SylveGfx.saisons.mois()` donne la date affichée.

## Cinématiques des animaux mythiques (30 décembre 2026)

Sept animaux mythiques ont chacun une cinématique de 12 à 20 s. Le cadre est dans `js/moteur/mythes.js`, chaque animal dans son fichier `js/moteur/mythe-<id>.js`. **Hors cinématique, rien n'existe** : ni objet, ni matériau, ni appel de dessin.

```js
SylveScene.mythe(id, { net, fin })   // -> true si la cinématique part ; false sinon (id inconnu, visite d'un milieu, orogenèse ou autre cinématique en cours)
SylveScene.mytheStop()               // -> true si une cinématique tournait ; tout est rendu et libéré avant le retour
// net : true = la caméra ne voyage pas, coupe franche à l'arrivée et au départ
// fin({ id, passe }) : appelé une seule fois, après la libération ; passe = true si la cinématique a été interrompue (mytheStop, Échap, changement de monde)
```

**Un animal**, enregistré au chargement du fichier (sans rien créer) :

```js
window.SylveMythes = window.SylveMythes || {};
SylveMythes[id] = {
  duree,                 // secondes, de 12 à 20
  milieu,                // 'foret', 'friche', 'prairie', 'montagne', 'marais', ...
  image,                 // facultatif : k de l'image fixe des mouvements réduits (0,5 par défaut)
  entree, sortie,        // facultatifs : durée du voyage de la caméra depuis la vue du joueur, puis vers elle (1,8 s et 2 s)
  sansFaune,             // facultatif : true = les animaux du jeu ne sont pas dessinés pendant la scène
  creer(ctx) {           // tout se crée ici, à la demande
    return {
      objet,             // Object3D ajouté par le cadre au repère de la parcelle
      maj(t, k, dt),     // t en secondes, k = t / duree, de 0 à 1
      camera(k),         // -> { pos, cible, fov } : Vector3, [x, y, z] ou { x, y, z } ; fov facultatif (42 degrés)
      lumiere(k),        // -> { teinte, force, ciel, ... } ou null, voir ci-dessous
      ecarte(p),         // facultatif : vrai pour un arbre ou un arbuste de ctx.arbres qui gênerait la scène ; il rentre en terre le temps de la cinématique
      liberer()          // facultatif : ce que le cadre ne peut pas trouver seul
    };
  }
};
```

- **Fonction de `k` seulement.** `maj`, `camera` et `lumiere` donnent la même image pour le même `k`, quel que soit le chemin suivi : c'est ce qui rend possibles l'image fixe, les essais (`SylveGfx.mythes.allerA(k)`) et l'interruption à tout moment. Pas de `Math.random` : `ctx.hasard`.
- **Libération** : le cadre parcourt `objet` et libère géométries, matériaux, textures et squelettes. Une ressource partagée avec le jeu se marque `userData.partage = true` sur le maillage.
- **Lumière** : `teinte` = multiplicateur [r, v, b] de la couleur du soleil ; `force` = multiplicateur de son intensité ; `ciel` = un nombre (nuit de 0 à 1), une couleur, ou `{ nuit, bas, haut, voile, halo, brume }` : `bas` et `haut` sont les couleurs linéaires de l'horizon et du zénith, `voile` leur part (0 = ciel du jeu), `halo` la lueur autour du soleil ou de la lune, `brume` le multiplicateur de la densité de brume. S'y ajoutent, tous facultatifs : `ambiance` (multiplicateur de la lumière d'ambiance), `dir` [x, y, z] (direction du soleil), `pluie` (0 à 1), `saison` [printemps, été, automne, hiver], `onde` `{ x, z, k, force, couleur }` (vague de lumière sur le sol, qualités 1 et 2). Le cadre fond le tout à l'entrée et à la sortie.
- **`ctx`** : `G`, `T`, `geo`, `scene` (groupe de la cinématique), `centre` [x, z] du milieu, `q` et `qualite` (0 à 2), `RM`, `portrait` (écran en hauteur), `hasard` (générateur à graine), `sol(x, z)` (relief), `hauteur(x, z)` (relief ou eau), `arbres` (pieds ligneux affichés : `{ x, y, z, r, h }`), `libre(x, z, liste)` (distance au tronc le plus proche, parmi `liste` ou tous), `clairsemer(liste, ecart)` (sous-ensemble espacé), et les aides ci-dessous.

| Aide | Ce qu'elle rend | Appels |
|---|---|---:|
| `particules([{ p, v, t0, vie, taille, c, add, forme, g, tour }])` | bouffées, lueurs, plumes, pétales ; tout est calculé dans le shader depuis `t` ; `.maj(t)` | 1 |
| `onde([{ p, dir, t0, vie, r0, r1, c, ep }])` | anneaux qui s'ouvrent dans l'air | 1 |
| `eclairs([{ de, vers, t0, vie, large, c, branches, pousse }])` | foudre et branches de lumière | 1 |
| `trainees([{ pts, large, c, t0, duree, vie }])` | rubans de lumière posés sur le sol | 1 |
| `lueurs(n)` | n halos déplaçables : `.poser(i, x, y, z, taille, r, v, b)` | 1 |
| `floraison([{ x, z, t0, t1, taille, c, genre }])` | plantes qui sortent de terre et s'ouvrent | 1 |
| `ombre()` | tache d'ombre au sol, en qualité 0 seulement (ailleurs, vraies ombres) | 1 ou 0 |
| `corps()` | sculpture d'un animal : os, tubes, pelage ; un seul maillage à squelette ; `.patte()` pose un pied à une place donnée | 1 et 1 d'ombre |
| `chemin(points)`, `pas(...)`, `courbe(cles)` | trajet mesuré, appuis au sol sans glissement, valeurs clés lissées | 0 |

- **Caméra et lumière rendues** : à chaque image, le cadre rend d'abord les vraies valeurs (caméra, cible, champ, soleil, brume, uniformes), laisse le moteur faire son travail, puis pose les siennes par-dessus. Rien n'est donc à « restaurer » : couper la cinématique, c'est cesser de poser. `mytheStop` peut être appelé à tout moment, même depuis `maj`.
- **Pieds écartés** (`it.ec`, `scene3.js`) : une partie peut compter 80 pieds achetés par espèce ; en forêt, la scène serait alors cachée. `ecarte` n'agit que sur le dessin : `counts()`, les places et les tailles ne changent pas.
- **Mouvements réduits** : une image fixe composée (`image`), sans voyage de caméra, affichée la moitié de la durée (6 s au moins), passable.
- **Qualité automatique** : suspendue pendant la cinématique, pour qu'elle ne laisse pas une définition plus basse.
- **Écran en hauteur** : le cadre élargit le champ et recule la caméra (30 %) ; un animal qui compose lui-même son plan met `portrait: true` dans l'objet rendu par `camera`.
- **Budget, toutes passes comprises** : 40 000 triangles et 12 appels en qualité 2, la moitié des triangles en qualité 1, le quart en qualité 0. Mesuré (triangles / appels, maximum relevé) :

  | Animal | Durée | Qualité 2 | Qualité 1 | Qualité 0 |
  |---|---:|---:|---:|---:|
  | Bête du Gévaudan | 18 s | 26 479 / 7 | 14 752 / 7 | 2 981 / 6 |
  | Dodo | 18 s | 34 093 / 8 | 18 677 / 8 | 6 824 / 7 |
  | Taureau blanc | 18 s | 39 410 / 9 | 19 779 / 9 | 8 479 / 8 |
  | Gaïa | 19,5 s | 34 938 / 6 | 14 886 / 6 | 7 506 / 6 |

- **Qualité 0** : ni saison posée sur l'image, ni vague de lumière au sol ; dans la cinématique de Gaïa, les saisons ne se lisent alors que par le ciel et ce qui tombe (pétales, feuilles, neige).
- **Essais** : `essais/mythes.html` (`?animal=dodo&k=0.5` pour un instant précis). `SylveGfx.mythes` : `etat()`, `allerA(k)`, `fige = true` pour arrêter le temps.

## Kraken, Oiseau de feu, Vouivre (30 décembre 2026)

Trois cinématiques du cadre `mythes.js`, une par fichier : `mythe-kraken.js` (marais, 18 s), `mythe-oiseaufeu.js` (bocage, 18 s), `mythe-vouivre.js` (ripisylve, 19,5 s). `mythe-kraken.js` se charge en premier : il porte aussi les outils communs aux corps souples, `SylveGfx.corpsSouple`.

- **Chaîne et peau.** Une `chaine(n)` est une suite de repères le long d'une courbe ; `courber` la trace par sa courbure (bras du Kraken), `reperer` déduit les repères de points déjà posés. Une `Peau` est un seul maillage dont chaque sommet suit une chaîne (`tube`, `ruban`, `piece`) ; `poser()` recalcule positions et normales sur le processeur. Un animal = un appel de dessin, sans texture ni extension, donc le même en WebGL 1.
- **Suivre le chemin parcouru.** La traîne de l'oiseau et le corps de la Vouivre repassent là où l'avant est passé : la place d'un point se lit sur la trajectoire, à la bonne distance en arrière. Rien n'est simulé ni accumulé, tout reste une fonction de `k`.
- **Autres outils** : `semis` (gouttes et braises prévues d'avance, animées par une horloge), `lueurs` (halos ramenés vers la caméra pour passer devant ce qu'ils entourent, à la différence de `ctx.lueurs`), `nappe` (lumière posée sur le relief), `rail` (caméra et trajets). Les matières additives (`AJOUT`) ne touchent pas à l'alpha de l'image, qui sert aux cultures.
- **Le creux du Kraken** est plus bas que la surface de l'étang, qui écrit sa profondeur. Le sommet du disque d'eau est donc ramené, le long du rayon de la caméra, sur le plan de l'étang : même place à l'écran, profondeur de la surface.
- **Lieux** : l'oiseau se pose sur la plus haute cime de haie près du passage, et les pommes d'or viennent sur les buissons réellement plantés (`ctx.arbres`) ; la Vouivre suit la ligne d'eau de `eau.js` (même formule : à reporter si elle change).
- **Qualité 0** : sans post-traitement, les additions de lumière saturent plus vite ; elles y sont réduites.
- **Essai** : `essais/mythes-b.html` (`?mythe=kraken&k=0.5`).

| Coût maximal en plus (triangles / appels, ombres comprises) | q2 | q1 | q0 |
|---|---:|---:|---:|
| Kraken | 33 007 / 6 | 16 823 / 6 | 6 094 / 6 |
| Oiseau de feu | 14 522 / 6 | 7 626 / 6 | 3 498 / 6 |
| Vouivre | 23 296 / 11 | 13 300 / 11 | 3 304 / 7 |
