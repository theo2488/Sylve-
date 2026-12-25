# Sylve

Sylve est un jeu incrémental en 3D, jouable dans le navigateur. Tu fais d'une friche un paysage vivant en t'appuyant sur les **services écosystémiques** :
- chaque plante produit de la sève ;
- une pépinière permet d'en acheter d'autres ;
- des chantiers humains (semer, creuser une mare, planter une haie, renaturer une rivière…) révèlent un à un huit milieux cachés sous la brume ;
- la montagne, elle, naît d'une cinématique sur le temps géologique.

- **Univers** : nature de France tempérée, 8 biomes, 32 plantes et 7 animaux, chacun avec sa fiche écologique.
- **Technique** : site statique, HTML, CSS et JavaScript sans étape de build, avec three.js r128 chargé depuis un CDN.
- **Comptes** (facultatifs) : Supabase, pour la connexion par lien e-mail ou GitHub, la sauvegarde en ligne et le classement.
- **Hébergement** : GitHub Pages, déployé automatiquement à chaque push sur `main`.

## Jouer en local

N'importe quel petit serveur web suffit. Les fichiers doivent être servis, pas ouverts en `file://` :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Sans configuration, la partie est enregistrée sur l'appareil (localStorage) toutes les 10 secondes.

## Mettre le jeu en ligne (GitHub Pages)

1. Crée un dépôt sur GitHub, par exemple `sylve`, et pousse ce dossier sur la branche `main` :
   ```bash
   git init
   git add .
   git commit -m "Sylve : première version"
   git branch -M main
   git remote add origin https://github.com/TON-COMPTE/sylve.git
   git push -u origin main
   ```
2. Sur GitHub : **Settings › Pages › Build and deployment › Source : GitHub Actions**.
3. Le workflow `.github/workflows/deploy.yml` vérifie les scripts, puis publie le site. L'adresse s'affiche dans l'onglet **Actions**, sous la forme `https://TON-COMPTE.github.io/sylve/`.

## Activer les comptes (Supabase, facultatif)

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. Dans **SQL Editor**, colle le contenu de `supabase/migrations/001_init.sql` et exécute-le. Il crée les profils, les sauvegardes, les scores, les règles d'accès, le contrôle des scores et le classement.
3. Dans **Authentication › URL Configuration**, mets l'adresse de ton site GitHub Pages en *Site URL* et dans les *Redirect URLs*.
4. (Facultatif) Dans **Authentication › Providers**, active GitHub en suivant les instructions de Supabase.
5. Dans **Project Settings › API**, copie l'**URL du projet** et la clé **anon public** dans `js/config.js`.

La clé `anon` est faite pour être publique : chaque joueur ne peut lire et écrire que ses propres données, grâce aux règles RLS. Ne mets **jamais** la clé `service_role` dans le dépôt.

À savoir : sur l'offre gratuite, Supabase met en pause un projet resté inactif une semaine. Il suffit alors de le relancer depuis le tableau de bord.

## Structure

```
index.html                    page du jeu (interface, styles, HUD)
js/config.js                  configuration Supabase (vide = jeu hors ligne)
js/data.js                    biomes, plantes, animaux : profils A/R/S/C et textes écologiques
js/economy.js                 règles économiques partagées : rendements, prix, chantiers, pénalités
js/moteur/                    moteur 3D : noyau, ciel, terrain, eau, flore, faune, effets, scene3 (façade SylveScene)
js/cloud.js                   comptes, sauvegarde en ligne, classement (Supabase)
js/app.js                     interface, boucle de jeu, pépinière, fiches, herbier, arbre, Renouveau
vendor/                       three.js r128, OrbitControls, supabase-js 2.49.10 (copies locales, licence MIT)
fonts/                        polices Cabin Sketch et Inter (copies locales, licence OFL)
confidentialite.html          données et confidentialité
supabase/migrations/001_init.sql   schéma de la base et règles d'accès
supabase/migrations/002_scores_stricts.sql   contrôles du classement et des sauvegardes
tools/simulate.js             simulation d'équilibrage (node tools/simulate.js)
tools/parties.js              fait jouer 120 parties à dix profils de joueurs (durée de vie, blocages)
tools/savoirs.js              mesure l'effet de chaque savoir de l'arbre
tools/tables.js               génère docs/matrices.md depuis les données
docs/conception.md            document de conception
docs/matrices.md              matrices de valeur environnementale (générées)
PROMPT.md                     prompt pour recréer ou poursuivre le projet avec une IA
CLAUDE.md                     conventions pour Claude Code
```

## Équilibrage

Toute l'économie est dans `js/economy.js`. Après une modification :

```bash
node tools/simulate.js     # durée simulée jusqu'à chaque milieu
node tools/tables.js       # met à jour docs/matrices.md
```

Durées actuelles (simulation, premier cycle sans savoirs) : prairie ≈ 3 min 30, mare ≈ 9 min, haie ≈ 26 min, forêt ≈ 1 h 03, ripisylve ≈ 1 h 41, tourbière ≈ 2 h 53, montagne ≈ 4 h 21.

## Feuille de route

- [x] Île 3D, 8 biomes, scènes de biome, brume, pépinière, herbier
- [x] Chantiers de transition animés et cinématique de la montagne
- [x] Sauvegarde locale validée, comptes Supabase, sauvegarde en ligne avec choix en cas de conflit, classement contrôlé côté serveur
- [x] Rencontres (butin d'animaux) avec raretés, pitié, collection et sorties naturalistes
- [x] Ravageurs, Basculement, modes Paisible, Équilibré et Exigeant (mort de plantes)
- [x] Renouveau (prestige), Humus et Arbre des savoirs jouable (16 savoirs, 4 pivots)
- [x] Gains hors ligne plafonnés, pseudo modifiable, page de confidentialité, guide des premiers pas
- [x] Qualité 3D automatique, polices et bibliothèques hébergées dans le dépôt, politique de sécurité du contenu
- [x] Fiches avec nomenclature TAXREF, famille et liens vers l'INPN et GBIF pour les 40 espèces
- [ ] Textes écologiques détaillés, sourcés phrase par phrase (INPN, Tela Botanica, publications)
- [x] Saisons, objectifs du cycle, 20 animaux, arbre de classement
- [ ] Extensions vers des biomes du monde

## Crédits

- [three.js](https://threejs.org) (licence MIT), [supabase-js](https://github.com/supabase/supabase-js) (licence MIT), polices [Inter](https://rsms.me/inter/) et [Cabin Sketch](https://fonts.google.com/specimen/Cabin+Sketch) (licence SIL OFL), via Fontsource.
- Polices Cabin Sketch et Inter (Google Fonts, SIL Open Font License).

## Licence

À choisir avant de rendre le dépôt public : par exemple MIT pour le code et CC BY-SA pour les textes.
