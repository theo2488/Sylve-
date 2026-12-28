// Sylve, le jeu : renouveau.
// Renouveau (prestige), saisons, objectifs du cycle, et l'horloge du jeu.
'use strict';

// ---------- Renouveau (prestige) ----------
const humusGain = () => humusFor(G.total);
const canRenew = () => isOpen(RENEW_AT) && humusGain() >= 1 && !G.proj && !document.body.classList.contains('cine');
let renewArm = false;
function renew() {
  if (!canRenew()) return;
  if (!renewArm) { renewArm = true; drawRenew(); setTimeout(() => { renewArm = false; drawRenew(); }, 6000); return; }
  const gain = humusGain(), n = fresh();
  Object.assign(n, {
    life: G.life + G.total, humus: G.humus + gain, humusAll: G.humusAll + gain, terreau: G.terreau, nodes: G.nodes, runs: G.runs + 1,
    enc: Object.assign(newEnc(), { seen: G.enc.seen, coll: G.enc.coll, pity: G.enc.pity }), read: G.read, uid: G.uid, fast: G.fast,
    rec: has('greniers') ? G.rec : 0, emerv: 0, mode: G.mode, agr: agrBilan()
  });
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

// ---------- bilan écologique (enregistré, ni affiché ni utilisé pour l'instant) ----------
// Les règles et la formule sont dans js/economy.js ; ici, seulement la mesure pendant le jeu et le bilan au Renouveau.
const agrArr = x => Math.round(x * 1000) / 1000; // au millième de seconde : la sauvegarde reste courte
const agrAchats = b => AGR_ESP[b].map(id => G.bought[id] || 0);
const agrFaune = (b, vus) => { const L = D.animaux.filter(a => a.biome === b); return L.length ? L.filter(a => vus && vus[a.id]).length / L.length : 1; };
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
// absent : le joueur n'était pas là (page fermée ou appareil en veille). LE POINT D'ACCROCHE des règles du domaine : production, besoins,
// émissions et bilans de fin d'année se calculeront ici, un sous-pas après l'autre, avec les garde-fous de l'absence (rien ne franchit un seuil
// vers le bas, aucune situation n'avance, aucun milieu ne bascule). Pour l'instant, seul le temps passe.
function agrAvance(d, absent) {
  const A = G.agr; if (!(d > 0)) return;
  for (const p of agrSousPas(A.h, d)) A.h = agrArr(p.h + p.d);
}
// Accueil du hameau : l'horloge du domaine démarre, calée sur la saison en cours, et devient la saison du jeu (voir saison(), js/jeu/etat.js).
// RIEN N'APPELLE ENCORE CETTE FONCTION : l'accueil viendra avec la phase agraire. Elle existe pour que les deux positions soient essayées dès maintenant.
function agrAccueillir() {
  if (G.agr.accueil) return;
  Object.assign(G.agr, agrAccueil(G.agr, G.time));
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
  n.accueil = A.accueil; n.h = A.h; n.h0 = A.h0; // l'horloge du domaine traverse le Renouveau
  return n;
}

// ---------- saisons ----------
// Effets de la 3D facultatifs : absents du mode sans 3D, une erreur ici ne doit jamais arrêter la partie.
function scene3(nom, a, b) { try { if (SylveScene[nom]) SylveScene[nom](a, b); } catch (e) { console.warn(e); } }
let saisonVue = null;
function seasonTick() {
  const s = saison(); if (s === saisonVue) { return; }
  const debut = saisonVue === null; saisonVue = s;
  scene3('saison', SEASONS.indexOf(s), debut);
  const el = $('saison'); el.dataset.s = s.id; $('saisonN').textContent = s.nom; $('saisonD').textContent = s.d;
  el.title = `${s.nom} : ${s.d}. Une saison dure ${SEASON_T / 60} min de jeu.`;
  if (!debut) announce(`${s.nom} : ${s.d}.`);
}

// ---------- objectifs du cycle ----------
function goals() {
  const B = Object.values(G.bought), val = { obs: G.obj.obs, sorties: G.obj.sorties, especes: B.filter(x => x >= 5).length, paliers: B.reduce((q, x) => q + level(x), 0), plants: B.reduce((q, x) => q + x, 0) };
  return goalSet(G.runs, G.obj.s).map(g => ({ k: g.k, n: g.n, v: Math.min(g.n, val[g.k]), t: GOALS[g.k].t(g.n), ok: G.obj.done.includes(g.k) }));
}
function goalTick() {
  let fait = null; const h = goalHumus(G.obj.s);
  for (const g of goals()) if (!g.ok && g.v >= g.n) { G.obj.done.push(g.k); G.humus += h; G.humusAll += h; fait = g; }
  if (!fait) return;
  const tous = goals().every(g => g.ok);
  if (tous) { G.obj.s++; G.obj.done = []; }
  toast('Objectif tenu', `${fait.t} : +${h} Humus.${tous ? ' Trois nouveaux objectifs t’attendent.' : ''}`, 'Voir l’arbre', () => setView('arbre'), 2);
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
  if (!isOpen(RENEW_AT)) { b.disabled = true; b.textContent = `Renouveau possible après « ${PROJ[RENEW_AT].t} »`; return; }
  b.disabled = !canRenew();
  b.classList.toggle('arm', renewArm);
  b.textContent = renewArm ? `Confirmer : repartir de la friche (+${g} Humus)` : g >= 1 ? `Faire un Renouveau : +${g} Humus` : `Renouveau : encore ${big(window.SYLVE_ECO.HUMUS_K - G.total)} sève à récolter dans ce cycle`;
  drawGoals();
}
// L'horloge du jeu, lancée par start() quand tous les scripts sont chargés.
function lancerHorloge() {
  let last = performance.now(), tick = 0;
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000 * speed; last = now;
    const r = rates(); G.seve += r.S * dt; G.total += r.S * dt; G.rec += r.A * dt; G.emerv += r.C * dt;
    agrTick(dt, r.h); G.time += dt; seasonTick(); encTick(dt); pestTick(dt); tipTick(dt); rainTick(dt);
    stepProject(dt); draw();
    if (++tick % 2 === 0) { drawShop(); drawEnc(); drawPest(); drawTip(); if (view === 'arbre') drawRenew(); drawHumusTab(); goalTick(); tutoTick(); }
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
