# Sylve

Sylve est un jeu incrémental en 3D, jouable dans le navigateur. Tu fais d'une friche un paysage vivant en t'appuyant sur les **services écosystémiques** :
- chaque plante produit de la sève ;
- une pépinière permet d'en acheter d'autres ;
- des chantiers humains (semer, creuser une mare, planter une haie, renaturer une rivière…) restaurent un à un neuf milieux, à partir de terres abîmées ;
- la montagne, elle, naît d'une cinématique sur le temps géologique.

- **Univers** : nature de France tempérée, 9 biomes, 37 plantes et 24 animaux, chacun avec sa fiche écologique.
- **Technique** : site statique, HTML, CSS et JavaScript sans étape de build, avec three.js r128 fourni dans le dépôt.
- **Comptes** (facultatifs) : Supabase, pour la connexion par lien e-mail, Google ou GitHub, la sauvegarde en ligne et le classement.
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
2. Dans **SQL Editor**, exécute dans l'ordre les cinq fichiers de `supabase/migrations/` (`001` à `005`), un par un. Ils créent les profils, les sauvegardes, les scores, les règles d'accès, le contrôle des scores et le classement.
3. Dans **Authentication › URL Configuration**, mets l'adresse de ton site GitHub Pages en *Site URL* et dans les *Redirect URLs*.
4. Dans **Authentication › Email Templates**, ajoute le code au texte des deux modèles **Confirm sign up** et **Magic link or OTP** : `<p>Ton code de connexion : <strong>{{ .Token }}</strong></p>`. Le joueur saisit ce code dans le jeu et reste dans le même navigateur. Sans cette ligne, il peut encore coller l'adresse du lien.
5. (Facultatif) Dans **Authentication › Providers**, active Google ou GitHub en suivant les instructions de Supabase. Chaque bouton n'apparaît dans le jeu que si son fournisseur est activé. Le secret se saisit dans Supabase, jamais dans le dépôt.
6. Dans **Project Settings › API**, copie l'**URL du projet** et la clé **anon public** dans `js/config.js`.

La clé `anon` est faite pour être publique : chaque joueur ne peut lire et écrire que ses propres données, grâce aux règles RLS. Ne mets **jamais** la clé `service_role` dans le dépôt.

À savoir : sur l'offre gratuite, Supabase met en pause un projet resté inactif une semaine. Il suffit alors de le relancer depuis le tableau de bord.

### Mettre à jour une base existante

Une base déjà en service ne reçoit que les fichiers qu'elle n'a pas encore. Chaque migration dit en tête ce qu'elle change et quand l'appliquer par rapport à la mise en ligne du site.

| Migration | Ce qu'elle change | Par rapport au site |
|---|---|---|
| `004_neuf_milieux.sql` | le classement accepte 9 milieux | avant la mise en ligne |
| `005_classement_au_long_cours.sql` | deux plafonds pour le classement (10 000 milliards de sève par minute entre deux envois, 1 000 milliards par minute depuis la création du compte) ; la date de création est lue dans `auth.users` ; le joueur ne peut plus modifier que son pseudo ; un refus dit ce qui aurait été accepté | avant ou après, au choix (avant de préférence : elle ferme une faille) |
| `006_jetons.sql` | les jetons du hameau s'affichent au classement (deux colonnes, la vue, une fonction `submit_jetons`) ; l'ordre reste celui de la sève | avant ou après, au choix |

**Ce que fait la 005.** Elle remplace la fonction `submit_score` et réduit le droit de mise à jour de `public.profiles` à la colonne `pseudo`. Aucune table ne change, aucune ligne n'est modifiée ni supprimée.

La faille qu'elle ferme : la fonction lisait la date de création du compte dans `public.profiles`, et chaque joueur pouvait écrire cette colonne dans sa propre ligne. En reculant la date, il faisait accepter n'importe quel score. La fonction lit maintenant `auth.users`, que le joueur ne peut ni lire ni écrire.

**Appliquer la 005.**

1. Dans **SQL Editor**, garde une copie de la fonction en place (c'est aussi le moyen de vérifier où en est la base) :
   ```sql
   select pg_get_functiondef('public.submit_score(double precision, integer, integer)'::regprocedure);
   ```
   Le texte doit contenir `p_biomes > 9` (004 appliquée) et `double precision := 5000000000;`. S'il contient `p_biomes > 8`, la 004 manque : la 005 la rattrape, rien d'autre à faire.
2. Lance la **requête de constat** ci-dessous avec le seuil `5e9`, et garde le résultat. Elle ne modifie rien.
3. Colle le contenu de `supabase/migrations/005_classement_au_long_cours.sql` dans une nouvelle requête, puis **Run**. Réponse attendue : `Success. No rows returned`. Si la réponse est « le rôle … ne peut pas lire auth.users », rien n'a été modifié : relance la requête avec le rôle `postgres` (celui du SQL Editor par défaut).
4. Vérifie :
   ```sql
   -- le texte contient « max_rate constant double precision := 10000000000000; »,
   -- « age_rate constant double precision := 1000000000000; » et « from auth.users »
   select pg_get_functiondef('public.submit_score(double precision, integer, integer)'::regprocedure);
   select count(*), max(total) from public.scores;   -- mêmes valeurs qu'avant
   select has_function_privilege('anon', 'public.submit_score(double precision, integer, integer)', 'execute');   -- false
   select has_column_privilege('authenticated', 'public.profiles', 'pseudo', 'update') as pseudo,       -- true
          has_column_privilege('authenticated', 'public.profiles', 'created_at', 'update') as date;     -- false
   ```
5. Dans le jeu en ligne, connecté : change ton pseudo (panneau Compte), puis attends une minute et ouvre Arbre › Classement. Le pseudo et le score doivent suivre.
6. Rien à relancer : le jeu en ligne, ancien ou nouveau, utilise la nouvelle fonction dès son prochain envoi (une minute au plus).

La 005 peut être rejouée sans dommage.

**Requête de constat** (à lancer à la main, elle ne modifie rien). Elle liste les scores qu'aucun compte de cet âge n'a pu obtenir honnêtement, et les profils dont la date ne correspond plus à celle du compte. Seuil : `5e9` avant la 005 (le plafond en vigueur jusque-là), `1e12` après.

```sql
select p.pseudo, s.total, s.updated_at,
       u.created_at as compte_cree_le, p.created_at as date_du_profil,
       round(extract(epoch from (now() - u.created_at)) / 60) as age_minutes,
       s.total / greatest(extract(epoch from (s.updated_at - u.created_at)) / 60, 1) as seve_par_minute_d_age,
       abs(extract(epoch from (p.created_at - u.created_at))) > 300 as date_du_profil_modifiee
  from public.scores s
  join auth.users u on u.id = s.user_id
  join public.profiles p on p.id = s.user_id
 where s.total > 5e9 * greatest(extract(epoch from (s.updated_at - u.created_at)) / 60, 1)   -- le seuil
    or abs(extract(epoch from (p.created_at - u.created_at))) > 300
 order by s.total desc;
```

Ce que deviennent ces scores après la 005 : ils restent affichés, rien n'est effacé tout seul. Le compte, lui, ne garde aucun avantage : son âge réel s'applique dès le prochain envoi, et un score classé au-dessus de ce que cet âge permet ne peut plus monter tant que l'âge ne l'a pas rattrapé. Retirer un score du classement reste une décision à prendre ligne par ligne, à la main (`delete from public.scores where user_id = '…';`).

**Retour en arrière.** Dans cet ordre :

1. Remets les dates de profil d'aplomb. L'ancienne fonction relit `public.profiles` : une date reculée avant la 005 y retrouverait son effet.
   ```sql
   update public.profiles p set created_at = u.created_at
     from auth.users u
    where u.id = p.id and p.created_at is distinct from u.created_at;
   ```
2. Rejoue `002`, `003` puis `004`. La fonction redevient exactement celle d'avant (un seul plafond de 5 milliards par minute, pas de détail dans les refus, pas de verrou). Les scores ne bougent pas ; ceux qui ont été acceptés entre-temps au-dessus de l'ancien plafond restent classés, et leurs joueurs retrouvent l'ancien rythme.
3. Les droits sur `public.profiles` **ne reviennent pas en arrière** : 002, 003 et 004 n'y touchent pas, le joueur ne peut toujours modifier que son pseudo. C'est voulu : sans cela, l'ancienne fonction serait de nouveau exposée à la faille. Le jeu, ancien ou nouveau, ne modifie que le pseudo : il fonctionne tel quel. Pour rétablir malgré tout l'ancien droit (déconseillé) : `grant update on public.profiles to anon, authenticated;`.

Réappliquer ensuite la 005 redonne exactement le même état.

**L'ordre avec le site.** Les deux ordres fonctionnent. Appliquer la 005 d'abord ferme la faille tout de suite : la version du jeu déjà en ligne fonctionne avec la nouvelle fonction. Tant que la 005 n'est pas appliquée, le nouveau jeu plafonne lui-même ses envois à 5 milliards par minute au lieu d'être refusé.

## Proposer un questionnaire aux joueurs (facultatif)

Quand le hameau devient un village (niveau 3), le jeu peut inviter le joueur à donner son avis, sur un autre site. Colle l'adresse publique du questionnaire (celle que donne Sphinx, en `https://`) dans `js/config.js`, clé `enquete` :

```js
enquete: 'https://adresse-du-questionnaire'
```

En attendant, `enquete: 'bientot'` montre l'annonce avec une bulle « Patientez », sans lien ; l'invitation complète est proposée à tous quand l'adresse arrive. Vide ou invalide : rien ne s'affiche. L'annonce promet un questionnaire anonyme de 7 minutes : règle le questionnaire en conséquence, sans collecte de l'adresse IP ni de l'e-mail. Le jeu n'ajoute rien à l'adresse et ne sait pas ce qui a été répondu. Essai : `node tests/enquete.js`.

## Corriger ou compléter le guide

Tous les textes d'aide sont dans `js/data-guide.js`, et se corrigent sans toucher au code. Un nombre du jeu s'y écrit entre accolades (`{pestDuree}`) : sa valeur vient de `js/economy.js`. Pour un système nouveau : une page dans ce fichier, une ligne dans `INVENTAIRE` (`tests/guide.js`) et, s'il le faut, un conseil avec son déclencheur (`CONSEILS`, `js/jeu/conseils.js`) et un « Me montrer » (`GUIDE_VA`, `js/jeu/aide.js`). `node tests/guide.js` signale ce qui manque.

## Structure

```
index.html              page du jeu (structure seulement)
confidentialite.html    données et confidentialité
css/                    interface.css (tout le style), polices.css
js/
  config.js             configuration Supabase (vide = jeu hors ligne), adresse du questionnaire
  data.js               milieux, plantes, animaux : profils A/R/S/C et textes écologiques
  data-guide.js         tous les textes d'aide : bulles de départ, conseils, page « Guide »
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
    listes.js             liste, milieux
    sauvegarde.js         sauvegarde sur l'appareil
    compte.js             compte et partie en ligne
    scene-plate.js        remplaçant quand la 3D est indisponible
    gestes.js             glisser un menu vers le bas pour le fermer
    guide.js              guide de départ (sept bulles), gains hors ligne
    conseils.js           une courte bulle la première fois qu'un système apparaît
    aide.js               page « Guide » : pages par thème, recherche, « Me montrer », nombres tirés des règles
    enquete.js            invitation à donner son avis, au niveau 3 du hameau
    demarrage.js          lance tout, en dernier
  moteur/               moteur 3D (détail dans docs/moteur.md)
vendor/  fonts/         three.js, supabase-js, polices (copies locales)
supabase/migrations/    cinq migrations, à appliquer dans l'ordre : 001 schéma et règles d'accès, 002 à 005 contrôle des scores
tools/
  verifier.js           syntaxe, fichiers appelés, identifiants, secrets
  simulate.js           durée jusqu'à chaque milieu
  parties.js            parties complètes, dix profils de joueur
  savoirs.js            ordre d'achat des savoirs
  tables.js             régénère docs/matrices.md
  parite.js             la production du jeu et celle des outils donnent les mêmes chiffres (référence figée : parite-reference.json)
  carte.js              surfaces, frontières et sens d'écoulement des neuf milieux, mesurés sur la carte du jeu
tests/
  navigateur.js         joue au jeu dans un navigateur : ordinateur, téléphone, sans 3D
  lumiere.js            même lumière et mêmes couleurs, que l'appareil soit en thème clair ou sombre
  guide.js              guide de départ, conseils, page « Guide » : chaque système a sa page, chaque « Me montrer » ouvre sa cible
  sauvegarde.js         aucun champ de la partie ne se perd à l'enregistrement, au chargement ni au Renouveau
essais/                 pages d'essai, non mises en ligne : flore.html, effets.html, etats.html (états des milieux)
docs/                   conception, moteur 3D, matrices de valeurs (générées)
```

## Vérifier avant de pousser

```bash
node tools/verifier.js                                   # syntaxe, fichiers manquants, identifiants, secrets
node tools/parite.js                                     # production : le jeu et les outils d'accord
node tools/carte.js                                      # carte des territoires
npm install --no-save playwright && npx playwright install chromium
node tests/navigateur.js                                 # quatre parties jouées pour de vrai
node tests/lumiere.js                                    # le jeu reste clair pour tous
node tests/sauvegarde.js                                 # onze contrôles de la sauvegarde
node tests/guide.js                                      # le guide et les conseils
node tests/neuf-milieux.js                               # le domaine à neuf milieux (version 2, fermée pour les joueurs)
node -r ./tests/version2.js tests/guide.js                # n'importe quel essai, en version 2 du domaine
node tests/cadastre.js                                   # le foncier : sauvegarde, ouvrages, parcelles, plan, 3D (fermé pour les joueurs)
node tests/foncier-ouvert.js                             # le jeu avec le foncier ouvert, sur cet ordinateur seulement
node tests/version2.js                                   # le jeu en version 2, sur cet ordinateur seulement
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
- [x] Saisons, objectifs du cycle, 24 animaux, arbre de classement
- [x] Guide de départ refait, conseils au bon moment, page « Guide » avec recherche
- [ ] Extensions vers des biomes du monde

## Crédits

- [three.js](https://threejs.org) (licence MIT), [supabase-js](https://github.com/supabase/supabase-js) (licence MIT), polices [Inter](https://rsms.me/inter/) et [Cabin Sketch](https://fonts.google.com/specimen/Cabin+Sketch) (licence SIL OFL), via Fontsource.

## Licence

À choisir avant de rendre le dépôt public : par exemple MIT pour le code et CC BY-SA pour les textes.

## Essayer la prochaine mise à jour

Ajoute `?essai=1` à l'adresse du jeu. Les interrupteurs `DOMAINE.version` et `FONCIER.ouvert` s'allument dans cet onglet seulement (`js/essai.js`), la partie d'essai a sa propre sauvegarde, et rien n'est envoyé au classement. Le bouton « Essai » donne un village de niveau 3, des jetons, des niveaux. À retirer à l'ouverture (`js/essai.js`, `js/jeu/essai.js`, `tests/essai.js`).
