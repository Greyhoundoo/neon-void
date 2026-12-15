/* ===================================================================
   НЕОН БЕЗДНА — отрисовка мира.
   Пиксельный рендер в буфер + мягкий bloom, туманность, параллакс,
   декали, частицы, детализированные враги и боссы.
   =================================================================== */
(function () {
  'use strict';
  const VR = window.VR, G = window.G;
  const W = VR.W, H = VR.H;
  const B = G.B;

  const outCanvas = document.getElementById('game');
  const out = outCanvas.getContext('2d');
  const scene = document.createElement('canvas');
  scene.width = W; scene.height = H;
  const sc = scene.getContext('2d');
  const ent = document.createElement('canvas');
  ent.width = W; ent.height = H;
  const ec = ent.getContext('2d');
  let g = sc;
  g.imageSmoothingEnabled = false;
  ec.imageSmoothingEnabled = false;

  const BW = W >> 1, BH = H >> 1;
  const bloom = document.createElement('canvas');
  bloom.width = BW; bloom.height = BH;
  const bx = bloom.getContext('2d');

  const rnd = Math.round;
  const clamp = VR.clamp;
  const ha = VR.hexA;

  /* ---------------- примитивы ---------------- */
  function pcircle(x, y, r, color) {
    x = rnd(x); y = rnd(y); r = Math.max(1, rnd(r));
    g.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      g.fillRect(x - w, y + dy, w * 2 + 1, 1);
    }
  }

  function ring(x, y, r, color, thick) {
    x = rnd(x); y = rnd(y); r = Math.max(1, rnd(r));
    g.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      g.fillRect(x - w, y + dy, 1, 1);
      g.fillRect(x + w, y + dy, 1, 1);
      if (thick > 1) {
        g.fillRect(x - w + 1, y + dy, 1, 1);
        g.fillRect(x + w - 1, y + dy, 1, 1);
      }
    }
  }

  function pline(x0, y0, x1, y1, color) {
    g.fillStyle = color;
    x0 = rnd(x0); y0 = rnd(y0); x1 = rnd(x1); y1 = rnd(y1);
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    let sxs = x0 < x1 ? 1 : -1, sys = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let guard = 0;
    while (guard++ < 900) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sxs; }
      if (e2 < dx) { err += dx; y0 += sys; }
    }
  }

  function shadow(x, y, rx, ry, a) {
    g.fillStyle = 'rgba(0,0,0,' + a + ')';
    for (let dy = -ry; dy <= ry; dy++) {
      const k = 1 - (dy * dy) / (ry * ry);
      const w = Math.floor(rx * Math.sqrt(Math.max(0, k)));
      g.fillRect(rnd(x - w), rnd(y + dy), w * 2 + 1, 1);
    }
  }

  function poly(x, y, r, n, rot, fill, stroke) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2;
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    if (fill) {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        pline(a[0], a[1], b[0], b[1], stroke);
      }
    }
    return pts;
  }

  /* ---------------- боссы ---------------- */
  function drawBossHive(x, y, r, col, e) {
    // щупальца
    for (let i = 0; i < 6; i++) {
      const a = e.spin * 0.55 + i * 1.047;
      const len = r * (1.35 + 0.3 * Math.sin(e.spin * 2 + i));
      const mx = x + Math.cos(a) * len + Math.sin(e.spin * 3 + i) * 2;
      const my = y + Math.sin(a) * len + Math.cos(e.spin * 2 + i * 2) * 2;
      pline(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, mx, my, ha(col, 0.45));
      pcircle(mx, my, 1, col);
    }
    // мембрана
    g.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + 0.09 * Math.sin(a * 3 + e.spin * 1.6) + 0.045 * Math.sin(a * 5 - e.spin));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = ha(col, 0.3); g.fill();
    g.strokeStyle = col; g.lineWidth = 1; g.stroke();
    // внутренняя полость
    poly(x, y, r * 0.7, 12, e.spin * 0.18, 'rgba(10,3,12,0.5)', ha(col, 0.5));
    // рёбра
    for (let i = 0; i < 8; i++) {
      const a = e.spin * 0.25 + i * 0.785;
      pline(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32,
        x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, ha(col, 0.5));
    }
    // внутренние мешки
    for (let i = 0; i < 3; i++) {
      const a = e.spin * 0.7 + i * 2.094;
      const sx = x + Math.cos(a) * r * 0.4, sy = y + Math.sin(a) * r * 0.4;
      pcircle(sx, sy, r * 0.19, ha(col, 0.3));
      ring(sx, sy, r * 0.27, ha(col, 0.55), 1);
    }
    // ядро
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 3.2);
    pcircle(x, y, r * 0.26 + pulse * 1.4, '#ffe3ea');
    ring(x, y, r * 0.4, col, 2);
  }

  function drawBossDrone(x, y, r, col, e) {
    // вращающееся кольцо наведения
    for (let i = 0; i < 3; i++) {
      const a0 = e.spin * 0.9 + i * 2.094;
      for (let k = 0; k < 11; k++) {
        const aa = a0 + k * 0.052;
        pcircle(x + Math.cos(aa) * r * 1.62, y + Math.sin(aa) * r * 1.62, 1, ha(col, 0.55));
      }
    }
    const a = e.aimAng || 0;
    g.save();
    g.translate(rnd(x), rnd(y));
    g.rotate(a);
    // корпус
    g.beginPath();
    g.moveTo(r * 1.55, 0);
    g.lineTo(r * 0.62, -r * 0.86);
    g.lineTo(-r * 0.85, -r * 0.68);
    g.lineTo(-r * 1.22, 0);
    g.lineTo(-r * 0.85, r * 0.68);
    g.lineTo(r * 0.62, r * 0.86);
    g.closePath();
    g.fillStyle = ha(col, 0.34);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 1.2;
    g.stroke();
    // бронепластины
    pline(-r * 0.6, -r * 0.5, r * 0.4, -r * 0.5, ha(col, 0.55));
    pline(-r * 0.6, r * 0.5, r * 0.4, r * 0.5, ha(col, 0.55));
    pline(-r * 0.5, 0, r * 0.7, 0, ha(col, 0.3));
    // орудия
    g.fillStyle = col;
    g.fillRect(r * 0.55, -r * 0.66, r * 0.95, 2);
    g.fillRect(r * 0.55, r * 0.5, r * 0.95, 2);
    g.fillRect(r * 1.35, -r * 0.7, 2, 6);
    g.fillRect(r * 1.35, r * 0.46, 2, 6);
    // сенсор
    pcircle(r * 0.15, 0, r * 0.2, '#ffe3ea');
    ring(r * 0.15, 0, r * 0.3, col, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(-r * 0.9, -1, 3, 2);
    g.restore();
    // маркировка Кольца
    g.fillStyle = ha(col, 0.7);
    g.fillRect(rnd(x - 3), rnd(y + r + 3), 6, 1);
    g.fillRect(rnd(x - 1), rnd(y + r + 1), 2, 5);
  }

  function drawBossChaos(x, y, r, col, e) {
    // призрачные копии
    for (let k = 3; k >= 1; k--) {
      const ox = Math.sin(e.spin * 1.3 + k * 1.7) * r * 0.45;
      const oy = Math.cos(e.spin * 1.1 + k * 2.1) * r * 0.3;
      poly(x + ox, y + oy, r * (1 - 0.05 * k), 6, e.spin * 0.3 + k, ha(col, 0.05), null);
    }
    // осколки памяти
    for (let i = 0; i < 7; i++) {
      const a = e.spin * (0.5 + 0.08 * i) + i * 0.9;
      const rr = r * (1.02 + 0.42 * Math.sin(e.spin * 0.8 + i));
      const sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr;
      poly(sx, sy, 2 + 1.2 * Math.sin(i + e.spin), 3, a * 2, ha(col, 0.3), col);
    }
    // рваное тело
    poly(x, y, r * 0.88, 7, e.spin * 0.4, ha(col, 0.3), col);
    poly(x, y, r * 0.44, 5, -e.spin * 0.7, null, ha(col, 0.8));
    // глитч-полосы
    for (let i = 0; i < 3; i++) {
      const yy = y + Math.sin(e.spin * 2 + i * 2) * r * 0.75;
      const w = r * (1.1 + 0.5 * Math.sin(i + e.spin * 3));
      g.fillStyle = ha(col, 0.45);
      g.fillRect(rnd(x - w / 2 + Math.sin(e.spin * 5 + i) * 4), rnd(yy), rnd(w), 1);
    }
    // пустой центр
    pcircle(x, y, r * 0.12, 'rgba(8,4,16,0.9)');
    ring(x, y, r * 0.22, '#ffe3ea', 2);
  }

  function drawBossBeacon(x, y, r, col, e) {
    // луч
    const ba = e.beamAng !== undefined ? e.beamAng : e.spin * 0.4;
    for (let i = 0; i < 2; i++) {
      const a = ba + i * Math.PI;
      const spread = 0.15;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a - spread) * r * 5.5, y + Math.sin(a - spread) * r * 5.5);
      g.lineTo(x + Math.cos(a + spread) * r * 5.5, y + Math.sin(a + spread) * r * 5.5);
      g.closePath();
      g.fillStyle = ha(col, 0.06);
      g.fill();
      pline(x, y, x + Math.cos(a) * r * 5.5, y + Math.sin(a) * r * 5.5, ha(col, 0.22));
    }
    // основание башни
    poly(x, y, r * 1.22, 8, e.spin * 0.15, ha(col, 0.22), col);
    poly(x, y, r * 0.92, 8, -e.spin * 0.1, null, ha(col, 0.65));
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4 + e.spin * 0.15;
      pline(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5,
        x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, ha(col, 0.5));
    }
    // линза
    pcircle(x, y, r * 0.3, '#f2fff9');
    ring(x, y, r * 0.44, col, 2);
    ring(x, y, r * 0.62, ha(col, 0.35), 1);
    const ta = e.spin * 2.2;
    pcircle(x + Math.cos(ta) * r * 0.78, y + Math.sin(ta) * r * 0.78, 1, '#ffffff');
  }

  /* ---------------- фон ---------------- */
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: Math.random() * W, y: Math.random() * H,
      z: Math.random() < 0.2 ? 2 : 1,
      sp: 3 + Math.random() * 10,
      a: 0.12 + Math.random() * 0.5,
      ph: Math.random() * 6.28,
      c: Math.random() < 0.22 ? '#c9a35e' : (Math.random() < 0.35 ? '#9aa8b2' : '#c3ccd3')
    });
  }

  const motes = [];
  for (let i = 0; i < 26; i++) {
    motes.push({
      x: Math.random() * W, y: Math.random() * H,
      dx: VR.rnd(-3, 3), dy: VR.rnd(2, 9),
      s: Math.random() < 0.25 ? 2 : 1,
      ph: Math.random() * 6.28,
      c: Math.random() < 0.3 ? '#c9a35e' : '#9aa8b2'
    });
  }

  const redVig = document.createElement('canvas');
  redVig.width = W; redVig.height = H;
  (function () {
    const x = redVig.getContext('2d');
    const v = x.createRadialGradient(W / 2, H / 2, H * 0.16, W / 2, H / 2, W * 0.6);
    v.addColorStop(0, 'rgba(255,30,60,0)');
    v.addColorStop(1, 'rgba(255,20,50,0.6)');
    x.fillStyle = v;
    x.fillRect(0, 0, W, H);
  })();

  // спрайт подпалины
  const scorch = document.createElement('canvas');
  scorch.width = scorch.height = 64;
  (function () {
    const x = scorch.getContext('2d');
    const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = grd;
    x.fillRect(0, 0, 64, 64);
  })();

  G.updateMenu = function (dt) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y -= s.sp * dt;
      if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; }
    }
  };

  /* ---------------- палуба станции ---------------- */
  const deck = document.createElement('canvas');
  deck.width = W; deck.height = H;
  (function buildDeck() {
    const x = deck.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#070b0e';
    x.fillRect(0, 0, W, H);

    const pw = 40, ph = 28;
    for (let py = B.y0; py < B.y1; py += ph) {
      for (let px = B.x0; px < B.x1; px += pw) {
        const alt = ((px / pw | 0) + (py / ph | 0)) % 2 === 0;
        x.fillStyle = alt ? '#0b1217' : '#0a1015';
        x.fillRect(px + 1, py + 1, pw - 2, ph - 2);
        x.strokeStyle = '#121b21';
        x.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
        x.fillStyle = '#1d2a33';
        x.fillRect(px + 3, py + 3, 1, 1);
        x.fillRect(px + pw - 4, py + 3, 1, 1);
        x.fillRect(px + 3, py + ph - 4, 1, 1);
        x.fillRect(px + pw - 4, py + ph - 4, 1, 1);
      }
    }

    // предупреждающие полосы у стен
    for (let i = 0; i < 2; i++) {
      const yy = i === 0 ? B.y0 + 2 : B.y1 - 5;
      for (let px = B.x0 + 4; px < B.x1 - 4; px += 12) {
        x.fillStyle = 'rgba(232,163,61,0.16)';
        x.fillRect(px, yy, 5, 3);
        x.fillStyle = 'rgba(0,0,0,0.22)';
        x.fillRect(px + 5, yy, 2, 3);
      }
    }

    // вентиляция
    function vent(vx, vy, vw, vh) {
      x.fillStyle = '#0c151a';
      x.fillRect(vx, vy, vw, vh);
      x.strokeStyle = '#1b2a33';
      x.strokeRect(vx + 0.5, vy + 0.5, vw, vh);
      for (let i = 2; i < vh - 2; i += 3) {
        x.fillStyle = 'rgba(90,110,120,0.22)';
        x.fillRect(vx + 2, vy + i, vw - 4, 1);
      }
    }
    vent(64, 54, 30, 14);
    vent(386, 200, 30, 14);
    vent(212, 214, 34, 12);

    // кабели
    x.strokeStyle = '#0d161c';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(28, 40);
    x.bezierCurveTo(20, 90, 36, 150, 26, 210);
    x.stroke();
    x.strokeStyle = 'rgba(232,163,61,0.10)';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(28, 40);
    x.bezierCurveTo(20, 90, 36, 150, 26, 210);
    x.stroke();

    // разметка палубы
    x.strokeStyle = 'rgba(150,175,188,0.10)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(W / 2, H / 2, 74, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(W / 2, H / 2, 58, 0, Math.PI * 2);
    x.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      x.beginPath();
      x.moveTo(W / 2 + Math.cos(a) * 58, H / 2 + Math.sin(a) * 58);
      x.lineTo(W / 2 + Math.cos(a) * 74, H / 2 + Math.sin(a) * 74);
      x.stroke();
    }

    // трафареты
    x.save();
    x.translate(60, 232);
    x.rotate(-0.05);
    x.fillStyle = 'rgba(150,175,188,0.13)';
    x.font = '700 9px Consolas, monospace';
    x.fillText('КОВЧЕГ-9 / ПАЛУБА 04', 0, 0);
    x.font = '400 6px Consolas, monospace';
    x.fillStyle = 'rgba(150,175,188,0.09)';
    x.fillText('СЕКТОР C-12  ·  ДАВЛЕНИЕ В НОРМЕ', 0, 11);
    x.restore();

    x.save();
    x.translate(328, 64);
    x.rotate(0.03);
    x.fillStyle = 'rgba(232,163,61,0.10)';
    x.font = '700 7px Consolas, monospace';
    x.fillText('ОПАСНО / ВАКУУМ', 0, 0);
    x.restore();

    // царапины и потёртости
    for (let i = 0; i < 26; i++) {
      const sx = VR.rnd(B.x0, B.x1), sy = VR.rnd(B.y0, B.y1);
      x.strokeStyle = 'rgba(120,145,160,' + VR.rnd(0.02, 0.06).toFixed(3) + ')';
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + VR.rnd(-14, 14), sy + VR.rnd(-5, 5));
      x.stroke();
    }

    // световые пятна
    const lamps = [[120, 78], [356, 190], [240, 135], [86, 206], [402, 74]];
    for (let i = 0; i < lamps.length; i++) {
      const grd = x.createRadialGradient(lamps[i][0], lamps[i][1], 0, lamps[i][0], lamps[i][1], 86);
      grd.addColorStop(0, 'rgba(232,163,61,0.055)');
      grd.addColorStop(0.6, 'rgba(232,163,61,0.015)');
      grd.addColorStop(1, 'rgba(232,163,61,0)');
      x.fillStyle = grd;
      x.fillRect(lamps[i][0] - 86, lamps[i][1] - 86, 172, 172);
    }

    const vg = x.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    x.fillStyle = vg;
    x.fillRect(0, 0, W, H);
  })();

  /* ---------------- фон в кадре ---------------- */
  function drawBackground() {
    g.drawImage(deck, 0, 0);

    const biome = (G.run && G.run.biome) || 0;
    const tint = ['rgba(40,70,110,0.05)', 'rgba(110,60,40,0.05)', 'rgba(50,90,70,0.05)'][biome] || 'rgba(0,0,0,0)';
    g.fillStyle = tint;
    g.fillRect(0, 0, W, H);

    const beat = VR.Audio.beat || 0;
    const p = G.p;
    if (p) {
      VR.glow(g, 120, 78, 120, '#e8a33d', 0.025 + beat * 0.012);
      VR.glow(g, 356, 190, 120, '#e8a33d', 0.022 + beat * 0.012);
      VR.glow(g, p.x, p.y, 150, '#b9c6ce', 0.05);
    }

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const x = (((m.x + G.t * m.dx) % W) + W) % W;
      const y = (((m.y - G.t * m.dy) % H) + H) % H;
      const tw = 0.4 + 0.6 * Math.sin(G.t * 1.4 + m.ph);
      g.fillStyle = ha(m.c, 0.06 + 0.1 * tw);
      g.fillRect(rnd(x), rnd(y), m.s, m.s);
    }
  }

  /* ---------------- декали ---------------- */
  function drawDecals() {
    const arr = G.run.decals;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      const k = 1 - d.t / d.max;
      if (k <= 0) continue;
      g.globalAlpha = 0.55 * k;
      g.drawImage(scorch, rnd(d.x - d.r), rnd(d.y - d.r), rnd(d.r * 2), rnd(d.r * 2));
      g.globalAlpha = 1;
      ring(d.x, d.y, d.r * (0.5 + 0.5 * k), ha(d.color, 0.18 * k), 1);
    }
  }

  /* ---------------- игрок ---------------- */
  function drawPlayer() {
    const p = G.p;
    if (!p || !p.alive) return;

    if (p.orbPos) {
      for (let i = 0; i < p.orbPos.length; i++) {
        const o = p.orbPos[i];
        VR.glow(g, o.x, o.y, 18, '#e8a33d', 0.7);
        poly(o.x, o.y, 2.4, 4, G.t * 3 + i, 'rgba(232,163,61,0.85)', '#ffe6bd');
      }
    }

    if (p.dashT > 0) {
      for (let i = 1; i <= 3; i++) {
        const k = i / 4;
        ring(p.x - p.dashDX * i * 5, p.y - p.dashDY * i * 5, 5 - i * 0.6, ha('#b9c6ce', 0.35 - k * 0.25), 1);
      }
    }

    VR.glow(g, p.x, p.y, 30, '#b9c6ce', 0.22);
    shadow(p.x, p.y + 5, 8, 2.5, 0.42);
    ring(p.x, p.y, 13, 'rgba(246,231,204,0.2)', 1);
    if (p.st.aura > 0) ring(p.x, p.y, 22 + 7 * p.st.aura, 'rgba(232,163,61,0.22)', 1);
    if (p.st.orbs > 0) ring(p.x, p.y, 21, 'rgba(232,163,61,0.12)', 1);

    const blink = p.inv > 0 && Math.floor(p.inv * 26) % 2 === 0;

    if (!blink) {
      const speed = Math.hypot(p.vx, p.vy);
      const bank = VR.clamp((p.vx * Math.sin(p.aim) - p.vy * Math.cos(p.aim)) / 130, -1, 1) * 0.13;
      const engine = 3 + Math.min(1, speed / 90) * 4 + Math.sin(G.t * 42) * 0.65;

      g.save();
      g.translate(rnd(p.x), rnd(p.y));
      g.rotate(p.aim + bank);

      // twin engine glow and animated exhaust
      VR.glow(g, -8, -2.4, 12 + engine * 1.2, '#e8a33d', 0.42);
      VR.glow(g, -8, 2.4, 12 + engine * 1.2, '#e8a33d', 0.42);
      poly(-9 - engine * 0.55, -2.4, engine * 0.9, 3, 0, 'rgba(232,163,61,0.72)', null);
      poly(-9 - engine * 0.55, 2.4, engine * 0.9, 3, 0, 'rgba(232,163,61,0.72)', null);

      // swept wings
      g.beginPath();
      g.moveTo(11, 0);
      g.lineTo(3, -2.1);
      g.lineTo(-5.4, -8.2);
      g.lineTo(-4.3, -2.6);
      g.lineTo(-9, -1.7);
      g.lineTo(-9, 1.7);
      g.lineTo(-4.3, 2.6);
      g.lineTo(-5.4, 8.2);
      g.lineTo(3, 2.1);
      g.closePath();
      const hull = g.createLinearGradient(-7, -7, 10, 7);
      hull.addColorStop(0, p.flash > 0 ? '#ffffff' : '#f0ece2');
      hull.addColorStop(0.42, '#7c8b94');
      hull.addColorStop(1, '#1c2a32');
      g.fillStyle = hull;
      g.fill();
      g.strokeStyle = p.flash > 0 ? '#ffffff' : '#f2eee4';
      g.lineWidth = 0.9;
      g.stroke();

      // wing armour and edge markings
      g.beginPath();
      g.moveTo(0, -2.1); g.lineTo(-5.2, -7.2); g.lineTo(-3.3, -2.8);
      g.closePath();
      g.fillStyle = '#26343d'; g.fill();
      g.beginPath();
      g.moveTo(0, 2.1); g.lineTo(-5.2, 7.2); g.lineTo(-3.3, 2.8);
      g.closePath();
      g.fillStyle = '#26343d'; g.fill();
      g.fillStyle = '#e8a33d';
      g.fillRect(-5, -6, 2, 1);
      g.fillRect(-5, 5, 2, 1);

      // cockpit, nose light, centre seam
      g.beginPath();
      g.moveTo(7, 0); g.lineTo(2.5, -1.25); g.lineTo(-1.5, -0.85);
      g.lineTo(-1.5, 0.85); g.lineTo(2.5, 1.25); g.closePath();
      g.fillStyle = p.flash > 0 ? '#ffffff' : '#f6f1e5';
      g.fill();
      g.fillStyle = '#e8a33d';
      g.fillRect(2, -0.6, 2, 1.2);
      g.fillStyle = 'rgba(246,241,229,0.7)';
      g.fillRect(-3, 0, 6, 0.6);
      g.fillStyle = '#ffe9c4';
      g.fillRect(9, -0.5, 2, 1);
      g.restore();

      // Пламя намеренно рисуется как часть силуэта, а не отдельный круглый эффект.
      const back = p.aim + Math.PI;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 18 && Math.random() < 0.45) {
        addExhaust(p.x + Math.cos(back) * 8, p.y + Math.sin(back) * 8, back, spd);
      }
    } else {
      ring(p.x, p.y, 5, 'rgba(125,249,255,0.5)', 1);
    }

    for (let i = 0; i < p.shield; i++) {
      const rr = 9 + i * 2;
      ring(p.x, p.y, rr, ha('#e8a33d', 0.35 + 0.12 * Math.sin(G.t * 5 + i)), 1);
    }
  }

  function addExhaust(x, y, a, spd) {
    const run = G.run;
    if (!run) return;
    run.parts.push({
      x: x, y: y, vx: Math.cos(a + VR.rnd(-0.3, 0.3)) * spd * 0.25,
      vy: Math.sin(a + VR.rnd(-0.3, 0.3)) * spd * 0.25,
      life: 0.22, max: 0.22, color: '#e8a33d', size: 1, drag: 3
    });
  }

  /* ---------------- враги ---------------- */
  function drawEnemy(e) {
    if (e.hidden) {
      ring(e.x, e.y, e.r, ha(e.color, 0.18), 1);
      ring(e.x, e.y, e.r * 0.6, ha(e.color, 0.12), 1);
      return;
    }
    const bob = Math.sin(G.t * 5 + e.id * 1.7) * 0.8;
    const fy = e.y + bob;
    const col = e.flash > 0 ? '#ffffff' : e.color;
    const fill = ha(e.color, e.flash > 0 ? 0.55 : 0.2);
    const rot = G.t * 0.5 + e.id * 0.7;
    const pop = e.spawnT > 0 ? Math.max(0.05, 1 - e.spawnT / 0.3) : 1;
    const jx = e.flash > 0 ? (Math.random() - 0.5) * 1.8 : 0;
    const jy = e.flash > 0 ? (Math.random() - 0.5) * 1.8 : 0;

    g.save();
    if (jx || jy) g.translate(jx, jy);
    if (pop < 1) {
      const s = 0.35 + 0.65 * pop;
      g.translate(e.x, fy);
      g.scale(s, s);
      g.translate(-e.x, -fy);
    }

    shadow(e.x, e.y + e.r * 0.85, e.r * 1.15, e.r * 0.34, 0.3);
    VR.glow(g, e.x, fy, e.r * (e.boss ? 4.4 : 4.6), e.color, e.boss ? 0.15 : 0.17);

    switch (e.type) {
      case 'grunt': {
        poly(e.x, fy, e.r * 1.25, 4, Math.PI / 4 + rot * 0.25, fill, col);
        pcircle(e.x, fy, 1.8, col);
        g.fillStyle = col;
        g.fillRect(rnd(e.x - e.r * 1.5), rnd(fy), 2, 1);
        g.fillRect(rnd(e.x + e.r * 1.5), rnd(fy), 2, 1);
        break;
      }
      case 'swarm':
        pcircle(e.x, fy, e.r, fill);
        ring(e.x, fy, e.r, col, 1);
        pcircle(e.x, fy, 1, col);
        break;
      case 'runner': {
        const a = e.aimAng !== undefined ? e.aimAng : 0;
        const pts = [
          [e.x + Math.cos(a) * e.r * 1.7, fy + Math.sin(a) * e.r * 1.7],
          [e.x + Math.cos(a + 2.2) * e.r, fy + Math.sin(a + 2.2) * e.r],
          [e.x + Math.cos(a - 2.2) * e.r, fy + Math.sin(a - 2.2) * e.r]
        ];
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        g.lineTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.closePath();
        g.fillStyle = fill; g.fill();
        for (let i = 0; i < 3; i++) {
          const A = pts[i], B2 = pts[(i + 1) % 3];
          pline(A[0], A[1], B2[0], B2[1], col);
        }
        break;
      }
      case 'shooter':
        poly(e.x, fy, e.r * 1.3, 6, rot, fill, col);
        ring(e.x, fy, e.r * 0.55, col, 1);
        pcircle(e.x, fy, 1.2, col);
        break;
      case 'splitter': {
        poly(e.x, fy, e.r * 1.25, 8, rot * 0.6, fill, col);
        pline(e.x - e.r * 0.6, fy, e.x + e.r * 0.6, fy, ha(col, 0.8));
        pline(e.x, fy - e.r * 0.6, e.x, fy + e.r * 0.6, ha(col, 0.5));
        break;
      }
      case 'tank':
        poly(e.x, fy, e.r * 1.3, 4, Math.PI / 4, fill, col);
        poly(e.x, fy, e.r * 0.55, 4, Math.PI / 4, null, ha(col, 0.8));
        g.fillStyle = col;
        g.fillRect(rnd(e.x - e.r), rnd(fy - e.r), 1, 1);
        g.fillRect(rnd(e.x + e.r), rnd(fy - e.r), 1, 1);
        g.fillRect(rnd(e.x - e.r), rnd(fy + e.r), 1, 1);
        g.fillRect(rnd(e.x + e.r), rnd(fy + e.r), 1, 1);
        break;
      case 'bomber': {
        pcircle(e.x, fy, e.r, fill);
        ring(e.x, fy, e.r, col, 1);
        const pulse = e.fuse >= 0 ? (1 - e.fuse / 0.85) : 0.2 + 0.15 * Math.sin(G.t * 7);
        ring(e.x, fy, e.r + 2 + pulse * 3, ha(col, 0.7), 1);
        pcircle(e.x, fy, e.r * 0.4 + pulse * 1.5, col);
        break;
      }
      case 'sniper':
        pline(e.x - e.r * 1.8, fy, e.x + e.r * 1.8, fy, col);
        pline(e.x, fy - e.r * 1.8, e.x, fy + e.r * 1.8, col);
        pcircle(e.x, fy, e.r * 0.55, col);
        ring(e.x, fy, e.r * 1.15, ha(col, 0.6), 1);
        break;
      case 'hopper': {
        const squash = e.mode === 'crouch' ? 0.68 : (e.mode === 'leap' ? 1.25 : 1);
        pcircle(e.x, fy, e.r * squash, fill);
        ring(e.x, fy, e.r * 1.15, col, 1);
        g.fillStyle = col;
        g.fillRect(rnd(e.x - e.r * 1.3), rnd(fy + e.r * 0.55), 2, 2);
        g.fillRect(rnd(e.x + e.r * 1.3), rnd(fy + e.r * 0.55), 2, 2);
        if (e.mode === 'crouch') ring(e.x, e.y, e.r + 4, ha(col, 0.45), 1);
        break;
      }
      case 'shield': {
        poly(e.x, fy, e.r * 1.2, 6, rot * 0.5, fill, col);
        pcircle(e.x, fy, 2, col);
        if (e.shieldHp > 0) {
          const k = clamp(e.shieldHp / (e.shieldMax || 1), 0, 1);
          ring(e.x, fy, e.r + 4, ha('#59d8ff', 0.2 + 0.5 * k), 2);
          ring(e.x, fy, e.r + 6, ha('#59d8ff', 0.12 * k), 1);
        }
        break;
      }
      case 'healer':
        ring(e.x, fy, e.r, col, 1);
        ring(e.x, fy, e.r * 0.55, ha(col, 0.7), 1);
        g.fillStyle = col;
        g.fillRect(rnd(e.x) - 3, rnd(fy), 6, 1);
        g.fillRect(rnd(e.x), rnd(fy) - 3, 1, 6);
        if (e.healT < 0.2) ring(e.x, fy, e.r + 5, ha(col, 0.35), 1);
        break;
      case 'orbiter': {
        pcircle(e.x, fy, e.r * 0.8, fill);
        ring(e.x, fy, e.r, col, 1);
        const oa = G.t * 3 + e.id;
        for (let i = 0; i < 2; i++) {
          const A = oa + i * Math.PI;
          pcircle(e.x + Math.cos(A) * (e.r + 4), fy + Math.sin(A) * (e.r + 4), 1, col);
        }
        break;
      }
      case 'boss': {
        const id = e.bossId || 0;
        if (id === 0) drawBossHive(e.x, fy, e.r, col, e);
        else if (id === 1) drawBossDrone(e.x, fy, e.r, col, e);
        else if (id === 2) drawBossChaos(e.x, fy, e.r, col, e);
        else drawBossBeacon(e.x, fy, e.r, col, e);
        VR.glow(g, e.x, fy, e.r * 2.8, e.color, 0.3);
        if (e.phase2) {
          ring(e.x, fy, e.r * 1.75 + Math.sin(G.t * 7) * 2, ha('#ff2d55', 0.45), 1);
          ring(e.x, fy, e.r * 1.9 + Math.cos(G.t * 5) * 2, ha('#ff2d55', 0.18), 1);
        }
        break;
      }
    }

    if (e.elite) ring(e.x, fy, e.r + 3, '#ffcf5c', 1);

    g.restore();

    if (e.hp < e.maxHp && !e.boss && (e.r >= 6 || e.elite)) {
      const w = rnd(e.r * 2.4), h = 2;
      const bxp = rnd(e.x - w / 2), byp = rnd(e.y - e.r - 8);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(bxp, byp, w, h);
      g.fillStyle = e.elite ? '#ffcf5c' : '#ff5c7a';
      g.fillRect(bxp, byp, Math.max(1, rnd(w * clamp(e.hp / e.maxHp, 0, 1))), h);
    }
  }

  /* ---------------- снаряды и дроп ---------------- */
  function drawBullets() {
    const arr = G.run.bullets;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (b.mine) {
        const k = b.armed ? 1 : 0.55;
        VR.glow(g, b.x, b.y, 24 * k + 8, '#ffcf5c', 0.45 * k);
        poly(b.x, b.y, b.armed ? 4 : 3, 4, G.t * 2, 'rgba(255,207,92,0.75)', '#ffe9a8');
        if (b.armed) ring(b.x, b.y, 9 + Math.sin(G.t * 6) * 2, 'rgba(255,207,92,0.35)', 1);
        continue;
      }
      if (b.boomerang) {
        VR.glow(g, b.x, b.y, 20, '#5cffb0', 0.5);
        poly(b.x, b.y, 4.2, 4, G.t * 18, 'rgba(92,255,176,0.85)', '#eafff5');
        continue;
      }
      VR.glow(g, b.x, b.y, b.r * 8, b.color, 0.55);
      if (b.explode > 0) ring(b.x, b.y, b.r + 1.5, ha(b.color, 0.7), 1);
      const sp = Math.hypot(b.vx, b.vy) || 1;
      pline(b.x - (b.vx / sp) * 4, b.y - (b.vy / sp) * 4, b.x, b.y, ha(b.color, 0.6));
      g.fillStyle = '#ffffff';
      g.fillRect(rnd(b.x) - 1, rnd(b.y) - 1, 2, 2);
      g.fillStyle = b.color;
      g.fillRect(rnd(b.x) - 1, rnd(b.y) - 1, 1, 1);
    }
  }

  function drawEBullets() {
    const arr = G.run.ebullets;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      VR.glow(g, b.x, b.y, b.r * 9, b.color, 0.6);
      pcircle(b.x, b.y, b.r, b.color);
      pcircle(b.x, b.y, Math.max(1, b.r - 1.2), '#ffffff');
    }
  }

  function drawDrops() {
    const arr = G.run.drops;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      const by = d.y + Math.sin(G.t * 3.5 + d.x * 0.12) * 1.6;
      if (d.kind === 'xp') {
        VR.glow(g, d.x, by, 8, '#8cff6a', 0.34);
        poly(d.x, by, 2.6, 4, G.t * 2, 'rgba(140,255,106,0.7)', '#b6ff8a');
        g.fillStyle = '#ffffff';
        g.fillRect(rnd(d.x), rnd(by), 1, 1);
      } else if (d.kind === 'core') {
        const pulse = 1 + Math.sin(G.t * 6 + d.x) * 0.12;
        VR.glow(g, d.x, by, 16, '#ffcf5c', 0.6);
        poly(d.x, by, 3.4 * pulse, 4, G.t * 2.6, 'rgba(255,207,92,0.65)', '#ffe9a8');
        g.fillStyle = '#ffffff';
        g.fillRect(rnd(d.x), rnd(by), 1, 1);
      } else {
        VR.glow(g, d.x, d.y, 15, '#5cffb0', 0.55);
        g.fillStyle = '#5cffb0';
        g.fillRect(rnd(d.x) - 3, rnd(d.y), 6, 2);
        g.fillRect(rnd(d.x), rnd(d.y) - 3, 2, 6);
      }
    }
  }

  function drawParticles() {
    const arr = G.run.parts;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const a = clamp(p.life / p.max, 0, 1);
      if (p.ring) {
        const t = 1 - a;
        ring(p.x, p.y, p.r * (0.2 + t * 0.9), ha(p.color, a * 0.9), 1);
      } else if (p.line) {
        pline(p.x, p.y, p.x2, p.y2, ha(p.color, a));
      } else if (p.beam) {
        pline(p.x, p.y, p.x2, p.y2, ha(p.color, a * 0.9));
        pline(p.x, p.y + 1, p.x2, p.y2 + 1, ha(p.color, a * 0.4));
      } else if (p.flash) {
        const k = Math.min(1, a * 2.2);
        for (let q = -1; q <= 1; q++) {
          const aa = p.ang + q * 0.32;
          pline(p.x, p.y, p.x + Math.cos(aa) * 8 * k, p.y + Math.sin(aa) * 8 * k, ha(p.color, a));
        }
        VR.glow(g, p.x, p.y, 16, p.color, 0.55 * a);
      } else {
        g.fillStyle = ha(p.color, a);
        g.fillRect(rnd(p.x), rnd(p.y), p.size, p.size);
      }
    }
  }

  function drawTexts() {
    const arr = G.run.texts;
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      const a = clamp((t.life / t.max) * 1.8, 0, 1);
      g.globalAlpha = a;
      VR.pixText(g, t.txt, t.x, t.y, t.scale, t.color, 'center');
      g.globalAlpha = 1;
    }
  }

  function drawSpawns() {
    const arr = G.run.spawns;
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      const k = 1 - clamp(s.t / Math.max(0.01, s.max || 0.55), 0, 1);
      const col = s.type === 'boss' ? '#ff4d6d' : '#ff3ea5';
      VR.glow(g, s.x, s.y, 30 + k * 34, col, 0.2 + k * 0.35);
      ring(s.x, s.y, 5 + 12 * k, ha(col, 0.2 + 0.6 * k), 1);
      ring(s.x, s.y, Math.max(2, 15 - 11 * k), ha(col, 0.7), 1);
      if (s.type === 'boss') ring(s.x, s.y, 22 + 3 * Math.sin(G.t * 9), ha(col, 0.5), 1);
    }
  }

  function drawTelegraphs() {
    const run = G.run, p = G.p;
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.type === 'sniper' && e.aimT > 0) {
        const a = 2.2 - e.aimT;
        pline(e.x, e.y, e.x + Math.cos(e.aimAng) * 300, e.y + Math.sin(e.aimAng) * 300, ha('#ff5e5e', 0.10 + a * 0.18));
      }
      if (e.boss && e.atk) {
        if (e.atk.kind === 'charge' && e.atk.t < 0.55) {
          pline(e.x, e.y, p.x, p.y, ha(e.color, 0.25 + e.atk.t * 0.5));
        }
        if (e.atk.kind === 'radial' && e.atk.t < 0.5) {
          ring(e.x, e.y, 26 + e.atk.t * 24, ha(e.color, 0.5), 1);
        }
        if (e.atk.kind === 'ring' && e.atk.t < 0.5) {
          ring(e.x, e.y, 20 + e.atk.t * 40, ha(e.color, 0.45), 1);
        }
        if (e.atk.kind === 'spread' && e.atk.t < 0.45) {
          pline(e.x, e.y, e.x + Math.cos(e.atk.ang) * 140, e.y + Math.sin(e.atk.ang) * 140, ha(e.color, 0.35));
        }
        if (e.atk.kind === 'laser') {
          if (e.atk.t < 0.85) {
            pline(e.x, e.y, e.x + Math.cos(e.beamAng) * 300, e.y + Math.sin(e.beamAng) * 300,
              ha('#5cffb0', 0.06 + e.atk.t * 0.35));
          } else if (e.beamOn) {
            const ex = e.x + Math.cos(e.beamAng) * 300;
            const ey = e.y + Math.sin(e.beamAng) * 300;
            for (let k = -2; k <= 2; k++) {
              const ox = Math.cos(e.beamAng + Math.PI / 2) * k * 1.7;
              const oy = Math.sin(e.beamAng + Math.PI / 2) * k * 1.7;
              pline(e.x + ox, e.y + oy, ex + ox, ey + oy,
                ha(k === 0 ? '#eafff5' : '#5cffb0', k === 0 ? 1 : 0.55));
            }
            VR.glow(g, e.x + Math.cos(e.beamAng) * 120, e.y + Math.sin(e.beamAng) * 120, 90, '#5cffb0', 0.22);
            ring(e.x, e.y, e.r + 5, ha('#5cffb0', 0.8), 1);
          }
        }
      }
    }
  }

  /* ---------------- рамка ---------------- */
  function drawFrame() {
    const pulse = 0.26 + 0.1 * Math.sin(G.t * 1.6) + (VR.Audio.beat || 0) * 0.12;
    g.strokeStyle = ha('#8a97a3', pulse);
    g.lineWidth = 1;
    g.strokeRect(3.5, 3.5, W - 7, H - 7);
    g.strokeStyle = ha('#8a97a3', 0.1);
    g.strokeRect(5.5, 5.5, W - 11, H - 11);

    g.fillStyle = '#e8a33d';
    const c = 9;
    g.fillRect(5, 5, c, 1); g.fillRect(5, 5, 1, c);
    g.fillRect(W - 5 - c, 5, c, 1); g.fillRect(W - 6, 5, 1, c);
    g.fillRect(5, H - 6, c, 1); g.fillRect(5, H - 5 - c, 1, c);
    g.fillRect(W - 5 - c, H - 6, c, 1); g.fillRect(W - 6, H - 5 - c, 1, c);

    // декоративные уголки по центру сторон
    g.fillStyle = ha('#e8a33d', 0.45);
    g.fillRect(W / 2 - 10, 4, 6, 1);
    g.fillRect(W / 2 + 4, 4, 6, 1);
    g.fillRect(W / 2 - 10, H - 5, 6, 1);
    g.fillRect(W / 2 + 4, H - 5, 6, 1);
  }

  /* ---------------- стены арены ---------------- */
  function drawWalls() {
    const x0 = B.x0, y0 = B.y0, x1 = B.x1, y1 = B.y1;
    const M = 4;
    const beat = VR.Audio.beat || 0;

    // тёмный парапет между рамкой и игровой зоной
    g.fillStyle = 'rgba(3,7,14,0.94)';
    g.fillRect(M, M, W - M * 2, y0 - M);
    g.fillRect(M, y1, W - M * 2, H - M - y1);
    g.fillRect(M, y0, x0 - M, y1 - y0);
    g.fillRect(x1, y0, W - M - x1, y1 - y0);

    // кромка стены ровно по границе движения
    const edge = 'rgba(170,190,200,' + (0.32 + beat * 0.18).toFixed(3) + ')';
    g.fillStyle = edge;
    g.fillRect(x0, y0 - 1, x1 - x0, 1);
    g.fillRect(x0, y1, x1 - x0, 1);
    g.fillRect(x0 - 1, y0, 1, y1 - y0);
    g.fillRect(x1, y0, 1, y1 - y0);

    // внутреннее свечение пола у стен
    for (let i = 1; i <= 4; i++) {
      g.fillStyle = 'rgba(160,178,188,' + (0.05 / i).toFixed(3) + ')';
      g.fillRect(x0, y0 - 1 - i, x1 - x0, 1);
      g.fillRect(x0, y1 + i, x1 - x0, 1);
      g.fillRect(x0 - 1 - i, y0, 1, y1 - y0);
      g.fillRect(x1 + i, y0, 1, y1 - y0);
    }

    // засечки по периметру
    g.fillStyle = 'rgba(200,214,222,0.26)';
    for (let x = x0 + 24; x < x1 - 8; x += 40) {
      g.fillRect(x, y0 - 4, 4, 3);
      g.fillRect(x, y1 + 1, 4, 3);
    }
    for (let y = y0 + 24; y < y1 - 8; y += 40) {
      g.fillRect(x0 - 4, y, 3, 4);
      g.fillRect(x1 + 1, y, 3, 4);
    }

    // угловые пластины
    g.fillStyle = 'rgba(232,163,61,0.55)';
    const c = 10;
    g.fillRect(x0 - 4, y0 - 4, c, 2);
    g.fillRect(x0 - 4, y0 - 4, 2, c);
    g.fillRect(x1 + 2 - c, y0 - 4, c, 2);
    g.fillRect(x1 + 2, y0 - 4, 2, c);
    g.fillRect(x0 - 4, y1 + 2, c, 2);
    g.fillRect(x0 - 4, y1 + 2 - c, 2, c);
    g.fillRect(x1 + 2 - c, y1 + 2, c, 2);
    g.fillRect(x1 + 2, y1 + 2 - c, 2, c);
  }

  /* ---------------- сцена ---------------- */
  function drawEntities() {
    const run = G.run;
    const shScale = (G.save && G.save.settings && G.save.settings.shake !== undefined)
      ? G.save.settings.shake / 100 : 1;
    if (run.shake > 0) {
      G.shakeX = VR.rnd(-run.shake, run.shake) * 0.55 * shScale;
      G.shakeY = VR.rnd(-run.shake, run.shake) * 0.55 * shScale;
    } else { G.shakeX = 0; G.shakeY = 0; }

    const cam = G.cam || { zoom: 1, fx: W / 2, fy: H / 2 };

    g.save();
    g.translate(W / 2, H / 2);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.fx, -cam.fy);
    g.translate(rnd(G.shakeX), rnd(G.shakeY));

    drawWalls();
    drawDecals();
    drawDrops();
    drawSpawns();
    drawTelegraphs();
    for (let i = 0; i < run.enemies.length; i++) drawEnemy(run.enemies[i]);
    drawPlayer();
    drawBullets();
    drawEBullets();
    drawParticles();
    drawTexts();

    g.restore();
  }

  function drawMenu() {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.55 + 0.45 * Math.sin(G.t * 2.2 + s.ph);
      g.fillStyle = ha(s.c, s.a * tw);
      g.fillRect(rnd(s.x), rnd(s.y), s.z, s.z);
    }
    VR.glow(g, W * 0.3 + Math.sin(G.t * 0.3) * 46, H * 0.42 + Math.cos(G.t * 0.22) * 34, 300, '#33414c', 0.10);
    VR.glow(g, W * 0.72 + Math.cos(G.t * 0.26) * 46, H * 0.64 + Math.sin(G.t * 0.33) * 34, 280, '#6b4a2a', 0.08);

    // орбитальное кольцо Ковчега-9
    g.save();
    g.translate(W * 0.73, H * 0.36);
    g.rotate(-0.34);
    g.scale(1, 0.42);
    g.strokeStyle = 'rgba(148,166,176,0.30)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 96, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(148,166,176,0.18)';
    g.beginPath(); g.arc(0, 0, 80, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 108, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      const w = i % 6 === 0 ? 5 : 2;
      g.fillStyle = i % 6 === 0 ? 'rgba(232,163,61,0.55)' : 'rgba(160,178,188,0.22)';
      g.fillRect(Math.cos(a) * 88 - w / 2, Math.sin(a) * 88 - 1, w, 2);
    }
    g.fillStyle = 'rgba(232,163,61,0.6)';
    g.fillRect(88, -2, 5, 4);
    const oa = G.t * 0.25;
    g.fillStyle = 'rgba(255,226,160,0.9)';
    g.fillRect(Math.cos(oa) * 88 - 1, Math.sin(oa) * 88 - 1, 2, 2);
    g.restore();

    // разлом
    const rx = W * 0.88;
    g.strokeStyle = 'rgba(232,163,61,0.14)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(rx, 8);
    g.lineTo(rx - 4, 42); g.lineTo(rx + 3, 78); g.lineTo(rx - 2, 118);
    g.lineTo(rx + 4, 158); g.lineTo(rx - 1, 198); g.lineTo(rx + 2, 244);
    g.stroke();
    g.strokeStyle = 'rgba(255,226,160,0.38)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(rx, 8);
    g.lineTo(rx - 4, 42); g.lineTo(rx + 3, 78); g.lineTo(rx - 2, 118);
    g.lineTo(rx + 4, 158); g.lineTo(rx - 1, 198); g.lineTo(rx + 2, 244);
    g.stroke();
    VR.glow(g, rx, H * 0.5, 90, '#e8a33d', 0.03 + 0.02 * Math.abs(Math.sin(G.t * 1.3)));
  }

  /* ---------------- компоновка ---------------- */
  function compose(bloomSrc) {
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
    out.filter = 'saturate(0.42) contrast(1.05)';
    out.imageSmoothingEnabled = false;
    out.drawImage(scene, 0, 0);
    out.filter = 'none';

    if (!bloomSrc) return;

    bx.setTransform(1, 0, 0, 1, 0, 0);
    bx.clearRect(0, 0, BW, BH);
    bx.imageSmoothingEnabled = true;
    bx.drawImage(bloomSrc, 0, 0, BW, BH);

    out.imageSmoothingEnabled = true;
    out.globalCompositeOperation = 'lighter';
    out.globalAlpha = 0.34;
    out.drawImage(bloom, 0, 0, W, H);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
    out.imageSmoothingEnabled = false;
  }

  G.render = function () {
    g = sc;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#04050c';
    g.fillRect(0, 0, W, H);

    drawBackground();

    let hasBloom = false;
    if (G.run && G.p) {
      ec.setTransform(1, 0, 0, 1, 0, 0);
      ec.clearRect(0, 0, W, H);
      g = ec;
      drawEntities();
      g = sc;
      g.drawImage(ent, 0, 0);
      hasBloom = true;

      const p = G.p;
      if (p && p.alive) {
        const flashOk = !G.save || !G.save.settings || G.save.settings.flash !== 0;
        if (flashOk && p.hp / p.maxHp < 0.35) {
          const a = (0.35 - p.hp / p.maxHp) / 0.35;
          g.globalAlpha = a * (0.3 + 0.25 * Math.sin(G.t * 6));
          g.drawImage(redVig, 0, 0);
          g.globalAlpha = 1;
        }
        if (flashOk && p.hurtT > 0) {
          g.globalAlpha = p.hurtT * 0.5;
          g.drawImage(redVig, 0, 0);
          g.globalAlpha = 1;
        }
      }
    } else {
      drawMenu();
    }

    if (G.run && G.run.flashT > 0 &&
      (!G.save || !G.save.settings || G.save.settings.flash !== 0)) {
      g.globalAlpha = Math.min(0.55, G.run.flashT * 1.5);
      g.fillStyle = '#e8faff';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    compose(hasBloom ? ent : null);

    if (G.uiClear && G.uiTransform) {
      G.uiClear();
      G.uiTransform();
      if (G.drawUI) G.drawUI(document.getElementById('ui').getContext('2d'));
    }
  };
})();
