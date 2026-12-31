// Sylve : page d'essai des ouvrages et des niveaux du hameau (essais/ouvrages.html). Le vrai moteur, tous milieux ouverts.
// Paramètres d'adresse : ?q=0|1|2 (qualité)  ?rm=1 (« moins d'animations »)  ?nu=1 (sans panneau)  ?niveau=0..6  ?etape=0..3  ?saison=0..3  ?plants=0..80
//   ?liste=tout, ?liste=quinze ou ?liste=moulin,port,…
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, S = window.SylveScene, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id), dire = t => { $('etat').textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !S || !G.ouvrages) { dire('La 3D est absente : rien à montrer.'); return; }
  try { S.init($('scene'), {}, D.biomes.map(b => b.id)); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }
  const TOUT = D.foncier ? Object.keys(D.foncier.ouvrages) : Object.keys(G.ouvrages.PLACES), QUINZE = ['moulin', 'passe', 'pont', 'port', 'saline', 'eglise', 'ecole', 'halle', 'cooperative', 'scierie', 'forge', 'remise', 'jardins', 'filtre', 'vannerie'];
  const nom = id => D.foncier ? D.foncier.ouvrages[id].nom : id, nb = (c, max, d) => PR.has(c) ? Math.max(0, Math.min(max, Math.floor(+PR.get(c)) || 0)) : d, maxi = { maisons: 3, gites: 2 };
  const lien = (txt, cle, val, ici) => { const p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); const a = document.createElement('a'); a.href = '?' + p; a.textContent = txt; if (ici) a.setAttribute('aria-current', 'true'); $('options').append(a); };
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, S.quality() === v)); lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);

  let niveau = nb('niveau', 6, 3), etape = nb('etape', 3, 0), saison = nb('saison', 3, 1), nuit = false; const L = {}, bN = [], bE = [], cases = {};
  const appuye = (b, oui) => b.setAttribute('aria-pressed', String(!!oui)), bouton = (ou, t, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', f); $(ou).append(b, ' '); return b; };
  const bati = net => { S.hameau({ niveau, saison, vitalite: 1, net }); S.niveau(niveau, etape, { net }); bN.forEach((b, i) => appuye(b, i === niveau)); bE.forEach((b, i) => appuye(b, i === etape)); }, ouvrages = net => { S.ouvrages(Object.assign({}, L), { net }); for (const id in cases) cases[id].checked = !!L[id]; };
  const liste = (ids, net) => { for (const id in L) delete L[id]; ids.forEach(id => { L[id] = maxi[id] || 1; }); ouvrages(net); };
  for (let i = 0; i <= 6; i++) bN.push(bouton('niveaux', 'Niveau ' + i, () => { niveau = i; etape = 0; bati(); }));
  for (let i = 0; i <= 3; i++) bE.push(bouton('etapes', i ? 'Étape ' + i : 'Sans chantier', () => { etape = i; bati(); }));
  const jouer = (n, fin) => { niveau = Math.max(niveau, n); etape = 0; bati(true); return S.sceneNiveau(n, { fin: fin || (x => dire('Scène ' + n + (x.passe ? ' passée.' : ' terminée.'))) }); };
  for (let i = 1; i <= 6; i++) bouton('scenes', 'Scène ' + i, () => { if (!jouer(i)) dire('Une scène est déjà en cours.'); });
  $('passer').addEventListener('click', () => S.mytheStop());
  const VUES = { village: [7, 9, 50, -3, .5, 30], ouest: [-17, 7, 47, -23, .5, 29.5], est: [27, 7, 47, 18, .5, 29.5], port: [-29, 7, 39, -38, .3, 24.5], moulin: [14, 5.5, .5, 8, 1, -10.5], tourbiere: [-8, 4.5, 17.5, -12.5, 0, 8], montagne: [31, 10, 7, 22, 5, -8] };
  const vue = n => { if (n === 'accueil') S.home(); else G.debug.vue(...VUES[n]); }; document.querySelectorAll('[data-vue]').forEach(b => b.addEventListener('click', () => vue(b.dataset.vue)));
  ['Printemps', 'Été', 'Automne', 'Hiver'].forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; $('saison').append(o); }); $('saison').value = String(saison);
  $('saison').addEventListener('change', () => { saison = +$('saison').value; S.saison(saison, G.RM); bati(); }); $('nuit').addEventListener('click', () => { nuit = !nuit; appuye($('nuit'), nuit); S.setNight(nuit); });
  TOUT.forEach(id => { const l = document.createElement('label'), c = document.createElement('input'); l.className = 'coche'; c.type = 'checkbox'; c.addEventListener('change', () => { if (c.checked) L[id] = maxi[id] || 1; else delete L[id]; ouvrages(); }); cases[id] = c; l.append(c, ' ' + nom(id)); $('liste').append(l); });
  $('tout').addEventListener('click', () => liste(TOUT)); $('quinze').addEventListener('click', () => liste(QUINZE)); $('rien').addEventListener('click', () => liste([]));
  const partir = ombre => { if (!L.port) { L.port = 1; ouvrages(true); } const o = G.debug.mondes.ile.ouv; o.depart(ombre ? 20 : 0, ombre); vue('port'); }; $('sortie').addEventListener('click', () => partir(false)); $('ombre').addEventListener('click', () => partir(true));
  const mesurer = () => { const m = G.debug.mesurer(), b = G.debug.bati(); return `Qualité ${m.qualite} : ${m.tout.triangles} triangles, ${m.tout.appels} appels\nbâti : ${b ? b.triangles : 0} triangles, ${b ? b.objets.length : 0} objets`; }; $('mesurer').addEventListener('click', () => dire(mesurer()));

  const np = nb('plants', 80, 0); if (np) D.plantes.forEach(p => { for (let i = 0; i < np; i++) S.addPlant(p.id); });
  S.saison(saison, true); bati(true); const q = PR.get('liste'); liste(!q ? [] : q === 'tout' ? TOUT : q === 'quinze' ? QUINZE : q.split(',').filter(id => TOUT.includes(id)), true); dire('Niveau ' + niveau + ', qualité ' + S.quality() + (G.RM ? ", moins d'animations" : ''));
  window.ESSAI = { jouer, vue, liste, mesurer, TOUT, QUINZE, fige(n, k) { jouer(n); G.mythes.fige = true; G.mythes.allerA(k); }, regler(n, e, net) { niveau = n; etape = e || 0; bati(net); } };
})();
