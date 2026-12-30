// Parcours du joueur dans le domaine, après le contrôle du 29 décembre 2026 : les algues se réparent et se ferment, l'accueil rouvre la prairie et la mare,
// la prochaine étape est toujours dite, l'aperçu d'un niveau montre les besoins, la nourriture ne se contredit pas, et le téléphone (droit, couché) reste lisible.
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/domaine-parcours.js [dossier du site] ; CAPTURES=/dossier garde des images ; CAS=algues ne joue que ce cas.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), CAP = process.env.CAPTURES;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const MEM = Object.fromEntries(['friche', 'prairie', 'mare', 'bocage'].map(b => [b, { m: 80, an: 2, prov: 0, n: 80 }]));
const partie = o => Object.assign({ v: 4, seve: 9e6, rec: 3e7, emerv: 500, total: 4e5, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9, aubepine: 12 }, unl: ['friche', 'prairie', 'mare', 'bocage'], humus: 5, humusAll: 5, runs: 1, nodes: [], mode: 'equilibre', agr: { t: 9000, cyc: 100, dur: 9000, m: {}, mem: MEM, pays: 70 } }, o);
const verifie = (ok, t) => { if (!ok) throw new Error(t); };
const ORDI = { width: 1280, height: 800 }, TEL = { width: 390, height: 780 }, COUCHE = { width: 844, height: 390 };

const CAS = {
  // 1. les algues : trois états, un aperçu qui commence par l'eau, la fermeture dès que l'eau est claire, la 3D trouble jusque-là
  'algues': { p: partie({}), v: ORDI, async f({ pg, clic, annees, cap }) {
    await pg.evaluate(() => { domAccueillir(); window.usures = []; SylveScene.usure = (b, e) => { if (b === 'mare') usures.push(e.eau); return true; }; domRegler('friche', { methode: 'friche-int', crans: 4 }); domRegler('prairie', { methode: 'prairie-int', crans: 4 }); domRegler('mare', { methode: 'mare-int', crans: 2 }); });
    await annees(3); await pg.evaluate(() => domUiOuvrir(true, 'suivi')); const s1 = await pg.evaluate(() => [domSituations()[0], $('domAlBtn').textContent, $('domB').textContent, G.agr.dom.tr, usures[usures.length - 1]]);
    verifie(s1[0].etat === 'charge' && s1[3] && /La mare reçoit trop de phosphore/.test(s1[2]) && !/phosphore qu’elle|: grave/i.test(s1[1] + s1[2]) && s1[4].trouble > 0, 'charge haute : ' + JSON.stringify(s1).slice(0, 700)); await cap('algues_charge');
    await clic('rep:algues:amont:0'); const a1 = await pg.locator('#domAp > p').first().textContent(); verifie(/^Eau de la mare : (encore trouble dans un an|claire dans environ)/.test(a1), 'l’aperçu ne commence pas par l’eau : ' + a1); await cap('algues_apercu'); await clic('annuler');
    // réparation : la phrase change aussitôt, alors que l'eau est encore trouble
    await pg.evaluate(() => { for (const b of DOMX.terres) domRegler(b, { methode: b + '-trad', crans: 1 }); domUiControle(); domUi.html = ''; domUiDessine(); }); const s2 = await pg.evaluate(() => [domSituations()[0], $('domAlBtn').textContent, $('domB').textContent, G.agr.dom.tr]);
    verifie(s2[0].etat === 'guerison' && s2[3] && /La mare reçoit moins\. L’eau n’est pas encore claire/.test(s2[2]) && !/trop de phosphore/.test(s2[2]) && /en voie de guérison/.test(s2[1]), 'guérison : ' + JSON.stringify(s2).slice(0, 700)); await cap('algues_guerison');
    // jusqu'à l'eau claire : l'aspect reste trouble, puis tout se ferme dans le même pas
    const f = await pg.evaluate(() => { const vus = []; domSuivre(e => vus.push(e)); toastFile.length = 0; $('toast').classList.remove('on'); let n = 0, rate = 0; while (domSituations().length && n++ < 12000) { agrTick(5, health()); usureEnvoi(); const u = usures[usures.length - 1]; if (G.agr.dom.si.algues && !(u && u.trouble > 0)) rate++; } usureEnvoi(); const u = usures[usures.length - 1]; domUiControle(); return { h: n * 5 / 3600, rate, tr: G.agr.dom.tr, ph: G.agr.dom.mil.mare.ph, u, si: Object.keys(G.agr.dom.si), ferme: vus.filter(e => e.t === 'situation' && e.ferme).length, al: $('domAlBtn').hidden || /Mare/.test($('domAlBtn').textContent), f: domFacteurs() && domPrevision().eau }; });
    verifie(!f.rate && !f.tr && f.ph < 35 && !f.si.length && f.ferme === 1 && !(f.u && f.u.trouble), 'fermeture : ' + JSON.stringify(f)); await pg.waitForFunction(() => /claire/.test($('toastN').textContent) && /réussi/.test($('toastP').textContent), null, { timeout: 30000 }); return `eau claire après ${f.h.toFixed(1)} h de jeu, aspect trouble jusque-là`;
  } },
  // la situation d'une ancienne sauvegarde, restée ouverte avec une eau claire, se ferme au premier pas ; curer reste une réponse
  'algues, ancienne sauvegarde': { p: partie({}), v: ORDI, async f({ pg }) {
    const r = await pg.evaluate(() => { domAccueillir(); const d = G.agr.dom; d.si.algues = { p: 100, ap: 'curer' }; Object.assign(d.mil.mare, { ph: 20 }); saveLocal(); G = loadLocal(); const gardee = !!G.agr.dom.si.algues; agrTick(20, health()); const ferme = !G.agr.dom.si.algues; G.agr.dom.si.algues = { p: 100, ap: 'rien' }; Object.assign(G.agr.dom.mil.mare, { ph: 20 }); agrAvance(600, true); return [gardee, ferme, !G.agr.dom.si.algues]; });
    verifie(r.join() === 'true,true,true', JSON.stringify(r)); return 'fermée au premier pas, en jeu comme pendant l’absence';
  } },
  // 2. l'accueil rouvre la prairie et la mare
  'accueil au début d’un cycle': { p: partie({ unl: ['friche'], total: 10, seve: 40, bought: {}, humus: 11, humusAll: 11 }), v: TEL, tel: true, async f({ pg, clic, cap }) {
    await clic('#domBtn'); const t = await pg.locator('#domB').textContent(); verifie(/Ils rouvrent la prairie et la mare avec toi/.test(t) && /À partir de ton prochain Renouveau/.test(t), 'texte de l’accueil'); await cap('accueil');
    const av = await pg.evaluate(() => [G.total, G.humus, rates().S]); await clic('accueillir'); const ap = await pg.evaluate(() => [G.unl.join(), isOpen('prairie') && isOpen('mare'), G.total, G.humus, rates().S, $('domFait').textContent, projState('bocage'), $('domB').querySelectorAll('.dguide .dbt').length]);
    verifie(ap[0] === 'friche,prairie,mare' && ap[1] && ap[2] - av[0] < 5 && ap[3] === av[1] && ap[4] > av[2] && /rouvertes/.test(ap[5]) && ap[6] === 'hidden' && ap[7] === 1, 'milieux rouverts : ' + JSON.stringify([av, ap])); await cap('premier_pas');
    await clic('suite'); verifie(await pg.evaluate(() => domUi.b === 'friche' && domUi.structure === 'friche'), 'le premier pas ne mène pas à la friche'); await clic('methode:friche-trad'); await cap('apercu_friche'); await clic('appliquer'); verifie(/C’est fait\. Friche : assolement triennal, 1 part cultivée/.test(await pg.locator('#domFait').textContent()) && await pg.locator('#domFait').isVisible(), 'confirmation absente'); await cap('applique');
    await clic('tab:suivi'); const s = await pg.locator('#domB').textContent(); verifie(/Prochaine étape/.test(s) && !/Premier pas/.test(s) && !/Rien ne demande/.test(s), 'après le premier pas : ' + s.slice(0, 300)); await cap('suivi_suite');
    const r = await pg.evaluate(() => { saveLocal(); const x = loadLocal(); return [x.unl.join(), Object.keys(x.agr.m).join(), x.seen.join(), x.proj]; }); verifie(r[0] === 'friche,prairie,mare' && r[1] === 'friche,prairie,mare', 'sauvegarde : ' + JSON.stringify(r));
    return 'prairie et mare rouvertes sans toucher à la sève récoltée ni à l’Humus, relues dans la sauvegarde';
  } },
  // un chantier de prairie en cours au moment de l'accueil s'achève ; un milieu jamais ouvert reste fermé
  'accueil pendant un chantier': { p: partie({ unl: ['friche'], total: 100, seve: 40, bought: {}, proj: { b: 'prairie', p: .3 } }), v: ORDI, async f({ pg }) {
    const r = await pg.evaluate(() => { delete G.agr.mem.mare; const L = domRouvre(); domAccueillir(); stepProject(1); return [L.join(), G.unl.join(), G.proj]; }); verifie(r[0] === 'prairie' && r[1] === 'friche,prairie' && r[2] === null, JSON.stringify(r)); return 'chantier achevé, la mare jamais ouverte reste fermée';
  } },
  // 3. le Renouveau possible pour la première fois
  'premier Renouveau possible': { p: partie({ runs: 0, humus: 0, humusAll: 0, total: 2000, unl: ['friche', 'prairie', 'mare', 'bocage'], agr: undefined }), v: ORDI, async f({ pg }) {
    await pg.waitForTimeout(800); verifie(!await pg.evaluate(() => /Renouveau/.test($('toastN').textContent)), 'annoncé trop tôt'); await pg.evaluate(() => { G.total = 4e4; $('toast').classList.remove('on'); toastFile.length = 0; });
    await pg.waitForFunction(() => $('toastN').textContent === 'Tu peux faire un Renouveau', null, { timeout: 25000 }); const t = await pg.evaluate(() => [$('toastP').textContent, humusGain()]); verifie(t[0] === `Tu repars de la friche, avec ${t[1]} Humus de plus.`, t[0]);
    await pg.evaluate(() => { $('toast').classList.remove('on'); toastFile.length = 0; $('toastN').textContent = ''; }); await pg.waitForTimeout(1500); verifie(!await pg.evaluate(() => /Renouveau/.test($('toastN').textContent)), 'dit deux fois'); return t[0];
  } },
  // 3 et 4. la prochaine étape, le niveau prêt, l'aperçu des besoins
  'prochaine étape et niveau': { p: partie({}), v: ORDI, async f({ pg, clic, annees, cap }) {
    const etape = () => pg.evaluate(() => { const x = domUiProchaine(domResume()); return [x.t, x.a, x.v, x.texte].join(' | '); }), L = []; await pg.evaluate(() => domAccueillir()); L.push(await etape()); verifie(/friche.*\| cultiver \| friche/.test(L[0]), L[0]);
    await pg.evaluate(() => { domRegler('friche', { methode: 'friche-trad', crans: 1 }); window.dits = []; const T = toast; toast = Object.assign((...a) => { dits.push(a[0]); return T(...a); }, T); }); L.push(await etape()); verifie(/deuxième territoire : la prairie/.test(L[1]), L[1]);
    await pg.evaluate(() => domRegler('prairie', { methode: 'prairie-int', crans: 1 })); await annees(2); L.push(await etape()); verifie(/tout est prêt pour le niveau 2/.test(L[2]) && await pg.evaluate(() => dits.filter(x => x === 'Le hameau peut grandir').length === 1), L[2] + ' : ' + JSON.stringify(await pg.evaluate(() => dits)));
    await pg.evaluate(() => { domUiOuvrir(true, 'suivi'); }); verifie(!/Rien ne demande/.test(await pg.locator('#domB').textContent()), '« Rien ne demande ton attention » alors qu’un niveau est prêt'); await cap('niveau_pret'); await clic('suite'); await clic('dec:monter');
    const a = await pg.evaluate(() => [[...document.querySelectorAll('#domAp > p')].map(x => x.textContent), domUi.lu.dansUnAn.avec]); verifie(a[0].length <= 3 && /^Besoins : 8,?0? Vivres par an avant, 24 après/.test(a[0][0]) && (a[1].recolte >= 24 * .98 ? /Ta récolte suffira/ : /Ta récolte ne suffira pas/).test(a[0][1]), JSON.stringify(a)); await cap('niveau_apercu');
    verifie(await pg.evaluate(() => { const b = document.querySelector('#domAp .dbts').getBoundingClientRect(), d = document.querySelector('#domAp details'); return b.bottom <= d.getBoundingClientRect().top + 1 && !d.open; }), 'le tableau n’est pas replié sous les boutons'); await clic('appliquer'); L.push(await etape()); return L.map(x => x.split(' | ')[0]).join(' / ') + ' / ' + a[0].join(' ');
  } },
  // 5 et 6. la nourriture, les mots, un seul nombre sur 100 par milieu
  'nourriture et notes': { p: partie({}), v: ORDI, async f({ pg, clic, cap }) {
    const r = await pg.evaluate(() => { domAccueillir(); domRegler('friche', { methode: 'friche-trad', crans: 1 }); const d = G.agr.dom; d.niv = 3; d.viv = 100; const R = domResume(), avec = domUiNourriture(R.recolte, R.besoins, R.vivres); d.viv = 0; domPrevCle = ''; const S = domResume(), sans = domUiNourriture(S.recolte, S.besoins, S.vivres); d.bil = [{ an: 1, ok: 1, niv: 2, e: 88, so: 90, ap: 88, re: 90, cu: 90, co: .76, pr: 18, pe: 0, gr: 18, la: 0, po: 0 }, { an: 2, ok: 1, niv: 2, e: 80, so: 90, ap: 100, re: 90, cu: 80, co: 1, pr: 18, pe: 0, gr: 18, la: 0, po: 0 }]; domPrevCle = ''; return { avec, sans, couv: S.couverture, etat: S.piliers.appro.etat, g: domGrandeur('domaine.appro').etat, b: domBilans() }; });
    verifie(/^La réserve comble le manque, encore 2 ans environ\.$/.test(r.avec) && /réserve est vide/.test(r.sans) && r.couv < .9 && r.etat !== 'bon' && r.g !== 'bon' && r.b[1].etat.etat === 'moyen' && r.b[0].etat.etat === 'bon', JSON.stringify(r).slice(0, 700));
    await pg.evaluate(() => { domUi.plis.annees = true; domUi.plis['an:2'] = domUi.plis['note:mare'] = true; domUi.plis.jauges = domUi.plis.memoire = true; domUiOuvrir(true, 'bilans'); }); const t = await pg.locator('#domB').innerText(); verifie(/100 %, en puisant dans le grenier/.test(t) && !/note du cycle\s*\d/i.test(t), t.slice(0, 900)); await cap('bilans');
    await clic('tab:terres'); await clic('terre:mare'); const m = await pg.locator('.dfiche').innerText(); verifie(/Héritage de ce milieu : (bon|moyen|médiocre|mauvais)/.test(m) && m.indexOf('Ce qu’on y fait') < m.indexOf('État du milieu'), m.slice(0, 600)); await cap('terre'); return r.avec;
  } },
  // 8, 10. téléphone droit : bouton, vues, pépinière, invitation
  'téléphone droit': { p: partie({ seve: 1e7, total: 4e8 }), v: TEL, tel: true, async f({ pg, clic, cap }) {
    await pg.waitForFunction(() => /installer/.test($('toastN').textContent) && $('toast').classList.contains('on'), null, { timeout: 12000 }); await clic('#domBtn'); await pg.waitForTimeout(400); verifie(!await pg.evaluate(() => $('toast').classList.contains('on')), 'l’invitation reste sur le panneau');
    await pg.evaluate(() => { toastFile.length = 0; toast('Essai', 'Un message pendant la lecture.', 'Voir', null); }); await pg.waitForTimeout(500); verifie(await pg.evaluate(() => { const t = $('toast').getBoundingClientRect(); return [$('domH'), $('domX')].every(e => { const r = e.getBoundingClientRect(); return t.top > r.bottom || t.bottom < r.top; }); }), 'un message recouvre le titre ou la croix'); await clic('#domX');
    await pg.evaluate(() => { domAccueillir(); domUiControle(); }); await pg.waitForTimeout(300); const b = await pg.evaluate(() => [...$('domBtnT').children].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && getComputedStyle(e).display !== 'none'; }).map(e => e.textContent).join(' ')); verifie(/^Hameau [↗↘→]$/.test(b), 'bouton : ' + b); await cap('tel_parcelle');
    await clic('#shopBtn'); await pg.waitForTimeout(500); verifie(await pg.evaluate(() => getComputedStyle($('ready')).display === 'none' && !$('toast').classList.contains('on')), '« Lancer » ou un message sur la pépinière'); await cap('tel_pepiniere'); await clic('#shopBtn');
    await clic('#t-arbre'); await pg.waitForTimeout(500); verifie(await pg.evaluate(() => getComputedStyle($('next')).display === 'none' && getComputedStyle($('saison').parentNode).display === 'none' && nodeState(treeSel) === 'dispo'), 'hors de la parcelle, il ne reste pas que les ressources, ou l’arbre ne s’ouvre pas sur un savoir achetable'); await cap('tel_arbre'); await clic('#t-parcelle');
    const c = await pg.evaluate(() => [...document.querySelectorAll('.dock button,.hud button')].filter(e => e.offsetParent).map(e => [e.id, Math.round(e.getBoundingClientRect().width * 10) / 10, Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 43.9 || x[2] < 44)); verifie(!c.length, 'cibles trop petites : ' + JSON.stringify(c)); return b.replace(/\s+/g, ' ');
  } },
  'téléphone couché': { p: partie({ seve: 1e7, total: 4e8 }), v: COUCHE, tel: true, async f({ pg, clic, cap }) {
    await pg.evaluate(() => { domAccueillir(); for (const b of DOMX.terres) domRegler(b, { methode: b + '-trad', crans: 1 }); domUiControle(); toastFile.length = 0; $('toast').classList.remove('on'); }); await clic('#domBtn'); await pg.waitForTimeout(500);
    const m = () => pg.evaluate(() => { const r = e => e.getBoundingClientRect(), h = r($('domH')), t = r($('domTabs')), x = r($('domX')), B = r($('domB')); return { dock: getComputedStyle(document.querySelector('.dock')).display, ligne: Math.abs((h.top + h.bottom) / 2 - (t.top + t.bottom) / 2) < 12 && Math.abs((x.top + x.bottom) / 2 - (t.top + t.bottom) / 2) < 12 && h.right <= t.left + 1 && t.right <= x.left + 1, corps: B.height, bas: r($('domaine')).bottom <= innerHeight }; });
    const a = await m(); verifie(a.dock === 'none' && a.ligne && a.corps > 270 && a.bas, JSON.stringify(a)); await cap('couche_suivi'); await clic('tab:terres'); await clic('terre:prairie'); await cap('couche_terre'); await clic('#domX'); verifie(await pg.evaluate(() => getComputedStyle(document.querySelector('.dock')).display !== 'none'), 'la barre du bas ne revient pas');
    await clic('#shopBtn'); await pg.waitForTimeout(400); await cap('couche_pepiniere'); await clic('#shopX'); verifie(!await pg.evaluate(() => shop.classList.contains('on')), 'la pépinière ne se ferme pas'); await clic('#t-arbre'); await pg.waitForTimeout(500); await cap('couche_arbre'); return `contenu : ${Math.round(a.corps)} px de haut sur 390`;
  } },
  // le guide de départ : à chaque étape, la bulle montre un élément visible
  'guide de départ, téléphone': { v: TEL, tel: true, neuf: true, async f({ pg, clic, cap }) {
    const vise = () => pg.evaluate(() => { const e = TUTO[tutoStep].at(), r = e.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), t = $('tuto').getBoundingClientRect(); return { n: tutoStep, ok: !$('tuto').hidden && r.top >= 0 && r.bottom <= innerHeight && e.contains(p), sous: p && (p.id || p.className), bulle: t.top >= 0 && t.bottom <= innerHeight }; });
    await pg.waitForFunction(() => tutoShown === 0); await clic('#tutoOk'); await pg.evaluate(() => { G.seve = 50; drawShop(); }); await pg.waitForFunction(() => tutoShown === 1); await pg.waitForTimeout(500); await pg.evaluate(() => tutoTick()); let r = await vise(); verifie(r.ok && r.bulle, 'étape 2 : ' + JSON.stringify(r)); await cap('guide_2');
    await pg.evaluate(() => TUTO[1].at().click()); await pg.waitForFunction(() => tutoShown === 2); await pg.waitForTimeout(600); await pg.evaluate(() => tutoTick()); r = await vise(); verifie(r.ok && r.bulle, 'étape 3 : ' + JSON.stringify(r)); await cap('guide_3'); return 'étapes 2 et 3 visibles';
  } }
};

(async () => {
  await new Promise(f => serveur.listen(+process.env.PORT || 0, f)); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const url = 'http://localhost:' + serveur.address().port, nav = await chromium.launch(); let rate = 0;
  for (const nom in CAS) {
    if (process.env.CAS && !nom.includes(process.env.CAS)) continue; const c = CAS[nom], ctx = await nav.newContext({ viewport: c.v, isMobile: !!c.tel, hasTouch: !!c.tel }), pg = await ctx.newPage(), err = [];
    pg.setDefaultTimeout(15000); pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
    await pg.route(/supabase\.co/, r => r.abort()); await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
    await pg.addInitScript(([p, neuf]) => { if (!neuf) localStorage.setItem('sylve-tuto', 'done'); if (p && !localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, [c.p || null, !!c.neuf]);
    const clic = async s => { const e = pg.locator(s[0] === '#' ? s : `#domaine [data-f="${s}"]`); for (let i = 0; ; i++) try { await e.scrollIntoViewIfNeeded(); await (c.tel ? e.tap() : e.click()); return; } catch (x) { if (i > 1 || !/not attached/.test(x.message)) throw x; } };
    const annees = k => pg.evaluate(k => { for (let i = 0; i < k * 720; i++) { const r = rates(); G.seve += r.S * 5; G.total += r.S * 5; agrTick(5, r.h); G.time += 5; seasonTick(); usureEnvoi(); domUiTic(); } }, k);
    const cap = async t => { if (CAP) { await pg.waitForTimeout(350); await pg.screenshot({ path: path.join(CAP, `p_${t}.png`) }); } };
    try { await pg.goto(url + '/?debug'); await pg.waitForFunction(() => document.getElementById('load').hidden); const dit = await c.f({ pg, clic, annees, cap }); verifie(!err.length, [...new Set(err)].join(' | ')); console.log(`réussi : ${nom} : ${dit}`); }
    catch (x) { rate++; if (CAP) await pg.screenshot({ path: path.join(CAP, 'echec.png') }).catch(() => {}); console.error(`ÉCHEC  : ${nom} : ${x.message}${err.length ? ' | ' + [...new Set(err)].join(' | ') : ''}`); }
    await ctx.close();
  }
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
