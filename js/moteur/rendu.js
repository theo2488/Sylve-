// Sylve, moteur 3D : rendu, cibles, post-traitement et adaptation aux appareils.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T) return;
  const { clamp } = G.outils, u = G.u;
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
})();
