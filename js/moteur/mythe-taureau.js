// Sylve, moteur 3D : cinématique du taureau blanc (prairie).
// Un orage lointain. Un taureau immense, cornes en croissant et couronne de fleurs, traverse la prairie ; les fleurs s'ouvrent dans son sillage.
// Il frappe du sabot : la foudre monte du sol et dessine un arbre de lumière.
(function () {
  'use strict';
  const L = window.SylveMythes = window.SylveMythes || {}, PI = Math.PI, TAU = PI * 2;
  const PART = 2.2, ARRET = 8.5, LEVE = 10, FRAPPE = 11.35, FEUILLES = 12.1, EFFACE = 14.6, DUREE = 18, TAILLE = 2.9;

  function sculpter(ctx) {
    const { q, hasard: r } = ctx, B = ctx.corps(), { C, mixC, mulC, lisse } = ctx.G.outils;
    const BLANC = C('#f3efe6'), CREME = C('#cfc3ae'), ROSE = C('#b99086'), CORNE = C('#e9dcb8'), OR = C('#d9a63c'), SABOT = C('#b98a35'), NOIR = [.02, .016, .014];
    B.os('racine', null, 0, .7, -.1); B.os('bassin', 'racine', 0, .72, -.4); B.os('lombes', 'racine', 0, .72, -.12); B.os('thorax', 'lombes', 0, .72, .1); B.os('epaules', 'thorax', 0, .76, .3);
    B.os('cou1', 'epaules', 0, .85, .48); B.os('cou2', 'cou1', 0, .92, .62); B.os('tete', 'cou2', 0, .98, .74); B.os('orG', 'tete', .12, 1.0, .76); B.os('orD', 'tete', -.12, 1.0, .76);
    B.os('q1', 'bassin', 0, .86, -.63); B.os('q2', 'q1', 0, .7, -.7); B.os('q3', 'q2', 0, .52, -.71); B.os('q4', 'q3', 0, .34, -.7);
    for (const [n, x] of [['G', 1], ['D', -1]]) { B.os('ep' + n, 'epaules', .16 * x, .66, .34); B.os('co' + n, 'ep' + n, .175 * x, .43, .27); B.os('po' + n, 'co' + n, .16 * x, .225, .325); B.os('pa' + n, 'po' + n, .16 * x, .04, .34); B.os('ha' + n, 'bassin', .15 * x, .68, -.44); B.os('ge' + n, 'ha' + n, .19 * x, .45, -.32); B.os('ja' + n, 'ge' + n, .16 * x, .265, -.56); B.os('pi' + n, 'ja' + n, .16 * x, .04, -.52); }
    const s = q === 2 ? 20 : q === 1 ? 12 : 8, sub = q === 2 ? 3 : 2;
    const robe = p => { let c = mixC(CREME, BLANC, lisse(.42, .72, p[1])); c = mixC(c, CREME, .35 * lisse(.35, .6, Math.sin(p[2] * 9 + p[1] * 7) * .5 + .3)); return c; };
    B.tube([
      { p: [0, .81, -.67], r: [.06, .07], os: { bassin: 1 } }, { p: [0, .79, -.6], r: [.165, .165], os: { bassin: 1 } }, { p: [0, .745, -.42], r: [.215, .235], os: { bassin: 1 } }, { p: [0, .7, -.17], r: [.215, .235], os: { bassin: .25, lombes: .75 } },
      { p: [0, .675, .06], r: [.24, .275], os: { lombes: .5, thorax: .5 } }, { p: [0, .7, .26], r: [.245, .315], os: { thorax: .6, epaules: .4 } }, { p: [0, .755, .42], r: [.205, .28], os: { epaules: .85, cou1: .15 } }, { p: [0, .84, .54], r: [.175, .25], os: { epaules: .25, cou1: .75 } }, { p: [0, .915, .655], r: [.145, .195], os: { cou1: .5, cou2: .5 } }, { p: [0, .97, .75], r: [.1, .11], os: { cou2: .4, tete: .6 } }
    ], s, { c: robe, sub });
    B.bosses([[0, 1.03, .24, .17, .075], [.23, .72, .33, .13, .05], [-.23, .72, .33, .13, .05], [.2, .66, -.45, .15, .05], [-.2, .66, -.45, .15, .05], [0, .97, -.12, .16, -.02], [.2, .93, -.42, .09, .025], [-.2, .93, -.42, .09, .025], [0, .47, .44, .11, .1, 0, -1, .25], [0, .6, .6, .09, .1, 0, -1, .1], [0, .74, .7, .07, .05, 0, -1, 0], [.24, .5, .05, .16, .02], [-.24, .5, .05, .16, .02]]);
    const fin = B.I.length, mT = B.P.length / 3;
    B.tube([{ p: [0, 1.0, .69], r: [.08, .08], os: { tete: 1 } }, { p: [0, 1.005, .77], r: [.125, .115], os: { tete: 1 } }, { p: [0, .97, .87], r: [.112, .105], os: { tete: 1 } }, { p: [0, .915, .97], r: [.082, .086], os: { tete: 1 } }, { p: [0, .87, 1.06], r: [.077, .076], os: { tete: 1 } }, { p: [0, .845, 1.115], r: [.07, .062], os: { tete: 1 } }, { p: [0, .835, 1.14], r: [.035, .035], os: { tete: 1 } }], s, { sub, c: p => mixC(BLANC, ROSE, lisse(1.03, 1.1, p[2])), haut: [0, 1, 0] });
    B.bosses([[.095, 1.03, .85, .045, .022], [-.095, 1.03, .85, .045, .022], [0, 1.07, .84, .08, .02], [.09, .9, .87, .06, .015], [-.09, .9, .87, .06, .015], [.04, .875, 1.12, .022, -.018], [-.04, .875, 1.12, .022, -.018], [0, .83, 1.09, .05, .012]], mT);
    for (const x of [-1, 1]) {
      B.boule(.104 * x, .99, .885, .017, .015, .02, { tete: 1 }, [.05, .03, .02], 0, 1); B.boule(.117 * x, .996, .893, .005, .005, .005, { tete: 1 }, [1, .95, .8], 1.6, 0); B.boule(.04 * x, .868, 1.13, .013, .011, .012, { tete: 1 }, mulC(ROSE, .22), 0, 0);
      // cornes en croissant
      B.tube([{ p: [.08 * x, 1.075, .77], r: .044, os: { tete: 1 } }, { p: [.17 * x, 1.095, .775], r: .042, os: { tete: 1 } }, { p: [.265 * x, 1.15, .8], r: .035, os: { tete: 1 } }, { p: [.315 * x, 1.26, .825], r: .026, os: { tete: 1 } }, { p: [.29 * x, 1.375, .83], r: .015, os: { tete: 1 } }, { p: [.235 * x, 1.45, .815], r: .003, os: { tete: 1 } }], q === 2 ? 10 : 6, { sub, haut: [0, 0, 1], lum: .22, c: p => mixC(mulC(CORNE, .92), OR, lisse(1.32, 1.44, p[1])) });
      const o = 'or' + (x > 0 ? 'G' : 'D'); B.tube([{ p: [.11 * x, 1.0, .755], r: [.018, .02], os: { [o]: 1 } }, { p: [.17 * x, .99, .745], r: [.014, .042], os: { [o]: 1 } }, { p: [.225 * x, .965, .74], r: [.01, .036], os: { [o]: 1 } }, { p: [.262 * x, .94, .74], r: [.004, .006], os: { [o]: 1 } }], 8, { sub: 1, haut: [0, 1, 0], c: p => mixC(BLANC, ROSE, .3) });
    }
    const sp = q === 2 ? 11 : q === 1 ? 7 : 5;
    for (const [n, x] of [['G', 1], ['D', -1]]) {
      B.tube([{ p: [.13 * x, .74, .34], r: [.095, .14], os: { epaules: .7, ['ep' + n]: .3 } }, { p: [.17 * x, .58, .31], r: [.095, .125], os: { ['ep' + n]: 1 } }, { p: [.175 * x, .44, .275], r: [.07, .085], os: { ['ep' + n]: .5, ['co' + n]: .5 } }, { p: [.167 * x, .32, .3], r: [.048, .058], os: { ['co' + n]: 1 } }, { p: [.16 * x, .225, .325], r: [.044, .05], os: { ['co' + n]: .5, ['po' + n]: .5 } }, { p: [.16 * x, .14, .33], r: [.032, .036], os: { ['po' + n]: 1 } }, { p: [.16 * x, .075, .34], r: [.04, .042], os: { ['po' + n]: .6, ['pa' + n]: .4 } }], sp, { haut: [0, 0, 1], sub: q ? 2 : 1, c: robe });
      B.tube([{ p: [.11 * x, .78, -.44], r: [.11, .16], os: { bassin: .7, ['ha' + n]: .3 } }, { p: [.165 * x, .62, -.4], r: [.105, .165], os: { ['ha' + n]: 1 } }, { p: [.185 * x, .46, -.34], r: [.075, .105], os: { ['ha' + n]: .5, ['ge' + n]: .5 } }, { p: [.17 * x, .36, -.46], r: [.05, .066], os: { ['ge' + n]: 1 } }, { p: [.16 * x, .265, -.55], r: [.04, .05], os: { ['ge' + n]: .5, ['ja' + n]: .5 } }, { p: [.16 * x, .15, -.535], r: [.033, .038], os: { ['ja' + n]: 1 } }, { p: [.16 * x, .075, -.52], r: [.04, .042], os: { ['ja' + n]: .6, ['pi' + n]: .4 } }], sp, { haut: [0, 0, 1], sub: q ? 2 : 1, c: robe });
      for (const [o, z] of [['pa', .345], ['pi', -.515]]) for (const f of [-1, 1]) B.tube([{ p: [.16 * x + f * .02, .078, z], r: [.021, .036], os: { [o + n]: 1 } }, { p: [.16 * x + f * .023, .002, z + .012], r: [.026, .05], os: { [o + n]: 1 } }], 7, { sub: 1, haut: [0, 0, 1], lum: .35, c: SABOT });
    }
    B.tube([{ p: [0, .87, -.63], r: .032, os: { q1: 1 } }, { p: [0, .78, -.69], r: .024, os: { q1: .6, q2: .4 } }, { p: [0, .62, -.71], r: .019, os: { q2: .5, q3: .5 } }, { p: [0, .46, -.71], r: .016, os: { q3: 1 } }, { p: [0, .38, -.7], r: .042, os: { q4: 1 } }, { p: [0, .29, -.7], r: .05, os: { q4: 1 } }, { p: [0, .17, -.69], r: .006, os: { q4: 1 } }], 7, { sub: q ? 2 : 1, haut: [0, 0, 1], c: p => p[1] < .42 ? mulC(BLANC, 1.05) : BLANC });
    // boucles du front, de l'épaule et du fanon : mèches courtes, serrées
    B.pelage({ r, n: q === 2 ? 1400 : q === 1 ? 300 : 120, large: q === 2 ? .013 : .022, leve: .35, densite: p => p[2] > .18 && p[1] > .5 ? 3 : .5, long: p => p[2] > 1 || (Math.abs(p[0]) > .075 && p[1] > .955 && p[2] > .84) || (p[1] > 1.06 && Math.abs(p[0]) > .075) ? 0 : p[2] > .74 && p[1] > .98 ? .06 : p[2] > .2 ? .05 : .025, sens: p => [Math.sin(p[1] * 40) * .5, -1, -.5 + Math.sin(p[2] * 37) * .4], c(p, n, h, c) { const k = .82 + h * .25, o = [c[0] * k, c[1] * k, c[2] * k]; o.pointe = [c[0] * 1.08, c[1] * 1.07, c[2] * 1.04]; return o; } });
    // couronne de fleurs entre les cornes, guirlande au cou
    const TE = [[.9, .14, .22], [1, .62, .08], [.95, .9, .8], [.3, .26, .85], [.95, .4, .6]], fleur = (p, n, t, w) => { const c = TE[Math.floor(r() * 5)], N = new THREE.Vector3(...n).normalize(), a = new THREE.Vector3(.3, 1, .2).cross(N).normalize(), b = new THREE.Vector3().crossVectors(N, a), P = [], I = [], f = q ? 6 : 4; for (let i = 0; i < f; i++) { const an = i / f * TAU + p[0] * 9, d = (e, l, h) => { const x = Math.cos(an + e) * l * t, y = Math.sin(an + e) * l * t; return [p[0] + a.x * x + b.x * y + N.x * h * t, p[1] + a.y * x + b.y * y + N.y * h * t, p[2] + a.z * x + b.z * y + N.z * h * t]; }; const k = P.length / 3; P.push(...d(0, .1, .1), ...d(-.42, .72, .38), ...d(0, 1, .3), ...d(.42, .72, .38)); I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); let j = 0; B.pose(g, w, () => mulC(c, j++ % 4 ? 1 : .5), .14); B.boule(p[0] + N.x * t * .22, p[1] + N.y * t * .22, p[2] + N.z * t * .22, t * .22, t * .22, t * .22, w, OR, .3, 0); };
    const nc = q === 2 ? 17 : q === 1 ? 12 : 8; for (let i = 0; i < nc; i++) { const a = i / nc * TAU, x = Math.sin(a) * .125, z = .775 + Math.cos(a) * .1; fleur([x, 1.075 + .028 * Math.cos(a * 2) + r() * .012 - Math.max(0, Math.cos(a)) * .015, z], [x * 5, 1.1, (z - .775) * 5], .05 + r() * .018, { tete: 1 }); for (let j = 0; j < (q ? 2 : 1); j++) { const b = a + .2 + j * .25, g = new THREE.ConeGeometry(.018, .085, 3); g.scale(1, 1, .3); g.rotateX(1.1); g.rotateY(b); g.translate(Math.sin(b) * .15, 1.065 + r() * .03, .775 + Math.cos(b) * .125); B.pose(g, { tete: 1 }, [.1, .28, .06]); } }
    const ng = q === 2 ? 20 : q === 1 ? 14 : 8; for (let i = 0; i < ng; i++) { const a = i / ng * TAU, x = Math.cos(a) * .2, y = .8 + Math.sin(a) * .265, z = .5 - Math.sin(a) * .12 + (Math.sin(a) < 0 ? .06 : 0); fleur([x, y, z], [x * 4, (y - .8) * 3, .5], .045 + r() * .02, { epaules: .35, cou1: .65 }); }
    B.maillage({ rugosite: .62, reflet: .7, grain: 6 }); return B;
  }

  L.taureau = {
    duree: DUREE, milieu: 'prairie', image: 13.4 / DUREE, sansFaune: true, sortie: 2.4,
    creer(ctx) {
      const { T, G, q, geo, sol, hauteur, hasard: r, courbe, pas, chemin, rampe, libre } = ctx, { clamp, lisse, lerp } = G.outils;
      const grp = new T.Group(), B = sculpter(ctx), me = B.mesh; me.scale.setScalar(TAILLE); grp.add(me);
      const ch = chemin([[25, 1.6], [21, .3], [16.5, -1.6], [12.5, -2.9], [8.5, -3.6], [4.5, -3.9], [0, -4]]), O = {};
      let sS = 0, b = 1e9; for (let s = 0; s < ch.longueur; s += .05) { ch.a(s, O); const d = Math.hypot(O.x - 6.6, O.z + 3.8); if (d < b) { b = d; sS = s; } }
      ch.a(sS, O); const S = [O.x, O.z], d = [O.tx, O.tz], g = [-O.tz, O.tx], cap0 = Math.atan2(O.tx, O.tz), y0 = sol(S[0], S[1]), en = (a, l) => [S[0] + d[0] * a + g[0] * l, S[1] + d[1] * a + g[1] * l], cote = en(0, 1)[1] > S[1] ? 1 : -1; // l > 0 : côté caméra (sud)
      const loc = (a, l) => en(a, l * cote);
      const av = courbe([[PART, .4], [PART + .5, 1.4], [ARRET - 1, sS - 2], [ARRET, sS], [DUREE + 1, sS]]);
      const FOUL = 1.55 * TAILLE, de = [[.16, .34], [-.16, .34], [.16, -.5], [-.16, -.5]].map(p => [p[0] * TAILLE, p[1] * TAILLE]), p0 = sS / FOUL, marche = pas({ chemin: ch, L: FOUL, appui: .66, ph: [.3 - p0, .8 - p0, .08 - p0, .58 - p0].map((v, i) => v + 0), de }), NOMS = [['epG', 'coG', 'poG', 'paG'], ['epD', 'coD', 'poD', 'paD'], ['haG', 'geG', 'jaG', 'piG'], ['haD', 'geD', 'jaD', 'piD']], F = {}, pied = new T.Vector3();
      const LEV = cote > 0 ? 1 : 0; // l'antérieur du côté de la caméra
      marche(LEV, sS, F); const coup = [F.x + d[0] * .5, F.z + d[1] * .5], arbreP = (() => { let m = null, v = -1e9; for (let a = 4; a < 8.5; a += .5) for (let l = -4; l < 0; l += .5) { const p = loc(a, l); let w = -Math.hypot(a - 5.4, l + 1.7) * .35; w += Math.min(1.4, libre(p[0], p[1])) * .3; if (w > v) { v = w; m = p; } } return m; })(), yA = sol(arbreP[0], arbreP[1]);

      // ---------- fleurs : le sillage, puis le cercle ouvert par le coup de sabot ----------
      const TEINTES = [[.85, .05, .06], [.95, .85, .7], [.2, .16, .75], [1, .5, .03], [.8, .16, .4]], pl = [], quand = s => { let a = PART, z = ARRET; for (let i = 0; i < 22; i++) { const m = (a + z) / 2; if (av(m) < s) a = m; else z = m; } return a; };
      const plante = (x, z, t0, k) => { if (geo.sdBox(x, z) > -.3 || sol(x, z) < geo.WATER_Y + .1) return; const h = r(), ge = h < .68 ? 'fleur' : 'herbe'; pl.push({ x, z, t0, t1: 15.8 + r() * .9, taille: (ge === 'fleur' ? .42 + r() * .34 : .4 + r() * .2) * k, genre: ge, c: ge === 'fleur' ? TEINTES[Math.floor(r() * 5)] : [.26, .44, .12] }); };
      const NS = q === 1 ? 230 : 290, NC = q === 1 ? 118 : 160; for (let i = 0; i < NS; i++) { const s = .5 + (i + r()) / NS * (sS + .4), l = (r() + r() - 1) * 2.5; ch.a(s - 1, O); plante(O.x + O.tz * l, O.z - O.tx * l, quand(s) + .1 + Math.abs(l) * .22 + r() * .2, 1.05 - Math.abs(l) * .1); }
      for (let i = 0; i < NC; i++) { const a = r() * TAU, e = .7 + Math.sqrt(r()) * 9; plante(coup[0] + Math.sin(a) * e, coup[1] + Math.cos(a) * e, FRAPPE + .12 + e * .13 + r() * .15, 1.15); }
      const fleurs = ctx.floraison(pl); grp.add(fleurs);

      // ---------- l'orage au loin, puis l'arbre de lumière ----------
      const loin = [[1.3, -.1, 74], [2.9, -.3, 66], [4.7, -.02, 80], [6.9, -.24, 70], [9.2, -.14, 76]], ec = [];
      loin.forEach((e, i) => { const a = Math.atan2(-d[0] - g[0] * cote * .35, -d[1] - g[1] * cote * .35) + e[1] * cote, x = S[0] + Math.sin(a) * e[2], z = S[1] + Math.cos(a) * e[2]; ec.push({ de: [x, 40, z + 5], vers: [x, 4, z - 3], t0: e[0], pousse: .06, vie: .55, fond: .42, large: .26, c: [1.8, 2.1, 3.2], graine: 11 + i * 7, branches: .34, scintille: .5 }); });
      const segs = [], bouts = [], HA = 7.6; let om = 0;
      const branche = (p, v, l, w, o, n) => { // l'arbre pousse par segments brisés, comme un éclair, mais ses branches s'étalent en couronne
        const m = n > 3 ? 2 : 3; let a = p; for (let i = 0; i < m; i++) { const j = n === 0 ? .1 : .3; v = [v[0] + (r() - .5) * j, v[1] + (r() - .5) * j * .5, v[2] + (r() - .5) * j]; const k = Math.hypot(v[0], v[1], v[2]), e = l / m, c = [a[0] + v[0] / k * e, a[1] + v[1] / k * e, a[2] + v[2] / k * e]; segs.push({ a, b: c, w0: w * (1 - i / m * .3), w1: w * (1 - (i + 1) / m * .3), o0: o, o1: o + e }); a = c; o += e; om = Math.max(om, o); }
        if (n >= (q === 2 ? 6 : 5)) { bouts.push([a, o]); return; }
        const nb = n < 1 ? 4 : n < 2 ? 3 : 2, ph = r() * TAU; for (let i = 0; i < nb; i++) { const an = ph + i / nb * TAU + (r() - .5) * .6, ec2 = n < 1 ? .85 : .75, u = [v[0] + Math.cos(an) * ec2, v[1] * .85 + .12, v[2] + Math.sin(an) * ec2]; branche(a, u, l * (.68 + r() * .16), w * .66, o, n + 1); } if (n > 3) bouts.push([a, o]);
      };
      branche([arbreP[0], yA, arbreP[1]], [0, 1, 0], HA * .27, .15, 1.6, 0);
      for (let i = 0; i < 9; i++) { let a = [arbreP[0], yA + .12, arbreP[1]], an = i / 9 * TAU + r() * .4, w = .09, o = 1.2; for (let j = 0; j < 6; j++) { an += (r() - .5) * .9; const x = a[0] + Math.cos(an) * .55, z = a[2] + Math.sin(an) * .55, c = [x, sol(x, z) + .1, z]; segs.push({ a, b: c, w0: w, w1: w * .75, o0: o, o1: o + .5 }); a = c; w *= .75; o += .5; } }
      { let a = [coup[0], sol(coup[0], coup[1]) + .1, coup[1]]; for (let j = 1; j <= 7; j++) { const f = j / 7, x = lerp(coup[0], arbreP[0], f) + (j < 7 ? (r() - .5) * .5 : 0), z = lerp(coup[1], arbreP[1], f) + (j < 7 ? (r() - .5) * .5 : 0), c = [x, sol(x, z) + .12, z]; segs.push({ a, b: c, w0: .1, w1: .1, o0: (j - 1) / 7 * 1.2, o1: f * 1.2 }); a = c; } }
      segs.forEach(s => { s.o0 /= om; s.o1 /= om; }); ec.push({ segs, t0: FRAPPE, pousse: 1.15, vie: 4.7, fond: 1.5, c: [2.3, 1.75, .85], scintille: .16 });
      const foudre = ctx.eclairs(ec); grp.add(foudre);

      const pa = [];
      const cb = []; for (let i = 0; i < 300; i++) cb.push(bouts[Math.floor(r() * bouts.length)]);
      cb.forEach((e, i) => { const t0 = FRAPPE + e[1] / om * 1.15 + .15 + r() * .5, tb = r() < .55, w = () => (r() - .5) * .75; pa.push({ p: [e[0][0] + w(), e[0][1] + w() * .7, e[0][2] + w()], v: tb ? [(r() - .5) * .5, -.12 - r() * .3, (r() - .5) * .5] : [0, .02, 0], t0, vie: 2.4 + r() * 2, taille: .12 + r() * .15, c: r() < .3 ? [1.2, 1.6, .6] : [1.9, 1.15, .28], forme: 'feuille', tour: tb ? .35 : .03, g: tb ? .12 : 0, a: .9 }); });
      const yc = sol(coup[0], coup[1]); for (let i = 0; i < 34; i++) { const a = r() * TAU; pa.push({ p: [coup[0], yc + .1, coup[1]], v: [Math.sin(a) * (2.4 + r() * 2.4), .5 + r() * 1.2, Math.cos(a) * (2.4 + r() * 2.4)], t0: FRAPPE + r() * .06, vie: 1.6 + r() * 1.3, taille: .7 + r() * .8, c: [.30, .28, .27], add: .1, a: .55, forme: 'fumee' }); }
      for (let i = 0; i < 60; i++) { const a = r() * TAU, v = 2 + r() * 5; pa.push({ p: [coup[0], yc + .15, coup[1]], v: [Math.sin(a) * v, 2 + r() * 4, Math.cos(a) * v], t0: FRAPPE, vie: .7 + r() * .9, taille: .05 + r() * .06, c: [2, 1.7, 1], forme: 'etincelle', g: 5 }); }
      for (let i = 0; i < 30; i++) { const a = r() * TAU, e = 6 + r() * 16, x = S[0] + Math.sin(a) * e, z = S[1] + Math.cos(a) * e; pa.push({ p: [x, hauteur(x, z) + .3 + r() * 1, z], v: [.5, .02, .1], t0: r() * 6, vie: 10 + r() * 6, taille: 2.4 + r() * 2.6, c: [.13, .16, .21], add: .1, a: .3, forme: 'fumee' }); }
      for (let i = 0; i < 4; i++) for (const f of [-1, 1]) for (let j = 0; j < 3; j++) { const [x, z] = en(1.09 * TAILLE, f * .05 * TAILLE); pa.push({ p: [x, y0 + .92 * TAILLE, z], v: [d[0] * 1.3 + g[0] * f * .5, -.35, d[1] * 1.3 + g[1] * f * .5], t0: 9.25 + i * .02 + j * .05 + (i > 1 ? 1.35 : 0), vie: 1.1, taille: .22 + r() * .2, c: [.5, .56, .66], add: .3, a: .5, forme: 'fumee' }); }
      for (let i = 0; i < 130; i++) { const h = r(), l = (r() - .5) * 1.1, a = r() * TAU, w = .26 * TAILLE; pa.push({ p: [S[0] + d[0] * l * TAILLE + Math.sin(a) * w, y0 + (.35 + h * .7) * TAILLE, S[1] + d[1] * l * TAILLE + Math.cos(a) * w], v: [(r() - .5) * .8 + d[0] * .5, .5 + r() * 1.3, (r() - .5) * .8 + d[1] * .5], t0: EFFACE + r() * 1.7, vie: 1.5 + r() * 1.4, taille: .08 + r() * .1, c: r() < .3 ? [1.9, .7, .9] : [1.9, 1.8, 1.5], forme: r() < .5 ? 'feuille' : 'etincelle', tour: .3, add: .8 }); }
      const part = ctx.particules(pa); grp.add(part);
      const on = ctx.onde([0, .16, .36].map((e, i) => ({ p: [coup[0], yc + .28 + i * .05, coup[1]], dir: [0, 1, 0], t0: FRAPPE + e, vie: 1.5, r0: .3, r1: 9 - i * 2, c: [1.3, 1.1, .7], ep: .2, a: .5 }))); grp.add(on);
      const halo = ctx.lueurs(4), omb = ctx.ombre(); grp.add(halo, omb);
      const eclat = t => { let f = 0; for (const e of loin) if (t > e[0]) f += .55 * Math.exp(-(t - e[0]) * 5); if (t > FRAPPE) f += 1.1 * Math.exp(-(t - FRAPPE) * 3.2); return Math.min(1.1, f); };

      function poser(t) {
        const s = av(t), v = (av(t + .04) - av(t - .04)) / .08; ch.a(s, O); const cap = Math.atan2(O.tx, O.tz), al = clamp(v / 1.8, 0, 1), c = (s / FOUL) * TAU, hA = sol(O.x + O.tx, O.z + O.tz), hR = sol(O.x - O.tx * 1.4, O.z - O.tz * 1.4);
        const leve = rampe(t, LEVE, LEVE + .75, FRAPPE - .12, FRAPPE), arme = rampe(t, LEVE + .6, FRAPPE - .2, FRAPPE - .1, FRAPPE), choc = rampe(t, FRAPPE - .02, FRAPPE + .06, FRAPPE + .15, FRAPPE + 1), salut = rampe(t, ARRET - .2, ARRET + .8, LEVE - .2, LEVE + .6), souf = rampe(t, 9.1, 9.25, 9.4, 9.8), fier = rampe(t, FRAPPE + .7, FRAPPE + 1.8, 17, 18), resp = Math.sin(t * 1.9);
        me.position.set(O.x, (hA + hR) / 2, O.z); me.rotation.y = cap; const R = B.b.racine; R.position.set(Math.sin(c) * .016 * al + (LEV ? .018 : -.018) * leve, .7 + .012 * Math.cos(c * 2) * al + .003 * resp - .035 * choc - .008 * leve, -.1 - .03 * leve - .02 * arme); R.rotation.set(Math.atan2(hR - hA, 2.4) + .012 * Math.sin(c * 2) * al - .05 * leve - .035 * arme + .06 * choc, 0, Math.sin(c) * .025 * al, 'YXZ');
        B.tourne('bassin', 0, Math.sin(c) * .07 * al, Math.sin(c) * .03 * al); B.tourne('lombes', .008 * resp, 0, 0); B.tourne('thorax', 0, -Math.sin(c) * .035 * al, 0); B.tourne('epaules', 0, 0, -Math.sin(c + .5) * .03 * al);
        const reg = .55 * cote * salut, hoche = Math.sin(c * 2 - .7) * .055 * al, reg2 = .5 * -cote * fier * 0;
        B.tourne('cou1', .1 + hoche - .22 * leve - .1 * arme + .42 * choc - .16 * fier - .1 * salut, reg * .35 + reg2, 0); B.tourne('cou2', .06 + hoche * .6 - .16 * leve + .22 * choc - .14 * fier, reg * .35, 0); B.tourne('tete', .06 - hoche + .2 * leve + .18 * arme + .1 * choc - .02 * fier + .22 * souf, reg * .35, .05 * reg);
        const or = .2 * Math.sin(t * 2.7) * Math.sin(t * .9) + .3 * leve; B.tourne('orG', 0, -or, .1); B.tourne('orD', 0, or, -.1);
        for (let i = 1; i < 5; i++) B.tourne('q' + i, i === 1 ? -.12 : .06, 0, .13 * Math.sin(t * 1.6 - i * .55) + .2 * Math.sin(t * 5 - i * .6) * rampe(t, LEVE, LEVE + .3, FRAPPE, FRAPPE + .4));
        me.updateMatrixWorld(true);
        for (let i = 0; i < 4; i++) {
          marche(i, s, F); let x = F.x, z = F.z, l = F.vol * .3 * al, y = sol(x, z) + .04 * TAILLE + l, ba = (i < 2 ? .02 : -.05) + l * (i < 2 ? 1.5 : 1.1), po = l * 1.4;
          if (i === LEV) { // il lève le genou, tient, et frappe un peu plus en avant
            const u = lisse(LEVE, LEVE + .75, t), a = leve, dv = lisse(LEVE + .3, FRAPPE, t) * .5 * (t < FRAPPE + 90 ? 1 : 0); x += d[0] * (dv + .35 * a); z += d[1] * (dv + .35 * a); y = sol(x, z) + .04 * TAILLE + l + (.33 + .08 * arme) * TAILLE * a; ba += (1.15 - .25 * arme) * a * u; po += 1.1 * a; }
          pied.set(x, y, z); B.patte(NOMS[i], pied, cap, i < 2 ? -1 : 1, ba, po);
        }
        const e = lisse(EFFACE, EFFACE + 2.3, t), f = eclat(t); me.visible = t > PART - .2 && e < 1; B.u.uDis.value = Math.max(e, 1 - lisse(PART - .2, PART + 1.1, t)); B.u.uDisC.value.set(...(e > 0 ? [4, 3.4, 2.4] : [.4, .5, .7])); me.castShadow = e < .6;
        const bo = .32 + .5 * f + .5 * rampe(t, FRAPPE, FRAPPE + 1, EFFACE + 1, 17); B.u.uBordC.value.set(.62 * bo, .68 * bo, .85 * bo); B.u.uLum.value = 1 + 2 * rampe(t, LEVE, FRAPPE, EFFACE, 16);
        omb.poser(O.x, me.position.y, O.z, .35 * TAILLE, .85 * TAILLE, cap, .5 * (1 - e));
        const h = rampe(t, FRAPPE + .3, FRAPPE + 1.5, EFFACE + .5, 16.6), n = rampe(t, FRAPPE - .02, FRAPPE + .03, FRAPPE + .1, FRAPPE + .7); halo.poser(0, arbreP[0], yA + HA * .62, arbreP[1], h > .01 ? 6.5 : 0, .34 * h, .24 * h, .1 * h); halo.poser(1, arbreP[0], yA + 1, arbreP[1], h > .01 ? 2.6 : 0, .5 * h, .36 * h, .15 * h); halo.poser(2, coup[0], yc + .3, coup[1], n > .01 ? 2.6 : 0, .8 * n, .7 * n, .5 * n); halo.poser(3, 0, 0, 0, 0, 0, 0, 0);
      }
      // place de la caméra (avant, côté, hauteur) autour du point d'arrêt
      const cp = courbe([[0, [3.4, 3.1, 1.5]], [.16, [4.6, 3, 1]], [.34, [6.4, 2.9, .95]], [.47, [8.2, 2.9, 1.2]], [.56, [8.7, 2.7, 1.25]], [.625, [8.9, 2.8, 1.0]], [.7, [12.6, 4, 1.5]], [.82, [13.8, 4, 2.1]], [1, [15.5, 5, 4.4]]]), ci = courbe([[0, 0], [.3, 1], [1, 1]]);
      // couloir de la scène : les ligneux qui la cacheraient s'effacent, le reste du paysage ne bouge pas
      const ecarte = p => { const x = p.x - S[0], z = p.z - S[1], a = x * d[0] + z * d[1], l = (x * g[0] + z * g[1]) * cote; return a > -2 ? a < 18 && l > -4.8 && l < 5.6 : a > -17 && l > -2.4 && l < 3.6; };
      return {
        objet: grp, ecarte,
        maj(t) { poser(t); fleurs.maj(t, .05 * rampe(t, FRAPPE, FRAPPE + .2, FRAPPE + .5, FRAPPE + 2)); foudre.maj(t); part.maj(t); on.maj(t); },
        camera(k) {
          const t = k * DUREE, p = cp(k), [x, z] = loc(p[0], p[1]); ch.a(av(clamp(t - .15, PART + .6, ARRET)), O); const gr = rampe(t, FRAPPE - .05, FRAPPE + 1.3), pl2 = rampe(t, LEVE - .4, LEVE + .5, FRAPPE, FRAPPE + .9), se = rampe(t, FRAPPE, FRAPPE + .02, FRAPPE + .1, FRAPPE + .8) * .09;
          const bx = O.x + O.tx * 1.5, bz = O.z + O.tz * 1.5, X = lerp(bx, (arbreP[0] + S[0]) / 2 + d[0] * .4, gr), Z = lerp(bz, (arbreP[1] + S[1]) / 2, gr), Y = lerp(sol(O.x, O.z) + .74 * TAILLE, y0 + 3.7, gr) - .35 * pl2;
          return { pos: [x + se * Math.sin(t * 71), sol(x, z) + p[2] + se * Math.sin(t * 83), z], cible: [X, Y + se * Math.sin(t * 77), Z], fov: lerp(lerp(40, 36, ci(k)), 50, gr) };
        },
        lumiere(k) {
          const t = k * DUREE, f = eclat(t), a = Math.atan2(-g[0] * cote, -g[1] * cote) + .5, h = rampe(t, FRAPPE, FRAPPE + 1.4, EFFACE + 1, 17), fi = lisse(EFFACE + .5, 17, t);
          return { teinte: [lerp(.95, 1.15, h), 1, lerp(1.25, .95, h)], force: 1.0 + 1.3 * f + .3 * h, ambiance: .95 + .8 * f + .25 * h, dir: [Math.sin(a), .55, Math.cos(a)],
            ciel: { nuit: .62 - .3 * fi, bas: [.17 + .16 * f + .08 * h, .20 + .18 * f + .05 * h, .27 + .24 * f], haut: [.028 + .05 * f, .038 + .06 * f, .066 + .1 * f], voile: .95 - .3 * fi, halo: .25, haloC: [.6, .7, 1], brume: 5 },
            onde: { x: coup[0], z: coup[1], k: clamp((t - FRAPPE) / 1.6, 0, 1), force: t > FRAPPE && t < FRAPPE + 1.6 ? 1.6 : 0, couleur: [1.5, 1.25, .7] } };
        }
      };
    }
  };
})();
