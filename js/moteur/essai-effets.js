// Sylve, lot 3 : page d'essai de la faune et des mises en scène (essai-effets.html).
// Paramètres d'adresse : ?vue=large|faune|brume|chantier|orogenese  ?animal=…  ?survol=1  ?q=0|1|2  ?t=secondes (instant figé)
//   ?brume=0..1  ?clairiere=1  ?chantier=milieu  ?p=0..1  ?oro=secondes  ?rm=1 (mouvement réduit forcé)  ?nu=1 (sans panneaux)
(function () {
  'use strict';
  const T = window.THREE, PR = new URLSearchParams(location.search);
  const num = (k, d) => PR.has(k) && !isNaN(parseFloat(PR.get(k))) ? parseFloat(PR.get(k)) : d;
  const Q = Math.max(0, Math.min(2, Math.round(num('q', 2))));
  const RM = PR.get('rm') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FIGE = PR.has('t') ? num('t', 0) : null;
  if (PR.get('nu') === '1') document.body.classList.add('nu');
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // ---------- uniformes partagés (créés ici : la page d'essai n'a pas le socle) ----------
  const SOLEIL = new T.Vector3(-.5, .46, .42).normalize();
  const GU = (window.SylveGfx = window.SylveGfx || {}).u = {
    uTemps: { value: 0 }, uVent: { value: new T.Vector2(.7, .3) }, uSoleilDir: { value: SOLEIL.clone() },
    uSoleilCouleur: { value: new T.Color(1, .88, .68) }, uNuit: { value: 0 }
  };

  // ---------- rendu ----------
  const canvas = document.getElementById('scene');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q === 0 ? 1 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .8;
  renderer.shadowMap.enabled = Q > 0; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, innerWidth / innerHeight, .1, 600);
  const controls = new T.OrbitControls(camera, canvas); controls.enableDamping = !RM; controls.maxPolarAngle = 1.62;

  // ciel : dégradé clair et doré, halo autour du soleil
  const ciel = new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { uS: { value: SOLEIL } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: [
      'uniform vec3 uS; varying vec3 vD;',
      'void main(){ vec3 d = normalize(vD); float h = clamp(d.y * .5 + .5, 0., 1.);',
      '  vec3 c = mix(vec3(1.25, .82, .46), vec3(.22, .46, .98), smoothstep(.48, .82, h));',
      '  c = mix(vec3(.95, .74, .5), c, smoothstep(.36, .5, h));',
      '  float s = max(dot(d, uS), 0.); c += vec3(1., .72, .4) * (pow(s, 6.) * .35 + pow(s, 90.) * 1.2);',
      '  gl_FragColor = vec4(c, 1.);', '  #include <tonemapping_fragment>', '  #include <encodings_fragment>', '}'].join('\n')
  }));
  scene.add(ciel);
  if (Q > 0) { const pm = new T.PMREMGenerator(renderer), sc = new T.Scene(); sc.add(ciel.clone()); scene.environment = pm.fromScene(sc, .04).texture; pm.dispose(); }
  const soleil = new T.DirectionalLight(new T.Color(1, .9, .72), Q > 0 ? 2.5 : 2.8); soleil.position.copy(SOLEIL).multiplyScalar(40);
  if (Q > 0) { soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); const c = soleil.shadow.camera; c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 5; c.far = 90; soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .03; }
  scene.add(soleil, new T.HemisphereLight(new T.Color(.62, .74, .95), new T.Color(.5, .42, .28), Q > 0 ? .55 : .95));

  // ---------- sol vallonné ----------
  const n2 = (x, z) => Math.sin(x * .7 + Math.sin(z * .5) * 1.3) * .5 + Math.sin(z * .9 + x * .3) * .35 + Math.sin((x + z) * 1.7) * .12;
  const MARE = { x: -1.5, z: 7 };
  const dMare = (x, z) => Math.hypot((x - MARE.x) / 2.9, (z - MARE.z) / 1.9);
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function sol(x, z) { return n2(x * .3, z * .3) * .42 * sm(.75, 1.6, dMare(x, z)) - .32 * (1 - sm(.55, 1.05, dMare(x, z))); }
  (function () {
    const g = new T.PlaneGeometry(64, 46, 128, 92); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color('#4f8f34').convertSRGBToLinear(), b = new T.Color('#7fae42').convertSRGBToLinear(), d = new T.Color('#8a7a52').convertSRGBToLinear(), k = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = sol(x, z); p.setY(i, h);
      k.copy(a).lerp(b, clamp(n2(x * 1.3, z * 1.1) * .6 + .5, 0, 1)).lerp(d, 1 - sm(.7, 1.1, dMare(x, z))).multiplyScalar(.9 + n2(x * 4, z * 4.3) * .08);
      c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); m.receiveShadow = true; scene.add(m);
    const eau = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshStandardMaterial({ color: new T.Color('#3f6f86').convertSRGBToLinear(), roughness: .06, metalness: .4 }));
    eau.rotation.x = -Math.PI / 2; eau.scale.set(2.9, 1.9, 1); eau.position.set(MARE.x, -.12, MARE.z); eau.receiveShadow = true; scene.add(eau);
  })();
  const EAU = -.12;

  // ---------- modules ----------
  window.SylveFaune.init(T, { qualite: Q, mouvementReduit: RM });
  window.SylveEffets.init(T, { qualite: Q, mouvementReduit: RM });

  // les 7 animaux alignés ; la grenouille sur une feuille, la mésange sur un piquet
  const IDS = ['machaon', 'bourdon', 'libellule', 'grenouille', 'herisson', 'mesange', 'chevreuil'];
  const NOMS = { machaon: 'Machaon', bourdon: 'Bourdon terrestre', libellule: 'Anax empereur', grenouille: 'Grenouille verte', herisson: "Hérisson d'Europe", mesange: 'Mésange charbonnière', chevreuil: 'Chevreuil' };
  const PLACES = { machaon: [-9.5, 7], bourdon: [-6.2, 7.6], libellule: [-2.6, 7], grenouille: [-.4, 7.4], herisson: [3.4, 7.6], mesange: [6.4, 7.4], chevreuil: [9.6, 6.6] };
  const animaux = [];
  IDS.forEach((id, i) => {
    const auSol = id !== 'libellule' && id !== 'grenouille' && id !== 'mesange';
    const a = window.SylveFaune.creer(id, { hauteurSol: auSol ? sol : null, graine: i }), p = PLACES[id];
    let y = sol(p[0], p[1]);
    if (id === 'libellule') y = EAU;
    if (id === 'grenouille') {
      y = EAU + .012;
      const f = new T.Mesh(new T.CircleGeometry(.42, 24, .25, 5.9), new T.MeshStandardMaterial({ color: new T.Color('#4f9a45').convertSRGBToLinear(), roughness: .5, side: T.DoubleSide }));
      f.rotation.x = -Math.PI / 2; f.position.set(p[0] + .1, EAU + .008, p[1] + .12); f.receiveShadow = true; scene.add(f);
    }
    if (id === 'mesange') {
      const piquet = new T.Mesh(new T.CylinderGeometry(.045, .055, 1.1, 8), new T.MeshStandardMaterial({ color: new T.Color('#7d6142').convertSRGBToLinear(), roughness: .9 }));
      piquet.position.set(p[0], y + .55, p[1]); piquet.castShadow = true; scene.add(piquet); y += 1.1;
    }
    a.objet.position.set(p[0], y, p[1]);
    if (id === 'herisson') a.objet.rotation.y = Math.PI / 2;
    if (id === 'chevreuil') a.objet.rotation.y = -.9;
    scene.add(a.objet); a.id = id; a.survol = 0; animaux.push(a);
  });

  // la brume : deux milieux, pour vérifier que chacun se dissipe à part
  const ZB = { foret: [{ x: -11, z: -6, r: 4.6 }, { x: -6, z: -8.5, r: 4 }, { x: -7, z: -3.5, r: 3 }], mare: [{ x: 0, z: -8, r: 3.4 }] };
  const brume = window.SylveEffets.brume({ zones: ZB, hauteurSol: sol }); scene.add(brume.objet);
  // quelques troncs dans la brume, pour juger de sa profondeur
  [[-9, -6.5], [-11.5, -4.5], [-6.5, -8], [-8, -3.5], [-12.5, -7.5]].forEach(p => {
    const tr = new T.Mesh(new T.CylinderGeometry(.14, .2, 3.4, 8), new T.MeshStandardMaterial({ color: new T.Color('#5a4632').convertSRGBToLinear(), roughness: 1 })); tr.position.set(p[0], sol(p[0], p[1]) + 1.7, p[1]); tr.castShadow = true;
    const fe = new T.Mesh(new T.IcosahedronGeometry(1.25, 1), new T.MeshStandardMaterial({ color: new T.Color('#4f8a3c').convertSRGBToLinear(), roughness: 1 })); fe.position.set(p[0], sol(p[0], p[1]) + 3.9, p[1]); fe.castShadow = true;
    scene.add(tr, fe);
  });

  // le chantier
  const CH = { x: 9.5, z: -5 };
  let chantier = null, chNom = PR.get('chantier') || 'prairie', chP = num('p', .5);
  function ouvrirChantier(nom) {
    if (chantier) { scene.remove(chantier.objet); if (chantier.liberer) chantier.liberer(); }
    chNom = nom; chantier = window.SylveEffets.chantier(nom, { x: CH.x, z: CH.z, hauteurSol: sol }); scene.add(chantier.objet);
  }
  ouvrirChantier(chNom);

  // l'orogenèse : une île factice à l'écart, dont le relief suit definirMontagne
  const ORO = { x: 80, z: 0 };
  const ile = new T.Group(); ile.position.set(ORO.x, 0, ORO.z); scene.add(ile);
  (function () {   // maillage en disque dense : on repart d'un plan pour avoir des sommets à l'intérieur
    const NR = 46, NS = 96, P = [], I = [];
    for (let i = 0; i <= NR; i++) for (let k = 0; k <= NS; k++) { const d = Math.pow(i / NR, .8) * 13, a = k / NS * Math.PI * 2; P.push(Math.cos(a) * d, 0, Math.sin(a) * d); }
    for (let i = 0; i < NR; i++) for (let k = 0; k < NS; k++) { const a = i * (NS + 1) + k, b = a + NS + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); m.receiveShadow = true; m.castShadow = true; ile.add(m);
    const socle = new T.Mesh(new T.CylinderGeometry(13, 8, 4.4, 64, 1, true), new T.MeshStandardMaterial({ color: new T.Color('#6f5a44').convertSRGBToLinear(), roughness: 1 })); socle.position.y = -2.3; ile.add(socle);
    const herbe = new T.Color('#86b24c').convertSRGBToLinear(), roche = new T.Color('#8f877c').convertSRGBToLinear(), neige = new T.Color('#f4f1ea').convertSRGBToLinear(), k = new T.Color();
    ile.userData.relief = function (kk) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), bord = sm(13.01, 12.4, d);
        const h0 = n2(x * .35, z * .35) * .3, h1 = 6 * Math.exp(-d * d / 18) + (d < 5 ? (n2(x * 1.4 + 3, z * 1.4) * .55 + n2(x * 3.1, z * 2.9) * .25) * (1 - d / 5) : 0);
        const h = (h0 + h1 * kk) * bord - (1 - bord) * .12; p.setY(i, h);
        k.copy(herbe).lerp(roche, sm(1.6, 2.8, h)).lerp(neige, sm(4.2, 4.9, h)).multiplyScalar(.92 + n2(x * 3, z * 3) * .08);
        col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b;
      }
      p.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals();
    };
    ile.userData.relief(0);
  })();
  let oro = null, oroK = -1;
  function lancerOro() {
    if (oro) scene.remove(oro.objet);
    oro = window.SylveEffets.orogenese({
      centre: { x: ORO.x, y: 0, z: ORO.z },
      definirMontagne(k) { const q = Math.round(k * 400); if (q !== oroK) { oroK = q; ile.userData.relief(k); } },
      secousse(f) { ile.position.x = ORO.x + Math.sin(horloge * 43) * f; ile.position.z = ORO.z + Math.cos(horloge * 37) * f; }
    });
    scene.add(oro.objet); allerVue('orogenese');
  }

  // l'ambiance
  const ambiance = window.SylveEffets.ambiance({ emprise: { x0: -15, x1: 15, z0: -11, z1: 11 }, hauteurSol: sol, sources: [{ x: -9, y: 4.2, z: -6.5 }, { x: -6.5, y: 4.2, z: -8 }] });
  scene.add(ambiance.objet);

  scene.traverse(o => { if (o.isMesh && o.castShadow && Q === 0) o.castShadow = false; });

  // ---------- vues ----------
  const VUES = {
    large: [3, 15, 31, 0, .4, -.5], faune: [0, 4.2, 23.5, 0, .5, 7], brume: [-1.5, 11, 9.5, -6.5, .6, -6.5],
    chantier: [CH.x + 2.2, 4.4, CH.z + 8.2, CH.x, .7, CH.z], orogenese: [ORO.x + 6, 7, 58, ORO.x - 2, -3.5, 0]
  };
  // gros plans : décalage de la caméra et hauteur visée, par rapport à la partie mobile de l'animal
  const GROS = { machaon: [.75, .55, 1.0, 0], bourdon: [.42, .22, .5, 0], libellule: [.8, .6, 1.0, -.02], grenouille: [.62, .34, .8, .09], herisson: [.95, .5, 1.1, .14], mesange: [.62, .25, .8, .14], chevreuil: [2.3, .5, 2.9, .72] };
  let suivi = null;
  const _c = new T.Vector3();
  function allerVue(nom) { const v = VUES[nom] || VUES.large; suivi = null; camera.position.set(v[0], v[1], v[2]); controls.target.set(v[3], v[4], v[5]); controls.update(); sale = true; }
  function grosPlan(id) {
    const a = animaux.find(e => e.id === id); if (!a) return allerVue('faune');
    const g = GROS[id]; suivi = a; a.objet.updateMatrixWorld(true); a.corps.getWorldPosition(_c);
    controls.target.set(_c.x, _c.y + g[3], _c.z); camera.position.set(_c.x + g[0], _c.y + g[3] + g[1], _c.z + g[2]); controls.update(); sale = true;
  }

  // ---------- mesures : triangles et appels de dessin par élément ----------
  function mesurer(obj) {
    let tri = 0, app = 0;
    obj.traverse(o => {
      if (!(o.isMesh || o.isPoints)) return;
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count, inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1;
      tri += o.isPoints ? 0 : n / 3 * inst; app += Array.isArray(o.material) ? new Set(o.material).size : 1;
    });
    return { triangles: Math.round(tri), appels: app };
  }
  window.__mesures = function () {
    const r = { qualite: Q, faune: {}, brume: Object.assign(mesurer(brume.objet), { volutes: brume.volutes }), chantiers: {}, ambiance: Object.assign(mesurer(ambiance.objet), { pollen: ambiance.pollen, insectes: ambiance.insectes, rayons: ambiance.rayons }) };
    animaux.forEach(a => { r.faune[a.id] = mesurer(a.objet); });
    ['prairie', 'mare', 'bocage', 'foret', 'ripisylve', 'tourbiere'].forEach(b => { const c = window.SylveEffets.chantier(b, { x: 0, z: 0, hauteurSol: sol }); c.maj(0, 0, 1); r.chantiers[b] = mesurer(c.objet); if (c.liberer) c.liberer(); });
    const o = window.SylveEffets.orogenese({ centre: { x: 0, z: 0 } }); r.orogenese = mesurer(o.objet);
    return r;
  };

  // ---------- boucle ----------
  let horloge = 0, sale = true, dernier = 0, simSurvol = PR.get('survol') === '1', pointe = null;
  function avancer(dt) {
    horloge += dt; GU.uTemps.value = horloge;
    animaux.forEach(a => a.maj(horloge, dt, simSurvol || a === pointe ? 1 : 0));
    brume.maj(horloge, dt, camera);
    if (chantier) chantier.maj(horloge, dt, chP);
    if (oro && !oro.fini) { const e = oro.maj(horloge, dt); document.getElementById('oroEtat').textContent = 'Étape ' + e + ' sur 5, ' + oro.temps.toFixed(1) + ' s.'; if (oro.fini) document.getElementById('oroEtat').textContent = 'Terminée.'; }
    ambiance.maj(horloge, dt);
  }
  function rendre() {
    controls.update(); renderer.render(scene, camera);
    const i = renderer.info.render; document.getElementById('mesures').textContent = 'Qualité ' + Q + ' · ' + i.calls + ' appels de dessin · ' + Math.round(i.triangles / 1000) + ' k triangles' + (RM ? ' · mouvement réduit' : '');
  }
  function boucle(now) {
    requestAnimationFrame(boucle);
    const dt = Math.min(.05, (now - dernier) / 1000 || 0); dernier = now;
    if (FIGE == null) { avancer(dt); if (!RM) sale = true; }
    if (controls.enableDamping) sale = true;
    if (sale) { sale = false; rendre(); }
  }
  controls.addEventListener('change', () => { sale = true; });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sale = true; });

  // ---------- survol à la souris ----------
  const rc = new T.Raycaster(), souris = new T.Vector2(), sph = new T.Sphere(), etq = document.getElementById('etiquette');
  canvas.addEventListener('pointermove', e => {
    souris.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rc.setFromCamera(souris, camera);
    let best = null, bd = 1e9;
    animaux.forEach(a => { (a.corps || a.objet).getWorldPosition(sph.center); sph.radius = a.rayonClic; if (rc.ray.intersectsSphere(sph)) { const d = sph.center.distanceTo(camera.position); if (d < bd) { bd = d; best = a; } } });
    pointe = best; sale = true;
    if (best) { etq.textContent = NOMS[best.id]; etq.style.display = 'block'; etq.style.left = e.clientX + 14 + 'px'; etq.style.top = e.clientY + 12 + 'px'; } else etq.style.display = 'none';
  });

  // ---------- commandes ----------
  let brumeA = num('brume', 1), clair = PR.get('clairiere') === '1';
  const bD = document.getElementById('dissiper'), bC = document.getElementById('clairiere'), bS = document.getElementById('survol');
  function appliquerBrume(imm) {
    brume.opacite('foret', brumeA, imm); brume.opacite('mare', brumeA > .5 ? 1 : brumeA * 2, imm);
    brume.clairiere('foret', -9, -6.5, clair ? 3.6 : 0, imm);
    bD.textContent = brumeA > .5 ? 'Dissiper la brume' : 'Ramener la brume'; bC.setAttribute('aria-pressed', clair ? 'true' : 'false'); bC.textContent = clair ? 'Refermer la clairière' : 'Ouvrir une clairière';
    sale = true;
  }
  bD.addEventListener('click', () => { brumeA = brumeA > .5 ? 0 : 1; appliquerBrume(false); if (RM) avancer(0); });
  bC.addEventListener('click', () => { clair = !clair; appliquerBrume(false); if (RM) avancer(0); });
  bS.addEventListener('click', () => { simSurvol = !simSurvol; bS.setAttribute('aria-pressed', simSurvol ? 'true' : 'false'); sale = true; });
  bS.setAttribute('aria-pressed', simSurvol ? 'true' : 'false');
  document.getElementById('vues').addEventListener('click', e => { const v = e.target.getAttribute && e.target.getAttribute('data-vue'); if (v) { document.getElementById('animal').value = ''; allerVue(v); } });
  document.getElementById('animal').addEventListener('change', e => { e.target.value ? grosPlan(e.target.value) : allerVue('faune'); });
  const selC = document.getElementById('chantier'), curP = document.getElementById('progression'), pc = document.getElementById('pourcent');
  selC.value = chNom; curP.value = Math.round(chP * 100); pc.textContent = Math.round(chP * 100);
  selC.addEventListener('change', () => { ouvrirChantier(selC.value); allerVue('chantier'); if (RM || FIGE != null) avancer(0); });
  curP.addEventListener('input', () => { chP = curP.value / 100; pc.textContent = curP.value; sale = true; if (RM || FIGE != null) avancer(0); });
  document.getElementById('finir').addEventListener('click', () => { if (chantier) chantier.fin(); sale = true; });
  document.getElementById('oro').addEventListener('click', lancerOro);

  // ---------- état initial selon l'adresse ----------
  appliquerBrume(true);
  if (PR.has('oro')) { lancerOro(); oro.allerA(num('oro', 0)); }
  if (PR.get('animal')) { document.getElementById('animal').value = PR.get('animal'); grosPlan(PR.get('animal')); } else allerVue(PR.get('vue') || 'large');
  if (FIGE != null) {
    // instant figé : on déroule la simulation jusqu'à t par petits pas, puis on n'anime plus
    const oroSauve = oro; oro = null;
    for (let s = 0; s < FIGE; s += 1 / 30) avancer(1 / 30);
    oro = oroSauve; avancer(0);
    if (PR.get('animal')) grosPlan(PR.get('animal'));
  } else avancer(0);
  window.__pret = true;
  requestAnimationFrame(boucle);
})();
