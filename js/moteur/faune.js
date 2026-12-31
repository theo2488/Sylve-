// Sylve, nouveau moteur 3D, lot 3 : la faune.
// Les animaux de js/data.js, modelés en volumes lisses à couleurs de sommets, ailes peintes en canvas.
// Expose window.SylveFaune = { init(T, { qualite }), creer(id, opt), especes, variantes }.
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
  const RM = () => RMS || RMF || window.SylveGfx.RM === true;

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
  // Pattes d'un quadrupède ou d'un échassier : elles font corps avec le tronc ; la marche les plie dans le shader, sans maillage ni triangle de plus.
  // U.uPas = (phase du pas, amplitude au sabot, repli vers l'arrière en vol) ; H = (hauteur de la hanche, départ du pli, levée du sabot)
  function articuler(m, H) {
    const U = m.userData.pattes = { uPas: { value: new T.Vector3() } }, h = H.map(v => v.toFixed(3));
    const brancher = x => {
      x.onBeforeCompile = sh => {
        sh.uniforms.uPas = U.uPas;
        sh.vertexShader = 'uniform vec3 uPas;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float hP = max( 0., ${h[0]} - position.y ), wP = 1. - smoothstep( ${h[1]}, ${h[0]}, position.y ), aP = uPas.x + ( position.x < 0. ? 3.1416 : 0. ) + ( position.z < 0. ? 0. : 1.5708 );
          float kP = hP / ${h[0]} * wP; transformed.z += sin( aP ) * uPas.y * kP; transformed.y += max( 0., cos( aP ) ) * ${h[2]} * min( 1., uPas.y * 8. ) * kP;
          float bP = uPas.z * 1.45 * wP; transformed.y += hP * ( 1. - cos( bP ) ); transformed.z -= hP * sin( bP ); }`);
      };
      x.customProgramCacheKey = () => 'faunePattes' + h.join();
    };
    brancher(m); const o = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); brancher(o); m.userData.ombre = o; return m;
  }
  function matLisse(rug, vernis) {
    return Q === 0 ? new T.MeshStandardMaterial({ vertexColors: true, roughness: rug, metalness: .05 })
      : new T.MeshPhysicalMaterial({ vertexColors: true, roughness: rug, metalness: .08, clearcoat: vernis, clearcoatRoughness: .25 });
  }
  function matAileClaire() { return new T.MeshStandardMaterial({ map: texAileClaire(), transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .15, metalness: .1, emissive: new T.Color(.07, .08, .085) }); }
  // quadrilatère texturé (aile) : coins a, b, c, d et leurs uv
  function quadUV(P, U, I, a, b, c, d, ua, ub, uc, ud) { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(...ua, ...ub, ...uc, ...ud); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  function geoQuads(P, U, I) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
  function maille(g, m, ombre) { const o = new T.Mesh(g, m); if (m.userData.ombre) o.customDepthMaterial = m.userData.ombre; o.castShadow = ombre !== false; o.receiveShadow = false; return o; }

  // hauteur du sol sous un point local de l'objet, relative à l'origine de l'objet (0 sans fonction fournie)
  function solRel(objet, opt, lx, lz) {
    if (!opt || !opt.hauteurSol) return 0;
    const c = Math.cos(objet.rotation.y), s = Math.sin(objet.rotation.y), sc = objet.scale.x;
    if (!(sc > 1e-4)) return 0;   // objet réduit à rien (il n'a pas encore poussé) : pas de division par zéro
    const wx = objet.position.x + (lx * c + lz * s) * sc, wz = objet.position.z + (-lx * s + lz * c) * sc, v = (opt.hauteurSol(wx, wz) - objet.position.y) / sc;
    return v === v ? v : 0;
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
    // une aile ouverte (côté +X), à plat, montrée en vol seulement
    const a = new B(); a.grain = .04;
    a.plat([[0, 0, .07], [.16, 0, .09], [.36, 0, .02], [.42, 0, -.06], [.24, 0, -.07], [.1, 0, -.11], [0, 0, -.1]], [bl, bl, no, no, bl, bl, bl]);
    return { corps: b.geo(), tete: h.geo(), aile: a.geo(), mCorps: matPoil(.8, .0012), mPattes: articuler(matPoil(.8, .0012), [.29, .2, .03]) };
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
    return { corps, cou: c.geo(), tete: h.geo(), oreille: o.geo(), mCorps: matPoil(.88, .0035), mPattes: articuler(matPoil(.88, .0035), [.68, .42, .07]) };
  };

  // ----- lynx boréal : haut sur pattes, queue courte à bout noir, favoris et pinceaux noirs aux oreilles -----
  MODELES.lynx = function () {
    const dos = C('#94704b'), flanc = C('#b98f63'), clair = C('#d9bf98'), creme = C('#efe6d6'), tache = C('#33241a'), no = C('#14110f'), ambre = C('#c9962e'), nez = C('#a5695a'), gris = C('#8f8272');
    // taches de la robe : semées une fois, plus serrées sur les flancs et les cuisses
    const r = RNG(53), T0 = []; for (let i = 0; i < 90; i++) T0.push([(r() < .5 ? -1 : 1) * (.02 + r() * .12), .3 + r() * .34, -.42 + r() * .82, .013 + r() * .013]);
    const tachete = p => { for (let i = 0; i < T0.length; i++) { const t = T0[i]; if (Math.sign(p[0]) === Math.sign(t[0]) && Math.hypot(p[1] - t[1], p[2] - t[2]) < t[3] && (p[1] > .57 || Math.abs(p[0]) > .05)) return true; } return false; };
    const robe = (sa, p) => sa < -.6 ? creme : tachete(p) ? tache : mixC(mixC(flanc, dos, smooth(.2, .9, sa)), clair, smooth(-.1, -.6, sa));
    const b = new B(); b.grain = .1;
    // le tronc : (z, y, demi-largeur, dos, ventre) ; la croupe est plus haute que le garrot
    const an = [[-.43, .5, .03, .03, .04], [-.4, .5, .085, .09, .1], [-.31, .505, .118, .118, .13], [-.17, .492, .112, .102, .125], [0, .478, .106, .098, .125], [.15, .482, .11, .104, .14], [.27, .5, .11, .118, .145], [.35, .535, .092, .108, .12], [.41, .575, .066, .075, .09]];
    b.loft(affiner(an, 34).map(a => ({ c: [0, a[1], a[0]], rx: a[2], ry: a[3], ryb: a[4] })), S(30), (k, sa, ca, p) => robe(sa, p), { uvk: 12 });
    // la queue : courte, d'un même jet, le bout noir
    b.loft([{ c: [0, .54, -.41], rx: .034, ry: .034 }, { c: [0, .5, -.47], rx: .033, ry: .034 }, { c: [0, .44, -.51], rx: .031, ry: .032 }, { c: [0, .385, -.525], rx: .022, ry: .022 }], S(8), k => k > .5 ? no : flanc, { ref: [1, 0, 0] });
    const jambe = (q, rows, s) => { q.loft(affiner(rows, 13).map(a => ({ c: [a[0], a[1], a[2]], rx: a[3], ry: a[4] })), S(11), (k, sa, ca, p) => ca * s < -.55 ? creme : tachete(p) || (p[1] < .3 && h3(Math.round(p[1] * 38), Math.round(ca * 2.4), s + 4) > .8) ? tache : p[1] < .12 ? clair : flanc, { uvk: 12 }); };
    const pied = (q, x, z) => q.ell([x, .026, z + .03], [.042, .027, .062], (dx, dy, dz) => dz > .86 && dy < 0 ? no : clair, S(9), S(6));
    const av = new B(), ar = new B(), as = new B(); av.grain = ar.grain = as.grain = .1;
    [-1, 1].forEach(s => {
      jambe(av, [[s * .05, .585, .27, .02, .03], [s * .068, .54, .265, .042, .07], [s * .078, .47, .26, .05, .08], [s * .078, .36, .27, .044, .056], [s * .074, .22, .262, .033, .037], [s * .072, .1, .262, .03, .032], [s * .072, .025, .268, .034, .038]], s); pied(av, s * .072, .268);
      jambe(ar, [[s * .05, .6, -.29, .02, .035], [s * .068, .56, -.29, .05, .095], [s * .08, .48, -.285, .062, .12], [s * .088, .38, -.27, .058, .092], [s * .084, .25, -.345, .032, .042], [s * .08, .12, -.335, .027, .029], [s * .08, .025, -.31, .032, .036]], s); pied(ar, s * .08, -.31);
      // la même jambe, repliée quand il est assis : la cuisse contre le flanc, le pied à plat devant
      as.ell([s * .1, .125, -.2], [.062, .125, .145], (dx, dy, dz, p) => dx * s < -.4 ? creme : h3(Math.round(p[1] * 26), Math.round(p[2] * 26), 3) > .86 ? tache : flanc, S(14), S(10));
      as.loft([{ c: [s * .11, .035, -.2], rx: .034, ry: .034 }, { c: [s * .112, .03, -.1], rx: .032, ry: .03 }, { c: [s * .112, .026, -.02], rx: .034, ry: .027 }], S(8), clair); pied(as, s * .112, -.02);
    });
    // la tête : ronde, museau court et clair, favoris
    const h = new B(); h.grain = .09;
    h.ell([0, 0, 0], [.09, .083, .088], (dx, dy, dz) => dy < -.45 ? creme : Math.abs(dx) > .2 && Math.abs(dx) < .62 && dy > -.1 && dy < .12 && dz > .4 ? creme : Math.abs(Math.abs(dx) - .32) < .07 && dy > .42 ? tache : Math.abs(dx) > .72 && dy < .05 && dy > -.12 ? tache : mixC(flanc, gris, smooth(.1, .8, dy) * .5), S(24), S(16));
    h.ell([0, -.03, .07], [.046, .036, .042], (dx, dy) => dy > .5 && Math.abs(dx) < .5 ? flanc : creme, S(12), S(8));
    h.ell([0, -.012, .108], [.014, .01, .009], nez, S(7), S(5));
    h.tube([[0, -.024, .111], [0, -.036, .109]], .0035, 4, no); [-1, 1].forEach(s => h.tube([[0, -.036, .109], [s * .02, -.043, .1]], .003, 4, no));
    [-1, 1].forEach(s => {
      h.ell([s * .037, .018, .072], [.0165, .0125, .0125], no, S(9), S(6)); h.ell([s * .0375, .018, .0755], [.0128, .0095, .0115], ambre, S(8), S(6)); h.ell([s * .038, .018, .0845], [.0048, .0062, .004], no, S(6), S(4));
      // favoris : longs poils clairs, bordés de noir
      for (let i = 0; i < (Q === 0 ? 5 : 11); i++) { const k = i / (Q === 0 ? 4 : 10), y = .01 - k * .085; h.pic([s * (.076 - k * .03), y, -.002 + k * .016], [s * (.55 - k * .3), -.75, -.12], .062 - k * .014, .017, i % 4 === 1 ? tache : clair, i % 4 === 1 ? no : creme); }
      // moustaches, au plus près seulement
      if (Q > 1) for (let i = 0; i < 3; i++) h.pic([s * .034, -.03 - i * .006, .09], [s, -.12 - i * .16, .1], .07, .0014, creme, creme);
    });
    // une oreille (côté +X), base à l'origine : triangle, revers sombre, pinceau noir
    const o = new B(); o.grain = .06;
    o.loft([{ c: [0, -.012, 0], rx: .034, ry: .016 }, { c: [.004, .03, 0], rx: .028, ry: .011 }, { c: [.009, .066, 0], rx: .014, ry: .007 }, { c: [.012, .088, 0], rx: .005, ry: .004 }], S(9), (k, sa, ca) => sa > .25 ? (k > .75 ? no : creme) : k > .55 || Math.abs(ca) > .8 ? no : gris, { ref: [1, 0, 0] });
    for (let i = 0; i < 4; i++) o.pic([.012, .082, 0], [.18 + (i - 1.5) * .09, 1, -.1], .056 - i * .005, .0042, no, no);
    const mCorps = matPoil(.9, .0045);
    return { corps: b.geo(), av: av.geo(), ar: ar.geo(), assis: as.geo(), tete: h.geo(), oreille: o.geo(), mCorps, mPattes: articuler(matPoil(.9, .0045), [.46, .3, .06]) };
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

  // ---------- le socle des comportements ----------
  // Tout est déterministe : les tirages viennent de la graine de l'individu, jamais de Math.random.
  // Aucune allocation par image : les résultats à plusieurs valeurs passent par les objets partagés VIR, SAUT et PEN.
  const REPOS = 0, ACTIF = 1, ALERTE = 2, RENCONTRE = 3, NOMS = ['repos', 'actif', 'alerte', 'rencontre'];
  function hache(i, g) { let n = Math.imul(((i | 0) + 0x7F4A7C15) ^ Math.imul((g | 0) + 0x165667B1, 0x9E3779B1), 0x85EBCA6B); n ^= n >>> 13; n = Math.imul(n, 0xC2B2AE35); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  // bruit 1D lissé, de -1 à 1 ; `canal` sépare les usages d'un même individu
  function bruit1(x, g, canal) { const i = Math.floor(x), f = x - i, k = g + (canal || 0) * 7919; return mix(hache(i, k), hache(i + 1, k), f * f * (3 - 2 * f)) * 2 - 1; }
  // ressort amorti critique sur r = { x, v } : rejoint la cible sans la dépasser, quel que soit le pas de temps
  function ressort(r, cible, dt, w) { const d = r.x - cible, e = Math.exp(-w * dt), q = (r.v + w * d) * dt; r.v = (r.v - w * q) * e; r.x = cible + (d + q) * e; return r.x; }
  const ecart = a => a - TAU * Math.round(a / TAU);
  // virer : tourne le cap vers la cible, à `vitesse` radians par seconde au plus.
  // Rend VIR (objet partagé) : cap = le nouveau cap, roulis = l'inclinaison dans le virage, de -1 à 1, proportionnelle à la vitesse de virage.
  const VIR = { cap: 0, roulis: 0 };
  function virer(cap, cible, dt, vitesse) {
    const d = ecart(cible - cap), taux = clamp(d * 3.5, -vitesse, vitesse), pas = Math.abs(taux * dt) > Math.abs(d) ? d : taux * dt;
    VIR.cap = cap + pas; VIR.roulis = -taux / vitesse; return VIR;
  }
  // roulis tiré d'un changement de cap déjà fait (trajectoires calculées)
  const inclinaison = (avant, apres, dt, gain) => dt > 0 ? clamp(-ecart(apres - avant) / dt * gain, -.75, .75) : 0;
  // saut(k) : k de 0 à 1 sur tout le saut. Rend SAUT : av = avancée (0..1), h = hauteur (0..1), sy = étirement vertical
  // (tassement avant l'appel, étirement en l'air, écrasement à la réception), tang = tangage, det = détente des pattes.
  const SAUT = { av: 0, h: 0, sy: 1, tang: 0, det: 0 };
  function saut(k) {
    const S = SAUT;
    if (k < .2) { const a = k / .2, c = Math.sin(PI * a * a); S.av = 0; S.h = 0; S.sy = 1 - .26 * c; S.tang = -.5 * a * a; S.det = -.3 * c; }
    else if (k < .8) { const u = (k - .2) / .6; S.av = u; S.h = 4 * u * (1 - u); S.sy = 1 + .2 * smooth(0, .15, u) * smooth(1, .85, u) * (1 - 2.4 * u * (1 - u)); S.tang = -.5 * Math.cos(u * PI); S.det = Math.sin(Math.min(1, u * 1.6) * PI); }
    else { const l = (k - .8) / .2; S.av = 1; S.h = 0; S.sy = 1 - .24 * Math.sin(PI * Math.sqrt(l)) * (1 - l); S.tang = .5 * (1 - l) * (1 - l); S.det = 0; }
    return S;
  }

  // L'esprit d'un individu : son horloge décalée par la graine, son état de fond (repos ou actif), l'alerte et la rencontre.
  function esprit(opt, sel) {
    // la graine de l'individu mêle celle qu'on lui donne, sa famille et son espèce : deux animaux ne sont jamais en phase
    let g = (Math.round(((opt && +opt.graine) || 0) * 131) + sel * 1009) | 0;
    if (VAR) for (let i = 0; i < VAR.id.length; i++) g = (Math.imul(g, 31) + VAR.id.charCodeAt(i)) | 0;
    return {
      g, tt: hache(1, g) * 97, k: 0, fond: hache(2, g) < .5 ? REPOS : ACTIF, tF: 1 + hache(3, g) * 4, etat: REPOS,
      h: 0, al: 0, alA: false, tAl: 0, ev: 0, uEv: 0, tEv: NaN, dEv: 0, rc: 0, rar: 0, rx: NaN, rz: NaN, nuit: 0, pluie: 0, obs: 0, voy: null
    };
  }
  const tir = E => hache(100 + E.k++, E.g);                     // tirage suivant de l'individu, de 0 à 1
  const entre = (E, a, b) => a + (b - a) * tir(E);
  const br = (E, f, canal) => bruit1(E.tt * f, E.g, canal);     // bruit de l'individu à la fréquence f
  // À appeler en tête de maj : survol, évènements, niveaux lissés. h = survol, al = alerte, rc = rencontre (0..1).
  function penser(E, t, dt, survol, ctx) {
    const sv = survol > .5, rm = RM();
    E.nuit = ctx && ctx.nuit > 0 ? Math.min(1, +ctx.nuit) : 0; E.pluie = ctx && ctx.pluie > 0 ? Math.min(1, +ctx.pluie) : 0;
    if (E.ev) {
      if (rm) { if (E.tEv !== E.tEv) E.tEv = t; E.uEv = t - E.tEv; } else E.uEv += dt;
      if (E.uEv >= E.dEv || E.uEv < 0) { E.ev = 0; E.rx = E.rz = NaN; }
    }
    if (rm) { E.obs = E.ev || sv ? 1 : 0; E.etat = E.ev === 1 ? RENCONTRE : E.obs ? ALERTE : REPOS; return; }
    E.tt += dt; E.h = vers(E.h, +survol || 0, dt, 5);
    if (sv) E.tAl = .9 + .5 * br(E, .3, 9); else if (E.tAl > 0) E.tAl -= dt;   // l'alerte dure un peu après le survol
    E.alA = sv || E.tAl > 0 || E.ev === 2;
    E.al = vers(E.al, E.alA ? 1 : 0, dt, E.alA ? 9 : 2.5);
    E.rc = E.ev === 1 ? smooth(0, 1.5, E.uEv) * smooth(E.dEv, E.dEv - .8, E.uEv) : vers(E.rc, 0, dt, 4);
    E.etat = E.ev === 1 ? RENCONTRE : E.alA ? ALERTE : E.fond;
  }
  // Fait vivre l'état de fond quand rien ne retient l'animal ; rend vrai à l'instant du changement. Durées en secondes.
  function basculer(E, dt, r0, r1, a0, a1) {
    if (E.alA || E.ev === 1) return false;
    E.tF -= dt; if (E.tF > 0) return false;
    E.fond = E.fond === REPOS ? ACTIF : REPOS; E.tF = E.fond === REPOS ? entre(E, r0, r1) : entre(E, a0, a1); return true;
  }
  // evenement(nom, valeur) : 'rencontre' (rareté 0..3) ou 'alerte' ({ x, z } en repère monde, facultatif)
  function signaler(E, objet, nom, v) {
    if (nom === 'rencontre') { E.ev = 1; E.uEv = 0; E.tEv = NaN; E.rar = clamp(+v || 0, 0, 3); E.dEv = 5.3 + E.rar * .4; E.rx = E.rz = NaN; }
    else if (nom === 'alerte' && E.ev !== 1) {
      E.ev = 2; E.uEv = 0; E.tEv = NaN; E.dEv = entre(E, 1.8, 3.2); E.rx = E.rz = NaN;
      if (v && isFinite(v.x) && isFinite(v.z)) {
        const c = Math.cos(objet.rotation.y), s = Math.sin(objet.rotation.y), sc = objet.scale.x || 1, dx = v.x - objet.position.x, dz = v.z - objet.position.z;
        E.rx = (dx * c - dz * s) / sc; E.rz = (dx * s + dz * c) / sc;
      }
    }
  }
  // cap vers le point d'alerte depuis (x, z), ou `defaut` s'il n'y en a pas
  const capAlerte = (E, x, z, defaut) => E.rx === E.rx && Math.hypot(E.rx - x, E.rz - z) > .02 ? Math.atan2(E.rx - x, E.rz - z) : defaut;
  const approche = E => E.ev === 1 && E.uEv < 1.5;   // premier temps de la rencontre : l'animal vient se montrer

  // ----- voyage : l'animal va d'un lieu à un autre -----
  // Pendant un voyage, c'est js/moteur/mobilite.js qui déplace `objet` ; l'animal reste à son origine et ne fait que l'allure du trajet.
  // E.voy, objet partagé avec la scène : cap (repère local) et vit (allure de croisière) sont lus ; v (vitesse du moment, unités du monde par seconde) est écrit.
  // f : 0 aux deux bouts du trajet, 1 au milieu ; eau : il nage ; attend : un obstacle passe devant lui ; monte : pente du vol.
  // Chaque fabrique donne pret() (peut-il partir ?), depart() et arrivee(dy) (dy : hauteur au-dessus du nouvel appui, repère local).
  const tient = E => (1 - E.al) * (1 - E.rc) * (E.voy.attend ? 0 : 1);
  // marcheurs : peut-on poser le pied ici ? (arbres, eau, objets ; opt.libre est donné par la scène)
  function passe(objet, opt, lx, lz) {
    if (!opt || !opt.libre) return true;
    const c = Math.cos(objet.rotation.y), s = Math.sin(objet.rotation.y), sc = objet.scale.x;
    return opt.libre(objet.position.x + (lx * c + lz * s) * sc, objet.position.z + (-lx * s + lz * c) * sc);
  }
  // un pas de l'errance : refusé s'il mène dans un obstacle ; l'animal se tourne alors vers son point de pose
  function pasLibre(objet, opt, s, pas, dt) {
    s.bute = Math.max(0, (s.bute || 0) - dt); if (!(pas > 0)) return;
    const x = s.x + Math.sin(s.cap) * pas, z = s.z + Math.cos(s.cap) * pas, k = .3 / (objet.scale.x || 1);
    if (!passe(objet, opt, x + Math.sin(s.cap) * k, z + Math.cos(s.cap) * k) || !passe(objet, opt, x, z)) { s.bute = 2.2; if (x * x + z * z >= s.x * s.x + s.z * s.z || !passe(objet, opt, x, z)) return; }
    s.x = x; s.z = z;
  }

  // Appui : hauteur locale de la surface sous un point local. Un animal posé au-dessus du relief (sur l'eau, sur une feuille)
  // ne descend pas sous son niveau de pose ; avec `gue`, un animal posé sous la surface rendue (échassier dans l'eau) y reste.
  function appuis(objet, opt, gue) {
    let b0 = 0, ox = NaN, oy = NaN, oz = NaN, or = NaN;
    const f = (lx, lz) => {
      const v = solRel(objet, opt, lx, lz);
      if (gue && b0 > .01) { const d = v - b0; return d <= 0 ? 0 : Math.max(0, v - b0 * clamp(1 - d / .1, 0, 1)); }
      return b0 < -.01 && v < 0 ? 0 : v;
    };
    f.bouge = false;
    f.caler = () => {   // une fois par image : niveau du point de pose, et l'objet a-t-il été déplacé ?
      const p = objet.position, r = objet.rotation.y;
      f.bouge = p.x !== ox || p.y !== oy || p.z !== oz || r !== or; ox = p.x; oy = p.y; oz = p.z; or = r;
      b0 = solRel(objet, opt, 0, 0);
    };
    return f;
  }
  // pente(sol, x, z, cap, demi) : deux lectures du sol, devant et derrière. Rend PEN : y = hauteur, tang = tangage.
  const PEN = { y: 0, tang: 0 };
  function pente(sol, x, z, cap, demi) {
    const sx = Math.sin(cap) * demi, cz = Math.cos(cap) * demi, a = sol(x + sx, z + cz), b = sol(x - sx, z - cz);
    PEN.y = Math.max((a + b) * .5, sol(x, z)); PEN.tang = -Math.atan2(a - b, demi * 2); return PEN;
  }
  // Repères : les points où l'animal se rend, en repère local. Ce sont les opt.cibles (positions monde { x, y, z }) à moins de
  // `rayon` unités du point de pose (huit au plus, précédées du point de pose lui-même si `origine`), ou à défaut n points
  // tirés de la graine : `tirer(i, P, h)` écrit le i-ième à l'indice P.n (h(k) : tirage 0..1). Moins de `mini` cibles : on complète.
  // P.monde dit d'où ils viennent ; P.proche est le plus près du point de pose.
  const NREP = 8;
  function reperes(objet, opt, ech, g, n, rayon, tirer, origine, mini) {
    const P = { n: 0, x: new Float32Array(NREP + 4), y: new Float32Array(NREP + 4), z: new Float32Array(NREP + 4), tire: new Uint8Array(NREP + 4), monde: false, proche: 0, nc: -1 };
    let ii = 0; const h = k => hache(k * 13 + ii, g + 77);
    P.caler = bouge => {
      const c = opt && opt.cibles, nc = c && c.length ? c.length : 0;
      if (!bouge && nc === P.nc) return false;
      P.nc = nc; P.n = 0; P.monde = false;
      if (nc) {
        if (origine) { P.x[0] = P.y[0] = P.z[0] = 0; P.tire[0] = 0; P.n = 1; }   // le point de pose reste un repère
        const co = Math.cos(objet.rotation.y), si = Math.sin(objet.rotation.y), p = objet.position;
        for (let i = 0; i < nc && P.n < NREP; i++) {
          const q = c[i]; if (!q || !isFinite(q.x) || !isFinite(q.z)) continue;
          const dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz > rayon * rayon) continue;
          P.x[P.n] = (dx * co - dz * si) / ech; P.z[P.n] = (dx * si + dz * co) / ech; P.y[P.n] = isFinite(q.y) ? (q.y - p.y) / ech : 0; P.tire[P.n] = 0; P.n++;
        }
        P.monde = P.n > (origine ? 1 : 0); if (!P.monde) P.n = 0;
      }
      // à défaut de cibles, ou pour compléter des cibles trop rares : des points tirés (P.tire[i] = 1), rangés à la suite
      if (!P.monde) for (ii = 0; ii < n; ii++) { tirer(ii, P, h); P.tire[P.n] = 1; P.n++; }
      else for (ii = 1; P.n < (mini || 0) && ii < n; ii++) { tirer(ii, P, h); P.tire[P.n] = 1; P.n++; }
      let m = Infinity; P.proche = 0;
      for (let i = 0; i < P.n; i++) { const d = P.x[i] * P.x[i] + P.z[i] * P.z[i]; if (d < m) { m = d; P.proche = i; } }
      return true;
    };
    P.caler(true);
    return P;
  }
  // un autre repère que i, tiré au sort
  const autre = (E, P, i) => P.n < 2 ? 0 : (i + 1 + Math.floor(tir(E) * (P.n - 1))) % P.n;
  // Cap d'errance : un bruit lent, qui cède au retour vers le point de pose près du bord du domaine,
  // et pendant l'approche d'une rencontre.
  function capErrance(E, x, z, cap, rayon, f) {
    const d = Math.hypot(x, z), centre = d > .05 ? Math.atan2(-x, -z) : cap;
    if (approche(E)) return centre;
    const w = smooth(rayon * .5, rayon * .85, d), libre = br(E, f, 1) * PI * 1.7 + E.g;
    return cap + ecart(libre - cap) * (1 - w) + ecart(centre - cap) * w;
  }

  // ---------- les comportements ----------
  // Chaque fabrique rend { objet, corps, rayonClic, maj(t, dt, survol, contexte), materiaux, E } ; creer() y ajoute evenement et etat.
  const FABRIQUES = {};

  // Papillons : errance bruitée, roulis dans les virages ; ils se posent de temps en temps, ailes qui s'ouvrent et se ferment,
  // et restent posés sous la pluie et la nuit. Les petites espèces sont plus vives et volent plus bas.
  FABRIQUES.machaon = function (opt) {
    const m = modele('machaon'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1;
    aD.add(maille(m.aile, m.mAile)); aG.add(maille(m.aile, m.mAile)); corps.add(aD, aG);
    corps.scale.setScalar(1.05);
    const ech = (VAR && VAR.ech) || 1, E = esprit(opt, 1), sol = appuis(objet, opt), R = 1.6 / ech;
    const vif = clamp(1.5 - ech * .7, .65, 1.25), alt = mix(.6, 1.08, clamp((ech - .5) / .5, 0, 1)) / ech, VIT = .55 * vif / ech;
    const P = reperes(objet, opt, ech, E.g, 0, 1.9, null);
    const a0 = hache(4, E.g) * TAU, d0 = (.2 + hache(5, E.g) * .5) * R;
    const s = { x: Math.sin(a0) * d0, z: Math.cos(a0) * d0, cap: hache(6, E.g) * TAU, Y: { x: alt, v: 0 }, bat: hache(7, E.g) * 9, pose: 0, pp: 0, tx: 0, ty: 0, tz: 0, auSol: true, rl: 0, ph: hache(8, E.g) * TAU, ouv: .6, py: 0 };
    function ailes(a) { aD.rotation.z = a; aG.rotation.z = -a; }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (RM()) {
        const x = Math.sin(a0) * d0, z = Math.cos(a0) * d0;
        corps.position.set(x, alt + sol(x, z), z); corps.rotation.set(-.2, capAlerte(E, x, z, .6), 0, 'YXZ'); ailes(E.obs ? .3 : .62); return;
      }
      if (E.voy) {   // en voyage : vol battu et papillonnant, coupé de courts planés ; en alerte, surplace
        const V = E.voy, mo = 1 - tient(E), plane = smooth(.25, .6, br(E, .7, 5)) * (1 - mo);
        V.v = V.vit * (1 - mo) * (.8 + .3 * br(E, .5, 2));
        s.cap = virer(s.cap, V.cap + br(E, .45, 6) * .5 * V.f, dt, 3.2).cap; s.rl = vers(s.rl, VIR.roulis * .5 * (1 - mo), dt, 5); s.pp = vers(s.pp, 0, dt, 6);
        s.bat += dt * mix(mix(40, 9, plane), 7, mo); ailes(mix(mix(.42 + .82 * Math.sin(s.bat), .5, plane), s.ouv, s.pp));
        corps.position.set(br(E, .6, 7) * .22 * V.f, (br(E, .8, 3) * .2 - Math.sin(s.bat) * .035 * (1 - plane)) * V.f, 0);
        corps.rotation.set(-.24 - clamp(V.monte, -.6, .6) * .5, s.cap, s.rl, 'YXZ'); E.fond = ACTIF; return;
      }
      P.caler(sol.bouge);
      const abri = E.pluie > .3 || E.nuit > .55, mo = Math.max(E.al, E.rc);
      basculer(E, dt, 4, 9, 7, 16);   // repos : posé ; actif : en vol
      const veut = (E.fond === REPOS || abri) && E.ev !== 1;
      if (!s.pose && veut) {
        if (P.monde) { const i = Math.floor(tir(E) * P.n) % P.n; s.tx = P.x[i]; s.tz = P.z[i]; s.ty = P.y[i] + .03; s.auSol = false; }
        else { let x = s.x + Math.sin(s.cap) * .35, z = s.z + Math.cos(s.cap) * .35; const d = Math.hypot(x, z); if (d > R * .9) { x *= R * .9 / d; z *= R * .9 / d; } s.tx = x; s.tz = z; s.auSol = true; }
        s.pose = 1;
      } else if (s.pose && !veut) s.pose = 0;
      if (s.auSol && s.pose) s.ty = sol(s.tx, s.tz) + .03;
      const h0 = sol(s.x, s.z);
      if (sol.bouge) { s.Y.x = h0 + alt; s.Y.v = 0; }
      if (s.pose === 2) {   // posé : il reste sur son appui, se tourne à peine
        s.x = vers(s.x, s.tx, dt, 8); s.z = vers(s.z, s.tz, dt, 8); s.Y.x = vers(s.Y.x, s.ty, dt, 8); s.Y.v = 0; s.rl = vers(s.rl, 0, dt, 6);
        if (E.rx === E.rx) s.cap = virer(s.cap, capAlerte(E, s.x, s.z, s.cap), dt, 2).cap;
      } else {
        let capC, v = VIT * (.8 + .3 * br(E, .5, 2)), yC, vir = 2.6 * vif;
        if (s.pose === 1 || E.ev === 1) {   // il rejoint un point : son appui, ou le point de pose pour se montrer
          const tx = s.pose ? s.tx : 0, tz = s.pose ? s.tz : 0, ty = s.pose ? s.ty : sol(0, 0) + alt * (.8 + .05 * E.rar);
          const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
          capC = d > .03 ? Math.atan2(dx, dz) : s.cap; v = Math.min(v * clamp(d * 2.4, .12, 1), dt > 0 ? d / dt : 0); yC = ty + Math.min(d * .7, alt * .6) * (s.pose ? 1 : 0); vir = 6;
          if (s.pose === 1 && d < .05 && Math.abs(s.Y.x - ty) < .06) s.pose = 2;
        } else { capC = capErrance(E, s.x, s.z, s.cap, R, .16 * vif); yC = h0 + alt * (1 + .26 * br(E, .23, 3)) + .07 * br(E, 1.1, 4); }
        if (E.alA) capC = capAlerte(E, s.x, s.z, s.cap);
        virer(s.cap, capC, dt, vir); s.cap = VIR.cap; s.rl = vers(s.rl, VIR.roulis * .6 * (1 - mo), dt, 5);
        const pas = v * (1 - E.al) * dt; s.x += Math.sin(s.cap) * pas; s.z += Math.cos(s.cap) * pas;
        const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; }
        ressort(s.Y, yC, dt, s.pose ? 3.6 : 2.2);
      }
      s.pp = vers(s.pp, s.pose === 2 ? 1 : 0, dt, 6);
      // en vol : battements en salves coupés de courts planés ; en alerte, surplace, ailes lentes et grandes ouvertes
      const plane = smooth(.2, .6, br(E, .8, 5)) * (1 - mo) * (1.3 - vif);
      s.bat += dt * mix(mix(46 * (.7 + .3 * vif), 8, plane), 7, mo);
      const aVol = mix(mix(.42 + .82 * Math.sin(s.bat), .5, plane), .7 + .42 * Math.sin(s.bat), mo);
      // posé : les ailes s'ouvrent et se ferment lentement ; fermées à l'abri, immobiles en alerte
      s.ph += dt * .9 * (1 - E.al); s.ouv = vers(s.ouv, abri ? 1.36 : mix(.14, 1.3, .5 + .5 * Math.sin(s.ph)), dt, 4);
      ailes(mix(aVol, s.ouv, s.pp));
      const y = Math.max(s.Y.x, sol(s.x, s.z) + .025) - Math.sin(s.bat) * .035 * (1 - plane) * (1 - s.pp);
      const monte = dt > 0 ? clamp((y - s.py) / dt, -1, 1) : 0; s.py = y;
      corps.position.set(s.x, y, s.z);
      corps.rotation.set(mix(-.28 - monte * .25, -.06, s.pp), s.cap, s.rl, 'YXZ');
    }
    const depart = () => { s.x = s.z = s.pose = 0; }, arrivee = dy => { sol.caler(); P.caler(true); s.x = s.z = 0; s.Y.x = s.py = dy; s.Y.v = 0; s.pose = 0; E.fond = ACTIF; E.tF = 1 + tir(E) * 3; };
    return { objet, corps, rayonClic: .42, maj, materiaux: [m.mCorps, m.mAile], E, pret: () => true, depart, arrivee };
  };

  // Bourdon : de fleur en fleur (opt.cibles, ou cinq points tirés), approche qui ralentit, balancement en butinant.
  FABRIQUES.bourdon = function (opt) {
    const m = modele('bourdon'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1; aD.position.set(.02, .036, .012); aG.position.set(-.02, .036, .012);
    aD.add(maille(m.aile, m.mAile, false)); aG.add(maille(m.aile, m.mAile, false)); corps.add(aD, aG);
    corps.scale.setScalar(1.25);
    const E = esprit(opt, 2), sol = appuis(objet, opt);
    const P = reperes(objet, opt, 1, E.g, 5, 1.6, (i, P, h) => { const a = i / 5 * TAU + h(1) * .8, d = .3 + h(2) * .65, n = P.n; P.x[n] = Math.cos(a) * d; P.z[n] = Math.sin(a) * d; P.y[n] = .3 + h(3) * .22; }, false, 3);
    const s = { i: 0, j: 0, k: 1, att: 1 + hache(4, E.g) * 1.5, cap: hache(5, E.g) * TAU, capB: 0, x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, dur: 1, arc: .2, w: 1, ini: false, ph: hache(6, E.g) * TAU };
    // hauteur où il se tient sur le repère i (-1 : au-dessus du point de pose, pour se montrer)
    const yRep = i => i < 0 ? sol(0, 0) + .55 : P.tire[i] ? P.y[i] + sol(P.x[i], P.z[i]) : P.y[i] + .09;
    function partir(j) { s.sx = s.x; s.sy = s.y; s.sz = s.z; s.j = j; s.k = 0; const d = Math.hypot((j < 0 ? 0 : P.x[j]) - s.x, (j < 0 ? 0 : P.z[j]) - s.z); s.dur = .45 + d * 1.1; s.arc = .06 + d * .2; }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (E.voy) {   // en voyage : vol droit et vrombissant, à peine balancé
        const V = E.voy, k = tient(E); V.v = V.vit * k * (.92 + .12 * br(E, .6, 2)); s.cap = virer(s.cap, k > .5 ? V.cap : s.cap + .4, dt, 5).cap; s.w = vers(s.w, 1, dt, 5);
        corps.position.set(br(E, .9, 4) * .12 * V.f, br(E, 1.1, 5) * .1 * V.f, 0); corps.rotation.set(.12 + .2 * (1 - k), s.cap, VIR.roulis * .25 + Math.sin(E.tt * 9) * .05, 'YXZ');
        const w = mix(.1, .35 + .75 * Math.abs(Math.sin(t * 71 + s.ph)), s.w); aD.rotation.z = w; aG.rotation.z = -w; E.fond = ACTIF; return;
      }
      if (P.caler(sol.bouge) || !s.ini) { s.i = Math.min(s.i, P.n - 1); s.j = Math.min(s.j, P.n - 1); s.k = 1; s.x = P.x[s.i]; s.z = P.z[s.i]; s.y = yRep(s.i); s.ini = true; }
      if (RM()) { const x = P.x[0], z = P.z[0]; corps.position.set(x, yRep(0), z); corps.rotation.set(E.obs ? .05 : .25, capAlerte(E, x, z, .8), 0, 'YXZ'); aD.rotation.z = E.obs ? .7 : .3; aG.rotation.z = -aD.rotation.z; return; }
      const abri = E.pluie > .3 || E.nuit > .55, mo = Math.max(E.h, E.rc), v = 1 - .92 * E.al, tt = E.tt;
      if (approche(E) && s.j !== -1) partir(-1);
      const tx = s.j < 0 ? 0 : P.x[s.j], tz = s.j < 0 ? 0 : P.z[s.j], ty = yRep(s.j);
      let capC, tang, roul;
      if (s.k < 1) {   // trajet en cloche : il part vite et ralentit en arrivant
        capC = Math.hypot(tx - s.sx, tz - s.sz) > .02 ? Math.atan2(tx - s.sx, tz - s.sz) : s.cap;
        if (s.k > 0 || Math.abs(ecart(capC - s.cap)) < .5) s.k = Math.min(1, s.k + dt * v / s.dur);   // il pivote d'abord vers la fleur visée
        const k = s.k, q = 1 - k, e = mix(k * k * (3 - 2 * k), 1 - q * q * q, k);
        s.x = mix(s.sx, tx, e); s.z = mix(s.sz, tz, e); s.y = mix(s.sy, ty, e) + Math.sin(e * PI) * s.arc;
        tang = mix(.12, .4, smooth(.6, 1, k)); roul = 0;
        if (s.k >= 1) { s.i = s.j; s.att = entre(E, 1.4, 3.6); s.capB = s.cap; }
      } else {   // il butine : presque immobile, il se balance et tourne lentement sur la fleur
        if (!abri && E.ev !== 1) s.att -= dt * v;
        s.x = tx + Math.sin(tt * 2.1) * .012; s.z = tz + Math.cos(tt * 1.7) * .012; s.y = ty + Math.sin(tt * 5) * .01;
        capC = s.capB + br(E, .3, 2) * 1.3; tang = .42 + Math.sin(tt * 3.1) * .08; roul = Math.sin(tt * 2.3) * .1;
        if (s.att <= 0) { if (P.n > 1 || s.i < 0) partir(s.i < 0 ? Math.floor(tir(E) * P.n) % P.n : autre(E, P, s.i)); else s.att = 2; }
      }
      // en alerte ou en rencontre : il s'élève un peu et pivote sur place, comme pour se montrer
      if (mo > .5 && s.k >= 1) capC = s.cap + .5;
      if (E.alA) capC = capAlerte(E, s.x, s.z, capC);
      virer(s.cap, capC, dt, mo > .5 && E.rx !== E.rx && s.k >= 1 ? 2.2 : 8); s.cap = VIR.cap;
      E.fond = s.k < 1 ? ACTIF : REPOS;   // actif : en trajet ; repos : il butine
      const y = Math.max(s.y + mo * .16, sol(s.x, s.z) + .09);
      corps.position.set(s.x, y, s.z);
      corps.rotation.set(tang, s.cap, roul + Math.sin(tt * 9) * .05 + (s.k < 1 ? VIR.roulis * .25 : 0), 'YXZ');
      // les ailes vrombissent ; à l'abri, posé, elles se replient
      s.w = vers(s.w, abri && s.k >= 1 ? 0 : 1, dt, 4);
      const w = mix(.1, .35 + .75 * Math.abs(Math.sin(t * 71 + s.ph)), s.w); aD.rotation.z = w; aG.rotation.z = -w;
    }
    const depart = () => { s.x = s.y = s.z = 0; }, arrivee = dy => { sol.caler(); P.caler(true); s.x = s.z = 0; s.y = dy; s.ini = true; s.i = 0; partir(Math.floor(tir(E) * P.n) % P.n); };
    return { objet, corps, rayonClic: .3, maj, materiaux: [m.mCorps, m.mAile], E, pret: () => true, depart, arrivee };
  };

  // Libellules : trajets en arc d'un point de surplace à l'autre, inclinées dans la courbe ; le surplace dérive.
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
    const ech = (VAR && VAR.ech) || 1, E = esprit(opt, 3), sol = appuis(objet, opt), R = 1.5 / ech;
    const P = reperes(objet, opt, ech, E.g, 0, 1.9, null);
    const s = { tt: 9, dur: 1, pause: 0, cap: hache(4, E.g) * TAU, capH: 0, rl: 0, x: .3, y: .5, z: 0, dx: .3, dy: .5, dz: 0, cx: 0, cz: 0, ax: .3, ay: .5, az: 0, ph: hache(5, E.g) * TAU, montre: false };
    function battre(t, amp) { for (let i = 0; i < 4; i++) ailes[i].rotation.z = (i % 2 ? -1 : 1) * (.06 + Math.sin(t * 58 + s.ph + (i < 2 ? 0 : 1.6)) * amp); }
    // nouveau trait vers (x, y, z) : la courbe passe par un point de contrôle écarté d'un côté ou de l'autre
    function filer(x, y, z, dur, pause) {
      s.dx = s.x; s.dy = s.y; s.dz = s.z; s.ax = x; s.ay = y; s.az = z;
      const ex = x - s.dx, ez = z - s.dz, co = (tir(E) < .5 ? -1 : 1) * (.25 + tir(E) * .3);
      s.cx = (s.dx + x) / 2 - ez * co; s.cz = (s.dz + z) / 2 + ex * co; s.tt = 0; s.dur = dur + Math.hypot(ex, ez) * .4; s.pause = pause;
    }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (RM()) { corps.position.set(.3, .5 + sol(.3, 0), 0); corps.rotation.set(E.obs ? -.2 : 0, capAlerte(E, .3, 0, .7), 0, 'YXZ'); battre(0, 0); return; }
      if (E.voy) {   // en voyage : vol tendu, par élans
        const V = E.voy, k = tient(E), c0 = s.cap; V.v = V.vit * k * (.85 + .35 * smooth(-.3, .5, br(E, .5, 2))); s.cap = virer(s.cap, V.cap, dt, 6).cap;
        s.rl = vers(s.rl, inclinaison(c0, s.cap, dt, .2), dt, 9); corps.position.set(br(E, .7, 1) * .16 * V.f, br(E, .8, 3) * .14 * V.f, 0); corps.rotation.set(.1 * k - .2 * (1 - k), s.cap, s.rl, 'YXZ'); battre(t, .42); s.capH = s.cap; E.fond = ACTIF; return;
      }
      P.caler(sol.bouge);
      if (sol.bouge) { s.y = s.dy = s.ay = sol(s.x, s.z) + .5; s.dx = s.ax = s.cx = s.x; s.dz = s.az = s.cz = s.z; s.tt = 9; }
      const mo = Math.max(E.h, E.rc);
      s.tt += dt * (1 - .95 * E.al);
      if (approche(E) && !s.montre) { s.montre = true; filer(0, sol(0, 0) + .55, 0, .6, 9); }
      else if (E.ev !== 1 && (s.montre || s.tt > s.dur + s.pause)) {   // elle file vers un autre point de surplace
        s.montre = false;
        if (P.monde) { const i = Math.floor(tir(E) * P.n) % P.n; filer(P.x[i], P.y[i] + .18, P.z[i], .3 + tir(E) * .25, .9 + tir(E) * 1.8); }
        else { const an = tir(E) * TAU, d = (.35 + tir(E) * .85) * Math.min(1, R / 1.44), x = Math.cos(an) * d * 1.2, z = Math.sin(an) * d; filer(x, sol(x, z) + .3 + tir(E) * .5, z, .3 + tir(E) * .25, .8 + tir(E) * 1.6); }
      }
      const k = easeIO(clamp(s.tt / s.dur, 0, 1)), q = 1 - k, cap0 = s.cap;
      // dérive du surplace : elle s'installe une fois le trait fini
      const dv = smooth(0, .7, s.tt - s.dur);
      s.x = q * q * s.dx + 2 * q * k * s.cx + k * k * s.ax + br(E, .6, 1) * .05 * dv;
      s.z = q * q * s.dz + 2 * q * k * s.cz + k * k * s.az + br(E, .5, 2) * .05 * dv;
      s.y = Math.max(mix(s.dy, s.ay, k) + br(E, .8, 3) * .03 * dv + Math.sin(t * 7 + s.ph) * .01, sol(s.x, s.z) + .12);
      const vx = q * (s.cx - s.dx) + k * (s.ax - s.cx), vz = q * (s.cz - s.dz) + k * (s.az - s.cz);
      let capC;
      if (k < 1 && Math.hypot(vx, vz) > .01) { capC = Math.atan2(vx, vz); s.capH = capC; } else capC = s.capH + br(E, .25, 4) * .6;
      if (E.alA) capC = capAlerte(E, s.x, s.z, capC);
      if (k < 1 && !E.alA) s.cap += ecart(capC - s.cap) * Math.min(1, dt * 14); else s.cap = virer(s.cap, capC, dt, 6).cap;
      const vit = Math.sin(clamp(s.tt / s.dur, 0, 1) * PI);
      E.fond = k < 1 ? ACTIF : REPOS;   // actif : elle file ; repos : surplace
      s.rl = vers(s.rl, inclinaison(cap0, s.cap, dt, .2) * vit, dt, 9);
      corps.position.set(s.x, s.y, s.z);
      // en alerte : surplace net, l'abdomen se relève
      corps.rotation.set(.1 * vit - .22 * mo, s.cap, s.rl, 'YXZ');
      battre(t, .34 + .1 * vit);
    }
    const depart = () => { s.x = s.y = s.z = 0; }, arrivee = dy => {
      sol.caler(); P.caler(true); s.x = s.z = 0; s.y = dy; s.montre = false;
      if (P.monde) { const i = P.proche; filer(P.x[i], P.y[i] + .18, P.z[i], .6, 1 + tir(E)); } else filer(.2, sol(.2, 0) + .4 + tir(E) * .3, 0, .6, 1 + tir(E));
    };
    return { objet, corps, rayonClic: .45, maj, materiaux: [m.mCorps, m.mAile], E, pret: () => s.tt > s.dur, depart, arrivee };
  };

  // Grenouilles : sauts entre des points tirés de la graine (ou les nénuphars de opt.cibles) ; la gorge bat au repos.
  FABRIQUES.grenouille = function (opt) {
    const m = modele('grenouille'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mCorps));
    // les pattes arrière pivotent et s'étirent autour des hanches
    const pattes = maille(m.pattes, m.mCorps), pivP = new T.Group(); pivP.position.set(0, .05, -.1); pattes.position.set(0, -.05, .1); pivP.add(pattes); corps.add(pivP);
    const gorge = maille(m.gorge, m.mCorps, false); gorge.position.set(0, .062, .105); corps.add(gorge);
    const sacs = [-1, 1].map(sg => { const o = maille(m.sac, m.mCorps, false); o.position.set(sg * .062, .078, .112); o.scale.setScalar(.01); corps.add(o); return o; });
    const TAILLE = 1.25; corps.scale.setScalar(TAILLE);
    const ech = (VAR && VAR.ech) || 1, E = esprit(opt, 4), sol = appuis(objet, opt);
    const P = reperes(objet, opt, ech, E.g, 4, 1, (i, P, h) => { const a = (i / 3 + h(1) * .22 + hache(9, E.g)) * TAU, d = i ? .24 + h(2) * .3 : 0, n = P.n; P.x[n] = Math.sin(a) * d; P.z[n] = Math.cos(a) * d; P.y[n] = 0; }, false, 3);
    const s = { i: 0, j: 0, k: 1, att: 2 + hache(4, E.g) * 5, cap: hache(5, E.g) * TAU, capC: 0, dur: 1, haut: .2, pret: false, ph: hache(6, E.g) * TAU, vu: false };
    s.capC = s.cap;
    const yRep = i => P.tire[i] ? sol(P.x[i], P.z[i]) : P.y[i], marcheur = !!(VAR && VAR.id === 'crapaud');
    // en voyage : bonds séparés de pauses, ou marche pesante pour le crapaud ; dans l'eau, elle nage par poussées
    function voyager(t, dt) {
      const V = E.voy, libre = tient(E) > .5; let y = 0, sy = 1, tang = 0, det = 0, roul = 0; V.v = 0;
      if (s.k < 1) { const a0 = saut(s.k).av; s.k = Math.min(1, s.k + dt / s.dur); saut(s.k); V.v = dt > 0 ? (SAUT.av - a0) * s.pasL / dt : 0; y = SAUT.h * s.haut; tang = SAUT.tang * .6; det = SAUT.det; sy = SAUT.sy; if (s.k >= 1) s.att = tir(E) < .22 ? entre(E, 1.6, 3.6) : entre(E, .2, .8); }
      else if (V.eau) { s.nage = (s.nage || 0) + dt * 3.4; const p = Math.max(0, Math.sin(s.nage)); V.v = libre ? V.vit * (.45 + p) : 0; det = p * .9; y = -.05; }
      else if (marcheur) { // quelques pas, une halte
        s.att -= dt; if (s.att <= 0) { s.va = !s.va; s.att = s.va ? entre(E, 2.5, 6) : entre(E, 1.2, 3.2); }
        s.am = vers(s.am || 0, s.va && libre ? 1 : 0, dt, 5); s.nage = (s.nage || 0) + dt * 6.5 * s.am; const p = Math.sin(s.nage); V.v = V.vit * s.am * (.65 + .7 * p * p); det = p * p * .28 * s.am; roul = p * .07 * s.am; y = Math.abs(p) * .012 * s.am;
      } else { s.att -= libre ? dt : 0; if (s.att <= 0 && Math.abs(ecart(V.cap - s.cap)) < .5) { s.k = 0; s.pasL = V.vit * .85 * (.8 + .4 * tir(E)); s.dur = .72; s.haut = .1 + s.pasL * .3; } }
      const l = TAILLE / Math.sqrt(sy); s.cap = virer(s.cap, V.cap, dt, marcheur ? 2 : 5).cap; s.yV = vers(s.yV || 0, y, dt, s.k < 1 ? 40 : 8);
      corps.scale.set(l, TAILLE * sy, l); corps.position.set(0, s.yV, 0); corps.rotation.set(tang - E.al * .08, s.cap, roul, 'YXZ'); pivP.rotation.x = det * .9; pivP.scale.set(1, 1 - det * .25, 1 + det * .75);
      for (let i = 0; i < 2; i++) sacs[i].scale.setScalar(.01); gorge.scale.setScalar(1); E.fond = V.v > 0 ? ACTIF : REPOS;
    }
    function viser(j) { s.j = j; s.pret = true; if (j !== s.i) s.capC = Math.atan2(P.x[j] - P.x[s.i], P.z[j] - P.z[s.i]); }
    function bondir() { const d = Math.hypot(P.x[s.j] - P.x[s.i], P.z[s.j] - P.z[s.i]); s.k = 0; s.dur = .85 + d * .32; s.haut = .1 + d * .5; s.pret = false; }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (E.voy && !RM()) { voyager(t, dt); return; }
      if (P.caler(sol.bouge)) { s.i = Math.min(s.i, P.n - 1); s.j = s.i; s.k = 1; s.pret = false; }
      if (RM()) {
        const x = P.x[0], z = P.z[0]; corps.position.set(x, yRep(0), z); corps.rotation.set(E.obs ? -.12 : 0, capAlerte(E, x, z, .4), 0, 'YXZ'); corps.scale.setScalar(TAILLE);
        gorge.scale.setScalar(1); for (let i = 0; i < 2; i++) sacs[i].scale.setScalar(E.ev === 1 ? .82 : .01); return;
      }
      const mo = Math.max(E.h, E.rc);
      // la gorge bat par séries, au repos ; en alerte ou en rencontre, les deux sacs vocaux se gonflent
      const bat = smooth(-.3, .2, br(E, .22, 5)) * (1 - E.al) * (s.k < 1 ? 0 : 1);
      gorge.scale.setScalar(1 + .16 * (.5 + .5 * Math.sin(t * 15 + s.ph)) * bat * (1 - mo * .5));
      const g = Math.max(.01, mo * (.82 + .18 * Math.sin(t * 9 + s.ph)));
      for (let i = 0; i < 2; i++) sacs[i].scale.setScalar(g);
      if (E.ev !== 1) s.vu = false;
      let x, z, y, tang = 0, det = 0, sy = 1;
      if (s.k < 1) {   // le saut : tassement, détente des pattes, cloche, écrasement à la réception
        s.k = Math.min(1, s.k + dt / s.dur); saut(s.k);
        x = mix(P.x[s.i], P.x[s.j], SAUT.av); z = mix(P.z[s.i], P.z[s.j], SAUT.av); y = mix(yRep(s.i), yRep(s.j), SAUT.av) + SAUT.h * s.haut;
        tang = SAUT.tang * (.5 + s.haut); det = SAUT.det; sy = SAUT.sy;
        if (s.k >= 1) { s.i = s.j; s.att = entre(E, 3.5, 7.5); }
      } else {
        x = P.x[s.i]; z = P.z[s.i]; y = yRep(s.i) + Math.sin(t * 2.2 + s.ph) * .002;
        if (approche(E) && !s.vu) { s.vu = true; viser(P.proche); bondir(); }   // rencontre : un bond vers le point de pose, ou sur place
        else if (E.ev !== 1) {
          s.att -= dt * (1 - E.al) * (1 + E.pluie * .6);
          if (!s.pret && s.att < .6) { const j = autre(E, P, s.i); viser(passe(objet, opt, P.x[j], P.z[j]) ? j : s.i); }
          if (s.att <= 0) { if (s.j !== s.i) bondir(); else { s.att = 2; s.pret = false; } }
          if (E.alA) s.capC = capAlerte(E, x, z, s.capC);
        }
      }
      s.cap = virer(s.cap, s.capC, dt, 7).cap; E.fond = s.k < 1 ? ACTIF : REPOS;   // actif : elle saute
      const l = TAILLE / Math.sqrt(sy);
      corps.scale.set(l, TAILLE * sy, l);
      corps.position.set(x, y, z);
      corps.rotation.set(tang - mo * .12 - E.al * .08, s.cap, 0, 'YXZ');
      pivP.rotation.x = det * .9; pivP.scale.set(1, 1 - det * .25, 1 + det * .75);
    }
    const depart = () => { s.k = 1; s.att = .3; s.va = false; s.am = s.yV = 0; }, arrivee = () => { sol.caler(); P.caler(true); s.i = s.j = 0; s.k = 1; s.pret = false; s.capC = s.cap; s.att = entre(E, 2, 6); };
    return { objet, corps, rayonClic: .36, maj, materiaux: [m.mCorps], E, pret: () => s.k >= 1, depart, arrivee };
  };

  // Hérisson : il erre dans un petit rayon, pivote sur place avant de repartir, s'arrête pour flairer, suit la pente.
  FABRIQUES.herisson = function (opt) {
    const m = modele('herisson'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    const dos = maille(m.corps, m.mCorps); corps.add(dos);
    const tete = maille(m.tete, m.mCorps); tete.position.set(0, .112, .2); corps.add(tete);
    const p1 = maille(m.p1, m.mCorps), p2 = maille(m.p2, m.mCorps); corps.add(p1, p2);
    const E = esprit(opt, 5), sol = appuis(objet, opt), R = .8;
    const s = { x: 0, z: 0, cap: (hache(4, E.g) - .5) * 2, m: 0, pas: hache(5, E.g) * 9, tang: 0, ph: hache(6, E.g) * TAU };
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (RM()) {
        pente(sol, 0, 0, 0, .16); corps.position.set(0, PEN.y, 0); corps.rotation.set(PEN.tang, 0, 0, 'YXZ');
        tete.rotation.set(E.obs ? -.3 : 0, E.obs ? clamp(ecart(capAlerte(E, 0, 0, 0)), -.6, .6) : 0, 0); return;
      }
      basculer(E, dt, 1.6, 3.2, 4, 9);   // repos : il flaire ; actif : il trottine
      const V = E.voy, viens = !V && approche(E) && Math.hypot(s.x, s.z) > .12, va = (E.fond === ACTIF && E.ev !== 1 && !(V && V.attend)) || viens;
      let capC = V ? V.cap : s.bute > 0 ? Math.atan2(-s.x, -s.z) : capErrance(E, s.x, s.z, s.cap, R, .09); if (E.alA) capC = capAlerte(E, s.x, s.z, s.cap);
      const ec = Math.abs(ecart(capC - s.cap)), tourne = va || (E.alA && E.rx === E.rx);
      if (tourne) s.cap = virer(s.cap, capC, dt, 2.4).cap;
      // il n'avance que bien orienté : sinon il pivote sur place, puis repart
      s.m = vers(s.m, va ? (1 - E.al) * (1 - E.h) * smooth(.9, .3, ec) : 0, dt, 6);
      if (V) V.v = V.vit * s.m; else pasLibre(objet, opt, s, .3 * s.m * dt, dt);
      const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; }
      s.pas += dt * ((V ? 17 : 13) * s.m + (tourne ? 7 * (1 - s.m) * smooth(.15, .5, ec) : 0));
      const sw = Math.sin(s.pas);
      p1.position.set(0, Math.max(0, sw) * .022, sw * .03); p2.position.set(0, Math.max(0, -sw) * .022, -sw * .03);
      // au survol : il se met en boule, piquants hérissés, museau rentré ; en alerte ou en rencontre : museau levé, il hume
      const boule = E.h, leve = Math.max(E.al, E.rc) * (1 - boule), flair = E.fond === REPOS && !E.alA && E.ev !== 1 ? 1 - s.m : 0;
      dos.scale.set(1 + boule * .06, 1 + boule * .14 + Math.sin(t * 3 + s.ph) * .012, 1 - boule * .1);
      tete.position.set(0, .112 - boule * .035, .2 - boule * .075);
      tete.rotation.x = boule * .75 - leve * (.32 + Math.sin(t * 9) * .04) + flair * (Math.sin(t * 9 + s.ph) * .09 + .22) + Math.sin(s.pas * .5) * .04 * s.m;
      tete.rotation.y = flair * Math.sin(t * 2.3 + s.ph) * .4;
      pente(sol, s.x, s.z, s.cap, .16); s.tang = vers(s.tang, PEN.tang, dt, 8);
      corps.position.set(s.x, PEN.y + Math.abs(sw) * .008 * s.m, s.z);
      corps.rotation.set(s.tang, s.cap, sw * .03 * s.m, 'YXZ');
    }
    return { objet, corps, rayonClic: .5, maj, materiaux: [m.mCorps], E, pret: () => true, depart() { s.x = s.z = 0; E.fond = ACTIF; E.tF = 3; }, arrivee() { sol.caler(); s.x = s.z = 0; E.fond = REPOS; E.tF = 2; } };
  };

  // Avocette : marche lente et bruitée ; elle ne fauche la vase du bec que lorsqu'elle avance, et suit le fond.
  FABRIQUES.avocette = function (opt) {
    const m = modele('avocette'), objet = new T.Group(), corps = new T.Group(), cou = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mPattes)); cou.position.set(0, .54, .15);
    const PU = m.mPattes.userData.pattes.uPas.value, aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1; aD.position.set(.05, .39, 0); aG.position.set(-.05, .39, 0); aD.add(maille(m.aile, m.mCorps)); aG.add(maille(m.aile, m.mCorps)); corps.add(aD, aG); aD.visible = aG.visible = false; let vole = 0; cou.add(maille(m.tete, m.mCorps)); corps.add(cou);
    const E = esprit(opt, 6), sol = appuis(objet, opt, true), R = .8;
    const s = { x: 0, z: 0, cap: hache(4, E.g) * TAU, capV: 0, m: 0, pas: hache(5, E.g) * 9, lk: 0 }; s.capV = s.cap;
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (E.voy && !RM()) {   // en voyage : vol battu, cou tendu, pattes repliées vers l'arrière
        const V = E.voy; vole = V.f; V.v = V.vit; s.cap = s.capV = virer(s.cap, V.cap, dt, 2.6).cap; s.pas += dt * 13; const w = Math.sin(s.pas) * .75 + .12; aD.visible = aG.visible = true; aD.rotation.z = w; aG.rotation.z = -w;
        PU.set(0, 0, smooth(0, .6, vole)); corps.position.set(0, -Math.sin(s.pas) * .03 * V.f, 0); corps.rotation.set(.1 * V.f - clamp(V.monte, -.6, .6) * .3, s.cap, VIR.roulis * .3, 'YXZ'); cou.rotation.set(.75 * smooth(0, .5, vole), 0, 0, 'YXZ'); E.fond = ACTIF; return;
      }
      if (aD.visible) { aD.visible = aG.visible = false; PU.set(0, 0, 0); }
      if (RM()) {
        corps.position.set(0, sol(0, 0), 0); corps.rotation.set(E.obs ? 0 : .12, .4, 0, 'YXZ');
        cou.rotation.set(E.obs ? -.1 : .35, E.obs ? clamp(ecart(capAlerte(E, 0, 0, 1.1) - .4), -1.4, 1.4) : 0, 0, 'YXZ'); return;
      }
      basculer(E, dt, 2, 5, 5, 12);   // repos : dressée, elle regarde autour d'elle ; actif : elle avance en fauchant
      const viens = approche(E) && Math.hypot(s.x, s.z) > .12, va = (E.fond === ACTIF && E.ev !== 1) || viens;
      const capC = capErrance(E, s.x, s.z, s.cap, R, .07), ec = Math.abs(ecart(capC - s.cap));
      if (va) s.cap = virer(s.cap, capC, dt, 1.6).cap;
      s.m = vers(s.m, va ? (1 - E.al) * smooth(1.1, .4, ec) : 0, dt, 4);
      const ox = s.x, oz = s.z, pas = .17 * s.m * dt;
      s.x += Math.sin(s.cap) * pas; s.z += Math.cos(s.cap) * pas;
      const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; }
      // le corps s'oriente selon le déplacement réel ; à l'arrêt, selon le cap qu'elle prend en pivotant
      const mx = s.x - ox, mz = s.z - oz;
      s.capV = virer(s.capV, mx * mx + mz * mz > 1e-10 ? Math.atan2(mx, mz) : s.cap, dt, 4).cap;
      s.pas += dt * 3.2 * (.25 + .75 * s.m);
      PU.set(s.pas * 1.5, .06 * s.m, 0);
      const k = s.m, f = Math.sin(s.pas), dresse = Math.max(E.al, E.rc);
      // tête : fauchage en marche ; sinon elle tourne la tête par à-coups lents, ou vers ce qui l'alerte
      const lkC = E.alA && E.rx === E.rx ? clamp(ecart(capAlerte(E, s.x, s.z, s.capV) - s.capV), -1.4, 1.4) : dresse > .5 ? .7 : Math.round(br(E, .3, 7) * 2.2) * .4;
      s.lk = vers(s.lk, lkC * (1 - k), dt, 5);
      corps.position.set(s.x, sol(s.x, s.z) + Math.abs(Math.sin(s.pas * .75)) * .006 * k, s.z);
      corps.rotation.set(.34 * k, s.capV + f * .1 * k, 0, 'YXZ');
      cou.rotation.set(.5 * k - .1 * dresse, f * .5 * k + s.lk, 0, 'YXZ');
    }
    return { objet, corps, rayonClic: .55, maj, materiaux: [m.mCorps, m.mPattes], E, pret: () => true, depart() { s.x = s.z = 0; }, arrivee() { sol.caler(); s.x = s.z = s.m = 0; E.fond = REPOS; E.tF = 2; } };
  };

  // Mésange et oiseaux perchés : plusieurs perchoirs (opt.cibles, ou trois points serrés autour du point de pose),
  // vols en boucle de l'un à l'autre, sautillements, tête par saccades.
  FABRIQUES.mesange = function (opt) {
    const m = modele('mesange'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    const tronc = new T.Group(); corps.add(tronc);   // le corps bascule, les pattes suivent
    tronc.add(maille(m.corps, m.mCorps));
    const tete = maille(m.tete, m.mCorps); tete.position.set(0, .158, .1); tronc.add(tete);
    const queue = maille(m.queue, m.mCorps); queue.position.set(0, .092, -.085); tronc.add(queue);
    const aD = new T.Group(), aG = new T.Group(); aG.scale.x = -1; aD.position.set(.04, .125, .03); aG.position.set(-.04, .125, .03);
    aD.add(maille(m.aile, m.mCorps)); aG.add(maille(m.aile, m.mCorps)); tronc.add(aD, aG); aD.visible = aG.visible = false;
    corps.scale.setScalar(1.3);
    const ech = (VAR && VAR.ech) || 1, E = esprit(opt, 7), sol = appuis(objet, opt);
    const P = reperes(objet, opt, ech, E.g, 3, 1.5, (i, P, h) => { const a = h(1) * TAU, d = i ? .1 + h(2) * .14 : 0, n = P.n; P.x[n] = Math.sin(a) * d; P.z[n] = Math.cos(a) * d; P.y[n] = i ? (h(3) - .5) * .05 : 0; }, true);
    const s = { i: 0, j: 0, vol: 1, dur: 1.9, amp: 1, rot: 0, cs: 1, sn: 0, cap: hache(4, E.g) * TAU, capC: 0, saut: 1, att: .5 + hache(5, E.g) * 2, nVol: 2 + Math.floor(hache(6, E.g) * 4), tx: 0, ty: 0, txC: 0, tyC: 0, regard: 1, rl: 0, pique: -.3, vu: false };
    s.capC = s.cap;
    const q0 = { x: 0, y: 0, z: 0 }, q1 = { x: 0, y: 0, z: 0 };
    // le vol : une boucle, tournée pour partir dans l'axe de l'oiseau, portée du perchoir i au perchoir j
    function trajet(k, o) {
      const a = k * TAU, e = Math.sin(k * PI), ek = easeIO(k), lx = Math.sin(a) * .75 * s.amp * e, lz = (1 - Math.cos(a)) * .5 * s.amp * e;
      o.x = mix(P.x[s.i], P.x[s.j], ek) + lx * s.cs + lz * s.sn; o.z = mix(P.z[s.i], P.z[s.j], ek) - lx * s.sn + lz * s.cs;
      o.y = mix(P.y[s.i], P.y[s.j], ek) + (e * .75 + Math.sin(a) * .12) * s.amp; return o;
    }
    function envol(j, amp) {
      const dx = P.x[j] - P.x[s.i], dz = P.z[j] - P.z[s.i], d = Math.hypot(dx, dz);
      // la boucle part vers +X local : on la tourne pour qu'elle parte dans l'axe de l'oiseau, ou à peu près vers le perchoir visé
      const dir = d > .3 ? Math.atan2(dx, dz) + .6 : s.cap;
      s.rot = dir - PI / 2; s.cs = Math.cos(s.rot); s.sn = Math.sin(s.rot);
      s.j = j; s.vol = 0; s.amp = amp * clamp(1 - d * .5, .25, 1); s.dur = 1.9 * (.55 + .45 * s.amp) + d * .45;
    }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (E.voy && !RM()) {   // en voyage : vol onduleux, salves de battements puis ailes fermées
        const V = E.voy, o = Math.sin(E.tt * 5.2), bat = V.f < .5 || o > -.35, c0 = s.cap; V.v = V.vit; s.cap = virer(s.cap, V.cap, dt, 5).cap; s.rl = vers(s.rl, inclinaison(c0, s.cap, dt, .12), dt, 8);
        const w = Math.sin(t * 46) + .25; aD.visible = aG.visible = bat; aD.rotation.z = w; aG.rotation.z = -w;
        tronc.position.set(0, 0, 0); tronc.scale.setScalar(1); tronc.rotation.x = s.pique = vers(s.pique, -.05 - clamp(V.monte, -.8, .8) * .5 + Math.cos(E.tt * 5.2) * .12 * V.f, dt, 10); tete.rotation.set(.1, 0, 0); queue.rotation.x = .25;
        corps.position.set(0, (o + 1) * .13 * V.f, 0); corps.rotation.set(0, s.cap, s.rl, 'YXZ'); E.fond = ACTIF; return;
      }
      if (P.caler(sol.bouge)) { s.i = Math.min(s.i, P.n - 1); s.j = s.i; s.vol = 1; }
      if (RM()) {
        corps.position.set(P.x[0], P.y[0], P.z[0]); corps.rotation.set(0, .5, 0); tronc.rotation.x = E.obs ? -.42 : -.3; tronc.position.set(0, .012, 0);
        tete.rotation.set(E.obs ? -.05 : .1, E.obs ? clamp(ecart(capAlerte(E, P.x[0], P.z[0], 1.4) - .5), -1.5, 1.5) : .5, 0, 'YXZ'); aD.visible = aG.visible = false; return;
      }
      const mo = Math.max(E.h, E.rc), dort = E.nuit > .55, gonfle = Math.max(mo, dort ? .7 : E.pluie * .5);
      if (E.ev !== 1) s.vu = false;
      let x, y, z, piqueC = -.3, enVol = false;
      if (s.vol < 1) {   // en vol : le cap suit la trajectoire réelle, le corps s'incline dans la courbe
        s.vol = Math.min(1, s.vol + dt / s.dur); enVol = true;
        trajet(s.vol, q0); trajet(Math.min(1, s.vol + .02), q1); x = q0.x; y = q0.y; z = q0.z;
        const cap0 = s.cap;
        if (s.vol < .97 && Math.hypot(q1.x - x, q1.z - z) > 1e-4) s.cap += ecart(Math.atan2(q1.x - x, q1.z - z) - s.cap) * Math.min(1, dt * 16);
        s.rl = vers(s.rl, inclinaison(cap0, s.cap, dt, .12), dt, 8);
        piqueC = -.05 - clamp((q1.y - y) * 5, -.35, .35);
        const w = Math.sin(t * 46) * 1.0 + .25; aD.rotation.z = w; aG.rotation.z = -w;
        if (s.vol >= 1) { s.i = s.j; s.att = entre(E, 1, 2.5); s.nVol = 3 + Math.floor(tir(E) * 4); s.capC = s.cap; s.saut = .35; }
      } else {
        // posée : elle sautille en pivotant, tourne la tête par saccades
        x = P.x[s.i]; y = P.y[s.i]; z = P.z[s.i]; s.rl = vers(s.rl, 0, dt, 10);
        if (s.saut < 1) { s.saut = Math.min(1, s.saut + dt / .22); y += Math.sin(s.saut * PI) * .045; }
        if (approche(E) && !s.vu) { s.vu = true; envol(P.proche, .4); }   // rencontre : un petit envol vers le point de pose
        else if (E.ev !== 1 && !dort) {
          s.att -= dt * (1 - E.al) * (1 - E.pluie * .5);
          if (s.att <= 0) {
            if (--s.nVol <= 0) envol(tir(E) < .3 ? s.i : autre(E, P, s.i), 1);
            else { s.saut = 0; s.capC = s.cap + (tir(E) - .5) * 1.9; s.att = entre(E, .7, 2.5); }
          }
        }
        s.cap = vers(s.cap, s.capC, dt, 14);
        s.regard -= dt;
        if (s.regard <= 0) { s.txC = (tir(E) - .5) * .5; s.tyC = (tir(E) - .5) * 1.5; s.regard = entre(E, .4, 1.7); }
      }
      // en alerte : elle se fige, dressée, la tête vers ce qui l'inquiète ; au survol et en rencontre, elle gonfle ses plumes,
      // penche la tête et hoche la queue ; la nuit, elle dort la tête rentrée
      const versPt = E.rx === E.rx ? clamp(ecart(capAlerte(E, x, z, s.cap) - s.cap), -1.5, 1.5) : .9, fige = enVol ? 0 : Math.max(mo, E.al);
      const tyC = dort && !enVol ? 1.5 : mix(enVol ? 0 : s.tyC, versPt, fige), txC = dort && !enVol ? .45 : mix(enVol ? 0 : s.txC, -.12, fige);
      s.ty = vers(s.ty, tyC, dt, 18); s.tx = vers(s.tx, txC, dt, 18);
      tete.rotation.set(s.tx + .1, s.ty, mo * .38 * Math.sin(t * 2.5), 'YXZ');
      queue.rotation.x = (enVol ? .25 : -.2) + mo * (.25 + .3 * Math.max(0, Math.sin(t * 11)));
      s.pique = vers(s.pique, piqueC - (enVol ? 0 : E.al * .14), dt, 12);
      tronc.rotation.x = s.pique; tronc.position.set(0, enVol ? 0 : .012, 0);
      tronc.scale.setScalar(1 + (enVol ? 0 : gonfle) * .08);
      aD.visible = aG.visible = enVol; E.fond = enVol ? ACTIF : REPOS;   // actif : en vol ; repos : perchée
      // garde-fou : jamais sous la surface (les perchoirs sont en l'air, le relief ne compte qu'en dernier recours)
      corps.position.set(x, Math.max(y, solRel(objet, opt, x, z)), z); corps.rotation.set(0, s.cap, s.rl, 'YXZ');
    }
    return { objet, corps, rayonClic: .34, maj, materiaux: [m.mCorps], E, pret: () => s.vol >= 1, depart() { s.vol = 1; }, arrivee() { sol.caler(); P.caler(true); s.i = s.j = 0; s.vol = 1; s.saut = .35; s.capC = s.cap; s.att = entre(E, 1, 2.5); } };
  };

  // Chevreuil, cerf, chamois : ils broutent, guettent, font quelques pas lents ; en alerte, tête haute et oreilles dressées.
  FABRIQUES.chevreuil = function (opt) {
    const m = modele('chevreuil'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    corps.add(maille(m.corps, m.mPattes)); const PU = m.mPattes.userData.pattes.uPas.value;
    const cou = new T.Group(); cou.position.set(0, .785, .33); corps.add(cou); cou.add(maille(m.cou, m.mCorps));
    const tete = new T.Group(); tete.position.set(0, .42, .185); cou.add(tete); tete.add(maille(m.tete, m.mCorps)); if (m.bois) tete.add(maille(m.bois, m.mCorps));
    const oreilles = [-1, 1].map(sg => { const p = new T.Group(); p.position.set(sg * .04, .045, -.045); if (sg < 0) p.scale.x = -1; p.add(maille(m.oreille, m.mCorps)); tete.add(p); return p; });
    const ech = (VAR && VAR.ech) || 1, E = esprit(opt, 8), sol = appuis(objet, opt), R = .85 / ech, BAS = 2.15;
    const s = { x: 0, z: 0, cap: (hache(4, E.g) - .5) * .8, m: 0, pas: hache(5, E.g) * 9, mode: E.fond === REPOS ? 0 : 1, cou: { x: BAS, v: 0 }, lacet: { x: 0, v: 0 }, tang: 0, or0: 0, or1: 0, orT: 1, ph: hache(6, E.g) * TAU };
    if (s.mode) s.cou.x = .1;
    function poser(a, lacet, tang) {
      cou.rotation.x = a;
      // la tête compense l'encolure : chanfrein à peu près horizontal tête haute, museau au sol au broutage
      tete.rotation.set(-a + tang, lacet, 0, 'YXZ');
    }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (RM()) {
        pente(sol, 0, 0, 0, .3); corps.position.set(0, PEN.y, 0); corps.rotation.set(clamp(PEN.tang * .7, -.3, .3), 0, 0, 'YXZ');
        if (E.obs) poser(-.06, clamp(ecart(capAlerte(E, 0, 0, .7)), -1.3, 1.3), .45); else poser(.12, .5, .5);
        for (let i = 0; i < 2; i++) oreilles[i].rotation.set(E.obs ? 0 : -.2, 0, E.obs ? -.25 : -.5); return;
      }
      // repos : il broute, en avançant parfois d'un pas ; actif : il guette, tête haute, ou fait quelques pas
      // en voyage : il marche, s'arrête pour guetter, et broute parfois en route
      const V = E.voy; if (V) { if (basculer(E, dt, 1.8, 4.5, 6, 13)) s.mode = E.fond === REPOS ? (tir(E) < .7 ? 1 : 0) : 2; } else
      if (basculer(E, dt, 5, 11, 2.5, 5.5)) s.mode = E.fond === REPOS ? 0 : tir(E) < .55 ? 1 : 2;
      const haut = Math.max(E.al, E.rc), viens = !V && approche(E) && Math.hypot(s.x, s.z) > .15;
      const capC = V ? V.cap : s.bute > 0 ? Math.atan2(-s.x, -s.z) : capErrance(E, s.x, s.z, s.cap, R, .05), ec = Math.abs(ecart(capC - s.cap));
      const envie = viens ? 1 : E.ev === 1 || (V && V.attend) ? 0 : V ? +(s.mode === 2) : s.mode === 2 ? 1 : s.mode === 0 ? .4 * smooth(.3, .55, br(E, .13, 6)) : 0;
      if (envie > .05) s.cap = virer(s.cap, capC, dt, V ? 1.5 : .9).cap;
      s.m = vers(s.m, envie * (1 - E.al) * smooth(1, .35, ec), dt, 3);
      if (V) V.v = V.vit * s.m; else pasLibre(objet, opt, s, .2 * s.m * dt, dt);
      const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; }
      // la phase du pas suit la vitesse : le sabot posé ne glisse pas
      const AMP = .24; s.pas += V ? dt * V.v / ech / AMP : dt * (.2 / .07 * s.m); PU.set(s.pas, (V ? AMP : .07) * s.m, 0);
      // encolure : museau au sol, mi-hauteur en marchant, haute pour guetter ; d'un coup en alerte
      const couC = haut > .15 ? -.06 : s.mode === 0 ? BAS : s.mode === 1 ? .1 : .5 + Math.sin(s.pas * 2) * .04;
      // regard : par à-coups en guettant ; vers le point d'alerte ; de côté pour se montrer
      const lacetC = haut > .15 ? clamp(ecart(capAlerte(E, s.x, s.z, s.cap + .7) - s.cap), -1.3, 1.3) : s.mode === 1 ? Math.round(br(E, .25, 7) * 2.4) * .38 : 0;
      ressort(s.cou, couC, dt, haut > .15 ? 9 : 3); ressort(s.lacet, lacetC, dt, haut > .15 ? 8 : 4.5);
      const broute = smooth(1.5, 2.1, s.cou.x), mache = broute * (1 - s.m) * Math.sin(t * 6.5 + s.ph) * .03;
      poser(s.cou.x + mache, s.lacet.x * (1 - broute), mix(.45, 1.5, broute) + mache * 2);
      // oreilles : elles battent de temps en temps, se dressent en alerte, se couchent sous la pluie
      s.orT -= dt * (1 + E.pluie * 2);
      if (s.orT <= 0) { if (tir(E) < .5) s.or0 = 1; else s.or1 = 1; s.orT = entre(E, .8, 3.3); }
      s.or0 = Math.max(0, s.or0 - dt * 5); s.or1 = Math.max(0, s.or1 - dt * 5);
      const guet = s.mode === 1 ? .5 : 0, dr = Math.max(haut, guet);
      for (let i = 0; i < 2; i++) oreilles[i].rotation.set(-.25 + dr * .25 - E.pluie * .3 * (1 - haut), (i ? 1 : -1) * s.lacet.x * .25 * dr, -.55 + dr * .3 - Math.sin((i ? s.or1 : s.or0) * PI) * .5);
      // le corps suit la pente et se balance au pas
      pente(sol, s.x, s.z, s.cap, .3); s.tang = vers(s.tang, clamp(PEN.tang * .7, V ? -.6 : -.3, V ? .6 : .3), dt, 5);
      const sw = Math.sin(s.pas);
      corps.position.set(s.x, PEN.y + Math.abs(sw) * .012 * s.m + Math.sin(t * 1.6 + s.ph) * .003, s.z);
      corps.rotation.set(s.tang + Math.sin(s.pas * 2) * .008 * s.m, s.cap, sw * .022 * s.m, 'YXZ');
    }
    return { objet, corps, rayonClic: .85, maj, materiaux: [m.mCorps, m.mPattes], E, pret: () => true, depart() { s.x = s.z = 0; E.fond = ACTIF; s.mode = 2; E.tF = 6; }, arrivee() { sol.caler(); s.x = s.z = 0; E.fond = REPOS; s.mode = 0; E.tF = 6; } };
  };

  // Lynx (légendaire) : il se tient assis et guette, avance au pas, se tapit d'un coup et fixe un point ; en alerte, debout, oreilles dressées.
  FABRIQUES.lynx = function (opt) {
    const m = modele('lynx'), objet = new T.Group(), corps = new T.Group(); objet.add(corps);
    const tronc = new T.Group(), av = maille(m.av, m.mPattes), ar = maille(m.ar, m.mPattes), assis = maille(m.assis, m.mCorps), PIV = new T.Vector3(0, .5, .27);
    tronc.position.copy(PIV); const mt = maille(m.corps, m.mCorps); mt.position.copy(PIV).negate(); tronc.add(mt); corps.add(tronc, av, ar, assis); assis.visible = false;
    const PU = m.mPattes.userData.pattes.uPas.value, tete = new T.Group(); tete.position.set(0, .665, .455); corps.add(tete); tete.add(maille(m.tete, m.mCorps));
    const oreilles = [-1, 1].map(sg => { const p = new T.Group(); p.position.set(sg * .05, .066, -.012); if (sg < 0) p.scale.x = -1; p.add(maille(m.oreille, m.mCorps)); tete.add(p); return p; });
    const E = esprit(opt, 9), sol = appuis(objet, opt), R = .9, ASSIS = 0, PAS = 1, TAPI = 2, DEBOUT = 3;
    const s = { x: 0, z: 0, cap: (hache(4, E.g) - .5) * .9, m: 0, pas: hache(5, E.g) * 9, mode: E.fond === REPOS ? ASSIS : PAS, as: { x: 0, v: 0 }, ta: { x: 0, v: 0 }, lacet: { x: 0, v: 0 }, tang: 0, or0: 0, or1: 0, orT: 1.5, ph: hache(6, E.g) * TAU };
    if (s.mode === ASSIS) s.as.x = 1;
    // a : assise, de 0 à 1 ; b : tapi, de 0 à 1. Les épaules restent au-dessus des pattes avant, la croupe descend.
    function poser(a, b, lacet, tang) {
      const k = 1 - .46 * b; av.scale.y = k; ar.scale.y = Math.max(.35, k * (1 - .62 * a)); ar.visible = a < .62; assis.visible = !ar.visible;
      tronc.position.y = PIV.y - .225 * b; tronc.rotation.x = -.74 * a + .04 * b;
      if (assis.visible) { const q = smooth(.62, 1, a); assis.scale.set(1, mix(1.2, 1, q), 1); assis.position.set(0, 0, mix(-.03, .03, q)); }
      tete.position.set(0, .665 - .31 * b + .055 * a, .455 + .03 * b - .1 * a); tete.rotation.set(tang + .1 * b, lacet, 0, 'YXZ');
    }
    function maj(t, dt, survol, ctx) {
      dt = Math.min(dt, .1); penser(E, t, dt, survol, ctx); sol.caler();
      if (RM()) {
        pente(sol, 0, 0, 0, .3); corps.position.set(0, PEN.y, 0); corps.rotation.set(clamp(PEN.tang * .7, -.3, .3), 0, 0, 'YXZ'); PU.set(0, 0, 0);
        poser(E.obs ? 0 : 1, 0, E.obs ? clamp(ecart(capAlerte(E, 0, 0, .6)), -1.2, 1.2) : .35, .04); for (let i = 0; i < 2; i++) oreilles[i].rotation.set(0, 0, -.12); return;
      }
      const V = E.voy; if (V) { if (basculer(E, dt, 1.5, 3.5, 7, 14)) s.mode = E.fond === REPOS ? (tir(E) < .5 ? ASSIS : DEBOUT) : PAS; } else
      if (basculer(E, dt, 6, 14, 3, 6)) { const q = tir(E); s.mode = E.fond === REPOS ? ASSIS : q < .55 ? PAS : q < .8 ? TAPI : DEBOUT; }
      const haut = Math.max(E.al, E.rc), viens = !V && approche(E) && Math.hypot(s.x, s.z) > .15;
      const capC = V ? V.cap : s.bute > 0 ? Math.atan2(-s.x, -s.z) : capErrance(E, s.x, s.z, s.cap, R, .05), ec = Math.abs(ecart(capC - s.cap));
      // assis ou tapi, il se relève avant de repartir
      const veut = viens || !(E.ev === 1 || V && V.attend) && s.mode === PAS, leve = smooth(.35, .08, Math.max(s.as.x, s.ta.x)), envie = (veut ? 1 : 0) * leve;
      if (envie > .05) s.cap = virer(s.cap, capC, dt, V ? 1.5 : .9).cap;
      s.m = vers(s.m, envie * (1 - E.al) * smooth(1, .35, ec), dt, 3);
      if (V) V.v = V.vit * s.m; else pasLibre(objet, opt, s, .22 * s.m * dt, dt);
      const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; }
      const AMP = .17; s.pas += V ? dt * V.v / AMP : dt * (.22 / .08 * s.m); PU.set(s.pas, (V ? AMP : .08) * s.m, 0);
      ressort(s.as, !veut && haut < .15 && s.mode === ASSIS && s.m < .1 ? 1 : 0, dt, haut > .15 ? 7 : 3.4); ressort(s.ta, !veut && haut < .15 && s.mode === TAPI && s.m < .1 ? 1 : 0, dt, 5);
      const a = clamp(s.as.x, 0, 1), b = clamp(s.ta.x, 0, 1);
      // regard : lent et large quand il est assis, fixe quand il est tapi
      const lacetC = haut > .15 ? clamp(ecart(capAlerte(E, s.x, s.z, s.cap + .6) - s.cap), -1.25, 1.25) : s.mode === TAPI ? 0 : s.mode === PAS ? 0 : Math.round(br(E, .2, 7) * 2.3) * .42;
      ressort(s.lacet, lacetC, dt, haut > .15 ? 8 : 3.6); poser(a, b, s.lacet.x, .05 + Math.sin(s.pas * 2) * .025 * s.m);
      s.orT -= dt * (1 + E.pluie * 2); if (s.orT <= 0) { if (tir(E) < .5) s.or0 = 1; else s.or1 = 1; s.orT = entre(E, 1.2, 4.5); }
      s.or0 = Math.max(0, s.or0 - dt * 6); s.or1 = Math.max(0, s.or1 - dt * 6);
      for (let i = 0; i < 2; i++) oreilles[i].rotation.set(-.3 * b - E.pluie * .3 * (1 - haut), (i ? 1 : -1) * s.lacet.x * .2, -.14 - .22 * b - Math.sin((i ? s.or1 : s.or0) * PI) * .4);
      pente(sol, s.x, s.z, s.cap, .3); s.tang = vers(s.tang, clamp(PEN.tang * .7, V ? -.6 : -.3, V ? .6 : .3), dt, 5);
      const sw = Math.sin(s.pas), res = Math.sin(t * 1.5 + s.ph) * .003; tronc.position.y += res;
      corps.position.set(s.x, PEN.y + Math.abs(sw) * .008 * s.m, s.z); corps.rotation.set(s.tang, s.cap, sw * .018 * s.m, 'YXZ');
    }
    return { objet, corps, rayonClic: .7, maj, materiaux: [m.mCorps, m.mPattes], E, pret: () => s.as.x < .1 && s.ta.x < .1, depart() { s.x = s.z = 0; E.fond = ACTIF; s.mode = PAS; E.tF = 7; }, arrivee() { sol.caler(); s.x = s.z = 0; E.fond = REPOS; s.mode = ASSIS; E.tF = 8; } };
  };

  // ---------- interface ----------
  window.SylveFaune = {
    // repères pour le socle : où poser l'origine, et jusqu'où l'animal s'en écarte
    especes: {
      machaon: { appui: 'sol', rayon: 1.6, hauteur: 1.4 }, bourdon: { appui: 'sol', rayon: 1, hauteur: .75 },
      libellule: { appui: 'eau', rayon: 1.6, hauteur: .85 }, grenouille: { appui: 'eau ou berge', rayon: .35, hauteur: .2 },
      herisson: { appui: 'sol', rayon: .9, hauteur: .32 }, mesange: { appui: 'perchoir', rayon: .8, hauteur: .3 },
      chevreuil: { appui: 'sol', rayon: .7, hauteur: 1.4 }, lynx: { appui: 'sol', rayon: .7, hauteur: .8 }, avocette: { appui: 'vase', rayon: .8, hauteur: .7 }
    },
    variantes: Object.keys(VARIANTES),
    init(three, o) { T = three || window.THREE; Q = o && o.qualite != null ? o.qualite : 2; RMF = !!(o && o.mouvementReduit); for (const k in cache) delete cache[k]; _poil = _aileClaire = _aileMachaon = null; },
    // creer(id, opt) -> { objet, corps, rayonClic, materiaux, maj(t, dt, survol, contexte), evenement(nom, valeur), etat() }.
    // opt (facultatif) : { hauteurSol(x, z), graine, cibles } ; contexte (facultatif) : { nuit, pluie } de 0 à 1.
    // Le détail est dans docs/moteur.md, « Contrat de la faune ».
    creer(id, opt) {
      if (!T) this.init(window.THREE, {});
      const v = VARIANTES[id]; if (!FABRIQUES[v ? v.base : id]) return null;
      let a; VAR = v ? Object.assign({ id }, v) : null;
      try { a = FABRIQUES[v ? v.base : id](opt || null); } finally { VAR = null; }
      if (v && v.ech) a.objet.scale.setScalar(v.ech);
      a.objet.name = 'faune:' + id; a.objet.userData.animal = id;
      const E = a.E, F = { pret: a.pret, depart: a.depart, arrivee: a.arrivee }; delete a.E; delete a.pret; delete a.depart; delete a.arrivee;
      // voyages (mobilite.js) : l'objet est ramené sous le corps au départ, et le corps garde sa hauteur à l'arrivée ; rien ne saute.
      a.pret = () => E.ev !== 1 && !E.alA && F.pret();
      a.partir = voy => {
        const o = a.objet, L = a.corps.position, c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y), sc = o.scale.x;
        o.position.set(o.position.x + (L.x * c + L.z * s) * sc, o.position.y + L.y * sc, o.position.z + (-L.x * s + L.z * c) * sc); L.set(0, 0, 0); E.voy = voy; F.depart();
      };
      a.arriver = y => { const o = a.objet, sc = o.scale.x, dy = sc > 1e-3 ? (o.position.y - y) / sc : 0; o.position.y = y; E.voy = null; F.arrivee(dy); };
      a.evenement = (nom, valeur) => signaler(E, a.objet, nom, valeur);
      a.etat = () => NOMS[E.etat];
      a.maj(0, 0, 0);
      return a;
    }
  };
})();
