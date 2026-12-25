# Moteur 3D de Sylve : organisation et contrat entre modules

Style « naturaliste réaliste », lumière cinématographique claire et dorée.

## Règles communes

- three.js r128 UMD (`vendor/three.min.js`), scripts classiques, sans module ES ni bundler. Aucune ressource externe ni image téléchargée : les textures sont peintes dans des canvas ou calculées en shader. La politique de sécurité de la page (`script-src 'self'`) interdit script en ligne et `eval`.
- Commentaires et textes en français, sans emoji.
- `prefers-reduced-motion` : aucune animation continue ; rendu à la demande.
- Y vers le haut ; un chêne mesure environ 2,5 à 3 unités, une herbe 0,2 à 0,5.
- Budget, parcelle entière, 9 milieux révélés, qualité normale : **au plus 400 000 triangles par image, toutes passes comprises, et 150 appels de dessin**. Qualité basse : au plus 125 000 triangles, sans post-traitement, ni ombres, ni reflet.
- Trois niveaux de qualité : 2 (normale), 1 (moyenne), 0 (basse).

## Les fichiers, dans l'ordre de chargement

| Fichier | Rôle |
|---|---|
| `noyau.js` | Préférences, uniformes partagés (`SylveGfx.u`), outils (`SylveGfx.outils`), GLSL commun. **Toujours en premier.** |
| `textures.js` | Textures peintes : sol, terre, roche, nuages |
| `rendu.js` | Cibles, post-traitement, définition, détection des capacités de l'appareil |
| `secours.js` | Remplaçants simples, utilisés si la flore, la faune ou les effets échouent |
| `ciel.js`, `terrain.js`, `eau.js` | Ciel et lumière, relief et géographie, plans d'eau |
| `decor.js` | Paysage autour de la parcelle : anneau de relief continu, carte peinte du pays, étang et mer, massif, arbres en silhouettes (photos des vrais modèles, 2 triangles chacun). `definirMontagne(k)` fait monter le massif |
| `flore.js`, `faune.js` | Les 37 plantes, les 23 animaux |
| `effets.js` | Outils communs des mises en scène (`SylveGfx.effets`) et façade `SylveEffets` |
| `brume.js`, `chantiers.js`, `orogenese.js`, `ambiance.js` | Une mise en scène chacun ; se chargent après `effets.js` et s'y inscrivent |
| `signes.js` | Pluie, essaim, halo |
| `scene3.js` | Placement, caméra, sélection, boucle, et la façade `SylveScene` utilisée par le jeu |

Pages d'essai : `essais/flore.html` (présentoir des plantes) et `essais/effets.html` (animaux, brume, chantiers, orogenèse). Elles ne sont pas mises en ligne.

**Vocabulaire** : dans le code, le monde principal garde l'identifiant interne `'ile'`. Il désigne la parcelle dans son paysage. `terrain.rive(x, z)` donne l'avancée vers l'étang : 0 au centre, 6 à l'entrée du marais, 11 en eau libre.

## Contrat de la flore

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

## Contrat de la faune et des effets

```js
window.SylveFaune = {
  init(T, { qualite }) {},
  creer(id) {}                             // { objet: Object3D, rayonClic, maj(t, dt, survol) } pour les animaux de data.js
};
window.SylveEffets = {
  init(T, { qualite }) {},
  // brume des milieux cachés : mer de nuages, une coque de maillage et un shader (aucune passe plein écran)
  brume({ zones: { prairie: [{ x, z, r }, ...], ... }, hauteurSol(x, z) }) {},
      // -> { objet, opacite(biome, a), clairiere(biome, x, z, rayon), maj(t, dt) }
  chantier(biome, { x, z, hauteurSol }) {},   // -> { objet, maj(t, dt, progression 0..1), fin() } : engins et travaux des chantiers
  orogenese({ centre, definirMontagne(k), secousse(force) }) {},
      // -> { objet, maj(t, dt) -> étape 0..5, fini } : plaques, plis, poussière ; temps des étapes : 0, 2.6, 8, 12.5, 17, 21 s, fin à 25 s
  ambiance({ emprise }) {}                 // -> { objet, maj(t, dt) } : pollen, rayons de lumière, insectes
};
```

## Fluidité et brume (25 décembre 2026)

Principe : **la brume allège, les modèles restent simples, la lumière fait la beauté.**

- **Couches** : 0 = image principale ; 1 = reflet de la mare ; 2 = objets qui portent ombre. Un objet qui doit projeter une ombre a besoin de `castShadow` **et** de `layers.enable(2)`.
- **Doublures** (`s.prox` dans `scene3.js`) : les ligneux, les plantes hautes et celles de la mare ont un troisième maillage, lointain, réservé aux ombres et au reflet. Ces passes ne dessinent jamais les modèles proches. Le sol a de même un maillage allégé pour le reflet, et la montagne seule pour les ombres.
- **Cadence** : ombres une image sur deux (sur quatre en qualité 1), reflet une image sur deux, sauf quand la végétation change.
- **Champ de la caméra** : `dansLeChamp` écarte l'herbe par carrés de 3 unités et les plantes une à une ; les listes sont refaites quand la caméra a bougé de 0,6 unité ou tourné d'environ 3 degrés.
- **Brume** : un seul modèle pour tous les appareils. `brume()` renvoie `objet`, une coque de 3 700 triangles posée sur la nappe ; dans chaque pixel, un rayon avance jusqu'au relief des nuages (carte des milieux 128 px + texture de volutes 256 px) puis traverse quelques couches de matière cotonneuse. Il ne faut ni cible flottante, ni texture de profondeur, ni texture 3D : WebGL 1 suffit. Seul le nombre de pas change avec la qualité (`qualite(q)` : 22, 28, 34). La profondeur du nuage est écrite, donc arbres et panneaux percent au bon endroit. `couvert(x, z)` dit si un point est sous une nappe pleine ; `terrain.sousBrume()` y remplace neuf mailles de sol par une et retire les rochers.
- **Téléphones** : cibles à demi-précision acceptées (`EXT_color_buffer_half_float`), départ en qualité 1, définition calculée sur un nombre de pixels visé (0,7 à 1,7 million) et non sur la densité de l'écran. Au démarrage, `verifier()` écrit une profondeur connue et la relit : si le pilote ne la rend pas, l'anticrénelage matériel puis les effets lus dans la profondeur sont coupés, jamais la brume.
- **Cadrage en hauteur** : sous un rapport largeur/hauteur de 0,8, la caméra regarde la parcelle dans sa longueur et recule pour que sa largeur tienne ; elle se recadre quand l'écran pivote.
- **Lumière** : ombres de nuages, trouées dorées et ombre portée de la brume sont calculées dans la composition finale (`rendu.js`), à partir de la profondeur. Absentes en qualité 0.
- **Qualité automatique** : au-delà de 22 ms par image, la définition baisse d'abord (100, 82, 67 %), puis le niveau de qualité.
- **Mesurer** : `SylveGfx.debug.mesurer()` dans la console donne triangles et appels par passe.
- **Signes** (`js/moteur/signes.js`) : pluie, essaim, halo ; invisibles, donc gratuits, hors de leur moment. Façade : `SylveScene.saison(i, net)`, `vague(id, force)`, `pluie(s)`, `ravage(id | null)`, `halo(id, rareté)`. Uniformes ajoutés : `uSaison`, `uOnde`, `uOndeC`, `uPluie`.
