// Sylve, moteur 3D : les saisons.
// Une seule mesure du temps, le « mois » (1 = 1er janvier, 4,5 = mi-avril, 12,9 = fin décembre), et une table par espèce et par milieu.
// À chaque pas, la table est évaluée puis écrite dans un petit tampon (une ligne de huit nombres par espèce). Chaque géométrie de plante lit SA
// ligne par deux attributs dont le diviseur est énorme : tous les pieds et tous les sommets y lisent la même valeur. Aucun triangle, aucun appel,
// aucune recompilation, 2 ko envoyés à la carte graphique. Tout se passe dans les matières : mêmes saisons dans les trois qualités et en WebGL 1.
//   G.saisons.definir(i, part, net)  saison 0 à 3, avancement 0 à 1 (absent : cœur de la saison)
//   G.saisons.maj(dt)                0 : rien ; 1 : petite dérive, à redessiner ; 2 : transition en cours
//   G.saisons.attribuer(geo, ligne)  branche une géométrie sur la ligne d'une espèce ou d'une herbe (« herbe:prairie »)
//   G.saisons.usure(lignes, v)       usure de la végétation d'un milieu (0 à 1), pour ces lignes
//   G.saisons.figer(mois, f)         appelle f avec les plantes d'un mois donné (photos du décor)
// Lignes : A = (teinte r, v, b du feuillage, multipliée ; ligneux : part de feuillage tombé, autres : usure)
//          B = (hauteur, fleurs, fruits, givre + 2 × couché par quinzièmes)
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const { clamp, lisse, lerp } = G.outils;

  // ---------- le calendrier du joueur : début, cœur et fin de chaque saison, en mois ----------
  // La saison s'annonce par un saut de trois semaines environ (la transition), puis dérive jusqu'à la suivante.
  const REPERES = [[3.55, 5.15, 5.85], [6.6, 7.6, 8.6], [9.7, 10.75, 11.8], [12.5, 13.5, 14.7]], DUREE = 4;
  const moisDe = (i, p) => { const R = REPERES[i]; p = p == null || isNaN(+p) ? .5 : clamp(+p, 0, 1); return p < .5 ? lerp(R[0], R[1], p * 2) : lerp(R[1], R[2], p * 2 - 1); };

  // ---------- courbes ----------
  // cle : liste [mois, valeur] (nombre ou couleur), en boucle sur douze mois, raccords doux
  const mod = m => ((m - 1) % 12 + 12) % 12 + 1;
  function cle(L, m) {
    if (!Array.isArray(L)) return L; if (typeof L[0] === 'number') return L;
    if (!L.tri) { L.sort((a, b) => a[0] - b[0]); L.tri = true; }
    const n = L.length; m = mod(m); let j = 0; while (j < n && L[j][0] <= m) j++;
    const a = L[(j + n - 1) % n], b = L[j % n]; let d = b[0] - a[0], x = m - a[0]; if (d <= 0) d += 12; if (x < 0) x += 12;
    const t = lisse(0, 1, x / d); return typeof a[1] === 'number' ? lerp(a[1], b[1], t) : [0, 1, 2].map(i => lerp(a[1][i], b[1][i], t));
  }
  // fen : fenêtres [début, fin, force] ; montée et descente d'une dizaine de jours. Une fenêtre peut passer le Nouvel An (fin au-delà de 13).
  const fen = (L, m) => { let v = 0; for (const f of L || []) for (const d of [0, 12, -12]) { const x = mod(m) + d; v = Math.max(v, (f[2] || 1) * lisse(f[0] - .2, f[0] + .25, x) * (1 - lisse(f[1] - .25, f[1] + .2, x))); } return v; };
  // givre et neige : de décembre à février, avec un reste en novembre et en mars
  const FROID = [[3.3, 0], [11.6, 0], [12.3, .35], [12.8, .85], [1.5, 1], [2.3, .7], [2.7, .4]];

  // ---------- teintes : multiplient la couleur peinte des feuilles (vert de mai = 1, 1, 1) ----------
  const T1 = [1, 1, 1], TENDRE = [1.45, 1.2, .8], MUR = [.74, .82, .86], BLOND = [3.1, 1.45, 2.1], FANE = [2.5, 1.02, 1.5], PAILLE = [3.3, 1.5, 3], BRUN = [2.0, .82, 1.5], TERNE = [1.2, .8, 1.05];

  // =====================================================================
  //  LES ESPÈCES (js/data.js)
  //  Dates pour la plaine française (étage montagnard pour la montagne), d'après les flores usuelles. Certitude :
  //    [A] fait bien établi, commun à toutes les flores ; [B] bon à une ou deux semaines près, varie avec la région et l'année ; [C] choix de dessin.
  //  Sources relues : ONF, Renecofor, moyennes 1997-2013 (débourrement : chêne pédonculé 7 avril, hêtre 19 avril, sapin 13 mai ; jaunissement :
  //  chêne 23 octobre, hêtre 18 octobre) ; CBN de Brest (rossolis à feuilles rondes en fleurs en juillet-août). Les autres dates n'ont pas été relues.
  //  h : hauteur, c : teinte, k : couché, fl : fleurs, fr : fruits (ou épis, houppes, capsules), nu : part du feuillage tombée, g : prise au givre
  // =====================================================================
  const ESPECES = {
    // ----- friche -----
    polytric: { h: 1, c: [[1, [1.15, .9, 1]], [4.5, [1.25, 1.2, .8]], [7.5, [1.5, 1.05, 1]], [10.5, T1]], fr: [[4.8, 8.2]] }, // [A] mousse persistante ; [B] capsules de la fin du printemps à l'été
    trefle: { h: [[1.5, .5], [3.4, .6], [5, 1], [9, .95], [11.5, .65]], c: [[1.5, [1.15, .75, 1]], [4.2, [1.15, 1.15, .85]], [7.5, [1.15, 1, 1]], [11, TERNE]], fl: [[5, 9.4], [9.4, 10.6, .3]] }, // [A] fleurs de mai à octobre, feuilles en partie persistantes
    pissenlit: { h: [[1.5, .55], [3.5, .8], [5, 1], [9, .85], [11.5, .6]], c: [[1.5, [1.5, .75, 1.2]], [4, [1.1, 1.1, .9]], [7.5, [1.3, 1, 1.1]], [11, TERNE]], fl: [[3.5, 5.7], [9.3, 10.4, .3]], fr: [[4.7, 6.4]] }, // [A] pic d'avril-mai ; [B] petite remontée d'automne
    ortie: { h: [[1.5, .22], [3, .28], [4.2, .55], [6, 1], [9.5, 1.05], [11, .85], [12.2, .35]], c: [[1.5, BRUN], [3.4, [1.2, 1.1, .9]], [6, T1], [9, [1.15, .9, 1]], [11, [2.2, 1, 1.3]], [12, BRUN]], k: [[3, 0], [10.5, 0], [12.5, .7], [2.5, .5]], fl: [[6.3, 9.6]] }, // [A] vivace, parties aériennes mortes l'hiver
    // ----- prairie -----
    dactyle: { h: [[1.5, .45], [3.5, .55], [5, .9], [6.5, 1.15], [8.5, 1.05], [10, .75], [12, .5]], c: [[1.5, [1.8, .95, 1.4]], [4.2, [1.1, 1.15, .85]], [6, [1.3, 1.1, 1]], [7.6, BLOND], [9, BLOND], [10.6, [1.7, .95, 1.2]]], k: [[4, 0], [8, .1], [10, .35], [12.5, .75], [2.5, .7]], fr: [[5.3, 9.6]] }, // [A] épis de mai à juillet, secs ensuite
    luzerne: { h: [[1.5, .22], [3.4, .35], [5, .8], [6.5, 1.05], [9.5, .95], [11.5, .4]], c: [[1.5, BRUN], [4, [1.15, 1.15, .85]], [7, T1], [10, [1.4, .95, 1]], [11.5, FANE]], k: [[4, 0], [11, .2], [12.5, .7]], fl: [[6, 9.7]] }, // [A] juin à septembre
    sauge: { h: [[1.5, .35], [3.5, .5], [5, .95], [7, 1], [9, .7], [11, .45]], c: [[1.5, [1.5, .8, 1.2]], [4.3, [1.1, 1.12, .9]], [7.5, [1.35, 1, 1.05]], [10.5, FANE]], fl: [[5, 7.9], [8.8, 9.6, .2]] }, // [A] mai à juillet ; [B] remontée après une fauche
    marguerite: { h: [[1.5, .4], [3.5, .5], [5, .95], [7, 1], [9, .75], [11, .5]], c: [[1.5, [1.35, .8, 1.1]], [4.3, [1.1, 1.12, .9]], [7.6, [1.5, 1.05, 1.1]], [10.5, TERNE]], fl: [[4.95, 8.3], [8.3, 9.6, .2]] }, // [A] mai à août
    coquelicot: { h: [[1.5, .28], [3.5, .4], [5, .95], [7, 1], [8.3, .7], [9.6, .25], [11, .24]], c: [[1.5, [1.3, .85, 1]], [4.3, [1.1, 1.12, .9]], [7, [1.4, 1.05, 1.1]], [8.3, PAILLE], [9.6, FANE], [11, [1.15, .95, .9]]], fl: [[5, 7.95]] }, // [A] annuelle, mai à juillet ; [B] rosettes levées dès l'automne
    // ----- mare -----
    roseau: { h: [[1.5, .9], [3.4, .72], [4.4, .62], [6, .92], [7.5, 1.05], [10, 1.05], [12, .97]], c: [[1.5, PAILLE], [3.6, [2.7, 1.35, 2.2]], [5, [1.25, 1.2, .85]], [7.5, T1], [9.6, [1.3, 1, 1]], [10.8, [3.2, 1.2, 1.7]], [12, PAILLE]], k: [[4.6, 0], [11, 0], [1.5, .25], [3.4, .4]], fr: [[7.9, 15.4]] }, // [A] fleurit d'août à octobre, cannes sèches debout tout l'hiver, repousse en avril
    iris: { h: [[1.5, .3], [3, .4], [4.2, .8], [5.5, 1], [9, .95], [11, .65], [12.3, .35]], c: [[1.5, [2.6, 1.05, 2]], [3.4, [1.2, 1.15, .85]], [6, T1], [9, [1.2, .95, 1]], [10.8, [3.2, 1.2, 1.5]], [12, BRUN]], k: [[4, 0], [9.5, .1], [11.5, .75], [2.6, .6]], fl: [[4.95, 7]] }, // [A] mai-juin (fiche du jeu)
    massette: { h: [[1.5, .75], [3.3, .55], [4.6, .65], [6.5, 1], [10, 1], [12, .85]], c: [[1.5, [2.9, 1.25, 2.4]], [3.6, [2.3, 1.2, 1.8]], [5, [1.2, 1.18, .85]], [7.5, T1], [9.8, [1.5, 1, 1]], [11, [3, 1.15, 1.6]], [12, [3, 1.25, 2.4]]], k: [[4.6, 0], [10.5, .05], [1, .4], [3.4, .6]], fr: [[6.6, 15]] }, // [A] épis bruns de juillet à la fin de l'hiver
    nenuphar: { h: [[1.5, .16], [3.3, .2], [4.6, .6], [6, 1], [8.8, 1.08], [10, .85], [11, .5], [12, .2]], c: [[1.5, [1.6, .5, .9]], [3.8, [2.2, .8, 1.1]], [5, [1.35, 1.1, .9]], [7.5, T1], [9.6, [1.6, 1, 1]], [10.8, [4.2, 1.05, 1.3]], [12, BRUN]], fl: [[5.9, 9.3]] }, // [A] juin à septembre ; feuilles mortes l'hiver, rougeâtres à la levée
    // ----- bocage -----
    aubepine: { nu: [[1.5, 1], [3.2, 1], [4.1, 0], [10.2, 0], [11.6, .95], [12, 1]], c: [[3.6, [1.6, 1.3, .8]], [5, [1.15, 1.1, .9]], [7.5, MUR], [9.4, T1], [10.6, [4.4, .92, 1]], [11.6, [3.9, .62, .9]]], fl: [[4.75, 5.95]], fr: [[9, 13.7]] }, // [A] fleurs en mai, après les feuilles ; cenelles de septembre au cœur de l'hiver
    noisetier: { nu: [[1.5, 1], [3.4, 1], [4.4, 0], [10.4, 0], [11.7, .95], [12, 1]], c: [[3.8, [1.7, 1.3, .8]], [5.2, [1.2, 1.12, .9]], [7.5, MUR], [9.6, T1], [10.7, [4.6, 1.3, 1.1]], [11.7, [4, 1, 1.1]]] }, // [A] caduc, jaune ; chatons de janvier à mars, lus dans la teinte des rameaux
    sureau: { nu: [[1.5, 1], [2.6, 1], [3.7, 0], [10.2, 0], [11.4, .95], [12, 1]], c: [[3, [1.7, 1.2, .9]], [5, [1.15, 1.1, .9]], [7.5, MUR], [9.8, [1.2, 1, 1]], [10.7, [2.9, 1.3, 1.3]], [11.5, [2.4, .95, 1.2]]], fl: [[5.3, 7]], fr: [[7.9, 10.5]] }, // [A] fleurs en mai-juin, baies noires d'août à octobre, feuillage très précoce
    prunellier: { nu: [[1.5, 1], [3.9, 1], [4.8, 0], [10.5, 0], [11.7, .95], [12, 1]], c: [[4.2, [1.7, 1.35, .8]], [5.5, [1.2, 1.12, .9]], [7.5, MUR], [9.8, [1.2, 1, 1]], [10.8, [5, 1.35, 1.1]], [11.7, [3.6, .8, 1]]], fl: [[3.25, 4.5]], fr: [[8.7, 12.6]] }, // [A] fleurs blanches en mars-avril, avant les feuilles ; prunelles en automne
    // ----- forêt -----
    chene: { nu: [[1.5, .93], [3.7, .97], [4, .97], [4.95, 0], [10.7, 0], [12, .82], [12.6, .9]], c: [[1.5, [4, .75, 1.7]], [3.8, [4, .75, 1.7]], [4.2, [2, 1.3, .8]], [5.3, [1.55, 1.2, .8]], [7.3, MUR], [9.4, MUR], [10.8, [4.9, .98, 1.3]], [11.8, [4.3, .7, 1.4]]] }, // [A] débourre début avril, brun-jaune fin octobre ; [B] quelques feuilles sèches gardées l'hiver
    hetre: { nu: [[1.5, .95], [4.2, .98], [5.15, 0], [10.7, 0], [11.9, .85], [12.6, .92]], c: [[1.5, [4.6, .55, 1.5]], [4.2, [4.6, .55, 1.5]], [4.45, [1.7, 1.25, .8]], [5.5, [1.5, 1.18, .75]], [7.3, MUR], [9.4, MUR], [10.7, [6.2, .72, 1.1]], [11.8, [4.6, .46, 1.2]]] }, // [A] débourre mi-avril, cuivré dès la mi-octobre ; [B] jeunes hêtres marcescents
    lierre: { h: 1, c: [[1.5, [1.05, .85, 1]], [4.8, [1.2, 1.2, .8]], [7, T1], [11, [.95, .92, 1]]], g: .5 }, // [A] persistant ; ses fleurs d'automne, verdâtres, ne sont pas dessinées
    ail: { h: [[1.5, .2], [2.4, .24], [3.4, .7], [4.4, 1], [5.8, 1], [6.8, .45], [7.6, .2], [12, .2]], c: [[1.5, [1.1, 1, .9]], [4, [1.05, 1.08, .9]], [5.6, T1], [6.6, [2.9, 1.3, 1]], [7.6, FANE], [11, BRUN]], k: [[4, 0], [5.8, 0], [7, .8], [1.5, .5], [2.8, 0]], fl: [[4.35, 6.05]] }, // [A] feuilles de février-mars à juin, puis bulbe seul ; [C] un reste fané garde la place du pied
    // ----- ripisylve -----
    saule: { nu: [[1.5, 1], [3.3, 1], [4.3, 0], [10.8, 0], [11.9, .95], [12.3, 1]], c: [[3.7, [1.5, 1.2, .7]], [5, [1.15, 1.1, .85]], [7.3, MUR], [9.8, [1.1, 1, .95]], [10.9, [2.5, 1.35, .6]], [11.8, [2.3, 1.1, .6]]] }, // [A] caduc, jaune pâle ; [B] garde ses feuilles tard ; rameaux jaunes l'hiver
    aulne: { nu: [[1.5, 1], [3.7, 1], [4.8, 0], [10.5, 0], [11.7, .95], [12, 1]], c: [[4.1, [1.7, 1.2, .8]], [5.2, [1.2, 1.1, .9]], [7.3, MUR], [9.8, [1.1, .92, 1]], [11, [1.55, .82, 1.1]]] }, // [A] perd ses feuilles encore vertes, sans couleur d'automne
    peuplier: { nu: [[1.5, 1], [3.7, 1], [4.7, 0], [10.1, 0], [11.3, .95], [11.7, 1]], c: [[4, [2.1, 1.1, .8]], [5, [1.35, 1.15, .85]], [7.3, MUR], [9.4, [1.3, 1.02, .9]], [10.4, [5.6, 1.75, .9]], [11.4, [5, 1.35, .9]]] }, // [A] jaune d'or, chute précoce
    reine: { h: [[1.5, .2], [3.2, .3], [4.5, .65], [6, .97], [8.5, 1], [10, .8], [11.8, .35]], c: [[1.5, BRUN], [3.6, [1.35, 1.1, .85]], [6, T1], [8.5, [1.15, .95, 1]], [10.5, [2.7, .95, 1.2]], [12, BRUN]], k: [[4, 0], [10, .1], [12, .7]], fl: [[6, 8.7]] }, // [A] juin à août
    // ----- montagne : la végétation y part un mois plus tard -----
    sapin: { nu: 0, c: [[1.5, [.88, .88, .95]], [5, T1], [5.6, [1.3, 1.2, .85]], [7.5, T1], [10.5, [.95, .95, 1]]], g: .8 }, // [A] persistant ; pousses claires à partir de la mi-mai
    myrtille: { nu: [[1.5, 1], [4.2, 1], [5.3, 0], [10, 0], [11.2, .95], [11.6, 1]], c: [[4.6, [1.7, 1.2, .8]], [5.8, [1.2, 1.1, .9]], [7.6, T1], [8.8, [1.2, .95, 1]], [9.8, [4.6, .42, 1.1]], [11, [4.2, .3, 1.1]]], fr: [[7, 9.6]] }, // [A] caduque, rouge en septembre-octobre ; baies de juillet à septembre
    gentiane: { h: [[1.5, .2], [4.4, .2], [5.6, .6], [6.8, 1], [8.8, .95], [10, .6], [11, .25]], c: [[1.5, BRUN], [4.8, [1.1, 1.12, .9]], [7.5, T1], [9, [1.7, 1.05, 1]], [10.2, [2.9, 1.05, 1]], [11.2, BRUN]], k: [[5, 0], [9.5, .1], [11, .8]], fl: [[6.5, 8.6]] }, // [A] juin à août ; jaunit dès la fin de l'été
    arnica: { h: [[1.5, .3], [4.4, .32], [5.6, .75], [6.6, 1], [8.5, .95], [10, .6], [11, .35]], c: [[1.5, BRUN], [4.8, [1.15, 1.12, .9]], [7.5, T1], [9.2, [1.6, 1, 1]], [10.5, FANE]], fl: [[5.9, 8.3]] }, // [A] juin à août
    // ----- tourbière -----
    sphaigne: { h: 1, c: [[1.5, [1.05, .62, .75]], [4, [1.0, .9, .85]], [5.5, [.95, 1.05, .85]], [7.6, [1.2, 1.05, 1]], [9.5, [1.2, .85, .8]], [10.8, [1.35, .62, .62]]] }, // [A] persistante ; [B] rougit au froid et au soleil, selon l'espèce
    linaigrette: { h: [[1.5, .5], [3.5, .5], [5, .9], [6.5, 1], [9, .9], [11, .7]], c: [[1.5, [2.6, .8, 1.3]], [3.8, [1.9, .95, 1.1]], [5.2, [1.1, 1.05, .9]], [7.5, [1.2, 1, 1]], [9.4, [2.2, .85, 1]], [10.7, [3.2, .8, 1]]], k: [[4.5, 0], [9.5, .1], [12.5, .65], [3, .5]], fr: [[5, 7.6]] }, // [A] houppes (fruits) de mai à juillet, feuilles rousses en automne
    canneberge: { h: 1, c: [[1.5, [2.2, .6, .9]], [4.5, [1.3, 1.05, .9]], [7.5, T1], [10.8, [1.8, .72, .9]]], fl: [[5.7, 7.8]], fr: [[8.8, 14.6]] }, // [A] persistante, fleurs en juin-juillet, baies de septembre à l'hiver ; [B] feuilles rougies l'hiver
    drosera: { h: [[1.5, .3], [3.8, .32], [5.2, .8], [6.5, 1], [9, .95], [10.5, .6], [11.5, .32]], c: [[1.5, [.8, .5, .6]], [4.4, [.9, 1.05, .8]], [7.5, T1], [10.5, [1.1, .55, .6]]], fl: [[6.7, 8.8]] }, // [A] juillet-août (CBN de Brest) ; passe l'hiver en bourgeon serré
    // ----- marais saumâtre -----
    scirpe: { h: [[1.5, .4], [3.4, .3], [4.6, .6], [6.5, 1], [9, 1], [11, .75], [12.3, .5]], c: [[1.5, [2.3, .95, 1.6]], [3.6, [1.8, 1.05, 1.2]], [5, [1.2, 1.18, .85]], [7.2, T1], [9.2, [1.7, 1, 1]], [10.6, [3, 1.05, 1.3]], [12, [2.6, 1, 1.7]]], k: [[4.4, 0], [9.5, .1], [12, .7], [3, .6]], fr: [[6.3, 11.4]] }, // [A] caduc, brun l'hiver ; [B] épillets de juin à octobre
    obione: { h: [[1.5, .9], [6, 1], [11, .97]], c: [[1.5, [.9, .8, .85]], [5, [1, 1.06, .92]], [8, [1.06, 1.02, 1]], [11, [.95, .88, .9]]], g: .4 }, // [A] persistante, argentée ; ses fleurs, minuscules, ne sont pas dessinées
    salicorne: { h: [[1.5, .5], [3.2, .3], [4.2, .25], [6, .7], [8, 1.05], [10.5, 1.05], [12, .75]], c: [[1.5, [1.7, .7, 1.2]], [3.6, [1.5, .8, 1]], [4.6, [1.05, 1.1, .9]], [7.6, [.85, 1.1, .9]], [9.3, [2, .75, .9]], [10.5, [4.2, .3, .9]], [11.6, [2.8, .32, .8]], [12.3, [1.9, .65, 1.1]]] }, // [A] annuelle : lève au printemps, rougit de septembre à novembre, tiges mortes l'hiver
    limonium: { h: [[1.5, .28], [3.6, .35], [5, .75], [7, 1], [9.5, .95], [11, .55]], c: [[1.5, [2.2, .75, 1.2]], [4.4, [1.1, 1.1, .9]], [7.5, T1], [9.8, [1.7, .95, 1]], [10.9, [2.8, .85, 1.1]]], fl: [[6.7, 9.7]] } // [A] juillet à septembre
  };

  // =====================================================================
  //  LES MILIEUX : herbe de fond (h, c, k) et sol (s = teinte, n = neige au sol au plus fort de l'hiver)
  //  Neige au sol : 0,3 = quelques traces, 0,5 = une plaque sur deux, 0,7 = presque tout. Le bord de l'étang, doux et salé, n'en garde presque pas. [C]
  // =====================================================================
  const FEUILLES = [2.05, .92, .72], MILIEUX = {
    friche: { h: [[1.5, .5], [3.5, .5], [4.8, .8], [6.5, 1.12], [8.5, 1.02], [10.5, .8], [12, .55]], c: [[1.5, [1.8, 1, 1.7]], [3.6, [1.05, 1.05, .9]], [5, [.95, 1.5, .66]], [6.4, [1.3, 1.12, 1]], [7.6, [2.1, 1.38, 1.7]], [8.7, [2.2, 1.3, 1.8]], [10.6, [1.7, .85, 1.1]], [12, [1.6, .82, 1.3]]], k: [[4.5, 0], [8.5, .12], [10.5, .35], [1, .85], [3.2, .7]], s: [[1.5, [1.4, .74, 1]], [5, [.9, 1.4, .75]], [7.7, [1.5, 1.22, 1.15]], [10.6, [1.35, .9, .85]]], n: .56 },
    prairie: { h: [[1.5, .42], [3.5, .48], [5, .85], [6.5, 1.22], [8.5, 1.2], [10, .85], [12, .5]], c: [[1.5, [2.5, .98, 2.5]], [3.6, [1.2, 1.02, 1]], [5, [1.15, 1.22, .75]], [6.3, [1.7, 1.2, 1]], [7.6, [3.5, 1.42, 2.1]], [8.8, [3.5, 1.35, 2.2]], [10.6, [2.3, .7, 1.5]], [12, [2.4, .8, 2]]], k: [[4.5, 0], [8, .1], [9.5, .3], [1, .9], [3.2, .75]], s: [[1.5, [1.75, .74, 1.15]], [5, [.95, 1.2, .8]], [7.7, [1.9, 1.3, 1.1]], [10.6, [1.6, .74, .8]]], n: .58 },
    mare: { h: [[1.5, .5], [3.5, .52], [5, .85], [7, 1.12], [9, 1.05], [11, .8]], c: [[1.5, [2.8, 1.15, 2.6]], [3.6, [1.3, 1.02, 1.1]], [5, [1.1, 1.2, .75]], [7.5, [1.15, 1.02, .95]], [9.4, [1.6, 1, 1.1]], [10.7, [3.3, .95, 1.4]], [12, [2.8, 1, 2]]], k: [[4.5, 0], [10, .15], [1, .8], [3.2, .7]], s: [[1.5, [1.55, .78, 1]], [5, [.92, 1.16, .82]], [7.7, T1], [10.6, [1.6, .88, .78]]], n: .52 },
    bocage: { h: [[1.5, .5], [3.5, .55], [5, .95], [7, 1.12], [9, 1], [11, .75]], c: [[1.5, [1.7, .92, 1.6]], [3.6, [1.05, 1.02, .9]], [5, [1.02, 1.2, .72]], [7.6, [1.7, 1.18, 1.2]], [9, [1.7, 1.08, 1.2]], [10.6, [2.3, .82, 1.1]], [12, [1.8, .75, 1.2]]], k: [[4.5, 0], [10, .2], [1, .75], [3.2, .6]], s: [[1.5, [1.6, .72, .8]], [5, [.92, 1.16, .82]], [7.7, [1.3, 1.12, 1]], [10.8, FEUILLES], [12, [1.8, .85, .75]]], n: .52 },
    foret: { h: [[1.5, .45], [3.5, .6], [5, 1.05], [7.5, .95], [10, .8], [12, .5]], c: [[1.5, [2.4, .8, 1.3]], [3.6, [1.15, 1.05, .9]], [5, [1.15, 1.3, .75]], [7.6, T1], [9.5, [1.3, .95, 1]], [10.8, [3.6, .85, 1.1]], [12, [3, .75, 1.1]]], k: [[4.3, 0], [10, .1], [12.5, .7], [3, .5]], s: [[1.5, [1.95, .92, .85]], [3.7, [1.55, .92, .8]], [5.2, [.95, 1.12, .8]], [7.7, T1], [9.7, [1.3, .95, .85]], [10.9, [2.8, 1.02, .6]], [11.8, [2.7, .95, .62]]], n: .46 },
    ripisylve: { h: [[1.5, .45], [3.5, .52], [5, .92], [7, 1.15], [9, 1.05], [11, .75]], c: [[1.5, [2.1, .92, 1.6]], [3.6, [1.1, 1.02, .9]], [5, [1.02, 1.22, .72]], [7.6, [1.05, 1.02, .9]], [9.4, [1.3, 1, 1]], [10.7, [2.7, 1.02, 1]], [12, [2.1, .82, 1.3]]], k: [[4.5, 0], [10, .15], [1, .85], [3.2, .7]], s: [[1.5, [1.65, .8, .85]], [5, [.92, 1.15, .82]], [7.7, T1], [10.6, [2.3, 1.2, .62]], [11.8, [1.95, 1, .7]]], n: .46 },
    montagne: { h: [[1.5, .4], [4.5, .45], [6, .85], [7.5, 1.12], [9, .9], [10.5, .65]], c: [[1.5, [2.4, 1.1, 2]], [4, [1.9, 1, 1.4]], [5.4, [1.05, 1.15, .8]], [7.5, [1.05, 1.12, .85]], [8.8, [2, 1.12, 1.2]], [10.2, [3.1, .95, 1]], [11.5, [2.7, .85, 1.2]]], k: [[5, 0], [9, .1], [11, .6], [3.5, .8]], s: [[1.5, [1.3, .95, 1]], [4, [1.3, .98, .95]], [5.6, [.95, 1.15, .82]], [7.6, [.95, 1.18, .82]], [8.9, [1.4, 1.02, .85]], [10.4, [1.95, .86, .68]]], n: .6 },
    tourbiere: { h: [[1.5, .6], [3.6, .6], [5.4, .95], [7.5, 1.05], [10, .9]], c: [[1.5, [2.1, .75, 1.2]], [4, [1.6, .9, 1]], [5.2, [.85, 1.4, .65]], [7.6, [1.35, 1.12, .9]], [9.3, [1.8, .8, .8]], [10.6, [2.45, .7, .7]]], k: [[4.5, 0], [9.5, .1], [12.5, .55], [3.4, .5]], s: [[1.5, [1.15, .68, .72]], [4, [1, .85, .85]], [5.2, [.78, 1.3, .7]], [7.6, [1.08, 1.02, .85]], [9.4, [1.3, .85, .7]], [10.6, [1.65, .62, .5]]], n: .48 },
    marais: { h: [[1.5, .65], [3.8, .6], [5.4, .9], [7.5, 1.05], [10, .95]], c: [[1.5, [1.9, .95, 1.5]], [4, [1.4, .98, 1.1]], [5.2, [.9, 1.35, .75]], [7.6, [1.1, 1.06, 1]], [9.3, [1.7, .95, 1]], [10.6, [2.5, .75, .9]]], k: [[4.5, 0], [10, .1], [12.5, .4]], s: [[1.5, [1.25, .7, .85]], [5, [.85, 1.25, .8]], [7.6, [.95, 1.08, .9]], [9.5, [1.3, .85, .8]], [10.6, [1.75, .56, .62]], [11.8, [1.4, .62, .7]]], n: .25 },
    // le pays autour de la parcelle : prés et champs
    pays: { h: [[1.5, .5], [3.5, .52], [5, .88], [6.5, 1.12], [8.5, 1.1], [10.5, .8]], c: [[1.5, [2.3, .95, 2.3]], [3.6, [1.1, 1.02, .95]], [5, [1.02, 1.2, .74]], [6.4, [1.5, 1.18, 1]], [7.7, [3, 1.4, 1.9]], [8.7, [3, 1.32, 2]], [10.6, [2.2, .72, 1.5]]], k: [[4.5, 0], [9.5, .2], [1, .8], [3.2, .7]], s: [[1.5, [1.5, .73, 1.2]], [3.6, [.95, .95, .95]], [5, [.82, 1.1, .8]], [6.6, [1.05, 1.08, .95]], [7.8, [1.5, 1.05, .98]], [9, [1.45, .98, .95]], [10.6, [1.5, .73, .85]]], n: .57 }
  };
  const NOMS = Object.keys(MILIEUX), PAYS = NOMS.indexOf('pays');

  // ----- montagne : altitude (en unités de la montagne du plan, voir g.matiere) où la neige commence ; le plein blanc vient une unité plus haut -----
  // [A] la limite descend de l'automne à l'hiver et remonte au printemps ; hauteurs choisies pour l'image [C]
  const LIMITE = [[1.5, .5], [2.7, .9], [3.6, 2.0], [5.1, 3.7], [6, 4.7], [7.6, 5.75], [9, 5.6], [10, 4.9], [10.8, 4.1], [11.8, 2.6], [12.6, 1]];
  // glace mince sur la mare et les gouilles : au cœur de l'hiver, partielle [B]
  const GLACE = [[12.4, 0], [12.9, .5], [1.5, 1], [2.3, .6], [2.8, .12], [3, 0]];
  // lumière : teinte du soleil, force du soleil, force du ciel, teinte de la brume (multipliées à celles du ciel de la direction C)
  const LUMIERE = { sol: [[1.5, [.97, 1.02, 1.16]], [5, [.99, 1.02, 1.02]], [7.6, [1.03, 1, .93]], [10.6, [1.05, .95, .84]]], is: [[1.5, .86], [5, 1.02], [7.6, 1.08], [10.6, .96]], ih: [[1.5, 1.14], [5, 1.03], [7.6, .97], [10.6, .95]], br: [[1.5, [1.03, 1.03, 1.03]], [5, T1], [7.6, [1.04, 1, .95]], [10.6, [1.1, .98, .88]]] };

  // ---------- le tampon lu par les plantes ----------
  const RANG = {}, LISTE = Object.keys(ESPECES).map(k => [k, ESPECES[k]]).concat(NOMS.map(k => ['herbe:' + k, MILIEUX[k]]));
  LISTE.forEach((l, i) => { RANG[l[0]] = i; });
  const LG = 8, DONNEES = new Float32Array(LISTE.length * LG), tampon = new T.InstancedInterleavedBuffer(DONNEES, LG, 1 << 24); tampon.setUsage(T.DynamicDrawUsage);
  const uSaiSol = { value: LISTE.slice(-NOMS.length).map(() => new T.Vector4(1, 1, 1, 0)) }, uSaiLim = { value: 5.3 }, uSaiMont = { value: 1 }, uGel = { value: 0 }, uSaiArbre = { value: new T.Vector4(1, 1, 1, 0) };
  const lumiere = { sol: T1, is: 1, ih: 1, br: T1 };

  const USE = {}; // usure de la végétation, par ligne (herbacées et herbe seulement) : une plante déjà jaunie prend moins la teinte de saison
  function remplir(m) { // les plantes seules
    const froid = cle(FROID, m);
    LISTE.forEach((l, i) => {
      const e = l[1], c = cle(e.c, m), o = i * LG, k = cle(e.k || 0, m);
      DONNEES[o] = c[0]; DONNEES[o + 1] = c[1]; DONNEES[o + 2] = c[2]; DONNEES[o + 3] = e.nu == null ? USE[l[0]] || 0 : cle(e.nu, m);
      DONNEES[o + 4] = cle(e.h || 1, m); DONNEES[o + 5] = fen(e.fl, m); DONNEES[o + 6] = fen(e.fr, m);
      DONNEES[o + 7] = Math.min(.99, .46 * froid * (e.g || (e.nu ? .5 : e.n != null ? Math.min(.7, e.n * 1.2) : /scirpe|salicorne|limonium/.test(l[0]) ? .3 : 1))) + 2 * Math.round(k * 15);
    });
    tampon.needsUpdate = true;
  }
  let mois = moisDe(0, .5), cible = mois, depart = mois, tt = 1, etat = 0, pose = null; // pose : mois montré par une cinématique
  function appliquer() {
    remplir(mois); const froid = cle(FROID, mois);
    NOMS.forEach((b, i) => { const M = MILIEUX[b], s = cle(M.s, mois); uSaiSol.value[i].set(s[0], s[1], s[2], M.n * froid); });
    uSaiLim.value = cle(LIMITE, mois); uGel.value = cle(GLACE, mois);
    { const c = cle(ESPECES.chene.c, mois); uSaiArbre.value.set(c[0], c[1], c[2], cle(ESPECES.chene.nu, mois)); }
    for (const k in lumiere) lumiere[k] = cle(LUMIERE[k], mois);
    G.saisons.froid = froid; uFroid.value = froid;
  }
  const uFroid = { value: 0 };

  G.saisons = {
    ESPECES, MILIEUX, NOMS, PAYS, uSaiSol, uSaiLim, uSaiMont, uGel, uSaiArbre, uFroid, lumiere, froid: 0,
    mois: () => mois,
    definir(i, part, net) {
      const c = moisDe(((Math.floor(+i) || 0) % 4 + 4) % 4, part); let d = mod(c) - mod(mois); if (d > 6) d -= 12; if (d < -6) d += 12; // par le plus court chemin de l'année
      cible = mois + d; if (Math.abs(d) < 1e-4) return;
      if (net || G.RM || Math.abs(d) < .12) { // dérive au fil de la saison : trop lente pour se voir, posée d'un coup (sauf pendant une transition, qu'elle prolonge)
        if (!net && !G.RM && tt < 1) return; mois = cible = mod(cible); tt = 1; appliquer(); etat = 1;
      } else { depart = mois; tt = 0; }
    },
    maj(dt) {
      if (tt < 1) { tt = G.RM ? 1 : Math.min(1, tt + dt / DUREE); mois = tt >= 1 ? (cible = mod(cible)) : depart + (cible - depart) * lisse(0, 1, tt); appliquer(); etat = 0; return 2; }
      const e = etat; etat = 0; return e;
    },
    // Saison montrée le temps d'une cinématique, sans toucher à la date du jeu. w : poids [printemps, été, automne, hiver] ; k : force, 0 à 1 ;
    // poser(null) rend la vraie saison. Le mois montré est la moyenne des saisons pesées, prise sur le cercle de l'année.
    poser(w, k) {
      let m = mois;
      if (w && k > 0) {
        let x = 0, y = 0; for (let i = 0; i < 4; i++) { const a = moisDe(i) / 12 * Math.PI * 2; x += w[i] * Math.cos(a); y += w[i] * Math.sin(a); }
        if (Math.hypot(x, y) > .05) { let d = mod(Math.atan2(y, x) / (Math.PI * 2) * 12) - mod(mois); if (d > 6) d -= 12; if (d < -6) d += 12; m = mois + d * k; }
      }
      if (m === pose || (pose === null && m === mois)) return; const av = mois; mois = m; try { appliquer(); } finally { mois = av; } pose = m === av ? null : m; etat = 1;
    },
    rang: k => RANG[k],
    usure(lignes, v) { let ch = false; for (const k of lignes) if ((USE[k] || 0) !== v) { USE[k] = v; ch = true; } if (ch) remplir(mois); },
    attribuer(geo, ligne) { const r = RANG[ligne]; if (r === undefined) return geo; geo.setAttribute('aSaiA', new T.InterleavedBufferAttribute(tampon, 4, r * LG)); geo.setAttribute('aSaiB', new T.InterleavedBufferAttribute(tampon, 4, r * LG + 4)); return geo; },
    figer(m, f) { remplir(m); try { f(); } finally { remplir(mois); } },
    // Neige posée sur ce qui regarde le ciel, pour les matières qui ne sont pas des plantes (toits, rochers) : trois lignes de shader de plus, sans variante.
    enneiger(m, cle, force) {
      const base = m.onBeforeCompile, cp = m.customProgramCacheKey();
      m.onBeforeCompile = sh => {
        base(sh); sh.uniforms.uSaiFroid = uFroid;
        sh.vertexShader = 'varying float vSaiHaut;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 sn = objectNormal;\n#ifdef USE_INSTANCING\n  sn = mat3( instanceMatrix ) * sn;\n#endif\n  vSaiHaut = normalize( mat3( modelMatrix ) * sn ).y; }');
        sh.fragmentShader = 'varying float vSaiHaut; uniform float uSaiFroid;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .60, .655, .74 ), smoothstep( .4, .85, vSaiHaut ) * uSaiFroid * ' + force.toFixed(2) + ' );\n#include <emissivemap_fragment>');
      };
      m.customProgramCacheKey = () => 'neige-' + cle;
    }
  };
  appliquer();
})();
