// Pati Savaşı — paylaşılan arazi üretimi (sunucu ve tarayıcı aynı kodu kullanır, böylece aynı "tohum" aynı haritayı verir)
(function (root) {
  'use strict';
  const W = 2200, H = 1000, WATER = 930;
  const THEMES = ['meadow', 'candy', 'snow', 'autumn'];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Haritayı üretir: mask[y*W+x] = 1 ise toprak
  function generate(seed) {
    const R = rng(seed);
    const mask = new Uint8Array(W * H);
    const theme = THEMES[seed % THEMES.length];
    // ana tepe çizgisi: birkaç sinüs dalgasının toplamı
    const waves = [];
    for (let k = 0; k < 4; k++) waves.push({ a: [85, 45, 20, 8][k] * (0.7 + R() * 0.6), f: (Math.PI * 2) / ([1100, 520, 230, 90][k] * (0.8 + R() * 0.4)), p: R() * 10 });
    const base = 600 + R() * 60;
    const h = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      let y = base;
      for (const w of waves) y += Math.sin(x * w.f + w.p) * w.a;
      // kenarlara doğru alçalsın (harita kenarından suya düşülebilsin)
      const e = Math.min(x, W - 1 - x);
      if (e < 160) y += (1 - e / 160) ** 2 * 520;
      h[x] = y;
    }
    // 2-3 boşluk: araziyi adalara böler
    const gaps = 2 + (R() < 0.5 ? 1 : 0);
    for (let g = 0; g < gaps; g++) {
      const cx = W * (g + 1) / (gaps + 1) + (R() - 0.5) * 160, hw = 40 + R() * 55;
      for (let x = Math.max(0, cx - hw * 2 | 0); x < Math.min(W, cx + hw * 2 | 0); x++) {
        const d = Math.abs(x - cx) / hw;
        if (d < 1) h[x] = H + 10;
        else if (d < 2) h[x] = Math.max(h[x], h[x] + (1 - (d - 1)) ** 2 * (H - h[x]));
      }
    }
    for (let x = 0; x < W; x++) {
      const top = Math.max(0, h[x] | 0);
      for (let y = top; y < H; y++) mask[y * W + x] = 1;
    }
    // mağaralar
    const caves = 4 + (R() * 4 | 0);
    for (let i = 0; i < caves; i++) {
      const x = 200 + R() * (W - 400), hx = h[x | 0];
      if (hx > WATER - 80) continue;
      const y = hx + 70 + R() * Math.max(10, WATER - hx - 140);
      const r = 26 + R() * 40;
      for (let k = 0; k < 4; k++) carveRaw(mask, x + (R() - 0.5) * r * 1.6, y + (R() - 0.5) * r * 0.6, r * (0.6 + R() * 0.4));
    }
    // havada asılı platformlar
    const plats = 3 + (R() * 3 | 0);
    for (let i = 0; i < plats; i++) {
      const x = 220 + R() * (W - 440), y = 200 + R() * 220, rw = 60 + R() * 90, rh = 16 + R() * 14;
      for (let yy = Math.max(0, y - rh | 0); yy < Math.min(H, y + rh * 1.6 | 0); yy++)
        for (let xx = Math.max(0, x - rw | 0); xx < Math.min(W, x + rw | 0); xx++) {
          const dx = (xx - x) / rw, dy = (yy - y) / (yy < y ? rh : rh * 1.6);
          if (dx * dx + dy * dy < 1 && h[xx] - yy > 60) mask[yy * W + xx] = 1;
        }
    }
    return { mask, theme, seed };
  }

  function carveRaw(mask, cx, cy, r) {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) mask[y * W + x] = 0;
    }
  }

  const api = { W, H, WATER, THEMES, rng, generate, carve: carveRaw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Terrain = api;
})(typeof self !== 'undefined' ? self : this);
