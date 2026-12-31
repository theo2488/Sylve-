#!/usr/bin/env node
// Sylve : à quelle heure de jeu chaque palier du classement est-il atteint ? (PALIERS, js/jeu/arbres.js)
//   node tools/paliers.js [parties = 2] [heures = 100]
'use strict';
const fs = require('fs'), path = require('path'), P = require('./parties.js');
const src = fs.readFileSync(path.join(__dirname, '../js/jeu/arbres.js'), 'utf8'), PALIERS = Function('return ' + src.match(/const PALIERS = (\[[\s\S]*?\]);/)[1])();
const N = +process.argv[2] || 2, H = +process.argv[3] || 100, QUI = ['pauses', 'marathon', 'regulier', 'assidu'], L = {};
const med = a => a.sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)], h = x => x == null ? '?' : x < 1 ? Math.max(1, Math.round(x * 60)) + ' min' : (x < 10 ? x.toFixed(1).replace('.', ',') : Math.round(x)) + ' h';
for (const k of QUI) {
  const R = []; for (let i = 0; i < N; i++) {
    const t = PALIERS.map(() => null), pts = []; let n = 1, der = 0;
    P.partie(Object.assign({}, P.PROFILS_DOMAINE[k].p, { suite: .25, domaine: 'trad' }), 500 + i * 7919, { continuer: true, max: H * 3600, suivi: (S, G) => { const s = S.life + G.total; while (n < PALIERS.length && s >= PALIERS[n][1]) t[n++] = S.t / 3600; if (S.t - der > 1800) { der = S.t; pts.push([S.t / 3600, s]); } } });
    const b = pts[pts.length - 1], a = pts[Math.floor(pts.length * .6)], e = Math.log(b[1] / a[1]) / Math.log(b[0] / a[0]); // pente sur les derniers 40 %
    R.push(t.map((x, j) => x != null || !j ? { x: x || 0 } : { x: b[0] * Math.pow(PALIERS[j][1] / b[1], 1 / e), p: 1 }));
  }
  L[k] = PALIERS.map((_, j) => { const v = R.map(r => r[j]); return (v.some(o => o.p) ? '~' : '') + h(med(v.map(o => o.x))); });
}
const g = x => x >= 1e15 ? x / 1e15 + ' Brd' : x >= 1e12 ? x / 1e12 + ' Bn' : x >= 1e9 ? x / 1e9 + ' Md' : x >= 1e6 ? x / 1e6 + ' M' : x >= 1e4 ? x / 1e3 + ' k' : String(x);
PALIERS.forEach((p, j) => console.log(`| ${p[0]} | ${g(p[1]).replace('.', ',')} | ${QUI.map(k => j ? L[k][j] : 'départ').join(' | ')} |`));
