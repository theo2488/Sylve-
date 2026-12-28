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
const pestDur = () => PEST.dur * (has('genie') ? SKILL.genie : 1);
const cureCost = () => Math.max(20, Math.round(rates().A * PEST.cure));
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

// ---------- Basculement ----------
// Aspect 3D d'un milieu basculé : végétation « mauvaise », sol et eau « médiocres » ; pendant la restauration, il revient peu à peu.
// Le moteur ne lit pas la partie : à chaque pas de l'horloge on lui rappelle l'état de chaque milieu, seulement quand il a changé
// (au premier pas, sans transition : un milieu déjà basculé dans la sauvegarde apparaît tel quel). Rien n'est ajouté à la partie.
const tipDur = () => TIP.dur * (has('genie') ? SKILL.genie : 1);
let tipVu = null;
function tipScene() {
  const debut = !tipVu; if (debut) tipVu = {};
  for (const b of ORDER) {
    const d = G.deg[b], k = !d ? 0 : d.left == null ? 1 : Math.min(1, Math.ceil(Math.max(0, d.left) / tipDur() * 20) / 20);
    if ((tipVu[b] || 0) === k) continue;
    tipVu[b] = k; scene3('usure', b, { vegetation: k, sol: k * 2 / 3, eau: k * 2 / 3, net: debut });
  }
}
function tipTick(dt) {
  for (const b in G.deg) if (G.deg[b].left != null) { G.deg[b].left -= dt; if (G.deg[b].left <= 0) { delete G.deg[b]; toast(bName(b) + ' restauré', 'Le milieu produit de nouveau normalement.', 'Compris', null); } }
  tipScene();
  if (!mode().tip || document.hidden) return;
  const h = health();
  if (h.max > TIP.share && h.maxId) {
    G.tipT += dt;
    const n = TIP.alerts.filter(x => G.tipT >= x).length;
    if (n > G.tipA) {
      G.tipA = n;
      const o = byId[h.maxId], left = Math.ceil((TIP.time - G.tipT) / 60);
      toast(`Alerte ${n} sur 3 : ${o.nom}`, `${o.nom} occupe ${fr(h.max * 100)} % de son milieu. Dans ${left} min, ${bName(o.biome)} basculera si rien ne change.`, 'Voir', () => openFiche(o.id));
    }
    if (G.tipT >= TIP.time) {
      const b = byId[h.maxId].biome;
      G.tipT = 0; G.tipA = 0;
      if (!G.deg[b]) { G.deg[b] = { left: null }; agrMilieu(b).basc++; toast(`${bName(b)} a basculé`, 'Trop uniforme, le milieu s’est appauvri : il produit moitié moins jusqu’à sa restauration.', 'Voir', () => openFiche(b)); }
    }
  } else if (G.tipT > 0) {
    G.tipT = Math.max(0, G.tipT - dt * TIP.back);
    G.tipA = TIP.alerts.filter(x => G.tipT >= x).length;
  }
}
const restoreCost = () => Math.max(TIP.minCost, Math.round(rates().A * TIP.cure));
const degNow = () => Object.keys(G.deg).find(b => G.deg[b].left == null) || Object.keys(G.deg)[0];
function restore() {
  const b = degNow(), c = restoreCost();
  if (!b || G.deg[b].left != null || G.rec < c) return;
  G.rec -= c; G.deg[b].left = tipDur();
  announce(`Restauration de ${bName(b)} lancée.`); drawTip(); draw();
}
function drawTip() {
  const el = $('tipBtn'), b = degNow();
  if (b) {
    const d = G.deg[b], c = restoreCost();
    notifier('tipBtn', b + (d.left != null ? ' restauration' : ''));
    if (d.left != null) { el.setAttribute('aria-disabled', true); el.textContent = `Restauration de ${bName(b)} : ${Math.ceil(d.left)} s`; }
    else { el.setAttribute('aria-disabled', G.rec < c); el.textContent = `${bName(b)} a basculé · Restaurer : ${big(c)} récoltes`; }
    return;
  }
  if (G.tipA > 0 && mode().tip) { notifier('tipBtn', 'concentration'); el.setAttribute('aria-disabled', true); el.textContent = `Concentration trop forte : bascule dans ${Math.ceil((TIP.time - G.tipT) / 60)} min`; return; }
  notifier('tipBtn', null);
}
function floatMsg(t) { const f = document.createElement('div'); f.className = 'float'; f.style.fontSize = '1.125rem'; f.textContent = t; f.style.left = '50%'; f.style.top = '40%'; document.body.appendChild(f); setTimeout(() => f.remove(), 1200); }
