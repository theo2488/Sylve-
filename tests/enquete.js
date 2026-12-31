// L'invitation à donner son avis (js/jeu/enquete.js) : sans adresse, au passage au niveau 3, chez un joueur déjà au niveau 3, ses trois réponses, ses liens.
// Aucune adresse réelle n'est ouverte : js/config.js est remplacé, et le site du questionnaire est simulé.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/enquete.js   (CAPTURES=dossier : garde des images)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.join(__dirname, '..'), CAPT = process.env.CAPTURES || '', verifie = (ok, t) => { if (!ok) throw new Error(t); };
let rate = 0; const cas = async (nom, f) => { try { await f(); console.log('réussi : ' + nom); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };
const W = require('../tools/domaine.js'), E = window.SYLVE_ECO, AVIS = 'https://avis.exemple.test/questionnaire';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => { const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let nav, url; const domaine3 = (() => { const { A } = W.domaineSeul('trad', W.HERITAGES['Très bon'], 6, { mode: 'exigeant' }); return { h: A.h, mem: A.mem, dom: A.dom }; })();
// Un navigateur neuf, une partie au niveau demandé. o : { adresse, niv, w, h, stockage : false pour refuser d'écrire la réponse }
async function contexte(o) {
  const c = await nav.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 } }), dom = JSON.parse(JSON.stringify(domaine3.dom)); if (o.niv) { dom.niv = o.niv; dom.viv = 500; dom.plein = 9; }
  c.recu = []; await c.route(/supabase\.co|three\.min\.js|OrbitControls/, r => r.abort());
  await c.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.SYLVE_CONFIG = ' + JSON.stringify({ supabaseUrl: '', supabaseAnonKey: '', enquete: o.adresse }) }));
  await c.route(/avis\.exemple\.test/, r => { c.recu.push({ url: r.request().url(), ref: r.request().headers().referer || '', corps: r.request().postData() }); r.fulfill({ contentType: 'text/html', body: '<title>avis</title>' }); });
  await c.addInitScript(([p, stockage]) => {
    if (location.hostname !== 'localhost') return;
    if (stockage === false) { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sylve-enquete') throw new Error('refusé'); return f.call(this, k, v); }; }
    if (localStorage.getItem('sylve-save-v1')) return;
    localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); localStorage.setItem('sylve-save-v1', JSON.stringify(Object.assign(p, { t: Date.now() })));
  }, [{ v: 5, seve: 9e6, rec: 3e6, total: 6e8, life: 1e9, bought: { trefle: 20, sauge: 15 }, unl: Object.keys(dom.mil), humus: 50, humusAll: 900, runs: 2, mode: 'exigeant', agr: { t: 9000, cyc: 100, accueil: 1, h: domaine3.h, h0: 0, mem: domaine3.mem, dom } }, o.stockage]);
  c.err = []; return c;
}
async function page(c) { const pg = await c.newPage(); pg.setDefaultTimeout(30000); pg.on('pageerror', e => c.err.push(e.message)); await pg.goto(url + '/?q=0'); await pret(pg); return pg; }
const pret = pg => pg.waitForFunction(() => document.getElementById('load').hidden);
// Tout de suite au calme : les messages du démarrage sont retirés, le délai d'arrivée et le repos après un geste sont passés.
const calme = pg => pg.evaluate(() => { toastFile.length = 0; $('toast').classList.remove('on'); G.pest = null; enqDes = 0; enqGeste = -1e6; });
const ouverte = pg => pg.evaluate(() => enqEl.open), etat = pg => pg.evaluate(() => localStorage.getItem('sylve-enquete'));
// L'invitation doit venir, ou ne pas venir, malgré un calme répété.
async function vient(pg) { for (let i = 0; i < 20; i++) { if (await ouverte(pg)) return true; await calme(pg); await pg.waitForTimeout(300); } return ouverte(pg); }
async function jamais(pg) { for (let i = 0; i < 8; i++) { await calme(pg); await pg.waitForTimeout(300); if (await ouverte(pg)) return false; } return true; }
const image = async (pg, nom) => { if (CAPT) await pg.screenshot({ path: path.join(CAPT, nom + '.png') }); };
const liens = pg => pg.evaluate(() => { domUiOuvrir(true, 'hameau'); const lu = r => [...r.querySelectorAll('[data-enq]')].map(a => [a.href, a.target, a.rel]), h = lu(domUiEl); domUiOuvrir(false); acctOpen(true); const c = lu(acct); acctOpen(false); return { h, c }; });

(async () => {
  await new Promise(f => serveur.listen(0, f)); url = 'http://localhost:' + serveur.address().port; nav = await chromium.launch();
  await cas('sans adresse valide, rien nulle part', async () => {
    for (const adresse of ['', 'http://avis.exemple.test/', undefined]) {
      const c = await contexte({ adresse }), pg = await page(c); verifie(await jamais(pg), 'invitation affichée : ' + adresse); const L = await liens(pg); verifie(!L.h.length && !L.c.length, 'lien affiché : ' + adresse); verifie(await etat(pg) === null, 'état écrit');
      if (adresse === '') verifie(await pg.evaluate(() => ['', '  ', 'x', 'javascript:alert(1)', 'http://a.fr', 'https:a.fr', 'https://', 'https://local', 'https://a b.fr', 'https://moi:mdp@a.fr', '//a.fr', null, 4, {}].every(v => enqAdresse(v) === '') && enqAdresse(' https://a.fr/x?y=1 ') === 'https://a.fr/x?y=1'), 'contrôle de l’adresse');
      verifie(!c.err.length, c.err.join(' | ')); await c.close();
    }
  });
  await cas('« bientot » : la bulle « Patientez », une fois, puis la vraie invitation quand l’adresse arrive', async () => {
    for (const [w, h] of [[390, 780], [640, 360]]) {
      const o = { adresse: 'bientot', w, h }, c = await contexte(o), pg = await page(c); verifie(await vient(pg), 'jamais venue'); await image(pg, `patientez-${w}`);
      const r = await pg.evaluate(() => { const v = x => $(x).getClientRects().length > 0, d = enqEl.getBoundingClientRect(); return { b: v('enqBulle') && /Patientez/.test($('enqBulle').textContent), go: v('enqGo'), non: v('enqNon'), note: v('enqNote'), t: $('enqTard').textContent, haut: enqEl.scrollHeight - enqEl.clientHeight, dedans: d.top >= 0 && d.bottom <= innerHeight, liens: document.querySelectorAll('[data-enq][href]').length }; });
      verifie(r.b && !r.go && !r.non && !r.note && r.t === 'Compris' && r.haut <= 1 && r.dedans && !r.liens, JSON.stringify(r)); await pg.click('#enqTard'); verifie(await etat(pg) === 'attente' && await jamais(pg), 'revient'); verifie(!(await liens(pg)).h.length && await pg.evaluate(() => /patientez/.test(enqLien())), 'panneau');
      await c.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.SYLVE_CONFIG = ' + JSON.stringify({ enquete: AVIS }) })); await pg.reload(); await pret(pg); verifie(await vient(pg) && await pg.evaluate(() => $('enqBulle').hidden && $('enqGo').getClientRects().length > 0), 'la vraie invitation ne vient pas'); verifie(!c.err.length, c.err.join(' | ')); await c.close();
    }
  });
  await cas('passage au niveau 3 : après le message, Échap vaut « Plus tard », une seule relance', async () => {
    const c = await contexte({ adresse: AVIS, niv: 2 }), pg = await page(c); verifie(await jamais(pg), 'invitation avant le niveau 3');
    await pg.evaluate(() => domUiOuvrir(true, 'hameau')); await pg.click('[data-f="dec:monter"]'); await pg.click('[data-f="appliquer"]'); verifie(await pg.evaluate(() => G.agr.dom.niv === 3 && !$('domFait').hidden), 'le niveau 3 n’est pas atteint');
    const t = Date.now(); while (Date.now() - t < 60000 && !await ouverte(pg)) { verifie(!await pg.evaluate(() => enqEl.open && !$('domFait').hidden), 'par-dessus le message du niveau'); await pg.waitForTimeout(150); }
    verifie(await ouverte(pg), 'l’invitation ne vient pas'); verifie(Date.now() - t > 9000, 'trop tôt'); verifie(await pg.evaluate(() => document.activeElement.id === 'enqN'), 'focus à l’ouverture'); await image(pg, 'ordinateur-panneau');
    const avant = await pg.evaluate(() => enqCle); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); verifie(!await ouverte(pg) && await pg.evaluate(() => domUiOuvert()), 'Échap ferme l’invitation seule');
    verifie(await pg.evaluate(k => domUiEl.contains(document.activeElement) && (!k || document.activeElement.dataset.f === k), avant), 'focus rendu'); verifie(/^tard:\d+$/.test(await etat(pg)), 'état : ' + await etat(pg));
    await pg.evaluate(() => domUiOuvrir(false)); verifie(await jamais(pg), 'relance trop tôt');
    await pg.reload(); await pret(pg); verifie(await jamais(pg), 'relance après un simple rechargement');
    await pg.evaluate(() => { G.agr.h += 900; }); verifie(await vient(pg), 'pas de relance après une saison'); await pg.click('#enqTard'); verifie(await etat(pg) === 'fini', 'seconde fois');
    await pg.evaluate(() => { G.agr.h += 1800; }); verifie(await jamais(pg), 'troisième invitation'); const L = await liens(pg); verifie(L.h.length === 1 && L.c.length === 1, 'liens gardés');
    await pg.evaluate(() => saveLocal()); verifie(!/enquete|tard:/.test(await pg.evaluate(() => localStorage.getItem('sylve-save-v1'))), 'trace dans la sauvegarde'); verifie(!c.recu.length, 'le site a été appelé sans clic'); verifie(!c.err.length, c.err.join(' | ')); await c.close();
  });
  await cas('déjà au niveau 3 : à un moment calme, puis à la prochaine visite', async () => {
    const c = await contexte({ adresse: AVIS }), pg = await page(c), t = Date.now(); await pg.waitForTimeout(8000); verifie(!await ouverte(pg), 'dès l’arrivée');
    await pg.evaluate(() => document.body.classList.add('cine')); verifie(await jamais(pg), 'pendant une cinématique'); await pg.evaluate(() => document.body.classList.remove('cine'));
    await pg.evaluate(() => { enqDes = 0; enqGeste = -1e6; toast('Un message', 'à lire', 'Compris', null); }); await pg.waitForTimeout(1200); verifie(!await ouverte(pg), 'par-dessus un message');
    // le geste est daté avant de fermer le message : sur une machine lente, l'invitation profitait de l'instant entre les deux
    await pg.evaluate(() => { enqGeste = performance.now() + 6e4; }); await calme(pg); await pg.evaluate(() => { enqGeste = performance.now(); }); await pg.waitForTimeout(1200); verifie(!await ouverte(pg), 'juste après un geste'); verifie(await vient(pg), 'jamais venue'); await image(pg, 'ordinateur');
    await pg.close(); const p2 = await page(c); verifie(await vient(p2), 'pas de relance à la visite suivante'); await p2.keyboard.press('Tab'); verifie(await p2.evaluate(() => document.activeElement.id === 'enqGo'), 'ordre du clavier'); await p2.click('#enqNon'); verifie(await etat(p2) === 'non', 'état');
    await p2.close(); const p3 = await page(c); verifie(await jamais(p3), 'revient après « Non merci »'); verifie(!c.err.length, c.err.join(' | ')); await c.close();
  });
  await cas('le lien : nouvel onglet, adresse nue, plus jamais ensuite', async () => {
    const c = await contexte({ adresse: AVIS }), pg = await page(c); verifie(await vient(pg), 'jamais venue');
    await pg.keyboard.press('Tab'); const [p2] = await Promise.all([c.waitForEvent('page'), pg.keyboard.press('Enter')]); await p2.waitForLoadState();
    verifie(p2.url() === AVIS && c.recu.length === 1 && c.recu[0].url === AVIS && !c.recu[0].ref && !c.recu[0].corps, JSON.stringify(c.recu)); verifie(await p2.evaluate(() => window.opener === null), 'opener'); await p2.close();
    await pg.waitForFunction(() => !enqEl.open); verifie(await etat(pg) === 'fait' && pg.url().startsWith(url), 'état'); await pg.evaluate(() => { G.agr.h += 1800; }); verifie(await jamais(pg), 'revient après le lien');
    const L = await liens(pg); for (const x of [L.h, L.c]) verifie(x.length === 1 && x[0][0] === AVIS && x[0][1] === '_blank' && x[0][2] === 'noopener noreferrer', JSON.stringify(L)); await c.close();
    // depuis le panneau, avant toute invitation : elle ne vient plus
    const d = await contexte({ adresse: AVIS }), q = await page(d); await q.evaluate(() => domUiOuvrir(true, 'hameau')); const [q2] = await Promise.all([d.waitForEvent('page'), q.click('#domaine [data-enq]')]); await q2.close(); verifie(await etat(q) === 'fait' && await jamais(q), 'après le lien du panneau'); await d.close();
  });
  await cas('réponse impossible à retenir : rien n’est proposé, le lien reste', async () => { const c = await contexte({ adresse: AVIS, stockage: false }), pg = await page(c); verifie(await jamais(pg), 'invitation affichée'); verifie((await liens(pg)).h.length === 1, 'lien'); verifie(!c.err.length, c.err.join(' | ')); await c.close(); });
  for (const [nom, w, h] of [['ordinateur', 1280, 800], ['téléphone', 390, 780], ['petit paysage', 640, 360]]) await cas('mise en page : ' + nom, async () => {
    const c = await contexte({ adresse: AVIS, w, h }), pg = await page(c); verifie(await vient(pg), 'jamais venue'); if (w < 1000) await image(pg, w === 390 ? 'telephone' : 'petit-paysage');
    const r = await pg.evaluate(() => { const d = enqEl.getBoundingClientRect(), T = [...enqEl.querySelectorAll('h2,p,b,.go,#enqSite')].map(x => parseFloat(getComputedStyle(x).fontSize)), B = [...enqEl.querySelectorAll('.go')].map(x => x.getBoundingClientRect()); return { d: [d.left, d.top, d.right, d.bottom], larg: enqEl.scrollWidth <= enqEl.clientWidth, haut: enqEl.scrollHeight - enqEl.clientHeight, texte: Math.min(...T), bouton: Math.min(...B.map(b => b.height)), bas: Math.max(...B.map(b => b.bottom)) }; });
    verifie(r.d[0] >= 0 && r.d[1] >= 0 && r.d[2] <= w && r.d[3] <= h && r.larg && r.texte >= 13 && r.bouton >= 44 && r.haut <= 1 && r.bas <= h, JSON.stringify(r));
    await pg.click('#enqTard'); await pg.evaluate(() => { domUiOuvrir(true, 'hameau'); domUiEl.querySelector('[data-enq]').scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(500); await image(pg, `lien-hameau-${w}`); verifie(await pg.evaluate(() => domUiEl.querySelector('[data-enq]').getBoundingClientRect().height) >= 44, 'hauteur du lien');
    await pg.evaluate(() => { acctOpen(true); acct.querySelector('[data-enq]').scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(500); await image(pg, `lien-compte-${w}`); verifie(!c.err.length, c.err.join(' | ')); await c.close();
  });
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
