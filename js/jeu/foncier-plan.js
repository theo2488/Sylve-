// Sylve, le jeu : foncier, la vue du plan.
// Le plan des terres en plein écran, avec la fiche de la parcelle choisie (la même que dans le panneau : foncVueParcelle). Téléphone tenu droit : le plan entier en haut, la
// fiche dessous ; couché ou sur ordinateur : la fiche à droite. Clavier : les flèches vont d'une terre à l'autre, Entrée ouvre sa fiche, Échap revient. Tout ce que montre le
// plan se lit aussi dans la liste du panneau. Le dessin est dans foncier-dessin.js ; il n'est fait qu'à l'ouverture, puis quand une terre change d'état.
'use strict';

const PLAN_ZOOM = 3, PLAN_FORMAT = 1720 / 1220, planUi = { zoom: 1, sel: null, courant: 'D3', html: '', bouge: false, etats: null };
const planFeuille = $('planFeuille'), planCadre = $('planCadre'), planPan = $('planPan'); views.plan = $('vPlan');
const planFixe = { B2: ['Ton domaine de départ, avec ses neuf milieux. Il ne se vend pas.', 'Ses milieux se règlent dans le panneau Domaine, rubrique Terres.'], B4: ['La terre du village. Elle ne se vend pas.', 'Elle est réservée aux maisons et aux ouvrages. Ses voisines peuvent s’acheter.'], A2: ['L’étang reste à tous. Il ne se vend pas.', FONT.textes.carte], A3: [FONT.fixes.A3.note, 'Elle ne se vend pas.'] };

// L'état de chaque terre, tel que le dessin l'attend.
function planEtats() {
  const L = foncParcelles(), E = {}, m = {}, pret = {}; for (const id in FONT.fixes) E[id] = 'fixe'; for (const p of L) { E[p.id] = p.etat; if (p.etat === 'acquise') { m[p.id] = CADASTRE.rang(p.b); pret[p.id] = p.pret; } }
  return { L, V: { E, m, pret, ouverts: CADASTRE.milieux.map((b, i) => isOpen(b) ? i : -1).filter(i => i >= 0), niveau: domD().niv } };
}
// Redessine tout le plan. neuf : la parcelle qui vient d'être achetée, dont le lavis s'étend.
function planRefait(neuf) {
  if (view !== 'plan') return; const { L, V } = planEtats(); planUi.etats = L; planTaille(); CADASTRE.dessiner(planFeuille, V); CADASTRE.choisir(planUi.sel); if (planUi.sel && foncUi.milieu) CADASTRE.essayer(planUi.sel, CADASTRE.rang(foncUi.milieu));
  planEtiquettes(V.E); planAvoir(); if (neuf) CADASTRE.colorier(neuf);
}
function planAvoir() { const B = foncBourse(), h = `<li><b>${fr(B.exact, B.exact % 1 ? 1 : 0)}</b> jeton${B.exact >= 2 ? 's' : ''}</li><li><b>${big(B.cote)}</b> de côté</li><li><b>${big(B.main)}</b> de sève</li>`; if ($('planAvoir').innerHTML !== h) $('planAvoir').innerHTML = h; }
const planIcone = n => `<svg aria-hidden="true"><use href="#pl-${n}"/></svg>`;
function planDit(id, p) { if (!p) return `${FONT.fixes[id].nom}. ${planFixe[id][0]}`; return `${p.nom}, ${id}. ${foncUiMot(p)}.${p.etat === 'achetable' || p.etat === 'chere' ? ` Prix : ${foncJ(p.prix.jetons)} et ${foncSeve(p.prix.seve)}.` : p.texte ? ' ' + p.texte : ''}`; }
// Les étiquettes : de vrais boutons posés sur le dessin. Un seul se prend au clavier par Tab ; les flèches passent à la terre voisine.
function planEtiquettes(E) {
  const petit = planFeuille.classList.contains('petit');
  for (const t of CADASTRE.terres) {
    let b = $('pl-e-' + t.id); if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'pl-e-' + t.id; b.dataset.p = t.id; b.style.left = (t.e[0] + 30) / 17.2 + '%'; b.style.top = (t.e[1] + 30) / 12.2 + '%'; planFeuille.append(b); }
    const p = planUi.etats.find(x => x.id === t.id), e = E[t.id], nom = (FONT.parcelles[t.id] || FONT.fixes[t.id]).nom; b.className = 'et ' + e + (e === 'fixe' ? ' lieu' : ''); b.setAttribute('aria-pressed', planUi.sel === t.id); b.setAttribute('aria-label', planDit(t.id, p)); b.tabIndex = t.id === planUi.courant ? 0 : -1;
    const h = (e === 'fixe' ? '' : `<span class="c">${['vierge', 'bloquee', 'acquise'].includes(e) ? planIcone(e) : ''}${t.id}${p.prix && (e === 'achetable' || e === 'chere') ? `<span class="p2">·</span><span class="pj">${p.prix.jetons}${planIcone('jeton')}</span>` : ''}</span>`) + (t.id === 'A3' && petit ? '' : `<span class="n">${esc(nom)}</span>`); if (b.innerHTML !== h) b.innerHTML = h; b.hidden = t.id === 'A3' && petit; // sur téléphone, la rive du port est trop étroite pour un nom : la légende la cite
  }
}

// ---------- la fiche, la légende ----------
function planLegende() {
  const E = [['acquise', 'À toi', 'Peinte à la couleur de son milieu ; à l’encre pendant le chantier.'], ['achetable', 'À vendre', 'Liseré rouge, prix en jetons.'], ['chere', 'Trop chère', 'Limite en tirets : il manque des jetons ou de la sève.'], ['bloquee', 'Bloquée', 'Rayures : la fiche dit ce qui manque.'], ['vierge', 'Pas encore dessinée', 'Achète une voisine pour la faire dessiner.']];
  return `<h3 class="dniv" id="foncT" tabindex="-1">Légende</h3><p>Touche une terre pour lire sa fiche.</p><ul class="pleg">${E.map(a => `<li>${CADASTRE.mini(a[0])}<span><b>${a[1]}</b><small>${a[2]}</small></span></li>`).join('')}</ul>${domUiPli('pl-mil', 'Les milieux', `<ul class="pmil">${CADASTRE.milieux.map(b => `<li>${CADASTRE.vignette(b)}<span>${esc(bName(b))}</span></li>`).join('')}</ul>`, innerWidth > 700)}${domUiPli('pl-sig', 'Les signes', `<ul class="pleg">${CADASTRE.SIGNES.map(a => `<li><svg viewBox="0 0 62 36" aria-hidden="true">${a[1]}</svg><span>${a[0]}</span></li>`).join('')}</ul>`)}<p class="note">${esc(FONT.textes.carte)} ${esc(FONT.fixes.A3.nom)} : ${esc(FONT.fixes.A3.note.toLowerCase().replace(/^./, x => x))}</p>`;
}
// Appelée par domUiDessine() quand le plan est ouvert : les gestes et l'aperçu sont ceux du panneau.
function planFiche() {
  if (view !== 'plan') return; const s = planUi.sel, fixe = s && planFixe[s], h = !s ? planLegende() : fixe ? `<h3 class="dniv" id="foncT" tabindex="-1">${esc(FONT.fixes[s].nom)}</h3><p>${esc(fixe[0])}</p><p>${esc(fixe[1])}</p>` : foncVueParcelle(s);
  const act = document.activeElement, dedans = planPan.contains(act), voulu = domUi.focus, cle = voulu || (dedans && act.dataset.f) || null, y = domUi.haut ? 0 : planPan.scrollTop; domUi.focus = null; domUi.haut = false; $('planX2').hidden = !s; if (h === planUi.html && !voulu) return;
  planUi.html = h; $('planCorps').innerHTML = h; planPan.scrollTop = y; if (cle || dedans) { const n = [...planPan.querySelectorAll('[data-f]')].find(x => x.dataset.f === cle && x.offsetParent) || $('foncT'); n.focus({ preventScroll: !voulu }); }
}
function planChoisir(id, foc) {
  domUi.essai = null; domUi.lu = null; foncUi.milieu = null; if (planUi.sel) $('pl-e-' + planUi.sel).setAttribute('aria-pressed', false); planUi.sel = id; foncUi.parcelle = FONT.parcelles[id] ? id : null; if (id) { planUi.courant = id; $('pl-e-' + id).setAttribute('aria-pressed', true); for (const b of planFeuille.querySelectorAll('.et')) b.tabIndex = b.dataset.p === id ? 0 : -1; }
  CADASTRE.choisir(id); CADASTRE.essayer(id || 'D3', null); domUi.haut = true; planFiche(); if (foc) (id ? $('foncT') : planFeuille.querySelector('.et[tabindex="0"]')).focus({ preventScroll: true }); if (id) planMontrer(id);
}
// Sur un plan agrandi, la terre choisie vient au milieu.
function planMontrer(id) { const b = $('pl-e-' + id); if (planCadre.scrollWidth > planCadre.clientWidth + 2 || planCadre.scrollHeight > planCadre.clientHeight + 2) planCadre.scrollTo({ left: b.offsetLeft - planCadre.clientWidth / 2, top: b.offsetTop - planCadre.clientHeight / 2, behavior: RMq.matches ? 'auto' : 'smooth' }); }

// ---------- ouvrir, fermer ----------
let planDe = 'domaine';
function planOuvrir(id) {
  if (!foncF()) return; planDe = domUiOuvert() ? 'domaine' : 'parcelle'; const s = id || foncUi.parcelle; if (SylveScene.current() !== 'ile') visit('ile'); setView('plan'); planUi.html = ''; planUi.zoom = 1; planUi.sel = null; domUi.essai = null; foncUi.milieu = null; $('toast').classList.remove('on');
  requestAnimationFrame(() => { if (view !== 'plan') return; planRefait(); planChoisir(s || null); setTimeout(() => { if (view === 'plan' && !views.plan.contains(document.activeElement)) $('planH').focus({ preventScroll: true }); }, 60); });
}
// Fermé par le joueur : retour au panneau s'il en venait, sur la même parcelle.
function planFermer() { domUi.essai = null; foncUi.milieu = null; setView('parcelle'); if (planDe === 'domaine') { domUiOuvrir(true, 'parcelles'); domUi.focus = 'f-plan'; domUiDessine(); } else $('bioBtn').focus({ preventScroll: true }); }
$('planX').addEventListener('click', planFermer); $('planX2').addEventListener('click', () => planChoisir(null, true));
views.plan.addEventListener('keydown', e => { if (e.key !== 'Escape') return; e.stopPropagation(); if (domUi.essai) domUiFaire('annuler', {}); else if (planUi.sel) { const s = planUi.sel; planChoisir(null); $('pl-e-' + s).focus({ preventScroll: true }); } else planFermer(); });

// ---------- gestes ----------
planFeuille.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !planUi.bouge) planChoisir(b.dataset.p, true); });
planFeuille.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], b = e.target.closest('.et'); if (!d || !b) return; e.preventDefault(); const a = CADASTRE.terre(b.dataset.p).e; let m = 1e9, k = null;
  for (const p of CADASTRE.terres) { if ($('pl-e-' + p.id).hidden) continue; const u = p.e[0] - a[0], v = p.e[1] - a[1], f = u * d[0] + v * d[1], c = Math.abs(u * d[1]) + Math.abs(v * d[0]); if (f > 30 && c < f * 2.2 && f + c * 1.6 < m) { m = f + c * 1.6; k = p.id; } }
  if (k) { b.tabIndex = -1; planUi.courant = k; const n = $('pl-e-' + k); n.tabIndex = 0; n.focus({ preventScroll: true }); planMontrer(k); }
});
planPan.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('aria-disabled') === 'true') { announce(b.dataset.a === 'f-essai' ? b.textContent.trim() + '.' : 'Pas possible pour l’instant.'); return; } domUiFaire(b.dataset.a, b.dataset); });
planPan.addEventListener('toggle', e => { const c = e.target.dataset && e.target.dataset.pli; if (c && e.target.isConnected) domUi.plis[c] = e.target.open; }, true);
// La feuille garde ses proportions ; elle grandit jusqu'à trois fois dans son cadre, qui défile.
function planTaille() { const w = planCadre.clientWidth, h = planCadre.clientHeight; planFeuille.style.setProperty('--lar', Math.floor(Math.min(w, h * PLAN_FORMAT) * planUi.zoom) + 'px'); }
function planAgrandir(z) {
  const c = planCadre, a = [(c.scrollLeft + c.clientWidth / 2) / c.scrollWidth, (c.scrollTop + c.clientHeight / 2) / c.scrollHeight]; planUi.zoom = Math.max(1, Math.min(PLAN_ZOOM, z)); planRefait(); if (planUi.sel) planMontrer(planUi.sel); else c.scrollTo(a[0] * c.scrollWidth - c.clientWidth / 2, a[1] * c.scrollHeight - c.clientHeight / 2);
  $('planMoins').setAttribute('aria-disabled', planUi.zoom === 1); $('planPlus').setAttribute('aria-disabled', planUi.zoom === PLAN_ZOOM); announce(`Plan agrandi ${fr(planUi.zoom, planUi.zoom % 1 ? 1 : 0)} fois.`);
}
$('planPlus').addEventListener('click', () => { if (planUi.zoom < PLAN_ZOOM) planAgrandir(planUi.zoom + .5); }); $('planMoins').addEventListener('click', () => { if (planUi.zoom > 1) planAgrandir(planUi.zoom - .5); });
{ let s = null; // à la souris, le plan agrandi se tire ; au doigt, il défile tout seul
  planCadre.addEventListener('pointerdown', e => { planUi.bouge = false; if (e.pointerType === 'mouse' && planUi.zoom > 1) s = [e.clientX, e.clientY, planCadre.scrollLeft, planCadre.scrollTop]; });
  addEventListener('pointermove', e => { if (!s) return; const x = e.clientX - s[0], y = e.clientY - s[1]; if (Math.abs(x) + Math.abs(y) > 6) { planUi.bouge = true; planCadre.classList.add('tire'); } if (planUi.bouge) planCadre.scrollTo(s[2] - x, s[3] - y); });
  addEventListener('pointerup', () => { s = null; planCadre.classList.remove('tire'); setTimeout(() => { planUi.bouge = false; }, 0); }); }
if (window.ResizeObserver) { let mi = 0, av = ''; new ResizeObserver(() => { cancelAnimationFrame(mi); mi = requestAnimationFrame(() => { const t = planCadre.clientWidth + '/' + planCadre.clientHeight; if (view === 'plan' && planUi.etats && t !== av) { av = t; planRefait(); } }); }).observe(planCadre); }
// Le plan ouvert suit le domaine : à chaque minute de jeu, il n'est redessiné que si une terre a changé d'état.
function planTic() { if (view !== 'plan' || !planUi.etats) return; planAvoir(); const L = foncParcelles(), k = P => P.map(p => p.etat + (p.b || '') + p.pret).join(); if (k(L) !== k(planUi.etats)) planRefait(); }
// L'entrée du bouton « Milieux » (js/jeu/listes.js) : '' tant que le foncier est fermé.
const planPuce = () => foncVisible() ? '<button type="button" data-plan><span style="background:transparent;border:2px solid #f2b33d"></span>Plan des terres</button>' : '';
$('biomes').addEventListener('click', e => { if (e.target.closest('[data-plan]')) { bioPop(false); planOuvrir(); } });
