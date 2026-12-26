// Sylve, moteur 3D : les engins et les travaux des six chantiers.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G.effets) return;
  const K = G.effets, { PI, TAU, clamp, mix, smooth, easeIO, easeBack, RNG, C, mixC, h3, RM, Lot, mat, prim, maille, materiaux, matTerre, matEau, lisser, disque, ruban, montrer } = K;

  // =====================================================================================
  //  CHANTIERS
  // =====================================================================================
  // pelleteuse : regarde vers +X ; anim(phase 0..1) joue un cycle creuser, lever, pivoter, vider
  function pelleteuse() {
    const G = prim(), M = materiaux(), ja = C('#f0b02e'), ja2 = C('#d99a1e'), no = C('#26262a'), gr = C('#55565c'), ac = C('#b9bcc2');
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
    const g = new T.SphereGeometry(1, 18, 10), p = g.attributes.position; // facettes lissées : un tas de terre, pas un rocher
    for (let i = 0; i < p.count; i++) { const F = window.SylveGfx.outils.fbm2, k = .78 + F(p.getX(i) * 1.7 + p.getY(i) + 5, p.getZ(i) * 1.7 - p.getY(i) + 9, 3) * .5; p.setXYZ(i, p.getX(i) * k, Math.max(-.1, p.getY(i)) * k, p.getZ(i) * k); }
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

    // --- panneau de chantier ---
    (function () {
      const l = new Lot();
      l.add(G.cyl6, (x, y) => mixC(bois2, bois, y + .5), [0, 1.35, 0, 0, 0, 0, .05, 2.7, .05]);
      l.add(G.boite, bois2, [0, 2.25, -.045, 0, 0, 0, 1.78, .93, .03]);
      const pied = maille(l.geo(), M.obj);
      const p = maille(new T.PlaneGeometry(1.7, .85), M.panneau, false); p.position.set(0, 2.25, -.025);
      const d = maille(new T.PlaneGeometry(1.7, .85), M.panneau, false); d.position.set(0, 2.25, -.065); d.rotation.y = PI;
      const fanion = maille(new T.PlaneGeometry(.6, .3, 4, 1), new T.MeshStandardMaterial({ color: new T.Color('#e2553a').convertSRGBToLinear(), side: T.DoubleSide, roughness: .8 }), false);
      fanion.geometry.translate(.3, 0, 0); fanion.position.set(.05, 2.86, 0);
      const g = new T.Group(); g.add(pied, p, d, fanion); poser(g, cx + (o.panneau ? o.panneau[0] : -.9), cz + (o.panneau ? o.panneau[1] : -1.2));
      const fp = fanion.geometry.attributes.position, fx = Array.from(fp.array);
      etapes.push((t, dt, pr, anime) => { if (!anime) return; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(t * 5 - fx[i * 3] * 6) * .06 * fx[i * 3] * 2); fp.needsUpdate = true; });
    })();

    const ec = o.geo && o.geo.ech || 1; // échelle de la parcelle
    if (biome === 'prairie') {
      // semis : des bandes de terre travaillée, un semoir à main qui avance, les graines tombent, les pousses lèvent derrière
      const NB = ec > 1 ? 8 : 6, LONG = 4.6 * ec, pas = .62, bandes = [], pousses = [], dir = o.angle || .35, c = Math.cos(dir), s = Math.sin(dir);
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
      const ng = K.q === 0 ? 24 : 60, gp = new Float32Array(ng * 3), gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3));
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
        const fond = disque(cx, cz, 1.7 * ec, 1.25 * ec, 0, sol, .04, terre('#5a4230')); objet.add(fond);
        const ax = cx + 2.1 + (ec - 1) * 1.6, az = cz + .25, cap = PI - .1; pel.position.set(ax, sol(ax, az), az); pel.rotation.y = cap;
        const da = cap + PIV, tx = ax + Math.cos(da) * 2.35, tz = az - Math.sin(da) * 2.35;
        const t1 = tas('#573f2b'); t1.position.set(tx, sol(tx, tz) - .02, tz); objet.add(t1); accessoires.push(t1); t1.userData.libre = true;
        const lp = new Lot(), rg = C('#d8452e'), bl = C('#f1ede2'), piq = [];
        lp.add(G.cyl6, bl, [0, .22, 0, 0, 0, 0, .022, .44, .022]); lp.add(G.cyl6, rg, [0, .4, 0, 0, 0, 0, .026, .1, .026]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, x = cx + Math.cos(a) * 2.6 * 1.2 * ec, z = cz + Math.sin(a) * 2.3 * ec; if (Math.hypot(x - ax, z - az) < 1.1) continue; piq.push({ x, y: sol(x, z), z }); }
        groupesInst.push({ im: instances(lp.geo(), M.obj, piq), retard: -1, etendue: .5 });
        etapes.push((t, dt, p, anime) => {
          pel.userData.anim(anime ? t / 6.5 : .36, PIV);
          if (o.creuse) pel.position.y = sol(ax, az);
          const k = .12 + p * .88; t1.scale.set(k * 1.15, .08 + p * .42, k);
          montrer(fond, o.creuse ? 0 : 1); fond.material.opacity = smooth(0, .12, p); // dans le jeu, le relief lui-même se creuse
        });
      } else {
        // reméandrage : un nouveau lit sinueux est creusé puis mis en eau, la pelleteuse suit le front
        let trace = o.trace;
        if (!trace) { trace = []; for (let i = 0; i <= 8; i++) { const k = i / 8; trace.push([cx + (k - .5) * 8.5, cz + Math.sin(k * TAU * 1.15 + .5) * 1.25]); } }
        else { const b = lisser(trace, 10); trace = b.map((p, i) => { const a = b[Math.max(0, i - 1)], c = b[Math.min(b.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, d = Math.sin(i / 10 * TAU * 1.5) * .7 * Math.sin(i / 10 * PI); return [p[0] - (c[1] - a[1]) / l * d, p[1] + (c[0] - a[0]) / l * d]; }); }
        const pts = lisser(trace, 44);
        const lit = ruban(pts, k => 1.15 * ec * smooth(0, .06, k) * smooth(1, .94, k) + .05, sol, .04, terre('#5e4631')); objet.add(lit);
        const me = matEau(); voiles.push(me);
        const eau = ruban(pts, k => .6 * ec * smooth(0, .06, k) * smooth(1, .94, k) + .03, sol, .06, me); eau.renderOrder = 2; objet.add(eau);
        const piq = [], lp = new Lot(), rg = C('#d8452e');
        lp.add(G.cyl6, C('#e9dfc6'), [0, .17, 0, 0, 0, 0, .02, .34, .02]); lp.add(G.cyl6, rg, [0, .31, 0, 0, 0, 0, .024, .08, .024]);
        for (let i = 2; i < pts.length - 1; i += 3) { const a = pts[i - 1], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; [-1, 1].forEach(sg => { const x = pts[i][0] + nx * sg * .78 * ec, z = pts[i][1] + nz * sg * .78 * ec; piq.push({ x, y: sol(x, z), z }); }); }
        const im = instances(lp.geo(), M.obj, piq); groupesInst.push({ im, retard: -.12, etendue: .8 });
        const t1 = tas('#573f2b'); objet.add(t1); accessoires.push(t1); t1.userData.libre = true;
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
      const tube = new T.CylinderGeometry(.065, .075, .62, K.q === 0 ? 7 : 10, 1, true);
      lp.add(tube, (x, y) => mixC(man2, man, y / .62 + .5), [0, .31, 0]);
      lp.add(G.cyl, man2, [0, .62, 0, 0, 0, 0, .069, .012, .069]);
      [[0, .7, 0, .075], [.05, .78, .02, .06], [-.045, .76, -.03, .055], [0, .88, 0, .045]].forEach(e => lp.add(G.touffe, (x, y) => mixC(v1, v2, y * .5 + .5), [e[0], e[1], e[2], 0, 0, 0, e[3], e[3] * 1.2, e[3]]));
      lp.add(G.cyl, C('#5e4631'), [0, .012, 0, 0, 0, 0, .17, .024, .17]);
      const P = [], N = K.q === 0 ? 14 : ec > 1 ? 34 : 22;
      for (let i = 0, n = 0; n < N && i < 400; i++) { const a = r() * TAU, d = .9 + Math.sqrt(r()) * 2.7 * ec, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (P.some(e => Math.hypot(e.x - x, e.z - z) < .85)) continue; P.push({ x, y: sol(x, z), z, ry: r() * TAU, s: .9 + r() * .35 }); n++; }
      P.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
      const mm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide });
      const im = instances(lp.geo(), mm, P); groupesInst.push({ im, retard: 0, etendue: 1 });
      const lo = new Lot(); beche(lo, 0, 0, 0, .12);
      const outil = maille(lo.geo(), M.obj); objet.add(outil); accessoires.push(outil);
      const lb = brouette(); for (let i = 0; i < 4; i++) lb.add(tube, man, [-.1 + i * .09, .5, 0, 0, 0, .9, .8, .8, .8]);
      poser(maille(lb.geo(), mm), cx + .2, cz + .3).rotation.y = 2.2;
      etapes.push((t, dt, p) => { const i = Math.min(P.length - 1, Math.floor(p * P.length * 1.02)), e = P[i]; outil.position.set(e.x + .3, e.y, e.z + .12); outil.visible = p < .98; });
    } else if (biome === 'marais') {
      // dépoldérisation : la digue de terre est ouverte à la pelle, l'eau de l'étang remonte dans les chenaux
      const pel = pelleteuse(), PIV = 1.9; objet.add(pel); accessoires.push(pel);
      const tr = o.trace || [[cx - 4, cz], [cx - 1, cz + .5], [cx + 2, cz - .2], [cx + 4, cz]], pts = lisser(tr, 30), me = matEau(); me.color = new T.Color('#5f8a8c').convertSRGBToLinear(); voiles.push(me);
      const eau = ruban(pts, k => .8 * smooth(1, .8, k) + .1, sol, .16, me); eau.renderOrder = 2; objet.add(eau);
      const ib = o.breche ? pts.reduce((m, p, i) => Math.hypot(p[0] - o.breche[0], p[1] - o.breche[1]) < Math.hypot(pts[m][0] - o.breche[0], pts[m][1] - o.breche[1]) ? i : m, 1) : Math.round(pts.length * .42), b0 = pts[ib], b1 = pts[ib + 1], l = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]) || 1, ux = (b1[0] - b0[0]) / l, uz = (b1[1] - b0[1]) / l, levee = [];
      for (let i = -4; i <= 4; i++) { if (o.creuse && Math.abs(i) !== 4) continue; const x = b0[0] - uz * i * .72, z = b0[1] + ux * i * .72, t0 = tas(i % 2 ? '#5e4730' : '#54402b'); t0.position.set(x, sol(x, z) - .04, z); t0.rotation.y = i * 1.3; objet.add(t0); accessoires.push(t0); t0.userData.libre = true; levee.push({ t0, i }); }
      const ax = b0[0] + ux * 2.2, az = b0[1] + uz * 2.2, cap = Math.atan2(uz, -ux); pel.position.set(ax, Math.max(sol(ax, az), -.34), az); pel.rotation.y = cap - PIV;
      const lp = new Lot(), rg = C('#d8452e'), piq = []; lp.add(G.cyl6, C('#e9dfc6'), [0, .24, 0, 0, 0, 0, .022, .48, .022]); lp.add(G.cyl6, rg, [0, .43, 0, 0, 0, 0, .026, .1, .026]);
      for (let i = 3; i < pts.length; i += 4) [-1, 1].forEach(s => { const x = pts[i][0] - uz * s * 1.0, z = pts[i][1] + ux * s * 1.0; piq.push({ x, y: sol(x, z), z }); });
      groupesInst.push({ im: instances(lp.geo(), M.obj, piq), retard: -.5, etendue: .8 });
      etapes.push((t, dt, p, anime) => {
        pel.userData.anim(anime ? t / 6.5 : .36, PIV);
        if (o.creuse) pel.position.y = Math.max(sol(ax, az), -.5);
        levee.forEach(({ t0, i }) => { if (o.creuse) { const y = sol(t0.position.x, t0.position.z); t0.position.y = y - .06; t0.visible = y > -.4; /* pas de déblai posé sur l'eau */ } const ouvre = Math.abs(i) < 2 ? 1 - smooth(.15, .6, p) : 1; t0.scale.set(.95, Math.max(.02, (o.creuse ? .1 + p * .32 : .95) * ouvre), .8); });
        montrer(eau, o.creuse ? 0 : clamp((p - .35) * 1.6, 0, 1)); // dans le jeu, l'étang entre de lui-même quand le sol s'abaisse
      });
    } else if (biome === 'tourbiere') {
      // remise en eau : de petits barrages de bois ferment les fossés de drainage, l'eau remonte derrière chacun
      const NF = 4, fos = K.fossesTourbe(cx, cz, o.angle, ec), lp = new Lot(), fosses = [], eaux = [], planches = [];
      const mf = terre('#3f3226'), me = matEau(); me.color = new T.Color('#4f7f86').convertSRGBToLinear(); voiles.push(me);
      for (let f = 0; f < NF; f++) {
        // fossés de drainage parallèles, à peine sinueux
        const { pts, c, s, an } = fos[f];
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
      poser(maille(la.geo(), M.obj), cx + 2.6 * ec, cz + 1.9 * ec).rotation.y = .7;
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

  K.chantier = chantier;
})();
