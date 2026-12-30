// Sylve, le jeu : arbres d'idées.
// Deux arbres ouverts par des animaux mythiques : « Sans maître » (la Bête, pour la parcelle) et « La plume partagée » (l'Oiseau de feu, pour le hameau).
// Une idée s'étudie une fois, en Humus ; elle s'applique ensuite, ou se met de côté, sans frais. Nombres : IDEES (js/economy.js) ; textes et sources : js/data-mythes.js.
'use strict';

const IDEES_ECO = window.SYLVE_ECO.IDEES, IDEE_DE = window.SYLVE_ECO.IDEE_ARBRE;
const ideeEtudiee = id => !!G.mythes.idees[id], ideeEnCours = id => ideeEtudiee(id) && !!G.mythes.idees[id].on;
const ideesOuvert = a => mytheVu(a);
const ideesNb = a => window.SYLVE_ECO.ideesActives(G.mythes.idees, a).length;
// secondes de jeu avant qu'une idée appliquée puisse être mise de côté
const ideeAttente = id => ideeEnCours(id) ? Math.max(0, G.mythes.idees[id].t + IDEES_ECO.garde - G.agr.t) : 0;

// ---------- dire les effets ----------
// Une phrase par effet : [avantage, texte]. Les nombres viennent de js/economy.js : le texte ne peut pas les contredire.
const ideeP = x => (x > 0 ? '+' : '−') + fr(Math.abs(x) * 100) + '\u00a0%', ideeK = x => ideeP(x - 1);
const IDEE_DITS = {
  seve: v => [[v > 1, `Sève : ${ideeK(v)}`]], recoltes: v => [[v > 1, `Récoltes : ${ideeK(v)}`]], emerv: v => [[v > 1, `Émerveillement : ${ideeK(v)}`]],
  faibles: v => [[true, `Sève de tous les milieux sauf le plus avancé : ${ideeK(v)}`]], fort: v => [[false, `Sève du milieu ouvert le plus avancé : ${ideeK(v)}`]],
  voisin: v => [[true, `Sève d’un milieu : ${ideeP(v)} par milieu voisin ouvert`]],
  egal: v => [[true, `Un milieu où aucune espèce ne passe ${fr(v[0] * 100)}\u00a0% du couvert : ${ideeK(v[1])} de sève`], [false, `Un milieu où une espèce dépasse ce seuil : ${ideeK(v[2])}`]],
  prix: v => [[v < 1, `Prix des plantes : ${ideeK(v)}`]], chantier: v => [[v < 1, v === 2 ? 'Les chantiers durent deux fois plus longtemps' : `Durée des chantiers : ${ideeK(v)}`]],
  rencontre: v => [[v < 1, `Attente entre deux rencontres : ${ideeK(v)}`]], sortie: v => [[v < 1, `Prix des sorties naturalistes : ${ideeK(v)}`]],
  pestDuree: v => [[v < 1, `Durée des pullulations : ${ideeK(v)}`]], soins: v => [[v < 1, v === 2 ? 'Les auxiliaires et les restaurations coûtent deux fois plus cher' : `Prix des auxiliaires et des restaurations : ${ideeK(v)}`]],
  bras: v => [[v > 1, `Bras du hameau : ${ideeK(v)}`]], besoins: v => [[v < 1, `Besoins du hameau en Vivres : ${ideeK(v)}`]], dot: v => [[v < 1, `Réserve à réunir pour accueillir de nouveaux foyers : ${ideeK(v)}`]],
  grenier: v => [[v > 1, v === 2 ? 'Les greniers contiennent deux fois plus' : `Plafond des greniers : ${ideeK(v)}`]], pertes: v => [[v < 1, `Azote, phosphore et terre perdus par les champs : ${ideeK(v)}`]],
  vitalite: v => [[v > 1, `Le hameau retrouve sa vitalité ${v === 3 ? 'trois fois' : '×' + fr(v, 1)} plus vite`]],
  rend: v => [[v > 0, `Rendement des cultures : ${ideeP(v)}`]], intensif: v => [[v > 0, `Rendement des méthodes intensives : ${ideeP(v)}`]],
  plein: v => [[true, `Rendement : ${ideeP(v[1])} quand la saison la plus chargée emploie au moins ${fr(v[0] * 100)}\u00a0% des bras`], [false, `Sinon : ${ideeP(v[2])}`]],
  ensemble: v => [[true, `Rendement : ${ideeP(v[1])} quand ${v[0]} territoires sont travaillés`], [false, `Sinon : ${ideeP(v[2])}`]]
};
const ideeEffetsDits = id => { const e = IDEES_ECO.idees[id].e, L = Object.keys(e).flatMap(k => IDEE_DITS[k](e[k])); return L.filter(x => x[0]).concat(L.filter(x => !x[0])); };

// ---------- l'onglet ----------
// Les boutons n'existent que pour un arbre ouvert : avant la rencontre, rien ne le laisse deviner ici.
let ideeSel = {};
function ideesOnglets() {
  for (const a in IDEES_ECO.arbres) { const b = $('treeTabs').querySelector(`[data-tt="${a}"]`); if (!ideesOuvert(a) && b) b.remove(); else if (ideesOuvert(a) && !b) $('treeTabs').insertAdjacentHTML('beforeend', `<button type="button" data-tt="${a}" aria-pressed="${treeTab === a}">${esc(D.idees[a].onglet)}</button>`); }
}
const ideeEtat = id => { const N = IDEES_ECO.idees[id]; return ideeEnCours(id) ? 'on' : ideeEtudiee(id) ? 'off' : !N.need.every(ideeEtudiee) ? 'lock' : G.humus >= N.cout ? 'dispo' : 'need'; };
const IDEE_LAB = { on: 'appliquée', off: 'mise de côté', lock: 'pas encore accessible', dispo: 'à étudier', need: 'Humus insuffisant' };
function buildIdees() {
  ideesOnglets(); buildAcc(); const a = treeTab; if (!IDEES_ECO.arbres[a]) return; if (!ideesOuvert(a)) { setTreeTab('savoirs'); return; }
  const A = D.idees[a], L = IDEES_ECO.arbres[a], rang = id => IDEES_ECO.idees[id].need.reduce((m, x) => Math.max(m, rang(x) + 1), 0), n = Math.max(...L.map(rang)) + 1;
  if (!ideeSel[a]) ideeSel[a] = L.find(id => ideeEtat(id) === 'dispo') || L[0];
  const dom = a === 'oiseaufeu' ? (!G.agr.accueil ? 'Tu n’as pas encore de hameau : tu peux étudier ces idées, elles agiront quand il sera accueilli.' : G.agr.dom && G.agr.dom.dort > 1 ? 'Le domaine dort : ces idées n’agissent pas pendant son sommeil.' : '') : '';
  $('ideesIntro').innerHTML = `<p>${esc(A.intro)}</p><p class="note">${fr(IDEES_ECO.max)} idées appliquées à la fois, au plus : ${ideesNb(a)} en ce moment. Une idée appliquée le reste au moins une saison (${fr(IDEES_ECO.garde / 60)} min de jeu) ; la mettre de côté ne coûte rien. <b>${fr(G.humus)} Humus</b> à dépenser.</p>${dom ? `<p class="note warn">${dom}</p>` : ''}`;
  $('ideesArbre').innerHTML = Array.from({ length: n }, (_, r) => `<div class="irang" role="group" aria-label="${r ? 'Idées qui en demandent d’autres, rang ' + (r + 1) : 'Premières idées'}">${L.filter(id => rang(id) === r).map(id => { const st = ideeEtat(id); return `<button type="button" class="inode ${st}" data-idee="${id}" aria-pressed="${ideeSel[a] === id}"><b>${esc(D.idees.textes[id].nom)}</b><small>${st === 'dispo' || st === 'need' ? `${IDEES_ECO.idees[id].cout} Humus` : IDEE_LAB[st]}</small></button>`; }).join('')}</div>`).join('');
  $('ideesDebats').innerHTML = `<h3>Débats et critiques</h3>${A.debats.map(d => `<p>${esc(d.t)}</p><p class="srcs">Source : ${srcLien(d)}</p>`).join('')}`;
  ideeInfo();
}
function ideeInfo() {
  const a = treeTab, id = ideeSel[a], T = D.idees.textes[id], N = IDEES_ECO.idees[id], st = ideeEtat(id), need = N.need.filter(x => !ideeEtudiee(x)).map(x => D.idees.textes[x].nom), plein = ideesNb(a) >= IDEES_ECO.max, w = ideeAttente(id);
  const act = st === 'lock' ? `<p class="note">Il faut d’abord étudier : ${esc(need.join(', '))}.</p>`
    : st === 'on' ? `<button class="go alt" type="button" data-idee-act="${id}" aria-disabled="${w > 0}">Mettre de côté</button>${w > 0 ? `<p class="note">Possible dans ${fr(Math.ceil(w / 60))} min de jeu.</p>` : ''}`
    : st === 'off' ? `<button class="go" type="button" data-idee-act="${id}" aria-disabled="${plein}">Appliquer</button>${plein ? `<p class="note">${fr(IDEES_ECO.max)} idées sont déjà appliquées : mets-en une de côté.</p>` : ''}`
    : `<button class="go" type="button" data-idee-act="${id}" aria-disabled="${st === 'need'}">Étudier · ${N.cout} Humus</button>${st === 'need' ? `<p class="note">Il manque ${fr(Math.ceil(N.cout - G.humus))} Humus.</p>` : '<p class="note">Étudier une idée ne l’applique pas : tu choisis ensuite.</p>'}`;
  $('ideeInfo').innerHTML = `<h3>${esc(T.nom)}</h3><p class="iauteur">${esc(T.auteur)}, <cite>${esc(T.oeuvre)}</cite></p><p>${esc(T.idee)}</p>
    <ul class="ieffets">${ideeEffetsDits(id).map(x => `<li class="${x[0] ? 'plus' : 'moins'}"><b>${x[0] ? 'Avantage' : 'Contrepartie'}</b> ${esc(x[1])}</li>`).join('')}</ul>
    <p class="srcs">Texte : ${srcLien(T)}</p>${act}`;
}
$('ideesArbre').addEventListener('click', e => {
  const b = e.target.closest('[data-idee]'); if (!b) return; ideeSel[treeTab] = b.dataset.idee;
  $('ideesArbre').querySelectorAll('[data-idee]').forEach(x => x.setAttribute('aria-pressed', x === b)); ideeInfo();
  if (innerWidth < 1000 || e.detail === 0) { $('ideeInfo').scrollIntoView({ block: 'nearest', behavior: RMq.matches ? 'auto' : 'smooth' }); if (e.detail === 0) $('ideeInfo').focus({ preventScroll: true }); } // sur petit écran, le détail est plus bas
});
// Étudier, appliquer ou mettre de côté. Rend vrai si quelque chose a changé.
function ideeAgir(id) {
  const st = ideeEtat(id), N = IDEES_ECO.idees[id], a = IDEE_DE[id], nom = D.idees.textes[id].nom; if (!ideesOuvert(a)) return false;
  if (st === 'dispo') { G.humus -= N.cout; G.mythes.idees[id] = { on: 0, t: 0 }; announce(`Idée étudiée : ${nom}. Tu peux l’appliquer.`); }
  else if (st === 'off' && ideesNb(a) < IDEES_ECO.max) { G.mythes.idees[id] = { on: 1, t: G.agr.t }; announce(`${nom} : appliquée.`); }
  else if (st === 'on' && !(ideeAttente(id) > 0)) { G.mythes.idees[id] = { on: 0, t: G.agr.t }; announce(`${nom} : mise de côté.`); }
  else { announce('Pas possible pour l’instant.'); return false; }
  domPrevCle = ''; saveLocal(); buildShop(); draw(); drawEnc(); drawHumusTab(); return true;
}
$('ideeInfo').addEventListener('click', e => {
  const b = e.target.closest('[data-idee-act]'); if (!b) return; const id = b.dataset.ideeAct; if (!ideeAgir(id)) return;
  buildIdees(); const n = $('ideeInfo').querySelector('[data-idee-act]'); if (n) n.focus({ preventScroll: true });
});
