// Nổi khối: nghiêng nhẹ khung chữ lồng, khung ảnh vòm, vé mời, bao lì xì và đung đưa lồng đèn,
// theo tay cuộn (điện thoại) hoặc theo chuột (máy tính). Kiểu dáng các lớp ở noi-khoi.css.
(() => {
  const MUC = 1; // mức chuyển động: 1 = như thiết kế, 0.5 = nhẹ một nửa, 0 = đứng yên (vẫn nổi khối)

  const still = !MUC || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f3 = v => v.toFixed(3);
  // mx, my: độ nghiêng tối đa lên/xuống, trái/phải; rx: nghiêng sẵn để luôn thấy bề dày
  const KIND = { monogram: { mx: 13, my: 15, rx: 5 }, 'ms-ph': { mx: 11, my: 13, rx: 4 }, ticket: { mx: 10, my: 4.5, rx: 9 }, lixi: { mx: 8, my: 7, rx: still ? 0 : 7 } };
  const MUI = 22.5; // góc của một múi đèn (16 múi)
  const IMGS = ['khung-noi', 'khung-canh', 'khung-bong', 'vom-noi', 'dong-xu', 'dong-xu-tron'];
  let items = [], lamps = [], mouse = null, clock = 0, lastY = null, lastX = null, push = 0, intro = -1, running = false, last = 0;

  // vé mời gập ở đường răng cưa quanh tâm vé, nên cần biết nửa bề rộng của vé
  const sizes = 'ResizeObserver' in window ? new ResizeObserver(l => l.forEach(e => e.contentRect.width && e.target.style.setProperty('--hw', e.contentRect.width / 2 + 'px'))) : null;

  function pose(o, r) {
    const s = o.el.style, flat = 1 - o.flat;
    s.setProperty('--ry', f3(o.x * o.my * MUC * flat) + 'deg'); s.setProperty('--rx', f3((o.rx - o.y * o.mx * .62 * MUC) * flat) + 'deg');
    s.setProperty('--px', f3(-o.x * flat)); s.setProperty('--py', f3(-o.y * flat)); s.setProperty('--l', f3(clamp(.5 + o.x * .62, 0, 1)));
    if (o.k === 'ticket') { const f = still ? .3 : clamp(.28 + r * .9, .12, 1); s.setProperty('--fold', f3(f * 13) + 'deg'); s.setProperty('--fk', f3(f)); }
  }

  // vật theo sau tay một nhịp rồi êm lại (lò xo tắt dần)
  function tilt(o, r, dt) {
    const H = innerHeight, v = clamp((r.top + r.height / 2 - H / 2) / (H / 2), -1.15, 1.15), open = o.el.classList.contains('open'); let tx, ty;
    if (mouse) { tx = clamp((mouse.x - r.left - r.width / 2) / (innerWidth * .42), -1, 1); ty = clamp((mouse.y - r.top - r.height / 2) / (H * .55), -1, 1); }
    else { ty = -v; tx = o.k === 'monogram' ? -.55 * Math.cos(clamp(-v, 0, 1) * Math.PI) : o.side * (o.k === 'lixi' ? .8 : 1) * v * (o.k === 'ticket' ? -1 : 1); }
    if (open) tx = ty = 0; // mã QR luôn phẳng để dễ quét
    let k = 70, c = 14;
    if (o.k === 'monogram') { if (intro < 0) { intro = 0; o.x = 1.5; o.y = -1.1; } if (intro < 2.2) { intro += dt; k = 24; c = 6.5; } } // vừa qua cửa: khung xoay nhẹ rồi đứng yên
    o.vx += ((tx - o.x) * k - o.vx * c) * dt; o.vy += ((ty - o.y) * k - o.vy * c) * dt; o.x += o.vx * dt; o.y += o.vy * dt;
    o.flat += ((open ? 1 : 0) - o.flat) * Math.min(1, dt * 4); if (Math.abs((open ? 1 : 0) - o.flat) < .002) o.flat = open ? 1 : 0;
    const key = f3(o.x) + f3(o.y) + f3(o.flat) + f3(v); if (key !== o.key) { o.key = key; pose(o, v); }
  }

  // lồng đèn: con lắc (thân), con lắc phụ (tua rua) và lò xo xoắn (đèn xoay quanh dây); gió nhẹ cộng lực từ tay cuộn hoặc chuột
  function sway(o, r, dt) {
    const T = clock + o.ph, wind = Math.sin(T * .83) * .55 + Math.sin(T * 1.37 + 1.3) * .3 + Math.sin(T * .41 + o.ph) * .35;
    o.va += (-15 * (o.a - wind * 1.7) - 1.1 * o.va + push * 62 * (mouse ? 1 : o.d)) * dt; o.a += o.va * dt;
    o.vb += (-34 * (o.b + o.a * .75) - 2.1 * o.vb + 8.25 * o.a) * dt; o.b += o.vb * dt;
    o.vt += (-2.6 * (o.t - Math.sin(T * .47) * 24 - Math.sin(T * .29 + 2) * 9) - 1.15 * o.vt + push * 130 * o.d) * dt; o.t = clamp(o.t + o.vt * dt, -58, 58);
    hang(o, r.width, .86 + .09 * Math.sin(T * 5.3) * Math.sin(T * 2.1) + .05 * Math.sin(T * 9.7 + o.ph));
  }
  function hang(o, w, light) {
    const s = o.el.style, t = o.t * MUC, a = clamp(o.a * MUC, -11, 11), u = ((t / MUI) % 1 + 1) % 1, flip = u > .5, rad = Math.PI / 180;
    s.setProperty('--s', f3(a) + 'deg'); s.setProperty('--t', f3(clamp(o.b * MUC, -16, 16)) + 'deg');
    s.setProperty('--f', Math.round((flip ? 1 - u : u) * 16)); s.setProperty('--fx', flip ? -1 : 1); // 9 hình + lật gương = 16 góc xoay
    s.setProperty('--hx', f3(Math.sin(t * rad))); s.setProperty('--hc', f3(Math.cos(t * rad))); s.setProperty('--sx', f3(-Math.sin(a * rad) * w * 1.05)); s.setProperty('--fk', f3(light));
  }

  function step(dt) {
    clock += dt;
    const y = scrollY, vs = lastY === null ? 0 : clamp((y - lastY) / dt / 900, -1.6, 1.6), vm = mouse && lastX !== null ? clamp((mouse.x - lastX) / dt / 1500, -1.4, 1.4) : 0;
    lastY = y; if (mouse) lastX = mouse.x; push += (vs * .8 + vm - push) * Math.min(1, dt * 9);
    // đọc hết vị trí rồi mới ghi, để trình duyệt chỉ phải tính bố cục một lần mỗi khung hình
    const seen = o => { const r = o.el.getBoundingClientRect(); return r.width && r.bottom > -120 && r.top < innerHeight + 120 ? r : null; };
    const a = items.map(seen), b = lamps.map(seen);
    items.forEach((o, i) => a[i] && tilt(o, a[i], dt)); lamps.forEach((o, i) => b[i] && sway(o, b[i], dt));
  }
  function loop(t) { step(clamp((t - last) / 1000, .004, .033)); last = t; requestAnimationFrame(loop); }

  // gọi lại sau mỗi lần thiệp được vẽ lại; trạng thái đang có của từng vật được giữ nguyên
  function start() {
    const old = items, oldL = lamps; if (sizes) sizes.disconnect();
    items = [...document.querySelectorAll('.k3')].map((el, i) => {
      const k = Object.keys(KIND).find(n => el.classList.contains(n)), p = old[i] && old[i].k === k ? old[i] : { x: 0, y: 0, vx: 0, vy: 0, flat: 0 };
      if (k === 'ticket' && sizes) sizes.observe(el);
      return { el, k, ...KIND[k], side: el.closest('.flip') ? 1 : -1, x: p.x, y: p.y, vx: p.vx, vy: p.vy, flat: p.flat };
    });
    lamps = [...document.querySelectorAll('.lantern')].map((el, i) => { const p = oldL[i] || { a: 0, va: 0, b: 0, vb: 0, t: still ? 0 : i % 2 ? 14 : -14, vt: 0 }; return { d: 1 - i % 2 * 2, ph: i * 2.7, a: p.a, va: p.va, b: p.b, vb: p.vb, t: p.t, vt: p.vt, el }; });
    items.forEach(o => pose(o, 0)); lamps.forEach(o => hang(o, 0, .9));
    if (running) return; running = true;
    // các hình trong ruột thiệp: tải sẵn lúc khách còn ở ngoài cửa
    const pre = () => IMGS.forEach(n => { new Image().src = (window.THIEP?.assetBase || '') + n + '.webp'; });
    if (window.requestIdleCallback) requestIdleCallback(pre, { timeout: 1500 }); else setTimeout(pre, 600);
    if (still) return;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    requestAnimationFrame(t => { last = t; loop(t); });
  }
  window.NoiKhoi = { start, step };
})();
