// Sylve, nouveau moteur 3D, lot 3 : les mises en scène.
// Brume des milieux cachés, chantiers, naissance de la montagne, ambiance (pollen, rayons, insectes).
// Expose window.SylveEffets = { init, brume, chantier, orogenese, ambiance }.
// Les uniformes partagés (soleil, nuit) viennent de window.SylveGfx.u ; ils sont créés ici s'ils manquent.
(function () {
  'use strict';
  let T = null, Q = 2, RMF = false, GU = null;
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let RMS = !!(mq && mq.matches);
  if (mq && mq.addEventListener) mq.addEventListener('change', e => { RMS = e.matches; });
  const RM = () => RMS || RMF;

  // ---------- outils ----------
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function RNG(s) { let a = s >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const CC = {};
  function C(hex) { if (CC[hex]) return CC[hex]; const c = new T.Color(hex).convertSRGBToLinear(); return (CC[hex] = [c.r, c.g, c.b]); }
  const mixC = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
  function toile(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, srgb) { const t = new T.CanvasTexture(c); if (srgb !== false) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function uniformes() {
    const S = window.SylveGfx = window.SylveGfx || {};
    const u = S.u = S.u || {};
    if (!u.uTemps) u.uTemps = { value: 0 };
    if (!u.uVent) u.uVent = { value: new T.Vector2(.6, .3) };
    if (!u.uSoleilDir) u.uSoleilDir = { value: new T.Vector3(.55, .5, .4).normalize() };
    if (!u.uSoleilCouleur) u.uSoleilCouleur = { value: new T.Color(1, .9, .72) };
    if (!u.uNuit) u.uNuit = { value: 0 };
    return u;
  }

  // bruit de valeur 3D partagé par les shaders (brume, poussière, rayons)
  const BRUIT = [
    'float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }',
    'float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);',
    '  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),',
    '             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }'
  ].join('\n');
  const SORTIE = '  #include <tonemapping_fragment>\n  #include <encodings_fragment>';

  // ---------- assemblage de pièces simples en une géométrie à couleurs de sommets ----------
  const _m = [], _n3 = [];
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
  const matTerre = hex => new T.MeshStandardMaterial({ color: new T.Color(hex).convertSRGBToLinear(), map: MAT.texTerre, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matEau = () => new T.MeshStandardMaterial({ color: new T.Color('#4f8ba6').convertSRGBToLinear(), map: MAT.texEau, transparent: true, opacity: .92, depthWrite: false, roughness: .08, metalness: .25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

  // courbe lissée passant par des points [x, z]
  function lisser(pts, n) {
    if (pts.length < 3) { const o = []; for (let i = 0; i <= n; i++) o.push([mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n)]); return o; }
    return new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(n).map(v => [v.x, v.z]);
  }
  // ruban drapé sur le sol le long de points [x, z] ; largeur : nombre ou fonction de k (0..1)
  function ruban(pts, largeur, sol, dy, materiau) {
    const P = [], U = [], I = [], n = pts.length; let L = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const w = (typeof largeur === 'function' ? largeur(i / (n - 1)) : largeur) / 2;
      for (let k = -1; k <= 1; k++) { const x = p[0] - tz * w * k, z = p[1] + tx * w * k; P.push(x, sol(x, z) + dy, z); U.push((k + 1) / 2, L * .8); }
    }
    for (let i = 0; i < n - 1; i++) { const a = i * 3; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const o = new T.Mesh(g, materiau); o.receiveShadow = true; o.renderOrder = 1; o.userData.segs = n - 1;
    return o;
  }
  // ne montre que la part k (0..1) d'un ruban, depuis son début
  function montrer(r, k) { r.geometry.setDrawRange(0, Math.round(clamp(k, 0, 1) * r.userData.segs) * 12); r.visible = k > 0; }
  function disque(x, z, rx, rz, rot, sol, dy, materiau) {
    const pts = [], c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= 14; i++) { const k = i / 14 * 2 - 1; pts.push([x + c * k * rx, z + s * k * rx]); }
    return ruban(pts, k => Math.sqrt(Math.max(0, 1 - Math.pow(k * 2 - 1, 2))) * rz * 2 + .05, sol, dy, materiau);
  }

  // =====================================================================================
  //  BRUME des milieux cachés : une mer de nuages basse, éclairée par le soleil
  //  Deux rendus d'un même champ (carte des milieux + bruit) :
  //  - « volume » (qualités 1 et 2) : lancer de rayon à demi-définition, fait par noyau.js après la scène ;
  //  - « objet » (qualité 0, WebGL 1, pages d'essai) : quatre nappes de maillage superposées.
  //  Le coût ne dépend ni du nombre de milieux ni de la surface couverte par des volutes : plus de tri, presque plus de recouvrement.
  // =====================================================================================
  const EPAIS = { foret: 3.3, ripisylve: 2.9, montagne: 4.6, bocage: 2.5, mare: 2.2, prairie: 2.3, tourbiere: 2.1, friche: 2.1 };
  // bruit cotonneux répétable : cellules inversées sur trois octaves ; nz = 1 donne une simple image
  function bruitCoton(S, nz, graine) {
    const r = RNG(graine), out = new Uint8Array(S * S * nz), oct = [[4, .56], [8, .28], [16, .16]], V = new Float32Array(out.length); let lo = 9, hi = -9;
    oct.forEach(([c, a]) => {
      const cz = nz > 1 ? c : 1, P = new Float32Array(c * c * cz * 3), t = S / c; for (let i = 0; i < P.length; i++) P[i] = r();
      for (let z = 0, k = 0; z < nz; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
        const fx = x / t, fy = y / t, fz = nz > 1 ? z / t : 0, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz); let m = 9;
        for (let dz = nz > 1 ? -1 : 0; dz <= (nz > 1 ? 1 : 0); dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const q = (((iz + dz + cz) % cz) * c * c + ((iy + dy + c) % c) * c + (ix + dx + c) % c) * 3, ex = ix + dx + P[q] - fx, ey = iy + dy + P[q + 1] - fy, ez = nz > 1 ? iz + dz + P[q + 2] - fz : 0, e = ex * ex + ey * ey + ez * ez;
          if (e < m) m = e;
        }
        V[k] += a * (1 - Math.min(1, m));
      }
    });
    for (let i = 0; i < V.length; i++) { if (V[i] < lo) lo = V[i]; if (V[i] > hi) hi = V[i]; }
    for (let i = 0; i < V.length; i++) out[i] = (V[i] - lo) / (hi - lo) * 255;
    return out;
  }
  function brume(o) {
    uniformes();
    const zones = o.zones || {}, sol = o.hauteurSol || (() => 0), geo = o.geo, noms = Object.keys(zones).slice(0, 8), nb = noms.length;
    // ----- carte des milieux : R présence, V sol, B épaisseur, A levée -----
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const D = [];
    noms.forEach((nom, b) => zones[nom].forEach(d => { D.push([d.x, d.z, d.r, b]); x0 = Math.min(x0, d.x - d.r); x1 = Math.max(x1, d.x + d.r); z0 = Math.min(z0, d.z - d.r); z1 = Math.max(z1, d.z + d.r); }));
    if (!D.length) { x0 = z0 = -1; x1 = z1 = 1; }
    x0 -= 2; x1 += 2; z0 -= 2; z1 += 2;
    const LX = x1 - x0, LZ = z1 - z0, TW = 128, TH = Math.max(8, Math.round(TW * LZ / LX)), nT = TW * TH, W = noms.map(() => new Float32Array(nT)), carte = new Uint8Array(nT * 4), ep = new Float32Array(nT).fill(2.2), PX = new Float32Array(nT), PZ = new Float32Array(nT);
    for (let j = 0, k = 0; j < TH; j++) for (let i = 0; i < TW; i++, k++) {
      const x = PX[k] = x0 + (i + .5) / TW * LX, z = PZ[k] = z0 + (j + .5) / TH * LZ; let m = 1e9, b = -1;
      for (let q = 0; q < D.length; q++) { const e = Math.hypot(x - D[q][0], z - D[q][1]) - D[q][2]; if (e < m) { m = e; b = D[q][3]; } }
      if (m < .75) W[b][k] = 1;                          // la nappe déborde un peu du bord de l'île
      if (b >= 0) ep[k] = EPAIS[noms[b]] || 2.2;
      const sd = geo && geo.sdBox ? geo.sdBox(x, z) : -1; // hors de l'île, elle coule le long de la falaise
      carte[k * 4 + 1] = clamp(((sd > 0 ? -sd * 1.5 : geo && geo.height ? Math.max(geo.height(x, z, true), -.38) : sol(x, z)) + 3) / 5, 0, 1) * 255;
    }
    const tmp = new Float32Array(nT);
    function flouter(A, n) { // flou en deux sens, pour des lisières douces
      for (let p = 0; p < 2; p++) {
        for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { let s = 0; for (let d = -n; d <= n; d++) s += A[j * TW + clamp(i + d, 0, TW - 1)]; tmp[j * TW + i] = s / (2 * n + 1); }
        for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { let s = 0; for (let d = -n; d <= n; d++) s += tmp[clamp(j + d, 0, TH - 1) * TW + i]; A[j * TW + i] = s / (2 * n + 1); }
      }
    }
    W.forEach(A => flouter(A, 2)); flouter(ep, 5);
    for (let k = 0; k < nT; k++) carte[k * 4 + 2] = clamp(ep[k] / 6, 0, 1) * 255;
    const tZ = new T.DataTexture(carte, TW, TH, T.RGBAFormat); tZ.minFilter = tZ.magFilter = T.LinearFilter;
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
      tZ.needsUpdate = true;
    }
    composer();

    // ----- lumière commune : versant doré, creux bleutés -----
    const U = { uT: { value: 0 }, tZ: { value: tZ }, uB: { value: new T.Vector4(x0, z0, LX, LZ) }, uSoleilDir: GU.uSoleilDir, uSoleilCouleur: GU.uSoleilCouleur, uNuit: GU.uNuit, uVent: GU.uVent };
    const ENTETE = 'uniform float uT; uniform sampler2D tZ; uniform vec4 uB; uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; uniform vec2 uVent;\n';
    const LUMIERE = [
      'vec3 lumiere(float so, float h, float mu){', // so : part de soleil reçue, h : hauteur dans la nappe, mu : cosinus regard-soleil
      '  float av = pow(clamp(mu * .5 + .5, 0., 1.), 5.);',
      '  vec3 amb = mix(vec3(.20, .25, .43), vec3(.44, .48, .62), clamp(h, 0., 1.));',
      '  vec3 jour = amb * .7 + uSoleilCouleur * vec3(1.34, 1.13, .84) * so * (.86 + .9 * av) + vec3(.34, .17, .05) * so * (1. - so) * 1.5;',
      '  vec3 nuit = vec3(.035, .052, .10) * (.6 + h) + vec3(.13, .17, .27) * so;',
      '  return mix(jour, nuit, uNuit); }'].join('\n');

    // ----- nappes de maillage (qualité 0) -----
    const GX = 60, GZ = Math.round(GX * LZ / LX), pos = [], idx = [], NC = 4;
    for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) pos.push(x0 + i / GX * LX, 0, z0 + j / GZ * LZ);
    const plein = (i, j) => { const k = clamp(Math.round(j / GZ * TH), 0, TH - 1) * TW + clamp(Math.round(i / GX * TW), 0, TW - 1); for (let b = 0; b < nb; b++) if (W[b][k] > 0) return true; return false; };
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (plein(i, j) || plein(i + 1, j) || plein(i, j + 1) || plein(i + 1, j + 1)) { const a = j * (GX + 1) + i, c = a + GX + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('iK', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: NC }, (_, i) => (i + 1) / NC)), 1)); g.instanceCount = NC;
    const b2 = bruitCoton(128, 1, 17), d2 = new Uint8Array(128 * 128 * 4); for (let i = 0; i < b2.length; i++) d2[i * 4] = d2[i * 4 + 1] = d2[i * 4 + 2] = d2[i * 4 + 3] = b2[i];
    const t2 = new T.DataTexture(d2, 128, 128, T.RGBAFormat); t2.wrapS = t2.wrapT = T.RepeatWrapping; t2.magFilter = T.LinearFilter; t2.minFilter = T.LinearMipmapLinearFilter; t2.generateMipmaps = true; t2.needsUpdate = true;
    const BR2 = 'uniform sampler2D tN; float coton(vec2 p){ vec2 v = uVent * uT * .0035; return texture2D(tN, p * .075 + v).r * .68 + texture2D(tN, p * .21 - v * 1.7).r * .32; }\n';
    const m = new T.ShaderMaterial({
      uniforms: Object.assign({ tN: { value: t2 } }, U), transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'attribute float iK; varying vec3 vL; varying float vK; varying vec3 vW;\n' + ENTETE + BR2 + [
        '#if __VERSION__ >= 300\n#define LIRE textureLod\n#else\n#define LIRE texture2DLod\n#endif',
        'void main(){ vec3 p = position; vec4 z = texture2D(tZ, (p.xz - uB.xy) / uB.zw); float n = LIRE(tN, p.xz * .075 + uVent * uT * .0035, 3.6).r;', // relief très lissé : la grille ne suivrait pas les détails
        '  p.y = z.g * 5. - 3. + .08 + z.b * 6. * iK * (.2 + .5 * n) * smoothstep(.05, .85, z.r) + z.a * 1.6 * iK;',
        '  vL = p; vK = iK; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }'].join('\n'),
      fragmentShader: 'varying vec3 vL; varying float vK; varying vec3 vW;\n' + ENTETE + BR2 + LUMIERE + [
        'void main(){ vec4 z = texture2D(tZ, (vL.xz - uB.xy) / uB.zw); if (z.r < .02) discard;',
        '  vec2 q = vL.xz + vec2(.7, .5) * (vL.y + vK * .9); float n = coton(q), ns = coton(q + normalize(uSoleilDir.xz) * .55);',
        '  float a = smoothstep(.0, .42, z.r * 1.25 - .28 + (n - .5) * .75 - (vK - .25) * .42);',
        '  a *= mix(.9, .62, vK) * smoothstep(.5, 2.6, distance(cameraPosition, vW));',
        '  if (a < .004) discard;',
        '  float so = clamp(.42 + (n - ns) * 1.4 + (n - .5) * .5, 0., 1.) * mix(.45, 1., vK);',
        '  gl_FragColor = vec4(lumiere(so, vK * .5 + n * .5, dot(normalize(vW - cameraPosition), uSoleilDir)), a);', SORTIE, '}'].join('\n')
    });
    const objet = new T.Mesh(g, m); objet.frustumCulled = false; objet.renderOrder = 6; objet.name = 'effets:brume';

    // ----- volume (qualités 1 et 2) -----
    let volume = null, actif = true, enVolume = false;
    if (Q > 0 && T.DataTexture3D) {
      const S = 48, t3 = new T.DataTexture3D(bruitCoton(S, S, 91), S, S, S); t3.format = T.RedFormat; t3.type = T.UnsignedByteType; t3.minFilter = t3.magFilter = T.LinearFilter; t3.wrapS = t3.wrapT = t3.wrapR = T.RepeatWrapping; t3.unpackAlignment = 1; t3.needsUpdate = true;
      const mv = new T.ShaderMaterial({
        uniforms: Object.assign({ tB: { value: t3 }, tD: { value: null }, uInv: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uOrig: { value: new T.Vector3() } }, U),
        depthTest: false, depthWrite: false, defines: { PAS: Q === 2 ? 72 : 48, FINESSE: Q === 2 ? '.17' : '.27' },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'precision highp sampler3D; varying vec2 vUv; uniform sampler3D tB; uniform sampler2D tD; uniform mat4 uInv; uniform vec3 uCam; uniform vec3 uOrig;\n' + ENTETE + LUMIERE + [
          // densité en un point ; h : hauteur dans la nappe (0 au sol, 1 au sommet moyen)
          'float densite(vec3 p, bool fin, out float h, out float ep){',
          '  vec4 z = texture2D(tZ, (p.xz - uB.xy) / uB.zw); ep = z.b * 6.; h = (p.y - (z.g * 5. - 3.) - z.a * 1.5) / ep; if (z.r < .01) return 0.;',
          '  if (h > 1.12 || h < -.3 - z.a) return 0.;',
          '  vec3 v = vec3(uVent.x, 0., uVent.y) * uT * .0035;',
          '  float n = texture(tB, p * vec3(.082, .10, .082) + v).r;',
          '  float crete = smoothstep(.06, .8, z.r) * (.32 + .8 * n);',
          '  float d = smoothstep(0., .34, crete - h) * smoothstep(-.3, -.05, h);',
          '  if (fin && d > 0.){ float f = texture(tB, p * .29 - v * 2.2).r; d = clamp((d - (1. - f) * (.5 + z.a * .8)) / .5, 0., 1.); }',
          '  d += .10 * smoothstep(.02, .45, z.r) * smoothstep(.75, .0, h) * smoothstep(-.3, 0., h) * (.4 + n);', // voile léger qui estompe les lisières
          '  return d * smoothstep(.01, .4, z.r); }',
          'void main(){',
          '  vec4 q = uInv * vec4(vec3(vUv, texture2D(tD, vUv).r) * 2. - 1., 1.); vec3 rd = q.xyz / q.w - uCam; float fin = length(rd); rd /= fin;',
          '  vec3 ro = uCam - uOrig, inv = 1. / (rd + vec3(1e-5)), a = (vec3(uB.x, -3.2, uB.y) - ro) * inv, b = (vec3(uB.x + uB.z, 6.4, uB.y + uB.w) - ro) * inv, mi = min(a, b), ma = max(a, b);',
          '  float t0 = max(max(mi.x, mi.y), max(mi.z, .3)), t1 = min(min(ma.x, ma.y), min(ma.z, fin));',
          '  gl_FragColor = vec4(0.); if (t1 <= t0) return;',
          '  float bruit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));',
          '  float tr = 1., h, ep, hs, es, mu = dot(rd, uSoleilDir), t = t0, fin1 = FINESSE * (.8 + t0 * .012), pas = fin1; t += pas * bruit; vec3 col = vec3(0.);',
          '  for (int i = 0; i < PAS; i++){',
          '    if (t > t1 || tr < .015) break;',
          '    vec3 p = ro + rd * t; float d = densite(p, true, h, ep);',
          '    if (d > .003){',
          '      float om = densite(p + uSoleilDir * .4, true, hs, es) * .55 + densite(p + uSoleilDir * 1.15, false, hs, es) * .95;',
          '      float k = exp(-d * 2.7 * min(pas, t1 - t + pas * .5)), so = exp(-om * 1.9) * (.5 + .5 * clamp(h * 1.5, 0., 1.));',
          '      k = mix(1., k, smoothstep(.6, 3.2, t));', // la nappe s'efface contre l'objectif
          '      col += tr * (1. - k) * lumiere(so, h, mu); tr *= k; pas = fin1; }',
          '    else pas = clamp((h - 1.) * ep * .8, fin1 * 1.4, 2.5);', // au-dessus de la nappe : on avance d'autant plus qu'elle est loin
          '    t += pas; }',
          '  gl_FragColor = vec4(col, 1. - tr); }'].join('\n')
      });
      volume = {
        materiau: mv,
        actif: () => enVolume && actif,
        // appelé par le noyau : profondeur de la scène, caméra et position du monde
        preparer(profondeur, camera, origine) {
          const u = mv.uniforms; u.tD.value = profondeur; u.uCam.value.setFromMatrixPosition(camera.matrixWorld); if (origine) u.uOrig.value.copy(origine);
          u.uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
        }
      };
    }
    return {
      objet, volume, milieux: noms, carte: tZ, boite: U.uB.value,
      // vrai si le point est sous une nappe pleine : le moteur n'y dessine que le strict minimum
      couvert(x, z) { const i = Math.round((x - x0) / LX * TW - .5), j = Math.round((z - z0) / LZ * TH - .5); return i >= 0 && j >= 0 && i < TW && j < TH && carte[(j * TW + i) * 4] > 225; },
      // le moteur choisit le rendu : volume s'il a une texture de profondeur, nappes sinon
      enVolume(oui) { enVolume = !!(oui && volume); objet.visible = actif && !enVolume; return enVolume; },
      // a : 1 = nappe pleine, 0 = dissipée. La transition est adoucie ici ; immediat = true pour poser l'état d'un coup.
      opacite(biome, a, immediat) { const i = noms.indexOf(biome); if (i < 0) return; cible[i] = clamp(a, 0, 1); if ((immediat || RM()) && op[i] !== cible[i]) { op[i] = cible[i]; sale = true; } },
      // rayon 0 (ou absent) referme la clairière
      clairiere(biome, x, z, rayon, immediat) {
        const i = noms.indexOf(biome); if (i < 0) return; const c = clair[i]; c.r = rayon || 0; if (c.r > 0) { c.x = x; c.z = z; }
        if ((immediat || RM()) && c.v !== c.r) { c.v = c.r; sale = true; }
      },
      maj(t, dt) {
        actif = false;
        for (let i = 0; i < nb; i++) {
          // vitesse bornée : une consigne brutale (1 -> 0) donne quand même une levée de deux à trois secondes
          const e = cible[i] - op[i]; if (e) { op[i] = RM() || Math.abs(e) < .002 ? cible[i] : op[i] + clamp(e, -dt * .42, dt * .42); sale = true; }
          const c = clair[i], f = c.r - c.v; if (f) { c.v = RM() || Math.abs(f) < .01 ? c.r : c.v + f * Math.min(1, dt * 2.2); sale = true; }
          if (op[i] > .002) actif = true;
        }
        if (sale) composer();
        objet.visible = actif && !enVolume;
        if (!RM()) U.uT.value += dt;
      }
    };
  }

  // =====================================================================================
  //  CHANTIERS
  // =====================================================================================
  // pelleteuse : regarde vers +X ; anim(phase 0..1) joue un cycle creuser, lever, pivoter, vider
  function pelleteuse() {
    const G = prim(), M = materiaux(), ja = C('#f0b02e'), ja2 = C('#d99a1e'), no = C('#26262a'), gr = C('#55565c'), ac = C('#b9bcc2'), te = C('#6f4a2e');
    const g = new T.Group();
    const ch = new Lot();
    [-1, 1].forEach(s => {
      ch.add(G.boite, no, [0, .15, s * .37, 0, 0, 0, 1.15, .27, .22]);
      ch.add(G.cyl, no, [.575, .15, s * .37, PI / 2, 0, 0, .135, .22, .135]); ch.add(G.cyl, no, [-.575, .15, s * .37, PI / 2, 0, 0, .135, .22, .135]);
      for (let i = -2; i <= 2; i++) ch.add(G.cyl6, gr, [i * .25, .11, s * .485, PI / 2, 0, 0, .06, .02, .06]);
    });
    ch.add(G.boite, gr, [0, .2, 0, 0, 0, 0, .8, .14, .56]); ch.add(G.cyl, gr, [0, .31, 0, 0, 0, 0, .32, .08, .32]);
    g.add(maille(ch.geo(), M.obj));
    const tour = new T.Group(); tour.position.y = .35; g.add(tour);
    const co = new Lot();
    co.add(G.boite, ja, [-.1, .23, 0, 0, 0, 0, 1.0, .34, .8]); co.add(G.boite, no, [-.66, .24, 0, 0, 0, 0, .2, .4, .82]);
    co.add(G.boite, ja2, [-.3, .45, -.16, 0, 0, 0, .52, .1, .44]); co.add(G.cyl, no, [-.48, .58, -.26, 0, 0, 0, .03, .18, .03]);
    // cabine : montants et toit jaunes
    co.add(G.boite, ja, [.2, .88, .2, 0, 0, 0, .5, .05, .4]); co.add(G.boite, ja, [.2, .42, .2, 0, 0, 0, .5, .06, .4]);
    [[-.03, .02], [.43, .02], [-.03, .38], [.43, .38]].forEach(p => co.add(G.boite, ja, [p[0], .65, p[1], 0, 0, 0, .04, .46, .04]));
    tour.add(maille(co.geo(), M.peint));
    const vitre = maille(G.boite, M.verre, false); vitre.scale.set(.44, .42, .34); vitre.position.set(.2, .65, .2); tour.add(vitre);
    const fleche = new T.Group(); fleche.position.set(.42, .42, -.12); tour.add(fleche);
    const fl = new Lot(), a1 = Math.atan2(.28, .7), a2 = Math.atan2(-.18, .65);
    fl.add(G.boite, ja, [.35, .14, 0, 0, 0, a1, .78, .16, .14]); fl.add(G.boite, ja, [1.025, .19, 0, 0, 0, a2, .7, .14, .13]);
    fl.add(G.cyl, ac, [.3, .3, 0, 0, 0, a1 - PI / 2 + .25, .022, .6, .022]); fl.add(G.cyl, no, [0, 0, 0, PI / 2, 0, 0, .07, .18, .07]); fl.add(G.cyl, no, [1.35, .1, 0, PI / 2, 0, 0, .06, .17, .06]);
    fleche.add(maille(fl.geo(), M.peint));
    const bras = new T.Group(); bras.position.set(1.35, .1, 0); fleche.add(bras);
    const br = new Lot(); br.add(G.boite, ja, [.42, 0, 0, 0, 0, 0, .95, .11, .11]); br.add(G.cyl, ac, [.2, .1, 0, 0, 0, PI / 2 - .12, .018, .5, .018]); br.add(G.cyl, no, [.9, 0, 0, PI / 2, 0, 0, .05, .16, .05]);
    bras.add(maille(br.geo(), M.peint));
    const godet = new T.Group(); godet.position.set(.9, 0, 0); bras.add(godet);
    const go = new Lot();
    go.add(G.demi, no, [.02, -.16, 0, PI / 2, PI / 2, 0, .2, .36, .2]);
    [-1, 1].forEach(s => go.add(G.cyl, no, [.02, -.16, s * .18, PI / 2, 0, 0, .2, .012, .2]));
    for (let i = -1.5; i <= 1.5; i++) go.add(G.cone, ac, [.2, -.3, i * .09, 0, 0, -2.2, .022, .09, .022]);
    const mg = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .3, side: T.DoubleSide });
    godet.add(maille(go.geo(), mg));
    const motte = maille(G.ico, new T.MeshStandardMaterial({ color: new T.Color('#6a4428').convertSRGBToLinear(), roughness: 1 })); motte.scale.set(.17, .12, .16); motte.position.set(.02, -.2, 0); godet.add(motte);
    const CLE = [[0, 0, .1, -1.0, -.4], [.14, 0, -.25, -1.05, -.2], [.3, 0, -.2, -1.6, -1.3], [.44, 0, .5, -1.6, -1.6], [.62, 1, .5, -1.1, -1.6], [.72, 1, .5, -.9, -.1], [.8, 1, .5, -.9, -.1], [1, 0, .1, -1.0, -.4]];
    g.userData.anim = function (ph, pivot) {
      ph = ((ph % 1) + 1) % 1; let i = 0; while (i < CLE.length - 2 && CLE[i + 1][0] <= ph) i++;
      const a = CLE[i], b = CLE[i + 1], k = smooth(a[0], b[0], ph);
      tour.rotation.y = mix(a[1], b[1], k) * pivot; fleche.rotation.z = mix(a[2], b[2], k); bras.rotation.z = mix(a[3], b[3], k); godet.rotation.z = mix(a[4], b[4], k);
      motte.visible = ph > .27 && ph < .7;
    };
    g.userData.anim(.36, 1.9);
    return g;
  }
  // tas de terre bosselé
  function tas(hex) {
    const G = prim(), l = new Lot(), c0 = C(hex), c1 = mixC(c0, [0, 0, 0], .35);
    const g = G.ico.clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (h3(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9), Math.round(p.getZ(i) * 9)) - .5) * .35; p.setXYZ(i, p.getX(i) * k, Math.max(-.1, p.getY(i)) * k, p.getZ(i) * k); }
    g.computeVertexNormals();
    l.add(g, (x, y, z) => mixC(c1, c0, clamp(y * 1.2 + h3(x * 7, y * 7, z * 7) * .4, 0, 1)));
    return maille(l.geo(), materiaux().obj);
  }
  function brouette() {
    const G = prim(), l = new Lot(), ve = C('#3f7a4a'), no = C('#2a2a2a'), bo = C('#8a6a44');
    l.add(G.boite, ve, [0, .3, 0, 0, 0, .08, .5, .16, .36]); l.add(G.boite, ve, [.04, .38, 0, 0, 0, .08, .58, .04, .42]);
    l.add(G.cyl, no, [.3, .11, 0, PI / 2, 0, 0, .11, .05, .11]);
    [-1, 1].forEach(s => { l.add(G.boite, bo, [-.3, .3, s * .16, 0, 0, -.12, .5, .025, .025]); l.add(G.boite, no, [-.2, .13, s * .15, 0, 0, 0, .025, .26, .025]); });
    return l;
  }
  function beche(l, x, y, z, rz) {
    const G = prim(), bo = C('#9a7a50'), ac = C('#9aa0a6');
    const m = mat([x, y, z, 0, 0, rz || .12]);
    l.add(G.cyl6, bo, new T.Matrix4().multiplyMatrices(m, mat([0, .45, 0, 0, 0, 0, .016, .7, .016])));
    l.add(G.boite, bo, new T.Matrix4().multiplyMatrices(m, mat([0, .8, 0, 0, 0, 0, .12, .025, .025])));
    l.add(G.boite, ac, new T.Matrix4().multiplyMatrices(m, mat([0, .06, 0, 0, 0, 0, .13, .2, .012])));
  }

  function chantier(biome, o) {
    uniformes();
    const G = prim(), M = materiaux(), cx = o.x, cz = o.z, sol = o.hauteurSol || (() => 0), r = RNG(17 + biome.length * 13 + biome.charCodeAt(0));
    const objet = new T.Group(); objet.name = 'effets:chantier:' + biome;
    const bois = C('#8a6a44'), bois2 = C('#6e5234');
    const accessoires = [];    // objets qui rapetissent sur place à la fin
    const voiles = [];         // matériaux propres au chantier, fondus à la fin
    const etapes = [];         // fonctions (t, dt, p, anime)
    const poser = (ob, x, z, dy) => { ob.position.set(x, sol(x, z) + (dy || 0), z); objet.add(ob); accessoires.push(ob); return ob; };
    const terre = hex => { const m = matTerre(hex); voiles.push(m); return m; };
    // apparition échelonnée d'instances : chaque élément surgit quand la progression l'atteint
    function instances(geo, materiau, L) {
      const im = new T.InstancedMesh(geo, materiau, L.length), d = new T.Object3D(); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; objet.add(im);
      let vu = -1;
      im.userData.regler = function (p, f) {
        const cle = Math.round(p * 2000) + f * 3000; if (cle === vu) return; vu = cle;
        L.forEach((e, i) => {
          const k = clamp(p * L.length * 1.02 - i, 0, 1), s = (RM() ? (k > .5 ? 1 : 0) : k <= 0 ? 0 : easeBack(k)) * (e.s || 1) * f;
          d.position.set(e.x, e.y, e.z); d.rotation.set(0, e.ry || 0, e.rz || 0); d.scale.setScalar(Math.max(1e-4, s)); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
      };
      im.userData.regler(0, 1);
      return im;
    }
    const groupesInst = [];

    // --- panneau de chantier, assez haut pour dépasser de la brume ---
    (function () {
      const l = new Lot();
      l.add(G.cyl6, (x, y) => mixC(bois2, bois, y + .5), [0, 2.1, 0, 0, 0, 0, .06, 4.2, .06]);
      l.add(G.boite, bois2, [0, 3.72, -.045, 0, 0, 0, 1.78, .93, .03]);
      const pied = maille(l.geo(), M.obj);
      const p = maille(new T.PlaneGeometry(1.7, .85), M.panneau, false); p.position.set(0, 3.72, -.025);
      const d = maille(new T.PlaneGeometry(1.7, .85), M.panneau, false); d.position.set(0, 3.72, -.065); d.rotation.y = PI;
      const fanion = maille(new T.PlaneGeometry(.6, .3, 4, 1), new T.MeshStandardMaterial({ color: new T.Color('#e2553a').convertSRGBToLinear(), side: T.DoubleSide, roughness: .8 }), false);
      fanion.geometry.translate(.3, 0, 0); fanion.position.set(.05, 4.4, 0);
      const g = new T.Group(); g.add(pied, p, d, fanion); poser(g, cx + (o.panneau ? o.panneau[0] : -.9), cz + (o.panneau ? o.panneau[1] : -1.2));
      const fp = fanion.geometry.attributes.position, fx = Array.from(fp.array);
      etapes.push((t, dt, pr, anime) => { if (!anime) return; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(t * 5 - fx[i * 3] * 6) * .06 * fx[i * 3] * 2); fp.needsUpdate = true; });
    })();

    if (biome === 'prairie') {
      // semis : des bandes de terre travaillée, un semoir à main qui avance, les graines tombent, les pousses lèvent derrière
      const NB = 6, LONG = 4.6, pas = .62, bandes = [], pousses = [], dir = o.angle || .35, c = Math.cos(dir), s = Math.sin(dir);
      const pt = (i, k) => { const lx = (k - .5) * LONG, lz = (i - (NB - 1) / 2) * pas + .5; return [cx + lx * c - lz * s, cz + lx * s + lz * c]; };
      const mt = terre('#7b5a3a');
      for (let i = 0; i < NB; i++) {
        const pts = []; for (let k = 0; k <= 16; k++) pts.push(pt(i, i % 2 ? 1 - k / 16 : k / 16));
        const b = ruban(pts, .5, sol, .035, mt); objet.add(b); bandes.push(b); montrer(b, 0);
        for (let k = 0; k < 26; k++) { const q = pt(i, i % 2 ? 1 - (k + .5) / 26 : (k + .5) / 26), x = q[0] + (r() - .5) * .3, z = q[1] + (r() - .5) * .3; pousses.push({ x, y: sol(x, z) + .02, z, ry: r() * TAU, s: .7 + r() * .7 }); }
      }
      const lp = new Lot(), v1 = C('#6fb53c'), v2 = C('#9ad255');
      // une pousse : trois petites feuilles dressées, à deux faces
      [0, 2.1, 4.2].forEach((a, i) => [0, PI].forEach(f => lp.add(G.plan, (x, y) => mixC(v1, v2, y + .5), [Math.cos(a) * .022, .07 + i * .012, Math.sin(a) * .022, -.5, a + f, 0, .05, .13, 1])));
      lp.add(G.cyl6, v1, [0, .03, 0, 0, 0, 0, .004, .06, .004]);
      const im = instances(lp.geo(), M.obj, pousses); groupesInst.push({ im, retard: .1, etendue: .9 });
      // semoir : roue, trémie, mancherons
      const ls = new Lot(), rg = C('#c9482e'), no = C('#2a2a2a');
      ls.add(G.cyl, no, [0, .16, 0, PI / 2, 0, 0, .16, .04, .16]); ls.add(G.cyl, C('#9aa0a6'), [0, .16, 0, PI / 2, 0, 0, .1, .05, .1]);
      ls.add(G.boite, rg, [-.06, .36, 0, 0, 0, 0, .22, .2, .2]); ls.add(G.boite, rg, [-.06, .48, 0, 0, 0, 0, .28, .05, .26]);
      [-1, 1].forEach(sg => ls.add(G.boite, bois, [-.42, .5, sg * .1, 0, 0, -.55, .7, .028, .028]));
      const semoir = maille(ls.geo(), M.peint); objet.add(semoir); accessoires.push(semoir);
      const ng = Q === 0 ? 24 : 60, gp = new Float32Array(ng * 3), gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3));
      const gm = new T.PointsMaterial({ color: new T.Color('#f4dc8a').convertSRGBToLinear(), size: .05, transparent: true, opacity: 1 }); voiles.push(gm);
      const graines = new T.Points(gg, gm); graines.frustumCulled = false; objet.add(graines);
      const gs = []; for (let i = 0; i < ng; i++) gs.push([r(), r(), r(), r()]);
      // un sac de semences et un râteau posés au bord de la parcelle
      const la = new Lot(); la.add(G.sph, C('#d9c9a2'), [0, .16, 0, 0, 0, 0, .2, .17, .14]); la.add(G.sph, C('#c8b88e'), [.02, .32, 0, 0, 0, .3, .1, .06, .1]); beche(la, .4, 0, .1, -.2);
      const q0 = pt(-1.2, .08); poser(maille(la.geo(), M.obj), q0[0], q0[1]);
      etapes.push((t, dt, p, anime) => {
        const av = clamp(p / .92, 0, 1) * NB, i = Math.min(NB - 1, Math.floor(av)), k = av - i;
        bandes.forEach((b, j) => montrer(b, j < i ? 1 : j === i ? Math.max(.03, k) : 0));
        const q = pt(i, i % 2 ? 1 - k : k), q2 = pt(i, i % 2 ? 1 - k - .02 : k + .02);
        semoir.position.set(q[0], sol(q[0], q[1]), q[1]); semoir.rotation.y = -Math.atan2(q2[1] - q[1], q2[0] - q[0]);
        semoir.visible = p < .97;
        graines.visible = anime && p > .005 && p < .95;
        if (graines.visible) { for (let j = 0; j < ng; j++) { const g0 = gs[j], vie = (t * (.9 + g0[3] * .6) + g0[0]) % 1; gp[j * 3] = q[0] + (g0[1] - .5) * .34; gp[j * 3 + 1] = sol(q[0], q[1]) + .34 * (1 - vie * vie); gp[j * 3 + 2] = q[1] + (g0[2] - .5) * .34; } gg.attributes.position.needsUpdate = true; }
      });
    } else if (biome === 'mare' || biome === 'ripisylve') {
      const pel = pelleteuse(), PIV = 1.9; objet.add(pel); accessoires.push(pel);
      if (biome === 'mare') {
        // la pelleteuse creuse la cuvette : fond de terre humide, piquets de délimitation, déblai qui grossit
        const fond = disque(cx, cz, 1.7, 1.25, 0, sol, .04, terre('#5a4230')); objet.add(fond);
        const ax = cx + 2.1, az = cz + .25, cap = PI - .1; pel.position.set(ax, sol(ax, az), az); pel.rotation.y = cap;
        const da = cap + PIV, tx = ax + Math.cos(da) * 2.35, tz = az - Math.sin(da) * 2.35;
        const t1 = tas('#6b4a30'); t1.position.set(tx, sol(tx, tz) - .02, tz); objet.add(t1); accessoires.push(t1); t1.userData.libre = true;
        const lp = new Lot(), rg = C('#d8452e'), bl = C('#f1ede2'), piq = [];
        lp.add(G.cyl6, bl, [0, .22, 0, 0, 0, 0, .022, .44, .022]); lp.add(G.cyl6, rg, [0, .4, 0, 0, 0, 0, .026, .1, .026]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, x = cx + Math.cos(a) * 2.6 * 1.2, z = cz + Math.sin(a) * 2.3; if (Math.hypot(x - ax, z - az) < 1.1) continue; piq.push({ x, y: sol(x, z), z }); }
        groupesInst.push({ im: instances(lp.geo(), M.obj, piq), retard: -1, etendue: .5 });
        etapes.push((t, dt, p, anime) => {
          pel.userData.anim(anime ? t / 6.5 : .36, PIV);
          const k = .12 + p * .88; t1.scale.set(k * 1.05, .15 + p * .62, k * .95);
          montrer(fond, 1); fond.material.opacity = smooth(0, .12, p);
        });
      } else {
        // reméandrage : un nouveau lit sinueux est creusé puis mis en eau, la pelleteuse suit le front
        let trace = o.trace;
        if (!trace) { trace = []; for (let i = 0; i <= 8; i++) { const k = i / 8; trace.push([cx + (k - .5) * 8.5, cz + Math.sin(k * TAU * 1.15 + .5) * 1.25]); } }
        else { const b = lisser(trace, 10); trace = b.map((p, i) => { const a = b[Math.max(0, i - 1)], c = b[Math.min(b.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, d = Math.sin(i / 10 * TAU * 1.5) * .7 * Math.sin(i / 10 * PI); return [p[0] - (c[1] - a[1]) / l * d, p[1] + (c[0] - a[0]) / l * d]; }); }
        const pts = lisser(trace, 44);
        const lit = ruban(pts, k => 1.15 * smooth(0, .06, k) * smooth(1, .94, k) + .05, sol, .04, terre('#5e4631')); objet.add(lit);
        const me = matEau(); voiles.push(me);
        const eau = ruban(pts, k => .6 * smooth(0, .06, k) * smooth(1, .94, k) + .03, sol, .06, me); eau.renderOrder = 2; objet.add(eau);
        const piq = [], lp = new Lot(), rg = C('#d8452e');
        lp.add(G.cyl6, C('#e9dfc6'), [0, .17, 0, 0, 0, 0, .02, .34, .02]); lp.add(G.cyl6, rg, [0, .31, 0, 0, 0, 0, .024, .08, .024]);
        for (let i = 2; i < pts.length - 1; i += 3) { const a = pts[i - 1], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; [-1, 1].forEach(sg => { const x = pts[i][0] + nx * sg * .78, z = pts[i][1] + nz * sg * .78; piq.push({ x, y: sol(x, z), z }); }); }
        const im = instances(lp.geo(), M.obj, piq); groupesInst.push({ im, retard: -.12, etendue: .8 });
        const t1 = tas('#6b4a30'); objet.add(t1); accessoires.push(t1); t1.userData.libre = true;
        etapes.push((t, dt, p, anime) => {
          montrer(lit, p); montrer(eau, Math.max(0, p * .85 - .08));
          const k = clamp(p, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), q = pts[i], q2 = pts[i + 1];
          const l = Math.hypot(q2[0] - q[0], q2[1] - q[1]) || 1, nx = -(q2[1] - q[1]) / l, nz = (q2[0] - q[0]) / l;
          const ax = q[0] + nx * 1.7 + (q2[0] - q[0]) / l * .6, az = q[1] + nz * 1.7 + (q2[1] - q[1]) / l * .6;
          pel.position.set(ax, sol(ax, az), az); const cap = Math.atan2(nz, -nx); pel.rotation.y = cap;
          pel.userData.anim(anime ? t / 6.5 : .36, PIV);
          const da = cap + PIV, tx = ax + Math.cos(da) * 2.3, tz = az - Math.sin(da) * 2.3;
          t1.position.set(tx, sol(tx, tz) - .02, tz); t1.scale.set(.5, .26 + .08 * Math.sin(p * 30), .45);
        });
      }
    } else if (biome === 'bocage') {
      // plantation d'une haie : paillage déroulé, jeunes plants tuteurés et protégés, de proche en proche
      let trace = o.trace;
      if (!trace) { trace = []; for (let i = 0; i <= 6; i++) { const k = i / 6; trace.push([cx + (k - .5) * 9, cz + Math.sin(k * 4.2) * .45]); } }
      const pts = lisser(trace, 40);
      const paille = ruban(pts, k => .8 * smooth(0, .04, k) * smooth(1, .96, k) + .04, sol, .035, terre('#cdb77a')); objet.add(paille);
      const lp = new Lot(), v1 = C('#4f9a3a'), v2 = C('#86c64e'), gaine = C('#7d6a4c');
      lp.add(G.cyl6, bois, [.05, .36, 0, 0, 0, 0, .014, .72, .014]);
      lp.add(G.cyl, gaine, [0, .14, 0, 0, 0, 0, .05, .28, .05]);
      [[0, .42, 0, .11], [.05, .54, .03, .085], [-.04, .5, -.04, .08], [.0, .64, .0, .06]].forEach(e => lp.add(G.touffe, (x, y) => mixC(v1, v2, y * .5 + .5), [e[0], e[1], e[2], 0, 0, 0, e[3], e[3] * 1.15, e[3]]));
      const plants = [];
      for (let i = 1; i < pts.length - 1; i += 1) { const q = pts[i], dz = (i % 2 ? .13 : -.13); plants.push({ x: q[0], y: sol(q[0], q[1] + dz), z: q[1] + dz, ry: r() * TAU, s: .85 + r() * .4 }); }
      const im = instances(lp.geo(), M.obj, plants); groupesInst.push({ im, retard: .06, etendue: .94 });
      const lo = new Lot(); beche(lo, 0, 0, 0, .1);
      const outil = maille(lo.geo(), M.obj); objet.add(outil); accessoires.push(outil);
      const lb = brouette(); for (let i = 0; i < 5; i++) lb.add(G.touffe, v1, [-.12 + i * .07, .52 + (i % 2) * .04, (i % 3 - 1) * .08, 0, 0, 0, .06, .1, .06]);
      const br = maille(lb.geo(), M.obj); objet.add(br); accessoires.push(br);
      etapes.push((t, dt, p) => {
        montrer(paille, Math.min(1, p * 1.04 + .04));
        const k = clamp(p * 1.02 + .03, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), q = pts[i], q2 = pts[i + 1], f = k - i;
        const x = mix(q[0], q2[0], f), z = mix(q[1], q2[1], f);
        outil.position.set(x, sol(x, z + .42), z + .42); outil.visible = p < .98;
        br.position.set(x - .3, sol(x - .3, z - .75), z - .75); br.rotation.y = .5; br.visible = p < .98;
      });
    } else if (biome === 'foret') {
      // boisement : jeunes arbres en manchons de protection, tuteurés, plantés un à un
      const lp = new Lot(), v1 = C('#4f9a3a'), v2 = C('#8fce52'), man = C('#dfe9cf'), man2 = C('#b9cfa6');
      lp.add(G.cyl6, bois, [.085, .42, 0, 0, 0, 0, .016, .84, .016]);
      const tube = new T.CylinderGeometry(.065, .075, .62, Q === 0 ? 7 : 10, 1, true);
      lp.add(tube, (x, y) => mixC(man2, man, y / .62 + .5), [0, .31, 0]);
      lp.add(G.cyl, man2, [0, .62, 0, 0, 0, 0, .069, .012, .069]);
      [[0, .7, 0, .075], [.05, .78, .02, .06], [-.045, .76, -.03, .055], [0, .88, 0, .045]].forEach(e => lp.add(G.touffe, (x, y) => mixC(v1, v2, y * .5 + .5), [e[0], e[1], e[2], 0, 0, 0, e[3], e[3] * 1.2, e[3]]));
      lp.add(G.cyl, C('#5e4631'), [0, .012, 0, 0, 0, 0, .17, .024, .17]);
      const P = [], N = Q === 0 ? 14 : 22;
      for (let i = 0, n = 0; n < N && i < 400; i++) { const a = r() * TAU, d = .9 + Math.sqrt(r()) * 2.7, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (P.some(e => Math.hypot(e.x - x, e.z - z) < .85)) continue; P.push({ x, y: sol(x, z), z, ry: r() * TAU, s: .9 + r() * .35 }); n++; }
      P.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
      const mm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide });
      const im = instances(lp.geo(), mm, P); groupesInst.push({ im, retard: 0, etendue: 1 });
      const lo = new Lot(); beche(lo, 0, 0, 0, .12);
      const outil = maille(lo.geo(), M.obj); objet.add(outil); accessoires.push(outil);
      const lb = brouette(); for (let i = 0; i < 4; i++) lb.add(tube, man, [-.1 + i * .09, .5, 0, 0, 0, .9, .8, .8, .8]);
      poser(maille(lb.geo(), mm), cx + .2, cz + .3).rotation.y = 2.2;
      etapes.push((t, dt, p) => { const i = Math.min(P.length - 1, Math.floor(p * P.length * 1.02)), e = P[i]; outil.position.set(e.x + .3, e.y, e.z + .12); outil.visible = p < .98; });
    } else if (biome === 'tourbiere') {
      // remise en eau : de petits barrages de bois ferment les fossés de drainage, l'eau remonte derrière chacun
      const NF = 4, lp = new Lot(), fosses = [], eaux = [], planches = [];
      const mf = terre('#3f3226'), me = matEau(); me.color = new T.Color('#4f7f86').convertSRGBToLinear(); voiles.push(me);
      for (let f = 0; f < NF; f++) {
        // fossés de drainage parallèles, à peine sinueux
        const an = (o.angle || .5) + (r() - .5) * .12, c = Math.cos(an), s = Math.sin(an), dec = (f - (NF - 1) / 2) * 1.15, fx = cx - s * dec + c * (r() - .5) * .8, fz = cz + c * dec + s * (r() - .5) * .8;
        const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12 - .5; pts.push([fx + c * k * 4.4 - s * Math.sin(k * 5 + f) * .12, fz + s * k * 4.4 + c * Math.sin(k * 5 + f) * .12]); }
        const fo = ruban(pts, k => .42 * smooth(0, .12, k) * smooth(1, .88, k) + .04, sol, .03, mf); objet.add(fo); fosses.push(fo);
        const ib = 5 + (f * 2) % 4, amont = pts.slice(0, ib + 1).reverse();
        const e = ruban(amont, k => (.85 - k * .25) * smooth(1, .8, k) + .05, sol, .075, me); e.renderOrder = 2; objet.add(e); eaux.push(e);
        // le barrage : pieux verticaux serrés en travers du fossé, deux traverses
        const q = pts[ib], y = sol(q[0], q[1]);
        for (let i = -3; i <= 3; i++) planches.push({ x: q[0] - s * i * .1, y: y - .04, z: q[1] + c * i * .1, ry: -an, s: 1 + (h3(i, f, 1) - .5) * .25, f });
      }
      lp.add(G.cyl6, (x, y) => mixC(bois2, bois, y + .5 + h3(x * 9, y * 3, 0) * .3), [0, .17, 0, 0, 0, 0, .05, .4, .05]);
      lp.add(G.cone, bois, [0, .385, 0, 0, 0, 0, .05, .05, .05]);
      const im = instances(lp.geo(), M.obj, planches); groupesInst.push({ im, retard: 0, etendue: 1 });
      // rondins en attente et masse
      const la = new Lot(); for (let i = 0; i < 5; i++) la.add(G.cyl6, i % 2 ? bois : bois2, [0, .06 + Math.floor(i / 3) * .1, (i % 3) * .11 - .1 + Math.floor(i / 3) * .055, 0, 0, PI / 2, .05, .9, .05]);
      la.add(G.cyl6, bois, [.7, .3, 0, 0, 0, .5, .018, .6, .018]); la.add(G.boite, C('#55565c'), [.56, .55, 0, 0, 0, .5, .09, .16, .09]);
      poser(maille(la.geo(), M.obj), cx + 2.6, cz + 1.9).rotation.y = .7;
      etapes.push((t, dt, p) => {
        fosses.forEach(f => montrer(f, 1));
        eaux.forEach((e, f) => { const k = clamp(p * NF * 1.02 - f - .75, 0, 1.6) / 1.6; montrer(e, k); });
      });
    }

    let fin = -1, pr = 0;
    const api = {
      objet, fini: false,
      maj(t, dt, progression) {
        if (api.fini) return;
        if (progression != null) pr = clamp(progression, 0, 1);
        const anime = !RM();
        let f = 1;
        if (fin >= 0) { fin = RM() ? 1 : Math.min(1, fin + dt / 1.3); f = 1 - easeIO(fin); }
        etapes.forEach(e => e(t, dt, pr, anime && fin < 0));
        groupesInst.forEach(gi => gi.im.userData.regler(clamp((pr - gi.retard) / gi.etendue, 0, 1), f));
        if (fin >= 0) {
          // retrait : les accessoires rentrent sur place, les rubans et l'eau du chantier se fondent
          accessoires.forEach(a => { const s = Math.max(1e-4, f); if (a.userData.libre) a.scale.multiplyScalar(s); else a.scale.setScalar(s); });
          voiles.forEach(m => { if (m.userData.op0 == null) m.userData.op0 = m.opacity; m.opacity = m.userData.op0 * f; });
          if (fin >= 1) { api.fini = true; objet.visible = false; }
        }
      },
      // retire le chantier en douceur (immédiatement en mouvement réduit) ; maj doit continuer d'être appelée jusqu'à fini
      fin() { if (fin < 0) fin = 0; if (RM()) { api.fini = true; objet.visible = false; } },
      liberer() { objet.traverse(ob => { if (ob.geometry && ob.geometry !== G.boite && ob.geometry !== G.ico) ob.geometry.dispose(); }); voiles.forEach(m => m.dispose()); }
    };
    api.maj(0, 0, 0);
    return api;
  }

  // =====================================================================================
  //  OROGENÈSE : la naissance de la montagne
  // =====================================================================================
  const ETAPES = [0, 2.6, 8, 12.5, 17, 21], FIN = 25;
  function texStrates(teintes, graine) {
    const c = toile(256, 128), x = c.getContext('2d'), r = RNG(graine);
    let y = 0, i = 0;
    while (y < 128) { const h = 6 + r() * 16; x.fillStyle = teintes[i++ % teintes.length]; x.fillRect(0, y, 256, h + 1); y += h; }
    for (let k = 0; k < 900; k++) { x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '255,240,220') + ',' + (.04 + r() * .07) + ')'; x.fillRect(r() * 256, r() * 128, 2 + r() * 14, 1 + r() * 2); }
    for (let k = 0; k < 14; k++) { x.strokeStyle = 'rgba(30,20,14,.25)'; x.lineWidth = 1; x.beginPath(); const px = r() * 256; x.moveTo(px, 0); x.lineTo(px + (r() - .5) * 30, 128); x.stroke(); }
    const t = texture(c); t.wrapS = T.RepeatWrapping; t.repeat.set(4, 1); return t;
  }
  function orogenese(o) {
    uniformes();
    const G = prim(), ce = o.centre || { x: 0, z: 0 }, y0 = ce.y || 0, PROF = o.profondeur == null ? -9.5 : o.profondeur;
    const objet = new T.Group(); objet.name = 'effets:orogenese'; objet.position.set(ce.x, 0, ce.z);
    const r = RNG(404);
    // --- les deux plaques : continentale (épaisse, ocre) et océanique (mince, sombre) ---
    function plaque(ep, teintes, dessus, graine) {
      const g = new T.BoxGeometry(26, ep, 27, 13, 1, 13), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (h3(Math.round(p.getX(i) * 3), graine, Math.round(p.getZ(i) * 3)) - .5) * .28);
      g.computeVertexNormals();
      const flanc = new T.MeshStandardMaterial({ map: texStrates(teintes, graine), roughness: .95 });
      const haut = new T.MeshStandardMaterial({ color: new T.Color(dessus).convertSRGBToLinear(), roughness: 1 });
      const m = new T.Mesh(g, [flanc, flanc, haut, flanc, flanc, flanc]); m.castShadow = false; m.receiveShadow = true; return m;
    }
    const A = plaque(3.4, ['#b08a5e', '#9a7450', '#c9a878', '#8a6444', '#b89468', '#7a5a40'], '#a98f62', 11);
    const Bp = plaque(2.2, ['#4e5f70', '#3f4d5c', '#5f7385', '#36424f', '#c9c2a8'], '#5b7084', 23);
    objet.add(A, Bp);
    // --- les plis : des strates coincées entre les plaques, qui se froncent et montent ---
    const NX = Q === 0 ? 28 : 56, NC = 5, X0 = -7.5, X1 = 2.5, ZD = 13.5, COUL = ['#8a6444', '#c9a878', '#9a5f44', '#d8c8a0', '#6f7f6a'].map(C);
    const pp = [], pc = [], pi = [], meta = [];
    const pli = x => { const e = Math.exp(-Math.pow((x + 2.4) / 3.1, 2)); return e * (1.2 + .5 * Math.sin(x * 2.1 + .7) + .22 * Math.sin(x * 4.3)); };
    function face(z, sens) {
      for (let c = 0; c < NC; c++) {
        const b = pp.length / 3;
        for (let i = 0; i <= NX; i++) for (let j = 0; j < 2; j++) { const x = mix(X0, X1, i / NX); pp.push(x, 0, z); meta.push(x, (c + j) / NC); const g = 1 + (h3(i, c, j) - .5) * .12; pc.push(COUL[c][0] * g, COUL[c][1] * g, COUL[c][2] * g); }
        for (let i = 0; i < NX; i++) { const a = b + i * 2; sens > 0 ? pi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : pi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    face(ZD, 1); face(-ZD, -1);
    const bt = pp.length / 3, NZ = 6;
    for (let i = 0; i <= NX; i++) for (let k = 0; k <= NZ; k++) { const x = mix(X0, X1, i / NX); pp.push(x, 0, mix(ZD, -ZD, k / NZ)); meta.push(x, 1); const g = .9 + h3(i, k, 7) * .2, cc = mixC(COUL[4], COUL[3], h3(i * 3, k * 5, 2) * .5); pc.push(cc[0] * g, cc[1] * g, cc[2] * g); }
    for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const a = bt + i * (NZ + 1) + k, b = a + NZ + 1; pi.push(a, b, a + 1, a + 1, b, b + 1); }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); gp.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); gp.setIndex(pi);
    const plis = new T.Mesh(gp, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); plis.frustumCulled = false; objet.add(plis);
    let pliVu = -1;
    function plisser(ep, amp, yb) {
      const cle = Math.round(ep * 500) * 1000 + Math.round(amp * 500); if (cle === pliVu) return; pliVu = cle;
      const P = gp.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = meta[i * 2], f = meta[i * 2 + 1], z = P.getZ(i), ond = Math.abs(z) < ZD - .01 ? 1 + .18 * Math.sin(z * .6 + x) : 1; P.setY(i, yb + f * ep * (1 + .4 * Math.exp(-Math.pow((x + 2) / 3, 2))) + amp * pli(x) * Math.pow(f, .8) * ond); }
      P.needsUpdate = true; gp.computeVertexNormals();
    }
    // --- flèches du mouvement des plaques ---
    const fs = new T.Shape(); fs.moveTo(-1.5, -.38); fs.lineTo(.5, -.38); fs.lineTo(.5, -.9); fs.lineTo(1.7, 0); fs.lineTo(.5, .9); fs.lineTo(.5, .38); fs.lineTo(-1.5, .38); fs.closePath();
    const gf = new T.ExtrudeGeometry(fs, { depth: .3, bevelEnabled: false });
    const mf = new T.MeshStandardMaterial({ color: new T.Color('#f2b33d').convertSRGBToLinear(), emissive: new T.Color('#f2a02d').convertSRGBToLinear(), emissiveIntensity: .55, roughness: .5, transparent: true });
    const f1 = new T.Mesh(gf, mf), f2 = new T.Mesh(gf, mf); f2.rotation.y = PI; objet.add(f1, f2);
    // --- poussière : volutes instanciées, animées dans le shader à partir du temps de la cinématique ---
    const NP = Q === 2 ? 90 : Q === 1 ? 60 : 26, gd = new T.InstancedBufferGeometry();
    gd.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gd.setIndex([0, 1, 2, 1, 3, 2]);
    const da = new Float32Array(NP * 4), db = new Float32Array(NP * 2);
    for (let i = 0; i < NP; i++) { const bas = i % 3 === 0; da.set([r() * TAU, bas ? (r() - .5) * 26 : 1.6 + r() * 4.2, .6 + r() * .8, r()], i * 4); db.set([bas ? 1 : 0, r()], i * 2); }
    gd.setAttribute('iA', new T.InstancedBufferAttribute(da, 4)); gd.setAttribute('iB', new T.InstancedBufferAttribute(db, 2)); gd.instanceCount = NP;
    const UD = { uT: { value: 0 }, uK: { value: 0 }, uF: { value: 0 }, uY: { value: new T.Vector2(y0, PROF) }, uSoleilDir: GU.uSoleilDir, uSoleilCouleur: GU.uSoleilCouleur, uNuit: GU.uNuit };
    const md = new T.ShaderMaterial({
      uniforms: UD, transparent: true, depthWrite: false,
      vertexShader: [
        'attribute vec4 iA; attribute vec2 iB; uniform float uT; uniform float uK; uniform vec2 uY; varying vec2 vQ; varying vec3 vP; varying vec3 vW;',
        'void main(){',
        '  float vie = fract((uT - 8.) * iA.z / 1.7 + iA.w);',
        '  vec3 c; float taille;',
        '  if (iB.x < .5) { float rr = iA.y + vie * 1.6; c = vec3(cos(iA.x) * rr, uY.x + 6. * uK * exp(-rr * rr / 18.) * .9 + .15 + vie * 2.4, sin(iA.x) * rr); taille = .5 + vie * 1.25; }',
        '  else { c = vec3(-1.5 + sin(iA.x) * 2.2 + vie * cos(iA.x * 3.), uY.y + 1.8 + vie * 3.4, iA.y); taille = .9 + vie * 2.1; }',
        '  vec4 mc = modelMatrix * vec4(c, 1.);',
        '  vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ht = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
        '  vec3 w = mc.xyz + (dr * position.x + ht * position.y * .8) * taille;',
        '  vQ = position.xy; vP = vec3(sin(vie * 3.14159), iB.y, iB.x); vW = w;',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uT; uniform float uF; uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; varying vec2 vQ; varying vec3 vP; varying vec3 vW;', BRUIT,
        'void main(){',
        '  float r2 = dot(vQ, vQ); if (r2 > 1.) discard;',
        '  float n = n3(vW * 1.1 + vP.y * 40.) * .6 + n3(vW * 2.9) * .4;',
        '  float a = smoothstep(0., .6, (1. - sqrt(r2)) + (n - .5) * .9) * smoothstep(1., .75, sqrt(r2)) * vP.x * uF * .62;',
        '  if (a < .004) discard;',
        '  vec3 sv = normalize((viewMatrix * vec4(uSoleilDir, 0.)).xyz);',
        '  float lu = clamp(dot(normalize(vec3(vQ + (n - .5) * .6, sqrt(1. - r2) * .8 + .2)), sv) * .5 + .55, 0., 1.);',
        '  vec3 col = mix(vec3(.46, .40, .36), vec3(.98, .86, .68) * mix(vec3(1.), uSoleilCouleur * 1.1, .5), lu);',
        '  col = mix(col, col * vec3(.25, .3, .45), uNuit);',
        '  gl_FragColor = vec4(col, a);', SORTIE, '}'].join('\n')
    });
    const poussiere = new T.Mesh(gd, md); poussiere.frustumCulled = false; poussiere.renderOrder = 7; objet.add(poussiere);

    let T0 = 0, etape = -1, clos = false;
    function poserA(t) {
      // plaques qui se rapprochent (2,6 à 8,2 s), l'océanique plonge sous la continentale ; tout s'enfonce après 17 s
      const kp = easeIO(clamp((t - 2.6) / 5.6, 0, 1)), ko = easeIO(clamp((t - 17) / 3, 0, 1)), km = easeIO(clamp((t - 8) / 9, 0, 1));
      A.position.set(-39 + kp * 26, PROF - ko * 8, 0);
      Bp.position.set(35 - kp * 22, PROF - .6 - kp * 1.4 - ko * 8, 0); Bp.rotation.z = kp * .2;
      const serre = smooth(.72, 1, kp);
      plis.visible = serre > .01 && ko < 1;
      if (plis.visible) plisser(serre * 1.1, km * 1.7, PROF + 1.5 - ko * 8);
      const fv = t > 2.6 && t < 12;
      f1.visible = f2.visible = fv;
      if (fv) {
        const puls = RM() ? 0 : Math.sin(t * 5) * .35;
        f1.position.set(-17 + kp * 9 + puls, PROF + 1.1, 15.2); f2.position.set(17 - kp * 9 - puls, PROF + 1.1, 15.5);
        mf.opacity = smooth(2.6, 3.4, t) * (1 - smooth(11, 12, t));
      }
      UD.uT.value = t; UD.uK.value = km;
      UD.uF.value = RM() ? 0 : smooth(8, 9, t) * (1 - smooth(16, 18, t));
      poussiere.visible = UD.uF.value > .01;
      return km;
    }
    const api = {
      objet, fini: false, etape: 0, etapes: ETAPES, duree: FIN,
      get temps() { return T0; },
      // avance la cinématique ; renvoie l'étape (0 à 5). À la fin : montagne à 1, secousse à 0, objet masqué, fini = true.
      maj(t, dt) {
        if (clos) return 5;
        T0 += dt * (RM() ? 3 : 1);
        if (T0 >= FIN) { api.terminer(); return 5; }
        const km = poserA(T0);
        if (o.definirMontagne) o.definirMontagne(km);
        if (o.secousse) o.secousse(RM() ? 0 : Math.sin(clamp((T0 - 8) / 9, 0, 1) * PI) * .16);
        for (let i = ETAPES.length - 1; i >= 0; i--) if (T0 >= ETAPES[i]) { if (etape !== i) { etape = i; api.etape = i; if (o.etape) o.etape(i); } break; }
        return etape;
      },
      // place la cinématique à un instant donné (essais, reprise)
      allerA(t) { T0 = clamp(t, 0, FIN); etape = -1; return api.maj(0, 0); },
      terminer() {
        if (clos) return; clos = true; T0 = FIN; api.fini = true; api.etape = 5; objet.visible = false;
        if (o.definirMontagne) o.definirMontagne(1);
        if (o.secousse) o.secousse(0);
      }
    };
    poserA(0); if (o.definirMontagne) o.definirMontagne(0);
    return api;
  }

  // =====================================================================================
  //  AMBIANCE : pollen dans la lumière, rayons discrets, quelques insectes
  // =====================================================================================
  function ambiance(o) {
    uniformes();
    o = o || {}; const e = o.emprise || {}, r = RNG(808);
    let x0, x1, z0, z1;
    if (typeof e === 'number') { x0 = -e; x1 = e; z0 = -e; z1 = e; }
    else if (e.x0 != null) { x0 = e.x0; x1 = e.x1; z0 = e.z0; z1 = e.z1; }
    else { const w = e.W || e.rx || (e.largeur ? e.largeur / 2 : 15), d = e.DP || e.rz || (e.profondeur ? e.profondeur / 2 : 11), ex = e.x || 0, ez = e.z || 0; x0 = ex - w; x1 = ex + w; z0 = ez - d; z1 = ez + d; }
    const sol = o.hauteurSol || (() => 0), dedans = o.dedans || (() => true);
    const objet = new T.Group(); objet.name = 'effets:ambiance';
    const aire = (x1 - x0) * (z1 - z0), dens = Q === 2 ? 1 : Q === 1 ? .7 : .35;
    const tire = () => { let x, z, i = 0; do { x = mix(x0, x1, r()); z = mix(z0, z1, r()); } while (!dedans(x, z) && ++i < 30); return [x, z]; };
    // --- pollen et insectes : un seul nuage de points ---
    const NPo = Math.round(clamp(aire * .65, 60, 460) * dens), NI = Math.round(clamp(aire * .06, 6, 44) * dens), N = NPo + NI;
    const p = new Float32Array(N * 3), s = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const q = tire(), ins = i >= NPo; p[i * 3] = q[0]; p[i * 3 + 1] = sol(q[0], q[1]) + (ins ? .5 + r() * 1.6 : .25 + Math.pow(r(), 1.7) * 4.2); p[i * 3 + 2] = q[1]; s[i * 2] = r(); s[i * 2 + 1] = ins ? 1 : 0; }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(p, 3)); gp.setAttribute('aG', new T.BufferAttribute(s, 2));
    const UP = { uT: { value: 0 }, uH: { value: 800 }, uSoleilCouleur: GU.uSoleilCouleur, uNuit: GU.uNuit, uVent: GU.uVent, uSaison: GU.uSaison || { value: new T.Vector4(1, 0, 0, 0) } };
    const mp = new T.ShaderMaterial({
      uniforms: UP, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: [
        'attribute vec2 aG; uniform float uT; uniform float uH; uniform vec2 uVent; uniform vec4 uSaison; varying float vA; varying float vI;',
        'void main(){',
        '  vec3 q = position; float g = aG.x; vI = aG.y;',
        '  if (aG.y < .5) { float t = uT * (.25 + g * .4) + g * 60.; q += vec3(sin(t) * .5 + sin(t * 2.3) * .15, sin(t * .7 + g * 4.) * .3, cos(t * .8) * .5) + vec3(uVent.x, 0., uVent.y) * sin(uT * .2 + g * 9.) * .3; }',
        '  else { float t = uT * (1.6 + g) + g * 40.; q += vec3(sin(t * 1.3) * .35 + sin(t * 3.7) * .12, sin(t * 2.1) * .16 + sin(t * 5.3) * .05, cos(t * 1.1) * .35 + cos(t * 4.1) * .12); }',
        // automne et hiver : le pollen devient feuilles, puis flocons qui descendent
        '  if (aG.y < .5) q.y = mix(q.y, mod(q.y - uT * (.35 + g * .3), 5.), uSaison.z + uSaison.w);',
        '  vec4 mv = modelViewMatrix * vec4(q, 1.);',
        '  vA = aG.y < .5 ? .55 + .45 * sin(uT * 2.4 + g * 40.) : .8;',
        '  gl_PointSize = max(1.5, (aG.y < .5 ? (.035 + g * .05) * (1. + uSaison.z * .7 + uSaison.w * .5) : .06 * (1. - uSaison.w)) * projectionMatrix[1][1] * uH * .5 / -mv.z); gl_Position = projectionMatrix * mv;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform vec3 uSoleilCouleur; uniform float uNuit; uniform vec4 uSaison; varying float vA; varying float vI;',
        'void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., r); a = a * a * vA * (1. - .75 * uNuit);',
        '  vec3 c = mix(vec3(1.5, 1.2, .62), vec3(1.25, 1.2, 1.05), vI) * mix(vec3(1.), uSoleilCouleur, .5);',
        '  c = mix(c, mix(c, vec3(1.1, .42, .12), step(vI, .5)), uSaison.z); c = mix(c, mix(c, vec3(1.1, 1.2, 1.4), step(vI, .5)), uSaison.w);',
        '  gl_FragColor = vec4(c * a, 1.);', SORTIE, '}'].join('\n')
    });
    const points = new T.Points(gp, mp); points.frustumCulled = false; points.renderOrder = 8;
    points.onBeforeRender = function (rd) { UP.uH.value = rd.getDrawingBufferSize(new T.Vector2()).y; };
    objet.add(points);
    // --- rayons : rubans additifs alignés sur le soleil, tournés vers la caméra ---
    const sd = GU.uSoleilDir.value, L = [], src = o.sources || [];
    const depuis = (x, y, z, w) => { const len = Math.min(13, (y - sol(x, z) + .2) / Math.max(.2, sd.y)) * (.75 + r() * .25); L.push([x, y, z, len, w, r()]); };
    src.forEach(q => { for (let i = 0; i < (Q === 0 ? 2 : 5); i++) depuis(q.x + (r() - .5) * 2.4, (q.y || 4) + r() * 1.5, q.z + (r() - .5) * 2.4, .16 + r() * .4); });
    const NR = src.length ? Math.round(6 * dens) : Math.round(clamp(aire * .03, 5, 20) * dens);
    for (let i = 0; i < NR; i++) { const q = tire(); depuis(q[0], sol(q[0], q[1]) + 3.4 + r() * 2.6, q[1], .35 + r() * .8); }
    const NL = L.length, gr = new T.InstancedBufferGeometry();
    gr.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); gr.setIndex([0, 1, 2, 1, 3, 2]);
    const ra = new Float32Array(NL * 3), rb = new Float32Array(NL * 3);
    L.forEach((q, i) => { ra.set([q[0], q[1], q[2]], i * 3); rb.set([q[3], q[4], q[5]], i * 3); });
    gr.setAttribute('iA', new T.InstancedBufferAttribute(ra, 3)); gr.setAttribute('iB', new T.InstancedBufferAttribute(rb, 3)); gr.instanceCount = NL;
    const mr = new T.ShaderMaterial({
      uniforms: { uT: UP.uT, uSoleilDir: GU.uSoleilDir, uSoleilCouleur: GU.uSoleilCouleur, uNuit: GU.uNuit }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: [
        'attribute vec3 iA; attribute vec3 iB; uniform vec3 uSoleilDir; varying vec2 vUv; varying float vK; varying float vG;',
        'void main(){',
        '  vec3 c = (modelMatrix * vec4(iA, 1.)).xyz - uSoleilDir * iB.x * position.y;',
        '  vec3 vc = normalize(cameraPosition - c);',
        '  vec3 cote = normalize(cross(uSoleilDir, vc));',
        '  vec3 w = c + cote * position.x * iB.y * (1. + position.y * 1.1);',
        '  vUv = vec2(position.x + .5, position.y); vG = iB.z;',
        '  vK = .22 + .78 * pow(clamp(dot(-vc, uSoleilDir) * .5 + .5, 0., 1.), 2.2);',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uT; uniform vec3 uSoleilCouleur; uniform float uNuit; varying vec2 vUv; varying float vK; varying float vG;', BRUIT,
        'void main(){',
        '  float l = sin(vUv.x * 3.14159); l = l * l * l;',
        '  float st = .55 + .45 * n3(vec3(vUv.x * 5. + vG * 50., vUv.y * 1.5 + uT * .05, vG * 9.));',
        '  float a = l * st * smoothstep(0., .22, vUv.y) * smoothstep(1., .2, vUv.y) * vK * (1. - uNuit);',
        '  gl_FragColor = vec4(vec3(1., .82, .52) * mix(vec3(1.), uSoleilCouleur, .5) * a * ' + (Q === 0 ? '.06' : '.1') + ', 1.);', SORTIE, '}'].join('\n')
    });
    const rayons = new T.Mesh(gr, mr); rayons.frustumCulled = false; rayons.renderOrder = 7; objet.add(rayons);
    return { objet, pollen: NPo, insectes: NI, rayons: NL, maj(t, dt) { if (!RM()) UP.uT.value += dt; } };
  }

  // ---------- interface ----------
  window.SylveEffets = {
    init(three, o) {
      T = three || window.THREE; Q = o && o.qualite != null ? o.qualite : 2; RMF = !!(o && o.mouvementReduit);
      for (const k in GEO) delete GEO[k]; for (const k in MAT) delete MAT[k];
      GU = uniformes();
    },
    brume(o) { if (!T) this.init(window.THREE, {}); return brume(o || {}); },
    chantier(biome, o) { if (!T) this.init(window.THREE, {}); return chantier(biome, o || { x: 0, z: 0 }); },
    orogenese(o) { if (!T) this.init(window.THREE, {}); return orogenese(o || {}); },
    ambiance(o) { if (!T) this.init(window.THREE, {}); return ambiance(o || {}); }
  };
})();
