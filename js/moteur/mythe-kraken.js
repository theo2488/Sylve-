// Sylve, moteur 3D : cinématique du Kraken (marais), et les outils des mythes à corps souple (G.corpsSouple),
// partagés avec mythe-oiseaufeu.js et mythe-vouivre.js, qui se chargent après ce fichier.
// Tout est une fonction du seul avancement k : on peut sauter, revenir ou interrompre à tout moment, rien ne s'accumule.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.outils) return;
  const { RNG, clamp, lisse, lerp, h3, C, mixC } = G.outils, u = G.u, TAU = Math.PI * 2;
  const SORTIE = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';

  // =====================================================================================
  //  OUTILS : corps souples, gouttes et braises, lueurs, lumière au sol, rail de caméra
  // =====================================================================================

  // ---------- chaîne : n repères le long d'une courbe (position, côté, dos, axe), calculés à chaque image ----------
  function chaine(n) { return { n, P: new Float32Array(n * 3), S: new Float32Array(n * 3), U: new Float32Array(n * 3), A: new Float32Array(n * 3), k: 1 }; }
  // Courbe tracée par sa courbure : part de (x, y, z) dans la direction a, dos o ; ku(q) et ks(q) : angle par unité vers le dos et vers le côté.
  function courber(c, x, y, z, a, o, L, ku, ks) {
    let ax = a[0], ay = a[1], az = a[2], ox = o[0], oy = o[1], oz = o[2]; const n = c.n, d = L / (n - 1);
    for (let i = 0; i < n; i++) {
      const j = i * 3, l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
      const p = ox * ax + oy * ay + oz * az; ox -= p * ax; oy -= p * ay; oz -= p * az; const m = Math.hypot(ox, oy, oz) || 1; ox /= m; oy /= m; oz /= m;
      const sx = oy * az - oz * ay, sy = oz * ax - ox * az, sz = ox * ay - oy * ax;
      c.P[j] = x; c.P[j + 1] = y; c.P[j + 2] = z; c.S[j] = sx; c.S[j + 1] = sy; c.S[j + 2] = sz; c.U[j] = ox; c.U[j + 1] = oy; c.U[j + 2] = oz; c.A[j] = ax; c.A[j + 1] = ay; c.A[j + 2] = az;
      const q = i / (n - 1), u1 = ku(q) * d, s1 = ks(q) * d, bx = ax, by = ay, bz = az;
      ax += ox * u1 + sx * s1; ay += oy * u1 + sy * s1; az += oz * u1 + sz * s1; ox -= bx * u1; oy -= by * u1; oz -= bz * u1;
      x += (ax + bx) * .5 * d; y += (ay + by) * .5 * d; z += (az + bz) * .5 * d;
    }
  }
  // Repères d'une chaîne dont les positions P sont déjà posées ; o : direction du dos (tableau, ou fonction (i, sortie)).
  const _o = [0, 1, 0];
  function reperer(c, o) {
    const { P, S, U, A, n } = c, f = typeof o === 'function'; if (!f) { _o[0] = o[0]; _o[1] = o[1]; _o[2] = o[2]; }
    for (let i = 0; i < n; i++) {
      const j = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; if (f) o(i, _o);
      let ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2]; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
      let sx = _o[1] * az - _o[2] * ay, sy = _o[2] * ax - _o[0] * az, sz = _o[0] * ay - _o[1] * ax; let m = Math.hypot(sx, sy, sz);
      if (m < 1e-4) { sx = 1; sy = 0; sz = 0; m = 1; } sx /= m; sy /= m; sz /= m;
      S[j] = sx; S[j + 1] = sy; S[j + 2] = sz; A[j] = ax; A[j + 1] = ay; A[j + 2] = az;
      U[j] = ay * sz - az * sy; U[j + 1] = az * sx - ax * sz; U[j + 2] = ax * sy - ay * sx;
    }
  }

  // ---------- peau : un seul maillage dont chaque sommet suit une chaîne (déformation sur le processeur, sans extension) ----------
  function Peau() { this.c = []; this.q = []; this.L = []; this.M = []; this.C = []; this.V = []; this.X = []; this.I = []; this.n = 0; }
  // sommet : chaîne c, place q (0 à 1), écart (côté, dos, axe), normale dans le même repère, couleur, uv, x = nombre libre (lueur, nature)
  Peau.prototype.v = function (c, q, l, m, col, uu, vv, x) { this.c.push(c); this.q.push(q); this.L.push(l[0], l[1], l[2]); this.M.push(m[0], m[1], m[2]); this.C.push(col[0], col[1], col[2]); this.V.push(uu, vv); this.X.push(x || 0); return this.n++; };
  // `fin` au-dessus de 1 serre les anneaux vers le bout. tube : r(q, angle) rend [demi-largeur, demi-hauteur] ; col(q, angle) la couleur ; lum(q, angle) le nombre libre
  Peau.prototype.tube = function (c, q0, q1, anneaux, cotes, r, col, lum) {
    const b = this.n, w = cotes + 1;
    for (let i = 0; i <= anneaux; i++) for (let k = 0; k <= cotes; k++) {
      const q = lerp(q0, q1, this.fin ? 1 - Math.pow(1 - i / anneaux, this.fin) : i / anneaux), a = k / cotes * TAU, ca = Math.cos(a), sa = Math.sin(a), R = r(q, a), d = .002, R2 = r(Math.min(1, q + d), a), R1 = r(Math.max(0, q - d), a), pente = this.long ? (R1[0] - R2[0]) / (2 * d * this.long) : 0;
      const nx = ca * R[1], ny = sa * R[0], l = Math.hypot(nx, ny) || 1, h = Math.hypot(1, pente);
      this.v(c, q, [ca * R[0], sa * R[1], 0], [nx / l / h, ny / l / h, pente / h], col(q, a), k / cotes, q, lum ? lum(q, a) : 0);
    }
    for (let i = 0; i < anneaux; i++) for (let k = 0; k < cotes; k++) { const e = b + i * w + k; this.I.push(e, e + 1, e + w, e + 1, e + w + 1, e + w); }
    return this;
  };
  // pièce rigide portée par la chaîne : géométrie three.js, x = côté, y = dos, z = axe, placée par m (Matrix4)
  Peau.prototype.piece = function (c, q, g, m, col, lum) {
    const b = this.n, p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, a = new T.Vector3(), e = new T.Vector3(), NM = new T.Matrix3().getNormalMatrix(m), f = typeof col === 'function';
    for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const k = f ? col(a.x, a.y, a.z) : col; a.applyMatrix4(m); e.fromBufferAttribute(nn, i).applyMatrix3(NM).normalize(); this.v(c, q, [a.x, a.y, a.z], [e.x, e.y, e.z], k, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, lum || 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(b + i);
    return this;
  };
  // ruban plat (plume, membrane) : larg(q) demi-largeur ; creux : cambrure ; x : nombre libre
  Peau.prototype.ruban = function (c, n, larg, creux, col, x, cols) {
    const b = this.n, w = cols || 2;
    for (let i = 0; i <= n; i++) for (let k = 0; k <= w; k++) { const q = i / n, e = k / w * 2 - 1, l = larg(q); this.v(c, q, [e * l, -creux * e * e * l, 0], [creux * e, 1, 0], typeof col === 'function' ? col(q, e) : col, k / w, q, x); }
    for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) { const e = b + i * (w + 1) + k; this.I.push(e, e + w + 1, e + 1, e + 1, e + w + 1, e + w + 2); }
    return this;
  };
  Peau.prototype.geo = function (chaines) {
    const n = this.n, g = new T.BufferGeometry(), F = (a, k, dyn) => { const b = new T.BufferAttribute(a, k); if (dyn) b.setUsage(T.DynamicDrawUsage); return b; };
    this.chaines = chaines; this.c = Uint16Array.from(this.c); this.q = Float32Array.from(this.q); this.L = Float32Array.from(this.L); this.M = Float32Array.from(this.M); this.oP = new Float32Array(n * 3); this.oN = new Float32Array(n * 3);
    g.setAttribute('position', F(this.oP, 3, true)); g.setAttribute('normal', F(this.oN, 3, true)); g.setAttribute('color', F(Float32Array.from(this.C), 3)); g.setAttribute('uv', F(Float32Array.from(this.V), 2)); g.setAttribute('aX', F(Float32Array.from(this.X), 1));
    g.setIndex(this.I); this.C = this.V = this.X = this.I = null; return (this.g = g);
  };
  // pose tous les sommets d'après les chaînes du moment ; c.k grossit ou amincit la section
  Peau.prototype.poser = function () {
    const { c, q, L, M, oP, oN, chaines, n } = this;
    for (let i = 0; i < n; i++) {
      const h = chaines[c[i]], P = h.P, S = h.S, U = h.U, A = h.A, m = h.n - 1, f = q[i] * m, i0 = f >= m ? m - 1 : f | 0, t = f - i0, a = i0 * 3, b = a + 3, e = 1 - t, j = i * 3, x = L[j] * h.k, y = L[j + 1] * h.k, z = L[j + 2] * h.k, X = M[j], Y = M[j + 1], Z = M[j + 2];
      const sx = S[a] * e + S[b] * t, sy = S[a + 1] * e + S[b + 1] * t, sz = S[a + 2] * e + S[b + 2] * t, ux = U[a] * e + U[b] * t, uy = U[a + 1] * e + U[b + 1] * t, uz = U[a + 2] * e + U[b + 2] * t, ax = A[a] * e + A[b] * t, ay = A[a + 1] * e + A[b + 1] * t, az = A[a + 2] * e + A[b + 2] * t;
      oP[j] = P[a] * e + P[b] * t + sx * x + ux * y + ax * z; oP[j + 1] = P[a + 1] * e + P[b + 1] * t + sy * x + uy * y + ay * z; oP[j + 2] = P[a + 2] * e + P[b + 2] * t + sz * x + uz * y + az * z;
      oN[j] = sx * X + ux * Y + ax * Z; oN[j + 1] = sy * X + uy * Y + ay * Z; oN[j + 2] = sz * X + uz * Y + az * Z;
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  };

  // addition de lumière qui ne touche pas à l'alpha de l'image (il sert aux cultures, voir rendu.js)
  const AJOUT = { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };

  // ---------- semis : gouttes ou braises, toutes prévues d'avance, animées dans le shader par la seule horloge uT ----------
  // o : { g (pesanteur), frein, etire (allongement selon la vitesse), flotte (errance), ajoute (addition de lumière), sol (hauteur où l'on disparaît) }
  function semis(n, o) {
    const g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 4).fill(-99), b = new Float32Array(n * 4), c = new Float32Array(n * 4); let i = 0;
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const aA = new T.InstancedBufferAttribute(a, 4), aB = new T.InstancedBufferAttribute(b, 4), aC = new T.InstancedBufferAttribute(c, 4); g.setAttribute('iA', aA); g.setAttribute('iB', aB); g.setAttribute('iC', aC); g.instanceCount = 0;
    const m = new T.ShaderMaterial(Object.assign({}, o.ajoute ? AJOUT : null, {
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uG: { value: o.g || 0 }, uD: { value: Math.max(.001, o.frein || 0) }, uE: { value: o.etire || 0 }, uF: { value: o.flotte || 0 }, uNuit: u.uNuit },
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; uniform float uT; uniform float uG; uniform float uD; uniform float uE; uniform float uF; varying vec2 vQ; varying vec4 vC;
        void main(){
          float age = uT - iA.w, vie = age / iB.w; if( vie < 0. || vie > 1. ){ gl_Position = vec4( 2., 2., 2., 1. ); return; }
          float e = exp( -uD * age ); vec3 p = iA.xyz + iB.xyz * ( 1. - e ) / uD; p.y -= .5 * uG * age * age; vec3 vi = iB.xyz * e; vi.y -= uG * age;
          float gr = fract( iA.w * 7.13 + iA.x * 3.7 ) * 6.283; p += uF * vie * vec3( sin( age * 1.7 + gr ), .5 * sin( age * 2.3 + gr * 2. ), cos( age * 1.4 + gr ) );
          vec4 mv = modelViewMatrix * vec4( p, 1. ); vec2 d = ( modelViewMatrix * vec4( vi, 0. ) ).xy; float l = length( d ); d = l > 1e-3 ? d / l : vec2( 0., 1. );
          float s = iC.w * smoothstep( 0., .06, vie ) * ( 1. - smoothstep( .7, 1., vie ) * .8 );
          mv.xy += ( vec2( d.y, -d.x ) * position.x + d * position.y * ( 1. + uE * l ) ) * s;
          vQ = position.xy; vC = vec4( iC.rgb, 1. - smoothstep( .8, 1., vie ) ); gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; uniform float uNuit; void main(){ float r = dot( vQ, vQ ); if( r > 1. ) discard; float a = 1. - r; ` + (o.ajoute ? 'gl_FragColor = vec4( vC.rgb * ( a * a * 1.2 + .8 * smoothstep( .72, 1., a ) ), a * vC.a );' : 'gl_FragColor = vec4( vC.rgb * ( .75 + .5 * smoothstep( .5, .95, a ) ) * ( 1. - .5 * uNuit ), smoothstep( 0., .6, a ) * vC.a * .8 );') + SORTIE + '}'
    }));
    const objet = new T.Mesh(g, m); objet.frustumCulled = false; objet.renderOrder = 8;
    return { objet, get n() { return i; }, jet(t, x, y, z, vx, vy, vz, vie, taille, col) { if (i >= n) return; a.set([x, y, z, t], i * 4); b.set([vx, vy, vz, vie], i * 4); c.set([col[0], col[1], col[2], taille], i * 4); g.instanceCount = ++i; }, maj(t) { m.uniforms.uT.value = t; } };
  }

  // ---------- lueurs : halos tournés vers la caméra, un appel de dessin pour tous ----------
  function lueurs(n) {
    const g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 3), aA = new T.InstancedBufferAttribute(a, 4), aB = new T.InstancedBufferAttribute(b, 3); aA.setUsage(T.DynamicDrawUsage); aB.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('iA', aA); g.setAttribute('iB', aB); g.instanceCount = n;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, ...AJOUT,
      vertexShader: 'attribute vec4 iA; attribute vec3 iB; varying vec2 vQ; varying vec3 vC; void main(){ vQ = position.xy; vC = iB; vec4 mv = modelViewMatrix * vec4( iA.xyz, 1. ); mv.xy += position.xy * iA.w; mv.xyz *= 1. - min( .4, iA.w * .5 / max( 1., -mv.z ) ); gl_Position = projectionMatrix * mv; }', // rapproché de la caméra : le halo passe devant ce qu'il entoure
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = length( vQ ); if( r > 1. ) discard; float a = 1. - r; gl_FragColor = vec4( vC * ( a * a * .55 + pow( a, 6. ) * 1.4 ), 1. );' + SORTIE + '}' });
    const objet = new T.Mesh(g, m); objet.frustumCulled = false; objet.renderOrder = 9;
    return { objet, regler(i, x, y, z, taille, r, v, bl) { a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = taille; b[i * 3] = r; b[i * 3 + 1] = v; b[i * 3 + 2] = bl; aA.needsUpdate = aB.needsUpdate = true; } };
  }

  // ---------- nappe : lumière posée sur le relief (addition), autour d'un foyer mobile ----------
  function nappe(x0, z0, x1, z1, nx, nz, sol) {
    const g = new T.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = lerp(x0, x1, p.getX(i) + .5), z = lerp(z0, z1, .5 - p.getY(i)); p.setXYZ(i, x, sol(x, z) + .07, z); }
    const U = { uF: { value: new T.Vector4(0, 0, 1, 0) }, uC: { value: new T.Color() }, uTemps: u.uTemps, uR: { value: 0 } };
    const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, ...AJOUT, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: 'varying vec3 vP; uniform vec4 uF; uniform vec3 uC; uniform float uTemps; uniform float uR;' + G.GLSL.BRUIT + `void main(){ float d = distance( vP.xz, uF.xy ) / uF.z; if( d > 1. ) discard; float a = 1. - d; a = a * a * ( .8 + .4 * vn( vP.xz * .9 + uTemps * .35 ) );
        a += uR * exp( -pow( ( d - uR ) * 9., 2. ) ) * ( 1. - uR ); gl_FragColor = vec4( uC * a * uF.w * ( .55 + .6 * vn( vP.xz * 3.1 ) ), 1. );` + SORTIE + '}' });
    const objet = new T.Mesh(g, m); objet.renderOrder = 4; objet.frustumCulled = false; return { objet, foyer: U.uF.value, couleur: U.uC.value, anneau: U.uR };
  }

  // ---------- rail : poses [k, x, y, z, visée x, y, z], reliées sans à-coup (Hermite à pas inégaux) ----------
  function rail(cles) {
    const n = cles.length, pente = (i, j) => { const a = cles[Math.max(0, i - 1)], b = cles[Math.min(n - 1, i + 1)]; return i === 0 || i === n - 1 ? 0 : (b[j] - a[j]) / (b[0] - a[0]); }, r = [0, 0, 0, 0, 0, 0];
    return k => {
      let i = 0; while (i < n - 2 && k > cles[i + 1][0]) i++;
      const a = cles[i], b = cles[i + 1], d = b[0] - a[0], t = clamp((k - a[0]) / d, 0, 1), t2 = t * t, t3 = t2 * t;
      for (let j = 1; j < 7; j++) r[j - 1] = (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * d * pente(i, j) + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * d * pente(i + 1, j);
      return r;
    };
  }
  const arc = h => { const f = n => { const k = (n + h * 6) % 6; return Math.pow(1 - Math.max(0, Math.min(k, 4 - k, 1)), 1.4); }; return [f(5), f(3), f(1)]; }; // teinte pure de l'arc-en-ciel
  const bosse = (a, b, c, d, x) => lisse(a, b, x) * (1 - lisse(c, d, x)); // monte de a à b, redescend de c à d
  const O = G.corpsSouple = { chaine, courber, reperer, Peau, semis, lueurs, nappe, rail, arc, bosse, AJOUT, SORTIE, TAU };
  window.SylveMythes = window.SylveMythes || {};

  // =====================================================================================
  //  LE KRAKEN
  // =====================================================================================
  const D = 18, EAU = -.42;
  function creer(ctx) {
    const geo = ctx.geo, q = ctx.q, grp = new T.Group(), r = RNG(1871); grp.name = 'mythe:kraken';
    const cx = -36, cz = -7.5, sol = ctx.sol; // au large du marais

    // ---------- l'eau : un disque qui se creuse, ondule, s'éclaire par-dessous et montre l'œil ----------
    const RE = 21, NB = q === 0 ? 6 : 8, bras = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0));
    const UE = { uSoleilDir: u.uSoleilDir, uTemps: u.uTemps, uNuit: u.uNuit, uT: { value: 0 }, uC: { value: new T.Vector3(cx, EAU, cz) }, uActif: { value: 0 }, uCreux: { value: 0 }, uHoule: { value: 0 }, uLum: { value: 0 }, uTour: { value: 0 }, uBras: { value: bras }, uOeil: { value: new T.Vector4(cx, cz, 0, 0) }, uIris: { value: new T.Vector3(1, 0, 0) } };
    const na = [30, 44, 72][q], nr = [14, 22, 40][q], ge = new T.BufferGeometry(), pe = [], ie = [];
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const a = j / na * TAU, d = Math.pow(i / nr, 1.25) * RE; pe.push(Math.cos(a) * d, 0, Math.sin(a) * d); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; if (i) ie.push(a, a + 1, b); ie.push(a + 1, b + 1, b); }
    ge.setAttribute('position', new T.Float32BufferAttribute(pe, 3)); ge.setIndex(ie);
    const eau = new T.Mesh(ge, new T.ShaderMaterial({
      uniforms: UE, transparent: true, depthWrite: false, defines: { CIEL_SIMPLE: 1 },
      vertexShader: `uniform float uT; uniform vec3 uC; uniform float uCreux; uniform float uHoule; uniform float uTour; uniform vec4 uBras[8]; varying vec3 vW; varying vec3 vN; varying vec2 vF;
        float haut( vec2 p ){ // relief de l'eau autour du centre
          float d = length( p ), a = atan( p.y, p.x ), h = -uCreux * exp( -d * d / 34. ) + uCreux * .2 * exp( -pow( ( d - 9.5 ) / 2.6, 2. ) );
          h += uHoule * ( .5 * sin( d * .95 - uT * 3.1 ) + .28 * sin( p.x * .8 + p.y * .5 - uT * 2.2 ) + .2 * sin( p.y * 1.3 - p.x * .4 + uT * 2.7 ) ) * exp( -d * .045 );
          h += uTour * .3 * sin( a * 3. + d * .8 - uT * 3.4 ) * smoothstep( .5, 3., d );
          for( int i = 0; i < 8; i++ ){ float e = distance( p, uBras[i].xy ); h += uBras[i].w * ( .55 * exp( -e * e * .55 ) + .22 * sin( e * 3.6 - uT * 6. ) * exp( -e * .75 ) ); }
          return h * ( 1. - smoothstep( ${(RE * .6).toFixed(1)}, ${RE.toFixed(1)}, d ) );
        }
        void main(){
          vec2 p = position.xz; float h = haut( p ), e = .16; vN = normalize( vec3( h - haut( p + vec2( e, 0. ) ), e, h - haut( p + vec2( 0., e ) ) ) );
          vec3 w = uC + vec3( p.x, h + .05, p.y ); vW = w; vF = vec2( h, 1. - smoothstep( ${(RE * .55).toFixed(1)}, ${RE.toFixed(1)}, length( p ) ) );
          // sous le niveau de l'étang, la profondeur est celle de la surface : le creux se dessine par-dessus l'étang, à la bonne place dans l'image
          float y0 = uC.y + .05; if( w.y < y0 && cameraPosition.y > y0 ) w = cameraPosition + ( w - cameraPosition ) * ( ( cameraPosition.y - y0 ) / ( cameraPosition.y - w.y ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. );
        }`,
      fragmentShader: 'uniform float uT; uniform vec3 uC; uniform float uActif; uniform float uLum; uniform float uCreux; uniform vec4 uBras[8]; uniform vec4 uOeil; uniform vec3 uIris; varying vec3 vW; varying vec3 vN; varying vec2 vF;' + G.GLSL.CIEL + `
        void main(){
          vec3 V = normalize( cameraPosition - vW ); vec2 p = vW.xz - uC.xz; float d = length( p );
          vec2 q = vW.xz * .8 + uT * vec2( .11, .07 ), q2 = vW.xz * 2.3 - uT * vec2( .09, .15 ); float e = .07, a0 = fbm3( q ) + .4 * fbm3( q2 );
          vec2 rid = vec2( a0 - fbm3( q + vec2( e, 0. ) ) - .4 * fbm3( q2 + vec2( e, 0. ) ), a0 - fbm3( q + vec2( 0., e ) ) - .4 * fbm3( q2 + vec2( 0., e ) ) ) / e;
          vec3 N = normalize( vN + vec3( rid.x, 0., rid.y ) * .16 ); vec3 R = reflect( -V, N ); R.y = abs( R.y ) + .02;
          float F = .03 + .8 * pow( 1. - max( dot( N, V ), 0. ), 5. );
          vec3 corps = mix( vec3( .012, .055, .060 ), vec3( .02, .11, .085 ), smoothstep( -1., .8, vF.x ) );
          // lumière verte venue du fond, en voiles mouvants
          float voile = vn( p * .42 + rid * .5 + vec2( uT * .3, -uT * .2 ) ), cau = pow( 1. - abs( 2. * vn( p * .7 + rid * .9 - uT * .3 ) - 1. ), 3. ) * voile;
          float lu = uLum * exp( -d * d / 60. ) * ( .10 + .55 * voile * voile + .75 * cau );
          corps += vec3( .03, .62, .27 ) * lu + vec3( .35, .9, .3 ) * lu * lu * .55;
          // l'œil : vu à travers l'eau, un peu plus bas que la surface
          vec2 o = vW.xz - V.xz / max( V.y, .2 ) * 1.1 - uOeil.xy + rid * .16; float ca = cos( uOeil.z ), sa = sin( uOeil.z ); o = vec2( ca * o.x + sa * o.y, ( -sa * o.x + ca * o.y ) * .62 ) / 3.1; // redressé : l'œil est vu de biais
          float re = length( o * vec2( .72, 1. ) );
          if( uOeil.w > .01 && re < 1.7 ){
            float ouv = uIris.x, pau = ouv * ( 1. - .5 * o.x * o.x ) * .95; // paupières
            float dedans = smoothstep( .0, .12, pau - abs( o.y ) ) * smoothstep( 1.36, 1.26, re );
            vec2 g = o - uIris.yz; float ri = length( g ), an = atan( g.y, g.x );
            float fib = vn( vec2( an * 11., ri * 2.2 ) ) * .6 + vn( vec2( an * 29., ri * 3. + 4. ) ) * .4;
            vec3 blanc = mix( vec3( .075, .085, .03 ), vec3( .008, .014, .012 ), smoothstep( .62, 1.1, re ) ) * ( .55 + .9 * pow( vn( vec2( an * 6., re * 4. ) ), 2. ) );
            vec3 iris = mix( vec3( 1.5, .62, .04 ), vec3( .30, .26, .015 ), smoothstep( .12, .74, ri ) ) * ( .12 + 1.7 * fib * fib ) + vec3( .9, .75, .08 ) * exp( -pow( ( ri - .33 - .05 * fib ) * 12., 2. ) ) * .5; iris *= smoothstep( .8, .66, ri );
            float pup = smoothstep( .035, -.02, max( abs( g.y + .09 * cos( g.x * 7. ) ) - .15 * sqrt( max( 0., 1. - g.x * g.x * 3.6 ) ), abs( g.x ) - .53 ) ); // pupille ondulée des céphalopodes
            vec3 oe = mix( blanc, iris, smoothstep( .8, .74, ri ) ); oe = mix( oe, vec3( .004, .012, .012 ), pup );
            oe += vec3( .9, 1.2, 1. ) * smoothstep( .12, .04, distance( g, vec2( -.22, .3 ) ) ) + vec3( .2, .5, .3 ) * smoothstep( .3, .0, distance( g, vec2( .3, -.34 ) ) ) * .35;
            corps = mix( corps, vec3( .035, .010, .016 ) * ( .6 + .9 * vn( o * 9. ) ), uOeil.w * smoothstep( 1.7, 1.25, re ) * .93 ); corps = mix( corps, oe * 1.15, dedans * uOeil.w );
          }
          vec3 col = mix( corps, ciel( normalize( R ), 0. ), F );
          col += mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 260. ) * mix( 3., 1.2, uNuit );
          // écume : crêtes, tour du creux, collerette des bras
          float mou = fbm3( vW.xz * 2.6 + rid * .4 + vec2( uT * .5, 0. ) ), ec = smoothstep( .55, 1.1, vF.x + mou * .5 ) * .7;
          for( int i = 0; i < 8; i++ ){ float b = distance( p, uBras[i].xy ) - uBras[i].z; ec += uBras[i].w * ( exp( -max( b, 0. ) * 1.5 ) * .9 + .5 * exp( -pow( ( b - 1.2 - .5 * sin( uT * 2. + float( i ) ) ) * 2.4, 2. ) ) ) * step( .01, uBras[i].z ); }
          ec *= smoothstep( .3, .62, mou ); col = mix( col, vec3( .78, .95, .86 ) * ( 1. - uNuit * .55 ), clamp( ec, 0., .92 ) );
          gl_FragColor = vec4( col, uActif * vF.y * .97 );` + SORTIE + '}'
    })); eau.frustumCulled = false; eau.renderOrder = 3; grp.add(eau);

    // ---------- les bras et le manteau : une seule peau, neuf chaînes ----------
    const teinteP = (b, k, x, y) => { const m = h3(Math.round(x * 9), Math.round(y * 14), k); return b.map(v => v * (.78 + m * .44)); };
    const DOS = C('#7a2438'), DOS2 = C('#3d1430'), FLANC = C('#b84a3c'), VENTRE = C('#d9a583'), VENT2 = C('#b9604f'), peau = new Peau(), ch = [], B = [], AN = [18, 30, 42][q], CO = [6, 8, 10][q], NC = 48;
    const gv = new T.CylinderGeometry(1, .72, .5, [5, 7, 9][q], 1, true), gd = new T.CircleGeometry(.82, [5, 7, 9][q]), Mv = new T.Matrix4(), Ev = new T.Euler(), Qv = new T.Quaternion(); peau.long = 12; peau.fin = 1.35;
    for (let i = 0; i < NB; i++) {
      const a = .75 + .62 + i / (NB - 1) * (TAU - 1.24) + (r() - .5) * .25, // une ouverture du côté de la caméra laisse voir le regard
        L = 13.5 + r() * 6, r0 = .72 + r() * .2;
      B.push({ a, L, r0, R: 3.1 + r() * 1.3, vrille: (r() - .5) * 1.5, ph: r() * TAU, ph2: r() * TAU, v: .75 + r() * .4, coil: 4.6 + r() * 4.4, sens: r() < .8 ? 1 : -1, t0: 0, pench: .25 + r() * .5 }); ch.push(chaine(NC));
      const rayon = s => r0 * (Math.pow(1 - s, 1.05) * .97 + .04) * (1 + .25 * Math.exp(-s * 14));
      peau.tube(i, 0, 1, AN, CO, (s, an) => { const e = rayon(s) * (1 + .05 * Math.sin(s * 160) * (Math.sin(an) < 0 ? 1 : 0)); return [e, e * (Math.sin(an) > 0 ? .8 : 1.02)]; },
        (s, an) => { const v = Math.sin(an), k = teinteP(mixC(DOS2, DOS, clamp(.35 + s * 1.1, 0, 1)), i, s * 20, an * 2); return v > .5 ? mixC(VENT2, VENTRE, clamp((v - .5) * 3, 0, 1)) : mixC(k, FLANC, clamp((v + .55) * .75, 0, .8)); },
        () => 1);
      // ventouses, deux rangs en quinconce, de plus en plus petites
      const nv = [9, 18, 26][q];
      for (let j = 0; j < nv; j++) for (let c = -1; c <= 1; c += 2) {
        const s = .1 + Math.pow((j + (c > 0 ? .5 : 0)) / nv, .88) * .85, e = rayon(s), t = e * .33; if (t < .025) continue;
        Ev.set(0, 0, -c * .42); Qv.setFromEuler(Ev); Mv.compose(new T.Vector3(c * e * .42, e * .84, 0), Qv, new T.Vector3(t, t, t)); peau.piece(i, s, gv, Mv, VENTRE);
        Ev.set(-Math.PI / 2, 0, 0); Mv.compose(new T.Vector3(c * e * .42 + c * t * .02, e * .84 + t * .08, 0), Qv.multiply(new T.Quaternion().setFromEuler(Ev)), new T.Vector3(t, t, t)); peau.piece(i, s, gd, Mv, C('#8e4038'));
      }
    }
    // manteau : grande tête bombée, crête et rides, penchée en arrière
    const im = NB; ch.push(chaine(18)); peau.long = 11; peau.fin = 0;
    peau.tube(im, 0, 1, [12, 20, 30][q], [10, 16, 22][q], (s, an) => { const e = 2.5 * Math.pow(Math.sin(Math.PI * clamp(.2 + s * .8, 0, 1)), .62) * (1 + .22 * Math.exp(-Math.pow((s - .55) / .2, 2))) * (1 + .035 * Math.sin(an * 9) * bosse(.2, .4, .8, 1, s)); return [e * 1.04, e * .94]; },
      (s, an) => { const v = Math.sin(an), k = teinteP(mixC(DOS, DOS2, s * .8), 77, s * 14, an * 3); return mixC(k, FLANC, clamp(v * .7 - .1 + .4 * Math.sin(s * 22 + Math.sin(an * 3) * 2) * .5, 0, .75)); },
      () => 2);
    const lumU = { value: 0 }, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .05, side: T.DoubleSide });
    mat.onBeforeCompile = s => {
      s.uniforms.uLumP = lumU; s.uniforms.uTP = UE.uT;
      s.vertexShader = 'attribute float aX; varying float vX; varying vec3 vPm; varying vec2 vPk;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vX = aX; vPm = position; vPk = uv;');
      s.fragmentShader = 'uniform float uLumP; uniform float uTP; varying float vX; varying vec3 vPm; varying vec2 vPk;' + G.GLSL.BRUIT + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // peau tachetée : plages sombres et grains clairs, dans le repère de la peau (la couture tombe du côté des ventouses)
        vec2 pk = vX > 1.5 ? vec2( vPk.x * 26., vPk.y * 17. ) : vec2( abs( vPk.x - .75 ) * 9., vPk.y * 34. ); float pn = fbm3( pk * .8 ), pg = vn( pk * 4.5 ), pv = vn( pk * 1.7 + 30. );
        if( vX > .5 ){ diffuseColor.rgb *= mix( .38, 1.35, smoothstep( .25, .72, pn ) ); diffuseColor.rgb += vec3( .30, .10, .05 ) * smoothstep( .74, .92, pg ) * .5; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if( vX > .5 ) roughnessFactor = clamp( .30 + pg * .4, 0., 1. );').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float pt = 0.; // points de lumière : un rang de chaque côté du bras, semis sur le manteau
        if( vX > .5 && vX < 1.5 ){ float n = 26., f = fract( vPk.y * n ) - .5; pt = smoothstep( .30, .16, length( vec2( f, ( abs( abs( vPk.x - .75 ) - .145 ) ) * 13. ) ) ) * step( .06, vPk.y ); }
        else if( vX > 1.5 ){ vec2 g = vec2( vPk.x * 30., vPk.y * 24. ); vec2 c = floor( g ); float h = h21( c ); pt = step( .72, h ) * smoothstep( .1 + .22 * h, .05, length( fract( g ) - .5 ) ) * smoothstep( .3, .45, vPk.y ); }
        float cr = pow( 1. - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3. );
        totalEmissiveRadiance += ( vec3( .10, 1.6, .85 ) * pt * ( .5 + .5 * sin( uTP * 3. - vPm.y * 1.1 ) ) + vec3( .02, .30, .16 ) * cr + vec3( .01, .12, .055 ) * exp( -max( vPm.y + .4, 0. ) * .8 ) ) * uLumP;`);
    };
    mat.customProgramCacheKey = () => 'kraken';
    const corps = new T.Mesh(peau.geo(ch), mat); corps.frustumCulled = false; grp.add(corps);
    // les yeux hors de l'eau, de part et d'autre du manteau
    const UY = { uOuv: { value: 1 }, uNuit: u.uNuit }, yeux = new T.InstancedMesh(new T.SphereGeometry(1, [10, 14, 20][q], [8, 10, 14][q]), new T.ShaderMaterial({ uniforms: UY,
      vertexShader: 'varying vec3 vO; varying vec3 vN; varying vec3 vV; void main(){ vO = position; vec4 m = modelViewMatrix * instanceMatrix * vec4( position, 1. ); vV = -m.xyz; vN = normalMatrix * mat3( instanceMatrix ) * normal; gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec3 vO; varying vec3 vN; varying vec3 vV; uniform float uOuv; uniform float uNuit; void main(){ vec2 g = vO.xy; float r = length( g ), an = atan( g.y, g.x );
        vec3 c = mix( vec3( 1.9, 1.05, .12 ), vec3( .55, .5, .04 ), smoothstep( .15, .7, r ) ) * ( .7 + .3 * sin( an * 31. ) * sin( an * 17. + r * 9. ) );
        c = mix( c, vec3( .10, .16, .07 ), smoothstep( .74, .82, r ) ); c = mix( c, vec3( .004 ), smoothstep( .03, -.02, max( abs( g.y ) - .17 * sqrt( max( 0., 1. - g.x * g.x * 3. ) ), abs( g.x ) - .55 ) ) );
        c = mix( c, vec3( .10, .02, .03 ), smoothstep( .0, .06, abs( g.y ) - uOuv * .72 ) ); c += pow( max( dot( normalize( vN ), normalize( normalize( vV ) + vec3( -.4, .7, .3 ) ) ), 0. ), 60. ) * 1.6;
        gl_FragColor = vec4( c, 1. );` + SORTIE + '}' }), 2); yeux.frustumCulled = false; grp.add(yeux);

    // ---------- la gerbe : une colonne d'eau qui jaillit, s'ouvre en corolle vers la parcelle et se déchire ----------
    const UG = { uT: UE.uT, uH: { value: 0 }, uOuv: { value: 0 }, uUse: { value: 0 }, uNuit: u.uNuit, uSoleilTeinte: u.uSoleilTeinte }, ng = [14, 24, 40][q], gg = new T.PlaneGeometry(1, 1, ng, [8, 14, 22][q]);
    const gerbe = new T.Mesh(gg, new T.ShaderMaterial({ uniforms: UG, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `uniform float uT; uniform float uH; uniform float uOuv; varying vec2 vQ; varying float vB; void main(){
        float a = uv.x * 6.28318, v = uv.y, h = v * uH, r = mix( 2.3, 1.15, smoothstep( 0., .35, v ) ) + uOuv * 6.2 * pow( v, 3.2 ) * ( 1. + .35 * cos( a ) ) + .22 * sin( a * 5. + v * 7. - uT * 5. ) * ( .4 + v );
        float y = h - uOuv * 3.4 * pow( v, 7. ) * ( 1. + .3 * sin( a * 7. ) ); vQ = uv; vec3 p = vec3( cos( a ) * r + uOuv * v * v * 1.5, y, sin( a ) * r );
        vec4 m = modelViewMatrix * vec4( p, 1. ); vec3 n = normalize( normalMatrix * vec3( cos( a ), .25, sin( a ) ) ); vB = pow( 1. - abs( dot( n, normalize( -m.xyz ) ) ), 1.6 ); gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'uniform float uT; uniform float uUse; uniform float uNuit; varying vec2 vQ; varying float vB;' + G.GLSL.BRUIT + `void main(){
        vec2 p = vec2( vQ.x * 22., vQ.y * 5. - uT * 2.6 ); float n = vn( vec2( mod( p.x, 22. ), p.y ) ) * .55 + vn( vec2( mod( p.x * 2., 44. ), p.y * 2.3 ) ) * .45;
        float bord = smoothstep( 1., .82, vQ.y + ( n - .5 ) * .35 ), a = ( .22 + .6 * vB + .5 * smoothstep( .45, .8, n ) ) * bord * smoothstep( uUse - .12, uUse + .12, n + .02 );
        vec3 c = mix( vec3( .10, .42, .34 ), vec3( .92, 1.12, 1.02 ), clamp( smoothstep( .35, .8, n ) * .8 + vB * .5, 0., 1. ) ) * ( 1. - uNuit * .45 ); c += vec3( .06, .5, .25 ) * ( 1. - vQ.y ) * .6;
        if( a < .01 ) discard; gl_FragColor = vec4( c, min( a, .95 ) * smoothstep( 0., .04, vQ.y ) );` + SORTIE + '}' }));
    gerbe.position.set(cx, EAU, cz); gerbe.frustumCulled = false; gerbe.renderOrder = 6; grp.add(gerbe);

    // ---------- gouttes : bulles, éclaboussures à chaque bras, puis la pluie irisée qui retombe sur la parcelle ----------
    const F = [.3, .6, 1][q], gouttes = semis(Math.round(2600 * F), { g: 6, etire: .3 });
    const t0B = i => 5.4 + [0, .9, .35, 1.7, .6, 2.1, 1.3, 1.9][i], blanc = [.85, 1.05, .98], vert = [.35, .95, .6];
    B.forEach((b, i) => { b.t0 = t0B(i); b.x = Math.cos(b.a) * b.R; b.z = Math.sin(b.a) * b.R; });
    for (let i = 0; i < 90 * F; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 7, t = .5 + r() * 5; gouttes.jet(t, cx + Math.cos(a) * d, EAU - .1, cz + Math.sin(a) * d, (r() - .5) * .3, 1.4 + r() * 1.6, (r() - .5) * .3, .55 + r() * .3, (.03 + r() * .05), r() < .5 ? vert : blanc); }
    const eclat = (t, x, z, n, v, s) => { for (let i = 0; i < n * F; i++) { const a = r() * TAU, k = .35 + r() * .65; gouttes.jet(t + r() * .45, cx + x + Math.cos(a) * .6, EAU, cz + z + Math.sin(a) * .6, Math.cos(a) * v * .42 * k, v * (.5 + r() * .7), Math.sin(a) * v * .42 * k, 1 + r() * .9, s * (.5 + r()), r() < .25 ? vert : blanc); } };
    B.forEach((b, i) => { eclat(b.t0 + .15, b.x, b.z, 80, 6, .055); eclat(14.6 + (i * 5 % 8) * .22, b.x, b.z, 26, 4, .05); for (let j = 0; j < 14 * F; j++) { const t = b.t0 + .8 + r() * 3.5; gouttes.jet(t, cx + b.x * (1.1 + r() * .6), 2 + r() * 5, cz + b.z * (1.1 + r() * .6), (r() - .5) * .6, 0, (r() - .5) * .6, 1 + r() * .4, .035 + r() * .03, blanc); } });
    eclat(7.7, .5, 0, 130, 5.5, .06); eclat(10.7, 0, 0, 220, 10, .075);
    // la pluie : chaque goutte part de la corolle et tombe en cloche sur un point de la parcelle ; sa teinte suit sa portée, l'arc se dessine de lui-même
    const TG = 11.35, W = geo.W, DP = geo.DP;
    for (let i = 0, n = gouttes.objet.geometry.attributes.iA.count - gouttes.n; i < n; i++) {
      const p = Math.pow(r(), .85), x = lerp(-27, W * .93, p), z = (r() * 2 - 1) * DP * .92, y = sol(x, z), t = 1.9 + p * 2 + r() * .5, x0 = cx + 1 + r() * 3, y0 = 12 + r() * 2.5, z0 = cz + (r() - .5) * 5, c = arc(.02 + clamp(p + (r() - .5) * .1, 0, 1) * .78), s = .55 + r() * .5;
      gouttes.jet(TG + Math.pow(r(), 1.3) * 2.2, x0, y0, z0, (x - x0) / t, (y - y0) / t + 3 * t, (z - z0) / t, t, (.05 + r() * .07), [(.45 + c[0]) * s * 1.7, (.45 + c[1]) * s * 1.7, (.45 + c[2]) * s * 1.7]);
    }
    grp.add(gouttes.objet);

    // ---------- l'arc-en-ciel, posé sur la parcelle à l'opposé du soleil ----------
    const UA = { uA: { value: 0 } }, ga = new T.RingGeometry(21, 26, q === 0 ? 32 : 64, 1, 0, Math.PI), pa = ga.attributes.position, ua = ga.attributes.uv; for (let i = 0; i < pa.count; i++) ua.setXY(i, (Math.hypot(pa.getX(i), pa.getY(i)) - 21) / 5, Math.atan2(pa.getY(i), pa.getX(i)) / Math.PI);
    const iris = new T.Mesh(ga, new T.ShaderMaterial({ uniforms: UA, transparent: true, depthWrite: false, side: T.DoubleSide, ...AJOUT, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: 'varying vec2 vQ; uniform float uA; void main(){ float h = ( 1. - vQ.x ) * .8; vec3 c = clamp( abs( mod( h * 6. + vec3( 0., 4., 2. ), 6. ) - 3. ) - 1., 0., 1. ); gl_FragColor = vec4( c * c * uA * smoothstep( 0., .25, vQ.x ) * smoothstep( 1., .7, vQ.x ) * smoothstep( 0., .16, vQ.y ) * smoothstep( 0., .16, 1. - vQ.y ), 1. );' + SORTIE + '}' }));
    iris.position.set(4, -3, -2); iris.rotation.y = -Math.PI / 2 + .12; iris.renderOrder = 5; grp.add(iris);

    // ---------- mise en scène ----------
    const HA = [0, 1, 0], ou = [0, 0, 0], QM = new T.Quaternion(), Vm = new T.Vector3(), Sm = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), Mm = new T.Matrix4();
    function poserBras(b, c, t) {
      const e = Math.pow(lisse(0, 1.7, t - b.t0), .8) * (1 - lisse(0, 1.9, t - b.fin)), L = b.L, sous = (1 - e) * (L + 1) + 1.2; // longueur encore sous l'eau
      const elan = bosse(9.3, 10.3, 10.55, 10.95, t), jete = Math.exp(-Math.pow((t - 11.1) / .5, 2)), ouvre = lisse(10.9, 12.2, t), sortie = 1 - lisse(1.2, 3.2, t - b.t0), adieu = lisse(-1.2, .3, t - b.fin);
      const az = b.a + b.vrille * (1 - elan * .7), x = cx + b.x, z = cz + b.z; ou[0] = Math.cos(az); ou[1] = 0; ou[2] = Math.sin(az);
      const pench = (b.pench + elan * 1.5 - jete * .9 + ouvre * .35) / L, coil = (b.coil * (.55 + sortie * 1.1 + elan * -.3 + ouvre * .1 + adieu * .9) * (1 - jete * .8)) * b.sens / L, on = (4.6 + 1.4 * sortie) / L * (1 - elan * .5), w = b.v * 1.9, pj = (t - 10.75) / .75;
      courber(c, x, EAU - .8 - (1 - e) * (L + 1) - .4, z, HA, ou, L, s => {
        const g = lisse(-.02, .16, (s * L - sous) / L), z3 = lisse(.42, 1, s); // la partie immergée monte droit
        return g * (pench + coil * z3 * z3 * 2.6 + on * Math.sin(TAU * s * 1.15 - t * w + b.ph) * (.35 + s) - 9 / L * jete * Math.exp(-Math.pow((s - pj) * 4, 2)));
      }, s => lisse(-.02, .16, (s * L - sous) / L) * on * .85 * Math.sin(TAU * s * .85 - t * w * .71 + b.ph2));
      const v = bras[b.i]; v.x = b.x; v.y = b.z; v.z = b.r0; v.w = clamp(e * 1.6, 0, 1) * (.45 + .55 * sortie + .5 * jete);
    }
    B.forEach((b, i) => { b.i = i; b.fin = 14.4 + (i * 5 % 8) * .22; }); B[1 % NB].fin = 16; // un bras s'attarde : il salue
    const cles = rail([
      [0, -17, 5.2, 7.5, -33, .2, -6], [.12, -20, 4.6, 5.5, -35, -.6, -7.5], [.2, -25.4, 6.4, .2, -35.6, -.9, -7.6], [.285, -26, 5.8, -1.2, -36, -.2, -7.6],
      [.36, -21.5, 3.2, 3.6, -35, 3, -7.5], [.5, -22.5, 3.0, 8.5, -35.5, 4.6, -7.6], [.6, -27, 3.6, 12.5, -35.5, 6, -7], [.67, -42, 7.5, 14, -33, 6.4, -6], [.77, -61, 15, 7, -18, 4.4, -5], [.86, -62, 15.5, 2, -16, 3, -5], [.95, -54, 12, 12, -28, 1.5, -6], [1, -47, 11.5, 19, -24, 1, -5]
    ]);
    const pos = new T.Vector3(), cible = new T.Vector3(), lum = { teinte: [1, 1, 1], force: 1, ambiance: 1, pluie: 0, ciel: { nuit: 0, bas: [.42, .56, .50], haut: [.045, .075, .095], voile: 0, halo: .35, haloC: [.8, 1, .7] }, onde: { x: -18, z: -6, k: 0, force: 0, couleur: [.5, 1.3, 1.2] } };
    return {
      objet: grp,
      maj(tG, k) {
        const t = k * D; UE.uT.value = t;
        const rm = ctx.RM; UE.uActif.value = bosse(0, 1.6, 17, 18, t);
        UE.uCreux.value = 3.1 * bosse(1.2, 4.2, 5.2, 6.6, t) - .9 * Math.exp(-Math.pow((t - 6.7) / .5, 2)) + 1.7 * bosse(9.6, 10.5, 10.6, 11, t) - 1.6 * Math.exp(-Math.pow((t - 11.2) / .4, 2)) + 1.6 * bosse(14.4, 15.8, 16.3, 17.6, t);
        UE.uHoule.value = .1 * bosse(0, 2, 16.5, 18, t) + .42 * bosse(4.8, 6.4, 13, 16.5, t); UE.uTour.value = .8 * bosse(1.5, 4, 5.4, 7, t) + 1.1 * bosse(14, 15.6, 16.6, 17.8, t);
        UE.uLum.value = (.95 * bosse(.8, 4, 5.6, 8, t) + .5 * bosse(5, 7, 16, 17.7, t)) * (.88 + .12 * Math.sin(t * 2.1));
        { // l'œil traverse le creux, s'arrête, regarde, cligne et s'enfonce
          const o = UE.uOeil.value, a = lisse(2.9, 4.1, t), b = lisse(5, 6, t); o.x = cx + 4.4 - 4.2 * a - 3 * b; o.y = cz - 7 + 7.2 * a + 3 * b; o.z = -.62 - .35 * (1 - a) + .3 * b; o.w = bosse(2.9, 3.6, 5.25, 5.9, t);
          UE.uIris.value.set(lisse(3, 3.7, t) * (1 - .97 * Math.exp(-Math.pow((t - 4.72) / .09, 2))), -.3 + .45 * lisse(3.8, 4.4, t), -.12 + .16 * lisse(4.1, 4.5, t));
        }
        for (let i = 0; i < NB; i++) poserBras(B[i], ch[i], t);
        // manteau
        const em = lisse(7.2, 9.4, t) * (1 - lisse(14.2, 16.2, t)), res = Math.sin(t * 1.6) * .12, cm = ch[im]; corps.visible = yeux.visible = t > 5 && t < 17.95;
        ou[0] = 1; ou[1] = 0; ou[2] = .25 * Math.sin(t * .5); cm.k = 1 + .025 * Math.sin(t * 2.4) + .07 * bosse(9.4, 10.4, 10.5, 11, t);
        courber(cm, cx - .8, EAU - 11.5 + em * 9.3 + res, cz, HA, ou, 11, s => -.11 * lisse(.35, 1, s) - .02 + .035 * Math.sin(t * .9 + s * 3), s => .03 * Math.sin(t * .7 + s * 4)); peau.poser();
        for (let i = 0; i < 2; i++) { // yeux : au-dessus de la ligne d'eau, tournés vers la parcelle
          const c = i ? 1 : -1, j = 8 * 3; X.set(cm.S[j], cm.S[j + 1], cm.S[j + 2]); Y.set(cm.A[j], cm.A[j + 1], cm.A[j + 2]); Z.set(cm.U[j], cm.U[j + 1], cm.U[j + 2]);
          Vm.set(cm.P[j], cm.P[j + 1], cm.P[j + 2]).addScaledVector(X, c * 1.75).addScaledVector(Z, 1.85); Z.addScaledVector(X, c * .55).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); Mm.makeBasis(X, Y, Z); QM.setFromRotationMatrix(Mm); Sm.setScalar(.95); Mm.compose(Vm, QM, Sm); yeux.setMatrixAt(i, Mm);
        }
        yeux.instanceMatrix.needsUpdate = true; UY.uOuv.value = (.25 + .75 * lisse(8.4, 9, t) - .45 * lisse(13.8, 14.6, t)) * (1 - .96 * Math.exp(-Math.pow((t - 9.7) / .09, 2)));
        lumU.value = .9 * bosse(5.2, 7.5, 14, 17, t) + .8 * Math.exp(-Math.pow((t - 11) / .7, 2));
        // gerbe
        UG.uH.value = 14.5 * Math.pow(lisse(10.6, 11.5, t), .8) * (1 - .35 * lisse(12, 13.6, t)); UG.uOuv.value = lisse(10.95, 12.4, t); UG.uUse.value = 1.1 * lisse(11.7, 13.7, t); gerbe.visible = t > 10.6 && t < 13.7;
        gouttes.objet.visible = !rm || t > 11; gouttes.maj(t);
        UA.uA.value = (q ? .34 : .11) * // sans post-traitement, l'addition se voit davantage
          bosse(12.2, 14, 15.6, 17.4, t); iris.visible = UA.uA.value > .002;
      },
      camera(k) { const c = cles(k), po = ctx.portrait ? .62 * lisse(.64, .74, k) : 0; pos.set(c[0], c[1], c[2]); cible.set(lerp(c[3], cx, po), c[4], lerp(c[5], cz, po)); return { pos, cible }; }, // tenu droit, l'écran garde le Kraken au milieu
      lumiere(k) { // l'orage se ferme sur l'étang, puis la gerbe ouvre le ciel
        const t = k * D, s = 1 - .82 * lisse(11.2, 13.2, t), e = Math.exp(-Math.pow((t - 11.05) / .35, 2)); lum.teinte[0] = 1 - .45 * s; lum.teinte[1] = 1 - .08 * s; lum.teinte[2] = 1 + .1 * s; lum.force = 1 - .55 * s + .5 * e; lum.ambiance = 1 - .15 * s + .5 * e;
        lum.ciel.nuit = .42 * s; lum.ciel.voile = .86 * s; lum.pluie = .25 * s; lum.onde.k = clamp((t - 12.6) / 3.2, 0, 1); lum.onde.force = t > 12.6 && t < 15.8 ? .8 : 0; return lum;
      },
      liberer() { gv.dispose(); gd.dispose(); }
    };
  }
  window.SylveMythes.kraken = { duree: D, milieu: 'marais', image: .5, creer };
})();
