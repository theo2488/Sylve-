// Joue un essai avec le foncier ouvert (ouvrages, parcelles, actions), donc aussi la version 2 du domaine, sans toucher aux interrupteurs du jeu (FONCIER.ouvert et
// DOMAINE.version, js/economy.js). Même principe que tests/version2.js, dont il se sert.
//   node -r ./tests/foncier-ouvert.js tests/guide.js      un essai existant, foncier ouvert : la page servie et les règles lues par l'essai changent ensemble
//   node tests/foncier-ouvert.js [port = 8003]            sert le jeu, foncier ouvert, sur cet ordinateur, pour l'essayer à la main
// Réservé aux essais : rien de ceci n'est dans le site. Le joueur garde ce qui est écrit dans js/economy.js.
'use strict';
const fs = require('fs'), path = require('path'), regles = path.join(__dirname, '..', 'js', 'economy.js'), lire = fs.readFileSync;
const ouvrir = t => { if (!/ouvert: [01],/.test(t)) throw new Error('interrupteur FONCIER.ouvert introuvable dans js/economy.js'); return t.replace(/ouvert: [01],/, 'ouvert: 1,'); };
// version2.js lit les règles par fs.readFileSync pour la page, et par _compile pour l'essai : les deux passent ici d'abord.
fs.readFileSync = function (p, ...a) { const t = lire.call(fs, p, ...a); return path.resolve(String(p)) === regles && typeof t === 'string' ? ouvrir(t) : t; };
const compile = module.constructor.prototype._compile;
module.constructor.prototype._compile = function (code, f) { return compile.call(this, f === regles && /ouvert: 0,/.test(code) ? ouvrir(code) : code, f); };
require('./version2.js'); process.env.FONCIER = '1';

if (require.main === module) {
  const http = require('http'), racine = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }, port = +process.argv[2] || 8003;
  http.createServer((q, r) => {
    const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(p).pipe(r);
  }).listen(port, '127.0.0.1', () => console.log(`Sylve, foncier ouvert : http://localhost:${port}`));
}
