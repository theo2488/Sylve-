// Le domaine à neuf milieux (version 2 des règles, encore fermée pour les joueurs) : jetons, années jouées, sauvegarde en deux parts, puis les six milieux
// nouveaux réglés par leurs boutons, sur ordinateur et sur téléphone, et leurs pratiques en 3D (gestes, aucune erreur de shader, triangles en qualité basse).
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/neuf-milieux.js   (CAS=mot : ne joue que ces cas ; CAPTURES=dossier : garde une image par milieu)
'use strict';
require('./version2.js'); // la page servie et les règles lues ici sont en version 2
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), W = require('../tools/domaine.js');
const racine = path.join(__dirname, '..'), CAP = process.env.CAPTURES || '', verifie = (ok, t) => { if (!ok) throw new Error(t); }, E = window.SYLVE_ECO, X = E.DOMAINE; if (CAP) fs.mkdirSync(CAP, { recursive: true });
let rate = 0; const cas = async (nom, f) => { if (process.env.CAS && !nom.includes(process.env.CAS)) return; const t = Date.now(); try { await f(); console.log(`réussi : ${nom} (${Math.round((Date.now() - t) / 1000)} s)`); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };
const NEUF = ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'], SIX = ['bocage', 'foret', 'ripisylve', 'tourbiere', 'montagne', 'marais'], BUDGET = 125000;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => { const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
const fautes = '(' + /function fautes\(\) \{[\s\S]*?\n\}/.exec(fs.readFileSync(path.join(__dirname, 'domaine-interface.js'), 'utf8'))[0] + ')()'; // les mêmes contrôles d'écran que l'essai de l'interface

// Un hameau de niveau n, tous les savoirs acquis, conduit quelques années ; rend { A, C }.
function hameau(n, mode, ans) {
  const { A, C } = W.domaineSeul('agro', 95, ans || 3, { mode: mode || 'equilibre' }); C.mode = mode || 'equilibre'; C.absent = false; C.humus = 1e9;
  Object.assign(A.dom, { niv: n, sav: Object.keys(X.savoirs), viv: 400, couv: 1, vit: 1, plein: 0, ac: 0, act: 0, jet: 0, si: {} }); return { A, C };
}
// Avance d'une année, le grenier toujours plein ; absent : la part de l'année passée sans le joueur (0 à 1).
function annee(H, part) {
  const { A, C } = H, d = E.AGR.an, a = d * (part || 0), L = []; for (const [abs, s] of [[true, a], [false, d - a]]) { let q = s; while (q > 0) { const k = Math.min(q, 900); C.absent = abs; A.dom.viv = 400; L.push(...E.domAvance(A, C, A.h, A.h + k)); A.h += k; q -= k; } } C.absent = false; return L;
}
const PARTIE = (niv, plus) => { const { A } = hameau(niv); for (const b of SIX) Object.assign(A.dom.terres[b], { met: '', cr: 0, am: {} }); return Object.assign({ v: 5, seve: 9e9, rec: 3e9, emerv: 900, total: 6e8, life: 1e12, time: 4000, bought: { trefle: 20, sauge: 15 }, unl: NEUF, seen: NEUF, humus: 5000, humusAll: 9000, runs: 3, mode: 'equilibre',
  agr: { t: 9000, cyc: 100, accueil: 1, h: A.h, h0: 0, mem: A.mem, dom: A.dom } }, plus || {}); };
const url = () => 'http://localhost:' + serveur.address().port;

(async () => {
  await cas('règles : un jeton par an à neuf milieux, refusé dès qu’un seul est en mauvais état', async () => {
    const H = hameau(6, 'exigeant'), D = H.A.dom; H.C.ouverts = NEUF; annee(H); D.jet = 0; // l'année en cours au départ ne prouve rien
    verifie(!E.domCritiques(D, H.C).length, 'milieux critiques au départ : ' + E.domCritiques(D, H.C)); let e = annee(H); verifie(D.jet === 1 && e.some(x => x.t === 'jeton'), 'pas de jeton à neuf milieux : ' + JSON.stringify([D.jet, D.act, D.bil[D.bil.length - 1]]));
    for (const b of SIX) { const av = JSON.parse(JSON.stringify(D.mil[b])), n = D.jet; Object.assign(D.mil[b], { sol: 2, aux: 2, eau: 2 }); verifie(E.domCritiques(D, H.C).includes(b), b + ' devrait être critique'); annee(H); verifie(D.jet === n, 'jeton malgré ' + b + ' en mauvais état'); Object.assign(D.mil[b], av); annee(H); verifie(D.jet === n + 1, 'plus de jeton après ' + b); }
    const n = D.jet; annee(H, .5); verifie(D.jet === n, 'jeton avec trop peu de jeu'); annee(H, .5); verifie(D.jet === n + 1, 'le temps de jeu ne se cumule pas');
    D.niv = 2; annee(H); annee(H); verifie(D.jet === n + 1, 'jeton sous le niveau 3');
  });
  await cas('règles : niveaux 4 à 6, une année ne compte qu’avec cinquante minutes de jeu', async () => {
    const H = hameau(3), D = H.A.dom; annee(H); D.plein = 0; D.ac = 0; annee(H, 1); verifie(D.plein === 0 && D.bil[D.bil.length - 1].ina === 1, 'année d’absence comptée : ' + JSON.stringify([D.plein, D.bil.slice(-1)]));
    annee(H); verifie(D.plein === 1 && !D.bil[D.bil.length - 1].ina && D.ac === 0, 'année jouée non comptée'); annee(H, .5); verifie(D.plein === 1, 'demi-heure comptée'); annee(H, .5); verifie(D.plein === 2, 'deux demi-heures non cumulées'); annee(H, 1); verifie(D.plein === 2, 'une année d’absence fait perdre l’avance');
    const K = E.domCroissance(H.A, H.C); verifie(K.some(x => x.id === 'annees' && x.actif === E.DOMAINE.jeton.actif) && K.some(x => x.id === 'etat'), 'conditions du niveau 4'); const N = hameau(1), d = N.A.dom; annee(N); d.plein = 0; d.ac = 0; annee(N, 1); verifie(d.plein === 1, 'la règle ne doit pas toucher les niveaux 1 à 3');
  });
  await cas('règles : le domaine coupé en deux parts puis recollé est le même', async () => {
    for (const s of ['int', 'trad', 'agro', 'mixte']) for (const an of [4, 9, 16]) {
      const { A, C } = W.domaineSeul(s, 80, an), P = E.domSepare(A.dom), txt = JSON.stringify(P), D = E.domRepare(JSON.parse(txt).dom, A.mem, C.mode, A.h, JSON.parse(txt).suite), R = E.domRepare(A.dom, A.mem, C.mode, A.h);
      verifie(JSON.stringify(P.suite).length < 3000, 'la seconde part dépasse le bagage qu’une version plus ancienne sait garder (4 000 caractères) : ' + JSON.stringify(P.suite).length);
      verifie(JSON.stringify(D) === JSON.stringify(R), `${s}, an ${an} : perte à la conversion`); verifie(Object.keys(P.dom.terres).length === 3 && P.dom.niv <= 3 && P.dom.ac == null, 'la première part doit être un domaine de version 1');
      E.domVersion(1); const V = E.domRepare(JSON.parse(txt).dom, A.mem, C.mode, A.h); const B = { accueil: 1, h: A.h, mem: A.mem, dom: V }; E.domAvance(B, { ouverts: NEUF, mode: C.mode }, B.h, B.h + E.AGR.an); B.h += E.AGR.an; const apres = JSON.stringify(B.dom); E.domVersion(2);
      const Z = E.domRepare(JSON.parse(apres), A.mem, C.mode, B.h, JSON.parse(txt).suite); verifie(Z.niv === A.dom.niv && SIX.every(b => JSON.stringify(Z.terres[b]) === JSON.stringify(R.terres[b])) && Z.sav.length === A.dom.sav.length, `${s}, an ${an} : une année en version 1 abîme la suite`);
    }
  });

  await new Promise(f => serveur.listen(0, f)); const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ouvrir = async (tel, p, plat, adresse) => {
    const ctx = await nav.newContext({ viewport: tel ? { width: 390, height: 780 } : { width: 1280, height: 800 }, isMobile: !!tel, hasTouch: !!tel }), pg = await ctx.newPage(); pg.err = []; pg.setDefaultTimeout(60000);
    pg.on('pageerror', e => pg.err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load resource|ERR_|GPU stall|GL Driver/.test(m.text())) pg.err.push(m.text().slice(0, 500)); }); // les erreurs de shader comptent
    await pg.route(plat ? /supabase\.co|three\.min\.js|OrbitControls/ : /supabase\.co/, r => r.abort()); await pg.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.SYLVE_CONFIG = {}' }));
    await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); localStorage.setItem('sylve-conseils', '{"off":1,"vus":[]}'); if (!localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, p);
    await pg.goto(url() + (adresse || '/')); await pg.waitForFunction(() => document.getElementById('load').hidden); return pg;
  };
  const fin = async pg => { verifie(!pg.err.length, [...new Set(pg.err)].join(' | ')); await pg.context().close(); };

  for (const tel of [false, true]) await cas('interface : les six milieux se règlent par leurs boutons, ' + (tel ? 'téléphone' : 'ordinateur'), async () => {
    const pg = await ouvrir(tel, PARTIE(2), true), f = c => `#domaine [data-f="${c}"]`;
    const clic = async c => { const e = pg.locator(f(c)); for (let i = 0; ; i++) try { await e.scrollIntoViewIfNeeded(); await (tel ? e.tap() : e.click()); return; } catch (x) { if (i > 2 || !/not attached|detached/.test(x.message)) throw x; } };
    // l'écran est stable quand deux lectures de suite donnent la même chose : aucun délai fixe
    const ecran = async t => { let L = null, av = null; for (let i = 0; i < 25; i++) { L = JSON.stringify(await pg.evaluate(fautes)); if (L === av && L === '[]') return; av = L; await pg.waitForTimeout(150); } throw new Error(`écran « ${t} » : ${L.slice(0, 500)}`); };
    const aller = async b => { await clic('tab:terres'); if (tel && await pg.locator(f('liste')).count()) await clic('liste'); await clic('terre:' + b); }, texte = () => pg.evaluate(() => $('domB').innerText);
    await pg.evaluate(() => { pestTick = goalTick = encTick = () => {}; toastFile.length = 0; $('toast').classList.remove('on'); domUiOuvrir(true, 'terres'); });
    // niveau 2 : fermés, avec le niveau demandé
    for (const b of SIX) { await aller(b); await ecran('fermé ' + b); verifie(new RegExp(`niveau ${X.ouvre[b]}`).test(await texte()) && !await pg.locator('#domaine .dmeth').count(), b + ' : doit être fermé au niveau 2'); }
    await pg.evaluate(() => { G.agr.dom.niv = 6; G.agr.dom.viv = 400; domPrevCle = ''; domUiControle(); domUiDessine(); });
    for (const b of SIX) {
      const M = Object.keys(X.methodes).filter(k => X.methodes[k].b === b), Q = Object.keys(X.amenagements).filter(k => X.amenagements[k].terres.includes(b)); await aller(b); if (tel) await clic('structure');
      for (const m of M) {
        await clic('methode:' + m); await pg.waitForFunction(() => document.querySelector('#domAp h4')); await ecran(m); const t = await texte();
        if (X.methodes[m].tourbe) verifie(/Elle ne revient pas/.test(t), m + ' : l’avertissement sur la tourbe manque'); if (X.methodes[m].digue) verifie(/recul de digue/i.test(t), m + ' : l’avertissement sur la digue manque');
        verifie(await pg.evaluate(b => G.agr.dom.terres[b].cr === 0, b), m + ' : appliqué sans confirmation');
      }
      const m = b === 'tourbiere' || b === 'marais' || b === 'foret' ? b + '-int' : M[M.length - 1]; await clic('methode:' + m); await clic('appliquer'); verifie(await pg.evaluate(([b, m]) => G.agr.dom.terres[b].met === m && G.agr.dom.terres[b].cr === 1, [b, m]), m + ' : pas appliqué'); await ecran('appliqué ' + b);
      if (CAP) { await pg.evaluate(() => { $('domB').scrollTop = 0; domUiFait(''); }); await pg.screenshot({ path: path.join(CAP, `${tel ? 'telephone' : 'ordinateur'}-panneau-${b}.png`) }); }
      for (const q of Q) {
        if (tel && !await pg.locator(f(`batir:${b}:${q}`)).isVisible()) await pg.locator('#domaine summary', { hasText: 'Aménagements' }).tap(); const ok = q !== 'fosses'; // les fossés ne se bouchent pas tant qu'on draine
        const non = await pg.locator(f(`batir:${b}:${q}`)).getAttribute('aria-disabled'); verifie((non !== 'true') === ok, `${q} : ${ok ? 'refusé' : 'permis'}`); if (!ok) continue; await pg.evaluate(() => { G.agr.dom.viv = 400; });
        await clic(`batir:${b}:${q}`); await clic('appliquer'); verifie(await pg.evaluate(([b, q]) => G.agr.dom.terres[b].am[q] != null, [b, q]), q + ' : pas construit'); await ecran(q);
      }
    }
    // cesser de drainer : le phosphore est annoncé, la situation s'ouvre, ses réponses se choisissent
    await pg.evaluate(() => { G.agr.dom.terres.tourbiere.tb = 80; }); await aller('tourbiere'); if (tel) await clic('structure'); await clic('methode:tourbiere-agro'); verifie(/phosphore/i.test(await texte()), 'le phosphore n’est pas annoncé'); await clic('appliquer'); await clic('tab:suivi'); await ecran('suivi'); await clic('rep:phosphore:progressive'); await clic('appliquer');
    verifie(await pg.evaluate(() => G.agr.dom.si.phosphore.ap === 'progressive'), 'réponse au phosphore'); for (const t of ['hameau', 'savoirs', 'bilans']) { await clic('tab:' + t); await ecran(t); } await clic('tab:hameau'); verifie(/Bourg/.test(await texte()) && await pg.evaluate(() => domResume().niveauMax === 6), 'nom du niveau 6');
    await pg.evaluate(() => { G.agr.dom.niv = 3; domPrevCle = ''; domUiDessine(); }); verifie(/Grand village/.test(await texte()) && /50 min de jeu/.test(await texte()), 'conditions du niveau 4'); await ecran('niveau 3');
    // enregistré, relu
    await pg.evaluate(() => { G.agr.dom.niv = 6; saveLocal(); }); const terres = () => pg.evaluate(() => JSON.parse(JSON.stringify(G.agr.dom.terres))), av = await terres(); await pg.reload(); await pg.waitForFunction(() => document.getElementById('load').hidden); const ap = await terres();
    // la tourbe baisse pendant que le jeu tourne, entre les deux lectures : un cheveu d'écart est permis, sur elle seule
    const reg = T => JSON.stringify(Object.fromEntries(Object.entries(T).map(([b, t]) => [b, Object.assign({}, t, { tb: undefined })]))); verifie(reg(ap) === reg(av) && Math.abs(ap.tourbiere.tb - av.tourbiere.tb) < .1, 'réglages perdus au rechargement : ' + reg(av) + ' puis ' + reg(ap) + ' ; tourbe ' + av.tourbiere.tb + ' puis ' + ap.tourbiere.tb); await fin(pg);
  });

  await cas('gestes : un seul parmi les six milieux, toujours après le nouvel état', async () => {
    const p = PARTIE(6); Object.assign(p.agr.dom.terres.foret, { met: 'foret-int', cr: 2 }); Object.assign(p.agr.dom.terres.bocage, { met: 'bocage-trad', cr: 2 }); Object.assign(p.agr.dom.terres.montagne, { met: 'montagne-trad', cr: 2 }); Object.assign(p.agr.dom.terres.tourbiere, { met: 'tourbiere-agro', cr: 1 }); p.agr.h = Math.floor(p.agr.h / 3600) * 3600 + 30; const pg = await ouvrir(false, p, true);
    const r = await pg.evaluate(() => { window.LU = []; const s0 = scene3; scene3 = (...a) => { LU.push(a); return s0(...a); }; Object.defineProperty(document, 'hidden', { value: false, configurable: true }); usureEnvoi(); const out = {}, saison = n => { LU.length = 0; while (agrHorloge(G.agr.h).rang !== n) agrTick(15, rates().h); usureEnvoi(); return LU.filter(x => x[0] === 'geste').map(x => x.slice(1).join(':')); };
      out.ete = saison(1); out.automne = saison(2); out.hiver = saison(3); out.printemps = saison(0); LU.length = 0; domBatir('ripisylve', 'seuil'); out.seuil = LU.filter(x => x[0] === 'geste').map(x => x.slice(1).join(':')); LU.length = 0; domRegler('marais', { methode: 'marais-int', crans: 1 }); out.digue = LU.map(x => x[0] + ':' + x[1] + (x[0] === 'geste' ? ':' + x[2] : '')); return out; });
    const six = L => L.filter(x => /^(bocage|foret|ripisylve|tourbiere|marais|montagne)/.test(x)); verifie(six(r.ete).join() === 'montagne:montee' && six(r.automne).join() === 'montagne:descente' && six(r.hiver).length === 1 && six(r.printemps).join() === 'foret:plantation' && r.seuil.join() === 'ripisylve:effacement' && r.digue.indexOf('geste:marais:digue') > r.digue.indexOf('pratique:marais') && r.digue.includes('pratique:marais'), JSON.stringify(r)); await fin(pg);
  });

  for (const tel of [false, true]) await cas('3D : les neuf milieux en culture, ' + (tel ? 'téléphone' : 'ordinateur'), async () => {
    const p = PARTIE(6, { bought: Object.fromEntries(window.SYLVE.plantes.map(x => [x.id, 80])) }), met = { friche: 'agro', prairie: 'agro', mare: 'trad', bocage: 'trad', foret: 'int', ripisylve: 'int', tourbiere: 'agro', marais: 'int', montagne: 'trad' };
    for (const b of NEUF) Object.assign(p.agr.dom.terres[b], { met: b + '-' + met[b], cr: 2 }, b === 'marais' ? { dg: 2 } : {}); p.agr.dom.terres.bocage.am = { talus: 1 }; p.agr.dom.terres.montagne.am = { chiens: 1 }; p.agr.dom.terres.ripisylve.am = { seuil: 1 }; p.agr.h = Math.floor(p.agr.h / 3600) * 3600 + 1000;
    const pg = await ouvrir(tel, p, false, '/?q=0&debug'), lire = () => pg.evaluate(() => { const a = SylveGfx.debug.agraire(), b = SylveGfx.debug.bois(), m = Object.assign({}, a && a.milieux, b && b.milieux); return { n: Object.keys(m).filter(k => m[k].methode).length, tri: SylveGfx.debug.mesurer().tout.triangles }; });
    await pg.waitForFunction(() => { const a = SylveGfx.debug.agraire(), b = SylveGfx.debug.bois(); return a && b && Object.values(Object.assign({}, a.milieux, b.milieux)).filter(x => x.methode).length === 9; });
    // le temps du moteur avance à la main (debug.pas) : les plantes et le hameau finissent de paraître, même sur une machine lente ; puis le pire des quatre saisons
    await pg.evaluate(() => { for (let i = 0; i < 6; i++) SylveGfx.debug.pas(2.5); }); let max = 0;
    for (const s of [0, 1, 2, 3]) { await pg.evaluate(s => { SylveScene.saison(s, true); for (const b of DOMX.terres) { const e = pratiqueCompose(b); if (e) { e.saison = s; e.net = true; e.betail = s === 3 ? 0 : .7; SylveScene.pratique(b, e); } } SylveGfx.debug.pas(1); }, s); const r = await lire(); verifie(r.n === 9, 'saison ' + s + ' : ' + r.n + ' pratiques'); max = Math.max(max, r.tri); }
    console.log(`  ${tel ? 'téléphone' : 'ordinateur'} : ${max} triangles au plus, qualité basse, 80 pieds par plante, hameau de niveau 6`); verifie(max > (tel ? 60000 : 90000) && max <= BUDGET, `${max} triangles, plafond ${BUDGET}`);
    for (const b of SIX) { // chaque milieu, visité : sa pratique y est, sans erreur
      await pg.evaluate(b => { domUiOuvrir(false); toastFile.length = 0; $('toast').classList.remove('on'); visit(b); }, b); await pg.waitForFunction(b => SylveScene.current() === b && !busy, b); await pg.waitForFunction(b => { const x = ['bocage', 'foret', 'ripisylve'].includes(b) ? SylveGfx.debug.bois() : SylveGfx.debug.agraire(); return x && x.milieux[b] && x.milieux[b].methode; }, b);
      if (CAP) { await pg.evaluate(() => SylveGfx.debug.pas(3)); await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(CAP, `${tel ? 'telephone' : 'ordinateur'}-3d-${b}.png`) }); }
    }
    await pg.evaluate(() => visit('ile')); await pg.waitForFunction(() => SylveScene.current() === 'ile' && !busy); if (CAP) { await pg.evaluate(() => SylveGfx.debug.pas(3)); await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(CAP, `${tel ? 'telephone' : 'ordinateur'}-3d-parcelle.png`) }); } await fin(pg);
  });
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
