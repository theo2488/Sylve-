// Essai de la connexion dans un vrai navigateur, serveur de comptes simulé : rien ne part vers Supabase.
// Usage : PLAYWRIGHT=/chemin/vers/playwright node tests/connexion.js [dossier du site]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const site = http.createServer((q, r) => {
  const f = path.join(racine, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(racine) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const UID = '11111111-1111-4111-8111-111111111111', JETON = 'a'.repeat(56);
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'essai@exemple.fr', created_at: '2026-12-01T10:00:00Z', app_metadata: {}, user_metadata: {} };
const session = () => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user }; };
const TETES = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function ouvrir(nav, base, o = {}) {
  const ctx = await nav.newContext({ viewport: o.vue || { width: 390, height: 780 } }), pg = await ctx.newPage(), vus = [], erreurs = [];
  pg.on('pageerror', e => erreurs.push(e.message));
  await pg.route(/supabase\.co/, async r => {
    const q = r.request(), u = new URL(q.url()), rep = (status, corps) => r.fulfill({ status, headers: TETES, contentType: 'application/json', body: JSON.stringify(corps) });
    if (q.method() === 'OPTIONS') return rep(200, {});
    if (u.pathname.endsWith('/settings')) return rep(200, { external: { email: true, github: !!o.github, google: !!o.google } });
    if (u.pathname.endsWith('/otp')) { vus.push({ otp: q.postDataJSON() }); return rep(200, {}); }
    if (u.pathname.endsWith('/verify')) {
      const d = q.postDataJSON(); vus.push({ verify: d });
      return d.token === '12345678' || d.token_hash === JETON ? rep(200, session()) : rep(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
    }
    if (u.pathname.endsWith('/user')) return rep(200, user);
    if (u.pathname.includes('/saves')) { if (q.method() !== 'GET') { const d = q.postDataJSON(); vus.push({ save: d }); if (o.base) { o.base.state = d.state; o.base.updated_at = d.updated_at; } return rep(200, null); } return rep(200, o.base && o.base.state ? o.base : o.ligne ? { state: o.ligne } : null); }
    if (u.pathname.includes('/profiles')) return rep(200, { pseudo: 'essai' });
    return rep(200, u.pathname.includes('/rpc/') ? null : []);
  });
  await pg.addInitScript(() => { localStorage['sylve-tuto'] = 'done'; HTMLCanvasElement.prototype.getContext = (g => function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); })(HTMLCanvasElement.prototype.getContext); });
  await pg.goto(base + (o.suite || ''));
  await pg.waitForFunction(() => document.getElementById('load').hidden && typeof cloudVu !== 'undefined' && cloudVu);
  const compte = async () => { if (!await pg.evaluate(() => acct.classList.contains('on'))) await pg.click('#acctBtn'); };
  return { ctx, pg, vus, erreurs, compte };
}
const exige = (v, m) => { if (!v) throw new Error(m); };
async function demander(j) { await j.compte(); await j.pg.fill('#acctEmail', 'essai@exemple.fr'); await j.pg.click('#acctForm button[type=submit]'); await j.pg.waitForSelector('#codeForm'); }
const saisir = async (j, v) => { await j.pg.fill('#acctCode', v); await j.pg.click('#codeForm button[type=submit]'); };
const connecte = j => j.pg.waitForFunction(() => !!Cloud.user() && !document.getElementById('codeForm'));

const CAS = {
  'code reçu par e-mail, puis page rechargée : toujours connecté': async (n, b) => {
    const j = await ouvrir(n, b); await demander(j); await saisir(j, '1234 5678'); await connecte(j);
    exige(j.vus.some(v => v.verify && v.verify.token === '12345678' && v.verify.email === 'essai@exemple.fr'), 'le code n’est pas parti comme attendu');
    await j.pg.reload(); await j.pg.waitForFunction(() => typeof cloudVu !== 'undefined' && cloudVu);
    exige(await j.pg.evaluate(() => !!Cloud.user()), 'déconnecté après le rechargement'); return j;
  },
  'lien collé au lieu du code, direct ou enveloppé par la messagerie': async (n, b) => {
    const lien = 'https://x.supabase.co/auth/v1/verify?token=' + JETON + '&type=signup&redirect_to=https://exemple.fr/';
    let j;
    for (const l of [lien, 'https://www.google.com/url?q=' + encodeURIComponent(lien)]) {
      if (j) await j.ctx.close();
      j = await ouvrir(n, b); await demander(j); await saisir(j, l); await connecte(j);
      exige(j.vus.some(v => v.verify && v.verify.token_hash === JETON && v.verify.type === 'signup'), 'le lien n’est pas lu');
    }
    return j;
  },
  'page rechargée pendant l’attente du code : la saisie est encore proposée': async (n, b) => {
    const j = await ouvrir(n, b); await demander(j); await j.pg.reload(); await j.pg.waitForFunction(() => typeof cloudVu !== 'undefined' && cloudVu);
    await j.compte(); await j.pg.waitForSelector('#codeForm'); await saisir(j, '12345678'); await connecte(j); return j;
  },
  'code refusé, texte quelconque : message clair, saisie gardée': async (n, b) => {
    const j = await ouvrir(n, b); await demander(j); await saisir(j, '00000000');
    await j.pg.waitForFunction(() => /Code refusé/.test(acct.textContent)); exige(await j.pg.inputValue('#acctCode') === '00000000', 'saisie perdue');
    await saisir(j, 'bonjour'); await j.pg.waitForFunction(() => /ni un code ni un lien/.test(acct.textContent));
    await j.pg.click('[data-act=autre]'); await j.pg.waitForSelector('#acctForm'); return j;
  },
  'Google éteint : aucun bouton ; activé : en premier, et il part bien vers Google': async (n, b) => {
    let j = await ouvrir(n, b); await j.compte(); await j.pg.waitForTimeout(400); exige(await j.pg.locator('[data-prov=google]').count() === 0, 'bouton vers une page d’erreur'); await j.ctx.close();
    j = await ouvrir(n, b, { google: true }); await j.pg.waitForFunction(() => acctProv.includes('google')); await j.compte(); const g = j.pg.locator('[data-prov=google]'); exige(await g.count() === 1, 'bouton absent'); const c = await g.boundingBox(); exige(c.height >= 44, 'bouton trop petit');
    exige(await j.pg.evaluate(() => acct.querySelector('[data-prov=google]').compareDocumentPosition(document.getElementById('acctForm')) & 4), 'pas en premier'); if (process.env.CAPTURES) await j.pg.screenshot({ path: process.env.CAPTURES + '/google.png' });
    const vers = await j.pg.evaluate(async () => { let v = null; const f = Cloud.loginProvider; Cloud.loginProvider = async p => { v = p; }; acct.querySelector('[data-prov=google]').click(); await new Promise(r => setTimeout(r, 100)); Cloud.loginProvider = f; return v; }); exige(vers === 'google', 'mauvais fournisseur : ' + vers); return j;
  },
  'GitHub éteint : aucun bouton ; GitHub activé : le bouton revient': async (n, b) => {
    let j = await ouvrir(n, b); await j.compte(); await j.pg.waitForTimeout(400); exige(await j.pg.locator('[data-prov=github]').count() === 0, 'bouton vers une page d’erreur'); await j.ctx.close();
    j = await ouvrir(n, b, { github: true }); await j.pg.waitForFunction(() => acctProv.includes('github')); await j.compte(); exige(await j.pg.locator('[data-prov=github]').count() === 1, 'bouton absent'); return j;
  },
  'retour par un lien expiré : le jeu le dit et nettoie l’adresse': async (n, b) => {
    const j = await ouvrir(n, b, { suite: '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid' });
    await j.pg.waitForFunction(() => /expiré ou a déjà servi/.test(document.body.textContent)); exige(!(await j.pg.url()).includes('error'), 'adresse non nettoyée'); return j;
  }
,
  'hameau sur le compte, absent de cet appareil : le jeu demande, il n’efface rien': async (n, b) => {
    let j = await ouvrir(n, b); const ligne = await j.pg.evaluate(uid => { const s = snapshot(); s.uid = uid; s.runs = 1; s.agr = Object.assign({}, s.agr, { accueil: 1, h: 9000 }); return s; }, UID); await j.ctx.close();
    j = await ouvrir(n, b, { ligne }); await j.pg.evaluate(uid => { G.uid = uid; G.total += 500; }, UID); await demander(j); await saisir(j, '12345678');
    await j.pg.waitForFunction(() => document.getElementById('choice').open); exige(/hameau de niveau 1/.test(await j.pg.textContent('#chCloud')), 'le hameau n’est pas annoncé'); exige(!j.vus.some(v => v.save), 'la partie en ligne a été remplacée'); return j;
  },
  'partie du compte plus récente, mais score d’ici plus haut (gain d’absence) : le jeu demande ; plus ancienne : il envoie sans déranger': async (n, b) => {
    let j;
    for (const [retard, demande] of [[3600e3, true], [-3600e3, false]]) {
      j = await ouvrir(n, b); const ligne = await j.pg.evaluate(([uid, ms]) => { const s = snapshot(); s.uid = uid; s.t = Date.now() + ms; return s; }, [UID, retard]); await j.ctx.close();
      j = await ouvrir(n, b, { ligne }); await j.pg.evaluate(uid => { G.uid = uid; G.t = Date.now(); G.total += 500; }, UID); await demander(j); await saisir(j, '12345678');
      if (demande) { await j.pg.waitForFunction(() => document.getElementById('choice').open); exige(/plus récente/.test(await j.pg.textContent('#chTxt')), 'la raison n’est pas dite'); exige(!j.vus.some(v => v.save), 'des achats faits ailleurs ont été effacés'); await j.ctx.close(); }
      else { for (let i = 0; i < 40 && !j.vus.some(v => v.save); i++) await j.pg.waitForTimeout(100); exige(j.vus.some(v => v.save) && !await j.pg.evaluate(() => document.getElementById('choice').open), 'question inutile'); }
    }
    return j;
  },
  'deux appareils ouverts : celui qui dormait demande au lieu d’écraser ; seul, il envoie sans déranger': async (n, b) => {
    const base = {}, j = await ouvrir(n, b, { base }), envoie = () => j.pg.evaluate(() => pushCloud()), demande = () => j.pg.evaluate(() => document.getElementById('choice').open);
    await demander(j); await saisir(j, '12345678'); await connecte(j); for (let i = 0; i < 50 && !base.state; i++) await j.pg.waitForTimeout(100); exige(base.state, 'la première partie n’est pas envoyée');
    exige(await envoie() && await envoie() && !await demande(), 'seul sur son compte, il doit envoyer sans question');
    // l'autre appareil achète et enregistre, avec une horloge en retard et moins de sève : cela ne doit rien changer
    base.state = Object.assign({}, base.state, { autre: 1, t: base.state.t - 3600e3 }); base.updated_at = new Date(Date.now() - 3600e3).toISOString();
    await j.pg.evaluate(() => { G.total += 1e4; }); exige(!await envoie() && await demande() && base.state.autre === 1, 'la partie de l’autre appareil a été écrasée'); exige(/autre appareil/.test(await j.pg.textContent('#chTxt')), 'la raison n’est pas dite');
    await j.pg.click('#choice button[value=device]'); for (let i = 0; i < 50 && base.state.autre; i++) await j.pg.waitForTimeout(100); exige(!base.state.autre, 'le choix « cet appareil » doit être envoyé'); exige(await envoie() && !await demande(), 'la question revient après le choix');
    return j;
  }
};
(async () => {
  await new Promise(r => site.listen(0, r)); const base = `http://localhost:${site.address().port}/index.html`;
  const nav = await chromium.launch(); let rate = 0;
  for (const [nom, f] of Object.entries(CAS)) {
    try { const j = await f(nav, base); exige(!j.erreurs.length, 'erreurs : ' + j.erreurs.join(' | ')); await j.ctx.close(); console.log('réussi : ' + nom); }
    catch (e) { rate++; console.log('ÉCHEC  : ' + nom + ' : ' + e.message.split('\n')[0]); }
  }
  await nav.close(); site.close(); process.exit(rate ? 1 : 0);
})();
