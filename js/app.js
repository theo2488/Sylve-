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
  const { TIER, PROJ, yieldS, baseCost, level, nextMile, MILES, AF, CAP, HUMUS_BONUS, RENEW_AT, humusFor, cover, DOM, SEASONS, SEASON_T, seasonAt, GOALS, goalSet, goalHumus, TREE_IDS, PIVOT_IDS, terreauCost, TERREAU, NODE_COST, PIVOT_COST, SKILL, OFFLINE, PEST, MODES, TIP, DEATH_EVERY } = window.SYLVE_ECO;
  const has = id => G.nodes.includes(id);
  // prix et pénalité, une fois appliqués les savoirs acquis
  const costOf = (o, k) => Math.ceil(window.SYLVE_ECO.costOf(o, k) * (has('pepiniere') ? SKILL.pepiniere : 1));
  const penalty = q => window.SYLVE_ECO.penalty(q - (has('seuils') ? SKILL.seuils : 0));
  // force d'un palier et rendement des pieds présents au départ, que deux savoirs améliorent
  const msNow = () => has('resilience') ? SKILL.palier : window.SYLVE_ECO.MS;
  const effCount = (owned, b) => window.SYLVE_ECO.effCount(owned, b, has('seuils') ? SKILL.sauvages : 0, msNow());
  const projCost = b => PROJ[b].cost.map(c => Math.round(c * (has('succession') ? SKILL.chantiers : 1) * (saison().proj || 1)));
  const saison = () => seasonAt(G.time);
  const HV = new Set(['friche', 'prairie', 'mare']), LIS = new Set(['bocage', 'foret', 'ripisylve']);
  const WOODY = new Set(window.SYLVE_ECO.WOODY);
  const UNLOCK = {}; for (const b in PROJ) UNLOCK[b] = PROJ[b].reveal;
  const ORDER = D.biomes.map(b => b.id);
  const costN = (o, n) => { let c = 0; for (let i = 0; i < n; i++) c += costOf(o, (G.bought[o.id] || 0) + i); return c; };

  const hot = window.claude && window.claude.hot;
  // total : sève récoltée pendant ce cycle ; life : pendant les cycles précédents (le classement additionne les deux).
  const fresh = () => ({ seve: 0, rec: 0, emerv: 0, total: 0, bought: {}, unl: ['friche'], proj: null, seen: [], time: 0, enc: null,
    life: 0, humus: 0, humusAll: 0, terreau: 0, gifts: {}, obj: { s: 0, done: [], obs: 0, sorties: 0 }, nodes: [], runs: 0, pest: null, pestT: 0, rainT: 0, read: [], uid: null, fast: false,
    mode: 'equilibre', tipT: 0, tipA: 0, deg: {} });
  const mode = () => MODES[G.mode] || MODES.equilibre;
  let G = fresh();
  const newEnc = () => ({ next: 150, pending: null, pity: 0, seen: {}, buffs: [], outings: 0, coll: 0 });
  G.enc = newEnc();
  let counts = {}, unlocked = new Set(['friche']), speed = 1, qty = 1;
  const isOpen = b => unlocked.has(b);
  const objs = () => D.plantes.concat(D.animaux).filter(o => isOpen(o.biome));

  function health() {
    let n = 0, d = 0, max = 0, maxId = null;
    const ps = D.plantes.filter(p => isOpen(p.biome));
    // part de chaque espèce dans le couvert de son milieu (share) ; la diversité, elle, se mesure sur toute la parcelle
    const share = {}, nb = {};
    for (const p of ps) { const c = (counts[p.id] || 0) * cover(p.id); n += c; nb[p.biome] = (nb[p.biome] || 0) + c; }
    for (const p of ps) { const c = (counts[p.id] || 0) * cover(p.id), g = c / (n || 1), q = c / (nb[p.biome] || 1); share[p.id] = q; d += g * g; if (q > max) { max = q; maxId = p.id; } }
    const eff = d ? 1 / d : 0;
    const stage = max > DOM[2] ? ['Diversité dégradée', '#ff7a5c'] : max > DOM[1] ? ['Diversité sous stress', '#f5a94a'] : max > DOM[0] ? ['Diversité à surveiller', '#f2d34a'] : ['Diversité bonne', '#8fd05a'];
    return { eff, max, maxId, share, stage, pct: Math.round(Math.min(1, eff / 24) * 100), mult: 1 + Math.min(eff, 30) / 60 * (has('genie') ? SKILL.diversite : 1) };
  }
  function rates() {
    const h = health(), bm = buffMap();
    let s = 0, a = 0, c = 0, r = 0, n = 0, kinds = 0;
    for (const o of objs()) {
      const plant = byId[o.id].kind === 'plante', raw = counts[o.id] || 0, t = TIER[o.biome];
      const k = plant ? effCount(raw, G.bought[o.id] || 0) : raw, pen = plant ? penalty(h.share[o.id] || 0) : 1;
      const pest = G.pest && G.pest.id === o.id ? 1 - PEST.hit * (has('resilience') ? SKILL.resilience : 1) : 1;
      const hv = (has('humus_vivant') && HV.has(o.biome) ? SKILL.humus_vivant : 1) * (has('haies') && LIS.has(o.biome) ? SKILL.lisieres : 1);
      const agro = has('agroforesterie') && WOODY.has(o.id) ? SKILL.agroforesterie : 1;
      if (plant && raw > 0) kinds++;
      const dg = G.deg[o.biome] ? TIP.hit : 1;
      s += k * yieldS(o) * pen * pest * hv * dg * (bm[o.biome] || 1); a += k * o.A * t / 60 * AF * pen * pest * agro * dg; c += k * o.C * t / 60 * .3; r += raw * o.R; n += raw;
    }
    const coll = G.enc.coll * (has('grand_herbier') ? SKILL.grand_herbier : 1);
    const sci = has('sciences') ? SKILL.sciences * Object.keys(G.enc.seen).length : 0;
    const myco = has('mycorhize') ? SKILL.mycorhize * kinds : 0;
    const R = n ? Math.min(100, r / n * 20 * (1 - Math.max(0, h.max - DOM[0]))) : 0;
    const stab = has('auxiliaires') ? SKILL.stabilite * R : 0;
    const perm = (1 + coll + sci + myco + stab + G.terreau * TERREAU) * (1 + G.humusAll * HUMUS_BONUS);
    return { S: s * h.mult * perm, A: a * h.mult * (has('recolte') ? SKILL.recolte : 1) * (saison().rec || 1), C: c * h.mult * (saison().emerv || 1) * (has('carnet') ? SKILL.emerveillement : 1), R, h, perm };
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
    if (st === 'run') act = `<div class="bar" style="margin-top:.75rem"><i style="width:${G.proj.p * 100}%;background:linear-gradient(90deg,#8fd05a,#c6e06a)"></i></div><p class="note">Travaux en cours : ${fr(G.proj.p * 100)} %</p>`;
    else if (st === 'hidden') act = `<p class="note">Ce chantier se débloque à ${big(P.reveal)} sève récoltée (${big(G.total)} pour l'instant).</p>`;
    else if (st === 'ready') act = `<button class="go" type="button" data-start="${b}" ${canStart(b) ? '' : 'disabled style="opacity:.5;cursor:not-allowed"'}>${P.cine ? 'Remonter le temps' : 'Lancer les travaux'}</button>`;
    else if (st === 'wait') act = `<p class="note">Termine d'abord le chantier précédent.</p>`;
    return `<h2 id="fN">${esc(P.t)}</h2><p class="latin">Pour révéler : ${esc(bName(b))}</p>
      <div class="sec"><h3>${P.cine ? 'Ce qui se passe' : 'Ce que tu fais'}</h3><p>${esc(P.what)}</p></div>
      <div class="sec"><h3>Pourquoi</h3><p>${esc(P.why)}</p></div>
      ${P.cine ? '' : `<div class="sec"><h3>Coût</h3><div class="gain"><div>Sève<b style="color:${SV.S}">${big(projCost(b)[0])}</b></div><div>Récoltes<b style="color:${SV.A}">${big(projCost(b)[1])}</b></div></div><p class="note">Durée des travaux : ${fr(projDur(b))} s.</p></div>`}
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
      if (has('carnet') && !G.read.includes(id)) { G.read.push(id); const g = rates().C * SKILL.carnet; G.emerv += g; announce(`Carnet de terrain : +${big(g)} Émerveillement.`); }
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
          ${pen < 1 ? `<p class="note warn">Cette espèce domine son milieu : son rendement est réduit (×${fr(pen, 2)}).</p>` : ''}
          ${o.kind === 'animal' ? `<p class="note">Quand tu l’observes : ${esc(ENC[id].txt)}.</p>` : ''}</div>`;
      } else {
        const pl = D.plantes.filter(p => p.biome === id), an = D.animaux.filter(a => a.biome === id);
        body += `<div class="sec"><h3>Service signature</h3><p>${esc(o.signe)}</p></div>
          <div class="sec"><h3>Perturbation qu'il amortit</h3><p>${esc(o.contre)}</p></div>
          <div class="sec"><h3>Espèces de ce milieu</h3><div class="tags">${pl.concat(an).map(p => `<button class="tag" type="button" data-open="${p.id}">${esc(p.nom)}</button>`).join('')}</div></div>`;
      }
      body += `<div class="sec"><h3>Écologie</h3><p>${esc(o.eco)}</p></div>`;
      if (o.kind === 'plante') {
        // rôle tiré du profil, tel que le calcule l'économie : rien d'annoncé qui ne soit codé
        const best = ['S', 'A', 'R', 'C'].reduce((m, q) => o[q] > o[m] ? q : m, 'S');
        const what = { S: 'beaucoup de sève', A: 'des récoltes, utiles aux chantiers', R: 'de la stabilité, qui freine les ravageurs', C: 'de l’Émerveillement, qui paie les sorties naturalistes' }[best];
        body += `<div class="sec"><h3>Rôle dans le jeu</h3><p>Son point fort (${SN[best]}) : elle apporte ${what}.</p></div>`;
        body += `<div class="sec"><h3>Sensible à</h3><p class="warn">${esc(pestName(id))}, si l’espèce dépasse la moitié du couvert de son milieu (un arbre compte pour quatre herbacées).</p></div>`;
      }
      const rf = D.ref && D.ref[id];
      if (rf) body += `<details class="sec nat"><summary>Fiche naturaliste et sources</summary>
        <dl><dt>Nom scientifique</dt><dd><i>${esc(rf[3])}</i></dd><dt>Famille</dt><dd>${esc(rf[2])}</dd>
        <dt>Protection, répartition, habitats</dt><dd>Voir la fiche de l’INPN, tenue à jour par le Muséum national d’Histoire naturelle.</dd></dl>
        <p class="srcs">Sources : <a href="https://inpn.mnhn.fr/espece/cd_nom/${rf[0]}" target="_blank" rel="noopener">INPN, fiche ${rf[0]}</a> · <a href="https://www.gbif.org/species/${rf[1]}" target="_blank" rel="noopener">GBIF</a> · nomenclature TAXREF (MNHN et OFB).</p></details>`;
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
  // la caméra se décale de la largeur réelle du panneau latéral ouvert (elle suit l'échelle de l'interface)
  function inset() {
    const open = innerWidth > 900 && [fiche, shop].find(el => el.classList.contains('on'));
    if (window.SylveScene) SylveScene.setInset(open ? open.offsetWidth + 20 : 0); // absente tant que le mode sans 3D n'est pas installé
  }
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
      btn.style.setProperty('--p', Math.min(100, G.seve / c * 100) + '%');
      el.classList.toggle('can', can);
      const b0 = G.bought[o.id] || 0, nm = nextMile(b0), lv = el.querySelector('[data-k=lv]');
      lv.textContent = b0 >= CAP ? 'Plus de place' : nm ? `×${fr(msNow(), 1)} dans ${nm - b0} achat${nm - b0 > 1 ? 's' : ''}` : `Palier max · ×${fr(Math.pow(msNow(), MILES.length), 1)}`;
      lv.style.setProperty('--m', nm ? Math.round((b0 - (MILES[MILES.indexOf(nm) - 1] || 0)) / (nm - (MILES[MILES.indexOf(nm) - 1] || 0)) * 100) + '%' : '100%');
      if (b0 >= CAP) { btn.disabled = true; }
      const dom = el.querySelector('[data-k=dom]'); dom.hidden = q <= DOM[0];
      dom.title = q > DOM[0] ? `Cette espèce domine son milieu (${fr(q * 100)} %) : son rendement baisse.` : '';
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
      floatAt(b, lv > was ? `Palier ${lv} : ${o.nom} ×${fr(Math.pow(msNow(), lv), 1)}` : '+' + got + ' ' + o.nom);
      if (lv > was) scene3('vague', o.id, lv);
      if (lv > was) SylveScene.highlight(o.id, true), setTimeout(() => SylveScene.highlight(o.id, false), 1500);
      announceBuy(o, got); draw(); drawShop(); tutoTick();
    }
  });
  $('shopList').addEventListener('mouseover', e => { const it = e.target.closest('.it'); if (it) SylveScene.highlight(it.dataset.id, true); });
  $('shopList').addEventListener('mouseout', e => { const it = e.target.closest('.it'); if (it && !it.contains(e.relatedTarget)) SylveScene.highlight(it.dataset.id, false); });
  function floatAt(el, txt) {
    const r = el.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'float'; f.style.fontSize = '1rem'; f.textContent = txt; f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = r.top + 'px';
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
    if (!nx) { // tous les milieux sont là : la carte suit l'objectif le plus avancé
      const L = goals().filter(g => !g.ok).sort((a, b) => b.v / b.n - a.v / a.n)[0];
      $('ready').hidden = true; gb.hidden = true;
      if (L) { $('nxL').textContent = 'Objectif : ' + L.t; $('nxB').style.width = Math.min(100, L.v / L.n * 100) + '%'; $('nxT').textContent = fr(L.v) + ' / ' + fr(L.n); }
      return; }
    const P = PROJ[nx], pc = projCost(nx), st = projState(nx);
    gb.hidden = st === 'hidden';
    if (st === 'run') { $('nxL').textContent = 'Travaux : ' + P.t; $('nxB').style.width = G.proj.p * 100 + '%'; $('nxT').textContent = fr(G.proj.p * 100) + ' %'; gb.textContent = 'Voir'; gb.disabled = false; }
    else if (st === 'hidden') { $('nxL').textContent = 'Prochain : ' + bName(nx); $('nxB').style.width = Math.min(100, G.total / P.reveal * 100) + '%'; $('nxT').textContent = big(G.total) + ' / ' + big(P.reveal) + ' sève'; }
    else {
      $('nxL').textContent = P.t;
      const k = P.cine ? 1 : Math.min(G.seve / Math.max(1, pc[0]), pc[1] ? G.rec / pc[1] : 1);
      $('nxB').style.width = Math.min(100, k * 100) + '%';
      $('nxT').textContent = P.cine ? 'Prêt' : big(pc[0]) + ' sève' + (pc[1] ? ' · ' + big(pc[1]) + ' récoltes' : '');
      gb.textContent = P.cine ? 'Remonter le temps' : 'Lancer'; gb.disabled = !canStart(nx);
    }
    const rd = $('ready'), ok = st === 'ready' && canStart(nx) && view === 'parcelle';
    if (rd.hidden === ok) { rd.hidden = !ok; if (ok) { rd.textContent = (P.cine ? 'Remonter le temps' : 'Lancer : ' + P.t); announce('Chantier prêt : ' + P.t + '.'); } }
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
  const projDur = b => PROJ[b].dur * (has('succession') ? SKILL.succession : 1);
  const canStart = b => projState(b) === 'ready' && G.seve >= projCost(b)[0] && G.rec >= projCost(b)[1];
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
    const pc = projCost(b); G.seve -= pc[0]; G.rec -= pc[1]; G.proj = { b, p: 0 };
    SylveScene.startWorks(b);
    closeFiche();
    if (SylveScene.current() !== 'ile') visit('ile'); else { setView('parcelle'); SylveScene.flyToBiome(b); }
    draw();
  }
  function stepProject(dt) {
    const nx = ORDER.find(b => !isOpen(b));
    if (!nx) return;
    if (G.proj && G.proj.b === nx) {
      G.proj.p = Math.min(1, G.proj.p + dt / projDur(nx));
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
  $('ready').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) startProject(nx); });
  $('nxL').addEventListener('click', () => { const nx = ORDER.find(b => !isOpen(b)); if (nx) openProject(nx); else setView('arbre'); });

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
  const { RAR, ENC } = window.SYLVE_ECO;
  const RIDX = Object.fromEntries(RAR.map((x, i) => [x[0], i]));
  const pityMax = () => has('oeil') ? SKILL.oeil : 40;
  // Effet de chaque animal : milieux renforcés (b), multiplicateur (m), durée en secondes (d), Émerveillement offert, plants offerts.
  function buffMap() { const m = {}; (G.enc.buffs || []).forEach(x => { if (x.until > G.time) x.b.forEach(b => { m[b] = (m[b] || 1) * x.m; }); }); return m; }
  const outingCost = () => Math.round(30 * Math.pow(has('carnet') ? SKILL.sortie : 1.25, G.enc.outings));
  function rollEnc() {
    const pool = r => D.animaux.filter(a => isOpen(a.biome) && RIDX[a.rarete] === r);
    if (!D.animaux.some(a => isOpen(a.biome))) return null;
    const lo = G.enc.pity >= pityMax() - 1 ? 2 : 0, w = i => RAR[i][1] * (has('mare_peda') && i >= 2 ? 2 : 1);
    let sum = 0; for (let i = lo; i < RAR.length; i++) sum += w(i);
    let x = Math.random() * sum, r = lo;
    for (let i = lo; i < RAR.length; i++) { x -= w(i); if (x <= 0) { r = i; break; } }
    let p = pool(r);
    while (!p.length && r > 0) { r--; p = pool(r); }
    if (!p.length) { r = 0; while (!p.length && r < RAR.length - 1) { r++; p = pool(r); } }
    if (!p.length) return null;
    const neuves = p.filter(a => !G.enc.seen[a.id]); if (neuves.length && Math.random() < .5) p = neuves; // une espèce jamais vue passe une fois sur deux devant les autres
    G.enc.pity = r >= 2 ? 0 : G.enc.pity + 1;
    return { id: p[Math.floor(Math.random() * p.length)].id, r };
  }
  function encTick(dt) {
    if (document.hidden || G.enc.pending) return;
    G.enc.next -= dt;
    if (G.enc.next > 0) return;
    G.enc.next = (120 + Math.random() * 120) * (has('floraison') ? SKILL.floraison : 1) * (saison().enc || 1);
    const e = rollEnc(); if (!e) return;
    G.enc.pending = e; drawEnc();
    const o = byId[e.id], R0 = RAR[e.r];
    $('encLive').textContent = `Rencontre ${R0[0].toLowerCase()} : ${o.nom}.`;
  }
  function observe() {
    const e = G.enc.pending; if (!e) return;
    G.enc.pending = null; G.obj.obs++;
    const o = byId[e.id], R0 = RAR[e.r], fx = ENC[e.id] || {}, gain = rates().S * R0[3];
    G.seve += gain; G.total += gain;
    if (fx.b) G.enc.buffs = G.enc.buffs.filter(x => x.until > G.time).concat([{ b: fx.b, m: fx.m, until: G.time + fx.d * ((G.enc.seen[e.id] || 0) >= 5 ? 1.5 : 1) * (has('oeil') ? SKILL.bonusDuree : 1) }]);
    if (fx.emerv) G.emerv += rates().C * fx.emerv;
    if (fx.seed) D.biomes.filter(b => isOpen(b.id)).forEach(b => {
      const ps = D.plantes.filter(p => p.biome === b.id).sort((x, y) => (counts[x.id] || 0) - (counts[y.id] || 0));
      if (ps[0]) for (let i = 0; i < fx.seed; i++) if (SylveScene.addPlant(ps[0].id)) G.gifts[ps[0].id] = (G.gifts[ps[0].id] || 0) + 1;
    });
    const first = !G.enc.seen[e.id];
    G.enc.seen[e.id] = (G.enc.seen[e.id] || 0) + 1;
    if (first) G.enc.coll += R0[4];
    counts = SylveScene.counts();
    if (view === 'parcelle') { SylveScene.focus(e.id); scene3('halo', e.id, e.r); }
    toast(`${R0[2]} ${o.nom}`, `+${big(gain)} sève · ${fx.txt || ''}${first ? ` · Nouvelle espèce : +${fr(R0[4] * 100 * (has('grand_herbier') ? SKILL.grand_herbier : 1), 1)} % de sève pour toujours` : ''}`, 'Fiche', () => openFiche(e.id));
    drawEnc(); draw();
  }
  function outing() {
    const c = outingCost();
    if (G.enc.pending || G.emerv < c) return;
    const e = rollEnc(); if (!e) return;
    G.emerv -= c; G.enc.outings++; G.obj.sorties++; G.enc.pending = e; drawEnc(); observe();
  }
  function drawEnc() {
    const b = $('encBtn'), e = G.enc.pending;
    if (e) { const R0 = RAR[e.r]; b.hidden = false; b.dataset.mode = 'obs'; b.className = 'encb r' + e.r; b.innerHTML = `<span aria-hidden="true">${R0[2]}</span> Observer : ${esc(byId[e.id].nom)}`; b.setAttribute('aria-label', `Observer ${byId[e.id].nom}, rencontre ${R0[0].toLowerCase()}`); return; }
    const c = outingCost(), any = D.animaux.some(a => isOpen(a.biome));
    if (any && G.emerv >= c) { b.hidden = false; b.dataset.mode = 'out'; b.className = 'encb'; b.textContent = `Sortie naturaliste · ${big(c)} Émerveillement`; b.removeAttribute('aria-label'); }
    else b.hidden = true;
  }
  // ---------- annonces pour lecteur d'écran (états seulement, jamais les compteurs) ----------
  function announce(t) { const el = $('live'); el.textContent = ''; setTimeout(() => { el.textContent = t; }, 60); }
  let buyMsg = null;
  function announceBuy(o, n) {
    buyMsg = buyMsg && buyMsg.id === o.id ? { id: o.id, n: buyMsg.n + n } : { id: o.id, n };
    clearTimeout(announceBuy.t);
    announceBuy.t = setTimeout(() => { announce(`${buyMsg.n} ${o.nom} planté${buyMsg.n > 1 ? 's' : ''}. Production : ${num(rates().S * 60)} sève par minute.`); buyMsg = null; }, 1000);
  }

  // ---------- pluie d'été (savoir Approvisionnement) ----------
  function rainTick(dt) {
    if (!has('pluie')) return;
    G.rainT += dt;
    if (G.rainT < SKILL.pluie[0]) return;
    G.rainT = 0;
    G.enc.buffs.push({ b: ORDER.slice(), m: SKILL.pluie[2], until: G.time + SKILL.pluie[1] });
    scene3('pluie', SKILL.pluie[1]);
    toast("Pluie d'été", `Toute la parcelle produit ×${SKILL.pluie[2]} pendant ${SKILL.pluie[1]} s.`, 'Compris', null);
  }

  // ---------- ravageurs ----------
  // Une espèce trop dominante attire une pullulation : sa production baisse jusqu'à ce que la diversité revienne,
  // que la pullulation passe, ou qu'on installe des auxiliaires (payés en récoltes).
  // ravageur de l'espèce : celui des données écologiques s'il est connu, sinon pucerons ou chenilles
  const pestName = id => byId[id].sensible || (WOODY.has(id) ? 'Chenilles' : 'Pucerons');
  // maladies (bactérie, champignon) : on assainit ; insectes : on accueille leurs prédateurs
  const isDisease = id => /feu bactérien|fusariose/i.test(byId[id].sensible || '');
  const pestDur = () => PEST.dur * (has('genie') ? SKILL.genie : 1);
  const cureCost = () => Math.max(20, Math.round(rates().A * PEST.cure));
  function pestTick(dt) {
    if (!mode().pest) { if (G.pest) endPest('Mode Paisible : la pullulation disparaît.'); return; }
    const h = health();
    if (G.pest) {
      G.pest.left -= dt;
      if (mode().death) {
        G.pest.dead = (G.pest.dead || 0) + dt;
        if (G.pest.dead >= DEATH_EVERY && (G.bought[G.pest.id] || 0) > 0) {
          G.pest.dead = 0;
          const id = G.pest.id;
          if (SylveScene.removePlant(id)) { G.bought[id]--; counts = SylveScene.counts(); announce(`Un plant de ${byId[id].nom} est mort.`); floatMsg(`−1 ${byId[id].nom}`); }
        }
      }
      const q = h.share[G.pest.id] || 0;
      if (G.pest.left <= 0 || q < PEST.from - .05) endPest(q < PEST.from - .05 ? 'La diversité a repris le dessus : la pullulation recule.' : 'La pullulation est passée.');
      return;
    }
    G.pestT += dt; if (G.pestT < PEST.every) return;
    G.pestT = 0;
    const from = PEST.from + (has('seuils') ? SKILL.seuils : 0);
    if (!h.maxId || h.max <= from || (counts[h.maxId] || 0) < PEST.minN) return;
    const stab = rates().R / 100;
    const p = (h.max - from) * PEST.k * (1 - stab / 2) * (has('auxiliaires') ? SKILL.auxiliaires : 1);
    if (Math.random() >= p) return;
    G.pest = { id: h.maxId, left: pestDur() };
    const o = byId[h.maxId];
    toast(`${pestName(o.id)} sur ${o.nom}`, `Trop de ${o.nom} au même endroit : sa production baisse de moitié. Varie tes plantes, ou ${isDisease(o.id) ? 'assainis les pieds atteints' : 'installe des auxiliaires'}.`, 'Voir', () => openFiche(o.id));
    SylveScene.highlight(o.id, true); setTimeout(() => SylveScene.highlight(o.id, false), 2500);
    scene3('ravage', o.id); drawPest();
  }
  function endPest(msg) { if (!G.pest) return; G.pest = null; scene3('ravage', null); announce(msg); drawPest(); }
  function cure() {
    const c = cureCost(); if (!G.pest || G.rec < c) return;
    G.rec -= c; endPest(isDisease(G.pest.id) ? 'Parties atteintes taillées et évacuées : la maladie recule.' : 'Haies, nichoirs et bandes fleuries installés : les auxiliaires régulent la pullulation.'); draw();
  }
  function drawPest() {
    const b = $('pestBtn');
    if (!G.pest) { b.hidden = true; return; }
    const o = byId[G.pest.id], c = cureCost();
    b.hidden = false; b.disabled = G.rec < c;
    const dis = isDisease(o.id);
    b.innerHTML = `${esc(pestName(o.id))} sur ${esc(o.nom)} · ${dis ? 'Assainir' : 'Auxiliaires'} : ${big(c)} récoltes`;
    b.title = G.rec < c ? 'Récoltes insuffisantes : diversifie tes plantes pour faire reculer le problème.' : dis ? 'Tailler et évacuer les parties atteintes.' : 'Installer haies, nichoirs et bandes fleuries pour accueillir les prédateurs des ravageurs.';
  }


  // ---------- Basculement ----------
  function tipTick(dt) {
    for (const b in G.deg) if (G.deg[b].left != null) { G.deg[b].left -= dt; if (G.deg[b].left <= 0) { delete G.deg[b]; toast(bName(b) + ' restauré', 'Le milieu produit de nouveau normalement.', 'Compris', null); } }
    if (!mode().tip || document.hidden) return;
    const h = health();
    if (h.max > TIP.share && h.maxId) {
      G.tipT += dt;
      const n = TIP.alerts.filter(x => G.tipT >= x).length;
      if (n > G.tipA) {
        G.tipA = n;
        const o = byId[h.maxId], left = Math.ceil((TIP.time - G.tipT) / 60);
        toast(`Alerte ${n} sur 3 : ${o.nom}`, `${o.nom} occupe ${fr(h.max * 100)} % de son milieu. Dans ${left} min, ${bName(o.biome)} basculera si rien ne change.`, 'Voir', () => openFiche(o.id));
      }
      if (G.tipT >= TIP.time) {
        const b = byId[h.maxId].biome;
        G.tipT = 0; G.tipA = 0;
        if (!G.deg[b]) { G.deg[b] = { left: null }; toast(`${bName(b)} a basculé`, 'Trop uniforme, le milieu s’est appauvri : il produit moitié moins jusqu’à sa restauration.', 'Voir', () => openFiche(b)); }
      }
    } else if (G.tipT > 0) {
      G.tipT = Math.max(0, G.tipT - dt * TIP.back);
      G.tipA = TIP.alerts.filter(x => G.tipT >= x).length;
    }
  }
  const restoreCost = () => Math.max(TIP.minCost, Math.round(rates().A * TIP.cure));
  const degNow = () => Object.keys(G.deg).find(b => G.deg[b].left == null) || Object.keys(G.deg)[0];
  function restore() {
    const b = degNow(), c = restoreCost();
    if (!b || G.deg[b].left != null || G.rec < c) return;
    G.rec -= c; G.deg[b].left = TIP.dur * (has('genie') ? SKILL.genie : 1);
    announce(`Restauration de ${bName(b)} lancée.`); drawTip(); draw();
  }
  function drawTip() {
    const el = $('tipBtn'), b = degNow();
    if (b) {
      const d = G.deg[b], c = restoreCost();
      el.hidden = false;
      if (d.left != null) { el.disabled = true; el.textContent = `Restauration de ${bName(b)} : ${Math.ceil(d.left)} s`; }
      else { el.disabled = G.rec < c; el.textContent = `${bName(b)} a basculé · Restaurer : ${big(c)} récoltes`; }
      return;
    }
    if (G.tipA > 0 && mode().tip) { el.hidden = false; el.disabled = true; el.textContent = `Concentration trop forte : bascule dans ${Math.ceil((TIP.time - G.tipT) / 60)} min`; return; }
    el.hidden = true;
  }
  function floatMsg(t) { const f = document.createElement('div'); f.className = 'float'; f.style.fontSize = '1.125rem'; f.textContent = t; f.style.left = '50%'; f.style.top = '40%'; document.body.appendChild(f); setTimeout(() => f.remove(), 1200); }

  // ---------- Renouveau (prestige) ----------
  const humusGain = () => humusFor(G.total);
  const canRenew = () => isOpen(RENEW_AT) && humusGain() >= 1 && !G.proj && !document.body.classList.contains('cine');
  let renewArm = false;
  function renew() {
    if (!canRenew()) return;
    if (!renewArm) { renewArm = true; drawRenew(); setTimeout(() => { renewArm = false; drawRenew(); }, 6000); return; }
    const gain = humusGain(), n = fresh();
    Object.assign(n, {
      life: G.life + G.total, humus: G.humus + gain, humusAll: G.humusAll + gain, terreau: G.terreau, nodes: G.nodes, runs: G.runs + 1,
      enc: Object.assign(newEnc(), { seen: G.enc.seen, coll: G.enc.coll, pity: G.enc.pity }), read: G.read, uid: G.uid, fast: G.fast,
      rec: has('greniers') ? G.rec : 0, emerv: 0, mode: G.mode
    });
    noSave = true;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign(n, { v: SAVE_V, t: Date.now() }))); } catch (e) { /* rien */ }
    // la partie est déjà enregistrée : la scène peut se passer à tout moment sans rien perdre
    Promise.all([Promise.race([pushCloud(n), new Promise(ok => setTimeout(ok, 6000))]), sceneRenouveau(gain)]).finally(() => location.reload());
  }
  // Scène du Renouveau : les feuilles tombent, deviennent humus, un germe sort.
  function sceneRenouveau(gain) {
    const el = $('renouv'), T0 = [['Les feuilles tombent.', 0], ['Champignons, vers et bactéries les transforment en humus.', 1900], [`+${fr(gain)} Humus. Une graine germe.`, 3900]];
    $('feuilles').innerHTML = RMq.matches ? '' : Array.from({ length: 34 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${(i * 53 % 100) / 55}s;--r:${(i * 71) % 360}deg;--c:${['#e0a33a', '#c9682f', '#a9b64a', '#d98a3a', '#8f5a2e'][i % 5]}"></i>`).join('');
    el.hidden = false; el.classList.add('on'); $('renouvPasse').focus();
    return new Promise(ok => {
      T0.forEach(([t, d]) => setTimeout(() => { $('renouvTxt').textContent = t; }, RMq.matches ? d / 2.5 : d));
      setTimeout(ok, RMq.matches ? 2600 : 6200); $('renouvPasse').onclick = ok;
    });
  }

  // ---------- saisons ----------
  // Effets de la 3D facultatifs : absents du mode sans 3D, une erreur ici ne doit jamais arrêter la partie.
  function scene3(nom, a, b) { try { if (SylveScene[nom]) SylveScene[nom](a, b); } catch (e) { console.warn(e); } }
  let saisonVue = null;
  function seasonTick() {
    const s = saison(); if (s === saisonVue) { return; }
    const debut = saisonVue === null; saisonVue = s;
    scene3('saison', SEASONS.indexOf(s), debut);
    const el = $('saison'); el.dataset.s = s.id; $('saisonN').textContent = s.nom; $('saisonD').textContent = s.d;
    el.title = `${s.nom} : ${s.d}. Une saison dure ${SEASON_T / 60} min de jeu.`;
    if (!debut) announce(`${s.nom} : ${s.d}.`);
  }

  // ---------- objectifs du cycle ----------
  function goals() {
    const B = Object.values(G.bought), val = { obs: G.obj.obs, sorties: G.obj.sorties, especes: B.filter(x => x >= 5).length, paliers: B.reduce((q, x) => q + level(x), 0), plants: B.reduce((q, x) => q + x, 0) };
    return goalSet(G.runs, G.obj.s).map(g => ({ k: g.k, n: g.n, v: Math.min(g.n, val[g.k]), t: GOALS[g.k].t(g.n), ok: G.obj.done.includes(g.k) }));
  }
  function goalTick() {
    let fait = null; const h = goalHumus(G.obj.s);
    for (const g of goals()) if (!g.ok && g.v >= g.n) { G.obj.done.push(g.k); G.humus += h; G.humusAll += h; fait = g; }
    if (!fait) return;
    const tous = goals().every(g => g.ok);
    if (tous) { G.obj.s++; G.obj.done = []; }
    toast('Objectif tenu', `${fait.t} : +${h} Humus.${tous ? ' Trois nouveaux objectifs t’attendent.' : ''}`, 'Voir l’arbre', () => setView('arbre'));
    saveLocal(); if (view === 'arbre') buildTree();
  }
  function drawGoals() {
    $('goals').innerHTML = `<h3>Objectifs du cycle</h3><ul>${goals().map(g => `<li class="${g.ok ? 'ok' : ''}"><span>${esc(g.t)}</span><b>${g.ok ? 'Tenu' : fr(g.v) + ' / ' + fr(g.n)}</b><div class="bar"><i style="width:${g.v / g.n * 100}%"></i></div></li>`).join('')}</ul><p class="note">Chaque objectif rapporte ${goalHumus(G.obj.s)} Humus.</p>`;
  }

  function drawRenew() {
    const g = humusGain(), b = $('renewBtn');
    $('humusN').textContent = fr(G.humus);
    $('humusInfo').textContent = `Humus gagné en tout : ${fr(G.humusAll)}, soit +${fr(G.humusAll * HUMUS_BONUS * 100)} % de sève pour toujours. Cycles terminés : ${G.runs}.`;
    if (!isOpen(RENEW_AT)) { b.disabled = true; b.textContent = `Renouveau possible après « ${PROJ[RENEW_AT].t} »`; return; }
    b.disabled = !canRenew();
    b.classList.toggle('arm', renewArm);
    b.textContent = renewArm ? `Confirmer : repartir de la friche (+${g} Humus)` : g >= 1 ? `Faire un Renouveau : +${g} Humus` : `Renouveau : encore ${big(window.SYLVE_ECO.HUMUS_K - G.total)} sève à récolter dans ce cycle`;
    drawGoals();
  }
  let last = performance.now(), tick = 0;
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000 * speed; last = now;
    const r = rates(); G.seve += r.S * dt; G.total += r.S * dt; G.rec += r.A * dt; G.emerv += r.C * dt;
    G.time += dt; seasonTick(); encTick(dt); pestTick(dt); tipTick(dt); rainTick(dt);
    stepProject(dt); draw();
    if (++tick % 2 === 0) { drawShop(); drawEnc(); drawPest(); drawTip(); if (view === 'arbre') drawRenew(); drawHumusTab(); goalTick(); tutoTick(); }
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
    document.querySelectorAll('.tab').forEach(t => { if (t.dataset.v === v) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    if (v === 'arbre') { buildTree(); if (treeTab === 'rang') drawRank(true); 
      else if (innerWidth < 1000) { const c = $('tree').querySelector('[aria-pressed=true]'); if (c) setTimeout(() => { const V = $('vTree'), r = c.getBoundingClientRect(), t = V.getBoundingClientRect(); V.scrollTop += r.top - t.top - V.clientHeight * .4; }, 60); } } // sur petit écran, on arrive sur le savoir à acquérir
    tutoTick();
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
  const ACOL = { machaon: '#f6d34a', bourdon: '#f2c230', libellule: '#4fa9d6', grenouille: '#7dbe4a', herisson: '#b08a64', mesange: '#f2d34a', chevreuil: '#c98a5a', paon: '#c2482e', chardonneret: '#d9a441', azure: '#6f9ff0', crapaud: '#a08257', rougegorge: '#e2743a', pic: '#d9d4c8', cerf: '#a8693f', martin: '#2f9fd6', calopteryx: '#3f63c9', rousse: '#b5763f', nacre: '#e08a34', chamois: '#8c6a4a', apollon: '#f3efe4' };
  function buildHerb() {
    const all = D.plantes.concat(D.animaux), seen = all.filter(o => isOpen(o.biome)).length;
    $('herbCount').textContent = `${seen} espèces découvertes sur ${all.length}. Rencontres : ${RAR.map(x => x[2] + ' ' + x[0].toLowerCase() + ' ' + fr(x[1] * 100, 1) + ' %').join(', ')}. Rare garanti dans ${pityMax() - G.enc.pity} rencontres au plus.`;
    $('herbTabs').innerHTML = D.biomes.map(b => `<button type="button" data-hb="${b.id}" aria-pressed="${b.id === herbB}" class="${isOpen(b.id) ? '' : 'fog'}">${esc(b.nom)}</button>`).join('');
    const items = D.plantes.filter(p => p.biome === herbB).concat(D.animaux.filter(a => a.biome === herbB));
    if (!isOpen(herbB)) {
      // milieu dans la brume : on montre combien d'espèces attendent, sans les nommer
      $('herbList').innerHTML = `<div class="fogc" style="max-width:32.5rem"><b>${esc(bName(herbB))}</b>${items.length} espèces attendent sous la brume. ${esc(lockTxt(herbB))}</div>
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

  // ---------- arbre des savoirs ----------
  // Chaque nœud s'achète avec l'Humus du Renouveau ; il faut le nœud précédent de sa branche.
  // Un pivot demande les deux premiers nœuds des deux branches qu'il relie.
  // Les effets sont chiffrés dans SKILL (js/economy.js) ; les textes ci-dessous les décrivent, y compris ceux qui touchent aux ravageurs.
  const BRANCHES = {
    C: ['Culturel', 12.5], S: ['Soutien', 37.5], A: ['Récoltes', 62.5], R: ['Régulation', 87.5]
  };
  const SAVOIRS = {
    floraison: ['Floraison', 'Les rencontres sont plus fréquentes : 30 % d’attente en moins.'],
    oeil: ['Œil de naturaliste', 'Les bonus laissés par les animaux durent deux fois plus longtemps, et une rencontre rare est garantie toutes les 20 rencontres au lieu de 40.'],
    carnet: ['Carnet de terrain', 'L’Émerveillement est doublé, et le prix des sorties naturalistes monte de 12 % à chaque fois au lieu de 25 %. Chaque fiche ouverte pour la première fois rapporte 1 min d’Émerveillement.'],
    grand_herbier: ['Grand herbier', 'Le bonus de sève des animaux observés est triplé.'],
    humus_vivant: ['Humus vivant', 'La friche, la prairie et la mare produisent deux fois plus de sève. Idéal pour repartir vite après un Renouveau.'],
    mycorhize: ['Réseau mycorhizien', 'Chaque espèce de plante présente augmente toute la sève de 1 %.'],
    dormance: ['Dormance', 'Hors ligne, la parcelle produit à 50 % pendant 12 h, au lieu de 25 % pendant 8 h.'],
    succession: ['Succession rapide', 'Les chantiers coûtent 30 % de moins et durent deux fois moins longtemps.'],
    recolte: ['Récolte raisonnée', 'Les récoltes augmentent de 50 %.'],
    pepiniere: ['Pépinière', 'Les plantes coûtent 20 % de sève en moins.'],
    pluie: ['Pluie d’été', 'Toutes les 20 min de jeu, une averse multiplie la sève par 5 pendant 1 min.'],
    greniers: ['Greniers', 'Les récoltes sont conservées au Renouveau : les premiers chantiers du cycle suivant s’enchaînent.'],
    auxiliaires: ['Auxiliaires', 'Chaque point d’Équilibre ajoute 0,3 % de sève. Les pullulations sont 30 % moins probables.'],
    genie: ['Génie écologique', 'Le bonus de diversité augmente de moitié. Les pullulations durent deux fois moins longtemps.'],
    seuils: ['Régénération naturelle', 'Les pieds présents au départ produisent autant que ceux que tu plantes. La concentration ne pénalise qu’à partir de 5 points de plus.'],
    resilience: ['Résilience', 'Chaque palier d’espèce multiplie par 1,6 au lieu de 1,5. Une pullulation fait perdre 40 % de production en moins.'],
    sciences: ['Sciences participatives', 'Chaque espèce animale observée augmente la sève de 3 %.'],
    agroforesterie: ['Agroforesterie', 'Les arbres et arbustes donnent deux fois plus de récoltes.'],
    haies: ['Haies productives', 'La haie, la forêt et la ripisylve produisent 25 % de sève en plus.'],
    mare_peda: ['Mare pédagogique', 'Les rencontres rares, épiques et légendaires sont deux fois plus probables.']
  };
  const RANG_Y = [73, 54, 35, 16], PIV_POS = { sciences: [25, 47], agroforesterie: [50, 47], haies: [75, 47], mare_peda: [50, 27.5] };
  const NODE = {};
  for (const id in SAVOIRS) SAVOIRS[id][1] = SAVOIRS[id][1].replace(/ (%|:)/g, '\u00a0$1');
  for (const k in TREE_IDS) TREE_IDS[k].forEach((id, j) => { NODE[id] = { id, nom: SAVOIRS[id][0], d: SAVOIRS[id][1], cost: NODE_COST[j], need: j ? [TREE_IDS[k][j - 1]] : [], br: BRANCHES[k][0], col: SV[k], x: BRANCHES[k][1], y: RANG_Y[j] }; });
  for (const id in PIVOT_IDS) { const [p, q] = PIVOT_IDS[id]; NODE[id] = { id, piv: true, nom: SAVOIRS[id][0], d: SAVOIRS[id][1], cost: PIVOT_COST, need: TREE_IDS[p].slice(0, 2).concat(TREE_IDS[q].slice(0, 2)), br: 'pivot ' + BRANCHES[p][0] + ' et ' + BRANCHES[q][0], col: '#f2b33d', x: PIV_POS[id][0], y: PIV_POS[id][1] }; }
  const nodeState = id => has(id) ? 'got' : NODE[id].need.every(has) ? (G.humus >= NODE[id].cost ? 'dispo' : 'need') : 'lock';
  let treeSel = null;
  function buildTree() {
    const n = G.nodes.length, tout = Object.keys(NODE).length;
    // feuillage : il s'épaissit à chaque savoir acquis
    let svg = `<svg class="ramure" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="houppier" style="opacity:${(.10 + .5 * n / tout).toFixed(2)}">${[[50, 24, 30, 22], [24, 34, 23, 24], [76, 34, 23, 24], [36, 15, 20, 14], [64, 15, 20, 14], [50, 46, 34, 20]].map(e => `<ellipse cx="${e[0]}" cy="${e[1]}" rx="${e[2]}" ry="${e[3]}"/>`).join('')}</g>`;
    svg += '<path class="tronc" d="M46.6 100 C48.4 92 48.6 88 48.7 82 L51.3 82 C51.4 88 51.6 92 53.4 100 Z"/>';
    const lien = (x0, y0, x1, y1, st, col, w) => { const my = (y0 + y1) / 2; return `<path class="lien ${st}" d="M${x0} ${y0} C${x0} ${my} ${x1} ${my} ${x1} ${y1}" style="stroke:${st === 'lock' ? '#5b4a35' : col};stroke-width:${w}" vector-effect="non-scaling-stroke"/>`; };
    for (const k in TREE_IDS) TREE_IDS[k].forEach((id, j) => { const N = NODE[id], P = j ? NODE[TREE_IDS[k][j - 1]] : null; svg += lien(P ? P.x : 50, P ? P.y : 84, N.x, N.y, nodeState(id), N.col, 7 - j); });
    for (const id in PIVOT_IDS) PIVOT_IDS[id].forEach(k => { const N = NODE[id], P = NODE[TREE_IDS[k][1]]; svg += id === 'mare_peda' ? `<path class="lien fin ${nodeState(id)}" d="M${P.x} ${P.y} C${P.x} 30 ${50 + (P.x > 50 ? 30 : -30)} 27.5 50 27.5" style="stroke:${nodeState(id) === 'lock' ? '#5b4a35' : N.col};stroke-width:2.5" vector-effect="non-scaling-stroke"/>` : lien(P.x, P.y, N.x, N.y, 'fin ' + nodeState(id), nodeState(id) === 'lock' ? '#5b4a35' : N.col, 2.5); });
    svg += '</svg>';
    const LAB = { got: 'acquis', dispo: 'à acquérir', need: 'Humus insuffisant', lock: 'verrouillé' };
    let h = Object.keys(NODE).map(id => {
      const N = NODE[id], st = nodeState(id);
      return `<button class="node ${st}${N.piv ? ' piv' : ''}" type="button" style="left:${N.x}%;top:${N.y}%;color:${N.col}" data-n="${id}" aria-pressed="${id === treeSel}" aria-label="${esc(N.nom)}, ${esc(N.br)}, ${LAB[st]}${st === 'got' ? '' : ', ' + N.cost + ' Humus'}"><span class="rond">${st === 'got' ? '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#1f3326" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : N.cost}</span><span class="nomn">${esc(N.nom)}</span></button>`;
    }).join('');
    h += Object.keys(BRANCHES).map(k => `<span class="blab" style="left:${BRANCHES[k][1]}%;color:${SV[k]}">${BRANCHES[k][0]}</span>`).join('');
    h += `<button class="node core got" type="button" style="left:50%;top:92%" data-n="terreau" aria-pressed="${treeSel === 'terreau'}" aria-label="Terreau, profondeur ${G.terreau}"><span class="rond"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20v-8M12 13c-4 0-7-3-7-7 4 0 7 3 7 7zM12 11c0-4 3-6 6-6 0 4-3 6-6 6z" fill="#1f3326" stroke="#1f3326" stroke-width="1.6" stroke-linecap="round"/></svg></span></button>`;
    $('tree').innerHTML = svg + h;
    if (!treeSel) { const d = Object.keys(NODE).filter(id => nodeState(id) === 'dispo').sort((x, y) => NODE[x].cost - NODE[y].cost)[0]; treeSel = d || 'terreau'; const b = $('tree').querySelector(`[data-n="${treeSel}"]`); if (b) b.setAttribute('aria-pressed', 'true'); }
    info(treeSel); drawRenew(); drawHumusTab();
  }
  const manque = c => `Il manque ${fr(c - G.humus)} Humus`;
  function info(id) {
    treeSel = id;
    if (id === 'terreau') {
      const c = terreauCost(G.terreau), ok = G.humus >= c && G.nodes.length > 0;
      $('ninfo').innerHTML = `<b>Terreau</b> <small class="nst">Profondeur ${G.terreau}</small><p>Le sol qui nourrit l’arbre. Chaque couche ajoute ${fr(TERREAU * 100)} % de sève pour toujours, sans limite.${G.terreau ? ` Aujourd’hui : +${fr(G.terreau * TERREAU * 100)} %.` : ''}</p><button class="go" type="button" data-buy-node="terreau" ${ok ? '' : 'disabled'}>${G.nodes.length ? ok ? `Ajouter une couche · ${c} Humus` : manque(c) + ` (coût ${c})` : 'Acquiers d’abord un savoir'}</button>`;
      return;
    }
    const N = NODE[id], st = nodeState(id), need = N.need.filter(x => !has(x)).map(x => NODE[x].nom);
    $('ninfo').innerHTML = `<b>${esc(N.nom)}</b> <small class="nst">${esc(N.br)} · ${st === 'got' ? 'acquis' : N.cost + ' Humus'}</small><p>${esc(N.d)}</p>` +
      (st === 'got' ? '' : st === 'lock' ? `<p class="note">Il faut d’abord : ${esc(need.join(', '))}.</p>` : `<button class="go" type="button" data-buy-node="${id}" ${st === 'dispo' ? '' : 'disabled'}>${st === 'dispo' ? `Acquérir · ${N.cost} Humus` : manque(N.cost)}</button>`);
  }
  // Seul un clic (ou Entrée) choisit un savoir : au survol, la sélection changeait en route vers le bouton « Acquérir ».
  $('tree').addEventListener('click', e => {
    const n = e.target.closest('.node'); if (!n) return;
    $('tree').querySelectorAll('.node').forEach(x => x.setAttribute('aria-pressed', x === n));
    info(n.dataset.n);
    if (e.detail === 0) { const b = $('ninfo').querySelector('.go:not([disabled])'); if (b) b.focus(); } // au clavier, on arrive droit sur le bouton
  });
  $('ninfo').addEventListener('click', e => {
    const b = e.target.closest('[data-buy-node]'); if (!b || b.disabled) return;
    const id = b.dataset.buyNode;
    if (id === 'terreau') { const c = terreauCost(G.terreau); if (G.humus < c || !G.nodes.length) return; G.humus -= c; G.terreau++; announce(`Terreau, profondeur ${G.terreau}.`); }
    else { if (nodeState(id) !== 'dispo') return; G.humus -= NODE[id].cost; G.nodes.push(id); announce(`${NODE[id].nom} acquis.`); }
    saveLocal(); buildTree(); buildShop(); draw();
    const nb = $('tree').querySelector(`[data-n="${id}"]`); if (nb) { nb.classList.add('neuf'); nb.focus({ preventScroll: true }); }
  });
  $('renewBtn').addEventListener('click', renew);
  // pastille sur l'onglet : il reste de l'Humus pour un savoir accessible
  function drawHumusTab() {
    const n = Object.keys(NODE).filter(id => nodeState(id) === 'dispo').length, el = $('humusTab');
    el.hidden = !n; el.textContent = n; $('t-arbre').setAttribute('aria-label', n ? `Arbre, ${n} savoir${n > 1 ? 's' : ''} à acquérir` : 'Arbre');
  }

  // ---------- arbre de classement ----------
  // Les joueurs sont posés sur un arbre : plus la sève récoltée en tout est grande, plus la branche est haute.
  const PALIERS = [['Graine', 0], ['Plantule', 3000], ['Arbrisseau', 1.2e6], ['Arbre', 3e8], ['Arbre remarquable', 1e10]];
  const court = x => x >= 1e9 ? fr0(x / 1e9) + ' Md' : x >= 1e6 ? fr0(x / 1e6) + ' M' : x >= 1e4 ? fr0(x / 1e3) + ' k' : fr(Math.floor(x)), fr0 = x => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const palierDe = x => PALIERS.reduce((m, p, i) => x >= p[1] ? i : m, 0), PAR_PALIER = 8;
  let treeTab = 'savoirs', rankData = null, rankAt = 0;
  function setTreeTab(k) {
    treeTab = k; $('treeTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tt === k));
    $('vTree').classList.toggle('rang', k === 'rang');
    $('hTree').textContent = k === 'rang' ? 'Arbre des naturalistes' : 'Arbre des savoirs';
    if (k === 'rang') drawRank(true);
  }
  $('treeTabs').addEventListener('click', e => { const b = e.target.closest('[data-tt]'); if (b) setTreeTab(b.dataset.tt); });
  async function drawRank(charger) {
    const moi = score(G), u = cloudOn && Cloud.user(), i0 = palierDe(moi);
    if (charger && cloudOn && Date.now() - rankAt > 20000) {
      rankAt = Date.now(); $('rankMsg').textContent = 'Chargement du classement…';
      try {
        if (u) await pushCloud();
        const [rows, place, prof] = await Promise.all([Cloud.leaderboard(50), Cloud.rank(moi), u ? Cloud.profile() : null]);
        rankData = { rows, place, pseudo: prof && prof.pseudo };
      } catch (e) { console.warn(e); rankData = null; rankAt = 0; $('rankMsg').textContent = 'Classement indisponible pour le moment.'; }
    }
    const R = rankData, lignes = PALIERS.map(() => []);
    let vu = false;
    if (R) R.rows.forEach((r, i) => { const m = !!R.pseudo && r.pseudo === R.pseudo; vu = vu || m; lignes[palierDe(r.total)].push({ n: i + 1, p: r.pseudo, t: r.total, m }); });
    if (!vu) { const L = lignes[i0], k = L.findIndex(x => x.t <= moi); L.splice(k < 0 ? L.length : k, 0, { n: R && u ? R.place.devant + 1 : null, p: 'Toi', t: moi, m: true }); }
    $('rankTree').innerHTML = PALIERS.map((p, i) => {
      const L = lignes[i], mi = L.findIndex(x => x.m), V = L.slice(0, PAR_PALIER); if (mi >= PAR_PALIER) V[PAR_PALIER - 1] = L[mi];
      return `<li class="etage e${i}${i === i0 ? ' ici' : ''}"><h3>${p[0]}<small>${i ? 'dès ' + court(p[1]) + ' sève' : 'premiers pas'}</small></h3><div class="feuilles">${V.map(x => `<span class="feuille${x.m ? ' moi' : ''}${x.n === 1 ? ' tete' : ''}">${x.n ? `<i>${fr(x.n)}</i>` : ''}<b>${esc(x.p)}</b><small>${court(x.t)}</small></span>`).join('') || '<span class="vide">Branche libre</span>'}${L.length > V.length ? `<span class="vide">et ${L.length - V.length} autres</span>` : ''}</div></li>`;
    }).reverse().join('');
    const nx = PALIERS[i0 + 1], dev = R && R.rows.filter(r => r.total > moi && r.pseudo !== R.pseudo).pop();
    $('rankMe').innerHTML = `<b>${u && R ? `${fr(R.place.devant + 1)}${R.place.devant ? 'e' : 're'} place sur ${fr(Math.max(R.place.total, R.place.devant + 1))}` : PALIERS[i0][0]}</b>
      <p>${big(moi)} sève récoltée en tout, tous cycles compris.</p>
      ${nx ? `<div class="bar"><i style="width:${Math.max(2, (moi - PALIERS[i0][1]) / (nx[1] - PALIERS[i0][1]) * 100)}%;background:var(--gold)"></i></div><p class="note">Encore ${big(nx[1] - moi)} sève pour devenir ${nx[0]}.</p>` : '<p class="note">Tu es sur la plus haute branche.</p>'}
      ${dev ? `<p class="note">Juste devant toi : ${esc(dev.pseudo)}, à ${big(dev.total - moi)} sève.</p>` : ''}
      ${u ? '' : `<button class="go" type="button" id="rankLogin">${cloudOn ? 'Me connecter pour être classé' : 'Voir mon compte'}</button>`}`;
    if (R) $('rankMsg').textContent = R.rows.length ? '' : 'Aucun joueur classé pour l’instant : la cime est libre.';
    else if (!cloudOn) $('rankMsg').textContent = 'Le classement en ligne n’est pas joignable. Voici ta propre hauteur.';
    $('rankList').innerHTML = R && R.rows.length ? R.rows.slice(0, 10).map((r, i) => `<li${R.pseudo === r.pseudo ? ' class="moi"' : ''}><span>${i + 1}. ${esc(r.pseudo)}</span><b>${court(r.total)}</b></li>`).join('') : '';
    $('rankTop').hidden = !(R && R.rows.length);
  }
  $('rankMe').addEventListener('click', e => { if (e.target.id === 'rankLogin') acctOpen(true); });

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
    $('biomes').innerHTML = D.biomes.map(b => `<button type="button" data-b="${b.id}" ${isOpen(b.id) ? '' : 'data-fog aria-label="' + esc(b.nom) + ', dans la brume"'}><span style="background:${isOpen(b.id) ? BCOL[b.id] : 'transparent'};${isOpen(b.id) ? '' : 'border:2px dashed #d9c9a8'}"></span>${esc(b.nom)}</button>`).join('');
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

  // ---------- sauvegarde locale ----------
  const SAVE_KEY = 'sylve-save-v1';
  const SAVE_V = 3;
  const snapshot = () => Object.assign({}, G, { v: SAVE_V, t: Date.now() });
  // Remet une sauvegarde dans la forme attendue ; écarte tout ce qui est invalide au lieu de planter.
  function migrate(s) {
    if (!s || typeof s !== 'object') return null;
    const n = fresh(), fin = (x, d) => Number.isFinite(+x) && +x >= 0 ? +x : d;
    for (const k of ['seve', 'rec', 'emerv', 'total', 'time', 'life', 'humus', 'humusAll', 'terreau', 'runs', 'pestT', 'rainT']) n[k] = fin(s[k], 0);
    for (const id in s.bought || {}) if (byId[id] && byId[id].kind === 'plante') n.bought[id] = Math.min(CAP, Math.floor(fin(s.bought[id], 0)));
    n.terreau = Math.min(200, Math.floor(n.terreau));
    if (s.obj && typeof s.obj === 'object') n.obj = { s: Math.min(30, Math.floor(fin(s.obj.s, 0))), done: (Array.isArray(s.obj.done) ? s.obj.done : []).filter(k => GOALS[k]), obs: fin(s.obj.obs, 0), sorties: fin(s.obj.sorties, 0) };
    for (const id in s.gifts || {}) if (byId[id] && byId[id].kind === 'plante') n.gifts[id] = Math.min(60, Math.floor(fin(s.gifts[id], 0)));
    n.unl = ['friche'].concat((Array.isArray(s.unl) ? s.unl : []).filter(b => ORDER.includes(b) && b !== 'friche'));
    n.seen = (Array.isArray(s.seen) ? s.seen : []).filter(b => ORDER.includes(b));
    n.nodes = (Array.isArray(s.nodes) ? s.nodes : []).filter(id => NODE[id]);
    n.read = (Array.isArray(s.read) ? s.read : []).filter(id => byId[id]);
    if (s.proj && ORDER.includes(s.proj.b) && !n.unl.includes(s.proj.b)) n.proj = { b: s.proj.b, p: Math.min(1, fin(s.proj.p, 0)) };
    if (s.pest && byId[s.pest.id]) n.pest = { id: s.pest.id, left: fin(s.pest.left, 0), dead: fin(s.pest.dead, 0) };
    n.enc = Object.assign(newEnc(), s.enc && typeof s.enc === 'object' ? s.enc : {});
    n.enc.buffs = Array.isArray(n.enc.buffs) ? n.enc.buffs.filter(x => x && Array.isArray(x.b) && Number.isFinite(x.m)) : [];
    if (n.enc.pending && !byId[n.enc.pending.id]) n.enc.pending = null;
    n.uid = typeof s.uid === 'string' ? s.uid : null; n.fast = !!s.fast;
    n.mode = MODES[s.mode] ? s.mode : 'equilibre';
    n.tipT = Math.min(TIP.time, fin(s.tipT, 0)); n.tipA = Math.min(3, Math.floor(fin(s.tipA, 0)));
    for (const b in s.deg || {}) if (ORDER.includes(b)) n.deg[b] = { left: s.deg[b] && Number.isFinite(s.deg[b].left) ? s.deg[b].left : null };
    n.t = fin(s.t, 0);
    return n;
  }
  let lastSave = null;
  let noSave = false; // posé juste avant un rechargement voulu, pour qu'aucune sauvegarde n'écrase l'état choisi
  function saveLocal() { if (noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); lastSave = new Date(); } catch (e) { /* stockage indisponible : la partie continue */ } }
  function loadLocal() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try { const s = migrate(JSON.parse(raw)); if (s) return s; } catch (e) { /* illisible */ }
    // Sauvegarde abîmée : on la met de côté au lieu de l'écraser.
    try { localStorage.setItem('sylve-save-corrupt', raw); } catch (e) { /* rien */ }
    loadLocal.broken = true;
    return null;
  }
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
        <form id="pseudoForm" class="pseudo"><label for="pseudoIn">Pseudo au classement</label><div><input id="pseudoIn" maxlength="24" minlength="3" required pattern="[\\p{L}\\p{N} _.\\-]{3,24}" value="${p ? esc(p.pseudo) : ''}" autocomplete="nickname"><button class="go alt" type="submit">Changer</button></div></form>
        <button class="go" type="button" data-act="sync">Synchroniser maintenant</button><button class="go alt" type="button" data-act="out">Se déconnecter</button>
        <h3>Classement</h3><ol class="lb" id="lb"><li>Chargement…</li></ol>`;
    }
    if (acctMsg) h += `<p class="note" role="status">${esc(acctMsg)}</p>`;
    h += `<fieldset class="modes"><legend>Mode de jeu</legend>${Object.entries(MODES).map(([k, m]) => `<label><input type="radio" name="mode" value="${k}" ${G.mode === k ? 'checked' : ''}> <b>${m.nom}</b><small>${esc(m.d)}</small></label>`).join('')}</fieldset>`;
    h += `<p class="note">${lastSave ? 'Partie enregistrée sur cet appareil à ' + lastSave.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.' : 'La partie s’enregistre toutes les 10 secondes sur cet appareil.'}</p>
      <button class="go danger" type="button" data-act="erase">${eraseArm ? 'Confirmer : tout effacer' : 'Effacer ma partie'}</button>
      <p class="note"><a href="confidentialite.html">Données et confidentialité</a></p>`;
    acct.innerHTML = h;
    if (u) Cloud.leaderboard(10).then(rows => { const el = $('lb'); if (el) el.innerHTML = rows.length ? rows.map(r => `<li><span>${esc(r.pseudo)}</span><b>${big(r.total)}</b></li>`).join('') : '<li>Aucun score pour l’instant.</li>'; }).catch(() => { const el = $('lb'); if (el) el.textContent = 'Classement indisponible.'; });
  }
  acct.addEventListener('change', e => {
    if (e.target.name !== 'mode' || !MODES[e.target.value]) return;
    G.mode = e.target.value; if (!mode().pest && G.pest) endPest('Mode Paisible : la pullulation disparaît.');
    if (!mode().tip) { G.tipT = 0; G.tipA = 0; }
    announce('Mode ' + mode().nom + '.'); saveLocal(); draw();
  });
  acct.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.target.id === 'pseudoForm') {
      const v = $('pseudoIn').value.trim();
      try { await Cloud.setPseudo(v); acctMsg = 'Pseudo enregistré.'; }
      catch (err) { acctMsg = /duplicate|unique|23505/i.test(err.message || '') ? 'Ce pseudo est déjà pris.' : 'Pseudo refusé : 3 à 24 caractères.'; }
      renderAcct(); return;
    }
    const email = $('acctEmail').value.trim(); if (!email) return;
    try { await Cloud.loginEmail(email); acctMsg = 'Lien envoyé : ouvre ton e-mail pour te connecter.'; } catch (err) { acctMsg = 'Envoi impossible : ' + err.message; }
    renderAcct();
  });
  acct.addEventListener('click', async e => {
    const p = e.target.closest('[data-prov]'), b = e.target.closest('[data-act]');
    if (p) { try { await Cloud.loginProvider(p.dataset.prov); } catch (err) { acctMsg = err.message; renderAcct(); } return; }
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'sync') { if (cloudHold) { await pullCloud(); return; } await pushCloud(); acctMsg = 'Partie synchronisée.'; renderAcct(); }
    if (act === 'out') { await Cloud.logout(); G.uid = null; acctMsg = ''; renderAcct(); }
    if (act === 'erase') {
      if (!eraseArm) { eraseArm = true; renderAcct(); setTimeout(() => { eraseArm = false; if (acct.classList.contains('on')) renderAcct(); }, 5000); return; }
      try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* rien */ }
      if (cloudOn && Cloud.user()) await Cloud.eraseMyData().catch(() => {});
      noSave = true; location.reload();
    }
  });
  const score = s => (s.life || 0) + (s.total || 0);
  let cloudHold = false; // tant que le joueur n'a pas choisi entre deux parties, rien n'est envoyé
  async function pushCloud(state) {
    if (!cloudOn || !Cloud.user() || cloudHold) return;
    const s = state || snapshot(); s.uid = G.uid = Cloud.user().id;
    try { await Cloud.save(s); if (!s.fast) await Cloud.submitScore(score(s), s.unl.length, discovered()); } catch (e) { console.warn(e); }
  }
  async function pullCloud() {
    const u = Cloud.user(); if (!u) return;
    let r = null;
    try { r = await Cloud.load(); } catch (e) { console.warn(e); return; }
    const cs = r && r.state ? migrate(r.state) : null;
    const foreign = G.uid && G.uid !== u.id, differ = cs && Math.abs(score(cs) - score(G)) > 1;
    // même compte, et cet appareil est en avance : la copie en ligne est seulement un peu ancienne, on la met à jour sans déranger
    if (cs && !foreign && G.uid === u.id && score(cs) <= score(G)) { pushCloud(); return; }
    if ((cs && (differ || foreign)) || (!cs && foreign && score(G) > 50)) { cloudHold = true; askChoice(cs, foreign); return; }
    pushCloud();
  }
  // Deux parties existent : le joueur choisit, rien ne se recharge sans lui.
  function askChoice(cs, foreign) {
    const d = $('choice'), sum = s => `${big(score(s))} sève récoltée en tout, ${s.unl.length} milieu${s.unl.length > 1 ? 'x' : ''} sur 8`;
    $('chTxt').textContent = foreign ? 'Cette partie a été jouée avec un autre compte.' : 'Ton compte contient une autre partie que celle de cet appareil.';
    $('chDev').textContent = 'Sur cet appareil : ' + sum(G);
    $('chCloud').textContent = cs ? 'Sur ton compte : ' + sum(cs) : 'Sur ton compte : aucune partie';
    $('chKeepCloud').textContent = cs ? 'Reprendre la partie du compte' : 'Commencer une partie neuve';
    d.onclose = () => {
      cloudHold = false;
      if (d.returnValue === 'cloud') { noSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(cs ? Object.assign(cs, { uid: Cloud.user().id }) : Object.assign(fresh(), { v: SAVE_V, t: Date.now(), uid: Cloud.user().id }))); } catch (e) { /* rien */ } location.reload(); }
      else if (d.returnValue === 'device') pushCloud();
      else cloudHold = true; // fermé sans choisir : on ne synchronise pas, on redemandera à la prochaine connexion
    };
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  async function cloudInit() {
    cloudOn = await Cloud.init();
    if (!cloudOn) return;
    // Seule une vraie connexion déclenche la comparaison (pas le rafraîchissement du jeton toutes les heures).
    Cloud.onChange((u, ev) => { if (acct.classList.contains('on')) renderAcct(); if (u && ev === 'SIGNED_IN') pullCloud(); });
    if (Cloud.user()) pullCloud();
    setInterval(() => pushCloud(), 60000);
  }

  // Remplaçant de SylveScene quand la 3D est indisponible : mêmes méthodes, sans affichage.
  function flatScene() {
    const c = Object.assign({}, window.SYLVE_ECO.START); let mode = 'ile', oro = null;
    const noop = () => {};
    return {
      counts: () => Object.assign({}, c), current: () => mode, enter(m) { mode = m; },
      addPlant(id) { c[id] = (c[id] || 0) + 1; return true; },
      removePlant(id) { if (!c[id]) return false; c[id]--; return true; },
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

  // ---------- guide des premiers pas ----------
  // Cinq bulles, une à la fois, ancrées sur l'élément concerné ; « Passer le guide » les coupe toutes.
  const TUTO = [
    { at: () => $('vS').closest('.chip'), t: 'Bienvenue sur ta friche. Chaque plante produit de la sève en continu, même quand tu ne fais rien.', ok: 'Compris' },
    { at: () => $('shopList').querySelector('.buy:not([disabled])') || $('shopBtn'), t: 'Plante ici : chaque pied augmente ta production. Le badge « Meilleur choix » montre l’achat le plus rentable.', until: () => Object.keys(G.bought).length > 0, prep: () => { if (!shop.classList.contains('on')) shopOpen(true); } },
    { at: () => $('next'), t: 'La sève récoltée fait avancer cette carte. Au bout, un chantier se révèle et ouvre un nouveau milieu.', ok: 'Compris' },
    { at: () => $('goBtn'), t: 'Le chantier est prêt : lance les travaux pour lever la brume sur la prairie.', when: () => projState('prairie') === 'ready' || isOpen('prairie'), until: () => !!G.proj || isOpen('prairie') },
    { at: () => $('next'), t: 'Varie tes plantes : une parcelle diversifiée produit plus, et une espèce trop présente attire les ravageurs.', when: () => Object.values(G.bought).some(n => n >= 3), ok: 'Compris' }
  ];
  let tutoStep = (() => { try { const v = localStorage.getItem('sylve-tuto'); return v === 'done' ? TUTO.length : +v || 0; } catch (e) { return 0; } })();
  let tutoShown = -1;
  function tutoSave() { try { localStorage.setItem('sylve-tuto', tutoStep >= TUTO.length ? 'done' : String(tutoStep)); } catch (e) { /* rien */ } }
  function tutoNext() { tutoStep++; tutoSave(); $('tuto').hidden = true; tutoShown = -1; tutoTick(); }
  function tutoTick() {
    const el = $('tuto');
    if (tutoStep >= TUTO.length || view !== 'parcelle' || document.body.classList.contains('cine') || $('toast').classList.contains('on') || $('choice').open) { el.hidden = true; tutoShown = -1; return; }
    const S = TUTO[tutoStep];
    if (S.until && S.until()) { tutoNext(); return; }
    if (S.when && !S.when()) { el.hidden = true; return; }
    if (tutoShown !== tutoStep) {
      if (S.prep) S.prep();
      $('tutoT').textContent = S.t; $('tutoN').textContent = `${tutoStep + 1} / ${TUTO.length}`;
      $('tutoOk').hidden = !S.ok; $('tutoOk').textContent = S.ok || '';
      el.hidden = false; tutoShown = tutoStep; announce(S.t);
    }
    const tg = S.at(); if (!tg) return;
    // la bulle se pose sous toute la barre de ressources (sur deux lignes au téléphone), la flèche reste sur l'élément visé
    const r = tg.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, bas = (tg.closest('.bar1') || tg).getBoundingClientRect().bottom;
    let x = r.left + r.width / 2 - w / 2, y = bas + 12, up = false;
    if (y + h > innerHeight - 80) { y = r.top - h - 12; up = true; }
    el.style.left = Math.max(10, Math.min(innerWidth - w - 10, x)) + 'px'; el.style.top = Math.max(10, y) + 'px';
    el.classList.toggle('up', up); el.style.setProperty('--ax', (r.left + r.width / 2 - Math.max(10, Math.min(innerWidth - w - 10, x))) + 'px');
  }
  $('tutoOk').addEventListener('click', tutoNext);
  $('tutoSkip').addEventListener('click', () => { tutoStep = TUTO.length; tutoSave(); $('tuto').hidden = true; announce('Guide fermé.'); });
  addEventListener('resize', () => { tutoShown = -1; tutoTick(); inset(); });

  // ---------- gains hors ligne ----------
  function offline(sec) {
    if (sec < 60 || sec > 3.2e7) return;
    const [hMax, part] = has('dormance') ? SKILL.dormance : OFFLINE, s = Math.min(sec, hMax * 3600), r = rates();
    const gs = r.S * s * part, ga = r.A * s * part, gc = r.C * s * part;
    G.seve += gs; G.total += gs; G.rec += ga; G.emerv += gc;
    if (G.proj) G.proj.p = Math.min(1, G.proj.p + s / projDur(G.proj.b));
    if (G.pest) G.pest.left = Math.max(0, G.pest.left - s);
    for (const b in G.deg) if (G.deg[b].left != null) G.deg[b].left = Math.max(.1, G.deg[b].left - s);
    if (gs < 1) return;
    const dur = s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.round(s / 60)} min`;
    setTimeout(() => toast('Pendant ton absence', `${dur} de pousse${sec > s ? ' (plafond atteint)' : ''} : +${big(gs)} sève, +${big(ga)} récoltes.`, 'Merci', null), 1400);
  }

  // ---------- démarrage ----------
  function start(saved) {
    saved = saved && typeof saved.seve === 'number' ? migrate(saved) : loadLocal();
    if (saved) G = saved;
    const away = saved && saved.t ? (Date.now() - saved.t) / 1000 : 0;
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
    for (const id in G.gifts) for (let i = 0; i < G.gifts[id]; i++) SylveScene.addPlant(id); // pieds offerts par le chevreuil
    if (G.proj) SylveScene.startWorks(G.proj.b);
    counts = SylveScene.counts();
    if ((G.total > 2000 || G.runs) && tutoStep === 0) tutoStep = TUTO.length; // joueur déjà avancé : pas de guide
    offline(away);
    applyTheme(); buildHerb(); buildTree(); buildList(); buildChips(); buildShop(); draw(); drawEnc(); drawPest(); tutoTick();
    if (G.runs && G.total < 1 && Object.keys(NODE).some(id => nodeState(id) === 'dispo')) setTimeout(() => toast('Un nouveau cycle commence', `Tu as ${fr(G.humus)} Humus à dépenser dans l’arbre des savoirs.`, 'Ouvrir l’arbre', () => setView('arbre')), 900);
    if (loadLocal.broken) setTimeout(() => toast('Sauvegarde illisible', 'Elle a été mise de côté sur cet appareil et une nouvelle partie commence.', 'Compris', null), 1200);
    $('encBtn').addEventListener('click', () => { $('encBtn').dataset.mode === 'obs' ? observe() : outing(); });
    $('pestBtn').addEventListener('click', cure);
    $('tipBtn').addEventListener('click', restore);
    setTimeout(() => $('load').classList.add('off'), 250);
    setTimeout(() => { $('load').hidden = true; }, 1500); // retiré aussi de l'arbre d'accessibilité
    if (flat) setTimeout(() => toast('Mode sans 3D', "Ton navigateur n'affiche pas la 3D : la pépinière, les chantiers, l'herbier et la liste restent jouables.", 'Compris', null), 900);
    cloudInit();
    if (hot) hot.snapshot(snapshot);
  }
  hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});
}
