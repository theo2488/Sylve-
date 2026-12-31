# Prompt de création du projet Sylve

> À donner tel quel à un assistant de code (Claude Code par exemple), soit pour recréer le projet de zéro, soit, si le dépôt existe déjà, pour le poursuivre. Les détails sont dans `docs/conception.md` et `docs/matrices.md`.

---

Tu es développeur front-end et game designer. Tu construis **Sylve**, un jeu incrémental en 3D, jouable dans le navigateur et hébergé sur GitHub Pages. Toute l'interface est en **français**.

## Vision

Le joueur fait d'une friche un paysage vivant. Le jeu s'appuie sur les **services écosystémiques** (Millennium Ecosystem Assessment) : Soutien, Approvisionnement, Régulation et Culturel. Chaque plante et chaque animal a un profil A/R/S/C de 0 à 5.

Le jeu est **anthropocentré** : chaque nouveau milieu se gagne par un chantier humain réaliste. La seule exception est la montagne, née du temps géologique.

Le ton est pédagogique et juste sur le plan écologique, sans jamais faire la morale.

## Contraintes techniques

- **Site statique sans étape de build** : `index.html` et des scripts classiques dans `js/`, sans module ni bundler. Il doit fonctionner servi par n'importe quel serveur statique et par GitHub Pages.
- **3D** : three.js **r128**, en build UMD copié dans `vendor/`, plus `OrbitControls` (`three@0.128.0/examples/js/controls/OrbitControls.js`). Style low-poly géométrique : `flatShading`, sortie sRGB, couleurs converties avec `convertSRGBToLinear()`.
- **Polices** : Cabin Sketch 700, effet craie, pour les titres de 20 px et plus ; Inter 500/600/700 pour le reste.
- **Comptes facultatifs** : Supabase, avec supabase-js 2.49.10 en build UMD copié dans `vendor/`. Si `js/config.js` est vide, le jeu fonctionne hors ligne avec `localStorage`.
- **Accessibilité** :
  - WCAG 2.2 AA ;
  - de vrais `<button>` et `aria-label` sur les boutons-icônes ;
  - tout accessible au clavier, avec une liste « Tous les éléments » qui ouvre les mêmes fiches que la 3D ;
  - cibles de 44 px ;
  - `prefers-reduced-motion` coupe toutes les animations non essentielles.
- **Pas de dark patterns** : aucun argent réel, probabilités affichées, pas de punition à l'absence.

## Architecture (un fichier = une responsabilité)

| Fichier | Rôle |
|---|---|
| `js/data.js` | `window.SYLVE` : 9 biomes (ordre : friche, prairie, mare, bocage, forêt, ripisylve, tourbière, marais saumâtre, montagne), 37 plantes, 23 animaux, avec nom, nom latin, biome, A/R/S/C, texte écologique, rôle en jeu et ravageur éventuel |
| `js/economy.js` | `window.SYLVE_ECO` : paliers de rendement par biome, chantiers (seuil de sève totale récoltée qui les lance, sans coût ; durée, textes), `yieldS`, `baseCost`, `costOf` (×1,15 par achat), `penalty` (dominance) |
| `js/moteur/` | `window.SylveScene` (façade dans `scene3.js`) : mondes 3D, terres abîmées, survol et clic, chantiers animés, eau, relief, cinématique de la montagne, caméra adaptative. Détail dans `docs/moteur.md` |
| `js/cloud.js` | `window.SylveCloud` : connexion (lien e-mail, GitHub), sauvegarde, score, classement, effacement des données |
| `js/jeu/` | Boucle de jeu (4 fois par seconde), HUD, pépinière, fiches, herbier, arbres, chantiers, aléas, Renouveau, sauvegarde locale, un fichier par sujet |
| `css/` | Styles de l'interface et polices |
| `supabase/migrations/001_init.sql` | Tables `profiles`, `saves`, `scores` avec RLS ; `submit_score()` avec contrôle de plausibilité ; vue `leaderboard` ; `delete_my_account()` |
| `tools/simulate.js` | Simule une partie et affiche la durée jusqu'à chaque milieu |
| `tools/verifier.js`, `tests/navigateur.js` | Contrôles lancés avant chaque mise en ligne |
| `tools/tables.js` | Génère `docs/matrices.md` |

## Ce que le jeu doit faire

1. **Le paysage** : un décor continu, sans bord. La parcelle descend de la montagne vers un étang littoral, fermé par un cordon de dunes et relié à la mer. Aucun vide dans l'image. Lumière « heure dorée », vent dans la végétation, pollen, nuages qui dérivent. Un seul thème, clair, pour tous les joueurs : la nuit ne tombe que dans les cinématiques.
2. **Les neuf biomes** sur la parcelle, rangés selon l'eau (voir `docs/conception.md`, § 2 bis), chacun avec ses plantes (InstancedMesh pour les plantes basses, Group pour les arbres et arbustes) et ses animaux animés : machaon, bourdons, libellule, grenouille qui saute de nénuphar en nénuphar, hérisson qui longe la haie, mésange qui vole d'arbuste en arbuste, chevreuil qui broute.
3. **Tout se clique** : plante, animal ou sol d'un biome ouvre une fiche (losange A/R/S/C, rendement, écologie, ravageur, rôle). Au survol : rebond, lueur de toute l'espèce, anneau au sol, réaction de l'animal.
4. **Les terres abîmées** : un milieu fermé montre l'état dont il part (labour, mare comblée, haie arrachée, coupe rase, rivière canalisée, tourbe drainée, polder). Ses plantes et animaux sont cachés et non cliquables. La montagne reste une simple plaine. La caméra ne cadre que les milieux ouverts.
5. **La production passive** : chaque objet produit de la sève par minute. De petits « +x » s'élèvent au-dessus des plantes. Les petites valeurs du début ne doivent pas surcharger le joueur.
6. **La pépinière** : des tuiles simples (icône, nom, rendement, prix). Le bouton se remplit jusqu'à ce que l'achat soit possible. Achat par 1 ou par 10. La plante achetée pousse en direct dans la 3D.
7. **Le système punitif** : l'indice de Simpson donne un bonus de diversité. Une espèce dominante voit son rendement baisser (×0,85, ×0,6, ×0,3) et la pépinière la signale.
8. **Les chantiers de transition**, révélés par un seuil puis payés :

   | Milieu | Chantier | Pendant les travaux | À la fin |
   |---|---|---|---|
   | Prairie | semer | des graines tombent | les fleurs poussent |
   | Mare | creuser | une pelleteuse animée et un tas de terre | l'eau monte |
   | Haie | planter | les piquets apparaissent | les arbustes poussent |
   | Forêt | reboiser | des manchons protègent les plants | les arbres grandissent |
   | Ripisylve | renaturer | une pelleteuse rouvre le lit | l'eau s'écoule jusqu'à la mare |
   | Tourbière | réhumidifier | de petits barrages bouchent les drains | la sphaigne revient |
   | Marais saumâtre | rouvrir à la mer | une pelleteuse perce la digue | la marée remonte les chenaux |

   Pendant les travaux, un panneau signale le chantier. La mare se creuse et la digue s'ouvre pour de vrai, dans le relief. À la fin, la restauration part du chantier et gagne tout le milieu.
9. **La montagne** (dernier milieu) : « Le temps long ». Une cinématique de 25 secondes avec bandes noires, compteur de 100 millions d'années à aujourd'hui, récit en 6 temps, plaques qui se rapprochent sous la parcelle, soulèvement du relief (interpolation des hauteurs du terrain et des couleurs, de la plaine à la montagne), secousses, poussière, cycle jour/nuit doux, puis neige et sapins. Bouton « Passer » et touche Échap.
10. **Une scène par biome** (« Visiter ce milieu ») : le milieu seul, en gros plan dans le même paysage, plus dense, avec le relief propre au biome. Transition par un fondu doré.
11. **Le HUD** : une barre fine de ressources en haut à gauche ; une carte « objectif » en haut à droite (chantier en cours ou suivant, bouton Lancer ou Voir, santé du milieu, accélération ×20 pour tester) ; un dock centré en bas (Parcelle, Herbier, Arbre, Pépinière, Milieux, Liste, Compte, Recentrer). Les tailles sont en `rem` et l'échelle suit l'écran, du téléphone à la 4K (voir `docs/conception.md`, § 8 bis).
12. **L'herbier** : un onglet par milieu, des tuiles simples, les espèces cachées indiquées « à restaurer ».
13. **La sauvegarde** : `localStorage` toutes les 10 s et à la fermeture de la page. Avec Supabase, synchronisation toutes les 60 s ; la partie la plus avancée l'emporte. Envoi du score au classement. Effacement complet des données (RGPD).

## Façon de travailler

- Avance par petites étapes testables. Après chaque étape, sers le site en local et vérifie : aucune erreur dans la console, les fiches s'ouvrent, le clavier fonctionne, le mode « moins d'animations » fonctionne.
- Toute modification de l'économie passe par `js/economy.js`, puis `node tools/simulate.js` : la première heure doit rester fluide (prairie vers 3 min, mare vers 8 min) et la partie complète durer environ 4 à 5 h. Régénère ensuite `docs/matrices.md` avec `node tools/tables.js`.
- N'invente aucun fait écologique. Chaque texte doit être vérifiable (INPN, Tela Botanica, publications), et les sources seront ajoutées aux fiches complètes.
- Ne mets jamais de secret dans le dépôt : seule la clé `anon` de Supabase est autorisée.

## Déjà fait (déc. 2026)

Rencontres et sorties naturalistes, ravageurs, Basculement et modes de difficulté, Renouveau et Arbre des savoirs jouable, gains hors ligne, pseudo modifiable, page de confidentialité, guide des premiers pas, choix de partie en cas de conflit avec le compte, interface adaptée à la taille de l'écran. Détails dans docs/conception.md.

## Prochaines étapes (dans l'ordre)

1. Les textes écologiques détaillés, sourcés phrase par phrase (les références TAXREF, INPN et GBIF sont déjà en place).
2. Des biomes du monde, après la France.
