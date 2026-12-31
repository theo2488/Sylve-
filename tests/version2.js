// Joue un essai avec les règles de la version 2 du domaine (neuf territoires, niveaux 4 à 6) sans toucher à l'interrupteur du jeu (DOMAINE.version, js/economy.js).
//   node -r ./tests/version2.js tests/guide.js      un essai existant, en version 2 : la page servie et les règles lues par l'essai changent ensemble
//   node tests/version2.js [port = 8002]            sert le jeu en version 2 sur cet ordinateur, pour l'essayer à la main
// Réservé aux essais : rien de ceci n'est dans le site. Le joueur garde la version écrite dans js/economy.js.
'use strict';
const fs = require('fs'), path = require('path'), { Readable } = require('stream'), regles = path.join(__dirname, '..', 'js', 'economy.js');
const enV2 = t => { if (!/version: [12],/.test(t)) throw new Error('interrupteur introuvable dans js/economy.js'); return t.replace(/version: [12],/, 'version: 2,'); };
const lire = fs.createReadStream;
fs.createReadStream = function (p, ...a) { return path.resolve(String(p)) === regles ? Readable.from([enV2(fs.readFileSync(regles, 'utf8'))]) : lire.call(fs, p, ...a); };
const compile = module.constructor.prototype._compile;
module.constructor.prototype._compile = function (code, f) { return compile.call(this, f === regles ? enV2(code) : code, f); };
process.env.DOMAINE = '2'; // un essai peut le lire pour adapter ce qu'il attend

if (require.main === module) {
  const http = require('http'), racine = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }, port = +process.argv[2] || 8002;
  http.createServer((q, r) => {
    const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(p).pipe(r);
  }).listen(port, '127.0.0.1', () => console.log(`Sylve, version 2 du domaine : http://localhost:${port}`));
}
