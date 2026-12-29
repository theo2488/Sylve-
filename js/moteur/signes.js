// Sylve, moteur 3D : les signes du jeu dans la scène.
// Pluie d'été, essaim de ravageurs et halo des rencontres. Trois objets légers, invisibles (donc gratuits) hors de leur moment.
// Les vagues de lumière et les teintes de saison sont calculées dans la composition finale (rendu.js), sans aucun triangle.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T) return;
  const u = G.u, RNG = G.outils.RNG, SORTIE = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  G.signes = function (emprise) {
    const grp = new T.Group(); grp.name = 'signes';
    // ----- pluie : des traits de deux sommets, autant par unité de surface quelle que soit la taille du monde -----
    const haut = 11 * Math.max(1, emprise.hm || 1), N = Math.round(emprise.ile ? 420 * emprise.unite * emprise.unite : 420), P = new Float32Array(N * 6), K = new Float32Array(N * 4), r = RNG(41);
    for (let i = 0; i < N; i++) { const x = (r() * 2 - 1) * emprise.W, z = (r() * 2 - 1) * emprise.DP, g = r(), v = .8 + r() * .5; P.set([x, 0, z, x, 1, z], i * 6); K.set([g, v, g, v], i * 4); }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(P, 3)); gp.setAttribute('aG', new T.BufferAttribute(K, 2));
    const pluie = new T.LineSegments(gp, new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: 'attribute vec2 aG; uniform float uT; varying float vA; void main(){ float y = ' + haut.toFixed(1) + ' * ( 1. - fract( aG.x + uT * aG.y * 1.5 ) ); vA = position.y; vec3 p = vec3( position.x + ( y + position.y * .5 ) * .07, y + position.y * .5, position.z ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1. ); }',
      fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor = vec4( .82, .9, 1., uA * ( .25 + .75 * vA ) );' + SORTIE
    }));
    pluie.frustumCulled = false; pluie.visible = false; pluie.renderOrder = 7; grp.add(pluie);
    // ----- essaim : des points sombres autour des pieds atteints -----
    const M = 240, gE = new T.BufferGeometry(), aE = new T.BufferAttribute(new Float32Array(M * 3), 3); aE.setUsage(T.DynamicDrawUsage);
    const gr = new Float32Array(M); for (let i = 0; i < M; i++) gr[i] = r(); gE.setAttribute('position', aE); gE.setAttribute('aG', new T.BufferAttribute(gr, 1)); gE.setDrawRange(0, 0);
    const essaim = new T.Points(gE, new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uH: { value: 700 } },
      vertexShader: 'attribute float aG; uniform float uT; uniform float uH; void main(){ float t = uT * ( 2. + aG * 2. ) + aG * 70.; vec3 p = position + vec3( sin( t * 1.3 ) * .22 + sin( t * 3.1 ) * .06, sin( t * 1.9 ) * .14, cos( t * 1.1 ) * .22 + cos( t * 3.7 ) * .05 ); vec4 mv = modelViewMatrix * vec4( p, 1. ); gl_PointSize = clamp( .05 * uH / -mv.z, 2., 7. ); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'void main(){ float d = length( gl_PointCoord - .5 ); if( d > .5 ) discard; gl_FragColor = vec4( .10, .05, .03, smoothstep( .5, .3, d ) * .9 );' + SORTIE
    }));
    essaim.frustumCulled = false; essaim.visible = false; essaim.renderOrder = 7; grp.add(essaim);
    essaim.onBeforeRender = rd => { essaim.material.uniforms.uH.value = rd.getDrawingBufferSize(new T.Vector2()).y; };
    // ----- halo : une colonne de lumière, un seul quadrilatère tourné vers la caméra -----
    const halo = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, .5, 0), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, uniforms: { uA: { value: 0 }, uC: { value: new T.Color(1, .8, .4) }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec3 c = ( modelMatrix * vec4( 0., 0., 0., 1. ) ).xyz; vec3 d = vec3( viewMatrix[0][0], 0., viewMatrix[2][0] ); vec3 w = c + normalize( d ) * position.x * 2.4 + vec3( 0., position.y * 6., 0. ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); }',
      fragmentShader: 'varying vec2 vUv; uniform float uA; uniform float uT; uniform vec3 uC; void main(){ float x = min( abs( vUv.x - .5 ) * 2., 1. ); float a = pow( 1. - x, 2.5 ) * pow( clamp( 1. - vUv.y, 0., 1. ), 1.4 ) * smoothstep( 0., .04, vUv.y ); a *= .75 + .25 * sin( vUv.x * 40. + uT * 1.4 ) * sin( vUv.x * 17. - uT ); gl_FragColor = vec4( uC * a * uA, 1. );' + SORTIE
    }));
    halo.frustumCulled = false; halo.visible = false; halo.renderOrder = 8; grp.add(halo);
    const s = { pluie: 0, pluieA: 0, halo: 0, t: 0 };
    return {
      objet: grp,
      pleuvoir(sec) { s.pluie = sec; },
      // pieds : [{ x, y, z, h }] ; liste vide pour chasser l'essaim
      infester(pieds) {
        const L = (pieds || []).slice(0, 60), n = L.length ? Math.min(M, L.length * 6) : 0;
        for (let i = 0; i < n; i++) { const p = L[i % L.length]; aE.setXYZ(i, p.x, p.y + p.h * (.45 + .6 * gr[i]) + .1, p.z); }
        aE.needsUpdate = true; gE.setDrawRange(0, n); essaim.visible = n > 0;
      },
      eclairer(p, couleur, force) { halo.position.set(p.x, p.y, p.z); halo.material.uniforms.uC.value.copy(couleur).multiplyScalar(force); s.halo = 4; },
      // renvoie vrai tant que quelque chose bouge
      maj(dt) {
        const RM = G.RM; if (!RM) s.t += dt;
        s.pluie = Math.max(0, s.pluie - dt); const c = s.pluie > 0 ? 1 : 0; s.pluieA += (c - s.pluieA) * Math.min(1, dt * 1.5); if (s.pluieA < .01 && !c) s.pluieA = 0;
        u.uPluie.value = s.pluieA; pluie.visible = s.pluieA > 0 && !RM; pluie.material.uniforms.uA.value = s.pluieA * .55; pluie.material.uniforms.uT.value = s.t;
        essaim.material.uniforms.uT.value = s.t;
        s.halo = Math.max(0, s.halo - dt); const k = s.halo / 4; halo.visible = k > 0; halo.material.uniforms.uA.value = RM ? .6 : Math.min(1, (1 - k) * 6) * Math.min(1, k * 2.2); halo.material.uniforms.uT.value = s.t;
        return s.pluieA > 0 || s.halo > 0 || (essaim.visible && !RM);
      }
    };
  };
})();
