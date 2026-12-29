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
// niveau exigé : r.faut quand il n'est pas de 2 ; une raison sans texte dans les données garde une phrase neutre.
const domRefus = r => Object.assign({ texte: r.raison === 'niveau' && r.faut > 2 ? `Il faut un hameau de niveau ${r.faut}.` : DOMT.refus[r.raison] || (r.raison ? 'Ce n’est pas possible pour l’instant.' : '') }, r);
// ---------- version 2 (DOMAINE.version) : neuf territoires, niveaux 4 à 6 ----------
// Un texte des données, ou un repli neutre s'il n'est pas encore écrit : { nom } au moins.
const DOM_REPLIS = { produits: { bois: 'Bois', tourbe: 'Tourbe', roseau: 'Roseau', agneau: 'Agneau' }, niveaux: { 4: 'Bourg', 5: 'Pays', 6: 'Terroir reconnu' },
  savoirs: { haies: 'Gestion durable des haies', futaie: 'Futaie irrégulière', rives: 'Soin des rives', nappehaute: 'Cultures humides', estive: 'Conduite d’estive', herbus: 'Conduite des herbus' } };
const domProduit = p => DOMT.produits[p] || DOM_REPLIS.produits[p] || p, domTexte = (table, id) => (DOMT[table] && DOMT[table][id]) || { nom: (DOM_REPLIS[table] || {})[id] || (table === 'niveaux' ? 'Niveau ' + id : id) };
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
  if (n && m.tourbe) L.push({ id: 'tourbe', texte: `Chaque cran retire ${m.tourbe} unité${m.tourbe > 1 ? 's' : ''} de tourbe ancienne par an, sur 100. Elle ne revient pas.` });
  if (n && m.digue && n > (t.dg || 0)) L.push({ id: 'digue', texte: 'La digue reste, même sans culture. Chaque cran endigué demande un recul de digue pour redevenir marais.' });
  if (t.tb != null && t.cr && (DOMX.methodes[t.met] || {}).tourbe && !(n && m.tourbe) && t.tb < DOMX.tourbe.depart - 1) L.push({ id: 'remise', texte: 'La tourbière se remet en eau. Du phosphore peut en sortir pendant quelques années.' });
  return L;
}

// ---------- événements ----------
// { t: 'annee', bilan } ; { t: 'situation', id, ouvre | palier, monte | ferme } ; { t: 'mare', trouble } ; { t: 'curage' } ; { t: 'sommeil' } ; { t: 'reveil' } ;
// { t: 'accueil' } ; { t: 'niveau', niveau } ; { t: 'seuil', cle, de, vers } (changement d'état nommé) ; { t: 'action', action }. absent : arrivé pendant l'absence.
const domEcoutes = [];
let domEtats = null, domVuPas = -1, domAbs = null;
function domSuivre(f) { domEcoutes.push(f); return () => { const i = domEcoutes.indexOf(f); if (i >= 0) domEcoutes.splice(i, 1); }; }
function domDire(e) { for (const f of domEcoutes.slice()) try { f(e); } catch (err) { console.warn(err); } }
// Appelé par agrAvance() (js/jeu/renouveau.js) après chaque avance du domaine.
function domEvenements(L, absent) {
  if (absent) domAbsNote(L);
  for (const e of L) domDire(Object.assign({ absent: !!absent }, e));
  const D0 = domD(), pas = Math.floor(G.agr.h / DOMX.pas); if (!D0 || pas === domVuPas) return;
  domVuPas = pas; const g = ECO.domGrandeurs(G.agr, domCtx()), avant = domEtats; domEtats = domEtats || {};
  // Changement d'état nommé : annoncé quand le seuil est dépassé d'un point, pour qu'une valeur posée sur un seuil ne clignote pas.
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
// Peut-on accueillir le hameau ? { ok, raison, texte }
function domPeutAccueillir() { return G.agr.accueil ? domRefus({ ok: false, raison: 'deja' }) : G.runs < 1 ? domRefus({ ok: false, raison: 'renouveau' }) : { ok: true }; }
// Vue d'ensemble, légère : lisible à chaque tic.
function domResume() {
  const p = domPeutAccueillir(), A = G.agr, d = domD(); if (!d) return { accueilli: false, possible: p.ok, texte: p.texte || '' };
  const C = domCtx(), T = ECO.domTravail(d, C, A.h), N = ECO.domHameau(d, C, A.h, T), P = ECO.domPiliers(d, C, N), H = agrHorloge(A.h), F = ECO.domFertilite(A);
  return { accueilli: true, possible: false, sommeil: ['non', 'bientot', 'oui', 'reveil'][d.dort], niveau: d.niv, nom: domTexte('niveaux', d.niv).nom, niveauMax: DOMX.niveaux, an: H.an, saison: H.saison.id, part: H.part,
    vivres: d.viv, plafond: Math.max(DOMX.grenier[1], DOMX.grenier[0] * N.besoins), besoins: N.besoins, recolte: N.total, produits: N.prod, variete: { a: N.produits, faut: DOMX.hameau[d.niv].variete }, couverture: N.couv, vitalite: d.vit, anneesCouvertes: d.plein, perduAnnee: d.an.pe,
    bras: { dispo: T.bras, demande: Math.max(...T.dem), parSaison: T.dem.slice() }, piliers: Object.fromEntries(DOM_PILIERS.map(k => [k, { nom: DOMT.piliers[k].nom, v: P[k], etat: domNomEtat(P[k]) }])), etatLisse: F.lisse, fertilite: F.total, mareTrouble: !!d.tr, situations: Object.keys(d.si), gardes: ECO.domGardes(d) };
}
// Une grandeur : { cle, nom, v, etat, sens: -1 | 0 | 1, dansUnAn, vers: état suivant ou null, dans: secondes ou null }. null si la clé n'existe pas.
function domGrandeur(cle) {
  const r = domPrevision()[cle], q = cle.split('.'); if (!r || (q[1] === 'azote' && !DOMX.azote.includes(q[0]))) return null;
  return { cle, nom: (q[0] === 'domaine' ? DOMT.piliers : DOMT.jauges)[q[1]].nom, v: r.v, etat: domNomEtat(r.v), sens: r.sens, dansUnAn: r.an, vers: r.vers == null ? null : DOMT.etats[r.vers], dans: r.dans };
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
  const t = d.terres[b], C = domCtx(), T = ECO.domTravail(d, C, G.agr.h), r = isOpen(b) && d.dort === 0 && !(DOMX.ouvre[b] > d.niv) ? ECO.domRendement(d, b, G.agr.h, T) : null, F = r && DOMX.familles[DOMX.methodes[t.met].fam];
  return Object.assign(m, { methode: t.met || null, crans: t.cr, jachere: t.ja || 0, cransMax: ECO.domPlace(t, b, t.met), endigues: t.dg || 0, tourbe: b === 'tourbiere' ? domTourbe() : null, verrou: DOMX.ouvre[b] > d.niv ? { niveau: DOMX.ouvre[b], texte: domRefus({ raison: 'niveau', faut: DOMX.ouvre[b] }).texte } : null, jacherePossible: b === DOMX.jachere.b, travailles: T.cre[b], repos: d.dort !== 0 || !isOpen(b) || DOMX.ouvre[b] > d.niv,
    methodes: Object.keys(DOMX.methodes).filter(k => DOMX.methodes[k].b === b).map(k => { const x = DOMX.methodes[k]; return Object.assign({ id: k, famille: x.fam, familleNom: DOMT.familles[x.fam].nom, bras: x.bras, produit: x.produit, terroir: !!x.terroir, savoir: x.savoir || null, ouverte: !x.savoir || d.sav.includes(x.savoir), active: t.met === k, cransMax: ECO.domPlace(t, b, k), milieuCompte: x.nature !== 0, avertit: domAvertit(b, k, Math.max(1, t.cr)) }, domTexte('methodes', k)); }),
    // la somme bornée (de 0,25 à 1,6) que la fiche peut montrer telle quelle : milieu et montée en régime sont des parts (+0,18 = +18 %)
    rendement: r ? { produit: domProduit(r.produit), lignes: [{ nom: 'Milieu', part: r.milieu }].concat(F.regime[0] < 1 ? [{ nom: 'Montée en régime', part: r.regime }] : []), brut: r.brut, charges: r.charges, net: r.net, terroir: r.terroir, algues: r.algues < 1, pertes: r.pertes, an: r.an } : null,
    amenagements: Object.keys(DOMX.amenagements).filter(k => DOMX.amenagements[k].terres.includes(b)).map(k => { const essai = ECO.domApercu(G.agr, C, { t: 'batir', b, quoi: k }, 0); return Object.assign({ id: k, cout: DOMX.amenagements[k].vivres, fait: t.am ? k !== 'recul' && t.am[k] != null : k === 'bande' ? !!t.ban : G.agr.h < t.cur, prevu: k === 'curage' && !!t.cp, possible: essai.ok, refus: essai.ok ? '' : domRefus(essai).texte }, domTexte('amenagements', k)); }) });
}
// D'où vient un chiffre : [{ nom, v, unite: 'points' | 'part' | 'vivres' | 'facteur', b? }], dans l'ordre de poids. Clés de grandeur, plus « friche.recolte », « seve.<milieu> » et « fertilite ».
function domCauses(cle) {
  const d = domD(), A = G.agr; if (!d) return []; const [b, k] = cle.split('.'), C = domCtx(), T = ECO.domTravail(d, C, A.h), tri = L => L.filter(x => Math.abs(x.v) > .05).sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const N0 = { socle: 'Ce que tu as laissé ici (mémoire du milieu)', methode: 'Méthode en place', jachere: 'Jachère', sauvage: 'Terres sauvages, ici et chez les voisins', etat: 'État du milieu', mosaique: 'Usage léger et varié', charge: 'Terre et phosphore reçus', amenagement: 'Aménagement', digue: 'Digue', tourbe: 'Tourbe perdue, pour de bon', situation: 'Situation en cours' };
  const flux = q => ECO.domCausesCharge(A, C, b, q).map(x => ({ nom: x.voie === 'vase' ? `Vase : ${bName(x.de)}` : x.voie === 'place' ? 'Ce que ce milieu émet lui-même' : x.voie === 'air' ? `${bName(x.de)}, par l’air` : `${bName(x.de)}, par l’eau`, v: x.part, unite: 'part', b: x.de, voie: x.voie }));
  if (cle === 'fertilite') { const F = ECO.domFertilite(A); return [{ nom: 'Niveau du hameau', v: F.niveau, unite: 'facteur' }, { nom: 'État du domaine sur deux ans', v: F.etat, unite: 'facteur' }, { nom: 'Hameau nourri (vitalité)', v: F.vitalite, unite: 'part' }]; }
  if (b === 'seve') { const x = d.mil[k]; return x ? [{ nom: 'État du milieu', v: ECO.domEtatMilieu(x, k), unite: 'points', b: k }, { nom: 'Hameau nourri (vitalité)', v: d.vit, unite: 'part' }, { nom: 'Facteur de sève', v: d.dort > 1 ? 1 : ECO.domFacteur(ECO.domEtatMilieu(x, k), d.vit, G.mode), unite: 'facteur' }] : []; }
  if (b === 'domaine') {
    const H = ECO.domHameau(d, C, A.h, T), P = ECO.domPiliers(d, C, H), L = ECO.domCompte(d, C), w = L.reduce((q, x) => q + ECO.CARTE.arpents[x], 0);
    if (k === 'etat') return DOM_PILIERS.slice(0, 4).map(p => ({ nom: DOMT.piliers[p].nom, v: P[p], unite: 'points' })).sort((x, y) => x.v - y.v);
    if (k === 'appro') return [{ nom: 'Besoins en Vivres couverts', v: H.couv, unite: 'part' }, { nom: 'Produits différents', v: H.variete, unite: 'part' }];
    const val = x => { const m = d.mil[x]; return k === 'soutien' ? m.sol : k === 'culturel' ? m.pay : (m.eau + m.aux + 100 - ECO.domPire(m, x)) / 3; };
    const R = L.map(x => ({ nom: bName(x), v: val(x), unite: 'points', b: x, poids: ECO.CARTE.arpents[x] / w })).sort((x, y) => y.poids - x.poids);
    if (k === 'regulation' && P.maillon) R.unshift({ nom: `${bName(P.maillon)} : le milieu le plus chargé fixe la limite`, v: P.regulation, unite: 'points', b: P.maillon });
    if (k === 'culturel' && H.terroirs) R.push({ nom: 'Produits de terroir', v: Math.min(DOMX.paysage.terroirMax, DOMX.paysage.terroir * H.terroirs), unite: 'points' }); return R;
  }
  if (!d.mil[b]) return [];
  if (k === 'recolte') { const r = d.terres[b] && d.dort === 0 && isOpen(b) ? ECO.domRendement(d, b, A.h, T) : null; return r ? [{ nom: 'Rendement brut par arpent', v: r.brut, unite: 'vivres' }, { nom: 'dont l’état du milieu', v: r.milieu, unite: 'part' }, { nom: 'dont la montée en régime', v: r.regime, unite: 'part' }, { nom: 'Charges par arpent', v: -r.charges, unite: 'vivres' }, { nom: 'Surface travaillée, en crans', v: T.cre[b], unite: 'facteur' }] : []; }
  if (k === 'terre') return flux(d.mil[b].te > d.mil[b].ph ? 'te' : 'ph'); if (k === 'azote') return DOMX.azote.includes(b) ? flux('az') : [];
  if (k === 'etat') { const m = d.mil[b]; return [['sol', m.sol], ['aux', m.aux], ['eau', m.eau]].map(x => ({ nom: DOMT.jauges[x[0]].nom, v: x[1], unite: 'points' })).concat([{ nom: DOMT.jauges.terre.nom, v: 100 - Math.max(m.ph, m.te), unite: 'points' }], DOMX.azote.includes(b) ? [{ nom: DOMT.jauges.azote.nom, v: 100 - m.az, unite: 'points' }] : []).sort((x, y) => x.v - y.v); }
  const c = ECO.domCibles(A, C, b, T)[k]; return c ? tri(Object.keys(c).filter(n => n !== 'cible').map(n => ({ nom: n === 'socle' && k === 'pay' ? 'Base' : N0[n], v: c[n], unite: 'points' }))) : [];
}
// Aperçu avant validation. a : un changement, sous la forme de domRegler ({ b, methode, crans, jachere }) ou { b, amenagement }.
// Rend { ok, maintenant: { avant, apres }, dansUnAn: { sans, avec }, changements: [{ cle, nom, sans, avec, etatSans, etatAvec }] } ; les écarts de plus d'un point, du plus grand au plus petit.
function domApercu(a, ans) {
  const x = a.amenagement ? { t: 'batir', b: a.b, quoi: a.amenagement } : { t: 'regler', b: a.b, met: a.methode === null ? '' : a.methode, cr: a.crans, ja: a.jachere }, r = domD() ? ECO.domApercu(G.agr, domCtx(), x, ans || 1) : { ok: false, raison: 'hameau' }; if (!r.ok) return domRefus(r);
  const s = r.avantPlusTard.grandeurs, v = r.apresPlusTard.grandeurs, L = Object.keys(v).filter(c => Math.abs(v[c] - s[c]) >= 1 && (c[0] === 'd' || isOpen(c.split('.')[0]))).map(c => { const q = c.split('.'); return { cle: c, nom: q[0] === 'domaine' ? DOMT.piliers[q[1]].nom : `${bName(q[0])} : ${DOMT.jauges[q[1]].nom}`, sans: s[c], avec: v[c], etatSans: domNomEtat(s[c]), etatAvec: domNomEtat(v[c]) }; });
  const vue = y => ({ recolte: y.vivres, bras: y.bras, demande: y.demande, grenier: y.grenier, fertilite: y.fertilite, crans: y.cre });
  return { ok: true, avertit: a.amenagement ? [] : domAvertit(a.b, a.methode === undefined ? domD().terres[a.b].met : a.methode || '', a.crans), maintenant: { avant: vue(r.avant), apres: vue(r.apres) }, dansUnAn: { sans: vue(r.avantPlusTard), avec: vue(r.apresPlusTard) }, changements: L.sort((p, q) => Math.abs(q.avec - q.sans) - Math.abs(p.avec - p.sans)) };
}
// Conditions du niveau suivant : { niveau, nom, pret, conditions: [{ id, texte, a, faut, ok }] } ; null au dernier niveau ou sans hameau.
function domConditions() {
  const d = domD(), K = d && ECO.domCroissance(G.agr, domCtx()); if (!K) return null;
  const T = { annees: n => `Besoins couverts pendant ${n} année${n > 1 ? 's' : ''} de suite`, terres: n => `${n} territoires travaillés`, reserve: n => `${fr(n)} Vivres de réserve, apportés aux nouveaux foyers`, etat: n => `État du domaine d’au moins ${n}, en moyenne sur deux années` };
  return { niveau: d.niv + 1, nom: domTexte('niveaux', d.niv + 1).nom, pret: d.dort === 0 && K.every(x => x.ok), conditions: K.map(x => Object.assign({ texte: T[x.id](x.faut) }, x)), apporte: { bras: DOMX.hameau[d.niv + 1].bras, besoins: DOMX.hameau[d.niv + 1].vivres, variete: DOMX.hameau[d.niv + 1].variete, garde: ECO.domGardes({ niv: d.niv + 1 }).slice(-1)[0], ouvre: DOMX.terres.filter(b => DOMX.ouvre[b] === d.niv + 1) } };
}
// Fertilité du pays : { total, humus: gain du Renouveau maintenant, sans: le même gain sans hameau, causes }.
const domFertiliteDetail = () => ({ total: domFertilite(), lisse: ECO.domFertilite(G.agr).lisse, humus: humusGain(), sans: humusFor(G.total), causes: domCauses('fertilite') });
// Le changement le plus simple pour une situation : un cran de moins en amont (algues), ou un cran de plus (greniers). [] si rien n'aide.
function domPropositions(id) {
  const d = domD(), C = domCtx(), L = [], T = ECO.domTravail(d, C, G.agr.h); if (!d || d.dort) return L;
  if (id === 'algues') { const P = {}; for (const x of ECO.domCausesCharge(G.agr, C, 'mare', 'ph')) if (d.terres[x.de] && d.terres[x.de].cr > 0 && x.voie !== 'vase') P[x.de] = (P[x.de] || 0) + x.part; for (const b of Object.keys(P).sort((x, y) => P[y] - P[x]).slice(0, 2)) L.push({ b, crans: d.terres[b].cr - 1, part: P[b], texte: `${bName(b)} : un cran de moins` }); return L; }
  const base = ECO.domHameau(d, C, G.agr.h, T).total;
  for (const b of DOMX.terres) { const t = d.terres[b]; if (!t.met || t.cr + (t.ja || 0) >= DOMX.crans[b] || !isOpen(b)) continue; const r = ECO.domApercu(G.agr, C, { t: 'regler', b, cr: t.cr + 1 }, 0), g = r.ok ? r.apres.vivres - base : 0; if (g > .5) L.push({ b, crans: t.cr + 1, gain: g, texte: `${bName(b)} : un cran de plus` }); }
  return L.sort((x, y) => y.gain - x.gain).slice(0, 2);
}
const domCueilletteCout = () => rates().A * DOMX.cueillette.secondes;
const domTexteSituation = id => DOMT.situations[id] || { nom: id, d: '', sortie: '', faits: [], paliers: DOMT.situations.algues.paliers, approches: Object.fromEntries((DOMX.reponses[id] || []).map(k => [k, { nom: k, d: '' }])) };
// Situations en cours : textes (js/data.js), avancement de 0 à 100, palier, et réponses avec ce qui les empêche.
function domSituations() {
  const d = domD(); if (!d) return [];
  return Object.keys(d.si).map(id => { const s = d.si[id], S = domTexteSituation(id), n = Math.min(3, Math.floor(s.p / 25)), P = domPropositions(id);
    return { id, nom: S.nom, d: S.d, sortie: S.sortie, faits: S.faits, avancement: s.p, palier: n, palierNom: S.paliers[n], approche: s.ap, approches: Object.keys(S.approches).map(k => { let raison = ''; if (DOMX.version > 1 && !['algues', 'greniers'].includes(id)) { const r = ECO.domApercu(G.agr, domCtx(), { t: 'repondre', id, ap: k }, 0); if (!r.ok) return Object.assign({ id: k, active: s.ap === k, possible: false, refus: domRefus(r).texte }, S.approches[k]); }
      if (k === 'curer' && d.niv < DOMX.amenagements.curage.niveau) raison = 'niveau'; if ((k === 'amont' || k === 'emprises') && !P.length) raison = 'choix'; if (k === 'cueillette') { if (d.cue === Math.floor(G.agr.h / SEASON_T) + 1) raison = 'saison'; else if (G.rec < domCueilletteCout()) raison = 'recoltes'; }
      return Object.assign({ id: k, active: s.ap === k, possible: !raison, refus: raison ? DOMT.refus[raison] : '' }, S.approches[k], k === 'cueillette' ? { cout: domCueilletteCout(), vivres: DOMX.cueillette.vivres } : k === 'curer' ? { coutVivres: DOMX.amenagements.curage.vivres } : k === 'amont' || k === 'emprises' ? { propositions: P } : {}); }) }; });
}
const domSavoirs = () => Object.keys(DOMX.savoirs).map(id => { const S = DOMX.savoirs[id], d = domD(), acquis = !!d && d.sav.includes(id); return Object.assign({ id, cout: S.cout, niveau: S.niveau, methode: S.methode, acquis, possible: !!d && !acquis && d.niv >= S.niveau && G.humus >= S.cout, refus: acquis ? '' : !d ? DOMT.refus.hameau : d.niv < S.niveau ? domRefus({ raison: 'niveau', faut: S.niveau }).texte : G.humus < S.cout ? DOMT.refus.humus : '' }, domTexte('savoirs', id)); });
// Bilans des dernières années (quatre au plus), la plus récente d'abord. compte : l'année compte pour les conditions et l'état lissé.
const domBilanLu = x => ({ an: x.an, compte: !!x.ok, niveau: x.niv, etat: { v: x.e, etat: domNomEtat(x.e) }, piliers: { soutien: x.so, appro: x.ap, regulation: x.re, culturel: x.cu }, couverture: x.co, recolte: x.pr, perdu: x.pe, produits: DOMX.version > 1 ? Object.fromEntries(['grain', 'lait', 'poisson', 'bois', 'tourbe', 'roseau', 'agneau'].map(p => [p, x[p.slice(0, 2)] || 0])) : { grain: x.gr, lait: x.la, poisson: x.po } });
const domBilans = () => { const d = domD(); return d ? d.bil.map(domBilanLu).reverse() : []; };
// Bilan écologique de chaque milieu : ce que laisserait un Renouveau fait maintenant. Lisible sans hameau.
// [{ id, nom, ouvert, note (null : pas encore noté), detail (cinq composantes), memoire, provisoire, memoireApres, socle: [Sol vivant, Vie auxiliaire, Eau] }]
function domNotes() {
  const N = agrNotes(), A = G.agr, an = agrAnnee(A);
  return ORDER.map(b => { const m = A.mem[b] || null, n = N[b] || null, r = b in N ? agrMemoire(m, n ? n.note : null, A.cyc, an) : m; return { id: b, nom: bName(b), ouvert: isOpen(b), note: n ? n.note : null, detail: n, memoire: m ? m.m : null, provisoire: !m || m.prov > 0, memoireApres: r ? r.m : null, socle: ECO.domSocle(A.mem, b, G.mode) }; });
}

// ---------- agir ----------
// Chaque action rend { ok: true, … } ou { ok: false, raison, texte }. Elle enregistre la partie et prévient les écoutes (t: 'action').
function domFaire(a) {
  const r = domD() ? ECO.domAgir(G.agr, domCtx(), a) : { ok: false, raison: 'hameau' }; if (!r.ok) return domRefus(r);
  if (r.humus) G.humus -= r.humus; domPrevCle = ''; usureEnvoi(); saveLocal(); domDire({ t: 'action', action: a }); return r;
}
function domAccueillir() {
  const p = domPeutAccueillir(); if (!p.ok) return p;
  agrAccueillir(); domEtats = null; domVuPas = -1; domPrevCle = ''; usureEnvoi(); saveLocal(); domDire({ t: 'accueil' }); return { ok: true };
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
function domMonter() { const r = domFaire({ t: 'monter' }); if (r.ok) domDire({ t: 'niveau', niveau: G.agr.dom.niv }); return r; }
function domRenvoyer() { const r = domFaire({ t: 'descendre' }); if (r.ok) domDire({ t: 'niveau', niveau: G.agr.dom.niv }); return r; }
const domDormir = () => domFaire({ t: 'dormir' }), domReveiller = () => domFaire({ t: 'reveiller' });
const domAcheter = id => domFaire({ t: 'savoir', id });

// ---------- pratiques visibles : LE SEUL POINT D'ENVOI vers SylveScene.pratique ----------
// { methode, emprise: part du milieu travaillée (0 à 1), saison: 0 à 3, betail: 0 à 1, amenagements, net }, ou null pour effacer. methode vaut null quand seul un
// aménagement est posé. Envoyé au démarrage, quand l'état change et à chaque entrée ou retour de visite (appelé par usureEnvoi(), js/jeu/aleas.js).
function pratiqueCompose(b) {
  const d = domD(), t = d && d.dort < 2 && isOpen(b) && !(DOMX.ouvre[b] > d.niv) ? d.terres[b] : null; if (!t) return null;
  const m = d.dort === 0 && t.cr ? DOMX.methodes[t.met] : null, am = (t.ban ? ['bande'] : []).concat(G.agr.h < t.cur ? ['curage'] : []).concat(Object.keys(t.am || {})); if (!m && !am.length) return null;
  return { methode: m ? t.met : null, emprise: m ? Math.round(t.cr * DOMX.part * 100) / 100 : 0, saison: agrHorloge(G.agr.h).rang, betail: m ? Math.round(m.betail * t.cr / DOMX.crans[b] * 100) / 100 : 0, amenagements: am };
}
let pratiqueVue = {};
function pratiqueEnvoi(tout, net) {
  for (const b of DOMX.terres) {
    const e = pratiqueCompose(b), cle = JSON.stringify(e); if (!tout && (pratiqueVue[b] || 'null') === cle) continue;
    pratiqueVue[b] = cle; if (e) e.net = !!net; scene3('pratique', b, e);
  }
}
