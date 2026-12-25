// Sylve, le jeu : sauvegarde.
// Sauvegarde sur l'appareil : lecture, contrôle, migration.
'use strict';

// ---------- sauvegarde locale ----------
const SAVE_KEY = 'sylve-save-v1';
const SAVE_V = 3;
const snapshot = () => Object.assign({}, G, { v: SAVE_V, t: Date.now() });
// Remet une sauvegarde dans la forme attendue ; écarte tout ce qui est invalide au lieu de planter.
function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  const n = fresh(), fin = (x, d) => Number.isFinite(+x) && +x >= 0 ? +x : d;
  for (const k of ['seve', 'rec', 'emerv', 'total', 'time', 'life', 'humus', 'humusAll', 'terreau', 'runs', 'pestT', 'rainT']) n[k] = fin(s[k], 0);
  for (const id in s.bought || {}) if (byId[id] && byId[id].kind === 'plante') n.bought[id] = Math.min(CAP, Math.floor(fin(s.bought[id], 0)));
  n.terreau = Math.min(200, Math.floor(n.terreau));
  if (s.obj && typeof s.obj === 'object') n.obj = { s: Math.min(30, Math.floor(fin(s.obj.s, 0))), done: (Array.isArray(s.obj.done) ? s.obj.done : []).filter(k => GOALS[k]), obs: fin(s.obj.obs, 0), sorties: fin(s.obj.sorties, 0) };
  for (const id in s.gifts || {}) if (byId[id] && byId[id].kind === 'plante') n.gifts[id] = Math.min(60, Math.floor(fin(s.gifts[id], 0)));
  n.unl = ['friche'].concat((Array.isArray(s.unl) ? s.unl : []).filter(b => ORDER.includes(b) && b !== 'friche'));
  n.seen = (Array.isArray(s.seen) ? s.seen : []).filter(b => ORDER.includes(b));
  n.nodes = (Array.isArray(s.nodes) ? s.nodes : []).filter(id => NODE[id]);
  n.read = (Array.isArray(s.read) ? s.read : []).filter(id => byId[id]);
  if (s.proj && ORDER.includes(s.proj.b) && !n.unl.includes(s.proj.b)) n.proj = { b: s.proj.b, p: Math.min(1, fin(s.proj.p, 0)) };
  if (s.pest && byId[s.pest.id]) n.pest = { id: s.pest.id, left: fin(s.pest.left, 0), dead: fin(s.pest.dead, 0) };
  n.enc = Object.assign(newEnc(), s.enc && typeof s.enc === 'object' ? s.enc : {});
  n.enc.buffs = Array.isArray(n.enc.buffs) ? n.enc.buffs.filter(x => x && Array.isArray(x.b) && Number.isFinite(x.m)) : [];
  if (n.enc.pending && !byId[n.enc.pending.id]) n.enc.pending = null;
  n.uid = typeof s.uid === 'string' ? s.uid : null; n.fast = !!s.fast;
  n.mode = MODES[s.mode] ? s.mode : 'equilibre';
  n.tipT = Math.min(TIP.time, fin(s.tipT, 0)); n.tipA = Math.min(3, Math.floor(fin(s.tipA, 0)));
  for (const b in s.deg || {}) if (ORDER.includes(b)) n.deg[b] = { left: s.deg[b] && Number.isFinite(s.deg[b].left) ? s.deg[b].left : null };
  n.t = fin(s.t, 0);
  return n;
}
let lastSave = null;
let noSave = false; // posé juste avant un rechargement voulu, pour qu'aucune sauvegarde n'écrase l'état choisi
function saveLocal() { if (noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); lastSave = new Date(); } catch (e) { /* stockage indisponible : la partie continue */ } }
function loadLocal() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
  if (!raw) return null;
  try { const s = migrate(JSON.parse(raw)); if (s) return s; } catch (e) { /* illisible */ }
  // Sauvegarde abîmée : on la met de côté au lieu de l'écraser.
  try { localStorage.setItem('sylve-save-corrupt', raw); } catch (e) { /* rien */ }
  loadLocal.broken = true;
  return null;
}
// Appelé par start(), une fois la partie chargée : une sauvegarde plus tôt écraserait la partie par une partie neuve.
function lancerSauvegarde() {
  setInterval(saveLocal, 10000);
  addEventListener('visibilitychange', () => { if (document.hidden) saveLocal(); });
  addEventListener('pagehide', saveLocal);
}
