// Joue un essai avec d'autres règles que celles du jeu livré, sans toucher aux interrupteurs (DOMAINE.version et FONCIER.ouvert, js/economy.js).
// Le jeu livré : domaine en version 2, foncier ouvert. Ici : version 2, foncier fermé. Tout fermé, comme avant le 1er janvier 2027 : tests/ferme.js ; tout ouvert, quoi que dise le fichier : tests/foncier-ouvert.js.
//   node -r ./tests/version2.js tests/guide.js      un essai existant : la page servie et les règles lues par l'essai changent ensemble
//   node tests/version2.js [port = 8002]            sert le jeu avec ces règles sur cet ordinateur, pour l'essayer à la main
// Réservé aux essais : rien de ceci n'est dans le site. DOMAINE et FONCIER (environnement) disent à l'essai à quoi s'attendre ; absents, c'est le jeu livré.
'use strict';
const fs = require('fs'), path = require('path'), { Readable } = require('stream'), regles = path.join(__dirname, '..', 'js', 'economy.js');
process.env.DOMAINE = process.env.DOMAINE || '2'; process.env.FONCIER = process.env.FONCIER || '0';
const regler = (t, version, ouvert) => {
  if (!/version: [12],/.test(t) || !/ouvert: [01],/.test(t)) throw new Error('interrupteurs introuvables dans js/economy.js');
  return t.replace(/version: [12],/, `version: ${version},`).replace(/ouvert: [01],/, `ouvert: ${ouvert},`);
};
const ici = t => regler(t, process.env.DOMAINE, process.env.FONCIER), lire = fs.createReadStream;
fs.createReadStream = function (p, ...a) { return path.resolve(String(p)) === regles ? Readable.from([ici(fs.readFileSync(regles, 'utf8'))]) : lire.call(fs, p, ...a); };
const compile = module.constructor.prototype._compile;
module.constructor.prototype._compile = function (code, f) { return compile.call(this, f === regles ? ici(code) : code, f); };

function servir(port, nom) {
  const http = require('http'), racine = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  http.createServer((q, r) => {
    const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(p).pipe(r);
  }).listen(port, '127.0.0.1', () => console.log(`Sylve, ${nom} : http://localhost:${port}`));
}
module.exports = { regler, servir };
if (require.main === module) servir(+process.argv[2] || 8002, 'version 2 du domaine, foncier fermé');
