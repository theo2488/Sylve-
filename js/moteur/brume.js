// Sylve, moteur 3D : la mer de nuages qui cache les milieux non explorés.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G.effets) return;
  const K = G.effets, { clamp, mix, smooth, RNG, RM, SORTIE } = K;

  // =====================================================================================
  //  BRUME des milieux cachés : une mer de nuages, un seul modèle pour tous les appareils
  //  Une coque de maillage très simple enveloppe la nappe. Dans chaque pixel de la coque, le rayon du regard avance
  //  jusqu'au relief des nuages (carte des milieux + texture de volutes), puis la lumière du soleil est calculée au point touché.
  //  Rien d'autre n'est requis : ni cible flottante, ni texture de profondeur, ni texture 3D. Même image sur téléphone et sur ordinateur,
  //  seul le nombre de pas change. La profondeur du point touché est écrite : plantes, panneaux et reliefs percent la nappe au bon endroit.
  // =====================================================================================
  const EPAIS = { foret: 3.5, ripisylve: 3.0, montagne: 4.8, bocage: 2.5, mare: 2.3, prairie: 2.4, tourbiere: 2.3, friche: 2.2 };
  // texture de volutes répétable : R grandes volutes, V moyennes, B fines (cellules inversées, lisses au sommet)
  let _volutes = null; K.auDepart.push(() => { _volutes = null; });
  function volutes() {
    if (_volutes) return _volutes;
    const S = 256, r = RNG(91), d = new Uint8Array(S * S * 4);
    [[[4, .62], [9, .26], [19, .12]], [[7, .62], [15, .26], [31, .12]], [[16, .6], [33, .4]]].forEach((oct, ch) => {
      const V = new Float32Array(S * S); let lo = 9, hi = -9;
      oct.forEach(([c, a]) => {
        const P = new Float32Array(c * c * 2), t = S / c; for (let i = 0; i < P.length; i++) P[i] = r();
        for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
          const fx = x / t, fy = y / t, ix = Math.floor(fx), iy = Math.floor(fy); let m = 9, m2 = 9;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (((iy + j + c) % c) * c + (ix + i + c) % c) * 2, ex = ix + i + P[q] - fx, ey = iy + j + P[q + 1] - fy, e = ex * ex + ey * ey; if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; }
          // minimum adouci : les creux entre deux volutes ne sont pas coupés au couteau
          const e1 = Math.sqrt(m), e2 = Math.sqrt(m2), h = clamp(.5 + (e2 - e1) / .5, 0, 1), e = mix(e2, e1, h) - .25 * h * (1 - h);
          V[k] += a * (1 - clamp(e, 0, 1.1) * clamp(e, 0, 1.1));
        }
      });
      for (let i = 0; i < V.length; i++) { lo = Math.min(lo, V[i]); hi = Math.max(hi, V[i]); }
      for (let i = 0; i < V.length; i++) d[i * 4 + ch] = (V[i] - lo) / (hi - lo) * 255;
    });
    for (let i = 0; i < S * S; i++) d[i * 4 + 3] = 255;
    const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; // sans mipmaps : lue dans une boucle, où les dérivées ne sont pas fiables
    return (_volutes = t);
  }
  function brume(o) {
    const zones = o.zones || {}, sol = o.hauteurSol || (() => 0), geo = o.geo, noms = Object.keys(zones).slice(0, 8), nb = noms.length;
    // ----- carte des milieux : R présence, V sol, B épaisseur, A levée -----
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const D = [];
    noms.forEach((nom, b) => zones[nom].forEach(d => { D.push([d.x, d.z, d.r, b]); x0 = Math.min(x0, d.x - d.r); x1 = Math.max(x1, d.x + d.r); z0 = Math.min(z0, d.z - d.r); z1 = Math.max(z1, d.z + d.r); }));
    if (!D.length) { x0 = z0 = -1; x1 = z1 = 1; }
    x0 -= 2; x1 += 2; z0 -= 2; z1 += 2;
    const LX = x1 - x0, LZ = z1 - z0, TW = 128, TH = Math.max(8, Math.round(TW * LZ / LX)), nT = TW * TH, W = noms.map(() => new Float32Array(nT)), carte = new Uint8Array(nT * 4), ep = new Float32Array(nT).fill(2.3), hs = new Float32Array(nT), PX = new Float32Array(nT), PZ = new Float32Array(nT);
    for (let j = 0, k = 0; j < TH; j++) for (let i = 0; i < TW; i++, k++) {
      const x = PX[k] = x0 + (i + .5) / TW * LX, z = PZ[k] = z0 + (j + .5) / TH * LZ; let m = 1e9, b = -1;
      for (let q = 0; q < D.length; q++) { const e = Math.hypot(x - D[q][0], z - D[q][1]) - D[q][2]; if (e < m) { m = e; b = D[q][3]; } }
      if (m < .7) W[b][k] = 1;                          // la nappe déborde un peu du bord de l'île
      if (b >= 0) ep[k] = EPAIS[noms[b]] || o.epaisseur || 2.3;
      const sd = geo && geo.sdBox && !G.decor ? geo.sdBox(x, z) : -1; // hors de l'île, elle coule le long de la falaise
      hs[k] = sd > 0 ? -sd * 1.3 : geo && geo.height ? Math.max(geo.height(x, z, true), -.38) : sol(x, z);
    }
    const tmp = new Float32Array(nT);
    function flouter(A, n) { // flou en deux sens, pour des lisières douces
      for (let p = 0; p < 2; p++) {
        for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { let s = 0; for (let d = -n; d <= n; d++) s += A[j * TW + clamp(i + d, 0, TW - 1)]; tmp[j * TW + i] = s / (2 * n + 1); }
        for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { let s = 0; for (let d = -n; d <= n; d++) s += tmp[clamp(j + d, 0, TH - 1) * TW + i]; A[j * TW + i] = s / (2 * n + 1); }
      }
    }
    W.forEach(A => flouter(A, 3)); flouter(ep, 5); flouter(hs, 1);
    for (let k = 0; k < nT; k++) { carte[k * 4 + 1] = clamp((hs[k] + 3) / 5, 0, 1) * 255; carte[k * 4 + 2] = clamp(ep[k] / 6, 0, 1) * 255; }
    const tZ = new T.DataTexture(carte, TW, TH, T.RGBAFormat); tZ.minFilter = tZ.magFilter = T.LinearFilter; tZ.generateMipmaps = false;

    // ----- coque : une grille lâche posée juste au-dessus du plus haut des volutes -----
    const GX = 64, GZ = Math.max(4, Math.round(GX * LZ / LX)), nG = (GX + 1) * (GZ + 1), pos = new Float32Array(nG * 3), idx = [];
    for (let j = 0, k = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++, k++) { pos[k * 3] = x0 + i / GX * LX; pos[k * 3 + 2] = z0 + j / GZ * LZ; }
    const texel = (x, z) => clamp(Math.round((z - z0) / LZ * TH - .5), 0, TH - 1) * TW + clamp(Math.round((x - x0) / LX * TW - .5), 0, TW - 1);
    const g = new T.BufferGeometry(), aP = new T.BufferAttribute(pos, 3); aP.setUsage(T.DynamicDrawUsage); g.setAttribute('position', aP);
    const dome = m => { const t = smooth(0, .92, m); return t * (1.6 - .6 * t); };
    const sommet = k => hs[k] + ep[k] * dome(Math.min(1, carte[k * 4] / 255 + .1)) + carte[k * 4 + 3] / 255 * 1.6; // enveloppe de haut() dans le shader
    function envelopper() {
      const pl = new Uint8Array(nG);
      for (let k = 0; k < nG; k++) {
        const x = pos[k * 3], z = pos[k * 3 + 2]; let h = -9, p = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = texel(x + di * LX / GX * .8, z + dj * LZ / GZ * .8); if (carte[q * 4] > 2) p = 1; h = Math.max(h, sommet(q)); }
        pl[k] = p; pos[k * 3 + 1] = p ? h + .12 : hs[texel(x, z)] - .3;
      }
      idx.length = 0;
      for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, c = a + GX + 1; if (pl[a] || pl[a + 1] || pl[c] || pl[c + 1]) idx.push(a, c, a + 1, a + 1, c, c + 1); }
      aP.needsUpdate = true; g.setIndex(idx);
    }
    const op = noms.map(() => 1), cible = noms.map(() => 1), clair = noms.map(() => ({ x: 0, z: 0, r: 0, v: 0 }));
    let sale = true;
    function composer() {
      sale = false;
      for (let k = 0; k < nT; k++) {
        let p = 0, l = 0;
        for (let b = 0; b < nb; b++) {
          const w = W[b][k]; if (!w) continue; let a = op[b]; const c = clair[b];
          if (c.v > .01) a *= smooth(c.v * .62, c.v * 1.05 + .5, Math.hypot(PX[k] - c.x, PZ[k] - c.z));
          p += w * a; l += w * (1 - op[b]);
        }
        carte[k * 4] = clamp(p, 0, 1) * 255; carte[k * 4 + 3] = clamp(l, 0, 1) * 255;
      }
      tZ.needsUpdate = true; envelopper();
    }
    composer();

    const U = { uT: { value: 0 }, tZ: { value: tZ }, tV: { value: volutes() }, uB: { value: new T.Vector4(x0, z0, LX, LZ) }, uOrig: { value: new T.Vector3() }, uDedans: { value: 0 }, uPV: { value: new T.Matrix4() }, uSoleilDir: G.u.uSoleilDir, uSoleilCouleur: G.u.uSoleilCouleur, uNuit: G.u.uNuit, uVent: G.u.uVent };
    const m = new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: true, side: T.FrontSide,
      // l'alpha de l'image reçoit la part de scène encore visible (lue par la composition finale)
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, extensions: { fragDepth: true },
      defines: { ECH: (o.echelle || 1).toFixed(3), DET: (o.echelle ? o.echelle * 1.3 : 1).toFixed(3), PAS: K.q === 2 ? 34 : K.q === 1 ? 28 : 22, OMBRES: K.q === 2 ? 3 : 2, PMIN: K.q === 2 ? '.09' : K.q === 1 ? '.11' : '.14' },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: [
        'precision highp float; precision highp sampler2D;',
        'varying vec3 vW; uniform float uT; uniform sampler2D tZ; uniform sampler2D tV; uniform vec4 uB; uniform vec3 uOrig; uniform float uDedans; uniform mat4 uPV;',
        'uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; uniform vec2 uVent;',
        // relief des nuages en un point : renvoie la hauteur ; z reçoit la carte, n les volutes
        'float haut(vec2 q, out vec4 z, out vec2 n){',
        '  z = texture2D(tZ, (q - uB.xy) / uB.zw); vec2 v = uVent * uT * .004;',
        '  n = vec2(texture2D(tV, q * .058 * ECH + v).r, texture2D(tV, q * .087 * ECH - v * 1.7 + .37).g);',
        '  z.r = clamp(z.r + (n.y - .5) * z.r * (1. - z.r) * 1.1, 0., 1.);', // lisière festonnée
        '  float t = smoothstep(0., .92, z.r); t *= 1.6 - .6 * t;',
        '  return z.g * 5. - 3. + z.b * 6. * t * (.10 + .52 * n.x + .36 * n.y) + z.a * 1.5; }',
        // détail fin en volume, tiré de la même texture par trois coupes
        'float detail(vec3 p){ vec2 v = uVent * uT * .006; return .40 * texture2D(tV, p.xz * .15 * DET + v).b + .30 * texture2D(tV, p.xy * .15 * DET + vec2(v.x, .31)).b + .30 * texture2D(tV, p.zy * .15 * DET + vec2(v.y, .67)).b; }',
        'void main(){',
        '  vec3 rd = normalize(vW - cameraPosition), ro = cameraPosition - uOrig; float t = uDedans > .5 ? .4 : distance(vW, cameraPosition);',
        '  float mu = dot(rd, uSoleilDir), T = 1., pf = 0.; vec3 L = vec3(0.); vec4 z, zz; vec2 n, nn;',
        '  float dp = 0., tc = -1., dern = 9.; t += fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * PMIN;',
        '  for (int i = 0; i < PAS; i++){',
        '    vec3 p = ro + rd * t; float h = haut(p.xz, z, n), d = p.y - h, sol = z.g * 5. - 3., pas = max(d * .85 - .10, (PMIN + .003 * t) * (1. + float(i) * .04)); dern = d;',
        '    if (p.y < sol - .25 || p.x < uB.x || p.z < uB.y || p.x > uB.x + uB.z || p.z > uB.y + uB.w) break;',
        '    if (d < .30 && z.r > .012){',
        '      float f = detail(p), mou = .34 + .010 * t, dens = clamp((.16 - d - (1. - f) * .62) / mou + .35, 0., 1.);',
        // pied : la matière s'amincit au ras du sol, sans arête
        '      dens *= mix(smoothstep(-.12, .40, p.y - sol + f * .25), 1., smoothstep(.45, .8, z.r)) * smoothstep(-2.0, -.6, sol + (f - .5) * .8);', // la coulée s'évapore le long de la falaise
        // lisière et levée : la nappe s'effiloche par petites volutes, sans bord net
        '      dens *= smoothstep(.0, .30, z.r + (f - .5) * .20) * (1. - smoothstep(-.3, .2, z.a * 1.5 - .2 - (n.y * .4 + f * .6)));',
        '      if (dens > .004){',
        '        float a = 1. - exp(-(dens + dp) * .5 * pas * 6.), so = 1.; if (tc < 0. && a > .10) tc = t; vec3 ps = vec3(p.x, mix(p.y, h, .40) - .10, p.z);',
        '        for (int k = 1; k <= OMBRES; k++){ float s = .30 * float(k * k); vec3 q = ps + uSoleilDir * s; so = min(so, 1. - clamp((haut(q.xz, zz, nn) - q.y + .12) / (.42 + s * .5), 0., 1.)); }',
        '        float creux = clamp((h - sol) / (z.b * 6. + .01) * 1.15 - .12 + (f - .5) * .5 - clamp(-d, 0., 1.) * .2, 0., 1.);',
        '        vec3 ciel = mix(vec3(.150, .185, .335), vec3(.40, .44, .60), creux), jour = ciel + uSoleilCouleur * vec3(1.06, .82, .54) * so * (.24 + .54 * creux) + vec3(.30, .15, .05) * (1. - so) * creux * .5;',
        '        jour += uSoleilCouleur * vec3(1., .86, .62) * pow(clamp(mu * .5 + .5, 0., 1.), 5.) * (1. - dens) * .5;',
        '        vec3 nuit = vec3(.022, .036, .078) * (.6 + creux) + vec3(.12, .155, .26) * so * (.35 + .65 * creux);',
        '        L += T * a * mix(jour, nuit, uNuit); pf += T * a; T *= 1. - a; if (T < .03){ T = 0.; break; }',
        '      } dp = dens; } else dp = 0.;',
        '    t += pas; }',
        // pas épuisés à l'intérieur de la nappe : elle reste pleine, jamais trouée
        '  if (z.r > .62 && dern < .6 && z.g > .5){ if (pf < .05){ L = mix(vec3(.62, .60, .66), vec3(.07, .09, .16), uNuit) * .5; pf = .5; } T *= smoothstep(.1, .6, dern); }',
        '  float a = 1. - T; if (tc < 0.) tc = t; a *= smoothstep(.8, 4.5, t); if (a < .012) discard;',
        '  vec3 col = L / max(pf, .001);',
        '   a = min(1., a * 1.04);',
        '  vec4 c = uPV * vec4(ro + rd * max(.2, tc - .30) + uOrig, 1.); float pr = clamp(c.z / c.w * .5 + .5, 0., 1.);',
        '  #if __VERSION__ >= 300',
        '    gl_FragDepth = min(pr, .99999);',
        '  #elif defined(GL_EXT_frag_depth)',
        '    gl_FragDepthEXT = min(pr, .99999);',
        '  #endif',
        '  gl_FragColor = vec4(col, a);', SORTIE, '}'].join('\n')
    });
    const objet = new T.Mesh(g, m); objet.frustumCulled = false; objet.renderOrder = 6; objet.name = 'effets:brume';
    // juste avant la nappe, l'alpha de toute l'image est remis à 1 (l'herbe et les feuillages y laissent des valeurs partielles)
    const ardoise = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0., 0., 0., 1.); }' }));
    ardoise.frustumCulled = false; ardoise.renderOrder = 5.9; objet.add(ardoise);
    const _c = new T.Vector3();
    let prof = null;
    objet.onBeforeRender = (rd, sc, camera) => {
      // sans écriture de profondeur (très vieux téléphones), la coque est avancée un peu vers l'œil pour ne pas s'emmêler avec le sol
      if (prof === null) { prof = rd.capabilities.isWebGL2 || !!rd.extensions.get('EXT_frag_depth'); if (!prof) { m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -600; } }
      U.uOrig.value.setFromMatrixPosition(objet.matrixWorld); U.uPV.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _c.setFromMatrixPosition(camera.matrixWorld).sub(U.uOrig.value);
      const q = _c.x > x0 && _c.x < x1 && _c.z > z0 && _c.z < z1 ? texel(_c.x, _c.z) : -1;
      U.uDedans.value = q >= 0 && carte[q * 4] > 2 && _c.y < sommet(q) + .5 ? 1 : 0;
      m.side = U.uDedans.value ? T.BackSide : T.FrontSide; // une seule peau par rayon : aucune facette ne se superpose
    };
    let actif = true;
    return {
      objet, milieux: noms, carte: tZ, boite: U.uB.value, actif: () => actif,
      // vrai si le point est sous une nappe pleine : le moteur n'y dessine que le strict minimum
      couvert(x, z) { const i = Math.round((x - x0) / LX * TW - .5), j = Math.round((z - z0) / LZ * TH - .5); return i >= 0 && j >= 0 && i < TW && j < TH && carte[(j * TW + i) * 4] > 232; },
      // nombre de pas selon le niveau de qualité
      qualite(q) { const p = [22, 28, 34][q]; if (m.defines.PAS !== p) { m.defines.PAS = p; m.defines.OMBRES = q === 2 ? 3 : 2; m.defines.PMIN = ['.14', '.11', '.09'][q]; m.needsUpdate = true; } },
      // a : 1 = nappe pleine, 0 = dissipée. La transition est adoucie ici ; immediat = true pour poser l'état d'un coup.
      opacite(biome, a, immediat) { const i = noms.indexOf(biome); if (i < 0) return; cible[i] = clamp(a, 0, 1); if (a > .5) clair[i].fin = false; if ((immediat || RM()) && op[i] !== cible[i]) { op[i] = cible[i]; sale = true; } },
      // rayon 0 (ou absent) referme la clairière
      clairiere(biome, x, z, rayon, immediat) {
        const i = noms.indexOf(biome); if (i < 0) return; const c = clair[i]; if (c.fin) return; c.r = rayon || 0; if (c.r > 0) { c.x = x; c.z = z; }
        if ((immediat || RM()) && c.v !== c.r) { c.v = c.r; sale = true; }
      },
      // fin de chantier : la clairière s'élargit d'elle-même jusqu'aux lisières pendant que la nappe monte
      dissiper(biome, x, z) { const i = noms.indexOf(biome); if (i < 0) return; const c = clair[i]; c.x = x; c.z = z; c.r = 13; c.fin = true; },
      maj(t, dt) {
        actif = false;
        for (let i = 0; i < nb; i++) {
          // vitesse bornée : une consigne brutale (1 -> 0) donne quand même une levée de deux à trois secondes
          const e = cible[i] - op[i]; if (e) { op[i] = RM() || Math.abs(e) < .002 ? cible[i] : op[i] + clamp(e, -dt * .42, dt * .42); sale = true; }
          const c = clair[i], f = c.r - c.v; if (c.fin && op[i] === 0) { c.fin = false; c.r = c.v = 0; } else if (f) { c.v = RM() || Math.abs(f) < .01 ? c.r : c.v + f * Math.min(1, dt * 2.2); sale = true; }
          if (op[i] > .002) actif = true;
        }
        if (sale) composer();
        objet.visible = actif;
        if (!RM()) U.uT.value += dt;
      }
    };
  }

  K.brume = brume;
})();
