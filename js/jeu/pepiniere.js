// Sylve, le jeu : pepiniere.
// Pépinière : liste des plantes et achats.
'use strict';

// ---------- pépinière ----------
const shop = $('shop');
// la caméra se décale de la largeur réelle du panneau latéral ouvert (elle suit l'échelle de l'interface)
function inset() {
  const open = innerWidth > 900 && [fiche, shop].find(el => el.classList.contains('on'));
  document.body.classList.toggle('panneau', [fiche, shop, $('domaine')].some(el => el.classList.contains('on'))); // téléphone couché : la barre du bas s'efface (css/interface.css)
  toastPlace(); if (window.SylveScene) SylveScene.setInset(open ? open.offsetWidth + 20 : 0); // absente tant que le mode sans 3D n'est pas installé
}
function shopOpen(on) { on = on == null ? !shop.classList.contains('on') : on; shop.classList.toggle('on', on); $('shopBtn').setAttribute('aria-expanded', on); inset(); if (on && petitEcran()) $('toast').classList.remove('on'); }
$('shopX').addEventListener('click', () => { shopOpen(false); $('shopBtn').focus(); });
// les listes et le compte passent devant la pépinière : ils se ferment, sinon elle s'ouvrirait dessous
$('shopBtn').addEventListener('click', () => { if (view !== 'parcelle') setView('parcelle'); closeFiche(); acctOpen(false); toggleList(false); bioPop(false); shopOpen(); });
shop.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { qty = +b.dataset.q; shop.querySelectorAll('[data-q]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawShop(); }));
// icônes simples de la pépinière
const KIND = { chene: 'tree', hetre: 'tree', saule: 'tree', aulne: 'tree', peuplier: 'tree', sapin: 'fir', aubepine: 'bush', noisetier: 'bush', sureau: 'bush', prunellier: 'bush', myrtille: 'bush', dactyle: 'grass', roseau: 'grass', massette: 'grass', polytric: 'moss', sphaigne: 'moss', lierre: 'moss', nenuphar: 'pad', trefle: 'clover' };
const TINT = { polytric: '#7fb04a', trefle: '#f6f1e6', pissenlit: '#ffcc1f', ortie: '#4f9a35', dactyle: '#b9a95a', luzerne: '#8f78e0', sauge: '#8a6ae6', marguerite: '#ffffff', coquelicot: '#ef4b36', roseau: '#c7a26a', iris: '#f4c419', massette: '#8a5a34', nenuphar: '#fdfbf5', aubepine: '#fff6ea', noisetier: '#e0c450', sureau: '#f4ecc8', prunellier: '#6a6fb0', chene: '#4e9d43', hetre: '#7cbf3e', lierre: '#3f7a35', ail: '#ffffff', saule: '#8cbf5a', aulne: '#4a8b40', peuplier: '#7cbb50', reine: '#f3ead0', sapin: '#2f7a52', myrtille: '#5a6fc0', gentiane: '#f0c02c', arnica: '#f5a623', sphaigne: '#c3604f', linaigrette: '#ffffff', canneberge: '#d33040', drosera: '#e0503f' };
function icon(id) {
  const c = TINT[id] || '#8fd05a', k = KIND[id] || 'flower', g = '#6fae45';
  const p = {
    tree: `<rect x="17" y="24" width="4" height="10" rx="1" fill="#7a5233"/><circle cx="19" cy="17" r="10" fill="${c}"/><circle cx="14" cy="20" r="6" fill="${c}" opacity=".85"/><circle cx="24" cy="20" r="6" fill="${c}" opacity=".9"/>`,
    fir: `<rect x="17" y="28" width="4" height="7" fill="#6a4529"/><path d="M19 4 9 18h5l-6 10h22l-6-10h5z" fill="${c}"/>`,
    bush: `<circle cx="12" cy="24" r="8" fill="#5c9e3e"/><circle cx="26" cy="24" r="8" fill="#4f8f3a"/><circle cx="19" cy="17" r="9" fill="#66a845"/><circle cx="14" cy="18" r="2" fill="${c}"/><circle cx="22" cy="14" r="2" fill="${c}"/><circle cx="26" cy="22" r="2" fill="${c}"/><circle cx="16" cy="25" r="2" fill="${c}"/>`,
    grass: `<path d="M12 34 14 12M19 34V6M26 34 24 12M8 34l6-14M30 34l-6-14" stroke="${g}" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="19" cy="7" rx="2.6" ry="5" fill="${c}"/>`,
    moss: `<ellipse cx="19" cy="27" rx="14" ry="6" fill="${c}"/><ellipse cx="13" cy="24" rx="6" ry="4" fill="${c}" opacity=".8"/><ellipse cx="25" cy="23" rx="6" ry="4" fill="${c}" opacity=".9"/>`,
    pad: `<ellipse cx="19" cy="25" rx="14" ry="7" fill="#3f8f3a"/><path d="M19 25 31 21" stroke="#2f6e2a" stroke-width="2"/><circle cx="18" cy="21" r="5" fill="${c}"/><circle cx="18" cy="21" r="2" fill="#f6c344"/>`,
    clover: `<path d="M19 34V20" stroke="${g}" stroke-width="2.4"/><circle cx="14" cy="17" r="5" fill="#4aa83f"/><circle cx="24" cy="17" r="5" fill="#4aa83f"/><circle cx="19" cy="11" r="5" fill="#4aa83f"/><circle cx="19" cy="23" r="3" fill="${c}"/>`,
    flower: `<path d="M19 35V18" stroke="${g}" stroke-width="2.4" stroke-linecap="round"/><path d="M19 28c-5 0-7-3-7-5 4 0 7 2 7 5z" fill="${g}"/>${[0, 72, 144, 216, 288].map(r => `<ellipse cx="19" cy="9" rx="3.6" ry="6" fill="${c}" transform="rotate(${r} 19 15)"/>`).join('')}<circle cx="19" cy="15" r="3.4" fill="${id === 'coquelicot' ? '#2a1d1d' : '#f2b33d'}"/>`
  }[k];
  return `<svg width="40" height="40" viewBox="0 0 38 38" aria-hidden="true">${p}</svg>`;
}
const drop = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" fill="currentColor"/></svg>';
const mileTxt = id => { const b0 = G.bought[id] || 0, nm = nextMile(b0), l = level(b0); return `Palier ${l}/${MILES.length} (×${fr(Math.pow(msNow(), l), 2)}).` + (nm ? ` Encore ${nm - b0} achat${nm - b0 > 1 ? 's' : ''} pour ×${fr(Math.pow(msNow(), l + 1), 2)}.` : ''); };
const yTxt = o => '+' + num(yieldS(o) * 60) + ' /min';
function buildShop() {
  const here = SylveScene.current();
  const bs = ORDER.filter(isOpen);
  if (here !== 'ile' && isOpen(here)) { bs.splice(bs.indexOf(here), 1); bs.unshift(here); }
  let h = '';
  bs.forEach(b => {
    h += `<div class="bh">${esc(bName(b))}</div><div class="tiles">` + D.plantes.filter(p => p.biome === b).map(p => `<div class="it" data-id="${p.id}">
      <span class="own" data-k="own"></span><span class="over" data-k="dom" hidden>Trop présente</span>
      <button class="ico" type="button" data-open="${p.id}" tabindex="-1" aria-hidden="true">${icon(p.id)}</button>
      <button class="nm" type="button" data-open="${p.id}">${esc(p.nom)}</button>
      <span class="y">${yTxt(p)}</span>
      <span class="lv" data-k="lv"></span>
      <button class="buy" type="button" data-buy="${p.id}">${drop}<span data-k="cost"></span></button></div>`).join('') + '</div>';
  });
  const nx = ORDER.find(b => !isOpen(b));
  if (nx) h += `<div class="fogc"><b>${esc(bName(nx))}</b>${esc(lockTxt(nx))}</div>`;
  $('shopList').innerHTML = h;
  drawShop();
}
function drawShop() {
  const h = health(), r = rates();
  $('pMin').textContent = '+' + num(r.S * 60);
  $('shopList').querySelectorAll('.it').forEach(el => {
    const o = byId[el.dataset.id], own = counts[o.id] || 0, c = costN(o, qty), can = G.seve >= c, q = h.share[o.id] || 0;
    el.querySelector('[data-k=own]').textContent = '×' + own;
    el.querySelector('[data-k=cost]').textContent = (qty > 1 ? qty + ' pour ' : '') + big(c);
    const btn = el.querySelector('.buy'); btn.disabled = !can; btn.setAttribute('aria-label', `Acheter ${qty} ${o.nom} pour ${big(c)} sève`);
    btn.style.setProperty('--p', Math.min(1, G.seve / c).toFixed(3));
    el.classList.toggle('can', can);
    const b0 = G.bought[o.id] || 0, nm = nextMile(b0), lv = el.querySelector('[data-k=lv]');
    lv.textContent = b0 >= CAP ? 'Plus de place' : nm ? `×${fr(msNow(), 1)} dans ${nm - b0} achat${nm - b0 > 1 ? 's' : ''}` : `Palier max · ×${fr(Math.pow(msNow(), MILES.length), 1)}`;
    lv.style.setProperty('--m', nm ? ((b0 - (MILES[MILES.indexOf(nm) - 1] || 0)) / (nm - (MILES[MILES.indexOf(nm) - 1] || 0))).toFixed(2) : '1');
    if (b0 >= CAP) { btn.disabled = true; }
    const dom = el.querySelector('[data-k=dom]'); dom.hidden = q <= DOM[0];
    dom.title = q > DOM[0] ? `Cette espèce domine son milieu (${fr(q * 100)} %) : son rendement baisse.` : '';
  });
  // « Meilleur choix » : le plus de sève gagnée par sève dépensée pour le prochain plant. Le rendement d'un pied est celui de production()
  // (Su : concentration, ravageur, milieu basculé, savoirs de milieu, effets temporaires et bonus permanents compris), pas une formule d'ici.
  let best = null, bv = 0; const det = prodDetail();
  $('shopList').querySelectorAll('.it').forEach(el => {
    const o = byId[el.dataset.id], b0 = G.bought[o.id] || 0, raw = counts[o.id] || 0, x = det[o.id];
    if (!x || !isOpen(o.biome) || b0 >= CAP) return;
    const v = x.Su * (effCount(raw + 1, b0 + 1) - effCount(raw, b0)) / costN(o, 1);
    if (v > bv) { bv = v; best = el; }
  });
  $('shopList').querySelectorAll('.it.best').forEach(el => { if (el !== best) el.classList.remove('best'); });
  if (best) best.classList.add('best');
}
$('shopList').addEventListener('click', e => {
  const info = e.target.closest('[data-open]'); if (info) { openFiche(info.dataset.open); if (view === 'parcelle') SylveScene.focus(info.dataset.open); return; }
  const b = e.target.closest('[data-buy]'); if (!b || b.disabled) return;
  const o = byId[b.dataset.buy]; let got = 0;
  for (let i = 0; i < qty; i++) {
    const c = costOf(o, G.bought[o.id] || 0);
    if (G.seve < c || (G.bought[o.id] || 0) >= CAP) break;
    if (!SylveScene.addPlant(o.id)) { floatAt(b, 'Plus de place dans ce milieu'); break; }
    G.seve -= c; G.bought[o.id] = (G.bought[o.id] || 0) + 1; got++;
  }
  if (got) {
    counts = SylveScene.counts();
    const lv = level(G.bought[o.id]), was = level(G.bought[o.id] - got);
    floatAt(b, lv > was ? `Palier ${lv} : ${o.nom} ×${fr(Math.pow(msNow(), lv), 1)}` : '+' + got + ' ' + o.nom);
    if (lv > was) scene3('vague', o.id, lv);
    if (lv > was) SylveScene.highlight(o.id, true), setTimeout(() => SylveScene.highlight(o.id, false), 1500);
    announceBuy(o, got); draw(); drawShop(); tutoTick();
    // retour sur la tuile : l'icône gonfle un instant (anneau doré si un palier est franchi), le « ×n » monte à sa place
    const tuile = b.closest('.it'), ico = tuile.querySelector('.ico');
    if (lv > was) celebrer(1, ico); else animer(ico, [{ scale: 1 }, { scale: 1.15, offset: .4 }, { scale: 1 }], MOUV.t3);
    animer(tuile.querySelector('[data-k=own]'), [{ translate: '0 .25rem', opacity: .4 }, { translate: '0 0', opacity: 1 }], MOUV.t2);
  }
});
$('shopList').addEventListener('mouseover', e => { const it = e.target.closest('.it'); if (it) SylveScene.highlight(it.dataset.id, true); });
$('shopList').addEventListener('mouseout', e => { const it = e.target.closest('.it'); if (it && !it.contains(e.relatedTarget)) SylveScene.highlight(it.dataset.id, false); });
function floatAt(el, txt) {
  const r = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float'; f.style.fontSize = '1rem'; f.textContent = txt; f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = r.top + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), MOUV.t5);
}
