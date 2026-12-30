// Vérifie le dépôt sans navigateur : syntaxe, fichiers appelés par les pages, scripts oubliés, identifiants, noms en double,
// point d'envoi unique de l'aspect des milieux, secrets.
// Usage : node tools/verifier.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const racine = path.join(__dirname, '..'), lire = f => fs.readFileSync(path.join(racine, f), 'utf8');
const erreurs = [], ko = t => erreurs.push(t);
const liste = d => fs.readdirSync(path.join(racine, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? liste(d + '/' + e.name) : [d + '/' + e.name]);

// 1. syntaxe de tous les scripts, sous-dossiers compris
const scripts = ['js', 'tools', 'tests', 'essais'].flatMap(liste).filter(f => f.endsWith('.js'));
for (const f of scripts) { try { execFileSync(process.execPath, ['--check', path.join(racine, f)], { stdio: 'pipe' }); } catch (e) { ko('Syntaxe : ' + f + '\n' + e.stderr); } }

// 2. chaque fichier appelé par une page existe ; chaque script du jeu est appelé par index.html
const pages = ['index.html', 'confidentialite.html', 'essais/flore.html', 'essais/effets.html', 'essais/etats.html', 'essais/pratiques.html', 'essais/pratiques-eau.html', 'essais/hameau.html', 'essais/mythes-b.html'];
const appels = p => [...lire(p).matchAll(/(?:src|href)="([^"#?:]+\.(?:js|css|html|woff2))"/g)].map(m => path.posix.join(path.posix.dirname(p), m[1]));
for (const p of pages) for (const f of appels(p)) if (!fs.existsSync(path.join(racine, f))) ko(p + ' appelle un fichier absent : ' + f);
const jeu = appels('index.html');
for (const f of liste('js')) if (!jeu.includes(f)) ko('Script jamais chargé par index.html : ' + f);
for (const m of lire('css/polices.css').matchAll(/url\(([^)]+)\)/g)) if (!fs.existsSync(path.join(racine, 'css', m[1]))) ko('Police absente : ' + m[1]);
if (new Set(jeu).size !== jeu.length) ko('Un fichier est chargé deux fois par index.html');

// 3. les éléments cherchés par le jeu existent dans la page, sans doublon
const html = lire('index.html'), code = liste('js/jeu').map(lire).join('\n');
const ids = [...html.matchAll(/\sid="([\w-]+)"/g)].map(m => m[1]);
ids.forEach((id, i) => { if (ids.indexOf(id) !== i) ko('Identifiant en double : ' + id); });
for (const m of code.matchAll(/\$\('([\w-]+)'\)/g)) if (!ids.includes(m[1]) && !code.includes('id="' + m[1] + '"')) ko('Élément introuvable dans la page : ' + m[1]);

// 4. aucun nom global défini dans deux fichiers du jeu (ils partagent la même portée)
const noms = {};
for (const f of liste('js/jeu')) for (const m of lire(f).matchAll(/^(?:async )?(?:function|let|const) ([\w$]+)/gm)) { if (noms[m[1]]) ko(`Nom défini deux fois : ${m[1]} (${noms[m[1]]} et ${f})`); noms[m[1]] = f; }

// 4 bis. un seul point d'envoi de l'aspect des milieux vers le moteur : usureEnvoi() dans js/jeu/aleas.js (SylveScene.usure remplace tout
// l'état d'un milieu : deux appelants s'effaceraient l'un l'autre)
const envois = liste('js/jeu').flatMap(f => [...lire(f).matchAll(/scene3\(\s*['"]usure['"]|SylveScene\s*\.\s*usure\s*\(|SylveScene\s*\[\s*['"]usure['"]\s*\]/g)].map(() => f));
if (envois.length !== 1 || envois[0] !== 'js/jeu/aleas.js') ko('Aspect des milieux : un seul appel à usure est attendu, dans usureEnvoi() (js/jeu/aleas.js) ; trouvé : ' + (envois.join(', ') || 'aucun'));

// 5. seule la clé publique (rôle « anon ») peut être dans le dépôt
for (const f of scripts.filter(f => f !== 'tools/verifier.js')) for (const m of lire(f).matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) if (JSON.parse(Buffer.from(m[1], 'base64url')).role !== 'anon') ko('Clé secrète dans ' + f);

if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
console.log(`${scripts.length} scripts, ${pages.length} pages, ${ids.length} identifiants : tout est en ordre.`);
