/**
 * 《观自在境》4.1 — 佛家清净胜地环境音 + 独立打坐诵经堂真人读诵引擎
 * 无任何人群嘈杂声，纯粹呈现：苍山清风、远林鸟鸣、偶发檐角铜铃与远山隐约清磬；
 * 真人法师读诵仅在「梵音诵经堂」内由居士自主开启跟诵（非 AI 合成音）。
 */

import { assetUrl } from './config.js?v=1';

const MUTE_STORAGE_KEY = 'guanyin_sanctuary_muted_v1';
const AMBIENCE_STORAGE_KEY = 'guanyin_sanctuary_ambience_v1';

/**
 * 七重道场专属空间声景与禅意环境音乐配置（各重独立分层，手机与电脑听感一致）
 * birds: 远林鸟鸣 | spring: 山泉细流（仅第二重古门钟亭专属）
 * wind: 松涛微风 | windFreq: 空间滤波截止频率
 * drone: 云海/静室暖调和声底 | solemn: 第四重观音大殿低沉肃穆庄严共鸣
 */
const REALM_AUDIO_PROFILES = {
  panorama:  { birds: 0.18, spring: 0.00, wind: 0.068, windFreq: 380, drone: 0.046, solemn: 0.000, zenMode: 'panorama' },
  gate:      { birds: 0.10, spring: 0.22, wind: 0.048, windFreq: 350, drone: 0.000, solemn: 0.000, zenMode: 'gate' },
  pond:      { birds: 0.00, spring: 0.00, wind: 0.022, windFreq: 220, drone: 0.024, solemn: 0.000, zenMode: 'pond' },
  sanctuary: { birds: 0.00, spring: 0.00, wind: 0.008, windFreq: 190, drone: 0.000, solemn: 0.044, zenMode: 'sanctuary' },
  chant:     { birds: 0.00, spring: 0.00, wind: 0.012, windFreq: 145, drone: 0.022, solemn: 0.030, zenMode: 'chant' },
  copy:      { birds: 0.00, spring: 0.00, wind: 0.016, windFreq: 195, drone: 0.016, solemn: 0.000, zenMode: 'copy' },
  hut:       { birds: 0.08, spring: 0.00, wind: 0.052, windFreq: 320, drone: 0.024, solemn: 0.000, zenMode: 'hut' },
};

class ZenAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambienceBus = null;
    this.effectsBus = null;
    this.ambienceCues = null;
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      this.ambienceEnabled = localStorage.getItem(AMBIENCE_STORAGE_KEY) !== '0';
    } catch {
      this.muted = false;
      this.ambienceEnabled = true;
    }
    this.ambienceStarted = false;
    this._bellDuckTimer = null;
    this._bellDucking = false;
    this.currentRealmId = 'panorama';
    this._bgSuspended = false;
    this._fallbackPool = new Map();

    // 多轨环境音总线（全部接入 Web Audio GainNode，确保 iOS/Android 手机音量淡入淡出与开关 100% 生效）
    this.birdsTrack = null;
    this.birdsGain = null;
    this.springAmbienceTrack = null;
    this.springGain = null;
    this._trackRampTimer = null;
    this.windNoiseNode = null;
    this.windFilter = null;
    this.windGain = null;
    this.droneGain = null;
    this.droneOscs = [];
    this.solemnGain = null;
    this.solemnOscs = [];
    this.ambientPulseTimer = null;
    this._arrivalCueTimer = null;
    this._guqinDuckUntil = 0;

    // 诵经堂专用播放器 + AI 逐字跟诵外部闪避态
    this.chantAudio = new Audio();
    this.chantAudio.preload = 'auto';
    this.isChantingRoomPlaying = false;
    this.chantRequested = false;
    this._chantRequest = 0;
    this._chantUrl = '';
    this._chantBlobs = new Map();
    this._chantReady = Promise.resolve(false);
    this.chantAudio.muted = this.muted;
    this.externalChantActive = false;

    // 真实实录法器与自然采样缓冲（木鱼 + 大铜钟 + 山泉 + 檐角铜铃）
    this.muyuBuffer = null;
    this.muyuLoading = false;
    this.bellBuffer = null;
    this.bellLoading = false;
    this.waterBuffer = null;
    this.waterLoading = false;
    this.windchimesBuffer = null;
    this.windchimesLoading = false;
  }

  _preloadRealSamples(ctx, names) {
    if (!ctx) return;
    if (names.includes('muyu') && !this.muyuBuffer && !this.muyuLoading) {
      this.muyuLoading = true;
      fetch(assetUrl('assets/audio/real_muyu.mp3'))
        .then((r) => r.arrayBuffer())
        .then((buf) => ctx.decodeAudioData(buf))
        .then((dec) => { this.muyuBuffer = dec; })
        .catch(() => {})
        .finally(() => { this.muyuLoading = false; });
    }
    if (names.includes('bell') && !this.bellBuffer && !this.bellLoading) {
      this.bellLoading = true;
      fetch(assetUrl('assets/audio/real_temple_bell.ogg'))
        .then((r) => r.arrayBuffer())
        .then((buf) => ctx.decodeAudioData(buf))
        .then((dec) => { this.bellBuffer = dec; })
        .catch(() => {})
        .finally(() => { this.bellLoading = false; });
    }
    if (names.includes('water') && !this.waterBuffer && !this.waterLoading) {
      this.waterLoading = true;
      fetch(assetUrl('assets/audio/real_spring_water.ogg'))
        .then((r) => r.arrayBuffer())
        .then((buf) => ctx.decodeAudioData(buf))
        .then((dec) => { this.waterBuffer = dec; })
        .catch(() => {})
        .finally(() => { this.waterLoading = false; });
    }
    if (names.includes('windchimes') && !this.windchimesBuffer && !this.windchimesLoading) {
      this.windchimesLoading = true;
      fetch(assetUrl('assets/audio/temple_windchimes.ogg'))
        .then((r) => r.arrayBuffer())
        .then((buf) => ctx.decodeAudioData(buf))
        .then((dec) => { this.windchimesBuffer = dec; })
        .catch(() => {})
        .finally(() => { this.windchimesLoading = false; });
    }
  }

  _ensureContext() {
    if (this.muted || this._bgSuspended) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.78;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -9;
      compressor.knee.value = 6;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.20;
      this.master.connect(compressor).connect(ctx.destination);
      this.ambienceBus = ctx.createGain();
      this.effectsBus = ctx.createGain();
      this.ambienceCues = ctx.createGain();
      this.ambienceBus.connect(this.master);
      this.effectsBus.connect(this.master);
      this.ambienceCues.connect(this.ambienceBus);
      this._updateBusLevels(0);

    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 创建零卡顿内存级循环环境轨：
   * 优先将音频一次性解码进 Web Audio AudioBuffer 内存循环（彻底消除网络重缓冲、循环缝隙卡顿与 iOS 音量锁死）；
   * 若浏览器不支持该格式解码，则自动降级为 preload='auto' 的 HTMLAudioElement 兜底。
   */
  _createMemoryLoopTrack(ctx, url, slotName) {
    const gainNode = ctx ? ctx.createGain() : null;
    if (gainNode) {
      gainNode.gain.value = 0.0001;
      gainNode.connect(this.ambienceBus);
    }

    const holder = {
      el: null,
      gainNode,
      bufferSrc: null,
      usingBuffer: false,
    };

    if (ctx) {
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error('fetch failed');
          return r.arrayBuffer();
        })
        .then((buf) => ctx.decodeAudioData(buf))
        .then((decoded) => {
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.loop = true;
          src.connect(gainNode);
          src.start(0);
          holder.bufferSrc = src;
          holder.usingBuffer = true;
          // 解码就绪后立即平滑对齐当前场景音量
          this._updateSpatialMix(0.6);
        })
        .catch(() => {
          // 降级兜底：仅在 Web Audio 解码失败时使用 HTMLAudioElement
          const el = new Audio(url);
          el.loop = true;
          el.preload = 'auto';
          el.crossOrigin = 'anonymous';
          el.volume = 1;
          try {
            const mediaSrc = ctx.createMediaElementSource(el);
            mediaSrc.connect(gainNode);
          } catch {
            el.volume = 0;
          }
          holder.el = el;
          if (slotName === 'birds') this.birdsTrack = el;
          if (slotName === 'spring') this.springAmbienceTrack = el;
          this._updateSpatialMix(0.6);
        });
    }
    return holder;
  }

  /**
   * 立即确保移动端 AudioContext 处于 running 状态（不打断已进行的平滑音量过渡，避免连点卡顿）
   */
  ensureUnlockedAndPlaying() {
    if (this.muted || !this.ambienceStarted) return;
    const ctx = this._ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (!this.muted) this._updateSpatialMix(0.45);
      }).catch(() => {});
    }
  }

  /**
   * 开启佛家胜地清净环境音：全内存零卡顿循环 + 0ms 同步开场定调，手机与电脑听感一致
   */
  startTempleAmbience() {
    if (this.muted || this._bgSuspended) return;
    if (this.ambienceStarted) {
      this.ensureUnlockedAndPlaying();
      return;
    }
    const ctx = this._ensureContext();
    this.ambienceStarted = true;

    // 1. 远山清幽鸟鸣（内存级无缝循环，无网络卡顿）
    this._birdsLoop = this._createMemoryLoopTrack(ctx, assetUrl('assets/audio/mountain_birds_ambience.ogg'), 'birds');
    this.birdsTrack = this._birdsLoop.el;
    this.birdsGain = this._birdsLoop.gainNode;

    // 2. 竹笕山泉细流循环（仅第二重古门钟亭专属，其余场景音量归零静默）
    this._springLoop = this._createMemoryLoopTrack(ctx, assetUrl('assets/audio/real_spring_water.ogg'), 'spring');
    this.springAmbienceTrack = this._springLoop.el;
    this.springGain = this._springLoop.gainNode;

    // 3. 呼吸滤波松涛微风 + 暖调五度云海和声底 + 第四重庄严低沉大殿共鸣 + 真采样预加载
    if (ctx) {
      this._startPureMountainWind(ctx);
      this._startSanctuaryHarmonicDrone(ctx);
      this._startSolemnHallResonance(ctx);
      this._warmRealmSamples();
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (!this.muted) this._updateSpatialMix(0.45);
        }).catch(() => {});
      }
    }

    // 4. 分篇章东方五声音阶留白环境乐与实录铜铃/清磬调度
    this._schedulePureSanctuaryResonance();
    this._updateSpatialMix(0.35);

    if (this.currentRealmId === 'sanctuary' && this.ambienceEnabled && !this._isChantDucking()) {
      this._playSolemnHallBell(110, 0.088);
    }
  }

  _warmRealmSamples() {
    if (!this.ctx || this.muted) return;
    const names = {
      panorama: ['windchimes'],
      gate: ['bell', 'water'],
      chant: ['muyu'],
      copy: ['muyu'],
      hut: ['windchimes'],
    }[this.currentRealmId];
    if (names && (this.ambienceEnabled || !['panorama', 'hut'].includes(this.currentRealmId))) {
      this._preloadRealSamples(this.ctx, names);
    }
  }

  _startPureMountainWind(ctx) {
    try {
      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.45;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;

      // 慢速山风呼吸调制（每 11 秒自然起伏）
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 55;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const gain = ctx.createGain();
      gain.gain.value = 0.001;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambienceBus);
      noise.start();

      this.windNoiseNode = noise;
      this.windFilter = filter;
      this.windGain = gain;
    } catch {}
  }

  _startSanctuaryHarmonicDrone(ctx) {
    try {
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      master.connect(lp);
      lp.connect(this.ambienceBus);

      // 东方纯五度暖调丝绸泛音（兼顾手机扬声器频响：C3 130.81Hz + G3 196.0Hz + C4 261.63Hz）
      const partials = [
        { freq: 130.81, gain: 0.44 },
        { freq: 196.00, gain: 0.34 },
        { freq: 261.63, gain: 0.22 },
      ];
      this.droneOscs = partials.map((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = p.freq;
        g.gain.value = p.gain;
        osc.connect(g);
        g.connect(master);
        osc.start();
        return osc;
      });
      this.droneGain = master;
    } catch {}
  }

  /**
   * 第四重「慈颜圣境」专属（方案 C · 净土暖光梵韵）：
   * 432Hz 级水晶体颂钵长音和弦铺底 + 柔和呼吸滤波，温暖通透、慈悲庄严而不沉闷
   */
  _startSolemnHallResonance(ctx) {
    try {
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      lp.Q.value = 0.7;

      // 柔和缓慢的莲光气息呼吸调制
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start();

      master.connect(lp);
      lp.connect(this.ambienceBus);

      const partials = [
        { freq: 216.0, type: 'sine', gain: 0.36 }, // 432Hz 体系温润基音
        { freq: 324.0, type: 'sine', gain: 0.32 }, // 纯五度暖光泛音
        { freq: 432.0, type: 'sine', gain: 0.24 }, // 清澈佛光主泛音
        { freq: 540.0, type: 'sine', gain: 0.12 }, // 柔和高音空气感
      ];
      this.solemnOscs = partials.map((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.value = p.freq;
        g.gain.value = p.gain;
        osc.connect(g);
        g.connect(master);
        osc.start();
        return osc;
      });
      this.solemnGain = master;
    } catch {}
  }

  /**
   * 方案 C：温润颂钵泛音（216Hz / 324Hz）与高音清铃（864–1296Hz）
   */
  _playSolemnHallBell(baseFreq = 324, peak = 0.052) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 6.2;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0005, now);
    master.gain.linearRampToValueAtTime(peak, now + 0.14);
    master.gain.exponentialRampToValueAtTime(0.0004, now + dur);
    master.connect(this.ambienceCues);

    [
      { freq: baseFreq, gain: 0.52 },
      { freq: baseFreq * 1.003, gain: 0.30 },
      { freq: baseFreq * 2.0, gain: 0.16 },
      { freq: baseFreq * 2.756, gain: 0.09 },
    ].forEach((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      g.gain.value = p.gain;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });
  }

  _playCrystalSanctuaryChime(freq = 864, peak = 0.028) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0004, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0003, now + 3.6);
    osc.connect(g);
    g.connect(this.ambienceCues);
    osc.start(now);
    osc.stop(now + 3.7);
  }

  _isChantDucking() {
    return this.isChantingRoomPlaying || this.externalChantActive;
  }

  setExternalChantActive(active) {
    this.externalChantActive = Boolean(active);
    this._updateBusLevels(this.externalChantActive ? 0.18 : 1.1);
  }

  _schedulePureSanctuaryResonance() {
    clearInterval(this.ambientPulseTimer);
    this.ambientPulseTimer = setInterval(() => {
      if (this.muted || !this.ambienceEnabled || this._bgSuspended || this._isChantDucking()) return;
      if (Date.now() < this._guqinDuckUntil) return;
      if (['panorama', 'hut'].includes(this.currentRealmId)) this._playRealWindChimes(0.055);
    }, 38000);

    // 第四重「慈颜圣境」专属净土暖光韵律（每 4.2 秒交替轻响温润颂钵与高音清铃）
    clearInterval(this._sanctuaryLotusTimer);
    let lotusStep = 0;
    const chimes = [864, 972, 1080, 1296];
    this._sanctuaryLotusTimer = setInterval(() => {
      if (this.muted || !this.ambienceEnabled || this._bgSuspended || this._isChantDucking()) return;
      if (this.currentRealmId !== 'sanctuary') return;
      lotusStep++;
      if (lotusStep % 2 === 0) {
        this._playSolemnHallBell(lotusStep % 4 === 0 ? 216 : 324, 0.046);
      } else {
        this._playCrystalSanctuaryChime(chimes[lotusStep % chimes.length], 0.028);
      }
    }, 4200);
  }

  _playRealWindChimes(vol = 0.13) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (this.windchimesBuffer) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = this.windchimesBuffer;
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      g.gain.value = vol;
      src.connect(g);
      g.connect(this.ambienceCues);
      src.start(0);
      return;
    }
    this._playDistantWindBell();
  }

  _playDistantWindBell() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const notes = [1046.5, 1174.66, 1318.5, 1567.98];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 2.8);
    osc.connect(g);
    g.connect(this.ambienceCues);
    osc.start(now);
    osc.stop(now + 2.9);
  }

  setRealmAmbience(realmId) {
    const changed = this.currentRealmId !== realmId;
    this.currentRealmId = realmId;
    this._updateSpatialMix(1.4);
    this._warmRealmSamples();
    clearTimeout(this._arrivalCueTimer);
    if (changed && realmId === 'sanctuary' && this.ambienceStarted) {
      this._arrivalCueTimer = setTimeout(() => {
        if (!this.muted && this.ambienceEnabled && this.currentRealmId === realmId && !this._bgSuspended) {
          this._playSolemnHallBell(324, 0.052);
          setTimeout(() => {
            if (!this.muted && this.ambienceEnabled && this.currentRealmId === 'sanctuary' && !this._bgSuspended) {
              this._playCrystalSanctuaryChime(864, 0.028);
            }
          }, 1100);
        }
      }, 240);
    }
  }

  _smoothParam(param, target, fadeSec = 1.0) {
    if (!this.ctx || !param) return;
    const now = this.ctx.currentTime;
    const tc = Math.max(0.05, fadeSec * 0.34);
    try {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(target, now, tc);
    } catch {}
  }

  _rampRoutedTrack(track, gainNode, targetVol, durationSec = 1.2) {
    const ctx = this.ctx;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));

    // 内存级 AudioBufferSourceNode 通道：直接使用无爆音平滑指数过渡
    if (ctx && gainNode && !track) {
      this._smoothParam(gainNode.gain, Math.max(0.0001, clampedTarget), durationSec);
      return;
    }
    if (!track) return;

    clearTimeout(track._pauseTimer);
    clearInterval(track._rampId);

    if (clampedTarget <= 0.001) {
      if (ctx && gainNode) {
        this._smoothParam(gainNode.gain, 0.0001, Math.min(durationSec, 0.8));
        track._pauseTimer = setTimeout(() => {
          if (!track.paused) track.pause();
        }, Math.round(Math.min(durationSec, 0.8) * 1000) + 60);
      } else {
        track.volume = 0;
        if (!track.paused) track.pause();
      }
      return;
    }

    if (track.paused) {
      track.play().catch(() => {});
    }
    if (ctx && gainNode) {
      this._smoothParam(gainNode.gain, clampedTarget, durationSec);
      return;
    }
    track.volume = clampedTarget;
  }

  _updateSpatialMix(fadeSec = 1.2) {
    if (!this.ambienceStarted) return;
    const ctx = this.ctx;

    if (this.muted) {
      this._rampRoutedTrack(this.birdsTrack, this.birdsGain, 0, 0.3);
      this._rampRoutedTrack(this.springAmbienceTrack, this.springGain, 0, 0.3);
      if (ctx && this.windGain) this._smoothParam(this.windGain.gain, 0.0001, 0.3);
      if (ctx && this.droneGain) this._smoothParam(this.droneGain.gain, 0.0001, 0.3);
      if (ctx && this.solemnGain) this._smoothParam(this.solemnGain.gain, 0.0001, 0.3);
      return;
    }

    const prof = REALM_AUDIO_PROFILES[this.currentRealmId] || REALM_AUDIO_PROFILES.panorama;
    const enabled = Number(this.ambienceEnabled);

    this._rampRoutedTrack(this.birdsTrack, this.birdsGain, prof.birds * enabled, fadeSec);
    this._rampRoutedTrack(this.springAmbienceTrack, this.springGain, prof.spring * enabled, fadeSec);

    if (ctx && this.windGain) this._smoothParam(this.windGain.gain, Math.max(0.0001, prof.wind * enabled), fadeSec);
    if (ctx && this.windFilter) this._smoothParam(this.windFilter.frequency, prof.windFreq, fadeSec);
    if (ctx && this.droneGain) this._smoothParam(this.droneGain.gain, Math.max(0.0001, prof.drone * enabled), fadeSec);
    if (ctx && this.solemnGain) this._smoothParam(this.solemnGain.gain, Math.max(0.0001, (prof.solemn || 0) * enabled), fadeSec);
  }

  _updateBusLevels(seconds = 0.25) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const duck = this._isChantDucking();
    const levels = [
      [this.master, this.muted ? 0 : 0.78],
      [this.ambienceBus, !this.ambienceEnabled ? 0 : duck ? 0.18 : this._bellDucking ? 0.22 : 1],
      [this.ambienceCues, duck || this._bellDucking ? 0 : 1],
      [this.effectsBus, duck ? 0.72 : 1],
    ];
    for (const [node, level] of levels) {
      const gain = node.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
      else {
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
      }
      if (seconds) gain.linearRampToValueAtTime(level, now + seconds);
      else gain.setValueAtTime(level, now);
    }
  }

  toggleAmbience() {
    this.ambienceEnabled = !this.ambienceEnabled;
    try { localStorage.setItem(AMBIENCE_STORAGE_KEY, this.ambienceEnabled ? '1' : '0'); } catch {}
    this._updateBusLevels(0.22);
    this._updateSpatialMix(0.35);
    if (this.ambienceEnabled) this._warmRealmSamples();
    return this.ambienceEnabled;
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0'); } catch {}
    this.chantAudio.muted = this.muted;
    if (this.muted) {
      this.stopChantPlay();
      this._pauseFallbacks();
      this._resetTransientBuses();
    }
    this._updateBusLevels(0.06);
    this._updateSpatialMix(0.35);
    return this.muted;
  }

  /**
   * 载入领诵音轨。
   * 关键点：本站音频均以 200 + 全量响应返回（无 Accept-Ranges / 206），
   * 浏览器会把这类流判定为不可定位（audio.seekable 为空），
   * 于是 15 分钟的真人领诵无法拖进度条、上一句/下一句 会退回 00:00。
   * 因此这里先把整轨取成 Blob 再播放：Blob 源天然可随机定位。
   */
  loadChantTrack(url) {
    if (!url) return Promise.resolve(false);
    const direct = /^(blob:|data:)/.test(url);
    const abs = direct ? url : new URL(url, window.location.href).href;
    if (this._chantUrl === abs && this.chantAudio.src && !this.chantAudio.error) {
      return this._chantReady;
    }
    this.stopChantPlay();
    this._chantUrl = abs;
    // 跨域音轨（archive.org 等）自身支持 Range，直接流式播放，避免整轨预取
    const crossOrigin = !direct && new URL(abs).origin !== window.location.origin;
    this._chantReady = (async () => {
      let playable = abs;
      if (!direct && !crossOrigin && this._chantBlobs.has(abs)) {
        playable = this._chantBlobs.get(abs);
      } else if (!direct && !crossOrigin) {
        try {
          const resp = await fetch(abs, { cache: 'force-cache' });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const blob = await resp.blob();
          if (!blob || blob.size < 4096) throw new Error('音轨为空');
          playable = URL.createObjectURL(blob);
          this._chantBlobs.set(abs, playable);
        } catch (error) {
          // 取整轨失败时退回直连播放，至少保证有声音
          playable = abs;
        }
      }
      if (this._chantUrl !== abs) return false;
      const audio = this.chantAudio;
      if (audio.getAttribute('src') !== playable) {
        audio.src = playable;
        audio.load();
      }
      return true;
    })();
    return this._chantReady;
  }

  whenChantReady() {
    return this._chantReady || Promise.resolve(false);
  }

  /** 等待音轨真正可播（元数据到位、duration 有效），用于用户抢在预取完成前点播。 */
  waitChantPlayable(timeout = 8000) {
    const audio = this.chantAudio;
    const ok = () => Number.isFinite(audio.duration) && audio.duration > 0;
    if (ok()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let timer = null;
      const done = () => {
        if (timer) clearTimeout(timer);
        audio.removeEventListener('loadedmetadata', done);
        audio.removeEventListener('canplay', done);
        audio.removeEventListener('error', done);
        resolve(ok());
      };
      audio.addEventListener('loadedmetadata', done);
      audio.addEventListener('canplay', done);
      audio.addEventListener('error', done);
      timer = setTimeout(done, timeout);
    });
  }

  async playChant() {
    if (this.muted || this._bgSuspended) return false;
    const request = ++this._chantRequest;
    this.chantRequested = true;
    try {
      await this.chantAudio.play();
      if (request !== this._chantRequest) return false;
      this.isChantingRoomPlaying = true;
      this._updateBusLevels(0.18);
      return true;
    } catch (error) {
      if (request !== this._chantRequest) return false;
      this.stopChantPlay();
      throw error;
    }
  }

  stopChantPlay() {
    this._chantRequest += 1;
    this.chantRequested = false;
    this.isChantingRoomPlaying = false;
    if (!this.chantAudio.paused) this.chantAudio.pause();
    this._updateBusLevels(this.muted ? 0.06 : 1.1);
  }

  /* ========================================================================
     礼乐法器声效（山门洪钟、铜磬/颂钵、檀木木鱼、七弦古琴、灵泉、燃香、钤印）
     ======================================================================== */
  /**
   * 真实实录古刹青铜洪钟（Bonsyou 实录采样，按撞击蓄力调整浑厚度与音量）
   */
  playGiantBell(force = 1.0) {
    if (this.muted || this._bgSuspended) return;
    const ctx = this._ensureContext();
    const vol = 0.42 + Math.min(1, Math.max(0, force)) * 0.28;
    this._bellDucking = true;
    this._updateBusLevels(0.13);
    clearTimeout(this._bellDuckTimer);
    this._bellDuckTimer = setTimeout(() => {
      this._bellDucking = false;
      this._updateBusLevels(1.8);
    }, 2400);

    if (ctx && this.bellBuffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.bellBuffer;
      src.playbackRate.value = 0.96 + force * 0.04;
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(this.effectsBus);
      src.start(0);
      return;
    }

    if (ctx) this._preloadRealSamples(ctx, ['bell']);
    this._playFallbackSample('assets/audio/real_temple_bell.ogg', vol);
  }

  _playFallbackSample(relPath, volume = 0.7, maxMs = 0, playbackRate = 1) {
    if (this.muted || this._bgSuspended) return;
    const url = assetUrl(relPath);
    let a = this._fallbackPool.get(url);
    if (!a) {
      a = new Audio(url);
      this._fallbackPool.set(url, a);
    }
    try {
      a.currentTime = 0;
      a.volume = volume;
      a.playbackRate = playbackRate;
      a.preservesPitch = false;
      a.play().catch(() => {});
      if (maxMs > 0) {
        clearTimeout(a._stopTimer);
        a._stopTimer = setTimeout(() => { try { a.pause(); } catch {} }, maxMs);
      }
    } catch {}
  }

  _pauseFallbacks() {
    for (const sound of this._fallbackPool.values()) {
      clearTimeout(sound._stopTimer);
      sound.pause();
    }
  }

  _resetTransientBuses() {
    if (!this.master) return;
    this.ambienceCues.disconnect();
    this.effectsBus.disconnect();
    this.ambienceCues = this.ctx.createGain();
    this.effectsBus = this.ctx.createGain();
    this.ambienceCues.connect(this.ambienceBus);
    this.effectsBus.connect(this.master);
    this._updateBusLevels(0);
  }

  suspendForBackground() {
    if (this._bgSuspended) return;
    this._bgSuspended = true;
    this.stopChantPlay();
    this._pauseFallbacks();
    this._resetTransientBuses();
    if (this.birdsTrack && !this.birdsTrack.paused) {
      try { this.birdsTrack.pause(); } catch {}
    }
    if (this.springAmbienceTrack && !this.springAmbienceTrack.paused) {
      try { this.springAmbienceTrack.pause(); } catch {}
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromBackground() {
    if (!this._bgSuspended) return;
    this._bgSuspended = false;
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ambienceStarted) {
      this._updateSpatialMix(0.8);
    }
  }
  playRealSpringPour() {
    if (this.muted) return;
    const ctx = this._ensureContext();

    if (ctx && this.waterBuffer) {
      const now = ctx.currentTime;
      const dur = Math.min(3.4, this.waterBuffer.duration);
      const startOffset = this.waterBuffer.duration > 5 ? Math.random() * (this.waterBuffer.duration - 4) : 0;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.waterBuffer;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.38, now + 0.25);
      gain.gain.setValueAtTime(0.38, now + dur - 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(gain);
      gain.connect(this.effectsBus);
      src.start(now, startOffset, dur);
      return;
    }

    if (ctx) this._preloadRealSamples(ctx, ['water']);
    this._playFallbackSample('assets/audio/real_spring_water.ogg', 0.52, 3200);
  }

  playSingingBowl(baseFreq = 216, duration = 4.6) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.24, now + 0.04);
    master.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    master.connect(this.effectsBus);

    const partials = [
      { mult: 1.0, gain: 0.55 },
      { mult: 1.004, gain: 0.35 },
      { mult: 2.756, gain: 0.24 },
      { mult: 2.764, gain: 0.14 },
      { mult: 5.404, gain: 0.08 },
    ];

    partials.forEach(({ mult, gain }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, now);
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration * (mult > 2 ? 0.65 : 1));
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  /* ===== 七弦古琴：Karplus-Strong 丝弦模型 ===== */
  _guqinBuffer(freq) {
    if (!this.ctx) return null;
    if (!this._guqinBufs) this._guqinBufs = new Map();
    const key = Math.round(freq * 10) / 10;
    const cached = this._guqinBufs.get(key);
    if (cached) return cached;
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const dur = 6.2;
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, n, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) {
      const r = Math.random() * 2 - 1;
      prev = prev * 0.42 + r * 0.58;
      ring[i] = prev;
    }
    // 每个采样点极缓慢衰减：整个音约 -40dB，丝弦余韵才落得下来
    const damp = Math.pow(10, -2.6 / (sr * dur));
    let p = 0;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[p];
      const b = ring[(p + 1) % N];
      ring[p] = 0.5 * (a + b) * damp;
      out[i] = a;
      p = (p + 1) % N;
      if (Math.abs(a) > peak) peak = Math.abs(a);
    }
    const g = 0.92 / (peak || 1);
    for (let i = 0; i < n; i++) out[i] *= g;
    this._guqinBufs.set(key, buf);
    return buf;
  }

  _guqinSpace() {
    if (this._guqinConv) return this._guqinConv;
    const ctx = this.ctx;
    const dur = 2.6;
    const n = Math.floor(ctx.sampleRate * dur);
    const ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8);
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.24;
    conv.connect(wet).connect(this.effectsBus);
    this._guqinConv = conv;
    return conv;
  }

  /**
   * 拨弦：散音/按音/泛音共用同一套丝弦模型，position 决定落指处（越靠岳山越清亮）
   * @param {number} stringIndex 0..6
   * @param {{velocity?:number,position?:number,harmonic?:boolean,bend?:number,when?:number}} opts
   */
  playGuqinNote(stringIndex = 0, { velocity = 1, position = 0.5, harmonic = false, bend = 1, when = 0 } = {}) {
    const ctx = this._ensureContext();
    if (!ctx) return null;
    this._guqinDuckUntil = Date.now() + 4500;

    const scale = [130.81, 146.83, 174.61, 196.0, 220.0, 261.63, 293.66];
    const freq = scale[stringIndex % scale.length];
    const now = when > 0 ? when : ctx.currentTime;
    const vel = Math.max(0.35, Math.min(1.25, velocity));
    const pos = Math.max(0.05, Math.min(0.95, position));
    const rate = harmonic ? 2 : 1;

    const buf = this._guqinBuffer(freq);
    if (!buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, now);
    if (bend && bend !== 1) {
      // 走手吟猱：起音后细微滑入再回稳
      src.playbackRate.setValueAtTime(rate * (bend > 1 ? 1 : 1), now);
      src.playbackRate.linearRampToValueAtTime(rate * bend, now + 0.26);
      src.playbackRate.linearRampToValueAtTime(rate, now + 0.9);
    }

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = freq * rate * (harmonic ? 9 : 4.2 + pos * 3.6);

    const g = ctx.createGain();
    const peak = (harmonic ? 0.16 : 0.34) * vel;
    const tail = harmonic ? 2.6 : 6.0;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0006, now + tail);

    src.connect(lp).connect(g);
    g.connect(this.effectsBus);
    try { g.connect(this._guqinSpace()); } catch {}
    src.start(now);
    src.stop(now + tail + 0.15);
    return src;
  }

  /** 错弦的极轻闷音，用于跟弹提示，不打断 */
  playGuqinMute() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 186;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.16);
    osc.connect(g).connect(this.effectsBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playRealmTransition(inward = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = inward ? [392.0, 523.25, 659.25] : [659.25, 523.25, 392.0];
    notes.forEach((f, i) => {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
      osc.connect(g);
      g.connect(this.effectsBus);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  /**
   * 真实实录檀木木鱼声（AudioBuffer 零延迟复音叠加 + 细微自然力度微调，绝非电子合成音）
   */
  playWoodenFish({ volumeScale = 1, pitchScale = 1 } = {}) {
    if (this.muted || this._bgSuspended) return;
    const ctx = this._ensureContext();
    const volume = (this._isChantDucking() ? 0.26 : 0.48) * volumeScale;

    if (ctx && this.muyuBuffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.muyuBuffer;
      // 模拟真实手敲木鱼极细微的力度与音高自然变化（±1.8%）
      src.playbackRate.value = pitchScale * (0.982 + Math.random() * 0.036);
      gain.gain.value = volume + Math.random() * 0.06 * volumeScale;
      src.connect(gain);
      gain.connect(this.effectsBus);
      src.start(0);
      return;
    }

    if (ctx) this._preloadRealSamples(ctx, ['muyu']);
    this._playFallbackSample('assets/audio/real_muyu.mp3', volume, 0, pitchScale);
  }

  playPaperStroke() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.14;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.65;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.071, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.effectsBus);
    source.start(now);
  }

  playWaterDrop() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.effectsBus);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playLotusChime(ascending = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const notes = ascending ? [523.25, 587.33, 659.25, 783.99, 880.0] : [880.0, 783.99, 659.25];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.10, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.6);

      osc.connect(gain);
      gain.connect(this.effectsBus);
      osc.start(start);
      osc.stop(start + 1.65);
    });
  }

  playIncenseLight() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufLen = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.04));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.value = 1400;
    const ng = ctx.createGain();
    ng.gain.value = 0.09;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.effectsBus);
    noise.start(now);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now + 0.06);
    gain.gain.setValueAtTime(0.001, now + 0.06);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.9);
    osc.connect(gain);
    gain.connect(this.effectsBus);
    osc.start(now + 0.06);
    osc.stop(now + 1.95);
  }

  playSealStamp() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.07);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.effectsBus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** 竹签筒摇动碰撞声（多段短促木竹清响） */
  playBambooShake(intensity = 1.0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clicks = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < clicks; i++) {
      const t = now + i * (0.042 + Math.random() * 0.025);
      const baseFreq = 680 + Math.random() * 520;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, t + 0.036);
      filter.type = 'bandpass';
      filter.frequency.value = 1150 + Math.random() * 600;
      filter.Q.value = 2.6;
      const amp = (0.055 + Math.random() * 0.035) * Math.min(1.25, Math.max(0.5, intensity));
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsBus);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  /** 灵签跃出落地清脆竹音 */
  playSlipDrop() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.085].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 960 : 1240, t);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 480 : 620, t + 0.065);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
      osc.connect(gain);
      gain.connect(this.effectsBus);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /** 缓存一段带衰减的短白噪声，用于撞击瞬态（木珠、竹签、取签都复用） */
  _getNoiseBuffer(ctx) {
    if (this._noiseBuf && this._noiseBuf.sampleRate === ctx.sampleRate) return this._noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4);
    }
    this._noiseBuf = buf;
    return buf;
  }

  /**
   * 佛珠拨动：真实念珠相碰是「极短的空气噪点 + 木体短促共鸣 + 极轻的皮革摩擦尾巴」，
   * 不是持续的电子音。三种材质按密度与硬度分档：沉香闷、菩提脆而亮、檀香居中带油润。
   */
  playBeadClick(isGuru = false, materialId = 'agarwood') {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.001;

    const profiles = {
      agarwood: { partials: [618, 1042, 1735], decay: [0.062, 0.036, 0.021], level: [0.105, 0.05, 0.024], tick: 2050, tickLevel: 0.075, body: 172, bodyLevel: 0.075, friction: 0.012 },
      bodhi: { partials: [1186, 1830, 2870], decay: [0.086, 0.048, 0.027], level: [0.082, 0.046, 0.024], tick: 3300, tickLevel: 0.062, body: 336, bodyLevel: 0.04, friction: 0.02 },
      sandalwood: { partials: [842, 1372, 2210], decay: [0.072, 0.042, 0.024], level: [0.095, 0.048, 0.023], tick: 2560, tickLevel: 0.07, body: 238, bodyLevel: 0.058, friction: 0.016 },
    };
    const p = profiles[materialId] || profiles.agarwood;
    const pitch = (isGuru ? 0.74 : 1) * (0.965 + Math.random() * 0.07);
    const gainScale = isGuru ? 1.35 : 1;

    // 输出总成：轻微声像偏移，避免每一声都从正中央发出
    const out = ctx.createGain();
    out.gain.value = gainScale;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 0.22;
      out.connect(pan).connect(this.effectsBus);
    } else {
      out.connect(this.effectsBus);
    }

    // 1) 撞击瞬态：短噪点过高通 + 带通，控制在 20ms 内
    const noise = ctx.createBufferSource();
    noise.buffer = this._getNoiseBuffer(ctx);
    const noiseBp = ctx.createBiquadFilter();
    noiseBp.type = 'bandpass';
    noiseBp.frequency.value = p.tick * pitch;
    noiseBp.Q.value = 1.15;
    const noiseHp = ctx.createBiquadFilter();
    noiseHp.type = 'highpass';
    noiseHp.frequency.value = 480;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0006, now);
    noiseGain.gain.linearRampToValueAtTime(p.tickLevel, now + 0.0016);
    noiseGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.024);
    noise.connect(noiseBp).connect(noiseHp).connect(noiseGain).connect(out);
    noise.start(now);
    noise.stop(now + 0.03);

    // 2) 木体/石体共鸣：三条非整数倍分音，各自指数衰减
    p.partials.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f = freq * pitch * (1 + (Math.random() - 0.5) * 0.02);
      const decay = p.decay[i] * (isGuru ? 1.7 : 1) * (0.92 + Math.random() * 0.16);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + decay);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(p.level[i] * (0.85 + Math.random() * 0.3), now + 0.0032);
      g.gain.exponentialRampToValueAtTime(0.00025, now + decay);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + decay + 0.01);
    });

    // 3) 低频实体感：一点点胸腔闷响，让珠子「有重量」
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(p.body * pitch, now);
    body.frequency.exponentialRampToValueAtTime(p.body * pitch * 0.72, now + 0.05);
    bodyGain.gain.setValueAtTime(0.0006, now);
    bodyGain.gain.linearRampToValueAtTime(p.bodyLevel * (isGuru ? 1.4 : 1), now + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.075);
    body.connect(bodyGain).connect(out);
    body.start(now);
    body.stop(now + 0.08);

    // 4) 指腹/绳线摩擦尾音：极轻的高频噪声，模拟拨过一颗珠的那一下
    const rub = ctx.createBufferSource();
    rub.buffer = this._getNoiseBuffer(ctx);
    const rubBp = ctx.createBiquadFilter();
    rubBp.type = 'bandpass';
    rubBp.frequency.value = 5200;
    rubBp.Q.value = 0.8;
    const rubGain = ctx.createGain();
    const rubAt = now + 0.012;
    rubGain.gain.setValueAtTime(0.0004, rubAt);
    rubGain.gain.linearRampToValueAtTime(p.friction, rubAt + 0.008);
    rubGain.gain.exponentialRampToValueAtTime(0.0002, rubAt + 0.05);
    rub.connect(rubBp).connect(rubGain).connect(out);
    rub.start(rubAt);
    rub.stop(rubAt + 0.055);

    // 5) 母珠圆满：补一声更沉的回响，像珠子落回串上
    if (isGuru) {
      setTimeout(() => {
        const c2 = this._ensureContext();
        if (!c2) return;
        const t2 = c2.currentTime + 0.001;
        [0.78, 1.03].forEach((mul, i) => {
          const o = c2.createOscillator();
          const g = c2.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(p.partials[0] * mul, t2);
          g.gain.setValueAtTime(0.0004, t2);
          g.gain.linearRampToValueAtTime((i ? 0.05 : 0.075), t2 + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0002, t2 + 0.16);
          o.connect(g).connect(this.effectsBus);
          o.start(t2);
          o.stop(t2 + 0.17);
        });
      }, 62);
    }
  }
}

export const zenAudio = new ZenAudioEngine();
