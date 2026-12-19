// Sylve : les scènes 3D (three.js r128, sans module).
// Un « monde » = l'île complète ('ile') ou la scène d'un biome ('mare', 'foret'…).
// Expose window.SylveScene.
(function () {
  'use strict';
  const T = window.THREE, D = window.SYLVE;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let RM = mq.matches;
  if (mq.addEventListener) mq.addEventListener('change', e => { RM = e.matches; });

  // ---------- outils ----------
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const rr = (a, b) => a + (b - a) * rnd();
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeBack = t => { const c = 1.9; return 1 + (c + 1) * ((t - 1) ** 3) + c * ((t - 1) ** 2); };
  const n2 = (x, z) => Math.sin(x * .7 + Math.sin(z * .5) * 1.3) * .5 + Math.sin(z * .9 + x * .3) * .35 + Math.sin((x + z) * 1.7) * .12;
  const lin = h => new T.Color(h).convertSRGBToLinear();
  const M = (hex, o) => new T.MeshStandardMaterial(Object.assign({ color: lin(hex), flatShading: true, roughness: .88, metalness: 0 }, o || {}));
  const BIO = {};
  D.plantes.concat(D.animaux).forEach(o => { BIO[o.id] = o.biome; });

  // ---------- géographie (dépend du monde courant) ----------
  const FAR = { x: 999, z: 999 }, FARL = [[999, 999], [1000, 1000]];
  function geoFor(mode) {
    if (mode === 'ile') return {
      mode, W: 15, DP: 11, RAD: 3.5, MT: { x: 9.2, z: -5.6 }, POND: { x: -1.5, z: 5.2 }, PEAT: { x: 10.4, z: 6.2 },
      STREAM: [[8.6, -3.2], [7.4, -1.2], [6.3, 1], [4.6, 2.8], [2.4, 4.1], [.8, 4.9]],
      PATH: [[-13, 8.6], [-9.5, 6.2], [-6.6, 3.3], [-4.7, .7], [-3.7, -1.3], [-2.2, -3.6]],
      rows: [0], hx0: -13, hx1: 1.5, walk: [-12, -1.5], clear: { x: 3.4, z: -7.9 }, peatAll: false, pond: true, stream: true, home: 34
    };
    const g = { mode, W: 9, DP: 9, RAD: 9, MT: FAR, POND: FAR, PEAT: FAR, STREAM: FARL, PATH: FARL, rows: [0], hx0: -8, hx1: 8, walk: [-6.5, 6], clear: { x: 1.8, z: 2.6 }, peatAll: false, pond: false, stream: false, home: 21 };
    if (mode === 'montagne') { g.MT = { x: 0, z: -.6 }; g.home = 24; }
    if (mode === 'mare') { g.POND = { x: 0, z: .4 }; g.pond = true; }
    if (mode === 'ripisylve') { g.STREAM = [[-7.3, -4], [-4.5, -2.4], [-1.5, -.6], [2, 1.2], [4.8, 3], [7.3, 4.1]]; g.stream = true; }
    if (mode === 'tourbiere') g.peatAll = true;
    if (mode === 'bocage') { g.rows = [-4.3, 0, 4.3]; g.hx0 = -8.6; g.hx1 = 8.6; }
    return g;
  }
  let GEO, W, DP, RAD, MT, POND, PEAT, STREAM, PATH;
  const WATER_Y = -.38;
  const applyGeo = g => { GEO = g; ({ W, DP, RAD, MT, POND, PEAT, STREAM, PATH } = g); };
  const hedgeZ = x => (GEO.mode === 'ile' ? .6 : 0) + Math.sin(x * .45) * (GEO.mode === 'ile' ? .7 : .5);

  function sdBox(x, z) {
    const qx = Math.abs(x) - (W - RAD), qz = Math.abs(z) - (DP - RAD);
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RAD;
  }
  function dSeg(px, pz, a, b) {
    const vx = b[0] - a[0], vz = b[1] - a[1];
    const t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(px - a[0] - vx * t, pz - a[1] - vz * t);
  }
  const dLine = (L, x, z) => { let m = 1e9; for (let i = 0; i < L.length - 1; i++) m = Math.min(m, dSeg(x, z, L[i], L[i + 1])); return m; };
  const dPond = (x, z) => Math.hypot((x - POND.x) / 1.25, z - POND.z);

  function height(x, z, noMt) {
    let h = n2(x * .35, z * .35) * .32;
    const dm = Math.hypot(x - MT.x, z - MT.z);
    if (!noMt) {
      h += (GEO.mode === 'ile' ? 6 : 6.6) * Math.exp(-dm * dm / 18);
      if (dm < 5) h += (n2(x * 1.4 + 3, z * 1.4) * .55 + n2(x * 3.1, z * 2.9) * .25) * (1 - dm / 5);
    }
    h -= 1.15 * (1 - smooth(1.8, 3.4, dPond(x, z)));
    h -= .5 * (1 - smooth(.3, 1, dLine(STREAM, x, z)));
    const pk = GEO.peatAll ? 1 : 1 - smooth(2.4, 3.6, Math.hypot(x - PEAT.x, z - PEAT.z));
    h = h * (1 - pk) + (-.1 + n2(x * 2, z * 2) * .05) * pk;
    return h * smooth(0, 1.6, -sdBox(x, z));
  }

  const mtDelta = (x, z) => GEO.mode === 'ile' ? height(x, z) - height(x, z, true) : 0;
  function biomeAt(x, z) {
    if (GEO.mode !== 'ile') return GEO.mode;
    if (Math.hypot(x - MT.x, z - MT.z) < 4.6) return 'montagne';
    if (Math.hypot(x - PEAT.x, z - PEAT.z) < 3.4) return 'tourbiere';
    if (dPond(x, z) < 3.7) return 'mare';
    if (dLine(STREAM, x, z) < 1.8) return 'ripisylve';
    if (x < 2 && x > -13.8 && Math.abs(z - hedgeZ(x)) < .9) return 'bocage';
    if (x > 1.2 && z < .5) return 'foret';
    if (x > -7.5 && z < 0) return 'prairie';
    if (x > 3 && z >= 0) return 'prairie';
    return 'friche';
  }

  const PAL = {
    friche: ['#d2bf74', '#b8c05f'], prairie: ['#7fd055', '#9ddb5c'], mare: ['#62bd5a', '#6fc55e'],
    bocage: ['#6dc451', '#62b84b'], foret: ['#4f9f45', '#5aab48'], ripisylve: ['#63bd5b', '#58b056'],
    tourbiere: ['#98a84a', '#a86656'], path: '#ddc48e', under: '#3c8b74', sand: '#d6c08c',
    pelouse: '#8fc25a', rock: ['#8f877c', '#a0978a'], snow: '#f7f4ee', low: '#71b857'
  };
  const CC = {};
  const col = h => CC[h] || (CC[h] = lin(h));

  function colAt(x, z, h) {
    const jx = x + n2(z * 1.7, x * 1.7) * .45, jz = z + n2(x * 1.9 + 5, z * 1.9) * .45;
    const b = biomeAt(jx, jz), alt = n2(x * 2.3, z * 2.1) > (b === 'tourbiere' ? .5 : .25);
    let c;
    if (b === 'montagne') c = h > 4.4 + n2(x * 3, z * 3) * .3 ? PAL.snow : h > 2.5 ? PAL.rock[alt ? 1 : 0] : h > 1.2 ? PAL.pelouse : PAL.low;
    else c = PAL[b][alt ? 1 : 0];
    if (b === 'tourbiere' && n2(x * 3.1, z * 2.7) > .45) c = '#b8c55a';
    if (dLine(PATH, x, z) < .45 + n2(x * 4, z * 4) * .08) c = PAL.path;
    if (h < WATER_Y - .04) c = PAL.under; else if (h < WATER_Y + .07 && dPond(x, z) < 3.9) c = PAL.sand;
    const k = 1 + n2(x * 3.3, z * 3.1) * .05;
    return col(c).clone().multiplyScalar(k);
  }

  // ---------- état partagé et état du monde courant ----------
  let renderer, scene, camera, controls, sun, hemi, amb, cb = {}, clouds = [];
  const worlds = {}, extra = {};
  let R = null;
  let world, pick, herbs, groups, animals, species, solids, ripples, sparks, fogs, bvis, taken, streamCurve, pollen, hoverRing, selRing, sel, introT;
  let flight = null, night = false, insetPx = 0, insetCur = 0;
  let frameN = 0, lastHit = 0, veiled = false, quality = 2, perfT = 0, perfN = 0, perfS = 0;
  const homeDir = new T.Vector3(.5, .62, .78).normalize();

  function useWorld(r) {
    R = r;
    ({ world, pick, herbs, groups, animals, species, solids, ripples, sparks, fogs, bvis, taken } = r);
    streamCurve = r.streamCurve; pollen = r.pollen; hoverRing = r.hoverRing; selRing = r.selRing; sel = r.sel; introT = r.introT;
    applyGeo(r.geo);
  }
  function saveWorld() { if (!R) return; Object.assign(R, { streamCurve, pollen, hoverRing, selRing, sel, introT }); }

  const spOf = (id, kind) => species[id] || (species[id] = { id, kind, bio: BIO[id], mats: [], cache: {}, groups: [], herb: null, glow: 0, glowT: 0, count: 0, pos: [] });
  function SM(s, hex, o) { const k = hex + (o ? JSON.stringify(o) : ''); if (!s.cache[k]) { const m = M(hex, o); s.cache[k] = m; s.mats.push(m); } return s.cache[k]; }
  const mesh = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; return o; };

  const G = {
    ico: new T.IcosahedronGeometry(1, 0), ico1: new T.IcosahedronGeometry(1, 1),
    cyl: new T.CylinderGeometry(1, 1, 1, 6), cone: new T.ConeGeometry(1, 1, 6), cone4: new T.ConeGeometry(1, 1, 4),
    sph: new T.SphereGeometry(1, 7, 5), disc: new T.CylinderGeometry(1, 1, 1, 10), box: new T.BoxGeometry(1, 1, 1)
  };
  const GC = new Map();
  const geo = (g, sx, sy, sz, tx, ty, tz, rx) => {
    const k = g.uuid + '|' + [sx, sy, sz, tx || 0, ty || 0, tz || 0, rx || 0].map(v => +(+v).toFixed(3)).join(',');
    let c = GC.get(k); if (c) return c;
    c = g.clone(); GC.set(k, c); c.scale(sx, sy, sz); if (rx) c.rotateX(rx); c.translate(tx || 0, ty || 0, tz || 0); return c; };

  // ---------- terrain ----------
  function buildTerrain() {
    const NX = GEO.mode === 'ile' ? 150 : 112, NZ = GEO.mode === 'ile' ? 110 : 112, sx = 2 * W / NX, sz = 2 * DP / NZ;
    const V = [];
    for (let i = 0; i <= NX; i++) {
      V[i] = [];
      for (let j = 0; j <= NZ; j++) {
        let x = -W + i * sx, z = -DP + j * sz;
        const sd = sdBox(x, z);
        if (sd > 0) {
          const e = .01, gx = (sdBox(x + e, z) - sdBox(x - e, z)) / (2 * e), gz = (sdBox(x, z + e) - sdBox(x, z - e)) / (2 * e);
          x -= gx * sd; z -= gz * sd;
        }
        const h = sd > 0 ? 0 : height(x, z);
        const d = sd > 0 || GEO.mode !== 'ile' ? 0 : h - height(x, z, true);
        V[i][j] = { x, z, h, c: colAt(x, z, h), c0: d ? colAt(x, z, h - d) : null, in: sd < 0, d };
      }
    }
    const P = [], C = [], DL = [], C0 = [];
    const push = v => { P.push(v.x, v.h, v.z); C.push(v.c.r, v.c.g, v.c.b); DL.push(v.d); const c0 = v.c0 || v.c; C0.push(c0.r, c0.g, c0.b); };
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const a = V[i][j], b = V[i + 1][j], c = V[i][j + 1], d = V[i + 1][j + 1];
      if (a.in || c.in || b.in) { push(a); push(c); push(b); }
      if (b.in || c.in || d.in) { push(b); push(c); push(d); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 }));
    m.receiveShadow = true; m.userData.biome = true;
    world.add(m); solids.push(m);
    if (GEO.mode === 'ile') { const pa = g.attributes.position; R.terr = { pa, ca: g.attributes.color, c1: Float32Array.from(C), c0: Float32Array.from(C0), y1: Float32Array.from({ length: pa.count }, (_, i) => pa.getY(i)), del: Float32Array.from(DL) }; }
  }

  function buildSkirt() {
    const shp = new T.Shape(), w = W, d = DP, r = RAD;
    shp.moveTo(-w + r, -d); shp.lineTo(w - r + .0001, -d); shp.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
    shp.lineTo(w, d - r + .0001); shp.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
    shp.lineTo(-w + r - .0001, d); shp.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
    shp.lineTo(-w, -d + r - .0001); shp.absarc(-w + r, -d + r, r, Math.PI, 1.5 * Math.PI, false);
    const bp = shp.getSpacedPoints(240); bp.pop();
    const bands = [[0, -.26, '#5fae46'], [-.26, -1.3, '#7d5033'], [-1.3, -2.5, '#97683f'], [-2.5, -3.6, '#878078']];
    const P = [], C = [];
    const at = (k, y, j) => {
      const p = bp[(k + bp.length) % bp.length], q = Math.hypot(p.x, p.y) || 1;
      const inset = -y * .13 + (y < -.3 ? n2(k * .37, j) * .07 : 0);
      return [p.x - p.x / q * inset, y, p.y - p.y / q * inset];
    };
    bands.forEach(([y0, y1, hex], j) => {
      const c = col(hex);
      for (let k = 0; k < bp.length; k++) {
        const a = at(k, y0, j), b = at(k + 1, y0, j), e = at(k, y1, j + .5), f = at(k + 1, y1, j + .5);
        const v = 1 + n2(k * .5, j * 3) * .06;
        for (const p of [a, e, b, b, e, f]) { P.push(...p); C.push(c.r * v, c.g * v, c.b * v); }
      }
    });
    const rc = col('#6f6a63');
    for (let k = 0; k < bp.length; k++) {
      const a = at(k, -3.6, 3.5), b = at(k + 1, -3.6, 3.5);
      for (const p of [[0, -4.4, 0], b, a]) { P.push(...p); C.push(rc.r, rc.g, rc.b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: T.DoubleSide }));
    m.receiveShadow = true; world.add(m);
    const rootM = M('#6a4529'), rockM = M('#7d776f'), sc = W / 15;
    for (let i = 0; i < 22; i++) {
      const p = bp[Math.floor(rnd() * bp.length)], q = Math.hypot(p.x, p.y), L = rr(.5, 1.4), y = rr(-.35, -1.1);
      const o = mesh(geo(G.cyl, .03, L, .03), rootM, p.x + p.x / q * .05, y - L / 2, p.y + p.y / q * .05);
      o.rotation.z = rr(-.2, .2); world.add(o);
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd() * 6.28, rad = rr(0, 1) * 9 * sc, h = rr(1, 3.2);
      const o = mesh(G.cone, rockM, Math.cos(a) * rad * 1.2, -4 - h / 2, Math.sin(a) * rad * .8);
      o.scale.set(rr(.8, 2), h, rr(.8, 2)); o.rotation.x = Math.PI; world.add(o);
    }
  }

  // ---------- eau ----------
  function buildWater() {
    const waterM = new T.MeshStandardMaterial({ color: lin('#46b6e2'), transparent: true, opacity: .82, roughness: .12, metalness: .05 });
    if (GEO.pond) {
      const pond = new T.Mesh(new T.CircleGeometry(3.45, 56), waterM);
      pond.rotation.x = -Math.PI / 2; pond.scale.set(1.25, 1, 1); pond.position.set(POND.x, WATER_Y, POND.z);
      pond.userData.biome = true; pond.receiveShadow = true; world.add(pond); solids.push(pond); R.pond = pond;
      const rm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false });
      for (let i = 0; i < 4; i++) {
        const r = new T.Mesh(new T.RingGeometry(.86, 1, 32), rm.clone()); r.rotation.x = -Math.PI / 2;
        r.userData.t = i * .9; world.add(r); ripples.push(r);
      }
    }
    if (GEO.stream) {
      const c0 = new T.CatmullRomCurve3(STREAM.map(([x, z]) => new T.Vector3(x, 0, z)));
      const sp = c0.getSpacedPoints(90), P = [], I = [], SD = [];
      sp.forEach((p, i) => {
        const t = c0.getTangentAt(i / (sp.length - 1)), nx = -t.z, nz = t.x, w = .32 + i / sp.length * .18;
        const y = Math.max(height(p.x, p.z) + .17, WATER_Y + .01), d = y - Math.max(height(p.x, p.z, true) + .17, WATER_Y + .01);
        p.y = y;
        P.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w); SD.push(d, d);
        if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      const st = new T.Mesh(g, waterM.clone()); st.material.side = T.DoubleSide; st.userData.biome = true; world.add(st); solids.push(st);
      R.stream = { mesh: st, pa: g.attributes.position, y1: Float32Array.from(P.filter((_, i) => i % 3 === 1)), del: Float32Array.from(SD), n: I.length };
      streamCurve = new T.CatmullRomCurve3(sp.map(p => p.clone()));
      const sm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 });
      for (let i = 0; i < 16; i++) { const s = new T.Mesh(G.sph, sm); s.scale.setScalar(.04); s.userData.u = i / 16; world.add(s); sparks.push(s); }
      if (GEO.mode === 'ile') {
        const rk = M('#9b968b');
        for (let i = 0; i < 5; i++) { const o = mesh(G.ico, rk, 8.6 + rr(-.6, .6), height(8.6, -3.2) + .1, -3.4 + rr(-.6, .4)); o.scale.set(rr(.2, .45), rr(.15, .35), rr(.2, .4)); world.add(o); R.mtObjs.push({ o, y1: o.position.y, del: mtDelta(o.position.x, o.position.z) }); }
      }
    }
  }

  // ---------- placement ----------
  function spot(biome, test, minD) {
    for (let k = 0; k < 900; k++) {
      const x = rr(-W + .8, W - .8), z = rr(-DP + .8, DP - .8);
      if (sdBox(x, z) > -.7 || biomeAt(x, z) !== biome) continue;
      if (dLine(PATH, x, z) < .6) continue;
      const h = height(x, z);
      if (test ? !test(x, z, h) : h < WATER_Y + .1) continue;
      if (minD && taken.some(t => Math.hypot(t[0] - x, t[1] - z) < minD + t[2])) continue;
      if (minD) taken.push([x, z, minD * .5]);
      return { x, y: h, z };
    }
    return null;
  }
  const spots = (biome, n, test, minD) => { const a = []; for (let i = 0; i < n; i++) { const p = spot(biome, test, minD); if (p) a.push(p); } return a; };

  function herb(id, parts, pts, opt) {
    opt = opt || {};
    if (!pts.length) return;
    const s = spOf(id, 'plante'), n = pts.length, cap = n + 80; s.count += n;
    const base = pts.map(p => mkBase(p, opt.s));
    const meshes = parts.map(([g, hex, o]) => {
      const im = new T.InstancedMesh(g, SM(s, hex, o), cap); im.count = n;
      im.castShadow = !opt.flat; im.receiveShadow = true; im.userData.sp = s;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage); world.add(im); pick.push(im); return im;
    });
    const H = { meshes, base, cap, sc: opt.s, bio: s.bio, hv: new Float32Array(cap), hvv: new Float32Array(cap), hover: -1, sway: opt.sway == null ? 1 : opt.sway };
    meshes.forEach(im => { im.userData.H = H; });
    herbs.push(H); s.herb = H; (s.herbList = s.herbList || []).push(H); base.forEach(b => s.pos.push(b));
  }

  let building = false;
  const birth = d => building ? 1.1 + d * .045 : introT;
  const mkBase = (p, sc) => { const d = Math.hypot(p.x, p.z); return { x: p.x, y: p.y, z: p.z, yaw: rnd() * 6.283, sc: (sc || 1) * (.8 + rnd() * .45), ph: rnd() * 6.283, d, bt: birth(d) }; };
  function addGroup(id, kind, g, p, opt) {
    opt = opt || {};
    const s = spOf(id, kind);
    g.position.set(p.x, p.y, p.z); g.rotation.y = opt.yaw != null ? opt.yaw : rnd() * 6.28;
    g.userData = { sp: s, hv: 0, hvv: 0, sc: opt.sc || 1, ph: rnd() * 6.28, d: Math.hypot(p.x, p.z), bt: birth(Math.hypot(p.x, p.z)), sway: opt.sway == null ? 1 : opt.sway, upd: opt.upd };
    g.traverse(o => { if (o.isMesh) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius > .12; o.receiveShadow = true; } });
    world.add(g); pick.push(g); s.groups.push(g); s.count++; s.pos.push(g.position);
    (kind === 'animal' ? animals : groups).push(g);
    return g;
  }

  // Fusionne les pièces d'un modèle qui partagent un matériau : un arbuste passe d'une vingtaine d'appels de dessin à deux.
  function mergeParts(g) {
    const byMat = new Map();
    g.children.slice().forEach(o => { if (!o.isMesh) return; o.updateMatrix(); (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(o); });
    byMat.forEach((list, mat) => {
      if (list.length < 2) return;
      let n = 0; const parts = list.map(o => { const gg = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); n += gg.attributes.position.count; return gg; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let k = 0;
      parts.forEach(gg => { pos.set(gg.attributes.position.array, k * 3); if (gg.attributes.normal) nor.set(gg.attributes.normal.array, k * 3); k += gg.attributes.position.count; gg.dispose(); });
      const m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(pos, 3)); m.setAttribute('normal', new T.BufferAttribute(nor, 3)); m.computeBoundingSphere(); m.userData.merged = true;
      list.forEach(o => g.remove(o)); g.add(mesh(m, mat));
    });
    return g;
  }

  // ---------- modèles de plantes ----------
  function tree(id, p) {
    const s = spOf(id, 'plante'), g = new T.Group();
    const add = (gg, hex, x, y, z) => { const o = mesh(gg, SM(s, hex), x, y, z); g.add(o); return o; };
    if (id === 'chene') {
      add(geo(G.cyl, .17, 1.4, .24), '#6b4a2f', 0, .7, 0);
      [[0, 2.05, 0, .95, '#3f8f3f'], [.6, 1.8, .2, .72, '#4e9d43'], [-.55, 1.85, -.15, .75, '#468f3d'], [.05, 2.5, -.35, .6, '#55a647'], [-.15, 1.75, .6, .62, '#3f8f3f']]
        .forEach(([x, y, z, r, c]) => add(geo(G.ico, r, r * .9, r), c, x, y, z));
    } else if (id === 'hetre') {
      add(geo(G.cyl, .13, 1.7, .19), '#8c8579', 0, .85, 0);
      [[0, 2.3, 0, .8, '#6aae36'], [.4, 1.9, .2, .6, '#5d9f30'], [-.35, 2.0, -.2, .62, '#74b83c'], [0, 2.85, 0, .5, '#65a834']]
        .forEach(([x, y, z, r, c]) => add(geo(G.ico, r, r * 1.15, r), c, x, y, z));
    } else if (id === 'sapin') {
      add(geo(G.cyl, .1, .6, .13), '#5a3e2b', 0, .3, 0);
      [[.95, 1.1, .75], [.75, 1, 1.35], [.55, .9, 1.9], [.33, .8, 2.4]].forEach(([r, h, y], i) => add(geo(G.cone, r, h, r), i % 2 ? '#2f6e4c' : '#2a6545', 0, y, 0));
    } else if (id === 'saule') {
      const t = add(geo(G.cyl, .15, 1.3, .22), '#7a6a50', 0, .65, 0); t.rotation.z = .12;
      add(geo(G.ico, 1.25, .78, 1.2), '#7fb553', .1, 1.75, 0);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, o = add(geo(G.cone, .16, .9, .16), i % 2 ? '#6fa548' : '#7cb04f', Math.cos(a) * .95, 1.25, Math.sin(a) * .95); o.rotation.x = Math.PI; }
    } else if (id === 'aulne') {
      add(geo(G.cyl, .12, 1.3, .17), '#4f4238', 0, .65, 0);
      add(geo(G.ico, .7, 1.1, .7), '#3f7d3a', 0, 2, 0); add(geo(G.ico, .5, .7, .5), '#4a8b40', .2, 2.7, .1);
    } else if (id === 'peuplier') {
      add(geo(G.cyl, .12, 1.4, .17), '#8a8275', 0, .7, 0);
      add(geo(G.ico, .55, 1.6, .55), '#6fae4a', 0, 2.5, 0); add(geo(G.ico, .45, 1.1, .45), '#7cbb50', .1, 3.5, 0);
    }
    return addGroup(id, 'plante', mergeParts(g), p, { sc: rr(.85, 1.15), sway: 1 });
  }

  function shrub(id, p) {
    const s = spOf(id, 'plante'), g = new T.Group();
    const add = (gg, hex, x, y, z) => { const o = mesh(gg, SM(s, hex), x, y, z); g.add(o); return o; };
    const pal = { aubepine: ['#5c9e3e', '#fff6ea'], noisetier: ['#79b04a', '#d9c24a'], sureau: ['#4f8f3a', '#f4ecc8'], prunellier: ['#3f6f34', '#3b3f73'], myrtille: ['#4c7f3a', '#3d4f9c'] }[id];
    const big = id !== 'myrtille', R0 = big ? .55 : .26;
    [[0, R0 * .9, 0, R0], [R0 * .8, R0 * .75, .1, R0 * .8], [-R0 * .75, R0 * .8, -.1, R0 * .82], [.1, R0 * 1.5, -.15, R0 * .7]].forEach(([x, y, z, r]) => add(geo(G.ico, r, r * .9, r), pal[0], x, y, z));
    const n = big ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28, b = rr(.2, 1.3), r = R0 * 1.25;
      const x = Math.cos(a) * Math.sin(b) * r, y = R0 + Math.cos(b) * r * .9, z = Math.sin(a) * Math.sin(b) * r;
      if (id === 'noisetier') { const o = add(geo(G.cyl, .03, .2, .03), pal[1], x, y - .1, z); o.rotation.z = .2; }
      else if (id === 'sureau') add(geo(G.disc, .16, .04, .16), pal[1], x, y + .02, z);
      else add(geo(G.sph, .06, .06, .06), pal[1], x, y, z);
    }
    return addGroup(id, 'plante', mergeParts(g), p, { sc: rr(.85, 1.15), sway: .5 });
  }

  const rep = (f, n) => { const a = []; for (let i = 0; i < n; i++) { const p = f(); if (p) a.push(p); } return a; };
  function buildPlants() {
    const isle = GEO.mode === 'ile', F = isle ? 1 : 2.3, N = n => Math.round(n * F), has = b => isle || GEO.mode === b;
    const PL = R.place, AD = R.adders;
    const hb = (id, parts, n, placer, opt) => { PL[id] = placer; herb(id, parts, rep(placer, n), opt); };
    const big = (id, n, placer, make) => { PL[id] = placer; AD[id] = make; rep(placer, n).forEach(make); };
    if (has('friche')) {
      const f = () => spot('friche');
      hb('polytric', [[geo(G.ico, .26, .09, .26, 0, .04), '#4e8f2e'], [geo(G.cone4, .02, .09, .02, .05, .15, 0), '#c98a3a']], N(26), f, { flat: 1, sway: 0 });
      hb('trefle', [[geo(G.ico, .16, .06, .16, 0, .05), '#4aa83f'], [geo(G.sph, .055, .055, .055, .04, .13, .02), '#f6f1e6']], N(22), f, { sway: .3 });
      hb('pissenlit', [[geo(G.ico, .15, .04, .15, 0, .03), '#4f9a35'], [geo(G.cyl, .01, .3, .01, 0, .16), '#6f9a3a'], [geo(G.sph, .075, .06, .075, 0, .32), '#ffcc1f']], N(22), f);
      hb('ortie', [[geo(G.cone, .11, .62, .11, 0, .31), '#2f6e2a'], [geo(G.cone, .08, .4, .08, .12, .2, .05), '#3a7a31']], N(16), f);
    }
    if (has('prairie')) {
      const f = () => spot('prairie');
      hb('dactyle', [[geo(G.cone4, .1, .55, .1, 0, .27), '#73b23a'], [geo(G.cone4, .045, .16, .045, .02, .62), '#b9a95a']], N(26), f);
      hb('luzerne', [[geo(G.ico, .17, .2, .17, 0, .16), '#4f9c3c'], [geo(G.sph, .06, .07, .06, 0, .38), '#7b62c9']], N(18), f);
      hb('sauge', [[geo(G.ico, .13, .05, .13, 0, .04), '#5c8f3e'], [geo(G.cone, .05, .34, .05, 0, .3), '#6b4fd0']], N(20), f);
      hb('marguerite', [[geo(G.cyl, .012, .38, .012, 0, .19), '#4f8f35'], [geo(G.disc, .1, .02, .1, 0, .39), '#ffffff'], [geo(G.disc, .04, .035, .04, 0, .4), '#f7c531']], N(24), f);
      hb('coquelicot', [[geo(G.cyl, .012, .42, .012, 0, .21), '#4f8f35'], [geo(G.cone, .1, .1, .1, 0, .45, 0, Math.PI), '#e8392a'], [geo(G.sph, .025, .02, .025, 0, .47), '#2a1d1d']], N(26), f);
    }
    if (has('mare')) {
      const bank = (lo, hi) => () => spot('mare', (x, z) => { const d = dPond(x, z); return d > lo && d < hi; });
      hb('roseau', [[geo(G.cone4, .04, 1.4, .04, 0, .7), '#9cbf4a'], [geo(G.cone4, .035, 1.1, .035, .1, .55, .05), '#8fb444'], [geo(G.cone, .07, .26, .07, 0, 1.45), '#a5835a']], N(22), bank(2.3, 3.4));
      hb('massette', [[geo(G.cyl, .018, 1.2, .018, 0, .6), '#6e9a3a'], [geo(G.cyl, .06, .28, .06, 0, 1.05), '#6b4226'], [geo(G.cone4, .05, .9, .05, .08, .45), '#7ca63f']], N(14), bank(2.4, 3.3));
      hb('iris', [[geo(G.cone4, .05, .72, .03, 0, .36), '#4f9a3c'], [geo(G.cone4, .05, .6, .03, .07, .3, .03), '#5aa344'], [geo(G.ico, .09, .07, .09, .02, .66), '#f4c419']], N(14), bank(2.6, 3.6));
      const pad = () => { const p = spot('mare', (x, z) => dPond(x, z) < 2.3); return p && { x: p.x, y: WATER_Y + .01, z: p.z }; };
      hb('nenuphar', [[geo(G.disc, .34, .02, .34), '#3f8f3a'], [geo(G.ico, .09, .07, .09, .06, .06, .04), '#fdfbf5'], [geo(G.sph, .035, .03, .035, .06, .1, .04), '#f6c344']], N(13), pad, { sway: 0, flat: 1 });
    }
    if (has('bocage')) {
      const hk = ['aubepine', 'noisetier', 'sureau', 'prunellier'];
      const hedgeSpot = () => {
        for (let k = 0; k < 60; k++) {
          const row = GEO.rows[Math.floor(rnd() * GEO.rows.length)], x = rr(GEO.hx0, GEO.hx1), z = hedgeZ(x) + row + rr(-.2, .2);
          if (sdBox(x, z) > -.8 || dLine(PATH, x, z) < .7 || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < .75)) continue;
          taken.push([x, z, .4]); return { x, y: height(x, z), z };
        }
        return null;
      };
      hk.forEach(id => { PL[id] = hedgeSpot; AD[id] = p => shrub(id, p); });
      let k = 0;
      GEO.rows.forEach((row, ri) => {
        for (let x = GEO.hx0 + ri * .4; x < GEO.hx1; x += 1.15) {
          const z = hedgeZ(x) + row + rr(-.15, .15);
          if (sdBox(x, z) > -.8 || dLine(PATH, x, z) < .7) continue;
          shrub(hk[k++ % 4], { x, y: height(x, z), z }); taken.push([x, z, .6]);
        }
      });
    }
    if (has('foret')) {
      const clear = (x, z) => Math.hypot(x - GEO.clear.x, z - GEO.clear.z) > 1.5;
      big('chene', N(7), () => spot('foret', (x, z, h) => h > -.2 && clear(x, z), 1.7), p => tree('chene', p));
      big('hetre', N(5), () => spot('foret', (x, z, h) => h > -.2 && clear(x, z), 1.6), p => tree('hetre', p));
      const ivy = () => { const oaks = spOf('chene', 'plante').pos; if (!oaks.length) return null; const o = oaks[Math.floor(rnd() * oaks.length)], a = rnd() * 6.28; return { x: o.x + Math.cos(a) * .2, y: o.y + rr(.15, 1.1), z: o.z + Math.sin(a) * .2 }; };
      hb('lierre', [[geo(G.ico, .13, .12, .1), '#2f5f2a']], N(20), ivy, { sway: 0 });
      hb('ail', [[geo(G.ico, .15, .04, .2, 0, .04), '#3e9a43'], [geo(G.sph, .06, .04, .06, 0, .2), '#ffffff'], [geo(G.cyl, .01, .16, .01, 0, .1), '#5a9a45']], N(22), () => spot('foret', (x, z, h) => h > -.2 && clear(x, z)));
    }
    if (has('ripisylve')) {
      const wet = (x, z, h) => dLine(STREAM, x, z) > .75 && h > WATER_Y + .05 && (isle || dLine(STREAM, x, z) < 4.5);
      big('saule', N(4), () => spot('ripisylve', wet, 1.4), p => tree('saule', p));
      big('aulne', N(4), () => spot('ripisylve', wet, 1.3), p => tree('aulne', p));
      big('peuplier', N(3), () => spot('ripisylve', wet, 1.3), p => tree('peuplier', p));
      hb('reine', [[geo(G.cyl, .015, .72, .015, 0, .36), '#5e8a3a'], [geo(G.ico, .14, .12, .14, 0, .78), '#f3ead0']], N(16), () => spot('ripisylve', wet));
    }
    if (has('montagne')) {
      big('sapin', N(9), () => spot('montagne', (x, z, h) => h > .6 && h < 3.9, 1.1), p => tree('sapin', p));
      big('myrtille', N(5), () => spot('montagne', (x, z, h) => h > .2 && h < 1.6, .8), p => shrub('myrtille', p));
      hb('gentiane', [[geo(G.cyl, .025, .9, .025, 0, .45), '#6e9a3a'], [geo(G.disc, .1, .05, .1, 0, .5), '#f0c02c'], [geo(G.disc, .09, .05, .09, 0, .66), '#f0c02c'], [geo(G.disc, .07, .05, .07, 0, .82), '#f0c02c']], N(12), () => spot('montagne', (x, z, h) => h > 1.3 && h < 2.8));
      hb('arnica', [[geo(G.cyl, .015, .32, .015, 0, .16), '#5e8a3a'], [geo(G.disc, .085, .025, .085, 0, .33), '#f5a623'], [geo(G.disc, .035, .03, .035, 0, .34), '#e0791a']], N(14), () => spot('montagne', (x, z, h) => h > 1.2 && h < 2.7));
    }
    if (has('tourbiere')) {
      const peat = () => spot('tourbiere', (x, z, h) => h > WATER_Y);
      const sph = rep(peat, N(26));
      PL.sphaigne = peat;
      herb('sphaigne', [[geo(G.ico, .32, .08, .32, 0, .03), '#c3604f']], sph.filter((_, i) => i % 2), { sway: 0, flat: 1 });
      herb('sphaigne', [[geo(G.ico, .3, .08, .3, 0, .03), '#a8c046']], sph.filter((_, i) => !(i % 2)), { sway: 0, flat: 1 });
      hb('linaigrette', [[geo(G.cyl, .012, .46, .012, 0, .23), '#7a8a3a'], [geo(G.ico, .075, .09, .075, 0, .5), '#ffffff']], N(22), peat);
      hb('canneberge', [[geo(G.ico, .17, .05, .17, 0, .03), '#5d7a34'], [geo(G.sph, .045, .045, .045, .07, .08, .03), '#c8212f']], N(12), peat, { sway: 0 });
      hb('drosera', [[geo(G.ico, .11, .03, .11, 0, .03), '#d6483a'], [geo(G.sph, .025, .025, .025, .04, .07, 0), '#ffd9cc']], N(12), peat, { sway: 0 });
    }
  }

  function buildDecor() {
    const isle = GEO.mode === 'ile', n = isle ? 1300 : 1100, g = geo(G.cone4, .045, .3, .045, 0, .15), im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), n);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
    let i = 0;
    for (let k = 0; k < 9000 && i < n; k++) {
      const x = rr(-W + .6, W - .6), z = rr(-DP + .6, DP - .6);
      if (sdBox(x, z) > -.4) continue;
      const b = biomeAt(x, z), h = height(x, z);
      if (h < WATER_Y + .08 || b === 'tourbiere' || (b === 'montagne' && (h > 2.6 || isle)) || dLine(PATH, x, z) < .45) continue;
      c.copy(col(PAL[b === 'montagne' ? 'prairie' : b][0])).multiplyScalar(rr(.78, 1.12));
      e.set(rr(-.25, .25), rnd() * 6.28, rr(-.25, .25)); q.setFromEuler(e);
      const s = rr(.7, 1.4);
      m4.compose(new T.Vector3(x, h, z), q, new T.Vector3(s, s * rr(.8, 1.5), s));
      im.setMatrixAt(i, m4); im.setColorAt(i, c); i++;
    }
    im.count = i; im.receiveShadow = true; world.add(im);
    const rk = M('#a59f93'), rk2 = M('#8f8a80');
    const nR = isle ? 38 : (GEO.mode === 'montagne' || GEO.mode === 'friche' || GEO.mode === 'mare' ? 28 : 10);
    for (let k = 0; k < nR; k++) {
      const where = isle ? (k < 26 ? 'montagne' : 'friche') : GEO.mode;
      const p = spot(where, (x, z, h) => where !== 'montagne' || h > 1 || !isle);
      if (!p) continue;
      const big = where === 'montagne';
      const o = mesh(G.ico, k % 2 ? rk : rk2, p.x, p.y + .05, p.z); const s = rr(.12, big ? .5 : .28); o.scale.set(s * rr(.8, 1.4), s * rr(.5, .9), s); o.rotation.y = rnd() * 6; world.add(o);
      if (isle && big) R.mtObjs.push({ o, y1: o.position.y, del: mtDelta(p.x, p.z) });
    }
  }

  // ---------- animaux ----------
  function buildAnimals() {
    const isle = GEO.mode === 'ile', has = b => isle || GEO.mode === b;
    const am = (id, hex, o) => SM(spOf(id, 'animal'), hex, o);
    if (has('prairie')) {
      const mc = isle ? { x: -3, z: -5.5 } : { x: 0, z: 0 };
      const g = new T.Group(), wings = [];
      g.add(mesh(geo(G.cyl, .02, .2, .02, 0, 0, 0, Math.PI / 2), am('machaon', '#1d1a16')));
      const fw = new T.Shape(); fw.moveTo(0, 0); fw.lineTo(.24, .07); fw.lineTo(.28, .22); fw.lineTo(.08, .17); fw.closePath();
      const hw = new T.Shape(); hw.moveTo(0, 0); hw.lineTo(.2, -.04); hw.lineTo(.16, -.18); hw.lineTo(.05, -.11); hw.closePath();
      const yel = am('machaon', '#f6d34a', { side: T.DoubleSide }), blk = am('machaon', '#1d1a16', { side: T.DoubleSide }), blu = am('machaon', '#3f7fd6', { side: T.DoubleSide });
      [-1, 1].forEach(sx => {
        const pv = new T.Group();
        [[fw, yel, 1, 0], [hw, yel, 1, 0], [fw, blk, 1.12, -.004], [hw, blk, 1.12, -.004]].forEach(([sh, m, sc, dy]) => {
          const w = new T.Mesh(new T.ShapeGeometry(sh), m); w.rotation.x = -Math.PI / 2; w.scale.set(sc, sc, 1); w.position.y = dy; pv.add(w);
        });
        const dot = new T.Mesh(geo(G.sph, .025, .01, .025), blu); dot.position.set(.11, .004, .11); pv.add(dot);
        pv.scale.x = sx; g.add(pv); wings.push(pv);
      });
      g.scale.setScalar(1.5);
      addGroup('machaon', 'animal', g, { x: mc.x, y: 1.4, z: mc.z }, {
        upd(t, dt, hv, me) {
          const f = RM ? 0 : 14 + hv * 10;
          wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * f) * .9; });
          if (RM) return;
          me.userData.tt = (me.userData.tt || 0) + dt * (1 - hv * .85);
          const u = me.userData.tt * .35, x = mc.x + Math.sin(u) * 3.4, z = mc.z + Math.sin(u * 1.7) * 2.2;
          me.lookAt(x * 2 - me.position.x, me.position.y, z * 2 - me.position.z);
          me.position.set(x, height(x, z) + 1.1 + Math.sin(u * 3.1) * .3, z);
        }
      });
      for (let b = 0; b < (isle ? 2 : 3); b++) {
        const g2 = new T.Group();
        g2.add(mesh(geo(G.ico, .07, .065, .085), am('bourdon', '#1f1a14')));
        g2.add(mesh(geo(G.ico, .066, .06, .04, 0, .005, .025), am('bourdon', '#f2c230')));
        g2.add(mesh(geo(G.sph, .045, .045, .04, 0, 0, -.07), am('bourdon', '#f5efe3')));
        const wm = am('bourdon', '#eaf6ff', { transparent: true, opacity: .55, side: T.DoubleSide });
        const w1 = mesh(geo(G.disc, .07, .005, .035), wm, .06, .06, 0), w2 = mesh(geo(G.disc, .07, .005, .035), wm, -.06, .06, 0);
        g2.add(w1, w2); g2.scale.setScalar(1.6);
        const c = isle ? { x: -4 + b * 3, z: -6.5 + b * 2 } : { x: -3 + b * 3, z: -2 + b * 2 };
        addGroup('bourdon', 'animal', g2, { x: c.x, y: .7, z: c.z }, {
          upd(t, dt, hv, me) {
            w1.rotation.z = Math.sin(t * 60) * .4; w2.rotation.z = -w1.rotation.z;
            if (RM) return;
            me.userData.tt = (me.userData.tt || b * 3) + dt * (1 - hv * .9);
            const u = me.userData.tt * 1.1, x = c.x + Math.cos(u) * 1.2 + Math.sin(u * 3) * .2, z = c.z + Math.sin(u) * .9;
            me.lookAt(c.x + Math.cos(u + .3) * 1.2, me.position.y, c.z + Math.sin(u + .3) * .9);
            me.position.set(x, height(x, z) + .55 + Math.sin(u * 5) * .08, z);
          }
        });
      }
    }
    if (has('mare')) {
      const g = new T.Group();
      g.add(mesh(geo(G.cyl, .018, .4, .018, 0, 0, -.05, Math.PI / 2), am('libellule', '#2a78d6')));
      g.add(mesh(geo(G.sph, .04, .035, .04, 0, 0, .17), am('libellule', '#3ac0e8')));
      const wm = am('libellule', '#e6f6ff', { transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false });
      const ws = [];
      [[.12, .06], [-.12, .06], [.11, -.03], [-.11, -.03]].forEach(([x, z]) => { const w = mesh(geo(G.disc, .12, .004, .028), wm, x, .01, z); g.add(w); ws.push(w); });
      g.scale.setScalar(1.6);
      const P0 = { x: POND.x, z: POND.z };
      const from = new T.Vector3(P0.x, WATER_Y + .5, P0.z), to = from.clone();
      let tt = 0, dur = 1;
      addGroup('libellule', 'animal', g, { x: P0.x, y: WATER_Y + .5, z: P0.z }, {
        upd(t, dt, hv, me) {
          ws.forEach((w, i) => { w.rotation.x = Math.sin(t * 50 + i) * .25; });
          if (RM) return;
          tt += dt * (1 - hv * .95);
          if (tt > dur + 1.2) {
            from.copy(me.position); const a = rnd() * 6.28, r = rr(.5, 2.6);
            to.set(P0.x + Math.cos(a) * r * 1.25, WATER_Y + rr(.3, .8), P0.z + Math.sin(a) * r); tt = 0; dur = rr(.6, 1.1);
            me.lookAt(to.x, me.position.y, to.z);
          }
          const k = easeIO(clamp(tt / dur, 0, 1));
          me.position.lerpVectors(from, to, k); me.position.y += Math.sin(t * 7) * .02;
        }
      });
      const f = new T.Group();
      f.add(mesh(geo(G.ico, .15, .09, .13, 0, .08), am('grenouille', '#6aab3c')));
      f.add(mesh(geo(G.ico, .11, .05, .1, 0, .04, .02), am('grenouille', '#c9df8a')));
      [-1, 1].forEach(sx => {
        f.add(mesh(geo(G.sph, .042, .042, .042), am('grenouille', '#e8f0c8'), sx * .06, .16, .06));
        f.add(mesh(geo(G.sph, .02, .02, .02), am('grenouille', '#1c1c1c'), sx * .065, .175, .09));
        f.add(mesh(geo(G.ico, .07, .04, .12), am('grenouille', '#5a9a32'), sx * .11, .04, -.06));
      });
      f.scale.setScalar(1.4);
      const padP = spOf('nenuphar').pos;
      let cur = 0, nxt = 0, ft = 0, wait = 3;
      const p0 = padP[0] || { x: POND.x, z: POND.z };
      addGroup('grenouille', 'animal', f, { x: p0.x, y: WATER_Y + .03, z: p0.z }, {
        upd(t, dt, hv, me) {
          if (RM || padP.length < 2) return;
          ft += dt;
          if (nxt === cur && ft > wait && hv < .1) { nxt = (cur + 1 + Math.floor(rnd() * (padP.length - 1))) % padP.length; ft = 0; me.lookAt(padP[nxt].x, me.position.y, padP[nxt].z); }
          if (nxt !== cur) {
            const k = clamp(ft / .7, 0, 1), a = padP[cur], b = padP[nxt];
            me.position.set(a.x + (b.x - a.x) * k, WATER_Y + .03 + Math.sin(k * Math.PI) * .7, a.z + (b.z - a.z) * k);
            if (k >= 1) { cur = nxt; ft = 0; wait = rr(4, 8); }
          }
        }
      });
    }
    if (has('bocage')) {
      const g = new T.Group();
      g.add(mesh(geo(G.sph, .26, .17, .22, 0, .12), am('herisson', '#6e5236')));
      const sm = am('herisson', '#3f2c1c');
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, b = rr(.15, 1.2), dir = new T.Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b) * .9 - .15);
        const c = mesh(geo(G.cone4, .03, .14, .03, 0, .07), sm, dir.x * .22, .12 + dir.y * .15, dir.z * .2);
        c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()); g.add(c);
      }
      g.add(mesh(geo(G.cone, .08, .2, .08, 0, .08, .27, Math.PI / 2), am('herisson', '#d7b28a')));
      g.add(mesh(geo(G.sph, .03, .03, .03), am('herisson', '#1c1c1c'), 0, .08, .37));
      g.scale.setScalar(1.4);
      let x = (GEO.walk[0] + GEO.walk[1]) / 2, dir = 1;
      const zOf = x => hedgeZ(x) + GEO.rows[0] + 1.05;
      addGroup('herisson', 'animal', g, { x, y: height(x, zOf(x)), z: zOf(x) }, {
        yaw: Math.PI / 2,
        upd(t, dt, hv, me) {
          if (RM) return;
          x += dir * dt * .35 * (1 - hv);
          if (x > GEO.walk[1] || x < GEO.walk[0]) dir *= -1;
          const z = zOf(x);
          me.position.set(x, height(x, z) + Math.abs(Math.sin(t * 6)) * .02 * (1 - hv), z);
          me.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      });
      const m = new T.Group();
      m.add(mesh(geo(G.ico, .09, .085, .12), am('mesange', '#f2d34a')));
      m.add(mesh(geo(G.ico, .075, .05, .1, 0, .055, -.01), am('mesange', '#6f8a5a')));
      m.add(mesh(geo(G.sph, .065, .065, .065, 0, .07, .09), am('mesange', '#1d1d1d')));
      [-1, 1].forEach(sx => m.add(mesh(geo(G.sph, .03, .03, .02), am('mesange', '#ffffff'), sx * .055, .06, .1)));
      m.add(mesh(geo(G.cone4, .03, .04, .016, 0, .06, .16, Math.PI / 2), am('mesange', '#3a3a3a')));
      m.add(mesh(geo(G.cone4, .04, .16, .02, 0, .03, -.14, -Math.PI / 2), am('mesange', '#4f5f6a')));
      m.scale.setScalar(1.6);
      const perch = ['aubepine', 'noisetier', 'sureau', 'prunellier'].flatMap(id => spOf(id).groups.map(o => o.position));
      let cur = 0, nxt = 0, mt = 0, wait = 2;
      const top = p => p.y + 1.05;
      const p0 = perch[0] || { x: 0, y: 0, z: 0 };
      addGroup('mesange', 'animal', m, { x: p0.x, y: top(p0), z: p0.z }, {
        upd(t, dt, hv, me) {
          if (RM || perch.length < 2) return;
          mt += dt;
          if (nxt === cur && mt > wait && hv < .1) { nxt = (cur + (rnd() < .5 ? 1 : perch.length - 1)) % perch.length; mt = 0; me.lookAt(perch[nxt].x, me.position.y, perch[nxt].z); }
          if (nxt !== cur) {
            const k = clamp(mt / .9, 0, 1), a = perch[cur], b = perch[nxt];
            me.position.set(a.x + (b.x - a.x) * k, top(a) + (top(b) - top(a)) * k + Math.sin(k * Math.PI) * .9, a.z + (b.z - a.z) * k);
            if (k >= 1) { cur = nxt; mt = 0; wait = rr(2.5, 5); }
          } else me.position.y = top(perch[cur]) + Math.abs(Math.sin(t * 3)) * .03;
        }
      });
    }
    if (has('foret')) {
      const g = new T.Group(), fur = am('chevreuil', '#a8653a'), dark = am('chevreuil', '#7a4a2c');
      g.add(mesh(geo(G.ico, .5, .27, .24), fur, 0, .78, 0));
      g.add(mesh(geo(G.ico, .14, .12, .15), am('chevreuil', '#f3ede2'), -.47, .8, 0));
      [[.32, .12], [.32, -.12], [-.3, .12], [-.3, -.12]].forEach(([x, z]) => g.add(mesh(geo(G.cyl, .035, .62, .035), dark, x, .31, z)));
      const neck = new T.Group(); neck.position.set(.38, .9, 0); g.add(neck);
      const n1 = mesh(geo(G.cyl, .07, .42, .07, 0, .21), fur); n1.rotation.z = -.5; neck.add(n1);
      const head = new T.Group(); head.position.set(.21, .36, 0); neck.add(head);
      head.add(mesh(geo(G.ico, .16, .11, .1, .05), am('chevreuil', '#9b5a33')));
      head.add(mesh(geo(G.sph, .035, .035, .035), am('chevreuil', '#1c1c1c'), .2, -.02, 0));
      [-1, 1].forEach(sz => { const e = mesh(geo(G.cone4, .045, .14, .02, 0, .07), dark, -.03, .08, sz * .06); e.rotation.x = sz * .5; head.add(e); });
      g.scale.setScalar(1.25);
      const c = GEO.clear;
      addGroup('chevreuil', 'animal', g, { x: c.x, y: height(c.x, c.z), z: c.z }, {
        yaw: .6,
        upd(t, dt, hv) {
          const graze = RM ? 0 : (Math.sin(t * .5) > .3 ? 1 : 0);
          const tgt = hv > .2 ? -.25 : graze ? 1.25 : 0;
          neck.rotation.z += (-tgt - neck.rotation.z) * Math.min(1, dt * 3);
        }
      });
    }
  }

  // ---------- brume des milieux non atteints ----------
  function buildFog() {
    const pts = {};
    for (let x = -W + .4; x < W; x += 1.35) for (let z = -DP + .4; z < DP; z += 1.35) {
      const jx = x + rr(-.45, .45), jz = z + rr(-.45, .45);
      if (sdBox(jx, jz) > -.3) continue;
      const b = biomeAt(jx, jz); (pts[b] = pts[b] || []).push([jx, jz]);
    }
    R.bbox = {};
    for (const b in pts) { const bb = R.bbox[b] = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; pts[b].forEach(([x, z]) => { bb.x0 = Math.min(bb.x0, x); bb.x1 = Math.max(bb.x1, x); bb.z0 = Math.min(bb.z0, z); bb.z1 = Math.max(bb.z1, z); }); }
    for (const b in pts) {
      const mat = new T.MeshStandardMaterial({ color: lin('#f3e6d0'), emissive: lin('#f7e7cf'), emissiveIntensity: .5, transparent: true, opacity: .94, roughness: 1, flatShading: true, depthWrite: false });
      const L = pts[b], base = [];
      L.forEach(([x, z]) => {
        const h = Math.max(height(x, z), WATER_Y);
        base.push({ x, z, y: h + rr(.35, .7), s: rr(1.05, 1.5), ph: rnd() * 6.28 });
        base.push({ x: x + rr(-.4, .4), z: z + rr(-.4, .4), y: h + rr(1.5, 2.3), s: rr(.9, 1.3), ph: rnd() * 6.28 });
        if (b === 'foret' || b === 'ripisylve' || b === 'montagne') base.push({ x: x + rr(-.3, .3), z: z + rr(-.3, .3), y: h + rr(2.8, 3.6), s: rr(.8, 1.1), ph: rnd() * 6.28 });
      });
      const im = new T.InstancedMesh(G.ico1, mat, base.length);
      im.renderOrder = 2; im.instanceMatrix.setUsage(T.DynamicDrawUsage); world.add(im);
      fogs[b] = { im, mat, base, a: 1 };
    }
  }


  // ---------- décor lointain : mer de nuages, îlots, reliefs (aucun vide dans l'image) ----------
  const env = {};
  function buildEnv() {
    const g = new T.Group(); scene.add(g); env.g = g;
    // mer de nuages sous l'île
    const n = 620, cm = new T.MeshStandardMaterial({ color: lin('#f6e6d2'), emissive: lin('#f4dcc4'), emissiveIntensity: .5, roughness: 1, flatShading: true });
    const im = new T.InstancedMesh(G.ico1, cm, n), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, r = 20 + Math.pow(rnd(), .7) * 110, s = rr(2.4, 4.6) * (.75 + r / 140);
      e.set(0, rnd() * 6.28, 0); q.setFromEuler(e);
      m4.compose(new T.Vector3(Math.cos(a) * r, -12.5 + rr(-1.2, 1) - r * .03, Math.sin(a) * r), q, new T.Vector3(s, s * .33, s));
      im.setMatrixAt(i, m4);
    }
    g.add(im); env.sea = cm;
    // reliefs à l'horizon
    env.ridge = [M('#8fae94', { roughness: 1 }), M('#a3b996', { roughness: 1 }), M('#7f9c8a', { roughness: 1 })];
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * 6.283 + rr(-.08, .08), r = rr(92, 112), h = rr(14, 34), w = rr(12, 22);
      const o = new T.Mesh(G.cone, env.ridge[i % 3]); o.position.set(Math.cos(a) * r, -20 + h / 2, Math.sin(a) * r); o.scale.set(w, h, w * .8); o.rotation.y = rnd() * 6; g.add(o);
    }
    // îlots flottants
    env.isl = [];
    const soil = M('#7d5033'), grass = M('#6fbf55'), leaf = M('#4f9f45'), leaf2 = M('#7cbb50'), rock = M('#8f877c');
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283 + rr(-.25, .25), r = rr(58, 76), R0 = rr(1.8, 3.6), isl = new T.Group();
      const base = new T.Mesh(G.cone, i % 3 ? soil : rock); base.scale.set(R0, R0 * 1.6, R0); base.rotation.x = Math.PI; base.position.y = -R0 * .8; isl.add(base);
      const top = new T.Mesh(G.disc, grass); top.scale.set(R0, .25, R0); isl.add(top);
      for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
        const t = new T.Mesh(G.ico, k % 2 ? leaf2 : leaf), tx = rr(-R0 * .5, R0 * .5), tz = rr(-R0 * .5, R0 * .5), ts = rr(.5, .9);
        t.position.set(tx, .9 + ts * .6, tz); t.scale.set(ts, ts * 1.2, ts); isl.add(t);
        const tr = new T.Mesh(G.cyl, soil); tr.position.set(tx, .45, tz); tr.scale.set(.1, .8, .1); isl.add(tr);
      }
      isl.position.set(Math.cos(a) * r, rr(-7, -2), Math.sin(a) * r); isl.userData = { y: isl.position.y, ph: rnd() * 6 };
      g.add(isl); env.isl.push(isl);
    }
  }
  // ---------- ciel ----------
  function buildClouds() {
    const cm = M('#fff0dc', { roughness: 1, emissive: lin('#ffffff'), emissiveIntensity: .25 });
    for (let i = 0; i < 7; i++) {
      const g = new T.Group();
      for (let k = 0; k < 4; k++) { const r = rr(.8, 1.5), o = new T.Mesh(G.ico1, cm); o.scale.set(r * 1.3, r * .8, r); o.position.set(k * 1.1 - 1.6, rr(-.2, .3), rr(-.4, .4)); g.add(o); }
      g.userData = { a: i / 7 * 6.28, r: rr(40, 50), y: rr(3, 9), s: rr(.012, .025) };
      scene.add(g); clouds.push(g);
    }
  }
  function buildPollen() {
    const n = GEO.mode === 'ile' ? 170 : 120, P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { P[i * 3] = rr(-W, W); P[i * 3 + 1] = rr(.3, 4.5); P[i * 3 + 2] = rr(-DP, DP); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
    pollen = new T.Points(g, new T.PointsMaterial({ color: lin('#fff3b0'), size: .09, transparent: true, opacity: .85, depthWrite: false }));
    world.add(pollen);
  }
  function buildRings() {
    hoverRing = new T.Mesh(new T.RingGeometry(.62, .78, 40), new T.MeshBasicMaterial({ color: lin('#fff1a8'), transparent: true, opacity: 0, depthWrite: false }));
    hoverRing.rotation.x = -Math.PI / 2; world.add(hoverRing);
    selRing = new T.Mesh(new T.RingGeometry(.7, .86, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    selRing.rotation.x = -Math.PI / 2; world.add(selRing);
  }

  function makeWorld(mode) {
    const r = { geo: geoFor(mode), world: new T.Group(), pick: [], herbs: [], groups: [], animals: [], species: {}, solids: [], ripples: [], sparks: [], fogs: {}, bvis: {}, taken: [], place: {}, adders: {}, mtObjs: [], mtK: 1, pondK: 1, streamK: 1, works: null, streamCurve: null, pollen: null, hoverRing: null, selRing: null, sel: null, introT: 0 };
    saveWorld(); useWorld(r); building = true;
    seed = mode === 'ile' ? 11 : 97 + mode.length * 13;
    buildTerrain(); buildSkirt(); buildWater(); buildPlants(); buildDecor(); buildAnimals(); buildPollen(); buildRings();
    D.biomes.forEach(b => { r.bvis[b.id] = { v: mode === 'ile' ? 0 : 1, t: mode === 'ile' ? 0 : 1, delay: 0 }; });
    if (mode === 'ile') buildFog();
    building = false; r.pondT = r.pondK = 1; r.streamT = r.streamK = 1; saveWorld();
    return r;
  }

  // ---------- interaction ----------
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let hov = null, pend = null, down = null;
  const locked = b => !!(bvis[b] && bvis[b].t < 1);
  const keyOf = h => !h ? '' : h.biome ? 'b:' + h.biome : h.H ? h.H.meshes[0].id + ':' + h.inst : h.sp.id + ':' + h.grp.id;

  function hitAt(cx, cy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!R.pickAll || R.pickN !== pick.length + solids.length) { R.pickAll = pick.concat(solids); R.pickN = R.pickAll.length; }
    const hits = ray.intersectObjects(R.pickAll, true);
    for (const h of hits) {
      let o = h.object, res = null;
      if (o.isInstancedMesh && o.userData.sp) res = { sp: o.userData.sp, H: o.userData.H, inst: h.instanceId, point: h.point };
      else if (o.userData.biome) { const p = world.worldToLocal(h.point.clone()); const b = biomeAt(p.x, p.z); return { biome: b, locked: locked(b), point: h.point }; }
      else {
        while (o && !o.userData.sp) o = o.parent;
        if (!o) continue;
        res = { sp: o.userData.sp, grp: o, point: h.point };
      }
      if (locked(res.sp.bio)) return { biome: res.sp.bio, locked: true, point: h.point };
      return res;
    }
    return null;
  }

  function anchorOf(h) {
    if (!h) return null;
    if (h.grp) return h.grp.position;
    if (h.H) return h.H.base[h.inst];
    return world.worldToLocal(h.point.clone());
  }

  function setHover(h, cx, cy) {
    const k = keyOf(h), changed = k !== keyOf(hov);
    if (changed) {
      if (hov && hov.sp) { hov.sp.glowT = 0; if (hov.H) hov.H.hover = -1; if (hov.grp) hov.grp.userData.ht = 0; }
      hov = h;
      if (h && h.sp) { h.sp.glowT = 1; if (h.H) h.H.hover = h.inst; if (h.grp) h.grp.userData.ht = 1; }
      renderer.domElement.style.cursor = h ? 'pointer' : 'grab';
    }
    const a = anchorOf(h);
    if (a) { const gy = h.sp && h.sp.kind === 'animal' ? height(a.x, a.z) : (a.y || 0); hoverRing.position.set(a.x, gy + .04, a.z); hoverRing.userData.big = h.biome ? 2.4 : h.grp && h.sp.kind === 'plante' ? 1.6 : 1; }
    if (cb.hover) cb.hover(h ? (h.biome ? { id: h.biome, kind: 'biome', locked: h.locked } : { id: h.sp.id, kind: h.sp.kind }) : null, cx, cy);
  }

  function onMove(e) { pend = e; }
  function onDown(e) { down = { x: e.clientX, y: e.clientY }; }
  function onUp(e) {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const h = hitAt(e.clientX, e.clientY);
    if (!h) return;
    const a = anchorOf(h);
    select(a, h.biome ? 2.6 : 1);
    if (cb.pick) cb.pick(h.biome ? { id: h.biome, kind: 'biome', locked: h.locked } : { id: h.sp.id, kind: h.sp.kind });
    const t = new T.Vector3(a.x, (a.y || 0) + .5, a.z);
    flyTo(controls.target.clone().lerp(t, .35), camera.position.distanceTo(controls.target), null, .9);
  }

  function select(a, size) {
    if (!a) { sel = null; return; }
    sel = { a, size: size || 1 };
    selRing.position.set(a.x, (a.y || 0) + .05, a.z);
  }

  // ---------- caméra ----------
  function flyTo(target, dist, dir, dur) {
    const tg = target.clone();
    const d = (dir ? dir.clone() : camera.position.clone().sub(controls.target)).normalize();
    const pos = tg.clone().addScaledVector(d, dist);
    if (RM) { controls.target.copy(tg); camera.position.copy(pos); controls.update(); return; }
    flight = { t: 0, dur: dur || 1.6, p0: camera.position.clone(), p1: pos, q0: controls.target.clone(), q1: tg, arc: dist * .12 };
  }
  // Cadrage : sur l'île, la caméra englobe seulement les milieux débloqués.
  function frameBox() {
    if (GEO.mode !== 'ile' || !R.bbox) return null;
    const bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; let any = false, mt = false;
    for (const b in R.bbox) if (bvis[b] && bvis[b].t) { const q = R.bbox[b]; any = true; if (b === 'montagne') mt = true; bb.x0 = Math.min(bb.x0, q.x0); bb.x1 = Math.max(bb.x1, q.x1); bb.z0 = Math.min(bb.z0, q.z0); bb.z1 = Math.max(bb.z1, q.z1); }
    if (!any) return null;
    bb.mt = mt; return bb;
  }
  const homeT = () => {
    const bb = frameBox();
    if (bb) return new T.Vector3((bb.x0 + bb.x1) / 2, bb.mt ? 1 : .2, (bb.z0 + bb.z1) / 2);
    return new T.Vector3(0, GEO.mode === 'montagne' ? 1.6 : .3, 0);
  };
  const homeDist = () => {
    const bb = frameBox(), el = renderer.domElement.parentElement, asp = Math.max(.5, (el.clientWidth - insetPx) / (el.clientHeight || 1));
    if (bb) { const w = bb.x1 - bb.x0 + 3, d = bb.z1 - bb.z0 + 3, need = Math.max(w / Math.min(asp, 1.8), d * 1.2) * 1.05 + 3; return clamp(need, 15, GEO.home * Math.max(1, 1.55 / asp)); }
    return GEO.home * Math.max(1, 1.55 / asp);
  };
  const CENTERS = { friche: [-11, 4.5], prairie: [-4, -6], mare: [-1.5, 5.2], bocage: [-6, .9], foret: [4, -6.5], ripisylve: [6, 1], montagne: [9.2, -5.6], tourbiere: [10.4, 6.2] };

  function intro(fromFar) {
    controls.target.copy(homeT());
    const d = homeDist();
    camera.position.copy(homeT()).addScaledVector(homeDir, d * (fromFar ? 1.9 : 1.5)).add(new T.Vector3(fromFar ? -10 : -6, fromFar ? 10 : 6, 0));
    flight = null;
    flyTo(homeT(), d, homeDir, fromFar ? 2.8 : 2.2);
  }

  // ---------- boucle ----------
  const clock = new T.Clock();
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  const spring = (o, tgtKey, k, dt) => { const tg = o[tgtKey] || 0; if (RM) { o.hv = tg; return; } o.hvv += (tg - o.hv) * k * dt; o.hvv *= Math.pow(.0009, dt); o.hv += o.hvv * dt; };
  const grow = bt => RM ? 1 : Math.max(0, easeBack(clamp((introT - bt) / .75, 0, 1)));
  const visOf = b => { const v = bvis[b]; if (!v) return 1; return RM ? (v.t ? 1 : 0) : Math.max(0, easeBack(clamp(v.v, 0, 1))); };

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const raw = clock.getDelta(), dt = Math.min(raw, .05), t = clock.elapsedTime;
    introT += dt;
    frameN++;
    if (pend && t - lastHit > 1 / 15) { const e = pend; pend = null; lastHit = t; if (!down) setHover(hitAt(e.clientX, e.clientY), e.clientX, e.clientY); }

    world.position.y = RM ? 0 : -9 * (1 - easeOut(clamp(introT / 1.6, 0, 1)));

    if (flight) {
      flight.t += dt / flight.dur; const k = easeIO(clamp(flight.t, 0, 1));
      camera.position.lerpVectors(flight.p0, flight.p1, k); camera.position.y += Math.sin(k * Math.PI) * flight.arc;
      controls.target.lerpVectors(flight.q0, flight.q1, k);
      if (flight.t >= 1) flight = null;
    }
    { const bb = frameBox(); if (bb && !flight) { controls.target.x = clamp(controls.target.x, bb.x0 - 1, bb.x1 + 1); controls.target.z = clamp(controls.target.z, bb.z0 - 1, bb.z1 + 1); controls.maxDistance = homeDist() * 1.35; } else if (!bb) { controls.target.x = clamp(controls.target.x, -W, W); controls.target.z = clamp(controls.target.z, -DP, DP); controls.maxDistance = 60; } }
    controls.target.y = clamp(controls.target.y, -1, 6);
    controls.enabled = !flight && !(oro && R === worlds.ile);
    controls.update();
    if (oro && R === worlds.ile) stepOrogeny(t, Math.min(raw, .25));
    // eau : la mare se remplit, la rivière s'écoule
    if (R.pond) { R.pondK += (R.pondT - R.pondK) * Math.min(1, dt * (RM ? 99 : .7)); R.pond.position.y = WATER_Y - 1.3 * (1 - R.pondK); R.pond.visible = R.pondK > .02; ripples.forEach(r => { r.visible = R.pondK > .95; }); }
    if (R.stream) { R.streamK = RM ? R.streamT : R.streamK + clamp(R.streamT - R.streamK, -dt * .5, dt * .35); const n = Math.floor(R.streamK * R.stream.n / 6) * 6; R.stream.mesh.geometry.setDrawRange(0, n); R.stream.mesh.visible = n > 0; sparks.forEach(sk => { sk.visible = R.streamK > .98; }); }
    if (R.works) {
      const W_ = R.works;
      if (W_.ending) { W_.fade -= dt / 1.2; W_.g.scale.setScalar(Math.max(.001, RM ? 0 : W_.fade)); if (W_.fade <= 0) { world.remove(W_.g); R.works = null; } }
      else { W_.upd(t, dt, W_.p); if (!RM) W_.flagT.rotation.y = Math.sin(t * 3) * .4; }
    }
    if (Math.abs(insetPx - insetCur) > .5) { insetCur += (insetPx - insetCur) * (RM ? 1 : Math.min(1, dt * 5)); applyInset(); }

    // visibilité des biomes (brume qui se lève, puis pousse)
    for (const b in bvis) {
      const v = bvis[b];
      if (v.delay > 0) { v.delay -= dt; continue; }
      v.v += (v.t - v.v) * Math.min(1, dt * (v.t ? .9 : 3));
      if (Math.abs(v.t - v.v) < .002) v.v = v.t;
    }
    for (const b in fogs) {
      const f = fogs[b], tgt = bvis[b] && bvis[b].t ? 0 : f.force != null ? f.force : 1;
      const wk = R.works && R.works.b === b && !R.works.ending ? R.works : null, wc = wk && CENTERS[b], wr = wk ? wk.p * 7.5 : 0;
      f.a += (tgt - f.a) * Math.min(1, dt * (RM ? 99 : 1.1));
      f.im.visible = f.a > .01;
      if (!f.im.visible) continue;
      f.mat.opacity = .94 * Math.pow(f.a, 1.6);
      const up = (1 - f.a) * 1.2, gs = 1 + (1 - f.a) * .35;
      f.base.forEach((p, i) => {
        const dx = RM ? 0 : Math.sin(t * .25 + p.ph) * .25, dy = RM ? 0 : Math.sin(t * .4 + p.ph * 2) * .08;
        const clr = wk ? clamp((Math.hypot(p.x - wc[0], p.z - wc[1]) - wr) / 2.5, 0, 1) : 1;
        const s = p.s * gs * clr * (RM ? 1 : 1 + Math.sin(t * .5 + p.ph) * .05);
        _p.set(p.x + dx, p.y + dy + up, p.z); _s.set(s * 1.2, s * .75, s); _q.identity(); _m.compose(_p, _q, _s); f.im.setMatrixAt(i, _m);
      });
      f.im.instanceMatrix.needsUpdate = true;
    }

    for (const H of herbs) {
      const vb = visOf(H.bio);
      if (vb === 0) { if (!H.zero) { for (const im of H.meshes) im.count = 0; H.zero = true; } continue; }
      H.zero = false;
      if (veiled && (frameN & 3)) continue; // sous un panneau, l'animation tourne au ralenti
      for (let i = 0; i < H.base.length; i++) {
        const b = H.base[i], tg = H.hover === i ? 1 : 0;
        if (RM) H.hv[i] = tg; else { H.hvv[i] += (tg - H.hv[i]) * 240 * dt; H.hvv[i] *= Math.pow(.0009, dt); H.hv[i] += H.hvv[i] * dt; }
        const sw = RM ? 0 : Math.sin(t * 1.7 + b.ph + b.x * .3) * .08 * H.sway + H.hv[i] * Math.sin(t * 16) * .05;
        _e.set(sw, b.yaw, sw * .6); _q.setFromEuler(_e);
        const k = b.sc * grow(b.bt) * vb * (1 + .3 * H.hv[i]);
        _s.set(k, k, k); _p.set(b.x, b.y, b.z); _m.compose(_p, _q, _s);
        for (const im of H.meshes) im.setMatrixAt(i, _m);
      }
      for (const im of H.meshes) { im.count = H.base.length; im.instanceMatrix.needsUpdate = true; }
    }
    for (const g of groups) {
      const u = g.userData; spring(u, 'ht', 200, dt);
      const vb = visOf(u.sp.bio);
      g.visible = vb > .005;
      const k = u.sc * grow(u.bt) * vb * (1 + .1 * u.hv); g.scale.set(k, k * (1 + .04 * u.hv), k);
      g.rotation.z = RM ? 0 : Math.sin(t * 1.1 + u.ph) * .022 * u.sway + u.hv * Math.sin(t * 14) * .025;
    }
    for (const g of animals) {
      const u = g.userData; spring(u, 'ht', 200, dt);
      const vb = visOf(u.sp.bio);
      g.visible = vb > .005;
      if (!g.visible) continue;
      const s0 = u.s0 || (u.s0 = g.scale.x);
      g.scale.setScalar(s0 * grow(1.1) * vb * (1 + .25 * u.hv));
      if (u.upd) u.upd(t, dt, u.hv, g);
    }
    for (const id in species) {
      const s = species[id], tg = s.glowT || 0;
      if (!tg && !s.glow) continue;
      s.glow += (tg - s.glow) * Math.min(1, dt * 8);
      if (!tg && s.glow < .002) s.glow = 0;
      const gi = s.glow * (night ? .45 : .3) * (RM ? 1 : .8 + .2 * Math.sin(t * 6));
      for (const m of s.mats) { if (!m.userData.e0) { m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; } if (gi > .002) { m.emissive.setRGB(1, .86, .45); m.emissiveIntensity = gi; } else { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } }
    }

    if (hov && hov.grp && hov.sp.kind === 'animal') { const p = hov.grp.position; hoverRing.position.set(p.x, height(p.x, p.z) + .04, p.z); }
    hoverRing.material.opacity += ((hov ? .85 : 0) - hoverRing.material.opacity) * Math.min(1, dt * 10);
    const hs = (hoverRing.userData.big || 1) * (RM ? 1 : 1 + Math.sin(t * 5) * .06); hoverRing.scale.set(hs, hs, hs);
    selRing.material.opacity += ((sel ? .9 : 0) - selRing.material.opacity) * Math.min(1, dt * 8);
    if (sel) { const ss = sel.size * (RM ? 1 : 1 + Math.sin(t * 3) * .08); selRing.scale.set(ss, ss, ss); }

    if (!RM) {
      ripples.forEach(r => { r.userData.t += dt; const k = (r.userData.t % 3.6) / 3.6; if (k < dt / 3.6 * 1.5) { const a = rnd() * 6.28, d = rnd() * 2; r.position.set(POND.x + Math.cos(a) * d * 1.2, WATER_Y + .01, POND.z + Math.sin(a) * d); } r.scale.setScalar(.15 + k * .7); r.material.opacity = .45 * (1 - k); });
      if (streamCurve && R.streamK > .98) sparks.forEach(s => { s.userData.u = (s.userData.u + dt * .07) % 1; const p = streamCurve.getPointAt(s.userData.u); s.position.set(p.x + Math.sin(t * 3 + s.userData.u * 40) * .12, p.y + .02 - (R.mtK < 1 ? mtDelta(p.x, p.z) * (1 - R.mtK) : 0), p.z); });
      const P = pollen.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { let y = P.getY(i) + dt * .12; if (y > 4.8) y = .3; P.setY(i, y); P.setX(i, P.getX(i) + Math.sin(t * .8 + i) * dt * .1); }
      P.needsUpdate = true;
      if (night) pollen.material.opacity = .6 + Math.sin(t * 3) * .35;
      clouds.forEach(c => { const u = c.userData; u.a += u.s * dt; c.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t * .3 + u.r) * .2, Math.sin(u.a) * u.r * .8); });
      env.g.rotation.y += dt * .004;
      env.isl.forEach(o => { o.position.y = o.userData.y + Math.sin(t * .35 + o.userData.ph) * .5; });
    }
    autoQuality(raw);
    if (!veiled || flight || (frameN & 3) === 0) renderer.render(scene, camera);
  }
  // Qualité automatique : si l'image met plus de 25 ms en moyenne, on allège (une seule fois par niveau, jamais l'inverse).
  function autoQuality(raw) {
    perfT += raw; if (perfT < 4) return; // laisse passer le chargement
    perfS += raw; perfN++;
    if (perfS < 2) return;
    const avg = perfS / perfN; perfS = 0; perfN = 0;
    if (avg <= .025 || quality === 0) return;
    quality--;
    if (quality === 1) { renderer.setPixelRatio(1); sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.type = T.PCFShadowMap; }
    else { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); if (pollen) pollen.visible = false; }
    resize();
  }

  function setNight(on) {
    night = on;
    hemi.color.copy(lin(on ? '#6d86b8' : '#ffe2bd')); hemi.groundColor.copy(lin(on ? '#1d2a22' : '#5a4632')); hemi.intensity = on ? .45 : .75;
    sun.color.copy(lin(on ? '#b9cdf5' : '#ffd08f')); sun.intensity = on ? .55 : 1.45;
    amb.color.copy(lin(on ? '#8090c0' : '#ffd9b0')); amb.intensity = on ? .12 : .16;
    scene.fog.color.copy(lin(on ? '#1d2a3a' : '#efc394'));
    if (pollen) { pollen.material.color.copy(lin(on ? '#ffe36e' : '#fff3b0')); pollen.material.size = on ? .14 : .09; pollen.material.blending = on ? T.AdditiveBlending : T.NormalBlending; pollen.material.needsUpdate = true; }
    clouds.forEach(c => c.children.forEach(o => { o.material.color.copy(lin(on ? '#7c8aa6' : '#fff0dc')); o.material.emissiveIntensity = on ? .05 : .25; }));
    for (const b in fogs) fogs[b].mat.emissiveIntensity = on ? .15 : .5;
    if (env.sea) { env.sea.color.copy(lin(on ? '#5d6a8c' : '#f6e6d2')); env.sea.emissive.copy(lin(on ? '#2a3354' : '#f4dcc4')); env.ridge.forEach((m, i) => m.color.copy(lin(on ? ['#2c3a4a', '#34424f', '#263443'][i] : ['#8fae94', '#a3b996', '#7f9c8a'][i]))); }
  }

  function applyInset() {
    const el = renderer.domElement.parentElement, w = el.clientWidth, h = el.clientHeight;
    if (insetCur > .5) camera.setViewOffset(w + insetCur, h, insetCur, 0, w, h); else camera.clearViewOffset();
  }
  function resize() {
    const el = renderer.domElement.parentElement, w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); applyInset();
  }

  function enterWorld(mode) {
    if (R && R.geo.mode === mode) return;
    if (hov) setHover(null);
    saveWorld();
    if (R) {
      scene.remove(world);
      const old = R.geo.mode;
      if (old !== 'ile') { // on ne garde en mémoire que l'île ; un milieu se reconstruit à la visite suivante
        const keep = new Set(GC.values());
        world.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); });
        delete worlds[old];
      }
    }
    let r = worlds[mode];
    if (!r) { // reconstruit le milieu, puis rejoue les plants achetés pendant les visites précédentes
      r = worlds[mode] = makeWorld(mode);
      const e = extra[mode] || {};
      for (const id in e) for (let i = 0; i < Math.min(e[id], 80); i++) addIn(r, id);
    }
    useWorld(r);
    scene.add(world);
    introT = 0; sel = null;
    herbs.forEach(H => H.base.forEach(b => { b.bt = 1.1 + b.d * .045; }));
    groups.forEach(g => { g.userData.bt = 1.1 + g.userData.d * .045; });
    setNight(night);
    intro(false);
  }


  // ---------- relief de la montagne (0 = plaine, 1 = montagne) ----------
  function setMountain(k) {
    const r = worlds.ile; if (!r || !r.terr) return;
    r.mtK = k;
    const A = r.terr, ca = A.ca.array, kc = clamp((k - .35) / .65, 0, 1);
    for (let i = 0; i < A.pa.count; i++) if (A.del[i]) {
      A.pa.setY(i, A.y1[i] - A.del[i] * (1 - k));
      for (let c = 0; c < 3; c++) ca[i * 3 + c] = A.c0[i * 3 + c] + (A.c1[i * 3 + c] - A.c0[i * 3 + c]) * kc;
    }
    A.pa.needsUpdate = true; A.ca.needsUpdate = true;
    if (r.stream) { const S = r.stream; for (let i = 0; i < S.pa.count; i++) if (S.del[i]) S.pa.setY(i, S.y1[i] - S.del[i] * (1 - k)); S.pa.needsUpdate = true; }
    r.mtObjs.forEach(m => { m.o.position.y = m.y1 - m.del * (1 - k); });
  }

  // ---------- chantiers : accessoires animés pendant les travaux ----------
  function withIsle(fn) { const cur = R; saveWorld(); useWorld(worlds.ile); try { return fn(); } finally { saveWorld(); useWorld(cur); } }
  function excavator() {
    const g = new T.Group(), y = M('#f2b33d'), dk = M('#3a3a3a'), gl = M('#5a8fa8');
    const add = (sx, sy, sz, m, x, yy, z, par) => { const o = mesh(G.box, m, x, yy, z); o.scale.set(sx, sy, sz); (par || g).add(o); return o; };
    add(1.4, .35, .95, dk, 0, .18, 0);
    const body = new T.Group(); body.position.y = .35; g.add(body);
    add(1.1, .5, .8, y, 0, .3, 0, body); add(.5, .5, .62, gl, -.22, .78, 0, body);
    const boom = new T.Group(); boom.position.set(.45, .55, 0); body.add(boom);
    add(1.3, .18, .18, y, .65, 0, 0, boom);
    const stick = new T.Group(); stick.position.set(1.3, 0, 0); boom.add(stick);
    add(.95, .15, .15, y, .47, 0, 0, stick);
    const bucket = add(.32, .32, .42, dk, .95, -.12, 0, stick);
    g.userData.anim = t => { body.rotation.y = Math.sin(t * .45) * .7; boom.rotation.z = .35 + Math.sin(t * 1.3) * .3; stick.rotation.z = -1.1 + Math.sin(t * 1.3 + 1.2) * .55; bucket.rotation.z = Math.sin(t * 1.3 + 2) * .5; };
    return g;
  }
  function buildWorks(b) {
    const g = new T.Group(), c = CENTERS[b], items = [], wood = M('#8a6a44'), white = M('#f2efe6'), soil = M('#7d5033');
    let upd = () => {};
    // panneau de chantier qui dépasse de la brume
    const h0 = height(c[0], c[1]);
    const post = mesh(geo(G.cyl, .07, 4.4, .07), wood, c[0], h0 + 2.2, c[1]); g.add(post);
    const board = mesh(G.box, M('#f2b33d'), c[0], h0 + 4.1, c[1]); board.scale.set(1.7, .85, .08); g.add(board);
    const stripe = mesh(G.box, M('#2b2118'), c[0], h0 + 3.85, c[1] + .05); stripe.scale.set(1.5, .12, .02); g.add(stripe);
    const flag = mesh(G.box, M('#e8573a'), c[0] + .35, h0 + 4.75, c[1]); flag.scale.set(.6, .32, .02); g.add(flag);
    const reveal = (list, p) => list.forEach((o, i) => { const k = clamp(p * list.length - i, 0, 1); o.visible = k > 0; o.scale.setScalar((o.userData.s || 1) * (RM ? 1 : easeBack(k))); });
    if (b === 'prairie') {
      const n = 220, P = new Float32Array(n * 3), seeds = [];
      for (let i = 0; i < n; i++) { const p = spot('prairie', () => true) || { x: c[0], z: c[1] }; seeds.push([p.x, rr(0, 5), p.z]); }
      const geoP = new T.BufferGeometry(); geoP.setAttribute('position', new T.BufferAttribute(P, 3));
      const pts = new T.Points(geoP, new T.PointsMaterial({ color: lin('#f2d37a'), size: .12 })); g.add(pts);
      upd = (t, dt) => { seeds.forEach((s2, i) => { s2[1] -= dt * 1.6; if (s2[1] < height(s2[0], s2[2])) s2[1] = 5; P[i * 3] = s2[0]; P[i * 3 + 1] = s2[1]; P[i * 3 + 2] = s2[2]; }); geoP.attributes.position.needsUpdate = true; };
    } else if (b === 'mare' || b === 'ripisylve') {
      const ex = excavator();
      const at = b === 'mare' ? { x: POND.x + 1.6, z: POND.z + .2 } : { x: 5.6, z: 1.3 };
      ex.position.set(at.x, height(at.x, at.z, true), at.z); ex.rotation.y = b === 'mare' ? Math.PI : -2.4; g.add(ex);
      const mp = b === 'mare' ? { x: POND.x + 4.6, z: POND.z - 1 } : { x: at.x + .3, z: at.z + 1.4 };
      const mound = mesh(G.ico, soil, mp.x, height(mp.x, mp.z) + .1, mp.z); g.add(mound);
      upd = (t, dt, p) => { if (!RM) ex.userData.anim(t); mound.scale.set(.2 + p * .9, .1 + p * .5, .2 + p * .8); if (b === 'ripisylve') R.streamT = p * .85; };
    } else if (b === 'bocage') {
      for (let x = -13; x < 1.5; x += .55) { const z = hedgeZ(x); if (sdBox(x, z) > -.8) continue; const o = mesh(geo(G.cyl, .04, .7, .04, 0, .35), wood, x, height(x, z), z); o.userData.s = 1; g.add(o); items.push(o); }
      upd = (t, dt, p) => reveal(items, p);
    } else if (b === 'foret' || b === 'tourbiere') {
      const pts = b === 'foret' ? spOf('chene').pos.concat(spOf('hetre').pos) : rep(() => spot('tourbiere', (x, z, h) => h > WATER_Y), 16);
      pts.forEach(p => {
        const o = b === 'foret' ? mesh(geo(G.cyl, .09, .55, .09, 0, .27), white, p.x, p.y, p.z) : mesh(G.box, wood, p.x, (p.y || 0) + .12, p.z);
        if (b === 'tourbiere') { o.scale.set(1.1, .25, .12); o.userData.s = 1; o.rotation.y = rnd() * 3; } else o.userData.s = 1;
        g.add(o); items.push(o);
      });
      upd = (t, dt, p) => { reveal(items, p); if (b === 'tourbiere') items.forEach((o, i) => { if (o.visible) o.scale.set(1.1 * Math.min(1, p * items.length - i), .25, .12); }); };
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { b, g, upd, p: 0, fade: 1, ending: false, flagT: flag };
  }

  // ---------- cinématique : la naissance de la montagne ----------
  let oro = null;
  function startOrogeny(cbs) {
    withIsle(() => {
      const g = new T.Group();
      const A = mesh(G.box, M('#9a7a58'), -30, -9.5, 0); A.scale.set(26, 2, 27);
      const B = mesh(G.box, M('#5f7385'), 44, -9.5, 0); B.scale.set(26, 2, 27);
      const ar = M('#f2b33d', { emissive: lin('#f2b33d'), emissiveIntensity: .4 });
      const a1 = mesh(geo(G.cone, 1.1, 2.4, 1.1, 0, 0, 0), ar, -14, -9.5, 15); a1.rotation.z = -Math.PI / 2;
      const a2 = mesh(geo(G.cone, 1.1, 2.4, 1.1, 0, 0, 0), ar, 28, -9.5, 15); a2.rotation.z = Math.PI / 2;
      g.add(A, B, a1, a2);
      const dm = new T.MeshStandardMaterial({ color: lin('#b9a68f'), transparent: true, opacity: .7, flatShading: true, depthWrite: false });
      const dust = [];
      for (let i = 0; i < 46; i++) { const o = new T.Mesh(G.ico1, dm); o.visible = false; o.userData = { a: rnd() * 6.28, r: rr(2, 5.5), sp: rr(.6, 1.4), t0: rr(0, 1) }; g.add(o); dust.push(o); }
      world.add(g);
      oro = { t: 0, g, A, B, a1, a2, dust, dm, beat: -1, cbs: cbs || {}, unlocked: false };
      setMountain(0);
      for (const b in fogs) fogs[b].force = 0;
      flyTo(new T.Vector3(4, -3.5, 0), 50, new T.Vector3(.12, .14, 1), RM ? .1 : 2.4);
    });
  }
  const BEATS = [0, 2.6, 8, 12.5, 17, 21];
  function endOrogeny() {
    if (!oro) return;
    const done = oro.cbs.done;
    withIsle(() => {
      world.remove(oro.g); setMountain(1);
      for (const b in fogs) fogs[b].force = null;
      if (!oro.unlocked) { bvis.montagne.t = 1; bvis.montagne.delay = 0; }
      world.position.x = world.position.z = 0;
    });
    oro = null; setNight(night); sun.position.set(18, 15, 8);
    if (R === worlds.ile) flyTo(homeT(), homeDist(), homeDir, RM ? .1 : 2.2);
    if (done) done();
  }
  function stepOrogeny(t, dt) {
    const o = oro; o.t += dt * (RM ? 3 : 1);
    const T0 = o.t;
    for (let i = BEATS.length - 1; i >= 0; i--) if (T0 >= BEATS[i]) { if (o.beat < i) { o.beat = i; if (o.cbs.beat) o.cbs.beat(i); } break; }
    // plaques qui se rapprochent, puis s'enfoncent
    const kp = easeIO(clamp((T0 - 2.6) / 5.6, 0, 1)), ko = easeIO(clamp((T0 - 17) / 3, 0, 1));
    o.A.position.x = -30 + kp * 26; o.B.position.x = 44 - kp * 22;
    o.B.rotation.z = kp * .22; o.B.position.y = -9.5 - kp * 1.4 - ko * 8; o.A.position.y = -9.5 - ko * 8;
    o.a1.position.x = -14 + kp * 9; o.a2.position.x = 28 - kp * 9; o.a1.visible = o.a2.visible = T0 > 2.6 && T0 < 12;
    // soulèvement
    const km = easeIO(clamp((T0 - 8) / 9, 0, 1));
    setMountain(km);
    const shake = RM ? 0 : Math.sin(clamp((T0 - 8) / 9, 0, 1) * Math.PI) * .16;
    world.position.x = Math.sin(t * 43) * shake; world.position.z = Math.cos(t * 37) * shake;
    o.dust.forEach(d => {
      const u = d.userData, life = ((T0 - 8) * u.sp + u.t0) % 1.6;
      d.visible = T0 > 8 && T0 < 18 && !RM;
      if (!d.visible) return;
      const r = u.r + life * 1.5;
      d.position.set(MT.x + Math.cos(u.a) * r, height(MT.x + Math.cos(u.a) * r, MT.z + Math.sin(u.a) * r) + life * 2.2, MT.z + Math.sin(u.a) * r);
      d.scale.setScalar(.25 + life * .5);
    });
    o.dm.opacity = .65 * (1 - clamp((T0 - 16) / 2, 0, 1));
    // cycle jour/nuit accéléré (doux, sans flash)
    if (!RM && T0 < 20) {
      const a = T0 * 1.6, day = (Math.sin(a) + 1) / 2, fade = clamp((20 - T0) / 3, 0, 1);
      sun.position.set(Math.cos(a) * 22, 6 + Math.sin(a) * 16, 8);
      sun.intensity = (night ? .55 : 1.45) * (1 - fade + fade * (.35 + .65 * day));
      hemi.intensity = (night ? .45 : .75) * (1 - fade + fade * (.55 + .45 * day));
    }
    if (T0 >= 17 && !o.unlocked) { o.unlocked = true; bvis.montagne.t = 1; bvis.montagne.delay = .3; }
    if (T0 >= 9.5 && !o.up) { o.up = true; flyTo(new T.Vector3(MT.x - 2, 2.5, MT.z + 2), 30, new T.Vector3(.35, .32, 1), RM ? .1 : 4); }
    if (T0 >= 21 && !o.home) { o.home = true; flyTo(homeT(), homeDist(), homeDir, RM ? .1 : 3); }
    if (T0 >= 25) endOrogeny();
  }

  // ---------- achats : ajouter une plante dans un monde ----------
  function addIn(r, id) {
    const cur = R; saveWorld(); useWorld(r);
    let ok = false;
    try {
      const s = species[id];
      if (s && !locked(s.bio)) {
        const p = (R.place[id] && R.place[id]()) || spot(s.bio);
        if (p) {
          if (R.adders[id]) { R.adders[id](p); ok = true; }
          else if (s.herbList) {
            const H = s.herbList[Math.floor(rnd() * s.herbList.length)];
            if (H.base.length < H.cap) { const b = mkBase(p, H.sc); H.base.push(b); s.pos.push(b); s.count++; ok = true; }
          }
        }
      }
    } finally { saveWorld(); useWorld(cur); }
    return ok;
  }

  // Retire le dernier pied ajouté d'une espèce (mort de plantes en mode Exigeant).
  function removeIn(r, id) {
    const s = r.species[id]; if (!s || s.count <= 0) return false;
    const last = s.pos[s.pos.length - 1];
    const g = s.groups.find(gr => gr.position === last);
    if (g) {
      r.world.remove(g);
      [r.pick, r.groups, s.groups].forEach(arr => { const i = arr.indexOf(g); if (i >= 0) arr.splice(i, 1); });
      g.traverse(o => { if (o.geometry && o.geometry.userData.merged) o.geometry.dispose(); });
    } else {
      const H = (s.herbList || []).find(h => h.base[h.base.length - 1] === last);
      if (!H) return false;
      H.base.pop(); if (H.hover >= H.base.length) H.hover = -1;
    }
    s.pos.pop(); s.count--; r.pickAll = null;
    return true;
  }

  // ---------- API ----------
  const _v = new T.Vector3();
  window.SylveScene = {
    init(canvas, callbacks, unlocked) {
      cb = callbacks || {};
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      scene = new T.Scene(); scene.fog = new T.Fog(0xcfe6ef, 45, 125);
      camera = new T.PerspectiveCamera(35, 1.5, .1, 400);
      hemi = new T.HemisphereLight(0xffffff, 0x444444, .8); scene.add(hemi);
      amb = new T.AmbientLight(0xffffff, .18); scene.add(amb);
      sun = new T.DirectionalLight(0xffffff, 1.25); sun.position.set(18, 15, 8); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 70 });
      sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; scene.add(sun);
      buildClouds(); buildEnv();
      const r = worlds.ile = makeWorld('ile');
      (unlocked || []).forEach(b => { if (r.bvis[b]) { r.bvis[b].t = 1; r.bvis[b].v = 1; } });
      r.pondK = r.pondT = r.bvis.mare.t; r.streamK = r.streamT = r.bvis.ripisylve.t;
      useWorld(r); setMountain(r.bvis.montagne.t ? 1 : 0);
      useWorld(r); scene.add(world);
      for (const b in fogs) if (bvis[b].t) fogs[b].a = 0;
      setNight(false);
      controls = new T.OrbitControls(camera, canvas);
      Object.assign(controls, { enableDamping: true, dampingFactor: .08, minDistance: 7, maxDistance: 60, maxPolarAngle: 1.3, minPolarAngle: .3, screenSpacePanning: false, rotateSpeed: .6, zoomSpeed: .8, autoRotateSpeed: .35 });
      resize();
      new ResizeObserver(resize).observe(canvas.parentElement);
      intro(true);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointerleave', () => { pend = null; setHover(null); });
      canvas.style.cursor = 'grab';
      frame();
    },
    // nombre d'objets par espèce sur l'île (base de la production)
    counts() { const c = {}, sp = worlds.ile.species; for (const id in sp) c[id] = sp[id].count; return c; },
    current() { return GEO.mode; },
    unlock(b, show) {
      const v = worlds.ile.bvis[b]; if (!v || v.t) return;
      v.t = 1; v.delay = RM ? 0 : 1.1;
      if (b === 'mare') worlds.ile.pondT = 1;
      if (b === 'ripisylve') worlds.ile.streamT = 1;
      if (GEO.mode === 'ile' && show) setTimeout(() => flyTo(homeT(), homeDist(), homeDir, 2.2), RM ? 0 : 300);
    },
    enter(mode) { enterWorld(mode); },
    flyToBiome(id) {
      if (GEO.mode !== 'ile') return;
      const c = CENTERS[id]; if (!c) return;
      flyTo(new T.Vector3(c[0], id === 'montagne' ? 2.5 : 0, c[1]), 15, null, 1.5); select({ x: c[0], y: height(c[0], c[1]), z: c[1] }, 2.6);
    },
    focus(id) {
      const s = species[id]; if (!s || !s.pos.length || locked(s.bio)) return false;
      const p = s.pos[0];
      flyTo(new T.Vector3(p.x, (p.y || 0) + .6, p.z), s.kind === 'animal' ? 7 : 9, homeDir, 1.4);
      select(p, s.groups.length && s.kind === 'plante' ? 1.6 : 1);
      s.glowT = 1; setTimeout(() => { if (!hov || hov.sp !== s) s.glowT = 0; }, 1600);
      return true;
    },
    home() { flyTo(homeT(), homeDist(), homeDir, 1.4); select(null); controls.autoRotate = false; },
    quality() { return quality; },
    setView(v) {
      veiled = v !== 'parcelle';
      if (v === 'parcelle') { controls.autoRotate = false; flyTo(homeT(), homeDist(), homeDir, 1.5); }
      else { select(null); flyTo(homeT(), homeDist() * 1.25, new T.Vector3(.2, .9, .5), 1.5); controls.autoRotate = !RM; }
    },
    clearSel() { select(null); },
    startWorks(b) { withIsle(() => { if (R.works) world.remove(R.works.g); R.works = buildWorks(b); world.add(R.works.g); }); },
    setWorks(b, p) { const w = worlds.ile.works; if (w && w.b === b) w.p = p; },
    finishWorks(b) { const w = worlds.ile.works; if (w && w.b === b) w.ending = true; this.unlock(b, GEO.mode === 'ile'); },
    orogeny(cbs) { if (oro || GEO.mode !== 'ile') return false; startOrogeny(cbs); return true; },
    oroTime() { return oro ? oro.t : null; },
    skipOrogeny() { if (oro) endOrogeny(); },
    setInset(px) { if (px === insetPx) return; insetPx = px; },
    addPlant(id) {
      const ok = addIn(worlds.ile, id);
      const m = GEO.mode;
      if (m !== 'ile' && BIO[id] === m) { addIn(worlds[m], id); const e = extra[m] || (extra[m] = {}); e[id] = (e[id] || 0) + 1; }
      return ok;
    },
    removePlant(id) {
      const ok = removeIn(worlds.ile, id), m = GEO.mode;
      if (m !== 'ile' && worlds[m]) { removeIn(worlds[m], id); const e = extra[m]; if (e && e[id]) e[id]--; }
      return ok;
    },
    highlight(id, on) { const s = species[id]; if (s && (!on || !locked(s.bio))) s.glowT = on ? 1 : 0; },
    setNight,
    // position à l'écran d'un objet visible qui produit de la sève
    sample(weights) {
      const ids = Object.keys(species).filter(id => species[id].kind === 'plante' && !locked(species[id].bio) && (weights[id] || 0) > 0);
      if (!ids.length || flight) return null;
      const id = ids[Math.floor(Math.random() * ids.length)], s = species[id], p = s.pos[Math.floor(Math.random() * s.pos.length)];
      _v.set(p.x, (p.y || 0) + (s.groups.length ? 2.2 : .6), p.z).add(world.position).project(camera);
      if (Math.abs(_v.x) > .95 || Math.abs(_v.y) > .95 || _v.z > 1) return null;
      const r = renderer.domElement.getBoundingClientRect();
      return { id, x: r.left + (_v.x + 1) / 2 * r.width, y: r.top + (1 - _v.y) / 2 * r.height };
    }
  };
})();
