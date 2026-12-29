// Joue réellement au jeu dans un navigateur sans écran, en 3D et sans 3D, sur ordinateur et téléphone.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/navigateur.js [dossier du site]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const PARTIE = { v: 3, seve: 9e6, rec: 3e6, emerv: 500, total: 4e8, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9 }, unl: ['friche', 'prairie', 'mare'], humus: 3, humusAll: 3, runs: 1, nodes: [], mode: 'paisible' };
// Neuf milieux, trois alertes à la fois (sortie naturaliste, ravageur, deux milieux basculés) : le cas qui passait sous la barre de navigation.
const ALERTES = { v: 3, seve: 9e6, rec: 5e9, emerv: 900, total: 6e8, time: 100, bought: { aubepine: 40, trefle: 6 }, humus: 0, humusAll: 0, runs: 0, nodes: [], mode: 'equilibre',
  unl: ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'], deg: { bocage: { left: null }, foret: { left: null } }, pest: { id: 'aubepine', left: 200 } };
const CAS = [
  { nom: 'ordinateur, partie neuve', w: 1000, h: 640, q: 1 },
  { nom: 'ordinateur, partie avancée', w: 1000, h: 640, q: 2, partie: PARTIE },
  { nom: 'téléphone, partie avancée', w: 390, h: 780, q: 0, partie: PARTIE, tel: true },
  { nom: 'sans 3D', w: 1000, h: 640, partie: PARTIE, plat: true },
  { nom: 'fenêtre zoomée à 200 % (640 × 360) : alertes, restauration, Renouveau', w: 640, h: 360, partie: ALERTES, plat: true, alertes: true }
];
const verifie = (ok, t) => { if (!ok) throw new Error(t); };
const SEULS = process.env.CAS ? new RegExp(process.env.CAS, 'i') : null; // pour ne jouer que certains cas : CAS=zoom node tests/navigateur.js

(async () => {
  await new Promise(f => serveur.listen(0, f));
  const url = 'http://localhost:' + serveur.address().port;
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let rate = 0;
  for (const c of CAS) {
    if (SEULS && !SEULS.test(c.nom)) continue;
    const ctx = await nav.newContext({ viewport: { width: c.w, height: c.h }, isMobile: !!c.tel, hasTouch: !!c.tel }), pg = await ctx.newPage(), err = [];
    pg.setDefaultTimeout(120000);
    pg.on('pageerror', e => err.push(e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
    pg.on('response', r => { if (r.status() === 404) err.push('404 ' + r.url()); });
    await pg.route(/supabase\.co/, r => r.abort()); // le test ne touche jamais à la vraie base
    if (c.plat) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
    try {
      await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); if (p && !localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, c.partie || null);
      await pg.goto(url + '/?q=' + (c.q || 0));
      await pg.waitForFunction(() => document.getElementById('load').hidden);
      const clic = s => pg.evaluate(s => document.querySelector(s).click(), s), sauve = () => pg.evaluate(() => { dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('sylve-save-v1')); });
      if (!c.plat) verifie(await pg.evaluate(() => !!SylveGfx.debug.monde() && !document.body.classList.contains('flat')), 'la 3D ne démarre pas');
      if (!c.plat) verifie(await pg.evaluate(() => { const l = SylveGfx.debug.lots(); return l.flore && l.faune && l.effets && !Object.values(l.secours).some(Boolean); }), 'un module 3D est tombé sur son remplaçant');
      const avant = await sauve();
      if (c.partie) {
        verifie(avant.total >= c.partie.total && avant.unl.length === c.partie.unl.length, 'la partie enregistrée est perdue');
        await clic('#shopList .buy:not([disabled])');
        const n = s => Object.values(s.bought).reduce((a, b) => a + b, 0);
        verifie(n(await sauve()) > n(avant), 'l’achat ne passe pas');
      }
      if (c.tel) { // glisser la carte du doigt la range, la cloche la ramène
        const cdp = await ctx.newCDPSession(pg), r = await pg.locator('#next').boundingBox(), x = r.x + 60, y = r.y + r.height - 14, t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
        await t('touchStart', [{ x, y }]); for (let i = 1; i <= 6; i++) await t('touchMove', [{ x: x + i * 40, y }]); await t('touchEnd', []);
        await pg.waitForFunction(() => document.getElementById('next').hidden, null, { timeout: 10000 });
        await clic('#rangeBtn'); verifie(!await pg.evaluate(() => document.getElementById('next').hidden), 'la carte rangée ne revient pas');
      }
      if (c.alertes) {
        await pg.waitForFunction(() => !document.getElementById('tipBtn').hidden && !document.getElementById('pestBtn').hidden);
        // chaque alerte, une fois le focus du clavier dessus, se trouve bien sous son propre centre : jamais sous la barre de navigation
        for (const id of ['encBtn', 'pestBtn', 'tipBtn']) {
          const sous = await pg.evaluate(id => { const e = document.getElementById(id); if (e.hidden) return ''; e.focus(); const r = e.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.contains(p) && r.height >= 44 ? '' : (p && (p.id || p.getAttribute('class') || p.tagName)) + ' (' + Math.round(r.height) + ' px de haut)'; }, id);
          verifie(!sous, `l’alerte ${id} n’est pas atteignable : sous son centre, ${sous}`);
        }
        // en visite, le bouton « ← Parcelle » reste dans l'écran, au-dessus de la barre de navigation
        await pg.evaluate(() => visit('bocage')); await pg.waitForFunction(() => SylveScene.current() === 'bocage' && !document.getElementById('trans').classList.contains('on'));
        // (le bandeau se cale sous le tableau de bord une fois sa hauteur remesurée : on lui laisse le temps d'arriver)
        const retour = await pg.waitForFunction(() => { const e = document.getElementById('back'), r = e.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.contains(p) && r.bottom <= innerHeight; }, null, { timeout: 10000 }).then(() => '', () =>
          pg.evaluate(() => { const e = document.getElementById('back'), r = e.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `bouton à ${Math.round(r.top)}–${Math.round(r.bottom)} px sur ${innerHeight}, sous son centre : ${p && (p.id || p.className)}`; }));
        verifie(!retour, 'en visite, le bouton « ← Parcelle » est recouvert ou hors de l’écran (' + retour + ')');
        await clic('#back'); await pg.waitForFunction(() => SylveScene.current() === 'ile' && !document.getElementById('trans').classList.contains('on'));
        // deux milieux basculés : un double-clic sur « Restaurer » ne paie qu'une fois
        const paye = await pg.evaluate(() => { const r0 = G.rec, prix = restoreCost(), b = document.getElementById('tipBtn'); b.click(); b.click(); return (r0 - G.rec) / prix; });
        verifie(Math.abs(paye - 1) < .01, 'un double-clic sur « Restaurer » a payé ' + paye.toFixed(2) + ' fois');
        // un double-clic sur « Faire un Renouveau » ne lance rien : la confirmation attend un geste séparé
        await clic('#t-arbre');
        const parti = await pg.evaluate(() => { const b = document.getElementById('renewBtn'); b.click(); b.click(); return !document.getElementById('renouv').hidden || b.dataset.etat !== 'attente'; });
        verifie(!parti, 'un double-clic sur « Faire un Renouveau » le lance, ou n’arme pas le bouton');
        await clic('#renewNon'); verifie(await pg.evaluate(() => document.getElementById('renewBtn').dataset.etat === 'repos'), '« Annuler » ne désarme pas le Renouveau');
        await clic('#t-parcelle');
      }
      for (const v of ['herbier', 'arbre', 'parcelle']) { await clic('#t-' + v); await pg.waitForFunction(v => document.getElementById('t-' + v).getAttribute('aria-current') === 'page', v); }
      await pg.waitForTimeout(1500);
      verifie((await sauve()).seve > 0, 'la sève ne monte pas');
      if (c.partie) { await pg.reload(); await pg.waitForFunction(() => document.getElementById('load').hidden); verifie((await sauve()).total >= c.partie.total, 'la partie est perdue au rechargement'); }
      verifie(!err.length, [...new Set(err)].join(' | '));
      console.log('réussi : ' + c.nom);
    } catch (e) { rate++; console.error('ÉCHEC  : ' + c.nom + ' : ' + e.message + (err.length ? ' | ' + [...new Set(err)].join(' | ') : '')); }
    await ctx.close();
  }
  await nav.close(); serveur.close();
  process.exit(rate ? 1 : 0);
})();
