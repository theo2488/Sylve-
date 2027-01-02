# Sylve : document de conception

Ce document rassemble toutes les décisions de conception prises jusqu'ici. Les tableaux de chiffres (biomes, plantes, animaux, coûts) sont dans [`matrices.md`](matrices.md), généré depuis le code.

## 1. Le concept

Sylve est un jeu incrémental (type *Cookie Clicker*) jouable dans le navigateur. Le joueur part d'une friche et la transforme, chantier après chantier, en un paysage vivant de neuf milieux.

Le moteur du jeu, ce sont les **services écosystémiques**, dans la classification du *Millennium Ecosystem Assessment* (2005) :

| Famille | Ressource en jeu | Rôle |
|---|---|---|
| Soutien | **Sève** | Monnaie principale, produite en continu par chaque plante et chaque animal |
| Approvisionnement | **Récoltes** | Deuxième monnaie : elle paie les soins et les restaurations (plus les chantiers, voir § 2) |
| Régulation | **Équilibre** (%) | Jauge de stabilité du milieu |
| Culturel | **Émerveillement** | Fréquence et rareté des rencontres (butin), à développer |

Le jeu est **anthropocentré** : chaque nouveau milieu se gagne par une intervention humaine cohérente (semer, creuser, planter, renaturer, réhumidifier). La seule exception est la montagne, que seul le temps géologique peut faire naître.

## 2. La progression : neuf milieux, sept chantiers et une montagne

1. **Friche** (départ).
2. **Prairie fleurie** : *Semer une prairie fleurie*. Des graines tombent en pluie dorée.
3. **Mare** : *Creuser la mare*. Une pelleteuse creuse, un tas de terre grossit, puis l'eau monte.
4. **Bocage et haies** : *Planter une haie*. Les piquets se posent un à un, puis les arbustes poussent.
5. **Forêt tempérée** : *Planter une forêt*. Des manchons protègent les plants, puis les arbres grandissent.
6. **Ripisylve** : *Renaturer la rivière*. Une pelleteuse rouvre le lit, et l'eau avance jusqu'à la mare.
7. **Tourbière** : *Réhumidifier la tourbière*. De petits barrages de bois bouchent les drains.
8. **Marais saumâtre** : *Rouvrir le marais à la mer*. Une pelleteuse perce la digue, la marée remonte les chenaux.
9. **Montagne** : *Le temps long*. C'est une cinématique, pas un chantier.

Le cycle d'un chantier :
1. Une barre suit la **sève récoltée depuis le début de la partie** (`G.total`). Elle ne recule jamais : acheter une plante ne la fait pas baisser.
2. Quand la barre est pleine, le chantier se **lance** d'un clic. Il ne coûte rien (décembre 2026 : avant, il prélevait de la sève et des récoltes, et la barre retombait à chaque achat à la pépinière). Les seuils ont été relevés pour garder la même durée jusqu'à la première montagne. Le savoir « Succession rapide » abaisse le seuil de 30 %.
3. Il dure de 20 à 60 secondes de **travaux**. Pendant ce temps, les engins se voient au travail ; la mare se creuse et la digue s'ouvre dans le relief lui-même.
4. À la fin, une vague de lumière part du chantier, la **terre se restaure** de proche en proche et la transition propre au milieu se joue (l'eau qui monte, la rivière qui coule, les plantes qui poussent).

Les milieux non atteints montrent l'état dont ils partent (`js/moteur/avant.js`). Leurs plantes et animaux sont invisibles et ne se cliquent pas.

| Milieu | Avant les travaux |
|---|---|
| Prairie | Champ labouré |
| Mare | Creux comblé de terre et de gravats |
| Bocage | Haie arrachée : souches, vieux piquets, fil détendu |
| Forêt | Coupe rase, pile de grumes |
| Ripisylve | Rivière redressée entre deux berges de béton |
| Tourbière | Fossés de drainage, briques de tourbe |
| Marais | Polder : digue et pâture sèche |
| Montagne | Simple plaine, sans indice |

Cet état remplace la mer de nuages, qui n'avait de sens que sur l'île (déc. 2026).

## 2 bis. La carte : un gradient d'eau (déc. 2026)

L'île flottante a disparu. La parcelle est posée dans un paysage continu, au bord d'un **étang littoral** relié à la mer par une passe dans les dunes. Le choix de l'étang plutôt que d'un lac vient du marais : sans contact avec la mer, ni eau saumâtre ni carbone bleu.

Les milieux se rangent selon l'eau, du plus sec au plus salé :

| Place | Milieu | Pourquoi là |
|---|---|---|
| En haut | Montagne | Source de la rivière |
| Pente | Forêt | Sol profond et drainé |
| Le long de l'eau douce | Ripisylve | Suit la rivière jusqu'à l'étang |
| Plateau | Friche, prairie, bocage | Terres fraîches, hors d'eau |
| Creux | Mare, puis tourbière | Eau douce qui stagne, côté bas de la parcelle, à l'abri du sel |
| Rive | Marais saumâtre | Seul milieu touché par la marée |

Dans le marais, les plantes suivent la hauteur : salicorne sur la vase basse, obione au bord des chenaux, lilas de mer au-dessus, scirpe côté eau douce.

La parcelle mesure 60 × 44 unités (29 déc. 2026 ; 42 × 31 avant, 30 × 22 au début), soit deux fois plus de surface qu'à l'étape précédente. Tout le plan grandit d'un bloc : agrandir la friche et la prairie plus que les autres aurait changé les arpents, donc les règles. Les champs gagnent autrement : chemin presque inchangé en largeur, haie tenue basse, caméra plus plongeante qui montre la prairie nord derrière elle. **Le nombre de plantes ne change pas** : il règle la production. Elles sont un peu plus grandes et poussent par taches propres à chaque espèce. La montagne grandit aussi en hauteur, et le massif du décor recule d'autant.

C'est un paysage **composé** : une montagne et une tourbière à sphaignes à quelques pas d'une lagune ne se rencontrent guère ainsi. Le jeu rapproche des milieux réels, il ne décrit pas un site.

## 3. La cinématique de la montagne

Avant la cinématique, l'emplacement de la montagne est une plaine. La séquence dure environ 25 secondes. Elle a des bandes noires, un compteur d'années (de « il y a 100 millions d'années » à « Aujourd'hui »), un bouton « Passer » et la touche Échap pour sortir.

| Temps | Récit | 3D |
|---|---|---|
| 0 s | Aucune pelleteuse ne fait naître une montagne : seul le temps géologique en est capable. | La caméra passe en vue rasante. |
| 2,6 s | Deux plaques de la croûte terrestre se rapprochent, de quelques millimètres à quelques centimètres par an. | Deux plaques glissent l'une vers l'autre sous la parcelle. Le jour et la nuit défilent en accéléré, en douceur et sans flash. |
| 8 s | Elles se percutent. Les roches se plissent, se fracturent et se soulèvent. | La montagne se soulève, avec des secousses et de la poussière. |
| 12,5 s | Le relief monte sur des millions d'années, comme les Alpes nées de la rencontre des plaques africaine et eurasienne. | La caméra s'approche du sommet, la neige apparaît. |
| 17 s | Le gel, l'eau et le vent sculptent les pentes. La vie s'installe. | Les plaques s'enfoncent. Les sapins, la myrtille et les fleurs d'altitude poussent. |
| 21 s | Aujourd'hui. | Retour à la vue d'ensemble. |

Si le joueur a demandé moins de mouvement : ni secousses, ni poussière, ni course du soleil : des plans fixes, à la même durée, pour que le texte reste lisible.

## 4. Le système punitif : contre la monoculture

On mesure la concentration avec l'indice de dominance de Simpson, D = Σ pᵢ², calculé sur les plantes des milieux révélés. La **part** d'une espèce, elle, se mesure dans son milieu, en couvert : un arbre ou un arbuste compte pour quatre herbacées. (Mesurée sur toute la parcelle, elle ne dépassait jamais 34 % : aucune pullulation en 120 parties de test.)

- **Bonus de diversité** : la production est multipliée par 1 + min(1/D, 30)/60.
- **Pénalité par espèce** selon sa part dans la parcelle :

| Part de l'espèce | Stade | Effet sur le rendement de l'espèce |
|---|---|---|
| ≤ 50 % | Équilibre | ×1 |
| 50 à 65 % | Vigilance | ×0,85 |
| 65 à 80 % | Stress | ×0,6 |
| > 80 % | Dégradation | ×0,3 |

**Ravageurs** : toutes les 30 s, l'espèce dominante (plus de 50 % du couvert de son milieu, au moins 10 pieds) peut subir une pullulation. Probabilité : (part − 0,5) × 0,6, réduite par la stabilité (Régulation). Effet : production et récoltes de l'espèce ×0,5 pendant 4 min. La pullulation recule d'elle-même si la part de l'espèce retombe sous 45 %. On peut aussi installer des auxiliaires (haies, nichoirs, bandes fleuries) pour 3 min de récoltes.

**Basculement** : une espèce au-delà de 80 % du couvert de son milieu pendant 60 min de jeu actif (jamais hors ligne), avec une alerte à 15, 30 et 45 min. Sous le seuil, le compteur redescend deux fois plus vite. Le milieu de cette espèce produit alors moitié moins jusqu'à sa restauration : 10 min de récoltes et 60 s de travaux.

Précisions du 29 décembre 2026 (corrections du contrôle de la version 0) :

- **Un milieu déjà basculé ne s'annonce plus.** Tant que le milieu de l'espèce dominante est basculé ou en restauration, le compteur reste à zéro : ni alerte « basculera dans… », ni pastille « bascule dans n min ». Après la restauration, le joueur a de nouveau une heure entière. La règle ne regarde toujours que l'espèce la plus dominante de la parcelle : un second milieu au-delà de 80 % ne bascule pas pendant que le premier est basculé (à trancher, voir § 9).
- **Le prix de la restauration suit la production de récoltes du moment** : 600 s × le débit de récoltes, 50 au moins. Il monte donc en été (récoltes +30 %) et baisse pendant une pullulation ou quand la concentration pénalise l'espèce : c'est ce qui le faisait varier du simple au double sous les yeux du joueur. Ce n'est pas une erreur de calcul, c'est la règle « 10 min de récoltes ». L'interface l'écrit désormais ainsi : « Restaurer : 10 min de récoltes (72,2 k) », et la fiche du milieu dit que le prix suit la production. Figer le prix au moment de la bascule serait un changement de règle (§ 9).
- **La fiche d'un milieu basculé le dit** (`ficheBascule`, `js/jeu/fiches.js`) : ce qui s'est passé (une espèce au-delà de 80 % du couvert pendant 60 min, et l'espèce la plus présente aujourd'hui), ce que cela change (production de sève et de récoltes divisée par deux, aspect dégradé), comment le restaurer (prix, durée, varier les plantes), et le bouton « Restaurer ». Pendant la restauration, elle donne le temps restant et une barre. Le ton est factuel : aucun reproche.
- **Un seul paiement par geste.** Avec deux milieux basculés, la pastille d'alerte propose le second dès que le premier est payé : un geste dans la seconde qui suit un paiement est ignoré (`RESTORE_GARDE`), et la pastille est inactive pendant cette seconde.
- **Accords.** Les phrases suivent le genre et le nombre du nom du milieu (`MILIEU_GENRE`, `js/jeu/etat.js`) : « Ripisylve restaurée », « Marais saumâtre restauré », « Bocage et haies ont basculé ».
- **Un message à la fois, mais chacun se lit.** L'emplacement de message est unique ; un message affiché a droit à 4 s avant qu'un autre le remplace, et les suivants attendent dans une file de cinq au plus (`toast`, `js/jeu/tableau.js`).

**Modes** (panneau Compte, modifiables à tout moment) :

| Mode | Ravageurs | Basculement | Mort de plantes |
|---|---|---|---|
| Paisible | non | non | non |
| Équilibré (défaut) | oui | oui | non |
| Exigeant | oui | oui | un plant acheté de l'espèce touchée meurt chaque minute de pullulation |

**Paisible veut dire : aucune pénalité en cours** (décision du 29 décembre 2026). Passer en Paisible, ou charger une partie Paisible, fait disparaître la pullulation en cours (déjà le cas) et **restaure sans coût tout milieu basculé** : sa production redevient normale et son aspect dégradé s'efface. Revenir ensuite à un autre mode ne le fait pas rebasculer : le compteur repart de zéro. Avant, le mode empêchait seulement une nouvelle bascule, et un milieu basculé restait jauni, à moitié de sa production, avec son bouton « Restaurer ». Le nombre de Basculements du cycle (`G.agr.m.*.basc`) n'est pas effacé : le bilan écologique garde la trace de ce qui est arrivé.

**Retiré** : la surfréquentation.

## 5. Le butin et la psychologie de la récompense (à développer)

| Principe | Application |
|---|---|
| Erreur de prédiction de la récompense (Schultz, Dayan et Montague, 1997) | Mise en scène graduée des raretés |
| Renforcement à ratio variable (Skinner) | Rencontres à intervalle et rareté aléatoires |
| « Vouloir » ≠ « aimer » (Berridge et Robinson) | Une collection belle et utile, pas seulement compulsive |
| Gradient d'objectif (Kivetz et al., 2006) | Barres de progression vers l'achat et vers le chantier |
| Effet Zeigarnik | Espèces inconnues visibles dans l'herbier |
| Autodétermination (Deci et Ryan) | Choix des achats, chantiers maîtrisables, classement |

**Garde-fous** :
- aucun argent réel ;
- probabilités affichées ;
- compteur de pitié : un objet Rare ou mieux est garanti en 40 rencontres au plus ;
- pas de « presque gagné » truqué ;
- pas de punition à l'absence ;
- rappel de pause après 2 h, désactivable (prévu, pas encore dans le jeu).

Raretés : Commune 70 % ●, Peu commune 22 % ◆, Rare 6,5 % ★, Épique 1,3 % ⬢, Légendaire 0,2 % ✿.

## 6. L'économie

Les valeurs sont dans [`js/economy.js`](../js/economy.js) :
- rendement d'un objet = max(S, 0,5) × palier du biome, en sève par minute ;
- paliers : friche 0,1 · prairie 0,3 · mare 1 · bocage 3 · forêt 8 · ripisylve 20 · tourbière 50 · marais 100 · montagne 200 ;
- prix du premier achat = rendement × 12 ; chaque achat suivant coûte 15 % de plus.

Durée de vie mesurée par `node tools/parties.js` (120 parties, dix profils de joueurs, rencontres et absences comprises), 28 décembre 2026 :

| Profil | Montagne | Montagne, arbre et 23 animaux | En jours |
|---|---|---|---|
| Petites pauses | 1 h 28 | 3 h 27 | 6 |
| Marathonien | 1 h 31 | 2 h 43 | 0,3 |
| Régulier | 3 h 00 | 7 h 45 | 7 |
| Week-end | 4 h 00 | 5 h 25 | 15 |

Depuis que les chantiers ne coûtent plus rien, les cycles qui suivent un Renouveau rouvrent les milieux plus vite (les récoltes ne les freinent plus).

### Une seule écriture de la production (28 déc. 2026)

La production (sève, récoltes, Émerveillement, Équilibre) était écrite trois fois : dans le jeu, dans `tools/parties.js` et dans `tools/simulate.js`. Elle ne l'est plus qu'une fois, dans `js/economy.js` :

- `prodCatalogue(plantes, animaux)` prépare le catalogue, une fois par programme ;
- `prodSante(catalogue, partie)` rend la diversité (nombre effectif d'espèces, plus forte part, part de chaque plante, bonus) ;
- `production(catalogue, partie, facteurs, options)` rend S, A, C par seconde, R, les bonus permanents, la diversité, et le détail par milieu (par espèce avec l'option `detail`).

Ces fonctions sont pures : elles ne lisent ni la partie en cours, ni la page, ni l'horloge, ni le hasard. Dans la description de la partie, deux champs sont obligatoires (`milieux`, `presents`) ; les autres sont facultatifs et valent « rien » quand ils manquent.

**Ce que « une seule écriture » garantit, exactement.** Le résultat est identique à celui du code d'avant, au dernier chiffre près, **pour un état valide** : des nombres de pieds et des bonus finis et positifs, ce que rendent `migrate()` et la scène. Pour un état invalide (Humus ou collection absents ou NaN, nombre de pieds non numérique), les deux versions ne rendent pas la même chose, et aucune des deux n'est juste : ces états n'existent pas en jeu.

**La fiche et la pépinière lisent le même calcul** (29 déc. 2026). La fiche d'une espèce (« Dans ta parcelle ») et le « Meilleur choix » de la pépinière recalculaient un rendement avec leur propre formule, qui ignorait le ravageur, le milieu basculé, les savoirs de milieu, les effets temporaires et les bonus permanents. Elles lisent désormais `production()` avec l'option `detail` (`prodDetail()`, `js/jeu/etat.js`) : `parEspece[espèce].S` pour la fiche, `Su` (sève d'un pied effectif, tout compris) pour le « Meilleur choix ». Le chiffre de la fiche est ce que l'espèce apporte réellement à la sève par minute : la somme des fiches fait le total du tableau de bord. Chaque programme décrit sa partie sous une forme neutre (milieux ouverts, pieds présents et achetés, savoirs, ravageur, milieux basculés, effets temporaires, saison, Humus, Terreau, collection ; le détail est en tête du code) et appelle le calcul. `rates()` et `health()` (`js/jeu/etat.js`), `calc()` (`tools/parties.js`) et `rates()` (`tools/simulate.js`) ne sont plus que ces descriptions. Le mode de jeu n'entre pas dans le calcul : il décide seulement s'il peut y avoir un ravageur ou un milieu basculé.

**Facteurs par milieu (point d'accroche de la phase agraire).** Le troisième argument de `production()` est facultatif :

```js
{ seve: { marais: 1.35 }, recoltes: { prairie: .9 }, emerveillement: {}, regulation: {} }
```

Chaque facteur multiplie, pour toutes les espèces du milieu, la sève, les récoltes, l'Émerveillement ou le poids du milieu dans l'Équilibre, à côté du facteur de milieu basculé. Tout ce qui manque vaut 1. **Chaque facteur est contrôlé** (`prodFacteur`) : seul un nombre fini de 0 à 100 (`FACTEUR_MAX`) est pris tel quel ; une valeur absente, non numérique (un texte comme « 2 », un objet), non finie ou négative vaut 1, et au-dessus de 100 elle vaut 100. Le plafond est très au-dessus de tout effet prévu (le plus fort du jeu, la pluie d'été, vaut 5) : il sert seulement à ce qu'une erreur d'appel ne produise ni sève négative, ni NaN que `migrate()` remettrait à zéro au rechargement. Sans cet argument, le résultat est celui d'avant, au dernier chiffre près, pour un état valide. Depuis le 29 décembre 2026, `rates()` et `prodDetail()` y passent le facteur de sève de chaque milieu (`domFacteurs`), et `null` tant que le hameau n'est pas accueilli ou quand le domaine dort.

**Écarts volontaires des simulateurs, reproduits tels quels et nommés dans le code** (à trancher, aucun n'a été corrigé) :

| Outil | Écart avec le jeu | Où il est nommé |
|---|---|---|
| `tools/parties.js` | Les animaux ignorent les savoirs de milieu (« humus_vivant », « haies ») et le milieu basculé ; le jeu les leur applique. Environ 3 % de sève d'écart au plus sur les parties tirées par le contrôle. | option `animauxHorsMilieu` de `production()`, constante `ECARTS` |
| `tools/parties.js` | Pieds présents aux valeurs nominales (le jeu lit la scène, où le placement peut en perdre) ; un seul milieu basculé à la fois (le jeu en garde plusieurs). | `decrire()` |
| `tools/parties.js` | La pluie d'été donne la sève d'un coup (60 s × 4) au lieu d'un effet ×5 pendant 60 s : elle ne se multiplie pas avec les effets des animaux en cours. | hors du calcul de production (boucle de la partie) |
| `tools/simulate.js` | Ni savoirs, ni rencontres, ni ravageur, ni milieu basculé, ni saison (les récoltes d'été ne sont pas majorées), ni Renouveau ; ni Émerveillement ni Équilibre. | constante `SIMPLIFICATIONS` |

**Contrôle de parité.** `node tools/parite.js` tire 600 parties d'une graine fixe et vérifie, bit pour bit, que les trois adaptateurs rendent ce que rend le calcul appelé directement, que `parties.js` et `simulate.js` rendent ce que rend le jeu dès que leurs écarts nommés ne jouent pas, que le calcul rend toujours ce que rendait la règle d'avant l'unification (recopiée dans l'outil : à retoucher seulement quand la règle change exprès), et que les facteurs par milieu valent 1 par défaut et sont bornés. Il sort en erreur au premier écart, en nommant la partie et la grandeur. Il tourne en une seconde, sans navigateur.

**Référence figée** (29 déc. 2026). La règle recopiée dans l'outil lit les constantes dans `js/economy.js` : elle voit une faute de structure, pas un changement de valeur (`EMERV_K` de 0,3 à 0,31 passait sans écart). L'outil compare donc aussi S, A, C et R de 60 parties variées à `tools/parite-reference.json`, à la décimale. Ce fichier contient chaque partie en entier et ses quatre grandeurs ; il a été produit une fois par le code de la branche `main` d'avant l'unification, pas par celui qu'il contrôle :

```
git archive main | tar -x -C /tmp/main
node tools/parite.js --ecrire-reference --code /tmp/main
```

**Quand une règle change exprès** (une constante ou une formule de la production) : `node tools/parite.js --ecrire-reference` réécrit la référence avec le code du dépôt ; relire `git diff tools/parite-reference.json` (chaque grandeur déplacée s'y voit, partie par partie), retoucher la règle recopiée si la formule a changé, et livrer la référence dans le même commit que la règle. Une référence qui change sans règle changée est une régression.

**Contrôle de l'équilibrage.** `node tools/simulate.js --controle`, lancé par la chaîne automatique, sort en erreur si l'ouverture de la prairie, de la mare, du bocage, de la forêt ou de la ripisylve sort d'une fourchette de 0,6 à 1,5 fois la durée mesurée le 29 décembre 2026 (3 min 43 s, 17 min 29 s, 1 h 11 min 52 s, 2 h 28 min 20 s, 5 h 8 min 44 s). Sans l'option, la sortie est inchangée. Après un changement d'équilibrage voulu, recaler `MESURE` dans l'outil.

## 7. La direction artistique : « heure dorée »

- **3D stylisée** en formes géométriques simples (three.js r128), sous une lumière chaude de fin d'après-midi.
- **Un seul thème, clair, pour tous les joueurs** (31 déc. 2026) : le réglage sombre de l'appareil ou du navigateur ne change rien, ni la scène, ni l'interface (`color-scheme: only light`, en balise et en CSS). La nuit reste possible dans le moteur, pour les cinématiques, qui rendent le jour en finissant. Contrôle : `tests/lumiere.js`.
- Un **paysage continu** : montagne et collines boisées d'un côté, étang, dunes et mer de l'autre (`js/moteur/decor.js`).
- **Panneaux** : vert sous-bois #1F3326, avec un texte crème #F6ECD6.
- **Accents** : Pollen #F2B33D et Coquelicot #E8573A.
- **Couleurs des services** : Soutien #8FD05A, Approvisionnement #F5A94A, Régulation #5CB6E2, Culturel #BF9BEC.
- **Typographie** : *Cabin Sketch* 700, effet craie, pour les titres de 20 px et plus ; *Inter* 500/600/700 pour l'interface.
- **Animations** :
  - au survol : rebond, lueur dorée de toute l'espèce, anneau au sol, réaction des animaux ;
  - entre les vues : la pousse en cascade, les vols de caméra, les fondus dorés entre scènes, le fondu glissé des vues (voir § 8 ter).
- **Une scène 3D par biome**, ouverte par « Visiter ce milieu ».
- **Caméra adaptative** : elle cadre seulement les milieux révélés, et se décale quand un panneau latéral est ouvert.

## 8. L'accessibilité

- Objectif WCAG 2.2 niveau AA : contraste vérifié, et la couleur n'est jamais le seul indice (formes et libellés).
- Clavier :
  - la liste « Tous les éléments » donne accès à toutes les fiches sans la 3D ;
  - Échap ferme les panneaux et passe la cinématique.
- Cibles de 44 px, `aria-label` sur les boutons-icônes, et zones `aria-live` pour la progression et le récit.
- `prefers-reduced-motion` coupe le vent, les animaux, les secousses, les cycles jour/nuit et les vols de caméra.

## 8 bis. L'interface selon l'écran (déc. 2026)

**L'échelle.** Toutes les tailles de l'interface sont en `rem`, et le `rem` suit l'écran : `html{font-size:clamp(16px,calc(8px + min(.55vw,.97vh)),30px)}` dans `css/interface.css`. Le plus petit des deux côtés décide, pour qu'une fenêtre large mais basse ne grossisse rien.

| Écran (px CSS) | 1 rem | Échelle |
|---|---|---|
| jusqu'à 1440 × 825 environ | 16 px | ×1 |
| 1920 × 1080 | 18,5 px | ×1,15 |
| 2560 × 1440 | 22 px | ×1,37 |
| 3840 × 2160 | 29 px | ×1,81 |

Seuls les filets de moins de 4 px restent en px. Les seuils `@media` sont en px : ils ne jouent que là où le rem vaut 16 px. Le zoom du navigateur reste le réglage manuel.

**Les dispositions du HUD.**

| Écran | Ressources | Objectif | Dock |
|---|---|---|---|
| 900 px et plus | une ligne (titre « Sylve » à partir de 1100 px) | à droite, avec le détail de la diversité | libellés à côté des icônes (les huit à partir de 1200 px) |
| 600 à 899 px | une ligne | dessous, sur toute la largeur | libellés à côté (780 px et plus) ou sous les icônes (620 à 779 px) |
| moins de 600 px | deux colonnes, valeur et débit sur une ligne (le débit passe dessous s'il manque de place) | dessous, sur toute la largeur | icônes seules, sur toute la largeur |
| téléphone couché (480 px de haut au plus) | deux colonnes à gauche | à côté | selon la largeur |

**Règles de lisibilité.**
- Aucun texte sous 13 px. Les valeurs du HUD sont à 18 px, leurs débits à 14 px.
- Un texte trop long passe à la ligne (objectif, alertes) : il n'est jamais coupé par des points de suspension.
- Sur téléphone couché, les panneaux (pépinière, fiche, herbier, arbre) passent devant le HUD pour garder une hauteur utile ; ils sont alors opaques.
- La place du dock est la variable `--dock`, celle du HUD `--hud-h` (mesurée) : les panneaux se calent dessus.

**Les notifications.** Au doigt, chaque notification (message, rencontre, ravageur, basculement, chantier prêt, carte du prochain milieu) se glisse à gauche, à droite ou vers le haut pour dégager la vue. Un message disparaît ; les autres sont rangées derrière un bouton en forme de cloche qui affiche leur nombre, bordé d'orange si une alerte s'y trouve. Une notification rangée revient quand elle annonce autre chose ; la carte du prochain milieu, elle, reste rangée d'une partie à l'autre. Le bouton range ou ramène tout sans geste, pour le clavier et les aides techniques.

**Les alertes ne passent jamais sous la barre de navigation** (29 déc. 2026). Les pastilles de rencontre, de ravageur et de Basculement s'empilent sous les ressources. Quand la hauteur manque (fenêtre zoomée à 200 %, soit 640 × 360 ; téléphone couché ; trois alertes à la fois), `placerAlertes` (`js/jeu/notifications.js`) donne à leur zone une hauteur maximale : elle défile, le tableau de bord s'arrête au-dessus de la barre de navigation, et le bandeau « ← Parcelle » d'une visite garde sa place dessous. Une pastille au moins reste entière (44 px de haut au moins). Au clavier, le focus amène la pastille dans la zone, qui s'atteint elle-même à la tabulation ; au doigt, la zone défile verticalement et les pastilles se rangent en les glissant de côté ; une alerte qui arrive ou change est amenée sous les yeux ; la cloche s'affiche alors sur tous les écrans, pour tout ranger. Hors de ce cas, rien ne change : la zone n'a pas de boîte (`display:contents`). Sur écran peu haut, le message reste à droite de la colonne des alertes. Le message suit le tableau de bord dans l'ordre du clavier : son bouton s'atteint en quelques tabulations.

**Les menus.** Au doigt, la fiche, la pépinière, les listes, le compte, le choix du milieu, l'herbier et l'arbre des savoirs se glissent vers le bas pour revenir à la parcelle (`js/jeu/gestes.js`). Le geste ne part que si le contenu est déjà tout en haut : sinon, c'est un défilement ordinaire. Un tiers de la hauteur, ou un geste vif, suffit ; en deçà, le menu revient en place. Une petite poignée le signale sur les écrans tactiles. Sans le geste : le bouton de fermeture, Échap ou l'onglet « Parcelle ».

**Les mêmes menus pour tous** (31 déc. 2026). `tests/menus.js` joue le même parcours par de vrais gestes (souris, doigt, clavier) pour douze joueurs : du téléphone de 320 px à l'écran de 1920 px, couché, zoomé à 200 %, clair ou sombre, connecté ou non, sauvegarde ancienne ou récente. Chaque bouton doit être atteignable et non recouvert, chaque action avoir lieu, et tous les résultats être égaux. Différences voulues : la place au classement (compte), « Suivre » un animal (3D), la gestion complète du domaine (à demander sur petit écran), la cloche (doigt, petit écran ou alertes repliées). Un panneau qui s'ouvre ferme ceux qui passeraient devant lui ; un panneau fermé ne capte plus de geste ; le message change de place quand une vue ou un panneau s'ouvre (`toastPlace`, `js/jeu/tableau.js`).

## 8 ter. Le mouvement de l'interface (déc. 2026)

**Les jetons de mouvement.** Toute animation de l'interface (hors 3D) puise dans une seule échelle, déclarée dans `:root` (`css/interface.css`) et reprise en millisecondes par l'objet `MOUV` (`js/jeu/etat.js`), que les minuteries utilisent au lieu de recopier des durées.

| Jeton | Valeur | Usage |
|---|---|---|
| `--t-1` | 0,12 s | appui |
| `--t-2` | 0,2 s | survol, sortie |
| `--t-3` | 0,32 s | entrée d'un panneau, d'une vue, d'une notification |
| `--t-4` | 0,5 s | récompense, rideau de visite |
| `--t-5` | 0,9 s | scène (cinématique, Renouveau) |
| `--t-pas` | 0,25 s | pas de l'horloge du jeu : les barres glissent d'un pas à l'autre, en linéaire |
| `--e-out`, `--e-in`, `--e-io` | | entrée, sortie, aller-retour |
| `--e-rebond` | | réservée aux récompenses |
| `--d-1`, `--d-2`, `--d-3` | 0,25, 0,75 et 1,5 rem | distances de glissement |

- Une sortie est plus courte que l'entrée (`--t-2`, `--e-in`) et ne rebondit jamais.
- On n'anime que `transform`, `translate`, `scale` et `opacity` ; le placement reste dans `transform`, le mouvement passe par `translate` et `scale`. Seules exceptions, sur de petits éléments : des changements de couleur (survol, onglet actif, pastille de saison, teinte d'un compteur) et le tracé du liseré de récompense.
- Les survols vivent sous `@media (hover:hover)` : rien ne reste « collé » au doigt. Tous les boutons répondent à l'appui (`scale:.96`). Une cible ne se déplace pas pendant qu'on peut la toucher.
- Ce qui apparaît par `hidden` passe par `montrer()` (`js/jeu/notifications.js`) : classe `.entre`, puis `.sort` avant `hidden`.
- Les compteurs de ressources rejoignent leur valeur (`compter()`), la pastille se soulève sur un gain ou une dépense ; les récompenses passent par `celebrer(niveau, élément)` (`js/jeu/tableau.js`) : 1 anneau doré, 2 liseré tracé sur le message, 3 envol de feuilles.
- **Mouvement réduit** : plus aucun déplacement ni boucle ; il reste des fondus d'opacité de 0,12 s, et les valeurs s'écrivent directement.

## 9. Ce qui reste à faire

Voir la feuille de route dans le [README](../README.md#feuille-de-route).

**À trancher par le propriétaire** (relevé du 29 décembre 2026, après le contrôle de la version 0) :

- **Prix de la restauration** : il suit la production de récoltes du moment (saison, pullulation, concentration). Le figer au moment de la bascule serait plus lisible, mais c'est un changement de règle, avec un champ de plus dans la sauvegarde.
- **Second milieu au-delà de 80 %** : le Basculement ne regarde que l'espèce la plus dominante de la parcelle. Tant que son milieu est basculé, un autre milieu en monoculture ne bascule pas. Le faire basculer à son tour durcirait le jeu.
- **Sens d'écoulement fondés sur l'eau** : friche → bocage, friche → prairie, bocage → prairie vont contre l'altitude moyenne et contre la pente locale (voir « La carte des territoires »).
- **Deux onglets visibles en même temps** : le joueur est prévenu, mais le dernier onglet qui enregistre l'emporte toujours. Aller plus loin demande de désigner un onglet « maître ».
- **« Meilleur choix »** : il tient désormais compte du ravageur, du milieu basculé, des savoirs de milieu et des effets temporaires (c'est le rendement réel). Il ne compte pas l'effet d'un achat sur la diversité ni sur les seuils de concentration.

## Rencontres et sorties naturalistes (déc. 2026)

- Une rencontre d'animal survient toutes les 2 à 4 min de jeu actif (onglet visible), parmi les animaux des milieux révélés.
- Raretés affichées dans l'herbier : commune 70 %, peu commune 22 %, rare 6,5 %, épique 1,3 %, légendaire 0,2 %. Une rencontre rare ou mieux est garantie au plus tard à la 40e.
- Observer donne 30 s à 20 min de production selon la rareté, plus un effet propre à l'animal (bonus temporaire d'un milieu, Émerveillement, plants offerts).
- La première observation d'une espèce ajoute un bonus permanent de sève (0,5 % à 8 %).
- L'Émerveillement paie une « sortie naturaliste », qui provoque une rencontre à la demande ; son coût augmente de 25 % à chaque sortie.
- La pépinière signale le « Meilleur choix » : le prochain plant qui rapporte le plus de sève par sève dépensée.


## Renouveau, Humus et Arbre des savoirs (déc. 2026)

- Le Renouveau devient possible une fois la haie plantée, s'il rapporte au moins 1 Humus. Humus = ⌊(sève récoltée pendant le cycle / 3 000)^0,4⌋ : 3 quand la haie s'ouvre, 7 à la forêt, 17 à la ripisylve, 49 à la tourbière, 103 au marais, 124 à la montagne.
- On repart de la friche. On garde l'Humus, les savoirs, les animaux observés (et leur bonus), le mode, et le score du classement (sève de tous les cycles).
- **Confirmation en deux gestes séparés** (29 déc. 2026). Le premier clic arme le bouton, qui reste inerte 1,2 s (`RENEW_GARDE`) : un double-clic, ou deux appuis rapprochés sur Entrée, ne lancent plus rien. Le bouton garde le focus (il est marqué `aria-disabled`, pas désactivé) ; une ligne de statut dit d'abord d'attendre, puis de confirmer ou d'annuler ; un bouton « Annuler » apparaît ; sans réponse, la demande s'annule au bout de 12 s. Le délai est le même en « moins d'animations » : rien ne bouge. Au-dessus du bouton, deux phrases disent en permanence ce qui est perdu (sève, Émerveillement, récoltes sans le savoir Greniers, plantations, milieux ouverts, objectifs en cours) et ce qui est gardé.
- Chaque Humus gagné ajoute 2 % de sève, pour toujours.
- L'arbre compte 4 branches de 4 savoirs (1, 3, 10 et 25 Humus) et 4 pivots (15 Humus, qui demandent les deux premiers savoirs des deux branches reliées), soit 216 Humus. Effets : `SKILL` dans `js/economy.js`.
- Au pied de l'arbre, le **terreau** s'approfondit sans limite : +4 % de sève par couche, pour 2 × 1,35ⁿ Humus. Il faut au moins un savoir acquis. Sa ligne reste affichée sous le détail de n'importe quel savoir, avec son prix ou ce qui manque ; son nœud porte son nom et son prix ; sans savoir à acquérir, il est choisi à l'ouverture de l'arbre et le point doré de l'onglet le signale (31 déc. 2026 : le bouton n'existait qu'une fois le nœud choisi, et ce nœud n'avait ni nom ni prix).
- Chaque savoir doit changer quelque chose : `node tools/savoirs.js` mesure son effet sur le temps de jeu jusqu'à la montagne. Avant le 25 décembre 2026, 9 savoirs sur 20 n'en avaient aucun, dont toute la branche Régulation.
- Un savoir se choisit au clic, jamais au survol : sinon la sélection change en route vers le bouton « Acquérir ».

## Bilan écologique enregistré (déc. 2026)

Une fondation invisible : le jeu mesure dès maintenant ce qui servira plus tard à noter chaque milieu au moment du Renouveau. **Rien n'est affiché, rien ne change dans l'équilibrage** : la note ne multiplie rien et aucun écran ne la montre. Enregistrer tôt permet aux parties en cours d'avoir déjà un passé le jour où le bilan deviendra visible.

- Ce qui est enregistré, dans la sauvegarde existante (`G.agr`, aucune nouvelle clé de stockage) :
  - par milieu ouvert, quatre compteurs du cycle (`G.agr.m`) : `ouv`, secondes de jeu actif depuis l'ouverture ; `eq`, secondes « en équilibre » (au moins la moitié des espèces du milieu ont leur premier palier et aucune ne dépasse la moitié du couvert) ; `pest`, secondes passées sous une pullulation ; `basc`, nombre de Basculements ;
  - `cyc`, la durée du cycle en cours ; `dur`, celle du cycle clos ; `t`, le temps de jeu actif enregistré en tout, jamais remis à zéro (une année agricole = 60 min de ce temps) ;
  - par milieu, une mémoire qui traverse les Renouveaux (`G.agr.mem`) : `m` la mémoire, `n` la dernière note réelle, `an` l'année de la dernière hausse, `prov` (0 note réelle, 1 jamais noté, 2 partie renouvelée avant l'enregistrement).
- La note d'un milieu (0 à 100) = 30 × Plantations (paliers atteints) + 20 × Répartition (Simpson des pieds achetés) + 30 × Tenue dans le temps (1 − exp(−minutes en équilibre ÷ 40)) + 10 × Faune (animaux du milieu observés) + 10 × Épreuves (Basculement, pullulations). Les plantes présentes d'office ne rapportent rien. Un milieu ouvert depuis moins de 5 minutes n'est pas noté (35 provisoire).
- Au Renouveau, `renew()` calcule la note de chaque milieu ouvert, met la mémoire à jour (hausse de 15 points au plus, une fois par année agricole ; baisse du quart de l'écart, 5 points au plus ; un cycle de moins de 10 minutes ne compte pas, entre 10 et 30 minutes il compte en proportion), puis remet les compteurs du cycle à zéro.
- Le temps compté est le temps de jeu : le mode démonstration l'accélère comme tout le reste (ces parties sont déjà marquées `fast` et écartées du classement). Un onglet en arrière-plan compte ; un tic ne compte jamais plus de 120 s réelles (appareil en veille) ; l'absence ne compte rien.
- Une sauvegarde d'avant l'enregistrement repart de compteurs à zéro. Si elle a déjà connu un Renouveau, chaque milieu reçoit une mémoire provisoire de 40 + 25 × part de ses animaux observés, que la première note réelle d'un cycle d'au moins 30 minutes remplace si elle est plus haute.
- Les règles et les réglages sont dans `js/economy.js` (`AGR`, `agrNote`, `agrMemoire`) ; la mesure est dans `js/jeu/renouveau.js` (`agrTick`, `agrBilan`). `node tools/parties.js --bilan` donne la distribution de la note par profil : monoculture 23 à 33, joueur qui renouvelle tôt 52 à 74, joueur régulier 57 à 100 (médiane 95 à 100).

## Horloge du domaine et carte des territoires (déc. 2026)

Trois autres fondations invisibles de la phase agraire. **Rien n'est affiché et rien ne change pour le joueur** : la saison, son texte et ses effets sont calculés comme avant.

**L'horloge du domaine.** Le domaine aura son propre temps, qui traverse les Renouveaux et porte l'année agricole (quatre saisons de 15 minutes, à partir du printemps).

- État, dans `G.agr` : `accueil` (0, puis 1 quand le hameau sera accueilli), `h` (temps du domaine en secondes, jamais remis à zéro), `h0` (valeur de `h` à l'accueil : au-dessus de 0, la première année a commencé en cours de route et ne comptera pas dans les compteurs d'années). Un champ distinct de `G.agr.t` est nécessaire : `t` compte le jeu actif depuis le début de l'enregistrement et ignore l'absence, alors que l'horloge démarre à l'accueil, vit pendant l'absence et continue pendant la mise en sommeil (la saison affichée est la sienne : l'arrêter figerait la saison du jeu).
- L'interrupteur est `G.agr.accueil`, lu par `saison()` (`js/jeu/etat.js`). À 0, la saison du jeu est celle du cycle (`seasonAt(G.time)`), et l'horloge du domaine reste à 0. À 1, la saison du jeu est celle du domaine, partout : pastille, avantages, décor. Depuis la version 1 du domaine, `domAccueillir()` (`js/jeu/domaine.js`) le met à 1, à la demande du joueur et après un premier Renouveau seulement.
- À l'accueil (`agrAccueil`), l'horloge est calée sur le temps du cycle, au même point de la même saison : aucune saute. Le champ `an` de la mémoire des milieux est recalé : il comptait les années du temps enregistré, il compte ensuite celles du domaine (`agrAnnee`). Une hausse faite dans l'année en cours reste une hausse de cette année.
- Le temps livré d'un coup se calcule par sous-pas d'une demi-saison au plus, coupés aux changements de saison (`agrSousPas`, `agrAvance`). Un tic compte comme du jeu actif jusqu'à 120 s réelles (onglet en arrière-plan, mode démonstration ×20 compris : une saison y dure 45 s) ; au-delà, l'appareil dormait et le reste suit la règle de l'absence.
- Garde-fous (29 déc. 2026) : le temps du domaine est borné à 10¹² s (`AGR.hMax`, `agrBorne`), au chargement (`agrMigre`) comme à chaque avance (`agrAvance`). `agrSousPas` s'arrête si un sous-pas n'avance plus et après 4 096 tours (`AGR.sousPasMax`). Avant, un temps du domaine au-delà de 5 × 10¹⁸ s faisait tourner la boucle sans fin : la sauvegarde `{agr:{accueil:1,h:1e300}}` figeait la page à chaque ouverture. Elle s'ouvre maintenant, avec `h` ramené à 10¹².
- Absence : le domaine vit 25 % de la durée, plafonnée à 8 h, soit deux années agricoles au plus (`agrAbsence`, la règle `OFFLINE`). Le savoir « Dormance » n'allonge pas ce temps. Les garde-fous (rien ne franchit un seuil vers le bas, aucune situation n'avance, la mare ne se trouble pas) sont dans `domAvance`, qui reçoit pour cela le drapeau « absent ».
- Au Renouveau, les trois champs sont conservés tels quels.

**La carte des territoires.** `CARTE`, dans `js/economy.js`, donne pour les neuf milieux la surface en arpents (1 arpent = 10 unités carrées de carte ; l'unité de carte suit l'échelle du plan, `G.UNITE` dans `terrain.js`, si bien qu'agrandir toute la parcelle ne change aucune de ces valeurs), les quinze frontières avec leur longueur, et le graphe d'écoulement de surface, orienté et sans boucle.

- Ces valeurs sont mesurées sur la carte du moteur par `node tools/carte.js`, qui charge `js/moteur/noyau.js` et `terrain.js` sans navigateur et **sort en erreur** si une surface s'écarte de plus de 0,15 arpent ou une frontière de plus de 0,6 unité. Après une retouche voulue de la carte : `node tools/carte.js --mesure`, puis recopier.
- La longueur d'une frontière est sa longueur vraie (comptage dans quatre directions, formule de Cauchy-Crofton, à 5 % près). L'audit de départ comptait les côtés des cellules d'une grille, ce qui allonge de 13 à 33 % selon l'orientation : les parts qui en découlent bougent de 5 points au plus.
- La part du flux qui sort d'un milieu se répartit au prorata des frontières vers l'aval (`carteAval`). Deux exceptions : la prairie n'envoie que 10 % à la tourbière, le reste suit la rivière (une tourbière reçoit peu d'eau des champs, elle n'est pas un filtre ; elle subit surtout ce qui lui vient par l'air) ; la mare n'a pas d'aval par une frontière, son trop-plein (70 %) rejoint la ripisylve en automne et en hiver seulement.
- Chaque sens d'écoulement déclare son fondement, que l'outil revérifie. Il y en a deux, et aucun n'est la pente du terrain à la frontière :
  - « relief » (mot gardé dans les données, `sur: 'relief'`) veut dire **altitude moyenne du milieu** : l'altitude moyenne du milieu d'amont dépasse celle du milieu d'aval, toutes deux mesurées sur toute leur surface ;
  - « eau » : sur le plateau, où l'altitude moyenne ne tranche pas, le milieu d'aval est en moyenne plus avancé vers l'étang.
- **Arêtes dont la pente locale à la frontière est contraire au sens déclaré** (dénivelé relevé à 1,4 unité de carte de part et d'autre de la frontière, mesures du 29 décembre 2026 sur la grande parcelle, colonne « Dénivelé local » de `node tools/carte.js`). Il y en a cinq sur quinze, pas trois :

  | Arête | Fondée sur | Altitude moyenne (amont, aval) | Dénivelé local | Ce que cela veut dire |
  |---|---|---|---|---|
  | friche → bocage | eau | +0,01, +0,13 | −0,17 | l'altitude moyenne et la pente locale disent l'inverse : la haie est sur une légère butte |
  | friche → prairie | eau | +0,01, +0,31 | −0,03 | l'altitude moyenne dit l'inverse ; à la frontière, le terrain est presque plat |
  | bocage → prairie | eau | +0,13, +0,31 | −0,19 | l'altitude moyenne et la pente locale disent l'inverse |
  | prairie → ripisylve | altitude moyenne | +0,31, +0,29 | −0,17 | la prairie n'est plus haute que de 0,02 en moyenne, et la berge remonte à la frontière : arête à surveiller à la prochaine retouche du relief |
  | prairie → tourbière | altitude moyenne | +0,31, −0,09 | −0,00 | la tourbière est plus basse en moyenne ; à la frontière, le terrain est plat |

  S'y ajoute le trop-plein de la mare vers la ripisylve, posé par la conception sans frontière commune : la mare est plus basse en moyenne (−0,55) que la ripisylve (+0,29). Ces sens décrivent où va l'eau à l'échelle du pays (vers la rivière, puis l'étang), pas un ruissellement calculé sur le relief. **Les trois arêtes fondées sur l'eau, et d'abord friche → bocage, sont à confirmer par le propriétaire.**
- La voie aérienne (`carteAir`) retombe sur les voisins directs de l'émetteur, au prorata des frontières, et pas au-delà.
- `carteOrdre()` rend les milieux de l'amont vers l'aval ; `carteControle()` liste les incohérences (boucle, frontière sans sens, part au-dessus de 1).

**La note du pays.** `agrPays` : moyenne des notes des neuf milieux pondérée par leurs arpents ; un milieu fermé ou pas encore noté compte zéro. Elle est calculée au Renouveau et rangée dans `G.agr.pays` (null avant le premier bilan), sans affichage ni effet. `node tools/parties.js --bilan` en donne la distribution : 18 à 31 pour qui renouvelle au bout d'un quart d'heure, 25 à 27 en monoculture, 74 à 87 pour un joueur régulier.

`node tools/parite.js` couvre ces fonctions sans navigateur, les deux positions de l'interrupteur comprises.

## Le domaine, version 1 : « Les premières terres » (29 déc. 2026)

Le cœur de la phase agraire ; son interface est décrite dans la section suivante. Règles pures dans `js/economy.js` (`DOMAINE`, fonctions `dom…`), textes et faits sourcés dans `js/data.js` (`SYLVE.domaine`), façade pour l'interface dans `js/jeu/domaine.js` (aucun affichage).

**Le principe.** Après un premier Renouveau, le joueur peut accueillir un hameau. Tant qu'il ne l'a pas fait, ou quand le domaine dort, tout vaut 1 : `tools/parite.js` le vérifie au bit près. Ensuite :

- la **Fertilité du pays** multiplie l'Humus de chaque Renouveau : 1 + [0,15 × (niveau − 1) + (niveau ÷ 6) × g(état lissé)] × vitalité. Jamais sous 1, 1,8 au plus dans cette version ;
- l'**état de chaque milieu** multiplie sa sève, de 0,8 (état 0) à 1,5 (état 100), 1 à 25. La part au-dessus de 1 demande un hameau nourri. Sous 1 : seulement en état « mauvais », jamais en Paisible ;
- le hameau **garde des milieux ouverts** au Renouveau : 4, 5 puis 6, parmi ceux que le joueur avait ouverts.

**Périmètre.** Friche, prairie, mare ; une activité chacune, plus la jachère sur la friche ; méthodes traditionnelle et intensive dès l'accueil, agroécologiques par deux savoirs (40 Humus chacun, hameau de niveau 2) ; niveaux 1 à 3 ; bande enherbée et curage ; situations « algues » et « greniers vides ». Ni Matières, ni nappe, ni pesticides, ni échanges, ni fêtes. Il n'y a pas de méthode agroécologique pour la mare (son savoir n'est pas dans cette version).

**Le calcul.** Pas fixes de 15 s sur l'horloge du domaine : le même temps donne le même domaine, en petits tics, en ×20 ou d'un coup. Une absence de deux années fait 480 pas. À chaque pas : bras et crans travaillés, écoulement de l'amont vers l'aval (`CARTE`), charges, vase, jauges, récolte, besoins, piliers, situations. Tous les neuf milieux ont leurs jauges ; trois seulement se travaillent.

**Choix faits ici, qui s'écartent de la conception révisée (VI.2 et VI.4)**, à relire avant la version 2 :

| Sujet | Conception | Ici | Pourquoi |
|---|---|---|---|
| Besoins en Vivres, niveaux 2 et 3 | 16 et 28 | 24 et 60 | avec trois territoires, un cran de prairie nourrissait tout le hameau : aucune conduite ne se distinguait |
| Milieux comptés dans les piliers | tous les milieux ouverts | ceux que le hameau garde ouverts | ouvrir un milieu jamais noté ne fait pas baisser le domaine |
| Azote | montré à la mare | n'entre dans l'état que de la mare | aucune cause cachée au joueur |
| Vitalité | couverture de l'année close | moyenne glissante (deux saisons) | le bonus monte peu à peu après l'accueil, sans saut |
| Méthodes agroécologiques | Sol +3, Vie auxiliaire +3, Paysage +2 (friche) ; Sol +3, Paysage +2 (prairie) | +4, +4, +3 ; +4, +3 | le savoir doit valoir son prix |
| Première année entamée | ne compte jamais | compte si les trois quarts en ont été vécus | un accueil au tout début du printemps perdait une heure |
| Aménagements | 6 Vivres et 2 Matières | 12 Vivres | pas de Matières dans cette version |
| Horloge en sommeil | arrêtée | continue | elle porte la saison affichée |
| Aléa des mauvaises années, climat | présents | absents | version 2 |

**Sommeil.** Il commence à la fin de l'année en cours : jusque-là, tout continue, et l'annuler ne rapporte rien. Ensuite les terres se reposent et les bonus tombent ; le réveil prend effet à la saison suivante, vitalité à zéro. On ne gagne donc rien à alterner autour d'un Renouveau.

**Absence.** Deux années au plus, mêmes règles. Aucune jauge, aucune charge, aucun état de milieu, aucun pilier ne descend d'un état nommé ; le grenier garde au moins une saison de besoins (s'il l'avait).

**Moteur.** `pratiqueEnvoi()` (`js/jeu/domaine.js`) est le seul appelant de `SylveScene.pratique`, aux mêmes moments que `usureEnvoi()`.

**Faits et valeurs de jeu.** Les nombres de `DOMAINE` sont des réglages, jamais des faits. Seuls les `faits` de `SYLVE.domaine` peuvent s'afficher comme une information, avec leur source ; `sansSource` dit ce que rien n'appuie.

**Mesures** (`node tools/domaine.js --controle` pour le domaine seul, `node tools/parties.js 5 --domaine` pour les parties entières, 29 décembre 2026). Valeur = Fertilité × facteur de sève, 1 sans domaine, années 7 à 12 : très bon héritage 2,30 (traditionnel), moyen 1,97, médiocre 1,63 (agroécologique), mauvais 1,38 (intensif). Rattrapé par des Renouveaux soignés, un mauvais héritage retrouve l'état « moyen » en 7 à 8 années. À 30 h de jeu, l'Humus cumulé est multiplié par 1,4 à 3,2 selon la conduite et l'héritage, et par 0,9 à 1,1 (le bruit) si l'on accueille sans rien installer.

**Classement.** Besoin « âge » au pire : 7,4 × 10¹⁰ à 30 h, 1,4 × 10¹¹ à 60 h (plafond 10¹²) : tenu. Besoin « écart » : jusqu'à 1,8 × 10¹³ sur un seul envoi pour le profil « Petites pauses » (plafond 10¹³) : **dépassé** par une rencontre légendaire en fin de partie. L'envoi plafonné du jeu le rattrape en une à deux minutes (moins de 0,1 % des envois).

## Le domaine, version 1 : l'interface (29 déc. 2026)

Fichiers : `js/jeu/domaine-interface.js` (ouverture, essais, décisions, annonces), `js/jeu/domaine-interface-vues.js` (ce qui s'affiche), `css/domaine.css`. L'interface ne lit et n'écrit que par la façade `js/jeu/domaine.js`. Essais aux boutons : `node tests/domaine-interface.js` et `node tests/domaine-parcours.js`.

- **Accueil.** Après un premier Renouveau, un bouton « Hameau » apparaît à côté de la saison ; un message le signale une seule fois. La carte dit ce qui change, ce qui ne change pas, et propose « Plus tard ». **À l'accueil, le hameau rouvre la prairie et la mare** (`domRouvre`, `domOuvrir`) si elles ont une mémoire, donc si elles étaient ouvertes dans un cycle passé : sans chantier, sans toucher à la sève récoltée. Les milieux gardés ne valent qu'à partir du Renouveau suivant. Avant le premier Renouveau, rien ne se voit.
- **Panneau « Domaine »**, cinq rubriques : Suivi (alertes, situations, piliers), Hameau, Terres, Savoirs, Bilans.
- **Deux écrans.** Gestion complète dès 900 × 600 px ; mode suivi en dessous, avec six grandeurs chiffrées au plus dans Suivi et Hameau. « Gestion complète » est offerte au pied du panneau et le choix est gardé sur l'appareil. « Changer de méthode » s'ouvre aussi depuis le mode suivi, pour le seul territoire affiché.
- **Aucune décision sans aperçu** : le changement est d'abord à l'essai, avec maintenant et dans un an ; les baisses d'état passent en tête ; rien ne s'applique avant la confirmation, qui reste affichée dix secondes en haut du panneau. L'aperçu tient en trois phrases au plus (le sort de l'eau d'abord s'il y a des algues, puis la nourriture, les bras, ce qui change le plus), boutons juste dessous, tableau dans « Voir les chiffres ». Un changement n'est cité que s'il change de mot ou dépasse 5 points. Deux exceptions, sans effet à prévoir : acquérir un savoir (il ne change rien tant qu'on ne choisit pas la méthode) et « Ne rien changer ». `domApercu` accepte pour cela `{ action }`, une décision du hameau telle que `domAgir` l'attend.
- **Prochaine étape** (`domUiProchaine`) : une carte en tête du Suivi, avec un bouton. Le premier pas est toujours de choisir comment cultiver la friche ; ensuite couvrir les besoins, accueillir de nouveaux foyers, cultiver un autre territoire, acquérir un savoir, mettre de côté, faire un Renouveau. Un message dit une fois qu'un niveau du hameau est prêt, et une fois qu'un premier Renouveau devient possible.
- **Algues, trois états** (`domAlgues`, `domRecoit`, `js/economy.js`). « Les algues prennent le dessus » tant que ce que les territoires envoient, une fois stabilisé, dépasse la tolérance de la mare (50 de charge) ; « en voie de guérison » dès qu'ils envoient moins, même si l'eau est encore trouble ; situation fermée dès que l'eau est claire (charge sous 35 si elle s'est troublée, sous 45 sinon). Le double seuil ne change pas. La gravité, qui divise la pêche par deux à partir de 75, redescend pendant la guérison. L'aspect envoyé au moteur reste trouble tant que la situation est ouverte (`usureDomaine`).
- **Nourriture.** Une seule phrase (`domUiNourriture`) : la récolte couvre, ou la réserve comble le manque pour tant d'années. Sous 90 % de besoins couverts, ni l'Approvisionnement ni le domaine ne sont dits « bon » : affichage seul (`domMontre`), la règle ne change pas.
- **Un seul nombre sur 100 par milieu** : son état. L'héritage (mémoire) et la note du cycle se disent en mots.
- **Vocabulaire** : « part cultivée » (un cinquième du milieu) à l'écran, `cr` et « cran » dans le code ; « Petite faune utile » pour la jauge `aux`.
- **Un milieu sous 1, ou qui va y passer, est toujours annoncé** : pastille dans les alertes, carte en tête du Suivi, message quand cela arrive.
- **Faits et réglages.** Un fait ne s'affiche qu'avec sa source en lien ; `regle` et `sansSource` paraissent sous « Réglage du jeu ». Les trois familles ont le même aspect.
- **Bilans.** Fertilité et ses causes, quatre dernières années, mémoire de chaque milieu avant et après un Renouveau fait maintenant. L'arbre des savoirs répète ces notes au-dessus du bouton du Renouveau, et dit qu'un milieu gardé mais pas replanté est noté bas.
- **Gestes d'engins** (`pratiqueGeste`, `js/jeu/domaine.js`) : semis au printemps et moisson à l'automne sur la friche, fauche à l'automne sur la prairie (sauf pâturage tournant), curage quand il vient d'être fait. Toujours après l'envoi de `pratique` ; jamais au chargement, au retour d'une visite, après une absence, onglet caché ou en « moins d'animations ».
- **Coût.** La prévision (`domGrandeur`) se refait à l'ouverture, après une action et une fois par minute de jeu ; entre-temps, l'horloge ne lit que `domResume`. Le panneau garde le focus, le défilement et les replis quand il se redessine, et attend si un doigt est posé ou un texte sélectionné.

## Le domaine, version 2 : neuf territoires, niveaux 1 à 6 (29 déc. 2026, fermée)

**L'interrupteur.** `DOMAINE.version` (`js/economy.js`), livré à **2** depuis le 1er janvier 2027. À 1, le jeu est celui de la section précédente, au bit près ; à 2, les valeurs de `DOMAINE_2` s'ajoutent. `domVersion(v)` les pose ; le jeu ne l'appelle qu'au chargement, les outils et les tests s'en servent pour essayer l'autre version (`node tools/domaine.js --version 1`, `node tools/parties.js 2 --domaine --version 2`). `tools/parite.js` joue les deux.

**Essayer d'autres réglages.** Sans option, un essai joue le jeu livré. `node tests/ferme.js` sert le jeu d'avant le 1er janvier 2027 sur l'ordinateur ; `node -r ./tests/ferme.js tests/<essai>.js` joue n'importe quel essai ainsi (`tests/version2.js` : version 2 sans le foncier). Rien de cela n'est dans le site. Essai dédié : `tests/neuf-milieux.js`.

**Noms des niveaux** : 4 « Grand village », 5 « Petit bourg », 6 « Bourg » (contrôle scientifique, 31 déc. 2026).

**L'ouverture.** Niveau 3 : bocage, forêt, ripisylve. Niveau 4 : tourbière, montagne. Niveau 5 : marais. Les bras, la variété, les milieux gardés (7, 8, 9), les années couvertes, l'état exigé (25, 45, 60) et les territoires exigés (4, 6, 8) suivent VI.2.3. Besoins : 100, 150, 210 Vivres (VI : 44, 64, 90), dans la suite des 24 et 60 de la version 1.

**Les méthodes.** Une activité par milieu, trois méthodes, ajustées à partir de la matrice IV.16.2 ; la colonne « preuve » de `DOMAINE_2.methodes` porte sur le sens et l'ordre de grandeur, jamais sur le nombre. Écarts avec la matrice :

| Sujet | Matrice | Ici | Pourquoi |
|---|---|---|---|
| Bois, tourbe, roseau | Matières | Vivres, à valeur d'échange | pas de seconde réserve à suivre |
| Taillis sous futaie, Sol vivant | 0 | −1 | VI.2.5 |
| Estive gardée | Sol +1, terre 0,2 | 0 et 0,6 | VI.2.5 |
| Estive par quartiers | Sol +2, Vie auxiliaire +3, terre 0,2 | +1, +2, 0,5 | la source juge la garde permanente plus favorable, et ne voit pas de tendance nette sur l'érosion |
| Extraction de tourbe | famille « historique » | clé `tourbiere-trad`, part nature 0 | sa récolte ne dépend pas de l'état du milieu |
| Pré-salé par secteurs | absent | brut 1,6, preuve A/A/A | troisième méthode, sans source propre |
| Polder | −20 d'Eau par cran cultivé | −20 par cran **endigué** | la digue reste quand la culture cesse |

**Ce qui est propre à un milieu.** *Tourbière* : 100 unités de tourbe ancienne ; l'extraction en retire 4 par cran et par an, la culture drainée 1 ; elle ne remonte jamais, et chaque unité perdue retire 0,15 point d'Eau pour de bon. Rien ne part pendant l'absence (l'extraction s'arrête). *Marais* : un cran endigué n'accepte que le polder, jusqu'au recul de digue. *Bocage, ripisylve* : la coupe à blanc et la peupleraie font perdre une part de la rétention.

**Aménagements** (deux au plus par milieu) : haie sur talus (effet immédiat), couloirs, îlot de vieux bois, effacement d'un seuil, fossés bouchés, recul de digue, parc de nuit et chiens, reboisement. **Situations** : phosphore après remise en eau, sol tassé, loup, estive qui se referme. Aucune ne s'ouvre sur un territoire que le joueur n'a jamais touché.

**Six grandeurs au plus.** `domMilieu(b).lecture` donne la liste à montrer. L'azote se lit aussi en tourbière et au marais, où il compte dans l'état.

**Une année ne compte que si elle a été jouée** (31 déc. 2026). À partir du niveau 3, donc pour atteindre les niveaux 4, 5 et 6, il faut cinquante minutes de jeu depuis la dernière année comptée (trente dans la première version) (`croissance[n].actif`, compteur `D.ac`). Même principe que les jetons : le temps se cumule d'une année à l'autre, l'absence n'en donne pas. Une année couverte mais pas assez jouée ne compte pas et ne fait rien perdre ; une année mal nourrie remet le compte à zéro, comme avant. Le temps est cumulé, et non exigé à l'intérieur de chaque année : une absence de quatre heures fait passer deux années, et un joueur qui vient huit minutes à la fois n'aurait jamais dépassé le niveau 3.

**La grande accélération** ne tient que la friche, la prairie et la mare, dans les deux versions (`ACC.terres`) : chacune a la compétence qui la libère.

**L'accueil** ne rouvre que la prairie et la mare, dans les deux versions.

**Gestes en 3D.** Un seul à la fois parmi les six milieux, à tour de rôle (`pratiqueGeste2`) : coupe ou plessage en hiver, plantation au printemps, montée et descente de l'estive, repli du troupeau à l'automne, roseau en hiver ; fossés et digue quand la méthode est choisie, seuil quand il est commandé.

**Sauvegarde.** En version 2, `SAVE_V` vaut 6 (5 en version 1). `agr.dom` reste un domaine que la version 5 sait lire (niveau 3 au plus, trois territoires, 120 Vivres au plus) et `agr.suite` porte tout le reste (`domSepare`, `domReunit`). Le code de la version 5 garde `suite` dans son bagage ; au retour, niveau, territoires, tourbe, savoirs et réserve reviennent. Si le hameau a été réduit entre-temps, ce choix l'emporte. Toute partie écrite passe par `saveForme()` : enregistrement courant, Renouveau et reprise de la partie du compte. Aucune n'écrit plus le domaine d'un bloc ; ce code sait encore relire une telle sauvegarde.

**Mesures.** Objectifs écrits avant les essais, dans `tools/domaine.js` (`OBJECTIFS_2`) : 15 tenus sur 16. **Manqué** : sur mauvais héritage figé, la version 2 n'apporte que 6 % de plus que la version 1 après l'an 12 (seuil 15 %) ; ailleurs de 24 à 40 %. Le seuil est laissé, l'écart déclaré dans `CONNUS`. À l'échelle des parties, l'Humus cumulé est multiplié par 4,5 à 6,3 à 60 h pour une bonne conduite sur bon ou moyen héritage, **au-dessus** des 2 à 4 visés en VI.10. **Corrigé le même jour** : au-delà du troisième niveau, `DOMAINE.fertilite.frein` ne compte que 10 % de la taille du village et 70 % de l'état des milieux. À 30 h, ×1,7 à ×3,7 pour une conduite traditionnelle, agroécologique ou mixte (×1,5 en monoculture traditionnelle). Prix à payer : l'intensif au maximum distingue un peu moins un bon pays d'un mauvais (×1,19, objectif 1,25, déclaré dans `CONNUS`). Rien ne change jusqu'au niveau 3.

**Dates des niveaux** (31 déc. 2026 : `node tools/parties.js 2 --domaine --version 2 --heures 15,30,60`, deux parties par ligne, médianes ; heures de jeu actif depuis le début de la partie, et jour du calendrier). Conduites traditionnelle, agroécologique et mixte ; l'intensif s'arrête au niveau 4 ou 5.

| Profil | Niveau 4 | Niveau 5 | Niveau 6 |
|---|---|---|---|
| Petites pauses (4 × 8 min par jour) | 3 h, jour 6 | 5 h, jour 9 | 7 à 11 h, jours 13 à 21 |
| Régulier (2 × 30 min) | 6 h, jour 6 | 9 à 10 h, jour 9 | 12 à 15 h, jours 12 à 15 |
| Marathonien (3 h) | 5 h, jour 1 | 8 h, jour 2 | 12 h, jour 4 |
| Assidu (8 h) | 12 h, jour 1 | 15 h, jour 2 | 18 à 20 h, jour 2 |
| Monoculture (mauvais héritage) | 16 h, jour 15, ou jamais | jamais en 60 h | jamais en 60 h |

**Classement en version 2** (même mesure, 60 h). Besoin « âge » au pire : 2,6 × 10¹¹, 26 % du plafond : tenu, sous la moitié du plafond qui ferait relever `age_rate`. Besoin « écart » : jusqu'à 3,3 × 10¹³ (plafond 10¹³), sur une rencontre rare du profil « Petites pauses », en mode Paisible : dépassé comme en version 1 ; l'envoi plafonné le rattrape en sept minutes au plus, 0,4 % des envois du profil le plus touché. **Aucune migration n'est nécessaire.** Les animaux mythiques ne sont pas joués dans cette mesure ; leur explosion est plafonnée à 3 × 10¹² par minute.

**Sources** (31 déc. 2026). Toutes étaient déjà notées « relu : oui » ; dix-huit ont été rouvertes. Corrigés dans `js/data-domaine2.js` : pré-salé (texte homologué du 29 septembre 2022 au lieu du projet), comptage des attaques de loup (ministère, pas OFB), érosion de Draix (les deux nombres portent sur le sol nu), reboisement (loi de 1882, pas « à partir de 1860 »), nitrate sous peupleraie (nuancé), taillis (dix-huitième siècle), vanniers (Villaines-les-Rochers).

**Laissé dehors** : pesticides, nappe et vue en coupe, climat, côte, sel, huîtres, verger, glandée, pêche, Matières, échanges, fêtes, aléas des saisons.

## Le foncier : ouvrages, parcelles, actions, niveaux 4 à 6 (31 déc. 2026, FERMÉ)

**L'interrupteur.** `FONCIER.ouvert` (`js/economy.js`), livré à **1** depuis le 1er janvier 2027, et sans effet tant que `DOMAINE.version` vaut 1. Fermé, `D.fo` n'existe pas et le domaine est celui d'avant au bit près : `node tests/foncier.js --reference <autre copie>` le compare sur 48 parties tirées au hasard, et `tools/parite.js` passe.

| Fichier | Rôle |
|---|---|
| `js/economy.js`, `FONCIER` | tous les nombres, et les fonctions `foncier…`, `fon…`, `parc…` |
| `js/data-ouvrages.js`, `SYLVE.foncier` | noms, revers, faits sourcés, contours, raisons par milieu, seconde rivière |
| `tools/parcelles.js` | mesures et objectifs, écrits avant les essais (`--controle`, `--parties`, `--lire`, `--essai`) |
| `tools/parcelles-carte.js` | surfaces, voisines et écoulement, mesurés sur le relief |
| `tests/foncier.js` | règles, refus, relecture, sans navigateur |

**Une parcelle est un vrai territoire.** Elle a ses jauges, sa méthode, une ou deux parts cultivées de la taille d'une part du même milieu dans le domaine, et ce qu'elle laisse partir descend. L'écoulement est **mesuré** : `parcelles-carte.js` suit l'eau de chaque cellule jusqu'à la terre voisine, la seconde rivière ou l'étang. Presque tout l'est et le sud vont à la seconde rivière, qui évite le domaine ; seul le Massif (D1) coule vers sa forêt. Le reste revient par la marée (15 % de ce qui atteint l'étang) et par l'air. Une terre jamais achetée retient la moitié de ce qui la traverse. Quatre sens sont choisis pour éviter une boucle ; l'outil les affiche.

**Les bras.** Les parcelles prennent ceux que le domaine laisse, jamais les siens. Une parcelle sauvage n'en demande aucun : moitié du bonus de sève, un peu d'Émerveillement, et elle filtre. Une parcelle travaillée en mauvais état empêche un jeton, comme un milieu du domaine ; une parcelle sauvage, jamais.

**Jetons.** `D.jet`, le total du classement, ne change pas de règle et ne recule jamais. À dépenser : `foncierDispo(D)` = `D.jet` + `fo.g` − `fo.d`. `fo.g` reçoit 0,6 jeton par année tenue hors du mode Exigeant, les dons de niveau (3, 3, 4, 5) et la part des ouvrages (0,08 par an au plus avec les ouvrages actuels).

**Niveaux 4 à 6 : Grand village, Petit bourg, Bourg.** Trois, cinq puis huit années tenues, comptées par la règle commune (`D.ac`, 50 min de jeu chacune), puis un chantier de trois, quatre et six saisons. La réserve est versée à l'ouverture et revient si l'on annule. Foncier ouvert, une année manquée retire une année au compteur au lieu de tout effacer.

**Prix.** Ouvrages : 1 à 9 jetons, 5 à 60 minutes de production, + 50 % par exemplaire suivant ; un retrait rend la moitié des jetons. Parcelles, de la 1re à la 14e : 3, 3, 4, 5, 5, 6, 7, 8, 9, 11, 12, 14, 16, 18 jetons, et 30 à 230 minutes de production avec un plancher de 2 × 10⁶ qui triple. « Production » : la meilleure du cycle ou du précédent, hors effets temporaires (`foncierNote`, à appeler par le jeu). La sève se verse peu à peu (`verser`) et traverse les Renouveaux.

**Actions.** 26, une par milieu et par an, deux lancements par an puis trois à partir du niveau 4. Elles ne visent que les milieux du domaine.

**Mesures** (31 décembre 2026 ; `node tools/parcelles.js --controle` : 9 objectifs sur 9 ; `--parties` : 5 sur 7). Parties de 100 h, conduite agroécologique, ouvrages, actions, Humus et Émerveillement compris. Heures de jeu actif, médianes.

| Profil (mode Exigeant) | Niv. 3 | 4 | 5 | 6 | 8e ouvrage | 7e parcelle | Jetons dépensés | Ouvrages, parcelles (travaillées) à 100 h |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Petites pauses (6 graines) | 2 | 3,7 | 6,5 | 11,1 | 32 | 27 | 197 | 15, 14 (10) |
| Régulier (3) | 4 | 7,5 | 12,5 | 18,5 | 38 | 34 | 197 | 15, 14 (8) |
| Marathonien (3) | 3 | 6,9 | 12 | 21 | 60 | 51 | 113 | 12, 9 (9) |
| Week-end (3) | 6 | 9 | 14 | 22 | 63 | 54 | 104 | 12, 8 (8) |

**Refait le même jour avec 50 minutes par jeton et le frein de Fertilité** (deux graines, mode Exigeant ; le tableau ci-dessus date d'avant) : niveau 6 à 17,5 h (petites pauses), 21,5 h (régulier), 22,5 h (marathonien) et 25 h (week-end) ; 104 à 118 jetons dépensés, 12 ou 13 ouvrages, 8 ou 9 parcelles à 100 h ; besoin « âge » 3,2 × 10¹¹. Les modes doux et les pays imposés n'ont pas été rejoués.

En Équilibré et en Paisible, mêmes niveaux à une demi-heure près, 7 à 15 ouvrages et 7 à 9 parcelles.

- **Combien de parcelles se travaillent ?** Au niveau 6 avec quinze ouvrages choisis pour leurs bras et quatre bras gardés pour les actions : 6 en entier en pays moyen ou très bon, 4 en pays médiocre, aucune en mauvais pays. Sans ces bras, ou sans ouvrage : aucune en entier. Ce sont les bras qui limitent, pas la pollution.
- **Pollution.** Une parcelle de prairie agroécologique coûte au domaine 0,2 point d'état en moyenne au plus, 0,7 sur le milieu le plus touché. En intensif, D1 en coûte 0,8 et 2,7, et abîme deux fois plus de terres que la même en A5. Le contrôle trouvait 2 points en moyenne en agrandissant la prairie du domaine : hors de lui, l'eau part ailleurs.
- **Pays.** Mauvais : niveau 4 au mieux, avec ou sans foncier. Médiocre : niveau 5. Le foncier aide le mauvais pays à se nourrir (3 % d'années manquées, contre 97 % pour un témoin qui s'entête au niveau 4).
- **Classement.** Besoin « âge » au pire 4,8 × 10¹¹ (seuil 5 × 10¹¹), sur six graines de petites pauses. À + 2 % de sève par parcelle, il montait à 5,3 × 10¹¹ et la sève doublait ; à + 1 %, 5,1 × 10¹¹. D'où 0,75 %. Besoin « écart » : jusqu'à 7,4 × 10¹³, au-dessus du plafond de 10¹³ comme sans foncier ; l'envoi plafonné doit le rattraper, le délai n'a pas été mesuré ici.
- **Tout bâti** (les 34 ouvrages, impossible en jeu) : 599 Vivres contre 640 avec quinze ouvrages à bras, Émerveillement + 30 % (borné), Fertilité + 4 % par rapport à aucun ouvrage. Rien ne s'emballe.
- **Manqués, déclarés dans `CONNUS`** : hors du mode Exigeant, les joueurs à longues séances ont des vides de 10 à 10,5 h entre deux achats (seuil 10), et le week-end 7 ouvrages au lieu de 8. Un jeton tombe par année close : une heure d'affilée en donne un, deux demi-heures séparées par une absence en donnent deux.

**Non démontré.** Un seul joueur simulé par profil, qui achète bien et tôt ; pays imposés, conduites traditionnelle et intensive : une graine. Aucune partie avec le Kraken, les idées du hameau ou une vraie personne. « Utile » se mesure sur huit buts choisis par nous. En conduite traditionnelle, le niveau 6 affame le village 77 % des années (91 % sans foncier) : l'écran doit proposer de redescendre. Trois actions sont faibles (placettes, enclos, bouleaux) : un point ou un Vivre par an au plus.

**Corrections du contrôle scientifique appliquées.** Moulin sur la rivière du domaine ; rive du port (A3) détachée de la Vasière (A4), qui passe de 27 à 17 arpents ; `enclos` sans bois, Vie auxiliaire + 3 ; `regarnir` monte en dix ans ; `assec` réservé au vivier ; `filtre` − 0,25 et − 0,15 d'azote ; `rucher` unique, Vie auxiliaire − 0,5, rien sur le lait ; `embacle` seulement quand le bois mort menace le pont ; `placettes` + 4, `bouleaux` + 3 ; église sans Humus ; ripisylve de D2 en chantier, forêts de D3, D4, C5 et D5 faciles ; `bande_refuge` ; « Marché sous la halle » ; aucune altitude ; saline aux Prés salés ou à la Pointe du nord. En plus : `roseliere` passe de l'hiver à la fin de l'automne, comme le conseille la note nationale sur les mares. Le budget de triangles et la place de la halle relèvent du moteur : rien n'est fait ici.

**Faits.** `relu: 'oui'` : la page a été ouverte et porte l'affirmation, lue par un outil qui en rend un résumé, jamais en entier. À relire à la source avant l'ouverture.

**Branché au jeu (31 déc. 2026), toujours FERMÉ.** Fermé, l'image est la même au pixel près dans les trois qualités (temps et hasard rejoués à l'identique), et ce que montrent les cinq rubriques aussi.

| Fichier | Rôle |
|---|---|
| `js/jeu/foncier.js` | façade : lire, essayer, agir, relire ; le seul point d'envoi vers `SylveScene.foncier` (`foncEnvoi`) |
| `js/jeu/foncier-vues.js`, `foncier-interface.js` | rubriques Parcelles, Ouvrages, Actions, fiche d'une parcelle ; gestes « f-… », phrases de l'aperçu |
| `js/jeu/foncier-dessin.js`, `foncier-plan.js`, `css/foncier.css` | le plan à la plume (dessin seul), puis la vue en plein écran |
| `js/data-cadastre.js` | traits du plan, **fabriqués** par `node tools/cadastre.js` depuis le relief, les parcelles et les maisons de `hameau.js` ; `--controle` échoue s'il faut le refaire |
| `tests/cadastre.js`, `tests/foncier-ouvert.js` | l'essai ; le lanceur « foncier ouvert », sur le modèle de `version2.js` |

- **Sauvegarde.** `SAVE_V` vaut 7 quand le foncier est ouvert. `agr.parc` porte `foncierSerre(D.fo)`, plus `k`, le niveau du village à l'enregistrement. Un code plus ancien garde `suite` et `parc` dans son bagage (moins de 3 900 caractères au pire, sur 4 000). Au retour, tout revient ; si le village a changé de niveau entre-temps, le chantier en cours s'annule et sa réserve est rendue. Un code en version 6 qui trouve un bagage de version 7 reprend tout de même `suite`, qu'il connaît.
- **Production de référence.** `foncTic` appelle `foncierNote` à chaque pas de l'horloge, sans les effets temporaires ; `foncRenouveau` ferme le cycle.
- **Sève.** Un achat prend d'abord la sève mise de côté, puis complète avec celle que l'on a. Rien n'est versé si l'achat est refusé. La sève versée ne se reprend pas : l'écran le dit.
- **Une parcelle peut être nommée** là où l'on attendait un milieu (jeton refusé, maillon faible, cause d'une charge) : `bName` la connaît.
- **Corrigé le 2 janvier 2027.** Le don d'un niveau tombe dès que le niveau est atteint (`foncTic`), plus à la fin de la saison. Le port ajoute vraiment sa chance à la piste du Kraken (`foncKraken`). Les idées du hameau et la leçon de la grande accélération valent aussi pour les parcelles. La saline exige que sa rive reste un marais. Pendant un chantier de niveau, `domConditions().pret` est faux.
- **Deux appareils.** Si la partie du compte a été enregistrée plus de 90 secondes après la dernière visite d'ici, le jeu demande laquelle garder, même si le score d'ici est plus haut : le gain d'absence suffisait à écraser des achats faits ailleurs (`pullCloud`, `js/jeu/compte.js`).
- **Avant un achat** : « sans parcelle à cultiver, le village ne sera nourri qu'à x % », calculé par le même aperçu que le domaine, joué avec de quoi payer.
- **Redescendre.** Deux années closes de suite sous 90 % des besoins, au niveau actuel, et une récolte toujours trop faible : le Suivi et le Hameau proposent le niveau d'en dessous, seulement s'il nourrit mieux. Rien n'est fait d'office.
- **Le plan.** L'arpenteur dessine, l'achat met en couleur : papier blanc (ne touche rien à toi), encre (à vendre, bloquée ou en chantier), lavis (à toi). Chaque état a aussi son trait, son icône et son mot. Une terre du second cercle n'est bloquée que par les règles (voisine, nombre permis, milieux ouverts). Tout se lit aussi dans la liste du panneau. Police Cardo Italique (OFL, 17 Ko), chargée seulement quand le plan s'ouvre. L'échelle en mètres de la maquette est retirée : elle supposait une valeur non vérifiée.
- **Reste à faire** : toucher une parcelle dans la vue 3D n'ouvre pas sa fiche ; la faune mobile s'arrête au domaine ; l'accélération du Kraken n'a pas été essayée avec le foncier ; une parcelle vue de près n'est ni usée ni cultivée avec autant de détail qu'un milieu du domaine.

## Ouvrages et niveaux à l'écran (31 déc. 2026, FERMÉ)

Moteur : `docs/moteur.md`, « Les ouvrages et les niveaux du hameau ». Jeu : `js/jeu/niveaux.js`, sans effet tant que `DOMAINE.version` vaut 1 ; les ouvrages demandent en plus `FONCIER.ouvert`.

- **Un seul point d'envoi**, `niveauxEnvoi()`, appelé par `hameauEnvoi()`.
- **L'attente se voit.** L'étape du chantier suivant suit la moyenne des conditions : un tiers, deux tiers, tout est prêt. Elle ne recule jamais.
- **Une scène par niveau, jouée une fois.** Elle attend un moment calme : vue de la parcelle, aucun panneau ni message. La partie est enregistrée avant. Un joueur qui a déjà un niveau n'en voit rien d'office ; un niveau perdu puis repris ne rejoue que le chantier ; plusieurs niveaux gagnés d'un coup : la scène du plus haut. « Passer » et Échap à tout moment.
- **« Revoir »** : Domaine › Hameau. Sans 3D : la phrase seule. En « moins d'animations » : une image fixe et la phrase entière.
- **Mémoire** : clé `sylve-niveaux` sur l'appareil, hors de la sauvegarde. Sur un autre appareil, les niveaux déjà acquis comptent comme vus.
- **Halle** : offerte au niveau 4, comme abri ; l'ouvrage « Marché sous la halle » y pose les étals.

## Aspect des milieux : un seul point d'envoi (29 déc. 2026)

`SylveScene.usure(milieu, état)` remplace tout l'état visuel d'un milieu : deux appelants s'effaceraient l'un l'autre, et le moteur ne lit pas la partie. Côté jeu, tout passe donc par `usureEnvoi()` (`js/jeu/aleas.js`), et par rien d'autre ; `node tools/verifier.js` échoue si un second appel apparaît dans `js/jeu/`.

- Chaque source d'usure est une fonction (milieu) → `{ sol, vegetation, eau }` inscrite dans `USURE_SOURCES`. Il y en a deux : le Basculement (`usureBascule`) et, quand un hameau est accueilli, l'état écologique (`usureDomaine` : rien au-dessus de 50, puis par douzièmes).
- L'état envoyé est le **maximum, composante par composante**, de toutes les sources (pour l'eau : nombre contre nombre, ou `vert` et `trouble` séparément dès qu'une source détaille).
- Le jeu mémorise ce qu'il a envoyé (`usureVue`). Il renvoie l'état d'un milieu dès qu'il change (contrôle à chaque pas de l'horloge), tout ce qui n'est pas neutre au démarrage (sans transition, sous l'écran de chargement), et l'état des neuf milieux à chaque entrée et à chaque retour de visite (sans transition, sous le rideau).

## Sauvegarde d'une version plus récente (29 déc. 2026)

Le numéro de version de la sauvegarde (`SAVE_V`) est à 5 depuis les animaux mythiques (30 déc. 2026) ; il était à 4 depuis que le hameau peut être accueilli (29 déc. 2026). Une partie en version 3 se lit telle quelle : `agr.dom` absent vaut `null`. Le domaine (`agr.dom`, 1 500 à 2 300 caractères) tient dans le bagage d'un code en version 3, qui le rend intact ; ce code fait avancer `h` mais pas le domaine : le temps joué ainsi ne compte ni récolte, ni besoin, ni pollution.

**Ce que le code sait faire dès maintenant.** Une sauvegarde dont `v` dépasse `SAVE_V` est chargée, jamais mise de côté ni détruite (`migrate`, `savePlus`, `js/jeu/sauvegarde.js`) :

- ce que le code connaît est lu comme d'habitude ;
- les champs inconnus **du premier niveau et de `agr`** sont gardés tels quels dans `G.plus` (`{ v, haut, agr }`), réécrits à chaque enregistrement dans le champ `plus` de la sauvegarde, et conservés au Renouveau ;
- la sauvegarde réécrite porte `v` = `SAVE_V` (celle du code qui l'écrit) et `plus.v` = la version d'origine ;
- un code qui connaît la version du bagage (`plus.v` ≤ `SAVE_V`) remet d'abord ces champs à leur place, sans remplacer un champ présent (`saveDeballe`), puis lit normalement ;
- le joueur est prévenu une fois par chargement (« Version plus récente »).

Limites voulues : un champ inconnu ailleurs (dans `enc`, `obj`…) est perdu ; un bagage de plus de 4 000 caractères est abandonné (le serveur refuse une sauvegarde de plus de 50 000 octets) ; les champs du bagage n'ont pas vécu pendant que l'ancien code jouait (une horloge gardée dans le bagage n'a pas avancé).

**La règle suivie pour le passage de `accueil` à 1** (à reprendre dès qu'un champ nouveau change ce que le joueur voit) :

1. monter `SAVE_V` à 4 dans le même commit que ce qui pose `accueil` à 1 ;
2. ranger tout champ nouveau au premier niveau de la sauvegarde ou dans `agr`, jamais plus profond, pour qu'un ancien code le garde dans son bagage ;
3. vérifier que le code en ligne juste avant ce commit est au moins celui du 29 décembre 2026 (il sait garder un bagage). Un code plus ancien efface les champs inconnus : ne pas revenir en deçà une fois la version 4 en ligne ;
4. dans `migrate()`, écrire le passage de 3 à 4 (les champs absents prennent leur valeur de départ), et décider, pour chaque champ qui peut revenir d'un bagage, s'il faut le rattraper (par exemple faire avancer `h` du temps de jeu écoulé) ;
5. ajouter à `tests/sauvegarde.js` le cas « version 4 relue par le code de la version 3, puis de nouveau par la version 4 », à côté du cas « sauvegarde d'une version plus récente » qui existe déjà.

**Deux onglets, stockage plein** (même date). Deux onglets ouverts sur la même partie enregistrent chacun leur état : le dernier qui écrit l'emporte, et les achats de l'autre étaient perdus sans un mot. Désormais l'onglet en arrière-plan qui voit l'autre enregistrer cesse d'écrire et se recharge quand on y revient (il reprend la partie la plus récente, et le dit), sauf si la sauvegarde de l'autre onglet est en retard sur lui (moins de cycles, ou moins de sève récoltée en tout) : il garde alors la main et prévient ; deux onglets visibles en même temps continuent d'enregistrer, et le joueur est prévenu une fois. Si l'enregistrement échoue (stockage plein ou refusé), la partie continue et un message le dit, une fois par panne.

## Arbre des naturalistes (classement, 25 déc. 2026)

- Même vue que l'arbre des savoirs, onglet « Classement ». Les joueurs sont posés sur quinze étages selon la sève récoltée en tout (31 déc. 2026 ; cinq avant). Une graine devient un arbre, puis l'arbre une forêt. Les cinq étages d'origine gardent leur nom et leur seuil : personne ne redescend.

| Palier | Sève en tout | Petites pauses | Marathon | Régulier | Assidu |
|---|---|---|---|---|---|
| Graine | 0 | départ | départ | départ | départ |
| Germe | 250 | 6 min | 4 min | 6 min | 4 min |
| Plantule | 3000 | 8 min | 6 min | 10 min | 6 min |
| Jeune plant | 60 k | 8 min | 11 min | 15 min | 11 min |
| Arbrisseau | 1,2 M | 16 min | 27 min | 30 min | 23 min |
| Baliveau | 30 M | 40 min | 58 min | 1,0 h | 1,6 h |
| Arbre | 300 M | 1,1 h | 1,5 h | 2,5 h | 4,9 h |
| Arbre remarquable | 10 Md | 2,7 h | 2,2 h | 4,0 h | 7,0 h |
| Arbre vénérable | 500 Md | 4,4 h | 3,6 h | 6,5 h | 8,0 h |
| Bosquet | 10 Bn | 6,7 h | 7,3 h | 9,0 h | 14 h |
| Bois | 150 Bn | 11 h | 19 h | 16 h | 32 h |
| Forêt | 1 Brd | 18 h | 47 h | 27 h | ~74 h |
| Massif forestier | 5 Brd | 28 h | ~113 h | 51 h | ~157 h |
| Vieille forêt | 20 Brd | 53 h | ~238 h | ~93 h | ~300 h |
| Canopée | 100 Brd | ~116 h | ~568 h | ~182 h | ~638 h |

  Heures de jeu actif, médiane de deux parties par profil (`tools/paliers.js`), hameau traditionnel, sans mythiques, parcelles ni bâtiments ; `~` : prolongé d'après la pente des dernières heures. Les premiers paliers viennent toutes les quelques minutes, les derniers demandent des centaines d'heures. Le plafond du serveur (1 000 milliards par minute d'âge du compte) permet Canopée au plus tôt 70 jours après la création du compte.
- Au-delà de mille milliards, les nombres s'écrivent en Bn (billion), Brd (billiard) et Tn (trillion), l'échelle longue du français.
- On voit au plus 8 joueurs par étage, sa propre place, l'écart avec le suivant et les dix premiers. Hors connexion, on voit sa hauteur sans être classé.
- Aucun joueur fictif : une branche sans joueur affiche « Branche libre ».
- Le classement montre les scores inscrits sur le serveur. Quand celui du joueur est en retard sur sa partie, une phrase le dit sous son total, la même que dans le panneau Compte : « Ton score rejoint le classement petit à petit : … inscrits pour l'instant, sur …. Rien n'est perdu : ta partie est enregistrée à part. » Le montant inscrit est relu sur le serveur, et la place affichée est alors celle de ce montant, pas celle du score réel (29 déc. 2026).

### Le contrôle des scores (28 et 29 déc. 2026, migration 005)

Le score envoyé est la sève récoltée en tout, tous cycles compris (`life + total`). Le serveur ne sait rien de la partie : il ne connaît que l'âge du compte et le dernier envoi accepté. `submit_score` applique donc deux contrôles de vitesse, chacun avec son plafond :

| Contrôle | Règle | Plafond |
|---|---|---|
| depuis le dernier envoi accepté (« écart ») | hausse ≤ plafond × minutes écoulées + 5 000 | 10 000 milliards (10¹³) de sève par minute |
| depuis la création du compte (« âge ») | score ≤ plafond × minutes écoulées, une minute au moins | 1 000 milliards (10¹²) de sève par minute de temps réel |

Un envoi fait moins de 30 s après le précédent, ou un score qui recule, est ignoré sans erreur. Une valeur invalide (négative, infinie, absente, plus de 9 milieux ou de 60 espèces) est refusée. Le score précédent est lu sous verrou : deux envois simultanés du même joueur passent l'un après l'autre, et le second est ignoré.

**La date de création vient de `auth.users`.** Jusqu'à la 004, la fonction la lisait dans `public.profiles`, que chaque joueur pouvait écrire dans sa propre ligne : en reculant cette date, il faisait accepter n'importe quel score (faille reproduite au contrôle du 29 décembre). Deux protections, l'une sans l'autre suffirait : la fonction lit `auth.users`, que le joueur ne peut ni lire ni écrire, et le droit de mise à jour du profil est réduit à la colonne `pseudo`. Le jeu ne lit plus nulle part la date du profil.

**Pourquoi deux plafonds.** Les deux contrôles ne mesurent pas la même chose. Entre deux envois, une rencontre légendaire offre d'un coup 20 minutes de production : il faut un plafond haut. Depuis la création du compte, ces pointes sont noyées dans des jours de jeu et de sommeil : le besoin est cent fois plus bas, et un plafond haut laisserait un compte de trois heures afficher le meilleur score d'un joueur de 60 heures.

Mesure du 28 décembre 2026, rejouée le 29 : 120 parties simulées de 30 et 60 h de jeu actif (huit rythmes de jeu, quatre façons de renouveler, 242 000 envois ; les dix profils de `tools/parties.js` ne le montrent pas, ils cessent de renouveler une fois l'Arbre complet).

| | 10 h de jeu | 30 h | 60 h |
|---|---|---|---|
| Sève par minute, joueur qui renouvelle souvent (médiane) | 2 à 13 × 10⁹ | 15 à 53 × 10⁹ | 30 à 73 × 10⁹ |
| Pointe de sève par minute | | 3,5 × 10¹¹ | 6,1 × 10¹¹ |
| **Besoin « écart »** : plus forte hausse entre deux envois, ramenée à la minute | | 2,2 × 10¹² | 6,8 × 10¹² |
| Sève récoltée en tout | 10¹² à 4 × 10¹³ | 10¹³ à 1,3 × 10¹⁵ | jusqu'à 1,8 × 10¹⁵ |
| **Besoin « âge »** : score ÷ minutes réelles depuis le début de la partie, au pire moment | | 3,5 × 10¹⁰ (30 h d'affilée) | 7,2 × 10¹⁰ (8 h par jour pendant 7 jours) |

- **Écart : 10¹³.** Marge de 1,5 sur la plus forte pointe mesurée. Avec l'ancien plafond (5 milliards), 65 % des envois étaient refusés sur 30 h et 83 % sur 60 h.
- **Âge : 10¹².** Marge de 14 sur le joueur le plus assidu à 60 h, de 29 à 30 h. Aucun des 242 000 envois n'est refusé, ni par un plafond ni par l'autre.

Les autres valeurs essayées pour le plafond d'âge, sur les 24 parties de 60 h, avec le jeu qui plafonne ses envois :

| Plafond d'âge | Sève d'aujourd'hui | Sève × 10 (phase agraire, hypothèse basse) | Sève × 25 (hypothèse haute) | Délai pour qu'un compte neuf affiche 1,8 × 10¹⁵ |
|---|---|---|---|---|
| 5 × 10¹¹ | aucun retard | 1,3 % d'envois en retard, jusqu'à 25 h ; la partie la plus assidue finit à 69 % | 5,8 % ; finit à 28 % | 60 h |
| **10¹²** | aucun retard | 0,05 % d'envois en retard, 14 min au plus (comme avec 10¹³) | 2,8 % ; la partie la plus assidue finit à 55 % | 30 h |
| 2 × 10¹² | aucun retard | comme 10¹² | 2,1 %, 3,8 h au plus (comme avec 10¹³) | 15 h |
| 10¹³ (première version de la 005) | aucun retard | 0,05 % | 2,1 % | 3 h |

10¹² est la plus petite valeur ronde qui ne freine personne aujourd'hui ni avec une sève multipliée par 10. Elle ne couvre pas une multiplication par 25 : le joueur qui joue 8 h par jour verrait alors son score classé décrocher pour de bon. **Avant d'ouvrir la phase agraire, refaire cette mesure** avec un profil qui continue à renouveler ; si le besoin « âge » mesuré dépasse la moitié du plafond (5 × 10¹¹), relever `age_rate` (une ligne, par une migration du même modèle que la 003).

**Le compte créé tard.** Un joueur qui a joué des heures sans compte arrive avec un score que son compte tout neuf ne peut pas justifier. Le serveur ne peut pas le distinguer d'un tricheur : c'est le prix du plafond d'âge, et aucune franchise de départ n'y change rien (elle serait offerte aux deux). Le retard est borné : score à l'inscription ÷ 10¹² minutes de temps réel, que le jeu soit ouvert ou non. Soit 6 h 30 pour 3,9 × 10¹⁴ (30 h de jeu), et 30 h pour le meilleur score mesuré. Sur les parties simulées : inscription après 10 h de jeu, score rejoint en 4 min (médiane), 19 min au pire ; après 30 h, 5 h 30 et 17 h ; après 50 h, 13 h et 24 h. Pendant ce temps le score classé monte chaque minute, et le jeu l'explique.

**Ce que ce contrôle ne fait pas.** Il n'arrête pas un tricheur patient : il borne ce qu'un compte peut afficher (10¹² par minute depuis sa création, soit 1,4 × 10¹⁵ par jour) et refuse les valeurs absurdes. Un compte qui n'a jamais joué peut afficher le meilleur score honnête mesuré après 30 h d'existence. Un meilleur contrôle demanderait de rejouer la partie côté serveur.

**Les scores déjà classés.** La migration ne modifie ni ne supprime aucune ligne. Un compte dont la date aurait été reculée ne garde aucun avantage : son âge réel s'applique dès le prochain envoi, et son score, s'il dépasse ce que cet âge permet, reste affiché sans pouvoir monter. Une requête de constat, à lancer à la main, liste ces scores (README, « Mettre à jour une base existante »).

**Côté jeu : un envoi plafonné** (`sendScore`, `js/jeu/compte.js`).

- Quand le serveur refuse un score pour progression trop rapide, son refus dit ce qu'il aurait accepté (champ `details` de l'erreur : `{"max": …, "par_minute": …, "regle": "age" ou "ecart"}` ; `par_minute` est le rythme de la règle qui a refusé). Le jeu renvoie aussitôt ce maximum. Ensuite, tant que le score réel est au-dessus, il envoie chaque minute ce qui est permis : le score classé rejoint le score réel sans nouveau refus. Deux envois plafonnés au plus par tour.
- Rien n'est perdu : la partie est enregistrée à part (sur l'appareil et dans `saves`), et le score réel finit toujours par être classé. Le panneau Compte et l'onglet Classement l'écrivent en une phrase tant que le rattrapage dure. Le montant « inscrit » de cette phrase est relu sur le serveur (`Cloud.rankedScore`) : un envoi ignoré sans erreur (moins de 30 s) n'y est jamais compté. Aucune fenêtre, aucune alerte.
- Après tout autre échec, le jeu n'insiste pas : l'attente double à chaque échec, de 1 à 32 minutes. Il distingue deux cas. Le serveur a répondu et n'a pas voulu du score (« valeurs hors limites » : une migration manque) : « Le classement n'a pas pris ton score pour l'instant. » Le serveur n'a pas répondu (panne, réseau coupé) : « Le classement ne répond pas pour le moment. » Dans les deux cas la console reçoit un seul avertissement par série d'échecs, avec le message du serveur tel quel.
- Tout cela vit en mémoire (`frein`, `scoreRepos`, `scorePause`, `scoreEnCours`, `scoreEchec`, `scoreDit`, `scoreDoute`, `scoreTour`) : aucun champ dans la sauvegarde. Tout est remis à zéro à la déconnexion et au changement de compte (`scoreOubli`), et un envoi parti pour le compte précédent ne touche plus à rien à son retour.
- Face à un serveur d'avant la migration 005, qui refuse sans rien dire, le jeu refait le calcul lui-même (`Cloud.scoreLimit`, 5 milliards par minute, deux minutes de marge). Il prend la date de création du compte dans la session d'authentification, et l'heure dans l'horloge de l'appareil. Si cette horloge avance de plus de deux minutes, le calcul est trop haut et l'envoi est refusé une seconde fois : le jeu divise alors par deux la hausse qu'il ose déclarer (`scoreDoute`), jusqu'à ce que l'envoi passe. Les deux ordres de mise en ligne fonctionnent donc : le site d'abord, ou la migration d'abord. Une ancienne version du jeu restée ouverte dans un onglet fonctionne aussi avec la nouvelle fonction : elle envoie son score tel quel, et il passe.

**Reste connu.** `big()` et `court()` n'ont pas d'unité au-delà du milliard : 1,3 × 10¹⁵ s'écrit « 1 300 000,00 Md ». Un envoi ignoré sans erreur par le serveur (moins de 30 s après le précédent) est pris pour un succès par le jeu ; l'affichage n'en dépend plus, et l'envoi suivant corrige. Si l'économie change (Humus, phase agraire), refaire la mesure avant de toucher aux plafonds.

## Hors ligne

Hors ligne, la parcelle produit à 25 % pendant 8 h au plus (50 % pendant 12 h avec le savoir Dormance). Les travaux et la restauration continuent ; les rencontres, les ravageurs et le Basculement s'arrêtent.

## Sauvegarde et compte

- La sauvegarde locale est validée au chargement : valeurs non numériques, espèces inconnues et achats au-delà de la limite sont écartés. Une sauvegarde illisible est mise de côté (`sylve-save-corrupt`), jamais écrasée.
- Connecté, si le compte et l'appareil ont deux parties différentes, le joueur choisit laquelle garder ; rien ne se recharge sans lui.
- Le serveur refuse un score dont la progression dépasse 10 000 milliards de sève par minute depuis le dernier envoi accepté, ou 1 000 milliards par minute depuis la création du compte (migration 005 ; 5 milliards pour les deux avant), et ignore les envois espacés de moins de 30 s. Le jeu envoie alors un score plafonné, qui rejoint le score réel au fil des minutes : voir « Le contrôle des scores ».
- Le joueur ne peut modifier que son pseudo dans son profil (migration 005). L'inscription crée le profil, la suppression du compte l'efface : ni l'une ni l'autre ne passent par ce droit.
- Le panneau Compte s'affiche tout de suite, sans attendre le serveur : le compte, les boutons et le mode de jeu d'abord, puis le pseudo et les dix premiers quand ils arrivent (« Chargement de ton pseudo… », « Chargement du classement… »). Si l'attente dépasse une seconde et demie, la zone d'annonces dit « Chargement du compte en cours. », puis « Compte affiché. ». Tant que la connexion elle-même n'est pas établie, le panneau dit « Connexion au compte en cours… ».
- « Synchroniser maintenant » ne répond « Partie synchronisée. » que si la sauvegarde est réellement arrivée sur le compte. Sinon : « La synchronisation n'a pas abouti : le compte ne répond pas. Ta partie reste enregistrée sur cet appareil. » Pendant l'envoi, le bouton dit « Synchronisation en cours… » et reste atteignable au clavier. Une sauvegarde en ligne qui échoue n'est écrite qu'une fois dans la console, jusqu'à la prochaine réussite.

## Fiches naturalistes (déc. 2026)

- Chaque espèce porte sa référence TAXREF (identifiant INPN `cd_nom`, clé GBIF, famille, nom scientifique complet), relevée le 19 décembre 2026 dans la copie de TAXREF publiée sur GBIF. Voir `window.SYLVE.ref` dans `js/data.js`.
- La fiche affiche un volet dépliable « Fiche naturaliste et sources » avec liens vers l'INPN et GBIF.
- « Rôle dans le jeu » est désormais calculé depuis le profil de l'espèce : la fiche n'annonce plus d'effet qui n'est pas codé. Les animaux affichent l'effet réel de leur observation.
- Le ravageur d'une espèce reprend son champ `sensible` (processionnaire, feu bactérien, scolytes…) ; à défaut, pucerons ou chenilles. Les maladies s'assainissent, les insectes se régulent par les auxiliaires.
- Correction : la grenouille verte est une espèce plutôt tolérante ; elle n'est plus présentée comme indicatrice d'une eau de bonne qualité.

## Saisons (25 déc. 2026)

Une saison dure 15 min de jeu. Chacune apporte un avantage, aucune ne pénalise : printemps (rencontres 25 % plus rapprochées), été (récoltes +30 %), automne (Émerveillement +50 %), hiver (chantiers 15 % plus rapides). Les teintes (ocre des feuillus, conifères verts, neige sur ce qui regarde le ciel) sont calculées dans la composition finale : aucun triangle en plus. En qualité basse, seul l'avantage reste.

## Objectifs du cycle

Trois objectifs à la fois, 1 Humus chacun. Quand les trois sont tenus, une nouvelle série deux fois plus exigeante apparaît, sans fin. Une fois la montagne révélée, la carte d'objectif du HUD les suit. Règles : `GOALS` et `goalSet` dans `js/economy.js`.

## Animaux : 24 espèces

Treize espèces s'ajoutent le 25 décembre 2026 (références TAXREF relevées ce jour via GBIF). En 3D, ce sont des déclinaisons (couleurs, taille, bois) des sept modèles existants, dessinées à moins de 26 unités de la caméra. Une espèce jamais vue passe une fois sur deux devant les autres au tirage.

**Le lynx boréal, seul légendaire** (31 déc. 2026, choix du créateur d'en ajouter un ; espèce retenue : seul grand félin sauvage de l'Hexagone, en danger, fragile dans les Vosges). Forêt, 0,2 % des rencontres. Il n'est ni dessiné, ni visable tant qu'il n'a pas été rencontré (`SylveScene.inconnus`) ; ensuite il vit dans la forêt et sur la montagne. Il ne compte pas dans la part de faune observée du domaine (`agrFaune`) : on ne pénalise pas un milieu pour un tirage aussi rare. Sources : fiche espèce et Lynx flash info n° 13 (OFB, 2026), TAXREF 60612.

Le marais en ajoute trois : pélodyte ponctué, avocette élégante et leste à grands stigmas. Source principale du milieu : livret du LIENSs (La Rochelle Université) sur le carbone bleu et les marais littoraux.

## Animaux mythiques et arbres d'idées (30 déc. 2026)

Sept « boss de milieu », quasi introuvables, un par milieu (la mare et la tourbière n'en ont pas). Règles et nombres : `MYTHES` et `IDEES` (`js/economy.js`) ; textes, sources et dessins : `js/data-mythes.js` ; jeu : `js/jeu/mythes.js`, `js/jeu/arbres-idees.js`, `css/mythes.css` ; mesures : `node tools/mythes.js [parties] [heures]` et `node tools/mythes.js --idees` ; essai : `tests/mythes.js`. Ils ne comptent ni parmi les 23 espèces, ni dans la collection naturaliste, ni dans `RAR`.

| Mythique | Milieu | Conditions, toutes à la fois | Explosion |
|---|---|---|---|
| La Bête du Gévaudan | forêt | hiver, 15 chênes et 15 hêtres achetés, cerf déjà observé | ×40, 3 min |
| Le Dodo | friche | été, 15 pieds achetés de chacune des quatre plantes, ni ravageur ni milieu basculé | ×15, 8 min |
| Le Taureau blanc | prairie | printemps, marais ouvert, 15 sauges, 15 marguerites et 15 coquelicots achetés | ×30, 4 min |
| Le Kraken | marais | dans les 10 min qui suivent une pluie d'été (savoir du même nom) | ×60, 2 min |
| L'Oiseau de feu | bocage | automne, 15 pieds achetés des quatre arbustes | ×50, 2 min 30 |
| La Vouivre | ripisylve | été, martin-pêcheur et caloptéryx déjà observés, aucune espèce au-delà de la moitié du couvert de la rivière, ni ravageur ni milieu basculé | ×25, 5 min |
| Gaïa | montagne | les six autres vus, neuf milieux ouverts, diversité d'au moins 12, ni ravageur ni milieu basculé | ×60, 4 min |

- **Piste** (décision du 30 déc. 2026) : un mythique ne vient jamais de lui-même, ni par une rencontre, ni par une sortie naturaliste. Le joueur, s'il le veut, suit la piste d'un seul mythique depuis l'herbier. Chaque minute de jeu actif, si la condition est réunie, une recherche se fait : 0,1 % de chance, deux fois moins qu'un légendaire (0,2 %), pour 45 s d'Émerveillement produit (100 au moins). Condition non réunie ou réserve insuffisante : la piste attend sans rien coûter. Pas de garantie. Le rythme d'une par minute est voulu : avec des recherches achetées en nombre, l'Émerveillement accumulé en absence donnait 36 rencontres en 60 h aux joueurs à petites séances, contre 3 aux autres. La carte du Kraken prévient de ses conséquences durables. La « nuit » n'est pas une condition : dans Sylve, il fait toujours jour, sauf pendant une cinématique.
- **Rien à rater** : les saisons et les pluies reviennent sans cesse ; un mythique arrivé attend (`G.mythes.att`), jeu fermé ou à travers un Renouveau. La rencontre n'est acquise qu'à la fin de la scène, regardée ou passée.
- **Explosion** : un effet temporaire marqué `my`. Elle ne se multiplie pas avec les autres effets (le plus fort l'emporte) ; les rencontres, les sorties et l'absence comptent leur gain sans elle (`seveCalme`), sinon une page fermée au bon moment valait des jours de production. Elle vaut environ deux heures de production (quatre pour Gaïa). Première rencontre : +10 % de sève pour toujours (+25 % pour Gaïa).
- **Plafond du classement** : l'explosion ne dépasse pas 3 × 10¹² de sève par minute à son départ ; au-delà, elle est moins forte et dure plus longtemps (20 min au plus). Dans une partie avancée avec hameau, c'est le cas le plus fréquent.
- **Scène** : `SylveScene.mythe(id, { fin })`, sous le bandeau de récit de la montagne, avec son bouton « Passer » et Échap (`SylveScene.mytheStop`). Garde de 30 s. Sans 3D, en mouvements réduits, ou si le moteur refuse : un écran illustré et le récit. Rejouable depuis la fiche, sans gain.
- **Fiches** : « Le mythe », puis « Ce que l'on sait », jamais mêlés. Une source dont la page n'a pas été relue porte `relu: 'non'` et le jeu l'écrit.

Mesure (24 parties de 60 h, quatre profils, hameau traditionnel, mêmes graines avec et sans mythiques, piste toujours suivie) : première apparition vers 32 h de jeu actif (médianes de 31 à 32 h selon le profil), 2 à 3 rencontres en 60 h, Humus ×0,97 à ×1,15 et sève en tout ×1,03 à ×1,11. Aucune Gaïa. Envois au-dessus du plafond d'écart : 5 sans mythiques, 15 avec, sur 86 249 ; l'envoi plafonné du jeu les rattrape.

**Arbres d'idées.** La Bête ouvre « Sans maître » (principes de l'anarchisme, pour la parcelle) ; l'Oiseau de feu ouvre « La plume partagée » (principes de Marx, pour le hameau). Huit idées chacun, de 40 à 160 Humus. Une idée s'étudie une fois, puis s'applique ou se met de côté sans frais ; quatre au plus à la fois par arbre, chacune gardée au moins une saison. Chaque idée a un avantage et une contrepartie, cite son auteur, son texte et un lien. Chaque arbre a une note « Débats et critiques ». Le ton est celui de l'histoire des idées : ni propagande, ni moquerie. Les phrases d'effet sont écrites à partir des nombres de `IDEES` (`IDEE_DITS`).

- Parcelle : `ideesFacteurs()` multiplie les facteurs par milieu de `production()` ; prix, chantiers, rencontres, sorties, ravageurs et soins passent par `idee('…')` (`js/jeu/etat.js`). La meilleure combinaison pour la sève donne ×1,38.
- Hameau : `C.idees` dans le contexte des règles du domaine. Les parts de rendement s'ajoutent dans la somme bornée de `domRendement()`, donc dans les lignes affichées. Sans hameau, ou domaine en sommeil, elles n'agissent pas.

**La grande accélération : l'arbre que le Kraken impose.** Règles : `ACC` et `acc…` (`js/economy.js`) ; textes et faits : `SYLVE.acceleration` (`js/data-mythes.js`) ; interface : `js/jeu/acceleration.js` ; preuve : `node tools/mythes.js --acceleration`.

- À la première rencontre (ou à l'accueil du hameau, s'il n'est pas encore là), une fenêtre l'annonce. Les trois terres passent en intensif, à leur plus grande emprise, sans jachère ; tout autre réglage est refusé (`verrou`). Les réglages d'avant sont gardés dans `acc.av`.
- Azote, phosphore, terre et ammoniac perdus par les terres tenues sont multipliés par 10, puis 30 après une année active, puis 100.
- La sortie se paie en **Élan** : un par saison vécue par le hameau, absence comprise, sommeil exclu ; un de plus par saison contre 8 Vivres, facultatif. Ni Vivres, ni Humus, ni niveau, ni milieu ouvert ne sont exigés : pas d'impasse. Voie directe : 9 saisons (2 h 15 de jeu actif), 5 avec les appels ; voie prudente : 16.

| Compétence | Élan | Demande | Avantage | Contrepartie, jusqu'à la sortie |
|---|---|---|---|---|
| Mesurer | 1 | | le palier ne monte plus | bras −15 % |
| Doser | 2 | Mesurer | pertes ÷ 3 ; parts cultivées réglables, une au moins | intensif : −20 points de rendement |
| Couvrir et retenir | 2 | Mesurer | pertes ÷ 3 | bras −15 % |
| Rendre la friche, la prairie, la mare | 2 chacune | Mesurer | terre libre, réglages d'avant rendus, pertes normales | fin des grosses récoltes, montée en régime à zéro |
| Restaurer la mare | 3 | Rendre la mare | la moitié de la vase en moins, charge deux fois plus rapide à redescendre, pour toujours | pas de pêche pendant 4 saisons |
| Sortir de l'engrenage | 2 | les trois terres | toutes les contreparties s'effacent ; −15 % de pertes pour toujours | |

- **×10 contre ×100.** Les charges plafonnent à 100 : après trois ans, la mare est à 98 à ×10 et à 99,8 à ×100, le marais à 96 et 99,5. Sur les jauges, la différence ne se voit pas. Trois choses la portent : le nombre affiché « la mare reçoit N fois ce qu'elle supporte » (44, 134, 446), sans plafond ; un dépôt dans la vase, règle ajoutée (16, 36, 105) ; donc la durée du retour (eau claire 6,25, 6,75 et 7,25 ans après la sortie). L'écart de durée reste modeste.
- **Gardes.** Paisible : charges limitées à 75 comme avant, aucun milieu sous ×1. Sommeil : le verrou n'agit pas, mais l'Élan ne vient pas ; au réveil, tout reprend. Absence : l'Élan vient, le palier ne monte pas, aucun état ne descend. Renouveau : l'accélération continue. La sève ne peut que baisser : rien de plus pour le classement.
- **Sauvegarde** : `agr.acc`, gardé dans le bagage d'un code en version 4. Une terre changée par ce code est reprise en intensif au retour.

**Sauvegarde** : `SAVE_V` passe à 5. `mythes` (`{ vus, att, idees }`) est au premier niveau : un code en version 4 le garde dans son bagage et le rend intact (`tests/sauvegarde.js`, « versions 4 et 5 »). Sans mythique vu, les règles sont celles d'avant, au bit près (`tools/parite.js`).

## Jetons du hameau (30 déc. 2026)

Un jeton se gagne à la clôture d'une année du domaine passée **en entier** au niveau 3, en mode Exigeant, besoins couverts à 98 % sur l'année et sans cueillette de secours, sans qu'aucun milieu ouvert soit tombé à l'état « mauvais » (moins de 25). Règle : `DOMAINE.jeton`, `domJetonFaute` et `domCloture` (`js/economy.js`). Une condition perdue en cours d'année l'est jusqu'à la clôture (`an.jr`) : changer de mode la veille du bilan ne sert à rien. L'absence fait avancer l'année, mais un jeton demande aussi **50 minutes de jeu actif depuis le précédent** (31 déc. 2026 ; 30 minutes le premier jour). Sans cette règle, 100 h de jeu en donnaient 1 016 à un joueur à petites séances, 478 à un joueur régulier et 194 à un marathonien ; avec elle, 196, 192 et 162. Mais une année dure 60 minutes : à 30 minutes, deux courtes séances séparées par une absence valaient deux jetons, une heure d'affilée un seul. Jusqu'au niveau 6, avec ouvrages et parcelles, l'écart allait de 97 à 184. À 50 minutes, les quatre rythmes en gagnent de 94 à 106 en 100 h.

Total dans `agr.dom.jet`, gardé au Renouveau. Il ne se dépense pas et ne recule pas. Il s'affiche dans Domaine › Hameau, dans les bilans et au classement, à côté de la sève : **l'ordre du classement reste celui de la sève**. Serveur : `supabase/migrations/006_jetons.sql`, un jeton par heure au plus.

Mesure (`tools/domaine.js`, 20 ans, mode Exigeant) : 15 à 17 jetons avec un pays légué en bon ou moyen état ; avec un pays médiocre, 0, 15 ou 17 selon la conduite ; aucun avec un mauvais pays ou sans pratique.

## L'invitation à donner son avis (30 déc. 2026)

Au niveau 3 du hameau, une fenêtre propose un questionnaire sur un autre site (`js/jeu/enquete.js`, adresse : clé `enquete` de `js/config.js`, essai : `tests/enquete.js`). **Une fenêtre, pas un message** : le message n'a qu'un bouton, s'efface en douze secondes et partage une file où il peut être perdu ; ici il faut trois réponses et le temps de lire qu'on change de site. Pour déranger peu, elle attend que le message du niveau soit parti et un moment calme : ni scène, ni autre fenêtre, ni ravageur, ni geste depuis trois secondes. Un joueur déjà au niveau 3 la voit une fois, vingt secondes au moins après son arrivée.

« Plus tard », Échap ou page fermée : une seule relance, après une saison ou à la visite suivante (un rechargement ne compte pas). « Non merci » ou lien ouvert : plus jamais. Un lien discret reste dans Domaine › Hameau et dans le panneau Compte. La réponse est gardée sur l'appareil (`sylve-enquete`), hors de la sauvegarde ; si l'appareil ne peut pas la retenir, le jeu ne propose que le lien. Aucune récompense, pour ne pas fausser les réponses ; rien de la partie dans l'adresse, aucun suivi.

## Le guide (31 déc. 2026)

Trois niveaux d'aide, du plus court au plus complet : sept bulles de départ, un conseil la première fois qu'un système apparaît, une page « Guide » toujours ouverte. Textes : `js/data-guide.js`. Code : `js/jeu/guide.js`, `conseils.js`, `aide.js`, `css/guide.css`. Essai : `tests/guide.js`.

**Principes.** Apprendre en jouant ; une idée à la fois, au moment où elle sert ; ne jamais bloquer ; tout peut se passer, se couper et se rouvrir. Pas de mur de texte : deux phrases par bulle, moins de 115 mots par page.

**Sur quoi cela s'appuie**, et ce qui a vraiment été lu :

| Travail | Ce qu'on en retient | Niveau de lecture |
|---|---|---|
| Andersen et al., « The Impact of Tutorials on Games of Varying Complexity », CHI 2012 ([page](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/), [article](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/chi2012.pdf)) | Plus de 45 000 joueurs, trois jeux. Dans le plus complexe, des consignes données en situation allongent le temps de jeu de 29 % ; données d'avance, de 12 %. Dans les deux jeux simples, presque aucun effet. Restreindre les gestes du joueur n'aide pas. Un simple bouton d'aide a des effets mêlés. | Résultats extraits de l'article par un outil de lecture, pas relus ligne à ligne. Jeux gratuits de 2012 ; le temps de jeu n'est pas l'apprentissage. |
| Mayer et Moreno, « Nine Ways to Reduce Cognitive Load in Multimedia Learning », 2003 ([article](https://www.uky.edu/~gmswan3/575/9_ways_to_reduce_CL.pdf)) | Découper à un rythme choisi par l'apprenant, retirer l'accessoire, placer les mots près de ce qu'ils décrivent. | Même lecture outillée. Leçons animées, pas des jeux ; le découpage et la proximité ne reposent là que sur une étude chacun. |
| Carroll, « Minimalist Training », 1984 ([résumé](https://pure.psu.edu/en/publications/minimalist-training/)) | Des consignes réduites au minimum. | Résumé seulement. |
| Nielsen, « Progressive Disclosure » ([page](https://nngroup.com/articles/progressive-disclosure/)) | L'idée de montrer d'abord l'essentiel, le reste à la demande. | **Page non lue** (accès limité lors de la préparation) : principe connu par ailleurs, à vérifier avant de la citer. |

Sylve a beaucoup de systèmes qui arrivent sur des dizaines d'heures : le cas où l'aide en situation semble payer. Rien ne prouve pour autant que ce guide-ci fonctionne : il faudrait voir de vrais débutants jouer.

**Le départ** (`TUTO`). Sept bulles : sève, planter, carte du prochain milieu, palier, variété, chantier, guide. Les gestes attendus sont de vrais gestes du jeu. Un geste déjà fait n'efface pas l'idée : la bulle la dit autrement, une fois. Si le chantier est prêt avant le palier ou la variété, elles cèdent la place ; un conseil les reprendra. « Revoir le guide de départ » montre les mêmes bulles à lire, sans rien attendre.

**Les conseils** (`CONSEILS`). Vingt-six déclencheurs, du plus pressant au moins pressant. Un conseil vient si le guide de départ est fini, la vue libre (ni scène, ni fenêtre, ni message, ni panneau), et le joueur au repos depuis 1,5 s ; 45 s au moins entre deux, 3 min chez un joueur avancé. Affiché moins de 4 s puis interrompu, il reviendra ; sinon plus jamais. À chaque chargement, ce que la partie montre comme déjà pratiqué est marqué vu (`conseilConnus`) : une vieille partie, ou une partie reprise sur un autre appareil, ne reçoit que le neuf. L'invitation à donner son avis passe avant eux. État : `sylve-conseils`, sur l'appareil, hors de la sauvegarde ; effacé avec la partie, comme `sylve-tuto`.

**La page « Guide »**. C'est une vue, comme l'herbier et l'arbre : mêmes gestes, même Échap, et les messages du jeu restent visibles. Elle n'a pas d'onglet : un bouton rond « ? » flotte sur la parcelle, et le panneau Compte y mène aussi. Dix thèmes, une page par système.

- **Aucun nombre écrit à la main** : `{clé}` est remplacé par `guideValeurs()`, les tableaux et schémas (`GUIDE_BLOCS`) lisent les règles. Les quantités dites en mots (« un tiers de la vase ») sont vérifiées par l'essai. Les constantes des rencontres, qui étaient écrites dans `rencontres.js`, sont passées dans `RENC` (`js/economy.js`), sans changer de valeur.
- **Ce qui n'est pas ouvert** : une page peut annoncer sans dévoiler (`avant`), ne pas être listée mais comptée (le hameau), ou rester secrète (`secret` : arbres d'idées, grande accélération), même pour la recherche. La page des mythiques ne donne ni nom, ni condition.
- **Pages réservées à une version du domaine** : `version: 2` (la page n'existe pas en version 1, même pour la recherche) et `v2: { … }` (ce qui change dans une page ou un conseil). Les six autres terres et les niveaux 4 à 6 y sont déjà.
- **Pages réservées au foncier** : `version: 3` et `v3: { … }`, lues quand `foncierOuvert()`. Trois pages (parcelles, ouvrages, actions) et la page des jetons s'y adaptent. Le tableau des niveaux s'allonge tout seul.

La rareté « Légendaire », longtemps annoncée sans animal, a le sien depuis le 31 décembre 2026 : le lynx boréal. Tant que la forêt est fermée, ce tirage donne encore un animal épique.

## Mises en scène

- Palier d'espèce : une vague de lumière dorée part de l'espèce. Rencontre : colonne de lumière à la couleur de la rareté, et vague si elle est au moins peu commune.
- Pluie d'été : la pluie tombe et la lumière baisse. Ravageurs : un essaim entoure les pieds atteints.
- Renouveau : les feuilles tombent, deviennent humus, un germe sort. La partie est enregistrée avant la scène ; « Passer » la coupe.
- Arbres : port et nuance propres à chaque pied.
