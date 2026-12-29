// Sylve : page d'essai des pratiques agricoles de la tourbière, du marais et de la montagne (essais/pratiques-eau.html).
// Le vrai moteur, tous milieux ouverts, et les réglages de SylveScene.pratique(milieu, etat) et SylveScene.geste(milieu, nom).
// Paramètres d'adresse : ?q=0|1|2 (qualité)  ?rm=1 (« moins d'animations » forcé)  ?nu=1 (sans panneaux)
//   ?monde=marais (milieu visité)  ?methode=trad|int|agro (partout, sans transition)  ?saison=0..3  ?plants=0..80 (pieds ajoutés par espèce)
(function () {
  'use strict';
  const D = window.SYLVE, G = window.SylveGfx, S = window.SylveScene, PR = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const etat = $('etat'), dire = t => { etat.textContent = t; };
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  if (!window.THREE || !D || !G || !S) { dire('La 3D est absente : rien à montrer. Les pratiques ne font alors rien, sans erreur.'); return; }
  try { S.init($('scene'), {}, D.biomes.map(b => b.id)); } catch (e) { dire('La 3D ne démarre pas sur cet appareil : ' + e.message); return; }

  const MILIEUX = ['tourbiere', 'marais', 'montagne'], NOM = {}; D.biomes.forEach(b => { NOM[b.id] = b.nom || b.id; });
  const METHODES = {
    tourbiere: { trad: 'Extraction de tourbe', int: 'Drainage et mise en culture', agro: 'Cultures sur nappe haute' },
    marais: { trad: 'Agneaux de pré-salé', int: 'Polder cultivé', agro: 'Pâturage léger par secteurs' },
    montagne: { trad: 'Troupeau gardé', int: 'Troupeau sans gardien', agro: 'Pâturage par quartiers' }
  };
  const GESTES = { tourbiere: { drainage: 'fossés creusés (intensive)', roseau: 'récolte du roseau (agroécologique, hiver)' }, marais: { digue: 'digue fermée (intensive)', repli: 'repli du troupeau (les deux autres)' }, montagne: { montee: 'montée en estive (été)', descente: 'descente (automne)' } };
  const AMEN = { tourbiere: { fosses: 'Fossés bouchés' }, marais: { recul: 'Recul de digue' }, montagne: { chiens: 'Parc de nuit et chiens', reboisement: 'Reboisement de protection' } };
  const el = (nom, o, ...enfants) => { const e = Object.assign(document.createElement(nom), o || {}); e.append(...enfants); return e; };

  // ---------- options : qualité, animations ----------
  const q = S.quality(), lien = (txt, cle, val, courant) => { const p = new URLSearchParams(location.search); if (val === null) p.delete(cle); else p.set(cle, val); const a = el('a', { href: '?' + p, textContent: txt }); if (courant) a.setAttribute('aria-current', 'true'); $('options').append(a); };
  [['Qualité basse', 0], ['moyenne', 1], ['normale', 2]].forEach(([t, v]) => lien(t, 'q', v, q === v));
  lien("Moins d'animations", 'rm', G.RM ? null : '1', G.RM);

  // ---------- état de chaque milieu ----------
  const V = {}, C = {}; let net = false, saison = 0;
  const envoie = m => { const v = V[m]; S.pratique(m, v.methode || v.amenagements.length ? { methode: v.methode ? m + '-' + v.methode : null, emprise: v.emprise, saison, betail: v.betail, amenagements: v.amenagements.slice(), net } : null); };
  const usure = m => S.usure(m, { sol: V[m].usure, vegetation: V[m].usure, eau: V[m].usure, net });
  MILIEUX.forEach(m => {
    const v = V[m] = { methode: '', emprise: 1, betail: 1, amenagements: [], usure: 0 }, f = el('fieldset', {}, el('legend', { textContent: NOM[m] })); C[m] = {};
    const sel = C[m].methode = el('select', {}, el('option', { value: '', textContent: 'Aucune pratique' })); sel.setAttribute('aria-label', NOM[m] + ' : méthode');
    for (const k in METHODES[m]) sel.append(el('option', { value: k, textContent: METHODES[m][k] }));
    sel.addEventListener('change', () => { v.methode = sel.value; envoie(m); }); f.append(sel);
    [['emprise', 'Emprise'], ['betail', 'Bétail'], ['usure', 'Usure']].forEach(([k, t]) => {
      const i = el('input', { type: 'range', min: 0, max: 1, step: .05, value: v[k] }), o = el('output', { textContent: v[k].toFixed(2) }); i.setAttribute('aria-label', NOM[m] + ' : ' + t);
      i.addEventListener('input', () => { v[k] = +i.value; o.textContent = v[k].toFixed(2); if (k === 'usure') usure(m); else envoie(m); }); f.append(el('label', {}, el('span', { textContent: t }), i, o));
    });
    const r = el('div', { className: 'rang' }), bascule = (id, t) => { const b = el('button', { type: 'button', textContent: t }); b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { const i = v.amenagements.indexOf(id); if (i < 0) v.amenagements.push(id); else v.amenagements.splice(i, 1); b.setAttribute('aria-pressed', i < 0); envoie(m); }); r.append(b, ' '); };
    for (const k in AMEN[m]) bascule(k, AMEN[m][k]);
    Object.keys(GESTES[m]).forEach(n => { const b = el('button', { type: 'button', textContent: 'Geste : ' + GESTES[m][n] }); b.addEventListener('click', () => dire(S.geste(m, n) ? 'Geste en cours : ' + n : "Pas de geste : il demande la méthode et la saison indiquées, dans un monde affiché, animations permises.")); r.append(b, ' '); });
    f.append(r); $('milieux').append(f);
  });
  const partout = k => MILIEUX.forEach(m => { V[m].methode = k; C[m].methode.value = k; envoie(m); });
  [['Aucune', ''], ['Traditionnelle', 'trad'], ['Intensive', 'int'], ['Agroécologique', 'agro']].forEach(([t, k]) => { const b = el('button', { type: 'button', textContent: t }); b.addEventListener('click', () => partout(k)); $('tous').append(b, ' '); });
  $('net').addEventListener('click', e => { net = !net; e.currentTarget.setAttribute('aria-pressed', net); });

  // ---------- saison : celle du ciel et celle des cultures vont ensemble ----------
  const sai = $('saison'); ['Printemps : semis', 'Été : pousse et épis', 'Automne : récolte', 'Hiver : couvert ou sol nu'].forEach((t, i) => sai.append(el('option', { value: i, textContent: t })));
  const poseSaison = (i, d) => { saison = i; sai.value = String(i); S.saison(i, d || net || G.RM); MILIEUX.forEach(m => { if (V[m].methode || V[m].amenagements.length) envoie(m); }); };
  sai.addEventListener('change', () => poseSaison(+sai.value));

  const sel = $('monde'); [['ile', 'La parcelle']].concat(MILIEUX.map(m => [m, 'Visite : ' + NOM[m]])).forEach(([v, t]) => sel.append(el('option', { value: v, textContent: t })));
  sel.addEventListener('change', () => S.enter(sel.value));
  const planter = n => D.plantes.forEach(p => { if (MILIEUX.includes(p.biome)) for (let i = 0; i < n; i++) S.addPlant(p.id); });
  $('planter').addEventListener('click', () => planter(20));
  $('mesurer').addEventListener('click', () => {
    const m = G.debug.mesurer(), a = G.debug.agraire();
    dire('Qualité ' + m.qualite + ' · monde « ' + S.current() + ' »\n' + ['principal', 'ombres', 'reflet', 'tout'].map(k => k + ' : ' + m[k].triangles + ' triangles, ' + m[k].appels + ' appels').join('\n') + (a ? '\nbêtes : ' + a.betes + '\n' + Object.keys(a.milieux).map(b => b + ' : ' + (a.milieux[b].methode || 'aucune') + ', ' + Math.round(a.milieux[b].part * 100) + ' % cultivé').join('\n') : '\naucune pratique'));
  });

  if (PR.has('plants')) planter(Math.max(0, Math.min(80, +PR.get('plants') || 0)));
  if (PR.has('monde') && MILIEUX.includes(PR.get('monde'))) { sel.value = PR.get('monde'); S.enter(sel.value); }
  net = true; if (PR.has('saison')) poseSaison(Math.max(0, Math.min(3, Math.floor(+PR.get('saison')) || 0)), true);
  if (['trad', 'int', 'agro'].includes(PR.get('methode'))) partout(PR.get('methode')); net = false;
  dire('Qualité ' + q + (G.RM ? " · moins d'animations" : '') + ' · choisissez une méthode.');
})();
