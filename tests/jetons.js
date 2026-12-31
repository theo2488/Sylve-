// Jetons du hameau : règle (sans navigateur), puis le jeu (panneau, message, classement avec et sans la migration 006, envoi).
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/jetons.js   (CAPTURES=dossier : garde des images)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.join(__dirname, '..'), CAPT = process.env.CAPTURES || '', verifie = (ok, t) => { if (!ok) throw new Error(t); };
let rate = 0; const cas = async (nom, f) => { try { await f(); console.log('réussi : ' + nom); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };
const W = require('../tools/domaine.js'), E = window.SYLVE_ECO, S = E.SEASON_T;
// Un domaine de niveau 3 bien mené, puis une année de plus où « pendant » peut intervenir à chaque saison.
function annee(pendant, mode) {
  const { A, C } = W.domaineSeul('trad', W.HERITAGES['Très bon'], 6, { mode: mode || 'exigeant' }), n = A.dom.jet, L = [];
  for (let s = 0; s < 4; s++) { W.conduire(A, C, W.STRATEGIES.trad); if (pendant) pendant(A, C, s); L.push(...E.domAvance(A, C, A.h, A.h + S)); A.h += S; }
  return { plus: A.dom.jet - n, ev: L.filter(e => e.t === 'jeton').length, je: A.dom.bil.slice(-1)[0].je || 0, A, C };
}
async function regles() {
  await cas('une année tenue donne un jeton, et un seul', () => { const r = annee(); verifie(r.plus === 1 && r.ev === 1 && r.je === 1, JSON.stringify([r.plus, r.ev, r.je])); });
  await cas('chaque condition compte, toute l’année', () => {
    verifie(annee(null, 'equilibre').plus === 0, 'mode Équilibre'); verifie(annee((A, C, s) => { C.mode = s === 1 ? 'paisible' : 'exigeant'; }).plus === 0, 'mode changé une saison');
    verifie(annee((A, C, s) => { if (s === 0) A.dom.niv = 2; }).plus === 0, 'niveau 2 une saison'); verifie(annee((A, C, s) => { if (s === 2) { const m = A.dom.mil.marais; m.sol = m.aux = m.eau = 3; m.ph = m.te = 97; } }).plus === 0, 'un milieu en mauvais état');
    verifie(annee(A => { A.dom.viv = 0; for (const b of E.DOMAINE.terres) A.dom.terres[b].cr = 0; }).plus === 0, 'besoins non couverts');
  });
  await cas('50 minutes de jeu entre deux jetons : une absence ne les donne pas', () => {
    const absent = annee((A, C) => { C.absent = true; A.dom.act = Math.min(A.dom.act, 0); }); verifie(absent.plus === 0, 'une année passée en absence a donné un jeton'); const deux = annee((A, C, s) => { C.absent = s < 2; if (s === 0) A.dom.act = 0; }); verifie(deux.plus === 0, 'une demi-heure de jeu a donné un jeton'); const suite = annee((A, C, s) => { C.absent = s < 2; if (s === 0) A.dom.act = 1500; }); verifie(suite.plus === 1, 'le temps de jeu ne se cumule pas d’une année à l’autre');
  });
  await cas('sauvegarde : relu, borné, année déjà entamée', () => {
    const { A } = annee(), d = JSON.parse(JSON.stringify(A.dom)), lu = E.domRepare(d, A.mem, 'exigeant', A.h); verifie(lu.jet === d.jet && lu.bil.slice(-1)[0].je === 1, 'relecture');
    d.jet = -4; delete d.an.jr; d.an.n = 10; const v = E.domRepare(d, A.mem, 'exigeant', A.h); verifie(v.jet === 0 && v.an.jr === 8, 'partie d’avant les jetons'); verifie(E.domRepare(Object.assign(d, { jet: 'x' }), A.mem, 'exigeant', A.h).jet === 0, 'valeur abîmée');
  });
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => { const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
async function jeu(nav, url, w, h) {
  const { A } = annee(), dom = JSON.parse(JSON.stringify(A.dom)), c = await nav.newContext({ viewport: { width: w, height: h } }), pg = await c.newPage(), err = []; pg.setDefaultTimeout(30000); pg.on('pageerror', e => err.push(e.message));
  await pg.route(/supabase\.co|three\.min\.js|OrbitControls/, r => r.abort());
  await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); localStorage.setItem('sylve-save-v1', JSON.stringify(Object.assign(p, { t: Date.now() }))); }, { v: 5, seve: 9e6, rec: 3e6, total: 6e8, life: 1e9, bought: { trefle: 20, sauge: 15 }, unl: E.DOMAINE && Object.keys(dom.mil), humus: 50, humusAll: 900, runs: 2, mode: 'exigeant', agr: { t: 9000, cyc: 100, accueil: 1, h: A.h, h0: 0, mem: A.mem, dom } });
  await pg.goto(url + '/?q=0'); await pg.waitForFunction(() => document.getElementById('load').hidden);
  await pg.evaluate(() => domUiOuvrir(true, 'hameau')); await pg.waitForTimeout(500); if (CAPT) { await pg.evaluate(() => { const h = [...document.querySelectorAll('#domaine h4,#domaine h3,.domaine h4,.domaine h3')].find(x => /Jetons/.test(x.textContent)); if (h) h.scrollIntoView(); }); await pg.waitForTimeout(200); await pg.screenshot({ path: path.join(CAPT, `jetons-hameau-${w}.png`) }); }
  const t = await pg.evaluate(() => domUiEl.textContent); verifie(/Jetons du hameau/.test(t) && t.includes(`${dom.jet} jetons`) && /Mode Exigeant toute l’année/.test(t), 'panneau du hameau');
  const r = await pg.evaluate(async () => {
    const R = {}, n = G.agr.dom.jet; domUiOuvrir(false); for (let i = 0; i < 4; i++) { G.agr.dom.viv = 60; for (const b in G.agr.dom.mil) { const m = G.agr.dom.mil[b]; m.sol = m.aux = m.eau = 80; m.ph = m.te = m.az = 10; } agrAvance(900, false); } R.plus = G.agr.dom.jet - n; R.msg = /jeton/.test(document.body.textContent);
    // le classement : un faux serveur, avec puis sans la colonne
    cloudOn = true; const envois = []; let rend = 2; Object.assign(Cloud, { user: () => ({ id: 'u' }), save: async () => {}, submitScore: async () => ({ ok: true }), submitJetons: async k => { envois.push(k); return rend; }, rank: async () => ({ devant: 0, total: 2 }), profile: async () => ({ pseudo: 'Moi' }), leaderboard: async () => [{ pseudo: 'Moi', total: 2e9, jetons: 3 }, { pseudo: 'Autre', total: 1e9 }] });
    await sendJetons(G); await sendJetons(G); R.un = envois.length; jetonsRepos = 0; rend = G.agr.dom.jet; await sendJetons(G); jetonsRepos = 0; await sendJetons(G); R.deux = envois.length;
    setView('arbre'); setTreeTab('rang'); await new Promise(f => setTimeout(f, 600)); R.liste = [...$('rankList').children].map(x => x.textContent); R.moi = $('rankMe').textContent; R.feuille = $('rankTree').textContent; return R;
  });
  if (CAPT) await pg.screenshot({ path: path.join(CAPT, `jetons-classement-${w}.png`) });
  verifie(r.plus === 1 && r.msg, 'année jouée : ' + JSON.stringify(r)); verifie(r.un === 1 && r.deux === 2, 'envois : ' + JSON.stringify(r)); verifie(/3 jetons/.test(r.liste[0]) && !/jeton/.test(r.liste[1]) && /jetons du hameau/.test(r.moi) && /3 jetons/.test(r.feuille), 'classement : ' + JSON.stringify(r)); verifie(!err.length, err.join(' | ')); await c.close();
}
(async () => {
  await regles(); await new Promise(f => serveur.listen(0, f)); const url = 'http://localhost:' + serveur.address().port, nav = await chromium.launch();
  await cas('le jeu, ordinateur', () => jeu(nav, url, 1280, 800)); await cas('le jeu, téléphone', () => jeu(nav, url, 390, 780));
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
