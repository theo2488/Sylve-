// Sylve, le jeu : foncier, les gestes.
// Ce que font les boutons des rubriques Parcelles, Ouvrages et Actions (actions « f-… » de domaine-interface.js), l'aperçu avant une décision, et les phrases
// qui l'accompagnent. Rien ne s'applique sans confirmation, sauf mettre de la sève de côté. Aucune règle ici : tout passe par js/jeu/foncier.js.
'use strict';

// ce que le joueur regarde : rien de tout cela n'est enregistré. milieu : celui qu'il choisit pour la parcelle ouverte.
const foncUi = { ouvrage: null, action: null, parcelle: null, milieu: null, genre: '' };
// Les rubriques du panneau : trois de plus quand le foncier est ouvert, dès le niveau où une action est possible.
const FONC_RUBRIQUES = [['parcelles', 'Parcelles'], ['ouvrages', 'Ouvrages'], ['actions', 'Actions']], foncVisible = () => foncOn() && !!domD() && domD().niv >= FONX.lancements.findIndex((n, i) => i > 1 && n > 0);
const foncRubriques = T => foncVisible() ? T.slice(0, 3).concat(FONC_RUBRIQUES, T.slice(3)) : T;
const FONC_VUES = { parcelles: R => foncVueParcelles(R), ouvrages: R => foncVueOuvrages(R), actions: R => foncVueActions(R) };

// ---------- la décision à l'essai : { type: 'foncier', a (comme l'attend foncFaire), f (le bouton qui reprend le focus) } ----------
const foncUiNom = e => ({ ouvrage: () => FONT.ouvrages[e.a.id].nom, retirer: () => `sans « ${FONT.ouvrages[e.a.id].nom} »`, action: () => FONT.actions[e.a.id].nom, parcelle: () => `${foncUn(e.a.b)}, ${FONT.parcelles[e.a.id].nom}`, travailler: () => FONT.parcelles[e.a.id].nom, reconvertir: () => `${FONT.parcelles[e.a.id].nom} devient ${foncUn(e.a.b)}`, annuler: () => 'le chantier arrêté' })[e.a.t]();
function foncUiBouton(e) { const p = foncPrix(e.a); return p ? `${e.a.t === 'parcelle' ? 'Confirmer l’achat' : 'Construire'} : ${foncJ(p.jetons)} et ${foncSeve(p.seve)}` : { retirer: 'Le retirer', action: 'Lancer l’action', travailler: 'Appliquer', reconvertir: 'Ouvrir ce chantier', annuler: 'Annuler le chantier' }[e.a.t]; }
// Un achat à l'essai que l'on ne peut pas payer : l'aperçu se lit, le bouton reste inactif.
const foncUiNon = e => { if (e.type !== 'foncier') return false; const p = foncPrix(e.a); return !!p && !foncPayable(p); };
const foncUiMoins = (n, mot) => `${domUiN(Math.abs(n))} ${mot}${Math.abs(n) >= 2 && !/s$/.test(mot) ? 's' : ''} de ${n < 0 ? 'moins' : 'plus'}`;
// Les phrases de l'aperçu, trois au plus, ou null : celles du domaine suffisent alors (domUiPhrases).
function foncUiPhrases(e, r) {
  const mont = e.type === 'action' && e.x === 'monter' && foncOn() && domD().niv >= FONX.niveau, a = r.maintenant.avant, b = r.maintenant.apres, v = r.dansUnAn.avec, s = r.dansUnAn.sans, P = [], pct = x => fr(Math.max(0, Math.floor(x * 100)));
  if (mont) { const n = domD().niv + 1, k = domConditions(); return [`Le chantier dure ${fr(FONX.chantier[n - 1 - FONX.niveau])} saisons, et avance même sans toi. ${domUiN(a.grenier - b.grenier)} Vivres quittent le grenier maintenant ; ils reviennent si tu annules.`, `Ensuite, il faudra ${domUiN(k.apporte.besoins + ECO.foncierEffets(domD(), G.agr.h).besoins)} Vivres par an. Ta récolte en donne ${domUiN(a.recolte)} aujourd’hui.`]; }
  if (e.type !== 'foncier') return null; const t = e.a.t, C = domUiChangements(r), dit = c => c.etatSans !== c.etatAvec ? `${domUiGrandeurNom(c.cle)} : « ${c.etatAvec} » dans un an, au lieu de « ${c.etatSans} ».` : `${domUiGrandeurNom(c.cle)} : ${fr(Math.abs(c.avec - c.sans))} points ${c.avec > c.sans ? 'gagnés' : 'perdus'} en un an.`;
  if (t === 'annuler') return ['Le village garde sa taille, et la réserve versée revient au grenier. Les années tenues sont gardées.'];
  if (t === 'parcelle') return [`Le chantier dure ${fr(r.saisons)} saisons. La terre reste à toi, même après un Renouveau.`, `Ensuite, tu choisiras : ${ECO.DOMAINE.terres.includes(e.a.b) ? 'la laisser sauvage, ou la travailler si des bras restent libres' : 'la laisser sauvage'}.`];
  if (t === 'reconvertir') return [`Le chantier dure ${fr(FONX.ouverture[1])} saisons. Pendant ce temps, la parcelle n’apporte rien. Ce changement ne se fait qu’une fois.`];
  if (t === 'travailler') {
    const q = r.parcelle, cr = e.a.m ? e.a.cr : 0; if (cr && q.cre < cr - .05) P.push(q.cre < .05 ? 'Il ne reste aucun bras pour cette terre : elle ne donnerait rien. Il faut d’abord des bras de plus.' : `Faute de bras, ${domUiS(q.cre, 'part')} sur ${cr} ${q.cre >= 2 ? 'seraient travaillées' : 'serait travaillée'} en moyenne.`);
    if (Math.abs(v.recolte - s.recolte) > .05) P.push(`Récolte : ${domUiN(a.recolte)} Vivres par an maintenant, ${domUiN(v.recolte)} dans un an, pour ${domUiN(v.besoins)} de besoins.`);
    P.push(`État de la parcelle : ${fr(q.avec)} dans un an, « ${domNomEtat(q.avec)} »${Math.abs(q.avec - q.sans) >= 1 ? `, au lieu de ${fr(q.sans)}` : ''}.`); if (!cr) P.push('Sauvage, elle ne demande aucun bras et retient une part de ce qui descend.'); return P.concat(C.map(dit)).slice(0, 3);
  }
  if (t === 'ouvrage' || t === 'retirer') {
    if (Math.abs(b.bras - a.bras) > .01) P.push(`Bras : ${foncUiMoins(b.bras - a.bras, 'bras')}, soit ${domUiN(b.bras)}. Tes terres du domaine en demandent ${domUiN(b.demande)} au plus fort de l’année.`);
    P.push(`Besoins : ${domUiN(a.besoins)} Vivres par an maintenant, ${domUiN(b.besoins)} ensuite. Récolte : ${domUiN(v.recolte)} dans un an${v.besoins > 0 && v.recolte >= v.besoins * .98 ? ', c’est assez' : `, soit ${pct(v.recolte / v.besoins)} % des besoins`}.`);
    return P.concat(C.map(dit)).slice(0, 3);
  }
  return null;
}
function foncUiEssayer(a, f) { domUiEssayer({ type: 'foncier', a, f }, 'appliquer'); }
function foncUiAppliquer(e) {
  const a = e.a, av = a.t === 'parcelle' ? foncParcelles().filter(p => p.etat === 'vierge').map(p => p.id) : [], r = foncFaire(a); if (!r.ok) { announce(r.texte); domUi.lu = null; domUiDessine(); return; }
  const nom = a.id && (FONT.ouvrages[a.id] || FONT.actions[a.id] || FONT.parcelles[a.id]).nom, neuf = av.length ? foncParcelles().filter(p => p.etat !== 'vierge' && av.includes(p.id)).map(p => p.nom) : [];
  const dit = { ouvrage: () => `${nom} : c’est construit.`, retirer: () => `${nom} : retiré.`, action: () => `${nom} : c’est lancé.`, parcelle: () => `${nom} est à toi. Le chantier commence.${neuf.length ? ` Terres nouvelles sur le plan : ${neuf.join(', ')}.` : ''}`, travailler: () => `C’est fait. ${nom} : ${a.m ? DOMT.methodes[a.m].nom.toLowerCase() : 'laissée sauvage'}.`, reconvertir: () => `${nom} : le nouveau chantier commence.`, annuler: () => 'Le chantier est annulé. La réserve est revenue au grenier.' }[a.t]();
  domUi.essai = null; domUi.lu = null; foncUi.milieu = null; domUi.focus = { ouvrage: 'f-essai:ouvrage:' + a.id, retirer: 'f-essai:ouvrage:' + a.id, action: 'f-essai:action:' + a.id, parcelle: 'foncT', travailler: 'f-methode:' + (a.m || ''), reconvertir: 'foncT', annuler: 'dec:monter' }[a.t];
  domUiControle(); if (view === 'plan') planRefait(a.t === 'parcelle' ? a.id : null); domUiDessine(); announce(dit); domUiFait(dit);
}

// Écran large : la liste a son propre défilement, gardé d'un dessin à l'autre. Sans argument : le lire.
function foncListeY(y) { const l = domUiCorps.querySelector('.fduo .dliste'); if (y != null && l) l.scrollTop = y; return l ? l.scrollTop : 0; }

// ---------- les gestes ----------
// a : l'action sans son « f- » ; d : les données du bouton. Appelé par domUiFaire().
function foncUiFaire(a, d) {
  const v = d.v, U = foncUi, ouvre = (k, x) => { domUi.essai = null; U[k] = x; U.milieu = null; domUi.haut = true; };
  if (a === 'ouvrage' || a === 'action' || a === 'parcelle') { // écran large : la liste garde sa place, la fiche vient en haut à côté d'elle
    const L = domUiLarge(); ouvre(a, v); domUi.haut = !L; domUi.focus = L ? null : 'f-liste'; domUiDessine(); if (!L) return; const x = domUiCorps.querySelector('.fduo'), c = domUiCorps.getBoundingClientRect(); if (x) domUiCorps.scrollTop += x.getBoundingClientRect().top - c.top - 4;
  }
  else if (a === 'liste') { const k = { ouvrages: 'ouvrage', actions: 'action', parcelles: 'parcelle' }[domUi.tab], x = U[k]; ouvre(k, null); domUi.focus = `f-${k}:${x}`; domUiDessine(); }
  else if (a === 'genre') { U.genre = v; domUi.focus = 'f-genre:' + v; domUiDessine(); }
  else if (a === 'verser') { const x = Math.floor(G.seve * +v), r = foncVerser(x); domUi.focus = d.f; domUiDessine(); if (view === 'plan') planRefait(); const dit = r.ok ? `${big(r.seve)} de sève mis de côté. Tu en as ${big(foncBourse().cote)} pour tes achats.` : r.texte; announce(dit); domUiFait(dit); }
  else if (a === 'milieu') { U.milieu = U.milieu === d.b ? null : d.b; domUi.essai = null; domUi.focus = 'f-milieu:' + d.b; domUiDessine(); if (view === 'plan') { CADASTRE.essayer(v, U.milieu ? CADASTRE.rang(U.milieu) : null); announce(U.milieu ? `${bName(U.milieu)} : dessiné à l’essai sur le plan.` : 'Essai effacé.'); } }
  else if (a === 'essai') foncUiEssayer({ t: v, id: d.id, b: v === 'parcelle' ? U.milieu : d.b }, d.f);
  else if (a === 'methode' || a === 'parts') {
    const q = foncF().p[v], E = domUi.essai && domUi.essai.type === 'foncier' && domUi.essai.a.t === 'travailler' ? domUi.essai.a : { m: q.m, cr: q.cr }, m = a === 'methode' ? d.m : E.m, cr = !m ? 0 : a === 'parts' ? Math.max(1, Math.min(FONX.parts, E.cr + +d.d)) : Math.max(1, E.cr);
    if ((m || '') === (q.m || '') && cr === q.cr) { domUiEssayer(null, d.f); return; } domUiEssayer({ type: 'foncier', a: { t: 'travailler', id: v, m, cr }, f: d.f }, d.f);
  }
  else if (a === 'redescendre') { domUi.tab = 'hameau'; domUi.plis.moins = true; domUiEssayer({ type: 'action', x: 'descendre' }, 'appliquer'); }
  else if (a === 'plan') planOuvrir(v || null);
  else if (a === 'voir') { if (view === 'plan') setView('parcelle'); else if (petitEcran()) domUiOuvrir(false); if (SylveScene.current() !== 'ile') visit('ile'); SylveScene.versParcelle(v); announce(`${FONT.parcelles[v].nom}, vue sur place.`); }
}

// ---------- ce qui arrive ----------
// Une phrase par événement du foncier, ou '' (domUiEvtTexte).
const foncUiEvt = e => e.t === 'don' ? `Niveau ${e.niv} atteint : ${foncJ(e.jetons)} offerts, à dépenser.` : e.t === 'parcelle' ? `${FONT.parcelles[e.id].nom} : le chantier est fini, ${foncUn(e.b)} s’installe.` : '';
function foncUiToast(e) { // rend vrai si le message est donné ici
  if (e.t === 'don') { toast(`${foncJ(e.jetons)} offerts`, `Le village est au niveau ${e.niv}. Ils se dépensent en ouvrages et en parcelles.`, 'Voir', () => domUiOuvrir(true, 'ouvrages'), 2); return true; }
  if (e.t === 'parcelle') { toast(FONT.parcelles[e.id].nom, `Le chantier est fini : ${foncUn(e.b)} s’installe. Tu peux la laisser sauvage ou la travailler.`, 'Voir', () => { foncUi.parcelle = e.id; domUiOuvrir(true, 'parcelles'); }, 2); return true; } return false;
}
