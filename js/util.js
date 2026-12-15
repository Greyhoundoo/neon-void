/* ===================================================================
   НЕОН БЕЗДНА — утилиты: математика, глоу, пиксельный шрифт,
   звуковой синтезатор, сохранение.
   =================================================================== */
(function () {
  'use strict';
  const VR = (window.VR = {});

  VR.W = 480;
  VR.H = 270;

  /* ---------- математика ---------- */
  VR.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  VR.lerp = function (a, b, t) { return a + (b - a) * t; };
  VR.rnd = function (a, b) { return a + Math.random() * (b - a); };
  VR.ri = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  VR.pick = function (a) { return a[(Math.random() * a.length) | 0]; };
  VR.dist2 = function (ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  VR.dist = function (ax, ay, bx, by) { return Math.sqrt(VR.dist2(ax, ay, bx, by)); };
  VR.angTo = function (ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); };
  VR.smooth = function (dt, speed) { return 1 - Math.exp(-dt * speed); };

  VR.fmt = function (n) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n);
    n = Math.round(n);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  /* ---------- цвет ---------- */
  VR.hexA = function (hex, a) {
    let h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    let r, g, b;
    if (h.length === 3) {
      r = parseInt(h[0] + h[0], 16);
      g = parseInt(h[1] + h[1], 16);
      b = parseInt(h[2] + h[2], 16);
    } else {
      r = parseInt(h.slice(0, 2), 16);
      g = parseInt(h.slice(2, 4), 16);
      b = parseInt(h.slice(4, 6), 16);
    }
    if (isNaN(r)) r = g = b = 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  };

  /* ---------- спрайты свечения (кэш) ---------- */
  const glowCache = new Map();
  VR.glowSprite = function (color) {
    let c = glowCache.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, VR.hexA(color, 0.9));
    grd.addColorStop(0.3, VR.hexA(color, 0.35));
    grd.addColorStop(0.65, VR.hexA(color, 0.09));
    grd.addColorStop(1, VR.hexA(color, 0));
    x.fillStyle = grd;
    x.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
    return c;
  };
  VR.glow = function (ctx, x, y, size, color, alpha) {
    const s = VR.glowSprite(color);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(s, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    ctx.globalAlpha = 1;
  };

  /* ---------- пиксельный шрифт 3x5 ---------- */
  const PIX = {
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'],
    '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
    '-': ['000', '000', '111', '000', '000'],
    '+': ['000', '010', '111', '010', '000'],
    '!': ['010', '010', '010', '000', '010'],
    '.': ['000', '000', '000', '000', '010'],
    '/': ['001', '001', '010', '100', '100'],
    'x': ['000', '101', '010', '101', '000'],
    ' ': ['000', '000', '000', '000', '000']
  };
  VR.pixText = function (ctx, str, x, y, s, color, align) {
    str = String(str);
    const w = str.length * 4 * s - s;
    let cx = x;
    if (align === 'center') cx = x - Math.round(w / 2);
    else if (align === 'right') cx = x - w;
    ctx.fillStyle = color;
    for (let i = 0; i < str.length; i++) {
      const glyph = PIX[str[i]];
      if (glyph) {
        for (let r = 0; r < 5; r++) {
          const row = glyph[r];
          for (let c = 0; c < 3; c++) {
            if (row[c] === '1') {
              ctx.fillRect(Math.round(cx + c * s), Math.round(y + r * s), s, s);
            }
          }
        }
      }
      cx += 4 * s;
    }
    return w;
  };

  /* ---------- сохранение ---------- */
  const KEY = 'neonvoid_save_v1';
  VR.saveDef = function () {
    return {
      ver: 3,
      cores: 0,
      meta: {},
      weapons: ['blaster'],
      chars: ['vega'],
      selW: 'blaster',
      selC: 'vega',
      threat: 0,
      ach: {},
      story: {},
      codex: { w: {}, e: {}, b: {}, r: {} },
      settings: { music: 70, sfx: 80, shake: 100, flash: 1, dmgNums: 1, crt: 1, autofire: 0 },
      seenIntro: false,
      stats: { runs: 0, bestWave: 0, kills: 0, bosses: 0, bestScore: 0, time: 0, maxCombo: 0, maxRelics: 0, totalRelics: 0, won: 0, closed: 0, opened: 0 },
      sound: true
    };
  };
  VR.loadSave = function () {
    const def = VR.saveDef();
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) return def;
    let d;
    try { d = JSON.parse(raw); } catch (e) { return def; }
    if (!d || typeof d !== 'object') return def;
    const s = Object.assign(def, d);
    s.meta = Object.assign({}, d.meta || {});
    s.ach = Object.assign({}, d.ach || {});
    s.story = Object.assign({}, d.story || {});
    s.codex = Object.assign({ w: {}, e: {}, b: {}, r: {} }, d.codex || {});
    s.settings = Object.assign(VR.saveDef().settings, d.settings || {});
    s.stats = Object.assign(VR.saveDef().stats, d.stats || {});
    s.seenIntro = !!d.seenIntro;
    if (typeof s.threat !== 'number' || !isFinite(s.threat)) s.threat = 0;
    s.threat = Math.max(0, Math.min(5, s.threat));
    s.weapons = Array.isArray(d.weapons) && d.weapons.length ? d.weapons : ['blaster'];
    s.chars = Array.isArray(d.chars) && d.chars.length ? d.chars : ['vega'];
    if (s.weapons.indexOf(s.selW) < 0) s.selW = s.weapons[0];
    if (s.chars.indexOf(s.selC) < 0) s.selC = s.chars[0];
    if (typeof s.cores !== 'number' || !isFinite(s.cores)) s.cores = 0;
    if (typeof s.sound !== 'boolean') s.sound = true;
    return s;
  };
  VR.writeSave = function (s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* file:// без хранилища */ }
  };
})();
