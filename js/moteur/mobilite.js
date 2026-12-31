// Sylve, moteur 3D : les déplacements des animaux entre milieux voisins.
// Lit window.SYLVE.mobilite (js/data-mobilite.js : trajets, saisons, moments, présence). Sans ce fichier, les animaux restent à leur place.
// Un animal séjourne en un lieu, puis part vers un autre : à pied par un chemin calculé sur le sol (il contourne l'eau, les arbres, les cultures
// hautes, les objets et les troupeaux), en vol par-dessus la végétation. C'est purement visuel : ni l'économie ni les rencontres n'en dépendent.
// Contrat complet : docs/moteur.md, « Déplacements des animaux ».
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE, D = window.SYLVE;
  if (!G || !T || !D) return;
  const { RNG, clamp, lerp } = G.outils, TAU = Math.PI * 2, WATER_Y = G.WATER_Y;

  // Manières de se déplacer. k : classe de marche (0 grand, 1 chamois, 2 petit, 3 amphibien), 4 = vol bas (contourne les arbres), 5 = vol direct.
  // v : allure de croisière, en unités par seconde ; r : place libre voulue autour d'un lieu de séjour ; alt : hauteur de vol ; lieu : où il séjourne.
  const FACONS = {
    machaon: { k: 4, v: 1.15, alt: 1, lieu: 'fleur' }, paon: { k: 4, v: 1.15, alt: .95, lieu: 'fleur' }, azure: { k: 4, v: .75, alt: .55, lieu: 'fleur' }, nacre: { k: 4, v: .95, alt: .6, lieu: 'fleur' }, apollon: { k: 4, v: 1.05, alt: 1, lieu: 'fleur' },
    bourdon: { k: 4, v: 1.45, alt: .9, lieu: 'fleur' }, libellule: { k: 4, v: 2, alt: 1.3, lieu: 'air' }, calopteryx: { k: 4, v: 1, alt: .6, lieu: 'air' }, leste: { k: 4, v: .9, alt: .6, lieu: 'air' },
    mesange: { k: 5, v: 2.7, alt: 1.8, lieu: 'perche' }, chardonneret: { k: 5, v: 2.7, alt: 2, lieu: 'perche' }, pic: { k: 5, v: 2.9, alt: 2.4, lieu: 'perche' }, rougegorge: { k: 4, v: 2.3, alt: .7, lieu: 'perche' }, martin: { k: 4, v: 3.4, alt: .45, lieu: 'perche', eau: true },
    avocette: { k: 5, v: 2.7, alt: 2.2, lieu: 'sol' },
    grenouille: { k: 3, v: .42, r: .55, lieu: 'sol' }, rousse: { k: 3, v: .42, r: .5, lieu: 'sol' }, pelodyte: { k: 3, v: .36, r: .4, lieu: 'sol' }, crapaud: { k: 3, v: .26, r: .55, lieu: 'sol' },
    herisson: { k: 2, v: .5, r: .75, lieu: 'sol' }, chevreuil: { k: 0, v: .85, r: .9, lieu: 'sol' }, lynx: { k: 1, v: .8, r: .8, lieu: 'sol' }, cerf: { k: 0, v: .95, r: 1, lieu: 'sol' }, chamois: { k: 1, v: .8, r: .8, lieu: 'sol' }
  };
  const PAS = .4, EAU = 1, HORS = 2, LIS = 4, SENT = 8;    // maille ; drapeaux du sol : eau, hors de la parcelle, lisière entre deux milieux, chemin
  const TRONC = 1, GRAND = 2, DUR = 4, CULT = 8;          // drapeaux des obstacles : tronc, houppier bas (grands animaux), objet, culture haute
  const TRONCS = { chene: .34, hetre: .26, saule: .28, aulne: .13, peuplier: .16 }; // rayon du tronc au pied, pour une taille de 1 (flore.js)
  const V4 = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];

  // r : le monde de scene3.js ; o : { faune (données), usure(b), cibles(id, x, z, b), saison(), part() }
  G.mobilite = function (r, o) {
    const g = r.geo, data = o.faune, W = g.W, DP = g.DP, NX = Math.ceil(2 * W / PAS), NZ = Math.ceil(2 * DP / PAS), N = NX * NZ, BIO = D.biomes.map(b => b.id);
    const rnd = RNG(4177 + (g.ile ? 0 : r.mode.length * 31)), entre = (a, b) => a + (b - a) * rnd(), ouvert = b => { const v = r.bvis[b]; return !!v && v.t >= 1 && v.v >= 1; };
    const cx = i => -W + (Math.floor(i / NZ) + .5) * PAS, cz = i => -DP + (i % NZ + .5) * PAS;
    const cel = (x, z) => { const i = Math.floor((x + W) / PAS), j = Math.floor((z + DP) / PAS); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : i * NZ + j; };

    // ---------- la carte des passages : une maille n'est lue que lorsqu'un chemin la touche ----------
    const lu = new Uint16Array(N), bio = new Uint8Array(N), sol = new Float32Array(N), niv = new Float32Array(N), dr = new Uint8Array(N); let ver = 1;
    let obs = new Uint8Array(N), cime = new Float32Array(N), obs2 = new Uint8Array(N), cime2 = new Float32Array(N), bois = new Array(N), bois2 = new Array(N), verO = 0; // bois : le tronc le plus proche d'une maille
    function niveauRiviere(x, z) { // hauteur de l'eau courante au plus près
      const m = r.eau.riviere; if (!m || !(r.eau.streamK > .5)) return -99; const a = m.geometry.attributes.position; let q = 1e9, y = -99;
      for (let i = 0; i < a.count; i += 2) { const dx = (a.getX(i) + a.getX(i + 1)) / 2 - x, dz = (a.getZ(i) + a.getZ(i + 1)) / 2 - z, d = dx * dx + dz * dz; if (d < q) { q = d; y = a.getY(i); } }
      return y;
    }
    function lire(c) {
      if (lu[c] === ver) return; lu[c] = ver;
      const x = cx(c), z = cz(c), h = r.terrain.hauteur(x, z), b = g.biomeAt(x, z); let f = 0, n = -99;
      if (g.sdBox(x, z) > -.9) f |= HORS;
      if (g.pond && g.dPond(x, z) < 3.7 && h < WATER_Y + .12) { f |= EAU; if (r.eau.pondK > .5 && g.dPond(x, z) < 3.45) n = WATER_Y; }
      if (g.stream) { const d = g.dStream(x, z); if (d < 1) { const y = niveauRiviere(x, z); if (d < .55 || h < y + .08) f |= EAU; if (d < .85) n = Math.max(n, y); } }
      if (g.rive(x, z) > 5.2 && (h < G.EAU + .1 || g.dChenal(x, z) < .62)) { f |= EAU; n = Math.max(n, G.EAU); }
      if (r.eau.tourbe && r.eau.peatK > .5 && b === 'tourbiere' && h < -.09) { f |= EAU; n = Math.max(n, r.eau.tourbe.position.y); }
      if (g.dPath(x, z) < .6) f |= SENT;
      if (g.ile) for (let k = 0; k < 8; k += 2) if (g.biomeAt(x + V4[k] * 1.3, z + V4[k + 1] * 1.3) !== b) { f |= LIS; break; }
      bio[c] = BIO.indexOf(b); sol[c] = h; niv[c] = n; dr[c] = f;
    }
    // surface où un amphibien ou un insecte peut se tenir : le sol, ou l'eau
    const surface = (x, z) => { const h = r.terrain.hauteur(x, z), c = cel(x, z); if (c < 0) return h; lire(c); return Math.max(h, niv[c]); };

    // ----- obstacles : arbres, arbustes, objets et cultures des champs ; relevé étalé, une espèce ou un tableau par image -----
    let releve = null, signe = '', tSigne = 0;
    const signature = () => { let s = ''; for (const e of r.liste) if (e.kind === 'plante') s += e.inst.length + ','; for (const b in r.bvis) s += ouvert(b) ? 1 : 0; s += r.terrain.mtK >= 1 ? 'm' : ''; const P = r.agr && r.agr.donnees; if (P) for (const b in P) { const S = P[b].S; s += b + (S ? S.m + S.s + Math.round((S.e || 0) * 20) + (P[b].D ? P[b].D.obst.length : 0) : ''); } return s; };
    function tache(x, z, ray, f) { const i0 = Math.max(0, Math.floor((x - ray + W) / PAS)), i1 = Math.min(NX - 1, Math.floor((x + ray + W) / PAS)), j0 = Math.max(0, Math.floor((z - ray + DP) / PAS)), j1 = Math.min(NZ - 1, Math.floor((z + ray + DP) / PAS)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = i * NZ + j; f(c, Math.hypot(cx(c) - x, cz(c) - z)); } }
    function noter(q) { // une étape du relevé ; rend vrai à la fin
      const e = r.liste[q.i++];
      if (e) {
        if (e.kind !== 'plante' || e.def.hauteur < .45 || !ouvert(e.bio)) return false;
        const rayon = TRONCS[e.id] || (e.def.type === 'arbre' ? .2 : .1), arbre = e.def.type === 'arbre', lig = arbre || e.def.type === 'arbuste';
        for (const it of e.inst) {
          const em = e.def.emprise * it.sc, h = e.def.hauteur * it.sc, y = it.y + h, t = lig ? rayon * it.sc + .18 : 0, gr = arbre ? t + .24 : lig ? Math.max(t + .1, em * .48) : 0;
          tache(it.x, it.z, Math.max(em, gr, lig ? 1.1 : 0), (c, d) => { if (d < em) cime2[c] = Math.max(cime2[c], y); if (lig && d < t) obs2[c] |= TRONC; if (lig && d < gr) obs2[c] |= GRAND; if (lig && d < 1.1) { const q = bois2[c]; if (!q || Math.hypot(q.x - cx(c), q.z - cz(c)) > d) bois2[c] = { x: it.x, z: it.z, r: rayon * it.sc }; } });
        }
        return false;
      }
      if (q.i === r.liste.length + 1) { for (const p of r.terrain.rochesSol || []) tache(p.x, p.z, p.s * 1.15 + .3, (c, d) => { if (d < p.s * 1.15 + .12) obs2[c] |= DUR; if (d < p.s * 1.15 + .3) obs2[c] |= GRAND; }); return false; }
      const A = r.agr; if (!A) return true;
      const P = A.donnees; for (const b in P) { const L = P[b].D && P[b].D.obst; if (L) for (let i = 0; i < L.length; i += 3) tache(L[i], L[i + 1], L[i + 2] + .35, (c, d) => { if (d < L[i + 2] + .2) obs2[c] |= DUR; else obs2[c] |= GRAND; }); }
      const X = A.terres, S = P.friche && P.friche.S; // cultures hautes de la friche : du semis levé à la moisson
      if (X && X.tex && S && S.m && S.s < 2) { const I = X.tex.image, tw = I.width, th = I.height / 4, n1 = tw * th * 4; for (let c = 0; c < N; c++) { const k = (Math.min(th - 1, Math.floor((cz(c) + DP) / (2 * DP) * th)) * tw + Math.min(tw - 1, Math.floor((cx(c) + W) / (2 * W) * tw))) * 4; if (I.data[n1 + k + 3] > 127 && I.data[n1 * 3 + k] > 127) obs2[c] |= CULT; } }
      return true;
    }
    function commencer() { releve = { i: 0 }; obs2.fill(0); cime2.fill(-99); bois2.fill(null); }
    function relever(tout) {
      if (!releve) commencer();
      do { if (noter(releve)) { [obs, obs2] = [obs2, obs]; [cime, cime2] = [cime2, cime]; [bois, bois2] = [bois2, bois]; releve = null; verO++; ver++; sansVoie.clear(); return; } } while (tout);
    }

    // ---------- coût d'une maille pour une classe : infini = infranchissable ----------
    const usB = {}, sansVoie = new Map(); // trajets sans passage : abandonnés après trois lieux essayés, jusqu'au prochain changement du terrain
    function cout(k, c, M) {
      lire(c); const f = dr[c], b = BIO[bio[c]], ob = obs[c]; if (f & HORS) return Infinity;
      const us = usB[b] || 0;
      if (k === 4) { const h = cime[c] - sol[c] - M.F.alt; return (h > 0 ? 1 + Math.min(6, h * 2.5) : 1) * (ouvert(b) ? 1 : 3) * (1 + us) * (M.F.eau && f & EAU ? .4 : 1) * (1 + Math.max(0, sol[c]) * .3); }
      if (!ouvert(b) || ob & (TRONC | DUR)) return Infinity;
      if (f & EAU && k !== 3) return Infinity;
      if (k < 2) { /* entre deux arbres serrés : possible, mais à éviter */ return (ob & GRAND ? 7 : 1) * (ob & CULT ? 5 : 1) * (f & LIS ? .75 : 1) * (f & SENT ? 1.25 : 1) * (1 + 2 * us); }
      if (k === 2) return (ob & CULT ? 3 : 1) * (b === 'bocage' ? .55 : f & LIS ? .75 : ob & GRAND ? .8 : 1.15) * (f & SENT ? 1.4 : 1) * (1 + 2 * us);
      return (ob & CULT ? 2 : 1) * (f & EAU ? .85 : 1) * (b === 'bocage' ? .85 : 1) * (f & SENT ? 1.3 : 1) * (1 + 2 * us);
    }
    const PENTE = [1.7, 2.3, 1, 1.2, 99], libre = (M, x, z) => { const c = cel(x, z); if (c < 0 || cout(M.F.k, c, M) === Infinity) return false; const t = M.F.k < 4 && bois[c]; return !t || (x - t.x) * (x - t.x) + (z - t.z) * (z - t.z) > (t.r + .05) * (t.r + .05); };
    const large = (M, x, z) => libre(M, x, z) && !(M.F.k < 2 && obs[cel(x, z)] & GRAND);
    const degage = (M, x, z, ray) => { if (!large(M, x, z)) return false; for (let a = 0; a < 8; a++) if (!large(M, x + Math.cos(a * TAU / 8) * ray, z + Math.sin(a * TAU / 8) * ray)) return false; return true; };

    // ---------- recherche de chemin (A*), étalée : au plus quelques dizaines de mailles et une demi-milliseconde par image ----------
    const gg = new Float32Array(N), vient = new Int32Array(N), vuA = new Uint16Array(N), clos = new Uint16Array(N), tas = new Int32Array(N * 4), cle = new Float32Array(N * 4);
    let nt = 0, tour = 0, job = null; const file = [];
    function empile(c, p) { if (nt >= tas.length) return; let i = nt++; while (i > 0) { const q = i - 1 >> 1; if (cle[q] <= p) break; tas[i] = tas[q]; cle[i] = cle[q]; i = q; } tas[i] = c; cle[i] = p; }
    function depile() { const t = tas[0], c = tas[--nt], p = cle[nt]; let i = 0; for (;;) { let q = i * 2 + 1; if (q >= nt) break; if (q + 1 < nt && cle[q + 1] < cle[q]) q++; if (cle[q] >= p) break; tas[i] = tas[q]; cle[i] = cle[q]; i = q; } tas[i] = c; cle[i] = p; return t; }
    function demander(M, x0, z0, x1, z1, fini) { const q = { M, x0, z0, x1, z1, fini, a: cel(x0, z0), b: cel(x1, z1), pret: false }; if (q.a < 0 || q.b < 0) { fini(null); return null; } file.push(q); return q; }
    function chercher(max, ms) {
      const t0 = performance.now(); let n = 0;
      while (n < max) {
        if (!job) { job = file.shift(); if (!job) return; if (job.annule) { job = null; continue; } if (++tour > 65000) { tour = 1; vuA.fill(0); clos.fill(0); } nt = 0; job.v = ver; gg[job.a] = 0; vuA[job.a] = tour; vient[job.a] = -1; empile(job.a, 0); }
        const J = job, k = J.M.F.k, bx = cx(J.b), bz = cz(J.b), mini = k === 2 ? .55 : k === 4 && J.M.F.eau ? .4 : .75; let fin = 0;
        if (J.annule) { job = null; continue; }
        if (J.v !== ver) { file.unshift(J); job = null; continue; } // la carte a changé : on recommence
        for (; n < max && !fin; n++) {
          if (!nt) { fin = 2; break; } const c = depile(); if (clos[c] === tour) { continue; } clos[c] = tour; if (c === J.b) { fin = 1; break; }
          const i = Math.floor(c / NZ), j = c % NZ, hc = (lire(c), sol[c]), prof = V4.length;
          for (let q = 0; q < prof; q += 2) {
            const i2 = i + V4[q], j2 = j + V4[q + 1]; if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NZ) continue; const d = i2 * NZ + j2; if (clos[d] === tour) continue;
            const w = cout(k, d, J.M); if (w === Infinity) continue; const diag = q >= 8; if (diag && k !== 4 && (cout(k, i2 * NZ + j, J.M) === Infinity || cout(k, i * NZ + j2, J.M) === Infinity)) continue;
            const l = diag ? PAS * 1.4142 : PAS, p = Math.abs(sol[d] - hc) / l; if (p > PENTE[k] && !(dr[d] & EAU)) continue;
            const nv = gg[c] + l * w * (1 + (k === 4 ? 0 : p * (k === 1 ? .5 : 1.6))); if (vuA[d] === tour && gg[d] <= nv) continue; gg[d] = nv; vuA[d] = tour; vient[d] = c; empile(d, nv + Math.hypot(cx(d) - bx, cz(d) - bz) * mini);
          }
          if ((n & 3) === 3 && performance.now() - t0 > ms) { n = max; break; }
        }
        if (!fin) return;
        job = null; if (fin === 2) { J.fini(null); continue; }
        const L = []; for (let c = J.b; c >= 0; c = vient[c]) L.push(cx(c), cz(c)); if (L.length === 2) L.push(J.x0, J.z0); const m = L.length / 2, X = new Float32Array(m), Z = new Float32Array(m); for (let i = 0; i < m; i++) { X[i] = L[(m - 1 - i) * 2]; Z[i] = L[(m - 1 - i) * 2 + 1]; }
        X[0] = J.x0; Z[0] = J.z0; X[m - 1] = J.x1; Z[m - 1] = J.z1; J.fini(tracer(J.M, X, Z, true)); return; // le reste attend l'image suivante
      }
    }
    // sec : le segment reste hors de l'eau dans toutes les mailles qu'il traverse, même en coin. Un virage arrondi coupait sinon un bout de berge.
    const mouille = (x, z) => { const c = cel(x, z); if (c < 0) return true; lire(c); return !!(dr[c] & EAU); }, TR = [];
    function sec(M, x, z, a, b) {
      if (M.F.k === 3) return true; TR.length = 0; TR.push(0, 1);
      for (const [p, q, o] of [[x, a, W], [z, b, DP]]) { const u = (p + o) / PAS, v = (q + o) / PAS; for (let n = Math.ceil(Math.min(u, v)); n <= Math.max(u, v); n++) if (u !== v) TR.push((n - u) / (v - u)); } // là où il change de maille
      TR.sort((m, n) => m - n); for (let i = 1; i < TR.length; i++) { const k = (TR[i] + TR[i - 1]) / 2; if (mouille(x + (a - x) * k, z + (b - z) * k)) return false; } return true;
    }
    const voie = (M, x, z, a, b) => libre(M, (x + a) / 2, (z + b) / 2) && sec(M, x, z, a, b);
    // Des mailles à une courbe : quelques passes de lissage, refusées là où elles mèneraient dans un obstacle. S : distance parcourue ; Y : hauteur du vol.
    function tracer(M, X, Z, liss) {
      const n = X.length; if (n < 2) return null;
      if (liss) for (let p = 0; p < 10; p++) for (let i = 1; i < n - 1; i++) { const x = (X[i - 1] + X[i] * 2 + X[i + 1]) / 4, z = (Z[i - 1] + Z[i] * 2 + Z[i + 1]) / 4; if (M.F.k === 4 || libre(M, x, z) && voie(M, x, z, X[i - 1], Z[i - 1]) && voie(M, x, z, X[i + 1], Z[i + 1])) { X[i] = x; Z[i] = z; } }
      if (M.F.k < 4) for (let p = 0; p < 2; p++) for (let i = 1; i < n - 1; i++) { // passe au large des troncs, au plus juste
        const c = cel(X[i], Z[i]), t = c >= 0 && bois[c]; if (!t) continue; const dx = X[i] - t.x, dz = Z[i] - t.z, d = Math.hypot(dx, dz) || .01, m = t.r + (M.F.k < 2 ? .14 : .06); if (d >= m) continue; const x = t.x + dx / d * m, z = t.z + dz / d * m; if (libre(M, x, z) && sec(M, x, z, X[i - 1], Z[i - 1]) && sec(M, x, z, X[i + 1], Z[i + 1])) { X[i] = x; Z[i] = z; }
      }
      const S = new Float32Array(n), C = { X, Z, S, Y: null, n, L: 0, i: 0 }; for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); C.L = S[n - 1]; if (C.L < .05) return null;
      if (M.F.k >= 4) { // altitude : au-dessus du relief et de la végétation, puis adoucie
        const A = new Float32Array(n), Y = C.Y = new Float32Array(n), F = M.F, alt = F.alt * Math.min(1, .25 + C.L / 9); // un court trajet se fait plus bas
        for (let i = 0; i < n; i++) { const c = cel(X[i], Z[i]), h = surface(X[i], Z[i]); A[i] = Math.max(h + alt, c >= 0 && cime[c] > h ? cime[c] + .35 : -99); }
        const e = F.k === 5 ? 2.2 : 1.1; for (let i = 0; i < n; i++) { let m = A[i]; for (let j = i - 1; j >= 0 && S[i] - S[j] < e; j--) m = Math.max(m, A[j]); for (let j = i + 1; j < n && S[j] - S[i] < e; j++) m = Math.max(m, A[j]); Y[i] = m; }
        for (let p = 0; p < 6; p++) for (let i = 1; i < n - 1; i++) Y[i] = Math.max(A[i], (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4);
        for (let i = 1; i < n; i++) Y[i] = Math.max(Y[i], Y[i - 1] - (S[i] - S[i - 1]) * 1.1); for (let i = n - 2; i >= 0; i--) Y[i] = Math.max(Y[i], Y[i + 1] - (S[i + 1] - S[i]) * 1.1); // pente de vol crédible
      }
      return C;
    }
    function ligneDroite(M, x0, z0, x1, z1) { // vol direct, un peu cintré
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(3, Math.ceil(L / .5)), X = new Float32Array(n + 1), Z = new Float32Array(n + 1), q = L * entre(-.14, .14);
      for (let i = 0; i <= n; i++) { const k = i / n, b = Math.sin(k * Math.PI) * q; X[i] = lerp(x0, x1, k) - (z1 - z0) / L * b; Z[i] = lerp(z0, z1, k) + (x1 - x0) / L * b; } return tracer(M, X, Z, false);
    }

    // ---------- lieux de séjour ----------
    const LIEU = { // conditions propres à une espèce dans un milieu
      'crapaud mare': (x, z) => g.dPond(x, z) > 2.9 && g.dPond(x, z) < 3.75, 'grenouille mare': (x, z) => g.dPond(x, z) < 3.3, 'rousse mare': (x, z) => g.dPond(x, z) > 2.7,
      'libellule mare': (x, z) => g.dPond(x, z) < 2.6, 'calopteryx ripisylve': (x, z) => g.dStream(x, z) < 1.2, 'martin ripisylve': (x, z) => g.dStream(x, z) < 1.7, 'martin marais': (x, z) => g.dChenal(x, z) < 1.3,
      'leste marais': (x, z, h) => g.rive(x, z) < 9 && h > -.4, 'pelodyte marais': (x, z, h) => g.rive(x, z) < 8.6 && h > -.36, 'grenouille marais': (x, z, h) => g.rive(x, z) < 9 && h > -.4,
      'avocette marais': (x, z, h) => h > -.56 && h < -.38 && g.sdBox(x, z) < -1.6, 'chamois montagne': (x, z, h) => h > .9 * g.hm && h < 3 * g.hm, 'apollon montagne': (x, z, h) => h > .8 * g.hm && h < 2.6 * g.hm, 'cerf montagne': (x, z, h) => h < 1.6 * g.hm
    };
    const doux = (M, x, z) => { const h = r.terrain.hauteur, m = M.F.k === 1 ? 1.3 : .6; return Math.abs(h(x + .5, z) - h(x - .5, z)) < m && Math.abs(h(x, z + .5) - h(x, z - .5)) < m; }; // un endroit où l'on tient debout
    // Un lieu du milieu b, à la distance voulue de l'animal (d0 à d1) ; null si rien ne convient. { x, y, z, b, cibles }
    // ms : temps accordé ; la recherche rend alors undefined tant qu'elle n'est pas finie, et reprend à l'appel suivant (M.rech)
    function lieu(M, b, d0, d1, ms) {
      const t0 = performance.now();
      const p = M.it.o.position, F = M.F, id = M.id, bb = r.bbox[b]; if (!bb) return null; const test = LIEU[id + ' ' + b], re = ms && M.rech && M.rech.b === b ? M.rech : { b, L: [], q: 0 }, L = re.L; M.rech = null;
      const garde = (x, y, z, nu) => { const d = Math.hypot(x - p.x, z - p.z), e = d < d0 ? (d0 - d) * 4 : d > d1 ? d - d1 : 0; L.push({ x, y, z, b, e: e + rnd() * 3, nu }); };
      if (!re.q) if (F.lieu === 'fleur' || F.lieu === 'perche' || id === 'grenouille' && b === 'mare') {
        const veut = F.lieu === 'fleur' ? 'herbe' : F.lieu === 'perche' ? 'bois' : 'flottante', S = r.liste.filter(s => s.kind === 'plante' && s.bio === b && s.inst.length && (veut === 'bois' ? s.def.type === 'arbre' || s.def.type === 'arbuste' && s.def.hauteur > 1 : s.def.type === veut));
        for (let q = 0; q < 14 && S.length; q++) { const s = S[Math.floor(rnd() * S.length)], i = s.inst[Math.floor(rnd() * s.inst.length)], c = cel(i.x, i.z); if (c < 0) continue; if (veut === 'herbe') garde(i.x, surface(i.x, i.z), i.z); else garde(i.x, veut === 'bois' ? i.y + s.def.hauteur * i.sc * (s.def.type === 'arbre' ? .84 : .9) : i.y + .012, i.z); }
      }
      if (!L.length || re.q) for (let q = re.q; q < 160 && L.length < 7 && !(q > 90 && L.length); q++) {
        if (ms && performance.now() - t0 > ms) { re.q = Math.max(1, q); M.rech = re; return undefined; }
        const x = lerp(bb.x0, bb.x1, rnd()), z = lerp(bb.z0, bb.z1, rnd()), c = cel(x, z); if (c < 0) continue; lire(c); if (BIO[bio[c]] !== b || dr[c] & HORS) continue; const h = r.terrain.hauteur(x, z);
        if (test && !test(x, z, h) || dr[c] & EAU && !(test && (F.lieu === 'air' || F.k === 3 || F.lieu === 'sol'))) continue; if (F.k < 4 && (dr[c] & SENT || obs[c] & CULT || !degage(M, x, z, q < 90 ? F.r : .35) || !doux(M, x, z))) continue; garde(x, F.k === 5 && F.lieu === 'sol' ? h : surface(x, z), z);
      }
      if (!L.length) return null; L.sort((u, v) => u.e - v.e); const q = L[0]; q.cibles = o.cibles(id, q.x, q.z, b); return q;
    }
    // Un abri, tout près : pied d'un arbuste, d'un arbre ou d'une touffe ; l'eau pour un amphibien qui s'y trouve.
    function abri(M) {
      const p = M.it.o.position, c0 = cel(p.x, p.z);
      if (M.F.k === 3 && c0 >= 0 && niv[c0] > -90) return { x: p.x, z: p.z, y: p.y, b: M.b, ici: true, plonge: true };
      let q = null, m = 1e9; for (const s of r.liste) { if (s.kind !== 'plante' || !ouvert(s.bio) || s.def.hauteur < .3) continue; const lig = s.def.type === 'arbre' || s.def.type === 'arbuste'; for (const i of s.inst) { const d = Math.hypot(i.x - p.x, i.z - p.z) * (lig ? 1 : 1.8); if (d < m && d < 26) { m = d; q = { i, s, lig }; } } }
      if (!q) return { x: p.x, z: p.z, y: p.y, b: M.b, ici: true };
      const ray = q.lig ? .34 * q.i.sc + .2 : .12; let a = Math.atan2(p.x - q.i.x, p.z - q.i.z); for (let k = 0; k < 9; k++) { const w = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .7, x = q.i.x + Math.sin(w) * ray, z = q.i.z + Math.cos(w) * ray; if (M.F.k >= 4 || libre(M, x, z)) return { x, z, y: surface(x, z) + (M.F.k >= 4 ? .08 : 0), b: M.b }; }
      return { x: p.x, z: p.z, y: p.y, b: M.b, ici: true };
    }

    // ---------- présence et choix d'un trajet ----------
    // Ce que l'espèce fait à cette saison. Un « discret » dont la migration de reproduction tombe en fin d'hiver redevient actif dans le dernier tiers de la saison.
    const fin = M => { const q = o.part(); return o.saison() === 3 && M.F.k === 3 && q != null && q > .62 && M.m.trajets.some(t => t.motif === 'reproduction' && t.saison.indexOf(3) >= 0); };
    const presence = M => { const p = M.m.presence ? M.m.presence[o.saison()] : 'actif'; return p === 'discret' && fin(M) ? 'actif' : p || 'actif'; };
    // heure : un animal du jour ne voyage pas la nuit ; un animal de la nuit voyage rarement le jour ; aube et crépuscule comptent pour les deux
    let nuit = 0, pluie = 0; const heure = (m, M) => m === 'jour' ? nuit > .5 ? 0 : 1 : m === 'nuit' ? nuit > .5 ? 1 : M.F.k >= 4 ? 0 : .35 : 1;
    function possibles(M, s, tout) {
      const L = []; let w = 0; if (!g.ile) return { L, w }; const tard = s !== 3 || M.m.presence && M.m.presence[3] === 'actif' || tout || fin(M);
      for (const t of M.m.trajets || []) { if (t.de !== M.b || t.saison.indexOf(s) < 0 || !ouvert(t.vers) || !tard) continue; const p = (t.part || .3) * (tout ? 1 : heure(t.moment, M)) * (1 - .85 * (usB[t.vers] || 0)); if (p <= 0 || !tout && sansVoie.get(M.id + ' ' + M.b + ' ' + t.vers) > 2) continue; w += p; L.push({ t, p }); }
      return { L, w };
    }
    const tirer = (L, w) => { let x = rnd() * w; for (const q of L) { x -= q.p; if (x <= 0) return q.t; } return L[L.length - 1].t; };
    function planifier(M) { // choisit où aller et demande le chemin
      if (M.plan) return; let c = M.choix;
      if (!c) { const { L, w } = possibles(M, o.saison(), false), us = usB[M.b] || 0, p = M.suivi ? 1 : Math.min(.9, w * 1.15 + us * .3); c = M.choix = { t: w > 0 && rnd() < p ? tirer(L, w) : null }; }
      let t = c.t, l = null;
      if (t) { l = lieu(M, t.vers, 5, 16, .4); if (l === undefined) return; if (!l) { c.t = null; return; } }
      else { if (heure(M.m.moment, M) <= 0 || pluie > .5 && M.F.k === 4) { M.choix = null; M.t = entre(20, 50); return; } l = lieu(M, M.b, 2.5, 8, .4); if (l === undefined) return; }
      M.choix = null;
      if (!l) { M.t = entre(15, 40); return; }
      tracerVers(M, l, () => { if (t) { const q = M.id + ' ' + M.b + ' ' + t.vers; sansVoie.set(q, (sansVoie.get(q) || 0) + 1); } M.t = Math.max(M.t, entre(9, 25)); });
    }
    function tracerVers(M, l, rate) {
      const p = M.it.o.position, q = M.plan = { l, C: null, job: null }, ok = C => { if (M.plan !== q) return; if (C) q.C = C; else { M.plan = null; rate(); } };
      if (M.F.k === 5) ok(ligneDroite(M, p.x, p.z, l.x, l.z)); else q.job = demander(M, p.x, p.z, l.x, l.z, ok);
    }
    const annuler = M => { M.choix = M.rech = null; if (M.plan) { if (M.plan.job) M.plan.job.annule = true; M.plan = null; } };

    // ---------- vie d'un animal ----------
    // etat : 'sejour' (t secondes encore), 'route', 'entre' (il disparaît dans son abri), 'cache', 'sort' (il en ressort)
    const ruban = creerRuban(); let suivi = null, sPrec = -1, occupe = false, tourA = 0, tB = 0;
    function adopter(it) {
      const F = FACONS[it.sp.id], m = data && data[it.sp.id]; if (!F || !m) return;
      const M = it.mob = { it, id: it.sp.id, F, m, b: it.sp.bio, etat: 'sejour', t: entre(5, 45), plan: null, C: null, s: 0, but: null, kc: 1, cache: false, a: it.a, voy: { cap: 0, vit: F.v, v: 0, f: 0, eau: false, attend: false, monte: 0 }, ta: 0, att: 0, reste: 0, suivi: false, vy: 0 };
      if (F.k !== 5 || F.lieu !== 'sol') { const h0 = it.opt.hauteurSol; if (F.k >= 3) it.opt.hauteurSol = (x, z) => Math.max(h0(x, z), surface(x, z)); }
      if (F.k < 3) it.opt.libre = (x, z) => libre(M, x, z) && doux(M, x, z);
      if (F.k === 3) it.opt.libre = (x, z) => libre(M, x, z);
      it.kc = 1;
    }
    function poserA(M, l) { // place l'animal sans trajet : à l'arrivée dans un monde, ou en « moins d'animations »
      const it = M.it; annuler(M); if (!M.enRoute) it.a.partir(M.voy); it.o.position.set(l.x, l.y, l.z); arriver(M, l);
    }
    function arriver(M, l) {
      const it = M.it; M.enRoute = false; it.opt.cibles = l.cibles || []; it.a.arriver(l.y); it.x = l.x; it.y = l.y; it.z = l.z; M.b = l.b; M.C = null; M.but = null; M.voy.f = 0; M.voy.attend = false; M.etat = 'sejour';
      M.t = M.suivi ? entre(7, 12) : M.b === it.sp.bio ? entre(35, 95) : entre(25, 60); if (M.suivi) ruban.cacher();
    }
    function partir(M) {
      const q = M.plan, it = M.it; M.plan = null; it.a.partir(M.voy); M.enRoute = true; M.C = entrer(M, q.C); M.s = 0; M.but = q.l; M.etat = 'route'; M.yv = it.o.position.y; M.reste = M.yv - r.terrain.hauteur(it.o.position.x, it.o.position.z); if (M.C.Y) decoller(M.C, it.o.position.y, q.l.y); M.ta = 0; if (M.suivi) ruban.tracer(M.C, surface);
    }
    function bete(x, z, ray) { const H = r.agr && r.agr.HERD; if (H) for (const n in H) for (const a of H[n].L) if (!a.part && Math.hypot(a.x - x, a.z - z) < ray + (a.ray || .6)) return true; return false; }
    function avancer(M, dt) {
      const C = M.C, V = M.voy, o3 = M.it.o, vol = M.F.k >= 4; let v = M.it.o.visible === false ? V.vit * .6 : V.v; /* trop loin pour être dessiné : il avance quand même */
      if (vol) v *= Math.max(.3, Math.min(1, M.s * .8 + .3, (C.L - M.s) * .7)); else v *= clamp((C.L - M.s) * 3, .25, 1);
      M.s = Math.min(C.L, M.s + v * dt); while (C.i < C.n - 2 && C.S[C.i + 1] < M.s) C.i++;
      const i = C.i, k = clamp((M.s - C.S[i]) / Math.max(1e-5, C.S[i + 1] - C.S[i]), 0, 1), x = lerp(C.X[i], C.X[i + 1], k), z = lerp(C.Z[i], C.Z[i + 1], k); let j = i; const vise = M.s + (vol ? .9 : .5); while (j < C.n - 2 && C.S[j + 1] < vise) j++;
      const kj = clamp((vise - C.S[j]) / Math.max(1e-5, C.S[j + 1] - C.S[j]), 0, 1), ax = lerp(C.X[j], C.X[j + 1], kj) - x, az = lerp(C.Z[j], C.Z[j + 1], kj) - z; if (ax * ax + az * az > 1e-4) V.cap = Math.atan2(ax, az) - o3.rotation.y;
      let y; V.f = clamp(Math.min(M.s, C.L - M.s) / 1.4, 0, 1);
      if (vol) { // montée au départ, descente vers l'appui
        y = lerp(C.Y[i], C.Y[i + 1], k); y = Math.max(y, r.terrain.hauteur(x, z)); V.monte = v * dt > 1e-5 ? clamp((y - M.yv) / (v * dt), -1.5, 1.5) : 0; M.yv = y;
      } else if (M.F.k === 3) { const h = surface(x, z), c = cel(x, z); V.eau = c >= 0 && niv[c] > r.terrain.hauteur(x, z) + .03; M.yv += (h - M.yv) * Math.min(1, dt * 9); y = Math.max(M.yv, r.terrain.hauteur(x, z)); }
      else { M.reste *= Math.max(0, 1 - dt * 5); y = r.terrain.hauteur(x, z) + M.reste; } // reste : écart de hauteur au départ, vite rattrapé
      o3.position.set(x, y, z);
      // tous les quarts de seconde : une bête sur le chemin, un arbre planté entre-temps
      if ((M.ta -= dt) <= 0 && !vol) {
        M.ta = .25; const d = M.F.k < 2 ? 1 : .5, l = Math.hypot(ax, az) || 1; V.attend = bete(x + ax / l * d, z + az / l * d, M.F.k < 2 ? .45 : .2); M.att = V.attend ? M.att + .25 : 0;
        let gene = M.att > 4; if (M.verO !== verO) { M.verO = verO; for (let q = i + 1; q < C.n && !gene; q++) gene = !libre(M, C.X[q], C.Z[q]); }
        if (gene && !M.refait) { M.refait = true; const b = M.but; demander(M, x, z, b.x, b.z, C2 => { M.refait = false; if (M.etat !== 'route' || M.but !== b) return; M.att = 0; if (C2) reprendre(M, C2); else if (M.verO === verO && !libre(M, b.x, b.z)) finir(M); }); }
      }
      if (M.s >= C.L - 1e-3 && (M.it.o.visible === false || M.it.a.pret())) { M.it.a.partir(V); finir(M); }
    }
    // Le chemin a été calculé depuis le point de pose, l'animal est un peu à côté : il y entre par le premier point qu'il atteint sans obstacle.
    function entrer(M, C) {
      const p = M.it.o.position, m = Math.min(C.n - 1, 14); let q = 0, d0 = 1e9; for (let i = 0; i <= m; i++) { const d = Math.hypot(C.X[i] - p.x, C.Z[i] - p.z); if (d < d0) { d0 = d; q = i; } }
      const clair = i => { if (M.F.k >= 4) return true; for (let k = 1; k <= 6; k++) if (!libre(M, lerp(p.x, C.X[i], k / 6), lerp(p.z, C.Z[i], k / 6))) return false; return sec(M, p.x, p.z, C.X[i], C.Z[i]); };
      for (let i = Math.min(m, q + 1), n = 0; n < 6 && i <= m; i++, n++) if (clair(i)) { q = i; break; }
      const k = Math.max(1, Math.ceil(Math.hypot(C.X[q] - p.x, C.Z[q] - p.z) / PAS)), n = C.n - q + k, X = new Float32Array(n), Z = new Float32Array(n);
      for (let i = 0; i < k; i++) { X[i] = lerp(p.x, C.X[q], i / k); Z[i] = lerp(p.z, C.Z[q], i / k); } X.set(C.X.subarray(q), k); Z.set(C.Z.subarray(q), k); return tracer(M, X, Z, true) || tracer(M, new Float32Array([p.x, p.x + .06]), new Float32Array([p.z, p.z]), false); // déjà arrivé
    }
    // raccorde l'altitude au départ et à l'arrivée : ni montée ni descente à pic
    function decoller(C, y0, y1) {
      const Y = C.Y, S = C.S, n = C.n, P = 1.35; for (let i = 0; i < n; i++) { const a = S[i], b = C.L - S[i]; Y[i] = Math.max(Math.min(Y[i], y0 + a * P, y1 + b * P), y0 - a * P, y1 - b * P); }
      Y[0] = y0; Y[n - 1] = y1; for (let p = 0; p < 4; p++) for (let i = 1; i < n - 1; i++) Y[i] = (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4;
      for (let i = 1; i < n - 1; i++) { const a = S[i] * 1.5, b = (C.L - S[i]) * 1.5; Y[i] = Math.max(Math.min(Y[i], y0 + a, y1 + b), y0 - a, y1 - b); }
    }
    function reprendre(M, C) { M.C = entrer(M, C); M.s = 0; if (M.suivi) ruban.tracer(M.C, surface); }
    function finir(M) {
      const l = M.but, p = M.it.o.position; if (l.abri) { M.etat = 'entre'; M.enRoute = true; M.voy.attend = true; M.b = l.b; return; }
      arriver(M, { x: p.x, z: p.z, y: M.F.k >= 4 ? l.y : p.y, b: M.C && M.s < M.C.L - .5 ? BIO[bio[cel(p.x, p.z)]] : l.b, cibles: l.cibles });
    }
    function seCacher(M) { // va vers son abri, puis y disparaît
      annuler(M); const l = abri(M); l.abri = true; M.etat = 'sejour'; const surPlace = () => { l.ici = true; l.x = M.it.o.position.x; l.z = M.it.o.position.z; M.it.a.partir(M.voy); M.voy.attend = true; M.enRoute = true; M.but = l; M.etat = 'entre'; }; if (l.ici) { surPlace(); return; }
      tracerVers(M, l, surPlace);
      M.t = 0;
    }
    function ressortir(M) { M.etat = 'sort'; M.voy.f = M.voy.v = 0; M.voy.attend = true; M.yv = M.it.o.position.y; } // il grandit sur place, à l'origine de son corps, puis reprend sa vie
    function sorti(M) { const p = M.it.o.position; M.kc = 1; arriver(M, { x: p.x, y: surface(p.x, p.z), z: p.z, b: M.but ? M.but.b : M.b, cibles: o.cibles(M.id, p.x, p.z, M.b) }); M.t = entre(12, 30); }
    const accueille = M => !r.bvis[M.it.sp.bio] || ouvert(M.it.sp.bio);
    function vivre(M, dt) {
      const it = M.it; if (it.a !== M.a) { M.a = it.a; if (M.enRoute) it.a.partir(M.voy); } // corps refait (qualité abaissée)
      if (!it.a.partir) return; if (!accueille(M)) return;
      const p = M.presente, s = M.etat;
      const montre = p !== 'discret' || M.id !== 'avocette'; // « peu nombreuse » en automne : elle reste en vue, sans voyager (ses migrations se lisent dans la fiche)
      if (s === 'route') avancer(M, dt);
      else if (s === 'entre') { M.voy.f = 0; M.voy.v = 0; M.kc = Math.max(0, M.kc - dt / 1.1); if (M.but && M.but.plonge) it.o.position.y -= dt * .22; if (M.kc <= 0) { M.etat = 'cache'; M.t = entre(60, 150); if (M.suivi) suivre(null, 'abri'); } }
      else if (s === 'cache') { if (p === 'actif' || p === 'discret') { M.t -= dt; if (M.t <= 0) ressortir(M); }  }
      else if (s === 'sort') { M.kc = Math.min(1, M.kc + dt / 1.1); const q = it.o.position; q.y += (surface(q.x, q.z) - q.y) * Math.min(1, dt * 4); if (M.kc >= 1) sorti(M); }
      else { // séjour
        if (M.montre > 0) { M.montre -= dt; return; }
        M.t -= dt; const partira = p === 'actif' || M.discretVa;
        if (!partira) { if (M.t <= 0 && !M.plan && montre) seCacher(M); }
        else if (M.t < 6 && !M.plan) { if (!occupe) { occupe = true; planifier(M); } } // une recherche de lieu par image, pour tous les animaux
        else if (M.verO !== verO && M.F.k < 3) { M.verO = verO; const q = it.o.position; if (!libre(M, q.x, q.z)) M.t = Math.min(M.t, 1); } // un arbre vient d'être planté sur sa place : il s'en va
        if (M.suivi && M.plan && M.plan.C && ruban.C !== M.plan.C) ruban.tracer(M.plan.C, surface);
        if (M.t <= 0 && M.plan && M.plan.C && (it.o.visible === false || it.a.pret())) { if (M.plan.l.abri || valide(M)) partir(M); else { annuler(M); M.t = 2; } }
      }
      it.kc = M.kc;
    }
    const valide = M => { if (M.F.k >= 4) return true; const C = M.plan.C; for (let i = 1; i < C.n; i++) if (!libre(M, C.X[i], C.Z[i])) return false; return true; };

    // ---------- installation : où chacun se trouve quand on arrive, d'après la saison et les trajets des saisons d'avant ----------
    function installer(tous) {
      for (const it of r.animaux) {
        const M = it.mob; if (!M || !it.a.partir || !accueille(M)) continue; const s = o.saison(), b0 = M.b; annuler(M); if (M.enRoute && M.but && !tous) { const l = M.but; if (!l.abri) { poserA(M, l); continue; } }
        M.b = it.sp.bio; for (const q of [s + 1, s + 1, s + 2, s + 2, s + 3, s + 3, s]) { if (q === s && s === 3 && M.F.k === 3 && !fin(M)) continue; /* l'année écoulée, en raccourci */ const { L, w } = possibles(M, q % 4, true); if (w > 0 && rnd() < .75 && (q !== s || rnd() < .6)) M.b = tirer(L, w).vers; }
        const p = M.presente = presence(M), cache = p === 'absent' || p === 'discret' && it.sp.id !== 'avocette' && rnd() < .65; M.t = entre(4, 45); M.kc = 1; M.etat = 'sejour';
        const b = M.b, bouge = b !== it.sp.bio || b !== b0 || M.enRoute || M.F.k < 3 && !degage(M, it.o.position.x, it.o.position.z, .4); M.b = b0;
        if (bouge) { let l = lieu(M, b, 0, 60); if (l || (l = lieu(M, it.sp.bio, 0, 60))) poserA(M, l); else if (M.enRoute) poserA(M, { x: it.o.position.x, y: surface(it.o.position.x, it.o.position.z), z: it.o.position.z, b: b0 }); }
        if (cache) { const l = abri(M); l.abri = true; if (M.enRoute) it.a.arriver(it.o.position.y); it.a.partir(M.voy); M.enRoute = true; if (!l.ici) it.o.position.set(l.x, l.y, l.z); M.but = l; M.kc = 0; M.etat = 'cache'; M.t = entre(20, 120); }
        it.kc = M.kc;
      }
    }

    // ---------- tracé au sol de l'animal suivi : un ruban, un appel de dessin, 254 triangles au plus ----------
    function creerRuban() {
      const MAX = 128, P = new Float32Array(MAX * 6), S = new Float32Array(MAX * 2), I = []; for (let i = 0; i < MAX - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      let me = null, geo = null; const R = {
        C: null, cacher() { if (me) me.visible = false; R.C = null; },
        tracer(C, haut) {
          if (G.RM) return; R.C = C;
          if (!me) { geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('aS', new T.BufferAttribute(S, 1)); geo.setIndex(I);
            me = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, uniforms: { uS: { value: 0 }, uL: { value: 1 }, uN: G.u.uNuit }, vertexShader: 'attribute float aS; varying float vS; void main(){ vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
              fragmentShader: 'varying float vS; uniform float uS, uL, uN; void main(){ float t = smoothstep( .18, .24, abs( fract( vS * 1.6 ) - .5 ) ), a = t * smoothstep( 0., .5, vS ) * smoothstep( 0., .3, uL - vS ) * ( vS < uS ? .12 : .46 ); gl_FragColor = vec4( mix( vec3( 1., .93, .72 ), vec3( .62, .68, .8 ), uN ), a );\n#include <encodings_fragment>\n}' }));
            me.frustumCulled = false; me.renderOrder = 3; r.grp.add(me); }
          const n = Math.min(MAX, Math.max(2, Math.ceil(C.L / .3) + 1)); let j = 0;
          for (let i = 0; i < n; i++) { const s = C.L * i / (n - 1); while (j < C.n - 2 && C.S[j + 1] < s) j++; const k = clamp((s - C.S[j]) / Math.max(1e-5, C.S[j + 1] - C.S[j]), 0, 1), x = lerp(C.X[j], C.X[j + 1], k), z = lerp(C.Z[j], C.Z[j + 1], k), dx = C.X[j + 1] - C.X[j], dz = C.Z[j + 1] - C.Z[j], l = Math.hypot(dx, dz) || 1, e = .04, nx = -dz / l * e, nz = dx / l * e;
            P[i * 6] = x + nx; P[i * 6 + 1] = haut(x + nx, z + nz) + .07; P[i * 6 + 2] = z + nz; P[i * 6 + 3] = x - nx; P[i * 6 + 4] = haut(x - nx, z - nz) + .07; P[i * 6 + 5] = z - nz; S[i * 2] = S[i * 2 + 1] = s; }
          geo.attributes.position.needsUpdate = geo.attributes.aS.needsUpdate = true; geo.setDrawRange(0, (n - 1) * 6); me.material.uniforms.uL.value = C.L; me.material.uniforms.uS.value = 0; me.visible = true;
        },
        maj(s) { if (me) me.material.uniforms.uS.value = s; }, liberer() { if (me) { r.grp.remove(me); geo.dispose(); me.material.dispose(); me = null; } }
      }; return R;
    }

    // ---------- suivre un animal ----------
    let surFin = null;
    function suivre(it, motif) {
      if (suivi) { suivi.mob.suivi = false; suivi = null; ruban.cacher(); if (!it && surFin) surFin(motif || 'geste'); }
      const M = it && it.mob; if (!M || M.etat === 'cache' || M.etat === 'entre') return false;
      suivi = it; M.suivi = true; if (M.etat === 'sejour') M.t = Math.min(M.t, 3); if (M.etat === 'route') ruban.tracer(M.C, surface); return true;
    }

    for (const it of r.animaux) adopter(it);
    let debut = true;
    const api = {
      installer() { relever(true); for (const b of BIO) usB[b] = o.usure(b) || 0; installer(true); sPrec = o.saison(); debut = false; signe = signature(); },
      maj(dt, ctx) {
        if (!data) return; nuit = ctx.nuit; pluie = ctx.pluie; if (debut || r.introT < 1 && signature() !== signe) api.installer(); // l'arrivée dans un monde : les pieds achetés viennent d'être plantés
        const s = o.saison();
        if ((tSigne -= dt) <= 0) { tSigne = 1.5; for (const b of BIO) usB[b] = o.usure(b) || 0; if (!releve) { const n = signature(); if (n !== signe) { signe = n; if (G.RM) relever(true); else commencer(); } }
          for (const it of r.animaux) if (it.mob) { const M = it.mob, p = presence(M); if (p !== M.presente) { const de = M.presente; M.presente = p; if (de) { if (M.etat === 'cache') M.t = p === 'actif' ? entre(3, 25) : M.t; else if (p !== 'actif' && M.etat === 'sejour') M.t = Math.min(M.t, entre(3, 25)); } } } }
        if (G.RM) { if (s !== sPrec) { sPrec = s; installer(false); } else for (const it of r.animaux) { const M = it.mob; if (M && M.enRoute && M.etat !== 'cache' && M.but) { if (M.but.abri) { it.o.position.set(M.but.x, M.but.y, M.but.z); M.kc = it.kc = 0; M.etat = 'cache'; } else poserA(M, M.but); } } if (suivi) ruban.cacher(); return; }
        if (s !== sPrec) { sPrec = s; tSigne = 0; for (const it of r.animaux) if (it.mob && it.mob.etat === 'sejour') { annuler(it.mob); } }
        if (releve) relever(false); else chercher(60, .5);
        occupe = !!job || !!releve; const n0 = r.animaux.length; tourA = (tourA + 1) % n0; for (let i = 0; i < n0; i++) { const it = r.animaux[(i + tourA) % n0]; if (it.mob) vivre(it.mob, dt); }
        if (suivi) ruban.maj(suivi.mob.etat === 'route' ? suivi.mob.s : 0);
      },
      suivre, suivi: () => suivi, surFin(f) { surFin = f; },
      montrer(it) { 
        const M = it.mob; if (!M || !it.a.partir) return; if (M.presente !== 'actif' || M.etat === 'cache' || M.etat === 'entre') M.montre = 14;
        if (M.etat === 'cache' || M.etat === 'entre') { ressortir(M); if (G.RM) { sorti(M); it.kc = 1; } }
      }, // une rencontre fait sortir l'animal de son abri un moment
      etat(it) { const M = it.mob; return M ? { milieu: M.b, vers: M.etat === 'route' && M.but && !M.but.abri && M.but.b !== M.b ? M.but.b : null, etat: M.etat, visible: M.kc > .5, presence: M.presente } : null; },
      // pour les essais
      essai: { cel, lire: (x, z) => { const c = cel(x, z); if (c < 0) return null; lire(c); return { bio: BIO[bio[c]], eau: !!(dr[c] & EAU), hors: !!(dr[c] & HORS), obs: obs[c], cime: cime[c], sol: sol[c], niv: niv[c] }; }, surface, libre, ruban: () => ruban.C, file: () => file.length + (job ? 1 : 0), sansVoie },
      liberer() { ruban.liberer(); }
    };
    api.essai.route = (it, x0, z0, x1, z1) => { let q; job = null; file.length = 0; demander(it.mob, x0, z0, x1, z1, C => { q = C; }); for (let i = 0; i < 5000 && q === undefined; i++) chercher(1000, 1e9); return q; };
    return api;
  };
  G.mobilite.FACONS = FACONS; G.mobilite.TRONCS = TRONCS;
})();
