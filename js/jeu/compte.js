// Sylve, le jeu : compte.
// Compte, sauvegarde en ligne et choix entre deux parties.
'use strict';

// ---------- compte (Supabase, facultatif) ----------
const Cloud = window.SylveCloud || { enabled: false, init: async () => false };
const acct = $('acct');
let cloudOn = false, cloudVu = false, eraseArm = false, acctMsg = '';
const discovered = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome)).length;
function acctOpen(on) { on = on == null ? !acct.classList.contains('on') : on; acct.classList.toggle('on', on); $('acctBtn').setAttribute('aria-expanded', on); toastPlace(); if (on) { renderAcct(); toggleList(false); bioPop(false); shopOpen(false); closeFiche(); } }
$('acctBtn').addEventListener('click', () => acctOpen());
// Le panneau s'affiche tout de suite, sans attendre le serveur : le pseudo et le classement le complètent quand ils arrivent.
// acctProfil : dernier pseudo lu { id, pseudo } ; acctTour : numéro de l'affichage en cours (une réponse arrivée pour un
// affichage précédent est ignorée) ; syncEnCours : le bouton « Synchroniser maintenant » attend sa réponse.
let acctProfil = null, acctTour = 0, syncEnCours = false;
const pseudoForm = v => `<form id="pseudoForm" class="pseudo"><label for="pseudoIn">Pseudo au classement</label><div><input id="pseudoIn" maxlength="24" minlength="3" required pattern="[\\p{L}\\p{N} _.\\-]{3,24}" value="${esc(v)}" autocomplete="nickname"><button class="go alt" type="submit">Changer</button></div></form>`;
// Connexion par e-mail, en deux temps : l'adresse, puis le code (ou le lien collé). L'adresse en attente est gardée une heure
// pour cet onglet seulement : sur téléphone, aller lire ses e-mails peut suffire à recharger la page du jeu.
// acctProv : fournisseurs activés sur le serveur ; tant qu'on ne le sait pas, aucun bouton n'est proposé.
const LIEN_KEY = 'sylve-connexion', LIEN_MS = 3600000;
// Le « G » de Google, aux couleurs demandées par ses règles pour les boutons de connexion.
const GOOGLE_G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
let acctProv = [], lienMem = null, codeEnCours = false;
function lienAttente() {
  let a = lienMem;
  if (!a) { try { a = JSON.parse(sessionStorage.getItem(LIEN_KEY)); } catch (e) { a = null; } }
  return a && typeof a.email === 'string' && Date.now() - a.t < LIEN_MS ? a.email : '';
}
function lienPose(email) {
  lienMem = email ? { email, t: Date.now() } : null;
  try { if (email) sessionStorage.setItem(LIEN_KEY, JSON.stringify(lienMem)); else sessionStorage.removeItem(LIEN_KEY); } catch (e) { /* stockage refusé : gardé en mémoire */ }
}
const codeForm = () => `<form id="codeForm"><p class="note">Un e-mail est parti à <b>${esc(lienAttente())}</b>. Saisis le code qu’il contient. Pas de code ? Copie l’adresse du lien (appui long) et colle-la ici.</p>
    <label for="acctCode">Code ou lien reçu</label><input id="acctCode" type="text" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" required><button class="go" type="submit"${codeEnCours ? ' aria-disabled="true"' : ''}>${codeEnCours ? 'Connexion en cours…' : 'Me connecter'}</button></form>
    <p class="note">Ouvrir le lien connecte le navigateur par défaut de ton appareil, pas forcément celui-ci.</p>
    <button class="go alt" type="button" data-act="autre">Changer d’adresse ou renvoyer l’e-mail</button>`;
function renderAcct() {
  const u = cloudOn && Cloud.user(), tour = ++acctTour;
  let h = '<h3>Compte</h3>';
  if (!cloudOn) h += `<p class="note">${!Cloud.enabled ? 'Les comptes ne sont pas disponibles sur cette version.' : cloudVu ? 'Connexion indisponible pour le moment.' : 'Connexion au compte en cours…'} Ta partie est gardée sur cet appareil.</p>`;
  else if (!u) h += lienAttente() ? codeForm() : `${acctProv.includes('google') ? `<button class="go goog" type="button" data-prov="google">${GOOGLE_G}Continuer avec Google</button><p class="note ou">ou par e-mail</p>` : ''}<form id="acctForm"><label for="acctEmail">Ton adresse e-mail</label><input id="acctEmail" type="email" autocomplete="email" required placeholder="toi@exemple.fr"><button class="go" type="submit">Recevoir un e-mail de connexion</button></form>
    ${acctProv.includes('github') ? '<button class="go alt" type="button" data-prov="github">Continuer avec GitHub</button>' : ''}`;
  else {
    const p = acctProfil && acctProfil.id === u.id ? acctProfil : null, n = scoreNote(null);
    h += `<p>Connecté<span id="acctQui">${p ? ' : <b>' + esc(p.pseudo) + '</b>' : ''}</span><br><small>${esc(u.email || '')}</small></p>
      <div id="acctPseudo">${p ? pseudoForm(p.pseudo) : '<p class="note">Chargement de ton pseudo…</p>'}</div>
      <button class="go" type="button" data-act="sync"${syncEnCours ? ' aria-disabled="true"' : ''}>${syncEnCours ? 'Synchronisation en cours…' : 'Synchroniser maintenant'}</button><button class="go alt" type="button" data-act="out">Se déconnecter</button>
      <h3>Classement</h3><p class="note" id="acctScore"${n ? '' : ' hidden'}>${esc(n)}</p><ol class="lb" id="lb" aria-busy="true"><li>Chargement du classement…</li></ol>`;
  }
  if (acctMsg) h += `<p class="note" role="status">${esc(acctMsg)}</p>`;
  h += `<fieldset class="modes"><legend>Mode de jeu</legend>${Object.entries(MODES).map(([k, m]) => `<label><input type="radio" name="mode" value="${k}" ${G.mode === k ? 'checked' : ''}> <b>${m.nom}</b><small>${esc(m.d)}</small></label>`).join('')}</fieldset>`;
  h += '<button class="go alt" type="button" data-act="guide">Guide du jeu</button>';
  h += `<p class="note">${lastSave ? 'Partie enregistrée sur cet appareil à ' + lastSave.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.' : 'La partie s’enregistre toutes les 10 secondes sur cet appareil.'}</p>
    <button class="go danger" type="button" data-act="erase">${eraseArm ? 'Confirmer : tout effacer' : 'Effacer ma partie'}</button>
    ${enqLien()}<p class="note"><a href="confidentialite.html">Données et confidentialité</a></p>`;
  acct.innerHTML = h;
  if (u) acctCharge(u, tour);
}
// Ce que le serveur doit dire : le pseudo, les dix premiers et, pendant un rattrapage, le score réellement classé.
// Chaque réponse complète le panneau à sa place, sans le redessiner (un pseudo en cours de saisie n'est pas touché).
// Si l'attente dépasse une seconde et demie, elle est annoncée aux lecteurs d'écran, puis sa fin aussi.
function acctCharge(u, tour) {
  const ici = () => tour === acctTour && acct.classList.contains('on');
  let reste = 2, dite = false;
  const lent = setTimeout(() => { if (ici()) { dite = true; announce('Chargement du compte en cours.'); } }, 1500);
  const fini = () => { if (--reste) return; clearTimeout(lent); if (dite && ici()) announce('Compte affiché.'); };
  Cloud.profile().catch(() => null).then(p => {
    if (p && p.pseudo) acctProfil = { id: u.id, pseudo: p.pseudo };
    if (ici()) {
      const inp = $('pseudoIn');
      if (p && p.pseudo) $('acctQui').innerHTML = ' : <b>' + esc(p.pseudo) + '</b>';
      if (!inp) $('acctPseudo').innerHTML = pseudoForm(p && p.pseudo ? p.pseudo : '');
      else if (p && p.pseudo && document.activeElement !== inp && inp.value === inp.defaultValue) inp.value = inp.defaultValue = p.pseudo;
    }
    fini();
  });
  Cloud.leaderboard(10).then(rows => rows.length ? rows.map(r => `<li><span>${esc(r.pseudo)}</span>${lbValeur(big(r.total), r)}</li>`).join('') : '<li>Aucun score pour l’instant.</li>', () => '<li>Classement indisponible pour le moment.</li>').then(t => {
    if (ici()) { $('lb').innerHTML = t; $('lb').removeAttribute('aria-busy'); }
    fini();
  });
  // le montant « inscrit » est relu dans le classement : le serveur peut avoir ignoré un envoi sans le dire
  if (frein && Cloud.rankedScore) Cloud.rankedScore().catch(() => null).then(c => { if (ici() && c != null && frein) $('acctScore').textContent = scoreNote(c); });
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
    const v = $('pseudoIn').value.trim(), u = Cloud.user();
    try { await Cloud.setPseudo(v); acctMsg = 'Pseudo enregistré.'; if (u) acctProfil = { id: u.id, pseudo: v }; rankAt = 0; }
    catch (err) { acctMsg = /duplicate|unique|23505/i.test(err.message || '') ? 'Ce pseudo est déjà pris.' : 'Pseudo refusé : 3 à 24 caractères.'; }
    announce(acctMsg); renderAcct(); return;
  }
  if (e.target.id === 'codeForm') {
    if (codeEnCours) return;
    const v = $('acctCode').value;
    codeEnCours = true; acctMsg = ''; const bt = e.target.querySelector('button'); bt.setAttribute('aria-disabled', 'true'); bt.textContent = 'Connexion en cours…';
    let ok = false;
    try { ok = await Cloud.loginCode(lienAttente(), v); if (!ok) acctMsg = 'Ce n’est ni un code ni un lien de connexion. Copie-le en entier depuis l’e-mail.'; }
    catch (err) { acctMsg = err && err.status >= 400 && err.status < 500 && err.status !== 429 ? 'Code refusé : il a peut-être expiré ou déjà servi. Demande un nouvel e-mail.' : 'Le compte ne répond pas pour le moment. Réessaie dans un instant.'; }
    codeEnCours = false;
    if (ok) { lienPose(''); acctMsg = 'Tu es connecté sur ce navigateur.'; }
    announce(acctMsg); renderAcct();
    if (!ok && $('acctCode')) { $('acctCode').value = v; $('acctCode').focus({ preventScroll: true }); }
    return;
  }
  const email = $('acctEmail').value.trim(); if (!email) return;
  try { await Cloud.loginEmail(email); lienPose(email); acctMsg = ''; announce('E-mail envoyé. Saisis le code reçu.'); }
  catch (err) { acctMsg = err && err.status === 429 ? 'Trop de demandes à la suite. Attends une minute avant de réessayer.' : 'Envoi impossible pour le moment. Vérifie l’adresse et réessaie.'; console.warn('Sylve : envoi de l’e-mail', err); announce(acctMsg); }
  renderAcct(); if ($('acctCode')) $('acctCode').focus({ preventScroll: true });
});
acct.addEventListener('click', async e => {
  const p = e.target.closest('[data-prov]'), b = e.target.closest('[data-act]');
  if (p) { try { await Cloud.loginProvider(p.dataset.prov); } catch (err) { acctMsg = err.message; renderAcct(); } return; }
  if (!b) return;
  const act = b.dataset.act, repose = () => { const x = acct.querySelector(`[data-act="${act}"]`); if (x && acct.classList.contains('on')) x.focus({ preventScroll: true }); }; // le panneau est redessiné : le bouton retrouve le focus
  if (act === 'guide') { aideOuvrir(); return; }
  if (act === 'sync') {
    if (syncEnCours) return;
    if (cloudHold) { await pullCloud(); return; }
    // le message ne dit « synchronisée » que si la sauvegarde est vraiment arrivée sur le compte
    syncEnCours = true; acctMsg = ''; renderAcct(); repose(); announce('Synchronisation en cours.');
    const ok = await pushCloud();
    syncEnCours = false; acctMsg = ok ? 'Partie synchronisée.' : insec('La synchronisation n’a pas abouti : le compte ne répond pas. Ta partie reste enregistrée sur cet appareil.');
    announce(acctMsg); renderAcct(); repose();
  }
  if (act === 'autre') { lienPose(''); acctMsg = ''; renderAcct(); $('acctEmail').focus({ preventScroll: true }); }
  if (act === 'out') { await Cloud.logout(); G.uid = null; acctMsg = ''; scoreOubli(); renderAcct(); }
  if (act === 'erase') {
    if (!eraseArm) { eraseArm = true; renderAcct(); repose(); setTimeout(() => { eraseArm = false; if (acct.classList.contains('on')) renderAcct(); }, 5000); return; }
    // la partie en ligne d'abord : si l'effacement échoue, on le dit et on ne touche à rien d'autre
    if (cloudOn && Cloud.user()) {
      try { await Cloud.eraseMyData(); } catch (err) { eraseArm = false; acctMsg = 'Effacement impossible pour le moment : ' + err.message + '. Rien n’a été supprimé sur cet appareil.'; renderAcct(); return; }
    }
    try { for (const k of [SAVE_KEY, 'sylve-tuto', CONSEIL_KEY]) localStorage.removeItem(k); } catch (err) { /* rien */ }
    noSave = true; location.reload();
  }
});
const score = s => (s.life || 0) + (s.total || 0);
// ---------- envoi du score au classement ----------
// Le serveur borne ce qu'un compte peut déclarer : tant par minute depuis sa création, tant par minute depuis son dernier
// envoi (supabase/migrations/005). Quand il refuse, le jeu n'insiste pas : il envoie ce que le serveur accepte, et le score
// classé rejoint le score réel au fil des minutes. La partie, elle, est enregistrée à part : rien n'est perdu.
// Tout ceci vit en mémoire, rien dans la sauvegarde, et tout est oublié à la déconnexion ou au changement de compte.
// frein : { max, t, rythme } tant que le classement est en retard (max accepté à l'instant t, rythme autorisé par minute).
// scoreRepos : après un échec, pas de nouvel envoi avant cet instant ; l'attente double à chaque échec, de 1 à 32 minutes.
// scoreEnCours : un seul envoi à la fois (la minuterie, l'onglet Classement et le bouton « Synchroniser » peuvent se croiser).
// scoreEchec : '' si le dernier envoi est passé, 'refus' si le serveur n'en a pas voulu, 'panne' s'il n'a pas répondu.
// scoreDit : le dernier avertissement écrit dans la console (chacun n'y est écrit qu'une fois par série d'échecs).
// scoreDoute : face à un serveur d'avant la 005, le jeu calcule lui-même ce qui passerait, avec l'horloge de l'appareil ;
//   si ce calcul est refusé, l'horloge est fausse : la part de la hausse calculée que le jeu ose déclarer est divisée par deux.
// scoreTour : change quand le compte change ; un envoi parti pour le compte précédent ne touche plus à rien à son retour.
let frein = null, scoreRepos = 0, scorePause = 0, scoreEnCours = false, scoreEchec = '', scoreDit = '', scoreDoute = 1, scoreTour = 0;
function scoreOubli() { frein = null; scoreRepos = 0; scorePause = 0; scoreEchec = ''; scoreDit = ''; scoreDoute = 1; scoreTour++; acctProfil = null; rankData = null; rankAt = 0; jetonsMis = -1; jetonsRepos = 0; }
// La phrase qui dit où en est le score classé, pour le panneau Compte et l'onglet Classement ; vide quand tout va bien.
// classe : le score lu dans le classement (null si on ne le connaît pas : la phrase se passe alors de chiffre).
const insec = t => t.replace(/ ([:;])/g, '\u00a0$1'); // pas de retour à la ligne avant un deux-points ou un point-virgule
function scoreNote(classe) {
  if (frein) return insec(`Ton score rejoint le classement petit à petit${classe != null && classe < score(G) ? ` : ${big(classe)} inscrits pour l’instant, sur ${big(score(G))}` : ''}. Rien n’est perdu : ta partie est enregistrée à part.`);
  if (scoreEchec === 'refus') return insec('Le classement n’a pas pris ton score pour l’instant. Le jeu le proposera de nouveau tout seul ; ta partie, elle, est bien enregistrée.');
  if (scoreEchec === 'panne') return insec('Le classement ne répond pas pour le moment : ton score sera envoyé plus tard. Ta partie, elle, est bien enregistrée.');
  return '';
}
async function sendScore(s) {
  if (scoreEnCours || performance.now() < scoreRepos) return;
  scoreEnCours = true;
  try { await sendScoreUn(s); } finally { scoreEnCours = false; }
}
async function sendScoreUn(s) {
  const tour = scoreTour, vrai = score(s), dit = async v => await Cloud.submitScore(v, s.unl.length, discovered()) || { ok: true }; // « || » : un js/cloud.js d'avant, encore en cache, ne rend rien
  const borne = () => Math.min(vrai, Math.floor(frein.max + frein.rythme * (performance.now() - frein.t) / 60000));
  let v = frein ? borne() : vrai, r = await dit(v);
  // refus pour progression trop rapide : on envoie ce qui passerait. Deux envois plafonnés au plus par tour.
  for (let k = 0; k < 2 && !r.ok && r.plafond && tour === scoreTour; k++) {
    let lim = r.max != null ? { max: r.max, rythme: r.rythme } : null, calcule = false;
    if (!lim) { // serveur d'avant la migration 005 : il ne dit rien, le jeu refait le calcul
      const c = Cloud.scoreLimit ? await Cloud.scoreLimit().catch(() => null) : null;
      if (c && c.max != null) { const base = c.base || 0; lim = { max: Math.min(c.max, base + Math.max(0, c.max - base) * scoreDoute), rythme: c.rythme }; calcule = true; }
    }
    if (!lim || tour !== scoreTour) break;
    frein = { max: lim.max, t: performance.now(), rythme: lim.rythme };
    v = borne(); r = await dit(v);
    if (calcule && !r.ok && r.plafond) scoreDoute = Math.max(scoreDoute / 2, 1 / 1024);
  }
  if (tour !== scoreTour) return; // le compte a changé pendant l'envoi
  if (r.ok) { frein = frein && v < vrai ? { max: v, t: performance.now(), rythme: frein.rythme } : null; scorePause = 0; scoreEchec = ''; scoreDit = ''; return; }
  // échec : la partie continue, on réessaiera plus tard, de moins en moins souvent. Le message du serveur va dans la console, une fois.
  scoreEchec = r.refus ? 'refus' : 'panne';
  const mot = (r.refus ? 'Sylve : le classement n’a pas pris le score (réponse du serveur : « ' : 'Sylve : classement injoignable pour le moment (« ') + (r.message || 'pas de réponse') + ' »). Le score sera proposé de nouveau plus tard ; la partie est enregistrée à part.';
  if (mot !== scoreDit) { console.warn(mot); scoreDit = mot; }
  frein = null; scorePause = Math.min(32, scorePause * 2 || 1); scoreRepos = performance.now() + scorePause * 60000 - 5000;
}
// Jetons du hameau : envoyés seulement s'il y en a de nouveaux. Le serveur peut n'en inscrire qu'une partie (migration 006) : le reste repart dix minutes plus tard.
let jetonsMis = -1, jetonsRepos = 0;
async function sendJetons(s) {
  const n = s.agr && s.agr.dom && s.agr.dom.jet || 0, tour = scoreTour; if (!n || n <= jetonsMis || performance.now() < jetonsRepos || !Cloud.submitJetons) return;
  jetonsRepos = performance.now() + 600000; const r = await Cloud.submitJetons(n); if (tour === scoreTour && r != null) { jetonsMis = r; if (r >= n) jetonsRepos = 0; }
}
const jetonsTxt = n => `${fr(n)} jeton${n > 1 ? 's' : ''}`;
// Une ligne de classement : la sève, et les jetons s'il y en a.
const lbValeur = (t, r) => `<b>${t}${r.jetons > 0 ? `<small class="jetons">${jetonsTxt(r.jetons)}</small>` : ''}</b>`;
let cloudHold = false; // tant que le joueur n'a pas choisi entre deux parties, rien n'est envoyé
let envoiT = 0; // heure de la dernière partie que cette page a envoyée au compte
const RECENT_MS = 90000; // au-delà, la partie du compte est plus récente que celle d'ici : un autre appareil a joué (pagehide et la minuterie gardent la nôtre à jour)
let saveDit = false; // une sauvegarde en ligne qui échoue n'est écrite qu'une fois dans la console, jusqu'à la prochaine réussite
// Rend true si la sauvegarde est arrivée sur le compte (le score, lui, suit ses propres règles : voir sendScore).
async function pushCloud(state) {
  if (!cloudOn || !Cloud.user() || cloudHold) return false;
  const s = state || snapshot(); s.uid = G.uid = Cloud.user().id;
  // un autre appareil a joué pendant que cette page dormait (téléphone en veille, onglet oublié) : on n'écrase pas, on demande
  try { if (await Cloud.ailleurs()) { if (!state) await pullCloud(true); return false; } } catch (e) { return false; }
  const avant = envoiT; envoiT = s.t || 0;
  try { await Cloud.save(s); saveDit = false; } catch (e) { envoiT = avant; if (!saveDit) { console.warn('Sylve : la sauvegarde en ligne n’a pas abouti, elle sera retentée.', e); saveDit = true; } return false; }
  try { if (!s.fast) { await sendScore(s); await sendJetons(s); } } catch (e) { console.warn(e); }
  return true;
}
// autre : on sait déjà qu'un autre appareil a écrit la partie du compte.
async function pullCloud(autre) {
  const u = Cloud.user(); if (!u) return;
  let r = null;
  try { r = await Cloud.load(); } catch (e) { console.warn(e); return; }
  const cs = r && r.state ? migrate(r.state) : null;
  const foreign = G.uid && G.uid !== u.id, differ = cs && Math.abs(score(cs) - score(G)) > 1;
  // un hameau en ligne, absent d'ici ou nettement plus avancé (plus d'une saison), ne s'efface jamais sans le demander
  const domPlus = cs && cs.agr.accueil && (!G.agr.accueil || (cs.agr.h || 0) > (G.agr.h || 0) + window.SYLVE_ECO.SEASON_T);
  // enregistrée depuis un autre appareil après notre dernière visite : le gain d'absence peut faire passer notre score devant, alors que des achats
  // (parcelles, ouvrages, années du hameau) n'existent que là-bas. On demande.
  const recent = !!cs && (!!autre || cs.t > Math.max(G.t || 0, envoiT) + RECENT_MS);
  // même compte, et cet appareil est en avance : la copie en ligne est seulement un peu ancienne, on la met à jour sans déranger
  if (cs && !foreign && G.uid === u.id && score(cs) <= score(G) && !domPlus && !recent) { pushCloud(); return; }
  if ((cs && (differ || foreign || domPlus || recent)) || (!cs && foreign && score(G) > 50)) { cloudHold = true; askChoice(cs, foreign, recent); return; }
  pushCloud();
}
// Deux parties existent : le joueur choisit, rien ne se recharge sans lui.
function askChoice(cs, foreign, recent) {
  const d = $('choice'), sum = s => `${big(score(s))} sève récoltée en tout, ${s.unl.length} milieu${s.unl.length > 1 ? 'x' : ''} sur ${ORDER.length}${s.agr && s.agr.accueil && s.agr.dom ? `, hameau de niveau ${s.agr.dom.niv}, année ${agrHorloge(s.agr.h || 0).an}` : ''}`;
  $('chTxt').textContent = foreign ? 'Cette partie a été jouée avec un autre compte.' : recent ? 'La partie de ton compte est plus récente : elle a été jouée sur un autre appareil.' : 'Ton compte contient une autre partie que celle de cet appareil.';
  $('chDev').textContent = 'Sur cet appareil : ' + sum(G);
  $('chCloud').textContent = cs ? 'Sur ton compte : ' + sum(cs) : 'Sur ton compte : aucune partie';
  $('chKeepCloud').textContent = cs ? 'Reprendre la partie du compte' : 'Commencer une partie neuve';
  d.onclose = () => {
    cloudHold = false;
    if (d.returnValue === 'cloud') { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(cs ? saveForme(Object.assign(cs, { uid: Cloud.user().id })) : Object.assign(fresh(), { v: SAVE_V, t: Date.now(), uid: Cloud.user().id }))); } catch (e) { /* rien */ } location.reload(); }
    else if (d.returnValue === 'device') pushCloud();
    else cloudHold = true; // fermé sans choisir : on ne synchronise pas, on redemandera à la prochaine connexion
  };
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
// compteVu : le compte pour lequel les variables d'envoi du score ont été remplies.
let compteVu = null;
async function cloudInit() {
  cloudOn = await Cloud.init(); cloudVu = true;
  if (cloudOn && !Cloud.user()) {
    if (Cloud.linkFailed()) { acctMsg = 'Ce lien de connexion a expiré ou a déjà servi. Demande un nouvel e-mail.'; toast('Connexion', acctMsg, 'Compte', () => acctOpen(true)); }
    Cloud.providers().then(l => { acctProv = l; if (l.length && acct.classList.contains('on') && !Cloud.user() && !acct.contains(document.activeElement)) renderAcct(); });
  }
  if (acct.classList.contains('on')) renderAcct();
  if (!cloudOn) return;
  compteVu = Cloud.user() ? Cloud.user().id : null;
  // Seule une vraie connexion déclenche la comparaison (pas le rafraîchissement du jeton toutes les heures).
  Cloud.onChange((u, ev) => {
    const id = u ? u.id : null;
    if (id !== compteVu) { compteVu = id; scoreOubli(); } // déconnexion, ou autre compte : on repart de zéro pour le classement
    if (acct.classList.contains('on')) renderAcct();
    if (u && ev === 'SIGNED_IN') pullCloud();
  });
  if (Cloud.user()) pullCloud();
  setInterval(() => pushCloud(), 60000);
}
