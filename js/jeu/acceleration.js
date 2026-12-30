// Sylve, le jeu : la grande accélération.
// L'arbre que le Kraken impose au hameau : annonce, onglet de la page Arbre, rappel dans le panneau Domaine. Règles et nombres : ACC et acc… (js/economy.js) ;
// textes et sources : SYLVE.acceleration (js/data-mythes.js). État : G.agr.acc, null sans Kraken.
'use strict';

const ACC_ECO = window.SYLVE_ECO.ACC, ACCT = D.acceleration;
const accEtat = () => G.agr.acc, accEnCours = () => window.SYLVE_ECO.accActif(accEtat()), accAcquis = id => window.SYLVE_ECO.accA(accEtat(), id);
const accDort = () => !!G.agr.dom && G.agr.dom.dort > 1;
// Le plus fort multiplicateur du moment parmi les terres encore tenues (1 s'il n'y en a plus).
const accForce = () => Math.max(1, ...DOMX.terres.map(b => window.SYLVE_ECO.accK(accEtat(), b)));

// ---------- le début ----------
// Première rencontre du Kraken (mytheAcquis). Sans hameau, l'arbre attend l'accueil, et c'est dit.
function accKraken() { if (accEtat()) return; G.agr.acc = window.SYLVE_ECO.accNeuf(); if (!accCommence()) accAnnonce(); saveLocal(); }
// Appelé aussi à l'accueil du hameau (js/jeu/renouveau.js). Vrai si l'accélération vient de commencer.
function accCommence() {
  const a = accEtat(); if (!a || a.on || !G.agr.accueil || !G.agr.dom) return false;
  window.SYLVE_ECO.accDemarre(G.agr.dom, a, G.agr.h); domPrevCle = ''; accAnnonce(); accRappel(); return true;
}
// Une fenêtre, pas un message qui passe : c'est obligatoire, donc annoncé en entier. Elle s'ouvre quand la place est libre.
function accAnnonce() {
  if (document.querySelector('dialog[open]') || document.body.classList.contains('cine')) { setTimeout(accAnnonce, 500); return; }
  const la = accEnCours(), A = ACCT.annonce; $('accT').innerHTML = (la ? A.debut : A.attente).map(t => `<p>${esc(accTexte(t))}</p>`).join('');
  $('accVoir').hidden = false; $('accEcran').showModal(); $('accEcran').scrollTop = 0; $('accVoir').focus();
}
// Les nombres des textes viennent des règles : {min}, {max}, {saisons}, {terres}.
const accTexte = t => t.replace('{min}', fr(ACC_ECO.paliers[0])).replace('{max}', fr(ACC_ECO.paliers[ACC_ECO.paliers.length - 1])).replace('{saisons}', fr(accChemin()));
// Élan à réunir pour la sortie la plus courte.
const accChemin = () => { const vu = {}, f = id => vu[id] ? 0 : (vu[id] = 1, ACC_ECO.c[id].cout + ACC_ECO.c[id].need.reduce((q, x) => q + f(x), 0)); return f('sortir'); };
$('accVoir').addEventListener('click', () => { $('accEcran').close(); domUiOuvrir(false); setView('arbre'); setTreeTab('kraken'); $('ideesIntro').focus(); });
$('accOk').addEventListener('click', () => $('accEcran').close());

// ---------- l'onglet ----------
let accSel = 'mesurer';
const accEtatDe = id => { const a = accEtat(), S = ACC_ECO.c[id]; return accAcquis(id) ? 'on' : !S.need.every(accAcquis) ? 'lock' : a.on === 1 && a.el >= S.cout ? 'dispo' : 'need'; };
const ACC_LAB = { on: 'acquise', lock: 'pas encore accessible' };
// Avantages et contreparties, écrits à partir des règles.
function accDits(id) {
  const X = ACC_ECO, p = x => fr(Math.abs(x) * 100) + '\u00a0%', bras = [false, `Bras du hameau : −${p(1 - X.bras)}, jusqu’à la sortie`], terre = b => { const v = accEtat() && accEtat().av[b], m = v && v.met && DOMT.methodes[v.met]; return [[true, `${bName(b)} : ses pertes reviennent à la normale, et tu y cultives de nouveau ce que tu veux`], [true, `Elle retrouve ton choix d’avant${v ? ` : ${m ? `${m.nom.toLowerCase()}, ${v.cr} part${v.cr > 1 ? 's' : ''}` : 'au repos'}` : ''}`], [false, 'Les grosses récoltes de l’intensif s’y arrêtent, et la montée en régime repart de zéro']]; };
  return { mesurer: [[true, 'Les pertes n’augmentent plus : le palier atteint est le dernier'], bras], doser: [[true, `Pertes des terres tenues : divisées par ${X.divise}`], [true, 'Tu choisis de nouveau leurs parts cultivées, une au moins'], [false, `Rendement des méthodes intensives : −${p(X.intensif)}, jusqu’à la sortie`]], couvrir: [[true, `Pertes des terres tenues : divisées par ${X.divise}`], bras],
    friche: terre('friche'), prairie: terre('prairie'), mare: terre('mare'), restaurer: [[true, `La moitié de la vase s’en va, et la charge de la mare redescend ${X.retour === 2 ? 'deux fois' : '×' + X.retour} plus vite, même après la sortie`], [false, `Pas de pêche pendant ${X.ferme} saisons`]],
    sortir: [[true, 'L’accélération est finie : toutes les contreparties de cet arbre s’effacent'], [true, `La leçon reste : tes terres perdent ${p(1 - X.lecon)} de moins, pour toujours`], [false, 'Rien n’efface d’un coup ce qui est déjà dans l’eau et dans la vase']] }[id];
}
function buildAcc() {
  const a = accEtat(), b = $('treeTabs').querySelector('[data-tt="kraken"]');
  if (!a) { if (b) b.remove(); if (treeTab === 'kraken') setTreeTab('savoirs'); return; }
  if (!b) $('treeTabs').insertAdjacentHTML('beforeend', `<button type="button" data-tt="kraken" aria-pressed="${treeTab === 'kraken'}">${esc(D.idees.kraken.onglet)}</button>`);
  if (treeTab !== 'kraken') return;
  const dernier = a.pal >= ACC_ECO.paliers.length - 1, force = accForce(), t = a.on === 0 ? ACCT.etat.attente : a.on === 2 ? ACCT.etat.finie : accDort() ? ACCT.etat.dort : '';
  let h = `<p>${esc(D.idees.kraken.intro)}</p>`;
  if (t) h += `<p class="note warn">${esc(t)}</p>`;
  if (a.on === 1) {
    const x = window.SYLVE_ECO.accRecoit(G.agr, domCtx(), 'mare'), n = Math.floor(G.agr.h / SEASON_T) + 1, fait = a.re === n, peu = G.agr.dom.viv < ACC_ECO.appel.vivres;
    h += `<div class="aetat"><div><small>Pertes des terres tenues</small><b>×${fr(force)}</b><span>${accAcquis('mesurer') ? 'n’augmentent plus' : dernier ? 'dernier palier' : `×${fr(ACC_ECO.paliers[a.pal + 1])} dans ${fr(ACC_ECO.saisons - a.np)} saison${ACC_ECO.saisons - a.np > 1 ? 's' : ''}`}</span></div>
      <div><small>La mare reçoit</small><b>${fr(x, x < 10 ? 1 : 0)} fois</b><span>ce qu’elle supporte</span></div><div><small>Élan</small><b>${fr(a.el)}</b><span>+${ACC_ECO.elan} par saison</span></div></div>
      <button type="button" class="go alt" data-acc-act="appel" aria-disabled="${fait || peu || accDort()}">Réunir le hameau : +${ACC_ECO.appel.elan} Élan contre ${ACC_ECO.appel.vivres} Vivres</button>
      <p class="note">${fait ? 'Déjà fait cette saison.' : peu ? `Il y a ${domUiN(G.agr.dom.viv)} Vivres au grenier.` : 'Une fois par saison.'} Facultatif : l’Élan vient tout seul, même pendant ton absence. Il ne vient pas quand le domaine dort.</p>`;
  }
  $('ideesIntro').innerHTML = h;
  const rang = id => ACC_ECO.c[id].need.reduce((m, x) => Math.max(m, rang(x) + 1), 0), nb = Math.max(...ACC_ECO.ordre.map(rang)) + 1, etage = id => id === 'sortir' ? nb : rang(id);
  $('ideesArbre').innerHTML = Array.from({ length: nb + 1 }, (_, r) => ACC_ECO.ordre.filter(id => etage(id) === r)).filter(L => L.length).map(L => `<div class="irang" role="group" aria-label="${L.includes('mesurer') ? 'Première compétence' : L.includes('sortir') ? 'La sortie' : 'Compétences suivantes'}">${L.map(id => { const st = accEtatDe(id); return `<button type="button" class="inode ${st}" data-acc="${id}" aria-pressed="${accSel === id}"><b>${esc(ACCT.c[id].nom)}</b><small>${ACC_LAB[st] || `${ACC_ECO.c[id].cout} Élan`}</small></button>`; }).join('')}</div>`).join('');
  $('ideesDebats').innerHTML = `<h3>L’état actuel de la planète</h3><p class="note">${esc(ACCT.jeu)}</p>${ACCT.faits.map(f => `<p>${esc(f.t)}</p><p class="srcs">Source : ${srcLien(f)}</p>`).join('')}<h3>Débats</h3>${ACCT.debats.map(f => `<p>${esc(f.t)}</p><p class="srcs">Source : ${srcLien(f)}</p>`).join('')}`;
  accInfo();
}
function accInfo() {
  const id = accSel, st = accEtatDe(id), S = ACC_ECO.c[id], a = accEtat(), need = S.need.filter(x => !accAcquis(x)).map(x => ACCT.c[x].nom), non = a.on !== 1 || accDort() || st !== 'dispo';
  $('ideeInfo').innerHTML = `<h3>${esc(ACCT.c[id].nom)}</h3><p>${esc(ACCT.c[id].d)}</p><ul class="ieffets">${accDits(id).map(x => `<li class="${x[0] ? 'plus' : 'moins'}"><b>${x[0] ? 'Avantage' : 'Contrepartie'}</b> ${esc(x[1])}</li>`).join('')}</ul>` +
    (st === 'on' ? '<p class="note">Acquise.</p>' : st === 'lock' ? `<p class="note">Il faut d’abord : ${esc(need.join(', '))}.</p>` : `<button class="go" type="button" data-acc-act="${id}" aria-disabled="${non}">Acquérir · ${S.cout} Élan</button>${a.on === 1 && a.el < S.cout ? `<p class="note">Encore ${fr(S.cout - a.el)} saison${S.cout - a.el > 1 ? 's' : ''}, sans rien faire de plus.</p>` : ''}`);
}
$('ideesArbre').addEventListener('click', e => {
  const b = e.target.closest('[data-acc]'); if (!b) return; accSel = b.dataset.acc; $('ideesArbre').querySelectorAll('[data-acc]').forEach(x => x.setAttribute('aria-pressed', x === b)); accInfo();
  if (innerWidth < 1000 || e.detail === 0) { $('ideeInfo').scrollIntoView({ block: 'nearest', behavior: RMq.matches ? 'auto' : 'smooth' }); if (e.detail === 0) $('ideeInfo').focus({ preventScroll: true }); }
});
function accFaire(id) {
  const r = domFaire(id === 'appel' ? { t: 'appel' } : { t: 'acc', id }); if (!r.ok) { announce(r.texte || 'Pas possible pour l’instant.'); return false; }
  if (id === 'sortir') { toast('L’accélération est finie', 'Tes terres sont à toi. L’eau, elle, mettra des années à redevenir claire.', 'Voir la mare', () => { domUi.b = 'mare'; domUiOuvrir(true, 'terres'); }, 3); }
  announce(id === 'appel' ? 'Le hameau s’est réuni.' : `Acquise : ${ACCT.c[id].nom}.`); domPrevCle = ''; accRappel(); domUiControle(); return true;
}
for (const el of [$('ideesIntro'), $('ideeInfo')]) el.addEventListener('click', e => { const b = e.target.closest('[data-acc-act]'); if (!b) return; if (accFaire(b.dataset.accAct)) { buildAcc(); const n = el.querySelector('[data-acc-act]') || $('ideeInfo'); n.focus({ preventScroll: true }); } });

// ---------- rappels ----------
// Dans le panneau Domaine, au-dessus des rubriques : pourquoi les terres ne se règlent plus, et par où sortir.
function accRappel() {
  const el = $('domAcc'), oui = accEnCours(); if (el.hidden === oui) el.hidden = !oui; if (!oui) return;
  const L = DOMX.terres.filter(b => window.SYLVE_ECO.accTient(accEtat(), b)), t = accDort() ? 'Le domaine dort : l’accélération attend son réveil.' : L.length ? `Tenus en intensif : ${L.map(bName).join(', ')}. Pertes ×${fr(accForce())}.` : 'Toutes tes terres sont libres. Il reste une étape.';
  if ($('domAccT').textContent !== t) $('domAccT').textContent = t;
}
$('domAccGo').addEventListener('click', () => { domUiOuvrir(false); setView('arbre'); setTreeTab('kraken'); });
let accVu = '';
domSuivre(e => { if (e.t === 'accelere' && !e.absent) toast(`Pertes ×${fr(e.k)}`, 'La grande accélération passe un palier. « Mesurer » l’arrête.', 'Voir l’arbre', () => { setView('arbre'); setTreeTab('kraken'); }); });
// Appelé deux fois par seconde par l'horloge du jeu.
function accTic() {
  if (!accEtat()) return; accRappel(); if (view !== 'arbre' || treeTab !== 'kraken') return;
  const a = accEtat(), c = [a.on, a.el, a.pal, a.np, a.fa.length, G.agr.dom ? G.agr.dom.dort + '/' + Math.floor(G.agr.dom.viv) : ''].join(); if (c === accVu) return;
  accVu = c; const f = document.activeElement, k = f && f.dataset ? f.dataset.accAct || f.dataset.acc : '', act = f && f.dataset && f.dataset.accAct; buildAcc(); if (k) { const n = document.querySelector(act ? `[data-acc-act="${k}"]` : `[data-acc="${k}"]`); if (n) n.focus({ preventScroll: true }); }
}
