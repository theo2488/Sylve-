// Sylve, le jeu : domaine.
// Façade du domaine (phase agraire, version 1) : tout ce que l'interface lit et tout ce qu'elle peut faire. AUCUN affichage ici.
// Les règles et les nombres sont dans js/economy.js (DOMAINE, dom…), les textes et les faits sourcés dans js/data.js (SYLVE.domaine).
// Lire : domResume, domTerritoire, domMilieu, domGrandeur, domCauses, domApercu, domConditions, domFertiliteDetail, domSituations, domSavoirs,
//        domBilans, domAbsence, domNotes. Agir : domAccueillir, domRegler, domBatir, domRepondre, domMonter, domRenvoyer, domDormir, domReveiller,
//        domAcheter. Suivre : domSuivre(f) appelle f(evenement) à chaque chose qui arrive.
// Une grandeur se nomme par une clé : « milieu.jauge » (friche.sol, mare.terre, prairie.etat…) ou « domaine.pilier » (domaine.etat, domaine.appro…).
// Toutes se lisent de 0 à 100 dans le même sens : plus haut, mieux c'est. Les durées sont en secondes de jeu actif à la vitesse normale.
'use strict';

const ECO = window.SYLVE_ECO, DOMT = D.domaine, DOMX = ECO.DOMAINE;
const DOM_JAUGES = ['sol', 'aux', 'eau', 'pay', 'terre', 'azote', 'etat'], DOM_PILIERS = ['soutien', 'appro', 'regulation', 'culturel', 'etat'];
// Le domaine en cours, ou null tant que le hameau n'est pas accueilli.
const domD = () => G.agr.accueil ? G.agr.dom : null;
const domNomEtat = v => DOMT.etats[ECO.domRang(v)];
// AFFICHAGE seulement : un hameau dont moins de 90 % des besoins sont couverts n'est jamais dit « bon ». La note montrée s'arrête alors juste sous ce
// seuil ; la règle, elle, ne change pas (js/economy.js, domPiliers). couv : part des besoins couverts, grenier compris.
const DOM_COUVERT = .9, domMontre = (v, couv) => couv < DOM_COUVERT ? Math.min(v, DOMX.etats[0] - 1) : v;
const domCouv = () => { const d = domD(), C = domCtx(); return ECO.domHameau(d, C, G.agr.h, ECO.domTravail(d, C, G.agr.h)).couv; };
// niveau exigé : r.faut quand il n'est pas de 2 ; une raison sans texte dans les données garde une phrase neutre.
const domRefus = r => Object.assign({ texte: r.raison === 'niveau' && r.faut > 2 ? `Il faut un hameau de niveau ${r.faut}.` : DOMT.refus[r.raison] || (r.raison ? 'Ce n’est pas possible pour l’instant.' : '') }, r);
// ---------- version 2 (DOMAINE.version) : neuf territoires, niveaux 4 à 6 ----------
// Un texte des données (js/data.js, js/data-domaine2.js), ou un repli neutre s'il manque : { nom } au moins.
const domProduit = p => DOMT.produits[p] || p, domTexte = (table, id) => (DOMT[table] && DOMT[table][id]) || { nom: table === 'niveaux' ? 'Niveau ' + id : id };
// Les grandeurs à montrer pour un milieu, six au plus, l'état compris. La tourbière montre l'azote et la tourbe à la place du Sol vivant et du Paysage,
// qui restent lisibles par domGrandeur() et domCauses() ; le marais montre l'azote à la place du Sol vivant. Le Paysage se lit alors dans le pilier Culturel.
const domLecture = b => b === 'tourbiere' && DOMX.ouvre[b] ? ['etat', 'eau', 'aux', 'azote', 'terre', 'tourbe'] : b === 'marais' && DOMX.ouvre[b] ? ['etat', 'eau', 'aux', 'pay', 'terre', 'azote'] : b === 'mare' ? ['etat', 'aux', 'eau', 'pay', 'terre', 'azote'] : ['etat', 'sol', 'aux', 'eau', 'pay', 'terre'];
// Tourbe ancienne : { reste (0 à 100), parAn (perdue par an au réglage présent), annees (avant qu'il n'y en ait plus, ou null), irreversible } ; null hors de la tourbière.
function domTourbe() {
  const d = domD(), t = d && d.terres.tourbiere; if (!t || t.tb == null) return null;
  const m = DOMX.methodes[t.met], q = (m && m.tourbe || 0) * ECO.domTravail(d, domCtx(), G.agr.h).cre.tourbiere; return { nom: 'Tourbe ancienne', reste: t.tb, parAn: q, annees: q > 0 ? t.tb / q : null, irreversible: true };
}
// Ce qu'il faut dire AVANT de valider un réglage : [{ id, texte }]. « tourbe » : ce qui part ne revient pas ; « digue » : seul un recul de digue rend le cran ; « remise » : phosphore possible.
function domAvertit(b, met, crans) {
  const d = domD(), t = d && d.terres[b], m = DOMX.methodes[met], L = []; if (!t) return L; const n = met && m ? crans == null ? t.cr : crans : 0;
  if (n && m.tourbe) L.push({ id: 'tourbe', texte: `Chaque part cultivée retire ${m.tourbe} % de la tourbe ancienne par an. Elle ne revient pas.` });
  if (n && m.digue && n > (t.dg || 0)) L.push({ id: 'digue', texte: 'La digue reste, même sans culture. Chaque part endiguée demande un recul de digue pour redevenir marais.' });
  if (t.tb != null && t.cr && (DOMX.methodes[t.met] || {}).tourbe && !(n && m.tourbe) && t.tb < DOMX.tourbe.depart - 1) L.push({ id: 'remise', texte: 'La tourbière se remet en eau. Du phosphore peut en sortir pendant quelques années.' });
  return L;
}

// ---------- événements ----------
// { t: 'annee', bilan } ; { t: 'situation', id, ouvre | palier, monte | ferme } ; { t: 'mare', trouble } ; { t: 'curage' } ; { t: 'sommeil' } ; { t: 'reveil' } ;
// { t: 'tourbe', reste } (version 2) ; { t: 'accueil' } ; { t: 'niveau', niveau } ; { t: 'seuil', cle, de, vers } (changement d'état nommé) ; { t: 'action', action }. absent : arrivé pendant l'absence.
const domEcoutes = [];
let domEtats = null, domVuPas = -1, domAbs = null;
function domSuivre(f) { domEcoutes.push(f); return () => { const i = domEcoutes.indexOf(f); if (i >= 0) domEcoutes.splice(i, 1); }; }
function domDire(e) { for (const f of domEcoutes.slice()) try { f(e); } catch (err) { console.warn(err); } }
// Appelé par agrAvance() (js/jeu/renouveau.js) après chaque avance du domaine.
function domEvenements(L, absent) {
  if (absent) { domAbsNote(L); pratiqueMuet = true; }
  for (const e of L) domDire(Object.assign({ absent: !!absent }, e, e.t === 'niveau' ? { niveau: e.niv } : {})); // un chantier de niveau s'est achevé (foncierSaison)
  const D0 = domD(), pas = Math.floor(G.agr.h / DOMX.pas); if (!D0 || pas === domVuPas) return;
  domVuPas = pas; const g = ECO.domGrandeurs(G.agr, domCtx()), avant = domEtats; domEtats = domEtats || {};
  // Changement d'état nommé : annoncé quand le seuil est dépassé d'un point, pour qu'une valeur posée sur un seuil ne clignote pas.
  if (D0.dort < 2) { const couv = domCouv(); for (const c of ['domaine.appro', 'domaine.etat']) g[c] = domMontre(g[c], couv); }
  for (const c in g) {
    if (!/\.etat$|^(mare|tourbiere|marais)\.azote$|^mare\.terre$|^domaine\./.test(c) || (c[0] !== 'd' && !isOpen(c.split('.')[0]))) { delete domEtats[c]; continue; }
    const n = ECO.domRang(g[c]), a = domEtats[c]; if (a == null) { domEtats[c] = n; continue; }
    if (n !== a && ECO.domRang(n > a ? g[c] + 1 : g[c] - 1) !== a) { domEtats[c] = n; if (avant) domDire({ t: 'seuil', cle: c, de: DOMT.etats[a], vers: DOMT.etats[n], monte: n < a, absent: !!absent }); }
  }
}
// Résumé de l'absence : une ligne par année close. Le premier appel d'une page garde l'état du départ.
function domAbsNote(L) { const b = L.filter(e => e.t === 'annee').map(e => e.bilan); if (L.length || b.length) domAbs = { annees: (domAbs ? domAbs.annees : []).concat(b), evenements: (domAbs ? domAbs.evenements : []).concat(L.filter(e => e.t !== 'annee')) }; }
// { annees: [bilans], evenements } depuis le chargement de la page, ou null. efface : l'interface l'a montré.
function domAbsence(efface) { const a = domAbs ? { annees: domAbs.annees.map(domBilanLu), evenements: domAbs.evenements } : null; if (efface) domAbs = null; return a; }

// ---------- lire ----------
// Prévision « si rien ne change », refaite au plus une fois par pas du domaine (15 s) ou après une action : l'appeler à l'ouverture d'un panneau, pas à chaque tic.
let domPrev = null, domPrevCle = '';
function domPrevision() {
  if (!domD()) return {}; const c = Math.floor(G.agr.h / DOMX.pas) + '/' + G.mode + '/' + G.unl.length + '/' + JSON.stringify(G.agr.dom.terres) + G.agr.dom.niv + G.agr.dom.dort;
  if (c !== domPrevCle) { domPrevCle = c; domPrev = ECO.domPrevoir(G.agr, domCtx(), 3); } return domPrev;
}
// Part des besoins que les idées appliquées changent (1 sans idée).
const domBesoinK = () => { const i = ideesHameau(); return i && i.besoins || 1; };
// Peut-on accueillir le hameau ? { ok, raison, texte }
function domPeutAccueillir() { return G.agr.accueil ? domRefus({ ok: false, raison: 'deja' }) : G.runs < 1 ? domRefus({ ok: false, raison: 'renouveau' }) : { ok: true }; }
// Jetons gagnés, et où en est l'année qui court : chaque condition, tenue ou non depuis son début (domJetonFaute, js/economy.js).
const domJetons = () => { const d = domD(); return d ? d.jet : 0; };
function domJetonEtat() {
  const d = domD(); if (!d) return null; const f = d.an.jr | (d.dort > 1 ? 0 : ECO.domJetonFaute(d, domCtx())), co = d.an.n ? d.an.co / d.an.n : 1, J = DOMX.jeton, mal = ECO.domCritiques(d, domCtx()).map(bName);
  // doux : hors du mode Exigeant, l'année peut encore donner sa part de jeton à dépenser (foncierAnnee, js/economy.js)
  return { total: d.jet, neuve: !!(f & 8), dort: d.dort > 1, doux: foncOn() && f === 2 ? FONX.part : 0, conditions: [
    { ok: !(f & 1), fixe: true, texte: `Hameau au niveau ${J.niveau} toute l’année` }, { ok: !(f & 2), fixe: true, texte: `Mode ${MODES[J.mode].nom} toute l’année` },
    { ok: co >= DOMX.plein && !d.an.cl, texte: 'Besoins couverts sur l’année', detail: d.an.cl ? 'Une cueillette de secours a eu lieu cette année.' : `${fr(Math.floor(co * 100))} % jusqu’ici, il en faut ${fr(Math.round(DOMX.plein * 100))}.` },
    { ok: !(f & 4), fixe: true, texte: 'Aucun milieu en mauvais état de toute l’année', detail: mal.length ? `En mauvais état : ${mal.join(', ')}.` : f & 4 ? 'Un milieu l’a été plus tôt cette année.' : '' },
    { ok: d.act >= J.actif, texte: `${J.actif / 60} minutes de jeu depuis le dernier jeton`, detail: d.act >= J.actif ? '' : `Encore ${fr(Math.ceil((J.actif - d.act) / 60))} min, sans compter les absences.` }] };
}
// Vue d'ensemble, légère : lisible à chaque tic.
function domResume() {
  const p = domPeutAccueillir(), A = G.agr, d = domD(); if (!d) return { accueilli: false, possible: p.ok, texte: p.texte || '' };
  const C = domCtx(), T = ECO.domTravail(d, C, A.h), N = ECO.domHameau(d, C, A.h, T), P = ECO.domPiliers(d, C, N), H = agrHorloge(A.h), F = ECO.domFertilite(A), vu = k => k === 'appro' || k === 'etat' ? domMontre(P[k], N.couv) : P[k];
  return { accueilli: true, possible: false, sommeil: ['non', 'bientot', 'oui', 'reveil'][d.dort], niveau: d.niv, nom: domTexte('niveaux', d.niv).nom, niveauMax: DOMX.niveaux, an: H.an, saison: H.saison.id, part: H.part,
    vivres: d.viv, plafond: ECO.domPlafond(N, C), besoins: N.besoins, recolte: N.total, produits: N.prod, variete: { a: N.produits, faut: DOMX.hameau[d.niv].variete }, couverture: N.couv, vitalite: d.vit, anneesCouvertes: d.plein, perduAnnee: d.an.pe,
    bras: { dispo: T.bras, demande: Math.max(...T.dem), parSaison: T.dem.slice() }, piliers: Object.fromEntries(DOM_PILIERS.map(k => [k, { nom: DOMT.piliers[k].nom, v: vu(k), etat: domNomEtat(vu(k)) }])), etatLisse: F.lisse, fertilite: F.total, mareTrouble: !!d.tr, situations: Object.keys(d.si), gardes: ECO.domGardes(d) };
}
// Une grandeur : { cle, nom, v, etat, sens: -1 | 0 | 1, dansUnAn, vers: état suivant ou null, dans: secondes ou null }. null si la clé n'existe pas.
function domGrandeur(cle) {
  const r = domPrevision()[cle], q = cle.split('.'); if (!r || (q[1] === 'azote' && !DOMX.azote.includes(q[0]))) return null;
  const v = cle === 'domaine.appro' || cle === 'domaine.etat' ? domMontre(r.v, domCouv()) : r.v;
  return { cle, nom: (q[0] === 'domaine' ? DOMT.piliers : DOMT.jauges)[q[1]].nom, v, etat: domNomEtat(v), sens: r.sens, dansUnAn: r.an, vers: r.vers == null ? null : DOMT.etats[r.vers], dans: r.dans };
}
// Un milieu quelconque (les neuf) : jauges, état, facteur de sève. attention : le milieu produit moins qu'avant, ou va passer sous ce seuil (état « mauvais »), hors Paisible.
function domMilieu(b) {
  const d = domD(); if (!d || !d.mil[b]) return null;
  const e = ECO.domEtatMilieu(d.mil[b], b), f = d.dort > 1 ? 1 : ECO.domFacteur(e, d.vit, G.mode), g = domGrandeur(b + '.etat'), J = {}; for (const k of DOM_JAUGES) { const x = domGrandeur(b + '.' + k); if (x) J[k] = x; }
  return { id: b, nom: bName(b), ouvert: isOpen(b), travaille: DOMX.terres.includes(b), garde: ECO.domGardes(d).includes(b), jauges: J, etat: g, lecture: domLecture(b), facteurSeve: f, memoire: G.agr.mem[b] ? G.agr.mem[b].m : null, provisoire: !G.agr.mem[b] || G.agr.mem[b].prov > 0,
    attention: G.mode !== 'paisible' && d.dort < 2 && (f < 1 || g.vers === 'mauvais') ? { maintenant: f < 1, dans: f < 1 ? 0 : g.dans } : null };
}
// Un territoire : tout le milieu, plus ses réglages, les cartes de méthode, le rendement ligne par ligne et les aménagements.
function domTerritoire(b) {
  const m = domMilieu(b), d = domD(); if (!m || !m.travaille) return null;
  const t = d.terres[b], C = domCtx(), T = ECO.domTravail(d, C, G.agr.h), r = isOpen(b) && d.dort < 2 && !(DOMX.ouvre[b] > d.niv) ? ECO.domRendement(d, b, G.agr.h, T) : null, F = r && DOMX.familles[DOMX.methodes[t.met].fam];
  return Object.assign(m, { methode: t.met || null, crans: t.cr, jachere: t.ja || 0, cransMax: ECO.domPlace(t, b, t.met), endigues: t.dg || 0, tourbe: b === 'tourbiere' ? domTourbe() : null, verrou: DOMX.ouvre[b] > d.niv ? { niveau: DOMX.ouvre[b], texte: domRefus({ raison: 'niveau', faut: DOMX.ouvre[b] }).texte } : null, jacherePossible: b === DOMX.jachere.b, travailles: T.cre[b], repos: d.dort > 1 || !isOpen(b) || DOMX.ouvre[b] > d.niv,
    methodes: Object.keys(DOMX.methodes).filter(k => DOMX.methodes[k].b === b).map(k => { const x = DOMX.methodes[k]; return Object.assign({ id: k, famille: x.fam, familleNom: DOMT.familles[x.fam].nom, bras: x.bras, produit: x.produit, terroir: !!x.terroir, savoir: x.savoir || null, ouverte: !x.savoir || d.sav.includes(x.savoir), active: t.met === k, cransMax: ECO.domPlace(t, b, k), milieuCompte: x.nature !== 0, avertit: domAvertit(b, k, Math.max(1, t.cr)) }, domTexte('methodes', k)); }),
    // la somme bornée (de 0,25 à 1,6) que la fiche peut montrer telle quelle : milieu et montée en régime sont des parts (+0,18 = +18 %)
    rendement: r ? { produit: domProduit(r.produit), lignes: [{ nom: 'Milieu', part: r.milieu }].concat(F.regime[0] < 1 ? [{ nom: 'Montée en régime', part: r.regime }] : []).concat(r.idees ? [{ nom: 'Idées du hameau', part: r.idees }] : []), brut: r.brut, charges: r.charges, net: r.net, terroir: r.terroir, algues: r.algues < 1, pertes: r.pertes, an: r.an } : null,
    amenagements: Object.keys(DOMX.amenagements).filter(k => DOMX.amenagements[k].terres.includes(b)).map(k => { const essai = ECO.domApercu(G.agr, C, { t: 'batir', b, quoi: k }, 0); return Object.assign({ id: k, cout: DOMX.amenagements[k].vivres, fait: t.am ? k !== 'recul' && t.am[k] != null : k === 'bande' ? !!t.ban : G.agr.h < t.cur, prevu: k === 'curage' && !!t.cp, possible: essai.ok, refus: essai.ok ? '' : domRefus(essai).texte }, domTexte('amenagements', k)); }) });
}
// D'où vient un chiffre : [{ nom, v, unite: 'points' | 'part' | 'vivres' | 'facteur', b? }], dans l'ordre de poids. Clés de grandeur, plus « friche.recolte », « seve.<milieu> » et « fertilite ».
function domCauses(cle) {
  const d = domD(), A = G.agr; if (!d) return []; const [b, k] = cle.split('.'), C = domCtx(), T = ECO.domTravail(d, C, A.h), tri = L => L.filter(x => Math.abs(x.v) > .05).sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const N0 = { socle: 'Ce que tu as laissé ici (mémoire du milieu)', methode: 'Ce que tu cultives', jachere: 'Jachère', sauvage: 'Terres sauvages, ici et chez les voisins', etat: 'État du milieu', mosaique: 'Usage léger et varié', charge: 'Terre et phosphore reçus', amenagement: 'Aménagement', digue: 'Digue', tourbe: 'Tourbe perdue, pour de bon', situation: 'Situation en cours', foncier: 'Ouvrages et actions' };
  const flux = q => ECO.domCausesCharge(A, C, b, q).map(x => ({ nom: x.voie === 'vase' ? `Vase : ${bName(x.de)}` : x.voie === 'place' ? 'Ce que ce milieu émet lui-même' : x.voie === 'air' ? `${bName(x.de)}, par l’air` : `${bName(x.de)}, par l’eau`, v: x.part, unite: 'part', b: x.de, voie: x.voie }));
  if (cle === 'fertilite') { const F = ECO.domFertilite(A); return [{ nom: 'Niveau du hameau', v: F.niveau, unite: 'facteur' }, { nom: 'État du domaine sur deux ans', v: F.etat, unite: 'facteur' }, { nom: 'Hameau nourri (vitalité)', v: F.vitalite, unite: 'part' }].concat(F.savoir ? [{ nom: 'Ouvrages, en plus de tout le reste', v: F.savoir, unite: 'part' }] : []); }
  if (b === 'seve') { const x = d.mil[k]; return x ? [{ nom: 'État du milieu', v: ECO.domEtatMilieu(x, k), unite: 'points', b: k }, { nom: 'Hameau nourri (vitalité)', v: d.vit, unite: 'part' }, { nom: 'Facteur de sève', v: d.dort > 1 ? 1 : ECO.domFacteur(ECO.domEtatMilieu(x, k), d.vit, G.mode), unite: 'facteur' }].concat(foncCauseSeve(k)) : []; }
  if (b === 'domaine') {
    const H = ECO.domHameau(d, C, A.h, T), P = ECO.domPiliers(d, C, H), L = ECO.domCompte(d, C), w = L.reduce((q, x) => q + ECO.CARTE.arpents[x], 0);
    if (k === 'etat') return DOM_PILIERS.slice(0, 4).map(p => ({ nom: DOMT.piliers[p].nom, v: p === 'appro' ? domMontre(P[p], H.couv) : P[p], unite: 'points' })).sort((x, y) => x.v - y.v);
    if (k === 'appro') return [{ nom: 'Besoins en Vivres couverts', v: H.couv, unite: 'part' }, { nom: 'Produits différents', v: H.variete, unite: 'part' }];
    const val = x => { const m = d.mil[x]; return k === 'soutien' ? m.sol : k === 'culturel' ? m.pay : (m.eau + m.aux + 100 - ECO.domPire(m, x)) / 3; };
    const R = L.map(x => ({ nom: bName(x), v: val(x), unite: 'points', b: x, poids: ECO.CARTE.arpents[x] / w })).sort((x, y) => y.poids - x.poids);
    if (k === 'regulation' && P.maillon) R.unshift({ nom: `${bName(P.maillon)} : le milieu le plus chargé fixe la limite`, v: P.regulation, unite: 'points', b: P.maillon });
    if (k === 'culturel' && H.terroirs) R.push({ nom: 'Produits de terroir', v: Math.min(DOMX.paysage.terroirMax, DOMX.paysage.terroir * H.terroirs), unite: 'points' }); return R;
  }
  if (!d.mil[b]) return [];
  if (k === 'recolte') { const r = d.terres[b] && d.dort < 2 && isOpen(b) ? ECO.domRendement(d, b, A.h, T) : null; return r ? [{ nom: 'Rendement brut par arpent', v: r.brut, unite: 'vivres' }, { nom: 'dont l’état du milieu', v: r.milieu, unite: 'part' }, { nom: 'dont la montée en régime', v: r.regime, unite: 'part' }].concat(r.idees ? [{ nom: 'dont les idées du hameau', v: r.idees, unite: 'part' }] : [], r.foncier ? [{ nom: 'Ouvrages et actions, sur la récolte', v: r.foncier, unite: 'part' }] : [], [{ nom: 'Charges par arpent', v: -r.charges, unite: 'vivres' }, { nom: 'Part cultivée, en cinquièmes du milieu', v: T.cre[b], unite: 'facteur' }]) : []; }
  if (k === 'terre') return flux(d.mil[b].te > d.mil[b].ph ? 'te' : 'ph'); if (k === 'azote') return DOMX.azote.includes(b) ? flux('az') : [];
  if (k === 'etat') { const m = d.mil[b]; return [['sol', m.sol], ['aux', m.aux], ['eau', m.eau]].map(x => ({ nom: DOMT.jauges[x[0]].nom, v: x[1], unite: 'points' })).concat([{ nom: DOMT.jauges.terre.nom, v: 100 - Math.max(m.ph, m.te), unite: 'points' }], DOMX.azote.includes(b) ? [{ nom: DOMT.jauges.azote.nom, v: 100 - m.az, unite: 'points' }] : []).sort((x, y) => x.v - y.v); }
  const c = ECO.domCibles(A, C, b, T)[k]; return c ? tri(Object.keys(c).filter(n => n !== 'cible').map(n => ({ nom: n === 'socle' && k === 'pay' ? 'Base' : N0[n], v: c[n], unite: 'points' }))) : [];
}
// Aperçu avant validation. a : un changement, sous la forme de domRegler ({ b, methode, crans, jachere }) ou { b, amenagement }, ou { action } :
// une décision du hameau telle que domAgir() l'attend ({ t: 'monter' | 'descendre' | 'dormir' | 'reveiller' }, { t: 'repondre', id, ap }).
// eau : null sans algues, sinon quand la mare redevient claire, avec et sans le changement (secondes, ou null : pas dans ce délai).
// Rend { ok, eau, maintenant: { avant, apres }, dansUnAn: { sans, avec }, changements: [{ cle, nom, sans, avec, etatSans, etatAvec }] } ; les écarts de plus d'un point, du plus grand au plus petit.
// A0 : un autre domaine que celui de la partie (js/jeu/foncier.js essaie un achat avec de quoi payer).
function domApercu(a, ans, A0) {
  const x = a.action || (a.amenagement ? { t: 'batir', b: a.b, quoi: a.amenagement } : { t: 'regler', b: a.b, met: a.methode === null ? '' : a.methode, cr: a.crans, ja: a.jachere }), r = domD() ? ECO.domApercu(A0 || G.agr, domCtx(), x, ans || 1) : { ok: false, raison: 'hameau' }; if (!r.ok) return domRefus(r);
  const s = r.avantPlusTard.grandeurs, v = r.apresPlusTard.grandeurs, L = Object.keys(v).filter(c => Math.abs(v[c] - s[c]) >= 1 && (c[0] === 'd' || isOpen(c.split('.')[0]))).map(c => { const q = c.split('.'); return { cle: c, nom: q[0] === 'domaine' ? DOMT.piliers[q[1]].nom : `${bName(q[0])} : ${DOMT.jauges[q[1]].nom}`, sans: s[c], avec: v[c], etatSans: domNomEtat(s[c]), etatAvec: domNomEtat(v[c]) }; });
  const vue = y => ({ recolte: y.vivres, besoins: y.besoins, bras: y.bras, demande: y.demande, parSaison: y.parSaison, grenier: y.grenier, fertilite: y.fertilite, crans: y.cre });
  return { ok: true, avertit: a.action || a.amenagement ? [] : domAvertit(a.b, a.methode === undefined ? domD().terres[a.b].met : a.methode || '', a.crans), eau: domAlguesEtat() ? { avant: r.eau.avant, apres: r.eau.apres, dans: (ans || 1) * AGR.an } : null, maintenant: { avant: vue(r.avant), apres: vue(r.apres) }, dansUnAn: { sans: vue(r.avantPlusTard), avec: vue(r.apresPlusTard) }, changements: L.sort((p, q) => Math.abs(q.avec - q.sans) - Math.abs(p.avec - p.sans)) };
}
// Conditions du niveau suivant (pret : faux pendant le chantier qui le construit) : { niveau, nom, pret, conditions: [{ id, texte, a, faut, ok }] } ; null au dernier niveau ou sans hameau.
// Où en est l'année qui compte pour agrandir : ce qui est couvert jusqu'ici, et le temps qui reste avant le bilan.
function domAnneeEnCours(d) {
  const H = agrHorloge(G.agr.h), n = d.an.n, co = n ? d.an.co / n : 1, reste = Math.ceil((H.reste + (3 - H.rang) * SEASON_T) / 60), fin = `Le bilan de l’année tombe dans ${fr(reste)} min de jeu.`;
  if (d.an.cl) return `La cueillette a dépanné le hameau : cette année ne compte pas. ${fin}`;
  if (n + (reste * 60) / DOMX.pas < DOMX.anMin * AGR.an / DOMX.pas) return `Année commencée trop tard pour compter. ${fin}`;
  return `Cette année : ${fr(Math.floor(co * 100))} % couverts jusqu’ici, il en faut ${fr(Math.round(DOMX.plein * 100))}. ${fin}`;
}
function domConditions() {
  const d = domD(), K = d && ECO.domCroissance(G.agr, domCtx()); if (!K) return null;
  const T = { annees: (n, x) => (n > 1 ? `Besoins couverts pendant ${n} années${foncOn() && d.niv >= FONX.niveau ? '' : ' de suite'}` : 'Besoins couverts pendant une année complète') + (x.actif ? `, avec ${x.actif / 60} min de jeu pour chacune` : ''), terres: n => n > 1 ? `${n} territoires travaillés` : 'Un territoire travaillé', reserve: n => `${fr(n)} Vivres de réserve, apportés aux nouveaux foyers`, etat: n => `État du domaine d’au moins ${n}, en moyenne sur deux années` };
  return { niveau: d.niv + 1, nom: domTexte('niveaux', d.niv + 1).nom, pret: d.dort < 2 && !(d.fo && d.fo.c) && K.every(x => x.ok), conditions: K.map(x => Object.assign({ texte: T[x.id](x.faut, x), detail: x.id === 'annees' && !x.ok ? (x.actif && x.joue < x.actif ? `Encore ${fr(Math.ceil((x.actif - x.joue) / 60))} min de jeu pour que l’année compte, sans les absences. ` : '') + domAnneeEnCours(d) : '' }, x)), apporte: { bras: DOMX.hameau[d.niv + 1].bras, besoins: DOMX.hameau[d.niv + 1].vivres * domBesoinK(), variete: DOMX.hameau[d.niv + 1].variete, garde: ECO.domGardes({ niv: d.niv + 1 }).slice(-1)[0], ouvre: DOMX.terres.filter(b => DOMX.ouvre[b] === d.niv + 1) } };
}
// Fertilité du pays : { total, humus: gain du Renouveau maintenant, sans: le même gain sans hameau, causes }.
const domFertiliteDetail = () => ({ total: domFertilite(), lisse: ECO.domFertilite(G.agr).lisse, humus: humusGain(), sans: humusFor(G.total), causes: domCauses('fertilite') });
// Où en sont les algues : null, 'charge' (la mare reçoit trop) ou 'guerison' (elle reçoit moins, l'eau n'est pas encore claire). Se lit sur ce que
// les territoires envoient au réglage présent : une réparation se voit aussitôt.
const domAlguesEtat = () => domD() ? ECO.domAlgues(G.agr, domCtx()) : null;
// Milieux que l'accueil du hameau rouvre : la prairie et la mare, si elles étaient ouvertes dans un cycle passé (elles ont une mémoire).
const domRouvre = () => G.agr.accueil ? [] : DOMX.terres.filter(b => !DOMX.ouvre[b] && !isOpen(b) && G.agr.mem[b]);
// Le changement le plus simple pour une situation : un cran de moins en amont (algues), ou un cran de plus (greniers). [] si rien n'aide.
function domPropositions(id) {
  const d = domD(), C = domCtx(), L = [], T = ECO.domTravail(d, C, G.agr.h); if (!d || d.dort > 1) return L;
  if (id === 'algues') { const P = {}; for (const x of ECO.domCausesCharge(G.agr, C, 'mare', 'ph')) if (d.terres[x.de] && d.terres[x.de].cr > 0 && x.voie !== 'vase') P[x.de] = (P[x.de] || 0) + x.part; for (const b of Object.keys(P).sort((x, y) => P[y] - P[x]).slice(0, 2)) L.push({ b, crans: d.terres[b].cr - 1, part: P[b], texte: `${bName(b)} : une part de moins` }); return L; }
  const base = ECO.domHameau(d, C, G.agr.h, T).total;
  for (const b of DOMX.terres) { const t = d.terres[b]; if (!t.met || t.cr + (t.ja || 0) >= DOMX.crans[b] || !isOpen(b) || DOMX.methodes[t.met].tourbe || DOMX.methodes[t.met].digue) continue; /* jamais proposé d'office : ce qui ne se défait pas */ const r = ECO.domApercu(G.agr, C, { t: 'regler', b, cr: t.cr + 1 }, 0), g = r.ok ? r.apres.vivres - base : 0; if (g > .5) L.push({ b, crans: t.cr + 1, gain: g, texte: `${bName(b)} : une part de plus` }); }
  return L.sort((x, y) => y.gain - x.gain).slice(0, 2);
}
const domCueilletteCout = () => rates().A * DOMX.cueillette.secondes;
const domTexteSituation = id => DOMT.situations[id] || { nom: id, d: '', sortie: '', faits: [], paliers: DOMT.situations.algues.paliers, approches: Object.fromEntries((DOMX.reponses[id] || []).map(k => [k, { nom: k, d: '' }])) };
// Situations en cours : textes (js/data.js), avancement de 0 à 100, palier, et réponses avec ce qui les empêche.
function domSituations() {
  const d = domD(); if (!d) return [];
  return Object.keys(d.si).map(id => { const s = d.si[id], S = domTexteSituation(id), n = Math.min(3, Math.floor(s.p / 25)), P = domPropositions(id);
    const e = id === 'algues' ? domAlguesEtat() : null;
    return { id, nom: S.nom, etat: e, d: e ? S.etats[e].d : S.d, sortie: e ? '' : S.sortie, dansClaire: e ? domPrevision().eau : null, faits: S.faits, avancement: s.p, palier: n, palierNom: e ? S.etats[e].nom : S.paliers[n], approche: s.ap, approches: Object.keys(S.approches).map(k => { let raison = ''; if (DOMX.version > 1 && !['algues', 'greniers'].includes(id)) { const r = ECO.domApercu(G.agr, domCtx(), { t: 'repondre', id, ap: k }, 0); if (!r.ok) return Object.assign({ id: k, active: s.ap === k, possible: false, refus: domRefus(r).texte }, S.approches[k]); }
      if (k === 'curer' && d.niv < DOMX.amenagements.curage.niveau) raison = 'niveau'; if ((k === 'amont' || k === 'emprises') && !P.length) raison = 'choix'; if (k === 'cueillette') { if (d.cue === Math.floor(G.agr.h / SEASON_T) + 1) raison = 'saison'; else if (G.rec < domCueilletteCout()) raison = 'recoltes'; }
      return Object.assign({ id: k, active: s.ap === k, possible: !raison, refus: raison ? DOMT.refus[raison] : '' }, S.approches[k], k === 'cueillette' ? { cout: domCueilletteCout(), vivres: DOMX.cueillette.vivres } : k === 'curer' ? { coutVivres: DOMX.amenagements.curage.vivres } : k === 'amont' || k === 'emprises' ? { propositions: P } : {}); }) }; });
}
const domSavoirs = () => Object.keys(DOMX.savoirs).map(id => { const S = DOMX.savoirs[id], d = domD(), acquis = !!d && d.sav.includes(id); return Object.assign({ id, cout: S.cout, niveau: S.niveau, methode: S.methode, acquis, possible: !!d && !acquis && d.niv >= S.niveau && G.humus >= S.cout, refus: acquis ? '' : !d ? DOMT.refus.hameau : d.niv < S.niveau ? domRefus({ raison: 'niveau', faut: S.niveau }).texte : G.humus < S.cout ? DOMT.refus.humus : '' }, domTexte('savoirs', id)); });
// grenier : une partie des besoins a été prise dans la réserve.
// Bilans des dernières années (quatre au plus), la plus récente d'abord. compte : l'année compte pour les conditions et l'état lissé.
const domBilanLu = x => ({ an: x.an, compte: !!x.ok, jeton: !!x.je, peuJouee: !!x.ina, niveau: x.niv, etat: { v: domMontre(x.e, x.co), etat: domNomEtat(domMontre(x.e, x.co)) }, piliers: { soutien: x.so, appro: domMontre(x.ap, x.co), regulation: x.re, culturel: x.cu }, couverture: x.co, grenier: !!x.ok && x.pr < .98 * (DOMX.hameau[x.niv].vivres + (x.be || 0)) * domBesoinK() * Math.min(1, x.co), recolte: x.pr, perdu: x.pe, produits: DOMX.version > 1 ? Object.fromEntries(['grain', 'lait', 'poisson', 'bois', 'tourbe', 'roseau', 'agneau'].map(p => [p, x[p.slice(0, 2)] || 0])) : { grain: x.gr, lait: x.la, poisson: x.po } });
const domBilans = () => { const d = domD(); return d ? d.bil.map(domBilanLu).reverse() : []; };
// Bilan écologique de chaque milieu : ce que laisserait un Renouveau fait maintenant. Lisible sans hameau.
// [{ id, nom, ouvert, note (null : pas encore noté), detail (cinq composantes), memoire, provisoire, memoireApres, socle: [Sol vivant, Petite faune utile, Eau] }]
function domNotes() {
  const N = agrNotes(), A = G.agr, an = agrAnnee(A);
  return ORDER.map(b => { const m = A.mem[b] || null, n = N[b] || null, r = b in N ? agrMemoire(m, n ? n.note : null, A.cyc, an) : m; return { id: b, nom: bName(b), ouvert: isOpen(b), note: n ? n.note : null, detail: n, memoire: m ? m.m : null, provisoire: !m || m.prov > 0, memoireApres: r ? r.m : null, socle: ECO.domSocle(A.mem, b, G.mode) }; });
}

// ---------- agir ----------
// Chaque action rend { ok: true, … } ou { ok: false, raison, texte }. Elle enregistre la partie et prévient les écoutes (t: 'action').
function domFaire(a) {
  const r = domD() ? ECO.domAgir(G.agr, domCtx(), a) : { ok: false, raison: 'hameau' }; if (!r.ok) return domRefus(r);
  if (r.humus) G.humus -= r.humus; if (r.seve) G.seve -= r.seve; domPrevCle = ''; usureEnvoi(); saveLocal(); domDire({ t: 'action', action: a }); return r;
}
function domAccueillir() {
  const p = domPeutAccueillir(); if (!p.ok) return p;
  const L = domRouvre(); agrAccueillir(); for (const b of L) domOuvrir(b); domEtats = null; domVuPas = -1; domPrevCle = ''; usureEnvoi(); saveLocal(); domDire({ t: 'accueil' }); return { ok: true, rouverts: L };
}
// Rouvre un milieu sans chantier : le hameau le fait avec le joueur. Des travaux en cours sur ce milieu s'achèvent. La sève récoltée ne change pas :
// le chantier suivant attend toujours son seuil.
function domOuvrir(b) {
  if (G.proj && G.proj.b === b) G.proj = null; if (!G.seen.includes(b)) G.seen.push(b);
  SylveScene.finishWorks(b); unlocked.add(b); if (!G.unl.includes(b)) G.unl.push(b); agrMilieu(b); counts = SylveScene.counts();
  buildShop(); buildList(); buildChips(); buildHerb(); draw();
}
// r : { methode, crans, jachere }, chacun facultatif. methode null : la terre retourne au repos.
const domRegler = (b, r) => domFaire({ t: 'regler', b, met: r.methode === null ? '' : r.methode, cr: r.crans, ja: r.jachere });
const domBatir = (b, quoi) => domFaire({ t: 'batir', b, quoi });
// choix : pour « amont » et « emprises », le rang de la proposition à appliquer (0 par défaut).
function domRepondre(id, approche, choix) {
  if (approche === 'cueillette') { const c = domCueilletteCout(); if (G.rec < c) return domRefus({ ok: false, raison: 'recoltes' }); const r = domFaire({ t: 'repondre', id, ap: approche }); if (r.ok) { G.rec -= c; saveLocal(); } return r; }
  if (approche === 'amont' || approche === 'emprises') { const p = domD() && domD().si[id] ? domPropositions(id)[choix || 0] : null; if (!p) return domRefus({ ok: false, raison: 'choix' }); const r = domFaire({ t: 'repondre', id, ap: approche }); return r.ok ? domRegler(p.b, { crans: p.crans }) : r; }
  return domFaire({ t: 'repondre', id, ap: approche });
}
function domMonter() { const r = domFaire({ t: 'monter' }); if (r.ok && !r.chantier) domDire({ t: 'niveau', niveau: G.agr.dom.niv }); return r; }
function domRenvoyer() { const r = domFaire({ t: 'descendre' }); if (r.ok) domDire({ t: 'niveau', niveau: G.agr.dom.niv }); return r; }
const domDormir = () => domFaire({ t: 'dormir' }), domReveiller = () => domFaire({ t: 'reveiller' });
const domAcheter = id => domFaire({ t: 'savoir', id });

// ---------- pratiques visibles : LE SEUL POINT D'ENVOI vers SylveScene.pratique ----------
// { methode, emprise: part du milieu travaillée (0 à 1), saison: 0 à 3, betail: 0 à 1, amenagements, net }, ou null pour effacer. methode vaut null quand seul un
// aménagement est posé. Envoyé au démarrage, quand l'état change et à chaque entrée ou retour de visite (appelé par usureEnvoi(), js/jeu/aleas.js).
function pratiqueCompose(b) {
  const d = domD(), t = d && d.dort < 2 && isOpen(b) && !(DOMX.ouvre[b] > d.niv) ? d.terres[b] : null; if (!t) return null;
  const H = agrHorloge(G.agr.h), champ = b === 'friche' || b === 'prairie' || (t.cr && DOMX.methodes[t.met].produit === 'grain'), vue = champ && H.rang === 1 && H.part >= .5 ? 2 : H.rang; // la moisson et le foin tombent à la mi-été : le décor passe alors aux champs récoltés
  const m = t.cr ? DOMX.methodes[t.met] : null, am = (t.ban ? ['bande'] : []).concat(G.agr.h < t.cur ? ['curage'] : []).concat(Object.keys(t.am || {})); if (!m && !am.length) return null;
  return { methode: m ? t.met : null, emprise: m ? Math.round(t.cr * DOMX.part * 100) / 100 : 0, saison: vue, betail: m && H.rang !== 3 ? /* l'hiver, le troupeau est à l'étable */ Math.round(m.betail * t.cr / DOMX.crans[b] * 100) / 100 : 0, amenagements: am };
}
let pratiqueVue = {}, pratiqueMuet = false; // pratiqueMuet : du temps vient de passer sans le joueur, le prochain envoi ne joue aucun geste
// Le geste d'engin qui accompagne un changement, ou '' : semis au printemps et moisson à l'automne sur la friche, fauche à l'automne sur la prairie
// (sauf en pâturage, qui ne se fauche pas), curage quand il vient d'être fait. av, e : l'état d'avant et le nouveau. Seulement si le joueur a vu les deux.
function pratiqueGeste(b, av, e) {
  if (DOMX.ouvre[b]) return e ? pratiqueGeste2(b, av || { amenagements: [] }, e) : '';
  if (!av || !e) return '';
  if (b === 'mare') return e.amenagements.includes('curage') && !av.amenagements.includes('curage') ? 'curage' : '';
  if (!e.methode || av.methode !== e.methode || av.saison === e.saison) return '';
  return b === 'friche' ? ['semis', '', 'moisson', ''][e.saison] : b === 'prairie' && (e.saison === 2 && e.methode !== 'prairie-agro' || e.saison === 1 && e.methode === 'prairie-int') ? 'fauche' : '';
}
// Version 2, les six autres milieux. Une digue ou des fossés se creusent quand la méthode est choisie, un seuil s'efface quand il est commandé ; le reste suit la saison.
function pratiqueGeste2(b, av, e) {
  if (e.amenagements.includes('seuil') && !av.amenagements.includes('seuil')) return 'effacement';
  const m = (e.methode || '').split('-')[1], neuve = av.methode !== e.methode; if (!m) return '';
  if (neuve) return m !== 'int' ? '' : { tourbiere: 'drainage', marais: 'digue' }[b] || '';
  if (av.saison === e.saison) return '';
  if (b === 'montagne') return ['', 'montee', 'descente', ''][e.saison];
  if (b === 'marais') return m !== 'int' && e.saison === 2 ? 'repli' : ''; // les grandes marées d'automne
  if (b === 'tourbiere') return m === 'agro' && e.saison === 3 ? 'roseau' : '';
  return e.saison === 3 ? (b === 'bocage' && m === 'trad' ? 'plessage' : 'coupe') : b === 'foret' && m === 'int' && e.saison === 0 ? 'plantation' : '';
}
let pratiqueTour = 0; // un seul geste à la fois parmi les six milieux : chacun son tour d'une saison à l'autre
function pratiqueEnvoi(tout, net) {
  const muet = tout || net || pratiqueMuet || RMq.matches || document.hidden, gestes = []; pratiqueMuet = false;
  for (const b of DOMX.terres) {
    const e = pratiqueCompose(b), cle = JSON.stringify(e), av = pratiqueVue[b]; if (!tout && (av || 'null') === cle) continue;
    pratiqueVue[b] = cle; const g = muet ? '' : pratiqueGeste(b, av ? JSON.parse(av) : null, e); if (g) gestes.push([b, g]);
    if (e) e.net = !!net; scene3('pratique', b, e);
  }
  hameauEnvoi(net); foncEnvoi(net);
  const six = gestes.filter(x => DOMX.ouvre[x[0]]), un = six.length ? six[pratiqueTour++ % six.length] : null;
  for (const [b, g] of gestes.filter(x => !DOMX.ouvre[x[0]] || x === un)) scene3('geste', b, g); // toujours après l'envoi du nouvel état : le geste part de l'ancien aspect et découvre le nouveau
}

// ---------- hameau visible : le seul point d'envoi vers SylveScene.hameau (mêmes moments que les pratiques) ----------
let hameauVu = '';
function hameauEnvoi(net) {
  niveauxEnvoi(net); // halle, alignement, chantier du niveau suivant, ouvrages (js/jeu/niveaux.js) ; rien en version 1
  const d = domD(), e = d ? { niveau: d.niv, saison: agrHorloge(G.agr.h).rang, vitalite: Math.round(d.vit * 10) / 10, sommeil: d.dort > 1 } : { niveau: 0 }, cle = JSON.stringify(e);
  if (cle === hameauVu || (!hameauVu && !d)) return; hameauVu = cle; e.net = !!net; scene3('hameau', e);
}
