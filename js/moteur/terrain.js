// Sylve, moteur 3D, lot 1 : géographie, terrain et flancs rocheux.
// La géographie (relief, milieux, mare, rivière, montagne) est reprise telle quelle de l'ancien moteur ;
// le rendu (sol texturé, falaise en strates, dessous hérissé de pointes, rochers) vient de la direction A.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const { RNG, clamp, lisse, lerp, fbm2, n2, C, mixC, mulC } = G.outils;
  const WATER_Y = -.38;
  const FAR = { x: 999, z: 999 }, FARL = [[999, 999], [1000, 1000]];
  const CENTERS = { friche: [-11, 4.5], prairie: [-4, -6], mare: [-1.5, 5.2], bocage: [-6, .9], foret: [4, -6.5], ripisylve: [6, 1], montagne: [9.2, -5.6], tourbiere: [10.4, 6.2] };

  // ---------- géographie d'un monde : l'île ('ile') ou la scène d'un milieu ----------
  G.geo = function (mode) {
    let g;
    if (mode === 'ile') g = {
      mode, W: 15, DP: 11, RAD: 3.5, MT: { x: 9.2, z: -5.6 }, POND: { x: -1.5, z: 5.2 }, PEAT: { x: 10.4, z: 6.2 },
      STREAM: [[8.6, -3.2], [7.4, -1.2], [6.3, 1], [4.6, 2.8], [2.4, 4.1], [.8, 4.9]],
      PATH: [[-13, 8.6], [-9.5, 6.2], [-6.6, 3.3], [-4.7, .7], [-3.7, -1.3], [-2.2, -3.6]],
      rows: [0], hx0: -13, hx1: 1.5, walk: [-12, -1.5], clear: { x: 3.4, z: -7.9 }, peatAll: false, pond: true, stream: true, home: 34
    };
    else {
      g = { mode, W: 9, DP: 9, RAD: 9, MT: FAR, POND: FAR, PEAT: FAR, STREAM: FARL, PATH: FARL, rows: [0], hx0: -8, hx1: 8, walk: [-6.5, 6], clear: { x: 1.8, z: 2.6 }, peatAll: false, pond: false, stream: false, home: 21 };
      if (mode === 'montagne') { g.MT = { x: 0, z: -.6 }; g.home = 24; }
      if (mode === 'mare') { g.POND = { x: 0, z: .4 }; g.pond = true; }
      if (mode === 'ripisylve') { g.STREAM = [[-7.3, -4], [-4.5, -2.4], [-1.5, -.6], [2, 1.2], [4.8, 3], [7.3, 4.1]]; g.stream = true; }
      if (mode === 'tourbiere') g.peatAll = true;
      if (mode === 'bocage') { g.rows = [-4.3, 0, 4.3]; g.hx0 = -8.6; g.hx1 = 8.6; }
    }
    const { W, DP, RAD, MT, POND, PEAT, STREAM, PATH } = g, ile = mode === 'ile';
    g.ile = ile; g.WATER_Y = WATER_Y; g.CENTERS = CENTERS;
    g.hedgeZ = x => (ile ? .6 : 0) + Math.sin(x * .45) * (ile ? .7 : .5);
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
    const dPond = g.dPond = (x, z) => Math.hypot((x - POND.x) / 1.25, z - POND.z);
    g.dStream = (x, z) => dLine(STREAM, x, z); g.dPath = (x, z) => dLine(PATH, x, z);
    const height = g.height = (x, z, noMt) => {
      let h = n2(x * .35, z * .35) * .32;
      const dm = Math.hypot(x - MT.x, z - MT.z);
      if (!noMt) {
        h += (ile ? 6 : 6.6) * Math.exp(-dm * dm / 18) * (ile && G.decor ? lisse(0, 2.4, -sdBox(x, z)) : 1);
        if (dm < 5) h += (n2(x * 1.4 + 3, z * 1.4) * .55 + n2(x * 3.1, z * 2.9) * .25) * (1 - dm / 5);
      }
      h -= 1.15 * (1 - lisse(1.8, 3.4, dPond(x, z)));
      h -= .5 * (1 - lisse(.3, 1, dLine(STREAM, x, z)));
      const pk = g.peatAll ? 1 : 1 - lisse(2.4, 3.6, Math.hypot(x - PEAT.x, z - PEAT.z));
      h = h * (1 - pk) + (-.1 + n2(x * 2, z * 2) * .05) * pk;
      if (ile && G.decor) { const d = sdBox(x, z); return d > 0 ? h + G.decor.relief(x, z, d) : h; } // le sol continue au-delà de la parcelle
      return h * lisse(0, 1.6, -sdBox(x, z));
    };
    g.mtDelta = (x, z) => ile ? height(x, z) - height(x, z, true) : 0;
    const biomeAt = g.biomeAt = (x, z) => {
      if (!ile) return mode;
      if (Math.hypot(x - MT.x, z - MT.z) < 4.6) return 'montagne';
      if (Math.hypot(x - PEAT.x, z - PEAT.z) < 3.4) return 'tourbiere';
      if (dPond(x, z) < 3.7) return 'mare';
      if (dLine(STREAM, x, z) < 1.8) return 'ripisylve';
      if (x < 2 && x > -13.8 && Math.abs(z - g.hedgeZ(x)) < .9) return 'bocage';
      if (x > 1.2 && z < .5) return 'foret';
      if (x > -7.5 && z < 0) return 'prairie';
      if (x > 3 && z >= 0) return 'prairie';
      return 'friche';
    };
    // Matière du sol en un point : teinte (multiplie la texture), part de terre nue, de roche et de neige.
    g.matiere = (x, z, h) => {
      const jx = x + n2(z * 1.7, x * 1.7) * .45, jz = z + n2(x * 1.9 + 5, z * 1.9) * .45;
      const b = biomeAt(jx, jz), n = fbm2(x * .5 + 9, z * .5 + 2, 3);
      let c = [1, 1.04, .86], sol = .08, roche = 0, neige = 0;
      if (b === 'friche') { c = [1.14, 1.04, .9]; sol = lisse(.42, .66, fbm2(x * .45 + 20, z * .45 + 4, 3)) * .85 + .06; }
      else if (b === 'mare') c = [.92, 1.02, .86];
      else if (b === 'bocage') c = [.94, 1.02, .84];
      else if (b === 'foret') { c = [.80, .88, .72]; sol = .2 + lisse(.42, .66, fbm2(x * .6 + 3, z * .6 + 31, 3)) * .55; }
      else if (b === 'ripisylve') { c = [.9, 1, .84]; sol = Math.max(sol, lisse(1.1, .45, dLine(STREAM, x, z)) * .9); }
      else if (b === 'tourbiere') {
        const t = fbm2(x * 1.1 + 2, z * 1.1 + 7, 3);
        c = mixC([1.2, .98, .62], [.95, .62, .5], lisse(.4, .62, fbm2(x * .8 + 40, z * .8, 3))); sol = .3 + lisse(.46, .62, t) * .65;
        if (t > .5) c = mixC(c, [.5, .42, .36], lisse(.5, .64, t));
      } else if (b === 'montagne') {
        const e = .12, pente = Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);
        const hn = h + n2(x * 3, z * 3) * .3;
        c = h > 1.2 ? mixC([1, 1.04, .86], [1.12, 1.05, .78], lisse(1.2, 2, h)) : [.96, 1.04, .86];
        sol = h > 1 ? .2 + lisse(.7, 1.3, pente) * .5 : .08;
        roche = Math.max(lisse(2.3, 2.9, hn), h > .8 ? lisse(1.25, 1.9, pente) : 0);
        neige = lisse(4.6, 5.3, hn + fbm2(x * 1.6, z * 1.6, 3) * .9 - .45) * (1 - lisse(1.6, 2.6, pente) * .75);
        if (roche > 0) c = mixC(c, [1, 1, 1], roche);
      }
      c = mulC(c, .8 + n * .45);
      const dp = dLine(PATH, x, z); // sentier de terre battue
      if (dp < .75) { const k = lisse(.62 + n2(x * 4, z * 4) * .08, .3, dp); sol = Math.max(sol, k); c = mixC(c, [1.3, 1.2, 1.02], k); }
      if (g.pond || g.stream) {      // berges : boue humide, puis fond
        const pres = Math.min(dPond(x, z) - 3.9, dLine(STREAM, x, z) - 1.3);
        if (pres < 0) {
          const berge = 1 - lisse(WATER_Y + .02, WATER_Y + .4, h);
          if (berge > 0) { sol = Math.max(sol, berge); c = mixC(c, [.52, .47, .38], berge); }
          if (h < WATER_Y) c = mixC(c, [.30, .34, .22], lisse(0, .5, WATER_Y - h));
        }
      }
      const e = -sdBox(x, z); if (e < .5 && !(ile && G.decor)) sol = Math.max(sol, lisse(.5, .05, e) * .8);
      return { c, sol, roche, neige, biome: b };
    };
    // Tire un point libre dans un milieu (test facultatif sur x, z, h) ; même règle que spot() de l'ancien moteur.
    g.lieu = (rnd, biome, test, essais) => {
      for (let k = 0; k < (essais || 900); k++) {
        const x = lerp(-W + .8, W - .8, rnd()), z = lerp(-DP + .8, DP - .8, rnd());
        if (sdBox(x, z) > -.7 || biomeAt(x, z) !== biome) continue;
        if (dLine(PATH, x, z) < .6) continue;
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
  G.CENTERS = CENTERS; G.WATER_Y = WATER_Y;

  // ---------- matériau du sol : herbe rase, terre nue, roche et neige mélangées par sommet ----------
  function materiauSol(TX, pays) {
    const m = new T.MeshStandardMaterial({ map: TX.solHerbe, normalMap: TX.terreN, normalScale: new T.Vector2(.8, .8), vertexColors: true, roughness: .95, metalness: 0, envMapIntensity: .35 });
    m.onBeforeCompile = sh => {
      if (pays) { sh.uniforms.tPays = { value: pays.carte }; sh.uniforms.uPays = { value: pays.r }; }
      sh.uniforms.tTerre = { value: TX.terre }; sh.uniforms.tRoche = { value: TX.roche };
      sh.vertexShader = 'attribute vec3 aSol; varying vec3 vSol;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = aSol;');
      sh.fragmentShader = 'uniform sampler2D tTerre; uniform sampler2D tRoche; varying vec3 vSol;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 tA = mapTexelToLinear( texture2D( map, vUv ) ), tB = mapTexelToLinear( texture2D( tTerre, vUv * 1.37 ) ), tR = mapTexelToLinear( texture2D( tRoche, vUv * .55 ) );
        float macro = clamp( .75 + ( mapTexelToLinear( texture2D( map, vUv * .083 ) ).g - .055 ) * 7., .6, 1.4 );
        float ks = smoothstep( .3, .7, vSol.x + ( tB.r - .12 ) * 1.6 - .1 );
        vec3 alb = mix( tA.rgb * 1.2 * macro, tB.rgb * 1.15, ks );
        float kr = smoothstep( .3, .7, vSol.y + ( tR.r - .24 ) * 1.2 );
        alb = mix( alb, tR.rgb * 1.55, kr );
        diffuseColor.rgb *= alb;`).replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .60, .64, .72 ) * ( .9 + tB.g * .5 ), smoothstep( .3, .7, vSol.z + ( tR.g - .24 ) * .9 + ( mapTexelToLinear( texture2D( tRoche, vUv * .11 ) ).r - .24 ) * 1.6 ) );`);
    };
    if (pays) { // décor lointain : la teinte des champs et l'ombre des arbres viennent d'une carte
      const base = m.onBeforeCompile;
      m.onBeforeCompile = sh => { base(sh); sh.vertexShader = 'varying vec2 vPays; uniform float uPays;\n' + sh.vertexShader.replace('vSol = aSol;', 'vSol = aSol; vPays = ( position.xz + uPays ) / ( 2. * uPays );'); sh.fragmentShader = 'uniform sampler2D tPays; varying vec2 vPays;\n' + sh.fragmentShader.replace('diffuseColor.rgb *= alb;', 'alb = mix( alb, mix( mapTexelToLinear( texture2D( map, vUv, 7. ) ).rgb * 1.2, mapTexelToLinear( texture2D( tRoche, vUv, 7. ) ).rgb * 1.55, kr ), smoothstep( 22., 75., length( vViewPosition ) ) * .85 ); diffuseColor.rgb *= alb * texture2D( tPays, vPays ).rgb * 4.;'); };
    }
    m.customProgramCacheKey = () => pays ? 'solPays' : 'solSylve';
    return m;
  }

  function creerRocher() {
    const g = new T.SphereGeometry(1, 10, 6).rotateX(Math.PI / 2).rotateY(.7), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = .72 + fbm2(x * 1.3 + y * .9 + 4, z * 1.3 - y * .7 + 2, 3) * .6 + (fbm2(x * 4 + 1, z * 4 + y * 3, 2) - .5) * .12;
      p.setXYZ(i, x * k, Math.max(y * k * .7, -.35), z * k);
    }
    g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5);
    return g;
  }
  let gRocher = null, mSol = null, mFlanc = null, mRoche = null;

  G.terrain = {
    materiauSol,
    // o : { qualite, rnd } ; rnd est le générateur du monde (les rochers consomment des tirages, comme avant)
    creer(geo, o) {
      const q = o.qualite, TX = G.textures(q), ile = geo.ile, { W, DP } = geo, height = geo.height, sdBox = geo.sdBox;
      const grp = new T.Group();
      mSol = mSol || materiauSol(TX);
      mFlanc = mFlanc || new T.MeshStandardMaterial({ map: TX.roche, normalMap: TX.rocheN, normalScale: new T.Vector2(1.5, 1.5), vertexColors: true, roughness: .93, metalness: 0, envMapIntensity: .4, side: T.DoubleSide });
      if (!mRoche) { mRoche = new T.MeshStandardMaterial({ map: TX.roche, normalMap: TX.rocheN, normalScale: new T.Vector2(1.4, 1.4), roughness: .9, metalness: 0, envMapIntensity: .4 }); mRoche.color.setRGB(1.5, 1.48, 1.4); }
      gRocher = gRocher || creerRocher();

      // ----- dessus de l'île : grille dont les sommets extérieurs sont ramenés sur le contour -----
      // multiples de 3 : sous la brume et dans le reflet, on ne garde qu'une maille sur trois
      const NX = (q === 0 ? 38 : ile ? 44 : 36) * 3, NZ = (q === 0 ? 28 : ile ? 32 : 36) * 3, sx = 2 * W / NX, sz = 2 * DP / NZ;
      const nv = (NX + 1) * (NZ + 1), P = new Float32Array(nv * 3), Co = new Float32Array(nv * 3), U = new Float32Array(nv * 2), S = new Float32Array(nv * 3), dedans = new Uint8Array(nv);
      const mt = []; // sommets que le soulèvement de la montagne déplace
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
        let x = -W + i * sx, z = -DP + j * sz; const k = i * (NZ + 1) + j, sd = sdBox(x, z);
        if (sd > 0) { const e = .01, gx = (sdBox(x + e, z) - sdBox(x - e, z)) / (2 * e), gz = (sdBox(x, z + e) - sdBox(x, z - e)) / (2 * e); x -= gx * sd; z -= gz * sd; }
        const h = sd > 0 && !(ile && G.decor) ? 0 : height(x, z), d = sd > 0 || !ile ? 0 : h - height(x, z, true), m = geo.matiere(x, z, h);
        P[k * 3] = x; P[k * 3 + 1] = h; P[k * 3 + 2] = z; U[k * 2] = x * .42; U[k * 2 + 1] = z * .42;
        Co.set(m.c, k * 3); S[k * 3] = m.sol; S[k * 3 + 1] = m.roche; S[k * 3 + 2] = m.neige; dedans[k] = sd < 0 ? 1 : 0;
        if (Math.abs(d) > 1e-4) { const m0 = geo.matiere(x, z, h - d); m0.roche = 0; m0.neige = 0; mt.push({ k, y1: h, d, c1: m.c, c0: m0.c, s1: [m.sol, m.roche, m.neige], s0: [m0.sol, 0, 0] }); }
      }
      const I = [];
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
        const a = i * (NZ + 1) + j, b = a + NZ + 1, c = a + 1, d = b + 1;
        if (dedans[a] || dedans[c] || dedans[b]) I.push(a, c, b);
        if (dedans[b] || dedans[c] || dedans[d]) I.push(b, c, d);
      }
      const gT = new T.BufferGeometry();
      gT.setAttribute('position', new T.BufferAttribute(P, 3)); gT.setAttribute('color', new T.BufferAttribute(Co, 3));
      gT.setAttribute('uv', new T.BufferAttribute(U, 2)); gT.setAttribute('aSol', new T.BufferAttribute(S, 3));
      gT.setIndex(I); gT.computeVertexNormals(); gT.computeBoundingSphere(); gT.boundingSphere.radius += 7;
      const dessus = new T.Mesh(gT, mSol); dessus.receiveShadow = true; grp.add(dessus);
      // mêmes sommets, moins de triangles, pour les passes secondaires : une maille sur trois dans le reflet (couche 1), la montagne seule dans les ombres (couche 2)
      const allege = (index, couche) => { const a = new T.BufferGeometry(); for (const n in gT.attributes) a.setAttribute(n, gT.attributes[n]); a.setIndex(index); a.boundingSphere = gT.boundingSphere; const me = new T.Mesh(a, mSol); me.layers.set(couche); me.castShadow = couche === 2; me.receiveShadow = couche === 1; grp.add(me); return me; };
      if (q > 0) {
        const IR = [], IO = [], pr = 3;
        for (let i = 0; i < NX; i += pr) for (let j = 0; j < NZ; j += pr) { const a = i * (NZ + 1) + j, b = a + pr * (NZ + 1), c = a + pr, d = b + pr; if (dedans[a] || dedans[c] || dedans[b] || dedans[d]) IR.push(a, c, b, b, c, d); }
        allege(IR, 1);
        if (ile) {
          for (let i = 0; i < I.length; i += 3) if (Math.hypot(P[I[i] * 3] - geo.MT.x, P[I[i] * 3 + 2] - geo.MT.z) < 7.5) IO.push(I[i], I[i + 1], I[i + 2]);
          allege(IO, 2);
        }
      }

      // ----- flanc : collerette sous le bord, falaise en strates, dessous hérissé de pointes -----
      const NS = q === 0 ? 108 : 156, NF = q === 0 ? 30 : 60, bp = geo.contour(NS);
      const fP = [], fC = [], fU = [], fI = [];
      const terre = C('#644e36'), terre2 = C('#86694a'), r1 = C('#a39a88'), r2 = C('#7f7667'), r3 = C('#5f594f'), herbe = C('#46522a'), mousse = C('#5d6a32');
      for (let i = -1; i <= NF; i++) for (let j = 0; j <= NS; j++) {
        const p = bp[j % NS], ex = p.x, ez = p.y, t = Math.max(i, 0) / NF, tf = .42;
        // bruit continu le long du contour : on échantillonne avec la position, pas avec l'angle
        const nf = (f, yv, oc) => .5 + (fbm2(ex * f + 13.1, yv, oc) + fbm2(ez * f + 31.7, yv + 5.3, oc) - 1) * .7;
        let k, y;
        if (i < 0) { k = .96; y = -.1; }
        else if (t < tf) {
          const uu = t / tf; y = -.015 - uu * 3.5; // le bord passe juste sous le sol, qui le recouvre
          k = 1 + .012 * Math.sin(uu * 3.14) - .11 * Math.pow(uu, 1.5) + (nf(1.05, y * 1.1, 4) - .5) * .09 * lisse(0, .12, uu) + Math.sin(y * 4.3 + nf(.45, y * .4, 3) * 9) * .012 * lisse(0, .2, uu);
          const st = (((y * .8 + nf(.3, y * .3 + 5, 2) * 1.8) % 1) + 1) % 1; // strates en gradins
          k += (lisse(0, .5, st) * (1 - st) * .075 - .018) * lisse(.08, .3, uu) + (nf(2.8, y * .25 + 2, 2) - .5) * .035 * lisse(.1, .4, uu);
        } else {
          const uu = (t - tf) / (1 - tf); k = .89 * (1 - Math.pow(uu, 1.25));
          const px = ex * k, pz = ez * k;
          const lobe = Math.pow(fbm2(px * .23 + 30, pz * .23 + 11, 4), 1.6) * 2.4, cuve = Math.pow(1 - Math.pow(k / .89, 2), .62);
          y = -3.5 - cuve * (1.9 + 4.4 * lobe) - uu * .4;
          k += (nf(.8, uu * 5 + 7, 3) - .5) * .05 * (1 - uu);
        }
        fP.push(ex * k, y, ez * k); fU.push(j / NS * 40, y * .5);
        const dy = -y, n = nf(.7, y * .8 + 3, 3);
        let c = dy < .09 ? herbe : dy < .75 + n * .5 ? mixC(terre, terre2, n) : mixC(r1, r2, lisse(.3, .7, nf(.22, y * 2.2, 3)));
        if (dy > 3.4) c = mixC(c, r3, lisse(3.4, 7, dy) * .7);
        if (dy > .7 && dy < 3 && nf(1.2, y * 2 + 1, 3) > .62) c = mixC(c, mousse, .55);
        const kc = dy < .09 ? 1.9 : dy < .75 + n * .5 ? 2.1 : 3.1 * (.82 + .36 * nf(.17, y * 3.1, 2));
        fC.push(c[0] * kc, c[1] * kc, c[2] * kc);
      }
      const rg = NF + 2;
      for (let i = 0; i < rg - 1; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + 1, c = a + NS + 1, d = c + 1; fI.push(a, b, c, b, d, c); }
      const gF = new T.BufferGeometry();
      gF.setAttribute('position', new T.Float32BufferAttribute(fP, 3)); gF.setAttribute('color', new T.Float32BufferAttribute(fC, 3)); gF.setAttribute('uv', new T.Float32BufferAttribute(fU, 2));
      gF.setIndex(fI); gF.computeVertexNormals();
      const N = gF.attributes.normal; // raccord des normales sur la couture
      for (let i = 0; i < rg; i++) { const a = i * (NS + 1), b = a + NS, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
      const flanc = new T.Mesh(gF, mFlanc); flanc.receiveShadow = false; flanc.castShadow = false; if (!(ile && G.decor)) grp.add(flanc); // pas d'ombre reçue : le bord du sol y dessinerait des rayures

      // ----- rochers : pierriers de la montagne et de la friche, source de la rivière, blocs détachés -----
      const rnd = o.rnd, rr = (a, b) => a + (b - a) * rnd(), roches = [];
      const nR = ile ? 38 : (geo.mode === 'montagne' || geo.mode === 'friche' || geo.mode === 'mare' ? 28 : 10);
      for (let k = 0; k < nR; k++) {
        const ou = ile ? (k < 26 ? 'montagne' : 'friche') : geo.mode;
        const p = geo.lieu(rnd, ou, (x, z, h) => (ou !== 'montagne' || h > 1 || !ile) && h > WATER_Y - .1);
        if (!p) continue;
        const gros = ou === 'montagne', s = rr(.14, gros ? .55 : .3);
        roches.push({ x: p.x, y: p.y + s * .1, z: p.z, s, sy: rr(.6, 1), ry: rnd() * 6.28, del: ile && gros ? geo.mtDelta(p.x, p.z) : 0 });
      }
      if (ile && geo.stream) for (let i = 0; i < 5; i++) { const x = 8.6 + rr(-.6, .6), z = -3.4 + rr(-.6, .4), s = rr(.2, .42); roches.push({ x, y: height(x, z) + s * .1, z, s, sy: rr(.6, .9), ry: rnd() * 6.28, del: geo.mtDelta(x, z) }); }
      const nSol = roches.length;
      if (!(ile && G.decor)) [[-1.14, -4.5, .25, .8], [1.06, -7.5, .75, .55], [-1.0, -8, .68, .35]].forEach((b, i) => roches.push({ x: b[0] * W, y: b[1], z: b[2] * DP, s: b[3] * (ile ? 1 : .7), sy: 1.5, ry: i, rx: .4 * i, del: 0 }));
      const rochers = new T.InstancedMesh(gRocher, mRoche, roches.length), m4 = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), sc = new T.Vector3();
      let cachee = null, mtK = 1;
      const poseRoches = k => {
        let n = 0; mtK = k;
        roches.forEach(r => { if (cachee && cachee(r.x, r.z)) return; eu.set(r.rx || 0, r.ry, 0); qt.setFromEuler(eu); m4.compose(v3.set(r.x, r.y - r.del * (1 - k), r.z), qt, sc.set(r.s, r.s * r.sy, r.s)); rochers.setMatrixAt(n++, m4); });
        rochers.count = n; rochers.instanceMatrix.needsUpdate = true;
      };
      poseRoches(1); rochers.castShadow = true; rochers.receiveShadow = true; rochers.frustumCulled = false; rochers.layers.enable(1); rochers.layers.enable(2); grp.add(rochers);

      // ----- carte de hauteur lue par l'eau (profondeur) : rouge = relief entre -1,5 et 0,25 -----
      const box = { x0: -W - 1, z0: -DP - 1, w: 2 * W + 2, d: 2 * DP + 2 }, tw = q === 0 ? 192 : 384, th = Math.round(tw * box.d / box.w), data = new Uint8Array(tw * th * 4);
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const x = box.x0 + (i + .5) / tw * box.w, z = box.z0 + (j + .5) / th * box.d, k = (j * tw + i) * 4;
        data[k] = clamp((height(x, z, ile) + 1.5) / 1.75, 0, 1) * 255; data[k + 1] = sdBox(x, z) < 0 ? 255 : 0; data[k + 3] = 255;
      }
      const texH = new T.DataTexture(data, tw, th, T.RGBAFormat); texH.minFilter = texH.magFilter = T.LinearFilter; texH.needsUpdate = true;

      const Tn = {
        objet: grp, dessus, flanc, rochers, texH, boite: box, mtK: 1, rochesSol: roches.slice(0, nSol),
        // hauteur du sol pour le relief courant de la montagne
        hauteur(x, z) { return Tn.mtK >= 1 || !ile ? height(x, z) : height(x, z, true) + geo.mtDelta(x, z) * Tn.mtK; },
        // Ce que la brume cache entièrement est réduit au minimum : une maille de sol sur trois et aucun rocher.
        // couvert(x, z) dit si un point est sous une nappe pleine ; null rétablit tout.
        sousBrume(couvert) {
          cachee = couvert && ((x, z) => sdBox(x, z) < -.5 && couvert(x, z)); poseRoches(mtK);
          if (!couvert) { gT.setIndex(I); return; }
          const J = [], tri = (a, b, c) => { if (dedans[a] || dedans[b] || dedans[c]) J.push(a, b, c); };
          for (let i = 0; i < NX; i += 3) for (let j = 0; j < NZ; j += 3) {
            const x = -W + (i + 1.5) * sx, z = -DP + (j + 1.5) * sz, ex = 1.5 * sx, ez = 1.5 * sz, v = NZ + 1;
            if (sdBox(x, z) < -.9 && couvert(x, z) && couvert(x - ex, z - ez) && couvert(x + ex, z - ez) && couvert(x - ex, z + ez) && couvert(x + ex, z + ez)) { const a = i * v + j, b = a + 3 * v; J.push(a, a + 3, b, b, a + 3, b + 3); }
            else for (let p = i; p < i + 3; p++) for (let q = j; q < j + 3; q++) { const a = p * v + q, b = a + v; tri(a, a + 1, b); tri(b, a + 1, b + 1); }
          }
          gT.setIndex(J);
        },
        // relief de la montagne : 0 = plaine, 1 = montagne
        definirMontagne(k) {
          if (!ile || !mt.length) return;
          Tn.mtK = k; const kc = clamp((k - .35) / .65, 0, 1);
          for (let i = 0; i < mt.length; i++) {
            const m = mt[i], j = m.k * 3;
            P[j + 1] = m.y1 - m.d * (1 - k);
            for (let a = 0; a < 3; a++) { Co[j + a] = m.c0[a] + (m.c1[a] - m.c0[a]) * kc; S[j + a] = m.s0[a] + (m.s1[a] - m.s0[a]) * kc; }
          }
          gT.attributes.position.needsUpdate = true; gT.attributes.color.needsUpdate = true; gT.attributes.aSol.needsUpdate = true;
          const ix = gT.index; gT.setIndex(I); gT.computeVertexNormals(); gT.setIndex(ix); poseRoches(k);
        },
        liberer() { gT.dispose(); gF.dispose(); texH.dispose(); rochers.dispose(); }
      };
      return Tn;
    },

    // îlots lointains qui flottent autour de l'île : le décor ne laisse aucun vide
    ilots() {
      const TX = G.textures(1), rnd = RNG(51), rr = (a, b) => a + (b - a) * rnd(), n = 8;
      mRoche = mRoche || new T.MeshStandardMaterial({ map: TX.roche, roughness: .9 });
      const gB = new T.SphereGeometry(1, 12, 8), p = gB.attributes.position;
      for (let i = 0; i < p.count; i++) { // goutte de roche : plate en haut, effilée et bosselée vers le bas
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), bas = Math.max(0, -y), k = (1 - bas * .55) * (.82 + fbm2(x * 2.2 + y * 1.7, z * 2.2 - y, 3) * .42);
        p.setXYZ(i, x * k, y > 0 ? y * .1 : y * (1.5 + fbm2(x * 1.5 + 9, z * 1.5, 2) * 1.2), z * k);
      }
      gB.computeVertexNormals();
      const gH = new T.SphereGeometry(1, 12, 4, 0, 6.283, 0, 1.5708); gH.scale(.9, .16, .9); gH.translate(0, .06, 0);
      const base = new T.InstancedMesh(gB, mRoche, n), haut = new T.InstancedMesh(gH, new T.MeshStandardMaterial({ color: new T.Color('#4f7a30').convertSRGBToLinear(), roughness: 1 }), n);
      const m4 = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), L = [];
      for (let i = 0; i < n; i++) L.push({ a: i / n * 6.283 + rr(-.3, .3), r: rr(56, 92), y: rr(-16, -5), s: rr(1.8, 4.2), ph: rnd() * 6 });
      const grp = new T.Group(); grp.add(base, haut); base.frustumCulled = haut.frustumCulled = false;
      const pose = t => {
        L.forEach((o, i) => { eu.set(0, o.ph, 0); qt.setFromEuler(eu); const y = o.y + Math.sin(t * .35 + o.ph) * .5; m4.compose(new T.Vector3(Math.cos(o.a) * o.r, y, Math.sin(o.a) * o.r), qt, new T.Vector3(o.s, o.s, o.s)); base.setMatrixAt(i, m4); haut.setMatrixAt(i, m4); });
        base.instanceMatrix.needsUpdate = haut.instanceMatrix.needsUpdate = true;
      };
      pose(0);
      return { objet: grp, maj(t) { if (!G.RM) pose(t); } };
    }
  };
})();
