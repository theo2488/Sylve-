// Sylve, le jeu : domaine, les vues.
// Ce que montre le panneau « Domaine » : des fonctions qui rendent du HTML, sans rien changer à la partie. Elles ne lisent les règles que par la
// façade (js/jeu/domaine.js) et les textes que dans js/data.js (SYLVE.domaine). L'ouverture, les gestes et les annonces sont dans domaine-interface.js.
// Deux écrans : la « gestion complète » (fenêtre d'au moins 900 × 600) et le « mode suivi » (en dessous), qui montre moins de nombres à la fois.
// Conventions : data-a (l'action), data-f (le nom du bouton, pour lui rendre le focus après un nouveau dessin), .dn (une grandeur chiffrée).
'use strict';

// ---------- petits morceaux ----------
const domUiN = x => fr(x, Math.abs(x) < 10 && Math.abs(x % 1) > .049 ? 1 : 0);
const domUiFois = x => '×' + fr(x, 2);
const domUiPart = x => fr(x * 100) + ' %';
const domUiS = (n, mot) => `${domUiN(n)} ${mot}${Math.abs(n) >= 2 ? 's' : ''}`;
// Une durée de jeu, dite en gros : la prévision ne vaut que « si rien ne change ».
function domUiDuree(s) {
  if (s < 120) return 'moins de 2 min'; if (s < 3570) return `environ ${fr(Math.max(1, Math.round(s / 60)))} min`;
  const h = Math.round(s / 1800) / 2; return `environ ${fr(h, h % 1 ? 1 : 0)} h`;
}
// Le sens d'une grandeur : une flèche pour l'œil, un mot pour le lecteur d'écran.
const domUiFleche = s => `<i class="dfl" aria-hidden="true">${s > 0 ? '↗' : s < 0 ? '↘' : '→'}</i><span class="sr">, ${s > 0 ? 'en hausse' : s < 0 ? 'en baisse' : 'stable'}</span>`;
const domUiMot = e => `<span class="dmot${e === 'mauvais' ? ' bas' : ''}">${esc(e)}</span>`;
const domUiMajuscule = t => t.charAt(0).toUpperCase() + t.slice(1);
// Bouton : a = action, f = nom unique (focus), o = { cls, non : raison du refus, plus : autres attributs }. Un bouton refusé reste atteignable, sa raison est écrite à côté.
function domUiBtn(a, f, texte, o) { o = o || {}; return `<button type="button" class="${o.cls || 'dbt'}" data-a="${a}" data-f="${esc(f)}"${o.non ? ' aria-disabled="true"' : ''}${o.plus ? ' ' + o.plus : ''}>${texte}</button>`; }
// Section repliable, dont l'état ouvert est gardé d'un dessin à l'autre.
function domUiPli(cle, titre, html, ouvert, cls) { const o = cle in domUi.plis ? domUi.plis[cle] : !!ouvert; return `<details class="dpli ${cls || ''}" data-pli="${esc(cle)}"${o ? ' open' : ''}><summary data-f="pli:${esc(cle)}">${titre}</summary><div>${html}</div></details>`; }
const domUiSec = (titre, html, cls) => `<section class="dsec ${cls || ''}"><h3>${titre}</h3>${html}</section>`;
// Des faits : toujours avec leur source en lien. Un fait sans lien ne s'affiche pas. Les réglages du jeu (« sansSource », « regle ») sont dits à part, comme tels.
function domUiFaits(cle, L, jeu) {
  const F = (L || []).filter(x => x && x.t && x.src && /^https?:\/\//.test(x.lien || '')); let h = '';
  if (F.length) h += domUiPli('faits:' + cle, `Repères réels et sources (${F.length})`, `<ul class="dfaits">${F.map((x, i) => `<li>${esc(x.t)} <a href="${esc(x.lien)}" target="_blank" rel="noopener" data-f="lien:${esc(cle)}:${i}">${esc(x.src)}<span class="sr"> (nouvel onglet)</span></a></li>`).join('')}</ul>`);
  if (jeu) h += `<p class="note djeu"><b>Réglage du jeu.</b> ${esc(jeu)}</p>`; return h;
}
const domUiJauge = v => `<span class="bar" aria-hidden="true"><i style="transform:scaleX(${Math.max(0, Math.min(1, v / 100)).toFixed(3)})"></i></span>`;

// ---------- grandeurs et causes ----------
// Une grandeur qui s'ouvre sur ses causes. g : ce que rend domGrandeur(). court : sans la valeur dans un an (mode suivi).
function domUiGrandeur(g, o) {
  if (!g) return ''; o = o || {}; const ou = domUi.causes.has(g.cle), quand = g.vers ? `${domUiMajuscule(g.vers)} dans ${domUiDuree(g.dans)}` : 'Pas de changement d’état en vue';
  return `<div class="dg"><button type="button" class="dgb" data-a="cause" data-v="${g.cle}" data-f="cause:${g.cle}" aria-expanded="${ou}"><span class="dl">${esc(o.nom || g.nom)}</span><span class="dv dn"><b>${fr(g.v)}</b> ${domUiMot(g.etat)}${domUiFleche(g.sens)}</span>${domUiJauge(g.v)}<small>${o.court || g.dansUnAn == null ? '' : `${fr(g.dansUnAn)} dans un an. `}${quand}</small></button>${ou ? domUiCauses(g.cle) : ''}</div>`;
}
// Une ligne « nom, valeur » qui s'ouvre aussi sur ses causes (Fertilité, sève d'un milieu, récolte).
function domUiLigneCause(cle, nom, valeur) { const ou = domUi.causes.has(cle); return `<div class="dg"><button type="button" class="dgb plat" data-a="cause" data-v="${cle}" data-f="cause:${cle}" aria-expanded="${ou}"><span class="dl">${nom}</span><span class="dv dn"><b>${valeur}</b></span></button>${ou ? domUiCauses(cle) : ''}</div>`; }
const DOMUI_NOTE = /\.(sol|aux|eau|pay)$/;
function domUiCauseVal(cle, c) {
  if (c.unite === 'facteur') return cle === 'fertilite' ? '+' + fr(c.v, 2) : /recolte/.test(cle) ? domUiS(c.v, 'cran') : domUiFois(c.v);
  if (c.unite === 'vivres') return domUiN(c.v).replace('-', '−'); if (c.unite === 'part') return (/recolte/.test(cle) && c.v > 0 ? '+' : '') + domUiPart(c.v).replace('-', '−');
  // les quatre jauges d'un milieu se lisent comme une addition ; les états et les piliers comme des notes sur 100
  return DOMUI_NOTE.test(cle) || c.nom === 'Produits de terroir' ? `${c.v < 0 ? '−' : '+'}${fr(Math.abs(c.v))}` : `${fr(c.v)} sur 100`;
}
function domUiCauses(cle) {
  const L = domCauses(cle), q = cle.split('.'), def = q[0] === 'domaine' ? DOMT.piliers[q[1]] : DOMT.jauges[q[1]];
  const lire = DOMUI_NOTE.test(cle) ? 'La somme de ces lignes est le niveau vers lequel la jauge se dirige, peu à peu.' : q[1] === 'terre' || q[1] === 'azote' ? 'D’où vient ce qui arrive, sur une année, au réglage présent.' : cle === 'fertilite' ? 'Les deux premières lignes s’ajoutent à 1, puis comptent selon la vitalité.' : '';
  return `<div class="dcauses" role="group" aria-label="Causes">${def ? `<p>${esc(def.d)}</p>` : ''}${L.length ? `<ul>${L.map(c => `<li><span>${esc(c.nom)}</span><b>${domUiCauseVal(cle, c)}</b></li>`).join('')}</ul>${lire ? `<p class="note">${lire}</p>` : ''}` : '<p class="note">Aucune cause à montrer en ce moment.</p>'}</div>`;
}

// ---------- aperçu avant une décision ----------
// Maintenant et dans un an, avec et sans le changement. Les baisses d'état passent en premier ; rien n'est caché : le reste est dans un repli.
const DOMUI_RANG = { bon: 0, moyen: 1, 'médiocre': 2, mauvais: 3 };
function domUiApercu() {
  const e = domUi.essai, r = domUiEssaiLu(), large = domUiComplet(); if (!e) return '';
  if (!r.ok) return `<div class="dap" id="domAp"><h4>Aperçu</h4><p class="warn">${esc(r.texte)}</p><div class="dbts">${domUiBtn('annuler', 'annuler', 'Annuler', { cls: 'dbt' })}</div></div>`;
  const a = r.maintenant.avant, b = r.maintenant.apres, s = r.dansUnAn.sans, v = r.dansUnAn.avec, br = x => `${domUiN(x.demande)} sur ${domUiN(x.bras)}`;
  const pire = x => DOMUI_RANG[x.etatAvec] - DOMUI_RANG[x.etatSans], C = r.changements.slice().sort((x, y) => (pire(y) > 0) - (pire(x) > 0) || (y.cle === 'domaine.etat') - (x.cle === 'domaine.etat') || (/\.etat$/.test(y.cle) - /\.etat$/.test(x.cle)));
  const L = [['Récolte, en Vivres par an', domUiN(a.recolte), domUiN(s.recolte), domUiN(v.recolte)], ['Bras demandés', br(a), br(s), br(v)]];
  if (large) L.push(['Grenier, en Vivres', domUiN(a.grenier), domUiN(s.grenier), domUiN(v.grenier)], ['Fertilité du pays', domUiFois(a.fertilite), domUiFois(s.fertilite), domUiFois(v.fertilite)]);
  const li = c => { const g = domGrandeur(c.cle), n = (x, m) => `${fr(x)} <small>${esc(m)}</small>`; const q = c.cle.split('.'), nom = q[0] === 'domaine' ? DOMT.piliers[q[1]].nom : q[1] === 'etat' ? `État : ${bName(q[0]).toLowerCase()}` : `${bName(q[0])} : ${DOMT.jauges[q[1]].nom.toLowerCase()}`; return [esc(nom), g ? n(g.v, g.etat) : '', n(c.sans, c.etatSans), n(c.avec, c.etatAvec)]; };
  const rang = x => `<tr><th scope="row">${x[0]}</th><td>${x[1]}</td>${large ? `<td>${x[2]}</td>` : ''}<td>${x[3]}</td></tr>`, tete = `<thead><tr><td></td><th scope="col">Maintenant</th>${large ? '<th scope="col">Dans un an, sans changer</th>' : ''}<th scope="col">Dans un an${large ? ', avec' : ''}</th></tr></thead>`;
  const table = X => `<table class="dtab">${tete}<tbody>${X.map(rang).join('')}</tbody></table>`, n = large ? 5 : 3, reste = C.slice(n);
  const tot = [[a.recolte, b.recolte, 'récolte de', ' Vivres par an'], [a.demande, b.demande, 'bras demandés de', '']].filter(x => domUiN(x[0]) !== domUiN(x[1])).map(x => `${x[2]} ${domUiN(x[0])} à ${domUiN(x[1])}${x[3]}`);
  let dit = tot.length ? `Dès l’application : ${tot.join(', ')}.` : '';
  if (b.grenier < a.grenier - .05) dit += ` Le grenier passe de ${domUiN(a.grenier)} à ${domUiN(b.grenier)} Vivres.`; if (b.grenier > a.grenier + .05) dit += ` Le grenier gagne ${domUiN(b.grenier - a.grenier)} Vivres.`;
  return `<div class="dap" id="domAp" role="group" aria-label="Aperçu"><h4>Aperçu : ${esc(domUiEssaiNom(e))}</h4>${dit ? `<p>${dit.trim()}</p>` : ''}
    ${b.demande > b.bras + .01 ? `<p>Il manque ${domUiN(b.demande - b.bras)} bras à la saison la plus chargée : une partie des crans ne sera pas travaillée.</p>` : ''}
    ${table(L.concat(C.slice(0, n).map(li)))}
    ${C.length ? '' : '<p class="note">Aucune jauge ne bouge de plus d’un point en un an.</p>'}
    ${reste.length ? domUiPli('apercu', `Les ${reste.length} autres changements`, table(reste.map(li))) : ''}
    <p class="note">Prévision si rien d’autre ne change.</p>
    <div class="dbts">${domUiBtn('appliquer', 'appliquer', esc(domUiEssaiBouton(e)), { cls: 'dbt fort' })}${domUiBtn('annuler', 'annuler', 'Annuler')}</div></div>`;
}
// Aperçu d'une décision du hameau : sous son bouton en une colonne ; en deux colonnes, il est trop large et passe dessous (domUiVueHameau).
const domUiApercuSi = x => !domUiLarge() && domUi.essai && domUi.essai.type === 'action' && domUi.essai.x === x ? domUiApercu() : '';

// ---------- accueil du hameau ----------
function domUiVueAccueil() {
  const X = DOMX, n = X.gardes[1], notes = domNotes().filter(x => x.ouvert), prov = notes.some(x => G.agr.mem[x.id] && G.agr.mem[x.id].prov === 2), bas = X.etats[2], perte = domUiPart(1 - X.seve[0][1]);
  return `<div class="dcarte"><h3>Des gens voudraient s’installer</h3>
    <p>Ils demandent à vivre dans le pays que tu as restauré. Tant que tu ne les accueilles pas, le jeu continue comme avant.</p>
    <ul class="dpuces">
    <li>Tu cultives la friche, la prairie et la mare pour nourrir le hameau.</li>
    <li>${n} milieux restent ouverts d’un Renouveau à l’autre.</li>
    <li>${G.mode === 'paisible' ? 'En mode Paisible, aucun milieu ne produit moins qu’avant.' : `Un milieu en mauvais état produit moins de sève, ${perte} de moins au plus. Le jeu te prévient avant.`}</li></ul>
    ${domUiPli('accueil-tout', 'Tout ce qui change', `<ul class="dpuces">
    <li>La saison ne repart plus du printemps à chaque Renouveau : le domaine a son propre temps. Une année dure ${fr(AGR.an / 60)} min de jeu.</li>
    <li>Les milieux gardés sont les premiers à s’ouvrir, s’ils étaient ouverts avant le Renouveau.</li>
    <li>L’état du pays compte dans l’Humus de chaque Renouveau, jamais moins qu’aujourd’hui, et dans la sève de chaque milieu. Un milieu est en mauvais état sous ${bas} sur 100.</li>
    <li>Tes plantes, les rencontres, l’arbre des savoirs et les objectifs ne changent pas. L’accueil ne modifie ni la sève ni l’Humus dans l’instant.</li>
    <li>Tu peux mettre le domaine en sommeil quand tu veux.</li></ul>`)}
    ${prov ? '<p class="note">Ton bilan est provisoire : le jeu n’avait pas gardé trace de tes plantations. Il sera refait à ton prochain Renouveau d’au moins 30 minutes, et retenu s’il est meilleur.</p>' : ''}
    ${domUiPli('heritage', 'L’état dans lequel ils trouveront le pays', `<p class="note">La mémoire de chaque milieu, de 0 à 100 : ce que tes Renouveaux y ont laissé.</p><ul class="dlignes">${notes.map(x => `<li><span>${esc(x.nom)}</span><b>${x.memoire == null ? 'pas encore noté' : fr(x.memoire) + (x.provisoire ? ', provisoire' : '')}</b></li>`).join('')}</ul>`)}
    ${domUiLarge() ? '' : '<p class="note">Sur cet écran, tu suivras le domaine en mode simple. La gestion complète reste accessible ici ; elle est plus confortable sur un écran large. Un compte gratuit permet de retrouver ta partie sur un autre appareil.</p>'}
    <div class="dbts">${domUiBtn('accueillir', 'accueillir', 'Accueillir le hameau', { cls: 'dbt fort' })}${domUiBtn('plustard', 'plustard', 'Plus tard')}</div></div>`;
}

// ---------- premiers pas ----------
// Quatre cartes courtes en tête du panneau. « Passer » les coupe toutes ; la première se tourne seule quand un territoire est travaillé.
const DOMUI_GUIDE = [
  { t: 'Trois territoires peuvent se cultiver : la friche, la prairie et la mare. Choisis une méthode pour l’un d’eux, puis un premier cran. Rien ne s’applique avant que tu confirmes.', va: ['Voir les territoires', 'terres'], fait: () => DOMX.terres.some(b => G.agr.dom.terres[b].cr > 0) },
  { t: 'Le hameau a deux besoins : assez de Vivres sur l’année, et assez de produits différents. Récolter plus que ses besoins ne fait pas monter l’état du domaine.', va: ['Voir le hameau', 'hameau'] },
  { t: 'Chaque grandeur s’ouvre : touche-la pour voir d’où elle vient. Ce qui se passe à la friche peut arriver jusqu’à la mare par l’eau.', va: ['Voir le suivi', 'suivi'] },
  { t: 'Rien ne presse. Pendant ton absence, aucun milieu ne descend d’un état. Et le domaine peut dormir aussi longtemps que tu veux : la sève et l’Humus redeviennent ceux d’avant l’accueil.' }
];
function domUiVueGuide() {
  const i = domUi.guide, S = DOMUI_GUIDE[i]; if (!S) return '';
  if (domUi.tab !== 'suivi' && !(S.va && S.va[1] === domUi.tab && !(domUi.tab === 'terres' && domUi.b && !domUiLarge()))) return ''; // seulement là où elle sert
  const fin = i === DOMUI_GUIDE.length - 1, ici = S.va && domUi.tab === S.va[1];
  return `<div class="dguide" role="group" aria-label="Premiers pas"><small>Premiers pas, ${i + 1} sur ${DOMUI_GUIDE.length}</small><p>${S.t}</p><div class="dbts">${S.va && !ici ? domUiBtn('tab', 'guide-va', S.va[0], { plus: `data-v="${S.va[1]}"` }) : ''}${domUiBtn('guide', 'guide-suite', fin ? 'Terminer' : 'Suivant')}${fin ? '' : domUiBtn('guide-passer', 'guide-passer', 'Passer', { cls: 'dlien' })}</div></div>`;
}

// ---------- suivi : état, alertes, situations ----------
function domUiPuces(R) {
  const e = domGrandeur('domaine.etat'), p = (tab, f, nom, v, t) => `<button type="button" class="dpuce" data-a="tab" data-v="${tab}" data-f="puce:${f}"><span>${nom}</span><b class="dn"${f === 'vivres' ? ' data-vif="vivres"' : ''}>${v}</b><small>${t}</small></button>`;
  const ete = R.bras.demande > R.bras.dispo + .01;
  return `<div class="dpuces4">${p('hameau', 'vivres', 'Vivres au grenier', domUiN(R.vivres), R.recolte >= R.besoins * .98 ? 'la récolte couvre les besoins' : 'la récolte ne couvre pas les besoins')}${p('hameau', 'bras', 'Bras demandés', `${domUiN(R.bras.demande)} sur ${domUiN(R.bras.dispo)}`, ete ? 'il en manque à une saison' : 'il y en a assez')}${p('suivi', 'etat', 'État du domaine', `${fr(e.v)} ${esc(e.etat)}${domUiFleche(e.sens)}`, `le plus bas : ${esc(domUiPlusBas(R))}`)}${domUiComplet() ? p('bilans', 'fertilite', 'Fertilité du pays', domUiFois(R.fertilite), 'multiplie l’Humus d’un Renouveau') : ''}</div>`;
}
const domUiPlusBas = R => R.piliers[['soutien', 'appro', 'regulation', 'culturel'].reduce((m, k) => R.piliers[k].v < R.piliers[m].v ? k : m, 'soutien')].nom;
// L'annonce d'un milieu qui produit moins de sève, ou qui va le faire. a : une entrée de domUi.attention.
function domUiAlerteTexte(a) {
  const pl = domUiPart(1 - DOMX.seve[0][1]);
  return a.maintenant ? `Sous ${DOMX.etats[2]} sur 100, sa sève baisse : elle est multipliée par ${fr(a.facteur, 2)} en ce moment. Note la plus basse : ${a.cause}.`
    : `Son état est à ${fr(a.v)}, en baisse. Sous ${DOMX.etats[2]}, sa sève baissera, de ${pl} au plus. Note la plus basse : ${a.cause}. Si rien ne change, dans ${domUiDuree(a.dans)}.`;
}
const domUiAlerteTitre = a => a.maintenant ? `${a.nom} : état mauvais` : `${a.nom} : état mauvais en vue`;
function domUiVueAlertes() {
  return domUi.attention.map(a => `<div class="dalerte"><h4>${esc(domUiAlerteTitre(a))}</h4><p>${esc(domUiAlerteTexte(a))}</p><div class="dbts">${domUiBtn('terre', 'alerte:' + a.id, 'Voir ce milieu', { plus: `data-v="${a.id}"` })}</div></div>`).join('');
}
function domUiVueSituation(s) {
  const E = domUi.essai, rep = s.approches.map(a => {
    const cle = s.id + ':' + a.id, ici = E && E.type === 'repondre' && E.id === s.id && E.ap === a.id; let b = '';
    if (a.propositions && a.possible) b = a.propositions.map((p, i) => domUiBtn('rep', `rep:${cle}:${i}`, esc(p.texte) + (p.part ? ` <small>${domUiPart(p.part)} de ce qui arrive</small>` : p.gain ? ` <small>+${domUiN(p.gain)} Vivres par an</small>` : ''), { plus: `data-v="${s.id}" data-ap="${a.id}" data-i="${i}" aria-pressed="${!!(ici && E.i === i)}"` })).join('');
    else if (a.id === 'rien') b = a.active ? '' : domUiBtn('rep', 'rep:' + cle, 'Choisir', { plus: `data-v="${s.id}" data-ap="rien"` });
    else b = domUiBtn('rep', 'rep:' + cle, a.id === 'curer' ? `Voir l’aperçu <small>${domUiN(a.coutVivres)} Vivres par curage</small>` : a.id === 'cueillette' ? `Voir l’aperçu <small>${big(a.cout)} récoltes contre ${domUiN(a.vivres)} Vivres</small>` : 'Voir l’aperçu', { non: !a.possible, plus: `data-v="${s.id}" data-ap="${a.id}" aria-pressed="${!!ici}"` });
    return `<li class="${a.active ? 'actif' : ''}"><b>${esc(a.nom)}${a.active ? ' <span class="dtag">en place</span>' : ''}</b><p>${esc(a.d)}</p>${a.refus ? `<p class="note">${esc(a.refus)}</p>` : ''}${b ? `<div class="dbts">${b}</div>` : ''}${ici ? domUiApercu() : ''}</li>`;
  }).join('');
  return `<div class="dsitu"><h4>${esc(s.nom)}</h4><p>${esc(s.d)}</p><div class="dav" role="img" aria-label="Avancement : ${esc(s.palierNom)}, ${fr(s.avancement)} sur 100"><span class="bar"><i style="transform:scaleX(${(s.avancement / 100).toFixed(3)})"></i></span><b>${esc(domUiMajuscule(s.palierNom))}</b></div><p class="note">${esc(s.sortie)}</p>
    <h5>Tes réponses</h5><ul class="drep">${rep}</ul>${domUiFaits('situ-' + s.id, s.faits)}</div>`;
}
function domUiVueSituations() { return domSituations().map(domUiVueSituation).join(''); }
function domUiVueAbsence() {
  const A = domUi.absence; if (!A) return ''; const L = A.annees, ev = [...new Set(A.evenements.map(domUiEvtTexte).filter(Boolean))];
  return `<div class="dcarte dabs"><h3>Pendant ton absence</h3><p>${L.length ? L.length > 1 ? L.length + ' années se sont terminées.' : 'Une année s’est terminée.' : 'Le domaine a continué sans toi.'} Aucun milieu n’est descendu d’un état, et aucune situation n’a avancé.</p>
    ${L.length ? `<ul class="dlignes">${L.map(x => `<li><span>Année ${fr(x.an)} : ${esc(x.etat.etat)}, besoins couverts à ${domUiPart(x.couverture)}</span><b class="dn">${domUiN(x.recolte)} Vivres</b></li>`).join('')}</ul>` : ''}${ev.length ? `<ul class="dpuces">${ev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <div class="dbts">${domUiBtn('absence', 'absence', 'Compris')}${L.length ? domUiBtn('tab', 'absence-bilans', 'Voir les bilans', { plus: 'data-v="bilans"' }) : ''}</div></div>`;
}
function domUiSommeilTexte(s) {
  return { bientot: 'Le domaine s’endormira à la fin de l’année. Les terres se reposent déjà ; les bonus restent jusque-là.', oui: 'Le domaine dort. La sève et l’Humus sont ceux d’avant l’accueil.', reveil: 'Le domaine se réveille à la prochaine saison.' }[s] || '';
}
function domUiVueSuivi(R) {
  const large = domUiComplet(), si = R.sommeil === 'non' ? domUiVueSituations() : R.situations.length ? `<p class="dcalme">En pause pendant le sommeil : ${R.situations.map(x => esc(DOMT.situations[x].nom.toLowerCase())).join(', ')}.</p>` : '', al = domUiVueAlertes(), pil = DOM_PILIERS.slice(0, 4).map(k => domUiGrandeur(domGrandeur('domaine.' + k), { court: !large })).join('');
  const calme = !al && !si && R.sommeil === 'non' ? `<p class="dcalme">${DOMX.terres.some(b => R.recolte > 0 || G.agr.dom.terres[b].cr) ? 'Rien ne demande ton attention.' : 'Aucun territoire n’est cultivé pour l’instant. Le hameau vit sur ses réserves ; personne ne part si elles s’épuisent.'}</p>` : '';
  const J = domUi.journal.length ? domUiPli('journal', 'Ce qui s’est passé', `<ul class="dpuces">${domUi.journal.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`) : '';
  return `${domUiVueAbsence()}${R.sommeil === 'non' ? '' : `<p class="dcalme">${domUiSommeilTexte(R.sommeil)}</p>`}${al}${domUiPuces(R)}${si}<div class="dcols"><div>${calme}${large ? J : ''}</div><div>${large ? domUiSec('Les quatre piliers', `<p class="note">L’état du domaine est le plus bas des quatre.</p>${pil}`) : domUiPli('piliers', 'Les quatre piliers', pil)}${large ? '' : J}</div></div>`;
}

// ---------- hameau ----------
function domUiVueHameau(R) {
  const large = domUiComplet(), K = domConditions(), S = SEASONS.map((s, i) => ({ nom: s.nom, d: R.bras.parSaison[i], m: R.bras.parSaison[i] > R.bras.dispo + .01 })), dort = R.sommeil !== 'non';
  const besoins = `<ul class="dlignes"><li><span>Récolte sur besoins, par an</span><b class="dn">${domUiN(R.recolte)} sur ${domUiN(R.besoins)} Vivres</b></li><li><span>Grenier</span><b class="dn"><span data-vif="vivres">${domUiN(R.vivres)}</span> sur ${domUiN(R.plafond)}</b></li><li><span>Produits différents</span><b class="dn">${R.variete.a} sur ${R.variete.faut}</b></li></ul>
    <p class="note">${Object.keys(R.produits).length ? 'En ce moment : ' + Object.keys(R.produits).map(p => `${DOMT.produits[p].toLowerCase()} ${domUiN(R.produits[p])}`).join(', ') + '. ' : ''}${R.perduAnnee > .05 ? `Grenier plein : ${domUiN(R.perduAnnee)} Vivres perdus cette année. ` : ''}La vitalité du hameau, qui fait compter les bonus, est à ${domUiPart(R.vitalite)}.</p>`;
  const bras = `<p class="note">${domUiN(R.bras.dispo)} bras disponibles à chaque saison.</p><ul class="dlignes">${S.slice().sort((a, b) => b.m - a.m).map(s => `<li><span>${s.nom}</span><b class="dn">${domUiN(s.d)} demandés${s.m ? ', il en manque' : ''}</b></li>`).join('')}</ul>`;
  let suite = '<p class="note">C’est le niveau le plus haut de cette version.</p>';
  if (K) suite = `<ul class="dcond">${K.conditions.map(c => `<li class="${c.ok ? 'ok' : ''}"><i aria-hidden="true">${c.ok ? '✓' : ''}</i><span>${esc(c.texte)}<small>${c.ok ? 'C’est fait.' : c.id === 'reserve' ? `Il manque ${domUiN(c.faut - c.a)} Vivres.` : `${domUiN(c.a)} pour l’instant.`}</small></span></li>`).join('')}</ul>
    <p class="note">Il apporterait ${fr(K.apporte.bras - DOMX.hameau[R.niveau].bras)} bras de plus${K.apporte.garde ? ` et garderait ouvert un milieu de plus au Renouveau (${esc(bName(K.apporte.garde))})` : ''}. Il demanderait ${fr(K.apporte.besoins)} Vivres par an et ${K.apporte.variete} produits différents.</p>
    <div class="dbts">${domUiBtn('decider', 'dec:monter', 'Accueillir de nouveaux foyers', { cls: K.pret ? 'dbt fort' : 'dbt', non: !K.pret, plus: 'data-v="monter"' })}</div>${domUiApercuSi('monter')}`;
  const moins = R.niveau > 1 ? domUiPli('moins', 'Laisser partir des foyers', `<p>Le hameau revient au niveau ${R.niveau - 1} : moins de besoins, moins de bras. Rien d’autre n’est perdu.</p><div class="dbts">${domUiBtn('decider', 'dec:descendre', 'Voir l’aperçu', { plus: 'data-v="descendre"' })}</div>${domUiApercuSi('descendre')}`) : '';
  const som = R.sommeil === 'non' ? `<p>Les terres se reposent tout de suite. À la fin de l’année, la sève, l’Humus et les milieux gardés redeviennent ceux d’avant l’accueil. Tu peux réveiller le domaine quand tu veux, à la saison suivante.</p><div class="dbts">${domUiBtn('decider', 'dec:dormir', 'Mettre le domaine en sommeil', { plus: 'data-v="dormir"' })}</div>${domUiApercuSi('dormir')}`
    : `<p>${domUiSommeilTexte(R.sommeil)}</p>${R.sommeil === 'reveil' ? '' : `<div class="dbts">${domUiBtn('decider', 'dec:reveiller', R.sommeil === 'bientot' ? 'Annuler la mise en sommeil' : 'Réveiller le domaine', { cls: 'dbt fort', plus: 'data-v="reveiller"' })}</div>${domUiApercuSi('reveiller')}`}`;
  return `<h3 class="dniv">${esc(R.nom)} <small>niveau <span class="dn">${R.niveau}</span> sur ${R.niveauMax}</small></h3><div class="dcols"><div>${domUiSec('Vivres et produits', besoins)}${large ? domUiSec('Bras', bras) : domUiPli('bras', R.bras.demande > R.bras.dispo + .01 ? 'Bras : il en manque' : 'Bras : il y en a assez', bras)}</div><div>${domUiSec(K ? `Vers le niveau ${K.niveau} : ${esc(K.nom)}` : 'Niveau suivant', suite)}${moins}${dort ? domUiSec('Sommeil du domaine', som) : domUiPli('sommeil', 'Mettre en sommeil', som)}
    ${domUiPli('gardes', 'Milieux gardés au Renouveau', `<p>${R.sommeil === 'oui' ? 'Aucun tant que le domaine dort.' : `Le hameau garde ouverts, s’ils le sont : ${R.gardes.map(b => esc(bName(b))).join(', ')}.`}</p>`)}</div></div>${domUiLarge() ? domUiApercu() : ''}`;
}

// ---------- territoires ----------
function domUiUsage(b) {
  const t = G.agr.dom.terres[b]; if (!t) return isOpen(b) ? 'Non cultivé' : 'Pas encore ouvert dans ce cycle';
  if (!isOpen(b)) return 'Pas encore ouvert dans ce cycle'; if (G.agr.dom.dort) return 'Au repos pendant le sommeil';
  const p = []; if (t.met && t.cr) p.push(`${DOMT.methodes[t.met].nom}, ${domUiS(t.cr, 'cran')}`); if (t.ja) p.push(`jachère, ${domUiS(t.ja, 'cran')}`); return p.length ? p.join(' ; ') : 'Au repos';
}
function domUiCarte(b) {
  const g = domGrandeur(b + '.etat'), a = domUi.attention.some(x => x.id === b);
  return `<button type="button" class="dterre${a ? ' att' : ''}" data-a="terre" data-v="${b}" data-f="terre:${b}" aria-pressed="${domUi.b === b}"><b>${esc(bName(b))}</b><span class="dv dn">${isOpen(b) ? `<b>${fr(g.v)}</b> ${domUiMot(g.etat)}${domUiFleche(g.sens)}` : '<span class="dmot">fermé</span>'}</span><small>${esc(domUiUsage(b))}${a ? '. À surveiller' : ''}</small></button>`;
}
function domUiVueTerres() {
  const large = domUiComplet() && domUiLarge(), autres = ORDER.filter(b => !DOMX.terres.includes(b) && isOpen(b));
  if (large && !domUi.b) domUi.b = 'friche';
  const liste = `<div class="dliste"><h3>Territoires</h3>${DOMX.terres.map(domUiCarte).join('')}${autres.length ? `<h3>Autres milieux</h3>${autres.map(domUiCarte).join('')}` : ''}</div>`;
  if (large) return `<div class="dduo">${liste}<div class="dfiche">${domUiVueMilieu(domUi.b)}</div></div>`;
  return domUi.b ? `<div class="dfiche">${domUiBtn('liste', 'liste', '← Tous les territoires', { cls: 'dbt dret' })}${domUiVueMilieu(domUi.b)}</div>` : `<p class="note">Touche un milieu pour voir son état et ce qu’on y fait.</p>${liste}`;
}
function domUiVueMilieu(b) {
  const m = domTerritoire(b) || domMilieu(b), large = domUiComplet(); if (!m) return '';
  if (!m.ouvert) return `<h3 class="dniv">${esc(m.nom)}</h3><p>Ce milieu n’est pas encore ouvert dans ce cycle. Sa terre se repose en attendant, et son réglage est gardé.</p>`;
  const J = DOM_JAUGES.filter(k => k !== 'etat' && m.jauges[k]).map(k => m.jauges[k]), bas = J.filter(x => !/\.pay$/.test(x.cle)).reduce((p, x) => x.v < p.v ? x : p), al = domUi.attention.filter(a => a.id === b);
  const det = J.map(g => domUiGrandeur(g, { court: !large })).join('') + domUiLigneCause('seve.' + b, 'Sève de ce milieu', domUiFois(m.facteurSeve));
  const etat = domUiGrandeur(m.etat, { court: !large }) + `<p>Note la plus basse : ${esc(bas.nom)}, ${esc(bas.etat)}.</p>` + (large ? `<div class="djauges">${det}</div>` : domUiPli('jauges', 'Le détail des notes', det));
  const mem = domUiPli('memoire', 'Ce que tes Renouveaux ont laissé', `<p>Mémoire de ce milieu : ${m.memoire == null ? 'pas encore noté' : `<b>${fr(m.memoire)}</b> sur 100${m.provisoire ? ', provisoire' : ''}`}. Elle fixe le niveau de départ de son sol, de sa vie auxiliaire et de son eau.</p>`);
  const usage = m.travaille ? domUiVueReglage(m) + domUiVueAmenagements(m) : '<p class="note">Ce milieu ne se cultive pas dans cette version. Il reçoit ce qui vient des territoires voisins, par l’eau et par l’air.</p>';
  return `<h3 class="dniv">${esc(m.nom)}</h3>${al.length ? `<div class="dalerte"><p>${esc(domUiAlerteTexte(al[0]))}</p></div>` : ''}${domUiSec('État', etat)}${usage}${mem}${m.travaille ? domUiFaits('sauvage', DOMT.sauvage.faits, DOMT.sauvage.d) : ''}`;
}
// Le réglage en cours d'essai s'il porte sur ce territoire, sinon celui qui est en place.
const domUiReglage = b => { const e = domUi.essai, t = G.agr.dom.terres[b]; return e && e.type === 'regler' && e.b === b ? e : { methode: t.met || null, crans: t.cr, jachere: t.ja || 0 }; };
function domUiPas(cle, nom, v, max, non, dit) {
  return `<div class="dpas" role="group" aria-label="${esc(nom)}"><span>${nom}<small>${dit}</small></span>${domUiBtn('moins', cle + ':moins', '−', { cls: 'dpm', non: v <= 0, plus: `data-v="${cle}" aria-label="${esc(nom)} : un cran de moins"` })}<b class="dn">${v} <small>sur ${max}</small></b>${domUiBtn('plus', cle + ':plus', '+', { cls: 'dpm', non, plus: `data-v="${cle}" aria-label="${esc(nom)} : un cran de plus"` })}</div>`;
}
function domUiMethode(x, r) {
  const act = r.methode === x.id, S = x.savoir && DOMT.savoirs[x.savoir];
  return `<button type="button" class="dmeth" data-a="methode" data-v="${x.id}" data-f="methode:${x.id}" aria-pressed="${act}"${x.ouverte ? '' : ' aria-disabled="true"'}><span class="dfam">${esc(x.familleNom)}${x.active ? ' · en place' : ''}</span><b>${esc(x.nom)}</b><small>${esc(x.d)}</small><small>${esc(DOMT.produits[x.produit])}${x.terroir ? ' de terroir' : ''} · ${domUiN(x.bras)} bras par cran</small>${x.ouverte ? '' : `<small>Demande le savoir « ${esc(S.nom)} » (rubrique Savoirs).</small>`}</button>`;
}
function domUiVueReglage(m) {
  const b = m.id, r = domUiReglage(b), large = domUiComplet(), struct = large || domUi.structure === b, T = DOMT.methodes[r.methode], M = m.methodes.find(x => x.id === r.methode), plein = r.crans + r.jachere >= m.cransMax, E = domUi.essai && domUi.essai.type === 'regler' && domUi.essai.b === b;
  const cartes = `<div class="dmeths">${m.methodes.map(x => domUiMethode(x, r)).join('')}<button type="button" class="dmeth" data-a="methode" data-v="" data-f="methode:" aria-pressed="${!r.methode}"><span class="dfam">Sans culture${m.methode ? '' : ' · en place'}</span><b>Laisser au repos</b><small>Rien n’est cultivé ici.${m.jacherePossible ? ' La jachère se règle à part.' : ''}</small></button></div>`;
  const pas = (r.methode ? domUiPas('crans', 'Crans cultivés', r.crans, m.cransMax, plein, 'un cran = un cinquième du milieu') : '') + (m.jacherePossible ? domUiPas('jachere', 'Jachère', r.jachere, m.cransMax, plein, 'terre laissée sans récolte') : '');
  const manque = !E && m.crans && m.travailles < m.crans - .05 ? `<p class="note">Faute de bras, ${domUiS(m.travailles, 'cran')} sur ${m.crans} ${m.travailles >= 2 ? 'sont travaillés' : 'est travaillé'} en moyenne.</p>` : '';
  const rec = m.rendement ? domUiLigneCause(b + '.recolte', `Récolte : ${esc(m.rendement.produit.toLowerCase())}`, `${domUiN(m.rendement.an)} Vivres par an`) + (m.rendement.algues ? '<p class="note">Les algues divisent cette récolte par deux.</p>' : '') : '';
  const fam = M ? `<p class="note"><b>${esc(M.familleNom)}.</b> ${esc(DOMT.familles[M.famille].d)}</p>` : '';
  const corps = `${m.repos ? '<p class="note">Les terres se reposent pendant le sommeil du domaine. Un réglage fait maintenant servira au réveil.</p>' : ''}${struct ? cartes : `<p><b>${M ? esc(M.nom) : 'Au repos'}</b>${M ? ` <span class="dfam">${esc(M.familleNom)}</span>` : ''}<br>${M ? esc(T.d) : 'Rien n’est cultivé ici.'}</p><div class="dbts">${domUiBtn('structure', 'structure', M ? 'Changer de méthode' : 'Choisir une méthode', { plus: `data-v="${b}"` })}</div>`}
    ${struct ? fam : ''}${pas}${plein && (r.methode || r.jachere) ? '<p class="note">Il n’y a plus de place : un cinquième du milieu reste toujours sauvage.</p>' : ''}${manque}${E ? domUiApercu() : struct ? '<p class="note">Change la méthode ou les crans pour voir l’aperçu. Rien ne s’applique avant ta confirmation.</p>' : ''}${rec}
    ${M && struct ? domUiFaits(r.methode, T.faits, T.sansSource) : ''}${m.jacherePossible && struct ? domUiFaits('jachere', DOMT.jachere.faits) : ''}`;
  return large ? domUiSec('Ce qu’on y fait', corps) : domUiPli('usage', 'Ce qu’on y fait', corps, true);
}
function domUiVueAmenagements(m) {
  const L = m.amenagements, large = domUiComplet(); if (!L.length) return '';
  const h = L.map(x => { const f = m.id + ':' + x.id, ici = domUi.essai && domUi.essai.type === 'batir' && domUi.essai.b === m.id && domUi.essai.quoi === x.id;
    return `<div class="damen"><b>${esc(x.nom)}${x.fait ? ' <span class="dtag">en place</span>' : x.prevu ? ' <span class="dtag">prévu à l’automne</span>' : ''}</b><p>${esc(x.d)}</p>${x.fait || x.prevu ? '' : `<div class="dbts">${domUiBtn('batir', 'batir:' + f, `Voir l’aperçu <small>${domUiN(x.cout)} Vivres</small>`, { non: !x.possible, plus: `data-v="${m.id}" data-k="${x.id}" aria-pressed="${!!ici}"` })}</div>${x.possible ? '' : `<p class="note">${esc(x.refus)}</p>`}`}${ici ? domUiApercu() : ''}${domUiFaits(f, x.faits, x.regle)}</div>`; }).join('');
  return large ? domUiSec('Aménagements', h) : domUiPli('amen', 'Aménagements', h);
}

// ---------- savoirs ----------
function domUiVueSavoirs() {
  return `<p class="note">Un savoir ouvre une méthode agroécologique. L’acquérir ne change rien tant que tu ne choisis pas la méthode : son aperçu t’attend dans le territoire. Les savoirs restent acquis d’un Renouveau à l’autre.</p><p>Tu as <b class="dn">${fr(G.humus)}</b> Humus. L’arbre des savoirs puise dans la même réserve.</p><div class="dcols">${domSavoirs().map(s => { const b = DOMX.methodes[s.methode].b, M = DOMT.methodes[s.methode];
    return `<div class="dcarte"><h3>${esc(s.nom)}</h3><p>${esc(s.d)}</p><p class="note">${esc(M.d)}</p><p>Coût : <b class="dn">${fr(s.cout)}</b> Humus. Demande un hameau de niveau ${s.niveau}.</p><div class="dbts">${s.acquis ? `<span class="dtag">acquis</span>${domUiBtn('terre', 'sav-va:' + s.id, 'Voir le territoire', { plus: `data-v="${b}"` })}` : domUiBtn('savoir', 'savoir:' + s.id, domUi.savoir === s.id ? `Confirmer : dépenser ${fr(s.cout)} Humus` : `Acquérir pour ${fr(s.cout)} Humus`, { cls: s.possible ? 'dbt fort' : 'dbt', non: !s.possible, plus: `data-v="${s.id}"` }) + (domUi.savoir === s.id ? domUiBtn('savoir-non', 'savoir-non', 'Annuler') : '')}</div>${s.refus && !s.acquis ? `<p class="note">${esc(s.refus)}</p>` : ''}${domUiFaits('sav-' + s.id, M.faits, M.sansSource)}</div>`; }).join('')}</div>`;
}

// ---------- bilans ----------
const DOMUI_NOTES = [['plant', 'Plantations'], ['rep', 'Répartition'], ['tenue', 'Tenue dans le temps'], ['faune', 'Faune'], ['epreuve', 'Épreuves']];
function domUiBilan(x) {
  const P = x.piliers, l = (n, v) => `<li><span>${n}</span><b>${v}</b></li>`, pr = Object.keys(x.produits).filter(p => x.produits[p] > .05).map(p => `${DOMT.produits[p].toLowerCase()} ${domUiN(x.produits[p])}`).join(', ');
  return domUiPli('an:' + x.an, `Année ${fr(x.an)} : ${esc(x.etat.etat)}`, `${x.compte ? '' : '<p class="note">Année entamée : elle ne compte pas dans les conditions.</p>'}<ul class="dlignes">${l('État du domaine', `${fr(x.etat.v)} ${esc(x.etat.etat)}`)}${l('Besoins couverts', domUiPart(x.couverture))}${l('Récolte', domUiN(x.recolte) + ' Vivres')}${x.perdu > .05 ? l('Perdu, grenier plein', domUiN(x.perdu) + ' Vivres') : ''}${pr ? l('Produits', pr) : ''}${DOM_PILIERS.slice(0, 4).map(k => l(DOMT.piliers[k].nom, `${fr(P[k])} ${domNomEtat(P[k])}`)).join('')}</ul>`);
}
// Les milieux que le hameau garde ouverts et où rien n'a été planté dans ce cycle : leur note sera basse.
const domUiNonPlantes = () => { const g = domMilieuxGardes(); return g.filter(b => !agrAchats(b).some(n => n > 0)); };
function domUiAvertNotes() { const L = domUiNonPlantes(); return `Un milieu gardé ouvert mais pas replanté est noté bas : sa mémoire baisse.${L.length ? ` En ce moment, rien n’est planté ici : ${L.map(bName).join(', ')}.` : ''}`; }
function domUiVueBilans() {
  const F = domFertiliteDetail(), B = domBilans(), N = domNotes().filter(x => x.ouvert || x.memoire != null), large = domUiComplet();
  const fert = `${domUiLigneCause('fertilite', 'Fertilité du pays', domUiFois(F.total))}<ul class="dlignes"><li><span>Humus d’un Renouveau fait maintenant</span><b class="dn">${fr(F.humus)}</b></li><li><span>Le même, sans hameau</span><b class="dn">${fr(F.sans)}</b></li></ul><p class="note">${F.lisse == null ? 'L’état du domaine compte après une première année complète.' : `État retenu, moyenne des deux dernières années complètes : ${fr(F.lisse)} sur 100.`} La Fertilité ne descend jamais sous 1.</p>`;
  const notes = `<p>${esc(domUiAvertNotes())}</p><p class="note">La mémoire est ce que tes Renouveaux laissent dans chaque milieu. À droite : maintenant, puis après un Renouveau fait tout de suite.</p>${N.map(x => {
    const ap = x.memoireApres, av = x.memoire, s = ap == null || av == null ? 0 : ap - av > .4 ? 1 : ap - av < -.4 ? -1 : 0, d = x.detail;
    return domUiPli('note:' + x.id, `<span>${esc(x.nom)}</span><b class="dn">${av == null ? '–' : fr(av)} → ${ap == null ? '–' : fr(ap)}${domUiFleche(s)}</b>`, d ? `<ul class="dlignes"><li><span>Note du cycle</span><b>${fr(x.note)} sur 100</b></li>${DOMUI_NOTES.map(([k, n]) => `<li><span>${n}</span><b>${fr(d[k])} sur ${AGR.poids[k]}</b></li>`).join('')}</ul>${x.provisoire ? '<p class="note">Mémoire provisoire : la première note réelle peut la remplacer.</p>' : ''}` : `<p>${x.ouvert ? 'Pas encore noté : le milieu vient d’ouvrir dans ce cycle.' : 'Fermé dans ce cycle : sa mémoire est gardée telle quelle.'}</p>`, false, 'dnote');
  }).join('')}`;
  const ans = B.length ? B.map(domUiBilan).join('') : '<p class="note">Le premier bilan arrive à la fin de l’année du domaine, en hiver.</p>';
  return `<div class="dcols"><div>${domUiSec('Fertilité', fert)}${large ? domUiSec('Années passées', ans) : domUiPli('annees', 'Années passées', ans, false)}</div><div>${large ? domUiSec('Bilan écologique des milieux', notes) : domUiPli('notes', 'Bilan écologique des milieux', notes, false)}</div></div>`;
}
