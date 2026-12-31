// Fait vivre les animaux de la parcelle et contrôle leurs déplacements : 3, 6 et 9 milieux, les quatre saisons, le jour et la nuit.
// Un marcheur n'est jamais dans l'eau (sauf les amphibiens), ni dans un tronc, ni hors du sol, ni dans un milieu fermé ; aucun animal ne saute d'un point
// à un autre. Puis la fiche, le suivi, « moins d'animations », la visite d'un milieu, l'absence des données et le mode sans 3D.
// Usage : PLAYWRIGHT=/chemin node tests/mobilite.js [dossier] ; DUREE=1200 (secondes simulées par cas, 240 par défaut) ; CAS=interface ou CAS='9/3' pour n'en jouer qu'un.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), DUREE = +(process.env.DUREE || 240), CAS = process.env.CAS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const M = 'friche,prairie,mare,bocage,foret,ripisylve,tourbiere,marais,montagne'.split(','), SAISONS = ['printemps', 'été', 'automne', 'hiver'];
const verifie = (ok, t) => { if (!ok) throw new Error(t); };
const partie = (n, s, plus) => Object.assign({ v: 3, seve: 9e6, rec: 3e6, emerv: 500, total: 4e8, time: 900 * s + (s === 3 ? 700 : 100), bought: { trefle: 20, sauge: 20, marguerite: 20, roseau: 10, aubepine: 15, chene: 12, hetre: 10, saule: 10, aulne: 10, sapin: 10 }, gifts: {}, unl: M.slice(0, n), humus: 0, humusAll: 0, runs: 0, nodes: [], mode: 'paisible' }, plus);

// Dans la page : fait passer `sec` secondes par pas de 1/20 s et relève les fautes de chaque animal.
function vivre({ sec, saison }) {
  const d = SylveGfx.debug, r = d.monde(), E = r.mob.essai, w = new THREE.Vector3(), prev = new Map(), F = [], S = {}, T = SylveGfx.mobilite.TRONCS, t = { max: 0, som: 0, n: 0 };
  const note = (id, quoi, plus) => { const k = id + ' : ' + quoi, f = F.find(x => x.k === k); if (f) f.n++; else F.push({ k, n: 1, plus }); };
  SylveScene.saison(saison, true); r.mob.installer(); const m0 = r.mob.maj; r.mob.maj = (a, b) => { const q = performance.now(); m0(a, b); const e = performance.now() - q; t.som += e; t.n++; if (e > t.max) t.max = e; };
  const troncs = []; for (const s of r.liste) if (s.kind === 'plante' && r.bvis[s.bio].v >= 1 && s.def.hauteur > .8 && (s.def.type === 'arbre' || s.def.type === 'arbuste')) for (const a of s.inst) troncs.push(a.x, a.z, (T[s.id] || (s.def.type === 'arbre' ? .2 : .1)) * a.sc * .9);
  for (let i = 0; i < sec * 20; i++) {
    d.pas(.05);
    for (const it of r.animaux) {
      const m = it.mob, id = it.sp.id; if (r.bvis[it.sp.bio].v < 1) continue; const vu = it.kc > .02 && it.o.visible, q = S[id] || (S[id] = { milieux: [], pas: 0, route: 0, cache: 0, n: 0 }); it.corps.getWorldPosition(w).sub(r.grp.position);
      q.n++; if (m.etat === 'route') q.route++; if (it.kc < .5) q.cache++; if (it.kc > .5 && it.vuB !== m.b) { if (it.vuB) q.pas++; it.vuB = m.b; q.milieux.push(m.b); }
      if (![w.x, w.y, w.z].every(isFinite)) note(id, 'position illisible');
      const p = prev.get(it), marche = m.F.k < 4; if (p && p.vu && vu) { const j = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z), max = m.F.k < 3 ? .16 : m.F.k === 3 ? .3 : m.etat === 'route' ? .45 : 1; if (j > max) note(id, 'saut de position', `${j.toFixed(2)} ${m.etat}, hauteur ${(w.y - p.y).toFixed(2)}, à ${m.s.toFixed(2)} sur ${m.C ? m.C.L.toFixed(1) : 0}, avant : ${p.e}`); }
      prev.set(it, { x: w.x, y: w.y, z: w.z, vu, e: m.etat + ' ' + m.s.toFixed(2) });
      if (it.kc < .02 || !marche) { if (it.kc > .02 && w.y < r.terrain.hauteur(w.x, w.z) - .12) note(id, 'sous le sol'); continue; }
      const c = E.lire(w.x, w.z), h = r.terrain.hauteur(w.x, w.z), am = m.F.k === 3; if (!c || c.hors) { note(id, 'hors de la parcelle'); continue; }
      if (c.eau && h < c.niv && !am) note(id, 'dans l’eau', m.etat); if (r.bvis[c.bio].v < 1 && ![[.4, 0], [-.4, 0], [0, .4], [0, -.4]].some(q => r.bvis[r.geo.biomeAt(w.x + q[0], w.z + q[1])].v >= 1)) note(id, 'dans un milieu fermé', c.bio);
      const e = w.y - (am ? E.surface(w.x, w.z) : h); if (e > (am ? .8 : .3) || e < -.2 && m.etat !== 'entre') note(id, 'au-dessus ou au-dessous du sol', e.toFixed(2) + ' ' + m.etat);
      if (m.etat !== 'entre' && m.etat !== 'sort') for (let k = 0; k < troncs.length; k += 3) { const dx = troncs[k] - w.x, dz = troncs[k + 1] - w.z; if (dx * dx + dz * dz < troncs[k + 2] * troncs[k + 2]) note(id, 'dans un tronc', m.etat + ' ' + troncs[k + 2].toFixed(2) + ' ' + Math.hypot(dx, dz).toFixed(2)); }
    }
  }
  return { F, S, t: { max: +t.max.toFixed(2), moy: +(t.som / t.n).toFixed(4) } };
}

(async () => {
  await new Promise(f => serveur.listen(+(process.env.PORT || 0), f));
  const url = 'http://localhost:' + serveur.address().port, nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let rate = 0;
  const ouvrir = async (o = {}) => {
    const ctx = await nav.newContext({ viewport: { width: o.tel ? 390 : 1000, height: o.tel ? 780 : 640 }, isMobile: !!o.tel, hasTouch: !!o.tel, reducedMotion: o.rm ? 'reduce' : 'no-preference' }), pg = await ctx.newPage(), err = []; pg.setDefaultTimeout(180000);
    pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load|ERR_|GPU stall|GL Driver|Automatic fallback/.test(m.text())) err.push(m.text().slice(0, 300)); });
    await pg.route(/supabase\.co/, r => r.abort()); if (o.plat) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort()); if (o.sans) await pg.route(/data-mobilite\.js/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, partie(o.n || 9, o.s || 0));
    if (o.fige) await pg.addInitScript(() => { window.setInterval = () => 0; let g = 7; Math.random = () => (g = g * 16807 % 2147483647) / 2147483647; }); // ni horloge du jeu, ni hasard : seuls les déplacements diffèrent
    if (!o.libre) await pg.addInitScript(() => { const f = window.requestAnimationFrame.bind(window); let n = 0; window.requestAnimationFrame = c => n++ < 5 ? f(c) : 0; }); // le temps n'avance que par debug.pas
    await pg.goto(url + '/?q=0'); await pg.waitForFunction(() => document.getElementById('load').hidden, null, { polling: 100 }); if (o.nuit) await pg.evaluate(() => SylveScene.setNight(true)); return { ctx, pg, err };
  };
  const jouer = async (nom, f) => { if (CAS && !nom.includes(CAS)) return; const t = Date.now(); try { const x = await f(); console.log(`ok   ${nom} (${Math.round((Date.now() - t) / 1000)} s)${x ? '\n' + x : ''}`); } catch (e) { rate++; console.log(`RATÉ ${nom} : ${e.message}`); } };
  // Six cents chemins tirés de la même graine : aucun animal à pied ne met la patte dans l'eau, même en coin de berge.
  await jouer('chemins au sec', async () => {
    const { ctx, pg } = await ouvrir({ n: 9 }); const x = await pg.evaluate(() => {
      const r = SylveGfx.debug.monde(), E = r.mob.essai, g = r.geo, it = r.species.chevreuil.inst[0]; let sd = 5, n = 0, m = 0; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
      for (let q = 0; q < 9000 && n < 600; q++) {
        const x0 = (R() * 2 - 1) * g.W, z0 = (R() * 2 - 1) * g.DP, a = R() * 6.28, l = 4 + R() * 14, x1 = x0 + Math.cos(a) * l, z1 = z0 + Math.sin(a) * l; if (![[x0, z0], [x1, z1]].every(p => { const c = E.lire(...p); return c && !c.eau && !c.hors && E.libre(it.mob, ...p); })) continue;
        const C = E.route(it, x0, z0, x1, z1); n++; if (!C) continue; let k = false;
        for (let i = 1; i < C.n && !k; i++) for (let j = 0; j < 60; j++) { const X = C.X[i - 1] + (C.X[i] - C.X[i - 1]) * j / 60, Z = C.Z[i - 1] + (C.Z[i] - C.Z[i - 1]) * j / 60, c = E.lire(X, Z); if (c && c.eau && r.terrain.hauteur(X, Z) < c.niv) k = true; } if (k) m++;
      } return { n, m };
    }); await ctx.close(); verifie(x.n >= 500 && !x.m, `${x.m} chemins mouillés sur ${x.n}`); return `       ${x.n} chemins, aucun dans l’eau`;
  });
  for (const n of [3, 6, 9]) for (const s of [0, 1, 2, 3]) await jouer(`${n}/${s} : ${n} milieux, ${SAISONS[s]}, ${DUREE} s, jour puis nuit`, async () => {
    let bilan = ''; for (const nuit of [false, true]) {
      const { ctx, pg, err } = await ouvrir({ n, s, nuit }), R = await pg.evaluate(vivre, { sec: DUREE / 2, saison: s }); await ctx.close(); verifie(!err.length, err.slice(0, 3).join(' | '));
      verifie(!R.F.length, (nuit ? 'nuit : ' : 'jour : ') + R.F.map(f => `${f.k} (${f.n} fois, ${f.plus || ''})`).join(' ; '));
      const L = Object.keys(R.S).filter(k => R.S[k].n > 0 && M.slice(0, n).some(b => R.S[k].milieux.includes(b))); bilan += `       ${nuit ? 'nuit' : 'jour'} : ${L.filter(k => R.S[k].route).map(k => `${k} ${R.S[k].pas ? R.S[k].pas + (R.S[k].pas > 1 ? ' passages' : ' passage') : 'sur place'}`).join(', ')} ; calcul ${R.t.moy} ms par image\n`;
    } return bilan.trimEnd();
  });
  await jouer('interface : fiche, suivi au doigt et au clavier', async () => {
    for (const tel of [false, true]) {
      const { ctx, pg, err } = await ouvrir({ tel, libre: true }); await pg.waitForTimeout(3500);
      await pg.evaluate(() => { openFiche('chardonneret'); SylveScene.focus('chardonneret'); }); await pg.waitForTimeout(1800);
      const vu = await pg.evaluate(() => { const S = SYLVE.mobilite.chardonneret, F = document.getElementById('fB'); return { r: F.textContent.includes(S.resume), li: F.querySelectorAll('.depl-a li').length, bt: document.getElementById('fSuivre').getBoundingClientRect().height, doute: S.faits.some(f => f.doute && F.textContent.includes(f.doute)), lien: [...F.querySelectorAll('.depl .srcs')].every(e => e.querySelector('a[href^="https"]')) }; });
      verifie(vu.r && vu.li === 4 && vu.bt >= 44 && !vu.doute && vu.lien, 'fiche : ' + JSON.stringify(vu));
      await pg.locator('#fSuivre').scrollIntoViewIfNeeded(); await (tel ? pg.tap('#fSuivre') : pg.click('#fSuivre')); verifie(await pg.evaluate(() => SylveScene.suivi() === 'chardonneret' && !document.getElementById('suivi').hidden), 'le suivi ne part pas');
      const b = await pg.locator('#suiviNon').boundingBox(); verifie(b.height >= 43.5 && b.width >= 43.5, 'bouton « Arrêter » trop petit'); const ecart = () => pg.evaluate(() => { const g = SylveGfx.debug, w = new THREE.Vector3(), it = g.monde().animaux.find(a => a.mob.suivi); it.corps.getWorldPosition(w); return w.distanceTo(g.controls().target); }); let loin = 99; for (let i = 0; i < 40 && loin >= 3; i++) { await pg.waitForTimeout(500); loin = await ecart(); } // la caméra avance à chaque image : une machine lente met plus longtemps
      verifie(loin < 3, 'la caméra est à ' + loin.toFixed(1) + ' unités de l’animal');
      // le geste vise l'image là où rien ne la couvre : une notification peut passer sous le doigt, et la toucher n'arrête pas le suivi
      const libre = await (await pg.waitForFunction(() => { for (let y = .3; y < .75; y += .05) for (const x of [.5, .3, .7]) { const X = innerWidth * x, Y = innerHeight * y; if ([[0, 0], [0, -40], [0, 40]].every(([a, b]) => { const e = document.elementFromPoint(X + a, Y + b); return e && e.id === 'scene'; })) return [X, Y]; } return null; }, null, { polling: 200, timeout: 30000 })).jsonValue();
      if (tel) await pg.touchscreen.tap(...libre); else { await pg.mouse.move(...libre); await pg.mouse.wheel(0, 60); } verifie(await pg.waitForFunction(() => !SylveScene.suivi() && document.getElementById('suivi').hidden, null, { timeout: 30000 }), 'un geste n’arrête pas le suivi');
      if (!tel) { await pg.evaluate(() => openFiche('chardonneret')); await pg.waitForTimeout(500); await pg.focus('#fSuivre'); await pg.keyboard.press('Enter'); verifie(await pg.evaluate(() => SylveScene.suivi() === 'chardonneret'), 'Entrée ne lance pas le suivi'); await pg.keyboard.press('Enter'); verifie(await pg.evaluate(() => !SylveScene.suivi()), 'Entrée n’arrête pas le suivi'); }
      verifie(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la page déborde'); verifie(!err.length, err.join(' | ')); await ctx.close();
    }
  });
  await jouer('interface : chaque fiche d’animal s’affiche, fait non relu masqué', async () => {
    const { ctx, pg, err } = await ouvrir({ plat: true, libre: true }); await pg.waitForTimeout(600);
    const L = await pg.evaluate(async () => { const K = []; SYLVE.mobilite.pic.faits.push({ t: 'FAIT NON RELU', src: 'x', lien: 'https://x.fr', relu: 'non' }); for (const a of SYLVE.animaux) { openFiche(a.id); await new Promise(f => setTimeout(f, 260)); const e = document.querySelector('.depl'); if (!e) { K.push(a.id + ' : section absente'); continue; } if (/undefined|NaN|null|NON RELU/.test(e.textContent)) K.push(a.id + ' : texte cassé'); if (e.querySelector('#fSuivre')) K.push(a.id + ' : bouton Suivre sans 3D'); if (!SYLVE.mobilite[a.id].trajets.length && !/reste dans son milieu/.test(e.textContent)) K.push(a.id + ' : séjour non dit'); } return K; });
    verifie(!L.length, L.join(' ; ')); verifie(!err.length, err.join(' | ')); await ctx.close();
  });
  await jouer('moins d’animations : aucun trajet animé, présence selon la saison', async () => {
    const { ctx, pg, err } = await ouvrir({ rm: true }); const R = await pg.evaluate(() => { const d = SylveGfx.debug, r = d.monde(), P = () => r.animaux.map(i => i.o.position.toArray().map(v => v.toFixed(3)).join()).join(' '); d.pas(3); const a = P(); d.pas(60); const b = P(); SylveScene.saison(3); d.pas(3); return { fixe: a === b, route: r.animaux.filter(i => i.mob.etat === 'route').length, her: r.animaux.find(i => i.sp.id === 'herisson').kc }; });
    verifie(R.fixe && !R.route && R.her === 0, JSON.stringify(R)); verifie(!err.length, err.join(' | ')); await ctx.close();
  });
  await jouer('visite d’un milieu, puis retour', async () => {
    const { ctx, pg, err } = await ouvrir({}); const R = await pg.evaluate(() => { const d = SylveGfx.debug, o = {}; for (const b of ['foret', 'marais', 'mare']) { SylveScene.enter(b); d.pas(120); const r = d.monde(); o[b] = r.animaux.filter(i => i.mob && i.mob.b === b).length === r.animaux.length; } SylveScene.enter('ile'); d.pas(5); o.ile = SylveScene.suivre('mesange'); return o; });
    verifie(Object.values(R).every(Boolean), JSON.stringify(R)); verifie(!err.length, err.join(' | ')); await ctx.close();
  });
  await jouer('sans les données : les animaux restent à leur place, la fiche aussi', async () => {
    const { ctx, pg, err } = await ouvrir({ sans: true }); const R = await pg.evaluate(() => { SylveGfx.debug.pas(5); openFiche('herisson'); return { mob: SylveGfx.debug.monde().mob, sec: !!document.querySelector('.depl'), h: !!document.getElementById('fN') }; });
    verifie(!R.mob && !R.sec && R.h, JSON.stringify(R)); verifie(!err.length, err.join(' | ')); await ctx.close();
  });
  await jouer('économie : la même partie donne les mêmes nombres avec et sans déplacements', async () => {
    const V = []; for (const sans of [false, true]) { const { ctx, pg } = await ouvrir({ sans, fige: true }); V.push(await pg.evaluate(() => { SylveGfx.debug.pas(60); return JSON.stringify([SylveScene.counts(), rates().S]); })); await ctx.close(); } verifie(V[0] === V[1], 'les comptes diffèrent');
  });
  await nav.close(); serveur.close(); if (rate) { console.error(rate + ' cas en échec'); process.exit(1); } console.log('Déplacements des animaux : tout est en ordre.');
})();
