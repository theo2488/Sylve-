// Sylve, le jeu : domaine, le panneau.
// Ouvre et ferme le panneau « Domaine », garde ce que le joueur est en train de régler, applique ses décisions par la façade (js/jeu/domaine.js),
// annonce ce qui arrive. Ce qui s'affiche est écrit dans domaine-interface-vues.js. Aucune règle du jeu ici.
// Coût : domGrandeur() et ses voisines refont une prévision (environ 40 ms). Elles servent à l'ouverture, après une action et une fois par minute
// de jeu ; entre-temps, domUiTic() ne lit que domResume().
'use strict';

// ---------- état de l'interface (rien de tout cela n'est dans la sauvegarde) ----------
const DOMUI_ECRAN = 'sylve-domaine-ecran', DOMUI_INVITE = 'sylve-hameau-vu';
const DOMUI_ABS = 'Le domaine pendant ton absence', DOMUI_INVITATION = 'Des gens voudraient s’installer';
const domUiLire = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const domUiEcrire = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* rien */ } };
const domUiEl = $('domaine'), domUiCorps = $('domB');
// tab : rubrique ; b : milieu ouvert dans « Terres » ; causes : grandeurs dépliées ; plis : replis ouverts ou fermés ; essai : le changement à l'essai
// ({ type: 'regler' | 'batir' | 'action' | 'repondre', … }) ; structure : territoire dont on change la méthode en mode suivi ; force : gestion complète voulue
// sur petit écran ; absence : bilan d'absence pas encore lu ; journal : les derniers événements ; attention : milieux à surveiller ;
// fait : confirmation de la dernière décision ; niveauDit : dernier niveau annoncé comme prêt.
const domUi = { tab: 'suivi', b: null, causes: new Set(), plis: {}, essai: null, structure: null, force: domUiLire(DOMUI_ECRAN) === 'complet', absence: null, absVu: null, journal: [], attention: [], fleche: null, minute: '', focus: null, html: '', haut: false,
  shop: false, de: null, doigt: false, lu: null, luCle: '', fait: 0, niveauDit: 0 };
const DOMUI_TABS = [['suivi', 'Suivi'], ['hameau', 'Hameau'], ['terres', 'Terres'], ['savoirs', 'Savoirs'], ['bilans', 'Bilans']];
// La taille de la fenêtre décide, pas le type d'appareil. « Gestion complète » peut toujours être demandée sur un petit écran.
const domUiLarge = () => innerWidth >= 900 && innerHeight >= 600;
const domUiComplet = () => domUiLarge() || domUi.force;
const domUiOuvert = () => domUiEl.classList.contains('on');

// ---------- ouvrir, fermer ----------
// Le panneau commence sous ce qui le surplombe vraiment : sur un écran large, la carte d'objectif et les pastilles qui débordent sur lui ; sur
// téléphone, la barre des ressources seule. Sur un écran peu haut, il passe devant le tableau de bord (css/domaine.css).
function domUiCadre() {
  const on = domUiOuvert(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize); document.body.classList.toggle('dom-ouvert', on); inset(); if (!on) return;
  if (innerWidth > 900 && window.SylveScene) SylveScene.setInset(domUiEl.offsetWidth + 20);
  const tiroir = innerWidth <= 700, g = domUiEl.offsetLeft; let bas = 0;
  for (const x of tiroir ? [document.querySelector('.bar1')] : [document.querySelector('.bar1'), $('next'), $('saison'), $('domBtn'), ...ALERTES.children]) { const c = x.getBoundingClientRect(); if (c.height && c.right > g) bas = Math.max(bas, c.bottom); }
  domUiEl.style.top = innerHeight <= 480 || !bas ? '' : Math.round(bas + rem * .5) + 'px';
}
if (window.ResizeObserver) new ResizeObserver(() => { if (domUiOuvert()) domUiCadre(); }).observe(document.querySelector('.hud'));
function domUiOuvrir(on, tab) {
  if (on === domUiOuvert()) { if (on && tab) domUiTab(tab); return; }
  if (!on) {
    domUiEl.classList.remove('on'); $('domBtn').setAttribute('aria-expanded', false); domUi.essai = null; domUi.structure = null; domUiFait('');
    if (domUi.shop && view === 'parcelle' && innerWidth > 900 && !fiche.classList.contains('on')) shopOpen(true); domUi.shop = false; domUiCadre(); return;
  }
  if (view !== 'parcelle') setView('parcelle');
  if (!domUiEl.contains(document.activeElement)) domUi.de = document.activeElement;
  const shopOn = shop.classList.contains('on'); acctOpen(false); toggleList(false); bioPop(false); closeFiche(); shopOpen(false); domUi.shop = shopOn;
  const quoi = $('toastN').textContent; if (petitEcran() || quoi === DOMUI_ABS || quoi === DOMUI_INVITATION) $('toast').classList.remove('on'); // le message ne couvre ni ce qu'il annonce, ni le titre, ni la croix
  if (tab) domUi.tab = tab; domUi.html = ''; domUi.haut = true; domUiControle();
  domUiEl.classList.add('on'); $('domBtn').setAttribute('aria-expanded', true); domUiDessine(); domUiCadre();
  setTimeout(() => { if (domUiOuvert() && !domUiEl.contains(document.activeElement)) $('domH').focus({ preventScroll: true }); }, 50);
}
// Fermé par le joueur : le focus revient d'où il venait.
function domUiFermer() { const de = domUi.de; domUiOuvrir(false); (de && document.contains(de) && de !== document.body && !de.closest('[hidden]') ? de : $('domBtn')).focus({ preventScroll: true }); }
// Échap : annule d'abord l'aperçu en cours, puis ferme.
function domUiEchap() { if (domUi.essai) domUiFaire('annuler', {}); else domUiFermer(); }
function domUiTab(t) { domUi.tab = t; domUi.essai = null; domUi.structure = null; domUi.haut = true; domUiDessine(); }
$('domBtn').addEventListener('click', () => domUiOuvert() ? domUiFermer() : domUiOuvrir(true));
$('domAlBtn').addEventListener('click', () => domUiOuvrir(true, 'suivi'));
$('domX').addEventListener('click', domUiFermer);
glisserBas(domUiEl, () => { domUiOuvrir(false); announce('Domaine fermé.'); }, domUiCorps);
// La fiche, la pépinière et le compte prennent la même place : dès que l'un s'ouvre, le domaine se ferme.
for (const el of [fiche, shop, acct, list]) new MutationObserver(() => { if (domUiOuvert() && el.classList.contains('on') && (el !== list || innerWidth <= 700)) { domUi.shop = false; domUiOuvrir(false); } }).observe(el, { attributes: true, attributeFilter: ['class'] });
addEventListener('resize', () => { domUiCadre(); if (domUiOuvert()) domUiDessine(); });

// ---------- dessiner ----------
function domUiDessine() {
  if (view === 'plan') { planFiche(); return; } // le plan des terres (js/jeu/foncier-plan.js) montre la même fiche, avec les mêmes gestes
  if (!domUiOuvert()) return;
  const R = domResume(), H = agrHorloge(G.agr.h), A = R.accueilli, entete = A ? `${R.nom} · ${H.saison.nom}, année ${fr(R.an)}` : 'Une proposition, sans obligation';
  if ($('domSous').textContent !== entete) $('domSous').textContent = entete;
  const T = foncRubriques(DOMUI_TABS); if (!T.some(x => x[0] === domUi.tab)) domUi.tab = 'suivi'; $('domTabs').classList.toggle('huit', T.length > 5);
  const tabs = A ? T.map(([k, n]) => `<button type="button" data-a="tab" data-v="${k}" data-f="tab:${k}" aria-pressed="${domUi.tab === k}">${n}${k === 'suivi' && domUi.attention.length + (R.sommeil === 'non' ? R.situations.length : 0) ? `<span class="dpt" aria-hidden="true"></span><span class="sr">, à regarder</span>` : ''}</button>`).join('') : '';
  const V = { ...FONC_VUES, suivi: domUiVueSuivi, hameau: domUiVueHameau, terres: domUiVueTerres, savoirs: domUiVueSavoirs, bilans: domUiVueBilans };
  let h = !A ? domUiVueAccueil() : V[domUi.tab](R);
  if (A && !domUiLarge()) h += `<div class="decran"><p class="note">${domUi.force ? 'Gestion complète : tout est montré, sur une colonne.' : 'Mode suivi : l’essentiel, pour un petit écran.'}</p>${domUiBtn('ecran', 'ecran', domUi.force ? 'Revenir au mode suivi' : 'Gestion complète')}</div>`;
  const act = document.activeElement, dedans = domUiEl.contains(act) && act !== $('domX'), cle = domUi.focus || (dedans && act.dataset.f) || null, y = domUi.haut ? 0 : domUiCorps.scrollTop, voulu = !!domUi.focus;
  domUi.focus = null; domUi.haut = false;
  if (h + tabs === domUi.html && !voulu) return;
  domUi.html = h + tabs; $('domTabs').innerHTML = tabs; $('domTabs').hidden = !tabs; const ly = foncListeY(); domUiCorps.innerHTML = h; domUiCorps.scrollTop = y; if (ly) foncListeY(ly);
  // le bouton redessiné reprend le focus ; s'il a disparu, le titre du panneau le reçoit
  if (cle) { const n = [...domUiEl.querySelectorAll('[data-f]')].find(x => x.dataset.f === cle && x.offsetParent) || $('domH'); n.focus({ preventScroll: !voulu }); } else if (dedans && !domUiEl.contains(document.activeElement)) $('domH').focus({ preventScroll: true });
}
domUiCorps.addEventListener('toggle', e => { const c = e.target.dataset && e.target.dataset.pli; if (c && e.target.isConnected) domUi.plis[c] = e.target.open; }, true);
domUiEl.addEventListener('pointerdown', () => { domUi.doigt = true; }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { domUi.doigt = false; });

// ---------- le changement à l'essai ----------
const domUiEssaiNom = e => e.type === 'foncier' ? foncUiNom(e) : e.type === 'regler' ? bName(e.b) : e.type === 'batir' ? DOMT.amenagements[e.quoi].nom : e.type === 'repondre' ? DOMT.situations[e.id].approches[e.ap].nom : { monter: 'de nouveaux foyers', descendre: 'des foyers en moins', dormir: 'le domaine en sommeil', reveiller: 'le réveil du domaine' }[e.x];
const domUiEssaiBouton = e => e.type === 'foncier' ? foncUiBouton(e) : foncOn() && e.x === 'monter' && domD().niv >= FONX.niveau ? 'Ouvrir le chantier' : e.type === 'regler' ? 'Appliquer' : e.type === 'batir' ? 'Réaliser' : e.type === 'repondre' ? 'Choisir cette réponse' : { monter: 'Les accueillir', descendre: 'Laisser partir des foyers', dormir: 'Mettre en sommeil', reveiller: 'Confirmer' }[e.x];
const domUiEssaiArg = e => e.type === 'regler' ? { b: e.b, methode: e.methode, crans: e.crans, jachere: e.jachere } : e.type === 'batir' ? { b: e.b, amenagement: e.quoi } : e.type === 'action' ? { action: { t: e.x } } : e.prop ? { b: e.prop.b, crans: e.prop.crans } : { action: { t: 'repondre', id: e.id, ap: e.ap } };
// L'aperçu de l'essai en cours, gardé tant que rien ne change (il coûte deux années de calcul).
function domUiEssaiLu() {
  if (!domUi.essai) return null; const c = JSON.stringify(domUi.essai) + Math.floor(G.agr.h / 60);
  if (c !== domUi.luCle || !domUi.lu) { domUi.luCle = c; domUi.lu = domUi.essai.type === 'foncier' ? foncApercu(domUi.essai.a) : domApercu(domUiEssaiArg(domUi.essai)); } return domUi.lu;
}
function domUiEssayer(e, focus) { domUi.essai = e; domUi.lu = null; if (focus) domUi.focus = focus; domUiDessine(); domUiMontreApercu(); }
// L'aperçu entre dans la vue avec ses boutons s'il est resté plus bas, et son début est dit au lecteur d'écran.
function domUiMontreApercu() {
  const p = $('domAp'), r = domUi.essai && domUiEssaiLu(), domUiCorps = view === 'plan' ? planPan : $('domB'); if (!p || !r) return;
  const c = domUiCorps.getBoundingClientRect(), q = p.getBoundingClientRect(), k = p.querySelector('.dbts').getBoundingClientRect(); if (k.bottom > c.bottom - 8) domUiCorps.scrollTop += Math.min(k.bottom - c.bottom + 16, Math.max(0, q.top - c.top - 8));
  if (!r.ok) { announce(r.texte); return; }
  announce('Aperçu. ' + domUiPhrases(domUi.essai, r).join(' '));
}
function domUiAppliquer() {
  const e = domUi.essai; if (!e) return; if (e.type === 'foncier') { foncUiAppliquer(e); return; } let r, dit = 'Changement appliqué.', focus = null;
  if (e.type === 'regler') { r = domRegler(e.b, { methode: e.methode, crans: e.crans, jachere: e.jachere }); dit = `C’est fait. ${bName(e.b)} : ${domUiUsage(e.b).replace(/^./, x => x.toLowerCase())}.`; focus = e.methode && (domUiComplet() || domUi.structure === e.b) ? 'methode:' + e.methode : 'crans:plus'; }
  else if (e.type === 'batir') { r = domBatir(e.b, e.quoi); dit = `${DOMT.amenagements[e.quoi].nom} : c’est lancé.`; focus = `pli:faits:${e.b}:${e.quoi}`; }
  else if (e.type === 'repondre') {
    let i = 0; if (e.prop) { const s = domSituations().find(x => x.id === e.id), a = s && s.approches.find(x => x.id === e.ap); i = a ? a.propositions.findIndex(p => p.b === e.prop.b && p.crans === e.prop.crans) : -1; if (i < 0) { domUi.essai = null; domUi.focus = 'tab:suivi'; domUiDessine(); announce('La situation a changé : regarde de nouveau les réponses possibles.'); return; } }
    r = domRepondre(e.id, e.ap, i); dit = `${DOMT.situations[e.id].approches[e.ap].nom} : réponse appliquée.`; focus = `rep:${e.id}:${e.ap}${e.prop ? ':0' : ''}`;
  } else { r = { monter: domMonter, descendre: domRenvoyer, dormir: domDormir, reveiller: domReveiller }[e.x](); dit = { monter: r.chantier ? 'Le chantier est ouvert. Le village grandira quand il sera fini.' : `Le hameau grandit : niveau ${G.agr.dom.niv}. Au Renouveau, il gardera ouverts : ${domMilieuxGardes().concat('friche').map(bName).join(', ')}.`, descendre: 'Des foyers sont partis.', dormir: 'Le domaine s’endormira à la fin de l’année.', reveiller: 'C’est noté.' }[e.x]; focus = r.chantier ? 'f-essai:annuler:' : 'dec:' + (e.x === 'dormir' ? 'reveiller' : e.x === 'reveiller' ? 'dormir' : e.x); }
  if (!r.ok) { announce(r.texte); domUi.lu = null; domUiDessine(); return; }
  domUi.essai = null; domUi.structure = null; domUi.lu = null; domUi.focus = focus; announce(dit); domUiControle(); domUiDessine(); domUiFait(dit);
}
// La confirmation d'une décision reste visible au-dessus de la rubrique, quel que soit le défilement : dix secondes, ou jusqu'au geste suivant.
function domUiFait(t) { const el = $(view === 'plan' ? 'planFait' : 'domFait'); clearTimeout(domUi.fait); el.textContent = t; el.hidden = !t; if (t) domUi.fait = setTimeout(() => domUiFait(''), 10000); }

// ---------- les gestes du joueur ----------
function domUiFaire(a, d) {
  const v = d.v, E = domUi.essai; if (a !== 'appliquer') domUiFait('');
  if (a !== 'savoir' && a !== 'savoir-non') domUi.savoir = null; // toute autre action annule la demande de confirmation
  if (a.startsWith('f-')) { foncUiFaire(a.slice(2), d); return; }
  if (a === 'tab') { domUi.focus = 'tab:' + v; domUiTab(v); }
  else if (a === 'terre') { domUi.b = v; domUi.tab = 'terres'; domUi.essai = null; domUi.structure = null; domUi.causes.clear(); domUi.haut = true; domUi.focus = domUiLarge() ? 'terre:' + v : 'liste'; domUiDessine(); if (view === 'parcelle' && SylveScene.current() === 'ile' && innerWidth > 900) SylveScene.flyToBiome(v); }
  else if (a === 'cultiver') { domUiFaire('terre', { v }); domUi.structure = v; domUi.focus = 'methode:' + Object.keys(DOMX.methodes).find(k => DOMX.methodes[k].b === v); domUiDessine(); }
  else if (a === 'renouveau') domUiVoirRenouveau();
  else if (a === 'guide') aideOuvrir('vivres');
  else if (a === 'liste') { const b = domUi.b; domUi.b = null; domUi.essai = null; domUi.structure = null; domUi.focus = 'terre:' + b; domUiDessine(); }
  else if (a === 'cause') { const o = domUi.causes.has(v); if (!domUiComplet()) domUi.causes.clear(); if (o) domUi.causes.delete(v); else domUi.causes.add(v); domUiDessine(); }
  else if (a === 'methode' || a === 'plus' || a === 'moins') {
    const b = domUi.b, t = G.agr.dom.terres[b], r = Object.assign({}, domUiReglage(b)); if (a === 'methode') r.methode = v || null; const max = Math.max(0, ECO.domPlace(t, b, r.methode)); r.crans = Math.min(r.crans, max);
    if (a === 'methode') { if (!r.methode) r.crans = 0; else if (!r.crans) { r.crans = 1; if (r.jachere >= max) r.jachere = max - 1; } } else r[v] = Math.max(0, Math.min(max, r[v] + (a === 'plus' ? 1 : -1)));
    const pareil = (r.methode || '') === (t.met || '') && r.crans === t.cr && r.jachere === (t.ja || 0);
    domUiEssayer(pareil ? null : { type: 'regler', b, methode: r.methode, crans: r.crans, jachere: r.jachere });
  }
  else if (a === 'structure') { domUi.structure = v; domUi.focus = 'methode:' + (G.agr.dom.terres[v].met || DOMX.terres.includes(v) && Object.keys(DOMX.methodes).find(k => DOMX.methodes[k].b === v)); domUiDessine(); }
  else if (a === 'batir') domUiEssayer({ type: 'batir', b: v, quoi: d.k });
  else if (a === 'decider') domUiEssayer({ type: 'action', x: v });
  else if (a === 'rep') {
    if (d.ap === 'rien') { const r = domRepondre(v, 'rien'); announce(r.ok ? 'Tu laisses la situation évoluer.' : r.texte); domUi.essai = null; domUi.focus = 'tab:suivi'; domUiDessine(); return; }
    const s = domSituations().find(x => x.id === v), p = s && s.approches.find(x => x.id === d.ap), i = +d.i || 0; if (!p) { domUiDessine(); return; }
    domUiEssayer({ type: 'repondre', id: v, ap: d.ap, i, prop: p.propositions ? { b: p.propositions[i].b, crans: p.propositions[i].crans } : null });
  }
  else if (a === 'appliquer') domUiAppliquer();
  else if (a === 'annuler') { domUi.essai = null; domUi.lu = null; domUi.focus = !E ? null : E.type === 'foncier' ? E.f : E.type === 'regler' ? (E.methode && (domUiComplet() || domUi.structure === E.b) ? 'methode:' + E.methode : 'crans:plus') : E.type === 'batir' ? `batir:${E.b}:${E.quoi}` : E.type === 'action' ? 'dec:' + E.x : `rep:${E.id}:${E.ap}${E.prop ? ':' + E.i : ''}`; domUiDessine(); announce('Aperçu fermé, rien n’a changé.'); }
  else if (a === 'savoir' && domUi.savoir !== v && domSavoirs().some(s => s.id === v && s.possible)) { domUi.savoir = v; domUi.focus = 'savoir:' + v; domUiDessine(); announce('Confirme la dépense, ou annule.'); }
  else if (a === 'savoir-non') { domUi.focus = 'savoir:' + domUi.savoir; domUi.savoir = null; domUiDessine(); }
  else if (a === 'savoir') { domUi.savoir = null; const r = domAcheter(v); announce(r.ok ? `Savoir acquis : ${DOMT.savoirs[v].nom}.` : r.texte); if (r.ok) { domUi.focus = 'sav-va:' + v; drawHumusTab(); } domUiDessine(); }
  else if (a === 'accueillir') { const r = domAccueillir(); if (!r.ok) { announce(r.texte); return; } domUi.tab = 'suivi'; domUi.haut = true; domUi.focus = 'suite'; domUiEcrire(DOMUI_INVITE, '1'); domUiControle(); domUiDessine(); const dit = 'Le hameau est accueilli.' + (r.rouverts.length ? ` ${r.rouverts.map((b, i) => (i ? 'la ' : 'La ') + bName(b).split(' ')[0].toLowerCase()).join(' et ')} ${r.rouverts.length > 1 ? 'sont rouvertes' : 'est rouverte'}.` : ''); announce(dit); domUiFait(dit); }
  else if (a === 'plustard') { domUiEcrire(DOMUI_INVITE, '1'); domUiFermer(); announce('Le bouton « Hameau » reste en haut de l’écran si tu changes d’avis.'); }
  else if (a === 'absence') { domAbsence(true); domUi.absence = domUi.absVu = null; domUi.focus = 'tab:suivi'; domUiDessine(); }
  else if (a === 'revoir') { if (!nivLancer(+v, true)) announce('La scène ne peut pas se jouer maintenant.'); }
  else if (a === 'ecran') { domUi.force = !domUi.force; domUiEcrire(DOMUI_ECRAN, domUi.force ? 'complet' : null); domUi.essai = null; domUi.focus = 'ecran'; domUiDessine(); announce(domUi.force ? 'Gestion complète.' : 'Mode suivi.'); }
}
domUiEl.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('aria-disabled') === 'true') { announce('Pas possible pour l’instant.'); return; } domUiFaire(b.dataset.a, b.dataset); });

// ---------- ce qui arrive ----------
// Une phrase par événement, ou '' s'il n'a pas à être dit.
function domUiEvtTexte(e) {
  const S = e.id && DOMT.situations[e.id];
  if (e.t === 'don' || e.t === 'parcelle') return foncUiEvt(e);
  if (e.t === 'annee') return `Fin de l’année ${fr(e.bilan.an)} : domaine en état ${domBilanLu(e.bilan).etat.etat}.${e.bilan.jd ? ` ${foncNb(e.bilan.jd)} jeton à dépenser.` : ''}`;
  if (e.t === 'situation') return e.id === 'algues' ? (e.ferme ? 'La mare est claire : les algues ont reculé.' : e.ouvre ? S.etats.charge.d : '') : `${S.nom} : ${e.ferme ? 'la situation est close' : S.paliers[e.palier]}.`;
  if (e.t === 'mare') return e.trouble ? 'L’eau de la mare s’est troublée.' : ''; // l'eau claire est dite par la situation qui se ferme
  if (e.t === 'jeton') return `Année ${fr(e.an)} : un jeton gagné. Tu en as ${fr(e.total)}.`;
  if (e.t === 'curage') return 'La mare a été curée par tiers.'; if (e.t === 'tourbe') return e.reste ? `Il ne reste que ${e.reste} % de la tourbe ancienne. Elle ne revient pas.` : 'Il n’y a plus de tourbe ancienne à extraire.'; if (e.t === 'sommeil') return 'Le domaine s’est endormi.'; if (e.t === 'reveil') return 'Le domaine s’est réveillé.';
  if (e.t === 'niveau') return `Le hameau est au niveau ${e.niveau} : ${DOMT.niveaux[e.niveau].nom}.`;
  if (e.t === 'seuil') { const q = e.cle.split('.'), n = q[0] === 'domaine' ? DOMT.piliers[q[1]].nom : q[1] === 'etat' ? bName(q[0]) : `${bName(q[0])}, ${DOMT.jauges[q[1]].nom.toLowerCase()}`; return `${n} : de « ${e.de} » à « ${e.vers} ».`; }
  return '';
}
domSuivre(e => {
  if (e.t === 'action' || e.t === 'accueil') { domUi.lu = null; if (e.t === 'accueil') saisonNom(); domUiBouton(); return; }
  domUi.minute = ''; // la vue et les alertes se refont au prochain pas
  const t = domUiEvtTexte(e); if (e.absent || !t) return; // l'absence a son propre bilan
  domUi.journal = [t].concat(domUi.journal).slice(0, 8);
  const voir = tab => () => domUiOuvrir(true, tab), S = e.id && DOMT.situations[e.id], la = domUiOuvert();
  if (foncUiToast(e)) return;
  if (e.t === 'situation' && e.id === 'algues') { if (e.ouvre) toast(S.nom, S.etats.charge.d, 'Voir', voir('suivi')); else toast('L’eau de la mare est claire', S.reussite, 'Voir', () => { domUi.b = 'mare'; domUiOuvrir(true, 'terres'); }, 2); }
  else if (e.t === 'situation' && (e.ouvre || (e.monte && e.palier > 1))) toast(S.nom, e.ouvre ? S.d : e.id === 'greniers' ? `Ils sont ${S.paliers[e.palier]}. ${S.sortie}` : `Situation ${S.paliers[e.palier]}. ${S.sortie}`, 'Voir', voir('suivi'));
  else if (e.t === 'situation' && e.ferme) toast(S.nom, e.id === 'greniers' ? 'La récolte couvre de nouveau les besoins. C’est réussi.' : 'La situation est close.', 'Voir', voir('suivi'), 2);
  else if (e.t === 'mare') toast('L’eau de la mare se trouble', DOMT.situations.algues.sortie, 'Voir', () => { domUi.b = 'mare'; domUiOuvrir(true, 'terres'); });
  else if (e.t === 'jeton') toast('Un jeton gagné', `Une année entière au niveau ${DOMX.jeton.niveau}, en mode Exigeant, besoins couverts et milieux préservés. Tu as ${jetonsTxt(e.total)}.`, 'Voir', voir('hameau'), 2);
  else if (e.t === 'tourbe') toast('La tourbe ancienne s’en va', t, 'Voir', () => { domUi.b = 'tourbiere'; domUiOuvrir(true, 'terres'); });
  else if (e.t === 'annee' && !la && !e.bilan.je) toast(`Année ${fr(e.bilan.an)} terminée`, `Domaine en état ${domBilanLu(e.bilan).etat.etat}. Besoins couverts à ${domUiCouverts(domBilanLu(e.bilan))}.`, 'Voir le bilan', () => { domUi.plis['an:' + e.bilan.an] = true; domUi.plis.annees = true; domUiOuvrir(true, 'bilans'); });
  else if (la && (e.t === 'niveau' || e.t === 'sommeil' || e.t === 'reveil')) domUiFait(t); // le panneau est ouvert : la confirmation y suffit
  else if (e.t === 'niveau') toast(`Niveau ${e.niveau} : ${DOMT.niveaux[e.niveau].nom}`, `Le hameau garde ouverts : ${domMilieuxGardes().concat('friche').map(bName).join(', ')}.`, 'Compris', null, 2);
  else if (e.t === 'sommeil' || e.t === 'reveil') toast(e.t === 'sommeil' ? 'Le domaine dort' : 'Le domaine se réveille', e.t === 'sommeil' ? 'La sève et l’Humus sont ceux d’avant l’accueil. Tu peux le réveiller quand tu veux.' : 'Les terres reprennent. La vitalité du hameau remonte peu à peu.', 'Voir', voir('hameau'));
  else announce(t);
});

// ---------- alertes, bouton, pas de l'horloge ----------
// Les milieux qui produisent moins de sève, ou qui vont le faire : toujours dits (pastille, panneau, et message la première fois). Environ 40 ms.
function domUiControle(debut) {
  const av = domUi.attention, R = domResume(); domUi.attention = [];
  if (R.accueilli) for (const b of ORDER) {
    if (!isOpen(b)) continue; const m = domMilieu(b); if (!m.attention) continue;
    const c = domCauses(b + '.etat')[0]; domUi.attention.push({ id: b, nom: m.nom, maintenant: m.attention.maintenant, dans: m.attention.dans, facteur: m.facteurSeve, v: m.etat.v, cause: c ? c.nom : '' });
  }
  domUi.attention.sort((x, y) => y.maintenant - x.maintenant || x.dans - y.dans); domUi.fleche = R.accueilli ? domGrandeur('domaine.etat') : null;
  const neuf = domUi.attention.find(a => !av.some(x => x.id === a.id && x.maintenant === a.maintenant));
  if (neuf && !debut) toast(domUiAlerteTitre(neuf), domUiAlerteTexte(neuf), 'Voir', () => { domUi.b = neuf.id; domUiOuvrir(true, 'terres'); }); else if (neuf) announce(domUiAlerteTitre(neuf) + '.');
  // un niveau du hameau est prêt : dit une fois par niveau, et rappelé par la carte « Prochaine étape »
  const K = R.accueilli ? domConditions() : null;
  if (K && K.pret && domUi.niveauDit !== K.niveau) { domUi.niveauDit = K.niveau; if (!debut) toast('Le hameau peut grandir', `Tout est prêt pour le niveau ${K.niveau}, « ${K.nom} ».`, 'Voir', () => domUiOuvrir(true, 'hameau'), 2); }
  domUiPastille(R); domUiBouton();
}
function domUiPastille(R) {
  const S = R.accueilli && (R.sommeil === 'non' || R.sommeil === 'bientot') ? R.situations.length : 0, a = domUi.attention[0], s = !a && S ? domSituations().sort((x, y) => y.avancement - x.avancement)[0] : null, n = domUi.attention.length + S; // en sommeil, les situations sont en pause
  if (!a && !s) { notifier('domAlBtn', null); return; }
  $('domAlBtn').textContent = (a ? domUiAlerteTitre(a) + (a.maintenant ? `, sève ${domUiFois(a.facteur)}` : `, ${domUiDuree(a.dans)}`) : (s.etat ? `Mare : ${s.palierNom}` : `${s.nom} : ${s.palierNom}`)) + (n > 1 ? ` · et ${n - 1} autre${n > 2 ? 's' : ''} alerte${n > 2 ? 's' : ''}` : '');
  notifier('domAlBtn', (a ? a.id + a.maintenant : s.id + (s.etat || s.palier)) + '/' + n);
}
function domUiBouton() {
  const b = $('domBtn'), oui = !!G.agr.accueil || domPeutAccueillir().ok, g = domUi.fleche; if (b.hidden === oui) b.hidden = !oui; if (!oui) return;
  const h = !G.agr.accueil ? 'Hameau' : G.agr.dom.dort > 1 ? 'Domaine en sommeil' : g ? `<span class="dlong">Domaine : ${esc(g.etat)}</span><span class="dcourt">Hameau</span>${domUiFleche(g.sens)}` : 'Domaine';
  if ($('domBtnT').innerHTML !== h) $('domBtnT').innerHTML = h;
}
// Appelé deux fois par seconde par l'horloge du jeu (js/jeu/renouveau.js).
function domUiTic() {
  if (!G.agr.accueil) return;
  if (domAbs !== domUi.absVu) domUiAbsence();
  const m = Math.floor(G.agr.h / 60) + '/' + G.unl.length + G.mode;
  if (m !== domUi.minute) {
    if (domUi.doigt || (domUiOuvert() && String(getSelection()) && domUiEl.contains(getSelection().anchorNode))) return; // un doigt posé ou un texte choisi : on attend
    domUi.minute = m; domUiControle(); if (foncOn()) planTic(); domUiDessine(); return;
  }
  if (!domUiOuvert()) return; const v = domUiN(domResume().vivres); domUiCorps.querySelectorAll('[data-vif=vivres]').forEach(x => { if (x.textContent !== v) x.textContent = v; });
}
// Du temps a passé sans le joueur : le bilan attend dans le panneau, un message le signale.
function domUiAbsence() {
  domUi.absVu = domAbs; const a = domAbsence(); domUi.minute = ''; domUi.absence = a && (a.annees.length || a.evenements.length) ? a : null; if (!domUi.absence) return; // la façade le garde jusqu'à « Compris »
  const n = domUi.absence.annees.length; toast(DOMUI_ABS, n ? `${n > 1 ? n + ' années se sont terminées' : 'Une année s’est terminée'}. Aucun milieu n’est descendu d’un état.` : 'Il a continué, aux mêmes règles.', 'Voir le bilan', () => domUiOuvrir(true, 'suivi'));
}
// Au Renouveau (js/jeu/renouveau.js, drawRenew) : ce que chaque milieu gardera en mémoire. Seulement avec un hameau.
function domUiRenouveau() {
  const el = $('renewNotes'), oui = !!G.agr.accueil; if (el.hidden === oui) el.hidden = !oui; if (!oui) return;
  const t = `Ce que ce Renouveau laissera dans chaque milieu : ${domNotes().filter(x => x.ouvert).map(x => `${x.nom}, ${domUiHeritage(x.memoireApres)}${x.memoire != null && domUiHeritage(x.memoire) !== domUiHeritage(x.memoireApres) ? ` (avant : ${domUiHeritage(x.memoire)})` : ''}`).join(' ; ')}. ${domUiAvertNotes()}`;
  if ($('renewNotesT').textContent !== t) $('renewNotesT').textContent = t;
}
$('renewBilan').addEventListener('click', () => { domUi.plis.notes = true; domUiOuvrir(true, 'bilans'); });
// Montre le bouton du Renouveau, dans l'arbre des savoirs.
function domUiVoirRenouveau() { setView('arbre'); setTreeTab('savoirs'); setTimeout(() => { $('renewBtn').scrollIntoView({ block: 'center' }); $('renewBtn').focus({ preventScroll: true }); }, 120); }
// La première fois qu'un Renouveau devient possible, un message le dit (js/jeu/renouveau.js, à chaque pas de l'horloge). Une seule fois par appareil et par partie neuve.
const DOMUI_RENOUV = 'sylve-renouveau-dit';
function domUiRenouvDit() {
  if (G.runs) return; if (!canRenew()) { if (G.total < 1000 && domUiLire(DOMUI_RENOUV)) domUiEcrire(DOMUI_RENOUV, null); return; }
  if (domUiLire(DOMUI_RENOUV)) return; domUiEcrire(DOMUI_RENOUV, '1');
  toast('Tu peux faire un Renouveau', `Tu repars de la friche, avec ${fr(humusGain())} Humus de plus.`, 'Voir', domUiVoirRenouveau, 2);
}
// Au démarrage (js/jeu/demarrage.js), une fois l'absence comptée.
function domUiLancer() {
  domUiControle(true);
  if (!G.agr.accueil && domPeutAccueillir().ok && !domUiLire(DOMUI_INVITE)) setTimeout(() => { domUiEcrire(DOMUI_INVITE, '1'); if (domUiOuvert()) return; toast(DOMUI_INVITATION, 'Un hameau peut s’installer dans ton pays, si tu le souhaites. Rien ne presse, et rien ne change sans ton accord.', 'Voir la proposition', () => domUiOuvrir(true)); }, 1700); // dit une seule fois ; le bouton « Hameau » reste
}
