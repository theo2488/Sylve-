// Sylve, le jeu : navigation.
// Vues, visite des milieux, herbier.
'use strict';

// ---------- vues ----------
let view = 'parcelle';
const views = { herbier: $('vHerb'), arbre: $('vTree'), aide: $('vAide') }; // aide : le guide (js/jeu/aide.js), sans onglet
function setView(v) {
  if (v === view) return;
  view = v;
  document.querySelectorAll('.tab').forEach(t => { if (t.dataset.v === v) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  document.body.classList.toggle('hors-parcelle', v !== 'parcelle'); // téléphone : seule la barre des ressources reste en haut (css/interface.css)
  if (v === 'arbre') { treeSel = treePremier() || (terreauOk() ? 'terreau' : treeSel); buildTree(); if (treeTab === 'rang') drawRank(true); 
    else if (innerWidth < 1000) { const c = $('tree').querySelector('[aria-pressed=true]'); if (c) setTimeout(() => { const V = $('vTree'), r = c.getBoundingClientRect(), t = V.getBoundingClientRect(); V.scrollTop += r.top - t.top - V.clientHeight * .4; }, 60); } } // sur petit écran, on arrive sur le savoir à acquérir
  tutoTick(); toastPlace();
  for (const k in views) views[k].classList.toggle('on', k === v);
  if (v !== 'parcelle') { closeFiche(); toggleList(false); shopOpen(false); domUiOuvrir(false); }
  if (v === 'herbier') { const here = SylveScene.current(); if (here !== 'ile') herbB = here; counts = SylveScene.counts(); buildHerb(); }
  SylveScene.setView(v);
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => setView(t.dataset.v)));

// ---------- scènes de biome ----------
let busy = false;
function visit(mode, focusId) {
  if (busy || mode === SylveScene.current()) { if (focusId) SylveScene.focus(focusId); return; }
  if (mode !== 'ile' && !isOpen(mode)) { openFiche(mode); return; }
  busy = true; setView('parcelle'); closeFiche(); toggleList(false); if (innerWidth <= 700) domUiOuvrir(false);
  $('transN').textContent = mode === 'ile' ? 'La parcelle' : bName(mode);
  $('transP').textContent = mode === 'ile' ? 'Retour à vue d’ensemble' : byId[mode].signe;
  $('trans').classList.add('on');
  setTimeout(() => {
    SylveScene.enter(mode);
    usureEnvoi(true, true); // entrée ou retour de visite : le jeu rappelle au moteur l'état des neuf milieux, sous le rideau
    const inB = mode !== 'ile';
    $('where').classList.toggle('on', inB); $('whereN').textContent = inB ? bName(mode) : '';
    placerAlertes(); // le bandeau « ← Parcelle » prend sa place sous les alertes
    buildShop(); buildChips(); $('shopList').scrollTop = 0; // la pépinière montre le milieu visité, placé en tête
    setTimeout(() => { $('trans').classList.remove('on'); busy = false; if (focusId) setTimeout(() => SylveScene.focus(focusId), 600); }, RMq.matches ? 50 : MOUV.t3);
  }, RMq.matches ? 30 : MOUV.t4); // le rideau (.trans) se ferme en --t-4
}
$('back').addEventListener('click', () => visit('ile'));

// ---------- herbier ----------
let herbB = 'friche';
const animIcon = c => `<svg width="40" height="40" viewBox="0 0 38 38" aria-hidden="true"><ellipse cx="19" cy="24" rx="8" ry="6" fill="${c}"/><circle cx="11" cy="14" r="3.4" fill="${c}"/><circle cx="19" cy="11" r="3.4" fill="${c}"/><circle cx="27" cy="14" r="3.4" fill="${c}"/></svg>`;
const ACOL = { machaon: '#f6d34a', bourdon: '#f2c230', libellule: '#4fa9d6', grenouille: '#7dbe4a', herisson: '#b08a64', mesange: '#f2d34a', chevreuil: '#c98a5a', lynx: '#b98a5c', paon: '#c2482e', chardonneret: '#d9a441', azure: '#6f9ff0', crapaud: '#a08257', rougegorge: '#e2743a', pic: '#d9d4c8', cerf: '#a8693f', martin: '#2f9fd6', calopteryx: '#3f63c9', rousse: '#b5763f', nacre: '#e08a34', chamois: '#8c6a4a', apollon: '#f3efe4' };
function buildHerb() {
  const all = D.plantes.concat(D.animaux), seen = all.filter(o => isOpen(o.biome)).length;
  $('herbCount').textContent = `${seen} espèces découvertes sur ${all.length}. Rencontres : ${RAR.map(x => x[2] + ' ' + x[0].toLowerCase() + ' ' + fr(x[1] * 100, 1) + ' %').join(', ')}. Rare garanti dans ${pityMax() - G.enc.pity} rencontres au plus.`;
  $('herbTabs').innerHTML = D.biomes.map(b => `<button type="button" data-hb="${b.id}" aria-pressed="${b.id === herbB}" class="${isOpen(b.id) ? '' : 'fog'}">${esc(b.nom)}</button>`).join('');
  const items = D.plantes.filter(p => p.biome === herbB).concat(D.animaux.filter(a => a.biome === herbB));
  if (!isOpen(herbB)) {
    // milieu à restaurer : on montre combien d'espèces attendent, sans les nommer
    $('herbList').innerHTML = `<div class="fogc" style="max-width:32.5rem"><b>${esc(bName(herbB))}</b>${items.length} espèces reviendront avec la restauration. ${esc(lockTxt(herbB))}</div>
      <div class="hgrid">${items.map((o, i) => `<div class="it pop ghost" style="--i:${i}" aria-hidden="true"><span class="ico">?</span><span class="nm">Espèce inconnue</span></div>`).join('')}</div>
      <p class="sr">${items.length} espèces inconnues.</p>`;
    return;
  }
  $('herbList').innerHTML = '<div class="hgrid">' + items.map((o, i) => {
    const an = byId[o.id].kind === 'animal';
    return `<div class="it pop" style="--i:${i}"><button class="ico" type="button" data-open="${o.id}" aria-label="Fiche : ${esc(o.nom)}">${an ? animIcon(ACOL[o.id] || '#d9c9a8') : icon(o.id)}</button>
      <button class="nm" type="button" data-open="${o.id}">${esc(o.nom)}</button>
      <span class="tag2">${an ? `${RAR[RIDX[o.rarete]][2]} ${esc(o.rarete)} · ${G.enc.seen[o.id] ? 'observé ×' + G.enc.seen[o.id] : 'jamais observé'}` : '× ' + (counts[o.id] || 0)}</span></div>`;
  }).join('') + '</div>';
}
$('herbTabs').addEventListener('click', e => { const b = e.target.closest('[data-hb]'); if (b) { herbB = b.dataset.hb; buildHerb(); } });
$('herbList').addEventListener('click', e => { const c = e.target.closest('[data-open]'); if (c) openFiche(c.dataset.open, { focus: true }); });
