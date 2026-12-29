// Sylve, moteur 3D : les terres abîmées, avant la restauration.
// Chaque milieu fermé montre l'état dont il part : labour, mare comblée, coupe rase, rivière canalisée, tourbe drainée, polder.
// La montagne reste une simple plaine : rien ne l'annonce.
// G.avant(geo) décrit l'état de départ en un point ; G.avantObjets(b, …) donne les quelques objets posés dessus.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const { clamp, lisse, lerp, fbm2, n2, mixC, mulC, RNG } = G.outils;
  const E = G.ECH, CANAL = [[7.4, -4.6], [2, -5.15], [-3.6, -5.82], [-6.4, -6.5], [-9.6, -7.5]].map(p => [p[0] * E, p[1] * E]); // tracé rectifié de la rivière, jusqu'à la vanne de la digue
  const DIGUE = 9.9;                           // avancée vers l'étang où passe la digue
  const BRECHE = [-10.6 * E, -4 * E];                  // là où le chantier du marais ouvre la digue
  G.CANAL = CANAL; G.BRECHE = BRECHE; G.DIGUE = DIGUE;

  G.avant = function (g) {
    if (!g.ile) return null;
    const dCanal = (x, z) => g.dLine(CANAL, x, z) / E;
    const portee = {}; // distance du centre au point le plus éloigné : elle règle la vitesse du front de restauration
    for (let x = -g.W; x <= g.W; x += .5) for (let z = -g.DP; z <= g.DP; z += .5) { const b = g.biomeAt(x, z), c = b === 'marais' ? BRECHE : g.CENTERS[b]; portee[b] = Math.max(portee[b] || 1, Math.hypot(x - c[0], z - c[1])); }
    const A = {
      dCanal,
      // rang d'un point dans la restauration : 0 au cœur du chantier, 1 au bord du milieu
      rang(x, z, b) { const c = b === 'marais' ? BRECHE : g.CENTERS[b]; return clamp((Math.hypot(x - c[0], z - c[1]) + n2(x * 1.6, z * 1.6) * .35) / portee[b], 0, 1); },
      // écart de hauteur entre l'état de départ et l'état restauré
      dh(x, z, b) {
        const sd = g.sdBox(x, z), w = lisse(.1, 1.2, -sd); if (w <= 0) return 0;
        if (b === 'mare') return w * .97 * (1 - lisse(1.8, 3.4, g.dPond(x, z)));
        if (b === 'ripisylve') {
          const d = dCanal(x, z), dedans = x < 7.4 * E ? 1 : 0;
          return w * (.5 * (1 - lisse(.3, 1, g.dStream(x, z))) - dedans * .42 * (1 - lisse(.34, .62, d)) );
        }
        if (b === 'marais') {
          const r = g.rive(x, z), k = lisse(6, 7.2, r) * (1 - lisse(DIGUE + .5, DIGUE + 1.1, r)) * lisse(.5, 1.5, g.dStream(x, z));
          const but = -.12 + n2(x * .6, z * .6) * .03 + .62 * Math.exp(-Math.pow((r - DIGUE) / .62, 2));
          return w * k * (but - g.height(x, z, true));
        }
        return 0;
      },
      // matière du sol de départ : teinte, terre nue, force des sillons ; w = poids (le bord de la parcelle se fond dans le pays)
      matiere(x, z, b) {
        const n = fbm2(x * .5 + 9, z * .5 + 2, 3), n3 = fbm2(x * .9 + 31, z * .9 + 12, 3), w = lisse(.15, 3.4, -g.sdBox(x, z) + (n3 - .5) * 5); // le bord de la terre abîmée est effrangé : la parcelle ne se découpe pas dans le pays
        let c, sol, lab = 0, p = 1;
        if (b === 'prairie') { c = [1.42, 1.2, 1]; sol = 1; lab = .8; }                       // champ labouré
        else if (b === 'mare') { const k = 1 - lisse(1.7, 3.1, g.dPond(x, z) + (n3 - .5) * 2.4); c = mixC([1.35, 1.12, .62], [1.75, 1.6, 1.32], k); sol = .12 + k * .9; }  // creux comblé, terre sèche
        else if (b === 'bocage') { c = [1.7, 1.28, .62]; sol = .26 + lisse(.45, .62, n3) * .4; lab = .55; }  // chaume : la haie a été arrachée
        else if (b === 'foret') { c = mixC([1.3, 1.1, .74], [1.05, .86, .66], lisse(.4, .6, n3)); sol = .3 + lisse(.4, .58, n3) * .65; }  // coupe rase
        else if (b === 'ripisylve') { const d = dCanal(x, z); c = [1.12, 1.08, .74]; sol = .1; if (x < 7.4 * E) { const k = 1 - lisse(.5, .8, d); c = mixC(c, [.8, .8, .74], k); sol = lerp(sol, 1, k); } }
        else if (b === 'tourbiere') { c = mixC([.62, .52, .46], [.95, .8, .64], lisse(.5, .7, n3)); sol = 1; lab = .25; }  // tourbe à nu, drainée
        else if (b === 'marais') { const r = g.rive(x, z), dg = Math.exp(-Math.pow((r - DIGUE) / .75, 2)); c = mixC([1.25, 1.12, .66], [1.15, 1.06, .7], dg); sol = .1 + lisse(.5, .66, n3) * .3; p = 1 - lisse(DIGUE + .6, DIGUE + 1.3, r); }  // pâture de polder
        else return null;
        c = mulC(c, .82 + n * .4);
        const k = lisse(.62, .3, g.dPath(x, z)); if (k > 0) { sol = Math.max(sol, k); c = mixC(c, [1.3, 1.2, 1.02], k); lab *= 1 - k; }
        return { c, sol, lab, w: w * p };
      },
      // herbe rase conservée avant les travaux : part des touffes et teinte
      herbe: { prairie: [0, .1], mare: [.3, 1.25], bocage: [.42, .95], foret: [.3, .6], ripisylve: [.5, .35], tourbiere: [.1, .9], marais: [.55, .6], montagne: [.7, .12] }
    };
    return A;
  };

  // ---------- objets posés sur les terres abîmées : un maillage par milieu, un appel de dessin ----------
  G.avantObjets = function (b, g, sol) {
    const K = G.effets; if (!K) return null;
    const { Lot, prim, maille, materiaux, C, mixC: mx, PI, TAU, h3, mat } = K, P = prim(), l = new Lot(), r = RNG(301 + b.length * 7), grp = new T.Group(), jeter = [];
    const boisG = C('#6f5d4a'), boisF = C('#463729'), coupe = C('#b98d58'), rouille = C('#7a4a30');
    const M = a => mat(a), sur = (m, a) => new T.Matrix4().multiplyMatrices(m, mat(a));
    // souche : un fût évasé, irrégulier, et sa coupe claire
    const souche = (x, z, s) => {
      const y = sol(x, z), m = M([x, y, z, (r() - .5) * .14, r() * TAU, (r() - .5) * .14, s, s, s]);
      l.add(P.cyl, (a, q, c) => mx(boisF, boisG, q * .8 + .4 + h3(a * 5, 0, c * 5) * .3), sur(m, [0, .13, 0, 0, 0, 0, .2, .3, .18]));
      for (let i = 0; i < 4; i++) { const an = i / 4 * TAU + r(); l.add(P.cone, boisF, sur(m, [Math.cos(an) * .19, .05, Math.sin(an) * .18, Math.sin(an) * .9, 0, -Math.cos(an) * .9, .08, .26, .08])); }
      l.add(P.cyl, (a, q, c) => { const d = Math.hypot(a, c); return mx(coupe, C('#8a6236'), (Math.sin(d * 22) * .5 + .5) * .6 + (d > .9 ? .4 : 0)); }, sur(m, [0, .287, 0, 0, 0, 0, .185, .015, .165]));
    };
    const rondin = (x, y, z, ry, L, e, rz) => { l.add(P.cyl, (a, q) => mx(boisF, boisG, h3(a * 9, q * 3, 1)), [x, y, z, PI / 2, 0, ry, e, L, e]); l.add(P.cyl, coupe, [x, y, z, PI / 2, 0, ry, e * .9, L * 1.012, e * .9]); };
    if (b === 'foret') {
      for (let i = 0, n = 0; i < 700 && n < 38; i++) { const x = (-5 + r() * 12) * E, z = (-10.2 + r() * 4) * E; if (g.biomeAt(x, z) !== 'foret' || g.sdBox(x, z) > -.8) continue; souche(x, z, .6 + r() * .55); n++; }
      const x0 = 1.6 * E, z0 = -7.6 * E, y0 = sol(x0, z0), an = .35; // pile de grumes
      for (let e = 0; e < 3; e++) for (let i = 0; i < 4 - e; i++) { const d = (i - (3 - e) / 2) * .34; rondin(x0 + Math.cos(an) * d, y0 + .16 + e * .29, z0 - Math.sin(an) * d * -1, an, 2.1 + r() * .3, .16); }
      for (let i = 0; i < 46; i++) { const x = (-4 + r() * 10) * E, z = (-10 + r() * 3.6) * E; if (g.biomeAt(x, z) !== 'foret') continue; l.add(P.cyl6, mx(boisF, boisG, r()), [x, sol(x, z) + .04, z, PI / 2 + (r() - .5) * .3, 0, r() * TAU, .018 + r() * .02, .5 + r() * .8, .018]); }
    }
    if (b === 'bocage') { // vieux piquets penchés, fil détendu, quelques souches de la haie arrachée
      const ps = []; for (let x = g.hx0 + .5; x < g.hx1 - .4; x += 1.45) { const z = g.hedgeZ(x) + (r() - .5) * .16; if (g.dPath(x, z) < .8 || g.biomeAt(x, z) !== 'bocage') { ps.push(null); continue; } const y = sol(x, z), a = (r() - .5) * .34, e = (r() - .5) * .3, H = .72 + r() * .16; l.add(P.cyl6, (u, q) => mx(boisF, boisG, q + .6), sur(M([x, y, z, a, 0, e]), [0, H / 2 - .06, 0, 0, 0, 0, .045, H, .045])); ps.push([x - Math.sin(e) * H * .8, y + H * .72, z + Math.sin(a) * H * .8]); }
      for (let i = 1; i < ps.length; i++) { const p = ps[i - 1], q = ps[i]; if (!p || !q || i % 5 === 3) continue; let a = p; for (let k = 1; k <= 4; k++) { const t = k / 4, c = [lerp(p[0], q[0], t), lerp(p[1], q[1], t) - Math.sin(t * PI) * .14, lerp(p[2], q[2], t)], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; l.add(P.boite, rouille, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, 0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), Math.hypot(dx, dy, dz), .012, .012]); a = c; } }
      for (let i = 0; i < 9; i++) { const x = g.hx0 + 1 + r() * 13 * E, z = g.hedgeZ(x) + (r() - .5) * .9; if (g.dPath(x, z) > .8) souche(x, z, .42 + r() * .25); }
    }
    if (b === 'mare') { // gravats du comblement
      const gris = C('#79746b'), br = C('#7d4530');
      for (let i = 0; i < 38; i++) { const a = r() * TAU, d = Math.pow(r(), .7) * 1.6, x = g.POND.x - .5 + Math.cos(a) * d * 1.2, z = g.POND.z - .3 + Math.sin(a) * d, s = .1 + r() * .17; l.add(P.boite, mx(gris, br, r() < .35 ? .9 : r() * .15), [x, sol(x, z) + s * .3 + Math.max(0, .16 - d * .13), z, r() * 3, r() * 3, r() * 3, s * 1.3, s * .7, s]); }
    }
    if (b === 'marais') { // pâture de polder : clôture au pied de la digue
      let q = null; for (let t = -8; t <= 8; t += 1.1) { const k = 8.6, z = t * E, x = -(k + t * .43) / .9 * E; if (g.sdBox(x, z) > -.8 || g.biomeAt(x, z) !== 'marais' || g.dStream(x, z) < 1.4) { q = null; continue; } const y = sol(x, z), H = .62; l.add(P.cyl6, mx(boisF, boisG, r()), [x, y + H / 2 - .05, z, (r() - .5) * .12, 0, (r() - .5) * .12, .04, H, .04]); const c = [x, y + H * .8, z]; if (q) [0, -.2].forEach(dy => { const dx = c[0] - q[0], dz = c[2] - q[2]; l.add(P.boite, rouille, [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2 + dy, (q[2] + c[2]) / 2, 0, -Math.atan2(dz, dx), 0, Math.hypot(dx, dz), .012, .012]); }); q = c; }
    }
    if (b === 'tourbiere') { // briques de tourbe mises à sécher
      const t1 = C('#4a3527'), t2 = C('#6b4d38'), x0 = g.PEAT.x + 1.5 * E, z0 = g.PEAT.z - 1.3 * E, y0 = sol(x0, z0);
      for (let e = 0; e < 4; e++) for (let i = 0; i < 5 - e; i++) for (let j = 0; j < 2; j++) l.add(P.boite, mx(t1, t2, r()), [x0 + (i - (4 - e) / 2) * .27, y0 + .07 + e * .125, z0 + j * .3, 0, (r() - .5) * .16, 0, .24, .11, .27]);
      materiaux(); const mf = K.matTerre('#2a1f18'); jeter.push(mf); K.fossesTourbe(g.PEAT.x, g.PEAT.z, 0, E).forEach(f => grp.add(K.ruban(f.pts, k => .5 * lisse(0, .1, k) * lisse(1, .9, k) + .04, sol, .022, mf)));
    }
    if (b === 'ripisylve') { // eau terne entre deux berges bétonnées
      const me = new T.MeshStandardMaterial({ color: new T.Color('#3f5149').convertSRGBToLinear(), roughness: .12, metalness: .2, transparent: true }); jeter.push(me);
      const pts = K.lisser(CANAL, 60), zc = x => { let i = 1; while (i < pts.length - 1 && pts[i][0] > x) i++; const p = pts[i - 1], q = pts[i], t = clamp((x - p[0]) / (q[0] - p[0]), 0, 1); return lerp(p[1], q[1], t); };
      grp.add(K.ruban(pts, .8 * E, x => Math.max(sol(x, zc(x)) + .13, -.34), 0, me));
      const be1 = C('#64625b'), be2 = C('#4c4b45'); // dalles des berges
      for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (x < -9 * E) break; [-1, 1].forEach(s => { const X = x - dz / L * .46 * E * s, Z = z + dx / L * .46 * E * s; l.add(P.boite, mx(be1, be2, r()), [X, Math.max(sol(X - dz / L * .2 * s, Z + dx / L * .2 * s) - .1, -.3), Z, 0, -Math.atan2(dz, dx), (r() - .5) * .03, L * .97, .32, .1]); }); }
    }
    if (l.P.length) { const m = maille(l.geo(), materiaux().obj); m.layers.enable(2); grp.add(m); }
    if (!grp.children.length) return null;
    grp.name = 'avant:' + b;
    return { objet: grp, regler(k) { grp.visible = k > .01; grp.position.y = -(1 - k) * 1.1; jeter.forEach(m => { m.opacity = (m === jeter[0] && b === 'ripisylve' ? .92 : 1) * k; }); }, liberer() { grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); jeter.forEach(m => m.dispose()); } };
  };
})();
