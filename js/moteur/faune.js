// Sylve, nouveau moteur 3D, lot 3 : la faune.
// Les 7 animaux de js/data.js, modelés en volumes lisses à couleurs de sommets, ailes peintes en canvas.
// Expose window.SylveFaune = { init(T, { qualite }), creer(id), especes }.
// Convention : l'animal regarde vers +Z, Y vers le haut. L'origine de `objet` est le point d'appui
// (le sol, la surface de l'eau ou le perchoir) ; les animaux qui volent se tiennent d'eux-mêmes au-dessus.
(function () {
  'use strict';
  let T = window.THREE, Q = 2, RMF = false;
  if (!T || !window.SylveGfx) return;
  const { RNG, clamp, lisse: smooth, lerp: mix, easeIO, mixC, h3, toile, peinte: texture } = window.SylveGfx.outils;
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let RMS = !!(mq && mq.matches);
  if (mq && mq.addEventListener) mq.addEventListener('change', e => { RMS = e.matches; });
  const RM = () => RMS || RMF;

  // ---------- outils ----------
  const PI = Math.PI, TAU = PI * 2;
  const CC = {};
  // déclinaisons : un même modèle simple, d'autres couleurs et une autre taille (la palette remplace les teintes du modèle de base)
  let VAR = null;
  function C(hex) { if (VAR && VAR.pal && VAR.pal[hex]) hex = VAR.pal[hex]; if (CC[hex]) return CC[hex]; const c = new T.Color(hex).convertSRGBToLinear(); return (CC[hex] = [c.r, c.g, c.b]); }
  // nombre de segments selon la qualité (la qualité 0 divise les maillages par trois environ)
  const S = n => Q === 0 ? Math.max(5, Math.round(n * .58)) : n;
  const vers = (v, cible, dt, vit) => v + (cible - v) * Math.min(1, dt * vit);

  // Affine une suite de profils (tableaux de nombres) par une courbe de Catmull-Rom : n + 1 profils lisses.
  function affiner(rows, n) {
    const out = [], m = rows.length - 1; n = Q === 0 ? Math.max(m, Math.round(n * .6)) : n;
    for (let i = 0; i <= n; i++) {
      const f = i / n * m, i1 = Math.min(m - 1, Math.floor(f)), t = f - i1, p0 = rows[Math.max(0, i1 - 1)], p1 = rows[i1], p2 = rows[i1 + 1], p3 = rows[Math.min(m, i1 + 2)];
      out.push(p1.map((b, k) => { const a = p0[k], c = p2[k], d = p3[k], v = .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); return k >= 2 ? Math.max(v, Math.min(b, c)) : v; }));
    }
    return out;
  }

  // ---------- constructeur de géométrie : volumes lisses, couleurs de sommets ----------
  function B() { this.P = []; this.C = []; this.U = []; this.I = []; this.G = []; this.n = 0; this.prim = 0; this.M = null; this.grain = .1; }
  B.prototype.v = function (x, y, z, c, u, w) {
    if (this.M) { const e = this.M.elements, X = x, Y = y, Z = z; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; }
    const g = 1 + (h3(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) - .5) * this.grain;
    this.P.push(x, y, z); this.C.push(c[0] * g, c[1] * g, c[2] * g); this.U.push(u || 0, w || 0); this.G.push(this.prim); return this.n++;
  };
  // Volume tendu sur des anneaux elliptiques : an = [{ c: [x, y, z], rx, ry, ryb }, ...].
  // rx : demi-largeur (vers X), ry : demi-hauteur vers le dos, ryb : vers le ventre. col : couleur ou fonction (k, sin, cos, p, i).
  B.prototype.loft = function (an, cotes, col, o) {
    o = o || {}; this.prim++;
    const n = an.length, base = this.n, uvk = o.uvk || 9, fn = typeof col === 'function';
    let L = 0, rm = 0; an.forEach(a => { rm += a.rx + a.ry; }); rm /= 2 * n;
    const uRep = Math.max(1, Math.round(TAU * rm * uvk));
    for (let i = 0; i < n; i++) {
      const a = an[Math.max(0, i - 1)].c, b = an[Math.min(n - 1, i + 1)].c, R = an[i];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let rf = o.ref || [1, 0, 0], d = rf[0] * tx + rf[1] * ty + rf[2] * tz;
      if (Math.abs(d) > .97) { rf = [0, 0, 1]; d = tz; }
      let sx = rf[0] - d * tx, sy = rf[1] - d * ty, sz = rf[2] - d * tz; const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
      const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
      if (i) L += Math.hypot(R.c[0] - an[i - 1].c[0], R.c[1] - an[i - 1].c[1], R.c[2] - an[i - 1].c[2]);
      for (let k = 0; k <= cotes; k++) {
        const ang = k / cotes * TAU, ca = Math.cos(ang), sa = Math.sin(ang), ry = sa < 0 && R.ryb != null ? R.ryb : R.ry;
        const p = [R.c[0] + sx * R.rx * ca + ux * ry * sa, R.c[1] + sy * R.rx * ca + uy * ry * sa, R.c[2] + sz * R.rx * ca + uz * ry * sa];
        this.v(p[0], p[1], p[2], fn ? col(i / (n - 1), sa, ca, p, i) : col, k / cotes * uRep, L * uvk);
      }
    }
    const w = cotes + 1;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < cotes; k++) { const a = base + i * w + k, b = a + 1, c = a + w, d = c + 1; this.I.push(a, b, c, b, d, c); }
    if (!o.ouvert) {
      const p0 = o.deb || an[0].c, p1 = o.fin || an[n - 1].c;
      const c0 = this.v(p0[0], p0[1], p0[2], fn ? col(0, 0, 0, p0, 0) : col, 0, 0);
      for (let k = 0; k < cotes; k++) this.I.push(c0, base + k + 1, base + k);
      const c1 = this.v(p1[0], p1[1], p1[2], fn ? col(1, 0, 0, p1, n - 1) : col, 0, L * uvk), b1 = base + (n - 1) * w;
      for (let k = 0; k < cotes; k++) this.I.push(c1, b1 + k, b1 + k + 1);
    }
    return this;
  };
  // Ellipsoïde ; col : couleur ou fonction de la direction unitaire (dx, dy, dz) et du point.
  B.prototype.ell = function (c, r, col, su, sv, o) {
    const an = [], fn = typeof col === 'function';
    for (let i = 1; i < sv; i++) { const a = i / sv * PI, s = Math.sin(a); an.push({ c: [c[0], c[1], c[2] - Math.cos(a) * r[2]], rx: r[0] * s, ry: r[1] * s }); }
    const f = fn ? (k, sa, ca, p) => col((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2], p) : col;
    return this.loft(an, su, f, Object.assign({ deb: [c[0], c[1], c[2] - r[2]], fin: [c[0], c[1], c[2] + r[2]] }, o || {}));
  };
  // Tube de section ronde le long de points.
  B.prototype.tube = function (pts, rad, cotes, col, o) {
    return this.loft(pts.map((p, i) => { const r = typeof rad === 'number' ? rad : rad[i]; return { c: p, rx: r, ry: r }; }), cotes, col, o);
  };
  // Piquant ou poil : petite pyramide à trois faces.
  B.prototype.pic = function (p, d, len, r, c0, c1) {
    this.prim++;
    const dl = Math.hypot(d[0], d[1], d[2]) || 1, dx = d[0] / dl, dy = d[1] / dl, dz = d[2] / dl;
    let ax = Math.abs(dy) > .9 ? 1 : 0, ay = Math.abs(dy) > .9 ? 0 : 1, az = 0;
    let sx = ay * dz - az * dy, sy = az * dx - ax * dz, sz = ax * dy - ay * dx; const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
    const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx, b = this.n;
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r; this.v(p[0] + sx * ca + ux * sa, p[1] + sy * ca + uy * sa, p[2] + sz * ca + uz * sa, c0, k / 3, 0); }
    const t = this.v(p[0] + dx * len, p[1] + dy * len, p[2] + dz * len, c1, .5, 1);
    this.I.push(b, b + 1, t, b + 1, b + 2, t, b + 2, b, t);
    return this;
  };
  // Polygone plat à deux faces, en éventail autour du premier point.
  B.prototype.plat = function (pts, col, uvs) {
    this.prim++;
    for (let f = 0; f < 2; f++) {
      const b = this.n;
      pts.forEach((p, i) => this.v(p[0], p[1], p[2], Array.isArray(col[0]) ? col[i] : col, uvs ? uvs[i][0] : 0, uvs ? uvs[i][1] : 0));
      for (let i = 1; i < pts.length - 1; i++) f ? this.I.push(b, b + i + 1, b + i) : this.I.push(b, b + i, b + i + 1);
      this.prim++;
    }
    return this;
  };
  B.prototype.geo = function () {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2));
    g.setIndex(this.I); g.computeVertexNormals();
    // les coutures des volumes : on moyenne les normales des sommets confondus d'une même pièce
    const N = g.attributes.normal.array, P = this.P, m = new Map();
    for (let i = 0; i < this.n; i++) {
      const k = this.G[i] + '|' + Math.round(P[i * 3] * 4000) + '|' + Math.round(P[i * 3 + 1] * 4000) + '|' + Math.round(P[i * 3 + 2] * 4000);
      let e = m.get(k); if (!e) { e = [0, 0, 0, []]; m.set(k, e); }
      e[0] += N[i * 3]; e[1] += N[i * 3 + 1]; e[2] += N[i * 3 + 2]; e[3].push(i);
    }
    m.forEach(e => { if (e[3].length < 2) return; const l = Math.hypot(e[0], e[1], e[2]) || 1; e[3].forEach(i => { N[i * 3] = e[0] / l; N[i * 3 + 1] = e[1] / l; N[i * 3 + 2] = e[2] / l; }); });
    g.computeBoundingSphere();
    return g;
  };

  // ---------- textures peintes ----------
  let _poil = null, _aileClaire = null, _aileMachaon = null;
  // pelage : stries fines, sert de relief et module légèrement la couleur
  function texPoil() {
    if (_poil) return _poil;
    const W = 128, c = toile(W, W), x = c.getContext('2d'), r = RNG(7);
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 1500; i++) {
      const px = r() * W, py = r() * W, l = 6 + r() * 12, g = Math.round(150 + r() * 105);
      x.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',.55)'; x.lineWidth = .8 + r() * .8;
      for (let ox = -W; ox <= W; ox += W) for (let oy = -W; oy <= W; oy += W) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + (r() - .5) * 3, py + oy + l); x.stroke(); }
    }
    _poil = texture(c, false); _poil.wrapS = _poil.wrapT = T.RepeatWrapping; return _poil;
  }
  // aile transparente nervurée (libellule, bourdon)
  function texAileClaire() {
    if (_aileClaire) return _aileClaire;
    const W = 256, H = 64, c = toile(W, H), x = c.getContext('2d');
    const contour = () => { x.beginPath(); x.moveTo(4, 34); x.bezierCurveTo(60, 4, 200, 2, 250, 26); x.bezierCurveTo(254, 44, 200, 60, 90, 54); x.bezierCurveTo(40, 52, 10, 44, 4, 34); x.closePath(); };
    contour(); x.fillStyle = 'rgba(222,236,240,.34)'; x.fill(); x.save(); x.clip();
    const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,230,170,.25)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(190,225,255,.22)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(40,36,30,.8)'; x.lineWidth = 1.7; x.beginPath(); x.moveTo(4, 33); x.bezierCurveTo(70, 10, 190, 8, 250, 26); x.stroke();
    x.lineWidth = .9;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(4, 34); x.bezierCurveTo(80, 18 + i * 8, 180, 14 + i * 9, 252, 24 + i * 7); x.stroke(); }
    x.lineWidth = .5; x.globalAlpha = .45;
    for (let X = 14; X < 250; X += 9) { x.beginPath(); x.moveTo(X, 0); x.lineTo(X + 3, 64); x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = 'rgba(60,40,24,.9)'; x.fillRect(206, 11, 18, 5); x.restore();
    contour(); x.strokeStyle = 'rgba(40,36,30,.85)'; x.lineWidth = 1.3; x.stroke();
    _aileClaire = texture(c); return _aileClaire;
  }
  // ailes du machaon : antérieure en haut (512 x 256), postérieure en bas à gauche (256 x 256)
  function texAileMachaon() {
    if (_aileMachaon) return _aileMachaon;
    const c = toile(512, 512), x = c.getContext('2d'), r = RNG(31);
    const JAUNE = '#f6d84c', NOIR = '#17130f';
    // --- aile antérieure ---
    function contourAnt() { x.beginPath(); x.moveTo(8, 200); x.bezierCurveTo(150, 120, 330, 40, 478, 14); x.quadraticCurveTo(506, 12, 500, 40); x.quadraticCurveTo(470, 150, 372, 244); x.quadraticCurveTo(190, 236, 8, 222); x.closePath(); }
    x.save(); contourAnt(); x.fillStyle = JAUNE; x.fill(); x.clip();
    const gj = x.createLinearGradient(0, 0, 500, 0); gj.addColorStop(0, 'rgba(250,236,150,.0)'); gj.addColorStop(1, 'rgba(255,244,170,.5)'); x.fillStyle = gj; x.fillRect(0, 0, 512, 256);
    // bande marginale noire et lunules jaunes
    x.strokeStyle = NOIR; x.lineWidth = 104; x.beginPath(); x.moveTo(506, 20); x.quadraticCurveTo(474, 152, 372, 250); x.stroke();
    for (let i = 0; i < 8; i++) { const k = (i + .5) / 8, px = mix(482, 366, k) + Math.sin(k * PI) * 16, py = mix(34, 226, k); x.fillStyle = JAUNE; x.beginPath(); x.ellipse(px - 22, py + 2, 11, 8, -.8, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(240,214,90,.5)'; for (let i = 0; i < 260; i++) { const k = r(), px = mix(446, 330, k) + Math.sin(k * PI) * 14 - 8 + (r() - .5) * 12, py = mix(30, 222, k); x.fillRect(px, py, 1.6, 1.6); }
    // bord d'attaque noir et trois barres costales
    x.strokeStyle = NOIR; x.lineWidth = 20; x.beginPath(); x.moveTo(8, 198); x.bezierCurveTo(150, 118, 330, 38, 480, 12); x.stroke();
    [[188, 34, 70], [262, 30, 62], [334, 30, 52]].forEach(b => { x.save(); x.translate(b[0], mix(118, 52, (b[0] - 188) / 146)); x.rotate(-.42); x.fillStyle = NOIR; x.fillRect(-b[1] / 2, -6, b[1], b[2]); x.restore(); });
    // base sombre poudrée de jaune
    x.fillStyle = NOIR; x.beginPath(); x.moveTo(0, 256); x.lineTo(0, 150); x.lineTo(120, 138); x.lineTo(104, 256); x.closePath(); x.fill();
    x.fillStyle = 'rgba(244,214,80,.55)'; for (let i = 0; i < 420; i++) x.fillRect(r() * 112, 150 + r() * 90, 1.5, 1.5);
    // nervures
    x.strokeStyle = NOIR; x.lineWidth = 3.2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(60, 196); x.lineTo(262, 150); x.lineTo(250, 92); x.stroke();
    for (let i = 0; i < 8; i++) { const k = i / 7; x.beginPath(); x.moveTo(mix(250, 262, k), mix(92, 150, k)); x.lineTo(mix(476, 372, k) + Math.sin(k * PI) * 14, mix(38, 236, k)); x.stroke(); }
    x.beginPath(); x.moveTo(60, 204); x.lineTo(360, 232); x.stroke();
    x.restore(); contourAnt(); x.strokeStyle = NOIR; x.lineWidth = 4; x.stroke();
    // --- aile postérieure (décalée de 256 px vers le bas) ---
    x.save(); x.translate(0, 256);
    function contourPost() {
      x.beginPath(); x.moveTo(10, 14); x.bezierCurveTo(90, -4, 190, 6, 238, 52);
      x.quadraticCurveTo(256, 80, 240, 104); x.quadraticCurveTo(250, 128, 226, 146); x.quadraticCurveTo(228, 172, 200, 182); x.quadraticCurveTo(196, 204, 172, 204);
      x.quadraticCurveTo(178, 232, 166, 250); x.quadraticCurveTo(150, 256, 146, 240); x.quadraticCurveTo(146, 216, 134, 202);
      x.quadraticCurveTo(110, 204, 92, 186); x.quadraticCurveTo(40, 130, 10, 14); x.closePath();
    }
    contourPost(); x.fillStyle = JAUNE; x.fill(); x.clip();
    x.strokeStyle = NOIR; x.lineWidth = 92; x.beginPath(); x.moveTo(250, 40); x.quadraticCurveTo(262, 150, 180, 214); x.lineTo(150, 262); x.stroke();
    // taches bleues dans la bande, lunules jaunes au bord
    [[214, 78], [212, 112], [198, 144], [176, 168], [150, 180]].forEach((p, i) => {
      const g = x.createRadialGradient(p[0], p[1], 1, p[0], p[1], 15); g.addColorStop(0, 'rgba(96,150,236,.95)'); g.addColorStop(1, 'rgba(60,100,210,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(p[0], p[1], 15, 12, -.5 + i * .25, 0, TAU); x.fill();
    });
    [[240, 78], [238, 118], [220, 150], [194, 176], [164, 196]].forEach((p, i) => { x.fillStyle = JAUNE; x.beginPath(); x.ellipse(p[0], p[1], 9, 6, 1.1 - i * .28, 0, TAU); x.fill(); });
    // ocelle rouge de l'angle anal
    x.fillStyle = NOIR; x.beginPath(); x.arc(110, 180, 21, 0, TAU); x.fill();
    x.fillStyle = '#d9482a'; x.beginPath(); x.arc(110, 182, 14, 0, TAU); x.fill();
    x.strokeStyle = '#5f92ea'; x.lineWidth = 4; x.beginPath(); x.arc(110, 180, 16, PI * 1.1, PI * 1.9); x.stroke();
    // queue : noire, liseré jaune
    x.fillStyle = NOIR; x.fillRect(140, 200, 44, 60);
    // nervures
    x.strokeStyle = NOIR; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(14, 20); x.lineTo(112, 70); x.lineTo(84, 110); x.lineTo(14, 20); x.stroke();
    [[236, 60], [238, 104], [222, 144], [196, 180], [160, 210], [120, 196]].forEach((p, i) => { x.beginPath(); x.moveTo(mix(112, 84, i / 5), mix(70, 110, i / 5)); x.lineTo(p[0], p[1]); x.stroke(); });
    x.fillStyle = NOIR; x.beginPath(); x.moveTo(0, 0); x.lineTo(60, 0); x.lineTo(30, 60); x.lineTo(60, 150); x.lineTo(0, 110); x.closePath(); x.fill();
    x.fillStyle = 'rgba(244,214,80,.5)'; for (let i = 0; i < 160; i++) x.fillRect(r() * 46, r() * 110, 1.5, 1.5);
    x.restore();
    x.save(); x.translate(0, 256); contourPost(); x.strokeStyle = NOIR; x.lineWidth = 4; x.stroke(); x.restore();
    _aileMachaon = texture(c); return _aileMachaon;
  }

  // ---------- matériaux (un jeu par espèce, pour que le socle puisse les mettre en évidence) ----------
  function matPoil(rug, bosse) { const t = texPoil(); return new T.MeshStandardMaterial({ vertexColors: true, roughness: rug == null ? .86 : rug, metalness: 0, map: t, bumpMap: Q ? t : null, bumpScale: bosse || .004 }); }
  function matLisse(rug, vernis) {
    return Q === 0 ? new T.MeshStandardMaterial({ vertexColors: true, roughness: rug, metalness: .05 })
      : new T.MeshPhysicalMaterial({ vertexColors: true, roughness: rug, metalness: .08, clearcoat: vernis, clearcoatRoughness: .25 });
  }
  function matAileClaire() { return new T.MeshStandardMaterial({ map: texAileClaire(), transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .15, metalness: .1, emissive: new T.Color(.07, .08, .085) }); }
  // quadrilatère texturé (aile) : coins a, b, c, d et leurs uv
  function quadUV(P, U, I, a, b, c, d, ua, ub, uc, ud) { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(...ua, ...ub, ...uc, ...ud); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  function geoQuads(P, U, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
  function maille(g, m, ombre) { const o = new T.Mesh(g, m); o.castShadow = ombre !== false; o.receiveShadow = false; return o; }

  // hauteur du sol sous un point local de l'objet, relative à l'origine de l'objet (0 sans fonction fournie)
  function solRel(objet, opt, lx, lz) {
    if (!opt || !opt.hauteurSol) return 0;
    const c = Math.cos(objet.rotation.y), s = Math.sin(objet.rotation.y), sc = objet.scale.x;
    const wx = objet.position.x + (lx * c + lz * s) * sc, wz = objet.position.z + (-lx * s + lz * c) * sc;
    return (opt.hauteurSol(wx, wz) - objet.position.y) / sc;
  }

  // ---------- les modèles (géométries et matériaux, mis en cache par espèce) ----------
  const cache = {};
  const MODELES = {};

  // ----- machaon -----
  MODELES.machaon = function () {
    const b = new B(), no = C('#17130f'), ja = C('#f1d24a'), br = C('#3a2c1c');
    const raye = (dx, dy) => Math.abs(dx) > .55 && dy > -.5 ? ja : no;
    b.ell([0, 0, 0], [.021, .021, .046], raye, S(8), S(6));
    b.loft([[-.03, .017], [-.07, .016], [-.115, .012], [-.158, .006]].map(a => ({ c: [0, -.003, a[0]], rx: a[1], ry: a[1] })), S(8), (k, sa, ca) => Math.abs(ca) > .6 && sa > -.6 ? ja : no);
    b.ell([0, .003, .055], [.016, .015, .015], no, S(8), S(5));
    [-1, 1].forEach(s => {
      b.ell([s * .012, .006, .062], [.007, .008, .008], br, 5, 4);
      b.tube([[s * .005, .012, .064], [s * .022, .03, .105], [s * .036, .036, .14]], [.0016, .0013, .0012], 3, no);
      b.ell([s * .038, .037, .147], [.0035, .0035, .009], no, 4, 3);
    });
    // ailes d'un côté (côté +X), à plat dans le plan XZ, charnière sur l'axe Z
    const P = [], U = [], I = [], u = (px, py) => [px / 512, 1 - py / 512];
    // antérieure : la texture (512 x 256) s'étale de la base vers l'apex, le bord d'attaque vers l'avant
    quadUV(P, U, I, [.008, .004, -.085], [.36, .004, .02], [.36, .004, .21], [.008, .004, .105], u(0, 256), u(512, 256), u(512, 0), u(0, 0));
    // postérieure : base en haut à gauche, queue vers l'arrière
    quadUV(P, U, I, [.008, 0, -.255], [.235, 0, -.255], [.235, 0, .0], [.008, 0, .0], u(0, 512), u(256, 512), u(256, 256), u(0, 256));
    const tex = texAileMachaon();
    return {
      corps: b.geo(), aile: geoQuads(P, U, I),
      mCorps: matPoil(.8, .002),
      mAile: new T.MeshStandardMaterial({ map: tex, alphaTest: .5, side: T.DoubleSide, roughness: .7, metalness: 0, emissiveMap: tex, emissive: new T.Color(.16, .16, .16) })
    };
  };

  // ----- bourdon terrestre -----
  MODELES.bourdon = function () {
    const b = new B(), r = RNG(5), no = C('#16120e'), ja = C('#e9b522'), bl = C('#f1ebdc'), br = C('#2a2118');
    const thorax = (dx, dy, dz) => dz > .38 ? ja : no;
    const abdo = (dx, dy, dz) => dz < -.42 ? bl : dz > .3 && dz < .78 ? ja : no;
    b.ell([0, 0, 0], [.046, .044, .05], thorax, S(12), S(8));
    b.ell([0, -.006, -.088], [.05, .046, .068], abdo, S(12), S(10));
    b.ell([0, -.004, .06], [.027, .027, .024], no, S(8), S(5));
    [-1, 1].forEach(s => {
      b.ell([s * .019, .0, .068], [.011, .016, .013], br, 5, 4);
      b.tube([[s * .008, .012, .078], [s * .018, .028, .1], [s * .024, .024, .118]], .0022, 3, no);
      for (let k = 0; k < 3; k++) b.tube([[s * .028, -.028, .03 - k * .03], [s * .058, -.05, .038 - k * .036], [s * .05, -.085, .028 - k * .042]], [.006, .0045, .003], 4, no);
    });
    // la fourrure : petits poils dressés, de la couleur de la bande qu'ils couvrent
    const poils = (c, rr, col, n) => {
      for (let i = 0; i < n; i++) {
        const dz = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - dz * dz), dx = Math.cos(a) * s, dy = Math.sin(a) * s;
        if (dy < -.7) continue;
        const cl = col(dx, dy, dz);
        b.pic([c[0] + dx * rr[0] * .95, c[1] + dy * rr[1] * .95, c[2] + dz * rr[2] * .95], [dx * .8, dy * .8 + .1, dz * .8 - 1.1], .016 + r() * .012, Q ? .0032 : .006, mixC(cl, [0, 0, 0], .12), mixC(cl, [1, 1, 1], .12));
      }
    };
    poils([0, 0, 0], [.046, .044, .05], thorax, Q ? 260 : 110);
    poils([0, -.006, -.088], [.05, .046, .068], abdo, Q ? 380 : 160);
    const P = [], U = [], I = [];
    quadUV(P, U, I, [.012, .0, -.03], [.165, .0, -.075], [.165, .0, -.012], [.012, .0, .028], [0, 0], [1, 0], [1, 1], [0, 1]);
    quadUV(P, U, I, [.012, -.002, -.055], [.115, -.002, -.105], [.115, -.002, -.06], [.012, -.002, -.02], [0, 0], [1, 0], [1, 1], [0, 1]);
    return { corps: b.geo(), aile: geoQuads(P, U, I), mCorps: matPoil(.95, .002), mAile: matAileClaire() };
  };

  // ----- anax empereur -----
  MODELES.libellule = function () {
    const b = new B(), ve = C('#5c9a2e'), ve2 = C('#8fc24a'), bl = C('#1c78cc'), bl2 = C('#5ab0f2'), no = C('#14161a'), oe = C('#2c8c8a'), oe2 = C('#72d4c2');
    b.grain = .05;
    b.ell([0, 0, .02], [.036, .038, .058], (dx, dy) => mixC(ve2, ve, smooth(-.3, .4, dy)), S(16), S(12));
    b.ell([0, .004, .09], [.028, .024, .022], (dx, dy, dz) => dz > .2 ? ve2 : no, S(8), S(6));
    [-1, 1].forEach(s => b.ell([s * .018, .013, .095], [.019, .021, .019], (dx, dy) => dy > 0 ? oe : oe2, S(10), S(7)));
    // abdomen : dix segments bleus, ligne dorsale noire, anneaux sombres aux jointures
    for (let i = 0; i < 9; i++) {
      const z0 = -.035 - i * .043, z1 = z0 - .04, r0 = mix(.015, .009, i / 8), c0 = i === 0 ? ve : bl;
      b.loft([{ c: [0, 0, z0], rx: r0, ry: r0 }, { c: [0, 0, (z0 + z1) / 2], rx: r0 * 1.12, ry: r0 * 1.12 }, { c: [0, 0, z1], rx: r0 * .95, ry: r0 * .95 }], S(8), (k, sa, ca) => sa > .86 ? no : mixC(c0, bl2, k * .6 + (sa < -.3 ? .3 : 0)));
      b.tube([[0, 0, z1 + .004], [0, 0, z1 - .003]], r0 * 1.03, S(8), no);
    }
    b.tube([[0, 0, -.42], [0, .002, -.445]], [.006, .002], 4, no);
    [-1, 1].forEach(s => { for (let k = 0; k < 3; k++) b.tube([[s * .015, -.025, .05 - k * .02], [s * .04, -.045, .068 - k * .016], [s * .028, -.062, .095 - k * .014]], [.003, .0026, .002], 3, no); });
    // une aile dans le plan XZ, base à l'origine, étirée vers +X
    const aile = L => { const P = [], U = [], I = []; quadUV(P, U, I, [0, 0, -L * .135], [L, 0, -L * .135], [L, 0, L * .135], [0, 0, L * .135], [.012, .03], [.988, .03], [.988, .97], [.012, .97]); return geoQuads(P, U, I); };
    return { corps: b.geo(), aileAv: aile(.34), aileAr: aile(.31), mCorps: matLisse(.28, .7), mAile: matAileClaire() };
  };

  // ----- grenouille verte -----
  MODELES.grenouille = function () {
    const r = RNG(12), ve = C('#6aa835'), ve2 = C('#8fc24a'), fo = C('#3f6a22'), cr = C('#e2e3b8'), no = C('#14140f'), or = C('#c9a33a'), br = C('#5a4a26');
    const taches = []; for (let i = 0; i < 16; i++) taches.push([(r() - .5) * .17, (r() - .35) * .3, .009 + r() * .012]);
    const peau = (p, sa, ca) => {
      if (sa < -.25) return cr;
      let c = mixC(cr, ve, smooth(-.25, .2, sa));
      if (sa > .2) for (let i = 0; i < taches.length; i++) { const t = taches[i]; if (Math.hypot(p[0] - t[0], p[2] - t[1]) < t[2]) { c = fo; break; } }
      if (Math.abs(ca) < .13 && sa > 0) c = mixC(c, ve2, .8);   // la ligne claire du dos
      if (Math.abs(ca) > .55 && Math.abs(ca) < .7 && sa > 0) c = mixC(c, br, .5);   // les plis dorso-latéraux
      return c;
    };
    const b = new B(); b.grain = .08;
    // tronc et tête d'un seul tenant : (z, y, demi-largeur, dos, ventre)
    const an = [[-.155, .05, .012, .01, .01], [-.135, .055, .045, .03, .03], [-.09, .068, .075, .048, .05], [-.03, .08, .088, .056, .058], [.03, .092, .082, .052, .06], [.075, .1, .074, .044, .052], [.115, .102, .07, .038, .04], [.15, .096, .055, .028, .028], [.175, .09, .03, .016, .016]];
    b.loft(affiner(an, 16).map(a => ({ c: [0, a[1], a[0]], rx: a[2], ry: a[3], ryb: a[4] })), S(18), (k, sa, ca, p) => peau(p, sa, ca), { deb: [0, .05, -.16], fin: [0, .088, .183] });
    [-1, 1].forEach(s => {
      // yeux saillants : globe doré, pupille noire horizontale
      b.ell([s * .047, .135, .105], [.024, .022, .025], (dx, dy, dz) => dy > .5 || dx * s < -.45 ? ve : Math.abs(dy - .05) < .2 && dx * s > .35 && Math.abs(dz) < .62 ? no : or, S(12), S(9));
      b.ell([s * .071, .1, .068], [.006, .014, .014], br, 5, 4);   // tympan
      // patte avant
      b.tube([[s * .06, .07, .085], [s * .1, .035, .1], [s * .088, .008, .135]], [.02, .015, .011], S(7), (k, sa) => sa < -.3 ? cr : ve);
      for (let k = -1; k <= 1; k++) b.tube([[s * .088, .008, .135], [s * (.088 + k * .022), .004, .17 + (k ? 0 : .008)]], [.007, .004], 4, ve);
    });
    const corps = b.geo();
    // pattes arrière repliées (une pièce à part, qui se détend pendant le saut)
    const p = new B(); p.grain = .08;
    [-1, 1].forEach(s => {
      const barres = (k, sa, ca, q) => sa < -.2 ? cr : (Math.sin(q[2] * 190 + q[0] * 60) > .45 ? fo : ve);
      p.loft(affiner([[s * .06, .055, -.1, .028, .034], [s * .085, .064, -.07, .036, .042], [s * .12, .066, -.02, .034, .04], [s * .148, .06, .018, .022, .026]], 8).map(a => ({ c: [a[0], a[1], a[2]], rx: a[3], ry: a[4] })), S(10), barres);
      p.loft(affiner([[s * .147, .058, .018, .02, .024], [s * .146, .046, -.02, .025, .026], [s * .138, .032, -.075, .021, .021], [s * .125, .016, -.135, .013, .013]], 8).map(a => ({ c: [a[0], a[1], a[2]], rx: a[3], ry: a[4] })), S(10), barres);
      p.loft([{ c: [s * .125, .014, -.135], rx: .014, ry: .009 }, { c: [s * .15, .008, -.07], rx: .02, ry: .006 }, { c: [s * .175, .005, -.005], rx: .03, ry: .004 }], S(7), ve);
    });
    const g = new B(); g.grain = .03; g.ell([0, 0, 0], [.05, .03, .045], cr, S(10), S(6));
    const s2 = new B(); s2.grain = .03; s2.ell([0, 0, 0], [.03, .03, .03], C('#cfd0c4'), S(9), S(6));
    return { corps, pattes: p.geo(), gorge: g.geo(), sac: s2.geo(), mCorps: matLisse(.34, .6) };
  };

  // ----- hérisson d'Europe -----
  MODELES.herisson = function () {
    const r = RNG(21), brun = C('#3a2a1c'), creme = C('#d8c6a0'), poil = C('#8f7758'), poil2 = C('#b79f7e'), masque = C('#5a4634'), no = C('#151210'), rose = C('#b98f7e');
    const b = new B();
    // le dos : (z, demi-largeur, dos, ventre, hauteur du centre)
    const an = [[-.29, .04, .04, .03, .1], [-.26, .1, .085, .05, .115], [-.19, .15, .13, .07, .13], [-.08, .175, .155, .08, .135], [.03, .17, .15, .08, .132], [.12, .14, .125, .07, .125], [.17, .1, .09, .06, .115]];
    const A = affiner(an, 12).map(a => ({ c: [0, a[4], a[0]], rx: a[1], ry: a[2], ryb: a[3] }));
    b.loft(A, S(14), (k, sa) => sa < -.15 ? poil2 : sa < .12 ? poil : brun, { uvk: 14 });
    // les piquants : implantés sur le dos, couchés vers l'arrière, pointe claire
    const N = Q ? 720 : 265, vu = [0, 0, 0];
    for (let i = 0, n = 0; n < N && i < N * 4; i++) {
      const kz = r(), ang = r() * PI, sa = Math.sin(ang), ca = Math.cos(ang);
      if (sa < .08) continue;
      const f = kz * (an.length - 1), i0 = Math.min(an.length - 2, Math.floor(f)), t = f - i0, a = an[i0], c = an[i0 + 1];
      const z = mix(a[0], c[0], t), rx = mix(a[1], c[1], t), ry = mix(a[2], c[2], t), cy = mix(a[4], c[4], t);
      if (z > .15) continue;
      const nx = ca / rx, ny = sa / ry, nl = Math.hypot(nx, ny), L = (Q ? .075 : .1) + r() * .04;
      vu[0] = nx / nl + (r() - .5) * .35; vu[1] = ny / nl + (r() - .5) * .25; vu[2] = -.55 + (r() - .5) * .4;
      b.pic([ca * rx * .96, cy + sa * ry * .96, z], vu, L, Q ? .0085 : .014, brun, mixC(creme, brun, .15 + r() * .5)); n++;
    }
    const corps = b.geo();
    // la tête : museau conique, masque sombre, truffe noire
    const h = new B();
    const tete = [[-.06, .075, .07, 0], [0, .07, .068, -.004], [.06, .052, .05, -.014], [.115, .034, .032, -.026], [.158, .02, .019, -.034], [.178, .012, .012, -.037]];
    h.loft(affiner(tete, 11).map(a => ({ c: [0, a[3], a[0]], rx: a[1], ry: a[2] })), S(14), (k, sa, ca) => sa < -.3 ? poil2 : mixC(poil, masque, smooth(.3, .5, k) * smooth(-.3, .1, sa)), { uvk: 16, fin: [0, -.038, .186] });
    h.ell([0, -.036, .188], [.014, .013, .012], no, S(7), S(5));
    [-1, 1].forEach(s => {
      h.ell([s * .034, .012, .075], [.0085, .0095, .0095], no, S(7), S(5));
      h.ell([s * .058, .045, .012], [.02, .024, .01], (dx, dy, dz) => dz > .2 ? rose : masque, S(8), S(5));
    });
    // les pattes, par paires diagonales
    const patte = (bb, s, z) => { bb.tube([[s * .085, .075, z], [s * .09, .03, z + .005], [s * .09, .008, z + .03]], [.028, .02, .016], S(6), masque); bb.ell([s * .09, .008, z + .04], [.017, .008, .026], rose, 5, 4); };
    const p1 = new B(), p2 = new B();
    patte(p1, 1, .11); patte(p1, -1, -.17); patte(p2, -1, .11); patte(p2, 1, -.17);
    return { corps, tete: h.geo(), p1: p1.geo(), p2: p2.geo(), mCorps: matPoil(.9, .003) };
  };

  // ----- mésange charbonnière -----
  MODELES.mesange = function () {
    const no = C('#141518'), bl = C('#f4f2ea'), ja = C('#eccf30'), olive = C('#6e8a3a'), gris = C('#5b6f88'), gris2 = C('#44556c'), patte = C('#4a5560');
    const b = new B(); b.grain = .07;
    // le corps : (z, y, demi-largeur, dos, ventre)
    const an = [[-.1, .088, .012, .012, .012], [-.075, .088, .036, .034, .03], [-.03, .093, .054, .052, .05], [.02, .102, .058, .056, .058], [.06, .116, .05, .05, .05], [.085, .132, .038, .04, .036]];
    b.loft(affiner(an, 14).map(a => ({ c: [0, a[1], a[0]], rx: a[2], ry: a[3], ryb: a[4] })), S(20), (k, sa, ca, p) => {
      if (sa < .12) return Math.abs(ca) < (k > .25 ? .3 : .16) && sa < -.3 ? no : ja;   // ventre jaune, bande noire médiane
      if (Math.abs(ca) > .42) { const barre = Math.abs(p[2] - .012) < .009; return barre ? bl : (p[2] < -.02 ? gris2 : gris); }   // ailes repliées, barre blanche
      return k > .75 ? mixC(olive, ja, .35) : olive;
    }, { uvk: 20 });
    // pattes et doigts
    [-1, 1].forEach(s => {
      b.tube([[s * .022, .06, -.005], [s * .024, .0, .0]], .0045, 4, patte);
      [[0, .03], [.016, .024], [-.016, .024], [0, -.02]].forEach(d => b.tube([[s * .024, .003, 0], [s * .024 + d[0], .002, d[1]]], [.0035, .002], 3, patte));
    });
    const corps = b.geo();
    // la tête : calotte et bavette noires, joues blanches
    const h = new B(); h.grain = .05;
    h.ell([0, 0, 0], [.042, .04, .044], (dx, dy, dz) => Math.abs(dx) > .34 && dy < .28 && dy > -.62 && dz < .82 && dz > -.55 ? bl : no, S(18), S(12));
    h.loft([{ c: [0, -.002, .036], rx: .011, ry: .01 }, { c: [0, -.004, .052], rx: .006, ry: .006 }, { c: [0, -.006, .066], rx: .0015, ry: .0015 }], S(6), C('#22242a'));
    [-1, 1].forEach(s => h.ell([s * .031, .012, .024], [.006, .007, .007], C('#050506'), 6, 4));
    // la queue
    const q = new B(); q.grain = .05;
    q.loft([{ c: [0, 0, 0], rx: .016, ry: .008 }, { c: [0, -.004, -.07], rx: .02, ry: .005 }, { c: [0, -.008, -.135], rx: .022, ry: .003 }], S(6), (k, sa, ca) => Math.abs(ca) > .8 ? bl : gris2);
    // une aile ouverte (côté +X), à plat
    const a = new B(); a.grain = .05;
    a.plat([[0, 0, .03], [.07, 0, .05], [.15, 0, .03], [.17, 0, -.01], [.13, 0, -.05], [.06, 0, -.065], [0, 0, -.05]], [gris, gris, gris2, gris2, gris2, gris, olive]);
    a.plat([[.03, .001, .02], [.11, .001, .028], [.11, .001, .016], [.03, .001, .008]], bl);
    return { corps, tete: h.geo(), queue: q.geo(), aile: a.geo(), mCorps: matPoil(.8, .0015) };
  };

  // ----- avocette : échassier blanc et noir, longues pattes gris bleu, bec fin retroussé -----
  MODELES.avocette = function () {
    const bl = C('#f6f5ef'), no = C('#17181b'), patte = C('#7f97a8'), bec = C('#1a1a1c');
    const b = new B(); b.grain = .05;
    b.loft(affiner([[-.19, .33, .01, .01, .01], [-.15, .33, .04, .035, .03], [-.06, .335, .072, .066, .07], [.03, .345, .07, .066, .068], [.1, .37, .046, .05, .05], [.13, .4, .03, .034, .03]], 14).map(a => ({ c: [0, a[1], a[0]], rx: a[2], ry: a[3], ryb: a[4] })), S(18), (k, sa, ca, p) =>
      sa > .15 && Math.abs(ca) > .35 && ((p[2] < -.04 && Math.abs(ca) > .62) || Math.abs(p[2] - .02) < .022) ? no : bl, { uvk: 20 }); // deux bandes noires sur l'aile, pointe noire
    b.tube([[0, .4, .12], [0, .47, .15], [0, .53, .145]], [.028, .02, .019], S(9), bl);
    [-1, 1].forEach(s => {
      b.tube([[s * .025, .29, -.01], [s * .027, .15, -.02], [s * .027, .0, .0]], [.0085, .007, .006], 5, patte);
      [[0, .05], [.028, .036], [-.028, .036]].forEach(d => b.tube([[s * .027, .005, 0], [s * .027 + d[0], .003, d[1]]], [.005, .003], 3, patte));
    });
    const h = new B(); h.grain = .04;
    h.ell([0, 0, 0], [.027, .027, .034], (dx, dy, dz) => dy > .12 || (dz < -.3 && dy > -.7) ? no : bl, S(14), S(10));
    h.tube([[0, -.004, .028], [0, -.014, .07], [0, -.014, .115], [0, .004, .16]], [.0065, .0045, .003, .0014], 5, bec);
    [-1, 1].forEach(s => h.ell([s * .022, .004, .012], [.0045, .005, .005], C('#050506'), 6, 4));
    return { corps: b.geo(), tete: h.geo(), mCorps: matPoil(.8, .0012) };
  };

  // ----- chevreuil -----
  MODELES.chevreuil = function () {
    const roux = C('#a5633a'), roux2 = C('#8a4f2e'), clair = C('#c79a70'), creme = C('#efe6d2'), sombre = C('#4a3324'), no = C('#16120f'), gris = C('#8a7460'), bois = C('#6a543c'), rose = C('#c9a590');
    const robe = (sa, k) => sa < -.55 ? clair : sa > .75 ? roux2 : roux;
    const b = new B(); b.grain = .09;
    // le tronc : (z, y, demi-largeur, dos, ventre) ; poitrine profonde, ventre relevé, croupe ronde
    const an = [[-.47, .8, .02, .02, .03], [-.45, .79, .08, .085, .1], [-.37, .775, .128, .125, .165], [-.25, .765, .142, .125, .185], [-.09, .75, .136, .112, .165], [.07, .745, .134, .112, .18], [.2, .75, .132, .12, .21], [.31, .77, .112, .125, .2], [.385, .8, .07, .1, .13]];
    b.loft(affiner(an, 20).map(a => ({ c: [0, a[1], a[0]], rx: a[2], ry: a[3], ryb: a[4] })), S(18), (k, sa, ca, p) => p[2] < -.405 && sa > -.35 && Math.abs(ca) < .82 ? creme : mixC(robe(sa, k), clair, smooth(-.3, -.75, sa)), { uvk: 10 });
    // les pattes : [x, y, z, demi-largeur, demi-profondeur]
    const jambe = rows => b.loft(affiner(rows, 14).map(a => ({ c: [a[0], a[1], a[2]], rx: a[3], ry: a[4] })), S(9), (k, sa, ca, p) => p[1] < .04 ? no : p[1] < .3 ? mixC(roux, clair, .4) : roux, { uvk: 12 });
    [-1, 1].forEach(s => {
      jambe([[s * .088, .74, .27, .058, .1], [s * .085, .56, .285, .046, .07], [s * .08, .38, .28, .026, .032], [s * .078, .2, .285, .019, .022], [s * .078, .05, .28, .02, .023], [s * .078, 0, .29, .024, .028]]);
      jambe([[s * .095, .76, -.3, .075, .14], [s * .1, .6, -.29, .066, .105], [s * .092, .4, -.395, .028, .04], [s * .088, .2, -.365, .02, .023], [s * .088, .05, -.355, .021, .024], [s * .088, 0, -.345, .025, .029]]);
    });
    const corps = b.geo();
    // l'encolure : pivote à l'épaule, de la tête haute au broutage
    const c = new B(); c.grain = .09;
    c.loft(affiner([[0, 0, 0, .082, .1], [0, .1, .04, .08, .098], [0, .2, .08, .064, .076], [0, .34, .15, .054, .06], [0, .42, .185, .05, .054]], 10).map(a => ({ c: [a[0], a[1], a[2]], rx: a[3], ry: a[4] })), S(12), (k, sa, ca) => sa < -.72 && k > .55 && k < .82 ? creme : (sa < -.55 ? clair : roux), { uvk: 12, ref: [1, 0, 0], deb: [0, -.07, -.03] });
    // la tête : chanfrein droit, museau sombre, menton blanc
    const h = new B(); h.grain = .07;
    const tete = [[-.07, .03, .03, .0], [-.04, .056, .06, .0], [.02, .06, .062, -.004], [.09, .044, .046, -.02], [.15, .033, .034, -.034], [.19, .028, .027, -.042], [.208, .02, .018, -.046]];
    h.loft(affiner(tete, 13).map(a => ({ c: [0, a[3], a[0]], rx: a[1], ry: a[2] })), S(14), (k, sa, ca) => k > .82 ? (sa < -.2 ? creme : sombre) : k > .66 && sa > 0 ? gris : sa < -.6 ? clair : roux, { uvk: 14, fin: [0, -.047, .214] });
    h.ell([0, -.04, .212], [.019, .015, .012], no, S(7), S(5));
    [-1, 1].forEach(s => {
      h.ell([s * .05, .022, .035], [.011, .014, .016], no, S(8), S(6));
      // bois du brocard : une perche et deux andouillers
      if (!VAR || !VAR.bois) {
      h.tube([[s * .028, .055, -.025], [s * .04, .12, -.035], [s * .046, .19, -.03]], [.008, .0065, .003], 5, bois);
      h.tube([[s * .04, .12, -.035], [s * .046, .155, .005]], [.005, .002], 4, bois);
      h.tube([[s * .043, .155, -.033], [s * .05, .18, -.06]], [.0045, .002], 4, bois); }
    });
    // une oreille (côté +X), base à l'origine
    const o = new B(); o.grain = .05;
    o.loft([{ c: [0, 0, 0], rx: .012, ry: .014 }, { c: [.012, .045, 0], rx: .034, ry: .012 }, { c: [.02, .095, 0], rx: .026, ry: .008 }, { c: [.024, .13, 0], rx: .006, ry: .003 }], S(8), (k, sa) => sa > .3 ? rose : k > .8 ? sombre : roux, { ref: [1, 0, 0] });
    return { corps, cou: c.geo(), tete: h.geo(), oreille: o.geo(), mCorps: matPoil(.88, .0035) };
  };

  function modele(id) { const k = VAR ? VAR.id : id; if (!cache[k]) { cache[k] = MODELES[id](); if (VAR && VAR.aile) cache[k].mAile = matAilePapillon(VAR.aile); if (VAR && VAR.tache) { const w = cache[k].mAile; w.color = new T.Color(VAR.tache); w.opacity = 1.6; w.emissive = new T.Color(.01, .02, .06); } if (VAR && VAR.bois) ajouteBois(cache[k], VAR.bois); } return cache[k]; }
  // aile de papillon : fond, bordure, taches ; dessin volontairement simple
  function matAilePapillon(a) {
    const c = toile(256, 256), x = c.getContext('2d'), r = RNG(a.g || 3);
    const forme = (pts) => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.quadraticCurveTo(pts[i][0], pts[i][1], pts[i][2], pts[i][3]); x.closePath(); };
    [[[4, 100], [90, 20, 238, 8], [262, 40, 190, 120], [90, 122, 4, 112]], [[4, 134], [80, 124, 118, 158], [132, 206, 92, 226], [40, 226, 4, 134]]].forEach((f, i) => {
      x.save(); forme(f); x.fillStyle = a.fond; x.fill(); x.clip();
      x.fillStyle = a.base || a.fond; x.globalAlpha = .55; x.fillRect(0, 0, 46, 256); x.globalAlpha = 1;
      forme(f); x.strokeStyle = a.bord; x.lineWidth = a.lb || 22; x.stroke();
      (i ? a.bas || [] : a.haut || []).forEach(t => { x.fillStyle = t[3]; x.beginPath(); x.arc(t[0], t[1], t[2], 0, TAU); x.fill(); if (t[4]) { x.fillStyle = t[4]; x.beginPath(); x.arc(t[0], t[1], t[2] * .55, 0, TAU); x.fill(); } });
      if (a.points) for (let k = 0; k < a.points; k++) { x.fillStyle = a.bord; x.beginPath(); x.arc(20 + r() * 200, i ? 140 + r() * 80 : 20 + r() * 90, 3 + r() * 3.5, 0, TAU); x.fill(); }
      x.restore();
    });
    const t = texture(c); return new T.MeshStandardMaterial({ map: t, alphaTest: .5, side: T.DoubleSide, roughness: a.brille || .7, metalness: 0, emissiveMap: t, emissive: new T.Color(.18, .18, .18) });
  }
  // grands bois du cerf, cornes en crochet du chamois : ajoutés à la tête du modèle de chevreuil
  function ajouteBois(m, genre) {
    const b = new B(), c = C(genre === 'cerf' ? '#7a6248' : '#1d1712');
    [-1, 1].forEach(s => {
      if (genre === 'cerf') {
        b.tube([[s * .03, .05, -.03], [s * .12, .2, -.09], [s * .2, .38, -.1], [s * .17, .54, -.03]], [.014, .012, .009, .004], 5, c);
        [[.08, .13, -.06, .1, .17, .06], [.15, .27, -.095, .24, .33, .0], [.19, .37, -.1, .28, .47, -.07]].forEach(q => b.tube([[s * q[0], q[1], q[2]], [s * q[3], q[4], q[5]]], [.009, .003], 4, c));
      } else b.tube([[s * .025, .05, -.02], [s * .032, .15, -.015], [s * .036, .19, -.045], [s * .036, .165, -.075]], [.011, .009, .006, .002], 5, c);
    });
    m.bois = b.geo();
  }
  const VARIANTES = {
    paon: { base: 'machaon', ech: .85, pal: { '#f1d24a': '#5a3222', '#3a2c1c': '#2a1a12' }, aile: { fond: '#b23c22', base: '#5a2416', bord: '#3b2a22', lb: 18, haut: [[196, 44, 24, '#e8c65a', '#2f4f9e'], [120, 66, 10, '#1b1512']], bas: [[86, 178, 22, '#d9c9a0', '#27407f']] } },
    azure: { base: 'machaon', ech: .5, pal: { '#f1d24a': '#8fa6d8', '#17130f': '#3b4560' }, aile: { fond: '#6b95ec', base: '#4a6cc4', bord: '#eef2fb', lb: 9 } },
    nacre: { base: 'machaon', ech: .7, pal: { '#f1d24a': '#8a4a1e' }, aile: { fond: '#e88a32', base: '#a9551f', bord: '#3a2216', lb: 12, points: 26, g: 8 } },
    apollon: { base: 'machaon', ech: 1.1, pal: { '#f1d24a': '#b9b3a4' }, aile: { fond: '#f4f0e6', base: '#9d988c', bord: '#c9c4b8', lb: 20, haut: [[120, 50, 11, '#1b1916'], [166, 38, 10, '#1b1916'], [92, 84, 9, '#1b1916']], bas: [[60, 160, 13, '#1b1916', '#d9372a'], [88, 192, 13, '#1b1916', '#d9372a']] } },
    calopteryx: { base: 'libellule', ech: .8, tache: 0x24408c, pal: { '#5c9a2e': '#1c4a8c', '#8fc24a': '#2f7fc0', '#1c78cc': '#1a3f9a', '#5ab0f2': '#3fb0c8', '#2c8c8a': '#1a2a4a', '#72d4c2': '#4a6fa0' } },
    pelodyte: { base: 'grenouille', ech: .72, pal: { '#6aa835': '#8f9a6a', '#8fc24a': '#a3a878', '#3f6a22': '#3f7a34', '#e2e3b8': '#e6e2cc', '#c9a33a': '#c98a3a' } },
    leste: { base: 'libellule', ech: .72, tache: 0x3a5a78, pal: { '#5c9a2e': '#2f6a5a', '#8fc24a': '#7fa8c8', '#1c78cc': '#2f7a62', '#5ab0f2': '#8fb4d6', '#2c8c8a': '#1f4a44', '#72d4c2': '#8aa8c0' } },
    crapaud: { base: 'grenouille', ech: 1.15, pal: { '#6aa835': '#8a6a44', '#8fc24a': '#9a7a50', '#3f6a22': '#5a4228', '#e2e3b8': '#cdbd98', '#c9a33a': '#d0702a' } },
    rousse: { base: 'grenouille', ech: .95, pal: { '#6aa835': '#a8713a', '#8fc24a': '#c08a4a', '#3f6a22': '#4a2f1a', '#e2e3b8': '#e6d8b0' } },
    rougegorge: { base: 'mesange', pal: { '#141518': '#d9652a', '#eccf30': '#e8753a', '#6e8a3a': '#7a6a4a', '#5b6f88': '#77684a', '#44556c': '#5f5238', '#f4f2ea': '#d9652a' } },
    chardonneret: { base: 'mesange', ech: .92, pal: { '#141518': '#c4282a', '#eccf30': '#efe6d2', '#6e8a3a': '#b58a54', '#5b6f88': '#1a1a1c', '#44556c': '#1a1a1c', '#f4f2ea': '#f0c52e' } },
    pic: { base: 'mesange', ech: 1.4, pal: { '#eccf30': '#efe9da', '#6e8a3a': '#17181b', '#5b6f88': '#17181b', '#44556c': '#1c1d21' } },
    martin: { base: 'mesange', ech: 1.1, pal: { '#141518': '#1c7fb0', '#eccf30': '#e2742a', '#6e8a3a': '#29b0d8', '#5b6f88': '#1a86b8', '#44556c': '#1470a4', '#4a5560': '#d9502a' } },
    cerf: { base: 'chevreuil', ech: 1.38, bois: 'cerf', pal: { '#a5633a': '#8e5a38', '#8a4f2e': '#6d432a', '#c79a70': '#b08a64' } },
    chamois: { base: 'chevreuil', ech: .95, bois: 'chamois', pal: { '#a5633a': '#7a5636', '#8a4f2e': '#4f3522', '#c79a70': '#c9a878', '#8a7460': '#efe4cc' } }
  };

  // ---------- les comportements ----------
  const FABRIQUES = {};

  FABRIQUES.machaon = function (opt) {
    const m = modele('machaon'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1;
    aD.add(maille(m.aile, m.mAile)); aG.add(maille(m.aile, m.mAile)); corps.add(aD, aG);
    corps.scale.setScalar(1.05);
    const s = { u: (opt && opt.graine || 0) * 2.3, bat: 0, h: 0 };
    const pos = (u, o) => { o.x = 1.25 * Math.sin(u) + .3 * Math.sin(2.7 * u + 1); o.z = .85 * Math.sin(1.7 * u + .6) + .2 * Math.sin(3.3 * u); o.y = 1.05 + .22 * Math.sin(2.3 * u) + .1 * Math.sin(5.1 * u); return o; };
    const p0 = { x: 0, y: 0, z: 0 }, p1 = { x: 0, y: 0, z: 0 };
    function ailes(a) { aD.rotation.z = a; aG.rotation.z = -a; }
    function maj(t, dt, survol) {
      if (RM()) { pos(s.u, p0); corps.position.set(p0.x, p0.y + solRel(objet, opt, p0.x, p0.z), p0.z); corps.rotation.set(-.2, .6, 0); ailes(.62); return; }
      s.h = vers(s.h, +survol || 0, dt, 5);
      s.u += dt * .5 * (1 - .86 * s.h);
      pos(s.u, p0); pos(s.u + .06, p1);
      // battements en salves, coupés de courts planés ; au survol, il fait du surplace et déploie lentement ses ailes
      const plane = smooth(.72, .95, Math.sin(s.u * 2.3 + 1.2)) * (1 - s.h);
      s.bat += dt * mix(mix(46, 8, plane), 7, s.h);
      const a = mix(mix(.42 + .82 * Math.sin(s.bat), .5, plane), .7 + .42 * Math.sin(s.bat), s.h);
      ailes(a);
      corps.position.set(p0.x, p0.y + solRel(objet, opt, p0.x, p0.z) - Math.sin(s.bat) * .035 * (1 - plane), p0.z);
      const cap = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      corps.rotation.set(-.28 + (p0.y - p1.y) * 2, cap, Math.sin(s.u * 1.7) * .25 * (1 - s.h), 'YXZ');
    }
    return { objet, corps, rayonClic: .42, maj, materiaux: [m.mCorps, m.mAile] };
  };

  FABRIQUES.bourdon = function (opt) {
    const m = modele('bourdon'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1; aD.position.set(.02, .036, .012); aG.position.set(-.02, .036, .012);
    aD.add(maille(m.aile, m.mAile, false)); aG.add(maille(m.aile, m.mAile, false)); corps.add(aD, aG);
    corps.scale.setScalar(1.25);
    const r = RNG(40 + ((opt && opt.graine) || 0) * 7), fl = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r() * .8, d = .3 + r() * .65; fl.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: .3 + r() * .22 }); }
    const s = { i: 0, j: 1, k: 1, att: 1 + r() * 1.5, h: 0, cap: 0, tt: r() * 10 };
    function maj(t, dt, survol) {
      if (RM()) { const f = fl[0]; corps.position.set(f.x, f.y + solRel(objet, opt, f.x, f.z), f.z); corps.rotation.set(.25, .8, 0); aD.rotation.z = .3; aG.rotation.z = -.3; return; }
      s.h = vers(s.h, +survol || 0, dt, 5);
      const v = 1 - .92 * s.h; s.tt += dt;
      let x, y, z, capC;
      if (s.k < 1) {   // trajet d'une fleur à l'autre, en cloche
        s.k = Math.min(1, s.k + dt * v / .9);
        const a = fl[s.i], b = fl[s.j], k = easeIO(s.k);
        x = mix(a.x, b.x, k); z = mix(a.z, b.z, k); y = mix(a.y, b.y, k) + Math.sin(k * PI) * .22;
        capC = Math.atan2(b.x - a.x, b.z - a.z);
        if (s.k >= 1) { s.i = s.j; s.att = 1.4 + r() * 2.2; }
      } else {   // il butine : quasi immobile, tourne lentement sur la fleur
        const a = fl[s.i]; s.att -= dt * v;
        x = a.x + Math.sin(s.tt * 2.1) * .012; z = a.z + Math.cos(s.tt * 1.7) * .012; y = a.y + Math.sin(s.tt * 5) * .012;
        capC = s.cap + dt * .8;
        if (s.att <= 0) { s.j = (s.i + 1 + Math.floor(r() * 4)) % 5; s.k = 0; }
      }
      // au survol : il s'élève un peu et pivote sur place, comme pour se montrer
      y += s.h * .16; if (s.h > .5) capC = s.cap + dt * 2.2;
      let d = capC - s.cap; while (d > PI) d -= TAU; while (d < -PI) d += TAU; s.cap += d * Math.min(1, dt * 8);
      corps.position.set(x, y + solRel(objet, opt, x, z), z);
      corps.rotation.set(s.k < 1 ? .12 : .42, s.cap, Math.sin(s.tt * 9) * .06, 'YXZ');
      const w = .35 + .75 * Math.abs(Math.sin(t * 71 + s.tt)); aD.rotation.z = w; aG.rotation.z = -w;
    }
    return { objet, corps, rayonClic: .3, maj, materiaux: [m.mCorps, m.mAile] };
  };

  FABRIQUES.libellule = function (opt) {
    const m = modele('libellule'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const ailes = [];
    [[.035, 1, 0], [.035, -1, 0], [-.005, 1, 1], [-.005, -1, 1]].forEach(a => {
      const piv = new T.Group(); piv.position.set(a[1] * .012, .034, a[0]); if (a[1] < 0) piv.scale.x = -1;
      piv.rotation.y = a[2] ? .16 : -.12;
      piv.add(maille(a[2] ? m.aileAr : m.aileAv, m.mAile, false)); corps.add(piv); ailes.push(piv);
    });
    corps.scale.setScalar(1.5);
    const r = RNG(77 + ((opt && opt.graine) || 0)), s = { tt: 0, dur: 1, pause: 1, h: 0, cap: 0, de: { x: .3, y: .5, z: 0 }, a: { x: .3, y: .5, z: 0 } };
    function battre(t, amp) { ailes.forEach((p, i) => { p.rotation.z = (i % 2 ? -1 : 1) * (.06 + Math.sin(t * 58 + (i < 2 ? 0 : 1.6)) * amp); }); }
    function maj(t, dt, survol) {
      if (RM()) { corps.position.set(.3, .5, 0); corps.rotation.set(0, .7, 0); battre(0, 0); return; }
      s.h = vers(s.h, +survol || 0, dt, 5);
      s.tt += dt * (1 - .95 * s.h);
      if (s.tt > s.dur + s.pause) {   // nouveau trait : elle file d'un point de surplace à un autre
        s.de.x = s.a.x; s.de.y = s.a.y; s.de.z = s.a.z;
        const an = r() * TAU, d = .35 + r() * .95; s.a.x = Math.cos(an) * d * 1.2; s.a.z = Math.sin(an) * d; s.a.y = .3 + r() * .5;
        s.tt = 0; s.dur = .55 + r() * .5; s.pause = .8 + r() * 1.6;
      }
      const k = easeIO(clamp(s.tt / s.dur, 0, 1)), x = mix(s.de.x, s.a.x, k), z = mix(s.de.z, s.a.z, k);
      const y = mix(s.de.y, s.a.y, k) + Math.sin(t * 7) * .012;
      let d = Math.atan2(s.a.x - s.de.x, s.a.z - s.de.z) - s.cap; while (d > PI) d -= TAU; while (d < -PI) d += TAU; s.cap += d * Math.min(1, dt * 9);
      corps.position.set(x, y, z);
      const vit = Math.sin(clamp(s.tt / s.dur, 0, 1) * PI);
      // au survol : surplace net, l'abdomen se relève
      corps.rotation.set(.1 * vit - .22 * s.h, s.cap, 0, 'YXZ');
      battre(t, .34 + .1 * vit);
    }
    return { objet, corps, rayonClic: .45, maj, materiaux: [m.mCorps, m.mAile] };
  };

  FABRIQUES.grenouille = function (opt) {
    const m = modele('grenouille'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    // les pattes arrière pivotent et s'étirent autour des hanches
    const pattes = maille(m.pattes, m.mCorps), pivP = new T.Group(); pivP.position.set(0, .05, -.1); pattes.position.set(0, -.05, .1); pivP.add(pattes); corps.add(pivP);
    const gorge = maille(m.gorge, m.mCorps, false); gorge.position.set(0, .062, .105); corps.add(gorge);
    const sacs = [-1, 1].map(sg => { const o = maille(m.sac, m.mCorps, false); o.position.set(sg * .062, .078, .112); o.scale.setScalar(.01); corps.add(o); return o; });
    corps.scale.setScalar(1.25);
    const r = RNG(9 + ((opt && opt.graine) || 0)), pts = [{ x: 0, z: 0 }, { x: .26, z: .12 }, { x: -.08, z: .3 }];
    const s = { i: 0, j: 0, k: 1, att: 3 + r() * 3, h: 0, cap: .4, capC: .4 };
    function maj(t, dt, survol) {
      if (RM()) { corps.position.set(0, 0, 0); corps.rotation.set(0, .4, 0); gorge.scale.setScalar(1); return; }
      s.h = vers(s.h, +survol || 0, dt, 5);
      // la gorge bat ; au survol, les deux sacs vocaux se gonflent
      gorge.scale.setScalar(1 + .16 * (.5 + .5 * Math.sin(t * 15)) * (1 - s.h * .5));
      const g = s.h * (.82 + .18 * Math.sin(t * 9));
      sacs.forEach(o => o.scale.setScalar(Math.max(.01, g)));
      let x, z, y = 0, tang = 0, det = 0;
      if (s.k < 1) {   // le saut : détente des pattes, cloche, réception
        s.k = Math.min(1, s.k + dt / .5);
        const a = pts[s.i], b = pts[s.j];
        x = mix(a.x, b.x, s.k); z = mix(a.z, b.z, s.k); y = Math.sin(s.k * PI) * .28;
        tang = -Math.cos(s.k * PI) * .55; det = Math.sin(Math.min(1, s.k * 1.6) * PI);
        if (s.k >= 1) { s.i = s.j; s.att = 3.5 + r() * 4; }
      } else {
        const a = pts[s.i]; x = a.x; z = a.z; s.att -= dt * (1 - s.h);
        if (s.att < .5 && s.att + dt >= .5) { s.j = (s.i + 1 + Math.floor(r() * 2)) % 3; s.capC = Math.atan2(pts[s.j].x - a.x, pts[s.j].z - a.z); }
        if (s.att <= 0 && s.j !== s.i) s.k = 0; else if (s.att <= 0) s.att = 2;
        y = Math.sin(t * 2.2) * .002;
      }
      let d = s.capC - s.cap; while (d > PI) d -= TAU; while (d < -PI) d += TAU; s.cap += d * Math.min(1, dt * 7);
      corps.position.set(x, y + solRel(objet, opt, x, z), z);
      corps.rotation.set(tang - s.h * .12, s.cap, 0, 'YXZ');
      pivP.rotation.x = det * .9; pivP.scale.set(1, 1 - det * .25, 1 + det * .75);
    }
    return { objet, corps, rayonClic: .36, maj, materiaux: [m.mCorps] };
  };

  FABRIQUES.herisson = function (opt) {
    const m = modele('herisson'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    const dos = maille(m.corps, m.mCorps); corps.add(dos);
    const tete = maille(m.tete, m.mCorps); tete.position.set(0, .112, .2); corps.add(tete);
    const p1 = maille(m.p1, m.mCorps), p2 = maille(m.p2, m.mCorps); corps.add(p1, p2);
    const r = RNG(3 + ((opt && opt.graine) || 0)), s = { z: 0, dir: 1, cap: 0, h: 0, pas: 0, flair: 0, att: 4 + r() * 3 };
    const DEMI = .85;
    function maj(t, dt, survol) {
      if (RM()) { corps.position.set(0, 0, 0); corps.rotation.set(0, 0, 0); return; }
      s.h = vers(s.h, +survol || 0, dt, 4);
      // il trottine le long d'une petite ligne, s'arrête pour flairer, fait demi-tour
      s.att -= dt;
      if (s.att < 0 && s.flair <= 0) { s.flair = 1.6 + r() * 1.4; s.att = 5 + r() * 5; }
      if (s.flair > 0) s.flair -= dt;
      const capC = s.dir > 0 ? 0 : PI, ecart = Math.abs(capC - s.cap);
      s.cap = vers(s.cap, capC, dt, 3.5);
      const marche = (s.flair > 0 ? 0 : 1) * (1 - s.h) * (ecart < .5 ? 1 : .15);
      s.z += s.dir * dt * .3 * marche; s.pas += dt * 13 * marche;
      if (s.z > DEMI) s.dir = -1; else if (s.z < -DEMI) s.dir = 1;
      const sw = Math.sin(s.pas);
      p1.position.set(0, Math.max(0, sw) * .022, sw * .03); p2.position.set(0, Math.max(0, -sw) * .022, -sw * .03);
      // au survol : il se fige et se met en boule, piquants hérissés, museau rentré
      const boule = s.h;
      dos.scale.set(1 + boule * .06, 1 + boule * .14 + Math.sin(t * 3) * .012, 1 - boule * .1);
      tete.position.set(0, .112 - boule * .035, .2 - boule * .075);
      tete.rotation.x = boule * .75 + (s.flair > 0 ? Math.sin(t * 9) * .09 + .22 : Math.sin(s.pas * .5) * .04);
      tete.rotation.y = s.flair > 0 ? Math.sin(t * 2.3) * .4 : 0;
      corps.position.set(0, solRel(objet, opt, Math.sin(s.cap) * 0, s.z) + Math.abs(sw) * .008 * marche, s.z);
      corps.rotation.set(0, s.cap, 0);
    }
    return { objet, corps, rayonClic: .5, maj, materiaux: [m.mCorps] };
  };

  FABRIQUES.avocette = function (opt) { // elle avance à petits pas et fauche la vase du bec, de droite et de gauche
    const m = modele('avocette'), objet = new T.Group(), corps = new T.Group(), cou = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps)); cou.position.set(0, .54, .15); cou.add(maille(m.tete, m.mCorps)); corps.add(cou);
    const r = RNG(31 + ((opt && opt.graine) || 0)), ph = r() * 9, s = { h: 0 };
    function maj(t, dt, survol) {
      if (RM()) { corps.rotation.set(.12, .4, 0); cou.rotation.set(.35, 0, 0); return; }
      s.h = vers(s.h, +survol || 0, dt, 6);
      const k = (1 - s.h) * smooth(-.2, .3, Math.sin(t * .35 + ph)), f = Math.sin(t * 3.2 + ph);
      corps.position.set(Math.sin(t * .13 + ph) * .5, Math.abs(Math.sin(t * 2.4)) * .006 * k, Math.cos(t * .17 + ph) * .3);
      corps.rotation.set(.34 * k, Math.sin(t * .13 + ph) * 1.4 + f * .1 * k, 0); cou.rotation.set(.5 * k + s.h * -.1, f * .5 * k, 0, 'YXZ');
    }
    return { objet, corps, rayonClic: .55, maj, materiaux: [m.mCorps] };
  };

  FABRIQUES.mesange = function (opt) {
    const m = modele('mesange'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    const tronc = new T.Group(); corps.add(tronc);   // le corps bascule, les pattes suivent
    tronc.add(maille(m.corps, m.mCorps));
    const tete = maille(m.tete, m.mCorps); tete.position.set(0, .158, .1); tronc.add(tete);
    const queue = maille(m.queue, m.mCorps); queue.position.set(0, .092, -.085); tronc.add(queue);
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1; aD.position.set(.04, .125, .03); aG.position.set(-.04, .125, .03);
    aD.add(maille(m.aile, m.mCorps)); aG.add(maille(m.aile, m.mCorps)); tronc.add(aD, aG); aD.visible = aG.visible = false;
    corps.scale.setScalar(1.3);
    const r = RNG(55 + ((opt && opt.graine) || 0));
    const s = { h: 0, cap: .5, capC: .5, saut: 1, vol: 1, att: 1.5, nVol: 3, tx: 0, ty: 0, txC: 0, tyC: 0, regard: 1 };
    function maj(t, dt, survol) {
      if (RM()) { corps.position.set(0, 0, 0); corps.rotation.set(0, .5, 0); tronc.rotation.x = -.3; tete.rotation.set(.1, .5, 0); aD.visible = aG.visible = false; return; }
      s.h = vers(s.h, +survol || 0, dt, 6);
      let x = 0, y = 0, z = 0, pique = -.3, enVol = false;
      if (s.vol < 1) {   // bref envol : une boucle au-dessus du perchoir, retour au même point
        s.vol = Math.min(1, s.vol + dt / 1.9); enVol = true;
        const k = s.vol, a = k * TAU, e = Math.sin(k * PI);
        x = Math.sin(a) * .75 * e; z = (1 - Math.cos(a)) * .5 * e; y = Math.sin(k * PI) * .75 + Math.sin(k * PI * 2) * .12;
        const x2 = Math.sin(a + .15) * .75 * e, z2 = (1 - Math.cos(a + .15)) * .5 * e;
        if (k < .96) s.cap = Math.atan2(x2 - x, z2 - z) + s.cap0; else s.cap = vers(s.cap, s.capC, dt, 14);
        pique = -.05;
        const w = Math.sin(t * 46) * 1.0 + .25; aD.rotation.z = w; aG.rotation.z = -w;
        if (s.vol >= 1) { s.att = 1 + r() * 1.5; s.nVol = 3 + Math.floor(r() * 4); }
      } else {
        // posée : elle sautille en pivotant, tourne la tête par saccades
        if (s.saut < 1) { s.saut = Math.min(1, s.saut + dt / .22); y = Math.sin(s.saut * PI) * .045; }
        s.att -= dt * (1 - s.h);
        if (s.att <= 0) {
          if (--s.nVol <= 0) { s.vol = 0; s.cap0 = s.cap; s.capC = s.cap; }
          else { s.saut = 0; s.capC = s.cap + (r() - .5) * 1.9; s.att = .7 + r() * 1.8; }
        }
        s.cap = vers(s.cap, s.capC, dt, 14);
        s.regard -= dt;
        if (s.regard <= 0) { s.txC = (r() - .5) * .5; s.tyC = (r() - .5) * 1.5; s.regard = .4 + r() * 1.3; }
      }
      // au survol : elle se fige, gonfle ses plumes, penche la tête et hoche la queue
      const tyC = mix(enVol ? 0 : s.tyC, .9, s.h), txC = mix(enVol ? 0 : s.txC, -.1, s.h);
      s.ty = vers(s.ty, tyC, dt, 18); s.tx = vers(s.tx, txC, dt, 18);
      tete.rotation.set(s.tx + .1, s.ty, s.h * .38 * Math.sin(t * 2.5), 'YXZ');
      queue.rotation.x = (enVol ? .25 : -.2) + s.h * (.25 + .3 * Math.max(0, Math.sin(t * 11)));
      tronc.rotation.x = pique; tronc.position.set(0, enVol ? 0 : .012, 0);
      tronc.scale.setScalar(1 + s.h * .08);
      aD.visible = aG.visible = enVol;
      corps.position.set(x, y, z); corps.rotation.set(0, s.cap, 0);
    }
    return { objet, corps, rayonClic: .34, maj, materiaux: [m.mCorps] };
  };

  FABRIQUES.chevreuil = function (opt) {
    const m = modele('chevreuil'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const cou = new T.Group(); cou.position.set(0, .785, .33); corps.add(cou); cou.add(maille(m.cou, m.mCorps));
    const tete = new T.Group(); tete.position.set(0, .42, .185); cou.add(tete); tete.add(maille(m.tete, m.mCorps)); if (m.bois) tete.add(maille(m.bois, m.mCorps));
    const oreilles = [-1, 1].map(sg => { const p = new T.Group(); p.position.set(sg * .04, .045, -.045); if (sg < 0) p.scale.x = -1; p.add(maille(m.oreille, m.mCorps)); tete.add(p); return p; });
    const r = RNG(101 + ((opt && opt.graine) || 0));
    const s = { h: 0, c: r() * 3, cou: 0, lacet: 0, or: [0, 0], orT: 1 };
    const BAS = 2.15;
    function poser(a, lacet, tang) {
      cou.rotation.x = a;
      // la tête compense l'encolure : chanfrein à peu près horizontal tête haute, museau au sol au broutage
      tete.rotation.set(-a + tang, lacet, 0, 'YXZ');
    }
    function maj(t, dt, survol) {
      if (RM()) { poser(.12, .5, .5); oreilles.forEach((o, i) => o.rotation.set(-.2, 0, i ? -.5 : -.5)); return; }
      s.h = vers(s.h, +survol || 0, dt, 5);
      s.c = (s.c + dt) % 15;
      // cycle : il broute longuement, relève la tête, guette, replonge
      let cible = s.c < 8.5 ? BAS : s.c < 13 ? .1 : BAS, lacetC = s.c > 9.2 && s.c < 13 ? Math.sin((s.c - 9.2) * .9) * .8 : 0;
      // au survol : tête haute d'un coup, tournée vers le côté, oreilles dressées, immobile
      if (s.h > .15) { cible = -.06; lacetC = .7; }
      s.cou = vers(s.cou, cible, dt, s.h > .15 ? 5 : 1.7);
      s.lacet = vers(s.lacet, lacetC, dt, 2.5);
      const broute = smooth(1.5, 2.1, s.cou), mache = broute * Math.sin(t * 6.5) * .03;
      poser(s.cou + mache, s.lacet * (1 - broute), mix(.45, 1.5, broute) + mache * 2);
      s.orT -= dt;
      if (s.orT <= 0) { s.or[Math.floor(r() * 2)] = 1; s.orT = .8 + r() * 2.5; }
      oreilles.forEach((o, i) => { s.or[i] = Math.max(0, s.or[i] - dt * 5); o.rotation.set(-.25 + s.h * .25, 0, -.55 + s.h * .3 - Math.sin(s.or[i] * PI) * .5); });
      corps.position.y = Math.sin(t * 1.6) * .003;
    }
    return { objet, corps, rayonClic: .85, maj, materiaux: [m.mCorps] };
  };

  // ---------- interface ----------
  window.SylveFaune = {
    // repères pour le socle : où poser l'origine, et jusqu'où l'animal s'en écarte
    especes: {
      machaon: { appui: 'sol', rayon: 1.6, hauteur: 1.4 }, bourdon: { appui: 'sol', rayon: 1, hauteur: .75 },
      libellule: { appui: 'eau', rayon: 1.6, hauteur: .85 }, grenouille: { appui: 'eau ou berge', rayon: .35, hauteur: .2 },
      herisson: { appui: 'sol', rayon: .9, hauteur: .32 }, mesange: { appui: 'perchoir', rayon: .8, hauteur: .3 },
      chevreuil: { appui: 'sol', rayon: .7, hauteur: 1.4 }, avocette: { appui: 'vase', rayon: .8, hauteur: .7 }
    },
    variantes: Object.keys(VARIANTES),
    init(three, o) { T = three || window.THREE; Q = o && o.qualite != null ? o.qualite : 2; RMF = !!(o && o.mouvementReduit); for (const k in cache) delete cache[k]; _poil = _aileClaire = _aileMachaon = null; },
    // creer(id) -> { objet, rayonClic, maj(t, dt, survol) } ; en plus : corps (la partie mobile, pour ancrer le volume de clic) et materiaux.
    // Option facultative : { hauteurSol(x, z), graine } pour suivre le relief et désynchroniser plusieurs individus.
    creer(id, opt) {
      if (!T) this.init(window.THREE, {});
      const v = VARIANTES[id]; if (!FABRIQUES[v ? v.base : id]) return null;
      let a; VAR = v ? Object.assign({ id }, v) : null;
      try { a = FABRIQUES[v ? v.base : id](opt || null); } finally { VAR = null; }
      if (v && v.ech) a.objet.scale.setScalar(v.ech);
      a.objet.name = 'faune:' + id; a.objet.userData.animal = id;
      a.maj(0, 0, 0);
      return a;
    }
  };
})();
