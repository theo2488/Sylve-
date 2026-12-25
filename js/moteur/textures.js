// Sylve, moteur 3D : textures peintes dans des canvas (sol, terre, roche, nuages).
(function () {
  'use strict';
  const G = window.SylveGfx, T = window.THREE;
  if (!T) return;
  const { RNG, lisse, lerp, h2 } = G.outils;
  // ---------- textures peintes dans des canvas (reprises de la direction A) ----------
  function toile(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, srgb) {
    const t = new T.CanvasTexture(c); t.encoding = srgb === false ? T.LinearEncoding : T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  // carte de normales déduite de la luminance d'un canvas (tuilable)
  function normales(c, k) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
    const out = toile(w, h), ctx = out.getContext('2d'), img = ctx.createImageData(w, h);
    const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (src[i] * .3 + src[i + 1] * .59 + src[i + 2] * .11) / 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (L(x + 1, y) - L(x - 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, il = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      img.data[i] = (-dx * il * .5 + .5) * 255; img.data[i + 1] = (dy * il * .5 + .5) * 255; img.data[i + 2] = (il * .5 + .5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return texture(out, false);
  }
  function raccord(ctx, w, h, x, y, m, fn) {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const X = x + ox * w, Y = y + oy * h;
      if (X < -m || X > w + m || Y < -m || Y > h + m) continue;
      ctx.save(); ctx.translate(X, Y); fn(ctx); ctx.restore();
    }
  }
  function taches(ctx, w, h, n, r0, r1, cols, alpha, rng) {
    for (let i = 0; i < n; i++) {
      const r = lerp(r0, r1, rng()), col = cols[Math.floor(rng() * cols.length)];
      raccord(ctx, w, h, rng() * w, rng() * h, r, c => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = alpha * (.5 + rng() * .5); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      });
    }
    ctx.globalAlpha = 1;
  }
  function grain(ctx, w, h, n, rng, a) {
    for (let i = 0; i < n; i++) { ctx.fillStyle = rng() < .5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')'; ctx.fillRect(rng() * w, rng() * h, 1 + rng(), 1 + rng()); }
  }
  function texSolHerbe(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(5), k = S / 512;
    x.fillStyle = '#3c4520'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 130, 20 * k, 80 * k, ['#4b5a26', '#2c3517', '#575a2e', '#44401f'], .55, r);
    for (let i = 0; i < 3200 * k; i++) {
      const a = r() * 6.28, l = (4 + r() * 11) * k, cols = ['#5f7a2c', '#4a6424', '#7d8a44', '#2f3d18', '#8c8650'];
      raccord(x, S, S, r() * S, r() * S, 16, q => { q.strokeStyle = cols[Math.floor(r() * 5)]; q.globalAlpha = .55; q.lineWidth = .8 + r() * 1.2; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * l, Math.sin(a) * l); q.stroke(); });
    }
    x.globalAlpha = 1; grain(x, S, S, 5000 * k, r, .06); return c;
  }
  function texTerre(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(8), k = S / 512;
    x.fillStyle = '#6b573d'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 150, 14 * k, 70 * k, ['#7c6849', '#55442d', '#877457', '#4a3b28', '#73623f'], .6, r);
    grain(x, S, S, 14000 * k, r, .1);
    for (let i = 0; i < 260 * k; i++) { // cailloux
      const rx = (1.5 + r() * r() * 8) * k, ry = rx * (.6 + r() * .4), a = r() * 3.14, col = ['#8f8572', '#7c7466', '#9a917f', '#6c6458'][Math.floor(r() * 4)];
      raccord(x, S, S, r() * S, r() * S, 12, q => {
        q.rotate(a); q.fillStyle = 'rgba(30,22,14,.55)'; q.beginPath(); q.ellipse(1.2, 1.6, rx * 1.1, ry * 1.1, 0, 0, 7); q.fill();
        q.fillStyle = col; q.beginPath(); q.ellipse(0, 0, rx, ry, 0, 0, 7); q.fill();
        q.fillStyle = 'rgba(255,255,255,.12)'; q.beginPath(); q.ellipse(-rx * .25, -ry * .3, rx * .5, ry * .4, 0, 0, 7); q.fill();
      });
    }
    for (let i = 0; i < 90 * k; i++) { // brindilles
      const a = r() * 6.28, l = (8 + r() * 22) * k;
      raccord(x, S, S, r() * S, r() * S, 30, q => { q.strokeStyle = r() < .5 ? '#3b2e1e' : '#9a8a68'; q.globalAlpha = .7; q.lineWidth = 1 + r(); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a) * l * .5 + 3, Math.sin(a) * l * .5, Math.cos(a) * l, Math.sin(a) * l); q.stroke(); });
    }
    x.globalAlpha = 1; return c;
  }
  function texRoche(S) {
    const c = toile(S, S), x = c.getContext('2d'), r = RNG(21), k = S / 512;
    x.fillStyle = '#8c8475'; x.fillRect(0, 0, S, S);
    taches(x, S, S, 120, 20 * k, 110 * k, ['#9d9585', '#746d5e', '#a59e8d', '#827763', '#6a655a'], .6, r);
    for (let i = 0; i < 34; i++) { // strates
      const y0 = r() * S, amp = (3 + r() * 9) * k, ph = r() * 6.28, lw = (.6 + r() * 2.4) * k, f = 1 + Math.floor(r() * 3);
      x.strokeStyle = 'rgba(58,52,44,' + (.25 + r() * .45) + ')'; x.lineWidth = lw; x.beginPath();
      for (let X = 0; X <= S; X += 8) { const Y = y0 + Math.sin(X / S * 6.283 * f + ph) * amp; if (X === 0) x.moveTo(X, Y); else x.lineTo(X, Y); }
      x.stroke();
      x.strokeStyle = 'rgba(210,204,190,.22)'; x.lineWidth = lw * .7; x.beginPath();
      for (let X = 0; X <= S; X += 8) { const Y = y0 + lw + 1 + Math.sin(X / S * 6.283 * f + ph) * amp; if (X === 0) x.moveTo(X, Y); else x.lineTo(X, Y); }
      x.stroke();
    }
    for (let i = 0; i < 80 * k; i++) { // fissures
      let a = 1.2 + r() * .8; const n = 6 + Math.floor(r() * 10);
      raccord(x, S, S, r() * S, r() * S, 90, q => { let qx = 0, qy = 0; q.strokeStyle = 'rgba(40,36,30,' + (.25 + r() * .35) + ')'; q.lineWidth = .5 + r() * 1.3; q.beginPath(); q.moveTo(0, 0); for (let j = 0; j < n; j++) { a += (r() - .5) * 1.2; qx += Math.cos(a) * 9 * k; qy += Math.sin(a) * 9 * k; q.lineTo(qx, qy); } q.stroke(); });
    }
    taches(x, S, S, 60, 4 * k, 16 * k, ['#c2c0a8', '#b59c4c', '#a9ad8e', '#d0cdbb'], .5, r); // lichens
    grain(x, S, S, 42000 * k * k, r, .13); return c;
  }
  const TEX = {};
  // Textures du sol et de la roche, créées une seule fois (taille réduite en qualité basse).
  G.textures = function (qualite) {
    if (TEX.pret) return TEX;
    const S = qualite === 0 ? 256 : 512;
    const cT = texTerre(S), cR = texRoche(S);
    TEX.solHerbe = texture(texSolHerbe(S)); TEX.terre = texture(cT); TEX.roche = texture(cR);
    TEX.terreN = normales(cT, 2.2); TEX.rocheN = normales(cR, 2.6);
    TEX.pret = true; return TEX;
  };
  // bruit doux et répétable pour les ombres de nuages
  let tNu = null;
  function nuages() {
    if (tNu) return tNu; const S = 64, d = new Uint8Array(S * S * 4), V = new Float32Array(S * S); let lo = 9, hi = -9;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0; [[4, .6], [8, .28], [16, .12]].forEach(([c, a], o) => { const X = x / S * c, Y = y / S * c, ix = Math.floor(X), iy = Math.floor(Y), fx = lisse(0, 1, X - ix), fy = lisse(0, 1, Y - iy), g = (i, j) => h2((i % c) + 31 * (o + 1), (j % c) + 17 * o); v += a * lerp(lerp(g(ix, iy), g(ix + 1, iy), fx), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), fx), fy); });
      V[y * S + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    V.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (v - lo) / (hi - lo) * 255; d[i * 4 + 3] = 255; });
    tNu = new T.DataTexture(d, S, S, T.RGBAFormat); tNu.wrapS = tNu.wrapT = T.RepeatWrapping; tNu.minFilter = tNu.magFilter = T.LinearFilter; tNu.needsUpdate = true; return tNu;
  }
  G.tex = { toile, texture, normales, nuages };
})();
