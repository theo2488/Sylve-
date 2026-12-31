// La partie d'essai (?essai=1) : la mise à jour ouverte, la vraie partie intacte, rien d'envoyé. Sans le paramètre, rien n'existe.
// Usage : PLAYWRIGHT=/chemin/de/playwright node tests/essai.js   (CAPTURES=dossier garde des images)
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('fs'), http = require('http'), path = require('path'), RACINE = path.join(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }, verifie = (x, m) => { if (!x) throw new Error(m); };
const serveur = http.createServer((q, r) => { const p = path.join(RACINE, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!p.startsWith(RACINE) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(f => serveur.listen(0, f)); const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), url = 'http://localhost:' + serveur.address().port + '/'; let code = 0;
  for (const tel of [true, false]) try {
    const ctx = await nav.newContext({ viewport: tel ? { width: 390, height: 780 } : { width: 1280, height: 800 }, isMobile: tel, hasTouch: tel }), pg = await ctx.newPage(), err = [], reseau = []; pg.setDefaultTimeout(90000);
    pg.on('pageerror', e => err.push(e.message)); pg.on('request', r => { if (/supabase/.test(r.url())) reseau.push(r.url()); }); await pg.route(/supabase/, r => r.abort()); const pret = () => pg.waitForFunction(() => document.getElementById('load').hidden), fait = k => pg.evaluate(k => { if (!$('essaiEcran').open) $('essaiBtn').click(); document.querySelector(`[data-essai="${k}"]`).click(); return $('essaiDit').textContent; }, k);
    await pg.goto(url + '?q=0'); await pret(); verifie(await pg.evaluate(() => !window.SYLVE_ESSAI && !document.getElementById('essaiBtn') && ECO.DOMAINE.version === 1 && !ECO.FONCIER.ouvert), 'ouvert sans le paramètre');
    const vraie = await pg.evaluate(() => { localStorage.setItem('sylve-tuto', 'done'); G.seve = 777; saveLocal(); noSave = true; return localStorage.getItem('sylve-save-v1'); }); reseau.length = 0;
    await pg.goto(url + '?essai=1&q=0&debug'); await pret(); verifie(await pg.evaluate(() => foncOn() && ECO.DOMAINE.version === 2 && !cloudOn && G.seve !== 777), 'la mise à jour n’est pas ouverte, ou la vraie partie est lue');
    await Promise.all([pg.waitForNavigation(), pg.evaluate(() => { $('essaiBtn').click(); document.querySelector('[data-essai=village]').click(); })]); await pret();
    const v = await pg.evaluate(() => ({ niv: domD() && domD().niv, j: ECO.foncierDispo(domD()), n: G.unl.length, vis: foncVisible() })); verifie(v.niv === 3 && v.j >= 20 && v.n === 9 && v.vis, JSON.stringify(v));
    verifie(/20 jetons/.test(await fait('jetons')) && await pg.evaluate(() => ECO.foncierDispo(domD())) >= v.j + 20, 'jetons'); if (process.env.CAPTURES) await pg.screenshot({ path: path.join(process.env.CAPTURES, `essai-${tel ? 'telephone' : 'ordinateur'}.png`) });
    verifie(/Niveau 4/.test(await fait('niveau')), 'niveau'); await fait('seve'); verifie(/année/.test(await fait('annee')), 'année'); await pg.evaluate(() => { $('essaiEcran').close(); saveLocal(); });
    const deb = await pg.evaluate(() => ({ w: document.documentElement.scrollWidth <= innerWidth + 1, h: $('essaiBtn').getBoundingClientRect().height })); verifie(deb.w && deb.h >= 43.5, JSON.stringify(deb));
    await pg.reload(); await pret(); verifie(await pg.evaluate(() => domD().niv === 4), 'la partie d’essai n’est pas gardée');
    verifie(!reseau.length, 'envoyé : ' + reseau[0]); await pg.goto(url + '?q=0'); await pg.waitForFunction(() => document.getElementById('load').hidden); const apres = await pg.evaluate(() => ({ s: Math.round(G.seve), v: ECO.DOMAINE.version, d: !!domD(), n: Object.keys(localStorage).filter(k => k.startsWith('essai:')).length })); verifie(JSON.parse(vraie).seve === 777 && apres.s < 5000 && apres.v === 1 && !apres.d && apres.n > 0, 'la vraie partie a changé : ' + JSON.stringify(apres));
    verifie(!err.length, err[0]); console.log('réussi : partie d’essai, ' + (tel ? 'téléphone' : 'ordinateur')); await ctx.close();
  } catch (e) { code = 1; console.log('ÉCHEC  : partie d’essai, ' + (tel ? 'téléphone' : 'ordinateur') + ' : ' + e.message.split('\n')[0]); }
  await nav.close(); serveur.close(); process.exit(code);
})();
