// Sylve, le jeu : tableau.
// Barre de ressources, messages et chantiers.
'use strict';

// ---------- compteurs vivants ----------
// Le nombre affiché rejoint la vraie valeur au lieu de sauter : au fil de l'eau entre deux pas d'horloge, en un demi-temps (MOUV.t4) après un gain
// ou une dépense ponctuels, qui soulèvent aussi la pastille. Le format des nombres ne change pas. En mouvement réduit ou onglet caché : valeur directe.
const COMPTEURS = {};
let compteImage = 0;
function ecrireCompteur(c) { const t = c.format(c.vu); if (t !== c.txt) { c.txt = t; c.el.textContent = t; } }
// debit : ce que la ressource gagne par seconde (null : pas de retour sur la pastille, la valeur glisse seulement)
function compter(id, v, format, debit) {
  const now = performance.now();
  let c = COMPTEURS[id];
  if (!c || RMq.matches || document.hidden) { c = COMPTEURS[id] = { el: $(id), format, de: v, vers: v, vu: v, t0: now, dur: 0, doux: false, vuA: now, txt: c ? c.txt : null, imp: null }; ecrireCompteur(c); return; }
  const saut = v - c.vers, pas = now - c.vuA; c.vuA = now;
  if (!saut) return;
  // gain ponctuel : bien plus que ce que la production apporte en un pas d'horloge (un achat redessine entre deux pas : on compte au moins deux pas)
  const ponctuel = debit == null || saut < 0 || saut > debit * Math.max(pas, MOUV.pas * 2) / 1000 * speed * 3 + 1;
  if (!ponctuel && c.doux && now < c.t0 + c.dur) c.vers = v; // un rattrapage est en cours : il vise la nouvelle valeur sans repartir
  else { c.de = c.vu; c.vers = v; c.t0 = now; c.doux = ponctuel; c.dur = ponctuel ? MOUV.t4 : Math.min(pas, MOUV.pas * 2); }
  if (ponctuel && debit != null) impulsion(c, saut > 0);
  if (!compteImage) compteImage = requestAnimationFrame(compteTic);
}
function compteTic(now) {
  compteImage = 0; let encore = false;
  for (const id in COMPTEURS) {
    const c = COMPTEURS[id]; if (c.vu === c.vers) continue;
    const k = c.dur > 0 ? Math.max(0, Math.min(1, (now - c.t0) / c.dur)) : 1;
    c.vu = k >= 1 ? c.vers : c.de + (c.vers - c.de) * (c.doux ? 1 - Math.pow(1 - k, 3) : k);
    ecrireCompteur(c); if (k < 1) encore = true;
  }
  if (encore) compteImage = requestAnimationFrame(compteTic);
}
// Gain ou dépense : la pastille se soulève à peine, le nombre prend un instant la couleur de la ressource (gain) ou un ton chaud (dépense).
function impulsion(c, gain) {
  if (RMq.matches) return;
  if (c.imp) c.imp.forEach(a => a && a.cancel());
  const teinte = gain ? SV[c.el.id[1]] : '#ffb39e';
  c.imp = [animer(c.el.closest('.chip'), [{ scale: 1 }, { scale: 1.08, offset: .35 }, { scale: 1 }], MOUV.t3),
    animer(c.el, [{ color: teinte }, { color: teinte, offset: .4 }, { color: getComputedStyle(c.el).color }], MOUV.t4)];
}
// Barre de progression : la barre est pleine et s'étire par transform (k de 0 à 1), voir .bar i dans css/interface.css.
function jauge(el, k) { if (el.style.width) el.style.width = ''; el.style.transform = 'scaleX(' + (k > 0 ? Math.min(1, k) : 0).toFixed(4) + ')'; }

// ---------- récompenses ----------
// Trois niveaux, sobres. 1 : palier d'espèce, couche de terreau (anneau doré autour de l'icône). 2 : objectif tenu, espèce nouvelle (liseré qui se
// trace sur le message). 3 : nouveau milieu, savoir acquis, Renouveau (envol d'une douzaine de feuilles, en transform seul).
// En mouvement réduit, il ne reste qu'un fondu de l'anneau ou du liseré (css/interface.css).
function celebrer(niveau, el) {
  if (!el || !el.isConnected) return;
  const ote = (x, ms) => setTimeout(() => x.remove(), ms), html = el instanceof HTMLElement;
  if (html && (niveau === 1 || (niveau === 3 && el.id !== 'toast'))) {
    for (let i = 0; i < 2; i++) { const a = document.createElement('span'); a.className = 'anneau'; a.setAttribute('aria-hidden', 'true'); el.appendChild(a); ote(a, MOUV.t5 + MOUV.t1); }
    animer(el, [{ scale: 1 }, { scale: 1.2, offset: .4 }, { scale: 1 }], MOUV.t4, COURBE.rebond);
  }
  if (html && niveau >= 2 && el.id === 'toast') {
    el.querySelectorAll('.lisere').forEach(x => x.remove());
    el.insertAdjacentHTML('beforeend', `<svg class="lisere" aria-hidden="true"><rect width="100%" height="100%" rx="${parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0}" pathLength="1"/></svg>`);
    ote(el.lastElementChild, MOUV.t5 * 2 + MOUV.t4);
  }
  if (niveau < 3 || RMq.matches) return;
  const b = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'fete'; f.setAttribute('aria-hidden', 'true'); if (el.id === 'toast') f.style.zIndex = 34; // les feuilles sortent de derrière le message, sans passer sur son texte
  f.style.left = (b.left + b.width / 2) + 'px'; f.style.top = (b.top + b.height / 2) + 'px';
  f.innerHTML = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283 + .4, d = 5 + i * 7 % 4; return `<i style="--x:${(Math.cos(a) * d * 1.4).toFixed(2)}rem;--y:${(Math.sin(a) * d * .8 + 2.5).toFixed(2)}rem;--r:${i * 67 % 360}deg;--d:${i % 4 * 40}ms;--c:${['#8fd05a', '#f2b33d', '#a9b64a', '#c6f08a'][i % 4]}"></i>`; }).join('');
  document.body.appendChild(f); ote(f, MOUV.t5 * 1.5 + 300);
}

// ---------- HUD ----------
function draw() {
  const r = rates();
  compter('vS', G.seve, big, r.S); $('rS').textContent = '+' + num(r.S * 60) + '/min'; mytheRappel();
  compter('vA', G.rec, big, r.A); $('rA').textContent = '+' + num(r.A * 60) + '/min';
  compter('vR', r.R, v => fr(Math.round(v)) + ' %', null); $('rR').textContent = 'stabilité';
  compter('vC', G.emerv, big, r.C); $('rC').textContent = '+' + num(r.C * 60) + '/min'; pisteMaj(); palierMaj();
  $('hLab').textContent = r.h.stage[0]; $('hp').style.color = r.h.stage[1];
  $('hp').title = 'Variété de plantes : comme ' + fr(r.h.eff) + ' espèces à parts égales, sève ×' + fr(r.h.mult, 2);
  $('hBar').style.width = r.h.pct + '%';
  $('hTxt').textContent = (r.h.max > DOM[1] ? 'Trop peu de variété' : r.h.max > DOM[0] ? 'Variété à surveiller' : 'Bonne variété de plantes') + ' : sève ×' + fr(r.h.mult, 2);
  const nx = ORDER.find(b => !isOpen(b)), gb = $('goBtn');
  if (!nx) { // tous les milieux sont là : la carte suit l'objectif le plus avancé
    const L = goals().filter(g => !g.ok).sort((a, b) => b.v / b.n - a.v / a.n)[0];
    notifier('ready', null); gb.hidden = true; notifier('next', L ? 'carte' : null);
    if (L) { $('nxL').textContent = 'Objectif : ' + L.t; jauge($('nxB'), L.v / L.n); $('nxT').textContent = fr(L.v) + ' / ' + fr(L.n); }
    return; }
  notifier('next', 'carte');
  const P = PROJ[nx], seuil = projSeuil(nx), st = projState(nx);
  gb.hidden = st === 'hidden';
  if (st === 'run') { $('nxL').textContent = 'Travaux : ' + P.t; jauge($('nxB'), G.proj.p); $('nxT').textContent = fr(G.proj.p * 100) + ' %'; gb.textContent = 'Voir'; gb.disabled = false; }
  else if (st === 'hidden') { $('nxL').textContent = 'Prochain : ' + bName(nx); jauge($('nxB'), G.total / seuil); $('nxT').textContent = big(Math.min(G.total, seuil)) + ' / ' + big(seuil) + ' sève récoltée'; } // sève totale de la partie : un achat ne fait jamais reculer la barre
  else {
    $('nxL').textContent = P.t;
    jauge($('nxB'), 1);
    $('nxT').textContent = P.cine ? 'Prêt' : 'Prêt · ' + big(seuil) + ' sève récoltée';
    gb.textContent = P.cine ? 'Remonter le temps' : 'Lancer'; gb.disabled = !canStart(nx);
  }
  const ok = st === 'ready' && canStart(nx), nouveau = ok && cleNotif.ready !== nx;
  if (nouveau) $('ready').textContent = P.cine ? 'Remonter le temps' : 'Lancer : ' + P.t;
  notifier('ready', ok ? nx : null, view === 'parcelle');
  if (nouveau) announce('Chantier prêt : ' + P.t + '.');
}
// L'accélération ×20 sert aux tests : elle n'apparaît qu'avec ?debug dans l'adresse (le score part au classement).
if (!/[?&]debug\b/.test(location.search)) $('demo').hidden = true;
$('demo').addEventListener('click', e => { speed = speed === 1 ? 20 : 1; G.fast = true; e.currentTarget.setAttribute('aria-pressed', speed > 1); });

function projState(b) {
  if (isOpen(b)) return 'done';
  if (G.proj && G.proj.b === b) return 'run';
  if (ORDER.find(x => !isOpen(x)) !== b) return 'wait';
  return G.total >= projSeuil(b) ? 'ready' : 'hidden';
}
const projDur = b => PROJ[b].dur * (has('succession') ? SKILL.succession : 1) * (saison().proj || 1) * idee('chantier');
const canStart = b => projState(b) === 'ready'; // un chantier ne coûte rien : il suffit d'avoir récolté assez de sève depuis le début
// le message reste tant qu'on le survole ou qu'il a le focus (WCAG 2.2.1)
function toastHide() { clearTimeout(toast.t); toast.t = setTimeout(() => { const t = $('toast'); if (t.matches(':hover,:focus-within')) toastHide(); else t.classList.remove('on'); }, 12000); }
// Si un message est déjà là, son texte s'efface le temps d'un appui (classe .change) avant que le nouveau n'apparaisse : fondu croisé, le panneau reste.
// niveau : récompense éventuelle (voir celebrer), jouée une fois le message arrivé, et après la cinématique s'il y en a une.
// Il n'y a qu'un emplacement de message. Un message affiché a droit à TOAST_MIN millisecondes de lecture : celui qui arrive entre-temps
// attend son tour dans une file courte (TOAST_FILE messages au plus, les plus anciens cèdent), au lieu de l'effacer aussitôt.
const TOAST_MIN = 4000, TOAST_FILE = 5;
// La place du message sur petit écran. En haut, sur les ressources, quand un panneau ou une vue occupe l'écran ; en bas quand le panneau commence
// tout en haut (domaine, téléphone couché) : jamais sur son titre ni sa croix. Revue à chaque message, et quand une vue ou un panneau s'ouvre ou se ferme.
function toastPlace() {
  const t = $('toast'), on = x => x.classList.contains('on'), bas = petitEcran() && document.body.classList.contains('panneau') && (innerHeight <= 480 || domUiOuvert());
  t.classList.toggle('bas', bas); t.classList.toggle('haut', !bas && innerWidth <= 700 && (view !== 'parcelle' || [fiche, shop, acct, list].some(on)));
}
const toastFile = [];
function toastSuite() { clearTimeout(toast.s); const m = toastFile.shift(); if (m) { toast.vu = -TOAST_MIN; toast(...m); } }
function toast(title, sub, label, fn, niveau) {
  const t = $('toast'), reste = TOAST_MIN - (performance.now() - (toast.vu || -TOAST_MIN));
  if (t.classList.contains('on') && reste > 0) {
    toastFile.push([title, sub, label, fn, niveau]); if (toastFile.length > TOAST_FILE) toastFile.shift();
    clearTimeout(toast.s); toast.s = setTimeout(toastSuite, reste); return;
  }
  toast.vu = performance.now();
  if (toastFile.length) { clearTimeout(toast.s); toast.s = setTimeout(toastSuite, TOAST_MIN); }
  const pose = () => {
    $('toastN').textContent = title; $('toastP').textContent = sub; $('toastGo').textContent = label; toast.fn = fn; t.classList.toggle('long', String(title).length + String(sub || '').length > 70);
    t.classList.remove('change'); t.querySelectorAll('.lisere').forEach(x => x.remove());
    toastPlace();
    if (t.liberer) t.liberer();
    t.classList.add('on'); clearTimeout(toast.t); toastHide();
    clearTimeout(toast.f); if (niveau) toast.f = setTimeout(() => { if (t.classList.contains('on')) celebrer(niveau, t); }, mouv('t3') + (document.body.classList.contains('cine') ? MOUV.t5 : 0));
  };
  clearTimeout(toast.c);
  if (t.classList.contains('on')) { t.classList.add('change'); toast.c = setTimeout(pose, mouv('t1')); } else pose();
}
$('toastGo').addEventListener('click', () => { $('toast').classList.remove('on'); if (toast.fn) toast.fn(); });
function reveal(b) {
  unlocked.add(b); if (!G.unl.includes(b)) G.unl.push(b);
  counts = SylveScene.counts();
  toast('Nouveau milieu : ' + bName(b), 'La terre reprend vie.', 'Visiter', () => visit(b), 3);
  buildShop(); buildList(); buildChips(); buildHerb(); draw();
  if (ficheId === 'proj:' + b) closeFiche();
}
function startProject(b) {
  if (!canStart(b)) return;
  const P = PROJ[b];
  if (P.cine) { startCine(); return; }
  G.proj = { b, p: 0 };
  SylveScene.startWorks(b);
  closeFiche();
  if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(b); }
  draw();
}
function stepProject(dt) {
  const nx = ORDER.find(b => !isOpen(b));
  if (!nx) return;
  if (G.proj && G.proj.b === nx) {
    G.proj.p = Math.min(1, G.proj.p + dt / projDur(nx));
    SylveScene.setWorks(nx, G.proj.p);
    if (G.proj.p >= 1) { G.proj = null; SylveScene.finishWorks(nx); reveal(nx); }
  } else if (projState(nx) === 'ready' && !G.seen.includes(nx)) {
    G.seen.push(nx);
    toast('Nouveau chantier : ' + PROJ[nx].t, PROJ[nx].cine ? 'Un événement hors de portée humaine.' : 'Tu as récolté assez de sève : il est prêt, et il ne coûte rien.', 'Voir', () => openProject(nx));
  }
}
$('goBtn').addEventListener('click', () => {
  const nx = ORDER.find(b => !isOpen(b)); if (!nx) return;
  if (projState(nx) === 'run') { if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(nx); } }
  else startProject(nx);
});
$('ready').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) startProject(nx); });
$('nxL').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) openProject(nx); else setView('arbre'); });
