// Sylve, moteur 3D : les parcelles autour du domaine et la seconde rivière.
// N'existe que si le jeu appelle SylveScene.foncier() : tant que le foncier est fermé, rien n'est construit et l'image est celle d'avant.
// Principe : le pays est déjà dessiné (decor.js). Une parcelle ne lui ajoute pas de sol : elle repeint la carte du pays à la couleur de son milieu, et ses arbres
// rejoignent ceux du décor (deux triangles chacun, même appel de dessin). S'ajoutent deux maillages en tout : l'eau (rivière et mares), et la pierre (berges, bornes, gués).
// En qualités 1 et 2, la parcelle que l'on regarde de près reçoit en plus quelques vraies plantes (vivante()). Contrat : docs/moteur.md, « Les parcelles ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE, DON = window.SYLVE && window.SYLVE.foncier;
  if (!T || !G || !DON) return;
  const { RNG, clamp, lisse, lerp, fbm2 } = G.outils, EAU = -.42, IDS = Object.keys(DON.parcelles);
  const BOITE = { x0: -76, x1: 92, z0: -48, z1: 70 }, GUES = [[-24.8, 38.4], [33.6, 26.9]], LARGE = [.75, 1.55]; // demi-largeur de la rivière, de la source à l'étang
  const dedans = (L, x, z) => { let r = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  const dSeg = (x, z, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(x - a[0] - t * u, z - a[1] - t * v); };
  const dLigne = (L, x, z, ferme) => { let m = 1e9; for (let i = 0; i < L.length - (ferme ? 0 : 1); i++) m = Math.min(m, dSeg(x, z, L[i], L[(i + 1) % L.length])); return m; };

  // L'allure de chaque milieu. t : teinte du sol, multipliée à celle de l'herbe ; u : seconde teinte, par plages ; arbres : [case de la photo, par 100 unités carrées, taille mini, maxi] ;
  // sol : terre nue. Les cases : 0 feuillu, 1 sapin, 3 roseaux.
  const ALLURE = {
    sauvage: { t: [2.05, 1.62, .98], u: [1.5, 1.75, .95] }, // la terre pas encore achetée : une friche, avec les arbres du pays
    chantier: { t: [2.1, 1.38, 1.12], u: [1.7, 1.2, 1.0], sol: .5 },
    friche: { t: [2.1, 1.66, .98], u: [1.42, 1.72, .92], arbres: [[0, 1.6, .28, .55], [0, .35, .7, .95]] },
    prairie: { t: [1.62, 2.4, .98], u: [2.15, 2.3, 1.1], arbres: [[0, .22, .8, 1.15]] },
    mare: { t: [1.45, 2.15, .98], u: [1.75, 2.25, 1.05], arbres: [[0, .35, .5, .9]] },
    bocage: { t: [1.55, 2.2, .95], u: [1.95, 1.95, .98], arbres: [[0, .15, .9, 1.2]] },
    foret: { t: [.92, 1.25, .72], u: [1.15, 1.35, .75], sol: .25, arbres: [[0, 6.2, .8, 1.25], [1, .8, .8, 1.1]] },
    ripisylve: { t: [1.3, 1.95, .92], u: [1.05, 1.5, .85], arbres: [[0, .5, .6, 1]] },
    tourbiere: { t: [1.75, 1.35, .88], u: [1.15, 1.02, .78], arbres: [[3, 1.6, .5, .75], [0, .25, .3, .5]] },
    marais: { t: [1.55, 1.7, 1.22], u: [1.95, 1.32, 1.02], arbres: [[3, 5, .6, 1]] },
    montagne: { t: [1.35, 1.6, .9], u: [1.7, 1.65, 1.1], arbres: [[1, 1.1, .6, 1]] }
  };
  const VIVES = { friche: ['ortie', 'trefle', 'pissenlit'], prairie: ['marguerite', 'sauge', 'coquelicot', 'dactyle'], mare: ['roseau', 'iris', 'massette', 'nenuphar'], bocage: ['aubepine', 'noisetier', 'sureau'], foret: ['chene', 'hetre', 'ail'], ripisylve: ['saule', 'aulne', 'reine'], tourbiere: ['linaigrette', 'sphaigne', 'canneberge'], marais: ['salicorne', 'obione', 'scirpe'], montagne: ['sapin', 'arnica', 'gentiane'] };

  G.parcelles = function (r, o) {
    const P = r.decor.pays, g = P.geo, { data, TX, pas, R0 } = P, neuve = data.slice(), grp = new T.Group(); grp.name = 'parcelles'; r.grp.add(grp);
    const pos = P.sol.attributes.position.array, sais = P.sol.attributes.aSais, sais0 = sais.array.slice(), aSol = P.sol.attributes.aSol, sol0 = aSol.array.slice();
    let qual = o.qualite, etats = {}, cle = null, visitee = null, eau = null, pierre = null, vive = null;
    const C = {}; for (const id of IDS) { const L = DON.parcelles[id].contour, xs = L.map(p => p[0]), zs = L.map(p => p[1]); C[id] = { L, c: DON.parcelles[id].centre, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; }

    // ----- la rivière : une courbe douce sur le tracé des données ; w : demi-largeur -----
    const courbe = new T.CatmullRomCurve3(DON.riviere2.map(p => new T.Vector3(p[0], 0, p[1]))), RIV = courbe.getSpacedPoints(76).map((p, i, L) => ({ x: p.x, z: p.z, w: lerp(LARGE[0], LARGE[1], i / (L.length - 1)), s: i / (L.length - 1) })); { const k = RIV.findIndex((p, i) => i > 40 && g.height(p.x, p.z) < EAU - .12); if (k > 0) RIV.length = Math.min(RIV.length, k + 2); } // elle s'arrête au rivage : l'étang prend la suite
    const ligne = RIV.map(p => [p.x, p.z]), fin = RIV[RIV.length - 1].s, long = courbe.getLength();
    // le lit : les sommets du décor proches de l'eau descendent un peu. Le pays garde sinon son relief.
    const brut = (x, z) => g.height(x, z), lit = RIV.map(p => Math.max(EAU, brut(p.x, p.z) - .25)); for (let i = 1; i < lit.length; i++) lit[i] = Math.min(lit[i], lit[i - 1]);
    const pres = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < RIV.length; i++) { const d = (x - RIV[i].x) ** 2 + (z - RIV[i].z) ** 2; if (d < m) { m = d; k = i; } } return [Math.sqrt(m), k]; };
    for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2]; if (x < BOITE.x0 || x > BOITE.x1 || z < BOITE.z0 || z > BOITE.z1 || g.sdBox(x, z) < .5) continue; const [d, k] = pres(x, z); if (d > 4.5) continue; const bas = lit[k] - .3 + lisse(1.4, 4.5, d) * 6; if (bas < pos[i + 1]) pos[i + 1] = bas; }
    P.sol.attributes.position.needsUpdate = true;

    // ----- la surface réellement dessinée : les triangles du décor, rangés par cases de quatre unités -----
    const cases = new Map(), [NA, NR] = P.trame, I = []; for (let i = 1; i <= NR; i++) for (let j = 1; j <= NA; j++) { const a = i * (NA + 1) + j, b = a - 1, c = a - NA - 1, d = c - 1; I.push(d, c, b, b, c, a); }
    for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]), z0 = Math.min(pos[a + 2], pos[b + 2], pos[c + 2]), z1 = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]); if (x1 < BOITE.x0 || x0 > BOITE.x1 || z1 < BOITE.z0 || z0 > BOITE.z1) continue;
      for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const n = i * 1000 + j; if (!cases.has(n)) cases.set(n, []); cases.get(n).push(a, b, c); } }
    function surface(x, z) { const L = cases.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)); if (L) for (let k = 0; k < L.length; k += 3) { const a = L[k], b = L[k + 1], c = L[k + 2], ux = pos[b] - pos[a], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vz = pos[c + 2] - pos[a + 2], d = ux * vz - vx * uz; if (Math.abs(d) < 1e-9) continue; const px = x - pos[a], pz = z - pos[a + 2], s = (px * vz - vx * pz) / d, t = (ux * pz - px * uz) / d; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0002) return pos[a + 1] + s * (pos[b + 1] - pos[a + 1]) + t * (pos[c + 1] - pos[a + 1]); } return brut(x, z); }
    const mont = (x, z) => P.massif ? P.massif(x, z, g.sdBox(x, z), g) : 0; // ce que le massif ajoute : il s'abaisse avec la montagne du domaine
    // l'eau ne remonte jamais : de l'étang vers la source, chaque point est au moins à la hauteur du suivant, et au-dessus du sol dessiné
    RIV.forEach(p => { p.y = Math.max(EAU + .03, surface(p.x, p.z) + .07); }); for (let i = RIV.length - 2; i >= 0; i--) RIV[i].y = Math.max(RIV[i].y, RIV[i + 1].y + .002);

    // ----- la carte des terres : à quelle parcelle appartient chaque texel, et sa distance à la limite et à l'eau -----
    const i0 = Math.floor((BOITE.x0 + R0) / pas), i1 = Math.ceil((BOITE.x1 + R0) / pas), j0 = Math.floor((BOITE.z0 + R0) / pas), j1 = Math.ceil((BOITE.z1 + R0) / pas), W = i1 - i0, H = j1 - j0, terre = new Int8Array(W * H).fill(-1), dLim = new Float32Array(W * H).fill(9), dEau = new Float32Array(W * H).fill(9);
    IDS.forEach((id, n) => { const c = C[id]; for (let j = Math.floor((c.z0 + R0) / pas) - j0; j <= (c.z1 + R0) / pas - j0; j++) for (let i = Math.floor((c.x0 + R0) / pas) - i0; i <= (c.x1 + R0) / pas - i0; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const x = -R0 + (i + i0 + .5) * pas, z = -R0 + (j + j0 + .5) * pas; if (dedans(c.L, x, z)) { terre[j * W + i] = n; dLim[j * W + i] = dLigne(c.L, x, z, true); } } });
    for (const p of RIV) for (let j = Math.floor((p.z - 6 + R0) / pas) - j0; j <= (p.z + 6 + R0) / pas - j0; j++) for (let i = Math.floor((p.x - 6 + R0) / pas) - i0; i <= (p.x + 6 + R0) / pas - i0; i++) if (i >= 0 && j >= 0 && i < W && j < H) { const x = -R0 + (i + i0 + .5) * pas, z = -R0 + (j + j0 + .5) * pas; dEau[j * W + i] = Math.min(dEau[j * W + i], Math.hypot(x - p.x, z - p.z) - p.w); }
    // champs du bocage : un damier tourné, dont les lignes portent les haies
    const champ = (x, z) => { const a = x * .97 + z * .24, b = z * .97 - x * .24, i = Math.floor(a / 11), v = b / 9 + (i & 1) * .5, u = a / 11; return [Math.min(u - i, 1 - u + i) * 11, Math.min(v - Math.floor(v), 1 - v + Math.floor(v)) * 9, i * 7 + Math.floor(v) * 3]; };
    const maresDe = id => { const c = C[id], R = RNG(IDS.indexOf(id) * 31 + 7), L = []; for (let k = 0; k < 300 && L.length < 3; k++) { const x = lerp(c.x0, c.x1, R()), z = lerp(c.z0, c.z1, R()), t = 1.9 + R() * 1.5; if (!dedans(c.L, x, z) || dLigne(c.L, x, z, true) < t + 2 || dLigne(ligne, x, z) < t + 4 || L.some(m => Math.hypot(m.x - x, m.z - z) < 9)) continue; const e = [0, 1, 2, 3, 4, 5, 6, 7].map(i => surface(x + Math.cos(i * .785) * t, z + Math.sin(i * .785) * t)); if (Math.max(...e) - Math.min(...e) < .9 || k > 200) L.push({ x, z, t, y: Math.max(...e, surface(x, z)) + .05 }); } return L; };

    // ----- les arbres : ceux du pays s'effacent d'une terre achetée ; les siens rejoignent le même maillage -----
    function semer() {
      const nb = P.liste.length, R1 = [], ote = new Uint8Array(P.touffes.length); if (!P.rang0) P.rang0 = P.rang.slice(); P.rang.set(P.rang0);
      for (let i = 0; i < nb; i++) { const t = P.liste[i]; if (t.x < BOITE.x0 || t.x > BOITE.x1 || t.z < BOITE.z0 || t.z > BOITE.z1) continue; const n = lire(terre, t.x, t.z, -1), e = n >= 0 && etats[IDS[n]]; if (e || lire(dEau, t.x, t.z, 9) < .9) P.rang[i] = 2; }
      P.touffes.forEach((p, i) => { const e = lire(terre, p[0], p[2], -1); if (lire(dEau, p[0], p[2], 9) < .3 || (e >= 0 && etats[IDS[e]] && !etats[IDS[e]].pret)) ote[i] = 1; });
      const L = [], groupe = (id, A) => { if (!A.length) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const a = new Float32Array(A.length * 4), b = new Float32Array(A.length * 4); A.forEach((t, i) => { const y = surface(t.x, t.z), k = mont(t.x, t.z); a.set([t.x, y - .06, t.z, t.e === 3 ? roseaux().taille * t.s : P.tailles[t.e] * t.s], i * 4); b.set([t.e / P.cases, t.c, t.m, k], i * 4); x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); y0 = Math.min(y0, y - k); y1 = Math.max(y1, y + 4); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }); L.push({ A: a, B: b, n: A.length, s: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 2] }); };
      const maigre = qual === 0 ? .5 : 1, haies = new Set();
      for (const id in etats) {
        const e = etats[id], c = C[id], n = IDS.indexOf(id), R = RNG(n * 97 + 5), A = [], aire = (c.x1 - c.x0) * (c.z1 - c.z0), pose = (x, z, k, s) => A.push({ x, z, e: k, s: s * (1 - .25 * e.usure), c: (.82 + R() * .34) * (1 - .2 * e.usure), m: R() < .5 ? 1 : 0 });
        const libre = (x, z, d) => dedans(c.L, x, z) && dLigne(c.L, x, z, true) > d && dLigne(ligne, x, z) > 2.4 && (e.b === 'marais' || surface(x, z) > EAU + .1);
        if (e.pret) {
          for (const [k, dens, mi, ma] of ALLURE[e.b].arbres || []) for (let i = 0, N = aire / 100 * dens * maigre * (e.travail && k === 0 && dens > 3 ? 1 - .3 * e.travail : 1); i < N; i++) { const x = lerp(c.x0, c.x1, R()), z = lerp(c.z0, c.z1, R()); if (!libre(x, z, 1.2)) continue; if (e.b === 'montagne' && mont(x, z) > 11 + R() * 4) continue; if (e.b === 'marais' && surface(x, z) < EAU - .35) continue; if (e.b === 'foret' && e.travail > .5 && fbm2(x * .12, z * .12, 2) > .56) continue; /* une coupe */ if (e.mares.some(m => Math.hypot(m.x - x, m.z - z) < m.t + .6)) continue; pose(x, z, k, lerp(mi, ma, R())); }
          if (e.b === 'ripisylve') { const pr = [.8, 1.6, 3.2]; for (let i = 0; i < 1; i += (qual ? .0075 : .013)) { const p = courbe.getPointAt(i), t = courbe.getTangentAt(i); for (const cote of [-1, 1]) { const d = 2 + R() * 2.6, x = p.x - t.z * d * cote, z = p.z + t.x * d * cote; if (dedans(c.L, x, z)) pose(x, z, 0, lerp(.6, 1.15, R())); } } }
          if (e.b === 'bocage') for (let x = c.x0; x < c.x1; x += 1.1) for (let z = c.z0; z < c.z1; z += 1.1) { const h = champ(x, z), v = R(), q = R(); if (Math.min(h[0], h[1]) > .55 || !libre(x, z, 1) || v < (qual ? .28 : .62) || (h[0] > .55 && Math.abs(h[0] - 5.5) < 1)) continue; pose(x, z, 0, q < .1 ? .95 : lerp(.36, .56, q)); }
          if (e.b === 'mare') for (const m of e.mares) for (let i = 0; i < (qual ? 9 : 5); i++) { const a = R() * 6.28; pose(m.x + Math.cos(a) * (m.t + .1), m.z + Math.sin(a) * (m.t + .1), 3, lerp(.5, .85, R())); }
        }
        // haies de limite : une seule par côté, même entre deux terres à toi ; ni dans le sel, ni sur la roche
        if (e.b !== 'marais') c.L.forEach((a, i) => { const b = c.L[(i + 1) % c.L.length], k = [a, b].map(p => p.join()).sort().join('/'), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (haies.has(k)) return; haies.add(k); for (let s = 1.6; s < l - 1.2; s += (qual ? 1.25 : 2.9) * (.8 + R() * .5)) { const x = lerp(a[0], b[0], s / l) + (R() - .5) * .5, z = lerp(a[1], b[1], s / l) + (R() - .5) * .5; if (g.sdBox(x, z) < 1.2 || surface(x, z) < EAU + .15 || mont(x, z) > 3 || lire(dEau, x, z, 9) < 1 || R() < .18) continue; pose(x, z, 0, R() < .08 ? .85 : lerp(.32, .5, R())); } });
        groupe(id, A);
      }
      P.arbres(L, ote); r.lodPos.set(1e9, 0, 0); return L;
    }
    const lire = (T0, x, z, def) => { const i = Math.floor((x + R0) / pas) - i0, j = Math.floor((z + R0) / pas) - j0; return i < 0 || j < 0 || i >= W || j >= H ? def : T0[j * W + i]; }, roseaux = () => P.photo('roseau');

    // ----- le sol : la carte du pays, repeinte -----
    function peindre(groupes) {
      const ombre = new Float32Array(W * H).fill(1), S = G.u.uSoleilDir.value, nArb = [];
      for (const q of groupes) for (let i = 0; i < q.n; i++) nArb.push([q.A[i * 4], q.A[i * 4 + 2], q.A[i * 4 + 3]]);
      for (const [x, z, t] of nArb) for (const [av, f] of [[.35, .6], [1.3, .76]]) { const cx = (x - S.x * av + R0) / pas - i0, cz = (z - S.z * av + R0) / pas - j0, rr = t * .24 / pas + .5; for (let j = Math.floor(cz - rr); j <= cz + rr; j++) for (let i = Math.floor(cx - rr); i <= cx + rr; i++) if (i >= 0 && j >= 0 && i < W && j < H) { const d = Math.hypot(i + .5 - cx, j + .5 - cz) / rr; if (d < 1) ombre[j * W + i] = Math.min(ombre[j * W + i], lerp(f, 1, d * d)); } }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, m = ((j + j0) * TX + i + i0) * 4, n = terre[k], w = dEau[k]; if (n < 0 && w > 4) continue; const x = -R0 + (i + i0 + .5) * pas, z = -R0 + (j + j0 + .5) * pas; if (g.sdBox(x, z) < -.5) continue;
        let c = [neuve[m] / 63.75, neuve[m + 1] / 63.75, neuve[m + 2] / 63.75]; const e = n >= 0 ? etats[IDS[n]] : null, r1 = fbm2(x * .16 + 7, z * .16 + 3, 3), roc = lisse(5, 10, mont(x, z)), bas = 1 - lisse(EAU + .05, EAU + .5, g.height(x, z));
        if (n >= 0 && !e) { const A = ALLURE.sauvage, f = .55 * (1 - roc) * (1 - bas), q = lisse(.42, .62, r1); c = c.map((v, a) => lerp(v, v * lerp(A.t[a], A.u[a], q) / [1.7, 2.22, .98][a], f)); }
        if (e) {
          const A = e.pret ? ALLURE[e.b] : ALLURE.chantier, q = lisse(.44, .6, r1), gr = .9 + .22 * fbm2(x * .9, z * .9, 2); let t = [0, 1, 2].map(a => lerp(A.t[a], A.u[a], q) * gr);
          if (e.pret && e.b === 'bocage') { const h = champ(x, z), v = ((h[2] % 3) + 3) % 3; t = t.map((y, a) => y * [[1, 1, 1], [1.22, .93, .9], [.82, .95, .95]][v][a] * (Math.min(h[0], h[1]) < .8 ? .72 : 1)); }
          if (e.pret && e.b === 'prairie') { const f = fbm2(x * 1.3 + 40, z * 1.3, 2); if (f > .6) t = [t[0] * 1.18, t[1] * .98, t[2] * 1.5]; } // des fleurs, par taches
          if (e.pret && e.b === 'tourbiere' && fbm2(x * .5 + 9, z * .5, 3) > .57) t = [.55, .52, .5]; // gouilles
          if (e.pret && e.travail && ['friche', 'prairie', 'mare'].includes(e.b)) { const s = Math.sin((x * .95 + z * .31) * 2.1); t = t.map((y, a) => y * (1 + (.05 + .09 * e.travail) * s)); if (e.b === 'friche') t = t.map((y, a) => lerp(y, [2.2, 1.5, 1.05][a], .45 * e.travail)); }
          for (const p of e.mares) { const d = Math.hypot(p.x - x, p.z - z) - p.t; if (d < 1) t = t.map((y, a) => lerp([1.0, .95, .72][a], y, lisse(0, 1, d))); }
          if (e.usure) { const l = (t[0] + t[1]) / 2; t = [lerp(t[0], l * 1.12, e.usure * .7), lerp(t[1], l * .86, e.usure * .7), lerp(t[2], l * .5, e.usure * .5)]; }
          const f = (1 - roc * (e.b === 'montagne' ? .35 : .8)) * (e.b === 'marais' ? 1 - bas * .3 : 1 - bas * .8); c = c.map((v, a) => lerp(v, t[a], f) * ombre[k]);
        }
        if (n >= 0 && dLim[k] < .75 && e) c = c.map((v, a) => v * lerp([.78, .84, .78][a], 1, lisse(.2, .75, dLim[k]))); // le long d'une limite, l'herbe est plus haute
        if (w < 1.6) c = c.map((v, a) => lerp([1.05, .92, .72][a], v, lisse(.1, 1.6, w))); // la berge : terre humide
        for (let a = 0; a < 3; a++) data[m + a] = clamp(c[a] * 63.75, 0, 255);
      }
      P.carte.needsUpdate = true;
      // saison : chaque terre prend celle de son milieu (l'attribut du sol du décor)
      const NOMS = G.saisons.NOMS; sais.array.set(sais0); aSol.array.set(sol0); for (let i = 0, k = 0; i < pos.length; i += 3, k++) { const n = lire(terre, pos[i], pos[i + 2], -1), e = n >= 0 && etats[IDS[n]]; if (!e || !e.pret || g.sdBox(pos[i], pos[i + 2]) < .5) continue; const b = NOMS.indexOf(e.b); if (b >= 0) { sais.array[k * 4] = b; sais.array[k * 4 + 1] *= .35; } if (e.b === 'montagne') aSol.array[k * 3 + 1] = Math.max(aSol.array[k * 3 + 1], .35 * lisse(.45, .6, fbm2(pos[i] * .2, pos[i + 2] * .2, 2))); } sais.needsUpdate = true; aSol.needsUpdate = true;
    }

    // ----- l'eau : un ruban, et un disque par mare. Même maillage, même matière -----
    const mEau = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: T.DoubleSide, defines: qual === 0 ? { CIEL_SIMPLE: 1 } : {},
      uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { uSoleilDir: G.u.uSoleilDir, uTemps: G.u.uTemps, uNuit: G.u.uNuit, uGel: G.saisons.uGel, uFin: { value: fin * long }, uMassif: P.uMassif }),
      vertexShader: 'attribute vec3 aR; attribute float aMassif; uniform float uMassif; varying vec3 vW; varying vec3 vR;\n#include <fog_pars_vertex>\nvoid main(){ vR = aR; vec4 w = modelMatrix * vec4( position.x, position.y - aMassif * ( 1. - uMassif ), position.z, 1. ); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'varying vec3 vW; varying vec3 vR; uniform float uGel; uniform float uFin;\n#include <common>\n#include <fog_pars_fragment>\n' + G.GLSL.CIEL + `
        void main(){
          float mare = vR.z, c = abs( vR.y ), s = vR.x; // s : distance le long de l'eau, en unités ; c : du fil de l'eau (0) à la rive (1)
          vec2 q = mare > .5 ? vW.xz * 1.1 + uTemps * vec2( .06, .04 ) : vec2( vR.y * 1.5, s * 1.1 - uTemps * .5 );
          float e = .08, h0 = fbm3( q ), hx = fbm3( q + vec2( e, 0. ) ), hz = fbm3( q + vec2( 0., e ) );
          vec3 N = normalize( vec3( -( hx - h0 ) / e * .07, 1., -( hz - h0 ) / e * .07 ) ), V = normalize( cameraPosition - vW );
          float F = .03 + .97 * pow( 1. - max( dot( N, V ), 0. ), 5. ); vec3 R = reflect( -V, N ); R.y = abs( R.y );
          vec3 corps = mix( vec3( .11, .15, .10 ), vec3( .035, .075, .07 ), smoothstep( 1., .25, c ) ) * ( 1. - uNuit * .7 );
          vec3 col = mix( corps, ciel( R, 0. ), F ) + mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 300. ) * mix( 8., 2., uNuit );
          float ec = ( 1. - mare ) * smoothstep( .62, .84, fbm3( vec2( vR.y * 3.2, s * 2.2 - uTemps * 1.2 ) ) ) * smoothstep( .3, .9, c );
          col = mix( col, vec3( 1.2, 1.2, 1.15 ) * ( 1. - uNuit * .75 ), ec * .35 ); col = mix( col, vec3( .52, .60, .68 ) * ( 1. - uNuit * .8 ), uGel * mare * .7 );
          gl_FragColor = vec4( col, mix( .8, 1., max( F, ec * .6 ) ) * smoothstep( 1., .72, c ) * ( mare > .5 ? 1. : 1. - smoothstep( uFin - 5., uFin - .5, s ) ) );
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }` });
    function faireEau() {
      const Q = [], A = [], M = [], X = [], bord = (p, i, d) => { const a = RIV[Math.max(0, i - 1)], b = RIV[Math.min(RIV.length - 1, i + 1)], n = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [p.x - (b.z - a.z) / n * d, p.z + (b.x - a.x) / n * d]; };
      RIV.forEach((p, i) => { const k = mont(p.x, p.z); for (const c of [1, -1]) { const q = bord(p, i, p.w * 1.15 * c); Q.push(q[0], p.y, q[1]); A.push(p.s * long, c, 0); M.push(k); } if (i) { const n = i * 2; X.push(n - 2, n, n - 1, n - 1, n, n + 1); } });
      for (const id in etats) for (const m of etats[id].mares) { const n0 = Q.length / 3, N = qual ? 16 : 10, k = mont(m.x, m.z); Q.push(m.x, m.y, m.z); A.push(0, 0, 1); M.push(k); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, t = m.t * (1 + .12 * Math.sin(a * 3 + m.x)); Q.push(m.x + Math.cos(a) * t * 1.2, m.y, m.z + Math.sin(a) * t); A.push(0, 1, 1); M.push(k); X.push(n0, n0 + 1 + (i + 1) % N, n0 + 1 + i); } }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); gg.setAttribute('aR', new T.Float32BufferAttribute(A, 3)); gg.setAttribute('aMassif', new T.Float32BufferAttribute(M, 1)); gg.setIndex(X);
      if (eau) { eau.geometry.dispose(); eau.geometry = gg; } else { eau = new T.Mesh(gg, mEau); eau.frustumCulled = false; eau.renderOrder = 2; eau.name = 'riviere2'; grp.add(eau); } return bord;
    }

    // ----- la pierre et la terre : berges de la rivière, bornes aux angles des terres achetées, gués -----
    const mPierre = new T.MeshLambertMaterial({ vertexColors: true }); mPierre.onBeforeCompile = sh => { sh.uniforms.uMassif = P.uMassif; sh.vertexShader = 'attribute float aMassif; attribute float aBord; uniform float uMassif; varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = vec3( position.xz, aBord ); transformed.y -= aMassif * ( 1. - uMassif );');
      // la berge (vB.z : 0 au bord de l'eau, 1 sous l'herbe ; -1 : pierre) se déchire en grains vers l'herbe, au lieu de finir en plaque
      sh.fragmentShader = 'varying vec3 vB;\nfloat hB( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }\nfloat nB( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( hB( i ), hB( i + vec2( 1., 0. ) ), f.x ), mix( hB( i + vec2( 0., 1. ) ), hB( i + 1. ), f.x ), f.y ); }\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if ( vB.z > -.5 ) { float g = nB( vB.xy * 2.3 ) * .6 + nB( vB.xy * 9. ) * .4; if ( vB.z > .28 + g * .62 ) discard; diffuseColor.rgb *= .5 + .75 * g; }'); }; mPierre.customProgramCacheKey = () => 'parcellesPierre';
    function fairePierre(bord) {
      const Q = [], N = [], K = [], M = [], B = [], X = [], som = (x, y, z, n, c, k, t) => { B.push(t == null ? -1 : t); Q.push(x, y, z); N.push(...n); K.push(...c); M.push(k); return Q.length / 3 - 1; }, H1 = [0, 1, 0];
      // une berge de chaque côté : du bord de l'eau, un peu dessous, jusque sous l'herbe. Elle cache l'écart entre l'eau et le sol, grossier au loin.
      for (const c of [1, -1]) RIV.forEach((p, i) => { const k = mont(p.x, p.z), a = bord(p, i, p.w * .9 * c), b = bord(p, i, (p.w + .5) * c), d = bord(p, i, (p.w + 1.5) * c), v = .9 + .2 * fbm2(p.x * .8, p.z * .8 + c, 2), n = som(a[0], p.y - .1, a[1], H1, [.085 * v, .065 * v, .04 * v], k, 0); som(b[0], Math.max(p.y + .05, Math.min(p.y + .22, surface(b[0], b[1]) + .05)), b[1], H1, [.08 * v, .075 * v, .035 * v], k, .35); som(d[0], Math.min(p.y + .1, surface(d[0], d[1]) - .12), d[1], H1, [.07 * v, .10 * v, .025 * v], k, 1); if (i) for (const j of [0, 1]) { const a = n - 3 + j, b = n + j, d = n - 2 + j, e = n + 1 + j; if (c > 0) X.push(a, d, b, d, e, b); else X.push(a, b, d, d, b, e); } });
      const bloc = (x, y, z, l, h, p, a, c, k) => { const cs = Math.cos(a), sn = Math.sin(a), f = [[-l, -p], [l, -p], [l, p], [-l, p]].map(([u, v]) => [x + u * cs - v * sn, z + u * sn + v * cs]), hau = [0, 1, 2, 3].map(i => som(x + (f[i][0] - x) * .82, y + h, z + (f[i][1] - z) * .82, H1, c, k)); X.push(hau[0], hau[2], hau[1], hau[0], hau[3], hau[2]); for (let i = 0; i < 4; i++) { const u = f[i], v = f[(i + 1) % 4], n = [(u[0] + v[0]) / 2 - x, .3, (u[1] + v[1]) / 2 - z], q = Math.hypot(...n), nn = n.map(w => w / q), s = c.map(w => w * .8), A = som(u[0], y - .3, u[1], nn, s, k), B = som(v[0], y - .3, v[1], nn, s, k), E = som(x + (u[0] - x) * .82, y + h, z + (u[1] - z) * .82, nn, c, k), F = som(x + (v[0] - x) * .82, y + h, z + (v[1] - z) * .82, nn, c, k); X.push(A, B, E, E, B, F); } };
      const vus = new Set(); let nb = 0; for (const id in etats) C[id].L.forEach((p, i, L) => { const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], t = Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]); if (Math.abs(Math.sin(t)) < .35 || vus.has(p.join())) return; vus.add(p.join()); let [x, z] = p; const v = C[id].c, l = Math.hypot(v[0] - x, v[1] - z); if (g.sdBox(x, z) < 1) { x += (v[0] - x) / l * 1.4; z += (v[1] - z) / l * 1.4; } const y = surface(x, z); if (y < EAU || lire(dEau, x, z, 9) < .4) return; bloc(x, y, z, .24, .85, .24, i, [.20, .19, .155], mont(x, z)); nb++; });
      for (const [x, z] of GUES) { const [, k] = pres(x, z), p = RIV[k], a = RIV[Math.max(0, k - 1)], b = RIV[Math.min(RIV.length - 1, k + 1)], n = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / n, nz = (b.x - a.x) / n; for (let i = -2; i < 3; i++) bloc(p.x + nx * i * .62, p.y - .05, p.z + nz * i * .62, .26, .1, .2, i * .7, [.11, .11, .095], 0); }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); gg.setAttribute('color', new T.Float32BufferAttribute(K, 3)); gg.setAttribute('aMassif', new T.Float32BufferAttribute(M, 1)); gg.setAttribute('aBord', new T.Float32BufferAttribute(B, 1)); gg.setIndex(X);
      if (pierre) { pierre.geometry.dispose(); pierre.geometry = gg; } else { pierre = new T.Mesh(gg, mPierre); pierre.frustumCulled = false; pierre.name = 'bornes'; grp.add(pierre); } return nb;
    }

    // ----- la terre que l'on regarde de près : quelques vraies plantes, en qualités 1 et 2 seulement -----
    let bornes = 0, nArbres = 0;
    // vise : le point que la caméra regarde ; loin : sa distance.
    function vivante(vise, loin) {
      let id = null, m = 9; if (qual > 0 && loin < 46) for (const k in etats) if (etats[k].pret) { const c = C[k].c, d = Math.max(0, dedans(C[k].L, vise.x, vise.z) ? 0 : dLigne(C[k].L, vise.x, vise.z, true)) + Math.hypot(vise.x - c[0], vise.z - c[1]) * .01; if (d < m) { m = d; id = k; } }
      const n = id ? id + JSON.stringify(etats[id]) + qual : ''; if (vive && vive.n === n) return false; if (vive) { for (const im of vive.im) { grp.remove(im); im.dispose(); } vive = null; } if (!id) return true;
      const e = etats[id], c = C[id], R = RNG(IDS.indexOf(id) * 13 + 3), M4 = new T.Matrix4(), Qt = new T.Quaternion(), Eu = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), im = [], F = window.SylveFlore; let tri = 0;
      for (const s of (VIVES[e.b] || []).filter(x => F.especes[x]).slice(0, qual === 2 ? 4 : 3)) {
        const f = o.flore(s), lig = f.def.type === 'arbre' || f.def.type === 'arbuste', geo = f.g[Math.min(f.g.length - 1, 1)], cout = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3, N = Math.min(lig ? 16 : qual === 2 ? 90 : 55, Math.floor((qual === 2 ? 9000 : 5000) / cout)), P1 = [];
        for (let k = 0; k < N * 14 && P1.length < N; k++) { let x = lerp(c.x0, c.x1, R()), z = lerp(c.z0, c.z1, R()); if (e.b === 'mare' && e.mares.length) { const q = e.mares[k % e.mares.length], a = R() * 6.28, d = f.def.type === 'flottante' ? q.t * .7 * R() : q.t + R() * 1.6; x = q.x + Math.cos(a) * d; z = q.z + Math.sin(a) * d; } if (e.b === 'ripisylve') { const p = courbe.getPointAt(R()); x = p.x + (R() - .5) * 9; z = p.z + (R() - .5) * 9; } if (!lig && fbm2(x * .22 + s.length * 9, z * .22, 2) < .5 && e.b !== 'mare') continue; if (!dedans(c.L, x, z) || dLigne(c.L, x, z, true) < 1 || dLigne(ligne, x, z) < 2.2 || mont(x, z) > 14) continue; P1.push([x, z, f.def.type === 'flottante' ? e.mares[k % e.mares.length].y : surface(x, z)]); }
        if (!P1.length) continue; const I1 = new T.InstancedMesh(geo, f.mat, P1.length), blanc = new T.Color(1, 1, 1); P1.forEach((p, i) => { const t = (lig ? 1.2 : 1.6) * (.8 + R() * .45); M4.compose(V.set(p[0], p[2] - .03, p[1]), Qt.setFromEuler(Eu.set(0, R() * 6.28, 0)), S.set(t, t, t)); I1.setMatrixAt(i, M4); I1.setColorAt(i, blanc.setScalar(.85 + R() * .3)); }); I1.frustumCulled = false; I1.receiveShadow = false; grp.add(I1); im.push(I1); tri += cout * P1.length;
      }
      vive = { n, id, im, tri }; return true;
    }

    // ----- façade -----
    function refaire() { for (const id in etats) etats[id].mares = etats[id].b === 'mare' && etats[id].pret ? maresDe(id) : []; const bord = faireEau(), L = semer(); nArbres = L.reduce((q, x) => q + x.n, 0); bornes = fairePierre(bord); peindre(L); }
    const api = {
      definir(L) {
        const n = {}; for (const id in L || {}) { const e = L[id]; if (C[id] && ALLURE[e.b]) n[id] = { b: e.b, pret: e.pret !== false, travail: clamp(+e.travail || 0, 0, 1), usure: clamp(+e.usure || 0, 0, 1) }; }
        const k = JSON.stringify(n) + (qual ? 1 : 0); if (k === cle) return false; cle = k; etats = n; refaire(); return true;
      },
      // appelée quand la caméra a bougé : la parcelle proche prend ses plantes. Vrai si quelque chose a changé.
      vue(vise, loin) { return vivante(vise, loin); },
      qualite(q) { if (q === qual) return; qual = q; mEau.defines = q === 0 ? { CIEL_SIMPLE: 1 } : {}; mEau.needsUpdate = true; const L = etats; cle = null; api.definir(L); },
      // le point à viser et la distance, pour la caméra
      centre(id) { const c = C[id]; if (!c) return null; visitee = id; const [x, z] = c.c, y = surface(x, z) - mont(x, z) * (1 - P.uMassif.value); return { x, y, z, dist: Math.max(26, Math.hypot(c.x1 - c.x0, c.z1 - c.z0) * .8) }; },
      sol: surface, // hauteur du sol réellement dessiné autour du domaine, lit de la rivière compris
      // la parcelle que rencontre un rayon (origine et direction, repère du monde affiché), ou null
      touche(o, d) {
        if (d.y >= -.02) return null;
        for (let t = Math.max(0, (o.y - 9) / -d.y); t < 260; t += .35) { const x = o.x + d.x * t, z = o.z + d.z * t; if (g.sdBox(x, z) < 0) { if (o.y + d.y * t < 0) return null; continue; } if (o.y + d.y * t > Math.max(EAU, surface(x, z))) continue; for (const id in C) { const c = C[id]; if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && dedans(c.L, x, z)) return id; } return null; }
        return null;
      },
      // la caméra peut se poser sur les terres achetées et sur la dernière montrée
      etend(bb) { let q = bb; for (const id of Object.keys(etats).concat(visitee || [])) { const c = C[id]; if (q === bb) q = Object.assign({}, bb); q.x0 = Math.min(q.x0, c.x0 + 4); q.x1 = Math.max(q.x1, c.x1 - 4); q.z0 = Math.min(q.z0, c.z0 + 4); q.z1 = Math.max(q.z1, c.z1 - 4); } return q; },
      quitte() { visitee = null; },
      etat: () => ({ parcelles: Object.keys(etats).length, arbres: nArbres, bornes, vivante: vive ? vive.id : null, triangles: { eau: eau ? eau.geometry.index.count / 3 : 0, pierre: pierre ? pierre.geometry.index.count / 3 : 0, plantes: vive ? Math.round(vive.tri) : 0 }, riviere: RIV.map(p => [p.x, p.y, p.z]) })
    };
    return api;
  };
})();
