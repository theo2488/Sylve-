// Sylve, moteur 3D : cinématique du dodo (friche).
// Une île affleure dans une brume dorée. Le dodo en descend, découvre la friche ; les plantes jaillissent sous ses pas. Puis il repart et s'efface en plumes de lumière.
(function () {
  'use strict';
  const L = window.SylveMythes = window.SylveMythes || {}, PI = Math.PI, TAU = PI * 2;
  const VIENT = 2.3, FLAIRE = 6.2, REPART = 8, SALUE = 10.3, TOURNE = 12.4, LOIN = 15.6, EFFACE = 14.1, DUREE = 18, TAILLE = 1.3;

  function sculpter(ctx) {
    const { q, hasard: r } = ctx, B = ctx.corps(), { C, mixC, mulC, lisse } = ctx.G.outils;
    const GRIS = C('#8d8177'), BRUN = C('#6b5747'), CLAIR = C('#c9bba4'), FACE = C('#a99a8b'), BEC = C('#c8b27a'), BOUT = C('#5c3a2a'), PATTE = C('#c79a45'), NOIR = [.01, .009, .008];
    B.os('racine', null, 0, .62, 0); B.os('corps', 'racine', 0, .62, .02); B.os('croupe', 'corps', 0, .7, -.36);
    B.os('cou1', 'corps', 0, .8, .33); B.os('cou2', 'cou1', 0, .925, .4); B.os('cou3', 'cou2', 0, 1.0, .4); B.os('tete', 'cou3', 0, 1.075, .41); B.os('bec', 'tete', 0, 1.06, .56);
    for (const [n, x] of [['G', 1], ['D', -1]]) { B.os('aile' + n, 'corps', .27 * x, .72, .1); B.os('ha' + n, 'corps', .15 * x, .5, -.04); B.os('ge' + n, 'ha' + n, .18 * x, .36, .1); B.os('ja' + n, 'ge' + n, .17 * x, .2, -.05); B.os('pi' + n, 'ja' + n, .17 * x, .035, .02); }
    const s = q === 2 ? 18 : q === 1 ? 12 : 9, sub = q === 2 ? 3 : 2;
    const robe = p => { const d = lisse(.4, .85, p[1]) * lisse(.35, .05, p[2]); let c = mixC(GRIS, BRUN, d * .8); c = mixC(c, CLAIR, lisse(.5, .32, p[1]) * .75); return mulC(c, .88 + .2 * Math.sin(p[2] * 31 + p[1] * 19) * Math.sin(p[0] * 27)); };
    const debut = 0;
    B.tube([
      { p: [0, .74, -.5], r: [.05, .05], os: { croupe: 1 } }, { p: [0, .72, -.43], r: [.15, .15], os: { croupe: 1 } }, { p: [0, .68, -.26], r: [.27, .27], os: { croupe: .4, corps: .6 } }, { p: [0, .62, -.04], r: [.325, .335], os: { corps: 1 } },
      { p: [0, .63, .16], r: [.31, .325], os: { corps: 1 } }, { p: [0, .71, .31], r: [.225, .24], os: { corps: .6, cou1: .4 } }, { p: [0, .85, .385], r: [.135, .145], os: { cou1: 1 } }, { p: [0, .98, .405], r: [.1, .105], os: { cou1: .5, cou2: .5 } }, { p: [0, 1.12, .4], r: [.085, .09], os: { cou2: .5, cou3: .5 } }, { p: [0, 1.25, .405], r: [.085, .085], os: { cou3: .5, tete: .5 } }
    ], s, { c: robe, sub, haut: [0, 1, -.4] });
    for (const [n, x] of [['G', 1], ['D', -1]]) B.boule(.3 * x, .69, .07, .04, .1, .15, { ['aile' + n]: 1 }, mulC(GRIS, .8), 0, 1);
    const fin = B.I.length, mT = B.P.length / 3;
    B.tube([{ p: [0, 1.3, .315], r: [.05, .05], os: { tete: 1 } }, { p: [0, 1.325, .37], r: [.095, .095], os: { tete: 1 } }, { p: [0, 1.33, .45], r: [.11, .108], os: { tete: 1 } }, { p: [0, 1.315, .53], r: [.092, .088], os: { tete: 1 } }, { p: [0, 1.3, .6], r: [.062, .064], os: { tete: 1 } }], s, { sub, c: p => mixC(GRIS, FACE, lisse(.4, .47, p[2])) });
    // bec : étroit au milieu, renflé puis crochu au bout
    B.tube([{ p: [0, 1.3, .57], r: [.06, .062], os: { tete: 1 } }, { p: [0, 1.305, .66], r: [.042, .046], os: { tete: 1 } }, { p: [0, 1.31, .75], r: [.04, .05], os: { tete: 1 } }, { p: [0, 1.295, .835], r: [.042, .058], os: { tete: 1 } }, { p: [0, 1.245, .895], r: [.034, .048], os: { tete: 1 } }, { p: [0, 1.185, .9], r: [.016, .022], os: { tete: 1 } }, { p: [0, 1.155, .892], r: [.004, .005], os: { tete: 1 } }], q === 2 ? 12 : 8, { sub, c: p => mixC(mixC(FACE, BEC, lisse(.6, .7, p[2])), BOUT, lisse(.8, .87, p[2])) });
    B.tube([{ p: [0, 1.262, .55], r: [.05, .026], os: { bec: 1 } }, { p: [0, 1.255, .68], r: [.032, .02], os: { bec: 1 } }, { p: [0, 1.245, .8], r: [.03, .02], os: { bec: 1 } }, { p: [0, 1.232, .855], r: [.012, .01], os: { bec: 1 } }], 8, { sub: 1, c: p => mixC(mulC(BEC, .75), BOUT, lisse(.76, .85, p[2])) });
    for (const x of [-1, 1]) { B.boule(.092 * x, 1.345, .475, .026, .026, .024, { tete: 1 }, mulC(CLAIR, .9), 0, 1); B.boule(.104 * x, 1.347, .48, .0195, .0195, .0185, { tete: 1 }, [.55, .32, .06], .15, 1); B.boule(.114 * x, 1.349, .484, .012, .0125, .012, { tete: 1 }, NOIR, 0, 1); B.boule(.123 * x, 1.355, .489, .0035, .0035, .0035, { tete: 1 }, [1, 1, 1], 1.5, 0); B.boule(.038 * x, 1.325, .71, .006, .005, .016, { tete: 1 }, NOIR, 0, 0); }
    B.bosses([[.09, 1.385, .47, .04, .012], [-.09, 1.385, .47, .04, .012], [0, 1.38, .4, .07, .01]], mT);
    // plume : lame pliée en deux le long de son axe, courbée
    const plume = (o, d, n, lo, la, co, w, c0, c1) => { const N = 4, P = [], I = [], v = new THREE.Vector3(...d).normalize(), u = new THREE.Vector3(...n).normalize(), l = new THREE.Vector3().crossVectors(v, u).normalize(); u.crossVectors(l, v); for (let i = 0; i <= N; i++) { const t = i / N, e = la * Math.sin(Math.min(1, t * .85 + .18) * PI) * (i === N ? .15 : 1), a = co * t; const x = Math.sin(a) / (co || 1) * lo * (co ? 1 : 0) + (co ? 0 : t * lo), y = co ? (1 - Math.cos(a)) / co * lo : 0; for (const s of [-1, 0, 1]) { P.push(o[0] + v.x * x + u.x * (y - Math.abs(s) * e * .35) + l.x * s * e, o[1] + v.y * x + u.y * (y - Math.abs(s) * e * .35) + l.y * s * e, o[2] + v.z * x + u.z * (y - Math.abs(s) * e * .35) + l.z * s * e); } } for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) { const a = i * 3 + s; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); let k = 0; B.pose(g, w, () => mixC(c0, c1, Math.floor(k++ / 3) / N)); };
    // petites ailes inutiles et panache frisé
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      for (let i = 0; i < 9; i++) plume([(.335 + (i % 3) * .008) * x, .765 - (i % 5) * .035, .12 - i * .018], [.1 * x, -.4 - (i % 5) * .08, -1], [x, .2, 0], .27 - (i % 5) * .012, .04, .5, { ['aile' + n]: 1 }, mulC(CLAIR, .75), mulC(CLAIR, 1.25));
    }
    for (let i = 0; i < 9; i++) { const a = (i - 4) / 4; plume([.05 * a, .8, -.46], [a * .55, 1 - Math.abs(a) * .3, -.75], [0, .3, -1], .3 + .06 * Math.cos(a * 2), .055, 2.3, { croupe: 1 }, mulC(CLAIR, .9), mulC(CLAIR, 1.5)); }
    const sp = q === 2 ? 9 : 6, pc = p => mulC(PATTE, .72 + .34 * (Math.sin(p[1] * 190) > 0 ? 1 : .55));
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      B.tube([{ p: [.14 * x, .54, -.03], r: [.13, .14], os: { corps: .5, ['ha' + n]: .5 } }, { p: [.17 * x, .4, .06], r: [.105, .115], os: { ['ha' + n]: .6, ['ge' + n]: .4 } }, { p: [.175 * x, .3, .035], r: [.07, .075], os: { ['ge' + n]: 1 } }, { p: [.172 * x, .23, -.02], r: [.045, .048], os: { ['ge' + n]: 1 } }], sp, { haut: [0, 0, 1], sub: 1, c: robe });
      B.tube([{ p: [.171 * x, .25, -.005], r: [.036, .038], os: { ['ge' + n]: 1 } }, { p: [.17 * x, .2, -.045], r: [.042, .042], os: { ['ge' + n]: .5, ['ja' + n]: .5 } }, { p: [.17 * x, .11, -.012], r: [.034, .036], os: { ['ja' + n]: 1 } }, { p: [.17 * x, .04, .02], r: [.038, .034], os: { ['ja' + n]: .4, ['pi' + n]: .6 } }], sp, { haut: [0, 0, 1], sub: q ? 2 : 1, c: pc });
      for (const [a, l] of [[0, .19], [.6, .16], [-.6, .16], [PI, .09]]) { const dx = Math.sin(a), dz = Math.cos(a), X = .17 * x; B.tube([{ p: [X, .035, .02], r: .028, os: { ['pi' + n]: 1 } }, { p: [X + dx * l * .55, .03, .02 + dz * l * .55], r: .023, os: { ['pi' + n]: 1 } }, { p: [X + dx * l, .02, .02 + dz * l], r: .018, os: { ['pi' + n]: 1 } }, { p: [X + dx * (l + .05), .006, .02 + dz * (l + .05)], r: .004, os: { ['pi' + n]: 1 }, c: BOUT }], 5, { sub: 1, c: p => pc([0, p[0] + p[2], 0]) }); }
    }
    // cou court et épais, grosse tête : le dessin ci-dessus est tassé, puis la tête agrandie
    for (let i = 0; i < B.P.length; i += 3) { let y = B.P[i + 1]; const z = B.P[i + 2]; if (y > .85 && z > .2) { y = y < 1.25 ? .85 + (y - .85) * .55 : y - .18; const k = lisse(.98, 1.08, y) * .3; B.P[i] *= 1 + k + .16 * lisse(.84, .92, y) * (1 - lisse(1, 1.06, y)); B.P[i + 1] = 1.08 + (y - 1.08) * (1 + k); B.P[i + 2] = .42 + (z - .42) * (1 + k * 1.15); } }
    // plumage : courtes plumes larges, couchées, plus duveteuses au ventre
    B.pelage({ r, de: debut, fin, n: q === 2 ? 3000 : q === 1 ? 1300 : 420, large: q === 2 ? .026 : q === 1 ? .038 : .062, leve: .2, densite: p => p[1] > .9 ? 1.6 : 1, long: p => p[1] > 1.02 ? .022 : p[1] > .85 ? .05 : p[1] < .42 ? .085 : .075, sens: p => p[1] > .85 ? [0, -1, -.15] : [0, -.5, -1], c(p, n, h, c) { const k = .72 + h * .5, o = [c[0] * k, c[1] * k, c[2] * k]; o.pointe = [c[0] * 1.2 * k + .01, c[1] * 1.18 * k + .01, c[2] * 1.15 * k + .01]; return o; } });
    B.maillage({ rugosite: .75, reflet: .55, grain: 7 }); return B;
  }

  // L'île : un morne de basalte, une plage claire, quelques palmes ; couleurs déjà noyées dans la brume dorée
  function ile(T, G, r, q) {
    const { bruit, lisse, mixC } = G.outils, N = q === 2 ? 44 : q === 1 ? 30 : 20, M = q === 2 ? 14 : 9, P = [], C = [], I = [];
    const H = (x, z) => { const d = Math.hypot(x / 15, z / 7), pic = (cx, l, h, p) => h * Math.pow(Math.max(0, 1 - Math.hypot((x - cx) / l, z / (l * .8))), p); return (1 - lisse(.55, 1, d)) * (.5 + 1.1 * bruit(x * .7 + 9, z * .7)) + pic(-2.6, 5.6, 8.6, .8) * (.82 + .3 * bruit(x * 1.7, z)) + pic(3.4, 5, 5.4, .75) * (.8 + .35 * bruit(x * 1.9 + 4, z)) + pic(8.4, 3.6, 2.4, 1) - .35 * lisse(.9, 1.1, d); };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const x = (i / N - .5) * 32, z = (j / M - .5) * 15, y = H(x, z), e = .3, nx = H(x - e, z) - H(x + e, z), nl = 1 / Math.hypot(nx, 2 * e), lu = .5 + .5 * nx * nl, ro = lisse(.6, 1.6, Math.abs(nx) / (2 * e)); let c = mixC([.24, .30, .12], [.36, .26, .20], ro); if (y < .5) c = mixC([.95, .74, .46], c, lisse(.12, .5, y)); const k = .5 + .95 * lu; P.push(x, y, z); C.push(c[0] * k, c[1] * k, c[2] * k); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    // palmiers et ébéniers en silhouette
    let n = P.length / 3; const tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(...k); I.push(n, n + 1, n + 2); n += 3; };
    for (let i = 0; i < (q === 2 ? 34 : 18); i++) { const x = (r() - .5) * 25, z = 1 + r() * 3.6, y = H(x, z); if (y < .15) continue; const h = 1 + r() * 1.1, p = (r() - .5) * .6, k = [.13, .15, .07]; tri([x - .05, y, z], [x + .05, y, z], [x + p, y + h, z], [.2, .14, .09]); for (let j = 0; j < 7; j++) { const a = j / 7 * PI * 1.25 - .4, l = .55 + r() * .2, cx = x + p, cy = y + h, mx = cx + Math.cos(a) * l * .55, my = cy + Math.sin(a) * l * .5 + .1; tri([cx, cy, z], [mx, my + .06, z], [mx, my - .05, z], k); tri([mx, my + .06, z], [cx + Math.cos(a) * l, cy + Math.sin(a) * l * .35 - .12, z], [mx, my - .05, z], k); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const U = { uA: { value: 0 }, uV: { value: new T.Vector3(.74, .46, .22) } };
    const m = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, vertexColors: true, uniforms: U, vertexShader: 'varying vec3 vC; varying float vY; void main(){ vC = color; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec3 vC; varying float vY; uniform float uA; uniform vec3 uV; void main(){ float b = smoothstep( -.4, 2.6, vY ); gl_FragColor = vec4( mix( uV * .8, vC, .46 + .36 * b ), uA * smoothstep( -.3, .8, vY ) );\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
    const o = new T.Mesh(g, m); o.renderOrder = -5; o.force = a => { U.uA.value = a; o.visible = a > .004; }; return o;
  }

  L.dodo = {
    duree: DUREE, milieu: 'friche', image: 9.6 / DUREE, sansFaune: true,
    creer(ctx) {
      const { T, G, q, geo, centre: c, sol, hauteur, hasard: r, courbe, pas, chemin, rampe, libre } = ctx, { clamp, lisse, lerp, C } = G.outils;
      const grp = new T.Group(), B = sculpter(ctx), me = B.mesh; me.scale.setScalar(TAILLE); grp.add(me);
      // place et direction : un couloir dégagé dans la friche, qui regarde hors de la parcelle
      let P = [c[0], c[1]], a0 = .9, b = -1e9;
      for (let x = -5; x <= 6; x += 1) for (let z = -4; z <= 5; z += 1) { const X = c[0] + x, Z = c[1] + z; if (geo.biomeAt(X, Z) !== 'friche' || geo.sdBox(X, Z) > -1) continue; for (let i = -4; i <= 4; i++) { const a = .85 + i * .16; let d = -Math.abs(i) * .12 - Math.hypot(x, z) * .07; for (let s = 0; s < 9; s += 1) { const xx = X + Math.sin(a) * s, zz = Z + Math.cos(a) * s; d += Math.min(1.2, libre(xx, zz)) * .5 - (geo.sdBox(xx, zz) > -.4 ? .8 : 0) - Math.abs(sol(xx, zz) - sol(X, Z)) * .3; } if (d > b) { b = d; P = [X, Z]; a0 = a; } } }
      const fx = Math.sin(a0), fz = Math.cos(a0), rx = fz, rz = -fx, y0 = sol(P[0], P[1]), en = (d, l) => [P[0] + fx * d + rx * l, P[1] + fz * d + rz * l];
      const ch = chemin([en(10.6, .9), en(8.8, .1), en(7.2, .2), en(5.9, -.35), en(4.9, .05), en(3.95, -.1), en(3.45, -.55), en(3.9, -1.15), en(4.7, -.95), en(6, -.3), en(7.6, .3), en(9.4, .3)]), O = {};
      const pres = (d, l, de) => { const [x, z] = en(d, l); let m = 0, v = 1e9; for (let s = de; s < ch.longueur; s += .04) { ch.a(s, O); const e = Math.hypot(O.x - x, O.z - z); if (e < v) { v = e; m = s; } } return m; };
      const sF = pres(5.9, -.35, 0), sS = pres(3.95, -.1, sF), sT = pres(4.7, -.95, sS + .6), sL = Math.min(ch.longueur - .3, sT + 2.6);
      const av = courbe([[VIENT, 0], [VIENT + .6, .55], [FLAIRE - .4, sF - .3], [FLAIRE, sF], [REPART, sF], [REPART + .5, sF + .35], [SALUE - .3, sS - .2], [SALUE, sS], [TOURNE, sS], [TOURNE + .3, sS + .22], [TOURNE + 1.5, sT], [LOIN, sL], [DUREE + 1, sL + .01]]);
      const FOUL = .82 * TAILLE, foule = pas({ chemin: ch, L: FOUL, appui: .62, ph: [0, .5], de: [[.12 * TAILLE, .02], [-.12 * TAILLE, .02]] }), NOMS = [['haG', 'geG', 'jaG', 'piG'], ['haD', 'geD', 'jaD', 'piD']], F = {}, pied = new T.Vector3();

      // ---------- plantes : une gerbe à chaque pas, au moment où le pied se pose ----------
      const TEINTES = [[1, .46, .03], [.95, .82, .62], [.82, .10, .24], [.26, .16, .78], [1, .22, .04]], pl = [], quand = s => { let a = VIENT, z = LOIN; for (let i = 0; i < 24; i++) { const m = (a + z) / 2; if (av(m) < s) a = m; else z = m; } return a; };
      const plante = (x, z, t0, k) => { const h = r(), g = h < .52 ? 'fleur' : h < .74 ? 'fougere' : 'herbe', te = TEINTES[Math.floor(r() * TEINTES.length)]; pl.push({ x, z, t0, t1: 15.9 + r() * .8, taille: (g === 'fleur' ? .34 + r() * .24 : .24 + r() * .16) * k, genre: g, c: g === 'fleur' ? te : [.26 + r() * .16, .46 + r() * .14, .13] }); };
      const pieds = []; for (let i = 0; i < 2; i++) for (let n = 0; n < 60; n++) { const s = (n - (i ? .5 : 0)) * FOUL; if (s < .2 || s > sL) continue; foule(i, s + .01, F); pieds.push({ x: F.x, z: F.z, t: quand(s) }); }
      pieds.sort((a, z) => a.t - z.t).forEach((p, j) => { const n = 9; for (let i = 0; i < n; i++) { const a = r() * TAU, d = .13 + Math.pow(r(), .8) * .62; plante(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, p.t + .06 + d * .7 + r() * .12, .8 + .35 * r()); } });
      // la fleur qui l'étonne, juste sous son bec
      ch.a(sF, O); const fl = [O.x + O.tx * 1.02 * TAILLE, O.z + O.tz * 1.02 * TAILLE]; pl.unshift({ x: fl[0], z: fl[1], t0: FLAIRE + .55, t1: 16.4, taille: .62, genre: 'fleur', c: [1, .5, .02] });
      // au salut, la friche entière répond, en cercles
      ch.a(sS, O); for (let i = 0; i < 190; i++) { const a = r() * TAU, d = .9 + Math.sqrt(r()) * 6.4, x = O.x + Math.sin(a) * d, z = O.z + Math.cos(a) * d; if (Math.hypot(x - P[0] - fx * .3, z - P[1] - fz * .3) < 1.9 || geo.sdBox(x, z) > -.3) continue; plante(x, z, SALUE + .25 + d * .26 + r() * .25, 1.15); }
      const fleurs = ctx.floraison(pl); grp.add(fleurs);

      // ---------- brume, pollen, plumes de lumière ----------
      const pa = [];
      for (let i = 0; i < 46; i++) { const d = 5 + r() * 15, l = (r() - .5) * d * 1.5, [x, z] = en(d, l); pa.push({ p: [x, hauteur(x, z) + .2 + r() * 1.3, z], v: [rx * .25 * (r() - .3), .02, rz * .25 * (r() - .3)], t0: .3 + r() * 6, vie: 9 + r() * 7, taille: 1.8 + r() * 2.6, c: [.74, .47, .24], add: .2, a: .24, forme: 'fumee' }); }
      for (let i = 0; i < 70; i++) { const d = 1.5 + r() * 9, l = (r() - .5) * 7, [x, z] = en(d, l); pa.push({ p: [x, sol(x, z) + .2 + r() * 2.2, z], v: [(r() - .5) * .3, .08 + r() * .1, (r() - .5) * .3], t0: 1 + r() * 11, vie: 4 + r() * 4, taille: .025 + r() * .03, c: [1.8, 1.25, .5], tour: .3 }); }
      for (const p of pieds) if (p.t < EFFACE) for (let i = 0; i < 5; i++) { const a = r() * TAU; pa.push({ p: [p.x, sol(p.x, p.z) + .06, p.z], v: [Math.sin(a) * .7, .9 + r() * .9, Math.cos(a) * .7], t0: p.t + r() * .1, vie: .7 + r() * .7, taille: .04 + r() * .04, c: [1.6, 1.25, .45], forme: 'etincelle', g: 1.2 }); }
      for (let i = 0; i < 150; i++) { const t0 = EFFACE + Math.pow(r(), .9) * 2.1; ch.a(av(t0), O); const a = r() * TAU, h = r(), d = .33 * Math.sin(PI * (.2 + .7 * h)) * TAILLE; pa.push({ p: [O.x + Math.sin(a) * d, sol(O.x, O.z) + (.4 + h * .95) * TAILLE, O.z + Math.cos(a) * d], v: [Math.sin(a) * (.3 + r() * .7) + fx * .25, .5 + r() * 1.5, Math.cos(a) * (.3 + r() * .7) + fz * .25], t0, vie: 1.9 + r() * 1.7, taille: .13 + r() * .17, c: r() < .4 ? [2.6, 2.2, 1.6] : [2.6, 1.5, .5], add: .3, cle: r() < .4, forme: 'plume', tour: .28, g: -.12 }); }
      const part = ctx.particules(pa); grp.add(part);
      const terre = ile(T, G, r, q); { const [x, z] = en(37, -1.5); terre.position.set(x, y0 - .3, z); terre.scale.setScalar(1.15); terre.rotation.y = a0 + PI; } grp.add(terre);
      const halo = ctx.lueurs(2); grp.add(halo); const om = ctx.ombre(); grp.add(om);

      function poser(t) {
        const s = av(t), v = (av(t + .04) - av(t - .04)) / .08; ch.a(s, O); const cap = Math.atan2(O.tx, O.tz), h = sol(O.x, O.z), al = clamp(v / .7, 0, 1), c = s / FOUL * TAU;
        const fla = rampe(t, FLAIRE - .15, FLAIRE + .5, FLAIRE + 1.02, FLAIRE + 1.12), sur = rampe(t, FLAIRE + 1.02, FLAIRE + 1.14, FLAIRE + 1.45, REPART), sal = rampe(t, SALUE - .1, SALUE + .4, TOURNE - .3, TOURNE + .2), penche = rampe(t, SALUE + .45, SALUE + .7, SALUE + 1.05, SALUE + 1.25), fier = rampe(t, TOURNE - .75, TOURNE - .5, TOURNE - .05, TOURNE + .3), eb = rampe(t, TOURNE - .85, TOURNE - .78, TOURNE - .45, TOURNE - .3) * Math.sin(t * 62);
        // il se dandine : le poids passe d'un pied sur l'autre, le corps roule vers le pied d'appui
        const roule = Math.sin(c - .35) * .15 * al, lat = Math.sin(c - .35) * .055 * al, haut = Math.abs(Math.cos(c - .35)) * .028 * al;
        me.position.set(O.x, h, O.z); me.rotation.y = cap; const R = B.b.racine; R.position.set(lat, .62 + haut - .05 * fla + .012 * Math.sin(t * 2.6) * (1 - al) - .035 * sur, -.05 * sur); R.rotation.set(.28 * fla - .1 * sur - .06 * fier + .03 * Math.sin(c * 2) * al, -Math.sin(c - .35) * .1 * al, -roule + eb * .1, 'YXZ');
        B.tourne('corps', 0, eb * .12, 0); B.tourne('croupe', -.1 * sur + .05 * Math.sin(c * 2 + 1) * al, -Math.sin(c) * .16 * al + eb * .3, 0);
        // la tête avance par à-coups, puis attend le corps
        const f = (s / FOUL * 2) % 1, av2 = (lisse(0, .35, f) - f) * .5 * al, reg = [0, 0];
        { const q0 = camP(t / DUREE), [cx, cz] = en(q0[2], q0[0]), x = cx - O.x, z = cz - O.z; let e = Math.atan2(x, z) - cap; while (e > PI) e -= TAU; while (e < -PI) e += TAU; reg[0] = clamp(e, -1.3, 1.3) * sal * (1 - fier * .4); }
        const cur = rampe(t, VIENT + 1.2, VIENT + 1.6, VIENT + 2.4, VIENT + 2.8) * .5 - rampe(t, REPART + .7, REPART + 1, REPART + 1.5, REPART + 1.8) * .6, adieu = rampe(t, LOIN - 1.7, LOIN - 1.2, LOIN - .5, LOIN) * .9;
        B.tourne('cou1', .8 * fla + .5 * av2 - .3 * sur - .16 * fier, (reg[0] + cur + adieu) * .2, 0); B.tourne('cou2', .62 * fla + .35 * av2 - .12 * sur - .1 * fier, (reg[0] + cur + adieu) * .25, roule * .5); B.tourne('cou3', .3 * fla - .45 * av2 + .12 * sur, (reg[0] + cur + adieu) * .25, roule * .4 + penche * .12);
        B.tourne('tete', -.95 * fla - .4 * av2 + .22 * sur + .12 * fier - .05, (reg[0] + cur + adieu) * .3 + eb * .3, penche * .42 + roule * .3); B.tourne('bec', .04 + .42 * sur + .22 * rampe(t, TOURNE - .5, TOURNE - .42, TOURNE - .3, TOURNE - .2), 0, 0);
        const bat = Math.abs(Math.sin(t * 21)) * (sur * .9 + Math.abs(eb) * .5 + .5 * fier) + .1 * Math.abs(Math.sin(c)) * al; B.tourne('aileG', 0, .3 * bat, 1.1 * bat); B.tourne('aileD', 0, -.3 * bat, -1.1 * bat);
        me.updateMatrixWorld(true);
        for (let i = 0; i < 2; i++) { foule(i, s, F); const l = F.vol * .15 * al; pied.set(F.x, sol(F.x, F.z) + .035 * TAILLE + l, F.z); B.patte(NOMS[i], pied, cap + (i ? -.14 : .14), 1, .25 + l * 2.2 + .2 * fla, l * 3.2); }
        const e = lisse(EFFACE, EFFACE + 2.1, t); me.visible = t > VIENT - .1 && e < 1; B.u.uDis.value = Math.max(e, 1 - lisse(VIENT - .1, VIENT + 1.4, t)); if (e > 0) B.u.uDisC.value.set(5, 3.1, 1.2); else B.u.uDisC.value.set(1, .7, .4); const bo = .5 + 1.6 * e; B.u.uBordC.value.set(.8 * bo, .5 * bo, .2 * bo); me.castShadow = e < .6;
        om.poser(O.x, h, O.z, .42 * TAILLE, .55 * TAILLE, cap, .5 * (1 - e)); const g = rampe(t, EFFACE, EFFACE + 1.3, EFFACE + 1.9, EFFACE + 3); halo.poser(0, O.x, h + .8 * TAILLE, O.z, g > .01 ? 2.6 : 0, .75 * g, .48 * g, .18 * g);
      }
      const camP = courbe([[0, [-.6, 1.05, -.9]], [.2, [-.3, .85, -.4]], [.36, [.5, .72, .5]], [.48, [.95, .8, .85]], [.6, [.35, .95, .55]], [.7, [.1, .95, .35]], [.82, [-.3, 1.0, -.2]], [1, [-1, 1.7, -1.6]]]);
      return {
        objet: grp,
        maj(t) { poser(t); fleurs.maj(t); part.maj(t); terre.force(.92 * Math.max(rampe(t, 1.3, 3.2, 6.6, 9), rampe(t, TOURNE - .2, TOURNE + 1.8, 16.2, 17.6))); },
        camera(k) {
          const t = k * DUREE, p = camP(k), [x, z] = en(p[2], p[0]); ch.a(av(clamp(t - .1, VIENT + .4, EFFACE + 1.2)), O); const pr = lisse(3.4, 5.6, t), fin = lisse(EFFACE + .6, 17, t), [lx, lz] = en(12, 0), y = sol(O.x, O.z);
          const X = lerp(lerp(lx, O.x, pr), lx, fin * .8), Z = lerp(lerp(lz, O.z, pr), lz, fin * .8), Y = lerp(lerp(y0 + 1.9, y + .82 * TAILLE, pr), y0 + 2.6, fin * .8) - .3 * rampe(t, FLAIRE, FLAIRE + .5, REPART - .4, REPART + .4), gros = rampe(t, SALUE - .4, SALUE + .6, TOURNE, TOURNE + 1);
          return { pos: [x, y0 + p[1], z], cible: [X, Y + .12 * gros, Z], fov: lerp(lerp(44, 38, pr), 31, gros) + 6 * fin };
        },
        lumiere(k) {
          const t = k * DUREE, a = a0 + .55, g = rampe(t, EFFACE, EFFACE + 1.4, 16.4, 17.8), so = 1 - .45 * g; // le ciel s'assombrit un peu : les plumes de lumière se détachent
          return { teinte: [1.15, .9, .58], force: .85 - .3 * g, ambiance: .82, dir: [Math.sin(a), .36, Math.cos(a)], ciel: { nuit: 0, bas: [.70 * so, .43 * so, .20 * so], haut: [.20 * so, .25 * so, .34 * so], voile: .94, halo: .9 + .5 * g, haloC: [1.3, .72, .28], brume: 12 } };
        }
      };
    }
  };
})();
