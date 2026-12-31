// Sylve, le jeu : renouveau.
// Renouveau (prestige), saisons, objectifs du cycle, et l'horloge du jeu.
'use strict';

// ---------- Renouveau (prestige) ----------
// La Fertilité du pays (1 sans hameau ou domaine endormi, jamais moins) multiplie l'Humus du cycle.
const domFertilite = () => window.SYLVE_ECO.domFertilite(G.agr).total;
const humusGain = () => Math.floor(humusFor(G.total) * domFertilite() + 1e-9);
// Milieux que le hameau garde ouverts au Renouveau : seulement parmi ceux que le joueur a ouverts dans ce cycle. Aucun sans hameau ou domaine endormi.
const domMilieuxGardes = () => { const d = G.agr.accueil ? G.agr.dom : null; return d && d.dort < 2 ? window.SYLVE_ECO.domGardes(d).filter(b => b !== 'friche' && G.unl.includes(b)) : []; };
const canRenew = () => isOpen(RENEW_AT) && humusGain() >= 1 && !G.proj && !document.body.classList.contains('cine');
// Le Renouveau se confirme en deux gestes séparés. Le premier arme le bouton ; pendant RENEW_GARDE millisecondes il reste inerte (un
// double-clic, ou deux appuis rapprochés sur Entrée, ne lancent donc rien), puis il attend la confirmation. Sans réponse au bout de
// RENEW_OUBLI millisecondes, ou sur « Annuler », tout revient à l'état de départ. Le délai est le même en « moins d'animations » : rien ne bouge.
const RENEW_GARDE = 1200, RENEW_OUBLI = 12000;
let renewArm = 0, renewFin = 0; // renewArm : instant du premier geste (0 : rien d'armé) ; renewFin : minuterie de l'oubli
const renewEtat = () => !renewArm ? 'repos' : performance.now() - renewArm < RENEW_GARDE ? 'attente' : 'pret';
function renewAnnule(dit) {
  if (!renewArm) return;
  renewArm = 0; clearTimeout(renewFin); drawRenew();
  if (dit) announce('Renouveau annulé.');
}
$('renewNon').addEventListener('click', () => { $('renewBtn').focus(); renewAnnule(true); }); // le focus ne se perd pas avec le bouton qui disparaît
function renew() {
  if (!canRenew()) { renewAnnule(); return; }
  if (!renewArm) {
    renewArm = performance.now(); drawRenew();
    setTimeout(() => { if (renewArm) drawRenew(); }, RENEW_GARDE + 30);
    clearTimeout(renewFin); renewFin = setTimeout(() => renewAnnule(true), RENEW_OUBLI);
    return;
  }
  if (renewEtat() !== 'pret') return; // second geste trop rapproché : ignoré
  clearTimeout(renewFin); foncRenouveau();
  const gain = humusGain(), n = saveForme(Object.assign(fresh(), {
    life: G.life + G.total, humus: G.humus + gain, humusAll: G.humusAll + gain, terreau: G.terreau, nodes: G.nodes, runs: G.runs + 1,
    enc: Object.assign(newEnc(), { seen: G.enc.seen, coll: G.enc.coll, pity: G.enc.pity }), read: G.read, uid: G.uid, fast: G.fast,
    rec: has('greniers') ? G.rec : 0, emerv: 0, mode: G.mode, agr: agrBilan(), mythes: G.mythes, plus: G.plus, unl: ['friche'].concat(domMilieuxGardes())
  }));
  noSave = true;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign(n, { v: SAVE_V, t: Date.now() }))); } catch (e) { /* rien */ }
  // la partie est déjà enregistrée : la scène peut se passer à tout moment sans rien perdre
  Promise.all([Promise.race([pushCloud(n), new Promise(ok => setTimeout(ok, 6000))]), sceneRenouveau(gain)]).finally(() => location.reload());
}
// Scène du Renouveau : les feuilles tombent, deviennent humus, un germe sort.
// RENOUV_T : les temps de la scène (humus, germe, fin), seule source ; le germe du CSS reçoit le sien par --germe.
const RENOUV_T = { humus: 1900, germe: 3900, fin: 6200 };
function sceneRenouveau(gain) {
  const el = $('renouv'), T0 = [['Les feuilles tombent.', 0], ['Champignons, vers et bactéries les transforment en humus.', RENOUV_T.humus], [`+${fr(gain)} Humus. Une graine germe.`, RENOUV_T.germe]];
  el.style.setProperty('--germe', RENOUV_T.germe + 'ms');
  $('feuilles').innerHTML = RMq.matches ? '' : Array.from({ length: 34 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${(i * 53 % 100) / 55}s;--r:${(i * 71) % 360}deg;--c:${['#e0a33a', '#c9682f', '#a9b64a', '#d98a3a', '#8f5a2e'][i % 5]}"></i>`).join('');
  el.hidden = false; el.classList.add('on'); $('renouvPasse').focus();
  return new Promise(ok => {
    T0.forEach(([t, d]) => setTimeout(() => { $('renouvTxt').textContent = t; }, RMq.matches ? d / 2.5 : d));
    if (!RMq.matches) setTimeout(() => celebrer(3, el.querySelector('svg')), RENOUV_T.germe + MOUV.t3);
    setTimeout(ok, RMq.matches ? RENOUV_T.fin / 2.5 : RENOUV_T.fin); $('renouvPasse').onclick = ok;
  });
}

// ---------- bilan écologique ----------
// Les règles et la formule sont dans js/economy.js ; ici, seulement la mesure pendant le jeu et le bilan au Renouveau.
const agrArr = x => Math.round(x * 1000) / 1000; // au millième de seconde : la sauvegarde reste courte
const agrAchats = b => AGR_ESP[b].map(id => G.bought[id] || 0);
const agrFaune = (b, vus) => { const L = D.animaux.filter(a => a.biome === b && a.rarete !== 'Légendaire'); // un légendaire est trop rare pour compter ici
  return L.length ? L.filter(a => vus && vus[a.id]).length / L.length : 1; };
function agrMilieu(b) { return G.agr.m[b] || (G.agr.m[b] = agrVide()); }
// Appelé à chaque tic, avant les aléas : dt en secondes de jeu, h = health() du tic.
// Le temps compté suit le jeu (mode démonstration compris), mais un tic ne compte jamais plus de AGR.gel secondes réelles :
// un onglet en arrière-plan reste du jeu actif, un appareil en veille non. Rien n'est compté pendant l'absence (offline()).
function agrTick(dt, h) {
  const d = Math.min(dt, AGR.gel * speed); if (!(d > 0)) return;
  const A = G.agr, pb = G.pest && mode().pest && byId[G.pest.id] ? byId[G.pest.id].biome : null, dp = pb ? Math.min(d, Math.max(0, G.pest.left)) : 0;
  A.t = agrArr(A.t + d); A.cyc = agrArr(A.cyc + d);
  for (const b of G.unl) {
    const m = agrMilieu(b); let max = 0;
    for (const id of AGR_ESP[b]) max = Math.max(max, h.share[id] || 0);
    m.ouv = agrArr(m.ouv + d);
    if (agrEquilibre(agrAchats(b), max)) m.eq = agrArr(m.eq + d);
    if (b === pb) m.pest = agrArr(m.pest + dp);
  }
  // Horloge du domaine : à l'arrêt tant que le hameau n'est pas accueilli. Ensuite, elle reçoit le même temps que le bilan (mode démonstration
  // compris) ; ce qui dépasse AGR.gel secondes réelles dans un seul tic (appareil en veille) compte comme une absence.
  if (A.accueil) { agrAvance(d, false); agrAvance(agrTic(dt, speed).absence, true); }
}
// Fait avancer l'horloge du domaine de d secondes, par sous-pas d'une demi-saison au plus, coupés aux changements de saison (agrSousPas).
// absent : le joueur n'était pas là (page fermée ou appareil en veille). Les règles du domaine (production, besoins, pollutions, jauges, bilans de fin
// d'année) sont dans domAvance() (js/economy.js) : elles se calculent sur une grille fixe de 15 s, donc le même temps donne le même résultat en un tic
// ou en mille. Pendant l'absence, rien ne descend d'un état, aucune situation n'avance et la mare ne se trouble pas.
function agrAvance(d, absent) {
  const A = G.agr; if (!(d > 0)) return; const h0 = A.h;
  for (const p of agrSousPas(A.h, d)) A.h = agrBorne(agrArr(p.h + p.d)); // jamais au-delà de AGR.hMax
  if (A.dom) domEvenements(window.SYLVE_ECO.domAvance(A, domCtx(absent), h0, A.h), absent);
}
// Accueil du hameau : l'horloge du domaine démarre, calée sur la saison en cours, et devient la saison du jeu (voir saison(), js/jeu/etat.js).
// Toujours au choix du joueur, et seulement après un premier Renouveau : l'interface passe par domAccueillir() (js/jeu/domaine.js), qui le vérifie.
function agrAccueillir() {
  if (G.agr.accueil) return;
  Object.assign(G.agr, agrAccueil(G.agr, G.time));
  G.agr.dom = window.SYLVE_ECO.domNeuf(G.agr.mem, G.mode, G.agr.h); accCommence(); // le Kraken a pu passer avant (js/jeu/acceleration.js)
}
// Note de chaque milieu ouvert, d'après l'état présent : null si le milieu n'est pas encore noté.
function agrNotes() {
  const N = {};
  for (const b of G.unl) { const m = agrMilieu(b); N[b] = agrNote({ achats: agrAchats(b), faune: agrFaune(b, G.enc.seen), ouv: m.ouv, eq: m.eq, pest: m.pest, basc: m.basc, deg: !!G.deg[b] }); }
  return N;
}
// Au Renouveau : la mémoire de chaque milieu ouvert reçoit la note du cycle, puis les compteurs repartent de zéro.
// L'année agricole est celle du temps de jeu enregistré (A.t) avant l'accueil du hameau, celle de l'horloge du domaine ensuite (agrAnnee).
function agrBilan() {
  const A = G.agr, N = agrNotes(), an = agrAnnee(A), n = agrNeuf(), notes = {};
  for (const b of ORDER) {
    if (b in N) { notes[b] = N[b] ? N[b].note : null; n.mem[b] = agrMemoire(A.mem[b] || null, notes[b], A.cyc, an); }
    else if (A.mem[b]) n.mem[b] = A.mem[b];
  }
  n.t = A.t; n.dur = A.cyc;
  n.pays = agrPays(notes); // note du pays : rangée, ni affichée ni utilisée
  n.accueil = A.accueil; n.h = A.h; n.h0 = A.h0; n.dom = A.dom; n.acc = A.acc; // l'horloge du domaine et le domaine traversent le Renouveau
  for (const b of domMilieuxGardes()) n.m[b] = agrVide();
  return n;
}

// ---------- saisons ----------
// Effets de la 3D facultatifs : absents du mode sans 3D, une erreur ici ne doit jamais arrêter la partie.
function scene3(nom, a, b, c) { try { if (SylveScene[nom]) SylveScene[nom](a, b, c); } catch (e) { console.warn(e); } }
let saisonVue = null, saisonPart = 0;
const SAISON_PAS = 1 / 90; // le paysage avance dans sa saison par pas de dix secondes
// Le nom de la saison ; après l'accueil du hameau, l'année du domaine le suit (« Été · an 2 »).
function saisonNom() { $('saisonN').textContent = saison().nom + (G.agr.accueil ? ` · an ${agrHorloge(G.agr.h).an}` : ''); }
function seasonTick() {
  const s = saison(), part = G.agr.accueil ? agrHorloge(G.agr.h).part : G.time % SEASON_T / SEASON_T;
  if (s === saisonVue) { if (Math.abs(part - saisonPart) >= SAISON_PAS) { saisonPart = part; scene3('saison', SEASONS.indexOf(s), false, part); } return; }
  const debut = saisonVue === null; saisonVue = s; saisonPart = part;
  scene3('saison', SEASONS.indexOf(s), debut, part);
  const el = $('saison'); el.dataset.s = s.id; saisonNom(); $('saisonD').textContent = s.d;
  el.title = `${s.nom} : ${s.d}. Une saison dure ${SEASON_T / 60} min de jeu.`;
  if (!debut) announce(`${s.nom} : ${s.d}.`);
}

// ---------- objectifs du cycle ----------
function goals() {
  const B = Object.values(G.bought), val = { obs: G.obj.obs, sorties: G.obj.sorties, especes: B.filter(x => x >= 5).length, paliers: B.reduce((q, x) => q + level(x), 0), plants: B.reduce((q, x) => q + x, 0) };
  return goalSet(G.runs, G.obj.s).map(g => ({ k: g.k, n: g.n, v: Math.min(g.n, val[g.k]), t: GOALS[g.k].t(g.n), ok: G.obj.done.includes(g.k) }));
}
// Les objectifs tenus à peu d'intervalle tiennent dans un seul message.
let goalFaits = [], goalTous = false, goalFin = 0;
function goalDire() {
  const L = goalFaits, n = L.length; goalFaits = []; if (!n) return;
  toast(n > 1 ? `${n} objectifs tenus` : 'Objectif tenu', `${n > 1 ? '' : L[0].t + ' : '}+${L.reduce((q, x) => q + x.h, 0)} Humus.${goalTous ? ' De nouveaux objectifs t’attendent.' : ''}`, 'Voir l’arbre', () => setView('arbre'), 2); goalTous = false;
}
function goalTick() {
  let fait = null; const h = goalHumus(G.obj.s);
  for (const g of goals()) if (!g.ok && g.v >= g.n) { G.obj.done.push(g.k); G.humus += h; G.humusAll += h; fait = g; goalFaits.push({ t: g.t, h }); }
  if (!fait) return;
  const tous = goals().every(g => g.ok);
  if (tous) { G.obj.s++; G.obj.done = []; }
  goalTous = goalTous || tous; clearTimeout(goalFin); goalFin = setTimeout(goalDire, 1500);
  saveLocal(); if (view === 'arbre') buildTree();
}
// La liste n'est reconstruite que si les objectifs changent : entre-temps, textes et jauges se mettent à jour sur place (les jauges glissent).
function drawGoals() {
  const L = goals(), el = $('goals'), cle = G.obj.s + '/' + L.map(g => g.k + ':' + g.n).join('|');
  if (el.dataset.cle !== cle) {
    el.dataset.cle = cle;
    el.innerHTML = `<h3>Objectifs du cycle</h3><ul>${L.map(g => `<li><span>${esc(g.t)}</span><b></b><div class="bar"><i></i></div></li>`).join('')}</ul><p class="note">Chaque objectif rapporte ${goalHumus(G.obj.s)} Humus.</p>`;
  }
  el.querySelectorAll('li').forEach((li, i) => {
    const g = L[i], b = li.querySelector('b'), t = g.ok ? 'Tenu' : fr(g.v) + ' / ' + fr(g.n);
    li.classList.toggle('ok', g.ok); if (b.textContent !== t) b.textContent = t; jauge(li.querySelector('i'), g.v / g.n);
  });
}

function drawRenew() {
  const g = humusGain(), b = $('renewBtn');
  $('humusN').textContent = fr(G.humus);
  $('humusInfo').textContent = `Humus gagné en tout : ${fr(G.humusAll)}, soit +${fr(G.humusAll * HUMUS_BONUS * 100)} % de sève pour toujours. Cycles terminés : ${G.runs}.`;
  // ce qui est perdu et gardé, toujours sous les yeux (les récoltes ne passent qu'avec le savoir « Greniers »)
  const garde = has('greniers'), gardes = domMilieuxGardes(), perdu = `${gardes.length ? 'Le Renouveau efface tes plantations. Les milieux que le hameau garde restent ouverts, et les cultures continuent. ' : ''}Tu perds : la sève, l’Émerveillement,${garde ? '' : ' les récoltes,'} toutes tes plantations, les milieux ouverts${gardes.length ? ' que le hameau ne garde pas' : ''} et les objectifs en cours.`;
  const gardeTxt = `Tu gardes : l’Humus, les savoirs, le terreau,${garde ? ' les récoltes,' : ''} les animaux observés, les fiches lues, le mode de jeu et le score du classement.${G.agr.accueil ? ` Le domaine continue.${gardes.length ? ` Restent ouverts : ${gardes.map(bName).join(', ')}.` : ''}` : !G.runs ? ' Ensuite, des gens pourront demander à s’installer dans le pays que tu as restauré.' : ''}`;
  if ($('renewPerd').textContent !== perdu) $('renewPerd').textContent = perdu;
  if ($('renewGarde').textContent !== gardeTxt) $('renewGarde').textContent = gardeTxt;
  domUiRenouveau();
  if (renewArm && !canRenew()) renewAnnule();
  const etat = renewEtat(), non = $('renewNon'), dit = $('renewDit');
  // pas « disabled » pendant l'attente : le bouton garde le focus du clavier
  if (!isOpen(RENEW_AT)) { b.disabled = true; b.textContent = `Renouveau possible après « ${PROJ[RENEW_AT].t} »`; b.dataset.etat = 'repos'; non.hidden = true; dit.textContent = ''; return; }
  b.disabled = !canRenew();
  b.dataset.etat = etat; b.classList.toggle('arm', etat === 'pret'); b.setAttribute('aria-disabled', etat === 'attente');
  const t = etat === 'attente' ? 'Renouveau : confirmation possible dans un instant' : etat === 'pret' ? `Confirmer le Renouveau : repartir de la friche (+${g} Humus)`
    : g >= 1 ? `Faire un Renouveau : +${g} Humus` : `Renouveau : encore ${big(window.SYLVE_ECO.HUMUS_K - G.total)} sève à récolter dans ce cycle`;
  if (b.textContent !== t) b.textContent = t;
  non.hidden = etat === 'repos';
  const d = etat === 'attente' ? 'Rien n’est encore lancé. Lis ce que tu perds et ce que tu gardes : tu pourras confirmer dans une seconde.'
    : etat === 'pret' ? `Confirme pour repartir de la friche, ou annule. Sans réponse, la demande s’annule d’elle-même au bout de ${fr(RENEW_OUBLI / 1000)} s.` : '';
  if (dit.textContent !== d) dit.textContent = d;
  drawGoals();
}
// L'horloge du jeu, lancée par start() quand tous les scripts sont chargés.
function lancerHorloge() {
  let last = performance.now(), tick = 0;
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000 * speed; last = now;
    const r = rates(); foncTic(r); G.seve += r.S * dt; G.total += r.S * dt; G.rec += r.A * dt; G.emerv += r.C * dt;
    agrTick(dt, r.h); G.time += dt; seasonTick(); encTick(dt); pisteTick(dt); pestTick(dt); tipTick(dt); rainTick(dt);
    stepProject(dt); draw();
    if (++tick % 2 === 0) { drawShop(); drawEnc(); drawPest(); drawTip(); if (view === 'arbre') drawRenew(); domUiTic(); accTic(); enqTic(); nivTic(); drawHumusTab(); goalTick(); domUiRenouvDit(); tutoTick(); conseilTic(); }
  }, MOUV.pas);

  // petites bulles de sève au-dessus des plantes
  setInterval(() => {
    if (RMq.matches || view !== 'parcelle' || document.hidden || $('trans').classList.contains('on')) return;
    const p = SylveScene.sample(counts); if (!p) return;
    const o = byId[p.id], f = document.createElement('div');
    f.className = 'pf'; f.textContent = '+' + num(yieldS(o) * 60); f.style.left = p.x + 'px'; f.style.top = p.y + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), MOUV.t5 * 1.5);
  }, 420);
}
