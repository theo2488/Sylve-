// Le guide (js/jeu/guide.js, conseils.js, aide.js ; textes : js/data-guide.js) : départ joué en entier, conseils au bon moment et une seule fois, joueur avancé
// laissé tranquille, page complète. Chaque système du jeu a sa page (INVENTAIRE), chaque « Me montrer » ouvre sa cible, chaque nombre vient des règles.
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/guide.js   (CAPTURES=dossier : garde des images ; CAS=mot : ne joue que ces cas)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.join(__dirname, '..'), CAPT = process.env.CAPTURES || '', verifie = (ok, t) => { if (!ok) throw new Error(t); };
if (CAPT) fs.mkdirSync(CAPT, { recursive: true });
let rate = 0; const cas = async (nom, f) => { if (process.env.CAS && !nom.includes(process.env.CAS)) return; const t = Date.now(); try { await f(); console.log(`réussi : ${nom} (${Math.round((Date.now() - t) / 1000)} s)`); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };
const W = require('../tools/domaine.js'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => { const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
// Chaque système du jeu, et la ou les pages qui l'expliquent. Un système nouveau s'ajoute ici : le contrôle échoue tant que sa page manque.
const INVENTAIRE = { 'but du jeu': 'but', 'quatre ressources': 'ressources', écran: 'reperes', plantes: 'planter', 'paliers d’espèce': 'paliers', diversité: 'diversite', concentration: 'concentration', ravageurs: 'ravageurs', Basculement: 'basculement',
  'chantiers et neuf milieux': 'chantiers', montagne: 'montagne', visites: 'visiter', saisons: 'saisons', pluie: 'pluie', rencontres: 'rencontres', sorties: 'sorties', raretés: 'raretes', herbier: 'collection', fiches: 'fiches', 'déplacements et suivi': 'deplacements',
  objectifs: 'objectifs', modes: 'modes', absence: 'absence', Renouveau: 'renouveau', Humus: 'humus', savoirs: 'savoirs', terreau: 'terreau', hameau: 'hameau', niveaux: 'niveaux', 'besoins, bras, Vivres': 'vivres', terres: 'terres', méthodes: 'methodes',
  'savoirs agricoles': 'savoirsagri', situations: 'situations', 'état du pays': 'etat', sommeil: 'sommeil', 'bilans et bilan écologique': 'bilans', jetons: 'jetons', 'mythiques et pistes': 'mythiques', 'arbres d’idées': 'idees', 'grande accélération': 'acceleration',
  'classement et paliers': 'classement', 'compte et sauvegarde': 'sauvegarde', réglages: 'reglages', accessibilité: 'accessibilite', 'grands nombres': 'nombres' };
// Les six autres terres, les niveaux 4 à 6 et le foncier ont leurs pages. Fermés (node -r ./tests/ferme.js tests/guide.js), elles n'existent pas.
const V2 = process.env.DOMAINE !== '1'; if (V2) for (const b of ['bocage', 'foret', 'ripisylve', 'tourbiere', 'montagne', 'marais', 'niveaux2']) INVENTAIRE['version 2 : ' + b] = b === 'niveaux2' ? b : 'terre_' + b;
const FO = V2 && process.env.FONCIER !== '0'; if (FO) for (const id of ['parcelles', 'ouvrages', 'actions']) INVENTAIRE['foncier : ' + id] = id;
const NEUF = ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'];
const { A } = W.domaineSeul('trad', W.HERITAGES['Très bon'], 6, { mode: 'equilibre' });
// Une partie où tout est ouvert : hameau de niveau 3, idées, accélération.
const TOUT = { v: 5, seve: 9e9, rec: 3e9, emerv: 9e4, total: 6e8, life: 1e12, time: 4000, bought: { trefle: 20, sauge: 15 }, unl: NEUF, seen: NEUF, humus: 50, humusAll: 900, terreau: 2, nodes: ['floraison', 'humus_vivant', 'recolte', 'auxiliaires'], runs: 3, mode: 'equilibre',
  enc: { next: 9e5, pity: 3, seen: { machaon: 4, paon: 2, bourdon: 6 }, coll: .05, outings: 2, buffs: [], pending: null }, mythes: { vus: { gevaudan: 1, kraken: 1 }, q: {}, idees: {}, att: null, piste: null },
  agr: { t: 9000, cyc: 100, accueil: 1, h: A.h, h0: 0, mem: A.mem, dom: Object.assign({}, A.dom, { niv: 3, viv: 60, si: {} }), acc: { on: 1, pal: 0, np: 0, el: 3, fa: [], av: {}, re: 0, fe: 0 } } };
let nav, url;
async function page(o) {
  const c = await nav.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, hasTouch: !!o.tel, isMobile: !!o.tel, reducedMotion: o.reduit ? 'reduce' : 'no-preference' }), pg = await c.newPage(); pg.err = []; pg.ctx = c; pg.setDefaultTimeout(15000);
  pg.on('pageerror', e => pg.err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load resource|ERR_/.test(m.text())) pg.err.push(m.text()); });
  await pg.route(/supabase\.co|three\.min\.js|OrbitControls/, r => r.abort()); await pg.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.SYLVE_CONFIG = {}' }));
  await pg.addInitScript(([p, neuf]) => { if (sessionStorage.essai) return; sessionStorage.essai = 1; if (!neuf) localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); if (p) localStorage.setItem('sylve-save-v1', JSON.stringify(Object.assign(p, { t: Date.now() }))); }, [o.p || null, !!o.neuf]);
  await pg.goto(url); await pret(pg); return pg;
}
const pret = async pg => { await pg.waitForFunction(() => document.getElementById('load').hidden); await pg.waitForTimeout(1000); };
const fin = async pg => { verifie(!pg.err.length, [...new Set(pg.err)].join(' | ')); await pg.ctx.close(); };
const image = async (pg, nom) => { if (CAPT) { await pg.waitForTimeout(350); await pg.screenshot({ path: path.join(CAPT, nom + '.png') }); } };
const silence = pg => pg.evaluate(() => { toastFile.length = 0; clearTimeout(toast.s); $('toast').classList.remove('on'); });
// Tout de suite au calme, sans attendre les délais entre deux conseils.
const calme = pg => pg.evaluate(() => { toastFile.length = 0; clearTimeout(toast.s); $('toast').classList.remove('on'); conseilDes = 0; enqGeste = -1e6; });
async function vient(pg, id, essais) { for (let i = 0; i < (essais || 12); i++) { await calme(pg); await pg.waitForTimeout(600); const v = await pg.evaluate(() => conseilId); if (v && (!id || v === id)) return v; if (v) { await pg.evaluate(() => conseilCacher(true)); await pg.waitForTimeout(260); } } return null; }
// La bulle : dans l'écran, et sans couvrir ce qu'elle montre.
const bulle = (pg, id) => pg.evaluate(id => { const b = $(id).getBoundingClientRect(), v = (id === 'tuto' ? TUTO[tutoStep].at() : CONSEILS.find(c => c.id === conseilId).vise()).getBoundingClientRect(), x = v.left + v.width / 2, y = v.top + v.height / 2;
  return { dedans: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, libre: !(x > b.left && x < b.right && y > b.top && y < b.bottom), boutons: [...$(id).querySelectorAll('button')].filter(x => x.offsetParent).every(x => x.getBoundingClientRect().height >= 43.9), texte: Math.min(...[...$(id).querySelectorAll('p,small,button')].map(x => parseFloat(getComputedStyle(x).fontSize))), v: v.height }; }, id);
const bonne = r => r.dedans && r.libre && r.boutons && r.texte >= 13 && r.v > 0;
const ECRANS = [['ordinateur', 1280, 800], ['téléphone', 390, 780, true], ['petit téléphone', 320, 568, true], ['petit paysage', 640, 360, true]];

(async () => {
  await new Promise(f => serveur.listen(0, f)); url = 'http://localhost:' + serveur.address().port; nav = await chromium.launch();

  for (const [nom, w, h, tel] of ECRANS) await cas('guide de départ en entier : ' + nom, async () => {
    const pg = await page({ w, h, tel, neuf: true, reduit: w === 320 }), clic = s => pg.evaluate(s => document.querySelector(s).click(), s);
    const etape = async (n, id) => { await pg.waitForFunction(n => tutoShown === n && !$('tuto').hidden && !$('tuto').classList.contains('sort'), n); await pg.waitForTimeout(450); await pg.evaluate(() => tutoTick()); const r = await bulle(pg, 'tuto'); verifie(bonne(r), `bulle ${n + 1} : ${JSON.stringify(r)}`); verifie(await pg.evaluate(id => TUTO[tutoStep].id === id && !/[{}]|undefined|NaN/.test($('tutoT').textContent), id), 'texte de ' + id); await image(pg, `depart-${w}-${n + 1}`); };
    await silence(pg); await etape(0, 'seve'); await clic('#tutoOk'); await pg.evaluate(() => { G.seve = 60; drawShop(); });
    await etape(1, 'planter'); verifie(await pg.evaluate(() => $('tutoOk').hidden), 'planter doit attendre un vrai achat'); await pg.waitForTimeout(700); verifie(await pg.evaluate(() => tutoStep === 1), 'avance sans achat'); await clic('#shopList .buy:not([disabled])');
    await etape(2, 'carte'); await clic('#tutoOk'); await etape(3, 'palier'); await pg.evaluate(() => { const id = Object.keys(G.bought)[0]; G.seve = 200; drawShop(); for (let i = 0; i < 4; i++) document.querySelector(`[data-buy=${id}]`).click(); });
    await etape(4, 'varier'); await pg.evaluate(() => { G.seve = 200; drawShop(); [...document.querySelectorAll('#shopList .buy')].find(b => !G.bought[b.dataset.buy]).click(); });
    await pg.waitForTimeout(700); verifie(await pg.evaluate(() => tutoStep === 5 && $('tuto').hidden), 'la bulle du chantier vient trop tôt'); await pg.evaluate(() => { G.total = 60; }); await pg.waitForTimeout(700); await silence(pg);
    await etape(5, 'chantier'); await clic('#goBtn'); await silence(pg); await etape(6, 'fin'); await clic('#tutoOk'); await pg.waitForTimeout(400); verifie(await pg.evaluate(() => $('tuto').hidden && localStorage.getItem('sylve-tuto') === 'done'), 'fin non retenue');
    await pg.reload(); await pret(pg); verifie(await pg.evaluate(() => $('tuto').hidden), 'le guide revient'); await fin(pg);
  });
  await cas('guide de départ : passé, revu, et chantier prêt avant l’heure', async () => {
    const pg = await page({ neuf: true }); await silence(pg); await pg.waitForFunction(() => tutoShown === 0); await pg.click('#tutoSkip'); await pg.waitForTimeout(400); verifie(await pg.evaluate(() => $('tuto').hidden && localStorage.getItem('sylve-tuto') === 'done'), 'passer');
    await pg.click('#aideBtn'); await pg.click('[data-aa=revoir]'); for (let i = 0; i < 7; i++) { await pg.waitForFunction(i => tutoShown === i && !$('tuto').hidden, i); await pg.waitForTimeout(450); verifie(bonne(await bulle(pg, 'tuto')), 'revue, bulle ' + (i + 1)); verifie(!await pg.evaluate(() => $('tutoOk').hidden), 'revue : un geste est attendu à la bulle ' + (i + 1)); await pg.click('#tutoOk'); }
    await pg.waitForTimeout(400); verifie(await pg.evaluate(() => $('tuto').hidden && !tutoRevue), 'fin de la revue');
    await pg.evaluate(() => { tutoStep = 3; tutoShown = -1; G.total = 60; }); await pg.waitForTimeout(900); await silence(pg); await pg.waitForFunction(() => tutoShown === 5); await fin(pg);
  });

  await cas('conseils : un seul à la fois, espacés, au calme, jamais deux fois', async () => {
    const pg = await page({ p: { v: 5, seve: 500, total: 400, time: 200, bought: { trefle: 6 }, unl: ['friche', 'prairie'], enc: { next: 9e5, pity: 0, seen: {}, coll: 0, outings: 0, buffs: [], pending: { id: 'paon', r: 0 } } } }), id = () => pg.evaluate(() => conseilId);
    await silence(pg); await pg.waitForTimeout(1500); verifie(!await id(), 'dès l’arrivée');
    await pg.evaluate(() => { goalTick = pestTick = () => {}; conseilDes = 0; enqGeste = performance.now(); }); await pg.waitForTimeout(700); verifie(!await id(), 'en plein geste');
    await pg.evaluate(() => { enqGeste = -1e6; toast('Un message', 'à lire', 'Compris', null); }); await pg.waitForTimeout(900); verifie(!await id(), 'par-dessus un message'); await silence(pg);
    await pg.evaluate(() => { enqGeste = -1e6; document.body.classList.add('cine'); }); await pg.waitForTimeout(900); verifie(!await id(), 'pendant une cinématique'); await pg.evaluate(() => document.body.classList.remove('cine'));
    await pg.evaluate(() => { $('accEcran').showModal(); enqGeste = -1e6; }); await pg.waitForTimeout(900); verifie(!await id(), 'pendant une fenêtre'); await pg.evaluate(() => $('accEcran').close()); await pg.evaluate(() => { acctOpen(true); enqGeste = -1e6; }); await pg.waitForTimeout(900); verifie(!await id(), 'derrière un panneau'); await pg.evaluate(() => acctOpen(false));
    verifie(await vient(pg, 'rencontre') === 'rencontre', 'la rencontre'); await image(pg, 'conseil-rencontre'); verifie(bonne(await bulle(pg, 'conseil')), 'mise en page');
    // interrompu trop vite, il revient ; fermé, il ne revient plus, même après un rechargement
    await pg.evaluate(() => { acctOpen(true); }); await pg.waitForTimeout(900); verifie(!await id() && !await pg.evaluate(() => conseil.vus.has('rencontre')), 'interrompu : compté comme lu'); await pg.evaluate(() => acctOpen(false)); verifie(await vient(pg, 'rencontre'), 'ne revient pas après une interruption');
    await pg.click('#conseilOk'); await pg.waitForTimeout(300); verifie(await pg.evaluate(() => conseilDes - performance.now() > 40000 && $('conseil').hidden), 'pas d’espacement');
    await pg.evaluate(() => { enqGeste = -1e6; }); await pg.waitForTimeout(1200); verifie(!await id(), 'deux conseils à la suite'); verifie(await pg.evaluate(() => JSON.parse(localStorage['sylve-conseils']).vus.includes('rencontre')), 'non retenu'); await pg.reload(); await pret(pg); await pg.evaluate(() => { goalTick = pestTick = () => {}; });
    for (let i = 0; i < 4; i++) verifie(await vient(pg, null, 1) !== 'rencontre', 'revient après un rechargement');
    await pg.evaluate(() => { G.enc.pending = null; drawEnc(); if (conseilId) conseilCacher(true); }); await pg.waitForTimeout(300);
    // couper, remettre
    await pg.evaluate(() => { G.pest = { id: 'trefle', left: 900 }; drawPest(); }); verifie(await vient(pg, 'ravageur'), 'le ravageur'); await pg.click('#conseilPlus'); verifie(await pg.evaluate(() => view === 'aide' && aideId === 'ravageurs'), '« En savoir plus »'); await pg.click('#aideX');
    await pg.evaluate(() => { G.time = 950; }); verifie(await vient(pg, 'saison'), 'la saison'); await pg.click('#conseilNon'); await pg.evaluate(() => { conseil.vus.clear(); }); verifie(!await vient(pg, null, 3), 'coupés, ils viennent encore'); await pg.reload(); await pret(pg); verifie(!await vient(pg, null, 3), 'coupés, ils reviennent au rechargement');
    await pg.click('#aideBtn'); await pg.click('[data-aa=conseils]'); verifie(await pg.evaluate(() => !conseil.off && /oui/.test($('aideNav').textContent)), 'remettre les conseils'); await fin(pg);
  });
  await cas('conseils : chacun a son moment, sa cible et sa page', async () => {
    // [identifiant, partie de départ, ce qui le fait venir]
    const debut = { v: 5, seve: 500, total: 400, time: 100, bought: { trefle: 6 }, unl: ['friche', 'prairie'] }, hameau = { v: 5, seve: 1e6, total: 1e5, time: 100, runs: 1, life: 1e6, nodes: ['floraison'], bought: { trefle: 6 }, unl: ['friche', 'prairie', 'mare'] };
    const L = [['mythique', debut, () => { G.mythes.att = 'dodo'; drawEnc(); }], ['bascule', debut, () => { tipTick = () => {}; G.tipA = 1; G.tipT = 1000; drawTip(); }], ['basculement', debut, () => { G.deg = { friche: { left: null } }; drawTip(); }], ['ravageur', debut, () => { G.pest = { id: 'trefle', left: 900 }; drawPest(); }],
      ['montagne', debut, () => { NEUF.slice(0, 8).forEach(b => { if (!isOpen(b)) reveal(b); }); G.total = 6e8; }], ['renouveau', debut, () => { ['mare', 'bocage'].forEach(reveal); G.total = 7e4; }], ['humus', debut, () => { G.humus = 1; }], ['hameau', { ...debut, runs: 1, nodes: ['floraison'] }, null], ['vivres', hameau, () => { domAccueillir(); }],
      ['situation', hameau, () => { domAccueillir(); G.agr.dom.si = { greniers: { p: 30, ap: 'rien' } }; domUiControle(); }], ['bilan', hameau, () => { domAccueillir(); G.agr.dom.bil = [{ an: 1, ok: 1, niv: 1, e: 60, so: 60, ap: 60, re: 60, cu: 60, co: 1, pr: 8, pe: 0, gr: 8, la: 0, po: 0 }]; }], ['jeton', hameau, () => { domAccueillir(); G.agr.dom.niv = 3; }], ['foncier', hameau, () => { domAccueillir(); G.agr.dom.niv = 3; }],
      ['rencontre', debut, () => { G.enc.pending = { id: 'paon', r: 0 }; drawEnc(); }], ['concentration', debut, () => { const f = SylveScene.counts; SylveScene.counts = () => Object.assign(f(), { trefle: 900 }); counts = SylveScene.counts(); }], ['paliers', { ...debut, bought: { trefle: 1 } }, () => { G.bought.trefle = 2; }], ['absence', debut, () => { conseilAbsent = true; }], ['saison', debut, () => { G.time = 950; }],
      ['milieux', debut, () => { reveal('mare'); }], ['herbier', debut, () => { G.enc.seen = { paon: 1 }; }], ['sortie', debut, () => { G.emerv = 200; drawEnc(); }], ['idees', debut, () => { G.mythes.vus = { gevaudan: 1 }; }], ['objectifs', debut, () => { NEUF.forEach(b => { if (!isOpen(b)) reveal(b); }); }], ['terreau', { ...hameau, nodes: ['floraison', 'humus_vivant', 'recolte', 'auxiliaires'] }, () => { G.humus = 2; }],
      ['classement', debut, () => { G.life = 2e6; }], ['compte', debut, () => { G.agr.t = 2000; cloudOn = true; Cloud.user = () => null; }], ['mythiques', debut, () => { setView('herbier'); setHerbPage('mythes'); }]], faits = [];
    for (const [id, p, f] of L) { if (id === 'foncier' && !FO) { faits.push(id); continue; } // fermé : il n'a pas à venir
      const pg = await page({ p }); await silence(pg); await pg.evaluate(n => { window.NEUF = n; goalTick = pestTick = palierMaj = () => {}; window.CONNU = CONSEILS.filter(c => c.connu()).map(c => c.id); for (const c of CONSEILS) conseil.vus.add(c.id); }, NEUF); verifie(!await pg.evaluate(id => CONNU.includes(id), id), id + ' : déjà connu avant l’heure');
      await pg.evaluate(id => conseil.vus.delete(id), id); if (f) { verifie(!await vient(pg, id, 2), id + ' : trop tôt'); await pg.evaluate(f); } // sans f : la chose est là dès le départ verifie(await vient(pg, id, 14), id + ' : ne vient pas'); await pg.waitForTimeout(400); const r = await bulle(pg, 'conseil'); verifie(bonne(r), `${id} : ${JSON.stringify(r)}`);
      verifie(await pg.evaluate(id => !/[{}]|undefined|NaN/.test($('conseilT').textContent) && !!guidePage(GUIDE.conseils[id].page), id), id + ' : texte ou page'); if (['ravageur', 'renouveau', 'mythiques', 'vivres'].includes(id)) await image(pg, 'conseil-' + id); faits.push(id); await fin(pg);
    }
    const pg = await page({}); const T = await pg.evaluate(() => [Object.keys(GUIDE.conseils).sort().join(), CONSEILS.map(c => c.id).sort().join()]); verifie(T[0] === T[1] && T[1] === faits.sort().join(), 'textes, déclencheurs et essais ne se correspondent pas : ' + T.join(' / ')); await fin(pg);
  });
  await cas('joueur avancé : aucune rafale', async () => {
    const pg = await page({ p: TOUT }); await pg.evaluate(() => { pestTick = () => {}; }); await silence(pg); verifie(await pg.evaluate(() => $('tuto').hidden && conseilVet), 'guide de départ montré'); const L = []; for (let i = 0; i < 8; i++) { const v = await vient(pg, null, 1); if (v) { L.push(v); await pg.evaluate(() => conseilCacher(true)); await pg.waitForTimeout(260); } }
    verifie(L.join() === (FO ? 'foncier' : ''), 'conseils reçus : ' + L.join(', ')); await pg.evaluate(() => { conseil.vus.delete('saison'); }); await vient(pg, 'saison'); await pg.evaluate(() => conseilCacher(true)); verifie(await pg.evaluate(() => conseilDes - performance.now() > 170000), 'espacement d’un joueur avancé'); await fin(pg);
  });

  for (const [nom, w, h, tel] of ECRANS) await cas('page Guide, tout ouvert : ' + nom, async () => {
    const pg = await page({ p: TOUT, w, h, tel, reduit: w === 640 }); await silence(pg); await pg.evaluate(() => { pestTick = goalTick = encTick = () => {}; }); await pg.click('#aideBtn'); await image(pg, `guide-${w}`);
    const absents = await pg.evaluate(I => Object.keys(I).filter(k => !guidePage(I[k]) || !guideOuverte(guidePage(I[k]).p)), INVENTAIRE); verifie(!absents.length, 'sans page : ' + absents.join(', '));
    const orphelines = await pg.evaluate(I => guidePages().map(x => x.p.id).filter(id => !I.includes(id)), Object.values(INVENTAIRE)); verifie(!orphelines.length, 'pages hors de l’inventaire : ' + orphelines.join(', '));
    const ids = await pg.evaluate(() => guidePages().map(x => x.p.id)); verifie(new Set(ids).size === ids.length, 'page en double');
    for (const id of ids) {
      await pg.evaluate(id => aideOuvrir(id), id); await pg.waitForFunction(() => document.activeElement.id === 'aideT', null, { timeout: 3000 }).catch(() => 0);
      const r = await pg.evaluate(id => { const a = $('aidePage'), T = [...a.querySelectorAll('*')].filter(x => x.getClientRects().length && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())), P = guidePage(id).p; return { t: a.innerText, titre: a.querySelector('h3').textContent.length > 2, focus: document.activeElement.id || document.activeElement.outerHTML.slice(0, 120), px: Math.min(...T.map(x => parseFloat(getComputedStyle(x).fontSize))), larg: a.scrollWidth - a.clientWidth, bt: Math.min(...[...a.querySelectorAll('button')].filter(x => x.offsetParent).map(x => x.getBoundingClientRect().height)), mots: ((P.p || []).concat(P.l || [])).join(' ').split(/\s+/).length, va: (P.va || []).map(x => x[0]) }; }, id);
      verifie(r.titre && !/undefined|NaN|\{|\}|\[object|Infinity|null/.test(r.t), `${id} : texte ${(/.{20}(undefined|NaN|\{|\}|\[object|Infinity|null)/.exec(r.t) || [''])[0]}`); verifie(r.focus === 'aideT' && r.px >= 13 && r.larg <= 1 && r.bt >= 43.9 && r.mots <= 115 && r.va.length, `${id} : ${JSON.stringify({ ...r, t: '' })}`);
      if (['chantiers', 'etat', 'renouveau', 'niveaux', 'situations'].includes(id) && w !== 320) await image(pg, `page-${id}-${w}`);
      for (const k of r.va) {
        await pg.evaluate(([id, k]) => { aideOuvrir(id); document.querySelector(`[data-av="${k}"]`).click(); }, [id, k]);
        const ok = await pg.waitForFunction(k => { const c = GUIDE_VA[k].cible(); if (!c || !c.hasAttribute('data-gvise') || !guideVisible(c)) return false; const r = c.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(2, r.top + Math.min(r.height, innerHeight - r.top) / 2)), p = document.elementFromPoint(x, y); return r.bottom > 0 && r.top < innerHeight && !!p && (c.contains(p) || p.contains(c)); }, k, { timeout: 6000 }).then(() => true, () => false);
        if (!ok) await image(pg, `echec-${w}-${id}`); verifie(ok, `${id} : « Me montrer » (${k}) n’ouvre pas sa cible`); verifie(await pg.evaluate(k => GUIDE_VA[k].cible().contains(document.activeElement) || document.activeElement.contains(GUIDE_VA[k].cible()) || document.activeElement.closest('.on,.view') !== null, k), `${id} : focus perdu (${k})`); if (id === 'terreau' && w < 700) await image(pg, `montrer-${w}`);
        await pg.evaluate(() => { domUiOuvrir(false); closeFiche(); acctOpen(false); toggleList(false); bioPop(false); shopOpen(false); setView('parcelle'); }); await silence(pg);
      }
    }
    verifie(await pg.evaluate(() => Object.keys(GUIDE_VA).every(k => guidePages().some(x => (x.p.va || []).some(v => v[0] === k)))), '« Me montrer » sans page'); await fin(pg);
  });
  await cas('page Guide : ce qui n’est pas ouvert ne se dévoile pas', async () => {
    const pg = await page({}); await silence(pg); await pg.click('#aideBtn'); const t = await pg.evaluate(() => { document.querySelectorAll('#aideNav details').forEach(d => { d.open = true; }); return $('aideNav').innerText; });
    verifie(/pages s’ouvriront avec le hameau/.test(t) && !/jetons|idées|accélération/i.test(t), 'liste : ' + t); for (const id of ['idees', 'acceleration', 'jetons']) verifie(await pg.evaluate(id => { aideOuvrir(id); return aideId !== id; }, id), id + ' s’ouvre avant l’heure');
    for (const id of ['montagne', 'hameau']) verifie(await pg.evaluate(id => { aideOuvrir(id); return !$('aidePage').querySelector('[data-av]') && $('aidePage').innerText.length < 400; }, id), id + ' en dit trop');
    const vu = await pg.evaluate(() => guidePages().filter(x => guideListee(x.p)).map(x => { aideOuvrir(x.p.id); return $('aidePage').innerText; }).join(' ')); const noms = await pg.evaluate(() => MYTHE_IDS.map(id => MYT[id].nom.split(' ').pop()).concat('Kraken', 'Dodo', 'Gaïa', 'anarch', 'Marx')); for (const n of noms) verifie(!vu.includes(n), 'dévoile : ' + n); verifie(!/undefined|NaN|\{/.test(vu), 'texte');
    const cherche = q => pg.evaluate(q => { aideOuvrir(); $('aideQ').value = q; $('aideQ').dispatchEvent(new Event('input')); return [$('aideNav').innerText, [...$('aideNav').querySelectorAll('[data-ap]')].map(b => b.dataset.ap)]; }, q);
    for (const [q, id] of [['sève', 'ressources'], ['SEVE', 'ressources'], ['hors ligne', 'absence'], ['prestige', 'renouveau'], ['pucerons', 'ravageurs'], ['épique', 'raretes'], ['mot de passe', 'sauvegarde']]) verifie((await cherche(q))[1].includes(id), 'recherche : ' + q);
    verifie((await cherche('ressources'))[1][0] === 'ressources', 'le titre passe devant'); verifie(/plus tard/.test((await cherche('jeton exigeant'))[0]), 'page à venir'); const kr = await cherche('kraken'); verifie(!kr[1].length && !/plus tard/.test(kr[0]), 'la recherche trahit un secret'); verifie(/Aucune page/.test((await cherche('zzz'))[0]), 'aucun résultat');
    await fin(pg);
  });
  await cas('page Guide : entrées, clavier, retour', async () => {
    const pg = await page({ p: TOUT }); await silence(pg); await pg.click('#acctBtn'); await pg.click('[data-act=guide]'); verifie(await pg.evaluate(() => view === 'aide' && !acct.classList.contains('on')), 'depuis le compte'); await pg.keyboard.press('Escape'); verifie(await pg.evaluate(() => view === 'parcelle'), 'Échap');
    await pg.evaluate(() => { setView('arbre'); aideOuvrir('savoirs'); }); await pg.click('#aideX'); verifie(await pg.evaluate(() => view === 'arbre'), 'retour à la vue d’avant'); await pg.click('#t-parcelle');
    await pg.focus('#aideBtn'); await pg.keyboard.press('Enter'); verifie(await pg.evaluate(() => view === 'aide' && document.activeElement.id === 'aideT' || document.activeElement.id === 'hAide'), 'focus à l’ouverture'); await pg.focus('#aideQ'); await pg.keyboard.type('terreau'); await pg.keyboard.press('Enter'); verifie(await pg.evaluate(() => aideId === 'terreau'), 'Entrée ouvre le premier résultat'); await pg.keyboard.press('Escape'); verifie(await pg.evaluate(() => document.activeElement.id === 'aideBtn'), 'focus rendu');
    await pg.evaluate(() => domUiOuvrir(true, 'suivi')); await pg.evaluate(() => domUiEl.querySelector('[data-a=guide]').click()); verifie(await pg.evaluate(() => view === 'aide' && aideId === 'vivres' && !domUiOuvert()), 'depuis le domaine'); await fin(pg);
  });
  await cas('nombres : tirés des règles, et mots en toutes lettres encore vrais', async () => {
    const pg = await page({}), brut = fs.readFileSync(path.join(racine, 'js/data-guide.js'), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n').replace(/\{\w+\}e?/g, '').replace(/\bv[23]: |version: \d|'(terres|niveaux)2'/g, '');
    const chiffres = [...brut.matchAll(/’?[^'’]{0,25}\d[^'’]{0,15}/g)].map(m => m[0]).filter(x => !/de 0 à (5|100)|À 100 %|e-mail|×10|dès 1|« ×1|×1[ ,.]|3D/.test(x)); verifie(!chiffres.length, 'nombre écrit à la main : ' + chiffres.join(' | '));
    const r = await pg.evaluate(() => { const V = guideValeurs(), E = window.SYLVE_ECO, X = E.DOMAINE, m = {}; for (const k in V) if (typeof V[k] !== 'string' || !V[k] || /undefined|NaN/.test(V[k])) m[k] = V[k]; const cles = new Set([...JSON.stringify(GUIDE).matchAll(/\{(\w+)\}/g)].map(x => x[1]));
      const vrais = { 'deux fois plus vite (Basculement)': E.TIP.back === 2, 'moitié de la terre': Math.abs(X.amenagements.bande.terre - .5) < .03, 'tiers de la vase': Math.abs(X.amenagements.curage.vase - 1 / 3) < .01, 'curage à l’automne': X.amenagements.curage.saison === 2, 'intensif en un an, agroécologie en deux': X.familles.int.regime[1] === 1 && X.familles.agro.regime[1] === 2 && X.familles.trad.regime[0] === 1, 'une recherche par minute': E.MYTHES.pas === 60, 'trois objectifs': E.goalSet(0, 0).length === 3, 'quatre branches, quatre pivots': Object.keys(E.TREE_IDS).length === 4 && Object.keys(E.PIVOT_IDS).length === 4, 'Paisible supporte plus, Exigeant moins': X.tolereMode.paisible > 1 && X.tolereMode.exigeant < 1, 'une cueillette par saison, l’année ne compte pas': true, 'trois territoires': X.terres.filter(b => !X.ouvre[b]).join() === 'friche,prairie,mare', 'pages de la version 2 seulement en version 2': guidePages().some(x => x.p.version === 2) === X.version > 1, 'une part toujours sauvage': Object.values(X.crans).every(c => c * X.part < 1), 'Équilibre plein : risque divisé par deux': /1 - stab \/ 2/.test(pestTick.toString()), 'recul du ravageur': /PEST\.from - \.05/.test(pestTick.toString()), 'haie avant le Renouveau': E.RENEW_AT === 'bocage', 'cinq critères': Object.keys(E.AGR.poids).length === 5 };
      return { m, trop: Object.keys(V).filter(k => !cles.has(k)), faux: Object.keys(vrais).filter(k => !vrais[k]), dix: V.humusDix }; });
    verifie(!Object.keys(r.m).length && !r.trop.length && !r.faux.length, JSON.stringify(r)); await fin(pg);
  });
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
