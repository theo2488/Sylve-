// Sylve : page d'essai de trois mythes (essais/mythes-b.html). Le vrai moteur et le vrai cadre (mythes.js),
// tous milieux ouverts ; chaque cinématique se joue, s'interrompt, ou se fige à un instant choisi.
// Paramètres d'adresse : ?mythe=kraken|oiseaufeu|vouivre  ?k=0..1 (instant figé)  ?q=0|1|2  ?rm=1  ?nu=1 (sans panneau)  ?plants=0..80
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, S = window.SylveScene, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id), dire = t => { $('etat').textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !S) { dire('La 3D est absente : rien à montrer.'); return; }
  try { S.init($('scene'), {}, D.biomes.map(b => b.id)); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }
  const d = G.debug, NOMS = { kraken: 'Kraken', oiseaufeu: 'Oiseau de feu', vouivre: 'Vouivre' };
  const lien = (txt, cle, val, courant) => { const p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); const a = document.createElement('a'); a.href = '?' + p; a.textContent = txt; if (courant) a.setAttribute('aria-current', 'true'); $('options').append(a); };
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, S.quality() === v)); lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);
  for (let i = 0, n = Math.max(0, Math.min(80, +PR.get('plants') || 0)); i < n; i++) D.plantes.forEach(p => S.addPlant(p.id));

  let id = 'kraken', suivi = false; const M = () => window.SylveMythes, etat = () => G.mythes && G.mythes.etat();
  function lancer(n, k) { S.mytheStop(); id = n; suivi = k == null; G.mythes.fige = !suivi; if (!S.mythe(n, { net: k != null })) { dire('La cinématique ne part pas.'); return; } if (k != null) G.mythes.allerA(k); }
  for (const n in NOMS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = NOMS[n]; b.addEventListener('click', () => lancer(n)); $('mythes').append(b); }
  $('jouer').addEventListener('click', () => { const e = etat(); if (!e) { lancer(id); return; } suivi = !suivi; G.mythes.fige = !suivi; });
  $('fin').addEventListener('click', () => { S.mytheStop(); });
  $('instant').addEventListener('input', () => { const k = +$('instant').value; if (!etat()) lancer(id, k); else { suivi = false; G.mythes.fige = true; G.mythes.allerA(k); } });
  $('mesurer').addEventListener('click', () => { const x = d.mesurer(); dire(['principal', 'ombres', 'reflet', 'tout'].map(c => c + ' : ' + x[c].triangles + ' triangles, ' + x[c].appels + ' appels').join(' · ')); });
  setInterval(() => { const e = etat(); $('jouer').textContent = e && suivi ? 'Pause' : 'Jouer'; $('jouer').setAttribute('aria-pressed', String(!!e && suivi)); if (e) { $('instant').value = e.k; $('instantV').textContent = e.t.toFixed(1) + ' s'; } }, 120);
  if (M()[PR.get('mythe')]) lancer(PR.get('mythe'), PR.has('k') ? Math.max(0, Math.min(1, +PR.get('k') || 0)) : null);
  window.essaiMythes = { lancer };
})();
