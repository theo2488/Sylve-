// Sylve, le jeu : notifications.
// Au doigt, on glisse une notification pour dégager la vue. Rien n'est perdu : elle est rangée derrière un petit bouton
// avec leur nombre, et elle revient d'elle-même quand la situation change (autre animal, autre ravageur, autre chantier).
'use strict';

const RANGEABLES = ['encBtn', 'pestBtn', 'tipBtn', 'ready', 'next'];
const CARTE_KEY = 'sylve-carte-rangee';
const cleNotif = {};                                              // ce que chaque notification annonce en ce moment (null : rien)
const rangees = Object.fromEntries(RANGEABLES.map(id => [id, new Set()])); // ce que le joueur a déjà rangé
try { if (localStorage.getItem(CARTE_KEY)) rangees.next.add('carte'); } catch (e) { /* rien */ }

// Montre ou cache un élément par l'attribut hidden, avec une entrée (classe .entre) et une sortie (classe .sort, puis hidden).
// L'entrée est immédiate : l'élément est mesurable et utilisable tout de suite. Pendant la sortie, il ne reçoit plus les gestes.
function montrer(el, oui) {
  if (oui) {
    clearTimeout(el.sortie); el.classList.remove('sort');
    if (el.hidden) { el.hidden = false; el.classList.add('entre'); clearTimeout(el.entree); el.entree = setTimeout(() => el.classList.remove('entre'), mouv('t3') + 40); }
  } else if (!el.hidden && !el.classList.contains('sort')) {
    el.classList.remove('entre'); el.classList.add('sort');
    el.sortie = setTimeout(() => { el.hidden = true; el.classList.remove('sort'); }, mouv('t2'));
  }
}
// Affiche, ou non, une notification. cle : ce qu'elle annonce (null = rien à dire) ; ici : false si elle n'a pas sa place dans la vue.
function notifier(id, cle, ici) {
  if (cle === null) rangees[id].clear();
  cleNotif[id] = cle;
  const cache = cle === null || ici === false || rangees[id].has(cle);
  montrer($(id), !cache);
  drawRange();
}
const rangeeOui = id => cleNotif[id] != null && rangees[id].has(cleNotif[id]);
function memoriserCarte() { try { if (rangeeOui('next')) localStorage.setItem(CARTE_KEY, '1'); else localStorage.removeItem(CARTE_KEY); } catch (e) { /* rien */ } }
// doux : sortie animée (bouton « tout ranger ») ; sinon l'élément vient d'être glissé hors de la vue, il se cache aussitôt
function ranger(id, doux) { rangees[id].add(cleNotif[id]); if (doux) montrer($(id), false); else { clearTimeout($(id).sortie); $(id).classList.remove('sort', 'entre'); $(id).hidden = true; } if (id === 'next') memoriserCarte(); drawRange(); }
function toutMontrer() {
  for (const id of RANGEABLES) { rangees[id].clear(); if (cleNotif[id] != null) montrer($(id), true); }
  memoriserCarte(); draw(); drawEnc(); drawPest(); drawTip(); drawRange();
}
function drawRange() {
  const b = $('rangeBtn'), n = RANGEABLES.filter(rangeeOui).length, alerte = rangeeOui('pestBtn') || rangeeOui('tipBtn'), etat = n + (alerte ? '!' : '');
  if (b.dataset.etat === etat) return;
  b.dataset.etat = etat; b.classList.toggle('alerte', alerte); $('rangeN').textContent = n || '';
  b.setAttribute('aria-label', n ? `Afficher ${n > 1 ? `les ${n} notifications rangées` : 'la notification rangée'}${alerte ? ', dont une alerte' : ''}` : 'Ranger les notifications');
}
// Même résultat sans le geste : le bouton range tout, ou ramène tout.
$('rangeBtn').addEventListener('click', () => {
  if (RANGEABLES.some(rangeeOui)) { toutMontrer(); announce('Notifications affichées.'); return; }
  RANGEABLES.forEach(id => { if (cleNotif[id] != null) ranger(id, true); });
  $('toast').classList.remove('on'); announce('Notifications rangées.');
});

// Geste : à gauche ou à droite, ou vers le haut. Au doigt et au stylet seulement ; la souris garde ses clics.
function glissable(el, fin) {
  let p = null, axe = '', bouge = false, retour = 0;
  const pose = (x, y, o) => { el.style.translate = x || y ? `${x}px ${y}px` : ''; el.style.opacity = o; };
  const libre = () => { clearTimeout(retour); el.style.transition = ''; pose(0, 0, ''); };
  const anime = () => { el.style.transition = RMq.matches ? 'none' : 'translate var(--t-2) var(--e-out), opacity var(--t-2) var(--e-out)'; };
  el.addEventListener('pointerdown', e => {
    bouge = false; if (e.pointerType === 'mouse' || !e.isPrimary) return;
    el.classList.remove('entre'); // l'animation d'entrée ne doit pas retenir l'élément sous le doigt
    libre(); p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; axe = '';
  });
  el.addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!axe) {
      if (Math.hypot(dx, dy) < 10) return;
      axe = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; bouge = true; el.style.transition = 'none';
      try { el.setPointerCapture(p.id); } catch (err) { /* le doigt est déjà levé */ }
    }
    const d = axe === 'x' ? dx : Math.min(0, dy), long = axe === 'x' ? el.offsetWidth : el.offsetHeight * 1.5;
    pose(axe === 'x' ? d : 0, axe === 'x' ? 0 : d, Math.max(.25, 1 - Math.abs(d) / long));
  });
  const lache = (e, annule) => {
    if (!p || e.pointerId !== p.id) return;
    const d = axe === 'x' ? e.clientX - p.x : Math.min(0, e.clientY - p.y), v = Math.abs(d) / Math.max(1, performance.now() - p.t);
    const assez = axe === 'x' ? Math.min(110, el.offsetWidth * .35) : Math.min(48, el.offsetHeight * .5), part = !annule && axe && (Math.abs(d) > assez || (v > .5 && Math.abs(d) > 24));
    p = null; if (!axe) return;
    anime();
    if (!part) { pose(0, 0, ''); retour = setTimeout(libre, MOUV.t2 + 20); return; }
    const s = d < 0 ? -1 : 1;
    if (axe === 'x') pose(s * (innerWidth), 0, 0); else pose(0, -el.offsetHeight - 40, 0);
    retour = setTimeout(() => { fin(); libre(); }, RMq.matches ? 0 : MOUV.t2);
  };
  el.addEventListener('pointerup', e => lache(e, false));
  el.addEventListener('pointercancel', e => lache(e, true));
  // un glissement qui finit sur un bouton ne doit pas l'actionner
  el.addEventListener('click', e => { if (bouge) { bouge = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  el.liberer = libre;
}
RANGEABLES.forEach(id => glissable($(id), () => { ranger(id); announce('Notification rangée.'); }));
glissable($('toast'), () => $('toast').classList.remove('on'));
