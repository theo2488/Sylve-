// Sylve, moteur 3D, lot 1 : le noyau.
// Outils partagés, uniformes communs (window.SylveGfx.u), textures peintes, rendu HDR et post-traitement,
// et remplaçants minimaux de la flore, de la faune et des effets quand les lots 2 et 3 sont absents.
// three.js r128 (UMD), script classique, aucune ressource externe.
(function () {
  'use strict';
  const T = window.THREE;
  const G = window.SylveGfx = window.SylveGfx || {};
  if (!T) return;
  G.T = T;

  // ---------- préférences ----------
  const PARAMS = new URLSearchParams(location.search);
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const rmForce = PARAMS.get('rm') === '1';
  let RM = mq.matches || rmForce;
  const ecouteursRM = [];
  if (mq.addEventListener) mq.addEventListener('change', e => { RM = e.matches || rmForce; ecouteursRM.forEach(f => f(RM)); });
  Object.defineProperty(G, 'RM', { get: () => RM, configurable: true });
  G.surRM = f => ecouteursRM.push(f);
  G.params = PARAMS;

  // ---------- uniformes partagés par les trois lots ----------
  const u = G.u = G.u || {};
  const uni = (k, v) => { if (!u[k]) u[k] = { value: v }; };
  uni('uTemps', 0); uni('uVent', new T.Vector2(1, .35)); uni('uSoleilDir', new T.Vector3(-.55, .5, .45).normalize());
  uni('uSoleilCouleur', new T.Color(1, .82, .6)); uni('uNuit', 0);
  uni('uSoleilVue', new T.Vector3(0, 1, 0));
  // uSoleilCouleur porte l'intensité du soleil (la flore l'attend ainsi) ; uSoleilTeinte est la même couleur ramenée entre 0 et 1 (effets)
  uni('uSoleilTeinte', new T.Color(1, .82, .6)); // direction du soleil dans le repère de la caméra (translucidité)

  // saison (poids de printemps, été, automne, hiver), vague de lumière (x, z, avancée 0..1, force) et sa couleur, pluie
  uni('uSaison', new T.Vector4(1, 0, 0, 0)); uni('uOnde', new T.Vector4(0, 0, 1, 0)); uni('uOndeC', new T.Color(1, .8, .4)); uni('uPluie', 0);

  // ---------- outils ----------
  function RNG(s) { let a = s >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function h2(ix, iz) { let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function bruit(x, z) { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return lerp(lerp(h2(ix, iz), h2(ix + 1, iz), fx), lerp(h2(ix, iz + 1), h2(ix + 1, iz + 1), fx), fz); }
  function fbm2(x, z, o) { let a = .5, s = 0, n = 0; for (let i = 0; i < (o || 4); i++) { s += a * bruit(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= .5; } return s / n; }
  // bruit ondulé de l'ancien moteur : il fixe le relief, on le garde tel quel
  const n2 = (x, z) => Math.sin(x * .7 + Math.sin(z * .5) * 1.3) * .5 + Math.sin(z * .9 + x * .3) * .35 + Math.sin((x + z) * 1.7) * .12;
  const CC = {};
  function C(hex) { if (CC[hex]) return CC[hex]; const c = new T.Color(hex).convertSRGBToLinear(); return (CC[hex] = [c.r, c.g, c.b]); }
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mulC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  G.outils = {
    RNG, clamp, lisse, lerp, bruit, fbm2, n2, C, mixC, mulC,
    lin: h => new T.Color(h).convertSRGBToLinear(),
    easeIO: t => t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2,
    easeOut: t => 1 - (1 - t) ** 3,
    easeBack: t => { const c = 1.9; return 1 + (c + 1) * ((t - 1) ** 3) + c * ((t - 1) ** 2); }
  };

  // ---------- GLSL commun ----------
  G.GLSL = {
    BRUIT: `
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x), f.y); }
    float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
    float fbm3(vec2 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }`
  };

  // ---------- textures peintes dans des canvas (reprises de la direction A) ----------
  function toile(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, srgb) {
    const t = new T.CanvasTexture(c); t.encoding = srgb === false ? T.LinearEncoding : T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  // carte de normales déduite de la luminance d'un canvas (tuilable)
  function normales(c, k) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
    const out = toile(w, h), ctx = out.getContext('2d'), img = ctx.createImageData(w, h);
    const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (src[i] * .3 + src[i + 1] * .59 + src[i + 2] * .11) / 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (L(x + 1, y) - L(x - 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, il = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      img.data[i] = (-dx * il * .5 + .5) * 255; img.data[i + 1] = (dy * il * .5 + .5) * 255; img.data[i + 2] = (il * .5 + .5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return texture(out, false);
  }
  function raccord(ctx, w, h, x, y, m, fn) {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const X = x + ox * w, Y = y + oy * h;
      if (X < -m || X > w + m || Y < -m || Y > h + m) continue;
      ctx.save(); ctx.translate(X, Y); fn(ctx); ctx.restore();
    }
  }
  function taches(ctx, w, h, n, r0, r1, cols, alpha, rng) {
    for (let i = 0; i < n; i++) {
      const r = lerp(r0, r1, rng()), col = cols[Math.floor(rng() * cols.length)];
      raccord(ctx, w, h, rng() * w, rng() * h, r, c => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = alpha * (.5 + rng() * .5); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      });
    }
    ctx.globalAlpha = 1;
  }
  function grain(ctx, w, h, n, rng, a) {
    for (let i = 0; i < n; i++) { ctx.fillStyle = rng() < .5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')'; ctx.fillRect(rng() * w, rng() * h, 1 + rng(), 1 + rng()); }
  }
  function texSolHerbe(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(5), k = S / 512;
    x.fillStyle = '#3c4520'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 130, 20 * k, 80 * k, ['#4b5a26', '#2c3517', '#575a2e', '#44401f'], .55, r);
    for (let i = 0; i < 3200 * k; i++) {
      const a = r() * 6.28, l = (4 + r() * 11) * k, cols = ['#5f7a2c', '#4a6424', '#7d8a44', '#2f3d18', '#8c8650'];
      raccord(x, S, S, r() * S, r() * S, 16, q => { q.strokeStyle = cols[Math.floor(r() * 5)]; q.globalAlpha = .55; q.lineWidth = .8 + r() * 1.2; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * l, Math.sin(a) * l); q.stroke(); });
    }
    x.globalAlpha = 1; grain(x, S, S, 5000 * k, r, .06); return c;
  }
  function texTerre(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(8), k = S / 512;
    x.fillStyle = '#6b573d'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 150, 14 * k, 70 * k, ['#7c6849', '#55442d', '#877457', '#4a3b28', '#73623f'], .6, r);
    grain(x, S, S, 14000 * k, r, .1);
    for (let i = 0; i < 260 * k; i++) { // cailloux
      const rx = (1.5 + r() * r() * 8) * k, ry = rx * (.6 + r() * .4), a = r() * 3.14, col = ['#8f8572', '#7c7466', '#9a917f', '#6c6458'][Math.floor(r() * 4)];
      raccord(x, S, S, r() * S, r() * S, 12, q => {
        q.rotate(a); q.fillStyle = 'rgba(30,22,14,.55)'; q.beginPath(); q.ellipse(1.2, 1.6, rx * 1.1, ry * 1.1, 0, 0, 7); q.fill();
        q.fillStyle = col; q.beginPath(); q.ellipse(0, 0, rx, ry, 0, 0, 7); q.fill();
        q.fillStyle = 'rgba(255,255,255,.12)'; q.beginPath(); q.ellipse(-rx * .25, -ry * .3, rx * .5, ry * .4, 0, 0, 7); q.fill();
      });
    }
    for (let i = 0; i < 90 * k; i++) { // brindilles
      const a = r() * 6.28, l = (8 + r() * 22) * k;
      raccord(x, S, S, r() * S, r() * S, 30, q => { q.strokeStyle = r() < .5 ? '#3b2e1e' : '#9a8a68'; q.globalAlpha = .7; q.lineWidth = 1 + r(); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a) * l * .5 + 3, Math.sin(a) * l * .5, Math.cos(a) * l, Math.sin(a) * l); q.stroke(); });
    }
    x.globalAlpha = 1; return c;
  }
  function texRoche(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(21), k = S / 512;
    x.fillStyle = '#8c8475'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 120, 20 * k, 110 * k, ['#9d9585', '#746d5e', '#a59e8d', '#827763', '#6a655a'], .6, r);
    for (let i = 0; i < 34; i++) { // strates
      const y0 = r() * S, amp = (3 + r() * 9) * k, ph = r() * 6.28, lw = (.6 + r() * 2.4) * k, f = 1 + Math.floor(r() * 3);
      x.strokeStyle = 'rgba(58,52,44,' + (.25 + r() * .45) + ')'; x.lineWidth = lw; x.beginPath();
      for (let X = 0; X <= S; X += 8) { const Y = y0 + Math.sin(X / S * 6.283 * f + ph) * amp; if (X === 0) x.moveTo(X, Y); else x.lineTo(X, Y); }
      x.stroke();
      x.strokeStyle = 'rgba(210,204,190,.22)'; x.lineWidth = lw * .7; x.beginPath();
      for (let X = 0; X <= S; X += 8) { const Y = y0 + lw + 1 + Math.sin(X / S * 6.283 * f + ph) * amp; if (X === 0) x.moveTo(X, Y); else x.lineTo(X, Y); }
      x.stroke();
    }
    for (let i = 0; i < 80 * k; i++) { // fissures
      let a = 1.2 + r() * .8; const n = 6 + Math.floor(r() * 10);
      raccord(x, S, S, r() * S, r() * S, 90, q => { let qx = 0, qy = 0; q.strokeStyle = 'rgba(40,36,30,' + (.25 + r() * .35) + ')'; q.lineWidth = .5 + r() * 1.3; q.beginPath(); q.moveTo(0, 0); for (let j = 0; j < n; j++) { a += (r() - .5) * 1.2; qx += Math.cos(a) * 9 * k; qy += Math.sin(a) * 9 * k; q.lineTo(qx, qy); } q.stroke(); });
    }
    taches(x, S, S, 60, 4 * k, 16 * k, ['#c2c0a8', '#b59c4c', '#a9ad8e', '#d0cdbb'], .5, r); // lichens
    grain(x, S, S, 42000 * k * k, r, .13); return c;
  }
  const TEX = {};
  // Textures du sol et de la roche, créées une seule fois (taille réduite en qualité basse).
  G.textures = function (qualite) {
    if (TEX.pret) return TEX;
    const S = qualite === 0 ? 256 : 512;
    const cT = texTerre(S), cR = texRoche(S);
    TEX.solHerbe = texture(texSolHerbe(S)); TEX.terre = texture(cT); TEX.roche = texture(cR);
    TEX.terreN = normales(cT, 2.2); TEX.rocheN = normales(cR, 2.6);
    TEX.pret = true; return TEX;
  };
  // bruit doux et répétable pour les ombres de nuages
  let tNu = null;
  function nuages() {
    if (tNu) return tNu; const S = 64, d = new Uint8Array(S * S * 4), V = new Float32Array(S * S); let lo = 9, hi = -9;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0; [[4, .6], [8, .28], [16, .12]].forEach(([c, a], o) => { const X = x / S * c, Y = y / S * c, ix = Math.floor(X), iy = Math.floor(Y), fx = lisse(0, 1, X - ix), fy = lisse(0, 1, Y - iy), g = (i, j) => h2((i % c) + 31 * (o + 1), (j % c) + 17 * o); v += a * lerp(lerp(g(ix, iy), g(ix + 1, iy), fx), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), fx), fy); });
      V[y * S + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    V.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (v - lo) / (hi - lo) * 255; d[i * 4 + 3] = 255; });
    tNu = new T.DataTexture(d, S, S, T.RGBAFormat); tNu.wrapS = tNu.wrapT = T.RepeatWrapping; tNu.minFilter = tNu.magFilter = T.LinearFilter; tNu.needsUpdate = true; return tNu;
  }
  G.tex = { toile, texture, normales, nuages };

  // ---------- rendu : cible HDR, halo, ACES, étalonnage, vignette, anticrénelage ----------
  // Qualité 2 : cible flottante à 4 échantillons, ombres 2048, reflet. Qualité 1 : cible simple, FXAA, ombres 1024.
  // Qualité 0 : rendu direct (ACES du moteur), sans ombres ni reflet ni post-traitement.
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
  const ACES = `
    vec3 RRTAndODTFit( vec3 v ){ vec3 a = v * ( v + .0245786 ) - .000090537; vec3 b = v * ( .983729 * v + .4329510 ) + .238081; return a / b; }
    vec3 aces( vec3 c ){
      const mat3 mi = mat3( vec3( .59719, .07600, .02840 ), vec3( .35458, .90834, .13383 ), vec3( .04823, .01566, .83777 ) );
      const mat3 mo = mat3( vec3( 1.60475, -.10208, -.00327 ), vec3( -.53108, 1.10813, -.07276 ), vec3( -.07367, -.00605, 1.07602 ) );
      c = mi * c; c = RRTAndODTFit( c ); c = mo * c; return clamp( c, 0., 1. );
    }`;
  G.creerRendu = function (canvas) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    const GL2 = renderer.capabilities.isWebGL2;
    // beaucoup de téléphones n'ont que les cibles à demi-précision : elles suffisent
    const flottant = GL2 && !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.getContext().getExtension('EXT_color_buffer_half_float'));
    const mobile = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100;
    const qMax = flottant ? 2 : 0;
    const EXPO = .86;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;
    const R = { renderer, GL2, flottant, qMax, qualite: -1, expo: EXPO, mesures: { principal: { appels: 0, triangles: 0 }, ombres: { appels: 0, triangles: 0 }, reflet: { appels: 0, triangles: 0 } } };
    // la caméra des ombres ne voit que la couche 2 (les objets qui portent ombre) et regarde ailleurs : seul le soleil dessine
    const camOmbre = new T.PerspectiveCamera(10, 1, .1, 1); camOmbre.position.set(0, 1e4, 0); camOmbre.layers.set(2);
    const rtVide = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    let profOK = true, lisse4 = true, verifie = false;
    let rtA = null, rtB = null, rtC1 = null, rtC2 = null, post = null, larg = 2, haut = 2, dpr = 1, ech = 1;
    const camPlein = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scPlein = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; scPlein.add(quad);
    function passe(mat, cible) { quad.material = mat; renderer.setRenderTarget(cible); renderer.render(scPlein, camPlein); }
    function creerPost() {
      const sm = (un, f) => new T.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false });
      post = {
        clair: sm({ tC: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx;
          void main(){ vec3 c = ( texture2D( tC, vUv + uPx * vec2( -1., -1. ) ).rgb + texture2D( tC, vUv + uPx * vec2( 1., -1. ) ).rgb + texture2D( tC, vUv + uPx * vec2( -1., 1. ) ).rgb + texture2D( tC, vUv + uPx ).rgb ) * .25;
            c = min( c, vec3( 10. ) ); float l = dot( c, vec3( .3, .59, .11 ) ); gl_FragColor = vec4( c * smoothstep( 1.25, 2.8, l ), 1. ); }`),
        flou: sm({ tC: { value: null }, uDir: { value: new T.Vector2() } }, `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uDir;
          void main(){ vec3 c = texture2D( tC, vUv ).rgb * .227; c += ( texture2D( tC, vUv + uDir * 1.38 ).rgb + texture2D( tC, vUv - uDir * 1.38 ).rgb ) * .316; c += ( texture2D( tC, vUv + uDir * 3.23 ).rgb + texture2D( tC, vUv - uDir * 3.23 ).rgb ) * .07; gl_FragColor = vec4( c, 1. ); }`),
        // composition : halo, voile solaire, ACES, puis étalonnage de la direction C en version claire
        comp: sm({ tC: { value: null }, tL: { value: null }, tD: { value: null }, uProf: { value: 1 }, uBr: { value: 0 }, tN: { value: G.tex.nuages() }, tZ: { value: null }, uB: { value: new T.Vector4() }, uInv: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uSol: u.uSoleilDir, uTps: u.uTemps, uSaison: u.uSaison, uOnde: u.uOnde, uOndeC: u.uOndeC, uPluie: u.uPluie, uSolEcr: { value: new T.Vector2(.5, .5) }, uSolVis: { value: 0 }, uAspect: { value: 1 }, uExpo: { value: EXPO }, uNuit: u.uNuit },
          'varying vec2 vUv; uniform sampler2D tC; uniform sampler2D tL; uniform vec2 uSolEcr; uniform float uSolVis; uniform float uAspect; uniform float uExpo; uniform float uNuit; uniform sampler2D tD; uniform float uProf; uniform float uBr; uniform sampler2D tN; uniform sampler2D tZ; uniform vec4 uB; uniform mat4 uInv; uniform vec3 uCam; uniform vec3 uSol; uniform float uTps; uniform vec4 uSaison; uniform vec4 uOnde; uniform vec3 uOndeC; uniform float uPluie;' + ACES + `
          void main(){
            // l'alpha de l'image garde la part de brume : 1 = scène nue, 0 = nappe pleine. Saisons et ombres au sol s'effacent sous elle.
            vec4 img = texture2D( tC, vUv ); vec3 col = img.rgb, brut = col; float nu = uBr > .5 ? clamp( img.a, 0., 1. ) : 1.;
            // jeux de lumière posés sur l'image, sans aucun triangle : ombres de nuages qui glissent, trouées dorées, ombre portée de la brume
            float zd = texture2D( tD, vUv ).r;
            if( zd < .9999 && uProf > .5 ){
              vec4 w = uInv * vec4( vec3( vUv, zd ) * 2. - 1., 1.); vec3 p = w.xyz / w.w;
              vec3 nx = dFdx( p ), nz = dFdy( p );
              if( distance( p, uCam ) < 200. ){
                // saisons : les verts tournent à l'ocre en automne, la neige se pose sur ce qui regarde le ciel en hiver
                float lum = dot( col, vec3( .3, .59, .11 ) ), haut = smoothstep( -.55, -.25, p.y );
                float vert = smoothstep( .04, .4, ( col.g - max( col.r * .92, col.b ) ) / max( col.g, .001 ) ) * haut;
                float caduc = vert * ( 1. - smoothstep( .75, 1.15, col.b / max( col.r, .001 ) ) ); // les conifères, plus bleus, restent verts
                float ns = texture2D( tN, p.xz * .11 + p.y * .07 ).r;
                col = mix( col, col * vec3( 1.02, 1.10, .92 ) + vec3( .012, .0, .008 ), uSaison.x * vert * .8 );
                col = mix( col, mix( vec3( 1.75, .92, .22 ), vec3( 1.6, .52, .16 ), smoothstep( .35, .7, ns ) ) * lum * 1.15, uSaison.z * caduc * ( .55 + .4 * ns ) );
                col = mix( col, col * vec3( 1.2, 1.05, .76 ), uSaison.y * haut );
                if( uSaison.w > .01 ){
                  vec3 N = cross( nx, nz ); N /= max( length( N ), 1e-6 ); if( dot( N, uCam - p ) < 0. ) N = -N;
                  float ng = smoothstep( .30, .62, N.y + ( ns - .5 ) * .55 ) * haut * ( .62 + .38 * smoothstep( .25, .6, ns ) );
                  ng = max( ng, vert * ( .30 + .45 * ns ) );
                  col = mix( col, mix( vec3( lum ), col, .55 ), uSaison.w * haut * .6 );
                  col = mix( col, vec3( .80, .87, 1.0 ) * ( .42 + min( lum, .8 ) * 1.5 ) * mix( 1., .32, uNuit ), ng * uSaison.w * .82 );
                }
                // vague de lumière : un anneau qui court sur l'île quand une espèce passe un palier
                if( uOnde.w > .01 ){ float dz = distance( p.xz, uOnde.xy ) - uOnde.z * 17.; float an = exp( -dz * dz * .9 ) + .25 * exp( -max( -dz, 0. ) * .55 ) * step( dz, 0. ); col += uOndeC * an * ( 1. - uOnde.z ) * uOnde.w * haut * ( .10 + lum ); }
                col = mix( col, col * vec3( .52, .64, .84 ), uPluie ); brut = mix( brut, brut * vec3( .56, .66, .84 ), uPluie );
                vec2 q = p.xz - uSol.xz * p.y / max( uSol.y, .2 );
                float n = texture2D( tN, q * .021 + uTps * vec2( .0045, .0018 ) ).r * .7 + texture2D( tN, q * .058 - uTps * vec2( .002, .004 ) ).r * .3;
                float s = smoothstep( .36, .62, n ) * ( 1. - uNuit );
                col *= mix( vec3( .70, .76, .90 ), vec3( 1.13, 1.07, .95 ), mix( .72, s, 1. - uNuit ) ); brut *= mix( vec3( .78, .83, .94 ), vec3( 1.08, 1.04, .97 ), mix( .72, s, 1. - uNuit ) );
                if( uBr > .5 ){ vec2 o = ( p.xz + uSol.xz * 1.5 - uB.xy ) / uB.zw; float m = smoothstep( .15, .8, texture2D( tZ, o ).r ) * smoothstep( 2.6, .4, p.y ) * smoothstep( -1.2, -.4, p.y ); vec3 om = mix( vec3( 1. ), vec3( .52, .60, .80 ), m * ( 1. - uNuit * .6 ) ); col *= om; brut *= mix( vec3( 1. ), om, .85 ); }
                col = mix( brut, col, nu );
                col = mix( col, img.rgb, smoothstep( .2, .7, nu ) * ( 1. - smoothstep( .95, .995, nu ) ) ); // frange presque transparente : pas d'ombre, donc pas de liseré
              }
            }
            col += texture2D( tL, vUv ).rgb * .2;
            vec2 dv = ( vUv - uSolEcr ) * vec2( uAspect, 1. ); float d2 = dot( dv, dv );
            col += mix( vec3( 1., .7, .4 ), vec3( .5, .6, 1. ), uNuit ) * ( exp( -d2 * 2.4 ) * .05 + exp( -d2 * 14. ) * .09 ) * uSolVis;
            col = aces( col * uExpo / .6 );
            col = pow( col, vec3( 1. / 2.2 ) );
            float l = dot( col, vec3( .299, .587, .114 ) );
            col = mix( vec3( l ), col, 1.08 );
            col += ( 1. - smoothstep( 0., .45, l ) ) * vec3( -.010, .003, .020 );
            col += smoothstep( .55, 1., l ) * vec3( .022, .010, -.020 );
            col = mix( col, col * col * ( 3. - 2. * col ), .14 );
            float v = smoothstep( 1.3, .4, length( ( vUv - .5 ) * vec2( 1.15, 1. ) ) );
            col *= mix( .86, 1., v );
            gl_FragColor = vec4( clamp( col, 0., 1. ), 1. );
          }`),
        fxaa: sm({ tC: { value: null }, uPx: { value: new T.Vector2() } }, `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx;
          float lu( vec3 c ){ return dot( c, vec3( .299, .587, .114 ) ); }
          void main(){
            vec3 m = texture2D( tC, vUv ).rgb, nw = texture2D( tC, vUv + uPx * vec2( -1., -1. ) ).rgb, ne = texture2D( tC, vUv + uPx * vec2( 1., -1. ) ).rgb, sw = texture2D( tC, vUv + uPx * vec2( -1., 1. ) ).rgb, se = texture2D( tC, vUv + uPx ).rgb;
            float lm = lu( m ), lnw = lu( nw ), lne = lu( ne ), lsw = lu( sw ), lse = lu( se ), lmin = min( lm, min( min( lnw, lne ), min( lsw, lse ) ) ), lmax = max( lm, max( max( lnw, lne ), max( lsw, lse ) ) );
            vec2 dir = vec2( -( ( lnw + lne ) - ( lsw + lse ) ), ( lnw + lsw ) - ( lne + lse ) );
            float red = max( ( lnw + lne + lsw + lse ) * .03125, .0078125 ), rcp = 1. / ( min( abs( dir.x ), abs( dir.y ) ) + red );
            dir = clamp( dir * rcp, -8., 8. ) * uPx;
            vec3 a = .5 * ( texture2D( tC, vUv + dir * ( 1. / 3. - .5 ) ).rgb + texture2D( tC, vUv + dir * ( 2. / 3. - .5 ) ).rgb );
            vec3 b = a * .5 + .25 * ( texture2D( tC, vUv - dir * .5 ).rgb + texture2D( tC, vUv + dir * .5 ).rgb );
            float lb = lu( b ); gl_FragColor = vec4( ( lb < lmin || lb > lmax ) ? a : b, 1. );
          }`)
      };
    }
    function cibles() {
      [rtA, rtB, rtC1, rtC2].forEach(r => { if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } }); rtA = rtB = rtC1 = rtC2 = null;
      if (R.qualite === 0) return;
      const Wp = Math.max(2, Math.round(larg * dpr)), Hp = Math.max(2, Math.round(haut * dpr));
      const lin = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat };
      if (R.qualite === 2 && lisse4) { rtA = new T.WebGLMultisampleRenderTarget(Wp, Hp, Object.assign({ type: T.HalfFloatType }, lin)); rtA.samples = 4; }
      else {
        rtA = new T.WebGLRenderTarget(Wp, Hp, Object.assign({ type: T.HalfFloatType }, lin));
        rtB = new T.WebGLRenderTarget(Wp, Hp, Object.assign({ depthBuffer: false }, lin));
      }
      // sans texture de profondeur, three r128 donne 16 bits de profondeur aux cibles de rendu : l'eau et les plantes basses se chevauchent
      rtA.depthTexture = new T.DepthTexture(Wp, Hp, T.UnsignedIntType);
      rtC1 = new T.WebGLRenderTarget(Math.max(1, Wp >> 2), Math.max(1, Hp >> 2), Object.assign({ type: T.HalfFloatType, depthBuffer: false }, lin)); rtC2 = rtC1.clone();
      post.clair.uniforms.uPx.value.set(1 / Wp, 1 / Hp); post.fxaa.uniforms.uPx.value.set(1 / Wp, 1 / Hp);
    }
    // Définition : sur un petit écran dense, un rendu à 1 pixel par point serait flou. On vise un nombre de pixels, pas une densité.
    function densite() {
      const q = R.qualite, dev = window.devicePixelRatio || 1, vise = [7e5, 1.1e6, 1.7e6][q] || 7e5;
      dpr = Math.max(q === 2 ? Math.min(dev, 1.5) : 1, Math.min(dev, 2.5, Math.sqrt(vise / (larg * haut)))) * ech; if (mobile) dpr = Math.min(dpr, Math.sqrt(vise / (larg * haut)) * ech);
      renderer.setPixelRatio(dpr);
    }
    // Certains pilotes annoncent la recopie de profondeur des cibles anticrénelées sans la faire. On écrit une valeur connue et on la relit.
    function verifier() {
      if (verifie || !rtA) return; verifie = true;
      const gl = renderer.getContext(), px = new Uint8Array(4), t1 = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
      const me = new T.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: 'void main(){ gl_FragColor = vec4( 1. ); }', depthFunc: T.AlwaysDepth });
      const ml = new T.ShaderMaterial({ uniforms: { tD: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 vUv; uniform highp sampler2D tD; void main(){ float d = texture2D( tD, vec2( .5 ) ).r; gl_FragColor = vec4( abs( d - .5 ) < .02 ? 1. : 0., 0., 0., 1. ); }', depthTest: false, depthWrite: false });
      const lit = () => { passe(me, rtA); ml.uniforms.tD.value = rtA.depthTexture; passe(ml, t1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[0] > 128; };
      try { if (!lit()) { lisse4 = false; cibles(); if (!lit()) profOK = false; } } catch (e) { profOK = false; }
      renderer.setRenderTarget(null); me.dispose(); ml.dispose(); t1.dispose(); R.verif = { profondeur: profOK, anticrenelage: lisse4 };
    }
    R.definirQualite = function (q) {
      q = clamp(q, 0, qMax); if (q === R.qualite) return;
      R.qualite = q;
      densite();
      renderer.shadowMap.enabled = q > 0;
      if (q === 0) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPO; }
      else { renderer.toneMapping = T.NoToneMapping; if (!post) creerPost(); }
      renderer.setSize(larg, haut, false); cibles();
    };
    // définition de l'image (1 = pleine) : premier levier quand la carte graphique peine, avant de toucher aux modèles ou aux effets
    R.echelle = function (e) { if (e == null || e === ech) return ech; ech = e; const q = R.qualite; R.qualite = -1; R.definirQualite(q); return ech; };
    R.taille = function (w, h) { larg = Math.max(2, w); haut = Math.max(2, h); densite(); renderer.setSize(larg, haut, false); cibles(); };
    const _s = new T.Vector3(), mes = (cle, a, t) => { const m = R.mesures[cle]; m.appels = renderer.info.render.calls - a; m.triangles = renderer.info.render.triangles - t; };
    // o.ombres : refaire la carte d'ombres ; o.reflet(renderer) : passe du miroir d'eau ; o.brume : { carte, boite } si une nappe est présente
    R.rendre = function (scene, camera, o) {
      o = o || {};
      const inf = renderer.info; inf.reset();
      R.mesures.tout = { appels: 0, triangles: 0 };
      if (renderer.shadowMap.enabled && o.ombres) { // ombres seules d'abord : leur cadence et leurs modèles (allégés) ne dépendent pas de l'image
        renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rtVide); renderer.render(scene, camOmbre); mes('ombres', 0, 0); if (o.apresOmbres) o.apresOmbres();
      } else R.mesures.ombres.appels = R.mesures.ombres.triangles = 0;
      let a = inf.render.calls, t = inf.render.triangles;
      if (R.qualite === 0) {
        renderer.setRenderTarget(null); renderer.render(scene, camera); mes('principal', a, t); R.mesures.reflet.appels = R.mesures.reflet.triangles = 0;
        R.mesures.tout = { appels: inf.render.calls, triangles: inf.render.triangles }; return;
      }
      renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 1); renderer.render(scene, camera); mes('principal', a, t);
      a = inf.render.calls; t = inf.render.triangles;
      if (o.reflet) { o.reflet(renderer); mes('reflet', a, t); } else R.mesures.reflet.appels = R.mesures.reflet.triangles = 0;
      R.mesures.tout = { appels: inf.render.calls, triangles: inf.render.triangles };
      { // la composition lit la profondeur (ombres de nuages, saisons) et la carte de la brume (ombre portée au sol)
        const c = post.comp.uniforms; c.tD.value = rtA.depthTexture; c.uProf.value = profOK ? 1 : 0; c.uCam.value.copy(camera.position); c.uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
        c.uBr.value = o.brume ? 1 : 0; if (o.brume) { c.tZ.value = o.brume.carte; c.uB.value.copy(o.brume.boite); }
      }
      const p = post;
      p.clair.uniforms.tC.value = rtA.texture; passe(p.clair, rtC1);
      for (let i = 0; i < 2; i++) {
        p.flou.uniforms.tC.value = rtC1.texture; p.flou.uniforms.uDir.value.set((1 + i * 1.6) / rtC1.width, 0); passe(p.flou, rtC2);
        p.flou.uniforms.tC.value = rtC2.texture; p.flou.uniforms.uDir.value.set(0, (1 + i * 1.6) / rtC1.height); passe(p.flou, rtC1);
      }
      const un = p.comp.uniforms; un.tC.value = rtA.texture; un.tL.value = rtC1.texture; un.uAspect.value = camera.aspect;
      _s.copy(camera.position).addScaledVector(u.uSoleilDir.value, 100).project(camera);
      un.uSolEcr.value.set(_s.x * .5 + .5, _s.y * .5 + .5); un.uSolVis.value = _s.z < 1 ? 1 : 0;
      if (R.qualite === 2 && lisse4) passe(p.comp, null);
      else { passe(p.comp, rtB); p.fxaa.uniforms.tC.value = rtB.texture; passe(p.fxaa, null); }
    };
    R.mobile = mobile; R.definirQualite(mobile ? Math.min(1, qMax) : qMax); // un téléphone démarre en qualité moyenne : fluide d'abord
    verifier();
    return R;
  };

  // =====================================================================================
  // Remplaçants minimaux des lots 2 et 3 : formes simples, mêmes interfaces que le contrat.
  // Ils servent tant que js/moteur/flore.js, faune.js et effets.js ne sont pas chargés,
  // et de filet de sécurité si l'un d'eux échoue à s'initialiser.
  // =====================================================================================
  function fusion(parts) { // parts : [géométrie, couleur hex] ; fusionne en une géométrie à sommets colorés
    let n = 0; const gs = parts.map(p => { const g = p[0].index ? p[0].toNonIndexed() : p[0]; n += g.attributes.position.count; return g; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Co = new Float32Array(n * 3); let k = 0;
    gs.forEach((g, i) => {
      const c = C(parts[i][1]), m = g.attributes.position.count;
      P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, k * 2);
      for (let j = 0; j < m; j++) { const y = g.attributes.position.getY(j), s = .82 + .3 * clamp(y * 1.2, 0, 1); Co[(k + j) * 3] = c[0] * s; Co[(k + j) * 3 + 1] = c[1] * s; Co[(k + j) * 3 + 2] = c[2] * s; }
      k += m;
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(Co, 3)); g.computeBoundingSphere(); return g;
  }
  const forme = (g, sx, sy, sz, tx, ty, tz) => { g.scale(sx, sy, sz); g.translate(tx || 0, ty || 0, tz || 0); return g; };
  function floreSimple() {
    // id : [type, hauteur, emprise, vert, couleur de la fleur ou du fruit]
    const DEF = {
      polytric: ['herbe', .12, .26, '#4e8f2e', '#c98a3a'], trefle: ['herbe', .15, .2, '#4aa83f', '#f6f1e6'], pissenlit: ['herbe', .34, .2, '#4f9a35', '#ffcc1f'], ortie: ['herbe', .62, .2, '#2f6e2a', '#3a7a31'],
      dactyle: ['herbe', .7, .2, '#73b23a', '#b9a95a'], luzerne: ['herbe', .42, .2, '#4f9c3c', '#7b62c9'], sauge: ['herbe', .5, .18, '#5c8f3e', '#6b4fd0'], marguerite: ['herbe', .42, .16, '#4f8f35', '#ffffff'], coquelicot: ['herbe', .5, .16, '#4f8f35', '#e8392a'],
      roseau: ['herbe', 1.5, .22, '#9cbf4a', '#a5835a'], massette: ['herbe', 1.25, .2, '#6e9a3a', '#6b4226'], iris: ['herbe', .74, .2, '#4f9a3c', '#f4c419'], nenuphar: ['flottante', .12, .34, '#3f8f3a', '#fdfbf5'],
      aubepine: ['arbuste', 1.1, .7, '#5c9e3e', '#fff6ea'], noisetier: ['arbuste', 1.1, .7, '#79b04a', '#d9c24a'], sureau: ['arbuste', 1.1, .7, '#4f8f3a', '#f4ecc8'], prunellier: ['arbuste', 1.1, .7, '#3f6f34', '#3b3f73'],
      chene: ['arbre', 3, 1.4, '#3f8f3f', '#6b4a2f'], hetre: ['arbre', 3.3, 1.1, '#6aae36', '#8c8579'], lierre: ['herbe', .2, .15, '#2f5f2a', '#2f5f2a'], ail: ['herbe', .24, .2, '#3e9a43', '#ffffff'],
      saule: ['arbre', 2.5, 1.5, '#7fb553', '#7a6a50'], aulne: ['arbre', 3.2, .9, '#3f7d3a', '#4f4238'], peuplier: ['arbre', 4.2, .7, '#6fae4a', '#8a8275'], reine: ['herbe', .9, .18, '#5e8a3a', '#f3ead0'],
      sapin: ['arbre', 2.8, 1, '#2a6545', '#5a3e2b'], myrtille: ['arbuste', .5, .35, '#4c7f3a', '#3d4f9c'], gentiane: ['herbe', .9, .15, '#6e9a3a', '#f0c02c'], arnica: ['herbe', .36, .14, '#5e8a3a', '#f5a623'],
      sphaigne: ['herbe', .1, .32, '#a8c046', '#c3604f'], linaigrette: ['herbe', .55, .12, '#7a8a3a', '#ffffff'], canneberge: ['herbe', .1, .18, '#5d7a34', '#c8212f'], drosera: ['herbe', .08, .12, '#d6483a', '#ffd9cc']
    };
    const especes = {}, geos = {}, mats = {};
    for (const id in DEF) { const d = DEF[id]; especes[id] = { type: d[0], hauteur: d[1], emprise: d[2], rayonClic: d[0] === 'arbre' ? d[2] * .8 : d[0] === 'arbuste' ? d[2] * .8 : Math.max(.2, d[2]) }; }
    function geometrie(id, lod) {
      const k = id + lod; if (geos[k]) return geos[k];
      const d = DEF[id], h = d[1], r = d[2], s = lod ? 4 : 7, parts = [];
      if (d[0] === 'arbre') {
        parts.push([forme(new T.CylinderGeometry(r * .09, r * .14, h * .5, lod ? 5 : 8), 1, 1, 1, 0, h * .25), d[4]]);
        if (id === 'sapin') [[1, .4, .28], [.75, .38, .5], [.5, .34, .72]].forEach(q => parts.push([forme(new T.ConeGeometry(r * q[0], h * q[1], lod ? 6 : 10), 1, 1, 1, 0, h * q[2] + h * .1), d[3]]));
        else [[0, .68, 0, 1], [.45, .6, .2, .7], [-.4, .62, -.2, .72]].forEach(q => parts.push([forme(new T.IcosahedronGeometry(1, lod ? 0 : 1), r * q[3], h * .3 * q[3], r * q[3], r * q[0], h * q[1], r * q[2]), d[3]]));
      } else if (d[0] === 'arbuste') {
        [[0, .45, 0, 1], [.5, .38, .1, .75], [-.45, .4, -.1, .78]].forEach(q => parts.push([forme(new T.IcosahedronGeometry(1, lod ? 0 : 1), r * q[3], h * .5 * q[3], r * q[3], r * q[0], h * q[1], r * q[2]), d[3]]));
        if (!lod) for (let i = 0; i < 8; i++) { const a = i * 2.4, b = .4 + (i % 3) * .35; parts.push([forme(new T.IcosahedronGeometry(1, 0), .06, .06, .06, Math.cos(a) * Math.sin(b) * r, h * .45 + Math.cos(b) * h * .45, Math.sin(a) * Math.sin(b) * r), d[4]]); }
      } else if (d[0] === 'flottante') {
        parts.push([forme(new T.CylinderGeometry(1, 1, 1, lod ? 8 : 16), r, .02, r, 0, .01), d[3]]);
        parts.push([forme(new T.IcosahedronGeometry(1, 0), .09, .07, .09, .06, .07, .04), d[4]]);
      } else if (h < .2) {
        parts.push([forme(new T.IcosahedronGeometry(1, lod ? 0 : 1), r, h * .7, r, 0, h * .3), d[3]]);
        parts.push([forme(new T.IcosahedronGeometry(1, 0), .04, .04, .04, r * .3, h, 0), d[4]]);
      } else {
        parts.push([forme(new T.ConeGeometry(1, 1, s), Math.min(r * .6, .11), h, Math.min(r * .6, .11), 0, h * .5), d[3]]);
        if (!lod) parts.push([forme(new T.ConeGeometry(1, 1, 5), .07, h * .7, .07, .1, h * .35, .05), d[3]]);
        parts.push([forme(new T.IcosahedronGeometry(1, 0), .075, .075, .075, 0, h), d[4]]);
      }
      return (geos[k] = fusion(parts));
    }
    const vent = m => {
      m.onBeforeCompile = sh => {
        sh.uniforms.uTemps = u.uTemps; sh.uniforms.uVent = u.uVent;
        sh.vertexShader = 'uniform float uTemps; uniform vec2 uVent;\n' + sh.vertexShader.replace('#include <project_vertex>', `
          vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          mvPosition = modelMatrix * mvPosition;
          { float w = max( transformed.y, 0. ) * .06, g = sin( mvPosition.x * .35 + mvPosition.z * .22 - uTemps * 1.1 ) * .6 + sin( mvPosition.x * .9 - mvPosition.z * .6 - uTemps * 1.9 ) * .25; mvPosition.xz += uVent * ( g + .35 ) * w; }
          mvPosition = viewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`);
      };
      m.customProgramCacheKey = () => 'ventSimple';
      return m;
    };
    let mHerbe = null; const gHerbe = [];
    return {
      simple: true,
      init() {}, especes, geometrie,
      materiau(id) { return mats[id] || (mats[id] = vent(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, flatShading: true }))); },
      herbe(lod) {
        if (!gHerbe[lod]) {
          const parts = []; for (let i = 0; i < (lod ? 2 : 4); i++) { const a = i * 1.9; parts.push([forme(new T.ConeGeometry(1, 1, 3), .035, .34 + i * .04, .035, Math.cos(a) * .07, .17, Math.sin(a) * .07), '#ffffff']); }
          gHerbe[lod] = fusion(parts);
        }
        mHerbe = mHerbe || vent(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 }));
        return { geometrie: gHerbe[lod], materiau: mHerbe };
      },
      solTeinte(b) { return new T.Color({ friche: '#a9a252', prairie: '#5f9a35', mare: '#4f8f38', bocage: '#55953a', foret: '#3f7a30', ripisylve: '#4f8f40', tourbiere: '#8a8a3c', montagne: '#6a9a45' }[b] || '#5f9a35').convertSRGBToLinear(); }
    };
  }
  function fauneSimple() {
    const COL = { machaon: ['#f6d34a', '#1d1a16', .16], bourdon: ['#f2c230', '#1f1a14', .1], libellule: ['#2a78d6', '#3ac0e8', .14], grenouille: ['#6aab3c', '#c9df8a', .14], herisson: ['#6e5236', '#d7b28a', .22], mesange: ['#f2d34a', '#1d1d1d', .11], chevreuil: ['#a8653a', '#f3ede2', .5] };
    return {
      simple: true, init() {},
      creer(id) {
        const c = COL[id] || COL.bourdon, r = c[2], g = new T.Group();
        const m = new T.Mesh(fusion([[forme(new T.IcosahedronGeometry(1, 1), r, r * .7, r * 1.3, 0, id === 'chevreuil' ? .75 : r * .7, 0), c[0]], [forme(new T.IcosahedronGeometry(1, 0), r * .5, r * .5, r * .5, 0, id === 'chevreuil' ? 1.15 : r * .9, r * 1.2), c[1]]]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, flatShading: true }));
        if (id === 'chevreuil') [[.2, .3], [.2, -.3], [-.2, .3], [-.2, -.3]].forEach(q => m.add(new T.Mesh(forme(new T.CylinderGeometry(.04, .04, .6, 5), 1, 1, 1, q[0], .3, q[1]), m.material)));
        m.castShadow = true; g.add(m);
        const vol = id === 'machaon' || id === 'bourdon' || id === 'libellule' || id === 'mesange'; let ph = Math.random() * 6;
        return { objet: g, rayonClic: Math.max(.25, r * 1.6), maj(t, dt, survol) { if (RM) return; m.position.y = vol ? Math.sin(t * 3 + ph) * .08 * (1 - survol) : 0; if (vol) { m.position.x = Math.sin(t * .6 + ph) * .8 * (id === 'mesange' ? .2 : 1); m.position.z = Math.cos(t * .45 + ph) * .6 * (id === 'mesange' ? .2 : 1); } } };
      }
    };
  }
  function effetsSimples() {
    const E = G.outils, ico = new T.IcosahedronGeometry(1, 1);
    return {
      simple: true, init() {},
      brume(o) {
        const grp = new T.Group(), F = {}, m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), rng = RNG(7);
        for (const b in o.zones) {
          const base = [];
          o.zones[b].forEach(z => { const n = Math.max(1, Math.round(z.r * z.r * 1.1)); for (let i = 0; i < n; i++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * z.r, x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d; base.push({ x, z: zz, y: o.hauteurSol(x, zz) + .4 + rng() * 2.2, s: .9 + rng() * .6, ph: rng() * 6.28 }); } });
          const mat = new T.MeshStandardMaterial({ color: new T.Color('#f3e6d0').convertSRGBToLinear(), emissive: new T.Color('#f7e7cf').convertSRGBToLinear(), emissiveIntensity: .45, transparent: true, opacity: .94, roughness: 1, depthWrite: false });
          const im = new T.InstancedMesh(ico, mat, base.length); im.renderOrder = 2; im.frustumCulled = false; grp.add(im);
          F[b] = { im, mat, base, a: 1, clr: null, sale: true };
        }
        return {
          objet: grp,
          opacite(b, a) { const f = F[b]; if (f && f.a !== a) { f.a = a; f.sale = true; } },
          clairiere(b, x, z, r) { const f = F[b]; if (f) { f.clr = r > 0 ? { x, z, r } : null; f.sale = true; } },
          maj(t) {
            for (const b in F) {
              const f = F[b]; f.im.visible = f.a > .01; if (!f.im.visible || (RM && !f.sale)) continue; f.sale = false;
              f.mat.opacity = .94 * Math.pow(f.a, 1.6); f.mat.emissiveIntensity = .45 * (1 - u.uNuit.value * .7);
              const up = (1 - f.a) * 1.2, gs = 1 + (1 - f.a) * .35;
              f.base.forEach((b0, i) => {
                const clr = f.clr ? clamp((Math.hypot(b0.x - f.clr.x, b0.z - f.clr.z) - f.clr.r) / 2.5, 0, 1) : 1, k = b0.s * gs * clr;
                p.set(b0.x + (RM ? 0 : Math.sin(t * .25 + b0.ph) * .25), b0.y + up, b0.z); s.set(k * 1.2, k * .75, k); m4.compose(p, q, s); f.im.setMatrixAt(i, m4);
              });
              f.im.instanceMatrix.needsUpdate = true;
            }
          }
        };
      },
      chantier(b, o) {
        const g = new T.Group(), y = o.hauteurSol(o.x, o.z), bois = new T.MeshStandardMaterial({ color: 0x8a6a44, roughness: .9 });
        const post = new T.Mesh(new T.CylinderGeometry(.07, .07, 4.4, 6), bois); post.position.set(o.x, y + 2.2, o.z); g.add(post);
        const board = new T.Mesh(new T.BoxGeometry(1.7, .85, .08), new T.MeshStandardMaterial({ color: 0xf2b33d, roughness: .8 })); board.position.set(o.x, y + 4.1, o.z); g.add(board);
        const tas = new T.Mesh(ico, new T.MeshStandardMaterial({ color: 0x7d5033, roughness: 1 })); tas.position.set(o.x + 1.4, y, o.z + .8); g.add(tas);
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        return { objet: g, maj(t, dt, p) { tas.scale.set(.2 + p * .9, .1 + p * .5, .2 + p * .8); if (!RM) board.rotation.y = Math.sin(t * 1.5) * .15; }, fin() {} };
      },
      orogenese(o) {
        const g = new T.Group(), bx = new T.BoxGeometry(1, 1, 1);
        const A = new T.Mesh(bx, new T.MeshStandardMaterial({ color: 0x9a7a58, roughness: 1 })), B = new T.Mesh(bx, new T.MeshStandardMaterial({ color: 0x5f7385, roughness: 1 }));
        A.scale.set(26, 2, 27); B.scale.set(26, 2, 27); g.add(A, B);
        const BEATS = [0, 2.6, 8, 12.5, 17, 21]; let tt = 0;
        const R = {
          objet: g, fini: false,
          maj(t, dt) {
            tt += dt * (RM ? 3 : 1);
            const kp = E.easeIO(clamp((tt - 2.6) / 5.6, 0, 1)), ko = E.easeIO(clamp((tt - 17) / 3, 0, 1));
            A.position.set(-30 + kp * 26, -9.5 - ko * 8, 0); B.position.set(44 - kp * 22, -9.5 - kp * 1.4 - ko * 8, 0); B.rotation.z = kp * .22;
            o.definirMontagne(E.easeIO(clamp((tt - 8) / 9, 0, 1)));
            o.secousse(RM ? 0 : Math.sin(clamp((tt - 8) / 9, 0, 1) * Math.PI) * .16);
            if (tt >= 25) R.fini = true;
            let e = 0; for (let i = 0; i < BEATS.length; i++) if (tt >= BEATS[i]) e = i; return e;
          }
        };
        return R;
      },
      ambiance(o) {
        const n = 160, P = new Float32Array(n * 3), rng = RNG(3), e = o.emprise;
        for (let i = 0; i < n; i++) { P[i * 3] = lerp(e.x0, e.x1, rng()); P[i * 3 + 1] = .3 + rng() * 4.2; P[i * 3 + 2] = lerp(e.z0, e.z1, rng()); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3));
        const pts = new T.Points(geo, new T.PointsMaterial({ color: new T.Color(2.2, 2, 1.3), size: .07, transparent: true, opacity: .8, depthWrite: false })); pts.frustumCulled = false;
        return { objet: pts, maj(t, dt) { if (RM) return; const A = geo.attributes.position; for (let i = 0; i < n; i++) { let y = A.getY(i) + dt * .12; if (y > 4.8) y = .3; A.setY(i, y); A.setX(i, A.getX(i) + Math.sin(t * .8 + i) * dt * .1); } A.needsUpdate = true; } };
      }
    };
  }
  G.remplacants = { flore: floreSimple, faune: fauneSimple, effets: effetsSimples };
})();
