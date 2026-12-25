# Nouveau moteur 3D de Sylve : contrat entre les trois lots

Direction validée le 19 décembre 2026 : **les visuels et le style de la direction A (« Naturaliste réaliste ») avec l'ambiance lumineuse de la direction C (« Lumière cinématographique »)**, claire, dorée et agréable.

- Prototype A (référence pour les matières, la flore, l'eau, la roche, la brume) : `/home/claude/da/a/` (sources dans `src/p1.js` à `p6.js`).
- Prototype C (référence pour le ciel, le soleil bas, l'étalonnage, le halo, les rayons, le pollen) : `/home/claude/da/c/proto.js`.
- Ces deux dossiers sont en lecture seule : on en reprend le code utile, on ne les modifie pas.

## Règles communes

- three.js r128 UMD (`vendor/three.min.js`), scripts classiques, pas de modules ES, pas de bundler, aucune ressource externe, aucune image téléchargée (textures peintes dans des canvas ou calculées en shader). La page a une politique de sécurité `script-src 'self'` : pas de script en ligne, pas de `eval`.
- Commentaires et textes en français, sans emoji. Lire `CLAUDE.md`.
- `prefers-reduced-motion` : aucune animation continue (vent, vol, particules figés ; rendu à la demande).
- Unités et repère : ceux de `js/scene.js` actuel (Y vers le haut, un chêne mesure environ 2,5 à 3 unités, une herbe 0,2 à 0,5). Les fonctions `height(x,z)`, `biomeAt(x,z)`, les centres des milieux et l'emprise de l'île sont repris de `js/scene.js`.
- Budget, île entière, 7 milieux révélés, qualité normale : **au plus 400 000 triangles par image, toutes passes comprises, et 150 appels de dessin** (budget resserré le 25 décembre 2026). Qualité basse : au plus 100 000 triangles, sans post-traitement ni ombres ni reflet. Tout modèle a donc deux niveaux de détail.
- Trois niveaux de qualité : 2 (normale), 1 (moyenne), 0 (basse). Chaque lot reçoit le niveau à l'initialisation et doit fonctionner aux trois.
- Chaque lot n'écrit que dans ses propres fichiers (liste ci-dessous) et dans sa page d'essai. Personne ne modifie `js/app.js`, `js/data.js`, `js/economy.js`, `index.html` ni `js/scene.js`, sauf le lot 1 pour l'intégration finale. Pas de `git commit`, pas de `git push`, pas de Supabase.
- Uniformes partagés, créés par le lot 1 et lus par tous : `window.SylveGfx.u = { uTemps: {value}, uVent: {value: Vector2}, uSoleilDir: {value: Vector3}, uSoleilCouleur: {value: Color}, uNuit: {value: 0..1} }`. Dans une page d'essai, un lot crée cet objet lui-même s'il n'existe pas.

## Lot 1 — Socle (fichiers : `js/moteur/noyau.js`, `ciel.js`, `terrain.js`, `eau.js`, `scene3.js`, page `essai-moteur.html`)

Rendu (cible HDR, halo discret, ACES, étalonnage et vignette), ciel et lumière de C en version claire, mode nuit, ombres, terrain de l'île entière et de ses flancs rocheux, eau (mare, rivière, tourbière) avec reflet, relief de la montagne animable, caméra et cadrage, qualité automatique, sélection à la souris (volumes de clic élargis), scènes de milieu (« Visiter ce milieu »), placement et instanciation de la flore, et **la façade `window.SylveScene`** avec exactement les méthodes actuelles : `init, counts, current, unlock, enter, flyToBiome, focus, home, setView, clearSel, addPlant, removePlant, highlight, startWorks, setWorks, finishWorks, orogeny, oroTime, skipOrogeny, setInset, setNight, sample, quality`.

Le lot 1 consomme les lots 2 et 3 par les interfaces ci-dessous, avec des remplaçants simples tant qu'ils ne sont pas livrés.

## Lot 2 — Flore (fichier : `js/moteur/flore.js`, page `essai-flore.html`)

Les 33 plantes de `js/data.js` et l'herbe de fond, dans le style de A.

```js
window.SylveFlore = {
  init(T, { qualite }) {},                 // prépare textures et matériaux
  especes: { trefle: { type: 'herbe' | 'arbuste' | 'arbre' | 'flottante', hauteur, emprise, rayonClic }, ... },
  geometrie(id, lod) {},                   // BufferGeometry d'UN individu, pied à l'origine ; lod 0 = proche, 1 = lointain
  materiau(id) {},                         // un seul matériau par espèce, compatible InstancedMesh, vent par SylveGfx.u
  herbe(lod) {},                           // { geometrie, materiau } de la touffe d'herbe de fond
  solTeinte(biome) {}                      // couleur dominante de l'herbe du milieu (THREE.Color)
};
```

- Une géométrie fusionnée et un matériau par espèce : une espèce = un appel de dessin par niveau de détail.
- Attributs : `position`, `normal`, `uv`, `color`. Le matériau accepte `instanceColor` pour varier la teinte.
- Budget indicatif par individu : herbe ou fleur 60 à 250 triangles (lod 0), 12 à 40 (lod 1) ; arbuste 1 500 (lod 0), 300 (lod 1) ; arbre 5 000 (lod 0), 800 (lod 1).

## Lot 3 — Faune et mises en scène (fichiers : `js/moteur/faune.js`, `js/moteur/effets.js`, page `essai-effets.html`)

```js
window.SylveFaune = {
  init(T, { qualite }) {},
  creer(id) {}                             // { objet: Object3D, rayonClic, maj(t, dt, survol) } pour les 7 animaux de data.js
};
window.SylveEffets = {
  init(T, { qualite }) {},
  // brume des milieux cachés : mer de nuages, une coque de maillage et un shader (aucune passe plein écran)
  brume({ zones: { prairie: [{ x, z, r }, ...], ... }, hauteurSol(x, z) }) {},
      // -> { objet, opacite(biome, a), clairiere(biome, x, z, rayon), maj(t, dt) }
  chantier(biome, { x, z, hauteurSol }) {},   // -> { objet, maj(t, dt, progression 0..1), fin() } : engins et travaux des 6 chantiers
  orogenese({ centre, definirMontagne(k), secousse(force) }) {},
      // -> { objet, maj(t, dt) -> étape 0..5, fini } : plaques, plis, poussière ; temps des étapes : 0, 2.6, 8, 12.5, 17, 21 s, fin à 25 s
  ambiance({ emprise }) {}                 // -> { objet, maj(t, dt) } : pollen, rayons de lumière, insectes
};
```

- Les chantiers et l'orogenèse reprennent la mise en scène de `js/scene.js` (`buildWorks`, `startOrogeny`, `stepOrogeny`), dans le nouveau style.
- La brume se dissipe (opacité de 1 à 0) et s'ouvre en clairière autour d'un chantier, comme aujourd'hui.

## Intégration

Le lot 1 livre `essai-moteur.html` : une copie de `index.html` qui charge le nouveau moteur à la place de `js/scene.js`. `index.html` ne bascule qu'après vérification complète.

## Fluidité et brume (25 décembre 2026)

Principe : **la brume allège, les modèles restent simples, la lumière fait la beauté.**

- **Couches** : 0 = image principale ; 1 = reflet de la mare ; 2 = objets qui portent ombre. Un objet qui doit projeter une ombre a besoin de `castShadow` **et** de `layers.enable(2)`.
- **Doublures** (`s.prox` dans `scene3.js`) : les ligneux, les plantes hautes et celles de la mare ont un troisième maillage, lointain, réservé aux ombres et au reflet. Ces passes ne dessinent jamais les modèles proches. Le sol a de même un maillage allégé pour le reflet, et la montagne seule pour les ombres.
- **Cadence** : ombres une image sur deux (sur quatre en qualité 1), reflet une image sur deux, sauf quand la végétation change.
- **Champ de la caméra** : `dansLeChamp` écarte l'herbe par carrés de 3 unités et les plantes une à une ; les listes sont refaites quand la caméra a bougé de 0,6 unité ou tourné d'environ 3 degrés.
- **Brume** : un seul modèle pour tous les appareils. `brume()` renvoie `objet`, une coque de 3 700 triangles posée sur la nappe ; dans chaque pixel, un rayon avance jusqu'au relief des nuages (carte des milieux 128 px + texture de volutes 256 px) puis traverse quelques couches de matière cotonneuse. Il ne faut ni cible flottante, ni texture de profondeur, ni texture 3D : WebGL 1 suffit. Seul le nombre de pas change avec la qualité (`qualite(q)` : 22, 28, 34). La profondeur du nuage est écrite, donc arbres et panneaux percent au bon endroit. `couvert(x, z)` dit si un point est sous une nappe pleine ; `terrain.sousBrume()` y remplace neuf mailles de sol par une et retire les rochers.
- **Téléphones** : cibles à demi-précision acceptées (`EXT_color_buffer_half_float`), départ en qualité 1, définition calculée sur un nombre de pixels visé (0,7 à 1,7 million) et non sur la densité de l'écran. Au démarrage, `verifier()` écrit une profondeur connue et la relit : si le pilote ne la rend pas, l'anticrénelage matériel puis les effets lus dans la profondeur sont coupés, jamais la brume.
- **Cadrage en hauteur** : sous un rapport largeur/hauteur de 0,8, la caméra regarde l'île dans sa longueur et recule pour que sa largeur tienne ; elle se recadre quand l'écran pivote.
- **Lumière** : ombres de nuages, trouées dorées et ombre portée de la brume sont calculées dans la composition finale (`noyau.js`), à partir de la profondeur. Absentes en qualité 0.
- **Qualité automatique** : au-delà de 22 ms par image, la définition baisse d'abord (100, 82, 67 %), puis le niveau de qualité.
- **Mesurer** : `SylveGfx.debug.mesurer()` dans la console donne triangles et appels par passe.
- **Signes** (`js/moteur/signes.js`) : pluie, essaim, halo ; invisibles, donc gratuits, hors de leur moment. Façade : `SylveScene.saison(i, net)`, `vague(id, force)`, `pluie(s)`, `ravage(id | null)`, `halo(id, rareté)`. Uniformes ajoutés : `uSaison`, `uOnde`, `uOndeC`, `uPluie`.
