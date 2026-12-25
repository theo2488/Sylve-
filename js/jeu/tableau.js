// Sylve, le jeu : tableau.
// Barre de ressources, messages et chantiers.
'use strict';

// ---------- HUD ----------
function draw() {
  const r = rates();
  $('vS').textContent = big(G.seve); $('rS').textContent = '+' + num(r.S * 60) + '/min';
  $('vA').textContent = big(G.rec); $('rA').textContent = '+' + num(r.A * 60) + '/min';
  $('vR').textContent = fr(Math.round(r.R)) + ' %'; $('rR').textContent = 'stabilité';
  $('vC').textContent = big(G.emerv); $('rC').textContent = '+' + num(r.C * 60) + '/min';
  $('hLab').textContent = r.h.stage[0]; $('hp').style.color = r.h.stage[1];
  $('hp').title = 'Santé du milieu : ≈ ' + fr(r.h.eff) + ' espèces équivalentes, bonus ×' + fr(r.h.mult, 2);
  $('hBar').style.width = r.h.pct + '%';
  $('hTxt').textContent = '≈ ' + fr(r.h.eff) + ' espèces équivalentes · ×' + fr(r.h.mult, 2);
  const nx = ORDER.find(b => !isOpen(b)), gb = $('goBtn');
  if (!nx) { // tous les milieux sont là : la carte suit l'objectif le plus avancé
    const L = goals().filter(g => !g.ok).sort((a, b) => b.v / b.n - a.v / a.n)[0];
    notifier('ready', null); gb.hidden = true; notifier('next', L ? 'carte' : null);
    if (L) { $('nxL').textContent = 'Objectif : ' + L.t; $('nxB').style.width = Math.min(100, L.v / L.n * 100) + '%'; $('nxT').textContent = fr(L.v) + ' / ' + fr(L.n); }
    return; }
  notifier('next', 'carte');
  const P = PROJ[nx], pc = projCost(nx), st = projState(nx);
  gb.hidden = st === 'hidden';
  if (st === 'run') { $('nxL').textContent = 'Travaux : ' + P.t; $('nxB').style.width = G.proj.p * 100 + '%'; $('nxT').textContent = fr(G.proj.p * 100) + ' %'; gb.textContent = 'Voir'; gb.disabled = false; }
  else if (st === 'hidden') { $('nxL').textContent = 'Prochain : ' + bName(nx); $('nxB').style.width = Math.min(100, G.total / P.reveal * 100) + '%'; $('nxT').textContent = big(G.total) + ' / ' + big(P.reveal) + ' sève'; }
  else {
    $('nxL').textContent = P.t;
    const k = P.cine ? 1 : Math.min(G.seve / Math.max(1, pc[0]), pc[1] ? G.rec / pc[1] : 1);
    $('nxB').style.width = Math.min(100, k * 100) + '%';
    $('nxT').textContent = P.cine ? 'Prêt' : big(pc[0]) + ' sève' + (pc[1] ? ' · ' + big(pc[1]) + ' récoltes' : '');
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
  return G.total >= PROJ[b].reveal ? 'ready' : 'hidden';
}
const projDur = b => PROJ[b].dur * (has('succession') ? SKILL.succession : 1);
const canStart = b => projState(b) === 'ready' && G.seve >= projCost(b)[0] && G.rec >= projCost(b)[1];
// le message reste tant qu'on le survole ou qu'il a le focus (WCAG 2.2.1)
function toastHide() { clearTimeout(toast.t); toast.t = setTimeout(() => { const t = $('toast'); if (t.matches(':hover,:focus-within')) toastHide(); else t.classList.remove('on'); }, 12000); }
function toast(title, sub, label, fn) {
  $('toastN').textContent = title; $('toastP').textContent = sub; $('toastGo').textContent = label; toast.fn = fn;
  if ($('toast').liberer) $('toast').liberer();
  $('toast').classList.add('on'); clearTimeout(toast.t); toastHide();
}
$('toastGo').addEventListener('click', () => { $('toast').classList.remove('on'); if (toast.fn) toast.fn(); });
function reveal(b) {
  unlocked.add(b); if (!G.unl.includes(b)) G.unl.push(b);
  counts = SylveScene.counts();
  toast('Nouveau milieu : ' + bName(b), 'La terre reprend vie.', 'Visiter', () => visit(b));
  buildShop(); buildList(); buildChips(); buildHerb(); draw();
  if (ficheId === 'proj:' + b) closeFiche();
}
function startProject(b) {
  if (!canStart(b)) return;
  const P = PROJ[b];
  if (P.cine) { startCine(); return; }
  const pc = projCost(b); G.seve -= pc[0]; G.rec -= pc[1]; G.proj = { b, p: 0 };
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
    toast('Nouveau chantier : ' + PROJ[nx].t, PROJ[nx].cine ? 'Un événement hors de portée humaine.' : 'Réunis les ressources pour le lancer.', 'Voir', () => openProject(nx));
  }
}
$('goBtn').addEventListener('click', () => {
  const nx = ORDER.find(b => !isOpen(b)); if (!nx) return;
  if (projState(nx) === 'run') { if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(nx); } }
  else startProject(nx);
});
$('ready').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) startProject(nx); });
$('nxL').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) openProject(nx); else setView('arbre'); });
