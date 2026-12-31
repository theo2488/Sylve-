// Sylve, le jeu : rencontres.
// Rencontres avec les animaux, sorties naturalistes, annonces pour lecteurs d'écran.
'use strict';

// ---------- rencontres (butin d'animaux) ----------
// Raretés affichées au joueur : nom, probabilité, symbole, secondes de production offertes, bonus permanent à la 1re observation.
const { RAR, ENC, RENC } = window.SYLVE_ECO;
const RIDX = Object.fromEntries(RAR.map((x, i) => [x[0], i]));
const pityMax = () => has('oeil') ? SKILL.oeil : RENC.pitie;
// Effet de chaque animal : milieux renforcés (b), multiplicateur (m), durée en secondes (d), Émerveillement offert, plants offerts.
// Un effet marqué « my » est l'explosion d'un animal mythique : elle ne se multiplie pas avec les autres (mytheEffets, js/economy.js). calme : sans elle.
function buffMap(calme) {
  const m = {}; let my = 0;
  (G.enc.buffs || []).forEach(x => { if (!(x.until > G.time)) return; if (x.my) { my = Math.max(my, x.m); return; } x.b.forEach(b => { m[b] = (m[b] || 1) * x.m; }); });
  return my && !calme ? window.SYLVE_ECO.mytheEffets(m, my) : m;
}
const mytheEnCours = () => (G.enc.buffs || []).find(x => x.my && x.until > G.time) || null;
// La sève par seconde sans l'explosion en cours : ce que comptent les rencontres, les sorties et l'absence. r : rates().
const seveCalme = r => mytheEnCours() ? window.SYLVE_ECO.production(PROD_CAT, Object.assign(prodEtat(), { effets: buffMap(true) }), prodFacteursJeu()).S : r.S;
const outingCost = () => Math.round(RENC.sortie[0] * idee('sortie') * Math.pow(has('carnet') ? SKILL.sortie : RENC.sortie[1], G.enc.outings));
function rollEnc() {
  const pool = r => D.animaux.filter(a => isOpen(a.biome) && RIDX[a.rarete] === r);
  if (!D.animaux.some(a => isOpen(a.biome))) return null;
  const lo = G.enc.pity >= pityMax() - 1 ? 2 : 0, w = i => RAR[i][1] * (has('mare_peda') && i >= 2 ? 2 : 1);
  let sum = 0; for (let i = lo; i < RAR.length; i++) sum += w(i);
  let x = Math.random() * sum, r = lo;
  for (let i = lo; i < RAR.length; i++) { x -= w(i); if (x <= 0) { r = i; break; } }
  let p = pool(r);
  while (!p.length && r > 0) { r--; p = pool(r); }
  if (!p.length) { r = 0; while (!p.length && r < RAR.length - 1) { r++; p = pool(r); } }
  if (!p.length) return null;
  const neuves = p.filter(a => !G.enc.seen[a.id]); if (neuves.length && Math.random() < .5) p = neuves; // une espèce jamais vue passe une fois sur deux devant les autres
  G.enc.pity = r >= 2 ? 0 : G.enc.pity + 1;
  return { id: p[Math.floor(Math.random() * p.length)].id, r };
}
function encTick(dt) {
  if (document.hidden || G.enc.pending || G.mythes.att) return;
  G.enc.next -= dt;
  if (G.enc.next > 0) return;
  G.enc.next = (RENC.attente[0] + Math.random() * (RENC.attente[1] - RENC.attente[0])) * (has('floraison') ? SKILL.floraison : 1) * (saison().enc || 1) * idee('rencontre');
  const e = rollEnc(); if (!e) return;
  G.enc.pending = e; drawEnc();
  const o = byId[e.id], R0 = RAR[e.r];
  $('encLive').textContent = `Rencontre ${R0[0].toLowerCase()} : ${o.nom}.`;
}
function observe() {
  const e = G.enc.pending; if (!e) return;
  G.enc.pending = null; G.obj.obs++;
  const o = byId[e.id], R0 = RAR[e.r], fx = ENC[e.id] || {}, gain = seveCalme(rates()) * R0[3];
  G.seve += gain; G.total += gain;
  if (fx.b) G.enc.buffs = G.enc.buffs.filter(x => x.until > G.time).concat([{ b: fx.b, m: fx.m, until: G.time + fx.d * ((G.enc.seen[e.id] || 0) >= RENC.fidele[0] ? RENC.fidele[1] : 1) * (has('oeil') ? SKILL.bonusDuree : 1) }]);
  if (fx.emerv) G.emerv += rates().C * fx.emerv;
  if (fx.seed) D.biomes.filter(b => isOpen(b.id)).forEach(b => {
    const ps = D.plantes.filter(p => p.biome === b.id).sort((x, y) => (counts[x.id] || 0) - (counts[y.id] || 0));
    if (ps[0]) for (let i = 0; i < fx.seed; i++) if (SylveScene.addPlant(ps[0].id)) G.gifts[ps[0].id] = (G.gifts[ps[0].id] || 0) + 1;
  });
  const first = !G.enc.seen[e.id];
  G.enc.seen[e.id] = (G.enc.seen[e.id] || 0) + 1;
  if (first) G.enc.coll += R0[4];
  counts = SylveScene.counts();
  if (view === 'parcelle') { SylveScene.focus(e.id); scene3('halo', e.id, e.r); }
  toast(`${R0[2]} ${o.nom}`, `+${big(gain)} sève · ${fx.txt || ''}${first ? ` · Nouvelle espèce : +${fr(R0[4] * 100 * (has('grand_herbier') ? SKILL.grand_herbier : 1), 1)} % de sève pour toujours` : ''}`, 'Fiche', () => openFiche(e.id), first ? 2 : 0);
  drawEnc(); draw();
}
function outing() {
  const c = outingCost();
  if (G.enc.pending || G.mythes.att || G.emerv < c) return;
  const e = rollEnc(); if (!e) return;
  G.emerv -= c; G.enc.outings++; G.obj.sorties++; G.enc.pending = e; drawEnc(); observe();
}
function drawEnc() {
  const b = $('encBtn'), e = G.enc.pending;
  const classe = c => { if (b.className.replace(/ (entre|sort)\b/g, '') !== c) b.className = c; }; // sans toucher à une entrée ou une sortie en cours
  if (!e && mytheBouton(b, classe)) return;
  if (e) { const R0 = RAR[e.r]; b.dataset.mode = 'obs'; classe('encb r' + e.r); const h = `<span aria-hidden="true">${R0[2]}</span> Observer : ${esc(byId[e.id].nom)}`; if (drawEnc.h !== h || !b.firstElementChild) { drawEnc.h = h; b.innerHTML = h; } // sinon l'élément sous le doigt disparaîtrait en plein geste
     b.setAttribute('aria-label', `Observer ${byId[e.id].nom}, rencontre ${R0[0].toLowerCase()}`); notifier('encBtn', e); return; }
  const c = outingCost(), any = D.animaux.some(a => isOpen(a.biome));
  if (any && G.emerv >= c) { b.dataset.mode = 'out'; classe('encb'); b.textContent = `Sortie naturaliste · ${big(c)} Émerveillement`; b.removeAttribute('aria-label'); notifier('encBtn', 'sortie'); }
  else notifier('encBtn', null);
}

// ---------- annonces pour lecteur d'écran (états seulement, jamais les compteurs) ----------
function announce(t) { const el = $('live'); el.textContent = ''; setTimeout(() => { el.textContent = t; }, 60); }
let buyMsg = null;
function announceBuy(o, n) {
  buyMsg = buyMsg && buyMsg.id === o.id ? { id: o.id, n: buyMsg.n + n } : { id: o.id, n };
  clearTimeout(announceBuy.t);
  announceBuy.t = setTimeout(() => { announce(`${buyMsg.n} ${o.nom} planté${buyMsg.n > 1 ? 's' : ''}. Production : ${num(rates().S * 60)} sève par minute.`); buyMsg = null; }, 1000);
}
