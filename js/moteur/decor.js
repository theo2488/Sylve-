// Sylve, moteur 3D : le décor continu autour de la parcelle.
// Le sol du jeu se prolonge jusqu'à l'horizon, avec la même matière et les mêmes arbres. Au loin, chaque arbre est une image
// tirée de son vrai modèle (deux triangles).
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G) return;
  const EAU = -.42; // niveau de l'étang (G.EAU, défini par terrain.js)
  const { RNG, clamp, lisse, lerp, fbm2 } = G.outils, R0 = 236;
  // ---------- le pays autour de la parcelle ----------
  // Étang littoral : au large, un cordon de dunes percé d'une passe le sépare de la mer ; côté terre, prés, bois puis montagnes.
  const T_PASSE = -26, long = (x, z) => x * .43 - z * .9;
  const cordon = (x, z, s) => { const t = long(x, z), c = 74 + 7 * Math.sin(t * .021); return Math.exp(-Math.pow((s - c) / 5.2, 2)) * (1 - Math.exp(-Math.pow((t - T_PASSE) / 7, 2))); };
  const large = (x, z, g) => g.rive(x, z) + (g.ile ? 0 : (-x * .9 - z * .43) * .38 * lisse(4, 40, g.sdBox(x, z)));
  // Le massif dont la montagne de la parcelle est le premier contrefort : il se soulève avec elle.
  // Il recule quand la parcelle grandit : son pied reste à la même distance du bord.
  const massif = (x, z, d, g) => { if (g && g.ile) { x -= g.W - 21; z += g.DP - 15.4; } const b = (a, c, r, h) => h * Math.exp(-((x - a) * (x - a) + (z - c) * (z - c)) / (r * r)), k = b(25, -26, 8, 11) + b(35, -39, 12, 23) + b(39, -18, 10, 13) + b(54, -49, 19, 33) + b(59, -15, 14, 17); return k < .02 ? 0 : k * lisse(0, 6, d) * (.62 + .8 * fbm2(x * .11 + 3, z * .11, 4)); };
  const LAGUNE = {
    massif,
    arbres: 12000,
    relief(x, z, d, g) {
      const s = large(x, z, g), f = fbm2(x * .019 + 5, z * .019 + 9, 3), terre = 1 - lisse(-14, 6, s);
      return massif(x, z, d, g) + cordon(x, z, s) * (5.4 + 2.6 * fbm2(x * .09, z * .09, 2)) + terre * lisse(5, 70, d) * (1 + 15 * f) + lisse(58, 165, -s) * (16 + 46 * f) + (fbm2(x * .07, z * .07, 2) - .5) * 1.6 * lisse(3, 18, d) * (1 - lisse(-2, 6, s));
    },
    bois(x, z, h, d, g) {
      const s = large(x, z, g); if (s > 2) return s > 60 && h > 1.6 ? .10 : 0; // pins épars sur la dune, rien dans le marais
      return clamp(lisse(.5, 2.5, massif(x, z, d, g)) * .5 + lisse(2.4, 7, h + (fbm2(x * .05 + 3, z * .05, 3) - .5) * 8) * 1.05 + (fbm2(x * .06 + 40, z * .06, 3) > .585 ? .55 : 0), 0, 1);
    },
    especes: (h, s, g, k) => s > 60 ? [0, 1] : k > 1.5 ? [.12, .88] : h > 13 ? [.05, .95] : h > 7 ? [.5, .5] : [.92, .08],
    teinte(x, z, h, g) {
      const s = large(x, z, g), k = fbm2(x * .03 + 8, z * .03, 3), pre = [lerp(1.35, 2.1, k), lerp(2.1, 2.35, k), lerp(.95, 1.0, k)], r = fbm2(x * .13 + 13, z * .13 + 5, 3);
      const mar = r > .56 ? [1.85, 1.3, 1.0] : [1.5, 1.7, 1.2], a = lisse(4.6, 6.6, s), sable = lisse(58, 66, s) * lisse(-.6, .5, h);
      const roc = lisse(6.5, 11, massif(x, z, g.sdBox(x, z), g) + (r - .5) * 6); // la roche garde sa couleur
      return pre.map((v, i) => lerp(lerp(lerp(v, mar[i], a), [3.9, 2.35, 2.9][i], sable), 1, roc));
    }
  };
  // ---------- le pays habité, autour de la parcelle : chemins, champs, haies et arbres isolés ----------
  // Tout est peint dans la carte du pays ou ajouté aux arbres lointains (deux triangles chacun) : aucun appel de dessin de plus.
  // Chemins : le premier longe la parcelle là où le hameau viendra s'installer (hameau.js suit le même tracé), les autres partent dans la plaine.
  const campagne = g => {
    const s = g.PATH[0], dx = g.POND.x - 2.6 * g.ech, dz = g.DP + 5;
    const L = [[[s[0] - .6, s[1] - .5], [s[0] + .6, s[1] + 1.4], [s[0] - .6, g.DP + 1.8], [20.4 + dx, dz - 1.4], [15 + dx, dz - .1], [8 + dx, dz + .3], [2 + dx, dz + .2], [-4 + dx, dz + .7], [-10 + dx, dz + .85], [-15 + dx, dz + 1.3], [-20 + dx, dz + 4], [-23 + dx, dz + 12], [-19 + dx, dz + 28], [-12 + dx, dz + 52], [-14 + dx, dz + 90]],
      [[s[0] + .2, g.DP + 1], [s[0] + 7, g.DP + 5], [s[0] + 19, g.DP + 6], [s[0] + 38, g.DP + 13], [s[0] + 62, g.DP + 9], [s[0] + 100, g.DP + 22]],
      [[s[0] + 19, g.DP + 6], [s[0] + 22, g.DP - 8], [s[0] + 29, g.DP - 20], [s[0] + 44, g.DP - 28]]];
    return L.map(p => new T.CatmullRomCurve3(p.map(q => new T.Vector3(q[0], 0, q[1]))).getSpacedPoints(p.length * 6).map(v => [v.x, v.z]));
  };
  // champs : un quadrillage tourné, aux lignes ondulées ; [rang du champ, distance à la limite la plus proche]
  const CHA = [0, 0], champDe = (x, z) => { const a = x * .94 + z * .34 + 5 * Math.sin(z * .045), b = (z * .94 - x * .34) + 6 * Math.sin(x * .037 + 1), i = Math.floor(a / 18), q = b / 24 + (i & 1) * .45, j = Math.floor(q), u = a / 18 - i, v = q - j; CHA[0] = G.outils.h2(i + 90, j + 40); CHA[1] = Math.min(Math.min(u, 1 - u) * 18, Math.min(v, 1 - v) * 24); return CHA; };
  const CULTURES = [[1, 1, 1], [1.4, .98, .9], [.72, .88, .9], [1.75, 1.08, .92], [1.08, 1.12, .98], [1.15, .8, .85]]; // teinte de chaque champ, multipliée à celle du pré : foin, herbe drue, chaume clair, regain, labour voilé
  // Autour des milieux visités de près : une campagne vallonnée et boisée.
  const CAMPAGNE = {
    arbres: 5200,
    relief(x, z, d, g) { const f = fbm2(x * .024 + 5, z * .024 + 9, 3), m = g.mode === 'montagne'; return lisse(4, 55, d) * (m ? 6 + 34 * f : 1 + 13 * f) + lisse(60, 170, d) * (12 + 30 * f) + (fbm2(x * .08, z * .08, 2) - .5) * 1.8 * lisse(2, 14, d); },
    bois: (x, z, h, d, g) => clamp(lisse(1.8, 6, h + (fbm2(x * .06 + 3, z * .06, 3) - .5) * 7) + (fbm2(x * .07 + 40, z * .07, 3) > (g.mode === 'foret' ? .44 : .58) ? .6 : 0), 0, 1),
    especes: (h, s, g) => g.mode === 'montagne' || h > 13 ? [.05, .95] : h > 7 ? [.5, .5] : [.92, .08],
    teinte(x, z) { const k = fbm2(x * .03 + 8, z * .03, 3); return [lerp(1.35, 2.1, k), lerp(2.1, 2.35, k), lerp(.95, 1.0, k)]; }
  };
  const pays = g => g.ile || g.mode === 'marais' ? LAGUNE : CAMPAGNE;

  // ---------- arbres lointains : chaque espèce est photographiée une fois, dans la lumière du jeu ----------
  const ESSENCES = ['chene', 'sapin'], MOIS_PLEIN = 7, MOIS_NU = 12.05; // les photos se prennent en plein feuillage et sans feuilles, avant le givre : la saison est posée ensuite
  let photo = null;
  function photographier(renderer) {
    if (photo) return photo;
    const F = window.SylveFlore, ids = ESSENCES.map((e, i) => F.especes[e] ? e : Object.keys(F.especes).filter(k => F.especes[k].type === 'arbre')[i]).concat(''), c = 256, n = 4; /* quatre cases, pour une largeur puissance de deux (WebGL 1) */ ids[2] = ids[0]; // la troisième photo : le feuillu dépouillé de l'hiver
    const rt = new T.WebGLRenderTarget(c * n, c, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, encoding: T.sRGBEncoding });
    const s = new T.Scene(), sol = new T.DirectionalLight(new T.Color(1, .82, .6), 3), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100), tailles = [];
    sol.position.copy(G.u.uSoleilDir.value).multiplyScalar(20); s.add(sol, new T.HemisphereLight(new T.Color(.56, .70, .98), new T.Color(.5, .5, .36), 1.0));
    const tm = renderer.toneMapping, cc = renderer.getClearColor(new T.Color()).clone(), ca = renderer.getClearAlpha(), ac = renderer.autoClear;
    renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x24331a, 0); renderer.autoClear = false; renderer.clear();
    ids.forEach((id, i) => {
      const g = F.geometrie(id, 0); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y * 1.04, l = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.05, t = Math.max(h, 2 * l);
      const m = new T.Mesh(g, F.materiau(id)); m.frustumCulled = false; s.add(m); tailles.push(t);
      Object.assign(cam, { left: -t / 2, right: t / 2, top: t / 2, bottom: -t / 2 }); cam.position.set(9, h / 2 + 7, 16); cam.lookAt(0, h / 2, 0); cam.updateProjectionMatrix();
      rt.viewport.set(i * c, 0, c, c); rt.scissor.set(i * c, 0, c, c); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.info.reset(); /* sans quoi les attributs ne seraient pas renvoyés à la carte */ G.saisons.figer(i === 2 ? MOIS_NU : MOIS_PLEIN, () => renderer.render(s, cam)); s.remove(m);
    });
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.toneMapping = tm;
    return (photo = { rt, tailles, n });
  }

  // Une image de plus dans la case restée libre (parcelles.js : les roseaux). Faite seulement si on la demande : sans elle, la planche est celle d'avant.
  function photographierPlus(renderer, id) {
    if (photo.plus) return photo.plus; const F = window.SylveFlore, c = 256, g = F.geometrie(id, 0); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y * 1.04, l = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.05, t = Math.max(h, 2 * l);
    const s = new T.Scene(), sol = new T.DirectionalLight(new T.Color(1, .82, .6), 3), cam = new T.OrthographicCamera(-t / 2, t / 2, t / 2, -t / 2, .1, 100), m = new T.Mesh(g, F.materiau(id)); sol.position.copy(G.u.uSoleilDir.value).multiplyScalar(20); m.frustumCulled = false; s.add(sol, new T.HemisphereLight(new T.Color(.56, .70, .98), new T.Color(.5, .5, .36), 1.0), m); cam.position.set(9, h / 2 + 7, 16); cam.lookAt(0, h / 2, 0);
    const tm = renderer.toneMapping, cc = renderer.getClearColor(new T.Color()).clone(), ca = renderer.getClearAlpha(), ac = renderer.autoClear, av = renderer.getRenderTarget(); renderer.toneMapping = T.NoToneMapping; renderer.autoClear = false; photo.rt.viewport.set(3 * c, 0, c, c); photo.rt.scissor.set(3 * c, 0, c, c); photo.rt.scissorTest = true; renderer.setRenderTarget(photo.rt); renderer.info.reset();
    G.saisons.figer(MOIS_PLEIN, () => renderer.render(s, cam)); renderer.setRenderTarget(av); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.toneMapping = tm; return (photo.plus = { e: 3, taille: t });
  }

  function creer(geo, o) {
    const uMassif = { value: 1 }, P = pays(geo), grp = new T.Group(), H = geo.height, sd = geo.sdBox, q = o.qualite, TX = geo.ile && q ? 640 : 512, vue = o.vue; grp.name = 'decor';
    // ----- carte du pays : teinte (x 0,5) et hauteur ; sert au sol et à l'eau -----
    const data = new Uint8Array(TX * TX * 4), pas = 2 * R0 / TX;
    const rnd = RNG(77), arbres = [], occ = {};
    for (let k = 0, n = P.arbres * (q === 0 ? .6 : 1); k < 90000 && arbres.length < n; k++) {
      const a = rnd() * 6.2832, r = (geo.ile ? geo.DP : 8) + Math.pow(rnd(), .72) * 205, x = Math.cos(a) * r, z = Math.sin(a) * r, d = sd(x, z); if (d < 2.2) continue;
      const h = H(x, z); if (P === LAGUNE && P.massif(x, z, d, geo) > 11 + rnd() * 4) continue; // limite des arbres
      const w = P.bois(x, z, h, d, geo); if (rnd() > w) continue;
      if (d < 5 || (d < 15 && x * vue.x + z * vue.z > 4)) continue; // rien de haut entre l'œil et la parcelle
      const cel = Math.round(x / 1.15) + ':' + Math.round(z / 1.15); if (occ[cel]) continue; occ[cel] = 1;
      arbres.push({ x, y: h, z, e: rnd() < P.especes(h, large(x, z, geo), geo, P.massif ? P.massif(x, z, d, geo) : 0)[0] ? 0 : 1, s: (.75 + rnd() * .6), c: .82 + rnd() * .36, m: rnd() < .5, k: P.massif ? P.massif(x, z, d, geo) : 0 });
    }
    // haies au bord des champs et arbres isolés : hasard à part, le tirage ci-dessus et celui de la lisière ne changent pas
    const VO = geo.ile ? campagne(geo) : null, dVoie = (x, z) => { let m = 1e9; for (const L of VO) m = Math.min(m, geo.dLine(L, x, z)); return m; };
    if (VO) {
      const rh = RNG(505), plus = [], ok = (x, z, d, bas) => d > 5 && (bas ? d > 9 : !(d < 18 && x * vue.x + z * vue.z > 4)) && !(Math.abs(x + 2) < 25 && z > 0 && z < geo.DP + 16) && large(x, z, geo) < -1 && P.massif(x, z, d, geo) < .3 && dVoie(x, z) > 1.8, pose = (x, z, s, e) => { const cel = Math.round(x / 1.15) + ':' + Math.round(z / 1.15); if (occ[cel]) return; occ[cel] = 1; plus.push({ x, y: H(x, z), z, e: e || 0, s, c: .8 + rh() * .3, m: rh() < .5, k: P.massif(x, z, sd(x, z), geo) }); };
      for (let i = -65; i <= 65; i++) for (let j = -65; j <= 65; j++) { // une maille de 1,8 unité : on y plante si elle est sur une limite de champ
        const x = i * 1.8 + (rh() - .5) * .7, z = j * 1.8 + (rh() - .5) * .7, t = rh(), u = rh(), q = champDe(x, z), h = q[0], b = q[1], d = sd(x, z); const haut = b >= .95 || t < .1; if (d > 85 || !ok(x, z, d, !haut)) continue;
        if (b < .95 && fbm2(x * .05 + 60, z * .05, 2) > .44) { if (t < .95) pose(x, z, haut ? .85 + u * .35 : .42 + u * .26); } else if (b > 4 && t < .003 + .006 * h) pose(x, z, .95 + u * .35);
      }
      arbres.unshift(...plus);
    }
    const ombre = new Float32Array(TX * TX).fill(1), S = G.u.uSoleilDir.value;
    for (const t of arbres) for (const [av, ray, f] of [[.4, 1.0, .62], [1.6, 1.0, .74]]) { // ombre portée peinte au sol, à l'opposé du soleil
      const cx = (t.x - S.x * av + R0) / pas, cz = (t.z - S.z * av + R0) / pas, rr = ray * t.s / pas + .6;
      for (let j = Math.floor(cz - rr); j <= cz + rr; j++) for (let i = Math.floor(cx - rr); i <= cx + rr; i++) if (i >= 0 && j >= 0 && i < TX && j < TX) { const e = Math.hypot(i + .5 - cx, j + .5 - cz) / rr; if (e < 1) ombre[j * TX + i] = Math.min(ombre[j * TX + i], lerp(f, 1, e * e)); }
    }
    for (let j = 0; j < TX; j++) for (let i = 0; i < TX; i++) {
      const x = -R0 + (i + .5) * pas, z = -R0 + (j + .5) * pas, k = (j * TX + i) * 4, d = sd(x, z); const h = H(x, z); if (d < -3) { data.fill(64, k, k + 3); data[k + 3] = clamp((h + 4) / 6, 0, 1) * 255; continue; }
      let c = P.teinte(x, z, h, geo), b = lisse(-.6, geo.ile ? 6 : 1.6, d); const s = ombre[j * TX + i];
      if (VO && d < 115 && large(x, z, geo) < 7) {
        const q = champDe(x, z), k = lisse(5, 14, d) * lisse(115, 80, d) * lisse(0, -6, large(x, z, geo)) * lisse(1.5, .1, P.massif(x, z, d, geo)), t = CULTURES[Math.floor(q[0] * 6) % 6], bo = lisse(.4, 1.3, q[1]);
        c = c.map((v, a) => v * lerp(1, lerp([.8, .86, .8][a], t[a], bo) * (1 + .05 * Math.sin((x * .94 + z * .34) * 1.9)), k)); // limite d'herbe haute, puis la teinte du champ et ses passages
        if (d > -1) { const w = dVoie(x, z), kv = lisse(1.15, .35, w + (fbm2(x * .5, z * .5, 2) - .5) * .5); if (kv > 0) { c = c.map((v, a) => lerp(lerp(1, v, b), [2.5, 1.72, 1.5][a], kv * .75)); b = 1; } }
      }
      for (let a = 0; a < 3; a++) data[k + a] = clamp(lerp(1, c[a], b) * s * .25, 0, 1) * 255;
      data[k + 3] = clamp((h + 4) / 6, 0, 1) * 255;
    }
    const carte = new T.DataTexture(data, TX, TX, T.RGBAFormat); carte.minFilter = T.LinearMipmapLinearFilter; carte.magFilter = T.LinearFilter; carte.generateMipmaps = true; carte.anisotropy = 4; carte.needsUpdate = true;

    // ----- sol : anneaux de plus en plus larges à partir du bord de la parcelle -----
    const NA = q === 0 ? 112 : 176, NR = q === 0 ? 40 : 58, bp = geo.contour(NA), n = (NA + 1) * (NR + 1), Po = new Float32Array(n * 3), N = new Float32Array(n * 3), Co = new Float32Array(n * 3), Uv = new Float32Array(n * 2), So = new Float32Array(n * 3), Sa = new Float32Array(n * 4);
    for (let i = 0, k = 0; i <= NR; i++) { const e = i === 0 ? -.35 : (Math.exp(i / NR * 4.6) - 1) / (Math.exp(4.6) - 1) * (R0 - 24);
      for (let j = 0; j <= NA; j++, k++) {
        const p = bp[j % NA], u = .02, gx = sd(p.x * 1.002 + u, p.y * 1.002) - sd(p.x * 1.002 - u, p.y * 1.002), gz = sd(p.x * 1.002, p.y * 1.002 + u) - sd(p.x * 1.002, p.y * 1.002 - u), L = Math.hypot(gx, gz) || 1;
        // les directions s'ouvrent vers l'extérieur : aucun anneau ne se croise
        const an = Math.atan2(p.y, p.x), w = lisse(0, 60, e), dx = lerp(gx / L, Math.cos(an), w), dz = lerp(gz / L, Math.sin(an), w), x = p.x + dx * e, z = p.y + dz * e, h = H(x, z), v = Math.max(.12, e * .03);
        Po.set([x, h - (i === 0 ? .02 : 0), z], k * 3); Uv.set([x * .42, z * .42], k * 2);
        const nx = H(x - v, z) - H(x + v, z), nz = H(x, z - v) - H(x, z + v), nl = Math.hypot(nx, 2 * v, nz); N.set([nx / nl, 2 * v / nl, nz / nl], k * 3);
        const m = geo.matiere(x, z, h), f = lisse(-.3, geo.ile ? 6.5 : 2.2, e), pente = 1 - 2 * v / nl; // la teinte du milieu voisin se fond dans celle du pays
        { const mv = P.massif ? P.massif(x, z, e, geo) : 0, au = lerp(-2, 5.3 + (mv + (fbm2(x * .35, z * .35, 3) - .5) * 6 - 15) / 3, lisse(0, 4, mv)), mt = m.alt > -8; // neige du massif : même échelle d'altitude que la montagne de la parcelle
          Sa.set([G.saisons.NOMS.indexOf(m.biome), f, mt ? lerp(m.alt, au, f) : au, 1 - lisse(.45, .65, pente) * .6], k * 4); }
        Co.set(m.c.map(c => lerp(c, 1, f)), k * 3); So.set([lerp(m.sol, .07 + lisse(.5, .62, fbm2(x * .2, z * .2, 3)) * .3 + (P === LAGUNE ? (1 - lisse(EAU - .1, EAU + .22, h)) * .9 : 0), f), Math.max(m.roche * (1 - f), lisse(.36, .52, pente) * (P.massif ? .55 + .45 * lisse(9, 16, P.massif(x, z, e, geo)) : 1), P.massif ? lisse(11, 20, P.massif(x, z, e, geo) + (fbm2(x * .3, z * .3, 3) - .5) * 9) : 0), Math.max(m.neige * (1 - f), P.massif ? lisse(15, 18, P.massif(x, z, e, geo) + (fbm2(x * .35, z * .35, 3) - .5) * 6) * (1 - lisse(.45, .65, pente) * .6) : 0)], k * 3);
      }
    }
    // index rangé par secteurs (et non par anneaux), deux tours à la suite : on n'en dessine que l'arc visible, d'un seul tenant (voir champ()).
    // Version légère (qualité abaissée en cours de partie) : un secteur sur deux.
    const arcs = pasA => { const I = []; for (let t = 0; t < 2; t++) for (let j = pasA; j <= NA; j += pasA) for (let i = 1; i <= NR; i++) { const a = i * (NA + 1) + j, b = a - pasA, c = a - NA - 1, d = c - pasA; I.push(d, c, b, b, c, a); } return I; };
    const SEC = 16; // secteurs du tri : NA en est un multiple dans toutes les qualités
    const Ma = new Float32Array(n); if (P.massif) for (let k = 0; k < n; k++) Ma[k] = P.massif(Po[k * 3], Po[k * 3 + 2], sd(Po[k * 3], Po[k * 3 + 2]), geo);
    const g = new T.BufferGeometry(); g.setAttribute('aMassif', new T.BufferAttribute(Ma, 1)); g.setAttribute('position', new T.BufferAttribute(Po, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(Co, 3)); g.setAttribute('uv', new T.BufferAttribute(Uv, 2)); g.setAttribute('aSol', new T.BufferAttribute(So, 3)); g.setAttribute('aSais', new T.BufferAttribute(Sa, 4)); g.setIndex(arcs(1));
    const mat = o.materiauSol(G.textures(q), { carte, r: R0, massif: uMassif }); mat.side = T.DoubleSide;
    const sol = new T.Mesh(g, mat); sol.frustumCulled = false; sol.receiveShadow = true; grp.add(sol);

    // ----- arbres -----
    const secteur = (x, z) => Math.min(SEC - 1, Math.floor((Math.atan2(z, x) + Math.PI) / (2 * Math.PI) * SEC));
    const ph = photographier(o.renderer), gA = new T.InstancedBufferGeometry(), A = new Float32Array(arbres.length * 4), B = new Float32Array(arbres.length * 4);
    arbres.forEach((t, i) => { t.rang = i; t.sec = secteur(t.x, t.z); });
    arbres.sort((a, b) => a.sec - b.sec || a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z).forEach((t, i) => { A.set([t.x, t.y - .06, t.z, ph.tailles[t.e] * t.s], i * 4); B.set([t.e / ph.n, t.c, t.m ? 1 : 0, t.k], i * 4); });
    gA.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); gA.setIndex([0, 1, 2, 2, 1, 3]);
    // les arbres sont rangés par secteurs, du plus proche au plus lointain dans chacun ; champ() recopie ceux des secteurs visibles en tête des tableaux
    let bA = new T.InstancedBufferAttribute(new Float32Array(A.length + 176), 4), bB = new T.InstancedBufferAttribute(new Float32Array(B.length + 176), 4); /* places de plus : les vergers du hameau (12), puis ceux des ouvrages et l'alignement (32) */ bA.setUsage(T.DynamicDrawUsage); bB.setUsage(T.DynamicDrawUsage);
    gA.setAttribute('aA', bA); gA.setAttribute('aB', bB); gA.instanceCount = 0;
    const mA = new T.ShaderMaterial({
      fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { tP: { value: ph.rt.texture }, uN: { value: 1 / ph.n }, uMassif, uNuit: G.u.uNuit, uSaiArbre: G.saisons.uSaiArbre, uSaiFroid: G.saisons.uFroid }), side: T.DoubleSide,
      vertexShader: `attribute vec4 aA; attribute vec4 aB; uniform float uN; uniform float uMassif; varying vec2 vU; varying float vC; varying float vY; uniform vec4 uSaiArbre; uniform float uSaiFroid; varying vec4 vS;
        #include <fog_pars_vertex>
        void main(){ vec4 c = modelMatrix * vec4( aA.x, aA.y - aB.w * ( 1. - uMassif ), aA.z, 1. ); vec3 d = cameraPosition - c.xyz; vec2 r = normalize( vec2( d.z, -d.x ) + 1e-4 );
          vec3 av = normalize( d ); vec3 dr = vec3( r.x, 0., r.y ), ha = normalize( cross( av, dr ) ); // panneau tourné vers l'œil, un peu couché vu de haut
          ha = normalize( mix( vec3( 0., 1., 0. ), ha, .55 ) );
          c.xyz += ( dr * position.x + ha * ( position.y - .07 ) ) * aA.w;
          vU = vec2( ( ( aB.z > .5 ? 1. - uv0( position ).x : uv0( position ).x ) * .98 + .01 ) * uN + aB.x, position.y ); vC = aB.y; vY = position.y;
          { float h = fract( sin( dot( aA.xz, vec2( 12.99, 78.23 ) ) ) * 4375.85 ), feu = step( aB.x, .1 ); vS = vec4( 1., 1., 1., uSaiFroid * ( feu > .5 ? .55 : .85 ) ); // feuillu : teinte du jour, un peu avancée ou retardée d'un arbre à l'autre ; sans feuilles, il change de photo
            if ( feu > .5 ) { if ( uSaiArbre.w * 1.2 - .06 > h ) { vU.x += 2. * uN; vS.rgb = vec3( 1.25, 1.12, 1.05 ); } else vS.rgb = mix( vec3( 1. ), uSaiArbre.rgb, .8 ) * ( vec3( 1. ) + clamp( uSaiArbre.r - 1.3, 0., 1. ) * vec3( .25, -.45, 0. ) * ( h - .5 ) ); } }
          vec4 mvPosition = viewMatrix * c; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`.replace('void main()', 'vec2 uv0( vec3 p ){ return vec2( p.x + .5, p.y ); }\nvoid main()'),
      fragmentShader: `uniform sampler2D tP; uniform float uNuit; varying vec2 vU; varying float vC; varying float vY; varying vec4 vS;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec4 t = texture2D( tP, vU ); if( t.a < .38 ) discard; vec3 c = pow( t.rgb / max( t.a, .4 ), vec3( 2.2 ) ) * vC * vec3( .50, .56, .46 ) * vS.rgb; c = mix( c, vec3( .50, .55, .64 ), vS.w * ( .3 + .7 * smoothstep( .05, .2, c.g ) ) * smoothstep( .1, .8, vY ) ); c *= mix( .55, 1.15, smoothstep( .05, .75, vY ) ); c = mix( c, c * vec3( .13, .18, .34 ), uNuit ); gl_FragColor = vec4( c, 1. );
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
    const bois = new T.Mesh(gA, mA); bois.frustumCulled = false; grp.add(bois);

    // ----- herbe haute au bord de la parcelle : la lisière ne se voit pas -----
    const F = window.SylveFlore, hb = F.herbe(1, 'pays'), touffes = [];
    for (let k = 0; k < 120000 && touffes.length < (q === 0 ? 1800 : geo.ile && q === 2 ? 9000 : 8000); k++) { const x = (rnd() - .5) * (2 * geo.W + 32), z = (rnd() - .5) * (2 * geo.DP + 32), d = sd(x, z); if (d < -.6 || d > 16 || rnd() > Math.exp(-Math.max(0, d) / 3.6)) continue; if (VO && dVoie(x, z) < .62) continue; const h = H(x, z); if (P.massif && P.massif(x, z, d, geo) > .25) continue; /* le massif ne se soulève qu'avec la montagne : une touffe y flotterait avant */ if (h < EAU + .1 || (geo.rive(x, z) > 5 && rnd() > .35)) continue; touffes.push([x, h, z]); }
    const im = new T.InstancedMesh(hb.geometrie, hb.materiau, touffes.length), M = new T.Matrix4(), Qt = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), t0 = F.solTeinte('prairie'), col = new T.Color();
    touffes.forEach((p, i) => { const s = (.95 + rnd() * .7) * (1 - .35 * lisse(4, 15, sd(p[0], p[2]))); M.compose(V.set(p[0], p[1], p[2]), Qt.setFromEuler(E.set(0, rnd() * 6.28, 0)), W.set(s, s, s)); im.setMatrixAt(i, M); im.setColorAt(i, col.copy(F.solTeinte(geo.biomeAt(p[0], p[2]))).lerp(t0, lisse(0, 9, sd(p[0], p[2])) * (geo.rive(p[0], p[2]) > 5 ? 0 : 1)).multiplyScalar(.75 + rnd() * .45)); });
    im.frustumCulled = false; im.receiveShadow = true; grp.add(im);

    // ----- ce que voit la caméra : appelé par la scène quand elle a bougé, jamais à chaque image -----
    // Sol : le plus petit arc de secteurs visibles. Arbres : ceux des secteurs visibles. Touffes : une à une ; au loin, une part s'efface en
    // rétrécissant et les autres s'élargissent, comme l'herbe de la parcelle. Aucune allocation : les tableaux complets sont recopiés en tête.
    const vusec = new Uint8Array(SEC), debS = new Int32Array(SEC + 1), M0 = im.instanceMatrix.array.slice(), C0 = im.instanceColor.array.slice(), nT = touffes.length; im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.instanceColor.setUsage(T.DynamicDrawUsage);
    { let i = 0; for (let k = 0; k <= SEC; k++) { while (i < arbres.length && arbres[i].sec < k) i++; debS[k] = i; } }
    const rangA = Float32Array.from(arbres, t => t.rang / arbres.length);
    const Bs = new Float32Array(SEC * 8 * 4).fill(NaN); // volumes : par secteur, huit couronnes (centre et rayon)
    { // sphères englobantes par secteur du sol et par couronne d'anneaux
      const pj = NA / SEC, pr = Math.ceil(NR / 8);
      for (let s = 0; s < SEC; s++) for (let q = 0; q < 8; q++) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = q * pr; i <= Math.min(NR, (q + 1) * pr); i++) for (let j = s * pj; j <= (s + 1) * pj; j++) { const k = (i * (NA + 1) + j) * 3, x = Po[k], y = Po[k + 1], z = Po[k + 2], yb = y - Ma[k / 3]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (yb < y0) y0 = yb; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (x1 >= x0) Bs.set([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2], (s * 8 + q) * 4);
      }
    }
    const SA = new Float32Array(SEC * 8 * 4).fill(NaN); // mêmes volumes pour les arbres : par secteur, huit couronnes de 28 unités
    { const L = Array.from({ length: SEC * 8 }, () => [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]);
      arbres.forEach(t => { const b = L[t.sec * 8 + Math.min(7, Math.floor(Math.hypot(t.x, t.z) / 28))]; b[0] = Math.min(b[0], t.x); b[1] = Math.max(b[1], t.x); b[2] = Math.min(b[2], t.y - t.k); /* t.k : le massif avant qu'il ne se soulève */ b[3] = Math.max(b[3], t.y + 5); b[4] = Math.min(b[4], t.z); b[5] = Math.max(b[5], t.z); });
      L.forEach((b, i) => { if (b[1] >= b[0]) SA.set([(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, Math.hypot(b[1] - b[0], b[3] - b[2], b[5] - b[4]) / 2 + 3], i * 4); }); }
    const couronne = Int32Array.from(arbres, t => t.sec * 8 + Math.min(7, Math.floor(Math.hypot(t.x, t.z) / 28))), vuA = new Uint8Array(SEC * 8);
    const vu = (V, o, dans, cam) => { const dx = V[o] - cam.x, dy = V[o + 1] - cam.y, dz = V[o + 2] - cam.z; return dans(V[o], V[o + 1], V[o + 2], V[o + 3], dx * dx + dy * dy + dz * dz); };
    let pays2 = null, sansTouffe = null; // parcelles achetées (parcelles.js) : arbres de plus, par groupes, et touffes de la lisière qui s'effacent ; null tant que le foncier est fermé
    let nivH = 0, nivT = null, couv = null, verger = [], plantes = [], sousA = null, sousT = null; // sousA, sousT : arbres et touffes que recouvre un ouvrage
    // hameau : niveau affiché, niveau à partir duquel chaque touffe s'efface, arbres
    let leger = false; const LISIERE = [[14, 30, .36], [20, 38, .5], [22, 42, .55]]; // par qualité : début, fin, part gardée au loin
    function champ(dans, cam, qual) { // dans(x, y, z, rayon, d2) : vrai si la sphère touche le champ, marge comprise
      const bas = qual === 0 && q > 0;
      if (bas !== leger) { leger = bas; g.index.array.set(arcs(bas ? 2 : 1)); g.index.needsUpdate = true; }
      // sol
      for (let s = 0; s < SEC; s++) { vusec[s] = 0; for (let k = 0; k < 8 && !vusec[s]; k++) { const o = (s * 8 + k) * 4; if (Bs[o + 3] > 0 && vu(Bs, o, dans, cam)) vusec[s] = 1; } }
      let trou = 0, fin = 0; for (let s = 0, n = 0; s < SEC * 2; s++) { if (vusec[s % SEC]) n = 0; else if (++n > trou && n <= SEC) { trou = n; fin = (s + 1) % SEC; } } // plus long arc caché, qui finit avant le secteur « fin »
      const col = NA / (leger ? 2 : 1) / SEC; g.setDrawRange(Math.floor(fin * col) * NR * 6, (leger ? Math.ceil((SEC - trou) * col) + 1 : (SEC - trou) * col) * NR * 6); sol.visible = trou < SEC;
      // arbres
      for (let i = 0; i < SEC * 8; i++) { const o = i * 4; vuA[i] = SA[o + 3] > 0 && vu(SA, o, dans, cam) ? 1 : 0; }
      let n = 0; const a = bA.array, b = bB.array, lim = leger ? .6 : 1; // qualité abaissée : les mêmes 60 % d'arbres qu'un démarrage en qualité 0
      for (let i = 0; i < arbres.length; i++) if (vuA[couronne[i]] && rangA[i] < lim && !(sousA && sousA[i])) { const o = i * 4, w = n++ * 4; for (let j = 0; j < 4; j++) { a[w + j] = A[o + j]; b[w + j] = B[o + j]; } }
      for (const t of verger) if (t[0] <= nivH && !(t[4] <= nivH)) { const w = n++ * 4; a[w] = t[1]; a[w + 1] = H(t[1], t[2]) - .05; a[w + 2] = t[2]; a[w + 3] = ph.tailles[0] * t[3]; b[w] = 0; b[w + 1] = .9 + (t[1] * .37 % 1) * .2; b[w + 2] = t[0] & 1; b[w + 3] = 0; }
      for (const t of plantes) { const w = n++ * 4; a[w] = t[1]; a[w + 1] = H(t[1], t[2]) - .05; a[w + 2] = t[2]; a[w + 3] = ph.tailles[0] * t[3]; b[w] = 0; b[w + 1] = .92 + (Math.abs(t[1]) * .37 % 1) * .16; b[w + 2] = Math.abs(Math.round(t[1])) & 1; b[w + 3] = 0; }
      if (pays2) for (const q of pays2) { if (!vu(q.s, 0, dans, cam)) continue; a.set(q.A, n * 4); b.set(q.B, n * 4); n += q.n; }
      gA.instanceCount = n; bois.visible = n > 0; if (n) { bA.updateRange.count = bB.updateRange.count = n * 4; bA.needsUpdate = bB.needsUpdate = true; }
      // touffes de la lisière
      let m = 0; const e = im.instanceMatrix.array, c = im.instanceColor.array, nt = leger ? Math.min(nT, 1800) : nT, E3 = LISIERE[qual], d0 = E3[0], d1 = E3[1], pm = E3[2];
      for (let i = 0; i < nt; i++) {
        if (nivH && nivT[i] && nivT[i] <= nivH || sansTouffe && sansTouffe[i] || sousT && sousT[i]) continue;
        const o = i * 16, x = M0[o + 12], y = M0[o + 13], z = M0[o + 14], dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = dx * dx + dy * dy + dz * dz; if (!dans(x, y + .3, z, .7, d)) continue;
        const pa = d > d0 * d0 ? 1 - (1 - pm) * lisse(d0, d1, Math.sqrt(d)) : 1, f = pa < 1 ? clamp((pa - (i * .618034) % 1) / .08 + (pa - pm) / (1 - pm), 0, 1) : 1; if (f <= .02) continue;
        const k = f * Math.pow(pa, -.4), w = m++, p = w * 16; for (let j = 0; j < 12; j++) e[p + j] = M0[o + j] * k; e[p + 12] = x; e[p + 13] = y; e[p + 14] = z; e[p + 15] = 1; for (let j = 0; j < 3; j++) c[w * 3 + j] = C0[i * 3 + j];
      }
      im.count = m; im.visible = m > 0; if (m) { im.instanceMatrix.updateRange.count = m * 16; im.instanceColor.updateRange.count = m * 3; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    }

    // ----- étang et mer : dans la parcelle, la profondeur vient de la carte fine du terrain, qui dessine les chenaux du marais -----
    if (P === LAGUNE) {
      const bo = o.terrain.boite, cm = geo.ile ? geo.CENTERS.marais : [0, 0];
      const w = new T.Mesh(new T.CircleGeometry(R0 + 100, 64).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: true, defines: { CIEL_SIMPLE: 1 },
        uniforms: {
          uSoleilDir: G.u.uSoleilDir, uTemps: G.u.uTemps, uNuit: G.u.uNuit, tH: { value: carte }, tF: { value: o.terrain.texH },
          uB: { value: new T.Vector4(bo.x0, bo.z0, bo.w, bo.d) }, uR: { value: R0 }, uEau: { value: EAU }, uFog: { value: .0036 },
          // usure de l'étang : uUsure = (verdissement, trouble) ; uUsC = centre (x, z) et rayon de la zone touchée, devant le marais
          uUsure: { value: new T.Vector2() }, uUsC: { value: new T.Vector3(cm[0], cm[1], 13 * geo.unite) }
        },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'varying vec3 vW; uniform sampler2D tH; uniform sampler2D tF; uniform vec4 uB; uniform float uR; uniform float uEau; uniform float uFog;'
          + '\n#ifdef USURE\n uniform vec2 uUsure; uniform vec3 uUsC;\n#endif\n' + G.GLSL.CIEL + `
          void main(){ vec3 V = cameraPosition - vW; float D = length( V ); V /= D; vec2 uw = ( vW.xz + uR ) / ( 2. * uR ), uf = ( vW.xz - uB.xy ) / uB.zw; float h = uw.x > .004 && uw.y > .004 && uw.x < .996 && uw.y < .996 ? texture2D( tH, uw ).a * 6. - 4. : -4.;
            if( uf.x > .03 && uf.y > .03 && uf.x < .97 && uf.y < .97 ){ vec4 m = texture2D( tF, uf ); h = m.b > .5 ? ( m.r < .01 ? min( h, -1.45 ) : m.r * 1.75 - 1.5 ) : 9.; }
            // houle lente : deux trains d'ondes longues ; l'eau se retire un peu de la rive puis revient (aucun sommet ne bouge)
            float h1 = dot( vW.xz, vec2( .17, .11 ) ) - uTemps * .42, h2 = dot( vW.xz, vec2( -.08, .21 ) ) - uTemps * .31, houle = sin( h1 ) + .6 * sin( h2 );
            float prof = uEau - h - ( .5 - .31 * houle ) * .035 * ( 1. - smoothstep( 0., .5, uEau - h ) ); if( prof < 0. ) discard;
            vec2 q = vW.xz * .55 + uTemps * vec2( .05, .03 ), q2 = vW.xz * 1.7 - uTemps * vec2( .04, .08 ); float e = .08, f = .055 / ( 1. + D * .012 );
            float a = fbm3( q ) + .4 * fbm3( q2 ), ax = fbm3( q + vec2( e, 0. ) ) + .4 * fbm3( q2 + vec2( e, 0. ) ), az = fbm3( q + vec2( 0., e ) ) + .4 * fbm3( q2 + vec2( 0., e ) );
            vec2 gh = ( vec2( .17, .11 ) * cos( h1 ) + .6 * vec2( -.08, .21 ) * cos( h2 ) ) * .22 / ( 1. + D * .01 );
            vec3 N = normalize( vec3( ( a - ax ) / e * f - gh.x, 1., ( a - az ) / e * f - gh.y ) ), R = reflect( -V, N ); R.y = abs( R.y ) + .02; float F = .03 + .97 * pow( 1. - max( dot( N, V ), 0. ), 5. );
            vec3 corps = mix( vec3( .13, .16, .10 ), vec3( .018, .085, .105 ), smoothstep( 0., 1.6, prof ) ) * ( 1. - uNuit * .8 );
            // usure du marais : l'eau verdit ou se trouble dans la parcelle seulement ; au large, l'étang garde sa couleur.
            // Variante « USURE » du shader, posée par usure() tant que l'étang est usé : sinon le shader est celui d'avant, mot pour mot.
            #ifdef USURE
              vec2 us = uUsure * ( 1. - smoothstep( uUsC.z * .5, uUsC.z, distance( vW.xz, uUsC.xy ) ) );
              corps = mix( corps, vec3( .13, .25, .045 ) * ( 1. - uNuit * .8 ), us.x * .92 );
              corps = mix( corps, vec3( .33, .245, .135 ) * ( 1. - uNuit * .8 ), us.y * .94 );
              F *= 1. - max( us.x * .8, us.y * .93 );
            #endif
            vec3 c = mix( corps, ciel( normalize( R ), 0. ), F ) + mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * ( 1. - exp( - pow( max( dot( R, uSoleilDir ), 0. ), 300. ) * mix( 5., 3., uNuit ) ) ) * mix( .3 + .55 * smoothstep( .58, .92, a ), 1., uNuit ); // éclat plafonné : un miroitement doré, jamais une nappe blanche
            c = mix( c, vec3( .95, .93, .88 ) * ( 1. - uNuit * .8 ), ( 1. - smoothstep( .02, .13, prof + ( a - .7 ) * .1 ) ) * ( .3 + .12 * houle ) );
            c = mix( cielBase( normalize( vec3( -V.x, .015, -V.z ) ) ), c, exp( -uFog * uFog * D * D * .8 ) );
            #ifdef USURE
              float opa = mix( smoothstep( 0., .5, prof ) * .9 + .06, 1., min( 1., max( us.x, us.y ) * 1.5 ) * smoothstep( 0., .03, prof ) );
              gl_FragColor = vec4( c, mix( opa, 1., F ) );
            #else
              gl_FragColor = vec4( c, mix( smoothstep( 0., .5, prof ) * .9 + .06, 1., F ) );
            #endif
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`
      }));
      w.name = 'etang'; w.position.y = EAU; w.frustumCulled = false; w.renderOrder = 1; grp.add(w);
    }
    return {
      objet: grp, arbres: arbres.length, champ,
      // place au hameau : couvre(x, z) rend le niveau à partir duquel un lieu est occupé (0 : jamais) ; arbres : [niveau, x, z, taille]
      hameau(couvre, niveau, arb) { nivH = niveau; verger = arb.slice(0, 12); if (couvre && couv !== couvre) { couv = couvre; nivT = Uint8Array.from(touffes, p => couvre(p[0], p[2])); } },
      // place aux ouvrages : sous(x, z, marge) est vrai sous une emprise (null : aucune) ; arb : arbres plantés avec eux, [0, x, z, taille], 32 au plus
      ouvrages(sous, arb) { plantes = arb.slice(0, 32); sousA = sous && Uint8Array.from(arbres, t => sous(t.x, t.z, .9)); sousT = sous && Uint8Array.from(touffes, p => sous(p[0], p[2], .1)); },
      definirMontagne(k) { uMassif.value = k; },
      // parcelles achetées (parcelles.js) : ce qu'il faut pour repeindre le sol déjà dessiné et déplacer des arbres, sans appel de dessin de plus.
      // arbres(groupes) : [{ A, B, n, s: [x, y, z, rayon] }], mêmes tableaux que ceux du décor ; photo(id) : une quatrième image d'arbre, rend sa case et sa taille.
      pays: { geo, sol: g, trame: [NA, NR], data, TX, pas, R0, carte, uMassif, massif: P.massif, liste: arbres, rang: rangA, touffes, tailles: ph.tailles, cases: ph.n, photo: id => photographierPlus(o.renderer, id),
        arbres(L, cacheTouffe) { pays2 = L; sansTouffe = cacheTouffe; let m = 0; for (const q of L) m += q.n; const besoin = A.length + 176 + m * 4; if (bA.array.length < besoin) { bA = new T.InstancedBufferAttribute(new Float32Array(besoin + 800), 4); bB = new T.InstancedBufferAttribute(new Float32Array(besoin + 800), 4); bA.setUsage(T.DynamicDrawUsage); bB.setUsage(T.DynamicDrawUsage); gA.setAttribute('aA', bA); gA.setAttribute('aB', bB); } } },
      // usure de l'étang, devant le marais : verdissement et trouble (deux uniformes)
      usure(vert, trouble) {
        const e = grp.getObjectByName('etang'); // absent hors de la parcelle et de la visite du marais : rien à faire
        if (!e) return;
        vert = clamp(vert || 0, 0, 1); trouble = clamp(trouble || 0, 0, 1);
        e.material.uniforms.uUsure.value.set(vert, trouble); this.variante();
      },
      // choisit la variante du shader ; amorce = vrai : la pose déjà, avant que l'usure ne commence (l'image ne change pas)
      variante(amorce) { const e = grp.getObjectByName('etang'), v = e && e.material.uniforms.uUsure.value; if (e) G.outils.variante(e.material, 'USURE', amorce || v.x > 0 || v.y > 0); },
      liberer() { grp.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); gA.dispose(); carte.dispose(); }
    };
  }
  G.decor = { relief: (x, z, d, g) => pays(g).relief(x, z, d, g), creer };
})();
