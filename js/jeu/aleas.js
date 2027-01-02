// Sylve, le jeu : aleas.
// Aléas : pluie d'été, ravageurs, basculement d'un milieu.
'use strict';

// ---------- pluie d'été (savoir Approvisionnement) ----------
function rainTick(dt) {
  if (!has('pluie')) return;
  G.rainT += dt;
  if (G.rainT < SKILL.pluie[0]) return;
  G.rainT = 0;
  G.enc.buffs = G.enc.buffs.filter(x => x.until > G.time).concat([{ b: ORDER.slice(), m: SKILL.pluie[2], until: G.time + SKILL.pluie[1] }]); // les pluies passées s'effacent
  scene3('pluie', SKILL.pluie[1]);
  toast("Pluie d'été", `Toute la parcelle produit ×${SKILL.pluie[2]} pendant ${SKILL.pluie[1]} s.`, 'Compris', null);
}

// ---------- ravageurs ----------
// Une espèce trop dominante attire une pullulation : sa production baisse jusqu'à ce que la diversité revienne,
// que la pullulation passe, ou qu'on installe des auxiliaires (payés en récoltes).
// ravageur de l'espèce : celui des données écologiques s'il est connu, sinon pucerons ou chenilles
const pestName = id => byId[id].sensible || (WOODY.has(id) ? 'Chenilles' : 'Pucerons');
// maladies (bactérie, champignon) : on assainit ; insectes : on accueille leurs prédateurs
const isDisease = id => /feu bactérien|fusariose/i.test(byId[id].sensible || '');
const pestDur = () => PEST.dur * (has('genie') ? SKILL.genie : 1) * idee('pestDuree');
const cureCost = () => Math.max(20, Math.round(rates().A * PEST.cure * idee('soins')));
function pestTick(dt) {
  if (!mode().pest) { if (G.pest) endPest('Mode Paisible : la pullulation disparaît.'); return; }
  const h = health();
  if (G.pest) {
    G.pest.left -= dt;
    if (mode().death) {
      G.pest.dead = (G.pest.dead || 0) + dt;
      if (G.pest.dead >= DEATH_EVERY && (G.bought[G.pest.id] || 0) > 0) {
        G.pest.dead = 0;
        const id = G.pest.id;
        if (SylveScene.removePlant(id)) { G.bought[id]--; counts = SylveScene.counts(); announce(`Un plant de ${byId[id].nom} est mort.`); floatMsg(`−1 ${byId[id].nom}`); }
      }
    }
    const q = h.share[G.pest.id] || 0;
    if (G.pest.left <= 0 || q < PEST.from - .05) endPest(q < PEST.from - .05 ? 'La diversité a repris le dessus : la pullulation recule.' : 'La pullulation est passée.');
    return;
  }
  G.pestT += dt; if (G.pestT < PEST.every) return;
  G.pestT = 0;
  const from = PEST.from + (has('seuils') ? SKILL.seuils : 0);
  if (!h.maxId || h.max <= from || (counts[h.maxId] || 0) < PEST.minN) return;
  const stab = rates().R / 100;
  const p = (h.max - from) * PEST.k * (1 - stab / 2) * (has('auxiliaires') ? SKILL.auxiliaires : 1);
  if (Math.random() >= p) return;
  G.pest = { id: h.maxId, left: pestDur() };
  const o = byId[h.maxId];
  toast(`${pestName(o.id)} sur ${o.nom}`, `Trop de ${o.nom} au même endroit : sa production baisse de moitié. Varie tes plantes, ou ${isDisease(o.id) ? 'assainis les pieds atteints' : 'installe des auxiliaires'}.`, 'Voir', () => openFiche(o.id));
  SylveScene.highlight(o.id, true); setTimeout(() => SylveScene.highlight(o.id, false), 2500);
  scene3('ravage', o.id); drawPest();
}
function endPest(msg) { if (!G.pest) return; G.pest = null; scene3('ravage', null); announce(msg); drawPest(); }
function cure() {
  const c = cureCost(); if (!G.pest || G.rec < c) return;
  G.rec -= c; endPest(isDisease(G.pest.id) ? 'Parties atteintes taillées et évacuées : la maladie recule.' : 'Haies, nichoirs et bandes fleuries installés : les auxiliaires régulent la pullulation.'); draw();
}
function drawPest() {
  const b = $('pestBtn');
  if (!G.pest) { notifier('pestBtn', null); return; }
  const o = byId[G.pest.id], c = cureCost();
  notifier('pestBtn', G.pest); b.setAttribute('aria-disabled', G.rec < c); // pas « disabled » : le bouton ne recevrait plus le geste du doigt
  const dis = isDisease(o.id);
  b.innerHTML = `${esc(pestName(o.id))} sur ${esc(o.nom)} · ${dis ? 'Assainir' : 'Auxiliaires'} : ${big(c)} récoltes`;
  b.title = G.rec < c ? 'Récoltes insuffisantes : diversifie tes plantes pour faire reculer le problème.' : dis ? 'Tailler et évacuer les parties atteintes.' : 'Installer haies, nichoirs et bandes fleuries pour accueillir les prédateurs des ravageurs.';
}

// ---------- aspect des milieux : LE SEUL POINT D'ENVOI vers le moteur ----------
// La méthode « usure » du moteur (milieu, { sol, vegetation, eau, net }) remplace tout l'état d'un milieu (docs/moteur.md) :
// deux appelants s'effaceraient l'un l'autre. Tout passe donc par usureEnvoi(), et nulle part ailleurs dans le jeu (tools/verifier.js le contrôle).
// Chaque source d'usure est une fonction (milieu) → { sol, vegetation, eau } ou null ; l'état envoyé est le maximum, composante par
// composante, de toutes les sources : le Basculement, et l'état écologique du milieu quand un hameau est accueilli (USURE_SOURCES).
// Le moteur ne lit pas la partie : le jeu mémorise ce qu'il a envoyé (usureVue) et renvoie l'état d'un milieu dès qu'il change (à chaque
// pas de l'horloge, sans rien envoyer s'il n'a pas changé), et celui des neuf milieux au démarrage et à chaque entrée ou retour de visite.
// Rien n'est ajouté à la partie.
const tipDur = () => TIP.dur * (has('genie') ? SKILL.genie : 1);
// Basculement : végétation « mauvaise », sol et eau « médiocres » ; pendant la restauration, l'aspect revient peu à peu, par vingtièmes.
function usureBascule(b) {
  const d = G.deg[b], k = !d ? 0 : d.left == null ? 1 : Math.min(1, Math.ceil(Math.max(0, d.left) / tipDur() * 20) / 20);
  return k ? { vegetation: k, sol: k * 2 / 3, eau: k * 2 / 3 } : null;
}
// État écologique d'un milieu (domaine actif seulement) : rien au-dessus de 50 (« bon » et « moyen » ne se voient pas), puis de plus en plus jusqu'à 0.
// Par douzièmes, pour n'envoyer un changement que lorsqu'il se voit. L'eau verdit avec la charge en phosphore ; la mare se trouble tant que la situation « algues » est ouverte.
const usureNote = x => Math.round(Math.max(0, Math.min(1, (50 - x) / 50)) * 12) / 12, USURE_EAUX = ['mare', 'ripisylve', 'tourbiere', 'marais'];
function usureDomaine(b) {
  const D = G.agr.accueil ? G.agr.dom : null, x = D && D.dort < 2 ? D.mil[b] : null; if (!x) return null;
  const e = { sol: usureNote(x.sol), vegetation: usureNote(x.aux) }, vert = USURE_EAUX.includes(b) ? usureNote(100 - x.ph) : 0;
  if (vert) e.eau = { vert, trouble: 0 };
  // La mare reste trouble à l'œil tant que le jeu dit que l'eau n'est pas claire (situation « algues » ouverte), même quand la charge est redescendue sous 50.
  if (b === 'mare' && (D.tr || D.si.algues)) e.eau = { vert: Math.max(vert, D.tr ? .5 : .25), trouble: D.tr ? .5 : .25 };
  return e;
}
const USURE_SOURCES = [usureBascule, usureDomaine];
// L'eau se donne par un nombre ou par { vert, trouble } : dès qu'une source détaille, tout est comparé sous la forme détaillée
// (pour un nombre, le moteur prend vert = 1,5 × eau plafonné à 1, et trouble de 0 à 1 entre 2/3 et 1).
const usureEau = e => typeof e === 'number' ? { vert: Math.min(1, 1.5 * e), trouble: Math.max(0, Math.min(1, (e - 2 / 3) * 3)) } : { vert: +(e && e.vert) || 0, trouble: +(e && e.trouble) || 0 };
function usureCompose(b) {
  const r = { sol: 0, vegetation: 0, eau: 0 };
  for (const source of USURE_SOURCES) {
    const e = source(b); if (!e) continue;
    r.sol = Math.max(r.sol, +e.sol || 0); r.vegetation = Math.max(r.vegetation, +e.vegetation || 0);
    if (typeof r.eau === 'number' && (typeof e.eau === 'number' || e.eau == null)) r.eau = Math.max(r.eau, e.eau || 0);
    else { const x = usureEau(r.eau), y = usureEau(e.eau); r.eau = { vert: Math.max(x.vert, y.vert), trouble: Math.max(x.trouble, y.trouble) }; }
  }
  return r;
}
let usureVue = null; // ce qui a été envoyé au moteur, par milieu (null avant le premier envoi)
const USURE_NEUF = JSON.stringify({ sol: 0, vegetation: 0, eau: 0 });
// tout : renvoie l'état des neuf milieux, changé ou non (démarrage, visite) ; net : sans transition.
// Le premier envoi est toujours net : un milieu déjà basculé dans la sauvegarde apparaît tel quel, sous l'écran de chargement.
function usureEnvoi(tout, net) {
  const debut = !usureVue; if (debut) usureVue = {};
  for (const b of ORDER) {
    const e = usureCompose(b), cle = JSON.stringify(e);
    if (!tout && (usureVue[b] || USURE_NEUF) === cle) continue;
    usureVue[b] = cle; e.net = !!net || debut; scene3('usure', b, e);
  }
  pratiqueEnvoi(tout, net || debut); // les pratiques du domaine suivent les mêmes moments : démarrage, changement, entrée et retour de visite
}

// ---------- Basculement ----------
// « Voir » un milieu basculé : la caméra va sur lui (sur téléphone, la vue d'accueil le cache derrière l'interface), puis sa fiche s'ouvre.
function usureVoir(b) {
  if (SylveScene.current() === 'ile') { setView('parcelle'); SylveScene.flyToBiome(b); }
  openFiche(b);
}
function tipTick(dt) {
  for (const b in G.deg) if (G.deg[b].left != null) { G.deg[b].left -= dt; if (G.deg[b].left <= 0) { delete G.deg[b]; toast(`${bName(b)} ${accorde(b, 'restauré')}`, 'Le milieu produit de nouveau normalement.', 'Compris', null); } }
  // Mode Paisible (« ni ravageurs ni Basculement ») : aucun milieu ne reste basculé. Un milieu basculé avant le changement de mode, ou
  // dans une sauvegarde, est restauré sans coût et retrouve son aspect ; revenir à un autre mode ne le fait pas rebasculer.
  if (!mode().tip) {
    if (Object.keys(G.deg).length) { G.deg = {}; announce('Mode Paisible : aucun milieu ne reste basculé.'); }
    G.tipT = 0; G.tipA = 0; usureEnvoi(); return;
  }
  usureEnvoi();
  if (document.hidden) return;
  const actif = Math.min(dt, AGR.gel * speed); // appareil en veille : le compteur « n’avance jamais pendant ton absence », au réveil non plus
  const h = health(), bm = h.maxId ? byId[h.maxId].biome : null;
  if (bm && h.max > TIP.share && G.deg[bm]) { G.tipT = 0; G.tipA = 0; } // ce milieu a déjà basculé : ni compteur ni alerte tant qu'il n'est pas restauré
  else if (h.max > TIP.share && h.maxId) {
    G.tipT += actif;
    if (G.tipT >= TIP.time) {
      G.tipT = 0; G.tipA = 0;
      G.deg[bm] = { left: null }; agrMilieu(bm).basc++;
      toast(`${bName(bm)} ${verbe(bm, 'a', 'ont')} basculé`, 'Trop uniforme, le milieu s’est appauvri : il produit moitié moins jusqu’à sa restauration.', 'Voir', () => usureVoir(bm));
      return;
    }
    const n = TIP.alerts.filter(x => G.tipT >= x).length;
    if (n > G.tipA) {
      G.tipA = n;
      const o = byId[h.maxId], left = Math.max(1, Math.ceil((TIP.time - G.tipT) / 60));
      toast(`Alerte ${n} sur 3 : ${o.nom}`, `${o.nom} occupe ${fr(h.max * 100)} % de son milieu. Dans ${left} min, ${bName(o.biome)} ${verbe(o.biome, 'basculera', 'basculeront')} si rien ne change.`, 'Voir', () => openFiche(o.id));
    }
  } else if (G.tipT > 0) {
    G.tipT = Math.max(0, G.tipT - dt * TIP.back);
    G.tipA = TIP.alerts.filter(x => G.tipT >= x).length;
  }
}
// Prix d'une restauration : TIP.cure secondes de récoltes au rythme du moment (docs/conception.md, § 4). Il suit donc la production de
// récoltes : saison (l'été les majore), ravageur en cours, concentration. Le libellé le dit (« 10 min de récoltes ») pour que le chiffre se comprenne.
const restoreCost = () => Math.max(TIP.minCost, Math.round(rates().A * TIP.cure * idee('soins')));
const restorePrix = c => `${fr(TIP.cure * idee('soins') / 60)} min de récoltes (${big(c)})`;
const degNow = () => Object.keys(G.deg).find(b => G.deg[b].left == null) || Object.keys(G.deg)[0];
// Garde contre le double-clic : avec deux milieux basculés, le bouton d'alerte propose aussitôt le suivant sous le même pointeur.
// Un second geste dans la seconde qui suit un paiement est ignoré.
const RESTORE_GARDE = 1000;
let restoreClic = -RESTORE_GARDE;
const restoreGarde = () => performance.now() - restoreClic < RESTORE_GARDE;
// cible : un milieu (bouton de sa fiche) ; sinon le premier milieu à restaurer (bouton d'alerte).
function restore(cible) {
  const b = typeof cible === 'string' ? cible : degNow(), c = restoreCost();
  if (!b || !G.deg[b] || G.deg[b].left != null || G.rec < c || restoreGarde()) return;
  restoreClic = performance.now();
  G.rec -= c; G.deg[b].left = tipDur();
  announce(`${bName(b)} : restauration lancée.`); drawTip(); draw();
  setTimeout(drawTip, RESTORE_GARDE + 20);
}
function drawTip() {
  const el = $('tipBtn'), b = degNow();
  ficheBascule();
  if (b) {
    const d = G.deg[b], c = restoreCost();
    notifier('tipBtn', b + (d.left != null ? ' restauration' : ''));
    if (d.left != null) { el.setAttribute('aria-disabled', true); el.textContent = `${bName(b)} : restauration en cours, ${Math.ceil(d.left)} s`; }
    else { el.setAttribute('aria-disabled', G.rec < c || restoreGarde()); el.textContent = `${bName(b)} ${verbe(b, 'a', 'ont')} basculé · Restaurer : ${restorePrix(c)}`; }
    return;
  }
  if (G.tipA > 0 && mode().tip) { notifier('tipBtn', 'concentration'); el.setAttribute('aria-disabled', true); el.textContent = `Concentration trop forte : bascule dans ${Math.max(1, Math.ceil((TIP.time - G.tipT) / 60))} min`; return; }
  notifier('tipBtn', null);
}
function floatMsg(t) { const f = document.createElement('div'); f.className = 'float'; f.style.fontSize = '1.125rem'; f.textContent = t; f.style.left = '50%'; f.style.top = '40%'; document.body.appendChild(f); setTimeout(() => f.remove(), 1200); }
