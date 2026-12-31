// Sylve, le jeu : guide.
// Guide de départ et gains hors ligne. Les conseils : conseils.js ; la page « Guide » : aide.js.
'use strict';

// ---------- guide de départ ----------
// Sept bulles, une à la fois, posées sur l'élément concerné. Chacune, sauf la première, suit un vrai geste : elle s'en va quand il est fait. Aucune ne bloque le jeu,
// et « Passer le guide » les coupe toutes. Textes : SYLVE.guide.depart (js/data-guide.js). Pourquoi ainsi : docs/conception.md, « Le guide ».
// at : l'élément montré ; when : ce qu'elle attend pour paraître ; until : le geste fait ; prep : ce qui rend l'élément visible ; cede : elle laisse la place
// à la suivante ; saut : geste déjà fait, rien à dire. Geste déjà fait à l'arrivée : la bulle dit quand même son idée, une fois (deja).
// Sur petit écran, la pépinière recouvre la carte d'objectif : on la range pour que le guide montre un élément visible.
function tutoCarte() { if (petitEcran() || innerWidth <= 900) shopOpen(false); if ($('next').hidden) toutMontrer(); }
// La tuile à montrer si la pépinière est ouverte, sinon son bouton : le guide ne l'ouvre de lui-même que pour le premier achat.
function tutoTuile(choix) {
  if (!shop.classList.contains('on')) return $('shopBtn');
  const L = [...$('shopList').querySelectorAll('.it')].filter(x => choix(G.bought[x.dataset.id] || 0)), it = L.sort((x, y) => (G.bought[y.dataset.id] || 0) - (G.bought[x.dataset.id] || 0))[0];
  return it ? it.querySelector('.buy') : $('shopBtn');
}
const tutoVoirTuile = () => { const b = TUTO[tutoStep].at(); if (b && b.closest('.it')) b.closest('.it').scrollIntoView({ block: 'center' }); };
const TUTO = [
  { id: 'seve', at: () => $('vS').closest('.chip') },
  { id: 'planter', at: () => $('shopList').querySelector('.buy:not([disabled])') || $('shopBtn'), until: () => Object.keys(G.bought).length > 0, prep: () => { if (!shop.classList.contains('on')) shopOpen(true); const b = $('shopList').querySelector('.buy:not([disabled])'); if (b && petitEcran()) b.closest('.it').scrollIntoView({ block: 'center' }); } },
  { id: 'carte', at: () => $('next'), prep: tutoCarte },
  { id: 'palier', at: () => tutoTuile(n => n > 0 && n < MILES[0]), until: () => Object.values(G.bought).some(n => n >= MILES[0]), cede: () => projState('prairie') !== 'hidden', prep: tutoVoirTuile },
  { id: 'varier', at: () => tutoTuile(n => !n), until: () => Object.values(G.bought).filter(n => n > 0).length > 1, cede: () => projState('prairie') !== 'hidden', prep: tutoVoirTuile },
  { id: 'chantier', at: () => $('goBtn').hidden ? $('next') : $('goBtn'), when: () => projState('prairie') !== 'hidden', until: () => !!G.proj || isOpen('prairie'), saut: true, prep: tutoCarte },
  { id: 'fin', at: () => [$('aideBtn'), $('acctBtn')].find(guideVisible), prep: () => { if (innerWidth <= 900) shopOpen(false); } }
];
let tutoStep = (() => { try { const v = localStorage.getItem('sylve-tuto'); return v === 'done' ? TUTO.length : +v || 0; } catch (e) { return 0; } })();
let tutoShown = -1, tutoDeja = false, tutoRevue = false; // tutoDeja : la bulle affichée n'attend aucun geste ; tutoRevue : le joueur revoit le guide, rien n'est à refaire
function tutoSave() { if (tutoRevue && tutoStep < TUTO.length) return; try { localStorage.setItem('sylve-tuto', tutoStep >= TUTO.length ? 'done' : String(tutoStep)); } catch (e) { /* rien */ } }
// la bulle sort, puis la suivante entre à sa place
function tutoNext() { tutoStep++; tutoSave(); if (tutoStep >= TUTO.length) tutoRevue = false; montrer($('tuto'), false); tutoShown = -1; setTimeout(tutoTick, mouv('t2') + 20); }
// « Revoir le guide de départ » : les mêmes bulles, à lire. Une page rechargée en route ne les redonne pas.
function tutoRevoir() { setView('parcelle'); closeFiche(); domUiOuvrir(false); acctOpen(false); if (SylveScene.current() !== 'ile') visit('ile'); tutoRevue = true; tutoStep = 0; tutoShown = -1; conseilCacher(); $('toast').classList.remove('on'); setTimeout(() => { tutoTick(); if (!$('tuto').hidden) $('tutoOk').focus({ preventScroll: true }); }, mouv('t3') + 40); }
const guideVisible = el => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
// Un panneau ouvert recouvre ce que la bulle montre : elle attend.
const guideGene = () => [acct, list, $('biomes')].some(x => x.classList.contains('on')) || (innerWidth <= 900 && [fiche, $('domaine')].some(x => x.classList.contains('on')));
const guideScene = () => document.body.classList.contains('cine') || !!document.querySelector('dialog[open]') || !$('renouv').hidden || $('trans').classList.contains('on') || busy;
function tutoTick() {
  const el = $('tuto');
  if (tutoStep >= TUTO.length || view !== 'parcelle' || guideScene() || guideGene() || $('toast').classList.contains('on')) { montrer(el, false); tutoShown = -1; return; }
  const S = TUTO[tutoStep], T = D.guide.depart[S.id], neuve = tutoShown !== tutoStep;
  if (!tutoRevue) {
    if (S.cede && S.cede()) { tutoNext(); return; }
    if (S.when && !S.when()) { montrer(el, false); return; }
    if (S.until && S.until() && (S.saut || !(neuve || tutoDeja))) { tutoNext(); return; }
  }
  if (neuve) {
    if (el.classList.contains('sort')) return; // la bulle précédente finit de sortir
    if (S.prep) S.prep();
    tutoDeja = tutoRevue || !!(S.until && S.until());
    const t = guideTexte(tutoDeja && T.deja || T.t), ok = tutoDeja ? (S.id === 'fin' ? T.ok : 'Compris') : T.ok;
    $('tutoT').textContent = t; $('tutoN').textContent = `${tutoStep + 1} / ${TUTO.length}`;
    $('tutoOk').hidden = !ok; $('tutoOk').textContent = ok || ''; $('tutoSkip').hidden = S.id === 'fin'; $('tutoSkip').textContent = tutoRevue ? 'Fermer' : 'Passer le guide';
    montrer(el, true); tutoShown = tutoStep; announce(t);
  }
  const tg = S.at(); if (!tg) return;
  if (tg.closest('#next[hidden]')) toutMontrer(); // le guide a besoin de la carte qu'il montre
  bullePose(el, tg);
}
// Pose une bulle (guide de départ ou conseil) près d'un élément.
// la bulle se pose sous toute la barre de ressources (sur deux lignes au téléphone), la flèche reste sur l'élément visé
function bullePose(el, tg) {
  const r = tg.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, bas = (tg.closest('.bar1') || tg).getBoundingClientRect().bottom;
  let x = r.left + r.width / 2 - w / 2, y = bas + 12, up = false, cote = false;
  if (y + h > innerHeight - 80 && (r.top - h - 12 >= 10 || y + h > innerHeight - 10)) { y = r.top - h - 12; up = true; } // écran peu haut : plutôt au ras du bas que sur l'élément montré
  // Élément visé dans la pépinière : la bulle ne doit pas couvrir les plantes qu'elle invite à acheter. Elle se pose à gauche du panneau,
  // à la hauteur du bouton (flèche sur le côté) ; s'il n'y a pas la place (panneau en tiroir sur téléphone), au-dessus du panneau.
  const pan = tg.closest('.shop.on');
  if (pan) {
    const p = pan.getBoundingClientRect();
    if (p.left - w - 22 >= 0) { cote = true; up = false; x = p.left - w - 12; y = Math.min(innerHeight - h - 10, Math.max(10, r.top + r.height / 2 - h / 2)); }
    else { up = true; y = p.top - h - 12; }
  }
  y = Math.max(10, Math.min(innerHeight - h - 10, y));
  // écran trop bas pour la bulle au-dessus ou au-dessous : à côté de l'élément, jamais dessus
  if (!cote && y < r.bottom && y + h > r.top && x < r.right && x + w > r.left) { x = r.left - w - 12 >= 10 ? r.left - w - 12 : r.right + 12; cote = r.left - w - 12 >= 10; el.classList.toggle('sans', !cote); } else el.classList.remove('sans');
  const g = Math.max(10, Math.min(innerWidth - w - 10, x));
  el.style.left = g + 'px'; el.style.top = y + 'px';
  el.classList.toggle('up', up && !cote); el.classList.toggle('cote', cote);
  el.style.setProperty('--ax', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - g)) + 'px');
  el.style.setProperty('--ay', Math.max(16, Math.min(h - 16, r.top + r.height / 2 - y)) + 'px');
}
$('tutoOk').addEventListener('click', tutoNext);
$('tutoSkip').addEventListener('click', () => { tutoStep = TUTO.length; tutoRevue = false; tutoSave(); montrer($('tuto'), false); tutoShown = -1; announce('Guide fermé.'); });
addEventListener('resize', () => { if (tutoStep < TUTO.length) tutoShown = -1; tutoTick(); inset(); });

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
  if (sec > 600) conseilAbsent = true; // un conseil l'expliquera, la première fois (js/jeu/conseils.js)
  const dur = s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.round(s / 60)} min`;
  setTimeout(() => toast('Pendant ton absence', `${dur} de pousse${sec > s ? ' (plafond atteint)' : ''} : +${big(gs)} sève, +${big(ga)} récoltes.`, 'Merci', null), 1400);
}
