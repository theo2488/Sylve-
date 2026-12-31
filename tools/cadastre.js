#!/usr/bin/env node
// Sylve : le dessin du plan cadastral (js/data-cadastre.js), tiré du vrai relief du jeu et des contours de js/data-ouvrages.js.
// Hachures (elles suivent la plus grande pente), rivage, rides de l'étang, zones du domaine, rivières, chemins, maisons. Unités du plan : 10 par unité du monde ;
// origine au coin nord-ouest du cadre. À relancer après une retouche du relief, des parcelles, de la seconde rivière ou du hameau.
//   node tools/cadastre.js            écrit js/data-cadastre.js
//   node tools/cadastre.js --controle ne l'écrit pas, et sort en erreur si le fichier du dépôt n'est plus celui que donnerait la carte
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), racine = path.join(__dirname, '..'), SORTIE = path.join(racine, 'js', 'data-cadastre.js');
global.window = globalThis; for (const f of ['data', 'data-ouvrages', 'economy']) require(path.join(racine, 'js', f + '.js'));
const F = window.SYLVE.foncier, Z = window.SYLVE_ECO.FONCIER.terres;
// la géométrie du moteur, sans navigateur (comme tools/carte.js)
const factice = new Proxy(function () {}, { get: (c, k) => k === Symbol.toPrimitive ? () => 0 : factice, apply: () => factice, construct: () => factice, set: () => true }), page = { THREE: factice, document: factice, location: { search: '' }, URLSearchParams, matchMedia: () => ({ matches: false }), console, Math };
page.window = page; vm.createContext(page); for (const f of ['noyau.js', 'decor.js', 'terrain.js']) vm.runInContext(fs.readFileSync(path.join(racine, 'js', 'moteur', f), 'utf8'), page, { filename: 'js/moteur/' + f });
const g = page.SylveGfx.geo('ile');
// Ce que le plan ajoute aux contours des parcelles : son cadre, le rivage, les trois terres communes et le cours de la première rivière jusque sous l'étang.
const x0 = -75, z0 = -47, x1 = 91, z1 = 69, X = x => Math.round((x - x0) * 10), Y = z => Math.round((z - z0) * 10), P = L => L.map(p => [X(p[0]), Y(p[1])]);
const RIVAGE = [[-3.3, -46], [-3.5, -42], [-6.5, -38], [-7.9, -34], [-12.5, -30], [-14.5, -26], [-15.1, -22], [-17.1, -18], [-17.1, -14], [-18.7, -10], [-22.9, -6], [-24.8, -2], [-28.5, 2], [-28.6, 6], [-29, 10], [-31.3, 14], [-32.1, 18], [-36.6, 22], [-39.1, 26], [-40.6, 30], [-42.6, 34], [-42.3, 38], [-43.6, 42], [-46.9, 46], [-48.9, 50], [-53.5, 54], [-53.8, 58], [-54.8, 62], [-56.4, 66]];
const FIXES = { B2: [[-30, -22], [-19, -22], [8, -22], [30, -22], [30, 2], [30, 22], [-30, 22], [-30, 7]], B4: [[-30, 22], [30, 22], [30, 32], [24, 36.4], [17, 38], [10, 40.6], [2, 41.6], [-7, 40.8], [-15, 41.2], [-22, 38.6], [-30, 38], [-30, 28]],
  A2: [[-19, -22], [-30, -22], [-30, 7], [-36.5, 7], [-40.5, 21], [-44.3, 28], [-47, 33], [-53, 48], [-58, 58], [-61, 69], [-75, 69], [-75, -46], [-9, -46], [-13.5, -33]], A3: F.fixes.A3.contour };
const RIVIERES = [{ id: 1, largeur: [1, 1.6], points: [[15.2, -8.8], [11.2, -8.4], [6.8, -10.2], [2, -9], [-2.8, -10.8], [-8, -11.8], [-12.8, -13], [-16.6, -14.2], [-23, -16.4], [-32, -17.4], [-42, -15], [-54, -14.5], [-66, -9]] }, { id: 2, largeur: [.9, 2.4], points: F.riviere2 }], GUES = [[-24.8, 38.4], [33.6, 26.9]];
// Place des étiquettes, réglée à la main pour rester dans la parcelle au téléphone.
const ET = { A4: [-39.5, 38.5], B1: [-3.5, -34], C1: [20.5, -34.5], D1: [45.5, -32], D2: [39.5, -8], D3: [51.5, 9.5], D4: [48, 32], A5: [-44, 57.5], B5: [-14.5, 54.5], C5: [15.5, 54.5], D5: [45.5, 56], E2: [75.5, -7], E3: [75.5, 12.5], E4: [75.5, 35], B2: [5, 7.5], B4: [-6, 35.5], A2: [-55, 2], A3: [-35, 19] };
let gr = 7; const rnd = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
const dans = (L, x, y) => { let r = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const dseg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
const dist = (L, x, y, ferme) => { let m = 1e9; for (let i = 0; i < L.length - (ferme ? 0 : 1); i++) m = Math.min(m, dseg(x, y, L[i], L[(i + 1) % L.length])); return m; };
// lignes de niveau d'une grille (marching squares), raboutées
function niveaux(f, nx, ny, L) {
  const S = new Map(), cle = p => p[0].toFixed(3) + ',' + p[1].toFixed(3), seg = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(p => f(p[0], p[1]) - L), q = [];
    for (let k = 0; k < 4; k++) { const a = v[k], b = v[(k + 1) % 4]; if ((a > 0) !== (b > 0)) { let A = c[k], B = c[(k + 1) % 4], t = a / (a - b); if (A[0] > B[0] || A[1] > B[1]) { [A, B] = [B, A]; t = 1 - t; } q.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } }
    for (let k = 0; k + 1 < q.length; k += 2) seg.push([q[k], q[k + 1]]);
  }
  seg.forEach((s, i) => s.forEach(p => { const k = cle(p); if (!S.has(k)) S.set(k, []); S.get(k).push(i); }));
  const vu = new Set(), R = [];
  const suite = (L, i) => { for (;;) { const e = L[L.length - 1], n = (S.get(cle(e)) || []).find(k => !vu.has(k)); if (n === undefined) return; vu.add(n); L.push(cle(seg[n][0]) === cle(e) ? seg[n][1] : seg[n][0]); } };
  seg.forEach((s, i) => { if (vu.has(i)) return; vu.add(i); const L = [s[0], s[1]]; suite(L); L.reverse(); suite(L); R.push(L); });
  return R;
}
const allege = (L, tol) => { if (L.length < 3) return L; let m = 0, k = 0; const a = L[0], b = L[L.length - 1]; for (let i = 1; i < L.length - 1; i++) { const d = dseg(L[i][0], L[i][1], a, b); if (d > m) { m = d; k = i; } } return m > tol ? allege(L.slice(0, k + 1), tol).slice(0, -1).concat(allege(L.slice(k), tol)) : [a, b]; };
const tous = Object.keys(FIXES).map(id => ({ id, L: P(FIXES[id]) })).concat(Object.keys(F.parcelles).map(id => ({ id, L: P(F.parcelles[id].contour) })));
const ou = (x, y) => { const p = tous.find(p => dans(p.L, x, y)); return p && p.id; };
const pres = (x, y, d) => tous.filter(p => dans(p.L, x, y) || dist(p.L, x, y, true) < d).map(p => p.id);

// 1. Hachures : entre deux lignes de niveau, selon la plus grande pente ; plus la pente est forte, plus elles sont courtes, serrées et grasses.
const nx = x1 - x0 + 1, nz = z1 - z0 + 1, H = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) H.push(g.height(x0 + i, z0 + j));
const lis = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { let s = 0, n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < nz) { const w = 2 - Math.abs(a) * .5 - Math.abs(b) * .5; s += H[u * nz + v] * w; n += w; } } lis.push(s / n); }
const h = (i, j) => lis[Math.max(0, Math.min(nx - 1, i)) * nz + Math.max(0, Math.min(nz - 1, j))];
const hb = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const PAS = 1.9, hach = {}; let nh = 0;
for (let L = 1.4; L < 40; L += PAS) for (const C of niveaux(h, nx, nz, L)) {
  let reste = 0, k = 0;
  for (let i = 0; i < C.length - 1; i++) { const a = C[i], b = C[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = reste;
    while (t < l) {
      let x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l; const sx = x, sy = y; let len = 0;
      while (len < 4.6 && hb(x, y) > L - PAS * .82) { const e = .4, gx = hb(x + e, y) - hb(x - e, y), gy = hb(x, y + e) - hb(x, y - e), n = Math.hypot(gx, gy) || 1; x -= gx / n * .3; y -= gy / n * .3; len += .3; }
      const pente = PAS * .82 / len, id = ou(sx * 10, sy * 10);
      if (len < 4.5 && len > .3 && id && id !== 'A2' && id !== 'A3') { const c = pente > 1.05 ? 2 : pente > .62 ? 1 : 0, o = hach[id] = hach[id] || [['', ''], ['', ''], ['', '']]; o[c][k++ & 1] += `M${Math.round(sx * 10)} ${Math.round(sy * 10)}l${Math.round((x - sx) * 10)} ${Math.round((y - sy) * 10)}`; nh++; }
      t += Math.max(.62, len / 3.4) * (.85 + rnd() * .3);
    } reste = t - l; } }

// 2. Eau : lignes parallèles au rivage, de plus en plus espacées et légères
const riv = RIVAGE.slice(); riv.unshift([-3.2, z0 - 12]); riv.push([-57, z1 + 12]); const RL = P(riv), aOuest = (x, y) => { for (let i = 0; i < RL.length - 1; i++) { const a = RL[i], b = RL[i + 1]; if (y >= a[1] && y < b[1]) return x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return false; };
const D = []; for (let i = 0; i < 84; i++) for (let j = 0; j < 59; j++) { const x = i * 20, y = j * 20; D.push(dist(RL, x, y) * (aOuest(x, y) ? 1 : -1)); }
const trace = (L, k, tol) => allege(L.map(p => [p[0] * k, p[1] * k]), tol).map((p, i) => (i ? 'L' : 'M') + Math.round(p[0]) + ' ' + Math.round(p[1])).join('');
const flots = [9, 22, 39, 61, 89, 124, 168].map(d => niveaux((i, j) => D[i * 59 + j], 84, 59, d).filter(L => L.length > 8).map(L => trace(L, 20, 1.5)).join(''));

// 3. Les neuf milieux du domaine : contours adoucis et grille au pas de 1 unité
const B = ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'], dom = [], grille = [];
for (let j = 0; j < 44; j++) { let s = ''; for (let i = 0; i < 60; i++) s += B.indexOf(g.biomeAt(-29.5 + i, -21.5 + j)); grille.push(s); }
const zones = B.map((b, n) => { const f = (i, j) => { let s = 0, m = 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const u = i + a - 1, v = j + c - 1; m++; s += u >= 0 && v >= 0 && u < 60 && v < 44 && +grille[v][u] === n ? 1 : 0; } return i < 1 || j < 1 || i > 60 || j > 44 ? 0 : s / m; };
  return niveaux(f, 62, 46, .42).filter(L => L.length > 8).map(L => allege(L.map(p => [(p[0] - .5) * 10 + X(-30), (p[1] - .5) * 10 + Y(-22)]), 2).map((p, i) => (i ? 'L' : 'M') + p.map(Math.round).join(' ')).join('') + 'Z').join(''); });

// 4. Rivières et chemins, avec les parcelles que chaque point touche : rien n'est dessiné là où le plan n'est pas levé
const courbe = (L, n) => { const R = []; for (let i = 0; i < L.length - 1; i++) { const p = L[Math.max(0, i - 1)], a = L[i], b = L[i + 1], q = L[Math.min(L.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = c => .5 * (2 * a[c] + (b[c] - p[c]) * t + (2 * p[c] - 5 * a[c] + 4 * b[c] - q[c]) * t * t + (3 * a[c] - p[c] - 3 * b[c] + q[c]) * t * t * t); R.push([f(0), f(1)]); } } R.push(L[L.length - 1]); return R; };
const ids = tous.map(p => p.id), marque = (L, d) => L.map(p => [p[0], p[1], pres(p[0], p[1], d).map(i => ids.indexOf(i))]).filter(p => p[0] > 4 && p[0] < 1656 && p[1] > 4 && p[1] < 1156);
const rivieres = RIVIERES.map(r => ({ id: r.id, l: r.largeur, pts: marque(courbe(P(r.points), 7).map(p => p.map(Math.round)), 14) }));
const E = g.ech, OX = g.POND.x - 2.6 * E, OZ = g.DP + 5, s = g.PATH[0];
const chemins = [[[s[0] - .6, s[1] - .5], [s[0] + .6, s[1] + 1.4], [s[0] - .6, g.DP + 1.8], [20.4 + OX, OZ - 1.4], [15 + OX, OZ - .1], [8 + OX, OZ + .3], [2 + OX, OZ + .2], [-4 + OX, OZ + .7], [-10 + OX, OZ + .85], [-15 + OX, OZ + 1.3], [-20 + OX, OZ + 4], [-23 + OX, OZ + 12], [-19 + OX, OZ + 28], [-12 + OX, OZ + 52]],
  [[s[0] + .2, g.DP + 1], [s[0] + 7, g.DP + 5], [s[0] + 19, g.DP + 6], [s[0] + 38, g.DP + 13], [s[0] + 62, g.DP + 9], [s[0] + 100, g.DP + 22]], [[s[0] + 19, g.DP + 6], [s[0] + 22, g.DP - 8], [s[0] + 29, g.DP - 20], [s[0] + 44, g.DP - 28]]]
  .map(L => marque(courbe(P(L), 5).map(p => p.map(Math.round)), 2));
const ham = fs.readFileSync(path.join(racine, 'js', 'moteur', 'hameau.js'), 'utf8'), lire = n => { const m = ham.match(new RegExp('const ' + n + ' = (\\[[\\s\\S]*?\\]);')); if (!m) throw new Error(n + ' introuvable dans js/moteur/hameau.js'); return Function('return ' + m[1])(); };
const maisons = lire('MAISONS').concat([[2, 13, -2.4, -.05, 4.2, 2.6]]).map(m => [m[0], X(m[1] + OX), Y(m[2] + OZ), m[3], m[4] * 10, m[5] * 10]), potagers = lire('POTAGERS').map(m => [m[0], X(m[1] + OX), Y(m[2] + OZ), m[3], m[4] * 10, m[5] * 10]);

const donnees = { terres: tous.map(p => ({ id: p.id, L: p.L, e: [X(ET[p.id][0]), Y(ET[p.id][1])], riv: Z[p.id] && window.SYLVE_ECO.FONCIER.riviere.includes(p.id) ? 2 : 0 })), hach, flots, rivage: RL, zones, grille, rivieres, chemins, maisons, potagers, gues: P(GUES) };
const texte = `// Dessin du plan cadastral : FABRIQUÉ par « node tools/cadastre.js », ne pas modifier à la main. Aucune règle ici, seulement des traits.\nwindow.SYLVE.cadastre = ${JSON.stringify(donnees)};\n`;
if (process.argv.includes('--controle')) { const la = fs.existsSync(SORTIE) && fs.readFileSync(SORTIE, 'utf8') === texte; console.log(la ? 'js/data-cadastre.js est à jour' : 'ÉCHEC : js/data-cadastre.js n’est plus à jour ; lance « node tools/cadastre.js »'); process.exit(la ? 0 : 1); }
fs.writeFileSync(SORTIE, texte); console.log(`${nh} hachures ; ${(texte.length / 1024).toFixed(0)} Ko, ${(require('zlib').gzipSync(texte).length / 1024).toFixed(0)} Ko compressés`);
