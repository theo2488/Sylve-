// Sylve, moteur 3D, lot 1 : géographie de la parcelle, relief, sol et rochers.
// La place de chaque milieu suit l'eau : de la montagne, au sec, jusqu'au marais saumâtre, au bord de l'étang littoral.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const { RNG, clamp, lisse, lerp, fbm2, n2, C, mixC, mulC } = G.outils;
  const WATER_Y = -.38;
  const FAR = { x: 999, z: 999 }, FARL = [[999, 999], [1000, 1000]];
  const EAU = -.42; // niveau de l'étang littoral
  // Échelle de la parcelle : tout le plan ci-dessous est dessiné en unités de plan, puis agrandi. Les plantes, elles, gardent leur taille.
  // dPond, dStream, dPath, dChenal et rive rendent des distances de plan ; sdBox et les coordonnées sont en unités du monde.
  // La montagne grandit d'autant en hauteur (g.hm) : ses pentes ne s'aplatissent pas. Le chemin garde une largeur d'homme (g.chemin) : les champs y gagnent.
  // UNITE : côté, en unités du monde, d'une « unité de carte », la mesure des règles (js/economy.js, tools/carte.js) ; elle suit l'échelle, les règles ne changent pas.
  const ECH = 2, ECH_REGLES = 1.4, UNITE = ECH / ECH_REGLES, etend = L => L.map(p => [p[0] * ECH, p[1] * ECH]);
  const CENTERS = { friche: [9.6, 6.8], prairie: [5.6, -1], mare: [1.6, 6.4], bocage: [6.4, 2.4], foret: [.6, -8.6], ripisylve: [-2.8, -5.7], montagne: [10, -6], tourbiere: [-6.4, 4.6], marais: [-9.4, -2.6] };
  for (const b in CENTERS) CENTERS[b] = CENTERS[b].map(v => v * ECH);

  // ---------- géographie d'un monde : l'île ('ile') ou la scène d'un milieu ----------
  G.geo = function (mode) {
    let g;
    // La parcelle descend de la montagne à l'étang littoral. Chaque milieu a sa place selon l'eau qu'il reçoit :
    // montagne, forêt et friche au sec ; prairie, haie et mare en eau douce ; rivière jusqu'à l'étang ;
    // tourbière en retrait, nourrie d'eau douce et à l'abri du sel ; marais saumâtre au contact de l'étang.
    if (mode === 'ile') g = {
      mode, W: 15, DP: 11, RAD: 3.5, MT: { x: 10, z: -6 }, POND: { x: 1.6, z: 6.4 }, PEAT: { x: -6.4, z: 4.6 },
      STREAM: [[7.6, -4.4], [5.6, -4.2], [3.4, -5.1], [1, -4.5], [-1.4, -5.4], [-4, -5.9], [-6.4, -6.5], [-8.3, -7.1]],
      PATH: [[13.4, 8.6], [9.8, 6.8], [7.4, 4.5], [5.2, 1.2], [1.4, -1.2], [-3.2, -1.7], [-6.6, -1.3]],
      CHENAUX: [[[-14.5, -4.6], [-11.8, -3.8], [-10.1, -4.3], [-8.4, -3.2], [-7.4, -3.5]], [[-14.5, .4], [-12.6, .2], [-11, 1.3], [-9.7, .6], [-8.6, -.4]], [[-14.8, 6.4], [-13, 6.6], [-11.6, 5.4], [-10.6, 6.6]]],
      rows: [0], hx0: -2, hx1: 13.4, walk: [6, 13], clear: { x: .2, z: -8.8 }, peatAll: false, pond: true, stream: true, home: 30
    }, ['W', 'DP', 'RAD', 'hx0', 'hx1', 'home'].forEach(k => { g[k] *= ECH; }), ['MT', 'POND', 'PEAT', 'clear'].forEach(k => { g[k].x *= ECH; g[k].z *= ECH; }), g.STREAM = etend(g.STREAM), g.PATH = etend(g.PATH), g.CHENAUX = g.CHENAUX.map(etend), g.walk = g.walk.map(v => v * ECH);
    else {
      g = { mode, W: 9, DP: 9, RAD: 9, MT: FAR, POND: FAR, PEAT: FAR, STREAM: FARL, PATH: FARL, CHENAUX: [], rows: [0], hx0: -8, hx1: 8, walk: [-6.5, 6], clear: { x: 1.8, z: 2.6 }, peatAll: false, pond: false, stream: false, home: 18 };
      if (mode === 'montagne') { g.MT = { x: 0, z: -.6 }; g.home = 24; }
      if (mode === 'mare') { g.POND = { x: 0, z: .4 }; g.pond = true; }
      if (mode === 'ripisylve') { g.STREAM = [[-7.3, -4], [-4.5, -2.4], [-1.5, -.6], [2, 1.2], [4.8, 3], [7.3, 4.1]]; g.stream = true; }
      if (mode === 'tourbiere') g.peatAll = true;
      if (mode === 'marais') g.CHENAUX = [[[-9, -5], [-5.2, -3.4], [-2.4, -4], [.6, -1.8], [2.6, -2.2]], [[-7.5, 2], [-4.6, 1.4], [-2, 2.8], [.8, 1.6]]];
      if (mode === 'bocage') { g.rows = [-4.3, 0, 4.3]; g.hx0 = -8.6; g.hx1 = 8.6; }
    }
    const { W, DP, RAD, MT, POND, PEAT, STREAM, PATH, CHENAUX } = g, ile = mode === 'ile', E = ile ? ECH : 1;
    const HM = ile ? UNITE : 1, CHEMIN = ile ? 1.6 : 1;
    g.ile = ile; g.ech = E; g.hm = HM; g.unite = ile ? UNITE : 1; g.chemin = CHEMIN; g.WATER_Y = WATER_Y; g.CENTERS = CENTERS;
    g.hedgeZ = x => ile ? (.8 + lisse(3, 9, x / E) * 2.1 + Math.sin(x / E * .45) * .35) * E : Math.sin(x * .45) * .5;
    // Avancée vers l'étang : 0 au cœur de la parcelle, 6 à l'entrée du marais, 11 au bord de l'eau libre.
    const cote = ile || mode === 'marais';
    const rive = g.rive = (x, z) => { if (!cote) return -99; x /= E; z /= E; const t = x * .43 - z * .9, r = (ile ? -x * .9 - z * .43 : 8.3 - (x * .9 + z * .43) * .5) + .7 * Math.sin(t * .42 + 1) + .35 * Math.sin(t * 1.1); return r > 12 ? 12 + (r - 12) * E : r < -6 ? -6 + (r + 6) * E : r; }; // au-delà de la parcelle, l'étang garde sa taille
    const sdBox = g.sdBox = (x, z) => {
      const qx = Math.abs(x) - (W - RAD), qz = Math.abs(z) - (DP - RAD);
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RAD;
    };
    function dSeg(px, pz, a, b) {
      const vx = b[0] - a[0], vz = b[1] - a[1];
      const t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
      return Math.hypot(px - a[0] - vx * t, pz - a[1] - vz * t);
    }
    const dLine = g.dLine = (L, x, z) => { let m = 1e9; for (let i = 0; i < L.length - 1; i++) m = Math.min(m, dSeg(x, z, L[i], L[i + 1])); return m; };
    const dPond = g.dPond = (x, z) => Math.hypot((x - POND.x) / 1.25, z - POND.z) / E;
    const dStream = g.dStream = (x, z) => dLine(STREAM, x, z) / E, dPath = g.dPath = (x, z) => dLine(PATH, x, z) / CHEMIN;
    const dChenal = g.dChenal = (x, z) => { let m = 1e9; for (const L of CHENAUX) m = Math.min(m, dLine(L, x, z)); return m / E; };
    const height = g.height = (x, z, noMt) => {
      const bord = sdBox(x, z);
      let h = n2(x * .35, z * .35) * .32;
      const dm = Math.hypot(x - MT.x, z - MT.z) / E;
      if (!noMt) {
        // cime en pointe, arêtes et ravins rayonnants
        const an = Math.atan2(z - MT.z, x - MT.x), ar = Math.abs(Math.sin(an * 2.5 + dm * .45 + n2(x * .5, z * .5))) * dm / (dm + 1.4);
        h += (ile ? 8.3 * HM : 7.1) * Math.exp(-Math.pow(dm / 3.75, 1.65)) * (1.06 - .32 * ar) * lisse(0, 2.4, -bord);
        if (dm < 5) h += E * (n2(x * 1.4 + 3, z * 1.4) * .55 + n2(x * 3.1, z * 2.9) * .25) * (1 - dm / 5);
      }
      h -= 1.15 * (1 - lisse(1.8, 3.4, dPond(x, z)));
      h -= .5 * (1 - lisse(.3, 1, dStream(x, z)));
      const pk = g.peatAll ? 1 - lisse(1, 8, bord) : 1 - lisse(2.4, 3.6, Math.hypot(x - PEAT.x, z - PEAT.z) / E);
      h = h * (1 - pk) + (-.1 + n2(x * 2, z * 2) * .05) * pk;
      if (cote) { // vers l'étang : replat du marais, chenaux, vasière, puis eau libre
        const r = rive(x, z), k = lisse(5.2, 7.4, r);
        h = lerp(h, -.25 + n2(x * 1.3, z * 1.3) * .075, k) - .4 * (1 - lisse(.22, .8, dChenal(x, z))) * k - lisse(9.4, 11.6, r) * .42 - lisse(11.4, 21, r) * 2.8;
      }
      return bord > 0 ? h + G.decor.relief(x, z, bord, g) : h; // le pays continue au-delà de la parcelle
    };
    g.mtDelta = (x, z) => ile ? height(x, z) - height(x, z, true) : 0;
    const biomeAt = g.biomeAt = (x, z) => {
      if (!ile) return mode;
      if (Math.hypot(x - MT.x, z - MT.z) < 4.6 * E) return 'montagne';
      if (Math.hypot(x - PEAT.x, z - PEAT.z) < 3.4 * E) return 'tourbiere';
      if (dPond(x, z) < 3.7) return 'mare';
      if (rive(x, z) > 6) return 'marais';
      if (dStream(x, z) < 1.8) return 'ripisylve';
      if (x > -2.8 * E && x < 14 * E && Math.abs(z - g.hedgeZ(x)) < .9 * E) return 'bocage';
      if (z < -6.2 * E) return 'foret';
      return z > g.hedgeZ(x) && x > 4.4 * E ? 'friche' : 'prairie';
    };
    // Matière du sol en un point : teinte (multiplie la texture), part de terre nue, de roche et de neige.
    g.matiere = (x, z, h) => {
      const jx = x + n2(z * 1.7, x * 1.7) * .45, jz = z + n2(x * 1.9 + 5, z * 1.9) * .45;
      const b = biomeAt(jx, jz), n = fbm2(x * .5 + 9, z * .5 + 2, 3);
      let c = [1, 1.04, .86], sol = .08, roche = 0, neige = 0, alt = -9, prise = 1; // alt, prise : pour la neige de saison
      if (b === 'friche') { c = [1.14, 1.04, .9]; sol = lisse(.42, .66, fbm2(x * .45 + 20, z * .45 + 4, 3)) * (ile ? .56 : .85) + .06; }
      else if (b === 'mare') c = [.92, 1.02, .86];
      else if (b === 'bocage') c = [.94, 1.02, .84];
      else if (b === 'foret') { c = [.80, .88, .72]; sol = .2 + lisse(.42, .66, fbm2(x * .6 + 3, z * .6 + 31, 3)) * .55; }
      else if (b === 'ripisylve') { c = [.9, 1, .84]; sol = Math.max(sol, lisse(1.1, .45, dStream(x, z)) * .9); }
      else if (b === 'tourbiere') {
        const t = fbm2(x * 1.1 + 2, z * 1.1 + 7, 3);
        c = mixC([1.2, .98, .62], [.95, .62, .5], lisse(.4, .62, fbm2(x * .8 + 40, z * .8, 3))); sol = .3 + lisse(.46, .62, t) * .65;
        if (t > .5) c = mixC(c, [.5, .42, .36], lisse(.5, .64, t));
      } else if (b === 'marais') { // vase grise, tapis d'obione argentée, plages rouges de salicorne
        const t = fbm2(x * .8 + 13, z * .8 + 5, 3), v = lisse(EAU + .24, EAU - .02, h);
        c = mixC([1.05, 1.16, .92], [1.5, .78, .62], lisse(.5, .66, t)); sol = Math.max(.22 + lisse(.4, .6, fbm2(x * 1.5, z * 1.5 + 8, 3)) * .4, v);
        c = mixC(c, [.62, .60, .54], v);
      } else if (b === 'montagne') {
        const e = .12, pente = Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e) * E / HM;
        h /= HM; const hn = h + n2(x * 3, z * 3) * .3; // seuils donnés pour la montagne du plan
        c = h > 1.2 ? mixC([1, 1.04, .86], [1.12, 1.05, .78], lisse(1.2, 2, h)) : [.96, 1.04, .86];
        sol = h > 1 ? .2 + lisse(.7, 1.3, pente) * .5 : .08;
        roche = Math.max(lisse(2.3, 2.9, hn), h > .8 ? lisse(1.25, 1.9, pente) : 0);
        alt = hn + fbm2(x * 1.6, z * 1.6, 3) * .9 - .45 + (ile ? 0 : 1.3); prise = 1 - lisse(2.2, 3.4, pente) * .7; // la limite de la neige, elle, dépend de la saison
        neige = lisse(5.3, 6.3, alt) * prise;
        if (roche > 0) c = mixC(c, [1, 1, 1], roche);
      }
      c = mulC(c, .8 + n * .45);
      const dp = dPath(x, z); // sentier de terre battue
      if (dp < .75) { const k = lisse(.62 + n2(x * 4, z * 4) * .08, .3, dp); sol = Math.max(sol, k); c = mixC(c, [1.3, 1.2, 1.02], k); }
      if (g.pond || g.stream) {      // berges : boue humide, puis fond
        const pres = Math.min(dPond(x, z) - 3.9, dStream(x, z) - 1.3);
        if (pres < 0) {
          const berge = 1 - lisse(WATER_Y + .02, WATER_Y + .4, h);
          if (berge > 0) { sol = Math.max(sol, berge); c = mixC(c, [.52, .47, .38], berge); }
          if (h < WATER_Y) c = mixC(c, [.30, .34, .22], lisse(0, .5, WATER_Y - h));
        }
      }
      return { c, sol, roche, neige, biome: b, alt, prise };
    };
    // Tire un point libre dans un milieu (test facultatif sur x, z, h) ; même règle que spot() de l'ancien moteur.
    g.lieu = (rnd, biome, test, essais) => {
      for (let k = 0; k < (essais || 900); k++) {
        const x = lerp(-W + .8, W - .8, rnd()), z = lerp(-DP + .8, DP - .8, rnd());
        if (sdBox(x, z) > -.7 || biomeAt(x, z) !== biome) continue;
        if (dPath(x, z) < .6) continue;
        const h = height(x, z);
        if (test ? !test(x, z, h) : h < WATER_Y + .1) continue;
        return { x, y: h, z };
      }
      return null;
    };
    // contour de l'île (rectangle arrondi), dans le sens trigonométrique
    g.contour = n => {
      const shp = new T.Shape(), w = W, d = DP, r = RAD;
      shp.moveTo(-w + r, -d); shp.lineTo(w - r + .0001, -d); shp.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
      shp.lineTo(w, d - r + .0001); shp.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
      shp.lineTo(-w + r - .0001, d); shp.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
      shp.lineTo(-w, -d + r - .0001); shp.absarc(-w + r, -d + r, r, Math.PI, 1.5 * Math.PI, false);
      const bp = shp.getSpacedPoints(n); bp.pop(); return bp;
    };
    return g;
  };
  G.EAU = EAU; G.ECH = ECH; G.UNITE = UNITE; G.CENTERS = CENTERS; G.WATER_Y = WATER_Y;

  // ---------- matériau du sol : herbe rase, terre nue, roche et neige mélangées par sommet ----------
  function materiauSol(TX, pays) {
    const m = new T.MeshStandardMaterial({ map: TX.solHerbe, normalMap: TX.terreN, normalScale: new T.Vector2(.8, .8), vertexColors: true, roughness: .95, metalness: 0, envMapIntensity: .35 });
    m.onBeforeCompile = sh => {
      if (pays) { sh.uniforms.tPays = { value: pays.carte }; sh.uniforms.uPays = { value: pays.r }; }
      sh.uniforms.tTerre = { value: TX.terre }; sh.uniforms.tRoche = { value: TX.roche };
      // Saisons (saisons.js) : aSais = (rang du milieu, part du pays voisin, altitude de neige, prise de la neige). La teinte de saison touche ce qui est
      // enherbé, peu la terre nue, pas la roche ; la neige remplace celle du relief : sa limite monte et descend, et la plaine en garde des plaques.
      const S = G.saisons; sh.uniforms.uSaiSol = S.uSaiSol; sh.uniforms.uSaiLim = S.uSaiLim; sh.uniforms.uSaiMont = S.uSaiMont; sh.uniforms.uSaiFroid = S.uFroid;
      sh.vertexShader = `attribute vec3 aSol; attribute vec4 aSais; varying vec3 vSol; varying vec3 vSaiT; uniform vec4 uSaiSol[ ${S.NOMS.length} ]; uniform float uSaiLim; uniform float uSaiMont;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vSol = aSol; { vec4 ss = mix( uSaiSol[ int( aSais.x + .5 ) ], uSaiSol[ ${S.PAYS} ], aSais.y ); vSol.z = max( smoothstep( uSaiLim, uSaiLim + 1., aSais.z ) * aSais.w * ${pays ? 'mix( 1., uMassif, min( 1., aMassif * .3 ) )' : 'uSaiMont'}, ss.a * .93 * ( 1. - aSol.y * .5 ) * smoothstep( -.44, -.3, position.y ) ); vSaiT = mix( vec3( 1. ), ss.rgb, ( 1. - aSol.x * .8 ) * ( 1. - aSol.y ) ); }`);
      sh.fragmentShader = 'uniform sampler2D tTerre; uniform sampler2D tRoche; varying vec3 vSol; varying vec3 vSaiT; uniform float uSaiFroid;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 tA = mapTexelToLinear( texture2D( map, vUv ) ), tB = mapTexelToLinear( texture2D( tTerre, vUv * 1.37 ) ), tR = mapTexelToLinear( texture2D( tRoche, vUv * .55 ) );
        float macro = clamp( .75 + ( mapTexelToLinear( texture2D( map, vUv * .083 ) ).g - .055 ) * 7., .6, 1.4 );
        float ks = smoothstep( .3, .7, vSol.x + ( tB.r - .12 ) * 1.6 - .1 );
        vec3 alb = mix( tA.rgb * 1.2 * macro, tB.rgb * 1.15, ks );
        float kr = smoothstep( .3, .7, vSol.y + ( tR.r - .24 ) * 1.2 );
        alb = mix( alb, tR.rgb * 1.55, kr );
        diffuseColor.rgb *= alb;`).replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef AGRAIRE
          float saiC = clamp( agrE * 2.6, 0., 1. ); // une culture a ses propres saisons : ni teinte, et moins de neige
          diffuseColor.rgb *= mix( vSaiT, vec3( 1. ), saiC ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( .35, .5, .15 ) ) ) * vec3( 1.02, .88, .62 ), saiC * uSaiFroid * .5 );
        #else
          const float saiC = 0.; diffuseColor.rgb *= vSaiT;
        #endif
        float saiP = uSaiFroid * ( 1. - smoothstep( .85, 1., vSol.z ) ); // hors de la montagne, la neige tient par plaques rondes ; là-haut, elle suit la roche
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .60, .64, .72 ) * ( .9 + tB.g * .5 ), smoothstep( .3, .7, vSol.z * ( 1. - saiC * .3 ) + sin( vUv.x * 1.1 + sin( vUv.y * 1.7 ) * 1.3 ) * sin( vUv.y * 1.3 + sin( vUv.x * 1.5 ) * 1.6 ) * .21 * saiP + sin( vUv.x * .29 + 1. ) * sin( vUv.y * .37 + sin( vUv.x * .21 ) ) * .13 * saiP + ( tR.g - .24 ) * .9 + ( mapTexelToLinear( texture2D( tRoche, vUv * .11 ) ).r - .24 ) * ( 1.6 - 1.2 * saiP ) ) );`);
    };
    if (!pays) { // sillons des terres labourées : raies calculées dans le pixel, effacées au loin
      const nu = m.onBeforeCompile;
      m.onBeforeCompile = sh => {
        nu(sh);
        sh.vertexShader = 'attribute float aLab; varying float vLab;\n' + sh.vertexShader.replace('vSol = aSol;', 'vSol = aSol; vLab = aLab;')
          .replace('( 1. - aSol.y ) ); }', '( 1. - aSol.y ) * ( 1. - clamp( - aLab, 0., 1. ) * .8 ) ); }');
        // Pratiques agricoles (agraire.js) : la culture remplace le sol dans le pixel, avant l'usure qui la pâlit et la fend. Variante « AGRAIRE ».
        const AG = G.agraireSol; if (AG) { AG.brancher(sh); sh.fragmentShader = AG.tete + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + AG.fin); }
        sh.fragmentShader = 'varying float vLab;\n' + sh.fragmentShader.replace('diffuseColor.rgb *= alb;', `
        ${AG ? AG.corps : ''}float raie = dot( vUv, vec2( .34, .94 ) ) * 38. + sin( dot( vUv, vec2( .94, -.34 ) ) * 1.6 ) * .7 + ( tB.r - .12 ) * 5.;
        float fort = vLab * ( 1. - smoothstep( 26., 60., length( vViewPosition ) ) * .75 );
        // Sol usé (aLab négatif) : croûte lisse et pâle, fendue en plaques de boue séchée. Ce code n'existe que dans la variante « USURE » du
        // shader, posée par terrain.usure tant qu'un milieu est usé : sinon le shader est mot pour mot celui d'un sol en bon état.
        // Plaques : cellules irrégulières (les quatre germes voisins du pixel), fentes d'épaisseur inégale, une nuance par plaque ; effacées au loin.
        // Aucune lecture de texture dans la condition (tB est lu plus haut) : les dérivées restent définies, en WebGL 1 comme en WebGL 2.
        #ifdef USURE
        alb *= 1. + max( fort, 0. ) * ( sin( raie ) * .34 + sin( raie + 1.6 ) * .16 - .06 );
        float crou = max( -vLab, 0. );
        if ( crou > 0. ) {
          vec2 pc = vUv * 4.6 + vec2( sin( vUv.y * 5.3 ) * .34 + sin( vUv.y * 13.1 + 2. ) * .13, sin( vUv.x * 4.7 + 1. ) * .34 + sin( vUv.x * 11.9 ) * .13 );
          vec2 ic = floor( pc - .5 ), fc = pc - ic; float d1 = 9., d2 = 9., hp = 0.;
          for ( int j = 0; j < 2; j ++ ) for ( int i = 0; i < 2; i ++ ) {
            vec2 g = vec2( float( i ), float( j ) ), c = ic + g, h = fract( sin( vec2( dot( c, vec2( 12.99, 78.23 ) ), dot( c, vec2( 39.35, 11.14 ) ) ) ) * 437.585 );
            vec2 d = g + .5 + ( h - .5 ) * .62 - fc; float dd = dot( d, d );
            if ( dd < d1 ) { d2 = d1; d1 = dd; hp = h.x; } else if ( dd < d2 ) d2 = dd;
          }
          float fente = ( 1. - smoothstep( .0, .035 + hp * .05, sqrt( d2 ) - sqrt( d1 ) + ( tB.r - .12 ) * .22 ) ) * ( 1. - smoothstep( 16., 44., length( vViewPosition ) ) );
          alb = mix( alb, vec3( dot( alb, vec3( .4, .45, .15 ) ) ) * vec3( 1.12, 1.04, .86 ) * ( .92 + hp * .16 ), crou * .6 ) * ( 1. - crou * fente * .42 );
        }
        #else
        alb *= 1. + fort * ( sin( raie ) * .34 + sin( raie + 1.6 ) * .16 - .06 );
        #endif
        diffuseColor.rgb *= alb;`);
      };
    }
    if (pays) { // décor lointain : la teinte des champs et l'ombre des arbres viennent d'une carte
      const base = m.onBeforeCompile;
      m.onBeforeCompile = sh => { base(sh); sh.uniforms.uMassif = pays.massif; sh.vertexShader = 'varying vec2 vPays; uniform float uPays; attribute float aMassif; uniform float uMassif;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize( mix( objectNormal, vec3( 0., 1., 0. ), ( 1. - uMassif ) * min( 1., aMassif * .6 ) ) );').replace('vSol = aSol;', 'vSol = aSol; transformed.y -= aMassif * ( 1. - uMassif ); vSol.y *= mix( 1., uMassif, min( 1., aMassif * .3 ) ); vPays = ( position.xz + uPays ) / ( 2. * uPays );'); sh.fragmentShader = 'uniform sampler2D tPays; varying vec2 vPays;\n' + sh.fragmentShader.replace('diffuseColor.rgb *= alb;', 'alb = mix( alb, mix( mapTexelToLinear( texture2D( map, vUv, 7. ) ).rgb * 1.2, mapTexelToLinear( texture2D( tRoche, vUv, 7. ) ).rgb * 1.55, kr ), smoothstep( 22., 75., length( vViewPosition ) ) * .85 ); vec3 tp = texture2D( tPays, vPays ).rgb; diffuseColor.rgb *= alb * mix( tp * 4., vec3( 1. ), kr );').replace('diffuseColor.rgb *= vSaiT;', 'diffuseColor.rgb *= mix( vSaiT, vec3( 1. ), smoothstep( .36, .6, tp.b ) );' /* le sable des dunes ne change pas de couleur */); };
    }
    m.customProgramCacheKey = () => pays ? 'solPays' : 'solSylve';
    return m;
  }

  // simple : silhouette pour les ombres, le reflet et la qualité basse (deux à trois fois moins de triangles)
  function creerRocher(simple) {
    const g = new T.SphereGeometry(1, simple ? 7 : 10, simple ? 4 : 6).rotateX(Math.PI / 2).rotateY(.7), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = .72 + fbm2(x * 1.3 + y * .9 + 4, z * 1.3 - y * .7 + 2, 3) * .6 + (fbm2(x * 4 + 1, z * 4 + y * 3, 2) - .5) * .12;
      p.setXYZ(i, x * k, Math.max(y * k * .7, -.35), z * k);
    }
    g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5);
    return g;
  }
  let gRocher = null, gRocherS = null, mSol = null, mRoche = null;
  let solUses = 0; // nombre de terrains dont un milieu au moins est usé : le matériau du sol, partagé, ne passe à sa variante « USURE » que s'il y en a
  // bruit des plages d'usure : le sol, l'herbe et les plantes lisent le même, les plages se superposent
  const plage = (x, z) => clamp((fbm2(x * .55 + 31, z * .55 + 7, 3) - .25) * 2, 0, 1);
  // usure locale d'un point : v = usure du milieu, pl = bruit du lieu ; la moyenne suit v, les plages s'en écartent d'un quart
  const usLocale = (v, pl) => v <= 0 ? 0 : v >= 1 ? 1 : clamp(v * 1.5 - pl * .5, 0, 1);

  G.terrain = {
    materiauSol, plage, usLocale,
    // o : { qualite, rnd } ; rnd est le générateur du monde (les rochers consomment des tirages, comme avant)
    creer(geo, o) {
      const q = o.qualite, TX = G.textures(q), ile = geo.ile, { W, DP } = geo, height = geo.height, sdBox = geo.sdBox;
      const grp = new T.Group();
      mSol = mSol || materiauSol(TX);
      if (!mRoche) { mRoche = new T.MeshStandardMaterial({ map: TX.roche, normalMap: TX.rocheN, normalScale: new T.Vector2(1.4, 1.4), roughness: .9, metalness: 0, envMapIntensity: .4 }); mRoche.color.setRGB(1.5, 1.48, 1.4); G.saisons.enneiger(mRoche, 'roche', .8); }
      gRocher = gRocher || creerRocher(); gRocherS = gRocherS || creerRocher(true);

      // ----- sol de la parcelle : grille dont les sommets extérieurs sont ramenés sur le contour -----
      // multiples de 3 : dans le reflet, on ne garde qu'une maille sur trois
      const NX = (q === 0 ? 38 : ile ? 52 : 36) * 3, NZ = (q === 0 ? 28 : ile ? 38 : 36) * 3, sx = 2 * W / NX, sz = 2 * DP / NZ;
      const nv = (NX + 1) * (NZ + 1), P = new Float32Array(nv * 3), Co = new Float32Array(nv * 3), U = new Float32Array(nv * 2), S = new Float32Array(nv * 3), dedans = new Uint8Array(nv);
      const Bi = new Uint8Array(nv), Bf = new Float32Array(nv), BL = []; // usure : milieu de chaque sommet (rang dans BL) et fondu vers le bord de la parcelle
 // deux relèvements se combinent : la montagne qui se soulève et la restauration des terres abîmées
      // sur la grande parcelle, les touffes couvrent moins le sol, surtout en qualité basse : là où il est enherbé, il prend un peu de leur vert
      const VERT = { friche: .8, prairie: 1, mare: .9, bocage: 1, ripisylve: .9 };
      const av = ile && G.avant ? G.avant(geo) : null, MTN = [], AV = [], La = new Float32Array(nv), Sa = new Float32Array(nv * 4), etat = {};
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
        let x = -W + i * sx, z = -DP + j * sz; const k = i * (NZ + 1) + j, sd = sdBox(x, z);
        if (sd > 0) { const e = .01, gx = (sdBox(x + e, z) - sdBox(x - e, z)) / (2 * e), gz = (sdBox(x, z + e) - sdBox(x, z - e)) / (2 * e); x -= gx * sd; z -= gz * sd; }
        const h = height(x, z), d = sd > 0 || !ile ? 0 : h - height(x, z, true), m = geo.matiere(x, z, h);
        if (ile && VERT[m.biome]) { const v = VERT[m.biome] * (q === 0 ? 1 : .4) * (1 - m.sol) * (1 - m.roche) * (1 - m.neige); m.c = [m.c[0] * (1 + .3 * v), m.c[1] * (1 + .55 * v), m.c[2] * (1 + .05 * v)]; }
        P[k * 3] = x; P[k * 3 + 1] = h; P[k * 3 + 2] = z; U[k * 2] = x * .42; U[k * 2 + 1] = z * .42;
        Co.set(m.c, k * 3); S[k * 3] = m.sol; S[k * 3 + 1] = m.roche; S[k * 3 + 2] = m.neige; Sa.set([G.saisons.NOMS.indexOf(m.biome), 0, m.alt, m.prise], k * 4); dedans[k] = sd < 0 ? 1 : 0;
        { let bi = BL.indexOf(m.biome); if (bi < 0) bi = BL.push(m.biome) - 1; Bi[k] = bi; Bf[k] = lisse(.3, 2.6, -sd); }
        if (Math.abs(d) > 1e-4) { const m0 = geo.matiere(x, z, h - d); m0.roche = 0; m0.neige = 0; MTN.push({ k, d, c1: m.c, c0: m0.c, s1: [m.sol, m.roche, m.neige], s0: [m0.sol, 0, 0] }); }
        if (av && sd < 0) { const b = geo.biomeAt(x, z), dh = av.dh(x, z, b), a = av.matiere(x, z, b); if (dh || a) AV.push({ k, b, dh, r: av.rang(x, z, b), c: a ? a.c : m.c, sol: a ? a.sol : m.sol, lab: a ? a.lab * a.w : 0, w: a ? a.w : 0 }); }
      }
      const Y1 = new Float32Array(nv), Co1 = Co.slice(), S1 = S.slice(); for (let k = 0; k < nv; k++) Y1[k] = P[k * 3 + 1];
      const I = [];
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
        const a = i * (NZ + 1) + j, b = a + NZ + 1, c = a + 1, d = b + 1;
        if (dedans[a] || dedans[c] || dedans[b]) I.push(a, c, b);
        if (dedans[b] || dedans[c] || dedans[d]) I.push(b, c, d);
      }
      const gT = new T.BufferGeometry();
      gT.setAttribute('position', new T.BufferAttribute(P, 3)); gT.setAttribute('color', new T.BufferAttribute(Co, 3));
      gT.setAttribute('uv', new T.BufferAttribute(U, 2)); gT.setAttribute('aSol', new T.BufferAttribute(S, 3)); gT.setAttribute('aLab', new T.BufferAttribute(La, 1)); gT.setAttribute('aSais', new T.BufferAttribute(Sa, 4));
      gT.setIndex(I); const leger0 = I.length; let estLeger = false; gT.computeVertexNormals(); gT.computeBoundingSphere(); gT.boundingSphere.radius += 7;
      const dessus = new T.Mesh(gT, mSol); dessus.receiveShadow = true; grp.add(dessus);
      // mêmes sommets, moins de triangles, pour les passes secondaires : une maille sur trois dans le reflet (couche 1), la montagne seule dans les ombres (couche 2)
      const secondaires = []; // géométries à libérer avec le terrain
      const allege = (index, couche) => { const a = new T.BufferGeometry(); for (const n in gT.attributes) a.setAttribute(n, gT.attributes[n]); a.setIndex(index); a.boundingSphere = gT.boundingSphere; const me = new T.Mesh(a, mSol); me.layers.set(couche); me.castShadow = couche === 2; me.receiveShadow = couche === 1; grp.add(me); secondaires.push(a); return me; };
      if (q > 0) {
        const IR = [], IO = [], pr = 3;
        for (let i = 0; i < NX; i += pr) for (let j = 0; j < NZ; j += pr) { const a = i * (NZ + 1) + j, b = a + pr * (NZ + 1), c = a + pr, d = b + pr; if (dedans[a] || dedans[c] || dedans[b] || dedans[d]) IR.push(a, c, b, b, c, d); }
        allege(IR, 1);
        if (ile) {
          for (let i = 0; i < I.length; i += 3) if (Math.hypot(P[I[i] * 3] - geo.MT.x, P[I[i] * 3 + 2] - geo.MT.z) < 7.5 * ECH) IO.push(I[i], I[i + 1], I[i + 2]);
          allege(IO, 2);
        }
      }

      // ----- rochers : pierriers de la montagne et de la friche, source de la rivière, blocs détachés -----
      const rnd = o.rnd, rr = (a, b) => a + (b - a) * rnd(), roches = [];
      const nR = ile ? 52 : (geo.mode === 'montagne' || geo.mode === 'friche' || geo.mode === 'mare' ? 28 : 10);
      for (let k = 0; k < nR; k++) {
        const ou = ile ? (k < 34 ? 'montagne' : 'friche') : geo.mode;
        const p = geo.lieu(rnd, ou, (x, z, h) => (ou !== 'montagne' || h > geo.hm || !ile) && h > WATER_Y - .1);
        if (!p) continue;
        const gros = ou === 'montagne', s = rr(.14, gros ? .55 : .3);
        roches.push({ x: p.x, y: p.y + s * .1, z: p.z, s, sy: rr(.6, 1), ry: rnd() * 6.28, del: ile && gros ? geo.mtDelta(p.x, p.z) : 0, mt: ile && gros });
      }
      if (ile && geo.stream) for (let i = 0; i < 5; i++) { const x = 7.6 * ECH + rr(-.8, .8), z = -4.5 * ECH + rr(-.8, .6), s = rr(.2, .42); roches.push({ x, y: height(x, z) + s * .1, z, s, sy: rr(.6, .9), ry: rnd() * 6.28, del: geo.mtDelta(x, z), mt: true }); }
      const nSol = roches.length;
      const rochers = new T.InstancedMesh(q === 0 ? gRocherS : gRocher, mRoche, roches.length), rochersS = q > 0 ? new T.InstancedMesh(gRocherS, mRoche, roches.length) : null, m4 = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), sc = new T.Vector3();
      let mtK = 1;
      const poseRoches = k => {
        let n = 0; mtK = k;
        roches.forEach(r => { eu.set(r.rx || 0, r.ry, 0); qt.setFromEuler(eu); const t = r.mt ? clamp(k * 3, 0, 1) : 1; if (t <= 0) return; m4.compose(v3.set(r.x, r.y - r.del * (1 - k), r.z), qt, sc.set(r.s * t, r.s * r.sy * t, r.s * t)); rochers.setMatrixAt(n, m4); if (rochersS) rochersS.setMatrixAt(n, m4); n++; }); // la plaine d'avant ne porte aucun rocher
        for (const m of [rochers, rochersS]) if (m) { m.count = n; m.instanceMatrix.needsUpdate = true; }
      };
      poseRoches(1); rochers.receiveShadow = true; rochers.frustumCulled = false; grp.add(rochers);
      if (rochersS) { rochersS.castShadow = true; rochersS.frustumCulled = false; rochersS.layers.set(1); rochersS.layers.enable(2); grp.add(rochersS); }

      // ----- carte de hauteur lue par l'eau (profondeur) : rouge = relief entre -1,5 et 0,25 -----
      const box = { x0: -W - 1, z0: -DP - 1, w: 2 * W + 2, d: 2 * DP + 2 }, tw = q === 0 ? 192 : 384, th = Math.round(tw * box.d / box.w), data = new Uint8Array(tw * th * 4);
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const x = box.x0 + (i + .5) / tw * box.w, z = box.z0 + (j + .5) / th * box.d, k = (j * tw + i) * 4;
        data[k] = clamp((height(x, z, ile) + 1.5) / 1.75, 0, 1) * 255; data[k + 1] = sdBox(x, z) < 0 ? 255 : 0; data[k + 2] = geo.rive(x, z) > 4.8 ? 255 : 0; data[k + 3] = 255;
      }
      const texH = new T.DataTexture(data, tw, th, T.RGBAFormat); texH.minFilter = texH.magFilter = T.LinearFilter; texH.needsUpdate = true;

      // part restaurée d'un point : le front part du chantier et gagne le bord du milieu
      const front = (f, r) => lisse(r * .72, r * .72 + .28, f);
      const ecart = (x, z) => { const b = geo.biomeAt(x, z), e = etat[b]; if (!e || e.h >= 1) return 0; const d = av.dh(x, z, b); return d ? d * (1 - front(e.h, av.rang(x, z, b))) : 0; };
      // ----- usure du sol (0 = bon, 1 = mauvais) : couleurs et matière repeintes par paliers, sans toucher au relief -----
      // CoB, SB, LaB : le sol sans usure (créés à la première usure) ; VB : sommets de chaque milieu ; Pl : bruit des plages
      const us = {}, VB = {}; let CoB = null, SB = null, LaB = null, Pl = null, usee = false;
      const PALE = [2.0, 1.76, 1.34], CROUTE = [2.9, 2.62, 2.06];
      function peindre(b) {
        const v = us[b] || 0, bi = BL.indexOf(b); if (bi < 0) return;
        let L = VB[b];
        if (!L) { let n = 0; for (let k = 0; k < nv; k++) if (Bi[k] === bi && Bf[k] > 0) n++; L = VB[b] = new Int32Array(n); n = 0; for (let k = 0; k < nv; k++) if (Bi[k] === bi && Bf[k] > 0) { L[n++] = k; Pl[k] = plage(P[k * 3], P[k * 3 + 2]); } }
        user(L, v);
      }
      function user(L, v) { // repeint les sommets de L pour une usure v
        for (let i = 0; i < L.length; i++) {
          const k = L[i], j = k * 3;
          // les plages claires gagnent de proche en proche ; la roche, la neige et le fond de l'eau changent peu
          let w = usLocale(v, Pl[k]) * Bf[k] * (1 - SB[j + 1]) * (1 - SB[j + 2]); if (Y1[k] < WATER_Y) w *= .3;
          const cr = lisse(.6, 1, w);
          const wc = Math.min(1, w * 3.2) * .94; // la teinte pâlit tôt (« moyen » se voit déjà), la croûte ne vient qu'à la fin
          for (let a = 0; a < 3; a++) Co[j + a] = CoB[j + a] + (PALE[a] + (CROUTE[a] - PALE[a]) * cr - CoB[j + a]) * wc;
          S[j] = SB[j] + (1 - SB[j]) * Math.min(1, w * 1.5); S[j + 1] = SB[j + 1]; S[j + 2] = SB[j + 2];
          La[k] = LaB[k] > 0 ? LaB[k] : -lisse(.45, .95, w);
        }
      }
      // La montagne seule monte ou descend : on ne traite que les sommets qu'elle déplace (et les normales autour), usure comprise ; le reste du sol
      // garde ses couleurs. Même résultat que relever(), sommet pour sommet.
      let toutSale = true, MO = null; // toutSale : un état a été posé sans repeindre (restaurer « net »), relever() doit passer avant
      function preparerMontagne() {
        const dm = new Uint8Array(nv), an = new Uint8Array(nv), tri = [], us0 = {}; for (const m of MTN) dm[m.k] = 1;
        for (let i = 0; i < I.length; i += 3) if (dm[I[i]] || dm[I[i + 1]] || dm[I[i + 2]]) an[I[i]] = an[I[i + 1]] = an[I[i + 2]] = 1; // normales à refaire
        for (let i = 0; i < I.length; i += 3) if (an[I[i]] || an[I[i + 1]] || an[I[i + 2]]) tri.push(I[i], I[i + 1], I[i + 2]);
        for (const m of MTN) if (Bf[m.k] > 0) (us0[BL[Bi[m.k]]] = us0[BL[Bi[m.k]]] || []).push(m.k);
        const no = []; for (let k = 0; k < nv; k++) if (an[k]) no.push(k);
        MO = { an, tri: Uint32Array.from(tri), no: Uint32Array.from(no), us: us0, av: AV.filter(v => v.mt) };
      }
      function releverMontagne() {
        if (toutSale || estLeger) { relever(); return; } if (!MO) preparerMontagne();
        poserMontagne(); for (const v of MO.av) abimer(v);
        if (CoB) {
          for (const m of MTN) { const k = m.k, j = k * 3; for (let a = 0; a < 3; a++) { CoB[j + a] = Co[j + a]; SB[j + a] = S[j + a]; } La[k] = LaB[k]; }
          for (const v of MO.av) LaB[v.k] = La[v.k] = labDe(v);
          for (const b in us) if (us[b] > 0 && MO.us[b]) { if (!VB[b]) peindre(b); else user(MO.us[b], us[b]); }
        }
        const N = gT.attributes.normal.array, t = MO.tri, an = MO.an;
        for (const k of MO.no) N[k * 3] = N[k * 3 + 1] = N[k * 3 + 2] = 0;
        for (let i = 0; i < t.length; i += 3) {
          const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
          if (an[t[i]]) { N[a] += x; N[a + 1] += y; N[a + 2] += z; } if (an[t[i + 1]]) { N[b] += x; N[b + 1] += y; N[b + 2] += z; } if (an[t[i + 2]]) { N[c] += x; N[c + 1] += y; N[c + 2] += z; }
        }
        for (const k of MO.no) { const j = k * 3, l = Math.sqrt(N[j] * N[j] + N[j + 1] * N[j + 1] + N[j + 2] * N[j + 2]) || 1; N[j] /= l; N[j + 1] /= l; N[j + 2] /= l; }
        for (const n of ['position', 'color', 'aSol', 'aLab', 'normal']) gT.attributes[n].needsUpdate = true;
        poseRoches(mtK);
      }
      function poserMontagne() {
        const kc = clamp((mtK - .35) / .65, 0, 1);
        for (const m of MTN) {
          const j = m.k * 3; P[j + 1] = Y1[m.k] - m.d * (1 - mtK);
          for (let a = 0; a < 3; a++) { Co[j + a] = m.c0[a] + (m.c1[a] - m.c0[a]) * kc; S[j + a] = m.s0[a] + (m.s1[a] - m.s0[a]) * kc; }
        }
      }
      const labDe = v => { const e = etat[v.b]; return e ? v.lab * (1 - front(e.c, v.r)) : 0; };
      function abimer(v) { // terre abîmée d'un sommet, par-dessus le sol restauré
        const e = etat[v.b], j = v.k * 3; La[v.k] = labDe(v); if (!e) return;
        if (v.dh) P[j + 1] += v.dh * (1 - front(e.h, v.r));
        const w = v.w * (1 - front(e.c, v.r)); if (w > 0) { for (let a = 0; a < 3; a++) Co[j + a] += (v.c[a] - Co[j + a]) * w; S[j] += (v.sol - S[j]) * w; }
      }
      function relever() {
        toutSale = false;
        if (CoB) { Co.set(CoB); S.set(SB); La.set(LaB); } // on repart du sol sans usure
        poserMontagne();
        for (const v of AV) { const j = v.k * 3; if (!v.mt) { P[j + 1] = Y1[v.k]; for (let a = 0; a < 3; a++) { Co[j + a] = Co1[j + a]; S[j + a] = S1[j + a]; } } abimer(v); }
        if (CoB) { CoB.set(Co); SB.set(S); LaB.set(La); for (const b in us) if (us[b] > 0) peindre(b); }
        for (const n of ['position', 'color', 'aSol', 'aLab']) gT.attributes[n].needsUpdate = true;
        gT.computeVertexNormals(); poseRoches(mtK);
      }
      { const s = new Set(MTN.map(m => m.k)); AV.forEach(v => { v.mt = s.has(v.k); }); }

      const Tn = {
        objet: grp, dessus, rochers, rochersS, texH, boite: box, mtK: 1, rochesSol: roches.slice(0, nSol), avant: av,
        // hauteur du sol pour le relief courant : montagne et terres abîmées comprises
        hauteur(x, z) { return (mtK >= 1 || !ile ? height(x, z) : height(x, z, true) + geo.mtDelta(x, z) * mtK) + (av ? ecart(x, z) : 0); },
        // hauteur de départ, avant tous travaux
        hauteurAvant(x, z) { return height(x, z, true) + (av ? av.dh(x, z, geo.biomeAt(x, z)) : 0); },
        // Restauration d'un milieu, de 0 (terre abîmée) à 1 (milieu vivant) : c = couleurs, h = relief. Renvoie vrai si le sol a changé.
        restaurer(b, c, h, net) {
          if (!av) return false; const e = etat[b] || (etat[b] = { c: 1, h: 1 }), q = v => v >= 1 ? 1 : Math.floor(v * 144) / 144; c = q(c); h = q(h);
          if (e.c === c && e.h === h) return false; e.c = c; e.h = h; if (net) toutSale = true; else relever(); return true;
        },
        relever, front,
        // le motif des cultures est lu par le sol du monde affiché seulement
        cultures(oui) { G.outils.variante(mSol, 'AGRAIRE', oui); },
        // Qualité abaissée en cours de partie : une maille sur deux dans un sens, sans changer un sommet (à peu près la finesse d'un sol créé en
        // qualité 0), et les rochers simples. Le tableau d'index est réécrit sur place, une seule fois.
        qualite(q2) {
          const bas = q2 === 0 && q > 0; if (bas === estLeger) return; estLeger = bas;
          const J = []; if (bas) for (let i = 0; i < NX; i += 2) for (let j = 0; j < NZ; j++) { const p = Math.min(2, NX - i), a = i * (NZ + 1) + j, b = a + p * (NZ + 1), c = a + 1, d = b + 1; if (dedans[a] || dedans[c] || dedans[b]) J.push(a, c, b); if (dedans[b] || dedans[c] || dedans[d]) J.push(b, c, d); }
          gT.index.array.set(bas ? J : I); gT.index.needsUpdate = true; gT.setDrawRange(0, bas ? J.length : leger0); rochers.geometry = bas ? gRocherS : gRocher;
        },
        // Usure du sol d'un milieu, de 0 (bon) à 1 (mauvais), par paliers de 1/16. Renvoie vrai si le sol a été repeint.
        // Aucun relief ni normale recalculés : seuls les attributs de couleur et de matière sont renvoyés à la carte graphique.
        usure(b, v) {
          v = Math.round(clamp(v || 0, 0, 1) * 16) / 16; if ((us[b] || 0) === v) return false;
          if (!CoB) { CoB = Co.slice(); SB = S.slice(); LaB = La.slice(); Pl = new Float32Array(nv); }
          us[b] = v; peindre(b);
          for (const n of ['color', 'aSol', 'aLab']) gT.attributes[n].needsUpdate = true;
          Tn.variante(); return true;
        },
        // choisit la variante du shader du sol ; amorce = vrai : la pose déjà, avant que l'usure ne commence (l'image ne change pas)
        variante(amorce) {
          let use = !!amorce; for (const m in us) if (us[m] > 0) use = true;
          if (use !== usee) { usee = use; solUses += use ? 1 : -1; G.outils.variante(mSol, 'USURE', solUses > 0); }
        },
        // relief de la montagne : 0 = plaine, 1 = montagne
        definirMontagne(k) { if (!ile || !MTN.length) return; Tn.mtK = mtK = k; G.saisons.uSaiMont.value = clamp((k - .35) / .65, 0, 1); releverMontagne(); },
        liberer() { gT.dispose(); secondaires.forEach(a => { a.dispose(); }); texH.dispose(); rochers.dispose(); if (rochersS) rochersS.dispose(); if (usee) { usee = false; solUses--; G.outils.variante(mSol, 'USURE', solUses > 0); } }
      };
      return Tn;
    }
  };
})();
