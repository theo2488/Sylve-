// Sylve, moteur 3D : cinématique de Gaïa (montagne).
// La parcelle s'éveille. Une figure de terre, de racines et de prés se lève derrière la montagne, ouvre les yeux et les mains : des rivières de lumière
// gagnent chaque milieu, les saisons passent sur elle comme sur le pays. Puis elle s'incline et redevient paysage.
(function () {
  'use strict';
  const L = window.SylveMythes = window.SylveMythes || {}, PI = Math.PI, TAU = PI * 2;
  const EVEIL = 1.5, MONTE = 2.6, DEBOUT = 7, REGARD = 7.2, OUVRE = 8.9, COULE = 9.8, SAISONS = 10.6, FIN_S = 15.6, RENTRE = 15.4, DUREE = 19.5;
  const HC = [0, 17.4, .7], E = 3.3; // centre et échelle de la tête

  function sculpter(ctx) {
    const { q, hasard: r } = ctx, B = ctx.corps(), { C, mixC, mulC, lisse, clamp, fbm2, bruit } = ctx.G.outils;
    const TERRE = C('#957455'), ARGILE = C('#bd9774'), HUMUS = C('#4a3626'), MOUSSE = C('#4f7a34'), PRE = C('#6d9a3e'), SOMBRE = C('#2f5526'), LEVRE = C('#a9604a'), ECORCE = C('#5b4433');
    const oe = x => [HC[0] + x * .285 * E, HC[1] + .085 * E, HC[2] + .56 * E];
    B.os('racine', null, 0, 6, 0); B.os('buste', 'racine', 0, 9.5, 0); B.os('cou', 'buste', 0, 12.6, .2); B.os('tete', 'cou', 0, 14.4, .4);
    for (const [n, x] of [['G', 1], ['D', -1]]) { B.os('pau' + n, 'tete', ...oe(x)); B.os('av' + n, 'buste', 6.6 * x, 4.2, 1.6); B.os('ma' + n, 'av' + n, 7.3 * x, 8.6, 4.8); B.os('do' + n, 'ma' + n, 7.35 * x, 9.9, 5.4); }
    // ----- tête : une surface en latitude et longitude, plus fine devant, puis les traits en relief -----
    const NX = q === 2 ? 66 : q === 1 ? 44 : 28, NY = q === 2 ? 54 : q === 1 ? 38 : 24, b0 = B.P.length / 3, tete = [];
    const G2 = (x, y, a, b, sx, sy) => Math.exp(-(((x - a) / sx) ** 2) - ((y - b) / sy) ** 2);
    const relief = (x, y) => { const s = Math.abs(x); let d = 0;
      d += .05 * G2(s, y, .24, .27, .2, .06) + .025 * G2(s, y, 0, .5, .4, .2) - .02 * G2(s, y, 0, .26, .07, .07); // arcade, front
      d -= .12 * G2(s, y, .285, .09, .16, .085); // orbite
      d += .035 * G2(s, y, .285, -.035, .14, .035); // paupière du bas
      d += .06 * G2(s, y, 0, .16, .05, .1) + .11 * G2(s, y, 0, .02, .052, .1) + .15 * G2(s, y, 0, -.1, .06, .075) + .1 * G2(s, y, 0, -.16, .062, .045) + .075 * G2(s, y, .08, -.15, .04, .04); // nez
      d -= .03 * G2(s, y, 0, -.25, .05, .04); // sous le nez
      d += .052 * G2(s, y, .05, -.345, .1, .03) + .03 * G2(s, y, .13, -.355, .08, .03) + .07 * G2(s, y, 0, -.445, .14, .04) - .06 * G2(s, y, 0, -.392, .2, .014) - .035 * G2(s, y, .235, -.38, .04, .035); // lèvres
      d -= .035 * G2(s, y, 0, -.54, .13, .035); d += .075 * G2(s, y, 0, -.7, .15, .09); // menton
      d += .06 * G2(s, y, .43, -.04, .15, .12) - .03 * G2(s, y, .37, -.33, .12, .14); return d; }; // pommettes, joues
    for (let j = 0; j <= NY; j++) for (let i = 0; i < NX; i++) {
      const u = i / NX * TAU - PI, th = u - .6 * Math.sin(u), jv = j / NY - .5, ph = (jv - .078 * Math.sin(jv * TAU)) * PI * .985, ry = Math.sin(ph), cp = Math.cos(ph); let x = .69 * cp * Math.sin(th), z = .78 * cp * Math.cos(th), y = ry * (ry < 0 ? .9 : .98);
      const bas = lisse(.05, -.95, y); x *= 1 - .25 * bas; if (z > 0) { z *= 1 - .1 * bas; z = Math.min(z, .62 + (z - .62) * .55) + .04 * bas; } y -= .06 * bas * Math.max(0, Math.cos(th));
      const av = lisse(.1, .45, Math.cos(th)); if (z > 0) z += relief(x, y) * av; const gr = (fbm2(x * 5 + 7, y * 5 + z * 3, 3) - .5) * .035 * (1 - .75 * av * (y > -.6 && y < .4 ? 1 : 0)); x *= 1 + gr; z *= 1 + gr;
      const p = [HC[0] + x * E, HC[1] + y * E, HC[2] + z * E]; tete.push([x, y, z]); B.sommet(p, TERRE, { tete: 1 });
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = b0 + j * NX + i, b = b0 + j * NX + (i + 1) % NX, c = a + NX, d = b + NX; B.I.push(a, b, c, b, d, c); }
    let m = 0; B.peindre((p, n) => { // la peau est un terrain : argile, strates, mousse sur ce qui regarde le ciel
      const [x, y] = tete[m++], s = Math.abs(x), f = fbm2(p[0] * .9 + 9, p[1] * .9, 3), st = Math.sin(p[1] * 7.5 + p[0] * .7 + f * 7) * .5 + .5; let c = mixC(TERRE, ARGILE, lisse(.3, .7, f)); c = mulC(c, .84 + .24 * st);
      c = mixC(c, HUMUS, .5 * lisse(.62, .72, fbm2(p[0] * 1.7 + 31, p[1] * 1.7, 2)));
      c = mixC(c, mixC(MOUSSE, SOMBRE, f * .6), clamp(lisse(.36, .62, n[1] + (f - .5) * 1.1) * .9 * (1 - G2(s, y, .285, .02, .24, .13)) * (1 - G2(s, y, 0, -.3, .3, .3)) + lisse(.44, .6, s + (f - .5) * .3) * .85 + lisse(.42, .6, y + (f - .5) * .3) + lisse(-.62, -.8, y + (f - .5) * .2) * .8, 0, .95));
      c = mixC(c, SOMBRE, .85 * G2(s, y, .285, .3 - .25 * (s - .25) * (s - .25) * 4, .19, .032) * (s > .08 ? 1 : 0)); // sourcils de mousse
      c = mixC(c, LEVRE, .8 * Math.max(G2(s, y, .05, -.35, .15, .03), G2(s, y, 0, -.445, .15, .036))); c = mulC(c, 1 - .6 * G2(s, y, 0, -.392, .21, .014)); return mulC(c, 1 - .35 * G2(s, y, .285, .09, .16, .09)); }, b0);
    for (const [n, x] of [['G', 1], ['D', -1]]) { // yeux clairs, paupières mobiles
      const [ex, ey, ez] = oe(x), R = .128 * E, eg = new THREE.SphereGeometry(R, q === 2 ? 16 : 10, q === 2 ? 12 : 8); eg.rotateX(PI / 2); eg.scale(1.12, .92, .9); eg.translate(ex, ey, ez); B.pose(eg, { tete: 1 }, p => { const d = Math.hypot(p[0] - ex, (p[1] - ey) * 1.15), a = p[2] < ez ? 9 : d / R; return a < .31 ? [.05, .07, .02] : a < .64 ? mixC([1, .72, .22], [.34, .30, .06], lisse(.35, .62, a)) : [.17, .15, .09]; }, 1);
      const pg = new THREE.SphereGeometry(R * 1.09, q === 2 ? 18 : 10, q === 2 ? 8 : 5, 0, TAU, 0, PI * .5); pg.scale(1.14, .96, .95); pg.translate(ex, ey, ez); B.pose(pg, { ['pau' + n]: 1 }, p => mixC(mulC(mixC(TERRE, ARGILE, .5), .9), [.03, .03, .012], lisse(.12, 0, (p[1] - ey) / R) * .95));
    }
    // ----- buste : un manteau de prés et de racines, qui descend en collines -----
    const s = q === 2 ? 40 : q === 1 ? 28 : 18, bB = B.P.length / 3, iB = B.I.length;
    B.tube([{ p: [0, -9, -1], r: [12, 7], os: { racine: 1 } }, { p: [0, -2, -.8], r: [10.4, 5.6], os: { racine: 1 } }, { p: [0, 4, -.5], r: [8.9, 4.4], os: { racine: .6, buste: .4 } }, { p: [0, 8, -.3], r: [7.6, 3.5], os: { buste: 1 } }, { p: [0, 10.5, -.2], r: [6.3, 2.8], os: { buste: 1 } }, { p: [0, 11.9, -.1], r: [4.4, 2.2], os: { buste: 1 } }, { p: [0, 12.7, .05], r: [2.5, 1.65], os: { buste: .7, cou: .3 } }, { p: [0, 13.6, .25], r: [1.42, 1.28], os: { cou: 1 } }, { p: [0, 14.7, .4], r: [1.22, 1.2], os: { cou: .6, tete: .4 } }, { p: [0, 15.8, .4], r: [1.2, 1.2], os: { tete: 1 } }], s, { sub: q === 2 ? 3 : 2, haut: [0, 0, 1], ferme: [0, 0], forme: (a, u) => 1 + (1 - lisse(.62, .8, u)) * (.055 * Math.sin(a * 7 + u * 9) + .035 * Math.sin(a * 13 - u * 14)) });
    B.peindre((p, n) => { const f = fbm2(p[0] * .5 + 4, p[1] * .5 + p[2] * .3, 3), c = mixC(mixC(SOMBRE, PRE, lisse(.3, .7, f + n[1] * .3)), HUMUS, lisse(.35, .0, n[1] + (f - .5) * .9) * .55); return mixC(c, mixC(TERRE, ARGILE, f), lisse(12.7, 13.6, p[1] + (f - .5) * 1.2)); }, bB);
    B.pelage({ r, de: iB, n: q === 2 ? 2400 : q === 1 ? 1000 : 300, large: q === 2 ? .1 : q === 1 ? .16 : .25, leve: 1.1, densite: p => p[1] < 5 ? .1 : p[2] < -.5 ? .15 : 1, long: p => p[1] > 13 ? 0 : .42, sens: (p, n) => [n[0], -.8, n[2] * .3], c(p, n, h, c) { const o = h < .05 ? [.9, .75, .5] : h < .08 ? [.7, .15, .3] : mulC(mixC(c, PRE, .3), .6 + .5 * h); o.pointe = mulC(o, 1.5); return o; } });
    // ----- bras et mains : racines noueuses, paumes offertes -----
    const sp = q === 2 ? 12 : q === 1 ? 9 : 6, noueux = (a, u) => 1 + .1 * Math.sin(a * 3 + u * 11) + .05 * Math.sin(a * 5 - u * 23), bois = p => { const f = bruit(p[0] * 2 + 3, p[1] * 1.6 + p[2]); return mixC(mixC(ECORCE, ARGILE, .25 + .5 * f), MOUSSE, lisse(.62, .75, f) * .7); };
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      const a = 'av' + n, h = 'ma' + n, d = 'do' + n;
      B.tube([{ p: [6 * x, 2.4, .6], r: 1.6, os: { [a]: 1 } }, { p: [6.6 * x, 4.4, 1.9], r: 1.25, os: { [a]: 1 } }, { p: [7.0 * x, 6.6, 3.4], r: .95, os: { [a]: 1 } }, { p: [7.3 * x, 8.5, 4.7], r: [.72, .6], os: { [a]: .5, [h]: .5 } }, { p: [7.32 * x, 9.3, 5.1], r: [.98, .52], os: { [h]: 1 } }, { p: [7.34 * x, 10.1, 5.5], r: [1.12, .46], os: { [h]: 1 } }, { p: [7.36 * x, 10.65, 5.85], r: [.95, .36], os: { [h]: .6, [d]: .4 } }], sp, { sub: q ? 2 : 1, haut: [0, 0, 1], forme: noueux, c: bois });
      const doigt = (bx, by, bz, an, lo, ra, co, os1) => { const A = []; for (let i = 0; i < 5; i++) { const t = i / 4, cu = co * t * t; A.push({ p: [7.35 * x + bx * x + Math.sin(an) * lo * t * x, by + Math.cos(an) * lo * t * .92 - cu * .3, bz + lo * t * .3 + cu], r: ra * (1 - t * .55) * (i === 2 ? 1.12 : 1) * (i === 4 ? .5 : 1), os: { [os1]: 1 } }); } B.tube(A, q === 2 ? 7 : 5, { sub: q === 2 ? 2 : 1, haut: [0, 0, 1], c: bois }); };
      [[-.82, .1, 1.75], [-.3, .02, 2.15], [.25, -.04, 2.05], [.76, -.12, 1.65]].forEach(([o, w, l], i) => doigt(-o, 10.5, 5.8, -o * .28 - w, l, .27, .75, d)); doigt(-.95, 9.35, 5.2, -.95, 1.7, .31, .6, h);
    }
    // ----- chevelure : lianes et racines qui coulent sur les épaules, feuillées -----
    const bH = B.I.length, NL = q === 2 ? 30 : q === 1 ? 20 : 13;
    for (let i = 0; i < NL; i++) {
      const f = i / (NL - 1), an = lerpA(-2.0, 2.0, f) + (r() - .5) * .16, sx = Math.sin(an), cx = Math.cos(an), c = Math.abs(an) / 2, k = r(), lo = 5.4 + k * 3.4, x0 = sx * .62 * E, y0 = HC[1] + (.62 + .3 * cx) * E, z0 = HC[2] + (-.18 + .28 * cx * (1 - c)) * E, si = Math.sign(sx) || 1;
      const A = []; for (let j = 0; j < 7; j++) { const t = j / 6, o = Math.sin(t * (4 + k * 3) + i * 2.3) * .62 * t; A.push({ p: [x0 + si * (1.25 * Math.sin(Math.min(1, t * 1.7) * PI / 2) + 1.9 * t * t) * (.55 + .45 * Math.abs(sx)) + o, y0 - lo * 1.12 * t * (.25 + .75 * t) - .3 * t, z0 - (.5 + .9 * (1 - Math.abs(sx))) * t - .7 * t * t * (1 - k) + o * .5 + (Math.abs(sx) > .8 ? 1.0 * t : 0)], r: (.34 + .34 * r()) * (1 - t * .72) + .05, os: t < .4 ? { tete: 1 } : { tete: 1 - (t - .4) * 1.4, buste: (t - .4) * 1.4 + .01 } }); }
      B.tube(A, q === 2 ? 7 : 5, { sub: q === 2 ? 2 : 1, haut: [0, 0, 1], c: p => mixC(ECORCE, SOMBRE, .35 + .5 * bruit(p[0] * 2, p[1] * 2)) });
    }
    const couronne = [], nA = q === 2 ? 46 : q === 1 ? 28 : 15; for (let i = 0; i < nA; i++) { const a = i * 2.39996, d = Math.sqrt((i + .5) / nA), cx = Math.sin(a) * d * .66, cz = Math.cos(a) * d * .52 - .06, y = .98 * Math.sqrt(Math.max(.1, 1 - (cx / .7) ** 2 - (cz / .8) ** 2)) - .05, X = HC[0] + cx * E, Y = HC[1] + y * E, Z = HC[2] + cz * E, h = .8 + r() * 1.3 + .7 * (1 - d); if (r() < .6) couronne.push([X, Y, Z, h, .34 + r() * .16, { tete: 1 }]); else { const c = mulC(mixC(SOMBRE, PRE, .3 + r() * .7), .8 + r() * .3), R = .32 + r() * .3; B.boule(X, Y + h * .42, Z, R, R * .9, R, { tete: 1 }, p => mulC(c, .65 + .6 * lisse(-R, R, p[1] - Y - h * .42)), 0, q ? 1 : 0); } }
    B.pelage({ r, de: bH, n: q === 2 ? 4700 : q === 1 ? 1900 : 700, large: q === 2 ? .15 : q === 1 ? .21 : .33, leve: .75, long: p => p[1] > HC[1] + 2.4 ? .3 : .42, sens: (p, n) => [n[0] * .4 + Math.sin(p[1] * 3) * .4, -1, .25], c(p, n, h) { const c = h < .07 ? [.85, .8, .7] : h < .11 ? [.75, .22, .35] : mixC(SOMBRE, PRE, h * 1.05), o = mulC(c, .8 + .3 * h); o.pointe = mulC(c, 1.45); return o; } });
    // ----- couronne : une petite forêt sur le front, des arbres aux épaules -----
    const cone = (x, y, z, h, e, w) => { const nt = q === 2 ? 3 : 2; for (let i = 0; i < nt; i++) { const g = new THREE.ConeGeometry(e * (1 - i * .24), h * .52, q === 2 ? 7 : 5); g.translate(x, y + h * (.3 + i * .22), z); const k = .75 + r() * .4; B.pose(g, w, p => mulC([.07, .17, .08], k * (p[1] > y + h * (.4 + i * .22) ? 1.5 : 1))); } };
    couronne.forEach(a => cone(...a));
    for (let i = 0; i < (q === 2 ? 30 : q === 1 ? 18 : 8); i++) { const x = (r() < .5 ? -1 : 1) * (2.6 + r() * 3.6), z = -.6 + r() * 1.6; cone(x, 12.55 - Math.pow(Math.abs(x) / 6.6, 2.4) * 2.4 - .35, z, .9 + r() * .8, .32 + r() * .14, { buste: 1 }); }
    // fleurs au front et au col
    const TE = [[.95, .85, .7], [1, .55, .08], [.85, .2, .35], [.5, .4, .95]]; for (let i = 0; i < (q === 2 ? 46 : q === 1 ? 28 : 14); i++) { const a = (r() - .5) * 3.4, h = i % 3 === 0, x = h ? (r() - .5) * 5.4 : Math.sin(a) * .66 * E, y = h ? 12.9 - Math.abs(x) * .36 : HC[1] + (.6 + .16 * Math.cos(a) + r() * .16) * E, z = h ? 1.55 : HC[2] + (.55 * Math.cos(a) + .06) * E; B.boule(x, y, z, .1 + r() * .1, .1 + r() * .08, .1, h ? { buste: 1 } : { tete: 1 }, TE[i % 4], .25, 0); }
    B.maillage({ rugosite: .92, reflet: .5, ombre: false, grain: .55, roche: [2.1, .55] }); return B;
  }
  const lerpA = (a, b, t) => a + (b - a) * t;

  L.gaia = {
    duree: DUREE, milieu: 'montagne', image: 11.4 / DUREE, entree: 2.2, sortie: 2.4,
    creer(ctx) {
      const { T, G, q, geo, sol, hauteur, hasard: r, courbe, rampe } = ctx, { clamp, lisse, lerp } = G.outils, CE = G.CENTERS, MT = geo.MT, HM = geo.hm * 8.3;
      const grp = new T.Group(), B = sculpter(ctx), me = B.mesh; grp.add(me);
      const ux = -.49, uz = .872, px = uz, pz = -ux; // de la montagne vers la caméra ; px, pz : vers la droite de l'image
      const base = [MT.x - ux * 7.2, MT.z - uz * 7.2], cap = Math.atan2(ux, uz), en = (a, l) => [MT.x + ux * a + px * l, MT.z + uz * a + pz * l];
      me.rotation.y = cap;
      // ---------- rivières de lumière : de la montagne vers chaque milieu ----------
      const COUL = { foret: [.35, 1.5, .4], prairie: [1.6, 1.15, .3], friche: [1.7, .75, .25], bocage: [.8, 1.5, .3], mare: [.25, .95, 1.9], ripisylve: [.3, 1.2, 1.9], tourbiere: [1.2, .55, 1.5], marais: [.25, 1.5, 1.35] }, ri = [], an = [], pied = 7.5;
      const pt = (b, i) => { const c = CE[b], a = Math.atan2(c[0] - MT.x, c[1] - MT.z), d0 = [MT.x + Math.sin(a) * 2.6, MT.z + Math.cos(a) * 2.6], n = Math.hypot(c[0] - d0[0], c[1] - d0[1]), w = [Math.cos(a), -Math.sin(a)], P = [d0]; for (let k = 1; k < 7; k++) { const f = k / 7, o = Math.sin(f * PI * 2.6 + i * 1.9) * Math.min(3.2, n * .13); P.push([lerp(d0[0], c[0], f) + w[0] * o, lerp(d0[1], c[1], f) + w[1] * o]); } P.push(c.slice()); return P; };
      let i0 = 0; for (const b in COUL) { const pts = b === 'ripisylve' ? [[MT.x - 1.5, MT.z + 1.5]].concat(geo.STREAM.map(p => p.slice())) : pt(b, i0), n = pts.length, lon = pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0), du = .9 + lon * .055, t0 = COULE + i0 * .09; ri.push({ pts, large: f => .55 + .25 * Math.sin(f * 9 + i0) * f, c: COUL[b], t0, duree: du, vie: 7.2 - i0 * .09 }); const c = pts[n - 1], m = CE[b]; an.push({ p: [m[0], hauteur(m[0], m[1]) + .35, m[1]], dir: [0, 1, 0], t0: t0 + du * .85, vie: 2.2, r0: .5, r1: 7, c: COUL[b].map(v => v * .8), ep: .2, a: .6 }, { p: [m[0], hauteur(m[0], m[1]) + .4, m[1]], dir: [0, 1, 0], t0: t0 + du * .85 + .5, vie: 2.4, r0: .5, r1: 5, c: COUL[b].map(v => v * .8), ep: .25, a: .4 }); i0++; }
      const riv = ctx.trainees(ri); grp.add(riv);
      // l'éveil : des anneaux descendent de la montagne
      for (let i = 0; i < 3; i++) an.push({ p: [MT.x, 1.2 + i * .1, MT.z], dir: [0, 1, 0], t0: EVEIL + i * .45, vie: 3, r0: 4, r1: 30 - i * 5, c: [1.3, .95, .4], ep: .09, a: .5 });
      const anneaux = ctx.onde(an); grp.add(anneaux);
      // ---------- particules : éveil, terre qui tombe, puis pétales, pollen, feuilles et neige au fil des saisons ----------
      const pa = [], W = geo.W, DP = geo.DP;
      for (let i = 0; i < 150; i++) { const x = (r() * 2 - 1) * (W - 2), z = (r() * 2 - 1) * (DP - 2), d = Math.hypot(x - MT.x, z - MT.z); pa.push({ p: [x, hauteur(x, z) + .2, z], v: [0, .5 + r() * .7, 0], t0: EVEIL + .2 + d * .055 + r() * .6, vie: 2.2 + r() * 1.6, taille: .12 + r() * .14, c: r() < .5 ? [1.7, 1.2, .4] : [.7, 1.5, .5], tour: .35 }); }
      for (let i = 0; i < 60; i++) { const l = (r() - .5) * 22, x = base[0] + px * l + ux * 3, z = base[1] + pz * l + uz * 3; pa.push({ p: [x, 1.5 + r() * 5, z], v: [(r() - .5) * 2, .6 + r() * 1.4, (r() - .5) * 2], t0: MONTE + .1 + r() * 3.6, vie: 2.4 + r() * 2, taille: 2 + r() * 2.6, c: [.50, .41, .32], add: .05, a: .42, forme: 'fumee' }); }
      for (let i = 0; i < 46; i++) { const l = (r() - .5) * 20, x = base[0] + px * l + ux * 3, z = base[1] + pz * l + uz * 3; pa.push({ p: [x, 1 + r() * 6, z], v: [(r() - .5) * 2, .6 + r() * 1.2, (r() - .5) * 2], t0: RENTRE + .5 + r() * 2, vie: 1.8 + r() * 1, taille: 1.8 + r() * 2.2, c: [.55, .56, .36], add: .2, a: .36, forme: 'fumee' }); }
      for (let i = 0; i < 12; i++) { const c = r() * TAU, v = 4 + r() * 2; pa.push({ p: [MT.x + (r() - .5) * 9, 4 + r() * 5, MT.z + (r() - .5) * 6], v: [Math.sin(c) * v, 1 + r(), Math.cos(c) * v], t0: MONTE - .1 + r() * .8, vie: 5, taille: .4 + r() * .15, c: [.03, .03, .035], add: 0, forme: 'oiseau', cle: 1 }); }
      const pas5 = (FIN_S - SAISONS) / 4, GE = [{ c: [[1, .62, .74], [1, .9, .92]], f: 'feuille', g: .1, n: 90, s: .2 }, { c: [[1.8, 1.4, .4], [1.4, 1.6, .5]], f: 'rond', g: -.06, n: 70, s: .16 }, { c: [[.85, .30, .05], [.95, .52, .08], [.6, .12, .05]], f: 'feuille', g: .22, n: 110, s: .24 }, { c: [[1.2, 1.3, 1.5]], f: 'rond', g: .16, n: 150, s: .13 }];
      GE.forEach((e, k) => { for (let i = 0; i < e.n; i++) { const a = 8 + r() * 26, l = (r() - .5) * (a * .3 + 26), [x, z] = en(a, l); pa.push({ p: [x, hauteur(x, z) + (k === 1 ? .5 : 3) + r() * 11, z], v: [.9 + r() * .8, (k === 1 ? .5 : -.5) - r() * .5, .5 * (r() - .3)], t0: SAISONS - .5 + k * pas5 + r() * pas5 * .9, vie: 1.7 + r() * .9, taille: e.s * (.7 + r() * .8), c: e.c[i % e.c.length], add: k === 1 ? 1 : k === 3 ? .4 : 0, forme: e.f, g: e.g, tour: .4 }); } });
      for (let i = 0; i < 90; i++) { const l = (r() - .5) * 15; pa.push({ p: [base[0] + px * l + ux * 3, 8 + r() * 11, base[1] + pz * l + uz * 3], v: [(r() - .5) * 1.5 + ux, .3 + r() * .8, (r() - .5) * 1.5 + uz], t0: RENTRE + .3 + r() * 1.8, vie: 2 + r() * 1.2, taille: .2 + r() * .24, c: r() < .5 ? [1.5, 1.2, .5] : [.5, .95, .25], forme: r() < .6 ? 'feuille' : 'rond', tour: .5, add: .6 }); }
      const part = ctx.particules(pa); grp.add(part);
      const halo = ctx.lueurs(5); grp.add(halo); const O = new T.Vector3();
      const local = (x, y, z) => O.set(x, y, z).applyMatrix4(me.matrix);

      const haut = courbe([[0, -23], [MONTE, -23], [MONTE + 1.4, -16], [DEBOUT - .9, -1.2], [DEBOUT, 0], [RENTRE, 0], [RENTRE + .7, -1.2], [RENTRE + 2.6, -22], [DUREE, -24]]);
      function poser(t) {
        const y = haut(t), resp = Math.sin(t * 1.15), mt = rampe(t, MONTE, MONTE + .6, DEBOUT - .8, DEBOUT + .2), off = rampe(t, OUVRE - .3, OUVRE + 1.5, RENTRE - .2, RENTRE + 1.1), oeil = rampe(t, REGARD, REGARD + 1.3, RENTRE - .5, RENTRE + .4), adieu = lisse(RENTRE - .5, RENTRE + .8, t), leve = lisse(DEBOUT - 2.4, DEBOUT + .3, t);
        me.position.set(base[0], y + .06 * mt * Math.sin(t * 29), base[1]); me.rotation.y = cap + .05 * mt * Math.sin(t * .9);
        B.tourne('buste', .02 * resp + .05 * adieu, 0, .008 * resp); B.b.buste.scale.set(1 + .006 * resp, 1, 1 + .014 * resp);
        const tour = .2 * Math.sin((t - OUVRE) * .55) * off; B.tourne('cou', .16 * (1 - leve) + .1 * adieu, tour * .4, 0); B.tourne('tete', .34 * (1 - leve) + .07 * leve + .26 * adieu + .012 * resp, tour, .05 * Math.sin((t - OUVRE) * .5) * off);
        const cli = rampe(t, 13.1, 13.2, 13.24, 13.42), pau = .54 * oeil * (1 - cli); B.tourne('pauG', .62 - pau, 0, .06); B.tourne('pauD', .62 - pau, 0, -.06);
        for (const [n, x] of [['G', 1], ['D', -1]]) { B.tourne('av' + n, .95 * (1 - off) - .06 * off + .02 * resp, 0, x * (.12 * (1 - off) - .24 * off)); B.tourne('ma' + n, .5 * (1 - off) + .55 * off, x * -.1 * off, -x * .42 * off); B.tourne('do' + n, .55 * (1 - off) + .18 * off + .05 * Math.sin(t * 1.3 + x), 0, 0); }
        me.updateMatrix(); me.visible = y > -22.5; me.updateMatrixWorld(true);
        const bo = .22 + .35 * oeil; B.u.uBordC.value.set(1.0 * bo, .82 * bo, .45 * bo); B.u.uLum.value = .12 + 1.1 * oeil; const e = lisse(RENTRE + .9, RENTRE + 2.7, t); B.u.uDis.value = e * .8; B.u.uDisC.value.set(1.6, 1.5, .5);
        local(0, HC[1] + .8, -3.5); halo.poser(0, O.x, O.y, O.z, leve > .01 && y > -14 ? 13 : 0, .42 * leve * (1 - adieu), .32 * leve * (1 - adieu), .16 * leve * (1 - adieu));
        for (const [i, n] of [[1, 'G'], [2, 'D']]) { B.monde('do' + n, O); if (grp.parent && grp.parent.parent) O.sub(grp.parent.parent.position); const p = off * (.8 + .2 * Math.sin(t * 2.4 + i)); halo.poser(i, O.x + ux * .8, O.y + .9, O.z + uz * .8, p > .01 ? 3 : 0, .9 * p, .72 * p, .3 * p); }
        const c = rampe(t, EVEIL - .3, EVEIL + .5, MONTE + .6, MONTE + 2); halo.poser(3, MT.x, HM + .4, MT.z, c > .01 ? 5 : 0, 1.0 * c, .75 * c, .32 * c); const cf = rampe(t, COULE - .5, COULE + .3, FIN_S - 1, FIN_S + .6); halo.poser(4, MT.x, HM - .4, MT.z, cf > .01 ? 6.5 : 0, .55 * cf, .5 * cf, .28 * cf);
      }
      // caméra : (recul depuis la montagne, côté, hauteur), puis ce qu'elle regarde (côté, hauteur, avancée)
      const cp = courbe([[0, [34, -7, 6.4]], [.12, [32, -5, 5.6]], [.34, [29, -1, 6.6]], [.44, [27, .6, 8.6]], [.5, [29, 1.2, 9.6]], [.6, [38, 2.6, 15]], [.8, [41, -2.5, 17]], [.9, [38, -5, 14]], [1, [36, -7, 11]]]);
      const cq = courbe([[0, [0, 4.5, 0]], [.12, [0, 5.6, 0]], [.34, [0, 11.2, -4]], [.44, [0, 15.2, -6]], [.5, [0, 13.8, -5]], [.6, [0, 7.8, 4]], [.8, [-1, 7.6, 4]], [.9, [0, 6.4, 1]], [1, [0, 4, 2]]]), cf = courbe([[0, 44], [.12, 44], [.34, 42], [.44, 27], [.5, 32], [.6, 46], [1, 44]]);
      const POIDS = t => { const x = clamp((t - SAISONS) / pas5, 0, 4), w = [0, 0, 0, 0]; const i = Math.min(3, Math.floor(x)), f = lisse(.55, 1, x - i); w[i % 4] += 1 - f; w[(i + 1) % 4] += f; return w; };
      const CIEL = [[.60, .52, .44], [.74, .56, .32], [.62, .40, .28], [.52, .58, .70]];
      // des sapins très nombreux cacheraient la montagne, les mains et les rivières : on n'en garde que quelques-uns
      const bois = ctx.arbres.filter(a => Math.hypot(a.x - MT.x, a.z - MT.z) < 12), ga = new Set(ctx.clairsemer(bois, 4)), ecarte = a => Math.hypot(a.x - MT.x, a.z - MT.z) < 12 && !ga.has(a);
      return {
        objet: grp, ecarte,
        maj(t) { poser(t); part.maj(t); riv.maj(t); anneaux.maj(t); },
        camera(k) {
          const p = cp(k), a = cq(k), [x, z] = en(p[0], p[1]), [X, Z] = en(a[2], a[0]), t = k * DUREE, se = rampe(t, MONTE, MONTE + .8, DEBOUT - 1, DEBOUT) * .05;
          return { pos: [x + se * Math.sin(t * 47), p[2] + se * Math.sin(t * 53), z], cible: [X, a[1] + se * Math.sin(t * 61), Z], fov: cf(k) };
        },
        lumiere(k) {
          const t = k * DUREE, w = POIDS(t), ba = [0, 1, 2].map(i => CIEL.reduce((s, c, j) => s + c[i] * w[j], 0)), e = rampe(t, EVEIL, EVEIL + 1.5, RENTRE, 18.5), a = cap + .72, on = clamp((t - EVEIL) / 2.6, 0, 1), on2 = clamp((t - COULE) / 3, 0, 1);
          return { teinte: [1.05, 1, .92], force: .8 + .1 * w[1], ambiance: 1.05, dir: [Math.sin(a), .56, Math.cos(a)], saison: w, ciel: { nuit: .12, bas: ba, haut: [.13, .21, .38], voile: .86 * e, halo: .5, haloC: [1.2, .85, .45], brume: 1.9 },
            onde: on > 0 && on < 1 ? { x: MT.x, z: MT.z, k: on, force: 1.8, couleur: [1.5, 1.15, .5] } : on2 > 0 && on2 < 1 ? { x: MT.x, z: MT.z, k: on2, force: 1.3, couleur: [.9, 1.4, .6] } : null };
        }
      };
    }
  };
})();
