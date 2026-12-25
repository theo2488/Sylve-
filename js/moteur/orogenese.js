// Sylve, moteur 3D : la naissance de la montagne.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G.effets) return;
  const K = G.effets, { PI, TAU, clamp, mix, smooth, easeIO, RNG, C, mixC, h3, toile, texture, RM, BRUIT, SORTIE } = K;

  // =====================================================================================
  //  OROGENÈSE : la naissance de la montagne
  // =====================================================================================
  const ETAPES = [0, 2.6, 8, 12.5, 17, 21], FIN = 25;
  function texStrates(teintes, graine) {
    const c = toile(256, 128), x = c.getContext('2d'), r = RNG(graine);
    let y = 0, i = 0;
    while (y < 128) { const h = 6 + r() * 16; x.fillStyle = teintes[i++ % teintes.length]; x.fillRect(0, y, 256, h + 1); y += h; }
    for (let k = 0; k < 900; k++) { x.fillStyle = 'rgba(' + (r() < .5 ? '0,0,0' : '255,240,220') + ',' + (.04 + r() * .07) + ')'; x.fillRect(r() * 256, r() * 128, 2 + r() * 14, 1 + r() * 2); }
    for (let k = 0; k < 14; k++) { x.strokeStyle = 'rgba(30,20,14,.25)'; x.lineWidth = 1; x.beginPath(); const px = r() * 256; x.moveTo(px, 0); x.lineTo(px + (r() - .5) * 30, 128); x.stroke(); }
    const t = texture(c); t.wrapS = T.RepeatWrapping; t.repeat.set(4, 1); return t;
  }
  function orogenese(o) {
    const ce = o.centre || { x: 0, z: 0 }, y0 = ce.y || 0, PROF = o.profondeur == null ? -9.5 : o.profondeur;
    const objet = new T.Group(); objet.name = 'effets:orogenese'; objet.position.set(ce.x, 0, ce.z);
    const r = RNG(404);
    // --- les deux plaques : continentale (épaisse, ocre) et océanique (mince, sombre) ---
    function plaque(ep, teintes, dessus, graine) {
      const g = new T.BoxGeometry(26, ep, 27, 13, 1, 13), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (h3(Math.round(p.getX(i) * 3), graine, Math.round(p.getZ(i) * 3)) - .5) * .28);
      g.computeVertexNormals();
      const flanc = new T.MeshStandardMaterial({ map: texStrates(teintes, graine), roughness: .95 });
      const haut = new T.MeshStandardMaterial({ color: new T.Color(dessus).convertSRGBToLinear(), roughness: 1 });
      const m = new T.Mesh(g, [flanc, flanc, haut, flanc, flanc, flanc]); m.castShadow = false; m.receiveShadow = true; return m;
    }
    const A = plaque(3.4, ['#b08a5e', '#9a7450', '#c9a878', '#8a6444', '#b89468', '#7a5a40'], '#a98f62', 11);
    const Bp = plaque(2.2, ['#4e5f70', '#3f4d5c', '#5f7385', '#36424f', '#c9c2a8'], '#5b7084', 23);
    objet.add(A, Bp);
    // --- les plis : des strates coincées entre les plaques, qui se froncent et montent ---
    const NX = K.q === 0 ? 28 : 56, NC = 5, X0 = -7.5, X1 = 2.5, ZD = 13.5, COUL = ['#8a6444', '#c9a878', '#9a5f44', '#d8c8a0', '#6f7f6a'].map(C);
    const pp = [], pc = [], pi = [], meta = [];
    const pli = x => { const e = Math.exp(-Math.pow((x + 2.4) / 3.1, 2)); return e * (1.2 + .5 * Math.sin(x * 2.1 + .7) + .22 * Math.sin(x * 4.3)); };
    function face(z, sens) {
      for (let c = 0; c < NC; c++) {
        const b = pp.length / 3;
        for (let i = 0; i <= NX; i++) for (let j = 0; j < 2; j++) { const x = mix(X0, X1, i / NX); pp.push(x, 0, z); meta.push(x, (c + j) / NC); const g = 1 + (h3(i, c, j) - .5) * .12; pc.push(COUL[c][0] * g, COUL[c][1] * g, COUL[c][2] * g); }
        for (let i = 0; i < NX; i++) { const a = b + i * 2; sens > 0 ? pi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : pi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    face(ZD, 1); face(-ZD, -1);
    const bt = pp.length / 3, NZ = 6;
    for (let i = 0; i <= NX; i++) for (let k = 0; k <= NZ; k++) { const x = mix(X0, X1, i / NX); pp.push(x, 0, mix(ZD, -ZD, k / NZ)); meta.push(x, 1); const g = .9 + h3(i, k, 7) * .2, cc = mixC(COUL[4], COUL[3], h3(i * 3, k * 5, 2) * .5); pc.push(cc[0] * g, cc[1] * g, cc[2] * g); }
    for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const a = bt + i * (NZ + 1) + k, b = a + NZ + 1; pi.push(a, b, a + 1, a + 1, b, b + 1); }
    const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); gp.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); gp.setIndex(pi);
    const plis = new T.Mesh(gp, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); plis.frustumCulled = false; objet.add(plis);
    let pliVu = -1;
    function plisser(ep, amp, yb) {
      const cle = Math.round(ep * 500) * 1000 + Math.round(amp * 500); if (cle === pliVu) return; pliVu = cle;
      const P = gp.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = meta[i * 2], f = meta[i * 2 + 1], z = P.getZ(i), ond = Math.abs(z) < ZD - .01 ? 1 + .18 * Math.sin(z * .6 + x) : 1; P.setY(i, yb + f * ep * (1 + .4 * Math.exp(-Math.pow((x + 2) / 3, 2))) + amp * pli(x) * Math.pow(f, .8) * ond); }
      P.needsUpdate = true; gp.computeVertexNormals();
    }
    // --- flèches du mouvement des plaques ---
    const fs = new T.Shape(); fs.moveTo(-1.5, -.38); fs.lineTo(.5, -.38); fs.lineTo(.5, -.9); fs.lineTo(1.7, 0); fs.lineTo(.5, .9); fs.lineTo(.5, .38); fs.lineTo(-1.5, .38); fs.closePath();
    const gf = new T.ExtrudeGeometry(fs, { depth: .3, bevelEnabled: false });
    const mf = new T.MeshStandardMaterial({ color: new T.Color('#f2b33d').convertSRGBToLinear(), emissive: new T.Color('#f2a02d').convertSRGBToLinear(), emissiveIntensity: .55, roughness: .5, transparent: true });
    const f1 = new T.Mesh(gf, mf), f2 = new T.Mesh(gf, mf); f2.rotation.y = PI; objet.add(f1, f2);
    // --- poussière : volutes instanciées, animées dans le shader à partir du temps de la cinématique ---
    const NP = K.q === 2 ? 90 : K.q === 1 ? 60 : 26, gd = new T.InstancedBufferGeometry();
    gd.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); gd.setIndex([0, 1, 2, 1, 3, 2]);
    const da = new Float32Array(NP * 4), db = new Float32Array(NP * 2);
    for (let i = 0; i < NP; i++) { const bas = i % 3 === 0; da.set([r() * TAU, bas ? (r() - .5) * 26 : 1.6 + r() * 4.2, .6 + r() * .8, r()], i * 4); db.set([bas ? 1 : 0, r()], i * 2); }
    gd.setAttribute('iA', new T.InstancedBufferAttribute(da, 4)); gd.setAttribute('iB', new T.InstancedBufferAttribute(db, 2)); gd.instanceCount = NP;
    const UD = { uT: { value: 0 }, uK: { value: 0 }, uF: { value: 0 }, uY: { value: new T.Vector2(y0, PROF) }, uSoleilDir: G.u.uSoleilDir, uSoleilCouleur: G.u.uSoleilCouleur, uNuit: G.u.uNuit };
    const md = new T.ShaderMaterial({
      uniforms: UD, transparent: true, depthWrite: false,
      vertexShader: [
        'attribute vec4 iA; attribute vec2 iB; uniform float uT; uniform float uK; uniform vec2 uY; varying vec2 vQ; varying vec3 vP; varying vec3 vW;',
        'void main(){',
        '  float vie = fract((uT - 8.) * iA.z / 1.7 + iA.w);',
        '  vec3 c; float taille;',
        '  if (iB.x < .5) { float rr = iA.y + vie * 1.6; c = vec3(cos(iA.x) * rr, uY.x + 6. * uK * exp(-rr * rr / 18.) * .9 + .15 + vie * 2.4, sin(iA.x) * rr); taille = .5 + vie * 1.25; }',
        '  else { c = vec3(-1.5 + sin(iA.x) * 2.2 + vie * cos(iA.x * 3.), uY.y + 1.8 + vie * 3.4, iA.y); taille = .9 + vie * 2.1; }',
        '  vec4 mc = modelMatrix * vec4(c, 1.);',
        '  vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ht = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
        '  vec3 w = mc.xyz + (dr * position.x + ht * position.y * .8) * taille;',
        '  vQ = position.xy; vP = vec3(sin(vie * 3.14159), iB.y, iB.x); vW = w;',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uT; uniform float uF; uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; varying vec2 vQ; varying vec3 vP; varying vec3 vW;', BRUIT,
        'void main(){',
        '  float r2 = dot(vQ, vQ); if (r2 > 1.) discard;',
        '  float n = n3(vW * 1.1 + vP.y * 40.) * .6 + n3(vW * 2.9) * .4;',
        '  float a = smoothstep(0., .6, (1. - sqrt(r2)) + (n - .5) * .9) * smoothstep(1., .75, sqrt(r2)) * vP.x * uF * .62;',
        '  if (a < .004) discard;',
        '  vec3 sv = normalize((viewMatrix * vec4(uSoleilDir, 0.)).xyz);',
        '  float lu = clamp(dot(normalize(vec3(vQ + (n - .5) * .6, sqrt(1. - r2) * .8 + .2)), sv) * .5 + .55, 0., 1.);',
        '  vec3 col = mix(vec3(.46, .40, .36), vec3(.98, .86, .68) * mix(vec3(1.), uSoleilCouleur * 1.1, .5), lu);',
        '  col = mix(col, col * vec3(.25, .3, .45), uNuit);',
        '  gl_FragColor = vec4(col, a);', SORTIE, '}'].join('\n')
    });
    const poussiere = new T.Mesh(gd, md); poussiere.frustumCulled = false; poussiere.renderOrder = 7; objet.add(poussiere);

    let T0 = 0, etape = -1, clos = false;
    function poserA(t) {
      // plaques qui se rapprochent (2,6 à 8,2 s), l'océanique plonge sous la continentale ; tout s'enfonce après 17 s
      const kp = easeIO(clamp((t - 2.6) / 5.6, 0, 1)), ko = easeIO(clamp((t - 17) / 3, 0, 1)), km = easeIO(clamp((t - 8) / 9, 0, 1));
      A.position.set(-39 + kp * 26, PROF - ko * 8, 0);
      Bp.position.set(35 - kp * 22, PROF - .6 - kp * 1.4 - ko * 8, 0); Bp.rotation.z = kp * .2;
      const serre = smooth(.72, 1, kp);
      plis.visible = serre > .01 && ko < 1;
      if (plis.visible) plisser(serre * 1.1, km * 1.7, PROF + 1.5 - ko * 8);
      const fv = t > 2.6 && t < 12;
      f1.visible = f2.visible = fv;
      if (fv) {
        const puls = RM() ? 0 : Math.sin(t * 5) * .35;
        f1.position.set(-17 + kp * 9 + puls, PROF + 1.1, 15.2); f2.position.set(17 - kp * 9 - puls, PROF + 1.1, 15.5);
        mf.opacity = smooth(2.6, 3.4, t) * (1 - smooth(11, 12, t));
      }
      UD.uT.value = t; UD.uK.value = km;
      UD.uF.value = RM() ? 0 : smooth(8, 9, t) * (1 - smooth(16, 18, t));
      poussiere.visible = UD.uF.value > .01;
      return km;
    }
    const api = {
      objet, fini: false, etape: 0, etapes: ETAPES, duree: FIN,
      get temps() { return T0; },
      // avance la cinématique ; renvoie l'étape (0 à 5). À la fin : montagne à 1, secousse à 0, objet masqué, fini = true.
      maj(t, dt) {
        if (clos) return 5;
        T0 += dt * (RM() ? 3 : 1);
        if (T0 >= FIN) { api.terminer(); return 5; }
        const km = poserA(T0);
        if (o.definirMontagne) o.definirMontagne(km);
        if (o.secousse) o.secousse(RM() ? 0 : Math.sin(clamp((T0 - 8) / 9, 0, 1) * PI) * .16);
        for (let i = ETAPES.length - 1; i >= 0; i--) if (T0 >= ETAPES[i]) { if (etape !== i) { etape = i; api.etape = i; if (o.etape) o.etape(i); } break; }
        return etape;
      },
      // place la cinématique à un instant donné (essais, reprise)
      allerA(t) { T0 = clamp(t, 0, FIN); etape = -1; return api.maj(0, 0); },
      terminer() {
        if (clos) return; clos = true; T0 = FIN; api.fini = true; api.etape = 5; objet.visible = false;
        if (o.definirMontagne) o.definirMontagne(1);
        if (o.secousse) o.secousse(0);
      }
    };
    poserA(0); if (o.definirMontagne) o.definirMontagne(0);
    return api;
  }

  K.orogenese = orogenese;
})();
