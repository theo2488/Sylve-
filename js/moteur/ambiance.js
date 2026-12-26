// Sylve, moteur 3D : pollen, rayons de lumière et insectes.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G.effets) return;
  const K = G.effets, { clamp, mix, RNG, RM, BRUIT, SORTIE } = K;

  // =====================================================================================
  //  AMBIANCE : pollen dans la lumière, rayons discrets, quelques insectes
  // =====================================================================================
  function ambiance(o) {
    o = o || {}; const e = o.emprise || {}, r = RNG(808);
    let x0, x1, z0, z1;
    if (typeof e === 'number') { x0 = -e; x1 = e; z0 = -e; z1 = e; }
    else if (e.x0 != null) { x0 = e.x0; x1 = e.x1; z0 = e.z0; z1 = e.z1; }
    else { const w = e.W || e.rx || (e.largeur ? e.largeur / 2 : 15), d = e.DP || e.rz || (e.profondeur ? e.profondeur / 2 : 11), ex = e.x || 0, ez = e.z || 0; x0 = ex - w; x1 = ex + w; z0 = ez - d; z1 = ez + d; }
    const sol = o.hauteurSol || (() => 0), dedans = o.dedans || (() => true);
    const objet = new T.Group(); objet.name = 'effets:ambiance';
    const aire = (x1 - x0) * (z1 - z0), dens = K.q === 2 ? 1 : K.q === 1 ? .7 : .35;
    const tire = () => { let x, z, i = 0; do { x = mix(x0, x1, r()); z = mix(z0, z1, r()); } while (!dedans(x, z) && ++i < 30); return [x, z]; };
    // --- pollen et insectes : un seul nuage de points ---
    const NPo = Math.round(clamp(aire * .65, 60, 460) * dens), NI = Math.round(clamp(aire * .06, 6, 44) * dens), N = NPo + NI;
    const p = new Float32Array(N * 3), s = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const q = tire(), ins = i >= NPo; p[i * 3] = q[0]; p[i * 3 + 1] = sol(q[0], q[1]) + (ins ? .5 + r() * 1.6 : .25 + Math.pow(r(), 1.7) * 4.2); p[i * 3 + 2] = q[1]; s[i * 2] = r(); s[i * 2 + 1] = ins ? 1 : 0; }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(p, 3)); gp.setAttribute('aG', new T.BufferAttribute(s, 2));
    const UP = { uT: { value: 0 }, uH: { value: 800 }, uSoleilCouleur: G.u.uSoleilCouleur, uNuit: G.u.uNuit, uVent: G.u.uVent, uSaison: G.u.uSaison || { value: new T.Vector4(1, 0, 0, 0) } };
    const mp = new T.ShaderMaterial({
      uniforms: UP, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: [
        'attribute vec2 aG; uniform float uT; uniform float uH; uniform vec2 uVent; uniform vec4 uSaison; uniform float uNuit; varying float vA; varying float vI; varying float vR;',
        'void main(){',
        '  vec3 q = position; float g = aG.x; vI = aG.y;',
        '  if (aG.y < .5) { float t = uT * (.25 + g * .4) + g * 60.; q += vec3(sin(t) * .5 + sin(t * 2.3) * .15, sin(t * .7 + g * 4.) * .3, cos(t * .8) * .5) + vec3(uVent.x, 0., uVent.y) * sin(uT * .2 + g * 9.) * .3; }',
        '  else { float t = uT * (1.6 + g) + g * 40.; q += vec3(sin(t * 1.3) * .35 + sin(t * 3.7) * .12, sin(t * 2.1) * .16 + sin(t * 5.3) * .05, cos(t * 1.1) * .35 + cos(t * 4.1) * .12); }',
        // automne et hiver : le pollen devient feuilles, puis flocons qui descendent
        '  if (aG.y < .5) q.y = mix(q.y, mod(q.y - uT * (.35 + g * .3), 5.), uSaison.z + uSaison.w);',
        '  vec4 mv = modelViewMatrix * vec4(q, 1.);',
        '  vA = aG.y < .5 ? .55 + .45 * sin(uT * 2.4 + g * 40.) : mix(.8, .15 + 2.6 * pow(max(0., sin(uT * 1.1 + g * 40.)), 4.), uNuit);', // la nuit, les insectes deviennent des lucioles qui pulsent
        '  vR = uT * (1.2 + g * 2.5) + g * 50.;',
        '  gl_PointSize = max(1.5, (aG.y < .5 ? (.035 + g * .05) * (1. + uSaison.z * .7 + uSaison.w * .5) : .06 * (1. + uNuit * .8) * (1. - uSaison.w)) * projectionMatrix[1][1] * uH * .5 / -mv.z); gl_Position = projectionMatrix * mv;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform vec3 uSoleilCouleur; uniform float uNuit; uniform vec4 uSaison; varying float vA; varying float vI; varying float vR;',
        'void main(){ vec2 pc = gl_PointCoord - .5; float fe = uSaison.z * step(vI, .5); ',
        '  float cr = cos(vR), sr = sin(vR); pc = mix(pc, vec2(cr * pc.x - sr * pc.y, (sr * pc.x + cr * pc.y) * (1.6 + 1.2 * abs(sin(vR * .7)))), fe);',
        '  float r = length(pc) * 2.; float a = smoothstep(1., mix(0., .55, fe), r); a = a * a * vA * mix(1. - .75 * uNuit, 1., vI);',
        '  vec3 c = mix(vec3(1.5, 1.2, .62), mix(vec3(1.25, 1.2, 1.05), vec3(1.7, 2.3, .5), uNuit), vI) * mix(vec3(1.), uSoleilCouleur, .5 * (1. - vI * uNuit));',
        '  c = mix(c, mix(c, vec3(1.1, .42, .12), step(vI, .5)), uSaison.z); c = mix(c, mix(c, vec3(1.1, 1.2, 1.4), step(vI, .5)), uSaison.w);',
        '  gl_FragColor = vec4(c * a, 1.);', SORTIE, '}'].join('\n')
    });
    const points = new T.Points(gp, mp); points.frustumCulled = false; points.renderOrder = 8;
    points.onBeforeRender = function (rd) { UP.uH.value = rd.getDrawingBufferSize(new T.Vector2()).y; };
    objet.add(points);
    // --- rayons : rubans additifs alignés sur le soleil, tournés vers la caméra ---
    const sd = G.u.uSoleilDir.value, L = [], src = o.sources || [];
    const depuis = (x, y, z, w) => { const len = Math.min(13, (y - sol(x, z) + .2) / Math.max(.2, sd.y)) * (.75 + r() * .25); L.push([x, y, z, len, w, r()]); };
    src.forEach(q => { for (let i = 0; i < (K.q === 0 ? 2 : 5); i++) depuis(q.x + (r() - .5) * 2.4, (q.y || 4) + r() * 1.5, q.z + (r() - .5) * 2.4, .16 + r() * .4); });
    const NR = src.length ? Math.round(6 * dens) : Math.round(clamp(aire * .03, 5, 20) * dens);
    for (let i = 0; i < NR; i++) { const q = tire(); depuis(q[0], sol(q[0], q[1]) + 3.4 + r() * 2.6, q[1], .35 + r() * .8); }
    const NL = L.length, gr = new T.InstancedBufferGeometry();
    gr.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); gr.setIndex([0, 1, 2, 1, 3, 2]);
    const ra = new Float32Array(NL * 3), rb = new Float32Array(NL * 3);
    L.forEach((q, i) => { ra.set([q[0], q[1], q[2]], i * 3); rb.set([q[3], q[4], q[5]], i * 3); });
    gr.setAttribute('iA', new T.InstancedBufferAttribute(ra, 3)); gr.setAttribute('iB', new T.InstancedBufferAttribute(rb, 3)); gr.instanceCount = NL;
    const mr = new T.ShaderMaterial({
      uniforms: { uT: UP.uT, uSoleilDir: G.u.uSoleilDir, uSoleilCouleur: G.u.uSoleilCouleur, uNuit: G.u.uNuit }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide,
      vertexShader: [
        'attribute vec3 iA; attribute vec3 iB; uniform vec3 uSoleilDir; varying vec2 vUv; varying float vK; varying float vG;',
        'void main(){',
        '  vec3 c = (modelMatrix * vec4(iA, 1.)).xyz - uSoleilDir * iB.x * position.y;',
        '  vec3 vc = normalize(cameraPosition - c);',
        '  vec3 cote = normalize(cross(uSoleilDir, vc));',
        '  vec3 w = c + cote * position.x * iB.y * (1. + position.y * 1.1);',
        '  vUv = vec2(position.x + .5, position.y); vG = iB.z;',
        '  vK = .22 + .78 * pow(clamp(dot(-vc, uSoleilDir) * .5 + .5, 0., 1.), 2.2);',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uT; uniform vec3 uSoleilCouleur; uniform float uNuit; varying vec2 vUv; varying float vK; varying float vG;', BRUIT,
        'void main(){',
        '  float l = sin(vUv.x * 3.14159); l = l * l * l;',
        '  float st = .55 + .45 * n3(vec3(vUv.x * 5. + vG * 50., vUv.y * 1.5 + uT * .05, vG * 9.));',
        '  float a = l * st * smoothstep(0., .22, vUv.y) * smoothstep(1., .2, vUv.y) * vK * (1. - uNuit);',
        '  gl_FragColor = vec4(vec3(1., .82, .52) * mix(vec3(1.), uSoleilCouleur, .5) * a * ' + (K.q === 0 ? '.06' : '.1') + ', 1.);', SORTIE, '}'].join('\n')
    });
    const rayons = new T.Mesh(gr, mr); rayons.frustumCulled = false; rayons.renderOrder = 7; objet.add(rayons);
    return { objet, pollen: NPo, insectes: NI, rayons: NL, maj(t, dt) { if (!RM()) UP.uT.value += dt; } };
  }

  K.ambiance = ambiance;
})();
