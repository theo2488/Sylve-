// Sylve, moteur 3D : cadre des cinématiques des animaux mythiques.
// Chaque animal est dans son fichier (mythe-<id>.js) et s'inscrit dans window.SylveMythes. Contrat complet : docs/moteur.md.
// Hors cinématique, rien n'existe. Pendant, le cadre pose sa caméra et sa lumière par-dessus celles du jeu, et les retire au début de l'image
// suivante : le jeu continue de vivre dessous, il n'y a donc rien à restaurer quand on coupe.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.outils) return;
  const { RNG, clamp, lisse, lerp, easeIO, C, mixC } = G.outils, u = G.u, PI = Math.PI, TAU = PI * 2;
  const LISTE = window.SylveMythes = window.SylveMythes || {};
  const V = (x, y, z) => new T.Vector3(x, y, z), v3 = (o, d) => o == null ? d : o.isVector3 ? d.copy(o) : Array.isArray(o) ? d.set(o[0], o[1], o[2]) : d.set(o.x, o.y, o.z);
  const SORTIE = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
  // couleur prémultipliée : une même passe porte des fumées (opaques) et des lueurs (additives) ; l'alpha de l'image, qui sert aux cultures, n'est pas touché
  const FONDU = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
  // qualité basse : sans cible flottante ni halo, les lueurs se cumulent après le passage en couleurs d'écran et viraient au blanc ; on les tempère
  const direct = (m, q) => { if (q === 0) m.defines = Object.assign({ DIRECT: 1 }, m.defines); return m; };
  const BRUIT3 = `
    float mh( vec3 p ){ p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
    float mn( vec3 p ){ vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
      return mix( mix( mix( mh( i ), mh( i + vec3( 1, 0, 0 ) ), f.x ), mix( mh( i + vec3( 0, 1, 0 ) ), mh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( mh( i + vec3( 0, 0, 1 ) ), mh( i + vec3( 1, 0, 1 ) ), f.x ), mix( mh( i + vec3( 0, 1, 1 ) ), mh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;

  // =====================================================================================
  //  Petites aides de temps
  // =====================================================================================
  // monte de a à b, tient, redescend de c à d
  const rampe = (x, a, b, c, d) => lisse(a, b, x) * (c == null ? 1 : 1 - lisse(c, d, x));
  // valeurs clés [[k, v], ...], v nombre ou tableau : courbe d'Hermite, tangentes par différences, sans dépassement aux paliers
  function courbe(cles) {
    const n = cles.length, dim = Array.isArray(cles[0][1]) ? cles[0][1].length : 0, val = (i, d) => dim ? cles[i][1][d] : cles[i][1], D = Math.max(1, dim), M = [];
    for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) {
      let m = 0;
      if (i > 0 && i < n - 1) { const a = (val(i, d) - val(i - 1, d)) / (cles[i][0] - cles[i - 1][0]), b = (val(i + 1, d) - val(i, d)) / (cles[i + 1][0] - cles[i][0]); m = a * b <= 0 ? 0 : 2 * a * b / (a + b); }
      M.push(m);
    }
    const out = new Array(D);
    return k => {
      let i = 0; while (i < n - 2 && k > cles[i + 1][0]) i++;
      const h = cles[i + 1][0] - cles[i][0], x = clamp((k - cles[i][0]) / h, 0, 1), x2 = x * x, x3 = x2 * x;
      for (let d = 0; d < D; d++) out[d] = (2 * x3 - 3 * x2 + 1) * val(i, d) + (x3 - 2 * x2 + x) * h * M[i * D + d] + (3 * x2 - 2 * x3) * val(i + 1, d) + (x3 - x2) * h * M[(i + 1) * D + d];
      return dim ? out.slice() : out[0];
    };
  }
  // trajet au sol passant par des points [x, z], mesuré : a(s, o) donne { x, z, tx, tz } à la distance s ; se prolonge en ligne droite au-delà des bouts
  function chemin(pts) {
    const c = new T.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1])), false, 'centripetal'), N = pts.length * 24, P = c.getPoints(N), S = [0];
    for (let i = 1; i <= N; i++) S.push(S[i - 1] + P[i].distanceTo(P[i - 1]));
    const L = S[N];
    const brut = (s, o) => {
      if (s <= 0 || s >= L) { const i = s <= 0 ? 0 : N - 1, l = Math.max(1e-6, S[i + 1] - S[i]), tx = (P[i + 1].x - P[i].x) / l, tz = (P[i + 1].z - P[i].z) / l, b = s <= 0 ? P[0] : P[N], e = s <= 0 ? s : s - L; o.x = b.x + tx * e; o.z = b.z + tz * e; return o; }
      let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; }
      const f = (s - S[a]) / Math.max(1e-6, S[b] - S[a]); o.x = lerp(P[a].x, P[b].x, f); o.z = lerp(P[a].z, P[b].z, f); return o;
    };
    const A = {}, B = {};
    return { longueur: L, a(s, o) { o = o || {}; brut(s - .3, A); brut(s + .3, B); const l = Math.hypot(B.x - A.x, B.z - A.z) || 1; o.tx = (B.x - A.x) / l; o.tz = (B.z - A.z) / l; return brut(s, o); } };
  }
  // Appuis : pendant l'appui, le pied reste à la même place du sol ; pendant le vol, il passe à l'appui suivant.
  // o : { chemin, L (longueur du cycle), appui (part du cycle au sol), ph [phase de chaque pied], de [[latéral, avant]] } ; rend f(i, s, sortie)
  function pas(o) {
    const q = {};
    const pose = (i, n) => { const s = (n + o.appui / 2 - o.ph[i]) * o.L; o.chemin.a(s, q); return { x: q.x + q.tz * o.de[i][0] + q.tx * o.de[i][1], z: q.z - q.tx * o.de[i][0] + q.tz * o.de[i][1], s }; };
    return (i, s, r) => {
      const c = s / o.L + o.ph[i], n = Math.floor(c), f = c - n; r = r || {};
      if (f < o.appui) { const p = pose(i, n); r.x = p.x; r.z = p.z; r.vol = 0; r.f = f / o.appui; r.n = n; r.auSol = true; return r; }
      const g = (f - o.appui) / (1 - o.appui), e = g * g * (3 - 2 * g), a = pose(i, n), b = pose(i, n + 1);
      r.x = lerp(a.x, b.x, e); r.z = lerp(a.z, b.z, e); r.vol = Math.sin(PI * Math.pow(g, .8)); r.f = g; r.n = n; r.auSol = false; return r;
    };
  }

  // =====================================================================================
  //  Corps : un animal sculpté (tubes, bosses, pelage), un seul maillage à squelette
  // =====================================================================================
  const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _n = V(), _q1 = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _qm = new T.Quaternion(), _m = new T.Matrix4();
  function Corps() { this.liste = []; this.b = {}; this.rang = {}; this.repos = {}; this.P = []; this.C = []; this.L = []; this.SI = []; this.SW = []; this.I = []; this.N = null; }
  Corps.prototype = {
    // os : place au repos dans le repère de l'animal (avant = +z, haut = +y, x à sa gauche)
    os(nom, parent, x, y, z) {
      const b = new T.Bone(); b.name = nom; this.rang[nom] = this.liste.length; this.liste.push(b); this.b[nom] = b; this.repos[nom] = V(x, y, z);
      const p = parent ? this.repos[parent] : null; b.position.set(x - (p ? p.x : 0), y - (p ? p.y : 0), z - (p ? p.z : 0)); if (parent) this.b[parent].add(b); return b;
    },
    // les quatre os les plus forts d'un sommet
    _poids(w) { const L = Object.keys(w).filter(k => w[k] > 1e-4).sort((a, b) => w[b] - w[a]).slice(0, 4); let s = 0; L.forEach(k => { s += w[k]; }); for (let i = 0; i < 4; i++) { this.SI.push(i < L.length ? this.rang[L[i]] : 0); this.SW.push(i < L.length ? w[L[i]] / s : 0); } },
    sommet(p, c, w, lum) { this.P.push(p[0], p[1], p[2]); this.C.push(c[0], c[1], c[2]); this.L.push(lum || 0); this._poids(w); return this.P.length / 3 - 1; },
    // tube le long d'anneaux { p: [x, y, z], r: rayon ou [large, haut], os: { nom: poids }, c } ; sub : anneaux ajoutés par lissage
    // o : { haut: [x, y, z], forme(angle, u) -> facteur, c(point, angle, u) -> couleur, sub, ferme: [début, fin], lum }
    tube(A, seg, o) {
      o = o || {}; const sub = o.sub || 1, n = A.length, E = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      const R = A.map(q => Array.isArray(q.r) ? q.r : [q.r, q.r]);
      for (let i = 0; i < n; i++) for (let j = 0; j < (i < n - 1 ? sub : 1); j++) {
        const t = j / sub, i0 = Math.max(0, i - 1), i2 = Math.min(n - 1, i + 1), i3 = Math.min(n - 1, i + 2), p = [0, 1, 2].map(d => cr(A[i0].p[d], A[i].p[d], A[i2].p[d], A[i3].p[d], t)), r = [0, 1].map(d => Math.max(.001, cr(R[i0][d], R[i][d], R[i2][d], R[i3][d], t))), w = {};
        for (const k in A[i].os) w[k] = (w[k] || 0) + A[i].os[k] * (1 - t); if (t) for (const k in A[i2].os) w[k] = (w[k] || 0) + A[i2].os[k] * t;
        E.push({ p, r, w, c: A[i].c ? (t && A[i2].c ? mixC(A[i].c, A[i2].c, t) : A[i].c) : null });
      }
      const m = E.length, haut = v3(o.haut || [0, 1, 0], V()), base = this.P.length / 3, tg = V(), bi = V(), no = V(), f = o.ferme || [1, 1];
      for (let i = 0; i < m; i++) {
        const a = E[Math.max(0, i - 1)].p, b = E[Math.min(m - 1, i + 1)].p; tg.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        bi.crossVectors(haut, tg); if (bi.lengthSq() < 1e-5) bi.set(1, 0, 0); bi.normalize(); no.crossVectors(tg, bi).normalize();
        for (let s = 0; s < seg; s++) {
          const an = s / seg * TAU, uu = i / (m - 1), k = o.forme ? o.forme(an, uu, i) : 1, x = Math.cos(an) * E[i].r[0] * k, y = Math.sin(an) * E[i].r[1] * k, p = [E[i].p[0] + bi.x * x + no.x * y, E[i].p[1] + bi.y * x + no.y * y, E[i].p[2] + bi.z * x + no.z * y];
          this.sommet(p, typeof o.c === 'function' ? o.c(p, an, uu) : E[i].c || o.c || [.5, .5, .5], E[i].w, o.lum);
        }
      }
      for (let i = 0; i < m - 1; i++) for (let s = 0; s < seg; s++) { const a = base + i * seg + s, b = base + i * seg + (s + 1) % seg, c = a + seg, d = b + seg; this.I.push(a, b, c, b, d, c); }
      for (const bout of [0, 1]) if (f[bout]) { const i = bout ? m - 1 : 0, p = E[i].p, c = this.sommet(p, typeof o.c === 'function' ? o.c(p, 0, bout) : E[i].c || o.c || [.5, .5, .5], E[i].w, o.lum); for (let s = 0; s < seg; s++) { const a = base + i * seg + s, b = base + i * seg + (s + 1) % seg; if (bout) this.I.push(a, b, c); else this.I.push(b, a, c); } }
      this.N = null; return base;
    },
    // géométrie quelconque, déjà orientée ; w : poids des os ; c : couleur ou fonction du point
    pose(g, w, c, lum) { const p = g.attributes.position, b = this.P.length / 3; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; this.sommet(q, typeof c === 'function' ? c(q) : c, typeof w === 'function' ? w(q) : w, lum); } if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(b + i); g.dispose(); this.N = null; return b; },
    boule(x, y, z, rx, ry, rz, w, c, lum, det) { const g = new T.IcosahedronGeometry(1, det == null ? 1 : det); g.scale(rx, ry, rz); g.translate(x, y, z); return this.pose(g, w, c, lum); },
    normales() {
      const n = this.P.length, N = this.N = new Float32Array(n), P = this.P, I = this.I, g = {};
      for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
      // sommets confondus (boules, bouts) : même normale
      for (let i = 0; i < n; i += 3) { const k = Math.round(P[i] * 2e3) + ',' + Math.round(P[i + 1] * 2e3) + ',' + Math.round(P[i + 2] * 2e3); (g[k] || (g[k] = [])).push(i); }
      for (const k in g) if (g[k].length > 1) { let x = 0, y = 0, z = 0; g[k].forEach(i => { x += N[i]; y += N[i + 1]; z += N[i + 2]; }); g[k].forEach(i => { N[i] = x; N[i + 1] = y; N[i + 2] = z; }); }
      for (let i = 0; i < n; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
      return N;
    },
    // bosses : [[x, y, z, rayon, force, dx, dy, dz]] poussent la peau le long de sa normale, ou dans la direction donnée
    bosses(L, de) {
      const N = this.normales(), P = this.P;
      for (let i = (de || 0) * 3; i < P.length; i += 3) { let nx = 0, ny = 0, nz = 0; for (const b of L) { const d2 = (P[i] - b[0]) ** 2 + (P[i + 1] - b[1]) ** 2 + (P[i + 2] - b[2]) ** 2, k = b[4] * Math.exp(-d2 / (b[3] * b[3])); if (Math.abs(k) < 1e-5) continue; if (b.length > 5) { nx += b[5] * k; ny += b[6] * k; nz += b[7] * k; } else { nx += N[i] * k; ny += N[i + 1] * k; nz += N[i + 2] * k; } } P[i] += nx; P[i + 1] += ny; P[i + 2] += nz; }
      this.N = null;
    },
    // repeint les sommets à partir de `de` : f(point, normale, couleur) -> couleur
    peindre(f, de) { const N = this.normales(); for (let i = de || 0; i < this.P.length / 3; i++) { const k = i * 3, c = f([this.P[k], this.P[k + 1], this.P[k + 2]], [N[k], N[k + 1], N[k + 2]], [this.C[k], this.C[k + 1], this.C[k + 2]]); this.C[k] = c[0]; this.C[k + 1] = c[1]; this.C[k + 2] = c[2]; } },
    // pelage : n mèches d'un triangle semées sur la peau. o : { n, long(p, n) (0 = rien), large, sens(p, n) -> [x, y, z], leve, c(p, n, hasard, couleur) }
    pelage(o) {
      const N = this.normales(), P = this.P, I = this.I, r = o.r, S = []; let tot = 0; const nI = o.fin || I.length;
      for (let i = o.de || 0; i < nI; i += 3) { _a.set(P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]); _b.set(P[I[i + 1] * 3], P[I[i + 1] * 3 + 1], P[I[i + 1] * 3 + 2]).sub(_a); _c.set(P[I[i + 2] * 3], P[I[i + 2] * 3 + 1], P[I[i + 2] * 3 + 2]).sub(_a); const ai = _d.crossVectors(_b, _c).length(), cx = _a.x + (_b.x + _c.x) / 3, cy = _a.y + (_b.y + _c.y) / 3, cz = _a.z + (_b.z + _c.z) / 3; tot += ai * (o.densite ? o.densite([cx, cy, cz]) : 1); S.push(tot); }
      const nor = [];
      for (let q = 0; q < o.n; q++) {
        const t = (q + r()) / o.n * tot; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; if (S[m] < t) a = m + 1; else b = m; }
        const i = (o.de || 0) + a * 3; let e = r(), f = r(); if (e + f > 1) { e = 1 - e; f = 1 - f; } const g = 1 - e - f, A = I[i], B = I[i + 1], D = I[i + 2], mix3 = (T, k) => T[A * 3 + k] * g + T[B * 3 + k] * e + T[D * 3 + k] * f;
        const p = [mix3(P, 0), mix3(P, 1), mix3(P, 2)]; _n.set(mix3(N, 0), mix3(N, 1), mix3(N, 2)).normalize(); const n = [_n.x, _n.y, _n.z], l = o.long(p, n) * (.75 + r() * .5); if (l <= .001) continue;
        v3(o.sens(p, n), _a); _a.addScaledVector(_n, -_a.dot(_n)).normalize(); const lv = (o.leve == null ? .5 : o.leve) * (.6 + r() * .8); _a.addScaledVector(_n, lv).normalize(); _b.crossVectors(_a, _n).normalize(); const an = (r() - .5) * .9; _b.applyAxisAngle(_n, an);
        const la = (o.large || .05) * (.7 + r() * .6), w = {}, pw = (v, k) => { for (let j = 0; j < 4; j++) { const x = this.SW[v * 4 + j]; if (x) { const id = this.liste[this.SI[v * 4 + j]].name; w[id] = (w[id] || 0) + x * k; } } }; pw(A, g); pw(B, e); pw(D, f);
        const c0 = [mix3(this.C, 0), mix3(this.C, 1), mix3(this.C, 2)], hz = r(), c = o.c ? o.c(p, n, hz, c0) : c0, cp = c.pointe || [c[0] * 1.25, c[1] * 1.25, c[2] * 1.25], bx = p[0] - _n.x * .012, by = p[1] - _n.y * .012, bz = p[2] - _n.z * .012;
        const v0 = this.sommet([bx - _b.x * la, by - _b.y * la, bz - _b.z * la], c, w); this.sommet([bx + _b.x * la, by + _b.y * la, bz + _b.z * la], c, w); this.sommet([bx + _a.x * l, by + _a.y * l, bz + _a.z * l], cp, w);
        I.push(v0, v0 + 1, v0 + 2); nor.push(v0, _n.x, _n.y, _n.z, _a.x, _a.y, _a.z);
      }
      (this.nPoils || (this.nPoils = [])).push(nor); this.N = null;
    },
    // o : { rugosite, reflet, ombre, grain, roche: [fréquence, force] (grain et strates de roche, dans le pixel) } ; rend le maillage, os compris
    maillage(o) {
      o = o || {}; const N = this.normales(), g = new T.BufferGeometry();
      (this.nPoils || []).forEach(L => { for (let i = 0; i < L.length; i += 7) for (let j = 0; j < 3; j++) { const k = (L[i] + j) * 3, t = j === 2 ? .45 : .1; _a.set(L[i + 1] + L[i + 4] * t, L[i + 2] + L[i + 5] * t, L[i + 3] + L[i + 6] * t).normalize(); N[k] = _a.x; N[k + 1] = _a.y; N[k + 2] = _a.z; } });
      g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setAttribute('aL', new T.Float32BufferAttribute(this.L, 1));
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.SW, 4)); g.setIndex(this.I);
      const U = this.u = { uBordC: { value: V(0, 0, 0) }, uLum: { value: 1 }, uDis: { value: 0 }, uDisC: { value: V(3, 2, 1) }, uDisF: { value: o.grain || 5 }, uRoc: { value: new T.Vector2(...(o.roche || [0, 0])) } };
      const m = new T.MeshStandardMaterial({ vertexColors: true, skinning: true, side: T.DoubleSide, roughness: o.rugosite == null ? .9 : o.rugosite, metalness: 0, envMapIntensity: o.reflet == null ? .5 : o.reflet });
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = 'attribute float aL; varying float vL; varying vec3 vR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL; vR = position;');
        sh.fragmentShader = 'varying float vL; varying vec3 vR; uniform vec3 uBordC; uniform float uLum; uniform float uDis; uniform vec3 uDisC; uniform float uDisF; uniform vec2 uRoc;' + BRUIT3 + '\n' + sh.fragmentShader
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;') // les mèches sont vues des deux côtés : même éclairage
          .replace('#include <color_fragment>', `#include <color_fragment>
            if ( uRoc.y > 0. ) { float ra = mn( vR * uRoc.x ), rb = mn( vR * uRoc.x * 3.3 + 7. ), rs = sin( vR.y * uRoc.x * 3.1 + ra * 9. ); diffuseColor.rgb *= 1. + uRoc.y * ( ( ra * .5 + rb * .5 - .5 ) * 1.7 + .16 * rs - .3 * smoothstep( .8, .98, rs ) ); }`)
          .replace('#include <emissivemap_fragment>', `
            float mBord = 1. - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0., 1. );
            totalEmissiveRadiance += diffuseColor.rgb * vL * uLum + uBordC * mBord * mBord * mBord;
            if ( uDis > 0. ) { float mdn = mn( vR * uDisF ) * .65 + mn( vR * uDisF * 2.7 ) * .35, mde = mdn - uDis * 1.12 + .06; if ( mde < 0. ) discard; totalEmissiveRadiance += uDisC * smoothstep( .16, 0., mde ) * min( 1., uDis * 6. ); }`);
      };
      m.customProgramCacheKey = () => 'mytheCorps';
      const me = this.mesh = new T.SkinnedMesh(g, m); me.frustumCulled = false; me.castShadow = o.ombre !== false; me.receiveShadow = true;
      this.liste.forEach(b => { if (!b.parent) me.add(b); }); me.updateMatrixWorld(true); this.sk = new T.Skeleton(this.liste); me.bind(this.sk);
      this.P = this.C = this.L = this.SI = this.SW = this.I = this.N = this.nPoils = null; return me;
    },
    tourne(nom, x, y, z) { const b = this.b[nom]; b.rotation.set(x || 0, y || 0, z || 0, 'YXZ'); return b; },
    monde(nom, d) { const b = this.b[nom]; b.updateWorldMatrix(true, false); return (d || V()).setFromMatrixPosition(b.matrixWorld); },
    // Patte à trois segments : noms = [cuisse, jambe, canon, pied], le quatrième os est au sol. cible : place du pied (repère du monde).
    // sens : 1 = l'articulation du haut plie vers l'avant (genou), -1 vers l'arrière (coude). bascule : inclinaison du canon vers l'avant. pointe : bascule du pied.
    patte(noms, cible, cap, sens, bascule, pointe) {
      const B = noms.map(n => this.b[n]), pa = B[0].parent; pa.updateWorldMatrix(true, false); this.mesh.getWorldQuaternion(_qm); const S = this.mesh.getWorldScale(_e).x;
      const h = _a.copy(B[0].position).applyMatrix4(pa.matrixWorld), L = [1, 2, 3].map(i => B[i].position.length() * S), fx = Math.sin(cap), fz = Math.cos(cap), cb = Math.cos(bascule || 0) * L[2], sb = Math.sin(bascule || 0) * L[2];
      const ch = _b.set(cible.x + fx * sb, cible.y + cb, cible.z + fz * sb), v = _c.copy(ch).sub(h); let D = v.length(); v.divideScalar(D || 1); const mx = (L[0] + L[1]) * .995, mn = Math.abs(L[0] - L[1]) * 1.02 + .001; D = clamp(D, mn, mx); ch.copy(h).addScaledVector(v, D);
      const ca = clamp((L[0] * L[0] + D * D - L[1] * L[1]) / (2 * L[0] * D), -1, 1), sa = Math.sqrt(1 - ca * ca), po = _d.set(fx * sens, 0, fz * sens); po.addScaledVector(v, -po.dot(v)).normalize();
      const ge = h.clone().addScaledVector(v, L[0] * ca).addScaledVector(po, L[0] * sa), dirs = [ge.clone().sub(h), ch.clone().sub(ge), V(cible.x, cible.y, cible.z).sub(ch)];
      pa.getWorldQuaternion(_q3);
      for (let i = 0; i < 3; i++) { _n.copy(B[i + 1].position).normalize().applyQuaternion(_qm); _q1.setFromUnitVectors(_n, dirs[i].normalize()).multiply(_qm); B[i].quaternion.copy(_q3).invert().multiply(_q1); _q3.copy(_q1); }
      _q1.setFromAxisAngle(_n.set(0, 1, 0), cap); _q2.setFromAxisAngle(_n.set(1, 0, 0), pointe || 0); _q1.multiply(_q2); B[3].quaternion.copy(_q3).invert().multiply(_q1);
    }
  };

  // =====================================================================================
  //  Particules, anneaux, éclairs, rubans, lueurs, plantes
  // =====================================================================================
  const AX = 'vec3 dr = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ), ht = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );';
  function carres(n) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = n; return g; }
  const inst = (g, nom, L, k) => g.setAttribute(nom, new T.InstancedBufferAttribute(new Float32Array(L), k));
  function objetFx(g, m, ordre) { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre || 7; return o; }
  const FORMES = { rond: 0, fumee: 1, plume: 2, feuille: 3, etincelle: 4, oiseau: 5 };
  // { p, v, t0, vie, taille, c, add (0 = fumée, 1 = lumière), forme, g (chute, négatif = monte), tour (tourbillon), etire }
  function particules(L, q) {
    if (q < 2) L = L.filter((p, i) => p.cle || i % (q === 1 ? 2 : 4) === 0); const n = L.length, A = [], B = [], D = [], E = [];
    L.forEach((p, i) => { const v = p.v || [0, 0, 0], c = p.c || [1, 1, 1]; A.push(p.p[0], p.p[1], p.p[2], p.t0 || 0); B.push(v[0], v[1], v[2], p.vie || 2); D.push(c[0], c[1], c[2], p.add == null ? 1 : p.add); E.push((p.taille || .1) * (q < 2 && !p.cle && !p.add ? 1.25 : 1), FORMES[p.forme || 'rond'], (i * .6180339) % 1, p.g || 0, p.tour || 0, p.a == null ? 1 : p.a); });
    const g = carres(n); inst(g, 'iA', A, 4); inst(g, 'iB', B, 4); inst(g, 'iC', D, 4); inst(g, 'iD', E.filter((x, i) => i % 6 < 4), 4); inst(g, 'iE', E.filter((x, i) => i % 6 > 3), 2);
    const U = { uT: { value: 0 }, uF: { value: 1 } };
    const m = new T.ShaderMaterial(Object.assign({ uniforms: U, side: T.DoubleSide, // plumes et feuilles se retournent
      vertexShader: `attribute vec4 iA, iB, iC, iD; attribute vec2 iE; uniform float uT; varying vec2 vQ; varying vec4 vC; varying vec4 vI; varying vec3 vW;
        void main(){
          float a = uT - iA.w, vie = a / iB.w; if( vie < 0. || vie > 1. ){ gl_Position = vec4( 2., 2., 2., 1. ); return; }
          float s = iD.z, f = iD.y; ${AX}
          vec3 p = iA.xyz + iB.xyz * ( f > 4.5 ? a : ( 1. - exp( -a * .9 ) ) / .9 ) - vec3( 0., iD.w * a * a * .5, 0. );
          p += iE.x * vec3( sin( a * ( 1.1 + s ) + s * 40. ), .5 * sin( a * ( 1.7 - s ) + s * 90. ), cos( a * ( .9 + s ) + s * 70. ) ) * min( 1., a );
          float t = iD.x * ( f == 1. ? .55 + .9 * sqrt( vie ) : f == 4. ? 1. - vie * .6 : 1. ), an = f == 1. ? s * 6.28 + a * ( s - .5 ) * .3 : ( f == 2. || f == 3. ) ? s * 6.28 + sin( a * ( 1.5 + s * 2. ) + s * 9. ) * 1.1 : 0.;
          float ca = cos( an ), sa = sin( an ); vec2 k = vec2( position.x * ca - position.y * sa, position.x * sa + position.y * ca );
          if( f == 2. || f == 3. ) k = vec2( ca * position.y - sa * position.x * ( .25 + .75 * abs( cos( a * 2.3 + s * 20. ) ) ), sa * position.y + ca * position.x * ( .25 + .75 * abs( cos( a * 2.3 + s * 20. ) ) ) );
          if( f > 4.5 ) k = position.xy;
          vec3 w = ( modelMatrix * vec4( p, 1. ) ).xyz + ( dr * k.x + ht * k.y ) * t; vec4 mv = viewMatrix * vec4( w, 1. );
          float al = f == 1. ? smoothstep( 0., .25, vie ) * ( 1. - smoothstep( .55, 1., vie ) ) : smoothstep( 0., .12, vie ) * ( 1. - smoothstep( .6, 1., vie ) );
          if( f == 1. ) al *= smoothstep( iD.x * .35, iD.x * 1.5, -mv.z ); // une fumée trop proche s'efface
          vQ = position.xy; vC = iC; vI = vec4( al * iE.y, s, f, a ); vW = w; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying vec4 vI; varying vec3 vW; uniform float uF;${BRUIT3}
        void main(){
          float r = length( vQ ), a = 0., f = vI.z; vec3 c = vC.rgb;
          if( f < .5 ) a = pow( max( 0., 1. - r ), 2. );
          else if( f < 1.5 ){ float n = mn( vec3( vQ * 1.7 + vI.y * 50., vI.w * .16 + vI.y * 9. ) ) * .65 + mn( vec3( vQ * 4.1 - vI.y * 30., vI.w * .22 ) ) * .35; a = smoothstep( 0., .9, ( 1. - r ) * ( .35 + 1.3 * n ) ); c *= .82 + .36 * n + .12 * vQ.y; }
          else if( f < 2.5 ){ float y = vQ.y * .5 + .5, l = .30 * sin( min( 1., y * 1.15 + .04 ) * 3.14 ) * ( .6 + .4 * y ), x = abs( vQ.x + .12 * sin( y * 2.6 ) ); a = smoothstep( l, l * .72, x ) * ( .72 + .28 * sin( ( y * 26. - x * 22. ) ) ); a = max( a, smoothstep( .045, .01, x ) * step( .02, y ) ); c *= .75 + .5 * y; }
          else if( f < 3.5 ){ float y = vQ.y * .5 + .5, l = .42 * sin( y * 3.14 ); a = smoothstep( l, l * .8, abs( vQ.x ) ); c *= .8 + .4 * y; }
          else if( f < 4.5 ){ float d = max( abs( vQ.x ) * 5. + abs( vQ.y ) * .9, 0. ), e = max( abs( vQ.y ) * 5. + abs( vQ.x ) * .9, 0. ); a = pow( max( 0., 1. - r ), 3. ) + .7 * pow( max( 0., 1. - min( d, e ) ), 2. ); }
          else { float b = sin( vI.w * ( 13. + vI.y * 6. ) + vI.y * 9. ) * .55 + .1, x = abs( vQ.x ), y = vQ.y - b * x * ( 1.5 - x ) + .12 * x; a = smoothstep( .16 * ( 1.05 - x ), .06 * ( 1.05 - x ), abs( y ) ) * step( x, .98 ); }
          a *= vI.x * uF; if( a < .003 ) discard;
          #ifdef DIRECT
            c *= mix( 1., .42, vC.a );
          #endif
          gl_FragColor = vec4( c, 1. );${SORTIE}
          gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1. - vC.a ) );
        }` }, FONDU));
    const o = objetFx(g, direct(m, q), 8); o.maj = t => { U.uT.value = t; }; o.force = f => { U.uF.value = f; o.visible = f > .003; }; return o;
  }
  // anneaux qui s'ouvrent : { p, dir, t0, vie, r0, r1, c, ep (épaisseur), a }
  function onde(L) {
    const A = [], B = [], D = [], E = []; L.forEach(o => { const d = v3(o.dir || [0, 1, 0], V()).normalize(), c = o.c || [1, 1, 1]; A.push(o.p[0], o.p[1], o.p[2], o.t0); B.push(d.x, d.y, d.z, o.vie); D.push(c[0], c[1], c[2], o.a == null ? 1 : o.a); E.push(o.r0 || .2, o.r1 || 6, o.ep || .25, o.avance || 0); });
    const g = carres(L.length); inst(g, 'iA', A, 4); inst(g, 'iB', B, 4); inst(g, 'iC', D, 4); inst(g, 'iD', E, 4); const U = { uT: { value: 0 } };
    const m = new T.ShaderMaterial(Object.assign({ uniforms: U, side: T.DoubleSide,
      vertexShader: `attribute vec4 iA, iB, iC, iD; uniform float uT; varying vec2 vQ; varying vec4 vC; varying vec3 vE;
        void main(){ float vie = ( uT - iA.w ) / iB.w; if( vie < 0. || vie > 1. ){ gl_Position = vec4( 2., 2., 2., 1. ); return; }
          vec3 n = iB.xyz, a = normalize( cross( abs( n.y ) > .9 ? vec3( 1., 0., 0. ) : vec3( 0., 1., 0. ), n ) ), b = cross( n, a ); float e = 1. - pow( 1. - vie, 1.8 ), r = mix( iD.x, iD.y, e ) * 1.25;
          vQ = position.xy * 1.25; vC = vec4( iC.rgb, iC.a * pow( 1. - vie, 1.3 ) * smoothstep( 0., .06, vie ) ); vE = vec3( iD.z * ( .4 + .8 * vie ), iA.w, vie );
          gl_Position = projectionMatrix * modelViewMatrix * vec4( iA.xyz + n * iD.w * e + ( a * position.x + b * position.y ) * r, 1. ); }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying vec3 vE;${BRUIT3}
        void main(){ float r = length( vQ ); vec2 d = vQ / max( r, .001 ); float n = mn( vec3( d * 2.6, vE.y * 3. + vE.z ) ) * .6 + mn( vec3( d * 7., vE.y + r * 3. ) ) * .4;
          float x = ( r - 1. + ( n - .5 ) * .10 ) / vE.x, a = ( x > 0. ? exp( -x * x * 14. ) : exp( -x * x * 1.6 ) ) * ( .35 + .9 * n ) * vC.a; if( a < .004 ) discard;
          gl_FragColor = vec4( vC.rgb, 1. );${SORTIE} gl_FragColor = vec4( gl_FragColor.rgb * a, a * .12 ); }` }, FONDU));
    const o = objetFx(g, m, 9); o.maj = t => { U.uT.value = t; }; return o;
  }
  // Traits de lumière. { segs: [{ a, b, w0, w1, o0, o1 }] } (o : ordre d'apparition, 0 à 1) ou { de, vers, branches, graine } pour un éclair tiré au sort ;
  // t0, pousse (durée d'apparition), vie, fond (durée du fondu final), c, large, scintille
  function eclairs(L, q) {
    const P = [], A = [], B = [], D = [], E = [], I = []; let n = 0;
    const seg = (a, b, w0, w1, o0, o1, o) => { const c = o.c || [1.6, 1.9, 3]; for (let j = 0; j < 4; j++) { const f = j > 1, p = f ? b : a; P.push(p[0], p[1], p[2]); A.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.push(j % 2 ? 1 : -1, f ? w1 : w0, f ? o1 : o0, o.scintille == null ? 1 : o.scintille); D.push(o.t0, o.pousse || .08, o.vie || .4, o.fond || .3); E.push(c[0], c[1], c[2]); } I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; };
    const tire = (de, vers, o, r, w, o0, o1, prof) => {
      let pts = [de, vers], am = Math.hypot(vers[0] - de[0], vers[1] - de[1], vers[2] - de[2]) * .16; for (let k = 0; k < (prof ? 3 : 4); k++) { const q = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; q.push([0, 1, 2].map(d => (a[d] + b[d]) / 2 + (r() - .5) * am * (d === 1 ? .5 : 1)), b); } pts = q; am *= .52; }
      const m = pts.length - 1; for (let i = 0; i < m; i++) { const f = i / m, g = (i + 1) / m; seg(pts[i], pts[i + 1], w * (prof ? 1 - f * .8 : 1), w * (prof ? 1 - g * .8 : 1), lerp(o0, o1, f), lerp(o0, o1, g), o); if (prof < 2 && r() < (o.branches == null ? .3 : o.branches) * (prof ? .5 : 1) && i < m - 2) { const l = Math.hypot(vers[0] - de[0], vers[1] - de[1], vers[2] - de[2]) * (.18 + r() * .25), an = r() * TAU; tire(pts[i + 1], [pts[i + 1][0] + Math.cos(an) * l * .7, pts[i + 1][1] - l * (.5 + r() * .5), pts[i + 1][2] + Math.sin(an) * l * .7], o, r, w * .5, lerp(o0, o1, g), Math.min(1, lerp(o0, o1, g) + .3), prof + 1); } }
    };
    L.forEach((o, i) => { if (o.segs) o.segs.forEach(s => seg(s.a, s.b, s.w0, s.w1, s.o0, s.o1, o)); else tire(o.de, o.vers, o, RNG((o.graine || 7) + i * 31), o.large || .12, 0, 1, 0); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(A, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 4)); g.setAttribute('aD', new T.Float32BufferAttribute(D, 4)); g.setAttribute('aE', new T.Float32BufferAttribute(E, 3)); g.setIndex(I);
    const U = { uT: { value: 0 } }, m = new T.ShaderMaterial(Object.assign({ uniforms: U, side: T.DoubleSide,
      vertexShader: `attribute vec3 aA, aE; attribute vec4 aB, aD; uniform float uT; varying float vX; varying vec4 vC;
        void main(){ float a = uT - aD.x, av = a / aD.y; if( a < 0. || a > aD.z ){ gl_Position = vec4( 2., 2., 2., 1. ); return; }
          vec4 mv = modelViewMatrix * vec4( position, 1. ); vec3 d = ( modelViewMatrix * vec4( aA, 0. ) ).xyz, s = normalize( cross( d, mv.xyz ) );
          float w = max( aB.y, -mv.z * .0016 ) * 2.6 * smoothstep( 0., .12, av - aB.z ); mv.xyz += s * aB.x * w + normalize( d ) * ( aB.x * 0. );
          float sc = mix( 1., .55 + .45 * sin( uT * 61. + aD.x * 9. ) * sin( uT * 37. ), aB.w ); vX = aB.x; vC = vec4( aE, ( 1. - smoothstep( aD.z - aD.w, aD.z, a ) ) * sc ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vX; varying vec4 vC; void main(){ float x = abs( vX ), a = exp( -x * x * 26. ) + .22 * pow( 1. - x, 2. ), f = .55 + 1.1 * exp( -x * x * 60. );
#ifdef DIRECT
f *= .4;
#endif
gl_FragColor = vec4( vC.rgb * f, 1. );${SORTIE} gl_FragColor = vec4( gl_FragColor.rgb * a * vC.a, 0. ); }` }, FONDU));
    const o = objetFx(g, direct(m, q), 9); o.maj = t => { U.uT.value = t; o.visible = L.some(e => t >= e.t0 && t <= e.t0 + (e.vie || .4)); }; return o;
  }
  // rubans de lumière au sol : { pts: [[x, z]], large, c, t0, duree (temps de parcours), vie }
  function trainees(L, hauteur, q) {
    const P = [], A = [], B = [], D = [], I = []; let n = 0;
    L.forEach(o => {
      const ch = chemin(o.pts), N = Math.max(6, Math.round(ch.longueur / (q === 2 ? .45 : q === 1 ? .8 : 1.3))), c = o.c || [1, .8, .4], p = {};
      for (let i = 0; i <= N; i++) { const f = i / N; ch.a(f * ch.longueur, p); const w = (typeof o.large === 'function' ? o.large(f) : o.large || .4); for (let s = -1; s <= 1; s++) { const x = p.x + p.tz * w * s, z = p.z - p.tx * w * s; P.push(x, hauteur(x, z) + (o.dy || .14) + (s ? 0 : .05), z); A.push(s, f, f * ch.longueur); B.push(o.t0, o.duree || 2, o.vie || 5); D.push(c[0], c[1], c[2]); } }
      for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) { const a = n + i * 3 + s; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } n += (N + 1) * 3;
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(A, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(B, 3)); g.setAttribute('aD', new T.Float32BufferAttribute(D, 3)); g.setIndex(I);
    const U = { uT: { value: 0 } }, m = new T.ShaderMaterial(Object.assign({ uniforms: U, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec3 aA, aB, aD; uniform float uT; varying vec3 vA; varying vec4 vC; void main(){ float a = uT - aB.x, av = a / aB.y * 1.15; vA = aA; vC = vec4( aD, smoothstep( 0., .15, av - aA.y ) * ( 1. - smoothstep( aB.z * .7, aB.z, a ) ) * ( 1. + 2.2 * exp( -max( 0., av - aA.y ) * 9. ) ) ); if( a < 0. || a > aB.z ) gl_Position = vec4( 2., 2., 2., 1. ); else gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: `uniform float uT; varying vec3 vA; varying vec4 vC;${BRUIT3} void main(){ float x = abs( vA.x ), n = mn( vec3( vA.x * 1.6, vA.z * .9 - uT * 2.2, uT * .3 ) ), k = mn( vec3( vA.x * 5., vA.z * 3. - uT * 4.5, 3. ) ); float a = ( .5 * exp( -x * x * 5. ) + 1.1 * exp( -x * x * 40. ) + .9 * smoothstep( .62, .8, k ) * ( 1. - x ) ) * ( .45 + .9 * n ) * vC.a * smoothstep( 1., .8, x ); if( a < .004 ) discard;
#ifdef DIRECT
a = min( a, 1.2 ) * .6;
#endif
gl_FragColor = vec4( vC.rgb, 1. );${SORTIE} gl_FragColor = vec4( gl_FragColor.rgb * a, a * .15 ); }` }, FONDU));
    const o = objetFx(g, direct(m, q), 6); o.maj = t => { U.uT.value = t; }; return o;
  }
  // n halos que l'on déplace à chaque image
  function lueurs(n) {
    const g = carres(n), a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), c = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); a.setUsage(T.DynamicDrawUsage); c.setUsage(T.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iC', c);
    const m = new T.ShaderMaterial(Object.assign({
      vertexShader: `attribute vec4 iA; attribute vec3 iC; varying vec2 vQ; varying vec3 vC; void main(){ if( iA.w <= 0. ){ gl_Position = vec4( 2., 2., 2., 1. ); return; } ${AX} vec3 w = ( modelMatrix * vec4( iA.xyz, 1. ) ).xyz; w += normalize( cameraPosition - w ) * .06 + ( dr * position.x + ht * position.y ) * iA.w; vQ = position.xy; vC = iC; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = length( vQ ), a = pow( max( 0., 1. - r ), 2.6 ) * .55 + 1.2 * exp( -r * r * 90. ); if( r > 1. ) discard; gl_FragColor = vec4( vC, 1. );${SORTIE} gl_FragColor = vec4( gl_FragColor.rgb * a, 0. ); }` }, FONDU));
    const o = objetFx(g, m, 10); o.poser = (i, x, y, z, t, r, v, b) => { a.setXYZW(i, x, y, z, t); c.setXYZ(i, r, v, b); a.needsUpdate = c.needsUpdate = true; }; return o;
  }
  // plantes de la cinématique : { x, z, t0 (sort de terre), t1 (se fane, facultatif), taille, c, genre: 'fleur' | 'fougere' | 'herbe', y }
  function floraison(L, sol, q) {
    if (q < 2) L = L.filter((p, i) => i % (q === 1 ? 2 : 4) === 0);
    const P = [], N = [], K = [], I = []; let n = 0; const quad = (pts, k) => { pts.forEach(p => { P.push(p[0], p[1], p[2]); K.push(k, p[3] || 0); }); for (let i = 1; i < pts.length - 1; i++) I.push(n, n + i, n + i + 1); n += pts.length; };
    // genre de pièce : 0 tige, 1 feuille (x = angle, y = distance le long de la feuille, z = demi-largeur), 2 pétale (idem), 3 cœur
    for (let i = 0; i < 2; i++) { const a = i * PI / 2, c = Math.cos(a) * .018, s = Math.sin(a) * .018; quad([[-c, 0, -s], [c, 0, s], [c, 1, s], [-c, 1, -s]], 0); }
    const NF = 5, NP = 7; for (let i = 0; i < NF; i++) { const a = i / NF * TAU + .4; quad([[a, 0, 0, i / NF], [a, .5, .1, i / NF], [a, 1, 0, i / NF], [a, .5, -.1, i / NF]], 1); }
    for (let i = 0; i < NP; i++) { const a = i / NP * TAU; quad([[a, 0, 0], [a, .62, .155], [a, 1, 0], [a, .62, -.155]], 2); }
    quad([0, 1, 2, 3, 4].map(i => [Math.cos(i / 5 * TAU) * .075, .02, -Math.sin(i / 5 * TAU) * .075]), 3);
    for (let i = 0; i < n; i++) N.push(0, 1, 0);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 2)); g.setIndex(I); g.instanceCount = L.length;
    const A = [], B = [], D = []; L.forEach((p, i) => { const c = p.c || [1, .8, .3]; A.push(p.x, p.y == null ? sol(p.x, p.z) : p.y, p.z, p.taille || .4); B.push(p.t0, p.t1 || 1e4, (i * .6180339) % 1, p.genre === 'fougere' ? 1 : p.genre === 'herbe' ? 2 : 0); D.push(c[0], c[1], c[2]); });
    inst(g, 'iA', A, 4); inst(g, 'iB', B, 4); inst(g, 'iC', D, 3);
    const U = { uT: { value: 0 }, uV: { value: 0 } }, m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8, envMapIntensity: .5 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec2 aK; attribute vec4 iA, iB; attribute vec3 iC; uniform float uT; uniform float uV; varying vec3 vFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        float a = uT - iB.x, pz = clamp( a / .75, 0., 1. ), po = pz - 1.; pz = a < 0. ? 0. : 1. + 2.6 * po * po * po + 1.6 * po * po; pz *= 1. - smoothstep( iB.y, iB.y + 1., uT );
        float ou = smoothstep( .35, 1.15, a ), an = iB.z * 6.28, k = aK.x, ge = iB.w; vec3 q = vec3( 0. ), tete = vec3( .10 * sin( an * 3. ), .9 + .2 * fract( iB.z * 7. ), .10 * cos( an * 5. ) );
        if( k < .5 ){ q = position; q.xz += tete.xz * position.y * position.y; q.y *= tete.y; if( ge > .5 ) q *= 0.; vFl = vec3( .10, .22, .05 ); }
        else if( k < 1.5 ){ float w = mix( .25, 1.15, ou ) * ( ge > 1.5 ? .5 : 1. ), l = ( ge > .5 ? .95 : .5 ) * ( .8 + .4 * fract( aK.y * 3.7 + iB.z ) ), al = position.x + an; w += position.y * ( ge > .5 ? .75 : .45 ); vec3 d = vec3( sin( al ), 0., cos( al ) ); q = ( d * sin( w ) + vec3( 0., cos( w ), 0. ) ) * position.y * l + vec3( d.z, 0., -d.x ) * position.z * ( ge > .5 ? 1.1 : .8 ); q.y += .05; vFl = mix( vec3( .09, .20, .04 ), vec3( .22, .42, .10 ), position.y ) * ( ge > .5 ? iC * 2. : vec3( 1. ) ); }
        else { float w = mix( .12, 1.02, ou ), al = position.x + an; vec3 d = vec3( sin( al ), 0., cos( al ) ); q = k < 2.5 ? ( d * sin( w ) + vec3( 0., cos( w ), 0. ) ) * position.y * .36 + vec3( d.z, 0., -d.x ) * position.z * 1.1 : position * ( .5 + .5 * ou ) + vec3( 0., .02, 0. ); q += tete; if( ge > .5 ) q *= 0.; vFl = k < 2.5 ? iC * ( .55 + .6 * position.y ) : vec3( .75, .48, .06 ); }
        float ve = sin( uT * 2.2 + iA.x * .8 + iA.z * .6 ) * .05 + uV; q.xz += vec2( ve, ve * .5 ) * q.y * q.y; vFl *= 1. + .8 * exp( -max( a, 0. ) * 2.2 );
        vec3 transformed = iA.xyz + q * iA.w * pz;`);
      sh.fragmentShader = 'varying vec3 vFl;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;').replace('#include <color_fragment>', 'diffuseColor.rgb = vFl;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vFl * .1;');
    };
    m.customProgramCacheKey = () => 'mytheFleur';
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.maj = (t, vent) => { U.uT.value = t; U.uV.value = vent || 0; }; return o;
  }
  function ombre(q) {
    if (q > 0) { const o = new T.Object3D(); o.poser = () => {}; return o; }
    const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10, uniforms: { uA: { value: .5 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){ float r = length( vUv - .5 ) * 2.; gl_FragColor = vec4( .01, .015, .02, uA * smoothstep( 1., .2, r ) ); }' }));
    m.renderOrder = 2; m.frustumCulled = false; m.poser = (x, y, z, rx, rz, cap, a) => { m.position.set(x, y + .08, z); m.rotation.y = cap || 0; m.scale.set(rx, 1, rz); m.material.uniforms.uA.value = a == null ? .5 : a; m.visible = a == null || a > .01; }; return m;
  }

  // =====================================================================================
  //  Le cadre
  // =====================================================================================
  // jour et nuit : mêmes valeurs que dans ciel.js (elles n'y sont pas exportées)
  const JOUR = { sol: new T.Color(1, .82, .6), iSol: 3, ciel: new T.Color(.56, .70, .98), terre: new T.Color(.78, .70, .58), iHemi: .68, brume: new T.Color(.66, .74, .86) };
  const NUIT = { sol: new T.Color(.56, .68, 1), iSol: .95, ciel: new T.Color(.22, .32, .62), terre: new T.Color(.06, .09, .12), iHemi: .55, brume: new T.Color(.035, .06, .12) };
  const FOV = 42;
  // moteur : { scene, camera, controls, ciel, rendu, monde(), libre(b) -> pieds ligneux affichés, apres() }
  function creer(M) {
    const { camera, controls } = M; let S = null; // S : la cinématique en cours
    const api = {
      get actif() { return !!S; },
      etat: () => S ? { id: S.id, t: S.t, k: S.t / S.def.duree, duree: S.def.duree } : null,
      connus: () => Object.keys(LISTE),
      // place la cinématique à un instant (essais)
      allerA(k) { if (S) { S.t = clamp(k, 0, 1) * S.def.duree; S.force = true; } },
      lancer(id, o) {
        const def = LISTE[id], r = M.monde(); if (S || !def || !r || !r.geo.ile) return false; o = o || {};
        const geo = r.geo, q = M.rendu.qualite, grp = new T.Group(); grp.name = 'mythe:' + id;
        const sol = (x, z) => r.terrain.hauteur(x, z), hauteur = (x, z) => Math.max(sol(x, z), geo.WATER_Y);
        const arbres = M.arbres(), ce = G.CENTERS[def.milieu] || [0, 0], ctx = {
          G, T, geo, scene: grp, centre: ce.slice(), q, qualite: q, get RM() { return G.RM; }, get portrait() { return camera.aspect < .8; }, hasard: RNG(1000 + id.length * 77 + id.charCodeAt(0)), sol, hauteur, arbres,
          libre: (x, z, parmi) => { let d = 1e9; for (const a of parmi || arbres) d = Math.min(d, Math.hypot(a.x - x, a.z - z) - a.r); return d; },
          // sous-ensemble espacé d'au moins e : ce qu'on garde d'un bois très planté
          clairsemer: (L, e) => { const garde = []; L.map((a, i) => [(i * .6180339) % 1, a]).sort((a, z) => a[0] - z[0]).forEach(([, a]) => { if (garde.every(g => Math.hypot(g.x - a.x, g.z - a.z) > e)) garde.push(a); }); return garde; },
          particules: L => particules(L, q), onde, eclairs: L => eclairs(L, q), trainees: L => trainees(L, hauteur, q), lueurs, floraison: L => floraison(L, sol, q), ombre: () => ombre(q), corps: () => new Corps(), chemin, pas, courbe, rampe, vue: { pos: camera.position.clone(), cible: controls.target.clone() }
        };
        let inst; try { inst = def.creer(ctx); } catch (e) { if (window.console) console.warn('Sylve : cinématique « ' + id + ' » indisponible.', e); liberer(grp); return false; }
        if (inst.objet && inst.objet.parent !== grp) grp.add(inst.objet);
        grp.traverse(m => { if (m.castShadow) m.layers.enable(2); });
        S = { id, def, inst, ctx, ec: inst.ecarte ? arbres.filter(a => inst.ecarte(a)).map(a => a.it) : [], ecV: 0, grp, r, t: 0, reel: 0, n: 0, net: !!o.net, fin: o.fin, pose: false, env: {}, vEnv: null, voile: voile(), av: { pos: V(), q: new T.Quaternion(), cible: V(), up: V(), sol: new T.Color(), hC: new T.Color(), hT: new T.Color(), br: new T.Color(), dir: V(), sC: new T.Color(), sT: new T.Color(), vu: V(), sai: new T.Vector4(), on: new T.Vector4(), onC: new T.Color(), sp: V(), st: V() } };
        r.grp.add(grp); S.voile.frustumCulled = false; M.scene.add(S.voile); addEventListener('keydown', touche, true); M.apres(); return true;
      },
      stop() { return finir(true); },
      // début d'image : les vraies valeurs reviennent
      rendre() {
        if (!S || !S.pose) return; const a = S.av, c = M.ciel, sc = M.scene; S.pose = false; if (S.ambPose) { S.ambPose = false; S.r.ambiance.objet.visible = true; }
        if (S.camPose) { S.camPose = false; camera.position.copy(a.pos); camera.quaternion.copy(a.q); camera.up.copy(a.up); controls.target.copy(a.cible); camera.fov = a.fov; const v = camera.view; if (v && S.vue && v.offsetX === S.vue[2] && v.offsetY === S.vue[3]) { v.offsetX = S.vue[0]; v.offsetY = S.vue[1]; } S.vue = null; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
        if (S.lumPose) { S.lumPose = false; c.soleil.color.copy(a.sol); c.soleil.intensity = a.iS; c.hemi.color.copy(a.hC); c.hemi.groundColor.copy(a.hT); c.hemi.intensity = a.iH; sc.fog.color.copy(a.br); sc.fog.density = a.de; u.uNuit.value = a.nuit; u.uSoleilDir.value.copy(a.dir); u.uSoleilCouleur.value.copy(a.sC); u.uSoleilTeinte.value.copy(a.sT); u.uSoleilVue.value.copy(a.vu); u.uPluie.value = a.pl; u.uSaison.value.copy(a.sai); u.uOnde.value.copy(a.on); u.uOndeC.value.copy(a.onC); c.soleil.position.copy(a.sp); c.soleil.target.position.copy(a.st); c.soleil.target.updateMatrixWorld(); sc.environment = a.env; }
      },
      // après la caméra du jeu, avant le tri du champ : l'animal, puis la caméra. Rend faux si la cinématique vient de finir.
      vue(dt) {
        const D = S.def, rm = G.RM, du = D.duree; S.n++;
        if (S.force) { S.force = false; if (S.t >= du) S.t = du; } else if (S.n > 1 && !api.fige) { S.reel += dt; if (!rm) S.t += dt; }
        if (rm) { S.t = (D.image == null ? .5 : D.image) * du; if (S.reel >= Math.max(6, du / 2)) { finir(false); return false; } }
        else if (S.t >= du && !api.fige) { finir(false); return false; }
        const t = S.t, k = t / du, moi = S; if (rm && S.kVu === k && !S.redessine) { /* image fixe : l'animal ne bouge plus */ } else S.inst.maj(t, k, rm ? 0 : dt); S.kVu = k;
        if (S !== moi) return false; // maj a pu demander l'arrêt
        // première image : tout est dessiné une fois, loin sous le sol, pour que les programmes soient prêts et que rien n'accroche ensuite
        S.grp.position.y = 0; if (S.n === 1 && !rm && !api.fige) { S.grp.traverse(o => { if (o.isMesh) o.visible = true; }); S.grp.position.y = -300; }
        ecarter(rm || S.net ? 1 : rampe(t, .5, 1.7, du - 1.7, du - .5));
        const a = S.av; a.pos.copy(camera.position); a.q.copy(camera.quaternion); a.up.copy(camera.up); a.cible.copy(controls.target); a.fov = camera.fov; S.pose = S.camPose = true;
        const c = S.inst.camera(k), P = v3(c.pos, V()), Q = v3(c.cible, V()), en = D.entree == null ? 1.8 : D.entree, so = D.sortie == null ? 2 : D.sortie; let f = c.fov || FOV;
        const w = S.w = rm || S.net ? 1 : easeIO(clamp(t / en, 0, 1)) * (1 - easeIO(clamp((t - du + so) / so, 0, 1)));
        if (camera.aspect < .8 && !c.portrait) { P.sub(Q).multiplyScalar(1.3); P.y += P.length() * .07; P.add(Q); f = Math.min(62, f * 1.28); }
        if (w < 1) { // voyage : on tourne autour de ce qu'on regarde
          const o0 = a.pos.clone().sub(a.cible), o1 = P.clone().sub(Q), d0 = Math.max(.1, o0.length()), d1 = Math.max(.1, o1.length()), a0 = Math.atan2(o0.x, o0.z); let da = Math.atan2(o1.x, o1.z) - a0; while (da > PI) da -= TAU; while (da < -PI) da += TAU;
          const e = lerp(Math.asin(clamp(o0.y / d0, -1, 1)), Math.asin(clamp(o1.y / d1, -1, 1)), w), d = Math.exp(lerp(Math.log(d0), Math.log(d1), w)), z = a0 + da * w, ce = Math.cos(e); Q.lerpVectors(a.cible, Q, w); P.set(Q.x + Math.sin(z) * ce * d, Q.y + Math.sin(e) * d, Q.z + Math.cos(z) * ce * d); f = lerp(a.fov, f, w);
        }
        if (w > 0) {
          const ga = S.r.grp.position; P.y = Math.max(P.y, S.ctx.hauteur(P.x, P.z) + lerp(0, .3, w)); camera.position.copy(P).add(ga); controls.target.copy(Q); camera.up.set(0, 1, 0); camera.lookAt(Q.x + ga.x, Q.y + ga.y, Q.z + ga.z); if (c.roulis) camera.rotateZ(c.roulis * w); camera.fov = f;
          const v = camera.view; if (v && v.enabled) { S.vue = [v.offsetX, v.offsetY, v.offsetX * (1 - w), v.offsetY * (1 - w)]; v.offsetX = S.vue[2]; v.offsetY = S.vue[3]; } camera.updateProjectionMatrix();
        }
        return true;
      },
      // fin d'image : la lumière, par-dessus celle du jeu
      lumiere() {
        if (!S) return; const D = S.def, t = S.t, k = t / D.duree, L = S.inst.lumiere && S.inst.lumiere(k), c = M.ciel, sc = M.scene, a = S.av, r = S.r; r.selRing.visible = false; r.hoverRing.visible = false;
        if (D.sansFaune) { for (const it of r.animaux) it.o.visible = false; if (r.ambiance && r.ambiance.objet.visible) { S.pose = S.ambPose = true; r.ambiance.objet.visible = false; } }
        S.voile.visible = false; if (!L) return;
        const fo = D.fondu || 1.8, w = G.RM || S.net ? 1 : lisse(0, fo, t) * (1 - lisse(D.duree - fo, D.duree, t)); S.pose = S.lumPose = true;
        a.sol.copy(c.soleil.color); a.iS = c.soleil.intensity; a.hC.copy(c.hemi.color); a.hT.copy(c.hemi.groundColor); a.iH = c.hemi.intensity; a.br.copy(sc.fog.color); a.de = sc.fog.density; a.nuit = u.uNuit.value; a.dir.copy(u.uSoleilDir.value); a.sC.copy(u.uSoleilCouleur.value); a.sT.copy(u.uSoleilTeinte.value); a.vu.copy(u.uSoleilVue.value); a.pl = u.uPluie.value; a.sai.copy(u.uSaison.value); a.on.copy(u.uOnde.value); a.onC.copy(u.uOndeC.value); a.sp.copy(c.soleil.position); a.st.copy(c.soleil.target.position); a.env = sc.environment;
        const ci = L.ciel, O = typeof ci === 'number' ? { nuit: ci } : Array.isArray(ci) || (ci && ci.isColor) ? { bas: ci, haut: ci, voile: .6 } : ci || {}, tab = x => x && x.isColor ? [x.r, x.g, x.b] : x, te = tab(L.teinte) || [1, 1, 1];
        const n = O.nuit == null ? a.nuit : lerp(a.nuit, O.nuit, w), m = (x, d) => 1 + ((x == null ? d : x) - 1) * w; u.uNuit.value = n;
        c.soleil.color.copy(JOUR.sol).lerp(NUIT.sol, n); c.soleil.color.r *= m(te[0], 1); c.soleil.color.g *= m(te[1], 1); c.soleil.color.b *= m(te[2], 1); c.soleil.intensity = lerp(JOUR.iSol, NUIT.iSol, n) * m(L.force, 1);
        c.hemi.color.copy(JOUR.ciel).lerp(NUIT.ciel, n); c.hemi.groundColor.copy(JOUR.terre).lerp(NUIT.terre, n); c.hemi.intensity = lerp(JOUR.iHemi, NUIT.iHemi, n) * m(L.ambiance, 1);
        if (L.dir) { const d = v3(L.dir, _a).normalize(); d.lerpVectors(a.dir, d.clone(), w).normalize(); u.uSoleilDir.value.copy(d); u.uSoleilVue.value.copy(d).transformDirection(camera.matrixWorldInverse); c.soleil.position.copy(d).multiplyScalar(45).add(c.soleil.target.position); }
        sc.fog.color.copy(JOUR.brume).lerp(NUIT.brume, n); const vo = (O.voile || 0) * w, ba = tab(O.bas), ha = tab(O.haut) || ba, U = S.voile.material.uniforms;
        if (ba && vo > .004) { sc.fog.color.lerp(_col.setRGB(ba[0], ba[1], ba[2]), vo); U.uB.value.set(ba[0], ba[1], ba[2]); U.uH.value.set(ha[0], ha[1], ha[2]); U.uA.value = vo; U.uHalo.value = O.halo || 0; const hc = tab(O.haloC) || [1, .8, .5]; U.uHC.value.set(hc[0], hc[1], hc[2]); S.voile.visible = true; S.voile.position.copy(camera.position); }
        sc.fog.density = a.de * m(O.brume, 1); c.soleil.updateMatrixWorld();
        u.uSoleilCouleur.value.copy(c.soleil.color).multiplyScalar(c.soleil.intensity); u.uSoleilTeinte.value.copy(c.soleil.color).multiplyScalar(Math.min(1, c.soleil.intensity / JOUR.iSol));
        if (L.pluie != null) u.uPluie.value = Math.max(a.pl, L.pluie * w);
        if (G.saisons) G.saisons.poser(L.saison || null, w);
        if (L.saison) { const s = u.uSaison.value, x = L.saison; s.set(lerp(s.x, x[0], w), lerp(s.y, x[1], w), lerp(s.z, x[2], w), lerp(s.w, x[3], w)); }
        if (L.onde && L.onde.force > 0) { const o = L.onde, x = o.couleur || [1.4, 1.1, .5]; u.uOnde.value.set(o.x, o.z, o.k, o.force * w); u.uOndeC.value.setRGB(x[0], x[1], x[2]); }
        // reflets du ciel : trois états au plus (jour, entre-deux, nuit), faits à la demande et libérés à la fin
        if (a.env) { const e = Math.round(n * 2) / 2; if (Math.abs(e - a.nuit) > .3) sc.environment = (S.env[e] || (S.env[e] = environnement(e))).texture; }
      }
    };
    const _col = new T.Color();
    const touche = e => { if (e.key === 'Escape' && S) { e.stopPropagation(); finir(true); } };
    // les ligneux qui gêneraient la scène rentrent en terre le temps de la cinématique ; ils comptent toujours et reviennent à leur taille
    function ecarter(k) { if (!S.ec.length || k === S.ecV) return; S.ecV = k; for (const it of S.ec) it.ec = k; S.r.lodPos.set(1e9, 0, 0); }
    function voile() {
      const o = new T.Mesh(new T.SphereGeometry(340, 20, 12), new T.ShaderMaterial(Object.assign({ side: T.BackSide, uniforms: { uB: { value: V() }, uH: { value: V() }, uHC: { value: V() }, uA: { value: 0 }, uHalo: { value: 0 }, uD: u.uSoleilDir, uTemps: u.uTemps },
        vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
        fragmentShader: `varying vec3 vD; uniform vec3 uB, uH, uHC, uD; uniform float uA, uHalo, uTemps;${BRUIT3} void main(){ vec3 d = normalize( vD ); float h = clamp( d.y, 0., 1. ), t = pow( 1. - h, 3.5 ), n = mn( vec3( d.xz / ( h + .22 ) * 1.5 + uTemps * .012, 4. ) ) * .6 + mn( vec3( d.xz / ( h + .22 ) * 3.7 - uTemps * .01, 9. ) ) * .4; vec3 c = mix( uH, uB, t ) * mix( 1., .62 + .76 * n, smoothstep( .02, .25, h ) ); float s = max( dot( d, normalize( uD ) ), 0. ); c += uHC * uHalo * ( pow( s, 12. ) * .35 + pow( s, 90. ) * .8 ); float a = uA * mix( .93, 1., t ); gl_FragColor = vec4( c, 1. );${SORTIE} gl_FragColor = vec4( gl_FragColor.rgb * a, a ); }` }, FONDU)));
      o.renderOrder = -9; o.visible = false; o.name = 'mythe:voile'; return o;
    }
    function environnement(n) {
      const rd = M.rendu.renderer, s = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, defines: { CIEL_SIMPLE: 1 }, uniforms: { uSoleilDir: { value: u.uSoleilDir.value.clone() }, uTemps: { value: 0 }, uNuit: { value: n } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec3 vD;' + G.GLSL.CIEL + 'void main(){ gl_FragColor = vec4( ciel( normalize( vD ), 0. ), 1. );\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
      s.add(new T.Mesh(new T.SphereGeometry(350, 32, 20), m)); const pm = new T.PMREMGenerator(rd), tm = rd.toneMapping, cible = rd.getRenderTarget(); rd.toneMapping = T.NoToneMapping; const x = pm.fromScene(s, 0, 1, 1000); rd.toneMapping = tm; rd.setRenderTarget(cible); pm.dispose(); s.children[0].geometry.dispose(); m.dispose(); return x; // la cible entière : libérer sa seule texture ne rend pas la mémoire
    }
    function liberer(o) {
      o.traverse(m => { if (m.userData && m.userData.partage) return; if (m.geometry) m.geometry.dispose(); if (m.skeleton) m.skeleton.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material) [].concat(m.material).forEach(x => { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); for (const k in x.uniforms || {}) { const v = x.uniforms[k].value; if (v && v.isTexture && !v.userData_partage) v.dispose(); } x.dispose(); }); });
    }
    function finir(passe) {
      if (G.saisons) G.saisons.poser(null); // la vraie saison revient
      if (!S) return false; const s = S; api.rendre(); ecarter(0); S = null; removeEventListener('keydown', touche, true);
      s.r.grp.remove(s.grp); M.scene.remove(s.voile); liberer(s.voile); if (s.inst.liberer) { try { s.inst.liberer(); } catch (e) { /* rien */ } } liberer(s.grp); for (const k in s.env) s.env[k].dispose();
      M.apres(); if (s.fin) { try { s.fin({ id: s.id, passe }); } catch (e) { if (window.console) console.error(e); } } return true;
    }
    return api;
  }
  G.mythesCadre = creer;
})();
