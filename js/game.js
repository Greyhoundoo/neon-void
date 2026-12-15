/* ===================================================================
   НЕОН БЕЗДНА — ядро: состояние, ввод, игрок, волны, враги,
   боссы, столкновения, прокачка, реликвии, достижения, сохранение.
   =================================================================== */
(function () {
  'use strict';
  const VR = window.VR;
  const W = VR.W, H = VR.H;
  const WALL = 7;
  const B = { x0: WALL + 3, y0: WALL + 3, x1: W - WALL - 3, y1: H - WALL - 3 };

  /* ---------------- холсты и масштаб ---------------- */
  const gc = document.getElementById('game');
  const g = gc.getContext('2d', { alpha: false });
  const uc = document.getElementById('ui');
  const u = uc.getContext('2d');
  g.imageSmoothingEnabled = false;

  const STAGE_W = 960, STAGE_H = 540;
  // игровое поле внутри сцены: HUD живёт в полях вокруг, а не поверх боя
  const VIEW = { x: 131, y: 52, w: 697, h: 392 };

  let GS = 1, GX0 = 0, GY0 = 0;
  let SS = 1, SX = 0, SY = 0, UX0 = 0, UY0 = 0, UIK = 1, DPR = 1;
  let canvasFull = null;

  function applyCanvasMode(full) {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (full) {
      gc.style.left = Math.round(SX) + 'px';
      gc.style.top = Math.round(SY) + 'px';
      gc.style.width = Math.round(STAGE_W * SS) + 'px';
      gc.style.height = Math.round(STAGE_H * SS) + 'px';
    } else {
      const gw = Math.round(VIEW.w * SS), gh = Math.round(VIEW.h * SS);
      gc.style.left = GX0 + 'px';
      gc.style.top = GY0 + 'px';
      gc.style.width = gw + 'px';
      gc.style.height = gh + 'px';
    }
  }

  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    SS = Math.min(vw / STAGE_W, vh / STAGE_H);
    SX = (vw - STAGE_W * SS) / 2;
    SY = (vh - STAGE_H * SS) / 2;

    const gw = Math.round(VIEW.w * SS), gh = Math.round(VIEW.h * SS);
    GX0 = Math.round(SX + VIEW.x * SS);
    GY0 = Math.round(SY + VIEW.y * SS);
    GS = gw / W;

    if (canvasFull === null) canvasFull = true;
    applyCanvasMode(canvasFull);

    UX0 = SX;
    UY0 = SY;
    uc.style.width = vw + 'px';
    uc.style.height = vh + 'px';
    uc.width = Math.max(1, Math.round(vw * DPR));
    uc.height = Math.max(1, Math.round(vh * DPR));
    UIK = SS * DPR;
    G.view = { x: VIEW.x, y: VIEW.y, w: VIEW.w, h: VIEW.h };
  }
  window.addEventListener('resize', layout);

  /* ---------------- сохранение ---------------- */
  const S = VR.loadSave();
  VR.Audio.on = S.sound !== false;

  /* ---------------- глобальное состояние ---------------- */
  const G = (window.G = {
    state: 'menu',
    run: null,
    p: null,
    save: S,
    hits: [],
    toasts: [],
    mx: 480,
    my: 270,
    dt: 0,
    t: 0,
    shakeX: 0,
    shakeY: 0,
    dailyMode: false,
    cam: { zoom: 1, fx: W / 2, fy: H / 2, tz: 1, tx: W / 2, ty: H / 2 },
    fade: 0,
    deadT: 0,
    endingT: 0,
    introBeat: 0,
    introT: 0,
    uiT: 0,
    stateT: 0,
    codexTab: 'w',
    version: '3.2'
  });

  const keys = Object.create(null);
  const DEV_SEQ = ['KeyN', 'KeyE', 'KeyO', 'KeyN', 'KeyC', 'KeyO', 'KeyR', 'KeyE'];
  const devBuf = [];
  const mouse = {
    x: W / 2, y: H / 2 - 40,
    sx: W / 2, sy: H / 2 - 40,
    down: false
  };
  let eid = 0;

  /* ---------------- настройки ---------------- */
  function applySettings() {
    if (!S.settings) S.settings = { music: 70, sfx: 80, shake: 100, flash: 1, dmgNums: 1, crt: 1, autofire: 0 };
    const st = S.settings;
    VR.Audio.setVolumes((st.music === undefined ? 70 : st.music) / 100, (st.sfx === undefined ? 80 : st.sfx) / 100);
    const crt = document.getElementById('crt');
    if (crt) crt.style.display = st.crt ? '' : 'none';
  }
  applySettings();

  if (!S.seenIntro) {
    G.state = 'intro';
    G.introBeat = 0;
    G.introT = 0;
  }

  function markCodex(kind, id) {
    if (!S.codex) S.codex = { w: {}, e: {}, b: {}, r: {} };
    if (!S.codex[kind]) S.codex[kind] = {};
    if (!S.codex[kind][id]) {
      S.codex[kind][id] = true;
      VR.writeSave(S);
    }
  }

  /* ---------------- координаты ---------------- */
  function toGame(cx, cy) { return { x: (cx - GX0) / GS, y: (cy - GY0) / GS }; }
  function toUI(cx, cy) { return { x: (cx - UX0) / SS, y: (cy - UY0) / SS }; }

  /* ---------------- ввод ---------------- */
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  window.addEventListener('keydown', function (e) {
    VR.Audio.init(); VR.Audio.resume();
    if (e.code === 'Space' || e.code === 'Tab' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    if (e.repeat) return;
    if (!e.ctrlKey && !e.altKey && !e.metaKey && e.code.indexOf('Key') === 0) {
      devBuf.push(e.code);
      if (devBuf.length > DEV_SEQ.length) devBuf.shift();
      if (devBuf.length === DEV_SEQ.length && devBuf.join(',') === DEV_SEQ.join(',')) {
        devBuf.length = 0;
        devUnlockAll();
      }
    } else if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      devBuf.length = 0;
    }
    keys[e.code] = true;
    onKey(e.code);
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  window.addEventListener('mousemove', function (e) {
    const gm = toGame(e.clientX, e.clientY);
    mouse.sx = VR.clamp(gm.x, 0, W); mouse.sy = VR.clamp(gm.y, 0, H);
    const cam = G.cam || { fx: W / 2, fy: H / 2, zoom: 1 };
    const z = Math.max(0.01, cam.zoom || 1);
    mouse.x = cam.fx + (gm.x - W / 2) / z;
    mouse.y = cam.fy + (gm.y - H / 2) / z;
    const um = toUI(e.clientX, e.clientY);
    G.mx = um.x; G.my = um.y;
  });

  window.addEventListener('mousedown', function (e) {
    VR.Audio.init(); VR.Audio.resume();
    if (e.button === 0) {
      mouse.down = true;
      if (G.state !== 'play' && G.pickPress) G.pickPress(G.mx, G.my);
    }
  });

  window.addEventListener('mouseup', function (e) {
    if (e.button !== 0) return;
    const wasDown = mouse.down;
    mouse.down = false;
    if (G.state === 'intro') { advanceIntro(); return; }
    if (G.state === 'play' && G.run && G.run.phase === 'story') {
      storyNext();
      return;
    }
    if (G.state !== 'play') {
      if (G.uiClick) G.uiClick(G.mx, G.my);
    } else if (wasDown && G.uiClickPlay) {
      G.uiClickPlay(G.mx, G.my);
    }
  });

  window.addEventListener('blur', function () {
    mouse.down = false;
    for (const k in keys) keys[k] = false;
    if (G.state === 'play') { G.state = 'pause'; VR.Music.duck(true); }
  });

  window.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget) mouse.down = false;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && G.state === 'play') {
      G.state = 'pause';
      mouse.down = false;
      VR.Music.duck(true);
    }
  });

  function onKey(code) {
    const st = G.state;
    if (st === 'intro') {
      if (code === 'Escape') { finishIntro(); return; }
      if (code === 'Enter' || code === 'Space') { advanceIntro(); return; }
    }
    if (st === 'ending' && code === 'Enter' && G.endingStage === 'done') { continueEndless(); return; }
    if (st === 'ending' && G.endingStage === 'choice') {
      if (code === 'Digit1') { chooseEnding('closed'); return; }
      if (code === 'Digit2') { chooseEnding('open'); return; }
    }
    if (st === 'play' && G.run && G.run.phase === 'story' &&
      (code === 'Space' || code === 'Enter' || code === 'Escape')) {
      storyNext(); return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (st === 'play') { G.state = 'pause'; mouse.down = false; VR.Music.duck(true); VR.Audio.uiClick(); }
      else if (st === 'pause') { resumeRun(); }
      else if (st === 'loadout' || st === 'lab' || st === 'help' || st === 'ach' ||
        st === 'settings' || st === 'codex') {
        G.state = 'menu'; VR.Audio.uiClick();
      }
      return;
    }
    if (code === 'Space' && st === 'play') tryDash();
    if (st === 'levelup' && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
      pickOffer(parseInt(code.slice(5), 10) - 1);
    }
    if (st === 'weapon' && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
      pickWeapon(parseInt(code.slice(5), 10) - 1);
    }
    if (st === 'relic' && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
      pickRelic(parseInt(code.slice(5), 10) - 1);
    }
    if (code === 'Enter') {
      if (st === 'menu') { G.state = 'loadout'; VR.Audio.uiClick(); }
      else if (st === 'loadout') startRun(false);
      else if (st === 'dead') startRun();
    }
    if (code === 'KeyM') toggleSound();
  }

  /* ================= СТАТЫ ================= */
  function baseStats() {
    const st = {
      dmgMul: 1, frMul: 1, hpBonus: 0, hpMul: 1, moveMul: 1, projSpdMul: 1,
      magnet: 30, xpMul: 1, dashCdMul: 1, dashMax: 1, armor: 0, pierce: 0,
      crit: 0.03, critMul: 2.0, extra: 0, explodeR: 0, ricochet: 0, freeze: 0,
      leech: 0, regen: 0, thorns: 0, chain: 0, shards: 0, orbs: 0, aura: 0,
      berserk: 0, phase: 0, shield: 0, coreMul: 1, rareBias: 0,
      projSize: 0, killHeal: 0, dashDmg: 0, startSlots: 0, shieldBreak: 0
    };
    const m = S.meta || {};
    for (let i = 0; i < VR.META.length; i++) {
      const meta = VR.META[i];
      const lv = m[meta.id] || 0;
      for (let k = 0; k < lv; k++) meta.apply(st);
    }
    const ch = VR.CHARS[S.selC] || VR.CHARS.vega;
    if (ch && ch.mod) ch.mod(st);
    const run = G.run;
    if (run) {
      for (const id in run.upcount) {
        const up = VR.UP_BY_ID[id];
        if (!up) continue;
        const n = run.upcount[id];
        for (let i = 0; i < n; i++) up.apply(st);
      }
      if (run.relics) {
        for (let i = 0; i < run.relics.length; i++) {
          const rel = VR.RELIC_BY_ID[run.relics[i]];
          if (rel) rel.apply(st);
        }
      }
      if (run.mod) {
        st.dmgMul *= run.mod.pdmg || 1;
        st.moveMul *= run.mod.pmove || 1;
      }
    }
    return st;
  }

  function recalcPlayer() {
    const p = G.p;
    if (!p) return;
    const st = baseStats();
    p.st = st;
    const oldMax = p.maxHp || 100;
    p.maxHp = Math.max(25, Math.round((100 + st.hpBonus) * st.hpMul));
    const delta = p.maxHp - oldMax;
    p.hp = VR.clamp(p.hp + Math.max(0, delta), 0, p.maxHp);
    p.dashMax = Math.max(1, st.dashMax);
    p.dashCharge = Math.min(p.dashCharge === undefined ? p.dashMax : p.dashCharge, p.dashMax);
    const sh = st.shield;
    if (p.shieldMax !== sh) {
      p.shield = Math.max(0, (p.shield || 0) + (sh - (p.shieldMax || 0)));
      p.shieldMax = sh;
    }
  }

  function dmgMulNow() {
    const p = G.p, st = p.st;
    let m = st.dmgMul;
    if (st.berserk > 0 && p.hp < p.maxHp * 0.5) m *= 1 + 0.2 * st.berserk;
    return m;
  }

  function updateCam(dt) {
    const cam = G.cam, p = G.p, run = G.run;
    let tx = p ? p.x : W / 2, ty = p ? p.y : H / 2, tz = 1;
    if (run && run.introT > 0 && run.introBoss) {
      tx = run.introBoss.x; ty = run.introBoss.y; tz = 1.22;
    } else if (G.state === 'dead') {
      tz = 1.3;
      if (p) { tx = p.x; ty = p.y; }
    } else if (G.state === 'levelup' || G.state === 'weapon' || G.state === 'relic') {
      tz = 1.04;
      if (p) { tx = p.x; ty = p.y; }
    }
    cam.tz = tz; cam.tx = tx; cam.ty = ty;
    cam.zoom += (cam.tz - cam.zoom) * VR.smooth(dt, 4.5);

    const z = cam.zoom;
    if (z < 1.008) {
      // обычный масштаб: арена 1:1, камера не ездит за игроком
      cam.fx = W / 2;
      cam.fy = H / 2;
    } else {
      // при зуме держим кадр внутри арены, чтобы за краем не было пустоты
      const hw = W / (2 * z);
      const hh = H / (2 * z);
      const k = VR.smooth(dt, 6);
      cam.fx += (VR.clamp(tx, hw, W - hw) - cam.fx) * k;
      cam.fy += (VR.clamp(ty, hh, H - hh) - cam.fy) * k;
    }
  }

  /* ================= ЗАПУСК ================= */
  /* ================= КИНЕМАТИКА И РАДИО ================= */
  const INTRO_BEATS = [
    { word: 'РАЗЛОМ', color: '#ff4fa3', text: 'Тридцать лет назад «Кольцо» запустило проект «Маяк».\nСигнал ушёл в пустоту. Пустота ответила.' },
    { word: 'ПИЛОТ', color: '#54e6ff', text: 'Ковчег-9 — последняя станция, которая держит связь.\nДиспетчер Ирис Вейн ведёт тебя по каналу.' },
    { word: 'СПУСК', color: '#ffcf5c', text: 'Сектора уходят в разлом один за другим.\nДойди до ядра и реши, что с ним делать.' }
  ];
  G.INTRO = INTRO_BEATS;

  function advanceIntro() {
    if (G.state !== 'intro') return;
    const beat = INTRO_BEATS[G.introBeat];
    if (!beat) { finishIntro(); return; }
    const chars = beat.text.length;
    if (G.introT * 30 < chars) { G.introT = chars / 30 + 0.05; return; }
    G.introBeat++;
    G.introT = 0;
    if (G.introBeat >= INTRO_BEATS.length) finishIntro();
    else VR.Audio.uiClick();
  }

  function finishIntro() {
    S.seenIntro = true;
    VR.writeSave(S);
    G.state = 'menu';
    G.introBeat = 0;
    G.introT = 0;
    VR.Music.setTrack('menu');
    VR.Audio.uiClick();
  }

  function openFinale() {
    const run = G.run;
    if (!run || run.finished) return;
    run.finished = true;
    G.state = 'ending';
    G.endingStage = 'choice';
    G.endingT = 0;
    G.endingReward = 0;
    mouse.down = false;
    document.body.className = 'ui';
    VR.Music.setTrack('ending');
    VR.Music.duck(false);
    VR.Audio.levelup();
  }

  function chooseEnding(kind) {
    const run = G.run;
    if (!run || !run.finished || G.endingStage !== 'choice') return;
    const data = VR.ENDING[kind] || VR.ENDING.closed;
    run.ending = kind;
    S.cores += data.reward;
    S.stats.won = (S.stats.won || 0) + 1;
    if (kind === 'open') S.stats.opened = (S.stats.opened || 0) + 1;
    else S.stats.closed = (S.stats.closed || 0) + 1;
    S.stats.bestWave = Math.max(S.stats.bestWave || 0, run.wave);
    S.stats.kills = (S.stats.kills || 0) + Math.max(0, run.kills - (run.statsCommittedKills || 0));
    S.stats.bosses = (S.stats.bosses || 0) + Math.max(0, run.bosses - (run.statsCommittedBosses || 0));
    S.stats.bestScore = Math.max(S.stats.bestScore || 0, run.score);
    S.stats.time = (S.stats.time || 0) + Math.max(0, run.time - (run.statsCommittedTime || 0));
    run.statsCommittedKills = run.kills;
    run.statsCommittedBosses = run.bosses;
    run.statsCommittedTime = run.time;
    VR.writeSave(S);
    G.endingStage = 'done';
    G.endingReward = data.reward;
    VR.Audio.levelup();
    checkAch();
  }

  function continueEndless() {
    if (G.state !== 'ending' || !G.run || G.endingStage !== 'done') return;
    G.run.finished = false;
    G.state = 'play';
    G.endingT = 0;
    document.body.className = 'playing';
    VR.Music.setTrack('battle');
    VR.Music.duck(false);
    mouse.down = false;
    startWave(G.run.wave + 1);
  }

  function storyNext() {
    const run = G.run;
    if (!run || !run.story) return;
    if (!run.story.full && run.story.t * 55 < run.story.text.length) {
      run.story.full = true;
      VR.Audio.uiClick();
      return;
    }
    dismissStory();
  }

  function dismissStory() {
    const run = G.run;
    if (!run || run.phase !== 'story' || !run.story) return;
    const n = run.story.wave;
    if (!S.story) S.story = {};
    S.story[n] = true;
    VR.writeSave(S);
    run.story = null;
    run.phase = 'wave';
    G.fade = 0.55;
    VR.Audio.uiClick();
    startWave(n);
  }

  function voice(key) {
    const set = VR.VOICE[S.selC] || VR.VOICE.vega;
    return set[key] || '';
  }

  function bark(text) {
    const run = G.run;
    if (!run) return;
    if (!run.barks) run.barks = [];
    for (let i = 0; i < run.barks.length; i++) if (run.barks[i].text === text) return;
    run.barks.push({ text: text, t: 7, max: 7 });
    if (run.barks.length > 2) run.barks.shift();
    VR.Audio.tone(1250, 0.04, 'square', 0.02, 1600);
  }

  function startRun(daily) {
    G.dailyMode = !!daily;
    const mod = daily ? VR.DAILY[VR.dailyIndex()] : null;
    S.stats.runs = (S.stats.runs || 0) + 1;
    VR.writeSave(S);

    G.run = {
      wave: 0, killed: 0, quota: 0, spawned: 0, spawnT: 0,
      phase: 'wave', clearT: 0, bossWave: false, boss: null, bossQueued: false, addT: 5,
      enemies: [], bullets: [], ebullets: [], drops: [], parts: [], texts: [], spawns: [], decals: [],
      xp: 0, level: 1, nextXp: 8, upcount: {}, offers: [], weaponOffers: [], relicOffers: [],
      pending: 0, pendingWeapon: 0, pendingRelic: 0,
      relics: [], kills: 0, bosses: 0, time: 0, combo: 0, comboT: 0, score: 0, cores: 0,
      banner: null, shake: 0, hitstop: 0, tipT: 16, abandoned: false, results: null,
      mod: mod, bossDef: null, zoom: 1, waveMod: null, flashT: 0,
      introT: 0, introBoss: null, introName: '', introColor: '#fff',
      barks: [], hpBarkT: 0,
      biome: Math.floor(Math.random() * 3)
    };

    G.p = {
      x: W / 2, y: H / 2, vx: 0, vy: 0, r: 4.5, boundR: 11, hp: 100, maxHp: 100, aim: -Math.PI / 2,
      weapons: [{ id: S.selW, lvl: 1, t: 0 }],
      dashCharge: 1, dashMax: 1, dashT: 0, dashDX: 0, dashDY: 0,
      inv: 0, flash: 0, st: null, orbAng: 0, auraT: 0,
      shield: 0, shieldMax: 0, alive: true, hurtT: 0, fireT: 0
    };
    recalcPlayer();

    // второй ствол со старта (лаборатория)
    for (let i = 0; i < G.p.weapons.length; i++) markCodex('w', G.p.weapons[i].id);
    if (G.p.st.startSlots > 0 && G.p.weapons[0]) {
      const others = S.weapons.filter(function (id) { return id !== G.p.weapons[0].id; });
      if (others.length) {
        const pick = others[Math.floor(Math.random() * others.length)];
        G.p.weapons.push({ id: pick, lvl: 1, t: 0 });
      }
    }

    G.p.hp = G.p.maxHp;
    G.p.dashCharge = G.p.dashMax;
    G.p.shield = G.p.shieldMax = G.p.st.shield;
    G.state = 'play';
    document.body.className = 'playing';
    G.fade = 1;
    G.deadT = 0;
    G.cam.zoom = 1;
    G.cam.fx = W / 2; G.cam.fy = H / 2;
    VR.Music.setIntensity(0.1);
    VR.Music.setTrack('battle');
    VR.Music.duck(false);
    if (mod) toast('ЗАБЕГ ДНЯ: ' + mod.name, '#ffcf5c');
    startWave(1);
    bark(voice('start'));
  }

  function resumeRun() {
    if (!G.p) return;
    G.state = 'play';
    for (let i = 0; i < G.p.weapons.length; i++) G.p.weapons[i].t = Math.max(G.p.weapons[i].t, 0.15);
    mouse.down = false;
    document.body.className = 'playing';
    VR.Music.duck(false);
    VR.Audio.uiClick();
  }

  /* ================= ЭФФЕКТЫ ================= */
  function addParts(x, y, n, color, spd, life, size) {
    const run = G.run;
    if (!run) return;
    if (run.parts.length > 520) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = VR.rnd(spd * 0.25, spd);
      run.parts.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: VR.rnd(life * 0.55, life), max: life, color: color,
        size: size || 1, drag: VR.rnd(2, 5.5)
      });
    }
  }

  function ripple(x, y, r, color) {
    if (!G.run) return;
    G.run.parts.push({ ring: true, x: x, y: y, r: r, life: 0.34, max: 0.34, color: color });
  }

  function lightning(x1, y1, x2, y2, color) {
    if (!G.run) return;
    G.run.parts.push({ line: true, x: x1, y: y1, x2: x2, y2: y2, life: 0.16, max: 0.16, color: color });
  }

  function addText(x, y, txt, color, scale) {
    const run = G.run;
    if (!run) return;
    if (run.texts.length > 46) run.texts.shift();
    run.texts.push({ x: x, y: y, txt: String(txt), color: color, life: 0.65, max: 0.65, scale: scale || 1, vy: -18 });
  }

  function addDecal(x, y, r, color) {
    const run = G.run;
    if (!run) return;
    if (run.decals.length > 46) run.decals.shift();
    run.decals.push({ x: x, y: y, r: r, color: color, t: 0, max: 16 });
  }

  function toast(text, color) {
    G.toasts.push({ text: text, color: color || '#ffcf5c', t: 3.4, max: 3.4 });
    if (G.toasts.length > 4) G.toasts.shift();
  }

  /* ================= ИГРОК ================= */
  function updatePlayer(dt) {
    const p = G.p, run = G.run, st = p.st;

    const cam = G.cam || { fx: W / 2, fy: H / 2, zoom: 1 };
    const camZoom = Math.max(0.01, cam.zoom || 1);
    mouse.x = cam.fx + (mouse.sx - W / 2) / camZoom;
    mouse.y = cam.fy + (mouse.sy - H / 2) / camZoom;
    const d2 = VR.dist2(mouse.x, mouse.y, p.x, p.y);
    if (d2 > 20) p.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x);

    let ix = 0, iy = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
    const l = Math.hypot(ix, iy);
    if (l > 0) { ix /= l; iy /= l; }

    const sp = 84 * st.moveMul;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.x += p.dashDX * 330 * dt;
      p.y += p.dashDY * 330 * dt;
      if (Math.random() < 0.75) addParts(p.x, p.y, 1, '#7df9ff', 26, 0.3, 2);
    } else {
      const k = VR.smooth(dt, 17);
      p.vx += (ix * sp - p.vx) * k;
      p.vy += (iy * sp - p.vy) * k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    const wallR = p.boundR || p.r;
    const nx = VR.clamp(p.x, B.x0 + wallR, B.x1 - wallR);
    const ny = VR.clamp(p.y, B.y0 + wallR, B.y1 - wallR);
    if ((nx !== p.x || ny !== p.y) && (p.wallT || 0) <= 0) {
      p.wallT = 0.22;
      addParts(nx, ny, 3, '#7df9ff', 55, 0.25, 1);
      ripple(nx, ny, 8, '#7df9ff');
    }
    p.x = nx;
    p.y = ny;
    if (p.wallT > 0) p.wallT -= dt;

    if (p.inv > 0) p.inv -= dt;
    if (p.flash > 0) p.flash -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.fireT > 0) p.fireT -= dt;
    if (p.dashCharge < p.dashMax) {
      p.dashCharge = Math.min(p.dashMax, p.dashCharge + dt / (1.5 * st.dashCdMul));
    }
    if (st.regen > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);
    }
    p.orbAng += dt * 2.3;
  }

  function tryDash() {
    const p = G.p;
    if (!p || !p.alive) return;
    if (p.dashCharge < 1 || p.dashT > 0) return;
    let dx = 0, dy = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (dx === 0 && dy === 0) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    const l = Math.hypot(dx, dy) || 1;
    p.dashDX = dx / l;
    p.dashDY = dy / l;
    p.dashT = 0.13;
    p.dashCharge -= 1;
    p.inv = Math.max(p.inv, 0.18 + 0.09 * (p.st.phase || 0));
    addParts(p.x, p.y, 10, '#7df9ff', 80, 0.35, 2);
    ripple(p.x, p.y, 16, '#7df9ff');
    VR.Audio.dash();
    if (p.st.dashDmg > 0) {
      explodeAt(p.x, p.y, 26, p.st.dashDmg * dmgMulNow(), '#7df9ff', false);
    }
  }

  function weaponStats(entry) {
    const base = VR.WEAPONS[entry.id] || VR.WEAPONS.blaster;
    const o = Object.assign({}, base);
    const lv = entry.lvl || 1;
    o.dmg *= 1 + 0.13 * (lv - 1);
    o.cd /= 1 + 0.06 * (lv - 1);
    if (lv >= 3) o.count += 1;
    if (lv >= 5 && base.perkApply) base.perkApply(o);
    return o;
  }

  function updateWeapons(dt) {
    const p = G.p;
    if (!p.weapons) return;
    const auto = S.settings && S.settings.autofire;
    const firing = mouse.down || (auto && G.run.enemies.length > 0);
    for (let i = 0; i < p.weapons.length; i++) {
      const entry = p.weapons[i];
      entry.t -= dt;
      if (firing && entry.t <= 0 && G.state === 'play') fireWeapon(entry);
    }
  }

  function fireWeapon(entry) {
    const p = G.p, st = p.st, run = G.run;
    const w = weaponStats(entry);
    markCodex('w', entry.id);
    const count = Math.max(1, (w.count || 1) + st.extra);
    const spread = w.spread || 0;
    const jit = w.jitter || 0;
    let width = 0;
    if (count > 1) width = Math.max(spread, Math.min(1.15, 0.13 * (count - 1)));

    const dmgBase = w.dmg * dmgMulNow();

    for (let i = 0; i < count; i++) {
      let a = p.aim;
      if (count > 1) a += -width / 2 + (width * i) / (count - 1);
      a += VR.rnd(-jit, jit);
      const sp = w.speed * st.projSpdMul;
      run.bullets.push({
        x: p.x + Math.cos(a) * 7,
        y: p.y + Math.sin(a) * 7,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: (w.size || 2) + st.projSize * 0.6,
        dmg: dmgBase,
        life: w.life,
        pierce: (w.pierce || 0) + st.pierce,
        color: w.color,
        ang: a,
        explode: (w.explode || 0) + st.explodeR,
        bounce: st.ricochet + (w.boomerang ? 2 : 0),
        chain: (w.chain ? 1 : 0) + (w.chainExtra || 0),
        critBonus: w.critBonus || 0,
        freeze: w.freeze || 0,
        mine: !!w.mine,
        boomerang: !!w.boomerang,
        maxLife: w.life,
        turned: false,
        hits: null,
        dead: false
      });
    }

    addParts(p.x + Math.cos(p.aim) * 8, p.y + Math.sin(p.aim) * 8, 3, w.color, 60, 0.18, 1);
    run.parts.push({
      flash: true, x: p.x + Math.cos(p.aim) * 9, y: p.y + Math.sin(p.aim) * 9,
      ang: p.aim, color: w.color, life: 0.08, max: 0.08
    });
    if (w.id === 'shotgun' || w.id === 'smg') {
      const ca = p.aim + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      run.parts.push({
        x: p.x, y: p.y, vx: Math.cos(ca) * 45, vy: Math.sin(ca) * 45,
        life: 0.5, max: 0.5, color: '#ffd166', size: 1, drag: 2.2
      });
    }
    run.shake = Math.min(6, run.shake + (w.id === 'rail' ? 2.2 : w.id === 'shotgun' ? 1.6 : 0.45));
    entry.t = Math.max(0.03, w.cd / st.frMul);
    VR.Audio.shoot(w.sfx);
    if (w.id === 'rail') {
      run.parts.push({ beam: true, x: p.x, y: p.y, x2: p.x + Math.cos(p.aim) * 240, y2: p.y + Math.sin(p.aim) * 240, life: 0.09, max: 0.09, color: w.color });
    }
  }

  /* ---------- дроны и аура ---------- */
  function orbPositions() {
    const p = G.p, st = p.st;
    const out = [];
    const n = st.orbs;
    for (let i = 0; i < n; i++) {
      const a = p.orbAng + (Math.PI * 2 * i) / n;
      out.push({ x: p.x + Math.cos(a) * 21, y: p.y + Math.sin(a) * 21, a: a });
    }
    p.orbPos = out;
    return out;
  }

  function updateOrbs(dt) {
    const p = G.p, st = p.st, run = G.run;
    if (!st.orbs) { p.orbPos = null; return; }
    const orbs = orbPositions();
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.dead) continue;
      if (e.orbCd > 0) { e.orbCd -= dt; continue; }
      for (let k = 0; k < orbs.length; k++) {
        if (VR.dist2(orbs[k].x, orbs[k].y, e.x, e.y) < (e.r + 4) * (e.r + 4)) {
          hitEnemy(e, 9 * dmgMulNow(), false);
          e.orbCd = 0.25;
          break;
        }
      }
    }
  }

  function updateAura(dt) {
    const p = G.p, st = p.st, run = G.run;
    if (!st.aura) return;
    p.auraT -= dt;
    if (p.auraT > 0) return;
    p.auraT = 0.34;
    const r = 22 + 7 * st.aura;
    ripple(p.x, p.y, r * 1.9, '#9d7bff');
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.dead) continue;
      if (VR.dist2(p.x, p.y, e.x, e.y) < (r + e.r) * (r + e.r)) {
        hitEnemy(e, (7 + 3 * st.aura) * dmgMulNow(), false);
      }
    }
  }

  /* ================= ВРАГИ ================= */
  function updateEnemies(dt) {
    const p = G.p, run = G.run, st = p.st;
    const arr = run.enemies;

    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (e.dead) continue;
      if (e.flash > 0) e.flash -= dt;
      if (e.touch > 0) e.touch -= dt;
      if (e.spawnT > 0) e.spawnT -= dt;
      let slowK = 1;
      if (e.slowT > 0) { e.slowT -= dt; slowK = 1 - e.slow; }

      if (e.boss) updateBoss(e, dt, slowK);
      else {
        switch (e.type) {
          case 'grunt':
          case 'swarm':
          case 'splitter':
          case 'tank': {
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = e.speed * slowK;
            e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp;
            break;
          }
          case 'runner': {
            e.aiT -= dt;
            if (e.mode === 'seek') {
              const a = Math.atan2(p.y - e.y, p.x - e.x);
              const sp = e.speed * 0.55 * slowK;
              e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp;
              if (e.aiT <= 0) { e.mode = 'wind'; e.aiT = 0.42; e.aimAng = a; }
            } else if (e.mode === 'wind') {
              e.vx = 0; e.vy = 0;
              e.aimAng = Math.atan2(p.y - e.y, p.x - e.x);
              if (e.aiT <= 0) {
                e.mode = 'dash'; e.aiT = 0.3;
                e.vx = Math.cos(e.aimAng) * e.speed * 3.4 * slowK;
                e.vy = Math.sin(e.aimAng) * e.speed * 3.4 * slowK;
              }
            } else if (e.aiT <= 0) { e.mode = 'seek'; e.aiT = VR.rnd(0.7, 1.5); }
            break;
          }
          case 'hopper': {
            e.aiT -= dt;
            if (e.mode === 'seek') {
              const a = Math.atan2(p.y - e.y, p.x - e.x);
              const sp = e.speed * 0.35 * slowK;
              e.vx = Math.cos(a) * sp;
              e.vy = Math.sin(a) * sp;
              if (e.aiT <= 0) { e.mode = 'crouch'; e.aiT = 0.42; }
            } else if (e.mode === 'crouch') {
              e.vx *= 0.82; e.vy *= 0.82;
              e.aimAng = Math.atan2(p.y - e.y, p.x - e.x);
              if (e.aiT <= 0) {
                e.mode = 'leap'; e.aiT = 0.32;
                e.vx = Math.cos(e.aimAng) * e.speed * 4.4 * slowK;
                e.vy = Math.sin(e.aimAng) * e.speed * 4.4 * slowK;
                ripple(e.x, e.y, 14, '#ffcf5c');
              }
            } else if (e.aiT <= 0) {
              e.mode = 'seek'; e.aiT = VR.rnd(0.55, 1.0);
            }
            break;
          }
          case 'shooter': {
            const d = VR.dist(e.x, e.y, p.x, p.y);
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = e.speed * slowK;
            if (d > 112) { e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; }
            else if (d < 74) { e.vx = -Math.cos(a) * sp; e.vy = -Math.sin(a) * sp; }
            else { e.vx = Math.cos(a + Math.PI / 2) * sp * 0.7; e.vy = Math.sin(a + Math.PI / 2) * sp * 0.7; }
            e.shootT -= dt;
            if (e.shootT <= 0) {
              e.shootT = VR.rnd(1.5, 2.1);
              enemyBullet(e.x, e.y, a, 105, '#59d8ff', e.dmg * 0.8);
            }
            break;
          }
          case 'orbiter': {
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const d = VR.dist(e.x, e.y, p.x, p.y);
            const tang = a + (Math.PI / 2) * e.dir;
            const radial = VR.clamp((d - 78) * 0.02, -1, 1);
            const sp = e.speed * slowK;
            e.vx = (Math.cos(tang) * 0.9 + Math.cos(a) * radial) * sp;
            e.vy = (Math.sin(tang) * 0.9 + Math.sin(a) * radial) * sp;
            e.shootT -= dt;
            if (e.shootT <= 0) {
              e.shootT = VR.rnd(1.8, 2.6);
              for (let k = -1; k <= 1; k++) {
                enemyBullet(e.x, e.y, a + k * 0.16, 120, '#ffb0ff', e.dmg * 0.7);
              }
            }
            break;
          }
          case 'healer': {
            const d = VR.dist(e.x, e.y, p.x, p.y);
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = e.speed * slowK;
            if (d > 104) { e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; }
            else if (d < 74) { e.vx = -Math.cos(a) * sp; e.vy = -Math.sin(a) * sp; }
            else { e.vx = Math.cos(a + Math.PI / 2) * sp; e.vy = Math.sin(a + Math.PI / 2) * sp; }
            e.healT -= dt;
            if (e.healT <= 0) {
              e.healT = 1.1;
              let healed = 0;
              for (let j = 0; j < run.enemies.length && healed < 4; j++) {
                const o = run.enemies[j];
                if (o.dead || o === e) continue;
                if (VR.dist(o.x, o.y, e.x, e.y) < 78 && o.hp < o.maxHp) {
                  o.hp = Math.min(o.maxHp, o.hp + 6 + run.wave);
                  healed++;
                }
              }
              e.hp = Math.min(e.maxHp, e.hp + 3);
              if (healed) {
                ripple(e.x, e.y, 34, '#5cffb0');
                addParts(e.x, e.y, 3, '#5cffb0', 40, 0.4, 1);
              }
            }
            break;
          }
          case 'sniper': {
            const d = VR.dist(e.x, e.y, p.x, p.y);
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = e.speed * slowK;
            if (d > 140) { e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; }
            else if (d < 105) { e.vx = -Math.cos(a) * sp; e.vy = -Math.sin(a) * sp; }
            else { e.vx *= 0.9; e.vy *= 0.9; }
            if (e.aimT > 0) {
              e.aimT -= dt;
              e.aimAng = Math.atan2(p.y - e.y, p.x - e.x);
              e.vx *= 0.2; e.vy *= 0.2;
              if (e.aimT <= 0) {
                enemyBullet(e.x, e.y, e.aimAng, 300, '#ff5e5e', e.dmg, 1.6);
                VR.Audio.tone(1200, 0.08, 'sawtooth', 0.1, 400);
              }
            }
            e.shootT -= dt;
            if (e.shootT <= 0 && e.aimT <= 0) {
              e.shootT = VR.rnd(2.2, 3.0);
              e.aimT = 1.15;
            }
            break;
          }
          case 'bomber': {
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const sp = e.speed * slowK;
            e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp;
            const d = VR.dist(e.x, e.y, p.x, p.y);
            if (e.fuse < 0 && (d < 34 || e.hp < e.maxHp * 0.55)) {
              e.fuse = 0.85;
              VR.Audio.tone(240, 0.1, 'square', 0.1, 180);
            }
            if (e.fuse >= 0) {
              e.fuse -= dt;
              e.vx *= 0.4; e.vy *= 0.4;
              if (Math.random() < 0.3) addParts(e.x, e.y, 1, '#c07bff', 40, 0.3, 1);
              if (e.fuse <= 0) { e.hp = 0; killEnemy(e); }
            }
            break;
          }
        }
      }

      if (!e.boss) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      const edgeR = e.visualR || e.r;
      e.x = VR.clamp(e.x, B.x0 + edgeR, B.x1 - edgeR);
      e.y = VR.clamp(e.y, B.y0 + edgeR, B.y1 - edgeR);
    }

    // расталкивание
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      if (a.dead) continue;
      for (let j = i + 1; j < arr.length; j++) {
        const b = arr[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.001 && d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const push = (rr - d) * 0.5;
          const nx = dx / d, ny = dy / d;
          const wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1;
          a.x -= nx * push * wa; a.y -= ny * push * wa;
          b.x += nx * push * wb; b.y += ny * push * wb;
        }
      }
    }

    // контактный урон
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (e.dead) continue;
      const rr = e.r + p.r;
      if (VR.dist2(e.x, e.y, p.x, p.y) < rr * rr && e.touch <= 0) {
        if (p.inv <= 0 && p.dashT <= 0) {
          hurtPlayer(e.dmg, e.x, e.y);
          e.touch = 0.65;
          if (st.thorns) hitEnemy(e, st.thorns, false);
        }
      }
    }

    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (!arr[i].dead) arr[w++] = arr[i];
      else if (arr[i].boss) G.run.boss = null;
    }
    arr.length = w;
  }

  function enemyBullet(x, y, ang, speed, color, dmg, r) {
    const run = G.run;
    run.ebullets.push({
      x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      r: r || 2.6, dmg: dmg || 8, color: color || '#ff5e5e', life: 4.5, dead: false
    });
  }

  /* ---------- боссы ---------- */
  function updateBoss(e, dt, slowK) {
    const p = G.p, run = G.run;
    e.spin = (e.spin || 0) + dt;

    if (!e.phase2 && e.hp < e.maxHp * 0.5) {
      e.phase2 = true;
      e.speed *= 1.3;
      e.atkTimer = Math.min(e.atkTimer, 0.9);
      toast('ЯРОСТЬ: ' + e.name, e.color);
      ripple(e.x, e.y, 80, e.color);
      run.shake = 8;
      VR.Audio.bossRoar();
      bark(voice('low') || 'Оно в ярости. Не стой.');
    }

    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    const d = VR.dist(e.x, e.y, p.x, p.y);

    if (!e.atk) {
      e.atkTimer -= dt;
      const dir = d > 82 ? 1 : (d < 56 ? -0.7 : 0);
      const sp = e.speed * slowK;
      e.x += Math.cos(ang) * sp * dir * dt;
      e.y += Math.sin(ang) * sp * dir * dt;
      e.x += Math.cos(ang + 1.57) * sp * 0.5 * Math.sin(e.spin * 1.1) * dt;
      e.y += Math.sin(ang + 1.57) * sp * 0.5 * Math.sin(e.spin * 1.1) * dt;
      if (e.atkTimer <= 0) {
        e.atkTimer = 2.2;
        const list = e.attacks || ['radial'];
        const kind = list[(e.atkIdx = ((e.atkIdx || 0) + 1) % list.length)];
        e.atk = { kind: kind, t: 0, step: 0, acc: 0, f: 0, ang: ang, hidden: false };
        if (kind === 'charge') e.aimAng = ang;
        VR.Audio.tone(160, 0.2, 'sawtooth', 0.1, 90);
      }
      return;
    }

    const a = e.atk;
    a.t += dt;
    const wave = run.wave;

    if (a.kind === 'radial') {
      if (a.t > 0.5 && a.step === 0) {
        a.step = 1;
        const n = 14 + Math.min(8, Math.floor(wave / 5) * 2) + (e.phase2 ? 4 : 0);
        for (let i = 0; i < n; i++) enemyBullet(e.x, e.y, (i / n) * Math.PI * 2 + a.t, 92 + wave, e.color, e.dmg * 0.55);
        ripple(e.x, e.y, 40, e.color);
        VR.Audio.boom(false);
        run.shake = 5;
      }
      if (a.t > 1.35) { e.atk = null; e.atkTimer = 1.5; }

    } else if (a.kind === 'spiral') {
      a.acc += dt;
      while (a.acc > 0.1) {
        a.acc -= 0.1; a.f++;
        const base = a.f * 0.55 + e.spin;
        enemyBullet(e.x, e.y, base, 100, '#ff7b9c', e.dmg * 0.45);
        enemyBullet(e.x, e.y, base + Math.PI, 100, '#ff7b9c', e.dmg * 0.45);
      }
      if (a.t > 1.9) { e.atk = null; e.atkTimer = 1.7; }

    } else if (a.kind === 'charge') {
      if (a.t < 0.55) {
        e.aimAng = ang;
        e.vx = 0; e.vy = 0;
      } else if (a.t < 1.0) {
        e.x += Math.cos(e.aimAng) * 310 * dt;
        e.y += Math.sin(e.aimAng) * 310 * dt;
        addParts(e.x, e.y, 2, e.color, 60, 0.35, 2);
        const edgeR = e.visualR || e.r;
        e.x = VR.clamp(e.x, B.x0 + edgeR, B.x1 - edgeR);
        e.y = VR.clamp(e.y, B.y0 + edgeR, B.y1 - edgeR);
      } else { e.atk = null; e.atkTimer = 1.4; }

    } else if (a.kind === 'spread') {
      if (a.t > 0.45 && a.step < 3 && a.t > 0.45 + a.step * 0.22) {
        a.step++;
        for (let i = -2; i <= 2; i++) enemyBullet(e.x, e.y, ang + i * 0.14, 150, e.color, e.dmg * 0.5);
        VR.Audio.tone(220, 0.08, 'square', 0.08, 140);
      }
      if (a.t > 1.3) { e.atk = null; e.atkTimer = 1.5; }

    } else if (a.kind === 'ring') {
      if (a.t > 0.5 && a.step === 0) {
        a.step = 1;
        const n = 18;
        for (let i = 0; i < n; i++) enemyBullet(e.x, e.y, (i / n) * Math.PI * 2, 80, e.color, e.dmg * 0.5);
        setTimeout(() => {
          if (G.run && G.run.boss === e) {
            for (let i = 0; i < n; i++) enemyBullet(e.x, e.y, (i / n) * Math.PI * 2 + Math.PI / n, 120, '#ffd166', e.dmg * 0.5);
          }
        }, 420);
        VR.Audio.boom(false);
      }
      if (a.t > 1.5) { e.atk = null; e.atkTimer = 1.6; }

    } else if (a.kind === 'teleport') {
      if (a.t < 0.45) {
        e.hidden = true; e.vx = 0; e.vy = 0;
        if (Math.random() < 0.5) addParts(e.x, e.y, 2, e.color, 50, 0.3, 2);
      } else if (a.step === 0) {
        a.step = 1;
        e.hidden = false;
        const na = Math.random() * Math.PI * 2;
        const edgeR = e.visualR || e.r;
        e.x = VR.clamp(p.x + Math.cos(na) * 86, B.x0 + edgeR + 6, B.x1 - edgeR - 6);
        e.y = VR.clamp(p.y + Math.sin(na) * 86, B.y0 + edgeR + 6, B.y1 - edgeR - 6);
        ripple(e.x, e.y, 60, e.color);
        const n = 12;
        for (let i = 0; i < n; i++) enemyBullet(e.x, e.y, (i / n) * Math.PI * 2 + e.spin, 110, e.color, e.dmg * 0.5);
        run.shake = 6;
        VR.Audio.boom(false);
      }
      if (a.t > 1.0) { e.atk = null; e.hidden = false; e.atkTimer = 1.4; }

    } else if (a.kind === 'laser') {
      if (a.t < 0.85) {
        e.aimAng = ang;
        e.beamAng = e.aimAng;
        e.beamOn = false;
      } else if (a.t < 1.5) {
        if (a.beamBase === undefined) a.beamBase = e.aimAng;
        e.beamAng = a.beamBase + (a.t - 0.85) * 0.75;
        e.beamOn = true;
        const dx = p.x - e.x, dy = p.y - e.y;
        const d = Math.hypot(dx, dy);
        const pa = Math.atan2(dy, dx);
        const da = Math.abs(((pa - e.beamAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (d < 285 && da < 0.07) hurtPlayer(e.dmg * 0.8, e.x, e.y);
      } else {
        e.beamOn = false;
        if (a.t > 1.75) { e.atk = null; e.atkTimer = 1.7; }
      }

    } else { // summon
      if (a.t > 0.35 && a.step === 0) {
        a.step = 1;
        for (let i = 0; i < 3; i++) {
          const pt = findSpawnPos(40);
          queueSpawn(Math.random() < 0.5 ? 'runner' : 'grunt', 0.3, pt);
        }
        ripple(e.x, e.y, 46, '#c07bff');
      }
      if (a.t > 1.1) { e.atk = null; e.atkTimer = 1.9; }
    }

    if (e.atk && e.atk.kind !== 'charge' && e.atk.kind !== 'teleport') {
      const sp = e.speed * 0.35 * slowK;
      e.x += Math.cos(ang) * sp * dt * (d > 70 ? 1 : -0.5);
      e.y += Math.sin(ang) * sp * dt * (d > 70 ? 1 : -0.5);
    }

    if (e.phase2 && !e.atk && e.atkTimer > 1.1) e.atkTimer = 1.1;
  }

  /* ================= СНАРЯДЫ ================= */
  function updateBullets(dt) {
    const run = G.run, arr = run.bullets, en = run.enemies;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (b.dead) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      let skipHits = false;
      if (b.mine) {
        if (!b.armed) {
          const f = Math.exp(-dt * 6);
          b.vx *= f;
          b.vy *= f;
          if (Math.hypot(b.vx, b.vy) < 14) { b.armed = true; b.vx = 0; b.vy = 0; }
          skipHits = true;
        } else {
          for (let j = 0; j < en.length; j++) {
            const e = en[j];
            if (e.dead) continue;
            if (VR.dist2(b.x, b.y, e.x, e.y) < (e.r + 13) * (e.r + 13)) {
              explodeAt(b.x, b.y, b.explode, b.dmg, b.color, false);
              b.dead = true;
              break;
            }
          }
          if (b.dead) continue;
        }
      }
      if (b.boomerang) {
        const age = 1 - b.life / (b.maxLife || 1);
        if (age > 0.5) {
          if (!b.turned) { b.turned = true; b.hits = null; }
          const a = Math.atan2(G.p.y - b.y, G.p.x - b.x);
          const sp = Math.hypot(b.vx, b.vy) || 200;
          const k = VR.smooth(dt, 13);
          b.vx += (Math.cos(a) * sp - b.vx) * k;
          b.vy += (Math.sin(a) * sp - b.vy) * k;
          if (VR.dist(b.x, b.y, G.p.x, G.p.y) < 11) b.dead = true;
        }
        if (b.dead) continue;
      }

      if (b.life <= 0) {
        if (b.mine) explodeAt(b.x, b.y, b.explode, b.dmg, b.color, false);
        b.dead = true;
        continue;
      }

      if (b.x < B.x0 || b.x > B.x1 || b.y < B.y0 || b.y > B.y1) {
        if (b.bounce > 0) {
          b.bounce--;
          if (b.x < B.x0) { b.x = B.x0; b.vx = Math.abs(b.vx); }
          if (b.x > B.x1) { b.x = B.x1; b.vx = -Math.abs(b.vx); }
          if (b.y < B.y0) { b.y = B.y0; b.vy = Math.abs(b.vy); }
          if (b.y > B.y1) { b.y = B.y1; b.vy = -Math.abs(b.vy); }
          addParts(b.x, b.y, 2, b.color, 30, 0.2, 1);
        } else {
          b.dead = true;
          addParts(b.x, b.y, 2, b.color, 40, 0.2, 1);
          continue;
        }
      }

      for (let j = 0; !skipHits && j < en.length; j++) {
        const e = en[j];
        if (e.dead) continue;
        if (b.hits && b.hits.indexOf(e.id) >= 0) continue;
        const rr = e.r + b.r;
        if (VR.dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          const st = G.p.st;
          const crit = Math.random() < st.crit + (b.critBonus || 0);
          const dmg = b.dmg * (crit ? st.critMul : 1);
          if (crit) VR.Audio.crit();
          const wasAlive = e.hp > 0;
          hitEnemy(e, dmg, crit);
          if (st.freeze > 0) { e.slowT = 1.4; e.slow = Math.max(e.slow, st.freeze); }
          if (b.freeze) { e.slowT = 1.6; e.slow = Math.max(e.slow, b.freeze); }
          if (b.chain) chainTo(e, dmg * 0.55, b.chain);
          if (st.chain > 0 && Math.random() < st.chain) chainTo(e, dmg * 0.6, 1);
          if (wasAlive && e.hp <= 0 && st.shards > 0 && Math.random() < st.shards) {
            explodeAt(e.x, e.y, 26, 12 * st.dmgMul, '#8cff6a', false);
          }
          if (b.explode > 0) {
            explodeAt(b.x, b.y, b.explode, b.dmg * 0.75, b.color, false);
            b.dead = true;
            break;
          }
          if (!b.hits) b.hits = [];
          b.hits.push(e.id);
          b.pierce--;
          if (b.pierce < 0) { b.dead = true; break; }
        }
      }
    }

    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (b.dead) continue;
      b.x = VR.clamp(b.x, B.x0, B.x1);
      b.y = VR.clamp(b.y, B.y0, B.y1);
      arr[w++] = b;
    }
    arr.length = w;
  }

  function chainTo(src, dmg, count) {
    const en = G.run.enemies;
    const used = [src];
    let from = src;
    const n = Math.max(1, count || 1);
    for (let k = 0; k < n; k++) {
      let best = null, bd = 95 * 95;
      for (let i = 0; i < en.length; i++) {
        const e = en[i];
        if (e.dead || used.indexOf(e) >= 0) continue;
        const d = VR.dist2(from.x, from.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      lightning(from.x, from.y, best.x, best.y, '#a6e9ff');
      hitEnemy(best, dmg, false);
      used.push(best);
      from = best;
    }
  }

  function updateEBullets(dt) {
    const run = G.run, p = G.p, arr = run.ebullets;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (b.dead) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < B.x0 || b.x > B.x1 || b.y < B.y0 || b.y > B.y1) {
        b.dead = true;
        addParts(b.x, b.y, 2, b.color, 40, 0.2, 1);
        continue;
      }
      const rr = b.r + p.r;
      if (VR.dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        hurtPlayer(b.dmg, b.x, b.y);
        b.dead = true;
        addParts(b.x, b.y, 4, b.color, 60, 0.25, 1);
      }
    }
    let w = 0;
    for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[w++] = arr[i];
    arr.length = w;
  }

  /* ================= УРОН ================= */
  function hitEnemy(e, dmg, crit) {
    if (!e || e.dead) return;
    const st = G.p.st;
    if (e.shieldHp > 0) {
      const mult = st.shieldBreak ? 2 : 1;
      e.shieldHp -= dmg * mult;
      e.flash = 0.09;
      addText(e.x, e.y - e.r - 5, 'ЩИТ', '#59d8ff', 1);
      addParts(e.x, e.y, 2, '#59d8ff', 60, 0.2, 1);
      if (e.shieldHp <= 0) {
        e.shieldHp = 0;
        ripple(e.x, e.y, e.r * 2.6, '#59d8ff');
        VR.Audio.shield();
      } else if (Math.random() < 0.35) VR.Audio.hit();
      return;
    }
    e.hp -= dmg;
    e.flash = 0.09;
    if (!S.settings || S.settings.dmgNums !== 0) {
      const shown = Math.max(1, Math.round(dmg));
      addText(e.x + VR.rnd(-2, 2), e.y - e.r - 5, shown, crit ? '#ffd166' : '#ffffff', crit ? 2 : 1);
    }
    addParts(e.x, e.y, crit ? 5 : 2, crit ? '#ffd166' : e.color, 70, 0.25, 1);
    if (st.leech > 0) healPlayer(dmg * st.leech);
    if (Math.random() < 0.4) VR.Audio.hit();
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const run = G.run, p = G.p, st = p.st;
    const def = VR.ENEMIES[e.type] || VR.ENEMIES.grunt;

    run.kills++;
    if (!e.boss) run.killed++;
    run.combo++;
    run.comboT = 3;
    if (run.combo > (S.stats.maxCombo || 0)) S.stats.maxCombo = run.combo;
    run.score += Math.round((def.score || 10) * (1 + Math.min(run.combo, 60) * 0.02));
    if (st.killHeal > 0) healPlayer(st.killHeal);

    if (e.boss) {
      run.bosses++;
      run.boss = null;
      addParts(e.x, e.y, 70, e.color, 240, 1.1, 3);
      addParts(e.x, e.y, 40, '#ffd166', 160, 1.0, 2);
      ripple(e.x, e.y, 90, '#ffd166');
      addDecal(e.x, e.y, 42, e.color);
      run.shake = 14;
      run.flashT = 0.5;
      G.cam.zoom = Math.min(1.35, G.cam.zoom + 0.05);
      run.cores += 12 + Math.floor(run.wave * 0.6);
      addText(e.x, e.y - 20, '+ЯДРА', '#ffcf5c', 2);
      VR.Audio.boom(true);
      dropCore(e.x - 10, e.y, 4);
      dropCore(e.x + 10, e.y, 4);
      dropHp(e.x, e.y + 12);
      if (run.relics.length < 6) run.pendingRelic++;
      bark(voice('bossKill'));
      endWave();
    } else {
      addParts(e.x, e.y, e.elite ? 18 : 7, e.color, e.elite ? 130 : 90, 0.45, e.elite ? 2 : 1);
      ripple(e.x, e.y, e.r * 2.4, e.color);
      if (Math.random() < 0.5) VR.Audio.kill();
      if (e.type === 'splitter') {
        for (let i = 0; i < 2; i++) {
          const sw = makeEnemy('swarm', e.x + VR.rnd(-8, 8), e.y + VR.rnd(-8, 8), false);
          if (sw) sw.aiT = 0.2;
        }
      }
      if (e.type === 'bomber') explodeAt(e.x, e.y, 34, 14 + run.wave * 2, '#c07bff', true);
      if (e.elite) dropCore(e.x, e.y, 2);
      if (e.type === 'tank') dropHp(e.x, e.y, 0.3);
      if (e.type === 'healer') dropHp(e.x, e.y, 0.5);
    }

    dropXp(e.x, e.y, e.xpVal);
    if (e.boss || run.kills % 50 === 0) checkAch();
  }

  function healPlayer(v) {
    const p = G.p;
    if (!p) return;
    p.hp = Math.min(p.maxHp, p.hp + v);
  }

  function hurtPlayer(dmg, sx, sy) {
    const p = G.p;
    if (!p || !p.alive) return;
    if (p.inv > 0 || p.dashT > 0) return;
    const st = p.st;
    if (p.shield > 0) {
      p.shield--;
      p.inv = 0.65;
      addText(p.x, p.y - 12, 'ЩИТ', '#7df9ff', 2);
      ripple(p.x, p.y, 22, '#7df9ff');
      VR.Audio.shield();
      return;
    }
    const d = Math.max(1, dmg - st.armor);
    p.hp -= d;
    G.run.waveDamage = (G.run.waveDamage || 0) + d;
    p.inv = 0.9;
    p.flash = 0.25;
    p.hurtT = 0.3;
    G.run.shake = Math.min(11, G.run.shake + 4.5);
    G.run.hitstop = 0.05;
    addParts(p.x, p.y, 10, '#ff5c7a', 120, 0.4, 2);
    addText(p.x, p.y - 12, '-' + Math.round(d), '#ff5c7a', 2);
    VR.Audio.hurt();
    if (p.hp > 0 && p.hp / p.maxHp < 0.25 && (G.run.hpBarkT || 0) <= 0) {
      G.run.hpBarkT = 30;
      bark(voice('low'));
    }
    if (p.hp <= 0) { p.hp = 0; die(); }
  }

  function explodeAt(x, y, r, dmg, color, hostile) {
    ripple(x, y, r * 1.6, color);
    addParts(x, y, Math.min(18, 6 + r * 0.3), color, 130, 0.5, 2);
    addDecal(x, y, r * 0.85, color);
    VR.Audio.boom(r > 30);
    if (r > 20) G.run.shake = Math.min(9, G.run.shake + 3.2);
    if (hostile) {
      const p = G.p;
      if (VR.dist(x, y, p.x, p.y) < r + p.r) hurtPlayer(dmg, x, y);
    } else {
      const en = G.run.enemies;
      for (let i = 0; i < en.length; i++) {
        const e = en[i];
        if (e.dead) continue;
        const d = VR.dist(x, y, e.x, e.y);
        if (d < r + e.r) hitEnemy(e, dmg * (d < r * 0.5 ? 1 : 0.7), false);
      }
    }
  }

  /* ================= ВЫПАДЕНИЕ ================= */
  function dropXp(x, y, val) {
    G.run.drops.push({ kind: 'xp', x: x, y: y, vx: VR.rnd(-45, 45), vy: VR.rnd(-45, 45), val: val, r: 4, t: 0, magnet: false });
  }
  function dropCore(x, y, n) {
    G.run.drops.push({ kind: 'core', x: x, y: y, vx: VR.rnd(-50, 50), vy: VR.rnd(-50, 50), val: n || 1, r: 5, t: 0, magnet: true });
  }
  function dropHp(x, y, chance) {
    if (chance !== undefined && Math.random() > chance) return;
    G.run.drops.push({ kind: 'hp', x: x, y: y, vx: VR.rnd(-30, 30), vy: VR.rnd(-30, 30), val: 18, r: 5, t: 0, magnet: false });
  }

  function updateDrops(dt) {
    const run = G.run, p = G.p, arr = run.drops;
    const mag = p.st.magnet;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      d.t += dt;
      const dx = p.x - d.x, dy = p.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = d.magnet || d.force || dist < mag || run.phase === 'clear';
      if (pull) {
        const sp = d.force ? 460 : Math.min(520, 260 + d.t * 60);
        d.vx += (dx / dist) * sp * dt * 4;
        d.vy += (dy / dist) * sp * dt * 4;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const fr = Math.exp(-dt * (pull ? 1.2 : 4));
      d.vx *= fr; d.vy *= fr;
      d.x = VR.clamp(d.x, B.x0, B.x1);
      d.y = VR.clamp(d.y, B.y0, B.y1);

      if (dist < 9) {
        if (d.kind === 'xp') {
          gainXp(d.val);
          addParts(p.x, p.y, 2, '#8cff6a', 28, 0.2, 1);
        }
        else if (d.kind === 'hp') { healPlayer(d.val); addText(p.x, p.y - 14, '+' + d.val + 'HP', '#5cffb0', 1); VR.Audio.heal(); }
        else if (d.kind === 'core') { run.cores += d.val; addText(p.x, p.y - 14, '+' + d.val, '#ffcf5c', 1); VR.Audio.core(); }
        d.dead = true;
      }
    }
    let w = 0;
    for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[w++] = arr[i];
    arr.length = w;
  }

  function gainXp(n) {
    const run = G.run, p = G.p;
    if (!p) return;
    run.xp += n * p.st.xpMul;
    let leveled = false;
    while (run.xp >= run.nextXp) {
      run.xp -= run.nextXp;
      run.level++;
      run.nextXp = Math.round(6 + run.level * 4.2);
      run.pending++;
      if ((run.level === 3 || run.level === 6) && p.weapons.length < 3) run.pendingWeapon++;
      leveled = true;
    }
    if (leveled) {
      VR.Audio.levelup();
      ripple(p.x, p.y, 30, '#8cff6a');
    }
  }

  /* ================= ЧАСТИЦЫ ================= */
  function updateParts(dt) {
    const run = G.run, arr = run.parts;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      if (p.ring || p.line || p.beam || p.flash) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const f = Math.exp(-dt * p.drag);
      p.vx *= f; p.vy *= f;
    }
    let w = 0;
    for (let i = 0; i < arr.length; i++) if (arr[i].life > 0) arr[w++] = arr[i];
    arr.length = w;

    const tx = run.texts;
    for (let i = 0; i < tx.length; i++) {
      tx[i].life -= dt;
      tx[i].y += tx[i].vy * dt;
      tx[i].vy *= Math.exp(-dt * 4);
    }
    let w2 = 0;
    for (let i = 0; i < tx.length; i++) if (tx[i].life > 0) tx[w2++] = tx[i];
    tx.length = w2;

    const dc = run.decals;
    for (let i = 0; i < dc.length; i++) dc[i].t += dt;
    let w3 = 0;
    for (let i = 0; i < dc.length; i++) if (dc[i].t < dc[i].max) dc[w3++] = dc[i];
    dc.length = w3;

    if (run.flashT > 0) run.flashT -= dt;
  }

  /* ================= СПАВН И ВОЛНЫ ================= */
  function findSpawnPos(minDist) {
    const p = G.p;
    const md = minDist || 85;
    let best = { x: W / 2, y: H / 2 };
    for (let i = 0; i < 24; i++) {
      const x = VR.rnd(B.x0 + 12, B.x1 - 12);
      const y = VR.rnd(B.y0 + 12, B.y1 - 12);
      best = { x: x, y: y };
      if (VR.dist(x, y, p.x, p.y) > md) return best;
    }
    return best;
  }

  function pickType() {
    const w = G.run.wave;
    const wm = G.run.waveMod;
    if (wm && wm.types) {
      return wm.types[Math.floor(Math.random() * wm.types.length)];
    }
    const pool = [['grunt', 12]];
    if (w >= 2) pool.push(['runner', 5], ['swarm', 4]);
    if (w >= 3) pool.push(['shooter', 4]);
    if (w >= 4) pool.push(['splitter', 4]);
    if (w >= 6) pool.push(['tank', 3]);
    if (w >= 7) pool.push(['bomber', 3]);
    if (w >= 9) pool.push(['sniper', 2.5]);
    if (w >= 8) pool.push(['hopper', 3]);
    if (w >= 11) pool.push(['shield', 2.5]);
    if (w >= 10) pool.push(['orbiter', 3]);
    if (w >= 12) pool.push(['healer', 2]);
    if (G.run.mod && G.run.mod.swarm) { pool.push(['swarm', 8], ['grunt', 4]); }
    let total = 0;
    for (let i = 0; i < pool.length; i++) total += pool[i][1];
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i][1];
      if (r <= 0) return pool[i][0];
    }
    return 'grunt';
  }

  function queueSpawn(type, delay, pos) {
    const run = G.run;
    const pt = pos || findSpawnPos(type === 'boss' ? 110 : 80);
    run.spawns.push({ x: pt.x, y: pt.y, t: delay === undefined ? 0.55 : delay, type: type, max: delay || 0.55 });
  }

  function makeEnemy(type, x, y, elite, bossIdx) {
    const run = G.run, w = run.wave;
    let D, hpMul = 1, dmgMul = 1, spMul = 1;

    if (type === 'boss') {
      const def = VR.BOSSES[bossIdx === undefined ? 0 : bossIdx] || VR.BOSSES[0];
      D = VR.ENEMIES.boss;
      hpMul = 1;
    } else {
      D = VR.ENEMIES[type] || VR.ENEMIES.grunt;
      hpMul = 1 + w * 0.17 + w * w * 0.005;
      dmgMul = 1 + w * 0.06;
      spMul = Math.min(1.5, 1 + w * 0.012);
    }

    const threat = S.threat || 0;
    hpMul *= 1 + threat * 0.18;
    dmgMul *= 1 + threat * 0.11;
    spMul *= 1 + threat * 0.03;
    if (run.mod) {
      hpMul *= run.mod.ehp || 1;
      dmgMul *= run.mod.edmg || 1;
      spMul *= run.mod.espd || 1;
    }

    const e = {
      id: ++eid, type: type, x: x, y: y, vx: 0, vy: 0,
      r: D.r * (elite ? 1.3 : 1), visualR: 0, hp: 0, maxHp: 0,
      speed: D.speed * spMul, dmg: D.dmg * dmgMul,
      color: D.color, xpVal: Math.max(1, Math.round(D.xp * (1 + w * 0.04))),
      elite: !!elite, boss: type === 'boss',
      flash: 0, slow: 0, slowT: 0, touch: 0, orbCd: 0,
      mode: 'seek', aiT: VR.rnd(0.4, 1.4), shootT: VR.rnd(0.8, 2.2),
      aimT: 0, aimAng: 0, fuse: -1, atk: null, atkTimer: 2.0, atkIdx: 0,
      spin: Math.random() * 6, dead: false, healT: 1, dir: Math.random() < 0.5 ? 1 : -1,
      hidden: false, attacks: null, name: '', spawnT: 0.3
    };

    if (e.boss) {
      const def = VR.BOSSES[bossIdx === undefined ? 0 : bossIdx] || VR.BOSSES[0];
      e.bossId = def.id;
      e.color = def.color;
      e.r = def.r + Math.min(7, w * 0.35);
      e.hp = (def.hpBase + w * def.hpPer) * (1 + threat * 0.2);
      e.speed = def.speed;
      e.attacks = def.attacks;
      e.name = def.name;
      e.atkTimer = 1.8;
      e.dmg = def.id === 1 ? 22 : 18;
    } else {
      e.hp = D.hp * hpMul * (elite ? 2.6 : 1);
      if (type === 'shield') {
        e.shieldMax = 34 + w * 4;
        e.shieldHp = e.shieldMax;
      }
    }
    const shapeScale = {
      grunt: 1.3, swarm: 1.15, runner: 1.7, shooter: 1.35,
      splitter: 1.35, tank: 1.4, bomber: 1.25, sniper: 1.8,
      healer: 1.15, orbiter: 1.75, hopper: 1.3, shield: 1.35, boss: 1.95
    };
    e.visualR = e.r * (shapeScale[type] || 1.3);
    e.maxHp = e.hp;
    if (e.shieldMax === undefined) { e.shieldMax = 0; e.shieldHp = 0; }
    markCodex('e', type);
    if (e.boss) markCodex('b', (VR.BOSSES[bossIdx === undefined ? 0 : bossIdx] || VR.BOSSES[0]).id);
    run.enemies.push(e);
    return e;
  }

  function updateSpawns(dt) {
    const run = G.run;
    for (let i = run.spawns.length - 1; i >= 0; i--) {
      const s = run.spawns[i];
      s.t -= dt;
      if (s.t <= 0) {
        const elite = !s.boss && ((run.waveMod && run.waveMod.elite) ||
          (run.wave >= 7 && Math.random() < 0.09));
        const e = makeEnemy(s.type, s.x, s.y, elite, s.bossIdx);
        if (e.boss) {
          run.boss = e;
          run.bossQueued = false;
          run.shake = 9;
          run.introT = 1.7;
          run.introBoss = e;
          run.introName = (run.bossEcho ? 'ЭХО · ' : '') + e.name;
          run.introColor = e.color;
          run.introAct = run.bossAct || '';
          run.introRole = VR.BOSS_ROLE[e.bossId] || '';
          ripple(s.x, s.y, 70, e.color);
          toast('БОСС: ' + e.name, e.color);
        } else {
          addParts(s.x, s.y, 8, e.color, 70, 0.4, 2);
          ripple(s.x, s.y, 22, e.color);
        }
        run.spawns.splice(i, 1);
      }
    }
  }

  function startWave(n) {
    const run = G.run;

    // сюжетная вставка перед волной — один раз на сохранение
    const card = VR.STORY[n];
    if (card && !(S.story && S.story[n])) {
      run.story = {
        act: card.act, title: card.title, who: card.who, color: card.color,
        text: card.text, wave: n, t: 0
      };
      run.wave = n;
      run.sector = VR.SECTOR(n);
      run.biome = VR.SECTOR_BIOME(n);
      run.phase = 'story';
      run.banner = null;
      run.killed = 0;
      run.spawned = 0;
      run.quota = 0;
      run.bossQueued = false;
      run.boss = null;
      run.waveMod = null;
      run.ebullets.length = 0;
      run.bullets.length = 0;
      run.spawns.length = 0;
      VR.Music.setTrack('menu');
      VR.Music.setIntensity(0.05);
      VR.Audio.tone(240, 0.5, 'sine', 0.05, 320);
      return;
    }

    run.wave = n;
    run.sector = VR.SECTOR(n);
    run.biome = VR.SECTOR_BIOME(n);
    VR.Music.setIntensity(Math.min(1, 0.08 + n * 0.06));
    run.killed = 0;
    run.spawned = 0;
    run.quota = 0;
    run.bossWave = (n % 5 === 0);
    run.phase = 'wave';
    run.clearT = 0;
    run.spawnT = 1.0;
    run.addT = 5;
    run.bossQueued = false;
    run.boss = null;
    run.waveMod = null;
    run.waveDamage = 0;

    if (run.bossWave) {
      const idx = (VR.BOSS_ORDER && VR.BOSS_ORDER[n] !== undefined)
        ? VR.BOSS_ORDER[n]
        : Math.floor((n - 5) / 5) % VR.BOSSES.length;
      run.bossDef = VR.BOSSES[idx];
      run.bossAct = (VR.BOSS_ACTS && VR.BOSS_ACTS[n]) || '';
      run.bossEcho = (n === 20 || n === 25);
      run.quota = 0;
      run.banner = {
        text: 'БОСС',
        sub: (run.bossEcho ? 'ЭХО · ' : '') + run.bossDef.name + ' · ВОЛНА ' + n,
        t: 2.2, max: 2.2, boss: true
      };
      VR.Audio.bossRoar();
      VR.Music.setTrack('boss');
      queueSpawn('boss', 1.3, { x: W / 2, y: B.y0 + 55 });
      run.spawns[run.spawns.length - 1].bossIdx = idx;
      run.bossQueued = true;
      bark(voice('boss'));
    } else {
      run.quota = 7 + Math.floor(n * 2.6);
      run.waveMod = null;
      if (n >= 4 && n % 2 === 0 && Math.random() < 0.5) {
        const mods = [
          { name: 'РОЙ', types: ['swarm', 'swarm', 'runner'], mul: 1.5 },
          { name: 'ЭЛИТА', elite: true, mul: 0.75 },
          { name: 'СНАЙПЕРЫ', types: ['sniper', 'shooter'], mul: 0.85 },
          { name: 'ТЯЖЁЛЫЕ', types: ['tank', 'bomber'], mul: 0.8 },
          { name: 'ОРДА', types: ['grunt', 'grunt', 'runner'], mul: 1.4 }
        ];
        run.waveMod = mods[Math.floor(Math.random() * mods.length)];
        run.quota = Math.round(run.quota * (run.waveMod.mul || 1));
      }
      run.banner = {
        text: 'ВОЛНА ' + n,
        sub: run.sector + ' · ВРАГОВ: ' + run.quota + (run.waveMod ? ' · ' + run.waveMod.name : ''),
        t: 1.7, max: 1.7, boss: false
      };
      VR.Audio.waveStart();
      VR.Music.setTrack('battle');
      if (n === 10) bark(voice('wave10'));
      else if (n === 25) bark(voice('wave25'));
      const first = Math.min(4, 1 + Math.floor(n / 2));
      for (let i = 0; i < first; i++) {
        queueSpawn(pickType(), 0.35 + i * 0.22);
        run.spawned++;
      }
    }
  }

  function endWave() {
    const run = G.run, p = G.p;
    run.phase = 'clear';
    run.clearT = 1.8;
    const bonus = 1 + Math.floor(run.wave / 3);
    run.cores += bonus;
    if (!run.waveDamage) {
      run.score += 200;
      run.flawless = (run.flawless || 0) + 1;
      toast('БЕЗУПРЕЧНО · +200 ОЧКОВ', '#5cffb0');
      addText(p.x, p.y - 26, 'БЕЗУПРЕЧНО', '#5cffb0', 2);
    }
    run.waveDamage = 0;
    const heal = Math.round(p.maxHp * 0.12);
    healPlayer(heal);
    run.banner = { text: 'ЗАЧИЩЕНО', sub: '+' + bonus + ' ЯДРА · +' + heal + ' HP', t: 1.6, max: 1.6, boss: false };
    run.flashT = 0.22;
    addText(p.x, p.y - 16, '+' + bonus, '#ffcf5c', 2);
    for (let i = 0; i < run.drops.length; i++) run.drops[i].force = true;
    VR.Audio.waveClear();
    if (run.wave === 30 && !run.finished) openFinale();
    else if (run.wave === 29) bark(voice('core'));
  }

  function updateWave(dt) {
    const run = G.run;
    if (run.phase === 'clear') {
      run.clearT -= dt;
      if (run.clearT <= 0) startWave(run.wave + 1);
      return;
    }
    if (run.bossWave) {
      if (run.boss) {
        run.addT -= dt;
        if (run.addT <= 0 && run.enemies.length < 26) {
          run.addT = 5.5;
          queueSpawn(pickType(), 0.5);
        }
      }
      return;
    }
    const cap = Math.min(46, 8 + run.wave * 2);
    run.spawnT -= dt;
    const alive = run.enemies.length + run.spawns.length;
    if (run.spawned < run.quota && alive < cap && run.spawnT <= 0) {
      const burst = run.wave >= 8 ? 2 : 1;
      for (let i = 0; i < burst && run.spawned < run.quota; i++) {
        queueSpawn(pickType(), VR.rnd(0.25, 0.6));
        run.spawned++;
      }
      let iv = Math.max(0.22, 1.05 - run.wave * 0.05);
      if (alive < 3) iv *= 0.45;
      run.spawnT = iv;
    }
    if (run.spawned >= run.quota && run.enemies.length === 0 && run.spawns.length === 0) {
      endWave();
    }
  }

  /* ================= УРОВНИ, ОРУЖИЕ, РЕЛИКВИИ ================= */
  function weaponUpgradeCard(entry) {
    const base = VR.WEAPONS[entry.id];
    const lvl = entry.lvl;
    let desc = '+13% урона, +6% темпа';
    if (lvl === 2) desc += ' и +1 снаряд';
    if (lvl === 4) desc = 'ЭВОЛЮЦИЯ: ' + base.perkDesc;
    return {
      id: 'wup_' + entry.id, weapon: entry.id, synthetic: true,
      name: 'УЛУЧШИТЬ ' + base.name,
      rare: lvl === 4 ? 'epic' : 'rare',
      desc: desc, max: 5, lvlNow: lvl
    };
  }

  function rollOffers() {
    const run = G.run, st = G.p.st;
    const avail = [];
    for (let i = 0; i < VR.UPGRADES.length; i++) {
      const up = VR.UPGRADES[i];
      if ((run.upcount[up.id] || 0) >= up.max) continue;
      if (up.req && !up.req(st, run)) continue;
      avail.push(up);
    }

    const picks = [];
    while (picks.length < 3 && avail.length) {
      let total = 0;
      const ws = [];
      for (let i = 0; i < avail.length; i++) {
        const up = avail[i];
        let wt = VR.RARITY[up.rare].w;
        if (up.rare === 'rare') wt *= 1 + st.rareBias;
        if (up.rare === 'epic') wt *= 1 + st.rareBias * 1.7;
        wt /= 1 + (run.upcount[up.id] || 0) * 0.5;
        ws.push(wt);
        total += wt;
      }
      let r = Math.random() * total, idx = 0;
      while (idx < ws.length - 1 && r > ws[idx]) { r -= ws[idx]; idx++; }
      picks.push(avail[idx]);
      avail.splice(idx, 1);
    }

    // карты улучшения оружия
    const wc = [];
    for (let i = 0; i < G.p.weapons.length; i++) {
      const entry = G.p.weapons[i];
      if (entry.lvl < 5) wc.push(weaponUpgradeCard(entry));
    }
    if (wc.length && picks.length < 3 && Math.random() < 0.5) {
      const card = wc[Math.floor(Math.random() * wc.length)];
      picks.splice(1, 0, card);
    }

    while (picks.length < 3) {
      picks.push({
        id: picks.length === 1 ? '_core' : '_heal',
        name: picks.length === 1 ? 'ЯДРА' : 'РЕМОНТ',
        rare: 'common',
        desc: picks.length === 1 ? '+10 ядер сразу' : 'Восстановить 40% HP',
        filler: true
      });
    }
    return picks;
  }

  function openLevelUp() {
    if (G.state !== 'play') return;
    G.run.offers = rollOffers();
    G.state = 'levelup';
    mouse.down = false;
    VR.Music.duck(true);
    VR.Audio.levelup();
  }

  function pickOffer(i) {
    const run = G.run, p = G.p;
    if (!run || G.state !== 'levelup') return;
    const up = run.offers[i];
    if (!up) return;
    if (up.id === '_heal') healPlayer(p.maxHp * 0.4);
    else if (up.id === '_core') run.cores += 10;
    else if (up.weapon) {
      const entry = p.weapons.filter(function (w) { return w.id === up.weapon; })[0];
      if (entry && entry.lvl < 5) { entry.lvl++; VR.Audio.levelup(); }
    } else {
      run.upcount[up.id] = (run.upcount[up.id] || 0) + 1;
      recalcPlayer();
      if (up.onTake) up.onTake(p);
    }
    run.pending = Math.max(0, run.pending - 1);
    run.offers = [];
    G.state = 'play';
    VR.Music.duck(false);
    VR.Audio.pickup();
    maybeOpenScreen();
  }

  function openWeaponPick() {
    const run = G.run;
    if (!run) return false;
    const owned = G.p.weapons.map(function (w) { return w.id; });
    const pool = S.weapons.filter(function (id) { return owned.indexOf(id) < 0; });
    if (!pool.length || G.p.weapons.length >= 3) {
      run.pendingWeapon = 0;
      return false;
    }
    // 3 случайных варианта
    const offers = [];
    const copy = pool.slice();
    while (offers.length < 3 && copy.length) {
      offers.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    run.weaponOffers = offers;
    G.state = 'weapon';
    mouse.down = false;
    VR.Music.duck(true);
    VR.Audio.levelup();
    return true;
  }

  function pickWeapon(i) {
    const run = G.run;
    if (!run || G.state !== 'weapon') return;
    const id = run.weaponOffers[i];
    if (!id) return;
    G.p.weapons.push({ id: id, lvl: 1, t: 0 });
    run.weaponOffers = [];
    run.pendingWeapon = Math.max(0, run.pendingWeapon - 1);
    G.state = 'play';
    VR.Music.duck(false);
    VR.Audio.levelup();
    toast('НОВОЕ ОРУЖИЕ: ' + VR.WEAPONS[id].name, VR.WEAPONS[id].color);
    maybeOpenScreen();
  }

  function openRelicPick() {
    const run = G.run;
    if (!run) return false;
    const pool = VR.RELICS.filter(function (r) { return run.relics.indexOf(r.id) < 0; });
    if (!pool.length) { run.pendingRelic = 0; return false; }
    const offers = [];
    const copy = pool.slice();
    while (offers.length < 3 && copy.length) {
      offers.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0].id);
    }
    run.relicOffers = offers;
    G.state = 'relic';
    mouse.down = false;
    VR.Music.duck(true);
    VR.Audio.levelup();
    return true;
  }

  function pickRelic(i) {
    const run = G.run;
    if (!run || G.state !== 'relic') return;
    const id = run.relicOffers[i];
    if (!id) return;
    run.relics.push(id);
    S.stats.totalRelics = (S.stats.totalRelics || 0) + 1;
    markCodex('r', id);
    if (run.relics.length > (S.stats.maxRelics || 0)) S.stats.maxRelics = run.relics.length;
    recalcPlayer();
    run.relicOffers = [];
    run.pendingRelic = Math.max(0, run.pendingRelic - 1);
    G.state = 'play';
    VR.Music.duck(false);
    VR.Audio.levelup();
    const rel = VR.RELIC_BY_ID[id];
    toast('РЕЛИКВИЯ: ' + rel.name, rel.color);
    maybeOpenScreen();
  }

  function maybeOpenScreen() {
    if (G.state !== 'play') return;
    const run = G.run;
    if (!run) return;
    if (run.pending > 0) { openLevelUp(); return; }
    if (run.pendingWeapon > 0) { if (!openWeaponPick()) maybeOpenScreen(); return; }
    if (run.pendingRelic > 0) { if (!openRelicPick()) maybeOpenScreen(); return; }
  }

  /* ================= СМЕРТЬ / ДОСТИЖЕНИЯ ================= */
  function liveStats() {
    const s = Object.assign({}, S.stats);
    if (G.run && (G.state === 'play' || G.state === 'pause' || G.state === 'levelup' ||
      G.state === 'weapon' || G.state === 'relic')) {
      s.kills = (s.kills || 0) + G.run.kills;
      s.bosses = (s.bosses || 0) + G.run.bosses;
      s.bestWave = Math.max(s.bestWave || 0, G.run.wave);
      s.maxCombo = Math.max(s.maxCombo || 0, G.run.combo);
    }
    return s;
  }

  function checkAch() {
    if (!S.ach) S.ach = {};
    const stt = liveStats();
    const unlocked = [];
    for (let i = 0; i < VR.ACH.length; i++) {
      const a = VR.ACH[i];
      if (S.ach[a.id]) continue;
      let ok = false;
      try { ok = !!a.check(stt, S, G.run); } catch (e) { ok = false; }
      if (ok) {
        S.ach[a.id] = true;
        S.cores += a.reward;
        unlocked.push(a);
      }
    }
    if (unlocked.length) {
      VR.writeSave(S);
      for (let i = 0; i < unlocked.length; i++) {
        toast('ДОСТИЖЕНИЕ: ' + unlocked[i].name + '  +' + unlocked[i].reward, '#ffcf5c');
      }
      VR.Audio.levelup();
    }
    return unlocked.length;
  }

  function die() {
    const p = G.p, run = G.run;
    if (!p || !p.alive) return;
    p.alive = false;
    addParts(p.x, p.y, 46, '#7df9ff', 210, 0.9, 2);
    addParts(p.x, p.y, 20, '#ff4d6d', 140, 1.1, 2);
    ripple(p.x, p.y, 60, '#7df9ff');
    addDecal(p.x, p.y, 24, '#7df9ff');
    G.run.shake = 13;
    VR.Audio.death();
    VR.Music.setTrack('death');
    if (run.relics.length > (S.stats.maxRelics || 0)) S.stats.maxRelics = run.relics.length;

    const base = 4 + run.wave * 6 + run.kills * 0.3 + run.bosses * 35 + Math.floor(run.score * 0.005);
    let mul = (p.st.coreMul || 1) * (run.abandoned ? 0.5 : 1);
    mul *= 1 + (S.threat || 0) * 0.25;
    if (run.mod) mul *= run.mod.cores || 1;
    const gained = Math.max(1, Math.floor((run.cores + base) * mul));
    const prevBest = S.stats.bestWave || 0;
    run.results = {
      gained: gained, wave: run.wave, kills: run.kills, bosses: run.bosses,
      time: run.time, score: run.score, level: run.level,
      newBest: run.wave > prevBest, prevBest: prevBest,
      relics: run.relics.length, threat: S.threat || 0, daily: !!run.mod
    };
    S.cores += gained;
    S.stats.bestWave = Math.max(S.stats.bestWave || 0, run.wave);
    S.stats.kills = (S.stats.kills || 0) + Math.max(0, run.kills - (run.statsCommittedKills || 0));
    S.stats.bosses = (S.stats.bosses || 0) + Math.max(0, run.bosses - (run.statsCommittedBosses || 0));
    S.stats.bestScore = Math.max(S.stats.bestScore || 0, run.score);
    S.stats.time = (S.stats.time || 0) + Math.max(0, run.time - (run.statsCommittedTime || 0));
    VR.writeSave(S);
    G.state = 'dead';
    document.body.className = 'ui';
    G.deadT = 1.15;
    G.fade = 0;
    checkAch();
  }

  /* ================= СЛУЖЕБНОЕ ================= */
  function devUnlockAll() {
    S.cores = Math.max(S.cores || 0, 50000);
    S.weapons = VR.WEAPON_LIST.slice();
    S.chars = VR.CHAR_LIST.slice();
    S.meta = {};
    VR.META.forEach(function (m) { S.meta[m.id] = m.max; });
    S.ach = {};
    VR.ACH.forEach(function (a) { S.ach[a.id] = true; });
    S.story = {};
    Object.keys(VR.STORY).forEach(function (k) { S.story[k] = true; });
    S.codex = { w: {}, e: {}, b: {}, r: {} };
    VR.WEAPON_LIST.forEach(function (id) { S.codex.w[id] = true; });
    Object.keys(VR.ENEMIES).forEach(function (id) { S.codex.e[id] = true; });
    VR.BOSSES.forEach(function (b) { S.codex.b[b.id] = true; });
    VR.RELICS.forEach(function (r) { S.codex.r[r.id] = true; });
    const st = S.stats || (S.stats = {});
    st.bestWave = Math.max(st.bestWave || 0, 30);
    st.kills = Math.max(st.kills || 0, 5000);
    st.bosses = Math.max(st.bosses || 0, 4);
    st.runs = Math.max(st.runs || 0, 25);
    st.maxCombo = Math.max(st.maxCombo || 0, 30);
    st.maxRelics = Math.max(st.maxRelics || 0, 6);
    st.totalRelics = Math.max(st.totalRelics || 0, VR.RELICS.length);
    st.closed = Math.max(st.closed || 0, 1);
    st.opened = Math.max(st.opened || 0, 1);
    st.won = Math.max(st.won || 0, 2);
    st.bestScore = Math.max(st.bestScore || 0, 50000);
    S.seenIntro = true;
    if (VR.WEAPON_LIST.indexOf(S.selW) < 0) S.selW = VR.WEAPON_LIST[0];
    if (VR.CHAR_LIST.indexOf(S.selC) < 0) S.selC = VR.CHAR_LIST[0];
    VR.writeSave(S);
    if (G.state === 'intro') {
      G.state = 'menu';
      G.run = null;
      G.p = null;
      document.body.className = 'ui';
      if (VR.Music) VR.Music.setTrack('menu');
    }
    toast('ВСЁ ОТКРЫТО', '#ffcf5c');
    VR.Audio.levelup();
  }

  /* ================= КОМАНДЫ ================= */
  G.startRun = startRun;
  G.startDaily = function () { startRun(true); };
  G.toMenu = function () {
    G.state = 'menu';
    G.run = null;
    G.p = null;
    document.body.className = 'ui';
    G._resetAsk = false;
    VR.Music.setTrack('menu');
    VR.Music.duck(false);
    VR.Audio.uiClick();
  };
  G.openLoadout = function () {
    G.run = null;
    G.p = null;
    G.state = 'loadout';
    document.body.className = 'ui';
    VR.Music.setTrack('menu');
    VR.Audio.uiClick();
  };
  G.openLab = function () { G.state = 'lab'; document.body.className = 'ui'; VR.Music.setTrack('menu'); VR.Audio.uiClick(); };
  G.openHelp = function () { G.state = 'help'; document.body.className = 'ui'; VR.Audio.uiClick(); };
  G.openAch = function () { G.state = 'ach'; document.body.className = 'ui'; VR.Audio.uiClick(); };
  G.openSettings = function () { G.state = 'settings'; document.body.className = 'ui'; G._resetAsk = false; VR.Audio.uiClick(); };
  G.openCodex = function () { G.state = 'codex'; document.body.className = 'ui'; VR.Audio.uiClick(); };
  G.advanceIntro = advanceIntro;
  G.continueEndless = continueEndless;
  G.dismissStory = dismissStory;
  G.storyNext = storyNext;
  G.openFinale = openFinale;
  G.chooseEnding = chooseEnding;
  G.resume = resumeRun;
  G.pause = function () {
    if (G.state === 'play') {
      G.state = 'pause';
      mouse.down = false;
      VR.Music.duck(true);
    }
  };
  G.retry = function () { startRun(G.dailyMode); };
  G.abandon = function () { if (G.run) G.run.abandoned = true; die(); };
  G.toggleSound = toggleSound;
  G.buyMeta = buyMeta;
  G.unlockWeapon = unlockWeapon;
  G.unlockChar = unlockChar;
  G.pickOffer = pickOffer;
  G.pickWeapon = pickWeapon;
  G.pickRelic = pickRelic;
  G.checkAch = checkAch;
  G.weaponStats = weaponStats;
  G.setSetting = function (k, v) {
    if (!S.settings) S.settings = {};
    S.settings[k] = v;
    if ((k === 'music' || k === 'sfx') && !S.sound) {
      S.sound = true;
      VR.Audio.init();
      VR.Audio.on = true;
      VR.Audio.setMuted(false);
    }
    VR.writeSave(S);
    applySettings();
    VR.Audio.uiClick();
  };
  G.toggleSetting = function (k) {
    if (!S.settings) S.settings = {};
    G.setSetting(k, S.settings[k] ? 0 : 1);
  };
  G.fullscreen = function () {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    } catch (e) { }
  };
  G.setThreat = function (n) {
    if ((S.stats.bestWave || 0) < 10) return;
    S.threat = Math.max(0, Math.min(5, n));
    VR.writeSave(S);
    VR.Audio.uiClick();
  };
  G.clearSave = function () {
    try { localStorage.removeItem('neonvoid_save_v1'); } catch (e) { }
    location.reload();
  };

  function toggleSound() {
    S.sound = !S.sound;
    VR.writeSave(S);
    VR.Audio.init();
    VR.Audio.on = S.sound;
    VR.Audio.setMuted(!S.sound);
    if (S.sound) VR.Audio.uiClick();
  }

  function buyMeta(id) {
    const meta = VR.META.filter(function (m) { return m.id === id; })[0];
    if (!meta) return;
    const lv = S.meta[id] || 0;
    if (lv >= meta.max) return;
    const cost = meta.cost(lv);
    if (S.cores < cost) { VR.Audio.tone(180, 0.12, 'square', 0.12, 90); return; }
    S.cores -= cost;
    S.meta[id] = lv + 1;
    VR.writeSave(S);
    VR.Audio.pickup();
    VR.Audio.tone(700, 0.08, 'triangle', 0.12, 1100);
    checkAch();
  }

  function unlockWeapon(id) {
    const w = VR.WEAPONS[id];
    if (!w || S.weapons.indexOf(id) >= 0) return;
    if (S.cores < w.cost) { VR.Audio.tone(180, 0.12, 'square', 0.12, 90); return; }
    S.cores -= w.cost;
    S.weapons.push(id);
    S.selW = id;
    markCodex('w', id);
    VR.writeSave(S);
    VR.Audio.levelup();
    checkAch();
  }

  function unlockChar(id) {
    const c = VR.CHARS[id];
    if (!c || S.chars.indexOf(id) >= 0) return;
    if (S.cores < c.cost) { VR.Audio.tone(180, 0.12, 'square', 0.12, 90); return; }
    S.cores -= c.cost;
    S.chars.push(id);
    S.selC = id;
    VR.writeSave(S);
    VR.Audio.levelup();
    checkAch();
  }

  /* ================= ОБНОВЛЕНИЕ ================= */
  function update(dt) {
    const run = G.run, p = G.p;
    if (!run || !p) return;
    if (run.phase === 'story' && run.story) {
      run.story.t += dt;
      updateParts(dt);
      return;
    }
    run.time += dt;
    if (run.introT > 0) {
      run.introT -= dt;
      updateParts(dt);
      if (run.introT <= 0) run.introBoss = null;
      return;
    }
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 40);
    if (run.hitstop > 0) { run.hitstop -= dt; return; }
    if (run.banner) { run.banner.t -= dt; if (run.banner.t <= 0) run.banner = null; }
    if (run.tipT > 0) run.tipT -= dt;
    if (run.hpBarkT > 0) run.hpBarkT -= dt;
    for (let i = run.barks.length - 1; i >= 0; i--) {
      run.barks[i].t -= dt;
      if (run.barks[i].t <= 0) run.barks.splice(i, 1);
    }
    if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) run.combo = 0; }

    updatePlayer(dt);
    updateWeapons(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updateEBullets(dt);
    updateDrops(dt);
    updateOrbs(dt);
    updateAura(dt);
    updateParts(dt);
    updateSpawns(dt);
    updateWave(dt);
    maybeOpenScreen();
  }

  /* ================= КАДР ================= */
  let lastT = performance.now();
  let prevState = 'menu';
  const FADE_STATES = { menu: 1, loadout: 1, lab: 1, ach: 1, help: 1, settings: 1, codex: 1, dead: 1, ending: 1 };

  function frame(now) {
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    G.dt = dt;
    G.t += dt;
    G.uiT += dt;
    if (G.fade > 0) G.fade = Math.max(0, G.fade - dt * 3.2);

    if (G.state !== prevState) {
      if (FADE_STATES[G.state] || FADE_STATES[prevState]) G.fade = 1;
      prevState = G.state;
      G.stateT = G.uiT;
      const inset = (G.state === 'play' || G.state === 'pause' ||
        G.state === 'levelup' || G.state === 'weapon' || G.state === 'relic');
      if (inset === canvasFull) {
        canvasFull = !inset;
        applyCanvasMode(canvasFull);
      }
    }

    // курсор скрыт только в активном бою, где рисуется свой прицел
    const hideCursor = G.state === 'play' && !(G.run && G.run.phase === 'story');
    const bodyClass = hideCursor ? 'playing' : 'ui';
    if (document.body.className !== bodyClass) document.body.className = bodyClass;

    updateCam(dt);

    try {
      const st = G.state;
      if (st === 'play') update(dt);
      else if (st === 'dead' && G.run) {
        if (G.deadT > 0) G.deadT -= dt;
        updateParts(dt * (G.deadT > 0 ? 0.35 : 1));
      }
      else if (st === 'ending') { G.endingT += dt; }
      else if (st === 'menu' || st === 'loadout' || st === 'lab' || st === 'help' ||
        st === 'ach' || st === 'settings' || st === 'codex' || st === 'intro') {
        if (G.updateMenu) G.updateMenu(dt);
        if (st === 'intro') G.introT += dt;
      }

      // тосты
      for (let i = G.toasts.length - 1; i >= 0; i--) {
        G.toasts[i].t -= dt;
        if (G.toasts[i].t <= 0) G.toasts.splice(i, 1);
      }

      if (G.render) G.render();
    } catch (err) {
      if (window.console && console.error) console.error(err);
    }

    requestAnimationFrame(frame);
  }

  /* ================= СЛУЖЕБНОЕ ================= */
  G.B = B;
  G.uiTransform = function () { u.setTransform(UIK, 0, 0, UIK, UX0 * DPR, UY0 * DPR); };
  G.uiClear = function () { u.setTransform(1, 0, 0, 1, 0, 0); u.clearRect(0, 0, uc.width, uc.height); };
  G.helpers = {
    addParts: addParts, ripple: ripple, gainXp: gainXp,
    startWave: startWave, findSpawnPos: findSpawnPos, toast: toast,
    openLevelUp: openLevelUp, openWeaponPick: openWeaponPick, openRelicPick: openRelicPick,
    checkAch: checkAch, finishRun: openFinale, bark: bark
  };
  G.orbPositions = orbPositions;

  layout();
  document.body.className = 'ui';
  requestAnimationFrame(frame);
})();
