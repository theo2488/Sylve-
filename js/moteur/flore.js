// Sylve, nouveau moteur 3D, lot 2 : la flore.
// Les 37 plantes de js/data.js et la touffe d'herbe de fond, dans le style « naturaliste réaliste ».
// three.js r128 (UMD), script classique, aucune ressource externe : les textures sont peintes dans
// deux atlas en canvas (herbacées, ligneux), les géométries sont procédurales et déterministes.
// Interface : window.SylveFlore (voir docs/moteur.md).
//   init(T, { qualite })  prépare atlas et matériaux (qualité 0, 1 ou 2)
//   especes               { id: { type, hauteur, emprise, rayonClic } }
//   geometrie(id, lod)    BufferGeometry d'un individu, pied à l'origine (mise en cache, partagée)
//   materiau(id)          matériau de l'espèce (deux matériaux partagés : herbacées et ligneux)
//   herbe(lod)            { geometrie, materiau } de la touffe d'herbe de fond (teinte neutre, à colorer par instanceColor)
//   solTeinte(biome)      couleur dominante de l'herbe du milieu (THREE.Color linéaire)
// Ajouts hors contrat : materiauOmbre(id) (profondeur avec découpe et vent, pour customDepthMaterial),
//   triangles(id, lod), atlas(nom) (canvas, pour la page d'essai).
// Attributs : position, normal, uv, color, plus aFlore (x : poids de vent en unités de monde, y : translucidité),
//   aPart (xyz : attache de la pièce, w : ce qu'elle est, voir PIECES) et aSaiA, aSaiB (état de l'espèce à cette date, saisons.js).
(function () {
  'use strict';
  let T = window.THREE;
  if (!T || !window.SylveGfx) return;
  const { RNG, clamp, lisse, lerp, bruit, mixC, mulC } = window.SylveGfx.outils, SAI = window.SylveGfx.saisons;

  // ---------- outils ----------
  function hache(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // couleurs : hex sRGB vers triplet linéaire
  const CC = {};
  function rvb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function C(hex) { if (CC[hex]) return CC[hex]; const c = rvb(hex).map(v => Math.pow(v / 255, 2.2)); return (CC[hex] = c); }
  const gris = k => [k, k, k];
  const BLANC = [1, 1, 1];
  // mélange de deux hex, résultat en chaîne css
  function mixHex(a, b, t) { const A = rvb(a), B = rvb(b); return 'rgb(' + Math.round(lerp(A[0], B[0], t)) + ',' + Math.round(lerp(A[1], B[1], t)) + ',' + Math.round(lerp(A[2], B[2], t)) + ')'; }
  // palette à trois tons (sombre, moyen, clair) : renvoie [base, pointe] pour un ton de 0 à 1
  function tons(pal, t) { t = clamp(t, 0, 1); return t < .5 ? [mixHex(pal[0], pal[1], t * 1.2), mixHex(pal[0], pal[1], t * 2)] : [mixHex(pal[1], pal[2], t * 1.4 - .7), mixHex(pal[1], pal[2], t * 2 - 1)]; }
  const pris = (r, a) => a[Math.floor(r() * a.length)];

  // =====================================================================
  //  ATLAS : cellules rangées en étagères, peintes à l'initialisation
  // =====================================================================
  const TAILLE = 2048, MARGE = 8;
  const ATLAS = { h: { S: TAILLE, cels: {}, liste: [], x: 0, y: 0, hl: 0 }, l: { S: TAILLE, cels: {}, liste: [], x: 0, y: 0, hl: 0 } };
  // w, h : taille en pixels de référence, marge comprise ; fond : couleur sous la découpe (évite un liseré au filtrage)
  function cel(a, nom, w, h, fond, peindre, plein) {
    const A = ATLAS[a];
    if (A.x + w > A.S) { A.x = 0; A.y += A.hl; A.hl = 0; }
    if (A.y + h > A.S) throw new Error('Atlas ' + a + ' plein : ' + nom);
    const c = { nom, x: A.x, y: A.y, w, h, fond, peindre, plein: !!plein };
    c.u0 = (c.x + MARGE) / A.S; c.du = (w - 2 * MARGE) / A.S; c.v0 = 1 - (c.y + h - MARGE) / A.S; c.dv = (h - 2 * MARGE) / A.S;
    A.x += w; A.hl = Math.max(A.hl, h); A.cels[nom] = c; A.liste.push(c); return c;
  }

  // ---------- pinceaux communs ----------
  function ell(k, x, y, rx, ry, rot, fill) { k.fillStyle = fill; k.beginPath(); k.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot || 0, 0, 6.2832); k.fill(); }
  function lig(k, x0, y0, x1, y1, col, lw) { k.strokeStyle = col; k.lineWidth = lw; k.lineCap = 'round'; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); }
  // pétale en amande partant de (x, y) dans la direction a ; carre > 0 : bout tronqué (ligule)
  function petale(k, x, y, a, L, l, fill, carre) {
    k.save(); k.translate(x, y); k.rotate(a); k.fillStyle = fill; k.beginPath(); k.moveTo(0, 0);
    if (carre) { k.bezierCurveTo(L * .3, -l, L * .7, -l, L * .97, -l * carre); k.lineTo(L, -l * carre * .3); k.lineTo(L * .96, 0); k.lineTo(L, l * carre * .3); k.lineTo(L * .97, l * carre); k.bezierCurveTo(L * .7, l, L * .3, l, 0, 0); }
    else { k.bezierCurveTo(L * .3, -l * 1.25, L * .8, -l * 1.1, L, 0); k.bezierCurveTo(L * .8, l * 1.1, L * .3, l * 1.25, 0, 0); }
    k.fill(); k.restore();
  }
  function taches(k, W, H, n, r0, r1, cols, alpha, r, m) {
    m = m || 0;
    for (let i = 0; i < n; i++) {
      const rr = lerp(r0, r1, r()), x = -m + r() * (W + 2 * m), y = -m + r() * (H + 2 * m), g = k.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, pris(r, cols)); g.addColorStop(1, 'rgba(0,0,0,0)'); k.globalAlpha = alpha * (.5 + r() * .5); k.fillStyle = g; k.beginPath(); k.arc(x, y, rr, 0, 7); k.fill();
    }
    k.globalAlpha = 1;
  }
  function grain(k, W, H, n, r, a, m) { m = m || 0; for (let i = 0; i < n; i++) { k.fillStyle = r() < .5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')'; k.fillRect(-m + r() * (W + 2 * m), -m + r() * (H + 2 * m), 1 + r() * 1.5, 1 + r() * 1.5); } }
  // contour d'une feuille le long de +x (pétiole en 0) ; voir dessFeuille pour les options
  function contourFeuille(o) {
    const L = o.L, n = Math.max(40, (o.dents || 0) * 5), pts = [], e = Math.log(.5) / Math.log(o.forme || .5), pw = o.pw || .7, b = o.base || 0;
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i <= n; i++) {
      const t = s < 0 ? i / n : 1 - i / n, te = b + t * (1 - b - (o.encoche || 0) * .3);
      let w = L * o.l * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(te, e))), pw);
      if (o.pointe) w *= 1 - o.pointe * lisse(.5, 1, t) * .8;
      if (o.lobes) w *= 1 - o.creux * Math.pow(.5 + .5 * Math.cos(t * 6.2832 * o.lobes + (s > 0 ? (o.dephase || 0) : 0)), o.rond || 1);
      if (o.dents && t > .06 && t < .99) { let f = t * o.dents; f -= Math.floor(f); w *= 1 - (o.dProf || .1) * (1 - f); }
      let x = L * t; if (b) x -= L * b * 1.6 * Math.pow(1 - t, 6);
      pts.push([x, s * w]);
    }
    if (o.encoche) pts.splice(n + 1, 0, [L * (1 - o.encoche * .18), 0]);
    return pts;
  }
  // feuille peinte : o = { L, l (demi-largeur / L), forme (position du maximum), pw, lobes, creux, dephase, dents, dProf,
  //   pointe (acumen), base (cœur), encoche (sommet échancré), c [base, pointe], nerv, nLat, petiole, ombre, cPet }
  function dessFeuille(k, o) {
    const pts = contourFeuille(o), L = o.L, e = Math.log(.5) / Math.log(o.forme || .5);
    if (o.petiole) lig(k, -L * o.petiole, 0, L * .12, 0, o.cPet || o.c[1], Math.max(1, L * .028));
    const gr = k.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, o.c[0]); gr.addColorStop(1, o.c[1]);
    k.fillStyle = gr; k.beginPath(); k.moveTo(0, 0); pts.forEach(p => k.lineTo(p[0], p[1])); k.closePath(); k.fill();
    k.save(); k.clip();
    if (o.ombre !== 0) { k.fillStyle = 'rgba(0,0,0,' + (o.ombre || .13) + ')'; k.fillRect(-L * .3, 0, L * 1.6, L); k.fillStyle = 'rgba(255,255,220,.07)'; k.fillRect(-L * .3, -L, L * 1.6, L); }
    k.strokeStyle = o.nerv || 'rgba(214,228,160,.62)'; k.lineCap = 'round';
    const nl = o.nLat || 0; k.lineWidth = Math.max(.7, L * .011);
    for (let i = 1; i <= nl; i++) {
      const t = i / (nl + 1) * .84 + .04, w = L * o.l * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(.98, t + .08), e)), o.pw || .7) * 1.05;
      for (let s = -1; s <= 1; s += 2) { k.beginPath(); k.moveTo(t * L, 0); k.quadraticCurveTo(t * L + L * .07, s * w * .6, t * L + L * (o.vAv || .16), s * w); k.stroke(); }
    }
    k.lineWidth = Math.max(1, L * .022); k.beginPath(); k.moveTo(0, 0); k.lineTo(L * .95, 0); k.stroke();
    k.restore();
  }
  // rameau feuillé : brin principal partant du bas de la cellule, brins latéraux, feuilles en plusieurs plans
  // o = { feuille(k, L, ton, r), L, cotes, nF, nMain, ang, bois, oppose, pend, courbe, fond, hMain, lCote, dessus(k, W, H, r, bouts) }
  function rameau(k, W, H, r, o) {
    const it = [], brins = [], bouts = [], m = W * .025, LL = o.L * W;
    const dedans = (x, y) => x > m && x < W - m && y > m && y < H - m;
    function pose(x, y, a, s, z) { if (dedans(x, y) && dedans(x + Math.sin(a) * LL * s, y - Math.cos(a) * LL * s)) it.push({ x, y, a, s, z }); }
    function brin(x, y, a, len, nF, larg) {
      const pts = [[x, y, a]], N = 8; let ca = a;
      for (let i = 1; i <= N; i++) {
        ca += (o.courbe || .5) * (r() - .5) / N * 2;
        if (o.pend) ca += ((ca >= 0 ? 1 : -1) * 2.6 - ca) * o.pend / N;
        x += Math.sin(ca) * len / N; y -= Math.cos(ca) * len / N; pts.push([x, y, ca]);
      }
      for (let i = 0; i < nF; i++) {
        const f = (i + .8) / nF * N * .96, i0 = Math.min(N - 1, Math.floor(f)), u = f - i0, px = lerp(pts[i0][0], pts[i0 + 1][0], u), py = lerp(pts[i0][1], pts[i0 + 1][1], u), pa = pts[i0 + 1][2];
        const cote = i % 2 ? 1 : -1, sc = (.78 + r() * .4) * (1 - .25 * i / nF);
        pose(px, py, pa + cote * (o.ang || 1) * (.75 + .5 * r()), sc, r());
        if (o.oppose) pose(px, py, pa - cote * (o.ang || 1) * (.75 + .5 * r()), sc, r());
      }
      pose(pts[N][0], pts[N][1], pts[N][2] + (r() - .5) * .4, 1, .5 + r() * .5);
      brins.push({ pts, larg }); bouts.push(pts[N]); return pts;
    }
    const P = brin(W * .5, H * .995, (r() - .5) * .16, H * (o.hMain || .62), o.nMain || 5, W * .014);
    const nc = o.cotes || 4;
    for (let j = 0; j < nc; j++) {
      const t = .1 + j / nc * .72 + r() * .05, f = t * 8, i0 = Math.min(7, Math.floor(f)), u = f - i0, cote = j % 2 ? 1 : -1;
      brin(lerp(P[i0][0], P[i0 + 1][0], u), lerp(P[i0][1], P[i0 + 1][1], u), P[i0 + 1][2] + cote * (.6 + .35 * r()), H * (o.lCote || .42) * (1 - t * .45), o.nF || 5, W * .008);
    }
    for (let i = 0; i < (o.fond || 0); i++) {
      const a = r() * 6.2832, d = Math.sqrt(r()), x = W * .5 + Math.cos(a) * d * W * .36, y = H * .46 + Math.sin(a) * d * H * .36;
      pose(x, y, Math.atan2(x - W * .5, H * .8 - y) + (r() - .5) * 1.6, .8 + r() * .3, -1);
    }
    it.sort((a, b) => a.z - b.z);
    const dess = e => { k.save(); k.translate(e.x, e.y); k.rotate(e.a - Math.PI / 2); o.feuille(k, LL * e.s, e.z < 0 ? .04 + r() * .16 : .3 + e.z * .7, r); k.restore(); };
    it.filter(e => e.z < .45).forEach(dess);
    brins.forEach(b => { k.strokeStyle = o.bois || '#4a3b28'; k.lineWidth = b.larg; k.lineCap = 'round'; k.lineJoin = 'round'; k.beginPath(); b.pts.forEach((p, i) => i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1])); k.stroke(); });
    if (o.milieu) o.milieu(k, W, H, r, bouts, brins);
    it.filter(e => e.z >= .45).forEach(dess);
    if (o.dessus) o.dessus(k, W, H, r, bouts, brins);
  }
  // fleur simple à n pétales ronds
  function fleurette(k, x, y, pr, n, col, coeur, rot) {
    k.fillStyle = col; for (let p = 0; p < n; p++) { const a = p / n * 6.2832 + (rot || 0); k.beginPath(); k.arc(x + Math.cos(a) * pr * .8, y + Math.sin(a) * pr * .8, pr * .68, 0, 7); k.fill(); }
    if (coeur) ell(k, x, y, pr * .4, pr * .4, 0, coeur);
  }
  function baie(k, x, y, rr, c0, c1, reflet) {
    const g = k.createRadialGradient(x - rr * .3, y - rr * .35, rr * .1, x, y, rr); g.addColorStop(0, c1); g.addColorStop(1, c0);
    k.fillStyle = g; k.beginPath(); k.arc(x, y, rr, 0, 7); k.fill();
    if (reflet) ell(k, x - rr * .35, y - rr * .4, rr * .22, rr * .16, -.6, reflet);
  }

  // ---------- écorces (raccord horizontal, la hauteur est répétée en miroir) ----------
  function ecorce(k, W, H, r, o) {
    const m = MARGE;
    k.fillStyle = o.fond; k.fillRect(-m, -m, W + 2 * m, H + 2 * m);
    const rac = (x, fn) => { for (let d = -1; d <= 1; d++) { k.save(); k.translate(x + d * W, 0); fn(); k.restore(); } };
    for (let i = 0; i < 70; i++) { const rr = lerp(W * .05, W * .2, r()), y = r() * H, col = pris(r, o.taches); rac(r() * W, () => { const g = k.createRadialGradient(0, y, 0, 0, y, rr); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); k.globalAlpha = .5; k.fillStyle = g; k.beginPath(); k.arc(0, y, rr, 0, 7); k.fill(); }); }
    k.globalAlpha = 1;
    for (let i = 0; i < (o.fissures || 0); i++) { // crevasses verticales, lèvre claire
      const l = H * (.12 + r() * .4), lw = W * (o.larg || .02) * (.4 + r()), ph = r() * 6.28, y0 = -m + r() * (H + 2 * m) - l * .3, al = (o.sombre || .7) * (.6 + r() * .4);
      rac(r() * W, () => {
        k.lineCap = 'round'; k.strokeStyle = 'rgba(28,22,16,' + al + ')'; k.lineWidth = lw; k.beginPath(); k.moveTo(0, y0);
        for (let Y = 10; Y <= l; Y += 10) k.lineTo(Math.sin(Y * .02 + ph) * W * .03 + Math.sin(Y * .07 + ph) * W * .012, y0 + Y); k.stroke();
        k.strokeStyle = o.clair || 'rgba(170,158,138,.35)'; k.lineWidth = Math.max(1, lw * .45); k.beginPath(); k.moveTo(lw * .9, y0);
        for (let Y = 10; Y <= l; Y += 10) k.lineTo(lw * .9 + Math.sin(Y * .02 + ph) * W * .03 + Math.sin(Y * .07 + ph) * W * .012, y0 + Y); k.stroke();
      });
    }
    for (let i = 0; i < (o.lent || 0); i++) { // lenticelles et rides horizontales
      const y = r() * H, l = W * (.03 + r() * (o.lLent || .1)), lw = 1.5 + r() * 2.5;
      rac(r() * W, () => { lig(k, -l, y, l, y + (r() - .5) * 3, o.cLent || 'rgba(40,30,22,.5)', lw); lig(k, -l, y + lw, l, y + lw, 'rgba(230,220,200,.22)', 1); });
    }
    if (o.lichen) { for (let i = 0; i < o.lichen; i++) { const rr = lerp(W * .02, W * .08, r()), y = r() * H, col = pris(r, ['#9aa684', '#b3b79c', '#7d8a62', '#c9c8a8']); rac(r() * W, () => { const g = k.createRadialGradient(0, y, 0, 0, y, rr); g.addColorStop(0, col); g.addColorStop(.7, col); g.addColorStop(1, 'rgba(0,0,0,0)'); k.globalAlpha = .4; k.fillStyle = g; k.beginPath(); k.arc(0, y, rr, 0, 7); k.fill(); }); } k.globalAlpha = 1; }
    grain(k, W, H, o.grain || 5000, r, .09, m);
  }

  // ---------- rameaux des ligneux ----------
  const PAL = {
    chene: ['#2c5519', '#487a26', '#739f3a'], hetre: ['#33661f', '#579a2c', '#8cc24a'], saule: ['#587a4e', '#86a374', '#bccfa8'],
    aulne: ['#1f491c', '#376b28', '#568a3a'], peuplier: ['#335f20', '#588e30', '#84b44a'], aubepine: ['#2b5a20', '#47792c', '#6c9c3c'],
    noisetier: ['#35651f', '#5a8f30', '#88b548'], sureau: ['#2a5a22', '#48802f', '#72a342'], prunellier: ['#264a20', '#416c2c', '#5f893a'],
    myrtille: ['#3a7428', '#5d9e36', '#8dc24c']
  };
  const FEUILLES = {
    chene: (k, L, t, r) => dessFeuille(k, { L, l: .3, forme: .62, pw: .6, lobes: 3.8, creux: .5, rond: 2.4, dephase: .8, base: .05, petiole: .06, nLat: 5, c: tons(PAL.chene, t) }),
    hetre: (k, L, t, r) => dessFeuille(k, { L, l: .31, forme: .45, pw: .75, dents: 13, dProf: .05, pointe: .35, nLat: 7, vAv: .2, petiole: .1, c: tons(PAL.hetre, t), nerv: 'rgba(225,238,170,.6)' }),
    saule: (k, L, t, r) => dessFeuille(k, { L, l: .085, forme: .4, pw: .8, pointe: .3, petiole: .05, c: tons(PAL.saule, t), nerv: 'rgba(236,242,222,.75)', ombre: .1 }),
    aulne: (k, L, t, r) => dessFeuille(k, { L, l: .46, forme: .55, pw: .45, encoche: .4, dents: 15, dProf: .07, nLat: 6, petiole: .2, c: tons(PAL.aulne, t), nerv: 'rgba(170,200,130,.6)' }),
    peuplier: (k, L, t, r) => dessFeuille(k, { L, l: .43, forme: .28, pw: .8, pointe: .8, base: .04, dents: 14, dProf: .04, nLat: 4, vAv: .22, petiole: .42, cPet: '#b9c27a', c: tons(PAL.peuplier, t), nerv: 'rgba(230,238,170,.6)' }),
    aubepine: (k, L, t, r) => dessFeuille(k, { L, l: .44, forme: .58, pw: .6, lobes: 2.6, creux: .62, dephase: .5, nLat: 3, petiole: .22, c: tons(PAL.aubepine, t) }),
    noisetier: (k, L, t, r) => dessFeuille(k, { L, l: .43, forme: .56, pw: .48, base: .1, pointe: .45, dents: 17, dProf: .1, nLat: 6, petiole: .1, c: tons(PAL.noisetier, t) }),
    prunellier: (k, L, t, r) => dessFeuille(k, { L, l: .27, forme: .58, pw: .7, dents: 15, dProf: .05, nLat: 4, petiole: .12, c: tons(PAL.prunellier, t), nerv: 'rgba(170,196,130,.55)' }),
    myrtille: (k, L, t, r) => dessFeuille(k, { L, l: .33, forme: .42, pw: .75, dents: 13, dProf: .05, pointe: .2, nLat: 3, petiole: .05, c: tons(PAL.myrtille, t) }),
    // feuille composée pennée du sureau : cinq à sept folioles dentées
    sureau: (k, L, t, r) => {
      const c = tons(PAL.sureau, t), n = r() < .5 ? 2 : 3;
      lig(k, 0, 0, L * .7, 0, '#7f9a50', Math.max(1, L * .02));
      for (let i = 0; i < n; i++) for (let s = -1; s <= 1; s += 2) { k.save(); k.translate(L * (.2 + i * .5 / n), 0); k.rotate(s * (1.05 - i * .12)); dessFeuille(k, { L: L * .4, l: .25, forme: .4, pw: .75, dents: 11, dProf: .1, pointe: .5, nLat: 4, c }); k.restore(); }
      k.save(); k.translate(L * .68, 0); dessFeuille(k, { L: L * .42, l: .25, forme: .4, pw: .75, dents: 11, dProf: .1, pointe: .5, nLat: 4, c }); k.restore();
    }
  };
  function peindreSapin(k, W, H, r) {
    const verts = ['#1c4428', '#245634', '#2f6a3e', '#3a7c48'];
    function axe(x0, y0, a, len, niv) {
      const dx = Math.sin(a), dy = -Math.cos(a);
      if (niv < 2) for (let t = niv ? .2 : .1; t < .9; t += niv ? .2 : .115) for (let s = -1; s <= 1; s += 2)
        axe(x0 + dx * len * t, y0 + dy * len * t, a + s * (niv ? .85 : lerp(1.12, .8, t)) + (r() - .5) * .12, len * (niv ? .42 : .56) * (1 - t * .78) * (niv ? 1 : lisse(-.12, .32, t)) * (.9 + r() * .2), niv + 1);
      const pas = W * .011, n = Math.floor(len / pas), nl = W * (niv === 0 ? .05 : niv === 1 ? .042 : .034);
      for (let i = 1; i <= n; i++) {
        const t = i / n, x = x0 + dx * len * t, y = y0 + dy * len * t, l = nl * (1 - .55 * Math.pow(t, 4));
        for (let s = -1; s <= 1; s += 2) { const an = a + s * (1.2 + (r() - .5) * .16); lig(k, x, y, x + Math.sin(an) * l, y - Math.cos(an) * l, t > .78 && r() < .8 ? pris(r, ['#4c8f50', '#5fa458']) : pris(r, verts), W * .0075); }
      }
      lig(k, x0, y0, x0 + dx * len * .96, y0 + dy * len * .96, niv ? '#4f4630' : '#5a4630', W * (niv === 0 ? .012 : .007));
    }
    axe(W * .5, H * .995, 0, H * .96, 0);
  }

  // ---------- atlas des ligneux ----------
  const RL = 512;
  cel('l', 'chene', RL, RL, '#487a26', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.chene, L: .2, cotes: 5, nF: 6, nMain: 6, ang: .95, fond: 16, bois: '#4a3b28',
    dessus(k, W, H, r, bouts) { // deux glands au bout d'un long pédoncule
      const b = bouts[2] || bouts[0], x = b[0], y = b[1] + H * .08; lig(k, b[0], b[1], x + W * .01, y, '#6f7a40', W * .006);
      for (let s = -1; s <= 1; s += 2) { const gx = x + s * W * .02, gy = y + W * .012; ell(k, gx, gy, W * .017, W * .026, s * .3, '#8da04c'); ell(k, gx - s * W * .003, gy - W * .014, W * .019, W * .013, s * .3, '#74703c'); ell(k, gx - W * .005, gy + W * .004, W * .004, W * .01, .2, 'rgba(255,255,230,.4)'); }
    }
  }));
  cel('l', 'hetre', RL, RL, '#579a2c', (k, W, H, r) => rameau(k, W, H, r, { feuille: FEUILLES.hetre, L: .19, cotes: 5, nF: 6, nMain: 6, ang: 1.05, fond: 12, bois: '#5a5348', courbe: .3 }));
  cel('l', 'saule', RL, RL, '#86a374', (k, W, H, r) => rameau(k, W, H, r, { feuille: FEUILLES.saule, L: .21, cotes: 6, nF: 9, nMain: 9, ang: .7, fond: 22, bois: '#8a8a40', pend: .32, lCote: .5, hMain: .66 }));
  cel('l', 'aulne', RL, RL, '#376b28', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.aulne, L: .19, cotes: 4, nF: 5, nMain: 5, ang: 1, fond: 12, bois: '#3f3528',
    dessus(k, W, H, r, bouts) { // strobiles : petits cônes ligneux brun sombre, par trois
      [bouts[1], bouts[3]].forEach(b => { if (!b) return; for (let i = 0; i < 3; i++) { const x = b[0] + (i - 1) * W * .034 + (r() - .5) * W * .01, y = b[1] + W * .05 + Math.abs(i - 1) * -W * .012; lig(k, b[0], b[1] + W * .01, x, y, '#4a3b28', W * .005); ell(k, x, y + W * .012, W * .014, W * .022, (i - 1) * .3, '#33241a'); for (let j = 0; j < 4; j++) lig(k, x - W * .012, y + W * .002 + j * W * .008, x + W * .012, y + W * .004 + j * W * .008, 'rgba(120,90,60,.8)', 1); } });
    }
  }));
  cel('l', 'peuplier', RL, RL, '#588e30', (k, W, H, r) => rameau(k, W, H, r, { feuille: FEUILLES.peuplier, L: .17, cotes: 5, nF: 5, nMain: 6, ang: .9, fond: 12, bois: '#8a7a4a' }));
  cel('l', 'aubepine', RL, RL, '#47792c', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.aubepine, L: .115, cotes: 6, nF: 8, nMain: 8, ang: 1.1, fond: 34, bois: '#4a4038', courbe: .9,
    dessus(k, W, H, r) { // corymbes de fleurs blanches à cinq pétales, anthères roses
      for (let b = 0; b < 4; b++) {
        const bx = (.2 + r() * .6) * W, by = (.14 + r() * .62) * H;
        for (let f = 0; f < 7; f++) { const fx = bx + (r() - .5) * W * .15, fy = by + (r() - .5) * W * .15, pr = W * .019; fleurette(k, fx, fy, pr, 5, r() < .5 ? '#fcfbf4' : '#f1efe2', '#d9c873', f); k.fillStyle = '#c06a72'; for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283 + f + .6; k.fillRect(fx + Math.cos(a) * pr * .62 - 1, fy + Math.sin(a) * pr * .62 - 1, 2, 2); } }
      }
    }
  }));
  cel('l', 'noisetier', RL, RL, '#5a8f30', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.noisetier, L: .2, cotes: 4, nF: 5, nMain: 5, ang: 1.05, fond: 10, bois: '#6a5238',
    dessus(k, W, H, r, bouts) { // noisettes groupées dans leur involucre vert frangé
      [bouts[0], bouts[2]].forEach((b, q) => { if (!b) return; const x0 = b[0] + (q ? -1 : 1) * W * .03, y0 = b[1] + W * .07; for (let i = 0; i < 3; i++) { const x = x0 + (i - 1) * W * .036, y = y0 + (i === 1 ? W * .012 : 0); ell(k, x, y - W * .004, W * .02, W * .024, 0, '#c2a06c'); ell(k, x - W * .006, y - W * .012, W * .006, W * .009, 0, 'rgba(255,240,210,.5)'); k.fillStyle = '#a3bd68'; k.beginPath(); k.moveTo(x - W * .026, y - W * .012); for (let j = 0; j <= 6; j++) k.lineTo(x - W * .026 + j * W * .0087, y + (j % 2 ? -.004 : .012) * W - W * .004); k.lineTo(x + W * .026, y + W * .03); k.quadraticCurveTo(x, y + W * .045, x - W * .026, y + W * .03); k.closePath(); k.fill(); lig(k, x, y + W * .012, x, y + W * .036, 'rgba(90,120,50,.5)', 1); } });
    }
  }));
  cel('l', 'sureau', RL, RL, '#48802f', (k, W, H, r) => rameau(k, W, H, r, { feuille: FEUILLES.sureau, L: .33, cotes: 2, nF: 2, nMain: 3, ang: 1.05, fond: 5, bois: '#8a8a62', oppose: true, lCote: .34 }));
  cel('l', 'prunellier', RL, RL, '#416c2c', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.prunellier, L: .105, cotes: 7, nF: 8, nMain: 9, ang: 1.05, fond: 34, bois: '#2a2422', courbe: 1.1,
    milieu(k, W, H, r, bouts, brins) { // épines courtes sur les brins
      brins.forEach(b => { for (let i = 2; i < 8; i += 2) { const p = b.pts[i], a = p[2] + (i % 4 ? 1.3 : -1.3); lig(k, p[0], p[1], p[0] + Math.sin(a) * W * .035, p[1] - Math.cos(a) * W * .035, '#2a2422', W * .005); } });
    },
    dessus(k, W, H, r) { // prunelles bleu-noir couvertes de pruine
      for (let i = 0; i < 13; i++) { const x = (.14 + r() * .72) * W, y = (.12 + r() * .7) * H; baie(k, x, y, W * (.02 + r() * .005), '#23264a', '#6f79ad', 'rgba(215,222,255,.55)'); }
    }
  }));
  cel('l', 'sapin', RL, RL, '#245634', peindreSapin);
  // écorces : chêne crevassé, hêtre lisse argenté, sombre en plaques (aulne, prunellier), saule et peuplier à crêtes, sureau liégeux, noisetier lisse à lenticelles, sapin gris
  cel('l', 'ecChene', 256, RL, '#6a5d4d', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#6a5d4d', taches: ['#7b6e5c', '#574b3d', '#857a68'], fissures: 90, larg: .022, lichen: 14 }), true);
  cel('l', 'ecHetre', 256, RL, '#8f8f88', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#8f8f88', taches: ['#a1a19a', '#7b7c76', '#9a9c90'], fissures: 8, larg: .006, sombre: .3, lent: 46, lLent: .16, cLent: 'rgba(60,60,56,.3)', lichen: 22, grain: 3000 }), true);
  cel('l', 'ecSombre', 256, RL, '#4a4038', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#4a4038', taches: ['#5a4e44', '#3a322c', '#62574a'], fissures: 70, larg: .016, sombre: .8, lent: 30, lLent: .08, clair: 'rgba(130,118,100,.3)', lichen: 6 }), true);
  cel('l', 'ecSaule', 256, RL, '#75695a', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#75695a', taches: ['#877a68', '#5c5245', '#93866f'], fissures: 120, larg: .028, sombre: .75, lichen: 10 }), true);
  cel('l', 'ecSureau', 256, RL, '#a0937a', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#a0937a', taches: ['#b3a68c', '#877b64', '#bdb096'], fissures: 60, larg: .03, sombre: .5, lent: 40, lLent: .03, cLent: 'rgba(70,56,40,.6)' }), true);
  cel('l', 'ecNoisetier', 256, RL, '#7d6a52', (k, W, H, r) => ecorce(k, W, H, r, { fond: '#7d6a52', taches: ['#8f7b60', '#6a5843', '#9a876a'], fissures: 6, larg: .006, sombre: .3, lent: 70, lLent: .07, cLent: 'rgba(205,190,160,.5)', grain: 3000 }), true);
  cel('l', 'ecSapin', 256, RL, '#8d8a80', (k, W, H, r) => {
    ecorce(k, W, H, r, { fond: '#8d8a80', taches: ['#a09c90', '#77756c', '#989a8c'], fissures: 26, larg: .01, sombre: .4, lent: 50, lLent: .12, cLent: 'rgba(60,58,50,.35)', lichen: 16, grain: 3500 });
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, rr = W * (.012 + r() * .014); ell(k, x + 1, y + 1.5, rr * 1.1, rr * .8, 0, 'rgba(40,38,32,.4)'); ell(k, x, y, rr, rr * .7, 0, '#a5a296'); } // vésicules de résine
  }, true);
  cel('l', 'myrtille', 256, 256, '#5d9e36', (k, W, H, r) => rameau(k, W, H, r, {
    feuille: FEUILLES.myrtille, L: .16, cotes: 5, nF: 6, nMain: 7, ang: 1, fond: 14, bois: '#5c8a38', courbe: .8,
    dessus(k, W, H, r) { for (let i = 0; i < 7; i++) { const x = (.15 + r() * .7) * W, y = (.15 + r() * .65) * H, rr = W * .04; baie(k, x, y, rr, '#22284f', '#6676b4', 'rgba(220,226,255,.5)'); k.strokeStyle = 'rgba(20,22,48,.8)'; k.lineWidth = 1.5; k.beginPath(); k.arc(x + rr * .2, y + rr * .3, rr * .32, 0, 7); k.stroke(); } }
  }));
  cel('l', 'ombelle', 256, 256, '#f0e8c4', (k, W, H, r) => { // corymbe plat du sureau, vu de dessus
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; lig(k, W * .5, H * .5, W * .5 + Math.cos(a) * W * .28, H * .5 + Math.sin(a) * W * .28, '#9aae62', W * .012); }
    for (let i = 0; i < 520; i++) {
      const g = Math.floor(r() * 6), ca = g < 5 ? g / 5 * 6.283 : 0, cd = g < 5 ? .27 : 0, a = r() * 6.283, d = Math.sqrt(r()) * .17;
      const x = W * (.5 + Math.cos(ca) * cd + Math.cos(a) * d), y = H * (.5 + Math.sin(ca) * cd + Math.sin(a) * d);
      fleurette(k, x, y, W * .0115, 5, pris(r, ['#f6efcf', '#fdf9e2', '#ece3b6', '#fffdf0']), r() < .5 ? '#dccf7a' : null, r() * 6);
    }
  });
  cel('l', 'sapinCone', 128, 256, '#7a7a4a', (k, W, H, r) => { // cône dressé, écailles et bractées saillantes
    const cx = W * .5, g = k.createLinearGradient(W * .2, 0, W * .8, 0); g.addColorStop(0, '#6c7a42'); g.addColorStop(.5, '#93904e'); g.addColorStop(1, '#6f6436');
    k.fillStyle = g; k.beginPath(); k.moveTo(cx - W * .2, H * .97); k.bezierCurveTo(cx - W * .32, H * .6, cx - W * .26, H * .12, cx, H * .04); k.bezierCurveTo(cx + W * .26, H * .12, cx + W * .32, H * .6, cx + W * .2, H * .97); k.closePath(); k.fill(); k.save(); k.clip();
    for (let j = 0; j < 15; j++) for (let i = -3; i <= 3; i++) { const x = cx + (i + (j % 2) * .5) * W * .12, y = H * (.08 + j * .062); k.strokeStyle = 'rgba(60,50,24,.55)'; k.lineWidth = 1.5; k.beginPath(); k.arc(x, y, W * .07, .15, 2.99); k.stroke(); lig(k, x, y + W * .06, x, y + W * .1, '#b8a868', 2); }
    k.restore();
  });
  cel('l', 'blanc', 64, 64, '#ffffff', (k, W, H) => { k.fillStyle = '#fff'; k.fillRect(-MARGE, -MARGE, W + 2 * MARGE, H + 2 * MARGE); }, true);
  // ---------- rameaux nus : ce qui reste d'un rameau feuillé en hiver. Chaque carte de feuilles, de près comme de loin, prend cette image à la chute ----------
  // 0 : ramilles gris-brun (la plupart des feuillus) ; 1 : longs brins jaunes du saule blanc ; 2 : bois noir du prunellier, couvert de fleurs blanches avant les feuilles
  function ramille(o) {
    return (k, W, H, r) => {
      const m = W * .03, dans = (x, y) => clamp(x, m, W - m) === x && clamp(y, m, H - m) === y, bouts = [];
      function brin(x, y, a, len, niv) {
        const N = 6, lw = W * [.02, .013, .009][niv] * (o.fin || 1), col = pris(r, o.cols);
        for (let i = 1; i <= N; i++) {
          a += (r() - .5) * o.tort + (o.pend || 0) * (a >= 0 ? 1 : -1) * .12; const x1 = x + Math.sin(a) * len / N, y1 = y - Math.cos(a) * len / N; if (!dans(x1, y1)) return;
          lig(k, x, y, x1, y1, col, lw * (1 - .5 * i / N)); x = x1; y = y1; if (niv) bouts.push([x, y]);
          if (niv < 2 && i < N) { const c = (i + niv) % 2 ? 1 : -1; brin(x, y, a + c * (o.ang + r() * .4), len * (niv ? .5 : .62) * (1 - .09 * i), niv + 1); if (r() < o.dense) brin(x, y, a - c * (o.ang + r() * .4), len * (niv ? .4 : .5) * (1 - .09 * i), niv + 1); }
        }
      }
      brin(W * .5, H * .985, (r() - .5) * .2, H * .93, 0);
      if (o.fleurs) for (let i = 0; i < o.fleurs; i++) { const b = pris(r, bouts); fleurette(k, b[0] + (r() - .5) * W * .02, b[1] + (r() - .5) * W * .02, W * .02, 5, r() < .6 ? '#fdfdf8' : '#f1f1ea', null, r() * 6); }
    };
  }
  const RAMILLES = [['ramille', '#5d5044', { cols: ['#5d5044', '#6b5c4d', '#4b4038', '#766656'], tort: .3, ang: .62, dense: .75 }], ['ramilleSaule', '#a08a3c', { cols: ['#94824a', '#7d6d3e', '#a5914f'], tort: .16, ang: .34, dense: .6, pend: .5, fin: .7 }],
    ['ramilleNoire', '#3a322f', { cols: ['#4d423d', '#3c3430', '#5b4f48'], tort: .5, ang: .85, dense: .85, fleurs: 120 }]].map((q, i) => {
    const A = ATLAS.l, w = 176, h = 160, x = 1472 + i * w, y = 1888, c = { nom: q[0], x, y, w, h, fond: q[1], peindre: ramille(q[2]), plein: false };
    c.u0 = (x + MARGE) / A.S; c.du = (w - 2 * MARGE) / A.S; c.v0 = 1 - (y + h - MARGE) / A.S; c.dv = (h - 2 * MARGE) / A.S; A.cels[q[0]] = c; A.liste.push(c); return c;
  });
  // ---------- houppes : bouquets serrés de rameaux, pour les niveaux très lointains ----------
  // Une carte du niveau très lointain couvre toute une houppe de la couronne. Son image est composée avec les rameaux déjà peints dans l'atlas, en
  // petit et en nombre : les feuilles gardent leur taille. Ces cellules occupent la place restée libre en bas de l'atlas ; elles se peignent en dernier.
  const HP = 176, HP_PLACES = [[1472, 1536], [1648, 1536], [1824, 1536], [1472, 1712], [1648, 1712], [1824, 1712], [768, 1792], [944, 1792], [1120, 1792], [1296, 1792]];
  function copie(k, nom, x, y, a, t, ombre) { // rameau « nom » posé en x, y par son pied, tourné de a, de taille t ; ombre : voile sombre (0 à 1)
    const A = ATLAS.l, c = A.cels[nom], e = k.canvas.width / A.S, m = MARGE, tmp = copie.c || (copie.c = document.createElement('canvas')), q = 128; tmp.width = tmp.height = q;
    const z = tmp.getContext('2d'); z.drawImage(k.canvas, (c.x + m) * e, (c.y + m) * e, (c.w - 2 * m) * e, (c.h - 2 * m) * e, 0, 0, q, q);
    if (ombre) { z.globalCompositeOperation = 'source-atop'; z.fillStyle = 'rgba(8,16,4,' + ombre + ')'; z.fillRect(0, 0, q, q); }
    k.save(); k.translate(x, y); k.rotate(a); k.drawImage(tmp, -t / 2, -t, t, t); k.restore();
  }
  function peindreHouppe(nom) {
    return (k, W, H, r) => {
      // du fond (sombre) vers le dessus (clair) : des rameaux tournés vers le dehors, mais semés sans ordre, pour un bord déchiqueté et des creux
      const fin = nom === 'saule', n = fin ? 9 : 15, t0 = fin ? .56 : .4;
      for (let i = 0; i < n; i++) {
        const p = i / (n - 1), a = i * 2.39996 + (r() - .5) * 1.4, d = W * .24 * Math.sqrt(r()) * lerp(1, .8, p), t = W * t0 * (.7 + .5 * r()), y = -Math.cos(a) * d;
        copie(k, nom, W * .5 + Math.sin(a) * d, H * .5 + y, a + (r() - .5) * 1.1, t, clamp(.52 - p * .6 + (r() - .5) * .3, 0, .55));
      }
    };
  }
  ['chene', 'hetre', 'saule', 'aulne', 'peuplier', 'aubepine', 'noisetier', 'sureau', 'prunellier', 'sapin'].forEach((nom, i) => {
    const A = ATLAS.l, [x, y] = HP_PLACES[i], c = { nom: nom + 'Houppe', x, y, w: HP, h: HP, fond: A.cels[nom].fond, plein: false,
      // sapin : un verticille entier vu de dessus, sept branches autour du tronc
      peindre: nom === 'sapin' ? (k, W, H, r) => { for (let j = 0; j < 14; j++) copie(k, nom, W * .5, H * .5, (j % 7 + (j < 7 ? .5 : 0)) / 7 * 6.283 + (r() - .5) * .2, W * (j < 7 ? .4 : .5), j < 7 ? .35 : 0); } : peindreHouppe(nom) };
    c.u0 = (c.x + MARGE) / A.S; c.du = (HP - 2 * MARGE) / A.S; c.v0 = 1 - (c.y + HP - MARGE) / A.S; c.dv = c.du; A.cels[c.nom] = c; A.liste.push(c);
  });

  // ---------- atlas des herbacées ----------
  // Convention : la base d'un organe (pétiole, bas de tige) est en bas de la cellule ; les fleurs vues de dessus tiennent dans un rayon de 0,46.
  const G = 384, M = 192, P = 96;
  // feuille dressée (base en bas de la cellule) à partir de dessFeuille
  function feuilleV(k, W, H, o) { k.save(); k.translate(W * .5, H * .985); k.rotate(-Math.PI / 2); o.L = H * (o.Lr || .95); dessFeuille(k, o); k.restore(); }
  cel('h', 'mousseTapis', G, G, '#2f4a1a', (k, W, H, r) => { // polytric vu de dessus : étoiles de feuilles raides
    k.fillStyle = '#263d14'; k.fillRect(-MARGE, -MARGE, W + 2 * MARGE, H + 2 * MARGE);
    taches(k, W, H, 40, W * .05, W * .16, ['#34521a', '#1f3310', '#3f5f1e'], .6, r, MARGE);
    for (let i = 0; i < 420; i++) {
      const x = r() * W, y = r() * H, rr = W * (.022 + r() * .022), n = 9 + Math.floor(r() * 4), a0 = r() * 6, col = pris(r, ['#4c6a20', '#5f8228', '#7d9a34', '#3f5c1c', '#8aa63c']);
      for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.283; lig(k, x, y, x + Math.cos(a) * rr, y + Math.sin(a) * rr, col, W * .0052); }
      ell(k, x, y, rr * .22, rr * .22, 0, '#9cb548');
    }
  }, true);
  cel('h', 'trefleFeuille', G, G, '#3f8a2e', (k, W, H, r) => { // trois folioles en cœur, chevron clair
    const cx = W * .5, cy = H * .5;
    for (let i = 0; i < 3; i++) {
      k.save(); k.translate(cx, cy); k.rotate(i * 2.0944 - 1.5708); k.translate(W * .02, 0);
      dessFeuille(k, { L: W * .43, l: .42, forme: .64, pw: .5, encoche: .5, nLat: 6, vAv: .2, c: ['#377f2a', '#57a03a'], nerv: 'rgba(190,225,160,.45)' });
      k.strokeStyle = 'rgba(214,236,196,.8)'; k.lineWidth = W * .022; k.lineCap = 'round'; k.beginPath(); k.moveTo(W * .17, -W * .11); k.quadraticCurveTo(W * .3, 0, W * .17, W * .11); k.stroke();
      k.restore();
    }
  });
  cel('h', 'pissFleur', G, G, '#f6c915', (k, W, H, r) => { // capitule de ligules jaunes à bout tronqué
    const cx = W * .5, cy = H * .5;
    [[26, .455, '#efb80c', '#f6c915'], [22, .36, '#f6c915', '#f9d629'], [16, .25, '#f9d629', '#fbe04a'], [10, .15, '#f2b90c', '#f6c915']].forEach((R, q) => {
      for (let i = 0; i < R[0]; i++) { const a = i / R[0] * 6.283 + q * .37 + (r() - .5) * .08; petale(k, cx, cy, a, W * R[1] * (.92 + r() * .08), W * .026, i % 2 ? R[2] : R[3], .75); lig(k, cx + Math.cos(a) * W * R[1] * .3, cy + Math.sin(a) * W * R[1] * .3, cx + Math.cos(a) * W * R[1] * .9, cy + Math.sin(a) * W * R[1] * .9, 'rgba(190,120,0,.28)', 1); }
    });
    for (let i = 0; i < 40; i++) { const a = r() * 6.283, d = r() * W * .07; ell(k, cx + Math.cos(a) * d, cy + Math.sin(a) * d, W * .008, W * .008, 0, r() < .5 ? '#e9a40c' : '#fbe04a'); }
  });
  cel('h', 'margFleur', G, G, '#f4f3ec', (k, W, H, r) => { // ligules blanches, cœur jaune d'or
    const cx = W * .5, cy = H * .5;
    for (let q = 0; q < 2; q++) for (let i = 0; i < 12; i++) {
      const a = (i + q * .5) / 12 * 6.283 + (r() - .5) * .07, L = W * (.445 + r() * .012) * (q ? 1 : .97);
      petale(k, cx, cy, a, L, W * .047, q ? '#fbfaf5' : '#e9e9e0', .55);
      lig(k, cx + Math.cos(a) * L * .35, cy + Math.sin(a) * L * .35, cx + Math.cos(a) * L * .92, cy + Math.sin(a) * L * .92, 'rgba(150,150,130,.28)', 1.2);
    }
    const g = k.createRadialGradient(cx - W * .02, cy - W * .02, 0, cx, cy, W * .125); g.addColorStop(0, '#f8d33a'); g.addColorStop(.75, '#eab01a'); g.addColorStop(1, '#c98a10');
    ell(k, cx, cy, W * .125, W * .125, 0, g);
    for (let i = 0; i < 110; i++) { const a = i * 2.39996, d = Math.sqrt(i / 110) * W * .115; ell(k, cx + Math.cos(a) * d, cy + Math.sin(a) * d, W * .006, W * .006, 0, i % 3 ? 'rgba(255,236,120,.8)' : 'rgba(190,120,10,.7)'); }
  });
  cel('h', 'coqPetale', G, G, '#dc2c10', (k, W, H, r) => { // pétale en éventail, froissé, tache noire à l'onglet
    k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .2, H * .86, -W * .02, H * .45, W * .1, H * .16);
    for (let i = 1; i <= 12; i++) { const t = i / 12; k.lineTo(W * (.1 + .8 * t), H * (.16 - .13 * Math.sin(t * Math.PI) + (i % 2 ? .022 : 0) * (r() + .4))); }
    k.bezierCurveTo(W * 1.02, H * .45, W * .8, H * .86, W * .5, H * .99); k.closePath();
    const g = k.createRadialGradient(W * .5, H * .99, H * .1, W * .5, H * .99, H * .95); g.addColorStop(0, '#b81a0a'); g.addColorStop(.5, '#dc2c10'); g.addColorStop(1, '#f0491f');
    k.fillStyle = g; k.fill(); k.save(); k.clip();
    for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (r() - .5) * 1.9, l = H * (.4 + r() * .55); lig(k, W * .5 + Math.cos(a) * H * .15, H * .99 + Math.sin(a) * H * .15, W * .5 + Math.cos(a) * l, H * .99 + Math.sin(a) * l, r() < .5 ? 'rgba(120,10,4,.16)' : 'rgba(255,150,100,.16)', 1 + r() * 2); }
    const n = k.createRadialGradient(W * .5, H * .93, 0, W * .5, H * .93, H * .2); n.addColorStop(0, '#120406'); n.addColorStop(.7, '#1c0606'); n.addColorStop(1, 'rgba(28,6,6,0)');
    k.fillStyle = n; k.beginPath(); k.ellipse(W * .5, H * .9, W * .2, H * .18, 0, 0, 7); k.fill(); k.restore();
  });
  cel('h', 'roseauPanicule', G, G, '#8a6a62', (k, W, H, r) => { // panicule plumeuse penchée d'un côté, brun violacé
    const ax = t => [W * (.34 + .34 * t * t), H * (.99 - .9 * t)];
    for (let i = 0; i < 46; i++) {
      const t = .1 + r() * .88, p = ax(t), cote = r() < .7 ? 1 : -1, l = W * (.13 + r() * .2) * (1 - t * .55), a0 = cote * (.5 + r() * .5);
      let x = p[0], y = p[1], a = a0; const col = pris(r, ['#6a4a48', '#7d5a56', '#8a6a62', '#5a3f44', '#b9a488']);
      for (let j = 0; j < 6; j++) { const nx = x + Math.sin(a) * l / 6, ny = y - Math.cos(a) * l / 6; lig(k, x, y, nx, ny, col, W * .006);
        for (let s = -1; s <= 1; s += 2) lig(k, nx, ny, nx + Math.sin(a + s * .6) * W * .035, ny - Math.cos(a + s * .6) * W * .035 + W * .01, r() < .25 ? '#cdbca4' : col, W * .009);
        x = nx; y = ny; a += cote * .22; }
    }
    k.strokeStyle = '#8a8250'; k.lineWidth = W * .012; k.beginPath(); k.moveTo(W * .34, H * .99); for (let t = .1; t <= .9; t += .1) { const p = ax(t); k.lineTo(p[0], p[1]); } k.stroke();
  });
  cel('h', 'nenuFeuille', G, G, '#3a7a2c', (k, W, H, r) => { // feuille ronde échancrée jusqu'au pétiole, nervures rayonnantes
    const cx = W * .5, cy = H * .5, R = W * .455;
    k.beginPath(); k.moveTo(cx, cy); for (let i = 0; i <= 60; i++) { const a = .17 + i / 60 * (6.283 - .34); k.lineTo(cx + Math.cos(a) * R * (1 + .012 * Math.sin(a * 9)), cy + Math.sin(a) * R * (1 + .012 * Math.sin(a * 9))); } k.closePath();
    const g = k.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, '#5a9a40'); g.addColorStop(.55, '#3f8230'); g.addColorStop(.93, '#2f6a28'); g.addColorStop(1, '#5f5a2c');
    k.fillStyle = g; k.fill(); k.save(); k.clip();
    taches(k, W, H, 14, W * .05, W * .14, ['#6aa84a', '#2a5f24'], .35, r);
    for (let i = 0; i < 17; i++) { const a = .3 + i / 16 * (6.283 - .6); lig(k, cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 'rgba(165,205,125,.55)', W * .007); for (let s = -1; s <= 1; s += 2) lig(k, cx + Math.cos(a) * R * .62, cy + Math.sin(a) * R * .62, cx + Math.cos(a + s * .1) * R, cy + Math.sin(a + s * .1) * R, 'rgba(165,205,125,.4)', W * .004); }
    k.restore();
  });
  cel('h', 'lierreFeuille', G, G, '#24542a', (k, W, H, r) => { // cinq lobes, vert sombre luisant, nervures palmées pâles
    const bx = W * .5, by = H * .68, lobes = [[0, .6, .2], [-.95, .5, .2], [.95, .5, .2], [-1.95, .33, .19], [1.95, .33, .19]];
    lig(k, bx, by, bx, H * .98, '#5a6a3a', W * .02);
    k.beginPath();
    const pts = []; lobes.slice().sort((a, b) => a[0] - b[0]).forEach(l => { const a = l[0], L = W * l[1], w = W * l[2]; pts.push([bx + Math.sin(a - .5) * w * 1.1 + Math.sin(a) * L * .35, by - Math.cos(a - .5) * w * 1.1 - Math.cos(a) * L * .35], [bx + Math.sin(a) * L, by - Math.cos(a) * L], [bx + Math.sin(a + .5) * w * 1.1 + Math.sin(a) * L * .35, by - Math.cos(a + .5) * w * 1.1 - Math.cos(a) * L * .35]); });
    k.moveTo(bx, by + W * .05); pts.forEach((p, i) => { if (i % 3 === 1) k.lineTo(p[0], p[1]); else k.quadraticCurveTo(p[0], p[1], (p[0] + pts[Math.min(pts.length - 1, i + 1)][0]) / 2, (p[1] + pts[Math.min(pts.length - 1, i + 1)][1]) / 2); }); k.closePath();
    const g = k.createRadialGradient(bx, by, 0, bx, by, W * .6); g.addColorStop(0, '#2f6a30'); g.addColorStop(1, '#1b4422'); k.fillStyle = g; k.fill(); k.save(); k.clip();
    taches(k, W, H, 10, W * .06, W * .16, ['#3f8040', '#143619'], .4, r);
    lobes.forEach(l => { const a = l[0], L = W * l[1] * .9; lig(k, bx, by, bx + Math.sin(a) * L, by - Math.cos(a) * L, 'rgba(184,212,160,.85)', W * .011); for (let s = -1; s <= 1; s += 2) for (let q = .35; q < .8; q += .22) lig(k, bx + Math.sin(a) * L * q, by - Math.cos(a) * L * q, bx + Math.sin(a) * L * (q + .16) + Math.sin(a + s * 1.2) * W * .07, by - Math.cos(a) * L * (q + .16) - Math.cos(a + s * 1.2) * W * .07, 'rgba(184,212,160,.5)', W * .005); });
    ell(k, bx - W * .12, by - W * .16, W * .1, W * .04, -.8, 'rgba(255,255,255,.1)');
    k.restore();
  });
  cel('h', 'ailOmbelle', G, G, '#f4f4ec', (k, W, H, r) => { // ombelle d'étoiles blanches à six tépales
    const cx = W * .5, cy = H * .5, pos = [[0, 0]];
    for (let i = 0; i < 6; i++) pos.push([Math.cos(i * 1.047 + .3) * .17, Math.sin(i * 1.047 + .3) * .17]);
    for (let i = 0; i < 9; i++) pos.push([Math.cos(i * .698) * .32, Math.sin(i * .698) * .32]);
    pos.forEach(p => lig(k, cx, cy, cx + p[0] * W, cy + p[1] * W, '#8fb26a', W * .008));
    pos.forEach((p, q) => { const x = cx + p[0] * W, y = cy + p[1] * W, a0 = q * .7; for (let j = 0; j < 6; j++) petale(k, x, y, a0 + j * 1.0472, W * .105, W * .021, j % 2 ? '#fdfdf8' : '#eef0e6'); ell(k, x, y, W * .02, W * .02, 0, '#9cc46a'); for (let j = 0; j < 6; j++) ell(k, x + Math.cos(a0 + j * 1.047 + .5) * W * .035, y + Math.sin(a0 + j * 1.047 + .5) * W * .035, W * .006, W * .006, 0, '#e8dc9a'); });
  });
  cel('h', 'reineFeuille', G, G, '#3f7030', (k, W, H, r) => { // feuille pennée : paires de folioles dentées, grande foliole terminale trilobée
    const c = ['#356a2a', '#5a8f3a'], cx = W * .5;
    lig(k, cx, H * .99, cx, H * .3, '#8a5a48', W * .014);
    for (let i = 0; i < 4; i++) for (let s = -1; s <= 1; s += 2) {
      k.save(); k.translate(cx, H * (.9 - i * .15)); k.rotate(-Math.PI / 2 + s * (1.25 - i * .06)); dessFeuille(k, { L: W * (.3 + i * .035), l: .3, forme: .45, pw: .7, dents: 12, dProf: .14, pointe: .3, nLat: 6, c, nerv: 'rgba(170,205,130,.6)' }); k.restore();
      k.save(); k.translate(cx, H * (.825 - i * .15)); k.rotate(-Math.PI / 2 + s * 1.3); dessFeuille(k, { L: W * .07, l: .4, forme: .5, c, ombre: 0 }); k.restore();
    }
    [-.7, 0, .7].forEach(a => { k.save(); k.translate(cx, H * .33); k.rotate(-Math.PI / 2 + a); dessFeuille(k, { L: W * (a ? .26 : .31), l: .3, forme: .45, pw: .7, dents: 12, dProf: .14, pointe: .3, nLat: 6, c, nerv: 'rgba(170,205,130,.6)' }); k.restore(); });
  });
  cel('h', 'reineFleur', G, G, '#f2ead0', (k, W, H, r) => { // cymes mousseuses crème, inégales
    const amas = [[.5, .52, .2], [.3, .4, .16], [.7, .36, .17], [.48, .24, .15], [.22, .62, .11], [.78, .6, .12], [.62, .14, .09], [.33, .17, .08]];
    amas.forEach(a => lig(k, W * .5, H * .99, W * a[0], H * (a[1] + .08), '#8f9a5a', W * .009));
    amas.forEach(a => { for (let i = 0; i < 150; i++) {
      const an = r() * 6.283, d = Math.sqrt(r()) * a[2], x = W * (a[0] + Math.cos(an) * d), y = H * (a[1] + Math.sin(an) * d * .85);
      if (r() < .16) ell(k, x, y, W * .011, W * .011, 0, pris(r, ['#e6dcae', '#dccf9a'])); else fleurette(k, x, y, W * .0105, 5, pris(r, ['#f8f2d8', '#fffbe8', '#efe6c2', '#f4ecca']), null, r() * 6);
      if (r() < .3) lig(k, x, y, x + (r() - .5) * W * .03, y - r() * W * .025, 'rgba(255,252,230,.9)', 1);
    } });
  });
  cel('h', 'arnicaFleur', G, G, '#f5b01c', (k, W, H, r) => { // ligules jaune orangé à trois dents, un peu en désordre, grand cœur orangé
    const cx = W * .5, cy = H * .5;
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + (r() - .5) * .16, L = W * (.37 + r() * .085); petale(k, cx, cy, a, L, W * .05, i % 2 ? '#f7bd22' : '#f2a516', .6); for (let s = -1; s <= 1; s++) lig(k, cx + Math.cos(a) * L * .4, cy + Math.sin(a) * L * .4, cx + Math.cos(a + s * .035) * L * .93, cy + Math.sin(a + s * .035) * L * .93, 'rgba(190,105,0,.3)', 1.2); }
    const g = k.createRadialGradient(cx, cy, 0, cx, cy, W * .16); g.addColorStop(0, '#e8961a'); g.addColorStop(.8, '#dd8212'); g.addColorStop(1, '#b96508'); ell(k, cx, cy, W * .16, W * .16, 0, g);
    for (let i = 0; i < 150; i++) { const a = i * 2.39996, d = Math.sqrt(i / 150) * W * .15; ell(k, cx + Math.cos(a) * d, cy + Math.sin(a) * d, W * .007, W * .007, 0, i % 3 ? 'rgba(250,190,60,.85)' : 'rgba(150,75,5,.7)'); }
  });
  cel('h', 'sphaigne', G, G, '#9aae42', (k, W, H, r) => { // capitules en étoile serrés, plages vertes et rouge lie-de-vin
    k.fillStyle = '#6f7a2c'; k.fillRect(-MARGE, -MARGE, W + 2 * MARGE, H + 2 * MARGE);
    const o1 = r() * 9, o2 = r() * 9;
    for (let i = 0; i < 520; i++) {
      const x = r() * W, y = r() * H, rouge = bruit(x / W * 3.2 + o1, y / H * 3.2 + o2) + (r() - .5) * .2 > .6, rr = W * (.026 + r() * .016), n = 10 + Math.floor(r() * 4), a0 = r() * 6;
      const cols = rouge ? ['#a53a34', '#bd4d40', '#8a2a2a', '#c9655a'] : ['#9fb844', '#86a436', '#b9c956', '#cfd872'], col = pris(r, cols);
      ell(k, x, y, rr * .8, rr * .8, 0, 'rgba(40,40,14,.35)');
      for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.283; lig(k, x, y, x + Math.cos(a) * rr, y + Math.sin(a) * rr, col, W * .0105); }
      ell(k, x, y, rr * .42, rr * .42, 0, rouge ? '#d98274' : '#dfe68a');
    }
  }, true);
  // feuilles dressées
  cel('h', 'ortieFeuille', M, G, '#356a22', (k, W, H) => feuilleV(k, W, H, { l: .225, forme: .33, pw: .7, base: .1, pointe: .55, dents: 13, dProf: .22, nLat: 6, vAv: .2, petiole: .0, c: ['#2a5a1e', '#4a8230'], nerv: 'rgba(150,190,110,.6)', Lr: .93 }));
  cel('h', 'dactyleEpi', M, G, '#9a9a6a', (k, W, H, r) => { // panicule unilatérale en glomérules denses
    lig(k, W * .5, H * .99, W * .46, H * .1, '#a9aa62', W * .025);
    [[.5, .66, .34, .16], [.47, .46, .22, .14], [.47, .32, .13, .12], [.46, .2, .06, .1], [.46, .1, .0, .09]].forEach((a, q) => {
      const cx = W * (a[0] + a[2] * (q % 2 ? -.75 : 1)), cy = H * (a[1] - a[2] * .25); lig(k, W * a[0], H * a[1], cx, cy, '#a9aa62', W * .016);
      for (let i = 0; i < 120; i++) { const an = r() * 6.283, d = Math.sqrt(r()) * W * a[3] * 1.5, x = cx + Math.cos(an) * d, y = cy + Math.sin(an) * d * .75, aa = -1.57 + (x - cx) / W * 2.5 + (r() - .5); lig(k, x, y, x + Math.cos(aa) * W * .06, y + Math.sin(aa) * W * .06, pris(r, ['#8f9a66', '#a79a78', '#8f7f86', '#b4b072', '#7a8a5a', '#9a86a0']), W * .016); }
    });
  });
  cel('h', 'saugeFeuille', M, G, '#4f7f38', (k, W, H, r) => { // feuille ovale gaufrée, bord crénelé
    feuilleV(k, W, H, { l: .225, forme: .4, pw: .62, base: .06, dents: 16, dProf: .1, nLat: 8, vAv: .12, petiole: .0, c: ['#44742f', '#689645'], nerv: 'rgba(40,70,30,.45)', Lr: .92 });
    k.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 260; i++) ell(k, r() * W, r() * H, W * .018, W * .014, r() * 3, r() < .5 ? 'rgba(160,200,120,.16)' : 'rgba(20,50,20,.14)'); k.globalCompositeOperation = 'source-over';
  });
  cel('h', 'coqFeuille', M, G, '#5a8240', (k, W, H, r) => { // feuille découpée en segments étroits dentés
    const c = ['#4a7634', '#73994c'], cx = W * .5; lig(k, cx, H * .99, cx, H * .1, '#86a860', W * .028);
    for (let i = 0; i < 5; i++) for (let s = -1; s <= 1; s += 2) { k.save(); k.translate(cx, H * (.86 - i * .15)); k.rotate(-Math.PI / 2 + s * (1.0 - i * .05)); dessFeuille(k, { L: W * (.34 + (i < 3 ? i : 4 - i) * .05), l: .2, forme: .5, pw: .8, dents: 5, dProf: .45, pointe: .4, c, nLat: 0 }); k.restore(); }
    k.save(); k.translate(cx, H * .2); k.rotate(-Math.PI / 2); dessFeuille(k, { L: H * .19, l: .26, forme: .45, dents: 5, dProf: .4, pointe: .4, c }); k.restore();
  });
  cel('h', 'irisSepale', M, G, '#f2c40f', (k, W, H, r) => { // grand sépale retombant jaune, onglet veiné de brun
    k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .36, H * .8, W * .3, H * .62, W * .14, H * .42); k.bezierCurveTo(-W * .04, H * .2, W * .22, H * .02, W * .5, H * .02); k.bezierCurveTo(W * .78, H * .02, W * 1.04, H * .2, W * .86, H * .42); k.bezierCurveTo(W * .7, H * .62, W * .64, H * .8, W * .5, H * .99); k.closePath();
    const g = k.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#e2a80a'); g.addColorStop(.5, '#f4c813'); g.addColorStop(1, '#fae04a'); k.fillStyle = g; k.fill(); k.save(); k.clip();
    ell(k, W * .5, H * .5, W * .22, H * .14, 0, 'rgba(236,150,10,.55)');
    for (let i = -5; i <= 5; i++) { k.strokeStyle = 'rgba(124,74,16,.75)'; k.lineWidth = W * .012; k.beginPath(); k.moveTo(W * .5 + i * W * .012, H * .95); k.quadraticCurveTo(W * .5 + i * W * .03, H * .7, W * .5 + i * W * .058, H * (.42 + Math.abs(i) * .012)); k.stroke(); }
    lig(k, W * .5, H * .4, W * .5, H * .08, 'rgba(210,150,10,.5)', W * .015); k.restore();
  });
  cel('h', 'ailFeuille', M, G, '#48a83e', (k, W, H, r) => { // large feuille elliptique lancéolée, nervures parallèles
    feuilleV(k, W, H, { l: .19, forme: .52, pw: .85, pointe: .35, c: ['#3a9238', '#5fbe4a'], nerv: 'rgba(190,235,160,.5)', Lr: .97 });
    k.globalCompositeOperation = 'source-atop'; for (let i = -4; i <= 4; i++) if (i) { k.strokeStyle = 'rgba(30,110,40,.3)'; k.lineWidth = W * .012; k.beginPath(); k.moveTo(W * .5, H * .97); k.quadraticCurveTo(W * (.5 + i * .085), H * .5, W * .5, H * .03); k.stroke(); } k.globalCompositeOperation = 'source-over';
  });
  cel('h', 'gentFeuille', M, G, '#6f9c66', (k, W, H, r) => { // grande feuille elliptique glauque, nervures arquées convergentes
    feuilleV(k, W, H, { l: .235, forme: .47, pw: .75, pointe: .2, c: ['#5c8c5a', '#8ab478'], nerv: 'rgba(206,232,190,.8)', Lr: .97 });
    k.globalCompositeOperation = 'source-atop'; for (let i = -3; i <= 3; i++) if (i) { k.strokeStyle = 'rgba(206,232,190,.7)'; k.lineWidth = W * .016; k.beginPath(); k.moveTo(W * .5, H * .97); k.quadraticCurveTo(W * (.5 + i * .2), H * .5, W * .5, H * .04); k.stroke(); k.strokeStyle = 'rgba(40,80,50,.22)'; k.lineWidth = W * .02; k.beginPath(); k.moveTo(W * .5, H * .97); k.quadraticCurveTo(W * (.5 + i * .2 + .045), H * .5, W * .5, H * .04); k.stroke(); } k.globalCompositeOperation = 'source-over';
  });
  cel('h', 'arnicaFeuille', M, G, '#6a9c48', (k, W, H, r) => { // feuille ovale entière, vert clair, cinq nervures
    feuilleV(k, W, H, { l: .23, forme: .45, pw: .75, pointe: .15, c: ['#5a8f3e', '#86b458'], nerv: 'rgba(206,232,170,.7)', Lr: .97 });
    k.globalCompositeOperation = 'source-atop'; for (let i = -2; i <= 2; i++) if (i) { k.strokeStyle = 'rgba(206,232,170,.55)'; k.lineWidth = W * .013; k.beginPath(); k.moveTo(W * .5, H * .97); k.quadraticCurveTo(W * (.5 + i * .24), H * .5, W * .5, H * .05); k.stroke(); } k.globalCompositeOperation = 'source-over';
  });
  cel('h', 'drosFeuille', M, G, '#a8843a', (k, W, H, r) => { // long pétiole, limbe rond frangé de tentacules rouges à gouttelette
    const cx = W * .5, cy = H * .27, R = W * .27;
    const g0 = k.createLinearGradient(0, H, 0, cy); g0.addColorStop(0, '#93a04a'); g0.addColorStop(1, '#b0603a'); k.strokeStyle = g0; k.lineWidth = W * .075; k.lineCap = 'round'; k.beginPath(); k.moveTo(cx, H * .98); k.lineTo(cx, cy + R * .8); k.stroke();
    for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + r() * .1, l = R * (1.38 + r() * .28), x = cx + Math.cos(a) * l, y = cy + Math.sin(a) * l; lig(k, cx + Math.cos(a) * R * .9, cy + Math.sin(a) * R * .9, x, y, '#cf3428', W * .02); ell(k, x, y, W * .028, W * .028, 0, '#e0453a'); ell(k, x - W * .007, y - W * .007, W * .012, W * .012, 0, '#ffe3d8'); }
    const g = k.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, '#b5bf52'); g.addColorStop(.6, '#b98a3c'); g.addColorStop(1, '#c4442c'); ell(k, cx, cy, R, R * .95, 0, g);
    for (let i = 0; i < 22; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R * .8, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; ell(k, x, y, W * .018, W * .018, 0, '#d23a2c'); ell(k, x - 1, y - 1, W * .008, W * .008, 0, '#ffd9cc'); }
  });
  cel('h', 'saugeEpi', 144, G, '#4a3fa8', (k, W, H, r) => { // épi de verticilles de fleurs bleu-violet à lèvre en casque
    lig(k, W * .5, H * .99, W * .5, H * .04, '#4d3d56', W * .04);
    for (let v = 0; v < 9; v++) {
      const y = H * (.9 - v * .1), sc = 1 - v * .075;
      for (let s = -1; s <= 1; s += 2) for (let q = 0; q < 2; q++) {
        const x = W * .5 + s * W * (.05 + q * .03), yy = y - q * H * .018, col = pris(r, ['#3b2ea6', '#4f3cc4', '#6450d8', '#4634b4']);
        ell(k, x + s * W * .05 * sc, yy + H * .006, W * .07 * sc, H * .012 * sc, s * .3, '#3d2f48'); // calice
        k.fillStyle = col; k.beginPath(); k.moveTo(x + s * W * .06 * sc, yy); k.bezierCurveTo(x + s * W * .2 * sc, yy - H * .075 * sc, x + s * W * .46 * sc, yy - H * .06 * sc, x + s * W * .44 * sc, yy - H * .012 * sc); k.bezierCurveTo(x + s * W * .36 * sc, yy - H * .034 * sc, x + s * W * .22 * sc, yy - H * .02 * sc, x + s * W * .1 * sc, yy + H * .008); k.closePath(); k.fill(); // casque
        petale(k, x + s * W * .14 * sc, yy + H * .004, s > 0 ? .5 : Math.PI - .5, W * .22 * sc, W * .07 * sc, v % 2 ? '#6f5ce0' : '#5a46cc'); // lèvre inférieure
      }
      if (v > 6) ell(k, W * .5, y - H * .03, W * .07, H * .02, 0, '#4a3a86');
    }
  });
  cel('h', 'capsule', P, G, '#b9893a', (k, W, H, r) => { // soie orangée du polytric, capsule anguleuse coiffée
    k.strokeStyle = '#b5601f'; k.lineWidth = W * .07; k.lineCap = 'round'; k.beginPath(); k.moveTo(W * .5, H * .99); k.quadraticCurveTo(W * .42, H * .5, W * .52, H * .26); k.stroke();
    k.save(); k.translate(W * .54, H * .17); k.rotate(.35); k.fillStyle = '#a8792c'; k.fillRect(-W * .16, -H * .05, W * .32, H * .13); k.fillStyle = '#c99a44'; k.fillRect(-W * .16, -H * .05, W * .11, H * .13);
    k.fillStyle = '#dcc680'; k.beginPath(); k.moveTo(-W * .2, -H * .04); k.lineTo(0, -H * .15); k.lineTo(W * .2, -H * .04); k.closePath(); k.fill(); k.restore();
  });
  cel('h', 'margFeuille', P, G, '#4a7a30', (k, W, H) => feuilleV(k, W, H, { l: .19, forme: .68, pw: .55, dents: 7, dProf: .4, c: ['#3f7029', '#629440'], nLat: 0, Lr: .96 }));
  cel('h', 'pissFeuille', P, G, '#4f8c30', (k, W, H, r) => { // feuille roncinée : lobes triangulaires tournés vers la base
    const cx = W * .5, c = k.createLinearGradient(0, H, 0, 0); c.addColorStop(0, '#3f7a28'); c.addColorStop(1, '#68a63c');
    k.fillStyle = c; k.beginPath(); k.moveTo(cx - W * .04, H * .99);
    const n = 6; for (let i = 0; i < n; i++) { const y = H * (.9 - i * .125), w = W * (.2 + .27 * Math.sin((i + .6) / n * 2.4)); k.lineTo(cx - W * .07, y); k.lineTo(cx - w, y + H * .03); k.lineTo(cx - w * .5, y - H * .045); k.lineTo(cx - W * .07, y - H * .07); }
    k.lineTo(cx - W * .4, H * .17); k.lineTo(cx - W * .2, H * .08); k.lineTo(cx, H * .015); k.lineTo(cx + W * .2, H * .08); k.lineTo(cx + W * .4, H * .17);
    for (let i = n - 1; i >= 0; i--) { const y = H * (.9 - i * .125), w = W * (.2 + .27 * Math.sin((i + .6) / n * 2.4)); k.lineTo(cx + W * .07, y - H * .07); k.lineTo(cx + w * .5, y - H * .045); k.lineTo(cx + w, y + H * .03); k.lineTo(cx + W * .07, y); }
    k.lineTo(cx + W * .04, H * .99); k.closePath(); k.fill();
    lig(k, cx, H * .98, cx, H * .06, 'rgba(206,226,160,.85)', W * .06);
  });
  cel('h', 'canTige', P, G, '#3a6a2c', (k, W, H, r) => { // tige rampante filiforme, minuscules feuilles ovales luisantes
    k.strokeStyle = '#8a4a34'; k.lineWidth = W * .05; k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .4, H * .7, W * .6, H * .4, W * .5, H * .03); k.stroke();
    for (let i = 0; i < 15; i++) { const t = (i + .5) / 15, y = H * (.97 - t * .93), x = W * (.5 + Math.sin(t * 6) * .04), s = i % 2 ? 1 : -1; k.save(); k.translate(x, y); k.rotate(-Math.PI / 2 + s * 1.0); dessFeuille(k, { L: W * .42, l: .3, forme: .4, pw: .8, pointe: .2, c: ['#2a5a24', '#4a8236'], nerv: 'rgba(190,220,170,.55)', nLat: 0 }); k.restore(); }
  });
  cel('h', 'drosHampe', P, G, '#a8503a', (k, W, H, r) => { // hampe grêle enroulée en crosse, petites fleurs blanches d'un seul côté
    k.strokeStyle = '#a04a36'; k.lineWidth = W * .06; k.lineCap = 'round'; k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .46, H * .6, W * .5, H * .3, W * .44, H * .16); k.bezierCurveTo(W * .4, H * .06, W * .62, H * .03, W * .7, H * .1); k.stroke();
    [[.44, .2, 1], [.42, .3, .8], [.45, .4, 0], [.6, .06, 0], [.7, .12, 0]].forEach(f => { const x = W * f[0] - W * .16, y = H * f[1]; lig(k, W * f[0], y + H * .01, x, y, '#a04a36', W * .035); if (f[2]) fleurette(k, x, y, W * .1 * f[2], 5, '#fbfaf4', '#e8dc8a', f[1] * 9); else ell(k, x, y, W * .07, W * .09, 0, '#b5b860'); });
  });
  cel('h', 'nenuPetale', P, M, '#f6f4ec', (k, W, H) => { // pétale blanc en amande, base à peine crème
    const g = k.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#e6e8cc'); g.addColorStop(.35, '#f8f7f0'); g.addColorStop(1, '#ffffff');
    k.fillStyle = g; k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .0, H * .75, W * .05, H * .3, W * .5, H * .01); k.bezierCurveTo(W * .95, H * .3, W, H * .75, W * .5, H * .99); k.fill();
    lig(k, W * .5, H * .9, W * .5, H * .12, 'rgba(170,180,160,.3)', W * .03);
  });
  cel('h', 'ortieChaton', P, M, '#9aa860', (k, W, H, r) => { // grappes pendantes de fleurs verdâtres
    for (let i = 0; i < 5; i++) { let x = W * .5, y = H * .98, a = (i - 2) * .32; for (let j = 0; j < 12; j++) { a *= .93; x += Math.sin(a) * H * .075; y -= Math.cos(a) * H * .075; ell(k, x + (r() - .5) * W * .05, y, W * .055, W * .055, 0, pris(r, ['#9aa860', '#aab66c', '#86964e'])); } }
  });
  cel('h', 'mousseBrin', M, M, '#4c6a20', (k, W, H, r) => { // brins dressés du polytric, feuilles en étoile
    for (let i = 0; i < 6; i++) {
      const x0 = W * (.12 + i * .152 + (r() - .5) * .04), h = H * (.6 + r() * .36), pen = (r() - .5) * .14;
      for (let j = 0; j < 22; j++) { const t = j / 21, x = x0 + pen * h * t, y = H * .99 - h * t, l = W * (.06 + .06 * Math.sin(t * 2.6)), col = t > .7 ? pris(r, ['#86a038', '#9cb548']) : pris(r, ['#3f5c1c', '#4c6a20', '#5f8228']); for (let s = -1; s <= 1; s += 2) lig(k, x, y, x + s * l * (.6 + r() * .5), y - l * (.55 + r() * .3), col, W * .017); }
    }
  });
  cel('h', 'trefleFleur', M, M, '#f4f0e2', (k, W, H, r) => { // tête globuleuse de fleurons blancs, les plus bas fanés et rabattus
    const cx = W * .5, cy = H * .5;
    for (let i = 0; i < 12; i++) { const a = 1.57 + (r() - .5) * 2.4; petale(k, cx, cy + H * .08, a, W * (.26 + r() * .1), W * .05, pris(r, ['#c9b294', '#b89c7c', '#d6c4a6'])); }
    for (let q = 0; q < 3; q++) for (let i = 0; i < 16 - q * 4; i++) { const a = -1.57 + (i / (15 - q * 4) - .5) * (4.6 - q * .9) + (r() - .5) * .2; petale(k, cx + Math.cos(a) * W * .06, cy + Math.sin(a) * W * .06 + H * .04, a, W * (.38 - q * .1) * (.9 + r() * .15), W * .045, pris(r, ['#fbf9ee', '#f1ecd9', '#ffffff', '#f6e9e2'])); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * W * .26; lig(k, cx + Math.cos(a) * d, cy + Math.sin(a) * d, cx + Math.cos(a) * (d + W * .05), cy + Math.sin(a) * (d + W * .05), 'rgba(170,160,120,.35)', 1); }
  });
  cel('h', 'aigrette', M, M, '#eeeee6', (k, W, H, r) => { // boule d'aigrettes : akènes au centre, parachutes au pourtour
    const cx = W * .5, cy = H * .5; ell(k, cx, cy, W * .07, W * .07, 0, '#8a7a5a');
    for (let i = 0; i < 80; i++) { const a = i * 2.39996, R = W * (.3 + r() * .14), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; lig(k, cx + Math.cos(a) * W * .06, cy + Math.sin(a) * W * .06, x, y, '#e2e2d8', W * .011); for (let j = 0; j < 7; j++) { const b = a + (j - 3) * .42; lig(k, x, y, x + Math.cos(b) * W * .055, y + Math.sin(b) * W * .055, '#fbfbf6', W * .011); } }
  });
  cel('h', 'luzFeuille', M, M, '#4f8c38', (k, W, H, r) => { // trois folioles étroites, dentées au sommet
    lig(k, W * .5, H * .99, W * .5, H * .62, '#6a9a4a', W * .02);
    [-.75, 0, .75].forEach(a => { k.save(); k.translate(W * .5, H * .64); k.rotate(-Math.PI / 2 + a); dessFeuille(k, { L: H * (a ? .5 : .6), l: .2, forme: .62, pw: .6, encoche: .2, nLat: 5, vAv: .2, c: ['#447f32', '#6aa248'], nerv: 'rgba(200,228,170,.5)' }); k.restore(); });
  });
  cel('h', 'luzFleur', M, M, '#7058c4', (k, W, H, r) => { // grappe ovale de fleurs papilionacées violettes
    lig(k, W * .5, H * .99, W * .5, H * .3, '#6a8a4a', W * .022);
    for (let i = 0; i < 19; i++) { const t = i / 18, y = H * (.86 - t * .74), s = i % 2 ? 1 : -1, x = W * .5 + s * W * (.1 + .12 * Math.sin(t * 3.1)) * (i % 3 === 0 ? .2 : 1), col = pris(r, ['#6a4fc0', '#7b62c9', '#8a6ad8', '#5d44b0']);
      petale(k, x, y, -1.57 + s * .75, W * .21, W * .075, col); petale(k, x, y, -1.57 + s * 1.5, W * .13, W * .045, '#9b86e2'); lig(k, x, y, x + s * W * .06, y - H * .09, 'rgba(60,36,130,.6)', 1.5); ell(k, x - s * W * .01, y + H * .012, W * .03, W * .022, 0, '#6a8a4a'); }
  });
  cel('h', 'coqCoeur', M, M, '#1a1a22', (k, W, H, r) => { // couronne d'étamines sombres, capsule verte à stigmates rayonnants
    const cx = W * .5, cy = H * .5; ell(k, cx, cy, W * .3, W * .3, 0, '#170508');
    for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = W * (.2 + r() * .24), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; lig(k, cx + Math.cos(a) * W * .14, cy + Math.sin(a) * W * .14, x, y, '#2a2018', W * .014); ell(k, x, y, W * .022, W * .014, a, pris(r, ['#1c1c2a', '#2c3040', '#3a3a30'])); }
    const g = k.createRadialGradient(cx - W * .03, cy - W * .03, 0, cx, cy, W * .17); g.addColorStop(0, '#a9b866'); g.addColorStop(1, '#66793a'); ell(k, cx, cy, W * .17, W * .17, 0, g);
    for (let i = 0; i < 10; i++) { const a = i * .6283; lig(k, cx, cy, cx + Math.cos(a) * W * .15, cy + Math.sin(a) * W * .15, '#3d3426', W * .016); }
  });
  cel('h', 'nenuCoeur', M, M, '#f0c020', (k, W, H, r) => { // étamines jaunes en lanières, stigmate au centre
    const cx = W * .5, cy = H * .5;
    for (let q = 0; q < 3; q++) for (let i = 0; i < 22 - q * 5; i++) { const a = i / (22 - q * 5) * 6.283 + q * .4; petale(k, cx, cy, a, W * (.45 - q * .11), W * .03, pris(r, ['#f4cc30', '#e9b21c', '#f8d94a'])); }
    ell(k, cx, cy, W * .11, W * .11, 0, '#e09a14'); for (let i = 0; i < 12; i++) lig(k, cx, cy, cx + Math.cos(i * .5236) * W * .1, cy + Math.sin(i * .5236) * W * .1, '#f6d850', W * .012);
  });
  cel('h', 'linHouppe', M, M, '#f6f6f0', (k, W, H, r) => { // houppe cotonneuse : soies blanches en pinceau, épillet brun à la base
    for (let i = 0; i < 150; i++) { const a = (r() - .5) * 1.5, l = H * (.6 + r() * .36) * (1 - Math.abs(a) * .28); k.strokeStyle = pris(r, ['#ffffff', '#f4f4ee', '#e9e9e0', '#fbfbf7']); k.lineWidth = W * .013; k.beginPath(); k.moveTo(W * .5 + a * W * .05, H * .93); k.quadraticCurveTo(W * .5 + Math.sin(a) * l * .7 + (r() - .5) * W * .1, H * .93 - Math.cos(a) * l * .55, W * .5 + Math.sin(a * 1.15) * l, H * .93 - Math.cos(a * 1.15) * l); k.stroke(); }
    ell(k, W * .5, H * .94, W * .07, H * .05, 0, '#6a5a3a'); ell(k, W * .47, H * .93, W * .025, H * .03, 0, '#8a7a52');
  });
  cel('h', 'gentFleur', G, M, '#f2c81a', (k, W, H, r) => { // verticille vu de côté : étoiles jaunes à lobes étroits, serrées
    for (let i = 0; i < 17; i++) {
      const x = W * (.1 + (i * 7 % 17) / 16 * .8), y = H * (.56 + (r() - .5) * .3), n = 5 + Math.floor(r() * 3);
      lig(k, x, H * .98, x, y, '#a8b85a', W * .008);
      for (let j = 0; j < n; j++) { const a = -1.57 + (j / (n - 1) - .5) * 2.7 + (r() - .5) * .15; petale(k, x, y, a, H * (.34 + r() * .1), H * .04, pris(r, ['#f2c81a', '#f7dc3c', '#eab512', '#f9e25a'])); }
      for (let j = 0; j < 4; j++) lig(k, x, y, x + (j - 1.5) * H * .04, y - H * .2, '#e0a010', 1.5);
      ell(k, x, y + H * .03, H * .05, H * .06, 0, '#b9c462');
    }
  });
  cel('h', 'canFleur', P, P, '#ec92ae', (k, W, H, r) => { // fleur penchée, quatre pétales roses rabattus vers l'arrière, bec d'étamines
    k.strokeStyle = '#a04a44'; k.lineWidth = W * .05; k.lineCap = 'round'; k.beginPath(); k.moveTo(W * .5, H * .99); k.bezierCurveTo(W * .5, H * .3, W * .7, H * .12, W * .62, H * .42); k.stroke();
    [-1.1, -.4, .4, 1.1].forEach((a, i) => petale(k, W * .62, H * .44, -1.57 + a, W * .34, W * .09, i % 2 ? '#f4a9c0' : '#e67f9f'));
    petale(k, W * .62, H * .44, 1.57, W * .26, W * .06, '#8a4030'); ell(k, W * .62, H * .45, W * .06, W * .06, 0, '#c9566a');
  });
  cel('h', 'blanc', 64, 64, '#ffffff', (k, W, H) => { k.fillStyle = '#fff'; k.fillRect(-MARGE, -MARGE, W + 2 * MARGE, H + 2 * MARGE); }, true);

  // =====================================================================
  //  CONSTRUCTEUR DE GÉOMÉTRIE (sommets colorés, uv d'atlas, vent, translucidité)
  // =====================================================================
  function GB(a, lod) { this.A = ATLAS[a]; this.cl = this.A.cels.blanc; this.lod = lod || 0; this.P = []; this.N = []; this.C = []; this.U = []; this.F = []; this.S = []; this.pv = [0, 0, 0]; this.fixe = false; this.pk = null; this.kd = 0; this.hp = false; this.bits = 0; this.I = []; this.M = new T.Matrix4(); this.pile = []; this.n = 0; this.ws = .2; this.tr = 1; this._v = new T.Vector3(); this._n = new T.Vector3(); }
  GB.prototype.c = function (nom) { const c = this.A.cels[nom || 'blanc']; if (!c) throw new Error('Cellule inconnue : ' + nom); this.cl = c; return this; };
  GB.prototype.pousse = function (m) { this.pile.push(this.M.clone()); this.M.multiply(m); return this; };
  GB.prototype.retire = function () { this.M = this.pile.pop(); return this; };
  // ----- saisons : ce qu'est chaque pièce, et le point où elle s'attache (elle s'y replie quand elle n'est pas de saison) -----
  // Herbacées : 0 tige, 1 feuille, 2 fleur, 3 fruit, épi sec ou houppe, 4 hampe nue (elle ne monte que pour fleurir), 5 feuille flottante ;
  //   + 8 : pièce portée par une hampe. Ligneux : 0 bois, 1 rameau feuillé (+ 8 × coin, + 32 × cellule du rameau nu, + 128 × masque : 1 fleurs
  //   blanches peintes, 2 fruits bleus peints), 2 corymbe (fleurs, puis baies), 3 aiguilles et cônes.
  const PIECES = { pissFleur: 2, margFleur: 2, trefleFleur: 2, luzFleur: 2, coqPetale: 2, coqCoeur: 2, irisSepale: 2, saugeEpi: 2, nenuPetale: 2, nenuCoeur: 2, ailOmbelle: 2, reineFleur: 2, arnicaFleur: 2, gentFleur: 2, canFleur: 2, drosHampe: 2, ortieChaton: 2,
    aigrette: 3, capsule: 3, dactyleEpi: 3, roseauPanicule: 3, linHouppe: 3, nenuFeuille: 5, ombelle: 2, sapin: 3, sapinCone: 3 };
  const HAMPES = { trefle: 1, pissenlit: 1, dactyle: 1, sauge: 1, marguerite: 1, coquelicot: 1, iris: 1, massette: 1, ail: 1, arnica: 1, linaigrette: 1, limonium: 1 };
  GB.prototype.att = function (x, y, z, kd) { if (!this.fixe) { const V = this._v.set(x, y, z).applyMatrix4(this.M); this.pv = [V.x, V.y, V.z]; } this.kd = kd; };
  GB.prototype.debut = function (pk) { this.att(0, 0, 0, 0); this.fixe = true; this.pk = pk; return this; }; // tout ce qui suit, jusqu'à fin(), est une seule pièce attachée à l'origine courante
  GB.prototype.fin = function () { this.fixe = false; this.pk = null; return this; };
  GB.prototype.v = function (x, y, z, nx, ny, nz, c, u, v, w, tr) {
    const V = this._v.set(x, y, z).applyMatrix4(this.M), Nn = this._n.set(nx, ny, nz).transformDirection(this.M), cl = this.cl;
    this.P.push(V.x, V.y, V.z); this.N.push(Nn.x, Nn.y, Nn.z); this.C.push(c[0], c[1], c[2]);
    this.U.push(cl.u0 + clamp(u === undefined ? .5 : u, 0, 1) * cl.du, cl.v0 + clamp(v === undefined ? .5 : v, 0, 1) * cl.dv);
    this.F.push(w === undefined ? Math.max(0, V.y) * this.ws : w, tr === undefined ? this.tr : tr);
    { let k = this.pk !== null ? this.pk : PIECES[cl.nom] !== undefined ? PIECES[cl.nom] : this.kd; if (this.hp) { if (k === 0) k = 4; else if (k < 4 && this.pv[1] > .04) k += 8; } this.S.push(this.pv[0], this.pv[1], this.pv[2], k + this.bits); }
    return this.n++;
  };
  GB.prototype.geo = function () {
    const g = new T.BufferGeometry();
    // la pointe et le pied des rubans en fuseau n'ont pas de largeur : leurs triangles sont plats, invisibles et inutiles
    const P = this.P, I = this.I, J = [];
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-9) J.push(I[i], I[i + 1], I[i + 2]);
    }
    this.I = J;
    g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aFlore', new T.Float32BufferAttribute(this.F, 2)); g.setAttribute('aPart', new T.Float32BufferAttribute(this.S, 4)); g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  };
  const onde = x => { x = ((x % 2) + 2) % 2; return x > 1 ? 2 - x : x; }; // répétition en miroir dans une cellule
  // tube le long d'une suite de points ; rad : fonction de t, ou tableau de nombres ou de fonctions de l'angle
  GB.prototype.tube = function (pts, rad, cotes, c0, c1, o) {
    o = o || {}; const anc = this.cl; if (o.cel) this.c(o.cel); this.att(pts[0].x, pts[0].y, pts[0].z, 0);
    const n = pts.length, dep = this.n, nrm = new T.Vector3(1, 0, 0), tan = new T.Vector3(), bin = new T.Vector3(); let vAcc = o.v0 || 0;
    if (Math.abs(pts[1].x - pts[0].x) > Math.abs(pts[1].y - pts[0].y)) nrm.set(0, 1, 0);
    for (let i = 0; i < n; i++) {
      tan.copy(pts[Math.min(i + 1, n - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
      bin.crossVectors(tan, nrm); if (bin.lengthSq() < 1e-6) bin.set(0, 0, 1); bin.normalize(); nrm.crossVectors(bin, tan).normalize();
      if (i > 0) vAcc += pts[i].distanceTo(pts[i - 1]);
      const t = i / (n - 1), r = typeof rad === 'function' ? rad(t) : rad[i], c = c1 ? mixC(c0, c1, t) : c0, p = pts[i];
      for (let j = 0; j <= cotes; j++) {
        const a = j / cotes * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), rr = typeof r === 'function' ? r(a) : r;
        const dx = nrm.x * ca + bin.x * sa, dy = nrm.y * ca + bin.y * sa, dz = nrm.z * ca + bin.z * sa;
        this.v(p.x + dx * rr, p.y + dy * rr, p.z + dz * rr, dx, dy, dz, c, onde(j / cotes * (o.uRep || 1)), onde(vAcc * (o.vK || 1)), o.w, o.tr);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < cotes; j++) { const a = dep + i * (cotes + 1) + j, b = a + 1, c = a + cotes + 1, d = c + 1; this.I.push(a, b, c, b, d, c); }
    this.cl = anc; return this;
  };
  // tige entre deux points, courbe si un point de contrôle m est donné ; o : cotes, segs, w, tr
  GB.prototype.tige = function (a, b, r0, r1, c0, c1, m, o) {
    o = o || {}; const A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), pts = [A], segs = this.lod ? 1 : (o.segs || (m ? 3 : 1));
    if (m) for (let i = 1; i < segs; i++) { const t = i / segs, u = 1 - t; pts.push(new T.Vector3(u * u * A.x + 2 * u * t * m[0] + t * t * B.x, u * u * A.y + 2 * u * t * m[1] + t * t * B.y, u * u * A.z + 2 * u * t * m[2] + t * t * B.z)); }
    pts.push(B); return this.tube(pts, t => lerp(r0, r1, t), o.cotes || 3, c0, c1, { w: o.w, tr: o.tr === undefined ? .25 : o.tr });
  };
  // trait : tige réduite à un ruban plat de deux triangles (niveau lointain)
  GB.prototype.trait = function (a, b, larg, c0, c1) {
    this.att(a[0], a[1], a[2], 0);
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ux = l > 1e-5 ? -dz / l : 1, uz = l > 1e-5 ? dx / l : 0, h = larg * .5, i0 = this.n;
    this.v(a[0] - ux * h, a[1], a[2] - uz * h, ux * .5, .7, uz * .5, c0); this.v(a[0] + ux * h, a[1], a[2] + uz * h, ux * .5, .7, uz * .5, c0);
    this.v(b[0] - ux * h, b[1], b[2] - uz * h, ux * .5, .7, uz * .5, c1 || c0); this.v(b[0] + ux * h, b[1], b[2] + uz * h, ux * .5, .7, uz * .5, c1 || c0);
    this.I.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2); return this;
  };
  // ruban courbe : feuille, pétale ou brin. Sans cellule, la forme est un fuseau ; avec o.cel, un rectangle découpé par la texture.
  // o : segs, pli (gouttière, trois colonnes), forme, pw, base, haut (redresse les normales), cel, fuseau, w, tr, nervure
  GB.prototype.ruban = function (ox, oy, oz, lacet, tang, len, larg, courbe, c0, c1, o) {
    o = o || {}; const segs = o.segs || 2, pli = o.pli || 0, e = Math.log(.5) / Math.log(o.forme || .5), tex = !!o.cel, anc = this.cl; if (tex) this.c(o.cel); this.att(ox, oy, oz, 1);
    const cy = Math.cos(lacet), sy = Math.sin(lacet), dep = this.n, nc = pli ? 3 : 2, pas = pli ? 1 : 2; let x = 0, y = 0;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, a = tang - courbe * t;
      if (i > 0) { const am = tang - courbe * (t - .5 / segs); x += Math.cos(am) * len / segs; y += Math.sin(am) * len / segs; }
      let w = larg * .5;
      if (!tex || o.fuseau) { w *= Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, e))), o.pw || .8); if (o.base) w = Math.max(w, larg * .5 * o.base * (1 - t)); }
      const nx = -Math.sin(a), ny = Math.cos(a), c = mixC(c0, c1 || c0, t), px = ox + cy * x, pz = oz + sy * x, py = oy + y;
      const up = o.haut || 0, Nx = cy * nx, Nz = sy * nx, il = 1 / Math.hypot(Nx, ny + up, Nz);
      for (let k = -1; k <= 1; k += pas) { const off = pli * w * Math.abs(k); this.v(px - sy * k * w + Nx * off, py + ny * off, pz + cy * k * w + Nz * off, Nx * il, (ny + up) * il, Nz * il, k === 0 && o.nervure ? mixC(c, o.nervure, .6) : c, (k + 1) * .5, t, o.w, o.tr); }
    }
    for (let i = 0; i < segs; i++) for (let k = 0; k < nc - 1; k++) { const a = dep + i * nc + k, b = a + 1, c = a + nc, d = c + 1; this.I.push(a, b, c, b, d, c); }
    this.cl = anc; return this;
  };
  // carte : quadrilatère texturé ; b base (milieu du bas), u demi-largeur, v hauteur ; o : cel, c0, c1, n (normale), rangs (2 : pliée), fleche, w0, w1, tr
  GB.prototype.carte = function (b, u, v, o) {
    o = o || {}; const anc = this.cl; if (o.cel) this.c(o.cel); this.att(b[0] + v[0] * .5, b[1] + v[1] * .5, b[2] + v[2] * .5, 1);
    let n = o.n; if (!n) { n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l + (o.haut || 0), n[2] / l]; }
    const rangs = o.rangs || 1, fl = o.fleche || 0, c0 = o.c0 || BLANC, c1 = o.c1 || c0, i0 = this.n, N = o.nf || n;
    for (let i = 0; i <= rangs; i++) {
      const t = i / rangs, f = fl * Math.sin(t * Math.PI * .5), c = mixC(c0, c1, t), w = o.w0 === undefined ? undefined : lerp(o.w0, o.w1, t);
      for (let s = -1; s <= 1; s += 2) this.v(b[0] + u[0] * s + v[0] * t + N[0] * f, b[1] + u[1] * s + v[1] * t + N[1] * f, b[2] + u[2] * s + v[2] * t + N[2] * f, n[0], n[1], n[2], c, (s + 1) * .5, t, w, o.tr);
    }
    for (let i = 0; i < rangs; i++) { const a = i0 + i * 2; this.I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.cl = anc; return this;
  };
  // croix : n cartes verticales croisées autour d'un axe, normales adoucies vers le haut ; o : cel, c0, c1, rot, dx, dz (inclinaison du sommet), w
  GB.prototype.croix = function (x, y, z, larg, haut, n, o) {
    o = o || {}; const anc = this.cl; if (o.cel) this.c(o.cel); this.att(x, y, z, 1); const c0 = o.c0 || BLANC, c1 = o.c1 || c0, dx = o.dx || 0, dz = o.dz || 0;
    for (let i = 0; i < n; i++) {
      const a = (o.rot || 0) + i * Math.PI / n, ca = Math.cos(a), sa = Math.sin(a), h = larg * .5, i0 = this.n;
      for (let t = 0; t <= 1; t++) for (let s = -1; s <= 1; s += 2) this.v(x + ca * h * s + dx * t, y + haut * t, z + sa * h * s + dz * t, ca * s * .6, .8, sa * s * .6, t ? c1 : c0, (s + 1) * .5, t, o.w, o.tr);
      this.I.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    this.cl = anc; return this;
  };
  // tête globuleuse : deux cartes croisées et, de près, une carte horizontale
  GB.prototype.tete = function (x, y, z, d, cel, col, rot) {
    const libre = !this.fixe; if (libre) { this.att(x, y - d * .4, z, 2); this.fixe = true; }
    this.croix(x, y - d * .5, z, d, d, 2, { cel, c0: col, rot });
    if (!this.lod) this.carte([x, y, z - d * .5], [d * .5, 0, 0], [0, 0, d], { cel, c0: col, n: [0, 1, 0] });
    if (libre) this.fixe = false; return this;
  };
  // disque : fleur vue de dessus (éventail), cone > 0 en coupe, < 0 en dôme ; o : cel, c0 (centre), c1 (bord), rot
  GB.prototype.disque = function (cx, cy, cz, r, n, cone, o) {
    o = o || {}; const anc = this.cl; if (o.cel) this.c(o.cel); this.att(cx, cy, cz, 1); const c0 = o.c0 || BLANC, c1 = o.c1 || c0, R = r / .92, cen = this.v(cx, cy, cz, 0, 1, 0, c0, .5, .5, o.w, o.tr);
    for (let i = 0; i <= n; i++) { const a = (o.rot || 0) + i / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a); this.v(cx + ca * R, cy + cone * R, cz + sa * R, -ca * cone * 1.3, 1, -sa * cone * 1.3, c1, .5 + ca * .5, .5 + sa * .5, o.w, o.tr); }
    for (let i = 0; i < n; i++) this.I.push(cen, cen + 2 + i, cen + 1 + i);
    this.cl = anc; return this;
  };
  // ellipsoïde (c0 en bas, c1 en haut) ; o : cel, plan (uv projetés de dessus), demi (moitié haute seulement), bosse, w, tr
  GB.prototype.boule = function (cx, cy, cz, rx, ry, rz, c0, c1, sw, sh, o) {
    o = o || {}; const anc = this.cl; if (o.cel) this.c(o.cel); this.att(cx, cy, cz, 1); const dep = this.n, fin = o.demi ? Math.PI * .5 : Math.PI;
    for (let i = 0; i <= sh; i++) {
      const ph = i / sh * fin, sp = Math.sin(ph), cp = Math.cos(ph);
      for (let j = 0; j <= sw; j++) {
        const th = j / sw * Math.PI * 2, k = 1 + (o.bosse || 0) * Math.sin(th * 5 + ph * 7) * sp, x = sp * Math.cos(th), y = cp, z = sp * Math.sin(th), il = 1 / Math.hypot(x / rx, y / ry, z / rz);
        this.v(cx + x * rx * k, cy + y * ry * k, cz + z * rz * k, x / rx * il, y / ry * il, z / rz * il, c1 ? mixC(c0, c1, o.demi ? cp : cp * .5 + .5) : c0, o.plan ? .5 + x * .46 : j / sw, o.plan ? .5 + z * .46 : i / sh, o.w, o.tr);
      }
    }
    for (let i = 0; i < sh; i++) for (let j = 0; j < sw; j++) { const a = dep + i * (sw + 1) + j, b = a + 1, c = a + sw + 1, d = c + 1; if (i > 0) this.I.push(a, b, c); this.I.push(b, d, c); }
    this.cl = anc; return this;
  };
  const pose = (x, y, z, rx, ry, rz, s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new T.Vector3(s || 1, s || 1, s || 1));
  // teinte proche du blanc pour varier les éléments texturés
  const tt = (r, k) => { k = k === undefined ? 1 : k; return [k * (.9 + .2 * r()), k * (.95 + .1 * r()), k * (.85 + .25 * r())]; };

  // =====================================================================
  //  ARBRES ET ARBUSTES : charpente ramifiée, rameaux en cartes pliées
  // =====================================================================
  function squelette(S, graine) {
    const rng = RNG(graine), br = [], bouts = [], tmp = new T.Vector3(), perp = new T.Vector3(), perp2 = new T.Vector3();
    const sur = (pts, t) => { const f = t * (pts.length - 1), i0 = Math.min(Math.floor(f), pts.length - 2); return { p: pts[i0].clone().lerp(pts[i0 + 1], f - i0), d: pts[i0 + 1].clone().sub(pts[i0]).normalize(), i0 }; };
    function branche(p0, dir, len, r0, niv) {
      const segs = S.segs[niv], pts = [p0.clone()], d = dir.clone(), p = p0.clone(), r1 = r0 * S.effile[niv], k = S.tort[niv];
      for (let i = 1; i <= segs; i++) { d.x += (rng() - .5) * k; d.z += (rng() - .5) * k; d.y += (rng() - .5) * k * .5 + S.leve[niv]; d.normalize(); p.addScaledVector(d, len / segs); pts.push(p.clone()); }
      br.push({ pts, r0, r1, niv, ph: rng() * 6 });
      if (niv === S.niveaux) { S.tT.forEach(t => { const q = sur(pts, t); bouts.push({ p: q.p, d: q.d, k: .8 + .45 * rng() }); }); return; }
      if (niv === S.niveaux - 1 && S.tInt) { const q = sur(pts, S.tInt); bouts.push({ p: q.p, d: q.d, k: .8 + .4 * rng(), int: 1 }); }
      const n = S.enfants[niv], az0 = rng() * 6.283, pro = S.prolonge[niv];
      for (let c = 0; c < n; c++) {
        const der = c === n - 1 && pro;
        const t = der ? 1 : clamp(S.depuis[niv] + (1 - S.depuis[niv]) * (c + rng() * .7) / (n - (pro ? 1 : 0)), 0, 1), q = sur(pts, t), rr = lerp(r0, r1, t);
        tmp.copy(q.d); perp.set(1, 0, 0); if (Math.abs(tmp.x) > .8) perp.set(0, 0, 1); perp.cross(tmp).normalize(); perp2.crossVectors(tmp, perp);
        const ang = der ? S.angle[niv] * .28 * rng() : S.angle[niv] * (.8 + .4 * rng()), az = az0 + c * (S.spirale || 6.283 / Math.max(1, n - (pro ? 1 : 0))) + (rng() - .5) * .7;
        const cd = tmp.clone().multiplyScalar(Math.cos(ang)).addScaledVector(perp, Math.sin(ang) * Math.cos(az)).addScaledVector(perp2, Math.sin(ang) * Math.sin(az));
        if (niv > 0 && cd.y < (S.yMin === undefined ? -.02 : S.yMin)) cd.y = Math.abs(cd.y) * .3 + .04;
        const cone = S.cone && niv === 0 && !der ? 1 - S.cone * (t - S.depuis[0]) / (1 - S.depuis[0]) : 1;
        branche(q.p, cd.normalize(), len * S.kLen[niv] * (.78 + .44 * rng()) * cone * (der && niv === 0 ? (S.kFleche || .8) : 1), Math.min(rr * .92, r0 * S.kRad[niv] * (der ? 1.12 : 1)), niv + 1);
      }
    }
    const nt = S.tiges || 1;
    for (let k = 0; k < nt; k++) {
      const az = k / nt * 6.283 + rng() * .8, ev = nt > 1 ? (S.evase || .4) * (.5 + rng() * .8) : 0, d0 = nt > 1 ? (S.pied || .05) : 0;
      branche(new T.Vector3(Math.cos(az) * d0, -.08 * S.len0, Math.sin(az) * d0), new T.Vector3(Math.sin(ev) * Math.cos(az) + (rng() - .5) * .12, Math.cos(ev), Math.sin(ev) * Math.sin(az) + (rng() - .5) * .12).normalize(), S.len0 * (nt > 1 ? .75 + .5 * rng() : 1), S.r0 * (nt > 1 ? .8 + .4 * rng() : 1), 0);
    }
    // mise à l'échelle : la cime (rameaux compris) atteint la hauteur voulue
    let yMax = 0; bouts.forEach(b => { yMax = Math.max(yMax, b.p.y); });
    const sc = (S.hauteur - S.tCarte * .6) / yMax; let rMax = 0; bouts.forEach(b => { rMax = Math.max(rMax, Math.hypot(b.p.x, b.p.z)); });
    const sx = Math.min(sc, (S.rayon - S.tCarte * .45) / rMax), ech = p => { p.x *= sx; p.y *= sc; p.z *= sx; };
    br.forEach(b => { b.pts.forEach(ech); b.r0 *= sc; b.r1 *= sc; }); bouts.forEach(b => ech(b.p));
    return { br, bouts, graine };
  }
  function arbre(g, S, L, graine) {
    const sq = squelette(S, graine), rng = RNG(graine + 977), bc = S.boisC || [.95, .92, .88], pied = mulC(bc, .62);
    // bois
    g.tr = 0;
    sq.br.forEach(b => {
      if (L && b.niv > (S.nivBois1 === undefined ? 1 : S.nivBois1)) return;
      let pts = b.pts; const n0 = pts.length - 1;
      if (L) pts = b.niv === 0 && n0 > 2 ? [pts[0], pts[Math.round(n0 * .4)], pts[n0]] : [pts[0], pts[n0]];
      const n = pts.length - 1, rad = [];
      for (let i = 0; i <= n; i++) {
        const t = pts === b.pts ? i / n : (i === 0 ? 0 : i === n ? 1 : .4), r = lerp(b.r0, b.r1, t);
        if (b.niv === 0 && !L) { const fl = 1 + S.empat * Math.exp(-t * 5.5), am = .16 * Math.exp(-t * 4); rad.push(a => r * fl * (1 + am * Math.sin(a * 5 + b.ph) + am * .5 * Math.sin(a * 3 + 1))); }
        else rad.push(b.niv === 0 ? r * (1 + S.empat * Math.exp(-t * 5.5)) : r);
      }
      if (g.simp) g.simp.bois.push({ i0: g.n, cotes: S.cotes1[b.niv], rangs: n + 1, niv: b.niv });
      g.tube(pts, rad, (L ? S.cotes1 : S.cotes)[b.niv], b.niv === 0 ? pied : bc, b.niv === 0 ? bc : null, { cel: S.ecorce, uRep: b.niv === 0 ? (S.uRep || 2) : 1, vK: S.vK || .5, w: 0, tr: 0 });
    });
    // feuillage
    const bouts = sq.bouts.filter(b => !(L && b.int)), cen = new T.Vector3(); let R = 0, yMin = 1e9, yMax = -1e9;
    bouts.forEach(t => { cen.add(t.p); yMin = Math.min(yMin, t.p.y); yMax = Math.max(yMax, t.p.y); }); cen.multiplyScalar(1 / bouts.length); cen.y = lerp(yMin, yMax, .35);
    bouts.forEach(t => { R = Math.max(R, t.p.distanceTo(cen)); });
    const dv = new T.Vector3(), out = new T.Vector3(), d = new T.Vector3(), np = new T.Vector3(), wv = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), sn = new T.Vector3(), q = new T.Vector3();
    if (g.simp) Object.assign(g.simp, { t: S.tCarte * (S.k1 || 1.7) * .5, amp: S.amp === undefined ? .09 : S.amp, kc: .82 });
    const bas = S.degage || .04, nC = L ? S.cartes1 : S.cartes, rangs = 1, amp = S.amp === undefined ? .09 : S.amp, fleurs = [];
    g.tr = 1; g.c(S.cel); const nue = 32 * (NUES[S.cel] || 0) + 128 * (MASQUES[S.cel] || 0);
    bouts.forEach(bt => {
      for (let i = 0; i < (bt.int && !L ? Math.ceil(nC * .6) : nC); i++) {
        const u = rng() * 2 - 1, a = rng() * 6.283, s = Math.sqrt(1 - u * u);
        dv.set(s * Math.cos(a), u * .8 + .15, s * Math.sin(a));
        b.copy(bt.p).addScaledVector(dv, S.rT * bt.k * (.15 + .85 * rng()));
        out.copy(b).sub(cen); const dist = out.length() / (R + S.rT); out.normalize();
        d.copy(bt.d).multiplyScalar(.45).addScaledVector(out, .55).addScaledVector(dv, .75); d.y += (S.leveF || 0) - (S.tombe || 0); d.normalize();
        np.copy(out).multiplyScalar(.9); np.y += .25 + (S.plat || 0); np.x += (rng() - .5) * .7; np.y += (rng() - .5) * .4; np.z += (rng() - .5) * .7;
        wv.crossVectors(d, np); if (wv.lengthSq() < 1e-4) wv.set(1, 0, 0); wv.normalize(); n.crossVectors(wv, d).normalize();
        const sz = S.tCarte * (.8 + .45 * rng()) * (L ? (S.k1 || 1.7) : 1), hw = sz * .5 * (S.aspect || 1), chute = sz * (.1 + (S.tombe || 0) * .3);
        sn.copy(out).multiplyScalar(.75).addScaledVector(n, .38); sn.y += .35; sn.normalize();
        const kk = lerp(.3, .92, lisse(.25, .95, dist)) * lerp(.7, 1.04, lisse(yMin - .3, yMax, b.y)), col = [kk * (.88 + .24 * rng()), kk * (.95 + .1 * rng()), kk * (.8 + .25 * rng())], w = amp * (.6 + .8 * rng()), i0 = g.n; g.att(b.x, b.y, b.z, 1);
        for (let rg = 0; rg <= rangs; rg++) {
          const t = rg / rangs; q.copy(b).addScaledVector(d, sz * t).addScaledVector(n, -sz * .1 * Math.sin(t * Math.PI)); q.y -= chute * t * t; if (q.y < bas) q.y = bas + (q.y - bas) * .15;
          const c = rg === 0 ? mulC(col, .8) : col;
          for (let sg = -1; sg <= 1; sg += 2) { g.bits = nue + 8 * ((sg + 1) / 2 + 2 * rg); g.v(q.x + wv.x * hw * sg, q.y + wv.y * hw * sg, q.z + wv.z * hw * sg, sn.x, sn.y, sn.z, c, (sg + 1) * .5, t, w * (.2 + .8 * t), 2); }
        }
        g.bits = 0;
        for (let rg = 0; rg < rangs; rg++) { const o = i0 + rg * 2; g.I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        if (g.simp) g.simp.cartes.push({ v: [i0, i0 + 1, i0 + 2, i0 + 3], p: dist });
      }
      if (S.fleur && !bt.int) { out.copy(bt.p).sub(cen).normalize(); if (out.y > S.fleur.seuil && rng() < S.fleur.p) fleurs.push({ p: bt.p.clone(), o: out.clone() }); }
    });
    // corymbes posés sur le dessus du feuillage (sureau)
    if (S.fleur) fleurs.forEach((f, i) => {
      if (L && i % 2) return;
      const rr = S.fleur.r * (.8 + .4 * rng()) * (L ? 1.3 : 1), p = f.p.clone().addScaledVector(f.o, S.rT * (L ? 1.25 : .9)); p.y += S.rT * .3;
      g.pousse(pose(p.x, p.y, p.z, f.o.z * .7, 0, -f.o.x * .7));
      if (g.simp) g.simp.fleurs.push({ i0: g.n, n: 6 });
      g.disque(0, 0, 0, rr, L ? 4 : 7, -.16, { cel: S.fleur.cel, c0: [1.1, 1.08, 1], c1: [1, 1, .95], w: amp * .6, tr: .5 });
      g.retire();
    });
    g.c('blanc');
  }
  // rameau nu qui remplace le rameau feuillé après la chute (cellule de RAMILLES), et ce qui est peint dans l'image des feuilles et n'est pas toujours de saison
  const NUES = { saule: 1, prunellier: 2 }, MASQUES = { aubepine: 1, prunellier: 2, myrtille: 2 };
  const ARBRES = {
    chene: { cel: 'chene', rayon: 1.5, degage: .8, ecorce: 'ecChene', hauteur: 3.0, len0: 1.9, r0: .36, segs: [5, 5, 4, 2], effile: [.74, .5, .5, .4], tort: [.07, .28, .36, .45], leve: [0, .16, .1, .06], cotes: [10, 7, 5, 3], cotes1: [6, 4, 3], vK: .45,
      empat: .75, niveaux: 3, enfants: [5, 3, 3], depuis: [.62, .35, .3], angle: [1.1, .85, .8], kLen: [1.05, .62, .62], kRad: [.52, .55, .5], prolonge: [true, true, true], tT: [.5, 1], tInt: .7, rT: .28, cartes: 7, cartes1: 3, tCarte: .46, k1: 1.7 },
    hetre: { cel: 'hetre', rayon: 1.3, degage: .9, ecorce: 'ecHetre', boisC: [1.05, 1.05, 1.05], hauteur: 3.4, len0: 2.4, r0: .27, segs: [6, 5, 4, 2], effile: [.7, .5, .5, .4], tort: [.04, .2, .3, .4], leve: [0, .16, .08, .04], cotes: [10, 7, 5, 3], cotes1: [6, 4, 3], vK: .5,
      empat: .55, niveaux: 3, enfants: [5, 3, 3], depuis: [.5, .3, .3], angle: [1.0, .8, .85], kLen: [.95, .62, .6], kRad: [.5, .55, .5], prolonge: [true, true, true], tT: [.5, 1], tInt: .7, rT: .28, cartes: 7, cartes1: 3, tCarte: .48, k1: 1.7, plat: .7 },
    saule: { cel: 'saule', rayon: 1.45, ecorce: 'ecSaule', hauteur: 2.7, degage: .75, len0: 1.9, r0: .3, segs: [4, 5, 4, 2], effile: [.74, .5, .5, .4], tort: [.1, .3, .36, .45], leve: [0, .16, .08, .0], cotes: [10, 7, 5, 3], cotes1: [6, 4, 3], vK: .45,
      empat: .7, niveaux: 3, enfants: [5, 3, 3], depuis: [.7, .35, .3], angle: [1.0, .8, .8], kLen: [1.0, .66, .66], kRad: [.52, .55, .5], prolonge: [true, true, true], tT: [.5, 1], tInt: .7, rT: .3, cartes: 7, cartes1: 3, tCarte: .6, k1: 1.5, tombe: .6, aspect: .8, amp: .13 },
    aulne: { cel: 'aulne', rayon: .74, degage: .7, ecorce: 'ecSombre', boisC: [.85, .82, .8], hauteur: 3.2, len0: 3.0, r0: .13, segs: [8, 4, 2], effile: [.22, .45, .4], tort: [.04, .25, .4], leve: [0, .06, .03], cotes: [9, 5, 3], cotes1: [5, 3, 3], vK: .8,
      empat: .45, niveaux: 2, enfants: [13, 3], depuis: [.36, .3], angle: [1.2, .8], kLen: [.36, .6], kRad: [.38, .5], prolonge: [true, true], spirale: 2.4, cone: .85, kFleche: .4, tT: [.4, .75, 1], tInt: .5, rT: .22, cartes: 6, cartes1: 2, tCarte: .4, k1: 1.6 },
    peuplier: { cel: 'peuplier', rayon: .85, degage: .9, ecorce: 'ecSaule', boisC: [.9, .9, .86], hauteur: 4.4, len0: 3.7, r0: .17, segs: [8, 4, 2], effile: [.2, .45, .4], tort: [.05, .2, .35], leve: [0, .2, .1], cotes: [9, 5, 3], cotes1: [5, 3, 3], vK: .5,
      empat: .5, niveaux: 2, enfants: [14, 3], depuis: [.27, .3], angle: [.72, .55], kLen: [.36, .6], kRad: [.4, .5], prolonge: [true, true], spirale: 2.4, cone: .5, kFleche: .45, tT: [.4, .75, 1], tInt: .5, rT: .26, cartes: 6, cartes1: 2, tCarte: .46, k1: 1.6, leveF: .25 },
    aubepine: { cel: 'aubepine', rayon: 0.8, ecorce: 'ecNoisetier', boisC: [.85, .8, .8], hauteur: 1.35, len0: .5, r0: .075, segs: [3, 4, 2], effile: [.82, .55, .45], tort: [.16, .36, .5], leve: [0, .09, .03], cotes: [7, 5, 3], cotes1: [4, 3, 3], vK: 1.6, uRep: 1,
      empat: .4, niveaux: 2, enfants: [5, 4], depuis: [.4, .3], angle: [.85, .85], kLen: [1.5, .7], kRad: [.64, .6], prolonge: [true, true], tT: [.35, .7, 1], rT: .17, cartes: 4, cartes1: 1, tCarte: .34, k1: 1.7 },
    noisetier: { cel: 'noisetier', rayon: 0.85, ecorce: 'ecNoisetier', boisC: [1, .97, .92], hauteur: 1.5, tiges: 5, evase: .5, pied: .06, len0: 1.0, r0: .05, segs: [4, 2], effile: [.5, .4], tort: [.14, .4], leve: [.02, .03], cotes: [5, 3], cotes1: [3, 3], nivBois1: 0, vK: 2.4, uRep: 1,
      empat: .2, niveaux: 1, enfants: [4], depuis: [.4], angle: [.75], kLen: [.5], kRad: [.6], prolonge: [true], tT: [.35, .7, 1], rT: .19, cartes: 4, cartes1: 1, tCarte: .4, k1: 1.6 },
    sureau: { cel: 'sureau', rayon: 0.85, ecorce: 'ecSureau', boisC: [1, 1, .96], hauteur: 1.45, tiges: 3, evase: .5, pied: .07, len0: .7, r0: .06, segs: [4, 3, 2], effile: [.7, .5, .4], tort: [.2, .4, .5], leve: [.02, .06, .02], cotes: [6, 4, 3], cotes1: [4, 3, 3], nivBois1: 1, vK: 2, uRep: 1,
      empat: .25, niveaux: 2, enfants: [3, 2], depuis: [.5, .4], angle: [.8, .8], kLen: [.8, .7], kRad: [.6, .55], prolonge: [true, true], tT: [.5, 1], tInt: .6, rT: .2, cartes: 4, cartes1: 2, tCarte: .46, k1: 1.5, fleur: { cel: 'ombelle', seuil: .05, p: .95, r: .18 } },
    prunellier: { cel: 'prunellier', rayon: 0.8, ecorce: 'ecSombre', boisC: [.7, .67, .67], hauteur: 1.2, tiges: 3, evase: .55, pied: .08, len0: .5, r0: .045, segs: [3, 3, 1], effile: [.7, .5, .4], tort: [.3, .55, .7], leve: [.02, .04, 0], cotes: [5, 4, 3], cotes1: [3, 3, 3], nivBois1: 1, vK: 2.4, uRep: 1,
      empat: .2, niveaux: 2, enfants: [3, 3], depuis: [.35, .3], angle: [.9, .95], kLen: [.95, .7], kRad: [.62, .6], prolonge: [true, false], tT: [.5, 1], tInt: .6, rT: .15, cartes: 4, cartes1: 1, tCarte: .3, k1: 1.7 },
    myrtille: { cel: 'myrtille', rayon: 0.4, ecorce: 'blanc', boisC: C('#587f36'), hauteur: .56, tiges: 6, evase: .6, pied: .04, len0: .3, r0: .012, segs: [3, 2], effile: [.6, .4], tort: [.3, .5], leve: [.03, .03], cotes: [4, 3], cotes1: [3, 3], nivBois1: -1, vK: 1,
      empat: 0, niveaux: 1, enfants: [3], depuis: [.4], angle: [.8], kLen: [.62], kRad: [.7], prolonge: [true], tT: [.5, 1], rT: .07, cartes: 3, cartes1: 1, tCarte: .19, k1: 1.5, amp: .04 }
  };
  // sapin pectiné : fût droit, verticilles de branches étalées en cartes à double pente, cime en « nid de cigogne », cônes dressés
  function sapin(g, L, r) {
    const H = 2.8, R0 = .95, y0 = .4, pts = [], nS = L ? 2 : 6;
    for (let i = 0; i <= nS; i++) pts.push(new T.Vector3(Math.sin(i * 1.7) * .012, lerp(-.1, H * .965, i / nS), Math.cos(i * 2.3) * .012));
    if (g.simp) g.simp.bois.push({ i0: g.n, cotes: 4, rangs: 3, niv: 0 });
    g.tr = 0; g.tube(pts, t => lerp(.105, .012, Math.pow(t, .8)) * (1 + .5 * Math.exp(-t * 14)), L ? 4 : 7, [.68, .68, .66], [1.0, 1.0, .97], { cel: 'ecSapin', uRep: 1, vK: .8, w: 0, tr: 0 });
    g.tr = .8; g.pk = 3;
    function branche(y, a, len, th, sombre) {
      const ca = Math.cos(a), sa = Math.sin(a), hw = len * (L ? .46 : .33), chute = lerp(.24, -.16, th), rangs = L ? 1 : 3, i0 = g.n, nc = 3, tn = tt(r, 1);
      for (let i = 0; i <= rangs; i++) {
        const t = i / rangs, d = .03 + len * t, yy = y - len * chute * Math.sin(t * 2.2) * .9 + len * .1 * t * t, k = lerp(.6, 1.08, t) * sombre * lerp(.82, 1.08, th);
        for (let j = 0; j < nc; j++) {
          const s = j - 1, toit = s === 0 ? hw * .3 : 0;
          g.v(ca * d - sa * s * hw, yy + toit, sa * d + ca * s * hw, ca * .5 - sa * s * .35, .85, sa * .5 + ca * s * .35, mulC(tn, k * (s === 0 ? 1.06 : .96)), (s + 1) * .5, t, .05 * t * t, .8);
        }
      }
      for (let i = 0; i < rangs; i++) for (let j = 0; j < nc - 1; j++) { const q = i0 + i * nc + j; g.I.push(q, q + 1, q + nc, q + 1, q + nc + 1, q + nc); }
      if (g.simp) g.simp.cartes.push({ v: [i0, i0 + 2, i0 + 3, i0 + 5], mil: [i0 + 1, i0 + 4], p: .6 });
      if (L || sombre < 1) return;
      // quille : demi-rameau pendant sous l'axe, pour que la branche garde de l'épaisseur vue de côté
      const k0 = g.n;
      for (let i = 0; i <= 2; i++) {
        const t = i / 2, d = .03 + len * t, yy = y - len * chute * Math.sin(t * 2.2) * .9 + len * .1 * t * t + hw * .2, k = lerp(.5, .9, t) * lerp(.82, 1.08, th);
        g.v(ca * d, yy, sa * d, ca * .6 - sa * .3, .6, sa * .6 + ca * .3, mulC(tn, k), .5, t, .05 * t * t, .8);
        g.v(ca * d, yy - hw * .62, sa * d, ca * .6 - sa * .3, .45, sa * .6 + ca * .3, mulC(tn, k * .8), .04, t, .05 * t * t, .8);
      }
      for (let i = 0; i < 2; i++) { const q = k0 + i * 2; g.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    if (g.simp) g.simp.etages = (nb, kk, niveau) => { // un verticille par étage : une carte carrée, son centre relevé
      const out = []; for (let v = 0; v < nb; v++) {
        const th = nb > 1 ? v / (nb - 1) : 0, y = lerp(y0, H * .93, Math.pow(th, .88)), len = (R0 * Math.pow(1 - th, .72) * .96 + .13) * 1.0 * kk, chute = lerp(.24, -.16, th), a0 = v * 1.3, tn = tt(r, 1), P = [], N = [], col = [], uv = [];
        const bord = y - len * chute * 1.15, k = lerp(.82, 1.08, th);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(e => { const x = (e[0] * Math.cos(a0) - e[1] * Math.sin(a0)) * len, z = (e[0] * Math.sin(a0) + e[1] * Math.cos(a0)) * len, l = Math.hypot(x, z); P.push([x, bord, z]); N.push([x / l * .55, .83, z / l * .55]); col.push(mulC(tn, 1.12 * k)); uv.push([e[0] * .5 + .5, e[1] * .5 + .5]); });
        if (niveau !== 3) { P.push([0, y + len * .1, 0]); N.push([0, 1, 0]); col.push(mulC(tn, .5 * k)); uv.push([.5, .5]); }
        out.push({ c: [0, y, 0], P, N, col, uv, I: niveau === 3 ? [0, 2, 1, 0, 3, 2] : [1, 0, 4, 2, 1, 4, 3, 2, 4, 0, 3, 4] /* face vers le haut : en qualité 0, l'éclairage dépend du sens */, tr: .8, w: .03 });
      } return out;
    };
    g.c('sapin');
    const nV = L ? 12 : 14;
    for (let v = 0; v < nV; v++) {
      const th = v / (nV - 1), y = lerp(y0, H * .93, Math.pow(th, .88)), len = R0 * Math.pow(1 - th, .72) * .96 + .13, n = L ? 7 : Math.round(lerp(9, 6, th));
      for (let j = 0; j < n; j++) branche(y + (r() - .5) * .05, v * 1.3 + j / n * 6.283 + (r() - .5) * .3, len * (.82 + .3 * r()), th, 1);
      if (!L && v < nV - 1) for (let j = 0; j < 5; j++) branche(y + (H * .93 - y0) / nV * .5 + (r() - .5) * .06, v * 2.1 + j / 5 * 6.283 + r(), len * (.5 + .2 * r()), th, .72);
    }
    for (let j = 0; j < 4; j++) { const a = j * 1.571 + .4; g.ruban(0, H * .93, 0, a, .9, .2, .13, .5, gris(.85), gris(1.1), { cel: 'sapin', segs: 1, haut: 1, w: .04 }); }
    if (!L) for (let j = 0; j < 5; j++) { const a = j * 1.257 + r(), d = .16 + r() * .14; g.croix(Math.cos(a) * d, H * (.8 + r() * .07), Math.sin(a) * d, .075, .17, 2, { cel: 'sapinCone', c0: gris(.8), c1: gris(1.1), rot: a, w: .01, tr: 0 }); }
    g.pk = null; g.c('blanc');
  }

  // ---------- niveaux très lointains des ligneux ----------
  // Le modèle lointain d'un arbre compte jusqu'à 600 triangles. Au-delà d'une vingtaine d'unités, une quinzaine de grandes cartes suffit : chacune
  // porte une houppe entière (voir peindreHouppe) et remplace le groupe de rameaux qui l'entoure, avec la couleur et les normales de ces rameaux.
  // [cartes, agrandissement] du niveau 2, puis du niveau 3 (ombres seules)
  const REDUIT = {
    chene: [20, 1.02, 5, 1.1], hetre: [20, 1.02, 5, 1.1], saule: [20, 1.06, 5, 1.1], aulne: [16, 1.08, 5, 1.1], peuplier: [16, 1.08, 5, 1.1],
    aubepine: [12, 1.02, 4, 1.1], noisetier: [12, 1.02, 4, 1.1], sureau: [11, 1.02, 4, 1.1], prunellier: [12, 1.02, 4, 1.1], myrtille: [5, 1, 3, 1.1], sapin: [13, 1, 6, 1.1]
  };
  const reductible = id => !!REDUIT[id];
  // Houppes : les cartes du niveau lointain sont réparties en groupes, de proche en proche ; une grande carte par groupe.
  function houppes(g, id, niveau) {
    const R = REDUIT[id], nb = R[niveau === 3 ? 2 : 0], kk = R[niveau === 3 ? 3 : 1], S = g.simp, C = S.cartes, out = [];
    if (S.etages) return S.etages(nb, kk, niveau);
    const rng = RNG(hache(id) + 5), moy = (T_, i, n) => { const q = [0, 0, 0]; C[i].v.forEach(j => { for (let a = 0; a < n; a++) q[a] += T_[j * 3 + a] / 4; }); return q; };
    const cen = C.map((c, i) => moy(g.P, i, 3)), col = C.map((c, i) => moy(g.C, i, 3)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    // milieu et rayon de la couronne
    const mil = [0, 0, 0]; let y0 = 1e9, y1 = -1e9; cen.forEach(c => { mil[0] += c[0] / cen.length; mil[2] += c[2] / cen.length; y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }); mil[1] = lerp(y0, y1, .4);
    const d = C.map(() => 1e9), G = []; let k = 0; cen.forEach((c, i) => { if (c[1] > cen[k][1]) k = i; });
    while (G.length < Math.min(nb, C.length)) { G.push(cen[k].slice()); let m = -1; const a = cen[k]; cen.forEach((c, i) => { d[i] = Math.min(d[i], dist(c, a)); const w = d[i] * (.5 + C[i].p); if (w > m) { m = w; k = i; } }); }
    let gr; for (let t = 0; t < 3; t++) { // chaque rameau rejoint la houppe la plus proche, chaque houppe se recentre
      gr = G.map(() => []); cen.forEach((c, i) => { let b = 0; G.forEach((q, j) => { if (dist(c, q) < dist(c, G[b])) b = j; }); gr[b].push(i); });
      G.forEach((q, j) => { if (gr[j].length) for (let a = 0; a < 3; a++) q[a] = gr[j].reduce((x, i) => x + cen[i][a], 0) / gr[j].length; });
    }
    const n = new T.Vector3();
    G.forEach((q, j) => {
      if (!gr[j].length) return; let r2 = 0, c = [0, 0, 0]; const cl = gr[j].slice().sort((a, b) => C[b].p - C[a].p).slice(0, Math.max(1, Math.ceil(gr[j].length * .7))); // couleur : surtout celle des rameaux du dehors
      gr[j].forEach(i => { r2 += dist(cen[i], q) ** 2 / gr[j].length; }); cl.forEach(i => { for (let a = 0; a < 3; a++) c[a] += col[i][a] / cl.length; });
      { const k = Math.max(1, .45 / Math.max(.05, c[1])); c = c.map(x => x * k); } // jamais de houppe noire au pied d'un arbre
      const t = (Math.sqrt(r2) * 1.25 + S.t * .62) * kk; // demi-côté
      n.set(q[0] - mil[0], q[1] - mil[1], q[2] - mil[2]); if (n.lengthSq() < 1e-4) n.set(0, 1, 0); n.normalize();
      const N = [n.x + (rng() - .5) * .3, n.y + .38, n.z + (rng() - .5) * .3], il = 1 / Math.hypot(N[0], N[1], N[2]);
      const an = rng() * 6.283, ca = Math.cos(an) * t, sa = Math.sin(an) * t, nu = (.84 + .32 * rng()) * lerp(.58, 1.1, lisse(y0, y1, q[1]));
      c = c.map((x, a) => x * nu * (a === 1 ? 1 : a ? 1 + .14 * rng() : .84 + .14 * rng())); // un peu moins de rouge : une grande carte de face reçoit plus de soleil doré
      // la carte fait face à la caméra (FONTE) : ses quatre sommets sont en son centre, face[] donne leur écart à l'écran
      out.push({ c: q, P: [q, q, q, q], face: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(e => [e[0] * ca - e[1] * sa, e[0] * sa + e[1] * ca]), N: [0, 1, 2, 3].map(() => N.map(x => x * il)), col: [0, 1, 2, 3].map(() => c.map(x => x * S.kc)), uv: [[0, 0], [1, 0], [0, 1], [1, 1]], I: [0, 1, 2, 1, 3, 2], tr: 2, w: S.amp });
    });
    return out;
  }
  // Ajoute les houppes à un constructeur. plie : repliées en leur centre (niveau lointain). vers[] reçoit le chemin de chaque sommet : voir FONTE.
  function poserHouppes(g, L, cel, vers, plie, essence) {
    g.c(cel); const nue = 32 * (NUES[essence] || 0) + 128 * (MASQUES[essence] || 0); g.pk = essence === 'sapin' ? 3 : 1;
    L.forEach(h => {
      const i0 = g.n; g.pv = h.c; h.P.forEach((p, i) => { const q = plie ? h.c : p; g.bits = essence === 'sapin' ? 0 : nue + 8 * i; g.v(q[0], q[1], q[2], h.N[i][0], h.N[i][1], h.N[i][2], h.col[i], h.uv[i][0], h.uv[i][1], h.w, h.tr); vers.push(h.face ? [h.face[i][0], h.face[i][1], 0, plie ? 2 : 3] : [p[0] - q[0], p[1] - q[1], p[2] - q[2], 0]); });
      h.I.forEach(i => g.I.push(i0 + i));
    });
    g.pk = null; g.bits = 0; g.c('blanc');
  }
  const enTrop = L => Math.floor(L.length * .4); // houppes que la qualité basse ne dessine pas
  // bois du niveau réduit : un fût à trois faces pour un arbre, un ruban par tige pour un buisson
  function boisReduit(g, niveau) {
    const B = g.simp.bois.filter(b => b.niv === 0), I = [], f = B.length > 1 || niveau === 3 ? 1 : 3;
    B.slice(0, 3).forEach(b => {
      const h = b.i0 + (b.rangs - 1) * (b.cotes + 1);
      for (let j = 0; j < f; j++) { const u = f === 1 ? 0 : Math.round(j * b.cotes / 3), w = f === 1 ? Math.floor(b.cotes / 2) : Math.round((j + 1) * b.cotes / 3); I.push(b.i0 + u, b.i0 + w, h + u, b.i0 + w, h + w, h + u); }
    });
    return I;
  }

  // =====================================================================
  //  ESPÈCES : gen(g, L, r) construit un individu (L = 0 proche, 1 lointain)
  // =====================================================================
  const ESP = {};
  function esp(id, type, atlas, hauteur, emprise, rayonClic, gen) { ESP[id] = { type, atlas, hauteur, emprise, rayonClic, gen, graine: hache(id) % 100000 }; }
  const dome = (x, z, R, h) => h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (R * R)));

  // ---------- friche ----------
  esp('polytric', 'herbe', 'h', .2, .27, .3, (g, L, r) => { // tapis de brins étoilés, capsules sur soies orangées
    g.ws = 0; g.tr = .4;
    g.boule(0, 0, 0, .25, .085, .23, gris(.5), gris(.9), L ? 7 : 11, L ? 2 : 3, { cel: 'mousseTapis', plan: 1, demi: 1, bosse: .07 });
    if (!L) { g.boule(.17, 0, .08, .12, .06, .11, gris(.5), gris(.88), 6, 2, { cel: 'mousseTapis', plan: 1, demi: 1 }); g.boule(-.14, 0, -.1, .13, .065, .12, gris(.5), gris(.88), 6, 2, { cel: 'mousseTapis', plan: 1, demi: 1 }); }
    for (let i = 0; i < (L ? 3 : 16); i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .2, x = Math.cos(a) * d, z = Math.sin(a) * d * .9; g.croix(x, dome(x, z, .25, .085) - .012, z, .085, .07, L ? 1 : 2, { cel: 'mousseBrin', c0: gris(.6), c1: tt(r, .95), rot: r() * 3 }); }
    for (let i = 0; i < (L ? 2 : 7); i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .17, x = Math.cos(a) * d, z = Math.sin(a) * d; g.croix(x, dome(x, z, .25, .085) - .01, z, .032, .1 + r() * .05, L ? 1 : 2, { cel: 'capsule', rot: r() * 3, dx: (r() - .5) * .03, dz: (r() - .5) * .03, w: .012, c0: gris(1.1) }); }
  });
  esp('trefle', 'herbe', 'h', .17, .2, .26, (g, L, r) => { // feuilles à trois folioles marquées d'un chevron, têtes blanches
    const v0 = C('#2f6622'), v1 = C('#4a8630');
    for (let i = 0; i < (L ? 7 : 22); i++) {
      const a = i * 2.4 + r(), d = Math.sqrt((i + .5) / (L ? 7 : 22)) * .18, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .045 + r() * .06, s = (L ? .062 : .046) * (.85 + r() * .3);
      if (!L) { g.hp = false; g.trait([x * .5, 0, z * .5], [x, h, z], .005, v0, v1); g.hp = true; } // pétiole, et non hampe
      g.pousse(pose(x, h, z, (r() - .5) * .5, r() * 6.28, (r() - .5) * .5)); g.carte([0, 0, -s], [s, 0, 0], [0, 0, 2 * s], { cel: 'trefleFeuille', n: [0, 1, 0], c0: tt(r, .95) }); g.retire();
    }
    for (let i = 0; i < (L ? 1 : 3); i++) {
      const a = r() * 6.28, d = r() * .12, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .12 + r() * .04;
      if (L) g.trait([x * .5, 0, z * .5], [x, h, z], .006, v1, v1); else g.tige([x * .5, 0, z * .5], [x, h, z], .0035, .003, v1, v1);
      g.tete(x, h + .014, z, .05, 'trefleFleur', gris(1.05), r() * 3);
    }
  });
  esp('pissenlit', 'herbe', 'h', .34, .22, .28, (g, L, r) => { // rosette de feuilles roncinées, capitules jaunes, boule d'aigrettes
    const ti = C('#9aa860'), v0 = C('#3d6f28');
    for (let i = 0; i < (L ? 4 : 9); i++) g.ruban(0, .004, 0, i * (L ? 1.57 : .7) + r() * .3, .22 + r() * .3, .17 + r() * .07, .06, .5, tt(r, .85), tt(r, 1.1), { cel: 'pissFeuille', segs: L ? 1 : 2, haut: .6 });
    [[.04, .24, .02, .3, 0], [-.05, .3, -.04, -.25, 2]].forEach(s => {
      if (L) g.trait([0, 0, 0], [s[0], s[1], s[2]], .009, ti, ti); else g.tige([0, 0, 0], [s[0], s[1], s[2]], .005, .0042, ti, ti, [s[0] * .2, s[1] * .6, s[2] * .2]);
      g.pousse(pose(s[0], s[1], s[2], s[3], s[4], 0)); g.debut(2);
      if (!L) g.disque(0, -.026, 0, .017, 5, 1.2, { c0: v0, c1: C('#5d8f38') });
      g.disque(0, 0, 0, .046, L ? 5 : 8, -.1, { cel: 'pissFleur', c0: [1, .93, .8], c1: [.98, .92, .8], tr: .5 });
      g.fin(); g.retire();
    });
    if (L) g.trait([0, 0, 0], [.06, .3, -.07], .008, ti, ti); else g.tige([0, 0, 0], [.06, .3, -.07], .005, .004, ti, ti, [0, .2, -.01]);
    g.tete(.06, .3, -.07, .085, 'aigrette', gris(1.15), .4);
  });
  esp('ortie', 'herbe', 'h', .66, .2, .3, (g, L, r) => { // tiges dressées, feuilles opposées décussées en cœur, dentées, grappes pendantes
    const t0 = C('#4a5f2c'), v1 = C('#3f7228');
    for (let s = 0; s < (L ? 2 : 3); s++) {
      const a = r() * 6.28, d = .03 + r() * .09, bx = Math.cos(a) * d, bz = Math.sin(a) * d, H = .48 + r() * .16, lx = (r() - .5) * .12, lz = (r() - .5) * .12;
      if (L) g.trait([bx, 0, bz], [bx + lx, H, bz + lz], .012, t0, v1); else g.tige([bx, 0, bz], [bx + lx, H, bz + lz], .006, .0035, t0, v1, [bx + lx * .3, H * .5, bz + lz * .3], { segs: 2 });
      const nn = L ? 3 : 5;
      for (let k = 1; k <= nn; k++) {
        const t = k / nn, y = t * H * .97, x = bx + lx * t, z = bz + lz * t, sz = lerp(.19, .075, t) * (k === 1 ? .8 : 1) * (L ? 1.25 : 1), rot = a + (k % 2) * 1.5708;
        for (let q = 0; q < 2; q++) {
          g.ruban(x, y, z, rot + q * 3.1416, .25, sz, sz * .62, .9, tt(r, .85), tt(r, 1.05), { cel: 'ortieFeuille', segs: L ? 1 : 2, haut: .5 });
          if (!L && t > .5 && t < 1) g.ruban(x, y, z, rot + q * 3.1416 + .6, -.5, .06, .03, .7, gris(1), gris(1), { cel: 'ortieChaton', segs: 1, haut: .8 });
        }
      }
    }
  });
  // ---------- prairie ----------
  esp('dactyle', 'herbe', 'h', .72, .28, .3, (g, L, r) => { // touffe dense de longues feuilles arquées, panicules en glomérules d'un seul côté
    const v0 = C('#4a7428'), v1 = C('#86a446'), pa = C('#b4b072');
    for (let i = 0; i < (L ? 5 : 10); i++) g.ruban((r() - .5) * .07, 0, (r() - .5) * .07, r() * 6.28, 1.25 + r() * .25, .34 + r() * .2, L ? .03 : .02, .9 + r() * .8, v0, v1, { segs: L ? 1 : 3, base: 1, forme: .2, haut: .9 });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r(), H = .5 + r() * .18, tx = Math.cos(a) * .09, tz = Math.sin(a) * .09;
      if (L) g.trait([tx * .2, 0, tz * .2], [tx, H, tz], .009, v1, pa); else g.tige([tx * .2, 0, tz * .2], [tx, H, tz], .0042, .003, v1, pa, [tx * .3, H * .5, tz * .3], { segs: 2 });
      g.croix(tx, H - .02, tz, .085, .17, L ? 1 : 2, { cel: 'dactyleEpi', rot: a, dx: tx * .25, dz: tz * .25, c0: gris(1.05), c1: tt(r, 1.15) });
    }
  });
  esp('luzerne', 'herbe', 'h', .46, .2, .28, (g, L, r) => { // tiges dressées ramifiées, feuilles à trois folioles étroites, grappes violettes
    const v0 = C('#3f6a2c'), v1 = C('#5f8f3c');
    for (let s = 0; s < (L ? 3 : 5); s++) {
      const a = s * 1.3 + r() * .6, d = .14 * (.5 + r() * .6), H = .3 + r() * .13, tx = Math.cos(a) * d, tz = Math.sin(a) * d;
      if (L) g.trait([tx * .15, 0, tz * .15], [tx, H, tz], .01, v0, v1); else g.tige([tx * .15, 0, tz * .15], [tx, H, tz], .0045, .003, v0, v1, [tx * .3, H * .55, tz * .3], { segs: 2 });
      for (let k = 0; k < (L ? 2 : 4); k++) { const t = .25 + k * (L ? .36 : .2), q = t * t * .7 + t * .3; g.ruban(tx * q, H * t, tz * q, a + k * 2.4 + r(), .55, L ? .09 : .07, L ? .09 : .07, .5, tt(r, .9), tt(r, 1.08), { cel: 'luzFeuille', segs: 1, haut: .7 }); }
      g.tete(tx, H + .022, tz, L ? .075 : .062, 'luzFleur', tt(r, .92), a);
      if (!L && s < 2) { g.tige([tx * .6, H * .6, tz * .6], [tx * .6 + Math.cos(a + 1.5) * .05, H * .82, tz * .6 + Math.sin(a + 1.5) * .05], .003, .0025, v1, v1); g.tete(tx * .6 + Math.cos(a + 1.5) * .05, H * .82 + .02, tz * .6 + Math.sin(a + 1.5) * .05, .052, 'luzFleur', tt(r, .9), a + 1); }
    }
  });
  esp('sauge', 'herbe', 'h', .5, .2, .28, (g, L, r) => { // rosette de feuilles gaufrées, épis de verticilles bleu-violet
    const v0 = C('#3f6a2c'), ca = C('#4a3a52');
    for (let i = 0; i < (L ? 3 : 7); i++) g.ruban(0, .004, 0, i * (L ? 2.1 : .9) + r() * .3, .22 + r() * .25, .15 + r() * .04, .075, .45, tt(r, .85), tt(r, 1.08), { cel: 'saugeFeuille', segs: L ? 1 : 2, haut: .6 });
    [[.03, .5, 0], [-.07, .41, .06], [.06, .37, -.08]].forEach((s, q) => {
      const b = [s[0] * .5, s[1] * .52, s[2] * .5];
      if (L) g.trait([0, 0, 0], b, .01, v0, ca); else { g.tige([0, 0, 0], b, .0055, .0045, v0, ca); for (let k = 0; k < 2; k++) g.ruban(b[0] * .6, b[1] * .6, b[2] * .6, q * 2 + k * 3.14, .3, .07, .035, .5, gris(.9), gris(1.05), { cel: 'saugeFeuille', segs: 1, haut: .6 }); }
      g.croix(b[0], b[1], b[2], .085, s[1] * .5, L ? 2 : 3, { cel: 'saugeEpi', rot: q, dx: s[0] * .5, dz: s[2] * .5, c0: gris(1.05), c1: tt(r, 1.2) });
    });
  });
  esp('marguerite', 'herbe', 'h', .44, .16, .26, (g, L, r) => { // capitules blancs à cœur jaune d'or sur tiges fines
    const v0 = C('#44752c'), v1 = C('#679a3e');
    for (let i = 0; i < (L ? 2 : 6); i++) g.ruban(0, 0, 0, i * (L ? 3 : 1.05) + r(), .5 + r() * .3, .09 + r() * .03, .034, .5, tt(r, .85), tt(r, 1.05), { cel: 'margFeuille', segs: L ? 1 : 2, haut: .6 });
    [[.04, .38, .02, .32, .3], [-.06, .31, .04, -.3, 2.2], [.02, .43, -.06, .25, 4.1]].forEach(s => {
      if (L) g.trait([0, 0, 0], [s[0], s[1], s[2]], .008, v0, v1);
      else { g.tige([0, 0, 0], [s[0], s[1], s[2]], .0045, .0035, v0, v1, [s[0] * .1, s[1] * .55, s[2] * .1]); for (let k = 1; k < 3; k++) g.ruban(s[0] * k * .25, s[1] * k * .28, s[2] * k * .25, k * 2.4 + s[4], .7, .055, .018, .5, gris(.9), gris(1.05), { cel: 'margFeuille', segs: 1, haut: .6 }); }
      g.pousse(pose(s[0], s[1], s[2], s[3], s[4], 0)); g.debut(2);
      if (!L) g.disque(0, -.024, 0, .016, 5, 1.1, { c0: v0, c1: v1 });
      g.disque(0, 0, 0, .05, L ? 5 : 8, -.07, { cel: 'margFleur', c0: [1.12, 1.1, 1.02], c1: [1.12, 1.12, 1.1] });
      g.fin(); g.retire();
    });
  });
  esp('coquelicot', 'herbe', 'h', .5, .17, .26, (g, L, r) => { // quatre pétales écarlates froissés à onglet noir, bouton penché
    const v0 = C('#4a7230'), v1 = C('#75994a');
    for (let i = 0; i < (L ? 2 : 5); i++) g.ruban(0, 0, 0, i * (L ? 3 : 1.26) + r(), .55, .13, .06, .6, tt(r, .85), tt(r, 1.05), { cel: 'coqFeuille', segs: L ? 1 : 2, haut: .6 });
    [[.03, .47, .04, .3, .6, 1], [-.07, .38, -.03, -.5, 3.4, .85]].forEach(s => {
      if (L) g.trait([0, 0, 0], [s[0], s[1], s[2]], .008, v0, v1); else g.tige([0, 0, 0], [s[0], s[1], s[2]], .0045, .0034, v0, v1, [s[0] * -.4, s[1] * .55, s[2] * -.4]);
      g.pousse(pose(s[0], s[1], s[2], s[3], s[4], 0, s[5])); g.debut(2);
      for (let p = 0; p < 4; p++) { const big = p % 2 === 0; g.ruban(0, 0, 0, p * 1.5708 + .2, big ? .45 : .72, big ? .1 : .085, big ? .14 : .115, big ? -.6 : -.4, [1.05, 1, 1], [1.2, 1.1, 1.05], { cel: 'coqPetale', segs: L ? 1 : 2, pli: L ? 0 : -.22, haut: .5, tr: 1.3 }); }
      if (!L) { g.disque(0, .006, 0, .03, 6, .25, { cel: 'coqCoeur', tr: 0 }); g.boule(0, .016, 0, .011, .016, .011, C('#5b6f2c'), C('#93a250'), 4, 2, { tr: 0 }); }
      else g.disque(0, .01, 0, .028, 4, .2, { cel: 'coqCoeur', tr: 0 });
      g.fin(); g.retire();
    });
    if (!L) { g.debut(2); g.tige([0, 0, 0], [.11, .28, -.05], .004, .003, v0, v1, [.05, .37, -.03]); g.boule(.114, .268, -.052, .012, .021, .012, v0, v1, 4, 3); g.fin(); }
  });
  // ---------- mare ----------
  esp('roseau', 'herbe', 'h', 1.6, .34, .34, (g, L, r) => { // hautes cannes, feuilles rubanées alternes, panicule plumeuse brun violacé
    const c0 = C('#7d8a48'), c1 = C('#6f9244'), f0 = C('#5a853a'), f1 = C('#9aa85e');
    for (let s = 0; s < (L ? 3 : 4); s++) {
      const a = s * 1.7 + r(), d = .05 + r() * .2, bx = Math.cos(a) * d, bz = Math.sin(a) * d, H = 1.1 + r() * .42, lx = (r() - .35) * .34, lz = (r() - .5) * .3;
      if (L) g.trait([bx, -.1, bz], [bx + lx, H, bz + lz], .02, c0, c1); else g.tige([bx, -.1, bz], [bx + lx, H, bz + lz], .008, .0045, c0, c1, [bx + lx * .2, H * .5, bz + lz * .2]);
      const nf = L ? 2 : 4;
      for (let k = 0; k < nf; k++) { const t = .28 + k / nf * .6, x = bx + lx * t * t, z = bz + lz * t * t; g.ruban(x, t * H, z, a + k * 2.6 + r(), .95 - r() * .3, .3 + r() * .14, L ? .05 : .034, .9 + r() * .9, f0, f1, { segs: L ? 1 : 3, base: 1, forme: .2, haut: .5 }); }
      if (s < 3) { const px = bx + lx, pz = bz + lz; g.ruban(px, H - .03, pz, .6 + r() * .5, 1.35, .34, .26, .7, gris(.95), tt(r, 1.15), { cel: 'roseauPanicule', segs: L ? 1 : 2, haut: .6 }); if (!L) g.ruban(px, H - .03, pz, 2.2 + r() * .5, 1.4, .3, .22, .6, gris(.9), tt(r, 1.1), { cel: 'roseauPanicule', segs: 2, haut: .6 }); }
    }
  });
  esp('iris', 'herbe', 'h', .78, .26, .3, (g, L, r) => { // éventail de feuilles en glaive, fleurs jaunes à trois grands sépales retombants
    const v0 = C('#3f6f2c'), v1 = C('#7fa252'), j0 = C('#e6b70e'), j1 = C('#f7d92e');
    const nf = L ? 5 : 9;
    for (let i = 0; i < nf; i++) { const k = (i - (nf - 1) / 2) / ((nf - 1) / 2); g.ruban(k * .045, 0, (r() - .5) * .03, (k < 0 ? 3.1416 : 0) + (r() - .5) * .3, 1.5708 - Math.abs(k) * .42 - r() * .06, .5 + r() * .22 - Math.abs(k) * .08, L ? .055 : .042, .12 + r() * .3, v0, v1, { segs: L ? 1 : 3, base: 1, forme: .2, haut: .35 }); }
    [[.02, .7, .03, 0], [-.05, .58, -.04, 2]].forEach(s => {
      if (L) g.trait([0, 0, 0], [s[0], s[1], s[2]], .012, v0, v1); else g.tige([0, 0, 0], [s[0], s[1], s[2]], .007, .0055, v0, v1);
      g.pousse(pose(s[0], s[1], s[2], 0, s[3], 0)); g.debut(2);
      for (let p = 0; p < 3; p++) {
        const a = p * 2.094;
        g.ruban(0, 0, 0, a, .55, .14, .095, 1.7, [1, .98, .95], [1.05, 1.03, 1], { cel: 'irisSepale', segs: L ? 1 : 3, haut: .6, tr: 1.2 });
        if (!L) { g.ruban(0, .004, 0, a + 1.047, 1.3, .07, .026, .2, j1, j1, { segs: 1, forme: .6 }); g.ruban(0, .006, 0, a, .8, .06, .028, .5, j1, j0, { segs: 1, forme: .6 }); }
      }
      g.fin(); g.retire();
    });
    if (!L) g.ruban(-.03, .42, -.02, 2.5, 1.3, .1, .02, .1, v0, v1, { segs: 1, base: 1 });
  });
  esp('massette', 'herbe', 'h', 1.45, .26, .32, (g, L, r) => { // longues feuilles linéaires, épi brun velouté en cigare surmonté d'un épi grêle
    const v0 = C('#44702e'), v1 = C('#86a458'), b0 = C('#3d2414'), b1 = C('#6f4728'), pa = C('#b8a472');
    for (let i = 0; i < (L ? 4 : 8); i++) g.ruban((r() - .5) * .1, -.08, (r() - .5) * .1, r() * 6.28, 1.5708 - r() * .2, 1.05 + r() * .4, L ? .05 : .034, .1 + r() * .35, v0, v1, { segs: L ? 1 : 4, base: 1, forme: .15, haut: .35 });
    [[.03, 1.0, .02], [-.08, .84, -.05], [.1, 1.12, -.06]].forEach(s => {
      if (L) g.trait([s[0] * .3, -.08, s[2] * .3], [s[0], s[1], s[2]], .014, v0, v1); else g.tige([s[0] * .3, -.08, s[2] * .3], [s[0], s[1], s[2]], .008, .0065, v0, v1);
      const ax = new T.Vector3(s[0] * .1, 1, s[2] * .1).normalize(), P0 = new T.Vector3(s[0], s[1], s[2]), pts = [], ns = L ? 1 : 4;
      for (let k = 0; k <= ns; k++) pts.push(P0.clone().addScaledVector(ax, k / ns * .18));
      g.att(P0.x, P0.y, P0.z, 3); g.fixe = true; g.pk = 3;
      g.tube(pts, t => L ? .02 : .023 * Math.pow(Math.sin(Math.PI * clamp(t * .9 + .05, 0, 1)), .28), L ? 3 : 6, b0, b1, { tr: 0 });
      const e = pts[ns]; if (!L) g.tige([e.x, e.y, e.z], [e.x + ax.x * .12, e.y + .12, e.z + ax.z * .12], .006, .002, pa, pa); g.fin();
    });
  });
  esp('nenuphar', 'flottante', 'h', .1, .46, .46, (g, L, r) => { // feuilles rondes échancrées posées sur l'eau, fleur blanche en coupe à cœur jaune
    g.ws = 0; g.tr = .35;
    [[.02, .0, .3, .4], [-.3, .2, .17, 2.9], [.27, -.27, .15, 5.1], [-.2, -.26, .12, 1.3]].forEach((p, i) => {
      if (L && i > 2) return;
      g.pousse(pose(p[0], .004 + i * .003, p[1], 0, p[3], 0));
      if (L) g.carte([0, 0, -p[2] / .92], [p[2] / .92, 0, 0], [0, 0, 2 * p[2] / .92], { cel: 'nenuFeuille', n: [0, 1, 0], c0: tt(r, 1) });
      else g.disque(0, 0, 0, p[2], 10, .035, { cel: 'nenuFeuille', c0: tt(r, 1.05), c1: tt(r, .95) });
      g.retire();
    });
    g.pousse(pose(-.1, .012, .06, 0, .5, 0)); g.tr = .9; g.debut(2);
    const bl = [1.15, 1.15, 1.12], ve = C('#5a7a3a'), ros = C('#e6d8c6');
    if (!L) for (let p = 0; p < 4; p++) g.ruban(0, 0, 0, p * 1.5708 + .4, .14, .105, .05, -.3, ve, ros, { segs: 2, forme: .5, base: .5 });
    (L ? [[6, .5, .1, .05, -.3, 0]] : [[8, .28, .105, .046, -.35, 0], [7, .68, .092, .04, -.3, .35], [6, 1.05, .075, .034, -.15, .1]]).forEach((R, k) => { for (let p = 0; p < R[0]; p++) g.ruban(0, .004 + k * .004, 0, p / R[0] * 6.283 + R[5], R[1], R[2], R[3], R[4], gris(1), bl, { cel: 'nenuPetale', segs: L ? 1 : 2, haut: .4 }); });
    g.disque(0, .018, 0, .03, L ? 4 : 6, .5, { cel: 'nenuCoeur', c0: [1.1, 1.05, 1] });
    g.fin(); g.retire();
  });
  // ---------- forêt ----------
  esp('lierre', 'herbe', 'h', .13, .2, .26, (g, L, r) => { // manchon de feuilles à cinq lobes, vert sombre luisant à nervures pâles ; se pose au sol ou contre un tronc
    g.ws = .12; g.tr = .5;
    const br = C('#4a3a2a');
    if (!L) for (let i = 0; i < 5; i++) g.ruban(0, .005, 0, i * 1.26 + r(), .12 + r() * .15, .18, .01, .4 + r() * .3, br, br, { segs: 2, base: 1, forme: .3, tr: 0, haut: 1 });
    const N = L ? 12 : 44;
    for (let i = 0; i < N; i++) {
      // tapis bombé : feuilles couchées, pointe tournée vers l'extérieur et un peu vers le bas
      const rr = Math.sqrt((i + .5) / N) * .17, a = i * 2.39996 + r() * .4, px = Math.cos(a) * rr, pz = Math.sin(a) * rr, py = .014 + dome(px, pz, .2, .075) + r() * .015;
      const b = a + (r() - .5) * 1.8, dx = Math.cos(b), dz = Math.sin(b), dy = -.18 - rr * 2.2, dl = Math.hypot(dx, dy, dz), t = (L ? .11 : .07) * (.8 + r() * .5), k = lerp(1.1, .7, rr / .17);
      g.carte([px - dx / dl * t * .5, py - dy / dl * t * .5, pz - dz / dl * t * .5], [-dz * t * .5, 0, dx * t * .5], [dx / dl * t, dy / dl * t, dz / dl * t], { cel: 'lierreFeuille', n: [px * 2.5, 1, pz * 2.5], c0: tt(r, k), w0: .004, w1: .012 });
    }
  });
  esp('ail', 'herbe', 'h', .28, .2, .26, (g, L, r) => { // larges feuilles elliptiques vert vif, ombelles d'étoiles blanches
    const v0 = C('#3a7a30'), v1 = C('#6aa850');
    const pieds = [[0, 0], [.09, .05], [-.07, .08], [.02, -.1]];
    pieds.forEach((p, q) => {
      if (L && q > 1) return;
      for (let i = 0; i < 2; i++) g.ruban(p[0], 0, p[1], q * 1.9 + i * 2.6 + r(), 1.15 + r() * .25, .2 + r() * .06, L ? .08 : .066, 1.0 + r() * .5, tt(r, .82), tt(r, 1.1), { cel: 'ailFeuille', segs: L ? 1 : 3, haut: .5 });
      if (q < 3) {
        const h = .22 + r() * .05, x = p[0] + (r() - .5) * .03, z = p[1] + (r() - .5) * .03;
        if (L) g.trait([p[0], 0, p[1]], [x, h, z], .008, v0, v1); else g.tige([p[0], 0, p[1]], [x, h, z], .0035, .003, v0, v1);
        g.disque(x, h + .022, z, .046, L ? 5 : 7, -.55, { cel: 'ailOmbelle', c0: gris(1.15), c1: gris(1.05), rot: r() });
      }
    });
  });
  // ---------- ripisylve ----------
  esp('reine', 'herbe', 'h', .88, .24, .3, (g, L, r) => { // hautes tiges rougeâtres, feuilles pennées, cymes mousseuses crème
    const t0 = C('#7a4a3a'), t1 = C('#7f8a48');
    for (let s = 0; s < (L ? 2 : 3); s++) {
      const a = s * 2.2 + r(), d = .03 + r() * .06, bx = Math.cos(a) * d, bz = Math.sin(a) * d, H = .62 + r() * .12, lx = Math.cos(a) * .08, lz = Math.sin(a) * .08;
      if (L) g.trait([bx, 0, bz], [bx + lx, H, bz + lz], .014, t0, t1); else g.tige([bx, 0, bz], [bx + lx, H, bz + lz], .0065, .004, t0, t1, [bx, H * .5, bz], { segs: 2 });
      for (let k = 0; k < (L ? 2 : 4); k++) { const t = .12 + k * (L ? .36 : .2), sz = lerp(.26, .14, t); g.ruban(bx + lx * t * t, H * t, bz + lz * t * t, a + k * 2.3 + r() * .5, .5, sz * (L ? 1.2 : 1), sz * (L ? 1.2 : 1), .8, tt(r, .85), tt(r, 1.08), { cel: 'reineFeuille', segs: L ? 1 : 2, haut: .5 }); }
      const x = bx + lx, z = bz + lz;
      g.croix(x, H - .03, z, .2, .2, 2, { cel: 'reineFleur', rot: a, c0: gris(1), c1: [1.15, 1.13, 1.05], tr: .6 });
      if (!L) { g.disque(x, H + .1, z, .085, 6, -.3, { cel: 'reineFleur', c0: [1.15, 1.13, 1.05], tr: .6 }); g.croix(x + Math.cos(a + 2) * .07, H - .12, z + Math.sin(a + 2) * .07, .12, .12, 2, { cel: 'reineFleur', rot: a + 1, c1: [1.12, 1.1, 1.02], tr: .6 }); }
    }
  });
  // ---------- montagne ----------
  esp('gentiane', 'herbe', 'h', .92, .24, .3, (g, L, r) => { // tige robuste, grandes feuilles glauques opposées à nervures arquées, verticilles étagés de fleurs jaunes
    const t0 = C('#6f8f4a'), t1 = C('#9aae5a'), H = .88;
    if (L) g.tige([0, 0, 0], [.02, H, .01], .016, .01, t0, t1); else g.tige([0, 0, 0], [.02, H, .01], .014, .008, t0, t1, [.0, H * .5, .0], { cotes: 5, segs: 2 });
    for (let i = 0; i < (L ? 3 : 5); i++) g.ruban(0, .005, 0, i * (L ? 2.1 : 1.26) + .3, .5 + r() * .2, .26 + r() * .05, .14, .6, tt(r, .85), tt(r, 1.08), { cel: 'gentFeuille', segs: L ? 1 : 3, haut: .6 });
    const etages = L ? [.42, .62, .8] : [.3, .46, .6, .73, .84];
    etages.forEach((t, k) => {
      const y = H * t, sz = lerp(.19, .07, t), rot = k * 1.5708 + .4;
      for (let q = 0; q < 2; q++) g.ruban(.02 * t, y, .01 * t, rot + q * 3.1416, .75, sz * (L ? 1.15 : 1), sz * .62, .7, tt(r, .9), tt(r, 1.08), { cel: 'gentFeuille', segs: L ? 1 : 2, haut: .5 });
      if (t > .4) g.croix(.02 * t, y + .005, .01 * t, lerp(.2, .13, t), lerp(.1, .07, t), L ? 2 : 3, { cel: 'gentFleur', rot: k, c0: [1.05, 1.05, 1], c1: [1.2, 1.18, 1.05], tr: 1.2 });
    });
    g.croix(.02, H - .01, .01, .1, .06, 2, { cel: 'gentFleur', c0: [1.05, 1.05, 1], c1: [1.2, 1.18, 1.05], tr: 1.2 });
  });
  esp('arnica', 'herbe', 'h', .38, .16, .26, (g, L, r) => { // rosette plaquée au sol, tige velue, grand capitule jaune orangé un peu échevelé
    const v0 = C('#5a7f3a'), v1 = C('#8aa858');
    for (let i = 0; i < (L ? 3 : 5); i++) g.ruban(0, .004, 0, i * (L ? 2.1 : 1.26) + r() * .3, .16 + r() * .12, .12 + r() * .03, .062, .25, tt(r, .85), tt(r, 1.1), { cel: 'arnicaFeuille', segs: L ? 1 : 2, haut: .8 });
    [[.02, .34, .01, .2, .5, .052], [-.07, .24, .05, -.4, 2.6, .04]].forEach((s, q) => {
      if (L) g.trait([0, 0, 0], [s[0], s[1], s[2]], .009, v0, v1);
      else { g.tige([q ? s[0] * .3 : 0, q ? .1 : 0, q ? s[2] * .3 : 0], [s[0], s[1], s[2]], .005, .004, v0, v1, [s[0] * .2, s[1] * .6, s[2] * .2]); if (!q) for (let k = 0; k < 2; k++) g.ruban(s[0] * .4, s[1] * .42, s[2] * .4, k * 3.14 + 1, .5, .06, .028, .4, gris(.9), gris(1.05), { cel: 'arnicaFeuille', segs: 1, haut: .6 }); }
      g.pousse(pose(s[0], s[1], s[2], s[3], s[4], 0)); g.debut(2);
      if (!L) g.disque(0, -.028, 0, .02, 5, 1.1, { c0: v0, c1: v1 });
      g.disque(0, 0, 0, s[5], L ? 5 : 9, -.12, { cel: 'arnicaFleur', c0: [1.15, 1.1, 1], c1: [1.1, 1.08, 1], tr: 1.2 });
      g.fin(); g.retire();
    });
  });
  // ---------- tourbière ----------
  esp('sphaigne', 'herbe', 'h', .1, .32, .34, (g, L, r) => { // coussin bombé de capitules en étoile, vert jaune et rouge lie-de-vin
    g.ws = 0; g.tr = .3;
    g.boule(0, 0, 0, .3, .085, .27, gris(.5), gris(.86), L ? 7 : 12, L ? 2 : 3, { cel: 'sphaigne', plan: 1, demi: 1, bosse: .06 });
    if (L) g.boule(.2, 0, .1, .14, .06, .13, gris(.5), gris(.84), 5, 1, { cel: 'sphaigne', plan: 1, demi: 1 });
    else [[.2, .1, .14, .07], [-.19, -.08, .15, .075], [.02, -.2, .12, .06], [-.08, .2, .11, .055]].forEach(d => g.boule(d[0], 0, d[1], d[2], d[3], d[2] * .92, gris(.5), gris(.86), 7, 2, { cel: 'sphaigne', plan: 1, demi: 1 }));
  });
  esp('linaigrette', 'herbe', 'h', .56, .2, .28, (g, L, r) => { // tiges grêles, houppes cotonneuses blanches pendantes
    const v0 = C('#5a7434'), v1 = C('#8f9a4a'), ro = C('#9a5a3a');
    for (let i = 0; i < (L ? 3 : 6); i++) g.ruban((r() - .5) * .05, 0, (r() - .5) * .05, r() * 6.28, 1.25 + r() * .2, .24 + r() * .12, L ? .016 : .011, .5 + r() * .6, v0, mixC(v1, ro, r() * .7), { segs: L ? 1 : 3, base: 1, forme: .2, haut: .9 });
    for (let s = 0; s < 3; s++) {
      const a = s * 2.1 + r(), H = .4 + r() * .12, tx = Math.cos(a) * .07, tz = Math.sin(a) * .07;
      if (L) g.trait([tx * .2, 0, tz * .2], [tx, H, tz], .008, v0, v1); else g.tige([tx * .2, 0, tz * .2], [tx, H, tz], .0035, .0028, v0, v1, [tx * .3, H * .5, tz * .3], { segs: 2 });
      for (let k = 0; k < (L ? 2 : 3); k++) { const b = a + k * 2.1 + r() * .6, l = .085 + r() * .03; g.ruban(tx, H, tz, b, .5 - k * .2, l, l * .8, 1.9, gris(1.05), [1.25, 1.25, 1.22], { cel: 'linHouppe', segs: 1, haut: .9, tr: 1.3 }); if (!L) g.ruban(tx, H, tz, b + .5, .5 - k * .2, l, l * .8, 1.9, gris(1.05), [1.25, 1.25, 1.22], { cel: 'linHouppe', segs: 1, haut: .9, tr: 1.3 }); }
    }
  });
  esp('canneberge', 'herbe', 'h', .07, .18, .24, (g, L, r) => { // tiges filiformes rampantes, petites feuilles luisantes, baies rouges posées sur la mousse
    g.ws = .05;
    for (let i = 0; i < (L ? 4 : 8); i++) { const a = i * (L ? 1.57 : .785) + r() * .5; g.ruban(Math.cos(a) * .01, .012, Math.sin(a) * .01, a, .25, .15 + r() * .04, L ? .04 : .03, .5, tt(r, .9), tt(r, 1.1), { cel: 'canTige', segs: L ? 1 : 3, haut: 1.2 }); }
    const r0 = C('#8f1220'), r1 = C('#d8303a'); g.pk = 3;
    for (let i = 0; i < (L ? 2 : 4); i++) { const a = i * 1.7 + r(), d = .05 + r() * .09; g.boule(Math.cos(a) * d, .015, Math.sin(a) * d, .014, .013, .014, r0, r1, L ? 3 : 5, L ? 2 : 3, { tr: .2 }); } g.pk = null;
    if (!L) for (let i = 0; i < 2; i++) { const a = 2 + i * 2.6; g.croix(Math.cos(a) * .08, .01, Math.sin(a) * .08, .035, .045, 2, { cel: 'canFleur', rot: a, c0: gris(1.1) }); }
  });
  esp('drosera', 'herbe', 'h', .16, .12, .22, (g, L, r) => { // rosette de feuilles rondes à long pétiole, frangées de tentacules rouges, hampe en crosse
    g.ws = .06;
    for (let i = 0; i < (L ? 6 : 9); i++) g.ruban(0, .004, 0, i * (L ? 1.05 : .7) + r() * .2, .16 + r() * .2, .095 + r() * .02, .05, -.25, [.9, .82, .7], [1, .8, .72], { cel: 'drosFeuille', segs: L ? 1 : 2, haut: 1, tr: .5 });
    if (!L) for (let i = 0; i < 4; i++) g.ruban(0, .004, 0, i * 1.57 + .4, .8, .045, .024, -.2, gris(1), gris(1.1), { cel: 'drosFeuille', segs: 1, haut: 1 });
    if (L) g.croix(.005, 0, 0, .03, .14, 1, { cel: 'drosHampe', rot: .5, w: .01 });
    else { g.croix(.005, 0, 0, .032, .15, 2, { cel: 'drosHampe', rot: .5, w: .012, c0: gris(1.1) }); g.croix(-.012, 0, .01, .026, .11, 2, { cel: 'drosHampe', rot: 2, w: .008, c0: gris(1.1) }); }
  });
  // ---------- marais saumâtre ----------
  esp('scirpe', 'herbe', 'h', .95, .24, .3, (g, L, r) => { // touffe dressée de tiges à trois angles, longues bractées, glomérule d'épillets bruns
    const v0 = C('#4f7434'), v1 = C('#94ab56'), b0 = C('#5a3418'), b1 = C('#9a6a38');
    for (let i = 0; i < (L ? 4 : 9); i++) g.ruban((r() - .5) * .16, -.05, (r() - .5) * .16, r() * 6.28, 1.45 - r() * .3, .6 + r() * .25, L ? .036 : .022, .35 + r() * .5, v0, v1, { segs: L ? 1 : 3, base: 1, forme: .15, haut: .5 });
    [[.03, .72, .03], [-.09, .62, -.04], [.1, .8, -.07], [-.02, .66, .1]].slice(0, L ? 2 : 4).forEach((s, q) => {
      if (L) g.trait([s[0] * .3, -.05, s[2] * .3], [s[0], s[1], s[2]], .011, v0, v1); else g.tige([s[0] * .3, -.05, s[2] * .3], [s[0], s[1], s[2]], .006, .004, v0, v1);
      g.pk = 3; for (let k = 0; k < (L ? 1 : 4); k++) { const a = k * 1.7 + q, d = L ? 0 : .026; g.boule(s[0] + Math.cos(a) * d, s[1] - .01 + k * .008, s[2] + Math.sin(a) * d, L ? .032 : .014, L ? .04 : .03, L ? .032 : .014, b0, b1, L ? 4 : 5, L ? 2 : 3, { tr: .2 }); } g.pk = null;
      if (!L) for (let k = 0; k < 2; k++) g.ruban(s[0], s[1] - .01, s[2], q * 2 + k * 3 + .4, .9, .2, .01, 1.1, v0, v1, { segs: 2, base: 1, forme: .2, haut: .8 });
    });
  });
  esp('obione', 'herbe', 'h', .34, .3, .32, (g, L, r) => { // sous-arbrisseau argenté, étalé, à feuilles ovales épaisses
    g.ws = .1; const a0 = [1.75, 1.6, 2.3], a1 = [2.7, 2.35, 3.3];
    for (let i = 0; i < (L ? 6 : 15); i++) { const a = i * 2.4 + r() * .5, d = Math.sqrt(r()) * .12; g.ruban(Math.cos(a) * d, 0, Math.sin(a) * d, a, .55 + r() * .75, .22 + r() * .12, L ? .12 : .085, -.35 + r() * .4, a0, a1, { cel: 'canTige', segs: L ? 1 : 2, haut: .9, tr: .4 }); }
  });
  esp('salicorne', 'herbe', 'h', .24, .18, .26, (g, L, r) => { // tiges charnues articulées, ramifiées en candélabre, vertes puis rouges aux extrémités
    g.ws = .05; const v0 = C('#4d7a34'), v1 = C('#86b04a'), r1 = C('#b8443a');
    for (let i = 0; i < (L ? 3 : 5); i++) {
      const a = i * 2.4 + r(), d = .02 + r() * .08, x = Math.cos(a) * d, z = Math.sin(a) * d, H = .15 + r() * .08, bout = mixC(v1, r1, .25 + r() * .75);
      if (L) { g.trait([x, 0, z], [x * 1.4, H, z * 1.4], .02, v0, bout); continue; }
      g.tige([x, 0, z], [x * 1.3, H, z * 1.3], .009, .007, v0, bout, null, { segs: 2 });
      for (let k = 0; k < 4; k++) { const b = a + k * 1.57, h = H * (.3 + (k >> 1) * .28), l = .05 - (k >> 1) * .008; g.tige([x * 1.15, h, z * 1.15], [x * 1.15 + Math.cos(b) * l * .6, h + l * 1.3, z * 1.15 + Math.sin(b) * l * .6], .0075, .0065, mixC(v0, bout, .4), bout, null, { segs: 1 }); }
    }
  });
  esp('limonium', 'herbe', 'h', .42, .22, .28, (g, L, r) => { // rosette de feuilles coriaces, hampes ramifiées couvertes de petites fleurs violettes
    const v0 = C('#4f7a3a'), v1 = C('#87a552');
    for (let i = 0; i < (L ? 3 : 7); i++) g.ruban(0, .004, 0, i * (L ? 2.1 : .9) + r() * .3, .5 + r() * .35, .16 + r() * .04, .05, .3, tt(r, .85), tt(r, 1.1), { cel: 'arnicaFeuille', segs: L ? 1 : 2, haut: .8 });
    for (let s = 0; s < (L ? 2 : 3); s++) {
      const a = s * 2.1 + r(), x = Math.cos(a) * .06, z = Math.sin(a) * .06, H = .24 + r() * .06;
      if (L) g.trait([0, 0, 0], [x, H, z], .009, v0, v1); else g.tige([0, 0, 0], [x, H, z], .004, .003, v0, v1, null, { segs: 2 });
      g.croix(x, H - .04, z, .2, .15, 2, { cel: 'reineFleur', rot: a, c0: [.34, .2, .72], c1: [.5, .3, .95], tr: .7 });
      if (!L) g.disque(x, H + .06, z, .09, 6, -.25, { cel: 'reineFleur', c0: [.48, .29, .92], tr: .7 });
    }
  });
  // ---------- ligneux ----------
  ['aubepine', 'noisetier', 'sureau', 'prunellier'].forEach(id => esp(id, 'arbuste', 'l', ARBRES[id].hauteur, ARBRES[id].rayon, .75, (g, L) => arbre(g, ARBRES[id], L, ESP[id].graine)));
  ['chene', 'hetre', 'saule', 'aulne', 'peuplier'].forEach(id => esp(id, 'arbre', 'l', ARBRES[id].hauteur, ARBRES[id].rayon, Math.min(1.1, ARBRES[id].rayon * .8), (g, L) => arbre(g, ARBRES[id], L, ESP[id].graine)));
  esp('myrtille', 'arbuste', 'l', .56, .4, .42, (g, L) => arbre(g, ARBRES.myrtille, L, ESP.myrtille.graine));
  esp('sapin', 'arbre', 'l', 2.8, 1.05, .9, sapin);
  // touffe d'herbe de fond : dégradé neutre (base sombre, pointe claire), à teinter par instanceColor avec solTeinte(biome)
  function touffe(g, L, r) {
    const c0 = [.2, .22, .17], c1 = [1.05, 1.05, .98];
    for (let i = 0; i < (L ? 4 : 7); i++) { const a = r() * 6.28, d = r() * .12, l = .26 + r() * .22; g.ruban(Math.cos(a) * d, 0, Math.sin(a) * d, a + (r() - .5) * 1.5, 1.05 + r() * .4, l, L ? .034 : .022 + r() * .01, .35 + r() * .75, c0, c1, { segs: L ? 1 : 3, base: 1, forme: .25, haut: 1.1 }); }
  }

  // =====================================================================
  //  TEXTURES ET MATÉRIAUX
  // =====================================================================
  let QUALITE = 2; const MAT = {}, OMBRE = {}, TOILES = {}, GEO = {}, TEXS = [];
  function peindreAtlas(a, taille) {
    const A = ATLAS[a], c = document.createElement('canvas'); c.width = c.height = taille;
    const k = c.getContext('2d'), e = taille / A.S;
    A.liste.forEach(cl => {
      k.save(); k.scale(e, e); k.beginPath(); k.rect(cl.x, cl.y, cl.w, cl.h); k.clip(); k.translate(cl.x + MARGE, cl.y + MARGE);
      const f = rvb(cl.fond); k.fillStyle = 'rgba(' + f[0] + ',' + f[1] + ',' + f[2] + ',.035)'; k.fillRect(-MARGE, -MARGE, cl.w, cl.h);
      cl.peindre(k, cl.w - 2 * MARGE, cl.h - 2 * MARGE, RNG(hache(cl.nom)));
      k.restore(); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over';
    });
    return c;
  }
  // carte de normales déduite de la luminance de l'atlas
  function normales(c, force) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, out = document.createElement('canvas'); out.width = w; out.height = h;
    const ctx = out.getContext('2d'), img = ctx.createImageData(w, h), d = img.data, lum = new Float32Array(w * h);
    for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (src[j] * .3 + src[j + 1] * .59 + src[j + 2] * .11) / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, dx = (lum[y * w + Math.min(w - 1, x + 1)] - lum[y * w + Math.max(0, x - 1)]) * force, dy = (lum[Math.min(h - 1, y + 1) * w + x] - lum[Math.max(0, y - 1) * w + x]) * force, il = 1 / Math.hypot(dx, dy, 1), j = i * 4;
      d[j] = (-dx * il * .5 + .5) * 255; d[j + 1] = (dy * il * .5 + .5) * 255; d[j + 2] = (il * .5 + .5) * 255; d[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return out;
  }
  function texture(c, srgb) { const t = new T.CanvasTexture(c); t.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; TEXS.push(t); return t; }
  const uniformes = () => window.SylveGfx.u;
  // Usure d'un ligneux (0 = bon, 1 = mauvais) : le moteur la range dans la partie entière du bleu de la teinte d'instance
  // (bleu envoyé = bleu + 4 × palier, US_PALIERS paliers), le sommet la relit. Elle ne touche que le feuillage : il vire au
  // gris-brun, une part des cartes de feuilles s'efface (sommets rejetés hors de l'écran : aucun pixel payé), le bois reste tel quel.
  // Tout ce code est derrière « #ifdef USURE » : scene3.js ne pose ce define sur les matériaux des ligneux que tant qu'un milieu porte une
  // végétation usée. Sans lui, le shader est mot pour mot celui d'avant : rien n'est payé, et l'image est identique au pixel près.
  const US_PALIERS = 24, U_US = { value: 0 }; // U_US : usure de la copie surlignée, qui n'est pas instanciée
  // réglages : part des cartes effacées au pire état, ton du feuillage usé (multiplie sa clarté), part du limbe rongée
  // sapin : ses rameaux ne s'effacent pas, ils roussissent (ton plus sombre : la neige posée dessus reste grise), se rongent et se resserrent contre le tronc
  const US_TROUEE = '.62', US_TON = 'vec3( 1.5, 1.1, .72 )', US_TON_SAPIN = 'vec3( 1.22, .7, .4 )', US_RONGE = '.3', US_SERRE = '.36';
  // rameaux du sapin (aFlore.y entre 0,7 et 1,9) resserrés autour du tronc, avant la matrice d'instance
  const GLSL_US_SERRE = '#ifdef USURE\n  if ( vFloreUs > 0. && aFlore.y > .7 && aFlore.y < 1.9 ) mvPosition.xz *= 1. - vFloreUs * ' + US_SERRE + ';\n#endif';
  // Vent : rafales le long de uVent (direction et force, 1 = brise nominale), frémissement fin ; le poids aFlore.x est une amplitude en unités de monde.
  const GLSL_VENT = [
    'attribute vec2 aFlore; uniform float uTemps; uniform vec2 uVent; varying float vFloreTr; varying vec3 vFlorePos;',
    '#ifdef USURE', 'uniform float uFloreUs; varying float vFloreUs;', '#endif',
    'vec3 floreVent( vec3 p, float w ) {',
    '  float f = length( uVent ); if ( f < 1e-4 || w <= 0. ) return vec3( 0. );',
    '  vec2 d = uVent / f; float ph = dot( p.xz, d );',
    '  float g = sin( ph * .42 - uTemps * 1.1 + p.z * .13 ) * .6 + sin( ph * 1.1 - uTemps * 1.9 + p.x * .4 ) * .25;',
    '  float fr = sin( p.x * 5.1 + p.z * 4.3 + uTemps * 4.7 ) * .12;',
    // rafales : de larges bandes plus fortes traversent la parcelle dans le sens du vent
    '  float raf = .62 + .6 * sin( ph * .085 - uTemps * .42 + sin( dot( p.xz, vec2( -d.y, d.x ) ) * .06 + uTemps * .09 ) * 1.9 );',
    '  fr *= .6 + raf * .7;',
    '  float k = ( g * ( .55 + raf * .75 ) + .4 * raf ) * w * f;',
    '  return vec3( d.x * k + fr * w * f, - abs( k ) * .28, d.y * k + fr * w * f * .7 );',
    '}'].join('\n');
  // Lecture de l'usure dans la teinte d'instance (remplace le calcul de vColor de three.js, à l'identique quand le palier vaut 0).
  const GLSL_US_LIRE = 'vFloreUs = uFloreUs;\n#ifdef USE_INSTANCING_COLOR\n  vec3 floreTeinte = instanceColor.xyz; { float fq = floor( floreTeinte.b * .25 ); floreTeinte.b -= fq * 4.; vFloreUs = fq / ' + US_PALIERS + '.; }\n#endif';
  // Feuillage clairsemé : chaque carte de feuilles d'un arbre porte la même normale sur ses quatre sommets ; un tirage fait
  // de cette normale décide donc de la carte entière. Les aiguilles du sapin (aFlore.y < 1,9) ne sont pas rejetées : elles roussissent par plaques.
  const GLSL_US_SOMMET = [
    '#ifdef USURE',
    'if ( vFloreUs > 0. ) {',
    '  float fh = fract( sin( dot( normal, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );',
    '  if ( aFlore.y > 1.9 && fh < vFloreUs * US_TROUEE ) gl_Position = vec4( 2., 2., 2., 1. );',
    '  vFloreUs *= .72 + .56 * fh;',
    '}',
    '#endif'].join('\n').replace('US_TROUEE', US_TROUEE);
  // ---------- saisons, au sommet : hauteur, port couché, teinte ; pièces repliées ou montrées une à une ----------
  // Tout vient de aPart (la pièce) et de aSaiA, aSaiB (l'état de l'espèce aujourd'hui, saisons.js). Rien ne dépend d'un « #define » : aucune recompilation.
  const SAI_TETE = 'attribute vec4 aPart; attribute vec4 aSaiA; attribute vec4 aSaiB; varying vec3 vSai;\nfloat saiH( vec3 p ){ return fract( sin( dot( p, vec3( 71.3, 19.7, 43.1 ) ) ) * 9631.7 ); }\n';
  const SAI_PIED = ['  float sk = mod( aPart.w, 8. ), sih = .5, scou = floor( aSaiB.w * .5 ), sgi = aSaiB.w - 2. * scou; vec3 ste = vec3( 1. ); scou /= 15.;', '#ifdef USE_INSTANCING', '  sih = fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 12.9898, 78.233 ) ) ) * 4375.85 );', '#endif'].join('\n');
  const SAI_HERBE = ombre => ['{', SAI_PIED,
    '  float sha = aSaiB.x, ssu = step( 7.5, aPart.w ), smo = mix( .25, 1., max( aSaiB.y, aSaiB.z ) );',
    '  ste = aSaiA.rgb; sih = sih - .5;',
    ombre ? '' : '  ste = mix( ste, vec3( 1. ), .8 * aSaiA.w );', // déjà jaunie par l'usure : la saison ne la brûle pas une seconde fois
    '#ifdef AGRAIRE', ombre ? '' : '  sha = mix( sha, 1., vCult * .8 ); ste = mix( ste, vec3( 1. ), vCult * .85 ); scou *= 1. - vCult; sgi *= 1. - vCult * .6;', '#endif',
    '  if ( sk > 1.5 && sk < 3.5 ) {', // fleurs et fruits : chacun à son heure, repliés sur leur attache hors saison
    '    float sv = sk < 2.5 ? aSaiB.y : aSaiB.z, sh = fract( saiH( aPart.xyz ) + sih );',
    '    transformed = aPart.xyz + ( transformed - aPart.xyz ) * smoothstep( sh * .75, sh * .75 + .25, sv ); ste = vec3( 1. );',
    '  } else if ( sk > 4.5 ) { float sh = saiH( aPart.xyz ); transformed.xz = aPart.xz + ( transformed.xz - aPart.xz ) * sha * mix( 1., smoothstep( sh * .5, sh * .5 + .3, sha ), .8 ); }',
    '  if ( ssu > .5 ) transformed.y += aPart.y * ( smo - 1. );',
    '  else if ( sk > 3.5 && sk < 4.5 ) transformed.y *= smo;',
    '  if ( sk < 4.5 ) {', // couchée par l'hiver : chaque pied de son côté
    '    float sa = sih * 40., sy = max( transformed.y, 0. ) * sha; scou *= .75 + sih * .5;',
    '    transformed.y *= sha * ( 1. - .55 * scou ) * ( 1. + sih * .16 ); transformed.xz += vec2( cos( sa ), sin( sa ) ) * sy * scou * .85;',
    '  }',
    ombre ? '' : '  vColor.rgb *= ste * ( 1. + sih * .16 * ( ste.r - 1. ) ); vSai = vec3( sgi * smoothstep( .1, .85, color.g ) * ( .7 + .6 * saiH( aPart.xyz + 3. ) ), 0., 0. );',
    '}'].join('\n');
  const RAM = RAMILLES.map(c => 'vec4( ' + [c.u0, c.v0, c.du, c.dv].map(x => x.toFixed(6)).join(', ') + ' )');
  const SAI_LIGNEUX = ombre => ['{', SAI_PIED,
    '  float sw = floor( aPart.w / 8. ), sma = floor( sw / 16. ), sce = floor( mod( sw, 16. ) / 4. ), sco = mod( sw, 4. ), sh = saiH( normal ), sty = 0., sfl = aSaiB.y, sfr = aSaiB.z;',
    '  if ( sk > .5 && sk < 1.5 ) {',
    // chute et débourrement, carte par carte : la feuille rapetisse, puis le rameau nu prend sa place
    '    float sd = aSaiA.w * 1.14 - .07 - ( sh * .72 + sih * .28 ); sty = sma;',
    '    if ( sd > 0. ) { vec4 sr = sce < .5 ? ' + RAM[0] + ' : sce < 1.5 ? ' + RAM[1] + ' : ' + RAM[2] + '; vUv = sr.xy + sr.zw * vec2( mod( sco, 2. ), floor( sco * .5 ) ); sty = sce > 1.5 ? 3. : 0.; ste = vec3( 1.22, 1.16, 1.16 );', '#ifdef USURE', '    vFloreUs *= .4;', '#endif', '    if ( fract( sh * 7.31 ) < .45 ) transformed = aPart.xyz; }', // une ramure nue est claire : près d'une carte sur deux se replie, autant de pixels en moins à peindre
 // un arbre usé garde l'hiver une ramure, plus maigre et plus grise
    '    else { float ss = mix( .5, 1., smoothstep( 0., .16, - sd ) ); transformed = aPart.xyz + ( transformed - aPart.xyz ) * ss; float sv = ( sih - .5 ) * 1.3 + ( sh - .5 ) * .5; ste = aSaiA.rgb; ste *= vec3( 1. ) + clamp( ste.r - 1.3, 0., 1. ) * vec3( .22, -.42, 0. ) * sv; }',
    '    sfl = smoothstep( sh * .6, sh * .6 + .35, sfl ); sfr = smoothstep( sh * .6, sh * .6 + .35, sfr ) * ( sma > .5 && sma < 1.5 ? step( sh, .5 ) : 1. );',
    '  } else if ( sk > 1.5 && sk < 2.5 ) { transformed = aPart.xyz + ( transformed - aPart.xyz ) * max( sfl, sfr * .75 ); if ( sfr > sfl ) ste = vec3( .13, .04, .11 ); }',
    '  else if ( sk > 2.5 ) ste = aSaiA.rgb;',
    ombre ? '' : '  vColor.rgb *= ste; vSai = vec3( sgi * smoothstep( -.25, .75, normal.y ) * ( .75 + .5 * sh ), sfl - sfr, sty );',
    '}'].join('\n');
  // ---------- saisons, au pixel ----------
  // Ligneux : les fleurs blanches (aubépine, prunellier) et les fruits bleus (prunelles, myrtilles) sont peints dans l'image des rameaux. Hors saison,
  // on les remplace par du feuillage ; les cenelles rouges prennent la place des fleurs d'aubépine. Puis le givre, sur le dessus de chaque feuille.
  const SAI_VAR = 'varying vec3 vSai;\n';
  const SAI_MASQUE = ['#include <map_fragment>', 'if ( vSai.z > .5 ) { vec3 st = texelColor.rgb; float sm, sq = st.b / max( st.g, .001 );',
    '  vec3 sf = vec3( .07, .19, .026 ) * ( .7 + st.g * .6 );',
    '  if ( vSai.z < 1.5 ) { sm = smoothstep( .42, .7, sq ); st = mix( st, mix( sf, vec3( .42, .012, .01 ), clamp( - vSai.y, 0., 1. ) * step( .5, sq ) ), sm * ( 1. - clamp( vSai.y, 0., 1. ) ) ); }',
    '  else if ( vSai.z < 2.5 ) { sm = smoothstep( .85, 1.15, sq ); st = mix( st, sf * .8, sm * ( 1. - clamp( - vSai.y, 0., 1. ) ) ); }',
    '  else { sm = smoothstep( .2, .5, st.g ); diffuseColor.a *= 1. - sm * ( 1. - clamp( vSai.y, 0., 1. ) ); }',
    '  diffuseColor.rgb = diffuse * st; }'].join('\n');
  const SAI_GIVRE = '#include <color_fragment>\nif ( vSai.x > .01 ) { float sl = dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .60, .655, .74 ), min( .9, vSai.x * ( .35 + .65 * smoothstep( .015, .14, sl ) ) ) ); }';
  // Fonte du modèle lointain vers le très lointain : entre uFonte.x et uFonte.y, les houppes s'ouvrent, puis les rameaux se referment
  // (aVers, sans effet sur les autres modèles, qui n'ont pas cet attribut : xyz y vaut 0). Quand scene3.js change de modèle, l'image est donc déjà celle du suivant : rien ne saute.
  const U_FONTE = { value: new T.Vector2(1e6, 2e6) };
  // Les houppes des feuillus (w = 2 ou 3) font face à la caméra, ou au soleil dans la passe d'ombres : quelques cartes suffisent à remplir la couronne.
  // Chaque houppe reçoit l'ombre à peu près d'un bloc, prise en son centre (floreOmbre) : sinon l'ombre d'une carte plate y trace un trait droit.
  const FONTE = (ombre, varie) => ['vec3 floreOmbre = vec3( 1e6 );', '{', ombre ? '  float fd = 0.;' : ['  float fd = ( distance( cameraPosition, ( modelMatrix *',
    '#ifdef USE_INSTANCING', '  instanceMatrix *', '#endif',
    '  vec4( 0., 0., 0., 1. ) ).xyz ) - uFonte.x ) / ( uFonte.y - uFonte.x );'].join('\n'),
    '  if ( aVers.w > 1.5 ) {',
    '    mat3 fm = mat3( modelViewMatrix ); float fa = 0.;',
    // chaque pied tourne ses houppes à sa façon : le même motif ne se répète pas d'un arbre à l'autre
    '#ifdef USE_INSTANCING', '    fm = fm * mat3( instanceMatrix ); fa = fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 12.99, 78.23 ) ) + position.y * 91.7 + position.x * 37.3 ) * 4375.85 ) * 6.2832;', '#endif',
    '    float fc = cos( fa ), fs = sin( fa ); vec3 fo = vec3( aVers.x * fc - aVers.y * fs, aVers.x * fs + aVers.y * fc, 0. );',
    ombre ? '    fo.z = - .4 * length( fo );' /* l'ombre d'une houppe part de son dos : sa face éclairée reste franche */ : '    vColor.rgb *= 1. + .42 * fo.y / max( length( fo ), 1e-4 );', // le haut de chaque houppe prend la lumière, le bas reste dans l'ombre
    // une carte qu'on voit de face ne peut pas tourner le dos : sa normale est ramenée vers la caméra (sans quoi le contre-jour la blanchit)
    ombre ? '' : '    transformedNormal.z = abs( transformedNormal.z ) + .55;' + ( varie ? ' vNormal = normalize( transformedNormal );' : '' ),
    // Usée, la houppe se redresse à la verticale : la neige (rendu.js) se pose sur ce qui regarde le ciel, elle cacherait l'état du milieu en hiver.
    ombre ? '' : '#ifdef USURE\n    { vec3 fh = normalize( mix( vec3( 0., 1., 0. ), viewMatrix[ 1 ].xyz, min( 1., vFloreUs * 1.3 ) * .85 ) ); fo = vec3( fo.x, fo.y * fh.y, fo.y * fh.z ); }\n#endif',
    '    fo = ( fo * mat3( normalize( fm[ 0 ] ), normalize( fm[ 1 ] ), normalize( fm[ 2 ] ) ) ) * ( aVers.w > 2.5 ? 1. : smoothstep( 0., .6, fd ) );',
    '    floreOmbre = transformed + fo * .25; transformed += fo;',
    '  } else transformed += aVers.xyz * smoothstep( aVers.w * .4, .6 + aVers.w * .4, fd );',
    '}'].join('\n');
  const GLSL_PROJ = [
    'vec4 mvPosition = vec4( transformed, 1.0 );', GLSL_US_SERRE,
    'float floreEch = 1.0;',
    '#ifdef USE_INSTANCING',
    '  mvPosition = instanceMatrix * mvPosition; floreEch = length( instanceMatrix[ 1 ].xyz );',
    '#endif',
    'mvPosition = modelMatrix * mvPosition;',
    'mvPosition.xyz += floreVent( mvPosition.xyz, aFlore.x * floreEch );',
    'vFloreTr = aFlore.y;',
    'mvPosition = viewMatrix * mvPosition; vFlorePos = mvPosition.xyz;',
    'gl_Position = projectionMatrix * mvPosition;', GLSL_US_SOMMET].join('\n');
  // variante pour le matériau de profondeur : three.js n'y renseigne pas viewMatrix, le déplacement est donc ramené dans le repère de l'objet
  const GLSL_PROJ_OMBRE = [
    'vec4 mvPosition = vec4( transformed, 1.0 );', GLSL_US_SERRE,
    'float floreEch = 1.0;',
    '#ifdef USE_INSTANCING',
    '  mvPosition = instanceMatrix * mvPosition; floreEch = length( instanceMatrix[ 1 ].xyz );',
    '#endif',
    'vec3 floreD = floreVent( ( modelMatrix * mvPosition ).xyz, aFlore.x * floreEch );',
    'mat3 floreM = mat3( modelMatrix );',
    'mvPosition.xyz += ( floreD * floreM ) / dot( floreM[ 0 ], floreM[ 0 ] );',
    'vFloreTr = aFlore.y;',
    'mvPosition = modelViewMatrix * mvPosition; vFlorePos = mvPosition.xyz;',
    'gl_Position = projectionMatrix * mvPosition;', GLSL_US_SOMMET].join('\n');
  // feuillage usé : gris-brun terne (ni le vert du printemps, ni l'ocre de l'automne), limbe rongé ; le bois (vFloreTr < 0,7) ne change pas
  const GLSL_US_PIXEL = [
    '#ifdef USURE',
    'if ( vFloreUs > 0. ) {',
    '  float fk = vFloreUs * step( .7, vFloreTr ), fl = dot( diffuseColor.rgb, vec3( .3, .59, .11 ) );',
    '  diffuseColor.rgb = mix( diffuseColor.rgb, fl * mix( US_TON_SAPIN, US_TON, step( 1.9, vFloreTr ) ), min( 1., fk * 1.2 ) );',
    '  diffuseColor.a *= 1. - fk * US_RONGE;',
    '}',
    '#endif'].join('\n').replace('US_TON_SAPIN', US_TON_SAPIN).replace('US_TON', US_TON).replace('US_RONGE', US_RONGE);
  // les cartes de feuillage des arbres (aFlore.y >= 2) s'effacent quand on les voit par la tranche : plus de « coups de pinceau »
  const GLSL_TRANCHE = [
    GLSL_US_PIXEL,
    '{ vec3 ffn = normalize( cross( dFdx( vFlorePos ), dFdy( vFlorePos ) ) );',
    '  diffuseColor.a *= mix( 1., smoothstep( .1, .4, abs( dot( ffn, normalize( vFlorePos ) ) ) ), step( 1.9, vFloreTr ) ); }',
    '#include <alphatest_fragment>'].join('\n');
  const US_VAR = '#ifdef USURE\nvarying float vFloreUs;\n#endif\n';
  const CHUNK_TEINTE = 'vColor.xyz *= instanceColor.xyz;';
  // vrai si le calcul de teinte de three.js est bien celui qu'on sait remplacer (r128) ; sinon l'usure reste une simple teinte, posée par scene3.js
  const usLisible = () => !!(T.ShaderChunk && T.ShaderChunk.color_vertex && T.ShaderChunk.color_vertex.indexOf(CHUNK_TEINTE) >= 0);
  function greffeVent(sh, u, ombre, fonte) {
    sh.uniforms.uTemps = u.uTemps; sh.uniforms.uVent = u.uVent; sh.uniforms.uFloreUs = U_US;
    let vs = sh.vertexShader.replace('#include <project_vertex>', ombre ? GLSL_PROJ_OMBRE : GLSL_PROJ);
    vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (fonte ? '/*fonte*/\n' + SAI_LIGNEUX(ombre) : SAI_HERBE(ombre)));
    if (fonte) { sh.uniforms.uFonte = U_FONTE; vs = 'attribute vec4 aVers; uniform vec2 uFonte;\n' + vs.replace('/*fonte*/', FONTE(ombre, /vNormal\s*=/.test(vs))); if (!ombre) vs = vs.replace('#include <worldpos_vertex>', 'if ( floreOmbre.x < 1e5 ) transformed = floreOmbre;\n#include <worldpos_vertex>'); }
    // three.js déclare instanceColor dès que le maillage en porte une : le matériau de profondeur la lit donc aussi (ombres clairsemées comme l'image)
    if (ombre) vs = vs.replace('#include <begin_vertex>', '#ifdef USURE\n' + GLSL_US_LIRE + '\n#endif\n#include <begin_vertex>');
    else if (usLisible()) vs = vs.replace('#include <color_vertex>', '#ifdef USURE\n' + GLSL_US_LIRE + '\n' + T.ShaderChunk.color_vertex.replace(CHUNK_TEINTE, 'vColor.xyz *= floreTeinte;') + '\n#else\n#include <color_vertex>\n#endif');
    sh.vertexShader = SAI_TETE + GLSL_VENT + '\n' + vs;
    if (!ombre) { sh.fragmentShader = SAI_VAR + sh.fragmentShader.replace('#include <color_fragment>', SAI_GIVRE); if (fonte) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', SAI_MASQUE); }
  }
  function creerMateriau(a, q) {
    const tex = TOILES[a], trans = a === 'h' ? .55 : .75; let m;
    if (q === 0) {
      // qualité basse : éclairage par sommet, pas de carte de normales ; translucidité calculée au sommet
      m = new T.MeshLambertMaterial({ map: tex.map, alphaTest: .4, vertexColors: true, side: T.DoubleSide });
      m.onBeforeCompile = sh => {
        const u = uniformes(); greffeVent(sh, u, false, a === 'l'); sh.uniforms.uSoleilDir = u.uSoleilDir; sh.uniforms.uSoleilCouleur = u.uSoleilCouleur; sh.uniforms.uNuit = u.uNuit;
        sh.vertexShader = 'uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit;\n' + sh.vertexShader.replace('#include <lights_lambert_vertex>', [
          '#include <lights_lambert_vertex>',
          '{ vec3 fsv = normalize( ( viewMatrix * vec4( uSoleilDir, 0. ) ).xyz );',
          '  float fcontre = pow( clamp( dot( - geometry.viewDir, fsv ), 0., 1. ), 3. ), fenv = clamp( dot( - geometry.normal, fsv ) * .5 + .5, 0., 1. );',
          '  vec3 ftl = PI * uSoleilCouleur * vec3( 1.08, 1.04, .6 ) * min( aFlore.y, 1.3 ) * ' + trans.toFixed(2) + ' * ( 1. - uNuit ) * ( .16 * fenv + .85 * fcontre );',
          '  vLightFront += ftl;',
          '  #ifdef DOUBLE_SIDED',
          '    vLightBack += ftl;',
          '  #endif',
          '}'].join('\n'));
        sh.fragmentShader = 'varying float vFloreTr; varying vec3 vFlorePos;\n' + US_VAR + sh.fragmentShader.replace('#include <alphatest_fragment>', GLSL_TRANCHE);
      };
      m.customProgramCacheKey = () => 'sylve-flore-0-' + a;
    } else {
      m = new T.MeshStandardMaterial({ map: tex.map, normalMap: tex.normalMap, normalScale: new T.Vector2(a === 'h' ? .45 : .9, a === 'h' ? .45 : .9), alphaTest: .4, vertexColors: true, side: T.DoubleSide, roughness: a === 'h' ? .7 : .8, metalness: 0, envMapIntensity: .3 });
      m.onBeforeCompile = sh => {
        const u = uniformes(); greffeVent(sh, u, false, a === 'l'); sh.uniforms.uSoleilDir = u.uSoleilDir; sh.uniforms.uSoleilCouleur = u.uSoleilCouleur; sh.uniforms.uNuit = u.uNuit;
        // normales non retournées sur les faces arrière (éclairage cohérent des cartes), translucidité à contre-jour
        sh.fragmentShader = 'uniform vec3 uSoleilDir; uniform vec3 uSoleilCouleur; uniform float uNuit; varying float vFloreTr; varying vec3 vFlorePos;\n' + US_VAR + sh.fragmentShader
          .replace('#include <alphatest_fragment>', GLSL_TRANCHE)
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;')
          .replace('#include <lights_fragment_end>', [
            '#include <lights_fragment_end>',
            '{ float fomb = 1.0;',
            '  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0',
            '    DirectionalLightShadow fdls = directionalLightShadows[ 0 ];',
            '    fomb = receiveShadow ? getShadow( directionalShadowMap[ 0 ], fdls.shadowMapSize, fdls.shadowBias, fdls.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;',
            '  #endif',
            '  vec3 fsv = normalize( ( viewMatrix * vec4( uSoleilDir, 0. ) ).xyz ), fvd = normalize( vViewPosition );',
            '  float fcontre = pow( saturate( dot( - fvd, fsv ) ), 3.0 ), fenv = saturate( dot( - geometry.normal, fsv ) * .5 + .5 );',
            '  reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.08, 1.04, .6 ) * uSoleilCouleur * min( vFloreTr, 1.3 ) * ' + trans.toFixed(2) + ' * ( 1. - uNuit ) * ( .3 + .7 * fomb ) * ( .16 * fenv + .85 * fcontre );',
            '}'].join('\n'));
      };
      m.customProgramCacheKey = () => 'sylve-flore-1-' + a;
    }
    if (a === 'h') { // herbe et herbacées d'une parcelle cultivée (agraire.js) : signalées par 4 ajouté au bleu de leur teinte. Au-delà de 1, l'alpha dit à
      // la composition d'y poser moins d'ocre et de neige. Ce code n'existe que dans la variante « AGRAIRE ».
      const base = m.onBeforeCompile;
      m.onBeforeCompile = sh => {
        base(sh);
        sh.vertexShader = '#ifdef AGRAIRE\nvarying float vCult;\n#endif\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef AGRAIRE\n  vCult = 0.;\n  #ifdef USE_INSTANCING_COLOR\n    vCult = step( 3.9, instanceColor.z ); vColor.xyz = color.xyz * ( instanceColor.xyz - vec3( 0., 0., 4. * vCult ) );\n  #endif\n#endif');
        sh.fragmentShader = '#ifdef AGRAIRE\nvarying float vCult;\n#endif\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef AGRAIRE\n  if ( vCult > .5 ) gl_FragColor.a = 1.6;\n#endif');
      };
      m.userData.cultures = true;
    }
    m.extensions = { derivatives: true }; m.name = 'flore-' + (a === 'h' ? 'herbacees' : 'ligneux');
    if (a === 'l' && usLisible()) m.userData.usure = US_PALIERS; // ce matériau sait lire l'usure dans la teinte d'instance (voir GLSL_US_LIRE), dans sa variante « USURE »
    return m;
  }
  function creerOmbre(a) {
    const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: TOILES[a].map, alphaTest: .4, side: T.DoubleSide });
    m.onBeforeCompile = sh => {
      greffeVent(sh, uniformes(), true, a === 'l');
      const ronge = '#ifdef USURE\n  diffuseColor.a *= 1. - vFloreUs * step( .7, vFloreTr ) * ' + US_RONGE + ';\n#endif\n#include <alphatest_fragment>';
      sh.fragmentShader = 'varying float vFloreTr; varying vec3 vFlorePos;\n' + US_VAR + sh.fragmentShader.replace('#include <alphatest_fragment>', ronge);
    };
    m.customProgramCacheKey = () => 'sylve-flore-ombre-' + a; return m;
  }

  // =====================================================================
  //  INTERFACE
  // =====================================================================
  function construire(id, lod) {
    const e = id === '_herbe' ? { atlas: 'h', gen: touffe, graine: 4242 } : ESP[id];
    if (!e) throw new Error('Espèce inconnue : ' + id);
    if (!T) T = window.THREE;
    const g = new GB(e.atlas, lod ? 1 : 0), reduit = lod && reductible(id), nom = geo => { geo.name = 'flore-' + id + '-' + lod; return id === '_herbe' ? geo : SAI.attribuer(geo, id); }; g.hp = !!HAMPES[id];
    if (lod === 3 && !reduit) { // ombre d'une herbacée haute : cinq brins, à la hauteur et à l'emprise de l'espèce
      const h = e.hauteur, r = RNG(e.graine); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(); g.ruban(Math.cos(a) * .06, 0, Math.sin(a) * .06, a, 1.25 + r() * .25, h * (.8 + .25 * r()), .06, .25 + r() * .4, BLANC, BLANC, { segs: 1, base: 1, forme: .3 }); }
      return nom(g.geo());
    }
    if (reduit) g.simp = { cartes: [], bois: [], fleurs: [] };
    e.gen(g, lod ? 1 : 0, RNG(e.graine + 1));
    if (!reduit) return nom(g.geo());
    const cel = ATLAS.l.cels[id + 'Houppe'] ? id + 'Houppe' : id, L = houppes(g, id, lod === 1 ? 2 : lod), S = g.simp;
    const centre = v => { const q = [0, 0, 0]; v.forEach(j => { for (let a = 0; a < 3; a++) q[a] += g.P[j * 3 + a] / v.length; }); return q; };
    if (lod === 1) {
      // Niveau lointain : il porte aussi, repliées en leur centre, les houppes du niveau suivant. Avec la distance elles s'ouvrent, puis les rameaux se
      // referment (aVers : xyz = chemin de chaque sommet ; w = 0 : s'ouvre, 1 : se referme, 2 : s'ouvre face à la caméra, 3 : toujours ouverte face à la caméra). Au changement de modèle, plus rien ne diffère.
      const vers = []; for (let i = 0; i < g.n; i++) vers.push([0, 0, 0, 1]);
      const vers0 = (i, q) => { for (let a = 0; a < 3; a++) vers[i][a] = q[a] - g.P[i * 3 + a]; };
      S.cartes.forEach(c => { const q = centre(c.v); c.v.concat(c.mil || []).forEach(i => vers0(i, q)); });
      S.bois.forEach(b => { if (b.niv > 0) for (let i = 0; i < b.rangs * (b.cotes + 1); i++) vers0(b.i0 + i, [g.P[b.i0 * 3], g.P[b.i0 * 3 + 1], g.P[b.i0 * 3 + 2]]); });
      const i0 = g.I.length; poserHouppes(g, L, cel, vers, true, id); const plies = g.I.splice(i0);
      const geo = g.geo(), idx = Array.from(geo.index.array).concat(plies); geo.setIndex(idx); if (id !== 'sapin') geo.userData.bas = idx.length - 6 * enTrop(L); // geo() retire les triangles sans surface : les houppes repliées sont remises après
      geo.setAttribute('aVers', new T.Float32BufferAttribute([].concat.apply([], vers), 4)); return nom(geo);
    }
    // niveaux 2 et 3 : bois réduit, corymbes en carré, houppes ; seuls les sommets utiles sont gardés
    const I = boisReduit(g, lod), q = new GB(e.atlas, 1), n = {}; if (lod === 2) S.fleurs.forEach(f => { I.push(f.i0 + 1, f.i0 + 3, f.i0 + 2, f.i0 + 1, f.i0 + 4, f.i0 + 3); });
    I.forEach(i => { if (n[i] === undefined) { n[i] = q.n++; for (let a = 0; a < 3; a++) { q.P.push(g.P[i * 3 + a]); q.N.push(g.N[i * 3 + a]); q.C.push(g.C[i * 3 + a]); } q.U.push(g.U[i * 2], g.U[i * 2 + 1]); q.F.push(g.F[i * 2], g.F[i * 2 + 1]); for (let a = 0; a < 4; a++) q.S.push(g.S[i * 4 + a]); } q.I.push(n[i]); });
    const vers = []; for (let i = 0; i < q.n; i++) vers.push([0, 0, 0, 1]);
    const i0 = q.I.length; poserHouppes(q, L, cel, vers, false, id); const cartes = q.I.splice(i0), geo = q.geo(); geo.setIndex(Array.from(geo.index.array).concat(cartes));
    if (id !== 'sapin') geo.userData.bas = geo.index.count - 6 * enTrop(L); // fin de l'index utile en qualité basse
    geo.setAttribute('aVers', new T.Float32BufferAttribute([].concat.apply([], vers), 4)); return nom(geo);
  }
  const TEINTES = { friche: '#8a9248', prairie: '#679a36', mare: '#58913c', bocage: '#5f9238', foret: '#46752e', ripisylve: '#5c8c3a', montagne: '#74964c', tourbiere: '#93904a', marais: '#7f9a58' };
  const especes = {}; Object.keys(ESP).forEach(id => { const e = ESP[id]; especes[id] = { type: e.type, hauteur: e.hauteur, emprise: e.emprise, rayonClic: e.rayonClic }; });
  window.SylveFlore = {
    especes,
    init(three, opt) {
      T = three || window.THREE; QUALITE = opt && opt.qualite !== undefined ? opt.qualite : 2;
      TEXS.forEach(t => t.dispose()); TEXS.length = 0; Object.keys(MAT).forEach(k => { MAT[k].dispose(); delete MAT[k]; }); Object.keys(OMBRE).forEach(k => { OMBRE[k].dispose(); delete OMBRE[k]; });
      ['h', 'l'].forEach(a => {
        const c = peindreAtlas(a, QUALITE === 0 ? 1024 : 2048);
        TOILES[a] = { toile: c, map: texture(c, true), normalMap: QUALITE === 0 ? null : texture(normales(c, a === 'h' ? 2.2 : 3.2), false) };
        MAT[a] = creerMateriau(a, QUALITE); OMBRE[a] = creerOmbre(a);
      });
      return this;
    },
    // lod : 0 = proche, 1 = lointain, 2 = très lointain (ligneux ; les autres plantes n'ont que deux niveaux), 3 = ombre seule
    geometrie(id, lod) { lod = lod ? (reductible(id) ? Math.min(3, lod) : lod > 2 ? 3 : 1) : 0; const k = id + ':' + lod; return GEO[k] || (GEO[k] = construire(id, lod)); },
    materiau(id) { if (!ESP[id]) throw new Error('Espèce inconnue : ' + id); return MAT[ESP[id].atlas]; },
    materiauOmbre(id) { return OMBRE[id === '_herbe' ? 'h' : ESP[id].atlas]; },
    // touffe de fond d'un milieu (« pays » : autour de la parcelle) : mêmes sommets pour tous, chacun branché sur la ligne de saison de son milieu
    herbe(lod, milieu) {
      const b = SAI.MILIEUX[milieu] ? milieu : 'pays', k = '_herbe:' + (lod ? 1 : 0) + ':' + b;
      if (!GEO[k]) { const o = this.geometrie('_herbe', lod), g = GEO[k] = new T.BufferGeometry(); for (const n in o.attributes) g.setAttribute(n, o.attributes[n]); g.setIndex(o.index); g.boundingSphere = o.boundingSphere; g.boundingBox = o.boundingBox; SAI.attribuer(g, 'herbe:' + b); }
      return { geometrie: GEO[k], materiau: MAT.h };
    },
    solTeinte(biome) { const c = C(TEINTES[biome] || TEINTES.prairie); return new T.Color(c[0], c[1], c[2]); },
    triangles(id, lod) { return this.geometrie(id, lod).index.count / 3; },
    fonte: U_FONTE, // distances (début, fin) de la fonte entre les niveaux 1 et 2, réglées par scene3.js
    usureSurvol: U_US, // usure (0 à 1) de la copie surlignée d'un ligneux, réglée par scene3.js au survol
    atlas(nom) { return TOILES[nom === 'ligneux' || nom === 'l' ? 'l' : 'h']; }
  };
})();
