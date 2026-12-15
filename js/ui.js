/* ===================================================================
   НЕОН БЕЗДНА — интерфейс: меню, ангар, лаборатория, достижения,
   HUD, карточки улучшений/оружия/реликвий, пауза, итоги.
   =================================================================== */
(function () {
  'use strict';
  const VR = window.VR, G = window.G, S = G.save;
  const W = 960, H = 540;
  const F = 'Bahnschrift, "Segoe UI", sans-serif';
  const FM = 'Consolas, "Cascadia Mono", monospace';
  const FD = FM;
  const FB = 'Bahnschrift, "Segoe UI", sans-serif';
  const C = {
    bg: '#05080b',
    panel: '#0a1015',
    panel2: '#0d151b',
    line: '#22303a',
    line2: '#16222a',
    txt: '#d7e0e5',
    dim: '#93a3ad',
    dim2: '#5d6d77',
    acc: '#e8a33d',
    acc2: '#c96a45',
    gold: '#e8a33d',
    ok: '#8fb877',
    bad: '#d4544a',
    cold: '#6fb7c4',
    purple: '#8a8f9a'
  };

  let ctx = null;
  const clamp = VR.clamp;

  /* ---------------- примитивы ---------------- */
  function rrect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* срезанный угол — техническая рамка */
  function cut(x, y, w, h, c) {
    c = c || 6;
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  function panel(x, y, w, h, opts) {
    opts = opts || {};
    cut(x, y, w, h, opts.cut === undefined ? 6 : opts.cut);
    ctx.fillStyle = opts.fill || 'rgba(9,15,20,0.92)';
    ctx.fill();
    ctx.strokeStyle = opts.stroke || C.line;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function rule(x, y, w, color) {
    ctx.fillStyle = color || C.line;
    ctx.fillRect(x, y, w, 1);
  }

  function label(s, x, y, size, color, align) {
    ctx.font = '400 ' + (size || 8) + 'px ' + FM;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '1.6px';
    ctx.fillStyle = color || C.dim2;
    ctx.fillText(String(s).toUpperCase(), x, y);
    ctx.letterSpacing = '0px';
  }

  function txt(s, x, y, size, color, align, weight) {
    ctx.font = (weight || '400') + ' ' + size + 'px ' + F;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0px';
    ctx.fillStyle = color;
    ctx.fillText(String(s), x, y);
  }

  function big(s, x, y, size, color, align, weight) {
    ctx.font = (weight || '500') + ' ' + size + 'px ' + FM;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0px';
    ctx.fillStyle = color;
    ctx.fillText(String(s), x, y);
  }

  function head(s, x, y, size, color, align) {
    ctx.font = '600 ' + size + 'px ' + FB;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0.4px';
    ctx.fillStyle = color;
    ctx.fillText(String(s), x, y);
    ctx.letterSpacing = '0px';
  }

  function num(s, x, y, size, color, align) {
    ctx.font = '500 ' + size + 'px ' + FD;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '0px';
    ctx.fillStyle = color;
    ctx.fillText(String(s), x, y);
  }

  function wrap(text, maxW, size, weight) {
    ctx.font = (weight || '400') + ' ' + size + 'px ' + F;
    const words = String(text).split(' ');
    const out = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) { out.push(cur); cur = words[i]; }
      else cur = test;
    }
    if (cur) out.push(cur);
    return out;
  }

  function lines(arr, x, y, size, color, lh, align, weight) {
    for (let i = 0; i < arr.length; i++) txt(arr[i], x, y + i * lh, size, color, align, weight);
  }

  function inside(x, y, w, h) {
    return G.mx >= x && G.mx <= x + w && G.my >= y && G.my <= y + h;
  }

  function addHit(x, y, w, h, fn) {
    G.hits.push({ x: x, y: y, w: w, h: h, fn: fn });
  }

  function coreIcon(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
  }

  function coresBadge() {
    label('ЯДРА', 928, 27, 8, C.dim2, 'right');
    coreIcon(878, 47, 6, C.acc);
    num(VR.fmt(S.cores), 890, 48, 18, C.txt, 'left');
  }

  function bar(x, y, w, h, k, color, ghostK, ghostColor) {
    const kk = clamp(k, 0, 1);
    ctx.fillStyle = 'rgba(4,8,11,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(58,74,86,0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (ghostK !== undefined && ghostK > kk) {
      ctx.fillStyle = ghostColor || 'rgba(212,84,74,0.55)';
      ctx.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * clamp(ghostK, 0, 1)), h - 2);
    }
    if (kk > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * kk), h - 2);
    }
  }

  function button(text, x, y, w, h, fn, opts) {
    opts = opts || {};
    const hov = inside(x, y, w, h);
    const accent = opts.color || C.acc;
    cut(x, y, w, h, 4);
    ctx.fillStyle = hov ? 'rgba(232,163,61,0.10)'
      : (opts.display ? 'rgba(232,163,61,0.055)' : 'rgba(9,15,20,0.78)');
    ctx.fill();
    ctx.strokeStyle = hov ? accent
      : (opts.display ? 'rgba(232,163,61,0.48)' : 'rgba(58,74,86,0.85)');
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '500 ' + (opts.size || 12) + 'px ' + FM;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '1.2px';
    ctx.fillStyle = hov ? '#f6e7cc' : (opts.color || (opts.dim ? C.dim2 : C.txt));
    ctx.fillText(String(text).toUpperCase(), x + w / 2, y + h / 2 + 1);
    ctx.letterSpacing = '0px';
    addHit(x, y, w, h, fn);
  }

  function scrim(a) {
    ctx.fillStyle = 'rgba(4,6,9,' + (a === undefined ? 0.78 : a) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  function screenHead(kicker, title, sub) {
    const t = clamp((G.uiT - G.stateT) / 0.26, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    ctx.globalAlpha = e;
    label(kicker, 32, 26, 8, C.acc);
    head(title, 32, 50, 26, C.txt);
    if (sub) txt(sub, 32, 69, 10.5, C.dim);
    ctx.globalAlpha = 1;
    rule(32, 82, 896 * e, C.line);
  }

  function reveal(delay) {
    const t = clamp(((G.uiT - G.stateT) - (delay || 0)) / 0.22, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    return { a: e, y: (1 - e) * 8 };
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function clip(s, n) {
    s = String(s || '');
    if (s.length <= n) return s;
    return s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
  }

  /* ================= МЕНЮ ================= */
  function drawMenu() {
    scrim(0.6);
    const st = S.stats || {};
    ctx.globalAlpha = reveal(0).a;

    label('КОВЧЕГ-9 / КАНАЛ СВЯЗИ', 48, 36, 8, C.acc);
    head('НЕОН', 48, 88, 54, C.txt);
    head('БЕЗДНА', 48, 142, 54, C.acc);
    rule(48, 170, 360, 'rgba(232,163,61,0.45)');
    txt('Роглайт-шутер о станции, которая осталась одна.', 48, 190, 11, C.dim);

    button('ИГРАТЬ', 48, 214, 360, 52, G.openLoadout, { size: 17, display: true });

    const bw = 176, bh = 38, bx = 48, by = 280, gap = 8;
    button('АНГАР', bx, by, bw, bh, G.openLoadout, { size: 11 });
    button('ЛАБОРАТОРИЯ', bx + bw + gap, by, bw, bh, G.openLab, { size: 10 });
    button('КОДЕКС', bx, by + 46, bw, bh, G.openCodex, { size: 11 });
    button('ДОСТИЖЕНИЯ', bx + bw + gap, by + 46, bw, bh, G.openAch, { size: 10 });
    button('НАСТРОЙКИ', bx, by + 92, bw, bh, G.openSettings, { size: 11 });
    button('УПРАВЛЕНИЕ', bx + bw + gap, by + 92, bw, bh, G.openHelp, { size: 11 });

    const d = VR.DAILY[VR.dailyIndex()];
    panel(48, 422, 360, 58, { fill: 'rgba(9,15,20,0.9)' });
    label('ЗАБЕГ ДНЯ', 60, 436, 7, C.acc);
    txt(d.name, 60, 451, 12, C.txt);
    txt('ядра ×' + d.cores + ' · ' + d.desc, 60, 466, 8, C.dim2);
    button('НАЧАТЬ', 288, 437, 108, 28, G.startDaily, { size: 9.5 });

    // профиль
    panel(486, 214, 426, 266, { fill: 'rgba(7,12,16,0.84)' });
    label('ПРОФИЛЬ', 502, 232, 7, C.dim2);
    const rows = [
      ['РЕКОРД ВОЛНЫ', st.bestWave || 0],
      ['ЗАБЕГОВ', st.runs || 0],
      ['УБИЙСТВ', VR.fmt(st.kills || 0)],
      ['ФИНАЛОВ', (st.closed || 0) + (st.opened || 0)],
      ['УГРОЗА', S.threat || 0]
    ];
    for (let i = 0; i < rows.length; i++) {
      const ry = 258 + i * 30;
      label(rows[i][0], 502, ry, 7.5, C.dim2);
      num(rows[i][1], 896, ry, 14, i === 4 && S.threat ? C.bad : C.txt, 'right');
      rule(502, ry + 13, 394, C.line2);
    }
    rule(502, 408, 394, C.line);
    label('СВОДКА', 502, 422, 7, C.acc);
    txt('«Разлом активен. Канал держится.', 502, 439, 10, C.dim);
    txt('Ты — единственный, кто отвечает.»', 502, 455, 10, C.dim);
    label('ИРИС ВЕЙН', 896, 468, 7, C.dim2, 'right');

    label('СБОРКА 3.2 / NEON VOID', 48, 508, 7, C.dim2);
    coresBadge();
    ctx.globalAlpha = 1;
  }

  /* ================= АНГАР ================= */
  function drawLoadout() {
    scrim(0.86);
    screenHead('ЭКИПАЖ / СНАРЯЖЕНИЕ', 'АНГАР', 'Выбери пилота, ствол и уровень угрозы');
    coresBadge();

    label('ПИЛОТ', 36, 98, 7.5, C.acc);
    const cw = 168, chh = 106, cy = 110;
    for (let i = 0; i < VR.CHAR_LIST.length; i++) {
      drawCharCard(VR.CHARS[VR.CHAR_LIST[i]], 36 + i * (cw + 12), cy, cw, chh);
    }

    label('ОРУЖИЕ', 36, 234, 7.5, C.acc);
    const ww = 168, wh = 78, wx = 36, wy = 246;
    for (let i = 0; i < VR.WEAPON_LIST.length; i++) {
      const col = i % 5, row = Math.floor(i / 5);
      drawWeaponCard(VR.WEAPONS[VR.WEAPON_LIST[i]], wx + col * (ww + 12), wy + row * 90, ww, wh);
    }

    // угроза
    const unlocked = (S.stats.bestWave || 0) >= 10;
    label('УГРОЗА', 36, 434, 7.5, unlocked ? C.bad : C.dim2);
    for (let i = 0; i <= 5; i++) {
      const bx0 = 104 + i * 34, by0 = 422;
      const sel = (S.threat || 0) === i;
      const hov = inside(bx0, by0, 28, 24);
      cut(bx0, by0, 28, 24, 3);
      ctx.fillStyle = sel ? 'rgba(212,84,74,0.14)' : 'rgba(9,15,20,0.8)';
      ctx.fill();
      ctx.strokeStyle = sel ? C.bad : (hov && unlocked ? 'rgba(212,84,74,0.55)' : C.line2);
      ctx.lineWidth = 1;
      ctx.stroke();
      num(i, bx0 + 14, by0 + 12, 12, !unlocked ? C.dim2 : (sel ? C.bad : C.dim), 'center');
      addHit(bx0, by0, 28, 24, function () { G.setThreat(i); });
    }
    txt(unlocked ? '+18% HP · +11% урона врагов · +25% ядер'
      : 'откроется на 10-й волне', 314, 434, 9, C.dim2);

    button('НАЗАД', 36, 458, 132, 40, G.toMenu, { size: 10 });
    button('В БОЙ', 704, 450, 220, 50, function () { G.startRun(false); }, { size: 16, display: true });

    label('WASD — ДВИЖЕНИЕ · МЫШЬ — ПРИЦЕЛ · ЛКМ — ОГОНЬ · ПРОБЕЛ — РЫВОК', 480, 516, 7.5, C.dim2, 'center');
  }

  function drawCharCard(ch, x, y, w, h) {
    const owned = S.chars.indexOf(ch.id) >= 0;
    const sel = S.selC === ch.id;
    const hov = inside(x, y, w, h);

    cut(x, y, w, h, 5);
    ctx.fillStyle = sel ? 'rgba(232,163,61,0.07)' : (hov ? 'rgba(18,26,32,0.94)' : 'rgba(9,15,20,0.9)');
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = sel ? C.acc : (hov ? 'rgba(120,140,152,0.7)' : C.line);
    ctx.stroke();
    ctx.globalAlpha = owned ? 1 : 0.55;
    head(ch.name, x + 12, y + 18, 15, owned ? C.txt : C.dim2);
    label(ch.role.toUpperCase(), x + 12, y + 35, 7, VR.hexA(ch.color, 0.8));
    const ls = wrap(ch.desc, w - 24, 9.5, '400');
    lines(ls.slice(0, 3), x + 12, y + 51, 9.5, owned ? C.dim : C.dim2, 12, 'left', '400');
    ctx.globalAlpha = 1;

    if (!owned) {
      rule(x + 1, y + h - 25, w - 2, C.line2);
      coreIcon(x + 15, y + h - 12, 5, C.acc);
      num(ch.cost, x + 26, y + h - 12, 12, C.acc);
      label('ОТКРЫТЬ', x + w - 10, y + h - 12, 7, C.acc, 'right');
    } else if (sel) {
      label('ВЫБРАН', x + w - 10, y + 17, 7, C.acc, 'right');
    }

    addHit(x, y, w, h, function () {
      if (owned) { S.selC = ch.id; VR.writeSave(S); VR.Audio.uiClick(); }
      else G.unlockChar(ch.id);
    });
  }

  function drawWeaponCard(wp, x, y, w, h) {
    const owned = S.weapons.indexOf(wp.id) >= 0;
    const sel = S.selW === wp.id;
    const hov = inside(x, y, w, h);

    cut(x, y, w, h, 5);
    ctx.fillStyle = sel ? 'rgba(232,163,61,0.07)' : (hov ? 'rgba(18,26,32,0.94)' : 'rgba(9,15,20,0.9)');
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = sel ? C.acc : (hov ? 'rgba(120,140,152,0.7)' : C.line);
    ctx.stroke();
    ctx.globalAlpha = owned ? 1 : 0.55;
    head(wp.name, x + 12, y + 17, 12, owned ? C.txt : C.dim2);
    const ls = wrap(wp.desc, w - 22, 9.5, '400');
    lines(ls.slice(0, 2), x + 12, y + 35, 9.5, owned ? C.dim : C.dim2, 11, 'left', '400');
    const dps = Math.round((wp.dmg * (wp.count || 1)) / wp.cd);
    if (owned) {
      ctx.fillStyle = VR.hexA(wp.color, 0.8);
      ctx.fillRect(x + 12, y + h - 14, 4, 4);
      label('УРОН/С ' + dps, x + 20, y + h - 11, 7, C.dim2);
    }
    ctx.globalAlpha = 1;

    if (!owned) {
      rule(x + 1, y + h - 23, w - 2, C.line2);
      coreIcon(x + 14, y + h - 11, 5, C.acc);
      num(wp.cost, x + 25, y + h - 11, 12, C.acc);
      label('ОТКРЫТЬ', x + w - 9, y + h - 11, 6.5, C.acc, 'right');
    } else if (sel) {
      label('ВЫБРАН', x + w - 9, y + 17, 7, C.acc, 'right');
    }

    addHit(x, y, w, h, function () {
      if (owned) { S.selW = wp.id; VR.writeSave(S); VR.Audio.uiClick(); }
      else G.unlockWeapon(wp.id);
    });
  }

  /* ================= ЛАБОРАТОРИЯ ================= */
  function drawLab() {
    scrim(0.88);
    screenHead('ПОСТОЯННЫЕ МОДУЛИ', 'ЛАБОРАТОРИЯ', 'Работают в каждом забеге');
    coresBadge();

    const cols = 4, cw = 216, chh = 120, gap = 8, x0 = 30, y0 = 80;
    for (let i = 0; i < VR.META.length; i++) {
      const m = VR.META[i];
      const col = i % cols, row = Math.floor(i / cols);
      drawMetaCard(m, x0 + col * (cw + gap), y0 + row * (chh + gap), cw, chh);
    }

    button('← НАЗАД', 36, 472, 140, 40, G.toMenu, { size: 15 });
    txt('ЯДРА дают за волны, убийства, боссов и достижения', 700, 494, 10, C.dim2, 'center', '400');
  }

  function drawMetaCard(m, x, y, w, h) {
    const lv = S.meta[m.id] || 0;
    const maxed = lv >= m.max;
    const cost = maxed ? 0 : m.cost(lv);
    const afford = !maxed && S.cores >= cost;
    const hov = inside(x, y, w, h);
    cut(x, y, w, h, 5);
    ctx.fillStyle = hov && !maxed ? 'rgba(18,26,32,0.95)' : 'rgba(9,15,20,0.9)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = maxed ? 'rgba(143,184,119,0.5)' : (afford ? 'rgba(232,163,61,0.4)' : C.line);
    ctx.stroke();

    label(m.name, x + 10, y + 16, 8, maxed ? C.ok : C.dim);
    const ls = wrap(m.desc, w - 20, 9.5, '400');
    lines(ls.slice(0, 2), x + 10, y + 33, 9.5, C.dim, 12, 'left', '400');

    const pipW = (w - 20) / m.max;
    for (let i = 0; i < m.max; i++) {
      const px = x + 10 + i * pipW;
      ctx.fillStyle = i < lv ? (maxed ? C.ok : C.acc) : 'rgba(58,74,86,0.55)';
      ctx.fillRect(px, y + 54, Math.max(2, pipW - 3), 3);
    }
    num('УР ' + lv + ' / ' + m.max, x + 10, y + 69, 10, C.dim2);
    if (maxed) {
      label('МАКСИМУМ', x + w / 2, y + h - 16, 7.5, C.ok, 'center');
    } else {
      const col = afford ? C.acc : C.dim2;
      coreIcon(x + w / 2 - 24, y + h - 17, 5, col);
      num(cost, x + w / 2 - 14, y + h - 17, 14, col);
      label(afford ? 'КУПИТЬ' : 'НЕ ХВАТАЕТ', x + w - 10, y + h - 17, 7, col, 'right');
    }

    addHit(x, y, w, h, function () {
      if (!maxed && afford) G.buyMeta(m.id);
    });
  }

  /* ================= ДОСТИЖЕНИЯ ================= */
  function drawAch() {
    scrim(0.88);
    let done = 0;
    for (let i = 0; i < VR.ACH.length; i++) if (S.ach[VR.ACH[i].id]) done++;
    screenHead('ПРОФИЛЬ', 'ДОСТИЖЕНИЯ', 'Выполнено ' + done + ' из ' + VR.ACH.length);
    coresBadge();

    const cw = 172, chh = 70, x0 = 34, y0 = 88;
    for (let i = 0; i < VR.ACH.length; i++) {
      const a = VR.ACH[i];
      const col = i % 5, row = Math.floor(i / 5);
      const x = x0 + col * (cw + 8), y = y0 + row * (chh + 8);
      const got = !!S.ach[a.id];
      cut(x, y, cw, chh, 5);
      ctx.fillStyle = got ? 'rgba(232,163,61,0.06)' : 'rgba(9,15,20,0.9)';
      ctx.fill();
      ctx.strokeStyle = got ? 'rgba(232,163,61,0.4)' : C.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (got) {
        ctx.strokeStyle = C.acc;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 11, y + 16);
        ctx.lineTo(x + 14, y + 20);
        ctx.lineTo(x + 21, y + 10);
        ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.strokeStyle = 'rgba(93,109,119,0.55)';
        ctx.strokeRect(x + 10.5, y + 9.5, 12, 12);
      }

      txt(a.name, x + 29, y + 14, 9, got ? C.acc : C.txt);
      const dl = wrap(a.desc, cw - 20, 8, '400');
      txt(dl[0] || '', x + 10, y + 33, 8, C.dim, 'left', '400');
      coreIcon(x + 14, y + 53, 4, got ? C.acc : C.dim2);
      num('+' + a.reward, x + 23, y + 53, 11, got ? C.acc : C.dim);
      if (got) label('ЕСТЬ', x + cw - 10, y + 53, 6.5, C.acc, 'right');
    }

    button('← НАЗАД', 36, 482, 140, 36, G.toMenu, { size: 14 });
    txt('награды начисляются один раз', 480, 500, 9, C.dim2, 'center', '400');
  }

  /* ================= НАСТРОЙКИ ================= */
  function settingToggle(text, key, x, y, onVal, offVal) {
    const onV = onVal === undefined ? 1 : onVal;
    const offV = offVal === undefined ? 0 : offVal;
    const on = S.settings[key] === onV;
    txt(text, x, y, 10.5, C.txt);
    const bx = x + 210, by = y - 15;
    const hov = inside(bx, by, 84, 30);
    cut(bx, by, 84, 30, 3);
    ctx.fillStyle = on ? 'rgba(232,163,61,0.10)' : 'rgba(9,15,20,0.8)';
    ctx.fill();
    ctx.strokeStyle = hov ? (on ? C.acc : 'rgba(120,140,152,0.7)')
      : (on ? 'rgba(232,163,61,0.55)' : C.line);
    ctx.lineWidth = 1;
    ctx.stroke();
    label(on ? 'ВКЛ' : 'ВЫКЛ', bx + 42, y, 7, on ? C.acc : C.dim2, 'center');
    addHit(bx, by, 84, 30, function () { G.setSetting(key, on ? offV : onV); });
  }

  function settingSlider(text, key, x, y) {
    const v = S.settings[key] | 0;
    txt(text, x, y, 10.5, C.txt, 'left', '400');
    button('−', x + 200, y - 14, 26, 28, function () { G.setSetting(key, Math.max(0, v - 10)); }, { size: 14 });
    num(v, x + 250, y, 15, C.acc, 'center');
    button('+', x + 274, y - 14, 26, 28, function () { G.setSetting(key, Math.min(100, v + 10)); }, { size: 14 });
  }

  function drawSettings() {
    scrim(0.9);
    screenHead('СИСТЕМА', 'НАСТРОЙКИ', 'Громкость, эффекты и доступность');
    coresBadge();

    label('ЗВУК', 60, 104, 7.5, C.acc);
    settingSlider('МУЗЫКА', 'music', 60, 130);
    settingSlider('ЭФФЕКТЫ', 'sfx', 60, 174);

    label('ЭКРАН', 60, 220, 7.5, C.acc);
    settingToggle('ТРЯСКА ЭКРАНА', 'shake', 60, 246, 100, 0);
    settingToggle('ВСПЫШКИ', 'flash', 60, 290, 1, 0);
    settingToggle('ЦИФРЫ УРОНА', 'dmgNums', 60, 334, 1, 0);

    label('ИНТЕРФЕЙС', 520, 104, 7.5, C.acc);
    settingToggle('CRT-ФИЛЬТР', 'crt', 520, 130, 1, 0);
    settingToggle('АВТООГОНЬ', 'autofire', 520, 174, 1, 0);
    button('ПОЛНЫЙ ЭКРАН', 520, 204, 196, 36, G.fullscreen, { size: 10 });

    txt('M — быстрый выключатель звука', 520, 266, 9, C.dim2);
    txt('Автоогонь ведёт стрельбу без удержания ЛКМ; прицел — по мыши.', 520, 284, 9, C.dim2);

    button(G._resetAsk ? 'ПОДТВЕРДИТЬ СБРОС' : 'СБРОСИТЬ ПРОГРЕСС', 60, 414, 226, 36,
      function () {
        if (G._resetAsk) G.clearSave();
        else G._resetAsk = true;
      }, { size: 9, color: C.bad });

    button('НАЗАД', 36, 476, 132, 38, G.toMenu, { size: 10 });
    label('НАСТРОЙКИ СОХРАНЯЮТСЯ АВТОМАТИЧЕСКИ', 924, 495, 7, C.dim2, 'right');
  }

  /* ================= КОДЕКС ================= */
  function codexEntries() {
    const tab = G.codexTab;
    if (tab === 'w') {
      return VR.WEAPON_LIST.map(function (id) {
        const w = VR.WEAPONS[id];
        return { id: id, name: w.name, desc: w.desc, lore: VR.LORE.w[id], color: w.color };
      });
    }
    if (tab === 'e') {
      return Object.keys(VR.ENEMIES).filter(function (k) { return k !== 'boss'; }).map(function (id) {
        const e = VR.ENEMIES[id];
        return { id: id, name: VR.ENEMY_NAMES[id] || id.toUpperCase(), desc: 'HP ' + e.hp + ' · УРОН ' + e.dmg, lore: VR.LORE.e[id], color: e.color };
      });
    }
    if (tab === 'b') {
      return VR.BOSSES.map(function (b) {
        const waves = [];
        for (let w = 5; w <= 60; w += 5) if (VR.BOSS_ORDER[w] === b.id) waves.push(w);
        return { id: b.id, name: b.name, desc: 'ВОЛНЫ ' + waves.slice(0, 3).join(' · '), lore: VR.LORE.b[b.id], color: b.color };
      });
    }
    if (tab === 's') {
      return Object.keys(VR.STORY).sort(function (a, b) { return a - b; }).map(function (id, i) {
        const c = VR.STORY[id];
        return { id: id, name: c.title, desc: c.act, lore: c.text.replace(/\n+/g, ' '), color: c.color, idx: i };
      });
    }
    return VR.RELICS.map(function (r) {
      return { id: r.id, name: r.name, desc: r.desc, lore: VR.LORE.r[r.id], color: r.color };
    });
  }

  function drawStoryArchive() {
    const ids = Object.keys(VR.STORY).sort(function (a, b) { return a - b; });
    if (!G.codexStory || ids.indexOf(G.codexStory) < 0) {
      G.codexStory = ids[0];
      for (let i = 0; i < ids.length; i++) if (S.story[ids[i]]) { G.codexStory = ids[i]; break; }
    }

    // список глав
    const x0 = 36, y0 = 128, lw = 356, rh = 42, gap = 3;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const c = VR.STORY[id];
      const known = !!S.story[id];
      const sel = G.codexStory === id;
      const ry = y0 + i * (rh + gap);
      const hov = inside(x0, ry, lw, rh);
      cut(x0, ry, lw, rh, 4);
      ctx.fillStyle = sel ? 'rgba(232,163,61,0.08)' : (hov ? 'rgba(18,26,32,0.92)' : 'rgba(9,15,20,0.85)');
      ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(232,163,61,0.55)' : C.line2;
      ctx.lineWidth = 1;
      ctx.stroke();
      label('ГЛАВА ' + String(i + 1).padStart(2, '0') + ' / ВОЛНА ' + id,
        x0 + 12, ry + 11, 6.5, known ? C.dim2 : 'rgba(93,109,119,0.5)');
      if (known) head(c.title, x0 + 12, ry + 27, 12, sel ? C.acc : C.txt);
      else label('НЕ ОТКРЫТО', x0 + 12, ry + 27, 7.5, C.dim2);
      addHit(x0, ry, lw, rh, (function (sid) {
        return function () { G.codexStory = sid; VR.Audio.uiClick(); };
      })(id));
    }

    // панель главы
    const px = 412, py = 128, pw = 512, ph = 366;
    const c = VR.STORY[G.codexStory];
    const known = !!S.story[G.codexStory];
    panel(px, py, pw, ph, { fill: 'rgba(7,12,16,0.94)' });

    if (known && c) {
      label(c.act, px + 18, py + 24, 7, C.acc);
      head(c.title, px + 18, py + 48, 22, C.txt);
      txt('ГОЛОС: ' + c.who, px + 18, py + 74, 9, C.dim);
      rule(px + 18, py + 90, pw - 36, C.line);

      let yy = py + 114;
      const pars = c.text.split('\n');
      for (let p = 0; p < pars.length; p++) {
        if (!pars[p]) { yy += 10; continue; }
        const ls = wrap(pars[p], pw - 40, 11.5, '400');
        for (let k = 0; k < ls.length; k++) {
          txt(ls[k], px + 18, yy, 11.5, C.txt);
          yy += 18;
        }
        yy += 6;
      }
    } else {
      label('ГЛАВА НЕ ОТКРЫТА', px + pw / 2, py + ph / 2 - 10, 9, C.dim2, 'center');
      txt('Дойди до волны ' + G.codexStory + ', чтобы услышать её.',
        px + pw / 2, py + ph / 2 + 14, 10, C.dim2, 'center');
    }

    const total = ids.length, got = ids.filter(function (id) { return !!S.story[id]; }).length;
    label('ГЛАВ ОТКРЫТО: ' + got + ' / ' + total, 924, 508, 7, C.dim2, 'right');
  }

  function drawCodex() {
    scrim(0.9);
    screenHead('АРХИВ КОВЧЕГА-9', 'КОДЕКС', 'Записи открываются по мере встреч в забегах');
    coresBadge();

    const tabs = [['w', 'ОРУЖИЕ'], ['e', 'ВРАГИ'], ['b', 'БОССЫ'], ['r', 'РЕЛИКВИИ'], ['s', 'ИСТОРИЯ']];
    for (let i = 0; i < tabs.length; i++) {
      const x = 36 + i * 174, y = 94;
      const sel = G.codexTab === tabs[i][0];
      const hov = inside(x, y, 170, 28);
      cut(x, y, 170, 28, 3);
      ctx.fillStyle = sel ? 'rgba(232,163,61,0.09)' : (hov ? 'rgba(18,26,32,0.9)' : 'rgba(9,15,20,0.7)');
      ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(232,163,61,0.55)' : C.line2;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (sel) {
        ctx.fillStyle = C.acc;
        ctx.fillRect(x, y + 26, 170, 2);
      }
      label(tabs[i][1], x + 85, y + 14, 7.5, sel ? C.acc : C.dim2, 'center');
      addHit(x, y, 170, 28, (function (id) {
        return function () { G.codexTab = id; VR.Audio.uiClick(); };
      })(tabs[i][0]));
    }

    if (G.codexTab === 's') {
      drawStoryArchive();
      button('НАЗАД', 36, 470, 132, 38, G.toMenu, { size: 10 });
      return;
    }

    const list = codexEntries();
    const cw = 172, chh = 76, gap = 8, x0 = 30, y0 = 126;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const col = i % 5, row = Math.floor(i / 5);
      const x = x0 + col * (cw + gap), y = y0 + row * (chh + gap);
      const known = S.codex[G.codexTab] && S.codex[G.codexTab][it.id];
      cut(x, y, cw, chh, 5);
      ctx.fillStyle = known ? 'rgba(9,15,20,0.94)' : 'rgba(7,11,15,0.8)';
      ctx.fill();
      ctx.strokeStyle = known ? 'rgba(232,163,61,0.28)' : C.line2;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (known) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = VR.hexA(it.color, 0.9);
        ctx.fillRect(x + 11, y + 10, 4, 4);
        ctx.globalAlpha = 1;
        txt(it.name, x + 20, y + 14, 11, C.txt);
        const dl = wrap(clip(it.desc, 56), cw - 20, 8, '400');
        lines(dl.slice(0, 2), x + 11, y + 30, 8, C.dim, 9.5, 'left', '400');
        const lo = wrap(clip(it.lore || '', 68), cw - 20, 7.5, '400');
        lines(lo.slice(0, 2), x + 11, y + 54, 7.5, C.dim2, 9, 'left', '400');
      } else {
        label('НЕ ОТКРЫТО', x + cw / 2, y + 34, 7, C.dim2, 'center');
        label('НЕТ ДАННЫХ', x + cw / 2, y + 50, 6.5, 'rgba(93,109,119,0.6)', 'center');
      }
    }

    button('НАЗАД', 36, 478, 132, 38, G.toMenu, { size: 10 });
    label('ЗАПИСЕЙ: ' + list.length, 924, 497, 7, C.dim2, 'right');
  }

  /* ================= УПРАВЛЕНИЕ ================= */
  function drawHelp() {
    scrim(0.9);
    screenHead('ДОКУМЕНТАЦИЯ', 'УПРАВЛЕНИЕ', 'Клавиши и правила забега');

    const rows = [
      ['WASD / СТРЕЛКИ', 'движение'],
      ['МЫШЬ', 'прицел'],
      ['ЛКМ', 'огонь (удерживать)'],
      ['ПРОБЕЛ', 'рывок с неуязвимостью'],
      ['ESC / P', 'пауза'],
      ['1 2 3', 'выбор карты'],
      ['ENTER', 'подтвердить / в бой'],
      ['M', 'звук'],
      ['КЛИК / ПРОБЕЛ', 'дальше в сюжетной вставке']
    ];

    panel(32, 100, 424, 356, { fill: 'rgba(8,13,18,0.9)' });
    label('КЛАВИШИ', 48, 118, 7.5, C.acc);
    for (let i = 0; i < rows.length; i++) {
      const y = 146 + i * 31;
      label(rows[i][0], 48, y, 7.5, C.acc);
      txt(rows[i][1], 216, y, 10.5, C.txt);
      if (i < rows.length - 1) rule(48, y + 15, 392, C.line2);
    }

    panel(472, 100, 456, 356, { fill: 'rgba(8,13,18,0.9)' });
    label('ПРАВИЛА', 488, 118, 7.5, C.acc);
    const tips = [
      'Каждые пять волн — босс. С него падает реликвия.',
      'Уровни дают карты улучшений. На 3-м и 6-м — новый ствол.',
      'Ядра копятся за забег, тратятся в лаборатории и ангаре.',
      'Рывок даёт короткую неуязвимость: проходи сквозь залпы.',
      'Финал на 30-й волне: закрыть разлом или оставить канал.',
      'Сюжетные главы можно перечитать в архиве.'
    ];
    let ty = 150;
    for (let i = 0; i < tips.length; i++) {
      num('0' + (i + 1), 488, ty, 10, C.dim2);
      const ls = wrap(tips[i], 390, 10, '400');
      for (let k = 0; k < ls.length; k++) {
        txt(ls[k], 516, ty + k * 15, 10, C.dim);
      }
      ty += Math.max(1, ls.length) * 15 + 18;
    }

    button('НАЗАД', 36, 470, 132, 38, G.toMenu, { size: 10 });
    label('КОВЧЕГ-9 / ВНУТРЕННЯЯ ПАМЯТКА', 924, 489, 7, C.dim2, 'right');
  }

  /* ================= HUD ================= */
  function drawHUD() {
    const run = G.run, p = G.p, V = G.view;
    if (!run || !p || !V) return;
    if (run.phase === 'story') return;

    // поля вокруг игрового вида
    ctx.fillStyle = 'rgba(5,8,11,0.95)';
    ctx.fillRect(0, 0, W, V.y);
    ctx.fillRect(0, V.y + V.h, W, H - V.y - V.h);
    ctx.fillRect(0, V.y, V.x, V.h);
    ctx.fillRect(V.x + V.w, V.y, W - V.x - V.w, V.h);
    rule(0, V.y, W, 'rgba(52,68,80,0.65)');
    rule(0, V.y + V.h, W, 'rgba(52,68,80,0.65)');

    ctx.strokeStyle = 'rgba(90,108,120,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(V.x + 0.5, V.y + 0.5, V.w - 1, V.h - 1);
    ctx.fillStyle = 'rgba(232,163,61,0.6)';
    const cc = 12;
    ctx.fillRect(V.x - cc, V.y - 1, cc, 1); ctx.fillRect(V.x - 1, V.y - cc, 1, cc);
    ctx.fillRect(V.x + V.w, V.y - 1, cc, 1); ctx.fillRect(V.x + V.w, V.y - cc, 1, cc);
    ctx.fillRect(V.x - cc, V.y + V.h, cc, 1); ctx.fillRect(V.x - 1, V.y + V.h, 1, cc);
    ctx.fillRect(V.x + V.w, V.y + V.h, cc, 1); ctx.fillRect(V.x + V.w, V.y + V.h, 1, cc);

    if (p.uiHp === undefined) { p.uiHp = p.hp; p.uiGhost = p.hp; p.uiScore = run.score; }
    p.uiHp += (p.hp - p.uiHp) * VR.smooth(G.dt, 12);
    if (p.hp < p.uiGhost) p.uiGhost += (p.hp - p.uiGhost) * VR.smooth(G.dt, 3);
    else p.uiGhost = p.hp;
    p.uiScore += (run.score - p.uiScore) * VR.smooth(G.dt, 7);
    if (Math.abs(run.score - p.uiScore) < 0.6) p.uiScore = run.score;

    const kr = clamp(p.uiHp / p.maxHp, 0, 1);
    const hpCol = kr > 0.5 ? C.ok : (kr > 0.25 ? C.acc : C.bad);

    // верх: корпус
    label('КОРПУС', 20, 9, 7, C.dim2);
    num(Math.ceil(p.hp) + ' / ' + p.maxHp, 300, 9, 8, C.dim, 'right');
    bar(20, 17, 200, 6, kr, hpCol, clamp(p.uiGhost / p.maxHp, 0, 1));
    for (let i = 0; i < p.shieldMax; i++) {
      const filled = i < p.shield;
      ctx.fillStyle = filled ? C.acc : 'rgba(232,163,61,0.12)';
      ctx.fillRect(20 + i * 10, 27, 6, 6);
      ctx.strokeStyle = 'rgba(232,163,61,0.35)';
      ctx.strokeRect(20.5 + i * 10, 27.5, 5, 5);
    }
    coreIcon(24, 42, 4, C.acc);
    num(VR.fmt(run.cores), 33, 42, 11, C.txt, 'left');
    if (run.relics) {
      for (let i = 0; i < run.relics.length; i++) {
        const rel = VR.RELIC_BY_ID[run.relics[i]];
        if (rel) coreIcon(92 + i * 11, 42, 3.5, VR.hexA(rel.color, 0.85));
      }
    }

    // верх: волна
    label('ВОЛНА', 480, 8, 7, C.dim2, 'center');
    big((run.wave < 10 ? '0' : '') + run.wave, 480, 23, 18,
      run.bossWave ? C.bad : C.txt, 'center');
    txt(run.sector || '', 480, 35, 8, C.dim, 'center');
    bar(420, 41, 120, 2, run.quota ? run.killed / run.quota : 0, C.cold);
    num(run.killed + ' / ' + run.quota, 480, 47, 6.5, C.dim2, 'center');

    // верх: очки
    label('ОЧКИ', 940, 9, 7, C.dim2, 'right');
    num(VR.fmt(Math.round(p.uiScore || 0)), 940, 24, 16, C.txt, 'right');
    num(fmtTime(run.time), 940, 37, 8, C.dim, 'right');
    if (run.combo > 2) {
      txt('x' + (1 + Math.min(run.combo, 60) * 0.02).toFixed(2), 940, 46, 8, C.acc, 'right', '500');
    }

    // левая колонка: пилот и трофеи
    const ch = VR.CHARS[S.selC] || VR.CHARS.vega;
    label('ПИЛОТ', 16, 64, 6.5, C.dim2);
    head(ch.name, 16, 80, 15, C.txt);
    label(ch.role.toUpperCase(), 16, 94, 6.5, VR.hexA(ch.color, 0.8));
    rule(16, 106, 99, C.line2);

    label('УГРОЗА', 16, 120, 6.5, C.dim2);
    num(S.threat || 0, 115, 120, 9, S.threat ? C.bad : C.dim2, 'right');
    label('РЕЛИКВИИ', 16, 140, 6.5, C.dim2);
    for (let i = 0; i < run.relics.length && i < 6; i++) {
      const rel = VR.RELIC_BY_ID[run.relics[i]];
      if (rel) txt(clip(rel.name, 15), 16, 154 + i * 13, 8, C.dim);
    }
    if (!run.relics.length) txt('—', 16, 154, 8, C.dim2);

    if (run.boss && run.boss.hp > 0) {
      const b = run.boss;
      if (b.uiHp === undefined) b.uiHp = b.hp;
      b.uiHp += (b.hp - b.uiHp) * VR.smooth(G.dt, 9);
      label(b.phase2 ? 'ЯРОСТЬ' : 'ЦЕЛЬ', 16, 248, 6.5, b.phase2 ? C.bad : C.dim2);
      txt(clip(b.name || 'БОСС', 16), 16, 262, 9, C.txt);
      bar(16, 270, 99, 4, clamp(b.uiHp / b.maxHp, 0, 1), b.phase2 ? C.bad : C.acc);
      num(Math.ceil(b.hp), 115, 280, 7.5, C.dim2, 'right');
    } else {
      label('СВЯЗЬ', 16, 248, 6.5, C.dim2);
      txt('КАНАЛ ЧИСТ', 16, 262, 9, C.dim);
    }

    // сканер палубы
    label('СКАНЕР', 16, 300, 6.5, C.dim2);
    const rx0 = 16, ry0 = 308, rw = 99, rh = 54;
    ctx.fillStyle = 'rgba(5,9,12,0.72)';
    ctx.fillRect(rx0, ry0, rw, rh);
    ctx.strokeStyle = C.line;
    ctx.strokeRect(rx0 + 0.5, ry0 + 0.5, rw, rh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx0 + 1, ry0 + 1, rw - 2, rh - 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(120,145,160,0.12)';
    ctx.beginPath();
    ctx.moveTo(rx0 + rw / 2, ry0); ctx.lineTo(rx0 + rw / 2, ry0 + rh);
    ctx.moveTo(rx0, ry0 + rh / 2); ctx.lineTo(rx0 + rw, ry0 + rh / 2);
    ctx.stroke();
    const BB = G.B || { x0: 10, x1: 470, y0: 10, y1: 260 };
    const mx = function (wx) { return rx0 + (wx - BB.x0) / (BB.x1 - BB.x0) * rw; };
    const my = function (wy) { return ry0 + (wy - BB.y0) / (BB.y1 - BB.y0) * rh; };
    for (let i = 0; i < run.drops.length; i++) {
      const d = run.drops[i];
      ctx.fillStyle = d.kind === 'xp' ? 'rgba(143,184,119,0.7)' : 'rgba(232,163,61,0.7)';
      ctx.fillRect(Math.round(mx(d.x)), Math.round(my(d.y)), 1, 1);
    }
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.hidden) continue;
      ctx.fillStyle = e.boss ? C.bad : (e.elite ? C.acc : 'rgba(201,106,85,0.9)');
      const s = e.boss ? 4 : (e.elite ? 3 : 2);
      ctx.fillRect(Math.round(mx(e.x)) - s / 2, Math.round(my(e.y)) - s / 2, s, s);
    }
    const PX = Math.round(mx(p.x)), PY = Math.round(my(p.y));
    ctx.save();
    ctx.translate(PX, PY);
    ctx.rotate(p.aim + Math.PI / 2);
    ctx.fillStyle = '#f6e7cc';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(3, 3); ctx.lineTo(0, 1.5); ctx.lineTo(-3, 3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    const sweep = (G.t * 26) % rw;
    ctx.fillStyle = 'rgba(232,163,61,0.12)';
    ctx.fillRect(rx0 + sweep, ry0 + 1, 1, rh - 2);
    ctx.restore();

    // контакты по типам
    label('КОНТАКТЫ', 16, 376, 6.5, C.dim2);
    const counts = {};
    for (let i = 0; i < run.enemies.length; i++) {
      const t = run.enemies[i].type;
      if (!counts[t]) counts[t] = 0;
      counts[t]++;
    }
    const ckeys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
    if (!ckeys.length) txt('—', 16, 390, 8, C.dim2);
    for (let i = 0; i < ckeys.length; i++) {
      const nm = VR.ENEMY_NAMES[ckeys[i]] || ckeys[i].toUpperCase();
      txt(clip(nm, 12), 16, 390 + i * 12, 8, C.dim);
      num(counts[ckeys[i]], 115, 390 + i * 12, 8, C.txt, 'right');
    }

    // ближайшая цель
    let near = null, nd = 1e9;
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.hidden) continue;
      const d = VR.dist2(e.x, e.y, p.x, p.y);
      if (d < nd) { nd = d; near = e; }
    }
    label('БЛИЖАЙШАЯ ЦЕЛЬ', 842, 248, 6.5, C.dim2);
    if (near) {
      txt(clip(near.name || VR.ENEMY_NAMES[near.type] || 'РОЙ', 17), 842, 262, 9, C.txt);
      num(Math.round(Math.sqrt(nd)) + ' м', 944, 262, 8, C.dim2, 'right');
      bar(842, 272, 102, 3, clamp(near.hp / near.maxHp, 0, 1), near.boss ? C.bad : C.acc);
    } else {
      txt('НЕТ КОНТАКТОВ', 842, 262, 9, C.dim2);
    }

    // правая колонка: параметры
    const st = p.st;
    label('ПАРАМЕТРЫ', 842, 64, 6.5, C.dim2);
    const par = [
      ['УРОН', 'x' + st.dmgMul.toFixed(2)],
      ['ТЕМП', 'x' + st.frMul.toFixed(2)],
      ['СКОРОСТЬ', 'x' + st.moveMul.toFixed(2)],
      ['КРИТ', Math.round(st.crit * 100) + '%'],
      ['БРОНЯ', String(st.armor)]
    ];
    for (let i = 0; i < par.length; i++) {
      const yy = 82 + i * 20;
      label(par[i][0], 842, yy, 6.5, C.dim2);
      num(par[i][1], 944, yy, 8.5, C.txt, 'right');
      rule(842, yy + 9, 102, C.line2);
    }

    rule(842, 192, 102, C.line);
    label('СЕКТОР', 842, 206, 6.5, C.dim2);
    const sec = wrap(run.sector || '—', 102, 8, '400');
    for (let i = 0; i < sec.length && i < 2; i++) txt(sec[i], 842, 220 + i * 12, 8, C.dim);
    label('ESC ПАУЗА / M ЗВУК', 842, 424, 6.5, C.dim2);

    // низ: оружие
    const sw = 168, sgap = 8, sy = 494;
    for (let i = 0; i < 3; i++) {
      const x = 20 + i * (sw + sgap);
      const entry = p.weapons[i];
      panel(x, sy, sw, 24, {
        fill: entry ? 'rgba(10,16,21,0.94)' : 'rgba(7,11,15,0.7)',
        stroke: entry ? 'rgba(58,74,86,0.9)' : 'rgba(34,48,58,0.55)',
        cut: 4
      });
      label('0' + (i + 1), x + 7, sy + 12, 6.5, C.dim2);
      if (entry) {
        const base = VR.WEAPONS[entry.id];
        if (base) {
          ctx.fillStyle = VR.hexA(base.color, 0.75);
          ctx.fillRect(x + 25, sy + 10, 4, 4);
        }
        txt(base ? base.name : entry.id, x + 34, sy + 12, 9, C.txt);
        num('УР ' + entry.lvl, x + sw - 7, sy + 12, 8, entry.lvl >= 5 ? C.acc : C.dim2, 'right');
      } else {
        txt('—', x + 34, sy + 12, 9, C.dim2);
      }
    }

    // низ: рывок и уровень
    label('РЫВОК', 556, 496, 6.5, C.dim2);
    for (let i = 0; i < p.dashMax; i++) {
      const f = clamp(p.dashCharge - i, 0, 1);
      const dx = 556 + i * 15, dy = 504;
      ctx.strokeStyle = 'rgba(58,74,86,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, 12, 6);
      if (f > 0) {
        ctx.fillStyle = f >= 1 ? C.acc : 'rgba(232,163,61,0.35)';
        ctx.fillRect(dx + 1, dy + 1, 11 * f, 5);
      }
    }
    label('УРОВЕНЬ', 660, 496, 6.5, C.dim2);
    big((run.level < 10 ? '0' : '') + run.level, 660, 508, 12, C.txt);

    if (run.mod) label(run.mod.name, 940, 494, 6.5, C.acc, 'right');
    label('ВОЛНА ' + run.wave, 940, 506, 6.5, C.dim2, 'right');

    // опыт
    const xpK = clamp(run.xp / run.nextXp, 0, 1);
    if (p.uiXp === undefined) p.uiXp = xpK;
    p.uiXp += (xpK - p.uiXp) * VR.smooth(G.dt, 9);
    bar(20, 528, 920, 4, p.uiXp, C.ok);
    num(Math.round(run.xp) + ' / ' + run.nextXp, 940, 519, 6.5, C.dim2, 'right');

    if (run.tipT > 0 && run.wave === 1 && !G.toasts.length) {
      ctx.globalAlpha = clamp(run.tipT / 3, 0, 1);
      label('WASD — ДВИЖЕНИЕ · МЫШЬ — ПРИЦЕЛ · ЛКМ — ОГОНЬ · ПРОБЕЛ — РЫВОК',
        940, 458, 6.5, C.dim, 'right');
      ctx.globalAlpha = 1;
    }

    drawBarks();
  }

  function drawBarks() {
    const run = G.run;
    if (!run || !run.barks || !run.barks.length) return;
    const x = 20, y = 450, w = 400, h = 38;
    const newest = run.barks[run.barks.length - 1];
    const appear = Math.min(clamp((newest.max - newest.t) * 8, 0, 1), clamp(newest.t * 4, 0, 1));
    ctx.globalAlpha = appear;
    panel(x, y, w, h, { fill: 'rgba(7,12,16,0.95)' });
    label('КАНАЛ', x + 10, y + 10, 6.5, C.dim2);
    label((VR.CHARS[S.selC] || {}).name || 'ПИЛОТ', x + w - 10, y + 10, 6.5, C.acc, 'right');
    for (let i = 0; i < Math.min(2, run.barks.length); i++) {
      const b = run.barks[i];
      const age = b.max - b.t;
      const shown = b.text.slice(0, Math.floor(age * 44));
      if (!shown) continue;
      const a = clamp(Math.min(1, b.t * 1.4) * Math.min(1, age * 5), 0, 1);
      ctx.globalAlpha = a;
      txt(shown, x + 10, y + 23 + i * 11, 8.5, C.txt);
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;
  }

  function drawCrosshair() {
    const V = G.view;
    if (!V || G.mx < V.x || G.mx > V.x + V.w || G.my < V.y || G.my > V.y + V.h) {
      if (V) {
        ctx.fillStyle = 'rgba(232,163,61,0.75)';
        ctx.fillRect(Math.round(G.mx) - 1, Math.round(G.my) - 1, 2, 2);
      }
      return;
    }
    const x = Math.round(G.mx), y = Math.round(G.my);
    const r = 8;
    ctx.strokeStyle = 'rgba(232,163,61,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - r - 4, y + 0.5); ctx.lineTo(x - r + 3, y + 0.5);
    ctx.moveTo(x + r - 3, y + 0.5); ctx.lineTo(x + r + 4, y + 0.5);
    ctx.moveTo(x + 0.5, y - r - 4); ctx.lineTo(x + 0.5, y - r + 3);
    ctx.moveTo(x + 0.5, y + r - 3); ctx.lineTo(x + 0.5, y + r + 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232,163,61,0.9)';
    ctx.fillRect(x, y, 1, 1);
    ctx.strokeStyle = 'rgba(232,163,61,0.15)';
    ctx.beginPath();
    ctx.arc(x + 0.5, y + 0.5, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  /* ================= БАННЕР ================= */
  function drawBanner() {
    const run = G.run;
    if (!run || !run.banner) return;
    if (run.introT > 0) return;
    const b = run.banner;
    const k = b.t / (b.max || 1.7);
    const a = clamp(Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 6 + 0.2), 0, 1);
    ctx.globalAlpha = a;
    const y = 116 + (1 - clamp(k * 2, 0, 1)) * 6;
    ctx.fillStyle = 'rgba(5,8,11,0.82)';
    ctx.fillRect(0, y - 24, W, 72);
    rule(340, y - 24, 280, b.boss ? 'rgba(212,84,74,0.55)' : 'rgba(232,163,61,0.5)');
    rule(340, y + 48, 280, b.boss ? 'rgba(212,84,74,0.55)' : 'rgba(232,163,61,0.5)');
    if (b.boss) label('ЦЕЛЬ', 480, y - 12, 7, C.bad, 'center');
    head(b.text, 480, y + 8, b.boss ? 28 : 22, C.txt, 'center');
    if (b.sub) txt(b.sub, 480, y + 30, 9.5, C.dim, 'center');
    ctx.globalAlpha = 1;
  }

  /* ================= ГРАФИКА КАРТОЧЕК ================= */
  function hashId(s) {
    let h = 2166136261;
    for (let i = 0; i < String(s).length; i++) {
      h ^= String(s).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function artPanel(kind, id, x, y, w, h, color) {
    ctx.fillStyle = 'rgba(4,8,11,0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(58,74,86,0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = 'rgba(120,145,160,0.055)';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2, y + h - 2);
    ctx.moveTo(x + 2, y + h / 2); ctx.lineTo(x + w - 2, y + h / 2);
    ctx.stroke();
    // угловые засечки панели
    ctx.fillStyle = 'rgba(232,163,61,0.22)';
    const cc = 5;
    ctx.fillRect(x + 1, y + 1, cc, 1); ctx.fillRect(x + 1, y + 1, 1, cc);
    ctx.fillRect(x + w - cc - 1, y + 1, cc, 1); ctx.fillRect(x + w - 2, y + 1, 1, cc);
    ctx.fillRect(x + 1, y + h - 2, cc, 1); ctx.fillRect(x + 1, y + h - cc - 1, 1, cc);
    ctx.fillRect(x + w - cc - 1, y + h - 2, cc, 1); ctx.fillRect(x + w - 2, y + h - cc - 1, 1, cc);

    const seed = hashId(id);
    const cx = x + w / 2, cy = y + h / 2;

    // шкалы по краям панели
    ctx.fillStyle = 'rgba(150,175,188,0.16)';
    for (let i = 0; i < 5; i++) {
      const ty = y + 10 + i * (h - 20) / 4;
      ctx.fillRect(x + 5, ty, i % 2 ? 3 : 5, 1);
      ctx.fillRect(x + w - 8 - (i % 2 ? 3 : 5), ty, i % 2 ? 3 : 5, 1);
    }

    const ga = ctx.globalAlpha;
    VR.glow(ctx, cx, cy, Math.min(w, h) * 1.05, color, 0.09);
    ctx.globalAlpha = ga;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 1, y + 1, w - 2, h - 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(((seed % 17) - 8) * 0.01);
    const r = Math.min(w, h) * 0.36;

    // техническая подложка
    ctx.strokeStyle = 'rgba(150,175,188,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.08, (seed % 7) * 0.3, (seed % 7) * 0.3 + 2.1);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + (seed % 10) * 0.05;
      const x1 = Math.cos(a) * r * 1.1, y1 = Math.sin(a) * r * 1.1;
      const x2 = Math.cos(a) * r * 1.21, y2 = Math.sin(a) * r * 1.21;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    if (kind === 'weapon') artWeapon(id, r, color, seed);
    else if (kind === 'relic') artRelic(id, r, color, seed);
    else artUpgrade(id, r, color, seed);
    ctx.restore();
    label('FIG.' + String(seed % 100).padStart(2, '0'), x + w - 6, y + h - 6, 5.5, C.dim2, 'right');
  }

  function artUpgrade(id, r, col, seed) {
    const map = {
      dmg: 'burst', cal: 'caliper', contract: 'seal', glass: 'crystal', berserk: 'spikes', size: 'shells', tachyon: 'arrow',
      rate: 'gear', cool: 'coolant', overcharge: 'bolt', relay: 'relay',
      hp: 'plate', plate: 'plate', bulwark: 'shield', armor: 'armor', aegis: 'shield', shield: 'shield',
      speed: 'chevrons', thrust: 'chevrons', engine: 'nozzle', chrono: 'chrono', pspeed: 'arrow',
      magnet: 'field', gravity: 'orbwell',
      xp: 'nodes',
      dashcd: 'dash', phase: 'phase', dashdmg: 'wedge',
      crit: 'crosshair', critm: 'crosshair', critdmg: 'caliper', precision: 'diamond', sniper: 'crosshair',
      pierce: 'arrow',
      extra: 'split', multi: 'split', orb: 'orbit', core: 'orbit',
      boom: 'boom', shards: 'shards', ash: 'shards',
      bounce: 'bounce',
      freeze: 'snow', frost: 'snow',
      leech: 'drop', vampire: 'fangs', reaper: 'scythe',
      regen: 'cross', nano: 'cross', heal: 'cross', _heal: 'cross',
      thorn: 'spikes',
      chain: 'bolt', conductor: 'coil', tesla: 'coil',
      aura: 'rings'
    };
    const kind = map[id] || 'core';
    const A = VR.hexA(col, 0.75);
    const B = 'rgba(150,175,188,0.42)';
    ctx.lineWidth = 1;

    if (kind === 'burst') {
      const n = 8 + (seed % 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const len = r * (0.78 + ((seed >> i) % 9) / 22);
        ctx.strokeStyle = i % 2 ? A : B;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(Math.cos(a) * len), Math.round(Math.sin(a) * len), 1, 1);
      }
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0.4, 2.6); ctx.stroke();
      ctx.fillStyle = VR.hexA(col, 0.85);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.24); ctx.lineTo(r * 0.18, 0); ctx.lineTo(0, r * 0.24); ctx.lineTo(-r * 0.18, 0);
      ctx.closePath(); ctx.fill();
      return;
    }

    if (kind === 'gear') {
      for (let i = 0; i < 3; i++) {
        const a0 = i * 2.094 + (seed % 10) * 0.05;
        ctx.strokeStyle = i === 1 ? A : B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.58, a0, a0 + 1.25); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.36, a0 + 0.4, a0 + 1.9); ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        ctx.strokeStyle = B;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'armor') {
      for (let k = 3; k >= 1; k--) {
        const rr = r * (0.34 + k * 0.18);
        ctx.strokeStyle = k === 3 ? B : A;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 - Math.PI / 2;
          const xx = Math.cos(a) * rr, yy = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, r * 0.7); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.7), Math.round(Math.sin(a) * r * 0.7), 1, 1);
      }
      return;
    }

    if (kind === 'chevrons') {
      for (let i = 0; i < 3; i++) {
        const off = -r * 0.5 + i * r * 0.32;
        ctx.strokeStyle = i === 2 ? A : B;
        ctx.beginPath();
        ctx.moveTo(off, -r * 0.5); ctx.lineTo(off + r * 0.34, 0); ctx.lineTo(off, r * 0.5);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(150,175,188,0.22)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, -r * 0.4 + i * r * 0.4);
        ctx.lineTo(-r * 0.2, -r * 0.4 + i * r * 0.4);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'field') {
      for (let i = 1; i <= 3; i++) {
        ctx.strokeStyle = i === 2 ? A : B;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.26 * i, r * 0.5 * i * 0.8, 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.2;
        ctx.fillStyle = B;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.7), Math.round(Math.sin(a) * r * 0.5), 1, 1);
      }
      return;
    }

    if (kind === 'nodes') {
      const pts = [];
      const n = 5 + (seed % 3);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + (seed % 7) * 0.1;
        const rr = r * (0.35 + ((seed >> i) % 8) / 14);
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      ctx.strokeStyle = B;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i % 2 ? A : VR.hexA(col, 0.95);
        ctx.fillRect(Math.round(pts[i][0]) - 1, Math.round(pts[i][1]) - 1, 2, 2);
      }
      ctx.fillStyle = A;
      ctx.fillRect(-1, -1, 2, 2);
      return;
    }

    if (kind === 'dash') {
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0.5, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 3.6, 5.5); ctx.stroke();
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.8 + i * r * 0.16, r * 0.4 - i * r * 0.16);
        ctx.lineTo(r * 0.4, -r * 0.4 + i * r * 0.16);
        ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.95);
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.4); ctx.lineTo(r * 0.18, -r * 0.06); ctx.lineTo(r * 0.42, -r * 0.02);
      ctx.closePath(); ctx.fill();
      return;
    }

    if (kind === 'crosshair') {
      if (id === 'sniper') {
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0.35, 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 1.85, 3.0); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 3.35, 4.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 4.85, 6.0); ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 1.02, 0); ctx.lineTo(-r * 0.32, 0);
        ctx.moveTo(r * 0.32, 0); ctx.lineTo(r * 1.02, 0);
        ctx.moveTo(0, -r * 1.02); ctx.lineTo(0, -r * 0.32);
        ctx.moveTo(0, r * 0.32); ctx.lineTo(0, r * 1.02);
        ctx.stroke();
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.44, -r * 0.08);
          ctx.lineTo(s * r * 0.6, -r * 0.08);
          ctx.moveTo(s * r * 0.44, r * 0.08);
          ctx.lineTo(s * r * 0.6, r * 0.08);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(s * r * 0.5, -r * 0.62);
          ctx.lineTo(s * r * 0.62, -r * 0.74);
          ctx.stroke();
        }
        ctx.fillStyle = A;
        ctx.fillRect(-1, -1, 2, 2);
        return;
      }
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
        ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.95);
      ctx.fillRect(-1, -1, 2, 2);
      return;
    }

    if (kind === 'arrow') {
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.05 + i * r * 0.22, -r * 0.6);
        ctx.lineTo(r * 0.05 + i * r * 0.22, r * 0.6);
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.moveTo(-r * 0.75, 0); ctx.lineTo(r * 0.7, 0); ctx.stroke();
      ctx.fillStyle = VR.hexA(col, 0.95);
      ctx.beginPath();
      ctx.moveTo(r * 0.75, 0); ctx.lineTo(r * 0.45, -r * 0.22); ctx.lineTo(r * 0.45, r * 0.22);
      ctx.closePath(); ctx.fill();
      return;
    }

    if (kind === 'orbit') {
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r * 0.3, 0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.58, r * 0.22, -0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + (seed % 10) * 0.1;
        ctx.fillStyle = i === 0 ? A : B;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.72), Math.round(Math.sin(a) * r * 0.28), 2, 2);
      }
      return;
    }

    if (kind === 'boom') {
      const n = 12;
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2;
        const rr = i % 2 ? r * 0.38 : r * (0.8 + ((seed >> i) % 5) / 18);
        const xx = Math.cos(a) * rr, yy = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.closePath();
      ctx.fillStyle = VR.hexA(col, 0.16); ctx.fill();
      ctx.strokeStyle = A; ctx.stroke();
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'bounce') {
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(-r * 0.75, r * 0.55); ctx.lineTo(r * 0.75, r * 0.55); ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.2);
      ctx.lineTo(-r * 0.3, -r * 0.35);
      ctx.lineTo(r * 0.1, r * 0.2);
      ctx.lineTo(r * 0.5, -r * 0.35);
      ctx.lineTo(r * 0.75, r * 0.05);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(-r * 0.3 + i * r * 0.4), Math.round(i === 1 ? r * 0.2 : -r * 0.35), 1, 1);
      }
      return;
    }

    if (kind === 'crystal') {
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78); ctx.lineTo(r * 0.42, -r * 0.2);
      ctx.lineTo(r * 0.28, r * 0.55); ctx.lineTo(-r * 0.28, r * 0.55);
      ctx.lineTo(-r * 0.42, -r * 0.2); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.78); ctx.lineTo(0, r * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.2); ctx.lineTo(r * 0.42, -r * 0.2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.65), Math.round(Math.sin(a) * r * 0.55), 1, 1);
      }
      return;
    }

    if (kind === 'cross') {
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = VR.hexA(col, 0.85);
      ctx.fillRect(-r * 0.1, -r * 0.42, r * 0.2, r * 0.84);
      ctx.fillRect(-r * 0.42, -r * 0.1, r * 0.84, r * 0.2);
      ctx.strokeStyle = B;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68);
        ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'drop') {
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.bezierCurveTo(r * 0.55, -r * 0.1, r * 0.42, r * 0.6, 0, r * 0.62);
      ctx.bezierCurveTo(-r * 0.42, r * 0.6, -r * 0.55, -r * 0.1, 0, -r * 0.78);
      ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(-r * 0.2, r * 0.2); ctx.lineTo(r * 0.2, r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.4); ctx.stroke();
      ctx.fillStyle = VB(col);
      ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.12, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'spikes') {
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
        ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
        ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.fillRect(-1, -1, 2, 2);
      return;
    }

    if (kind === 'bolt') {
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.8);
      ctx.lineTo(r * 0.1, -r * 0.25);
      ctx.lineTo(-r * 0.1, 0);
      ctx.lineTo(r * 0.2, r * 0.5);
      ctx.lineTo(-r * 0.15, r * 0.82);
      ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.25); ctx.lineTo(r * 0.55, -r * 0.45);
      ctx.moveTo(-r * 0.1, 0); ctx.lineTo(-r * 0.55, r * 0.2);
      ctx.stroke();
      return;
    }

    if (kind === 'rings') {
      for (let i = 1; i <= 3; i++) {
        ctx.strokeStyle = i === 2 ? A : B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.25 * i, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = VR.hexA(col, 0.9);
      ctx.fillRect(-1, -1, 2, 2);
      return;
    }

    if (kind === 'wedge') {
      ctx.fillStyle = VR.hexA(col, 0.22);
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.5); ctx.lineTo(r * 0.55, 0); ctx.lineTo(-r * 0.7, r * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.5); ctx.lineTo(r * 0.55, 0); ctx.lineTo(-r * 0.7, r * 0.5);
      ctx.stroke();
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.8 - i * 3, -r * 0.2 + i * r * 0.2);
        ctx.lineTo(-r * 0.95 - i * 3, -r * 0.2 + i * r * 0.2);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'caliper') {
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = A;
      for (let s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.2, -r * 0.62);
        ctx.lineTo(s * r * 0.62, -r * 0.4);
        ctx.lineTo(s * r * 0.62, r * 0.24);
        ctx.lineTo(s * r * 0.2, r * 0.44);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s * r * 0.62, -r * 0.12);
        ctx.lineTo(s * r * 0.86, -r * 0.12);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, -r * 0.86); ctx.lineTo(0, r * 0.58); ctx.stroke();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.08, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'seal') {
      ctx.fillStyle = VR.hexA(col, 0.1);
      ctx.strokeStyle = A;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 2;
        const xx = Math.cos(a) * r * 0.62, yy = Math.sin(a) * r * 0.62 - r * 0.08;
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.36, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 0.44); ctx.lineTo(-r * 0.02, -r * 0.06);
      ctx.lineTo(r * 0.16, -r * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.5); ctx.lineTo(-r * 0.36, r * 0.86);
      ctx.moveTo(r * 0.24, r * 0.5); ctx.lineTo(r * 0.36, r * 0.86);
      ctx.stroke();
      return;
    }

    if (kind === 'shells') {
      for (let i = -1; i <= 1; i++) {
        const xx = i * r * 0.42;
        ctx.fillStyle = i === 0 ? VR.hexA(col, 0.16) : 'rgba(8,14,18,0.8)';
        ctx.strokeStyle = i === 0 ? A : B;
        ctx.beginPath();
        ctx.moveTo(xx - r * 0.12, r * 0.5);
        ctx.lineTo(xx - r * 0.12, -r * 0.28);
        ctx.quadraticCurveTo(xx, -r * 0.72, xx + r * 0.12, -r * 0.28);
        ctx.lineTo(xx + r * 0.12, r * 0.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.88, r * 0.16 + i * r * 0.18);
        ctx.lineTo(r * 0.88, r * 0.16 + i * r * 0.18);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'coolant') {
      ctx.strokeStyle = A;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.3 + i * 0.2), (seed % 9) * 0.2 + i * 0.5, (seed % 9) * 0.2 + i * 0.5 + 1.7);
        ctx.stroke();
      }
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, r * (0.4 + i * 0.16) - i * r * 0.05);
        ctx.bezierCurveTo(-r * 0.3, r * (0.28 + i * 0.16), r * 0.3, r * (0.52 + i * 0.16), r * 0.7, r * (0.4 + i * 0.16));
        ctx.stroke();
      }
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'relay') {
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(-r * 0.36, r * 0.34, r * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = A;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(-r * 0.36, r * 0.34, r * 0.22 * i, -1.1, 0.2);
        ctx.stroke();
      }
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(-r * 0.36, r * 0.34); ctx.lineTo(r * 0.7, -r * 0.5); ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(r * 0.7, -r * 0.5, r * 0.1, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = A;
      ctx.fillRect(Math.round(r * 0.7), Math.round(-r * 0.5), 1, 1);
      return;
    }

    if (kind === 'plate') {
      ctx.fillStyle = VR.hexA(col, 0.1);
      ctx.strokeStyle = A;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 2;
        const xx = Math.cos(a) * r * 0.6, yy = Math.sin(a) * r * 0.6;
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        const yy = -r * 0.24 + i * r * 0.24;
        ctx.beginPath(); ctx.moveTo(-r * 0.34, yy); ctx.lineTo(r * 0.34, yy); ctx.stroke();
      }
      ctx.fillStyle = A;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.52), Math.round(Math.sin(a) * r * 0.52), 1, 1);
      }
      return;
    }

    if (kind === 'shield') {
      ctx.fillStyle = VR.hexA(col, 0.12);
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.6, -r * 0.44);
      ctx.lineTo(r * 0.6, r * 0.12);
      ctx.quadraticCurveTo(r * 0.44, r * 0.6, 0, r * 0.76);
      ctx.quadraticCurveTo(-r * 0.44, r * 0.6, -r * 0.6, r * 0.12);
      ctx.lineTo(-r * 0.6, -r * 0.44);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44); ctx.lineTo(0, r * 0.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.06); ctx.lineTo(r * 0.34, -r * 0.06);
      ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, -r * 0.06, r * 0.16, 0, Math.PI * 2); ctx.stroke();
      return;
    }

    if (kind === 'nozzle') {
      ctx.fillStyle = 'rgba(8,14,18,0.8)';
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.42); ctx.lineTo(-r * 0.1, -r * 0.3);
      ctx.lineTo(-r * 0.1, r * 0.3); ctx.lineTo(-r * 0.54, r * 0.42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.3, -1.3, 1.3); ctx.stroke();
      ctx.strokeStyle = A;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.18 + i * r * 0.2, -r * 0.24 + i * r * 0.08);
        ctx.lineTo(r * 0.4 + i * r * 0.2, 0);
        ctx.lineTo(r * 0.18 + i * r * 0.2, r * 0.24 - i * r * 0.08);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'chrono') {
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = B;
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const l = i % 3 === 0 ? 0.12 : 0.06;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
        ctx.lineTo(Math.cos(a) * r * (0.62 - l), Math.sin(a) * r * (0.62 - l));
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.34, -r * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * 0.08, -r * 0.44); ctx.stroke();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'phase') {
      for (let i = 2; i >= 0; i--) {
        ctx.strokeStyle = i === 0 ? A : B;
        ctx.globalAlpha = i === 0 ? 1 : 0.45 - i * 0.09;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1 + i * r * 0.24, -r * 0.5);
        ctx.lineTo(r * 0.26 + i * r * 0.24, 0);
        ctx.lineTo(-r * 0.1 + i * r * 0.24, r * 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = A;
      ctx.beginPath();
      ctx.moveTo(r * 0.56, -r * 0.14); ctx.lineTo(r * 0.86, 0); ctx.lineTo(r * 0.56, r * 0.14);
      ctx.closePath(); ctx.fill();
      return;
    }

    if (kind === 'diamond') {
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r * 0.78); ctx.lineTo(-r * 0.62, 0);
      ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.lineTo(r * 0.9, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(0, r * 0.9); ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'split') {
      const branches = id === 'multi' ? [-1, 0, 1] : [-1, 1];
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.moveTo(-r * 0.82, 0); ctx.lineTo(-r * 0.16, 0); ctx.stroke();
      ctx.strokeStyle = A;
      for (let bi = 0; bi < branches.length; bi++) {
        const i = branches[bi];
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, 0);
        ctx.lineTo(r * 0.52, i * r * 0.46);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.52, i * r * 0.46);
        ctx.lineTo(r * 0.3, i * r * 0.46 - r * 0.07);
        ctx.moveTo(r * 0.52, i * r * 0.46);
        ctx.lineTo(r * 0.3, i * r * 0.46 + r * 0.07);
        ctx.stroke();
      }
      if (id === 'multi') {
        ctx.strokeStyle = B;
        for (let i = 0; i < 2; i++) {
          const xx = r * 0.02 + i * r * 0.14;
          ctx.beginPath();
          ctx.moveTo(xx, -r * 0.8); ctx.lineTo(xx, -r * 0.64);
          ctx.moveTo(xx - r * 0.08, -r * 0.72); ctx.lineTo(xx + r * 0.08, -r * 0.72);
          ctx.stroke();
        }
      }
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(-r * 0.16, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'shards') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.2;
        const len = r * (i % 2 ? 0.5 : 0.8);
        ctx.fillStyle = i % 3 === 0 ? VR.hexA(col, 0.22) : 'rgba(8,14,18,0.7)';
        ctx.strokeStyle = i % 2 ? B : A;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
        ctx.lineTo(Math.cos(a + 0.16) * len, Math.sin(a + 0.16) * len);
        ctx.lineTo(Math.cos(a - 0.1) * len * 0.82, Math.sin(a - 0.1) * len * 0.82);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'snow') {
      ctx.strokeStyle = A;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.stroke();
        for (let s = 1; s <= 2; s++) {
          const bx = Math.cos(a) * r * 0.32 * s;
          const by = Math.sin(a) * r * 0.32 * s;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(a + 1.05) * r * 0.18, by + Math.sin(a + 1.05) * r * 0.18);
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(a - 1.05) * r * 0.18, by + Math.sin(a - 1.05) * r * 0.18);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'fangs') {
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, -r * 0.16, r * 0.56, Math.PI * 0.1, Math.PI * 0.9, true); ctx.stroke();
      ctx.fillStyle = A;
      for (let i = 0; i < 2; i++) {
        const sx = i ? r * 0.06 : -r * 0.34;
        ctx.beginPath();
        ctx.moveTo(sx, -r * 0.24);
        ctx.lineTo(sx + r * 0.28, -r * 0.24);
        ctx.lineTo(sx + r * 0.14, r * 0.34);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = VR.hexA(col, 0.5);
      ctx.beginPath(); ctx.arc(-r * 0.18, r * 0.46, r * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.24, r * 0.52, r * 0.04, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (kind === 'scythe') {
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.arc(-r * 0.04, -r * 0.1, r * 0.66, 3.5, 5.5); ctx.stroke();
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(-r * 0.04, -r * 0.1, r * 0.5, 3.7, 5.3); ctx.stroke();
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(r * 0.44, r * 0.08);
      ctx.lineTo(-r * 0.44, r * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.44);
      ctx.lineTo(-r * 0.44, r * 0.76);
      ctx.stroke();
      return;
    }

    if (kind === 'coil') {
      ctx.strokeStyle = B;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (0.28 + i * 0.2), r * (0.5 + i * 0.1), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.62);
      ctx.lineTo(r * 0.12, -r * 0.14);
      ctx.lineTo(-r * 0.06, r * 0.06);
      ctx.lineTo(r * 0.1, r * 0.54);
      ctx.stroke();
      ctx.fillStyle = A;
      ctx.fillRect(-1, Math.round(-r * 0.62), 2, 1);
      ctx.fillRect(-1, Math.round(r * 0.54), 2, 1);
      return;
    }

    if (kind === 'orbwell') {
      ctx.strokeStyle = B;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, r * 0.06, r * (0.78 - i * 0.16), r * (0.24 - i * 0.05), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + 0.25;
        const sx = Math.cos(a) * r * 0.72, sy = Math.sin(a) * r * 0.72;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx * 0.4, sy * 0.4); ctx.stroke();
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(sx * 0.4), Math.round(sy * 0.4), 1, 1);
      }
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.1, 0, Math.PI * 2); ctx.fill();
      return;
    }

    // ядро
    ctx.strokeStyle = A;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6); ctx.lineTo(r * 0.42, 0); ctx.lineTo(0, r * 0.6); ctx.lineTo(-r * 0.42, 0);
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = B;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
      ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      ctx.stroke();
    }
  }

  function VB(col) { return VR.hexA(col, 0.9); }

  function artWeapon(id, r, col, seed) {
    const A = VR.hexA(col, 0.9);
    const B = 'rgba(150,175,188,0.42)';
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = A;
    ctx.fillStyle = 'rgba(8,14,18,0.78)';

    if (id === 'mines') {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
        ctx.fillStyle = A;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.78), Math.round(Math.sin(a) * r * 0.78), 1, 1);
      }
      return;
    }
    if (id === 'boomerang') {
      ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.7, 3.55, 5.95);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,14,18,0.9)'; ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = A; ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = B;
      ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.5, 3.75, 5.75); ctx.stroke();
      return;
    }

    // общий корпус
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.16);
    ctx.lineTo(-r * 0.55, -r * 0.16);
    ctx.lineTo(-r * 0.55, r * 0.16);
    ctx.lineTo(-r * 0.92, r * 0.16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(8,14,18,0.8)';
    ctx.fill();
    ctx.strokeStyle = A;
    ctx.stroke();

    ctx.fillRect(-r * 0.55, -r * 0.2, r * 0.75, r * 0.4);
    ctx.strokeRect(-r * 0.55, -r * 0.2, r * 0.75, r * 0.4);

    // рукоять
    ctx.fillRect(-r * 0.28, r * 0.16, r * 0.2, r * 0.36);
    ctx.strokeRect(-r * 0.28, r * 0.16, r * 0.2, r * 0.36);
    ctx.fillStyle = 'rgba(232,163,61,0.25)';
    ctx.fillRect(-r * 0.5, -r * 0.14, r * 0.5, 1);

    if (id === 'shotgun') {
      ctx.fillStyle = 'rgba(8,14,18,0.8)';
      ctx.fillRect(r * 0.05, -r * 0.2, r * 0.9, r * 0.13);
      ctx.strokeRect(r * 0.05, -r * 0.2, r * 0.9, r * 0.13);
      ctx.fillRect(r * 0.05, r * 0.07, r * 0.9, r * 0.13);
      ctx.strokeRect(r * 0.05, r * 0.07, r * 0.9, r * 0.13);
      return;
    }
    if (id === 'smg') {
      ctx.fillRect(r * 0.1, -r * 0.1, r * 0.65, r * 0.2);
      ctx.strokeRect(r * 0.1, -r * 0.1, r * 0.65, r * 0.2);
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, r * 0.22); ctx.lineTo(-r * 0.35, r * 0.55); ctx.lineTo(-r * 0.15, r * 0.55);
      ctx.lineTo(0, r * 0.22); ctx.closePath(); ctx.stroke();
      return;
    }
    if (id === 'rail') {
      ctx.fillStyle = 'rgba(8,14,18,0.8)';
      ctx.fillRect(r * 0.05, -r * 0.08, r * 1.05, r * 0.16);
      ctx.strokeRect(r * 0.05, -r * 0.08, r * 1.05, r * 0.16);
      for (let i = 0; i < 4; i++) {
        const xx = r * 0.2 + i * r * 0.2;
        ctx.beginPath(); ctx.moveTo(xx, -r * 0.2); ctx.lineTo(xx, r * 0.2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(232,163,61,0.55)';
      ctx.beginPath(); ctx.moveTo(r * 0.05, 0); ctx.lineTo(r * 1.1, 0); ctx.stroke();
      return;
    }
    if (id === 'laser') {
      ctx.fillStyle = 'rgba(8,14,18,0.8)';
      ctx.fillRect(r * 0.05, -r * 0.07, r * 0.95, r * 0.14);
      ctx.strokeRect(r * 0.05, -r * 0.07, r * 0.95, r * 0.14);
      ctx.beginPath(); ctx.arc(r * 0.92, 0, r * 0.16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.92, 0, r * 0.06, 0, Math.PI * 2);
      ctx.fillStyle = A; ctx.fill();
      return;
    }
    if (id === 'plasma') {
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8,14,18,0.8)'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = A; ctx.fill();
      ctx.fillRect(r * 0.45, -r * 0.07, r * 0.45, r * 0.14);
      ctx.strokeRect(r * 0.45, -r * 0.07, r * 0.45, r * 0.14);
      return;
    }
    if (id === 'tesla') {
      ctx.beginPath(); ctx.arc(r * 0.12, -r * 0.1, r * 0.26, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(r * 0.12, -r * 0.1, r * 0.26, r * 0.1, i * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = A;
      ctx.beginPath(); ctx.moveTo(r * 0.35, 0); ctx.lineTo(r * 0.85, r * 0.06); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.35, 0); ctx.lineTo(r * 0.8, -r * 0.25); ctx.stroke();
      return;
    }
    if (id === 'rocket') {
      ctx.fillStyle = 'rgba(8,14,18,0.8)';
      ctx.fillRect(r * 0.05, -r * 0.18, r * 0.7, r * 0.36);
      ctx.strokeRect(r * 0.05, -r * 0.18, r * 0.7, r * 0.36);
      ctx.beginPath();
      ctx.moveTo(r * 0.75, -r * 0.16); ctx.lineTo(r * 0.98, 0); ctx.lineTo(r * 0.75, r * 0.16);
      ctx.closePath(); ctx.fillStyle = A; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.2, -r * 0.18); ctx.lineTo(r * 0.2, -r * 0.34); ctx.lineTo(r * 0.4, -r * 0.18);
      ctx.stroke();
      return;
    }
    // импульс
    ctx.fillStyle = 'rgba(8,14,18,0.8)';
    ctx.fillRect(r * 0.15, -r * 0.12, r * 0.7, r * 0.24);
    ctx.strokeRect(r * 0.15, -r * 0.12, r * 0.7, r * 0.24);
    ctx.strokeStyle = A;
    ctx.beginPath(); ctx.moveTo(r * 0.85, 0); ctx.lineTo(r * 1.05, 0); ctx.stroke();
  }

  function artRelic(id, r, col, seed) {
    const A = VR.hexA(col, 0.92);
    const B = 'rgba(150,175,188,0.42)';
    const F = VR.hexA(col, 0.16);
    ctx.lineWidth = 1.3;

    function shieldPath(k) {
      const s = r * k;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.02);
      ctx.lineTo(s * 0.82, -s * 0.62);
      ctx.lineTo(s * 0.82, s * 0.2);
      ctx.quadraticCurveTo(s * 0.6, s * 0.86, 0, s * 1.05);
      ctx.quadraticCurveTo(-s * 0.6, s * 0.86, -s * 0.82, s * 0.2);
      ctx.lineTo(-s * 0.82, -s * 0.62);
      ctx.closePath();
    }

    function dropPath(k) {
      const s = r * k;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.7, -s * 0.2, s * 0.56, s * 0.62, 0, s * 0.7);
      ctx.bezierCurveTo(-s * 0.56, s * 0.62, -s * 0.7, -s * 0.2, 0, -s);
      ctx.closePath();
    }

    function dot(x, y) { ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }

    switch (id) {
      case 'blood': {
        dropPath(0.72);
        ctx.fillStyle = F; ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, r * 0.06);
        ctx.lineTo(-r * 0.32, r * 0.06);
        ctx.lineTo(-r * 0.2, -r * 0.2);
        ctx.lineTo(-r * 0.05, r * 0.28);
        ctx.lineTo(r * 0.1, -r * 0.06);
        ctx.lineTo(r * 0.26, r * 0.06);
        ctx.lineTo(r * 0.58, r * 0.06);
        ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0.5, 2.4); ctx.stroke();
        return;
      }
      case 'chrono': {
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          const l = i % 3 === 0 ? 0.1 : 0.05;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
          ctx.lineTo(Math.cos(a) * r * (0.72 - l), Math.sin(a) * r * (0.72 - l));
          ctx.stroke();
        }
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.4, -r * 0.34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * 0.1, -r * 0.5); ctx.stroke();
        ctx.fillStyle = A; ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.94, -0.6, 1.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 2.6, 4.4); ctx.stroke();
        return;
      }
      case 'reaper': {
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.arc(-r * 0.05, -r * 0.12, r * 0.78, 3.55, 5.5);
        ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath();
        ctx.arc(-r * 0.05, -r * 0.12, r * 0.6, 3.7, 5.35);
        ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(r * 0.56, r * 0.1);
        ctx.lineTo(-r * 0.52, r * 0.88);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, r * 0.55);
        ctx.lineTo(-r * 0.52, r * 0.88);
        ctx.stroke();
        dot(r * 0.34, -r * 0.1);
        ctx.strokeStyle = B;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.95 + i * r * 0.12, r * 0.55 - i * r * 0.14);
          ctx.lineTo(-r * 0.72 + i * r * 0.12, r * 0.55 - i * r * 0.14);
          ctx.stroke();
        }
        return;
      }
      case 'conductor': {
        ctx.strokeStyle = B;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, r * (0.3 + i * 0.22), r * (0.58 + i * 0.1), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 0.7);
        ctx.lineTo(r * 0.16, -r * 0.16);
        ctx.lineTo(-r * 0.08, r * 0.08);
        ctx.lineTo(r * 0.14, r * 0.62);
        ctx.stroke();
        ctx.fillStyle = A;
        dot(0, -r * 0.7); dot(0, r * 0.62);
        return;
      }
      case 'gravity': {
        ctx.strokeStyle = B;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(0, r * 0.1, r * (0.82 - i * 0.17), r * (0.26 - i * 0.05), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = A;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + 0.26;
          const sx = Math.cos(a) * r * 0.78, sy = Math.sin(a) * r * 0.78;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx * 0.42, sy * 0.42);
          ctx.stroke();
          ctx.fillStyle = A;
          dot(sx * 0.42, sy * 0.42);
        }
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, r * 0.1, r * 0.11, 0, Math.PI * 2); ctx.fill();
        return;
      }
      case 'bounce': {
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.75); ctx.lineTo(-r * 0.72, r * 0.75); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.75); ctx.lineTo(r * 0.72, r * 0.75); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const yy = -r * 0.6 + i * r * 0.24;
          ctx.beginPath(); ctx.moveTo(-r * 0.78, yy); ctx.lineTo(-r * 0.66, yy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(r * 0.66, yy); ctx.lineTo(r * 0.78, yy); ctx.stroke();
        }
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.56, -r * 0.42);
        ctx.lineTo(-r * 0.1, r * 0.3);
        ctx.lineTo(r * 0.28, -r * 0.34);
        ctx.lineTo(r * 0.58, r * 0.1);
        ctx.stroke();
        ctx.fillStyle = A;
        dot(-r * 0.56, -r * 0.42); dot(r * 0.28, -r * 0.34);
        return;
      }
      case 'ash': {
        ctx.fillStyle = F;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * Math.PI * 2;
          const rr = i % 2 ? r * 0.34 : r * (0.66 + ((seed >> i) % 4) / 20);
          const xx = Math.cos(a) * rr, yy = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + 0.3;
          const rr = r * (0.5 + (i % 3) * 0.16);
          dot(Math.cos(a) * rr, Math.sin(a) * rr - r * 0.18);
        }
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.95, 0.6, 2.5); ctx.stroke();
        return;
      }
      case 'bulwark': {
        shieldPath(0.86);
        ctx.fillStyle = F; ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        shieldPath(0.6);
        ctx.strokeStyle = B; ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.62);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const yy = -r * 0.4 + i * r * 0.22;
          ctx.beginPath(); ctx.moveTo(-r * 0.1, yy); ctx.lineTo(r * 0.1, yy); ctx.stroke();
        }
        return;
      }
      case 'vampire': {
        dropPath(0.58);
        ctx.fillStyle = F; ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        ctx.fillStyle = A;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          const sx = i ? r * 0.1 : -r * 0.3;
          ctx.moveTo(sx, -r * 0.12);
          ctx.lineTo(sx + r * 0.2, -r * 0.12);
          ctx.lineTo(sx + r * 0.1, r * 0.16);
          ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, -r * 0.28);
        ctx.quadraticCurveTo(-r * 0.86, -r * 0.5, -r * 0.94, -r * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.62, -r * 0.28);
        ctx.quadraticCurveTo(r * 0.86, -r * 0.5, r * 0.94, -r * 0.2);
        ctx.stroke();
        return;
      }
      case 'frost': {
        ctx.strokeStyle = A;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
          ctx.stroke();
          for (let s = 1; s <= 2; s++) {
            const bx = Math.cos(a) * r * 0.36 * s;
            const by = Math.sin(a) * r * 0.36 * s;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a + 1.05) * r * 0.2, by + Math.sin(a + 1.05) * r * 0.2);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a - 1.05) * r * 0.2, by + Math.sin(a - 1.05) * r * 0.2);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2); ctx.fill();
        return;
      }
      case 'glass': {
        ctx.fillStyle = VR.hexA(col, 0.1);
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.7); ctx.lineTo(r * 0.42, -r * 0.86); ctx.lineTo(r * 0.14, r * 0.06);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, -r * 0.02); ctx.lineTo(r * 0.78, -r * 0.3); ctx.lineTo(r * 0.62, r * 0.72);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.72, r * 0.12); ctx.lineTo(-r * 0.2, r * 0.0); ctx.lineTo(-r * 0.34, r * 0.82);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.45); ctx.lineTo(r * 0.06, -r * 0.2); ctx.lineTo(-r * 0.08, r * 0.1);
        ctx.stroke();
        return;
      }
      case 'engine': {
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, -r * 0.5); ctx.lineTo(r * 0.26, -r * 0.34);
        ctx.lineTo(r * 0.26, r * 0.34); ctx.lineTo(-r * 0.44, r * 0.5);
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.arc(r * 0.26, 0, r * 0.34, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(-r * 0.26, 0, r * 0.16, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = A;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(r * 0.56 + i * r * 0.14, -r * 0.24 + i * r * 0.09);
          ctx.lineTo(r * 0.72 + i * r * 0.14, 0);
          ctx.lineTo(r * 0.56 + i * r * 0.14, r * 0.24 - i * r * 0.09);
          ctx.stroke();
        }
        return;
      }
      case 'vulture': {
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, -r * 0.5);
        ctx.lineTo(-r * 0.18, -r * 0.12);
        ctx.lineTo(0, -r * 0.46);
        ctx.lineTo(r * 0.18, -r * 0.12);
        ctx.lineTo(r * 0.9, -r * 0.5);
        ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath();
        ctx.moveTo(-r * 0.62, -r * 0.22); ctx.lineTo(-r * 0.2, r * 0.2);
        ctx.moveTo(r * 0.62, -r * 0.22); ctx.lineTo(r * 0.2, r * 0.2);
        ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.4); ctx.lineTo(r * 0.2, r * 0.2); ctx.lineTo(0, r * 0.62); ctx.lineTo(-r * 0.2, r * 0.2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(4,8,11,1)';
        dot(0, -r * 0.06);
        return;
      }
      case 'aegis': {
        shieldPath(0.86);
        ctx.fillStyle = VR.hexA(col, 0.12); ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.4, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, -r * 0.08, r * (0.24 + i * 0.1), Math.PI * 1.2, Math.PI * 1.8);
          ctx.stroke();
        }
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.lineTo(r * 0.3, r * 0.1); ctx.lineTo(-r * 0.3, r * 0.1); ctx.closePath(); ctx.stroke();
        return;
      }
      case 'core': {
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.34, 0.35, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.6, r * 0.22, -0.65, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + 0.4;
          const xx = Math.cos(a) * r * 0.78, yy = Math.sin(a) * r * 0.3;
          ctx.fillStyle = A; dot(xx, yy);
          ctx.strokeStyle = VR.hexA(col, 0.35);
          ctx.beginPath(); ctx.arc(xx, yy, r * 0.1, 0, Math.PI * 2); ctx.stroke();
        }
        return;
      }
      case 'precision': {
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.82, 0); ctx.lineTo(0, r * 0.82); ctx.lineTo(-r * 0.82, 0);
        ctx.closePath(); ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.moveTo(-r * 0.98, 0); ctx.lineTo(r * 0.98, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -r * 0.98); ctx.lineTo(0, r * 0.98); ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
        return;
      }
      case 'relay': {
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(-r * 0.42, r * 0.3, r * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = A;
        for (let i = 1; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(-r * 0.42, r * 0.3, r * 0.24 * i, -1.1, 0.2);
          ctx.stroke();
        }
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.moveTo(-r * 0.42, r * 0.3); ctx.lineTo(r * 0.74, -r * 0.56); ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(r * 0.74, -r * 0.56, r * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = A;
        ctx.beginPath(); ctx.arc(r * 0.74, -r * 0.56, r * 0.24, 0, Math.PI * 2); ctx.stroke();
        return;
      }
      case 'breaker': {
        shieldPath(0.82);
        ctx.fillStyle = F; ctx.fill();
        ctx.strokeStyle = A; ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.moveTo(0, -r * 0.84); ctx.lineTo(0, r * 0.74); ctx.stroke();
        ctx.strokeStyle = A;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, -r * 0.5);
        ctx.lineTo(r * 0.16, -r * 0.1);
        ctx.lineTo(-r * 0.12, r * 0.1);
        ctx.lineTo(r * 0.1, r * 0.5);
        ctx.stroke();
        ctx.strokeStyle = B;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.5 + i * r * 0.28, -r * 0.52);
          ctx.lineTo(-r * 0.6 + i * r * 0.28, -r * 0.72);
          ctx.stroke();
        }
        return;
      }
      default: {
        const n = 3 + (seed % 5);
        ctx.strokeStyle = A;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2 - Math.PI / 2;
          const rr = r * (0.46 + ((seed >> i) % 5) / 20);
          const xx = Math.cos(a) * rr, yy = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.closePath();
        ctx.fillStyle = VR.hexA(col, 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = B;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  /* ================= КАРТОЧКИ ВЫБОРА ================= */
  function upPreview(up) {
    const st = G.p && G.p.st;
    if (!st) return '';
    if (up.id === '_core') return 'ЯДРА ' + G.run.cores;
    if (up.id === '_heal') return 'HP ' + Math.ceil(G.p.hp) + ' / ' + G.p.maxHp;
    if (up.id === 'dmg') return 'УРОН x' + st.dmgMul.toFixed(2);
    if (up.id === 'rate') return 'ТЕМП x' + st.frMul.toFixed(2);
    if (up.id === 'hp') return 'HP ' + Math.ceil(G.p.hp) + ' / ' + G.p.maxHp;
    if (up.id === 'speed') return 'СКОРОСТЬ x' + st.moveMul.toFixed(2);
    if (up.id === 'crit' || up.id === 'critm') return 'КРИТ ' + Math.round(st.crit * 100) + '%';
    if (up.id === 'armor') return 'БРОНЯ ' + st.armor;
    if (up.id === 'regen') return 'РЕГЕН ' + st.regen.toFixed(1) + ' / с';
    if (up.id === 'leech') return 'ВАМПИРИЗМ ' + Math.round(st.leech * 100) + '%';
    if (up.id === 'dashcd') return 'РЫВОК x' + st.dashCdMul.toFixed(2);
    if (up.id === 'magnet') return 'РАДИУС ' + Math.round(st.magnet);
    if (up.id === 'xp') return 'ОПЫТ x' + st.xpMul.toFixed(2);
    if (up.id === 'pspeed') return 'СНАРЯДЫ x' + st.projSpdMul.toFixed(2);
    if (up.id === 'pierce') return 'ПРОБИТИЕ ' + st.pierce;
    if (up.id === 'critdmg' || up.id === 'sniper') return 'КРИТ x' + st.critMul.toFixed(1);
    if (up.id === 'extra' || up.id === 'multi') return 'ДОП. СНАРЯДЫ ' + st.extra;
    if (up.id === 'boom') return 'ВЗРЫВ ' + (st.explodeR > 0 ? '+' + st.explodeR : '—');
    if (up.id === 'bounce') return 'РИКОШЕТ ' + st.ricochet;
    if (up.id === 'freeze') return 'ЗАМЕДЛЕНИЕ ' + (st.freeze > 0 ? Math.round(st.freeze * 100) + '%' : '—');
    if (up.id === 'thorn') return 'ШИПЫ ' + st.thorns;
    if (up.id === 'chain') return 'ЦЕПЬ ' + Math.round(st.chain * 100) + '%';
    if (up.id === 'shards') return 'ОСКОЛКИ ' + Math.round(st.shards * 100) + '%';
    if (up.id === 'size') return 'КАЛИБР +' + st.projSize;
    if (up.id === 'aura') return 'АУРА ' + st.aura;
    if (up.id === 'berserk') return 'БЕРСЕРК ' + st.berserk;
    if (up.id === 'contract' || up.id === 'overcharge') return 'УРОН x' + st.dmgMul.toFixed(2) + ' / ТЕМП x' + st.frMul.toFixed(2);
    if (up.id === 'phase') return 'ФАЗА ' + st.phase;
    if (up.id === 'dashdmg') return 'ТАРАН ' + st.dashDmg;
    if (up.id === 'tachyon') return 'ПРОБИТИЕ ' + st.pierce;
    if (up.id === 'orb') return 'ДРОНЫ ' + st.orbs;
    if (up.weapon) {
      const e = G.p.weapons.filter(function (w) { return w.id === up.weapon; })[0];
      return e ? 'УРОВЕНЬ СТВОЛА ' + e.lvl : '';
    }
    return '';
  }

  function drawUpGradeCard(up, x, y, w, h, idx) {
    const hov = inside(x, y, w, h);
    const yy = y - (hov ? 6 : 0);
    const rar = VR.RARITY[up.rare] || VR.RARITY.common;

    cut(x, yy, w, h, 6);
    ctx.fillStyle = hov ? 'rgba(15,22,28,0.98)' : 'rgba(10,16,21,0.97)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = hov ? C.acc : C.line;
    ctx.stroke();

    label(rar.label, x + 14, yy + 20, 7, rar.color);
    ctx.strokeStyle = hov ? C.acc : VR.hexA(rar.color, 0.55);
    ctx.strokeRect(x + w - 31, yy + 12, 18, 16);
    num(idx + 1, x + w - 22, yy + 20, 9, hov ? rar.color : C.dim2, 'center');

    head(up.name, x + 14, yy + 42, 18, C.txt);
    artPanel('up', up.id, x + 14, yy + 56, w - 28, 62, rar.color);

    const ls = wrap(up.desc, w - 28, 11, '400');
    lines(ls.slice(0, 2), x + 14, yy + 134, 11, C.dim, 14, 'left', '400');

    const prev = upPreview(up);
    if (prev) {
      label('СЕЙЧАС', x + 14, yy + 166, 6, C.dim2);
      txt(prev, x + 58, yy + 166, 8.5, C.txt);
    }

    rule(x + 14, yy + h - 34, w - 28, C.line2);
    const stk = G.run.upcount[up.id] || 0;
    if (!up.filler && !up.weapon) {
      label('УРОВЕНЬ ' + stk + ' → ' + (stk + 1) + ' / ' + up.max, x + 14, yy + h - 16, 7, C.dim2);
    } else if (up.weapon) {
      label('УРОВЕНЬ ' + (up.lvlNow || 1) + ' → ' + ((up.lvlNow || 1) + 1), x + 14, yy + h - 16, 7, C.dim2);
    }
    label('ВЫБРАТЬ', x + w - 14, yy + h - 16, 7, hov ? C.acc : C.dim2, 'right');

    addHit(x, y, w, h, function () { G.pickOffer(idx); });
  }

  function drawLevelUp() {
    const run = G.run;
    if (!run) return;
    scrim(0.86);
    label('ПРОКАЧКА', 480, 46, 7, C.acc, 'center');
    head('УРОВЕНЬ ' + run.level, 480, 74, 26, C.txt, 'center');
    label('ВЫБЕРИ ОДНУ КАРТУ', 480, 96, 7, C.dim2, 'center');
    rule(330, 114, 300, 'rgba(232,163,61,0.4)');

    const cards = run.offers || [];
    const cw = 252, chh = 208, gap = 24;
    const x0 = 480 - (cards.length * cw + (cards.length - 1) * gap) / 2;
    const el = G.uiT - G.stateT;
    for (let i = 0; i < cards.length; i++) {
      const k = clamp((el - i * 0.06) / 0.22, 0, 1);
      const e2 = 1 - Math.pow(1 - k, 3);
      ctx.globalAlpha = e2;
      drawUpGradeCard(cards[i], x0 + i * (cw + gap), 146 + (1 - e2) * 10, cw, chh, i);
      ctx.globalAlpha = 1;
    }
    label('КЛАВИШИ 1 / 2 / 3', 480, 378, 7, C.dim2, 'center');
  }

  function drawWeaponPick() {
    const run = G.run;
    if (!run) return;
    scrim(0.86);
    label('НОВЫЙ СТВОЛ', 480, 46, 7, C.acc, 'center');
    head('ВЫБЕРИ СТВОЛ', 480, 74, 26, C.txt, 'center');
    label('ДО ТРЁХ СТВОЛОВ СТРЕЛЯЮТ ОДНОВРЕМЕННО', 480, 96, 7, C.dim2, 'center');
    rule(330, 114, 300, 'rgba(232,163,61,0.4)');

    const ids = run.weaponOffers || [];
    const cw = 250, chh = 208, gap = 22;
    const x0 = 480 - (ids.length * cw + (ids.length - 1) * gap) / 2;
    for (let i = 0; i < ids.length; i++) {
      const wp = VR.WEAPONS[ids[i]];
      const el = G.uiT - G.stateT;
      const k = clamp((el - i * 0.06) / 0.22, 0, 1);
      const e2 = 1 - Math.pow(1 - k, 3);
      ctx.globalAlpha = e2;
      const x = x0 + i * (cw + gap), y = 142 + (1 - e2) * 10;
      const hov = inside(x, y, cw, chh);
      const yy = y - (hov ? 2 : 0);
      cut(x, yy, cw, chh, 6);
      ctx.fillStyle = hov ? 'rgba(15,22,28,0.98)' : 'rgba(10,16,21,0.97)';
      ctx.fill();
      ctx.strokeStyle = hov ? C.acc : C.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      label('СТВОЛ', x + 14, yy + 20, 7, VR.hexA(wp.color, 0.9));
      ctx.strokeStyle = hov ? C.acc : VR.hexA(wp.color, 0.55);
      ctx.strokeRect(x + cw - 31, yy + 12, 18, 16);
      num(i + 1, x + cw - 22, yy + 20, 9, hov ? C.acc : C.dim2, 'center');

      head(wp.name, x + 14, yy + 42, 18, C.txt);
      artPanel('weapon', ids[i], x + 14, yy + 56, cw - 28, 56, wp.color);

      const ls = wrap(wp.desc, cw - 28, 10.5, '400');
      lines(ls.slice(0, 2), x + 14, yy + 128, 10.5, C.dim, 13, 'left', '400');

      label('УРОН ' + wp.dmg + (wp.count > 1 ? ' ×' + wp.count : '') + ' / ТЕМП ' + wp.cd.toFixed(2) + ' с',
        x + 14, yy + 154, 7, C.dim2);

      rule(x + 14, yy + 166, cw - 28, C.line2);
      const dps = Math.round((wp.dmg * (wp.count || 1)) / wp.cd);
      label('УРОН/С ' + dps, x + 14, yy + 180, 7, C.dim2);
      label('БОНУС', x + 14, yy + chh - 14, 7, C.dim2);
      txt(wp.perk, x + 62, yy + chh - 14, 9, C.acc);
      label('ВЗЯТЬ', x + cw - 14, yy + chh - 14, 7, hov ? C.acc : C.dim2, 'right');

      addHit(x, y, cw, chh, function () { G.pickWeapon(i); });
      ctx.globalAlpha = 1;
    }
  }

  function drawRelicPick() {
    const run = G.run;
    if (!run) return;
    scrim(0.86);
    label('ТРОФЕЙ БОССА', 480, 46, 7, C.acc, 'center');
    head('ВЫБЕРИ РЕЛИКВИЮ', 480, 74, 26, C.txt, 'center');
    label('ДЕЙСТВУЕТ ДО КОНЦА ЗАБЕГА', 480, 96, 7, C.dim2, 'center');
    rule(330, 114, 300, 'rgba(232,163,61,0.4)');

    const ids = run.relicOffers || [];
    const cw = 250, chh = 208, gap = 22;
    const x0 = 480 - (ids.length * cw + (ids.length - 1) * gap) / 2;
    for (let i = 0; i < ids.length; i++) {
      const rel = VR.RELIC_BY_ID[ids[i]];
      if (!rel) continue;
      const el = G.uiT - G.stateT;
      const k = clamp((el - i * 0.06) / 0.22, 0, 1);
      const e2 = 1 - Math.pow(1 - k, 3);
      ctx.globalAlpha = e2;
      const x = x0 + i * (cw + gap), y = 142 + (1 - e2) * 10;
      const hov = inside(x, y, cw, chh);
      const yy = y - (hov ? 2 : 0);
      cut(x, yy, cw, chh, 6);
      ctx.fillStyle = hov ? 'rgba(15,22,28,0.98)' : 'rgba(10,16,21,0.97)';
      ctx.fill();
      ctx.strokeStyle = hov ? C.acc : C.line;
      ctx.lineWidth = 1;
      ctx.stroke();

      coreIcon(x + 20, yy + 20, 5, VR.hexA(rel.color, 0.9));
      label('РЕЛИКВИЯ', x + 32, yy + 20, 7, C.dim2);
      ctx.strokeStyle = hov ? C.acc : VR.hexA(rel.color, 0.55);
      ctx.strokeRect(x + cw - 31, yy + 12, 18, 16);
      num(i + 1, x + cw - 22, yy + 20, 9, hov ? C.acc : C.dim2, 'center');

      head(rel.name, x + 14, yy + 42, 16, C.txt);
      artPanel('relic', ids[i], x + 14, yy + 56, cw - 28, 56, rel.color);

      const ls = wrap(rel.desc, cw - 28, 11, '400');
      lines(ls.slice(0, 2), x + 14, yy + 128, 11, C.dim, 14, 'left', '400');

      rule(x + 14, yy + 164, cw - 28, C.line2);
      label('ТРОФЕЙ ' + (run.relics.length + 1) + ' / 6', x + 14, yy + 178, 7, C.dim2);
      label('ВЗЯТЬ', x + cw - 14, yy + chh - 14, 7, hov ? C.acc : C.dim2, 'right');

      addHit(x, y, cw, chh, function () { G.pickRelic(i); });
      ctx.globalAlpha = 1;
    }
  }

  /* ================= ПАУЗА ================= */
  function drawPause() {
    const run = G.run, p = G.p;
    if (!run || !p) return;
    scrim(0.9);
    ctx.globalAlpha = clamp((G.uiT - G.stateT) / 0.22, 0, 1);
    label('ПАУЗА', 480, 46, 7, C.acc, 'center');
    head('СИГНАЛ ПРИОСТАНОВЛЕН', 480, 72, 22, C.txt, 'center');
    label('ВОЛНА ' + run.wave + ' / ' + fmtTime(run.time) + ' / ОЧКИ ' + run.score,
      480, 94, 7, C.dim2, 'center');

    panel(120, 112, 720, 300, { fill: 'rgba(7,12,16,0.94)' });

    label('СБОРКА', 142, 132, 7, C.acc);

    const entries = [];
    for (const id in run.upcount) {
      const up = VR.UP_BY_ID[id];
      if (up) entries.push({ name: up.name, n: run.upcount[id], rare: up.rare });
    }
    entries.sort(function (a, b) { return b.n - a.n; });
    if (!entries.length) {
      txt('Пока пусто. Карты выдаются за уровни.', 142, 156, 9.5, C.dim2);
    }
    for (let i = 0; i < entries.length && i < 16; i++) {
      const col = i % 2, row = Math.floor(i / 2);
      const ex = 142 + col * 172, ey = 156 + row * 24;
      const col2 = (VR.RARITY[entries[i].rare] || VR.RARITY.common).color;
      ctx.fillStyle = col2;
      ctx.fillRect(ex, ey - 2, 4, 4);
      txt(entries[i].name, ex + 10, ey, 9.5, C.txt);
      num('x' + entries[i].n, ex + 162, ey, 9, col2, 'right');
    }

    // оружие
    label('СТВОЛЫ', 510, 132, 7, C.acc);
    for (let i = 0; i < p.weapons.length; i++) {
      const e = p.weapons[i], base = VR.WEAPONS[e.id];
      if (!base) continue;
      const ey = 156 + i * 22;
      ctx.fillStyle = VR.hexA(base.color, 0.8);
      ctx.fillRect(510, ey - 2, 4, 4);
      txt(base.name, 520, ey, 9.5, C.txt);
      num('УР ' + e.lvl, 720, ey, 9, e.lvl >= 5 ? C.acc : C.dim2, 'right');
    }

    // реликвии
    label('РЕЛИКВИИ', 510, 226, 7, C.acc);
    if (!run.relics.length) txt('—', 510, 246, 9.5, C.dim2);
    for (let i = 0; i < run.relics.length; i++) {
      const rel = VR.RELIC_BY_ID[run.relics[i]];
      if (!rel) continue;
      const ey = 246 + i * 20;
      coreIcon(516, ey, 4, VR.hexA(rel.color, 0.9));
      txt(rel.name, 528, ey, 9, C.dim);
    }

    const st = p.st;
    rule(142, 374, 676, C.line2);
    label('УРОН x' + st.dmgMul.toFixed(2) + ' / ТЕМП x' + st.frMul.toFixed(2) +
      ' / СКОРОСТЬ x' + st.moveMul.toFixed(2) + ' / КРИТ ' + Math.round(st.crit * 100) + '%',
      142, 392, 7, C.dim2);

    button('ПРОДОЛЖИТЬ', 250, 436, 280, 46, G.resume, { size: 12, color: C.acc });
    button('СДАТЬСЯ', 544, 436, 180, 46, G.abandon, { size: 10, color: C.bad });
    ctx.globalAlpha = 1;
  }

  /* ================= ИТОГИ ================= */
  function drawDead() {
    const run = G.run;
    if (!run) return;
    scrim(0.95);
    const res = run.results || {};

    label('СИГНАЛ ПОТЕРЯН', 32, 26, 8, C.bad);
    head('ЗАБЕГ ЗАВЕРШЁН', 32, 51, 26, C.txt);
    txt('Волна ' + (res.wave || 0) + (res.daily ? ' · забег дня' : '') +
      (res.threat ? ' · угроза ' + res.threat : ''), 32, 70, 10, C.dim);
    rule(32, 84, 896, C.line);
    if (res.newBest) label('НОВЫЙ РЕКОРД ВОЛНЫ', 928, 26, 8, C.acc, 'right');
    else if (res.prevBest) label('РЕКОРД: ВОЛНА ' + res.prevBest, 928, 26, 8, C.dim2, 'right');

    panel(32, 104, 430, 294, { fill: 'rgba(7,12,16,0.94)' });
    label('СТАТИСТИКА', 48, 122, 7, C.acc);
    const rows = [
      ['УБИТО', res.kills || 0],
      ['БОССОВ', res.bosses || 0],
      ['РЕЛИКВИЙ', res.relics || 0],
      ['ВРЕМЯ', fmtTime(res.time || 0)],
      ['УРОВЕНЬ', res.level || 1],
      ['ОЧКИ', res.score || 0]
    ];
    for (let i = 0; i < rows.length; i++) {
      const ry = 150 + i * 38;
      label(rows[i][0], 48, ry, 7.5, C.dim2);
      num(VR.fmt(rows[i][1]), 446, ry, 16, C.txt, 'right');
      if (i < rows.length - 1) rule(48, ry + 18, 398, C.line2);
    }

    panel(486, 104, 442, 294, { fill: 'rgba(7,12,16,0.94)' });
    label('НАГРАДА', 502, 122, 7, C.acc);
    const g2 = res.gained || 0;
    coreIcon(512, 152, 7, C.acc);
    big('+' + VR.fmt(g2), 528, 154, 30, C.acc);
    label('ЯДЕР ПОЛУЧЕНО', 502, 176, 7, C.dim2);
    num('ВСЕГО: ' + VR.fmt(S.cores), 912, 176, 9, C.dim, 'right');
    rule(502, 192, 410, C.line2);

    const p = G.p;
    let yy = 212;
    if (p) {
      label('СБОРКА', 502, yy, 7, C.dim2);
      yy += 18;
      const names = p.weapons.map(function (w) {
        const b = VR.WEAPONS[w.id];
        return b ? b.name + ' УР ' + w.lvl : '';
      }).filter(Boolean).join(' · ');
      const wl = wrap(names || '—', 410, 9.5, '400');
      for (let i = 0; i < wl.length && i < 2; i++) { txt(wl[i], 502, yy, 9.5, C.txt); yy += 14; }
      yy += 6;
      if (run.relics.length) {
        label('РЕЛИКВИИ', 502, yy, 7, C.dim2);
        yy += 18;
        const rn = run.relics.map(function (id) {
          const r = VR.RELIC_BY_ID[id];
          return r ? r.name : '';
        }).filter(Boolean).join(' · ');
        const rl = wrap(rn, 410, 9.5, '400');
        for (let i = 0; i < rl.length && i < 2; i++) { txt(rl[i], 502, yy, 9.5, C.dim); yy += 14; }
      }
    }

    const last = (VR.VOICE[S.selC] && VR.VOICE[S.selC].death) || '';
    if (last) {
      yy = 358;
      txt('«' + last + '»', 502, yy, 10, C.dim);
      label((VR.CHARS[S.selC] ? VR.CHARS[S.selC].name : 'ПИЛОТ'), 912, yy + 16, 6.5, C.dim2, 'right');
    }

    button('ЕЩЁ РАЗ', 32, 422, 236, 46, G.retry, { size: 12, color: C.acc });
    button('АНГАР', 280, 422, 196, 46, G.openLoadout, { size: 10 });
    button('В МЕНЮ', 488, 422, 196, 46, G.toMenu, { size: 10, dim: true });

    label('ENTER — ЕЩЁ РАЗ / ЯДРА ТРАТЯТСЯ В ЛАБОРАТОРИИ', 480, 492, 7, C.dim2, 'center');
  }

  /* ================= ТОСТЫ ================= */
  function drawToasts() {
    for (let i = 0; i < G.toasts.length && i < 2; i++) {
      const t = G.toasts[i];
      const a = clamp(Math.min(1, t.t * 2) * Math.min(1, (1 - t.t / t.max) * 8 + 0.1), 0, 1);
      const y = 462 + i * 22;
      ctx.globalAlpha = a;
      ctx.font = '400 9.5px ' + F;
      const w = Math.max(240, ctx.measureText(t.text).width);
      cut(936 - w - 20, y - 10, w + 16, 20, 3);
      ctx.fillStyle = 'rgba(7,12,16,0.94)';
      ctx.fill();
      ctx.strokeStyle = VR.hexA(t.color, 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
      txt(t.text, 936 - 12, y, 9.5, t.color, 'right');
      ctx.globalAlpha = 1;
    }
  }

  /* ================= КАРТОЧКА БОССА ================= */
  function drawBossIntro() {
    const run = G.run;
    if (!run || !(run.introT > 0)) return;
    const t = run.introT;
    const k = 1 - t / 1.7;
    const bars = 58 * Math.min(1, k * 3.5);
    ctx.fillStyle = 'rgba(4,6,9,0.96)';
    ctx.fillRect(0, 0, W, bars);
    ctx.fillRect(0, H - bars, W, bars);
    ctx.fillStyle = 'rgba(4,6,9,0.58)';
    ctx.fillRect(0, bars, W, H - bars * 2);

    const a = clamp(Math.min(1, (k - 0.06) * 5), 0, 1) * clamp(t * 2.5, 0, 1);
    ctx.globalAlpha = a;
    label(run.introAct || 'УГРОЗА БЕЗДНЫ', 480, 112, 7.5, C.acc, 'center');
    head(run.introName || '', 480, 150, 38, C.txt, 'center');
    rule(360, 176, 240, 'rgba(232,163,61,0.5)');
    if (run.introRole) label(run.introRole, 480, 194, 7, C.dim2, 'center');

    // уголки
    ctx.strokeStyle = 'rgba(232,163,61,0.5)';
    ctx.lineWidth = 1;
    const bx = 300, by = 98, bw = 360, bh = 112, c = 10;
    ctx.beginPath();
    ctx.moveTo(bx, by + c); ctx.lineTo(bx, by); ctx.lineTo(bx + c, by);
    ctx.moveTo(bx + bw - c, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + c);
    ctx.moveTo(bx, by + bh - c); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + c, by + bh);
    ctx.moveTo(bx + bw - c, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - c);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ================= КИНЕМАТОГРАФИЯ ================= */
  function drawIntro() {
    const beats = G.INTRO || [];
    const i = Math.min(G.introBeat, beats.length - 1);
    const b = beats[i] || { word: '', color: '#fff', text: '' };
    const bars = 62;
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, W, bars);
    ctx.fillRect(0, H - bars, W, bars);
    ctx.fillStyle = 'rgba(4,6,10,0.55)';
    ctx.fillRect(0, bars, W, H - bars * 2);

    ctx.globalAlpha = 0.045;
    big('0' + (i + 1), 900, 160, 160, C.txt, 'right');
    ctx.globalAlpha = 1;

    label('ВСТУПЛЕНИЕ / 0' + (i + 1), 96, 84, 7, C.acc);
    head(b.word, 96, 124, 52, C.txt);
    rule(96, 150, 220, 'rgba(232,163,61,0.5)');

    const shown = b.text.slice(0, Math.floor(G.introT * 30));
    const rows = shown.split('\n');
    for (let k = 0; k < rows.length; k++) {
      txt(rows[k], 96, 202 + k * 28, 14.5, C.txt);
    }

    for (let k = 0; k < beats.length; k++) {
      ctx.fillStyle = k === i ? C.acc : 'rgba(58,74,86,0.8)';
      ctx.fillRect(96 + k * 22, 330, 14, 2);
    }

    ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(G.t * 2.2));
    label('КЛИК / ENTER — ДАЛЬШЕ · ESC — ПРОПУСТИТЬ', 924, 488, 7, C.dim2, 'right');
    ctx.globalAlpha = 1;

    addHit(0, 0, W, H, function () { G.advanceIntro(); });
  }

  /* ================= СЮЖЕТНАЯ ВСТАВКА ================= */
  function drawStory() {
    const run = G.run;
    if (!run || !run.story) return;
    const s = run.story;
    scrim(0.94);
    const a = clamp(s.t * 2.2, 0, 1);
    ctx.globalAlpha = a;

    label(s.act, 96, 84, 7.5, C.acc);
    head(s.title, 96, 122, 34, C.txt);
    rule(96, 146, 220, 'rgba(232,163,61,0.5)');
    label('ГОЛОС / ' + s.who, 96, 168, 7, C.dim2);

    // правая колонка записи
    rule(812, 204, 112, C.line);
    label('ЗАПИСЬ', 836, 220, 7, C.dim2);
    big(String(s.wave).padStart(2, '0'), 836, 246, 36, C.txt);
    label('ВОЛНА ' + s.wave, 836, 270, 7, C.acc);

    const full = s.full || s.t * 55 >= s.text.length;
    const shown = full ? s.text : s.text.slice(0, Math.floor(s.t * 55));
    const rows = shown.split('\n');
    for (let i = 0; i < rows.length; i++) {
      txt(rows[i], 96, 210 + i * 27, 13.5, C.txt);
    }

    const readK = clamp(s.t * 55 / Math.max(1, s.text.length), 0, 1);
    ctx.fillStyle = 'rgba(58,74,86,0.55)';
    ctx.fillRect(96, 466, 768, 1);
    ctx.fillStyle = C.acc;
    ctx.fillRect(96, 466, 768 * readK, 1);

    addHit(0, 0, W, H, G.storyNext);
    button(full ? 'ДАЛЬШЕ' : 'ПОКАЗАТЬ', 764, 478, 100, 30, G.storyNext, { size: 8 });
    ctx.globalAlpha = 1;
  }

  function drawEnding() {
    const run = G.run;
    scrim(0.97);
    const a = clamp((G.endingT || 0) * 1.4, 0, 1);
    ctx.globalAlpha = a;

    const stage = G.endingStage || 'done';

    if (stage === 'choice') {
      label('ФИНАЛ / ВОЛНА 30', 480, 58, 7, C.acc, 'center');
      head('РЕШЕНИЕ', 480, 88, 32, C.txt, 'center');
      txt('Ядро перед тобой. Ирис ждёт — и не подскажет.', 480, 114, 10.5, C.dim, 'center');
      rule(330, 132, 300, 'rgba(232,163,61,0.4)');

      const opts = [
        {
          x: 96, tag: 'ВАРИАНТ A', title: 'ЗАКРЫТЬ РАЗЛОМ', kind: 'closed',
          body: 'Ядро схлопнется. Рои осыпятся. Ковчег-9 восстановит канал с Землёй.',
          reward: '+150 ЯДЕР'
        },
        {
          x: 492, tag: 'ВАРИАНТ B', title: 'ОСТАВИТЬ КАНАЛ', kind: 'open',
          body: 'Сигнал уйдёт дальше. Ковчег-9 перестанет быть один — но не узнает, кто ответит.',
          reward: '+220 ЯДЕР'
        }
      ];
      for (let i = 0; i < opts.length; i++) {
        const o = opts[i];
        panel(o.x, 150, 372, 214, { fill: 'rgba(8,13,18,0.94)' });
        label(o.tag, o.x + 18, 170, 7, C.acc);
        head(o.title, o.x + 18, 196, 20, C.txt);
        const body = wrap(o.body, 336, 10.5, '400');
        lines(body, o.x + 18, 226, 10.5, C.dim, 15, 'left', '400');
        label(o.reward, o.x + 18, 316, 8, C.acc);
        button('ВЫБРАТЬ', o.x + 18, 328, 336, 28,
          (function (kind) { return function () { G.chooseEnding(kind); }; })(o.kind),
          { size: 8.5 });
      }

      label('ВЫБОР СОХРАНИТСЯ В ПРОФИЛЕ / 1 И 2 — БЫСТРЫЙ ВЫБОР', 480, 392, 7, C.dim2, 'center');
      label('ENTER — ПОСЛЕ ВЫБОРА', 480, 410, 7, C.dim2, 'center');
      ctx.globalAlpha = 1;
      return;
    }

    const data = (run && VR.ENDING[run.ending]) || VR.ENDING.closed;
    label('ФИНАЛ', 480, 64, 7, C.acc, 'center');
    head(data.title, 480, 96, 32, C.txt, 'center');
    label(data.sub, 480, 122, 7, C.dim2, 'center');
    label('+' + (G.endingReward || data.reward) + ' ЯДЕР', 480, 140, 8, C.acc, 'center');

    const body = data.body.split('\n');
    for (let i = 0; i < body.length; i++) {
      txt(body[i], 480, 170 + i * 20, 11.5, C.dim, 'center');
    }

    rule(330, 218, 300, C.line);
    if (run) {
      const rows = [
        ['УБИТО', run.kills],
        ['БОССОВ', run.bosses],
        ['ВРЕМЯ', fmtTime(run.time)],
        ['ОЧКИ', run.score]
      ];
      for (let i = 0; i < rows.length; i++) {
        const cx = 180 + i * 200;
        label(rows[i][0], cx, 236, 7, C.dim2, 'center');
        num(VR.fmt(rows[i][1]), cx, 254, 13, C.txt, 'center');
      }
    }

    const vset = VR.VOICE[S.selC] || {};
    const line = (run && run.ending === 'open' ? vset.winOpen : vset.win) || '';
    if (line) {
      txt('«' + line + '»', 480, 306, 10.5, C.dim, 'center');
      label((VR.CHARS[S.selC] ? VR.CHARS[S.selC].name : 'ПИЛОТ'), 480, 324, 7, C.dim2, 'center');
    }

    button('БЕСКОНЕЧНЫЙ РЕЖИМ', 260, 356, 280, 44, G.continueEndless, { size: 10 });
    button('В МЕНЮ', 556, 356, 144, 44, G.toMenu, { size: 9, dim: true });
    label('ENTER — БЕСКОНЕЧНЫЙ РЕЖИМ', 480, 414, 7, C.dim2, 'center');
    ctx.globalAlpha = 1;
  }

  /* ================= ДИСПЕТЧЕР ================= */
  G.drawUI = function (c) {
    ctx = c;
    G.hits.length = 0;

    switch (G.state) {
      case 'menu': drawMenu(); break;
      case 'loadout': drawLoadout(); break;
      case 'lab': drawLab(); break;
      case 'ach': drawAch(); break;
      case 'help': drawHelp(); break;
      case 'settings': drawSettings(); break;
      case 'codex': drawCodex(); break;
      case 'intro': drawIntro(); break;
      case 'ending': drawEnding(); break;
      case 'play':
        if (G.run && G.run.phase === 'story') { drawHUD(); drawStory(); }
        else if (G.run && G.run.introT > 0) { drawBossIntro(); }
        else { drawHUD(); drawBanner(); }
        break;
      case 'levelup': drawLevelUp(); break;
      case 'weapon': drawWeaponPick(); break;
      case 'relic': drawRelicPick(); break;
      case 'pause': drawPause(); break;
      case 'dead':
        if (G.deadT <= 0) drawDead();
        break;
      default: drawMenu();
    }

    if (G.state === 'play' && G.run && G.run.phase !== 'story' && !(G.run.introT > 0)) drawToasts();
    if (G.state === 'play' && G.run) {
      if (G.run.phase !== 'story' && !(G.run.introT > 0)) drawCrosshair();
    }

    if (G.fade > 0) {
      ctx.fillStyle = 'rgba(4,6,9,' + Math.min(1, G.fade) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  };

  G.uiClick = function (x, y) {
    for (let i = G.hits.length - 1; i >= 0; i--) {
      const b = G.hits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.fn) b.fn();
        return;
      }
    }
  };
})();
