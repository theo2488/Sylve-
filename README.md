# Sylve

Sylve est un jeu incrémental en 3D, jouable dans le navigateur. Tu fais d'une friche un paysage vivant en t'appuyant sur les **services écosystémiques** :
- chaque plante produit de la sève ;
- une pépinière permet d'en acheter d'autres ;
- des chantiers humains (semer, creuser une mare, planter une haie, renaturer une rivière…) restaurent un à un neuf milieux, à partir de terres abîmées ;
- la montagne, elle, naît d'une cinématique sur le temps géologique.

- **Univers** : nature de France tempérée, 9 biomes, 37 plantes et 23 animaux, chacun avec sa fiche écologique.
- **Technique** : site statique, HTML, CSS et JavaScript sans étape de build, avec three.js r128 fourni dans le dépôt.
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
3. Le workflow `.github/workflows/deploy.yml` vérifie le dépôt, joue au jeu dans un vrai navigateur, puis publie le site si tout passe. L'adresse s'affiche dans l'onglet **Actions**, sous la forme `https://TON-COMPTE.github.io/sylve/`.

## Activer les comptes (Supabase, facultatif)

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. Dans **SQL Editor**, exécute dans l'ordre les trois fichiers de `supabase/migrations/`. Ils créent les profils, les sauvegardes, les scores, les règles d'accès, le contrôle des scores et le classement.
3. Dans **Authentication › URL Configuration**, mets l'adresse de ton site GitHub Pages en *Site URL* et dans les *Redirect URLs*.
4. (Facultatif) Dans **Authentication › Providers**, active GitHub en suivant les instructions de Supabase.
5. Dans **Project Settings › API**, copie l'**URL du projet** et la clé **anon public** dans `js/config.js`.

La clé `anon` est faite pour être publique : chaque joueur ne peut lire et écrire que ses propres données, grâce aux règles RLS. Ne mets **jamais** la clé `service_role` dans le dépôt.

À savoir : sur l'offre gratuite, Supabase met en pause un projet resté inactif une semaine. Il suffit alors de le relancer depuis le tableau de bord.

## Structure

```
index.html              page du jeu (structure seulement)
confidentialite.html    données et confidentialité
css/                    interface.css (tout le style), polices.css
js/
  config.js             configuration Supabase (vide = jeu hors ligne)
  data.js               milieux, plantes, animaux : profils A/R/S/C et textes écologiques
  economy.js            règles économiques, partagées avec tools/
  cloud.js              comptes, sauvegarde en ligne, classement
  jeu/                  le jeu, un fichier par sujet
    etat.js               état de la partie, prix, diversité, production
    fiches.js             fiches et infobulle
    pepiniere.js          achats
    notifications.js      notifications à glisser, rangement
    tableau.js            barre de ressources, messages, chantiers
    montagne.js           cinématique de la montagne
    rencontres.js         animaux, sorties, annonces
    aleas.js              pluie, ravageurs, basculement
    renouveau.js          prestige, saisons, objectifs, horloge du jeu
    navigation.js         vues, visite des milieux, herbier
    arbres.js             arbre des savoirs, classement
    listes.js             liste, milieux, thème
    sauvegarde.js         sauvegarde sur l'appareil
    compte.js             compte et partie en ligne
    scene-plate.js        remplaçant quand la 3D est indisponible
    gestes.js             glisser un menu vers le bas pour le fermer
    guide.js              premiers pas, gains hors ligne
    demarrage.js          lance tout, en dernier
  moteur/               moteur 3D (détail dans docs/moteur.md)
vendor/  fonts/         three.js, supabase-js, polices (copies locales)
supabase/migrations/    schéma de la base, règles d'accès, classement
tools/                  verifier.js, simulate.js, parties.js, savoirs.js, tables.js
tests/navigateur.js     joue au jeu dans un navigateur : ordinateur, téléphone, sans 3D
essais/                 pages d'essai de la flore et des effets (non mises en ligne)
docs/                   conception, moteur 3D, matrices de valeurs (générées)
```

## Vérifier avant de pousser

```bash
node tools/verifier.js                                   # syntaxe, fichiers manquants, identifiants, secrets
npm install --no-save playwright && npx playwright install chromium
node tests/navigateur.js                                 # quatre parties jouées pour de vrai
```

Les mêmes contrôles tournent sur GitHub à chaque push sur `main` : si l'un échoue, le site en ligne ne change pas.

## Équilibrage

Toute l'économie est dans `js/economy.js`. Après une modification :

```bash
node tools/simulate.js     # durée simulée jusqu'à chaque milieu
node tools/tables.js       # met à jour docs/matrices.md
```

Durées actuelles (`node tools/simulate.js`, un joueur prudent, sans rencontres ni savoirs) : prairie ≈ 3 min 40, mare ≈ 17 min, haie ≈ 1 h 12, forêt ≈ 2 h 28, ripisylve ≈ 5 h 09, tourbière ≈ 14 h 44 (ce joueur-là n'a ni rencontres ni savoirs : un vrai joueur va bien plus vite). Les parties complètes, plus proches d'un vrai joueur, sont dans `docs/conception.md`, § 6.

## Feuille de route

- [x] Paysage continu au bord d'un étang littoral, 9 biomes, scènes de biome, terres abîmées à restaurer, pépinière, herbier
- [x] Chantiers de transition animés et cinématique de la montagne
- [x] Sauvegarde locale validée, comptes Supabase, sauvegarde en ligne avec choix en cas de conflit, classement contrôlé côté serveur
- [x] Rencontres (butin d'animaux) avec raretés, pitié, collection et sorties naturalistes
- [x] Ravageurs, Basculement, modes Paisible, Équilibré et Exigeant (mort de plantes)
- [x] Renouveau (prestige), Humus et Arbre des savoirs jouable (16 savoirs, 4 pivots)
- [x] Gains hors ligne plafonnés, pseudo modifiable, page de confidentialité, guide des premiers pas
- [x] Qualité 3D automatique, polices et bibliothèques hébergées dans le dépôt, politique de sécurité du contenu
- [x] Fiches avec nomenclature TAXREF, famille et liens vers l'INPN et GBIF pour les 60 espèces
- [ ] Textes écologiques détaillés, sourcés phrase par phrase (INPN, Tela Botanica, publications)
- [x] Saisons, objectifs du cycle, 23 animaux, arbre de classement
- [ ] Extensions vers des biomes du monde

## Crédits

- [three.js](https://threejs.org) (licence MIT), [supabase-js](https://github.com/supabase/supabase-js) (licence MIT), polices [Inter](https://rsms.me/inter/) et [Cabin Sketch](https://fonts.google.com/specimen/Cabin+Sketch) (licence SIL OFL), via Fontsource.

## Licence

À choisir avant de rendre le dépôt public : par exemple MIT pour le code et CC BY-SA pour les textes.
