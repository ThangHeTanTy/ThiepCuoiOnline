// Pháo giấy: giấy đỏ son, vàng kim, chữ 囍 và dây kim tuyến, bắn ở vài khoảnh khắc vui trong thiệp.
// Vẽ bằng một canvas phủ màn hình, không chặn thao tác, tự gỡ bỏ khi giấy đã rơi hết.
(() => {
  const LUONG = 1; // lượng giấy: 1 là như thiết kế, 0.5 là một nửa, 0 là tắt pháo giấy
  if (!LUONG || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const weak = navigator.deviceMemory < 3 || navigator.hardwareConcurrency < 4;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
  const HY = [[8, 10, 92, 10], [25, 2, 25, 22], [75, 2, 75, 22], [14, 22, 86, 22], [13, 30, 37, 43, 1], [63, 30, 87, 43, 1], [4, 60, 96, 60], [18, 49, 21, 55], [32, 49, 29, 55], [68, 49, 71, 55], [82, 49, 79, 55], [13, 68, 37, 94, 1], [63, 68, 87, 94, 1]];
  // mỗi màu giấy có ba sắc: khuất sáng, thường, loé sáng; chia sẵn 24 bậc
  const ramp = (a, b, c) => Array.from({ length: 24 }, (_, i) => { const v = i / 23, k = v < .55 ? v / .55 : (v - .55) / .45, p = v < .55 ? a : b, q = v < .55 ? b : c; return `rgb(${p.map((x, j) => Math.round(x + (q[j] - x) * k)).join()})`; });
  const INK = { vang: ramp([92, 48, 10], [230, 172, 66], [255, 249, 218]), kem: ramp([140, 104, 54], [243, 216, 156], [255, 255, 246]), son: ramp([98, 8, 16], [222, 38, 48], [255, 150, 132]), nga: ramp([168, 138, 108], [255, 240, 214], [255, 255, 255]) };
  const MIX = ['vang', 'vang', 'vang', 'vang', 'kem', 'kem', 'son', 'son', 'son', 'nga'];
  const L = [-.36, -.70, .62]; // hướng sáng: từ trên trái

  let cv = null, g = null, W = 0, H = 0, u = 1, bits = [], tapes = [], flashes = [], queue = [], hys = null, running = false, last = 0, slow = 0, keep = 1;

  function stage() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.className = 'phao-canvas'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); g = cv.getContext('2d');
    size(); addEventListener('resize', size);
    hys = hys || ['#8a5517', '#e6ac42', '#fff1bd'].map(c => { const s = document.createElement('canvas'); s.width = s.height = 72; const k = s.getContext('2d'); k.scale(.72, .72); k.strokeStyle = c; k.lineWidth = 9; k.lineCap = 'square'; HY.forEach(([a, b, d, e, box]) => { k.beginPath(); if (box) k.rect(a, b, d - a, e - b); else { k.moveTo(a, b); k.lineTo(d, e); } k.stroke(); }); return s; });
  }
  function size() { const d = Math.min(devicePixelRatio || 1, weak ? 1.5 : 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.dpr = d; u = clamp(Math.min(W, H) / 390, .9, 1.7); }

  // x, y: miệng pháo; vx, vy: vận tốc (px/giây)
  function bit(x, y, vx, vy, o = {}) {
    const z = rnd(.62, 1.42), hy = Math.random() < (o.hy ?? .05), k = MIX[Math.random() * MIX.length | 0], round = !hy && Math.random() < .16, s = u * z;
    bits.push({ x, y, vx: vx * (.8 + z * .2), vy: vy * (.8 + z * .2), z, ink: INK[k], shiny: k === 'vang' || k === 'kem', hy, round, w: (hy ? 11 : round ? 4.2 : rnd(3, 4.6)) * s, h: (hy ? 11 : round ? 4.2 : rnd(5, 8.6)) * s,
      a: rnd(0, TAU), va: rnd(-2.4, 2.4), b: rnd(0, TAU), vb: rnd(5, 11) * (Math.random() < .5 ? -1 : 1) * (hy ? .55 : 1), ph: rnd(0, TAU), wob: rnd(1.6, 3.1), sw: rnd(26, 62) * s, drag: rnd(2.2, 3) , fall: rnd(.23, .34) * H / Math.sqrt(z) , age: -(o.wait || 0), life: o.life || rnd(3.1, 4) });
  }
  function tape(x, y, vx, vy, wait) { const n = 18; tapes.push({ p: Array.from({ length: n }, () => [x, y]), vx, vy, ink: INK[Math.random() < .7 ? 'vang' : 'son'], ph: rnd(0, TAU), w: rnd(2.3, 3.2) * u, seg: rnd(5.2, 7) * u, amp: rnd(4.5, 7) * u, drag: rnd(2.2, 2.7), fall: rnd(.24, .3) * H, age: -wait, life: rnd(3, 3.7) }); }

  // một phát từ góc dưới (side: -1 trái, 1 phải)
  function cannon(side, n, wait, power = 1) {
    const x0 = side < 0 ? -6 : W + 6, y0 = H * .985, reach = Math.min(W * .56, H * .85);
    flashes.push({ x: x0, y: y0, r: Math.min(W, H) * .42, age: -wait, life: .42 });
    for (let i = 0; i < n; i++) { const v = H * rnd(1.15, 2.75) * power, dir = -side * reach * rnd(.05, 1.85) * 1.5; bit(x0, y0, dir * (.45 + .55 * v / (2.6 * H)), -v, { wait: wait + rnd(0, .09) }); }
    for (let i = 0; i < Math.max(2, n / 18); i++) tape(x0, y0, -side * reach * rnd(.5, 2.1), -H * rnd(1.7, 2.6) * power, wait + rnd(0, .06));
  }
  const many = () => clamp(W * H / 330000, .85, 1.9) * (weak ? .55 : 1) * keep * LUONG;

  function corners(power = 1) { stage(); const n = Math.round(48 * many()); cannon(-1, n, 0); cannon(1, n, .13); if (power > 1) { cannon(-1, Math.round(n * .8), .62, 1.12); cannon(1, Math.round(n * .8), .74, 1.12); } go(); }
  function rain() { stage(); const n = Math.round(74 * many()); for (let i = 0; i < n; i++) bit(rnd(-.02, 1.02) * W, rnd(-60, -14), rnd(-30, 30), H * rnd(.1, .3), { wait: rnd(0, 1.9) ** 1.1, life: 5.2, hy: .1 }); go(); }
  function at(x, y) { stage(); const n = Math.round(44 * many()); flashes.push({ x, y, r: 130 * u, age: 0, life: .4 }); for (let i = 0; i < n; i++) { const t = rnd(-1, 1) * .95, v = H * rnd(.7, 1.85); bit(x + rnd(-8, 8), y - 6, Math.sin(t) * v * .72, -Math.cos(t) * v, { wait: rnd(0, .05), hy: .12, life: rnd(2.8, 3.6) }); } for (let i = 0; i < 4; i++) tape(x, y - 6, rnd(-1, 1) * H * .8, -H * rnd(1.1, 1.7), 0); go(); }
  function go() { if (running) return; running = true; slow = 0; requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); }); }

  function loop(t) {
    const dt = (t - last) / 1000; last = t;
    // máy không theo kịp: bỏ bớt một nửa số mảnh, lần sau cũng bắn ít hơn
    slow = dt > .03 ? slow + 1 : Math.max(0, slow - 1); if (slow > 9) { bits = bits.filter((_, i) => i % 2); keep = Math.max(.35, keep * .6); slow = -20; }
    step(clamp(dt, .001, .04)); draw();
    if (bits.length + tapes.length + flashes.length) requestAnimationFrame(loop); else { running = false; removeEventListener('resize', size); cv.remove(); cv = g = null; }
  }

  function step(dt) {
    for (const o of bits) {
      o.age += dt; if (o.age < 0) continue;
      const e = Math.exp(-o.drag * dt), calm = clamp(1 - Math.abs(o.vy) / (H * .6), 0, 1); // giấy chỉ chao khi đã hết đà
      o.vx *= e; o.vy = o.fall + (o.vy - o.fall) * e; o.ph += o.wob * dt;
      o.x += (o.vx + Math.cos(o.ph) * o.sw * calm) * dt; o.y += (o.vy + Math.sin(o.ph * 2) * o.sw * .35 * calm) * dt; o.a += (o.va + Math.cos(o.ph) * .9 * calm) * dt; o.b += o.vb * (1 - .45 * calm) * dt;
    }
    for (const o of tapes) {
      o.age += dt; if (o.age < 0) continue;
      const e = Math.exp(-o.drag * dt), p = o.p; o.vx *= e; o.vy = o.fall + (o.vy - o.fall) * e; o.ph += dt * 5;
      p[0][0] += (o.vx + Math.sin(o.ph * .5) * 34 * u) * dt; p[0][1] += o.vy * dt;
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; b[1] -= 26 * u * dt; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; if (d > o.seg) { b[0] = a[0] + dx / d * o.seg; b[1] = a[1] + dy / d * o.seg; } }
    }
    for (const o of flashes) o.age += dt;
    bits = bits.filter(o => o.age < o.life && o.y < H + 40); tapes = tapes.filter(o => o.age < o.life && o.p[o.p.length - 1][1] < H + 40); flashes = flashes.filter(o => o.age < o.life);
  }

  function draw() {
    const d = g.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    for (const o of flashes) if (o.age >= 0) { const k = o.age / o.life, r = o.r * (.35 + .65 * Math.sqrt(k)), f = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, r); g.globalAlpha = (1 - k) ** 1.6; f.addColorStop(0, 'rgba(255,246,214,.95)'); f.addColorStop(.25, 'rgba(255,204,110,.55)'); f.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = f; g.fillRect(o.x - r, o.y - r, r * 2, r * 2); }
    for (const o of tapes) if (o.age > 0) {
      const p = o.p; g.globalAlpha = clamp((o.life - o.age) / .6, 0, 1); g.lineWidth = o.w; g.lineCap = 'round';
      const at = i => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, s = Math.sin(o.ph + i * 1.05) * o.amp * Math.min(1, i / 3); return [p[i][0] - dy / q * s, p[i][1] + dx / q * s]; };
      let a = at(0); for (let i = 1; i < p.length; i++) { const b = at(i), c = Math.cos(o.ph + i * 1.05); g.strokeStyle = o.ink[clamp(Math.round(11 + c * 10), 0, 23)]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); a = b; }
    }
    for (const pass of [0, 1]) for (const o of bits) { // lượt đầu vẽ bóng mờ trên mặt thiệp, lượt sau vẽ giấy
      if (o.age <= 0) continue;
      const ca = Math.cos(o.a), sa = Math.sin(o.a), cb = Math.cos(o.b), sb = Math.sin(o.b), alpha = clamp((o.life - o.age) / .7, 0, 1) * clamp(o.age / .05, 0, 1);
      const X = o.x + (pass ? 0 : 5 * o.z * u), Y = o.y + (pass ? 0 : 10 * o.z * u);
      g.setTransform(d * ca * o.w, d * sa * o.w, -d * sa * cb * o.h, d * ca * cb * o.h, d * X, d * Y);
      if (!pass) { if (weak || o.hy) continue; g.globalAlpha = alpha * .15; g.fillStyle = '#190003'; g.fillRect(-1, -1, 2, 2); continue; }
      const f = cb < 0 ? -1 : 1, nx = sa * sb * f, ny = -ca * sb * f, nz = cb * f, dif = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), sp = Math.max(0, 2 * nz * nx * L[0] + 2 * nz * ny * L[1] + (2 * nz * nz - 1) * L[2]), v = .16 + .42 * dif + (o.shiny ? .62 : .22) * sp ** 9;
      g.globalAlpha = alpha;
      if (o.hy) { g.drawImage(hys[v > .62 ? 2 : v > .3 ? 1 : 0], -1, -1, 2, 2); continue; }
      g.fillStyle = o.ink[clamp(Math.round(v * 23), 0, 23)]; if (o.round) { g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); } else g.fillRect(-1, -1, 2, 2);
    }
    g.globalAlpha = 1;
  }
  window.PhaoGiay = { corners, rain, at, get n() { return bits.length; } };
})();
