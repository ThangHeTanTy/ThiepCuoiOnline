/* Thiệp của khách: đọc dữ liệu từ Apps Script (Google Sheet), ghi lượt xem, xác nhận, lời chúc, báo gửi quà. */
(function () {
  const CFG = window.THIEP || {};
  const $ = s => document.querySelector(s);
  const H = 3600e3, D = 24 * H;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BANK_NAMES = { '970436': 'Vietcombank', '970415': 'VietinBank', '970418': 'BIDV', '970405': 'Agribank', '970407': 'Techcombank', '970422': 'MB Bank', '970416': 'ACB', '970432': 'VPBank', '970423': 'TPBank', '970403': 'Sacombank', '970441': 'VIB', '970443': 'SHB', '970437': 'HDBank', '970448': 'OCB', '970440': 'SeABank', '970426': 'MSB' };

  /* ---------- mã khách ---------- */
  const qs = new URLSearchParams(location.search);
  const CODE = (window.GUEST_CODE || qs.get('g') || '').toLowerCase();
  const DEMO = CFG.demo || !CFG.apiUrl || qs.has('demo');

  /* ---------- gọi máy chủ ---------- */
  let demoData = null;
  async function load() {
    if (DEMO) {
      if (!demoData) demoData = await (await fetch(CFG.assetBase + 'demo.json')).json();
      return structuredClone(demoData);
    }
    const r = await fetch(CFG.apiUrl + '?action=guest&code=' + encodeURIComponent(CODE));
    return r.json();
  }
  async function send(action, body) {
    if (DEMO) { // chế độ thử: chỉ cập nhật trên máy
      const g = demoData.guest, now = Date.now();
      if (action === 'rsvp') g.rsvp = Object.assign({}, body, { at: now });
      if (action === 'wish') { g.wish = { text: body.text, at: now }; demoData.wishes = [{ name: g.name, text: body.text, at: now }].concat(demoData.wishes.filter(w => w.name !== g.name)); }
      if (action === 'gift') g.gift = { side: body.side, amount: body.amount, at: now, selfReported: true };
      return { ok: true, guest: structuredClone(g) };
    }
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(Object.assign({ action, code: CODE }, body)) });
    return r.json();
  }

  /* ---------- tiện ích ---------- */
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2600); }
  async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg || 'Đã sao chép'); } catch (e) { toast('Không sao chép được, hãy bấm giữ để chép'); } }
  function ago(t) { if (!t) return ''; const m = Math.round((Date.now() - t) / 6e4); if (m < 60) return Math.max(0, m) + ' phút trước'; const h = Math.round(m / 60); if (h < 24) return h + ' giờ trước'; return Math.round(h / 24) + ' ngày trước'; }
  const WD = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function parseD(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function wd(d) { const p = parseD(d); return p ? WD[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] : ''; }
  function dmy(d) { const p = parseD(d); return p ? `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}` : ''; }
  function evTime(e) { const p = parseD(e.date); if (!p) return null; const [h, mi] = (e.time || '00:00').split(':').map(Number); return Date.UTC(p.y, p.m - 1, p.d, (h || 0) - 7, mi || 0); }
  function gcal(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function hostLabel(h) { return { trai: 'tư gia nhà trai', gai: 'tư gia nhà gái' }[h] || ''; }
  function mapLink(e) { return e.map && /^https?:\/\//.test(e.map) ? e.map : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(e.place || ''); }
  const giftMemo = c => ('MUNG CUOI ' + c).toUpperCase();

  /* ---------- VietQR (chuẩn EMVCo/NAPAS) ---------- */
  function tlv(id, v) { return id + String(v.length).padStart(2, '0') + v; }
  function crc16(s) { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) { c = (c & 0x8000) ? ((c << 1) ^ 0x1021) : (c << 1); c &= 0xFFFF; } } return c.toString(16).toUpperCase().padStart(4, '0'); }
  function vietqr({ bin, acc, memo }) {
    const merchant = tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', acc)) + tlv('02', 'QRIBFTTA');
    const p = tlv('00', '01') + tlv('01', '11') + tlv('38', merchant) + tlv('53', '704') + tlv('58', 'VN') + (memo ? tlv('62', tlv('08', memo)) : '') + '6304';
    return p + crc16(p);
  }

  /* ---------- âm lịch Việt Nam (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
  const lunar = (() => {
    const INT = Math.floor, PI = Math.PI, TZ = 7;
    function jd(dd, mm, yy) { const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3; let j = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045; if (j < 2299161) j = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083; return j; }
    function newMoon(k) {
      const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180, sin = Math.sin;
      let J = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
      const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3, Mp = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3, F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
      let C = (0.1734 - 0.000393 * T) * sin(M * dr) + 0.0021 * sin(2 * dr * M);
      C -= 0.4068 * sin(Mp * dr) - 0.0161 * sin(dr * 2 * Mp); C -= 0.0004 * sin(dr * 3 * Mp);
      C += 0.0104 * sin(dr * 2 * F) - 0.0051 * sin(dr * (M + Mp)); C -= 0.0074 * sin(dr * (M - Mp)) - 0.0004 * sin(dr * (2 * F + M));
      C -= 0.0004 * sin(dr * (2 * F - M)) - 0.0006 * sin(dr * (2 * F + Mp)); C += 0.0010 * sin(dr * (2 * F - Mp)) + 0.0005 * sin(dr * (2 * Mp + M));
      const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
      return J + C - dt;
    }
    const nmDay = k => INT(newMoon(k) + 0.5 + TZ / 24);
    function sunLong(d) {
      const T = (d - 0.5 - TZ / 24 - 2451545.0) / 36525, T2 = T * T, dr = PI / 180;
      const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
      const DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
      let L = (L0 + DL) * dr; L -= PI * 2 * INT(L / (PI * 2)); return INT(L / PI * 6);
    }
    function month11(yy) { const k = INT((jd(31, 12, yy) - 2415021) / 29.530588853); let nm = nmDay(k); if (sunLong(nm) >= 9) nm = nmDay(k - 1); return nm; }
    function leapOffset(a11) { const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5); let last, i = 1, arc = sunLong(nmDay(k + i)); do { last = arc; i++; arc = sunLong(nmDay(k + i)); } while (arc !== last && i < 14); return i - 1; }
    const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'], CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
    return function (p) { // p = {y,m,d} dương lịch -> "11 tháng 11 năm Bính Ngọ"
      const day = jd(p.d, p.m, p.y), k = INT((day - 2415021.076998695) / 29.530588853);
      let ms = nmDay(k + 1); if (ms > day) ms = nmDay(k);
      let a11 = month11(p.y), b11 = a11, ly;
      if (a11 >= ms) { ly = p.y; a11 = month11(p.y - 1); } else { ly = p.y + 1; b11 = month11(p.y + 1); }
      const ld = day - ms + 1, diff = INT((ms - a11) / 29); let leap = false, lm = diff + 11;
      if (b11 - a11 > 365) { const lo = leapOffset(a11); if (diff >= lo) { lm = diff + 10; leap = diff === lo; } }
      if (lm > 12) lm -= 12; if (lm >= 11 && diff < 4) ly -= 1;
      return `${ld} tháng ${lm}${leap ? ' nhuận' : ''} năm ${CAN[(ly + 6) % 10]} ${CHI[(ly + 8) % 12]}`;
    };
  })();

  /* ---------- hoa văn, đèn lồng, kim tuyến ---------- */
  /* Hình rồng phượng nằm trong assets/*.svg (vẽ lại từ mẫu đã chọn), tô vàng ánh kim bằng CSS mask, xem lớp .art trong style.css. */
  const HY = 'M8 10H92M25 2V22M75 2V22M14 22H86M13 30h24v13h-24zM63 30h24v13h-24zM18 49l3 6M32 49l-3 6M68 49l3 6M82 49l-3 6M4 60H96M13 68h24v26h-24zM63 68h24v26h-24z'; // chữ 囍 vẽ bằng nét, để mọi máy hiển thị giống nhau
  // các lớp dựng khối cho phần nổi khối (kiểu dáng ở noi-khoi.css)
  const K3 = {
    gold: '<div class="gold3"></div><div class="gold3 b"></div>',
    stack: (n, from, to, f) => Array.from({ length: n }, (_, i) => f(from + (to - from) * i / (n - 1), i)).join(''),
    mono: t => `<div class="mg-body" aria-hidden="true"><div class="mg-shadow"></div>${K3.stack(7, -17, -2, z => `<div class="mg-side" style="transform:translateZ(${z.toFixed(1)}px)"></div>`)}</div>
      <div class="mg-body" aria-hidden="true"><div class="mg-well"><div class="mg-floor"></div><div class="mg-wall t"></div><div class="mg-wall d"></div><div class="mg-wall l"></div><div class="mg-wall r"></div></div></div>
      <div class="mg-body" aria-hidden="true"><div class="mg-face">${K3.gold}</div>
      <div class="mg-well"><div class="mg-ring-sh"></div><div class="mg-ring"></div><div class="mg-txt sh">${t}</div>${K3.stack(8, -24, -9, z => `<div class="mg-txt ed" style="transform:translateZ(${z.toFixed(1)}px)">${t}</div>`)}<div class="mg-txt fc"><span>${t}</span></div></div></div>`,
    arch: p => `<div class="vm-body"><div class="vm-shadow"></div>${K3.stack(6, -16, -2, z => `<div class="vm-side" style="transform:translateZ(${z.toFixed(1)}px)"></div>`)}<div class="vm-hole"><div class="vm-pic">${p}</div></div><div class="vm-face">${K3.gold}</div></div>`,
    edges: () => K3.stack(7, -15, -.8, (z, i) => `<div class="edge" style="transform:translateZ(${z.toFixed(1)}px);filter:brightness(${(.62 + i * .063).toFixed(2)})"></div>`),
    lixi: hy => { const FLAP = 'M4 0H326Q330 0 330 4L330 14Q330 20 322 25L186 118Q165 132 144 118L8 25Q0 20 0 14V4Q0 0 4 0Z', FIN = 'M12 7H318V15L182 109Q165 121 148 109L12 15Z'; return `
      <div class="lx-body"><div class="lx-shadow"></div>${K3.stack(5, -9, -1, z => `<div class="lx-edge" style="transform:translateZ(${z.toFixed(1)}px)"></div>`)}<div class="lx-back"></div>
      <div class="lx-slot"><div class="lx-card"><p class="caps lixi-label" id="lixiLabel"></p><div class="qr-frame"><div class="qr-box"><div id="qr"></div><span class="qr-hy hidden" id="qrHy">${hy}</span></div></div></div></div>
      <button class="lx-front" id="openGift" type="button" aria-expanded="false" aria-controls="giftOpen"><svg viewBox="0 0 330 212" preserveAspectRatio="none" aria-hidden="true"><defs>
        <linearGradient id="lxA" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#bb2831"/><stop offset="1" stop-color="#8a1620"/></linearGradient><linearGradient id="lxB" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a81f29"/><stop offset="1" stop-color="#7a1018"/></linearGradient>
        <linearGradient id="lxG" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1c2"/><stop offset=".45" stop-color="#d9a548"/><stop offset=".7" stop-color="#9c6722"/><stop offset="1" stop-color="#f3cf83"/></linearGradient><filter id="lxS" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#140002" flood-opacity=".65"/></filter></defs>
        <path d="M0 14V203Q0 212 9 212H12L150 112Z" fill="#8f1922"/><path d="M330 14V203Q330 212 321 212H318L180 112Z" fill="#7d121a"/>
        <path d="M5 211Q0 210 3 206L146 101Q165 87 184 101L327 206Q330 210 325 212H5Z" fill="url(#lxB)" filter="url(#lxS)"/>
        <path d="M20 203.500L151 108Q165 98 179 108L310 203.500Z" fill="none" stroke="#3c050a" stroke-opacity=".55" stroke-width="1.6" transform="translate(0 1.400)"/><path d="M20 203.500L151 108Q165 98 179 108L310 203.500Z" fill="none" stroke="url(#lxG)" stroke-width="1.5"/></svg><span class="caps" id="lixiHint">Chạm để mở bao lì xì</span></button>
      <div class="lx-fsh"><svg viewBox="0 0 330 128" preserveAspectRatio="none"><path d="${FLAP}" fill="#140002"/></svg></div>
      <div class="lx-flap"><div class="f"><svg viewBox="0 0 330 128" preserveAspectRatio="none"><path d="${FLAP}" fill="#4a070d" transform="translate(0 2)"/><path d="${FLAP}" fill="url(#lxA)"/><path d="${FIN}" fill="none" stroke="#3c050a" stroke-opacity=".55" stroke-width="1.8" transform="translate(0 1.500)"/><path d="${FIN}" fill="none" stroke="url(#lxG)" stroke-width="1.700"/></svg></div>
        <div class="bk"><svg viewBox="0 0 330 128" preserveAspectRatio="none"><g transform="matrix(1 0 0 -1 0 128)"><path d="${FLAP}" fill="#c98f3a"/><path d="${FLAP}" fill="url(#lxG)" opacity=".75"/><path d="${FIN}" fill="none" stroke="#8a5517" stroke-width="1.2"/></g></svg></div>
        <div class="lx-coin"><i class="csh" style="transform:translate3d(0,6px,-4px)"></i>${K3.stack(4, 0, 5, z => `<i style="transform:translateZ(${z.toFixed(1)}px)"></i>`)}<div style="position:absolute;inset:0;transform:translateZ(6px)">${K3.gold}</div></div></div></div>`; },
  };
  function hySeal(size = 30, color = '#8e1a1f') { return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="${HY}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="square"/></svg>`; }
  function lantern(side) {
    // khối đèn: long-den.webp (9 góc xoay của một múi, lật gương thành 16), chữ 囍 dán vàng chạy theo mặt đèn, tua rua đung đưa riêng
    return `<div class="lantern ${side}" aria-hidden="true"><i class="lt-pool"></i><div class="lt-sw"><i class="lt-cord"></i><i class="lt-tas"></i><i class="lt-body"></i><span class="lt-hy">${hySeal(24, '#ffdf94')}</span><i class="lt-sheen"></i></div></div>`;
  }
  function sparks(n, petals = 0) { // vị trí cố định theo chỉ số để mỗi lần vẽ lại không nhảy lung tung
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = i * 137.5 * Math.PI / 180, r = 18 + (i * 29) % 34;
      h += `<i class="spark s${i % 3}" style="left:${(50 + Math.cos(a) * r).toFixed(1)}%;top:${(48 + Math.sin(a) * r * 1.2).toFixed(1)}%;--dx:${(Math.cos(a) * 90).toFixed(0)}px;--dy:${(Math.sin(a) * 110 - 40).toFixed(0)}px;animation-delay:${(i * 0.37) % 3}s"></i>`;
    }
    for (let i = 0; i < petals; i++) h += `<i class="petal" style="left:${(8 + i * 83 / petals + (i % 2) * 6).toFixed(1)}%;animation-delay:${(i * 0.23).toFixed(2)}s;--r:${(i * 47) % 180 - 90}deg"></i>`;
    return `<div class="sparks" aria-hidden="true">${h}</div>`;
  }
  const initial = n => (String(n || '').trim().split(/\s+/).pop() || '').charAt(0).toUpperCase();
  function monogram(c) {
    const m = String(c.monogram || '').split(/\s*&\s*|\s+và\s+|\s*\+\s*/i).map(s => s.trim()).filter(Boolean);
    return m.length === 2 ? m : [initial(c.groom), initial(c.bride)];
  }
  const two = n => String(n).padStart(2, '0');
  function cdParts(left) { return [Math.floor(left / D), Math.floor(left % D / H), Math.floor(left % H / 6e4), Math.floor(left % 6e4 / 1e3)]; }
  function title(script, caps, paper) { return `<div class="ttl rv"><h2 class="script ${paper ? 'red-ink' : 'foil'}">${script}</h2>${caps ? `<p class="caps">${caps}</p>` : ''}</div>`; }

  /* ---------- hiển thị ---------- */
  let S = null, giftSide = null, revealedOnce = false;
  // Khách chỉ thấy cửa son; chạm con dấu mới mở ruột thiệp. Nhớ trong phiên để tải lại hoặc gửi xác nhận không phải mở lại.
  const OPEN_KEY = 'opened-' + CODE;
  let opened = (() => { try { return sessionStorage.getItem(OPEN_KEY) === '1'; } catch (e) { return false; } })() || /^#(rsvp|wish|gift)$/.test(location.hash);

  function render(keep) {
    const { cfg: c, events, route, fromFar, guest: x, wishes } = S;
    const story = S.story || [];
    const ad = esc(x.addr.toLowerCase()), r = x.rsvp, p = parseD(c.date);
    giftSide = giftSide || x.side;
    const evs = events.slice().sort((a, b) => (evTime(a) || 0) - (evTime(b) || 0));
    const starts = (S.allEventTimes || events).map(evTime).filter(Boolean);
    S.target = starts.length ? Math.min(...starts) : null;
    const left = S.target ? S.target - Date.now() : 0;
    const lunarText = c.lunar || (p ? lunar(p) : '');
    const [m1, m2] = monogram(c);
    const shortDate = p ? `${two(p.d)}.${two(p.m)}.${p.y}` : '';
    const badge = e => e.host === 'trai' ? 'Nhà trai' : e.host === 'gai' ? 'Nhà gái' : x.table ? 'Bàn ' + x.table : '';
    const hasGift = c.bank.trai.acc || c.bank.gai.acc;
    document.title = `Thiệp mời ${x.name} · ${c.groom} & ${c.bride}`;

    $('#app').classList.toggle('sealed', !opened);
    $('#app').innerHTML = `
  <section class="gate silk" id="env" aria-label="Thiệp mời: cánh cửa son, chạm con dấu để mở" ${opened ? 'hidden' : ''}>
    ${c.showCrest ? '<div class="art hero-bg" aria-hidden="true"></div>' : ''}<div class="gate-rays" aria-hidden="true"></div>
    ${lantern('l')}${lantern('r')}
    <div class="gate-top"><p class="caps">Thiệp mời riêng gửi</p><p class="gate-name foil">${esc(x.name)}</p></div>
    <div class="doors">
      <div class="gate-peek" aria-hidden="true"><p class="caps">Lễ thành hôn</p><p class="script">${esc(c.groom)}<br>&amp; ${esc(c.bride)}</p></div>
      ${['l', 'r'].map(s => `<div class="door ${s}" aria-hidden="true"><span class="pan p1"><i></i></span><span class="pan p2"></span><span class="pan p3"><i></i></span><div class="art door-art"></div><span class="knock"></span></div>`).join('')}
      <span class="seal-ring" aria-hidden="true"></span>
      <button class="gate-seal" id="seal" type="button" aria-label="Mở thiệp">${hySeal(46, '#7a1018')}</button>
    </div>
    <div class="gate-hint"><b>Chạm con dấu để mở cửa</b>${esc(c.groom)} &amp; ${esc(c.bride)}${shortDate ? ' · ' + shortDate : ''}</div>
    ${sparks(16, 10)}
  </section>

  <div class="inside" id="inside" ${opened ? '' : 'hidden'}>
  <section class="hero silk" id="top" tabindex="-1">
    ${c.showCrest ? '<div class="art hero-bg" aria-hidden="true"></div><div class="art hero-flank l" aria-hidden="true"></div><div class="art hero-flank r" aria-hidden="true"></div>' : ''}
    ${lantern('l')}${lantern('r')}
    <div class="hero-in">
      <div class="monogram k3" role="img" aria-label="Chữ lồng ${esc(m1)} và ${esc(m2)}">${K3.mono(`${esc(m1)}<i>&amp;</i>${esc(m2)}`)}</div>
      <p class="caps hero-kicker">Trân trọng báo tin lễ thành hôn</p>
      <h1 class="hero-names foil flow"><span>${esc(c.groom)}</span> <span class="amp">&amp;</span> <span>${esc(c.bride)}</span></h1>
      ${p ? `<div class="hero-date"><div class="side">${wd(c.date)}</div><div class="big foil">${p.d}</div><div class="side">Tháng ${p.m}</div></div>
      <div class="hero-year">${p.y}</div>
      ${lunarText ? `<p class="hero-lunar">Nhằm ngày ${esc(lunarText)}</p>` : ''}
      ${left > 0 ? `<div class="cd" id="cd" aria-label="Thời gian còn lại đến ngày cưới">${cdParts(left).map((v, i) => `<div><b class="foil">${two(v)}</b><span>${['Ngày', 'Giờ', 'Phút', 'Giây'][i]}</span></div>`).join('')}</div>` : ''}`
        : '<p class="hero-lunar">Ngày cưới sẽ được báo sau</p>'}
    </div>
    ${sparks(8)}
    <a class="scroll-cue" href="#loimoi">Kéo xuống</a>
  </section>

  <section class="band paper" id="loimoi"><div class="paper-card">
    <div class="parents2 rv">
      <div><h3>Nhà trai</h3><p class="who">${esc(c.parents.trai.names).replace(/\n/g, '<br>')}</p><small>${esc(c.parents.trai.place)}</small></div>
      <span class="hy">${hySeal(34, '#a51d27')}</span>
      <div><h3>Nhà gái</h3><p class="who">${esc(c.parents.gai.names).replace(/\n/g, '<br>')}</p><small>${esc(c.parents.gai.place)}</small></div>
    </div>
    <p class="caps lead2 rv">Trân trọng báo tin lễ thành hôn của con chúng tôi</p>
    <div class="couple2 rv">
      <div><b>${esc(c.groom)}</b>${c.roleGroom ? `<small>${esc(c.roleGroom)}</small>` : ''}</div>
      <span class="amp">&amp;</span>
      <div><b>${esc(c.bride)}</b>${c.roleBride ? `<small>${esc(c.roleBride)}</small>` : ''}</div>
    </div>
    <div class="invitee rv"><small class="caps">Trân trọng kính mời</small><div class="invitee-name">${esc(x.name)}</div></div>
    <p class="invite-p rv">đến chung vui cùng gia đình chúng tôi trong ngày ${esc(c.groom)} và ${esc(c.bride)} nên duyên vợ chồng. Sự hiện diện của ${ad} là niềm vinh hạnh cho hai gia đình.</p>
    <h3 class="caps sub-h rv">Lịch trình dành cho ${ad}</h3>
    <div class="tickets">${evs.map(e => {
          const t = evTime(e), ep = parseD(e.date), b = badge(e); return `
      <article class="ticket k3 rv"><div class="tk-body"><div class="tk-shadow"></div><div class="tk-shadow near"></div>
        <div class="tk-half st">${K3.edges()}<div class="face tk-stub"><time>${esc(e.time || '--:--')}</time><small>${ep ? `${wd(e.date)}<br>${two(ep.d)}.${two(ep.m)}` : 'ngày báo sau'}</small>${b ? `<span class="tk-badge">${esc(b)}</span>` : ''}</div></div>
        <div class="tk-half nf">${K3.edges()}<div class="face tk-info"><h4>${esc(e.name)}</h4><p>${[hostLabel(e.host), e.note].filter(Boolean).map(esc).join(' · ')}${hostLabel(e.host) || e.note ? '<br>' : ''}${esc(e.place)}</p>
          <div class="tk-acts">
            <a href="${esc(mapLink(e))}" target="_blank" rel="noopener">Chỉ đường</a>
            ${t ? `<a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.name + ' ' + c.groom + ' & ' + c.bride)}&dates=${gcal(t)}/${gcal(t + 2 * H)}&location=${encodeURIComponent(e.place)}" target="_blank" rel="noopener">Lưu vào lịch</a>` : ''}
          </div></div><div class="tk-perf"></div></div></div>
      </article>`;
        }).join('') || '<p class="invite-p">Thông tin nghi lễ sẽ được cập nhật.</p>'}
    </div>
    ${route.steps.length || c.helperPhone ? `
    <h3 class="caps sub-h rv">Đường đến đám cưới${fromFar && route.label ? ` · từ ${esc(route.label)}` : ''}</h3>
    <p class="invite-p rv">${fromFar && route.label ? `Gợi ý riêng cho khách đi từ ${esc(route.label)}.` : 'Thông tin gửi xe và đi lại.'}${c.helperPhone ? ` Cần hỗ trợ, gọi ${esc(c.helperName)}: <a href="tel:${esc(c.helperPhone.replace(/\s/g, ''))}"><b>${esc(c.helperPhone)}</b></a>` : ''}</p>
    <ol class="route rv">${route.steps.map(s => `<li><b>${esc(s[0])}</b><span>${esc(s[1])}</span></li>`).join('')}</ol>` : ''}
  </div></section>

  ${story.length || PHOTOS.length ? `
  <section class="band red silk" id="story"><div class="band-in">
    ${story.length ? `${title('Chuyện chúng mình', 'Từ lần đầu gặp đến ngày chung đôi')}
    <ol class="timeline">${story.map((m, i) => `
      <li class="ms ${i % 2 ? 'flip' : ''} rv">
        <div class="ms-ph k3">${K3.arch(m.photo ? `<img src="${esc(photoUrl(m.photo))}" alt="${esc(m.title)}" loading="lazy">` : `<span class="ms-hy">${hySeal(40, '#e6c27a')}</span>`)}</div>
        <div class="ms-yr">${esc(m.year)}</div>
        <div class="ms-tx"><h3>${esc(m.title)}</h3>${m.text ? `<p>${esc(m.text)}</p>` : ''}</div>
      </li>`).join('')}</ol>` : ''}
    ${PHOTOS.length ? `<h3 class="caps album-h rv">Album cưới</h3>
    <div class="album n${Math.min(4, PHOTOS.length)} rv">${PHOTOS.slice(0, 4).map((u, i) => `<button type="button" class="album-tile" data-i="${i}" aria-label="Xem ảnh cưới ${i + 1}" style="background-image:url(&quot;${esc(u.replace(/["\\]/g, '\\$&'))}&quot;)"></button>`).join('')}</div>
    <button type="button" class="album-all rv" data-i="0">Xem ${PHOTOS.length > 4 ? `tất cả ${PHOTOS.length} ảnh` : 'trình chiếu'} <span aria-hidden="true">›</span></button>` : ''}
  </div></section>` : ''}

  <section class="band red silk" id="rsvp"><div class="band-in">
    ${hasGift ? '' : title('Hồi âm', '')}
    <div class="paper-card on-red rv">
      <h2 class="reply-title">Thiệp hồi âm</h2>
      <p class="caps reply-sub">${dmy(c.rsvpBy) ? `Xin phản hồi trước ${dmy(c.rsvpBy).replace(/\//g, '.')}` : 'Xin cho gia đình biết'}</p>
      <p class="reply-lead">Để gia đình chuẩn bị chỗ ngồi chu đáo. Thiệp này giữ ${x.seats} chỗ cho ${ad}.</p>
      ${r ? `<div class="done-box" id="rsvpDone">${rsvpSummary(x, events)} <button class="btn" type="button" id="editRsvp">Sửa</button></div>` : ''}
      <form class="reply ${r ? 'hidden' : ''}" id="rsvpForm">
        <div class="stamps" role="radiogroup" aria-label="Có tham dự không">
          ${[['yes', '✓', 'Sẽ đến'], ['maybe', '?', 'Chưa chắc'], ['no', '✕', 'Không đến được']].map(([v, i, l]) => `<input type="radio" name="st" id="st-${v}" value="${v}" ${r?.status === v || (!r && v === 'yes') ? 'checked' : ''}><label for="st-${v}"><i aria-hidden="true">${i}</i>${l}</label>`).join('')}
        </div>
        <div class="stepper"><label for="ppl">Số người</label><button type="button" data-step="-1" aria-label="Bớt một người">−</button><input type="number" id="ppl" min="1" max="${x.seats}" value="${r?.people || x.seats}" inputmode="numeric"><button type="button" data-step="1" aria-label="Thêm một người">+</button><small>tối đa ${x.seats}</small></div>
        ${evs.length > 1 ? `<fieldset class="checks"><legend>Sẽ dự</legend>
          ${evs.map(e => `<label for="ev-${esc(e.id)}"><input type="checkbox" id="ev-${esc(e.id)}" value="${esc(e.id)}" ${!r || r.events?.includes(e.id) ? 'checked' : ''}> ${esc(e.name)} · ${esc(e.time)}</label>`).join('')}
        </fieldset>` : evs.map(e => `<input type="hidden" class="ev-hidden" value="${esc(e.id)}">`).join('')}
        ${fromFar ? `<fieldset class="checks"><legend>Hỗ trợ khách ở xa</legend>
          <label for="need-shuttle"><input type="checkbox" id="need-shuttle" ${r?.shuttle ? 'checked' : ''}> Cần xe đón ở sân bay / bến xe</label>
          <label for="need-room"><input type="checkbox" id="need-room" ${r?.room ? 'checked' : ''}> Cần hỗ trợ đặt phòng nghỉ</label></fieldset>` : ''}
        <label class="field" for="rnote"><span>Ghi chú (ăn chay, dị ứng, đi cùng trẻ nhỏ…)</span><textarea id="rnote" rows="2">${esc(r?.note || '')}</textarea></label>
        <div class="reply-acts"><button class="btn-gold" type="submit">Gửi hồi âm</button>${r ? '<button class="btn" type="button" id="cancelRsvp">Hủy, giữ như cũ</button>' : ''}</div>
      </form>
    </div>
  </div></section>

  ${hasGift ? `
  <section class="band red silk" id="gift"><div class="band-in">
    ${title('Hộp mừng cưới', 'Gửi quà mừng từ xa')}
    <p class="band-lead rv">Dành cho ai ở xa hoặc không thể có mặt. Sự hiện diện và lời chúc đã là món quà quý nhất với chúng tôi.</p>
    <div class="gift-tabs rv" role="group" aria-label="Chọn bên nhận">
      ${['trai', 'gai'].filter(s => c.bank[s].acc).map(s => `<button type="button" data-side="${s}" aria-pressed="${giftSide === s}">Mừng nhà ${s === 'trai' ? 'trai' : 'gái'}</button>`).join('')}
    </div>
    <div class="lixi k3 rv" id="lixi">${K3.lixi(hySeal(40))}</div>
    <div id="giftOpen" class="gift-open hidden">
      <div class="bank" id="bankInfo"></div>
      <div class="gift-foot">
        <label class="field" for="gamt"><span>Số tiền đã gửi (không bắt buộc)</span><input type="number" id="gamt" min="0" step="50000" placeholder="Ví dụ 500000" value="${x.gift?.amount || ''}"></label>
        <div class="chips"><button class="btn solid" type="button" id="sentGift">${x.gift?.selfReported ? 'Đã báo gửi · cập nhật' : 'Tôi đã chuyển khoản'}</button><button class="btn" type="button" id="closeGift">Thu gọn</button></div>
      </div>
    </div>
  </div></section>` : ''}

  <section class="band paper" id="wish"><div class="paper-card">
    ${title('Sổ lưu bút', `Đôi lời gửi ${esc(c.groom)} &amp; ${esc(c.bride)}`, true)}
    <form id="wishForm" class="reply rv">
      <label class="field" for="wtext"><span class="sr">Lời chúc</span><textarea id="wtext" rows="3" maxlength="500" placeholder="Viết lời chúc… (hiện cùng tên ${ad})">${esc(x.wish?.text || '')}</textarea></label>
      <div class="reply-acts"><button class="btn-gold" type="submit">${x.wish ? 'Cập nhật lời chúc' : 'Gửi lời chúc'}</button></div>
    </form>
    <div class="wishes rv">${wishes.map(o => `<figure class="wish"><blockquote>${esc(o.text)}</blockquote><figcaption>${esc(o.name)} · ${ago(o.at)}</figcaption></figure>`).join('') || '<small class="muted">Chưa có lời chúc nào. Hãy là người đầu tiên!</small>'}</div>
  </div></section>

  <section class="band red silk closing"><div class="band-in">
    ${c.livestream ? `<div class="live rv"><p class="caps">Không thể đến?</p><p>Buổi lễ được phát trực tiếp cho người thân ở xa.</p><a class="btn" href="${esc(c.livestream)}" target="_blank" rel="noopener">Mở link xem trực tiếp</a></div>` : ''}
    <div class="ttl rv"><h2 class="script foil flow">Hẹn gặp nhau ngày vui</h2><p class="caps">${esc(c.groom)} &amp; ${esc(c.bride)}${shortDate ? ' · ' + shortDate : ''}</p></div>
    <div class="closing-hy rv"><button class="phao-xu" id="phaoXu" type="button" aria-label="Bắn pháo giấy"><i></i></button><p class="phao-hint">Chạm để bắn pháo giấy</p></div>
    <p class="foot">Thiệp riêng mã ${esc(x.code.toUpperCase())} · Xin đừng chuyển tiếp link này, vì phần xác nhận gắn với tên ${ad}.</p>
  </div></section>
  </div>`;

    bind();
    window.NoiKhoi?.start(); // chiều sâu và chuyển động của các vật nổi khối
    reveal();
    if (keep === 'gift') openGift(true);
  }

  /* hiện dần từng phần khi cuộn tới; lần vẽ lại sau khi gửi xác nhận thì hiện ngay */
  let io = null;
  function reveal() {
    const els = document.querySelectorAll('.rv:not(.in)');
    if (still || revealedOnce || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); revealedOnce = true; return; }
    revealedOnce = true;
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => io.observe(e));
  }
  function tick() { // đồng hồ đếm ngược chạy từng giây
    const el = $('#cd'); if (!el || !S.target) return;
    const left = S.target - Date.now(); if (left <= 0) { el.remove(); return; }
    const v = cdParts(left); el.querySelectorAll('b').forEach((b, i) => { const t = two(v[i]); if (b.textContent !== t) b.textContent = t; });
  }

  function rsvpSummary(x, events) {
    const r = x.rsvp, m = { yes: 'Sẽ đến', maybe: 'Chưa chắc', no: 'Không đến được' }[r.status];
    const ev = (r.events || []).map(k => events.find(e => e.id === k)?.name).filter(Boolean).join(', ');
    return `<b>${m}</b>${r.status !== 'no' ? ` · ${r.people} người${ev ? ' · ' + esc(ev) : ''}` : ''}${r.shuttle ? ' · cần xe đón' : ''}${r.room ? ' · cần phòng' : ''}${r.note ? `<br><span class="muted">Ghi chú: ${esc(r.note)}</span>` : ''}`;
  }

  function backTo(id) { const s = $(id); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); }
  function rerender(keep) { const y = scrollY; render(keep); scrollTo(0, y); }
  async function act(btn, action, body, okMsg, keep) {
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Đang gửi…';
    try {
      const res = await send(action, body);
      if (!res.ok) throw new Error(res.error || 'Lỗi');
      const cheer = action === 'rsvp' && body.status === 'yes' && S.guest.rsvp?.status !== 'yes';
      S.guest = res.guest;
      if (action === 'wish') S.wishes = [{ name: S.guest.name, text: body.text, at: Date.now() }].concat(S.wishes.filter(w => w.name !== S.guest.name));
      toast(okMsg); rerender(keep); if (cheer) window.PhaoGiay?.corners(2); // khách báo sẽ đến
    } catch (e) { toast('Chưa gửi được: ' + e.message + '. Vui lòng thử lại.'); btn.disabled = false; btn.textContent = old; }
  }

  function openGift(instant) {
    const l = $('#lixi'); if (!l) return;
    if (instant) { l.classList.add('instant'); requestAnimationFrame(() => requestAnimationFrame(() => l.classList.remove('instant'))); }
    l.classList.add('open'); $('#openGift').setAttribute('aria-expanded', 'true'); $('#lixiHint').textContent = 'Quét mã để mừng';
    const box = $('#giftOpen'); box.classList.remove('hidden'); drawGift();
    if (!instant && !still) { box.style.setProperty('--gh', box.scrollHeight + 'px'); box.classList.add('unfold'); box.onanimationend = e => { if (e.target === box) box.classList.remove('unfold'); }; } // thông tin ngân hàng mở dần theo bao
  }
  function closeGift() {
    $('#lixi').classList.remove('open'); $('#openGift').setAttribute('aria-expanded', 'false'); $('#lixiHint').textContent = 'Chạm để mở bao lì xì';
    $('#giftOpen').classList.add('hidden'); $('#giftOpen').classList.remove('unfold'); backTo('#gift'); $('#openGift').focus();
  }
  function drawGift() {
    const c = S.cfg; if (!c.bank[giftSide].acc) giftSide = c.bank.trai.acc ? 'trai' : 'gai';
    const b = c.bank[giftSide], memo = giftMemo(S.guest.code), box = $('#qr');
    document.querySelectorAll('.gift-tabs button').forEach(o => o.setAttribute('aria-pressed', o.dataset.side === giftSide));
    box.innerHTML = '';
    const ok = !!(window.QRCode && b.bin);
    // mức sửa lỗi H để chữ 囍 che giữa mã vẫn quét được; vẽ 328px rồi thu nhỏ cho nét trên màn hình sắc
    if (ok) new QRCode(box, { text: vietqr({ bin: b.bin, acc: b.acc, memo }), width: 328, height: 328, colorDark: '#3d0a0d', colorLight: '#fffaf0', correctLevel: QRCode.CorrectLevel.H });
    else box.innerHTML = '<div class="qr-missing">Không tạo được mã QR. Hãy chuyển khoản theo thông tin bên dưới.</div>';
    $('#qrHy').classList.toggle('hidden', !ok);
    $('#lixiLabel').textContent = `Mừng nhà ${giftSide === 'trai' ? 'trai' : 'gái'} · ${b.bankName || BANK_NAMES[b.bin] || b.bin}`;
    $('#bankInfo').innerHTML = `<dl>
      <dt>Ngân hàng</dt><dd>${esc(b.bankName || BANK_NAMES[b.bin] || b.bin)}</dd>
      <dt>Chủ TK</dt><dd>${esc(b.holder)}</dd>
      <dt>Số TK</dt><dd><code>${esc(b.acc)}</code> <button class="btn mini" type="button" id="cpAcc">Sao chép</button></dd>
      <dt>Nội dung</dt><dd><code>${memo}</code> <button class="btn mini" type="button" id="cpMemo">Sao chép</button></dd>
    </dl><p class="hint">Mở app ngân hàng và quét mã. Nội dung đã điền sẵn để cô dâu chú rể biết quà của ai và gửi lời cảm ơn.</p>`;
    $('#cpAcc').onclick = () => copy(b.acc, 'Đã sao chép số tài khoản');
    $('#cpMemo').onclick = () => copy(memo, 'Đã sao chép nội dung chuyển khoản');
  }

  /* ---------- nhạc nền: phát khi khách chạm con dấu; nút bật/tắt nổi ở góc màn hình ---------- */
  const MUSIC_KEY = 'thiep-nhac';
  const NOTE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18.5V6.2l10-2.2v11.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6.6" cy="18.5" r="2.6" fill="currentColor"/><circle cx="16.6" cy="15.8" r="2.6" fill="currentColor"/><path class="slash" d="M3.5 3.5l17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const music = {
    a: null, src: '', btn: null, started: false, fadeT: null,
    want: (() => { try { return localStorage.getItem(MUSIC_KEY) !== 'off'; } catch (e) { return true; } })(),
    setup(cfg) {
      const v = String(cfg.music || '').trim();
      if (/^(tắt|tat|off|không|khong)$/i.test(v)) return; // chủ thiệp tắt nhạc trong Sheet
      this.src = /^https?:\/\//.test(v) ? v : CFG.assetBase + 'nhac-nen.mp3';
      const b = this.btn = document.createElement('button');
      b.type = 'button'; b.className = 'music-btn'; b.innerHTML = NOTE; b.onclick = () => this.toggle();
      document.body.appendChild(b); this.paint();
      document.addEventListener('visibilitychange', () => { // tạm dừng khi khách chuyển ứng dụng
        if (!this.a || !this.started) return;
        if (document.hidden) this.a.pause(); else if (this.want) this.a.play().catch(() => { });
      });
    },
    play() { // gọi trong lúc khách chạm (con dấu, nút nhạc) để trình duyệt cho phép phát tiếng
      if (!this.src || !this.want) return;
      if (!this.a) {
        this.a = new Audio(this.src); this.a.loop = true; this.a.volume = 0;
        ['playing', 'pause'].forEach(ev => this.a.addEventListener(ev, () => this.paint()));
      }
      this.started = true;
      const p = this.a.play();
      if (p) p.then(() => this.fade(0.6)).catch(() => this.waitTouch());
    },
    waitTouch() { // trình duyệt chặn tự phát (ví dụ tải lại trang): phát ở lần chạm kế tiếp
      const go = e => {
        if (this.btn && this.btn.contains(e.target)) return;
        document.removeEventListener('pointerdown', go, true); document.removeEventListener('keydown', go, true); this.play();
      };
      document.addEventListener('pointerdown', go, true); document.addEventListener('keydown', go, true);
    },
    fade(to) {
      clearInterval(this.fadeT); const a = this.a;
      this.fadeT = setInterval(() => { a.volume = Math.min(to, a.volume + 0.04); if (a.volume >= to) clearInterval(this.fadeT); }, 100);
    },
    toggle() {
      if (this.want && this.started && this.a && this.a.paused) { this.play(); return; } // đang bị chặn: chạm nút để phát
      this.want = !this.want;
      try { localStorage.setItem(MUSIC_KEY, this.want ? 'on' : 'off'); } catch (e) { }
      if (this.want) { if (opened) this.play(); } else if (this.a) this.a.pause();
      this.paint();
      toast(this.want ? 'Đã bật nhạc nền' : 'Đã tắt nhạc nền');
    },
    paint() {
      if (!this.btn) return;
      const playing = !!(this.a && !this.a.paused);
      this.btn.classList.toggle('off', !this.want); this.btn.classList.toggle('playing', playing);
      this.btn.setAttribute('aria-pressed', String(this.want));
      this.btn.title = this.want ? 'Tắt nhạc nền' : 'Bật nhạc nền';
      this.btn.setAttribute('aria-label', this.btn.title);
    }
  };

  /* ---------- ảnh cưới: trình chiếu sau khi mở phong bì, hết ảnh thì vào ruột thiệp ---------- */
  let PHOTOS = [], photosReady = Promise.resolve();
  function photoUrl(u) {
    u = String(u || '').trim(); if (!u) return '';
    const id = (/drive\.google\.com\/file\/d\/([\w-]+)/.exec(u) || /drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([\w-]+)/.exec(u) || [])[1];
    if (id) return `https://lh3.googleusercontent.com/d/${id}=w1600`; // link chia sẻ Google Drive -> link ảnh
    return /^https?:\/\//.test(u) ? u : CFG.assetBase + '../' + u.replace(/^\/+/, '');
  }
  async function loadPhotos(cfg) {
    let folder = [];
    try { const r = await fetch(CFG.assetBase + '../anh-cuoi/danh-sach.json', { cache: 'no-cache' }); if (r.ok) folder = (await r.json()).map(photoUrl); } catch (e) { }
    const sheet = (cfg.photos || []).map(photoUrl).filter(Boolean);
    PHOTOS = DEMO && folder.length ? folder : folder.concat(sheet); // bản thử: có ảnh thật trong site/anh-cuoi/ thì thay ảnh mẫu
    if (PHOTOS[0]) new Image().src = PHOTOS[0]; // tải trước ảnh đầu trong lúc khách còn ở phong bì
  }
  function slideshow(done, start = 0) {
    const c = S.cfg, n = PHOTOS.length, DUR = 4000;
    const el = document.createElement('div');
    el.className = 'slides'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Ảnh cưới ${c.groom} và ${c.bride}`);
    el.innerHTML = `<div class="slides-bars" aria-hidden="true">${PHOTOS.map(() => '<span><i></i></span>').join('')}</div>
      <div class="slides-stage"></div>
      <button type="button" class="slides-skip">Bỏ qua <span aria-hidden="true">›</span></button>
      <div class="slides-names">${esc(c.groom)} <span>&amp;</span> ${esc(c.bride)}</div>`;
    document.body.appendChild(el);
    const stage = el.querySelector('.slides-stage'), bars = [...el.querySelectorAll('.slides-bars i')];
    const slides = PHOTOS.map(src => {
      const f = document.createElement('figure'); f.className = 'slide';
      f.innerHTML = '<div class="slide-bg"></div><img alt="">'; stage.appendChild(f); return { f, src, ready: null };
    });
    const load = k => {
      const s = slides[k]; if (!s) return Promise.resolve(false);
      return s.ready || (s.ready = new Promise(res => {
        const img = s.f.querySelector('img'); img.onload = () => res(true); img.onerror = () => res(false); img.src = s.src;
        s.f.querySelector('.slide-bg').style.backgroundImage = `url("${s.src.replace(/["\\]/g, '\\$&')}")`;
      }));
    };
    let cur = -1, timer = null, seq = 0, finished = false;
    async function go(k) {
      clearTimeout(timer); const my = ++seq;
      if (k >= n) return finish();
      k = Math.max(0, k);
      const ok = await Promise.race([load(k), new Promise(r => setTimeout(() => r(true), 6000))]);
      if (finished || my !== seq) return;
      if (!ok) return go(k + 1); // ảnh lỗi: bỏ qua
      load(k + 1);
      slides.forEach((s, j) => s.f.classList.toggle('on', j === k));
      bars.forEach((b, j) => { b.style.transition = 'none'; b.style.width = j < k ? '100%' : '0'; });
      void bars[k].offsetWidth; bars[k].style.transition = `width ${DUR}ms linear`; bars[k].style.width = '100%';
      cur = k; timer = setTimeout(() => go(k + 1), DUR);
    }
    function finish() {
      if (finished) return; finished = true; clearTimeout(timer);
      document.removeEventListener('keydown', onKey); el.classList.add('out');
      setTimeout(() => { el.remove(); done(); }, still ? 0 : 700);
    }
    function onKey(e) { if (e.key === 'Escape') finish(); else if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1); }
    el.querySelector('.slides-skip').onclick = finish;
    stage.onclick = e => { const r = stage.getBoundingClientRect(); go(e.clientX - r.left < r.width / 3 ? cur - 1 : cur + 1); }; // chạm trái: ảnh trước, chạm phải: ảnh sau
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => el.classList.add('in'));
    el.querySelector('.slides-skip').focus({ preventScroll: true });
    go(start);
  }

  /* ---------- long phụng 3D bay ra từ cửa son (long-phung-3d.js); máy không hợp hoặc mạng chậm thì cửa mở kiểu đơn giản ---------- */
  const FLY_3D = true; // đổi thành false nếu không muốn dùng
  let flight = Promise.resolve(null);
  function prepareFlight() {
    const net = navigator.connection || {}, force = CFG.fly3d === 'force';
    if (!FLY_3D || opened || still || net.saveData || /2g/.test(net.effectiveType || '') || navigator.deviceMemory < 2 && !force) return;
    flight = new Promise((ok, no) => { const s = document.createElement('script'); s.src = CFG.assetBase + 'long-phung-3d.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); })
      .then(() => document.fonts.ready).then(() => LongPhung3D.create($('#env'), CFG.assetBase, force)).catch(e => { console.warn('Không dùng được bản 3D:', e); return null; });
  }

  async function openCard() {
    if (opened) return;
    opened = true;
    try { sessionStorage.setItem(OPEN_KEY, '1'); } catch (e) { }
    music.play();
    const gate = $('#env');
    const show = () => {
      $('#app').classList.remove('sealed');
      const ins = $('#inside'); ins.hidden = false; ins.classList.add('reveal');
      scrollTo(0, 0); $('#top').focus({ preventScroll: true });
      setTimeout(() => window.PhaoGiay?.corners(), 700); // vừa qua cửa: tên cô dâu chú rể hiện ra
    };
    const next = () => { gate.hidden = true; photosReady.then(() => PHOTOS.length ? slideshow(show) : show()); };
    if (still) return next();
    $('#seal').classList.add('pressed');
    const bay = await Promise.race([flight, new Promise(r => setTimeout(r, 900))]); // khách chạm sớm: chờ tối đa 0,9 giây
    if (!bay) { flight.then(b => b && b.dispose()); gate.classList.add('opening'); setTimeout(() => gate.classList.add('fade'), 1900); setTimeout(next, 2500); return; } // cửa mở, ánh vàng, rồi mờ dần
    const skip = e => { if (!e.key || e.key === 'Escape') bay.skip(); };
    gate.onclick = skip; document.addEventListener('keydown', skip); // chạm lần nữa để bỏ qua
    bay.play(() => { // cửa mờ dần, lộ ảnh cưới hoặc trang bìa ngay phía sau
      document.removeEventListener('keydown', skip); gate.onclick = null;
      gate.style.height = gate.offsetHeight + 'px'; gate.classList.add('leave');
      photosReady.then(() => {
        if (PHOTOS.length) slideshow(show); else { show(); gate.classList.add('fade'); }
        setTimeout(() => { gate.hidden = true; bay.dispose(); }, 950);
      });
    });
  }

  let rained = false;
  function bindPhao() {
    const b = $('#phaoXu'); if (!b) return;
    if (!window.PhaoGiay) { b.disabled = true; $('.phao-hint').remove(); return; } // tắt pháo hoặc máy giảm chuyển động: đồng xu chỉ để trang trí
    b.onclick = () => { const r = b.getBoundingClientRect(); PhaoGiay.at(r.left + r.width / 2, r.top + r.height / 2); };
    if (rained || !('IntersectionObserver' in window)) return;
    const w = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && !rained) { rained = true; w.disconnect(); PhaoGiay.rain(); } }, { threshold: 1 }); w.observe(b); // lời kết
  }
  function bind() {
    bindPhao();
    $('#env').onclick = openCard; // chạm con dấu hoặc bất kỳ đâu trên phong bì
    const ed = $('#editRsvp'); if (ed) ed.onclick = () => { $('#rsvpDone').classList.add('hidden'); $('#rsvpForm').classList.remove('hidden'); };
    const cr = $('#cancelRsvp'); if (cr) cr.onclick = () => { $('#rsvpForm').reset(); $('#rsvpForm').classList.add('hidden'); $('#rsvpDone').classList.remove('hidden'); backTo('#rsvp'); $('#editRsvp').focus(); };
    document.querySelectorAll('.stepper button').forEach(b => b.onclick = () => { const i = $('#ppl'); i.value = Math.min(S.guest.seats, Math.max(1, (+i.value || 1) + +b.dataset.step)); });
    document.querySelectorAll('.album-tile, .album-all').forEach(b => b.onclick = () => slideshow(() => b.focus({ preventScroll: true }), +b.dataset.i));
    $('#rsvpForm').onsubmit = e => {
      e.preventDefault();
      const st = document.querySelector('input[name=st]:checked').value;
      const evs = [...document.querySelectorAll('#rsvpForm input[id^=ev-]:checked, #rsvpForm .ev-hidden')].map(i => i.value);
      act(e.submitter || $('#rsvpForm button[type=submit]'), 'rsvp', {
        status: st, people: Math.min(S.guest.seats, Math.max(1, +$('#ppl').value || 1)), events: evs,
        shuttle: !!$('#need-shuttle')?.checked, room: !!$('#need-room')?.checked, note: $('#rnote').value.trim()
      }, st === 'no' ? 'Đã ghi nhận. Cảm ơn bạn đã báo trước!' : 'Đã ghi nhận xác nhận. Hẹn gặp bạn!');
    };
    $('#wishForm').onsubmit = e => {
      e.preventDefault(); const t = $('#wtext').value.trim(); if (!t) { toast('Bạn chưa viết lời chúc'); return; }
      act(e.submitter || $('#wishForm button'), 'wish', { text: t }, 'Cảm ơn lời chúc của bạn!');
    };
    if ($('#openGift')) {
      $('#openGift').onclick = () => $('#lixi').classList.contains('open') ? closeGift() : openGift();
      $('#closeGift').onclick = closeGift;
      document.querySelectorAll('.gift-tabs button').forEach(b => b.onclick = () => { giftSide = b.dataset.side; if ($('#lixi').classList.contains('open')) drawGift(); else openGift(); });
      $('#sentGift').onclick = e => act(e.currentTarget, 'gift', { side: giftSide, amount: Math.max(0, +$('#gamt').value || 0) }, 'Cảm ơn bạn! Cô dâu chú rể sẽ nhận được thông báo.', 'gift');
    }
  }

  /* ---------- khởi động ---------- */
  (async function start() {
    if (!CODE && !DEMO) { $('#app').innerHTML = '<p class="sec center">Link thiệp chưa đúng. Vui lòng mở lại link riêng được gửi cho bạn.</p>'; return; }
    try {
      const data = await load();
      if (!data.ok) throw new Error(data.error);
      S = data;
      await loadPhotos(S.cfg); // danh sách ảnh cần có trước khi vẽ album
      render(); setInterval(tick, 1000); prepareFlight();
      music.setup(S.cfg);
      if (opened) music.play(); // đã mở trong phiên này: phát lại nhạc khi trình duyệt cho phép
      if (opened && location.hash) { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
      const k = 'viewed-' + CODE;
      if (!DEMO && !sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); send('view', {}).catch(() => { }); }
    } catch (e) {
      $('#app').innerHTML = `<div class="sec center"><h2>Chưa mở được thiệp</h2><p class="lead">${esc(e.message)}</p><button class="btn" type="button" onclick="location.reload()">Thử lại</button></div>`;
    }
  })();
})();
