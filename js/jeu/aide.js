// Sylve, le jeu : la page « Guide ».
// Une page d'aide par système, classée par thème, avec une recherche et des boutons « Me montrer » qui ouvrent le bon endroit du jeu.
// Textes : SYLVE.guide (js/data-guide.js). Aucun nombre n'y est écrit : ils viennent tous d'ici, donc des règles (js/economy.js).
'use strict';

// version : page réservée à une version du domaine (DOMAINE.version, js/economy.js ; 3 : foncier ouvert) ; v2, v3 : ce qui change dans une page ou un conseil à partir de cette version.
const GUIDE = (() => {
  const v = window.SYLVE_ECO.foncierOuvert() ? 3 : window.SYLVE_ECO.DOMAINE.version, x = p => v > 1 && (p.v2 || v > 2 && p.v3) ? Object.assign({}, p, p.v2, v > 2 ? p.v3 : null) : p;
  return Object.assign({}, D.guide, { conseils: Object.fromEntries(Object.entries(D.guide.conseils).map(([k, c]) => [k, x(c)])),
    themes: D.guide.themes.map(t => Object.assign({}, t, { pages: t.pages.filter(p => !(p.version > v)).map(x) })).filter(t => t.pages.length) });
})();

// ---------- les nombres ----------
const gPc = x => fr(x * 100, Math.abs(x * 100 % 1) > .001 ? 1 : 0) + '\u00a0%';
const gDuree = s => s < 60 || (s < 120 && s % 60) ? `${fr(s)}\u00a0s` : s < 3600 ? `${fr(s / 60)}\u00a0min` : `${fr(s / 3600)}\u00a0h`;
const gFois = x => fr(x, Math.abs(x % 1) < .001 ? 0 : Math.abs(x * 10 % 1) < .001 ? 1 : 2);
// {clé} dans un texte → valeur. Une clé inconnue reste telle quelle et se voit au contrôle (tests/guide.js).
function guideValeurs() { return Object.assign(guideValeurs1(), DOMX.version > 1 ? guideValeurs2() : {}, foncOn() ? guideValeurs3() : {}); }
// Ceux du foncier.
function guideValeurs3() {
  const X = FONX, lettres = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'], n = X.parcelles.findIndex(k => k > 0), o = X.places.findIndex(k => k > 0), L = X.lancements.filter(k => k > 0);
  return { parcellesMax: fr(FONC_IDS.length), parcellesNiv: fr(n), parcellesPrem: lettres[X.parcelles[n]] || fr(X.parcelles[n]), ouvragesNiv: fr(o), ouvragesPrem: fr(X.places[o]), ouvragesPose: fr(X.pose), ouvragesRend: X.rend === .5 ? 'la moitié' : gPc(X.rend), actionsMin: lettres[L[0]] || fr(L[0]), actionsMax: lettres[L[L.length - 1]] || fr(L[L.length - 1]), jetonDoux: fr(X.part, 1) };
}
// Les nombres des pages réservées à la version 2 du domaine.
function guideValeurs2() {
  const X = DOMX, A = X.amenagements, o = X.ouvre, P = X.croissance[X.niveaux - 1];
  return { nivBois: fr(o.bocage), nivHaut: fr(o.montagne), nivMarais: fr(o.marais), nivMax: fr(X.niveaux), anActif: gDuree(P.actif), etatMax: fr(P.etat), talusPrix: fr(A.talus.vivres), couloirsPrix: fr(A.couloirs.vivres), ilotPrix: fr(A.boismort.vivres), seuilPrix: fr(A.seuil.vivres), fossesPrix: fr(A.fosses.vivres), reculPrix: fr(A.recul.vivres), chiensPrix: fr(A.chiens.vivres), reboisePrix: fr(A.reboisement.vivres),
    tourbeTrad: gPc(X.methodes['tourbiere-trad'].tourbe / X.tourbe.depart), tourbeInt: gPc(X.methodes['tourbiere-int'].tourbe / X.tourbe.depart), loupPart: gPc(X.suites.loup.pertes) };
}
function guideValeurs1() {
  const E = window.SYLVE_ECO, X = E.DOMAINE, C = E.RENC, M = E.MYTHES, sansAnimal = RAR.filter(r => !D.animaux.some(a => a.rarete === r[0])), dur = Object.values(PROJ).filter(p => !p.cine).map(p => p.dur);
  return {
    milieux: fr(ORDER.length), plantes: fr(D.plantes.length), animaux: fr(D.animaux.length), hausse: gPc(E.costOf({ S: 5, biome: 'montagne' }, 1) / E.costOf({ S: 5, biome: 'montagne' }, 0) - 1), sauvage: gPc(E.WILD), place: fr(CAP),
    palier1: fr(MILES[0]), palierForce: gFois(E.MS), varieteMax: gFois(1 + 30 / 60), arbre: ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'][cover('chene')] || fr(cover('chene')), dom1: gPc(DOM[0]),
    chantierMin: fr(Math.min(...dur)), chantierMax: fr(Math.max(...dur)),
    pestMin: fr(PEST.minN), pestHit: gPc(PEST.hit), pestDuree: gDuree(PEST.dur), pestRecul: gPc(PEST.from - .05), pestSoin: gDuree(PEST.cure),
    tipPart: gPc(TIP.share), tipTemps: gDuree(TIP.time), tipHit: gPc(TIP.hit), tipAlertes: ['', 'une', 'deux', 'trois', 'quatre'][TIP.alerts.length], tipPrix: gDuree(TIP.cure), tipDuree: gDuree(TIP.dur),
    saison: gDuree(SEASON_T), pluieTous: gDuree(SKILL.pluie[0]), pluieDuree: gDuree(SKILL.pluie[1]), pluieForce: gFois(SKILL.pluie[2]),
    absHeures: `${fr(OFFLINE[0])}\u00a0h`, absPart: gPc(OFFLINE[1]), absHeures2: `${fr(SKILL.dormance[0])}\u00a0h`, absPart2: gPc(SKILL.dormance[1]), absAns: ['zéro', 'une', 'deux', 'trois', 'quatre'][agrAbsence(1e9) / AGR.an] || fr(agrAbsence(1e9) / AGR.an),
    rencMin: gDuree(C.attente[0]), rencMax: gDuree(C.attente[1]), fidele: fr(C.fidele[0] + 1), pitie: fr(pityMax()), sortie: fr(C.sortie[0]), sortieHausse: gPc((has('carnet') ? SKILL.sortie : C.sortie[1]) - 1),
    collMin: gPc(RAR[0][4]), collMax: gPc(Math.max(...RAR.filter(r => !sansAnimal.includes(r)).map(r => r[4]))),
    sansAnimal: sansAnimal.length ? `Pour l’instant, aucun animal n’est « ${sansAnimal.map(r => r[0].toLowerCase()).join(' » ni « ')} » : ce tirage donne la rareté juste en dessous.` : 'Une rareté absente de tes milieux ouverts laisse sa place à la plus proche.',
    objHumus: fr(goalHumus()), humusDix: gFois(Math.round(Math.pow(humusFor(1e18) / humusFor(1e8), .1) * 10) / 10), /* mesuré sur dix fois dix */ humusBonus: gPc(HUMUS_BONUS), terreau: gPc(TERREAU), terreauPrix: fr(terreauCost(0)),
    an: gDuree(AGR.an), grenier: ['zéro', 'une', 'deux', 'trois', 'quatre'][X.grenier[0]], part: X.part === .2 ? 'un cinquième' : gPc(X.part), etatBas: fr(X.etats[2]), cueilletteVivres: fr(X.cueillette.vivres), cueilletteTemps: gDuree(X.cueillette.secondes),
    savNiveau: fr(X.savoirs.rotation.niveau), savCout: fr(X.savoirs.rotation.cout), bandePrix: fr(X.amenagements.bande.vivres), curagePrix: fr(X.amenagements.curage.vivres), jetNiveau: fr(X.jeton.niveau), jetMode: MODES[X.jeton.mode].nom, jetActif: gDuree(X.jeton.actif),
    mythes: ['', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'][MYTHE_IDS.length] || fr(MYTHE_IDS.length), pisteTemps: gDuree(M.prix[1]), pisteChance: gPc(M.chance), ideesMax: fr(IDEES_ECO.max), ideesGarde: gDuree(IDEES_ECO.garde),
    accMin: fr(ACC_ECO.paliers[0]), accMax: fr(ACC_ECO.paliers[ACC_ECO.paliers.length - 1]), accElan: ['zéro', 'un', 'deux', 'trois'][ACC_ECO.elan], accChemin: fr(accChemin())
  };
}
let guideV = null;
const guideTypo = t => t.replace(/ ([:;!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); // espaces insécables
const guideTexte = t => { guideV = guideV || guideValeurs(); return guideTypo(t.replace(/\{(\w+)\}/g, (m, k) => k in guideV ? guideV[k] : m)); };

// ---------- les schémas et les tableaux ----------
// Tirés des règles, donc toujours justes. Les dessins n'ont pas de texte : la légende est à côté, lisible par tous.
const gRond = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, gTable = (tete, L) => `<div class="gtab"><table><thead><tr>${tete.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${L.map(l => `<tr${l.ici ? ' class="ici"' : ''}>${l.map((x, i) => i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
// Les trois méthodes d'un milieu : ce qu'elles donnent, ce qu'elles demandent.
const gMilieu = b => gTable(['Méthode', 'Donne', 'Bras par part'], Object.keys(DOMX.methodes).filter(k => DOMX.methodes[k].b === b).map(k => { const m = DOMX.methodes[k]; return [`${esc(DOMT.methodes[k].nom)} <small>${DOMT.familles[m.fam].nom}</small>`, domProduit(m.produit), fr(m.bras, m.bras % 1 ? 1 : 0)]; }));
const GUIDE_BLOCS = {
  boucle: () => `<ol class="gboucle">${[['Tes plantes', '<path d="M12 21v-9M12 13c-4.5 0-7-3-7-7 4.5 0 7 3 7 7zM12 11c0-4 3-6 7-6 0 4-3 6-7 6z"/>', SV.S], ['donnent de la sève', '<path d="M12 3c4.5 5.5 6 8 6 11a6 6 0 0 1-12 0c0-3 1.5-5.5 6-11z"/>', SV.S], ['qui achète d’autres plantes', '<path d="M4 9h16l-2 11H6zM8 9a4 4 0 0 1 8 0"/>', SV.A], ['et ouvre un milieu', '<path d="M2 19l7-10 4 6 3-4 6 8z"/>', SV.C]].map(x => `<li><svg viewBox="0 0 24 24" aria-hidden="true" style="color:${x[2]}">${x[1]}</svg><span>${x[0]}</span></li>`).join('')}</ol>`,
  ressources: () => `<ul class="gres">${[['vS', 'Sève', 'Tu la dépenses pour planter.', 'S'], ['vA', 'Récoltes', 'Elles paient les soins et les restaurations.', 'A'], ['vR', 'Équilibre', 'Une jauge de stabilité, contre les ravageurs.', 'R'], ['vC', 'Émerveillement', 'Il paie les sorties naturalistes et les pistes.', 'C']].map(([id, n, t, k]) => `<li>${$(id).closest('.chip').querySelector('svg').outerHTML}<span><b style="color:${SV[k]}">${n}</b> <small>${SN[k]}</small><br>${t}</span></li>`).join('')}</ul>`,
  paliers: () => `<ol class="gmarches">${MILES.map((m, i) => `<li style="--h:${(i + 1) / MILES.length}"><b>×${fr(Math.pow(msNow(), i + 1), 1)}</b><span>${fr(m)} pieds</span></li>`).join('')}</ol>`,
  variete: () => { const pt = (x0, f) => Array.from({ length: 16 }, (_, i) => gRond(x0 + 12 + i % 4 * 14, 14 + Math.floor(i / 4) * 14, 5, f(i))).join(''), C = ['#8fd05a', '#f2b33d', '#bf9bec', '#e8573a']; return `<div class="gduel"><figure><svg viewBox="0 0 66 70" aria-hidden="true"><rect width="66" height="70" rx="8" fill="#3d5a45"/>${pt(0, () => C[0])}</svg><figcaption>Une seule espèce : peu de bonus, et un risque.</figcaption></figure><figure><svg viewBox="0 0 66 70" aria-hidden="true"><rect width="66" height="70" rx="8" fill="#3d5a45"/>${pt(0, i => C[(i + Math.floor(i / 4)) % 4])}</svg><figcaption>Quatre espèces mêlées : plus de sève pour toutes.</figcaption></figure></div>`; },
  concentration: () => { const B = [0, ...DOM, 1], N = ['Rien à signaler', 'À surveiller', 'Sous stress', 'Dégradée']; return gTable(['Part dans son milieu', 'Ce qu’elle rapporte'], N.map((n, i) => [`${i ? `Plus de ${gPc(B[i])}` : `Jusqu’à ${gPc(B[1])}`} <small>${n}</small>`, i ? `×${gFois(window.SYLVE_ECO.penalty(B[i] + .001))}` : 'Tout'])); },
  milieux: () => { const nx = ORDER.find(b => !isOpen(b)); return gTable(['Milieu', 'S’ouvre à', 'Ses plantes'], ORDER.map(b => Object.assign([esc(bName(b)), PROJ[b] ? `${court(projSeuil(b))} de sève` : 'Départ', `×${fr(TIER[b] / TIER.friche)}${isOpen(b) ? ' <small>ouvert</small>' : b === nx ? ' <small>le prochain</small>' : ''}`], { ici: b === nx }))) + '<p class="note">La dernière colonne compare une plante du milieu à une plante de la friche.</p>'; },
  modes: () => gTable(['Mode', 'Ce qui change'], Object.keys(MODES).map(k => Object.assign([MODES[k].nom + (G.mode === k ? ' <small>en cours</small>' : ''), esc(MODES[k].d)], { ici: G.mode === k }))),
  saisons: () => { const s = saison(), C = { printemps: '#8fd05a', ete: '#f2b33d', automne: '#e8793a', hiver: '#cfe6f5' }; return `<ul class="gsais">${SEASONS.map(x => `<li${x === s ? ' class="ici"' : ''}><i style="background:${C[x.id]}" aria-hidden="true"></i><span><b>${x.nom}</b>${x === s ? ' <small>en ce moment</small>' : ''}<br>${esc(x.d.charAt(0).toUpperCase() + x.d.slice(1))}</span></li>`).join('')}</ul>`; },
  raretes: () => gTable(['Rareté', 'Chance', 'Sève offerte', '1re fois'], RAR.map(r => [`<span aria-hidden="true">${r[2]}</span> ${r[0]}`, gPc(r[1]), `${gDuree(r[3])} <small>de production</small>`, '+' + gPc(r[4])])),
  renouveau: () => { const g = domMilieuxGardes(); return `<div class="gdeux"><div><h4>Tu gardes</h4><ul><li>l’Humus, les savoirs, le terreau</li><li>les animaux observés et leur bonus</li><li>ton score au classement</li>${has('greniers') ? '<li>tes récoltes</li>' : ''}${G.agr.accueil ? `<li>le hameau${g.length ? ` et ses milieux : ${g.map(b => esc(bName(b))).join(', ')}` : ''}</li>` : ''}</ul></div><div><h4>Tu recommences</h4><ul><li>la sève et l’Émerveillement</li>${has('greniers') ? '' : '<li>les récoltes, sauf avec le savoir « Greniers »</li>'}<li>les plantes et les milieux${g.length ? ' non gardés' : ''}</li><li>les objectifs en cours</li></ul></div></div>`; },
  savoirs: () => `<ol class="gcout">${NODE_COST.map((c, i) => `<li><b>${fr(c)}</b><span>${i + 1}${i ? 'e' : 'er'} de la branche</span></li>`).join('')}<li><b>${fr(PIVOT_COST)}</b><span>un pivot</span></li></ol><p class="note">Prix en Humus. L’arbre entier en demande ${fr(NODE_COST.reduce((a, b) => a + b, 0) * Object.keys(TREE_IDS).length + PIVOT_COST * Object.keys(PIVOT_IDS).length)}.</p>`,
  methodes: () => `<dl class="gdl">${Object.keys(DOMT.familles).map(k => `<dt>${DOMT.familles[k].nom}</dt><dd>${esc(DOMT.familles[k].d)}</dd>`).join('')}</dl>`,
  etats: () => { const X = DOMX, n = DOMT.etats, f = v => gFois(window.SYLVE_ECO.domFacteur(v, 1, 'equilibre')), B = [100, ...X.etats, 0]; return gTable(['État du milieu', 'Sève de ce milieu'], n.map((e, i) => [`${e.charAt(0).toUpperCase() + e.slice(1)} <small>${fr(B[i + 1])} à ${fr(B[i])}</small>`, `×${f(B[i + 1])} à ×${f(B[i])}`])); },
  eau: () => `<svg class="gpente" viewBox="0 0 300 90" aria-hidden="true"><path d="M0 20C60 20 70 34 120 38S190 60 215 62 280 74 300 76V90H0z" fill="#3d5a45"/><path d="M120 39C150 42 178 56 206 62C190 74 138 62 120 39z" fill="#5cb6e2"/><path d="M212 66C250 72 276 78 300 80V90H226z" fill="#2f7fa8"/><path d="M16 22v-9m12 9v-9m12 10v-9m12 11v-9m12 13v-9" stroke="#f2b33d" stroke-width="4" stroke-linecap="round"/><path d="M58 10c26 2 44 10 58 20m-9-1 9 1-3-9" fill="none" stroke="#f6ecd6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M186 40c16 3 28 8 40 14m-9 0 9 0-4-8" fill="none" stroke="#f6ecd6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><p class="note">L’eau descend des champs vers la mare, puis vers la rivière et le marais.</p>`,
  niveaux: () => { const n = G.agr.dom ? G.agr.dom.niv : 0; return gTable(['Niveau', 'Bras', 'Vivres par an', 'Produits', 'Milieux gardés'], DOMX.hameau.map((h, i) => h && Object.assign([`${i}. ${DOMT.niveaux[i].nom}${i === n ? ' <small>le tien</small>' : ''}`, fr(h.bras), fr(h.vivres), fr(h.variete), fr(DOMX.gardes[i])], { ici: i === n })).filter(Boolean)); },
  rangs: () => { const i0 = palierDe(score(G)); return `<ol class="grangs">${PALIERS.map((p, i) => `<li${i === i0 ? ' class="ici"' : ''}><b>${p[0]}</b> <small>${i ? 'dès ' + court(p[1]) : 'départ'}${i === i0 ? ', tu es ici' : ''}</small></li>`).join('')}</ol>`; },
  nombres: () => gTable(['S’écrit', 'Se dit', 'Vaut'], [['k', 'mille', '1 et 3 zéros'], ['M', 'million', '6 zéros'], ['Md', 'milliard', '9 zéros'], ['Bn', 'billion', '12 zéros'], ['Brd', 'billiard', '15 zéros'], ['Tn', 'trillion', '18 zéros']])
};
const GUIDE_ICONES = {
  pousse: '<path d="M12 21v-9M12 13c-4.5 0-7-3-7-7 4.5 0 7 3 7 7zM12 11c0-4 3-6 7-6 0 4-3 6-7 6z"/>', fleur: '<circle cx="12" cy="7" r="3"/><circle cx="7.5" cy="10.5" r="3"/><circle cx="16.5" cy="10.5" r="3"/><circle cx="9.5" cy="15" r="3"/><circle cx="14.5" cy="15" r="3"/>', collines: '<path d="M2 19l7-10 4 6 3-4 6 8z"/>',
  alerte: '<path d="M12 3 22 20H2zM11 9v6h2V9zM11 16.500v2h2v-2z" fill-rule="evenodd"/>', saison: '<path d="M5 19C5 9 11 5 20 4c0 9-4 15-13 15l-3 2z"/>', borne: '<path d="M8 21V8l4-3 4 3v13zM2 21v-2h4v2zM18 21v-2h4v2z"/>', patte: '<ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="6" cy="10" r="2.2"/><circle cx="10" cy="6.5" r="2.2"/><circle cx="14.5" cy="6.5" r="2.2"/><circle cx="18.3" cy="10" r="2.2"/>',
  cycle: '<path d="M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3l6-4.500L12 1z"/>', maison: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>', etoile: '<path d="M12 2l2.6 7.400L22 12l-7.4 2.600L12 22l-2.6-7.400L2 12l7.4-2.600z"/>', reglage: '<path d="M4 6h9v3H4zM17 6h3v3h-3zM13 4h3v7h-3zM4 15h3v3H4zM11 15h9v3h-9zM7 13h3v7H7z"/>'
};
const gIcone = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${GUIDE_ICONES[k] || GUIDE_ICONES.pousse}</svg>`;

// ---------- ce qui est ouvert ----------
const GUIDE_DES = { invite: () => G.runs > 0 || !!G.agr.accueil, hameau: () => !!G.agr.accueil, foncier: () => foncVisible(), montagne: () => isOpen('montagne') || !!G.agr.mem.montagne, idees: () => Object.keys(IDEES_ECO.arbres).some(ideesOuvert), acceleration: () => !!accEtat() };
const guideOuverte = p => !p.des || GUIDE_DES[p.des](), guideListee = p => guideOuverte(p) || !!p.avant;
const guidePages = () => GUIDE.themes.flatMap(t => t.pages.map(p => ({ t, p }))), guidePage = id => guidePages().find(x => x.p.id === id);

// ---------- « Me montrer » ----------
// va : ouvre l'endroit ; cible : ce qui est entouré un instant.
const gParcelle = f => () => { setView('parcelle'); if (f) f(); }, gArbre = (k, f) => () => { setView('arbre'); setTreeTab(k); if (f) f(); }, gHerbier = p => () => { setView('herbier'); setHerbPage(p); }, gDom = t => gParcelle(() => domUiOuvrir(true, t));
const GUIDE_VA = {
  seve: { va: gParcelle(), cible: () => $('vS').closest('.bar1') },
  sortie: { va: gParcelle(), cible: () => $('encBtn').dataset.mode === 'out' && guideVisible($('encBtn')) ? $('encBtn') : $('vC').closest('.chip') },
  saison: { va: gParcelle(), cible: () => $('saison') },
  carte: { va: gParcelle(tutoCarte), cible: () => $('next') },
  variete: { va: gParcelle(tutoCarte), cible: () => $('hp') },
  pepiniere: { va: gParcelle(() => shopOpen(true)), cible: () => shop },
  chantier: { va: gParcelle(() => { const nx = ORDER.find(b => !isOpen(b)); if (nx) openProject(nx); else tutoCarte(); }), cible: () => fiche.classList.contains('on') ? fiche : $('next') },
  montagne: { va: gParcelle(() => openFiche('montagne')), cible: () => fiche },
  fiche: { va: gParcelle(() => openFiche(D.plantes[0].id)), cible: () => fiche },
  animal: { va: gParcelle(() => openFiche(D.animaux.find(a => isOpen(a.biome)).id)), cible: () => fB.querySelector('.depl') },
  milieux: { va: gParcelle(() => bioPop(true)), cible: () => $('biomes') },
  liste: { va: gParcelle(() => toggleList(true)), cible: () => list },
  compte: { va: gParcelle(() => acctOpen(true)), cible: () => acct },
  modes: { va: gParcelle(() => acctOpen(true)), cible: () => acct.querySelector('.modes') },
  collection: { va: gHerbier('especes'), cible: () => $('herbCount') },
  mythiques: { va: gHerbier('mythes'), cible: () => $('mythesListe').querySelector('li') },
  savoirs: { va: gArbre('savoirs'), cible: () => $('ninfoC') },
  savoirPluie: { va: gArbre('savoirs', () => $('tree').querySelector('[data-n=pluie]').click()), cible: () => $('tree').querySelector('[data-n=pluie]') },
  terreau: { va: gArbre('savoirs', () => $('tree').querySelector('[data-n=terreau]').click()), cible: () => innerWidth < 1000 ? $('ninfoC') : $('tree').querySelector('[data-n=terreau]') }, // petit écran : le détail, collé en bas, recouvre le pied de l'arbre
  humus: { va: gArbre('savoirs'), cible: () => $('humusN').parentNode.parentNode },
  renouveau: { va: gArbre('savoirs'), cible: () => $('renewBtn') },
  objectifs: { va: gArbre('savoirs'), cible: () => $('goals') },
  classement: { va: gArbre('rang'), cible: () => $('rankMe') },
  hameau: { va: gDom(), cible: () => $('domaine') },
  domSuivi: { va: gDom('suivi'), cible: () => $('domaine') }, domHameau: { va: gDom('hameau'), cible: () => $('domaine') }, domTerres: { va: gDom('terres'), cible: () => $('domaine') }, domSavoirs: { va: gDom('savoirs'), cible: () => $('domaine') }, domBilans: { va: gDom('bilans'), cible: () => $('domaine') },
  idees: { va: () => gArbre(Object.keys(IDEES_ECO.arbres).find(ideesOuvert))(), cible: () => $('ideesIntro') },
  acceleration: { va: gArbre('kraken'), cible: () => $('ideesIntro') }
};
for (const b in DOMX.ouvre) { GUIDE_BLOCS['terre_' + b] = () => gMilieu(b); GUIDE_VA['terre_' + b] = { va: gParcelle(() => { domUi.b = b; domUiOuvrir(true, 'terres'); }), cible: () => $('domaine') }; } // version 2
if (foncOn()) Object.assign(GUIDE_VA, { planTerres: { va: gParcelle(() => planOuvrir()), cible: () => $('vPlan') }, ...Object.fromEntries([['domParcelles', 'parcelles'], ['domOuvrages', 'ouvrages'], ['domActions', 'actions']].map(([k, t]) => [k, { va: gDom(t), cible: () => $('domaine') }])) }); // foncier ouvert
let guideVise = 0;
function guideMontrer(k) {
  const V = GUIDE_VA[k]; document.querySelectorAll('[data-gvise]').forEach(x => x.removeAttribute('data-gvise')); if (SylveScene.current() !== 'ile' && k !== 'seve') visit('ile'); V.va(); clearInterval(guideVise); let n = 0;
  // le panneau glisse encore : on attend qu'il soit en place
  guideVise = setInterval(() => {
    const c = V.cible(); if (++n > 25) { clearInterval(guideVise); return; } if (!guideVisible(c) || n < 4) return; clearInterval(guideVise);
    c.scrollIntoView({ block: 'nearest', behavior: 'auto' }); c.setAttribute('data-gvise', ''); clearTimeout(guideMontrer.t); guideMontrer.t = setTimeout(() => c.removeAttribute('data-gvise'), 3000); // un attribut : les alertes réécrivent leur classe
    // le clavier arrive au même endroit que l'œil ; un panneau qui a déjà pris le focus le garde
    if (!c.contains(document.activeElement)) { const f = c.matches('button') ? c : c.querySelector('button:not([disabled]):not([tabindex="-1"]),input,a,summary') || c; if (f === c && !c.matches('button')) c.tabIndex = -1; f.focus({ preventScroll: true }); }
  }, 100);
}

// ---------- la page ----------
let aideId = 'but', aideDe = 'parcelle', aideFocus = null;
const aideNet = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
// Ouvre le guide, sur une page donnée ou là où on l'avait laissé.
function aideOuvrir(id) {
  if (document.body.classList.contains('cine')) return;
  clearInterval(guideVise); // un « Me montrer » resté en route ne reprend pas le focus
  if (view !== 'aide') { aideDe = view; aideFocus = document.activeElement; }
  guideV = null; acctOpen(false); toggleList(false); bioPop(false); $('toast').classList.remove('on'); conseilCacher();
  setView('aide'); $('aideQ').value = ''; const p = id && guidePage(id); if (p && guideListee(p.p)) { aideId = id; aideLire(true); } else { aideLire(!!guidePage(aideId) && innerWidth > 760); aideFocus1($('hAide')); }
}
// La vue peut n'être visible qu'à l'image suivante, et un panneau qui se ferme peut emporter le focus : tant qu'il n'est pas dans le guide, il est redonné.
// Une seule demande à la fois : la dernière annule la précédente, et reprend le focus que celle-ci avait posé.
let aideVise = null, aideVant = null;
function aideFocus1(el, n) {
  if (!n) { n = 0; if (aideVise !== el) aideVant = aideVise; aideVise = el; } else if (aideVise !== el) return;
  if (view !== 'aide' || !el.isConnected) return; const act = document.activeElement, la = $('vAide').contains(act) && act !== aideVant; if (!n || !la) el.focus({ preventScroll: true });
  if (n < 6 || (!la && n < 25)) setTimeout(aideFocus1, 60, el, n + 1); else aideVant = null;
}
// Fermé par le joueur : retour à la vue d'avant, le focus revient d'où il venait.
function aideFermer() { const f = aideFocus; setView(aideDe === 'aide' ? 'parcelle' : aideDe); (guideVisible(f) && f !== document.body ? f : guideVisible($('aideBtn')) ? $('aideBtn') : $('t-' + view)).focus({ preventScroll: true }); }
// La colonne des pages : par thème, ou les résultats de la recherche.
function aideNav() {
  const q = aideNet($('aideQ').value.trim()).split(/\s+/).filter(m => m.length > 1), el = $('aideNav'), bt = p => `<li><button type="button" data-ap="${p.id}"${p.id === aideId ? ' aria-current="page"' : ''}>${esc(guideTexte(p.titre))}${guideOuverte(p) ? '' : ' <small>plus tard</small>'}</button></li>`;
  if (q.length) {
    const cherche = p => { const o = guideOuverte(p), ti = aideNet(p.titre), tout = ti + ' ' + p.mots + ' ' + aideNet(guideTexte((o ? [].concat(p.p || [], p.l || []) : [p.avant || '']).join(' '))); return q.every(m => tout.includes(m)) ? 1 + q.filter(m => ti.includes(m)).length * 2 + q.filter(m => p.mots.includes(m)).length : 0; };
    const L = guidePages().map(x => Object.assign({ n: cherche(x.p) }, x)).filter(x => x.n), R = L.filter(x => guideListee(x.p)).sort((a, b) => b.n - a.n), tard = L.some(x => !guideListee(x.p) && !x.p.secret), dit = R.length ? `${R.length} page${R.length > 1 ? 's' : ''} trouvée${R.length > 1 ? 's' : ''}` : 'Aucune page trouvée';
    el.innerHTML = `<h3 class="atrouve">${dit}</h3><ul>${R.map(x => bt(x.p)).join('')}</ul>${tard ? '<p class="note">Une page sur ce sujet s’ouvrira plus tard dans ta partie.</p>' : ''}${R.length ? '' : '<p class="note">Essaie un seul mot, par exemple « sève » ou « saison ».</p>'}`;
    clearTimeout(aideNav.t); aideNav.t = setTimeout(() => { $('aideDit').textContent = dit + '.'; }, 500); return;
  }
  $('aideDit').textContent = '';
  const ici = guidePage(aideId).t.id;
  el.innerHTML = `<div class="aoutils"><button type="button" class="tag" data-aa="revoir">Revoir le guide de départ</button><button type="button" class="tag" data-aa="conseils" aria-pressed="${!conseil.off}">Conseils pendant le jeu : ${conseil.off ? 'non' : 'oui'}</button></div>` + GUIDE.themes.map(t => {
    const L = t.pages.filter(guideListee), n = t.pages.filter(p => !guideListee(p) && !p.secret).length;
    return `<details${t.id === ici ? ' open' : ''} data-th="${t.id}"><summary>${gIcone(t.icone)}<span>${esc(t.nom)}</span></summary><ul>${L.map(bt).join('')}</ul>${n ? `<p class="note">${n} autre${n > 1 ? 's' : ''} page${n > 1 ? 's' : ''} s’ouvrir${n > 1 ? 'ont' : 'a'} avec le hameau.</p>` : ''}</details>`;
  }).join('');
}
// La page ouverte reste visible dans la liste.
function aideVoir() { const b = $('aideNav').querySelector('[aria-current]'), n = $('aideNav'); if (!b || !b.offsetParent) return; const r = b.getBoundingClientRect(), c = n.getBoundingClientRect(); if (r.bottom > c.bottom - 8) n.scrollTop += r.bottom - c.bottom + c.height / 3; else if (r.top < c.top) n.scrollTop -= c.top - r.top + 8; }
// page : vrai pour montrer la page (sur petit écran, elle remplace la liste).
function aideLire(page) {
  if (!guidePage(aideId) || !guideListee(guidePage(aideId).p)) aideId = GUIDE.themes[0].pages[0].id;
  const { t, p } = guidePage(aideId), L = guidePages().filter(x => guideListee(x.p)), i = L.findIndex(x => x.p.id === p.id), o = guideOuverte(p), T = x => esc(guideTexte(x)), voisin = (x, m) => x ? `<button type="button" class="tag" data-ap="${x.p.id}"><small>${m}</small>${esc(guideTexte(x.p.titre))}</button>` : '<span></span>';
  $('aideCorps').classList.toggle('lit', !!page); aideNav();
  $('aidePage').innerHTML = `<button type="button" class="tag aretour" data-aa="liste">← Toutes les pages</button><p class="atheme">${esc(t.nom)}</p><h3 tabindex="-1" id="aideT">${T(p.titre)}</h3>` + (o
    ? `${(p.p || []).slice(0, 1).map(x => `<p>${T(x)}</p>`).join('')}${p.bloc ? `<div class="gbloc">${guideTypo(GUIDE_BLOCS[p.bloc]())}</div>` : ''}${(p.p || []).slice(1).map(x => `<p>${T(x)}</p>`).join('')}${p.l ? `<ul class="dpuces">${p.l.map(x => `<li>${T(x)}</li>`).join('')}</ul>` : ''}<div class="ava">${(p.va || []).map(([k, n]) => `<button type="button" class="go" data-av="${k}">Me montrer <small>${T(n)}</small></button>`).join('')}</div>`
    : `<p>${T(p.avant)}</p>`) + `<nav class="asuite" aria-label="Page précédente et suivante">${voisin(L[i - 1], 'Avant')}${voisin(L[i + 1], 'Ensuite')}</nav>`;
  $('aidePage').scrollTop = 0; aideVoir(); if (page) aideFocus1($('aideT'));
}
$('vAide').addEventListener('click', e => {
  const p = e.target.closest('[data-ap]'), v = e.target.closest('[data-av]'), a = e.target.closest('[data-aa]');
  if (p) { aideId = p.dataset.ap; const y = $('aideNav').scrollTop; aideLire(true); $('aideNav').scrollTop = y; aideVoir(); }
  else if (v) guideMontrer(v.dataset.av);
  else if (a && a.dataset.aa === 'liste') { $('aideCorps').classList.remove('lit'); const b = $('aideNav').querySelector('[aria-current]'); if (b) b.focus(); }
  else if (a && a.dataset.aa === 'revoir') tutoRevoir();
  else if (a && a.dataset.aa === 'conseils') { conseilRegler(conseil.off); const b = a; b.setAttribute('aria-pressed', !conseil.off); b.textContent = `Conseils pendant le jeu : ${conseil.off ? 'non' : 'oui'}`; }
});
$('aideQ').addEventListener('input', () => { $('aideCorps').classList.remove('lit'); aideNav(); $('aideNav').scrollTop = 0; });
$('aideForm').addEventListener('submit', e => { e.preventDefault(); const b = $('aideNav').querySelector('[data-ap]'); if (b && $('aideQ').value.trim()) b.click(); });
$('aideX').addEventListener('click', aideFermer);
$('aideBtn').addEventListener('click', () => aideOuvrir());
