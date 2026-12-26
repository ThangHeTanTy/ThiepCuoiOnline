/* Long phụng 3D trên cửa son: chạm con dấu thì rồng và phượng nổi khối, tách khỏi mặt cửa, lượn một vòng,
   bay qua khung cửa rồi khuất sau hai cánh cửa. Viết thẳng bằng WebGL2, không dùng thư viện.

   Dùng:  const bay = await LongPhung3D.create(gate, 'assets/');   // null nếu máy không hợp
          bay.play(khiXong);  bay.skip();  bay.dispose();

   Mọi kích thước 3D tính theo "đơn vị cửa": cánh cửa luôn rộng 333 đơn vị, nên đường bay giống nhau trên mọi màn hình.
   Hình học nạp một lần; mỗi khung hình chỉ đổi vài con số nên chuyển động liền mạch. */
(function () {
  const REF = 333, FOCAL = 900, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * v * (v * (6 * v - 15) + 10); };
  const step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rest = () => new Promise(r => setTimeout(r)); // nhường trình duyệt giữa các bước nặng
  const el = (cls, parent, first) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); first ? parent.prepend(d) : parent.appendChild(d); return d; };

  /* ==================== 1. Kịch bản bay ==================== */
  // Điểm sau khi rời cửa: [x ra ngoài (× bề rộng cửa), y xuống (× chiều cao, 0 = giữa), z về phía người xem, hướng sống lưng ×3]
  const OUT = [[.085, -.19, 52, 1, -.6, .1], [.07, -.32, 120, 1, -.6, .35], [.09, -.45, 165, .6, -.6, .8], [.165, -.53, 185, .2, -.8, 1], [.285, -.56, 185, 0, -1, .6], [.41, -.525, 205, .2, -1, .8], [.5, -.43, 215, .3, -.7, 1], [.53, -.27, 215, .3, -.3, 1], [.53, -.05, 205, .1, -.3, 1], [.515, .13, 180, 0, -.6, 1]];
  const OUT_DRAGON = { 5: [.35, -1, .55], 6: [.6, -.8, .6], 7: [.85, -.45, .6], 8: [.75, -.45, .75], 9: [.35, -.7, .9] };
  const SIDES = {
    l: { // rồng: lượn thấp rồi vòng ra sau cánh trái. rest = trục thân trong hình vẽ trên cửa
      sign: -1, go: 1.05, cross: 3.82, size: .94, roll: 165,
      rest: [[1500, 1330], [1240, 1290], [1000, 1240], [760, 1160], [560, 1075], [425, 944], [345, 800], [318, 660], [360, 540], [470, 474], [620, 470]],
      fly: [...OUT.map((q, i) => OUT_DRAGON[i] ? [q[0], q[1], q[2], ...OUT_DRAGON[i]] : q), [.46, .27, 140, 0, -1, .8], [.36, .345, 85, 0, -1, .3], [.21, .36, 25, 0, -1, .1], [.06, .3, -45, 0, -1, .05], [-.04, .18, -120, 0, -1, .05], [-.04, .04, -195, 0, -1, .1], [.07, -.05, -250, 0, -1, .1], [.24, -.08, -285, 0, -1, .05], [.5, -.07, -305, 0, -1, .05], [.8, -.04, -315, 0, -1, .1], [1.3, 0, -315, 0, -1, .2], [2.4, .1, -315, 0, -1, .2], [4, .1, -315, 0, -1, .2]]
    },
    r: { // phượng: bay cao rồi vòng ra sau cánh phải
      sign: 1, go: .8, cross: 3.52, size: 1.16, roll: 0,
      rest: [[2500, 1330], [2200, 1400], [1940, 1470], [1700, 1545], [1400, 1705], [1170, 1735], [1060, 1610], [1140, 1470], [1370, 1350], [1610, 1190], [1690, 1040], [1650, 900], [1540, 790], [1420, 725], [1340, 680]],
      fly: [...OUT, [.47, .26, 145, 0, -1, .9], [.4, .33, 95, 0, -1, .8], [.3, .3, 40, 0, -.8, 1], [.21, .19, -20, 0, -.6, 1], [.16, .04, -75, 0, -.4, 1], [.15, -.1, -125, 0, -.4, 1], [.19, -.22, -175, 0, -.6, 1], [.3, -.3, -225, 0, -.8, .8], [.5, -.31, -270, 0, -1, .5], [.78, -.26, -300, 0, -1, .4], [1.3, -.2, -305, 0, -1, .3], [2.4, -.1, -305, 0, -1, .2], [4, -.1, -305, 0, -1, .2]]
    }
  };
  // Các mốc thời gian (giây, tính từ lúc chạm con dấu)
  const T = { wave: [.22, 1.15], open: [1.6, 3.35], burst: [3.1, 4.8], push: [3.3, 4.9], names: 5.6, gone: 6.1, leave: 6.9, end: 8 };
  // Phần phụ thuộc màn hình: màn hình rộng thì lượn rộng hơn; ống kính lùi ra vừa đủ thấy trọn hai con, rồi tiến qua cửa
  function direct(L) {
    const roomX = L.vw / REF, roomY = L.vh / L.h, f = clamp((roomX - 1.2) / 1.4);
    const far = clamp(Math.min(.58 * roomX, .563 * roomY), .5, .9), near = clamp(Math.min(1.19 * roomX, 1.155 * roomY), 1.05, 2.2);
    return { wide: 1.05 * f, sigma: mix(45, 52, f), roll: mix(120, 140, f), cam: [[.15, 1], [.8, mix(1.05, 1.1, f)], [2.15, far], [3.25, far * 1.05], [5.25, near * .978], [8, near]] };
  }

  /* ==================== 2. Dữ liệu hình (long-phung-3d.bin) ==================== */
  async function loadArt(url) {
    const r = await fetch(url); if (!r.ok) throw Error('Không tải được ' + url);
    const buf = await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = new Uint8Array(buf, 4 + n);
    const unpredict = (get, w, h, mask) => { const a = new Int32Array(w * h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const p = x && y ? a[i - 1] + a[i - w] - a[i - w - 1] : x ? a[i - 1] : y ? a[i - w] : 0; a[i] = (get(i) + p) & mask; } return a; };
    const sheets = {};
    for (const name in meta.sheets) { sheets[name] = decodeSheet(meta.sheets[name], B, unpredict); await rest(); }
    const t = meta.tail, column = (o, len) => { const a = new Int32Array(len); let v = 0; for (let i = 0; i < len; i++) { v = (v + B[o + i] + (B[o + len + i] << 8)) & 0xffff; a[i] = v > 32767 ? v - 65536 : v; } return a; };
    const cols = t.cols.map((o, c) => Float32Array.from(column(o, t.n), v => v / t.scale[c]));
    return { sheets, tail: { n: t.n, cols, feathers: t.feathers, index: Uint32Array.from(column(t.idx, t.i), v => v & 0xffff) } };
  }
  // Mỗi mảnh hình có 4 kênh: khoảng cách tới nét vẽ, khoảng cách tới viền bóng, độ phồng, độ nổi của nét
  function decodeSheet(m, B, unpredict) {
    const { w, h, lw, lh } = m, n = w * h, sdf = unpredict(i => B[m.sdf + i], w, h, 255), sil = unpredict(i => B[m.sil + i], w, h, 255), lo = unpredict(i => B[m.lo + i] | B[m.lo + lw * lh + i] << 8, lw, lh, 0xffff);
    const cubic = f => [-.5 * f + f * f - .5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, .5 * f + 2 * f * f - 1.5 * f ** 3, -.5 * f * f + .5 * f ** 3];
    const row = new Float32Array(w * lh), H = new Float32Array(n), E = new Float32Array(n), E2 = new Float32Array(n), px = new Float32Array(n * 4);
    for (let x = 0; x < w; x++) { const i = x >> 2, c = cubic((x & 3) / 4), a = [-1, 0, 1, 2].map(d => clamp(i + d, 0, lw - 1)); for (let y = 0; y < lh; y++) { let s = 0; for (let j = 0; j < 4; j++) s += c[j] * lo[y * lw + a[j]]; row[y * w + x] = s * m.hmax / 4000; } }
    for (let y = 0; y < h; y++) { const i = y >> 2, c = cubic((y & 3) / 4), a = [-1, 0, 1, 2].map(d => clamp(i + d, 0, lh - 1) * w); for (let x = 0; x < w; x++) H[y * w + x] = Math.max(0, c[0] * row[a[0] + x] + c[1] * row[a[1] + x] + c[2] * row[a[2] + x] + c[3] * row[a[3] + x]); }
    for (let i = 0; i < n; i++) { const d = clamp((sdf[i] * 60 / 255 - 32) / m.emb); E[i] = Math.sqrt(1 - (1 - d) ** 2) * m.emb * .9; }
    const k = [.5, .23, .02]; // làm mềm nhẹ độ nổi của nét
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) E2[i] = k[0] * E[i] + k[1] * (E[x > 0 ? i - 1 : i] + E[x < w - 1 ? i + 1 : i]) + k[2] * (E[x > 1 ? i - 2 : i] + E[x < w - 2 ? i + 2 : i]);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const g = sil[i] * 60 / 255 - 32, o = i * 4; px[o] = sdf[i] * 60 / 255 - 32; px[o + 1] = g; px[o + 2] = H[i] * Math.sqrt(clamp(g / 26));
      px[o + 3] = k[0] * E2[i] + k[1] * (E2[y > 0 ? i - w : i] + E2[y < h - 1 ? i + w : i]) + k[2] * (E2[y > 1 ? i - 2 * w : i] + E2[y < h - 2 ? i + 2 * w : i]);
    }
    return { w, h, bb: m.bb, px };
  }

  /* ==================== 3. Đường bay ==================== */
  // Làm mượt Gauss theo cột cho mảng các điểm
  function smooth(A, sigma) {
    const n = A.length, c = A[0].length, r = Math.ceil(sigma * 3), w = new Float64Array(r + 1), pad = new Float64Array(n + 2 * r), out = A.map(() => new Array(c)); let sum = 0;
    for (let i = 0; i <= r; i++) { w[i] = Math.exp(-i * i / 2 / sigma / sigma); sum += i ? 2 * w[i] : w[i]; }
    for (let q = 0; q < c; q++) {
      for (let i = 0; i < n + 2 * r; i++) pad[i] = A[clamp(i - r, 0, n - 1)][q];
      for (let i = 0; i < n; i++) { const o = i + r; let s = w[0] * pad[o]; for (let j = 1; j <= r; j++) s += w[j] * (pad[o - j] + pad[o + j]); out[i][q] = s / sum; }
    }
    return out;
  }
  // Chia lại đường cong thành các điểm cách đều 1 đơn vị
  function resample(D) {
    const R = [D[0]]; let acc = 0;
    for (let i = 1; i < D.length; i++) { let a = D[i - 1]; const b = D[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); while (acc + l >= 1) { const w = (1 - acc) / l; a = a.map((v, c) => mix(v, b[c], w)); R.push(a); l -= 1 - acc; acc = 0; } acc += l; }
    return R;
  }
  // Một đường liền: bắt đầu trùng khít trục hình vẽ trên cửa, rồi rời cửa bay đi. Kèm khung hướng (T, N, B) tại từng điểm.
  function buildPath(side, L, K) {
    const C = SIDES[side], sg = C.sign, P = [], out = [], up = [];
    C.rest.forEach(p => { P.push(L.art[side](p[0], p[1])); out.push(0); up.push([0, -1, 0]); });
    const start = P[P.length - 1];
    C.fly.forEach(q => { const x = q[0] > .2 && q[2] > 0 ? q[0] + (q[0] - .2) * K.wide * Math.min(1, q[2] / 120) : q[0]; P.push([sg * x * REF, q[1] * L.h, q[2]]); out.push(1); up.push(unit([sg * q[3], q[4], q[5]])); });
    // Catmull-Rom hướng tâm
    const kn = [0]; for (let i = 1; i < P.length; i++) kn.push(kn[i - 1] + Math.sqrt(Math.hypot(...add(P[i], P[i - 1], -1))) + 1e-6);
    let D = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p1 = P[i], p2 = P[i + 1], p0 = P[i - 1] || add(p1, add(p2, p1, -1), -1), p3 = P[i + 2] || add(p2, add(p2, p1, -1)), t1 = kn[i], t2 = kn[i + 1], t0 = i ? kn[i - 1] : t1 - (t2 - t1), t3 = i + 2 < kn.length ? kn[i + 2] : t2 + (t2 - t1);
      for (let j = 0; j < 60; j++) { const t = mix(t1, t2, j / 60), lerp = (a, b, ta, tb) => { const w = (t - ta) / (tb - ta); return [mix(a[0], b[0], w), mix(a[1], b[1], w), mix(a[2], b[2], w)]; }; const a1 = lerp(p0, p1, t0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3); D.push([...lerp(lerp(a1, a2, t0, t2), lerp(a2, a3, t1, t3), t1, t2), mix(out[i], out[i + 1], j / 60), ...up[i].map((v, c) => mix(v, up[i + 1][c], j / 60))]); }
    }
    D = resample(D);
    const s1 = smooth(D, 7), s2 = smooth(D, K.sigma);
    D = smooth(resample(D.map((q, i) => s1[i].map((v, c) => mix(v, s2[i][c], ease(0, 1, q[3]))))), 6);
    { // trước khi qua khung cửa, thân luôn ở phía trước mặt cửa
      const z = C.fly.findIndex(q => q[2] < 0) - 1, px = [sg * C.fly[z][0] * REF, C.fly[z][1] * L.h, C.fly[z][2]]; let at = 0, best = 1e9;
      D.forEach((q, i) => { const d = Math.hypot(q[0] - px[0], q[1] - px[1], q[2] - px[2]); if (d < best && q[3] > .9) { best = d; at = i; } });
      for (let i = 0; i < at; i++) D[i][2] = Math.max(D[i][2], D[i][3] < .02 ? 0 : .05);
    }
    let s0 = 0, best = 1e9; D.forEach((q, i) => { const d = Math.hypot(q[0] - start[0], q[1] - start[1], q[2] - start[2]); if (i < D.length * .7 && q[3] < .9 && d < best) { best = d; s0 = i; } });
    const n = D.length, tan = D.map((q, i) => { const a = D[Math.max(0, i - 2)], b = D[Math.min(n - 1, i + 2)]; return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); });
    const bend = smooth(tan.map((t, i) => add(tan[Math.min(n - 1, i + 3)], tan[Math.max(0, i - 3)], -1).map(v => v / 6)), 30);
    let U = tan.map((t, i) => { const w = ease(s0 - 20, s0 + 170, i), flat = [-t[1] * sg, t[0] * sg, 0], u = add(D[i].slice(4, 7), bend[i], 26); return [0, 1, 2].map(c => mix(flat[c], u[c], w)); });
    const Us = smooth(U, 26); U = U.map((u, i) => i < s0 - 30 ? u : Us[i].map((v, c) => mix(u[c], v, ease(s0 - 30, s0 + 20, i))));
    // Góc lăn quanh trục bay, đo so với khung "không xoắn" rồi làm mượt theo quãng đường: không bao giờ lật đột ngột
    const R0 = []; { let v = unit(add([0, -1, 0], tan[0], -dot([0, -1, 0], tan[0]))); for (let i = 0; i < n; i++) { v = unit(add(v, tan[i], -dot(v, tan[i]))); R0.push(v); } }
    const th = [], wt = []; let prev = 0;
    for (let i = 0; i < n; i++) { const u = add(U[i], tan[i], -dot(U[i], tan[i])), b = cross(tan[i], R0[i]), l = Math.hypot(...u); let a = Math.atan2(dot(u, b), dot(u, R0[i])); if (l < .25 && i > s0) a = prev; a = prev + Math.atan2(Math.sin(a - prev), Math.cos(a - prev)); prev = a; th.push([a * l * l]); wt.push([l * l + 1e-4]); }
    const sr = C.roll || K.roll, A1 = smooth(th, sr), A2 = smooth(wt, sr), soft = A1.map((v, i) => v[0] / A2[i][0]), exact = th.map((v, i) => v[0] / wt[i][0]), d0 = exact[s0] - soft[s0];
    const N = tan.map((t, i) => { const a = i <= s0 ? exact[i] : soft[i] + d0 * (1 - ease(s0, s0 + 330, i)), b = cross(t, R0[i]); return unit(add(R0[i].map(v => v * Math.cos(a)), b, Math.sin(a))); });
    const B = tan.map((t, i) => cross(t, N[i]).map(v => v * sg));
    return { P: D, T: tan, N, B, s0, n };
  }
  // Vị trí theo thời gian: tăng tốc êm, chậm lại ở đỉnh vòng lượn, qua khung cửa đúng mốc C.cross
  function buildClock(side, q) {
    const C = SIDES[side], dt = 1 / 240; let apex = q.s0, top = 1e9, door = q.n - 1;
    for (let i = q.s0; i < Math.min(q.n, q.s0 + 900); i++) if (q.P[i][1] < top) { top = q.P[i][1]; apex = i; }
    for (let i = q.s0 + 200; i < q.n; i++) if (q.P[i][2] < 0) { door = i; break; }
    const run = v0 => { const S = [q.s0]; let x = q.s0, hit = 99; for (let t = 0; t < T.end + .4; t += dt) { x += dt * v0 * ease(C.go, C.go + 1.6, t) * (1 - .42 * Math.exp(-(((x - apex) / 190) ** 2))) * mix(1, .74, ease(C.cross - 1.1, C.cross + .3, t)) * mix(1, .95, ease(C.cross + 1, C.cross + 2.2, t)); S.push(x); if (hit > 98 && x >= door) hit = t; } return { S, hit }; };
    let lo = 100, hi = 3000; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; run(m).hit > C.cross ? lo = m : hi = m; }
    const S = run(hi).S; return t => { const f = clamp(t / dt, 0, S.length - 1.001), i = Math.floor(f); return mix(S[i], S[i + 1], f - i); };
  }
  function curve(keys, sigma) { // đường gấp khúc theo thời gian, làm mượt
    const raw = []; for (let i = -200; i <= T.end * 100 + 200; i++) { const t = i / 100; let v = keys[keys.length - 1][1]; for (let j = 0; j < keys.length - 1; j++) if (t < keys[j + 1][0]) { v = t < keys[0][0] ? keys[0][1] : mix(keys[j][1], keys[j + 1][1], (t - keys[j][0]) / (keys[j + 1][0] - keys[j][0])); break; } raw.push([v]); }
    const A = smooth(raw, sigma); return t => { const f = clamp((t + 2) * 100, 0, A.length - 1.01), i = Math.floor(f); return mix(A[i][0], A[i + 1][0], f - i); };
  }

  /* ==================== 4. Hình khối ==================== */
  // Mỗi đỉnh 20 số: A(dọc, ngang, dày, quãng lùi trên đường bay) · N(pháp tuyến, loại) · X(uv hoặc 4 tham số) · Y(hướng gốc, mặt, phồng) · Z(4 tham số lông đuôi)
  // Loại: 0 đầu/cổ, 1 thân rồng, 2 vây - bờm - râu - móng, 3 cánh phượng, 5 lông đuôi phượng
  const HEAD = 0, BODY = 1, PART = 2, WING = 3, PLUME = 5, STRIDE = 20;
  const mesh = () => ({ v: [], i: [] }), vert = (g, a) => (g.v.push(...a), g.v.length / STRIDE - 1);
  function sheet(g, art, kind, map) { // tấm lưới hai mặt, phồng theo kênh "độ phồng"
    const { w, h, bb: [x0, y0], px } = art, st = 13, nx = Math.ceil(w * 2 / st), ny = Math.ceil(h * 2 / st);
    const at = (x, y, c) => px[(clamp((y - y0) / 2, 0, h - 1) | 0) * w * 4 + (clamp((x - x0) / 2, 0, w - 1) | 0) * 4 + c];
    const M = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) M.push(map(x0 + i * st, y0 + j * st));
    for (const face of [1, -1]) {
      const id = M.map((m, n) => { const i = n % (nx + 1), j = (n - i) / (nx + 1); return vert(g, [m.al, m.b, m.sp || 0, m.ac, 0, 0, face, kind, i * st / 2 / w, j * st / 2 / h, m.f || 0, 0, m.tx, m.ty, face, at(x0 + i * st, y0 + j * st, 2), 0, 0, 0, 0]); });
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + i * st, y = y0 + j * st, a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 1, a + nx + 2];
        if (Math.max(at(x, y, 0), at(x + st, y, 0), at(x, y + st, 0), at(x + st, y + st, 0), at(x + st / 2, y + st / 2, 0), at(x + st / 2, y + st / 2, 1)) < -16) continue; // ô trống
        if ([[0, 1], [1, 3], [3, 2], [2, 0]].some(([e, f]) => Math.hypot(M[q[e]].al - M[q[e]].ac - M[q[f]].al + M[q[f]].ac, M[q[e]].b - M[q[f]].b) > st * 3.4)) continue; // ô bị kéo giãn
        g.i.push(id[q[0]], id[q[1]], id[q[2]], id[q[1]], id[q[3]], id[q[2]]);
      }
    }
  }
  const part = (g, p, n, along, across, mode) => vert(g, [0, p[1], p[2], p[0], n[0], n[1], n[2], PART, along, across, mode, 0, 1, 0, 1, 0, 0, 0, 0, 0]);
  function leaf(g, c0, c1, c2, width, side, normal, mode, seg = 9) { // lá nhọn cong, có sống nổi
    const id = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = [0, 1, 2].map(c => (1 - t) ** 2 * c0[c] + 2 * t * (1 - t) * c1[c] + t * t * c2[c]), w = width * (mode === 2 ? Math.sin(Math.PI * Math.min(1, t * .9 + .1)) ** .8 : (1 - t) ** .75); for (const e of [-1, 0, 1]) id.push(part(g, add(p, side, e * w), unit(add(normal, side, e * .75)), t, e, mode)); }
    for (let i = 0; i < seg; i++) for (const e of [0, 1]) { const a = id[i * 3 + e], b = id[i * 3 + e + 1], c = id[i * 3 + 3 + e], d = id[i * 3 + 4 + e]; g.i.push(a, b, c, b, d, c); }
  }
  function tube(g, pts, radii, seg = 14, round = 8, mode = 0) { // ống cong thon dần: sừng, râu, chân, móng
    const id = [], n = pts.length - 1;
    for (let i = 0; i <= seg; i++) {
      const f = Math.min(i / seg * n, n - 1e-4), j = Math.floor(f), w = f - j, p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(n, j + 2)];
      const a = [0, 1, 2].map(c => 2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]), b = [0, 1, 2].map(c => 3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]);
      const P = [0, 1, 2].map(c => .5 * (2 * p1[c] + (p2[c] - p0[c]) * w + a[c] * w * w + b[c] * w ** 3)), dir = unit([0, 1, 2].map(c => p2[c] - p0[c] + 2 * a[c] * w + 3 * b[c] * w * w)), X = unit(cross(dir, [.3, .1, 1])), Y = cross(dir, X), r = mix(radii[j], radii[j + 1], w);
      for (let m = 0; m <= round; m++) { const q = m / round * TAU, N = add(X.map(v => v * Math.cos(q)), Y, Math.sin(q)); id.push(part(g, add(P, N, r), N, .5, 0, mode)); }
    }
    for (let i = 0; i < seg; i++) for (let m = 0; m < round; m++) { const a = id[i * (round + 1) + m], b = id[(i + 1) * (round + 1) + m]; g.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  function gem(g, art, map, x, y, r) { // mắt hồng ngọc hai bên đầu
    const hz = art.px[(Math.round((y - art.bb[1]) / 2) * art.w + Math.round((x - art.bb[0]) / 2)) * 4 + 2], m = map(x, y), n = 8;
    for (const s of [1, -1]) { const b0 = g.v.length / STRIDE; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n * Math.PI, b = j / n * TAU, N = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; part(g, [-m.al + N[0] * r, m.b + N[1] * r * .75, s * hz * .97 + N[2] * r * .7], [-N[0], N[1], N[2]], .5, 0, 4); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = b0 + i * (n + 1) + j; g.i.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } }
  }
  function buildMeshes(L, path, art) {
    const k = L.k, G = { dragon: mesh(), beard: mesh(), body: mesh(), head: mesh(), wingN: mesh(), wingF: mesh(), tail: mesh() };
    const nearest = (q, p, lo, hi) => { let best = 1e9, j = lo; const scan = (a, b, st) => { for (let i = a; i <= b; i += st) { const d = (q.P[i][0] - p[0]) ** 2 + (q.P[i][1] - p[1]) ** 2; if (d < best) { best = d; j = i; } } }; scan(lo, hi, 2); scan(Math.max(lo, j - 2), Math.min(hi, j + 2), 1); return j; };
    const local = (side, j, x, y) => { const q = path[side], p = L.art[side](x, y), d = [p[0] - q.P[j][0], p[1] - q.P[j][1]], t = q.T[j], n = q.N[j]; return { al: (d[0] * t[0] + d[1] * t[1]) / k, b: (d[0] * n[0] + d[1] * n[1]) / k, ac: (q.s0 - j) / k, tx: t[0], ty: t[1] }; };
    const rigid = side => (x, y) => local(side, path[side].s0, x, y), rl = rigid('l'), rr = rigid('r');
    // ---- đầu và cổ
    sheet(G.dragon, art.sheets.dragon, HEAD, (x, y) => { const m = rl(x, y), q = path.l; return m.al >= 0 ? m : local('l', nearest(q, L.art.l(x, y), Math.max(0, q.s0 - Math.round(1500 * k)), q.s0), x, y); });
    sheet(G.beard, art.sheets.beard, HEAD, (x, y) => Object.assign(rl(x, y), { sp: 20 + 40 * step(700, 420, x) }));
    sheet(G.head, art.sheets.phead, HEAD, rr); gem(G.head, art.sheets.phead, rr, 1186, 347, 9);
    // ---- hai cánh phượng, gập quanh bản lề
    const hinge = rr(1300, 548); for (const [g, f] of [[G.wingN, 1], [G.wingF, -1]]) sheet(g, art.sheets.wing, WING, (x, y) => Object.assign(rr(x, y), { f: f * step(1285, 1370, x + (548 - y) * .12) }));
    // ---- lông đuôi phượng: từng nét vẽ là một dải lông riêng, thêm 11 lông dài có mắt
    { const t = art.tail, [X, Y, U, V, S, HW, LX, LY] = t.cols, rand = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); };
      for (let i = 0; i < t.n; i++) { const id = S[i], [len, ra] = t.feathers[id], p = L.art.r(X[i], Y[i]); vert(G.tail, [U[i], V[i], HW[i], 95 + .42 * ra, 0, 0, 1, PLUME, p[0], p[1], (id * 2.399) % TAU, 34 + 120 * Math.sqrt(rand(id)), len, (ra + U[i]) / 3400, rand(id + 40) * TAU, 1, .9 + .5 * rand(id + 9), 0, LX[i], LY[i]]); }
      G.tail.i = Array.from(t.index);
      const p0 = L.art.r(1405, 735), count = 11, seg = 54;
      for (let j = 0; j < count; j++) { const len = 1250 + 1150 * ((j * 5) % count) / count, id = []; for (let i = 0; i <= seg; i++) { const w = i / seg, hw = 9 + 15 * Math.sin(Math.PI * Math.min(1, w * 1.25)) + 40 * Math.exp(-(((w - .86) / .075) ** 2)), h = hw * Math.min(1, (1 - w) * 9) * Math.min(1, w * 12 + .2); for (const e of [-1, -.5, 0, .5, 1]) id.push(vert(G.tail, [w * len, e * h * .8, h * .8 + 1e-3, 80, 0, 0, 1, PLUME, p0[0], p0[1], (j + .5) / count * TAU, 90 + 80 * rand(j + 70), len, .1 + w * .45, rand(j + 90) * TAU, 1, 1, 1, 0, 0])); } for (let i = 0; i < seg; i++) for (let e = 0; e < 4; e++) { const a = id[i * 5 + e]; G.tail.i.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } } }
    // ---- thân rồng: ống dài phủ vảy, vây lưng, bờm, sừng, râu, bốn chân, chùm đuôi
    const g = G.body, q = path.l, cut = (q.s0 - nearest(q, L.art.l(425, 944), 0, q.s0)) / k, LEN = 2350, A0 = cut - 90, NA = 260, NT = 22;
    const rad = u => 124 * (1 - .1 * step(0, .12, u) + .1 * Math.sin(Math.PI * clamp(u / .7))) * (1 - u ** 2.3) ** .8 + 5;
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NT; j++) { const u = i / NA, a = j / NT * TAU, r = rad(u), dr = (rad(Math.min(1, u + .004)) - rad(Math.max(0, u - .004))) / (.008 * LEN), n = unit([dr, Math.cos(a), Math.sin(a)]); vert(g, [0, r * Math.cos(a), r * Math.sin(a), A0 + u * LEN, ...n, BODY, u * LEN, a, r, 0, 1, 0, 1, 0, 0, 0, 0, 0]); }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j; g.i.push(a, a + 1, a + NT + 1, a + 1, a + NT + 2, a + NT + 1); }
    for (let a = 150; a < LEN * .965; a += 78 * (1 - .35 * a / LEN)) { const u = a / LEN, r = rad(u), h = 96 * (1 - u) ** .5 + 22, z = A0 + a; leaf(g, [z, r * .8, 0], [z + 34, r + h * .75, 0], [z + 128, r + h, 0], 34 * (1 - .4 * u), [1, 0, 0], [0, 0, 1], 0); }
    for (let j = 0; j < 11; j++) { const a = j / 11 * TAU + .2, r = 118, c = Math.cos(a), s = Math.sin(a), l = 250 + 90 * ((j * 7) % 5) / 4; leaf(g, [cut - 150, r * .82 * c, r * .82 * s], [cut + 20, r * 1.28 * c, r * 1.28 * s], [cut - 40 + l, r * 1.3 * c, r * 1.3 * s], 40, [0, -s, c], [.15, c, s], 2, 10); }
    for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, c = Math.cos(a), s = Math.sin(a), l = 330 * [1, .7, .85, .6, .95, .72, .9, .65, .8][j], z = A0 + LEN * .955; leaf(g, [z, 10 * c, 10 * s], [z + l * .45, l * .42 * c, l * .3 * s], [z + l, l * .2 * c, l * .14 * s], 26, [0, -s, c], [0, c, s], 0, 10); }
    // chế độ 3: các phần trên đầu, mọc dần khi rồng nổi khối
    for (let a = 60; a < cut - 60; a += 66) { const h = 118 + 20 * Math.sin(a * .01); leaf(g, [a, h * .62, 0], [a + 30, h + 74, 0], [a + 150, h + 92, 0], 36, [.3, 0, 1], [0, .5, 1], 3, 8); }
    for (let j = 0; j < 26; j++) { const lay = j % 2, a = j / 26 * TAU + .12, c = Math.cos(a), s = Math.sin(a), a0 = lay ? 70 : -10, r = lay ? 100 : 86, l = (lay ? 300 : 240) * (c < -.35 ? .8 : 1) * (1 + .25 * ((j * 7) % 5) / 4); leaf(g, [a0, r * .72 * c + 14, r * .9 * s], [a0 + l * .42, (r + 78) * c + 14, (r + 62) * s], [a0 + l, (r + 58) * c + 10, (r + 66) * s], lay ? 30 : 26, [0, -s, c], [.2, c, s], 3, 9); }
    for (const s of [1, -1]) {
      tube(g, [[-70, 78, s * 52], [10, 150, s * 92], [150, 205, s * 128], [300, 285, s * 120]], [27, 23, 15, 2], 16, 8, 3); tube(g, [[-20, 120, s * 80], [40, 200, s * 118], [110, 262, s * 128]], [13, 10, 1], 9, 6, 3); // sừng
      tube(g, [[-318, -8, s * 30], [-352, 34, s * 96], [-262, 92, s * 186], [-60, 74, s * 236], [150, 128, s * 214]], [9, 9, 8, 6, 1.5], 30, 6, 3); // râu dài
      tube(g, [[-236, 40, s * 34], [-186, 78, s * 58], [-110, 100, s * 74], [-30, 128, s * 70]], [6, 17, 17, 4], 14, 8, 3); // gờ mày
      tube(g, [[-338, 6, s * 14], [-326, 26, s * 30], [-296, 32, s * 34]], [7, 15, 5], 8, 8, 3); // cánh mũi
    }
    for (let j = 0; j < 5; j++) { const a = -262 + j * 46, h = 34 + j * 17; leaf(g, [a, h * .7, 0], [a + 16, h + 26, 0], [a + 62, h + 30 + j * 5, 0], 15, [.3, 0, 1], [0, .5, 1], 3, 6); }
    gem(g, art.sheets.dragon, rl, 800, 446, 15);
    for (const [a, z] of [[430, 1], [1330, .82]]) for (const s of [1, -1]) { // chân và móng
      const o = A0 + a, r = rad(a / LEN), f = [o + 330 * z, -(r + 40 * z), s * (r + 40 * z)];
      tube(g, [[o, -r * .35, s * r * .6], [o + 30 * z, -r * .9, s * (r + 60 * z)], [o + 190 * z, -(r + 70 * z), s * (r + 78 * z)], f], [54 * z, 46 * z, 27 * z, 24 * z]);
      for (let c = 0; c < 4; c++) { const e = (c - 1.5) / 1.5, tip = [f[0] + (120 - 26 * Math.abs(e)) * z, f[1] - (18 + 34 * Math.abs(e)) * z, f[2] + e * 62 * z]; tube(g, [f, add(f, [55 * z, 14 * z, e * 44 * z]), tip], [17 * z, 13 * z, 1], 7, 6); }
      leaf(g, [o + 160 * z, -(r + 70 * z), s * (r + 78 * z)], [o + 230 * z, -(r + 60 * z), s * (r + 170 * z)], [o + 340 * z, -(r - 20 * z), s * (r + 170 * z)], 26 * z, [0, 1, 0], [0, 0, 1], 0);
    }
    return { G, cut, hinge };
  }
  // Bụi vàng: mỗi hạt 12 số (lúc sinh, vị trí, vận tốc, tuổi thọ, cỡ, pha, kiểu bay)
  function buildDust(L, path, clock, art, cut) {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, D = [], put = (t, p, v, life, r, burst = 0) => D.push(t, ...p, ...v, life, r, rnd() * 6, burst, 0), k = L.k;
    for (const s of ['l', 'r']) for (let t = SIDES.r.go + .2; t < T.gone; t += .011) { const q = path[s], p = q.P[clamp(Math.floor(clock[s](t) - rnd() * 160), 0, q.n - 1)], r = 353 * k; put(t + rnd() * .1, [p[0] + (rnd() - .5) * r, p[1] + (rnd() - .5) * r, p[2] + (rnd() - .5) * r], [(rnd() - .5) * 30, 8 + rnd() * 36, 0], .7 + rnd() * 1.1, 1.1 + rnd() ** 3 * 4); }
    for (let i = 0; i < 260; i++) { // theo vòng sáng lan ra
      let p; if (i % 2) { const j = Math.floor(rnd() * art.tail.n); p = L.art.r(art.tail.cols[0][j], art.tail.cols[1][j]); } else { const q = path.l, j = Math.min(q.s0, Math.floor(q.s0 - rnd() * cut * k + 45)); p = add(q.P[j], q.N[j], (rnd() - .35) * 60); }
      put(T.wave[0] + (Math.hypot(p[0], p[1]) - 10) / REF * (T.wave[1] - T.wave[0]) + rnd() * .12, [p[0], p[1], 8], [(rnd() - .5) * 40, -10 - rnd() * 30, 40 + rnd() * 90], .5 + rnd() * .7, .8 + rnd() ** 2 * 2.6);
    }
    for (let i = 0; i < 150; i++) { const a = rnd() * TAU, v = 60 + rnd() * 300; put(.3 + rnd() * .15, [Math.cos(a) * 20, Math.sin(a) * 20, 5], [Math.cos(a) * v, Math.sin(a) * v, 0], .6 + rnd() * .8, 1.2 + rnd() ** 2 * 4.5, 1); }
    for (let i = 0; i < 170; i++) { const a = rnd() * TAU, q = .75 + rnd() * .5; put(T.names - .1 + rnd() * .8, [Math.cos(a) * 100 * q, Math.sin(a) * 70 * q, 0], [-Math.sin(a) * 34, Math.cos(a) * 24 - 6, 0], .9 + rnd() * 1.3, .9 + rnd() ** 2 * 3.2, 1); }
    return new Float32Array(D);
  }

  /* ==================== 5. WebGL ==================== */
  const PRE = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform float uD, uT, uAng; uniform vec2 uDoor, uTilt;
  vec3 tilt(vec3 p){ float a=uTilt.y,b=uTilt.x; p=vec3(p.x,p.y*cos(a)-p.z*sin(a),p.y*sin(a)+p.z*cos(a)); return vec3(p.x*cos(b)+p.z*sin(b),p.y,-p.x*sin(b)+p.z*cos(b)); }
  // 0..1: phần còn thấy được sau tường và sau hai cánh cửa đang mở (x: đo tới mép cánh cửa để làm mềm viền)
  vec2 seen(vec3 p){ if(p.z>=0.) return vec2(1e3,1.); vec2 q=abs(p.xy)*uD/(uD-p.z); if(q.x>uDoor.x*.5||q.y>uDoor.y*.5) return vec2(0.);
    float w=uDoor.x*.5; vec2 d=vec2(abs(p.x),p.z-uD),l=vec2(-cos(uAng),-sin(uAng)),h=vec2(w,-uD); float c=d.x*l.y-d.y*l.x, s=(h.x*l.y-h.y*l.x)/c, r=(h.x*d.y-h.y*d.x)/c;
    return s>0.&&s<1.&&r>0.&&abs(p.y*s)<uDoor.y*.5 ? vec2(r-w,1.) : vec2(1e3,1.); }
  float s01(float a,float b,float v){ v=clamp((v-a)/(b-a),0.,1.); return v*v*(3.-2.*v); }
  `;
  const PROJECT = `uniform vec2 uView,uOff; vec4 project(vec3 q){ float w=uD-q.z; return vec4(q.x*${FOCAL}.*2./uView.x+uOff.x*w,-q.y*${FOCAL}.*2./uView.y+uOff.y*w,-q.z/3000.*w,w); }
  `;
  const VS = PRE + PROJECT + `layout(location=0) in vec4 A; layout(location=1) in vec4 Nm; layout(location=2) in vec4 X; layout(location=3) in vec4 Y; layout(location=4) in vec4 Z;
  uniform sampler2D uPath; uniform float uS,uK,uG,uPitch,uSize,uFlap,uFlapA,uMorph,uCut,uShadow,uGrow,uLen,uWave; uniform vec2 uHinge;
  out vec3 vP,vN,vT,vNn,vB; out vec4 vX,vY; flat out int vM; out float vA,vVol,vRel; out vec2 vE;
  // khung hướng tại quãng đường s
  void at(float s,out vec3 P,out vec3 T,out vec3 N,out vec3 B){ s=clamp(s,0.,uLen-2.); int i=int(s); float f=s-float(i); const int w=2048; ivec2 a=ivec2(i%w,(i/w)*4),b=ivec2((i+1)%w,((i+1)/w)*4);
    P=mix(texelFetch(uPath,a,0).xyz,texelFetch(uPath,b,0).xyz,f); T=normalize(mix(texelFetch(uPath,a+ivec2(0,1),0).xyz,texelFetch(uPath,b+ivec2(0,1),0).xyz,f)); N=normalize(mix(texelFetch(uPath,a+ivec2(0,2),0).xyz,texelFetch(uPath,b+ivec2(0,2),0).xyz,f)); B=normalize(mix(texelFetch(uPath,a+ivec2(0,3),0).xyz,texelFetch(uPath,b+ivec2(0,3),0).xyz,f)); }
  float relief(vec2 p){ return s01(0.,1.,(uWave-length(p))/120.); } // vòng sáng lan tới đâu, hình nổi khối tới đó
  void main(){ int m=int(Nm.w+.5); float u=uK*uSize,ac=A.w; vec3 P,T,N,B; vA=ac; vE=vec2(0); vM=m; vX=X; vY=Y;
    if(m==5){ float mo=s01(0.,1.,uMorph*1.9-.9*Y.y),L=Y.x,U=A.x,w=U/L,len=ac+U*Z.x; at(uS-len*u,P,T,N,B);
      float al=X.z+.5*sin(uT*1.7+Y.z)+w*.9,r=X.w*(1.-exp(-U/330.))*(1.+.55*w); vec3 er=N*cos(al)+B*sin(al),et=-N*sin(al)+B*cos(al);
      float wv=sin(uT*4.6-len*.0052+Y.z)*(16.+46.*w),wv2=cos(uT*3.7-len*.0047+Y.z*1.7)*(12.+40.*w); vec3 c=P+(er*r+N*wv+B*wv2)*u;
      float tw=.5*sin(uT*2.2-len*.004+Y.z*2.),hw=max(A.z,1.),cv=clamp(A.y/hw,-1.,1.); vec3 wd=normalize(et*cos(tw)+er*sin(tw)),nn=normalize(er*cos(tw)-et*sin(tw)); float vf=Z.y>.5?A.y:A.z*1.35*tanh(clamp(A.y/hw,-8.,8.)); vec3 fp=c+(wd*vf-nn*cv*cv*A.z*.5)*u;
      vRel=relief(X.xy); vP=mix(vec3(X.xy,(1.-cv*cv)*A.z*.75*uK*vRel),fp,mo); vN=normalize(mix(vec3(Z.zw*cv*1.05*vRel,1.),nn+wd*cv*.85,mo)); vT=T; vNn=N; vB=B; vX=vec4(w,cv,mo,Z.y); vVol=mo; }
    else { at(uS-ac*u,P,T,N,B); float wv=uG*s01(250.,1100.,ac); vec3 wo=N*sin(uT*4.1-ac*.0046)*38.*wv+B*cos(uT*3.3-ac*.0039)*44.*wv,ax=A.xyz; float vol=relief((P+(T*A.x+N*A.y)*u).xy); vRel=vol; vVol=vol;
      if(m==0) ax.z=Y.z*(Y.w+A.z)*vol;
      if(m==3){ float f=X.z,sd=sign(f+1e-6),bb=A.y-uHinge.y,ph=uFlap-abs(bb)*.0011,fa=uFlapA*(.95+.62*sin(ph))*abs(f)+uFlapA*abs(f)*.16*sin(ph-.9)*clamp(bb/700.,0.,1.),c=cos(fa),s=sin(fa); ax.y=uHinge.y+bb*c; ax.z=sd*(bb*s+uG*26.*abs(f))+Y.z*Y.w*vol*1.4; vE=vec2(c,s*sd); }
      if(m==2){ float mode=X.z,gr=mode>1.5?uGrow:1.;
        if(mode>2.5){ if(mode>3.5) gr=1.; ax.yz*=mode>3.5?vec2(1.,smoothstep(.3,1.,vol)):vec2(gr); ac=mix(30.,ac,gr); float hc=max(ac,0.); at(uS-hc*u,P,T,N,B); ax.x=hc-ac; }
        else if(mode>1.5){ ax.yz*=sqrt(gr); ac=mix(uCut-120.,ac,gr); at(uS-ac*u,P,T,N,B); }
        if(mode<3.5) ax.y+=sin(uT*6.-ac*.02)*7.*X.x*uG; }
      float pw=(1.-s01(0.,240.,ac))*uPitch,cp=cos(pw),sp=sin(pw); vec3 T2=T*cp+N*sp; N=N*cp-T*sp; T=T2;
      vP=P+(T*ax.x+N*ax.y+B*ax.z+wo)*u; vT=T; vNn=N; vB=B; vN=m==0||m==3?B*Y.z:normalize(T*Nm.x+N*Nm.y+B*Nm.z+1e-5); if(m==0) vE=vec2(ac-A.x,A.y); }
    if(uShadow>.5){ float h=max(vP.z,0.); vec2 d=vP.xy+vec2(h*.16+.6,h*.46+1.2); gl_Position=vec4(d.x*2./uDoor.x,-d.y*2./uDoor.y,0.,1.); } else gl_Position=project(tilt(vP)); }`;
  const FS = PRE + `in vec3 vP,vN,vT,vNn,vB; in vec4 vX,vY; flat in int vM; in float vA,vVol,vRel; in vec2 vE; out vec4 O;
  uniform sampler2D uTex; uniform float uS,uS0,uK,uSize,uCut,uShadow,uBand,uSide,uShA; uniform vec2 uC;
  vec3 ramp(float x){ x=fract(x); vec3 c=mix(vec3(.62,.42,.14),vec3(.88,.70,.36),smoothstep(0.,.18,x)); c=mix(c,vec3(1.,.95,.80),smoothstep(.18,.32,x)); c=mix(c,vec3(.90,.75,.45),smoothstep(.32,.46,x)); c=mix(c,vec3(.71,.52,.22),smoothstep(.46,.6,x)); c=mix(c,vec3(.97,.86,.60),smoothstep(.6,.78,x)); return mix(c,vec3(.62,.42,.14),smoothstep(.78,1.,x)); }
  float glint(vec3 r,vec3 l,float p){ return pow(max(dot(r,normalize(l)),1e-4),p); }
  float rim(vec3 n,vec3 V){ return clamp(1.-max(dot(n,V),0.),0.,1.); }
  vec3 metal(vec3 n,vec3 V,float ao){ vec3 r=reflect(-V,n); float a=smoothstep(-.75,.95,-r.y*.75+r.z*.35),f=rim(n,V); vec3 c=mix(vec3(.54,.25,.075),vec3(.86,.58,.21),smoothstep(0.,.42,a)); c=mix(c,vec3(.95,.70,.29),smoothstep(.36,.72,a)); c=mix(c,vec3(1.,.90,.62),smoothstep(.74,1.,a));
    c+=vec3(1.,.95,.78)*(glint(r,vec3(-.45,-.75,.55),26.)*.95+glint(r,vec3(.7,-.25,.45),40.)*.55); c+=vec3(1.,.55,.18)*f*f*f*.38*(.4+.6*max(dot(n,-normalize(vec3(-.45,-.75,.55))),0.)); return c*mix(.5,1.,ao); }
  // ô vảy xếp so le: trả về vị trí trong vảy và khoảng cách tới viền
  vec3 scale(float x,float y,float k){ for(int j=1;j>=0;j--){ float row=floor(y)-float(j); vec2 q=vec2(fract(x+.5*mod(row,2.))-.5,(y-row)*.5); float d=length(vec2(q.x*1.9,q.y*q.y*k)); if(q.y<1.&&d<.985) return vec3(q,d); } return vec3(0.); }
  void main(){ vec3 p=vP; vec2 px=1./vec2(textureSize(uTex,0)); vec4 t=texture(uTex,vX.xy); vec2 vis=seen(p); float aa=max(fwidth(t.r)*.75,.6),soft=fwidth(vis.x)+1e-4; bool cut=vis.y<.5;
    if(vM==1||vM==2){ if(uS-vA*uK*uSize<uS0-uCut*uK) cut=true; if(vM==2&&vX.z>2.5&&vRel<.12) cut=true; }
    vec3 V=normalize(vec3(0,0,uD)-tilt(p)),n=normalize(tilt(vN)),T=normalize(tilt(vT)),N=normalize(tilt(vNn)),B=normalize(tilt(vB)); float lit=smoothstep(.12,.95,vRel),al=1.,line=0.,ao=1.,base=0.;
    if(vM==0||vM==3){ vec2 uv=vX.xy; float st=smoothstep(-aa,aa,t.r),body=smoothstep(-aa,aa,t.g)*smoothstep(.02,.45,vRel),fs=0.;
      vec2 g=vec2(dot(texture(uTex,uv+vec2(px.x*2.,0.)).ba-texture(uTex,uv-vec2(px.x*2.,0.)).ba,vec2(1.,1.15)),dot(texture(uTex,uv+vec2(0.,px.y*2.)).ba-texture(uTex,uv-vec2(0.,px.y*2.)).ba,vec2(1.,1.15)))/8.*vVol;
      vec2 Ta=vY.xy,Na=vec2(-Ta.y,Ta.x)*uSide; float gT=dot(g,Ta),gN=dot(g,Na),sd=vY.z;
      if(vM==3){ vec3 N3=N*vE.x+B*vE.y,B3=B*vE.x-N*vE.y; n=normalize(-T*gT-N3*gN+B3*sd); if(dot(n,V)<0.) n=-n; }
      else { n=normalize(-T*gT-N*gN+B*sd); if(uSide>0.){ vec3 lc=scale(vE.y/26.,vE.x/30.,1.); fs=smoothstep(.78,.94,lc.z); n=normalize(n+(T*(lc.y-.6)*-.5+N*lc.x*.9)*(1.-st)); } }
      al=max(st,body); if(al<.04) cut=true; base=1.-st; line=max(smoothstep(-9.,-1.,t.r),fs*.75)*(1.-st); ao=mix(smoothstep(-30.,4.,t.r)*.4+.45,1.,st); }
    else if(vM==1){ float th=vX.y,a=vX.x,belly=abs(mod(th,6.28318)-3.14159);
      if(belly<.98){ float f=fract(a/74.); line=smoothstep(.86,1.,f)+smoothstep(.90,.98,belly/.98); n=normalize(n+T*(.55-f)*.55); ao=.72+.28*f; }
      else { vec3 lc=scale(th*14./6.28318,a/(62.*mix(.62,1.,clamp(vX.z/110.,0.,1.))),1.02); line=smoothstep(.80,.93,lc.z)*.95; n=normalize(n+T*(lc.y-.62)*-.62+(-N*sin(th)+B*cos(th))*lc.x*1.15); ao=mix(.42,1.,smoothstep(.05,.75,lc.y)); } }
    else { if(dot(n,V)<0.) n=-n;
      if(vM==2){ line=smoothstep(.78,1.,abs(vX.y))*.8; ao=.85; }
      else { line=smoothstep(.72,1.05,abs(vX.y))*.35*vRel; ao=.9; if(vX.w>.5){ float d=length(vec2((vX.x-.86)*11.,vX.y)); line=max(line,(1.-smoothstep(.5,.62,d))*smoothstep(.22,.34,d)*.85); if(vX.z<.03) cut=true; } } }
    if(uShadow>.5){ if(cut||al<.5||p.z<-.5) discard; O=vec4(uShA*mix(1.,.45,clamp(p.z/190.,0.,1.))); return; }
    al*=clamp(vis.x/soft+.5,0.,1.); if(cut||al<.04) discard;
    // lúc còn dán trên cửa: vàng lá phẳng; vòng sáng đi qua: vàng khối có ánh kim
    vec2 sc=p.xy*uD/(uD-p.z)-uC; float key=dot(n,normalize(vec3(-.4,-.7,.6))); vec3 foil=ramp(sc.x*.0036+sc.y*.0018+.18+uT*.10); foil=mix(foil,foil*vec3(.98,.94,.86)+.02,.5); if(vM==1||vM==2||vM==5) foil=mix(foil,vec3(.93,.70,.32)*(.75+.35*foil.g),.55);
    vec3 lac=mix(vec3(.40,.10,.06),vec3(.56,.31,.10),smoothstep(-.4,.9,key)); float sh=mix(1.,.72+.42*clamp(key,0.,1.),vRel*.9); vec3 flatc=mix(foil*sh,lac*mix(1.,sh,.6),base); flatc=mix(flatc,vec3(.23,.02,.035),line*.9*vRel);
    vec3 m3=metal(n,V,ao); m3=mix(m3,m3*vec3(.86,.64,.40),base)*mix(1.,.24,line); m3*=mix(.55,1.,smoothstep(-620.,-120.,p.z));
    if(vM==2&&vX.z>3.5){ float f=rim(n,V); m3=vec3(.62,.02,.03)+vec3(1.,.25,.12)*f*f*.6+vec3(1.,.9,.8)*glint(reflect(-V,n),vec3(-.45,-.75,.55),18.); }
    float z=(p.z+12.)/26.; vec3 c=mix(flatc,m3,lit)+vec3(1.,.72,.30)*exp(-z*z)*uBand*.47*(.35+.65*(1.-base)); O=vec4(c,1.)*al; }`;
  const DUST_VS = PRE + PROJECT + `layout(location=0) in vec4 A; layout(location=1) in vec4 E; layout(location=2) in vec4 F; uniform float uPx; out float vO;
  void main(){ float a=uT-A.x,life=E.w; vec3 v=vec3(E.xyz); if(a<0.||a>life){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vO=0.; return; }
    float k=F.z>.5?(1.-exp(-3.*a))/3.:a; vec3 p=A.yzw+v*k,q=tilt(p); vO=seen(p)==vec2(1e3,1.)?sin(3.14159*min(1.,a/life*1.15+.12))*(.65+.35*sin(a*17.+F.y)):0.; gl_Position=project(q); gl_PointSize=F.x*5.2*min(1.6,${FOCAL}./(uD-q.z))*uPx; }`;
  const DUST_FS = PRE + `in float vO; out vec4 O; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.||vO<=0.) discard;
    vec4 a=vec4(1.,.988,.91,1.),b=vec4(1.,.886,.588,.85),c=vec4(.957,.722,.329,.22),e=vec4(.957,.722,.329,0.); vec4 s=d<.22?mix(a,b,d/.22):d<.5?mix(b,c,(d-.22)/.28):mix(c,e,(d-.5)/.5); O=vec4(s.rgb*s.a,s.a)*vO; }`;
  // Bóng đổ: vẽ vào ảnh nhỏ, làm nhoè hai chiều rồi trải lên mặt cửa
  const SOFT_VS = PRE + PROJECT + `uniform float uOnDoor; out vec2 vU; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vU=c; gl_Position=uOnDoor>.5?project(tilt(vec3((c.x-.5)*uDoor.x,(.5-c.y)*uDoor.y,0.))):vec4(c*2.-1.,0.,1.); }`;
  const SOFT_FS = PRE + `uniform sampler2D uTex; uniform vec2 uStep; uniform float uOnDoor; in vec2 vU; out vec4 O; void main(){ float s=0.,w=0.; for(int i=-8;i<=8;i++){ float f=float(i)*.33,g=exp(-f*f*.5); s+=g*texture(uTex,vU+uStep*f).r; w+=g; } s/=w; O=uOnDoor>.5?vec4(0.,0.,0.,s):vec4(s); }`;

  function createGL(canvas, force) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !force });
    if (!gl) return null;
    const par = gl.getExtension('KHR_parallel_shader_compile');
    const start = (vs, fs) => { const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, sh }; };
    const jobs = { main: start(VS, FS), dust: start(DUST_VS, DUST_FS), soft: start(SOFT_VS, SOFT_FS) }, prog = {};
    const ready = async () => {
      for (const n in jobs) {
        const { p, sh } = jobs[n]; if (par) for (let i = 0; i < 400 && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); i++) await new Promise(r => setTimeout(r, 15));
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || sh.map(s => gl.getShaderInfoLog(s)).join('\n') || 'WebGL');
        const loc = {}, at = u => u in loc ? loc[u] : (loc[u] = gl.getUniformLocation(p, u)); prog[n] = { use: () => gl.useProgram(p), f: (u, v) => gl.uniform1f(at(u), v), v: (u, a, b) => gl.uniform2f(at(u), a, b), i: (u, v) => gl.uniform1i(at(u), v) };
      }
      return prog;
    };
    return { gl, ready };
  }
  function uploadSheet(gl, { w, h, px }) { // tự tạo mipmap để không phụ thuộc phần mở rộng của từng máy
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (let level = 0; ; level++) {
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, px); if (w === 1 && h === 1) break;
      const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), q = new Float32Array(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2)) * 4, r = x * 2 + 1 < w ? 4 : 0, d = y * 2 + 1 < h ? w * 4 : 0, o = (y * W + x) * 4; for (let c = 0; c < 4; c++) q[o + c] = (px[a + c] + px[a + r + c] + px[a + d + c] + px[a + d + r + c]) / 4; }
      px = q; w = W; h = H;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function uploadPath(gl, q) {
    const w = 2048, rows = Math.ceil(q.n / w), D = new Float32Array(w * rows * 16);
    [q.P, q.T, q.N, q.B].forEach((A, r) => { for (let i = 0; i < q.n; i++) D.set([A[i][0], A[i][1], A[i][2]], ((Math.floor(i / w) * 4 + r) * w + i % w) * 4); });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, rows * 4, 0, gl.RGBA, gl.FLOAT, D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t;
  }
  function uploadVerts(gl, data, stride, index) {
    const va = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < stride / 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride * 4, i * 16); }
    let ib = null; if (index) { ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); return { va, n: index ? index.length : data.length / stride, free() { gl.deleteVertexArray(va); gl.deleteBuffer(vb); if (ib) gl.deleteBuffer(ib); } };
  }

  /* ==================== 6. Dàn cảnh ==================== */
  function measure(gate) { // toạ độ theo đơn vị cửa, gốc ở tâm cửa
    const g = gate.getBoundingClientRect(), d = gate.querySelector('.doors').getBoundingClientRect(), u = d.width / REF, cx = d.left + d.width / 2, cy = d.top + d.height / 2;
    const art = s => { const r = gate.querySelector(`.door.${s} .door-art`).getBoundingClientRect(), k = r.width / 1940; return { k, f: (x, y) => [(r.left + x * k - cx) / u, (r.top + y * k - cy) / u, 0] }; }, l = art('l'), r = art('r');
    const o = [...l.f(0, 0), ...r.f(0, 0)];
    return { u, w: g.width, height: g.height, cx: cx - g.left, cy: cy - g.top, vw: g.width / u, vh: g.height / u, h: d.height / u, k: l.k / u, art: { l: l.f, r: r.f }, key: [d.height / u, l.k * 1940 / u, o[0], o[1], o[3], g.width / u * .5, g.height / u * .5] };
  }

  async function create(gate, base, force) {
    if (!('DecompressionStream' in window) || !window.WebGL2RenderingContext) return null;
    const canvas = document.createElement('canvas'); canvas.className = 'fly-canvas'; canvas.setAttribute('aria-hidden', 'true');
    const G = createGL(canvas, force); if (!G) return null;
    const { gl } = G; let lost = false, api = null, raf = 0; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (api) api.skip(); });
    const [art] = await Promise.all([loadArt(base + 'long-phung-3d.bin'), (async () => { const i = new Image(); i.src = base + 'dai-lua.svg'; await i.decode(); })()]), prog = await G.ready();
    if (!gate.isConnected || gate.hidden || gate.classList.contains('opening')) { free(); return null; } // tải xong thì cửa đã mở rồi
    const tex = {}; for (const n in art.sheets) { tex[n] = uploadSheet(gl, art.sheets[n]); await rest(); }
    const TEX = { dragon: tex.dragon, beard: tex.beard, body: tex.dragon, head: tex.phead, wingN: tex.wing, wingF: tex.wing, tail: tex.dragon };

    let L, K, path, clock, cam, hinge, cut, buf = {}, soft = null, quality = 1;
    const tiltY = curve([[.15, 0], [.72, -15], [1.3, 11], [1.85, 0]], 17), tiltX = curve([[.15, 0], [.75, 7], [1.4, -3], [1.85, 0]], 17);
    async function build(m, wait) { // dựng lại khi tỉ lệ màn hình đổi
      L = m; K = direct(L); const p = {}, c = {}; for (const s of ['l', 'r']) { p[s] = buildPath(s, L, K); if (wait) await rest(); c[s] = buildClock(s, p[s]); if (wait) await rest(); }
      path = p; clock = c; cam = curve(K.cam, 34); const M = buildMeshes(L, path, art); cut = M.cut; hinge = M.hinge; if (wait) await rest();
      for (const n in buf) buf[n].free(); buf = {}; for (const n in M.G) buf[n] = uploadVerts(gl, new Float32Array(M.G[n].v), STRIDE, new Uint32Array(M.G[n].i));
      buf.dust = uploadVerts(gl, buildDust(L, path, clock, art, cut), 12); for (const s of ['l', 'r']) { if (path[s].tex) gl.deleteTexture(path[s].tex); path[s].tex = uploadPath(gl, path[s]); }
      if (soft) soft.forEach(f => { gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.t); });
      soft = [0, 1].map(() => { const t = gl.createTexture(), fb = gl.createFramebuffer(), w = 400, h = Math.round(400 * L.h / REF); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null); for (const e of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, e, gl.LINEAR); for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, fb, w, h }; });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function resize() { const r = Math.min(2, Math.max(1, devicePixelRatio || 1)) * quality, w = Math.round(L.w * r), h = Math.round(L.height * r); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }

    function draw(t) { // vẽ toàn bộ rồng, phượng, bóng đổ và bụi vàng ở thời điểm t
      if (lost) return;
      const D = FOCAL / cam(t), tx = tiltX(t) * Math.PI / 180, ty = tiltY(t) * Math.PI / 180, wave = waveAt(t), shade = .62 * (1 - ease(T.open[0] + .25, T.open[0] + 1.1, t));
      const common = P => { P.use(); P.f('uD', D); P.f('uT', t); P.f('uAng', angle(t)); P.v('uDoor', REF, L.h); P.v('uTilt', ty, tx); P.v('uView', L.vw, L.vh); P.v('uOff', L.cx / L.w * 2 - 1, 1 - L.cy / L.height * 2); };
      const P = prog.main; common(P); P.i('uPath', 1); P.i('uTex', 0); P.f('uK', L.k); P.f('uCut', cut); P.f('uWave', wave); P.v('uHinge', hinge.al, hinge.b);
      const creatures = shadow => {
        P.f('uShadow', shadow);
        for (const s of ['l', 'r']) {
          const C = SIDES[s], q = path[s], go = ease(C.go, C.go + .9, t), flap = ease(C.go - .1, C.go + .75, t), c = L.art[s](...(s === 'l' ? [525, 560] : [1500, 800]));
          P.f('uS', clock[s](t)); P.f('uS0', q.s0); P.f('uLen', q.n); P.f('uG', go); P.f('uSize', mix(1, C.size, ease(C.go + .6, C.cross + .6, t))); P.f('uSide', C.sign); P.f('uPitch', s === 'r' ? go * -.5 : 0); P.f('uFlap', 1.55 * (t - C.go) * TAU - 1.57); P.f('uFlapA', flap);
          P.f('uMorph', ease(C.go, C.go + 1.7, t)); P.f('uGrow', ease(C.go - .25, C.go + .9, t)); P.f('uBand', ease(C.cross - 1.2, C.cross - .6, t)); P.f('uShA', shade); P.v('uC', c[0], c[1]);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.activeTexture(gl.TEXTURE0);
          for (const n of s === 'l' ? ['body', 'dragon', 'beard'] : ['tail', 'head', 'wingF', 'wingN']) { if (n === 'body' && go < .002 || n === 'wingF' && flap < .02) continue; gl.bindTexture(gl.TEXTURE_2D, TEX[n]); gl.bindVertexArray(buf[n].va); gl.drawElements(gl.TRIANGLES, buf[n].n, gl.UNSIGNED_INT, 0); }
        }
      };
      gl.clearColor(0, 0, 0, 0); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.depthMask(true);
      const hasShade = shade > .005 && t > T.wave[0], blur = mix(1.6, 7, ease(SIDES.r.go, SIDES.l.go + .9, t));
      if (hasShade) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, soft[0].fb); gl.viewport(0, 0, soft[0].w, soft[0].h); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); creatures(1); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
        const Q = prog.soft; common(Q); Q.i('uTex', 0); Q.f('uOnDoor', 0); Q.v('uStep', blur / REF, 0); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, soft[1].fb); gl.bindTexture(gl.TEXTURE_2D, soft[0].t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (hasShade) { const Q = prog.soft; Q.f('uOnDoor', 1); Q.v('uStep', 0, blur / L.h); gl.bindTexture(gl.TEXTURE_2D, soft[1].t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (t < T.gone + .4) { P.use(); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); creatures(0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.DEPTH_TEST); }
      const Q = prog.dust; common(Q); Q.f('uPx', canvas.width / L.vw); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(buf.dust.va); gl.drawArrays(gl.POINTS, 0, buf.dust.n); gl.bindVertexArray(null);
    }
    const waveAt = t => t < T.wave[0] ? -200 : (t - T.wave[0]) / (T.wave[1] - T.wave[0]) * REF + 40 + Math.max(0, t - T.wave[1]) * 3000;
    const angle = t => (72 * ease(T.open[0], T.open[1], t) + 15 * ease(T.names - .55, T.names + .9, t)) * Math.PI / 180;

    // Các phần HTML quanh rồng phượng: cánh cửa, ánh sáng, con dấu, tên cô dâu chú rể
    const $ = s => gate.querySelector(s), doors = $('.doors'), dom = {};
    function dress() {
      const peek = $('.gate-peek'), seal = $('.gate-seal'); dom.flood = el('fly-flood', peek, true); dom.glow = el('fly-glow', peek, true); dom.halo = el('fly-halo', peek, true); dom.frame = el('fly-frame', doors, true); dom.ring = el('fly-ring', doors); dom.skip = el('fly-skip', gate); dom.skip.textContent = 'Chạm để bỏ qua';
      dom.gold = ['l', 'r'].map(s => { // dải lụa ở lại trên cửa; chỗ long phụng rời đi còn vết in chìm
        const a = $(`.door.${s} .door-art`), mark = document.createElement('div'), silk = document.createElement('div'); mark.className = 'door-art fly-mark'; silk.className = 'art door-art fly-silk'; a.before(mark); a.after(silk);
        try { silk.getAnimations()[0].startTime = a.getAnimations()[0].startTime; } catch (e) { } return a;
      });
      dom.names = el('fly-names', gate); dom.names.innerHTML = peek.querySelector('.caps').outerHTML + peek.querySelector('.script').outerHTML; dom.names.style.left = L.cx + 'px'; dom.names.style.top = L.cy + 'px';
      const zoom = cam(T.names + 1), room = .64 * REF * L.u * zoom; dom.names.style.setProperty('--z', zoom); const w = dom.names.offsetWidth; if (w > room) dom.names.style.setProperty('--z', zoom * room / w); // tên dài thì thu nhỏ cho vừa cửa
      Object.assign(dom, { doors, seal, l: $('.door.l'), r: $('.door.r'), rays: $('.gate-rays'), bg: $('.hero-bg'), text: [$('.gate-top'), $('.gate-hint')], lan: gate.querySelectorAll('.lantern'), line: [...dom.names.children] });
      gate.appendChild(canvas); gate.classList.add('fly');
    }
    function stage(t) {
      const c = cam(t), D = FOCAL / c * L.u, open = ease(T.open[0], T.open[1], t), a = angle(t), tx = tiltX(t), ty = tiltY(t), push = ease(T.push[0], T.push[1], t), S = (e, o) => { for (const k in o) e.style[k] = o[k]; };
      S(dom.doors, { perspective: D + 'px', transform: Math.abs(tx) + Math.abs(ty) > .005 ? `scale(${c}) perspective(${D}px) rotateY(${ty}deg) rotateX(${tx}deg)` : `scale(${c})` });
      S(dom.l, { transform: `rotateY(${a}rad)`, filter: `brightness(${1 - .3 * open})` }); S(dom.r, { transform: `rotateY(${-a}rad)`, filter: `brightness(${1 - .3 * open})` });
      canvas.style.opacity = ease(0, .2, t); if (t >= .2 && dom.gold) { dom.gold.forEach(e => e.style.visibility = 'hidden'); dom.gold = null; }
      const press = ease(0, .14, t) * (1 - ease(.14, .3, t)), go = ease(.25, .7, t); S(dom.seal, { transform: `translate(-50%,-50%) scale(${1 - .1 * press + .5 * go}) rotate(${go * 50}deg)`, opacity: 1 - go, filter: `brightness(${1 + 1.2 * go})` });
      const w = clamp((t - T.wave[0]) / (T.wave[1] - T.wave[0])); S(dom.ring, { transform: `translate(-50%,-50%) scale(${Math.max(.03, (waveAt(t) - 22) / REF)})`, opacity: t < T.wave[0] || w >= 1 ? 0 : Math.min(1, w * 8) * (1 - w) ** .7 });
      dom.lan.forEach(e => e.style.opacity = 1 - push); dom.text.forEach(e => e.style.opacity = 1 - ease(.45, 1.3, t)); if (dom.bg) dom.bg.style.opacity = .08 * (1 - open);
      S(dom.rays, { opacity: .5 * open * (1 - .45 * push), transform: `translate(-50%,-50%) rotate(${t * 3}deg)` });
      dom.flood.style.opacity = 1 - ease(T.burst[0] - .4, T.burst[1] - .5, t); dom.glow.style.opacity = 1 - ease(T.burst[0], T.burst[1], t); dom.halo.style.opacity = ease(T.burst[0], T.burst[1], t); dom.frame.style.opacity = ease(.8, 1.3, t); dom.skip.style.opacity = .75 * ease(1.4, 2, t) * (1 - ease(5, 5.5, t));
      dom.line.forEach((e, i) => { const q = ease(T.names + i * .2, T.names + 1 + i * .2, t); S(e, { opacity: q, transform: `scale(${mix(.86, 1, q)})`, filter: `blur(${(1 - q) * 5 + .01}px)` }); });
    }

    // Dựng sẵn, vẽ thử để trình duyệt chuẩn bị xong mọi thứ và chọn độ nét vừa sức máy
    await build(measure(gate), true);
    const trial = () => { let best = 1e9; for (let i = 0; i < 3; i++) { const s = performance.now(); draw([2.2, 3, 4][i]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); best = Math.min(best, performance.now() - s); } return best; };
    resize(); trial(); let ms = 0; for (quality of [1, .7, .5]) { resize(); ms = trial(); if (ms < 15) break; await rest(); }
    if (ms > 45 && !force || lost) { free(); return null; }

    let t = 0, last = 0, onLeave = null, done = false, slow = 0, seen = 0;
    function tick(now) {
      const dt = last ? (now - last) / 1000 : 0; last = now; t += Math.min(dt, .066); // máy khựng thì chậm lại chứ không nhảy cóc
      if (t > .3 && t < 5 && dt) { seen++; if (dt > .026) slow++; if (seen >= 24) { if (slow > 12 && quality > .5) { quality = Math.max(.5, quality * .7); resize(); } seen = slow = 0; } }
      draw(t); stage(t); if (t >= T.leave) leave();
      if (t < T.end) raf = requestAnimationFrame(tick);
    }
    function leave() { if (!done) { done = true; if (onLeave) onLeave(); } }
    function free() { cancelAnimationFrame(raf); removeEventListener('resize', onResize); const x = gl.getExtension('WEBGL_lose_context'); if (x && !lost) { lost = true; x.loseContext(); } canvas.remove(); }
    let timer = 0, playing = false; const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1.5);
    function onResize() { if (playing) return leave(); clearTimeout(timer); timer = setTimeout(() => { const m = measure(gate); if (!playing && m.w && !same(m.key, L.key)) build(m).then(resize); }, 300); }
    addEventListener('resize', onResize);
    function begin() { const m = measure(gate); playing = true; if (same(m.key, L.key)) Object.assign(L, { u: m.u, w: m.w, height: m.height, cx: m.cx, cy: m.cy, vw: m.vw, vh: m.vh }); else build(m); resize(); dress(); }
    api = {
      play(cb) { onLeave = cb; begin(); draw(0); stage(0); raf = requestAnimationFrame(tick); },
      skip() { if (playing && t > .4) leave(); },
      dispose: free,
      seek(at, q) { if (!playing) begin(); if (q) { quality = q; resize(); } draw(at); stage(at); }, // xem một thời điểm bất kỳ khi thử nghiệm
      info: () => ({ quality, ms, tri: Object.fromEntries(Object.entries(buf).map(([a, b]) => [a, b.n / 3])) })
    };
    return api;
  }
  window.LongPhung3D = { create };
})();
