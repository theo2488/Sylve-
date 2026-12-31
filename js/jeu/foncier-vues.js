// Sylve, le jeu : foncier, les vues.
// Ce que montrent les trois rubriques du Domaine que le foncier ajoute (Parcelles, Ouvrages, Actions) et la fiche d'une parcelle, la même dans le panneau et à côté du plan.
// Des fonctions qui rendent du HTML, sans rien changer à la partie. Mêmes conventions que domaine-interface-vues.js : data-a (l'action), data-f (le nom du bouton, pour
// lui rendre le focus). Les actions propres au foncier commencent par « f- » ; leurs gestes sont dans foncier-interface.js. Les phrases tirent leurs nombres des règles.
'use strict';

// ---------- petits morceaux ----------
const foncSeve = x => big(x) + ' de sève', foncJ = n => `${fr(n)} jeton${n > 1 ? 's' : ''}`, foncUn = b => ({ friche: 'une friche', prairie: 'une prairie', mare: 'une mare', bocage: 'un bocage', foret: 'une forêt', ripisylve: 'une ripisylve', tourbiere: 'une tourbière', marais: 'un marais', montagne: 'un versant de montagne' })[b];
const FONC_QUAND = ['Au printemps', 'En été', 'En automne', 'En hiver'], FONC_GENRES = [['', 'Tous'], ['economie', 'Économie'], ['ecologie', 'Nature'], ['vie_locale', 'Vie locale']];
const foncListe = L => `<ul class="feff">${L.map(x => `<li class="${x.s > 0 ? 'plus' : x.s < 0 ? 'moins' : ''}"><i aria-hidden="true">${x.s > 0 ? '✓' : x.s < 0 ? '!' : '·'}</i><span>${esc(x.t)}</span></li>`).join('')}</ul>`;
// La bourse : jetons à dépenser, sève mise de côté, et une troisième case propre à la rubrique.
function foncUiBourse(nom, valeur, note) {
  const B = foncBourse(), p = (n, v, t) => `<div class="dpuce"><span>${n}</span><b class="dn">${v}</b><small>${t}</small></div>`;
  return `<div class="dpuces4">${p('Jetons à dépenser', fr(B.exact, B.exact % 1 ? 1 : 0), `${foncJ(B.gagnes)} au classement, qui ne baisse${B.gagnes > 1 ? 'nt' : ''} jamais.`)}${p('Sève mise de côté', big(B.cote), 'Elle passe d’un Renouveau à l’autre.')}${p(nom, valeur, note)}</div>`;
}
// Verser de la sève, peu à peu. prix : l'achat visé, ou null.
function foncUiVerser(cle, ouvert) {
  const s = G.seve, bt = (k, t) => domUiBtn('f-verser', `verser:${cle}:${k}`, `${t} <small>${big(Math.floor(s * k))}</small>`, { non: !(s * k >= 1), plus: `data-v="${k}"` });
  return domUiPli('verser:' + cle, 'Mettre de la sève de côté', `<p>Verse un peu de ta sève quand tu veux. Elle attend tes achats, même après un Renouveau, mais tu ne peux plus planter avec.</p><div class="dbts">${bt(.1, 'Un dixième')}${bt(.5, 'La moitié')}${bt(1, 'Tout')}</div>`, ouvert);
}
// Le prix d'un achat, ce que l'on a, et ce qui manque.
function foncUiPrix(p) {
  const B = foncBourse(), m = foncManque(p), main = Math.min(m.verse, B.main), manque = [m.jetons && foncJ(m.jetons), m.seve && foncSeve(m.seve)].filter(Boolean).join(' et ');
  return `<ul class="dlignes"><li><span>Prix en jetons</span><b class="dn">${foncJ(p.jetons)}</b></li><li><span>Prix en sève</span><b class="dn">${big(p.seve)}</b></li></ul><div class="fjauge" role="img" aria-label="Sève déjà mise de côté : ${fr(Math.floor(m.part * 100))} % du prix"><span class="bar"><i style="transform:scaleX(${m.part.toFixed(3)})"></i></span><b class="dn">${fr(Math.floor(m.part * 100))} % de côté</b></div>${manque ? `<p class="fmanque">Il te manque ${manque}.</p>` : main > 0 ? `<p class="note">${big(main)} viendront de la sève que tu as en ce moment.</p>` : ''}`;
}
const foncUiRang = (a, cle, titre, droite, note, cls, plus) => `<button type="button" class="dterre${cls ? ' ' + cls : ''}" data-a="${a}" data-v="${cle}" data-f="${a}:${cle}"${plus || ''}><b>${esc(titre)}</b><span class="dv dn">${droite}</span><small>${note}</small></button>`;
// L'aperçu et sa confirmation, si la décision à l'essai est celle-ci.
const foncUiEssai = (t, id) => domUi.essai && domUi.essai.type === 'foncier' && domUi.essai.a.t === t && domUi.essai.a.id === id ? domUiApercu() : '';
const foncUiDuo = (liste, fiche, retour, mot) => domUiLarge() ? `<div class="dduo fduo">${liste}<div class="dfiche">${fiche || `<p class="note">${mot}</p>`}</div></div>` : fiche ? `<div class="dfiche">${domUiBtn('f-liste', 'f-liste', '← ' + retour, { cls: 'dbt dret' })}${fiche}</div>` : liste;

// ---------- ouvrages ----------
function foncVueOuvrages(R) {
  const U = foncUi, P = foncPlaces(), L = foncOuvrages(), G1 = L.filter(o => !U.genre || o.genre === U.genre).sort((a, b) => a.regle.j - b.regle.j || a.regle.m - b.regle.m);
  const rang = o => foncUiRang('f-ouvrage', o.id, o.nom, o.prix ? `<b>${foncJ(o.prix.jetons)}</b>` : '<span class="dmot">bâti</span>', [o.n ? o.max > 1 ? `${o.n} sur ${o.max} bâti${o.n > 1 ? 's' : ''}` : 'Bâti' : '', o.regle.bras ? `${foncNb(o.regle.bras)} bras` : '', o.regle.bes ? `${foncNb(o.regle.bes)} Vivres de besoins` : '', o.etat === 'ferme' ? esc(o.refus) : o.etat === 'cher' ? 'Trop cher pour l’instant' : ''].filter(Boolean).join(' · '), o.etat, ` aria-pressed="${U.ouvrage === o.id}"`);
  const sec = (t, f) => { const l = G1.filter(f); return l.length ? `<h3>${t}</h3>${l.map(rang).join('')}` : ''; };
  const liste = `<div class="dliste"><div class="fchips" role="group" aria-label="Genre d’ouvrage">${FONC_GENRES.map(([k, n]) => domUiBtn('f-genre', 'f-genre:' + k, n, { cls: 'dbt', plus: `data-v="${k}" aria-pressed="${U.genre === k}"` })).join('')}</div>${sec('Bâtis', o => o.n && o.etat === 'bati')}${sec('Tu peux les construire', o => o.etat === 'possible')}${sec('Il te manque de quoi payer', o => o.etat === 'cher')}${sec('Pas encore possibles', o => o.etat === 'ferme')}</div>`;
  if (U.ouvrage && !domUiLarge()) return foncUiDuo('', foncVueOuvrage(U.ouvrage), 'Tous les ouvrages'); // petit écran : la fiche seule
  return foncUiBourse('Places prises', `${P.a} sur ${P.max}`, P.max ? P.a >= P.max && R.niveau < DOMX.niveaux ? 'Un village plus grand en a davantage.' : 'Un ouvrage prend une place.' : `Les ouvrages viennent au niveau ${FONX.niveau}.`) + `<p class="note">Un ouvrage apporte surtout des bras, pour cultiver plus de terres. En échange, il y a plus de monde à nourrir.</p>` + foncUiVerser('ouv') + foncUiDuo(liste, U.ouvrage ? foncVueOuvrage(U.ouvrage) : '', 'Tous les ouvrages', 'Choisis un ouvrage pour lire ce qu’il apporte et ce qu’il demande.');
}
function foncVueOuvrage(id) {
  const o = foncOuvrage(id); if (!o) return ''; const E = foncUiEssai('ouvrage', id), S = foncUiEssai('retirer', id), nb = o.max > 1 ? ` <small>${o.n} sur ${o.max}</small>` : '';
  const achat = o.prix ? domUiSec(o.n ? 'En bâtir un autre' : 'Le construire', `${o.etat === 'ferme' ? `<p class="fmanque">${esc(o.refus)}</p>` : ''}${foncUiPrix(o.prix)}${E || `<div class="dbts">${domUiBtn('f-essai', 'f-essai:ouvrage:' + id, 'Voir ce que ça change', { cls: 'dbt fort', non: o.etat === 'ferme', plus: `data-v="ouvrage" data-id="${id}"` })}</div>`}`) : '';
  const reste = FONX.pose * Math.max(1, o.n) - o.pose, retire = o.n ? domUiPli('retirer:' + id, 'Le retirer', `<p>${esc(FONT.textes.retrait)} Ici : ${fr(o.rend, o.rend % 1 ? 1 : 0)} jeton${o.rend >= 2 ? 's' : ''} rendu${o.rend >= 2 ? 's' : ''}.</p>${S || `<div class="dbts">${domUiBtn('f-essai', 'f-essai:retirer:' + id, 'Voir ce que ça change', { plus: `data-v="retirer" data-id="${id}"` })}</div>`}`, !!S) : '';
  return `<h3 class="dniv">${esc(o.nom)}${nb}</h3><p>${o.n ? '<span class="dtag">bâti</span> ' : ''}<span class="dfam">${FONC_GENRES.find(g => g[0] === o.genre)[1]} · ${esc(o.lieu)}</span></p>${foncListe(o.effets)}<p><b>Le revers.</b> ${esc(o.revers)}</p>${o.n && reste > .1 ? `<p class="note">Ses effets sur les milieux s’installent encore, pendant ${domUiAns(Math.max(1, reste))} environ.</p>` : ''}${achat}${retire}${domUiFaits('ouv-' + id, o.faits, o.reglage)}`;
}

// ---------- actions ----------
function foncVueActions(R) {
  const U = foncUi, N = foncLancements(), H = agrHorloge(G.agr.h), L = foncActions(), rang = a => foncUiRang('f-action', a.id, a.nom, a.active ? '<span class="dmot">en cours</span>' : '', `${esc(bName(a.b))} · ${DOMUI_QUAND[a.saison]}${a.possible ? '' : ` · ${esc(a.refus)}`}`, a.possible ? '' : 'ferme', ` aria-pressed="${U.action === a.id}"`);
  const sec = (t, l) => l.length ? `<h3>${t}</h3>${l.map(rang).join('')}` : '', pas = L.filter(a => !a.possible), sais = pas.filter(a => a.raison === 'saison'), suite = [1, 2, 3].map(k => (H.rang + k) % 4);
  const liste = `<div class="dliste">${sec('Possibles maintenant', L.filter(a => a.possible))}${sec('En cours, ou déjà faites', pas.filter(a => a.active || a.raison === 'repos'))}${suite.map(s => sec(`${FONC_QUAND[s]}`, sais.filter(a => a.saison === s && !a.active))).join('')}${sec('Pas encore possibles', pas.filter(a => !['saison', 'repos'].includes(a.raison) && !a.active))}</div>`;
  if (U.action && !domUiLarge()) return foncUiDuo('', foncVueAction(U.action), 'Toutes les actions');
  return `<div class="dpuces4"><div class="dpuce"><span>Actions lancées cette année</span><b class="dn">${N.a} sur ${N.max}</b><small>${N.faites.length ? esc(N.faites.map(x => FONT.actions[x].nom).join(', ')) : 'Aucune pour l’instant.'}</small></div><div class="dpuce"><span>Saison du domaine</span><b>${esc(H.saison.nom)}</b><small>${domUiMajuscule(domUiDuree(H.reste))} avant la suivante.</small></div></div>
    <p class="note">Une action est une décision ponctuelle sur un milieu du domaine, une par milieu et par an. Aucune n’est obligatoire, et n’en lancer aucune ne retire rien.</p>` + foncUiDuo(liste, U.action ? foncVueAction(U.action) : '', 'Toutes les actions', 'Choisis une action pour lire son effet et sa contrepartie.');
}
function foncVueAction(id) {
  const a = foncAction(id); if (!a) return ''; const E = foncUiEssai('action', id);
  return `<h3 class="dniv">${esc(a.nom)}</h3><p><span class="dfam">${esc(bName(a.b))} · ${DOMUI_QUAND[a.saison]}</span>${a.active ? ' <span class="dtag">en cours</span>' : ''}</p><p>${esc(a.d)}</p>${foncListe(a.effets)}<p><b>La contrepartie.</b> ${esc(a.risque)}</p><p><b>À éviter.</b> ${esc(a.dire)}</p>${a.regle.repos > 1 ? `<p class="note">Elle peut revenir tous les ${fr(a.regle.repos)} ans.${a.reprise ? ` Encore ${domUiDuree(a.reprise)} avant la prochaine fois.` : ''}</p>` : ''}${a.possible ? '' : `<p class="fmanque">${esc(a.refus)}</p>`}${E || `<div class="dbts">${domUiBtn('f-essai', 'f-essai:action:' + id, 'Voir ce que ça change', { cls: 'dbt fort', non: !a.possible, plus: `data-v="action" data-id="${id}"` })}</div>`}${domUiFaits('act-' + id, a.faits, 'Les bras, les Vivres, les points et les durées.')}`;
}

// ---------- parcelles ----------
const FONC_ETATS = { acquise: 'À toi', achetable: 'À vendre', chere: 'Trop chère pour l’instant', bloquee: 'Bloquée', vierge: 'Pas encore dessinée' };
const foncUiMot = p => p.etat === 'acquise' ? p.pret ? `${bName(p.b)}, ${p.crans ? 'travaillée' : 'sauvage'}` : `${bName(p.b)}, chantier en cours` : FONC_ETATS[p.etat];
function foncUiRangParcelle(p) {
  const droite = p.etat === 'acquise' ? p.pret ? `<b>${fr(p.v)}</b> ${domUiMot(p.note)}` : '<span class="dmot">chantier</span>' : p.etat === 'vierge' ? '' : `<b>${foncJ(p.prix.jetons)}</b>`;
  return foncUiRang('f-parcelle', p.id, `${p.nom} (${p.id})`, droite, `${esc(foncUiMot(p))}${p.etat === 'acquise' ? p.pret ? '' : ` : ${domUiDuree(p.dans)}` : p.etat === 'chere' || p.etat === 'achetable' ? ` · ${esc(p.milieux.filter(m => m.libre).map(m => m.nom.toLowerCase()).join(', '))}` : p.etat === 'bloquee' ? ` · ${esc(p.texte)}` : ''}`, p.etat, ` aria-pressed="${foncUi.parcelle === p.id}"`);
}
function foncVueParcelles(R) {
  const U = foncUi, L = foncParcelles(), n = foncNb14(), max = FONX.parcelles[R.niveau], sec = (t, f) => { const l = L.filter(f); return l.length ? `<h3>${t}</h3>${l.map(foncUiRangParcelle).join('')}` : ''; };
  const liste = `<div class="dliste">${sec('À toi', p => p.etat === 'acquise')}${sec('À vendre', p => p.etat === 'achetable' || p.etat === 'chere')}${sec('Bloquées', p => p.etat === 'bloquee')}${sec('Pas encore dessinées', p => p.etat === 'vierge')}</div>`;
  if (U.parcelle && !domUiLarge()) return foncUiDuo('', foncVueParcelle(U.parcelle), 'Toutes les parcelles');
  return foncUiBourse('Parcelles à toi', `${fr(n)} sur ${fr(max)}`, max < FONC_IDS.length ? `${fr(FONC_IDS.length)} au plus, dans un village plus grand.` : 'Le village en permet autant.') + `<div class="dbts">${domUiBtn('f-plan', 'f-plan', 'Ouvrir le plan des terres', { cls: 'dbt fort' })}</div>` + foncUiVerser('parc') + foncUiDuo(liste, U.parcelle ? foncVueParcelle(U.parcelle) : '', 'Toutes les parcelles', 'Choisis une parcelle pour lire sa fiche. La liste et le plan disent la même chose.') + domUiFaits('carte', Object.keys(FONT.milieux).flatMap(b => FONT.milieux[b].faits.map(f => Object.assign({}, f, { t: `${bName(b)}. ${f.t}` }))), FONT.textes.carte);
}
// Où va l'eau de cette terre : les parts viennent des règles, mesurées sur le relief.
const foncUiEau = p => { const N = x => x === 'riviere' ? 'la seconde rivière' : x === 'cote' ? 'l’étang' : byId[x] ? domUiLe(x) + ' du domaine' : FONT.parcelles[x].nom.replace(/^L/, 'l'), L = Object.entries(p.vers).sort((a, b) => b[1] - a[1]); return L.map(x => `${N(x[0])} (${fr(x[1] * 100)}\u00a0%)`).join(', '); };
const foncUiInfos = p => `<ul class="dlignes"><li><span>Sol</span><b>${domUiMajuscule(esc(p.sol))}</b></li><li><span>Eau</span><b>${p.riviere && p.etang ? 'Seconde rivière et étang salé' : p.riviere ? 'Seconde rivière' : p.etang ? 'Étang salé' : 'Ni rivière ni étang'}</b></li><li><span>Surface</span><b class="dn">${fr(p.arpents)} arpents</b></li><li><span>Son eau descend vers</span><b>${esc(foncUiEau(p))}</b></li></ul>`;
// Le choix du milieu : possibles d'abord, avec la raison de chacun. Un milieu impossible reste lisible.
function foncUiMilieu(p, m, choix) {
  const mot = !m.faisable ? 'impossible' : m.faisable === 'facile' ? 'facile' : 'gros chantier', dit = `<span class="fvig">${CADASTRE.vignette(m.b)}</span><span class="fmt"><b>${esc(m.nom)}</b> <span class="fmot ${m.faisable || 'non'}">${mot}</span><small>${esc(m.raison)}${m.faisable && !m.libre && m.refus !== 'niveau' ? ' Ouvre d’abord ce milieu dans ton domaine.' : m.libre ? ` Chantier : ${fr(m.saisons)} saisons.` : ''}</small></span>`;
  return m.libre ? `<button type="button" class="fmil" data-a="f-milieu" data-v="${p.id}" data-b="${m.b}" data-f="f-milieu:${m.b}" aria-pressed="${choix === m.b}">${dit}</button>` : `<div class="fmil non">${dit}</div>`;
}
function foncVueParcelle(id) {
  const p = foncParcelle(id); if (!p) return ''; const plan = view === 'plan', tete = `<h3 class="dniv" id="foncT" tabindex="-1">${esc(p.nom)}</h3><p class="fetat ${p.etat}"><svg aria-hidden="true"><use href="#pl-${p.etat}"/></svg><span>Parcelle ${p.id} · ${esc(p.etat === 'acquise' ? 'à toi' : FONC_ETATS[p.etat].toLowerCase())}</span></p>`;
  const voir = SylveScene.versParcelle ? domUiBtn('f-voir', 'f-voir', 'Voir sur place', { plus: `data-v="${id}"` }) : '', surPlan = plan ? '' : domUiBtn('f-plan', 'f-plan:' + id, 'La montrer sur le plan', { plus: `data-v="${id}"` }), aller = voir + surPlan ? `<div class="dbts">${voir}${surPlan}</div>` : '';
  if (p.etat === 'vierge') return tete + `<p>${esc(p.texte)}</p><p>Ses voisines : ${esc(p.voisines.map(v => FONT.parcelles[v] ? FONT.parcelles[v].nom : FONT.fixes[v].nom).join(', '))}.</p>${foncUiInfos(p)}${aller}`;
  if (p.etat === 'acquise') return tete + foncVueAcquise(p) + aller;
  const ok = p.milieux.filter(m => m.libre).sort((a, b) => (a.faisable === 'chantier') - (b.faisable === 'chantier')), tard = p.milieux.filter(m => m.faisable && !m.libre), non = p.milieux.filter(m => !m.faisable), b = ok.some(m => m.b === foncUi.milieu) ? foncUi.milieu : null, E = foncUiEssai('parcelle', id), l = L => L.map(m => foncUiMilieu(p, m, b)).join('');
  const achat = p.etat === 'bloquee' ? '' : `<div class="fachat">${foncUiPrix(p.prix)}${E || `<div class="dbts">${domUiBtn('f-essai', 'f-essai:parcelle:' + id, b ? `Acheter pour y mettre ${foncUn(b)}` : 'Choisis d’abord un milieu', { cls: 'dbt fort', non: !b || p.etat === 'chere', plus: `data-v="parcelle" data-id="${id}"` })}</div>${p.etat === 'chere' ? foncUiVerser('p', true) : ''}`}</div>`;
  return tete + (p.etat === 'bloquee' ? `<p class="fmanque">${esc(p.texte)}</p>` : '') + foncUiInfos(p) + (ok.length ? domUiSec('Choisis son milieu', `<div class="fmils">${l(ok)}</div>`) + achat : '') + (tard.length ? domUiSec(p.etat === 'bloquee' ? 'Milieux possibles' : 'Possibles plus tard', `<div class="fmils">${l(tard)}</div>`) : '') + domUiPli('non:' + id, `Impossibles ici (${non.length})`, `<div class="fmils">${l(non)}</div>`) + (b === 'tourbiere' ? `<p class="note">${esc(FONT.textes.tourbiere)}</p>` : '') + aller;
}
function foncVueAcquise(p) {
  const m = p.milieux.find(x => x.b === p.b), carte = `<div class="fmil non sien"><span class="fvig">${CADASTRE.vignette(p.b)}</span><span class="fmt"><b>${esc(m.nom)}</b><small>${esc(m.raison)}</small></span></div>`;
  if (!p.pret) return carte + `<p>Le chantier finit dans ${domUiDuree(p.dans)}, même pendant ton absence. Ensuite, tu choisiras de la laisser sauvage ou de la travailler.</p>${foncUiInfos(p)}`;
  const E = domUi.essai && domUi.essai.type === 'foncier' && domUi.essai.a.t === 'travailler' && domUi.essai.a.id === p.id ? domUi.essai.a : null, r = E ? { m: E.m, cr: E.cr } : { m: p.methode || '', cr: p.crans }, M = foncMethodes(p.id), max = FONX.parts, x = M.find(k => k.id === r.m), av = p.apport;
  const lignes = [`<li><span>État</span><b class="dn">${fr(p.v)} sur 100, ${esc(p.note)}</b></li>`].concat(['sol', 'aux', 'eau', 'pay'].map(k => `<li><span>${esc(DOMT.jauges[k].nom)}</span><b class="dn">${fr(p.jauges[k])} ${esc(domNomEtat(p.jauges[k]))}</b></li>`)).join('');
  const meth = `<div class="dmeths"><button type="button" class="dmeth" data-a="f-methode" data-v="${p.id}" data-m="" data-f="f-methode:" aria-pressed="${!r.m}"><span class="dfam">Sans culture${p.methode ? '' : ' · en place'}</span><b>La laisser sauvage</b><small>${esc(FONT.textes.sauvage)}</small></button>${M.map(k => `<button type="button" class="dmeth" data-a="f-methode" data-v="${p.id}" data-m="${k.id}" data-f="f-methode:${k.id}" aria-pressed="${r.m === k.id}"${k.ouverte ? '' : ' aria-disabled="true"'}><span class="dfam">${esc(k.familleNom)}${k.active ? ' · en place' : ''}</span><b>${esc(k.nom)}</b><small>${esc(k.d)}</small><small>${esc(domProduit(k.produit))}${k.terroir ? ' de terroir' : ''} · ${domUiN(k.bras)} bras par part</small>${k.ouverte ? '' : `<small>Demande le savoir « ${esc(DOMT.savoirs[k.savoir].nom)} » (rubrique Savoirs).</small>`}</button>`).join('')}</div>`;
  const pas = r.m ? `<div class="dpas" role="group" aria-label="Parts travaillées"><span>Parts travaillées<small>de la taille d’une part du même milieu dans le domaine</small></span>${domUiBtn('f-parts', 'f-parts:-', '−', { cls: 'dpm', non: r.cr <= 1, plus: `data-v="${p.id}" data-d="-1" aria-label="Une part de moins"` })}<b class="dn">${r.cr} <small>sur ${max}</small></b>${domUiBtn('f-parts', 'f-parts:+', '+', { cls: 'dpm', non: r.cr >= max, plus: `data-v="${p.id}" data-d="1" aria-label="Une part de plus"` })}</div>` : '';
  const manque = !E && p.crans && av.cre < p.crans - .05 ? `<p class="fmanque">Faute de bras, ${domUiS(av.cre, 'part')} sur ${p.crans} ${av.cre >= 2 ? 'sont travaillées' : 'est travaillée'} en moyenne. Le domaine se sert d’abord ; un ouvrage peut apporter des bras.</p>` : '';
  const recon = p.change ? domUiPli('recon:' + p.id, 'Changer son milieu', `<p>Une seule fois, contre un nouveau chantier de ${fr(FONX.ouverture[1])} saisons. Ni jeton ni sève.</p>${foncUiEssai('reconvertir', p.id) || `<div class="dbts">${p.milieux.filter(k => k.faisable && k.ouvert && k.b !== p.b).map(k => domUiBtn('f-essai', `f-essai:reconvertir:${p.id}:${k.b}`, esc(k.nom), { plus: `data-v="reconvertir" data-id="${p.id}" data-b="${k.b}"` })).join('') || '<span class="note">Aucun autre milieu possible n’est ouvert.</span>'}</div>`}`, !!foncUiEssai('reconvertir', p.id)) : '<p class="note">Son milieu a déjà été changé une fois.</p>';
  return carte + `<ul class="dlignes">${lignes}<li><span>Ce qu’elle apporte</span><b class="dn">${foncPc(av.seve)} de sève${av.emerv > .0005 ? `, ${foncPc(av.emerv)} d’Émerveillement` : ''}</b></li></ul>` + domUiSec('Ce qu’on y fait', meth + pas + (E ? domUiApercu() : '') + manque + `<p class="note">${esc(FONT.textes.travaillee)}</p>`) + recon + domUiPli('infos:' + p.id, 'Sol, eau et surface', foncUiInfos(p));
}

// ---------- dans le Suivi et le Hameau ----------
// Mal nourri depuis deux ans : on propose de redescendre. '' quand tout va bien, ou quand le foncier est fermé.
function foncUiFaim() {
  const f = foncOn() && foncFaim(); if (!f) return ''; const pct = x => fr(Math.floor(x * 100));
  const debut = `<div class="dalerte"><h4>Le village manque de nourriture</h4><p>Depuis ${fr(f.annees)} ans, il n’est nourri qu’à ${pct(f.part)} %.`;
  if (f.ensuite < f.part + .05) return `${debut} Un village plus petit manquerait aussi : cultive d’abord plus de terres.</p><div class="dbts">${domUiBtn('tab', 'faim-terres', 'Voir les terres', { plus: 'data-v="terres"' })}</div></div>`;
  return `${debut} Au niveau ${f.niveau}, il le serait à ${pct(f.ensuite)} %. Rien d’autre ne serait perdu, et tu pourrais remonter plus tard.${f.entretien > 1 ? ` Tes ouvrages demandent aussi ${domUiN(f.entretien)} Vivres par an.` : ''}</p><div class="dbts">${domUiBtn('f-redescendre', 'f-redescendre', `Voir le retour au niveau ${f.niveau}`)}${f.entretien > 1 ? domUiBtn('tab', 'faim-ouvrages', 'Revoir les ouvrages', { plus: 'data-v="ouvrages"' }) : ''}</div></div>`;
}
// Le chantier du prochain niveau, à la place des conditions.
function foncUiChantier() {
  const c = foncOn() && foncChantier(); if (!c) return ''; const T = FONT.niveaux[c.niveau];
  return `<p><b>Le chantier est ouvert : ${esc(T.nom)}.</b> ${esc(T.montre)}</p><div class="fjauge" role="img" aria-label="Avancement du chantier : ${fr(Math.floor(c.part * 100))} %"><span class="bar"><i style="transform:scaleX(${c.part.toFixed(3)})"></i></span><b class="dn">${fr(Math.floor(c.part * 100))} %</b></div><p class="note">Encore ${domUiDuree(c.dans)}. Il avance aussi pendant ton absence.</p>${!domUiLarge() && domUi.essai && domUi.essai.type === 'foncier' && domUi.essai.a.t === 'annuler' ? /* écran large : l'aperçu est au pied de la rubrique */ domUiApercu() : `<div class="dbts">${domUiBtn('f-essai', 'f-essai:annuler:', 'Annuler le chantier', { plus: 'data-v="annuler"' })}</div>`}`;
}
