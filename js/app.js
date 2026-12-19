// Sylve : interface, économie, pépinière, déblocages et scènes de biome.
{
  const D = window.SYLVE, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fr = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
  const num = n => n < 10 && n % 1 ? fr(n, 1) : big(n);
  const big = n => n >= 1e9 ? fr(n / 1e9, 2) + ' Md' : n >= 1e6 ? fr(n / 1e6, 2) + ' M' : n >= 1e4 ? fr(n / 1e3, 1) + ' k' : fr(Math.floor(n));
  const RMq = matchMedia('(prefers-reduced-motion: reduce)');
  const SV = { S: '#8fd05a', A: '#f5a94a', R: '#5cb6e2', C: '#bf9bec' };
  const SN = { S: 'Soutien', A: 'Approvisionnement', R: 'Régulation', C: 'Culturel' };
  const BCOL = { friche: '#d2bf74', prairie: '#9ddb5c', mare: '#46b6e2', bocage: '#e8eac8', foret: '#4f9f45', ripisylve: '#7fc7c0', montagne: '#b9b3a6', tourbiere: '#c46d5c' };
  const byId = {};
  D.biomes.forEach(b => byId[b.id] = { ...b, kind: 'biome' });
  D.plantes.forEach(p => byId[p.id] = { ...p, kind: 'plante' });
  D.animaux.forEach(a => byId[a.id] = { ...a, kind: 'animal' });
  const bName = id => byId[id] ? byId[id].nom : id;

  // ---------- économie (voir js/economy.js) ----------
  const { TIER, PROJ, yieldS, baseCost, costOf, penalty, effCount, level, nextMile, MILES, MS, AF, CAP } = window.SYLVE_ECO;
  const UNLOCK = {}; for (const b in PROJ) UNLOCK[b] = PROJ[b].reveal;
  const ORDER = D.biomes.map(b => b.id);
  const costN = (o, n) => { let c = 0; for (let i = 0; i < n; i++) c += costOf(o, (G.bought[o.id] || 0) + i); return c; };

  const hot = window.claude && window.claude.hot;
  let G = { seve: 0, rec: 0, emerv: 0, total: 0, bought: {}, unl: ['friche'], proj: null, seen: [], time: 0, enc: null };
  const newEnc = () => ({ next: 150, pending: null, pity: 0, seen: {}, buffs: [], outings: 0, coll: 0 });
  G.enc = newEnc();
  let counts = {}, unlocked = new Set(['friche']), speed = 1, qty = 1;
  const isOpen = b => unlocked.has(b);
  const objs = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome));

  function health() {
    let n = 0, d = 0, max = 0, maxId = null;
    const ps = D.plantes.filter(p => isOpen(p.biome));
    for (const p of ps) n += counts[p.id] || 0;
    const share = {};
    for (const p of ps) { const q = (counts[p.id] || 0) / (n || 1); share[p.id] = q; d += q * q; if (q > max) { max = q; maxId = p.id; } }
    const eff = d ? 1 / d : 0;
    const stage = max > .65 ? ['Diversité dégradée', '#ff7a5c'] : max > .5 ? ['Diversité sous stress', '#f5a94a'] : max > .35 ? ['Diversité à surveiller', '#f2d34a'] : ['Diversité bonne', '#8fd05a'];
    return { eff, max, maxId, share, stage, pct: Math.round(Math.min(1, eff / 24) * 100), mult: 1 + Math.min(eff, 30) / 60 };
  }
  function rates() {
    const h = health(), bm = buffMap();
    let s = 0, a = 0, c = 0, r = 0, n = 0;
    for (const o of objs()) {
      const plant = byId[o.id].kind === 'plante', raw = counts[o.id] || 0, t = TIER[o.biome];
      const k = plant ? effCount(raw, G.bought[o.id] || 0) : raw, pen = plant ? penalty(h.share[o.id] || 0) : 1;
      s += k * yieldS(o) * pen * (bm[o.biome] || 1); a += k * o.A * t / 60 * AF * pen; c += k * o.C * t / 60 * .3; r += raw * o.R; n += raw;
    }
    return { S: s * h.mult * (1 + G.enc.coll), A: a * h.mult, C: c * h.mult, R: n ? Math.min(100, r / n * 20 * (1 - Math.max(0, h.max - .35))) : 0, h };
  }

  function radar(o, size) {
    const c = size / 2, r = c - (size > 100 ? 24 : 8), k = ['S', 'A', 'R', 'C'], ang = [-90, 0, 90, 180].map(a => a * Math.PI / 180);
    const pt = (i, v) => [c + Math.cos(ang[i]) * r * v / 5, c + Math.sin(ang[i]) * r * v / 5];
    const poly = k.map((q, i) => pt(i, Math.max(.4, o[q] || 0)).join(',')).join(' ');
    const grid = [5, 2.5].map(v => k.map((q, i) => pt(i, v).join(',')).join(' '));
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Profil : Soutien ${o.S}, Approvisionnement ${o.A}, Régulation ${o.R}, Culturel ${o.C} sur 5">
      ${grid.map(g => `<polygon points="${g}" fill="none" stroke="rgba(246,236,214,.22)" stroke-width="1.5"/>`).join('')}
      ${k.map((q, i) => { const p = pt(i, 5); return `<line x1="${c}" y1="${c}" x2="${p[0]}" y2="${p[1]}" stroke="rgba(246,236,214,.18)"/>`; }).join('')}
      <polygon points="${poly}" fill="rgba(242,179,61,.35)" stroke="#f2b33d" stroke-width="2.5" stroke-linejoin="round"/>
      ${k.map((q, i) => { const p = pt(i, Math.max(.4, o[q])); return `<circle cx="${p[0]}" cy="${p[1]}" r="${size > 100 ? 4.5 : 3}" fill="${SV[q]}"/>`; }).join('')}
      ${size > 100 ? k.map((q, i) => { const p = pt(i, 6.1); return `<text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="${SV[q]}">${q}</text>`; }).join('') : ''}
    </svg>`;
  }

  // ---------- fiche ----------
  const fiche = $('fiche'), fB = $('fB');
  let ficheId = null;
  const lockTxt = b => `Pour le révéler : « ${PROJ[b].t} ».`;
  function lockedFiche(b) {
    const P = PROJ[b];
    return `<h2 id="fN">${esc(bName(b))}</h2><p class="latin">Milieu dans la brume</p>
      <div class="sec"><p>${esc(lockTxt(b))}</p><p class="note">${esc(P.what)}</p></div>
      <div class="sec"><h3>Ce qui t'attend</h3><p>${esc(byId[b].signe)}. Ses plantes rapportent environ ${fr(TIER[b] / TIER.friche)} fois plus que celles de la friche.</p></div>
      <button class="go" type="button" data-proj="${b}">Voir le chantier</button>`;
  }
  function projFiche(b) {
    const P = PROJ[b], st = projState(b);
    let act = '';
    if (st === 'run') act = `<div class="bar" style="margin-top:12px"><i style="width:${G.proj.p * 100}%;background:linear-gradient(90deg,#8fd05a,#c6e06a)"></i></div><p class="note">Travaux en cours : ${fr(G.proj.p * 100)} %</p>`;
    else if (st === 'hidden') act = `<p class="note">Ce chantier se débloque à ${big(P.reveal)} sève récoltée (${big(G.total)} pour l'instant).</p>`;
    else if (st === 'ready') act = `<button class="go" type="button" data-start="${b}" ${canStart(b) ? '' : 'disabled style="opacity:.5;cursor:not-allowed"'}>${P.cine ? 'Remonter le temps' : 'Lancer les travaux'}</button>`;
    else if (st === 'wait') act = `<p class="note">Termine d'abord le chantier précédent.</p>`;
    return `<h2 id="fN">${esc(P.t)}</h2><p class="latin">Pour révéler : ${esc(bName(b))}</p>
      <div class="sec"><h3>${P.cine ? 'Ce qui se passe' : 'Ce que tu fais'}</h3><p>${esc(P.what)}</p></div>
      <div class="sec"><h3>Pourquoi</h3><p>${esc(P.why)}</p></div>
      ${P.cine ? '' : `<div class="sec"><h3>Coût</h3><div class="gain"><div>Sève<b style="color:${SV.S}">${big(P.cost[0])}</b></div><div>Récoltes<b style="color:${SV.A}">${big(P.cost[1])}</b></div></div><p class="note">Durée des travaux : ${P.dur} s.</p></div>`}
      ${act}`;
  }
  function openProject(b) {
    $('fK').textContent = 'Chantier'; fB.innerHTML = projFiche(b); fB.scrollTop = 0; ficheId = 'proj:' + b;
    fiche.classList.add('on'); inset(); onOpenFiche();
  }
  let ficheFrom = null;
  function onOpenFiche() { // sur petit écran, la fiche remplace la pépinière au lieu de s'y superposer
    if (!fiche.contains(document.activeElement)) ficheFrom = document.activeElement;
    if (innerWidth <= 700 && shop.classList.contains('on')) shopOpen(false);
  }
  function openFiche(id, opts) {
    const o = byId[id]; if (!o) return;
    onOpenFiche();
    const b = o.kind === 'biome' ? o.id : o.biome, lk = !isOpen(b);
    const already = fiche.classList.contains('on');
    const render = () => {
      ficheId = id;
      if (lk) { $('fK').textContent = 'Brume'; fB.innerHTML = lockedFiche(b); fB.classList.remove('swap'); return; }
      const n = counts[id] || 0, inScene = SylveScene.current();
      $('fK').textContent = o.kind === 'biome' ? 'Biome' : o.kind === 'plante' ? 'Plante · ' + bName(o.biome) : 'Animal · ' + bName(o.biome) + ' · ' + o.rarete;
      const rows = ['S', 'A', 'R', 'C'].map(q => `<div class="row"><span>${SN[q]}</span><span>${o[q]}/5</span><div class="b"><i style="width:${o[q] * 20}%;background:${SV[q]}"></i></div></div>`).join('');
      let body = `<h2 id="fN">${esc(o.nom)}</h2>${o.latin ? `<p class="latin">${esc(o.latin)}</p>` : '<p class="latin">Milieu</p>'}
        <div class="prof">${radar(o, 150)}<div class="rows">${rows}</div></div>`;
      if (o.kind !== 'biome') {
        const h = health(), pen = o.kind === 'plante' ? penalty(h.share[id] || 0) : 1, y = yieldS(o) * 60;
        body += `<div class="sec"><h3>Ce qu'${o.kind === 'plante' ? 'elle' : 'il'} rapporte</h3><div class="gain">
          <div>Par ${o.kind === 'plante' ? 'pied' : 'individu'}<b style="color:${SV.S}">+${num(y)} sève/min</b></div>
          <div>Dans ta parcelle (${n})<b style="color:${SV.S}">+${num(y * (o.kind === 'plante' ? effCount(n, G.bought[id] || 0) : n) * pen * h.mult)} /min</b></div></div>
          ${o.kind === 'plante' ? `<p class="note">${esc(mileTxt(id))} Les pieds présents au départ produisent moitié moins que ceux que tu plantes.</p>` : ''}
          ${pen < 1 ? `<p class="note warn">Cette espèce domine ta parcelle : son rendement est réduit (×${fr(pen, 2)}).</p>` : ''}
          ${o.kind === 'animal' ? `<p class="note">${esc(o.role)}</p>` : ''}</div>`;
      } else {
        const pl = D.plantes.filter(p => p.biome === id), an = D.animaux.filter(a => a.biome === id);
        body += `<div class="sec"><h3>Service signature</h3><p>${esc(o.signe)}</p></div>
          <div class="sec"><h3>Perturbation qu'il amortit</h3><p>${esc(o.contre)}</p></div>
          <div class="sec"><h3>Espèces de ce milieu</h3><div class="tags">${pl.concat(an).map(p => `<button class="tag" type="button" data-open="${p.id}">${esc(p.nom)}</button>`).join('')}</div></div>`;
      }
      body += `<div class="sec"><h3>Écologie</h3><p>${esc(o.eco)}</p></div>`;
      if (o.sensible) body += `<div class="sec"><h3>Sensible à</h3><p class="warn">${esc(o.sensible)}, si l'espèce devient trop dominante.</p></div>`;
      if (o.role && o.kind === 'plante') body += `<div class="sec"><h3>Rôle dans le jeu</h3><p>${esc(o.role)}</p></div>`;
      if (o.kind === 'biome') body += inScene === id ? `<button class="go" type="button" data-back="1">Revenir à la parcelle</button>` : `<button class="go" type="button" data-visit="${id}">Visiter ce milieu</button>`;
      else body += `<button class="go" type="button" data-go="${id}">${inScene === 'ile' ? 'Voir dans la parcelle' : 'Voir de près'}</button>`;
      fB.innerHTML = body; fB.scrollTop = 0; fB.classList.remove('swap');
    };
    if (already && ficheId !== id) { fB.classList.add('swap'); setTimeout(render, 180); } else render();
    fiche.classList.add('on'); inset();
    if (opts && opts.focus) setTimeout(() => $('fX').focus(), 50);
  }
  function closeFiche() { fiche.classList.remove('on'); ficheId = null; SylveScene.clearSel(); inset(); }
  $('fX').addEventListener('click', closeFiche);
  fB.addEventListener('click', e => {
    const a = e.target.closest('[data-open]'), g = e.target.closest('[data-go]'), v = e.target.closest('[data-visit]'), bk = e.target.closest('[data-back]'), pj = e.target.closest('[data-proj]'), stt = e.target.closest('[data-start]');
    if (pj) { openProject(pj.dataset.proj); return; }
    if (stt && !stt.disabled) { startProject(stt.dataset.start); return; }
    if (a) { openFiche(a.dataset.open); if (view === 'parcelle') SylveScene.focus(a.dataset.open); }
    if (g) { setView('parcelle'); if (!SylveScene.focus(g.dataset.go)) visit(byId[g.dataset.go].biome, g.dataset.go); }
    if (v) visit(v.dataset.visit);
    if (bk) visit('ile');
  });

  // ---------- infobulle ----------
  const tip = $('tip');
  function onHover(h, x, y) {
    if (!h) { tip.classList.remove('on'); return; }
    const o = byId[h.id];
    if (h.locked) { $('tipN').textContent = 'Brume'; $('tipK').textContent = o.nom + ' · milieu à découvrir'; }
    else { $('tipN').textContent = o.nom; $('tipK').textContent = o.kind === 'biome' ? 'Milieu · voir la fiche' : (o.kind === 'plante' ? '+' + num(yieldS(o) * 60) + ' sève/min' : 'Animal · ' + o.rarete) + ' · ' + bName(o.biome); }
    tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on');
  }

  // ---------- pépinière ----------
  const shop = $('shop');
  function inset() { const side = innerWidth > 900 && (shop.classList.contains('on') || fiche.classList.contains('on')); SylveScene.setInset(side ? 350 : 0); }
  function shopOpen(on) { on = on == null ? !shop.classList.contains('on') : on; shop.classList.toggle('on', on); $('shopBtn').setAttribute('aria-expanded', on); inset(); }
  $('shopBtn').addEventListener('click', () => { if (view !== 'parcelle') setView('parcelle'); closeFiche(); shopOpen(); });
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
  const mileTxt = id => { const b0 = G.bought[id] || 0, nm = nextMile(b0), l = level(b0); return `Palier ${l}/${MILES.length} (×${fr(Math.pow(MS, l), 2)}).` + (nm ? ` Encore ${nm - b0} achat${nm - b0 > 1 ? 's' : ''} pour ×${fr(Math.pow(MS, l + 1), 2)}.` : ''); };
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
      btn.style.setProperty('--p', Math.min(100, G.seve / c * 100) + '%');
      el.classList.toggle('can', can);
      const b0 = G.bought[o.id] || 0, nm = nextMile(b0), lv = el.querySelector('[data-k=lv]');
      lv.textContent = b0 >= CAP ? 'Plus de place' : nm ? `×${fr(MS, 1)} dans ${nm - b0} achat${nm - b0 > 1 ? 's' : ''}` : `Palier max · ×${fr(Math.pow(MS, MILES.length), 1)}`;
      lv.style.setProperty('--m', nm ? Math.round((b0 - (MILES[MILES.indexOf(nm) - 1] || 0)) / (nm - (MILES[MILES.indexOf(nm) - 1] || 0)) * 100) + '%' : '100%');
      if (b0 >= CAP) { btn.disabled = true; }
      const dom = el.querySelector('[data-k=dom]'); dom.hidden = q <= .35;
      dom.title = q > .35 ? `Cette espèce domine (${fr(q * 100)} %) : son rendement baisse.` : '';
    });
    // « Meilleur choix » : le plus de sève gagnée par sève dépensée pour le prochain plant, pénalité de concentration comprise
    let best = null, bv = 0;
    $('shopList').querySelectorAll('.it').forEach(el => {
      const o = byId[el.dataset.id], b0 = G.bought[o.id] || 0, raw = counts[o.id] || 0;
      if (!isOpen(o.biome) || b0 >= CAP) return;
      const v = yieldS(o) * penalty(h.share[o.id] || 0) * (effCount(raw + 1, b0 + 1) - effCount(raw, b0)) / costN(o, 1);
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
      floatAt(b, lv > was ? `Palier ${lv} : ${o.nom} ×${fr(Math.pow(MS, lv), 1)}` : '+' + got + ' ' + o.nom);
      if (lv > was) SylveScene.highlight(o.id, true), setTimeout(() => SylveScene.highlight(o.id, false), 1500);
      draw(); drawShop();
    }
  });
  $('shopList').addEventListener('mouseover', e => { const it = e.target.closest('.it'); if (it) SylveScene.highlight(it.dataset.id, true); });
  $('shopList').addEventListener('mouseout', e => { const it = e.target.closest('.it'); if (it && !it.contains(e.relatedTarget)) SylveScene.highlight(it.dataset.id, false); });
  function floatAt(el, txt) {
    const r = el.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'float'; f.style.fontSize = '16px'; f.textContent = txt; f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = r.top + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 1000);
  }

  // ---------- HUD ----------
  function draw() {
    const r = rates();
    $('vS').textContent = big(G.seve); $('rS').textContent = '+' + num(r.S * 60) + '/min';
    $('vA').textContent = big(G.rec); $('rA').textContent = '+' + num(r.A * 60) + '/min';
    $('vR').textContent = fr(Math.round(r.R)) + ' %'; $('rR').textContent = 'stabilité';
    $('vC').textContent = big(G.emerv); $('rC').textContent = '+' + num(r.C * 60) + '/min';
    $('hLab').textContent = r.h.stage[0]; $('hp').style.color = r.h.stage[1];
    $('hp').title = 'Santé du milieu : ≈ ' + fr(r.h.eff) + ' espèces équivalentes, bonus ×' + fr(r.h.mult, 2);
    $('hBar').style.width = r.h.pct + '%';
    $('hTxt').textContent = '≈ ' + fr(r.h.eff) + ' espèces équivalentes · ×' + fr(r.h.mult, 2);
    const nx = ORDER.find(b => !isOpen(b)), gb = $('goBtn');
    if (!nx) { $('nxL').textContent = 'Tous les milieux sont révélés'; $('nxB').style.width = '100%'; $('nxT').textContent = big(G.total) + ' sève récoltée'; gb.hidden = true; return; }
    const P = PROJ[nx], st = projState(nx);
    gb.hidden = st === 'hidden';
    if (st === 'run') { $('nxL').textContent = 'Travaux : ' + P.t; $('nxB').style.width = G.proj.p * 100 + '%'; $('nxT').textContent = fr(G.proj.p * 100) + ' %'; gb.textContent = 'Voir'; gb.disabled = false; }
    else if (st === 'hidden') { $('nxL').textContent = 'Prochain : ' + bName(nx); $('nxB').style.width = Math.min(100, G.total / P.reveal * 100) + '%'; $('nxT').textContent = big(G.total) + ' / ' + big(P.reveal) + ' sève'; }
    else {
      $('nxL').textContent = P.t;
      const k = P.cine ? 1 : Math.min(G.seve / Math.max(1, P.cost[0]), P.cost[1] ? G.rec / P.cost[1] : 1);
      $('nxB').style.width = Math.min(100, k * 100) + '%';
      $('nxT').textContent = P.cine ? 'Prêt' : big(P.cost[0]) + ' sève' + (P.cost[1] ? ' · ' + big(P.cost[1]) + ' récoltes' : '');
      gb.textContent = P.cine ? 'Remonter le temps' : 'Lancer'; gb.disabled = !canStart(nx);
    }
  }
  // L'accélération ×20 sert aux tests : elle n'apparaît qu'avec ?debug dans l'adresse (le score part au classement).
  if (!/[?&]debug\b/.test(location.search)) $('demo').hidden = true;
  $('demo').addEventListener('click', e => { speed = speed === 1 ? 20 : 1; G.fast = true; e.currentTarget.setAttribute('aria-pressed', speed > 1); });

  function projState(b) {
    if (isOpen(b)) return 'done';
    if (G.proj && G.proj.b === b) return 'run';
    if (ORDER.find(x => !isOpen(x)) !== b) return 'wait';
    return G.total >= PROJ[b].reveal ? 'ready' : 'hidden';
  }
  const canStart = b => projState(b) === 'ready' && G.seve >= PROJ[b].cost[0] && G.rec >= PROJ[b].cost[1];
  // le message reste tant qu'on le survole ou qu'il a le focus (WCAG 2.2.1)
  function toastHide() { clearTimeout(toast.t); toast.t = setTimeout(() => { const t = $('toast'); if (t.matches(':hover,:focus-within')) toastHide(); else t.classList.remove('on'); }, 12000); }
  function toast(title, sub, label, fn) {
    $('toastN').textContent = title; $('toastP').textContent = sub; $('toastGo').textContent = label; toast.fn = fn;
    $('toast').classList.add('on'); clearTimeout(toast.t); toastHide();
  }
  $('toastGo').addEventListener('click', () => { $('toast').classList.remove('on'); if (toast.fn) toast.fn(); });
  function reveal(b) {
    unlocked.add(b); if (!G.unl.includes(b)) G.unl.push(b);
    counts = SylveScene.counts();
    toast('Nouveau milieu : ' + bName(b), 'La brume se lève.', 'Visiter', () => visit(b));
    buildShop(); buildList(); buildChips(); buildHerb(); draw();
    if (ficheId === 'proj:' + b) closeFiche();
  }
  function startProject(b) {
    if (!canStart(b)) return;
    const P = PROJ[b];
    if (P.cine) { startCine(); return; }
    G.seve -= P.cost[0]; G.rec -= P.cost[1]; G.proj = { b, p: 0 };
    SylveScene.startWorks(b);
    closeFiche();
    if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(b); }
    draw();
  }
  function stepProject(dt) {
    const nx = ORDER.find(b => !isOpen(b));
    if (!nx) return;
    if (G.proj && G.proj.b === nx) {
      G.proj.p = Math.min(1, G.proj.p + dt / PROJ[nx].dur);
      SylveScene.setWorks(nx, G.proj.p);
      if (G.proj.p >= 1) { G.proj = null; SylveScene.finishWorks(nx); reveal(nx); }
    } else if (projState(nx) === 'ready' && !G.seen.includes(nx)) {
      G.seen.push(nx);
      toast('Nouveau chantier : ' + PROJ[nx].t, PROJ[nx].cine ? 'Un événement hors de portée humaine.' : 'Réunis les ressources pour le lancer.', 'Voir', () => openProject(nx));
    }
  }
  $('goBtn').addEventListener('click', () => {
    const nx = ORDER.find(b => !isOpen(b)); if (!nx) return;
    if (projState(nx) === 'run') { if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(nx); } }
    else startProject(nx);
  });
  $('nxL').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) openProject(nx); });

  // ---------- cinématique de la montagne ----------
  const STORY = [
    "Ta parcelle est devenue un paysage vivant. Mais aucune pelleteuse ne fait naître une montagne : seul le temps géologique en est capable.",
    "Remontons le temps. Sous l'île, deux plaques de la croûte terrestre se rapprochent, de quelques millimètres à quelques centimètres par an.",
    "Elles finissent par se percuter. Les roches se plissent, se fracturent et se soulèvent.",
    "Le relief monte très lentement, sur des millions d'années. Les Alpes sont nées ainsi, de la rencontre entre les plaques africaine et eurasienne.",
    "Le gel, l'eau et le vent sculptent les pentes. Les sapins, la myrtille et les fleurs d'altitude s'installent.",
    "Aujourd'hui. La montagne veille sur ta parcelle et protège ses pentes."
  ];
  let cineTimer = null;
  function yearsAt(t) {
    if (t == null || t < 2.6 || t >= 21) return "Aujourd'hui";
    const k = (t - 2.6) / 18.4, y = 100 * Math.pow(1 - k, 1.6);
    return y >= 1 ? `il y a ${fr(Math.round(y))} million${Math.round(y) > 1 ? 's' : ''} d'années` : "il y a quelques centaines de milliers d'années";
  }
  function startCine() {
    if (document.body.classList.contains('cine')) return;
    closeFiche(); toggleList(false); bioPop(false); shopOpen(false); setView('parcelle');
    const go = () => {
      document.body.classList.add('cine'); $('story').classList.add('on');
      document.querySelectorAll('.hud,.dock,.shop,.where').forEach(el => { el.inert = true; });
      $('stTxt').textContent = STORY[0]; $('stYear').textContent = "Aujourd'hui";
      SylveScene.orogeny({ beat: i => { const el = $('stTxt'); el.classList.add('swap'); setTimeout(() => { el.textContent = STORY[i]; el.classList.remove('swap'); }, 250); }, done: endCine });
      clearInterval(cineTimer); cineTimer = setInterval(() => { $('stYear').textContent = yearsAt(SylveScene.oroTime()); }, 100);
      setTimeout(() => $('skip').focus(), 300);
    };
    if (SylveScene.current() !== 'ile') { visit('ile'); setTimeout(go, 1400); } else go();
  }
  function endCine() {
    clearInterval(cineTimer); $('stYear').textContent = "Aujourd'hui";
    document.querySelectorAll('.hud,.dock,.shop,.where').forEach(el => { el.inert = false; });
    setTimeout(() => { $('story').classList.remove('on'); document.body.classList.remove('cine'); }, 600);
    reveal('montagne');
  }
  $('skip').addEventListener('click', () => SylveScene.skipOrogeny());


  // ---------- rencontres (butin d'animaux) ----------
  // Raretés affichées au joueur : nom, probabilité, symbole, secondes de production offertes, bonus permanent à la 1re observation.
  const RAR = [['Commune', .70, '●', 30, .005], ['Peu commune', .22, '◆', 60, .01], ['Rare', .065, '★', 180, .02], ['Épique', .013, '⬢', 480, .04], ['Légendaire', .002, '✿', 1200, .08]];
  const RIDX = Object.fromEntries(RAR.map((x, i) => [x[0], i]));
  const PITY = 40;
  // Effet de chaque animal : milieux renforcés (b), multiplicateur (m), durée en secondes (d), Émerveillement offert, plants offerts.
  const ENC = {
    bourdon: { b: ['prairie'], m: 1.15, d: 300, txt: 'Prairie +15 % pendant 5 min' },
    grenouille: { b: ['mare'], m: 1.15, d: 300, txt: 'Mare +15 % pendant 5 min' },
    mesange: { b: ['bocage', 'foret'], m: 1.1, d: 300, txt: 'Haie et forêt +10 % pendant 5 min' },
    libellule: { b: ['mare'], m: 1.25, d: 600, txt: 'Mare +25 % pendant 10 min' },
    herisson: { b: ['friche', 'prairie'], m: 1.25, d: 600, txt: 'Friche et prairie +25 % pendant 10 min' },
    machaon: { b: ['prairie'], m: 1.4, d: 600, emerv: 600, txt: 'Prairie +40 % pendant 10 min et 10 min d’Émerveillement' },
    chevreuil: { seed: 5, txt: '5 jeunes pieds plantés dans chaque milieu, parmi les espèces les plus rares' }
  };
  function buffMap() { const m = {}; (G.enc.buffs || []).forEach(x => { if (x.until > G.time) x.b.forEach(b => { m[b] = (m[b] || 1) * x.m; }); }); return m; }
  const outingCost = () => Math.round(30 * Math.pow(1.25, G.enc.outings));
  function rollEnc() {
    const pool = r => D.animaux.filter(a => isOpen(a.biome) && RIDX[a.rarete] === r);
    if (!D.animaux.some(a => isOpen(a.biome))) return null;
    const lo = G.enc.pity >= PITY - 1 ? 2 : 0, tab = RAR.slice(lo), sum = tab.reduce((s, x) => s + x[1], 0);
    let x = Math.random() * sum, r = lo;
    for (let i = 0; i < tab.length; i++) { x -= tab[i][1]; if (x <= 0) { r = lo + i; break; } }
    let p = pool(r);
    while (!p.length && r > 0) { r--; p = pool(r); }
    if (!p.length) { r = 0; while (!p.length && r < RAR.length - 1) { r++; p = pool(r); } }
    if (!p.length) return null;
    G.enc.pity = r >= 2 ? 0 : G.enc.pity + 1;
    return { id: p[Math.floor(Math.random() * p.length)].id, r };
  }
  function encTick(dt) {
    if (document.hidden || G.enc.pending) return;
    G.enc.next -= dt;
    if (G.enc.next > 0) return;
    G.enc.next = 120 + Math.random() * 120;
    const e = rollEnc(); if (!e) return;
    G.enc.pending = e; drawEnc();
    const o = byId[e.id], R0 = RAR[e.r];
    $('encLive').textContent = `Rencontre ${R0[0].toLowerCase()} : ${o.nom}.`;
  }
  function observe() {
    const e = G.enc.pending; if (!e) return;
    G.enc.pending = null;
    const o = byId[e.id], R0 = RAR[e.r], fx = ENC[e.id] || {}, gain = rates().S * R0[3];
    G.seve += gain; G.total += gain;
    if (fx.b) G.enc.buffs = G.enc.buffs.filter(x => x.until > G.time).concat([{ b: fx.b, m: fx.m, until: G.time + fx.d * ((G.enc.seen[e.id] || 0) >= 5 ? 1.5 : 1) }]);
    if (fx.emerv) G.emerv += rates().C * fx.emerv;
    if (fx.seed) D.biomes.filter(b => isOpen(b.id)).forEach(b => {
      const ps = D.plantes.filter(p => p.biome === b.id).sort((x, y) => (counts[x.id] || 0) - (counts[y.id] || 0));
      if (ps[0]) for (let i = 0; i < fx.seed; i++) SylveScene.addPlant(ps[0].id);
    });
    const first = !G.enc.seen[e.id];
    G.enc.seen[e.id] = (G.enc.seen[e.id] || 0) + 1;
    if (first) G.enc.coll += R0[4];
    counts = SylveScene.counts();
    if (view === 'parcelle') SylveScene.focus(e.id);
    toast(`${R0[2]} ${o.nom}`, `+${big(gain)} sève · ${fx.txt || ''}${first ? ` · Nouvelle espèce : +${fr(R0[4] * 100, 1)} % de sève pour toujours` : ''}`, 'Fiche', () => openFiche(e.id));
    drawEnc(); draw();
  }
  function outing() {
    const c = outingCost();
    if (G.enc.pending || G.emerv < c) return;
    const e = rollEnc(); if (!e) return;
    G.emerv -= c; G.enc.outings++; G.enc.pending = e; drawEnc(); observe();
  }
  function drawEnc() {
    const b = $('encBtn'), e = G.enc.pending;
    if (e) { const R0 = RAR[e.r]; b.hidden = false; b.dataset.mode = 'obs'; b.className = 'encb r' + e.r; b.innerHTML = `<span aria-hidden="true">${R0[2]}</span> Observer : ${esc(byId[e.id].nom)}`; b.setAttribute('aria-label', `Observer ${byId[e.id].nom}, rencontre ${R0[0].toLowerCase()}`); return; }
    const c = outingCost(), any = D.animaux.some(a => isOpen(a.biome));
    if (any && G.emerv >= c) { b.hidden = false; b.dataset.mode = 'out'; b.className = 'encb'; b.textContent = `Sortie naturaliste · ${big(c)} Émerveillement`; b.removeAttribute('aria-label'); }
    else b.hidden = true;
  }
  let last = performance.now(), tick = 0;
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000 * speed; last = now;
    const r = rates(); G.seve += r.S * dt; G.total += r.S * dt; G.rec += r.A * dt; G.emerv += r.C * dt;
    G.time += dt; encTick(dt);
    stepProject(dt); draw();
    if (++tick % 2 === 0) { drawShop(); drawEnc(); }
  }, 250);

  // petites bulles de sève au-dessus des plantes
  setInterval(() => {
    if (RMq.matches || view !== 'parcelle' || document.hidden || $('trans').classList.contains('on')) return;
    const p = SylveScene.sample(counts); if (!p) return;
    const o = byId[p.id], f = document.createElement('div');
    f.className = 'pf'; f.textContent = '+' + num(yieldS(o) * 60); f.style.left = p.x + 'px'; f.style.top = p.y + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 1400);
  }, 420);

  // ---------- vues ----------
  let view = 'parcelle';
  const views = { herbier: $('vHerb'), arbre: $('vTree') };
  function setView(v) {
    if (v === view) return;
    view = v;
    document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.v === v));
    const tb = $('t-' + v).getBoundingClientRect();
    for (const k in views) { views[k].style.setProperty('--ox', (tb.left + tb.width / 2 - 12) + 'px'); views[k].classList.toggle('on', k === v); }
    if (v !== 'parcelle') { closeFiche(); toggleList(false); shopOpen(false); }
    if (v === 'herbier') { const here = SylveScene.current(); if (here !== 'ile') herbB = here; counts = SylveScene.counts(); buildHerb(); }
    SylveScene.setView(v);
  }
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => setView(t.dataset.v)));

  // ---------- scènes de biome ----------
  let busy = false;
  function visit(mode, focusId) {
    if (busy || mode === SylveScene.current()) { if (focusId) SylveScene.focus(focusId); return; }
    if (mode !== 'ile' && !isOpen(mode)) { openFiche(mode); return; }
    busy = true; setView('parcelle'); closeFiche(); toggleList(false);
    $('transN').textContent = mode === 'ile' ? 'La parcelle' : bName(mode);
    $('transP').textContent = mode === 'ile' ? 'Retour à vue d’ensemble' : byId[mode].signe;
    $('trans').classList.add('on');
    setTimeout(() => {
      SylveScene.enter(mode);
      const inB = mode !== 'ile';
      $('where').classList.toggle('on', inB); $('whereN').textContent = inB ? bName(mode) : '';
      buildShop(); buildChips();
      setTimeout(() => { $('trans').classList.remove('on'); busy = false; if (focusId) setTimeout(() => SylveScene.focus(focusId), 600); }, RMq.matches ? 50 : 350);
    }, RMq.matches ? 30 : 480);
  }
  $('back').addEventListener('click', () => visit('ile'));

  // ---------- herbier ----------
  let herbB = 'friche';
  const animIcon = c => `<svg width="40" height="40" viewBox="0 0 38 38" aria-hidden="true"><ellipse cx="19" cy="24" rx="8" ry="6" fill="${c}"/><circle cx="11" cy="14" r="3.4" fill="${c}"/><circle cx="19" cy="11" r="3.4" fill="${c}"/><circle cx="27" cy="14" r="3.4" fill="${c}"/></svg>`;
  const ACOL = { machaon: '#f6d34a', bourdon: '#f2c230', libellule: '#4fa9d6', grenouille: '#7dbe4a', herisson: '#b08a64', mesange: '#f2d34a', chevreuil: '#c98a5a' };
  function buildHerb() {
    const all = D.plantes.concat(D.animaux), seen = all.filter(o => isOpen(o.biome)).length;
    $('herbCount').textContent = `${seen} espèces découvertes sur ${all.length}. Rencontres : ${RAR.map(x => x[2] + ' ' + x[0].toLowerCase() + ' ' + fr(x[1] * 100, 1) + ' %').join(', ')}. Rare garanti dans ${PITY - G.enc.pity} rencontres au plus.`;
    $('herbTabs').innerHTML = D.biomes.map(b => `<button type="button" role="tab" data-hb="${b.id}" aria-selected="${b.id === herbB}" class="${isOpen(b.id) ? '' : 'fog'}">${esc(b.nom)}</button>`).join('');
    if (!isOpen(herbB)) {
      $('herbList').innerHTML = `<div class="fogc" style="max-width:520px"><b>${esc(bName(herbB))}</b>Ses espèces sont encore cachées par la brume. ${esc(lockTxt(herbB))}</div>`;
      return;
    }
    const items = D.plantes.filter(p => p.biome === herbB).concat(D.animaux.filter(a => a.biome === herbB));
    $('herbList').innerHTML = '<div class="hgrid">' + items.map((o, i) => {
      const an = byId[o.id].kind === 'animal';
      return `<div class="it pop" style="--i:${i}"><button class="ico" type="button" data-open="${o.id}" aria-label="Fiche : ${esc(o.nom)}">${an ? animIcon(ACOL[o.id] || '#d9c9a8') : icon(o.id)}</button>
        <button class="nm" type="button" data-open="${o.id}">${esc(o.nom)}</button>
        <span class="tag2">${an ? `${RAR[RIDX[o.rarete]][2]} ${esc(o.rarete)} · ${G.enc.seen[o.id] ? 'observé ×' + G.enc.seen[o.id] : 'jamais observé'}` : '× ' + (counts[o.id] || 0)}</span></div>`;
    }).join('') + '</div>';
  }
  $('herbTabs').addEventListener('click', e => { const b = e.target.closest('[data-hb]'); if (b) { herbB = b.dataset.hb; buildHerb(); } });
  $('herbList').addEventListener('click', e => { const c = e.target.closest('[data-open]'); if (c) openFiche(c.dataset.open, { focus: true }); });

  // ---------- arbre des savoirs ----------
  const TREE = [
    { k: 'S', nom: 'Soutien', a: -90, n: [['Humus vivant', 'lock', '+15 % de Sève produite par les plantes pionnières.'], ['Réseau mycorhizien', 'lock', 'Chaque espèce différente augmente les autres de 1 %.'], ['Dormance', 'lock', 'Les gains hors ligne sont plafonnés à 24 h au lieu de 8 h.'], ['Succession rapide', 'lock', 'Les biomes mûrissent 20 % plus vite.']] },
    { k: 'A', nom: 'Approvisionnement', a: 0, n: [['Récolte raisonnée', 'lock', "Récolter coûte 25 % d'Équilibre en moins."], ['Pépinière', 'lock', 'Les plantes coûtent 10 % de sève en moins.'], ["Pluie d'été", 'lock', 'La production est multipliée par 7 pendant 10 s, une fois par heure.'], ['Greniers', 'lock', 'Les Récoltes ne se perdent plus au Renouveau.']] },
    { k: 'R', nom: 'Régulation', a: 90, n: [['Auxiliaires', 'lock', 'Les animaux de ta parcelle éliminent 30 % de ravageurs en plus.'], ['Génie écologique', 'lock', 'Restaurer un biome dégradé coûte 2 fois moins de temps.'], ['Seuils retardés', 'lock', 'Les alertes de concentration arrivent 5 points plus tard.'], ['Résilience', 'lock', 'Les perturbations font 40 % de dégâts en moins.']] },
    { k: 'C', nom: 'Culturel', a: 180, n: [['Floraison', 'lock', 'Les rencontres sont 20 % plus fréquentes.'], ['Œil de naturaliste', 'lock', 'La rareté minimale garantie augmente.'], ['Carnet de terrain', 'lock', 'Chaque fiche lue rapporte de l’Émerveillement.'], ['Grand herbier', 'lock', 'Une série complète double son bonus.']] }
  ];
  const PIV = [['Agroforesterie', -45, 'Relie Soutien et Approvisionnement : les arbres fruitiers comptent dans les deux.'], ['Haies productives', 45, 'Relie Approvisionnement et Régulation : les haies donnent des Récoltes sans perte d’Équilibre.'], ['Mare pédagogique', 135, 'Relie Régulation et Culturel : la mare attire des rencontres rares.'], ['Sciences participatives', -135, 'Relie Culturel et Soutien : chaque espèce observée enrichit le sol.']];
  function buildTree() {
    const el = $('tree'), P = (a, d) => [50 + Math.cos(a * Math.PI / 180) * d, 50 + Math.sin(a * Math.PI / 180) * d];
    let svg = '<svg viewBox="0 0 100 100" aria-hidden="true">', nodes = '', i = 0;
    TREE.forEach(br => {
      const pts = [[50, 50]].concat(br.n.map((_, j) => P(br.a + (j % 2 ? 5 : -5) * (j > 0), 13 + j * 9.2)));
      svg += `<path d="M${pts.map(p => p.join(' ')).join(' L')}" stroke="${SV[br.k]}" style="--len:60;--i:${i}" vector-effect="non-scaling-stroke" pathLength="60"/>`;
      br.n.forEach((nd, j) => {
        const p = pts[j + 1];
        nodes += `<button class="node ${nd[1]}" type="button" style="left:${p[0]}%;top:${p[1]}%;color:${SV[br.k]};--i:${i++}" data-t="${esc(nd[0])}" data-d="${esc(nd[2])}" data-s="${nd[1]}" aria-label="${esc(nd[0])}, branche ${br.nom}, à venir"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${nd[1] === 'lock' ? 'M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3' : nd[1] === 'got' ? 'M6 12l4 4 8-9' : 'M12 6v12M6 12h12'}" fill="none" stroke="${nd[1] === 'got' ? '#1f3326' : 'currentColor'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
      });
      const lp = { '-90': [50, 3], '0': [86, 37], '90': [50, 97], '180': [14, 37] }[br.a];
      nodes += `<span class="blab" style="left:${lp[0]}%;top:${lp[1]}%;color:${SV[br.k]}">${br.nom}</span>`;
    });
    PIV.forEach(pv => { const p = P(pv[1], 25); nodes += `<button class="node piv lock" type="button" style="left:${p[0]}%;top:${p[1]}%;color:#f2b33d;--i:${i++}" data-t="${esc(pv[0])}" data-d="${esc(pv[2])}" data-s="lock" aria-label="Pivot ${esc(pv[0])}, verrouillé"></button>`; });
    svg += '</svg>';
    nodes += `<button class="node core got" type="button" style="left:50%;top:50%;--i:0" data-t="Germe" data-d="Le point de départ de l’arbre. Il est acquis dès la première partie." data-s="got" aria-label="Germe, acquis"><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20v-8M12 13c-4 0-7-3-7-7 4 0 7 3 7 7zM12 11c0-4 3-6 6-6 0 4-3 6-6 6z" fill="#1f3326"/></svg></button>`;
    el.innerHTML = svg + nodes;
    const info = n => { $('ninfo').innerHTML = `<b>${esc(n.dataset.t)}</b> <small style="color:var(--gold);font-weight:700">${n.dataset.t === 'Germe' ? 'Acquis' : 'À venir, avec le Renouveau'}</small><p>${esc(n.dataset.d)}</p>`; };
    ['mouseover', 'focusin', 'click'].forEach(ev => el.addEventListener(ev, e => { const n = e.target.closest('.node'); if (n) info(n); }));
  }

  // ---------- liste et biomes ----------
  const list = $('list');
  function buildList() {
    list.innerHTML = D.biomes.map(b => isOpen(b.id)
      ? `<h3>${esc(b.nom)}</h3><button type="button" data-open="${b.id}">Le milieu</button>` + D.plantes.filter(p => p.biome === b.id).concat(D.animaux.filter(a => a.biome === b.id)).map(o => `<button type="button" data-open="${o.id}">${esc(o.nom)} <i>· ${esc(o.latin)}</i></button>`).join('')
      : `<h3>${esc(b.nom)}</h3><button type="button" data-open="${b.id}">Dans la brume <i>· voir ce qu'il faut pour la dissiper</i></button>`).join('');
  }
  function toggleList(on) {
    on = on == null ? !list.classList.contains('on') : on;
    list.classList.toggle('on', on); $('allBtn').setAttribute('aria-expanded', on);
    if (on) { const b = list.querySelector('button'); if (b) b.focus(); }
  }
  $('allBtn').addEventListener('click', () => { if (view !== 'parcelle') setView('parcelle'); bioPop(false); toggleList(); });
  list.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    const o = byId[b.dataset.open], bio = o.kind === 'biome' ? o.id : o.biome, here = SylveScene.current();
    toggleList(false);
    if (here !== 'ile' && here !== bio) { visit(isOpen(bio) && o.kind !== 'biome' ? bio : 'ile', o.kind === 'biome' ? null : o.id); setTimeout(() => openFiche(o.id), 900); return; }
    if (o.kind === 'biome') SylveScene.flyToBiome(o.id); else SylveScene.focus(o.id);
    openFiche(o.id);
  });
  function bioPop(on) { const p = $('biomes'); on = on == null ? !p.classList.contains('on') : on; p.classList.toggle('on', on); $('bioBtn').setAttribute('aria-expanded', on); if (on) { const b = p.querySelector('button'); if (b) b.focus(); } }
  $('bioBtn').addEventListener('click', () => { toggleList(false); bioPop(); });
  $('scene').addEventListener('pointerdown', () => { if ($('biomes').classList.contains('on')) bioPop(false); });
  function buildChips() {
    $('biomes').innerHTML = D.biomes.map(b => `<button type="button" data-b="${b.id}" ${isOpen(b.id) ? '' : 'style="opacity:.6" aria-label="' + esc(b.nom) + ', dans la brume"'}><span style="background:${isOpen(b.id) ? BCOL[b.id] : 'transparent'};${isOpen(b.id) ? '' : 'border:2px dashed #d9c9a8'}"></span>${esc(b.nom)}</button>`).join('');
  }
  $('biomes').addEventListener('click', e => {
    const c = e.target.closest('[data-b]'); if (!c) return;
    bioPop(false);
    const b = c.dataset.b, here = SylveScene.current();
    if (here !== 'ile') { if (isOpen(b)) visit(b); else { visit('ile'); setTimeout(() => { SylveScene.flyToBiome(b); openFiche(b); }, 900); } return; }
    setView('parcelle'); SylveScene.flyToBiome(b); openFiche(b);
  });
  $('homeBtn').addEventListener('click', () => { setView('parcelle'); if (SylveScene.current() !== 'ile') visit('ile'); else SylveScene.home(); closeFiche(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('cine')) { SylveScene.skipOrogeny(); return; }
    if (acct.classList.contains('on')) { acctOpen(false); return; }
    if ($('biomes').classList.contains('on')) { bioPop(false); $('bioBtn').focus(); }
    else if (list.classList.contains('on')) { toggleList(false); $('allBtn').focus(); }
    else if (fiche.classList.contains('on')) { closeFiche(); if (ficheFrom && document.contains(ficheFrom)) ficheFrom.focus(); }
    else if (shop.classList.contains('on')) { shopOpen(false); $('shopBtn').focus(); }
    else if (view !== 'parcelle') setView('parcelle');
    else if (SylveScene.current() !== 'ile') visit('ile');
  });

  // hauteur réelle du HUD, pour placer les panneaux juste dessous
  if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hud-h', Math.round(document.querySelector('.hud').getBoundingClientRect().bottom) + 'px')).observe(document.querySelector('.hud'));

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

  // ---------- sauvegarde locale ----------
  const SAVE_KEY = 'sylve-save-v1';
  const snapshot = () => ({ v: 2, t: Date.now(), seve: G.seve, rec: G.rec, emerv: G.emerv, total: G.total, bought: G.bought, unl: G.unl, proj: G.proj, seen: G.seen, time: G.time, enc: G.enc, fast: !!G.fast });
  let lastSave = null;
  let noSave = false; // posé juste avant un rechargement voulu, pour qu'aucune sauvegarde n'écrase l'état choisi
  function saveLocal() { if (noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); lastSave = new Date(); } catch (e) { /* stockage indisponible : la partie continue */ } }
  function loadLocal() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && typeof s.seve === 'number' ? s : null; } catch (e) { return null; } }
  setInterval(saveLocal, 10000);
  addEventListener('visibilitychange', () => { if (document.hidden) saveLocal(); });
  addEventListener('pagehide', saveLocal);

  // ---------- compte (Supabase, facultatif) ----------
  const Cloud = window.SylveCloud || { enabled: false, init: async () => false };
  const acct = $('acct');
  let cloudOn = false, eraseArm = false, acctMsg = '';
  const discovered = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome)).length;
  function acctOpen(on) { on = on == null ? !acct.classList.contains('on') : on; acct.classList.toggle('on', on); $('acctBtn').setAttribute('aria-expanded', on); if (on) { renderAcct(); toggleList(false); bioPop(false); shopOpen(false); closeFiche(); } }
  $('acctBtn').addEventListener('click', () => acctOpen());
  async function renderAcct() {
    const u = cloudOn && Cloud.user();
    let h = '<h3>Compte</h3>';
    if (!cloudOn) h += `<p class="note">${Cloud.enabled ? 'Connexion indisponible pour le moment.' : 'Les comptes ne sont pas disponibles sur cette version.'} Ta partie est gardée sur cet appareil.</p>`;
    else if (!u) h += `<form id="acctForm"><label for="acctEmail">Ton adresse e-mail</label><input id="acctEmail" type="email" autocomplete="email" required placeholder="toi@exemple.fr"><button class="go" type="submit">Recevoir un lien de connexion</button></form>
      <button class="go alt" type="button" data-prov="github">Continuer avec GitHub</button>`;
    else {
      const p = await Cloud.profile().catch(() => null);
      h += `<p>Connecté${p ? ' : <b>' + esc(p.pseudo) + '</b>' : ''}<br><small>${esc(u.email || '')}</small></p>
        <button class="go" type="button" data-act="sync">Synchroniser maintenant</button><button class="go alt" type="button" data-act="out">Se déconnecter</button>
        <h3>Classement</h3><ol class="lb" id="lb"><li>Chargement…</li></ol>`;
    }
    if (acctMsg) h += `<p class="note" role="status">${esc(acctMsg)}</p>`;
    h += `<p class="note">${lastSave ? 'Partie enregistrée sur cet appareil à ' + lastSave.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.' : 'La partie s’enregistre toutes les 10 secondes sur cet appareil.'}</p>
      <button class="go danger" type="button" data-act="erase">${eraseArm ? 'Confirmer : tout effacer' : 'Effacer ma partie'}</button>`;
    acct.innerHTML = h;
    if (u) Cloud.leaderboard(10).then(rows => { const el = $('lb'); if (el) el.innerHTML = rows.length ? rows.map(r => `<li><span>${esc(r.pseudo)}</span><b>${big(r.total)}</b></li>`).join('') : '<li>Aucun score pour l’instant.</li>'; }).catch(() => { const el = $('lb'); if (el) el.textContent = 'Classement indisponible.'; });
  }
  acct.addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('acctEmail').value.trim(); if (!email) return;
    try { await Cloud.loginEmail(email); acctMsg = 'Lien envoyé : ouvre ton e-mail pour te connecter.'; } catch (err) { acctMsg = 'Envoi impossible : ' + err.message; }
    renderAcct();
  });
  acct.addEventListener('click', async e => {
    const p = e.target.closest('[data-prov]'), b = e.target.closest('[data-act]');
    if (p) { try { await Cloud.loginProvider(p.dataset.prov); } catch (err) { acctMsg = err.message; renderAcct(); } return; }
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'sync') { await pushCloud(); acctMsg = 'Partie synchronisée.'; renderAcct(); }
    if (act === 'out') { await Cloud.logout(); acctMsg = ''; renderAcct(); }
    if (act === 'erase') {
      if (!eraseArm) { eraseArm = true; renderAcct(); setTimeout(() => { eraseArm = false; if (acct.classList.contains('on')) renderAcct(); }, 5000); return; }
      try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* rien */ }
      if (cloudOn && Cloud.user()) await Cloud.eraseMyData().catch(() => {});
      noSave = true; location.reload();
    }
  });
  async function pushCloud() {
    if (!cloudOn || !Cloud.user()) return;
    try { await Cloud.save(snapshot()); if (!G.fast) await Cloud.submitScore(G.total, unlocked.size, discovered()); } catch (e) { console.warn(e); }
  }
  async function pullCloud() {
    try {
      const r = await Cloud.load();
      if (r && r.state && (r.state.total || 0) > G.total + 1) { noSave = true; localStorage.setItem(SAVE_KEY, JSON.stringify(r.state)); location.reload(); return; }
    } catch (e) { console.warn(e); }
    pushCloud();
  }
  async function cloudInit() {
    cloudOn = await Cloud.init();
    if (!cloudOn) return;
    Cloud.onChange(u => { if (acct.classList.contains('on')) renderAcct(); if (u) pullCloud(); });
    if (Cloud.user()) pullCloud();
    setInterval(pushCloud, 60000);
  }

  // Remplaçant de SylveScene quand la 3D est indisponible : mêmes méthodes, sans affichage.
  function flatScene() {
    const c = Object.assign({}, window.SYLVE_ECO.START); let mode = 'ile', oro = null;
    const noop = () => {};
    return {
      counts: () => Object.assign({}, c), current: () => mode, enter(m) { mode = m; },
      addPlant(id) { c[id] = (c[id] || 0) + 1; return true; },
      unlock: noop, flyToBiome: noop, home: noop, setView: noop, clearSel: noop, setNight: noop, setInset: noop, highlight: noop,
      startWorks: noop, setWorks: noop, finishWorks: noop, focus: () => true, sample: () => null,
      oroTime: () => oro ? (performance.now() - oro.t0) / 1000 : null,
      orogeny(cbs) {
        oro = { t0: performance.now(), cbs };
        [0, 2.6, 8, 12.5, 17, 21].forEach((t, i) => setTimeout(() => { if (oro && cbs.beat) cbs.beat(i); }, t * 1000));
        oro.end = setTimeout(() => this.skipOrogeny(), 25000);
        return true;
      },
      skipOrogeny() { if (!oro) return; const cbs = oro.cbs; clearTimeout(oro.end); oro = null; if (cbs.done) cbs.done(); }
    };
  }

  // ---------- démarrage ----------
  function start(saved) {
    if (!saved || typeof saved.seve !== 'number') saved = loadLocal();
    if (saved && typeof saved.seve === 'number') G = Object.assign(G, saved, { bought: saved.bought || {}, unl: saved.unl || ['friche'], seen: saved.seen || [], time: saved.time || 0, enc: Object.assign(newEnc(), saved.enc || {}) });
    G.unl.forEach(b => unlocked.add(b));
    if (innerWidth > 1100) shopOpen(true);
    let flat = !window.THREE || !THREE.OrbitControls;
    if (!flat) {
      try { SylveScene.init($('scene'), { hover: onHover, pick: h => { toggleList(false); openFiche(h.id); } }, [...unlocked]); }
      catch (err) { console.error(err); flat = true; }
    }
    // Sans 3D (WebGL absent ou bibliothèque non chargée), le jeu reste entièrement jouable.
    if (flat) { window.SylveScene = flatScene(); document.body.classList.add('flat'); }
    for (const id in G.bought) for (let i = 0; i < G.bought[id]; i++) SylveScene.addPlant(id);
    if (G.proj) SylveScene.startWorks(G.proj.b);
    counts = SylveScene.counts();
    applyTheme(); buildHerb(); buildTree(); buildList(); buildChips(); buildShop(); draw(); drawEnc();
    $('encBtn').addEventListener('click', () => { $('encBtn').dataset.mode === 'obs' ? observe() : outing(); });
    setTimeout(() => $('load').classList.add('off'), 250);
    if (flat) setTimeout(() => toast('Mode sans 3D', "Ton navigateur n'affiche pas la 3D : la pépinière, les chantiers, l'herbier et la liste restent jouables.", 'Compris', null), 900);
    cloudInit();
    if (hot) hot.snapshot(snapshot);
  }
  hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});
}
