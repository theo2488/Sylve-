#!/usr/bin/env node
// Sylve : les parcelles, mesurées sur la vraie carte du jeu. Surface, voisines et écoulement de FONCIER.terres (js/economy.js) d'après les contours de js/data-ouvrages.js.
// L'eau de chaque mètre de terrain est suivie dans le sens de la pente (les creux fermés se remplissent) jusqu'à la terre voisine, la seconde rivière ou l'étang.
// Sort en erreur si une donnée s'en écarte. La seconde rivière n'est pas encore dans le moteur : son tracé vient des données. Utilisation : node tools/parcelles-carte.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), racine = path.join(__dirname, '..');
global.window = globalThis; for (const f of ['data', 'data-ouvrages', 'economy']) require(path.join(racine, 'js', f + '.js'));
const T = window.SYLVE.foncier, F = window.SYLVE_ECO.FONCIER, ecarts = [], ko = t => ecarts.push(t), TOL_AR = .8, TOL_EAU = .08, NEGLIGE = .07;
const factice = new Proxy(function () {}, { get: (c, k) => k === Symbol.toPrimitive ? () => 0 : factice, apply: () => factice, construct: () => factice, set: () => true });
const page = { THREE: factice, document: factice, location: { search: '' }, URLSearchParams, matchMedia: () => ({ matches: false }), console, Math }; page.window = page; vm.createContext(page);
for (const f of ['noyau.js', 'decor.js', 'terrain.js']) vm.runInContext(fs.readFileSync(path.join(racine, 'js', 'moteur', f), 'utf8'), page, { filename: f });
const g = page.SylveGfx.geo('ile'), ARPENT = 10 * g.unite * g.unite, EAU = -.42, W = g.W, P = g.DP;
const Z = Object.assign({}, Object.fromEntries(Object.keys(T.parcelles).map(i => [i, T.parcelles[i].contour])), { A3: T.fixes.A3.contour, B2: [[-W, -P], [W, -P], [W, P], [-W, P]] }), R = T.riviere2;
Z.B4 = [[-30, 22], [30, 22], [30, 32], ...R.slice(13, 21)];
const dans = (L, x, z) => { let o = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
const aire = L => Math.abs(L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const auLit = (x, z) => R.slice(1).some((b, i) => { const a = R[i], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - t * u, z - a[1] - t * v) < .9; });
// grille d'une unité ; zone de chaque cellule : parcelle, milieu du domaine, village, ou « etang » hors de tout contour côté ouest
const X0 = -75, Z0 = -47, NX = 166, NZ = 116, N = NX * NZ, H = new Float64Array(N), K = new Array(N), LIT = new Uint8Array(N), ids = Object.keys(Z);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i + .5, z = Z0 + j + .5, n = j * NX + i; H[n] = g.height(x, z); let k = ids.find(q => dans(Z[q], x, z)) || (x < 0 ? 'etang' : null); if (k === 'B2') k = g.sdBox(x, z) < 0 ? g.biomeAt(x, z) : 'B2'; K[n] = k; LIT[n] = auLit(x, z) ? 1 : 0; }
const vers = new Int32Array(N).fill(-2), T0 = [], pousse = (h, n) => { T0.push([h, n]); let i = T0.length - 1; while (i) { const p = (i - 1) >> 1; if (T0[p][0] <= T0[i][0]) break; [T0[p], T0[i]] = [T0[i], T0[p]]; i = p; } }, tire = () => { const t = T0[0], l = T0.pop(); if (T0.length) { T0[0] = l; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= T0.length) break; if (a + 1 < T0.length && T0[a + 1][0] < T0[a][0]) a++; if (T0[i][0] <= T0[a][0]) break; [T0[i], T0[a]] = [T0[a], T0[i]]; i = a; } } return t; };
for (let n = 0; n < N; n++) if (LIT[n] || K[n] === 'etang' && H[n] < EAU) { vers[n] = -1; pousse(H[n], n); }
while (T0.length) { const [h, n] = tire(), x = n % NX, z = (n - x) / NX; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = x + a, j = z + b, m = j * NX + i; if (i < 0 || j < 0 || i >= NX || j >= NZ || vers[m] !== -2) continue; vers[m] = n; pousse(Math.max(h, H[m]), m); } }
const E = {}; for (let n = 0; n < N; n++) { const p = K[n]; if (!T.parcelles[p]) continue; let q = n, v = null; for (;;) { if (vers[q] === -1) { v = LIT[q] ? 'riviere' : 'cote'; break; } q = vers[q]; const k = K[q]; if (k === p || k === 'B4' || k === 'B2' || k === null) continue; v = k === 'etang' || k === 'A3' ? 'cote' : k; break; } E[p] = E[p] || {}; E[p][v] = (E[p][v] || 0) + 1; }
// une limite commune d'au moins deux cellules fait une voisine
const V = {}; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const p = K[j * NX + i]; if (!T.parcelles[p]) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const k = K[z * NX + x]; if (k && k !== p && T.parcelles[k]) { V[p] = V[p] || {}; V[p][k] = (V[p][k] || 0) + 1; } } }
const fr = x => x.toFixed(2).replace('.', ','), L = []; const ordre = Object.keys(F.terres);
for (const id of ordre) {
  const t = F.terres[id], ar = aire(Z[id]) / ARPENT, n = Object.values(E[id]).reduce((a, b) => a + b, 0), m = Object.fromEntries(Object.entries(E[id]).map(([k, x]) => [k, x / n]).sort((a, b) => b[1] - a[1]));
  if (Math.abs(ar - t.ar) > TOL_AR) ko(`${id} : ${fr(ar)} arpents mesurés, ${t.ar} dans les règles`); const s = Object.values(t.eau).reduce((a, b) => a + b, 0); if (Math.abs(s - 1) > 1e-9) ko(`${id} : les parts d'écoulement font ${s}`);
  for (const k in m) if (m[k] > NEGLIGE && Math.abs(m[k] - (t.eau[k] || 0)) > TOL_EAU) L.push(`${id} → ${k} : ${fr(m[k])} mesuré, ${fr(t.eau[k] || 0)} dans les règles`);
  for (const k in t.eau) if (F.terres[k] && ordre.indexOf(k) < ordre.indexOf(id)) ko(`${id} → ${k} : boucle dans l'écoulement`);
  for (const v of t.v) if (F.terres[v] && !(V[id] && V[id][v] >= 2)) ko(`${id} et ${v} ne se touchent pas`); for (const v in V[id] || {}) if (V[id][v] >= 3 && !t.v.includes(v)) ko(`${id} touche ${v}, absente des règles`);
  if (Object.keys(t.b).length < 2) ko(id + ' : moins de deux choix'); for (const b in T.parcelles[id].raisons) if (typeof T.parcelles[id].raisons[b] !== 'string') ko(id + ' : raison absente pour ' + b);
  console.log(id.padEnd(4), (fr(ar) + ' arpents').padEnd(16), Object.keys(m).map(k => k + ' ' + fr(m[k])).join('  '));
}
// Écarts voulus : un graphe sans boucle demande de choisir un sens quand deux terres se renvoient l'eau.
const VOULUS = ['D3 → D2', 'D3 → riviere', 'B1 → foret', 'B1 → cote', 'A4 → riviere', 'A4 → cote'];
for (const x of L) if (!VOULUS.some(v => x.startsWith(v))) ko(x); console.log('\nÉcarts voulus :\n  ' + (L.filter(x => VOULUS.some(v => x.startsWith(v))).join('\n  ') || 'aucun'));
if (ecarts.length) { console.error('\n' + ecarts.join('\n')); process.exit(1); } console.log(`\n${ordre.length} parcelles accordées à la carte.`);
