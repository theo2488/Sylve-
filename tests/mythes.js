// Animaux mythiques et arbres d'idées : règles (sans navigateur), puis le jeu (rencontre, écran illustré, cinématique, explosion, fiches, idées).
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/mythes.js [dossier du site]   (CAPTURES=dossier : garde des images)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), CAPT = process.env.CAPTURES || '';
const verifie = (ok, t) => { if (!ok) throw new Error(t); };
let rate = 0; const cas = async (nom, f) => { try { const r = await f(); console.log('réussi : ' + nom + (r ? ` (${r})` : '')); } catch (e) { rate++; console.error('ÉCHEC  : ' + nom + ' : ' + e.message); } };

// ---------- règles ----------
global.window = globalThis; require(path.join(racine, 'js/data.js')); require(path.join(racine, 'js/data-mythes.js')); require(path.join(racine, 'js/economy.js'));
const D = window.SYLVE, E = window.SYLVE_ECO, BY = {}; D.plantes.concat(D.animaux).forEach(o => { BY[o.id] = o; });
const TOUS = D.biomes.map(b => b.id), CAT = E.prodCatalogue(D.plantes, D.animaux), achats = Object.fromEntries(D.plantes.map(p => [p.id, 20])), partie = { milieux: TOUS, achetes: achats, presents: E.prodPresents(achats), savoirs: [] };
const ctx = plus => Object.assign({ ouverts: TOUS, saison: 'hiver', achats, vus: Object.fromEntries(D.animaux.map(a => [a.id, 1])), pluie: null, sain: true, sante: { eff: 20, share: {} }, mythes: {}, milieuDe: id => BY[id].biome }, plus);

async function regles() {
  await cas('données complètes', () => {
    verifie(E.MYTHE_IDS.length === 7 && new Set(E.MYTHE_IDS.map(id => E.MYTHES.animaux[id].b)).size === 7, 'sept mythiques, un par milieu');
    let n = 0, non = 0; const src = s => { n++; if (s.relu !== 'oui') non++; verifie(s.src && /^https:\/\//.test(s.lien) && ['oui', 'non'].includes(s.relu), 'source incomplète : ' + JSON.stringify(s)); };
    for (const id of E.MYTHE_IDS) { const M = D.mythes[id]; verifie(M && M.nom && M.indice && M.recit.length === 3 && M.mythe && M.sait.length && M.dessin && !BY[id], 'texte manquant : ' + id); M.mytheSrc.forEach(src); M.sait.forEach(src); }
    D.acceleration.faits.concat(D.acceleration.debats).forEach(src); for (const a in E.IDEES.arbres) { D.idees[a].debats.forEach(src); for (const id of E.IDEES.arbres[a]) { const T = D.idees.textes[id], N = E.IDEES.idees[id]; verifie(T && T.auteur && T.oeuvre && T.idee && N && N.need.every(x => E.IDEE_ARBRE[x] === a), 'idée incomplète : ' + id); src(T); } }
    return `${n} sources, dont ${non} signalées comme non relues`;
  });
  await cas('conditions', () => {
    const bon = { gevaudan: { saison: 'hiver' }, dodo: { saison: 'ete' }, taureau: { saison: 'printemps' }, kraken: { pluie: 10 }, oiseaufeu: { saison: 'automne' }, vouivre: { saison: 'ete' }, gaia: { mythes: Object.fromEntries(E.MYTHE_IDS.filter(x => x !== 'gaia').map(x => [x, 1])) } };
    const faux = { gevaudan: { vus: {} }, dodo: { sain: false }, taureau: { ouverts: ['prairie'] }, kraken: { pluie: 700 }, oiseaufeu: { achats: {} }, vouivre: { sante: { eff: 20, share: { saule: .6 } } }, gaia: { mythes: { dodo: 1 } } };
    for (const id of E.MYTHE_IDS) { verifie(E.mythePret(id, ctx(bon[id])), id + ' devait pouvoir venir'); verifie(!E.mythePret(id, ctx(Object.assign({}, bon[id], faux[id]))), id + ' ne devait pas pouvoir venir'); verifie(!E.mythePret(id, ctx(Object.assign({}, bon[id], { ouverts: ['friche'].filter(b => id !== 'dodo') }))), id + ' est venu dans un milieu fermé'); }
    verifie(E.mytheCherche('oiseaufeu', ctx({ saison: 'automne' }), .5) === false && E.mytheCherche('oiseaufeu', ctx({ saison: 'automne' }), 1e-6) === true && E.mytheCherche('oiseaufeu', ctx({ saison: 'hiver' }), 1e-6) === null, 'recherche');
    verifie(E.MYTHES.chance < E.RAR[4][1], 'un mythique doit rester plus rare qu’un légendaire'); verifie(E.mythePrix(0) === E.MYTHES.prix[0] && E.mythePrix(1000) === 1000 * E.MYTHES.prix[1], 'prix');
  });
  await cas('explosion bornée', () => {
    for (const id of E.MYTHE_IDS) for (const s of [1, 1e6, 1e10, 1e11, 1e12]) { const x = E.mytheExplosion(id, s), M = E.MYTHES.animaux[id]; verifie(x.m >= E.MYTHES.mMin && x.m <= M.m && x.d >= M.d && x.d <= E.MYTHES.dureeMax && (x.m === E.MYTHES.mMin || s * x.m <= E.MYTHES.plafond * 1.0001), id + ' à ' + s + ' : ' + JSON.stringify(x)); verifie((x.m - 1) * x.d <= (M.m - 1) * M.d * 1.01, id + ' : le plafond a augmenté le gain'); }
    const r = E.mytheEffets({ prairie: 5 }, 40); verifie(r.prairie === 40 && r.friche === 40 && E.mytheEffets({ prairie: 5 }, 3).prairie === 5, 'l’explosion ne se multiplie pas avec les autres effets');
  });
  await cas('sans mythique, règles inchangées', () => {
    const base = { seve: { friche: 1.2 } }; verifie(E.ideesEffets({}, 'gevaudan') === null && E.ideesEffets({ usage: { on: 0, t: 3 } }, 'gevaudan') === null && E.ideesFacteurs(base, null, null, TOUS) === base && E.ideesFacteurs(null, null, null, TOUS) === null, 'sans idée appliquée, les facteurs doivent rester ceux du domaine');
    const a = E.production(CAT, partie), b = E.production(CAT, Object.assign({ mythes: E.mytheBonus({}) }, partie)); verifie(a.S === b.S && a.A === b.A && a.C === b.C && a.perm === b.perm, 'production différente');
  });
  await cas('chaque idée a un avantage et une contrepartie', () => {
    const s = E.prodSante(CAT, partie), ref = E.production(CAT, partie); let n = 0;
    for (const id in E.IDEES.idees) { const e = E.ideesEffets({ [id]: { on: 1 } }, E.IDEE_ARBRE[id]); verifie(Object.values(e).flat().length >= 2, id + ' : un seul effet'); if (E.IDEE_ARBRE[id] !== 'gevaudan') continue; const p = E.production(CAT, partie, E.ideesFacteurs(null, e, null, TOUS, s, x => BY[x].biome)); for (const k of ['S', 'A', 'C']) verifie(p[k] / ref[k] > .6 && p[k] / ref[k] < 1.7, `${id} : ${k} ×${p[k] / ref[k]}`); n++; }
    // au plus quatre idées à la fois : la meilleure combinaison pour la sève reste modérée
    const L = E.IDEES.arbres.gevaudan; let max = 0; for (let m = 1; m < 256; m++) { const c = L.filter((x, i) => m >> i & 1); if (c.length > E.IDEES.max) continue; const e = E.ideesEffets(Object.fromEntries(c.map(x => [x, { on: 1 }])), 'gevaudan'); max = Math.max(max, E.production(CAT, partie, E.ideesFacteurs(null, e, null, TOUS, s, x => BY[x].biome)).S / ref.S); }
    verifie(max < 1.8, 'la meilleure combinaison multiplie la sève par ' + max); return `meilleure combinaison : sève ×${max.toFixed(2)}`;
  });
  await cas('hameau : les idées agissent, et restent bornées', () => {
    const essai = (id, st) => { const mem = {}; TOUS.forEach(b => { mem[b] = { m: 70, an: 0, prov: 0, n: 70 }; }); const A = Object.assign({ t: 0 }, E.agrAccueil({ t: 0, mem }, 0)); A.dom = E.domNeuf(A.mem, 'equilibre', 0); const C = { ouverts: TOUS, mode: 'equilibre', idees: E.ideesEffets(id ? { [id]: { on: 1 } } : {}, 'oiseaufeu') };
      for (const b of E.DOMAINE.terres) E.domAgir(A, C, { t: 'regler', b, met: b + st, cr: 1 }); E.domAvance(A, C, 0, 4 * E.AGR.an); A.h = 4 * E.AGR.an; const T = E.domTravail(A.dom, C, A.h), N = E.domHameau(A.dom, C, A.h, T); return JSON.stringify([T.bras, N.total, N.besoins, E.domPlafond(N, C), E.domCroissance(A, C)[2].faut, A.dom.mil.mare.ph]) ; };
    const muettes = E.IDEES.arbres.oiseaufeu.filter(id => id !== 'journee' && essai(id, '-int') === essai(null, '-int')); verifie(!muettes.length, 'sans effet mesurable : ' + muettes);
    verifie(E.DOMAINE.dot * E.DOMAINE.hameau[3].vivres * E.IDEES.idees.besoins.e.dot <= E.DOMAINE.grenier[0] * E.DOMAINE.hameau[2].vivres * E.IDEES.idees.besoins.e.besoins && E.DOMAINE.dot * E.DOMAINE.hameau[2].vivres * E.IDEES.idees.besoins.e.dot <= E.DOMAINE.grenier[1], '« besoins » rendrait un niveau impossible à atteindre');
  });
  // La grande accélération : preuve de sortie sur un échantillon (la preuve complète : node tools/mythes.js --acceleration)
  await cas('accélération : on en sort toujours', () => {
    const { jouer, PLANS } = require(path.join(racine, 'tools/mythes.js')); let n = 0, max = 0;
    for (const mem of [0, 95]) for (const mode of ['paisible', 'exigeant']) for (const avant of ['repos', 'trad']) for (const ouverts of [null, ['friche']]) { const r = jouer({ mem, niv: 1, mode, viv: 0, avant, ouverts, plan: PLANS.court }, 4); n++; max = Math.max(max, r.sortie || 99); verifie(r.sortie && r.rendu && r.sain && r.refus && r.niv === 1 && (mode !== 'paisible' || r.f >= 1), JSON.stringify([mem, mode, avant, ouverts, r.sortie, r.rendu, r.refus, r.f])); }
    const f = jouer({ mem: 0, niv: 1, mode: 'exigeant', viv: 0, avant: 'repos', plan: PLANS.prudent, des: 20 }, 10); verifie(f.sortie, 'inaction de cinq ans : pas de sortie'); return `${n} cas, ${max} saisons au plus`;
  });
  await cas('accélération : ×10 et ×100 se distinguent, sommeil, absence', () => {
    const { jouer } = require(path.join(racine, 'tools/mythes.js')), P = E.ACC.paliers, fixe = k => { E.ACC.paliers = [k]; try { return jouer({ mem: 64, niv: 2, mode: 'equilibre' }, 3).L[2]; } finally { E.ACC.paliers = P; } }, a = fixe(10), b = fixe(100), s = jouer({ mem: 64, niv: 2, mode: 'equilibre', sans: true }, 3).L[2];
    verifie(a.mare > s.mare + 20 && b.x > a.x * 5 && b.vase > a.vase * 3 && b.mare <= 100, JSON.stringify([s, a, b]));
    const mem = {}; TOUS.forEach(x => { mem[x] = { m: 64, an: 0, prov: 0, n: 64 }; }); const A = { accueil: 1, h: 0, mem, dom: E.domNeuf(mem, 'equilibre', 0) }, C = { ouverts: TOUS, mode: 'equilibre', acc: E.accNeuf() }; E.accDemarre(A.dom, C.acc, 0);
    const fige = JSON.stringify([A, C]); E.domPrevoir(A, C, 1); E.domApercu(A, C, { t: 'acc', id: 'mesurer' }); E.domApercu(A, C, { t: 'dormir' }); verifie(JSON.stringify([A, C]) === fige, 'un aperçu a modifié la partie');
    const va = n => { for (let i = 0; i < n; i++) { E.domAvance(A, C, A.h, A.h + E.SEASON_T); A.h += E.SEASON_T; } }; C.absent = true; va(8); verifie(C.acc.el === 8 && C.acc.pal === 0, 'absence : l’Élan vient, le palier ne monte pas'); C.absent = false; va(8); verifie(C.acc.pal === 2, 'palier');
    E.domAgir(A, C, { t: 'dormir' }); va(4); const el = C.acc.el; va(8); verifie(A.dom.dort === 2 && C.acc.el === el && C.acc.on === 1 && !E.domAgir(A, C, { t: 'acc', id: 'mesurer' }).ok, 'le sommeil ne doit rien faire avancer'); E.domAgir(A, C, { t: 'reveiller' }); va(2); verifie(E.ACC.terres.every(x => A.dom.terres[x].met === x + '-int'), 'au réveil, le verrou est toujours là');
  });
}

// ---------- le jeu ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => { const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
const PARTIE = { v: 5, seve: 9e6, rec: 3e6, emerv: 500, total: 6e8, time: 100, life: 1e9, bought: { trefle: 20, sauge: 15, chene: 15, hetre: 15, roseau: 9 }, unl: TOUS, humus: 900, humusAll: 900, runs: 2, nodes: ['humus_vivant'], mode: 'paisible', agr: { t: 9000, cyc: 100 } };
let nav, url;
async function page(o, f) {
  const c = await nav.newContext({ viewport: { width: o.w || 1280, height: o.h || 800 }, isMobile: !!o.tel, hasTouch: !!o.tel, reducedMotion: o.reduit ? 'reduce' : 'no-preference' }), pg = await c.newPage(), err = []; pg.setDefaultTimeout(60000);
  pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
  await pg.route(/supabase\.co/, r => r.abort()); if (!o.trois) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
  try {
    await pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); if (!localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify(Object.assign({}, p, { t: Date.now() - (p.absence || 0) * 1000 }))); }, Object.assign({}, PARTIE, o.partie));
    await pg.goto(url + '/?q=0'); await pg.waitForFunction(() => document.getElementById('load').hidden); const r = await f(pg); verifie(!err.length, [...new Set(err)].join(' | ')); return r;
  } finally { await c.close(); }
}
const photo = (pg, n) => CAPT ? pg.screenshot({ path: path.join(CAPT, n + '.png') }) : null;
// aucun débordement horizontal, aucun texte sous 13 px, cibles d'au moins 44 px dans la zone donnée
const mesure = (pg, zone) => pg.evaluate(z => {
  const el = document.querySelector(z), L = []; if (el.scrollWidth > el.clientWidth + 1) L.push(`débordement de ${el.scrollWidth - el.clientWidth} px`);
  for (const x of el.querySelectorAll('*')) { if (!x.offsetParent) continue; if ([...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 12.99) L.push('texte trop petit : ' + x.textContent.slice(0, 30)); if (x.matches('button') && (x.offsetHeight < 43.5 || x.offsetWidth < 43.5)) L.push(`cible trop petite : ${x.textContent.slice(0, 30)} (${x.offsetWidth} × ${x.offsetHeight})`); }
  return L;
}, zone);

async function jeu() {
  await cas('sans 3D : attente, écran illustré, explosion, bonus, fiche', () => page({ partie: { mythes: { att: 'gevaudan' } } }, async pg => {
    const b = await pg.evaluate(() => ({ t: $('encBtn').textContent, m: $('encBtn').dataset.mode, S: rates().S, s: G.seve })); verifie(b.m === 'mythe' && /mythique/.test(b.t) && !/Bête/.test(b.t), 'bouton : ' + JSON.stringify(b)); await photo(pg, 'attente');
    await pg.focus('#encBtn'); await pg.keyboard.press('Enter'); await pg.waitForFunction(() => $('mytheEcran').open); verifie(await pg.evaluate(() => document.activeElement === $('mytheOk') && G.mythes.att === 'gevaudan' && !G.mythes.vus.gevaudan), 'l’écran doit prendre le focus, et rien n’est acquis avant la fin'); await pg.waitForTimeout(300); await photo(pg, 'ecran'); verifie(!(await mesure(pg, '#mytheEcran')).length, 'écran : ' + await mesure(pg, '#mytheEcran'));
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !$('mytheEcran').open);
    const a = await pg.evaluate(() => ({ S: rates().S, vus: G.mythes.vus.gevaudan, att: G.mythes.att, n: G.enc.buffs.filter(x => x.my).length, r: $('mytheR').hidden, sauve: JSON.parse(localStorage.getItem('sylve-save-v1')).mythes, calme: seveCalme(rates()) }));
    verifie(a.vus === 1 && a.att === null && a.n === 1 && !a.r && a.sauve.vus.gevaudan === 1, 'après : ' + JSON.stringify(a)); verifie(Math.abs(a.S / b.S / 40 - 1) < .15 && Math.abs(a.calme / b.S - 1) < .12, `la sève passe de ${b.S} à ${a.S} (calme ${a.calme})`);
    await pg.waitForTimeout(500); await photo(pg, 'explosion');
    await pg.click('#t-herbier'); await pg.click('[data-hp=mythes]'); await pg.waitForTimeout(400); await photo(pg, 'herbier'); verifie(await pg.evaluate(() => $('mythesListe').children.length === 7 && $('mythesListe').querySelectorAll('.vu').length === 1 && !/Dodo|Kraken|Gaïa/.test($('mythesListe').textContent) && $('herbList').offsetParent === null), 'herbier : sept cartes, une seule nommée'); verifie(!(await mesure(pg, '#vHerb')).length, 'herbier : ' + await mesure(pg, '#vHerb'));
    await pg.click('[data-mythe=gevaudan]'); await pg.waitForTimeout(500); await photo(pg, 'fiche'); verifie(await pg.evaluate(() => { const t = fB.textContent; return t.indexOf('Le mythe') > 0 && t.indexOf('Ce que l’on sait') > t.indexOf('Le mythe') && document.activeElement === $('fX'); }), 'fiche'); verifie(!(await mesure(pg, '#fB')).length, 'fiche : ' + await mesure(pg, '#fB'));
    await pg.click('[data-mythe-revoir]'); await pg.waitForFunction(() => $('mytheEcran').open); await pg.click('#mytheOk'); verifie(await pg.evaluate(() => G.mythes.vus.gevaudan === 1 && G.enc.buffs.filter(x => x.my).length === 1), 'revoir ne donne rien de plus');
  }));
  await cas('avec 3D : cinématique du moteur, une seule fin, Échap, garde', () => page({ trois: true, partie: { mythes: { att: 'oiseaufeu' } } }, async pg => {
    await pg.evaluate(() => { window.essai = { stop: 0 }; SylveScene.mythe = (id, o) => { essai.id = id; essai.fin = o.fin; return true; }; SylveScene.mytheStop = () => { essai.stop++; const f = essai.fin; if (f) f({ id: essai.id, passe: true }); return true; }; });
    await pg.click('#encBtn'); await pg.waitForFunction(() => document.body.classList.contains('cine')); verifie(await pg.evaluate(() => essai.id === 'oiseaufeu' && $('story').classList.contains('on') && document.querySelector('.dock').inert), 'la scène ne prend pas l’écran'); await pg.waitForFunction(() => $('stTxt').textContent === D.mythes.oiseaufeu.recit[1]); // le récit avance
    await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.body.classList.contains('cine')); verifie(await pg.evaluate(() => { essai.fin({}); return essai.stop === 1 && G.mythes.vus.oiseaufeu === 1 && G.enc.buffs.filter(x => x.my).length === 1 && !document.querySelector('.dock').inert; }), 'une fin et une seule attendue');
    await pg.evaluate(() => { SylveScene.mythe = () => false; mytheLancer('oiseaufeu', true); }); verifie(await pg.evaluate(() => $('mytheEcran').open), 'si le moteur refuse, l’écran illustré prend le relais'); await pg.click('#mytheOk');
    await pg.evaluate(() => { delete SylveScene.mythe; mytheLancer('oiseaufeu', true); }); verifie(await pg.evaluate(() => $('mytheEcran').open), 'sans la méthode, l’écran illustré prend le relais');
  }));
  await cas('mouvements réduits : écran illustré', () => page({ trois: true, reduit: true, partie: { mythes: { att: 'kraken' } } }, async pg => { await pg.evaluate(() => { SylveScene.mythe = () => { throw new Error('la cinématique ne doit pas partir'); }; }); await pg.click('#encBtn'); verifie(await pg.evaluate(() => $('mytheEcran').open), 'écran attendu'); await pg.click('#mytheOk'); verifie(await pg.evaluate(() => G.mythes.vus.kraken === 1), 'rencontre non acquise'); }));
  await cas('absence : le mythique attend, l’explosion ne gonfle pas les gains', () => page({ partie: { absence: 28800, mythes: { att: 'dodo', vus: { kraken: 1 } }, enc: { buffs: [{ b: TOUS, m: 60, until: 9e5, my: 1 }] } } }, async pg => { const r = await pg.evaluate(() => ({ att: G.mythes.att, gain: G.total - 6e8, attendu: seveCalme(rates()) * 7200, my: rates().S / seveCalme(rates()) })); verifie(r.att === 'dodo' && r.my > 40, JSON.stringify(r)); verifie(r.gain < r.attendu * 1.6, `gain d’absence ${r.gain}, attendu environ ${r.attendu}`); }));
  await cas('piste : jamais sans elle, payée en Émerveillement, en attente sans frais, trouvée', () => page({ partie: { time: 2800, emerv: 1e9, enc: { seen: { cerf: 1 } } } }, async pg => {
    const r = await pg.evaluate(() => { const vrai = Math.random, pas = MYTHE_ECO.pas; Math.random = () => 1e-7; const R = { s: saison().id }; G.enc.next = 0; encTick(1); observe(); outing(); pisteTick(pas * 3); R.sans = G.mythes.att;
      pisteSuivre('dodo'); let e = G.emerv; pisteTick(pas); R.hors = G.emerv === e && !G.mythes.att && !G.mythes.q.dodo; pisteSuivre('gevaudan'); G.emerv = 5; pisteTick(pas); R.pauvre = G.emerv === 5 && !G.mythes.att; G.emerv = e = 1e9;
      Math.random = () => .5; pisteTick(pas - 1); R.tot = G.emerv === e; pisteTick(1); R.paye = e - G.emerv === mythePrixNow() && G.mythes.q.gevaudan === 1 && !G.mythes.att; Math.random = () => 1e-7; pisteTick(pas); Math.random = vrai;
      const s = migrate(JSON.parse(JSON.stringify(Object.assign({ v: 5 }, G)))); return Object.assign(R, { att: G.mythes.att, piste: G.mythes.piste, q: s.mythes.q.gevaudan }); });
    verifie(r.s === 'hiver' && r.sans === null && r.hors && r.pauvre && r.tot && r.paye && r.att === 'gevaudan' && r.piste === null && r.q === 2, JSON.stringify(r)); }));
  await cas('piste : la page de l’herbier', () => page({ w: 390, h: 780, tel: true, partie: { time: 2800, emerv: 1e6, enc: { seen: { cerf: 1 } } } }, async pg => {
    await pg.click('#t-herbier'); await pg.click('[data-hp=mythes]'); const b = '[data-piste=gevaudan]', carte = '[data-mc=gevaudan] .mpiste'; verifie(/réunis/.test(await pg.textContent(carte)) && /0,1/.test(await pg.textContent('#mythesTxt')) && /conséquences/.test(await pg.textContent('[data-mc=kraken]')), 'avant'); await pg.focus(b); await pg.keyboard.press('Enter');
    verifie(await pg.evaluate(() => G.mythes.piste === 'gevaudan' && document.activeElement.dataset.piste === 'gevaudan' && !$('pisteR').hidden), 'suivre, sans perdre le focus'); verifie(/sur sa piste/.test(await pg.textContent(carte)), 'carte'); await pg.$eval(b, x => x.scrollIntoView({ block: 'center' })); await pg.waitForTimeout(400); await photo(pg, 'tel-piste'); verifie(!(await mesure(pg, '#vHerb')).length, 'mesure : ' + await mesure(pg, '#vHerb'));
    await pg.click(b); verifie(await pg.evaluate(() => G.mythes.piste === null && $('pisteR').hidden), 'abandonner'); }));
  await cas('arbres d’idées : fermés, ouverts, étudier, appliquer, limites', async () => {
    await page({}, async pg => { await pg.click('#t-arbre'); verifie(await pg.evaluate(() => $('treeTabs').children.length === 2), 'aucun arbre d’idées avant la rencontre'); });
    await page({ partie: { mythes: { vus: { gevaudan: 1, oiseaufeu: 1 } } } }, async pg => {
      await pg.click('#t-arbre'); await pg.click('[data-tt=gevaudan]'); await pg.waitForTimeout(300); await photo(pg, 'arbre-sans-maitre'); verifie(!(await mesure(pg, '.idees')).length, await mesure(pg, '.idees'));
      const p0 = await pg.evaluate(() => costOf(byId.chene, 30)); await pg.click('[data-idee=autogestion]'); await pg.evaluate(() => $('ideeInfo').querySelector('[data-idee-act]').click()); verifie(await pg.evaluate(() => G.humus >= 860 && G.humus < 880 && !G.mythes.idees.autogestion.on), 'étude'); await pg.evaluate(() => $('ideeInfo').querySelector('[data-idee-act]').click()); verifie(await pg.evaluate(p => Math.abs(costOf(byId.chene, 30) / p - .8) < .01 && projDur('mare') > 50, p0), 'effet sur les prix et les chantiers');
      await pg.evaluate(() => $('ideeInfo').querySelector('[data-idee-act]').click()); verifie(await pg.evaluate(() => G.mythes.idees.autogestion.on === 1), 'une idée appliquée le reste une saison'); await pg.evaluate(() => { G.agr.t += 901; buildIdees(); }); await pg.evaluate(() => $('ideeInfo').querySelector('[data-idee-act]').click()); verifie(await pg.evaluate(p => !G.mythes.idees.autogestion.on && costOf(byId.chene, 30) === p, p0), 'mise de côté');
      const n = await pg.evaluate(() => { G.humus = 5000; const L = IDEES_ECO.arbres.gevaudan; for (let k = 0; k < 3; k++) L.forEach(id => { if (!ideeEtudiee(id)) ideeAgir(id); }); L.forEach(id => { if (!ideeEnCours(id)) ideeAgir(id); }); return [L.filter(ideeEtudiee).length, ideesNb('gevaudan')]; }); verifie(n[0] === 8 && n[1] === 4, 'limite d’idées appliquées : ' + n);
      await pg.click('[data-tt=oiseaufeu]'); await pg.waitForTimeout(300); await photo(pg, 'arbre-plume'); verifie(/pas encore de hameau/.test(await pg.textContent('#ideesIntro')), 'le hameau manquant doit être dit');
      const h = await pg.evaluate(() => { const r0 = rates().C; domAccueillir(); const b0 = domResume().bras.dispo, c0 = rates().C; ideeAgir('commun'); ideeAgir('commun'); ideeAgir('journee'); ideeAgir('journee'); return { b0, b1: domResume().bras.dispo, c: rates().C / c0, besoins: domResume().besoins }; }); verifie(Math.abs(h.b1 / h.b0 - 1) < .001 && Math.abs(h.c - 1.3) < .02 && Math.abs(h.besoins - 8.8) < .01, 'hameau : ' + JSON.stringify(h));
      await pg.click('[data-tt=rang]'); verifie(await pg.evaluate(() => $('rankTree').offsetParent && !$('ideesArbre').offsetParent), 'retour au classement'); await pg.click('[data-tt=savoirs]'); verifie(await pg.evaluate(() => $('tree').offsetParent && !$('ideesArbre').offsetParent), 'retour aux savoirs');
    });
  });
  await cas('Kraken : annonce, verrou, sortie, choix rendus', () => page({ partie: { mythes: { att: 'kraken' }, agr: { t: 9000, cyc: 100, accueil: 1, h: 100, h0: 0, dom: { niv: 1, viv: 10, terres: { friche: { met: 'friche-trad', cr: 1, ja: 1 }, prairie: { met: 'prairie-trad', cr: 1 } } } } } }, async pg => {
    await pg.click('#encBtn'); await pg.click('#mytheOk'); await pg.waitForFunction(() => $('accEcran').open); await pg.waitForTimeout(300); await photo(pg, 'acc-annonce'); verifie(/imposé/.test(await pg.textContent('#accT')) && !/[{}]/.test(await pg.textContent('#accT')) && !(await mesure(pg, '#accEcran')).length, 'annonce');
    const v = await pg.evaluate(() => ({ t: window.SYLVE_ECO.ACC.terres.map(b => G.agr.dom.terres[b].met), r: [domRegler('friche', { methode: null }), domRegler('prairie', { methode: 'prairie-trad' }), domRegler('friche', { crans: 1 })].map(x => x.raison), texte: domRegler('friche', { methode: null }).texte, k: G.enc.buffs.filter(x => x.my).length, n: G.agr.dom.niv })); verifie(v.t.every(x => /-int$/.test(x)) && v.r.every(x => x === 'verrou') && v.texte && v.k === 1 && v.n === 1, JSON.stringify(v));
    await pg.click('#accVoir'); await pg.waitForTimeout(400); await photo(pg, 'acc-arbre'); verifie(await pg.evaluate(() => treeTab === 'kraken' && $('ideesArbre').querySelectorAll('[data-acc]').length === 8), 'arbre'); verifie(!(await mesure(pg, '.idees')).length, await mesure(pg, '.idees'));
    await pg.evaluate(() => domUiOuvrir(true, 'terres')); await pg.waitForTimeout(500); await photo(pg, 'acc-domaine'); verifie(await pg.evaluate(() => !$('domAcc').hidden && $('domAcc').offsetHeight > 40), 'rappel dans le domaine'); await pg.evaluate(() => domUiOuvrir(false));
    const f = await pg.evaluate(() => { const L = ['mesurer', 'prairie', 'mare', 'friche', 'sortir'], pas = []; for (let s = 0; s < 12 && L.length; s++) { agrAvance(900, false); while (L.length && accFaire(L[0])) L.shift(); pas.push(L.length); } const t = G.agr.dom.terres; return { reste: L.length, s: pas.length, f: t.friche, p: t.prairie, on: G.agr.acc.on, libre: domRegler('mare', { methode: 'mare-trad', crans: 1 }).ok, h: $('domAcc').hidden }; });
    verifie(f.reste === 0 && f.s === 9 && f.f.met === 'friche-trad' && f.f.cr === 1 && f.f.ja === 1 && f.p.met === 'prairie-trad' && f.on === 2 && f.libre && f.h, JSON.stringify(f));
  }));
  await cas('Kraken sans hameau : l’arbre attend l’accueil', () => page({ partie: { mythes: { att: 'kraken' } } }, async pg => { await pg.click('#encBtn'); await pg.click('#mytheOk'); await pg.waitForFunction(() => $('accEcran').open); verifie(/pas encore de hameau/.test(await pg.textContent('#accT')) && await pg.evaluate(() => G.agr.acc.on === 0), 'attente'); await pg.click('#accOk'); await pg.evaluate(() => { domAccueillir(); }); await pg.waitForFunction(() => $('accEcran').open); verifie(await pg.evaluate(() => G.agr.acc.on === 1 && G.agr.dom.terres.friche.met === 'friche-int'), 'début à l’accueil'); }));
  await cas('téléphone', () => page({ w: 390, h: 780, tel: true, partie: { mythes: { vus: { gevaudan: 1, oiseaufeu: 1, taureau: 1 }, att: 'vouivre' } } }, async pg => {
    await photo(pg, 'tel-attente'); await pg.click('#encBtn'); await pg.waitForTimeout(300); await photo(pg, 'tel-ecran'); verifie(!(await mesure(pg, '#mytheEcran')).length, 'écran : ' + await mesure(pg, '#mytheEcran')); await pg.click('#mytheOk'); await pg.waitForTimeout(500); await photo(pg, 'tel-explosion');
    await pg.click('#t-herbier'); await pg.click('[data-hp=mythes]'); await pg.waitForTimeout(400); await photo(pg, 'tel-herbier'); verifie(!(await mesure(pg, '#vHerb')).length, 'herbier : ' + await mesure(pg, '#vHerb')); await pg.evaluate(() => openMythe('taureau')); await pg.waitForTimeout(500); await photo(pg, 'tel-fiche'); verifie(!(await mesure(pg, '#fB')).length, 'fiche : ' + await mesure(pg, '#fB')); await pg.evaluate(() => closeFiche());
    await pg.click('#t-arbre'); await pg.click('[data-tt=oiseaufeu]'); await pg.waitForTimeout(400); await photo(pg, 'tel-arbre'); verifie(!(await mesure(pg, '#vTree')).length, 'arbre : ' + await mesure(pg, '#vTree')); await pg.click('[data-idee=besoins]'); await pg.waitForTimeout(700); await photo(pg, 'tel-idee');
    await pg.evaluate(() => { domAccueillir(); G.agr.acc = null; accKraken(); }); await pg.waitForFunction(() => $('accEcran').open); await pg.waitForTimeout(300); await photo(pg, 'tel-acc-annonce'); await pg.click('#accVoir'); await pg.waitForTimeout(500); await photo(pg, 'tel-acc'); verifie(!(await mesure(pg, '#vTree')).length, 'accélération : ' + await mesure(pg, '#vTree'));
  }));
}
(async () => {
  await regles(); await new Promise(f => serveur.listen(+process.env.PORT || 0, f)); url = 'http://localhost:' + serveur.address().port;
  try { nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); await jeu(); } catch (e) { rate++; console.error('ÉCHEC  : ' + e.message); } finally { if (nav) await nav.close(); serveur.close(); }
  process.exit(rate ? 1 : 0);
})();
