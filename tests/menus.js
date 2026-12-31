// Les mêmes menus et les mêmes fonctions pour tous les joueurs : le même parcours, joué par de vrais gestes (souris, doigt ou clavier), sur une
// matrice d'écrans et de réglages. À chaque geste : le bouton est dans l'écran, visible et pas recouvert (elementFromPoint) ; ensuite, l'action a
// réellement eu lieu. À la fin, les résultats de tous les joueurs sont comparés : une fonction qui répond autrement chez l'un d'eux est une faute.
// Différences voulues, écrites dans PREVU : le classement hors compte, le bouton « Suivre » (3D seulement).
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/menus.js [dossier du site] ; CAS=320 ne joue que ces joueurs ; CAPTURES=/dossier garde une image par faute ;
// NAVIGATEUR=firefox ou webkit ; COMPLET=1 ajoute un joueur en 3D (très lent sans carte graphique ; la 3D a son essai : tests/navigateur.js) ; FILES : joueurs en même temps (3).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), CAP = process.env.CAPTURES, NAVIGATEUR = process.env.NAVIGATEUR || 'chromium';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});

// ---------- les joueurs ----------
// g : geste (souris, doigt, clavier). v : version de la sauvegarde. compte : connecté, sur un faux serveur. zoom : fenêtre réelle à 200 %.
const JOUEURS = [
  { nom: '320×568 doigt', w: 320, h: 568, g: 'doigt' },
  { nom: '360×740 doigt, sauvegarde v3', w: 360, h: 740, g: 'doigt', v: 3 },
  { nom: '390×844 doigt, connecté', w: 390, h: 844, g: 'doigt', compte: true },
  { nom: '412×915 doigt, sombre', w: 412, h: 915, g: 'doigt', sombre: true },
  { nom: '768×1024 doigt', w: 768, h: 1024, g: 'doigt' },
  { nom: '640×360 doigt, couché', w: 640, h: 360, g: 'doigt' },
  { nom: '844×390 doigt, couché, mouvement réduit', w: 844, h: 390, g: 'doigt', reduit: true },
  { nom: '640×360 clavier, zoom 200 %', w: 640, h: 360, g: 'clavier', zoom: true },
  { nom: '960×540 souris, zoom 200 %', w: 960, h: 540, g: 'souris', zoom: true, v: 4 },
  { nom: '1280×720 clavier, mouvement réduit', w: 1280, h: 720, g: 'clavier', reduit: true },
  { nom: '1280×720 souris, connecté, sombre', w: 1280, h: 720, g: 'souris', compte: true, sombre: true },
  { nom: '1920×1080 souris', w: 1920, h: 1080, g: 'souris' },
  { nom: '390×844 doigt, 3D', w: 390, h: 844, g: 'doigt', d3: true }
];
const PREVU = { 'classement : place': j => !!j.compte, 'fiche animal : suivre': j => !!j.d3 };

// ---------- les parties ----------
const NEUF = ['friche', 'prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'], mem = L => Object.fromEntries(L.map(b => [b, { m: 80, an: 2, prov: 0, n: 80 }]));
const MILIEU = { v: 5, seve: 9e6, rec: 3e7, emerv: 90000, total: 4e8, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9 }, unl: ['friche', 'prairie', 'mare'], seen: ['bocage'], humus: 5, humusAll: 60, runs: 1, nodes: ['floraison', 'humus_vivant', 'recolte', 'auxiliaires'],
  mode: 'equilibre', enc: { next: 9e5, pity: 0, seen: { machaon: 1 }, coll: .01, outings: 0, buffs: [], pending: { id: 'machaon', r: 0 } } };
const FIN = { v: 5, seve: 9e9, rec: 5e10, emerv: 90000, total: 6e9, time: 100, bought: { aubepine: 40, trefle: 60, sauge: 60, roseau: 40 }, unl: NEUF, seen: NEUF, humus: 400, humusAll: 900, runs: 3, nodes: ['floraison', 'humus_vivant'], mode: 'equilibre',
  deg: { bocage: { left: null } }, pest: { id: 'aubepine', left: 900 }, enc: { next: 9e5, pity: 0, seen: { machaon: 2 }, coll: .02, outings: 0, buffs: [], pending: null },
  mythes: { vus: { gevaudan: 1, oiseaufeu: 1 }, q: {}, idees: {}, att: null, piste: null }, agr: { t: 9000, cyc: 100, dur: 9000, m: {}, mem: mem(NEUF), pays: 75 } };

// ---------- le faux serveur de comptes ----------
const UID = '11111111-1111-4111-8111-111111111111', b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), TETES = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const compteUser = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'essai@exemple.fr', created_at: '2026-12-01T10:00:00Z', app_metadata: {}, user_metadata: {} };
const session = () => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: compteUser }; };
function fauxServeur(r) {
  const q = r.request(), u = new URL(q.url()), rep = (corps, tetes) => r.fulfill({ status: 200, headers: Object.assign({}, TETES, tetes), contentType: 'application/json', body: JSON.stringify(corps) });
  if (q.method() === 'OPTIONS') return rep({});
  if (u.pathname.endsWith('/settings')) return rep({ external: { email: true } });
  if (u.pathname.endsWith('/verify')) return rep(session());
  if (u.pathname.endsWith('/user')) return rep(compteUser);
  if (u.pathname.includes('/profiles')) return rep({ pseudo: 'essai' });
  if (u.pathname.includes('/saves') || u.pathname.endsWith('/otp')) return rep(null);
  if (u.pathname.includes('/leaderboard')) return rep([{ pseudo: 'cime', total: 9e12, biomes: 9, species: 60, jetons: 2 }], { 'content-range': '0-0/2' });
  return rep(u.pathname.includes('/rpc/') ? null : []);
}

// ---------- un joueur ----------
// Ce qu'il y a sous le centre du bouton : '' si c'est bien lui, sinon ce qui empêche de l'atteindre.
function sonde(e) {
  const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || !r.height || s.visibility === 'hidden') return 'invisible';
  const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `hors de l’écran (${Math.round(x)}, ${Math.round(y)})`;
  const p = document.elementFromPoint(x, y); if (e.contains(p) || (p && p.contains(e) && p.tagName === 'LABEL')) return ''; const q = p && p.closest('[id]');
  return 'recouvert par ' + (q ? '#' + q.id : p && p.tagName);
}
// Le bouton ne bouge plus : un défilement en douceur doit être fini avant d'appuyer, sinon le geste tombe à côté (machine lente). Quatre secondes au plus.
const immobile = e => new Promise(f => { let av = '', n = 0; const t0 = performance.now(), voir = () => { const r = e.getBoundingClientRect(), k = r.left + ',' + r.top; n = k === av ? n + 1 : 0; av = k; if (n >= 3 || performance.now() - t0 > 4000) f(); else setTimeout(voir, 40); }; voir(); });
async function jouer(nav, url, j) {
  const fautes = [], vu = {}, err = [];
  const ctx = await nav.newContext({ viewport: { width: j.w, height: j.h }, hasTouch: j.g === 'doigt', isMobile: j.g === 'doigt' && NAVIGATEUR !== 'firefox', deviceScaleFactor: j.zoom ? 2 : 1, reducedMotion: j.reduit ? 'reduce' : 'no-preference', colorScheme: j.sombre ? 'dark' : 'light' }), pg = await ctx.newPage();
  if (process.env.LENT && NAVIGATEUR === 'chromium') await (await ctx.newCDPSession(pg)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.LENT }); // imite une machine lente
  pg.setDefaultTimeout(j.d3 ? 60000 : 12000); pg.on('pageerror', e => err.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
  await pg.route(/supabase\.co/, r => j.compte ? fauxServeur(r) : r.abort()); if (!j.d3) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
  await pg.route(/\/vide$/, r => r.fulfill({ contentType: 'text/html', body: 'vide' })); await pg.goto(url + '/vide');
  let partie = '', ncap = 0;
  const pause = ms => pg.waitForTimeout(j.d3 ? ms : Math.min(ms, 60)), lit = (f, a) => pg.evaluate(f, a);
  const faute = async t => { fautes.push(`${partie} : ${t}`); if (CAP) await pg.screenshot({ path: path.join(CAP, `${j.nom.replace(/[^\w×]+/g, '-')}_${++ncap}.png`) }); };
  const dit = (k, v) => { vu[partie + ' | ' + k] = v; };
  const exige = async (k, f, a) => { let ok = false; try { await pg.waitForFunction(f, a, { timeout: j.d3 ? 60000 : 5000 }); ok = true; } catch (e) { /* l'effet n'est pas venu */ } if (!ok) await faute(`${k} : le geste est resté sans effet`); return ok; };
  const calme = () => lit(() => { toastFile.length = 0; clearTimeout(toast.s); clearTimeout(toast.c); $('toast').classList.remove('on'); });
  // Un geste de joueur. Le bouton doit être atteignable tel quel ou en faisant défiler son panneau ; sinon c'est une faute, et le parcours continue.
  async function agir(k, sel) {
    const e = pg.locator(sel).first();
    try { await e.waitFor({ state: 'attached', timeout: 4000 }); } catch (x) { await faute(`${k} : absent (${sel})`); return false; }
    let s = 'invisible';
    for (const block of ['nearest', 'center', 'start', 'end', 'nearest', 'center']) { await e.evaluate((x, block) => x.scrollIntoView({ block }), block); await e.evaluate(immobile); s = await e.evaluate(sonde); if (!s) break; if (/#toast/.test(s)) await calme(); await pause(130); }
    if (s) { await faute(`${k} : ${s}`); await e.evaluate(x => x.click()); return false; }
    if (await e.evaluate(x => x.disabled === true)) { await faute(`${k} : grisé`); return false; }
    if (j.g === 'clavier') { await e.focus(); if (!await e.evaluate(x => x === document.activeElement)) await faute(`${k} : pas atteignable au clavier`); await pg.keyboard.press(await e.evaluate(x => x.type === 'radio') ? 'Space' : 'Enter'); }
    else { const b = await e.boundingBox(); if (!b) { await faute(`${k} : disparu`); return false; } const x = b.x + b.width / 2, y = b.y + b.height / 2; if (j.g === 'doigt') await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y); }
    return true;
  }
  // Quand un panneau est ouvert, la barre du bas peut s'effacer (téléphone couché) : le joueur ferme d'abord ce panneau.
  async function barre(k, id) {
    if (await lit(() => getComputedStyle(document.querySelector('.dock')).display === 'none')) for (const [p, x] of [['fiche', 'fX'], ['shop', 'shopX'], ['domaine', 'domX']]) if (await lit(p => $(p).classList.contains('on'), p)) { await agir('fermer ' + p, '#' + x); await pause(260); }
    return agir(k, '#' + id);
  }
  const ouvert = (id, oui = true) => exige(`${oui ? 'ouvrir' : 'fermer'} ${id}`, ([id, oui]) => document.getElementById(id).classList.contains('on') === oui, [id, oui]);
  async function ouvrir(nom, p, neuf) {
    partie = nom;
    await pg.goto(url + '/vide'); await lit(([p, neuf]) => { const c = Object.entries(localStorage).filter(x => /^sb-/.test(x[0])); localStorage.clear(); for (const [k, v] of c) localStorage[k] = v; if (!neuf) localStorage['sylve-tuto'] = 'done'; if (p) localStorage['sylve-save-v1'] = JSON.stringify(Object.assign(p, { t: Date.now() })); }, [p && Object.assign({}, p, { v: j.v || p.v, uid: j.compte ? UID : null }), neuf]);
    await pg.goto(url + '/?q=0'); await pg.waitForFunction(() => document.getElementById('load').hidden); await pg.waitForTimeout(j.d3 ? 1100 : 950); await calme();
    // les objectifs du cycle se tiennent pendant le parcours : leur message et leur Humus arrivent quand ils veulent, on les écarte de la comparaison
    await lit(vif => { goalTick = pestTick = () => {}; if (vif) { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{transition-property:none!important}'; document.head.append(s); } }, !j.d3);
  }

  try {
    // ---------- début de partie : le guide, le premier achat ----------
    await ouvrir('début', null, true);
    dit('avant l’heure : hameau et arbres d’idées cachés', await lit(() => $('domBtn').hidden && $('treeTabs').children.length === 2));
    await agir('guide 1, Compris', '#tutoOk'); await exige('guide 2', () => $('tutoN').textContent.startsWith('2')); await pg.waitForTimeout(500);
    await agir('guide 2, planter', '#shopList .buy:not([disabled])'); await exige('premier achat', () => Object.keys(G.bought).length > 0);
    await exige('guide 3', () => $('tutoN').textContent.startsWith('3')); await pg.waitForTimeout(500); await agir('guide 3, Compris', '#tutoOk'); await exige('guide : carte vue', () => tutoStep === 3);
    await barre('onglet Arbre', 't-arbre'); await exige('vue Arbre', () => view === 'arbre'); await pause(350);
    dit('terreau sans savoir', await lit(() => $('terreauL').hidden ? $('ninfo').querySelector('.go').textContent : $('terreauL').textContent)); await barre('onglet Parcelle', 't-parcelle');

    // ---------- milieu de partie ----------
    await ouvrir('milieu', MILIEU);
    if (j.compte) {
      await barre('Compte', 'acctBtn'); await ouvert('acct'); await exige('formulaire', () => cloudVu && !!$('acctEmail')); if (await lit(() => !Cloud.user())) { await pg.fill('#acctEmail', 'essai@exemple.fr'); await agir('recevoir un e-mail', '#acctForm button'); await pg.waitForSelector('#acctCode'); await pg.fill('#acctCode', '12345678'); await agir('me connecter', '#codeForm button'); }
      await exige('connexion', () => !!Cloud.user() && !!acct.querySelector('[data-act=sync]') && !!$('pseudoIn')); await pause(300); await agir('synchroniser', '[data-act=sync]'); await exige('synchronisation', () => /Partie synchronisée/.test(acct.textContent)); await barre('Compte', 'acctBtn'); await ouvert('acct', false);
    }
    // rencontre, chantier
    await agir('observer', '#encBtn'); await exige('observation', () => G.enc.seen.machaon === 2); await pause(250); await agir('message, Fiche', '#toastGo'); await exige('fiche de l’animal', () => ficheId === 'machaon' && fiche.classList.contains('on'));
    dit('fiche animal : suivre', await lit(() => !!$('fSuivre'))); await pause(350); await agir('fermer la fiche', '#fX'); await ouvert('fiche', false); await calme();
    if (await exige('sortie proposée', () => !$('encBtn').hidden && $('encBtn').dataset.mode === 'out')) { await agir('sortie naturaliste', '#encBtn'); await exige('sortie', () => G.obj.sorties === 1); } await pause(250); await calme();
    if (await lit(() => fiche.classList.contains('on'))) await agir('fermer la fiche', '#fX');
    await agir('carte du chantier', '#nxL'); await exige('fiche du chantier', () => ficheId === 'proj:bocage'); await pause(350); await agir('fermer la fiche', '#fX'); await pause(260);
    await agir('lancer le chantier', '#goBtn'); await exige('chantier lancé', () => G.proj && G.proj.b === 'bocage'); await pause(200); await calme();
    // pépinière
    if (!await lit(() => shop.classList.contains('on'))) await barre('Pépinière', 'shopBtn'); await ouvert('shop'); await pause(350);
    await agir('quantité ×10', '[data-q="10"]'); const n0 = await lit(() => G.bought.trefle); await agir('acheter', '[data-buy=trefle]'); await exige('achat de dix pieds', n => G.bought.trefle === n + 10, n0); await agir('quantité ×1', '[data-q="1"]');
    await agir('fiche depuis la pépinière', '#shopList .nm[data-open=sauge]'); await exige('fiche de la sauge', () => ficheId === 'sauge'); await pause(350); await agir('fermer la fiche', '#fX'); await pause(260);
    // arbre des savoirs et terreau : cinq Humus, un savoir à 3 et une couche à 2
    await barre('onglet Arbre', 't-arbre'); await exige('vue Arbre', () => view === 'arbre'); await pause(420);
    dit('terreau proposé à l’arrivée', await lit(() => [...document.querySelectorAll('[data-buy-node=terreau]')].filter(b => b.offsetParent && !b.disabled).length));
    await exige('terreau à l’écran dès l’arrivée, sans défiler', s => { const b = document.querySelector('[data-buy-node=terreau]'); return !!b && !new Function('return ' + s)()(b); }, sonde.toString());
    await agir('acquérir un savoir', '#ninfo .go'); await exige('savoir acquis', () => G.nodes.length === 5 && G.humus === 2); await pause(200);
    await agir('ajouter du terreau', '[data-buy-node=terreau]'); await exige('terreau ajouté', () => G.terreau === 1 && G.humus === 0);
    await agir('choisir le terreau dans l’arbre', '[data-n=terreau]' + (j.g === 'clavier' ? '' : ' .rond')); await exige('détail du terreau', () => /^Terreau/.test($('ninfo').textContent)); dit('détail du terreau', await lit(() => $('ninfo').textContent));
    await agir('choisir un savoir', '[data-n=pluie]' + (j.g === 'clavier' ? '' : ' .rond')); await exige('détail du savoir', () => /^Pluie/.test($('ninfo').textContent));
    // classement
    await agir('Classement', '[data-tt=rang]'); await exige('arbre des naturalistes', () => $('rankMe').textContent.length > 20); if (j.compte) await exige('place', () => /place sur/.test($('rankMe').textContent)); dit('classement : place', await lit(() => /place sur/.test($('rankMe').textContent)));
    if (!j.compte) { await agir('bouton de connexion du classement', '#rankLogin'); await ouvert('acct'); await pause(350); }
    else await barre('Compte', 'acctBtn'), await ouvert('acct'), await pause(350);
    // compte et préférences
    await agir('mode Paisible', 'input[name=mode][value=paisible]'); await exige('mode changé', () => G.mode === 'paisible'); await agir('mode Équilibré', 'input[name=mode][value=equilibre]'); await exige('mode rétabli', () => G.mode === 'equilibre');
    await agir('effacer, première demande', '[data-act=erase]'); await exige('effacement à confirmer', () => /Confirmer/.test(acct.querySelector('[data-act=erase]').textContent)); dit('partie toujours là', await lit(() => !!localStorage['sylve-save-v1']));
    await agir('confidentialité (visible)', '#acct a[href="confidentialite.html"]').catch(() => 0); await pg.waitForURL(/confidentialite/, { timeout: 8000 }).catch(() => faute('lien « Données et confidentialité » : sans effet'));

    // ---------- fin de partie ----------
    await ouvrir('fin', FIN);
    // alertes
    await exige('alertes affichées', () => !$('pestBtn').hidden && !$('tipBtn').hidden); await agir('ravageur', '#pestBtn'); await exige('ravageur soigné', () => !G.pest); await pg.waitForTimeout(350); await agir('restaurer', '#tipBtn'); await exige('restauration lancée', () => G.deg.bocage && G.deg.bocage.left > 0); await pause(250); await calme();
    if (await lit(() => getComputedStyle($('rangeBtn')).display !== 'none')) { await agir('ranger les notifications', '#rangeBtn'); await exige('notifications rangées', () => $('next').hidden); await pause(200); await agir('ramener les notifications', '#rangeBtn'); await exige('notifications ramenées', () => !$('next').hidden); }
    // milieux, visite, retour
    await barre('Milieux', 'bioBtn'); await ouvert('biomes'); await pause(300); await agir('choisir la mare', '#biomes [data-b=mare]'); await exige('fiche de la mare', () => ficheId === 'mare'); await pause(350); await agir('visiter', '#fB [data-visit]'); await exige('visite', () => SylveScene.current() === 'mare' && !busy); await pg.waitForTimeout(j.d3 ? 900 : 700);
    if (await lit(() => fiche.classList.contains('on'))) await agir('fermer la fiche', '#fX'), await pause(260); await calme(); await agir('retour à la parcelle', '#back'); await exige('retour', () => SylveScene.current() === 'ile' && !busy);
    // liste
    await barre('Liste', 'allBtn'); await ouvert('list'); await pause(300); await agir('choisir dans la liste', '#list [data-open=chene]'); await exige('fiche du chêne', () => ficheId === 'chene'); await pause(350); await agir('fermer la fiche', '#fX'); await pause(260);
    await barre('Recentrer', 'homeBtn');
    // herbier et mythiques
    await barre('onglet Herbier', 't-herbier'); await exige('herbier', () => view === 'herbier'); await pause(350); await agir('milieu de l’herbier', '[data-hb=foret]'); await exige('espèces de la forêt', () => !!document.querySelector('#herbList [data-open=chene]')); await agir('fiche depuis l’herbier', '#herbList .nm[data-open=chene]'); await exige('fiche du chêne', () => ficheId === 'chene' && fiche.classList.contains('on')); await pause(350); await agir('fermer la fiche', '#fX'); await pause(260);
    await agir('Mythiques', '[data-hp=mythes]'); await exige('page des mythiques', () => $('vHerb').classList.contains('mythique')); await agir('suivre une piste', '[data-piste]'); await exige('piste suivie', () => !!G.mythes.piste);
    await agir('légende d’un mythique', '[data-mythe=gevaudan]'); await ouvert('fiche'); await pause(350); await agir('fermer la fiche', '#fX'); await pause(260); await agir('Espèces', '[data-hp=especes]');
    // arbres d'idées
    await barre('onglet Arbre', 't-arbre'); await pause(420); for (const [a, id] of [['gevaudan', null], ['oiseaufeu', null]]) {
      await agir('arbre d’idées ' + a, `[data-tt=${a}]`); await exige('idées affichées', a => $('ideesArbre').querySelectorAll('[data-idee]').length > 3 && treeTab === a, a); await agir('choisir une idée', '#ideesArbre .inode.dispo'); await pause(300); const n = await lit(() => Object.keys(G.mythes.idees).length);
      await agir('étudier', '#ideeInfo [data-idee-act]'); await exige('idée étudiée', n => Object.keys(G.mythes.idees).length === n + 1, n); await agir('appliquer', '#ideeInfo [data-idee-act]'); await exige('idée appliquée', () => Object.values(G.mythes.idees).some(x => x.on)); }
    await agir('Savoirs', '[data-tt=savoirs]'); await pause(200);
    // Renouveau : demandé, puis annulé
    await agir('Renouveau', '#renewBtn'); await exige('Renouveau armé', () => renewEtat() !== 'repos'); await agir('annuler le Renouveau', '#renewNon'); await exige('Renouveau annulé', () => renewEtat() === 'repos');
    // domaine
    await barre('onglet Parcelle', 't-parcelle'); await pause(300); await calme(); await agir('Domaine', '#domBtn'); await ouvert('domaine'); await pause(350); await agir('accueillir', '[data-a=accueillir]'); await exige('hameau accueilli', () => !!G.agr.accueil); await pause(250);
    for (const t of ['hameau', 'savoirs', 'bilans', 'suivi', 'terres']) { await agir('rubrique ' + t, `#domTabs [data-v=${t}]`); await exige('rubrique ' + t, t => domUi.tab === t && $('domB').textContent.length > 60, t); }
    await agir('un territoire', '#domB [data-a=terre][data-v=prairie]'); await exige('territoire ouvert', () => domUi.b === 'prairie'); await pause(150);
    const complet = await lit(() => domUiComplet()); if (!complet) { await agir('gestion complète', '[data-a=ecran]'); await exige('gestion complète', () => domUiComplet()); await pause(150); }
    await agir('choisir une méthode', '#domB .dmeth[data-a=methode]:not([aria-disabled=true]):not([aria-pressed=true])'); await exige('aperçu', () => !!$('domAp')); await agir('appliquer la méthode', '#domB [data-a=appliquer]'); await exige('méthode appliquée', () => !!G.agr.dom.terres.prairie.met); dit('méthode appliquée', await lit(() => G.agr.dom.terres.prairie.met));
    await agir('fermer le domaine', '#domX'); await ouvert('domaine', false); await pause(260);
    // chaque panneau s'ouvre par-dessus n'importe quel autre, sans rester dessous
    const P = { shop: ['shopBtn', '#shopList .buy'], biomes: ['bioBtn', '#biomes button'], list: ['allBtn', '#list button'], acct: ['acctBtn', '#acct input[name=mode]'], domaine: ['domBtn', '#domTabs button'] };
    for (const a in P) for (const b in P) if (a !== b) {
      await lit(() => { domUiOuvrir(false); domUi.shop = false; closeFiche(); shopOpen(false); bioPop(false); toggleList(false); acctOpen(false); }); await pg.waitForTimeout(40); await lit(a => $(a).click(), P[a][0]); await pause(360);
      if (await pg.locator('#' + P[b][0]).evaluate(sonde)) continue; // la barre est effacée ou couverte : ce passage n'existe pas sur cet écran
      await agir(`${b} par-dessus ${a}`, '#' + P[b][0]); await pg.waitForTimeout(j.d3 ? 420 : 120); await calme(); let s; for (let i = 0; i < 12; i++) { s = await pg.locator(P[b][1]).first().evaluate((e, s) => { e.scrollIntoView({ block: 'nearest' }); return new Function('return ' + s)()(e); }, sonde.toString()); if (!s) break; if (/#toast/.test(s)) await calme(); await pg.waitForTimeout(150); } if (s) await faute(`${b} ouvert par-dessus ${a} : ${s}`);
    }
    await lit(() => { acctOpen(false); domUiOuvrir(false); }); await pause(250);
    // Renouveau, jusqu'au bout
    await barre('onglet Arbre', 't-arbre'); await pause(420); await agir('Renouveau', '#renewBtn'); await exige('Renouveau à confirmer', () => renewEtat() === 'pret'); await agir('confirmer le Renouveau', '#renewBtn'); await exige('scène du Renouveau', () => !$('renouv').hidden); await pause(200); await agir('passer la scène', '#renouvPasse');
    await pg.waitForFunction(() => window.G === undefined && typeof G !== 'undefined' && G.runs === 4 && document.getElementById('load').hidden).catch(() => faute('Renouveau : la partie ne repart pas')); dit('après le Renouveau', await lit(() => [G.runs, G.bought.trefle || 0, !!G.agr.accueil].join('/')));
    const d = await lit(() => document.documentElement.scrollWidth > innerWidth + 1); if (d) await faute('la page déborde');
  } catch (e) { await faute('parcours interrompu : ' + e.message.split('\n')[0]).catch(() => fautes.push(partie + ' : ' + e.message)); }
  if (err.length) fautes.push('erreurs : ' + [...new Set(err)].join(' | '));
  await ctx.close().catch(() => {}); return { j, fautes, vu };
}

(async () => {
  await new Promise(f => serveur.listen(0, f)); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const t0 = Date.now(), url = 'http://localhost:' + serveur.address().port, R = [], file = JOUEURS.filter(j => (!j.d3 || process.env.COMPLET) && (!process.env.CAS || new RegExp(process.env.CAS).test(j.nom)));
  // un navigateur par file : un onglet figé n'arrête pas les autres ; au-delà de LIMITE, le joueur est compté en échec
  const LIMITE = 240000, ouvre = () => pw[NAVIGATEUR].launch(NAVIGATEUR === 'chromium' && process.env.COMPLET ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  await Promise.all(Array.from({ length: +process.env.FILES || 3 }, async () => { while (file.length) { const j = file.shift(), nav = await ouvre(); let fin; const r = await Promise.race([jouer(nav, url, j), new Promise(ok => { fin = setTimeout(() => ok({ j, fautes: ['trop long : le navigateur ne répond plus'], vu: {} }), j.d3 ? LIMITE * 4 : LIMITE); })]); clearTimeout(fin); await Promise.race([nav.close().catch(() => {}), new Promise(ok => setTimeout(ok, 5000))]); R.push(r); console.log(`${r.fautes.length ? 'ÉCHEC ' : 'réussi'} : ${r.j.nom} (${Math.round((Date.now() - t0) / 1000)} s)`); r.fautes.forEach(f => console.error('    ' + f)); } }));
  let rate = R.filter(r => r.fautes.length).length;
  // la comparaison : même partie, même geste, même résultat
  for (const k of new Set(R.flatMap(r => Object.keys(r.vu)))) {
    const c = k.split(' | ')[1], V = {}; for (const r of R) { if (!(k in r.vu)) continue; const v = PREVU[c] ? String(r.vu[k] === PREVU[c](r.j)) : JSON.stringify(r.vu[k]); (V[v] = V[v] || []).push(r.j.nom); }
    if (PREVU[c] ? V.false : Object.keys(V).length > 1) { rate++; console.error(`DIFFÉRENCE : ${k}`); for (const v in V) console.error(`    ${v} : ${V[v].join(' ; ')}`); }
  }
  console.log(`${R.length} joueurs, ${Math.round((Date.now() - t0) / 1000)} s.`); serveur.close(); process.exit(rate ? 1 : 0);
})();
