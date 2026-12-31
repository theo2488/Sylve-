// Sylve, moteur 3D : les pratiques agricoles du bocage (bois de haie), de la forêt (bois) et de la ripisylve (bois de rive).
// La méthode se lit d'abord dans la taille des arbres et arbustes déjà là : un pied coupé devient un rejet, il n'est ni retiré ni déplacé. S'y ajoutent
// le sol peint dans le pixel (une texture par monde), l'herbe de fond, UN maillage d'objets pour les trois milieux, des houppiers instanciés
// (modèles de la flore) et, le temps d'un geste, un engin. Même contrat que agraire.js ; détails dans docs/moteur.md, « Bois ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.effets) return;
  const { RNG, clamp, lisse, lerp, C, mixC, mulC, variante } = G.outils, K = G.effets, { Lot } = K, PI = Math.PI, TAU = PI * 2, WATER_Y = G.WATER_Y;
  const MIL = ['bocage', 'foret', 'ripisylve'], METHODES = ['trad', 'int', 'agro'];
  const AMEN = { bocage: ['talus'], foret: ['couloirs', 'boismort'], ripisylve: ['seuil'] }; // talus : haie sur talus ; seuil : seuil effacé (clés des fiches)
  const GESTES = { bocage: ['coupe', 'plessage'], foret: ['coupe', 'plantation'], ripisylve: ['coupe', 'effacement'] };
  const PLEIN = .77;                            // part travaillée la plus grande : plus d'un cinquième du milieu reste libre
  const hz = (x, z, q) => { const v = Math.sin(x * 127.1 + z * 311.7 + q * 74.7) * 43758.5453; return v - Math.floor(v); };

  // =====================================================================
  //  CE QUE DEVIENT UN LIEU : sol, herbe de fond
  // =====================================================================
  // sol : couleur, a : son opacité ; herbe : couleur, mh : part prise à cette couleur ; h, l : hauteur et largeur (multiplient) ; d : part des touffes gardées
  const lieu = (sol, a, herbe, mh, h, l, d) => ({ sol: C(sol), a, herbe: C(herbe), mh, h, l, d });
  const LX = {
    libre: null,
    coupe: lieu('#80694f', .6, '#a99a58', .4, .6, .9, .5),       // sol d'une coupe : herbe éparse
    nu: lieu('#7a6148', .95, '#a08a58', .6, .5, .8, .13),       // talus ou parterre mis à nu
    repousse: lieu('#7d7a48', .7, '#93ad4c', .5, .75, 1, .6),
    orniere: lieu('#4d3d2e', .95, '#a08a58', .6, .4, .7, .02),
    couloir: lieu('#6b5440', .9, '#8d8a4c', .5, .45, .8, .15),
    litiere: lieu('#6a4a32', .35, '#5f8f3a', 0, 1, 1, 1),
    tapis: lieu('#6f9440', .75, '#86b84a', .7, .62, 1.1, 1)     // herbe entretenue sous les peupliers
  };
  const NOMS = Object.keys(LX), LC = NOMS.map(n => LX[n]), RG = {}; NOMS.forEach((n, i) => { RG[n] = i; });

  // =====================================================================
  //  SOL : une greffe de plus sur le matériau du sol, à la suite de celle d'agraire.js (variante « AGRBOIS », absente sans pratique)
  // =====================================================================
  const vide = new T.DataTexture(new Uint8Array(16), 1, 4, T.RGBAFormat);
  const U = { tAgb: { value: vide }, uAgbB: { value: new T.Vector4(0, 0, 1, 1) }, uAgbT: { value: new T.Vector2(1, 1) }, uAgbF: { value: new T.Vector3(1, 1, 1) } };
  const PASSE = .07; // longueur du fondu derrière le front, sur l'échelle de l'ordre
  const front = (f, o) => f >= 1 ? 1 : clamp((f * (1 + PASSE) - o) / PASSE, 0, 1);
  {
    const A = G.agraireSol, rien = { tete: '', corps: '', fin: '', brancher() { } }, B = A || rien;
    G.agraireSol = {
      tete: B.tete + '#ifdef AGRBOIS\nuniform sampler2D tAgb; uniform vec4 uAgbB; uniform vec2 uAgbT; uniform vec3 uAgbF; float agbE;\n#endif\n',
      // quatre tableaux empilés : 0 couleur d'avant, 1 couleur de maintenant, 2 ordre de passage, 3 milieu
      corps: B.corps + `#ifdef AGRBOIS
        {
          vec2 pB = vUv / .42, qB = clamp( ( pB - uAgbB.xy ) / uAgbB.zw, uAgbT * .5, 1. - uAgbT * .5 ), sB = vec2( 1., .25 );
          vec4 c0 = texture2D( tAgb, qB * sB ), c1 = texture2D( tAgb, qB * sB + vec2( 0., .25 ) ), xB = texture2D( tAgb, qB * sB + vec2( 0., .5 ) ), mB = texture2D( tAgb, qB * sB + vec2( 0., .75 ) );
          float fB = dot( mB.rgb, uAgbF ), kB = clamp( ( fB * ${(1 + PASSE).toFixed(3)} - xB.r ) / ${PASSE.toFixed(3)}, 0., 1. );
          vec4 cb = mix( vec4( c0.rgb * c0.rgb, c0.a ), vec4( c1.rgb * c1.rgb, c1.a ), kB );
          #ifdef USURE
          cb.rgb /= max( 1., dot( vColor.rgb, vec3( .3333 ) ) / 1.3 );
          #endif
          alb = mix( alb, cb.rgb * ( .6 + tB.r * 3.2 ), cb.a ); agbE = cb.a;
        }
        #endif
        `,
      fin: B.fin + '\n#ifdef AGRBOIS\n  gl_FragColor.a += agbE * .8;\n#endif\n', // au-delà de 1 : la composition y pose moins de neige et moins d'ocre
      brancher(sh) { B.brancher(sh); for (const k in U) sh.uniforms[k] = U[k]; }
    };
  }

  // =====================================================================
  //  MATÉRIAUX
  // =====================================================================
  const M = {};
  const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .88, metalness: 0, envMapIntensity: .5 }, o || {}));
  const prof = () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  function greffe(m, cle, tete, normale, pos, uu) {
    m.onBeforeCompile = sh => { for (const k in uu) sh.uniforms[k] = uu[k]; sh.vertexShader = tete + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + normale).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pos); };
    m.customProgramCacheKey = () => cle; return m;
  }
  // Objets : aBase = pied et ordre ; aEt = (milieu, sens) ; sens 0 : en place, 1 : sort de terre au passage du front, -1 : s'en va.
  const T_OBJ = 'attribute vec4 aBase; attribute vec2 aEt; uniform vec3 uAgbF;\nfloat agbG(){ float f = aEt.x < .5 ? uAgbF.x : aEt.x < 1.5 ? uAgbF.y : uAgbF.z; float g = clamp( ( f * 1.1 - aBase.w ) / .1, 0., 1. ); g = g * g * ( 3. - 2. * g ); return aEt.y > .5 ? g : aEt.y < - .5 ? 1. - g : 1.; }';
  const P_OBJ = 'transformed = mix( aBase.xyz, transformed, agbG() );', NOS = 5;
  function materiaux() {
    if (M.obj) return M;
    const uu = { uAgbF: U.uAgbF }; M.obj = greffe(std(), 'agb-objet', T_OBJ, '', P_OBJ, uu); { const f = M.obj.onBeforeCompile; M.obj.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = 1.7;'); }; } M.objO = greffe(prof(), 'agb-objet-o', T_OBJ, '', P_OBJ, uu);
    // engins : un maillage, des pièces mobiles repérées par leur rang (aOs) et des matrices en uniformes (copie du procédé d'agraire.js)
    M.os = []; for (let i = 0; i < NOS; i++) M.os.push(new T.Matrix4()); const u2 = { uOs: { value: M.os } };
    const tete = 'attribute float aOs; uniform mat4 uOs[ ' + NOS + ' ];\nmat4 agbOs(){ if ( aOs < .5 ) return uOs[ 0 ]; if ( aOs < 1.5 ) return uOs[ 1 ]; if ( aOs < 2.5 ) return uOs[ 2 ]; if ( aOs < 3.5 ) return uOs[ 3 ]; return uOs[ 4 ]; }';
    M.eng = greffe(std({ roughness: .5, metalness: .05 }), 'agb-engin', tete, 'objectNormal = ( agbOs() * vec4( objectNormal, 0. ) ).xyz;', 'transformed = ( agbOs() * vec4( transformed, 1. ) ).xyz;', u2);
    M.engO = greffe(prof(), 'agb-engin-o', tete, '', 'transformed = ( agbOs() * vec4( transformed, 1. ) ).xyz;', u2); return M;
  }

  // =====================================================================
  //  FORMES
  // =====================================================================
  const PR = {};
  function prims() {
    if (PR.boite) return PR;
    const cyl = (n, ouvert, k) => new T.CylinderGeometry(k || 1, 1, 1, n, 1, ouvert);
    PR.boite = new T.BoxGeometry(1, 1, 1); PR.cyl10 = cyl(10); PR.cyl6 = cyl(6); PR.cyl5 = cyl(5); PR.fut = cyl(6, true); PR.fut5 = cyl(5, true); PR.pieu = cyl(4, true, .8); PR.anneau = cyl(8, true); PR.souche = cyl(6, true, .78);
    PR.rond = new T.CircleGeometry(1, 6); PR.dome = new T.SphereGeometry(1, 8, 4, 0, TAU, 0, PI / 2); 
    const f = new T.BoxGeometry(1, 1, 1), g = new T.BufferGeometry(), I = []; for (let i = 12; i < 36; i++) I.push(f.index.array[i]); // planche sans bouts
    g.setAttribute('position', f.attributes.position); g.setAttribute('normal', f.attributes.normal); g.setAttribute('uv', f.attributes.uv); g.setIndex(I); PR.lisse = g; return PR;
  }
  // corps de révolution : anneaux [y, rayon], section irrégulière, fermé en haut
  function tour(an, n, graine) {
    const P = [], I = [], L = an.length; an.forEach((a, i) => { for (let k = 0; k < n; k++) { const t = k / n * TAU + i * .22, q = a[1] * (.86 + .28 * hz(k, i, graine)); P.push(Math.cos(t) * q, a[0], -Math.sin(t) * q); } });
    for (let i = 0; i < L - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    P.push(0, an[L - 1][0] + .02, 0); for (let k = 0; k < n; k++) I.push((L - 1) * n + k, (L - 1) * n + (k + 1) % n, L * n);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const TETARD = [0, 1, 2].map(i => null);
  const tetard = i => TETARD[i] || (TETARD[i] = tour([[-.06, .3], [.16, .2], [.6, .18], [.9, .24], [1.06, .33], [1.22, .27], [1.3, .14]], 7, 3 + i));
  let CHAND = null, COPEAUX = null;

  // ---------- objets fixes ----------
  function Decor(sol, ech) { this.l = new Lot(); this.B = []; this.S = []; this.sol = sol; this.ech = ech; this.cles = {}; this.cle = []; this.obst = []; this.b = [0, 0, 0]; this.ord = 0; this.nom = ''; this.cour = {}; this.fumee = null; }
  Decor.prototype.objet = function (cle, x, z, ordre, rayon) { const y = this.sol(x, z); this.b = [x, y, z]; this.ord = clamp(ordre || 0, 0, 1); this.cles[cle] = 1; this.nom = cle; if (rayon) this.obst.push(x, z, rayon); return y; };
  Decor.prototype.pose = function (g, col, ry, m) { const e = this.ech, o = K.mat([this.b[0], this.b[1], this.b[2], 0, ry, 0, e, e, e]), n0 = this.l.n; this.l.add(g, col, new T.Matrix4().multiplyMatrices(o, K.mat(m))); for (let i = n0; i < this.l.n; i++) { this.B.push(this.b[0], this.b[1], this.b[2], this.ord); this.cle.push(this.nom); } };
  // houppier : un modèle de la flore, enfoncé de `bas` (en unités du modèle) ; k : largeur, ky : hauteur, 0 = coupé
  Decor.prototype.houppier = function (cle, esp, x, y, z, k, ky, ordre, t) { this.cour[cle] = { esp, x, y, z, k, ky, o: clamp(ordre, 0, 1), t }; };
  const ECORCE = C('#83715a'), ECORCE2 = C('#5f5040'), COUPE = C('#e0c08c'), BOIS = C('#9a7a52'), BRUN = C('#7b5a3c'), OSIER = C('#b8703a'), OSIERB = C('#d9bd80'), PLAQ = C('#b8894f'), MOUSSE = C('#6f7a48');
  const FORMES = {
    // tronc court, tête renflée ; coupe : chicots clairs au lieu des rejets
    trogne(D, cle, x, z, o, ry, k, ec, coupe) {
      const P = prims(), i = Math.floor(hz(x, z, 1) * 3); D.objet(cle, x, z, 0, .5); D.pose(tetard(i), (a, y, c) => mulC(ec, .8 + .3 * hz(a * 9, c * 9, y) - (y < .1 ? .15 : 0)), ry, [0, 0, 0, 0, 0, 0, k * 1.08, k, k * 1.08]);
      if (!coupe) return; D.objet(cle + 'c', x, z, o); const y = 1.12 * k; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + i, q = .24 * k; D.pose(P.pieu, (p, h) => h > 0 ? COUPE : ec, ry, [Math.cos(a) * q, y + .1, Math.sin(a) * q, Math.sin(a) * .7, 0, -Math.cos(a) * .7, .05, .2, .05]); }
      D.pose(P.pieu, (p, h) => h > 0 ? COUPE : ec, ry, [0, y + .2, 0, 0, 0, 0, .06, .16, .06]);
    },
    // haie plessée : piquets fins, tiges couchées en biais et, en tête, deux brins qui se croisent d'un piquet à l'autre
    plesse(D, cle, pts, ordo, peu) {
      const P = prims(), t1 = C('#94704a'), t2 = C('#6d5236'), h = .58; let q = null;
      pts.forEach((p, i) => {
        if (!p) { q = null; return; } D.objet(cle + i, p[0], p[1], ordo(p[0], p[1])); D.pose(P.pieu, (a, y) => y > .3 ? COUPE : BOIS, i, [0, h * .5, 0, 0, 0, 0, .036, h * 1.2, .036]);
        if (q) { const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) / D.ech, ry = -Math.atan2(dz, dx), pe = Math.atan2(D.sol(q[0], q[1]) - D.b[1], L * D.ech), w = i % 2 ? .045 : -.045;
          [[t1, 1], [t2, -1]].forEach(([c, e]) => D.pose(P.lisse, c, ry, [L / 2, h * .93 + Math.sin(pe) * L / 2, 0, 0, e * (i % 2 ? .16 : -.16), pe + e * .05, L * 1.08, .07, .05]));
          for (let j = 0; j < (peu ? 1 : 3); j++) D.pose(P.lisse, j % 2 ? t1 : t2, ry, [L * (peu ? .5 : .2 + j * .32), h * .44 + Math.sin(pe) * L * .5, w * (j - 1), 0, 0, .62 + (hz(i, j, 7) - .5) * .3, .84, .05 + .02 * hz(i, j, 2), .045]); }
        q = p;
      });
    },
    fagot(D, cle, x, z, o, ry, dy, col) { const P = prims(); D.objet(cle, x, z, o, .3); D.pose(P.cyl6, (a, y, c) => Math.abs(y) > .4 ? mixC(col || BOIS, COUPE, .35) : mulC(col || BOIS, .8 + .4 * hz(a, c, 1)), ry, [0, .14 + (dy || 0), 0, 0, 0, PI / 2, .15, .85, .15]); D.pose(P.fut, C('#d9c08c'), ry, [0, .14 + (dy || 0), 0, 0, 0, PI / 2, .165, .06, .165]); },
    // stère : bûches empilées entre deux piquets, bouts clairs
    stere(D, cle, x, z, o, ry) {
      const P = prims(); D.objet(cle, x, z, o, .7); D.pose(P.boite, (a, y) => mulC(BRUN, .75 + .2 * hz(a, y, 2)), ry, [0, .29, 0, 0, 0, 0, 1.1, .54, .5]);
      for (let i = 0; i < 15; i++) { const l = i % 5, e = Math.floor(i / 5); D.pose(P.rond, mulC(COUPE, .8 + .25 * hz(i, x, 3)), ry, [-.44 + l * .21 + (e % 2) * .05, .12 + e * .17, .256, 0, 0, i, .092, .092, 1]); }
      [-1, 1].forEach(s => D.pose(P.pieu, BOIS, ry, [s * .59, .36, 0, 0, 0, 0, .04, .76, .04]));
    },
    souche(D, cle, x, z, o, k) { const P = prims(), e = k || 1; D.objet(cle, x, z, o); D.pose(P.souche, (a, y) => y > 0 ? ECORCE : ECORCE2, x, [0, .07 * e, 0, 0, 0, 0, .19 * e, .2 * e, .19 * e]); D.pose(P.rond, COUPE, x, [0, .17 * e + .002, 0, -PI / 2, 0, 0, .15 * e, .15 * e, 1]); },
    plaquettes(D, cle, x, z, o, k) { const P = prims(); D.objet(cle, x, z, o, k); D.pose(COPEAUX = COPEAUX || tour([[-.05, 1], [.2, .82], [.42, .55], [.6, .24]], 9, 4), (a, y, c) => mulC(PLAQ, .62 + .6 * hz(a, c, y)), x, [0, 0, 0, 0, 0, 0, k, k, k * .9]); },
    grumes(D, cle, x, z, o, ry, n, lg) {
      const P = prims(), L = lg || 2.4; D.objet(cle, x, z, o, 1); let i = 0; for (let e = 0; i < n; e++) for (let j = 0; j < 3 - e && i < n; j++, i++) { const u = .15 - .015 * (i % 2), zz = (j - (2 - e) / 2) * .31, y = .15 + e * .26, d = (hz(i, n, 5) - .5) * .25; D.pose(P.fut, (a, h, c) => mulC(ECORCE, .8 + .35 * hz(a, c, i)), ry, [d, y, zz, 0, 0, PI / 2, u, L, u]); [-1, 1].forEach(s => D.pose(P.rond, COUPE, ry, [d + s * L / 2, y, zz, 0, s * PI / 2, 0, u, u, 1])); }
    },
    // meule de charbonnier : dôme de terre sur un tas de bois dressé
    charbonniere(D, cle, x, z, o) { const P = prims(); D.objet(cle, x, z, o, 1); D.pose(P.dome, (a, y, c) => mixC(C('#5a4836'), C('#33291f'), clamp(y * 1.1 + hz(a, c, 2) * .2, 0, 1)), 0, [0, -.04, 0, 0, 0, 0, .8, .86, .8]); D.pose(P.fut, C('#2a221b'), 0, [0, .82, 0, 0, 0, 0, .1, .14, .1]); D.fumee = [x, D.b[1] + .9 * D.ech, z]; },
    anneau(D, cle, x, y, z, o, ray) { const P = prims(); D.objet(cle, x, z, o); D.b[1] = y; const e = 1 / D.ech; D.pose(P.anneau, C('#f1e8d2'), 0, [0, .95 * e, 0, 0, 0, 0, ray * e, .16 * e, ray * e]); },
    gaine(D, cle, x, z, o) { D.objet(cle, x, z, o); D.pose(prims().pieu, C('#d5dcc6'), .7, [0, .17, 0, 0, 0, 0, .055, .38, .055]); },
    boisMort(D, cle, x, z, o, ry, L) { const P = prims(); D.objet(cle, x, z, o); D.pose(P.fut5, (a, y, c) => a < -.2 ? MOUSSE : mulC(C('#6e604d'), .75 + .3 * hz(a, c, y)), ry, [0, .1, 0, 0, 0, PI / 2, .14, L, .14]); [-1, 1].forEach(s => D.pose(P.rond, C('#8a7250'), ry, [s * L / 2, .1, 0, 0, s * PI / 2, 0, .13, .13, 1])); D.pose(P.pieu, C('#8b7a62'), ry, [L * .2, .28, .05, .5, 0, -.5, .035, .45, .035]); },
    chandelle(D, cle, x, z, o, h) { const P = prims(); CHAND = CHAND || tour([[-.05, .24], [.12, .17], [.6, .15], [1, .13]], 6, 9); D.objet(cle, x, z, o); D.pose(CHAND, (a, y, c) => mulC(y > .98 ? C('#8a6b47') : C('#7f7564'), .7 + .4 * hz(a, c, y)), x, [0, 0, 0, 0, 0, 0, 1, h, 1]); [[.07, .02, .34], [-.05, .06, .2]].forEach(([u, v, l]) => D.pose(P.pieu, C('#96774f'), x, [u, h + l * .4, v, 0, 0, -u * 2, .05, l, .05])); D.pose(P.pieu, C('#7f7564'), x, [.2, h * .62, 0, 0, 0, -1, .035, .4, .035]); },
    botte(D, cle, x, z, o, col, inc) { const P = prims(); D.objet(cle, x, z, o); D.pose(P.cyl5, (a, y) => y > 0 ? mulC(col, 1.08) : mulC(col, .72), x * 3, [0, .55, 0, inc * .12, 0, inc * .1, .13, 1.1, .13]); D.pose(P.fut5, C('#6b4a2c'), x * 3, [0, .34, 0, 0, 0, 0, .14, .06, .14]); },
    bassin(D, cle, x, z, o) { const P = prims(); D.objet(cle, x, z, o, 1); D.pose(P.anneau, BRUN, 0, [0, .1, 0, 0, 0, 0, .86, .26, .86]); D.pose(P.cyl10, C('#4c7f8c'), 0, [0, .15, 0, 0, 0, 0, .85, .03, .85]); }
  };

  // ---------- engins, tournés vers +x ; pièces : 0 caisse, 1 roues arrière, 2 roues avant, 3 bras, 4 godet ----------
  const COUL = { int: ['#d98a2b', '#b56f20'], agro: ['#c2573a', '#a34730'] };
  function engin(genre, methode) {
    const P = prims(), l = new Lot(), A = [], axe = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], c = COUL[methode] || COUL.agro, ca = C(c[0]), cb = C(c[1]), noir = C('#26241f'), gris = C('#6d6c66'), creme = C('#ece2c8'), verre = C('#2f4149');
    const add = (o, g, col, m) => { const n0 = l.n; l.add(g, col, m); for (let i = n0; i < l.n; i++) A.push(o); };
    const roues = (o, x, r, e, w) => { axe[o] = [x, r]; [-1, 1].forEach(s => { add(o, P.cyl10, noir, [x, r, s * e, PI / 2, 0, 0, r, w, r]); add(o, P.cyl5, creme, [x, r, s * (e + w * .5 + .005), PI / 2, 0, 0, r * .5, .02, r * .5]); }); };
    if (genre === 'pelle') { // petite pelle à chenilles (reprise d'agraire.js) : 1 tourelle, 2 flèche, 3 bras, 4 godet
      [-1, 1].forEach(s => add(0, P.boite, noir, [0, .14, s * .34, 0, 0, 0, 1.1, .26, .22])); add(0, P.boite, gris, [0, .26, 0, 0, 0, 0, .7, .12, .5]);
      add(1, P.boite, ca, [-.14, .52, 0, 0, 0, 0, .86, .3, .72]); add(1, P.boite, verre, [.12, .84, .16, 0, 0, 0, .4, .38, .34]); add(1, P.boite, creme, [.12, 1.05, .16, 0, 0, 0, .46, .05, .4]);
      add(2, P.boite, ca, [.5, 0, 0, 0, 0, 0, 1.06, .13, .13]); add(3, P.boite, ca, [.38, 0, 0, 0, 0, 0, .82, .1, .1]); add(4, P.boite, gris, [.1, -.1, 0, 0, 0, 0, .26, .22, .32]);
    } else if (genre === 'debusqueur') { // tracteur forestier : quatre grandes roues, lame à l'avant, arceau à l'arrière, une grume traînée
      add(0, P.boite, ca, [.5, .56, 0, 0, 0, 0, .74, .34, .44]); add(0, P.boite, noir, [.88, .55, 0, 0, 0, 0, .03, .24, .34]); add(0, P.boite, gris, [0, .4, 0, 0, 0, 0, 1.3, .16, .34]); add(0, P.boite, verre, [-.02, .88, 0, 0, 0, 0, .42, .44, .46]); add(0, P.boite, creme, [-.02, 1.12, 0, 0, 0, 0, .52, .05, .56]); add(0, P.boite, ca, [-.02, .62, 0, 0, 0, 0, .46, .12, .5]);
      add(0, P.boite, cb, [1.06, .26, 0, 0, 0, .2, .06, .34, .9]); [-1, 1].forEach(s => add(0, P.boite, cb, [-.66, .74, s * .22, 0, 0, .25, .07, .7, .07])); add(0, P.boite, cb, [-.74, 1.06, 0, 0, 0, 0, .1, .08, .54]);
      add(0, P.fut, (a, y, q) => mulC(ECORCE, .8 + .3 * hz(a, q, 1)), [-1.75, .3, 0, 0, 0, PI / 2 - .2, .15, 2.2, .15]); add(0, P.rond, COUPE, [-2.83, .085, 0, 0, -PI / 2, 0, .15, .15, 1]);
      roues(1, -.5, .36, .4, .22); roues(2, .56, .36, .4, .22);
    } else { // tracteur et déchiqueteuse : trémie chargée de branches, goulotte
      add(0, P.boite, ca, [.94, .56, 0, 0, 0, 0, .7, .32, .4]); add(0, P.boite, noir, [1.3, .54, 0, 0, 0, 0, .03, .24, .32]); add(0, P.boite, gris, [.6, .4, 0, 0, 0, 0, 1.1, .16, .28]); add(0, P.boite, verre, [.34, .94, 0, 0, 0, 0, .46, .44, .48]); add(0, P.boite, creme, [.34, 1.19, 0, 0, 0, 0, .56, .06, .58]); add(0, P.boite, ca, [.34, .66, 0, 0, 0, 0, .52, .14, .5]);
      add(0, P.boite, gris, [-.25, .32, 0, 0, 0, 0, .5, .07, .08]); add(0, P.boite, cb, [-.86, .56, 0, 0, 0, 0, .74, .44, .56]); add(0, P.boite, ca, [-1.36, .6, 0, 0, 0, -.35, .4, .3, .74]); add(0, P.boite, cb, [-.7, 1, 0, 0, 0, 0, .13, .5, .13]); add(0, P.boite, cb, [-.7, 1.26, .2, .35, 0, 0, .13, .1, .5]);
      [-.16, .05, .2].forEach((e, i) => add(0, P.pieu, i % 2 ? C('#5f8a3a') : BRUN, [-1.7, .7 + i * .05, e, .2 - i * .2, 0, PI / 2 - .25, .05, .9, .05]));
      roues(1, .24, .36, .36, .18); roues(2, 1.14, .22, .3, .12); [-1, 1].forEach(s => add(0, P.cyl10, noir, [-.9, .24, s * .36, PI / 2, 0, 0, .24, .14, .24]));
    }
    const g = l.geo(); g.setAttribute('aOs', new T.Float32BufferAttribute(A, 1)); return { g, axe };
  }

  // =====================================================================
  //  UN MONDE
  // =====================================================================
  // r : le monde de scene3.js ; o : { qualite, flore(id) -> { g, mat, ombre, def } }
  G.agraireBois = function (r, o) {
    const g = r.geo, ile = g.ile, E = g.ech, W = g.W, DP = g.DP, ES = ile ? 1.2 : 1; let Q = o.qualite;
    const sol = (x, z) => r.terrain.hauteur(x, z), espece = {}; for (const s of r.liste) if (s.kind === 'plante') espece[s.id] = s;
    materiaux();
    // ----- cours de la rivière : longueur le long du tracé -----
    const ST = g.STREAM, SL = [0]; for (let i = 1; i < ST.length; i++) SL.push(SL[i - 1] + Math.hypot(ST[i][0] - ST[i - 1][0], ST[i][1] - ST[i - 1][1]));
    const CO = { x: 0, z: 0, tx: 1, tz: 0 };
    const cours = s => { let i = 0; while (i < ST.length - 2 && s > SL[i + 1]) i++; const k = (s - SL[i]) / (SL[i + 1] - SL[i]), a = ST[i], b = ST[i + 1], l = SL[i + 1] - SL[i]; CO.x = lerp(a[0], b[0], k); CO.z = lerp(a[1], b[1], k); CO.tx = (b[0] - a[0]) / l; CO.tz = (b[1] - a[1]) / l; return CO; };
    const long = (x, z) => { let m = 1e9, q = 0; for (let i = 0; i < ST.length - 1; i++) { const a = ST[i], b = ST[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], l = SL[i + 1] - SL[i], t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (l * l), 0, 1), d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); if (d < m) { m = d; q = SL[i] + t * l; } } return q; };
    const rang = (x, z) => { const b = z - g.hedgeZ(x); let m = 1e9, q = 0; for (const w of g.rows) if (Math.abs(b - w) < m) { m = Math.abs(b - w); q = w; } return q; }; // rangée de haie la plus proche
    // ----- carte grossière : milieu de chaque maille et distance à son bord -----
    const PAS = ile ? .2 * E : .25, nx = Math.ceil(2 * W / PAS) + 1, nz = Math.ceil(2 * DP / PAS) + 1, id = new Uint8Array(nx * nz), di = new Float32Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -W + i * PAS, z = -DP + j * PAS, k = i * nz + j; if (g.sdBox(x, z) > -.5 || g.dPath(x, z) < .6) continue; const m = MIL.indexOf(g.biomeAt(x, z)); if (m < 0) continue;
      if (m === 0 && !ile && Math.abs(z - g.hedgeZ(x) - rang(x, z)) > 1.3) continue; if (m === 2 && (g.dStream(x, z) < .8 || g.dStream(x, z) > 4.4)) continue; if (m && ile && g.height(x, z) < WATER_Y + .06) continue; id[k] = m + 1; di[k] = 9;
    }
    for (let s = 0; s < 2; s++) for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const i = s ? nx - 1 - a : a, j = s ? nz - 1 - b : b, k = i * nz + j, q = s ? 1 : -1; if (!id[k]) continue;
      const v = (di_, dj, d) => { const i2 = i + di_, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) { di[k] = Math.min(di[k], d); return; } const k2 = i2 * nz + j2; di[k] = Math.min(di[k], (id[k2] === id[k] ? di[k2] : 0) + d); };
      v(q, 0, PAS); v(0, q, PAS); v(q, q, PAS * 1.414); v(q, -q, PAS * 1.414);
    }
    const bord = (m, x, z) => { const fx = clamp((x + W) / PAS, 0, nx - 1.001), fz = clamp((z + DP) / PAS, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = i * nz + j, l = q => id[q] === m + 1 ? di[q] : -PAS * .5; return lerp(lerp(l(k), l(k + nz), a), lerp(l(k + 1), l(k + nz + 1), a), b); };
    // ----- emprise : dans la parcelle, elle gagne d'un bout à l'autre et laisse en dernier la part cachée derrière la montagne ou les autres arbres ;
    // en visite, elle part de l'avant (forêt) ou du milieu (haies) -----
    const CT = b => ile ? g.CENTERS[b] : [0, 0], S0R = g.stream ? long(CT('ripisylve')[0], CT('ripisylve')[1]) : 0;
    const cle = (b, x, z) => { if (b === 'bocage') return ile ? 2 * W - x : Math.abs(x); if (b === 'ripisylve') return 1e3 + (ile && ST[0][0] < ST[ST.length - 1][0] ? 1 : -1) * long(x, z); return ile ? 2 * W + x + z * .15 : 2 * W - z + x * .15; };
    const TRI = {}, FX = Math.cos(.1), FZ = Math.sin(.1); // forêt : u le long de (FX, FZ), v en travers, vers le regard
    function lire(b, e) {
      if (!e) return null; const m = String(e.methode || '').split('-'), n01 = v => { v = +v; return v > 0 ? Math.min(1, v) : 0; }, em = n01(e.emprise), ok = m[0] === b && METHODES.indexOf(m[1]) >= 0 && em > .01;
      const am = AMEN[b].filter(a => Array.isArray(e.amenagements) && e.amenagements.indexOf(a) >= 0); const a = n => am.indexOf(n) >= 0;
      if (!ok && !am.length) return null; return { b, m: ok ? m[1] : '', e: ok ? Math.min(1, em / PLEIN) : 1, s: ((Math.floor(+e.saison) || 0) % 4 + 4) % 4, talus: a('talus'), coul: a('couloirs'), ilot: a('boismort'), seuil: a('seuil'), av: '' }; // av : ce qui n'est pas encore fait, le temps d'un geste
    }
    function etendre(S) {
      const b = S.b, m = MIL.indexOf(b); let L = TRI[b];
      if (!L) { const v = [], P = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (id[i * nz + j] === m + 1) { const x = -W + i * PAS, z = -DP + j * PAS, k = cle(b, x, z); v.push(k); P.push(x, z, k); } v.sort((p, q) => p - q); L = TRI[b] = { v, P }; }
      S.seuil = L.v.length ? L.v[Math.min(L.v.length - 1, Math.round(L.v.length * PLEIN * S.e))] + .01 : 0; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (let i = 0; i < L.P.length; i += 3) { if (L.P[i + 2] > S.seuil) continue; const x = L.P[i], z = L.P[i + 1], u = b === 'bocage' ? x : b === 'foret' ? x * FX + z * FZ : long(x, z), v = b === 'foret' ? z * FX - x * FZ : z; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      S.u0 = u0; S.u1 = Math.max(u0 + .5, u1); S.v0 = v0; S.v1 = v1; S.n = b === 'bocage' ? Math.max(1, Math.round((S.u1 - S.u0) / (ile ? 2 * E : 2.6))) : 5;
      if (b === 'foret') { S.lc = Math.max(4.4, (S.u1 - S.u0) / 4); S.il = null; if (S.ilot) { let m = 1e9; const P = TRI.foret.P, ub = lerp(S.u0, S.u1, .84); for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 1], bo = bord(1, x, z); if (bo < 1.3) continue; const q = Math.abs(x * FX + z * FZ - ub) - (z * FX - x * FZ) * .8; if (q < m) { m = q; S.il = [x, z]; } } } if (S.m === 'agro') { S.troue = []; const rn = RNG(77); for (let t = 0; t < 90 && S.troue.length < (ile ? 4 : 3); t++) { const u = lerp(S.u0, S.u1, rn()), v = lerp(S.v0, S.v1, rn()), x = u * FX - v * FZ, z = u * FZ + v * FX; if (point(S, x, z).m > .8 && (!S.il || Math.hypot(S.il[0] - x, S.il[1] - z) > 3.4) && (!S.coul || Math.abs(couloir(S, u)) > 1.3) && S.troue.every(q => Math.hypot(q[0] - x, q[1] - z) > 3.2)) S.troue.push([x, z]); } } }
      if (b === 'ripisylve' && S.m === 'int') { const a = ST[0], c = ST[ST.length - 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); S.dx = (c[0] - a[0]) / l; S.dz = (c[1] - a[1]) / l; if (ile && S.dx < 0) { S.dx *= -1; S.dz *= -1; } cours(S0R); S.ox = CO.x; S.oz = CO.z; S.gr = grille(S, S.dx, S.dz, S.ox, S.oz, 1.4, .86, Q === 0 ? 20 : 36, (x, z) => g.dStream(x, z) * E > .98); const N = {}; S.gr.L.forEach(p => { N[p[3]] = (N[p[3]] || 0) + 1; }); S.rc = 99; for (const k in N) if (N[k] > 2 && +k < S.rc) S.rc = +k; if (Object.keys(N).length > 3) for (const k in N) if (N[k] > 2 && +k > S.rc) S.rc = +k; } // rc : rang coupé, au fond ; au-devant s'il y a plus de trois rangs
      if (b === 'foret' && S.m === 'int') S.gr = grille(S, -FZ, FX, CT(b)[0], CT(b)[1], .95, 1.35, Q === 0 ? 24 : 46, () => true);
    }
    // points d'une plantation : rangs droits, écartés juste assez pour ne pas dépasser n plants ; [x, z, place dans le rang, rang]
    function grille(S, dx, dz, ox, oz, pas, rap, n, test) { let L; for (let p = pas; p < 9; p += .12) { L = []; const R = Math.ceil(2 * W / p); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = ox + dx * i * p - dz * (j + .5) * p * rap, z = oz + dz * i * p + dx * (j + .5) * p * rap; if (Math.abs(x) < W && Math.abs(z) < DP && point(S, x, z).m > .12 && test(x, z)) L.push([x, z, i, j]); } if (L.length <= n) return { L, p }; } return { L: [], p: pas }; }
    const couloir = (S, u) => { const c = (S.u0 + S.u1) / 2, k = Math.round((u - c) / S.lc); return u - c - k * S.lc; }; // écart à l'axe du couloir le plus proche
    // ce qu'est un point : Z.c = lieu (rang dans LX), Z.m = marge (positive dedans), Z.k = taille des arbres et arbustes, Z.kh = taille des herbacées
    const Z = { c: 0, m: 0, k: 1, kh: 1 };
    const AGE_T = [.42, .22, 0, .56, .32], PKN = [.2, .27, .32, .14]; // taillis : âge de chaque quartier ; repousse d'une coupe à blanc selon la saison
    function point(S, x, z, pied) { // pied : une plante du milieu, prise jusqu'au bord
      Z.c = 0; Z.m = -1; Z.k = Z.kh = 1; if (!S) return Z; const b = S.b, m = MIL.indexOf(b), bo = pied ? 2 : bord(m, x, z); Z.m = S.m ? Math.min(bo - .02, S.seuil - cle(b, x, z)) : -1;
      if (b === 'foret' && S.il && bo > .1 && Math.hypot(x - S.il[0], z - S.il[1]) < 2.3) { Z.m = Math.min(bo, 2.3 - Math.hypot(x - S.il[0], z - S.il[1])); Z.c = RG.litiere; Z.k = hz(x, z, 9) < .55 ? .3 : 1.1; return Z; } // îlot de vieux bois : hors coupe, clairsemé par les arbres tombés
      if (b === 'foret' && S.coul && bo > .1) { const c = Math.abs(couloir2(S, x, z)), h = hz(x, z, 9); if (c < .45) { Z.m = bo; Z.c = roue(couloir2(S, x, z)); Z.k = .13; Z.kh = .5; return Z; } if (c < 1.7 && (S.m === 'agro' || !S.m)) { Z.m = S.m ? Z.m : bo; Z.k = c < .8 ? .13 : .26 + h * .22; Z.c = S.m ? RG.litiere : 0; return Z; } }
      if (Z.m < -.6) return Z; const s = S.s, av = S.av;
      if (b === 'bocage') {
        const t = (x - S.u0) / (S.u1 - S.u0), w = Math.abs(z - g.hedgeZ(x) - rang(x, z)), large = ile ? .78 * E : .85;
        if (S.m === 'trad') { Z.k = av === 'plessage' ? .9 : .36; return Z; }
        if (S.m === 'int') { Z.k = av ? 1 : PKN[s]; if (!av) { Z.c = s === 1 || s === 2 ? RG.repousse : RG.nu; if (!pied) Z.m = Math.min(Z.m, large - w); } return Z; }
        const i = clamp(Math.floor(t * S.n), 0, S.n - 1), a = (i + (S.n > 2 ? S.n - 1 : 0)) % 4; Z.k = a === 0 ? (av ? 1.12 : PKN[s]) : [0, .42, .7, 1.1][a]; if (a === 0 && !av) { Z.c = s === 3 || s === 0 ? RG.coupe : 0; if (!pied) Z.m = Math.min(Z.m, large - w); } return Z;
      }
      if (b === 'foret') {
        const u = x * FX + z * FZ, v = z * FX - x * FZ, t = clamp((u - S.u0) / (S.u1 - S.u0), 0, .999);
        if (S.m === 'trad') { const q = AGE_T[Math.floor(t * 5)]; Z.k = q || (av ? .95 : [.24, .3, .34, .16][s]); if (hz(x, z, 9) < .13) Z.k = 1.12; Z.c = q || av ? 0 : RG.coupe; return Z; }
        if (S.m === 'int') { const jeune = t < .6; Z.kh = .55; if (jeune && av) { Z.k = 1; Z.kh = 1; return Z; } Z.k = .13; const p = Math.abs(((u - S.u0) / 1.7) % 1 - .5) * 1.7; Z.c = jeune ? (Math.abs(p - .24) < .1 ? RG.orniere : s === 1 || s === 2 ? RG.repousse : RG.nu) : RG.repousse; return Z; }
        const h = hz(x, z, 9); Z.k = h < .25 ? .45 : h < .5 ? .72 : h < .82 ? .95 : 1.12;
        if (!av && S.troue && s !== 2) for (const q of S.troue) if (Math.hypot(q[0] - x, q[1] - z) < 1.7) { Z.k = .16; Z.c = RG.coupe; } if (!Z.c) Z.c = RG.litiere; return Z;
      }
      if (S.m === 'trad') { Z.k = .22; return Z; }
      if (S.m === 'int') { Z.k = .12; Z.kh = .6; Z.c = RG.tapis; return Z; }
      const cx = Math.floor(long(x, z) / 2.6), cz = (x - 0) * 0 + (cote(x, z) > 0 ? 1 : 0), h = hz(cx, cz, 4); Z.k = h < .3 ? .42 : h < .6 ? .74 : 1.05; if (cx === Math.floor(S0R / 2.6) && cz === (ile ? 1 : 0)) { Z.k = av ? 1.05 : [.24, .32, .38, .16][s]; if (!av) Z.c = s === 3 || s === 0 ? RG.coupe : 0; } return Z; // bouquets d'âges mêlés, dont un vient d'être coupé
    }
    const couloir2 = (S, x, z) => { if (!S.lc) return 9; return couloir(S, x * FX + z * FZ); }, roue = c => Math.abs(Math.abs(c) - .23) < .11 ? RG.orniere : RG.couloir;
    const cote = (x, z) => { const s = long(x, z); cours(s); return (z - CO.z) * CO.tx - (x - CO.x) * CO.tz > 0 === CO.tx > 0 ? 1 : -1; }; // 1 : rive tournée vers le regard

    // ----- parcours : ligne brisée [x, z, moment] suivie par le front et par l'engin -----
    function parcours(S) {
      const L = [], b = S.b, aj = (x, z) => L.push([x, z, 0]);
      if (b === 'bocage') { const d = ile ? 1.12 * E : 1.35, w = g.rows[g.rows.length - 1], agro = S.m === 'agro'; let a = S.u0, c = S.u1; if (agro) { const l = (S.u1 - S.u0) / S.n, i0 = [...Array(S.n).keys()].filter(i => (i + (S.n > 2 ? S.n - 1 : 0)) % 4 === 0), i = i0[Math.floor(i0.length / 2)] || 0; a += l * i - .6; c = a + l + 1.2; } const n = Math.max(4, Math.round((c - a) / .8)); for (let i = 0; i <= n; i++) { const x = lerp(a, c, i / n); aj(x, g.hedgeZ(x) + w + d); } }
      else if (b === 'foret') { // passes vers le regard ; en futaie irrégulière, l'engin reste sur ses couloirs
        const agro = S.m === 'agro' || S.coul, um = S.m === 'int' ? lerp(S.u0, S.u1, .6) : S.u1, pas = agro ? S.lc : 1.7 * Math.max(1, Math.round((um - S.u0) / 1.7 / 5)), c = (S.u0 + S.u1) / 2; let sens = 1; const us = []; if (agro) { for (let k = -3; k <= 3; k++) { const u = c + k * S.lc; if (u > S.u0 && u < um) us.push(u); } } else for (let u = S.u0 + pas / 2; u < um; u += pas) us.push(u);
        for (const u of us) { let v0 = 1e9, v1 = -1e9; for (let v = S.v0; v <= S.v1; v += .3) if (point(S, u * FX - v * FZ, u * FZ + v * FX).m > .15) { v0 = Math.min(v0, v); v1 = Math.max(v1, v); } if (v1 - v0 < 1.2) continue; const a = sens > 0 ? v0 : v1, z = sens > 0 ? v1 : v0; for (let i = 0; i <= 4; i++) { const v = lerp(a, z, i / 4); aj(u * FX - v * FZ, u * FZ + v * FX); } sens = -sens; }
      } else { const n = 12; if (S.m === 'int' && S.gr.L.length) { const R = S.gr.L.filter(p => p[3] === S.rc).sort((p, q) => p[2] - q[2]), a = R[0], c = R[R.length - 1], q = .62 * S.gr.p * cote((a[0] + c[0]) / 2, (a[1] + c[1]) / 2) * (S.dx > 0 ? 1 : -1); for (let i = 0; i <= 8; i++) { let x = lerp(a[0], c[0], i / 8) - S.dz * q, z = lerp(a[1], c[1], i / 8) + S.dx * q; for (let t = 0; t < 12 && g.dStream(x, z) < .95; t++) { cours(long(x, z)); const l = Math.hypot(x - CO.x, z - CO.z) || 1; x += (x - CO.x) / l * .12; z += (z - CO.z) / l * .12; } aj(x, z); } /* du côté des terres, jamais dans le lit */ } else for (let i = 0; i <= n; i++) { cours(lerp(S.u0, S.u1, i / n)); const q = (CO.tx > 0 ? 1 : -1) * 1.3 * E; aj(CO.x - CO.tz * q, CO.z + CO.tx * q); } }
      let t = 0; for (let i = 1; i < L.length; i++) { t += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); L[i][2] = t; } if (L.length < 2 || !t) return null; for (const p of L) p[2] = p[2] / t * .94; return { L, long: t };
    }
    const ordre = (S, x, z) => { const J = S.J; if (!J) return .5; let m = 1e9, q = 0; for (let i = 1; i < J.L.length; i++) { const a = J.L[i - 1], b = J.L[i], vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz + 1e-6), 0, 1), d = (x - a[0] - vx * t) ** 2 + (z - a[1] - vz * t) ** 2; if (d < m) { m = d; q = lerp(a[2], b[2], t); } } return q; };
    const suivre = (J, f, P_) => { const L = J.L; f = clamp(f, 0, 1) * .94; let i = 1; while (i < L.length - 1 && f > L[i][2]) i++; const a = L[i - 1], b = L[i], k = (f - a[2]) / Math.max(1e-6, b[2] - a[2]); P_.x = lerp(a[0], b[0], k); P_.z = lerp(a[1], b[1], k); P_.c = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); return P_; };

    // ----- sol -----
    const tw = Q === 0 ? 320 : 512, th = Math.round(tw * DP / W), data = new Uint8Array(tw * th * 16), tex = new T.DataTexture(data, tw, th * 4, T.RGBAFormat), N1 = tw * th * 4, TX = 2 * W / tw; tex.minFilter = tex.magFilter = T.LinearFilter;
    function peindre(b, S, couche) {
      const m = MIL.indexOf(b), oC = N1 * couche, oX = N1 * 2, oM = N1 * 3; let n = 0, tot = 0;
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const x = -W + (i + .5) * TX, z = -DP + (j + .5) * TX, ki = Math.round((x + W) / PAS), kj = Math.round((z + DP) / PAS), k = (j * tw + i) * 4; if (id[Math.min(nx - 1, ki) * nz + Math.min(nz - 1, kj)] !== m + 1) continue; tot++;
        const q = point(S, x, z), c = LC[q.c], a = c ? clamp(q.m / TX * .5 + .5, 0, 1) * c.a : 0; if (q.m > 0) n++; data[oC + k + 3] = a * 255;
        if (c) for (let h = 0; h < 3; h++) data[oC + k + h] = Math.sqrt(c.sol[h]) * 255; else if (data[oC + k] === 0) for (let h = 0; h < 3; h++) data[oC + k + h] = 170;
        if (couche) { data[oX + k] = (S ? ordre(S, x, z) : .5) * 255; data[oM + k + m] = 255; }
      }
      if (couche) P[b].part = tot ? n / tot : 0; tex.needsUpdate = true;
    }

    // ----- objets -----
    const libre = (x, z, d) => g.sdBox(x, z) < -.6 && g.dPath(x, z) > d;
    function semer(S) {
      const b = S.b, D = new Decor(sol, ES), F = FORMES, rn = RNG(431 + MIL.indexOf(b) * 57 + (ile ? 0 : 5)), peu = Q === 0, s = S.s, av = S.av, od = (x, z) => ordre(S, x, z), hiver = s === 3 && !av;
      // n points tirés là où le test le veut, à distance les uns des autres et hors des grands arbres
      const epars = (n, ecart, test, f, vide) => { const L = []; for (let t = 0; t < n * 50 && L.length < n; t++) { const i = Math.floor(rn() * TRI[b].P.length / 3) * 3, x = TRI[b].P[i] + (rn() - .5) * PAS, z = TRI[b].P[i + 1] + (rn() - .5) * PAS, q = point(S, x, z); if (q.m < .25 || !test(x, z, q) || L.some(p => Math.hypot(p[0] - x, p[1] - z) < ecart) || (vide && encombre(S, x, z, vide))) continue; L.push([x, z]); f(x, z, L.length - 1); } };
      if (b === 'bocage') {
        const lt = (S.u1 - S.u0), hh = (x, w, d) => [x, g.hedgeZ(x) + w + d], de = ile ? .6 * E : .8, cei = S.talus, ou = cei ? -1 : 1, rows = g.rows;
        if (S.m === 'trad') rows.forEach((w, ri) => {
          const n = Math.max(1, Math.round((ile ? 7 : 3) * S.e)); // les têtards dominent la haie ; un sur deux est taillé cette année
          for (let i = 0; i < n; i++) { const [x, z] = hh(S.u0 + lt * (i + .5) / n, w, (hz(i, ri, 2) - .5) * .3); if (!libre(x, z, .75)) continue; const k = 1.12 + hz(i, ri, 3) * .25, an = (i + ri) % 2 === 0, tk = an ? (av === 'coupe' ? 1 : [.42, .62, .72, 0][s]) : 1, y = sol(x, z); F.trogne(D, 't' + ri + i, x, z, od(x, z), i * 2.1, k, ECORCE, an && !tk); const kk = .56 * ES * k * tk; D.houppier('t' + ri + i, 'chene', x, y + 1.12 * k * ES - 1.5 * kk * .95, z, kk, kk * .95, od(x, z), [.96, 1.02, .9]); }
          if (av !== 'plessage') { const L = [], pas = (peu ? 1.05 : .68) * (ile ? E / 1.4 : 1), m = Math.floor(lt / pas); for (let i = 0; i <= m; i++) { const [x, z] = hh(S.u0 + i * pas, w, de); L.push(libre(x, z, .62) && g.dPath(x, z) > .7 ? [x, z] : null); } F.plesse(D, 'p' + ri + '-', L, od, peu); }
          if (hiver && (ri === rows.length - 1)) { for (let i = 0; i < (peu ? 3 : 7); i++) { const e = Math.floor(i / 3), [x, z] = hh(S.u0 + lt * (.2 + e * .3) + (i % 3 === 1 ? .38 : i % 3 === 2 ? .19 : 0), w, (cei ? -1 : 1) * (de + .5)); if (libre(x, z, .8)) F.fagot(D, 'f' + i, x, z, od(x, z), 1.35, i % 3 === 2 ? .27 : 0); } }
          if ((s === 3 || s === 0) && av !== 'coupe' && ri === rows.length - 1) { const [x, z] = hh(S.u0 + lt * .66, w, ou * (de + .55)); if (libre(x, z, 1)) F.stere(D, 'b', x, z, od(x, z), 0); }
        });
        else if (S.m === 'int' && !av) rows.forEach((w, ri) => {
          const n = Math.round((peu ? 12 : ile ? 26 : 12) * S.e); for (let i = 0; i < n; i++) { const [x, z] = hh(S.u0 + lt * (i + .2 + .6 * rn()) / n, w, (rn() - .5) * .9); if (libre(x, z, .7)) F.souche(D, 's' + ri + i, x, z, od(x, z), .8 + rn() * .7); }
          if (ri === rows.length - 1 && s !== 2) [.18, .5, .8].slice(0, s === 1 ? 1 : S.e < .4 ? 1 : 3).forEach((t, i) => { const [x, z] = hh(S.u0 + lt * t, w, ou * (ile ? .72 * E : 1)); if (libre(x, z, 1.2)) F.plaquettes(D, 'q' + i, x, z, od(x, z), [.95, .72, .85][i]); });
        });
        else if (S.m === 'agro' && !av) rows.forEach((w, ri) => {
          for (let i = 0; i < S.n; i++) { if ((i + (S.n > 2 ? S.n - 1 : 0)) % 4) continue; const l = lt / S.n, a = S.u0 + l * i; for (let j = 0; j < (peu ? 3 : 5); j++) { const [x, z] = hh(a + l * (j + .5) / 5, w, (rn() - .5) * .6); if (libre(x, z, .7)) F.souche(D, 's' + ri + i + j, x, z, od(x, z), .8 + rn() * .5); } if (s === 3 || s === 0) { const [x, z] = hh(a + l * .5, w, ou * (ile ? .7 * E : 1)); if (libre(x, z, 1)) F.plaquettes(D, 'q' + ri + i, x, z, od(x, z), .52); } }
        });
        if (cei) { const w = rows[rows.length - 1], n = peu ? 12 : 22, a = S.m ? S.u0 : CT(b)[0] - 6 * E / 1.4, c = S.m ? S.u1 : CT(b)[0] + 6 * E / 1.4; for (let i = 0; i < n; i++) { const [x, z] = hh(lerp(a, c, (i + .5) / n), w, ile ? .8 * E : 1.12); if (!libre(x, z, .8)) continue; const k = (.3 + hz(i, 1, 1) * .08) * ES; D.objet('c' + i, x, z, 0); D.houppier('c' + i, 'chene', x, D.b[1] + (.34 - .3) * ES, z, k, k * .92, 0, [.92, 1.02, .85]); D.b[1] -= .3; D.pose(prims().dome, (p, y) => mixC(C('#54422e'), C('#5f6a34'), clamp(y * 1.3, 0, 1)), 0, [0, .22, 0, 0, 0, 0, (c - a) / n * 1.5, .34, .5]); } }
      } else if (b === 'foret') {
        const dansCoupe = (x, z, q) => q.c === RG.coupe;
        if (S.m === 'trad') {
          for (const n of ['chene', 'hetre']) { const e = espece[n]; if (!e) continue; let k = 0; for (const it of e.inst) { if (k >= (peu ? 5 : 9)) break; if (point(S, it.x, it.z, true).m > .1 && Z.k === 1.12) F.anneau(D, 'a' + n + k++, it.x, sol(it.x, it.z), it.z, 0, (n === 'chene' ? .33 : .24) * it.sc * 1.12 * Math.hypot(it.m[0], it.m[1], it.m[2])); } } // un anneau clair sur les arbres réservés
          if (!av) { epars(peu ? 5 : 12, .7, dansCoupe, (x, z, i) => F.souche(D, 's' + i, x, z, od(x, z), 1.1)); if (s === 3 || s === 0) { epars(1, 1, (x, z, q) => q.c === RG.coupe && q.m > .8, (x, z) => F.charbonniere(D, 'm', x, z, .8), 1.1); epars(peu ? 2 : 4, 1.5, (x, z, q) => q.c === RG.coupe && (!D.fumee || Math.hypot(x - D.fumee[0], z - D.fumee[2]) > 1.7), (x, z, i) => F.stere(D, 'b' + i, x, z, od(x, z), .1 + i * .3), .8); } }
        } else if (S.m === 'int') {
          const um = lerp(S.u0, S.u1, .6), jeune = p => p[0] * FX + p[1] * FZ < um; S.gr.L.forEach((p, i) => {
            const j = jeune(p), o_ = od(p[0], p[1]), y = sol(p[0], p[1]); if (j && (av || s === 3)) return; const k = (j ? [.12, .17, .21][s] : .36 + .04 * hz(i, 1, 1)) * ES; if (j) F.gaine(D, 'g' + i, p[0], p[1], o_); D.houppier('g' + i, 'chene', p[0], y - (j ? 0 : .1), p[1], k * .9, k * (j ? 1.25 : 1.15), o_, [1.02, 1.04, .9]);
          });
          if (!av) { epars(peu ? 9 : 24, .8, (x, z, q) => x * FX + z * FZ < um - .3 && q.c !== RG.orniere, (x, z, i) => F.souche(D, 's' + i, x, z, od(x, z), 1.25)); if (s === 3 || s === 0) epars(peu ? 1 : 2, 3, (x, z, q) => q.m > .8 && x * FX + z * FZ < um - 1.2, (x, z, i) => F.grumes(D, 'q' + i, x, z, od(x, z), .15 + i * .2, 6, 2.6)); }
        } else if (S.m === 'agro') {
          const hors = (x, z) => S.troue.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - z)), 9); epars(3, 1.6, (x, z, q) => q.c === RG.litiere && hors(x, z) < 2.6, (x, z, i) => F.boisMort(D, 'l' + i, x, z, 0, i * 1.9, 1.3 + i * .3));
          if (!av && s !== 2) S.troue.forEach((q, i) => { F.souche(D, 's' + i, q[0], q[1], od(q[0], q[1]), 1.5); }); if (hiver || (s === 0 && !av)) epars(peu ? 1 : 2, 3, (x, z, q) => hors(x, z) > .7 && hors(x, z) < 1.3 && q.m > .6, (x, z, i) => F.grumes(D, 'q' + i, x, z, od(x, z), PI / 2 - .1, 3, 1.9));
        }
        if (S.il) { const [x0, z0] = S.il, n = peu ? 4 : 9; for (let i = 0; i < n; i++) { const a = i * 2.4 + .6, q = .5 + 1.35 * Math.sqrt(i / n); F.boisMort(D, 'L' + i, x0 + Math.cos(a) * q, z0 + Math.sin(a) * q, 0, a * 1.7, 1.5 + (i % 3) * .4); } for (let i = 0; i < (peu ? 2 : 4); i++) { const a = i * 1.75 + .2; F.chandelle(D, 'c' + i, x0 + Math.cos(a) * 1.3, z0 + Math.sin(a) * 1.3, 0, 1.15 + hz(i, 2, 8) * .8); } }
      } else {
        const rive = (sl, d) => { cours(sl); const q = CO.tx > 0 ? 1 : -1; return [CO.x - CO.tz * d * q, CO.z + CO.tx * d * q, Math.atan2(-CO.tz, CO.tx)]; }, lt = S.u1 - S.u0;
        if (S.m === 'trad') {
          const n = Math.max(2, Math.round((ile ? 7 : 6) * S.e)); for (let i = 0; i < n; i++) { const d = (i % 3 === 2 ? -1 : 1) * 1.3 * E, [x, z] = rive(S.u0 + lt * (i + .5) / n, ile ? d : d * 1.15); if (point(S, x, z).m < .05) continue; const k = 1.05 + hz(i, 4, 3) * .2, y = sol(x, z), tk = av === 'coupe' ? 1 : [.6, .85, 1, 0][s], kk = .56 * ES * k * tk; F.trogne(D, 't' + i, x, z, od(x, z), i * 1.7, k, C('#6f654d'), !tk); D.houppier('t' + i, 'saule', x, y + 1.1 * k * ES - 1.35 * kk * 1.1, z, kk, kk * 1.1, od(x, z), [1.12, 1.06, .95]); }
          if (av !== 'coupe' && (s === 3 || s === 0)) { let p = null; for (const f of [.5, .42, .6, .3, .7, .2, .85]) { const q = rive(S.u0 + lt * f, (ile ? 1.2 : 1.9) * E); const w = S.seuil ? (cours(S0R + (ile ? 1.6 * E : 1.4)), Math.hypot(CO.x - q[0], CO.z - q[1])) : 9; if (libre(q[0], q[1], 1) && bord(2, q[0], q[1]) > .3 && w > 3.4) { p = q; break; } } if (p) { const o_ = od(p[0], p[1]); F.bassin(D, 'v', p[0], p[1], 0); for (let i = 0; i < (peu ? 5 : 9); i++) { const a = i * 2.4, q = i ? .52 * ES : 0; F.botte(D, 'o' + i, p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, clamp(o_ + i * .03, 0, .95), s === 0 ? OSIERB : OSIER, i ? Math.sin(a) : 0); } } }
        } else if (S.m === 'int') {
          S.gr.L.forEach((p, i) => { const rc = p[3] === S.rc, t = rc && !av ? [.3, .38, .46, 0][s] : 1, y = sol(p[0], p[1]), k = .8 * ES * t * (.97 + .06 * hz(i, 2, 2)), o_ = od(p[0], p[1]); D.houppier('g' + i, 'peuplier', p[0], y - .02, p[1], k * .8, k, o_, [1, 1, .95]); if (rc && !av) F.souche(D, 's' + i, p[0] + .12, p[1] + .1, o_, 1); });
          if (hiver) { const R = S.gr.L.filter(p => p[3] === S.rc), p = R[Math.floor(R.length / 2)]; if (p) F.grumes(D, 'q', p[0] + S.dx * S.gr.p * .5, p[1] + S.dz * S.gr.p * .5, od(p[0], p[1]), Math.atan2(-S.dz, S.dx), 5, 2.4); }
        } else if (S.m === 'agro' && !av) { epars(peu ? 2 : 4, .8, (x, z) => Z.k < .4 && Z.k !== .42, (x, z, i) => F.souche(D, 's' + i, x, z, od(x, z), 1.1)); if (s === 3 || s === 0) epars(1, 1, (x, z) => Z.k < .4, (x, z) => F.stere(D, 'b', x, z, od(x, z), .3), .7); }
        if (S.seuil) { // seuil effacé : les pierres sont rangées sur la rive ; il ne barre encore le lit qu'au début du geste
          const c = cours(S0R + (ile ? 1.6 * E : 1.4)), x0 = c.x, z0 = c.z, tx = c.tx, tz = c.tz, la = (ile ? .95 * E : 1.15), n = peu ? 5 : 7, ry = Math.atan2(-tz, tx) + PI / 2, P_ = prims(), pi = C('#a39c8c');
          if (av === 'effacement') { for (let i = 0; i < n; i++) { const q = (i + .5) / n * 2 - 1; D.objet('w' + i, x0 - tz * q * la, z0 + tx * q * la, .1 + .8 * i / n); D.b[1] = WATER_Y - .22; D.pose(P_.boite, mulC(pi, .8 + .35 * hz(i, 2, 6)), ry, [0, .2 / ES, 0, 0, (hz(i, 1, 6) - .5) * .3, 0, la * 2.15 / n / ES, .5 / ES, .5]); } D.objet('we', x0, z0, .85); D.b[1] = WATER_Y - .2; D.pose(P_.boite, C('#dfeaea'), ry, [0, .34 / ES, 0, 0, 0, 0, la * 1.5 / ES, .06, .62]); }
          else for (let i = 0; i < n + 1; i++) { const co = i % 2 ? 1 : -1, d = (la + .28 + .22 * hz(i, 3, 6)) * co, l = (Math.floor(i / 2) - 1.2) * .5; D.objet('z' + i, x0 - tz * d + tx * l, z0 + tx * d + tz * l, .15 + .75 * i / n); D.pose(P_.boite, mulC(pi, .8 + .35 * hz(i, 2, 6)), i * 1.3, [0, ile ? .1 : .2, 0, .2, 0, .15, .44, .34, .36]); }
          D.seuil = [x0, z0, tx, tz, la];
        }
      }
      return D;
    }
    function encombre(S, x, z, ray) { for (const n in espece) { const e = espece[n], ty = e.def.type; if (e.bio !== S.b || ty !== 'arbre') continue; for (const it of e.inst) if (Math.hypot(it.x - x, it.z - z) < ray && point(S, it.x, it.z, true).k > .5) return true; } return false; }

    // ----- état d'un milieu -----
    const P = {}, F3 = { bocage: 'x', foret: 'y', ripisylve: 'z' }; let maille = null, ver = 1, sale = {}, aLier = false;
    const ouvert = b => !r.bvis[b] || r.bvis[b].v >= 1, salir = b => { ver++; sale[b] = true; };
    // un seul maillage pour les trois milieux : refait quand l'un d'eux change
    function souder() {
      aLier = false; const n = { P: [], N: [], U: [], C: [], I: [], B: [], E: [] }; let n0 = 0;
      for (const b in P) { const p = P[b], m = MIL.indexOf(b); if (!p.ouv) continue; for (const [D, autre, sens] of [[p.D, p.D0, 1], [p.D0, p.D, -1]]) { if (!D || !D.l.n) continue; const l = D.l, garde = i => sens > 0 || !autre || !autre.cles[D.cle[i]], idx = new Int32Array(l.n).fill(-1);
        for (let i = 0; i < l.n; i++) { if (!garde(i)) continue; idx[i] = n0++; const j = i * 3; n.P.push(l.P[j], l.P[j + 1], l.P[j + 2]); n.N.push(l.N[j], l.N[j + 1], l.N[j + 2]); n.C.push(l.C[j], l.C[j + 1], l.C[j + 2]); n.B.push(D.B[i * 4], D.B[i * 4 + 1], D.B[i * 4 + 2], D.B[i * 4 + 3]); n.E.push(m, sens > 0 ? (autre && autre.cles[D.cle[i]] || p.f >= 1 ? 0 : 1) : -1); }
        for (let i = 0; i < l.I.length; i += 3) if (idx[l.I[i]] >= 0) n.I.push(idx[l.I[i]], idx[l.I[i + 1]], idx[l.I[i + 2]]); } }
      const vieux = maille && maille.geometry; if (!n0) { if (maille) { r.grp.remove(maille); vieux.dispose(); maille = null; } return; }
      const gm = new T.BufferGeometry(), at = (k, a, t) => gm.setAttribute(k, new T.Float32BufferAttribute(a, t)); at('position', n.P, 3); at('normal', n.N, 3); at('color', n.C, 3); at('aBase', n.B, 4); at('aEt', n.E, 2); gm.setIndex(n.I);
      if (!maille) { maille = new T.Mesh(gm, M.obj); maille.customDepthMaterial = M.objO; maille.castShadow = maille.receiveShadow = true; maille.layers.enable(2); maille.frustumCulled = false; r.grp.add(maille); } else { maille.geometry = gm; vieux.dispose(); }
    }
    // houppiers : un maillage instancié par espèce, un second pour l'ombre (silhouette de la flore)
    const HP = {}, CAP = 110, _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _y = new T.Vector3(0, 1, 0);
    function houppes(esp) {
      if (HP[esp]) return HP[esp]; const F = o.flore(esp), Fl = window.SylveFlore, mk = (geo, mat) => { const im = new T.InstancedMesh(geo, mat, CAP); im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.count = 0; im.visible = false; r.grp.add(im); return im; };
      const im = mk(F.g[F.g.length - 1], F.mat), om = mk(F.g[2] && Fl && Fl.fonte ? Fl.geometrie(esp, 3) : F.g[1], F.mat); im.instanceColor = om.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); om.instanceMatrix = im.instanceMatrix;
      im.receiveShadow = true; om.layers.set(2); om.castShadow = true; if (F.ombre) om.customDepthMaterial = F.ombre; return (HP[esp] = { im, om, F, sale: true, n: 0 });
    }
    function poserHouppes(cam) {
      for (const esp in HP) {
        const H = HP[esp], e = H.im.instanceMatrix.array, c = H.im.instanceColor.array, pal = H.F.mat.userData ? H.F.mat.userData.usure | 0 : 0; let n = 0, dm = 1e9;
        for (const b in P) { const p = P[b]; if (!p.ouv) continue; const us = r.us[b] ? r.us[b].vq : 0, f = p.f; for (const k in p.cour) { const q = p.cour[k]; if (q.esp !== esp || n >= CAP) continue; const w = f >= 1 ? 1 : lisse(0, 1, front(f, q.o)), kx = lerp(q.a.k, q.k, w), ky = lerp(q.a.ky, q.ky, w); if (ky < .012) continue; const y = lerp(q.a.y, q.y, w);
          _m.compose(_p.set(q.x, y, q.z), _q.setFromAxisAngle(_y, hz(q.x, q.z, 1) * TAU), _s.set(kx, ky, kx)); _m.toArray(e, n * 16); const t = .9 + hz(q.x, q.z, 2) * .2; c[n * 3] = q.t[0] * t; c[n * 3 + 1] = q.t[1] * t; c[n * 3 + 2] = q.t[2] * t + (pal ? 4 * Math.round(us * pal) : 0); n++; } }
        H.n = H.im.count = H.om.count = n; H.im.visible = n > 0; H.om.visible = n > 0 && Q > 0; H.im.instanceMatrix.needsUpdate = H.im.instanceColor.needsUpdate = true; H.sale = false;
      }
    }
    function lod(cam) { // modèle détaillé quand la caméra est tout près d'une plantation ou d'un têtard
      const Fo = window.SylveFlore && window.SylveFlore.fonte; for (const esp in HP) { const H = HP[esp], G_ = H.F.g; if (!H.n || G_.length < 3) continue; let q = G_[2]; if (Fo && Q > 0) { let d = 1e9; for (const b in P) for (const k in P[b].cour) { const c = P[b].cour[k]; if (c.esp === esp) d = Math.min(d, (c.x - cam.x) ** 2 + (c.y - cam.y) ** 2 + (c.z - cam.z) ** 2); } if (d < Math.min(400, Fo.value.y * Fo.value.y)) q = G_[1]; } if (H.im.geometry !== q) H.im.geometry = q; }
    }

    function definir(b, e, net) {
      if (!ile && b !== r.mode) return; const S = lire(b, e), p = P[b] || (P[b] = { S: null, S0: null, D: null, D0: null, f: 1, vit: 0, veut: null, cour: {}, geste: null, ouv: false, part: 0 });
      const c = JSON.stringify(S); if (c === p.cle0 && p.veut) return; p.cle0 = c; p.veut = S; net = net || G.RM; if (!ouvert(b)) { if (p.S) appliquer(b, null, true); return; } appliquer(b, S, net);
    }
    function appliquer(b, S, net, vit) {
      const p = P[b]; if (p.f < 1) { p.f = 1; } p.geste = null; ranger(); p.ouv = true; p.S0 = p.S; p.D0 = p.D; p.S = S;
      if (S) { etendre(S); S.J = parcours(S); }
      const m = MIL.indexOf(b), oM = N1 * 3; for (let k = 0; k < N1; k += 4) if (data[oM + k + m]) for (let h = 0; h < 4; h++) data[k + h] = data[N1 + k + h]; // la couche « maintenant » devient « avant »
      peindre(b, S, 1); const D = p.D = S ? semer(S) : null, vieux = p.cour, neuf = {}; p.cour = neuf; p.fumee = D && S.s === 3 ? D.fumee : null;
      for (const k in vieux) { const v = vieux[k]; if (v.ky > 0) neuf[k + '-'] = Object.assign({}, v, { a: v, k: 0, ky: 0 }); }
      if (D) for (const k in D.cour) { const n = D.cour[k], v = neuf[k + '-']; if (v && v.esp === n.esp && Math.hypot(v.x - n.x, v.z - n.z) < .05) { n.a = v.a; delete neuf[k + '-']; } else n.a = { k: 0, ky: 0, y: sol(n.x, n.z) }; neuf[k] = n; houppes(n.esp); }
      p.f = net ? 1 : 0; p.vit = 1 / (vit || 1.5); percher(b); if (net) finFront(b); aLier = true; for (const e in HP) HP[e].sale = true; salir(b);
    }
    function finFront(b) { const p = P[b]; p.f = 1; p.D0 = null; p.S0 = p.S; for (const k in p.cour) if (!(p.cour[k].ky > 0)) delete p.cour[k]; else p.cour[k].a = p.cour[k]; aLier = true; for (const e in HP) HP[e].sale = true; }

    // ----- oiseaux perchés : l'arbre qui les porte garde sa taille ; ils ne visent plus les arbres coupés -----
    const HOTES = [], VUS = []; for (const a of r.animaux) if (MIL.indexOf(a.sp.bio) >= 0 && a.y - g.height(a.x, a.z) > .6) { let m = .5, h = null; for (const n in espece) { const e = espece[n]; if (e.bio === a.sp.bio && e.def.type.startsWith('arb')) for (const it of e.inst) { const d = Math.hypot(it.x - a.x, it.z - a.z); if (d < m) { m = d; h = it; } } } if (h) HOTES.push(h); if (a.opt && a.opt.cibles) VUS.push({ b: a.sp.bio, L: a.opt.cibles, tout: a.opt.cibles.slice() }); }
    function percher(b) { const S = P[b].S; for (const v of VUS) if (v.b === b) { v.L.length = 0; for (const c of v.tout) if (!S || point(S, c.x, c.z, true).m < 0 || Z.k > .7 || HOTES.some(h => Math.hypot(h.x - c.x, h.z - c.z) < .1)) v.L.push(c); } }

    // ----- lecture par l'herbe de fond et par les plantes du joueur -----
    const LU = { k: 1, ky: 1, r: 0, g: 0, b: 0, x: 0, z: 0 }, PL = { k: 1, r: 1, g: 1, b: 1, sol: false };
    function herbe(b, H) {
      const p = P[b]; if (!p || !p.ouv || (!p.S && !p.S0)) return null; let q = H.agb; if (!q) q = H.agb = { v: 0, a: new Uint8Array(H.n), b: new Uint8Array(H.n), o: new Float32Array(H.n) };
      if (q.v !== ver) { q.v = ver; const S = p.S || p.S0; for (let i = 0; i < H.n; i++) { const x = H.M0[i * 16 + 12], z = H.M0[i * 16 + 14]; q.a[i] = point(p.S0, x, z).m > 0 ? Z.c : 0; q.b[i] = point(p.S, x, z).m > 0 ? Z.c : 0; q.o[i] = q.a[i] || q.b[i] ? ordre(S, x, z) : 0; } } return q;
    }
    function touffe(b, q, i, col) {
      const ia = q.a[i], ib = q.b[i]; if (!ia && !ib) return false; const f = front(P[b].f, q.o[i]), j = i * 3, h1 = (i * .754877) % 1; let k = 0, h = 0, cr = 0, cg = 0, cb = 0;
      for (let n = 0; n < 2; n++) { const w = n ? f : 1 - f, c = LC[n ? ib : ia]; if (w <= 0) continue; if (!c) { k += w; h += w; cr += col[j] * w; cg += col[j + 1] * w; cb += col[j + 2] * w; continue; } const g1 = h1 < c.d ? w : 0; k += g1 * c.l; h += g1 * c.h; cr += lerp(col[j], c.herbe[0], c.mh) * w; cg += lerp(col[j + 1], c.herbe[1], c.mh) * w; cb += lerp(col[j + 2], c.herbe[2], c.mh) * w; }
      LU.k = k; LU.ky = h; LU.r = cr; LU.g = cg; LU.b = cb; return true;
    }
    // taille d'un pied du joueur ; ni sa place, ni sa teinte, ni son compte ne changent
    function pied(b, it, s) {
      const p = P[b]; if (!p || !p.ouv || (!p.S && !p.S0)) return false;
      if (it.bv !== ver) { it.bv = ver; const lig = s.def.type === 'arbre' || s.def.type === 'arbuste', hote = lig && HOTES.indexOf(it) >= 0, t = S => { if (point(S, it.x, it.z, true).m < 0) return 1; if (hote) return Math.max(1, Z.k); let k = lig ? Z.k : Z.kh; if (lig && S.m === 'trad' && S.b !== 'foret') { const D = S === p.S ? p.D : p.D0; if (D) for (const c in D.cour) if (Math.hypot(D.cour[c].x - it.x, D.cour[c].z - it.z) < .85) k = Math.min(k, .26); } return k; }; it.ba = t(p.S0); it.bb = t(p.S); it.bo = it.ba !== it.bb ? clamp(ordre(p.S || p.S0, it.x, it.z) + (hz(it.x, it.z, 5) - .5) * .05, 0, 1) : 0; }
      if (it.ba === 1 && it.bb === 1) return false; PL.k = it.ba === it.bb ? it.bb : lerp(it.ba, it.bb, lisse(0, 1, front(p.f, it.bo))); return true;
    }

    // ----- gestes -----
    let vol = null, hor = 0, emis = 0, eng = null, vole = false; const LP = { x: 0, z: 0, c: 0 };
    const ranger = () => { if (eng) { r.grp.remove(eng.im); eng.im.geometry.dispose(); eng = null; } };
    const volutes = () => { if (!vol && !vole) { vole = true; vol = K.volutes(22, 2.2, .8); if (vol) r.grp.add(vol.objet); } return vol; };
    function geste(b, nom) {
      const p = P[b]; if (!p || !p.S || !p.ouv || G.RM || !GESTES[b] || GESTES[b].indexOf(nom) < 0) return false; const S = p.S;
      if (nom === 'effacement' ? !S.seuil : !S.m || !S.J) return false; if (nom === 'plessage' && S.m !== 'trad' || nom === 'plantation' && (S.m !== 'int' || S.s === 3)) return false;
      for (const k in P) if (P[k].geste) { if (k !== b && P[k].geste.t < P[k].geste.dur) { finFront(k); salir(k); } P[k].geste = null; } // un seul geste à la fois : le nouveau remplace le précédent
      appliquer(b, Object.assign({}, S, nom === 'plantation' ? { s: 3 } : { av: nom }), true); const fin = Object.assign({}, S, { av: '' });
      const genre = Q === 0 ? null : nom === 'effacement' ? 'pelle' : nom !== 'coupe' || S.m === 'trad' ? null : b === 'bocage' ? 'dechiqueteuse' : b === 'foret' || S.m === 'int' ? 'debusqueur' : null;
      const dur = nom === 'effacement' ? 8 : genre ? clamp(S.J.long / 2.6, 6, 8) : 5; appliquer(b, fin, false, dur); p.vit = 0; const q = p.geste = { nom, t: 0, dur, genre, roule: 0, cap: null, x: 0, z: 0 }; volutes();
      if (genre) { const x = engin(genre, S.m || 'agro'), im = new T.Mesh(x.g, M.eng); im.customDepthMaterial = M.engO; im.castShadow = im.receiveShadow = true; im.layers.enable(2); im.frustumCulled = false; r.grp.add(im); eng = { im, axe: x.axe }; }
      bouger(b, 0); return true;
    }
    const _r = new T.Matrix4(), pivot = (N, a, t) => { N.makeTranslation(a[0], a[1], 0); _r.makeRotationZ(t); N.multiply(_r); _r.makeTranslation(-a[0], -a[1], 0); N.multiply(_r); };
    function bouger(b, dt) {
      const p = P[b], q = p.geste; q.t += dt; const k = clamp(q.t / q.dur, 0, 1), fin = q.dur + (eng ? .7 : 0); p.f = Math.min(k, .9999); if (q.t >= fin) { ranger(); p.geste = null; finFront(b); salir(b); return false; }
      const ech = lisse(0, .5, q.t) * (1 - lisse(q.dur + .1, fin, q.t)), S = p.S;
      if (q.nom === 'effacement') { // descend, saisit une pierre, pivote vers la rive, la pose
        const D = p.D.seuil; if (eng) { const d = -(D[4] + .75), co = D[2] > 0 ? -1 : 1, x = D[0] - D[3] * d * co, z = D[1] + D[2] * d * co; q.x = x; q.z = z; const os = M.os, c = q.t / 2 % 1, ph = c < .3 ? lisse(0, .3, c) : c < .5 ? 1 : 1 - lisse(.72, 1, c), piv = lisse(.36, .56, c) * (1 - lisse(.76, .98, c)) * 1.5, fl = lerp(.72, -.22, ph) + lisse(.32, .46, c) * (1 - lisse(.74, .96, c)) * .85, br = lerp(-1.5, -1.05, ph) - (c > .18 && c < .5 ? lisse(.18, .32, c) * .5 : c >= .5 ? .5 * (1 - lisse(.7, .95, c)) : 0), go = c > .58 && c < .8 ? .9 : -.7;
          os[0].identity(); os[1].makeRotationY(piv); os[2].makeRotationY(piv); _r.makeTranslation(.28, .58, -.1); os[2].multiply(_r); _r.makeRotationZ(fl); os[2].multiply(_r); os[3].copy(os[2]); _r.makeTranslation(1, 0, 0); os[3].multiply(_r); _r.makeRotationZ(br); os[3].multiply(_r); os[4].copy(os[3]); _r.makeTranslation(.76, 0, 0); os[4].multiply(_r); _r.makeRotationZ(go); os[4].multiply(_r);
          eng.im.position.set(x, sol(x, z), z); eng.im.rotation.set(0, Math.atan2(z - D[1], D[0] - x), 0); eng.im.scale.setScalar(Math.max(.001, ech * ES)); }
        if (vol && (emis -= dt) <= 0) { emis = .3; vol.emettre(D[0] + D[2] * .4, WATER_Y + .1, D[1] + D[3] * .4, D[2] * 1.2, .05, D[3] * 1.2, .4); } return true;
      }
      suivre(S.J, k, LP); const x = LP.x, z = LP.z; if (q.cap === null) q.cap = LP.c; const d = Math.atan2(Math.sin(LP.c - q.cap), Math.cos(LP.c - q.cap)); q.cap += clamp(d, -dt * 3.6, dt * 3.6);
      if (eng) { const roule = q.t && dt ? Math.hypot(x - q.x, z - q.z) : 0; q.roule += roule; const c = Math.cos(q.cap), s = -Math.sin(q.cap); eng.im.position.set(x, sol(x, z), z); eng.im.rotation.set(0, q.cap, Math.atan2(sol(x + c * .5, z + s * .5) - sol(x - c * .5, z - s * .5), 1), 'YXZ'); eng.im.scale.setScalar(Math.max(.001, ech * (ile ? 1.1 : 1))); M.os[0].identity(); M.os[3].identity(); M.os[4].identity(); pivot(M.os[1], eng.axe[1], -q.roule / Math.max(.1, eng.axe[1][1])); pivot(M.os[2], eng.axe[2], -q.roule / Math.max(.1, eng.axe[2][1])); }
      q.x = x; q.z = z;
      if (vol && k < 1 && (emis -= dt) <= 0) { const c = Math.cos(q.cap), s = -Math.sin(q.cap), y = sol(x, z); if (q.genre === 'dechiqueteuse') { emis = .1; vol.emettre(x - c * .8, y + 1.4, z - s * .8, -s * .9 * (S.b === 'bocage' ? 1 : 1), .3, -Math.abs(c) * 1.1, .42); } else { emis = .2; vol.emettre(x - c * 1.2 + Math.sin(q.t * 9) * .3, y + .2, z - s * 1.2 + Math.cos(q.t * 7) * .3, Math.sin(q.t * 5) * .3, .3, Math.cos(q.t * 4) * .3, .5); } }
      return true;
    }

    // ----- chaque image -----
    let majT = 0, fumT = 0, usAv = '';
    const mSol = r.terrain.dessus.material;
    const api = {
      donnees: P, definir, geste, herbe, touffe, pied, LU, PL,
      maj(dt, cam) { // rend vrai pendant une transition ou un geste ; la fumée suit la cadence d'ambiance
        let actif = false; hor += dt;
        for (const b in P) {
          const p = P[b], ou = ouvert(b); if (ou !== p.ouv) { if (ou && p.veut) appliquer(b, p.veut, G.RM); p.ouv = ou; aLier = true; for (const e in HP) HP[e].sale = true; }
          if (p.geste) { actif = true; bouger(b, dt); if ((majT -= dt) <= 0) { sale[b] = true; majT = .05; } for (const e in HP) HP[e].sale = true; }
          else if (p.f < 1) { actif = true; p.f = G.RM ? 1 : Math.min(1, p.f + dt * p.vit); sale[b] = true; for (const e in HP) HP[e].sale = true; if (p.f >= 1) { finFront(b); if (!p.S) p.S0 = null; salir(b); } }
          U.uAgbF.value[F3[b]] = p.f;
        }
        { let k = ''; for (const b in P) k += (r.us[b] ? r.us[b].vq : 0) + ' '; if (k !== usAv) { usAv = k; for (const e in HP) HP[e].sale = true; } }
        if (aLier) souder(); for (const e in HP) if (HP[e].sale) { poserHouppes(); break; } if (cam) lod(cam);
        if (!G.RM && Q > 0 && dt > 0 && (fumT -= dt) <= 0) { fumT = .5; for (const b in P) { const q = P[b]; if (q.fumee && q.f >= 1 && q.ouv && !eng && volutes()) vol.emettre(q.fumee[0], q.fumee[1], q.fumee[2], .35, 1.5, .1, .55); } }
        if (vol) vol.maj(hor); return actif;
      },
      sales() { let q = null; for (const b in sale) { q = sale; break; } if (q) sale = {}; return q; },
      actif() { for (const b in P) if (P[b].S || P[b].f < 1 || P[b].veut) return true; return false; },
      afficher() { U.tAgb.value = tex; U.uAgbB.value.set(-W, -DP, 2 * W, 2 * DP); U.uAgbT.value.set(1 / tw, 1 / th); variante(mSol, 'AGRBOIS', true); },
      qualite(q) { const av = Q; Q = q; for (const e in HP) HP[e].sale = true; if ((av === 0) === (q === 0)) return; for (const b in P) if (P[b].S) { const v = P[b].veut || P[b].S; appliquer(b, Object.assign({}, v), true); } },
      etat() { const e = { objets: maille ? maille.geometry.index.count / 3 : 0, houppiers: {}, milieux: {} }; for (const k in HP) e.houppiers[k] = HP[k].n; for (const b in P) { const p = P[b]; e.milieux[b] = { methode: p.S && p.S.m ? b + '-' + p.S.m : null, part: +p.part.toFixed(3), front: p.f, geste: p.geste ? p.geste.nom : null }; } return e; },
      liberer() {
        ranger(); if (maille) { r.grp.remove(maille); maille.geometry.dispose(); maille = null; } for (const e in HP) { [HP[e].im, HP[e].om].forEach(im => { r.grp.remove(im); im.dispose(); }); delete HP[e]; }
        if (vol) { r.grp.remove(vol.objet); vol.liberer(); vol = null; } for (const v of VUS) { v.L.length = 0; v.tout.forEach(c => v.L.push(c)); } tex.dispose(); if (U.tAgb.value === tex) U.tAgb.value = vide; for (const b in r.herbes) r.herbes[b].agb = null;
      }
    };
    return api;
  };
  Object.assign(G.agraireBois, { MILIEUX: MIL, METHODES, AMENAGEMENTS: AMEN, GESTES, eteindre(r) { variante(r.terrain.dessus.material, 'AGRBOIS', false); } });
})();
