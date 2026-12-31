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
const pages = ['index.html', 'confidentialite.html', 'essais/flore.html', 'essais/effets.html', 'essais/etats.html', 'essais/pratiques.html', 'essais/pratiques-eau.html', 'essais/pratiques-bois.html', 'essais/hameau.html', 'essais/ouvrages.html', 'essais/mythes.html', 'essais/mythes-b.html'];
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

// 4 ter. mobilités des animaux : fichier chargé juste après js/data.js, une fiche par animal, trajets entre voisins de la carte seulement,
// jamais pendant une saison « absent », un motif pour chaque saison qui n'est pas « actif », un lien pour chaque fait affiché
{
  if (jeu.indexOf('js/data-mobilite.js') !== jeu.indexOf('js/data.js') + 1) ko('js/data-mobilite.js doit suivre js/data.js dans index.html');
  const w = { window: {} }; w.window.window = w.window; for (const f of ['js/data.js', 'js/data-mobilite.js', 'js/economy.js']) require('vm').runInNewContext(lire(f), w, { filename: f });
  const S = w.window.SYLVE, F = w.window.SYLVE_ECO.CARTE.frontieres, M = S.mobilite, voisins = (a, b) => F.some(x => x[0] === a && x[1] === b || x[0] === b && x[1] === a);
  for (const a of S.animaux) if (!M[a.id]) ko('Mobilité absente : ' + a.id);
  for (const id in M) {
    const m = M[id]; if (!S.animaux.some(a => a.id === id)) ko('Mobilité d’un animal inconnu : ' + id);
    for (const t of m.trajets) { if (!voisins(t.de, t.vers)) ko(`Mobilité de ${id} : ${t.de} et ${t.vers} ne se touchent pas`); for (const s of t.saison) if (m.presence[s] === 'absent') ko(`Mobilité de ${id} : trajet pendant une saison où il est absent (${s})`); }
    for (const s of [0, 1, 2, 3]) if (m.presence[s] !== 'actif' && !m.raison[s]) ko(`Mobilité de ${id} : motif absent pour la saison ${s}`);
    for (const f of m.faits) if (f.relu !== 'non' && !/^https:\/\//.test(f.lien)) ko(`Mobilité de ${id} : fait affiché sans lien`);
  }
}

// 5. seule la clé publique (rôle « anon ») peut être dans le dépôt
for (const f of scripts.filter(f => f !== 'tools/verifier.js')) for (const m of lire(f).matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) if (JSON.parse(Buffer.from(m[1], 'base64url')).role !== 'anon') ko('Clé secrète dans ' + f);

if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
console.log(`${scripts.length} scripts, ${pages.length} pages, ${ids.length} identifiants : tout est en ordre.`);
