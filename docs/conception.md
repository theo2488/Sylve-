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

La parcelle mesure 42 × 31 unités (déc. 2026 ; 30 × 22 avant), soit deux fois plus de surface. Les plantes sont un quart plus grandes pour rester lisibles, mais **leur nombre ne change pas** : il règle la production. La caméra plonge un peu plus et se rapproche, pour que la parcelle occupe l'écran et que le pays reste un décor.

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

**Modes** (panneau Compte, modifiables à tout moment) :

| Mode | Ravageurs | Basculement | Mort de plantes |
|---|---|---|---|
| Paisible | non | non | non |
| Équilibré (défaut) | oui | oui | non |
| Exigeant | oui | oui | un plant acheté de l'espèce touchée meurt chaque minute de pullulation |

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
- rappel de pause après 2 h, désactivable.

Raretés : Commune 70 % ●, Peu commune 22 % ◆, Rare 6,5 % ★, Épique 1,3 % ⬢, Légendaire 0,2 % ✿.

## 6. L'économie

Les valeurs sont dans [`js/economy.js`](../js/economy.js) :
- rendement d'un objet = max(S, 0,5) × palier du biome, en sève par minute ;
- paliers : friche 0,1 · prairie 0,3 · mare 1 · bocage 3 · forêt 8 · ripisylve 20 · tourbière 50 · marais 100 · montagne 200 ;
- prix du premier achat = rendement × 25 ; chaque achat suivant coûte 15 % de plus.

Durée de vie mesurée par `node tools/parties.js` (120 parties, dix profils de joueurs, rencontres et absences comprises), 28 décembre 2026 :

| Profil | Montagne | Montagne, arbre et 23 animaux | En jours |
|---|---|---|---|
| Petites pauses | 1 h 28 | 3 h 27 | 6 |
| Marathonien | 1 h 31 | 2 h 43 | 0,3 |
| Régulier | 3 h 00 | 7 h 45 | 7 |
| Week-end | 4 h 00 | 5 h 25 | 15 |

Depuis que les chantiers ne coûtent plus rien, les cycles qui suivent un Renouveau rouvrent les milieux plus vite (les récoltes ne les freinent plus).

## 7. La direction artistique : « heure dorée »

- **3D stylisée** en formes géométriques simples (three.js r128), sous une lumière chaude de fin d'après-midi.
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

**Les menus.** Au doigt, la fiche, la pépinière, les listes, le compte, le choix du milieu, l'herbier et l'arbre des savoirs se glissent vers le bas pour revenir à la parcelle (`js/jeu/gestes.js`). Le geste ne part que si le contenu est déjà tout en haut : sinon, c'est un défilement ordinaire. Un tiers de la hauteur, ou un geste vif, suffit ; en deçà, le menu revient en place. Une petite poignée le signale sur les écrans tactiles. Sans le geste : le bouton de fermeture, Échap ou l'onglet « Parcelle ».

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

## Rencontres et sorties naturalistes (déc. 2026)

- Une rencontre d'animal survient toutes les 2 à 4 min de jeu actif (onglet visible), parmi les animaux des milieux révélés.
- Raretés affichées dans l'herbier : commune 70 %, peu commune 22 %, rare 6,5 %, épique 1,3 %, légendaire 0,2 %. Une rencontre rare ou mieux est garantie au plus tard à la 40e.
- Observer donne 30 s à 20 min de production selon la rareté, plus un effet propre à l'animal (bonus temporaire d'un milieu, Émerveillement, plants offerts).
- La première observation d'une espèce ajoute un bonus permanent de sève (0,5 % à 8 %).
- L'Émerveillement paie une « sortie naturaliste », qui provoque une rencontre à la demande ; son coût augmente de 25 % à chaque sortie.
- La pépinière signale le « Meilleur choix » : le prochain plant qui rapporte le plus de sève par sève dépensée.


## Renouveau, Humus et Arbre des savoirs (déc. 2026)

- Le Renouveau devient possible une fois la haie plantée, s'il rapporte au moins 1 Humus. Humus = ⌊(sève récoltée pendant le cycle / 3 000)^0,4⌋ : 1 à la haie, 3 à la forêt, 10 à la ripisylve, 37 à la tourbière, 100 à la montagne.
- On repart de la friche. On garde l'Humus, les savoirs, les animaux observés (et leur bonus), le mode, et le score du classement (sève de tous les cycles).
- Chaque Humus gagné ajoute 2 % de sève, pour toujours.
- L'arbre compte 4 branches de 4 savoirs (1, 3, 10 et 25 Humus) et 4 pivots (15 Humus, qui demandent les deux premiers savoirs des deux branches reliées), soit 216 Humus. Effets : `SKILL` dans `js/economy.js`.
- Au pied de l'arbre, le **terreau** s'approfondit sans limite : +4 % de sève par couche, pour 2 × 1,35ⁿ Humus.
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

## Arbre des naturalistes (classement, 25 déc. 2026)

- Même vue que l'arbre des savoirs, onglet « Classement ». Les joueurs sont posés sur cinq étages selon la sève récoltée en tout : Graine, Plantule (3 000, la haie), Arbrisseau (1,2 M, la rivière), Arbre (300 M, la montagne), Arbre remarquable (10 Md).
- On voit au plus 8 joueurs par étage, sa propre place, l'écart avec le suivant et les dix premiers. Hors connexion, on voit sa hauteur sans être classé.
- Aucun joueur fictif : une branche sans joueur affiche « Branche libre ».

## Hors ligne

Hors ligne, la parcelle produit à 25 % pendant 8 h au plus (50 % pendant 12 h avec le savoir Dormance). Les travaux et la restauration continuent ; les rencontres, les ravageurs et le Basculement s'arrêtent.

## Sauvegarde et compte

- La sauvegarde locale est validée au chargement : valeurs non numériques, espèces inconnues et achats au-delà de la limite sont écartés. Une sauvegarde illisible est mise de côté (`sylve-save-corrupt`), jamais écrasée.
- Connecté, si le compte et l'appareil ont deux parties différentes, le joueur choisit laquelle garder ; rien ne se recharge sans lui.
- Le serveur refuse un score dont la progression dépasse 5 milliards de sève par minute (migration 003) depuis la création du compte ou depuis le dernier envoi, et ignore les envois espacés de moins de 30 s.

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

## Animaux : 23 espèces

Treize espèces s'ajoutent le 25 décembre 2026 (références TAXREF relevées ce jour via GBIF). En 3D, ce sont des déclinaisons (couleurs, taille, bois) des sept modèles existants, dessinées à moins de 26 unités de la caméra. Une espèce jamais vue passe une fois sur deux devant les autres au tirage.

Le marais en ajoute trois : pélodyte ponctué, avocette élégante et leste à grands stigmas. Source principale du milieu : livret du LIENSs (La Rochelle Université) sur le carbone bleu et les marais littoraux.

## Mises en scène

- Palier d'espèce : une vague de lumière dorée part de l'espèce. Rencontre : colonne de lumière à la couleur de la rareté, et vague si elle est au moins peu commune.
- Pluie d'été : la pluie tombe et la lumière baisse. Ravageurs : un essaim entoure les pieds atteints.
- Renouveau : les feuilles tombent, deviennent humus, un germe sort. La partie est enregistrée avant la scène ; « Passer » la coupe.
- Arbres : port et nuance propres à chaque pied.
