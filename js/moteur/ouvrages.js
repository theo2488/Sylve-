// Sylve, moteur 3D : les ouvrages du foncier (js/data-ouvrages.js), autour du hameau et dans quelques milieux.
// Tout ce qui est bâti tient dans UN maillage, dans la matière du hameau (tuile, enduit, planches, neige, vitres de nuit, apparition « murs puis toits ») ;
// les mouvements calmes (roue, barques, cloche, foyer, roseaux) sont calculés dans le shader. Le sillage et l'ombre sous l'eau n'existent que le temps d'une sortie.
// Chaque ouvrage a UNE place, écrite ici : rien ne dépend de l'ordre des achats, et tests/ouvrages.js vérifie qu'aucune ne gêne une autre.
// Contrat : docs/moteur.md, « Les ouvrages ». Les niveaux du hameau (halle, alignement, mâts, étapes) sont dans niveaux.js, avec les mêmes pièces.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.hameau || !G.hameau.outils) return;
  const O = G.hameau.outils, { Chantier, PIERRE, PIERRE2, BOIS, BOIS2, CLAIR, VITRE, BATIR, DEFAIRE } = O, { C, mulC, mixC, clamp, lisse, lerp, RNG } = G.outils, PI = Math.PI, TAU = PI * 2;
  const MUR = 0, TOIT = 1, PETIT = 2, UNI = 0, TUILE = 1, CHAUME = 2, FENETRE = 3, PLANCHES = 4, ENDUIT = 5, LEGUME = 6, TOILE = 7, ROUE = 8, FLOT = 9, FEU = 10, NEF = 11, CLOCHE = 12, EAU = 14;
  const K = { enduit: C('#c6b698'), clair: C('#d2c5a8'), tuile: C('#704536'), tuile2: C('#663e33'), ardoise: C('#5f5d5a'), chaume: C('#7b6b4c'), gris: C('#8a8375'), noir: C('#2b2621'), neuf: C('#b58a56'), toile: C('#d6c6a4'), corde: C('#b79c6a'), bleu: C('#4f6f86'), rouge: C('#8f4433'), vert: C('#6b7f56'), ocre: C('#b8693a'), foin: C('#d6b45f'), roseau: C('#7d8a45'), osier: C('#b06a35'), feuille: C('#5d8a38'), sel: C('#efece4'), eau: C('#4c6a70'), terre: C('#6a5138'), fer: C('#5a5c5e'), fromage: C('#d9a94a') };

  // =====================================================================
  //  PLACES : [x, z, orientation de la façade, longueur, profondeur], en unités du monde. Le village est au sud du domaine (z > 22), la seconde rivière plus au sud.
  //  milieu : l'ouvrage est par nature dans un milieu du domaine ; il attend que ce milieu soit ouvert, et les plantes s'effacent dessous.
  //  exception : ce que son emprise touche exprès (eau, chemin, parcelle).
  // =====================================================================
  const PLACES = {
    rucher: { p: [3.75, 22.75, 0, 1.9, .7] }, graines: { p: [17.4, 23.55, 0, 2.4, 1.6] }, jardins: { p: [21.9, 22.95, 0, 4.2, 1.6] }, murets: { p: [29.3, 25.2, PI / 2, 5, .5] },
    forge: { p: [-21, 24.2, 0, 2.7, 2] }, scierie: { p: [-24.7, 24.1, 0, 3.9, 2] }, vivier: { p: [-28.4, 24, 0, 2.9, 2.2] }, fruitiere: { p: [-25.1, 32.5, .05, 2.7, 2] }, verger: { p: [-28.4, 32.9, 0, 3, 3.8] },
    filtre: { p: [-25, 35.1, 0, 3.1, 1.7] }, maisons: { p: [-10.3, 37, 0, 2.5, 1.7], suite: [[-21.6, 35.6, .08, 2.5, 1.75], [-21.9, 32.6, -.06, 2.4, 1.75]] }, eglise: { p: [-15, 36.3, 0, 5.2, 2.5] }, chaufferie: { p: [-10.4, 34.4, 0, 2.5, 1.8] },
    ecole: { p: [21.2, 29, 0, 4.3, 2.4] }, cooperative: { p: [20.6, 33, 0, 4.2, 2.6] }, remise: { p: [26.3, 27.7, 0, 4.1, 2.4] }, epicerie: { p: [16, 30.4, 0, 2.7, 2] }, halle: { p: [4.4, 35.2, 0, 7.4, 4.2] },
    gites: { p: [-15, 23, 0, .9, .7], suite: [[8.4, 22.8, 0, .9, .7]] },
    lavoir: { p: [-19.2, 37.35, .1, 2.4, 1.5], exception: 'eau' }, vannerie: { p: [-2, 38.8, 0, 3, 1.4], exception: 'eau' }, abreuvoir: { p: [14.2, 36.6, -.1, 2.7, 1.6], exception: 'eau' }, pont: { p: [9.2, 41.2, 0, 1.9, 7.6], exception: 'eau parcelle' },
    crapauduc: { p: [-32.3, 26.05, -.37, 1.9, 2], exception: 'chemin' }, observatoire: { p: [-31.7, 21.9, -PI / 2, 1.7, 1.7], exception: 'eau' }, ponton: { p: [-33.2, 17.6, 0, 6, 1.1], exception: 'eau' }, port: { p: [-39.6, 24.2, -.1, 9, 4.6], exception: 'eau' },
    saline: { p: [-38, 50.6, 0, 5, 3.6], exception: 'parcelle', lieux: { A5: [-38, 50.6, 0, 5, 3.6], B1: [-2, -25.6, 0, 5, 3.6] } },
    moulin: { p: [8.7, -11.6, 0, 3, 3.6], degage: [[1.4, 4.2, 6, 8]], milieu: 'ripisylve', exception: 'eau' }, passe: { p: [5.5, -10, .2, 3.2, 1.5], milieu: 'ripisylve', exception: 'eau' },
    platelage: { p: [-13.4, 7, .2, 7, 1.1], milieu: 'tourbiere' }, station: { p: [-9.6, 10.8, 0, 1.6, 1.2], milieu: 'tourbiere' }, refuge: { p: [23.7, -9.5, .25, 2.4, 1.8], milieu: 'montagne' }, chalet: { p: [21.6, -4.6, 0, 3.4, 2], degage: [[0, 2.6, 3.6, 3.6]], milieu: 'montagne' }
  };

  // =====================================================================
  //  PIÈCES communes. L : un Chantier ouvert par L.objet() ; repère de l'ouvrage : façade vers +z, y = 0 au sol.
  // =====================================================================
  const pose = (L, genre, mat, ancre, ordre) => { L.genre = genre; L.mat = mat || UNI; L.ancre = ancre || null; if (ordre != null) L.f.o = ordre; };
  // pièce droite entre deux points, section l x e
  function poutre(L, A, B, l, e, col) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], n = Math.hypot(d[0], d[1], d[2]) || 1, k = d.map(v => v / n), h = Math.abs(k[1]) > .95 ? [0, 0, 1] : [0, 1, 0];
    let u = [k[1] * h[2] - k[2] * h[1], k[2] * h[0] - k[0] * h[2], k[0] * h[1] - k[1] * h[0]]; const m = Math.hypot(u[0], u[1], u[2]); u = u.map(v => v / m); const w = [u[1] * k[2] - u[2] * k[1], u[2] * k[0] - u[0] * k[2], u[0] * k[1] - u[1] * k[0]];
    const p = (P, a, b) => [0, 1, 2].map(i => P[i] + u[i] * a * l / 2 + w[i] * b * e / 2), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const a = S[i], b = S[(i + 1) % 4]; L.face([p(A, b[0], b[1]), p(A, a[0], a[1]), p(B, a[0], a[1]), p(B, b[0], b[1])], col); }
  }
  const double = (L, P, col, uv) => { L.face(P, col, uv); L.face(P.slice().reverse(), col, uv && uv.slice().reverse()); };
  // panneau posé sur un mur : c 0 façade, 1 arrière, 2 pignon droit, 3 pignon gauche ; a, b : demi-longueur et demi-profondeur du mur
  function panneau(L, a, b, c, u, y, w, h, col, mat, av) {
    const q = [[u - w / 2, y - h / 2], [u + w / 2, y - h / 2], [u + w / 2, y + h / 2], [u - w / 2, y + h / 2]], k = b + av, l = a + av, m = L.mat; L.mat = mat;
    L.face(q.map(s => c === 0 ? [s[0], s[1], k] : c === 1 ? [-s[0], s[1], -k] : c === 2 ? [l, s[1], -s[0]] : [-l, s[1], s[0]]), col, mat === FENETRE ? [[0, 0], [1, 0], [1, 1], [0, 1]] : null); L.mat = m;
  }
  const fenetre = (L, B, c, u, y, w, h, volet) => { panneau(L, B.a, B.b, c, u, y, w + .1, h + .1, CLAIR, UNI, .012); panneau(L, B.a, B.b, c, u, y, w, h, VITRE, FENETRE, .022); if (volet) [-1, 1].forEach(s => panneau(L, B.a, B.b, c, u + s * (w * .75 + .06), y, w * .5, h + .06, volet, PLANCHES, .026)); };
  const porte = (L, B, c, u, w, h, col) => { panneau(L, B.a, B.b, c, u, h / 2, w + .12, h + .06, CLAIR, UNI, .012); panneau(L, B.a, B.b, c, u, h / 2 - .02, w, h - .04, col, PLANCHES, .022); };
  // deux pans de toit le long de x ; o : { a, b (demi-emprise du mur), h (égout), ht (montée), col, mat, d (débord), ep, leger }
  function toit(L, o) {
    const pe = o.ht / o.b, d = o.d == null ? .2 : o.d, e = o.e == null ? .17 : o.e, A = o.a + e, yb = o.h - d * pe, dz = o.b + d, ep = o.ep || .07, yf = o.h + o.ht, vv = Math.hypot(dz, yf - yb), x = o.x || 0, z = o.z || 0, som = mulC(o.col, .62), y0 = o.y || 0;
    [1, -1].forEach(s => { const P = (u, y, w) => [x + u * s, y0 + y, z + w * s];
      pose(L, TOIT, o.mat, [x, y0 + o.h + o.ht / 2, z]); L.face([P(-A, yb + ep, dz), P(A, yb + ep, dz), P(A, yf + ep, 0), P(-A, yf + ep, 0)], o.col, [[-A, 0], [A, 0], [A, vv], [-A, vv]]); L.mat = UNI;
      if (!o.leger || s > 0) L.face([P(A, yb, dz), P(-A, yb, dz), P(-A, yf, 0), P(A, yf, 0)], mulC(o.col, .4)); L.face([P(-A, yb, dz), P(A, yb, dz), P(A, yb + ep, dz), P(-A, yb + ep, dz)], som);
      L.face([P(A, yb, dz), P(A, yf, 0), P(A, yf + ep, 0), P(A, yb + ep, dz)], som); if (!o.leger || s < 0) L.face([P(-A, yf, 0), P(-A, yb, dz), P(-A, yb + ep, dz), P(-A, yf + ep, 0)], som); });
    L.boite(x, y0 + yf + ep, z, 2 * A, .09, .15, mulC(o.col, o.mat === CHAUME ? .82 : 1.12), 'b');
  }
  // un corps de bâtiment à deux pignons : socle, murs, toit. Rend { a, b, h, ht }
  function corps(L, o) {
    const a = o.l / 2, b = o.p / 2, h = o.h || 1.2, ht = b * (o.pente || .84), x = o.x || 0, z = o.z || 0, c = o.mur || K.enduit, bas = o.bas == null ? .4 : o.bas, mu = p => mulC(c, p[1] < .3 ? .82 : 1), q = L.f;
    const P = (u, y, w) => [x + u, y, z + w]; pose(L, MUR, o.mat == null ? ENDUIT : o.mat);
    L.face([P(-a, -bas, b), P(a, -bas, b), P(a, h, b), P(-a, h, b)], mu); L.face([P(a, -bas, -b), P(-a, -bas, -b), P(-a, h, -b), P(a, h, -b)], mu);
    L.face([P(a, -bas, b), P(a, -bas, -b), P(a, h, -b), P(a, h + ht, 0), P(a, h, b)], mu); L.face([P(-a, -bas, -b), P(-a, -bas, b), P(-a, h, b), P(-a, h + ht, 0), P(-a, h, -b)], mu); L.mat = UNI;
    if (o.socle !== 0) L.boite(x, ((o.socle || .22) - bas) / 2, z, o.l + .08, bas + (o.socle || .22), o.p + .08, PIERRE, o.leger ? 'hbr' : 'hb'); q.o = o.ordre || 0;
    toit(L, { a, b, h, ht, col: o.toit || K.tuile, mat: o.toitMat == null ? TUILE : o.toitMat, x, z, leger: o.leger, d: o.d, ep: o.ep }); pose(L, MUR); return { a, b, h, ht };
  }
  const cheminee = (L, x, y, z, h, l, leger) => { pose(L, TOIT, UNI, [x, y, z]); L.boite(x, y + h / 2, z, l || .3, h, l || .3, mulC(PIERRE, 1.12), 'b'); if (!leger) L.boite(x, y + h, z, (l || .3) + .07, .07, (l || .3) + .07, PIERRE2, 'b'); };
  // une nappe d'eau rectangulaire, dans un cadre de pierre ou de bois
  function bassin(L, x, z, l, p, y, h, col, leger) {
    pose(L, MUR); const e = .1; [[x, z + p / 2, l + e, e], [x, z - p / 2, l + e, e]].forEach(b => L.boite(b[0], y + h / 2 - .1, b[1], b[2], h + .2, b[3], col, 'b')); [[x - l / 2, z], [x + l / 2, z]].forEach(b => L.boite(b[0], y + h / 2 - .1, b[1], e, h + .2, p - e, col, leger ? 'bvr' : 'bvr'));
    L.mat = EAU; const yy = y + h * .72; L.face([[x - l / 2, yy, z + p / 2], [x + l / 2, yy, z + p / 2], [x + l / 2, yy, z - p / 2], [x - l / 2, yy, z - p / 2]], K.eau); L.mat = UNI;
  }
  // une touffe dressée (roseau, osier, linge) : deux lames croisées qui suivent le vent
  function touffe(L, x, y, z, w, h, col, tour, seule) { L.mat = TOILE; for (let i = 0; i < (seule ? 1 : 2); i++) { const t = tour + i * PI / 2, c = Math.cos(t) * w / 2, s = Math.sin(t) * w / 2; double(L, [[x - c * .6, y, z - s * .6], [x + c * .6, y, z + s * .6], [x + c, y + h, z + s], [x - c, y + h, z - s]], p => mulC(col, p[1] < y + .05 ? .6 : 1.1), [[x, 0], [x + .4, 0], [x + .4, 1.2], [x, 1.2]]); } L.mat = UNI; }
  const tonneau = (L, x, y, z, r, h, n, col) => { L.fut(x, y, z, r * .82, r, h / 2, n, col); L.fut(x, y + h / 2, z, r, r * .82, h / 2, n, col, true); };
  const botte = (L, x, y, z, s, col) => L.boite(x, y + s / 2, z, s * 1.5, s, s, col, 'b');
  // coque à fond plat, avant vers +x, flottaison à y = 0
  function coque(L, lo, la, ha, tonture, n, dehors, liston, dedans, carre) {
    const S = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = la / 2 * Math.max(.02, carre && t < 0 ? 1 - .35 * t * t : Math.pow(1 - Math.pow(Math.abs(t), 2.3), .8)), y = ha + tonture * t * t * (t > 0 ? 1.15 : .8); S.push({ x: t * lo / 2, w, f: w * .72, y, b: -.16 + .3 * Math.pow(Math.abs(t), 4) }); }
    for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1]; [1, -1].forEach(s => { const F = (P, c) => L.face(s > 0 ? P : P.slice().reverse(), c), ya = lerp(a.b, a.y, .74), yb = lerp(b.b, b.y, .74), wa = lerp(a.f, a.w, .74), wb = lerp(b.f, b.w, .74);
      F([[a.x, a.b, s * a.f], [b.x, b.b, s * b.f], [b.x, yb, s * wb], [a.x, ya, s * wa]], dehors); F([[a.x, ya, s * wa], [b.x, yb, s * wb], [b.x, b.y, s * b.w], [a.x, a.y, s * a.w]], liston); F([[b.x, .04, s * b.f * .86], [a.x, .04, s * a.f * .86], [a.x, a.y, s * a.w * .95], [b.x, b.y, s * b.w * .95]], dedans); });
      L.face([[a.x, .04, a.f * .86], [b.x, .04, b.f * .86], [b.x, .04, -b.f * .86], [a.x, .04, -a.f * .86]], mulC(dedans, .8)); }
    if (carre) { const a = S[0]; L.face([[a.x, a.b, -a.f], [a.x, a.b, a.f], [a.x, a.y, a.w], [a.x, a.y, -a.w]], liston); }
  }
  function voile(L, A, B, Cc, Dd, creux, col, nu, nv, tourne) { const p = (u, v) => { const q = [0, 1, 2].map(k => lerp(lerp(A[k], B[k], u), lerp(Dd[k], Cc[k], u), v)); q[2] += creux * Math.sin(PI * u) * Math.sin(PI * Math.min(1, v * .9 + .1)); return tourne ? [q[2] + tourne, q[1], -q[0]] : q; }; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) double(L, [p(i / nu, j / nv), p((i + 1) / nu, j / nv), p((i + 1) / nu, (j + 1) / nv), p(i / nu, (j + 1) / nv)], mulC(col, i % 2 ? .95 : 1.04)); }
  // nacelle : barque à deux pointes, voile en triangle ; gabare : bateau de charge, voile carrée ; barque : à rames
  const FLOTTE = {
    nacelle(L, q, voileOn) { coque(L, 3.5, 1.15, .32, .26, q ? 8 : 4, C('#35586a'), C('#e2d6b8'), C('#a98a5c')); L.boite(.3, .28, 0, .2, .05, .92, K.neuf, 'gd'); L.fut(.35, 0, 0, .055, .035, 2.35, q ? 5 : 3, BOIS); const a = [1.75, .75, .04], b = [-1.05, 3.15, .04]; poutre(L, a, b, .06, .06, BOIS2); if (voileOn) voile(L, a, [-1.45, .75, .22], [-1.2, 1.2, .16], b, .34, K.toile, q ? 4 : 2, q ? 3 : 2); else poutre(L, [1.6, .74, .1], [-1, 3, .1], .13, .12, K.toile); },
    gabare(L, q, voileOn) { coque(L, 6, 1.75, .42, .42, q ? 9 : 5, C('#4b3a2b'), C('#7c5f3f'), C('#8f7048'), true); L.fut(.5, 0, 0, .09, .055, 3.7, q ? 6 : 4, BOIS); L.boite(.58, 3.35, 0, .08, .08, 2.5, BOIS2); if (voileOn) voile(L, [-1.2, .95, 0], [1.2, .95, 0], [1.2, 3.3, 0], [-1.2, 3.3, 0], .5, C('#c08a52'), q ? 4 : 2, q ? 3 : 2, .66); else L.boite(.62, 3.2, 0, .2, .22, 2.3, C('#c08a52'));
      (q ? [[-.7, .35], [-.7, -.35], [-1.25, 0]] : [[-.9, 0]]).forEach(p => tonneau(L, p[0], .05, p[1], .21, .5, q ? 7 : 5, BOIS)); L.boite(1.5, .2, 0, 1.3, .3, .7, K.neuf, 'b'); poutre(L, [-2.7, .7, .1], [-4, -.2, .1], .07, .07, BOIS2); },
    barque(L, q) { coque(L, 2.7, 1, .27, .16, q ? 6 : 4, C('#7a4634'), C('#d8c79f'), C('#9b7c50'), true); L.boite(-.2, .24, 0, .2, .05, .82, K.neuf, 'gd'); if (q) [-1, 1].forEach(s => poutre(L, [-.9, .3, s * .22], [.9, .34, s * .34], .04, .04, K.neuf)); }
  };
  const flotte = (L, ancre, f) => { const n = L.X.length, y = L.f.y; L.f.y = G.EAU; pose(L, PETIT, UNI, [0, 0, 0]); f(); for (let i = n + 2; i < L.X.length; i += 4) L.X[i] = ancre; L.f.y = y; }; // toutes les pièces d'un bateau suivent le même mouvement
  // un bateau à quai : repère posé sur l'eau, au point (x, z) de l'ouvrage, cap relatif
  function amarre(L, genre, x, z, cap, q) { const f = L.f, g = { niv: f.niv, x: f.x + x * f.c + z * f.s, z: f.z - x * f.s + z * f.c, y: G.EAU, c: Math.cos(Math.atan2(f.s, f.c) + cap), s: Math.sin(Math.atan2(f.s, f.c) + cap), o: .85, g: (Math.abs(x * 3.7 + z) * .37) % 1 }; L.f = g; flotte(L, FLOT, () => FLOTTE[genre](L, q, false)); L.f = f; }
  // un ponton de planches de x0 à x1, large de l
  function planches(L, x0, x1, l, y, q, pas) {
    const n = Math.max(2, Math.round(Math.abs(x1 - x0) / (q ? pas || .5 : 2.4))), e = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * e, j = (i * 7 % 5) / 5; pose(L, PETIT, UNI, [x, y, 0], i / n * .8); L.boite(x, y, (j - .5) * .05, Math.abs(e) * (q ? .9 : 1), .07, l, mulC(K.gris, .86 + .28 * j), q ? 'b' : 'brg'); }
    pose(L, MUR, UNI, null, 0); const m = Math.max(2, Math.round(Math.abs(x1 - x0) / 2.4)); for (let i = 0; i <= m; i++) { const x = lerp(x0, x1, i / m) * .985; (q ? [-1, 1] : [1]).forEach(s => L.fut(x, y - 2.4, s * (l / 2 - .02), .09, .08, 2.4 + (i > 0 ? .28 : 0), q ? 5 : 3, BOIS2, q > 0)); }
  }

  // =====================================================================
  //  LES OUVRAGES : une silhouette sobre et un trait reconnaissable chacun. q : 0 = qualité basse ; e : { rang (exemplaire), sol(x, z) dans le repère de l'ouvrage }
  // =====================================================================
  const FAIRE = {
    rucher(L, q) { ['#c9a24a', '#7f9aa0', '#b5653f'].forEach((c, i) => { const x = (i - 1) * .64, k = C(c); pose(L, PETIT, PLANCHES, [x, 0, 0], i * .3); L.boite(x, .37, 0, .42, .44, .4, k, 'b'); L.mat = UNI; if (q) L.boite(x, .1, 0, .34, .14, .3, BOIS2, 'hb'); L.boite(x, .62, 0, .5, .07, .48, K.clair, 'b'); L.face([[x - .12, .2, .206], [x + .12, .2, .206], [x + .12, .26, .206], [x - .12, .26, .206]], K.noir); }); },
    graines(L, q) { const B = corps(L, { l: 2, p: 1.3, h: 1.05, mat: PLANCHES, mur: C('#8f8064'), toit: K.tuile2, leger: !q }); porte(L, B, 0, -.5, .44, .84, K.vert); fenetre(L, B, 0, .35, .62, .34, .34); fenetre(L, B, 2, 0, .6, .3, .34);
      pose(L, TOIT, PLANCHES, [0, 1, .8]); double(L, [[-1.1, .82, 1.32], [1.1, .82, 1.32], [1.1, 1.06, .66], [-1.1, 1.06, .66]], BOIS); pose(L, PETIT); [-1, 1].forEach(s => L.boite(s * 1.02, .4, 1.25, .06, .84, .06, BOIS2, 'hb'));
      ['#e6dcc2', '#cbb98a', '#e6dcc2', '#b9c08f', '#e6dcc2'].slice(0, q ? 5 : 3).forEach((c, i) => { const x = -.75 + i * (q ? .36 : .7); L.mat = TOILE; double(L, [[x - .1, .52, 1.24], [x + .1, .52, 1.24], [x + .07, .78, 1.24], [x - .07, .78, 1.24]], C(c), [[i, 1], [i + .3, 1], [i + .3, 0], [i, 0]]); }); L.mat = UNI; },
    abreuvoir(L, q) { bassin(L, -.3, -.1, 1.3, .5, 0, .42, PIERRE, !q); pose(L, PETIT); for (let i = 0; i < 4; i++) L.boite(-1.3 + i * .87, .3, .72, .07, .7, .07, BOIS, 'b'); [.25, .52].forEach(y => L.boite(0, y, .72, 2.65, .05, .04, CLAIR, 'gdb'));
      vache(L, 1, -.15, 2.9, C('#8a5a3c'), q); if (q) vache(L, -.4, -.72, 1.5, C('#cfc3ad'), q); },
    fruitiere(L, q) { const B = corps(L, { l: 2.6, p: 1.8, h: 1.3, mur: K.clair, toit: K.tuile, leger: !q }); porte(L, B, 0, -.88, .46, .92, K.bleu); panneau(L, B.a, B.b, 0, .32, .68, 1.34, .74, CLAIR, UNI, .012); panneau(L, B.a, B.b, 0, .32, .68, 1.24, .64, VITRE, FENETRE, .02); fenetre(L, B, 2, 0, .75, .36, .4);
      pose(L, PETIT); [-.08, .32, .72].forEach((x, i) => { [.52, .8].slice(0, q ? 2 : 1).forEach(y => { const n = q ? 8 : 5, P = []; for (let k = 0; k < n; k++) P.push([x + Math.cos(k / n * TAU) * .13, y + (q ? 0 : .12) + Math.sin(k / n * TAU) * .13, B.b + .035]); L.face(P, mulC(K.fromage, .9 + i * .08)); }); }); // les meules derrière la vitre
      [[1.12, 1.1], [.86, 1.16], [1.02, 1.36]].slice(0, q ? 3 : 2).forEach(p => { L.fut(p[0], 0, p[1], .11, .11, .26, q ? 6 : 4, K.fer); L.fut(p[0], .26, p[1], .11, .05, .1, q ? 6 : 4, mulC(K.fer, 1.2), true); }); cheminee(L, -.8, B.h + B.ht * .8, 0, .7, .3, !q); },
    vivier(L, q) { bassin(L, 0, -.05, 2.6, 1.7, 0, .24, PIERRE, !q); pose(L, PETIT, PLANCHES); L.boite(1.05, .45, .82, .5, .9, .08, BOIS, 'b'); L.mat = UNI; [-.27, .27].forEach(s => L.boite(1.05 + s, .55, .82, .07, 1.2, .1, BOIS2, 'b')); L.boite(1.05, 1.15, .82, .68, .08, .1, BOIS2, 'b'); // la vanne
      [-1.15, -.35].forEach(x => L.boite(x, .5, -.98, .06, 1.2, .06, BOIS, 'b')); L.mat = TOILE; double(L, [[-1.13, .45, -.97], [-.37, .45, -.97], [-.37, 1.04, -.97], [-1.13, 1.04, -.97]], K.corde, [[0, .7], [1, .7], [1, 0], [0, 0]]); L.mat = UNI; if (q) [[-1, .6], [-.6, .75], [.2, -.7]].forEach((p, i) => touffe(L, p[0], .1, p[1], .3, .55, K.roseau, i)); },
    crapauduc(L, q) { const e = 1; pose(L, MUR); [1, -1].forEach(s => { L.boite(0, .1, s * e * .92, 1.9, .34, .08, mulC(PIERRE, 1.05), 'b'); L.boite(0, .14, s * e * .86, .46, .34, .2, PIERRE2, 'b'); const F = [[-.14, 0, s * (e * .97)], [.14, 0, s * (e * .97)], [.14, .2, s * (e * .97)], [-.14, .2, s * (e * .97)]]; L.face(s > 0 ? F : F.slice().reverse(), K.noir); });
      pose(L, PETIT); if (q) [[-.6, .7], [-.35, .68], [.7, -.72]].forEach(p => { L.fut(p[0], 0, p[1], .07, .03, .07, 5, C('#6c5a3c'), true); }); L.boite(.86, .3, 1.02, .05, .7, .05, BOIS, 'b'); L.boite(.86, .62, 1.05, .3, .24, .03, K.clair); },
    murets(L, q, e) { const r = RNG(5), n = q ? 9 : 4; let x = -2.5; for (let i = 0; i < n; i++) { const w = 5 / n; if (Math.abs(x + w / 2 - .6) < .32) { x += w; continue; } const y = e.sol(x + w / 2, 0), h = .5 + r() * .14; pose(L, MUR, UNI, null, i / n); L.boite(x + w / 2, y + h / 2 - .15, (r() - .5) * .05, w + .01, h + .3, .36, mulC(PIERRE, .84 + r() * .3), 'b'); L.boite(x + w / 2, y + h + .03, 0, w * .96, .08, .44, mulC(PIERRE2, .95 + r() * .3), 'b'); x += w; }
      if (q) { pose(L, PETIT); const y = e.sol(-1.3, 0) + .66; L.boite(-1.3, y, .02, .17, .03, .035, K.vert, 'b'); L.boite(-1.44, y, .03, .16, .015, .015, K.vert, 'b'); } }, // un lézard au soleil
    verger(L, q) { pose(L, PETIT, UNI, null, .5); L.boite(.55, .12, .9, .95, .24, .75, BOIS2, 'b'); L.fut(.55, .24, .9, .29, .29, .4, q ? 8 : 5, K.neuf, true); [-.4, .4].forEach(s => L.boite(.55 + s, .75, .9, .09, 1.1, .1, BOIS, 'b')); L.boite(.55, 1.3, .9, 1.02, .14, .14, BOIS, 'b'); L.fut(.55, .64, .9, .05, .05, .84, q ? 5 : 3, K.fer); poutre(L, [.2, 1.5, .9], [.9, 1.5, .9], .05, .05, BOIS2);
      (q ? [[-.5, 1.2], [-.95, 1], [-.75, 1.45]] : [[-.7, 1.2]]).forEach(p => { L.boite(p[0], .12, p[1], .36, .24, .28, K.neuf, 'b'); L.mat = LEGUME; L.boite(p[0], .26, p[1], .3, .08, .22, C('#a83f2c'), 'b'); L.mat = UNI; }); },
    chaufferie(L, q) { const B = corps(L, { l: 1.7, p: 1.5, h: 1.15, mat: PLANCHES, mur: C('#7f7059'), toit: K.ardoise, toitMat: UNI, leger: !q, x: .3 }); pose(L, TOIT, UNI, [.75, 1.6, -.2]); L.fut(.75, B.h, -.2, .13, .1, 1.75, q ? 8 : 5, K.fer, true); panneau(L, .3 + B.a, B.b, 0, .3, .5, .8, .92, mulC(BOIS2, .8), PLANCHES, .015);
      pose(L, PETIT, CHAUME, [-.95, 0, .2]); L.fut(-.92, -.05, .1, .52, .06, .62, q ? 8 : 5, C('#a98452'), true); pose(L, PETIT); L.boite(-.85, .42, .78, .8, .3, .5, K.rouge, 'b'); if (q) [-1, 1].forEach(s => roue(L, -.85, .2, .78 + s * .3, .2, 6)); else L.boite(-.85, .14, .78, .4, .28, .54, K.noir, 'hb'); },
    scierie(L, q) { pose(L, MUR); [-1.05, 1.25].forEach(x => [-.75, .75].forEach(z => L.boite(x, .7, z, .13, 1.6, .13, BOIS, 'hb'))); toit(L, { a: 1.25, b: .85, h: 1.42, ht: .6, x: .1, col: K.tuile2, mat: TUILE, leger: !q, d: .2 });
      pose(L, PETIT); L.boite(.1, .42, 0, 2.1, .1, .34, BOIS2, 'b'); [-.7, .9].forEach(x => L.boite(x, .18, 0, .1, .4, .3, BOIS2, 'hb')); grume(L, -.35, .6, 0, 1.5, .14, q); // la grume sur le banc
      pose(L, PETIT, ROUE, [.62, .55, .02]); L.f.g = 0; disque(L, .62, .55, .02, .36, q ? 10 : 6, C('#b9bdbf')); L.f.g = .4; pose(L, PETIT);
      for (let i = 0; i < (q ? 4 : 2); i++) L.boite(-1.65, .1 + i * (q ? .13 : .25), .25 + (i % 2) * .05, .44, q ? .1 : .22, 1.4, mulC(K.neuf, .92 + (i % 2) * .16), 'b'); [[1.72, .11, .5], [1.72, .11, .2], [1.72, .33, .35]].forEach(p => L.boite(p[0], p[1], p[2] - .5, .22, .2, 1.2, mulC(BOIS2, 1.1), 'b')); },
    gites(L, q, e) { const h = 2.3; pose(L, PETIT); L.boite(0, h / 2, 0, .1, h, .1, BOIS2, 'b'); L.boite(0, h + .22, 0, .46, .52, .4, C('#a3835a'), 'b'); pose(L, TOIT, UNI, [0, h + .5, 0]); [1, -1].forEach(s => double(L, [[-.3 * s, h + .44, .3 * s], [.3 * s, h + .44, .3 * s], [.3 * s, h + .74, 0], [-.3 * s, h + .74, 0]], K.tuile2)); pose(L, PETIT); L.face([[-.08, h + .2, .205], [.08, h + .2, .205], [.08, h + .36, .205], [-.08, h + .36, .205]], K.noir);
      if (q) { L.boite(0, 1.3, .1, .22, .34, .1, K.gris); if (e.rang) L.boite(.32, .22, 0, .4, .44, .4, BOIS, 'b'); } },
    moulin(L, q, e) { // la roue est au sud, vers la rivière : elle se voit de la vue d'ensemble
      const B = corps(L, { l: 2.5, p: 1.9, h: 1.75, z: -.75, mur: K.enduit, toit: K.tuile, bas: 1.3, socle: .4, leger: !q }), b = -.75 + B.b; const D = { a: B.a, b }; porte(L, { a: B.a, b }, 0, -.7, .5, 1.1, K.rouge); if (q) fenetre(L, D, 0, -.7, 1.5, .3, .28); fenetre(L, D, 0, .55, 1.42, .34, .36); fenetre(L, { a: B.a, b: 0 }, 2, .75, 1, .34, .4); cheminee(L, -.75, B.h + B.ht * .8, -.75, .65, .3, !q);
      const y = e.sol(.55, 1.55), cy = Math.max(.35, y + 1.0), R = 1.12; pose(L, MUR); L.boite(1.5, (cy + y) / 2 - .4, .85, .3, cy - y + 1, 1.3, PIERRE, 'b'); L.boite(.55, cy + R + .06, -.35 + .85, .5, .07, 1.5, BOIS, ''); L.boite(.55, (cy + R) / 2 - .1, .36, .12, cy + R + .2, .12, BOIS2, 'b'); // pile et coursier
      const n = q ? 10 : 6, z = .85, P = (t, r, w) => [.55 + Math.cos(t) * r, cy + Math.sin(t) * r, z + w]; pose(L, PETIT, ROUE, [.55, cy, z], .6); L.f.g = 0;
      for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 1) / n * TAU; [.26, -.26].forEach(w => { const F = [P(t, R * .8, w), P(t, R, w), P(u, R, w), P(u, R * .8, w)]; w > 0 ? double(L, F, BOIS) : q && double(L, F, BOIS); }); double(L, [P(t, R * .72, .26), P(t, R * 1.08, .26), P(t, R * 1.08, -.26), P(t, R * .72, -.26)], CLAIR); if (i % (q ? 2 : 3) === 0) { const c = Math.cos(t + PI / 2) * .05, s = Math.sin(t + PI / 2) * .05; L.face([[.55 - c, cy - s, z + .27], [P(t, R * .82, .27)[0] - c, P(t, R * .82, 0)[1] - s, z + .27], [P(t, R * .82, .27)[0] + c, P(t, R * .82, 0)[1] + s, z + .27], [.55 + c, cy + s, z + .27]], BOIS2); } }
      L.mat = UNI; L.f.g = .4; poutre(L, [.55, cy, .1], [.55, cy, 1.25], .14, .14, BOIS2); },
    passe(L, q, e) { for (let i = 0; i < 4; i++) { const x = -1.2 + i * .8, y = Math.max(e.sol(x, 0), G.EAU - L.f.y) - .05 + i * .06; pose(L, MUR, UNI, null, i * .2); bassin(L, x, 0, .76, 1.1, y, .4, mulC(PIERRE, .95 + .06 * (i % 2)), !q); L.f.o = 0; } },
    pont(L, q, e) { // une arche de pierre dans le sens de z ; chaque bout se pose sur sa rive, l'une peut être plus haute que l'autre
      const n = q ? 10 : 6, l = 3.8, w = .82, y0 = e.sol(0, -l), y1 = e.sol(0, l), yb = (y0 + y1) / 2, haut = z => y0 + (y1 - y0) * (z / l + 1) / 2 + .06 + .62 * (1 - (z / l) * (z / l)), arc = z => { const k = 1 - Math.pow(z / 2.05, 2); return k > 0 ? Math.min(y0, y1) - 1.1 + 1.45 * Math.sqrt(k) : -9; };
      pose(L, MUR); for (let i = 0; i < n; i++) { const a = -l + 2 * l * i / n, b = a + 2 * l / n, ya = haut(a), yz = haut(b), f = z => Math.max(arc(z), Math.min(e.sol(0, z), yb) - .9);
        L.face([[-w, ya, a], [-w, yz, b], [w, yz, b], [w, ya, a]], C('#8f8468')); [1, -1].forEach(s => { const F = [[s * w, f(b), b], [s * w, f(a), a], [s * w, ya + .3, a], [s * w, yz + .3, b]]; L.face(s > 0 ? F : F.slice().reverse(), p => mulC(PIERRE, p[1] > yb ? 1 : .85)); const I = [[s * (w - .13), ya, a], [s * (w - .13), yz, b], [s * (w - .13), yz + .3, b], [s * (w - .13), ya + .3, a]]; L.face(s > 0 ? I : I.slice().reverse(), mulC(PIERRE, .8)); const H = [[s * (w - .13), ya + .3, a], [s * (w - .13), yz + .3, b], [s * w, yz + .3, b], [s * w, ya + .3, a]]; L.face(s > 0 ? H : H.slice().reverse(), mulC(PIERRE, 1.15)); });
        if (arc((a + b) / 2) > -8) L.face([[-w, f(b), b], [-w, f(a), a], [w, f(a), a], [w, f(b), b]], mulC(PIERRE2, .6)); } },
    vannerie(L, q) { pose(L, MUR); [[-1.35, .45], [-.25, .45], [-1.35, -.5], [-.25, -.5]].forEach(p => L.boite(p[0], .5, p[1], .09, 1.2, .09, BOIS, 'hb')); toit(L, { a: .6, b: .52, h: 1.02, ht: .5, x: -.8, col: K.chaume, mat: CHAUME, ep: .12, leger: !q, d: .16, e: .14 }); pose(L, PETIT); L.fut(-.95, 0, .1, .13, .22, .3, q ? 7 : 5, K.neuf); L.fut(-.6, 0, .28, .1, .17, .24, q ? 7 : 5, K.ocre); L.boite(-.75, .32, -.25, .7, .2, .24, K.osier, 'b');
      for (let i = 0; i < (q ? 20 : 8); i++) touffe(L, .05 + (i % (q ? 5 : 4)) * (q ? .27 : .36) + (i * .37 % 1) * .1, -.05, -.5 + Math.floor(i / (q ? 5 : 4)) * (q ? .3 : .5), q ? .09 : .16, .95 + (i * .61 % 1) * .45, [K.osier, C('#8f7a3a'), C('#a1813c')][i % 3], i * .8, true); },
    lavoir(L, q) { bassin(L, 0, .1, 1.9, .8, 0, .3, PIERRE, !q); pose(L, MUR); [-1.02, 1.02].forEach(x => [-.55, .62].forEach(z => L.boite(x, .55, z, .11, 1.3, .11, BOIS, 'hb'))); toit(L, { a: 1.02, b: .62, h: 1.18, ht: .5, z: .04, col: K.tuile, mat: TUILE, leger: !q, d: .16 }); pose(L, MUR, UNI); L.boite(0, .45, -.62, 2.1, 1.1, .12, PIERRE, 'b'); pose(L, PETIT, UNI); double(L, [[-.5, .3, .56], [.0, .3, .56], [.0, .42, .74], [-.5, .42, .74]], mulC(PIERRE, 1.2)); if (q) { L.boite(.55, .39, .55, .3, .12, .22, C('#e9e2d0'), 'b'); L.boite(.9, .15, .86, .3, .3, .24, K.neuf, 'b'); } },
    platelage(L, q, e) { const n = q ? 14 : 6, lo = 7, y = x => Math.max(e.sol(x, 0), G.EAU - L.f.y) + .26; for (let i = 0; i < n; i++) { const w = lo / n, x = -lo / 2 + (i + .5) * w, z = .28 * Math.sin(x * .8), h = y(x); pose(L, PETIT, UNI, [x, h, z], i / n * .7); L.boite(x, h, z, w * (q ? .9 : 1.02), .06, .78, mulC(K.gris, .88 + (i * 3 % 4) * .08), q ? 'b' : 'brg'); if (i % (q ? 3 : 2) === 0) { L.boite(x, h - .3, z + .34, .07, .7 + (q ? .75 : 0), .07, BOIS2, 'hb'); if (q) L.boite(x, h - .3, z - .34, .07, .56, .07, BOIS2, 'hb'); } } if (q) { pose(L, PETIT, UNI, null, .8); let av = null; for (let i = 0; i < n; i += 3) { const x = -lo / 2 + (i + .5) * lo / n, p = [x, y(x) + .4, .28 * Math.sin(x * .8) + .34]; if (av) poutre(L, av, p, .05, .04, CLAIR); av = p; } } },
    station(L, q) { pose(L, PETIT); L.boite(-.3, .8, 0, .07, 1.7, .07, K.fer, 'b'); L.boite(-.3, .62, .12, .34, .42, .2, C('#dfe3e0')); L.face([[-.62, 1.36, .22], [.02, 1.36, .22], [.02, 1.68, -.12], [-.62, 1.68, -.12]], C('#24364a')); if (q) L.face([[.02, 1.35, .22], [-.62, 1.35, .22], [-.62, 1.67, -.12], [.02, 1.67, -.12]], K.gris); [[.35, .25], [.65, -.1], [.45, -.45]].slice(0, q ? 3 : 2).forEach(p => { L.fut(p[0], -.1, p[1], .06, .06, .72, q ? 6 : 4, C('#e8e6dc')); L.fut(p[0], .62, p[1], .075, .075, .07, q ? 6 : 4, C('#b5533a'), true); }); },
    ponton(L, q) { planches(L, 3, -3, .95, G.EAU - L.f.y + .42, q, .5); amarre(L, 'barque', -1.6, 1.2, .12, q); },
    port(L, q, e) {
      const y = G.EAU - L.f.y + .46; planches(L, 4.4, -3.6, 1.25, y, q, .46); pose(L, PETIT, UNI, null, .8); const m = q ? 6 : 2; for (let i = 0; i < m; i++) L.boite(-4.1, y + .005, -1.9 + (i + .5) * 3.8 / m, 1.15, .07, 3.8 / m * (q ? .9 : 1), mulC(K.gris, .88 + .12 * (i % 3)), 'b'); pose(L, MUR, UNI, null, 0); [[-4.6, -1.85], [-4.6, 1.85], [-3.6, -1.85], [-3.6, 1.85]].forEach((p, i) => L.fut(p[0], y - 3, p[1], .12, .1, 3.3 + (i % 2) * .15, q ? 6 : 4, BOIS2, q > 0));
      // la cabane, sur la rive : planches grises, porte bleue
      { const f = L.f, cx = 4.4, cz = 2.3, wx = f.x + cx * f.c + cz * f.s, wz = f.z - cx * f.s + cz * f.c; L.objet(f.niv, wx, wz, -.12, .1, .8); L.f.y = Math.max(L.f.y, G.EAU + .22); const B = corps(L, { l: 2.1, p: 1.5, h: 1.15, pente: .95, mat: PLANCHES, mur: mulC(K.gris, .92), toit: K.tuile, bas: .9, leger: !q }); porte(L, B, 0, -.45, .52, .92, K.bleu); fenetre(L, B, 0, .52, .68, .36, .36, q ? K.bleu : null); fenetre(L, B, 3, 0, .68, .32, .34); pose(L, PETIT); if (q) { tonneau(L, 1.3, -.1, .75, .2, .46, 7, BOIS); L.boite(1.35, .12, .2, .4, .4, .4, K.neuf, 'b'); } L.f = f; }
      pose(L, MUR, UNI, null, .4); L.boite(-4.1, y + 1, -1.5, .13, 2, .13, BOIS2, 'b'); poutre(L, [-4.1, y + 1.9, -1.5], [-4.1, y + 2.1, -2.9], .1, .1, BOIS2); if (q) { poutre(L, [-4.1, y + 1.2, -1.5], [-4.1, y + 1.98, -2.2], .07, .07, BOIS2); poutre(L, [-4.1, y + 2.08, -2.8], [-4.1, y + 1.2, -2.8], .025, .025, K.corde); } // la potence
      pose(L, PETIT, UNI, null, .8); (q ? [[-3.9, 1.4], [-4.3, 1.1], [-3.9, .9]] : [[-4, 1.2]]).forEach(p => tonneau(L, p[0], y + .04, p[1], .2, .46, q ? 7 : 5, BOIS));
      amarre(L, 'nacelle', -.6, 1.5, PI + .05, q); if (q) amarre(L, 'barque', 1.6, -1.3, .1, q); },
    saline(L, q, e) { const T0 = [['#8fa3a0', '#a9b3a8'], ['#b4a79c', '#c2b3a6'], ['#9fb0ad', '#c7bcae']]; pose(L, MUR); const nx = 3, nz = 2, w = 4.6 / nx, d = 3 / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -2.3 + (i + .5) * w, z = -1.35 + (j + .5) * d; pose(L, MUR, UNI, null, (i + j) * .15); L.face([[x - w / 2 + .1, .06, z + d / 2 - .1], [x + w / 2 - .1, .06, z + d / 2 - .1], [x + w / 2 - .1, .06, z - d / 2 + .1], [x - w / 2 + .1, .06, z - d / 2 + .1]], C(T0[i][j])); pose(L, PETIT, UNI, [x, .05, z], .7); if ((i + j) % 2 || q) L.fut(x + w * .2, .05, z + d * .15, .2, .015, .26, q ? 7 : 5, K.sel); }
      pose(L, MUR); for (let i = 0; i <= nx; i++) L.boite(-2.3 + i * w, .02, .15, .16, .22, 3.05, mulC(K.terre, 1.25), 'b'); for (let j = 0; j <= nz; j++) L.boite(0, .02, -1.35 + j * d, 4.75, .22, .16, mulC(K.terre, 1.25), 'b'); pose(L, PETIT); L.fut(2.05, 0, -1.5, .5, .02, .62, q ? 9 : 6, K.sel); L.boite(-1.9, .4, -1.62, .7, .8, .4, mulC(K.gris, .9), 'b'); double(L, [[-2.35, .72, -1.35], [-1.45, .72, -1.35], [-1.45, 1.02, -1.9], [-2.35, 1.02, -1.9]], K.tuile2); },
    observatoire(L, q) { const y = Math.max(0, G.EAU - L.f.y) + .75; pose(L, MUR); [-.6, .6].forEach(x => [-.55, .55].forEach(z => L.boite(x, y / 2 - .4, z, .1, y + .8, .1, BOIS2, 'hb'))); L.mat = PLANCHES; L.boite(0, y + .6, 0, 1.4, 1.2, 1.3, C('#8c7a5c'), 'h'); L.mat = UNI; [0, 2, 3].forEach(c => panneau(L, .7, .65, c, 0, y + .72, 1, .2, K.noir, UNI, .012)); panneau(L, .7, .65, 0, 0, y + .92, 1.06, .06, CLAIR, UNI, .1);
      pose(L, TOIT, CHAUME, [0, y + 1.3, 0]); double(L, [[-.9, y + 1.14, .9], [.9, y + 1.14, .9], [.9, y + 1.46, -.85], [-.9, y + 1.46, -.85]], K.chaume); pose(L, PETIT); poutre(L, [0, y, -.6], [0, y - .85, -1.5], .5, .06, CLAIR); if (q) [[-.8, .5], [.95, .2], [.9, -.6]].forEach((p, i) => touffe(L, p[0], y - .9, p[1], .4, 1, K.roseau, i)); },
    refuge(L, q) { const B = corps(L, { l: 2.1, p: 1.5, h: 1.15, pente: 1.1, mur: mulC(PIERRE, 1.02), mat: UNI, toit: K.ardoise, toitMat: UNI, bas: 2.4, socle: .16, leger: !q }); porte(L, B, 0, -.5, .44, .88, K.rouge); fenetre(L, B, 0, .4, .7, .34, .36, K.rouge); fenetre(L, B, 2, 0, .72, .34, .36, q ? K.rouge : null); cheminee(L, .6, B.h + B.ht * .75, 0, .6, .28, !q); pose(L, PETIT); L.boite(-1.35, .9, .7, .06, 2.4, .06, BOIS2, 'b'); L.mat = TOILE; double(L, [[-1.32, 1.7, .7], [-.8, 1.72, .7], [-.8, 2, .7], [-1.32, 2.02, .7]], K.ocre, [[0, 0], [1.2, 1.4], [1.2, 1.4], [0, 0]]); L.mat = UNI; if (q) L.boite(.1, .2, 1.05, .8, .06, .24, CLAIR); },
    chalet(L, q) { const B = corps(L, { l: 3, p: 1.7, h: 1, pente: .7, mat: PLANCHES, mur: C('#7a5a3d'), toit: K.gris, toitMat: PLANCHES, bas: 1.8, socle: .16, leger: !q, d: .32 }); porte(L, B, 0, 0, .46, .88, BOIS2); [-.95, .95].forEach(u => fenetre(L, B, 0, u, .74, .3, .28, q ? K.vert : null)); fenetre(L, B, 2, 0, .75, .3, .3); cheminee(L, -.8, B.h + B.ht * .7, 0, .5, .34, !q); pose(L, TOIT, UNI, [0, 1.4, 0]); if (q) [-1.2, -.4, .5, 1.3].forEach(x => [1, -1].forEach(s => L.boite(x, B.h + .42 * B.ht + .06, s * B.b * .58, .17, .12, .17, PIERRE, 'b'))); pose(L, PETIT, PLANCHES); L.boite(1.75, .2, .3, .36, .7, 1, CLAIR, 'b'); L.mat = UNI; if (q) [[-1.7, .7], [-1.7, .4]].forEach(p => L.fut(p[0], -.2, p[1], .11, .1, .4, 6, K.fer, true)); },
    maisons(L, q, e) { const p = e.p; O.maison(L, [L.f.niv, p[0], p[1], p[2], p[3] - .05, p[4], e.rang === 1 ? 1 : 0, 0], 21 + e.rang * 2, q > 0, 0, !q); },
    forge(L, q) { const B = corps(L, { l: 2.1, p: 1.7, h: 1.2, mur: mulC(PIERRE, .95), mat: UNI, toit: K.tuile2, leger: !q, x: -.1 }); panneau(L, B.a, B.b, 0, .28, .5, 1, 1, K.noir, UNI, .014); panneau(L, B.a, B.b, 0, .42, .4, .5, .42, C('#5a2a12'), FEU, .024); fenetre(L, B, 0, -.72, .68, .3, .34); // le foyer, au fond de l'atelier
      cheminee(L, .5, B.h + B.ht * .55, -.35, 1.05, .46, !q); pose(L, PETIT); L.boite(1.05, .16, 1.0, .2, .32, .2, BOIS2, 'b'); L.boite(1.05, .38, 1, .42, .12, .16, K.fer, 'b'); if (q) { roue(L, -.98, .36, .93, .36, 8, true); L.boite(-.4, .3, .92, .05, .62, .05, BOIS); } panneau(L, B.a, B.b, 0, -.32, 1.12, .3, .2, K.ocre, UNI, .2); },
    remise(L, q) { pose(L, MUR, PLANCHES); const a = 1.95, b = 1, h = 1.35, c = C('#86704f'); const mur = p => mulC(c, p[1] < .3 ? .8 : 1); L.face([[a, -.4, -b], [-a, -.4, -b], [-a, h, -b], [a, h, -b]], mur); const ht = b * .62; L.face([[a, -.4, b], [a, -.4, -b], [a, h, -b], [a, h + ht, 0], [a, h, b]], mur); L.face([[-a, -.4, -b], [-a, -.4, b], [-a, h, b], [-a, h + ht, 0], [-a, h, -b]], mur); L.mat = UNI; L.face([[-a, -.1, -b + .05], [a, -.1, -b + .05], [a, h, -b + .05], [-a, h, -b + .05]], mulC(c, .35)); [-a, -.65, .65, a].forEach(x => L.boite(x * .97, .6, b - .06, .14, 1.55, .14, BOIS2, 'hb')); L.boite(0, h - .06, b - .06, 2 * a, .14, .12, BOIS2, 'gd');
      toit(L, { a, b, h, ht, col: K.tuile, mat: TUILE, leger: !q }); pose(L, PETIT); engin(L, 0, .55, q); L.mat = PLANCHES; L.face([[.72, 0, b + .02], [1.85, 0, b + .02], [1.85, 1.2, b + .02], [.72, 1.2, b + .02]], K.vert); L.mat = UNI; L.boite(-1.3, .3, .35, .8, .5, .6, K.ocre, 'b'); if (q) [-1.62, -1.45, -1.28, -1.11, -.94].forEach(x => L.boite(x, .08, .8, .05, .26, .12, K.fer, 'b')); },
    eglise(L, q) { const B = corps(L, { l: 3.4, p: 1.9, h: 1.75, pente: 1.05, mur: K.clair, toit: K.ardoise, toitMat: UNI, leger: !q, x: .75 }); const F = { a: B.a + .75, b: B.b }; [-.1, .8, 1.7].forEach(u => { fenetre(L, F, 0, u, 1, .26, .7); if (q) fenetre(L, F, 1, -u, 1, .26, .7); }); fenetre(L, F, 2, 0, 1.25, .3, .8);
      const x = -1.7, h = 3.5, w = .72; pose(L, MUR, ENDUIT); L.boite(x, h / 2 - .2, 0, 2 * w, h + .4, 2 * w, K.clair, 'hb'); L.mat = UNI; L.boite(x, .05, 0, 2 * w + .1, .6, 2 * w + .1, PIERRE, 'b'); const pan = (c, u, y, ww, hh, col, mat, av) => { const n = L.P.length; panneau(L, w, w, c, u, y, ww, hh, col, mat, av); for (let i = n; i < L.P.length; i += 3) { L.P[i] += x * L.f.c; L.P[i + 2] -= x * L.f.s; } };
      pan(0, 0, .55, .62, 1.12, CLAIR, UNI, .012); pan(0, 0, .53, .5, 1.02, K.rouge, PLANCHES, .022); [0, 2, 3].forEach(c => pan(c, 0, 2.85, .44, .66, K.noir, UNI, .012)); if (q) pan(1, 0, 2.85, .44, .66, K.noir, UNI, .012); // baies du clocher
      pose(L, PETIT, CLOCHE, [x, 3.12, w + .06], .7); L.fut(x, 2.68, w + .06, .15, .07, .34, q ? 7 : 5, C('#a8853f'), true); pose(L, TOIT, UNI, [x, h + .6, 0], .2); const s = w + .14, y0 = h - .02, S = [[-s, s], [s, s], [s, -s], [-s, -s]]; for (let i = 0; i < 4; i++) { const p = S[i], r = S[(i + 1) % 4]; L.face([[x + p[0], y0, p[1]], [x + r[0], y0, r[1]], [x, h + 2, 0]], mulC(K.ardoise, .92 + .1 * (i % 2))); } if (q) L.face(S.slice().reverse().map(p => [x + p[0], y0, p[1]]), mulC(K.ardoise, .5)); L.boite(x, h + 2.15, 0, .05, .5, .05, K.fer); L.boite(x, h + 2.22, 0, .26, .05, .05, K.fer); L.f.o = 0; },
    ecole(L, q) { const B = corps(L, { l: 3.5, p: 1.7, h: 1.45, mur: C('#d3c3a0'), toit: K.tuile, leger: !q }); [-1.25, -.55, .55, 1.25].forEach(u => fenetre(L, B, 0, u, .82, .38, .72)); porte(L, B, 0, 0, .46, 1, K.bleu); fenetre(L, B, 2, 0, .82, .38, .7);
      pose(L, TOIT, UNI, [0, B.h + B.ht + .3, 0]); L.boite(0, B.h + B.ht + .26, 0, .36, .5, .36, K.clair, 'b'); { const y = B.h + B.ht + .5, s = .27; [[-s, s, s, s], [s, s, s, -s], [s, -s, -s, -s], [-s, -s, -s, s]].forEach(p => L.face([[p[0], y, p[1]], [p[2], y, p[3]], [0, y + .42, 0]], K.ardoise)); }
      pose(L, MUR, UNI, null, .3); [[-1.35, 1.35], [1.35, 1.35]].forEach(p => L.boite(p[0], .14, 1.14, 1.55, .5, .1, PIERRE, 'b')); [-1, 1].forEach(s => L.boite(s * 2.1, .14, .95, .1, .5, .48, PIERRE, 'b')); pose(L, PETIT); if (q) { L.boite(-1.4, .25, .98, .7, .05, .16, CLAIR); [-.55, .55].forEach(x => L.boite(x, .3, 1.14, .16, .8, .16, PIERRE2, 'b')); } },
    halle(L, q) { [[-2.2, .55], [0, .55], [2.2, .55], [-1.1, -.75], [1.1, -.75]].slice(0, q ? 5 : 3).forEach((p, i) => { const f = [['#b8562f', '#c9a13c', '#5f8a38'], ['#e2d6b8', '#d9a94a', '#8f4433'], ['#5f8a38', '#7c3b4a', '#c9a13c']][i % 3]; pose(L, PETIT, PLANCHES, [p[0], .1, p[1]], i * .12); L.boite(p[0], .68, p[1], 1.35, .07, .66, K.neuf, 'b'); L.mat = UNI; L.boite(p[0], .38, p[1], 1.2, .55, .5, BOIS, 'hb'); L.mat = LEGUME; f.forEach((c, k) => L.boite(p[0] - .42 + k * .42, .77, p[1], .34, .13, .42, C(c), 'b')); if (i < 3) { L.mat = TOILE; const z = p[1] + .7; double(L, [[p[0] - .72, 1.28, z + .12], [p[0] + .72, 1.28, z + .12], [p[0] + .72, 1.5, z - .42], [p[0] - .72, 1.5, z - .42]], i % 2 ? K.ocre : K.toile, [[i, .35], [i + .4, .35], [i + .4, 0], [i, 0]]); } L.mat = UNI; }); },
    cooperative(L, q) { const B = corps(L, { l: 2.6, p: 2, h: 1.6, pente: .7, mat: PLANCHES, mur: C('#93805f'), toit: K.tuile2, leger: !q, x: -.65 }), F = { a: B.a, b: B.b }; const u = -.65; panneau(L, F.a, F.b, 0, u, .62, 1.2, 1.24, CLAIR, UNI, .012); panneau(L, F.a, F.b, 0, u, .6, 1.06, 1.14, K.vert, PLANCHES, .022); fenetre(L, F, 0, u + .95, .85, .34, .4); if (q) fenetre(L, F, 0, u - .95, .85, .34, .4);
      pose(L, MUR); [[1.35, -.15, 2.7], [1.85, .55, 2.1]].slice(0, q ? 2 : 1).forEach((s, i) => { const r = i ? .42 : .55; L.fut(s[0], -.3, s[1], r, r, s[2] + .3, q ? 10 : 7, C('#b9b6a6')); pose(L, TOIT, UNI, [s[0], s[2], s[1]]); L.fut(s[0], s[2], s[1], r + .06, .05, .42, q ? 10 : 7, K.ardoise, true); pose(L, MUR); }); pose(L, PETIT, PLANCHES); L.boite(-.65, .08, 1.35, 1.5, .24, .5, CLAIR, 'b'); if (q) { L.mat = UNI; [[-1.7, 1.25], [-1.95, 1.2]].forEach(p => L.fut(p[0], 0, p[1], .16, .13, .34, 6, K.toile, true)); } },
    epicerie(L, q) { const B = corps(L, { l: 2.4, p: 1.6, h: 1.35, mur: C('#d8c8a2'), toit: K.tuile, leger: !q }); porte(L, B, 0, -.72, .44, .92, K.rouge); panneau(L, B.a, B.b, 0, .35, .62, 1.16, .74, CLAIR, UNI, .012); panneau(L, B.a, B.b, 0, .35, .62, 1.06, .64, VITRE, FENETRE, .022); fenetre(L, B, 2, 0, .72, .34, .4, q ? K.rouge : null); cheminee(L, .7, B.h + B.ht * .8, 0, .6, .28, !q);
      pose(L, PETIT, TOILE, [0, 1.15, .85]); const n = q ? 6 : 3; for (let i = 0; i < n; i++) { const x0 = -1.1 + i * 2.2 / n, x1 = x0 + 2.2 / n; double(L, [[x0, .98, 1.42], [x1, .98, 1.42], [x1, 1.22, .82], [x0, 1.22, .82]], i % 2 ? K.sel : K.rouge, [[i, .25], [i + .3, .25], [i + .3, 0], [i, 0]]); } L.mat = UNI; // l'auvent rayé
      if (q) { L.boite(.55, .34, 1.3, .5, .05, .4, CLAIR); L.boite(.55, .16, 1.3, .07, .34, .07, BOIS2, 'hb'); [.1, 1].forEach(x => { L.boite(x, .22, 1.3, .22, .04, .22, K.bleu); L.boite(x + (x < .5 ? -.1 : .1), .38, 1.3, .03, .3, .22, K.bleu, 'b'); }); } },
    filtre(L, q) { [-.8, .8].forEach((x, k) => { pose(L, MUR, UNI, null, 0); L.boite(x, .02, 0, 1.45, .3, 1.5, mulC(PIERRE, .9 + k * .1), 'b'); L.face([[x - .64, .175, .66], [x + .64, .175, .66], [x + .64, .175, -.66], [x - .64, .175, -.66]], k ? C('#6d6a55') : C('#4f4a3c')); pose(L, PETIT, UNI, null, .5); const n = q ? 9 : 4; for (let i = 0; i < n; i++) touffe(L, x - .45 + (i % 3) * .45, .15, -.42 + Math.floor(i / 3) * .42, .36, .75 + (i % 2) * .18, mulC(K.roseau, .9 + (i % 3) * .12), i * .7 + k, !q); }); pose(L, PETIT); L.fut(0, 0, .3, .16, .16, .36, q ? 7 : 5, PIERRE2, true); },
    jardins(L, q) { [-1.5, -.5, .5].forEach((x, i) => { pose(L, MUR, UNI, null, 0); L.boite(x, -.02, .05, .86, .14, 1.3, K.terre, 'b'); for (let j = 0; j < 3; j++) { const n = q ? 3 : 1; for (let k = 0; k < n; k++) { const u = x - .27 + j * .27, z = q ? -.38 + k * .42 : .05, c = [C('#5f8a38'), C('#4a7330'), C('#a3562f')][(i + j) % 3]; pose(L, PETIT, LEGUME, [u, .05, z], .3 + i * .1); if (q) L.fut(u, .04, z, .11, j % 2 ? .02 : .07, .16 + (j % 2) * .16, 4, c, !(j % 2)); else L.boite(u, .12, z, .14, .16, 1, c, 'b'); } } });
      pose(L, PETIT, PLANCHES); L.boite(1.6, .45, -.15, .72, .95, .7, C('#8a7452'), 'b'); pose(L, TOIT, UNI, [1.6, 1, -.15]); double(L, [[1.14, .88, .32], [2.06, .88, .32], [2.06, 1.16, -.6], [1.14, 1.16, -.6]], K.tuile2); pose(L, PETIT); L.face([[1.44, 0, .206], [1.76, 0, .206], [1.76, .7, .206], [1.44, .7, .206]], K.vert); const m = q ? 9 : 4; for (let i = 0; i < m; i++) L.boite(-2.05 + i * 4.1 / (m - 1), .18, .78, .05, .42, .04, CLAIR, 'b'); L.boite(0, .26, .78, 4.1, .04, .03, BOIS, 'gdb'); }
  };
  // petites formes partagées
  function roue(L, x, y, z, r, n, face) { const P = []; for (let i = 0; i < n; i++) P.push([x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r, z]); L.face(P, BOIS2); if (!face) L.face(P.map(p => [p[0], p[1], z - .06]).reverse(), BOIS2); else { const Q = P.map(p => [x + (p[0] - x) * .72, y + (p[1] - y) * .72, z + .01]); L.face(Q, mulC(PIERRE, .8)); } }
  function disque(L, x, y, z, r, n, col) { for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 1) / n * TAU; double(L, [[x, y, z], [x + Math.cos(t) * r * (i % 2 ? 1 : .9), y + Math.sin(t) * r * (i % 2 ? 1 : .9), z], [x + Math.cos(u) * r * (i % 2 ? .9 : 1), y + Math.sin(u) * r * (i % 2 ? .9 : 1), z]], mulC(col, i % 2 ? 1 : .8)); } }
  function grume(L, x, y, z, l, r, q) { const n = q ? 6 : 4, S = i => [Math.cos((i + .5) / n * TAU) * r, Math.sin((i + .5) / n * TAU) * r]; for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); L.face([[x - l / 2, y + b[1], z - b[0]], [x - l / 2, y + a[1], z - a[0]], [x + l / 2, y + a[1], z - a[0]], [x + l / 2, y + b[1], z - b[0]]].reverse(), mulC(BOIS2, .9)); } L.face(Array.from({ length: n }, (_, i) => [x - l / 2, y + S(i)[1], z + S(i)[0]]), CLAIR); }
  function engin(L, x, z, q) { L.boite(x, .5, z, .5, .34, 1, K.rouge, 'b'); L.boite(x, .82, z - .28, .46, .32, .4, mulC(K.rouge, .8), 'b'); L.boite(x, .56, z + .56, .36, .3, .14, K.fer); [-1, 1].forEach(s => [[-.3, .3], [.32, .2]].forEach(w => { const n = q ? 8 : 5, P = []; for (let i = 0; i < n; i++) P.push([x + s * .34, w[1] + Math.sin(i / n * TAU) * w[1], z + w[0] - s * Math.cos(i / n * TAU) * w[1]]); L.face(P, K.noir); })); }
  function vache(L, x, z, ry, col, q) { const f = L.f, wx = f.x + x * f.c + z * f.s, wz = f.z - x * f.s + z * f.c, ny = Math.atan2(f.s, f.c) + ry; L.objet(f.niv, wx, wz, ny, .8, .3); L.f.y = Math.max(L.f.y, f.y - .1); pose(L, PETIT); L.boite(0, .56, 0, .8, .32, .32, col); [[-.3, .11], [-.3, -.11], [.3, .11], [.3, -.11]].slice(0, q ? 4 : 4).forEach(p => L.boite(p[0], .2, p[1], .07, .42, .07, mulC(col, .8), 'hb')); L.boite(.47, .66, 0, .2, .22, .18, col); L.boite(.64, .6, 0, .24, .17, .16, mulC(col, 1.25)); if (q) { L.boite(.56, .76, 0, .05, .05, .32, K.sel); L.boite(-.43, .45, 0, .03, .36, .04, mulC(col, .6), 'h'); } L.f = f; }

  // =====================================================================
  //  MATIÈRES : celles du hameau, avec leur propre table d'avancées (uP) et les mouvements
  // =====================================================================
  const UO = { uP: { value: new Float32Array(7) }, uRoue: { value: 0 }, uNef: { value: new T.Vector4(0, -50, 0, 0) }, uNefG: { value: -1 } };
  const MOUVOIR = `uniform float uRoue; uniform vec4 uNef; uniform float uNefG;
    vec3 tourne( vec3 d, float a, vec3 k ){ float c = cos( a ), s = sin( a ); return d * c + cross( k, d ) * s + k * dot( k, d ) * ( 1. - c ); }
    vec3 mouvoirD( vec3 d ){
      if ( aX.z < 8.5 ) { float y = aX.w * 6.2832 + aAxe; return tourne( d, uRoue, vec3( sin( y ), 0., cos( y ) ) ); }
      if ( aX.z < 9.5 ) { float g = aX.w * 9.; return tourne( d, .05 * sin( uTemps * .8 + g ), vec3( cos( g ), 0., sin( g ) ) ); }
      if ( aX.z > 10.5 && aX.z < 11.5 ) { float c = cos( uNef.w ), s = sin( uNef.w ); d = tourne( d, .06 + .045 * sin( uTemps * .75 ), vec3( 1., 0., 0. ) ); return vec3( d.x * c + d.z * s, d.y, - d.x * s + d.z * c ); }
      if ( aX.z > 11.5 && aX.z < 12.5 ) return tourne( d, .32 * sin( uTemps * 1.9 ) * smoothstep( .55, .9, sin( uTemps * .11 ) ), vec3( cos( aAxe ), 0., - sin( aAxe ) ) );
      return d;
    }
    vec3 mouvoir( vec3 p ){
      if ( aX.z < 7.5 ) return p; vec3 d = p - aBase.xyz;
      if ( aX.z > 8.5 && aX.z < 9.5 ) d.y += .03 * sin( uTemps * .9 + aX.w * 20. );
      if ( aX.z > 10.5 && aX.z < 11.5 ) { if ( abs( aX.w * 10. - uNefG ) > .5 ) return vec3( 0., -60., 0. ); return uNef.xyz + mouvoirD( d ) + vec3( 0., .03 * sin( uTemps * .9 ), 0. ); }
      return aBase.xyz + mouvoirD( d );
    }\n`;
  let mats = null;
  function matieres() {
    if (mats) return mats; const M = O.materiaux();
    const jumeau = (m, cle, plus) => { const n = m.clone(); n.onBeforeCompile = sh => { m.onBeforeCompile(sh); for (const k in UO) sh.uniforms[k] = UO[k]; if (plus) plus(sh); }; n.customProgramCacheKey = () => cle; return n; };
    const bouge = sh => { sh.vertexShader = sh.vertexShader.replace('vec3 batir( vec3 p ){', 'attribute float aAxe;\n' + MOUVOIR + 'vec3 batir( vec3 p ){').replace('transformed = batir( transformed );', 'transformed = batir( mouvoir( transformed ) );'); };
    return (mats = {
      bati: jumeau(M.bati, 'ouvrages-bati', sh => { bouge(sh); sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif ( aX.z > 7.5 ) objectNormal = mouvoirD( objectNormal );').replace('aX.z > 6.5 )', 'aX.z > 6.5 && aX.z < 7.5 )');
        sh.fragmentShader = 'uniform float uTemps; varying vec3 vPl;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if ( vH.z > 9.5 && vH.z < 10.5 ) { float f = .75 + .25 * sin( uTemps * 5.1 + sin( uTemps * 2.3 ) * 2. ); totalEmissiveRadiance += vec3( 1.5, .5, .1 ) * f * ( .55 + .6 * uNuit ) * ( 1. - uSom * .9 ); }
          if ( vH.z > 13.5 ) { float o = sin( vPl.x * 5. + vPl.z * 3. + uTemps * .9 ) * sin( vPl.z * 6. - vPl.x * 2. - uTemps * .7 ); diffuseColor.rgb = mix( vec3( .045, .10, .10 ), vec3( .26, .36, .40 ), .42 + .22 * o ); roughnessFactor = .22; }`);
        sh.vertexShader = 'varying vec3 vPl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl = position;'); }),
      ombre: jumeau(M.ombre, 'ouvrages-ombre', bouge)
    });
  }

  // =====================================================================
  //  LE BÂTI D'UN MONDE : une liste d'objets voulus, un maillage. Chaque objet est { cle, faire(L) } ; niveaux.js y ajoute les siens.
  // =====================================================================
  const FIXE = 1, LIBRES = [2, 3, 4, 5]; // cases de uP : 1 = bâti ; 2 à 5 = en chantier (quatre à la fois ; au-delà, l'objet attend son tour) ; 6 = mises en scène (niveaux.js)
  function creer(r, o) {
    const M = matieres(), sol = (x, z) => r.parc && r.geo.sdBox(x, z) > 1 ? r.parc.sol(x, z) : r.terrain.hauteur(x, z), P = UO.uP.value, grp = new T.Group(); grp.name = 'ouvrages'; r.grp.add(grp); P.fill(0); P[FIXE] = 1;
    let Q = o.qualite, mesh = null, cache = {}, objets = new Map(), sale = false, masque = {}, arbresSale = true, saison = 1, roue = 0, rayon = 0; // objets : cle -> { d (description), v (voulu 0 ou 1), k (avancée), c (case) }
    const dehors = {}; // objets fournis par niveaux.js, à part de la liste des ouvrages
    let liste = {}, opt = {};
    function pieces(d) { // la géométrie d'un objet, gardée tant que la qualité ne change pas
      if (cache[d.cle]) return cache[d.cle]; const L = new Chantier(sol), n = []; L.objet(0, d.p[0], d.p[1], d.p[2], 0, d.g == null ? .4 : d.g);
      const f = L.f, e = { rang: d.rang || 0, p: d.p, sol: (x, z) => sol(f.x + x * f.c + z * f.s, f.z - x * f.s + z * f.c) - f.y }; if (d.plat) f.y = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => sol(d.p[0] + k[0] * d.p[3] / 2.4, d.p[1] + k[1] * d.p[4] / 2.4))) + .02; d.faire(L, Q, e); for (let i = 0; i < L.n; i++) n.push(d.p[2]); L.A = n; return (cache[d.cle] = L);
    }
    function assembler() { // un seul maillage, refait seulement quand la liste change
      sale = false; if (mesh) { grp.remove(mesh); mesh.geometry.dispose(); mesh = null; }
      const V = [...objets.values()].filter(x => !masque[x.d.cle]).map(x => [x, pieces(x.d)]); let n = 0, m = 0; for (const [, L] of V) { n += L.n; m += L.I.length; } if (!n) return;
      const g = new T.BufferGeometry(), A = { position: ['P', 3], normal: ['N', 3], uv: ['U', 2], color: ['C', 3], aBase: ['B', 4], aX: ['X', 4], aAxe: ['A', 1] }, I = new (n > 65535 ? Uint32Array : Uint16Array)(m);
      for (const k in A) { const [c, t] = A[k], a = new Float32Array(n * t); let w = 0; for (const [x, L] of V) { a.set(L[c], w); if (k === 'aX') for (let i = w; i < w + L.n * 4; i += 4) a[i] = x.c; w += L.n * t; } g.setAttribute(k, new T.BufferAttribute(a, t)); }
      let w = 0, b = 0; for (const [, L] of V) { for (const i of L.I) I[w++] = i + b; b += L.n; } g.setIndex(new T.BufferAttribute(I, 1));
      g.boundingSphere = new T.Sphere(new T.Vector3(objets.has('port') ? -42 : -4, 1, objets.has('port') ? 14 : 14), objets.has('port') ? 95 : 62); // la boucle des bateaux comprise
      mesh = new T.Mesh(g, M.bati); mesh.name = 'ouvrages:bati'; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = M.ombre; mesh.layers.enable(2); grp.add(mesh);
    }
    // ----- ce qui s'efface dessous : arbres et touffes du décor, herbe et plantes du domaine -----
    let empr = [], dedansL = [], degage = [];
    function emprises() {
      empr = []; dedansL = []; degage = []; const arb = []; for (const x of objets.values()) { const d = x.d, p = d.p; if (d.libre) continue; const c = Math.cos(p[2]), s = Math.sin(p[2]); (d.emprises || [[0, 0, p[3], p[4]]]).forEach(q => { const e = [p[0] + q[0] * c + q[1] * s, p[1] - q[0] * s + q[1] * c, c, s, q[2] / 2 + .12, q[3] / 2 + .12]; (Math.abs(p[0]) < r.geo.W && Math.abs(p[1]) < r.geo.DP ? dedansL : empr).push(e); }); (d.degage || []).forEach(q => degage.push([p[0] + q[0] * c + q[1] * s, p[1] - q[0] * s + q[1] * c, c, s, q[2] / 2, q[3] / 2])); }
      for (const x of objets.values()) if (x.d.arbres && !masque[x.d.cle] && x.v) for (const a of x.d.arbres) arb.push(a);
      const sous = (L, x, z, m) => { for (const e of L) { const dx = x - e[0], dz = z - e[1]; if (Math.abs(dx * e[2] - dz * e[3]) < e[4] + m && Math.abs(dx * e[3] + dz * e[2]) < e[5] + m) return true; } return false; };
      // lig : arbre ou arbuste ; ceux qui cacheraient l'ouvrage s'effacent aussi
      api.dedans = dedansL.length ? (x, z, lig) => sous(dedansL, x, z, lig ? .7 : .1) || !!lig && sous(degage, x, z, 0) : null;
     if (r.decor && r.decor.ouvrages) r.decor.ouvrages(empr.length ? (x, z, m) => sous(empr, x, z, m) : null, arb); if (o.change) o.change();
    }
    // ----- la liste voulue -----
    const ouvert = b => { const v = r.bvis[b]; return !v || (v.t && (b !== 'montagne' || r.terrain.mtK >= 1)); };
    function vouloir(net) {
      const W = {}; for (const id in liste) { const e = PLACES[id]; if (!e || (e.milieu && !ouvert(e.milieu))) continue; const n = liste[id].n, L = [e.lieux ? e.lieux[liste[id].lieu] || e.p : e.p].concat(e.suite || []); for (let i = 0; i < Math.min(n, L.length); i++) { const cle = id + (i || ''); W[cle] = { cle: e.lieux ? cle + (liste[id].lieu || '') : cle, p: L[i], rang: i, faire: FAIRE[id], g: .2 + (id.length * .37 + i * .21) % .7, plat: !/murets|pont|passe|platelage|ponton|port|observatoire|moulin|refuge|chalet|maisons/.test(id), arbres: id === 'verger' ? VERGER : null, degage: e.degage, emprises: id === 'port' ? [[4.4, 2.3, 2.4, 1.8]] : id === 'ponton' || id === 'pont' ? [[0, 0, 1, 1]] : null }; } }
      for (const k in dehors) W[k] = dehors[k];
      const seen = new Set(); let ch = false; for (const k in W) { const d = W[k]; seen.add(d.cle); let x = objets.get(d.cle); if (!x) { objets.set(d.cle, x = { d, v: 1, k: net ? 1 : 0, c: net ? FIXE : 0 }); ch = sale = true; } else { if (!x.v) { x.v = 1; ch = true; } if (d.cle !== x.d.cle || d.version !== x.d.version) { delete cache[d.cle]; sale = ch = true; } x.d = d; } if (net && x.c !== FIXE) { x.k = 1; x.c = FIXE; sale = true; } }
      for (const [k, x] of objets) if (!seen.has(k)) { if (net) { objets.delete(k); sale = ch = true; } else if (x.v) { x.v = 0; ch = true; } }
      if (net) { for (const c of LIBRES) P[c] = 0; } if (ch) emprises(); if (sale) assembler(); cleM = milieux();
    }
    const milieux = () => ['ripisylve', 'tourbiere', 'montagne'].map(b => +!!ouvert(b)).join(''); let cleM = milieux();
    // ----- bateaux : une sortie toutes les cinq à huit minutes, par temps doux ; à quai l'hiver -----
    const PORT = PLACES.port.p, dp = (x, z) => { const c = Math.cos(PORT[2]), s = Math.sin(PORT[2]); return [PORT[0] + x * c + z * s, PORT[1] - x * s + z * c]; };
    let route = null, sillage = null, krak = null, sortie = null, attente = 45, numero = 0, nefs = false; const TRAJET = 118;
    const chemin = () => { if (route) return route; route = new T.CatmullRomCurve3([[-6.2, 2.6], [-10, 5.4], [-17, 5], [-27, -4], [-37, -22], [-51, -44], [-59, -40], [-51, -20], [-37, 2], [-21, 9.5], [-10, 7.6], [-6.4, 4]].map(p => { const w = dp(p[0], p[1]); return new T.Vector3(w[0], 0, w[1]); }), true, 'centripetal'); route.arcLengthDivisions = 400; route.updateArcLengths(); return route; };
    const nappe = (lx, lz, m) => { const g = new T.PlaneGeometry(lx, lz); g.rotateX(-PI / 2); const q = new T.Mesh(g, m); q.renderOrder = 6; q.frustumCulled = false; grp.add(q); return q; }, jeter = m => { if (m) { grp.remove(m); m.geometry.dispose(); m.material.dispose(); } return null; };
    const V_NAPPE = 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', FIN = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
    const faireSillage = () => nappe(9, 5.2, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: G.u.uTemps, uV: { value: 0 }, uN: G.u.uNuit }, vertexShader: V_NAPPE, fragmentShader: `varying vec2 q; uniform float uT; uniform float uV; uniform float uN; ${G.GLSL.BRUIT}
      void main(){ float s = clamp( 1. - q.x, 0., 1. ), y = abs( q.y - .5 ) * 2., b = .07 + s * .8, n = vn( vec2( s * 26. + uT * 2.2, q.y * 13. ) ) * .6 + vn( vec2( s * 60. + uT * 4., q.y * 30. ) ) * .4, v = smoothstep( .13 + s * .08, 0., abs( y - b ) ) * ( .45 + .75 * n ) * ( 1. - s ), m = smoothstep( .22 + s * .12, 0., y ) * pow( 1. - s, 2.2 ) * smoothstep( .25, .8, n + .2 ), a = ( v + m ) * uV * smoothstep( 0., .05, s ) * .55; if ( a < .004 ) discard; gl_FragColor = vec4( mix( vec3( .95, .87, .74 ), vec3( .2, .28, .42 ), uN ), a );${FIN}` }));
    // une ombre passe sous l'eau, à contresens du bateau : seulement si le joueur suit la piste du Kraken, une sortie sur vingt. Elle ne réagit à rien et n'annonce rien.
    const faireOmbre = () => nappe(15, 12, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: G.u.uTemps, uA: { value: 0 } }, vertexShader: V_NAPPE, fragmentShader: `varying vec2 q; uniform float uT; uniform float uA; ${G.GLSL.BRUIT}
      void main(){ vec2 p = q * 2. - 1.; p += ( vn( p * 5. + uT * .4 ) - .5 ) * .07; float c = smoothstep( .5, .02, length( ( p - vec2( .42, 0. ) ) * vec2( 1.15, 2. ) ) ), b = 0.; for ( int i = 0; i < 7; i++ ) { float f = float( i ) - 3., s = clamp( ( .4 - p.x ) / 1.25, 0., 1. ), y = f * .105 * sin( s * 2.6 ) * 1.5 + .11 * s * sin( s * 7. - uT * 1.1 + f * 1.3 ); b = max( b, smoothstep( .1 * ( 1. - s * .72 ), 0., abs( p.y - y ) ) * step( p.x, .45 ) * ( 1. - s * s ) ); }
        float a = max( c, b * .85 ) * uA; if ( a < .004 ) discard; gl_FragColor = vec4( .008, .02, .035, a ); }` }));
    function flotteEnRoute(oui) { // les deux bateaux à voile entrent dans le maillage au premier départ, et en sortent avec le port
      if (oui === nefs) return; nefs = oui; const k = 'nefs'; if (oui) dehors[k] = { cle: k, p: [0, 0, 0, 1, 1], libre: true, faire(L, q) { ['gabare', 'nacelle'].forEach((n, i) => { L.f.g = i / 10; L.f.y = 0; const m = L.X.length; pose(L, PETIT, UNI, [0, 0, 0]); FLOTTE[n](L, q, true); for (let j = m; j < L.X.length; j += 4) { L.X[j + 2] = NEF; L.X[j + 3] = i / 10; } }); } }; else delete dehors[k]; const d = dehors[k]; if (d) objets.set(k, { d, v: 1, k: 1, c: FIXE }); else objets.delete(k); sale = true;
    }
    function naviguer(dt) {
      const x = objets.get('port'), la = x && x.v && x.k >= 1; if (!la) { if (nefs) flotteEnRoute(false); sortie = null; sillage = jeter(sillage); krak = jeter(krak); return; }
      if (G.RM || saison === 3) { if (sortie) { sortie = null; UO.uNefG.value = -1; sillage = jeter(sillage); krak = jeter(krak); } if (G.RM && nefs) flotteEnRoute(false); return; }
      if (!sortie) { attente -= dt; if (attente > 0) return; flotteEnRoute(true); numero++; sortie = { t: 0, g: numero % 2, ombre: !!opt.kraken && (opt.ombre || numero * 7 % 20 === 3) }; sillage = sillage || faireSillage(); }
      sortie.t += dt; const s0 = clamp(sortie.t / TRAJET, 0, 1), s = clamp(s0 * s0 * (3 - 2 * s0) * .35 + s0 * .65, .0001, .9999), v = clamp(Math.min(s0, 1 - s0) * 14, 0, 1), c = chemin(), p = c.getPointAt(s), t = c.getTangentAt(s), cap = Math.atan2(-t.z, t.x);
      UO.uNef.value.set(p.x, G.EAU, p.z, cap); UO.uNefG.value = sortie.g; const rec = sortie.g ? 4.9 : 5.8; sillage.position.set(p.x - t.x * rec, G.EAU + .05, p.z - t.z * rec); sillage.rotation.y = cap; sillage.material.uniforms.uV.value = v;
      if (sortie.ombre) { const u = (sortie.t - 22) / 16; if (u >= 0 && u < 1) { krak = krak || faireOmbre(); const a = clamp(.24 - u * .13, 0, 1), q = c.getPointAt(a), w = c.getTangentAt(a); krak.position.set(q.x + w.z * -6, G.EAU + .035, q.z + w.x * 6); krak.rotation.y = Math.atan2(w.z, -w.x); krak.material.uniforms.uA.value = .36 * lisse(0, .22, u) * (1 - lisse(.74, 1, u)); } else if (u >= 1) krak = jeter(krak); }
      if (s0 >= 1) { sortie = null; UO.uNefG.value = -1; sillage = jeter(sillage); krak = jeter(krak); attente = 180 + (numero * .618034 % 1) * 180; }
    }
    const DEBIT = [1, .16, .55, .7]; // la rivière porte la roue : vive au printemps, presque arrêtée l'été
    const api = {
      r, dedans: null, matieres: M, sol, uniformes: UO,
      definir(L, op, net) { liste = {}; (Array.isArray(L) ? L.map(x => typeof x === 'string' ? { id: x } : x) : Object.keys(L || {}).map(id => ({ id, n: +L[id] || 0 }))).forEach(x => { if (PLACES[x.id] && (x.n == null || x.n > 0)) liste[x.id] = { n: x.n == null ? 1 : Math.floor(x.n), lieu: x.lieu }; }); opt = op || {}; vouloir(net || G.RM); },
      // objets des niveaux : { cle: { cle, p, faire, arbres, emprises, version } } ; remplace tous ceux d'avant
      niveau(W, net) { for (const k in dehors) if (k !== 'nefs') delete dehors[k]; Object.assign(dehors, W); vouloir(net || G.RM); },
      masquer(L) { masque = {}; (L || []).forEach(k => { masque[k] = 1; }); emprises(); assembler(); },
      saison(i) { saison = i; }, depart(s, ombre) { attente = 0; sortie = null; opt.ombre = !!ombre; if (ombre) opt.kraken = true; naviguer(.001); if (sortie) sortie.t = s || 0; },
      vide: () => !objets.size,
      maj(dt) { // vrai seulement pendant un chantier
        if (milieux() !== cleM) vouloir(false); let ch = false; const RM = G.RM; roue += dt * .75 * DEBIT[saison]; UO.uRoue.value = roue % TAU; naviguer(dt); 
        for (const [k, x] of objets) {
          if (x.v ? x.k >= 1 : x.k <= 0 && x.c) { if (!x.v) { P[x.c] = 0; objets.delete(k); sale = ch = true; emprises(); } else if (x.c !== FIXE) { P[x.c] = 0; x.c = FIXE; sale = ch = true; } continue; }
          ch = true; if (x.c < 2) { const pris = new Set([...objets.values()].map(y => y.c)), c = LIBRES.find(q => !pris.has(q)); if (c == null) continue; x.c = c; P[c] = x.k; sale = true; } x.k = RM ? x.v : x.v ? Math.min(1, x.k + dt / BATIR) : Math.max(0, x.k - dt / DEFAIRE); P[x.c] = x.k;
        }
        if (sale) assembler(); return ch;
      },
      refaire() { cache = {}; assembler(); }, // le relief dessiné a changé (seconde rivière)
      qualite(q) { if ((q > 0) === (Q > 0)) { Q = q; return; } Q = q; cache = {}; assembler(); },
      poids: () => mesh ? mesh.geometry.index.count / 3 : 0, objets: () => [...objets.keys()],
      // étendue de ce qui est bâti hors du domaine : les bornes de la caméra du joueur s'y élargissent. null : rien dehors
      etendue() { let e = null; for (const x of objets.values()) { const p = x.d.p; if (x.d.libre || (Math.abs(p[0]) < r.geo.W && Math.abs(p[1]) < r.geo.DP)) continue; e = e || { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; e.x0 = Math.min(e.x0, p[0]); e.x1 = Math.max(e.x1, p[0]); e.z0 = Math.min(e.z0, p[1]); e.z1 = Math.max(e.z1, p[1]); } return e; },
      etat: () => ({ objets: [...objets.values()].map(x => ({ cle: x.d.cle, avancee: +x.k.toFixed(2), voulu: x.v })), triangles: api.poids(), sommets: mesh ? mesh.geometry.attributes.position.count : 0, sortie: sortie && +sortie.t.toFixed(1), ombre: !!krak, appels: grp.children.length }),
      detail() { const D = {}; for (const x of objets.values()) D[x.d.cle] = pieces(x.d).I.length / 3; return D; },
      liberer() { if (mesh) mesh.geometry.dispose(); sillage = jeter(sillage); krak = jeter(krak); r.grp.remove(grp); cache = {}; objets.clear(); P.fill(0); UO.uNefG.value = -1; if (r.decor && r.decor.ouvrages) r.decor.ouvrages(null, []); }
    };
    return api;
  }
  // les pommiers du verger : silhouettes du décor (deux triangles chacune)
  const VERGER = [[-29.4, 31.5], [-28.2, 31.3], [-27.2, 31.8], [-29.5, 33], [-28.4, 32.6], [-29.4, 34.4]].map((p, i) => [0, p[0], p[1], .4 + (i * .37 % 1) * .08]);

  creer.PLACES = PLACES; creer.FAIRE = FAIRE; creer.pieces = { pose, poutre, double, panneau, fenetre, porte, toit, corps, bassin, touffe, tonneau, coque, FLOTTE, roue, K, genres: { MUR, TOIT, PETIT }, mat: { UNI, TUILE, CHAUME, FENETRE, PLANCHES, ENDUIT, LEGUME, TOILE, FEU, EAU } };
  G.ouvrages = creer;
})();
