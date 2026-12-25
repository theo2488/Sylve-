// Sylve, moteur 3D : le décor continu autour de la parcelle.
// Le sol du jeu se prolonge jusqu'à l'horizon, avec la même matière et les mêmes arbres. Au loin, chaque arbre est une image
// tirée de son vrai modèle (deux triangles). Quatre paysages à comparer : ?decor=vallee, bocage, lac ou nuages.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T || !G) return;
  const { RNG, clamp, lisse, lerp, fbm2, n2 } = G.outils, R0 = 236, TX = 640;
  const gauss = (x, z, a, b, s) => Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (s * s));
  // parcellaire : grille tordue ; renvoie le numéro du champ et la distance à la haie la plus proche
  function champ(x, z) {
    const X = x + Math.sin(z * .045 + 1) * 6 + Math.sin(z * .11) * 1.5, Z = z + Math.sin(x * .05) * 5, l = 15, r = Math.floor(Z / l), L = 19 + ((r * 7919) % 5 + 5) % 5 * 2.2, d = ((r * 5.3) % L + L) % L, c = Math.floor((X + d) / L);
    const fx = (X + d) - c * L, fz = Z - r * l, s = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
    return { id: s - Math.floor(s), bord: Math.min(fx, L - fx, fz, l - fz) };
  }
  const PAYS = {
    vallee: {
      nom: 'Vallée boisée', brume: .0044, dir: [.42, .33, .84], arbres: 12000,
      relief(x, z, d) {
        const p = x * .50 + z * -.87, a = Math.abs(p + 4 * Math.sin((x * .87 + z * .5) * .03)), f = fbm2(x * .021 + 5, z * .021 + 9, 3);
        return lisse(20, 92, a) * (13 + 26 * f) + lisse(110, 210, Math.hypot(x, z)) * (14 + 20 * f) + (fbm2(x * .07, z * .07, 2) - .5) * 3 * lisse(4, 22, d);
      },
      bois: (x, z, h, d) => clamp(lisse(3.2, 8, h + (fbm2(x * .05 + 3, z * .05, 3) - .5) * 9) * 1.05 + (fbm2(x * .06 + 40, z * .06, 3) > .60 ? .55 : 0), 0, 1),
      especes: h => h > 12 ? [.05, .95] : h > 6 ? [.45, .55] : [.9, .1],
      teinte: (x, z, h) => { const k = fbm2(x * .03 + 8, z * .03, 3); return [lerp(1.35, 2.1, k), lerp(2.1, 2.35, k), lerp(.95, 1.0, k)]; }
    },
    bocage: {
      nom: 'Bocage à perte de vue', brume: .0042, dir: [.42, .36, .84], arbres: 6500,
      relief(x, z, d) { const f = fbm2(x * .014 + 2, z * .014 + 7, 3); return ((f - .42) * 13 + Math.sin(x * .05 + z * .02) * .9) * lisse(3, 45, d) + lisse(95, 215, Math.hypot(x, z)) * (6 + 15 * fbm2(x * .018, z * .018 + 3, 2)); },
      bois: (x, z, h) => { const c = champ(x, z); return c.bord < 1.0 ? .6 : c.id > .9 ? .75 : .006; },
      especes: () => [1, 0],
      teinte(x, z) {
        const c = champ(x, z), P = [[1.5, 2.3, .95], [3.3, 2.5, .95], [1.15, 1.95, .95], [2.3, 2.3, 1.0], [2.5, 1.75, 1.15], [1.75, 2.5, .85]][Math.floor(c.id * 6)], s = .95 + .09 * Math.sin((c.id > .5 ? x : z) * 3.2) * (c.id > .3 ? 1 : 0), k = lisse(.3, 1.3, c.bord);
        return P.map((v, i) => lerp([.8, 1.15, .6][i], v * s, k));
      }
    },
    lac: {
      nom: 'Au bord du lac', brume: .0040, dir: [.40, .33, .86], arbres: 11000, eau: -.75,
      relief(x, z, d) {
        const s = (-x * .42 - z * .91) + 6 * Math.sin((x * .91 - z * .42) * .055) + 3 * Math.sin((x * .91 - z * .42) * .13 + 1), f = fbm2(x * .02 + 1, z * .02 + 4, 3); // s : avance vers le large
        const creux = lisse(16.5, 27, s) * (1 - lisse(88, 122, s)), rive = lisse(104, 190, s) * (16 + 34 * f), terre = (1 - lisse(-10, 16, s)) * lisse(8, 60, d) * (1.5 + 13 * f), ile = gauss(x, z, -52, -40, 9) * 6.5;
        return (fbm2(x * .06, z * .06, 2) - .5) * 1.6 * lisse(3, 16, d) + terre + rive - creux * 4.2 + ile * creux;
      },
      bois: (x, z, h, d) => h < .1 ? 0 : clamp(lisse(1.2, 4.5, h + (fbm2(x * .06 + 3, z * .06, 3) - .5) * 5) + (fbm2(x * .07 + 40, z * .07, 3) > .58 ? .5 : 0), 0, 1),
      especes: h => h > 12 ? [.1, .9] : [.72, .28],
      teinte(x, z, h) { const k = fbm2(x * .035 + 8, z * .035, 3), g = 1 - lisse(-.75, -.1, h); return [lerp(lerp(1.3, 2.0, k), 2.6, g), lerp(lerp(2.05, 2.3, k), 2.1, g), lerp(.95, 1.7, g)]; }
    },
    nuages: {
      nom: 'La terre sort des nuages', brume: .0040, dir: [.42, .34, .84], arbres: 6000, mer: true,
      relief(x, z, d) {
        const f = fbm2(x * .026 + 11, z * .026 + 3, 3), r = Math.hypot(x, z);
        return -2.7 * lisse(4, 12, d) + (gauss(x, z, -46, -38, 17) * 15 + gauss(x, z, -14, -70, 20) * 19 + gauss(x, z, -84, -12, 22) * 21 + gauss(x, z, 48, -42, 16) * 13 + gauss(x, z, 62, 14, 15) * 10 + gauss(x, z, -52, 34, 14) * 9 + gauss(x, z, 14, 66, 17) * 7) * (.65 + .7 * f) + lisse(105, 200, r) * (10 + 42 * f);
      },
      bois: (x, z, h, d) => clamp(lisse(2.2, 5, h) * .95, 0, 1),
      especes: h => h > 9 ? [.08, .92] : [.5, .5],
      teinte: (x, z, h) => { const k = fbm2(x * .04 + 8, z * .04, 3); return [lerp(1.3, 1.9, k), lerp(2, 2.25, k), .95]; }
    }
  };
  const P = PAYS[G.params.get('decor')] || null;

  // ---------- arbres lointains : chaque espèce est photographiée une fois, dans la lumière du jeu ----------
  const ESSENCES = ['chene', 'sapin'];
  let photo = null;
  function photographier(renderer) {
    if (photo) return photo;
    const F = window.SylveFlore, ids = ESSENCES.map((e, i) => F.especes[e] ? e : Object.keys(F.especes).filter(k => F.especes[k].type === 'arbre')[i]), c = 256, n = ids.length;
    const rt = new T.WebGLRenderTarget(c * n, c, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, encoding: T.sRGBEncoding });
    const s = new T.Scene(), sol = new T.DirectionalLight(new T.Color(1, .82, .6), 3), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100), tailles = [];
    sol.position.copy(G.u.uSoleilDir.value).multiplyScalar(20); s.add(sol, new T.HemisphereLight(new T.Color(.56, .70, .98), new T.Color(.5, .5, .36), 1.0));
    const tm = renderer.toneMapping, cc = renderer.getClearColor(new T.Color()).clone(), ca = renderer.getClearAlpha(), ac = renderer.autoClear;
    renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x24331a, 0); renderer.autoClear = false; renderer.clear();
    ids.forEach((id, i) => {
      const g = F.geometrie(id, 0); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y * 1.04, l = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.05, t = Math.max(h, 2 * l);
      const m = new T.Mesh(g, F.materiau(id)); m.frustumCulled = false; s.add(m); tailles.push(t);
      Object.assign(cam, { left: -t / 2, right: t / 2, top: t / 2, bottom: -t / 2 }); cam.position.set(9, h / 2 + 7, 16); cam.lookAt(0, h / 2, 0); cam.updateProjectionMatrix();
      rt.viewport.set(i * c, 0, c, c); rt.scissor.set(i * c, 0, c, c); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(s, cam); s.remove(m);
    });
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.toneMapping = tm;
    return (photo = { rt, tailles, n });
  }

  function creer(geo, o) {
    const grp = new T.Group(), H = geo.height, sd = geo.sdBox, q = o.qualite; grp.name = 'decor';
    // ----- carte du pays : teinte (x 0,5) et hauteur ; sert au sol et à l'eau -----
    const data = new Uint8Array(TX * TX * 4), pas = 2 * R0 / TX;
    const rnd = RNG(77), arbres = [], occ = {};
    for (let k = 0, n = P.arbres * (q === 0 ? .6 : 1); k < 90000 && arbres.length < n; k++) {
      const a = rnd() * 6.2832, r = 8 + Math.pow(rnd(), .72) * 205, x = Math.cos(a) * r, z = Math.sin(a) * r, d = sd(x, z); if (d < 2.2) continue;
      const h = H(x, z), w = P.bois(x, z, h, d); if (rnd() > w) continue;
      if (d < 5 || (d < 15 && x * P.dir[0] + z * P.dir[2] > 4)) continue; // rien de haut entre l'œil et la parcelle
      const cel = Math.round(x / 1.15) + ':' + Math.round(z / 1.15); if (occ[cel]) continue; occ[cel] = 1;
      arbres.push({ x, y: h, z, e: rnd() < P.especes(h)[0] ? 0 : 1, s: (.75 + rnd() * .6), c: .82 + rnd() * .36, m: rnd() < .5 });
    }
    const ombre = new Float32Array(TX * TX).fill(1), S = G.u.uSoleilDir.value;
    for (const t of arbres) for (const [av, ray, f] of [[.4, 1.0, .62], [1.6, 1.0, .74]]) { // ombre portée peinte au sol, à l'opposé du soleil
      const cx = (t.x - S.x * av + R0) / pas, cz = (t.z - S.z * av + R0) / pas, rr = ray * t.s / pas + .6;
      for (let j = Math.floor(cz - rr); j <= cz + rr; j++) for (let i = Math.floor(cx - rr); i <= cx + rr; i++) if (i >= 0 && j >= 0 && i < TX && j < TX) { const e = Math.hypot(i + .5 - cx, j + .5 - cz) / rr; if (e < 1) ombre[j * TX + i] = Math.min(ombre[j * TX + i], lerp(f, 1, e * e)); }
    }
    for (let j = 0; j < TX; j++) for (let i = 0; i < TX; i++) {
      const x = -R0 + (i + .5) * pas, z = -R0 + (j + .5) * pas, k = (j * TX + i) * 4, d = sd(x, z); if (d < -3) { data.fill(64, k, k + 4); continue; }
      const h = H(x, z), c = P.teinte(x, z, h), b = lisse(.5, 5, d), s = ombre[j * TX + i];
      for (let a = 0; a < 3; a++) data[k + a] = clamp(lerp(1, c[a], b) * s * .25, 0, 1) * 255;
      data[k + 3] = clamp((h + 4) / 6, 0, 1) * 255;
    }
    const carte = new T.DataTexture(data, TX, TX, T.RGBAFormat); carte.minFilter = T.LinearMipmapLinearFilter; carte.magFilter = T.LinearFilter; carte.generateMipmaps = true; carte.anisotropy = 4; carte.needsUpdate = true;

    // ----- sol : anneaux de plus en plus larges à partir du bord de la parcelle -----
    const NA = q === 0 ? 112 : 176, NR = q === 0 ? 40 : 58, bp = geo.contour(NA), n = (NA + 1) * (NR + 1), Po = new Float32Array(n * 3), N = new Float32Array(n * 3), Co = new Float32Array(n * 3), Uv = new Float32Array(n * 2), So = new Float32Array(n * 3), I = [];
    for (let i = 0, k = 0; i <= NR; i++) { const e = i === 0 ? -.35 : (Math.exp(i / NR * 4.6) - 1) / (Math.exp(4.6) - 1) * (R0 - 24);
      for (let j = 0; j <= NA; j++, k++) {
        const p = bp[j % NA], u = .02, gx = sd(p.x * 1.002 + u, p.y * 1.002) - sd(p.x * 1.002 - u, p.y * 1.002), gz = sd(p.x * 1.002, p.y * 1.002 + u) - sd(p.x * 1.002, p.y * 1.002 - u), L = Math.hypot(gx, gz) || 1;
        // les directions s'ouvrent vers l'extérieur : aucun anneau ne se croise
        const an = Math.atan2(p.y, p.x), w = lisse(0, 60, e), dx = lerp(gx / L, Math.cos(an), w), dz = lerp(gz / L, Math.sin(an), w), x = p.x + dx * e, z = p.y + dz * e, h = H(x, z), v = Math.max(.12, e * .03);
        Po.set([x, h - (i === 0 ? .02 : 0), z], k * 3); Uv.set([x * .42, z * .42], k * 2);
        const nx = H(x - v, z) - H(x + v, z), nz = H(x, z - v) - H(x, z + v), nl = Math.hypot(nx, 2 * v, nz); N.set([nx / nl, 2 * v / nl, nz / nl], k * 3);
        const m = geo.matiere(x, z, h), f = lisse(0, 4, e), pente = 1 - 2 * v / nl; // la teinte du milieu voisin se fond dans celle du pays
        Co.set(m.c.map(c => lerp(c, 1, f)), k * 3); So.set([lerp(m.sol, .07 + lisse(.5, .62, fbm2(x * .2, z * .2, 3)) * .3 + (P.eau ? (1 - lisse(P.eau - .1, P.eau + .5, h)) * .9 : 0), f), Math.max(m.roche * (1 - f), lisse(.30, .45, pente)), m.neige * (1 - f)], k * 3);
        if (i && j) { const a = k, b = k - 1, c = k - NA - 1, d = c - 1; I.push(d, c, b, b, c, a); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Po, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(Co, 3)); g.setAttribute('uv', new T.BufferAttribute(Uv, 2)); g.setAttribute('aSol', new T.BufferAttribute(So, 3)); g.setIndex(I);
    const mat = o.materiauSol(G.textures(q), { carte, r: R0 }); mat.side = T.DoubleSide;
    const sol = new T.Mesh(g, mat); sol.frustumCulled = false; sol.receiveShadow = true; grp.add(sol);

    // ----- arbres -----
    const ph = photographier(o.renderer), gA = new T.InstancedBufferGeometry(), A = new Float32Array(arbres.length * 4), B = new Float32Array(arbres.length * 3);
    arbres.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z).forEach((t, i) => { A.set([t.x, t.y - .06, t.z, ph.tailles[t.e] * t.s], i * 4); B.set([t.e / ph.n, t.c, t.m ? 1 : 0], i * 3); });
    gA.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); gA.setIndex([0, 1, 2, 2, 1, 3]);
    gA.setAttribute('aA', new T.InstancedBufferAttribute(A, 4)); gA.setAttribute('aB', new T.InstancedBufferAttribute(B, 3)); gA.instanceCount = arbres.length;
    const mA = new T.ShaderMaterial({
      fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { tP: { value: ph.rt.texture }, uN: { value: 1 / ph.n }, uNuit: G.u.uNuit }), side: T.DoubleSide,
      vertexShader: `attribute vec4 aA; attribute vec3 aB; uniform float uN; varying vec2 vU; varying float vC; varying float vY;
        #include <fog_pars_vertex>
        void main(){ vec4 c = modelMatrix * vec4( aA.xyz, 1. ); vec3 d = cameraPosition - c.xyz; vec2 r = normalize( vec2( d.z, -d.x ) + 1e-4 );
          vec3 av = normalize( d ); vec3 dr = vec3( r.x, 0., r.y ), ha = normalize( cross( av, dr ) ); // panneau tourné vers l'œil, un peu couché vu de haut
          ha = normalize( mix( vec3( 0., 1., 0. ), ha, .55 ) );
          c.xyz += ( dr * position.x + ha * ( position.y - .07 ) ) * aA.w;
          vU = vec2( ( ( aB.z > .5 ? 1. - uv0( position ).x : uv0( position ).x ) * .98 + .01 ) * uN + aB.x, position.y ); vC = aB.y; vY = position.y;
          vec4 mvPosition = viewMatrix * c; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`.replace('void main()', 'vec2 uv0( vec3 p ){ return vec2( p.x + .5, p.y ); }\nvoid main()'),
      fragmentShader: `uniform sampler2D tP; uniform float uNuit; varying vec2 vU; varying float vC; varying float vY;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec4 t = texture2D( tP, vU ); if( t.a < .38 ) discard; vec3 c = pow( t.rgb / max( t.a, .4 ), vec3( 2.2 ) ) * vC * vec3( .50, .56, .46 ); c *= mix( .55, 1.15, smoothstep( .05, .75, vY ) ); c = mix( c, c * vec3( .13, .18, .34 ), uNuit ); gl_FragColor = vec4( c, 1. );
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          #include <fog_fragment>
        }`
    });
    const bois = new T.Mesh(gA, mA); bois.frustumCulled = false; grp.add(bois);

    // ----- herbe haute au bord de la parcelle : la lisière ne se voit pas -----
    const F = window.SylveFlore, hb = F.herbe(1), touffes = [];
    for (let k = 0; k < 60000 && touffes.length < (q === 0 ? 1500 : 6000); k++) { const x = (rnd() - .5) * 62, z = (rnd() - .5) * 54, d = sd(x, z); if (d < -.6 || d > 16 || rnd() < Math.pow(d / 16, .6)) continue; const h = H(x, z); if (P.eau && h < P.eau + .3) continue; touffes.push([x, h, z]); }
    const im = new T.InstancedMesh(hb.geometrie, hb.materiau, touffes.length), M = new T.Matrix4(), Qt = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), t0 = F.solTeinte('prairie'), col = new T.Color();
    touffes.forEach((p, i) => { const s = (.95 + rnd() * .7) * (1 - .35 * lisse(4, 15, sd(p[0], p[2]))); M.compose(V.set(p[0], p[1], p[2]), Qt.setFromEuler(E.set(0, rnd() * 6.28, 0)), W.set(s, s, s)); im.setMatrixAt(i, M); im.setColorAt(i, col.copy(t0).multiplyScalar(.75 + rnd() * .45)); });
    im.frustumCulled = false; im.receiveShadow = true; grp.add(im);

    // ----- lac -----
    if (P.eau) {
      const w = new T.Mesh(new T.PlaneGeometry(2 * R0 - 40, 2 * R0 - 40).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: true, defines: { CIEL_SIMPLE: 1 }, uniforms: { uSoleilDir: G.u.uSoleilDir, uTemps: G.u.uTemps, uNuit: G.u.uNuit, tH: { value: carte }, uR: { value: R0 }, uEau: { value: P.eau }, uFog: { value: P.brume } },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'varying vec3 vW; uniform sampler2D tH; uniform float uR; uniform float uEau; uniform float uFog;' + G.GLSL.CIEL + `
          void main(){ vec3 V = cameraPosition - vW; float D = length( V ); V /= D; float h = texture2D( tH, ( vW.xz + uR ) / ( 2. * uR ) ).a * 6. - 4., prof = uEau - h; if( prof < 0. ) discard;
            vec2 q = vW.xz * .55 + uTemps * vec2( .05, .03 ), q2 = vW.xz * 1.7 - uTemps * vec2( .04, .08 ); float e = .08, f = .055 / ( 1. + D * .012 );
            float a = fbm3( q ) + .4 * fbm3( q2 ), ax = fbm3( q + vec2( e, 0. ) ) + .4 * fbm3( q2 + vec2( e, 0. ) ), az = fbm3( q + vec2( 0., e ) ) + .4 * fbm3( q2 + vec2( 0., e ) );
            vec3 N = normalize( vec3( ( a - ax ) / e * f, 1., ( a - az ) / e * f ) ), R = reflect( -V, N ); R.y = abs( R.y ) + .02; float F = .03 + .97 * pow( 1. - max( dot( N, V ), 0. ), 5. );
            vec3 corps = mix( vec3( .10, .20, .17 ), vec3( .018, .075, .10 ), smoothstep( 0., 2., prof ) ) * ( 1. - uNuit * .8 );
            vec3 c = mix( corps, ciel( normalize( R ), 0. ), F ) + mix( vec3( 1., .86, .62 ), vec3( .6, .7, 1. ), uNuit ) * pow( max( dot( R, uSoleilDir ), 0. ), 260. ) * mix( 9., 3., uNuit );
            c = mix( c, vec3( .95, .93, .88 ) * ( 1. - uNuit * .8 ), ( 1. - smoothstep( .02, .13, prof + ( a - .7 ) * .1 ) ) * .35 );
            c = mix( mix( vec3( .66, .74, .86 ), vec3( .035, .06, .12 ), uNuit ), c, exp( -uFog * uFog * D * D ) );
            gl_FragColor = vec4( c, mix( smoothstep( 0., .5, prof ) * .9 + .06, 1., F ) );
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`
      }));
      w.position.y = P.eau; w.renderOrder = 1; grp.add(w);
    }
    // ----- mer de nuages : la même brume que celle du jeu, en couronne -----
    let mer = null;
    if (P.mer && window.SylveEffets) {
      const L = [], r2 = RNG(9); for (let k = 0; k < 900; k++) { const a = r2() * 6.2832, r = 16 + Math.sqrt(r2()) * 74, x = Math.cos(a) * r, z = Math.sin(a) * r, d = sd(x, z); if (d > 7.5 + 3 * n2(x * .2, z * .2)) L.push({ x, z, r: 4.5 }); }
      mer = window.SylveEffets.brume({ zones: { horizon: L }, hauteurSol: H, geo: Object.assign({}, geo, { height: () => -1.7 }), epaisseur: 5, echelle: .42 }); mer.objet.name = 'decor:mer'; grp.add(mer.objet);
    }
    return { objet: grp, arbres: arbres.length, maj(t, dt) { if (mer) mer.maj(t, dt); } };
  }
  G.decor = P ? { nom: P.nom, dir: new T.Vector3(...P.dir).normalize(), densite: P.brume, relief: P.relief, creer } : null;
})();
