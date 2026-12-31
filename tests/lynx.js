// Le lynx boréal, seul animal légendaire : invisible avant la première rencontre, tiré au bon rang, puis présent dans la forêt.
// Usage : PLAYWRIGHT=/chemin/de/playwright node tests/lynx.js   (CAPTURES=dossier garde une image)
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('fs'), http = require('http'), path = require('path');
const RACINE = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const verifie = (x, m) => { if (!x) throw new Error(m); };
const serveur = http.createServer((q, r) => { const p = path.join(RACINE, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!p.startsWith(RACINE) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(f => serveur.listen(0, f)); const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let code = 0;
  const cas = async (nom, unl, f) => {
    const ctx = await nav.newContext({ viewport: { width: 900, height: 640 } }), pg = await ctx.newPage(), err = []; pg.setDefaultTimeout(90000); pg.on('pageerror', e => err.push(e.message)); await pg.route(/supabase\.co/, r => r.abort());
    await pg.addInitScript(unl => { if (localStorage.getItem('sylve-save-v1')) return; localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-conseils', 'non'); localStorage.setItem('sylve-save-v1', JSON.stringify({ seve: 1e6, total: 1e7, emerv: 1e6, unl, bought: { trefle: 10 }, seen: [], t: Date.now() })); }, unl);
    try { await pg.goto(`http://localhost:${serveur.address().port}/?q=0`); await pg.waitForFunction(() => document.getElementById('load').hidden); await f(pg); verifie(!err.length, 'erreur : ' + err[0]); console.log('réussi : ' + nom); }
    catch (e) { code = 1; console.log('ÉCHEC  : ' + nom + ' : ' + e.message.split('\n')[0]); }
    await ctx.close();
  };
  // le tirage au sort est remplacé le temps d'un appel : la valeur demandée tombe dans la dernière tranche, celle des légendaires
  const tirer = pg => pg.evaluate(() => { const m = Math.random; Math.random = () => .9995; try { return rollEnc(); } finally { Math.random = m; } });
  const vu = pg => pg.evaluate(() => { const i = SylveGfx.debug.monde().species.lynx.inst[0]; return i.o.visible; });
  await cas('forêt fermée : le tirage légendaire donne un animal moins rare', ['friche', 'prairie'], async pg => { const e = await tirer(pg); verifie(e && e.id !== 'lynx' && e.r < 4, JSON.stringify(e)); });
  await cas('invisible, puis rencontré, puis présent, même après un rechargement', ['friche', 'prairie', 'mare', 'bocage', 'foret'], async pg => {
    await pg.waitForFunction(() => SylveGfx.debug.monde().bvis.foret.v >= 1); verifie(!(await vu(pg)) && !(await pg.evaluate(() => SylveScene.focus('lynx') || SylveScene.suivre('lynx') || !!SylveScene.deplacement('lynx'))), 'visible avant la première rencontre');
    verifie(await pg.evaluate(() => agrFaune('foret', { chevreuil: 1, pic: 1, cerf: 1 })) === 1, 'un légendaire compte dans la faune du domaine');
    const e = await tirer(pg); verifie(e.id === 'lynx' && e.r === 4, JSON.stringify(e));
    const r = await pg.evaluate(() => { const s = seveCalme(rates()), a = G.seve; G.enc.pending = { id: 'lynx', r: 4 }; drawEnc(); const c = document.getElementById('encBtn').className; observe(); return { gain: (G.seve - a) / s, coll: G.enc.coll, buff: G.enc.buffs.some(b => b.b.includes('montagne') && b.m === 1.6), c }; });
    verifie(Math.abs(r.gain - 1200) < 30 && Math.abs(r.coll - .08) < 1e-9 && r.buff && /r4/.test(r.c), JSON.stringify(r));
    await pg.waitForFunction(() => SylveGfx.debug.monde().species.lynx.inst[0].o.visible); verifie(await pg.evaluate(() => SylveScene.focus('lynx')), 'la caméra ne le trouve pas');
    if (process.env.CAPTURES) { await pg.waitForTimeout(4500); await pg.evaluate(() => { document.getElementById('toast').classList.remove('on'); const d = SylveGfx.debug, i = d.monde().species.lynx.inst[0], p = i.corps.getWorldPosition(new THREE.Vector3()), a = i.o.rotation.y + i.corps.rotation.y + .7; d.vue(p.x + Math.sin(a) * 4, p.y + 1.3, p.z + Math.cos(a) * 4, p.x, p.y + .45, p.z); }); await pg.waitForTimeout(2500); await pg.screenshot({ path: path.join(process.env.CAPTURES, 'lynx.png') }); }
    await pg.evaluate(() => openFiche('lynx')); verifie(/Lynx lynx/.test(await pg.textContent('#fiche')) && !/undefined|NaN/.test(await pg.textContent('#fiche')), 'fiche');
    await pg.evaluate(() => saveLocal()); await pg.reload(); await pg.waitForFunction(() => document.getElementById('load').hidden && SylveGfx.debug.monde().species.lynx.inst[0].o.visible);
  });
  await nav.close(); serveur.close(); process.exit(code);
})();
