// Sylve, moteur 3D : le hameau, dans la plaine au bord de la parcelle, le long du chemin qui en sort.
// Un seul maillage pour tout ce qui est bâti (maisons, grange, puits, potagers, charrette, linge, échafaudages), un pour les chemins et les cours,
// un maillage instancié pour les habitants, un pour la fumée. Le niveau du hameau n'est qu'un uniforme par palier : bâtir, arrêter, défaire,
// reprendre se font sans recréer de géométrie. Rien n'est créé tant que le hameau n'est pas là. Contrat : docs/moteur.md, « Le hameau ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const { RNG, clamp, lisse, lerp, C, mixC, mulC, fbm2 } = G.outils, PI = Math.PI, TAU = PI * 2, NIV = 6;
  const BATIR = 6.5, DEFAIRE = 2.4; // secondes pour bâtir un palier, pour le défaire

  // =====================================================================
  //  PLAN : places en unités du monde autour du centre du hameau (x vers la droite, z vers l'œil). Les distances sont à l'échelle des maisons,
  //  pas de la parcelle ; le centre et le départ du chemin, eux, viennent de la géographie.
  //  Maison : [niveau, x, z, orientation de la façade, longueur, profondeur, toit (0 tuile, 1 chaume), appentis]
  // =====================================================================
  const MAISONS = [
    [1, -1.4, -2.3, .1, 2.7, 1.9, 0, 1], [1, 3.4, -2.35, -.12, 2.5, 1.8, 1, 0],
    [2, -6.2, -2.1, .16, 2.5, 1.85, 1, 0], [2, 8.1, -1.9, -.06, 2.8, 1.9, 0, 1], [2, -8.8, 3.3, .95, 2.6, 1.85, 0, 0],
    [3, -10.9, -1.7, .2, 2.7, 1.9, 0, 0], [3, -15.1, -.5, .34, 2.4, 1.8, 1, 1], [3, 5.6, 3.9, -.7, 2.6, 1.85, 1, 0], [3, -.4, 5.6, .5, 2.7, 1.9, 0, 0],
    // niveaux 4 à 6 : places accordées avec celles des ouvrages (ouvrages.js) ; tests/ouvrages.js vérifie que rien ne se chevauche
    [4, -13.5, 5.4, .22, 2.5, 1.85, 0, 0], [4, 13.6, 3.2, -.1, 2.5, 1.8, 0, 0],
    [5, -16.9, 5.3, .1, 2.4, 1.8, 1, 0], [5, -.2, 9.3, -.12, 2.6, 1.85, 0, 0], [5, 26.8, 3.8, -.2, 2.5, 1.8, 0, 0],
    [6, -4.3, 9.5, .1, 2.5, 1.85, 0, 0], [6, 13.7, 7.3, -.16, 2.5, 1.8, 1, 0], [6, 17.9, 7, .06, 2.6, 1.85, 0, 0]
  ];
  const GRANGE = [2, 13, -2.4, -.05, 4.2, 2.6], PUITS = [2, .9, 1.6], FOUR = [3, -4.9, 6.1, .6], PLACE = [3, .3, 1.5, 3.1, 2.1];
  // potagers : [niveau, x, z, orientation, longueur, profondeur]
  const POTAGERS = [[1, -4.1, 3.4, .12, 3.5, 2.1], [2, -13.4, 1.5, .3, 2.2, 1.3], [3, 9.6, 2.7, -.2, 2.6, 1.7]];
  // vergers : arbres du décor, montrés avec le hameau
  const ARBRES = [[1, -5.9, .1 + 5.1, .42], [2, 11.2, .9, .5], [2, -11.5, 4.9, .46], [3, -17.6, 2.3, .52, 5], [3, 2.7, 6.9, .5, 4]]; // [niveau, x, z, taille, niveau où il laisse la place]
  // nœuds de marche : [niveau, x, z, travail]
  const NOEUDS = { t1: [3, -13.9, .8], t2: [2, -9.2, .75], t3: [1, -5.2, .7], t4: [1, -1.6, .4], t5: [1, 3.1, .2], t6: [2, 7.9, .3], t7: [1, 13, .1], t8: [1, 18.4, -1], pot: [1, -3.3, 1.75, 1], pu: [2, .1, 1, 1], place: [3, 2.6, 2.1],
    // ruelles des niveaux 4 à 6 : elles passent entre les maisons, jamais au travers
    a1: [4, -2.1, 2.2], a2: [4, -2.3, 7.5], a3: [6, -6.2, 7.9], b1: [4, 2.7, 3.2], b2: [4, 2, 6.5], c1: [4, 11.9, .8], c2: [4, 11.8, 5.3], d1: [5, 15.6, .9], d2: [6, 15.8, 5.2], e1: [4, -11.1, 1.1], e2: [4, -11, 6.9], f1: [5, -18.6, 3.2], f2: [5, -22, 2.1], f3: [5, -26, .9], f4: [5, -30.6, -1.1], g1: [5, 20.9, .1], g2: [5, 25.8, .3], g3: [5, 25.75, 2.4], f0: [5, -15.8, .95] };
  const LIENS = [['t1', 't2'], ['t2', 't3'], ['t3', 't4'], ['t4', 't5'], ['t5', 't6'], ['t6', 't7'], ['t7', 't8'], ['t3', 'pot'], ['t4', 'pot'], ['t4', 'pu'], ['t5', 'place'], ['t5', 't7'],
    ['t4', 'a1'], ['a1', 'a2'], ['a2', 'a3'], ['place', 'b1'], ['b1', 'b2'], ['t6', 'c1'], ['c1', 't7'], ['c1', 'c2'], ['t7', 'd1'], ['d1', 'd2'], ['t2', 'e1'], ['e1', 'e2'], ['t1', 'f0'], ['f0', 'f1'], ['f1', 'f2'], ['f2', 'f3'], ['f3', 'f4'], ['d1', 'g1'], ['g1', 'g2'], ['g2', 'g3']];

  // =====================================================================
  //  ASSEMBLAGE : pièces à faces planes, avec la matière et le moment de la construction de chaque sommet
  // =====================================================================
  const MUR = 0, TOIT = 1, PETIT = 2, ECHAF = 3;                                  // façon dont la pièce apparaît
  const UNI = 0, TUILE = 1, CHAUME = 2, FENETRE = 3, PLANCHES = 4, ENDUIT = 5, LEGUME = 6, LINGE = 7; // matière, lue par le pixel
  function Chantier(sol) { this.sol = sol; this.P = []; this.N = []; this.U = []; this.C = []; this.B = []; this.X = []; this.I = []; this.n = 0; this.f = null; }
  // ouvre un objet : niveau, pied, orientation, moment dans la construction (0 à 1), graine
  Chantier.prototype.objet = function (niv, x, z, ry, ordre, gr) { this.f = { niv, x, y: this.sol(x, z), z, c: Math.cos(ry), s: Math.sin(ry), o: ordre || 0, g: gr || 0 }; this.genre = PETIT; this.mat = UNI; this.ancre = null; };
  Chantier.prototype.face = function (pts, col, uv) { // polygone plan convexe, sens direct vu de dehors
    const f = this.f, w = pts.map(p => [f.x + p[0] * f.c + p[2] * f.s, f.y + p[1], f.z - p[0] * f.s + p[2] * f.c]), a = w[0], b = w[1], c = w[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const an = this.ancre || [0, 0, 0];
    w.forEach((p, i) => {
      const k = typeof col === 'function' ? col(pts[i]) : col; this.P.push(p[0], p[1], p[2]); this.N.push(nx, ny, nz); this.C.push(k[0], k[1], k[2]);
      const q = uv ? uv[i] : Math.abs(ny) > .8 ? [pts[i][0], pts[i][2]] : [Math.abs(nx * f.s + nz * f.c) > .7 ? pts[i][0] : pts[i][2], pts[i][1]]; this.U.push(q[0], q[1]);
      this.B.push(f.x + an[0] * f.c + an[2] * f.s, f.y + an[1], f.z - an[0] * f.s + an[2] * f.c, f.o); this.X.push(f.niv, this.genre, this.mat, f.g);
    });
    for (let i = 1; i < pts.length - 1; i++) this.I.push(this.n, this.n + i, this.n + i + 1); this.n += pts.length;
  };
  // boîte ; sans : faces omises parmi h (haut), b (bas), g, d (gauche, droite), v, r (avant, arrière)
  Chantier.prototype.boite = function (x, y, z, sx, sy, sz, col, sans) {
    const a = x - sx / 2, b = x + sx / 2, c = y - sy / 2, d = y + sy / 2, e = z - sz / 2, f = z + sz / 2, non = q => sans && sans.indexOf(q) >= 0;
    if (!non('v')) this.face([[a, c, f], [b, c, f], [b, d, f], [a, d, f]], col); if (!non('r')) this.face([[b, c, e], [a, c, e], [a, d, e], [b, d, e]], col);
    if (!non('d')) this.face([[b, c, f], [b, c, e], [b, d, e], [b, d, f]], col); if (!non('g')) this.face([[a, c, e], [a, c, f], [a, d, f], [a, d, e]], col);
    if (!non('h')) this.face([[a, d, f], [b, d, f], [b, d, e], [a, d, e]], col); if (!non('b')) this.face([[a, c, e], [b, c, e], [b, c, f], [a, c, f]], col);
  };
  // tronc de cône vertical à n pans ; dessus : ferme le haut
  Chantier.prototype.fut = function (x, y, z, r0, r1, h, n, col, dessus, tour) {
    const t = i => (i / n + (tour || 0)) * TAU, p = (i, r, q) => [x + Math.cos(t(i)) * r, q, z + Math.sin(t(i)) * r];
    for (let i = 0; i < n; i++) { const L = [p(i + 1, r0, y), p(i, r0, y), p(i, r1, y + h), p(i + 1, r1, y + h)]; this.face(r1 < .002 ? L.slice(0, 3) : L, col); }
    if (dessus) { const L = []; for (let i = n - 1; i >= 0; i--) L.push(p(i, r1, y + h)); this.face(L, col); }
  };

  const ENDUITS = ['#c6b698', '#bfab85', '#cdbfa3', '#b8a37c'], TUILES = ['#704536', '#663e33', '#774e3d'], CHAUMES = ['#7b6b4c', '#6e6046'], PIERRE = C('#a59c88'), PIERRE2 = C('#8d8573'), BOIS = C('#8d6b47'), BOIS2 = C('#6d5138'), CLAIR = C('#c3a274'), VITRE = C('#3b464a'), VOLETS = ['#6f8a86', '#7d8b62', '#8a6a4c', '#7c8794'];
  const OMB = .72; // pied des murs, un peu sombre
  // Une maison : murs enduits, soubassement de pierre, toit débordant, cheminée, porte et fenêtres à volets. fin : faux en qualité basse.
  function maison(L, m, i, fin, ordre, leger) { // leger : ni dessous de toit, ni porte encadrée, ni soubassement arrière (qualité basse, niveaux 4 à 6)
    const [niv, x, z, ry, lo, pr, chaume, app] = m, r = RNG(311 + i * 17), h = 1.16 + r() * .14, a = lo / 2, b = pr / 2, pente = chaume ? 1.12 : .84, ht = b * pente, mu = C(ENDUITS[i % 4]), to = C(chaume ? CHAUMES[i % 2] : TUILES[i % 3]), vo = C(VOLETS[(i * 3 + 1) % 4]), g = r();
    L.objet(niv, x, z, ry, ordre, g); L.genre = MUR; L.mat = ENDUIT;
    const mur = p => mulC(mu, p[1] < .3 ? OMB + .1 : 1);
    L.face([[-a, -.4, b], [a, -.4, b], [a, h, b], [-a, h, b]], mur); L.face([[a, -.4, -b], [-a, -.4, -b], [-a, h, -b], [a, h, -b]], mur);
    L.face([[a, -.4, b], [a, -.4, -b], [a, h, -b], [a, h + ht, 0], [a, h, b]], mur); L.face([[-a, -.4, -b], [-a, -.4, b], [-a, h, b], [-a, h + ht, 0], [-a, h, -b]], mur);
    L.mat = UNI; L.boite(0, -.02, 0, lo + .07, .36, pr + .07, PIERRE, leger ? 'hbr' : 'hb'); if (fin) [[-a, b], [a, b]].forEach(q => L.boite(q[0], .55, q[1], .13, 1.1, .13, C('#c9bea4'), 'hb'));
    // toit : deux pans épais qui débordent ; le chaume est plus épais et s'arrondit
    const ep = chaume ? .17 : .07, d = .2, e = .17, A = a + e, yb = h - d * pente, dz = b + d, rg = fin ? 1 : 0; L.genre = TOIT; L.ancre = [0, h + ht * .5, 0]; L.mat = chaume ? CHAUME : TUILE;
    const fo = mulC(to, .62), vv = Math.hypot(dz, ht + d * pente);
    [1, -1].forEach(s => {
      const P = (u, y, w) => [u * s, y, w * s], mi = chaume && fin ? .09 : 0; // le chaume bombe un peu à mi-pente
      const bas = yb + ep, haut = h + ht + ep, my = (bas + haut) / 2 + mi, mz = dz / 2 + mi * .6;
      if (mi) { L.face([P(-A, bas, dz), P(A, bas, dz), P(A, my, mz), P(-A, my, mz)], to, [[-A, 0], [A, 0], [A, vv / 2], [-A, vv / 2]]); L.face([P(-A, my, mz), P(A, my, mz), P(A, haut, 0), P(-A, haut, 0)], to, [[-A, vv / 2], [A, vv / 2], [A, vv], [-A, vv]]); }
      else L.face([P(-A, bas, dz), P(A, bas, dz), P(A, haut, 0), P(-A, haut, 0)], to, [[-A, 0], [A, 0], [A, vv], [-A, vv]]);
      const q = L.mat; L.mat = UNI; if (!leger || s > 0) L.face([P(A, yb, dz), P(-A, yb, dz), P(-A, h + ht, 0), P(A, h + ht, 0)], mulC(to, .4)); // dessous, vu sous le débord
      L.face([P(-A, yb, dz), P(A, yb, dz), P(A, bas, dz), P(-A, bas, dz)], fo); // rive basse
      L.face([P(A, yb, dz), P(A, h + ht, 0), P(A, haut, 0), P(A, bas, dz)], fo); L.face([P(-A, h + ht, 0), P(-A, yb, dz), P(-A, bas, dz), P(-A, haut, 0)], fo); L.mat = q; // rives des pignons
    });
    L.mat = UNI; L.boite(0, h + ht + ep + .01, 0, 2 * A, .09, chaume ? .24 : .14, chaume ? mulC(to, .82) : mulC(to, 1.12), 'b');
    // cheminée
    const cx = (i % 2 ? -1 : 1) * a * .58, cy = h + ht + ep; L.boite(cx, cy + .08, 0, .3, .66, .3, mulC(PIERRE, 1.12), 'b'); if (!leger) L.boite(cx, cy + .44, 0, .37, .07, .37, PIERRE2, rg ? '' : 'b');
    const f = L.f, foyer = { niv, x: f.x + cx * f.c, y: f.y + cy + .5, z: f.z - cx * f.s, g };
    // porte et fenêtres : posées juste devant le mur
    L.genre = MUR; L.ancre = null; const o = .015, px = (i % 3 - 1) * a * .34;
    const pan = (cote, u, y, w, hh, col, mat, av) => { // panneau plaqué : cote 0 façade, 1 arrière, 2 pignon droit, 3 pignon gauche
      L.mat = mat; const k = b + (av || o), l = a + (av || o), q = [[u - w / 2, y - hh / 2], [u + w / 2, y - hh / 2], [u + w / 2, y + hh / 2], [u - w / 2, y + hh / 2]];
      L.face(q.map(s => cote === 0 ? [s[0], s[1], k] : cote === 1 ? [-s[0], s[1], -k] : cote === 2 ? [l, s[1], -s[0]] : [-l, s[1], s[0]]), col, mat === FENETRE ? [[0, 0], [1, 0], [1, 1], [0, 1]] : null);
    };
    pan(0, px, .42, .52, .92, CLAIR, UNI, .01); pan(0, px, .4, .4, .84, vo, PLANCHES, .02);
    const fen = (cote, u, y) => { pan(cote, u, y, .4, .46, CLAIR, UNI, .01); pan(cote, u, y, .31, .37, VITRE, FENETRE, .02); if (fin || cote === 0) [-1, 1].forEach(s => pan(cote, u + s * .29, y, .17, .44, vo, PLANCHES, .024)); };
    [-.66, .66].forEach(k => { const u = k * a; if (Math.abs(u - px) > .62) fen(0, u, .68); }); if (px && fin) fen(0, -px * .6, .68);
    fen(2, 0, .7); if (!leger) fen(3, 0, .7); if (fin) { pan(2, 0, h + ht * .36, .24, .26, VITRE, FENETRE, .02); fen(1, -a * .4, .7); }
    if (app) { // appentis contre un pignon, et son tas de bûches
      const w = .85, x0 = a, x1 = a + w, zz = b * .78, y0 = h * .98, y1 = h * .62; L.genre = MUR; L.mat = PLANCHES;
      L.face([[x1, -.3, zz], [x1, -.3, -zz], [x1, y1, -zz], [x1, y1, zz]], BOIS); L.face([[x1, -.3, -zz], [x0, -.3, -zz], [x0, y0, -zz], [x1, y1, -zz]], BOIS);
      L.genre = TOIT; L.ancre = [a + w / 2, h * .8, 0]; L.mat = TUILE; L.face([[x1 + .14, y1 - .02, zz + .12], [x1 + .14, y1 - .02, -zz - .12], [x0, y0 + .08, -zz - .12], [x0, y0 + .08, zz + .12]], mulC(C(TUILES[(i + 1) % 3]), .95), [[0, 0], [2 * zz, 0], [2 * zz, .9], [0, .9]]);
      L.genre = PETIT; L.ancre = null; L.mat = PLANCHES; L.boite(a + w * .5, .22, zz * .2, w * .7, .5, zz * .9, CLAIR, 'b');
    }
    // échafaudage : perches et planchers, le temps du chantier
    return { foyer, h, ht, pied: { x, z, r: Math.hypot(a, b) }, porte: [f.x + px * f.c + (b + .42) * f.s, f.z - px * f.s + (b + .42) * f.c] };
  }
  function echafaudage(L, m, ordre) {
    const [niv, x, z, ry, lo, pr] = m, a = lo / 2 + .3, b = pr / 2 + .34, H = 1.95; L.objet(niv, x, z, ry, ordre, 0); L.genre = ECHAF;
    [[-a, b], [0, b], [a, b], [a, -b], [-a, -b]].forEach(p => L.boite(p[0], H / 2 - .1, p[1], .07, H + .2, .07, CLAIR, 'b'));
    [.75, 1.5].forEach(y => { L.boite(0, y, b, 2 * a + .3, .05, .3, CLAIR); L.boite(a, y, 0, .3, .05, 2 * b, CLAIR); }); L.boite(-a * .4, .8, b + .25, .05, 1.8, .05, BOIS, 'hb'); L.boite(-a * .4 + .3, .8, b + .25, .05, 1.8, .05, BOIS, 'hb');
    L.boite(a + .9, .16, b, .7, .4, .5, PIERRE, 'b'); L.boite(-a - .7, .1, b + .1, 1.1, .24, .4, BOIS, 'b'); // pierres et poutres en attente
  }
  function grange(L, m, fin, ordre) {
    const [niv, x, z, ry, lo, pr] = m, h = 1.55, a = lo / 2, b = pr / 2, pe = 1, ht = b * pe, to = C(CHAUMES[1]), bo = C('#9a7550'); L.objet(niv, x, z, ry, ordre, .5);
    L.genre = MUR; L.mat = PLANCHES; L.face([[-a, .3, b], [a, .3, b], [a, h, b], [-a, h, b]], bo); L.face([[a, .3, -b], [-a, .3, -b], [-a, h, -b], [a, h, -b]], bo);
    L.face([[a, .3, b], [a, .3, -b], [a, h, -b], [a, h + ht, 0], [a, h, b]], bo); L.face([[-a, .3, -b], [-a, .3, b], [-a, h, b], [-a, h + ht, 0], [-a, h, -b]], bo);
    L.mat = UNI; L.boite(0, .05, 0, lo + .08, .7, pr + .08, PIERRE, 'b');
    const A = a + .22, d = .26, yb = h - d * pe, dz = b + d, ep = .18, vv = Math.hypot(dz, ht + d); L.genre = TOIT; L.ancre = [0, h + ht / 2, 0];
    [1, -1].forEach(s => { const P = (u, y, w) => [u * s, y, w * s], q = mulC(to, .62); L.mat = CHAUME; L.face([P(-A, yb + ep, dz), P(A, yb + ep, dz), P(A, h + ht + ep, 0), P(-A, h + ht + ep, 0)], to, [[-A, 0], [A, 0], [A, vv], [-A, vv]]); L.mat = UNI; L.face([P(A, yb, dz), P(-A, yb, dz), P(-A, h + ht, 0), P(A, h + ht, 0)], mulC(to, .4)); L.face([P(-A, yb, dz), P(A, yb, dz), P(A, yb + ep, dz), P(-A, yb + ep, dz)], q); L.face([P(A, yb, dz), P(A, h + ht, 0), P(A, h + ht + ep, 0), P(A, yb + ep, dz)], q); L.face([P(-A, h + ht, 0), P(-A, yb, dz), P(-A, yb + ep, dz), P(-A, h + ht + ep, 0)], q); });
    L.boite(0, h + ht + ep, 0, 2 * A, .1, .28, mulC(to, .8), 'b');
    L.genre = MUR; L.ancre = null; L.mat = UNI; L.face([[-.62, .02, b + .06], [.62, .02, b + .06], [.62, 1.32, b + .06], [-.62, 1.32, b + .06]], C('#2f261d')); // porte charretière ouverte
    L.mat = PLANCHES; [-1, 1].forEach(s => L.face(s < 0 ? [[-1.22, .02, b + .1], [-.64, .02, b + .1], [-.64, 1.32, b + .1], [-1.22, 1.32, b + .1]] : [[.64, .02, b + .1], [1.22, .02, b + .1], [1.22, 1.32, b + .1], [.64, 1.32, b + .1]], BOIS2));
    L.mat = CHAUME; L.genre = PETIT; L.boite(.1, .3, b - .1, .9, .55, .5, C('#d9b866'), 'br'); if (fin) L.fut(a + .75, 0, .3, .55, .02, 1.15, 6, C('#cdaa5c')); // foin dedans, meule dehors
    return { pied: { x, z, r: Math.hypot(a, b) } };
  }
  function puits(L, m, fin) {
    const [niv, x, z] = m, n = fin ? 8 : 6; L.objet(niv, x, z, .3, .5, 0); L.fut(0, -.2, 0, .5, .48, .72, n, p => p[1] < 0 ? PIERRE2 : PIERRE); L.genre = PETIT;
    for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 1) / n * TAU, p = (a, r) => [Math.cos(a) * r, .52, Math.sin(a) * r]; L.face([p(t, .33), p(u, .33), p(u, .48), p(t, .48)].reverse(), mulC(PIERRE, 1.15)); }
    { const q = []; for (let i = n - 1; i >= 0; i--) q.push([Math.cos(i / n * TAU) * .34, .36, Math.sin(i / n * TAU) * .34]); L.face(q, C('#22303a')); }
    [-1, 1].forEach(s => L.boite(s * .44, .9, 0, .08, 1, .08, BOIS, 'hb')); L.boite(0, 1.12, 0, .8, .07, .07, BOIS2, 'gd'); L.boite(.06, .78, 0, .16, .17, .16, BOIS);
    L.mat = TUILE; [1, -1].forEach(s => { const P = (u, y, w) => [u * s, y, w * s]; L.face([P(-.62, 1.3, .44), P(.62, 1.3, .44), P(.62, 1.66, 0), P(-.62, 1.66, 0)], C(TUILES[0]), [[0, 0], [1.2, 0], [1.2, .56], [0, .56]]); L.mat = UNI; L.face([P(.62, 1.3, .44), P(-.62, 1.3, .44), P(-.62, 1.64, 0), P(.62, 1.64, 0)], BOIS2); L.mat = TUILE; });
  }
  function four(L, m) {
    const [niv, x, z, ry] = m; L.objet(niv, x, z, ry, .6, .3); L.genre = MUR; L.mat = ENDUIT; L.boite(0, .35, 0, 1.3, 1.1, 1.2, C(ENDUITS[1]), 'hb'); L.mat = UNI; L.boite(0, .02, 0, 1.36, .4, 1.26, PIERRE, 'hb');
    L.genre = TOIT; L.ancre = [0, 1, 0]; L.mat = TUILE; [1, -1].forEach(s => { const P = (u, y, w) => [u * s, y, w * s]; L.face([P(-.8, .8, .78), P(.8, .8, .78), P(.8, 1.42, 0), P(-.8, 1.42, 0)], C(TUILES[1]), [[0, 0], [1.6, 0], [1.6, 1], [0, 1]]); });
    L.mat = ENDUIT; L.genre = MUR; [1, -1].forEach(s => L.face(s > 0 ? [[.65, .9, .6], [.65, .9, -.6], [.65, 1.38, 0]] : [[-.65, .9, -.6], [-.65, .9, .6], [-.65, 1.38, 0]], C(ENDUITS[1])));
    L.mat = UNI; L.boite(0, 1.36, -.1, .28, .7, .28, PIERRE, 'b'); L.face([[-.22, .42, .612], [.22, .42, .612], [.16, .74, .612], [-.16, .74, .612]], C('#241c16')); L.mat = PLANCHES; L.boite(-1.1, .2, .2, .7, .5, .6, CLAIR, 'b');
  }
  function potager(L, m, i, fin) {
    const [niv, x, z, ry, lo, pr] = m, a = lo / 2, b = pr / 2, r = RNG(71 + i), V = [C('#4a7330'), C('#5f8a38'), C('#3c6338'), C('#76883d')]; L.objet(niv, x, z, ry, .35 + i * .1, r()); L.mat = LEGUME;
    const nr = Math.max(2, Math.round(pr / .5)), pas = fin ? .42 : .8;
    for (let j = 0; j < nr; j++) { const zz = -b + (j + .5) * pr / nr, col = V[(j + i) % 4]; for (let u = -a + .22; u < a - .1; u += pas) { const s = .13 + r() * .06, cx = u + r() * .05; L.ancre = [cx, 0, zz]; L.f.o = .3 + .5 * r(); L.fut(cx, -.02, zz, s, j % 2 ? .02 : s * .45, s * (j % 2 ? 1.9 : 1.25), fin ? 5 : 4, p => mulC(col, p[1] < .05 ? .6 : 1.12), !(j % 2), r()); } }
    // palis bas sur trois côtés
    L.mat = UNI; L.ancre = null; L.f.o = .4; const pi = fin ? .44 : .9, P = []; for (let u = -a; u <= a + .01; u += (2 * a) / Math.round(2 * a / pi)) P.push([u, -b - .12]); for (let w = -b + pi; w < b; w += pi) P.push([a + .12, w], [-a - .12, w]);
    P.forEach(p => { L.boite(p[0], .17, p[1], .06, .46, .035, CLAIR, 'b' + (fin ? '' : 'r')); }); L.boite(0, .26, -b - .12, 2 * a, .04, .025, BOIS, 'gdb'); [-1, 1].forEach(s => L.boite(s * (a + .12), .26, 0, .025, .04, 2 * b, BOIS, 'vrb'));
  }
  function linge(L, niv, x, z, ry, n) {
    L.objet(niv, x, z, ry, .8, 0); const d = n * .32; [-d, d].forEach(u => L.boite(u, .5, 0, .05, 1.1, .05, BOIS, 'b')); L.boite(0, .98, 0, 2 * d, .018, .018, C('#e8dcc0'), 'gd'); L.mat = LINGE;
    const K = ['#f3eee0', '#e9e2d0', '#b9c7cc', '#f3eee0', '#d8b9a0']; for (let i = 0; i < n; i++) { const u = -d + (i + .5) * 2 * d / n, w = .2, h = .36 + (i % 2) * .12, q = [[u - w, .97 - h, 0], [u + w, .97 - h, 0], [u + w, .97, 0], [u - w, .97, 0]], uv = [[i, 1], [i + .5, 1], [i + .5, 0], [i, 0]]; L.face(q, C(K[i % 5]), uv); L.face(q.slice().reverse(), C(K[i % 5]), uv.slice().reverse()); }
  }
  function charrette(L, niv, x, z, ry, fin) {
    L.objet(niv, x, z, ry, .7, 0); const n = fin ? 10 : 6; L.mat = PLANCHES; L.boite(0, .44, 0, 1.25, .06, .72, CLAIR); [-1, 1].forEach(s => L.boite(0, .58, s * .35, 1.25, .22, .04, BOIS, 'b')); L.boite(-.61, .58, 0, .04, .22, .7, BOIS, 'b'); L.mat = UNI;
    [-1, 1].forEach(s => { L.boite(1.05, .38, s * .22, 1, .05, .05, BOIS2, 'g'); const P = (t, r, e) => [-.05 + Math.cos(t) * r, .33 + Math.sin(t) * r, s * (.42 + e)]; for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 1) / n * TAU, q = [P(t, .24, .03), P(t, .33, .03), P(u, .33, .03), P(u, .24, .03)]; L.face(s > 0 ? q : q.slice().reverse(), BOIS2); const w = [P(t, .33, .03), P(t, .33, -.03), P(u, .33, -.03), P(u, .33, .03)]; L.face(s > 0 ? w : w.slice().reverse(), BOIS2); } [0, 1.05].forEach(t => { const c = Math.cos(t), v = Math.sin(t), q = [[-.05 - c * .26 + v * .03, .33 - v * .26 - c * .03, s * .44], [-.05 + c * .26 + v * .03, .33 + v * .26 - c * .03, s * .44], [-.05 + c * .26 - v * .03, .33 + v * .26 + c * .03, s * .44], [-.05 - c * .26 - v * .03, .33 - v * .26 + c * .03, s * .44]]; L.face(s > 0 ? q : q.slice().reverse(), BOIS); }); });
    L.mat = CHAUME; L.fut(-.05, .46, 0, .5, .22, .42, 6, C('#d6b45f'), true); // chargement de foin
  }

  // =====================================================================
  //  MATÉRIAUX
  // =====================================================================
  const U = { uSc: { value: new T.Vector4() }, uP: { value: new Float32Array(NIV + 1) }, uVie: { value: 1 }, uSom: { value: 0 }, uTemps: G.u.uTemps, uNuit: G.u.uNuit, uVent: G.u.uVent };
  const V_BATI = `attribute vec4 aBase; attribute vec4 aX; uniform float uP[ ${NIV + 1} ]; uniform float uTemps; uniform vec2 uVent;
    vec3 batir( vec3 p ){
      float a = uP[ int( aX.x + .5 ) ]; if ( a <= 0. ) return aBase.xyz - vec3( 0., 3., 0. );
      float k = clamp( a * 1.6 - aBase.w * .6, 0., 1. ), s; vec3 d = p - aBase.xyz;
      if ( aX.y < .5 ) { s = smoothstep( .04, .55, k ); return aBase.xyz + vec3( d.x, d.y * s - ( 1. - s ) * .5, d.z ); }
      if ( aX.y < 1.5 ) { s = smoothstep( .5, .82, k ); return s <= 0. ? aBase.xyz - vec3( 0., 5., 0. ) : aBase.xyz + d * mix( .25, 1., s ) + vec3( 0., ( 1. - s ) * 1.5, 0. ); }
      if ( aX.y < 2.5 ) { s = smoothstep( .6, 1., k ); return aBase.xyz + d * s * ( 1. + .35 * sin( s * 3.1416 ) ) - vec3( 0., ( 1. - s ) * .1, 0. ); }
      s = smoothstep( 0., .14, k ) * ( 1. - smoothstep( .84, .98, k ) ); return aBase.xyz + vec3( d.x, d.y * s - ( 1. - s ) * .6, d.z );
    }`;
  const P_BATI = 'transformed = batir( transformed ); if ( aX.z > 6.5 ) { float w = uv.y * ( .09 + .06 * sin( uTemps * 2.3 + uv.x * 1.7 ) ); transformed.xz += uVent * w; }';
  let mats = null;
  function materiaux() {
    if (mats) return mats;
    const bati = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .45 });
    bati.onBeforeCompile = sh => {
      for (const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = V_BATI + '\nvarying vec4 vH; varying float vG;\n#ifdef SCENE\n varying float vSx;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = vec4( uv, aX.z, aX.x ); vG = aX.w;\n#ifdef SCENE\n vSx = aBase.x;\n#endif\n' + P_BATI);
      sh.fragmentShader = `#ifdef SCENE
 varying float vSx; uniform vec4 uSc;
#endif
varying vec4 vH; varying float vG; uniform float uVie; uniform float uSom; uniform float uNuit; float luit;
        float hh( vec2 p ){ return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 4375.85 ); }
        ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        luit = 0.; { float pres = 1. - smoothstep( 26., 70., length( vViewPosition ) ), m = vH.z; vec2 q = vH.xy; vec3 c = diffuseColor.rgb;
          if ( m > .5 && m < 1.5 ) { vec2 t = q * vec2( 6.5, 6. ); t.x += .5 * mod( floor( t.y ), 2. ); vec2 f = fract( t ); float n = hh( floor( t ) + vG * 9. ); c *= .86 + n * .3 - pres * ( .34 * smoothstep( .3, 0., f.y ) + .14 * smoothstep( .16, 0., f.x ) ); }
          else if ( m > 1.5 && m < 2.5 ) { float n = hh( floor( q * vec2( 26., 3. ) ) ), r = sin( q.y * 13. + sin( q.x * 7. ) * .5 ); c *= .88 + .2 * n * pres + .08 * r * pres + .1 * sin( q.x * 2.3 + vG * 20. ) * sin( q.y * 3. ); }
          else if ( m > 2.5 && m < 3.5 ) { // vitre : croisillon ; volets tirés en sommeil ; lumière le soir, selon la vie du hameau
            float cr = max( smoothstep( .06, .03, abs( q.x - .5 ) ), smoothstep( .05, .025, abs( q.y - .5 ) ) ), g = hh( vec2( vG * 77., floor( vG * 13. ) ) ), clos = step( .22, g ) * smoothstep( .3, .7, uSom );
            c = mix( mix( c, c * 1.9 + vec3( .02, .03, .035 ), q.y * .6 ), vec3( .46, .36, .24 ), cr * .85 ); c = mix( c, vec3( .24, .17, .10 ) * ( .8 + .4 * step( .5, fract( q.x * 5. ) ) ), clos );
            luit = ( 1. - clos * .93 ) * ( 1. - cr * .6 ) * step( g, .35 + .65 * uVie ) * smoothstep( .3, .9, uNuit );
            #ifdef SCENE // mises en scène de validation (niveaux.js) : les fenêtres s'allument à l'est de uSc.y
              if ( uSc.x > .5 && uSc.x < 1.5 ) luit *= smoothstep( uSc.y, uSc.y + uSc.z, vSx );
            #endif
          }
          else if ( m > 3.5 && m < 4.5 ) { float t = q.x * 7.5, n = hh( vec2( floor( t ), vG * 31. ) ); c *= .86 + .28 * n - pres * .3 * smoothstep( .12, 0., fract( t ) ); }
          else if ( m > 4.5 && m < 5.5 ) c *= .94 + .1 * sin( q.x * 3.1 + vG * 40. ) * sin( q.y * 4.3 + vG * 17. ) + .05 * ( hh( floor( q * 14. ) ) - .5 ) * pres;
          else if ( m > 5.5 && m < 6.5 ) c = mix( c, dot( c, vec3( .4, .5, .1 ) ) * vec3( 1.25, 1.02, .62 ), max( uSom * .75, ( 1. - uVie ) * .55 ) );
          #ifdef SCENE // les rangs du potager verdissent à mesure que l'eau arrive
            if ( uSc.x > 1.5 && m > 5.5 && m < 6.5 ) c = mix( dot( c, vec3( .4, .5, .1 ) ) * vec3( 1.5, 1.12, .6 ), c * 1.12, smoothstep( uSc.y - uSc.z, uSc.y + uSc.z, vSx ) );
          #endif
          diffuseColor.rgb = c; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += luit * vec3( 2.9, 1.32, .36 );');
    };
    bati.customProgramCacheKey = () => 'hameau-bati'; G.saisons.enneiger(bati, 'bati', .85);
    const ombre = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    ombre.onBeforeCompile = sh => { for (const k in U) sh.uniforms[k] = U[k]; sh.vertexShader = V_BATI + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = batir( transformed );'); }; ombre.customProgramCacheKey = () => 'hameau-ombre';
    // chemins et cours : la terre battue du chemin de la parcelle, aux bords rongés par l'herbe
    const terre = new T.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, envMapIntensity: .35, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    terre.onBeforeCompile = sh => {
      sh.uniforms.uP = U.uP; sh.uniforms.uNuit = U.uNuit; sh.uniforms.uVie = U.uVie; sh.uniforms.uSom = U.uSom;
      sh.vertexShader = `attribute vec3 aS; uniform float uP[ ${NIV + 1} ]; varying vec3 vS; varying vec2 vQ;\n` + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat pn = uP[ int( aS.y + .5 ) ]; vS = vec3( aS.x * smoothstep( 0., .6, pn ), aS.z, pn ); vQ = position.xz; if ( pn <= 0. ) transformed.y -= 4.;');
      sh.fragmentShader = 'varying vec3 vS; varying vec2 vQ; uniform float uNuit; uniform float uVie; uniform float uSom;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          diffuseColor.a *= smoothstep( .28, .62, vS.x + ( mapTexelToLinear( texture2D( map, vUv * .31 ) ).r - .12 ) * 2.4 );
          float gal = smoothstep( .5, 1., vS.y ); if ( gal > 0. ) { vec2 g = vQ * 2.6; g.x += .5 * mod( floor( g.y ), 2. ); vec2 f = abs( fract( g ) - .5 ); float n = fract( sin( dot( floor( g ), vec2( 12.9, 78.2 ) ) ) * 437.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .30, .27, .21 ) * ( .8 + .45 * n ) * ( 1. - .45 * smoothstep( .36, .5, max( f.x, f.y ) ) ), gal * .85 ); }
        #endif`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( .34, .19, .075 ) * max( 0., - vS.y ) * uNuit * uVie * ( 1. - uSom * .85 );');
    };
    terre.customProgramCacheKey = () => 'hameau-terre';
    // habitants : la couleur du vêtement vient de l'exemplaire ; bras et jambes sont pliés dans le shader. aM = (pièce, hauteur du pivot, sens, part du vêtement)
    const V_GENS = `attribute vec4 aM; attribute vec4 iG;
      vec3 marcher( vec3 p ){ float a = 0.; if ( aM.x > .5 ) { float b = sin( iG.x ) * iG.y * aM.z; a = aM.x < 1.5 ? b * .62 : - b * .5 - iG.z * ( .95 + .35 * sin( iG.x * .8 ) ) * ( aM.z > 0. ? 1. : .8 ); }
        float c = cos( a ), s = sin( a ); p.y -= aM.y; p.xy = vec2( p.x * c - p.y * s, p.x * s + p.y * c ); p.y += aM.y;
        if ( aM.x < .5 || aM.x > 1.5 ) { float e = - iG.z * ( .34 + .1 * sin( iG.x * .8 ) ), ce = cos( e ), se = sin( e ), y = p.y - .3; p.xy = vec2( p.x * ce - y * se, p.x * se + y * ce + .3 ); }
        p.y += abs( sin( iG.x ) ) * iG.y * .022; return p; }`;
    const gens = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, envMapIntensity: .4 });
    gens.onBeforeCompile = sh => { sh.vertexShader = V_GENS + '\nattribute vec3 iR;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix( vec3( 1. ), iR, aM.w );').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = marcher( transformed );'); }; gens.customProgramCacheKey = () => 'hameau-gens';
    const gensO = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); gensO.onBeforeCompile = sh => { sh.vertexShader = V_GENS + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = marcher( transformed );'); }; gensO.customProgramCacheKey = () => 'hameau-gens-o';
    // fumée des cheminées et poussière du chantier : iF = place et graine, iK = (niveau, phase, genre)
    const fumee = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: Object.assign({ uF: { value: 0 } }, U),
      vertexShader: `attribute vec4 iF; attribute vec3 iK; uniform float uP[ ${NIV + 1} ]; uniform float uTemps; uniform float uF; uniform vec2 uVent; varying vec2 vQ; varying vec3 vA;
        void main(){ float a = uP[ int( iK.x + .5 ) ], pou = step( .5, iK.z ), vie = fract( uTemps * mix( .115, .5, pou ) * ( .85 + .3 * iF.w ) + iK.y );
          float k = mix( smoothstep( .96, 1., a ) * uF, smoothstep( 0., .06, a ) * ( 1. - smoothstep( .8, .97, a ) ), pou ); if ( k <= .01 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
          vec3 c = iF.xyz; float t = mix( .15 + vie * .8, .3 + vie * .9, pou ), g = iF.w * 40. + iK.y * 9.;
          c.y += mix( vie * 3.4, vie * .7, pou ); c.xz += uVent * vie * vie * mix( 1.5, .5, pou ) + vec2( sin( g + vie * 5. ), cos( g * 1.3 + vie * 4. ) ) * .12 * vie;
          vec4 m = viewMatrix * modelMatrix * vec4( c, 1. ); m.xy += position.xy * t; vQ = position.xy; vA = vec3( k * smoothstep( 0., .12, vie ) * pow( 1. - vie, 1.3 ), fract( g ), pou ); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float uNuit; varying vec2 vQ; varying vec3 vA; ${G.GLSL.BRUIT}
        void main(){ float r = length( vQ ); if ( r > 1. ) discard; float n = vn( vQ * 1.7 + vA.y * 30. ) * .7 + vn( vQ * 4. + vA.y * 11. ) * .3; float a = smoothstep( 1., .15, r + ( n - .5 ) * .7 ) * vA.x * mix( .8, .34, vA.z ); if ( a < .004 ) discard;
          vec3 c = mix( vec3( .74, .74, .76 ), vec3( .72, .60, .44 ), vA.z ) * ( .82 + .3 * ( vQ.y * .5 + .5 ) ); c = mix( c, c * vec3( .16, .2, .32 ), uNuit ); gl_FragColor = vec4( c, a );
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    return (mats = { bati, ombre, terre, gens, gensO, fumee });
  }

  // un habitant : tunique, tête, chapeau ou coiffe, bras et jambes ; regarde vers +x, pieds à y = 0, 0,78 de haut
  function habitant(fin) {
    const L = new Chantier(() => 0), A = []; L.objet(0, 0, 0, 0, 0, 0); const peau = C('#d3a27e'), blanc = [1, 1, 1], paille = C('#dcbf7c'), bas = C('#54483c');
    const p = (piece, piv, sens, tissu, f) => { const n = L.n; f(); for (let i = n; i < L.n; i++) A.push(piece, piv, sens, tissu); }, n = fin ? 6 : 5;
    p(0, 0, 0, 1, () => { L.fut(0, .2, 0, .135, .085, .37, n, q => q[1] < .3 ? [.86, .86, .86] : blanc, true); });
    p(0, 0, 0, 0, () => { L.fut(0, .57, 0, .06, .066, .12, 5, peau); if (!fin) { L.fut(0, .665, 0, .115, .03, .07, n, mulC(paille, .8)); return; } L.fut(0, .665, 0, .118, .06, .03, n, mulC(paille, .85)); L.fut(0, .69, 0, .064, .052, .062, 5, mulC(paille, .7), true); }); // chapeau à bord et calotte ronde
    [-1, 1].forEach(s => { p(1, .26, s, 0, () => L.boite(.01, .13, s * .055, .07, .27, .06, bas, 'hb')); p(2, .54, -s, 1, () => L.boite(0, .42, s * .118, .055, .25, .05, [.93, .93, .93], 'hb')); if (fin) p(2, .54, -s, 0, () => L.boite(.01, .28, s * .118, .05, .05, .05, peau, 'h')); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(L.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(L.C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(A, 4)); g.setIndex(L.I); return g;
  }
  const HABITS = ['#8d6a4e', '#6e7f8c', '#a5604a', '#7f8558', '#b79a6b', '#5f6b62', '#94747e', '#c7b48f'];

  // =====================================================================
  //  LE HAMEAU D'UN MONDE
  // =====================================================================
  // r : le monde de scene3.js (la parcelle) ; o : { qualite }. Tout ce qui est créé ici est rendu par liberer().
  G.hameau = function (r, o) {
    const g = r.geo, E = g.ech, W = g.W, DP = g.DP, OX = g.POND.x - 2.6 * E, OZ = DP + 5, sol = (x, z) => r.terrain.hauteur(x, z), M = materiaux(), grp = new T.Group(); grp.name = 'hameau'; r.grp.add(grp);
    let muet = false, fumeeS = null, plafond = NIV, Q = o.qualite, niveau = 0, bouge = false, vit = 1, som = 0, saison = 0, nuit = 0, froid = 0, im = {}, foyers = [], portes = [], fins = [], voulu = 0, montre = -1; const P = U.uP.value; P.fill(0); U.uVie.value = 1; U.uSom.value = 0;
    const lieux = L => L.map(m => { const q = m.slice(); q[1] += OX; q[2] += OZ; return q; }), MA = lieux(MAISONS), PO = lieux(POTAGERS), GR = lieux([GRANGE])[0], PU = lieux([PUITS])[0], FO = lieux([FOUR])[0], PL = lieux([PLACE])[0];
    const sortie = g.PATH[0], ND = {}; for (const k in NOEUDS) { const n = NOEUDS[k]; ND[k] = { niv: n[0], x: n[1] + OX, z: n[2] + OZ, travail: n[3] || 0, l: [] }; }
    ND.fr = { niv: 1, x: 16.2 + OX, z: DP + .6, travail: 0, l: [] }; ND.champ = { niv: 1, x: 15.6 + OX, z: DP - 1.7, travail: 1, l: [] };      // la friche
    ND.pr0 = { niv: 2, x: -8.55 + OX, z: DP + .4, travail: 0, l: [] }; ND.pre = { niv: 2, x: -8.7 + OX, z: DP - 1.8, travail: 1, l: [] }; // la prairie, entre deux maisons
    const lier = (a, b) => { ND[a].l.push(b); ND[b].l.push(a); }; LIENS.forEach(l => lier(l[0], l[1])); lier('t8', 'fr'); lier('fr', 'champ'); lier('t2', 'pr0'); lier('pr0', 'pre');
    // tracés des chemins : [niveau, points, largeur]
    const CHEM = [
      [1, [[sortie[0] - .6, sortie[1] - .5], [sortie[0] + .6, sortie[1] + 1.4], [sortie[0] - .6, DP + 1.8], [20.4 + OX, DP + 3.6], [15 + OX, OZ - .1], [8 + OX, OZ + .3], [2 + OX, OZ + .2], [-4 + OX, OZ + .7], [-7.6 + OX, OZ + .8]], 1.15],
      [2, [[-7 + OX, OZ + .8], [-10 + OX, OZ + .85], [-13 + OX, OZ + .9]], 1.05], [3, [[-12.6 + OX, OZ + .9], [-15 + OX, OZ + 1.3], [-18 + OX, OZ + 2.4]], .95],
      [5, [[-17.4 + OX, OZ + 2.3], [-20 + OX, OZ + 2.4], [-24 + OX, OZ + 1.5], [-28.5 + OX, OZ - .1], [-32.9 + OX, OZ - 1.8]], 1.05], // la route du port, que borde l'alignement
      [1, [[18.4 + OX, OZ - 1], [16.6 + OX, DP + 1.4], [15.8 + OX, DP - .8]], .6], [2, [[-8.9 + OX, OZ + .5], [-8.5 + OX, DP + 1.6], [-8.7 + OX, DP - .8]], .55]];
    for (const m of [[4, 'place', 'b1', 'b2'], [4, 't4', 'a1', 'a2'], [4, 'c1', 'c2'], [4, 'e1', 'e2'], [6, 'a2', 'a3'], [6, 'd1', 'd2'], [5, 'd1', 'g1', 'g2', 'g3']]) CHEM.push([m[0], m.slice(1).map(k => [ND[k].x, ND[k].z]), .62]);
    const courbe = pts => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(Math.max(4, Math.round(pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) / (Q ? 1.3 : 2.2))));

    // ----- ce que le hameau couvre au sol : les touffes du décor s'y effacent à partir du niveau rendu (0 : jamais) -----
    const cercles = MA.map(m => [m[0], m[1], m[2], Math.hypot(m[4], m[5]) / 2 + .15]).concat([[GR[0], GR[1], GR[2], 2.6], [PU[0], PU[1], PU[2], .9], [PL[0], PL[1], PL[2], 2.6], [FO[0], FO[1], FO[2], 1.2]], PO.map(m => [m[0], m[1], m[2], m[4] * .56]));
    let traces = null; const couvre = (x, z) => {
      if (Math.abs(x - OX) > 34 || z < DP - 4 || z > DP + 20) return 0; let n = 99; for (const c of cercles) if (c[0] < n && Math.hypot(c[1] - x, c[2] - z) < c[3]) n = c[0];
      traces = traces || CHEM.map(c => ({ n: c[0], l: c[2] * .5, p: courbe(c[1]).map(v => [v.x, v.z]) })); for (const t of traces) if (t.n < n && g.dLine(t.p, x, z) < t.l) n = t.n; return n > NIV ? 0 : n;
    };

    // ----- géométrie : rangée par niveau, les échafaudages à part ; on ne dessine que ce qui est là -----
    function construire() {
      detruire(); const fin = Q > 0, L = new Chantier(sol); foyers = []; portes = []; fins = [0];
      for (let n = 1; n <= NIV; n++) {
        const du = MA.filter(m => m[0] === n); du.forEach((m, k) => { const e = maison(L, m, MA.indexOf(m), fin, k / Math.max(1, du.length) * .75, !fin && n > 3); foyers.push(e.foyer); portes.push({ niv: n, x: e.porte[0], z: e.porte[1], i: MA.indexOf(m) }); });
        if (GR[0] === n) grange(L, GR, fin, .5); if (PU[0] === n) puits(L, PU, fin); if (FO[0] === n) four(L, FO); PO.forEach((m, i) => { if (m[0] === n) potager(L, m, i, fin); });
        if (n === 1) linge(L, 1, -3.9 + OX, -2.6 + OZ, .3, 4); if (n === 2) charrette(L, 2, 5.8 + OX, -.75 + OZ, -.25, fin); if (n === 3) linge(L, 3, 8 + OX, 3.2 + OZ, .7, 3);
        if (n === 3 && fin) { L.objet(3, PL[1] + 1.7, PL[2] - .3, .2, .8, 0); L.mat = PLANCHES; L.boite(0, .24, 0, .95, .06, .26, CLAIR); [-.36, .36].forEach(u => L.boite(u, .1, 0, .1, .26, .22, PIERRE, 'hb')); } // un banc sur la place
        fins.push(L.I.length);
      }
      ech = [L.I.length]; for (let n = 1; n <= NIV; n++) { const du = MA.filter(q => q[0] === n); du.forEach((m, k) => echafaudage(L, m, k / Math.max(1, du.length) * .75)); ech.push(L.I.length); }
      const gb = new T.BufferGeometry(), at = (n, a, k) => gb.setAttribute(n, new T.Float32BufferAttribute(a, k)); at('position', L.P, 3); at('normal', L.N, 3); at('uv', L.U, 2); at('color', L.C, 3); at('aBase', L.B, 4); at('aX', L.X, 4); tout = L.I; gb.setIndex(new T.BufferAttribute(new Uint16Array(tout.length), 1)); gb.index.setUsage(T.DynamicDrawUsage); cleI = '';
      gb.boundingSphere = new T.Sphere(new T.Vector3(OX, 1, OZ + 3), 32); im.bati = new T.Mesh(gb, M.bati); im.bati.castShadow = im.bati.receiveShadow = true; im.bati.customDepthMaterial = M.ombre; im.bati.layers.enable(2); grp.add(im.bati);
      // chemins, cours et place : aS = (force au milieu, niveau, pavage si positif, lueur des seuils la nuit si négatif)
      const R = { P: [], N: [], U: [], C: [], S: [], I: Array.from({ length: NIV + 1 }, () => []), n: 0 }, TX = G.textures(Q), tc = [1.5, 1.38, 1.17];
      const som_ = (x, z, f, n, pv, c) => { R.P.push(x, sol(x, z) + .035, z); R.N.push(0, 1, 0); R.U.push(x * .575, z * .575); R.C.push(c[0], c[1], c[2]); R.S.push(f, n, pv); return R.n++; };
      CHEM.forEach(c => { const V = courbe(c[1]); let av = null; V.forEach((v, i) => { const a = V[Math.max(0, i - 1)], b = V[Math.min(V.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, w = c[2] * .72 * (1 + .18 * Math.sin(i * 1.7)), bout = i === 0 && c !== CHEM[0] || i === V.length - 1 ? .25 : 1, q = [-1, 0, 1].map(k => som_(v.x + nx * w * k, v.z + nz * w * k, k ? 0 : bout, c[0], 0, tc)); if (av) for (let k = 0; k < 2; k++) R.I[c[0]].push(av[k], av[k + 1], q[k], q[k], av[k + 1], q[k + 1]); av = q; }); });
      const nap = (niv, x, z, rx, rz, ry, f, pv, col, n) => { const c = Math.cos(ry), s = Math.sin(ry), o0 = som_(x, z, f, niv, pv, col), A = []; for (const k of [.68, 1]) for (let i = 0; i < n; i++) { const t = i / n * TAU, e = k * (1 + (k < 1 ? 0 : .1 * Math.sin(t * 3 + x))), u = Math.cos(t) * rx * e, v = Math.sin(t) * rz * e; A.push(som_(x + u * c + v * s, z - u * s + v * c, k < 1 ? f : 0, niv, pv, col)); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; R.I[niv].push(o0, A[j], A[i], A[i], A[j], A[n + i], A[n + i], A[j], A[n + j]); } };
      const nn = fin ? 12 : 8; portes.forEach(p => { const m = MA[p.i]; nap(p.niv, p.x + Math.sin(m[3]) * .3, p.z + Math.cos(m[3]) * .3, 1.35, .85, m[3], .8, -1, tc, nn); });
      nap(GR[0], GR[1], GR[2] + 2.1, 2, 1.1, 0, .85, 0, tc, nn); PO.forEach(m => { // terre du potager : un rectangle franc
        const c = Math.cos(m[3]), s = Math.sin(m[3]), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => { const u = k[0] * (m[4] / 2 + .06), v = k[1] * (m[5] / 2 + .06); return som_(m[1] + u * c + v * s, m[2] - u * s + v * c, .9, m[0], 0, [.78, .66, .52]); }); R.I[m[0]].push(q[0], q[3], q[1], q[1], q[3], q[2]); });
      nap(PL[0], PL[1], PL[2], PL[3], PL[4], 0, 1, 1, [1.6, 1.5, 1.3], fin ? 18 : 10);
      const gs = new T.BufferGeometry(), as = (n, a, k) => gs.setAttribute(n, new T.Float32BufferAttribute(a, k)); as('position', R.P, 3); as('normal', R.N, 3); as('uv', R.U, 2); as('color', R.C, 3); as('aS', R.S, 3); finSol = [0]; { const I = []; for (let n = 1; n <= NIV; n++) { for (const i of R.I[n]) I.push(i); finSol.push(I.length); } gs.setIndex(I); } gs.boundingSphere = gb.boundingSphere;
      M.terre.map = TX.terre; im.sol = new T.Mesh(gs, M.terre); im.sol.receiveShadow = true; im.sol.renderOrder = 1; grp.add(im.sol);
      // habitants
      const gg = habitant(fin), nb = 20; iG = new T.InstancedBufferAttribute(new Float32Array(nb * 4), 4); iR = new T.InstancedBufferAttribute(new Float32Array(nb * 3), 3); iG.setUsage(T.DynamicDrawUsage); gg.setAttribute('iG', iG); gg.setAttribute('iR', iR); for (let i = 0; i < nb; i++) iR.setXYZ(i, ...C(HABITS[i % HABITS.length]));
      im.gens = new T.InstancedMesh(gg, M.gens, nb); im.gens.customDepthMaterial = M.gensO; im.gens.instanceMatrix.setUsage(T.DynamicDrawUsage); gg.boundingSphere = gb.boundingSphere; /* celle du hameau : la passe d'ombres, dont la caméra ne voit rien, ne les redessine pas à l'image */ im.gens.frustumCulled = true; im.gens.castShadow = im.gens.receiveShadow = true; im.gens.layers.enable(2); im.gens.count = 0; im.gens.visible = false; grp.add(im.gens);
      // fumée puis poussière : rien en qualité basse
      if (fin) {
        const F = [], K = [], par = Q === 2 ? 8 : 6; foyers.forEach(f => { for (let i = 0; i < par; i++) { F.push(f.x, f.y, f.z, f.g); K.push(f.niv, i / par, 0); } }); nFum = F.length / 4;
        MA.forEach((m, i) => { for (let k = 0; k < 5; k++) { const t = k / 5 * TAU + i; F.push(m[1] + Math.cos(t) * 1.7, sol(m[1], m[2]) + .1, m[2] + Math.sin(t) * 1.3, (i * .37 + k * .21) % 1); K.push(m[0], k / 5, 1); } }); nPou = F.length / 4;
        const gf = new T.InstancedBufferGeometry(); gf.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gf.setIndex([0, 1, 2, 1, 3, 2]); gf.setAttribute('iF', new T.InstancedBufferAttribute(new Float32Array(F), 4)); gf.setAttribute('iK', new T.InstancedBufferAttribute(new Float32Array(K), 3)); gf.instanceCount = nPou;
        im.fumee = new T.Mesh(gf, M.fumee); gf.boundingSphere = gb.boundingSphere; im.fumee.renderOrder = 7; im.fumee.visible = false; grp.add(im.fumee);
      }
      portees();
    }
    let tout = [], ech = [], cleI = '', finSol = [0], iG = null, iR = null, nFum = 0, nPou = 0;
    function detruire() { for (const k in im) { grp.remove(im[k]); im[k].geometry.dispose(); if (im[k].isInstancedMesh) im[k].dispose(); } im = {}; }
    // triangles dessinés : les niveaux présents, et les échafaudages des paliers en chantier
    function portees() {
      if (!im.bati) return; let h = 0, ch = false, cle = ''; for (let n = 1; n <= NIV; n++) { const x = P[n] <= 0 ? 0 : P[n] < 1 ? 1 : 2; cle += x; if (x) h = n; if (x === 1) ch = true; }
      if (cle !== cleI) { // l'index n'est réécrit qu'au début et à la fin d'un chantier
        cleI = cle; const x = im.bati.geometry.index; let k = fins[h]; for (let i = 0; i < k; i++) x.array[i] = tout[i];
        for (let n = 1; n <= NIV; n++) if (cle[n - 1] === '1') for (let i = ech[n - 1]; i < ech[n]; i++) x.array[k++] = tout[i]; x.needsUpdate = true; im.bati.geometry.setDrawRange(0, k);
      } im.sol.geometry.setDrawRange(0, finSol[h]); im.bati.visible = im.sol.visible = h > 0; if (im.fumee) { im.fumee.geometry.instanceCount = ch ? nPou : nFum; im.fumee.visible = ch || U_F().value > .01; }
      if (h !== montre) { montre = h; r.decor.hameau && r.decor.hameau(couvre, h, ARBRES.map(a => [a[0], a[1] + OX, a[2] + OZ, a[3], a[4]])); r.lodPos.set(1e9, 0, 0); }
    }
    const U_F = () => M.fumee.uniforms.uF;

    // ----- habitants : ils vont d'un seuil à l'autre, au puits, au potager, au bord des champs, et rentrent quand il le faut -----
    const rn = RNG(4177), GENS = [], _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _y = new T.Vector3(0, 1, 0);
    const nivOk = n => n <= NIV && P[n] >= 1, NB = [0, 4, 8, 12, 14, 16, 18];
    const seuil = i => portes[i % portes.length];
    function attache(p) { if (p.nd && ND[p.nd] && nivOk(ND[p.nd].niv)) return p.nd; let b = null, d = 1e9; for (const k in ND) { const n = ND[k]; if (!nivOk(n.niv) || n.travail) continue; const e = Math.hypot(n.x - p.x, n.z - p.z); if (e < d) { d = e; b = k; } } return b; } // nœud du chemin le plus proche d'un seuil
    // du seuil au chemin en faisant le tour de la maison quand la façade lui tourne le dos : un ou deux coins à contourner
    function tour(p, k) {
      const m = MA[p.i], a = m[4] / 2, b = m[5] / 2, c = Math.cos(m[3]), s = Math.sin(m[3]), n = ND[k], v = (n.x - m[1]) * s + (n.z - m[2]) * c; if (v > b) return [];
      let R = null, D = 1e9; for (const q of [-1, 1]) { const u = q * (a + (q > 0 && m[7] ? 1.35 : .55)), w = (y => [m[1] + u * c + y * s, m[2] - u * s + y * c]), L = [w(b + .5)]; if (v < b) L.push(w(-b - .3)); const f = L[L.length - 1], d = Math.abs(u) + Math.hypot(f[0] - n.x, f[1] - n.z); if (d < D) { D = d; R = L; } }
      return R; // du seuil vers le chemin
    }
    function route(a, b) { // plus court chemin sur le petit graphe des nœuds présents
      if (!a || !b) return []; const D = { [a]: 0 }, av = {}, F = [a]; while (F.length) { F.sort((x, y) => D[x] - D[y]); const n = F.shift(); if (n === b) break; for (const v of ND[n].l) { if (!nivOk(ND[v].niv)) continue; const d = D[n] + Math.hypot(ND[n].x - ND[v].x, ND[n].z - ND[v].z); if (D[v] == null || d < D[v]) { D[v] = d; av[v] = n; F.push(v); } } }
      if (D[b] == null) return []; const R = [b]; while (R[0] !== a) R.unshift(av[R[0]]); return R;
    }
    function aller(h, but) { // but : nœud, ou rang d'une maison
      const pt = typeof but === 'number' ? seuil(but) : null, R = route(h.nd, pt ? attache(pt) : but), L = R.map(k => [ND[k].x, ND[k].z]); if (h.po && ND[h.nd]) L.unshift(...tour(h.po, h.nd)); const k = pt && attache(pt); if (k) L.push(...tour(pt, k).reverse(), [pt.x, pt.z]); if (pt && (pt === h.po || !R.length)) L.length = 0; // plus de chemin (hameau défait) : il s'efface sur place
      h.ch = L; h.i = 0; h.nd = pt ? attache(pt) : but; h.et = 1; h.but = but; h.po = pt;
    }
    function buts() { const L = []; for (const k of ['pot', 'pu', 'champ', 'pre', 'place']) if (nivOk(ND[k].niv)) L.push(k, k); portes.forEach((p, i) => { if (nivOk(p.niv)) L.push(i); }); return L; }
    function combien() { // la nuit, l'hiver, un hameau affaibli ou en sommeil : moins de monde dehors
      const n = NB[Math.min(NIV, montre < 0 ? 0 : montre)] * (Q === 0 ? .6 : 1); let k = (.3 + .7 * vit) * (saison === 3 ? .6 : 1) * (1 - .85 * nuit); if (som > .5) k *= .12; return n && montre && nivOk(1) ? Math.max(nuit > .5 || som > .5 ? (som > .5 && nuit > .5 ? 0 : 1) : 2, Math.round(n * k)) : 0;
    }
    function peupler(net) {
      const n = combien(); if (!portes.length) return;
      for (let i = GENS.length; i < n && i < 20; i++) { const dispo = portes.map((p, k) => nivOk(p.niv) ? k : -1).filter(k => k >= 0), m = dispo[i % dispo.length]; if (m == null) return; const s = seuil(m), h = { m, po: s, x: s.x, z: s.z, cap: 0, nd: attache(s), ch: [], i: 0, et: 0, t: .4 + i * .9 + rn() * 2, k: 0, but: null, ph: rn() * 6, am: 0, tr: 0, v: .5 + rn() * .16, ec: (rn() - .5) * .5, ta: .92 + rn() * .16, rentre: false }; GENS.push(h);
        if (net || G.RM) { const L = buts(), b = L[Math.floor(rn() * L.length)]; aller(h, b); if (h.ch.length) { const j = (i * 7 + 3) % h.ch.length, e = h.ch[j], q = h.ch[Math.max(0, j - 1)], f = (i * .37) % 1; h.x = lerp(q[0], e[0], f); h.z = lerp(q[1], e[1], f); h.i = j; h.cap = Math.atan2(-(e[1] - q[1]), e[0] - q[0]) || 0; } h.k = 1; if (G.RM) { h.am = .7; h.x += Math.sin(h.cap) * h.ec; h.z += Math.cos(h.cap) * h.ec; } } }
      GENS.forEach((h, i) => { const re = i >= n; if (re && !h.rentre) { h.rentre = true; if (G.RM || net) h.k = 0; else aller(h, h.m); } else if (!re && h.rentre) { h.rentre = false; if (G.RM) h.k = 1; } });
      if (net || G.RM) for (let i = GENS.length - 1; i >= 0; i--) if (GENS[i].rentre && GENS[i].k <= 0) GENS.splice(i, 1);
    }
    function vivre(h, dt) {
      h.am += ((h.et === 1 ? 1 : 0) - h.am) * Math.min(1, dt * 5); const trav = h.et === 0 && !h.rentre && typeof h.but === 'string' && ND[h.but].travail ? 1 : 0; h.tr += (trav - h.tr) * Math.min(1, dt * 3);
      h.k = clamp(h.k + (h.rentre && h.et === 0 ? -dt * 2 : dt * 2), 0, 1);
      if (h.et === 0) { h.ph += dt * 2.6 * h.tr; h.t -= dt; if (h.t <= 0 && !h.rentre) { const L = buts(); if (L.length) aller(h, L[Math.floor(rn() * L.length)]); h.t = 1; } return; }
      const c = h.ch[h.i]; if (!c) { h.et = 0; h.t = 3 + rn() * 7; return; }
      const der = h.i === h.ch.length - 1, tx = c[0] + (der ? h.ec * .5 : h.ec), tz = c[1] + (der ? h.ec * .5 : h.ec * .7), dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz), v = h.v * (som > .5 ? .75 : 1) * dt;
      let e = Math.atan2(-dz, dx) - h.cap; while (e > PI) e -= TAU; while (e < -PI) e += TAU; h.cap += e * Math.min(1, dt * 6);
      if (d < v + .05) h.i++; else { h.x += dx / d * v; h.z += dz / d * v; } h.ph += v * 11.5;
    }
    function poserGens() {
      let n = 0; const A = iG.array; for (const h of GENS) { if (h.k <= .02) continue; const k = h.ta * (.4 + .6 * h.k) * 1.06; _m.compose(_p.set(h.x, sol(h.x, h.z) + .02, h.z), _q.setFromAxisAngle(_y, h.cap), _s.set(k, k * h.k, k)); im.gens.setMatrixAt(n, _m); A.set([h.ph, h.am, h.tr, 0], n * 4); n++; }
      im.gens.count = n; im.gens.visible = n > 0 && !muet; im.gens.instanceMatrix.needsUpdate = iG.needsUpdate = true;
    }

    // ----- état demandé -----
    const FROID = [.2, 0, .5, 1];
    function definir(e, net) {
      net = net || G.RM; niveau = e.niveau; saison = e.saison; vit = e.vitalite; voulu = e.sommeil ? 1 : 0; nuit = e.nuit; if (!im.bati) construire();
      if (net) { for (let n = 1; n <= NIV; n++) P[n] = n <= niveau ? 1 : 0; som = voulu; U.uSom.value = som; U.uVie.value = vit; froid = foyer(); U_F().value = froid; GENS.length = 0; portees(); peupler(true); poserGens(); } else bouge = true;
    }
    const foyer = () => clamp(FROID[saison] + (saison === 1 ? 0 : .25 * nuit), 0, 1) * (.35 + .65 * vit) * (voulu ? .18 : 1);
    construire();
    return {
      definir, niveau: () => niveau, vide: () => { for (let n = 1; n <= NIV; n++) if (P[n] > 0) return false; return niveau === 0; },
      sphere: { x: OX + 2, y: 1, z: OZ + 2, r: 28 },
      // avance d'une image ; vrai UNIQUEMENT pendant un chantier. n : nuit (0 à 1) du ciel
      maj(dt, n) {
        nuit = n; let ch = false; if (!im.bati) return false; const RM = G.RM;
        for (let i = 1; i <= NIV; i++) { const c = i <= Math.min(niveau, plafond) ? 1 : 0; if (P[i] === c) continue; ch = true; P[i] = RM ? c : c ? Math.min(1, P[i] + dt / BATIR) : Math.max(0, P[i] - dt / DEFAIRE); }
        if (ch || bouge) { portees(); bouge = false; }
        const k = RM ? 1 : Math.min(1, dt * .7); som += (voulu - som) * k; if (Math.abs(voulu - som) < .003) som = voulu; U.uSom.value = som; U.uVie.value += (vit - U.uVie.value) * k; froid += (foyer() - froid) * k; U_F().value = fumeeS == null ? froid : fumeeS;
        if (im.fumee && !ch) im.fumee.visible = U_F().value > .02;
        if (RM) { if (GENS.length !== combien()) { GENS.length = 0; peupler(true); poserGens(); } return ch; }
        peupler(false); for (let i = GENS.length - 1; i >= 0; i--) { const h = GENS[i]; vivre(h, dt); if (h.rentre && h.k <= 0 && h.et === 0) GENS.splice(i, 1); } poserGens();
        return ch;
      },
      qualite(q) { if (q === Q || (q > 0 && Q > 0)) { Q = q; return; } Q = q; construire(); GENS.length = 0; peupler(true); poserGens(); },
      visible(v) { grp.visible = v; }, etat: () => ({ niveau, paliers: Array.from(P).slice(1), habitants: GENS.length, dehors: im.gens ? im.gens.count : 0, fumee: +froid.toFixed(2), sommeil: +som.toFixed(2), vitalite: vit, triangles: { bati: im.bati.geometry.drawRange.count / 3, sol: im.sol.geometry.drawRange.count / 3, habitant: im.gens.geometry.index.count / 3 } }),
      // mise en scène (niveaux.js) : { niveau : le village est montré à ce niveau au plus, muet : ses habitants s'effacent, fumee : 0 à 1 } ; null rend tout
      scene(e) { plafond = e && e.niveau || NIV; if (im.bati) { for (let n = 1; n <= NIV; n++) P[n] = n <= Math.min(niveau, plafond) ? 1 : 0; portees(); } muet = !!(e && e.muet); fumeeS = e && e.fumee != null ? e.fumee : null; if (im.gens) im.gens.visible = im.gens.count > 0 && !muet; U_F().value = fumeeS == null ? froid : fumeeS; if (im.fumee) im.fumee.visible = U_F().value > .02; },
      plan: { ox: OX, oz: OZ, maisons: MA, puits: PU, four: FO, place: PL, grange: GR, potagers: PO, chemins: CHEM, portes: () => portes, foyers: () => foyers },
      essai: { liens: LIENS, route, maisons: MA, noeuds: ND, attache: p => attache(p), tour, portes: () => portes, gens: GENS, grange: GR },
      liberer() { detruire(); r.grp.remove(grp); P.fill(0); if (r.decor.hameau) r.decor.hameau(null, 0, []); }
    };
  };
  // ce que les ouvrages et les mises en scène réemploient : pièces, matières, habitant, palette (ouvrages.js, niveaux.js)
  G.hameau.outils = { Chantier, maison, materiaux, habitant, U, HABITS, ENDUITS, TUILES, CHAUMES, VOLETS, PIERRE, PIERRE2, BOIS, BOIS2, CLAIR, VITRE, BATIR, DEFAIRE };
})();
