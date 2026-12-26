// Sylve, moteur 3D : les mises en scène, outils communs et façade.
// Les effets eux-mêmes sont dans chantiers.js, orogenese.js et ambiance.js, chargés après ce fichier.
// Expose window.SylveEffets = { init, chantier, orogenese, ambiance }.
(function () {
  'use strict';
  const T = window.THREE, S = window.SylveGfx;
  if (!T || !S || !S.outils) return;
  let Q = 2, RMF = false;
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let RMS = !!(mq && mq.matches);
  if (mq && mq.addEventListener) mq.addEventListener('change', e => { RMS = e.matches; });
  const RM = () => RMS || RMF;

  // ---------- outils ----------
  const PI = Math.PI, TAU = PI * 2;
  const { RNG, clamp, lisse: smooth, lerp: mix, easeIO, C, mixC, h3, toile, peinte: texture } = S.outils;
  const easeBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // bruit de valeur 3D partagé par les shaders (poussière, rayons)
  const BRUIT = [
    'float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }',
    'float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);',
    '  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),',
    '             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }'
  ].join('\n');
  const SORTIE = '  #include <tonemapping_fragment>\n  #include <encodings_fragment>';

  // ---------- assemblage de pièces simples en une géométrie à couleurs de sommets ----------
  function Lot() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; this.n = 0; }
  // m : [x, y, z, rx, ry, rz, sx, sy, sz] ou Matrix4 ; col : couleur ou fonction du point local
  Lot.prototype.add = function (g, col, m) {
    const M = m && m.isMatrix4 ? m : mat(m || []), NM = new T.Matrix3().getNormalMatrix(M);
    const p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, v = new T.Vector3(), fn = typeof col === 'function';
    for (let i = 0; i < p.count; i++) {
      const c = fn ? col(p.getX(i), p.getY(i), p.getZ(i)) : col;
      v.fromBufferAttribute(p, i).applyMatrix4(M); this.P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nn, i).applyMatrix3(NM).normalize(); this.N.push(v.x, v.y, v.z);
      this.U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); this.C.push(c[0], c[1], c[2]);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(this.n + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(this.n + i);
    this.n += p.count; return this;
  };
  Lot.prototype.geo = function () {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
    g.setIndex(this.I); g.computeBoundingSphere(); return g;
  };
  function mat(a) { const o = new T.Object3D(); o.position.set(a[0] || 0, a[1] || 0, a[2] || 0); o.rotation.set(a[3] || 0, a[4] || 0, a[5] || 0); o.scale.set(a[6] == null ? 1 : a[6], a[7] == null ? 1 : a[7], a[8] == null ? 1 : a[8]); o.updateMatrix(); return o.matrix; }
  const GEO = {};
  function prim() {
    if (GEO.boite) return GEO;
    const s = Q === 0 ? .6 : 1;
    GEO.boite = new T.BoxGeometry(1, 1, 1);
    GEO.cyl = new T.CylinderGeometry(1, 1, 1, Math.round(12 * s));
    GEO.cyl6 = new T.CylinderGeometry(1, 1, 1, 6);
    GEO.cone = new T.ConeGeometry(1, 1, Math.round(10 * s));
    GEO.sph = new T.SphereGeometry(1, Math.round(12 * s), Math.round(8 * s));
    GEO.ico = new T.IcosahedronGeometry(1, Q === 0 ? 1 : 2);
    GEO.touffe = new T.IcosahedronGeometry(1, Q === 0 ? 0 : 1);
    GEO.plan = new T.PlaneGeometry(1, 1);
    GEO.demi = new T.CylinderGeometry(1, 1, 1, Math.round(10 * s), 1, true, 0, PI);
    return GEO;
  }
  function maille(g, m, ombre) { const o = new T.Mesh(g, m); o.castShadow = ombre !== false; o.receiveShadow = true; return o; }

  // ---------- matériaux et textures des chantiers ----------
  const MAT = {};
  function materiaux() {
    if (MAT.obj) return MAT;
    MAT.obj = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 });
    MAT.peint = Q === 0 ? new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .1 })
      : new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, metalness: .1, clearcoat: .55, clearcoatRoughness: .3 });
    MAT.verre = new T.MeshStandardMaterial({ color: new T.Color('#31465a').convertSRGBToLinear(), roughness: .08, metalness: .55 });
    // terre : ruban aux bords fondus (alpha selon u)
    const c = toile(64, 128), x = c.getContext('2d'), r = RNG(3), im = x.createImageData(64, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {
      const u = i / 63, e = Math.min(u, 1 - u) * 2, g = .78 + r() * .22, a = smooth(0, .42, e + (r() - .5) * .16), k = (j * 64 + i) * 4;
      im.data[k] = 255 * g; im.data[k + 1] = 255 * g; im.data[k + 2] = 255 * g; im.data[k + 3] = 255 * a;
    }
    x.putImageData(im, 0, 0);
    for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(' + (r() < .5 ? '90,80,70' : '255,250,240') + ',.25)'; x.beginPath(); x.arc(8 + r() * 48, r() * 128, 1 + r() * 2.2, 0, TAU); x.fill(); }
    MAT.texTerre = texture(c); MAT.texTerre.wrapT = T.RepeatWrapping;
    // eau : même fondu des bords, surface unie à peine moirée
    const ce = toile(64, 64), xe = ce.getContext('2d'), ie = xe.createImageData(64, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const u = i / 63, e = Math.min(u, 1 - u) * 2, g = .9 + .1 * Math.sin(j * .6 + Math.sin(i * .4) * 2), k = (j * 64 + i) * 4; ie.data[k] = ie.data[k + 1] = ie.data[k + 2] = 255 * g; ie.data[k + 3] = 255 * smooth(0, .3, e); }
    xe.putImageData(ie, 0, 0); MAT.texEau = texture(ce); MAT.texEau.wrapT = T.RepeatWrapping;
    // panneau de chantier : fond jaune, bandes, pictogramme d'une bêche et d'une pousse
    const p = toile(256, 128), y = p.getContext('2d');
    y.fillStyle = '#f2b33d'; y.fillRect(0, 0, 256, 128);
    y.fillStyle = '#2b2118';
    for (let i = -2; i < 12; i++) { y.beginPath(); y.moveTo(i * 28, 128); y.lineTo(i * 28 + 14, 128); y.lineTo(i * 28 + 36, 102); y.lineTo(i * 28 + 22, 102); y.closePath(); y.fill(); }
    y.fillRect(0, 98, 256, 4); y.lineWidth = 6; y.strokeStyle = '#2b2118'; y.strokeRect(3, 3, 250, 122);
    y.lineWidth = 7; y.lineCap = 'round'; y.beginPath(); y.moveTo(84, 22); y.lineTo(84, 60); y.stroke(); y.beginPath(); y.moveTo(72, 22); y.lineTo(96, 22); y.stroke();
    y.beginPath(); y.moveTo(70, 58); y.lineTo(98, 58); y.lineTo(96, 80); y.quadraticCurveTo(84, 92, 72, 80); y.closePath(); y.fill();
    y.strokeStyle = '#2f6a2a'; y.fillStyle = '#2f6a2a'; y.lineWidth = 6; y.beginPath(); y.moveTo(166, 88); y.lineTo(166, 46); y.stroke();
    y.beginPath(); y.ellipse(150, 44, 18, 9, .5, 0, TAU); y.fill(); y.beginPath(); y.ellipse(183, 36, 18, 9, -.6, 0, TAU); y.fill();
    MAT.texPanneau = texture(p);
    MAT.panneau = new T.MeshStandardMaterial({ map: MAT.texPanneau, roughness: .6 });
    return MAT;
  }
  // front fondu : le ruban porte sa progression (aK.x) et la longueur du fondu (aK.y) ; le matériau n'affiche que ce qui est en deçà de uAv,
  // en langue arrondie (les bords sont en retard sur le milieu). Sans réglage, uAv est grand : le ruban est entier.
  function frontal(m) {
    const U = m.userData.uAv = { value: 1e3 };
    m.onBeforeCompile = sh => {
      sh.uniforms.uAv = U;
      sh.vertexShader = 'attribute vec2 aK; varying vec2 vK;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vK = aK;');
      sh.fragmentShader = 'uniform float uAv; varying vec2 vK;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  #ifdef USE_UV\n    float cF = abs( vUv.x - .5 ) * 2.;\n  #else\n    float cF = 0.;\n  #endif\n  diffuseColor.a *= smoothstep( 0., vK.y, uAv - vK.x - vK.y * cF * cF * 1.3 );');
    };
    m.customProgramCacheKey = () => 'front';
    return m;
  }
  const matTerre = hex => frontal(new T.MeshStandardMaterial({ color: new T.Color(hex).convertSRGBToLinear(), map: MAT.texTerre, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const matEau = () => frontal(new T.MeshStandardMaterial({ color: new T.Color('#4f8ba6').convertSRGBToLinear(), map: MAT.texEau, transparent: true, opacity: .92, depthWrite: false, roughness: .08, metalness: .25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));

  // courbe lissée passant par des points [x, z]
  function lisser(pts, n) {
    if (pts.length < 3) { const o = []; for (let i = 0; i <= n; i++) o.push([mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n)]); return o; }
    return new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(n).map(v => [v.x, v.z]);
  }
  // ruban drapé sur le sol le long de points [x, z] ; largeur : nombre ou fonction de k (0..1)
  // k0, k1 : progression portée par le début et la fin du ruban (0 et 1 par défaut) ; plusieurs rubans d'un même matériau
  // se suivent en se partageant une seule échelle
  function ruban(pts, largeur, sol, dy, materiau, k0, k1) {
    const P = [], U = [], I = [], A = [], n = pts.length; let L = 0;
    if (k0 == null) { k0 = 0; k1 = 1; }
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const w = (typeof largeur === 'function' ? largeur(i / (n - 1)) : largeur) / 2;
      for (let k = -1; k <= 1; k++) { const x = p[0] - tz * w * k, z = p[1] + tx * w * k; P.push(x, sol(x, z) + dy, z); U.push((k + 1) / 2, L * .8); }
    }
    for (let i = 0; i < n - 1; i++) { const a = i * 3; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    const dk = (k1 - k0) * Math.min(.3, .45 / (L || 1)); // le fondu du front couvre 0,45 unité
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) A.push(k0 + (k1 - k0) * i / (n - 1), dk);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals();
    const o = new T.Mesh(g, materiau); o.receiveShadow = true; o.renderOrder = 1; o.userData.segs = n - 1; o.userData.k0 = k0; o.userData.k1 = k1; o.userData.dk = dk;
    return o;
  }
  // ne montre que la part k (0..1) d'un ruban, depuis son début : le front avance en continu (uniforme uAv du matériau),
  // seuls les segments atteints sont dessinés. À utiliser quand le ruban est seul sur son matériau.
  function montrer(r, k) {
    const d = r.userData; k = clamp(k, 0, 1);
    const U = r.material.userData.uAv; if (U) U.value = d.k0 + k * (d.k1 - d.k0 + d.dk * 2.4);
    r.geometry.setDrawRange(0, Math.min(d.segs, Math.ceil(k * (1 + d.dk * 2.4 / (d.k1 - d.k0)) * d.segs)) * 12); r.visible = k > 0;
  }
  // même chose pour des rubans qui partagent un matériau : av est l'avance commune, sur l'échelle donnée à ruban()
  function montrerA(r, av) {
    const d = r.userData, k = clamp((av - d.k0) / (d.k1 - d.k0), 0, 1);
    r.material.userData.uAv.value = av; r.geometry.setDrawRange(0, Math.ceil(k * d.segs) * 12); r.visible = k > 0;
  }

  // ---------- volutes de poussière : un seul maillage instancié, bouffées lancées à la demande ----------
  // pixel commun avec la poussière de l'orogenèse : vQ = coin du carré, vP = (force, graine, -), vW = position du monde
  const FS_VOLUTE = [
    'uniform float uF; uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; varying vec2 vQ; varying vec3 vP; varying vec3 vW;', BRUIT,
    'void main(){',
    '  float r2 = dot(vQ, vQ); if (r2 > 1.) discard;',
    '  float n = n3(vW * 1.1 + vP.y * 40.) * .6 + n3(vW * 2.9) * .4;',
    '  float a = smoothstep(0., .6, (1. - sqrt(r2)) + (n - .5) * .9) * smoothstep(1., .75, sqrt(r2)) * vP.x * uF * .62;',
    '  if (a < .004) discard;',
    '  vec3 sv = normalize((viewMatrix * vec4(uSoleilDir, 0.)).xyz);',
    '  float lu = clamp(dot(normalize(vec3(vQ + (n - .5) * .6, sqrt(1. - r2) * .8 + .2)), sv) * .5 + .55, 0., 1.);',
    '  vec3 col = mix(vec3(.46, .40, .36), vec3(.98, .86, .68) * mix(vec3(1.), uSoleilCouleur * 1.1, .5), lu);',
    '  col = mix(col, col * vec3(.25, .3, .45), uNuit);',
    '  gl_FragColor = vec4(col, a);', SORTIE, '}'].join('\n');
  // n bouffées au plus à la fois ; rend null en mouvement réduit et en qualité basse (l'appelant s'en passe)
  // emettre(x, y, z, vx, vy, vz, taille) : la bouffée part de (x, y, z), dérive selon v et se dissipe en `duree` secondes
  function volutes(n, duree, force) {
    if (Q === 0 || RM()) return null;
    const S0 = window.SylveGfx.u, g = new T.InstancedBufferGeometry(); duree = duree || 1.5;
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const a = new Float32Array(n * 4).fill(-1e3), b = new Float32Array(n * 4), aP = new T.InstancedBufferAttribute(a, 4), aV = new T.InstancedBufferAttribute(b, 4);
    aP.setUsage(T.DynamicDrawUsage); aV.setUsage(T.DynamicDrawUsage); g.setAttribute('iP', aP); g.setAttribute('iV', aV); g.instanceCount = n;
    const U = { uT: { value: 0 }, uD: { value: duree }, uF: { value: force || 1 }, uSoleilDir: S0.uSoleilDir, uSoleilCouleur: S0.uSoleilCouleur, uNuit: S0.uNuit };
    const m = new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: [
        'attribute vec4 iP; attribute vec4 iV; uniform float uT; uniform float uD; varying vec2 vQ; varying vec3 vP; varying vec3 vW;',
        'void main(){',
        '  float vie = (uT - iP.w) / uD;',
        '  if (vie < 0. || vie > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }',
        '  float e = 1. - exp(-vie * 3.2);',
        '  vec4 mc = modelMatrix * vec4(iP.xyz + iV.xyz * e + vec3(0., vie * vie * .35 * iV.w, 0.), 1.);',
        '  float taille = iV.w * (.4 + e * 1.1);',
        '  vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ht = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
        '  vec3 w = mc.xyz + (dr * position.x + ht * position.y * .8) * taille;',
        '  vQ = position.xy; vP = vec3(smoothstep(0., .1, vie) * pow(1. - vie, 1.4), fract(iP.w * 7.31 + iP.x), 0.); vW = w;',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);',
        '}'].join('\n'),
      fragmentShader: FS_VOLUTE
    });
    const objet = new T.Mesh(g, m); objet.frustumCulled = false; objet.renderOrder = 7; objet.visible = false;
    let i = 0, dernier = -1e3;
    return {
      objet, materiau: m,
      emettre(x, y, z, vx, vy, vz, taille) {
        a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = U.uT.value;
        b[i * 4] = vx; b[i * 4 + 1] = vy; b[i * 4 + 2] = vz; b[i * 4 + 3] = taille;
        i = (i + 1) % n; aP.needsUpdate = aV.needsUpdate = true; dernier = U.uT.value; objet.visible = true;
      },
      // t : horloge propre à l'appelant (secondes) ; le maillage n'est dessiné que tant qu'une bouffée vit
      maj(t) { U.uT.value = t; if (objet.visible && t - dernier > duree) objet.visible = false; },
      liberer() { g.dispose(); m.dispose(); }
    };
  }
  function disque(x, z, rx, rz, rot, sol, dy, materiau) {
    const pts = [], c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= 14; i++) { const k = i / 14 * 2 - 1; pts.push([x + c * k * rx, z + s * k * rx]); }
    return ruban(pts, k => Math.sqrt(Math.max(0, 1 - Math.pow(k * 2 - 1, 2))) * rz * 2 + .05, sol, dy, materiau);
  }

  // fossés de drainage de la tourbière : les mêmes avant les travaux et pendant
  function fossesTourbe(cx, cz, angle, e) { e = e || 1;
    const r = RNG(207), L = [];
    for (let f = 0; f < 4; f++) {
      const an = (angle || .5) + (r() - .5) * .12, c = Math.cos(an), s = Math.sin(an), dec = (f - 1.5) * 1.15 * e, fx = cx - s * dec + c * (r() - .5) * .8, fz = cz + c * dec + s * (r() - .5) * .8, pts = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12 - .5; pts.push([fx + c * k * 4.4 * e - s * Math.sin(k * 5 + f) * .12, fz + s * k * 4.4 * e + c * Math.sin(k * 5 + f) * .12]); }
      L.push({ pts, c, s, an });
    }
    return L;
  }

  // ---------- ce que les fichiers d'effets partagent ----------
  const K = S.effets = {
    get q() { return Q; }, auDepart: [], // auDepart : à relancer à chaque initialisation (textures mises en cache)
    PI, TAU, clamp, mix, smooth, easeIO, easeBack, RNG, C, mixC, h3, toile, texture, RM, BRUIT, SORTIE,
    Lot, mat, prim, maille, materiaux, matTerre, matEau, lisser, ruban, montrer, montrerA, disque, fossesTourbe, volutes, FS_VOLUTE
  };

  // ---------- interface ----------
  window.SylveEffets = {
    init(three, o) {
      Q = o && o.qualite != null ? o.qualite : 2; RMF = !!(o && o.mouvementReduit);
      for (const k in GEO) delete GEO[k]; for (const k in MAT) delete MAT[k];
      K.auDepart.forEach(f => f());
    },
    chantier: (biome, o) => K.chantier(biome, o || { x: 0, z: 0 }),
    orogenese: o => K.orogenese(o || {}),
    ambiance: o => K.ambiance(o || {})
  };
})();
