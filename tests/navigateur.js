// Joue réellement au jeu dans un navigateur sans écran, en 3D et sans 3D, sur ordinateur et téléphone.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/navigateur.js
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
const CAS = [
  { nom: 'ordinateur, partie neuve', w: 1000, h: 640, q: 1 },
  { nom: 'ordinateur, partie avancée', w: 1000, h: 640, q: 2, partie: PARTIE },
  { nom: 'téléphone, partie avancée', w: 390, h: 780, q: 0, partie: PARTIE, tel: true },
  { nom: 'sans 3D', w: 1000, h: 640, partie: PARTIE, plat: true }
];
const verifie = (ok, t) => { if (!ok) throw new Error(t); };

(async () => {
  await new Promise(f => serveur.listen(0, f));
  const url = 'http://localhost:' + serveur.address().port;
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let rate = 0;
  for (const c of CAS) {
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
        verifie(avant.total >= c.partie.total && avant.unl.length === 3, 'la partie enregistrée est perdue');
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
