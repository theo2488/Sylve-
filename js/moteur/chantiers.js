// Sylve, moteur 3D : les engins et les travaux des six chantiers.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G.effets) return;
  const K = G.effets, { PI, TAU, clamp, mix, smooth, easeIO, easeBack, RNG, C, mixC, h3, RM, Lot, mat, prim, maille, materiaux, matTerre, matEau, lisser, disque, ruban, montrer, montrerA } = K;

  // =====================================================================================
  //  CHANTIERS
  // =====================================================================================
  // pelleteuse : regarde vers +X. anim(phase, pivot, yFouille) joue un cycle : le godet descend au sol réel du point de fouille,
  // racle vers la machine, se lève, pivote, vide ; la motte suit le godet puis tombe en parabole sur `cible`.
  const FOUILLE = 1.75;                          // distance du point de fouille à l'axe de la tourelle
  const MORD = .17, TOMBE = .78;                 // phases où le godet mord et où la motte touche le tas
  function pelleteuse() {
    const G = prim(), M = materiaux(), ja = C('#f0b02e'), ja2 = C('#d99a1e'), no = C('#26262a'), gr = C('#55565c'), ac = C('#b9bcc2');
    // matériaux propres à l'engin : il s'efface seul à la fin du chantier
    const mo = M.obj.clone(), mp = M.peint.clone(), mv = M.verre.clone(), mats = [mo, mp, mv];
    const g = new T.Group();
    const ch = new Lot();
    [-1, 1].forEach(s => {
      ch.add(G.boite, no, [0, .15, s * .37, 0, 0, 0, 1.15, .27, .22]);
      ch.add(G.cyl, no, [.575, .15, s * .37, PI / 2, 0, 0, .135, .22, .135]); ch.add(G.cyl, no, [-.575, .15, s * .37, PI / 2, 0, 0, .135, .22, .135]);
      for (let i = -2; i <= 2; i++) ch.add(G.cyl6, gr, [i * .25, .11, s * .485, PI / 2, 0, 0, .06, .02, .06]);
    });
    ch.add(G.boite, gr, [0, .2, 0, 0, 0, 0, .8, .14, .56]); ch.add(G.cyl, gr, [0, .31, 0, 0, 0, 0, .32, .08, .32]);
    g.add(maille(ch.geo(), mo));
    // crampons du brin supérieur des chenilles : ils défilent quand l'engin roule
    const PAS = .14, cr = new Lot();
    [-1, 1].forEach(s => { for (let i = 0; i < 8; i++) cr.add(G.boite, gr, [(i - 3.5) * PAS, .292, s * .37, 0, 0, 0, .04, .022, .235]); });
    const crampons = maille(cr.geo(), mo, false); g.add(crampons);
    let roule = 0;
    const tour = new T.Group(); tour.position.y = .35; g.add(tour);
    const co = new Lot();
    co.add(G.boite, ja, [-.1, .23, 0, 0, 0, 0, 1.0, .34, .8]); co.add(G.boite, no, [-.66, .24, 0, 0, 0, 0, .2, .4, .82]);
    co.add(G.boite, ja2, [-.3, .45, -.16, 0, 0, 0, .52, .1, .44]); co.add(G.cyl, no, [-.48, .58, -.26, 0, 0, 0, .03, .18, .03]);
    // cabine : montants et toit jaunes
    co.add(G.boite, ja, [.2, .88, .2, 0, 0, 0, .5, .05, .4]); co.add(G.boite, ja, [.2, .42, .2, 0, 0, 0, .5, .06, .4]);
    [[-.03, .02], [.43, .02], [-.03, .38], [.43, .38]].forEach(p => co.add(G.boite, ja, [p[0], .65, p[1], 0, 0, 0, .04, .46, .04]));
    tour.add(maille(co.geo(), mp));
    const vitre = maille(G.boite, mv, false); vitre.scale.set(.44, .42, .34); vitre.position.set(.2, .65, .2); tour.add(vitre);
    const EPX = .42, EPY = .77, EPZ = -.12;      // épaule de la flèche, dans le repère de l'engin
    const fleche = new T.Group(); fleche.position.set(EPX, EPY - .35, EPZ); tour.add(fleche);
    const fl = new Lot(), a1 = Math.atan2(.28, .7), a2 = Math.atan2(-.18, .65);
    fl.add(G.boite, ja, [.35, .14, 0, 0, 0, a1, .78, .16, .14]); fl.add(G.boite, ja, [1.025, .19, 0, 0, 0, a2, .7, .14, .13]);
    fl.add(G.cyl, ac, [.3, .3, 0, 0, 0, a1 - PI / 2 + .25, .022, .6, .022]); fl.add(G.cyl, no, [0, 0, 0, PI / 2, 0, 0, .07, .18, .07]); fl.add(G.cyl, no, [1.35, .1, 0, PI / 2, 0, 0, .06, .17, .06]);
    fleche.add(maille(fl.geo(), mp));
    const bras = new T.Group(); bras.position.set(1.35, .1, 0); fleche.add(bras);
    const br = new Lot(); br.add(G.boite, ja, [.42, 0, 0, 0, 0, 0, .95, .11, .11]); br.add(G.cyl, ac, [.2, .1, 0, 0, 0, PI / 2 - .12, .018, .5, .018]); br.add(G.cyl, no, [.9, 0, 0, PI / 2, 0, 0, .05, .16, .05]);
    bras.add(maille(br.geo(), mp));
    const godet = new T.Group(); godet.position.set(.9, 0, 0); bras.add(godet);
    const go = new Lot();
    go.add(G.demi, no, [.02, -.16, 0, PI / 2, PI / 2, 0, .2, .36, .2]);
    [-1, 1].forEach(s => go.add(G.cyl, no, [.02, -.16, s * .18, PI / 2, 0, 0, .2, .012, .2]));
    for (let i = -1.5; i <= 1.5; i++) go.add(G.cone, ac, [.2, -.3, i * .09, 0, 0, -2.2, .022, .09, .022]);
    const mg = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .3, side: T.DoubleSide }); mats.push(mg);
    godet.add(maille(go.geo(), mg));
    // la motte est posée dans le repère de l'engin : elle suit le godet par le calcul, puis s'en détache pour tomber
    const mm = new T.MeshStandardMaterial({ color: new T.Color('#8a5f3a').convertSRGBToLinear(), roughness: 1 }); mats.push(mm);
    const motte = maille(G.ico, mm); g.add(motte);
    // cinématique inverse à deux segments : flèche (épaule -> coude) et balancier (coude -> axe du godet)
    const L1 = Math.hypot(1.35, .1), A0 = Math.atan2(.1, 1.35), L2 = .9;
    let px = 0, py = 0, ang = 0, lacet = 0;
    // amène l'axe du godet à la distance R de l'axe de la tourelle et à la hauteur Y ; th : angle du godet ; lac : pivot de la tourelle
    function pose(R, Y, th, lac) {
      let wx = R - EPX, wy = Y - EPY, d = Math.hypot(wx, wy); const dm = L1 + L2 - .03;
      if (d > dm) { wx *= dm / d; wy *= dm / d; d = dm; } else if (d < .6) d = .6;
      const aB = Math.atan2(wy, wx) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const e = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), aW = aB - (PI - e);
      tour.rotation.y = lac; fleche.rotation.z = aB - A0; bras.rotation.z = A0 - (PI - e); godet.rotation.z = th - aW;
      px = EPX + wx; py = EPY + wy; ang = th; lacet = lac;
    }
    // point du plan du bras (distance r, hauteur y) dans le repère de l'engin
    const E = g.userData.etat = { dx: 0, dy: 0, dz: 0 }, cible = g.userData.cible = { x: 0, y: 0, z: 0 }, v = { x: 0, y: 0, z: 0 };
    const plan = (r, y, o) => { const c = Math.cos(lacet), s = Math.sin(lacet); o.x = r * c + EPZ * s; o.y = y; o.z = -r * s + EPZ * c; return o; };
    // clés : [phase, portée, levée (0 = au sol, 1 = en haut), angle du godet, pivot (0 = fouille, 1 = tas)]
    const CLE = [[0, 1.8, .55, -1.0, 0], [.16, 2.02, 0, -1.15, 0], [.36, 1.5, .04, -2.05, 0], [.48, 1.45, .9, -2.7, 0], [.66, 1.9, 1, -2.7, 1], [.72, 2.0, 1, -.6, 1], [.8, 2.0, 1, -.6, 1], [1, 1.8, .55, -1.0, 0]];
    g.userData.anim = function (ph, pivot, yF) {
      ph = ((ph % 1) + 1) % 1; let i = 0; while (i < CLE.length - 2 && CLE[i + 1][0] <= ph) i++;
      const a = CLE[i], b = CLE[i + 1], k = smooth(a[0], b[0], ph), lv = mix(a[2], b[2], k);
      yF = clamp(yF || 0, -1.5, .7);
      pose(mix(a[1], b[1], k), mix(yF + .3, 1.3, lv), mix(a[3], b[3], k), mix(a[4], b[4], k) * pivot);
      const c = Math.cos(ang), s = Math.sin(ang);
      plan(px + .2 * c + .3 * s, py + .2 * s - .3 * c, v); E.dx = v.x; E.dy = v.y; E.dz = v.z;   // les dents
      motte.visible = ph > .2 && ph < TOMBE;
      if (motte.visible) {
        const gr = smooth(.2, .36, ph); plan(px + .02 * c + .15 * s, py + .02 * s - .15 * c, v);
        if (ph > .715) { const q = (ph - .715) / (TOMBE - .715); v.x = mix(v.x, cible.x, q); v.z = mix(v.z, cible.z, q); v.y += (cible.y - v.y) * q * q; }
        motte.position.set(v.x, v.y, v.z); motte.scale.set(.14 * gr, .1 * gr, .15 * gr);
      }
    };
    // repli de fin de chantier : k de 0 (pose du moment) à 1 (bras replié, tourelle dans l'axe)
    let dep = null;
    g.userData.plier = function (k) {
      if (!dep) dep = [tour.rotation.y, fleche.rotation.z, bras.rotation.z, godet.rotation.z];
      motte.visible = false;
      tour.rotation.y = mix(dep[0], 0, k); fleche.rotation.z = mix(dep[1], .95, k); bras.rotation.z = mix(dep[2], -2.3, k); godet.rotation.z = mix(dep[3], -.9, k);
    };
    // fait défiler les chenilles de la distance parcourue
    g.userData.rouler = function (d) { roule += d; crampons.position.x = ((roule % PAS) + PAS) % PAS - PAS / 2; };
    // opacité de l'engin entier (1 = plein)
    let opa = 1;
    g.userData.voiler = function (o) {
      if (o === opa) return; opa = o;
      mats.forEach(m => { if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = o; });
      if (o < .5) g.traverse(ob => { ob.castShadow = false; });
    };
    g.userData.liberer = () => mats.forEach(m => m.dispose());
    g.userData.anim(.42, 1.9, 0);
    return g;
  }
  // place dans `o` (repère du chantier) un point donné dans le repère d'un engin
  function versChantier(pel, lx, ly, lz, o) { const c = Math.cos(pel.rotation.y), s = Math.sin(pel.rotation.y); o.x = pel.position.x + lx * c + lz * s; o.y = pel.position.y + ly; o.z = pel.position.z - lx * s + lz * c; return o; }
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
    const accessoires = [];    // objets retirés en cascade à la fin
    const voiles = [];         // matériaux propres au chantier, fondus à la fin
    const etapes = [];         // fonctions (t, dt, p, anime) ; anime est faux en mouvement réduit et pendant le retrait
    const engins = [];         // pelleteuses : elles replient le bras, reculent et s'effacent
    const _p = { x: 0, y: 0, z: 0 };
    let hor = 0, pVu = 0;      // horloge du chantier (ne compte que ce qui est animé), progression de l'image précédente
    const poser = (ob, x, z, dy) => { ob.position.set(x, sol(x, z) + (dy || 0), z); objet.add(ob); accessoires.push(ob); return ob; };
    const terre = hex => { const m = matTerre(hex); voiles.push(m); return m; };
    // vrai quand la phase est passée par s (0..1) entre a et b, phases cumulées
    const passe = (a, b, s) => Math.floor(a - s) < Math.floor(b - s);
    // poussière : un maillage pour tout le chantier (absent en mouvement réduit et en qualité basse)
    const vol = K.volutes(16, 1.5);
    if (vol) objet.add(vol.objet);
    const bouffee = (x, y, z, taille, n) => { if (!vol) return; for (let i = 0; i < n; i++) { const a = r() * TAU, d = .25 + r() * .45; vol.emettre(x + Math.cos(a) * taille * .3, y + taille * .25, z + Math.sin(a) * taille * .3, Math.cos(a) * d * taille * 1.6, (.25 + r() * .5) * taille, Math.sin(a) * d * taille * 1.6, taille * (.75 + r() * .5)); } };
    // enfoncement par à-coups : trois coups de masse, chacun vif puis amorti
    const coups = k => { const m = k * 3, i = Math.min(2, Math.floor(m)), f = clamp((m - i) * 2.2, 0, 1); return (i + 1 - (1 - f) * (1 - f) * (1 - f)) / 3; };
    // apparition échelonnée d'instances : chaque élément est mis en place quand la progression l'atteint
    //   mode 'plant'  : le plant arrive tenu au-dessus du trou, descend de 0,15 et se tasse
    //   mode 'pieu'   : le pieu, pointe posée, s'enfonce en trois coups
    //   mode 'pousse' : la pousse lève de terre
    // retrait (fk de 0 à 1) : les éléments s'effacent l'un après l'autre, les pieux en étant tirés du sol
    function instances(geo, materiau, L, mode) {
      const im = new T.InstancedMesh(geo, materiau, L.length), d = new T.Object3D(); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; objet.add(im);
      let vu = -1; const n = L.length;
      im.userData.regler = function (p, fk) {
        const cle = Math.round(p * 4000) + Math.round(fk * 400) * 5000; if (cle === vu) return; vu = cle;
        const rm = RM();
        for (let i = 0; i < n; i++) {
          const e = L[i], k = clamp(p * n * 1.02 - i, 0, 1), es = e.s || 1;
          let sx = 1, sy = 1, dy = 0;
          if (rm) sx = sy = k > .5 ? 1 : 0;
          else if (k <= 0) sx = sy = 0;
          else if (mode === 'pousse') { sy = 1 - (1 - k) * (1 - k); sx = smooth(0, .5, k); }
          else if (mode === 'pieu') { sx = sy = smooth(0, .06, k); dy = (e.h || .3) * (1 - coups(k)); }
          else { sx = sy = smooth(.3, .48, k); dy = .15 * (1 - smooth(.45, .85, k)); const t = clamp((k - .85) / .15, 0, 1); sy *= 1 - .1 * Math.sin(t * PI); sx *= 1 + .05 * Math.sin(t * PI); }
          if (fk > 0) { const q = rm ? 1 : easeIO(clamp((fk * 1.5 - .12 - .6 * i / n) / .42, 0, 1)); sx *= 1 - q; sy *= 1 - q; if (mode === 'pieu') dy += .22 * q; }
          d.position.set(e.x, e.y + dy, e.z); d.rotation.set(0, e.ry || 0, e.rz || 0); d.scale.set(Math.max(1e-4, sx * es), Math.max(1e-4, sy * es), Math.max(1e-4, sx * es)); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      };
      im.userData.regler(0, 0);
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

    // --- pelleteuse au travail : phase propre, bouffée quand le godet mord, motte qui tombe sur le tas ---
    // rend une fonction (dt, anime, PIV, fx, fz, tasX, tasY, tasZ) -> vrai à l'image où la motte touche le tas
    function engin(pel) {
      objet.add(pel); engins.push(pel);
      let ph = 0;
      return function (dt, anime, PIV, tasY) {
        const c = Math.cos(pel.rotation.y), s = Math.sin(pel.rotation.y), fx = pel.position.x + c * FOUILLE, fz = pel.position.z - s * FOUILLE;
        const yF = sol(fx, fz) - pel.position.y, cb = pel.userData.cible;
        cb.x = Math.cos(PIV) * 2.3; cb.z = -Math.sin(PIV) * 2.3; cb.y = tasY - pel.position.y;
        if (!anime) { pel.userData.anim(.42, PIV, yF); return false; }
        const a = ph; ph += dt / 6.2; pel.userData.anim(ph, PIV, yF);
        if (passe(a, ph, MORD)) { const e = pel.userData.etat; versChantier(pel, e.dx, e.dy, e.dz, _p); bouffee(_p.x, _p.y, _p.z, .42, 3); }
        if (passe(a, ph, TOMBE)) { versChantier(pel, cb.x, cb.y, cb.z, _p); bouffee(_p.x, _p.y, _p.z, .5, 4); return true; }
        return false;
      };
    }
    // tas qui grossit par à-coups : la taille rejoint la progression à chaque vidage
    function parCoups() {
      let k = 0, but = 0, vu = 0;
      return function (p, dt, anime, vide) {
        const saut = Math.abs(p - vu) > .08; vu = p; // chantier repris en cours de route : le tas est déjà là
        if (!anime || saut) { k = but = p; return k; }
        if (vide) but = p;
        k += (but - k) * Math.min(1, dt * 9); return k;
      };
    }

    const ec = o.geo && o.geo.ech || 1; // échelle de la parcelle
    if (biome === 'prairie') {
      // semis : des bandes de terre travaillée, un semoir à main qui avance, les graines tombent, les pousses lèvent derrière
      const NB = ec > 1 ? 8 : 6, LONG = 4.6 * ec, pas = .62, bandes = [], pousses = [], dir = o.angle || .35, c = Math.cos(dir), s = Math.sin(dir);
      const pt = (i, k) => { const lx = (k - .5) * LONG, lz = (i - (NB - 1) / 2) * pas + .5; return [cx + lx * c - lz * s, cz + lx * s + lz * c]; };
      const mt = terre('#7b5a3a');
      for (let i = 0; i < NB; i++) {
        const pts = []; for (let k = 0; k <= 16; k++) pts.push(pt(i, i % 2 ? 1 - k / 16 : k / 16));
        const b = ruban(pts, .5, sol, .035, mt, i, i + 1); objet.add(b); bandes.push(b); // une seule échelle pour les bandes : la terre travaillée suit le semoir
        for (let k = 0; k < 26; k++) { const q = pt(i, i % 2 ? 1 - (k + .5) / 26 : (k + .5) / 26), x = q[0] + (r() - .5) * .3, z = q[1] + (r() - .5) * .3; pousses.push({ x, y: sol(x, z) + .02, z, ry: r() * TAU, s: .7 + r() * .7 }); }
      }
      const lp = new Lot(), v1 = C('#6fb53c'), v2 = C('#9ad255');
      // une pousse : trois petites feuilles dressées, à deux faces
      [0, 2.1, 4.2].forEach((a, i) => [0, PI].forEach(f => lp.add(G.plan, (x, y) => mixC(v1, v2, y + .5), [Math.cos(a) * .022, .07 + i * .012, Math.sin(a) * .022, -.5, a + f, 0, .05, .13, 1])));
      lp.add(G.cyl6, v1, [0, .03, 0, 0, 0, 0, .004, .06, .004]);
      const im = instances(lp.geo(), M.obj, pousses, 'pousse'); groupesInst.push({ im, retard: .1, etendue: .9 });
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
      // extrémités des rangs, pour le demi-tour du semoir
      const bout = []; for (let i = 0; i < NB; i++) bout.push([pt(i, i % 2 ? 1 : 0), pt(i, i % 2 ? 0 : 1)]);
      let gerbe = 0;
      etapes.push((t, dt, p, anime) => {
        const av = clamp(p / .92, 0, 1) * NB, i = Math.min(NB - 1, Math.floor(av)), k = av - i;
        const front = av + smooth(.92, .97, p) * .6; // le dernier rang se referme quand le semoir s'arrête
        for (let j = 0; j < NB; j++) montrerA(bandes[j], front);
        // le semoir va d'un bout à l'autre du rang, puis fait demi-tour vers le rang suivant
        const a = bout[i][0], b = bout[i][1], dm = i < NB - 1 ? smooth(.95, 1, k) : 0, kr = Math.min(1, k / .95), cap = Math.atan2(b[1] - a[1], b[0] - a[0]);
        let x = mix(a[0], b[0], kr), z = mix(a[1], b[1], kr);
        if (dm > 0) { const n = bout[i + 1][0]; x = mix(x, n[0], dm); z = mix(z, n[1], dm); }
        const y = sol(x, z);
        semoir.position.set(x, y, z); semoir.rotation.y = -(cap + dm * PI);
        semoir.visible = p < .97;
        graines.visible = anime && p > .005 && p < .95;
        if (graines.visible) { for (let j = 0; j < ng; j++) { const g0 = gs[j], vie = (t * (.9 + g0[3] * .6) + g0[0]) % 1; gp[j * 3] = x + (g0[1] - .5) * .34; gp[j * 3 + 1] = y + .34 * (1 - vie * vie); gp[j * 3 + 2] = z + (g0[2] - .5) * .34; } gg.attributes.position.needsUpdate = true; }
        // petites gerbes de terre derrière la roue, tant que le semoir avance
        if (anime && p > pVu && p < .95 && (gerbe -= dt) <= 0) { gerbe = .3; bouffee(x - Math.cos(cap) * .2, y, z - Math.sin(cap) * .2, .2, 1); }
      });
    } else if (biome === 'mare' || biome === 'ripisylve') {
      const pel = pelleteuse(), PIV = 1.9, creuser = engin(pel);
      if (biome === 'mare') {
        // la pelleteuse creuse la cuvette : fond de terre humide, piquets de délimitation, déblai qui grossit à chaque godet
        const fond = disque(cx, cz, 1.7 * ec, 1.25 * ec, 0, sol, .04, terre('#5a4230')); objet.add(fond);
        const ax = cx + 2.1 + (ec - 1) * 1.6, az = cz + .25, cap = PI - .1; pel.position.set(ax, sol(ax, az), az); pel.rotation.y = cap;
        const da = cap + PIV, tx = ax + Math.cos(da) * 2.3, tz = az - Math.sin(da) * 2.3;
        const t1 = tas('#573f2b'); t1.position.set(tx, sol(tx, tz) - .02, tz); objet.add(t1); accessoires.push(t1); t1.userData.libre = true;
        const lp = new Lot(), rg = C('#d8452e'), bl = C('#f1ede2'), piq = [];
        lp.add(G.cyl6, bl, [0, .22, 0, 0, 0, 0, .022, .44, .022]); lp.add(G.cyl6, rg, [0, .4, 0, 0, 0, 0, .026, .1, .026]);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, x = cx + Math.cos(a) * 2.6 * 1.2 * ec, z = cz + Math.sin(a) * 2.3 * ec; if (Math.hypot(x - ax, z - az) < 1.1) continue; piq.push({ x, y: sol(x, z), z, h: .26 }); }
        groupesInst.push({ im: instances(lp.geo(), M.obj, piq, 'pieu'), retard: 0, etendue: .12 });
        const grossir = parCoups();
        etapes.push((t, dt, p, anime) => {
          if (finT < 0) {
            if (o.creuse) pel.position.y = sol(ax, az);
            const k = grossir(p, dt, anime, creuser(dt, anime, PIV, t1.position.y + (.08 + pVu * .42) * .8));
            t1.scale.set((.12 + k * .88) * 1.15, .08 + k * .42, .12 + k * .88);
          }
          montrer(fond, o.creuse ? 0 : 1); fond.material.opacity = smooth(0, .12, p); // dans le jeu, le relief lui-même se creuse
        });
      } else {
        // reméandrage : un nouveau lit sinueux est creusé, la pelleteuse avance de station en station au front, le déblai forme un cordon
        // dans le jeu (o.creuse), le lit suit le tracé de la vraie rivière, qui s'y écoule d'elle-même derrière le front
        let trace = o.trace; const vraie = o.creuse && o.geo && o.geo.STREAM;
        if (vraie) trace = o.geo.STREAM;
        else if (!trace) { trace = []; for (let i = 0; i <= 8; i++) { const k = i / 8; trace.push([cx + (k - .5) * 8.5, cz + Math.sin(k * TAU * 1.15 + .5) * 1.25]); } }
        else { const b = lisser(trace, 10); trace = b.map((p, i) => { const a = b[Math.max(0, i - 1)], c = b[Math.min(b.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, d = Math.sin(i / 10 * TAU * 1.5) * .7 * Math.sin(i / 10 * PI); return [p[0] - (c[1] - a[1]) / l * d, p[1] + (c[0] - a[0]) / l * d]; }); }
        const NS = vraie ? 60 : 44, pts = lisser(trace, NS), ECART = 1.7, seg = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) || 1;
        const lit = ruban(pts, k => (vraie ? 1.5 : 1.15) * ec * smooth(0, .06, k) * smooth(1, .94, k) + .05, sol, .04, terre('#5e4631')); objet.add(lit);
        let eau = null;
        if (!vraie) { const me = matEau(); voiles.push(me); eau = ruban(pts, k => .6 * ec * smooth(0, .06, k) * smooth(1, .94, k) + .03, sol, .06, me); eau.renderOrder = 2; objet.add(eau); }
        // normale et tangente interpolées au point d'indice k (fractionnaire)
        const N = { x: 0, z: 0, nx: 0, nz: 0, tx: 0, tz: 0 };
        const au = k => {
          k = clamp(k, 0, NS - .001); const i = Math.floor(k), f = k - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(NS, i + 2)];
          let tx = mix(c[0] - a[0], d[0] - b[0], f), tz = mix(c[1] - a[1], d[1] - b[1], f); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
          N.x = mix(b[0], c[0], f); N.z = mix(b[1], c[1], f); N.tx = tx; N.tz = tz; N.nx = -tz; N.nz = tx; return N;
        };
        // cordon de déblai : le long du lit, du côté de l'engin, là où tombent les mottes
        const cote = pts.map((p, i) => { au(i); return [N.x + N.nx * (ECART + .64), N.z + N.nz * (ECART + .64)]; });
        const cordon = ruban(cote, k => .95 * smooth(0, .05, k) * smooth(1, .95, k) + .05, sol, .05, terre('#573f2b')); objet.add(cordon);
        const piq = [], lp = new Lot(), rg = C('#d8452e');
        lp.add(G.cyl6, C('#e9dfc6'), [0, .17, 0, 0, 0, 0, .02, .34, .02]); lp.add(G.cyl6, rg, [0, .31, 0, 0, 0, 0, .024, .08, .024]);
        for (let i = 2; i < pts.length - 1; i += 3) { au(i); [-1, 1].forEach(sg => { const x = N.x + N.nx * sg * (vraie ? .95 : .78) * ec, z = N.z + N.nz * sg * (vraie ? .95 : .78) * ec; piq.push({ x, y: sol(x, z), z, h: .2 }); }); }
        const im = instances(lp.geo(), M.obj, piq, 'pieu'); groupesInst.push({ im, retard: -.12, etendue: .8 });
        let kM = 0, kC = 0, butC = 0, ph = 0;
        etapes.push((t, dt, p, anime) => {
          montrer(lit, p); if (eau) montrer(eau, Math.max(0, p * .85 - .08));
          if (finT >= 0) { montrer(cordon, 1); return; }
          const kT = clamp(p, 0, 1) * NS;
          // l'engin rejoint le front pendant que le bras revient, et ne bouge pas tant que le godet travaille
          if (!anime) kM = kT;
          else { const c = ph % 1; ph += dt / 6.2; if (c > .8 || c < .1 || Math.abs(kT - kM) > NS * .3) kM += (kT - kM) * Math.min(1, dt * 3.2); }
          au(kM - .6 / seg);
          const ax = N.x + N.nx * ECART, az = N.z + N.nz * ECART, ox = pel.position.x, oz = pel.position.z;
          pel.position.set(ax, sol(ax, az), az); pel.rotation.y = Math.atan2(N.nz, -N.nx);
          if (anime) pel.userData.rouler(Math.hypot(ax - ox, az - oz));
          // la motte tombe en arrière de l'engin, sur le cordon
          versChantier(pel, Math.cos(PIV) * 2.3, 0, -Math.sin(PIV) * 2.3, _p);
          if (creuser(dt, anime, PIV, sol(_p.x, _p.z) + .08)) butC = (kM - 1.2 / seg) / NS;
          if (!anime) kC = butC = (kM - 1.2 / seg) / NS; else kC += (butC - kC) * Math.min(1, dt * 6);
          montrer(cordon, clamp(kC, 0, 1));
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
      const im = instances(lp.geo(), M.obj, plants, 'plant'); groupesInst.push({ im, retard: .06, etendue: .94 });
      const lo = new Lot(); beche(lo, 0, 0, 0, .1);
      const outil = maille(lo.geo(), M.obj); objet.add(outil); accessoires.push(outil);
      const lb = brouette(); for (let i = 0; i < 5; i++) lb.add(G.touffe, v1, [-.12 + i * .07, .52 + (i % 2) * .04, (i % 3 - 1) * .08, 0, 0, 0, .06, .1, .06]);
      const br = maille(lb.geo(), M.obj); objet.add(br); accessoires.push(br);
      let fVu = 0;
      etapes.push((t, dt, p, anime) => {
        montrer(paille, Math.min(1, p * 1.04 + .04));
        const k = clamp(p * 1.02 + .03, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), q = pts[i], q2 = pts[i + 1], f = k - i;
        const x = mix(q[0], q2[0], f), z = mix(q[1], q2[1], f);
        // coup de bêche à chaque plant : le fer s'enfonce puis ressort
        const coup = anime ? Math.sin(smooth(.25, .75, f) * PI) : 0, y = sol(x, z + .42);
        outil.position.set(x, y - coup * .13, z + .42); outil.rotation.x = -coup * .22; outil.visible = p < .98;
        if (anime && p > pVu && fVu < .5 && f >= .5 && p < .98) bouffee(x, y, z + .42, .2, 1);
        fVu = f;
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
      const im = instances(lp.geo(), mm, P, 'plant'); groupesInst.push({ im, retard: 0, etendue: 1 });
      const lo = new Lot(); beche(lo, 0, 0, 0, .12);
      const outil = maille(lo.geo(), M.obj); objet.add(outil); accessoires.push(outil);
      const lb = brouette(); for (let i = 0; i < 4; i++) lb.add(tube, man, [-.1 + i * .09, .5, 0, 0, 0, .9, .8, .8, .8]);
      poser(maille(lb.geo(), mm), cx + .2, cz + .3).rotation.y = 2.2;
      let fVu = 0;
      etapes.push((t, dt, p, anime) => {
        // la bêche va d'un plant au suivant d'un pas porté, donne son coup, puis le plant descend dans le trou
        const k = p * P.length * 1.02, i = Math.min(P.length - 1, Math.floor(k)), f = k >= P.length ? 1 : k - i, e = P[i], d = P[Math.max(0, i - 1)];
        const va = anime ? easeIO(clamp(f / .28, 0, 1)) : 1, coup = anime ? Math.sin(smooth(.28, .5, f) * PI) : 0;
        outil.position.set(mix(d.x, e.x, va) + .3, mix(d.y, e.y, va) + Math.sin(va * PI) * .28 - coup * .13, mix(d.z, e.z, va) + .12);
        outil.rotation.x = -coup * .22; outil.visible = p < .98;
        if (anime && p > pVu && fVu < .4 && f >= .4 && p < .98) bouffee(e.x + .25, e.y, e.z + .1, .22, 2);
        fVu = f;
      });
    } else if (biome === 'marais') {
      // dépoldérisation : la digue de terre est ouverte à la pelle, l'eau de l'étang remonte dans les chenaux
      const pel = pelleteuse(), PIV = 1.9, creuser = engin(pel);
      const tr = o.trace || [[cx - 4, cz], [cx - 1, cz + .5], [cx + 2, cz - .2], [cx + 4, cz]], pts = lisser(tr, 30), me = matEau(); me.color = new T.Color('#5f8a8c').convertSRGBToLinear(); voiles.push(me);
      const eau = ruban(pts, k => .8 * smooth(1, .8, k) + .1, sol, .16, me); eau.renderOrder = 2; objet.add(eau);
      const ib = o.breche ? pts.reduce((m, p, i) => Math.hypot(p[0] - o.breche[0], p[1] - o.breche[1]) < Math.hypot(pts[m][0] - o.breche[0], pts[m][1] - o.breche[1]) ? i : m, 1) : Math.round(pts.length * .42), b0 = pts[ib], b1 = pts[Math.min(pts.length - 1, ib + 1)], b9 = pts[Math.max(0, ib - 1)], l = Math.hypot(b1[0] - b9[0], b1[1] - b9[1]) || 1, ux = (b1[0] - b9[0]) / l, uz = (b1[1] - b9[1]) / l, levee = [];
      // l'engin fait face à la brèche : il y fouille, puis pivote pour vider sur le déblai
      const ax = b0[0] + ux * 2.2, az = b0[1] + uz * 2.2, cap = Math.atan2(uz, -ux); pel.position.set(ax, Math.max(sol(ax, az), -.34), az); pel.rotation.y = cap;
      versChantier(pel, Math.cos(PIV) * 2.3, 0, -Math.sin(PIV) * 2.3, _p); const dx = _p.x, dz = _p.z;
      for (let i = -4; i <= 4; i++) {
        if (o.creuse && Math.abs(i) !== 4) continue;
        let x = b0[0] - uz * i * .72, z = b0[1] + ux * i * .72; const depot = o.creuse && i === 4; if (depot) { x = dx; z = dz; }
        const t0 = tas(i % 2 ? '#5e4730' : '#54402b'); t0.position.set(x, sol(x, z) - .04, z); t0.rotation.y = i * 1.3; objet.add(t0); accessoires.push(t0); t0.userData.libre = true; levee.push({ t0, i });
      }
      const lp = new Lot(), rg = C('#d8452e'), piq = []; lp.add(G.cyl6, C('#e9dfc6'), [0, .24, 0, 0, 0, 0, .022, .48, .022]); lp.add(G.cyl6, rg, [0, .43, 0, 0, 0, 0, .026, .1, .026]);
      for (let i = 3; i < pts.length; i += 4) [-1, 1].forEach(s => { const x = pts[i][0] - uz * s * 1.0, z = pts[i][1] + ux * s * 1.0; piq.push({ x, y: sol(x, z), z, h: .26 }); });
      groupesInst.push({ im: instances(lp.geo(), M.obj, piq, 'pieu'), retard: 0, etendue: .2 });
      const grossir = parCoups();
      etapes.push((t, dt, p, anime) => {
        if (finT < 0) {
          if (o.creuse) pel.position.y = Math.max(sol(ax, az), -.5);
          const k = grossir(p, dt, anime, creuser(dt, anime, PIV, Math.max(sol(dx, dz), -.4) + .1 + pVu * .2));
          levee.forEach(({ t0, i }) => { if (o.creuse) { const y = sol(t0.position.x, t0.position.z); t0.position.y = y - .06; t0.visible = y > -.4; /* pas de déblai posé sur l'eau */ } const ouvre = Math.abs(i) < 2 ? 1 - smooth(.15, .6, p) : 1; t0.scale.set(.95, Math.max(.02, (o.creuse ? .1 + k * .32 : .95) * ouvre), .8); });
        }
        montrer(eau, o.creuse ? 0 : clamp((p - .35) * 1.6, 0, 1)); // dans le jeu, l'étang entre de lui-même quand le sol s'abaisse
      });
    } else if (biome === 'tourbiere') {
      // remise en eau : de petits barrages de bois ferment les fossés de drainage, l'eau remonte derrière chacun
      // les barrages sont posés pendant les 70 premiers centièmes ; derrière chacun, l'eau gagne ensuite le fossé d'un front fondu
      const NF = 4, POSE = .7, MONTE = .26, fos = K.fossesTourbe(cx, cz, o.angle, ec), lp = new Lot(), eaux = [], planches = [];
      const mf = terre('#3f3226'), me = matEau(); me.color = new T.Color('#4f7f86').convertSRGBToLinear(); voiles.push(me);
      for (let f = 0; f < NF; f++) {
        // fossés de drainage parallèles, à peine sinueux
        const { pts, c, s, an } = fos[f];
        objet.add(ruban(pts, k => .42 * smooth(0, .12, k) * smooth(1, .88, k) + .04, sol, .03, mf));
        const ib = 5 + (f * 2) % 4, amont = pts.slice(0, ib + 1).reverse(), d0 = POSE * (f + 1) / NF / 1.02;
        const e = ruban(amont, k => (.85 - k * .25) * smooth(1, .8, k) + .05, sol, .075, me, d0, d0 + MONTE); e.renderOrder = 2; objet.add(e); eaux.push(e);
        // le barrage : pieux verticaux serrés en travers du fossé, deux traverses
        const q = pts[ib], y = sol(q[0], q[1]);
        for (let i = -3; i <= 3; i++) planches.push({ x: q[0] - s * i * .1, y: y - .04, z: q[1] + c * i * .1, ry: -an, s: 1 + (h3(i, f, 1) - .5) * .25, f, h: .22 });
      }
      lp.add(G.cyl6, (x, y) => mixC(bois2, bois, y + .5 + h3(x * 9, y * 3, 0) * .3), [0, .17, 0, 0, 0, 0, .05, .4, .05]);
      lp.add(G.cone, bois, [0, .385, 0, 0, 0, 0, .05, .05, .05]);
      const im = instances(lp.geo(), M.obj, planches, 'pieu'); groupesInst.push({ im, retard: 0, etendue: POSE });
      // rondins en attente et masse
      const la = new Lot(); for (let i = 0; i < 5; i++) la.add(G.cyl6, i % 2 ? bois : bois2, [0, .06 + Math.floor(i / 3) * .1, (i % 3) * .11 - .1 + Math.floor(i / 3) * .055, 0, 0, PI / 2, .05, .9, .05]);
      la.add(G.cyl6, bois, [.7, .3, 0, 0, 0, .5, .018, .6, .018]); la.add(G.boite, C('#55565c'), [.56, .55, 0, 0, 0, .5, .09, .16, .09]);
      poser(maille(la.geo(), M.obj), cx + 2.6 * ec, cz + 1.9 * ec).rotation.y = .7;
      etapes.push((t, dt, p) => { const av = p + smooth(.94, 1, p) * .08; for (let f = 0; f < NF; f++) montrerA(eaux[f], av); });
    }

    // --- fin du chantier : l'engin replie son bras, recule et s'efface ; les outils sont retirés l'un après l'autre ---
    const DUR = 1.5;           // secondes, tout compris (scene3 retire le chantier 1,6 s après fin())
    let finT = -1, pr = 0;
    function retrait(dt) {
      engins.forEach(pel => {
        const u = pel.userData;
        if (u.x0 == null) { u.x0 = pel.position.x; u.z0 = pel.position.z; u.rec = 0; }
        u.plier(easeIO(clamp(finT / (DUR * .4), 0, 1)));
        const d = 2.6 * easeIO(clamp((finT - DUR * .15) / (DUR * .75), 0, 1)), c = Math.cos(pel.rotation.y), s = Math.sin(pel.rotation.y), x = u.x0 - c * d, z = u.z0 + s * d;
        pel.position.set(x, Math.max(sol(x, z), o.niveauEau == null ? -9 : o.niveauEau - .25), z); u.rouler(u.rec - d); u.rec = d;
        u.voiler(1 - smooth(DUR * .6, DUR * .96, finT));
      });
      accessoires.forEach((a, j) => {
        const k = easeIO(clamp((finT - .08 - j * .12) / .45, 0, 1));
        if (!a.userData.s0) a.userData.s0 = a.scale.clone();
        const s0 = a.userData.s0;
        if (a.userData.libre) a.scale.set(s0.x * (1 - k * .3), Math.max(1e-4, s0.y * (1 - k)), s0.z * (1 - k * .3)); // la terre est régalée
        else a.scale.copy(s0).multiplyScalar(Math.max(1e-4, 1 - k));
      });
      const f = 1 - smooth(DUR * .2, DUR * .9, finT);
      voiles.forEach(m => { if (m.userData.op0 == null) m.userData.op0 = m.opacity; m.opacity = m.userData.op0 * f; });
    }
    const api = {
      objet, fini: false,
      dureeFin: DUR,           // durée du retrait après fin(), en secondes : maj doit être appelée au moins aussi longtemps
      maj(t, dt, progression) {
        if (api.fini) return;
        if (progression != null) pr = clamp(progression, 0, 1);
        const rm = RM(), anime = !rm && finT < 0;
        if (finT >= 0) finT = rm ? DUR : Math.min(DUR, finT + dt);
        if (!rm) hor += dt;
        for (let i = 0; i < etapes.length; i++) etapes[i](t, dt, pr, anime);
        const fk = finT < 0 ? 0 : finT / DUR;
        for (let i = 0; i < groupesInst.length; i++) { const gi = groupesInst[i]; gi.im.userData.regler(clamp((pr - gi.retard) / gi.etendue, 0, 1), fk); }
        if (vol) vol.maj(hor);
        pVu = pr;
        if (finT >= 0) { retrait(dt); if (finT >= DUR) { api.fini = true; objet.visible = false; } }
      },
      // retire le chantier en douceur (immédiatement en mouvement réduit) ; maj doit continuer d'être appelée jusqu'à fini
      fin() { if (finT < 0) finT = 0; if (RM()) { api.fini = true; objet.visible = false; } },
      liberer() { objet.traverse(ob => { if (ob.geometry && ob.geometry !== G.boite && ob.geometry !== G.ico) ob.geometry.dispose(); }); voiles.forEach(m => m.dispose()); engins.forEach(p => p.userData.liberer()); if (vol) vol.materiau.dispose(); }
    };
    api.maj(0, 0, 0);
    return api;
  }

  K.chantier = chantier;
})();
