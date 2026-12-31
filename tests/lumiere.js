// Le jeu est clair pour tous : même lumière et mêmes couleurs que l'appareil soit en thème clair ou sombre, et une cinématique nocturne rend bien le jour.
// Usage : PLAYWRIGHT=/chemin node tests/lumiere.js [dossier du site]   (CAPTURES=dossier : garde les images)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), CAPT = process.env.CAPTURES || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const PARTIE = { v: 5, seve: 9e6, rec: 3e6, emerv: 500, total: 6e8, time: 100, bought: { trefle: 20, sauge: 15, chene: 15, hetre: 15, roseau: 9, aubepine: 12 }, humus: 9, humusAll: 9, runs: 2, nodes: [], mode: 'paisible',
  unl: ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'] };
const TAILLES = { ordinateur: { w: 1000, h: 640, q: 1 }, telephone: { w: 390, h: 780, q: 0, tel: true } };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const verifie = (ok, t) => { if (!ok) throw new Error(t); }, ecart = (a, b) => Math.abs(a / b - 1);
let rate = 0; const cas = async (nom, f) => { try { const r = await f(); console.log('réussi : ' + nom + (r ? ` (${r})` : '')); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };

(async () => {
  await new Promise(f => serveur.listen(0, f));
  const url = 'http://localhost:' + serveur.address().port, nav = await chromium.launch({ args: ARGS }), outil = await nav.newPage();
  // luminance moyenne (0 à 255) d'une capture
  const luminance = png => outil.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let t = 0; for (let k = 0; k < d.length; k += 4) t += .2126 * d[k] + .7152 * d[k + 1] + .0722 * d[k + 2]; return t / d.length * 4; }, png.toString('base64'));
  const ouvrir = async (theme, o) => {
    const ctx = await nav.newContext({ viewport: { width: o.w, height: o.h }, isMobile: !!o.tel, hasTouch: !!o.tel, colorScheme: theme, reducedMotion: o.vif ? 'no-preference' : 'reduce' }), pg = await ctx.newPage(), err = []; pg.setDefaultTimeout(180000);
    pg.on('pageerror', e => err.push(e.message)); await pg.route(/supabase\.co/, r => r.abort());
    await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, PARTIE);
    await pg.goto(url + '/?q=' + o.q); await pg.waitForFunction(() => document.getElementById('load').hidden); await pg.waitForTimeout(1500); return { ctx, pg, err };
  };
  // la scène seule : l'interface est masquée le temps de la capture
  const scene = async pg => { const s = await pg.addStyleTag({ content: 'body *{visibility:hidden!important;transition:none!important;animation:none!important}#scene{visibility:visible!important}' });
    // l'interface doit avoir quitté l'image dessinée, pas seulement la feuille de style : sur une machine lente, elle restait sur la capture et l'assombrissait
    await pg.waitForFunction(() => getComputedStyle(document.querySelector('.hud')).visibility === 'hidden'); await pg.evaluate(() => new Promise(f => { let n = 0; const g = () => ++n > 3 ? f() : requestAnimationFrame(g); g(); })); await pg.waitForTimeout(400);
    const png = await pg.screenshot(); await s.evaluate(e => e.remove()); return luminance(png); };
  const couleurs = pg => pg.evaluate(() => ['html', 'body', '.hud', '.pill', '.dock', '.dock button', '#shop', '#shopList .buy', '#fiche', '#list', '#acct', '#vHerb', '#story', '#toast'].map(s => { const e = document.querySelector(s); if (!e) return s + ' absent'; const c = getComputedStyle(e); return [s, c.colorScheme, c.color, c.backgroundColor, c.backgroundImage, c.borderColor].join(' ; '); }));

  for (const nom in TAILLES) await cas(`${nom} : même jeu en thème clair et en thème sombre`, async () => {
    const R = {};
    for (const theme of ['light', 'dark']) {
      const { ctx, pg, err } = await ouvrir(theme, TAILLES[nom]); if (CAPT) await pg.screenshot({ path: path.join(CAPT, `${nom}-${theme}.png`) });
      R[theme] = { l: await scene(pg), c: await couleurs(pg) };
      if (theme === 'light') { await pg.emulateMedia({ colorScheme: 'dark' }); await pg.waitForTimeout(1500); R.bascule = await scene(pg); } // l'appareil passe en sombre pendant la partie
      await ctx.close(); verifie(!err.length, err.join(' | '));
    }
    const t = `luminance ${R.light.l.toFixed(1)} en clair, ${R.dark.l.toFixed(1)} en sombre, ${R.bascule.toFixed(1)} après bascule`, d = R.light.c.filter((x, i) => x !== R.dark.c[i]);
    // 5 % : les nuages et le vent bougent entre deux images (2,1 % mesurés sur la machine de GitHub) ; le thème sombre d'avant en faisait plus de 60
    verifie(ecart(R.dark.l, R.light.l) < .05 && ecart(R.bascule, R.light.l) < .05, t); verifie(!d.length, 'couleurs différentes : ' + d.join(' | ')); return t;
  });

  await cas('pages : « only light » déclaré, et rien ne s’assombrit de force', async () => {
    const force = await chromium.launch({ args: [...ARGS, '--blink-settings=forceDarkModeEnabled=true'] });
    try {
      for (const p of ['/', '/confidentialite.html']) {
        const L = []; for (const n of [nav, force]) { const ctx = await n.newContext({ viewport: { width: 1000, height: 640 }, colorScheme: 'dark', reducedMotion: 'reduce' }), pg = await ctx.newPage(); await pg.route(/supabase\.co|three\.min\.js|OrbitControls/, r => r.abort()); await pg.goto(url + p); if (p === '/') await pg.waitForFunction(() => document.getElementById('load').hidden);
          const s = await pg.evaluate(() => [getComputedStyle(document.documentElement).colorScheme, (document.querySelector('meta[name=color-scheme]') || {}).content]); verifie(/only/.test(s[0]) && /light/.test(s[0]) && !/dark/.test(s[0]) && s[1] === 'only light', p + ' : ' + JSON.stringify(s)); await pg.waitForTimeout(500); L.push(await luminance(await pg.screenshot())); await ctx.close(); }
        verifie(ecart(L[1], L[0]) < .05, `${p} : luminance ${L[0].toFixed(1)}, ${L[1].toFixed(1)} assombrie de force`);
      }
    } finally { await force.close(); }
  });

  await cas('cinématiques : la nuit d’un mythique tombe, puis le jour revient', async () => {
    const { ctx, pg, err } = await ouvrir('dark', { ...TAILLES.ordinateur, vif: true });
    const etat = () => pg.evaluate(() => { const s = SylveGfx.debug.scene(), u = SylveGfx.u, L = []; s.traverse(o => { if (o.isLight) L.push(o.intensity, ...o.color.toArray()); }); if (!window.refl) window.refl = s.environment; return [s.environment === window.refl ? 1 : 0, u.uNuit.value, ...s.fog.color.toArray(), ...L, ...u.uSoleilDir.value.toArray()]; });
    // nuit et reflets : exactement ceux d'avant ; le reste à 2 % près, parce que la saison avance un peu pendant l'essai (la densité de la brume suit le recul de la caméra : hors contrôle)
    const pareil = (a, b) => a.every((x, i) => i < 2 ? x === b[i] : Math.abs(x - b[i]) <= .02 * Math.max(.05, Math.abs(b[i])));
    const jour = await etat(), t = [];
    for (const [id, passe] of [['gevaudan', false], ['gevaudan', true], ['oiseaufeu', true], ['gaia', false]]) {
      verifie(await pg.evaluate(id => SylveScene.mythe(id, { net: true, fin: () => { window.finie = true; } }), id), id + ' ne part pas');
      await pg.evaluate(() => { window.finie = false; SylveGfx.mythes.allerA(.5); }); if (id === 'gaia') await pg.waitForTimeout(1500); else await pg.waitForFunction(() => SylveGfx.u.uNuit.value > .5, null, { timeout: 60000 }).catch(() => 0); /* une machine lente dessine la première image tard */ const n = +(await etat())[1].toFixed(2); t.push(`${id} ${n}`); if (id !== 'gaia') verifie(n > .5, `${id} : la nuit ne tombe pas (${n})`);
      await pg.evaluate(p => { if (p) SylveScene.mytheStop(); else SylveGfx.mythes.allerA(1); }, passe); await pg.waitForFunction(() => window.finie); await pg.waitForTimeout(500);
      const a = await etat(); verifie(pareil(a, jour), `${id} : la lumière du jour ne revient pas : ${a} au lieu de ${jour}`);
    }
    await ctx.close(); verifie(!err.length, err.join(' | ')); return 'nuit au milieu : ' + t.join(', ');
  });
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
