// Sylve, le jeu : guide.
// Guide des premiers pas et gains hors ligne.
'use strict';

// ---------- guide des premiers pas ----------
// Cinq bulles, une à la fois, ancrées sur l'élément concerné ; « Passer le guide » les coupe toutes.
// Sur petit écran, la pépinière recouvre la carte d'objectif : on la range pour que le guide montre un élément visible.
function tutoCarte() { if (petitEcran() || innerWidth <= 900) shopOpen(false); if ($('next').hidden) toutMontrer(); }
const TUTO = [
  { at: () => $('vS').closest('.chip'), t: 'Bienvenue sur ta friche. Chaque plante produit de la sève en continu, même quand tu ne fais rien.', ok: 'Compris' },
  { at: () => $('shopList').querySelector('.buy:not([disabled])') || $('shopBtn'), t: 'Plante ici : chaque pied augmente ta production. Le badge « Meilleur choix » montre l’achat le plus rentable.', until: () => Object.keys(G.bought).length > 0, prep: () => { if (!shop.classList.contains('on')) shopOpen(true); const b = $('shopList').querySelector('.buy:not([disabled])'); if (b && petitEcran()) b.closest('.it').scrollIntoView({ block: 'center' }); } },
  { at: () => $('next'), t: 'La sève récoltée fait avancer cette carte. Au bout, un chantier se révèle et ouvre un nouveau milieu.', ok: 'Compris', prep: tutoCarte },
  { at: () => $('goBtn'), t: 'Le chantier est prêt : lance les travaux pour changer le champ labouré en prairie.', when: () => projState('prairie') === 'ready' || isOpen('prairie'), until: () => !!G.proj || isOpen('prairie'), prep: tutoCarte },
  { at: () => $('next'), t: 'Varie tes plantes : une parcelle diversifiée produit plus, et une espèce trop présente attire les ravageurs.', when: () => Object.values(G.bought).some(n => n >= 3), ok: 'Compris' }
];
let tutoStep = (() => { try { const v = localStorage.getItem('sylve-tuto'); return v === 'done' ? TUTO.length : +v || 0; } catch (e) { return 0; } })();
let tutoShown = -1;
function tutoSave() { try { localStorage.setItem('sylve-tuto', tutoStep >= TUTO.length ? 'done' : String(tutoStep)); } catch (e) { /* rien */ } }
// la bulle sort, puis la suivante entre à sa place
function tutoNext() { tutoStep++; tutoSave(); montrer($('tuto'), false); tutoShown = -1; setTimeout(tutoTick, mouv('t2') + 20); }
function tutoTick() {
  const el = $('tuto');
  if (tutoStep >= TUTO.length || view !== 'parcelle' || document.body.classList.contains('cine') || $('toast').classList.contains('on') || $('choice').open) { montrer(el, false); tutoShown = -1; return; }
  const S = TUTO[tutoStep];
  if (S.until && S.until()) { tutoNext(); return; }
  if (S.when && !S.when()) { montrer(el, false); return; }
  if (tutoShown !== tutoStep) {
    if (el.classList.contains('sort')) return; // la bulle précédente finit de sortir
    if (S.prep) S.prep();
    $('tutoT').textContent = S.t; $('tutoN').textContent = `${tutoStep + 1} / ${TUTO.length}`;
    $('tutoOk').hidden = !S.ok; $('tutoOk').textContent = S.ok || '';
    montrer(el, true); tutoShown = tutoStep; announce(S.t);
  }
  const tg = S.at(); if (!tg) return;
  if (tg.closest('#next[hidden]')) toutMontrer(); // le guide a besoin de la carte qu'il montre
  // la bulle se pose sous toute la barre de ressources (sur deux lignes au téléphone), la flèche reste sur l'élément visé
  const r = tg.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, bas = (tg.closest('.bar1') || tg).getBoundingClientRect().bottom;
  let x = r.left + r.width / 2 - w / 2, y = bas + 12, up = false, cote = false;
  if (y + h > innerHeight - 80) { y = r.top - h - 12; up = true; }
  // Élément visé dans la pépinière : la bulle ne doit pas couvrir les plantes qu'elle invite à acheter. Elle se pose à gauche du panneau,
  // à la hauteur du bouton (flèche sur le côté) ; s'il n'y a pas la place (panneau en tiroir sur téléphone), au-dessus du panneau.
  const pan = tg.closest('.shop.on');
  if (pan) {
    const p = pan.getBoundingClientRect();
    if (p.left - w - 22 >= 0) { cote = true; up = false; x = p.left - w - 12; y = Math.min(innerHeight - h - 10, Math.max(10, r.top + r.height / 2 - h / 2)); }
    else { up = true; y = p.top - h - 12; }
  }
  y = Math.max(10, y);
  el.style.left = Math.max(10, Math.min(innerWidth - w - 10, x)) + 'px'; el.style.top = y + 'px';
  el.classList.toggle('up', up && !cote); el.classList.toggle('cote', cote);
  el.style.setProperty('--ax', (r.left + r.width / 2 - Math.max(10, Math.min(innerWidth - w - 10, x))) + 'px');
  el.style.setProperty('--ay', Math.max(16, Math.min(h - 16, r.top + r.height / 2 - y)) + 'px');
}
$('tutoOk').addEventListener('click', tutoNext);
$('tutoSkip').addEventListener('click', () => { tutoStep = TUTO.length; tutoSave(); montrer($('tuto'), false); announce('Guide fermé.'); });
addEventListener('resize', () => { tutoShown = -1; tutoTick(); inset(); });

// ---------- gains hors ligne ----------
// Le bilan écologique (G.agr) ne compte que le jeu actif : l'absence n'y ajoute rien, ni équilibre ni pullulation.
function offline(sec) {
  if (sec < 60 || sec > 3.2e7) return;
  const [hMax, part] = has('dormance') ? SKILL.dormance : OFFLINE, s = Math.min(sec, hMax * 3600), r = rates();
  const gs = seveCalme(r) * s * part, ga = r.A * s * part, gc = r.C * s * part;
  G.seve += gs; G.total += gs; G.rec += ga; G.emerv += gc;
  if (G.proj) G.proj.p = Math.min(1, G.proj.p + s / projDur(G.proj.b));
  if (G.pest) G.pest.left = Math.max(0, G.pest.left - s);
  for (const b in G.deg) if (G.deg[b].left != null) G.deg[b].left = Math.max(.1, G.deg[b].left - s);
  // Horloge du domaine (à l'arrêt tant que le hameau n'est pas accueilli) : elle vit un temps équivalent, 8 h au plus à 25 %, soit deux années agricoles au plus.
  if (G.agr.accueil) agrAvance(agrAbsence(sec), true);
  if (gs < 1) return;
  const dur = s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.round(s / 60)} min`;
  setTimeout(() => toast('Pendant ton absence', `${dur} de pousse${sec > s ? ' (plafond atteint)' : ''} : +${big(gs)} sève, +${big(ga)} récoltes.`, 'Merci', null), 1400);
}
