// Sylve, moteur 3D : cinématique de la Vouivre (ripisylve), d'après le folklore de l'Est de la France : un serpent ailé, une escarboucle
// au front, qu'elle dépose sur la berge le temps de boire. Modèle et mise en scène originaux. Outils : G.corpsSouple (mythe-kraken.js).
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.corpsSouple) return;
  const { RNG, clamp, lisse, lerp, C, mixC } = G.outils, O = G.corpsSouple, { chaine, reperer, Peau, semis, lueurs, nappe, rail, bosse, AJOUT, SORTIE, TAU } = O;
  const D = 19.5, ARRET = 6.6, ENVOL = 13.1; // secondes : elle s'arrête, elle s'envole
  const COU = 4.4, LONG = 11.5; // longueur du cou, du corps derrière lui
  const DEPOSE = 8.75, REPREND = 12.3; // la pierre quitte le front, puis y revient

  function creer(ctx) {
    const geo = ctx.geo, q = ctx.q, sol = ctx.sol, grp = new T.Group(), r = RNG(88); grp.name = 'mythe:vouivre';
    // ---------- la rivière : la même ligne d'eau que dans eau.js, prolongée dans l'étang ; [x, z], de l'aval vers l'amont ----------
    const c0 = new T.CatmullRomCurve3(geo.STREAM.map(p => new T.Vector3(p[0], 0, p[1]))), RIV = c0.getSpacedPoints(90).reverse(), eauY = RIV.map(p => Math.max(sol(p.x, p.z) + .17, geo.WATER_Y + .01)), Yl = eauY.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(90, i + 3); j++) { s += eauY[j]; n++; } return Math.max(eauY[i], s / n); });
    const large0 = [[-44, -23], [-38, -20.5], [-32, -18.4], [-26, -16.6], [-21, -15.2]], AX = large0.map(p => [p[0], -.40, p[1], 4.4]).concat(RIV.map((p, i) => [p.x, Yl[i], p.z, (.32 + (90 - i) / 91 * .18) * 1.6 * geo.ech * 1.05]));
    const LR = [0]; for (let i = 1; i < AX.length; i++) LR.push(LR[i - 1] + Math.hypot(AX[i][0] - AX[i - 1][0], AX[i][2] - AX[i - 1][2]));
    const surEau = (l, v) => { let i = 0; while (i < AX.length - 2 && LR[i + 1] < l) i++; const f = clamp((l - LR[i]) / (LR[i + 1] - LR[i]), 0, 1), a = AX[i], b = AX[i + 1]; return v.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); };
    const presDe = x => { let i = 0; while (i < AX.length - 1 && AX[i][0] < x) i++; return LR[i]; }; // distance le long de l'eau, à l'abscisse x
    const L0 = presDe(-14.6), PI0 = new T.Vector3(-11.9, 0, -10.35), QB = surEau(presDe(-10.6), new T.Vector3()).clone(); PI0.y = sol(PI0.x, PI0.z) + .19; QB.z += .1;

    // ---------- la route du corps, échantillonnée une fois : nage, arrêt, envol, grand virage au-dessus de la prairie, puis le massif ----------
    const VOL = [[ENVOL, 0, 0, 0], [13.9, -9.6, 2.5, -11.2], [14.8, -4.6, 5.2, -7.4], [15.7, -5.2, 7, -.8], [16.6, -11.5, 8.6, 1.6], [17.4, -14, 10.4, -4.6], [18.2, -7.5, 13, -13], [19, 6, 17, -20], [D + .3, 28, 22, -31]].map(a => [a[0], a[1], a[2], a[3], 0, 0, 0]);
    const a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(); surEau(L0, a); VOL[0][1] = a.x; VOL[0][2] = a.y + .15; VOL[0][3] = a.z; const vole = rail(VOL), DT = .05, NR = Math.round(D / DT) + 8, RX = new Float32Array((NR + 1) * 3), RS = new Float32Array(NR + 1), AVANT = 1.2;
    const nage = t => { const f = clamp(t / ARRET, 0, 1); return lerp(AVANT, L0, f + .16 * Math.sin(Math.PI * f) * (1 - f) + (f * f * (3 - 2 * f) - f) * .35); };
    for (let i = 0; i <= NR; i++) {
      const t = i * DT; if (t < ENVOL) { const l = nage(t), am = Math.sin(l * .95) * lerp(.95, .42, lisse(18, 28, l)); surEau(l - .2, b); surEau(l + .2, d); surEau(l, a); const x = d.x - b.x, z = d.z - b.z, n = Math.hypot(x, z) || 1; a.x += z / n * am; a.z -= x / n * am; a.y += .08; if (t >= ARRET) a.set(RX[Math.round(ARRET / DT - 1) * 3], RX[Math.round(ARRET / DT - 1) * 3 + 1], RX[Math.round(ARRET / DT - 1) * 3 + 2]); }
      else { const p = vole(t); if (t < ENVOL + .5) { const e = lisse(0, .5, t - ENVOL), j = Math.round((ENVOL - .05) / DT) * 3; a.set(lerp(RX[j], p[0], e), lerp(RX[j + 1], p[1], e), lerp(RX[j + 2], p[2], e)); } else a.set(p[0], p[1], p[2]); }
      RX.set([a.x, a.y, a.z], i * 3); RS[i] = i ? RS[i - 1] + Math.hypot(a.x - RX[i * 3 - 3], a.y - RX[i * 3 - 2], a.z - RX[i * 3 - 1]) : 0;
    }
    const arc = t => { const f = clamp(t / DT, 0, NR - .001), i = f | 0; return lerp(RS[i], RS[i + 1], f - i); };
    // point de la route à la distance s ; avant le départ, on prolonge vers le large
    const surRoute = (s, v) => { if (s <= 0) return v.set(RX[0] + s * .92, RX[1] - .02, RX[2] + s * .39); let i = 0, j = NR; while (j - i > 1) { const m = (i + j) >> 1; if (RS[m] <= s) i = m; else j = m; } const f = clamp((s - RS[i]) / Math.max(1e-5, RS[j] - RS[i]), 0, 1), k = i * 3; return v.set(lerp(RX[k], RX[k + 3], f), lerp(RX[k + 1], RX[k + 4], f), lerp(RX[k + 2], RX[k + 5], f)); };

    // ---------- le corps : une peau (corps, tête, mâchoire, cornes, doigts des ailes) ----------
    const p = new Peau(), ch = [], cn = n => { ch.push(chaine(n)); return ch.length - 1; }, NC = 64, TOT = COU + LONG;
    const CORPS = cn(NC), TETE = cn(6), MACH = cn(4), CORN = [cn(6), cn(6)], OREI = [cn(5), cn(5)];
    const ray = s => { const l = s * TOT; return l < COU ? lerp(.40, .235, lisse(1, 0, l / COU)) - .06 * Math.sin(Math.PI * l / COU) : .40 + .09 * Math.sin(Math.PI * clamp((l - COU) / 5, 0, 1)) - .455 * Math.pow(lisse(2.5, LONG, l - COU), 1.1); }; // s = 0 à la nuque
    const DOS = C('#0c4440'), DOS2 = C('#062a30'), FL = C('#4e7a3a'), OR = C('#b08a34'), VEN = C('#e2d3a0');
    const teinte = (s, an) => { const v = Math.sin(an), l = s * TOT, ban = .5 + .5 * Math.sin(l * 2.6 + Math.sin(an * 2) * .8); return v > .1 ? mixC(mixC(DOS, DOS2, ban), FL, clamp(.5 - v * .7, 0, 1) * .8) : v > -.45 ? mixC(FL, OR, clamp(-v * 2.2, 0, 1)) : mixC(OR, VEN, clamp((-v - .45) * 4, 0, 1)); };
    p.long = TOT; p.tube(CORPS, 0, 1, [34, 58, 92][q], [7, 9, 12][q], (s, an) => { const e = Math.max(.03, ray(s)); return [e, e * (Math.sin(an) > 0 ? 1.08 : .92)]; }, teinte, () => 1);
    const cone = new T.ConeGeometry(1, 1, 4), boule = new T.SphereGeometry(1, [6, 8, 10][q], [5, 6, 8][q]), Mm = new T.Matrix4(), Qq = new T.Quaternion(), Ee = new T.Euler(), pc = (k, s, g, x, y, z, rx, ry, rz, sx, sy, sz, col, n) => { Mm.compose(new T.Vector3(x, y, z), Qq.setFromEuler(Ee.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)); p.piece(k, s, g, Mm, col, n); };
    for (let i = 0, n = [18, 32, 48][q]; i < n; i++) { const s = .03 + i / n * .93, e = ray(s), h = .30 * (.5 + .5 * Math.sin(Math.PI * Math.min(1, s * 1.25 + .1))); pc(CORPS, s, cone, 0, e * 1.02 + h * .32, .06, .95, 0, 0, .028, h * 1.25, h * .45, mixC(OR, C('#c8452a'), .55), 0); } // crête
    { // bout de queue : une feuille
      const k = cn(6); ch.queue = k; p.ruban(k, 5, s => .42 * Math.pow(Math.sin(Math.PI * clamp(s * .9 + .06, 0, 1)), 1.2), .1, (s, e) => mixC(C('#8a2f26'), OR, Math.abs(e) * .5), 0, 2);
    }
    // tête : crâne en coin, arcades, museau ; z de la nuque (0) au nez (1), longueur 1,25
    const crane = [[.235, .23], [.30, .27], [.335, .28], [.27, .235], [.20, .17], [.17, .135], [.12, .09]], rc = s => { const f = clamp(s, 0, 1) * 6, i = Math.min(5, f | 0), t = f - i; return [lerp(crane[i][0], crane[i + 1][0], t), lerp(crane[i][1], crane[i + 1][1], t)]; };
    p.long = 1.25; p.tube(TETE, 0, 1, [7, 10, 14][q], [8, 10, 14][q], (s, an) => { const e = rc(s), v = Math.sin(an); return [e[0] * (1 + .12 * Math.pow(Math.abs(Math.cos(an)), 6) * bosse(.2, .4, .5, .7, s)), v < 0 ? e[1] * .55 : e[1] * (1 + .18 * bosse(.25, .4, .45, .6, s) * Math.abs(Math.cos(an)))]; }, (s, an) => mixC(teinte(0, an), DOS, .3), () => 1);
    p.piece(TETE, 1, boule, new T.Matrix4().makeScale(.12, .085, .1), DOS, 1);
    p.long = 1; p.tube(MACH, 0, 1, 6, [6, 8, 10][q], (s, an) => [lerp(.27, .10, s), (Math.sin(an) > 0 ? .04 : .13) * (1 - s * .5)], (s, an) => Math.sin(an) > .2 ? C('#8c3040') : mixC(OR, VEN, .6), () => 1);
    for (const c of [-1, 1]) {
      pc(TETE, .44, boule, c * .275, .14, 0, 0, 0, 0, .05, .062, .088, [1, .72, .1], 3); // œil d'or
      pc(TETE, .46, boule, c * .24, .23, 0, .2, 0, c * -.35, .085, .04, .17, DOS2, 1); // arcade
      pc(TETE, .97, boule, c * .06, .07, .05, 0, 0, 0, .022, .018, .03, [.02, .02, .02], 0);
      for (let i = 0; i < 4; i++) pc(TETE, .62 + i * .11, cone, c * (.17 - i * .02), -.12, 0, Math.PI, 0, 0, .018, i === 2 ? .16 : .09, .018, VEN, 0); // crocs
      const k = c > 0 ? 1 : 0; p.long = 1.1; p.tube(CORN[k], 0, 1, 7, [4, 5, 6][q], s => [.075 * (1 - s * .92), .075 * (1 - s * .92)], s => mixC(C('#3b2c22'), C('#e0c58c'), s), () => 0);
      p.ruban(OREI[k], 4, s => .13 * Math.sin(Math.PI * clamp(s * .85 + .12, 0, 1)), .2, (s, e) => mixC(C('#a8402c'), C('#e0a04a'), s * .7), 0, 2);
    }
    // ailes : bras, quatre doigts ; la membrane est un maillage à part
    const AIL = [-1, 1].map(c => ({ c, bras: cn(7), doigts: [0, 1, 2, 3].map(() => cn(7)) }));
    for (const A of AIL) { p.long = 3; p.tube(A.bras, 0, 1, 8, [5, 6, 8][q], s => [.13 * (1 - s * .45), .13 * (1 - s * .45)], (s, an) => Math.sin(an) > 0 ? DOS : FL, () => 1); for (const k of A.doigts) p.tube(k, 0, 1, 6, [3, 4, 5][q], s => [.055 * (1 - s * .8), .055 * (1 - s * .8)], s => mixC(FL, OR, s), () => 0); }
    cone.dispose(); boule.dispose();
    const PU = { uPi: { value: new T.Vector4(0, 0, 0, 1) }, uT: { value: 0 } };
    const eclaire = (m, ecailles, cle) => {
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, PU); s.vertexShader = 'attribute float aX; varying float vX; varying vec3 vPl; varying vec3 vNl; varying vec2 vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vX = aX; vPl = position; vNl = normal; vUp = uv;');
        s.fragmentShader = 'uniform vec4 uPi; uniform float uT; varying float vX; varying vec3 vPl; varying vec3 vNl; varying vec2 vUp;' + G.GLSL.BRUIT + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float brill = 0.;\n' + (ecailles ? `
          if( vX > .5 && vX < 1.5 ){ // écailles en quinconce, liseré clair, irisation
            vec2 e = vec2( vUp.x * 18., vUp.y * ( ${(TOT * 7).toFixed(1)} ) ); e.x += .5 * mod( floor( e.y ), 2. ); vec2 g = fract( e ) - vec2( .5, .05 ); float re = length( g * vec2( 1., .78 ) ), al = h21( floor( e ) );
            diffuseColor.rgb *= ( .72 + .5 * al ) * mix( 1.25, .32, smoothstep( .28, .62, re ) ); brill = smoothstep( .10, .0, abs( re - .40 ) );
            diffuseColor.rgb += vec3( .02, .16, .14 ) * brill * ( .4 + al ); }` : `
          { float nv = abs( fract( vUp.x * 3. ) - .5 ), ve = smoothstep( .10, .0, abs( vn( vec2( vUp.x * 9., vUp.y * 6. ) ) - .5 ) ); diffuseColor.rgb *= 1. - .16 * ve; diffuseColor.rgb *= .8 + .4 * vn( vec2( vUp.x * 40., vUp.y * 3. ) ); brill = .3; }`))
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 l = uPi.xyz - vPl; float d2 = dot( l, l ), nl = dot( normalize( vNl ), l / sqrt( d2 + .001 ) ); ${ecailles ? 'nl = max( nl, 0. )' : 'nl = .35 + .65 * abs( nl )'};
            totalEmissiveRadiance += ( diffuseColor.rgb + .05 + .12 * brill ) * vec3( 3.4, .22, .16 ) * nl * uPi.w / ( .22 + d2 * .32 ); if( vX > 2.5 ) totalEmissiveRadiance += vec3( 1.5, .85, .1 );
            float bo = pow( 1. - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3. ); totalEmissiveRadiance += vec3( .05, .16, .22 ) * bo; }`);
      };
      m.customProgramCacheKey = () => cle; return m;
    };
    const corps = new T.Mesh(p.geo(ch), eclaire(new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .18, side: T.DoubleSide }), true, 'vouivre')); corps.frustumCulled = false; corps.castShadow = q > 0; grp.add(corps);
    // membranes : 4 panneaux par aile, tendus entre les doigts puis jusqu'au flanc
    const MU = [3, 4, 5][q], MV = [4, 6, 8][q], NV = 8 * (MU + 1) * (MV + 1), mP = new Float32Array(NV * 3), mN = new Float32Array(NV * 3), mU = new Float32Array(NV * 2), mC = new Float32Array(NV * 3), mI = [];
    for (let w = 0, o = 0; w < 8; w++) for (let i = 0; i <= MU; i++) for (let j = 0; j <= MV; j++, o++) { const s = j / MV, k = mixC(C('#7c1f2a'), C('#d2702e'), s * .8), e = 1 - .35 * Math.abs(i / MU * 2 - 1); mC.set([k[0] * e, k[1] * e, k[2] * e], o * 3); mU.set([(w % 4 + i / MU) / 4, s], o * 2); if (i < MU && j < MV) mI.push(o, o + 1, o + MV + 1, o + 1, o + MV + 2, o + MV + 1); }
    const gm = new T.BufferGeometry(); for (const [n, A, k] of [['position', mP, 3], ['normal', mN, 3], ['uv', mU, 2], ['color', mC, 3]]) gm.setAttribute(n, new T.BufferAttribute(A, k)); gm.setAttribute('aX', new T.BufferAttribute(new Float32Array(NV), 1)); gm.setIndex(mI); gm.attributes.position.setUsage(T.DynamicDrawUsage); gm.attributes.normal.setUsage(T.DynamicDrawUsage);
    const voile = new T.Mesh(gm, eclaire(new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: T.DoubleSide, emissive: new T.Color(.05, .012, .008) }), false, 'vouivreAile')); voile.frustumCulled = false; voile.castShadow = q > 0; grp.add(voile);

    // ---------- l'escarboucle ----------
    const pierre = new T.Mesh(new T.OctahedronGeometry(.145, q ? 1 : 0), new T.ShaderMaterial({ transparent: true, uniforms: { uT: PU.uT }, vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vO; void main(){ vO = position; vec4 m = modelViewMatrix * vec4( position, 1. ); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vO; uniform float uT; void main(){ float f = abs( dot( normalize( vN ), normalize( vV ) ) ); vec3 c = mix( vec3( .42, .003, .014 ), vec3( 2.6, .12, .10 ), pow( f, 5. ) ) * ( .85 + .15 * sin( uT * 4. + vO.y * 20. ) ); c += vec3( 1.1, .25, .2 ) * pow( f, 24. ) * step( .3, fract( vO.x * 3. + vO.y * 5. ) ); gl_FragColor = vec4( c, 1. );' + SORTIE + '}' })); pierre.geometry.computeVertexNormals(); pierre.frustumCulled = false; pierre.renderOrder = 11; // après les halos : elle garde ses facettes
    grp.add(pierre);
    const halo = lueurs(4); grp.add(halo.objet);

    // ---------- la rivière qui s'allume : un ruban de lumière sur l'eau ----------
    const aP = [], aV = [], aI = [], pas = [3, 2, 1][q]; let nr = 0; for (let i = 1; i < AX.length - 2; i += i < 6 ? 1 : pas) { const A = AX[i - 1], B = AX[i + 1], M = AX[i], tx = B[0] - A[0], tz = B[2] - A[2], l = Math.hypot(tx, tz) || 1; for (let k = -2; k <= 2; k++) { const w = M[3] * k / 2; aP.push(M[0] + tz / l * w, M[1] + .035, M[2] - tx / l * w); aV.push(LR[i], k / 2); } nr++; }
    for (let i = 0; i < nr - 1; i++) for (let k = 0; k < 4; k++) { const e = i * 5 + k; aI.push(e, e + 5, e + 1, e + 1, e + 5, e + 6); }
    const gr = new T.BufferGeometry(); gr.setAttribute('position', new T.Float32BufferAttribute(aP, 3)); gr.setAttribute('aR', new T.Float32BufferAttribute(aV, 2)); gr.setIndex(aI);
    const LP = presDe(PI0.x), RU = { uPi: PU.uPi, uT: PU.uT, uFront: { value: 0 }, uLum: { value: 0 }, uLP: { value: LP }, uSil: { value: 0 }, uSilA: { value: 0 } };
    const flot = new T.Mesh(gr, new T.ShaderMaterial({ uniforms: RU, transparent: true, depthWrite: false, side: T.DoubleSide, ...AJOUT, vertexShader: 'attribute vec2 aR; varying vec2 vR; varying vec3 vP; void main(){ vR = aR; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: 'varying vec2 vR; varying vec3 vP; uniform vec4 uPi; uniform float uT; uniform float uFront; uniform float uLum; uniform float uLP; uniform float uSil; uniform float uSilA;' + G.GLSL.BRUIT + `void main(){
        float bord = smoothstep( 1., .45, abs( vR.y ) + .25 * ( vn( vP.xz * 1.7 + uT * .3 ) - .5 ) ); vec2 q = vec2( vR.y * 1.7, vR.x * .8 + uT * .7 );
        float n = fbm3( q * 1.3 ), veine = pow( 1. - abs( 2. * vn( q * 1.5 + n * 1.6 ) - 1. ), 4. ), fin = pow( 1. - abs( 2. * vn( q * 3.7 - n * 2. - uT * .3 ) - 1. ), 5. );
        float d = distance( vP, uPi.xyz ), refl = uPi.w / ( .5 + d * d * .34 ); // lueur de la pierre sur l'eau
        vec3 c = vec3( 1.5, .05, .06 ) * refl * ( .12 + 1.5 * n * n + 1.1 * fin );
        float x = abs( vR.x - uLP ), front = smoothstep( uFront, uFront - 3., x ), tete = exp( -pow( ( x - uFront + 1.5 ) * .8, 2. ) );
        c += ( mix( vec3( .10, .002, .012 ), vec3( .95, .035, .06 ), smoothstep( .3, .75, n ) ) + vec3( 1.7, .32, .20 ) * ( veine * .32 + fin * .42 ) * ( .3 + n ) ) * front * uLum + vec3( 1.1, .28, .18 ) * tete * uLum * ( .3 + n );
        float s = uSil - vR.x; float ec = step( 0., s ) * exp( -s * .16 ) * smoothstep( .16, .0, abs( abs( vR.y ) - min( .85, .14 + s * .075 ) ) ) * smoothstep( .35, .7, vn( vec2( vR.x * 3., vR.y * 9. ) ) ); // sillage
        c += vec3( .42, .46, .52 ) * ec * uSilA; gl_FragColor = vec4( c * bord, 1. );` + SORTIE + '}' })); flot.frustumCulled = false; flot.renderOrder = 4; grp.add(flot);
    const berge = nappe(-24, -19, -3, -4, [18, 30, 44][q], [14, 22, 32][q], (x, z) => Math.max(sol(x, z), -.46)); berge.couleur.setRGB(1, .055, .04); grp.add(berge.objet);

    // ---------- gouttes : sillage, ruissellement à l'envol ----------
    const gt = semis([200, 480, 900][q], { g: 7, etire: .28 }), ng = gt.objet.geometry.attributes.iA.count, c1 = [.72, .82, .95], c2 = [1.3, .42, .36];
    for (let i = 0; i < ng * .4; i++) { const t = r() * 6.4, s = arc(t) - r() * 3 + 1; surRoute(s, a); const w = r() < .5 ? -1 : 1; gt.jet(t, a.x, a.y + .05, a.z, (r() - .5) * 1.4, .8 + r() * 1.9, w * (.4 + r() * 1.2), .5 + r() * .5, .018 + r() * .025, c1); }
    for (let i = 0; gt.n < ng && i < ng; i++) { const f = r(), t = ENVOL - .15 + Math.pow(f, 1.5) * 2.6, s = arc(t) - r() * 11 + 2; surRoute(s, a); gt.jet(t, a.x + (r() - .5) * .8, a.y, a.z + (r() - .5) * .8, (r() - .5) * 2.4, f < .35 ? 2 + r() * 4 : -r(), (r() - .5) * 2.4, .8 + r() * .8, .022 + r() * .032, r() < .3 ? c2 : c1); }
    grp.add(gt.objet);

    // ---------- la tête : où elle va, ce qu'elle regarde ----------
    const N0 = new T.Vector3(), A0 = surRoute(arc(ARRET + 1), new T.Vector3()).clone();
    // [t, tête x, y, z, direction x, y, z] pendant l'arrêt : elle se dresse, dépose la pierre, boit, la reprend, se redresse
    const nu = (v, x, y, z) => [v.x + x, v.y + y, v.z + z], gestes = rail([
      [6.0, ...nu(A0, 3.3, 1.25, .5), .97, -.12, .2], [7.3, ...nu(A0, 2.2, 3.1, 1.6), .25, -.25, .93], [7.9, ...nu(A0, 2.3, 3, 1.7), .1, -.4, .9], [DEPOSE - .1, ...nu(PI0, -.32, .66, -.62), .42, -.62, .66], [DEPOSE + .15, ...nu(PI0, -.34, .68, -.66), .42, -.62, .66],
      [9.5, ...nu(PI0, -.4, 1.5, -1.6), .7, -.4, -.1], [10.1, ...nu(QB, -.95, .68, .1), .80, -.60, -.05], [11.35, ...nu(QB, -.95, .64, .06), .80, -.60, -.05], [11.8, ...nu(PI0, -.4, 1.4, -1.5), .5, -.45, .4], [REPREND - .1, ...nu(PI0, -.32, .66, -.62), .42, -.62, .66], [REPREND + .1, ...nu(PI0, -.32, .68, -.63), .42, -.60, .66], [ENVOL + .1, ...nu(A0, 2.9, 3.6, .8), .78, .42, .3], [ENVOL + .9, ...nu(A0, 5.5, 4.4, 2), .8, .5, .2]
    ]);
    const An = new T.Vector3(), Ta = new T.Vector3(), H = new T.Vector3(), Hd = new T.Vector3(), Up = new T.Vector3(), Sd = new T.Vector3(), front = new T.Vector3(), PT = [new T.Vector3(), new T.Vector3()], _u = [0, 1, 0], e1 = new T.Vector3(), e2 = new T.Vector3(), e3 = new T.Vector3(), n1 = new T.Vector3(), PO = new T.Vector3();
    const pose = (k, i, v) => { const P = ch[k].P; P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }, lit = (k, i, v) => v.set(ch[k].P[i * 3], ch[k].P[i * 3 + 1], ch[k].P[i * 3 + 2]);
    function poserCorps(t) {
      const S = arc(t), vol = lisse(ENVOL, ENVOL + 1, t), nag = 1 - lisse(ARRET - .5, ARRET + .4, t), arr = 1 - nag - vol;
      surRoute(S, An); surRoute(S + .25, e1); surRoute(S - .25, e2); if (t > ARRET - .1 && t < ENVOL) surRoute(S, e1); Ta.subVectors(e1, e2).normalize();
      // tête
      H.copy(An).addScaledVector(Ta, lerp(3.5, 4.2, vol)); H.y += lerp(1.3 + .1 * Math.sin(t * 2.6), .15 + .25 * Math.sin(t * 5.2), vol); if (vol > 0) { surRoute(S + 4.2 * .95, e3); H.lerp(e3.addScaledVector(Ta, .01), vol * .8 * (1 - lisse(D - 1, D, t))); } Hd.copy(Ta); Hd.y -= .12 * (1 - vol); Hd.normalize();
      const g = lisse(6, 6.9, t) * (1 - lisse(ENVOL, ENVOL + .9, t)); if (g > 0) { const c = gestes(t); e1.set(c[0], c[1], c[2]); e1.y += .04 * Math.sin(t * 1.9) + bosse(10.1, 10.3, 11.2, 11.4, t) * .035 * Math.sin(t * 9); H.lerp(e1, g); e2.set(c[3], c[4], c[5]).normalize(); Hd.lerp(e2, g).normalize(); }
      // cou : courbe de Bézier, de l'ancre à la nuque ; le reste du corps suit la route parcourue
      const nC = Math.round(COU / TOT * (NC - 1)), di = An.distanceTo(H); PT[0].copy(An).addScaledVector(Ta, di * .34); PT[0].y += .3 * arr * di * .3; PT[1].copy(H).addScaledVector(Hd, -di * .36); PT[1].y += .25 * nag + .25 * arr;
      for (let i = 0; i < NC; i++) {
        if (i <= nC) { const s = 1 - i / nC, m = 1 - s; a.set(0, 0, 0).addScaledVector(An, m * m * m).addScaledVector(PT[0], 3 * m * m * s).addScaledVector(PT[1], 3 * m * s * s).addScaledVector(H, s * s * s); }
        else { const l = (i - nC) / (NC - 1 - nC) * LONG; surRoute(S - l, a); const f = lisse(0, 1.5, l), haut = lisse(.2, 1.2, a.y + .4); // dos ronds dans l'eau, ondulation dans l'air
          a.y += f * ((1 - haut) * (-.10 + .30 * Math.sin(l * 1.25 - t * 1.7 * nag + .6) + .03 * Math.sin(t * 1.5 + l)) + haut * .42 * Math.sin(l * .8 - t * 4.6)); if (haut > 0) { a.x += f * haut * .4 * Math.sin(l * .6 - t * 2.3); } }
        pose(CORPS, i, a);
      }
      const c = ch[CORPS]; reperer(c, _u); for (let i = 0; i < NC * 3; i++) c.A[i] *= -1, c.S[i] *= -1; // la chaîne va de la nuque à la queue : le repère regarde vers l'avant
      // queue
      { lit(CORPS, NC - 1, e1); lit(CORPS, NC - 3, e2); e3.subVectors(e1, e2).normalize(); for (let i = 0; i < 6; i++) { a.copy(e1).addScaledVector(e3, i * .22 - .1); a.y += .03 * i * Math.sin(t * 3 - i * .5); pose(ch.queue, i, a); } reperer(ch[ch.queue], _u); }
      // tête, mâchoire, cornes, oreilles
      Up.set(0, 1, 0).addScaledVector(Hd, -Hd.y).normalize(); Sd.crossVectors(Up, Hd).normalize(); const gueule = .10 + .16 * bosse(10, 10.3, 11.2, 11.5, t) * (.6 + .4 * Math.sin(t * 9)) + .55 * bosse(12.75, 13.05, 13.5, 14, t);
      for (let i = 0; i < 6; i++) pose(TETE, i, a.copy(H).addScaledVector(Hd, i / 5 * 1.25 - .06)); _u[0] = Up.x; _u[1] = Up.y; _u[2] = Up.z; reperer(ch[TETE], _u);
      e1.copy(Hd).multiplyScalar(Math.cos(gueule)).addScaledVector(Up, -Math.sin(gueule)); for (let i = 0; i < 4; i++) pose(MACH, i, a.copy(H).addScaledVector(Hd, .16).addScaledVector(Up, -.12).addScaledVector(e1, i / 3 * 1.0)); reperer(ch[MACH], _u);
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; for (let i = 0; i < 6; i++) { const f = i / 5; pose(CORN[k], i, a.copy(H).addScaledVector(Hd, .22 - f * .95).addScaledVector(Up, .22 + .42 * f - .12 * f * f * f * 2).addScaledVector(Sd, s * (.17 + .22 * Math.sin(f * 2.2)))); } reperer(ch[CORN[k]], _u);
        for (let i = 0; i < 5; i++) { const f = i / 4; pose(OREI[k], i, a.copy(H).addScaledVector(Hd, .12 - f * .5).addScaledVector(Up, .05 + f * .2).addScaledVector(Sd, s * (.26 + .42 * f * (1 + .15 * Math.sin(t * 3 + k))))); } reperer(ch[OREI[k]], _u); }
      front.copy(H).addScaledVector(Hd, .50).addScaledVector(Up, .29);
      _u[0] = 0; _u[1] = 1; _u[2] = 0;

      // ailes : pliées sur le dos dans l'eau, entrouvertes quand elle se dresse, larges à l'envol
      const ouv = Math.max(.30 * bosse(6.8, 7.4, 8, 8.7, t), .98 * lisse(12.55, 13.2, t)), cad = 5.2, ph = (t - 12.95) * cad, force = lisse(13, 13.3, t) * lerp(1, .55, lisse(15.6, 16.4, t)), bat = Math.cos(ph) * force, iE = nC + Math.round(.7 / LONG * (NC - nC)), j = iE * 3;
      let o = 0; for (const A of AIL) {
        const s = A.c, Ax = e1.set(c.A[j], c.A[j + 1], c.A[j + 2]).clone(), Lx = e2.set(c.S[j], c.S[j + 1], c.S[j + 2]).clone(), Ux = e3.set(c.U[j], c.U[j + 1], c.U[j + 2]).clone(); if (Lx.dot(e1.crossVectors(Ux, Ax)) < 0) Lx.negate();
        const el = lerp(1.15, .22 + .62 * bat, ouv), el2 = lerp(1.0, .10 + .62 * Math.cos(ph - .75) * force, ouv), dir = (an, ar, out) => out.set(0, 0, 0).addScaledVector(Lx, s * Math.cos(an) * Math.cos(ar)).addScaledVector(Ux, Math.sin(an) * Math.cos(ar)).addScaledVector(Ax, -Math.sin(ar));
        const ep = lit(CORPS, iE, new T.Vector3()).addScaledVector(Lx, s * .26).addScaledVector(Ux, .24), co = ep.clone().addScaledVector(dir(el, lerp(1.35, .15, ouv), n1), lerp(.8, 1.75, ouv)), po = co.clone().addScaledVector(dir(el2, lerp(-1.25, -.42, ouv), n1), lerp(.7, 2.3, ouv));
        for (let i = 0; i < 7; i++) { const f = i / 3; if (f <= 1) a.lerpVectors(ep, co, f); else a.lerpVectors(co, po, f - 1); pose(A.bras, i, a); } reperer(ch[A.bras], [Ux.x, Ux.y, Ux.z]);
        const LD = [4.7, 4.7, 4.1, 3.2], AR = [.20, .62, 1.05, 1.5];
        A.doigts.forEach((k, n) => { const ar = lerp(1.42 + n * .03, AR[n], ouv), L = LD[n] * lerp(.48, 1, ouv); dir(el2 - .10 * n * ouv * bat, ar, n1); for (let i = 0; i < 7; i++) { const f = i / 6; a.copy(po).addScaledVector(n1, f * L).addScaledVector(Ux, -.42 * f * f * ouv * (1 + .8 * bat) + (1 - ouv) * .02 * n).addScaledVector(Ax, -.35 * f * f * ouv); pose(k, i, a); } reperer(ch[k], [Ux.x, Ux.y, Ux.z]); });
        // membrane : panneau n entre le doigt n et le suivant ; le dernier rejoint le flanc
        for (let n = 0; n < 4; n++) for (let i = 0; i <= MU; i++) for (let m = 0; m <= MV; m++, o += 3) {
          const f = i / MU, v = m / MV * 6, i0 = Math.min(5, v | 0), u0 = v - i0, K = ch[A.doigts[n]].P, x0 = i0 * 3; e1.set(lerp(K[x0], K[x0 + 3], u0), lerp(K[x0 + 1], K[x0 + 4], u0), lerp(K[x0 + 2], K[x0 + 5], u0));
          if (n < 3) { const K2 = ch[A.doigts[n + 1]].P; e2.set(lerp(K2[x0], K2[x0 + 3], u0), lerp(K2[x0 + 1], K2[x0 + 4], u0), lerp(K2[x0 + 2], K2[x0 + 5], u0)); }
          else { const w = m / MV, B = ch[CORPS].P, bi = Math.min(NC - 2, iE + w * lerp(4, 13, ouv)), b0 = bi | 0, bf = bi - b0; e3.set(lerp(B[b0 * 3], B[b0 * 3 + 3], bf), lerp(B[b0 * 3 + 1], B[b0 * 3 + 4], bf), lerp(B[b0 * 3 + 2], B[b0 * 3 + 5], bf)).addScaledVector(Lx, s * .3).addScaledVector(Ux, .12); if (w < .5) e2.lerpVectors(po, co, w * 2); else e2.lerpVectors(co, e3, w * 2 - 1); }
          a.lerpVectors(e1, e2, f); const cr = Math.sin(Math.PI * f), sg = m / MV; a.addScaledVector(Ux, cr * sg * ouv * (.16 - .34 * bat)); a.lerp(po, cr * .16 * sg * sg * ouv); mP[o] = a.x; mP[o + 1] = a.y; mP[o + 2] = a.z;
        }
      }
      for (let w = 0, k = 0; w < 8; w++) for (let i = 0; i <= MU; i++) for (let m = 0; m <= MV; m++, k++) { const x = i < MU ? k + MV + 1 : k, y = i < MU ? k : k - MV - 1, X = m < MV ? k + 1 : k, Y = m < MV ? k : k - 1; e1.set(mP[x * 3] - mP[y * 3], mP[x * 3 + 1] - mP[y * 3 + 1], mP[x * 3 + 2] - mP[y * 3 + 2]); e2.set(mP[X * 3] - mP[Y * 3], mP[X * 3 + 1] - mP[Y * 3 + 1], mP[X * 3 + 2] - mP[Y * 3 + 2]); e1.cross(e2).normalize(); mN[k * 3] = e1.x; mN[k * 3 + 1] = e1.y; mN[k * 3 + 2] = e1.z; }
      gm.attributes.position.needsUpdate = gm.attributes.normal.needsUpdate = true; p.poser();
      return S;
    }
    const cles = rail([
      [0, -17.5, 2.6, -6.4, -29, .4, -15.5], [.13, -17.8, 2.2, -7, -27, .4, -15.6], [.25, -18.2, 2.0, -7.6, -19, .5, -14], [.345, -17, 2.2, -6.8, -12.6, 1.5, -12.4], [.41, -15.6, 2.5, -6.2, -12, 1.5, -11.8], [.46, -14.4, 1.7, -7.2, -11.9, .7, -10.9],
      [.53, -15, 1.9, -7.4, -11.6, .5, -11.4], [.575, -19.6, 4.4, -7.2, -8.5, .2, -12], [.62, -17.4, 3.0, -7.6, -11.2, .7, -11.6], [.665, -20.6, 3.0, -5.2, -12.4, 2.3, -11.8], [.72, -21.8, 2.8, -4.2, -10, 3.6, -10], [.82, -22, 2.6, -5, -8, 7, -2], [.93, -21, 3.4, -5, -8, 10, -8], [1, -20, 4.5, -3, 4, 11, -14]
    ]);
    const pos = new T.Vector3(), cible = new T.Vector3(), lum = { teinte: [.62, .82, 1.15], force: .75, ambiance: .85, ciel: { nuit: .80, bas: [.16, .24, .34], haut: [.010, .022, .060], voile: .74, halo: .2, haloC: [.6, .8, 1] } };
    return {
      objet: grp,
      maj(tG, k) {
        const t = k * D; PU.uT.value = t; const S = poserCorps(t), fin = 1 - lisse(D - .7, D - .1, t);
        // la pierre : au front, sur la berge, puis au front
        const auSol = lisse(DEPOSE - .12, DEPOSE + .12, t) * (1 - lisse(REPREND - .12, REPREND + .12, t)); PO.copy(front).lerp(PI0, auSol); pierre.position.copy(PO); pierre.rotation.set(0, t * .7 * auSol + 1, 0); pierre.scale.setScalar(lerp(1, 1.25, auSol));
        const doux = q ? 1 : .5, pul = 1 + .08 * Math.sin(t * 3.1), loin = lisse(17.6, D, t), I0 = pul * lisse(0, 1.2, t) * lerp(1, 1.3, auSol), I = I0 * doux; PU.uPi.value.set(PO.x, PO.y, PO.z, I0 * (q ? 1 : .7)); // sans post-traitement, l'addition sature plus vite
        halo.regler(0, PO.x, PO.y, PO.z, 1.5 + loin * 3, .5 * I, .03 * I, .028 * I); halo.regler(1, PO.x, PO.y, PO.z, 4.6 + loin * 5, .22 * I, .012 * I, .012 * I); halo.regler(2, PO.x, PO.y, PO.z, .42 + loin * 1.6, (.35 + .6 * loin) * I, .04 * I, .035 * I);
        halo.regler(3, lerp(PO.x, QB.x, .5), QB.y + .6, lerp(PO.z, QB.z, .5), 7, .10 * auSol, .012 * auSol, .008 * auSol);
        // l'eau s'allume quand la pierre touche la berge, d'aval en amont ; elle garde la lueur jusqu'à l'envol
        RU.uFront.value = 3 + 46 * lisse(DEPOSE + .1, 12.4, t); RU.uLum.value = bosse(DEPOSE, DEPOSE + .6, 13.4, 16.6, t) * .95 * doux; RU.uSil.value = clamp(nage(t) + 1.6, 0, 1e3); RU.uSilA.value = bosse(0, .8, ARRET - .6, ARRET + 1.2, t);
        const F = berge.foyer; F.x = PO.x; F.y = PO.z; F.z = 5.4; F.w = .42 * I * (1 - lisse(1.6, 6, PO.y + .3)); berge.objet.visible = F.w > .004;
        gt.maj(t); pierre.visible = halo.objet.visible = corps.visible = voile.visible = fin > 0;
      },
      camera(k) { const c = cles(k), t = k * D; pos.set(c[0], c[1], c[2]); cible.set(c[3], c[4], c[5]); const w = .55 * bosse(1.5, 3, 5.6, 6.8, t) + .72 * bosse(13.4, 14.4, 18.4, D, t); if (w > 0) { surRoute(arc(t) + 1, N0); cible.lerp(N0, w); }
        if (ctx.portrait) { // tenu droit, l'écran est étroit : la tête reste au milieu
          const w1 = .85 * bosse(1, 2, 5.4, 6.8, t), w2 = .8 * bosse(6, 7, 12.6, 13.6, t), w3 = .8 * bosse(13.2, 14.2, 18.2, D, t); if (w1 > 0) cible.lerp(surRoute(arc(t) + 2.4, N0), w1); if (w2 > 0) cible.lerp(N0.set(-12.3, c[4], -11.3), w2); if (w3 > 0) cible.lerp(surRoute(arc(t) + 2.2, N0), w3);
        } return { pos, cible }; },
      lumiere() { return lum; }
    };
  }
  window.SylveMythes.vouivre = { duree: D, milieu: 'ripisylve', image: .385, creer };
})();
