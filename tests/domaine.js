// Joue réellement au domaine dans un navigateur (sans interface : par la façade js/jeu/domaine.js) : accueil, plusieurs années en temps accéléré,
// Renouveau, rechargement, absence, sommeil, réveil, passage en Paisible. Échoue à la moindre erreur de console.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/domaine.js [dossier du site ou adresse http://…]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const cible = process.argv[2] || path.join(__dirname, '..'), racine = path.resolve(cible), distant = /^https?:/.test(cible);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const PARTIE = { v: 3, seve: 9e6, rec: 3e7, emerv: 500, total: 4e8, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9, aubepine: 12 }, unl: ['friche', 'prairie', 'mare', 'bocage'], humus: 200, humusAll: 200, runs: 1, nodes: [], mode: 'equilibre',
  agr: { t: 9000, cyc: 100, dur: 9000, m: {}, mem: Object.fromEntries(['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais'].map(b => [b, { m: 85, an: 2, prov: 0, n: 85 }])), pays: 70 } };
const verifie = (ok, t) => { if (!ok) throw new Error(t); };

(async () => {
  if (!distant) await new Promise(f => serveur.listen(0, f));
  const url = distant ? cible.replace(/\/$/, '') : 'http://localhost:' + serveur.address().port;
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let rate = 0;
  for (const plat of [true, false]) {
    const nom = plat ? 'sans 3D' : 'en 3D', ctx = await nav.newContext({ viewport: { width: 1000, height: 640 } }), pg = await ctx.newPage(), err = [];
    pg.setDefaultTimeout(120000); pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load resource|ERR_|GPU stall|WebGL|GL Driver/.test(m.text())) err.push(m.text()); });
    await pg.route(/supabase\.co/, r => r.abort()); if (plat) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
    const pret = () => pg.waitForFunction(() => document.getElementById('load').hidden);
    // des années en temps accéléré : les mêmes tics que l'horloge du jeu en ×20 (5 s de jeu), enchaînés
    const annees = n => pg.evaluate(n => { speed = 20; for (let i = 0; i < n * 720; i++) { const r = rates(); G.seve += r.S * 5; G.total += r.S * 5; agrTick(5, r.h); G.time += 5; seasonTick(); tipTick(5); } speed = 1; return domResume(); }, n);
    const dit = t => console.log(`  ${nom} : ${t}`);
    try {
      await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); if (!localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, PARTIE);
      await pg.goto(url + '/?q=0&debug'); await pret();
      const a = await pg.evaluate(() => { const s0 = rates().S, sais = saison().id, h0 = humusGain(), av = domResume(), n = domNotes().length; window.vus = []; domSuivre(e => vus.push(e)); const r = domAccueillir(), re = domAccueillir(); return { av, r, re, s0, s1: rates().S, sais, sais1: saison().id, h0, h1: humusGain(), n, res: domResume() }; });
      verifie(!a.av.accueilli && a.av.possible && a.r.ok && !a.re.ok && a.n === 9, 'l’accueil n’est pas possible une fois et une seule : ' + JSON.stringify(a));
      verifie(a.s0 === a.s1 && a.h0 === a.h1 && a.sais === a.sais1, 'l’accueil change la sève, l’Humus ou la saison dans l’instant');
      dit(`hameau accueilli en ${a.sais}, sève et Humus inchangés`);
      const b = await pg.evaluate(() => { const ap = domApercu({ b: 'friche', methode: 'friche-int', crans: 3 }), v = JSON.stringify(G.agr.dom); const x = [domRegler('friche', { methode: 'friche-int', crans: 2, jachere: 1 }), domRegler('prairie', { methode: 'prairie-trad', crans: 1 }), domRegler('mare', { methode: 'mare-trad', crans: 1 })];
        return { ap, x, v, non: [domRegler('friche', { methode: 'friche-agro' }), domRegler('foret', { crans: 1 }), domBatir('friche', 'bande'), domMonter(), domAcheter('rotation')].map(r => r.ok ? 'permis' : r.texte), ter: domTerritoire('friche') }; });
      verifie(b.ap.ok && b.ap.changements.length && b.x.every(r => r.ok) && b.non.every(t => t && t !== 'permis') && b.ter.rendement.an > 0, 'réglages ou refus : ' + JSON.stringify(b).slice(0, 600));
      dit(`territoires réglés, ${b.non.length} actions refusées avec leur raison, aperçu de ${b.ap.changements.length} grandeurs`);
      const c = await annees(3), c2 = await pg.evaluate(() => ({ r: domMonter(), cond: domConditions(), b: domBilans(), g: domGrandeur('mare.terre'), ca: domCauses('mare.terre'), f: domFertiliteDetail(), s: rates().S, vus: vus.map(e => e.t) }));
      verifie(c2.b.length === 3 && c.recolte > 0 && c2.r.ok && c2.vus.includes('annee') && c2.ca.length && Math.abs(c2.ca.reduce((q, x) => q + x.v, 0) - 1) < 1e-6, 'trois années : ' + JSON.stringify([c, c2]).slice(0, 900));
      const e = await pg.evaluate(() => { const h = G.humus; return [domAcheter('rotation'), domRegler('friche', { methode: 'friche-agro', crans: 1 }), h - G.humus]; }); verifie(e[0].ok && e[1].ok && e[2] === 40, 'savoir et méthode agroécologique : ' + JSON.stringify(e));
      const d = await annees(3); verifie(d.vitalite > .5 && d.fertilite > 1, 'trois années de plus : ' + JSON.stringify(d)); dit(`${d.an - 1} années jouées, hameau de niveau ${d.niveau}, état ${d.piliers.etat.v.toFixed(0)}, Fertilité ${d.fertilite.toFixed(2)}`);
      if (!plat) { await pg.evaluate(() => visit('mare')); await pg.waitForFunction(() => SylveScene.current() === 'mare' && !busy); await pg.evaluate(() => visit('ile')); await pg.waitForFunction(() => SylveScene.current() === 'ile' && !busy); dit('visite et retour'); }
      // Renouveau : l'Humus est multiplié, quatre ou cinq milieux restent ouverts, le domaine continue
      const g = await pg.evaluate(() => { const o = { humus: G.humus, gain: humusGain(), sans: humusFor(G.total), f: domFertilite(), dom: JSON.stringify(G.agr.dom), h: G.agr.h, garde: $('renewPerd') && (drawRenew(), $('renewPerd').textContent) }; renew(); return o; });
      verifie(g.gain === Math.floor(g.sans * g.f + 1e-9) && g.gain > g.sans, 'gain du Renouveau : ' + JSON.stringify([g.gain, g.sans, g.f])); await pg.waitForFunction(() => renewEtat() === 'pret'); await pg.evaluate(() => renew());
      await pg.waitForFunction(() => typeof document.getElementById('renouvPasse').onclick === 'function'); await Promise.all([pg.waitForEvent('framenavigated'), pg.evaluate(() => document.getElementById('renouvPasse').click())]); await pg.waitForLoadState('load'); await pret();
      const k = await pg.evaluate(() => ({ unl: G.unl, runs: G.runs, humus: G.humus, h: G.agr.h, niv: G.agr.dom.niv, m: Object.keys(G.agr.m), terres: G.agr.dom.terres, acc: G.agr.accueil }));
      verifie(k.unl.join() === 'friche,prairie,mare,bocage' && k.m.length === 4 && k.runs === 2 && k.humus - g.humus >= g.gain && k.humus - g.humus <= g.gain * 1.02 + 4 && /* un objectif peut tomber entre-temps */ k.h >= g.h && k.terres.friche.met === 'friche-agro' && k.acc === 1, 'après le Renouveau : ' + JSON.stringify(k)); dit(`Renouveau : ${g.sans} × ${g.f.toFixed(2)} = ${g.gain} Humus, ${k.unl.length} milieux ouverts, domaine conservé`);
      // rechargement : rien ne bouge
      const l = await pg.evaluate(() => { saveLocal(); return JSON.stringify(G.agr.dom); }); await pg.reload(); await pret();
      const l2 = await pg.evaluate(() => JSON.parse(localStorage.getItem('sylve-save-v1'))); verifie(l2.v === 4 && Math.abs(JSON.parse(l).viv - l2.agr.dom.viv) < .5, 'rechargement');
      // absence de dix heures : deux années, rien ne descend d'un état
      const av = await pg.evaluate(() => { domRegler('friche', { methode: 'friche-int', crans: 4, jachere: 0 }); domRegler('prairie', { methode: 'prairie-int', crans: 4 }); const g = ECO.domGrandeurs(G.agr, domCtx()); saveLocal(); const s = JSON.parse(localStorage.getItem('sylve-save-v1')); s.t -= 36e6; noSave = true; localStorage.setItem('sylve-save-v1', JSON.stringify(s)); return { g, h: G.agr.h }; });
      await pg.reload(); await pret();
      const ap = await pg.evaluate(() => ({ g: ECO.domGrandeurs(G.agr, domCtx()), h: G.agr.h, abs: domAbsence(), si: domSituations().length, tr: G.agr.dom.tr })), rang = x => x >= 75 ? 0 : x >= 50 ? 1 : x >= 25 ? 2 : 3, bas = Object.keys(av.g).filter(c => rang(ap.g[c]) > rang(av.g[c]));
      verifie(Math.abs(ap.h - av.h - 7200) < 60 && !bas.length && ap.abs && ap.abs.annees.length === 2 && !ap.tr, 'absence : ' + JSON.stringify({ d: ap.h - av.h, bas, abs: ap.abs && ap.abs.annees.length })); dit(`dix heures d’absence : deux années, ${ap.abs.annees.length} bilans, aucun état perdu`);
      // de retour, l'intensif au maximum finit par troubler la mare ; Paisible lève toute baisse
      const p0 = await annees(4), p1 = await pg.evaluate(() => ({ s: domSituations(), q: domRepondre('algues', 'amont'), cr: G.agr.dom.terres.friche.cr })); verifie(p0.mareTrouble && p1.s.length && p1.q.ok, 'mare et situation : ' + JSON.stringify([p0.mareTrouble, p1]).slice(0, 500));
      const pa = await pg.evaluate(() => { G.mode = 'paisible'; const f = ECO.domFacteurs(G.agr, domCtx()).seve; return Object.values(f).every(x => x >= 1); }); await annees(1); verifie(pa && await pg.evaluate(() => !G.agr.dom.tr && Object.values(domFacteurs().seve).every(x => x >= 1) && domSituations().every(s => s.avancement <= 49)), 'mode Paisible'); dit('mare troublée, réponse appliquée, puis Paisible : aucune baisse, eau claire');
      // sommeil : les facteurs reviennent à 1 à la fin de l'année ; réveil à la saison suivante
      const so = await pg.evaluate(() => [domDormir().ok, domResume().sommeil]); await annees(1); const s1 = await pg.evaluate(() => ({ s: domResume().sommeil, f: domFacteurs(), F: domFertilite(), g: domMilieuxGardes(), sais: saison().id, S: rates().S, S0: ECO.production(PROD_CAT, prodEtat()).S, r: domReveiller().ok, s2: domResume().sommeil }));
      verifie(so[0] && so[1] === 'bientot' && s1.s === 'oui' && s1.f === null && s1.F === 1 && !s1.g.length && s1.S === s1.S0 && s1.r && s1.s2 === 'reveil', 'sommeil : ' + JSON.stringify([so, s1])); const s3 = await annees(.5); verifie(s3.sommeil === 'non' && s3.vitalite < .7, 'réveil'); dit('sommeil : tout vaut 1 ; réveil à la saison suivante');
      await pg.evaluate(() => { domRenvoyer(); saveLocal(); }); await pg.waitForTimeout(1500); verifie(!err.length, [...new Set(err)].join(' | ')); console.log('réussi : domaine, ' + nom);
    } catch (x) { rate++; console.error('ÉCHEC  : domaine, ' + nom + ' : ' + x.message + (err.length ? ' | ' + [...new Set(err)].join(' | ') : '')); }
    await ctx.close();
  }
  await nav.close(); if (!distant) serveur.close(); process.exit(rate ? 1 : 0);
})();
