// Sylve : page d'essai des états des milieux (essais/etats.html).
// Le vrai moteur, tous milieux ouverts, et un curseur par composante de SylveScene.usure(milieu, etat).
// Paramètres d'adresse : ?q=0|1|2 (qualité)  ?rm=1 (« moins d'animations » forcé)  ?nu=1 (sans panneaux)
//   ?monde=mare (milieu visité)  ?etat=0..1 (même état partout, sans transition)
//   ?saison=0..3 (printemps, été, automne, hiver : l'état doit se lire en chaque saison)
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const etat = $('etat'), dire = t => { etat.textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !window.SylveScene) { dire('La 3D est absente : rien à montrer. SylveScene.usure ne fait alors rien, sans erreur.'); return; }
  const MILIEUX = D.biomes.map(b => b.id), NOM = {}; D.biomes.forEach(b => { NOM[b.id] = b.nom || b.id; });
  const EAU = { mare: 'la mare', ripisylve: 'la rivière', tourbiere: 'les gouilles', marais: "l'étang" };
  try { window.SylveScene.init($('scene'), {}, MILIEUX); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }

  // ---------- options : qualité, animations ----------
  const lien = (txt, cle, val, courant) => { const a = document.createElement('a'), p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); a.href = '?' + p; a.textContent = txt; if (courant) a.setAttribute('aria-current', 'true'); $('options').appendChild(a); };
  const q = window.SylveScene.quality();
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, q === v));
  lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);

  // ---------- curseurs ----------
  const V = {}, C = {}; let net = false;
  const envoie = m => { const v = V[m]; window.SylveScene.usure(m, { sol: v.sol, vegetation: v.vegetation, eau: { vert: v.vert, trouble: v.trouble }, net }); };
  const pose = (m, k, x) => { V[m][k] = x; const c = C[m][k]; if (c) { c.i.value = x; c.o.textContent = x.toFixed(2); } };
  MILIEUX.forEach(m => {
    V[m] = { sol: 0, vegetation: 0, vert: 0, trouble: 0 }; C[m] = {};
    const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = NOM[m]; f.appendChild(l);
    const curseur = (k, txt) => {
      const lab = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input'), o = document.createElement('output');
      s.textContent = txt; i.type = 'range'; i.min = 0; i.max = 1; i.step = .01; i.value = 0; i.setAttribute('aria-label', NOM[m] + ' : ' + txt); o.textContent = '0.00';
      i.addEventListener('input', () => { pose(m, k, +i.value); envoie(m); });
      lab.append(s, i, o); f.appendChild(lab); C[m][k] = { i, o };
    };
    curseur('sol', 'Sol'); curseur('vegetation', 'Végétation');
    if (EAU[m]) { curseur('vert', 'Eau verte'); curseur('trouble', 'Eau trouble'); }
    $('milieux').appendChild(f);
  });
  // même état partout ; pour l'eau, la règle du moteur : elle verdit d'abord, puis se trouble
  const partout = x => MILIEUX.forEach(m => { pose(m, 'sol', x); pose(m, 'vegetation', x); pose(m, 'vert', Math.min(1, x * 1.5)); pose(m, 'trouble', Math.max(0, Math.min(1, x * 3 - 2))); envoie(m); });
  [['Bon', 0], ['Moyen', 1 / 3], ['Médiocre', 2 / 3], ['Mauvais', 1]].forEach(([t, x]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => partout(x)); $('tous').appendChild(b); });
  $('net').addEventListener('click', e => { net = !net; e.currentTarget.setAttribute('aria-pressed', net); });

  // ---------- monde affiché : la parcelle ou la visite d'un milieu (l'état demandé suit) ----------
  const sel = $('monde');
  [['ile', 'La parcelle']].concat(MILIEUX.map(m => [m, 'Visite : ' + NOM[m]])).forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
  sel.addEventListener('change', () => window.SylveScene.enter(sel.value));

  // ---------- le Basculement, tel que le jeu le demande (js/jeu/aleas.js) ----------
  let minuterie = 0;
  $('basc').addEventListener('click', () => {
    clearInterval(minuterie);
    const m = sel.value === 'ile' ? 'prairie' : sel.value, joue = k => { pose(m, 'sol', k * 2 / 3); pose(m, 'vegetation', k); pose(m, 'vert', Math.min(1, k)); pose(m, 'trouble', 0); window.SylveScene.usure(m, { vegetation: k, sol: k * 2 / 3, eau: k * 2 / 3, net }); };
    joue(1); let k = 1, attente = 12;
    minuterie = setInterval(() => { if (attente-- > 0) return; k = Math.max(0, k - .05); joue(k); if (k <= 0) clearInterval(minuterie); }, 250); // trois secondes basculé, puis cinq de restauration
    dire(NOM[m] + ' bascule, puis se restaure.');
  });

  // ---------- mesures ----------
  $('mesurer').addEventListener('click', () => {
    const m = G.debug.mesurer(), u = G.debug.usure();
    dire('Qualité ' + m.qualite + ' · monde « ' + window.SylveScene.current() + ' »\n' + ['principal', 'ombres', 'reflet', 'tout'].map(k => k + ' : ' + m[k].triangles + ' triangles, ' + m[k].appels + ' appels').join('\n') + '\ntransition en cours : ' + (u.transition ? 'oui' : 'non'));
  });

  // ---------- saison : l'ocre de l'automne et la neige ne doivent pas masquer l'état ----------
  const sai = $('saison');
  ['Printemps', 'Été', 'Automne', 'Hiver'].forEach((t, i) => { const o = document.createElement('option'); o.value = i; o.textContent = t; sai.appendChild(o); });
  sai.addEventListener('change', () => window.SylveScene.saison(+sai.value, net || G.RM));
  if (PR.has('saison') && +PR.get('saison') >= 0 && +PR.get('saison') <= 3) { sai.value = String(Math.floor(+PR.get('saison'))); window.SylveScene.saison(+sai.value, true); }

  if (PR.has('monde') && MILIEUX.includes(PR.get('monde'))) { sel.value = PR.get('monde'); window.SylveScene.enter(sel.value); }
  if (PR.has('etat') && !isNaN(parseFloat(PR.get('etat')))) { net = true; partout(Math.max(0, Math.min(1, parseFloat(PR.get('etat'))))); net = false; }
  dire('Qualité ' + q + (G.RM ? " · moins d'animations" : '') + ' · déplacez un curseur.');
})();
