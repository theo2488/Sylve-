// Sylve, moteur 3D : remplaçants simples si la flore, la faune ou les effets échouent.
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T) return;
  const { RNG, clamp, lerp, C } = G.outils, u = G.u;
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
      solTeinte(b) { return new T.Color({ friche: '#a9a252', prairie: '#5f9a35', mare: '#4f8f38', bocage: '#55953a', foret: '#3f7a30', ripisylve: '#4f8f40', tourbiere: '#8a8a3c', marais: '#7f9a58', montagne: '#6a9a45' }[b] || '#5f9a35').convertSRGBToLinear(); }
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
        return { objet: g, rayonClic: Math.max(.25, r * 1.6), maj(t, dt, survol) { if (G.RM) return; m.position.y = vol ? Math.sin(t * 3 + ph) * .08 * (1 - survol) : 0; if (vol) { m.position.x = Math.sin(t * .6 + ph) * .8 * (id === 'mesange' ? .2 : 1); m.position.z = Math.cos(t * .45 + ph) * .6 * (id === 'mesange' ? .2 : 1); } } };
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
              const f = F[b]; f.im.visible = f.a > .01; if (!f.im.visible || (G.RM && !f.sale)) continue; f.sale = false;
              f.mat.opacity = .94 * Math.pow(f.a, 1.6); f.mat.emissiveIntensity = .45 * (1 - u.uNuit.value * .7);
              const up = (1 - f.a) * 1.2, gs = 1 + (1 - f.a) * .35;
              f.base.forEach((b0, i) => {
                const clr = f.clr ? clamp((Math.hypot(b0.x - f.clr.x, b0.z - f.clr.z) - f.clr.r) / 2.5, 0, 1) : 1, k = b0.s * gs * clr;
                p.set(b0.x + (G.RM ? 0 : Math.sin(t * .25 + b0.ph) * .25), b0.y + up, b0.z); s.set(k * 1.2, k * .75, k); m4.compose(p, q, s); f.im.setMatrixAt(i, m4);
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
        return { objet: g, maj(t, dt, p) { tas.scale.set(.2 + p * .9, .1 + p * .5, .2 + p * .8); if (!G.RM) board.rotation.y = Math.sin(t * 1.5) * .15; }, fin() {} };
      },
      orogenese(o) {
        const g = new T.Group(), bx = new T.BoxGeometry(1, 1, 1);
        const A = new T.Mesh(bx, new T.MeshStandardMaterial({ color: 0x9a7a58, roughness: 1 })), B = new T.Mesh(bx, new T.MeshStandardMaterial({ color: 0x5f7385, roughness: 1 }));
        A.scale.set(26, 2, 27); B.scale.set(26, 2, 27); g.add(A, B);
        const BEATS = [0, 2.6, 8, 12.5, 17, 21]; let tt = 0;
        const R = {
          objet: g, fini: false,
          maj(t, dt) {
            tt += dt * (G.RM ? 3 : 1);
            const kp = E.easeIO(clamp((tt - 2.6) / 5.6, 0, 1)), ko = E.easeIO(clamp((tt - 17) / 3, 0, 1));
            A.position.set(-30 + kp * 26, -9.5 - ko * 8, 0); B.position.set(44 - kp * 22, -9.5 - kp * 1.4 - ko * 8, 0); B.rotation.z = kp * .22;
            o.definirMontagne(E.easeIO(clamp((tt - 8) / 9, 0, 1)));
            o.secousse(G.RM ? 0 : Math.sin(clamp((tt - 8) / 9, 0, 1) * Math.PI) * .16);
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
        return { objet: pts, maj(t, dt) { if (G.RM) return; const A = geo.attributes.position; for (let i = 0; i < n; i++) { let y = A.getY(i) + dt * .12; if (y > 4.8) y = .3; A.setY(i, y); A.setX(i, A.getX(i) + Math.sin(t * .8 + i) * dt * .1); } A.needsUpdate = true; } };
      }
    };
  }
  G.remplacants = { flore: floreSimple, faune: fauneSimple, effets: effetsSimples };
})();
