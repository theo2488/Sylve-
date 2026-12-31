// Sylve, le jeu : listes.
// Liste des espèces, milieux, thème clair ou sombre.
'use strict';

// ---------- liste et biomes ----------
const list = $('list');
function buildList() {
  list.innerHTML = D.biomes.map(b => isOpen(b.id)
    ? `<h3>${esc(b.nom)}</h3><button type="button" data-open="${b.id}">Le milieu</button>` + D.plantes.filter(p => p.biome === b.id).concat(D.animaux.filter(a => a.biome === b.id)).map(o => `<button type="button" data-open="${o.id}">${esc(o.nom)} <i>· ${esc(o.latin)}</i></button>`).join('')
    : `<h3>${esc(b.nom)}</h3><button type="button" data-open="${b.id}">À restaurer <i>· voir le chantier</i></button>`).join('');
}
function toggleList(on) {
  on = on == null ? !list.classList.contains('on') : on;
  list.classList.toggle('on', on); $('allBtn').setAttribute('aria-expanded', on); toastPlace();
  if (on) { const b = list.querySelector('button'); if (b) b.focus(); }
}
$('allBtn').addEventListener('click', () => { if (view !== 'parcelle') setView('parcelle'); bioPop(false); acctOpen(false); toggleList(); });
list.addEventListener('click', e => {
  const b = e.target.closest('[data-open]'); if (!b) return;
  const o = byId[b.dataset.open], bio = o.kind === 'biome' ? o.id : o.biome, here = SylveScene.current();
  toggleList(false);
  if (here !== 'ile' && here !== bio) { visit(isOpen(bio) && o.kind !== 'biome' ? bio : 'ile', o.kind === 'biome' ? null : o.id); setTimeout(() => openFiche(o.id), MOUV.t4 + MOUV.t3 + 80); return; }
  if (o.kind === 'biome') SylveScene.flyToBiome(o.id); else SylveScene.focus(o.id);
  openFiche(o.id);
});
function bioPop(on) { const p = $('biomes'); on = on == null ? !p.classList.contains('on') : on; p.classList.toggle('on', on); $('bioBtn').setAttribute('aria-expanded', on); if (on) { const b = p.querySelector('button'); if (b) b.focus(); } }
$('bioBtn').addEventListener('click', () => { toggleList(false); acctOpen(false); if (petitEcran()) shopOpen(false); bioPop(); });
$('scene').addEventListener('pointerdown', () => { if ($('biomes').classList.contains('on')) bioPop(false); });
function buildChips() {
  $('biomes').innerHTML = D.biomes.map(b => `<button type="button" data-b="${b.id}" ${isOpen(b.id) ? '' : 'data-fog aria-label="' + esc(b.nom) + ', à restaurer"'}><span style="background:${isOpen(b.id) ? BCOL[b.id] : 'transparent'};${isOpen(b.id) ? '' : 'border:2px dashed #d9c9a8'}"></span>${esc(b.nom)}</button>`).join('');
}
$('biomes').addEventListener('click', e => {
  const c = e.target.closest('[data-b]'); if (!c) return;
  bioPop(false);
  const b = c.dataset.b, here = SylveScene.current();
  if (here !== 'ile') { if (isOpen(b)) visit(b); else { visit('ile'); setTimeout(() => { SylveScene.flyToBiome(b); openFiche(b); }, MOUV.t4 + MOUV.t3 + 80); } return; }
  setView('parcelle'); SylveScene.flyToBiome(b); openFiche(b);
});
$('homeBtn').addEventListener('click', () => { setView('parcelle'); if (SylveScene.current() !== 'ile') visit('ile'); else SylveScene.home(); closeFiche(); });
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('mytheEcran').open || $('accEcran').open || $('enqEcran').open) return; // ces fenêtres se ferment elles-mêmes
  if (document.body.classList.contains('cine')) { passerCine(); return; }
  if (acct.classList.contains('on')) { acctOpen(false); return; }
  if ($('biomes').classList.contains('on')) { bioPop(false); $('bioBtn').focus(); }
  else if (list.classList.contains('on')) { toggleList(false); $('allBtn').focus(); }
  else if (domUiOuvert()) domUiEchap();
  else if (fiche.classList.contains('on')) { closeFiche(); if (ficheFrom && document.contains(ficheFrom)) ficheFrom.focus(); }
  else if (shop.classList.contains('on')) { shopOpen(false); $('shopBtn').focus(); }
  else if (view !== 'parcelle') setView('parcelle');
  else if (SylveScene.current() !== 'ile') visit('ile');
});

// hauteur réelle du HUD, pour placer les panneaux juste dessous
if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hud-h', (document.querySelector('.hud').offsetTop + document.querySelector('.hud').offsetHeight) + 'px')).observe(document.querySelector('.hud'));

// ---------- thème ----------
const dm = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : dm.matches; };
const applyTheme = () => SylveScene.setNight(isDark());
if (dm.addEventListener) dm.addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// l'aide disparaît dès qu'on manipule la vue
const hideHint = () => $('hint').classList.add('off');
$('scene').addEventListener('pointerdown', hideHint, { once: true });
setTimeout(hideHint, 12000);
