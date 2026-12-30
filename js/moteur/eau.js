// Sylve, moteur 3D, lot 1 : l'eau (mare, rivière, gouilles de la tourbière).
// Eau de la direction A : Fresnel, reflet du ciel, reflet plan pour la mare, transparence selon la profondeur.
// La mare se remplit, la rivière s'écoule depuis sa source et la tourbière se gorge d'eau, comme dans l'ancien moteur.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const u = G.u, { clamp } = G.outils, WATER_Y = G.WATER_Y;

  const VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const ONDES = `
    vec3 ondes( vec2 p, float force ){
      vec2 q = p * 2.6 + vec2( uTemps * .07, uTemps * .045 ), q2 = p * 7.1 - vec2( uTemps * .05, uTemps * .09 );
      float e = .06, h0 = fbm3( q ) + fbm3( q2 ) * .35;
      float hx = fbm3( q + vec2( e, 0. ) ) + fbm3( q2 + vec2( e, 0. ) ) * .35, hz = fbm3( q + vec2( 0., e ) ) + fbm3( q2 + vec2( 0., e ) ) * .35;
      return normalize( vec3( -( hx - h0 ) / e * force, 1., -( hz - h0 ) / e * force ) );
    }`;
  // Usure de l'eau : uUsure.x = verdissement (algues, eau opaque, reflet qui s'éteint), uUsure.y = trouble (terre en suspension, vase au bord).
  // Tout ce code est derrière « #ifdef USURE », posé sur le matériau par E.usure seulement quand l'eau est usée : en bon état, le shader
  // est mot pour mot celui d'avant et ne paie rien (ni le film d'algues de eauUsee, ni la vase au bord du plan d'eau : deux bruits).
  // Le film d'algues ne dépend pas du temps : rien ne bouge en plus.
  const USURE = `
    #ifdef USURE
    uniform vec2 uUsure;
    vec3 eauUsee( vec3 corps, vec2 p, float nuit, vec2 us ){
      float film = smoothstep( .38, .7, fbm3( p * 1.9 + 4. ) );
      corps = mix( corps, mix( vec3( .105, .21, .035 ), vec3( .21, .34, .06 ), film ) * nuit, us.x * .94 );
      return mix( corps, mix( vec3( .30, .215, .115 ), vec3( .40, .30, .17 ), film ) * nuit, us.y * .95 );
    }
    #endif
    `;
  const FS_PLAN = () => 'varying vec3 vW; uniform sampler2D tH; uniform sampler2D tMir; uniform mat4 uMirM; uniform float uMir; uniform float uEau; uniform vec3 uOrigine; uniform vec4 uBoite; uniform vec3 uCentre; uniform float uMonte; uniform float uGel;' + G.GLSL.CIEL + ONDES + USURE + `
    float n2( vec2 p ){ return sin( p.x * .7 + sin( p.y * .5 ) * 1.3 ) * .5 + sin( p.y * .9 + p.x * .3 ) * .35 + sin( ( p.x + p.y ) * 1.7 ) * .12; }
    void main(){
      vec3 L = vW - uOrigine;
      vec3 N = ondes( L.xz, .045 );
      #ifndef TOURBE
        // remplissage (uMonte > 0) : des rides concentriques partent du milieu de la cuvette
        vec2 dC = L.xz - uCentre.xy; float rC = length( dC ) + .001;
        float ride = sin( rC * 6.5 - uTemps * 4.2 ) * uMonte * smoothstep( 0., .5, rC );
        N = normalize( N + vec3( dC.x, 0., dC.y ) / rC * ride * .16 );
      #endif
      vec3 V = normalize( cameraPosition - vW );
      float F = .025 + .975 * pow( 1. - max( dot( N, V ), 0. ), 5. );
      vec3 R = reflect( -V, N ); R.y = abs( R.y );
      vec3 refl = ciel( R, 0. );
      #ifdef TOURBE
        float g = -.1 + n2( L.xz * 2. ) * .05;
        float prof = max( uEau - g, 0. );
        float opa = 1. - exp( -prof * 46. );
        vec3 corps = mix( vec3( .11, .08, .04 ), vec3( .04, .03, .02 ), smoothstep( 0., .05, prof ) ) * ( 1. - uNuit * .7 );
        float bord = smoothstep( 0., .006, prof ) * smoothstep( uCentre.z, uCentre.z - .5, length( L.xz - uCentre.xy ) );
        float lis = ( 1. - smoothstep( .004, .02, prof ) ) * uMonte; // l'eau qui gagne : un liseré clair au bord des gouilles
      #else
        if( uMir > .5 ){ vec4 mc = uMirM * vec4( vW, 1. ); vec2 mu = mc.xy / mc.w + N.xz * .05; vec4 mt = texture2D( tMir, clamp( mu, .002, .998 ) ); refl = mix( refl, mt.rgb, mt.a ); }
        float g = texture2D( tH, ( L.xz - uBoite.xy ) / uBoite.zw ).r * 1.75 - 1.5;
        float prof = max( uEau - g, 0. );
        float lis = smoothstep( 0., .03, prof ) * ( 1. - smoothstep( .04, .16, prof ) ) * uMonte * .6 + ride * .12; // liseré humide : la ligne d'eau qui monte sur la berge
        float opa = 1. - exp( -prof * 3.2 );
        vec3 corps = mix( vec3( .10, .13, .07 ), vec3( .03, .068, .062 ), smoothstep( 0., .8, prof ) ) * ( 1. - uNuit * .7 );
        float bord = smoothstep( 0., .035, prof ) * smoothstep( uCentre.z, uCentre.z - .5, length( dC * vec2( .8, 1. ) ) );
      #endif
      #ifdef USURE
        float use = max( uUsure.x, uUsure.y ), terne = 1. - max( uUsure.x * .8, uUsure.y * .93 );
        corps = eauUsee( corps, L.xz, 1. - uNuit * .7, uUsure ); opa = mix( opa, 1., min( 1., use * 1.5 ) );
        // eau trouble : la vase affleure au bord, la rive avance (second bruit, seulement si l'eau est trouble)
        if( uUsure.y > 0. ) corps = mix( corps, vec3( .38, .31, .20 ) * ( 1. - uNuit * .7 ), uUsure.y * ( 1. - smoothstep( .03, .34, prof + ( fbm3( L.xz * 2.3 ) - .5 ) * .22 ) ) );
        F *= terne;
      #endif
      vec3 col = mix( corps, refl, F );
      #ifdef USURE
        col += mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 420. ) * mix( 18., 4., uNuit ) * terne;
      #else
        col += mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 420. ) * mix( 18., 4., uNuit );
      #endif
      float a = mix( opa * .93, 1., F ) * bord;
      col = mix( col, vec3( .62, .58, .47 ) * ( 1. - uNuit * .7 ), lis * .55 ); a = max( a, lis * .4 * bord );
      if( uGel > .01 ){ // glace mince : elle prend au bord et gagne vers le large, sans jamais tout couvrir ; fêlures et givre
        float gn = fbm3( L.xz * .55 + 7. ), gf = fbm3( L.xz * 2.6 + 2. );
        #ifdef TOURBE
          float pr = gn * 1.1 + gf * .1;
        #else
          float pr = 1.02 - smoothstep( .0, .95, prof ) * .62 + ( gn - .5 ) * 1.1 + ( gf - .5 ) * .12;
        #endif
        float k = smoothstep( 1.16 - uGel * .62, 1.22 - uGel * .62, pr ), fel = smoothstep( .035, .0, abs( gf - .5 ) );
        vec3 gl = mix( vec3( .30, .38, .44 ), vec3( .60, .66, .74 ), clamp( gf * .75 + fel * .35, 0., 1. ) ) * ( 1. - uNuit * .8 );
        #ifdef USURE
          gl = mix( gl, corps * 1.6, max( uUsure.x, uUsure.y ) * .45 );
        #endif
        col = mix( col, gl, k * .86 ); a = max( a, k * .93 * bord );
      }
      gl_FragColor = vec4( col, a );
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`;
  const FS_RIVIERE = () => 'varying vec3 vW; varying vec2 vR; uniform float uAvance; uniform float uLong;' + G.GLSL.CIEL + USURE + `
    void main(){
      if( vR.x > uAvance ) discard;
      float s = vR.x * uLong, c = abs( vR.y );
      // front : une langue arrondie (le fil de l'eau devance les rives), bordée d'écume
      float fr = uAvance - c * c * 1.1 / uLong, df = ( fr - vR.x ) * uLong;
      if( df < 0. ) discard;
      vec2 q = vec2( vR.y * 1.6, s * 1.3 - uTemps * .55 ), q2 = vec2( vR.y * 4.2 + 3., s * 3.4 - uTemps * 1.1 );
      float e = .07, h0 = fbm3( q ) + fbm3( q2 ) * .4;
      float hx = fbm3( q + vec2( e, 0. ) ) + fbm3( q2 + vec2( e, 0. ) ) * .4, hz = fbm3( q + vec2( 0., e ) ) + fbm3( q2 + vec2( 0., e ) ) * .4;
      vec3 N = normalize( vec3( -( hx - h0 ) / e * .07, 1., -( hz - h0 ) / e * .07 ) );
      vec3 V = normalize( cameraPosition - vW );
      float F = .03 + .97 * pow( 1. - max( dot( N, V ), 0. ), 5. );
      vec3 R = reflect( -V, N ); R.y = abs( R.y );
      vec3 corps = mix( vec3( .10, .14, .10 ), vec3( .035, .07, .065 ), smoothstep( .9, .2, c ) ) * ( 1. - uNuit * .7 );
      #ifdef USURE
        // à l'embouchure, l'usure s'efface : la rivière rejoint l'étang sans y dessiner un rectangle opaque
        vec2 us = uUsure * ( 1. - smoothstep( .8, .98, vR.x ) );
        float use = max( us.x, us.y ), terne = 1. - max( us.x * .8, us.y * .93 );
        corps = eauUsee( corps, vec2( vR.y * 1.2, s * .8 ), 1. - uNuit * .7, us );
        F *= terne;
      #endif
      vec3 col = mix( corps, ciel( R, 0. ), F );
      #ifdef USURE
        col += mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 300. ) * mix( 12., 3., uNuit ) * terne;
      #else
        col += mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 300. ) * mix( 12., 3., uNuit );
      #endif
      float ecume = smoothstep( .6, .82, fbm3( vec2( vR.y * 3.5, s * 2.6 - uTemps * 1.3 ) ) ) * ( .25 + .75 * smoothstep( .35, .95, c ) );
      float tete = ( 1. - smoothstep( .15, .8, df ) ) * ( .55 + .45 * fbm3( vec2( vR.y * 5., s * 4. - uTemps * 2. ) ) ) * step( uAvance, 1.05 );
      ecume = max( ecume, tete );
      #ifdef USURE
        col = mix( col, mix( vec3( 1.25, 1.25, 1.2 ), vec3( .62, .52, .36 ), us.y ) * ( 1. - uNuit * .75 ), ecume * .42 + tete * .3 );
        float a = mix( mix( .62, .97, use ), 1., max( F, ecume * .6 ) ) * smoothstep( 1., .82, c ) * smoothstep( 0., .12, df );
      #else
        col = mix( col, vec3( 1.25, 1.25, 1.2 ) * ( 1. - uNuit * .75 ), ecume * .42 + tete * .3 );
        float a = mix( .62, 1., max( F, ecume * .6 ) ) * smoothstep( 1., .82, c ) * smoothstep( 0., .12, df );
      #endif
      gl_FragColor = vec4( col, a );
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`;

  G.eau = {
    creer(geo, terrain, o) {
      const grp = new T.Group(), simple = o.qualite === 0 ? { CIEL_SIMPLE: 1 } : {};
      const height = geo.height, bo = terrain.boite;
      const commun = () => ({ uSoleilDir: u.uSoleilDir, uTemps: u.uTemps, uNuit: u.uNuit, uUsure: { value: new T.Vector2() } });
      const E = { objet: grp, mare: null, riviere: null, tourbe: null, courbe: null, pondK: 1, pondT: 1, streamK: 1, streamT: 1, peatK: 1, peatT: 1 };
      let mPlan = null, rtMir = null, mirCam = null;
      const planU = (eau, centre) => Object.assign(commun(), { tH: { value: terrain.texH }, tMir: { value: null }, uMirM: { value: new T.Matrix4() }, uMir: { value: 0 }, uEau: { value: eau }, uOrigine: { value: new T.Vector3() }, uBoite: { value: new T.Vector4(bo.x0, bo.z0, bo.w, bo.d) }, uCentre: { value: centre || new T.Vector3() }, uMonte: { value: 0 }, uGel: G.saisons.uGel });

      if (geo.pond) {
        mPlan = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: planU(WATER_Y, new T.Vector3(geo.POND.x, geo.POND.z, 3.45 * geo.ech)), vertexShader: VS, fragmentShader: FS_PLAN(), defines: Object.assign({}, simple) });
        const m = new T.Mesh(new T.CircleGeometry(3.45 * geo.ech, 56).rotateX(-Math.PI / 2), mPlan);
        m.scale.set(1.25, 1, 1); m.position.set(geo.POND.x, WATER_Y, geo.POND.z); m.renderOrder = 2; grp.add(m); E.mare = m;
      }
      if (geo.stream) {
        const c0 = new T.CatmullRomCurve3(geo.STREAM.map(p => new T.Vector3(p[0], 0, p[1])));
        const sp = c0.getSpacedPoints(90), P = [], Rr = [], I = [], SD = [];
        sp.forEach((p, i) => {
          const t = c0.getTangentAt(i / (sp.length - 1)), nx = -t.z, nz = t.x, w = (.32 + i / sp.length * .18) * 1.6 * geo.ech;
          const y = Math.max(height(p.x, p.z) + .17, WATER_Y + .01), d = y - Math.max(height(p.x, p.z, true) + .17, WATER_Y + .01);
          p.y = y;
          P.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w); Rr.push(i / (sp.length - 1), 1, i / (sp.length - 1), -1); SD.push(d, d);
          if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(Rr, 2)); g.setIndex(I);
        const mat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, defines: Object.assign({}, simple),
          uniforms: Object.assign(commun(), { uAvance: { value: 1.1 }, uLong: { value: c0.getLength() } }),
          vertexShader: 'attribute vec2 aR; varying vec3 vW; varying vec2 vR; void main(){ vR = aR; vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: FS_RIVIERE()
        });
        const m = new T.Mesh(g, mat); m.renderOrder = 2; m.frustumCulled = false; grp.add(m); E.riviere = m;
        E.courbe = new T.CatmullRomCurve3(sp.map(p => p.clone()));
        const y1 = Float32Array.from(P.filter((_, i) => i % 3 === 1)), pa = g.attributes.position;
        E.definirMontagne = k => { for (let i = 0; i < pa.count; i++) if (SD[i]) pa.setY(i, y1[i] - SD[i] * (1 - k)); pa.needsUpdate = true; };
      }
      const tourbe = geo.peatAll || geo.ile;
      if (tourbe) {
        const c = geo.peatAll ? new T.Vector3(0, 0, 7.6) : new T.Vector3(geo.PEAT.x, geo.PEAT.z, 2.7 * geo.ech), r = c.z + .1;
        const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: planU(-.118, c), vertexShader: VS, fragmentShader: FS_PLAN(), defines: Object.assign({ TOURBE: 1 }, simple) });
        const m = new T.Mesh(new T.CircleGeometry(r, 40).rotateX(-Math.PI / 2), mat); m.position.set(c.x, -.118, c.y); m.renderOrder = 2; grp.add(m); E.tourbe = m;
      }
      if (!E.definirMontagne) E.definirMontagne = () => {};

      // niveaux animés ; renvoie vrai UNIQUEMENT pendant une transition : chaque niveau rejoint sa cible exactement, puis plus rien ne bouge
      // (les rides et la houle passent par uTemps et ne comptent pas)
      E.maj = function (dt, origine) {
        const RM = G.RM; let bouge = false;
        if (E.mare) {
          // remplissage en sortie douce, six secondes environ : vif au début, puis de plus en plus lent, à vitesse plancher pour finir net
          const a = E.pondK, d = E.pondT - a, pas = dt * Math.max(.035, Math.abs(d) * .6);
          E.pondK = RM || Math.abs(d) <= pas ? E.pondT : a + Math.sign(d) * pas; bouge = bouge || a !== E.pondK;
          E.mare.position.y = WATER_Y - 1.3 * (1 - E.pondK); E.mare.visible = E.pondK > .02;
          mPlan.uniforms.uEau.value = E.mare.position.y; mPlan.uniforms.uOrigine.value.copy(origine);
          mPlan.uniforms.uMonte.value = RM ? 0 : clamp((E.pondT - E.pondK) * 5, 0, 1);
        }
        if (E.riviere) {
          const a = E.streamK; E.streamK = RM ? E.streamT : E.streamK + clamp(E.streamT - E.streamK, -dt * .5, dt * .12); bouge = bouge || a !== E.streamK;
          E.riviere.visible = E.streamK > .005; E.riviere.material.uniforms.uAvance.value = E.streamK >= 1 ? 1.1 : E.streamK;
        }
        if (E.tourbe) {
          const a = E.peatK; E.peatK = RM ? E.peatT : E.peatK + clamp(E.peatT - E.peatK, -dt * .5, dt * .12); bouge = bouge || a !== E.peatK;
          const y = -.118 - .09 * (1 - E.peatK); E.tourbe.position.y = y; E.tourbe.visible = E.peatK > .02;
          E.tourbe.material.uniforms.uEau.value = y; E.tourbe.material.uniforms.uOrigine.value.copy(origine);
          E.tourbe.material.uniforms.uMonte.value = RM ? 0 : clamp((E.peatT - E.peatK) * 4, 0, 1);
        }
        return bouge;
      };

      // Usure d'un plan d'eau ('mare', 'riviere' ou 'tourbe') : deux uniformes, aucun triangle. Sans effet si ce monde n'a pas cette eau.
      // La variante « USURE » du shader n'est compilée et utilisée que tant que cette eau est usée.
      E.usure = function (quoi, vert, trouble) {
        const m = E[quoi]; if (!m) return;
        vert = clamp(vert || 0, 0, 1); trouble = clamp(trouble || 0, 0, 1);
        m.material.uniforms.uUsure.value.set(vert, trouble); E.variante(quoi);
      };
      // choisit la variante du shader ; amorce = vrai : la pose déjà, avant que l'usure ne commence (l'image ne change pas)
      E.variante = function (quoi, amorce) { const m = E[quoi]; if (!m) return; const v = m.material.uniforms.uUsure.value; G.outils.variante(m.material, 'USURE', amorce || v.x > 0 || v.y > 0); };

      // reflet plan de la mare : la scène vue par une caméra miroir, limitée aux objets de la couche 1
      const plan = new T.Plane(new T.Vector3(0, 1, 0), 0), _up = new T.Vector3(), _c = new T.Vector3(), _w = new T.Vector3();
      E.reflet = function (renderer, scene, camera, qualite) {
        if (!E.mare) return;
        const w = qualite === 2 ? 960 : 512, h = qualite === 2 ? 600 : 320;
        if (!rtMir || rtMir.width !== w) { if (rtMir) { rtMir.depthTexture.dispose(); rtMir.dispose(); } rtMir = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat }); rtMir.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); mPlan.uniforms.tMir.value = rtMir.texture; }
        if (!mirCam) { mirCam = new T.PerspectiveCamera(); mirCam.layers.set(1); }
        const ye = E.mare.getWorldPosition(_w).y;
        _up.set(0, 1, 0).applyQuaternion(camera.quaternion); _c.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
        mirCam.position.set(camera.position.x, 2 * ye - camera.position.y, camera.position.z);
        mirCam.up.set(_up.x, -_up.y, _up.z); mirCam.lookAt(_c.x, 2 * ye - _c.y, _c.z);
        // la caméra miroir voit l'image retournée de gauche à droite : on retourne aussi le décalage horizontal du cadrage
        mirCam.projectionMatrix.copy(camera.projectionMatrix); mirCam.projectionMatrix.elements[8] *= -1; mirCam.projectionMatrixInverse.copy(mirCam.projectionMatrix).invert();
        mirCam.updateMatrixWorld(); mirCam.matrixWorldInverse.copy(mirCam.matrixWorld).invert();
        mPlan.uniforms.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
        plan.constant = -ye + .01;
        renderer.clippingPlanes = [plan]; renderer.setRenderTarget(rtMir); renderer.setClearColor(0x000000, 0); renderer.clear();
        renderer.render(scene, mirCam);
        renderer.clippingPlanes = []; renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); mPlan.uniforms.uMir.value = 1;
      };
      E.sansReflet = () => { if (mPlan) mPlan.uniforms.uMir.value = 0; };
      E.liberer = () => { grp.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); if (rtMir) { rtMir.depthTexture.dispose(); rtMir.dispose(); } };
      return E;
    }
  };
})();
