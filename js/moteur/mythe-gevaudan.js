// Sylve, moteur 3D : cinématique de la bête du Gévaudan (forêt).
// La nuit tombe, la brume monte, les oiseaux s'envolent. La bête tourne autour de la caméra entre les troncs, s'arrête, hurle, charge et saute par-dessus.
(function () {
  'use strict';
  const L = window.SylveMythes = window.SylveMythes || {}, PI = Math.PI, TAU = PI * 2;
  // temps du récit (secondes)
  const YEUX = 1.9, RODE = 3, ARRET = 8.3, HURLE = 8.9, FIN_H = 11.1, CHARGE = 12, SAUT = 13.02, SOL = 13.72, LOIN = 14.9, DUREE = 18;
  const TAILLE = 1.75;

  function sculpter(ctx) {
    const { q, hasard: r } = ctx, B = ctx.corps(), { C, mixC, mulC, clamp, lisse } = ctx.G.outils;
    const ROUX = C('#63422e'), SOMBRE = C('#140d0b'), VENTRE = C('#85705a'), GRIS = C('#4a3a30'), NOIR = [.006, .005, .006], CROC = [.75, .68, .52];
    B.os('racine', null, 0, .8, -.1); B.os('bassin', 'racine', 0, .8, -.42); B.os('lombes', 'racine', 0, .82, -.14); B.os('thorax', 'lombes', 0, .84, .1); B.os('epaules', 'thorax', 0, .86, .32);
    B.os('cou1', 'epaules', 0, .93, .46); B.os('cou2', 'cou1', 0, 1.02, .63); B.os('tete', 'cou2', 0, 1.1, .79); B.os('gueule', 'tete', 0, 1.045, .88);
    B.os('orG', 'tete', .085, 1.2, .82); B.os('orD', 'tete', -.085, 1.2, .82);
    B.os('q1', 'bassin', 0, .82, -.66); B.os('q2', 'q1', 0, .72, -.84); B.os('q3', 'q2', 0, .58, -.98); B.os('q4', 'q3', 0, .45, -1.08);
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      B.os('ep' + n, 'epaules', .15 * x, .8, .34); B.os('co' + n, 'ep' + n, .175 * x, .52, .26); B.os('po' + n, 'co' + n, .165 * x, .2, .33); B.os('pa' + n, 'po' + n, .165 * x, .045, .37);
      B.os('ha' + n, 'bassin', .13 * x, .76, -.46); B.os('ge' + n, 'ha' + n, .17 * x, .5, -.33); B.os('ja' + n, 'ge' + n, .15 * x, .25, -.6); B.os('pi' + n, 'ja' + n, .15 * x, .045, -.55);
    }
    const s = q === 2 ? 14 : q === 1 ? 10 : 7, sub = q === 2 ? 3 : 2;
    // couleur de la robe : roux sur le flanc, raie noire sur l'échine, ventre plus clair, tavelures
    const robe = p => { const x = Math.abs(p[0]), dos = lisse(.6, .95, (p[1] - .55) / .45) * lisse(.115, .03, x), t = .5 + .5 * Math.sin(p[2] * 23 + Math.sin(p[1] * 17) * 2); let c = mixC(VENTRE, ROUX, lisse(.52, .72, p[1])); c = mulC(c, .72 + .4 * t); c = mixC(c, GRIS, lisse(.5, .9, p[2]) * .5); return mixC(c, SOMBRE, clamp(dos * 1.25, 0, 1)); };
    B.tube([
      { p: [0, .79, -.7], r: [.05, .06], os: { bassin: 1 } }, { p: [0, .77, -.6], r: [.13, .15], os: { bassin: 1 } }, { p: [0, .75, -.42], r: [.165, .19], os: { bassin: 1 } },
      { p: [0, .765, -.2], r: [.145, .165], os: { bassin: .35, lombes: .65 } }, { p: [0, .75, .02], r: [.175, .215], os: { lombes: .5, thorax: .5 } }, { p: [0, .755, .24], r: [.205, .27], os: { thorax: .7, epaules: .3 } },
      { p: [0, .81, .4], r: [.19, .26], os: { epaules: .85, cou1: .15 } }, { p: [0, .9, .53], r: [.155, .21], os: { epaules: .3, cou1: .7 } }, { p: [0, .99, .66], r: [.13, .165], os: { cou1: .5, cou2: .5 } }, { p: [0, 1.07, .78], r: [.115, .13], os: { cou2: .5, tete: .5 } }
    ], s, { c: robe, sub, forme: a => 1 + .05 * Math.cos(a * 2) });
    B.bosses([[.2, .82, .36, .13, .05], [-.2, .82, .36, .13, .05], [.17, .74, -.46, .13, .045], [-.17, .74, -.46, .13, .045], [0, 1.06, .36, .14, .06], [0, .97, -.1, .2, -.02]]);
    const mTete = B.P.length / 3;
    B.tube([
      { p: [0, 1.09, .7], r: [.09, .1], os: { tete: 1 } }, { p: [0, 1.125, .8], r: [.135, .125], os: { tete: 1 } }, { p: [0, 1.125, .9], r: [.125, .105], os: { tete: 1 } }, { p: [0, 1.09, .99], r: [.085, .075], os: { tete: 1 } },
      { p: [0, 1.07, 1.1], r: [.066, .058], os: { tete: 1 } }, { p: [0, 1.06, 1.22], r: [.056, .05], os: { tete: 1 } }, { p: [0, 1.055, 1.29], r: [.034, .036], os: { tete: 1 } }
    ], s, { sub, c: p => { let c = mixC(mulC(ROUX, .8), SOMBRE, lisse(.95, 1.15, p[2]) * .85); c = mixC(c, SOMBRE, lisse(.05, .02, Math.abs(p[0])) * lisse(1.1, 1.16, p[1])); return c; }, forme: a => 1 - .1 * Math.max(0, -Math.sin(a)) });
    B.bosses([[.075, 1.2, .95, .055, .03], [-.075, 1.2, .95, .055, .03], [.075, 1.135, 1.0, .035, -.022], [-.075, 1.135, 1.0, .035, -.022], [.11, 1.08, .88, .06, .03], [-.11, 1.08, .88, .06, .03], [0, 1.1, 1.12, .05, .012], [.04, 1.03, 1.18, .035, .012], [-.04, 1.03, 1.18, .035, .012]], mTete);
    B.boule(0, 1.072, 1.292, .032, .024, .022, { tete: 1 }, NOIR); // truffe
    B.tube([{ p: [0, 1.0, .84], r: [.07, .045], os: { gueule: 1 } }, { p: [0, .985, .98], r: [.056, .032], os: { gueule: 1 } }, { p: [0, .985, 1.12], r: [.042, .024], os: { gueule: 1 } }, { p: [0, .995, 1.22], r: [.024, .018], os: { gueule: 1 } }], q === 2 ? 8 : 6, { sub: 1, c: p => p[1] > .995 ? [.05, .008, .008] : mulC(SOMBRE, 1.4) });
    B.boule(0, 1.018, 1.03, .04, .012, .14, { gueule: 1 }, [.16, .02, .02]); // langue
    const cone = (x, y, z, h, e, w, c, rx) => { const g = new THREE.ConeGeometry(e, h, 4); g.rotateX(rx || 0); g.translate(x, y, z); B.pose(g, w, c); };
    for (const x of [-1, 1]) {
      cone(.033 * x, 1.02, 1.235, .062, .011, { tete: 1 }, CROC, PI); cone(.024 * x, 1.028, 1.2, .055, .01, { gueule: 1 }, CROC);
      if (q) for (let i = 0; i < 4; i++) { cone(.045 * x, 1.022, 1.16 - i * .045, .028, .009, { tete: 1 }, CROC, PI); cone(.04 * x, 1.012, 1.14 - i * .045, .026, .008, { gueule: 1 }, CROC); }
      B.boule(.074 * x, 1.128, .992, .019, .015, .014, { tete: 1 }, [1, .62, .12], 7, 1); // œil
      const g = new THREE.ConeGeometry(.052, .16, 5); g.scale(1, 1, .45); g.rotateX(-.25); g.rotateZ(-.32 * x); g.translate(.1 * x, 1.265, .8); B.pose(g, { ['or' + (x > 0 ? 'G' : 'D')]: 1 }, p => p[1] > 1.3 ? SOMBRE : mulC(ROUX, .6));
    }
    // pattes et griffes
    const pc = p => mixC(mixC(ROUX, SOMBRE, lisse(.5, .12, p[1]) * .8), ROUX, 0), sp = q === 2 ? 9 : 6;
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      B.tube([{ p: [.13 * x, .86, .35], r: [.085, .12], os: { epaules: .7, ['ep' + n]: .3 } }, { p: [.165 * x, .7, .31], r: [.085, .115], os: { ['ep' + n]: 1 } }, { p: [.175 * x, .53, .265], r: [.062, .078], os: { ['ep' + n]: .5, ['co' + n]: .5 } }, { p: [.17 * x, .36, .29], r: [.048, .06], os: { ['co' + n]: 1 } }, { p: [.165 * x, .2, .33], r: [.043, .047], os: { ['co' + n]: .5, ['po' + n]: .5 } }, { p: [.165 * x, .09, .36], r: [.04, .042], os: { ['po' + n]: 1 } }, { p: [.165 * x, .04, .385], r: [.04, .035], os: { ['po' + n]: .4, ['pa' + n]: .6 } }], sp, { haut: [0, 0, 1], sub: q ? 2 : 1, c: pc });
      B.tube([{ p: [.1 * x, .84, -.46], r: [.08, .13], os: { bassin: .7, ['ha' + n]: .3 } }, { p: [.15 * x, .68, -.42], r: [.09, .15], os: { ['ha' + n]: 1 } }, { p: [.17 * x, .51, -.35], r: [.066, .09], os: { ['ha' + n]: .5, ['ge' + n]: .5 } }, { p: [.158 * x, .37, -.48], r: [.042, .058], os: { ['ge' + n]: 1 } }, { p: [.15 * x, .25, -.59], r: [.034, .042], os: { ['ge' + n]: .5, ['ja' + n]: .5 } }, { p: [.15 * x, .12, -.565], r: [.034, .036], os: { ['ja' + n]: 1 } }, { p: [.15 * x, .045, -.54], r: [.038, .034], os: { ['ja' + n]: .4, ['pi' + n]: .6 } }], sp, { haut: [0, 0, 1], sub: q ? 2 : 1, c: pc });
      for (const [o, z] of [['pa', .42], ['pi', -.5]]) { const X = (o === 'pa' ? .165 : .15) * x; B.boule(X, .035, z, .055, .036, .085, { [o + n]: 1 }, SOMBRE, 0, 1); if (q) for (let i = -1; i < 2; i++) cone(X + i * .03, .022, z + .09, .06, .009, { [o + n]: 1 }, [.09, .08, .07], PI / 2 + .35); }
    }
    B.tube([{ p: [0, .81, -.64], r: .06, os: { q1: 1 } }, { p: [0, .72, -.82], r: .06, os: { q1: .5, q2: .5 } }, { p: [0, .58, -.96], r: .062, os: { q2: .5, q3: .5 } }, { p: [0, .42, -1.08], r: .05, os: { q4: 1 } }, { p: [0, .3, -1.14], r: .01, os: { q4: 1 } }], 6, { sub: 1, c: p => mixC(ROUX, SOMBRE, lisse(.8, .45, p[1])) });
    // pelage hirsute : crinière dressée sur l'échine, longues mèches au poitrail et au ventre
    B.pelage({
      r, n: q === 2 ? 5200 : q === 1 ? 2300 : 800, large: q === 2 ? .021 : q === 1 ? .032 : .055, leve: .42, densite: p => p[1] > .85 && p[2] < .82 ? 1.7 : p[2] > .95 || p[1] < .15 ? .25 : 1,
      long(p, n) { const x = Math.abs(p[0]); if (p[2] > 1.0 || (Math.abs(x - .074) < .035 && Math.abs(p[1] - 1.128) < .035 && p[2] > .93)) return 0; let l = .085; if (p[1] < .3) l = .035; if (n[1] < -.3 && p[1] > .4) l = .12; l += lisse(.12, .02, x) * lisse(.82, .95, p[1]) * .12; l += lisse(.3, .5, p[2]) * lisse(.95, .75, p[2]) * .085; if (p[2] < -.66) l = .15; if (p[2] > .86) l *= .45; return l; },
      sens: (p, n) => p[1] < .45 && p[2] > -.66 ? [0, -1, -.4] : p[2] < -.66 ? [0, -.6, -.8] : [n[0] * .3, -.45 - Math.max(0, -n[1]), -1],
      c(p, n, h, c) { const k = .55 + h * .7, o = [c[0] * k, c[1] * k, c[2] * k]; o.pointe = h > .8 ? [c[0] * 1.9 + .02, c[1] * 1.8 + .02, c[2] * 1.7 + .02] : [c[0] * 1.15, c[1] * 1.1, c[2] * 1.05]; return o; }
    });
    B.maillage({ rugosite: .82, reflet: .35, grain: 6 }); return B;
  }

  // Place de la scène : la clairière la plus dégagée, et l'axe de charge le plus libre des deux côtés
  function placer(ctx) {
    const { centre: c, geo, G } = ctx;
    // sous-bois de la scène : une forêt très plantée est éclaircie, les autres pieds s'effacent le temps de la cinématique
    const garde = ctx.clairsemer(ctx.arbres.filter(a => Math.hypot(a.x - c[0], a.z - c[1]) < 24), 3.3), libre = (x, z) => ctx.libre(x, z, garde); let P = [c[0], c[1]], b = -1;
    for (let x = -9; x <= 9; x += .75) for (let z = -3.5; z <= 3; z += .75) { const X = c[0] + x, Z = c[1] + z; if (geo.biomeAt(X, Z) !== 'foret') continue; const d = Math.min(libre(X, Z), 3.2) - Math.hypot(x, z) * .14; if (d > b) { b = d; P = [X, Z]; } }
    let a0 = 0; b = -1e9; for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; let d = 0; for (let s = -8; s <= 7; s += .6) d += Math.min(1.1, libre(P[0] + Math.sin(a) * s, P[1] + Math.cos(a) * s)) * (Math.abs(s) < 5 ? 1.5 : 1); d -= Math.max(0, geo.sdBox(P[0] + Math.sin(a) * 6, P[1] + Math.cos(a) * 6)) * 2; if (d > b) { b = d; a0 = a; } }
    // dégagement de la ligne de vue ; puis la ronde : à chaque angle, le rayon le plus libre et le mieux vu, près de 5 unités
    const { lisse } = G.outils, vu = (a, d) => { let m = 1; for (let s = 1; s < d; s += .4) m = Math.min(m, libre(P[0] + Math.sin(a) * s, P[1] + Math.cos(a) * s)); return m; };
    const N = 15, R = []; for (let i = 0; i <= N; i++) { const a = a0 - 3.9 + 3.9 * i / N; const but = 5.3 + 5 * Math.pow(Math.max(0, 1 - i / 6), 1.4); let m = but, v = -1e9; for (let d = but - 1.4; d < but + 2; d += .3) { const w = Math.min(1.3, libre(P[0] + Math.sin(a) * d, P[1] + Math.cos(a) * d)) - Math.abs(d - but) * .16 + .7 * lisse(-.3, .5, vu(a, d)); if (w > v) { v = w; m = d; } } R.push(m); }
    const pts = []; for (let i = 0; i < N - 1; i++) { const a = a0 - 3.9 + 3.9 * i / N, m = i ? (R[i - 1] + 2 * R[i] + R[i + 1]) / 4 : R[i]; pts.push([P[0] + Math.sin(a) * m, P[1] + Math.cos(a) * m]); }
    const en = (a, d) => [P[0] + Math.sin(a) * d, P[1] + Math.cos(a) * d];
    // sortie : la direction où l'on voit le plus loin entre les troncs, pour que son dernier regard soit visible
    let aF = 0; b = -1e9; for (let i = -7; i <= 7; i++) { let d = -Math.abs(i) * .05; for (let s = 1.5; s < 9; s += .5) d += Math.min(.9, libre(P[0] + Math.sin(a0 + PI + i * .1) * s, P[1] + Math.cos(a0 + PI + i * .1) * s)); if (d > b) { b = d; aF = i * .1; } }
    pts.push(en(a0 - .1, 5.75), en(a0 + .02, 5.7), en(a0 + .1, 5.2), en(a0 + .06, 3.9), en(a0, 1.4), en(a0 + PI, 1.6), en(a0 + PI + aF * .7, 4.5), en(a0 + PI + aF, 6.1));
    const se = vu(a0 + PI + aF + .42, 7) > vu(a0 + PI + aF - .42, 7) ? 1 : -1;
    pts.push(en(a0 + PI + aF + se * .16, 7), en(a0 + PI + aF + se * .4, 7.1), en(a0 + PI + aF + se * .75, 7.2));
    // dernier dégagement : autour de la caméra, sur le trajet et dans l'axe de la charge
    const ga = new Set(garde.filter(g => { const dx = g.x - P[0], dz = g.z - P[1], d = Math.hypot(dx, dz), s = dx * Math.sin(a0) + dz * Math.cos(a0); if (d < 2.7) return false; if (Math.abs(s) < 7 && Math.abs(dx * Math.cos(a0) - dz * Math.sin(a0)) < (s > 0 ? 2.5 : 1.6)) return false; for (const e of pts.slice(-2)) { const l = Math.hypot(e[0] - P[0], e[1] - P[1]), ex = (e[0] - P[0]) / l, ez = (e[1] - P[1]) / l, u = dx * ex + dz * ez; if (u > 0 && u < l + .8 && Math.abs(dx * ez - dz * ex) < 1.5) return false; } return pts.every(p => Math.hypot(p[0] - g.x, p[1] - g.z) > .75 + g.r); }));
    return { P, a0, pts, aF, vu, ecarte: a => Math.hypot(a.x - P[0], a.z - P[1]) < 17 && !ga.has(a) };
  }

  L.gevaudan = {
    duree: DUREE, milieu: 'foret', image: 9.75 / DUREE, sansFaune: true, entree: 2.1, sortie: 2.3,
    creer(ctx) {
      const { T, G, q, sol, hauteur, hasard: r, courbe, pas, chemin, rampe } = ctx, { clamp, lisse, lerp } = G.outils;
      const grp = new T.Group(), B = sculpter(ctx), me = B.mesh; me.scale.setScalar(TAILLE); grp.add(me);
      const { P, a0, pts, aF, vu, ecarte } = placer(ctx), ch = chemin(pts), O = {}, y0 = sol(P[0], P[1]);
      // distance parcourue où la bête s'arrête, puis où elle passe au-dessus de la caméra
      let sA = 0, sC = 0, dA = 1e9, dC = 1e9; const xA = P[0] + Math.sin(a0) * 5.72, zA = P[1] + Math.cos(a0) * 5.72;
      for (let s = 0; s < ch.longueur; s += .05) { ch.a(s, O); const a = Math.hypot(O.x - xA, O.z - zA), c = Math.hypot(O.x - P[0], O.z - P[1]); if (a < dA) { dA = a; sA = s; } if (c < dC && s > sA + 3) { dC = c; sC = s; } }
      const s0 = Math.max(0, sA - 21), s1 = sC - 2.7, s2 = sC + 2.7, sF = ch.longueur - 1.7;
      const av = courbe([[YEUX, s0], [RODE, s0 + .3], [ARRET - .9, sA - 1.5], [ARRET, sA], [FIN_H - .1, sA], [CHARGE - .3, sA + 1.15], [CHARGE - .02, sA + 1.25], [SAUT, s1], [SOL, s2], [LOIN, sF - 1.4], [LOIN + .8, sF], [DUREE + 1, sF]]);
      const de = [[.165 * TAILLE, .37 * TAILLE], [-.165 * TAILLE, .37 * TAILLE], [.15 * TAILLE, -.5 * TAILLE], [-.15 * TAILLE, -.5 * TAILLE]];
      const marche = pas({ chemin: ch, L: 2.55, appui: .62, ph: [.25 - sA / 2.55, .75 - sA / 2.55, .02 - sA / 2.55, .52 - sA / 2.55], de }), galop = pas({ chemin: ch, L: 3.9, appui: .3, ph: [.62, .5, .1, 0], de });
      const NOMS = [['epG', 'coG', 'poG', 'paG'], ['epD', 'coD', 'poD', 'paD'], ['haG', 'geG', 'jaG', 'piG'], ['haD', 'geD', 'jaD', 'piD']], F = {}, F2 = {}, pied = new T.Vector3(), W = new T.Vector3();
      const etat = { x: 0, y: 0, z: 0, cap: 0 };

      // ---------- brume, oiseaux, feuilles, souffle ----------
      const pa = [];
      for (let i = 0; i < 64; i++) { const a = r() * TAU, d = 2.6 + r() * 10, x = P[0] + Math.sin(a) * d, z = P[1] + Math.cos(a) * d; pa.push({ p: [x, sol(x, z) + .1 + r() * r() * 1.5, z], v: [(r() - .5) * .5, .03, (r() - .5) * .5], t0: .6 + r() * 7, vie: 9 + r() * 8, taille: 1.5 + r() * 2.2, c: [.085, .115, .165], add: 0, a: .34, forme: 'fumee', tour: .2 }); }
      const canopees = ctx.arbres.filter(a => a.h > 2.4 && Math.hypot(a.x - P[0], a.z - P[1]) < 13);
      if (canopees.length) for (let i = 0; i < 18; i++) { const a = canopees[Math.floor(r() * canopees.length)], c = r() * TAU, v = 3 + r() * 1.5; pa.push({ p: [a.x + r() - .5, a.y + a.h * .8, a.z + r() - .5], v: [Math.sin(c) * v, 1.6 + r() * 1.4, Math.cos(c) * v], t0: 1.1 + r() * .8, vie: 4, taille: .24 + r() * .1, c: [.012, .013, .018], add: 0, forme: 'oiseau', cle: 1 }); }
      const nez = t => { const s = av(t); ch.a(s, O); return O; };
      for (let i = 0; i < 26; i++) { const t = CHARGE + .15 + i * .06; if (t > SAUT && t < SOL) continue; const o = nez(t); pa.push({ p: [o.x + (r() - .5) * .5, sol(o.x, o.z) + .1, o.z + (r() - .5) * .5], v: [-o.tx * 1.3 + (r() - .5), .8 + r(), -o.tz * 1.3 + (r() - .5)], t0: t, vie: 1.5 + r(), taille: .5 + r() * .5, c: [.10, .10, .11], add: 0, a: .6, forme: 'fumee', g: .3 }); }
      for (let i = 0; i < 54; i++) { const a = r() * TAU, d = .5 + r() * 2.6; pa.push({ p: [P[0] + Math.sin(a) * d, y0 + .1 + r() * .4, P[1] + Math.cos(a) * d], v: [-Math.sin(a0) * (2 + r() * 3) + (r() - .5) * 2, 1.5 + r() * 2.6, -Math.cos(a0) * (2 + r() * 3) + (r() - .5) * 2], t0: SAUT + .1 + r() * .45, vie: 1.8 + r() * 1.6, taille: .06 + r() * .06, c: r() < .5 ? [.10, .055, .025] : [.05, .06, .035], add: 0, forme: 'feuille', g: 1.4, tour: .4 }); }
      const part = ctx.particules(pa); grp.add(part);
      // hurlement : l'onde s'ouvre dans la brume depuis la gueule
      ch.a(sA, O); const capA = Math.atan2(O.tx, O.tz), gx = O.x + O.tx * .85 * TAILLE, gz = O.z + O.tz * .85 * TAILLE, gy = sol(O.x, O.z) + 1.45 * TAILLE, on = [];
      for (let i = 0; i < 12; i++) on.push({ p: [gx + O.tx * .3, gy, gz + O.tz * .3], dir: [O.tx * .8 - Math.sin(a0) * .75, .5, O.tz * .8 - Math.cos(a0) * .75], t0: HURLE + .4 + i * .15, vie: 2.1, r0: .1, r1: 6.5 + (i % 3), c: [.30, .40, .58], ep: .24 + (i % 2) * .16, a: .32, avance: 1.1 });
      const cri = ctx.onde(on); grp.add(cri);
      const yeux = ctx.lueurs(6); grp.add(yeux); const om = ctx.ombre(); grp.add(om);

      // seconde paire d'yeux, au début : elle est déjà ailleurs
      const ap = (k, a, d) => [P[0] + Math.sin(a) * d, P[1] + Math.cos(a) * d];
      const aD = Math.atan2(nez(RODE).x - P[0], nez(RODE).z - P[1]), aL = (() => { let m = aD, v = -9; for (let i = -8; i <= 8; i++) { const w = Math.min(.6, vu(aD - .16 + i * .055, 7.4)) - Math.abs(i) * .02; if (w > v) { v = w; m = aD - .16 + i * .055; } } return m; })(), leurre = ap(0, aL, 7.4);

      function poser(t) {
        const s = av(t), v = (av(t + .03) - av(t - .03)) / .06, sx = clamp((s - s1) / (s2 - s1), 0, 1), enSaut = s > s1 && s < s2, H = enSaut ? 4 * sx * (1 - sx) : 0;
        ch.a(s, O); const x = O.x, z = O.z, tx = O.tx, tz = O.tz, cap = Math.atan2(tx, tz), gal = lisse(sA + 1.2, sA + 2.4, s), allure = clamp(v / 1.6, 0, 1);
        const hA = sol(x + tx * .6, z + tz * .6), hR = sol(x - tx * .8, z - tz * .8), sou = Math.sin(t * 2.3), c = s / 2.55, cg = s / 3.9;
        const fin = lisse(LOIN + .3, LOIN + 1, t), hu = rampe(t, HURLE - .1, HURLE + .55, FIN_H - .35, FIN_H + .15), tapi = rampe(t, FIN_H + .1, CHARGE - .35, CHARGE - .05, CHARGE + .25), rode = rampe(t, RODE - .5, RODE + .6, ARRET - .6, ARRET + .2);
        me.position.set(x, (hA + hR) / 2 + H * 1.35, z); me.rotation.y = cap;
        etat.x = x; etat.z = z; etat.y = me.position.y; etat.cap = cap; etat.H = H;
        // tronc : il coule pendant la ronde, s'abaisse avant la charge, s'arque au galop
        const bal = Math.sin(c * TAU * 2) * .018 * (1 - gal) * allure, bg = gal * allure * (1 - (enSaut ? 1 : 0)), arc = Math.sin(cg * TAU + .6) * bg, tang = clamp(Math.atan2(hR - hA, 1.4), -.4, .4), saut = enSaut ? Math.cos(sx * PI) : 0;
        const R = B.b.racine; R.position.set(Math.sin(c * TAU) * .02 * (1 - gal) * allure, .8 - .035 * rode - .13 * tapi - .12 * fin + bal + .05 * Math.sin(cg * TAU + 2) * bg + sou * .004 - .03 * hu, -.1 - .07 * tapi);
        R.rotation.set(tang + arc * .16 - .55 * saut + .06 * tapi - .05 * hu, 0, Math.sin(c * TAU) * .03 * (1 - gal) * allure, 'YXZ');
        B.tourne('bassin', -arc * .34 + .28 * (enSaut ? sx * 1.4 - .4 : 0) + .1 * hu, Math.sin(c * TAU) * .1 * (1 - gal) * allure, 0); B.tourne('lombes', arc * .2, 0, 0); B.tourne('thorax', arc * .16 - .06 * hu, -Math.sin(c * TAU) * .05 * (1 - gal) * allure, 0); B.tourne('epaules', -arc * .1 + .1 * tapi, 0, 0);
        // tête : basse et tournée vers la caméra pendant la ronde, levée pour le hurlement
        const versCam = Math.atan2(P[0] - x, P[1] - z); let e = versCam - cap; while (e > PI) e -= TAU; while (e < -PI) e += TAU; const reg = clamp(e, -1.25, 1.25) * (1 - hu) * (s < s1 ? 1 : 0) * lisse(RODE, RODE + 1.4, t), reg2 = clamp(e, -1.9, 1.9) * fin * .84;
        B.tourne('cou1', .62 * fin + .38 * rode + .3 * tapi - .5 * hu + .34 * gal * (1 - fin) - .1 - arc * .1, reg * .3 + reg2 * .4, 0); B.tourne('cou2', .14 * rode + .1 * tapi - .5 * hu, reg * .32 + reg2 * .4, 0);
        B.tourne('tete', -.5 * fin - .42 * rode - .26 * tapi - .42 * hu - .3 * gal * (1 - fin) + .14, reg * .34 + reg2 * .4, .12 * reg * rode); B.tourne('gueule', .05 + .52 * hu + .3 * tapi + .55 * gal * (1 - fin) + .03 * Math.sin(t * 7) * gal, 0, 0);
        const or = .35 * hu + .55 * tapi + .6 * gal * (1 - fin); B.tourne('orG', -or, 0, 0); B.tourne('orD', -or, 0, 0);
        for (let i = 1; i < 5; i++) B.tourne('q' + i, .12 * Math.sin(cg * TAU - i * .7) * bg + (i === 1 ? .35 * gal + .2 * tapi : .1 * gal) - .05 * hu, .16 * Math.sin(t * 1.7 - i * .6) * (1 - gal), 0);
        me.updateMatrixWorld(true);
        // appuis : quatre pieds qui ne glissent pas ; en l'air, les antérieurs se tendent puis se préparent à recevoir
        const sf = Math.sin(cap), cf = Math.cos(cap);
        for (let i = 0; i < 4; i++) {
          marche(i, s, F); let px = F.x, pz = F.z, vol = F.vol * .17 * allure;
          if (gal > 0) { galop(i, s, F2); px = lerp(px, F2.x, gal); pz = lerp(pz, F2.z, gal); vol = lerp(vol, F2.vol * .42 * allure, gal); }
          let py = sol(px, pz) + .045 * TAILLE + vol, ba = i < 2 ? .15 + vol * 2.6 : .05 + vol * 1.9, po = vol * 2.2;
          if (s > s1 - .9 && s < s2 + .9) { // saut
            const w = lisse(s1 - .9, s1 + .25, s) * (1 - lisse(s2 - .25, s2 + .9, s)), av2 = i < 2, lz = (av2 ? lerp(1.05, .72, sx) : lerp(-1.25, -.15, lisse(.15, 1, sx))) * TAILLE, ly = (av2 ? .38 - .36 * lisse(.45, 1, sx) + .12 * H : lerp(.02, .42, lisse(0, .5, sx)) - .3 * lisse(.7, 1, sx)) * TAILLE, lx = de[i][0];
            px = lerp(px, x + cf * lx + sf * lz, w); pz = lerp(pz, z - sf * lx + cf * lz, w); py = lerp(py, me.position.y + ly, w); ba = lerp(ba, av2 ? .9 * (1 - sx) : -.5 + sx, w); po = lerp(po, .7, w);
          }
          pied.set(px, py, pz); if (i < 2 && tapi > 0) pied.x += sf * .18 * tapi, pied.z += cf * .18 * tapi;
          B.patte(NOMS[i], pied, cap, i < 2 ? -1 : 1, ba, po);
        }
        me.updateMatrixWorld(true); om.poser(x, (hA + hR) / 2, z, .6 * TAILLE, 1.15 * TAILLE, cap, .5 * (1 - H * .6));
      }
      return {
        objet: grp, ecarte,
        maj(t) {
          poser(t); part.maj(t); cri.maj(t);
          const vis = rampe(t, YEUX, YEUX + .5, 17, 17.6), cli = 1 - rampe(t, 2.95, 3.02, 3.08, 3.16) - rampe(t, 15.55, 15.6, 15.66, 15.74); me.visible = t > RODE - .1 && t < 17.2; B.u.uDis.value = 1 - lisse(RODE - .1, RODE + 1.5, t); B.u.uDisC.value.set(.03, .05, .08);
          const bord = .3 + .5 * rampe(t, ARRET - .6, HURLE, CHARGE, SOL); B.u.uBordC.value.set(.2 * bord, .3 * bord, .5 * bord); B.u.uLum.value = vis * cli;
          for (let i = 0; i < 2; i++) { W.set((i ? -1 : 1) * .074, 1.128 - 1.1, .992 - .79).multiplyScalar(1); W.applyMatrix4(B.b.tete.matrixWorld); if (grp.parent && grp.parent.parent) W.sub(grp.parent.parent.position); const f = vis * cli * (.8 + .5 * rampe(t, FIN_H, CHARGE, SOL, LOIN)); yeux.poser(i, W.x, W.y, W.z, .135 * (f > .02 ? 1 : 0), 1.5 * f, .62 * f, .07 * f); }
          const l = rampe(t, 2.2, 2.6, 3.3, 3.45) * (1 - rampe(t, 2.75, 2.8, 2.86, 2.92)); for (let i = 0; i < 2; i++) yeux.poser(2 + i, leurre[0] + (i ? .1 : -.1) * Math.cos(aD), sol(leurre[0], leurre[1]) + 1.45, leurre[1] - (i ? .1 : -.1) * Math.sin(aD), .26 * (l > .02 ? 1 : 0), 1.6 * l, .75 * l, .12 * l);
          yeux.poser(4, 0, 0, 0, 0, 0, 0, 0); yeux.poser(5, 0, 0, 0, 0, 0, 0, 0);
        },
        camera(k) {
          const t = k * DUREE, pr = ctx.portrait, tt = Math.min(t, SAUT); ch.a(av(clamp(tt - .12, RODE - .4, SAUT)), O); if (pr) { const av1 = .85 * (1 - lisse(FIN_H - .3, CHARGE - .3, t)); O.x += O.tx * av1; O.z += O.tz * av1; } let ya = Math.atan2(O.x - P[0], O.z - P[1]); const d = Math.max(.6, Math.hypot(O.x - P[0], O.z - P[1]));
          const haut = y0 + 1.16 + .03 * Math.sin(t * 1.3), pas0 = lisse(ARRET - .6, HURLE + .3, t) * (1 - lisse(CHARGE - .5, CHARGE, t));
          const yB = sol(O.x, O.z) + lerp(.95, 1.2, pas0) * TAILLE * .8; let pi = Math.atan2(yB + .1 - haut, d);
          if (t < RODE + .8) ya = lerp(aL + .05, ya, lisse(RODE, RODE + .8, t));
          // il passe au-dessus : le regard se lève, bascule, et se retrouve de l'autre côté
          const w = lisse(SAUT - .06, SOL + .12, t); if (t > SAUT - .3) { pi = lerp(pi, 0, lisse(SAUT + .2, SOL + .1, t)) + .95 * Math.sin(PI * clamp((t - SAUT + .3) / (SOL - SAUT + .5), 0, 1)); ya = lerp(a0, a0 + PI + aF, w); if (t > SOL) { ch.a(av(t), O); let e = Math.atan2(O.x - P[0], O.z - P[1]) - ya; while (e > PI) e -= TAU; while (e < -PI) e += TAU; ya += e * lisse(SOL + .3, LOIN + .5, t); } }
          const px = P[0] + Math.sin(a0 + PI) * .5 * lisse(ARRET, CHARGE, t), pz = P[1] + Math.cos(a0 + PI) * .5 * lisse(ARRET, CHARGE, t), D = 6, ho = rampe(t, SOL - .05, SOL, SOL + .02, SOL + .5) * .05 * Math.sin(t * 60);
          let f = 46; f = lerp(f, 37, pas0); f = lerp(f, 58, lisse(CHARGE - .1, SAUT, t) * (1 - lisse(SOL + .3, LOIN + .6, t))); f = lerp(f, 34, lisse(LOIN, LOIN + 1, t));
          return { pos: [px, haut + ho, pz], cible: [px + Math.sin(ya) * Math.cos(pi) * D, haut + Math.sin(pi) * D + ho, pz + Math.cos(ya) * Math.cos(pi) * D], fov: pr ? Math.min(74, f * 1.35) : f, roulis: .22 * Math.sin(PI * w) + .03 * Math.sin(t * .7) * pas0, portrait: true };
        },
        lumiere(k) {
          const t = k * DUREE, a = a0 + .32, h = rampe(t, HURLE, HURLE + .8, FIN_H, FIN_H + .8);
          return { teinte: [.82, .95, 1.1], force: 1.6 + .2 * h, ambiance: .95, dir: [Math.sin(a), .52, Math.cos(a)], ciel: { nuit: 1, bas: [.054, .081, .13], haut: [.006, .010, .022], voile: .93, halo: .32, haloC: [.5, .65, 1], brume: 20 } };
        }
      };
    }
  };
})();
