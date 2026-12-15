/* ===================================================================
   НЕОН БЕЗДНА — аудиодвижок.
   Синтезированный саундтрек (адаптивный: меню / бой / босс / смерть)
   и полный набор звуковых эффектов. Без внешних файлов.
   =================================================================== */
(function () {
  'use strict';
  const VR = window.VR;

  /* ---------- утилиты ---------- */
  function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function makeIR(ac, seconds, decay) {
    const rate = ac.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const k = 1 - i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(k, decay) * (i < rate * 0.01 ? 0.35 : 1);
      }
    }
    return buf;
  }

  function shaper(ac, amount) {
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    const ws = ac.createWaveShaper();
    ws.curve = curve;
    ws.oversample = '2x';
    return ws;
  }

  /* ===================================================================
     МИКШЕР
     =================================================================== */
  const A = VR.Audio = {
    ctx: null,
    master: null,
    comp: null,
    musicBus: null,
    sfxBus: null,
    verb: null,
    verbSend: null,
    delay: null,
    delaySend: null,
    on: true,
    ready: false,
    beat: 0,
    musicScale: 1,
    sfxScale: 1,
    _last: {},
    samples: null,
    samplePool: null,
    ambient: null,

    init: function () {
      if (this.ctx) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ac = new Ctx();
        this.ctx = ac;

        this.comp = ac.createDynamicsCompressor();
        this.comp.threshold.value = -16;
        this.comp.knee.value = 22;
        this.comp.ratio.value = 7;
        this.comp.attack.value = 0.004;
        this.comp.release.value = 0.28;
        this.comp.connect(ac.destination);

        this.master = ac.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.comp);

        this.musicBus = ac.createGain();
        this.musicBus.gain.value = 0.0001;
        this.pump = ac.createGain();
        this.pump.gain.value = 1;
        this.musicBus.connect(this.pump);
        this.pump.connect(this.master);

        this.sfxBus = ac.createGain();
        this.sfxBus.gain.value = 0.75 * this.sfxScale;
        this.sfxBus.connect(this.master);

        this.verb = ac.createConvolver();
        this.verb.buffer = makeIR(ac, 2.2, 2.8);
        this.verbSend = ac.createGain();
        this.verbSend.gain.value = 0.34;
        this.verbSend.connect(this.verb);
        this.verb.connect(this.master);

        this.delay = ac.createDelay(1.0);
        this.delay.delayTime.value = 0.33;
        const fb = ac.createGain();
        fb.gain.value = 0.3;
        const dlp = ac.createBiquadFilter();
        dlp.type = 'lowpass';
        dlp.frequency.value = 2400;
        this.delaySend = ac.createGain();
        this.delaySend.gain.value = 0.26;
        this.delay.connect(dlp);
        dlp.connect(fb);
        fb.connect(this.delay);
        dlp.connect(this.delaySend);
        this.delaySend.connect(this.master);

        this.ready = true;
        if (!this.on) this.master.gain.value = 0.0001;
        this.loadSamples();
        const self = this;
        setInterval(function () {
          VR.Music.tick();
          if (self.beat > 0) self.beat = Math.max(0, self.beat - 0.06);
        }, 26);

        if (VR.Music) VR.Music.onContext();
      } catch (e) {
        this.ctx = null;
      }
    },

    resume: function () {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    setVolumes: function (music01, sfx01) {
      this.musicScale = Math.max(0, Math.min(1, music01));
      this.sfxScale = Math.max(0, Math.min(1, sfx01));
      if (!this.ready || !this.ctx) return;
      this.sfxBus.gain.setTargetAtTime(0.75 * this.sfxScale, this.ctx.currentTime, 0.05);
      if (this.ambient) this.ambient.volume = this.on ? 0.06 * this.sfxScale : 0;
      VR.Music.applyGain(VR.Music.baseGain || 0.58);
    },

    setMuted: function (m) {
      this.on = !m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(m ? 0.0001 : 0.85, this.ctx.currentTime, 0.05);
      }
      if (this.ambient) {
        this.ambient.volume = this.on ? 0.06 * this.sfxScale : 0;
        if (m) {
          this.ambient.pause();
        } else if (this.ambient.paused) {
          const p = this.ambient.play();
          if (p && p.catch) p.catch(function () { });
        }
      }
    },

    /* ---------- низкоуровневые голоса ---------- */
    tone: function (f, dur, type, vol, slideTo, delay) {
      if (!this.on || !this.ctx) return;
      const ac = this.ctx, t = ac.currentTime + (delay || 0);
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(Math.max(20, f), t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol || 0.15), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sfxBus);
      o.start(t); o.stop(t + dur + 0.03);
    },

    noise: function (dur, vol, freqHz, delay) {
      if (!this.on || !this.ctx) return;
      const ac = this.ctx, t = ac.currentTime + (delay || 0);
      const len = Math.floor(ac.sampleRate * Math.max(0.05, dur));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(freqHz || 1400, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(80, (freqHz || 1400) * 0.25), t + dur);
      f.Q.value = 0.8;
      const g = ac.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.sfxBus);
      src.start(t); src.stop(t + dur + 0.02);
    },

    _gate: function (key, ms) {
      const now = performance.now();
      if (this._last[key] && now - this._last[key] < ms) return false;
      this._last[key] = now;
      return true;
    },

    loadSamples: function () {
      if (this.samples) return;
      const names = [
        'blaster', 'shotgun', 'smg', 'rail', 'rocket', 'laser', 'tesla', 'plasma',
        'mines', 'boomerang', 'hit', 'kill', 'explosion', 'dash', 'click', 'back',
        'confirm', 'error', 'pickup', 'shield', 'heal', 'wave', 'boss', 'death',
        'ambient', 'alarm', 'victory'
      ];
      this.samples = {};
      this.samplePool = {};
      for (let i = 0; i < names.length; i++) {
        try {
          const a = new Audio('assets/sfx/' + names[i] + '.ogg');
          a.preload = 'auto';
          a.volume = 0;
          this.samples[names[i]] = a;
          this.samplePool[names[i]] = [a];
        } catch (e) { }
      }
      try {
        const amb = new Audio('assets/sfx/ambient.ogg');
        amb.preload = 'auto';
        amb.loop = true;
        amb.volume = this.on ? 0.06 * this.sfxScale : 0;
        this.ambient = amb;
        if (this.on) {
          const p = amb.play();
          if (p && p.catch) p.catch(function () { });
        }
      } catch (e) { }
    },

    playSample: function (name, vol, rate, maxMs) {
      if (!this.on || !this.samplePool) return false;
      const base = this.samples[name];
      if (!base || base.error) return false;
      const pool = this.samplePool[name] || (this.samplePool[name] = [base]);
      let a = null;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].paused || pool[i].ended) { a = pool[i]; break; }
      }
      if (!a && pool.length < 6) {
        try {
          a = new Audio(base.src);
          a.preload = 'auto';
          pool.push(a);
        } catch (e) { a = null; }
      }
      if (!a) a = pool[0];
      if (a.error) return false;
      if (a.readyState < 2) {
        if (base.readyState >= 2) a = base;
        else return false;
      }
      try {
        a.pause();
        a.currentTime = 0;
        a.playbackRate = rate || 1;
        a.volume = Math.max(0, Math.min(1, vol * this.sfxScale));
        a._token = (a._token || 0) + 1;
        const tok = a._token;
        const p = a.play();
        if (p && p.catch) p.catch(function () { });
        if (maxMs) {
          const fadeMs = Math.min(140, Math.max(40, maxMs * 0.3));
          setTimeout(function () {
            if (a._token !== tok) return;
            const v0 = a.volume;
            const steps = 5;
            let n = 0;
            const iv = setInterval(function () {
              if (a._token !== tok) { clearInterval(iv); return; }
              n++;
              a.volume = Math.max(0, v0 * (1 - n / steps));
              if (n >= steps) {
                clearInterval(iv);
                try { a.pause(); } catch (e) { }
              }
            }, fadeMs / steps);
          }, Math.max(0, maxMs - fadeMs));
        }
        return true;
      } catch (e) {
        return false;
      }
    },

    /* ---------- оружие ---------- */
    shoot: function (kind) {
      if (!this.on || !this.ctx) return;
      if (!this._gate('shoot', 22)) return;
      const sample = ['blaster', 'shotgun', 'smg', 'rail', 'rocket', 'laser', 'tesla', 'plasma'].indexOf(kind) >= 0
        ? kind : (kind === 'mines' ? 'mines' : (kind === 'boomerang' ? 'boomerang' : 'blaster'));
      const cut = { smg: 150, laser: 150, blaster: 220, shotgun: 520, rail: 640, plasma: 640, rocket: 720, tesla: 480, mines: 520, boomerang: 420 }[sample] || 500;
      if (this.playSample(sample, 0.38, 0.94 + Math.random() * 0.12, cut)) return;
      const ac = this.ctx, t = ac.currentTime;
      if (kind === 'rail') {
        this.tone(1500, 0.22, 'sawtooth', 0.13, 140);
        this.tone(760, 0.18, 'triangle', 0.08, 90);
        this.noise(0.1, 0.1, 3200);
      } else if (kind === 'shotgun') {
        this.noise(0.16, 0.24, 900);
        this.tone(150, 0.13, 'square', 0.13, 55);
      } else if (kind === 'rocket') {
        this.tone(300, 0.2, 'sawtooth', 0.12, 70);
        this.noise(0.14, 0.12, 700);
      } else if (kind === 'smg') {
        this.tone(920, 0.04, 'square', 0.06, 620);
        this.noise(0.03, 0.05, 2600);
      } else if (kind === 'laser') {
        this.tone(1700, 0.055, 'sine', 0.07, 800);
        this.tone(2400, 0.04, 'triangle', 0.04, 1100);
      } else if (kind === 'tesla') {
        this.tone(600, 0.09, 'sawtooth', 0.07, 1800);
        this.noise(0.06, 0.06, 4000);
      } else if (kind === 'plasma') {
        this.tone(420, 0.16, 'sine', 0.1, 180);
        this.tone(840, 0.12, 'triangle', 0.05, 320);
      } else {
        this.tone(880, 0.05, 'square', 0.08, 380);
        this.noise(0.035, 0.05, 2400);
      }
    },

    hit: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('hit', 45)) return;
      if (this.playSample('hit', 0.3, 0.92 + Math.random() * 0.16, 220)) return;
      this.tone(420, 0.035, 'square', 0.05, 240);
      this.noise(0.03, 0.05, 3000);
    },

    crit: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('crit', 60)) return;
      if (this.playSample('hit', 0.42, 1.3 + Math.random() * 0.1, 220)) return;
      this.tone(1400, 0.06, 'square', 0.07, 700);
      this.tone(2100, 0.05, 'triangle', 0.05, 1200);
    },

    kill: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('kill', 45)) return;
      if (this.playSample('kill', 0.38, 0.9 + Math.random() * 0.16, 400)) return;
      this.noise(0.12, 0.13, 1600);
      this.tone(300, 0.09, 'triangle', 0.06, 90);
    },

    boom: function (big) {
      if (!this.on || !this.ctx) return;
      if (!this._gate(big ? 'boomBig' : 'boom', big ? 260 : 110)) return;
      if (this.playSample('explosion', big ? 0.32 : 0.16, big ? 0.78 : 0.9, big ? 1100 : 560)) return;
      const ac = this.ctx, t = ac.currentTime;
      const dur = big ? 0.7 : 0.3;
      const src = ac.createBufferSource();
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const k = 1 - i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(k, 1.6);
      }
      src.buffer = buf;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(big ? 900 : 1200, t);
      lp.frequency.exponentialRampToValueAtTime(60, t + dur);
      const g = ac.createGain();
      g.gain.value = big ? 0.28 : 0.14;
      src.connect(lp); lp.connect(g);
      g.connect(this.sfxBus);
      if (this.verbSend) g.connect(this.verbSend);
      src.start(t); src.stop(t + dur);

      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(big ? 110 : 150, t);
      o.frequency.exponentialRampToValueAtTime(32, t + dur * 0.9);
      og.gain.setValueAtTime(big ? 0.28 : 0.15, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(og); og.connect(this.sfxBus);
      o.start(t); o.stop(t + dur);
    },

    hurt: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('hit', 0.5, 0.62, 380)) {
        this.playSample('death', 0.22, 0.8, 380);
        return;
      }
      const ac = this.ctx, t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g); g.connect(this.sfxBus);
      if (this.verbSend) g.connect(this.verbSend);
      o.start(t); o.stop(t + 0.34);
      this.noise(0.18, 0.18, 620);
    },

    pickup: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('pick', 35)) return;
      if (this.playSample('pickup', 0.34, 1 + Math.random() * 0.06, 260)) return;
      this.tone(880, 0.06, 'triangle', 0.07, 1320);
    },

    heal: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('heal', 90)) return;
      if (this.playSample('heal', 0.32, 1, 700)) return;
      this.tone(freq(76), 0.1, 'sine', 0.08);
      this.tone(freq(83), 0.14, 'sine', 0.06, null, 0.06);
    },

    core: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('core', 45)) return;
      if (this.playSample('pickup', 0.36, 1.32, 320)) return;
      this.tone(1200, 0.05, 'triangle', 0.07, 1600);
    },

    levelup: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('confirm', 0.42, 1, 900)) return;
      const notes = [72, 76, 79, 84];
      for (let i = 0; i < notes.length; i++) {
        this.tone(freq(notes[i]), 0.16, 'triangle', 0.1, 0, i * 0.085);
        this.tone(freq(notes[i]) * 2, 0.1, 'sine', 0.04, 0, i * 0.085);
      }
    },

    dash: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('dash', 0.4, 1.15, 240)) return;
      const ac = this.ctx, t = ac.currentTime;
      const len = Math.floor(ac.sampleRate * 0.2);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3;
      bp.frequency.setValueAtTime(500, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.16);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      src.connect(bp); bp.connect(g); g.connect(this.sfxBus);
      src.start(t); src.stop(t + 0.2);
    },

    shield: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('shield', 0.4, 1, 500)) return;
      this.tone(1200, 0.1, 'sine', 0.12, 500);
      this.tone(1800, 0.14, 'triangle', 0.06, 900);
    },

    uiClick: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('click', 0.24, 1, 220)) return;
      this.tone(660, 0.05, 'square', 0.06, 880);
    },

    uiHover: function () {
      if (!this.on || !this.ctx) return;
      if (!this._gate('hover', 60)) return;
      if (this.playSample('click', 0.07, 1.25, 120)) return;
      this.tone(1100, 0.03, 'sine', 0.03, 1300);
    },

    bossRoar: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('boss', 0.6, 0.7, 1900)) {
        this.playSample('alarm', 0.22, 0.8, 700);
        return;
      }
      const ac = this.ctx, t = ac.currentTime;
      const o = ac.createOscillator();
      const o2 = ac.createOscillator();
      const lp = ac.createBiquadFilter();
      const g = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'square';
      o.frequency.setValueAtTime(78, t);
      o.frequency.linearRampToValueAtTime(112, t + 0.4);
      o.frequency.exponentialRampToValueAtTime(46, t + 1.5);
      o2.frequency.setValueAtTime(39, t);
      o2.frequency.exponentialRampToValueAtTime(24, t + 1.5);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 1.4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(lp); o2.connect(lp); lp.connect(g);
      g.connect(this.sfxBus);
      if (this.verbSend) g.connect(this.verbSend);
      o.start(t); o2.start(t); o.stop(t + 1.65); o2.stop(t + 1.65);
      this.noise(0.9, 0.16, 400);
    },

    waveStart: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('wave', 0.38, 0.95, 900)) return;
      this.tone(freq(45), 0.18, 'square', 0.09);
      this.tone(freq(52), 0.22, 'square', 0.09, 0, 0.12);
      this.tone(freq(57), 0.3, 'triangle', 0.07, 0, 0.24);
    },

    waveClear: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('victory', 0.36, 1, 1000)) return;
      this.tone(freq(64), 0.14, 'triangle', 0.1);
      this.tone(freq(69), 0.16, 'triangle', 0.1, 0, 0.1);
      this.tone(freq(76), 0.3, 'triangle', 0.1, 0, 0.2);
    },

    death: function () {
      if (!this.on || !this.ctx) return;
      if (this.playSample('death', 0.62, 0.9, 1700)) {
        this.playSample('explosion', 0.3, 0.7, 1200);
        return;
      }
      const ac = this.ctx, t = ac.currentTime;
      const o = ac.createOscillator();
      const lp = ac.createBiquadFilter();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 1.4);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 1.4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(lp); lp.connect(g); g.connect(this.sfxBus);
      if (this.verbSend) g.connect(this.verbSend);
      o.start(t); o.stop(t + 1.55);
      this.noise(0.8, 0.24, 800);
    },

    /* совместимость со старым кодом */
    click: function () { this.uiClick(); }
  };

  /* ===================================================================
     МУЗЫКА
     =================================================================== */
  const TRACKS = {
    menu: {
      bpm: 82, root: 45, mode: 'minor', bars: 4,
      chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      layers: { pad: 1, arp: 0.55, bass: 0.25, drums: 0.12, lead: 0.0 }
    },
    battle: {
      bpm: 124, root: 45, mode: 'minor', bars: 4,
      chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      layers: { pad: 0.7, arp: 0.75, bass: 1, drums: 1, lead: 0 }
    },
    boss: {
      bpm: 146, root: 38, mode: 'phrygian', bars: 4,
      chords: [[50, 53, 57], [50, 53, 58], [46, 50, 53], [49, 52, 56]],
      layers: { pad: 0.8, arp: 0.9, bass: 1, drums: 1.15, lead: 0.5 }
    },
    death: {
      bpm: 60, root: 45, mode: 'minor', bars: 4,
      chords: [[57, 60, 64], [57, 60, 63], [56, 59, 63], [57, 60, 64]],
      layers: { pad: 1, arp: 0.1, bass: 0.15, drums: 0, lead: 0 }
    },
    ending: {
      bpm: 66, root: 48, mode: 'major', bars: 4,
      chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
      layers: { pad: 1, arp: 0.3, bass: 0.2, drums: 0, lead: 0.3 }
    }
  };

  const M = VR.Music = {
    track: null,
    name: 'menu',
    step: 0,
    nextTime: 0,
    intensity: 0,
    gainTarget: 0.5,

    onContext: function () {
      if (!A.ready) return;
      this.nextTime = A.ctx.currentTime + 0.1;
      this.applyGain(0.58);
      this.setTrack(this.name, true);
    },

    applyGain: function (v) {
      if (!A.ready) return;
      this.baseGain = v;
      this.gainTarget = v;
      const g = v * (A.musicScale === undefined ? 1 : A.musicScale);
      A.musicBus.gain.setTargetAtTime(g, A.ctx.currentTime, 0.25);
    },

    setIntensity: function (v) {
      this.intensity = Math.max(0, Math.min(1, v));
    },

    setTrack: function (name, immediate) {
      if (!TRACKS[name]) return;
      if (!immediate && name === this.name && this.track) return;
      this.name = name;
      const self = this;
      if (!A.ready) return;
      if (immediate) {
        this.track = TRACKS[name];
        this.step = 0;
        this.nextTime = A.ctx.currentTime + 0.05;
        this.applyGain((name === 'death' || name === 'ending') ? 0.6 : 0.58);
        return;
      }
      // короткое затухание и смена
      this._switchId = (this._switchId || 0) + 1;
      const id = this._switchId;
      A.musicBus.gain.setTargetAtTime(0.0001, A.ctx.currentTime, 0.1);
      setTimeout(function () {
        if (id !== self._switchId) return;
        self.track = TRACKS[name];
        self.step = 0;
        if (A.ctx) self.nextTime = A.ctx.currentTime + 0.08;
        self.applyGain((name === 'death' || name === 'ending') ? 0.6 : 0.58);
      }, 260);    },

    duck: function (ducked) {
      if (!A.ready) return;
      const base = this.baseGain || 0.58;
      const g = ducked ? base * 0.3 : base * (A.musicScale === undefined ? 1 : A.musicScale);
      A.musicBus.gain.setTargetAtTime(g, A.ctx.currentTime, 0.2);
    },

    tick: function () {
      if (!A.ready || !this.track) return;
      const ac = A.ctx;
      if (!ac) return;
      const ahead = 0.18;
      let guard = 0;
      while (this.nextTime < ac.currentTime + ahead && guard++ < 64) {
        this.playStep(ac, A.musicBus, this.step, this.nextTime, this.track, this.intensity);
        this.nextTime += 60 / this.track.bpm / 4;
        this.step = (this.step + 1) % (this.track.bars * 16);
      }
    },

    playStep: function (ac, dest, step, t, tr, inten) {
      const bar = Math.floor(step / 16);
      const s = step % 16;
      const chord = tr.chords[bar % tr.chords.length];
      const L = tr.layers;

      // аккорд-пад раз в такт
      if (s === 0) {
        const pd = 60 / tr.bpm * 4 * 1.02;
        this.pad(ac, dest, t, chord, pd, 0.055 * L.pad, inten);
      }

      // бочка
      if (L.drums > 0) {
        const kickSteps = tr.bpm > 130 ? [0, 4, 8, 12] : [0, 8];
        if (kickSteps.indexOf(s) >= 0) {
          this.kick(ac, dest, t, 0.5 * L.drums);
          if (s === 0) A.beat = 1;
          if (A.pump && A.ctx === ac) {
            const pg = A.pump.gain;
            pg.setValueAtTime(0.52, t);
            pg.linearRampToValueAtTime(1, t + 0.19);
          }
        }
        if (s === 14 && tr.bpm > 130) this.kick(ac, dest, t, 0.28 * L.drums);
        if (s === 4 || s === 12) this.snare(ac, dest, t, 0.28 * L.drums);
        if (s % 2 === 1) this.hat(ac, dest, t, (s % 4 === 3 ? 0.09 : 0.055) * L.drums);
        // филл в конце квадрата
        if (bar === tr.bars - 1 && s >= 13) this.snare(ac, dest, t, 0.12 * L.drums);
        // крэш на старте квадрата
        if (bar === 0 && s === 0) this.crash(ac, dest, t, 0.10 * L.drums);
      }

      // бас
      if (L.bass > 0 && s % 2 === 0) {
        const rootNote = chord[0] - 12;
        const n = (s === 8) ? rootNote + 7 : rootNote;
        this.bass(ac, dest, t, n, 60 / tr.bpm / 2 * 0.9, 0.16 * L.bass);
      }

      // арпеджио
      if (L.arp > 0) {
        const seq = [0, 1, 2, 1];
        const n = chord[seq[(step + bar) % 4]] + 12 + (s % 8 === 6 ? 12 : 0);
        this.pluck(ac, dest, t, n, 60 / tr.bpm / 4 * 1.4, 0.05 * L.arp);
      }

      // лид на боссе
      if (L.lead > 0 && inten > 0.35) {
        if (s === 0 || s === 6 || s === 10) {
          const n = chord[(bar % 3)] + 24;
          this.lead(ac, dest, t, n, 60 / tr.bpm * 0.6, 0.05 * L.lead);
        }
      }
    },

    /* ---------- инструменты ---------- */
    pad: function (ac, dest, t, notes, dur, vol, inten) {
      const g = ac.createGain();
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900 + 900 * (inten || 0);
      lp.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.35);
      g.gain.linearRampToValueAtTime(vol * 0.75, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      lp.connect(g);
      g.connect(dest);
      if (A.verbSend && A.ctx === ac) g.connect(A.verbSend);
      for (let i = 0; i < notes.length; i++) {
        for (let k = 0; k < 2; k++) {
          const o = ac.createOscillator();
          o.type = k === 0 ? 'sawtooth' : 'triangle';
          o.frequency.value = freq(notes[i]);
          o.detune.value = k === 0 ? -7 : 7;
          o.connect(lp);
          o.start(t);
          o.stop(t + dur + 0.05);
        }
      }
    },

    bass: function (ac, dest, t, note, dur, vol) {
      const o = ac.createOscillator();
      const o2 = ac.createOscillator();
      const lp = ac.createBiquadFilter();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o2.type = 'square';
      o.frequency.value = freq(note);
      o2.frequency.value = freq(note - 12);
      lp.type = 'lowpass';
      lp.Q.value = 5;
      lp.frequency.setValueAtTime(200, t);
      lp.frequency.exponentialRampToValueAtTime(760, t + 0.03);
      lp.frequency.exponentialRampToValueAtTime(180, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
      o.start(t); o2.start(t);
      o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
    },

    pluck: function (ac, dest, t, note, dur, vol) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const bp = ac.createBiquadFilter();
      o.type = 'square';
      o.frequency.value = freq(note);
      bp.type = 'lowpass';
      bp.frequency.value = 2600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(bp); bp.connect(g); g.connect(dest);
      if (A.delay && A.ctx === ac) g.connect(A.delay);
      o.start(t); o.stop(t + dur + 0.02);
    },

    lead: function (ac, dest, t, note, dur, vol) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const lp = ac.createBiquadFilter();
      o.type = 'triangle';
      o.frequency.value = freq(note);
      const lfo = ac.createOscillator();
      const lg = ac.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.value = 4;
      lfo.connect(lg); lg.connect(o.detune);
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(dest);
      if (A.delay && A.ctx === ac) g.connect(A.delay);
      if (A.verbSend && A.ctx === ac) g.connect(A.verbSend);
      o.start(t); lfo.start(t);
      o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
    },

    kick: function (ac, dest, t, vol) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + 0.18);
    },

    snare: function (ac, dest, t, vol) {
      const len = Math.floor(ac.sampleRate * 0.14);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 900;
      const g = ac.createGain();
      g.gain.value = vol;
      src.connect(hp); hp.connect(g); g.connect(dest);
      if (A.verbSend) g.connect(A.verbSend);
      src.start(t); src.stop(t + 0.15);

      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
      og.gain.setValueAtTime(vol * 0.7, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(og); og.connect(dest);
      o.start(t); o.stop(t + 0.1);
    },

    hat: function (ac, dest, t, vol) {
      const len = Math.floor(ac.sampleRate * 0.05);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const g = ac.createGain();
      g.gain.value = vol;
      src.connect(hp); hp.connect(g); g.connect(dest);
      src.start(t); src.stop(t + 0.06);
    },

    crash: function (ac, dest, t, vol) {
      const len = Math.floor(ac.sampleRate * 0.9);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5000;
      const g = ac.createGain();
      g.gain.value = vol;
      src.connect(hp); hp.connect(g); g.connect(dest);
      if (A.verbSend && A.ctx === ac) g.connect(A.verbSend);
      src.start(t); src.stop(t + 0.92);
    },

    /* ---------- офлайн-рендер для самопроверки ---------- */
    renderOffline: function (name, seconds, bpmOverride) {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Offline) return Promise.reject(new Error('no offline ctx'));
      const rate = 44100;
      const ac = new Offline(2, Math.floor(rate * seconds), rate);
      const bus = ac.createGain();
      bus.gain.value = 0.5;
      bus.connect(ac.destination);
      const tr = TRACKS[name];
      const bpm = bpmOverride || tr.bpm;
      const local = Object.assign({}, tr, { bpm: bpm });
      const stepDur = 60 / bpm / 4;
      const total = Math.floor(seconds / stepDur);
      for (let i = 0; i < total; i++) {
        this.playStep(ac, bus, i, 0.05 + i * stepDur, local, 0.5);
      }
      return ac.startRendering().then(function (buf) {
        let sum = 0, peak = 0;
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
          const v = d[i];
          sum += v * v;
          if (Math.abs(v) > peak) peak = Math.abs(v);
        }
        return { rms: Math.sqrt(sum / d.length), peak: peak, seconds: seconds };
      });
    }
  };
})();
