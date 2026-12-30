// Sylve, moteur 3D, lot 1 : ciel, soleil, lumière d'ambiance, ombres et mode nuit.
// Ambiance de la direction C (soleil bas et doré, ciel pêche vers l'horizon, mer de nuages), en version claire :
// le soleil éclaire la scène de trois quarts face, pour que les plantes restent lisibles.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const u = G.u, { clamp } = G.outils;

  // Ciel analytique, partagé avec l'eau (reflets) et la carte d'environnement.
  G.GLSL.CIEL = `
    uniform vec3 uSoleilDir; uniform float uTemps; uniform float uNuit;
    ${G.GLSL.BRUIT}
    #ifdef CIEL_SIMPLE
      #define FBC fbm3
    #else
      #define FBC fbm
    #endif
    vec3 cielBase( vec3 d ){
      vec2 sh = normalize( uSoleilDir.xz + vec2( 1e-4 ) ); float az = max( dot( normalize( d.xz + vec2( 1e-4 ) ), sh ), 0. );
      float sd = max( dot( d, uSoleilDir ), 0. );
      vec3 zen = vec3( .08, .22, .56 ), mi = vec3( .27, .46, .78 );
      vec3 hor = mix( vec3( .92, .68, .58 ), vec3( 1.45, .9, .46 ), pow( az, 3. ) );
      float t = pow( clamp( 1. - abs( d.y ), 0., 1. ), 5. );
      vec3 c = mix( mix( zen, mi, pow( clamp( 1. - d.y, 0., 1. ), 3. ) ), hor, t );
      if( d.y < 0. ) c = mix( hor, mix( vec3( .50, .45, .68 ), vec3( .22, .27, .54 ), clamp( -d.y * 1.5, 0., 1. ) ), clamp( 1. - t * .9, 0., 1. ) );
      c += vec3( 1.6, .9, .4 ) * pow( sd, 10. ) * .32 + vec3( 2., 1.45, .85 ) * pow( sd, 160. );
      vec3 n = mix( vec3( .012, .022, .06 ), vec3( .05, .085, .17 ), t );
      if( d.y < 0. ) n = mix( vec3( .05, .085, .17 ), vec3( .02, .035, .09 ), clamp( -d.y * 1.5, 0., 1. ) );
      n += vec3( .30, .38, .6 ) * pow( sd, 24. ) * .22 + vec3( .8, .9, 1.2 ) * pow( sd, 300. );
      return mix( c, n, uNuit );
    }
    // disque : 1 pour le ciel visible, 0 pour les reflets et la carte d'environnement
    vec3 ciel( vec3 d, float disque ){
      vec3 c = cielBase( d ); float sd = max( dot( d, uSoleilDir ), 0. ); vec2 sh = normalize( uSoleilDir.xz + vec2( 1e-4 ) );
      float az = max( dot( normalize( d.xz + vec2( 1e-4 ) ), sh ), 0. );
      if( d.y > 0. ){ // nuages d'altitude, éclairés par le bord
        vec2 p = d.xz / ( d.y + .17 ) * 1.35 + vec2( uTemps * .004, 3. );
        float n = FBC( p ), n2 = FBC( p + sh * .24 );
        float cov = smoothstep( .5, .72, n ) * smoothstep( 0., .14, d.y );
        float bord = clamp( ( n - n2 ) * 4.2 + .45, 0., 1. );
        vec3 nu = mix( vec3( .46, .44, .66 ), mix( vec3( 1.22, .94, .78 ), vec3( 2., 1.3, .7 ), pow( sd, 3. ) ), bord );
        nu = mix( nu, mix( vec3( .03, .05, .11 ), vec3( .16, .20, .32 ), bord ), uNuit );
        c = mix( c, nu, cov * .9 );
        if( uNuit > .01 ){ // étoiles
          vec2 q = d.xz / ( d.y + .4 ) * 90.; float h = h21( floor( q ) );
          float st = step( .985, h ) * smoothstep( .35, 0., length( fract( q ) - .5 ) );
          c += vec3( .9, .95, 1.2 ) * st * uNuit * ( 1. - cov ) * ( .6 + .4 * sin( uTemps * 2. + h * 40. ) ) * 1.6;
        }
      } else {        // mer de nuages sous l'île, éclairée en rasant
        vec2 p = d.xz / ( -d.y + .09 ) * .62 + vec2( uTemps * .003, 0. );
        float n = FBC( p ), n2 = FBC( p + sh * .22 );
        float rel = smoothstep( .24, .62, n );
        float bord = clamp( ( n - n2 ) * 5. + .5, 0., 1. );
        vec3 creux = mix( vec3( .34, .38, .62 ), vec3( .015, .03, .08 ), uNuit );
        vec3 cime = mix( mix( vec3( 1.08, .88, .80 ), vec3( 1.55, 1.0, .58 ), pow( az, 2.5 ) ), vec3( .10, .14, .26 ), uNuit );
        vec3 mer = mix( creux, cime, rel * ( .42 + .58 * bord ) );
        mer = mix( mer, c, clamp( exp( d.y * 7. ) * 1.05, 0., 1. ) );
        c = mix( mer, mix( vec3( .30, .33, .56 ), vec3( .01, .02, .05 ), uNuit ), smoothstep( -.45, -.95, d.y ) * .6 );
      }
      c += mix( vec3( 30., 22., 11. ), vec3( 4., 4.6, 6. ), uNuit ) * smoothstep( .99935, .9997, sd ) * disque;
      return c;
    }`;

  function domeCiel(disque, simple) {
    const m = new T.ShaderMaterial({
      uniforms: { uSoleilDir: u.uSoleilDir, uTemps: u.uTemps, uNuit: u.uNuit, uDisque: { value: disque } }, side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      defines: simple ? { CIEL_SIMPLE: 1 } : {},
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vD; uniform float uDisque;' + G.GLSL.CIEL + 'void main(){ gl_FragColor = vec4( ciel( normalize( vD ), uDisque ), 1. );\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'
    });
    const o = new T.Mesh(new T.SphereGeometry(350, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; return o;
  }

  const JOUR = { sol: new T.Color(1, .82, .6), iSol: 3.0, ciel: new T.Color(.56, .70, .98), terre: new T.Color(.78, .70, .58), iHemi: .68, brume: new T.Color(.66, .74, .86) };
  const NUIT = { sol: new T.Color(.56, .68, 1), iSol: .95, ciel: new T.Color(.22, .32, .62), terre: new T.Color(.06, .09, .12), iHemi: .55, brume: new T.Color(.035, .06, .12) };
  const DIR0 = u.uSoleilDir.value.clone();

  G.ciel = {
    creer(scene, rendu) {
      const renderer = rendu.renderer;
      const dome = domeCiel(1, rendu.qualite === 0); scene.add(dome);
      scene.fog = new T.FogExp2(JOUR.brume.clone(), .0056 / (G.ECH || 1.4)); // même voile à même place dans l’image, quelle que soit la taille de la parcelle
      const soleil = new T.DirectionalLight(JOUR.sol.clone(), JOUR.iSol);
      soleil.position.copy(DIR0).multiplyScalar(45); scene.add(soleil, soleil.target);
      soleil.castShadow = true;
      const sh = soleil.shadow; sh.bias = -.0007; sh.normalBias = .035; sh.radius = 2;
      const hemi = new T.HemisphereLight(JOUR.ciel.clone(), JOUR.terre.clone(), JOUR.iHemi); scene.add(hemi);
      soleil.layers.enable(1); soleil.layers.enable(2); hemi.layers.enable(1); // la couche 1 est celle du reflet de la mare, la couche 2 celle des objets qui portent ombre
      let cible = 0, envNuit = -1, kSol = 1, kHemi = 1, env = null;
      const C = {
        objet: dome, soleil, hemi,
        // carte d'environnement tirée du ciel (reflets doux des matières) ; refaite quand le jour ou la nuit s'installe
        environnement() {
          if (rendu.qualite === 0) { scene.environment = null; return; }
          const s = new T.Scene(); s.add(domeCiel(0, true)); const pm = new T.PMREMGenerator(renderer);
          const tm = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping;
          const neuf = pm.fromScene(s, 0, 1, 1000).texture; renderer.toneMapping = tm; pm.dispose();
          if (env) env.dispose(); env = neuf; scene.environment = env; envNuit = u.uNuit.value;
          s.children[0].geometry.dispose(); s.children[0].material.dispose();
        },
        ombres(rayon, cx, cz) { // cadre la carte d'ombres sur le monde affiché
          const q = rendu.qualite, n = q === 2 ? 2048 : 1024;
          if (sh.mapSize.x !== n) { sh.mapSize.set(n, n); if (sh.map) { sh.map.dispose(); sh.map = null; } }
          Object.assign(sh.camera, { left: -rayon, right: rayon, top: rayon, bottom: -rayon, near: 5, far: 110 }); sh.camera.updateProjectionMatrix();
          { // centre ramené sur la grille des texels, dans le plan de la lumière
            const D = u.uSoleilDir.value, l = Math.hypot(D.x, D.z) || 1, ax = D.z / l, az = -D.x / l, bx = -D.x * D.y / l, by = l, bz = -D.z * D.y / l, t = 2 * rayon / n; // a, b : axes de la carte
            cx = cx || 0; cz = cz || 0; const a = cx * ax + cz * az, b = cx * bx + cz * bz, da = Math.round(a / t) * t - a, db = Math.round(b / t) * t - b;
            soleil.target.position.set(cx + ax * da + bx * db, by * db, cz + az * da + bz * db);
          } C.centre = soleil.target.position;
          soleil.castShadow = q > 0; C.poser();
        },
        poser() { soleil.position.copy(u.uSoleilDir.value).multiplyScalar(45).add(soleil.target.position); soleil.target.updateMatrixWorld(); },
        definirNuit(on, immediat) { cible = on ? 1 : 0; if (immediat || G.RM) { u.uNuit.value = cible; C.appliquer(); if (envNuit !== cible) C.environnement(); } },
        // orogenèse : le soleil tourne et faiblit par moments (dir nul = retour à la normale)
        soleilLibre(dir, ks, kh) {
          if (dir) u.uSoleilDir.value.copy(dir).normalize(); else u.uSoleilDir.value.copy(DIR0);
          kSol = ks == null ? 1 : ks; kHemi = kh == null ? 1 : kh; C.poser(); C.appliquer();
        },
        appliquer() {
          const k = u.uNuit.value, L = G.saisons.lumiere, mul = (c, v) => c.setRGB(c.r * v[0], c.g * v[1], c.b * v[2]); // la lumière de la saison : pâle l'hiver, dorée l'automne
          soleil.color.copy(JOUR.sol).lerp(NUIT.sol, k); soleil.intensity = (JOUR.iSol + (NUIT.iSol - JOUR.iSol) * k) * kSol * (1 + (L.is - 1) * (1 - k)); mul(soleil.color, L.sol);
          hemi.color.copy(JOUR.ciel).lerp(NUIT.ciel, k); hemi.groundColor.copy(JOUR.terre).lerp(NUIT.terre, k); hemi.intensity = (JOUR.iHemi + (NUIT.iHemi - JOUR.iHemi) * k) * kHemi * L.ih;
          mul(scene.fog.color.copy(JOUR.brume).lerp(NUIT.brume, k), L.br);
          u.uSoleilCouleur.value.copy(soleil.color).multiplyScalar(soleil.intensity); u.uSoleilTeinte.value.copy(soleil.color).multiplyScalar(Math.min(1, soleil.intensity / JOUR.iSol));
        },
        // renvoie vrai tant que la transition jour/nuit est en cours (il faut alors redessiner)
        maj(dt, camera) {
          let change = false;
          if (u.uNuit.value !== cible) {
            const k = u.uNuit.value + clamp(cible - u.uNuit.value, -dt * .3, dt * .3); // crépuscule de trois secondes
            u.uNuit.value = Math.abs(cible - k) < .004 ? cible : k; C.appliquer(); change = true;
            if ((u.uNuit.value === cible && envNuit !== cible) || Math.abs(u.uNuit.value - envNuit) > .4) C.environnement(); // reflets refaits à mi-course, puis à la fin
          }
          dome.position.copy(camera.position);
          u.uSoleilVue.value.copy(u.uSoleilDir.value).transformDirection(camera.matrixWorldInverse);
          return change;
        },
        qualite() { dome.material.defines = rendu.qualite === 0 ? { CIEL_SIMPLE: 1 } : {}; dome.material.needsUpdate = true; if (rendu.qualite === 0) { scene.environment = null; envNuit = -1; } }
      };
      C.appliquer(); C.environnement();
      return C;
    }
  };
})();
