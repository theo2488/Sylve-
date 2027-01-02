// Sylve, le jeu : foncier.
// Façade du foncier (ouvrages, parcelles, actions sur les milieux) : ce que l'interface lit et ce qu'elle peut faire. AUCUN affichage ici.
// Les règles et les nombres sont dans js/economy.js (FONCIER, foncier…, fon…, parc…), les textes et les faits sourcés dans js/data-ouvrages.js (SYLVE.foncier).
// L'interrupteur est FONCIER.ouvert, qui demande aussi DOMAINE.version 2. Fermé : foncOn() est faux, rien de ce fichier ne s'exécute, ni ne s'affiche, ni ne s'enregistre.
// Lire : foncBourse, foncOuvrages, foncOuvrage, foncParcelles, foncParcelle, foncActions, foncLancements, foncApercu, foncFaim, foncChantier. Agir : foncVerser,
//        foncFaire (ouvrage, retirer, parcelle, travailler, reconvertir, action, annuler). Une parcelle se nomme par son repère sur le plan (D3, B1…).
'use strict';

const FONX = ECO.FONCIER, FONT = D.foncier;
const foncOn = () => ECO.foncierOuvert();
// L'état du foncier (D.fo), ou null : fermé, ou hameau pas encore accueilli. Il naît d'ordinaire au premier pas du domaine ; ici, avant ce pas.
function foncF() { const d = foncOn() ? domD() : null; if (!d) return null; if (!d.fo) { d.fo = ECO.foncierNeuf(); ECO.domAgir(G.agr, domCtx(), { t: 'verser', seve: 0 }); /* refusé, mais les jetons du niveau atteint tombent */ } return d.fo; }
// La saison du domaine, comptée depuis le début (les dates du foncier sont des numéros de saison) ; et les secondes qui restent avant le début de la saison k.
const foncSaison = () => Math.floor(G.agr.h / SEASON_T + 1e-9), foncReste = k => Math.max(0, k * SEASON_T - G.agr.h);

// ---------- pourquoi c'est refusé ----------
// raison : celle que rendent les règles ; a : la décision refusée. Les nombres viennent des règles.
function foncRefus(raison, a) {
  const T = FONT.refus, t = a && T[a.t + '.' + raison] || T[raison], niv = foncNiveauFaut(a); if (!raison) return '';
  return (raison === 'niveau' && niv ? T.niveauFaut : t || 'Ce n’est pas possible pour l’instant.').replace('{n}', niv || '').replace('{quoi}', foncFautNom(a)).replace('{saison}', a && a.t === 'action' && FONX.actions[a.id] ? DOMUI_QUAND[FONX.actions[a.id].s] : '');
}
// Le niveau du village qui lève un refus « niveau », ou 0.
function foncNiveauFaut(a) {
  if (!a) return 0; const f = foncF();
  if (a.t === 'ouvrage' && FONX.ouvrages[a.id]) return Math.max(FONX.niveau, FONX.ouvrages[a.id].n);
  if (a.t === 'parcelle') { const n = f ? Object.keys(f.p).length : 0, k = FONX.parcelles.findIndex(x => x > n); return k < 0 ? 0 : k; }
  if (a.t === 'action' && FONX.actions[a.id]) { const q = FONX.actions[a.id]; return Math.max(q.n, DOMX.ouvre[q.b] || 0); } return 0;
}
function foncFautNom(a) { const q = a && (a.t === 'ouvrage' ? FONX.ouvrages[a.id] : a.t === 'action' ? FONX.actions[a.id] : null); return q && q.faut ? FONT.ouvrages[q.faut].nom : ''; }

// ---------- essayer sans rien changer ----------
// Une copie du domaine. riche : avec de quoi payer, pour lire la raison du refus qui ne tient pas au prix.
function foncCopie(riche) { const A = { accueil: 1, h: G.agr.h, mem: G.agr.mem, dom: JSON.parse(JSON.stringify(G.agr.dom)) }; if (riche && A.dom.fo) { A.dom.fo.s = 1e300; A.dom.fo.g += 1e6; } return A; }
function foncEssai(a, riche) { if (!foncF()) return { ok: false, raison: 'foncier' }; return ECO.domAgir(foncCopie(riche), domCtx(), a); }

// ---------- la bourse ----------
// jetons : à dépenser ; gagnes : le total du classement, qui ne recule jamais ; cote : sève mise de côté ; main : la sève que l'on a en ce moment.
function foncBourse() { const d = domD(), f = foncF(); return f ? { jetons: Math.floor(ECO.foncierDispo(d) + 1e-9), exact: ECO.foncierDispo(d), gagnes: d.jet, cote: f.s, main: G.seve } : null; }
// Ce qu'il manque pour un prix { jetons, seve } : la sève mise de côté sert d'abord, celle que l'on a en main complète.
function foncManque(p) { const B = foncBourse(), v = Math.max(0, p.seve * .9995 - B.cote); return { jetons: Math.max(0, p.jetons - Math.floor(B.exact + 1e-9)), seve: Math.max(0, v - B.main), verse: v, part: p.seve > 0 ? Math.min(1, (B.cote) / p.seve) : 1 }; }
const foncPayable = p => { const m = foncManque(p); return !m.jetons && !m.seve; };
const foncPrix = a => { const f = foncF(); return a.t === 'ouvrage' ? ECO.fonPrixOuvrage(f, a.id) : a.t === 'parcelle' ? ECO.fonPrixParcelle(f) : null; };

// ---------- ouvrages ----------
// etat : 'bati' (et plus rien à ajouter), 'possible', 'cher' (il manque des jetons ou de la sève) ou 'ferme' (raison, texte).
function foncOuvrage(id) {
  const X = FONX.ouvrages[id], T = FONT.ouvrages[id], f = foncF(); if (!X || !f) return null;
  const n = (f.o[id] || [0])[0], max = X.max || 1, a = { t: 'ouvrage', id }, r = n < max ? foncEssai(a, true) : { ok: false, raison: 'fait' }, prix = n < max ? foncPrix(a) : null;
  return Object.assign({ id, n, max, prix, pose: f.o[id] ? f.o[id][1] : 0, etat: r.ok ? foncPayable(prix) ? 'possible' : 'cher' : r.raison === 'fait' ? 'bati' : 'ferme', raison: r.raison || '', refus: r.ok ? '' : foncRefus(r.raison, a), effets: foncEffets(X), rend: n ? FONX.rend * Math.round(X.j * (1 + FONX.suite * (n - 1))) : 0 }, T, { regle: X });
}
const foncOuvrages = () => Object.keys(FONX.ouvrages).map(foncOuvrage);
const foncPlaces = () => { const d = domD(); return { a: ECO.foncierNb(foncF()), max: FONX.places[d.niv] }; };
// Un nombre signé, avec ses décimales utiles : « +1,5 », « −0,25 ».
const foncNb = (x, d) => { const v = Math.abs(x), p = d == null ? v % 1 < 1e-9 ? 0 : Math.abs(v * 10 % 1) < 1e-9 ? 1 : 2 : d; return (x < 0 ? '−' : '+') + fr(v, p); }, foncPc = x => foncNb(x * 100, Math.abs(x * 100 % 1) > .01 ? 1 : 0) + ' %';
const FONC_JAUGES = { sol: 'sol', aux: 'aux', eau: 'eau', pay: 'pay' }, FONC_CHARGES = { az: 'azote', ph: 'phosphore', te: 'terre emportée' };
// Les effets d'un ouvrage, en lignes courtes : [{ t (texte), s : 1 bon, -1 moins bon, 0 neutre }]. Rien n'est écrit à la main : tout vient des règles.
function foncEffets(X) {
  const L = [], add = (t, s) => L.push({ t, s: Math.sign(s) });
  if (X.bras) add(`${foncNb(X.bras)} bras`, X.bras); if (X.viv) add(`${foncNb(X.viv)} Vivres par an`, 1); if (X.bes) add(`${foncNb(X.bes)} Vivres à trouver chaque année`, -1);
  for (const p in X.prod) add(`${foncPc(X.prod[p])} sur ${p === 'tous' ? 'toutes les récoltes' : 'les récoltes de type « ' + domProduit(p).toLowerCase() + ' »'}`, X.prod[p]);
  for (const b in X.terre) add(`${foncPc(X.terre[b])} de récolte, ${bName(b).toLowerCase()}`, X.terre[b]); for (const b in X.seve) add(`${foncPc(X.seve[b])} de sève, ${bName(b).toLowerCase()}`, X.seve[b]);
  if (X.em) add(`${foncPc(X.em)} d’Émerveillement`, 1); if (X.hu) add(`${foncPc(X.hu)} d’Humus au Renouveau`, 1); if (X.gr) add(`${foncPc(X.gr)} de place au grenier`, 1); if (X.jet) add(`${foncNb(X.jet)} jeton par année qui en donne déjà`, 1);
  if (X.kraken) add('le Kraken se montre un peu plus souvent', 0);
  for (const b in X.pts) for (const j in X.pts[b]) { const v = X.pts[b][j] * FONX.pose; add(FONC_CHARGES[j] ? `${bName(b)} : ${v < 0 ? 'moins' : 'plus'} de ${FONC_CHARGES[j] === 'azote' ? 'nitrate' : FONC_CHARGES[j]} (${foncNb(v)} en ${FONX.pose} ans)` : `${bName(b)} : ${foncNb(v)} pour « ${DOMT.jauges[j].nom} » en ${FONX.pose} ans`, FONC_CHARGES[j] ? -v : v); }
  return L;
}

// ---------- parcelles ----------
const FONC_IDS = Object.keys(FONT.parcelles), foncNb14 = () => Object.keys(foncF().p).length;
// La part de sa surface qu'une parcelle travaille, et le bonus de sève et d'Émerveillement qu'elle donne en ce moment (parts ajoutées).
function foncApport(id) { const d = domD(), T = ECO.domTravail(d, domCtx(), G.agr.h), moins = JSON.parse(JSON.stringify(d.fo)); delete moins.p[id]; const a = ECO.parcBonus(d, T), b = ECO.parcBonus({ fo: moins }, T); return { seve: a.seve - b.seve, emerv: a.emerv - b.emerv, cre: T.parc.cre[id] || 0 }; }
// etat : 'acquise', 'achetable', 'chere', 'bloquee' (texte : la condition qui manque) ou 'vierge' (elle ne touche encore aucune terre à toi).
// milieux : les neuf, chacun avec sa raison : faisable 'facile', 'chantier' ou '' (impossible) ; libre : on peut le choisir maintenant ; refus : sinon pourquoi.
function foncParcelle(id) {
  const z = FONX.terres[id], T = FONT.parcelles[id], f = foncF(), q = f && f.p[id]; if (!z || !f) return null;
  const milieux = ORDER.map(b => { const k = z.b[b], r = k == null || q ? null : foncEssai({ t: 'parcelle', id, b }, true); return { b, nom: bName(b), raison: T.raisons[b], faisable: k == null ? '' : k ? 'chantier' : 'facile', saisons: k == null ? 0 : FONX.ouverture[k], ouvert: isOpen(b) && !(DOMX.ouvre[b] > domD().niv), libre: !!(r && r.ok), refus: r && !r.ok ? r.raison : '' }; });
  const base = { id, nom: T.nom, sol: T.sol, arpents: z.ar, voisines: z.v, milieux, riviere: FONX.riviere.includes(id), etang: FONX.cotieres.includes(id), vers: z.eau };
  if (q) { const s = foncSaison(), pret = s >= q.fin, e = ECO.domEtatMilieu(q.x, q.b); return Object.assign(base, { etat: 'acquise', b: q.b, pret, dans: pret ? 0 : foncReste(q.fin), methode: q.m || null, crans: q.cr, change: !q.ch, v: e, note: domNomEtat(e), jauges: q.x, apport: pret ? foncApport(id) : null }); }
  const v = z.v.some(x => x === 'B2' || x === 'B4' || f.p[x]), prix = foncPrix({ t: 'parcelle' }), a = { t: 'parcelle', id };
  if (!v) return Object.assign(base, { etat: 'vierge', prix, texte: FONT.refus['parcelle.voisine'] });
  if (!milieux.some(m => m.libre)) { const p = milieux.filter(m => m.faisable), r = p.some(m => m.refus === 'niveau') ? 'niveau' : 'ferme'; return Object.assign(base, { etat: 'bloquee', prix, raison: r, texte: r === 'niveau' ? foncRefus('niveau', a) : FONT.refus['parcelle.ferme'].replace('{milieux}', p.map(m => m.nom).join(', ')) }); }
  return Object.assign(base, { etat: foncPayable(prix) ? 'achetable' : 'chere', prix, texte: '' });
}
const foncParcelles = () => FONC_IDS.map(foncParcelle);
// Les cartes de méthode d'une parcelle : celles de son milieu, sans l'extraction de la tourbe.
function foncMethodes(id) { const q = foncF().p[id], d = domD(); return q ? Object.keys(DOMX.methodes).filter(k => DOMX.methodes[k].b === q.b && !DOMX.methodes[k].extrait).map(k => { const x = DOMX.methodes[k]; return Object.assign({ id: k, familleNom: DOMT.familles[x.fam].nom, bras: x.bras, produit: x.produit, terroir: !!x.terroir, savoir: x.savoir || null, ouverte: !x.savoir || d.sav.includes(x.savoir), active: q.m === k }, domTexte('methodes', k)); }) : []; }

// ---------- actions sur les milieux ----------
const foncLancements = () => { const d = domD(), f = foncF(), an = foncSaison() - agrHorloge(G.agr.h).rang, L = Object.keys(f.a).filter(x => FONX.actions[x] && f.a[x] >= an && !(x === 'embacle' && !f.a.embaclef)); return { a: L.length, max: FONX.lancements[d.niv], faites: L }; };
function foncAction(id) {
  const X = FONX.actions[id], T = FONT.actions[id], f = foncF(); if (!X || !f) return null; const r = ECO.foncierActionRefus(G.agr, domCtx(), id), k = foncSaison(), vu = f.a[id] != null && !(id === 'embacle' && !f.a.embaclef) ? k - f.a[id] : null;
  return Object.assign({ id, b: X.b, saison: X.s, possible: !r, raison: r, refus: foncRefus(r, { t: 'action', id }), il_y_a: vu, reprise: vu != null && vu < X.repos * 4 ? foncReste(f.a[id] + X.repos * 4) : 0, active: vu != null && vu < 4 * foncDuree(X), effets: foncEffetsAction(X) }, T, { regle: X });
}
const foncActions = () => Object.keys(FONX.actions).map(foncAction);
// La plus longue durée d'effet d'une action, en années.
const foncDuree = X => Math.max(0, ...Object.values(X.cible || {}).map(v => v[1]), X.rend ? X.rend[2] : 0, X.emis ? X.emis[2] / 4 : 0, X.ret ? X.ret[3] : 0), foncAns = n => n < 1 ? `${fr(n * 4)} saison${n * 4 >= 2 ? 's' : ''}` : `${fr(n)} an${n >= 2 ? 's' : ''}`;
function foncEffetsAction(X) {
  const L = [], add = (t, s) => L.push({ t, s: Math.sign(s) }), nom = j => `« ${DOMT.jauges[j].nom} »`;
  if (X.bras) add(`${fr(X.bras, X.bras % 1 ? 1 : 0)} bras, une saison`, -1); if (X.viv) add(`${foncNb(-X.viv)} Vivres, une fois`, -1); if (X.don) add(`${foncNb(X.don)} Vivres, une fois`, 1);
  for (const j in X.app) add(FONC_CHARGES[j] ? `${foncNb(X.app[j])} de ${FONC_CHARGES[j]} dans l’eau, tout de suite` : `${foncNb(X.app[j])} pour ${nom(j)}, tout de suite`, FONC_CHARGES[j] ? -X.app[j] : X.app[j]);
  for (const j in X.cible) add(`${foncNb(X.cible[j][0])} pour ${nom(j)}, pendant ${foncAns(X.cible[j][1])}`, X.cible[j][0]);
  if (X.rend) add(`${foncPc(X.rend[1])} de récolte${X.rend[0] === X.b ? '' : `, ${bName(X.rend[0]).toLowerCase()}`}, pendant ${foncAns(X.rend[2])}`, X.rend[1]);
  if (X.emis) X.emis[1].forEach((v, i) => { if (v) add(`${foncPc(v)} de ${['nitrate', 'phosphore', 'terre'][i]} qui part dans l’eau, pendant ${foncAns(X.emis[2] / 4)}`, -v); });
  if (X.ret) add(`retient mieux la terre, pendant ${foncAns(X.ret[3])}${X.ret[4] > 1 ? `, peu à peu sur ${foncAns(X.ret[4])}` : ''}`, 1); if (X.vase) add(`${foncPc(-X.vase)} de vase`, 1); return L;
}

// ---------- aperçu ----------
// Le même que celui du domaine (domApercu), joué avec de quoi payer ; en plus, ce que l'écran doit dire AVANT l'achat (avertit), et l'état d'une parcelle dans un an.
function foncApercu(a) {
  if (!foncF()) return { ok: false, texte: foncRefus('foncier') }; const A = foncCopie(true), r = domApercu({ action: a }, 1, A); if (!r.ok) return Object.assign(r, { texte: foncRefus(r.raison, a) });
  const av = r.dansUnAn.avec, sans = r.dansUnAn.sans, part = av.besoins > 0 ? av.recolte / av.besoins : 1, travail = Object.values(foncF().p).some(q => q.cr), L = r.avertit = [], X = a.t === 'ouvrage' && FONX.ouvrages[a.id]; r.nourri = part;
  if (X && part < .98) L.push({ id: 'nourri', texte: `${travail ? 'Avec les terres d’aujourd’hui' : 'Sans parcelle à cultiver'}, le village ne sera nourri qu’à ${fr(Math.max(0, Math.floor(part * 100)))} %.${sans.besoins > 0 && sans.recolte / sans.besoins >= .98 ? ' Sans cet ouvrage, il le serait en entier.' : ''}` });
  if (X && X.bras > 0 && !travail) L.push({ id: 'bras', texte: FONT.textes.bras });
  if (X && X.pts.ripisylve && a.id === 'moulin') L.push({ id: 'moulin', texte: 'Le seuil du moulin bloque les poissons. Une passe à poissons peut ensuite rouvrir un passage.' });
  if (a.t === 'parcelle') { const m = FONX.terres[a.id].b[a.b]; r.saisons = FONX.ouverture[m]; }
  if (a.t === 'travailler' || a.t === 'reconvertir') { const lire = x => { const C = Object.assign({}, domCtx(), { absent: false }); if (C.acc) C.acc = JSON.parse(JSON.stringify(C.acc)); ECO.domAvance(x, C, x.h, x.h + AGR.an); const q = x.dom.fo.p[a.id]; return { v: ECO.domEtatMilieu(q.x, q.b), x: q.x }; }, B = foncCopie(true), S = foncCopie(true); ECO.domAgir(B, domCtx(), a); const T = ECO.domTravail(B.dom, domCtx(), B.h); r.parcelle = { avant: ECO.domEtatMilieu(foncF().p[a.id].x, foncF().p[a.id].b), sans: lire(S).v, avec: lire(B).v, cre: T.parc.cre[a.id] || 0, reste: T.parc.reste, dem: T.parc.dem }; }
  return r;
}

// ---------- agir ----------
// Verse une part de la sève dans la réserve des achats. Elle y reste d'un Renouveau à l'autre, et ne se reprend pas.
function foncVerser(x) { const r = domFaire({ t: 'verser', seve: x }); return r.ok ? r : Object.assign(r, { texte: foncRefus('seve', { t: 'verser' }) }); }
// Une décision. Un achat prend d'abord la sève mise de côté, puis complète avec celle que l'on a : rien n'est versé si l'achat est refusé.
function foncFaire(a) {
  if (!foncF()) return { ok: false, raison: 'foncier', texte: foncRefus('foncier') };
  const p = foncPrix(a); if (p) { const e = foncEssai(a, true), m = foncManque(p), raison = !e.ok ? e.raison : m.jetons ? 'jetons' : m.seve ? 'seve' : ''; if (raison) return { ok: false, raison, texte: foncRefus(raison, a) }; if (m.verse > 0) domFaire({ t: 'verser', seve: Math.min(G.seve, p.seve - foncF().s) }); }
  const r = domFaire(a); if (!r.ok) r.texte = foncRefus(r.raison, a); else foncEnvoi(); return r;
}

// ---------- le village mal nourri de façon durable ----------
// Deux années closes de suite sous neuf dixièmes des besoins, au niveau actuel, et la récolte n'y suffit toujours pas : l'écran propose de redescendre d'un niveau. Jamais fait d'office.
const FONC_FAIM = 2;
function foncFaim() {
  const d = domD(); if (!foncF() || d.niv < 2 || d.dort) return null; const L = d.bil.slice(-FONC_FAIM), C = domCtx(), N = ECO.domHameau(d, C, G.agr.h, ECO.domTravail(d, C, G.agr.h));
  if (L.length < FONC_FAIM || L.some(b => b.niv !== d.niv || b.co >= DOM_COUVERT) || N.total >= N.besoins * DOM_COUVERT) return null;
  const bas = foncCopie(); ECO.domAgir(bas, C, { t: 'descendre' }); const M = ECO.domHameau(bas.dom, C, G.agr.h, ECO.domTravail(bas.dom, C, G.agr.h)); return { annees: FONC_FAIM, part: L.reduce((q, b) => q + b.co, 0) / L.length, niveau: d.niv - 1, ensuite: Math.min(1, M.total / M.besoins), entretien: ECO.foncierEffets(d, G.agr.h).besoins };
}
// Le chantier du prochain niveau : { niveau, dans, part } ou null.
function foncChantier() { const f = foncF(), d = domD(); if (!f || !f.c) return null; const n = FONX.chantier[d.niv - FONX.niveau], dans = foncReste(f.c); return { niveau: d.niv + 1, dans, saisons: n, part: Math.max(0, Math.min(1, 1 - dans / (n * SEASON_T))) }; }

// Ce que les parcelles et les ouvrages ajoutent à la sève d'un milieu (parts), pour la liste des causes. [] tant que le foncier est fermé.
function foncCauseSeve(b) { const d = domD(); if (!foncF() || d.dort > 1) return []; const T = ECO.domTravail(d, domCtx(), G.agr.h), p = ECO.parcBonus(d, T).seve, o = T.fo.seve[b] || 0; return (p ? [{ nom: 'Tes parcelles, en plus', v: p, unite: 'part' }] : []).concat(o ? [{ nom: 'Tes ouvrages, en plus', v: o, unite: 'part' }] : []); }

// ---------- le temps qui passe (js/jeu/renouveau.js) ----------
// Le port de l'étang : ce qu'il ajoute à la chance de trouver le Kraken, à chaque recherche (js/jeu/mythes.js). 0 sans port, ou quand le domaine dort.
const foncKraken = () => { const d = domD(); return foncF() && d.dort < 2 ? ECO.foncierEffets(d, G.agr.h).kraken : 0; };
// La production de référence, dont les prix en sève dépendent : la meilleure de ce cycle ou du précédent, sans les effets temporaires. r : rates().
let foncNoteT = 0, foncPrets = null;
function foncTic(r) {
  const f = foncF(); if (!f) return;
  // le don d'un niveau tombe dès qu'il est atteint, avec son message : sans cela, il attendait la fin de la saison, un quart d'heure au plus, sans que rien ne le dise
  if (domD().niv >= FONX.niveau && f.nv < domD().niv) { const E = []; ECO.foncierDon(domD(), E, G.agr.h); saveLocal(); E.forEach(e => domDire(e)); }
  if (!(G.enc.buffs || []).some(x => x.until > G.time)) ECO.foncierNote(domD(), r.S); else if (performance.now() - foncNoteT > 10000) { foncNoteT = performance.now(); ECO.foncierNote(domD(), ECO.production(PROD_CAT, Object.assign(prodEtat(), { effets: {} }), prodFacteursJeu()).S); }
  // une parcelle dont le chantier vient de finir : dite une fois, et montrée en 3D
  const s = foncSaison(), L = Object.keys(f.p).filter(id => s >= f.p[id].fin).map(id => id + f.p[id].b), neuf = foncPrets ? L.filter(x => !foncPrets.includes(x)) : []; foncPrets = L; if (neuf.length) { foncEnvoi(); for (const x of neuf) domDire({ t: 'parcelle', id: x.slice(0, 2), b: x.slice(2) }); }
}
// Au Renouveau : la meilleure production du cycle clos devient celle « du cycle passé ».
const foncRenouveau = () => { if (foncF()) ECO.foncierNote(domD(), 0, 1); };

// ---------- pays visible : LE SEUL POINT D'ENVOI vers SylveScene.foncier (mêmes moments que les pratiques) ----------
// { parcelles: { D3: { b, pret, travail (0 à 1), usure: { sol, vegetation } } } }. Jamais appelé tant que le foncier est fermé : le moteur ne construit alors rien.
let foncVu = '';
function foncEnvoi(net) {
  const f = foncF(); if (!f) return; const s = foncSaison(), P = {}, note = x => Math.round(Math.max(0, (50 - x) / 50) * 6) / 6;
  for (const id in f.p) { const q = f.p[id]; P[id] = { b: q.b, pret: s >= q.fin, travail: q.m && s >= q.fin ? q.cr / FONX.parts : 0, usure: s >= q.fin ? Math.max(note(q.x.sol), note(q.x.aux)) : 0 }; }
  const cle = JSON.stringify(P); if (cle === foncVu && !net) return; foncVu = cle; scene3('foncier', { parcelles: P });
}

// ---------- sauvegarde (js/jeu/sauvegarde.js) ----------
// Relit le champ « parc » dans un domaine déjà réparé. Un village agrandi ou réduit entre-temps par un code plus ancien, qui ne connaît pas le chantier, l'annule : la réserve versée revient.
function foncRelire(dom, parc, mem, mode, h) {
  if (!dom || !parc || typeof parc !== 'object') return dom; dom.fo = ECO.foncierRepare(parc, { h: h || 0, mem }, { mode });
  if (dom.fo.c && (dom.niv < FONX.niveau || dom.niv >= DOMX.niveaux || (parc.k > 0 && parc.k !== dom.niv))) { if (parc.k >= FONX.niveau && DOMX.hameau[parc.k + 1]) dom.viv = Math.min(1e4, dom.viv + DOMX.dot * DOMX.hameau[parc.k + 1].vivres); dom.fo.c = 0; }
  return dom;
}
