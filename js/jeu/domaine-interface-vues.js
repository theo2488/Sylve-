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
// Les parts cultivées d'un milieu : « 1 part cultivée », « 3 parts cultivées ». Une part vaut un cinquième du milieu.
const domUiParts = n => `${domUiN(n)} part${n >= 2 ? 's' : ''} cultivée${n >= 2 ? 's' : ''}`;
// La mémoire d'un milieu et la note d'un cycle se disent en mots : le seul nombre sur 100 montré pour un milieu est son état.
const domUiHeritage = v => v == null ? 'pas encore noté' : domNomEtat(v);
const DOMUI_QUAND = ['au printemps', 'en été', 'en automne', 'en hiver'];
// Bras : la ou les saisons où il en manque le plus, ou '' s'il y en a assez.
function domUiQuand(par) { const m = Math.max(...par), L = DOMUI_QUAND.filter((x, k) => par[k] > m - .05); return L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0]; }
function domUiManqueBras(par, dispo) { const n = Math.max(...par) - dispo; return n > .05 ? `Il manque ${domUiN(n)} bras ${domUiQuand(par)} : ta récolte sera plus faible. Retire une part cultivée, ou choisis une méthode qui demande moins de bras.` : ''; }
// La nourriture du hameau, en une phrase qui ne se contredit pas : la récolte, puis la réserve.
function domUiNourriture(rec, bes, viv) {
  if (rec >= bes * .98) return 'La récolte couvre les besoins.'; if (!(viv > .05)) return 'La récolte ne couvre pas les besoins, et la réserve est vide.';
  const a = viv / (bes - rec); return `La réserve comble le manque, encore ${a >= 1 ? domUiAns(a) : a >= .25 ? domUiS(Math.round(a * 4), 'saison') : 'moins d’une saison'}${a >= .25 ? ' environ' : ''}.`;
}
const domUiAns = a => `${fr(Math.round(a))} an${Math.round(a) >= 2 ? 's' : ''}`;
// Besoins couverts dans un bilan : « à 100 %, en puisant dans le grenier ».
const domUiCouverts = x => domUiPart(x.couverture) + (x.grenier ? ', en puisant dans le grenier' : '');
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
const DOMUI_PREUVE = { etude: 'une étude', synthese: 'plusieurs études ou une statistique', source: 'un document de référence' };
// Le surplus : dit ce qu'une grosse récolte représenterait, et que le jeu ne s'en sert pas encore.
function domUiSurplus(perdu, recolte, niv) {
  const n = Math.floor(recolte / DOMX.hameau[niv].vivres); return perdu > .3 * recolte && n > 1 ? `<p class="note">Cette récolte nourrirait environ ${fr(n)} hameaux comme celui-ci. Dans cette version, le surplus ne se vend pas et ne se partage pas.</p>` : '';
}
function domUiFaits(cle, L, jeu) {
  const F = (L || []).filter(x => x && x.t && x.src && /^https?:\/\//.test(x.lien || '')); let h = '';
  if (F.length) h += domUiPli('faits:' + cle, `Repères réels et sources (${F.length})`, `<ul class="dfaits">${F.map((x, i) => `<li>${esc(x.t)} <a href="${esc(x.lien)}" target="_blank" rel="noopener" data-f="lien:${esc(cle)}:${i}">${esc(x.src)}<span class="sr"> (nouvel onglet)</span></a>${DOMUI_PREUVE[x.preuve] ? ' · ' + DOMUI_PREUVE[x.preuve] : ''}</li>`).join('')}</ul>`);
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
  if (c.unite === 'facteur') return cle === 'fertilite' ? '+' + fr(c.v, 2) : /recolte/.test(cle) ? domUiParts(c.v) : domUiFois(c.v);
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
  const a = r.maintenant.avant, s = r.dansUnAn.sans, v = r.dansUnAn.avec, br = x => `${domUiN(x.demande)} sur ${domUiN(x.bras)}`, C = domUiChangements(r);
  const L = [['Récolte, en Vivres par an', domUiN(a.recolte), domUiN(s.recolte), domUiN(v.recolte)], ['Besoins, en Vivres par an', domUiN(a.besoins), domUiN(s.besoins), domUiN(v.besoins)], ['Bras demandés', br(a), br(s), br(v)], ['Grenier, en Vivres', domUiN(a.grenier), domUiN(s.grenier), domUiN(v.grenier)], ['Fertilité du pays', domUiFois(a.fertilite), domUiFois(s.fertilite), domUiFois(v.fertilite)]];
  const li = c => { const g = domGrandeur(c.cle), n = (x, m) => `${fr(x)} <small>${esc(m)}</small>`; return [esc(domUiGrandeurNom(c.cle)), g ? n(g.v, g.etat) : '', n(c.sans, c.etatSans), n(c.avec, c.etatAvec)]; };
  const rang = x => `<tr><th scope="row">${x[0]}</th><td>${x[1]}</td>${large ? `<td>${x[2]}</td>` : ''}<td>${x[3]}</td></tr>`, tete = `<thead><tr><td></td><th scope="col">Maintenant</th>${large ? '<th scope="col">Dans un an, sans changer</th>' : ''}<th scope="col">Dans un an${large ? ', avec' : ''}</th></tr></thead>`;
  return `<div class="dap" id="domAp" role="group" aria-label="Aperçu"><h4>Aperçu : ${esc(domUiEssaiNom(e))}</h4>${domUiPhrases(e, r).map(t => `<p>${esc(t)}</p>`).join('')}${(r.avertit || []).map(x => `<p class="warn">${esc(x.texte)}</p>`).join('')}
    <div class="dbts">${domUiBtn('appliquer', 'appliquer', esc(domUiEssaiBouton(e)), { cls: 'dbt fort', non: foncUiNon(e) })}${domUiBtn('annuler', 'annuler', 'Annuler')}</div>
    ${domUiPli('apercu', 'Voir les chiffres', `<table class="dtab">${tete}<tbody>${L.concat(C.map(li)).map(rang).join('')}</tbody></table><p class="note">Prévision si rien d’autre ne change. ${C.length ? 'Les notes absentes bougent de moins de 5 points.' : 'Aucune note ne bouge de plus de 5 points en un an.'}</p>`)}</div>`;
}
const domUiGrandeurNom = cle => { const q = cle.split('.'); return q[0] === 'domaine' ? DOMT.piliers[q[1]].nom : `${bName(q[0])}, ${DOMT.jauges[q[1]].nom.toLowerCase()}`; };
// Ce qui mérite d'être cité : un changement de mot, ou plus de 5 points. Les baisses d'état d'abord, puis les états, puis les plus grands écarts.
function domUiChangements(r) {
  const pire = x => DOMUI_RANG[x.etatAvec] - DOMUI_RANG[x.etatSans];
  return r.changements.filter(x => x.etatSans !== x.etatAvec || Math.abs(x.avec - x.sans) > 5).sort((x, y) => (pire(y) > 0) - (pire(x) > 0) || (y.cle === 'domaine.etat') - (x.cle === 'domaine.etat') || (/\.etat$/.test(y.cle) - /\.etat$/.test(x.cle)));
}
// L'aperçu en trois phrases au plus : le sort de l'eau s'il y a des algues, la nourriture, les bras, puis ce qui change le plus.
function domUiPhrases(e, r) {
  const a = r.maintenant.avant, b = r.maintenant.apres, s = r.dansUnAn.sans, v = r.dansUnAn.avec, P = [], C = domUiChangements(r), niv = e.type === 'action' && (e.x === 'monter' || e.x === 'descendre'), dort = e.type === 'action' && e.x === 'dormir', propres = foncUiPhrases(e, r);
  if (propres) return propres;
  if (r.eau) P.push(`Eau de la mare : ${r.eau.apres == null ? 'encore trouble dans un an' : `claire dans ${domUiDuree(r.eau.apres)}`}.`);
  if (niv) {
    P.push(`Besoins : ${domUiN(a.besoins)} Vivres par an avant, ${domUiN(b.besoins)} après${b.grenier < a.grenier - .05 ? `, et ${domUiN(a.grenier - b.grenier)} pris dans le grenier` : ''}.`);
    const juste = v.recolte >= v.besoins * .98; P.push(juste ? `Ta récolte suffira : ${domUiN(v.recolte)} Vivres par an dans un an.` : `Ta récolte ne suffira pas : ${domUiN(v.recolte)} Vivres par an dans un an, il en manquera ${domUiN(v.besoins - v.recolte)}.`);
  } else if (!dort && domUiN(a.recolte) !== domUiN(v.recolte) && Math.abs(v.recolte - s.recolte) > .05) P.push(`Récolte : ${domUiN(a.recolte)} Vivres par an maintenant, ${domUiN(v.recolte)} dans un an, pour ${domUiN(v.besoins)} de besoins.`);
  const m = dort ? '' : domUiManqueBras(b.parSaison, b.bras); if (m) P.push(m);
  if (!niv && Math.abs(b.grenier - a.grenier) > .05) P.push(b.grenier < a.grenier ? `Le grenier passe de ${domUiN(a.grenier)} à ${domUiN(b.grenier)} Vivres.` : `Le grenier gagne ${domUiN(b.grenier - a.grenier)} Vivres.`);
  for (const c of C) P.push(c.etatSans !== c.etatAvec ? `${domUiGrandeurNom(c.cle)} : « ${c.etatAvec} » dans un an, au lieu de « ${c.etatSans} ».` : `${domUiGrandeurNom(c.cle)} : ${fr(Math.abs(c.avec - c.sans))} points ${c.avec > c.sans ? 'gagnés' : 'perdus'} en un an, toujours « ${c.etatAvec} ».`);
  return P.length ? P.slice(0, 3) : ['Aucune note ne bouge de plus de 5 points en un an.'];
}
// Aperçu d'une décision du hameau : sous son bouton en une colonne ; en deux colonnes, il est trop large et passe dessous (domUiVueHameau).
const domUiApercuSi = x => !domUiLarge() && domUi.essai && domUi.essai.type === 'action' && domUi.essai.x === x ? domUiApercu() : '';

// ---------- accueil du hameau ----------
function domUiVueAccueil() {
  const X = DOMX, n = X.gardes[1], notes = domNotes().filter(x => x.ouvert), prov = notes.some(x => G.agr.mem[x.id] && G.agr.mem[x.id].prov === 2), bas = X.etats[2], perte = domUiPart(1 - X.seve[0][1]), ouvre = domRouvre();
  const T = X.terres.filter(b => !X.ouvre[b] && (isOpen(b) || ouvre.includes(b))).map(domUiLe), terres = T.length > 1 ? T.slice(0, -1).join(', ') + ' et ' + T[T.length - 1] : T[0];
  return `<div class="dcarte"><h3>Des gens voudraient s’installer</h3>
    <p>Ils demandent à vivre dans le pays que tu as restauré. Tant que tu ne les accueilles pas, le jeu continue comme avant.</p>
    <ul class="dpuces">
    <li>${ouvre.length ? `Ils rouvrent ${ouvre.map(domUiLe).join(' et ')} avec toi, tout de suite et sans chantier.` : `Tu cultives ${terres} pour nourrir le hameau.`}</li>${ouvre.length ? `<li>Tu cultives ensuite ${terres} pour les nourrir.</li>` : ''}
    <li>À partir de ton prochain Renouveau, ${n} milieux resteront ouverts d’un cycle à l’autre.</li>
    <li>${G.mode === 'paisible' ? 'En mode Paisible, aucun milieu ne produit moins qu’avant.' : `Un milieu en mauvais état produit moins de sève, ${perte} de moins au plus. Le jeu te prévient avant.`}</li></ul>
    ${domUiPli('accueil-tout', 'Tout ce qui change', `<ul class="dpuces">
    <li>La saison ne repart plus du printemps à chaque Renouveau : le domaine a son propre temps. Une année dure ${fr(AGR.an / 60)} min de jeu.</li>
    <li>Les milieux gardés sont les premiers à s’ouvrir, s’ils sont ouverts au moment du Renouveau. Rien n’est gardé des cycles d’avant.</li>
    <li>L’état du pays compte dans l’Humus de chaque Renouveau, jamais moins qu’aujourd’hui, et dans la sève de chaque milieu. Un milieu est en mauvais état sous ${bas} sur 100.</li>
    <li>Tes plantes, les rencontres, l’arbre des savoirs et les objectifs ne changent pas. L’accueil ne modifie pas ta sève ni ton Humus${ouvre.length ? ' ; les plantes des milieux rouverts produisent aussitôt' : ''}.</li>
    <li>Tu peux mettre le domaine en sommeil quand tu veux.</li></ul>`)}
    ${prov ? '<p class="note">Ton bilan est provisoire : le jeu n’avait pas gardé trace de tes plantations. Il sera refait à ton prochain Renouveau d’au moins 30 minutes, et retenu s’il est meilleur.</p>' : ''}
    ${domUiPli('heritage', 'L’état dans lequel ils trouveront le pays', `<p class="note">Ce que tes Renouveaux ont laissé dans chaque milieu.</p><ul class="dlignes">${notes.map(x => `<li><span>${esc(x.nom)}</span><b>${domUiHeritage(x.memoire)}${x.memoire != null && x.provisoire ? ', provisoire' : ''}</b></li>`).join('')}</ul>`)}
    ${domUiLarge() ? '' : '<p class="note">Sur cet écran, tu suivras le domaine en mode simple. La gestion complète reste accessible ici ; elle est plus confortable sur un écran large. Un compte gratuit permet de retrouver ta partie sur un autre appareil.</p>'}
    <div class="dbts">${domUiBtn('accueillir', 'accueillir', 'Accueillir le hameau', { cls: 'dbt fort' })}${domUiBtn('plustard', 'plustard', 'Plus tard')}</div></div>`;
}

// ---------- prochaine étape ----------
// Une seule chose à faire, en tête du Suivi. Elle commence par le premier pas : choisir comment cultiver la friche. Rend { titre, t, bouton } ou null en sommeil.
function domUiProchaine(R) {
  if (R.sommeil !== 'non') return null;
  const T = G.agr.dom.terres, K = foncOn() && foncChantier() ? null : domConditions(), cul = DOMX.terres.filter(b => isOpen(b) && T[b].cr > 0), libre = DOMX.terres.find(b => isOpen(b) && !T[b].cr && !(DOMX.ouvre[b] > R.niveau)), cond = id => K && K.conditions.find(c => c.id === id && !c.ok), nomDe = domUiLe;
  const va = (t, a, v, texte, titre) => ({ titre: titre || 'Prochaine étape', t, a, v, texte });
  if (!cul.length) return va('Choisis comment cultiver la friche. Rien ne s’applique avant que tu confirmes.', 'cultiver', 'friche', 'Choisir pour la friche', 'Premier pas');
  const bras = domUiManqueBras(R.bras.parSaison, R.bras.dispo), manque = R.recolte < R.besoins * .98, ans = manque ? R.vivres / (R.besoins - R.recolte) : 99;
  if (manque && ans < 2) {
    if (bras) return va(bras, 'tab', 'terres', 'Voir les terres');
    const p = domPropositions('greniers')[0], b = p ? p.b : libre || cul[0];
    return va(`Couvre les besoins du hameau : ta récolte donne ${domUiN(R.recolte)} Vivres par an, il en faut ${domUiN(R.besoins)}. ${domUiNourriture(R.recolte, R.besoins, R.vivres)}`, p || !libre ? 'terre' : 'cultiver', b, p ? `${bName(b)} : cultiver une part de plus` : `Voir ${nomDe(b)}`);
  }
  if (K && K.pret) return va(`Le hameau peut grandir : tout est prêt pour le niveau ${K.niveau}, « ${K.nom} ».`, 'tab', 'hameau', 'Accueillir de nouveaux foyers');
  if (libre && (cond('terres') || R.variete.a < R.variete.faut)) return va(`Cultive ${cul.length > 1 ? 'un autre' : 'un deuxième'} territoire : ${nomDe(libre)}. ${R.variete.a < R.variete.faut ? 'Le hameau demande un produit de plus.' : 'Le hameau pourra ensuite grandir.'}`, 'cultiver', libre, `Choisir pour ${nomDe(libre)}`);
  const m = R.situations.includes('algues') && domAlguesEtat() === 'charge' && domPropositions('algues')[0]; if (m) return va(`La mare reçoit trop de phosphore. Le plus simple : une part cultivée de moins, ${['friche', 'prairie'].includes(m.b) ? 'sur' : 'dans'} ${nomDe(m.b)}.`, 'terre', m.b, `Voir ${nomDe(m.b)}`);
  const S = domSavoirs().find(x => x.possible); if (S) return va(`Tu as assez d’Humus pour le savoir « ${S.nom} ».`, 'tab', 'savoirs', 'Voir les savoirs');
  if (manque) return va(`Ta récolte ne couvre pas les besoins. ${domUiNourriture(R.recolte, R.besoins, R.vivres)}`, 'tab', 'terres', 'Voir les terres');
  if (cond('reserve')) { const c = cond('reserve'), n = c.faut - c.a, g = R.recolte - R.besoins; return va(`Mets encore ${domUiN(n)} Vivres de côté pour accueillir de nouveaux foyers.${g > .5 ? ` À ce rythme : ${n / g < 1 ? 'moins d’un an' : domUiAns(n / g) + ' environ'}.` : ' Pour cela, récolte plus que les besoins.'}`, 'tab', g > .5 ? 'hameau' : 'terres', g > .5 ? 'Voir les conditions' : 'Voir les terres'); }
  if (cond('annees')) { const n = Math.max(1, cond('annees').faut - cond('annees').a); return va(`Couvre les besoins encore ${n > 1 ? n + ' années' : 'une année'} : le hameau pourra grandir.${cond('annees').actif ? ` Une année compte après ${cond('annees').actif / 60} min de jeu.` : ''}`, 'tab', 'hameau', 'Voir les conditions'); }
  if (cond('etat')) return va(`Le hameau grandira quand l’état du domaine sera à ${fr(cond('etat').faut)} au moins, en moyenne sur deux années : il est à ${fr(cond('etat').a)}. Ce qui le retient : ${domUiPlusBas(R)}.`, 'tab', 'suivi', 'Voir les quatre piliers');
  if (canRenew()) return va(domUiRenouvTexte(), 'renouveau', '', 'Voir le Renouveau');
  return va(domUi.attention.length || R.situations.length ? 'Regarde ce qui demande ton attention, juste dessous.' : 'Rien ne demande ton attention.', '', '', '');
}
// « la friche », « le marais », « le bocage ».
const domUiLe = b => (MILIEU_GENRE[b] === 'f' ? 'la ' : 'le ') + bName(b).split(' ')[0].toLowerCase();
const domUiRenouvTexte = () => domMilieuxGardes().length ? `Tu peux faire un Renouveau, avec ${fr(humusGain())} Humus de plus. Tes plantations s’effacent ; les milieux gardés restent ouverts.` : `Tu peux faire un Renouveau. Tu repars de la friche, avec ${fr(humusGain())} Humus de plus.`;
function domUiVueProchaine(R) {
  const x = domUiProchaine(R); if (!x) return ''; const re = x.a !== 'renouveau' && x.titre !== 'Premier pas' && canRenew();
  return `<div class="dguide" role="group" aria-label="${x.titre}"><small>${x.titre}</small><p>${esc(x.t)}</p>${x.a ? `<div class="dbts">${domUiBtn(x.a, 'suite', esc(x.texte), { plus: `data-v="${x.v}"` })}</div>` : ''}${re ? `<p class="dplus">${esc(domUiRenouvTexte())} ${domUiBtn('renouveau', 'suite-renouveau', 'Voir le Renouveau', { cls: 'dlien' })}</p>` : ''}</div>`;
}
// Ce que disaient les cartes des premiers pas : à lire quand on veut, au pied du Suivi.
const domUiAide = () => domUiPli('aide', 'Comment marche le domaine', '<ul class="dpuces"><li>Le hameau a deux besoins : assez de Vivres sur l’année, et assez de produits différents. Récolter plus ne fait pas monter l’état du domaine.</li><li>Chaque grandeur s’ouvre : touche-la pour voir d’où elle vient. Ce qui se passe à la friche peut arriver jusqu’à la mare par l’eau.</li><li>Rien ne presse. Pendant ton absence, aucun milieu ne descend d’un état. Le domaine peut dormir aussi longtemps que tu veux : la sève et l’Humus redeviennent ceux d’avant l’accueil.</li></ul>' + domUiBtn('guide', 'guide', 'Lire le guide du hameau'));

// ---------- suivi : état, alertes, situations ----------
function domUiPuces(R) {
  const e = domGrandeur('domaine.etat'), p = (tab, f, nom, v, t) => `<button type="button" class="dpuce" data-a="tab" data-v="${tab}" data-f="puce:${f}"><span>${nom}</span><b class="dn"${f === 'vivres' ? ' data-vif="vivres"' : ''}>${v}</b><small>${t}</small></button>`;
  const ete = R.bras.demande > R.bras.dispo + .05, quand = domUiQuand(R.bras.parSaison);
  return `<div class="dpuces4">${p('hameau', 'vivres', 'Vivres au grenier', domUiN(R.vivres), domUiNourriture(R.recolte, R.besoins, R.vivres))}${p('hameau', 'bras', 'Bras demandés', `${domUiN(R.bras.demande)} sur ${domUiN(R.bras.dispo)}`, ete ? `Il en manque ${quand}.` : 'Il y en a assez.')}${p('suivi', 'etat', 'État du domaine', `${fr(e.v)} ${esc(e.etat)}${domUiFleche(e.sens)}`, `Le plus bas : ${esc(domUiPlusBas(R))}`)}${domUiComplet() ? p('bilans', 'fertilite', 'Fertilité du pays', domUiFois(R.fertilite), 'Multiplie l’Humus d’un Renouveau.') : ''}</div>`;
}
const domUiPlusBas = R => R.piliers[['soutien', 'appro', 'regulation', 'culturel'].reduce((m, k) => R.piliers[k].v < R.piliers[m].v ? k : m, 'soutien')].nom;
// L'annonce d'un milieu qui produit moins de sève, ou qui va le faire. a : une entrée de domUi.attention.
function domUiAlerteTexte(a) {
  const pl = domUiPart(1 - DOMX.seve[0][1]);
  return a.maintenant ? `Son état est à ${fr(a.v)} : sous ${DOMX.etats[2]}, sa sève baisse. Elle est multipliée par ${fr(a.facteur, 2)} en ce moment. Note la plus basse : ${a.cause}.`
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
  return `<div class="dsitu"><h4>${esc(s.nom)}</h4>${s.etat ? domUiVueAlgues(s) : `<p>${esc(s.d)}</p><div class="dav" role="img" aria-label="Avancement : ${esc(s.palierNom)}"><span class="bar"><i style="transform:scaleX(${(s.avancement / 100).toFixed(3)})"></i></span><b>${esc(domUiMajuscule(s.palierNom))}</b></div><p class="note">${esc(s.sortie)}</p>`}
    <h5>Tes réponses</h5><ul class="drep">${rep}</ul>${domUiFaits('situ-' + s.id, s.faits)}</div>`;
}
// Les algues ont deux états tant que l'eau n'est pas claire ; ensuite la situation se ferme. Le délai est celui de la prévision du jeu (trois ans au plus).
function domUiVueAlgues(s) {
  const agir = s.approches.some(a => a.id !== 'rien' && a.possible), d = s.etat === 'guerison' && !agir ? 'La mare reçoit moins. L’eau n’est pas encore claire : laisse-lui du temps.' : s.d;
  return `<p><span class="dtag">${esc(domUiMajuscule(s.palierNom))}</span></p><p>${esc(d)}</p><p><b>Si rien ne change : ${s.dansClaire == null ? 'encore trouble dans trois ans' : s.dansClaire > AGR.an ? `encore trouble dans un an, claire dans ${domUiDuree(s.dansClaire)}` : `claire dans ${domUiDuree(s.dansClaire)}`}.</b></p>`;
}
function domUiVueSituations() { return domSituations().map(domUiVueSituation).join(''); }
function domUiVueAbsence() {
  const A = domUi.absence; if (!A) return ''; const L = A.annees, ev = [...new Set(A.evenements.map(domUiEvtTexte).filter(Boolean))];
  return `<div class="dcarte dabs"><h3>Pendant ton absence</h3><p>${L.length ? L.length > 1 ? L.length + ' années se sont terminées.' : 'Une année s’est terminée.' : 'Le domaine a continué sans toi.'} Aucun milieu n’est descendu d’un état, et aucune situation n’a avancé.</p>
    ${L.length ? `<ul class="dlignes">${L.map(x => `<li><span>Année ${fr(x.an)} : ${esc(x.etat.etat)}, besoins couverts à ${domUiCouverts(x)}</span><b class="dn">${domUiN(x.recolte)} Vivres</b></li>`).join('')}</ul>` : ''}${ev.length ? `<ul class="dpuces">${ev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <div class="dbts">${domUiBtn('absence', 'absence', 'Compris')}${L.length ? domUiBtn('tab', 'absence-bilans', 'Voir les bilans', { plus: 'data-v="bilans"' }) : ''}</div></div>`;
}
function domUiSommeilTexte(s) {
  return { bientot: 'Le domaine s’endormira à la fin de l’année. Jusque-là, tout continue.', oui: 'Le domaine dort. La sève et l’Humus sont ceux d’avant l’accueil.', reveil: 'Le domaine se réveille à la prochaine saison.' }[s] || '';
}
function domUiVueSuivi(R) {
  const large = domUiComplet(), si = R.sommeil === 'non' || R.sommeil === 'bientot' ? domUiVueSituations() : R.situations.length ? `<p class="dcalme">En pause pendant le sommeil : ${R.situations.map(x => esc(DOMT.situations[x].nom.toLowerCase())).join(', ')}.</p>` : '', al = domUiVueAlertes(), pil = DOM_PILIERS.slice(0, 4).map(k => domUiGrandeur(domGrandeur('domaine.' + k), { court: !large })).join('');
  const J = domUi.journal.length ? domUiPli('journal', 'Ce qui s’est passé', `<ul class="dpuces">${domUi.journal.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`) : '';
  return `${domUiVueAbsence()}${foncUiFaim()}${domUiVueProchaine(R)}${R.sommeil === 'non' ? '' : `<p class="dcalme">${domUiSommeilTexte(R.sommeil)}</p>`}${al}${domUiPuces(R)}${si}<div class="dcols"><div>${large ? J + domUiAide() : ''}</div><div>${large ? domUiSec('Les quatre piliers', `<p class="note">L’état du domaine est le plus bas des quatre.</p>${pil}`) : domUiPli('piliers', 'Les quatre piliers', pil)}${large ? '' : J + domUiAide()}</div></div>`;
}

// ---------- hameau ----------
// Le jeton : le total, puis les conditions de l'année qui court.
function domUiJeton() {
  const J = domJetonEtat(), rate = J.conditions.some(c => !c.ok && c.fixe) || J.neuve;
  return `<p><b>${jetonsTxt(J.total)}</b>. Un jeton se gagne à la fin de chaque année qui tient ces cinq conditions. Le total s’affiche au classement.</p>${J.dort ? '<p class="note">Le domaine dort : aucun jeton ne se gagne.</p>' : `<ul class="dcond">${J.conditions.map(c => `<li class="${c.ok ? 'ok' : ''}"><i aria-hidden="true">${c.ok ? '✓' : ''}</i><span>${esc(c.texte)}<small>${c.ok ? 'Tenu jusqu’ici.' : 'Pas tenu.'}${c.detail ? ' ' + esc(c.detail) : ''}</small></span></li>`).join('')}</ul>${rate ? `<p class="note">${J.neuve ? 'Cette année avait commencé avant l’arrivée des jetons.' : J.doux ? `Pas de jeton au classement cette année. Si tout le reste est tenu, l’année en donne ${fr(J.doux, 1)} à dépenser.` : 'Pas de jeton cette année.'} La prochaine année repart de zéro.</p>` : ''}`}`;
}
function domUiVueHameau(R) {
  const large = domUiComplet(), K = domConditions(), S = SEASONS.map((s, i) => ({ nom: s.nom, d: R.bras.parSaison[i], m: R.bras.parSaison[i] > R.bras.dispo + .01 })), dort = R.sommeil !== 'non';
  const besoins = `<ul class="dlignes"><li><span>Récolte sur besoins, par an</span><b class="dn">${domUiN(R.recolte)} sur ${domUiN(R.besoins)} Vivres</b></li><li><span>Grenier</span><b class="dn"><span data-vif="vivres">${domUiN(R.vivres)}</span> sur ${domUiN(R.plafond)}</b></li><li><span>Produits différents</span><b class="dn">${R.variete.a} sur ${R.variete.faut}</b></li></ul>
    <p>${domUiNourriture(R.recolte, R.besoins, R.vivres)}</p><p class="note">${Object.keys(R.produits).length ? 'En ce moment : ' + Object.keys(R.produits).map(p => `${domProduit(p).toLowerCase()} ${domUiN(R.produits[p])}`).join(', ') + '. ' : ''}${R.perduAnnee > .05 ? `Grenier plein : ${domUiN(R.perduAnnee)} Vivre${R.perduAnnee >= 2 ? 's' : ''} perdu${R.perduAnnee >= 2 ? 's' : ''} cette année. ` : ''}La vitalité du hameau, qui fait compter les bonus, est à ${domUiPart(R.vitalite)}.</p>${domUiSurplus(R.perduAnnee, R.recolte * R.part, R.niveau)}`;
  const manque = domUiManqueBras(R.bras.parSaison, R.bras.dispo), bras = `${manque ? `<p>${manque}</p>` : ''}<p class="note">${domUiN(R.bras.dispo)} bras disponibles à chaque saison.</p><ul class="dlignes">${S.slice().sort((a, b) => b.m - a.m).map(s => `<li><span>${s.nom}</span><b class="dn">${domUiS(s.d, 'demandé')}${s.m ? ', il en manque' : ''}</b></li>`).join('')}</ul>`;
  let suite = '<p class="note">C’est le niveau le plus haut de cette version.</p>';
  const chantier = foncUiChantier(); if (chantier) suite = chantier; else if (K) suite = `<ul class="dcond">${K.conditions.map(c => `<li class="${c.ok ? 'ok' : ''}"><i aria-hidden="true">${c.ok ? '✓' : ''}</i><span>${esc(c.texte)}<small>${c.ok ? 'C’est fait.' : c.id === 'reserve' ? `Il manque ${domUiN(c.faut - c.a)} Vivres.` : `${c.faut > 1 || c.id !== 'annees' ? domUiN(c.a) + ' pour l’instant. ' : ''}${esc(c.detail || '')}`}</small></span></li>`).join('')}</ul>
    <p class="note">Il apporterait ${fr(K.apporte.bras - DOMX.hameau[R.niveau].bras)} bras de plus${K.apporte.garde ? ` et garderait ouvert un milieu de plus au Renouveau (${esc(bName(K.apporte.garde))})` : ''}. Il demanderait ${fr(K.apporte.besoins)} Vivres par an et ${K.apporte.variete} produits différents.${K.apporte.ouvre.length ? ` Nouvelles terres à travailler : ${K.apporte.ouvre.map(b => esc(domUiLe(b))).join(', ')}.` : ''}</p>
    <div class="dbts">${domUiBtn('decider', 'dec:monter', 'Accueillir de nouveaux foyers', { cls: K.pret ? 'dbt fort' : 'dbt', non: !K.pret, plus: 'data-v="monter"' })}</div>${domUiApercuSi('monter')}`;
  const moins = R.niveau > 1 ? domUiPli('moins', 'Laisser partir des foyers', `<p>Le hameau revient au niveau ${R.niveau - 1} : moins de besoins, moins de bras. Rien d’autre n’est perdu.</p><div class="dbts">${domUiBtn('decider', 'dec:descendre', 'Voir l’aperçu', { plus: 'data-v="descendre"' })}</div>${domUiApercuSi('descendre')}`) : '';
  const som = R.sommeil === 'non' ? `<p>Le domaine s’endort à la fin de l’année : les terres se reposent, et la sève, l’Humus et les milieux gardés redeviennent ceux d’avant l’accueil. Tu peux réveiller le domaine quand tu veux, à la saison suivante.</p><div class="dbts">${domUiBtn('decider', 'dec:dormir', 'Mettre le domaine en sommeil', { plus: 'data-v="dormir"' })}</div>${domUiApercuSi('dormir')}`
    : `<p>${domUiSommeilTexte(R.sommeil)}</p>${R.sommeil === 'reveil' ? '' : `<div class="dbts">${domUiBtn('decider', 'dec:reveiller', R.sommeil === 'bientot' ? 'Annuler la mise en sommeil' : 'Réveiller le domaine', { cls: 'dbt fort', plus: 'data-v="reveiller"' })}</div>${domUiApercuSi('reveiller')}`}`;
  return `<h3 class="dniv">${esc(R.nom)} <small>niveau <span class="dn">${R.niveau}</span> sur ${R.niveauMax}</small></h3>${nivSection(R)}<div class="dcols"><div>${domUiSec('Vivres et produits', besoins)}${large ? domUiSec('Bras', bras) : domUiPli('bras', R.bras.demande > R.bras.dispo + .01 ? 'Bras : il en manque' : 'Bras : il y en a assez', bras)}</div><div>${domUiSec(K ? `Vers le niveau ${K.niveau} : ${esc(K.nom)}` : 'Niveau suivant', suite)}${foncUiFaim()}${R.niveau >= DOMX.jeton.niveau ? domUiSec('Jetons du hameau', domUiJeton()) : domUiPli('jetons', 'Jetons du hameau', domUiJeton())}${moins}${dort ? domUiSec('Sommeil du domaine', som) : domUiPli('sommeil', 'Mettre en sommeil', som)}
    ${domUiPli('gardes', 'Milieux gardés au Renouveau', `<p>${R.sommeil === 'oui' ? 'Aucun tant que le domaine dort.' : `Le hameau garde ouverts, s’ils le sont : ${R.gardes.map(b => esc(bName(b))).join(', ')}.`}</p>`)}</div></div>${domUiLarge() ? domUiApercu() : ''}${enqLien()}`;
}

// ---------- territoires ----------
function domUiUsage(b) {
  const t = G.agr.dom.terres[b]; if (!t) return isOpen(b) ? 'Non cultivé' : 'Pas encore ouvert dans ce cycle';
  if (!isOpen(b)) return 'Pas encore ouvert dans ce cycle'; if (G.agr.dom.dort > 1) return 'Au repos pendant le sommeil';
  if (DOMX.ouvre[b] > G.agr.dom.niv) return `À partir du niveau ${DOMX.ouvre[b]} du hameau`;
  const p = []; if (t.met && t.cr) p.push(`${DOMT.methodes[t.met].nom}, ${domUiParts(t.cr)}`); if (t.ja) p.push(`jachère, ${domUiS(t.ja, 'part')}`); return p.length ? p.join(' ; ') : 'Au repos';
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
  // version 2 : en mode suivi, six grandeurs au plus, celles qui comptent ici (domLecture) ; la gestion complète les montre toutes
  const vues = large || DOMX.version < 2 ? J : m.lecture.filter(k => k !== 'etat' && m.jauges[k]).map(k => m.jauges[k]);
  const det = vues.map(g => domUiGrandeur(g, { court: !large })).join('') + domUiLigneCause('seve.' + b, 'Sève de ce milieu', domUiFois(m.facteurSeve));
  const etat = domUiPli('jauges', `<span>État du milieu</span><b class="dn">${fr(m.etat.v)} ${esc(m.etat.etat)}${domUiFleche(m.etat.sens)}</b>`, `<p>Note la plus basse : ${esc(bas.nom)}, ${esc(bas.etat)}.</p>` + domUiGrandeur(m.etat, { court: !large }) + `<div class="djauges">${det}</div>`, !m.travaille, 'dnote');
  const mem = domUiPli('memoire', 'Ce que tes Renouveaux ont laissé', `<p>Héritage de ce milieu : ${domUiHeritage(m.memoire)}${m.memoire != null && m.provisoire ? ', provisoire' : ''}. Il fixe le niveau de départ de son sol, de sa petite faune utile et de son eau.</p>`);
  const usage = m.verrou ? `<p>${esc(m.verrou.texte)} D’ici là, ce milieu vit sans toi, et reçoit ce qui vient des territoires voisins.</p>` : m.travaille ? domUiVuePropre(m) + domUiVueReglage(m) + domUiVueAmenagements(m) : '<p class="note">Ce milieu ne se cultive pas dans cette version. Il reçoit ce qui vient des territoires voisins, par l’eau et par l’air.</p>';
  return `<h3 class="dniv">${esc(m.nom)}</h3>${al.length ? `<div class="dalerte"><p>${esc(domUiAlerteTexte(al[0]))}</p></div>` : ''}${usage}${etat}${mem}${m.travaille ? domUiFaits('sauvage', DOMT.sauvage.faits, DOMT.sauvage.d) : ''}`;
}
// Ce qui est propre à un milieu, en version 2 : la tourbe ancienne, les digues.
function domUiVuePropre(m) {
  const t = m.tourbe, n = m.endigues;
  return (t ? `<ul class="dlignes"><li><span>${esc(t.nom)}</span><b class="dn">${domUiPart(t.reste / 100)}</b></li></ul><p class="note">Elle ne revient jamais.${t.parAn > .05 ? ` Au réglage présent, il en part ${domUiN(t.parAn)}\u00a0% par an : plus rien dans ${domUiAns(t.annees)} environ.` : ' Rien n’en part en ce moment.'}</p>` : '')
    + (n ? `<p class="note">${n > 1 ? `${n} parts sont endiguées` : 'Une part est endiguée'} : seul le polder s’y cultive, jusqu’au recul de la digue.</p>` : '');
}
// Le réglage en cours d'essai s'il porte sur ce territoire, sinon celui qui est en place.
const domUiReglage = b => { const e = domUi.essai, t = G.agr.dom.terres[b]; return e && e.type === 'regler' && e.b === b ? e : { methode: t.met || null, crans: t.cr, jachere: t.ja || 0 }; };
function domUiPas(cle, nom, v, max, non, dit) {
  return `<div class="dpas" role="group" aria-label="${esc(nom)}"><span>${nom}<small>${dit}</small></span>${domUiBtn('moins', cle + ':moins', '−', { cls: 'dpm', non: v <= 0, plus: `data-v="${cle}" aria-label="${esc(nom)} : une part de moins"` })}<b class="dn">${v} <small>sur ${max}</small></b>${domUiBtn('plus', cle + ':plus', '+', { cls: 'dpm', non, plus: `data-v="${cle}" aria-label="${esc(nom)} : une part de plus"` })}</div>`;
}
function domUiMethode(x, r) {
  const act = r.methode === x.id, S = x.savoir && DOMT.savoirs[x.savoir];
  return `<button type="button" class="dmeth" data-a="methode" data-v="${x.id}" data-f="methode:${x.id}" aria-pressed="${act}"${x.ouverte ? '' : ' aria-disabled="true"'}><span class="dfam">${esc(x.familleNom)}${x.active ? ' · en place' : ''}</span><b>${esc(x.nom)}</b><small>${esc(x.d)}</small><small>${esc(domProduit(x.produit))}${x.terroir ? ' de terroir' : ''} · ${domUiN(x.bras)} bras par part cultivée</small>${x.ouverte ? '' : `<small>Demande le savoir « ${esc(S.nom)} » (rubrique Savoirs).</small>`}</button>`;
}
function domUiVueReglage(m) {
  const b = m.id, r = domUiReglage(b), large = domUiComplet(), struct = large || domUi.structure === b, T = DOMT.methodes[r.methode], M = m.methodes.find(x => x.id === r.methode), max = Math.max(0, M ? M.cransMax : m.cransMax), plein = r.crans + r.jachere >= max, E = domUi.essai && domUi.essai.type === 'regler' && domUi.essai.b === b;
  const cartes = `<div class="dmeths">${m.methodes.map(x => domUiMethode(x, r)).join('')}<button type="button" class="dmeth" data-a="methode" data-v="" data-f="methode:" aria-pressed="${!r.methode}"><span class="dfam">Sans culture${m.methode ? '' : ' · en place'}</span><b>Laisser au repos</b><small>Rien n’est cultivé ici.${m.jacherePossible ? ' La jachère se règle à part.' : ''}</small></button></div>`;
  const pas = (r.methode ? domUiPas('crans', 'Parts cultivées', r.crans, max, plein, 'une part = un cinquième du milieu') : '') + (m.jacherePossible ? domUiPas('jachere', 'Jachère', r.jachere, max, plein, 'terre laissée sans récolte') : '');
  const manque = !E && m.crans && m.travailles < m.crans - .05 ? `<p class="note">Faute de bras, ${domUiS(m.travailles, 'part')} sur ${m.crans} ${m.travailles >= 2 ? 'sont travaillées' : 'est travaillée'} en moyenne.</p>` : '';
  const rec = m.rendement ? domUiLigneCause(b + '.recolte', `Récolte : ${esc(m.rendement.produit.toLowerCase())}`, `${domUiN(m.rendement.an)} Vivres par an`) + (m.rendement.algues ? '<p class="note">Les algues divisent cette récolte par deux.</p>' : '') + (m.rendement.pertes ? `<p class="note">Le loup prend ${domUiPart(m.rendement.pertes)} de cette récolte.</p>` : '') : '';
  const fam = M ? `<p class="note"><b>${esc(M.familleNom)}.</b> ${esc(DOMT.familles[M.famille].d)}</p>` : '';
  const corps = `${m.repos ? '<p class="note">Les terres se reposent pendant le sommeil du domaine. Un réglage fait maintenant servira au réveil.</p>' : ''}${struct ? cartes : `<p><b>${M ? esc(M.nom) : 'Au repos'}</b>${M ? ` <span class="dfam">${esc(M.familleNom)}</span>` : ''}<br>${M ? esc(T.d) : 'Rien n’est cultivé ici.'}</p><div class="dbts">${domUiBtn('structure', 'structure', M ? 'Changer ce que tu cultives' : 'Choisir ce que tu cultives', { plus: `data-v="${b}"` })}</div>`}
    ${struct ? fam : ''}${pas}${plein && (r.methode || r.jachere) ? `<p class="note">Il n’y a plus de place : ${max < DOMX.crans[b] ? 'une partie est prise par la digue ou les arbres plantés, et ' : ''}un cinquième du milieu${DOMX.crans[b] < 4 ? ' au moins' : ''} reste toujours sauvage.</p>` : ''}${manque}${E ? domUiApercu() : struct ? '<p class="note">Change la méthode ou les parts cultivées pour voir l’aperçu. Rien ne s’applique avant ta confirmation.</p>' : ''}${rec}
    ${M && struct ? domUiFaits(r.methode, T.faits || [], T.sansSource) : ''}${m.jacherePossible && struct ? domUiFaits('jachere', DOMT.jachere.faits) : ''}`;
  return domUiSec('Ce qu’on y fait', corps);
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
  const P = x.piliers, l = (n, v) => `<li><span>${n}</span><b>${v}</b></li>`, pr = Object.keys(x.produits).filter(p => x.produits[p] > .05).map(p => `${domProduit(p).toLowerCase()} ${domUiN(x.produits[p])}`).join(', ');
  return domUiPli('an:' + x.an, `Année ${fr(x.an)} : ${esc(x.etat.etat)}`, `${x.compte ? '' : '<p class="note">Année entamée : elle ne compte pas dans les conditions.</p>'}${x.peuJouee ? '<p class="note">Moins de trente minutes de jeu : cette année ne rapproche pas du niveau suivant, et ne fait rien perdre.</p>' : ''}<ul class="dlignes">${x.jeton ? l('Jeton', 'gagné') : ''}${l('État du domaine', `${fr(x.etat.v)} ${esc(x.etat.etat)}`)}${l('Besoins couverts', domUiCouverts(x))}${l('Récolte', domUiN(x.recolte) + ' Vivres')}${x.perdu > .05 ? l('Perdu, grenier plein', domUiN(x.perdu) + ' Vivres') : ''}${pr ? l('Produits', pr) : ''}${DOM_PILIERS.slice(0, 4).map(k => l(DOMT.piliers[k].nom, `${fr(P[k])} ${domNomEtat(P[k])}`)).join('')}</ul>${domUiSurplus(x.perdu, x.recolte, x.niveau)}`);
}
// Les milieux que le hameau garde ouverts et où rien n'a été planté dans ce cycle : leur note sera basse.
const domUiNonPlantes = () => { const g = domMilieuxGardes(); return g.filter(b => !agrAchats(b).some(n => n > 0)); };
function domUiAvertNotes() { const L = domUiNonPlantes(); return `Un milieu gardé ouvert mais pas replanté est noté bas : son héritage baisse.${L.length ? ` En ce moment, rien n’est planté ici : ${L.map(bName).join(', ')}.` : ''}`; }
function domUiVueBilans() {
  const F = domFertiliteDetail(), B = domBilans(), N = domNotes().filter(x => x.ouvert || x.memoire != null), large = domUiComplet();
  const fert = `${domUiLigneCause('fertilite', 'Fertilité du pays', domUiFois(F.total))}<ul class="dlignes"><li><span>Humus d’un Renouveau fait maintenant</span><b class="dn">${fr(F.humus)}</b></li><li><span>Le même, sans hameau</span><b class="dn">${fr(F.sans)}</b></li></ul><p class="note">${F.lisse == null ? 'L’état du domaine compte après une première année complète.' : `État moyen des deux dernières années : ${fr(F.lisse)} sur 100.`} La Fertilité ne descend jamais sous 1.</p>`;
  const notes = `<p>${esc(domUiAvertNotes())}</p><p class="note">L’héritage est ce que tes Renouveaux laissent dans chaque milieu. À droite : maintenant, puis après un Renouveau fait tout de suite.</p>${N.map(x => {
    const ap = x.memoireApres, av = x.memoire, s = ap == null || av == null ? 0 : ap - av > .4 ? 1 : ap - av < -.4 ? -1 : 0, d = x.detail;
    return domUiPli('note:' + x.id, `<span>${esc(x.nom)}</span><b class="dn">${domUiHeritage(av)}${domUiHeritage(av) === domUiHeritage(ap) ? '' : ' → ' + domUiHeritage(ap)}${domUiFleche(s)}</b>`, d ? `<ul class="dlignes"><li><span>Note du cycle</span><b>${domNomEtat(x.note)}</b></li>${DOMUI_NOTES.map(([k, n]) => `<li><span>${n}</span><b>${domNomEtat(100 * d[k] / AGR.poids[k])}</b></li>`).join('')}</ul>${x.provisoire ? '<p class="note">Héritage provisoire : la première note réelle peut le remplacer.</p>' : ''}` : `<p>${x.ouvert ? 'Pas encore noté : le milieu vient d’ouvrir dans ce cycle.' : 'Fermé dans ce cycle : son héritage est gardé tel quel.'}</p>`, false, 'dnote');
  }).join('')}`;
  const ans = B.length ? B.map(domUiBilan).join('') : '<p class="note">Le premier bilan arrive à la fin de l’année du domaine, en hiver.</p>';
  return `<div class="dcols"><div>${domUiSec('Fertilité', fert)}${large ? domUiSec('Années passées', ans) : domUiPli('annees', 'Années passées', ans, false)}</div><div>${large ? domUiSec('Bilan écologique des milieux', notes) : domUiPli('notes', 'Bilan écologique des milieux', notes, false)}</div></div>`;
}
