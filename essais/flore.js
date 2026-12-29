// Sylve, lot 2 : page d'essai de la flore (essais/flore.html).
// Paramètres d'adresse : ?m=friche (cadre un milieu, ou « herbe »), ?e=chene (cadre une espèce), ?q=0|1|2 (qualité),
// ?soleil=contre (contre-jour), ?l=2|3 (ligneux : montre le niveau très lointain, ou la silhouette d'ombre, à la place du niveau lointain), ?z=3 (rapproche la caméra), ?y=.7 (hauteur visée, en fraction de la plante), ?nu=1 (sans panneau), ?t=3 (fige le temps), ?test=1 (tableau des triangles et du budget), ?atlas=h|l (montre un atlas).
(function () {
  'use strict';
  const T = window.THREE, F = window.SylveFlore, D = window.SYLVE, Q = new URLSearchParams(location.search);
  const QUAL = Q.has('q') ? Math.max(0, Math.min(2, parseInt(Q.get('q'), 10) || 0)) : 2;
  const MILIEU = Q.get('m'), ESPECE = Q.get('e'), T_FIGE = Q.has('t') ? parseFloat(Q.get('t')) : null;
  const LOIN = Q.has('l') ? Math.max(1, Math.min(3, parseInt(Q.get('l'), 10) || 1)) : 1; // niveau montré à droite de chaque plante
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BUDGET = { herbe: [250, 40], flottante: [250, 40], arbuste: [1500, 330], arbre: [5000, 800] }, BUDGET2 = 60; // BUDGET2 : niveau très lointain des ligneux

  // ---------- liens du panneau ----------
  const adr = o => { const p = new URLSearchParams(location.search); Object.keys(o).forEach(k => { if (o[k] === null) p.delete(k); else p.set(k, o[k]); }); const s = p.toString(); return 'flore.html' + (s ? '?' + s : ''); };
  function lien(parent, texte, href, courant) { const a = document.createElement('a'); a.textContent = texte; a.href = href; if (courant) a.setAttribute('aria-current', 'true'); parent.appendChild(a); }
  const navM = document.getElementById('milieux'), navO = document.getElementById('options');
  lien(navM, 'Tout', adr({ m: null, e: null }), !MILIEU && !ESPECE);
  D.biomes.forEach(b => lien(navM, b.nom, adr({ m: b.id, e: null }), MILIEU === b.id));
  lien(navM, 'Herbe de fond', adr({ m: 'herbe', e: null }), MILIEU === 'herbe');
  [2, 1, 0].forEach(q => lien(navO, 'Qualité ' + q, adr({ q: q }), QUAL === q));
  lien(navO, Q.get('soleil') === 'contre' ? 'Soleil de face' : 'Contre-jour', adr({ soleil: Q.get('soleil') === 'contre' ? null : 'contre' }));
  lien(navO, 'Budget', adr({ test: Q.has('test') ? null : 1 }), Q.has('test'));
  lien(navO, 'Atlas herbacées', adr({ atlas: 'h' })); lien(navO, 'Atlas ligneux', adr({ atlas: 'l' }));

  if (Q.has('nu')) document.querySelector('.panneau').hidden = true; // ?nu=1 : sans panneau, pour les captures
  F.init(T, { qualite: QUAL });

  // ---------- test du budget ----------
  function tester() {
    const lignes = []; let ok = true;
    Object.keys(F.especes).forEach(id => {
      const e = F.especes[id], b = BUDGET[e.type], t0 = F.triangles(id, 0), t1 = F.triangles(id, 1), g = F.geometrie(id, 0), lig = e.type === 'arbre' || e.type === 'arbuste', bon = t0 <= b[0] && t1 <= b[1] && (!lig || F.triangles(id, 2) <= BUDGET2);
      const attrs = ['position', 'normal', 'uv', 'color'].every(n => !!g.getAttribute(n)); if (!bon || !attrs) ok = false;
      lignes.push({ id, type: e.type, lod0: t0, lod1: t1, max0: b[0], max1: b[1], ok: bon && attrs });
    });
    const h0 = F.triangles('_herbe', 0), h1 = F.triangles('_herbe', 1); lignes.push({ id: 'herbe de fond', type: 'herbe', lod0: h0, lod1: h1, max0: 250, max1: 40, ok: h0 <= 250 && h1 <= 40 });
    return { ok, lignes, especes: Object.keys(F.especes).length };
  }
  const TEST = tester(); window.__floreTest = TEST;
  if (Q.has('test')) {
    const d = document.getElementById('test'), tb = document.createElement('table'); d.hidden = false;
    const tr = (cells, th, non) => { const r = document.createElement('tr'); cells.forEach(c => { const x = document.createElement(th ? 'th' : 'td'); x.textContent = c; r.appendChild(x); }); if (non) r.className = 'non'; tb.appendChild(r); };
    tr(['Espèce', 'Type', 'Proche', 'max', 'Lointain', 'max', ''], true);
    TEST.lignes.forEach(l => tr([l.id, l.type, l.lod0, l.max0, l.lod1, l.max1, l.ok ? 'ok' : 'dépasse'], false, !l.ok));
    const p = document.createElement('p'); p.textContent = TEST.especes + ' espèces. Budget ' + (TEST.ok ? 'respecté.' : 'dépassé.'); d.appendChild(p); d.appendChild(tb);
    TEST.lignes.forEach(l => console.log('[flore] ' + l.id + ' ' + l.type + ' lod0=' + l.lod0 + ' lod1=' + l.lod1 + ' ' + (l.ok ? 'ok' : 'DEPASSE')));
  }
  if (Q.get('atlas')) { const z = document.getElementById('atlas'); z.hidden = false; z.appendChild(F.atlas(Q.get('atlas')).toile); document.getElementById('scene').hidden = true; return; }

  // ---------- rendu ----------
  const canvas = document.getElementById('scene');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .7;
  renderer.shadowMap.enabled = QUAL > 0; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .05, 300);
  { // ciel clair et doré : dégradé peint
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const k = c.getContext('2d'), g = k.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#8fb9e2'); g.addColorStop(.45, '#c4daea'); g.addColorStop(.62, '#f3e6c6'); g.addColorStop(.7, '#f1d9a8'); g.addColorStop(1, '#d9c79c'); k.fillStyle = g; k.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; scene.background = t;
  }
  // uniformes partagés : créés par le lot 1 dans le jeu, par cette page ici
  window.SylveGfx = window.SylveGfx || {};
  const u = window.SylveGfx.u = window.SylveGfx.u || { uTemps: { value: 0 }, uVent: { value: new T.Vector2(1, .45) }, uSoleilDir: { value: new T.Vector3(0, 1, 0) }, uSoleilCouleur: { value: new T.Color(1, 1, 1) }, uNuit: { value: 0 } };
  const SOLEIL = Q.get('soleil') === 'contre' ? new T.Vector3(-.4, .42, -.82).normalize() : new T.Vector3(-.62, .58, .52).normalize();
  u.uSoleilDir.value.copy(SOLEIL); u.uSoleilCouleur.value.setRGB(1, .85, .62).multiplyScalar(2.5); u.uVent.value.set(1, .45); u.uNuit.value = 0;
  const soleil = new T.DirectionalLight(new T.Color(1, .85, .62), 2.5); soleil.castShadow = QUAL > 0; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0008; soleil.shadow.normalBias = .02; soleil.shadow.radius = 2;
  scene.add(soleil, soleil.target, new T.HemisphereLight(new T.Color(.6, .74, 1), new T.Color(.5, .43, .3), .72));
  const sol = new T.Mesh(new T.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: new T.Color('#a89c80').convertSRGBToLinear(), roughness: 1, metalness: 0 }));
  sol.receiveShadow = true; scene.add(sol);

  // ---------- présentoir ----------
  const rng = (function (s) { let a = s; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(7);
  const M4 = new T.Matrix4(), QT = new T.Quaternion(), EU = new T.Euler(), V3 = new T.Vector3(), S3 = new T.Vector3(), COL = new T.Color();
  function instances(id, lod, poses, teinte) { // poses : [x, z, rotY, échelle]
    const geo = id === '_herbe' ? F.herbe(lod).geometrie : F.geometrie(id, lod), mat = id === '_herbe' ? F.herbe(lod).materiau : F.materiau(id), im = new T.InstancedMesh(geo, mat, poses.length);
    poses.forEach((p, i) => {
      M4.compose(V3.set(p[0], p[4] || 0, p[1]), QT.setFromEuler(EU.set(0, p[2], 0)), S3.set(p[3], p[3], p[3])); im.setMatrixAt(i, M4);
      if (teinte) COL.copy(teinte).multiplyScalar(.8 + rng() * .4); else COL.setRGB(.92 + rng() * .16, .94 + rng() * .1, .9 + rng() * .18);
      if (poses.length === 1 && !teinte) COL.setRGB(1, 1, 1);
      im.setColorAt(i, COL);
    });
    im.castShadow = QUAL > 0; im.receiveShadow = true; im.customDepthMaterial = F.materiauOmbre(id); im.frustumCulled = false; return im;
  }
  function etiquette(l1, l2, l3, larg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const k = c.getContext('2d');
    k.fillStyle = 'rgba(250,247,238,.96)'; k.fillRect(0, 0, 512, 160); k.strokeStyle = 'rgba(40,50,30,.5)'; k.lineWidth = 4; k.strokeRect(2, 2, 508, 156);
    k.fillStyle = '#1f2a1a'; k.textAlign = 'center'; k.font = '700 44px system-ui, sans-serif'; k.fillText(l1, 256, 54, 490);
    k.font = 'italic 500 32px system-ui, sans-serif'; k.fillText(l2, 256, 98, 490); k.font = '500 28px ui-monospace, monospace'; k.fillStyle = '#3a4a30'; k.fillText(l3, 256, 140, 490);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(larg, larg * 160 / 512).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, toneMapped: false })); return m;
  }
  const rangs = [], blocs = {}; let zRang = 0;
  const ordre = D.biomes.map(b => b.id);
  ordre.forEach(bid => {
    const plantes = D.plantes.filter(p => p.biome === bid), grp = new T.Group(); let x = 0, hMax = 0, eMax = 0;
    plantes.forEach(p => { eMax = Math.max(eMax, F.especes[p.id].emprise); });
    plantes.forEach(p => {
      const e = F.especes[p.id], petit = e.type === 'herbe' || e.type === 'flottante', ecart = Math.max(.42, e.emprise * (petit ? 2.3 : 2.05)), larg = ecart + e.emprise * 2 + .25, x0 = x + e.emprise + .12;
      grp.add(instances(p.id, 0, [[x0, 0, .5, 1]]), instances(p.id, petit ? 1 : LOIN, [[x0 + ecart, 0, .5, 1]]));
      if (petit) { const poses = []; for (let i = 0; i < 7; i++) poses.push([x0 - e.emprise * .6 + i * (ecart + e.emprise * 1.2) / 6 + (rng() - .5) * .08, -e.emprise * 2.1 - .1 - (i % 2) * e.emprise * 1.1, rng() * 6.28, .8 + rng() * .4]); grp.add(instances(p.id, 0, poses)); }
      if (e.type === 'flottante') { const eau = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: new T.Color('#2f4f52').convertSRGBToLinear(), roughness: .15, metalness: 0 })); eau.scale.set(larg * .56, 1, e.emprise * 3.4); eau.position.set(x0 + ecart * .5, .002, -e.emprise * 1.1); eau.receiveShadow = true; grp.add(eau); }
      const et = etiquette(p.nom, p.latin, F.triangles(p.id, 0) + ' / ' + F.triangles(p.id, petit ? 1 : LOIN) + ' triangles', Math.min(1.5, Math.max(.62, larg * .8))); et.position.set(x0 + ecart * .5, .004, e.emprise + (petit ? .22 : .5)); grp.add(et);
      blocs[p.id] = { grp, x: x0 + ecart * .5, larg, h: e.hauteur, z: 0, e: e.emprise };
      x += larg; hMax = Math.max(hMax, e.hauteur);
    });
    grp.position.set(-x / 2, 0, zRang - eMax); plantes.forEach(p => { blocs[p.id].x += -x / 2; blocs[p.id].z = zRang - eMax; });
    rangs.push({ id: bid, grp, larg: x, h: hMax, z: zRang - eMax, e: eMax }); zRang -= eMax * 2 + 1.5 + hMax * .9; scene.add(grp);
  });
  { // herbe de fond : un carré par milieu, teinté par solTeinte, niveau proche puis lointain
    const grp = new T.Group(); let x = 0;
    ordre.forEach(bid => [0, 1].forEach(lod => {
      const poses = []; for (let i = 0; i < 260; i++) poses.push([x + rng() * 1.1, -rng() * 1.1, rng() * 6.28, .75 + rng() * .5]);
      grp.add(instances('_herbe', lod, poses, F.solTeinte(bid)));
      const nom = D.biomes.filter(b => b.id === bid)[0].nom, et = etiquette(nom, lod ? 'niveau lointain' : 'niveau proche', F.triangles('_herbe', lod) + ' triangles', 1); et.position.set(x + .55, .004, .3); grp.add(et); x += 1.3;
    }));
    grp.position.set(-x / 2, 0, zRang - 1); rangs.push({ id: 'herbe', grp, larg: x, h: .5, z: zRang - 1, e: .6 }); scene.add(grp);
  }

  // ---------- cadrage ----------
  const controls = new T.OrbitControls(camera, canvas); controls.enableDamping = !RM; controls.maxPolarAngle = 1.52;
  let cible = new T.Vector3(0, 1, zRang / 2), dist = 30, incl = .3, portee = 30;
  const tanF = Math.tan(camera.fov * Math.PI / 360);
  function cadrer() {
    const asp = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (ESPECE && blocs[ESPECE]) {
      const b = blocs[ESPECE]; rangs.forEach(r => { r.grp.visible = r.grp === b.grp; });
      cible.set(b.x, b.h * .45, b.z - b.e * .3); dist = Math.max(b.larg * .62 / (tanF * asp), b.h * .75 / tanF) + b.e; incl = b.h < .3 ? .5 : .16; portee = Math.max(b.larg, b.h) * 1.2;
    } else {
      const r = rangs.filter(q => q.id === MILIEU)[0];
      if (r) { rangs.forEach(q => { q.grp.visible = q === r; }); cible.set(0, r.h * .42, r.z - r.e * .2); dist = Math.max(r.larg * .53 / (tanF * asp), r.h * .8 / tanF) + r.e; incl = r.h < 1 ? .42 : .2; portee = Math.max(r.larg * .6, r.h * 1.2); }
      else { cible.set(0, 0, zRang * .5); dist = Math.max(6.5 / (tanF * asp), -zRang * .52 / tanF); incl = .62; portee = Math.max(12, -zRang * .7); }
    }
    if (Q.has('z')) dist /= parseFloat(Q.get('z')) || 1;
    if (Q.has('y') && ESPECE && blocs[ESPECE]) { cible.y = blocs[ESPECE].h * parseFloat(Q.get('y')); cible.x -= blocs[ESPECE].larg * .2; }
    camera.position.set(cible.x, cible.y + Math.sin(incl) * dist, cible.z + Math.cos(incl) * dist); controls.target.copy(cible); controls.update();
    soleil.target.position.copy(cible); soleil.position.copy(cible).addScaledVector(SOLEIL, 60);
    Object.assign(soleil.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 1, far: 140 }); soleil.shadow.camera.updateProjectionMatrix();
  }
  const etat = document.getElementById('etat'); let sale = true, t0 = performance.now(), dernier = 0;
  function taille() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); sale = true; }
  window.addEventListener('resize', taille); controls.addEventListener('change', () => { sale = true; });
  taille(); cadrer();
  function boucle(now) {
    requestAnimationFrame(boucle);
    const anime = !RM && T_FIGE === null;
    u.uTemps.value = T_FIGE !== null ? T_FIGE : RM ? 0 : (now - t0) / 1000;
    if (controls.enableDamping) controls.update();
    if (!anime && !sale) return;
    sale = false; renderer.render(scene, camera);
    if (!anime || now - dernier > 500) { dernier = now; etat.textContent = 'Qualité ' + QUAL + ' · ' + renderer.info.render.calls + ' appels de dessin · ' + Math.round(renderer.info.render.triangles / 1000) + ' k triangles' + (RM ? ' · animations réduites' : ''); }
    window.__florePret = true; window.__flore = { renderer, scene, soleil, camera };
  }
  requestAnimationFrame(boucle);
})();
