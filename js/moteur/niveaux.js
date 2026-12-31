// Sylve, moteur 3D : les niveaux du hameau. Trois choses, avec les pièces d'ouvrages.js :
//   1. ce que chaque niveau laisse dans le village, en plus des maisons de hameau.js : la longue table (3), la halle (4), l'alignement (5), les mâts à lanterne (6) ;
//   2. le chantier du niveau suivant, en trois étapes visibles pendant l'attente ;
//   3. les six mises en scène de validation, écrites pour le cadre des cinématiques (mythes.js) : tout y est fonction de k, on peut passer, figer, revoir.
// Contrat : docs/moteur.md, « Les niveaux du hameau ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.ouvrages || !G.hameau) return;
  const O = G.hameau.outils, B = G.ouvrages, { pose, poutre, double, toit, tonneau, K, mat } = B.pieces, { Chantier, PIERRE, PIERRE2, BOIS, BOIS2, CLAIR } = O, { C, mulC, clamp, lisse, lerp } = G.outils, PI = Math.PI, TAU = PI * 2;
  const MUR = 0, TOIT = 1, PETIT = 2, V = (x, y, z) => new T.Vector3(x, y, z);

  // =====================================================================
  //  PLACES, en unités du monde (mêmes règles qu'ouvrages.js)
  // =====================================================================
  const HALLE = B.PLACES.halle.p, PUITS = [-1.1, 28.6], FOUR = [-6.9, 33.1], TABLE = [-1.75, 29.55, 0, 3.6, 1.1];
  // l'alignement : cinq paires le long de la route du port ; les mâts : du bout du village à la rive
  const ALLEE = [[-20.9, 27.9], [-21.1, 30.95], [-23.4, 27.55], [-23.6, 30.65], [-25.9, 26.7], [-25.7, 29.85], [-28.3, 25.95], [-27.9, 29.05], [-30.8, 25.05], [-30.1, 28]].map((p, i) => [p[0], p[1], .45 + (i * .37 % 1) * .06]);
  const MATS = [[15.3, 27.4], [10.2, 28.5], [4.9, 28.35], [.6, 26.1], [-5.6, 28.6], [-11.6, 28.75], [-16.9, 29.4], [-22.3, 28.05], [-26.9, 28], [-29.5, 26.05], [-34, 24.4]];
  const HAL = { lo: 6.7, de: 3.3, hp: 1.7, hf: 3.45, pas: [-3.05, -1.02, 1.02, 3.05] };

  // =====================================================================
  //  PIÈCES
  // =====================================================================
  // une ferme de charpente, debout dans le plan y-z, à la distance x du milieu : poteaux, entrait, arbalétriers, poinçon, liens
  function ferme(L, q, x) {
    const b = HAL.de / 2, H = HAL.hp, F = HAL.hf, c = K.neuf, c2 = mulC(K.neuf, .88), e = .19;
    [-1, 1].forEach(s => { L.boite(x, H / 2, s * b, e, H, e, c, 'hb'); poutre(L, [x, H - .05, s * (b + .22)], [x, F, 0], .15, .17, c2); if (q) { poutre(L, [x, H - .62, s * (b - .04)], [x, H, s * (b - .66)], .11, .12, c2); poutre(L, [x, H + .12, s * .12], [x, H + (F - H) * .5, s * b * .48], .1, .11, c2); } });
    L.boite(x, H, 0, e * .9, .2, HAL.de + .4, c, q ? '' : 'vr'); if (q) L.boite(x, (H + F) / 2, 0, .15, F - H, .15, c, 'b');
  }
  function socleHalle(L, q) {
    pose(L, MUR, mat.UNI); L.boite(0, -.42, 0, HAL.lo + .7, 1, HAL.de + .8, p => mulC(PIERRE2, p[1] < 0 ? .7 : .95), 'b'); L.boite(0, -.2, HAL.de / 2 + .6, 2.2, .46, .4, PIERRE2, 'b');
    if (q) HAL.pas.forEach(x => [-1, 1].forEach(s => L.boite(x, .14, s * HAL.de / 2, .34, .16, .34, PIERRE, 'b')));
  }
  // le toit de la halle, posé travée par travée ; case : la case d'avancement
  function toitHalle(L, q) {
    const A = HAL.lo / 2 + .3, b = HAL.de / 2 + .22, pe = (HAL.hf - HAL.hp) / b, ze = b + .3, ye = HAL.hf - ze * pe + .2, yf = HAL.hf + .2, vv = Math.hypot(ze, yf - ye), n = q ? 6 : 2, ep = .08;
    [[HAL.hf, 0], [HAL.hf - pe * b * .5, b * .5], [HAL.hf - pe * b * .5, -b * .5]].slice(0, q ? 3 : 0).forEach((p, i) => { pose(L, PETIT, mat.UNI, [0, p[0] + .9, p[1]], i * .03); L.boite(0, p[0] + .06, p[1], 2 * A - .1, .12, .12, K.neuf); });
    for (let i = 0; i < n; i++) { const x0 = -A + i * 2 * A / n, x1 = x0 + 2 * A / n; [1, -1].forEach(s => { const P = (x, y, z) => [x * s, y, z * s], a = s > 0 ? x0 : -x1, d = s > 0 ? x1 : -x0, col = mulC(i % 2 ? K.tuile : K.tuile2, .97 + .07 * (i % 2)); pose(L, TOIT, mat.TUILE, [(x0 + x1) / 2, (ye + yf) / 2, s * ze / 2], .22 + .72 * i / Math.max(1, n - 1));
      L.face([P(a, ye + ep, ze), P(d, ye + ep, ze), P(d, yf + ep, 0), P(a, yf + ep, 0)], col, [[a, 0], [d, 0], [d, vv], [a, vv]]); L.mat = mat.UNI; L.face([P(d, ye, ze), P(a, ye, ze), P(a, yf, 0), P(d, yf, 0)], mulC(BOIS, .7)); L.face([P(a, ye, ze), P(d, ye, ze), P(d, ye + ep, ze), P(a, ye + ep, ze)], mulC(col, .62));
      if (i === (s > 0 ? n - 1 : 0)) L.face([P(d, ye, ze), P(d, yf, 0), P(d, yf + ep, 0), P(d, ye + ep, ze)], mulC(col, .62)); if (i === (s > 0 ? 0 : n - 1)) L.face([P(a, yf, 0), P(a, ye, ze), P(a, ye + ep, ze), P(a, yf + ep, 0)], mulC(col, .62)); }); }
    pose(L, TOIT, mat.UNI, [0, yf, 0], .95); L.boite(0, yf + .1, 0, 2 * A, .1, .16, mulC(K.tuile, 1.12), 'b');
    [-1, 1].forEach(s => { pose(L, TOIT, mat.PLANCHES, [s * A, HAL.hp + .8, 0], .85); const x = s * (HAL.lo / 2 - .1), y0 = HAL.hp + .12, w = (HAL.hf - y0) / pe; double(L, [[x, y0, w], [x, y0, -w], [x, HAL.hf, 0]], BOIS); });
  }
  function halleEntiere(L, q) { socleHalle(L, q); L.f.y += .1; HAL.pas.forEach((x, i) => { pose(L, MUR, mat.UNI, null, i * .2); ferme(L, q, x); }); L.f.y -= .1; toitHalle(L, q); L.f.o = 0; }
  function rameau(L, q) { poutre(L, [0, 0, 0], [.04, .75, 0], .05, .05, BOIS2); const n = q ? 11 : 6; for (let i = 0; i < n; i++) { const a = i * 2.4, h = .32 + i * .5 / n, d = .24 * (1 - i / n * .6); L.fut(Math.cos(a) * d, h, Math.sin(a) * d, .03, .14, .1, 4, i % 3 ? K.feuille : C('#7fa445'), false, i * .3); L.fut(Math.cos(a) * d, h + .1, Math.sin(a) * d, .14, .002, .18, 4, i % 3 ? C('#7fa445') : K.feuille, false, i * .3); } }
  // un segment de la longue table et ses deux bancs ; x : son milieu
  function table(L, q, x, l) { pose(L, PETIT, mat.PLANCHES, [x, 0, 0]); L.boite(x, .47, 0, l, .06, .5, CLAIR, q ? 'b' : 'bgd'); L.mat = mat.UNI; [-1, 1].forEach(s => { L.boite(x + s * l * .36, .22, 0, .07, .48, .4, BOIS2, 'hb'); L.boite(x, .27, s * .5, l * .96, .05, .17, BOIS, q ? 'b' : 'bgdr'); if (q) L.boite(x + s * l * .36, .12, s * .5, .06, .26, .14, BOIS2, 'hb'); }); }
  const pains = (L, q, x) => { pose(L, PETIT, mat.UNI, [x, .5, 0], .5); L.boite(x - .2, .54, .04, .24, .09, .13, C('#b9803f'), 'b'); if (q) { L.boite(x + .22, .54, -.08, .22, .08, .12, C('#c08a48'), 'b'); L.fut(x + .05, .5, .12, .06, .045, .16, 5, C('#8f4433'), true); } };
  const tableEntiere = (L, q) => { for (let i = 0; i < 3; i++) { const x = -1.2 + i * 1.2; table(L, q, x, 1.16); pains(L, q, x); } };
  // un mât et sa lanterne ; la vitre est celle des fenêtres : elle s'allume chaque nuit, selon la vie du village
  function lanterne(L, q, eteinte) {
    L.boite(0, .75, 0, .09, 1.7, .09, BOIS2, q ? 'b' : 'br'); L.boite(.16, 1.56, 0, .36, .06, .06, BOIS2, q ? 'g' : 'gbr'); if (q) L.boite(.3, 1.5, 0, .2, .03, .2, K.noir);
    L.mat = eteinte ? mat.UNI : mat.FENETRE; const c = eteinte ? C('#4a4636') : C('#8f7a4a'), a = .08; [[[-a, a], [a, a]], [[a, a], [a, -a]], [[a, -a], [-a, -a]], [[-a, -a], [-a, a]]].slice(0, q ? 4 : 2).forEach(f => L.face([[.3 + f[0][0], 1.22, f[0][1]], [.3 + f[1][0], 1.22, f[1][1]], [.3 + f[1][0], 1.49, f[1][1]], [.3 + f[0][0], 1.49, f[0][1]]], c, [[.1, .1], [.4, .1], [.4, .4], [.1, .4]])); L.mat = mat.UNI;
  }
  const mats = (n, eteinte) => (L, q) => { const f = L.f; MATS.slice(0, n).forEach((p, i) => { L.objet(f.niv, p[0], p[1], p[0] < -20 ? -.3 : .1, i / MATS.length * .8, .05); pose(L, PETIT, mat.UNI, [0, 0, 0]); lanterne(L, q, eteinte); }); L.f = f; };
  const piquet = (L, x, z, h, col) => { const f = L.f; L.objet(f.niv, x, z, .3, .3, .3); pose(L, PETIT, mat.UNI, [0, 0, 0]); L.boite(0, h / 2 - .1, 0, .055, h + .2, .055, col || CLAIR, 'b'); L.f = f; };
  const cordeau = (L, P, h) => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; poutre(L, [a[0], L.sol(a[0], a[1]) + h, a[1]], [b[0], L.sol(b[0], b[1]) + h, b[1]], .025, .025, C('#efe6cf')); } };
  const libreRepere = L => { L.f = { niv: L.f.niv, x: 0, y: 0, z: 0, c: 1, s: 0, o: 0, g: .3 }; pose(L, MUR, mat.UNI); };
  const coins = (x, z, a, b) => [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]];

  // =====================================================================
  //  LE CHANTIER DU NIVEAU SUIVANT : ETAPES[n](L, q, k), k de 1 à 3. Le hameau de niveau n attend ; ce qui est posé reste posé.
  // =====================================================================
  const ETAPES = {
    0: (L, q, k) => { [[-3.4, 24.7, 1.35, .95], [1.4, 24.6, 1.25, .9]].forEach(m => { libreRepere(L); const P = coins(m[0], m[1], m[2], m[3]); if (k < 2) { cordeau(L, P, .4); P.forEach(p => piquet(L, p[0], p[1], .6)); } else { L.objet(L.f.niv, m[0], m[1], 0, 0, .3); pose(L, MUR, mat.ENDUIT); const h = k > 2 ? 1.2 : .7; [[0, m[3], 2 * m[2], .12], [0, -m[3], 2 * m[2], .12], [m[2], 0, .12, 2 * m[3]], [-m[2], 0, .12, 2 * m[3]]].forEach(w => L.boite(w[0], h / 2 - .2, w[1], w[2], h + .4, w[3], K.enduit, 'b')); if (k > 2) toit(L, { a: m[2], b: m[3], h: 1.2, ht: .8, col: K.chaume, mat: mat.CHAUME, leger: !q }); } }); },
    1: (L, q, k) => { const n = q ? 9 : 6; L.objet(L.f.niv, PUITS[0], PUITS[1], .3, 0, .3); pose(L, MUR, mat.UNI); L.fut(0, .02, 0, .5, .5, .02, n, C('#2c241b'), true); pose(L, PETIT); L.fut(-1, -.05, -.35, .5, .08, .42, n, K.terre); if (k > 1) { for (let i = 0; i < n; i++) { const a = i / n * TAU; L.boite(Math.cos(a) * .5, .2, Math.sin(a) * .5, .3, .5, .26, mulC(PIERRE, .86 + (i % 3) * .1), 'b'); } } if (k > 2) { [-1, 1].forEach(s => L.boite(s * .5, .8, 0, .09, 1.3, .09, CLAIR, 'b')); L.boite(0, 1.3, 0, 1.1, .1, .1, BOIS); L.boite(0, .85, 0, .03, .8, .03, K.corde, 'hb'); } else if (k > 1) L.boite(.95, .12, .3, .7, .26, .4, PIERRE2, 'b'); },
    2: (L, q, k) => { L.objet(L.f.niv, FOUR[0], FOUR[1], .6, 0, .3); pose(L, MUR, mat.UNI); L.boite(0, .1, 0, 1.36, .55, 1.26, PIERRE, 'b'); pose(L, PETIT); L.fut(0, .36, -.05, .56, .3, .46, q ? 9 : 6, C('#b08a62')); L.fut(0, .82, -.05, .3, .02, .14, q ? 9 : 6, C('#b08a62')); L.face([[-.2, .4, .5], [.2, .4, .5], [.15, .66, .47], [-.15, .66, .47]], C('#241c16'));
      if (k > 1) { L.objet(L.f.niv, -1.6, 28.7, .1, 0, .3); for (let i = 0; i < (q ? 7 : 4); i++) { pose(L, PETIT, mat.UNI, [-1.5 + i * .5, 0, 0]); L.boite(-1.4 + i * .48, .07, (i % 2) * .42 - .2, .42, .1, .36, mulC(PIERRE, .84 + (i % 3) * .1), 'b'); } L.boite(1.6, .2, -.6, .8, .5, .6, PIERRE2, 'b'); }
      if (k > 2) { L.objet(L.f.niv, FOUR[0] - 1.3, FOUR[1] + .3, .6, 0, .3); pose(L, PETIT, mat.PLANCHES); L.boite(0, .32, 0, .7, .75, .6, CLAIR, 'b'); } },
    3: (L, q, k) => { const [x, z] = HALLE, P = coins(x, z, HAL.lo / 2 + .6, HAL.de / 2 + .7); if (k < 2) { libreRepere(L); pose(L, PETIT, mat.UNI, [x, L.sol(x, z), z]); cordeau(L, P, .5); P.forEach(p => piquet(L, p[0], p[1], .75)); return; }
      socleHalle(L, q); tasDeBois(L, q); if (k > 2) couchees(L, q); },
    4: (L, q, k) => { const n = q ? 7 : 5; ALLEE.forEach((p, i) => { L.objet(L.f.niv, p[0], p[1], i, i / 10 * .7, .3); pose(L, PETIT, mat.UNI, [0, 0, 0]); L.fut(0, .02, 0, .34, .34, .015, n, C('#33281c'), true); L.fut(.46, -.04, .1, .26, .04, .2, n - 1, K.terre); if (k > 1) L.boite(.12, .55, 0, .06, 1.3, .06, CLAIR, 'b'); });
      if (k > 2) { L.objet(L.f.niv, -19.2, 31, .4, .7, .3); pose(L, PETIT, mat.UNI, [0, 0, 0]); L.boite(0, .08, 0, 1.6, .24, .5, K.terre, 'b'); for (let i = 0; i < (q ? 7 : 4); i++) { const u = -.65 + i * (q ? .21 : .4); poutre(L, [u, .1, 0], [u + .35, 1.15, .06 * (i % 3 - 1)], .035, .035, BOIS); if (q) L.fut(u + .33, 1, 0, .11, .02, .34, 4, K.feuille); } } },
    5: (L, q, k) => mats([4, 8, 11][k - 1], true)(L, q)
  };
  function tasDeBois(L, q) { const f = L.f; L.objet(f.niv, HALLE[0] + 4.7, HALLE[1] - .6, 1.5, .6, .3); pose(L, PETIT, mat.UNI, [0, 0, 0]); for (let i = 0; i < 2; i++) for (let j = 0; j < (q ? 4 : 2) - i; j++) L.boite(0, .1 + i * .17, (j - (3 - i) / 2) * .24, 2.3, .15, .17, mulC(K.neuf, .74 + .16 * ((i + j) % 2)), 'b'); L.f = f; }
  const COUCHE = i => (89 - (3 - i) * 3.4) * PI / 180; // les fermes attendent couchées, un peu les unes sur les autres
  function couchees(L, q) { // la même ferme, basculée autour de son pied
    HAL.pas.forEach((x, i) => { const M = new Chantier(() => 0); M.objet(0, 0, 0, 0, 0, 0); ferme(M, q, 0); const a = -COUCHE(i), c = Math.cos(a), s = Math.sin(a), t = j => [M.P[j * 3], M.P[j * 3 + 1], M.P[j * 3 + 2]]; pose(L, PETIT, mat.UNI, [x, .1, 0], .3 + i * .1); // chaque pan est une face de quatre sommets
      const vu = new Set(); for (const j of M.I) { const f = Math.floor(j / 4) * 4; if (vu.has(f)) continue; vu.add(f); L.face([0, 1, 2, 3].map(n => { const p = t(f + n), u = p[0] * c + p[1] * s, y = -p[0] * s + p[1] * c; return [x + u, .1 + y + .02, p[2]]; }), [M.C[f * 3], M.C[f * 3 + 1], M.C[f * 3 + 2]]); } }); }

  // =====================================================================
  //  CE QUE LE MOTEUR POSE pour un niveau n et une étape k : la liste rendue à ouvrages.js (api.niveau)
  // =====================================================================
  // o : { age (0 à 1 : l'alignement grandit encore), rameau (la halle vient d'être levée) }
  function objets(n, etape, o) {
    const W = {}, ob = (cle, p, faire, x) => { W[cle] = Object.assign({ cle, p, faire }, x); }; o = o || {};
    if (n >= 3) ob('n:table', TABLE, tableEntiere, { plat: true });
    if (n >= 4) { ob('n:halle', HALLE, halleEntiere, { plat: true }); if (o.rameau) ob('n:rameau', [HALLE[0] - HAL.lo / 2 - .1, HALLE[1], 0, .5, .5], (L, q) => { L.f.y = hautHalle(L.sol) + .1 + HAL.hf + .2; pose(L, PETIT, mat.UNI, [0, 0, 0], .9); rameau(L, q); }, { libre: true }); }
    if (n >= 5) { const a = clamp(o.age == null ? 1 : o.age, .3, 1); ob('n:allee', [0, 0, 0, 1, 1], () => {}, { libre: true, arbres: ALLEE.map(p => [0, p[0], p[1], p[2] * a]), version: a }); }
    if (n >= 6) ob('n:mats', [0, 0, 0, 1, 1], mats(MATS.length, false), { libre: true });
    const k = clamp(Math.floor(etape) || 0, 0, 3), f = ETAPES[n]; if (k && f) for (let i = n === 0 || n === 5 ? k : 1; i <= k; i++) if (n === 0 || n === 5 || i === k) ob('e:' + n, n === 3 ? HALLE : [0, 0, 0, 1, 1], (L, q) => f(L, q, k), { libre: n !== 3, plat: n === 3, version: k });
    return W;
  }
  const hautHalle = sol => Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => sol(HALLE[0] + k[0] * HALLE[3] / 2.4, HALLE[1] + k[1] * HALLE[4] / 2.4))) + .02;

  // =====================================================================
  //  LES SIX MISES EN SCÈNE
  // =====================================================================
  const L6 = window.SylveMythes = window.SylveMythes || {}, monde = () => G.debug.mondes.ile;
  // masque : les ouvrages que la scène remplace, ou qui se trouvent sur le passage de sa caméra
  // atelier d'une scène : maillages dans la matière du village, foule, et leur libération ; les matières sont celles du jeu, elles restent
  function atelier(ctx, ob) {
    const r = monde(), ouv = r.ouv, ham = r.ham, q = ctx.q, M = ouv.matieres, HM = O.materiaux(), jeter = [], grp = new T.Group(), outils = { q, grp, r, ouv, ham, plan: ham.plan, jeter, uP: ouv.uniformes.uP.value };
    const range = m => { m.userData.partage = true; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(2); jeter.push(m); return m; };
    outils.maille = (faire, parent, niv) => { const L = new Chantier(ctx.sol); L.objet(niv || 1, 0, 0, 0, 0, .3); L.f.y = 0; faire(L, q); const g = new T.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); at('position', L.P, 3); at('normal', L.N, 3); at('uv', L.U, 2); at('color', L.C, 3); at('aBase', L.B, 4); at('aX', L.X, 4); at('aAxe', new Array(L.n).fill(0), 1); g.setIndex(L.I); const m = range(new T.Mesh(g, M.bati)); m.customDepthMaterial = M.ombre; (parent || grp).add(m); return m; };
    outils.foule = n => { // les habitants, posés à la main : poser(i, x, z, cap, pas, marche 0..1, travail, taille, dy)
      const g = O.habitant(q > 0), iG = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), iR = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); iG.setUsage(T.DynamicDrawUsage); g.setAttribute('iG', iG); g.setAttribute('iR', iR); for (let i = 0; i < n; i++) iR.setXYZ(i, ...C(O.HABITS[(i * 5 + 2) % 8]));
      const m = range(new T.InstancedMesh(g, HM.gens, n)); m.customDepthMaterial = HM.gensO; m.instanceMatrix.setUsage(T.DynamicDrawUsage); grp.add(m); const _m = new T.Matrix4(), _q = new T.Quaternion(), _y = V(0, 1, 0), _p = V(), _s = V();
      return { poser(i, x, z, cap, ph, am, tr, k, dy) { const e = (.97 + (i * .37 % 1) * .14) * (k == null ? 1 : Math.max(.001, k)); _m.compose(_p.set(x, ctx.sol(x, z) + .02 + (dy || 0), z), _q.setFromAxisAngle(_y, cap), _s.set(e, e, e)); m.setMatrixAt(i, _m); iG.setXYZW(i, ph, am, tr || 0, 0); }, fini() { m.instanceMatrix.needsUpdate = iG.needsUpdate = true; } };
    };
    // porte un objet à hauteur des bras : devant l'habitant tourné vers cap
    outils.porte = (m, x, z, cap, h, av) => { m.position.set(x + Math.cos(cap) * (av || .2), ctx.sol(x, z) + (h || .42), z - Math.sin(cap) * (av || .2)); m.rotation.y = cap; };
    outils.scene = on => { [O.materiaux().bati, M.bati].forEach(m => G.outils.variante(m, 'SCENE', on)); }; // variante des fenêtres et des potagers (hameau.js), le temps de la scène
    outils.uSc = O.U.uSc.value; ham.scene(Object.assign({ muet: true, niveau: ob.n }, ob.ham)); ouv.masquer(ob.masque.concat(['table', 'halle', 'allee', 'mats'].slice(ob.n - 2 < 0 ? 0 : ob.n - 2).map(k => 'n:' + k), [0, 1, 2, 3, 4, 5].map(k => 'e:' + k))); // le village a la taille qu'il avait à ce niveau
    outils.fin = () => { jeter.forEach(m => { m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); outils.scene(false); outils.uSc.set(0, 0, 0, 0); outils.uP[6] = 0; if (r.ham) r.ham.scene(null); if (r.ouv) r.ouv.masquer(null); };
    return outils;
  }
  const cap = (dx, dz) => Math.atan2(-dz, dx), vue = (c, sol, h, fov) => ({ pos: [c[0], Math.max(c[1], sol(c[0], c[2]) + (h || .9)), c[2]], cible: [c[3], c[4], c[5]], fov: fov || 42 });
  // un marcheur : de A à B entre t0 et t1 ; rend place, cap et part de marche
  const marche = (P, t0, t1, t) => { const n = P.length - 1, u = clamp((t - t0) / (t1 - t0), 0, 1), s = u * n, i = Math.min(n - 1, Math.floor(s)), f = s - i; return { x: lerp(P[i][0], P[i + 1][0], f), z: lerp(P[i][1], P[i + 1][1], f), cap: cap(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), am: t > t0 && t < t1 ? 1 : 0, u }; };

  // ---------- 1. Premiers foyers : la première fumée ----------
  L6.niveau1 = {
    duree: 4, milieu: 'mare', image: .74, entree: .7, sortie: .8, fondu: .8,
    creer(ctx) {
      const A = atelier(ctx, { n: 1, masque: [], ham: { fumee: 0 } }), F = A.foule(3), m = A.plan.maisons[1], po = A.plan.portes()[1], fo = A.plan.foyers()[1], fag = A.maille((L, q) => { for (let i = 0; i < (q ? 4 : 2); i++) L.boite(0, (i > 1 ? .09 : 0), (i % 2 - .5) * .1, .1, .08, .42, i % 2 ? BOIS : BOIS2); });
      const ry = m[3], dx = Math.sin(ry), dz = Math.cos(ry), seuil = [po.x, po.z], ouverte = A.maille(L => { L.objet(1, m[1], m[2], ry, 0, .3); pose(L, PETIT, mat.UNI); const px = (1 % 3 - 1) * m[4] / 2 * .34, b = m[5] / 2 + .03; L.face([[px - .19, .02, b], [px + .19, .02, b], [px + .19, .8, b], [px - .19, .8, b]], C('#e8a24a')); });
      const n = 26, fum = ctx.particules(Array.from({ length: n }, (_, i) => ({ p: [fo.x, fo.y, fo.z], v: [.12 + .06 * Math.sin(i * 2), .85, .05 * Math.cos(i * 3)], t0: 1.35 + i * .1, vie: 2.6, taille: .42 + (i % 3) * .14, forme: 'fumee', add: 0, c: [.72, .69, .68], a: .8 }))); A.grp.add(fum); A.scene(true);
      const cam = ctx.courbe([[0, [m[1] + 3.6, 1.7, m[2] + 5.6, m[1] + .1, .8, m[2] + .6]], [.35, [m[1] + 3.5, 1.9, m[2] + 5.8, m[1] + .1, 1, m[2] + .5]], [.8, [m[1] + 4, 3.4, m[2] + 8.2, m[1] - .5, 2.3, m[2]]], [1, [m[1] + 4.2, 4, m[2] + 9, m[1] - .6, 2.6, m[2]]]]);
      return { objet: A.grp, liberer: A.fin,
        maj(t) { const w = marche([[seuil[0] + 2.6, seuil[1] + 1.6], [seuil[0] + .9, seuil[1] + .8], [seuil[0] - dx * .1, seuil[1] - dz * .1]], .05, 1.3, t), k = 1 - lisse(1.15, 1.4, t); F.poser(0, w.x, w.z, w.cap, t * 9, w.am, 0, k); A.porte(fag, w.x, w.z, w.cap, .44, .22); fag.scale.setScalar(Math.max(.001, k)); ouverte.scale.setScalar(t > .5 && t < 1.9 ? 1 : .0001);
          F.poser(1, m[1] + 2.1, m[2] + 1.7, PI - .5, t * 3, .1, -.3 * lisse(1.7, 2.3, t)); F.poser(2, m[1] + 2.5, m[2] + 1.35, PI - .3, t * 3 + 1, .1, -.35 * lisse(1.8, 2.4, t), .68); F.fini(); A.uSc.set(1, lerp(6, -7, lisse(1.2, 2.3, t)), 1.4, 0); if (fum.maj) fum.maj(t); },
        camera: k => vue(cam(k), ctx.sol, .8), lumiere: k => ({ ciel: { nuit: .66, bas: [.95, .5, .26], haut: [.26, .3, .5], voile: .5, halo: .4 }, teinte: [1.1, .84, .68], ambiance: 1.15 + .1 * k }) };
    }
  };
  // ---------- 2. Hameau : la chaîne du puits ----------
  L6.niveau2 = {
    duree: 5.5, milieu: 'mare', image: .84, entree: 1, sortie: 1.2,
    creer(ctx) {
      const A = atelier(ctx, { n: 2, masque: [] }), n = 9, F = A.foule(n), P0 = [-1.9, 28.95], P1 = [-4.35, 30.05], LI = i => [lerp(P0[0], P1[0], i / 6), lerp(P0[1], P1[1], i / 6)], c0 = cap(P1[0] - P0[0], P1[1] - P0[1]);
      const seaux = [0, 1, 2, 3, 4].map(() => A.maille((L, q) => { L.fut(0, -.03, 0, .1, .135, .23, q ? 7 : 5, C('#a9743f')); pose(L, PETIT, mat.EAU); const P = []; for (let i = (q ? 7 : 5) - 1; i >= 0; i--) P.push([Math.cos(i / (q ? 7 : 5) * TAU) * .12, .17, Math.sin(i / (q ? 7 : 5) * TAU) * .12]); L.face(P, K.eau); }));
      const PAS = .42, eau = ctx.particules(Array.from({ length: 36 }, (_, i) => { const u = i / 36; return { p: [-4.8 - u * 2.9, ctx.sol(-5, 30.4) + .5, 30.2 + (i % 5 - 2) * .22], v: [-.5, .6, (i % 3 - 1) * .2], t0: 2.9 + u * 1.7, vie: .8, taille: .06, add: .4, c: [.7, .88, 1], g: 2.6, a: .9 }; })); A.grp.add(eau); A.scene(true);
      const cam = ctx.courbe([[0, [.9, 1.5, 31, -1.5, .6, 28.8]], [.4, [-1.7, 1.45, 32.2, -3.1, .5, 29.5]], [.75, [-3.2, 2.1, 33.8, -5.1, .35, 30.2]], [1, [-1.6, 4, 35, -4.6, .4, 29.8]]]);
      return { objet: A.grp, liberer: A.fin,
        maj(t) { // un seau change de mains toutes les PAS secondes ; tous les bras suivent le même battement
          const b = t / PAS, h = b % 1; for (let i = 0; i < 7; i++) { const p = LI(i), g = lisse(.1, .8, h), s = (i + Math.floor(b)) % 2 ? 1 - g : g; F.poser(i, p[0] + (i % 2 ? .12 : -.12), p[1] + (i % 2 ? .22 : -.22), i % 2 ? PI / 2 + .25 - s * .9 : -PI / 2 + .25 + s * .9, t * 2 + i, .08, -.32, i === 4 ? .74 : 1); }
          F.poser(7, -.95 + .05 * Math.sin(t * 5), 29.35, PI / 2 + .3, t * 4, 0, .5 + .3 * Math.sin(t * 5)); { const u = lisse(2.6, 5, t), x = lerp(-4.9, -7.2, u); F.poser(8, x, 31.65, PI / 2 + .5, t * 4, .3, .45); } F.fini();
          seaux.forEach((m, i) => { const u = b - 1 - i * 1.8, e = Math.floor(u), f = lisse(.1, .8, u - e), v = clamp(e + f, 0, 6); m.visible = u > 0 && v < 5.999; if (!m.visible) return; const p = LI(v); m.position.set(p[0], ctx.sol(p[0], p[1]) + .42 + .07 * Math.sin(PI * f), p[1]); m.rotation.z = .12 * Math.sin(t * 7 + i); });
          A.uSc.set(2, lerp(-3.6, -8.6, lisse(2.7, 4.7, t)), .35, 0); if (eau.maj) eau.maj(t); void c0; },
        camera: k => vue(cam(k), ctx.sol, .8), lumiere: k => ({ teinte: [1.04, 1, .94], force: 1 + .1 * k }) };
    }
  };
  // ---------- 3. Village : le pain commun ----------
  L6.niveau3 = {
    duree: 7, milieu: 'mare', image: .85, entree: 1, sortie: 1.4,
    creer(ctx) {
      const A = atelier(ctx, { n: 3, masque: ['n:table', 'chaufferie', 'maisons'] }), n = 12, F = A.foule(n), tx = TABLE[0], tz = TABLE[1], y0 = Math.max(ctx.sol(tx - 1.6, tz), ctx.sol(tx + 1.6, tz), ctx.sol(tx, tz)) + .02;
      const seg = [0, 1, 2].map(i => A.maille((L, q) => { L.f.y = 0; table(L, q, 0, 1.16); pains(L, q, 0); })), pl = [0, 1, 2].map(() => A.maille((L, q) => { pose(L, PETIT, mat.PLANCHES); L.boite(0, 0, 0, 1.16, .06, .42, CLAIR); void q; })), pain = [0, 1].map(() => A.maille((L, q) => { L.boite(0, 0, 0, .5, .03, .3, BOIS); [-.13, .13].forEach(x => L.boite(x, .06, 0, .2, .1, .16, C('#c08a48'), 'b')); void q; }));
      const fx = FOUR[0], fz = FOUR[1], fc = Math.cos(.6), fs = Math.sin(.6), bouche = [fx + .62 * fs, ctx.sol(fx, fz) + .58, fz + .62 * fc], lu = ctx.lueurs(2), va = ctx.particules(Array.from({ length: 20 }, (_, i) => ({ p: [bouche[0] + .1 * fs, bouche[1] + .1, bouche[2] + .1 * fc], v: [.15 * fs, .5, .15 * fc], t0: .3 + i * .16, vie: 1.6, taille: .3, forme: 'fumee', add: 0, c: [.9, .84, .74], a: .28 }))); A.grp.add(lu, va);
      // trajets : [points, départ, arrivée, ce qui est porté (rang de planche, ou 10 + rang de pain)]
      const X = i => tx - 1.2 + i * 1.2, T0 = [[[[1.4, 26.3], [.2, 27.5], [X(1), tz - .75]], .5, 2.3, 1], [[[-3.4, 26.4], [-3.2, 27.7], [X(0), tz - .75]], 1.1, 3.1, 0], [[[4.6, 29.9], [2.6, 29.4], [X(2) + .2, tz + .2]], 1.6, 3.8, 2], [[[bouche[0] + .5 * fs, bouche[2] + .5 * fc], [-4.4, 32.4], [-4.2, 30.4], [X(0) - .9, tz + .2]], 1.6, 4.6, 10], [[[bouche[0] + .7, bouche[2] + .3], [-4.2, 32.8], [-3.9, 31], [X(1), tz + .8]], 2.4, 5.4, 11]];
      const autres = [[[-8.2, 26.3], [-6, 27.8], [X(0) - .2, tz + .82]], [[6.1, 26.5], [3, 27.9], [X(2) + .1, tz - .78]], [[-10, 29.4], [-6, 28.4], [X(0) + .4, tz - .8]], [[-2.4, 31.4], [-2.2, 31], [X(1) - .5, tz + .84]], [[3.4, 32.3], [1.6, 31.2], [X(2) - .1, tz + .84]]], face = z => z < tz ? -PI / 2 : PI / 2, j = p => Object.assign(p);
      const cam = ctx.courbe([[0, [-4.2, 1.5, 36.4, -6.6, .8, 33.3]], [.2, [-3.6, 1.9, 36.2, -6, .8, 32.9]], [.36, [-.6, 4.4, 35.8, -3.2, .6, 30.6]], [.52, [.9, 3.7, 33.1, -1.6, .45, 29.5]], [.78, [.7, 5.4, 33.3, -1.8, .3, 29.4]], [1, [.4, 7, 34.4, -2, .2, 29.3]]]); void j;
      return { objet: A.grp, liberer: A.fin,
        maj(t) {
          T0.forEach((d, i) => { const w = marche(d[0], d[1], d[2], t), fin = lisse(d[2], d[2] + .35, t), ici = d[3] < 10 ? lisse(d[2] - .1, d[2] + .3, t) : lisse(d[2], d[2] + .3, t); F.poser(i, w.x, w.z, fin > 0 ? face(w.z) : w.cap, t * 8 + i, w.am, w.am ? -.3 : fin * .12 * (1 + Math.sin(t * 3 + i)), t < d[1] ? lisse(d[1] - .3, d[1], t) : 1);
            if (d[3] < 10) { const m = pl[d[3]], s = seg[d[3]]; m.visible = ici < 1 && t > d[1] - .1; if (m.visible) { A.porte(m, w.x, w.z, w.cap, .5, .1); m.rotation.y = w.cap + PI / 2 * (1 - ici) * .3; } s.visible = ici > 0; s.position.set(X(d[3]), y0 - .25 * (1 - ici), tz); s.scale.set(1, Math.max(.01, ici), 1); } else { const m = pain[d[3] - 10]; m.visible = ici < 1 && t > d[1] - .2; if (m.visible) A.porte(m, w.x, w.z, w.cap, .48, .24); } });
          autres.forEach((P, i) => { const a = 1.4 + i * .55, b = a + 2.4, w = marche(P, a, b, t); F.poser(5 + i, w.x, w.z, t > b ? face(w.z) : w.cap, t * 8 + i * 2, w.am, t > b ? .1 * (1 + Math.sin(t * 3 + i)) : 0, (i === 3 ? .7 : 1) * lisse(a - .4, a, t)); });
          F.poser(10, bouche[0] + .75 * fs - .3, bouche[2] + .75 * fc, .6 + PI / 2, t * 4, 0, .35 + .25 * Math.sin(t * 4)); F.poser(11, -.1, 28.1, PI + .6, t * 3, .1, -.2, .66); F.fini(); const v = 1 + .1 * Math.sin(t * 9); lu.poser(0, bouche[0], bouche[1], bouche[2], .9 * v * lisse(.1, .7, t), 1.5, .6, .18); lu.poser(1, 0, 0, 0, 0, 0, 0, 0); if (va.maj) va.maj(t); },
        camera: k => vue(cam(k), ctx.sol, .8), lumiere: () => ({ teinte: [1.08, .97, .84] }) };
    }
  };
  // ---------- 4. Grand village : la levée ----------
  L6.niveau4 = {
    duree: 9, milieu: 'mare', image: .86, entree: 1, sortie: 1.6,
    creer(ctx) {
      const A = atelier(ctx, { n: 4, masque: ['n:halle', 'n:rameau', 'halle', 'pont', 'abreuvoir', 'vannerie'] }), F = A.foule(18), TL = [.9, 1.8, 2.7, 3.6], DL = 1.25, D = this.duree, hx = HALLE[0], hz = HALLE[1], hy = hautHalle(ctx.sol), W = (x, z) => [hx + x, hz + z], q = ctx.q, g = new T.Group(); g.position.set(hx, hy, hz); A.grp.add(g); void D;
      A.maille(socleHalle, g); const to = A.maille(toitHalle, g, 6), fermes = HAL.pas.map(x => { const p = new T.Group(); p.position.set(x, .1, 0); g.add(p); A.maille((L, qq) => { pose(L, MUR, mat.UNI); ferme(L, qq, 0); }, p); return p; }), bq = A.maille(rameau, g); bq.position.set(-HAL.lo / 2 - .1, HAL.hf + .3, 0); void to;
      const cordes = [0, 1].map(() => { const c = new T.CylinderGeometry(.028, .028, 1, 5); c.translate(0, .5, 0); const m = new T.Mesh(c, new T.MeshStandardMaterial({ color: G.outils.lin('#c9ad78'), roughness: 1 })); m.frustumCulled = false; A.grp.add(m); return m; }), a3 = V(), b3 = V(), Y = V(0, 1, 0), d3 = V();
      const leve = u => { u = clamp(u, 0, 1); const e = u * u * (3 - 2 * u); return clamp(e - .035 * Math.sin(u * PI * 6) * Math.sin(PI * u), 0, 1); }; // trois coups d'épaule par ferme
      const po = ctx.particules(Array.from({ length: q ? 26 : 8 }, (_, i) => { const w = W(HAL.pas[i % 4] + (i % 3 - 1) * .3, i % 2 ? 1.7 : -1.7); return { p: [w[0], hy + .2, w[1]], v: [(i % 5 - 2) * .12, .3, .12 * (i % 3 - 1)], t0: TL[i % 4] + DL - .12 + (i % 3) * .05, vie: 1.1, taille: .7, forme: 'fumee', add: 0, c: [.62, .5, .36], a: .3 }; }).concat(Array.from({ length: q ? 30 : 10 }, (_, i) => { const u = i / 30; return { p: [hx - HAL.lo / 2 + Math.sin(i * 2.4) * .3, hy + 4.1 + u * .4, hz + Math.cos(i * 2.4) * .3], v: [.5 * Math.sin(i * 1.9) - .25, .35 - .3 * u, .5 * Math.cos(i * 1.3) + .2], t0: 7 + u * .8, vie: 1.9, taille: .085, forme: 'feuille', add: 0, c: i % 3 ? [.42, .62, .16] : [.95, .72, .25], a: 1, g: .25, tour: 3 }; }))); A.grp.add(po);
      // la caméra part au ras des tireurs, à l'est, puis s'élève : la halle, le village, l'étang derrière
      const cam = ctx.courbe([[0, [9.6, 1.7, 4.6, 1.2, 1.2, .2]], [.3, [8.6, 2.1, 6.4, .5, 1.5, 0]], [.56, [6.4, 3.6, 9.4, -.2, 1.6, 0]], [.8, [5.4, 5.6, 11, -.6, 1.6, -.8]], [1, [5.6, 7.8, 12.6, -1.8, 1, -2.4]]]);
      return { objet: A.grp, liberer: A.fin,
        maj(t) {
          const L4 = TL.map(t0 => leve((t - t0) / DL)); let i = 0; while (i < 3 && t > TL[i + 1] - .1) i++; const act = L4[i], tir = lisse(TL[0] - .5, TL[0], t) * (1 - lisse(TL[3] + DL, TL[3] + DL + .4, t)), fini = lisse(5, 5.6, t), u = clamp((t - TL[i]) / DL, 0, 1), recul = tir * act * 1.1;
          fermes.forEach((f, j) => { f.rotation.z = COUCHE(j) * (1 - L4[j]); }); A.uP[6] = clamp((t - 4.75) / 2.3, 0, 1); const bo = lisse(6.9, 7.4, t) * (1 + .18 * Math.sin(clamp((t - 6.9) / .6, 0, 1) * PI)); bq.visible = bo > .01; bq.scale.setScalar(Math.max(.01, bo * 1.35));
          // deux équipes de six tirent vers l'est ; les fermes, couchées vers l'ouest, se dressent
          for (let j = 0; j < 12; j++) { const s = j % 2 ? 1 : -1, n = j >> 1, w = W(4.7 + n * .5 + recul, s * (1.15 + (n % 2) * .07)), v = W([5.2, 6.1, 4.8, 3.4, 6.5, 2.2][n] + s * .25, s > 0 ? [2.6, 3.1, 3.5, 3, 2.2, 3.4][n] : [-1.6, -.9, -2.3, -2.7, -1.9, -3][n]), px = lerp(w[0], v[0], fini), pz = lerp(w[1], v[1], fini), coup = Math.sin(u * PI * 6) * tir; F.poser(j, px, pz, PI + fini * (s > 0 ? -1 : 1) * [.5, .3, .7, 1.1, .4, 1.3][n], t * 7 + j, clamp(tir * .8 * Math.sin(PI * u) + (fini > 0 && fini < 1 ? 1 : 0), 0, 1), -tir * (.55 + .3 * coup) * (1 - fini)); }
          [0, 1].forEach(j => { const s = j ? 1 : -1, w = W(lerp(HAL.pas[i] - .3, -4.3, fini), s * (2.3 + fini * .2)); F.poser(12 + j, w[0], w[1], s * PI / 2, t * 6, fini > 0 && fini < 1 ? 1 : .2, .7 * (1 - fini)); });
          [[-4.6, 2.3, .3], [-4.2, 2.8, .5], [-1.4, 3.2, 1.4], [-.8, 3.4, 1.6]].forEach((p, j) => { const w = W(p[0], p[1]), e = lisse(7.1, 7.4, t); F.poser(14 + j, w[0], w[1], p[2], t * 3 + j, .12, -.28 * e, j === 1 ? .72 : 1, Math.abs(Math.sin(t * 5 + j)) * .1 * e); }); F.fini();
          const ang = COUCHE(i) * (1 - act); cordes.forEach((c, j) => { const s = j ? 1 : -1, w = W(4.5 + recul, s * 1.17); c.visible = tir > .02; const y = 2.5; a3.set(hx + HAL.pas[i] - Math.sin(ang) * y, hy + .1 + Math.cos(ang) * y, hz + s * .8); b3.set(w[0], ctx.sol(w[0], w[1]) + .5, w[1]); d3.copy(b3).sub(a3); const l = d3.length(); c.position.copy(a3); c.scale.set(1, l + 2.4, 1); c.quaternion.setFromUnitVectors(Y, d3.multiplyScalar(1 / l)); if (c.scale.y > 0) { const bas = ctx.sol(w[0] + 2, w[1]) + .35; if (a3.y + d3.y * c.scale.y < bas) c.scale.y = Math.max(l, (a3.y - bas) / Math.max(.05, -d3.y)); } });
          if (po.maj) po.maj(t);
        },
        camera(k) { const c = cam(k); return { pos: [hx + c[0], Math.max(hy + c[1], ctx.sol(hx + c[0], hz + c[2]) + 1), hz + c[2]], cible: [hx + c[3], hy + c[4], hz + c[5]], fov: 42 }; }, lumiere: k => ({ teinte: [1.05, .98, .9], force: 1 + .12 * lisse(.75, .85, k) }) };
    }
  };
  // ---------- 5. Petit bourg : l'alignement ----------
  L6.niveau5 = {
    duree: 10.5, milieu: 'mare', image: .82, entree: 1.4, sortie: 1.8,
    creer(ctx) {
      const A = atelier(ctx, { n: 5, masque: ['n:allee'] }), F = A.foule(14), q = ctx.q, Fl = window.SylveFlore, ids = ['chene', 'hetre', 'frene'].filter(i => Fl.especes[i]), id = ids[0] || Object.keys(Fl.especes).find(k => Fl.especes[k].type === 'arbre'), geo = Fl.geometrie(id, q ? 1 : 2), n = ALLEE.length;
      // de vrais modèles le temps de la scène ; ensuite les silhouettes du décor, à la même taille
      const im = new T.InstancedMesh(geo, Fl.materiau(id), n); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.userData.partage = true; im.frustumCulled = false; im.receiveShadow = true; A.grp.add(im); // géométrie et matière appartiennent à la flore : on ne les libère pas
      const _m = new T.Matrix4(), _q = new T.Quaternion(), _y = V(0, 1, 0), _p = V(), _s = V(), tut = A.maille((L, qq) => ALLEE.forEach(p => { piquet(L, p[0] + .13, p[1], .95); void qq; })), mottes = A.maille(L => ALLEE.forEach((p, i) => { L.objet(1, p[0], p[1], i, 0, .3); pose(L, PETIT, mat.UNI); L.fut(0, -.05, 0, .38, .2, .13, 6, K.terre, true); }));
      const ordre = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], TP = i => .5 + (i >> 1) * .62; // chaque paire a son moment
      const cam = ctx.courbe([[0, [-16.6, 1.7, 31.3, -21.6, .8, 29.1]], [.3, [-18.8, 1.75, 30, -24.8, .85, 28.4]], [.58, [-19.6, 2.1, 29.8, -27, .95, 27.7]], [.82, [-19.8, 3.7, 30.1, -28.6, .6, 27]], [1, [-19.4, 4.4, 30.4, -29.5, .5, 26.6]]]);
      return { objet: A.grp, liberer() { A.fin(); im.dispose(); },
        maj(t, k) {
          ordre.forEach(i => { const p = ALLEE[i], a = lisse(TP(i), TP(i) + .5, t), g = .24 * a + .76 * lisse(2.9 + i * .06, 8.1, t), e = Math.max(.001, g * p[2]); _m.compose(_p.set(p[0], ctx.sol(p[0], p[1]) - .03, p[1]), _q.setFromAxisAngle(_y, i * 2.1), _s.set(e * (.75 + .25 * g), e, e * (.75 + .25 * g))); im.setMatrixAt(i, _m); }); im.instanceMatrix.needsUpdate = true;
          tut.scale.y = Math.max(.001, 1 - lisse(5.4, 6.2, t)); mottes.scale.y = 1 - .8 * lisse(4, 6, t); void k;
          // par deux on plante, puis on s'en va ; plus tard, d'autres passent à leur ombre
          for (let i = 0; i < 10; i++) { const p = ALLEE[i], s = i % 2 ? 1 : -1, t0 = TP(i), ar = lisse(t0 - .5, t0 - .1, t), pa = lisse(t0 + 1.1, t0 + 2.6, t), x = p[0] + .5 + (1 - ar) * 1.2 - pa * 1.4, z = p[1] - s * .1 + (pa > 0 ? -s * pa * .9 : 0); F.poser(i, x, z, pa > 0 && pa < 1 ? cap(-1, -s * .6) : PI, t * 7 + i, (ar > 0 && ar < 1) || (pa > 0 && pa < 1) ? 1 : 0, (1 - pa) * (.35 + .3 * Math.sin(t * 7 + i)), lisse(t0 - .7, t0 - .4, t) * (1 - lisse(3.2, 3.9, t))); }
          [[0, 0, 1], [.9, .3, .66], [2.6, -.2, 1], [3.1, .25, 1]].forEach((p, i) => { const x = -24.6 - (t - 7) * .8 + p[0], z = 28.2 + (x + 25.5) * .34 + p[1]; F.poser(10 + i, x, z, PI + .33, t * 6.5 + i, 1, 0, p[2] * lisse(6.3, 6.8, t)); }); F.fini(); },
        camera: k => vue(cam(k), ctx.sol, 1),
        lumiere(k) { // les quatre saisons passent, de la plantation au grand arbre
          const S = [[0, 0], [.26, 0], [.36, 1], [.46, 2], [.56, 3], [.67, 4], [.78, 5], [1, 5]], x = ctx.courbe(S.map(p => [p[0], p[1]]))(k), i = Math.floor(x), f = lisse(.15, .85, x - i), v = [0, 0, 0, 0]; v[i % 4] += 1 - f; v[(i + 1) % 4] += f; const h = v[3]; return { saison: v, teinte: [1 + .06 * v[2], 1, .96 + .1 * h], force: 1 - .15 * h }; } };
    }
  };
  // ---------- 6. Bourg : la veillée ----------
  L6.niveau6 = {
    duree: 12, milieu: 'mare', image: .8, entree: 1.6, sortie: 1.8,
    creer(ctx) {
      const A = atelier(ctx, { n: 6, masque: ['eglise', 'maisons', 'vannerie', 'pont'] }), n = MATS.length, MA = A.plan.maisons.map(m => [m[1], m[2], m[3], m[5]]).sort((a, b) => b[0] - a[0]), lu = ctx.lueurs(n + MA.length + 5), nb = 16, F = A.foule(nb), ch = ctx.chemin([[13, 27.3], [6, 27.4], [0, 27.3], [-6, 27.8], [-12, 27.9], [-17, 28.6], [-20, 29.4], [-23, 29.2], [-26, 28.4], [-30, 26.9], [-33.6, 25.5], [-34.9, 25.1]]), o = {}, bo = A.maille((L, q) => { L.fut(0, 0, 0, .05, .05, .02, q ? 6 : 4, K.noir, true); }); bo.visible = false; A.grp.add(lu); const front = ctx.courbe([[0, 17], [.08, 17], [.27, 0], [.48, -16], [.7, -36], [1, -36]]); // la lumière marche vers l'ouest A.scene(true);
      const cam = ctx.courbe([[0, [.9, 2.7, 33.6, -2.6, .9, 28.2]], [.22, [1.6, 4.6, 36.4, -2.6, .6, 28.2]], [.46, [-10.5, 6.6, 39.6, -14.5, .3, 28.6]], [.64, [-26, 5.8, 38, -27, .5, 27.4]], [.83, [-46.5, 4.8, 34.8, -24.5, 1.5, 27]], [1, [-49, 4.8, 33.4, -24, 1.6, 26.8]]]);
      return { objet: A.grp, liberer: A.fin,
        maj(t, k) {
          const X = front(k), fr = clamp((17 - X) / 53, 0, 1); A.uSc.set(1, X, 1.5, 0); MATS.forEach((p, i) => { const a = lisse(p[0] + 2, p[0] - 1, X) , v = 1 + .06 * Math.sin(t * 5 + i * 2); lu.poser(i, p[0] + .28, ctx.sol(p[0], p[1]) + 1.38, p[1], 1.5 * a * v, 1.5 * a, .72 * a, .2 * a); });
          MA.forEach((m, i) => { const a = lisse(m[0] + 2, m[0] - 1, X); lu.poser(n + i, m[0] + Math.sin(m[2]) * m[3] * .5, ctx.sol(m[0], m[1]) + .72, m[1] + Math.cos(m[2]) * m[3] * .5 + .1, 1.7 * a, .5 * a, .22 * a, .055 * a); });
          for (let i = 0; i < nb; i++) { const s = fr * ch.longueur * .985 - .6 - (i >> 1) * 1.2 - (i % 3) * .2; ch.a(Math.max(.3 + i * .12, s), o); const c = i % 2 ? .34 : -.34, x = o.x + o.tz * c, z = o.z - o.tx * c; F.poser(i, x, z, cap(o.tx, o.tz), t * 6.4 + i, fr < .99 && s > 0 ? 1 : 0, 0, (i === 5 || i === 10 ? .7 : 1) * lisse(-1.6, -.4, s)); if (i % 4 === 0) lu.poser(n + MA.length + (i >> 2), x + o.tx * .25, ctx.sol(x, z) + .52, z + o.tz * .25, .85 * lisse(-1.6, -.4, s), .95, .46, .13); } lu.poser(n + MA.length + 4, 0, 0, 0, 0, 0, 0, 0); F.fini(); },
        camera: k => vue(cam(k), (x, z) => Math.max(ctx.sol(x, z), G.EAU), 1.4),
        lumiere(k) { const s = lisse(0, .42, k), m = Math.sin(PI * s); return { ciel: { nuit: s * .9, bas: [.85, .36, .16], haut: [.12, .16, .34], voile: .55 * lisse(0, .25, k) * (1 - .72 * lisse(.4, .8, k)), halo: .5 }, teinte: [1 + .1 * s, 1 - .16 * m, 1 - .3 * m], ambiance: 1 + .25 * s }; } };
    }
  };
  G.niveaux = { objets, ALLEE, MATS, HAL, TABLE, HALLE, ETAPES };
})();
