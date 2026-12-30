// Sylve, moteur 3D : cinématique de l'Oiseau de feu (bocage), d'après le folklore russe : l'oiseau de braise qui éclaire sans brûler,
// les pommes d'or, la plume qui reste. Modèle et mise en scène originaux. Outils : G.corpsSouple (mythe-kraken.js).
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!G || !T || !G.corpsSouple) return;
  const { RNG, clamp, lisse, lerp, C, mixC } = G.outils, u = G.u, O = G.corpsSouple, { chaine, reperer, Peau, semis, lueurs, nappe, rail, bosse, SORTIE, TAU } = O;
  const D = 18, POSE = 10.9, DEPART = 14.6; // secondes : il se pose, il repart

  // Plumage : une seule matière, qui porte sa propre lumière. aX : 1 rémige, 2 plume de traîne à ocelle, 3 couverture, 4 corps, 5 bec et œil.
  function plumage() {
    return new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { uT: { value: 0 }, uFeu: { value: 1 }, uNuit: u.uNuit },
      vertexShader: 'attribute float aX; attribute vec3 color; varying vec2 vQ; varying vec3 vC; varying float vX; varying vec3 vN; varying vec3 vV; void main(){ vQ = uv; vC = color; vX = aX; vec4 m = modelViewMatrix * vec4( position, 1. ); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float uT; uniform float uFeu; varying vec2 vQ; varying vec3 vC; varying float vX; varying vec3 vN; varying vec3 vV;' + G.GLSL.BRUIT + `
        void main(){
          vec3 N = normalize( vN ), V = normalize( vV ); float f = abs( dot( N, V ) ), e = abs( vQ.x * 2. - 1. ), v = vQ.y; vec3 c;
          if( vX < 1.5 || ( vX > 2.5 && vX < 3.5 ) ){ // rémiges et couvertures : barbes serrées, pointe échancrée
            float barbe = vn( vec2( ( v * 46. - e * 11. ) + vC.r * 90., e * 3. ) );
            if( e > .62 && barbe * ( 1.25 - e ) < .16 * smoothstep( .3, 1., v ) + .04 ) discard;
            float flamme = v + ( vn( vec2( vQ.x * 4. + vC.g * 50., v * 4. - uT * 1.6 ) ) - .5 ) * .35;
            c = mix( vec3( .20, .006, .012 ), vec3( .95, .075, .010 ), smoothstep( .0, .55, flamme ) ); c = mix( c, vec3( 1.7, .52, .035 ), smoothstep( .55, 1.02, flamme ) );
            c *= .5 + .8 * barbe; c += vec3( 1.1, .45, .08 ) * smoothstep( .1, .02, e ) * ( .8 - v * .5 ); c += vec3( .9, .5, .10 ) * smoothstep( .88, 1.02, v + e * .1 );
            if( vX > 2.5 ) c = mix( c, vec3( 1.2, .40, .03 ) * ( .4 + barbe ), .6 * smoothstep( .55, 1., v ) );
          } else if( vX < 2.5 ){ // traîne : longue hampe, barbes libres, ocelle au bout
            float oc = smoothstep( .80, .84, v ); float barbe = fract( v * 74. - e * 3.2 );
            if( oc < .5 && e > .22 && barbe > .62 - .34 * e ) discard;
            float fl = vn( vec2( vC.r * 70. + e * 2., v * 11. - uT * 2.2 ) );
            c = mix( vec3( .85, .06, .010 ), vec3( 1.5, .40, .03 ), fl ) * ( .5 + .7 * v ); c += vec3( 1.2, .5, .09 ) * smoothstep( .3, .05, e );
            vec2 g = vec2( ( vQ.x * 2. - 1. ), ( v - .905 ) / .085 ); float r = length( g );
            if( oc > .5 ){
              if( r > 1.03 - .1 * step( .5, fract( atan( g.y, g.x ) * 5. ) ) && e > .3 ) discard;
              c = mix( vec3( 1.7, .72, .05 ), vec3( .9, .07, .01 ), smoothstep( .74, .95, r ) ); // or, puis bord de braise
              c = mix( c, vec3( .05, .42, .40 ), smoothstep( .66, .60, r ) ); c = mix( c, vec3( .05, .03, .22 ), smoothstep( .46, .40, r ) );
              c = mix( c, vec3( 2.4, 1.6, .55 ), smoothstep( .24, .14, distance( g, vec2( 0., .06 ) ) ) );
              c *= .85 + .25 * vn( g * 9. );
            }
          } else if( vX < 4.5 ){ // corps : petites plumes en écailles, rouge profond ourlé d'or
            vec2 q = vec2( vQ.x * 13., v * 30. ); q.x += .5 * mod( floor( q.y ), 2. ); vec2 g = fract( q ) - vec2( .5, .1 ); float r = length( g * vec2( 1., .8 ) );
            c = vC * ( .35 + .65 * f ) * mix( 1., .35, smoothstep( .45, .75, r ) ); c += vec3( .95, .34, .03 ) * smoothstep( .10, .01, abs( r - .5 ) ) * ( .15 + .85 * vn( q * .5 + uT * .5 ) );
            c += vec3( 1.3, .32, .03 ) * pow( 1. - f, 3. );
          } else { c = vC * ( .6 + .5 * f ) + pow( max( dot( N, normalize( V + vec3( -.3, .8, .2 ) ) ), 0. ), 50. ); }
          gl_FragColor = vec4( c * uFeu * ( .92 + .10 * sin( uT * 9. ) * sin( uT * 5.3 ) ), 1. );` + SORTIE + '}'
    });
  }
  const largPlume = l => q => l * Math.pow(Math.sin(Math.PI * clamp(.06 + q * .86, 0, 1)), .5) * (.55 + .45 * q);
  const largTraine = (l, oc) => q => q < .8 ? l * (.35 + .65 * lisse(0, .5, q)) * (1 - .35 * lisse(.68, .8, q)) : Math.max(.02, oc * Math.sqrt(Math.max(0, 1 - Math.pow((q - .905) / .098, 2))));

  function creer(ctx) {
    const geo = ctx.geo, q = ctx.q, sol = ctx.sol, grp = new T.Group(), r = RNG(613); grp.name = 'mythe:oiseaufeu';
    // perchoir : la plus haute cime de la haie, au bord du passage
    const HAIE = ctx.arbres.filter(a => Math.abs(a.x - 14.4) < 14 && Math.abs(a.z - geo.hedgeZ(a.x)) < 1.7 && a.h < 2.6), per = HAIE.filter(a => Math.abs(a.x - 14.4) < 1.6).sort((a, b) => b.y + b.h - a.y - a.h)[0] || { x: 14.4, y: sol(14.4, 4.8), z: 4.8, h: 1.7 };
    const PX = per.x, PZ = per.z, PY = per.y + per.h * .98, DX = PX - 14.4, DZ = PZ - 4.85, DY = PY - 1.6; // la haie, au bord du passage

    const LIT = ctx.arbres.reduce((y, a) => Math.hypot(a.x - PX - .9, a.z - PZ - 2.3) < .85 ? Math.max(y, a.y + a.h * .98) : y, sol(PX + .9, PZ + 2.3) + .42); // où la plume se couche : l'herbe, ou la cime d'un buisson

    // ---------- l'oiseau : une peau, une chaîne par plume ----------
    const p = new Peau(), ch = [], NT = [7, 9, 11][q], NQ = [12, 18, 26][q], nR = [7, 9, 10][q], nS = [5, 7, 9][q], nC = [4, 6, 8][q], alea = () => [r(), r(), r()];
    const cn = n => { ch.push(chaine(n)); return ch.length - 1; };
    const CORPS = cn(22), prof = [[.09, .08], [.2, .18], [.32, .31], [.345, .35], [.25, .26], [.135, .145], [.095, .105], [.135, .135], [.105, .09], [.02, .02]];
    const rp = s => { const f = clamp(s, 0, 1) * 9, i = Math.min(8, f | 0), t = f - i, k = t * t * (3 - 2 * t); return [lerp(prof[i][0], prof[i + 1][0], k), lerp(prof[i][1], prof[i + 1][1], k)]; };
    p.long = 2.6; p.tube(CORPS, 0, 1, [12, 18, 26][q], [7, 9, 12][q], rp, (s, a) => mixC(mixC(C('#a80f14'), C('#ff5a10'), clamp(-Math.sin(a) * .9, 0, 1)), C('#ff9a20'), lisse(.7, .95, s) * .6), () => 4);
    { // bec, yeux
      const M = new T.Matrix4(), E = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), cone = new T.ConeGeometry(1, 1, 6), oeil = new T.SphereGeometry(1, 6, 5);
      M.compose(new T.Vector3(0, -.015, .12), E, new T.Vector3(.05, .2, .06)); p.piece(CORPS, .93, cone, M, C('#ffd98a'), 5);
      for (const c of [-1, 1]) { M.compose(new T.Vector3(c * .108, .035, 0), new T.Quaternion(), new T.Vector3(.035, .045, .045)); p.piece(CORPS, .84, oeil, M, [.02, .01, .02], 5); }
      cone.dispose(); oeil.dispose();
    }
    const AIL = [-1, 1].map(c => {
      const A = { c, bras: cn(9), rem: [], sec: [], cou: [] };
      p.long = 2.4; p.tube(A.bras, 0, 1, [5, 7, 9][q], [4, 5, 6][q], s => [.12 * (1 - s * .7), .085 * (1 - s * .7)], () => C('#e8480e'), () => 4);
      for (let i = 0; i < nR; i++) { const k = cn(6); A.rem.push({ k, f: i / (nR - 1), al: r() }); p.ruban(k, [4, 5, 6][q], largPlume(.17), .18, alea(), 1); }
      for (let i = 0; i < nS; i++) { const k = cn(6); A.sec.push({ k, f: i / nS, al: r() }); p.ruban(k, [4, 5, 6][q], largPlume(.19), .18, alea(), 1); }
      for (let e = 0; e < 2; e++) for (let i = 0; i < nC; i++) { const k = cn(4); A.cou.push({ k, f: (i + e * .5) / nC, e }); p.ruban(k, 3, largPlume(.19), .25, alea(), 3); }
      return A;
    });
    const TR = Array.from({ length: NT }, (_, i) => { const k = cn(NQ), f = i / (NT - 1) * 2 - 1; p.ruban(k, NQ - 1, largTraine(.15, .33), .1, alea(), 2); return { k, f, L: [5.6, 4.2, 5, 3.9, 5.5, 4.4, 5.2, 4, 4.8, 4.3, 5.4][(i * 3 + 1) % 11] - .5 * f * f, ph: r() * TAU }; });
    const HUP = Array.from({ length: [3, 5, 5][q] }, (_, i, a) => { const k = cn(6); p.ruban(k, 5, q1 => q1 < .7 ? .018 : .06 * Math.sin(Math.PI * clamp((q1 - .7) / .3, 0, 1)) + .004, 0, alea(), 1); return { k, f: i / 4 * 2 - 1 }; });
    const mat = plumage(), oiseau = new T.Mesh(p.geo(ch), mat); oiseau.frustumCulled = false; grp.add(oiseau);

    // ---------- la plume : elle annonce l'oiseau, et reste après lui ----------
    const p1 = new Peau(), cP = chaine(14); p1.ruban(0, 13, largTraine(.15, .15), .12, alea(), 2, 2); const plume = new T.Mesh(p1.geo([cP]), mat); plume.frustumCulled = false; grp.add(plume);

    // ---------- pommes d'or dans la haie ----------
    const FR = [], NF = [14, 26, 44][q], pf = [[0, .78], [.3, .92], [.72, .82], [.98, .25], [.9, -.35], [.5, -.82], [0, -.72]].map(a => new T.Vector2(a[0], a[1])).reverse(), gf = new T.LatheGeometry(pf, [6, 8, 10][q]);
    HAIE.sort((a, b) => Math.abs(a.x - PX) - Math.abs(b.x - PX)); const parBuisson = clamp(Math.ceil(NF / Math.max(1, HAIE.length)), 1, 4);
    for (const h of HAIE) for (let i = 0; i < parBuisson && FR.length < NF; i++) { const a = (i / parBuisson - .3) * 2.4 + r() * .7 + .5, e = .15 + r() * .75, R = h.h * .55; FR.push({ x: h.x + Math.sin(a - .4) * Math.cos(e) * R, y: h.y + h.h * .5 + Math.sin(e) * R * .95, z: h.z + Math.cos(a - .4) * Math.cos(e) * R, t: 11.7 + Math.abs(h.x - PX) * .17 + r() * .5, s: .095 + r() * .035, r: r() * TAU }); }
    const mf = new T.MeshStandardMaterial({ color: new T.Color(1, .42, .035), emissive: new T.Color(1, .30, .015), emissiveIntensity: .38, roughness: .28, metalness: .55 }), fruits = new T.InstancedMesh(gf, mf, FR.length); fruits.frustumCulled = false; grp.add(fruits);

    // ---------- lumière : halos, nappe chaude sur l'herbe et la haie, braises ----------
    const halo = lueurs(4 + FR.length), feu = nappe(PX - 15, PZ - 12, PX + 13, PZ + 12, [18, 30, 44][q], [16, 26, 38][q], sol); grp.add(halo.objet, feu.objet);
    feu.couleur.setRGB(1, .36, .06);

    // trajectoire [seconde, x, y, z] : arrivée ample par-dessus la forêt, virage au pied de la montagne, pose, puis spirale
    const V = [[2.4, -40, 13, -40], [4.2, -16, 9.5, -19], [5.5, -1, 6.2, -8], [6.7, 13, 4.6, -3.5], [7.7, 22, 6.6, 0], [8.5, 22.5, 8, -5.5], [9.3, 16.5, 6.2, -6.5], [10.1, 13.6, 3.7, -1.2], [POSE, 14.4, 1.6, 4.85], [DEPART, 14.4, 1.6, 4.85]].map(a => [a[0], a[1] + DX, a[2] + DY, a[3] + DZ, 0, 0, 0]);
    for (let i = 1; i <= 9; i++) { const f = i / 9, a = -1.2 + f * 8.6, R = 1.2 + 5.2 * Math.sin(Math.PI * Math.min(1, f * .85 + .1)) * (1 - .25 * f); V.push([DEPART + .1 + f * 3.3, PX - .4 + Math.cos(a) * R - R * .36 * (1 - f), PY + .3 + 17.5 * Math.pow(f, 1.45), PZ - 1.4 - Math.sin(a) * R * .9 * -1 - 2 * f, 0, 0, 0]); }
    const route = rail(V), B = new T.Vector3(), lieu = (t, v) => { const a = route(t); return v.set(a[0], a[1], a[2]); };
    const br = semis([260, 620, 1150][q], { g: .5, frein: 1.1, flotte: .7, ajoute: true }), v0 = new T.Vector3(), v1 = new T.Vector3(), nb = br.objet.geometry.attributes.iA.count;
    const braise = (t, x, y, z, vx, vy, vz, vie, s) => { const c = r(); br.jet(t, x, y, z, vx, vy, vz, vie, s, [2.6, .7 + c * 1.1, .08 + c * .25]); };
    for (let i = 0; i < nb * .62; i++) { const f = r(), t = f < .6 ? 2.6 + f / .6 * 8.4 : 14.6 + (f - .6) / .4 * 3.3; lieu(t - .15 - r() * .4, v0); lieu(t - .1, v1); braise(t, v0.x + (r() - .5) * 1.5, v0.y + (r() - .5) * .9, v0.z + (r() - .5) * 1.5, (r() - .5) * 1.2, (r() - .5) * .8, (r() - .5) * 1.2, 1 + r() * 1.5, .022 + r() * .04); }
    for (let i = 0; i < nb * .26; i++) { const a = r() * TAU, d = r() * 2.6; braise(POSE + .2 + r() * 3.6, PX + Math.cos(a) * d, PY + r() * 2.4, PZ + Math.sin(a) * d * .5, (r() - .5) * .9, .6 + r() * 1.5, (r() - .5) * .9, 1.2 + r() * 1.6, .018 + r() * .032); }
    for (let i = 0; br.n < nb && i < nb; i++) { const t = r() < .5 ? .3 + r() * 4 : 15.4 + r() * 2; plumeEn(t, v0); braise(t, v0.x, v0.y, v0.z, (r() - .5) * .3, .1 + r() * .3, (r() - .5) * .3, .8 + r() * .9, .014 + r() * .02); }
    grp.add(br.objet);

    // la plume tombe en feuille morte, et se couche au pied de la haie
    function plumeEn(t, v) {
      const deb = t < 8, f = deb ? clamp(t / 4.4, 0, 1) : clamp((t - 14.9) / 2.5, 0, 1), y1 = LIT, w = deb ? 2.1 : 2.9, a = 1 - lisse(.75, 1, f);
      return v.set(PX + .9 + Math.sin(t * w) * 1.05 * a, lerp(deb ? PY + 4.2 : PY + 3.2, y1, f - .06 * Math.sin(t * w * 2) * a * .5), PZ + 2.3 + Math.cos(t * w * .5) * .4 * a);
    }

    // ---------- pose de l'oiseau à l'instant t ----------
    const Fw = new T.Vector3(), Up = new T.Vector3(), Sd = new T.Vector3(), a0 = new T.Vector3(), a1 = new T.Vector3(), a2 = new T.Vector3(), hb = new T.Vector3(), base = new T.Vector3(), Q0 = new T.Vector3();
    // profil du corps (avant, haut), de la queue au bec : en vol, posé
    const VOL = [[-.95, .02], [-.62, .05], [-.25, .06], [.12, .02], [.48, .05], [.8, .17], [1.06, .27], [1.3, .31], [1.5, .27], [1.62, .24]], PO = [[-.62, -.28], [-.40, .0], [-.17, .26], [.06, .54], [.20, .86], [.15, 1.2], [.14, 1.52], [.3, 1.74], [.5, 1.70], [.62, 1.64]];
    const _n = [0, 0, 0], loc = (o, av, ht, ct) => o.copy(B).addScaledVector(Fw, av).addScaledVector(Up, ht).addScaledVector(Sd, ct);
    const poserPlume = (k, b, d, n, L, cour) => { const c = ch[k]; for (let i = 0; i < c.n; i++) { const s = i / (c.n - 1), e = cour * s * s * L; c.P[i * 3] = b.x + d.x * L * s + n.x * e; c.P[i * 3 + 1] = b.y + d.y * L * s + n.y * e; c.P[i * 3 + 2] = b.z + d.z * L * s + n.z * e; } _n[0] = n.x; _n[1] = n.y; _n[2] = n.z; reperer(c, _n); };
    const ep = new T.Vector3(), co = new T.Vector3(), po = new T.Vector3(), bt = new T.Vector3(), o1 = new T.Vector3(), o2 = new T.Vector3(), nW = new T.Vector3(), nX = new T.Vector3(), d = new T.Vector3(), b = new T.Vector3(), TRX = new Float32Array(64 * 3), LON = new Float32Array(64);
    function poser(t) {
      const pose = lisse(POSE - .75, POSE + .15, t) * (1 - lisse(DEPART - .05, DEPART + .55, t)), offre = bosse(11.5, 12.6, 14, 14.7, t), eleve = bosse(13.6, 14.15, 14.3, 14.75, t);
      lieu(t, B); lieu(t + .06, a1); lieu(t - .06, a0); lieu(t + .3, a2); Fw.subVectors(a1, a0); const vit = Fw.length() / .12;
      if (vit < .15) Fw.set(.45, 0, .9); Fw.normalize(); { const az = lerp(1.35, .22, lisse(11.3, 12.4, t)) - .9 * lisse(14.1, 14.7, t); d.set(Math.sin(az), 0, Math.cos(az)); } Fw.lerp(d, pose).normalize();
      Up.set(0, 1, 0); { d.subVectors(a2, a1).normalize(); const vire = (Fw.z * d.x - Fw.x * d.z) * (1 - pose); Sd.crossVectors(Up, Fw).normalize(); Up.addScaledVector(Sd, clamp(vire * 2.6, -1, 1)); } // penché dans le virage
      Sd.crossVectors(Up, Fw).normalize(); Up.crossVectors(Fw, Sd).normalize(); B.y += pose * .1 + (1 - pose) * .1 * Math.sin(t * 7.5);
      const resp = Math.sin(t * 2.2) * .02 * pose, reg = Math.sin(t * 1.3) * .5 + Math.sin(t * .7 + 1) * .5; // il respire, il regarde
      const c = ch[CORPS]; for (let i = 0; i < c.n; i++) {
        const f = i / (c.n - 1) * 9, j = Math.min(8, f | 0), s = f - j, m = (a, k) => { const A = a[Math.max(0, j - 1)][k], E = a[j][k], H = a[j + 1][k], I = a[Math.min(9, j + 2)][k]; return .5 * (2 * E + (H - A) * s + (2 * A - 5 * E + 4 * H - I) * s * s + (3 * E - A - 3 * H + I) * s * s * s); };
        const av = lerp(m(VOL, 0), m(PO, 0), pose), ht = lerp(m(VOL, 1), m(PO, 1) + resp * f * .3, pose), tete = lisse(5.5, 8, f); loc(a0, av, ht, (reg * .2 - .5 * (1 - offre)) * tete * pose * (f - 5.5) * .12); c.P[i * 3] = a0.x; c.P[i * 3 + 1] = a0.y; c.P[i * 3 + 2] = a0.z;
      }
      { const dos = (i, o) => { const k = pose * (1 - lisse(13, 18, i)); o[0] = Up.x * (1 - k) - Fw.x * k; o[1] = Up.y * (1 - k) - Fw.y * k + .02; o[2] = Up.z * (1 - k) - Fw.z * k; }; reperer(c, dos); }
      // ailes : battement (descente vive, remontée souple), planés dans le virage, ouverture en majesté, repli
      const cad = t < POSE ? 7.5 : 9.5, plane = bosse(7.4, 7.9, 8.8, 9.3, t) * .8, frein = bosse(POSE - 1, POSE - .5, POSE - .1, POSE + .4, t), amp = (1 - plane) * (1 - pose), ph = t * cad, bat = Math.sin(ph + .35 * Math.sin(ph)), vb = Math.cos(ph);
      const repli = pose * (1 - offre) * (1 - eleve * .8);
      for (const A of AIL) {
        const cc = A.c, i1 = (.10 + .72 * bat * amp + plane * .12 + frein * .5) * (1 - pose) + pose * (offre * .34 + eleve * 1.0 - .55 * repli), i2 = i1 + (.42 * Math.sin(ph - .9) * amp + .1) * (1 - pose) + pose * offre * .5;
        loc(ep, lerp(.28, .0, pose), lerp(.2, .78, pose), cc * .26);
        o1.copy(Sd).multiplyScalar(cc * Math.cos(i1)).addScaledVector(Up, Math.sin(i1)); o2.copy(Sd).multiplyScalar(cc * Math.cos(i2)).addScaledVector(Up, Math.sin(i2));
        const e = 1 - repli * .86; bt.copy(Fw).multiplyScalar(-1).addScaledVector(Up, -pose * (.35 + repli * 1.6 + offre * 2.4)).normalize(); // vers l'arrière de l'aile
        co.copy(ep).addScaledVector(o1, .8 * e).addScaledVector(bt, .22 + repli * .3); po.copy(co).addScaledVector(o2, .95 * e).addScaledVector(bt, -.34 + repli * .1); hb.copy(po).addScaledVector(o2, .62 * e).addScaledVector(bt, .12 + repli * .7);
        { const g = ch[A.bras]; for (let i = 0; i < 9; i++) { const s = i / 8 * 3, P = s < 1 ? [ep, co, s] : s < 2 ? [co, po, s - 1] : [po, hb, s - 2]; a0.lerpVectors(P[0], P[1], P[2]); g.P[i * 3] = a0.x; g.P[i * 3 + 1] = a0.y; g.P[i * 3 + 2] = a0.z; } nW.crossVectors(o1, bt).multiplyScalar(-cc).normalize(); reperer(g, [nW.x, nW.y, nW.z]); }
        nX.crossVectors(o2, bt).multiplyScalar(-cc).normalize(); if (nW.y < 0) nW.negate(); if (nX.dot(nW) < 0) nX.negate();
        const pli = vb * .20 * amp - .05 - offre * .12;
        for (const f of A.rem) { const a = lerp(1.36, .10, f.f) + repli * (1.45 - lerp(1.36, .10, f.f)) - eleve * .08; b.lerpVectors(po, hb, f.f); d.copy(o2).multiplyScalar(Math.cos(a)).addScaledVector(bt, Math.sin(a)); poserPlume(f.k, b.addScaledVector(nX, .012 * f.f * 9), d, nX, (1.25 + .62 * Math.sin(f.f * 2.5)) * lerp(1, .8, repli), pli * (.6 + f.f)); }
        for (const f of A.sec) { const s = f.f; if (s < .5) b.lerpVectors(ep, co, s * 2 * .8 + .2); else b.lerpVectors(co, po, s * 2 - 1); const a = lerp(1.75, 1.42, s); d.copy(o1).lerp(o2, s).multiplyScalar(Math.cos(a)).addScaledVector(bt, Math.sin(a)); poserPlume(f.k, b.addScaledVector(nW, -.01), d, nW, 1.02 + .2 * s, pli * .6); }
        for (const f of A.cou) { const s = f.f * 2.7; if (s < 1) b.lerpVectors(ep, co, s); else if (s < 2) b.lerpVectors(co, po, s - 1); else b.lerpVectors(po, hb, s - 2); const a = lerp(1.7, .7, lisse(.7, 1, f.f)); d.copy(o1).lerp(o2, f.f).multiplyScalar(Math.cos(a)).addScaledVector(bt, Math.sin(a)); poserPlume(f.k, b.addScaledVector(nW, .035 + f.e * .03), d, nW, f.e ? .42 : .72, .05); }
      }
      // huppe
      { const h = 20 * 3, c0 = ch[CORPS]; b.set(c0.P[h - 9], c0.P[h - 8], c0.P[h - 7]).addScaledVector(Up, .12); for (const f of HUP) { d.copy(Up).multiplyScalar(.75 + .25 * offre).addScaledVector(Fw, -.75 + .3 * offre).addScaledVector(Sd, f.f * .42).normalize(); nW.copy(Fw).multiplyScalar(-1).addScaledVector(Up, -.3).normalize(); poserPlume(f.k, b, d, nW, .52 - .1 * Math.abs(f.f), .3 + .08 * Math.sin(t * 5 + f.f)); } }
      // traîne : elle suit le chemin parcouru ; posé, elle retombe puis se déploie en éventail
      base.set(c.P[0], c.P[1], c.P[2]); const NP = 60; let L = 0; TRX[0] = base.x; TRX[1] = base.y; TRX[2] = base.z; LON[0] = 0; let np = 1;
      for (let i = 1; i < NP; i++) { lieu(t - i * .045 - .08, a0); a0.addScaledVector(Up, .06); const x = TRX[np * 3 - 3], y = TRX[np * 3 - 2], z = TRX[np * 3 - 1], l = Math.hypot(a0.x - x, a0.y - y, a0.z - z); if (l < .05) continue; if (i < 9 && a0.distanceTo(base) < .5) continue; L += l; TRX[np * 3] = a0.x; TRX[np * 3 + 1] = a0.y; TRX[np * 3 + 2] = a0.z; LON[np++] = L; if (L > 6) break; }
      const wp = lisse(POSE - .2, POSE + 1.1, t) * (1 - lisse(DEPART, DEPART + .25, t)), arr = d.copy(Fw).multiplyScalar(-1);
      const ax = arr.x, ay = arr.y, az = arr.z;
      for (const f of TR) {
        const g = ch[f.k]; let j = 0;
        for (let i = 0; i < g.n; i++) {
          const s = i / (g.n - 1), l = s * f.L; while (j < np - 2 && LON[j + 1] < l) j++;
          if (np > 1 && l <= LON[np - 1]) { const h = clamp((l - LON[j]) / Math.max(1e-4, LON[j + 1] - LON[j]), 0, 1); Q0.set(lerp(TRX[j * 3], TRX[j * 3 + 3], h), lerp(TRX[j * 3 + 1], TRX[j * 3 + 4], h), lerp(TRX[j * 3 + 2], TRX[j * 3 + 5], h)); }
          else { const e = l - LON[np - 1], n3 = np * 3 - 3; Q0.set(TRX[n3] + ax * e * .55, TRX[n3 + 1] - e * .75, TRX[n3 + 2] + az * e * .55); }
          const ec = Math.pow(s, .75), on = Math.sin(t * 4.2 - s * 6.5 + f.ph) * .16 * s; Q0.addScaledVector(Sd, f.f * 1.25 * ec + on * .6).addScaledVector(Up, .3 * f.f * f.f * ec + on);
          if (wp > 0) {
            const th = f.f * (.5 + .75 * offre), ht = lerp(-.62, 1, offre), rr = l * lerp(1, (5.1 - .9 * f.f * f.f) / f.L, offre); // retombée, puis éventail dressé derrière lui
            a1.copy(base).addScaledVector(Sd, Math.sin(th) * rr * lerp(.35, 1, offre)); a1.y += Math.cos(th) * rr * ht - .1 * offre * s * s * l; const rec = lerp(.62, .30 + .1 * Math.sin(s * 3), offre) * rr; a1.x += ax * rec; a1.z += az * rec; a1.y += Math.sin(t * 2.1 + f.ph + s * 3) * .05 * s; a1.y = Math.max(a1.y, PY - 1.35 + .1 * Math.abs(f.f));
            Q0.lerp(a1, wp);
          }
          g.P[i * 3] = Q0.x; g.P[i * 3 + 1] = Q0.y; g.P[i * 3 + 2] = Q0.z;
        }
        const k = wp * offre; _n[0] = lerp(Up.x + Sd.x * f.f * .3, Fw.x, k); _n[1] = lerp(Up.y, Fw.y + .1, k); _n[2] = lerp(Up.z + Sd.z * f.f * .3, Fw.z, k); reperer(g, _n);
      }
      p.poser();
    }

    const M = new T.Matrix4(), QQ = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3(), pos = new T.Vector3(), cible = new T.Vector3(), lum = { teinte: [1, 1, 1], force: 1, ambiance: 1, ciel: { nuit: .66, bas: [.62, .17, .10], haut: [.030, .024, .085], voile: .72, halo: .5, haloC: [1, .4, .16] }, onde: { x: PX, z: PZ, k: 0, force: 0, couleur: [1.5, .8, .15] } };
    const cles = [
      [0, 17.2, 2.7, 11.6, 14.9, 3.6, 6], [.12, 17, 2.1, 11.2, 15.2, 1.7, 7], [.23, 17.6, 2.3, 12.6, 14.6, 1.9, 6.6], [.33, 18.5, 2.6, 16.5, 10, 4.6, -4], [.48, 18, 2.5, 16, 17, 5, -4], [.58, 17, 2.7, 12.4, 14.2, 2.7, 4.8],
      [.65, 16.6, 2.6, 11.4, 14.2, 3.0, 4.8], [.74, 16.6, 2.9, 16.2, 14.3, 4.1, 4.8], [.8, 16.4, 2.6, 17, 14.2, 4.4, 4.4], [.93, 17, 2.4, 14, 14.6, 5.4, 3], [1, 17.3, 2.5, 12.2, 15.2, 1.4, 7]
    ].map(a => [a[0], a[1] + DX, a[2] + DY, a[3] + DZ, a[4] + DX, a[5] + DY, a[6] + DZ]);
    const vue = rail(cles);
    return {
      objet: grp,
      maj(tG, k) {
        const t = k * D; mat.uniforms.uT.value = t; oiseau.visible = t > 2.4 && t < 17.95;
        if (oiseau.visible) poser(t); else lieu(t, B);
        const app = bosse(2.4, 4.5, 17, 17.95, t) * (q ? 1 : .6), offre = bosse(11.5, 12.6, 14, 15, t); mat.uniforms.uFeu.value = (.95 + .2 * offre) * (q ? 1 : .62);
        halo.regler(0, B.x, B.y + .7, B.z, 4.4 + 2 * offre, .30 * app, .075 * app, .010 * app); halo.regler(1, B.x, B.y + 1.2 * offre, B.z, 9 + 3 * offre, .13 * app, .028 * app, .006 * app);
        // plume
        const fl = t < 8 ? 1 - lisse(6.2, 7.6, t) : lisse(14.9, 15.2, t); plume.visible = fl > .01;
        plumeEn(t, v0); if (plume.visible) {
          const po = t < 8 ? lisse(3.4, 4.4, t) : lisse(16.6, 17.4, t), inc = Math.cos(t * (t < 8 ? 2.1 : 2.9)) * .9 * (1 - po), an = .5 + .25 * Math.sin(t * .8) * (1 - po);
          for (let i = 0; i < 14; i++) { const s = i / 13 - .5, l = 1.5 * fl; cP.P[i * 3] = v0.x + s * l * Math.cos(an) * Math.cos(inc * .6); cP.P[i * 3 + 1] = v0.y + s * l * (Math.sin(inc * .6) + .35 * po) + (s * s - .1) * .55; cP.P[i * 3 + 2] = v0.z + s * l * Math.sin(an); }
          cP.k = fl; reperer(cP, [-.25, .55, .8]); p1.poser();
        }
        halo.regler(2, v0.x, v0.y, v0.z, 1.8, .36 * fl, .10 * fl, .015 * fl); halo.regler(3, v0.x, v0.y, v0.z, .6, .3 * fl, .14 * fl, .03 * fl);
        // pommes d'or
        FR.forEach((f, i) => { const a = clamp((t - f.t) / .7, 0, 1), s = a <= 0 ? 0 : (1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2)) * (1 - lisse(16.7, 17.8, t)); E.set(.15, f.r, .12 * Math.sin(t * 2 + f.r)); M.compose(S1.set(f.x, f.y, f.z), QQ.setFromEuler(E), d.setScalar(Math.max(1e-4, s * f.s))); fruits.setMatrixAt(i, M); const g = s * (.13 + .05 * Math.sin(t * 3 + f.r)) + .5 * bosse(0, .12, .16, .8, t - f.t); halo.regler(4 + i, f.x, f.y, f.z, .36 + .3 * bosse(0, .15, .2, .8, t - f.t), g, g * .42, g * .05); });
        fruits.instanceMatrix.needsUpdate = true; fruits.visible = t > 11.6 && t < 17.9;
        // lumière au sol : sous l'oiseau quand il est bas, sinon sous la plume
        const pr = app * (1 - lisse(3, 11, B.y - PY)), F = feu.foyer; F.x = lerp(v0.x, B.x, pr); F.y = lerp(v0.z, B.z, pr); F.z = lerp(3.4, 10 + 4 * offre, pr); F.w = Math.max(.5 * fl, (.30 + .22 * offre) * pr); feu.anneau.value = t > 11.5 && t < 13.6 ? (t - 11.5) / 2.1 : 0; feu.objet.visible = F.w > .004;
        br.maj(t);
      },
      camera(k) {
        const c = vue(k), t = k * D, w = (ctx.portrait ? .85 : .62) * bosse(4.2, 5.4, 9.8, 11, t) + (ctx.portrait ? .92 : .55) * bosse(14.6, 15.2, 15.9, 16.9, t); pos.set(c[0], c[1], c[2]); cible.set(c[3], c[4], c[5]);
        { const wp = .75 * (1 - lisse(3.2, 5, t)) + .7 * lisse(16.4, 17.2, t); if (wp > 0) { plumeEn(t, v1); cible.lerp(v1, wp); } }
        if (w > 0) { lieu(t - .12, v1); v1.y = Math.min(v1.y, PY + 11); cible.lerp(v1, w); } return { pos, cible };
      },
      lumiere(k) { // crépuscule : braise à l'horizon, violet au-dessus
        const t = k * D, b = bosse(12, 12.8, 14, 14.8, t); lum.teinte[0] = 1.1; lum.teinte[1] = .66; lum.teinte[2] = .62; lum.force = .5; lum.ambiance = .72 + .1 * b; lum.onde.k = clamp((t - 11.8) / 3, 0, 1); lum.onde.force = t > 11.8 && t < 14.8 ? .55 : 0; return lum;
      }
    };
  }
  window.SylveMythes.oiseaufeu = { duree: D, milieu: 'bocage', image: .74, creer };
})();
