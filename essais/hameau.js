// Sylve : page d'essai du hameau (essais/hameau.html). Le vrai moteur, tous milieux ouverts, et les réglages de SylveScene.hameau(etat).
// Paramètres d'adresse : ?q=0|1|2 (qualité)  ?rm=1 (« moins d'animations » forcé)  ?nu=1 (sans panneau)
//   ?niveau=0..6  ?saison=0..3  ?nuit=1  ?sommeil=1  ?vitalite=0..1  ?plants=0..80 (pieds ajoutés par espèce)
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, S = window.SylveScene, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id), dire = t => { $('etat').textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !S) { dire('La 3D est absente : rien à montrer. Le hameau ne se dessine alors pas, sans erreur.'); return; }
  try { S.init($('scene'), {}, D.biomes.map(b => b.id)); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }

  const q = S.quality(), lien = (txt, cle, val, courant) => { const p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); const a = document.createElement('a'); a.href = '?' + p; a.textContent = txt; if (courant) a.setAttribute('aria-current', 'true'); $('options').append(a); };
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, q === v));
  lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);

  const nb = (cle, max, defaut) => PR.has(cle) ? Math.max(0, Math.min(max, +PR.get(cle) || 0)) : defaut;
  const e = { niveau: Math.floor(nb('niveau', 6, 1)), saison: Math.floor(nb('saison', 3, 1)), vitalite: nb('vitalite', 1, 1), sommeil: PR.get('sommeil') === '1' };
  let net = false, nuit = PR.get('nuit') === '1', terres = false; const boutons = [];
  const appuye = (b, oui) => b.setAttribute('aria-pressed', String(!!oui));
  function envoyer(sec) { S.hameau(Object.assign({}, e, { net: net || !!sec })); boutons.forEach((b, i) => appuye(b, i === e.niveau)); dire('Niveau ' + e.niveau + ' · qualité ' + S.quality() + (G.RM ? " · moins d'animations" : '')); }
  for (let i = 0; i <= 6; i++) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Niveau ' + i; b.addEventListener('click', () => { e.niveau = i; envoyer(); }); boutons.push(b); $('niveaux').append(b, ' '); }
  ['Printemps', 'Été', 'Automne', 'Hiver'].forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; $('saison').append(o); }); $('saison').value = String(e.saison);
  const cultiver = () => { const m = { friche: 'friche-trad', prairie: 'prairie-trad', mare: 'mare-trad' }; for (const b in m) S.pratique(b, terres ? { methode: m[b], emprise: .4, saison: e.saison, betail: .6, net } : null); };
  $('saison').addEventListener('change', () => { e.saison = +$('saison').value; S.saison(e.saison, net || G.RM); envoyer(); if (terres) cultiver(); });
  $('nuit').addEventListener('click', () => { nuit = !nuit; appuye($('nuit'), nuit); S.setNight(nuit); });
  $('sommeil').addEventListener('click', () => { e.sommeil = !e.sommeil; appuye($('sommeil'), e.sommeil); envoyer(); });
  $('vitalite').value = e.vitalite; $('vitaliteV').textContent = e.vitalite.toFixed(2);
  $('vitalite').addEventListener('input', () => { e.vitalite = +$('vitalite').value; $('vitaliteV').textContent = e.vitalite.toFixed(2); envoyer(); });
  $('net').addEventListener('click', () => { net = !net; appuye($('net'), net); });
  $('accueil').addEventListener('click', () => S.home());
  $('pres').addEventListener('click', () => { const g = G.debug.mondes.ile.geo, x = g.POND.x - 2.6 * g.ech, z = g.DP + 5; G.debug.vue(x + 5, 7, z + 15, x, .5, z); });
  $('pratiques').addEventListener('click', () => { terres = !terres; appuye($('pratiques'), terres); cultiver(); });
  const planter = n => D.plantes.forEach(p => { for (let i = 0; i < n; i++) S.addPlant(p.id); });
  $('planter').addEventListener('click', () => planter(20));
  $('mesurer').addEventListener('click', () => { const m = G.debug.mesurer(), h = G.debug.hameau(); dire('Qualité ' + m.qualite + '\n' + ['principal', 'ombres', 'reflet', 'tout'].map(k => k + ' : ' + m[k].triangles + ' triangles, ' + m[k].appels + ' appels').join('\n') + '\n' + (h ? 'hameau : niveau ' + h.niveau + ', ' + h.dehors + ' habitants dehors, bâti ' + h.triangles.bati + ', sol ' + h.triangles.sol : 'aucun hameau')); });

  if (PR.has('plants')) planter(Math.floor(nb('plants', 80, 0)));
  S.saison(e.saison, true); if (nuit) { appuye($('nuit'), true); S.setNight(true); } appuye($('sommeil'), e.sommeil); envoyer(true);
})();
