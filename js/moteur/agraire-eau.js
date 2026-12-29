// Sylve, moteur 3D : les pratiques agricoles de la tourbière, du marais saumâtre et de la montagne.
// Même principe que agraire.js (chargé avant) : le motif se peint dans le sol et l'herbe existants ; s'y ajoutent un seul maillage d'objets pour
// les trois milieux, un troupeau instancié et, le temps d'un geste, un engin. Aucune plante du joueur n'est retirée ni déplacée.
// Aucune position n'est écrite en dur : tout se lit dans la géographie du monde (G.geo). Contrat : docs/moteur.md, « Pratiques agricoles ».
// Ce fichier enveloppe G.agraire : la scène garde un seul interlocuteur, qui répartit les appels entre les deux fichiers selon le milieu.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.effets || !G.agraire || !G.agraire.formes || !G.agraireSol) return;
  const terres = G.agraire, FT = terres.formes;
  const { RNG, clamp, lisse, lerp, n2, C, mixC, mulC, variante } = G.outils, K = G.effets, { Lot, mat } = K, PI = Math.PI, TAU = PI * 2;
  const RANG = .42, PLEIN = .77; // écart entre deux rangs ; part travaillée la plus grande : plus d'un cinquième du milieu reste sauvage
  const MIL = ['tourbiere', 'marais', 'montagne'], METHODES = ['trad', 'int', 'agro'], AMEN = { tourbiere: ['fosses'], marais: ['recul'], montagne: ['chiens', 'reboisement'] };

  // =====================================================================
  //  CULTURES : sol, sillons, herbe (couleur, hauteur, largeur, part gardée, rangs), taille des plantes du joueur (pk ; pl : ligneux), teinte prise (tp)
  // =====================================================================
  const FLEURS = ['#8a63d8', '#f4f0e2', '#f0c93a', '#d9688f'];
  const def = (sol, sil, herbe, h, l, d, rang, pk, tp, o) => Object.assign({ sol: C(sol), sil, herbe: C(herbe), h, l, d, rang, pk, pl: pk, tp, fl: null, pf: 0, pat: false }, o || {});
  const pat = o => Object.assign({ pat: true, pl: .2 }, o || {});
  const CULT = {
    rien: null,
    fosse: def('#211a15', 0, '#4a4030', .3, .6, .02, 0, .12, .3),
    // tourbière
    taille: def('#2b1f18', .25, '#4a3a2a', .3, .6, .03, 0, .16, .4), sechoir: def('#62452f', 0, '#8a6a44', .3, .7, .1, 0, .24, .4),
    noir: def('#33271f', .95, '#6b5a40', .3, .5, .04, 1, .2, .4), noirSemis: def('#392c23', .85, '#8fce46', .45, .8, 1, 1, .22, .4),
    mais: def('#35421f', .7, '#3c8a30', 1.7, 2.3, 1, 1, .3, .4), chaumeN: def('#8a7044', .6, '#d9bf78', .34, .9, 1, 1, .24, .5),
    pre: def('#5c8234', 0, '#8ac24c', .5, 1.4, 1, 0, .3, .6, pat()), preH: def('#6f7f42', 0, '#8a9a54', .4, 1.2, 1, 0, .3, .5, pat()),
    roseauV: def('#43502a', .3, '#8fb04a', 1.9, 1.7, 1, .8, .32, .5), roseauO: def('#5c5230', .3, '#dcc07c', 2.1, 1.7, 1, .8, .32, .7), roseauC: def('#8f7c4e', .55, '#d8c48c', .3, 1, 1, 1, .28, .5),
    massV: def('#33462a', .3, '#3f8a3c', 1.6, 1.7, 1, .8, .32, .5), massO: def('#4e4226', .3, '#b58a48', 1.6, 1.7, 1, .8, .32, .6),
    sphV: def('#7f8e42', .2, '#b4c466', .22, .9, .6, .5, .62, 0), sphR: def('#7f4c38', .2, '#a8705a', .22, .9, .6, .5, .62, .1),
    // marais
    gazon: def('#5f8644', 0, '#7eae58', .34, 1.3, 1, 0, .4, .4, pat()), gazonO: def('#7c8648', 0, '#a8b468', .34, 1.3, 1, 0, .4, .4, pat()), herbu: def('#566a40', 0, '#879a62', 1.05, 1.3, 1, 0, 1, 0),
    refuge: def('#a58d62', 0, '#a08a58', .3, .6, .15, 0, .2, .4, pat()), repos: def('#66803f', 0, '#88a85c', .65, 1.3, 1, 0, .7, .2), salic: def('#a4553f', 0, '#c0604a', .4, 1, .7, 0, 1.05, 0), digue: def('#7d9448', 0, '#98b45a', .4, 1, .6, 0, .2, .4),
    bleV: def('#5f7430', .5, '#7fb83c', .9, 1.5, 1, .8, .26, .5), bleV2: def('#6f7c3a', .5, '#a4c850', .75, 1.5, 1, .8, .26, .5), bleO: def('#cfa250', .45, '#f2c25a', 1.25, 1.6, 1, .7, .26, .8), bleO2: def('#c2ac6a', .45, '#ead596', 1.1, 1.6, 1, .7, .26, .8),
    chaume: def('#d3b36c', .6, '#e2c67e', .34, 1, 1, 1, .24, .5), chaume2: def('#8a6f52', .9, '#b09668', .3, .7, .3, 1, .22, .4), argile: def('#6d5a49', .95, '#8a7450', .3, .5, .05, 1, .2, .4), argileS: def('#75624e', .8, '#8fce46', .42, .8, 1, 1, .22, .4),
    // montagne
    alpR: def('#93a04a', 0, '#94c25c', .3, 1.1, 1, 0, .45, .4, pat()), alpM: def('#5f8438', 0, '#84b650', .7, 1.1, 1, 0, .75, .2, pat()), alpH: def('#3f6a2c', 0, '#66a844', 1.15, 1.1, 1, 0, 1, 0, pat({ fl: FLEURS, pf: .22 })),
    alpO: def('#8f8044', 0, '#c4b266', .5, 1.1, 1, 0, .7, .3, pat()), alpOR: def('#8a8448', 0, '#b4ae68', .3, 1.1, 1, 0, .45, .4, pat()), alpG: def('#77724a', 0, '#a09a66', .3, 1, 1, 0, .5, .4, pat()),
    plant: def('#7d6f48', 0, '#93a052', .5, 1, .55, 0, .5, .2, { pl: .3 }), nu: def('#94795a', 0, '#a89468', .25, .7, .06, 0, .35, .4, pat()), sente: def('#a98c64', 0, '#b8a070', .25, .6, .03, 0, .3, .4, pat()), parc: def('#7a6040', 0, '#8f7c4c', .25, .7, .08, 0, .2, .4, pat())
  };
  const NOMS = Object.keys(CULT), RG = {}; NOMS.forEach((n, i) => { RG[n] = i; }); const LC = NOMS.map(n => CULT[n]);

  // ---------- quelle culture en un point ? chaque méthode a sa géométrie : bandes et tranchées, blocs derrière la digue, courbes de niveau ----------
  const ROT = { // cultures de chaque saison : 0 semis, 1 pousse et épis, 2 récolte, 3 hiver
    noir: ['noirSemis', 'mais', 'chaumeN', 'noir'], pre: ['pre', 'pre', 'pre', 'preH'],
    ble: ['bleV', 'bleO', 'chaume', 'argileS'], ble2: ['bleV2', 'bleO2', 'chaume2', 'argile'],
    ros: ['roseauV', 'roseauV', 'roseauO', 'roseauC'], mas: ['massV', 'massV', 'massO', 'massO'], gaz: ['gazon', 'gazon', 'gazonO', 'gazonO'],
    alpR: ['alpM', 'alpR', 'alpOR', 'alpG'], alpM: ['alpM', 'alpM', 'alpO', 'alpG'], alpH: ['alpM', 'alpH', 'alpO', 'alpG']
  };
  const rot = (n, s) => RG[ROT[n][s]], BANDES = ['ros', 'sphV', 'mas', 'sphR', 'ros', 'sphV'];
  function cultureTourbiere(S, u) { // u : en travers des bandes, 0 à 1
    if (S.m === 'trad') { const q = u * 4, i = Math.min(3, Math.floor(q)), f = q - i; return f < .1 ? 0 : f < .4 ? RG.taille : f < .68 ? RG.sechoir : 0; } // une bande sur trois garde sa végétation
    if (S.m === 'int') {
      const q = u * 4, i = Math.min(3, Math.floor(q)), f = q - i, l = (S.u1 - S.u0) / 4; if (Math.min(f, 1 - f) * l < .2) return RG.fosse;
      return rot(i === 3 ? 'pre' : 'noir', S.s);
    }
    const i = Math.min(5, Math.floor(u * 6)), f = u * 6 - i; if (f > .86 && i < 5) return RG.fosse; const n = BANDES[i]; return n[0] === 's' ? RG[n] : rot(n, S.s);
  }
  // r : avancée vers l'étang (6 à l'entrée du marais) ; k : place le long du rivage, 0 à 1 sur la largeur travaillée
  function cultureMarais(S, r, k, x, z) {
    if (S.rec) { // digue reculée : dehors, la marée est revenue ; l'ancienne digue s'efface
      if (Math.abs(r - R_RECUL) < .28) return RG.digue; if (r > R_RECUL) return Math.abs(r - R_DIGUE) < .25 ? RG.herbu : r > 8.7 ? RG.salic : S.m && S.m !== 'int' ? 0 : RG.herbu; if (!S.m) return 0;
    }
    if (S.m === 'int') { const R = S.rec ? R_RECUL : R_DIGUE; if (r > R + .3) return 0; if (r > R - .3) return RG.digue; const q = k * S.nb, i = Math.floor(q), f = q - i, l = (S.w1 - S.w0) / S.nb; if (Math.min(f, 1 - f) * l < .22) return RG.fosse; return rot(i % 2 ? 'ble2' : 'ble', S.s); }
    if (S.m === 'agro') { const i = Math.min(3, Math.floor(k * 4)), n = (i - S.s + 4) % 4; return n === 0 ? RG.herbu : n === 1 ? rot('gaz', S.s) : n === 2 ? RG.herbu : RG.repos; } // secteurs : le troupeau est dans l'un, un autre repousse, deux gardent une herbe haute
    if (S.ref && Math.hypot(x - S.ref[0], z - S.ref[1]) < 1.35) return RG.refuge; return n2(x * .9 + 3, z * .9) > .42 ? RG.herbu : rot('gaz', S.s);
  }
  const R_DIGUE = 9, R_RECUL = 7.25; // tracé de la digue de mer et de la digue reculée, en avancée vers l'étang
  // a : angle autour du sommet, 0 face à la vue, 0 à 1 sur la largeur travaillée ; h : altitude de plan
  const REB = (S, k) => { const a = lerp(S.a0, S.a1, k); return a > .5 && a < 1.3; }; // versant planté : à côté de la face visible, hors du pâturage
  function cultureMontagne(S, k, h, x, z) {
    if (S.pen && Math.hypot(x - S.pen[0], z - S.pen[1]) < 1.12) return RG.parc;
    if (S.reb && REB(S, k)) return RG.plant; if (!S.m) return 0;
    if (S.m === 'trad') return S.cab && Math.hypot(x - S.cab[0], z - S.cab[1]) < 4.2 + n2(x, z) ? rot('alpR', S.s) : rot('alpM', S.s);
    if (S.m === 'int') {
      const b = n2(x * 1.15 + 9, z * 1.15 + 2); if (b > .42) return RG.nu;
      const q = (h * (S.ile ? 2.1 : 2.8) + n2(x * .5, z * .5) * .35) % 1; if (q < .2) return RG.sente; return rot('alpR', S.s); // sentes le long des courbes de niveau
    }
    const i = Math.min(3, Math.floor(k * 4)), n = (i - S.s + 4) % 4; return rot(['alpR', 'alpM', 'alpH', 'alpH'][n], S.s);
  }

  // =====================================================================
  //  UNIFORMES ET SHADERS : un second motif de sol, ajouté à celui d'agraire.js dans la variante « AGREAU »
  // =====================================================================
  const vide = new T.DataTexture(new Uint8Array(16), 1, 4, T.RGBAFormat), PASSE = .05;
  const U = { tAgE: { value: vide }, uAgEB: { value: new T.Vector4(0, 0, 1, 1) }, uAgET: { value: new T.Vector2(1, 1) }, uAgEF: { value: new T.Vector3(1, 1, 1) } };
  const front = (f, o) => clamp((f * (1 + PASSE) - o) / PASSE, 0, 1);
  { const A = G.agraireSol; G.agraireSol = {
    tete: A.tete + '#if defined( AGRAIRE ) && defined( AGREAU )\nuniform sampler2D tAgE; uniform vec4 uAgEB; uniform vec2 uAgET; uniform vec3 uAgEF;\n#endif\n',
    corps: A.corps + `#if defined( AGRAIRE ) && defined( AGREAU )
        {
          vec2 pA = vUv / .42, qA = clamp( ( pA - uAgEB.xy ) / uAgEB.zw, uAgET * .5, 1. - uAgET * .5 ), sA = vec2( 1., .25 );
          vec4 cA = texture2D( tAgE, qA * sA ), cB = texture2D( tAgE, qA * sA + vec2( 0., .25 ) ), xA = texture2D( tAgE, qA * sA + vec2( 0., .5 ) ), mA = texture2D( tAgE, qA * sA + vec2( 0., .75 ) );
          float kA = clamp( ( dot( mA.rgb, uAgEF ) * ${(1 + PASSE).toFixed(3)} - xA.r ) / ${PASSE.toFixed(3)}, 0., 1. );
          vec4 cu = mix( vec4( cA.rgb * cA.rgb, cA.a ), vec4( cB.rgb * cB.rgb, cB.a ), kA ); float sil = mix( xA.g, xA.b, kA );
          float aA = xA.a * 3.14159265, rA = dot( pA, vec2( - sin( aA ), cos( aA ) ) ) * ${(TAU / RANG).toFixed(5)} + ( tB.r - .12 ) * 4.;
          // la teinte propre du sol (tourbe brune, salicorne rouge) est en partie neutralisée : la culture garde sa couleur ; usée, elle pâlit
          #ifdef USURE
          cu.rgb /= mix( vec3( 1. ), clamp( vColor.rgb, .35, 1.8 ), .3 );
          #else
          cu.rgb /= mix( vec3( 1. ), clamp( vColor.rgb, .35, 1.8 ), .85 );
          #endif
          sil *= 1. - smoothstep( 30., 75., length( vViewPosition ) ) * .7;
          alb = mix( alb, cu.rgb * ( .66 + tB.r * 2.8 ) * ( 1. + sil * ( sin( rA ) * .42 + sin( rA * 2. + 1. ) * .1 - .08 ) ), cu.a );
          agrE = max( agrE, cu.a * min( 1., .25 + sil ) );
        }
        #endif
        `,
    fin: A.fin, brancher(sh) { A.brancher(sh); for (const k in U) sh.uniforms[k] = U[k]; }
  }; }

  const M = {};
  const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .85, metalness: 0, envMapIntensity: .5 }, o || {}));
  const prof = () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  const greffe = (m, cle, uu, tete, normale, pos, frag) => {
    m.onBeforeCompile = sh => {
      for (const k in uu) sh.uniforms[k] = uu[k];
      sh.vertexShader = tete + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + normale).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pos);
      if (frag) sh.fragmentShader = frag(sh.fragmentShader);
    };
    m.customProgramCacheKey = () => cle; return m;
  };
  // Objets : chacun sort de terre quand le front de son milieu l'atteint. aBase = pied et ordre (-1 : déjà là) ; aX = (milieu, eau).
  // uCrE : avancée des trois milieux, puis sens (-1 pour le maillage de ce qui s'en va).
  const T_OBJ = o => 'attribute vec4 aBase; attribute vec2 aX; uniform vec4 uCrE; ' + (o ? '' : 'varying float vLu; ') + '\nfloat agrG(){ float f = aX.x < .5 ? uCrE.x : aX.x < 1.5 ? uCrE.y : uCrE.z; float g = clamp( ( f * 1.1 - max( aBase.w, 0. ) ) / .1, 0., 1. ); g = g * g * ( 3. - 2. * g ); return uCrE.w > 0. ? ( aBase.w < - .5 ? 1. : g ) : 1. - g; }';
  const P_OBJ = 'transformed = mix( aBase.xyz, transformed, agrG() );';
  const F_OBJ = s => 'varying float vLu;\n' + s.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, .1, vLu );').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if ( vLu > .5 ) gl_FragColor.a = 2.;'); // l'eau ne prend ni ocre ni neige
  function materiauObjets(sens) {
    const uu = { uCrE: { value: new T.Vector4(1, 1, 1, sens) } }, m = greffe(std({ shadowSide: T.DoubleSide }), 'eau-objet', uu, T_OBJ(), '', P_OBJ + ' vLu = aX.y;', F_OBJ); m.userData.u = uu;
    const o = greffe(prof(), 'eau-objet-o', uu, T_OBJ(true), '', P_OBJ); return { m, o, u: uu.uCrE.value };
  }
  // Bétail : mêmes modèles et mêmes attributs que dans agraire.js (aM, iA, iR) ; iS = pente du sol dans le repère de la bête : le corps reste presque
  // d'aplomb et chaque patte s'allonge ou se replie jusqu'au sol, même sur un versant.
  const T_BETE = 'attribute vec4 aM; attribute vec4 iA; attribute vec2 iS; uniform vec2 uCou;\nvec2 agrR( vec2 p, float a ){ float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }\nfloat agrA(){ return aM.x > 0. ? - aM.x * iA.x : aM.y * iA.z * sin( iA.y + aM.z ); }';
  const P_BETE = '{ float a = agrA(); vec2 o = aM.x > 0. ? uCou : vec2( aM.x + 10., uCou.y * .68 ); if ( aM.x > 0. || aM.x < - 5. ) transformed.xy = o + agrR( transformed.xy - o, a ); if ( aM.x < - 5. ) transformed.y += dot( iS, transformed.xz ) * clamp( 1. - position.y / ( uCou.y * .95 ), 0., 1. ); }';
  function materiauBete(cou) {
    const uu = { uCou: { value: new T.Vector2(cou.x, cou.y) }, uTache: { value: cou.t } }, m = std({ roughness: .95, envMapIntensity: .15 }); m.emissive = new T.Color(.04, .03, .018);
    greffe(m, 'eau-bete', uu, T_BETE + '\nvarying vec4 vBete; attribute vec3 iR; varying vec3 vRobe; varying vec3 vCol; varying float vGraine;', 'objectNormal.xy = agrR( objectNormal.xy, agrA() );', P_BETE + '\nvBete = vec4( position, aM.w ); vRobe = iR; vCol = color.rgb; vGraine = iA.w;',
      s => 'uniform float uTache; varying vec4 vBete; varying vec3 vRobe; varying vec3 vCol; varying float vGraine;\n' + s.replace('#include <color_fragment>', `vec3 robe = vec3( 1. );
    { vec3 q = vBete.xyz * vec3( 4.6, 4.2, 4.4 ) + fract( vGraine * vec3( 7.13, 3.71, 5.39 ) ) * 20.;
      float n = sin( q.x + sin( q.z * 1.3 + 1. ) * 1.2 ) + sin( q.y * 1.2 + sin( q.x * .9 ) * 1.4 ) + sin( q.z * 1.4 + q.x * .6 );
      robe = mix( vec3( 1. ), vRobe, vBete.w * smoothstep( - .1, .1, n + uTache ) ); robe *= .93 + .07 * sin( q.x * 5. + sin( q.y * 6. ) ) * sin( q.z * 6. + q.y * 3. ); }
    diffuseColor.rgb *= vCol * robe;`));
    return { m, o: greffe(prof(), 'eau-bete-o', uu, T_BETE, '', P_BETE) };
  }

  // =====================================================================
  //  FORMES
  // =====================================================================
  const PR = {};
  function prims() {
    if (PR.boite) return PR;
    PR.boite = new T.BoxGeometry(1, 1, 1); PR.cyl8 = new T.CylinderGeometry(1, 1, 1, 8); PR.cyl5 = new T.CylinderGeometry(1, 1, 1, 5); PR.pieu = new T.CylinderGeometry(.8, 1, 1, 4, 1, true); PR.cone = new T.ConeGeometry(1, 1, 5, 1, true); PR.dome = new T.SphereGeometry(1, 8, 4, 0, TAU, 0, PI / 2);
    const g = new T.BufferGeometry(), I = []; for (let i = 12; i < 36; i++) I.push(PR.boite.index.array[i]); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, PR.boite.attributes[n]); g.setIndex(I); PR.lisse = g;
    // toit à deux pans, faîtage le long de x, posé sur y = 0
    const P = [-.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 1, 0, .5, 0, -.5, -.5, 0, -.5, -.5, 1, 0, .5, 1, 0, .5, 0, .5, .5, 0, -.5, .5, 1, 0, -.5, 0, -.5, -.5, 0, .5, -.5, 1, 0], t = new T.BufferGeometry();
    t.setAttribute('position', new T.Float32BufferAttribute(P, 3)); t.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]); t.computeVertexNormals(); PR.toit = t; return PR;
  }
  // ombre d'une bête : corps, tête et pattes en boîtes, avec les mêmes attributs que le modèle
  function ombreBete(nom) {
    const P = prims(), v = nom === 'vache', l = new Lot(), A = [], add = (g, m, a) => { const n0 = l.n; l.add(g, [1, 1, 1], m); for (let i = n0; i < l.n; i++) A.push(...a); };
    if (v) { add(P.boite, [-.05, .6, 0, 0, 0, 0, 1.05, .42, .42], [0, 0, 0, 0]); add(P.boite, [.75, .82, 0, 0, 0, -.4, .46, .18, .17], [1, 0, 0, 0]); } else { add(P.boite, [-.03, .43, 0, 0, 0, 0, .62, .34, .36], [0, 0, 0, 0]); add(P.boite, [.4, .57, 0, 0, 0, -.4, .26, .13, .13], [1, 0, 0, 0]); }
    const X = v ? [.3, -.42] : [.18, -.22], z = v ? .115 : .085, h = v ? .5 : .3, e = v ? .05 : .036; [-1, 1].forEach(s => X.forEach((x, i) => add(P.lisse, [x, h / 2, s * z, 0, 0, PI / 2, h, e * 1.6, e * 1.6], [x - 10, v ? .42 : .45, i * PI + (s > 0 ? PI : 0), 0])));
    const g = l.geo(); g.setAttribute('aM', new T.Float32BufferAttribute(A, 4)); return g;
  }
  const ESPECES = {
    vache: { cou: { x: .38, y: .6, t: 9 }, bas: 1.12, taille: 1, max: 9, rayon: .56, pas: .3, foulee: 11, robes: { tourbiere: ['#c08a52', '#b07c48', '#c99a62'], montagne: ['#b5763e', '#a86a36', '#bd8248'] } },
    mouton: { cou: { x: .24, y: .5, t: -9 }, bas: .95, taille: 1.05, max: 27, rayon: .36, pas: .26, foulee: 15, robes: {} }
  };
  // bêtes à l'effectif plein, par milieu et par méthode ; saisons où elles sont là (l'estive ne porte de bêtes qu'en été)
  const TROUPE = { tourbiere: { int: ['vache', 3, [1, 1, 1, 0]] }, marais: { trad: ['mouton', 10, [1, 1, 1, 1]], agro: ['mouton', 7, [1, 1, 1, 1]] }, montagne: { trad: ['mouton', 11, [0, 1, 0, 0]], int: ['mouton', 16, [0, 1, 0, 0]], agro: ['vache', 6, [0, 1, 0, 0]] } };

  // ---------- engins : la petite pelle vient d'agraire.js ; la faucheuse à chenilles est propre à ce fichier ----------
  const NOS = 5;
  function materiauEngin() {
    if (M.engin) return M.engin;
    const mt = []; for (let i = 0; i < NOS; i++) mt.push(new T.Matrix4());
    const uu = { uOs: { value: mt } }, tete = 'attribute float aOs; uniform mat4 uOs[ ' + NOS + ' ];\nmat4 agrOs(){ if ( aOs < .5 ) return uOs[ 0 ]; if ( aOs < 1.5 ) return uOs[ 1 ]; if ( aOs < 2.5 ) return uOs[ 2 ]; if ( aOs < 3.5 ) return uOs[ 3 ]; return uOs[ 4 ]; }', p = 'transformed = ( agrOs() * vec4( transformed, 1. ) ).xyz;';
    return (M.engin = { m: greffe(std({ roughness: .5, metalness: .05 }), 'eau-engin', uu, tete, 'objectNormal = ( agrOs() * vec4( objectNormal, 0. ) ).xyz;', p), o: greffe(prof(), 'eau-engin-o', uu, tete, '', p), os: mt });
  }
  function chenillard() { // regarde vers +x : larges chenilles, barre de coupe et rabatteur devant, benne derrière
    const P = prims(), l = new Lot(), A = [], add = (o, g, c, m) => { const n0 = l.n; l.add(g, C(c), m); for (let i = n0; i < l.n; i++) A.push(o); };
    [-1, 1].forEach(s => { add(0, P.boite, '#2b2925', [-.1, .19, s * .5, 0, 0, 0, 1.5, .3, .42]); add(0, P.boite, '#4a4842', [-.1, .19, s * .5, 0, 0, 0, 1.2, .16, .44]); });
    add(0, P.boite, '#c2573a', [-.05, .5, 0, 0, 0, 0, 1.3, .24, .8]); add(0, P.boite, '#2f4149', [.34, .84, 0, 0, 0, 0, .4, .44, .56]); add(0, P.boite, '#ece2c8', [.34, 1.09, 0, 0, 0, 0, .5, .06, .66]);
    add(0, P.boite, '#a34730', [-.48, .78, 0, 0, 0, 0, .72, .34, .84]); add(0, P.boite, '#d9bd78', [-.48, .97, 0, 0, 0, 0, .62, .1, .72]);
    add(0, P.boite, '#6d6c66', [.78, .32, 0, 0, 0, -.4, .4, .1, .5]); add(0, P.boite, '#ece2c8', [1, .2, 0, 0, 0, 0, .2, .18, 1.6]); add(0, P.boite, '#aeb0ac', [1.14, .1, 0, 0, 0, 0, .12, .03, 1.6]);
    for (let i = 0; i < 4; i++) add(3, P.boite, '#ece2c8', [1.12 + Math.cos(i * PI / 2) * .2, .42 + Math.sin(i * PI / 2) * .2, 0, 0, 0, 0, .04, .04, 1.5]);
    const g = l.geo(); g.setAttribute('aOs', new T.Float32BufferAttribute(A, 1)); return { g, axe: [1.12, .42] };
  }

  // ---------- objets d'un milieu : pièces, pieds, ordre d'apparition ; ce qui est plat ou petit ne porte pas d'ombre ----------
  function Decor(sol, num, avant) { this.l = new Lot(); this.B = []; this.X = []; this.cle = []; this.O = []; this.sol = sol; this.num = num; this.avant = avant; this.cles = {}; this.obst = []; this.b = [0, 0, 0]; this.ord = 0; this.nom = ''; this.ombre = true; this.eau = 0; }
  Decor.prototype.objet = function (cle, x, z, ordre, rayon) { const y = this.sol(x, z); this.b = [x, y, z]; this.ord = this.avant && this.avant[cle] ? -1 : clamp(ordre || 0, 0, 1); this.cles[cle] = 1; this.nom = cle; if (rayon) this.obst.push(x, z, rayon); return y; };
  Decor.prototype.add = function (g, col, m, bases) {
    const n0 = this.l.n, i0 = this.l.I.length; this.l.add(g, col, m);
    for (let i = n0; i < this.l.n; i++) { const q = bases ? bases[i - n0] : this.b; this.B.push(q[0], q[1], q[2], this.ord < 0 ? -1 : bases && q[3] != null ? q[3] : this.ord); this.X.push(this.num, this.eau); this.cle.push(this.nom); }
    if (this.ombre) this.O.push(i0, this.l.I.length);
  };
  Decor.prototype.pose = function (g, col, ry, m) { this.add(g, col, new T.Matrix4().multiplyMatrices(mat([this.b[0], this.b[1], this.b[2], 0, ry, 0]), mat(m))); };
  // bande drapée sur le sol : L = [[x, z]…] ; coupe = [[écart, hauteur]…] de gauche à droite ; col(i, j) : couleur du pan j ; ordre(k) ; bas(x, z) : niveau du pied
  Decor.prototype.bande = function (cle, L, coupe, col, ordre, bas) {
    if (L.length < 2) return; const P = [], I = [], B = [], CO = [], n = coupe.length; this.objet(cle, L[0][0], L[0][1], 0); bas = bas || this.sol;
    L.forEach((p, i) => {
      const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      for (let q = 0; q < (n - 1) * 2; q++) { // chaque pan a ses propres sommets : arêtes nettes
        const j = (q + 1) >> 1, c = coupe[j], bout = c[2] && (i === 0 || i === L.length - 1) ? .15 : 1, x = p[0] - tz * c[0], z = p[1] + tx * c[0], y = bas(x, z); P.push(x, y + c[1] * bout, z); B.push([x, y - .03, z, ordre ? ordre(i / (L.length - 1), p) : 0]); CO.push(col(i, q >> 1));
      }
    });
    const np = (n - 1) * 2; for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < np; j += 2) { const a = i * np + j, b = a + np; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); let k = 0; this.add(g, () => CO[k++], [], B);
  };
  const BOIS = C('#a98458'), BOIS2 = C('#86643f'), CLAIR = C('#d9c49a'), EAUN = C('#26343a'), EAUT = C('#2c2a26'), T1 = C('#3a281d'), T2 = C('#6b4d38'), HERBE1 = C('#64803a'), HERBE2 = C('#708c42'), HERBE3 = C('#6f6a3c'), TERRE = C('#b09a6c'), PIERRE = C('#a29a8a');
  const FORMES = {
    eau(D, cle, L, w, col, ordre, haut) { D.ombre = false; D.eau = 1; const h = .03 + (haut || 0); D.bande(cle, L, [[-w, h], [w, h]], () => col || EAUN, ordre); D.eau = 0; D.ombre = true; },
    // tas de briques de tourbe à claire-voie
    briques(D, cle, x, z, o, ry, n) { const P = prims(); D.objet(cle, x, z, o, .4); for (let e = 0; e < n; e++) D.pose(P.boite, mulC(mixC(T1, T2, .3 + e * .22), 1.1), ry + (e % 2 ? .12 : -.1), [0, .08 + e * .15, 0, 0, 0, 0, .64 - e * .12, .13, .48 - e * .08]); },
    beche(D, cle, x, z, ry) { const P = prims(); D.objet(cle, x, z, .2); D.pose(P.pieu, BOIS, ry, [0, .42, 0, .18, 0, 0, .022, .7, .022]); D.pose(P.boite, C('#8f9290'), ry, [0, .08, -.06, .18, 0, 0, .15, .26, .03]); D.pose(P.boite, BOIS2, ry, [0, .77, .06, .18, 0, 0, .18, .035, .035]); },
    vannette(D, cle, x, z, ry, w, fort) { const P = prims(), e = fort ? .09 : .05; D.objet(cle, x, z, .3, .3); [-1, 1].forEach(s => D.pose(P.pieu, BOIS2, ry, [s * w, .2, 0, 0, 0, 0, e, .54, e])); D.pose(P.boite, BOIS, ry, [0, .11, 0, 0, 0, 0, w * 2, .28, e]); if (fort) D.pose(P.boite, CLAIR, ry, [0, .3, 0, 0, 0, 0, w * 2.4, .06, .13]); },
    botte(D, cle, x, z, o, ry) { const P = prims(); D.objet(cle, x, z, o, .3); D.pose(P.cyl5, (a, y) => mixC(C('#b8965a'), C('#ead7a2'), y + .5), ry, [0, .13, 0, PI / 2, 0, 0, .15, .85, .13]); D.pose(P.cyl5, BOIS2, ry, [0, .13, 0, PI / 2, 0, 0, .158, .05, .138]); },
    tas(D, cle, x, z, o, r, h) { const P = prims(); D.objet(cle, x, z, o, r); D.pose(P.dome, (a, b, c) => mulC(mixC(C('#8f7440'), C('#d0b070'), b), .9 + Math.sin(a * 9 + c * 7) * .1), 0, [0, -.04, 0, 0, 0, 0, r, h, r * .85]); },
    quenouille(D, cle, x, z, h) { const P = prims(); D.objet(cle, x, z, .5); D.ombre = false; D.pose(P.pieu, C('#8a9a50'), 0, [0, h / 2, 0, .05, 0, .06, .014, h, .014]); D.pose(P.pieu, C('#5e3a20'), 0, [-.03, h * .93, .03, .05, 0, .06, .045, .26, .045]); D.ombre = true; },
    // clôture : piquets et fils ; null coupe la ligne. fils : hauteurs ; ep : épaisseur
    cloture(D, cle, pts, h, col, fils, ep, coulF) {
      const P = prims(); let q = null;
      pts.forEach((p, i) => {
        if (!p) { q = null; return; } const y = D.objet(cle + ':' + i, p[0], p[1], p[2] || 0); D.pose(P.pieu, col, i * 1.7, [0, h / 2 - .06, 0, 0, 0, 0, ep, h + .12, ep]);
        if (q) { const dx = p[0] - q[0], dz = p[1] - q[2], dy = y - q[1], L = Math.hypot(dx, dz); D.ombre = false; fils.forEach(k => D.add(P.lisse, coulF || col, new T.Matrix4().multiplyMatrices(mat([(q[0] + p[0]) / 2, (q[1] + y) / 2 + h * k, (q[2] + p[1]) / 2, 0, -Math.atan2(dz, dx), 0]), mat([0, 0, 0, 0, 0, Math.atan2(dy, L), Math.hypot(L, dy), ep * .55, ep * .4])))); D.ombre = true; }
        q = [p[0], y, p[1]];
      });
    },
    digue(D, cle, L, h, w, ordre, bas) { D.bande(cle, L, [[-w, -.05], [-w * .24, h, 1], [w * .24, h, 1], [w, -.05]], (i, j) => j === 1 ? TERRE : j ? HERBE1 : HERBE2, ordre, bas); },
    // porte à clapet au pied de la digue, là où passe un chenal
    clapet(D, cle, x, z, ry, y) { const P = prims(); D.objet(cle, x, z, .5, .8); D.b[1] = y; D.pose(P.boite, PIERRE, ry, [0, .3, 0, 0, 0, 0, .5, .8, 1.1]); D.pose(P.boite, C('#4a3b2a'), ry, [.27, .16, 0, 0, 0, .1, .06, .5, .62]); D.pose(P.boite, C('#6d6c66'), ry, [0, .95, 0, 0, 0, 0, .08, .5, .5]); },
    abri(D, cle, x, z, ry) { const P = prims(); D.objet(cle, x, z, 0, 1.05); D.pose(P.boite, C('#c9bca0'), ry, [0, .28, 0, 0, 0, 0, 1.5, .72, .86]); D.pose(P.toit, C('#8c7a5c'), ry, [0, .62, 0, 0, 0, 0, 1.7, .46, 1.12]); D.pose(P.boite, C('#3d3226'), ry, [.2, .24, .435, 0, 0, 0, .6, .46, .02]); },
    // cabane d'alpage : soubassement de pierre qui descend dans la pente, murs de bois, toit de bardeaux, cheminée
    cabane(D, x, z, ry) {
      const P = prims(); D.objet('cabane', x, z, 0, 1.2); D.pose(P.boite, PIERRE, ry, [0, -.12, 0, 0, 0, 0, 1.36, .95, 1.06]); D.pose(P.boite, C('#8a6440'), ry, [0, .62, 0, 0, 0, 0, 1.26, .56, .98]);
      D.pose(P.toit, C('#77695a'), ry, [0, .86, 0, 0, 0, 0, 1.66, .56, 1.46]); D.pose(P.boite, PIERRE, ry, [-.36, 1.34, -.18, 0, 0, 0, .18, .42, .18]);
      D.pose(P.boite, C('#3d2f22'), ry, [.22, .58, .5, 0, 0, 0, .28, .46, .02]); D.pose(P.boite, C('#e8d39a'), ry, [-.28, .66, .5, 0, 0, 0, .24, .2, .02]); [-1, 1].forEach(s => D.pose(P.boite, C('#5f7d86'), ry, [-.28 + s * .19, .66, .505, 0, 0, 0, .1, .24, .02]));
    },
    abreuvoir(D, x, z, ry) { const P = prims(); D.objet('abreuvoir', x, z, 0, .7); D.pose(P.boite, BOIS2, ry, [0, .08, 0, 0, 0, 0, 1.1, .5, .36]); D.eau = 1; D.pose(P.boite, EAUN, ry, [0, .325, 0, 0, 0, 0, 1, .02, .26]); D.eau = 0; },
    chien(D, cle, x, z, ry, clair) { // couché ou debout, tourné vers l'extérieur
      const P = prims(), c = clair ? C('#efe6d2') : C('#4a3d33'), v = clair ? C('#cdbd9c') : C('#d9c9a8'); D.objet(cle, x, z, .3, .35);
      D.pose(P.cyl5, c, ry, [0, .3, 0, 0, 0, PI / 2, .115, .5, .1]); D.pose(P.boite, c, ry, [.3, .44, 0, 0, 0, .1, .19, .16, .15]); D.pose(P.boite, v, ry, [.43, .41, 0, 0, 0, 0, .12, .085, .09]); D.pose(P.pieu, c, ry, [-.33, .38, 0, 0, 0, .9, .03, .3, .03]);
      [-1, 1].forEach(s => { D.pose(P.boite, v, ry, [.27, .53, s * .06, 0, 0, 0, .03, .07, .04]); [.19, -.19].forEach(a => D.pose(P.pieu, c, ry, [a, .07, s * .065, 0, 0, 0, .034, .38, .034])); });
    },
    plant(D, cle, x, z, h, o) { const P = prims(); D.objet(cle, x, z, o); D.pose(P.cone, C('#2f6b3f'), x * 5, [0, h * .42, 0, 0, 0, 0, h * .3, h * .7, h * .3]); D.pose(P.cone, C('#3f8450'), z * 5, [0, h * .75, 0, 0, 0, 0, h * .2, h * .52, h * .2]); },
    fascine(D, cle, x, z, ry, L) { const P = prims(); D.objet(cle, x, z, .3, L * .3); [[0, .1, 0], [0, .1, .16], [0, .23, .08]].forEach((q, i) => D.pose(P.cyl5, i % 2 ? BOIS2 : BOIS, ry, [q[0], q[1], q[2], 0, 0, PI / 2, .085, L, .085])); for (let i = 0; i < 4; i++) D.pose(P.pieu, CLAIR, ry, [(i / 3 - .5) * L * .86, .12, .24, 0, 0, 0, .035, .42, .035]); }
  };

  // =====================================================================
  //  UN MONDE
  // =====================================================================
  function eaux(r, o) {
    const g = r.geo, ile = g.ile, E = g.ech, HM = g.hm || 1, W = g.W, DP = g.DP; let Q = o.qualite;
    const sol = (x, z) => r.terrain.hauteur(x, z);
    // ----- repères de chaque milieu : centre, axe des rangs (D) et travers (N) -----
    const ctr = b => ile ? g.CENTERS[b] : b === 'montagne' ? [g.MT.x, g.MT.z] : [0, 0], lit = a => Math.round(a / PI * 255) / 255 * PI;
    const AN = { tourbiere: lit(.32), marais: lit(Math.atan2(.9, -.43)), montagne: 0 }, A0 = Math.atan2(.78, .5); // A0 : versant tourné vers la vue d'accueil
    const REP = {}; MIL.forEach(b => { const a = AN[b], c = ctr(b); REP[b] = { x: c[0], z: c[1], dx: Math.cos(a), dz: Math.sin(a), nx: -Math.sin(a), nz: Math.cos(a) }; });
    const U_ = (b, x, z) => (x - REP[b].x) * REP[b].nx + (z - REP[b].z) * REP[b].nz, V_ = (b, x, z) => (x - REP[b].x) * REP[b].dx + (z - REP[b].z) * REP[b].dz;
    const XZ = (b, u, v) => { const q = REP[b]; return [q.x + q.nx * u + q.dx * v, q.z + q.nz * u + q.dz * v]; };
    const angM = (x, z) => { const a = Math.atan2(z - g.MT.z, x - g.MT.x) - A0; return Math.atan2(Math.sin(a), Math.cos(a)); };
    const pente = (x, z) => { const e = .3; return Math.hypot(g.height(x + e, z) - g.height(x - e, z), g.height(x, z + e) - g.height(x, z - e)) / (2 * e); };
    // ----- carte grossière : milieu de chaque maille utile et distance à son bord -----
    const PAS = .15 * (ile ? E / 1.4 : 1), nx = Math.ceil(2 * W / PAS) + 1, nz = Math.ceil(2 * DP / PAS) + 1, id = new Uint8Array(nx * nz), di = new Float32Array(nx * nz), TOT = [0, 0, 0], ISM = [[], [], []];
    const HMAX = ile ? 5 : 3.6, PMAX = 2.6; // l'alpage monte jusqu'aux premiers éboulis, sur les pentes où une bête tient
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -W + i * PAS, z = -DP + j * PAS, k = i * nz + j; if (g.sdBox(x, z) > -.5) continue;
      const m = MIL.indexOf(g.biomeAt(x, z)); if (m < 0) continue; if (m === 1 && g.rive(x, z) > 9.6) continue; TOT[m]++; if (g.dPath(x, z) < .7) continue;
      if (m === 1 && (g.height(x, z) < -.36 || g.dChenal(x, z) < .8 || g.dStream(x, z) < 1.3)) continue;
      if (m === 2 && (g.height(x, z) / HM > HMAX || pente(x, z) > PMAX)) continue;
      id[k] = m + 1; di[k] = 9; ISM[m].push(k);
    }
    for (let s = 0; s < 2; s++) for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const i = s ? nx - 1 - a : a, j = s ? nz - 1 - b : b, k = i * nz + j, q = s ? 1 : -1; if (!id[k]) continue;
      const v = (i1, j1, d) => { const i2 = i + i1, j2 = j + j1; if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) { di[k] = Math.min(di[k], d); return; } const k2 = i2 * nz + j2; di[k] = Math.min(di[k], (id[k2] === id[k] ? di[k2] : 0) + d); };
      v(q, 0, PAS); v(0, q, PAS); v(q, q, PAS * 1.414); v(q, -q, PAS * 1.414);
    }
    { // distance signée lissée : le bord des parcelles suit une courbe, pas des marches d'escalier
      let A = new Float32Array(nx * nz), B = new Float32Array(nx * nz); for (let k = 0; k < A.length; k++) A[k] = id[k] ? di[k] : -PAS;
      for (let p = 0; p < 3; p++) { for (let i = 1; i < nx - 1; i++) for (let j = 1; j < nz - 1; j++) { const k = i * nz + j; if (id[k] || id[k - 1] || id[k + 1] || id[k - nz] || id[k + nz]) B[k] = (A[k] * 2 + A[k - 1] + A[k + 1] + A[k - nz] + A[k + nz]) / 6; else B[k] = -PAS; } const t = A; A = B; B = t; }
      for (let k = 0; k < A.length; k++) if (id[k]) di[k] = A[k];
    }
    const bord = (m, x, z) => { const fx = clamp((x + W) / PAS, 0, nx - 1.001), fz = clamp((z + DP) / PAS, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = i * nz + j, l = q => id[q] === m + 1 ? di[q] : -PAS * .5; return lerp(lerp(l(k), l(k + nz), a), lerp(l(k + 1), l(k + nz + 1), a), b); };
    const MX = k => -W + Math.floor(k / nz) * PAS, MZ = k => -DP + (k % nz) * PAS;
    // éloignement du cœur travaillé : l'emprise y lit son étendue
    const cle = (b, x, z) => { if (b === 'tourbiere') { const u = Math.abs(U_(b, x, z)), v = Math.abs(V_(b, x, z)); return Math.pow(u * u * u + v * v * v, 1 / 3); } if (b === 'marais') return Math.abs(V_(b, x, z)); return Math.abs(angM(x, z)); };

    // ----- textures -----
    const tw = Q === 0 ? 320 : 512, th = Math.round(tw * DP / W), data = new Uint8Array(tw * th * 16), tex = new T.DataTexture(data, tw, th * 4, T.RGBAFormat), N1 = tw * th * 4, TX = 2 * W / tw, TEX = {};
    tex.minFilter = tex.magFilter = T.LinearFilter;
    const texels = b => { // pixels du milieu : leur masque et leur direction de rangs sont posés une fois
      if (TEX[b]) return TEX[b]; const m = MIL.indexOf(b), L = [], a = Math.round(AN[b] / PI * 255);
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const x = -W + (i + .5) * TX, z = -DP + (j + .5) * TX, p = Math.min(nx - 1, Math.round((x + W) / PAS)) * nz + Math.min(nz - 1, Math.round((z + DP) / PAS)); if (id[p] !== m + 1) continue; const k = j * tw + i; L.push(k); data[N1 * 3 + k * 4 + m] = 255; data[N1 * 2 + k * 4 + 3] = a; }
      return (TEX[b] = Int32Array.from(L));
    };

    const P = {}, objets = new T.Group(); r.grp.add(objets);
    let ver = 1, sale = {}; const F3 = ['x', 'y', 'z'], salir = b => { ver++; sale[b] = true; };
    function lire(b, e) {
      if (!e) return null; const m = String(e.methode || '').split('-'), n01 = v => { v = +v; return v > 0 ? Math.min(1, v) : 0; }, am = (Array.isArray(e.amenagements) ? e.amenagements : []).filter(a => AMEN[b].indexOf(a) >= 0), em = n01(e.emprise), ok = m[0] === b && METHODES.indexOf(m[1]) >= 0 && em > .01;
      if (!ok && !am.length) return null;
      return { b, ile, m: ok ? m[1] : '', e: ok ? Math.min(1, em / PLEIN) : 1, s: ((Math.floor(+e.saison) || 0) % 4 + 4) % 4, bet: n01(e.betail), bou: am.indexOf('fosses') >= 0, rec: am.indexOf('recul') >= 0, parc: am.indexOf('chiens') >= 0, reb: am.indexOf('reboisement') >= 0 };
    }
    const TRI = {};
    function etendre(S) { // étendue travaillée, puis place des grands objets : la plus plate du milieu
      const b = S.b, m = MIL.indexOf(b); let v = TRI[b]; if (!v) v = TRI[b] = ISM[m].map(k => cle(b, MX(k), MZ(k))).sort((p, q) => p - q);
      S.seuil = (v[Math.max(0, Math.min(v.length - 1, Math.round(TOT[m] * PLEIN * S.e)))] || 0) + .01;
      let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9, a0 = 1e9, a1 = -1e9; const dans = [];
      for (const k of ISM[m]) { const x = MX(k), z = MZ(k); if (di[k] < .3 || cle(b, x, z) > S.seuil) continue; dans.push(k); const u = U_(b, x, z), w = V_(b, x, z), a = angM(x, z); u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      Object.assign(S, { u0, u1: Math.max(u0 + 1, u1), w0, w1: Math.max(w0 + 1, w1), a0, a1: Math.max(a0 + .1, a1), dans }); S.nb = Math.max(2, Math.round((S.w1 - S.w0) / 4.2));
      if (b === 'montagne') { // cabane et parc de nuit : replats du versant, à distance l'un de l'autre
        const place = (loin, d, marge) => { let q = null, n = 1e9; for (const k of dans) { const x = MX(k), z = MZ(k); if (di[k] < marge || (S.reb && angM(x, z) > .25 && angM(x, z) < 1.5) || (loin && Math.hypot(x - loin[0], z - loin[1]) < d)) continue; const s = pente(x, z) + Math.abs(angM(x, z)) * .22 + (di[k] < marge + .3 ? .1 : 0); if (s < n) { n = s; q = [x, z]; } } return q; };
        S.cab = S.m === 'trad' || S.m === 'agro' ? place(null, 0, ile ? .75 : 2.2) : null; S.pen = S.parc ? place(S.cab, S.cab ? 2.9 : 0, ile ? .8 : 2) : null;
      } else if (b === 'marais') { S.r0 = 99; for (const k of dans) S.r0 = Math.min(S.r0, g.rive(MX(k), MZ(k))); let q = null, n = 1e9; for (const k of dans) { const x = MX(k), z = MZ(k); if (di[k] < .9) continue; const s = Math.abs(g.rive(x, z) - S.r0 - .6) + Math.abs(V_(b, x, z)) * .06; if (s < n) { n = s; q = [x, z]; } } S.ref = S.m === 'trad' ? q : null; }
    }
    const Z = { c: 0, m: 0 };
    function point(S, x, z) { // culture et marge (positive dedans) en un point
      Z.c = 0; Z.m = -1; if (!S) return Z; const b = S.b, m = MIL.indexOf(b), d = bord(m, x, z); Z.m = Math.min(d - (b === 'montagne' ? .05 : .15), (S.seuil - cle(b, x, z)) * (b === 'montagne' ? 4 : 1)); if (Z.m < -.5) return Z;
      if (!S.m && b === 'tourbiere') { const l = (S.u1 - S.u0) / 4, q = (U_(b, x, z) - S.u0) / l, i = Math.round(q); if (i > 0 && i < 4 && Math.abs(q - i) * l < .2) Z.c = RG.fosse; return Z; } // anciens fossés seuls
      if (b === 'tourbiere') Z.c = cultureTourbiere(S, clamp((U_(b, x, z) - S.u0) / (S.u1 - S.u0), 0, .9999));
      else if (b === 'marais') Z.c = cultureMarais(S, g.rive(x, z), clamp((V_(b, x, z) - S.w0) / (S.w1 - S.w0), 0, .9999), x, z);
      else Z.c = cultureMontagne(S, clamp((angM(x, z) - S.a0) / (S.a1 - S.a0), 0, .9999), g.height(x, z) / HM, x, z);
      return Z;
    }
    function ordre(S, x, z) { // moment (0 à 1) où le front passe
      const b = S.b; if (S.J) for (const p of S.J) { const u = U_(b, x, z); if (Math.abs(u - p.u) <= p.l) return clamp(lerp(p.t0, p.t1, clamp((V_(b, x, z) - p.a) / (p.b - p.a), 0, 1)), 0, 1); }
      if (b === 'tourbiere') return clamp((V_(b, x, z) - S.w0) / (S.w1 - S.w0) * .85 + .05, 0, 1);
      if (b === 'marais') return S.fer ? clamp(.6 + Math.abs(V_(b, x, z) - S.fer) / (S.w1 - S.w0) * .4, 0, 1) : clamp(Math.abs(V_(b, x, z)) / S.seuil * .9, 0, 1);
      return clamp(Math.abs(angM(x, z)) / S.seuil * .9, 0, 1);
    }
    function peindre(b, S, couche) {
      const L = texels(b), oC = N1 * couche, oX = N1 * 2; let n = 0;
      for (let q = 0; q < L.length; q++) {
        const p = L[q], k = p * 4, x = -W + (p % tw + .5) * TX, z = -DP + (Math.floor(p / tw) + .5) * TX, e = point(S, x, z), c = LC[e.c], a = c ? clamp(e.m / TX * .6 + .5, 0, 1) : 0;
        data[oC + k + 3] = a * 255; data[oX + k + 1 + couche] = c ? c.sil * 255 : 0; if (c) { for (let h = 0; h < 3; h++) data[oC + k + h] = Math.sqrt(Math.min(1, c.sol[h])) * 255; if (a > .5) n++; }
        if (couche) data[oX + k] = (S ? ordre(S, x, z) : .5) * 255;
      }
      if (couche) P[b].part = n * TX * TX / (TOT[MIL.indexOf(b)] * PAS * PAS || 1); tex.needsUpdate = true;
    }
    function decaler(b) { const L = texels(b); for (let q = 0; q < L.length; q++) { const k = L[q] * 4; for (let h = 0; h < 4; h++) data[k + h] = data[N1 + k + h]; data[N1 * 2 + k + 1] = data[N1 * 2 + k + 2]; } }

    // ----- objets d'un état -----
    // point du marais à l'avancée r, à la place t le long du rivage
    const surRive = (t, r0) => { let a = -40, b = 40; const q = XZ('marais', 0, t), f = s => g.rive(q[0] - .9 * s, q[1] - .43 * s); for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m) < r0) a = m; else b = m; } return [q[0] - .9 * a, q[1] - .43 * a]; };
    const ligneRive = (S, r0, pas) => { const L = [], n = Math.max(3, Math.round((S.w1 - S.w0) / pas)); for (let i = 0; i <= n; i++) { const t = lerp(S.w0, S.w1, i / n), p = surRive(t, r0); p.push(t); L.push(g.sdBox(p[0], p[1]) < -.4 && g.dPath(p[0], p[1]) > .5 && g.biomeAt(p[0], p[1]) === 'marais' && g.dStream(p[0], p[1]) > 1.2 ? p : null); } return L; };
    const morceaux = L => { const R = []; let q = null; for (const p of L) { if (!p) { q = null; continue; } if (!q) R.push(q = []); q.push(p); } return R.filter(q => q.length > 1); };
    function semer(S, D) {
      const b = S.b, F = FORMES, rn = RNG(1907 + MIL.indexOf(b) * 31 + (ile ? 0 : 5)), peu = Q === 0, ordo = (x, z) => ordre(S, x, z), l = S.u1 - S.u0;
      const epars = (n, noms, ecart, f) => { const L = []; for (let t = 0; t < n * 50 && L.length < n; t++) { const k = S.dans[Math.floor(rn() * S.dans.length)], x = MX(k) + (rn() - .5) * PAS, z = MZ(k) + (rn() - .5) * PAS; if (point(S, x, z).m < .3 || noms.indexOf(NOMS[Z.c]) < 0 || L.some(q => Math.hypot(q[0] - x, q[1] - z) < ecart)) continue; L.push([x, z]); f(x, z, L.length - 1); } };
      if (b === 'tourbiere') {
        // bande de points le long des rangs, à la place u
        const long = (u, noms, pas) => { const L = [], n = Math.ceil((S.w1 - S.w0) / (pas || .7)); for (let i = 0; i <= n; i++) { const p = XZ(b, u, lerp(S.w0 - .3, S.w1 + .3, i / n)); L.push(point(S, p[0], p[1]).m > .08 && noms.indexOf(NOMS[Z.c]) >= 0 ? p : null); } return morceaux(L); }, pas = peu ? 1.4 : .7, o1 = (k, p) => ordo(p[0], p[1]);
        if (S.m === 'trad') {
          for (let i = 0; i < 4; i++) { const w = l / 4 * .3; long(S.u0 + l * (i + .25) / 4, ['taille'], pas).forEach((L, j) => {
            F.eau(D, 'fe' + i + j, L.slice(S.s === 3 ? 0 : Math.floor(L.length * .45)), w * .36, EAUT, o1); // la tranchée se remplit derrière l'extraction, et tout entière en hiver
            D.bande('ft' + i + j, L.map(p => { const q = XZ(b, U_(b, p[0], p[1]) - w * .5, V_(b, p[0], p[1])); return q; }), [[-.1, -.03], [-.06, .1, 1], [-.02, .1, 1], [.02, .22, 1], [.2, .02]], (a, c) => c === 3 ? HERBE3 : c === 1 ? T2 : T1, o1); // front de taille
          }); }
          const n = [4, 13, 18, 0][S.s]; epars(Math.round((peu ? n * .5 : n) * (.3 + .7 * S.e)), ['sechoir'], .8, (x, z, i) => F.briques(D, 'br' + i, x, z, ordo(x, z), rn() * .3 + .3, S.s === 2 ? 4 : S.s === 1 ? 2 + i % 2 : 2));
          if (S.s < 3) epars(1, ['taille'], 1, (x, z) => F.beche(D, 'be', x, z, .6));
        } else if (S.m === 'int') {
          for (let i = 1; i < 4; i++) long(S.u0 + l * i / 4, ['fosse'], pas).forEach((L, j) => {
            F.eau(D, 'dr' + i + j, L, .1, C('#1c2226'), o1); if (peu) return; D.ombre = false; [-1, 1].forEach(s => D.bande('dt' + i + j + s, L.map(p => XZ(b, U_(b, p[0], p[1]) + s * .3, V_(b, p[0], p[1]))), [[-.13, 0], [0, .13, 1], [.13, 0]], (a, c) => c ? T2 : T1, o1)); D.ombre = true;
          });
        } else if (!S.m) for (let i = 1; i < 4; i++) long(S.u0 + l * i / 4, ['fosse'], pas).forEach((L, j) => F.eau(D, 'dr' + i + j, L, .17, null, o1));
        else {
          for (let i = 0; i < 5; i++) long(S.u0 + l * (i + .93) / 6, ['fosse'], pas).forEach((L, j) => { F.eau(D, 'ca' + i + j, L, l / 6 * .1 + .05, C('#1f3036'), o1); if (i % 2 === 0 && L.length > 3) { const p = L[Math.floor(L.length * .3)]; F.vannette(D, 'va' + i + j, p[0], p[1], -AN.tourbiere + PI / 2, l / 6 * .1 + .1); } });
          if (S.s >= 1) epars(peu ? 10 : 34, ['massV', 'massO'], .22, (x, z, i) => F.quenouille(D, 'q' + i, x, z, .72 + rn() * .2));
          if (S.s >= 2) epars(1, ['sphV'], 1, (x, z) => F.tas(D, 'tm', x, z, .6, .55, .5)); if (S.s === 3) epars(peu ? 5 : 9, ['roseauC'], .7, (x, z, i) => F.botte(D, 'bo' + i, x, z, ordo(x, z), -AN.tourbiere + PI / 2 + (rn() - .5) * .3));
        }
        if (S.bou && S.m !== 'agro') { // barrages de planches en travers des fossés ou des tranchées, l'eau monte derrière
          const T0 = S.m === 'trad'; for (let i = T0 ? 0 : 1; i < 4; i++) long(S.u0 + l * (i + (T0 ? .25 : 0)) / 4, [T0 ? 'taille' : 'fosse'], pas).forEach((L, j) => { if (L.length < 4) return; if (S.m) F.eau(D, 'ha' + i + j, L.slice(0, Math.ceil(L.length * .75)), T0 ? l / 4 * .14 : .17, C('#2a4048'), o1, .02); [.25, .5, .75].forEach((k, q) => { const p = L[Math.floor((L.length - 1) * k)]; F.vannette(D, 'bb' + i + j + q, p[0], p[1], -AN.tourbiere + PI / 2, T0 ? l / 4 * .15 : .24, 1); }); });
        }
      } else if (b === 'marais') {
        const EAU = G.EAU, bas = (x, z) => Math.max(sol(x, z), EAU - .02), pas = peu ? 1.5 : .85;
        if (S.m === 'int') {
          const o1 = (k, p) => S.fer ? clamp(.55 - Math.abs(p[2] - S.fer) / (S.w1 - S.w0) * .6, .02, .55) : Math.abs(p[2]) / S.seuil * .5;
          const RD = S.rec ? R_RECUL : R_DIGUE, L = ligneRive(S, RD, pas); morceaux(L).forEach((q, i) => F.digue(D, 'di' + i, q, .5, .78, o1, bas)); let n = 0, av = false;
          for (const p of L) { const c = p && g.dChenal(p[0], p[1]) < .5; if (c && !av && n < 3) { const q = surRive(p[2], RD + .25 / E); F.clapet(D, 'cl' + n++, q[0], q[1], -Math.atan2(-.43, -.9), EAU - .1); } av = c; }
          for (let i = 1; i < S.nb; i++) { const q = []; for (let k = 0; k <= 12; k++) { const p = surRive(lerp(S.w0, S.w1, i / S.nb), lerp(S.r0 + .05, (S.rec ? R_RECUL : R_DIGUE) - .4, k / 12)); q.push(point(S, p[0], p[1]).m > .05 && NOMS[Z.c] === 'fosse' ? p : null); } morceaux(q).forEach((L2, j) => F.eau(D, 'fo' + i + j, L2, .13, C('#33474a'), (k, p) => ordo(p[0], p[1]))); }
        } else if (S.m === 'agro') for (let i = 1; i < 4; i++) { // filets mobiles entre les secteurs
          const t = lerp(S.w0, S.w1, i / 4), q = [], n = peu ? 6 : 10; for (let j = 0; j <= n; j++) { const p = surRive(t, lerp(S.r0 + .1, S.rec ? R_RECUL - .4 : 9.3, j / n)); q.push(point(S, p[0], p[1]).m > .03 ? p : null); } F.cloture(D, 'fi' + i, q, .55, CLAIR, [.95, .5], .035, C('#efe6d2'));
        }
        else if (S.m === 'trad') {
          if (S.ref) F.abri(D, 'abri', S.ref[0], S.ref[1], -Math.atan2(.9, -.43));
          F.cloture(D, 'cl', ligneRive(S, S.r0 + .22, peu ? 2 : 1.35).map(p => p && point(S, p[0], p[1]).m > -.2 ? p : null), .62, BOIS, [.86, .46], .05);
        }
        if (S.rec) { // la digue neuve plus haut dans les terres ; de l'ancienne, il reste des tronçons bas, ouverts à la marée
          const o1 = (k, p) => Math.abs(p[2]) / S.seuil * .8; if (S.m !== 'int') morceaux(ligneRive(S, R_RECUL, pas)).forEach((q, i) => F.digue(D, 'di' + i, q, .5, .78, o1, bas));
          morceaux(ligneRive(S, R_DIGUE, pas * .8).map(p => p && g.dChenal(p[0], p[1]) > 1.1 && Math.sin(p[2] * 4 / E / 1.4) < .75 ? p : null)).forEach((q, i) => F.digue(D, 'da' + i, q, .26, .6, o1, bas));
        }
      } else {
        const N = C('#e9dfc4'), cont = (x, z) => { const e = .3; return Math.atan2(g.height(x, z + e) - g.height(x, z - e), g.height(x + e, z) - g.height(x - e, z)); }; // direction de la montée
        if (S.cab) F.cabane(D, S.cab[0], S.cab[1], -cont(S.cab[0], S.cab[1]) - PI / 2);
        if (S.pen && S.s < 3) { // filets montés tant que l'alpage est ouvert
          const q = [], n = peu ? 9 : 14, R0 = 1.15; for (let i = 0; i <= n; i++) { const a = i / n * (TAU - .5) + A0 + .25; q.push([S.pen[0] + Math.cos(a) * R0, S.pen[1] + Math.sin(a) * R0]); } F.cloture(D, 'fp', q, .6, C('#d98a2b'), [.94, .5, .1], .032, N);
          if (S.s === 1) [[A0 + .1, 1.75, true], [A0 + 2.4, 1.7, true]].forEach((d, i) => { const x = S.pen[0] + Math.cos(d[0]) * d[1], z = S.pen[1] + Math.sin(d[0]) * d[1]; if (bord(2, x, z) > .1) F.chien(D, 'ch' + i, x, z, -cont(x, z) + PI / 2, d[2]); });
        }
        if (S.m === 'trad' && S.cab && S.s === 1) [[-1.5, .9], [1.6, .8]].forEach((d, i) => { const c = cont(S.cab[0], S.cab[1]), x = S.cab[0] - Math.cos(c) * d[1] - Math.sin(c) * d[0], z = S.cab[1] - Math.sin(c) * d[1] + Math.cos(c) * d[0]; if (bord(2, x, z) > .1) F.chien(D, 'cc' + i, x, z, -c + PI / 2 + i, false); }); // chiens de conduite
        if (S.m === 'agro' && S.s < 3) {
          for (let i = 1; i < 4; i++) { const a = lerp(S.a0, S.a1, i / 4) + A0, q = [], n = peu ? 6 : 12, R1 = ile ? 5 * E : 8.6; for (let j = 0; j <= n; j++) { const d = lerp(R1 * .42, R1, j / n), x = g.MT.x + Math.cos(a) * d, z = g.MT.z + Math.sin(a) * d; q.push(point(S, x, z).m > .02 ? [x, z] : null); } F.cloture(D, 'qu' + i, q, .58, CLAIR, [.95, .55], .036, N); }
          if (S.cab) { let q = null, n = 1e9; for (const k of S.dans) { const x = MX(k), z = MZ(k), d = Math.hypot(x - S.cab[0], z - S.cab[1]); if (di[k] < .5 || d < 1.7 || d > 3.6) continue; const s = pente(x, z) + d * .05; if (s < n) { n = s; q = [x, z]; } } if (q) F.abreuvoir(D, q[0], q[1], -cont(q[0], q[1]) + PI / 2); }
        }
        if (S.reb) { // jeunes conifères en lignes sur la courbe de niveau, petits barrages de rondins en travers de la pente
          const G0 = S.dans.filter(k => angM(MX(k), MZ(k)) > .56 && angM(MX(k), MZ(k)) < 1.24 && di[k] > .3), L = [], n = peu ? 12 : 28; for (let t = 0; t < 900 && L.length < n && G0.length; t++) { const k = G0[Math.floor(rn() * G0.length)], x = MX(k), z = MZ(k), h = g.height(x, z) / HM / .42; if (Math.abs(h - Math.round(h)) > .22 || L.some(q => Math.hypot(q[0] - x, q[1] - z) < .62)) continue; L.push([x, z]); F.plant(D, 'pl' + L.length, x, z, .75 + rn() * .5, ordo(x, z)); }
          let m = 0; for (let t = 0; t < 200 && m < 3 && G0.length; t++) { const k = G0[Math.floor(rn() * G0.length)], x = MX(k), z = MZ(k); if (di[k] < .6 || L.some(q => Math.hypot(q[0] - x, q[1] - z) < .5 + (q[2] || 0))) continue; L.push([x, z, 1]); F.fascine(D, 'fa' + m++, x, z, -cont(x, z) + PI / 2, 1.05); }
        }
      }
    }
    // ----- un seul maillage pour les trois milieux, un second, bref, pour ce qui s'en va -----
    const LOT = {}; // entree : { mat, mesh, ombre }
    function assembler(quoi, parts) {
      const a = LOT[quoi]; if (a && a.me) { objets.remove(a.me); a.me.geometry.dispose(); if (a.om) { objets.remove(a.om); a.om.geometry.dispose(); } a.me = a.om = null; }
      let n = 0; for (const p of parts) n += p.D.l.n; if (!n) return; const q = a || (LOT[quoi] = { mt: materiauObjets(quoi === 'la' ? 1 : -1), me: null, om: null }), po = [], no = [], co = [], B = [], X = [], I = [], O = [];
      for (const { D, f } of parts) { // f : ne garder que certains objets
        const l = D.l, d = po.length / 3, ajoute = (T1, T0) => { for (let i = 0; i < T1.length; i++) T0.push(T1[i]); }; ajoute(l.P, po); ajoute(l.N, no); ajoute(l.C, co); ajoute(D.B, B); ajoute(D.X, X);
        const ok = i => !f || f(D.cle[l.I[i]]); for (let i = 0; i < l.I.length; i += 3) if (ok(i)) I.push(l.I[i] + d, l.I[i + 1] + d, l.I[i + 2] + d);
        if (Q > 0 && !f) for (let k = 0; k < D.O.length; k += 2) for (let i = D.O[k]; i < D.O[k + 1]; i++) O.push(l.I[i] + d);
      }
      if (!I.length) return; const gm = new T.BufferGeometry(), at = (nom, t, s) => gm.setAttribute(nom, new T.Float32BufferAttribute(t, s)); at('position', po, 3); at('normal', no, 3); at('color', co, 3); at('aBase', B, 4); at('aX', X, 2); gm.setIndex(I); gm.computeBoundingSphere();
      q.me = new T.Mesh(gm, q.mt.m); q.me.receiveShadow = true; objets.add(q.me);
      if (O.length) { const go = new T.BufferGeometry(); for (const k of ['position', 'aBase', 'aX']) go.setAttribute(k, gm.attributes[k]); go.setIndex(O); go.boundingSphere = gm.boundingSphere; const m = q.om = new T.Mesh(go, q.mt.m); m.customDepthMaterial = q.mt.o; m.layers.set(2); m.castShadow = true; objets.add(m); }
    }
    const remonter = () => { const L = [], V = []; for (const b in P) { const p = P[b]; if (p.D) L.push({ D: p.D }); if (p.part0) V.push(p.part0); } assembler('la', L); assembler('va', V); };

    // ----- état demandé. La montagne naît pendant la partie : rien ne s'y montre avant la fin du récit -----
    const nee = () => !ile || (r.terrain.mtK >= 1 && !r.grp.children.some(c => c.name === 'effets:orogenese')), ouvert = b => (!r.bvis[b] || r.bvis[b].v >= 1) && (b !== 'montagne' || nee());
    const nappe = (S, net) => { if (!r.eau.tourbe) return; r.eau.peatT = !S || !S.m || S.bou ? 1 : S.m === 'int' ? 0 : S.m === 'trad' ? .5 : 1; if (net) r.eau.peatK = r.eau.peatT; }; // le drainage abaisse l'eau de la tourbière ; des fossés bouchés la font remonter
    function definir(b, e, net) {
      if (!ile && b !== r.mode) return; if (!e && !P[b]) return;
      const S = lire(b, e), p = P[b] || (P[b] = { S: null, S0: null, f: 1, veut: null, D: null, part0: null, ouv: false, part: 0, nb: 0, geste: null }), c = JSON.stringify(S);
      if (c === p.cle0) return; p.cle0 = c; p.veut = S; net = net || G.RM; if (!ouvert(b)) { if (p.S) appliquer(b, null, true); return; } appliquer(b, S && Object.assign({}, S), net);
    }
    function appliquer(b, S, net) {
      const p = P[b]; if (p.geste) finGeste(b); if (S) etendre(S); p.S0 = p.S; p.S = S; p.ouv = true; decaler(b); peindre(b, S, 1);
      const D0 = p.D, D = S ? new Decor(sol, MIL.indexOf(b), D0 && D0.cles) : null; if (D) semer(S, D); p.D = D; p.part0 = !net && D0 ? { D: D0, f: k => !D || !D.cles[k] } : null; if (p.part0) for (let i = 3; i < D0.B.length; i += 4) D0.B[i] = Math.max(0, D0.B[i]);
      p.f = net ? 1 : 0; p.vit = 1 / 1.5; if (b === 'tourbiere') nappe(S, net); if (net) p.S0 = S; remonter(); salir(b); troupeau(b, net);
    }
    function finFront(b) { const p = P[b]; p.f = 1; p.S0 = p.S; if (p.part0) { p.part0 = null; remonter(); } }

    // ----- lecture par l'herbe de fond et par les plantes du joueur -----
    const LU = { k: 1, ky: 1, r: 0, g: 0, b: 0, x: 0, z: 0 };
    function herbe(b, H) {
      const p = P[b]; if (!p || (!p.S && !p.S0) || !p.ouv) return null; let q = H.agr; const R = REP[b];
      if (!q) { q = H.agr = { v: 0, a: new Uint8Array(H.n), b: new Uint8Array(H.n), o: new Float32Array(H.n), e: new Float32Array(H.n), hy: new Float32Array(H.n), hl: new Float32Array(H.n) }; const nxA = -Math.sin(AN[b]), nzA = Math.cos(AN[b]); for (let i = 0; i < H.n; i++) { const m = H.M0, k = i * 16; q.hl[i] = Math.hypot(m[k], m[k + 1], m[k + 2]); q.hy[i] = Math.hypot(m[k + 4], m[k + 5], m[k + 6]); const w = (m[k + 12] * nxA + m[k + 14] * nzA) / RANG - .25; q.e[i] = (Math.round(w) - w) * RANG; } }
      if (q.v !== ver) { q.v = ver; for (let i = 0; i < H.n; i++) { const x = H.M0[i * 16 + 12], z = H.M0[i * 16 + 14]; q.a[i] = point(p.S0, x, z).m > 0 ? Z.c : 0; q.b[i] = point(p.S, x, z).m > 0 ? Z.c : 0; q.o[i] = q.a[i] || q.b[i] ? ordre(p.S || p.S0, x, z) : 0; } }
      q.nx = R.nx; q.nz = R.nz; return q;
    }
    function touffe(b, q, i, col) {
      const ia = q.a[i], ib = q.b[i]; if (!ia && !ib) return false; const p = P[b], f = p.f >= 1 ? 1 : front(p.f, q.o[i]), j3 = i * 3; let kl = 0, kh = 0, cr = 0, cg = 0, cb = 0, ra = 0;
      const h1 = (i * .754877) % 1, h2 = (i * .569840) % 1, lum = .86 + h2 * .28;
      for (let n = 0; n < 2; n++) {
        const w = n ? f : 1 - f; if (w <= 0) continue; const c = LC[n ? ib : ia]; if (!c) { kl += w; kh += w; cr += col[j3] * w; cg += col[j3 + 1] * w; cb += col[j3 + 2] * w; continue; }
        const g1 = h1 < c.d ? 1 : 0, fl = c.fl && h2 < c.pf ? c.flc || (c.flc = c.fl.map(C)) : null, t = fl ? fl[i % fl.length] : c.herbe, lu = fl ? 1.15 : lum;
        kl += w * g1 * (ile || c.l < 1.4 ? c.l : 1.2) * (.88 + h1 * .24) / q.hl[i]; kh += w * g1 * c.h * (.86 + h2 * .28) * (fl ? 1.12 : 1) / q.hy[i]; ra += w * c.rang; cr += t[0] * lu * w; cg += t[1] * lu * w; cb += t[2] * lu * w;
      }
      LU.k = kl; LU.ky = kh; LU.r = cr; LU.g = cg; LU.b = cb; LU.x = q.nx * q.e[i] * ra; LU.z = q.nz * q.e[i] * ra; return true;
    }
    const PL = { k: 1, r: 1, g: 1, b: 1, sol: true };
    function pied(b, it, lig) {
      const p = P[b]; if (!p || !p.ouv || (!p.S && !p.S0)) return false;
      if (it.agv !== ver) { it.agv = ver; it.aga = point(p.S0, it.x, it.z).m > -.12 ? Z.c : 0; it.agb = point(p.S, it.x, it.z).m > -.12 ? Z.c : 0; it.ago = it.aga || it.agb ? ordre(p.S || p.S0, it.x, it.z) : 0; if (it.agl == null) it.agl = !!lig || LIG(b).indexOf(it) >= 0; }
      if (!it.aga && !it.agb) return false; const f = p.f >= 1 ? 1 : front(p.f, it.ago); let k = 0, cr = 0, cg = 0, cb = 0;
      for (let n = 0; n < 2; n++) {
        const w = n ? f : 1 - f, c = LC[n ? it.agb : it.aga]; if (w <= 0) continue; if (!c) { k += w; cr += w; cg += w; cb += w; continue; }
        const t = c.herbe, m = Math.max(t[0], t[1], t[2]), tp = it.agl ? 0 : c.tp; k += w * (it.agl ? c.pl : c.pk); cr += w * lerp(1, .35 + t[0] / m * .8, tp); cg += w * lerp(1, .35 + t[1] / m * .8, tp); cb += w * lerp(1, .35 + t[2] / m * .8, tp); // un ligneux garde sa teinte
      }
      PL.k = k; PL.sol = !it.agl; PL.r = cr; PL.g = cg; PL.b = cb; return true;
    }
    const LIG = b => { const L = []; for (const s of r.liste) if (s.kind === 'plante' && s.bio === b && (s.def.type === 'arbre' || s.def.type === 'arbuste')) for (const it of s.inst) L.push(it); return L; };

    // ----- troupeau -----
    const HERD = {}, _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _y = new T.Vector3(0, 1, 0), _n = new T.Vector3(0, 0, 1), _q2 = new T.Quaternion();
    const geoBete = (nom, H) => { const gm = FT[nom](Q === 2 || (Q === 1 && !ile)); for (const k in H.at) gm.setAttribute(k, H.at[k]); if (nom === 'vache') { const c = gm.attributes.color, m = gm.attributes.aM, b = C('#e8dac0'); for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - b[0]) + Math.abs(c.getZ(i) - b[2]) < .01) m.setW(i, 1); } return gm; }; // robe unie, pattes comprises
    function cheptel(nom) {
      if (HERD[nom]) return HERD[nom]; const D = ESPECES[nom], n = D.max * 2, at = {}, a = (k, s) => { at[k] = new T.InstancedBufferAttribute(new Float32Array(n * s), s); at[k].setUsage(T.DynamicDrawUsage); }; a('iA', 4); a('iR', 3); a('iS', 2);
      const mt = M['b_' + nom] || (M['b_' + nom] = materiauBete(D.cou)), H = HERD[nom] = { nom, D, at, L: [] }, im = H.im = new T.InstancedMesh(geoBete(nom, H), mt.m, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.receiveShadow = true;
      const go = ombreBete(nom); for (const k in at) go.setAttribute(k, at[k]); const om = H.om = new T.InstancedMesh(go, mt.m, n); om.instanceMatrix = im.instanceMatrix; om.customDepthMaterial = mt.o; om.castShadow = true; om.layers.set(2);
      for (const q of [im, om]) { q.frustumCulled = false; q.count = 0; q.visible = false; r.grp.add(q); } return H;
    }
    const cacheLig = {}, auFil = (S, x, z) => { const mo = S.b === 'montagne', q = (mo ? (angM(x, z) - S.a0) / (S.a1 - S.a0) : (V_(S.b, x, z) - S.w0) / (S.w1 - S.w0)) * 4, f = q - Math.floor(q); return Math.min(f, 1 - f) * (mo ? (S.a1 - S.a0) * Math.hypot(x - g.MT.x, z - g.MT.z) : S.w1 - S.w0) / 4; }; // distance au filet qui sépare deux secteurs
    // une bête peut-elle se tenir ici ? zone : seulement dans les cultures à paître
    function libre(b, x, z, ray, zone, moi, passe) { // passe : simple passage d'un geste, entre les jeunes arbres et sur un court raidillon
      const m = MIL.indexOf(b), p = P[b]; if (g.sdBox(x, z) > -.7 || g.dPath(x, z) < .75 || bord(m, x, z) < (b === 'montagne' ? .15 : .28)) return false; const h = g.height(x, z);
      if (b === 'tourbiere' && r.eau.peatT > .1 && h < -.11) return false; if (b === 'marais' && (h < -.345 || g.dChenal(x, z) < .8 + ray / E)) return false;
      const c = p.S ? point(p.S, x, z) : null; if (c && (NOMS[Z.c] === 'fosse' || NOMS[Z.c] === 'digue')) return false;
      if (zone) { if (!c || c.m < .1 || !(LC[Z.c] && LC[Z.c].pat)) return false; if (b === 'montagne' && p.S.m === 'agro' && NOMS[Z.c] !== 'alpR') return false; if (p.S.m === 'agro' && b !== 'tourbiere' && auFil(p.S, x, z) < ray) return false; }
      if (b === 'montagne') { if (pente(x, z) > (passe ? 1.7 : 1.2)) return false; for (const q of r.terrain.rochesSol) if (Math.hypot(q.x - x, q.z - z) < q.s * 1.1 + ray) return false; }
      const O = p.D ? p.D.obst : null; if (O) for (let i = 0; i < O.length; i += 3) if (Math.hypot(O[i] - x, O[i + 1] - z) < O[i + 2] + ray) return false;
      if (b === 'montagne' && !passe) { const C0 = cacheLig[b] && cacheLig[b].v === ver ? cacheLig[b] : (cacheLig[b] = { v: ver, L: LIG(b).map(it => ({ x: it.x, z: it.z, k: (pied(b, it, true) ? PL.k : 1) * it.sc * .72 })) }); for (const it of C0.L) { const dx = it.x - x, dz = it.z - z, d = ray * .8 + it.k; if (dx * dx + dz * dz < d * d) return false; } }
      if (moi) for (const n in HERD) for (const q of HERD[n].L) if (q !== moi && !q.part) { if (Math.hypot(q.x - x, q.z - z) < ray + q.ray || Math.hypot(q.tx - x, q.tz - z) < ray + q.ray) return false; }
      return true;
    }
    const chemin = (b, x0, z0, x1, z1, ray, zone) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .3); for (let i = 1; i <= n; i++) if (!libre(b, lerp(x0, x1, i / n), lerp(z0, z1, i / n), ray * .7, zone, null)) return false; return true; };
    function troupeau(b, net, S1) { // S1 : effectif d'un autre état (la descente montre les bêtes de l'été)
      const p = P[b], S = S1 || p.S, q = S && S.bet > 0 && S.m && TROUPE[b][S.m], but = q && q[2][S.s] ? Math.max(1, Math.round(q[1] * S.bet * (.3 + .7 * S.e) * (Q === 0 ? .5 : 1))) : 0, nom = q && q[0];
      for (const n in HERD) { for (const a of HERD[n].L) if (a.b === b && !a.part && (n !== nom || !but)) a.part = true; if (net) HERD[n].L = HERD[n].L.filter(a => a.b !== b || !a.part); }
      p.nb = 0; if (!but) { poser(0); return; }
      const H = cheptel(nom), D = H.D, rn = RNG(2301 + MIL.indexOf(b) * 77 + (ile ? 0 : 9)), dans = p.S.dans; let n = 0;
      const trouve = a => { for (let t = 0; t < 600; t++) { const k = dans[Math.floor(rn() * dans.length)], x = MX(k) + (rn() - .5) * PAS, z = MZ(k) + (rn() - .5) * PAS; if (t < 350 && S.m === 'trad' && p.S.cab && Math.hypot(x - p.S.cab[0], z - p.S.cab[1]) > 4) continue; if (libre(b, x, z, D.rayon, true, a)) { a.tx = x; a.tz = z; return true; } } return false; }; // troupeau gardé : groupé autour de la cabane
      for (const a of H.L) if (a.b === b && !a.part) { if (n >= but) { a.part = true; continue; } a.ch = null; if (libre(b, a.x, a.z, D.rayon, true, a)) { a.tx = a.x; a.tz = a.z; n++; continue; } a.part = true; const k = trouve(a); if (!k) continue; a.part = false; a.x = a.tx; a.z = a.tz; if (!net) a.k = 0; n++; }
      const R = D.robes[b] || ['#ffffff'];
      while (n < but && H.L.length < D.max * 2) { const a = { b, x: 0, z: 0, tx: 1e6, tz: 1e6, cap: rn() * TAU, ray: D.rayon, k: net ? 1 : 0, part: false, et: 0, t: 2 + rn() * 9, te: 1, ph: rn() * 6, am: 0, gr: rn(), rn: RNG(Math.floor(rn() * 1e9)), ta: .92 + rn() * .16, robe: C(R[Math.floor(rn() * R.length)]), ch: null }; if (!trouve(a)) break; a.x = a.tx; a.z = a.tz; a.cap = travers(a.x, a.z, a.cap); a.te = a.gr < .7 ? 1 : 0; H.L.push(a); n++; }
      p.nb = n; poser(0);
    }
    // sur une forte pente, une bête se tient en travers : le cap est ramené vers la courbe de niveau
    const travers = (x, z, cap) => { const pe = pente(x, z); if (pe < .25) return cap; const e = .3, c = Math.atan2(g.height(x, z + e) - g.height(x, z - e), g.height(x + e, z) - g.height(x - e, z)), k = -(c + PI / 2); let d = Math.atan2(Math.sin(cap - k), Math.cos(cap - k)), s = 1; if (Math.abs(d) > PI / 2) { d = Math.atan2(Math.sin(d + PI), Math.cos(d + PI)); s = -1; } return k + (s < 0 ? PI : 0) + d * (1 - lisse(.25, .7, pe) * .75); };
    function vivre(a, D, dt) { // états : 0 broute, 1 marche, 2 tête haute ; a.ch : chemin d'un geste, suivi au trot
      a.t -= dt; const trot = !!a.ch;
      if (a.ch && a.et !== 3) { if (a.att > 0) { a.att -= dt; return; } a.et = 1; }
      if (a.et === 1) {
        if (trot && a.ch.length) { while (a.ch.length && Math.hypot(a.ch[0][0] - a.x, a.ch[0][1] - a.z) < .16) a.ch.shift(); if (a.ch.length) { a.tx = a.ch[0][0]; a.tz = a.ch[0][1]; } }
        const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
        if ((trot && !a.ch.length) || (!trot && (d < .06 || a.t <= 0))) { a.et = 0; a.ch = null; a.t = 6 + a.rn() * 14; a.tx = a.x; a.tz = a.z; if (a.finCh) { a.finCh(a); a.finCh = null; } }
        else { const e0 = Math.atan2(-dz, dx) - a.cap, e = Math.atan2(Math.sin(e0), Math.cos(e0)), vt = trot ? 5 : 1.1; a.cap += clamp(e, -dt * vt, dt * vt); const v = (trot ? a.vit : D.pas) * (Math.abs(e) < .5 || trot ? 1 : .15), q = Math.min(d, v * dt) / Math.max(d, 1e-4); a.am = Math.min(1, a.am + dt * 3); a.x += dx * q; a.z += dz * q; a.ph += v * dt * D.foulee; }
        a.te += (.2 - a.te) * Math.min(1, dt * 2);
      } else {
        a.am = Math.max(0, a.am - dt * 2); a.te += ((a.et === 0 ? 1 : 0) - a.te) * Math.min(1, dt * 1.3); const c = travers(a.x, a.z, a.cap), e = Math.atan2(Math.sin(c - a.cap), Math.cos(c - a.cap)); a.cap += clamp(e, -dt * .5, dt * .5);
        if (a.t <= 0) {
          if (a.rn() < .3) { a.et = a.et === 2 ? 0 : 2; a.t = 3 + a.rn() * 5; }
          else { a.et = 0; a.t = 1.5 + a.rn() * 3; for (let i = 0; i < 6; i++) { const c = a.cap + (a.rn() - .5) * (1.6 + i * .7), d = .6 + a.rn() * 2, x = a.x + Math.cos(c) * d, z = a.z - Math.sin(c) * d; if (libre(a.b, x, z, D.rayon, true, a) && chemin(a.b, a.x, a.z, x, z, D.rayon, true)) { a.tx = x; a.tz = z; a.et = 1; a.t = 30; break; } } }
        }
      }
    }
    let nBetes = 0;
    function poser(dt) {
      nBetes = 0;
      for (const nom in HERD) {
        const H = HERD[nom], D = H.D, e = H.at.iA.array, M1 = H.im.instanceMatrix.array, S1 = H.at.iS.array; let n = 0, vu = false;
        for (let i = H.L.length - 1; i >= 0; i--) { const a = H.L[i]; if (a.part) { a.k -= dt * 1.6; if (a.k <= 0 || G.RM) H.L.splice(i, 1); } else if (a.k < 1) a.k = Math.min(1, a.k + dt * 1.6); }
        for (const a of H.L) {
          if (dt > 0 && !a.part) vivre(a, D, dt); const k = lisse(0, 1, a.k); if (k <= .01) continue;
          const y = sol(a.x, a.z), s = D.taille * a.ta * k, c = Math.cos(a.cap), sn = Math.sin(a.cap), d = .25, lo = (sol(a.x + c * d, a.z - sn * d) - sol(a.x - c * d, a.z + sn * d)) / (2 * d), la = (sol(a.x + sn * d, a.z + c * d) - sol(a.x - sn * d, a.z - c * d)) / (2 * d), tg = lo * .55;
          _q.setFromAxisAngle(_y, a.cap); _q2.setFromAxisAngle(_n, Math.atan(tg)); _q.multiply(_q2); _m.compose(_p.set(a.x, y, a.z), _q, _s.set(s, s, s)); _m.toArray(M1, n * 16);
          const o4 = n * 4, m = a.te > .9 ? Math.sin(a.ph + G.u.uTemps.value * 2.1 + a.gr * 9) * .035 : 0; e[o4] = (a.te + m) * D.bas; e[o4 + 1] = a.ph; e[o4 + 2] = a.am; e[o4 + 3] = a.gr; S1[n * 2] = lo - tg; S1[n * 2 + 1] = la; H.at.iR.array.set(a.robe, n * 3); n++;
          if (!r.sph[a.b] || r.sph[a.b].vu) vu = true;
        }
        H.im.count = H.om.count = n; H.im.visible = n > 0 && vu; H.om.visible = H.im.visible && Q > 0; nBetes += n; H.im.instanceMatrix.needsUpdate = true; for (const k in H.at) H.at[k].needsUpdate = true;
      }
    }
    // chemins d'un geste : tous les points praticables, reliés au point de départ de proche en proche ; rend le chemin d'une bête jusqu'à lui
    function chemins(b, x0, z0, passe) {
      const m = MIL.indexOf(b), ok = new Map(), par = new Map(), file = []; let d0 = 1e9, k0 = -1;
      for (const k of ISM[m]) if (libre(b, MX(k), MZ(k), passe ? .22 : .24, false, null, passe)) { ok.set(k, 1); const d = Math.hypot(MX(k) - x0, MZ(k) - z0); if (d < d0) { d0 = d; k0 = k; } } if (k0 < 0) return null; par.set(k0, -1); file.push(k0);
      for (let i = 0; i < file.length; i++) { const k = file[i]; for (const q of [1, -1, nz, -nz, nz + 1, nz - 1, -nz + 1, -nz - 1]) if (ok.has(k + q) && !par.has(k + q)) { par.set(k + q, k); file.push(k + q); } }
      return { x: MX(k0), z: MZ(k0), vers(a) { let q = -1, d1 = 1e9; for (const k of file) { const d = Math.hypot(MX(k) - a.x, MZ(k) - a.z); if (d < d1) { d1 = d; q = k; } } if (d1 > .6) return null; const L = []; for (; q >= 0; q = par.get(q)) L.push([MX(q), MZ(q)]); return L; } };
    }

    // ----- gestes -----
    const GESTES = { tourbiere: { drainage: 'int', roseau: 'agro' }, marais: { digue: 'int', repli: 'trad agro' }, montagne: { montee: 'trad int agro', descente: 'trad int agro' } };
    function geste(b, nom) {
      const p = P[b], S = p && p.S, d = GESTES[b] && GESTES[b][nom]; if (!d || !S || !p.ouv || G.RM || !S.m || d.indexOf(S.m) < 0) return false;
      if ((nom === 'montee' && S.s !== 1) || (nom === 'descente' && S.s !== 2) || (nom === 'roseau' && S.s !== 3)) return false; if (p.geste) finGeste(b); if (p.f < 1) finFront(b);
      if (nom === 'montee' || nom === 'descente' || nom === 'repli') return marche(b, nom);
      const q = { nom, t: 0, dur: 7.8, im: null, axe: null, x: 0, z: 0, cap: 0, roule: 0 }, me = materiauEngin();
      if (nom === 'roseau') { // passes sur les deux bandes de roseau, l'une à l'aller, l'autre au retour
        const J = [], l = (S.u1 - S.u0) / 6; for (const i of [0, 4]) { const u = S.u0 + l * (i + .43); let a = 1e9, z = -1e9; for (let v = S.w0; v < S.w1; v += .2) { const e = XZ(b, u, v); if (point(S, e[0], e[1]).m > .1 && NOMS[Z.c] === 'roseauC') { a = Math.min(a, v); z = Math.max(z, v); } } if (z - a > 1) J.push({ u, l: l * .5, a: J.length ? z : a, b: J.length ? a : z }); } if (!J.length) return false;
        J.forEach((e, i) => { e.t0 = i / J.length + (i ? .1 : 0); e.t1 = (i + 1) / J.length - (i === J.length - 1 ? 0 : .06); }); S.J = q.J = J; p.S0 = Object.assign({}, S, { s: 2, J: null });
      } else if (nom === 'drainage') { S.J = null; p.S0 = null; q.u = S.u0 + (S.u1 - S.u0) / 2; nappe(null, true); nappe(S, false); }
      else { // la digue se ferme de part et d'autre de la brèche, à la place d'un chenal, puis les terres sont mises en culture
        let t = 0, n = 1e9; for (let v = S.w0; v < S.w1; v += .3) { const e = surRive(v, S.rec ? R_RECUL : R_DIGUE), c = g.dChenal(e[0], e[1]); if (c < .6 && Math.abs(v) < n) { n = Math.abs(v); t = v; } } S.fer = t || .01; p.S0 = null; const RD = S.rec ? R_RECUL : R_DIGUE, e = surRive(t + 1.7, RD - 1.15 / E), f = surRive(t, RD); q.x = e[0]; q.z = e[1]; q.cap = Math.atan2(-(f[1] - e[1]), f[0] - e[0]);
      }
      decaler(b); peindre(b, p.S0, 0); peindre(b, S, 1); const D = new Decor(sol, MIL.indexOf(b), null); semer(S, D); p.D = D;
      if (p.S0) { const D0 = new Decor(sol, MIL.indexOf(b), null); semer(p.S0, D0); for (let i = 0; i < D.cle.length; i++) if (D0.cles[D.cle[i]]) D.B[i * 4 + 3] = -1; }
      p.f = 0; p.vit = 0; remonter(); salir(b); troupeau(b, true); const x = nom === 'roseau' ? chenillard() : FT.engin('pelle', 'int'); q.axe = x.axe; q.im = new T.Mesh(x.g, me.m); q.im.customDepthMaterial = me.o; q.im.castShadow = q.im.receiveShadow = true; q.im.layers.enable(2); q.im.frustumCulled = false; objets.add(q.im); p.geste = q;
      if (nom !== 'roseau') for (const n in HERD) for (const a of HERD[n].L) if (a.b === b) a.k = -6; // les bêtes viennent quand la terre est prête
      bouger(b, 0); return true;
    }
    function marche(b, nom) { // le troupeau suit son chemin, en file
      const p = P[b], S = p.S; if (nom === 'descente') { const S1 = Object.assign({}, S, { s: 1 }); etendre(S1); p.S = S1; troupeau(b, true, S1); p.S = S; }
      const L = []; for (const n in HERD) for (const a of HERD[n].L) if (a.b === b && !a.part) L.push(a); if (!L.length) return false;
      let x0, z0; if (nom === 'repli') { if (S.ref) { x0 = S.ref[0]; z0 = S.ref[1]; } else { const e = surRive(lerp(S.w0, S.w1, (S.s + 1.5) % 4 / 4), S.r0 + .3); x0 = e[0]; z0 = e[1]; } }
      else { let n = 1e9; for (const k of S.dans) { const x = MX(k), z = MZ(k), s = g.height(x, z) / HM + Math.abs(angM(x, z)) * 1.2; if (libre(b, x, z, .3, false, null) && s < n) { n = s; x0 = x; z0 = z; } } if (n > 1e8) return false; }
      let K0 = chemins(b, x0, z0); if (!K0 || L.some(a => !K0.vers(a))) K0 = chemins(b, x0, z0, true) || K0; if (!K0) return false; let nb = 0; const long = L0 => { let s = 0; for (let i = 1; i < L0.length; i++) s += Math.hypot(L0[i][0] - L0[i - 1][0], L0[i][1] - L0[i - 1][1]); return s; };
      const V = L.map(a => ({ a, c: K0.vers(a) })).filter(e => e.c && e.c.length > 1), lmax = V.reduce((s, e) => Math.max(s, long(e.c)), 1); if (!V.length) return false;
      V.sort((e, f) => long(nom === 'montee' ? f.c : e.c) - long(nom === 'montee' ? e.c : f.c)); const sep = Math.min(.36, 3 / V.length);
      V.forEach((e, i) => {
        const a = e.a, x = a.x, z = a.z; a.vit = Math.max(.8, lmax / 4.2); a.att = i * sep; nb++;
        if (nom === 'montee') { a.ch = e.c.slice().reverse().concat([[x, z]]); a.x = K0.x; a.z = K0.z; a.k = -i * sep * 1.6; }
        else if (nom === 'descente') { a.ch = e.c; a.finCh = q => { q.part = true; }; }
        else { const c = e.c, garde = Math.min(c.length - 1, 2 + Math.round(Math.sqrt(i) * 1.6)); a.ch = c.slice(0, c.length - garde + 1); const q = a.ch.slice().reverse(); a.finCh = w => { w.retour = q.concat([[x, z]]); }; }
      });
      for (const e of L) if (!V.some(v => v.a === e) && nom === 'descente') e.part = true;
      p.geste = { nom, t: 0, dur: nom === 'repli' ? 13 : 9, im: null }; return nb > 0;
    }
    function finGeste(b) { const p = P[b], q = p.geste; if (!q) return; p.geste = null; if (q.im) { objets.remove(q.im); q.im.geometry.dispose(); finFront(b); salir(b); } else for (const n in HERD) for (const a of HERD[n].L) if (a.b === b) { if (q.nom === 'descente') a.part = true; a.att = 0; } if (b === 'tourbiere') nappe(p.S, false); }
    const _r = new T.Matrix4();
    function bouger(b, dt) {
      const p = P[b], q = p.geste; q.t += dt; const fin = q.dur + (q.im ? .7 : 0); if (q.t >= fin) { finGeste(b); return false; }
      if (!q.im) { let reste = false; for (const n in HERD) for (const a of HERD[n].L) if (a.b === b) { if (a.retour && q.t > 7.2) { a.ch = a.retour; a.retour = null; } if (a.ch || a.retour || a.part) reste = true; } if (!reste) { finGeste(b); return false; } return true; }
      const os = materiauEngin().os, k = clamp(q.t / q.dur, 0, 1), S = p.S; q.im.scale.setScalar(Math.max(.001, lisse(0, .5, q.t) * (1 - lisse(q.dur + .1, fin, q.t)))); p.f = k;
      if (q.nom === 'roseau') {
        const J = q.J; let i = 0; while (i < J.length - 1 && k >= J[i + 1].t0) i++; const a = J[i], n = J[Math.min(i + 1, J.length - 1)], s = Math.sign(a.b - a.a), W1 = 1.1; let u, v, cap = -AN[b] + (s < 0 ? PI : 0);
        if (k <= a.t1 || n === a) { u = a.u; v = lerp(a.a, a.b, clamp((k - a.t0) / (a.t1 - a.t0), 0, 1)) - s * W1; } else { const w = lisse(a.t1, n.t0, k); u = lerp(a.u, n.u, w); v = a.b + lerp(-s * W1, s * W1, w) + Math.sin(w * PI) * s * .2; cap -= PI * w * s; }
        const e = XZ(b, u, v); q.x = e[0]; q.z = e[1]; q.cap = cap; for (let j = 0; j < NOS; j++) os[j].identity(); os[3].makeTranslation(q.axe[0], q.axe[1], 0).multiply(_r.makeRotationZ(-q.t * 5)).multiply(_r.makeTranslation(-q.axe[0], -q.axe[1], 0));
      } else {
        if (q.nom === 'drainage') { const e = XZ(b, q.u + .1, lerp(S.w0 + 1.6, S.w1 - .2, k)); q.x = e[0]; q.z = e[1]; q.cap = -AN[b] + PI; } // la pelle recule et creuse devant elle
        const c = (q.t / 2.6) % 1, ph = c < .3 ? lisse(0, .3, c) : c < .5 ? 1 : 1 - lisse(.72, 1, c), w = lisse(.36, .56, c) * (1 - lisse(.76, .98, c)), piv = (q.nom === 'digue' ? -1 : 1) * w * 1.6;
        const fl = lerp(.72, -.22, ph) + lisse(.32, .46, c) * (1 - lisse(.74, .96, c)) * .85, br = lerp(-1.5, -1.05, ph) - (c > .18 && c < .5 ? lisse(.18, .32, c) * .5 : c >= .5 ? .5 * (1 - lisse(.7, .95, c)) : 0), go = c > .58 && c < .8 ? .9 : -.7;
        os[0].identity(); os[1].makeRotationY(piv); os[2].makeRotationY(piv); os[2].multiply(_r.makeTranslation(.28, .58, -.1)).multiply(_r.makeRotationZ(fl)); os[3].copy(os[2]).multiply(_r.makeTranslation(1, 0, 0)).multiply(_r.makeRotationZ(br)); os[4].copy(os[3]).multiply(_r.makeTranslation(.76, 0, 0)).multiply(_r.makeRotationZ(go));
      }
      const c = Math.cos(q.cap), s = -Math.sin(q.cap), h = b === 'marais' ? G.EAU : -9; q.im.position.set(q.x, Math.max(h, sol(q.x, q.z)), q.z); q.im.rotation.set(0, q.cap, Math.atan2(sol(q.x + c * .5, q.z + s * .5) - sol(q.x - c * .5, q.z - s * .5), 1) * .7, 'YXZ'); return true;
    }

    // ----- chaque image -----
    let herbeT = 0;
    return {
      objets, tex, donnees: P, HERD, LU, PL, LOT, definir, geste, herbe, touffe, pied, libre, REP,
      maj(dt) {
        let actif = false;
        for (const b in P) {
          const p = P[b], i = MIL.indexOf(b), ou = ouvert(b); if (ou && (!p.ouv || (!p.S && p.veut))) { if (p.veut) appliquer(b, Object.assign({}, p.veut), G.RM); p.ouv = true; } else if (!ou && p.ouv) { if (p.S) appliquer(b, null, true); p.ouv = false; }
          if (p.geste) { actif = true; if (bouger(b, dt) && p.geste.im && (herbeT -= dt) <= 0) { sale[b] = true; herbeT = .09; } }
          else if (p.f < 1) { actif = true; p.f = Math.min(1, p.f + dt * p.vit); sale[b] = true; if (p.f >= 1 || G.RM) { finFront(b); salir(b); } }
          U.uAgEF.value[F3[i]] = p.f; for (const q in LOT) LOT[q].mt.u[F3[i]] = p.f;
        }
        poser(G.RM ? 0 : dt); return actif;
      },
      sales() { const q = sale; for (const b in q) { sale = {}; return q; } return null; },
      actif() { for (const b in P) if (P[b].S || P[b].f < 1 || P[b].veut) return true; for (const n in HERD) if (HERD[n].L.length) return true; return false; },
      afficher() { U.tAgE.value = tex; U.uAgEB.value.set(-W, -DP, 2 * W, 2 * DP); U.uAgET.value.set(1 / tw, 1 / th); },
      qualite(q) { const av = Q; Q = q; if (av === q) return; for (const n in HERD) { const H = HERD[n], v = H.im.geometry; H.im.geometry = geoBete(n, H); v.dispose(); } for (const b in P) if (P[b].S) appliquer(b, P[b].S, true); },
      etat() { const e = { betes: nBetes, milieux: {} }; for (const b in P) { const p = P[b]; let t = 0; if (p.D) t = p.D.l.I.length / 3; e.milieux[b] = { methode: p.S && p.S.m ? b + '-' + p.S.m : null, part: +(p.part || 0).toFixed(3), front: p.f, geste: p.geste ? p.geste.nom : null, betail: p.nb || 0, objets: t }; } return e; },
      liberer() {
        for (const b in P) { const p = P[b]; if (p.geste && p.geste.im) { objets.remove(p.geste.im); p.geste.im.geometry.dispose(); } p.geste = null; } if (P.tourbiere) nappe(null, true); assembler('la', []); assembler('va', []); for (const q in LOT) { LOT[q].mt.m.dispose(); LOT[q].mt.o.dispose(); }
        for (const n in HERD) for (const m of [HERD[n].im, HERD[n].om]) { r.grp.remove(m); m.geometry.dispose(); m.dispose(); } r.grp.remove(objets); tex.dispose(); if (U.tAgE.value === tex) U.tAgE.value = vide; for (const b in P) if (r.herbes[b]) r.herbes[b].agr = null;
      }
    };
  }

  // =====================================================================
  //  UN SEUL INTERLOCUTEUR POUR LA SCÈNE : les terres (agraire.js) et les eaux (ce fichier), créées seulement si elles servent
  // =====================================================================
  G.agraire = function (r, o) {
    let q = o.qualite, A = null, B = null; const eau = b => MIL.indexOf(b) >= 0, tous = f => { let v = false; if (A && f(A)) v = true; if (B && f(B)) v = true; return v; };
    const X = {
      LU: null, PL: null, // ceux du dernier milieu lu
      get terres() { return A; }, get eaux() { return B; }, get donnees() { return Object.assign({}, A && A.donnees, B && B.donnees); }, get HERD() { return Object.assign({}, A && A.HERD, B && Object.fromEntries(Object.keys(B.HERD).map(k => [(A && A.HERD[k] ? 'eau-' : '') + k, B.HERD[k]]))); },
      definir(b, e, net) { if (eau(b)) { if (e && !B) B = eaux(r, { qualite: q }); if (B) B.definir(b, e, net); } else { if (e && !A) A = terres(r, { qualite: q }); if (A) A.definir(b, e, net); } },
      geste(b, n) { const M1 = eau(b) ? B : A; return !!M1 && M1.geste(b, n); },
      herbe(b, H) { const M1 = eau(b) ? B : A; if (!M1) return null; X.LU = M1.LU; return M1.herbe(b, H); },
      touffe(b, h, i, col) { return (eau(b) ? B : A).touffe(b, h, i, col); },
      pied(b, it) { const M1 = eau(b) ? B : A; if (!M1) return false; X.PL = M1.PL; return M1.pied(b, it); },
      maj: dt => tous(m => m.maj(dt)), actif: () => tous(m => m.actif()),
      sales() { const a = A && A.sales(), b = B && B.sales(); return a && b ? Object.assign(a, b) : a || b; },
      afficher() { tous(m => { m.afficher(); }); variante(r.terrain.dessus.material, 'AGREAU', !!B); }, // lue seulement dans la variante « AGRAIRE » : sans pratique, le sol est celui d'avant
      qualite(v) { q = v; tous(m => { m.qualite(v); }); },
      etat() { const a = A ? A.etat() : { betes: 0, milieux: {} }, b = B ? B.etat() : { betes: 0, milieux: {} }; return { betes: a.betes + b.betes, milieux: Object.assign(a.milieux, b.milieux) }; },
      liberer() { tous(m => { m.liberer(); }); A = B = null; }
    };
    return X;
  };
  Object.assign(G.agraire, terres, { MILIEUX: terres.MILIEUX.concat(MIL), AMENAGEMENTS: terres.AMENAGEMENTS.concat(AMEN.tourbiere, AMEN.marais, AMEN.montagne) });
})();
