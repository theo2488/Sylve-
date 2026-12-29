#!/usr/bin/env node
// Sylve : la carte des territoires, mesurée sur la vraie carte du jeu.
// Les surfaces, les frontières et le sens d'écoulement des neuf milieux sont des données de js/economy.js (CARTE).
// Cet outil les recalcule à partir de la géométrie du moteur (js/moteur/noyau.js et terrain.js, chargés ici dans une page factice,
// sans navigateur ni three.js) et sort en erreur si les données s'en écartent : une retouche de la carte ne peut pas
// désaccorder les règles en silence.
// Ce qu'il vérifie :
//   1. la surface de chaque milieu, à 0,15 arpent près ;
//   2. la liste des frontières et la longueur de chacune, à 0,6 unité près ;
//   3. la cohérence du graphe d'écoulement (carteControle() : une arête et une seule par frontière, aucune boucle, parts sortantes ≤ 1) ;
//   4. le fondement de chaque sens d'écoulement : « relief » (l'ALTITUDE MOYENNE du milieu d'amont dépasse celle du milieu d'aval ; ce n'est pas
//      la pente à la frontière, affichée à côté et parfois contraire) ou « eau » (l'aval est plus avancé vers l'étang).
// Utilisation : node tools/carte.js [--mesure] [--pas 0.05]
//   --mesure : affiche en plus les lignes à recopier dans js/economy.js après une retouche voulue de la carte.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const racine = path.join(__dirname, '..'), arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
global.window = globalThis;
require(path.join(racine, 'js', 'data.js')); require(path.join(racine, 'js', 'economy.js'));
const D = window.SYLVE, E = window.SYLVE_ECO, CARTE = E.CARTE, ORDER = D.biomes.map(b => b.id);
const PAS = +arg('--pas') || .05;
// Tolérances. Les données sont arrondies au dixième (écart d'arrondi : 0,05) et la mesure dépend un peu du pas de la grille :
// entre les pas 0,1, 0,05 et 0,025, une surface bouge de 0,02 arpent au plus et une frontière de 0,16 unité au plus.
// Tolérance = arrondi + trois fois ce bruit. C'est 0,4 % de la plus grande surface et 2,5 % de la plus petite ; 1,6 % de la plus longue
// frontière et 12 % de la plus courte : bien en dessous de toute retouche visible de la carte.
const TOL_SURFACE = .15, TOL_FRONTIERE = .6;
const RECUL = 1.4; // distance à la frontière, de chaque côté, où le dénivelé local est relevé (unités de carte)

// ---------- la géométrie du moteur, sans navigateur ----------
// noyau.js et terrain.js sont des scripts de page : ils reçoivent une page factice et un three.js factice (seule la géométrie est appelée).
function geographie() {
  const factice = new Proxy(function () {}, { get: (c, k) => k === Symbol.toPrimitive ? () => 0 : factice, apply: () => factice, construct: () => factice, set: () => true });
  const page = { THREE: factice, document: factice, location: { search: '' }, URLSearchParams, matchMedia: () => ({ matches: false }), console, Math };
  page.window = page; vm.createContext(page);
  for (const f of ['noyau.js', 'terrain.js']) vm.runInContext(fs.readFileSync(path.join(racine, 'js', 'moteur', f), 'utf8'), page, { filename: 'js/moteur/' + f });
  const G = page.SylveGfx;
  if (!G || typeof G.geo !== 'function') throw new Error('js/moteur/terrain.js n’expose plus SylveGfx.geo : cet outil doit être adapté');
  const g = G.geo('ile');
  for (const k of ['biomeAt', 'sdBox', 'height', 'rive']) if (typeof g[k] !== 'function') throw new Error(`G.geo('ile') n’expose plus ${k}() : cet outil doit être adapté`);
  return g;
}

// ---------- la mesure ----------
// La parcelle est découpée en cellules carrées de côté « pas ». Surface d'un milieu : ses cellules. Longueur d'une frontière : les couples
// de cellules voisines de milieux différents, comptés dans quatre directions (côtés et diagonales) et pondérés selon la formule de
// Cauchy-Crofton : la longueur vraie de la ligne, à 5 % près quelle que soit son orientation. Compter seulement les côtés des cellules
// donne la longueur « en escalier », plus longue de 13 à 33 % selon l'orientation de la ligne : elle est affichée pour mémoire.
function mesurer(g, pas) {
  const U = g.unite || 1, recul = RECUL * U; pas *= U; // tout se mesure en unités de carte : agrandir le plan d'un bloc ne change aucune surface ni aucune frontière
  const nx = Math.round(2 * g.W / pas), nz = Math.round(2 * g.DP / pas), X = i => -g.W + (i + .5) * pas, Z = j => -g.DP + (j + .5) * pas;
  const noms = [], rang = {}, grille = new Int8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X(i), z = Z(j); let k = -1;
    if (g.sdBox(x, z) < 0) { const b = g.biomeAt(x, z); if (rang[b] == null) { rang[b] = noms.length; noms.push(b); } k = rang[b]; }
    grille[j * nx + i] = k;
  }
  const M = {}; noms.forEach(b => { M[b] = { cellules: 0, alt: 0, rive: 0, n: 0 }; });
  const saut = Math.max(1, Math.round(.2 * U / pas)); // altitude et avancée vers l'étang : un point tous les 0,2
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = grille[j * nx + i]; if (k < 0) continue; const m = M[noms[k]]; m.cellules++;
    if (i % saut === 0 && j % saut === 0) { m.alt += g.height(X(i), Z(j)); m.rive += g.rive(X(i), Z(j)); m.n++; }
  }
  const milieux = {}; noms.forEach(b => { const m = M[b]; milieux[b] = { surface: m.cellules * pas * pas / (U * U), alt: m.alt / m.n, rive: m.rive / m.n }; });
  const F = {}, cle = (a, b) => noms[a] < noms[b] ? noms[a] + '|' + noms[b] : noms[b] + '|' + noms[a];
  const paire = (a, b, cote, i, j, di, dj) => {
    if (a === b || a < 0 || b < 0) return; // le bord de la parcelle n'est pas une frontière entre milieux
    const f = F[cle(a, b)] || (F[cle(a, b)] = { cotes: 0, diagonales: 0, points: [] });
    if (cote) { f.cotes++; f.points.push([i, j, di, dj, a, b]); } else f.diagonales++;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = grille[j * nx + i];
    if (i + 1 < nx) paire(a, grille[j * nx + i + 1], true, i, j, 1, 0);
    if (j + 1 < nz) paire(a, grille[(j + 1) * nx + i], true, i, j, 0, 1);
    if (i + 1 < nx && j + 1 < nz) { paire(a, grille[(j + 1) * nx + i + 1], false); paire(grille[j * nx + i + 1], grille[(j + 1) * nx + i], false); }
  }
  const frontieres = {};
  for (const c in F) {
    const f = F[c], [A] = c.split('|'), r = { longueur: Math.PI / 8 * pas / U * (f.cotes + f.diagonales / Math.SQRT2), escalier: f.cotes * pas / U, denivele: null, plusHaut: null, avancee: null };
    // dénivelé local : altitude à RECUL de la frontière côté A moins côté B (A : le premier milieu de la clé), là où les deux points restent dans leur milieu
    let n = 0, dh = 0, haut = 0, dr = 0; const espace = Math.max(1, Math.round(.1 * U / pas));
    for (let q = 0; q < f.points.length; q += espace) {
      const [i, j, di, dj, a, b] = f.points[q], xm = X(i) + di * pas / 2, zm = Z(j) + dj * pas / 2, xa = xm - di * recul, za = zm - dj * recul, xb = xm + di * recul, zb = zm + dj * recul;
      if (g.sdBox(xa, za) >= 0 || g.sdBox(xb, zb) >= 0 || g.biomeAt(xa, za) !== noms[a] || g.biomeAt(xb, zb) !== noms[b]) continue;
      const s = noms[a] === A ? 1 : -1, h = s * (g.height(xa, za) - g.height(xb, zb));
      n++; dh += h; if (h > 0) haut++; dr += s * (g.rive(xa, za) - g.rive(xb, zb));
    }
    if (n) { r.denivele = dh / n; r.plusHaut = haut / n; r.avancee = dr / n; }
    frontieres[c] = r;
  }
  return { milieux, frontieres };
}

// ---------- le contrôle ----------
const fr = (x, d) => x.toFixed(d == null ? 1 : d).replace('.', ','), signe = (x, d) => (x >= 0 ? '+' : '−') + fr(Math.abs(x), d);
const fautes = [], ko = t => fautes.push(t);
let g, m;
try { g = geographie(); m = mesurer(g, PAS); }
catch (e) { console.error('La géométrie du moteur ne se charge pas (fichier en cours de modification ?) : ' + (e && e.message || e)); process.exit(2); }

// 1. surfaces
const TOTAL = Math.round(Object.values(m.milieux).reduce((q, x) => q + x.surface, 0));
console.log(`\nCarte des territoires, mesurée sur la carte du jeu (grille au pas de ${fr(PAS, 3)} unité, ${TOTAL} unités carrées en tout).\n`);
const T1 = [['Milieu', 'Mesuré (u²)', 'Arpents mesurés', 'Arpents (economy.js)', 'Écart', 'Altitude moyenne', 'Avancée vers l’étang']];
for (const b of ORDER) {
  const x = m.milieux[b], d = CARTE.arpents[b];
  if (!x) { ko(`surface : le milieu « ${b} » n'existe plus sur la carte`); continue; }
  const a = x.surface / CARTE.unite, e = d == null ? NaN : d - a;
  if (d == null) ko(`surface : « ${b} » mesure ${fr(a, 2)} arpents sur la carte, mais n'a pas de surface dans CARTE.arpents`);
  else if (Math.abs(e) > TOL_SURFACE) ko(`surface de « ${b} » : ${fr(d)} arpents dans js/economy.js, ${fr(a, 2)} mesurés sur la carte (écart ${signe(e, 2)}, tolérance ${fr(TOL_SURFACE, 2)})`);
  T1.push([b, fr(x.surface, 1), fr(a, 2), d == null ? '—' : fr(d), d == null ? '—' : signe(e, 2), signe(x.alt, 2), signe(x.rive, 1)]);
}
for (const b in m.milieux) if (!ORDER.includes(b)) ko(`surface : la carte contient un milieu inconnu des données, « ${b} »`);
const table = L => { const w = L[0].map((_, i) => Math.max(...L.map(x => String(x[i]).length)) + 2); L.forEach(x => console.log(x.map((c, i) => String(c).padEnd(w[i])).join('').trimEnd())); };
table(T1);

// 2. frontières
const decl = {}; CARTE.frontieres.forEach(f => { decl[[f[0], f[1]].sort().join('|')] = f[2]; });
const T2 = [['Frontière', 'Mesurée', 'economy.js', 'Écart', 'En escalier', 'Dénivelé à ' + fr(RECUL) + ' u (1er − 2e)', 'Part où le 1er est plus haut']];
const contacts = [];
for (const c of Object.keys(m.frontieres).sort((a, b) => m.frontieres[b].longueur - m.frontieres[a].longueur)) {
  const f = m.frontieres[c], d = decl[c];
  if (d == null) {
    if (f.longueur >= CARTE.contact) ko(`frontière ${c} : ${fr(f.longueur, 2)} unités sur la carte, absente de CARTE.frontieres (et sans sens d'écoulement)`);
    else contacts.push(`${c} (${fr(f.longueur, 2)})`);
    if (f.longueur < CARTE.contact) continue;
  }
  else if (Math.abs(d - f.longueur) > TOL_FRONTIERE) {
    ko(`frontière ${c} : ${fr(d)} unités dans js/economy.js, ${fr(f.longueur, 2)} mesurées sur la carte (écart ${signe(d - f.longueur, 2)}, tolérance ${fr(TOL_FRONTIERE)})`);
  }
  T2.push([c.replace('|', ' – '), fr(f.longueur, 2), d == null ? '—' : fr(d), d == null ? '—' : signe(d - f.longueur, 2), fr(f.escalier, 1),
    f.denivele == null ? '—' : signe(f.denivele, 2), f.plusHaut == null ? '—' : Math.round(f.plusHaut * 100) + ' %']);
}
for (const c in decl) if (!m.frontieres[c] ||
  m.frontieres[c].longueur < CARTE.contact) ko(`frontière ${c} : ${fr(decl[c])} unités dans js/economy.js, mais les deux milieux ne se touchent plus sur la carte`);
console.log(''); table(T2);
if (contacts.length) console.log(`\nSimples points de contact (moins de ${CARTE.contact} unité), sans frontière ni écoulement : ${contacts.join(', ')}.`);

// 3. cohérence du graphe
for (const t of E.carteControle(ORDER)) ko('graphe : ' + t);

// 4. fondement de chaque sens d'écoulement
const T3 = [['Écoulement', 'Part', 'Fondé sur', 'Altitude moyenne (amont, aval)', 'Avancée vers l’étang (amont, aval)', 'Dénivelé local', 'Verdict']];
for (const e of CARTE.ecoulement) {
  const a = m.milieux[e.de], v = m.milieux[e.vers], nom = `${e.de} → ${e.vers}`, c = [e.de, e.vers].sort().join('|'), f = m.frontieres[c];
  const P = E.carteAval(e.de).find(x => x.vers === e.vers), part = P ? Math.round(P.part * 1000) / 10 : NaN, loc = f &&
    f.denivele != null ? signe((c.split('|')[0] === e.de ? 1 : -1) * f.denivele, 2) : '—';
  let verdict = 'posée par la conception';
  if (e.sur === 'relief' || e.sur === 'eau') {
    if (!a || !v) { ko(`écoulement ${nom} : milieu absent de la carte`); continue; }
    const relief = a.alt > v.alt, eau = a.rive < v.rive, contraire = loc[0] === '−' ? ' ; la pente à la frontière dit l’inverse' : '';
    if (e.sur === 'relief') { verdict = relief ? 'l’altitude moyenne le confirme' + contraire : 'L’ALTITUDE MOYENNE NE LE CONFIRME PLUS';
      if (!relief) ko(`écoulement ${nom} : fondé sur l'altitude moyenne (« relief »), mais l'amont (${signe(a.alt, 2)}) n'est plus au-dessus de l'aval (${signe(v.alt, 2)}) : sens à revoir`); }
    else { verdict = eau ? 'l’avancée vers l’étang le confirme' + (relief ? '' : ' ; l’altitude moyenne dit l’inverse') + contraire : 'L’AVANCÉE VERS L’ÉTANG NE LE CONFIRME PLUS';
      if (!eau) ko(`écoulement ${nom} : fondé sur l'avancée vers l'étang, mais l'amont (${signe(a.rive, 1)}) est désormais plus avancé que l'aval (${signe(v.rive, 1)}) : sens à revoir`); }
  } else if (e.sur !== 'regle') ko(`écoulement ${nom} : fondement inconnu « ${e.sur} »`);
  T3.push([nom, fr(part) + ' %' + (e.saisons ? ' (' + e.saisons.join(', ') + ')' : ''), e.sur, a && v ? `${signe(a.alt, 2)}, ${signe(v.alt, 2)}` : '—', a &&
    v ? `${signe(a.rive, 1)}, ${signe(v.rive, 1)}` : '—', loc, verdict]);
}
console.log(''); table(T3);
let ordre = null; try { ordre = E.carteOrdre(); } catch (e) { /* déjà signalé par carteControle() */ }
if (ordre) console.log(`\nDe l'amont vers l'aval : ${ordre.join(', ')}, puis la côte.`);

if (process.argv.includes('--mesure')) {
  console.log('\nÀ recopier dans CARTE (js/economy.js) après une retouche voulue de la carte :');
  console.log('    arpents: { ' + ORDER.filter(b => m.milieux[b]).map(b => `${b}: ${(m.milieux[b].surface / CARTE.unite).toFixed(1)}`).join(', ') + ' },');
  console.log('    frontieres: [' + Object.keys(m.frontieres).filter(c => m.frontieres[c].longueur >= CARTE.contact).sort((a, b) =>
    m.frontieres[b].longueur - m.frontieres[a].longueur).map(c => `['${c.replace('|', "', '")}', ${m.frontieres[c].longueur.toFixed(1)}]`).join(', ') + '],');
}

if (fautes.length) {
  console.error(`\nÉCART ENTRE LA CARTE ET LES RÈGLES (${fautes.length}) :\n  ` + fautes.join('\n  ') +
    '\n\nSi la carte a été retouchée exprès : « node tools/carte.js --mesure », puis recopier les valeurs dans CARTE (js/economy.js) et revoir les sens signalés.');
  process.exit(1);
}
console.log(`\nCarte et règles accordées : ${ORDER.length} surfaces (à ${fr(TOL_SURFACE, 2)} arpent près), ${CARTE.frontieres.length} frontières ` +
  `(à ${fr(TOL_FRONTIERE)} unité près), ${CARTE.ecoulement.length} arêtes d'écoulement, aucune boucle.`);
