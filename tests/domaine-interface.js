// Joue le domaine par ses boutons, comme un joueur : accueil du hameau, réglage d'un territoire, niveau, aménagement, savoir, situation, bilans, absence,
// sommeil et réveil, sur ordinateur (1280 × 800) et sur téléphone (390 × 780). À chaque écran : aucun débordement, cibles d'au moins 44 px, aucun texte
// sous 13 px, contraste AA, aucun « NaN » ni « undefined ». Contrôle aussi qu'avant le premier Renouveau rien n'apparaît, et l'ordre des gestes 3D.
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/domaine-interface.js [dossier du site] ; CAS=téléphone ne joue que celui-là ; CAPTURES=/dossier garde une image par écran.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..')), CAP = process.env.CAPTURES;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const PARTIE = { v: 4, seve: 9e6, rec: 3e7, emerv: 500, total: 4e8, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9, aubepine: 12 }, unl: ['friche', 'prairie', 'mare', 'bocage'], humus: 200, humusAll: 200, runs: 1, nodes: [], mode: 'equilibre',
  agr: { t: 9000, cyc: 100, dur: 9000, m: {}, mem: Object.fromEntries(['friche', 'prairie', 'mare', 'bocage'].map(b => [b, { m: 80, an: 2, prov: 0, n: 80 }])), pays: 70 } };
const verifie = (ok, t) => { if (!ok) throw new Error(t); };

// Ce qui ne va pas à l'écran, dans le panneau ouvert et le tableau de bord. Rend une liste de phrases.
function fautes() {
  const P = document.getElementById('domaine'), B = document.getElementById('domB'), L = [], vu = e => e.offsetParent && !e.closest('.sr') && (!e.closest('details:not([open])') || e.closest('summary'));
  if (document.documentElement.scrollWidth > innerWidth + 1) L.push('la page déborde'); const p = P.getBoundingClientRect(); if (p.left < -1 || p.right > innerWidth + 1 || p.top < -1) L.push('le panneau sort de l’écran');
  if (B.scrollWidth > B.clientWidth + 1) L.push(`le contenu déborde de ${B.scrollWidth - B.clientWidth} px`);
  for (const e of P.querySelectorAll('button,summary,a')) { if (!vu(e)) continue; const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) L.push(`cible de ${Math.round(r.width)} × ${Math.round(r.height)} : ${e.textContent.trim().slice(0, 40)}`); }
  const db = document.getElementById('domBtn').getBoundingClientRect(); if (db.height < 43.5) L.push('bouton du tableau de bord trop petit');
  const lum = c => { const f = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, coul = t => (t.match(/[\d.]+/g) || []).map(Number);
  const w = document.createTreeWalker(P, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode.data.trim(), e = w.currentNode.parentElement; if (!t || !vu(e)) continue; const s = getComputedStyle(e);
    if (/NaN|undefined|Infinity|null|\[object/.test(t)) L.push('texte cassé : ' + t.slice(0, 60)); if (parseFloat(s.fontSize) < 12.99) L.push(`texte à ${s.fontSize} : ${t.slice(0, 40)}`);
    let f = e, bg = null; while (f && !bg) { const c = coul(getComputedStyle(f).backgroundColor); if (c.length === 3 || c[3] > .95) bg = c; f = f.parentElement; } if (!bg) continue;
    const a = lum(coul(s.color)), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < 4.5) L.push(`contraste ${k.toFixed(1)} : ${t.slice(0, 40)}`);
  }
  for (const li of P.querySelectorAll('.dfaits li')) if (!li.querySelector('a[href^="http"]')) L.push('fait sans source : ' + li.textContent.slice(0, 40));
  return [...new Set(L)];
}

(async () => {
  await new Promise(f => serveur.listen(0, f)); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const url = 'http://localhost:' + serveur.address().port, nav = await chromium.launch(); let rate = 0;
  for (const tel of [false, true]) {
    if (process.env.CAS && !new RegExp(process.env.CAS).test(tel ? 'téléphone' : 'ordinateur')) continue;
    const nom = tel ? 'téléphone' : 'ordinateur', ctx = await nav.newContext({ viewport: tel ? { width: 390, height: 780 } : { width: 1280, height: 800 }, isMobile: tel, hasTouch: tel }), pg = await ctx.newPage(), err = []; let n = 0;
    pg.setDefaultTimeout(15000); pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
    await pg.route(/supabase\.co/, r => r.abort()); await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
    const dit = t => console.log(`  ${nom} : ${t}`), pret = () => pg.waitForFunction(() => document.getElementById('load').hidden), f = c => `#domaine [data-f="${c}"]`;
    const clic = async c => { const e = pg.locator(c.startsWith('#') ? c : f(c)); for (let i = 0; ; i++) try { await e.scrollIntoViewIfNeeded(); await (tel ? e.tap() : e.click()); return; } catch (x) { if (i > 1 || !/not attached/.test(x.message)) throw x; } }; // le panneau peut se redessiner entre les deux
    const ecran = async t => { await pg.waitForTimeout(380); const L = await pg.evaluate(fautes); if (CAP) await pg.screenshot({ path: path.join(CAP, `${tel ? 'tel' : 'ord'}_${String(++n).padStart(2, '0')}_${t}.png`) }); verifie(!L.length, `écran « ${t} » : ${L.slice(0, 6).join(' ; ')}`); };
    const terre = b => pg.evaluate(b => G.agr.dom.terres[b], b), depuis = p => pg.addInitScript(p => { localStorage.setItem('sylve-tuto', 'done'); if (!localStorage.getItem('sylve-save-v1')) localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, p);
    const annees = k => pg.evaluate(k => { for (let i = 0; i < k * 720; i++) { const r = rates(); G.seve += r.S * 5; G.total += r.S * 5; agrTick(5, r.h); G.time += 5; seasonTick(); usureEnvoi(); domUiTic(); } }, k);
    // sur téléphone, un territoire s'ouvre depuis la liste ; sur ordinateur, la liste reste à gauche
    const aller = async b => { await clic('tab:terres'); if (tel && await pg.locator(f('liste')).count()) await clic('liste'); await clic('terre:' + b); };
    const choisir = async (b, m, plus) => { await aller(b); if (tel) { await clic('structure'); } await clic('methode:' + m); for (let i = 0; i < plus; i++) await clic('crans:plus'); };
    try {
      // --- avant le premier Renouveau : rien ne se voit
      await depuis({ ...PARTIE, runs: 0, agr: undefined }); await pg.goto(url + '/?debug'); await pret(); await pg.waitForTimeout(900);
      const av = await pg.evaluate(() => { setView('arbre'); const r = [$('domBtn').hidden, $('renewNotes').hidden, $('domAlBtn').hidden, $('saisonN').textContent, $('domaine').classList.contains('on'), $('toast').textContent]; setView('parcelle'); return r; });
      verifie(av[0] && av[1] && av[2] && av[3] === 'Printemps' && !av[4] && !/hameau/i.test(av[5]), 'avant le premier Renouveau, quelque chose apparaît : ' + JSON.stringify(av)); dit('avant le premier Renouveau, rien de nouveau à l’écran');
      // --- la proposition
      await pg.evaluate(p => { noSave = true; localStorage.setItem('sylve-save-v1', JSON.stringify({ ...p, t: Date.now() })); }, PARTIE); await pg.reload(); await pret();
      await pg.waitForFunction(() => /installer/.test($('toastN').textContent), null, { timeout: 12000 }); verifie(await pg.evaluate(() => G.agr.accueil === 0 && domFacteurs() === null), 'le hameau est accueilli sans demande');
      await pg.evaluate(() => $('toast').classList.remove('on')); await clic('#domBtn'); await ecran('accueil'); await clic('plustard');
      verifie(await pg.evaluate(() => !domUiOuvert() && !G.agr.accueil && document.activeElement.id === 'domBtn'), '« Plus tard » ne referme pas, ou perd le focus');
      const s0 = await pg.evaluate(() => rates().S + '/' + humusGain() + '/' + saison().id); await clic('#domBtn'); await clic('accueillir');
      verifie(await pg.evaluate(() => rates().S + '/' + humusGain() + '/' + saison().id) === s0 && await pg.evaluate(() => G.agr.accueil === 1 && /an 1/.test($('saisonN').textContent)), 'l’accueil change la sève, l’Humus ou la saison'); await ecran('suivi_premiers_pas'); dit('proposition refusée puis acceptée, sève et Humus inchangés');
      // --- réglage : l'aperçu d'abord, rien n'est appliqué avant la confirmation
      await clic('suite'); verifie(await pg.evaluate(() => domUi.tab === 'terres' && domUi.b === 'friche' && !!document.querySelector('#domaine .dmeth')), 'la prochaine étape ne mène pas au choix pour la friche'); await ecran('territoires');
      await choisir('friche', 'friche-trad', 1); verifie((await terre('friche')).cr === 0 && await pg.locator('#domAp table').count(), 'le réglage s’applique avant la confirmation, ou l’aperçu manque'); await ecran('apercu');
      if (tel) await pg.evaluate(() => $('domAp').scrollIntoView()), await ecran('apercu_entier');
      verifie(await pg.evaluate(() => domUiEl.contains(document.activeElement) && document.activeElement.dataset.f === 'crans:plus'), 'le focus se perd en réglant les crans');
      await clic('annuler'); verifie((await terre('friche')).cr === 0 && !await pg.locator('#domAp').count(), '« Annuler » n’annule pas');
      await clic('methode:friche-trad'); await clic('appliquer'); let t = await terre('friche'); verifie(t.met === 'friche-trad' && t.cr === 1, 'réglage : ' + JSON.stringify(t));
      await choisir('prairie', 'prairie-int', 0); await clic('appliquer'); await choisir('mare', 'mare-trad', 0); await clic('appliquer');
      verifie(await pg.evaluate(() => DOMX.terres.filter(b => !DOMX.ouvre[b]).every(b => G.agr.dom.terres[b].cr === 1)), 'les trois territoires ne sont pas réglés'); dit('trois territoires réglés, avec aperçu et confirmation');
      // --- les causes s'ouvrent, et le focus tient quand le panneau se redessine
      await aller('friche'); await clic('pli:jauges'); await clic('cause:friche.etat'); verifie(await pg.locator('#domaine .dcauses li').count() >= 4, 'les causes ne s’ouvrent pas');
      verifie(await pg.evaluate(() => { document.querySelector('#domaine [data-f="cause:friche.etat"]').focus(); domUi.html = ''; domUiDessine(); return document.activeElement.dataset.f; }) === 'cause:friche.etat', 'le focus se perd quand le panneau se redessine'); await ecran('territoire_causes');
      if (tel) { // mode suivi : six grandeurs chiffrées au plus en même temps
        for (const c of ['suivi', 'hameau']) { await clic('tab:' + c); const k = await pg.evaluate(() => { const B = $('domB').getBoundingClientRect(); return [...$('domB').querySelectorAll('.dn')].filter(e => { if (e.closest('details:not([open])') && !e.closest('summary')) return false; const r = e.getBoundingClientRect(); return r.height && r.top < B.bottom && r.bottom > B.top; }).length; }); verifie(k <= 6, `mode suivi, ${c} : ${k} grandeurs à la fois`); }
      }
      // --- trois années, puis le niveau suivant ; les gestes 3D partent après l'envoi du nouvel état
      await pg.evaluate(() => { window.appels = []; SylveScene.pratique = (b, e) => { appels.push(['pratique', b, e && e.saison]); return true; }; SylveScene.geste = (b, g) => { appels.push(['geste', b, g]); return true; }; }); await annees(3);
      const ge = await pg.evaluate(() => appels), i0 = ge.findIndex(x => x[0] === 'geste'), noms = [...new Set(ge.filter(x => x[0] === 'geste').map(x => x[1] + ' ' + x[2]))].sort().join();
      verifie(noms === 'friche moisson,friche semis,prairie fauche' && ge.every((x, i) => x[0] !== 'geste' || /* l'ensilage se coupe aussi au début de l'été */ ge.slice(0, i).reverse().find(y => y[0] === 'pratique' && y[1] === x[1])[2] === (x[2] === 'semis' ? 0 : 2) || (x[2] === 'fauche' && ge.slice(0, i).reverse().find(y => y[0] === 'pratique' && y[1] === x[1])[2] === 1)) && i0 > 0, 'gestes : ' + noms + ' ' + JSON.stringify(ge.slice(0, 12)));
      const p0 = await pg.evaluate(() => { appels.length = 0; agrAvance(3600, true); usureEnvoi(); const a = appels.filter(x => x[0] === 'geste').length; domUi.absence = domUi.absVu = null; domAbs = null; return a; }); verifie(!p0, 'un geste est joué pour du temps passé sans le joueur');
      dit('trois années jouées ; semis, moisson et fauche après l’envoi du nouvel état, aucun geste pendant une absence');
      await pg.evaluate(() => { $('toast').classList.remove('on'); toastFile.length = 0; }); await clic('tab:hameau'); await ecran('hameau');
      if (!await pg.evaluate(() => domConditions().pret)) { await pg.evaluate(() => { domRegler('prairie', { crans: 2 }); }); await annees(2); }
      await clic('dec:monter'); await ecran('niveau_apercu'); verifie(await pg.evaluate(() => G.agr.dom.niv) === 1, 'le niveau monte avant la confirmation'); await clic('appliquer'); verifie(await pg.evaluate(() => G.agr.dom.niv) === 2, 'le niveau ne monte pas'); dit('nouveaux foyers accueillis : niveau 2');
      // --- savoir, puis méthode agroécologique
      await clic('tab:savoirs'); await ecran('savoirs'); const h0 = await pg.evaluate(() => G.humus); await clic('savoir:rotation'); verifie(await pg.evaluate(() => G.humus) === h0, 'le savoir se paie sans confirmation'); await clic('savoir:rotation'); verifie(await pg.evaluate(() => G.humus) === h0 - 40, 'le savoir ne se paie pas');
      await choisir('friche', 'friche-agro', 0); await clic('appliquer'); verifie((await terre('friche')).met === 'friche-agro', 'la méthode agroécologique ne s’applique pas');
      // --- aménagement
      await annees(1); await pg.evaluate(() => { if (G.agr.dom.viv < 14) { G.agr.dom.viv = 14; domUi.html = ''; domUiDessine(); } }); if (tel) await clic('pli:amen'); await clic('batir:friche:bande'); await ecran('amenagement'); await clic('appliquer'); verifie((await terre('friche')).ban === 1, 'la bande enherbée n’est pas posée'); dit('savoir acquis, méthode changée, bande enherbée posée');
      // --- situation : la mare se charge, l'alerte s'affiche, on répond
      await pg.evaluate(() => { domRegler('friche', { methode: 'friche-int', crans: 4 }); domRegler('prairie', { methode: 'prairie-int', crans: 4 }); domRegler('mare', { methode: 'mare-int', crans: 3 }); }); await annees(1.5);
      await pg.evaluate(() => Object.assign(G.agr.dom.mil.mare, { sol: 30, aux: 8, eau: 25 })); await annees(.1); // une mare déjà mal en point : l'état « mauvais » doit être annoncé
      const si = await pg.evaluate(() => { domUiControle(); return { s: domSituations().map(x => x.id), al: !$('domAlBtn').hidden, a: domUi.attention.map(x => x.id), t: ORDER.filter(b => isOpen(b) && domMilieu(b).attention) }; }); verifie(si.s.includes('algues') && si.al && si.a.length && si.a.slice().sort().join() === si.t.sort().join(), 'situation ou alerte absente : ' + JSON.stringify(si));
      await pg.evaluate(() => { $('toast').classList.remove('on'); toastFile.length = 0; }); await pg.evaluate(() => domUiOuvrir(false)); await pg.waitForTimeout(300); await clic('#domAlBtn'); verifie(await pg.locator('#domaine .dalerte').count() === si.a.length, 'un milieu à surveiller n’est pas annoncé dans le panneau'); await ecran('alertes');
      const c0 = await pg.evaluate(() => DOMX.terres.reduce((q, b) => q + G.agr.dom.terres[b].cr, 0)); await clic('rep:algues:amont:0'); await ecran('situation'); await clic('appliquer'); verifie(await pg.evaluate(() => DOMX.terres.reduce((q, b) => q + G.agr.dom.terres[b].cr, 0)) === c0 - 1 && await pg.evaluate(() => G.agr.dom.si.algues.ap) === 'amont', 'la réponse ne s’applique pas');
      await clic('rep:algues:curer'); await clic('appliquer'); verifie(await pg.evaluate(() => G.agr.dom.si.algues.ap) === 'curer', 'le curage n’est pas retenu'); dit(`${si.a.length} milieu(x) à surveiller annoncé(s), situation « algues » : deux réponses appliquées`);
      // --- bilans, et ce que dit le Renouveau
      await clic('tab:bilans'); if (tel) await clic('pli:notes'); await ecran('bilans'); await pg.evaluate(() => { domUi.plis.annees = true; domUi.plis['note:mare'] = true; domUi.html = ''; domUiDessine(); }); await clic('cause:fertilite'); await ecran('bilans_ouverts');
      const re = await pg.evaluate(() => { setView('arbre'); drawRenew(); const t = $('renewNotesT').textContent, o = domUiOuvert(); setView('parcelle'); return [t, o, domNotes().filter(x => x.ouvert).every(x => t.includes(x.nom + ', ' + domUiHeritage(x.memoireApres)))]; }); verifie(/noté bas/.test(re[0]) && !re[1] && re[2], 'notes au Renouveau : ' + re[0]);
      // --- absence de dix heures
      await pg.evaluate(() => { saveLocal(); const s = JSON.parse(localStorage.getItem('sylve-save-v1')); s.t -= 36e6; noSave = true; localStorage.setItem('sylve-save-v1', JSON.stringify(s)); }); await pg.reload(); await pret(); await pg.waitForFunction(() => domUi.absence); await clic('#domBtn');
      verifie(await pg.locator('#domaine .dabs li').count() >= 2, 'le bilan d’absence manque'); await ecran('absence'); await clic('absence'); verifie(!await pg.locator('#domaine .dabs').count(), 'le bilan d’absence reste'); dit('bilans lus, absence de deux années racontée');
      // --- sommeil et réveil
      await clic('tab:hameau'); await clic('pli:sommeil'); await clic('dec:dormir'); await ecran('sommeil_apercu'); await clic('appliquer'); verifie(await pg.evaluate(() => domResume().sommeil) === 'bientot', 'le domaine ne s’endort pas'); await annees(1); await pg.waitForTimeout(400); const so = await pg.evaluate(() => [domResume().sommeil, domFacteurs() === null, $('domAlBtn').hidden]); verifie(so.join() === 'oui,true,true', 'le sommeil ne remet pas tout à 1, ou une alerte reste : ' + so); await ecran('sommeil');
      await clic('dec:reveiller'); await clic('appliquer'); await annees(.3); verifie(await pg.evaluate(() => domResume().sommeil) === 'non', 'le domaine ne se réveille pas'); dit('sommeil puis réveil');
      // --- écrans et fermeture
      if (tel) {
        await clic('tab:terres'); await clic('ecran'); await ecran('gestion_complete'); verifie(await pg.evaluate(() => domUiComplet() && localStorage.getItem('sylve-domaine-ecran') === 'complet'), 'la gestion complète n’est pas accessible'); for (const c of ['suivi', 'hameau', 'savoirs', 'bilans', 'terres']) { await clic('tab:' + c); await ecran('complet_' + c); } await aller('mare'); await ecran('complet_mare');
        await clic('ecran'); await pg.evaluate(() => { $('toast').classList.remove('on'); toastFile.length = 0; $('domB').scrollTop = 0; });
        const cdp = await ctx.newCDPSession(pg), r = await pg.locator('#domH').boundingBox(), x = r.x + 40, y = r.y + 10, d = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p }); await d('touchStart', [{ x, y }]); for (let i = 1; i <= 8; i++) await d('touchMove', [{ x, y: y + i * 35 }]); await d('touchEnd', []);
        await pg.waitForFunction(() => !domUiOuvert()); dit('panneau fermé en le glissant vers le bas ; gestion complète à la demande');
      } else {
        await clic('dec:dormir').catch(() => {}); await pg.keyboard.press('Escape'); if (await pg.evaluate(() => domUiOuvert())) await pg.keyboard.press('Escape'); verifie(await pg.evaluate(() => !domUiOuvert() && document.activeElement.id === 'domBtn'), 'Échap ne ferme pas le panneau, ou perd le focus');
        // tout au clavier : ouvrir, changer de rubrique, régler
        await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); await pg.focus(f('tab:terres')); await pg.keyboard.press('Enter'); await pg.focus(f('terre:mare')); await pg.keyboard.press('Enter'); const m0 = (await terre('mare')).cr; await pg.focus(f('crans:moins')); await pg.keyboard.press('Enter'); verifie(await pg.evaluate(() => document.activeElement.dataset.f === 'crans:moins' && !!$('domAp')), 'le réglage au clavier ne passe pas'); await pg.focus(f('appliquer')); await pg.keyboard.press('Enter'); verifie((await terre('mare')).cr === m0 - 1, 'le réglage au clavier ne s’applique pas');
        await pg.setViewportSize({ width: 900, height: 600 }); await clic('tab:terres'); await ecran('900x600'); await pg.setViewportSize({ width: 640, height: 360 }); await ecran('zoom_200'); await pg.setViewportSize({ width: 320, height: 640 }); await ecran('320_px'); await pg.setViewportSize({ width: 1280, height: 800 });
        await clic('#shopBtn'); verifie(await pg.evaluate(() => !domUiOuvert() && shop.classList.contains('on')), 'la pépinière et le domaine se superposent'); dit('clavier seul, petites fenêtres, bascule avec la pépinière');
      }
      verifie(!err.length, [...new Set(err)].join(' | ')); console.log('réussi : interface du domaine, ' + nom);
    } catch (x) { rate++; if (CAP) await pg.screenshot({ path: path.join(CAP, `echec_${tel ? 'tel' : 'ord'}.png`) }).catch(() => {}); console.error('ÉCHEC  : interface du domaine, ' + nom + ' : ' + x.message + (err.length ? ' | ' + [...new Set(err)].join(' | ') : '')); }
    await ctx.close();
  }
  await nav.close(); serveur.close(); process.exit(rate ? 1 : 0);
})();
