// Sylve : page d'essai des cinématiques des animaux mythiques (essais/mythes.html). Le vrai moteur, tous milieux ouverts.
// Paramètres d'adresse : ?q=0|1|2 (qualité)  ?rm=1 (« moins d'animations » forcé)  ?nu=1 (sans panneau)  ?plants=0..80 (pieds ajoutés par espèce)
//   ?animal=gevaudan (lancé tout de suite)  ?k=0..1 (arrêté à cet instant)
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, S = window.SylveScene, M = window.SylveMythes || {}, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id), dire = t => { $('etat').textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !S) { dire('La 3D est absente : rien à montrer.'); return; }
  try { S.init($('scene'), {}, D.biomes.map(b => b.id)); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }

  const q = S.quality(), lien = (txt, cle, val, courant) => { const p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); const a = document.createElement('a'); a.href = '?' + p; a.textContent = txt; if (courant) a.setAttribute('aria-current', 'true'); $('options').append(a); };
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, q === v));
  lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);
  const NOMS = { gevaudan: 'Bête du Gévaudan', dodo: 'Dodo', taureau: 'Taureau blanc', gaia: 'Gaïa' }, virgule = v => v.toFixed(1).replace('.', ',') + ' s', appuye = (b, oui) => b.setAttribute('aria-pressed', String(!!oui));
  let net = false, nuit = false, glisse = false;
  const pause = oui => { G.mythes.fige = oui; appuye($('pause'), oui); };
  function lancer(id) { S.mytheStop(); pause(false); const ok = S.mythe(id, { net, fin: f => { pause(false); dire((NOMS[id] || id) + (f.passe ? ' : arrêté.' : ' : terminé.')); } }); dire(ok ? (NOMS[id] || id) + ' : ' + M[id].duree + ' s, ' + M[id].milieu + (G.RM ? '. Image fixe.' : '.') : 'La cinématique ne part pas.'); return ok; }
  for (const id in M) { const b = document.createElement('button'); b.type = 'button'; b.textContent = NOMS[id] || id; b.addEventListener('click', () => lancer(id)); $('animaux').append(b, ' '); }
  $('arret').addEventListener('click', () => { if (!S.mytheStop()) dire('Aucune cinématique en cours.'); });
  $('pause').addEventListener('click', () => pause(!G.mythes.fige && G.mythes.actif));
  $('net').addEventListener('click', () => { net = !net; appuye($('net'), net); });
  $('instant').addEventListener('input', () => { if (!G.mythes.actif) return; pause(true); glisse = true; G.mythes.allerA(+$('instant').value); });
  $('instant').addEventListener('change', () => { glisse = false; });
  setInterval(() => { const e = G.mythes.etat(); if (!e) return; if (!glisse) $('instant').value = e.k; $('instantV').textContent = virgule(e.t); }, 120);
  ['Printemps', 'Été', 'Automne', 'Hiver'].forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; $('saison').append(o); });
  $('saison').addEventListener('change', () => S.saison(+$('saison').value, G.RM));
  $('nuit').addEventListener('click', () => { nuit = !nuit; appuye($('nuit'), nuit); S.setNight(nuit); });
  $('mesurer').addEventListener('click', () => { const m = G.debug.mesurer(), i = G.debug.rendu.renderer.info; dire('Qualité ' + m.qualite + '\n' + ['principal', 'ombres', 'reflet', 'tout'].map(k => k + ' : ' + m[k].triangles + ' triangles, ' + m[k].appels + ' appels').join('\n') + '\n' + i.memory.geometries + ' géométries, ' + i.memory.textures + ' textures, ' + i.programs.length + ' programmes'); });
  const n = Math.max(0, Math.min(80, +PR.get('plants') || 0)); if (n) D.plantes.forEach(p => { for (let i = 0; i < n; i++) S.addPlant(p.id); });
  const id = PR.get('animal'); if (id && M[id] && lancer(id) && PR.has('k')) { pause(true); G.mythes.allerA(+PR.get('k') || 0); }
})();
