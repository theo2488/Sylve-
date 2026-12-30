// Sylve, moteur 3D : les pratiques agricoles de la friche, de la prairie et de la mare (« le parcellaire habité »).
// Le motif des cultures se lit dans ce qui existe déjà : le sol est peint dans le pixel (une seule texture par monde) et les touffes d'herbe
// de fond placées sur la parcelle sont reteintes, raccourcies, éclaircies et alignées en rangs. S'y ajoutent un maillage d'objets par milieu,
// un troupeau instancié et, le temps d'un geste, un engin.
// Aucune plante du joueur n'est retirée ni déplacée. Contrat complet dans docs/moteur.md, « Pratiques agricoles ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.effets) return;
  const { RNG, clamp, lisse, lerp, C, mixC, mulC, variante } = G.outils, K = G.effets, { Lot } = K, PI = Math.PI, TAU = PI * 2;
  const WATER_Y = G.WATER_Y, RANG = .42;       // écart entre deux rangs, en unités

  // =====================================================================
  //  CULTURES : ce que deviennent le sol, l'herbe de fond et les plantes du joueur sur une parcelle
  // =====================================================================
  // sol : couleur du sol ; sil : force des sillons ou des rangs ; herbe : couleur des touffes ; h, l : hauteur et largeur des touffes ;
  // d : part des touffes gardées ; rang : alignement sur les rangs (0 à 1) ; fl : couleurs de fleurs, pf : part des touffes fleuries ;
  // pk : taille des plantes du joueur ; tp : part de leur teinte prise à la culture ; pat : le bétail peut y paître
  const FLEURS = ['#8a63d8', '#f4f0e2', '#f0c93a', '#d9688f'];
  const def = (sol, sil, herbe, h, l, d, rang, pk, tp, o) => Object.assign({ sol: C(sol), sil, herbe: C(herbe), h, l, d, rang, pk, tp, a: 1, fl: null, pf: 0, pat: false }, o || {});
  const CULT = {
    rien: null,
    // terres
    terre: def('#664f3d', .95, '#9a7a4c', .3, .5, .05, 1, .4, .35),
    semis: def('#6f5844', .8, '#8fce46', .42, .62, .85, 1, .4, .35),
    bleVert: def('#64772f', .5, '#86bb3c', .95, .95, 1, .75, .5, .45),
    bleOr: def('#cfa250', .45, '#f2c25a', 1.5, 1.05, 1, .6, .42, .75),
    printemps: def('#8b9444', .5, '#b4d45a', .8, .85, 1, .8, .5, .5),
    chaume: def('#d3b36c', .55, '#e2c67e', .34, .7, .8, 1, .4, .5),
    mais: def('#4d5a2a', .75, '#569a34', 1.95, 1.2, 1, 1, .5, .4),
    colza: def('#8f9434', .3, '#a8bf3a', 1.3, 1.1, 1, .4, .5, .5, { fl: ['#f6dc34', '#fbe75a'], pf: .7 }),
    legume: def('#456b30', .35, '#4f9a44', .8, 1.1, 1, .6, .6, .35, { fl: ['#8a63d8', '#a57be0'], pf: .32, pat: true }),
    couvert: def('#48682b', .3, '#5fa23c', .62, 1.15, 1, .55, .55, .4, { pat: true }),
    couvertB: def('#5a7a34', .3, '#86b84e', .5, 1.05, 1, .55, .55, .4, { pat: true }),
    jachere: def('#80924a', 0, '#97b254', .8, 1, 1, 0, .9, .15, { fl: FLEURS, pf: .3, pat: true }),
    lisiere: def('#6f8f40', 0, '#86b346', 1.15, 1.05, 1, 0, 1, 0, { fl: FLEURS, pf: .4 }),
    // prairies
    foinJeune: def('#6f9a3e', 0, '#86bf48', 1.25, 1.1, 1, 0, .95, .1, { fl: FLEURS, pf: .14 }),
    foinMur: def('#a39a4c', 0, '#cdbb5e', 1.75, 1.15, 1, 0, 1, .15, { fl: FLEURS, pf: .22 }),
    foinCoupe: def('#c0b468', 0, '#cfc476', .36, .8, .8, 0, .42, .45, { pat: true }),
    regain: def('#7f9a4c', 0, '#8cac54', .52, .95, 1, 0, .5, .35, { pat: true }),
    herbeA: def('#58713a', 0, '#66863f', .55, 1.1, 1, .3, .42, .55, { pat: true }),
    herbeB: def('#6b7f44', 0, '#7b964b', .5, 1.1, 1, .3, .42, .55, { pat: true }),
    herbeC: def('#8f9c5e', 0, '#9cab66', .32, .9, 1, .3, .38, .55, { pat: true }),
    ourlet: def('#5d6d38', 0, '#77923f', 1.6, 1.25, 1, 0, 1, .05, { fl: FLEURS, pf: .08 }), // herbe haute laissée au bord : la parcelle ne finit pas d'un trait
    parcRas: def('#a3a955', 0, '#b7bf62', .34, .9, .9, 0, .5, .4, { pat: true }),
    parcMoyen: def('#76a844', 0, '#8cc750', .8, 1.05, 1, 0, .75, .2, { pat: true }),
    parcHaut: def('#588a38', 0, '#62a83e', 1.35, 1.1, 1, 0, 1, .05, { fl: FLEURS, pf: .16, pat: true }),
    doree: def('#c5a653', 0, '#e6c566', 1.8, 1.1, 1, 0, 1, .2),
    // rives
    rive: def('#8fa854', 0, '#a3cc60', .36, 1, 1, 0, .3, .3, { pat: true }),
    pietine: def('#83694f', 0, '#a58a58', .3, .6, .07, 0, .34, .3, { pat: true }),
    rampe: def('#b7986a', 0, '#b7a070', .3, .6, .03, 0, .2, .3, { pat: true }),
    vase: def('#5b4634', 0, '#6b5a40', .3, .6, .03, 0, .3, .4),
    bande: def('#7aa046', 0, '#93cc58', 1.45, 1.1, 1, 0, 1, 0, { fl: FLEURS, pf: .45 })
  };
  const NOMS = Object.keys(CULT), RG = {}; NOMS.forEach((n, i) => { RG[n] = i; });
  const LC = NOMS.map(n => CULT[n]);

  const MIL = ['friche', 'prairie', 'mare'], METHODES = ['trad', 'int', 'agro'], AMEN = ['bande', 'curage'];
  const ANG = Math.round(1.2 / PI * 255) / 255 * PI; // direction des rangs, exprimable sur 8 bits (le pixel la relit dans la texture)
  const DX = Math.cos(ANG), DZ = Math.sin(ANG), NX = -DZ, NZ = DX; // D : le long des rangs ; N : en travers

  // ---------- quelle culture en un point ? u : en travers des rangs, de 0 à 1 sur la largeur cultivée ; v : le long, en unités ----------
  const TRAD = { // trois soles : céréale d'hiver, céréale de printemps, jachère pâturée
    0: ['bleVert', 'semis', 'jachere'], 1: ['bleOr', 'printemps', 'jachere'], 2: ['chaume', 'bleOr', 'jachere'], 3: ['semis', 'terre', 'jachere'] };
  const INTE = { 0: ['bleVert', 'semis'], 1: ['bleOr', 'mais'], 2: ['chaume', 'terre'], 3: ['terre', 'terre'] };
  const AGRO = {
    0: ['bleVert', 'legume', 'colza', 'semis', 'couvert', 'printemps'], 1: ['bleOr', 'legume', 'couvertB', 'mais', 'printemps', 'bleOr'],
    2: ['chaume', 'legume', 'couvert', 'bleOr', 'couvertB', 'chaume'], 3: ['couvert', 'legume', 'couvertB', 'couvert', 'bleVert', 'couvertB'] };
  function cultureFriche(S, u, v, x, z) {
    if (S.m === 'trad') { const L = S.grand ? 18 : 12, i = Math.min(L - 1, Math.floor(u * L)), f = u * L - i; if (f < .1 || f > .9) return RG.terre; return RG[TRAD[S.s][Math.floor(i / L * 3)]]; } // lanières étroites, regroupées par sole
    if (S.m === 'int') return RG[INTE[S.s][S.bloc(x, z, u)]];
    const n = S.grand ? 9 : 6, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return f > .86 && i < n - 1 ? RG.lisiere : RG[AGRO[S.s][i % 6]];
  }
  function culturePrairie(S, u, v) {
    if (S.m === 'trad') {
      if (S.s < 2) return u > .76 ? RG.regain : S.s ? RG.foinMur : RG.foinJeune; // un quart laissé à la pâture avant la fauche
      return S.s === 2 ? (u < .16 ? RG.foinMur : RG.foinCoupe) : RG.regain;
    }
    if (S.m === 'int') { const p = Math.floor(u * (S.grand ? 14 : 10)) % 2; if (S.s === 2 && u > .45) return p ? RG.herbeC : RG.herbeB; return p ? RG.herbeA : RG.herbeB; }
    if (u > .9) return RG.doree; // bande non fauchée
    const i = Math.min(3, Math.floor(u / .9 * 4)), n = (i - S.s + 4) % 4; return RG[['parcRas', 'parcHaut', 'parcHaut', 'parcMoyen'][n]]; // 0 : le troupeau y est ; 3 : il en sort
  }
  // a : angle autour de la mare, compté depuis la rive tournée vers le regard (0) vers l'arrière (±1) ; d : distance à la mare
  function cultureMare(S, a, d) {
    const w = Math.abs(a), rampe = Math.abs(a - .2) < .1 * (3 / Math.max(2, d)) ;
    if (S.m === 'agro' && rampe) return RG.rampe;
    if (S.cur && a < -.06 && a > -.06 - .3 * S.e && d < 3.62) return RG.vase;
    if (S.ban && d > S.clo - .5 && d < S.clo + .1) return RG.bande;
    if (S.m === 'trad') return w < .5 * S.e ? RG.rive : 0;
    if (S.m === 'int') return w < .78 * S.e && d < S.clo + .1 ? RG.pietine : 0;
    return S.m && d > S.clo + .05 && w < .8 * S.e ? RG.rive : 0; // autour de la clôture, là où il y a la place (visite de la mare)
  }

  // =====================================================================
  //  UNIFORMES ET SHADERS
  // =====================================================================
  // tAgr : quatre tableaux empilés. 0 : couleur d'avant (racine carrée) et opacité ; 1 : couleur de maintenant ; 2 : ordre de passage, sillons
  // d'avant, sillons de maintenant, direction des rangs ; 3 : milieu (friche, prairie, mare)
  const vide = new T.DataTexture(new Uint8Array(16), 1, 4, T.RGBAFormat);
  const U = { tAgr: { value: vide }, uAgrB: { value: new T.Vector4(0, 0, 1, 1) }, uAgrT: { value: new T.Vector2(1, 1) }, uAgrF: { value: new T.Vector3(1, 1, 1) }, uAgrM: { value: new T.Vector3(1, 1, 1) } };
  G.agraireU = U;
  const PASSE = .05; // longueur du fondu derrière l'engin, sur l'échelle de l'ordre
  const front = (f, ordre, fondu) => fondu ? f : clamp((f * (1 + PASSE) - ordre) / PASSE, 0, 1);
  // Lu par le matériau du sol (terrain.js), dans la variante « AGRAIRE » seulement.
  G.agraireSol = {
    tete: '#ifdef AGRAIRE\nuniform sampler2D tAgr; uniform vec4 uAgrB; uniform vec2 uAgrT; uniform vec3 uAgrF; uniform vec3 uAgrM; float agrE;\n#endif\n',
    corps: `#ifdef AGRAIRE
        {
          vec2 pA = vUv / .42, qA = clamp( ( pA - uAgrB.xy ) / uAgrB.zw, uAgrT * .5, 1. - uAgrT * .5 ), sA = vec2( 1., .25 );
          vec4 cA = texture2D( tAgr, qA * sA ), cB = texture2D( tAgr, qA * sA + vec2( 0., .25 ) ), xA = texture2D( tAgr, qA * sA + vec2( 0., .5 ) ), mA = texture2D( tAgr, qA * sA + vec2( 0., .75 ) );
          float fA = dot( mA.rgb, uAgrF ), kA = mix( clamp( ( fA * ${(1 + PASSE).toFixed(3)} - xA.r ) / ${PASSE.toFixed(3)}, 0., 1. ), fA, step( .5, dot( mA.rgb, uAgrM ) ) );
          vec4 cu = mix( vec4( cA.rgb * cA.rgb, cA.a ), vec4( cB.rgb * cB.rgb, cB.a ), kA ); float sil = mix( xA.g, xA.b, kA );
          float aA = xA.a * 3.14159265, rA = dot( pA, vec2( - sin( aA ), cos( aA ) ) ) * ${(TAU / RANG).toFixed(5)} + ( tB.r - .12 ) * 4.;
          #ifdef USURE
          cu.rgb /= max( 1., dot( vColor.rgb, vec3( .3333 ) ) / 1.3 ); // l'usure éclaircit déjà la teinte du sol : la culture pâlit sans se brûler
          #endif
          sil *= 1. - smoothstep( 30., 75., length( vViewPosition ) ) * .7;
          alb = mix( alb, cu.rgb * ( .66 + tB.r * 2.8 ) * ( 1. + sil * ( sin( rA ) * .42 + sin( rA * 2. + 1. ) * .1 - .08 ) ), cu.a );
          agrE = cu.a * min( 1., .25 + sil );
        }
        #endif
        `,
    fin: '\n#ifdef AGRAIRE\n  gl_FragColor.a = 1. + agrE;\n#endif\n', // au-delà de 1 : la composition y pose moins de neige et moins d'ocre
    brancher(sh) { for (const k in U) sh.uniforms[k] = U[k]; }
  };

  // ---------- matériaux des objets, du bétail et des engins : trois greffes sur le même matériau standard ----------
  const M = {};
  const greffe = (m, cle, tete, normale, pos, frag) => {
    m.onBeforeCompile = sh => {
      if (m.userData.u) for (const k in m.userData.u) sh.uniforms[k] = m.userData.u[k];
      sh.vertexShader = tete + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + normale).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pos);
      if (frag) sh.fragmentShader = frag[0] + '\n' + sh.fragmentShader.replace('#include <color_fragment>', frag[1]);
    };
    m.customProgramCacheKey = () => cle; return m;
  };
  const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .85, metalness: 0, envMapIntensity: .5 }, o || {}));
  const prof = () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  // Objets : chacun sort de terre quand le front l'atteint (aBase = pied et ordre) ; uSens = -1 pour un maillage qui s'en va.
  const T_OBJ = 'attribute vec4 aBase; uniform vec2 uCr;\nfloat agrG(){ float g = clamp( ( uCr.x * 1.1 - max( aBase.w, 0. ) ) / .1, 0., 1. ); g = g * g * ( 3. - 2. * g ); return uCr.y > 0. ? ( aBase.w < - .5 ? 1. : g ) : ( aBase.w < - .5 ? 0. : 1. - g ); }';
  const P_OBJ = 'transformed = mix( aBase.xyz, transformed, agrG() );';
  // Bétail : aM = (poids du cou, amplitude de la patte, phase de la patte, pelage tacheté) ; iA = (tête baissée, phase du pas, amplitude, graine)
  const tBete = d => `attribute vec4 aM; attribute vec4 iA; ${d ? '' : 'varying vec4 vBete;'}
    uniform vec2 uCou;
    vec2 agrR( vec2 p, float a ){ float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
    float agrA(){ return aM.x > 0. ? - aM.x * iA.x : aM.y * iA.z * sin( iA.y + aM.z ); }`; // aM.x sous -5 : patte, dont la hanche est en aM.x + 10
  const P_BETE = '{ float a = agrA(); vec2 o = aM.x > 0. ? uCou : vec2( aM.x + 10., uCou.y * .68 ); if ( aM.x > 0. || aM.x < - 5. ) transformed.xy = o + agrR( transformed.xy - o, a ); }';
  const N_BETE = 'objectNormal.xy = agrR( objectNormal.xy, agrA() );';
  const F_BETE = ['varying vec4 vBete;', `vec3 robe = vec3( 1. );
    { vec3 q = vBete.xyz * vec3( 4.6, 4.2, 4.4 ) + fract( vGraine * vec3( 7.13, 3.71, 5.39 ) ) * 20.;
      float n = sin( q.x + sin( q.z * 1.3 + 1. ) * 1.2 ) + sin( q.y * 1.2 + sin( q.x * .9 ) * 1.4 ) + sin( q.z * 1.4 + q.x * .6 );
      robe = mix( vec3( 1. ), vRobe, vBete.w * smoothstep( - .1, .1, n + uTache ) ); robe *= .93 + .07 * sin( q.x * 5. + sin( q.y * 6. ) ) * sin( q.z * 6. + q.y * 3. ); }
    diffuseColor.rgb *= vCol * robe;`];
  function materiaux() {
    if (M.bete) return M;
    M.bete = cou => { // un matériau par espèce : place du cou et étendue des taches
      const uu = { uCou: { value: new T.Vector2(cou.x, cou.y) }, uTache: { value: cou.t } };
      const m = std({ roughness: .95, envMapIntensity: .15 }); m.emissive = new T.Color(.04, .03, .018); m.userData.u = uu;
      m.onBeforeCompile = sh => {
        for (const k in uu) sh.uniforms[k] = uu[k];
        sh.vertexShader = tBete() + '\nattribute vec3 iR; varying vec3 vRobe; varying vec3 vCol; varying float vGraine;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + N_BETE).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + P_BETE + '\nvBete = vec4( position, aM.w ); vRobe = iR; vCol = color.rgb; vGraine = iA.w;');
        sh.fragmentShader = 'uniform float uTache; varying vec3 vRobe; varying vec3 vCol; varying float vGraine;\n' + F_BETE[0] + '\n' + sh.fragmentShader.replace('#include <color_fragment>', F_BETE[1]);
      };
      m.customProgramCacheKey = () => 'agr-bete';
      const o = greffe(prof(), 'agr-bete-o', tBete(true), '', P_BETE); o.userData.u = { uCou: uu.uCou };
      return { m, o };
    };
    return M;
  }

  // =====================================================================
  //  FORMES
  // =====================================================================
  const PR = {};
  function prims() {
    if (PR.boite) return PR;
    PR.boite = new T.BoxGeometry(1, 1, 1);
    PR.cyl8 = new T.CylinderGeometry(1, 1, 1, 8); PR.cyl10 = new T.CylinderGeometry(1, 1, 1, 10); PR.cyl5 = new T.CylinderGeometry(1, 1, 1, 5); PR.pieu = new T.CylinderGeometry(.8, 1, 1, 4, 1, true);
    PR.cone = new T.ConeGeometry(1, 1, 7, 1, true); PR.dome = new T.SphereGeometry(1, 8, 4, 0, TAU, 0, PI / 2);
    // planche sans bouts : fils et lisses de clôture (8 triangles)
    const f = new T.BoxGeometry(1, 1, 1), g = new T.BufferGeometry(), I = []; for (let i = 12; i < 36; i++) I.push(f.index.array[i]);
    g.setAttribute('position', f.attributes.position); g.setAttribute('normal', f.attributes.normal); g.setAttribute('uv', f.attributes.uv); g.setIndex(I); PR.lisse = g;
    return PR;
  }
  // tube à section elliptique le long de l'axe x : anneaux [x, y, demi-hauteur, demi-largeur], lissé
  const moins = (fin, an) => fin ? an : an.filter((a, i) => i === 0 || i === an.length - 1 || i % 2 === 0); // qualité basse : un anneau sur deux
  function tube(an, n, carre) { // carre < 1 : section aux flancs plats
    const P = [], I = [], L = an.length;
    an.forEach(a => { for (let k = 0; k < n; k++) { const t = k / n * TAU + PI / n; const s = Math.sin(t), c = Math.cos(t), e = carre || 1; P.push(a[0], a[1] + Math.sign(s) * Math.pow(Math.abs(s), e) * a[2], Math.sign(c) * Math.pow(Math.abs(c), e) * a[3]); } });
    for (let i = 0; i < L - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, c = a + n, d = b + n; I.push(a, c, b, b, c, d); }
    [[0, 1], [L - 1, 0]].forEach(([i, s]) => { const c = P.length / 3; P.push(an[i][0], an[i][1], 0); for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; if (s) I.push(c, a, b); else I.push(c, b, a); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // assemble une bête : pièces { g, col, m, cou (poids ou fonction de x), patte [amplitude, phase], tache }
  function bete(pieces) {
    const l = new Lot(), A = [];
    pieces.forEach(p => {
      const n0 = l.n; l.add(p.g, p.col, p.m || []);
      for (let i = n0; i < l.n; i++) A.push(p.cou ? (typeof p.cou === 'function' ? p.cou(l.P[i * 3]) : p.cou) : p.patte ? p.m[0] - 10 : 0, p.patte ? p.patte[0] : 0, p.patte ? p.patte[1] : 0, p.tache || 0);
    });
    const g = l.geo(); g.setAttribute('aM', new T.Float32BufferAttribute(A, 4)); return g;
  }
  // La vache regarde vers +x, sabots à y = 0 ; longueur 1,5, garrot à 0,84. fin : modèle normal ; sinon qualité basse.
  function vache(fin) {
    const P = prims(), n = fin ? 8 : 6, blanc = C('#e8dac0'), rose = C('#d8a08c'), corne = C('#e2d3ae'), noir = C('#3a2c24'), L = [];
    L.push({ g: tube(moins(fin, [[-.58, .68, .1, .1], [-.53, .645, .185, .17], [-.34, .625, .21, .215], [-.02, .575, .25, .235], [.24, .585, .245, .2], [.4, .62, .2, .15], [.49, .63, .13, .1]]), n, .72), col: blanc, tache: 1 });
    // encolure et tête : le poids du cou croît du garrot au mufle
    const cou = x => clamp((x - .34) / .16, 0, 1);
    L.push({ g: tube([[.34, .64, .17, .12], [.54, .75, .125, .085], [.68, .84, .1, .085]], fin ? 6 : 4), col: blanc, tache: 1, cou });
    L.push({ g: tube([[.63, .89, .08, .088], [.73, .87, .105, .1], [.88, .79, .074, .072], [.98, .735, .062, .068]], fin ? 6 : 4), col: blanc, tache: 1, cou: 1 });
    L.push({ g: P.boite, col: rose, m: [.99, .728, 0, 0, 0, -.5, .05, .09, .12], cou: 1 });
    [-1, 1].forEach(s => {
      L.push({ g: P.pieu, col: corne, m: [.67, 1, s * .085, s * .6, 0, 0, .017, .1, .017], cou: 1 });
      L.push({ g: P.boite, col: blanc, m: [.655, .915, s * .155, s * -.3, 0, 0, .03, .055, .12], tache: 1, cou: 1 });
      if (fin) L.push({ g: P.boite, col: noir, m: [.81, .865, s * .082, 0, 0, -.4, .03, .025, .02], cou: 1 });
      [[.3, 0], [-.42, PI]].forEach(([x, ph], i) => {
        const patte = [.42, ph + (s > 0 ? PI : 0)];
        L.push({ g: P.pieu, col: blanc, m: [x, .3, s * .115, 0, PI / 4, 0, i ? .05 : .046, .52, i ? .05 : .046], patte, tache: 0 });
        if (fin) L.push({ g: P.pieu, col: noir, m: [x, .035, s * .115, 0, PI / 4, 0, .055, .07, .055], patte });
      });
    });
    L.push({ g: P.boite, col: rose, m: [-.27, .385, 0, 0, 0, 0, .18, .12, .16] });
    L.push({ g: P.pieu, col: blanc, m: [-.6, .5, 0, 0, 0, -.12, .018, .4, .018], tache: .7 }); if (fin) L.push({ g: P.boite, col: noir, m: [-.625, .28, 0, 0, 0, 0, .04, .1, .045] });
    return bete(L);
  }
  // mouton : toison ronde, tête et pattes sombres
  function mouton(fin) {
    const P = prims(), laine = C('#e3d4b6'), peau = C('#5a4a3e'), L = [];
    L.push({ g: tube(moins(fin, [[-.36, .43, .09, .1], [-.31, .42, .17, .17], [-.17, .42, .205, .2], [-.02, .425, .185, .185], [.12, .43, .2, .195], [.25, .45, .15, .15], [.32, .47, .08, .08]]), fin ? 8 : 6), col: (x, y, z) => mixC(laine, [.62, .55, .42], clamp((.36 - y) * 2.4, 0, .5)) });
    const cou = x => clamp((x - .2) / .1, 0, 1);
    L.push({ g: tube([[.22, .5, .1, .085], [.34, .585, .085, .075]], fin ? 6 : 4), col: laine, cou });
    L.push({ g: tube([[.33, .62, .06, .06], [.42, .59, .06, .055], [.52, .52, .036, .04]], fin ? 6 : 4), col: peau, cou: 1 });
    [-1, 1].forEach(s => {
      L.push({ g: P.boite, col: peau, m: [.36, .625, s * .09, s * -.35, 0, 0, .025, .035, .085], cou: 1 });
      [[.18, 0], [-.22, PI]].forEach(([x, ph]) => L.push({ g: P.pieu, col: peau, m: [x, .14, s * .085, 0, PI / 4, 0, .034, .29, .034], patte: [.45, ph + (s > 0 ? PI : 0)] }));
    });
    return bete(L);
  }
  const ESPECES = {
    vache: { faire: vache, cou: { x: .38, y: .6, t: .25 }, bas: 1.12, taille: 1, max: 32, rayon: .62, pas: .3, foulee: 11, robes: ['#8a4022', '#7a3820', '#96502a', '#6b3020', '#4f2c20'] },
    mouton: { faire: mouton, cou: { x: .24, y: .5, t: -9 }, bas: .95, taille: 1.05, max: 18, rayon: .36, pas: .26, foulee: 15, robes: ['#ffffff'] }
  };

  // ---------- engins : un seul maillage, des pièces mobiles repérées par leur rang (aOs) et des matrices en uniformes ----------
  const NOS = 5;
  function materiauEngin() {
    if (M.engin) return M.engin;
    const mt = []; for (let i = 0; i < NOS; i++) mt.push(new T.Matrix4());
    const uu = { uOs: { value: mt } }, tete = 'attribute float aOs; uniform mat4 uOs[ ' + NOS + ' ];\nmat4 agrOs(){ if ( aOs < .5 ) return uOs[ 0 ]; if ( aOs < 1.5 ) return uOs[ 1 ]; if ( aOs < 2.5 ) return uOs[ 2 ]; if ( aOs < 3.5 ) return uOs[ 3 ]; return uOs[ 4 ]; }';
    const m = std({ roughness: .5, metalness: .05 }); m.userData.u = uu; greffe(m, 'agr-engin', tete, 'objectNormal = ( agrOs() * vec4( objectNormal, 0. ) ).xyz;', 'transformed = ( agrOs() * vec4( transformed, 1. ) ).xyz;');
    const o = prof(); o.userData.u = uu; greffe(o, 'agr-engin-o', tete, '', 'transformed = ( agrOs() * vec4( transformed, 1. ) ).xyz;');
    return (M.engin = { m, o, os: mt });
  }
  const COUL = { trad: ['#5f7d86', '#4c666e'], int: ['#d98a2b', '#b56f20'], agro: ['#c2573a', '#a34730'] };
  // regardent vers +x ; pièces : 0 caisse, 1 roues arrière (essieu [x, y]), 2 roues avant, 3 outil, 4 godet
  function engin(genre, methode) {
    const P = prims(), l = new Lot(), A = [], os = [], axe = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], c = COUL[methode] || COUL.agro, ca = C(c[0]), cb = C(c[1]), noir = C('#26241f'), gris = C('#6d6c66'), creme = C('#ece2c8'), acier = C('#aeb0ac'), verre = C('#2f4149');
    const add = (o, g, col, m) => { const n0 = l.n; l.add(g, col, m); for (let i = n0; i < l.n; i++) A.push(o); };
    const roues = (o, x, r, e, w) => { axe[o] = [x, r]; [-1, 1].forEach(s => { add(o, P.cyl10, noir, [x, r, s * e, PI / 2, 0, 0, r, w, r]); add(o, P.cyl5, creme, [x, r, s * (e + w * .5 + .005), PI / 2, 0, 0, r * .5, .02, r * .5]); }); };
    if (genre === 'moissonneuse') { // corps haut, cabine à l'avant, large barre de coupe et son rabatteur
      add(0, P.boite, ca, [-.25, .78, 0, 0, 0, 0, 1.35, .62, .8]); add(0, P.boite, cb, [-.45, 1.16, 0, 0, 0, 0, .8, .18, .7]); add(0, P.boite, verre, [.52, 1.02, 0, 0, 0, 0, .3, .44, .6]); add(0, P.boite, creme, [.5, 1.28, 0, 0, 0, 0, .44, .06, .7]);
      add(0, P.boite, cb, [-1.02, .7, 0, 0, 0, .3, .3, .4, .7]); add(0, P.cyl8, gris, [-.3, 1.3, .3, PI / 2.4, 0, 0, .06, .7, .06]);
      add(0, P.boite, gris, [.72, .42, 0, 0, 0, -.5, .5, .2, .4]); add(0, P.boite, ca, [1.02, .24, 0, 0, 0, 0, .3, .26, 1.9]); add(0, P.boite, acier, [1.2, .1, 0, 0, 0, 0, .14, .03, 1.9]);
      axe[3] = [1.2, .42]; for (let i = 0; i < 4; i++) add(3, P.boite, creme, [1.2 + Math.cos(i * PI / 2) * .2, .42 + Math.sin(i * PI / 2) * .2, 0, 0, 0, 0, .04, .04, 1.8]);
      roues(1, .32, .36, .5, .24); roues(2, -.75, .24, .42, .16);
    } else if (genre === 'pelle') { // petite pelle à chenilles : pièce 1 = tourelle et flèche, 3 = bras, 4 = godet
      [-1, 1].forEach(s => add(0, P.boite, noir, [0, .14, s * .34, 0, 0, 0, 1.1, .26, .22])); add(0, P.boite, gris, [0, .26, 0, 0, 0, 0, .7, .12, .5]);
      add(1, P.boite, ca, [-.14, .52, 0, 0, 0, 0, .86, .3, .72]); add(1, P.boite, verre, [.12, .84, .16, 0, 0, 0, .4, .38, .34]); add(1, P.boite, creme, [.12, 1.05, .16, 0, 0, 0, .46, .05, .4]);
      add(2, P.boite, ca, [.5, 0, 0, 0, 0, 0, 1.06, .13, .13]); add(3, P.boite, ca, [.38, 0, 0, 0, 0, 0, .82, .1, .1]);
      add(4, P.boite, gris, [.1, -.1, 0, 0, 0, 0, .26, .22, .32]);
    } else { // tracteur ; sans cabine en méthode traditionnelle
      add(0, P.boite, ca, [.34, .56, 0, 0, 0, 0, .8, .32, .4]); add(0, P.boite, noir, [.75, .54, 0, 0, 0, 0, .03, .24, .32]); add(0, P.boite, gris, [0, .4, 0, 0, 0, 0, 1.1, .16, .28]); add(0, P.cyl5, noir, [.5, .86, .1, 0, 0, 0, .03, .32, .03]);
      if (methode === 'trad') { add(0, P.boite, cb, [-.36, .66, 0, 0, 0, 0, .3, .08, .36]); add(0, P.boite, cb, [-.5, .8, 0, 0, 0, .15, .06, .26, .36]); add(0, P.cyl8, noir, [-.06, .84, 0, 0, 0, -.6, .12, .02, .12]); }
      else { add(0, P.boite, verre, [-.3, .96, 0, 0, 0, 0, .52, .46, .5]); add(0, P.boite, creme, [-.3, 1.22, 0, 0, 0, 0, .62, .06, .6]); add(0, P.boite, ca, [-.3, .66, 0, 0, 0, 0, .58, .14, .52]); }
      [-1, 1].forEach(s => add(0, P.boite, cb, [-.42, .84, s * .36, 0, 0, 0, .52, .04, .2]));
      roues(1, -.42, .38, .36, .18); roues(2, .56, .22, .3, .12);
      if (genre === 'faucheuse') { add(0, P.boite, creme, [.98, .2, 0, 0, 0, 0, .28, .14, 1.85]); add(0, P.boite, acier, [1.14, .1, 0, 0, 0, 0, .06, .03, 1.85]); add(0, P.boite, gris, [.82, .34, 0, 0, 0, 0, .2, .06, .3]); }
      else { add(0, P.boite, creme, [-1.05, .34, 0, 0, 0, 0, .3, .24, 1.7]); add(0, P.boite, gris, [-.8, .38, 0, 0, 0, 0, .3, .06, .08]); for (let i = 0; i < 6; i++) add(0, P.boite, acier, [-1.2, .12, (i - 2.5) * .3, 0, 0, .3, .04, .28, .06]); } // semoir et dents
    }
    const g = l.geo(); g.setAttribute('aOs', new T.Float32BufferAttribute(A, 1)); return { g, axe };
  }

  // ---------- objets fixes : un maillage par milieu ----------
  function Decor(sol) { this.l = new Lot(); this.B = []; this.sol = sol; this.obst = []; this.cles = {}; this.ord = 0; this.b = [0, 0, 0]; this.cle = []; this.nom = ''; }
  // ouvre un objet : clé (stable d'un état à l'autre), pied, ordre d'apparition, rayon d'encombrement pour le bétail
  Decor.prototype.objet = function (cle, x, z, ordre, rayon) { const y = this.sol(x, z); this.b = [x, y, z]; this.ord = this.avant && this.avant[cle] ? -1 : clamp(ordre || 0, 0, 1); this.cles[cle] = 1; this.nom = cle; if (rayon) this.obst.push(x, z, rayon); return y; };
  Decor.prototype.add = function (g, col, m) { const n0 = this.l.n; this.l.add(g, col, m); for (let i = n0; i < this.l.n; i++) { this.B.push(this.b[0], this.b[1], this.b[2], this.ord); this.cle.push(this.nom); } };
  // pièce tournée de ry autour du pied de l'objet
  Decor.prototype.pose = function (g, col, ry, m) { const o = K.mat([this.b[0], this.b[1], this.b[2], 0, ry, 0]); this.add(g, col, new T.Matrix4().multiplyMatrices(o, K.mat(m))); };
  const BOIS = C('#a98458'), BOIS2 = C('#86643f'), PAILLE = C('#e6c877'), PAILLE2 = C('#c9a553'), FOIN = C('#cdbb70'), FOIN2 = C('#a8984f');
  const FORMES = {
    botte(D, cle, x, z, o, ry) { const P = prims(); D.objet(cle, x, z, o, .5); D.pose(P.cyl10, (a, b, c) => Math.hypot(a, c) < .01 ? PAILLE2 : PAILLE, ry, [0, .36, 0, PI / 2, 0, 0, .38, .62, .38]); },
    enrubannee(D, cle, x, z, o, ry, dy) { const P = prims(); D.objet(cle, x, z, o, .5); D.pose(P.cyl10, C('#dfe6da'), ry, [0, .35 + (dy || 0), 0, PI / 2, 0, 0, .36, .6, .36]); },
    gerbe(D, cle, x, z, o) { const P = prims(); D.objet(cle, x, z, o, .35); [0, 2.1, 4.2].forEach(a => D.pose(P.cone, (x, y) => mixC(PAILLE2, PAILLE, y + .5), a, [.09, .27, 0, 0, 0, .28, .13, .56, .13])); D.pose(P.cone, PAILLE, 0, [0, .56, 0, 0, 0, 0, .2, .2, .2]); },
    meule(D, cle, x, z, o) { const P = prims(); D.objet(cle, x, z, o, .85); D.pose(P.cyl8, (x, y) => mixC(FOIN2, FOIN, y + .5), .3, [0, .36, 0, 0, 0, 0, .58, .72, .58]); D.pose(P.cone, (x, y) => mixC(FOIN, PAILLE, y + .5), .3, [0, 1.02, 0, 0, 0, 0, .7, .66, .7]); D.pose(P.pieu, BOIS2, 0, [0, 1.4, 0, 0, 0, 0, .03, .3, .03]); },
    // andain : boudin de foin bas, drapé sur le sol
    andain(D, cle, x0, z0, x1, z1, o) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.1)), P = prims(), ry = -Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = lerp(x0, x1, k), z = lerp(z0, z1, k); D.objet(cle + ':' + i, x, z, o); D.pose(P.pieu, (a, b, c) => mixC(FOIN2, PAILLE, clamp(c + .6, 0, 1)), ry, [0, .03, 0, 0, 0, PI / 2, .16, L / n * 1.04, .2]); }
    },
    // clôture : piquets et deux lisses entre les points
    cloture(D, cle, pts, o, h, clair, un) {
      const P = prims(), hh = h || .62, bo = clair || BOIS; let px = 0, py = 0, pz = 0, oui = false;
      pts.forEach((p, i) => {
        if (!p) { oui = false; return; }
        const y = D.objet(cle + ':' + i, p[0], p[1], o); D.pose(P.pieu, bo, i * 1.7, [0, hh / 2 - .04, 0, 0, 0, 0, .055, hh + .08, .055]);
        if (oui) { const dx = p[0] - px, dz = p[1] - pz, dy = y - py, L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx); (un ? [.86] : [.88, .5]).forEach(k => D.add(P.lisse, bo, new T.Matrix4().multiplyMatrices(K.mat([(px + p[0]) / 2, (py + y) / 2 + hh * k, (pz + p[1]) / 2, 0, ry, 0]), K.mat([0, 0, 0, 0, 0, Math.atan2(dy, L), L, un ? .028 : .05, un ? .02 : .03])))); }
        px = p[0]; py = y; pz = p[1]; oui = true;
      });
    },
    // silo couloir : murets, tas bâché, pneus
    silo(D, x, z, ry) {
      const P = prims(); D.objet('silo', x, z, 0, 1.5); [-1, 1].forEach(s => D.pose(P.boite, C('#b9b4a6'), ry, [0, .26, s * .72, 0, 0, 0, 2.5, .56, .09]));
      D.pose(P.cyl8, C('#5c6763'), ry, [0, .22, 0, 0, PI / 2, PI / 2, .5, 2.3, .68]); D.pose(P.boite, C('#8a6f3f'), ry, [1.2, .22, 0, 0, 0, .5, .3, .36, 1.2]);
      for (let i = 0; i < 10; i++) D.pose(P.cyl5, C('#d2cfc2'), ry, [-.92 + (i % 5) * .46, .64, (i < 5 ? -1 : 1) * .27, (i < 5 ? -1 : 1) * .42, 0, 0, .1, .05, .1]);
    },
    ruche(D, cle, x, z, ry, col) { const P = prims(); D.objet(cle, x, z, 0, .4); D.pose(P.boite, BOIS2, ry, [0, .08, 0, 0, 0, 0, .34, .06, .34]); D.pose(P.boite, col, ry, [0, .28, 0, 0, 0, 0, .34, .36, .34]); D.pose(P.boite, C('#c9c4b4'), ry, [0, .49, 0, 0, 0, 0, .42, .06, .42]); D.pose(P.boite, C('#4a3b2a'), ry, [.18, .16, 0, 0, 0, 0, .02, .04, .2]); },
    // vanne de vidange (le « thou ») et sa passerelle
    thou(D, x, z, ry) {
      const P = prims(), y = D.objet('thou', x, z, 0, 1.7), w = Math.max(0, WATER_Y - y); D.b[1] = y;
      [-1, 1].forEach(s => D.pose(P.boite, BOIS2, ry, [.0, w + .34, s * .34, 0, 0, 0, .14, 1.7, .14])); D.pose(P.boite, BOIS, ry, [0, w + 1.12, 0, 0, 0, 0, .18, .14, .96]); D.pose(P.boite, BOIS, ry, [0, w + .34, 0, 0, 0, 0, .06, .84, .56]); D.pose(P.boite, C('#77736a'), ry, [0, w + .95, 0, 0, 0, 0, .05, .5, .06]);
      D.pose(P.boite, BOIS, ry, [-.86, w + .36, 0, 0, 0, 0, 1.6, .07, .5]); D.pose(P.boite, BOIS2, ry, [-1.5, w + .1, 0, 0, 0, 0, .1, .5, .44]);
    },
    caisse(D, cle, x, z, ry, dy) { const P = prims(); D.objet(cle, x, z, .4, .3); D.pose(P.boite, BOIS, ry, [0, .13 + (dy || 0), 0, 0, 0, 0, .5, .24, .34]); D.pose(P.boite, C('#b8c4c6'), ry, [0, .255 + (dy || 0), 0, 0, 0, 0, .42, .02, .27]); },
    // distributeur d'aliment : flotteur, trémie, couvercle clair
    distributeur(D, cle, x, z) { const P = prims(); D.objet(cle, x, z, 0, 0); D.b[1] = WATER_Y - .05; D.pose(P.cyl8, C('#5e6f78'), 0, [0, .07, 0, 0, 0, 0, .46, .16, .46]); D.pose(P.cyl8, C('#d8d2c0'), 0, [0, .42, 0, 0, 0, 0, .24, .56, .24]); D.pose(P.cone, C('#e3a94a'), 0, [0, .82, 0, 0, 0, 0, .34, .26, .34]); },
    tas(D, cle, x, z, r, h, col, o) { const P = prims(); D.objet(cle, x, z, o || 0, r); D.pose(P.dome, (a, b, c) => mulC(col, .75 + b * .35 + Math.sin(a * 7 + c * 5) * .08), x * 2, [0, -.04, 0, 0, 0, 0, r, h, r * .8]); }
  };

  // =====================================================================
  //  UN MONDE : textures, objets, troupeau, geste
  // =====================================================================
  // r : le monde de scene3.js ; o : { qualite, grp } ; tout ce qui est créé ici est rendu par liberer()
  G.agraire = function (r, o) {
    const g = r.geo, ile = g.ile, E = g.ech, UN = g.unite, CH = g.chemin, W = g.W, DP = g.DP; let Q = o.qualite;
    const sol = (x, z) => r.terrain.hauteur(x, z);
    materiaux();
    // ----- carte grossière du monde : milieu de chaque maille et distance à son bord -----
    const PAS = ile ? .28 : .25, nx = Math.ceil(2 * W / PAS) + 1, nz = Math.ceil(2 * DP / PAS) + 1, id = new Uint8Array(nx * nz), di = new Float32Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -W + i * PAS, z = -DP + j * PAS, k = i * nz + j; if (g.sdBox(x, z) > -.45) continue;
      const m = MIL.indexOf(g.biomeAt(x, z)); if (m < 0 || g.dPath(x, z) < .6) continue;
      if (m === 2 ? g.dPond(x, z) < 2.3 : ile && g.height(x, z) < WATER_Y + .14) continue; id[k] = m + 1; di[k] = 9;
    }
    for (let s = 0; s < 2; s++) for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { // distance au bord, en deux passes
      const i = s ? nx - 1 - a : a, j = s ? nz - 1 - b : b, k = i * nz + j, q = s ? 1 : -1; if (!id[k]) continue;
      const v = (di_, dj, d) => { const i2 = i + di_, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) { di[k] = Math.min(di[k], d); return; } const k2 = i2 * nz + j2; di[k] = Math.min(di[k], (id[k2] === id[k] ? di[k2] : 0) + d); };
      v(q, 0, PAS); v(0, q, PAS); v(q, q, PAS * 1.414); v(q, -q, PAS * 1.414);
    }
    const bord = (m, x, z) => { // distance signée au bord du milieu m, interpolée ; négative dehors
      const fx = clamp((x + W) / PAS, 0, nx - 1.001), fz = clamp((z + DP) / PAS, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = i * nz + j, l = q => id[q] === m + 1 ? di[q] : -PAS * .5;
      return lerp(lerp(l(k), l(k + nz), a), lerp(l(k + 1), l(k + nz + 1), a), b);
    };
    // ----- repères de chaque milieu : centres des parcelles (la première est celle où travaille l'engin) -----
    const CTR = ile ? { friche: [[13.2 * UN, 9.6 * UN, 1, 0]], prairie: [[-5 * UN, 12.6 * UN, 1.7, 0], [13.5 * UN, 1.4 * UN, 1.6, 1.3 * UN]] } : { friche: [[0, 0, 1, 0]], prairie: [[0, 0, 1, 0]] };
    const eloigne = (c, x, z) => { const u = (x - c[0]) * NX + (z - c[1]) * NZ, v = (x - c[0]) * DX + (z - c[1]) * DZ, a = Math.abs(u) / c[2], b = Math.abs(v); return Math.pow(a * a * a * a + b * b * b * b, .25) + c[3] * 6; }; // carré aux coins ronds ; c[3] : la seconde parcelle ne commence que lorsque la première est pleine
    const cle = (b, x, z) => { let q = 1e9; for (const c of CTR[b]) q = Math.min(q, eloigne(c, x, z)); return q; };
    const TRI = {}; // distances triées des mailles cultivables : l'emprise y lit son étendue
    const angMare = (x, z) => { const a = Math.atan2(z - g.POND.z, (x - g.POND.x) / 1.25) - 1.13; return Math.atan2(Math.sin(a), Math.cos(a)) / PI; }; // 0 : rive tournée vers la caméra d'accueil

    // ----- textures -----
    const tw = Q === 0 ? 320 : 512, th = Math.round(tw * DP / W), data = new Uint8Array(tw * th * 16), tex = new T.DataTexture(data, tw, th * 4, T.RGBAFormat);
    tex.minFilter = tex.magFilter = T.LinearFilter; const N1 = tw * th * 4, TX = 2 * W / tw;
    for (let i = 0; i < tw * th; i++) data[N1 * 2 + i * 4 + 3] = Math.round(ANG / PI * 255);

    // ----- état d'un milieu -----
    // P[b] : { S (état lu), A, B (cultures par maille fine), f (avancée du front), fondu, D (objets), im, vieux, geste }
    const P = {}, objets = new T.Group(); r.grp.add(objets);
    const F3 = { friche: 'x', prairie: 'y', mare: 'z' };
    let ver = 1; // change à chaque nouvel état : l'herbe et les plantes relisent leur parcelle

    const PLEIN = .77; // part cultivée la plus grande : plus d'un cinquième du milieu reste sauvage
    function lire(b, e) { // état du contrat -> état interne, valeurs bornées ; null si rien à montrer
      if (!e) return null; const m = String(e.methode || '').split('-'), n01 = v => { v = +v; return v > 0 ? Math.min(1, v) : 0; };
      const am = Array.isArray(e.amenagements) ? e.amenagements : [], em = n01(e.emprise), ok = m[0] === b && METHODES.indexOf(m[1]) >= 0 && em > .01, seul = am.indexOf('bande') >= 0 || (b === 'mare' && am.indexOf('curage') >= 0);
      if (!ok && !seul) return null; // sans méthode, un aménagement se montre seul
      return { b, m: ok ? m[1] : '', e: ok ? Math.min(1, em / PLEIN) : 1, /* étendue : 1 = tout ce qui est cultivable */ s: ((Math.floor(+e.saison) || 0) % 4 + 4) % 4, bet: n01(e.betail), grand: ile, ban: am.indexOf('bande') >= 0, cur: am.indexOf('curage') >= 0 && b === 'mare' };
    }
    function etendre(S) { // calcule l'étendue cultivée : au plus quatre cinquièmes du milieu
      const b = S.b, m = MIL.indexOf(b); S.clo = CLO; if (b === 'mare') return;
      let L = TRI[b]; if (!L) { const v = []; let tot = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = i * nz + j; if (id[k] === m + 1) { tot++; if (di[k] > .22) v.push(cle(b, -W + i * PAS, -DP + j * PAS)); } } v.sort((p, q) => p - q); L = TRI[b] = { v, tot }; }
      S.seuil = L.v[Math.max(0, Math.min(L.v.length - 1, Math.round(L.tot * PLEIN * S.e)))] + .01;
      if (CTR[b][1]) { const d2 = CTR[b][1][3] * 6; let n = 0; for (const v of L.v) if (v >= d2 && v < S.seuil) n++; if (n && n < L.tot * .1) S.seuil = d2; } // une seule part : tout tient devant la haie, pas de lambeau derrière
      let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; const c = CTR[b][0];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = i * nz + j; if (id[k] !== m + 1 || di[k] < .4) continue; const x = -W + i * PAS, z = -DP + j * PAS; if (eloigne(c, x, z) > S.seuil) continue; const u = x * NX + z * NZ, v = x * DX + z * DZ; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, v); w1 = Math.max(w1, v); }
      S.u0 = u0; S.u1 = Math.max(u0 + 1, u1); S.w0 = w0; S.w1 = w1;
      // champs : chaque parcelle du milieu, avec le milieu de sa longueur (v) et son étendue en travers des rangs ; une parcelle non atteinte par l'emprise n'y est pas
      S.champs = CTR[b].map((c, n) => { if (!n) return { u0: S.u0, u1: S.u1, v: c[0] * DX + c[1] * DZ, c }; let a = 1e9, z = -1e9; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = i * nz + j; if (id[k] !== m + 1 || di[k] < .4) continue; const x = -W + i * PAS, y = -DP + j * PAS, e = eloigne(c, x, y); if (e > S.seuil || e > eloigne(CTR[b][0], x, y)) continue; const u = x * NX + y * NZ; a = Math.min(a, u); z = Math.max(z, u); } return z - a > 1.5 ? { u0: a, u1: z, v: c[0] * DX + c[1] * DZ, c } : null; }).filter(Boolean);
      if (b === 'friche') { const PA = g.PATH; S.bloc = ile ? (x, z) => { let i = 0; while (i < PA.length - 2 && z < PA[i + 1][1]) i++; const p = PA[i], q = PA[i + 1]; return x > lerp(p[0], q[0], clamp((z - p[1]) / (q[1] - p[1]), -1, 2)) ? 1 : 0; } : (x, z, u) => u > .56 ? 1 : 0; } // dans la parcelle, le chemin sépare les deux blocs
    }
    const DM = ile ? 3.78 : 5.8, CLO = ile ? 3.7 : 4.2; // mare : bord extérieur de la rive travaillée, place de la clôture (la visite a plus d'espace)
    const Z = { c: 0, m: 0 }; // culture et marge (positive dedans) en un point
    function point(S, x, z) {
      Z.c = 0; Z.m = -1; if (!S) return Z; const b = S.b;
      if (b === 'mare') { const d = g.dPond(x, z); if (d < 2.2 || d > DM + .1) return Z; Z.c = cultureMare(S, angMare(x, z), d); Z.m = Math.min((d - 2.3) * E, (DM - d) * E, (g.dPath(x, z) - .62) * CH, bord(2, x, z) + .3); return Z; }
      const m = b === 'friche' ? 0 : 1; Z.m = Math.min(bord(m, x, z) - .22, S.seuil - cle(b, x, z)); if (Z.m < -.5) return Z;
      const u = x * NX + z * NZ, l = S.u1 - S.u0; let k = (u - S.u0) / l; if (k < 0 || k >= 1) k -= Math.floor(k); // la seconde parcelle reprend le même découpage
      if (m && S.m && (!S.ban || u - S.u0 >= 1.7) && Z.m < (S.m === 'int' ? .85 : .45) + (S.m === 'int' ? .4 : .22) * Math.sin(x * 1.9 + Math.sin(z * 1.3) * 1.4) + .12 * Math.sin(z * 3.7 + x)) { Z.c = RG.ourlet; return Z; }
      Z.c = S.ban && u - S.u0 < 1.7 && k < .5 ? RG.bande : !S.m ? 0 : b === 'friche' ? cultureFriche(S, k, 0, x, z) : culturePrairie(S, k, 0); return Z;
    }
    // ----- trajet de l'engin : quelques passes parallèles au cœur de la première parcelle -----
    const LARG = 2;
    function trajet(S) {
      const c = CTR[S.b][0], L = [], dem = 1.4; let t = 0; const c0 = S.b === 'friche' && ile ? [9.6 * UN, 11.6 * UN] : c, NP = ile ? 5 : 4, LP = 5 * UN;
      for (let i = 0; i < 8 && L.length < NP; i++) { // en friche, l'engin laisse de côté les soles en herbe ou sous couvert
        const off = (i - (S.b === 'friche' && S.m !== 'int' ? 3.5 : 1.5)) * LARG, cx = c0[0] + NX * off, cz = c0[1] + NZ * off; let a = 0, b = 0; if (point(S, cx, cz).m < .1 || (S.b === 'friche' && LC[Z.c] && LC[Z.c].pat)) continue;
        while (a > -LP && point(S, cx + DX * (a - .3), cz + DZ * (a - .3)).m > .1) a -= .3; while (b < LP && point(S, cx + DX * (b + .3), cz + DZ * (b + .3)).m > .1) b += .3; if (b - a < 1.5) continue;
        const pair = L.length % 2 === 0, p = { off, x: cx, z: cz, a: pair ? a : b, b: pair ? b : a, t0: t }; t += b - a; p.t1 = t; t += dem * 1.6; L.push(p);
      }
      if (!L.length) return null; const fin = L[L.length - 1].t1; L.forEach(p => { p.t0 /= fin; p.t1 /= fin; }); return { L, c: c0, long: fin };
    }
    function ordre(S, J, x, z) { // moment (0 à 1) où le front passe en ce point
      if (J) {
        const dx = x - J.c[0], dz = z - J.c[1], u = dx * NX + dz * NZ, v = dx * DX + dz * DZ;
        for (const p of J.L) if (Math.abs(u - p.off) <= LARG / 2) { const k = (v - p.a) / (p.b - p.a); if (k > -.12 && k < 1.12) return clamp(lerp(p.t0, p.t1, clamp(k, 0, 1)), 0, 1); }
      }
      if (S.b === 'mare') return Math.abs(angMare(x, z)); const n = Math.sin(x * .9 + z * .4) * .04;
      return clamp((x * NX + z * NZ - S.u0) / (S.u1 - S.u0) * .8 + .1 + n, 0, 1);
    }
    // peint une couche (0 : avant, 1 : maintenant) d'un milieu
    function peindre(b, S, couche) {
      const m = MIL.indexOf(b), p = P[b], J = p.J, oC = N1 * couche, oX = N1 * 2, oM = N1 * 3; let n = 0, tot = 0;
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const x = -W + (i + .5) * TX, z = -DP + (j + .5) * TX, ki = Math.round((x + W) / PAS), kj = Math.round((z + DP) / PAS), kk = Math.min(nx - 1, ki) * nz + Math.min(nz - 1, kj), k = (j * tw + i) * 4;
        if (id[kk] !== m + 1) { if (data[oM + k + m] && couche) { data[oC + k + 3] = 0; } continue; } tot++;
        const q = point(S, x, z), c = LC[q.c], a = c ? clamp(q.m / TX * .8 + .5, 0, 1) * c.a : 0;
        data[oC + k + 3] = a * 255;
        if (c) { for (let h = 0; h < 3; h++) data[oC + k + h] = Math.sqrt(Math.min(1, c.sol[h])) * 255; data[oX + k + 1 + couche] = c.sil * 255; if (a > .5) n++; }
        else data[oX + k + 1 + couche] = 0;
        if (couche) { data[oX + k] = (S ? ordre(S, J, x, z) : .5) * 255; data[oM + k] = m === 0 ? 255 : 0; data[oM + k + 1] = m === 1 ? 255 : 0; data[oM + k + 2] = m === 2 ? 255 : 0; }
      }
      if (couche) p.part = tot ? n / tot : 0; tex.needsUpdate = true;
    }
    function decaler(b) { // la couche « maintenant » devient la couche « avant »
      const m = MIL.indexOf(b), oM = N1 * 3; for (let k = 0; k < N1; k += 4) { if (!data[oM + k + m]) continue; for (let h = 0; h < 4; h++) data[k + h] = data[N1 + k + h]; data[N1 * 2 + k + 1] = data[N1 * 2 + k + 2]; }
    }

    // ----- objets -----
    function semer(S, D) { // les objets d'un état ; les clés permettent de garder en place ce qui ne change pas
      const b = S.b, F = FORMES, rn = RNG(907 + MIL.indexOf(b) * 31 + (ile ? 0 : 5)), J = P[b].J, peu = Q === 0;
      const uv = (u, v) => [u * NX + v * DX, u * NZ + v * DZ], ordo = (x, z) => ordre(S, J, x, z);
      // n points tirés dans les cultures voulues, à distance les uns des autres
      const epars = (n, noms, ecart, f) => { const L = []; for (let t = 0; t < n * 90 && L.length < n; t++) { const p = uv(lerp(S.u0 - (S.u1 - S.u0), S.u1 + (S.u1 - S.u0), rn()), lerp(S.w0 - 12 * UN, S.w1 + 12 * UN, rn())); if (point(S, p[0], p[1]).m < .55 || noms.indexOf(NOMS[Z.c]) < 0 || L.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < ecart)) continue; L.push(p); f(p[0], p[1], L.length - 1); } };
      if (b === 'friche') {
        const e = (.15 + .85 * S.e) * (ile ? 1.8 : 1); // sur la grande parcelle : davantage de gerbes et de bottes, pas de plus grosses
        if (S.m === 'trad' && S.s === 2) epars(Math.round((peu ? 7 : 12) * e), ['chaume'], 1, (x, z, i) => F.gerbe(D, 'g' + i, x, z, ordo(x, z)));
        if (S.m === 'trad' && S.s === 3) epars(ile ? 3 : 1, ['jachere'], 3, (x, z, i) => F.meule(D, 'm' + i, x, z, 0));
        if (S.m === 'int' && S.s === 2) epars(Math.round((peu ? 7 : 11) * e), ['chaume'], 1.5, (x, z, i) => F.botte(D, 'b' + i, x, z, ordo(x, z), i * 1.3));
        if (S.m === 'agro' && S.s === 2) epars(Math.round((peu ? 4 : 6) * e), ['chaume'], 1.5, (x, z, i) => F.botte(D, 'b' + i, x, z, ordo(x, z), i * 1.3));
      } else if (b === 'prairie') {
        let cv = S.champs[0].v; // milieu du champ en cours : clôtures et andains se posent champ par champ
        const bordure = (u, sens) => { let v = cv; while (Math.abs(v - cv) < 9 * UN && point(S, ...uv(u, v + sens * .25)).m > .12) v += sens * .25; return v; };
        // une ligne de piquets dans la parcelle, le long des rangs
        const ligne = (cle, u, pas, h, col, un) => { const a = bordure(u, -1), z = bordure(u, 1); if (point(S, ...uv(u, cv)).m < .1 || z - a < 1) return; const n = Math.max(1, Math.round((z - a) / pas)), L = []; for (let i = 0; i <= n; i++) L.push(uv(u, lerp(a, z, i / n))); F.cloture(D, cle, L, 0, h, col, un); };
        const lisi = (cle, ch, sens, pas, h, col, un) => { const L = [], n = Math.round((ch.u1 - ch.u0 - .6) / pas); for (let i = 0; i <= n; i++) { const u = ch.u0 + .3 + (ch.u1 - ch.u0 - .6) * i / n; if (point(S, ...uv(u, cv)).m < .05) { L.push(null); continue; } L.push(uv(u, bordure(u, sens))); } F.cloture(D, cle, L, 0, h, col, un); };
        if (S.m === 'trad') S.champs.forEach((ch, n) => {
          cv = ch.v; lisi('cl' + n, ch, 1, peu ? 2.6 : 1.7);
          if (S.s === 2) for (let i = n * 100, u = ch.u0 + (n ? .4 : (S.u1 - S.u0) * .2); u < ch.u1 - .4; u += ile ? 1.7 : 1.15, i++) { if (point(S, ...uv(u, cv)).m < .2) continue; const a = bordure(u, -1) + .3, z = bordure(u, 1) - .5; if (z - a > 1.2) F.andain(D, 'an' + i, ...uv(u, a), ...uv(u, z), ordo(...uv(u, (a + z) / 2))); }
          if (S.s >= 2 && !n) epars(ile ? peu ? 4 : 7 : peu ? 2 : 3, ['foinCoupe', 'regain'], 2.4, (x, z, i) => F.meule(D, 'me' + i, x, z, .7));
        }); else if (S.m === 'int') {
          const u = lerp(S.u0, S.u1, ile ? .22 : .2), a = bordure(u, -1); const p = uv(u, a + 1.1); if (S.e > .25 && point(S, p[0], p[1]).m > .2) F.silo(D, p[0], p[1], -ANG + PI / 2);
          if (S.s >= 1) epars(ile ? peu ? 7 : 13 : peu ? 4 : 7, ['herbeA', 'herbeB', 'herbeC'], 1.3, (x, z, i) => { if (Math.hypot(x - p[0], z - p[1]) > 2.4) F.enrubannee(D, 'e' + i, x, z, .5, i * 1.1); });
        } else if (S.m === 'agro') {
          const l = S.u1 - S.u0, pq = ile ? peu ? 3 : 1.8 : peu ? 1.7 : 1.15; S.champs.forEach((ch, n) => { cv = ch.v; for (let q = -3; q <= 3; q++) for (let i = 1; i <= 4; i++) { const u = S.u0 + l * (q + .9 * i / 4); if (u > ch.u0 + .4 && u < ch.u1 + (n ? -.4 : .01)) ligne('p' + n + ':' + q + ':' + i, u, pq, .6, C('#d9c49a'), true); }
            lisi('bo' + n, ch, 1, pq, .6, C('#d9c49a'), true); }); cv = S.champs[0].v;
          const u = S.u0 + l * .95, col = ['#e9dcc0', '#7fa3b5', '#d9a648', '#e9dcc0', '#8fae7c']; let n = 0; for (let v = cv - 1.6; n < (ile ? peu ? 5 : 8 : peu ? 3 : 5) && v < cv + (ile ? 7 : 4); v += .75) { const q = uv(u, v); if (point(S, q[0], q[1]).m > .15) F.ruche(D, 'r' + n, q[0], q[1], .5, C(col[n])), n++; }
        }
      } else {
        const rv = (a, d) => { const t = a * PI + 1.13; return [g.POND.x + Math.cos(t) * d * E * 1.25, g.POND.z + Math.sin(t) * d * E]; }, ax = a => -(a * PI + 1.13);
        if (S.m === 'trad') {
          const p = rv(.02, 2.22); F.thou(D, p[0], p[1], ax(.02) + PI);
          const n = S.s === 2 ? 4 : 1; for (let i = 0; i < n; i++) { const q = rv(-.12 - (i % 2) * .05 / UN, 3.1 + (i > 1 ? .18 : 0)); F.caisse(D, 'c' + i, q[0], q[1], .4 + i * .5, 0); }
        } else if (S.m === 'int') { [[.05, 1.25], [-.45, 1.1], [.5, 1.15], [-.85, 1.2]].slice(0, S.e < .4 ? 1 : S.e < .75 ? 2 : ile ? 4 : 3).forEach((q, i) => { const w = rv(q[0], q[1]); F.distributeur(D, 'd' + i, w[0], w[1]); }); }
        else if (S.m === 'agro') {
          const L = [], n = ile ? peu ? 20 : 34 : peu ? 16 : 26, e = S.e; for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1; if (Math.abs(a - .2) < .085 || Math.abs(a) > .2 + .8 * e) { L.push(null); continue; } const q = rv(a, CLO + .02); L.push(g.dPath(q[0], q[1]) < .55 ? null : q); } F.cloture(D, 'f', L, 0, .74, C('#c9a878'));
          [.115, .285].forEach((a, i) => F.cloture(D, 'ra' + i, [rv(a, CLO), rv(a, CLO - .5), rv(lerp(a, .2, .15), 2.65)], 0, .7, C('#c9a878')));
        }
        if (S.cur) for (let i = 0, nt = ile ? 6 : 4; i < nt; i++) { const a = -.1 - i * .3 * S.e / nt, q = rv(a, 3.28); F.tas(D, 't' + i, q[0], q[1], .62 - (i % 2) * .14, .42 - (i % 2) * .1, C('#5e4836'), i / (nt + 1)); }
      }
    }
    function maillage(b, D) {
      if (!D.l.n) return null; const gm = D.l.geo(); gm.setAttribute('aBase', new T.Float32BufferAttribute(D.B, 4));
      const p = P[b]; if (!p.mat) { const uu = { uCr: { value: new T.Vector2(1, 1) } }; p.mat = std(); p.mat.userData.u = uu; greffe(p.mat, 'agr-objet', T_OBJ, '', P_OBJ); p.prof = prof(); p.prof.userData.u = uu; greffe(p.prof, 'agr-objet-o', T_OBJ, '', P_OBJ); const u2 = { uCr: { value: new T.Vector2(1, -1) } }; p.mat2 = std(); p.mat2.userData.u = u2; greffe(p.mat2, 'agr-objet', T_OBJ, '', P_OBJ); }
      const im = new T.Mesh(gm, p.mat); im.castShadow = im.receiveShadow = true; im.layers.enable(2); im.customDepthMaterial = p.prof; objets.add(im); return im;
    }
    const jeter = im => { if (im) { objets.remove(im); im.geometry.dispose(); } };

    // ----- état demandé -----
    const ouvert = b => !r.bvis[b] || r.bvis[b].v >= 1;
    function definir(b, e, net) {
      if (!ile && b !== r.mode) return;
      const S = lire(b, e), p = P[b] || (P[b] = { S: null, f: 1, fondu: 1, veut: null, im: null, vieux: null, D: null, J: null, troupe: [], ouv: false, part: 0 });
      const c = JSON.stringify(S); if (c === p.cle0 && p.veut) return; p.cle0 = c; // même état redit (retour de visite) : rien à refaire, un geste en cours continue
      p.veut = S; net = net || G.RM;
      if (!ouvert(b)) { if (p.S) appliquer(b, null, true); return; } // un milieu fermé attend son ouverture
      appliquer(b, S, net);
    }
    function appliquer(b, S, net) {
      const p = P[b], av = p.S; if (p.geste) finGeste(b);
      if (S) { etendre(S); }
      p.S0 = av; p.S = S; p.J = S && b !== 'mare' ? trajet(S) : null; p.ouv = true;
      decaler(b); peindre(b, S, 1);
      // objets
      jeter(p.vieux); p.vieux = null; const D = S ? new Decor(sol) : null; if (D) { D.avant = p.D && p.D.cles; semer(S, D); }
      const vieux = p.im; p.im = D ? maillage(b, D) : null;
      if (vieux) { if (net) jeter(vieux); else { const a = vieux.geometry.attributes.aBase; let v = 0; if (D) for (let i = 0; i < a.count; i++) if (D.cles[p.D.cle[i]]) { a.setW(i, -1); v = 1; } if (v) a.needsUpdate = true; vieux.material = p.mat2; vieux.castShadow = false; vieux.layers.disable(2); p.vieux = vieux; } }
      p.D = D;
      p.fondu = 1; p.f = net ? 1 : 0; p.vit = 1 / 1.5; if (net) finFront(b);
      salir(b); troupeau(b, net);
    }
    function finFront(b) { const p = P[b]; p.f = 1; jeter(p.vieux); p.vieux = null; p.S0 = p.S; }
    let sale = {}; // milieux dont l'herbe et les plantes sont à réécrire
    function salir(b) { ver++; sale[b] = true; }

    // ----- lecture par l'herbe de fond -----
    // H.agr : par touffe, culture d'avant et de maintenant, ordre, écart au rang et tirages fixes
    const LU = { k: 1, ky: 1, r: 0, g: 0, b: 0, x: 0, z: 0, c: 0 };
    function herbe(b, H) {
      const p = P[b]; if (!p || (!p.S && !p.S0) || !p.ouv) return null; let q = H.agr;
      if (!q) { q = H.agr = { v: 0, a: new Uint8Array(H.n), b: new Uint8Array(H.n), o: new Float32Array(H.n), e: new Float32Array(H.n), hy: new Float32Array(H.n), hl: new Float32Array(H.n) }; for (let i = 0; i < H.n; i++) { const m = H.M0, k = i * 16; q.hl[i] = Math.hypot(m[k], m[k + 1], m[k + 2]); q.hy[i] = Math.hypot(m[k + 4], m[k + 5], m[k + 6]); const w = (m[k + 12] * NX + m[k + 14] * NZ) / RANG - .25; q.e[i] = (Math.round(w) - w) * RANG; } }
      if (q.v !== ver) { q.v = ver; for (let i = 0; i < H.n; i++) { const x = H.M0[i * 16 + 12], z = H.M0[i * 16 + 14]; q.a[i] = point(p.S0, x, z).m > 0 ? Z.c : 0; q.b[i] = point(p.S, x, z).m > 0 ? Z.c : 0; q.o[i] = q.a[i] || q.b[i] ? ordre(p.S || p.S0, p.J, x, z) : 0; } }
      return q;
    }
    // une touffe : rend faux si rien ne change pour elle ; sinon LU contient ses facteurs. k = 0 : touffe effacée
    function touffe(b, q, i, col) {
      const ia = q.a[i], ib = q.b[i]; if (!ia && !ib) return false; const p = P[b], f = p.f >= 1 ? 1 : front(p.f, q.o[i], p.fondu), j3 = i * 3;
      let kl = 0, kh = 0, cr = 0, cg = 0, cb = 0, ra = 0;
      const h1 = (i * .754877) % 1, h2 = (i * .569840) % 1, lum = .86 + h2 * .28;
      for (let n = 0; n < 2; n++) {
        const w = n ? f : 1 - f; if (w <= 0) continue; const c = LC[n ? ib : ia];
        if (!c) { kl += w; kh += w; cr += col[j3] * w; cg += col[j3 + 1] * w; cb += col[j3 + 2] * w; continue; }
        const g1 = h1 < c.d ? 1 : 0, fl = c.fl && h2 < c.pf ? c.flc || (c.flc = c.fl.map(C)) : null, t = fl ? fl[i % fl.length] : c.herbe, lu = fl ? 1.15 : lum;
        kl += w * g1 * c.l * (.88 + h1 * .24) / q.hl[i]; kh += w * g1 * c.h * (.86 + h2 * .28) * (fl ? 1.12 : 1) / q.hy[i]; ra += w * c.rang; cr += t[0] * lu * w; cg += t[1] * lu * w; cb += t[2] * lu * w;
      }
      LU.k = kl; LU.ky = kh; LU.r = cr; LU.g = cg; LU.b = cb; LU.x = NX * q.e[i] * ra; LU.z = NZ * q.e[i] * ra; return true;
    }
    // un pied du joueur : taille et teinte seulement, jamais sa place ni son compte ; rend faux s'il est hors des parcelles
    const PL = { k: 1, r: 1, g: 1, b: 1, sol: true }; // sol : faux pour un nénuphar, qui garde les couleurs de la saison
    function pied(b, it) {
      const p = P[b]; if (!p || !p.ouv || (!p.S && !p.S0)) return false;
      if (it.agv !== ver) { it.agv = ver; it.aga = point(p.S0, it.x, it.z).m > -.12 ? Z.c : 0; it.agb = point(p.S, it.x, it.z).m > -.12 ? Z.c : 0; it.ago = it.aga || it.agb ? ordre(p.S || p.S0, p.J, it.x, it.z) : 0; if (b === 'mare' && g.dPond(it.x, it.z) < 2.3) { it.aga = p.S0 && p.S0.m ? 200 + METHODES.indexOf(p.S0.m) : 0; it.agb = p.S && p.S.m ? 200 + METHODES.indexOf(p.S.m) : 0; } }
      if (!it.aga && !it.agb) return false; const f = p.f >= 1 ? 1 : front(p.f, it.ago, p.fondu); let k = 0, cr = 0, cg = 0, cb = 0;
      for (let n = 0; n < 2; n++) {
        const w = n ? f : 1 - f, j = n ? it.agb : it.aga; if (w <= 0) continue;
        if (j >= 200) { k += w * [.8, .55, 1][j - 200]; cr += w; cg += w; cb += w; continue; } // nénuphars : l'eau se dégage pour l'élevage
        const c = LC[j]; if (!c) { k += w; cr += w; cg += w; cb += w; continue; }
        const t = c.herbe, m = Math.max(t[0], t[1], t[2]); k += w * c.pk; cr += w * lerp(1, .35 + t[0] / m * .8, c.tp); cg += w * lerp(1, .35 + t[1] / m * .8, c.tp); cb += w * lerp(1, .35 + t[2] / m * .8, c.tp);
      }
      PL.k = k; PL.sol = it.agb < 200 && it.aga < 200; PL.r = cr; PL.g = cg; PL.b = cb; return true;
    }

    // ----- troupeau : une instance par bête, cheptel commun aux milieux du monde -----
    const HERD = {}; // espèce -> { im, iA, iR, L }
    const _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _y = new T.Vector3(0, 1, 0), _n = new T.Vector3(), _q2 = new T.Quaternion();
    function cheptel(nom) {
      if (HERD[nom]) return HERD[nom]; const D = ESPECES[nom], gm = D.faire(Q > 0), n = D.max * 2; // deux fois le plafond : un troupeau arrive pendant que l'autre s'en va
      const iA = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), iR = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); iA.setUsage(T.DynamicDrawUsage); gm.setAttribute('iA', iA); gm.setAttribute('iR', iR);
      const mt = M['b_' + nom] || (M['b_' + nom] = M.bete(D.cou)), im = new T.InstancedMesh(gm, mt.m, n); im.customDepthMaterial = mt.o; im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.layers.enable(2); im.count = 0; im.visible = false; r.grp.add(im);
      const H = HERD[nom] = { nom, D, im, iA, iR, L: [], pres: gm, loin: null }; leger(H); return H;
    }
    // De loin, tout le troupeau prend le modèle léger (celui de la qualité basse) : c'est ce qui permet d'avoir plus de bêtes pour le même budget.
    function leger(H) { if (!ile || Q === 0) return; const g2 = H.loin = H.D.faire(false); g2.setAttribute('iA', H.iA); g2.setAttribute('iR', H.iR); }
    const MAXB = { friche: { trad: ['mouton', 9], int: ['mouton', 0], agro: ['mouton', 7] }, prairie: { trad: ['vache', 8], int: ['vache', 14], agro: ['vache', 10] }, mare: { trad: ['vache', 3], int: ['vache', 0], agro: ['vache', 5] } };
    if (ile) for (const b in MAXB) for (const m in MAXB[b]) MAXB[b][m][1] = Math.round(MAXB[b][m][1] * (b === 'mare' ? 1.2 : Q ? 1.8 : 1.2)); // plus de bêtes sur la grande parcelle
    // une bête peut-elle se tenir ici ? zone : seulement dans les cultures à paître
    function libre(b, x, z, ray, zone, moi) {
      const m = MIL.indexOf(b); if (g.sdBox(x, z) > -.7 || g.dPath(x, z) * CH < .62 * CH + ray) return false;
      if (g.pond && g.dPond(x, z) < 2.85) return false; if (g.stream && g.dStream(x, z) < 1.5) return false; if ((ile || b === 'mare') && g.height(x, z) < WATER_Y + .16) return false;
      const p = P[b]; if (b === 'mare' ? g.dPond(x, z) > DM - .16 : bord(m, x, z) < .3) return false;
      if (zone) { if (point(p.S, x, z).m < .1 && b !== 'mare') return false; if (b === 'mare' ? (p.S.m === 'agro' ? ile ? Math.abs(angMare(x, z) - .2) > .42 : Z.c !== RG.rive && Z.c !== RG.rampe : Z.c !== RG.rive) : !(LC[Z.c] && LC[Z.c].pat)) return false; if (p.S.b === 'prairie' && p.S.m === 'agro' && NOMS[Z.c] !== 'parcRas') return false; }
      const O = p.D ? p.D.obst : null; if (O) for (let i = 0; i < O.length; i += 3) if (Math.hypot(O[i] - x, O[i + 1] - z) < O[i + 2] + ray) return false;
      for (const s of r.liste) { if (s.kind !== 'plante') continue; const ty = s.def.type; if (ty !== 'arbre' && ty !== 'arbuste') continue; for (const it of s.inst) { const dx = it.x - x, dz = it.z - z, d = ray + (ty === 'arbre' ? .7 : .8); if (dx * dx + dz * dz < d * d) return false; } }
      if (moi) for (const n in HERD) for (const q of HERD[n].L) if (q !== moi && !q.part) { const d = Math.hypot(q.x - x, q.z - z), e = Math.hypot(q.tx - x, q.tz - z); if (d < ray + q.ray || e < ray + q.ray) return false; }
      return true;
    }
    function chemin(b, x0, z0, x1, z1, ray, zone) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / .35); for (let i = 1; i <= n; i++) if (!libre(b, lerp(x0, x1, i / n), lerp(z0, z1, i / n), ray * .8, zone, null)) return false; return true; }
    function troupeau(b, net) {
      const p = P[b], S = p.S, q = S && S.bet > 0 ? MAXB[b][S.m] : null, but = q && q[1] ? Math.max(1, Math.round(q[1] * S.bet * (.25 + .75 * S.e))) : 0, nom = q && q[0];
      for (const n in HERD) for (const a of HERD[n].L) if (a.b === b && !a.part && (n !== nom || !but)) a.part = true;
      if (net) for (const n in HERD) HERD[n].L = HERD[n].L.filter(a => a.b !== b || !a.part);
      if (!but) { p.nb = 0; return; }
      const H = cheptel(nom), D = H.D, rn = RNG(1301 + MIL.indexOf(b) * 77 + (ile ? 0 : 9)), CHA = S.champs || []; let n = 0, champ = CTR[b] && CTR[b][0];
      const trouve = a => { // un point libre dans la zone, tiré du hasard propre au milieu
        for (let t = 0; t < (ile ? 1600 : 700); t++) { let x, z; if (b === 'mare') { const an = rn() * TAU, d = lerp(2.9, DM - .2, rn()) * E; x = g.POND.x + Math.cos(an) * d * 1.25; z = g.POND.z + Math.sin(an) * d; } else { x = lerp(-W, W, rn()); z = lerp(-DP, DP, rn()); } if (t < 1000 && b === 'prairie' && ile && eloigne(champ, x, z) > 7 * UN) continue; if (libre(b, x, z, D.rayon, true, a)) { a.tx = x; a.tz = z; return true; } } return false; };
      for (const a of H.L) if (a.b === b && !a.part) { // celles qui restent : en place si leur herbe est encore à paître, sinon elles y vont, ou s'effacent
        if (n >= but) { a.part = true; continue; } if (libre(b, a.x, a.z, D.rayon, true, a)) { a.tx = a.x; a.tz = a.z; n++; continue; }
        a.part = true; const k = trouve(a); a.part = false; if (!k) { a.part = true; continue; } if (net || !chemin(b, a.x, a.z, a.tx, a.tz, D.rayon, false)) { a.x = a.tx; a.z = a.tz; if (!net) a.k = 0; } else { a.et = 1; a.t = 40; } n++;
      }
      while (n < but && H.L.length < D.max * 2) { const a = { b, x: 0, z: 0, tx: 1e6, tz: 1e6, cap: rn() * TAU, ray: D.rayon, k: net ? 1 : 0, part: false, et: 0, t: 2 + rn() * 9, te: 1, ph: rn() * 6, am: 0, gr: rn(), rn: RNG(Math.floor(rn() * 1e9)), ta: .92 + rn() * .16, robe: C(D.robes[Math.floor(rn() * D.robes.length)]), py: 0 }; if (CHA.length > 1) champ = CHA[n % 5 < 3 ? 0 : 1].c; /* deux bêtes sur cinq dans la prairie nord */ if (!trouve(a)) break; a.x = a.tx; a.z = a.tz; a.te = a.gr < .7 ? 1 : 0; H.L.push(a); n++; }
      if (net) H.L = H.L.filter(a => !a.part);
      p.nb = n; poserTroupe(0, true);
    }
    // états d'une bête : 0 broute, 1 marche, 2 tête haute
    function vivre(a, H, dt) {
      const D = H.D; a.t -= dt;
      if (a.et === 1) {
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
        if (d < .06 || a.t <= 0) { if (d > .06 && a.t <= 0 && !libre(a.b, a.x, a.z, D.rayon, false, a)) a.t = 4; else { a.et = 0; a.t = 6 + a.rn() * 14; a.tx = a.x; a.tz = a.z; } }
        else {
          const but = Math.atan2(-dz, dx); let e = but - a.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); a.cap += clamp(e, -dt * 1.1, dt * 1.1);
          const v = Math.abs(e) < .5 ? D.pas : D.pas * .15; a.am = Math.min(1, a.am + dt * 2); a.x += dx / d * Math.min(d, v * dt); a.z += dz / d * Math.min(d, v * dt); a.ph += v * dt * D.foulee;
        }
        a.te += (.25 - a.te) * Math.min(1, dt * 1.6);
      } else {
        a.am = Math.max(0, a.am - dt * 2); const but = a.et === 0 ? 1 : 0; a.te += (but - a.te) * Math.min(1, dt * 1.3);
        if (a.t <= 0) {
          if (a.rn() < .3) { a.et = a.et === 2 ? 0 : 2; a.t = 3 + a.rn() * 5; }
          else { // quelques pas vers une touffe voisine, devant elle de préférence
            a.et = 0; a.t = 1.5 + a.rn() * 3;
            for (let i = 0; i < 6; i++) { const c = a.cap + (a.rn() - .5) * (1.6 + i * .7), d = .6 + a.rn() * 2.2, x = a.x + Math.cos(c) * d, z = a.z - Math.sin(c) * d; if (libre(a.b, x, z, D.rayon, true, a) && chemin(a.b, a.x, a.z, x, z, D.rayon, true)) { a.tx = x; a.tz = z; a.et = 1; a.t = 30; break; } }
          }
        }
      }
    }
    let nBetes = 0;
    function poserTroupe(dt, fixe) {
      nBetes = 0;
      for (const nom in HERD) {
        const H = HERD[nom], D = H.D, e = H.iA.array, cam = r.lodPos; let n = 0, vu = false, dm = 1e9;
        for (let i = H.L.length - 1; i >= 0; i--) { const a = H.L[i]; if (a.part) { a.k -= dt * 1.6; if (a.k <= 0 || fixe && G.RM) H.L.splice(i, 1); } else if (a.k < 1) a.k = Math.min(1, a.k + dt * 1.6); }
        for (let i = 0; i < H.L.length; i++) {
          const a = H.L[i], geste = P[a.b].geste; if (dt > 0 && !a.part) vivre(a, H, dt);
          const gene = geste && geste.p ? Math.hypot(geste.x - a.x, geste.z - a.z) < 2.3 : false; a.gn = clamp((a.gn || 0) + (gene ? 4 : -1.5) * (dt || 0), 0, 1); // l'engin passe : la bête s'efface un instant
          const k = lisse(0, 1, a.k) * (1 - lisse(0, 1, a.gn)); if (k <= .01) continue;
          const y = sol(a.x, a.z), s = D.taille * a.ta * k, c = Math.cos(a.cap), sn = -Math.sin(a.cap), y1 = sol(a.x + c * .4, a.z + sn * .4), y0 = sol(a.x - c * .4, a.z - sn * .4);
          _q.setFromAxisAngle(_y, a.cap); _q2.setFromAxisAngle(_n.set(0, 0, 1), Math.atan2(y1 - y0, .8)); _q.multiply(_q2); _m.compose(_p.set(a.x, (y + (y0 + y1) / 2) / 2, a.z), _q, _s.set(s, s, s)); _m.toArray(H.im.instanceMatrix.array, n * 16);
          const o4 = n * 4, m = a.te > .9 ? Math.sin(a.ph + G.u.uTemps.value * 2.1 + a.gr * 9) * .035 : 0; e[o4] = (a.te + m) * D.bas; e[o4 + 1] = a.ph; e[o4 + 2] = a.am; e[o4 + 3] = a.gr; H.iR.array[n * 3] = a.robe[0]; H.iR.array[n * 3 + 1] = a.robe[1]; H.iR.array[n * 3 + 2] = a.robe[2]; n++;
          if (!r.sph[a.b] || r.sph[a.b].vu) vu = true;
          const dx = a.x - cam.x, dy = y - cam.y, dz = a.z - cam.z; dm = Math.min(dm, dx * dx + dy * dy + dz * dz);
        }
        if (H.loin) { const l = H.im.geometry === H.loin; if (l ? dm < 676 : dm > 784) H.im.geometry = l ? H.pres : H.loin; } // 26 et 28 unités
        H.im.count = n; H.im.visible = n > 0 && vu; H.vu = vu; nBetes += n; H.im.instanceMatrix.needsUpdate = H.iA.needsUpdate = H.iR.needsUpdate = true;
      }
    }

    // ----- gestes -----
    const GESTES = { labour: ['tracteur', 3], semis: ['tracteur', 3], moisson: ['moissonneuse', 1], fauche: ['faucheuse', 1], curage: ['pelle', -1] };
    const OU = { labour: 'friche', semis: 'friche', moisson: 'friche', fauche: 'prairie', curage: 'mare' };
    let vol = null, hor = 0;
    function geste(b, nom) {
      const p = P[b], d = GESTES[nom]; if (!p || !p.S || !p.ouv || !d || OU[nom] !== b || G.RM || (!p.S.m && nom !== 'curage')) return false; if (d[1] >= 0 && !p.J) return false;
      if (p.geste) finGeste(b); if (p.f < 1) finFront(b);
      const S = p.S, q = p.geste = { nom, genre: d[0], im: null, axe: null, t: 0, dur: d[1] < 0 ? 8 : clamp(p.J.long / 3.1, 5, ile ? 12 : 9), p: null, x: 0, z: 0, roule: 0, k: 0, vx: null, vz: 0 };
      if (d[1] >= 0) { // on remontre la parcelle telle qu'elle était : elle change derrière l'engin
        const av = Object.assign({}, S, { s: d[1] }); p.S0 = av; peindre(b, av, 0); p.f = 0; p.fondu = 0; p.vit = 0; salir(b);
        if (p.im) { const a = p.im.geometry.attributes.aBase, D0 = new Decor(sol); semer(av, D0); let v = 0; for (let i = 0; i < a.count; i++) if (a.getW(i) < 0 && !D0.cles[p.D.cle[i]]) { a.setW(i, ordre(S, p.J, a.getX(i), a.getZ(i))); v = 1; } if (v) a.needsUpdate = true; }
      } else { const t = 1.13 - .16 * PI * Math.max(.5, S.e), d2 = (ile ? 3.45 : 3.7) * E; q.x = g.POND.x + Math.cos(t) * d2 * 1.25; q.z = g.POND.z + Math.sin(t) * d2; q.cap = Math.atan2(q.z - g.POND.z, g.POND.x - q.x);
        decaler(b); p.S0 = S; p.f = 0; p.fondu = 1; p.vit = 0; if (p.im) { const B = p.im.geometry.attributes.aBase; let v = 0; for (let i = 0; i < B.count; i++) if (/^t\d/.test(p.D.cle[i])) { B.setW(i, .1 + (ile ? .14 : .2) * +p.D.cle[i].slice(1)); v = 1; } else if (B.getW(i) >= 0) B.setW(i, -1); if (v) B.needsUpdate = true; } } // les tas de vase montent pendant le curage
      vol = vol || K.volutes(18, 1.3, .8); if (vol && !vol.pose) { vol.pose = true; r.grp.add(vol.objet); }
      suivant(); return true;
    }
    // un seul engin à la fois : les gestes demandés ensemble se suivent, chaque parcelle attendant son tour dans son état d'avant
    function suivant() {
      let b = null; for (const k in P) { const q = P[k].geste; if (!q) continue; if (q.im) return; if (!b) b = k; } if (!b) return;
      const p = P[b], q = p.geste, me = materiauEngin(), x = engin(q.genre, p.S.m), im = q.im = new T.Mesh(x.g, me.m); q.axe = x.axe; q.p = true;
      im.customDepthMaterial = me.o; im.castShadow = im.receiveShadow = true; im.layers.enable(2); im.frustumCulled = false; objets.add(im);
      if (q.nom === 'curage') { im.position.set(q.x, sol(q.x, q.z), q.z); im.rotation.set(0, q.cap, 0); }
      bouger(b, 0);
    }
    function finGeste(b) { const p = P[b], q = p.geste; if (!q) return; if (q.im) { objets.remove(q.im); q.im.geometry.dispose(); } p.geste = null; p.fondu = 1; finFront(b); salir(b); }
    const _o = new T.Matrix4(), _r = new T.Matrix4();
    const pivot = (M4, x, y, a) => { M4.makeTranslation(x, y, 0); _r.makeRotationZ(a); M4.multiply(_r); _r.makeTranslation(-x, -y, 0); M4.multiply(_r); };
    let emis = 0;
    function bouger(b, dt) { // avance d'une image ; rend faux quand le geste est fini
      const p = P[b], q = p.geste, os = materiauEngin().os; q.t += dt; const k = q.t / q.dur, fin = q.dur + .7; if (q.t >= fin) { finGeste(b); return false; }
      const ech = lisse(0, .5, q.t) * (1 - lisse(q.dur + .1, fin, q.t)); q.im.scale.setScalar(Math.max(.001, ech));
      if (q.nom === 'curage') {
        p.f = clamp(k, 0, 1);
        const c = (q.t / 2.6) % 1, ph = c < .3 ? lisse(0, .3, c) : c < .5 ? 1 : 1 - lisse(.72, 1, c), piv = lisse(.36, .56, c) * (1 - lisse(.76, .98, c)) * 1.75; // descend, racle, se lève, pivote, vide
        const fl = lerp(.72, -.22, ph) + lisse(.32, .46, c) * (1 - lisse(.74, .96, c)) * .85, br = lerp(-1.5, -1.05, ph) - (c > .18 && c < .5 ? lisse(.18, .32, c) * .5 : c >= .5 ? .5 * (1 - lisse(.7, .95, c)) : 0), go = c > .58 && c < .8 ? .9 : -.7;
        os[0].identity(); os[1].makeRotationY(piv); os[2].makeRotationY(piv); _r.makeTranslation(.28, .58, -.1); os[2].multiply(_r); _r.makeRotationZ(fl); os[2].multiply(_r);
        os[3].copy(os[2]); _r.makeTranslation(1, 0, 0); os[3].multiply(_r); _r.makeRotationZ(br); os[3].multiply(_r); os[4].copy(os[3]); _r.makeTranslation(.76, 0, 0); os[4].multiply(_r); _r.makeRotationZ(go); os[4].multiply(_r);
        return true;
      }
      // place sur le trajet : passes droites, puis demi-tour en boucle
      const J = p.J, L = J.L, kk = clamp(k, 0, 1); let i = 0; while (i < L.length - 1 && kk >= L[i + 1].t0) i++;
      const a = L[i], n = L[Math.min(i + 1, L.length - 1)], off = q.nom === 'moisson' ? -1.1 : q.nom === 'fauche' ? -1.05 : 1.1; let x, z, cap; const sens = Math.sign(a.b - a.a);
      if (kk <= a.t1 || n === a) { const v = lerp(a.a, a.b, clamp((kk - a.t0) / (a.t1 - a.t0), 0, 1)); x = a.x + DX * (v + off * sens); z = a.z + DZ * (v + off * sens); cap = Math.atan2(-DZ * sens, DX * sens); }
      else { // demi-tour : demi-cercle entre les deux passes
        const w = (kk - a.t1) / (n.t0 - a.t1), t = lisse(0, 1, w), s2 = -sens; const q0 = a.b + off * sens, q1 = n.a + off * s2, x0 = a.x + DX * q0, z0 = a.z + DZ * q0, x1 = n.x + DX * q1, z1 = n.z + DZ * q1, bo = Math.sin(t * PI) * 1.05; x = lerp(x0, x1, t) + DX * sens * bo; z = lerp(z0, z1, t) + DZ * sens * bo; const c0 = Math.atan2(-DZ * sens, DX * sens), tour = (NX * DZ - NZ * DX) * sens > 0 ? 1 : -1; cap = c0 + tour * PI * t; }
      const d = q.vx == null ? 0 : Math.hypot(x - q.vx, z - q.vz); q.vx = x; q.vz = z; q.x = x; q.z = z; q.roule += d;
      const y = sol(x, z), c = Math.cos(cap), s = -Math.sin(cap), e = .5; q.im.position.set(x, y, z); q.im.rotation.set(0, cap, Math.atan2(sol(x + c * e, z + s * e) - sol(x - c * e, z - s * e), 2 * e), 'YXZ');
      os[0].identity(); pivot(os[1], q.axe[1][0], q.axe[1][1], -q.roule / Math.max(.1, q.axe[1][1])); pivot(os[2], q.axe[2][0], q.axe[2][1], -q.roule / Math.max(.1, q.axe[2][1])); pivot(os[3], q.axe[3][0], q.axe[3][1], -q.t * 5); os[4].identity();
      p.f = kk; if (vol && (emis -= dt) <= 0 && k < 1) { emis = .16; vol.emettre(x - c * 1.1, y + .15, z - s * 1.1, (Math.sin(q.t * 9)) * .4, .35, Math.cos(q.t * 7) * .4, .6); }
      return true;
    }

    // ----- chaque image -----
    let herbeT = 0;
    const api = {
      objets, tex, donnees: P, HERD,
      definir, geste, herbe, touffe, pied, LU, PL,
      // rend vrai pendant une vraie transition (front, geste) ; le bétail ne compte pas : il suit la cadence d'ambiance
      maj(dt) {
        let actif = false; hor += dt;
        for (const b in P) {
          const p = P[b]; if (p.ouv !== ouvert(b) || (!p.S && p.veut && ouvert(b))) { if (ouvert(b)) { if (p.veut) appliquer(b, p.veut, G.RM); p.ouv = true; } else p.ouv = false; }
          if (p.geste && p.geste.im) { actif = true; if (bouger(b, dt)) { if (p.geste.nom !== 'curage' && (herbeT -= dt) <= 0) { sale[b] = true; herbeT = .09; } } }
          if (p.f < 1 && !p.geste) { actif = true; p.f = Math.min(1, p.f + dt * p.vit); sale[b] = true; if (p.f >= 1 || G.RM) { finFront(b); if (!p.S) p.S0 = null; salir(b); } }
          U.uAgrF.value[F3[b]] = p.f; U.uAgrM.value[F3[b]] = p.fondu; if (p.mat) { p.mat.userData.u.uCr.value.x = p.f; p.mat2.userData.u.uCr.value.x = p.f; }
          const vu = p.ouv && (!r.sph[b] || r.sph[b].vu); if (p.im) p.im.visible = p.ouv; if (p.vieux) p.vieux.visible = p.ouv; 
        }
        suivant(); if (vol) vol.maj(hor);
        poserTroupe(G.RM ? 0 : dt, G.RM);
        return actif;
      },
      // milieux dont l'herbe et les plantes doivent être réécrites ; la scène vide la liste
      sales() { let q = null; for (const b in sale) { q = sale; } if (q) sale = {}; return q; },
      // vrai tant qu'un milieu montre une pratique, ou finit d'en effacer une
      actif() { for (const b in P) if (P[b].S || P[b].f < 1 || P[b].veut) return true; for (const n in HERD) if (HERD[n].L.length) return true; return false; },
      afficher() { U.tAgr.value = tex; U.uAgrB.value.set(-W, -DP, 2 * W, 2 * DP); U.uAgrT.value.set(1 / tw, 1 / th); }, // les uniformes servent au monde affiché
      qualite(q) { const av = Q; Q = q; if ((av === 0) === (q === 0)) return; for (const n in HERD) { const H = HERD[n], gm = H.D.faire(q > 0); gm.setAttribute('iA', H.iA); gm.setAttribute('iR', H.iR); H.pres.dispose(); if (H.loin) H.loin.dispose(); H.loin = null; H.im.geometry = H.pres = gm; leger(H); } for (const b in P) if (P[b].S) appliquer(b, P[b].S, true); },
      etat() { const o = { betes: nBetes, milieux: {} }; for (const b in P) { const p = P[b]; o.milieux[b] = { methode: p.S && p.S.m ? b + '-' + p.S.m : null, part: +p.part.toFixed(3), front: p.f, geste: p.geste ? p.geste.nom : null, betail: p.nb || 0, objets: p.im ? p.im.geometry.index.count / 3 : 0 }; } return o; },
      liberer() {
        for (const b in P) { const p = P[b]; if (p.geste && p.geste.im) { objets.remove(p.geste.im); p.geste.im.geometry.dispose(); } p.geste = null; jeter(p.im); jeter(p.vieux); [p.mat, p.mat2, p.prof].forEach(m => { if (m) m.dispose(); }); }
        for (const n in HERD) { r.grp.remove(HERD[n].im); HERD[n].pres.dispose(); if (HERD[n].loin) HERD[n].loin.dispose(); HERD[n].im.dispose(); delete HERD[n]; }
        if (vol) { r.grp.remove(vol.objet); vol.liberer(); vol = null; } r.grp.remove(objets); tex.dispose(); if (U.tAgr.value === tex) U.tAgr.value = vide;
        for (const b in r.herbes) r.herbes[b].agr = null;
      }
    };
    return api;
  };
  G.agraire.MILIEUX = MIL; G.agraire.METHODES = METHODES; G.agraire.AMENAGEMENTS = AMEN;
  // présentoir des essais : géométries seules
  G.agraire.formes = { vache, mouton, engin };
})();
