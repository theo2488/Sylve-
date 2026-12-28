// Sylve, le jeu : compte.
// Compte, sauvegarde en ligne et choix entre deux parties.
'use strict';

// ---------- compte (Supabase, facultatif) ----------
const Cloud = window.SylveCloud || { enabled: false, init: async () => false };
const acct = $('acct');
let cloudOn = false, eraseArm = false, acctMsg = '';
const discovered = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome)).length;
function acctOpen(on) { on = on == null ? !acct.classList.contains('on') : on; acct.classList.toggle('on', on); $('acctBtn').setAttribute('aria-expanded', on); if (on) { renderAcct(); toggleList(false); bioPop(false); shopOpen(false); closeFiche(); } }
$('acctBtn').addEventListener('click', () => acctOpen());
async function renderAcct() {
  const u = cloudOn && Cloud.user();
  let h = '<h3>Compte</h3>';
  if (!cloudOn) h += `<p class="note">${Cloud.enabled ? 'Connexion indisponible pour le moment.' : 'Les comptes ne sont pas disponibles sur cette version.'} Ta partie est gardée sur cet appareil.</p>`;
  else if (!u) h += `<form id="acctForm"><label for="acctEmail">Ton adresse e-mail</label><input id="acctEmail" type="email" autocomplete="email" required placeholder="toi@exemple.fr"><button class="go" type="submit">Recevoir un lien de connexion</button></form>
    <button class="go alt" type="button" data-prov="github">Continuer avec GitHub</button>`;
  else {
    const p = await Cloud.profile().catch(() => null);
    h += `<p>Connecté${p ? ' : <b>' + esc(p.pseudo) + '</b>' : ''}<br><small>${esc(u.email || '')}</small></p>
      <form id="pseudoForm" class="pseudo"><label for="pseudoIn">Pseudo au classement</label><div><input id="pseudoIn" maxlength="24" minlength="3" required pattern="[\\p{L}\\p{N} _.\\-]{3,24}" value="${p ? esc(p.pseudo) : ''}" autocomplete="nickname"><button class="go alt" type="submit">Changer</button></div></form>
      <button class="go" type="button" data-act="sync">Synchroniser maintenant</button><button class="go alt" type="button" data-act="out">Se déconnecter</button>
      <h3>Classement</h3><ol class="lb" id="lb"><li>Chargement…</li></ol>${frein ? `<p class="note">Ton score rejoint le classement petit à petit : ${big(frein.max)} inscrits pour l’instant, sur ${big(score(G))}. Rien n’est perdu.</p>` : ''}`;
  }
  if (acctMsg) h += `<p class="note" role="status">${esc(acctMsg)}</p>`;
  h += `<fieldset class="modes"><legend>Mode de jeu</legend>${Object.entries(MODES).map(([k, m]) => `<label><input type="radio" name="mode" value="${k}" ${G.mode === k ? 'checked' : ''}> <b>${m.nom}</b><small>${esc(m.d)}</small></label>`).join('')}</fieldset>`;
  h += `<p class="note">${lastSave ? 'Partie enregistrée sur cet appareil à ' + lastSave.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.' : 'La partie s’enregistre toutes les 10 secondes sur cet appareil.'}</p>
    <button class="go danger" type="button" data-act="erase">${eraseArm ? 'Confirmer : tout effacer' : 'Effacer ma partie'}</button>
    <p class="note"><a href="confidentialite.html">Données et confidentialité</a></p>`;
  acct.innerHTML = h;
  if (u) Cloud.leaderboard(10).then(rows => { const el = $('lb'); if (el) el.innerHTML = rows.length ? rows.map(r => `<li><span>${esc(r.pseudo)}</span><b>${big(r.total)}</b></li>`).join('') : '<li>Aucun score pour l’instant.</li>'; }).catch(() => { const el = $('lb'); if (el) el.textContent = 'Classement indisponible.'; });
}
acct.addEventListener('change', e => {
  if (e.target.name !== 'mode' || !MODES[e.target.value]) return;
  G.mode = e.target.value; if (!mode().pest && G.pest) endPest('Mode Paisible : la pullulation disparaît.');
  if (!mode().tip) { G.tipT = 0; G.tipA = 0; }
  announce('Mode ' + mode().nom + '.'); saveLocal(); draw();
});
acct.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'pseudoForm') {
    const v = $('pseudoIn').value.trim();
    try { await Cloud.setPseudo(v); acctMsg = 'Pseudo enregistré.'; }
    catch (err) { acctMsg = /duplicate|unique|23505/i.test(err.message || '') ? 'Ce pseudo est déjà pris.' : 'Pseudo refusé : 3 à 24 caractères.'; }
    renderAcct(); return;
  }
  const email = $('acctEmail').value.trim(); if (!email) return;
  try { await Cloud.loginEmail(email); acctMsg = 'Lien envoyé : ouvre ton e-mail pour te connecter.'; } catch (err) { acctMsg = 'Envoi impossible : ' + err.message; }
  renderAcct();
});
acct.addEventListener('click', async e => {
  const p = e.target.closest('[data-prov]'), b = e.target.closest('[data-act]');
  if (p) { try { await Cloud.loginProvider(p.dataset.prov); } catch (err) { acctMsg = err.message; renderAcct(); } return; }
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'sync') { if (cloudHold) { await pullCloud(); return; } await pushCloud(); acctMsg = 'Partie synchronisée.'; renderAcct(); }
  if (act === 'out') { await Cloud.logout(); G.uid = null; acctMsg = ''; renderAcct(); }
  if (act === 'erase') {
    if (!eraseArm) { eraseArm = true; renderAcct(); setTimeout(() => { eraseArm = false; if (acct.classList.contains('on')) renderAcct(); }, 5000); return; }
    // la partie en ligne d'abord : si l'effacement échoue, on le dit et on ne touche à rien d'autre
    if (cloudOn && Cloud.user()) {
      try { await Cloud.eraseMyData(); } catch (err) { eraseArm = false; acctMsg = 'Effacement impossible pour le moment : ' + err.message + '. Rien n’a été supprimé sur cet appareil.'; renderAcct(); return; }
    }
    try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* rien */ }
    noSave = true; location.reload();
  }
});
const score = s => (s.life || 0) + (s.total || 0);
// ---------- envoi du score au classement ----------
// Le serveur borne ce qu'un compte peut déclarer par minute (supabase/migrations/005). Quand il refuse, le jeu n'insiste pas :
// il envoie ce que le serveur accepte, et le score classé rejoint le score réel au fil des minutes. La partie, elle, est
// enregistrée à part : rien n'est perdu. Tout ceci vit en mémoire, rien dans la sauvegarde.
// frein : { max, t, rythme } tant que le classement est en retard (max accepté à l'instant t, rythme autorisé par minute).
// scoreRepos : après un échec, pas de nouvel envoi avant cet instant ; l'attente double à chaque échec, de 1 à 32 minutes.
// scoreEnCours : un seul envoi à la fois (la minuterie, l'onglet Classement et le bouton « Synchroniser » peuvent se croiser).
let frein = null, scoreRepos = 0, scorePause = 0, scoreEnCours = false;
async function sendScore(s) {
  if (scoreEnCours || performance.now() < scoreRepos) return;
  scoreEnCours = true;
  try { await sendScoreUn(s); } finally { scoreEnCours = false; }
}
async function sendScoreUn(s) {
  const vrai = score(s), dit = async v => await Cloud.submitScore(v, s.unl.length, discovered()) || { ok: true }; // « || » : un js/cloud.js d'avant, encore en cache, ne rend rien
  const borne = () => Math.min(vrai, Math.floor(frein.max + frein.rythme * (performance.now() - frein.t) / 60000));
  let v = frein ? borne() : vrai, r = await dit(v);
  if (!r.ok && r.plafond) {
    // refus pour progression trop rapide : on demande ce qui passerait, puis un seul nouvel envoi, plafonné
    const lim = r.max != null ? r : await Cloud.scoreLimit().catch(() => null);
    frein = lim && lim.max != null ? { max: lim.max, t: performance.now(), rythme: lim.rythme } : null;
    if (frein) { v = borne(); r = await dit(v); }
  }
  if (r.ok) { frein = v < vrai ? { max: v, t: performance.now(), rythme: frein.rythme } : null; scorePause = 0; return; }
  // échec (réseau, serveur, refus inattendu) : la partie continue, on réessaiera plus tard, de moins en moins souvent
  if (!scorePause) console.warn('Sylve : classement injoignable pour le moment, le score sera envoyé plus tard.');
  frein = null; scorePause = Math.min(32, scorePause * 2 || 1); scoreRepos = performance.now() + scorePause * 60000 - 5000;
}
let cloudHold = false; // tant que le joueur n'a pas choisi entre deux parties, rien n'est envoyé
async function pushCloud(state) {
  if (!cloudOn || !Cloud.user() || cloudHold) return;
  const s = state || snapshot(); s.uid = G.uid = Cloud.user().id;
  try { await Cloud.save(s); if (!s.fast) await sendScore(s); } catch (e) { console.warn(e); }
}
async function pullCloud() {
  const u = Cloud.user(); if (!u) return;
  let r = null;
  try { r = await Cloud.load(); } catch (e) { console.warn(e); return; }
  const cs = r && r.state ? migrate(r.state) : null;
  const foreign = G.uid && G.uid !== u.id, differ = cs && Math.abs(score(cs) - score(G)) > 1;
  // même compte, et cet appareil est en avance : la copie en ligne est seulement un peu ancienne, on la met à jour sans déranger
  if (cs && !foreign && G.uid === u.id && score(cs) <= score(G)) { pushCloud(); return; }
  if ((cs && (differ || foreign)) || (!cs && foreign && score(G) > 50)) { cloudHold = true; askChoice(cs, foreign); return; }
  pushCloud();
}
// Deux parties existent : le joueur choisit, rien ne se recharge sans lui.
function askChoice(cs, foreign) {
  const d = $('choice'), sum = s => `${big(score(s))} sève récoltée en tout, ${s.unl.length} milieu${s.unl.length > 1 ? 'x' : ''} sur ${ORDER.length}`;
  $('chTxt').textContent = foreign ? 'Cette partie a été jouée avec un autre compte.' : 'Ton compte contient une autre partie que celle de cet appareil.';
  $('chDev').textContent = 'Sur cet appareil : ' + sum(G);
  $('chCloud').textContent = cs ? 'Sur ton compte : ' + sum(cs) : 'Sur ton compte : aucune partie';
  $('chKeepCloud').textContent = cs ? 'Reprendre la partie du compte' : 'Commencer une partie neuve';
  d.onclose = () => {
    cloudHold = false;
    if (d.returnValue === 'cloud') { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(cs ? Object.assign(cs, { uid: Cloud.user().id }) : Object.assign(fresh(), { v: SAVE_V, t: Date.now(), uid: Cloud.user().id }))); } catch (e) { /* rien */ } location.reload(); }
    else if (d.returnValue === 'device') pushCloud();
    else cloudHold = true; // fermé sans choisir : on ne synchronise pas, on redemandera à la prochaine connexion
  };
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
async function cloudInit() {
  cloudOn = await Cloud.init();
  if (!cloudOn) return;
  // Seule une vraie connexion déclenche la comparaison (pas le rafraîchissement du jeton toutes les heures).
  Cloud.onChange((u, ev) => { if (acct.classList.contains('on')) renderAcct(); if (u && ev === 'SIGNED_IN') pullCloud(); });
  if (Cloud.user()) pullCloud();
  setInterval(() => pushCloud(), 60000);
}
