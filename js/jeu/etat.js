// Sylve, le jeu : etat.
// État de la partie : catalogue, réglages, prix, diversité et production.
'use strict';

const D = window.SYLVE, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fr = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
const num = n => n < 10 && n % 1 ? fr(n, 1) : big(n);
const big = n => n >= 1e9 ? fr(n / 1e9, 2) + ' Md' : n >= 1e6 ? fr(n / 1e6, 2) + ' M' : n >= 1e4 ? fr(n / 1e3, 1) + ' k' : fr(Math.floor(n));
const RMq = matchMedia('(prefers-reduced-motion: reduce)');
// Jetons de mouvement, en millisecondes : les mêmes durées que --t-1 à --t-5 dans css/interface.css (pas : la cadence de l'horloge du jeu).
const MOUV = { t1: 120, t2: 200, t3: 320, t4: 500, t5: 900, pas: 250 };
const COURBE = { out: 'cubic-bezier(.2,.8,.2,1)', rebond: 'cubic-bezier(.2,1.4,.4,1)' };
// Délai à attendre côté JS pour une transition CSS : en mouvement réduit, tout se ramène au fondu court.
const mouv = k => RMq.matches ? Math.min(MOUV[k], MOUV.t1) : MOUV[k];
// Petite animation ponctuelle (Web Animations API), sur transform, scale, translate ou opacity. Rien en mouvement réduit.
const animer = (el, images, duree, courbe) => el && el.animate && !RMq.matches ? el.animate(images, { duration: duree, easing: courbe || COURBE.out }) : null;
const SV = { S: '#8fd05a', A: '#f5a94a', R: '#5cb6e2', C: '#bf9bec' };
const SN = { S: 'Soutien', A: 'Approvisionnement', R: 'Régulation', C: 'Culturel' };
const BCOL = { friche: '#d2bf74', prairie: '#9ddb5c', mare: '#46b6e2', bocage: '#e8eac8', foret: '#4f9f45', ripisylve: '#7fc7c0', montagne: '#b9b3a6', tourbiere: '#c46d5c', marais: '#5f9fb0' };
const byId = {};
D.biomes.forEach(b => byId[b.id] = { ...b, kind: 'biome' });
D.plantes.forEach(p => byId[p.id] = { ...p, kind: 'plante' });
D.animaux.forEach(a => byId[a.id] = { ...a, kind: 'animal' });
const bName = id => byId[id] ? byId[id].nom : id;

// ---------- économie (voir js/economy.js) ----------
const { TIER, PROJ, yieldS, level, nextMile, MILES, AF, CAP, HUMUS_BONUS, RENEW_AT, humusFor, cover, DOM, SEASONS, SEASON_T, seasonAt, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY, AGR, agrEquilibre, agrNote, agrAn, agrProvisoire, agrMemoire } = window.SYLVE_ECO;
const has = id => G.nodes.includes(id);
// prix et pénalité, une fois appliqués les savoirs acquis
const costOf = (o, k) => Math.ceil(window.SYLVE_ECO.costOf(o, k) * (has('pepiniere') ? SKILL.pepiniere : 1));
const penalty = q => window.SYLVE_ECO.penalty(q - (has('seuils') ? SKILL.seuils : 0));
// force d'un palier et rendement des pieds présents au départ, que deux savoirs améliorent
const msNow = () => has('resilience') ? SKILL.palier : window.SYLVE_ECO.MS;
const effCount = (owned, b) => window.SYLVE_ECO.effCount(owned, b, has('seuils') ? SKILL.sauvages : 0, msNow());
// sève totale à atteindre pour lancer un chantier
const projSeuil = b => Math.round(PROJ[b].reveal * (has('succession') ? SKILL.chantiers : 1));
const saison = () => seasonAt(G.time);
const HV = new Set(['friche', 'prairie', 'mare']), LIS = new Set(['bocage', 'foret', 'ripisylve']);
const WOODY = new Set(window.SYLVE_ECO.WOODY);
const UNLOCK = {}; for (const b in PROJ) UNLOCK[b] = PROJ[b].reveal;
const ORDER = D.biomes.map(b => b.id);
const costN = (o, n) => { let c = 0; for (let i = 0; i < n; i++) c += costOf(o, (G.bought[o.id] || 0) + i); return c; };

// Bilan écologique (voir js/economy.js et docs/conception.md) : ce que le jeu enregistre, sans rien afficher.
// m : par milieu ouvert, les compteurs du cycle (ouv, eq, pest en secondes de jeu actif ; basc, nombre de Basculements).
// mem : par milieu, la mémoire qui traverse les Renouveaux. t : secondes de jeu actif enregistrées en tout (jamais remis à zéro) ;
// cyc : durée du cycle en cours ; dur : durée du cycle clos.
const AGR_ESP = {}; D.biomes.forEach(b => { AGR_ESP[b.id] = D.plantes.filter(p => p.biome === b.id).map(p => p.id); });
const agrVide = () => ({ ouv: 0, eq: 0, pest: 0, basc: 0 });
const agrNeuf = () => ({ v: 1, t: 0, cyc: 0, dur: 0, m: { friche: agrVide() }, mem: {} });
// total : sève récoltée pendant ce cycle ; life : pendant les cycles précédents (le classement additionne les deux).
const fresh = () => ({ seve: 0, rec: 0, emerv: 0, total: 0, bought: {}, unl: ['friche'], proj: null, seen: [], time: 0, enc: null,
  life: 0, humus: 0, humusAll: 0, terreau: 0, gifts: {}, obj: { s: 0, done: [], obs: 0, sorties: 0 }, nodes: [], runs: 0, pest: null, pestT: 0, rainT: 0, read: [], uid: null, fast: false,
  mode: 'equilibre', tipT: 0, tipA: 0, deg: {}, agr: agrNeuf() });
const mode = () => MODES[G.mode] || MODES.equilibre;
let G = fresh();
const newEnc = () => ({ next: 150, pending: null, pity: 0, seen: {}, buffs: [], outings: 0, coll: 0 });
G.enc = newEnc();
let counts = {}, unlocked = new Set(['friche']), speed = 1, qty = 1;
const isOpen = b => unlocked.has(b);
const objs = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome));

function health() {
  let n = 0, d = 0, max = 0, maxId = null;
  const ps = D.plantes.filter(p => isOpen(p.biome));
  // part de chaque espèce dans le couvert de son milieu (share) ; la diversité, elle, se mesure sur toute la parcelle
  const share = {}, nb = {};
  for (const p of ps) { const c = (counts[p.id] || 0) * cover(p.id); n += c; nb[p.biome] = (nb[p.biome] || 0) + c; }
  for (const p of ps) { const c = (counts[p.id] || 0) * cover(p.id), g = c / (n || 1), q = c / (nb[p.biome] || 1); share[p.id] = q; d += g * g; if (q > max) { max = q; maxId = p.id; } }
  const eff = d ? 1 / d : 0;
  const stage = max > DOM[2] ? ['Diversité dégradée', '#ff7a5c'] : max > DOM[1] ? ['Diversité sous stress', '#f5a94a'] : max > DOM[0] ? ['Diversité à surveiller', '#f2d34a'] : ['Diversité bonne', '#8fd05a'];
  return { eff, max, maxId, share, stage, pct: Math.round(Math.min(1, eff / 24) * 100), mult: 1 + Math.min(eff, 30) / 60 * (has('genie') ? SKILL.diversite : 1) };
}
function rates() {
  const h = health(), bm = buffMap();
  let s = 0, a = 0, c = 0, r = 0, n = 0, kinds = 0;
  for (const o of objs()) {
    const plant = byId[o.id].kind === 'plante', raw = counts[o.id] || 0, t = TIER[o.biome];
    const k = plant ? effCount(raw, G.bought[o.id] || 0) : raw, pen = plant ? penalty(h.share[o.id] || 0) : 1;
    const pest = G.pest && G.pest.id === o.id ? 1 - PEST.hit * (has('resilience') ? SKILL.resilience : 1) : 1;
    const hv = (has('humus_vivant') && HV.has(o.biome) ? SKILL.humus_vivant : 1) * (has('haies') && LIS.has(o.biome) ? SKILL.lisieres : 1);
    const agro = has('agroforesterie') && WOODY.has(o.id) ? SKILL.agroforesterie : 1;
    if (plant && raw > 0) kinds++;
    const dg = G.deg[o.biome] ? TIP.hit : 1;
    s += k * yieldS(o) * pen * pest * hv * dg * (bm[o.biome] || 1); a += k * o.A * t / 60 * AF * pen * pest * agro * dg; c += k * o.C * t / 60 * .3; r += raw * o.R; n += raw;
  }
  const coll = G.enc.coll * (has('grand_herbier') ? SKILL.grand_herbier : 1);
  const sci = has('sciences') ? SKILL.sciences * Object.keys(G.enc.seen).length : 0;
  const myco = has('mycorhize') ? SKILL.mycorhize * kinds : 0;
  const R = n ? Math.min(100, r / n * 20 * (1 - Math.max(0, h.max - DOM[0]))) : 0;
  const stab = has('auxiliaires') ? SKILL.stabilite * R : 0;
  const perm = (1 + coll + sci + myco + stab + G.terreau * TERREAU) * (1 + G.humusAll * HUMUS_BONUS);
  return { S: s * h.mult * perm, A: a * h.mult * (has('recolte') ? SKILL.recolte : 1) * (saison().rec || 1), C: c * h.mult * (saison().emerv || 1) * (has('carnet') ? SKILL.emerveillement : 1), R, h, perm };
}

function radar(o, size) {
  const c = size / 2, r = c - (size > 100 ? 24 : 8), k = ['S', 'A', 'R', 'C'], ang = [-90, 0, 90, 180].map(a => a * Math.PI / 180);
  const pt = (i, v) => [c + Math.cos(ang[i]) * r * v / 5, c + Math.sin(ang[i]) * r * v / 5];
  const poly = k.map((q, i) => pt(i, Math.max(.4, o[q] || 0)).join(',')).join(' ');
  const grid = [5, 2.5].map(v => k.map((q, i) => pt(i, v).join(',')).join(' '));
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Profil : Soutien ${o.S}, Approvisionnement ${o.A}, Régulation ${o.R}, Culturel ${o.C} sur 5">
    ${grid.map(g => `<polygon points="${g}" fill="none" stroke="rgba(246,236,214,.22)" stroke-width="1.5"/>`).join('')}
    ${k.map((q, i) => { const p = pt(i, 5); return `<line x1="${c}" y1="${c}" x2="${p[0]}" y2="${p[1]}" stroke="rgba(246,236,214,.18)"/>`; }).join('')}
    <polygon points="${poly}" fill="rgba(242,179,61,.35)" stroke="#f2b33d" stroke-width="2.5" stroke-linejoin="round"/>
    ${k.map((q, i) => { const p = pt(i, Math.max(.4, o[q])); return `<circle cx="${p[0]}" cy="${p[1]}" r="${size > 100 ? 4.5 : 3}" fill="${SV[q]}"/>`; }).join('')}
    ${size > 100 ? k.map((q, i) => { const p = pt(i, 6.1); return `<text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="${SV[q]}">${q}</text>`; }).join('') : ''}
  </svg>`;
}
